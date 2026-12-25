// Сборка шейдеров и отдача сеток видеокарте. Правило одно: сначала попросить собрать всё сразу, видеокарта собирает в несколько потоков,
// и только потом рисовать. Если нарисовать раньше, браузер встаёт и собирает программы по одной: так первая загрузка занимала минуту
import * as T from 'three';

export class Brew {
  constructor(r) {
    this.r = r;
    this.t = r.info.programs;
    this.env = new T.Texture(); // заготовка света неба: программам важен только её размер, настоящую картинку небо сделает позже
    this.env.mapping = T.CubeUVReflectionMapping;
    this.env.image = { width: 768, height: 1024 };
  }
  // программы для root в том виде, в каком он будет рисоваться: цель rt (null экран), лампы из scene. Возвращает новые
  add(root, cam, scene = null, rt = null) {
    const r = this.r,
      was = r.getRenderTarget(),
      n = this.t.length;
    r.setRenderTarget(rt); // иначе программы соберутся для экрана, а рисуются в промежуточный кадр: вторая сборка всего
    r.compile(root, cam, scene);
    r.setRenderTarget(was);
    return this.t.slice(n);
  }
  // материалы проходов (небо, обработка): рисуются одним прямоугольником q
  pass(q, cam, mats, rt = null) {
    const was = q.material,
      s = new T.Scene(),
      p = q.parent,
      L = [];
    s.add(q);
    for (const m of mats) {
      q.material = m;
      L.push(...this.add(s, cam, null, rt));
    }
    q.material = was;
    p?.add(q);
    return L;
  }
  // мир: пока ламп меньше, чем будет в игре, недостающие подставляем на время, их число зашито в программы
  world(root, cam, scene, rt, spots = 1, points = 2) {
    const L = [],
      env = scene.environment;
    scene.traverse(o => {
      if (o.isSpotLight) spots--;
      if (o.isPointLight) points--;
    });
    while (spots-- > 0) L.push(new T.SpotLight());
    while (points-- > 0) L.push(new T.PointLight());
    for (const l of L) {
      l.layers.enableAll();
      scene.add(l);
    }
    scene.environment ||= this.env;
    const P = this.add(root, cam, scene, rt);
    scene.environment = env;
    for (const l of L) scene.remove(l);
    return P;
  }
  // программы, которые понадобятся всему видимому в root: без них кадр рисовать рано
  seen(root) {
    const L = new Set(),
      P = this.r.properties;
    root.traverseVisible(o => {
      for (const m of [].concat(o.material || [], o.customDepthMaterial || [])) for (const p of P.get(m).programs?.values() || []) L.add(p);
    });
    return [...L];
  }
  // нарисовать только эти предметы в крошечную картинку: сетки и рисунки уходят в видеопамять, программы и лампы те же, что в игре
  show(objs, cam, scene, shadow = false) {
    const r = this.r,
      ch = scene.children,
      was = objs.map(o => [o, o.visible, o.frustumCulled, o._sk]),
      su = r.shadowMap.needsUpdate,
      t = r.getRenderTarget();
    this.rt ||= new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType });
    for (const o of objs) {
      o.visible = true;
      o.frustumCulled = o._sk = false;
    }
    scene.children = [...ch.filter(o => o.isLight), ...objs];
    r.shadowMap.needsUpdate = shadow;
    r.setRenderTarget(this.rt);
    r.render(scene, cam);
    r.setRenderTarget(t);
    r.shadowMap.needsUpdate = su;
    scene.children = ch;
    for (const [o, v, f, k] of was) {
      o.visible = v;
      o.frustumCulled = f;
      o._sk = k;
    }
  }
  // сколько готово, 0..1
  part(L = this.t) {
    let n = 0;
    for (const p of L) if (p.isReady()) n++;
    return L.length ? n / L.length : 1;
  }
  async wait(L = this.t, on, max = 60000) {
    const t0 = performance.now();
    for (;;) {
      const k = this.part(L),
        t1 = performance.now();
      on?.(k);
      if (k === 1 || t1 - t0 > max) return;
      // пока одни собираются, у готовых спрашиваем список чисел: первый такой вопрос тоже ждёт видеокарту, и раньше всё это время уходило в первый кадр
      for (const p of L) {
        if (performance.now() - t1 > 12) break;
        if (!p._ask && p.isReady()) {
          p._ask = 1;
          p.getUniforms();
          p.getAttributes();
        }
      }
      await new Promise(q => setTimeout(q, 12));
    }
  }
}

// Работа, которая ждёт, пока игрок смотрит заставку и меню: по кусочку за кадр, картинка не замирает
export class Later {
  constructor() {
    this.Q = [];
    this.n = 0; // сколько всего
    this.k = 0; // доля готовых программ, их ждём не занимая процессор
    this.done = false;
    this.fast = false;
  }
  // задача возвращает false, если её время ещё не пришло
  add(...f) {
    this.Q.push(...f);
    this.n += f.length;
  }
  get part() {
    return this.done ? 1 : 0.6 * this.k + 0.4 * (1 - this.Q.length / (this.n || 1));
  }
  tick(ms = 3) {
    if (this.done) return;
    const t = performance.now();
    if (this.fast) ms = 60;
    while (this.Q.length) {
      const a = performance.now(),
        f = this.Q[0];
      if (f() === false) return;
      this.Q.shift();
      this.log?.(performance.now() - a, f.nm); // для проверки check/lazy.js
      if (performance.now() - t > ms) return;
    }
    this.done = true;
    this.end?.();
  }
  // доделать всё сейчас: игрок уже нажал «Гонка» и ждёт под шторкой. on показывает долю
  async all(on) {
    this.fast = true;
    while (!this.done) {
      on?.(this.part);
      await new Promise(q => setTimeout(q, 16));
      this.tick();
    }
    on?.(1);
  }
  // то же без ожидания кадров, крайний случай
  now() {
    this.k = 1;
    while (this.Q.length) this.Q.shift()(true);
    if (!this.done) {
      this.done = true;
      this.end?.();
    }
  }
}
