// Сцены: заставка, живая машина в меню, отъезд на старт, пролёт по решётке и огни, черта, итоги и награды.
// Время сцены идёт вместе с кадрами игры (tick), движение плашек отдано видеокарте (animate). Любую сцену можно пропустить.
// С __noin, __auto и при «меньше движения» сцен нет, сразу результат: так работают проверки.
import * as T from 'three';
import { el, rub, stars, calm, cl } from './glass.js';
import { icon, svg } from './icons.js';
import { anchor } from './parts.js';
import { Ring } from './ring.js';
import { KB } from './keys.js';

const PI = Math.PI,
  mix = (a, b, k) => a + (b - a) * k,
  ss = (a, b, x) => ((x = cl((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x)),
  near = a => Math.atan2(Math.sin(a), Math.cos(a)),
  GO = 'cubic-bezier(.2,.9,.2,1)',
  IN = 'cubic-bezier(.6,0,.8,.3)';
const mv = (e, k, ms, delay = 0, o = {}) => (calm || !e ? null : e.animate(k, { duration: ms, delay, easing: GO, fill: 'backwards', ...o }));

export function initScene(g) {
  const $ = i => document.getElementById(i),
    skip = () => calm || !!window.__noin || !!window.__auto;
  let S = null, // идущая сцена: k имя, t время сцены, r настоящее время, Q что и когда случится
    MENU = null;
  const at = (...L) => L.map(([t, f]) => ({ t, f }));
  // события сцены по порядку; пропуск выполняет оставшиеся сразу, если они помечены нужными
  const events = () => {
    while (S?.Q?.length && S.r >= S.Q[0].t) S.Q.shift().f();
  };

  // ---------- звуки окон: имена и назначение в uis.js и docs/sound.md
  const snd = g.snd,
    UIS = snd.UIS;
  // ползунки и поля ввода во всех окнах звучат сами
  addEventListener(
    'input',
    e => {
      const t = e.target;
      if (t.type == 'range') UIS.slide((t.value - t.min) / (t.max - t.min || 1));
      else if (/^(INPUT|TEXTAREA)$/.test(t.tagName)) UIS.type();
    },
    true,
  );

  // ---------- машина в меню: мотор, подвеска, свет
  const m = { run: 0, crank: 0, blip: 0, hi: 6000, rpm: 0, thr: 0, lt: 0.55, ltT: 0.55, fl: 0, r: 0, rv: 0, p: 0, pv: 0, h: 0, hv: 0, st: null, ex: 1, exT: 1, exV: 4 };
  const kick = (h = 0, p = 0, r = 0) => ((m.hv += h), (m.pv += p), (m.rv += r)),
    rev = (d = 0.26, hi = 6200, run = 2.2) => {
      m.run = Math.max(m.run, run);
      m.blip = Math.max(m.blip, d);
      m.hi = hi;
    },
    flash = (t = 0.32) => (m.fl = Math.max(m.fl, t));
  // свет фар на асфальте: у соперников такой же
  const pool = new T.Mesh(
    new T.PlaneGeometry(6.4, 15).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ map: g.glow(), color: 0, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  );
  pool.layers.set(2);
  pool.visible = false;
  const flare = [-1, 1].map(s => {
    const o = new T.Sprite(new T.SpriteMaterial({ map: g.glow(), color: 0, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    o.layers.set(2);
    o.visible = false;
    o.s = s;
    o.renderOrder = 8;
    g.scene.add(o);
    return o;
  });
  g.scene.add(pool);
  // огненное кольцо главного окна: ring.js. В других окнах гаснет
  const ring = new Ring(g.scene);
  function live(dt) {
    const P = g.P;
    m.t = (m.t || 0) + dt;
    m.run -= dt;
    m.blip -= dt;
    const on = m.run > 0,
      th = on && m.blip > 0 ? 1 : 0,
      was = m.rpm;
    m.thr += (th - m.thr) * Math.min(1, dt * (th ? 24 : 12));
    // газ брошен на высоких оборотах: два-четыре коротких выстрела огня из труб
    if (m.th1 && !th && m.rpm > 3600) m.pp = Array.from({ length: 2 + ((Math.random() * 3) | 0) }, (_, i) => 0.03 + i * 0.11 + Math.random() * 0.06);
    m.th1 = th;
    if (m.pp?.length) {
      for (let i = 0; i < m.pp.length; i++) m.pp[i] -= dt;
      if (m.pp[0] <= 0) {
        m.pp.shift();
        P.pop = 0.6 + Math.random() * 0.45;
        snd.pop(0.35 + Math.random() * 0.25);
      }
    }
    let want = on ? 930 + m.thr * (m.hi - 930) : 0;
    if (m.crank > 0) {
      m.crank -= dt; // стартёр крутит рывками
      want = 230 + 120 * Math.sin(m.t * 36);
    }
    m.rpm += (want - m.rpm) * Math.min(1, dt * (m.crank > 0 ? 20 : want > m.rpm ? 8 : on ? 3.6 : 2.2));
    // мотор толкает кузов вбок, газ присаживает на корму; подвеска возвращает и чуть качается
    const a = cl((m.rpm - was) / Math.max(dt, 0.004), -9000, 34000),
      k = Math.min(dt, 0.033);
    m.rv += (-m.r * 150 - m.rv * 5.5 + a * 6.5e-5) * k;
    m.pv += (-m.p * 130 - m.pv * 6 - a * 2.4e-5) * k;
    m.hv += (-m.h * 190 - m.hv * 6.5) * k;
    m.r += m.rv * k;
    m.p += m.pv * k;
    m.h += m.hv * k;
    const q = Math.min(1, m.rpm / 900) * (m.crank > 0 ? 3 : 1);
    P.roll = cl(m.r + Math.sin(m.t * 71) * 0.0005 * q, -0.05, 0.05);
    P.pitch = cl(m.p, -0.04, 0.04);
    P.heave = cl(m.h + Math.sin(m.t * 93) * 0.0006 * q, -0.05, 0.05);
    // передние колёса повёрнуты диском к камере
    const c = near(Math.atan2(g.cam.position.x - P.x, g.cam.position.z - P.z) - P.yaw),
      s = Math.abs(c) > 1.9 ? 0.12 : -Math.sign(c || 1) * 0.3;
    m.st = m.st == null ? s : m.st + (s - m.st) * (1 - Math.exp(-dt * 3.4));
    P.steer = m.st;
    P.rpm = m.rpm;
    P.thr = m.thr;
    P.speed = 0;
  }
  // свет фар и темнота кадра. Зовётся после того, как машина встала на место
  function lights(dt) {
    m.fl -= dt;
    m.lt += (m.ltT + (m.fl > 0 ? 1.5 : 0) - m.lt) * Math.min(1, dt * 16);
    m.ex += (m.exT - m.ex) * (1 - Math.exp(-dt * m.exV));
    // на черте камера вплотную, а время замедлено: спицы видны, а не смазаны в пустой круг
    if (S?.k == 'fin' && g.pv)
      for (const w of g.pv.wheels) {
        w.b.visible = false;
        for (const s of w.sk) s.visible = true;
      }
    const v = g.pv,
      on = g.st == 'menu' && v && m.lt > 0.03;
    pool.visible = on;
    for (const f of flare) f.visible = on;
    const w = $('menu').dataset.w;
    ring.tick(dt, g.st == 'menu' && !!v && (S ? S.k == 'go' : w == 'home' || !w), g.P, v ? g.y(g.P) : 0, g.cam, S?.k == 'go' && S.dr, v ? v.g.L[0] - v.g.L[1] : 4.4);
    if (g.st != 'menu' || !v) return;
    v.head.emissiveIntensity *= m.lt;
    if (!on) return;
    const G = v.g,
      e = Math.max(0, m.lt - 0.4);
    pool.position.set(0, 0.05, G.L[0] + 7).applyMatrix4(v.root.matrixWorld);
    pool.rotation.y = g.P.yaw;
    pool.material.color.setRGB(0.3, 0.32, 0.36).multiplyScalar(e * 0.75);
    const a = v.lampBox(0); // ореол по размеру самой фары, а не шаром
    for (const f of flare) {
      f.position.set((a[0] || a[3] * 0.7) * f.s, a[1], a[2] + 0.06).applyMatrix4(v.root.matrixWorld);
      // блик виден, только когда фара смотрит в камеру
      const dx = g.cam.position.x - f.position.x,
        dz = g.cam.position.z - f.position.z,
        c = (dx * Math.sin(g.P.yaw) + dz * Math.cos(g.P.yaw)) / (Math.hypot(dx, dz) || 1),
        q = Math.max(0, c) ** 3 * e;
      f.scale.set(2.2 * Math.min(a[3], 0.25) + 0.3, 2 * a[4] + 0.26, 1);
      f.material.color.copy(v.head.emissive).multiplyScalar(q * 0.16);
    }
  }

  // ---------- шторка между меню и трассой: под ней строится решётка, поэтому заминки не видно. Вид в logo.css
  const cut = el('div'),
    LG = m => window.__lg?.(m) || ''; // разметка знака одна на всю игру, лежит в index.html
  for (const e of document.querySelectorAll('.lg:empty')) e.innerHTML = LG(e.classList.contains('m'));
  cut.id = 'cut';
  cut.hidden = true;
  cut.innerHTML = `<i class="st a"></i><i class="st b"></i><i class="pl"><b></b><u></u></i><i class="st c"></i><div class="cn"><div class="lg">${LG(0)}</div><b></b><span></span><em hidden><i></i></em></div>`;
  document.body.append(cut);
  const CUT = 'cubic-bezier(.5,0,.2,1)',
    PL = cut.querySelector('.pl'),
    CN = cut.querySelector('.cn'),
    ST = [...cut.querySelectorAll('.st')];
  let cov = null;
  // полосы света бегут перед плоскостью и за ней
  const streak = (from, to, d = 0) => ST.forEach((e, i) => e.animate([{ transform: `translateX(${from}%)` }, { transform: `translateX(${to}%)` }], { duration: 330, delay: d + [0, 45, 95][i], easing: CUT, fill: 'both' }));
  const off = () => {
    cov = null;
    if (g.st == 'menu') MENU?.enter();
    CN.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(8rem) scale(1.05)' }], { duration: 150, easing: IN, fill: 'forwards' });
    streak(0, 125);
    PL.animate([{ transform: 'none' }, { transform: 'translateX(118%)' }], { duration: 300, delay: 40, easing: CUT, fill: 'both' }).onfinish = () => cov || (cut.hidden = true);
  };
  const face0 = (a, b) => {
    CN.children[1].textContent = a;
    CN.children[2].textContent = b;
    for (const e of [PL, CN, ...ST]) e.getAnimations().forEach(q => q.cancel());
    cut.hidden = false;
    return [PL, CN];
  };
  const cnIn = d => mv(CN, [{ opacity: 0, transform: 'translateX(-7rem) scale(.94)' }, { opacity: 1, transform: 'none' }], 230, d);
  // шторка сразу закрыта и уходит: в комнате старт общий, ждать её никто не должен
  function reveal(a = '', b = '') {
    if (skip() || cov) return;
    cov = 1;
    face0(a, b);
    cnIn(0);
    UIS.whoosh(0.7);
    setTimeout(off, 620);
  }
  function cover(fn, a = '', b = '', hold = 430) {
    if (skip()) return fn();
    // шторка занята: второе нажатие лишнее, а вот перезапуск (hold больше 5 с: другая карта, другой игрок) обязан случиться
    if (cov) return void (hold > 5e3 && setTimeout(() => cover(fn, a, b, hold), 150));
    cov = 1;
    const [pl, cn] = face0(a, b);
    UIS.whoosh(0.7);
    cnIn(190);
    streak(-125, 0);
    const A = pl.animate([{ transform: 'translateX(-118%)' }, { transform: 'none' }], { duration: 270, delay: 50, easing: CUT, fill: 'both' });
    // два кадра запаса: шторка точно на экране, прежде чем процессор займётся решёткой
    A.onfinish = () =>
      requestAnimationFrame(() =>
        requestAnimationFrame(async () => {
          // игра только что открылась и ещё досчитывает трассу: показываем, сколько осталось
          if (!g.late.done) {
            const e = cn.children[3]; // полоска
            cn.children[2].textContent = 'Готовлю трассу, в первый раз это дольше';
            e.hidden = false;
            await g.late.all(k => (e.firstChild.style.transform = `scaleX(${k.toFixed(3)})`));
            cn.children[2].textContent = b;
            e.hidden = true;
          }
          // соперники на новых машинах ещё едут из своих файлов: шторка держит экран, долго не ждём
          if (g.line?.()) {
            const w = setTimeout(() => (cn.children[2].textContent = 'Соперники выезжают на решётку'), 260);
            await Promise.race([g.line(), new Promise(q => setTimeout(q, 9000))]);
            clearTimeout(w);
            cn.children[2].textContent = b;
          }
          const t0 = performance.now();
          fn();
          setTimeout(off, Math.max(120, hold - (performance.now() - t0)));
        }),
      );
  }

  // ---------- заставка: знак гаснет, стартёр крутит, мотор схватил, огонь обегает кольцо и зажигает буквы, вспышка, машина в свете витрин.
  // Знак стоит там же, где на экране загрузки, поэтому подмены не видно. Вид в logo.css
  const ttl = el('div');
  ttl.id = 'ttl';
  ttl.hidden = true;
  ttl.innerHTML = `<i class="dk"></i><i class="bm"></i><i class="wv"></i><div class="lg">${LG(0)}</div>`;
  document.body.append(ttl);
  function boot(force) {
    const L = $('load'),
      off = ms => L && ((L.style.opacity = 0), setTimeout(() => L.remove(), ms));
    if (!force && skip()) return new Promise(q => (off(900), q()));
    return new Promise(done => {
      const h = ttl.querySelector('.lg'),
        menu = $('menu'),
        on = (e, k, ms, o) => mv(e, k, ms, 0, { easing: 'linear', ...o }),
        // горят ли буквы: по кадрам, как у настоящей трубки
        lamps = (K, ms) => h.querySelectorAll('.on').forEach(e => on(e, K.map(([t, v]) => ({ offset: t, opacity: v })), ms, { fill: 'forwards' }));
      ttl.hidden = false;
      ttl.className = '';
      menu.classList.add('veil');
      // огонь продолжает бежать с того же места, что и под полосой загрузки
      const was = {};
      for (const a of L?.querySelector('.lg')?.getAnimations({ subtree: true }) || []) (was[a.animationName] ||= []).push(a.currentTime);
      for (const a of h.getAnimations({ subtree: true })) a.currentTime = was[a.animationName]?.shift() ?? a.currentTime;
      Object.assign(m, { ex: 0, exT: 0.1, exV: 3, lt: 0, ltT: 0, run: 0, rpm: 0 });
      const light = () => {
          Object.assign(m, { run: 99, exT: 0.62, exV: 7 });
          rev(0.34, 5200, 99);
          m.fl = 0.1;
          m.ltT = 0.2;
          kick(0.1, 0.1, 0.25);
          snd.pop(0.7);
          UIS.whoosh(0.9);
          // полный круг за полсекунды, от левого края до левого края
          ttl.classList.add('run');
          // дальше огонь, блик и искры идут своим ходом с той точки, где круг закончится
          for (const a of h.getAnimations({ subtree: true })) if (/^l-(run|path|front|sp)$/.test(a.animationName)) a.currentTime = 1.528 * a.effect.getComputedTiming().duration - 520;
          h.querySelectorAll('.rg u').forEach(e => on(e, [{ transform: 'rotate(-170deg)' }, { transform: 'rotate(190deg)' }], 520, { easing: 'cubic-bezier(.35,0,.5,1)' }));
        },
        fire = () => {
          ttl.classList.remove('run');
          ttl.classList.add('lit');
          lamps([[0, 0], [0.12, 1], [0.24, 0.35], [0.4, 1], [0.52, 0.7], [0.66, 1], [1, 1]], 360);
          on(ttl.children[1], [{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(3)', offset: 0.16 }, { opacity: 0, transform: 'scale(4.5)' }], 720, { easing: 'ease-out' });
          on(ttl.children[2], [{ opacity: 0, transform: 'scale(1.44)' }, { opacity: 1, transform: 'scale(1.9)', offset: 0.12 }, { opacity: 0, transform: 'scale(4.2)' }], 640, { easing: 'cubic-bezier(.1,.6,.3,1)' });
          on(h, [{ transform: 'scale(1)' }, { transform: 'scale(1.075)', offset: 0.18 }, { transform: 'scale(1)' }], 420, { easing: 'ease-out' });
          UIS.go();
          snd.pop(0.9);
        },
        menuIn = () => {
          if (S?.k != 'boot' || S.out) return;
          S.out = S.r;
          m.exT = 1;
          m.exV = 6;
          m.ltT = 0.55;
          m.run = Math.min(m.run, 1.2);
          g.cc.sv = S.v.slice();
          g.cc.svv = null;
          // знак уменьшается и встаёт на своё место в углу меню
          menu.classList.remove('veil');
          MENU?.enter();
          ttl.className = 'lit out';
          h.querySelectorAll('.on, .rg u').forEach(e => e.getAnimations().forEach(a => a instanceof CSSAnimation || a.cancel()));
          const x = $('xlogo'),
            to = (x.querySelector('.lg') || x).getBoundingClientRect(),
            r = h.getBoundingClientRect(),
            z = to.width / r.width,
            end = `translate(${to.left - r.left}px,${to.top - r.top}px) scale(${z})`;
          UIS.whoosh(0.8);
          const A = h.animate([{ transform: 'none', opacity: 1 }, { transform: end, opacity: 1, offset: 0.82 }, { transform: end, opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.45,0,.1,1)', fill: 'forwards' });
          mv(x, [{ opacity: 0 }, { opacity: 1 }], 160, 400);
          A.onfinish = () => {
            ttl.hidden = true;
            A.cancel();
          };
          S = null;
          done();
        };
      S = {
        k: 'boot',
        t: 0,
        r: 0,
        v: [0.3, 5.6, 0.42, 0.9, 0.5, -0.17, 0, 0.05], // шестое число опускает машину под знак
        skip: menuIn,
        Q: at(
          [0.02, () => (lamps([[0, 1], [0.2, 0.25], [0.34, 0.9], [0.5, 0.1], [0.62, 0.5], [1, 0]], 330), ttl.classList.add('dead'))],
          [0.4, () => ((m.crank = 0.62), lamps([[0, 0], [0.12, 0.3], [0.24, 0.04], [0.38, 0.38], [0.5, 0.05], [0.66, 0.45], [0.8, 0.08], [1, 0.12]], 620))],
          [0.42, () => snd.play('fix', 0.22, { r: 1.5 })],
          [1.02, light],
          [1.5, fire],
          [1.52, () => (m.ltT = 1.5)],
          [1.75, () => (m.exT = 0.9)],
          [2.05, () => (rev(0.24, 7000, 99), flash(0.2))],
          [2.32, () => ((g.P.pop = 1), snd.pop(0.9))],
          [3.0, menuIn],
        ),
        step() {
          // камера: низко у фары, потом дугой вдоль борта
          const u = ss(1.05, 3.1, S.r),
            v = S.v;
          v[0] = mix(0.3 - S.r * 0.03, 1.02, u);
          v[1] = mix(5.6 - S.r * 0.16, 7.4, u);
          v[2] = mix(0.42, 0.72, u);
          v[3] = mix(0.9, 0.2, u);
          v[7] = mix(0.05, 0.02, u);
          g.cc.sv = v.slice();
          g.cc.svv = null;
          g.cc.a = 0;
        },
      };
      off(520);
    });
  }

  // ---------- «Гонка»: мотор взревел, машина срывается с места и уходит мимо камеры
  const J = { st: 0, th: 0, br: 0, hb: 0, hold: false, nos: 0, fast: 0 };
  function launch(fn, a, b) {
    if (S?.k == 'go') return S.skip();
    if (skip()) return fn();
    // только что вышли в меню, шторка ещё уходит: старт ждёт её, а не теряется, иначе кнопка «Гонка» больше не нажалась бы
    if (cov) return void setTimeout(() => launch(fn, a, b), 60);
    const P = g.P,
      c = g.cam,
      p0 = c.position.clone(),
      l = new T.Vector3(P.x, g.y(P) + 0.55, P.z),
      f0 = c.fov;
    MENU?.leave();
    m.run = 99;
    rev(0.5, 7200, 99);
    m.ltT = 1.7;
    ring.flare(1.2);
    UIS.go();
    const end = () => {
      if (!S || S.k != 'go' || S.end) return;
      S.end = 1;
      cover(
        () => {
          S = null;
          Object.assign(m, { run: 0, rpm: 0, ltT: 0.55, lt: 0.55, r: 0, p: 0, h: 0, rv: 0, pv: 0, hv: 0 });
          MENU?.reset();
          fn();
        },
        a,
        b,
      );
    };
    S = {
      k: 'go',
      t: 0,
      r: 0,
      skip: end,
      lift: g.lift(),
      Q: at([0.3, () => ((S.dr = 1), (P.thr = 1), snd.play('f_chirp0', 0.5), g.shake(0.25))], [1.55, end]),
      step(dt) {
        if (!S.dr) return;
        J.th = 1;
        const n = Math.max(1, Math.ceil(dt * 240));
        for (let i = 0; i < n; i++) P.step(dt / n, J);
        P.hit = 0;
        // дым из-под ведущих колёс, пока они ловят дорогу
        if ((S.sm = (S.sm || 0) + dt) > 0.03 && S.r < 1.15) {
          S.sm = 0;
          burn(P, g.pv.g, 0.6, 0.85, 2); // под витринным светом дым светлее, иначе на брусчатке его не видно
        }
        const d = (P.x - p0.x) * Math.sin(P.yaw) + (P.z - p0.z) * Math.cos(P.yaw);
        if (d > -2.2 && !S.w) (S.w = 1), UIS.whoosh(1);
        if (d > 1.5) end();
      },
      shot(dt) {
        const k = 1 - Math.exp(-dt * (S.dr ? 13 : 5));
        l.x += (P.x + Math.sin(P.yaw) * 0.6 - l.x) * k;
        l.y += (g.y(P) + 0.5 - l.y) * k;
        l.z += (P.z + Math.cos(P.yaw) * 0.6 - l.z) * k;
        const u = ss(0.1, 1.5, S.r),
          n = S.dr ? Math.min(1, P.speed / 12) * 0.012 : 0;
        return { p: v0.copy(p0).setY(p0.y - 0.2 * u + Math.sin(S.r * 57) * n), l, fov: f0 + 9 * u, lift: S.lift * (1 - ss(0, 0.5, S.r)), turn: 0 };
      },
    };
  }

  // клуб дыма за каждым задним колесом: a густота, s размер
  const burn = (c, G, a, s, lit = 1) => {
    const X = Math.sin(c.yaw),
      Z = Math.cos(c.yaw),
      C = lit == 1 ? g.SMP : g.SMP.map(v => v * lit);
    for (const i of [2, 3]) {
      const [x, z] = G.hubs[i];
      g.puff(c.x + X * z + Z * x, g.y(c) + 0.12, c.z + Z * z - X * x, -X * 1.6 + (Math.random() - 0.5), -Z * 1.6 + (Math.random() - 0.5), s, a, C, 1.5);
    }
  };

  // ---------- решётка
  const v0 = new T.Vector3(),
    v1 = new T.Vector3(),
    F = {};
  // точка на трассе: s вдоль, d вбок, h над дорогой
  const spot = (o, s, d, h) => {
    const f = g.frame(s, F),
      x = f.x + f.tz * d,
      z = f.z - f.tx * d;
    return o.set(x, g.gnd(x, z, f, d) + h, z);
  };
  const skipE = el('u');
  skipE.append(el('kbd', '', 'Пробел'), 'пропустить');
  const lower = el('div');
  lower.id = 'lower';
  lower.hidden = true;
  document.body.append(lower);
  const LMP = el('div');
  LMP.id = 'lamps';
  LMP.hidden = true;
  LMP.append(...[1, 2, 3, 4, 5].map(() => el('i')));
  document.body.append(LMP);
  const lamp = n => {
    if (n < 0) return void (LMP.hidden = true);
    LMP.hidden = false;
    LMP.classList.remove('grn'); // не go: так зовётся жёлтая кнопка из blur.css, и за огнями вспыхивала её плашка
    [...LMP.children].forEach((e, i) => {
      const y = i < n;
      if (y && !e.classList.contains('y')) mv(e, [{ filter: 'brightness(2.6)' }, { filter: 'none' }], 220);
      e.classList.toggle('y', y);
    });
  };
  let grN = 0;
  // info: название, строка условий, место на старте. again: повторный заезд, показываем коротко
  function race({ name, facts, place, again }) {
    S = null; // прошлый показ мог не закончиться
    lower.hidden = true;
    lamp(-1);
    if (skip()) return false;
    for (const c of g.riv) g.vOf(c).mz.value = 2; // решётка уже стоит, из света выходит только твоя машина
    g.pv.mz.value = 2;
    const P = g.P,
      R = g.riv.filter(c => !c.hunt),
      row = R.length >= 3 && !again,
      L = row ? 3.7 : again ? 1.15 : 2.5,
      T3 = row ? 2.25 : 0;
    S = {
      k: 'grid',
      L,
      T3,
      t: 0,
      r: 0,
      wait: cov,
      skip() {
        if (S.r < L - 0.45) S.r = L - 0.45;
        lower.hidden = true;
      },
      Q: at([L, () => ((S = null), g.cc.init == 4 && land())]),
      shot() {
        const t = S.r,
          y = g.y(P);
        if (row && t < 1.2) {
          // вдоль ряда вперёд носом: камера едет назад у самой дороги, машины встают из света одна за другой
          const u = t / 1.2,
            a = R[0].s + 5 - 17 * u;
          spot(v0, a, -7.4 + 0.6 * u, 0.7 + 0.35 * u);
          spot(v1, a - 7.2, -0.6 + 0.8 * u, 0.8);
          return { p: v0, l: v1, fov: 44, cut: 1 };
        }
        if (row && t < T3) {
          // у заднего колеса того, кто перед тобой: шины греются, впереди вся решётка
          const c = R.at(-1),
            u = (t - 1.2) / (T3 - 1.2);
          spot(v0, c.s - 5.4 + 1.1 * u, c.d + (c.d > 0 ? 1.9 : -1.9), 0.42 + 0.1 * u);
          spot(v1, c.s + 6, c.d * 0.3, 0.8);
          return { p: v0, l: v1, fov: 40, cut: 2 };
        }
        // твоя машина: от фары по борту за корму, ровно туда, откуда начнётся езда
        const u = cl((t - T3) / (L - T3), 0, 1),
          q = u * u * (3 - 2 * u),
          sd = P.d > 0 ? -1 : 1,
          G = g.pv.g,
          e = g.chase(),
          a = P.yaw + sd * mix(again ? 1.5 : 0.62, PI, q),
          R_ = mix(again ? 5.6 : 5.0, e.R, ss(0.35, 1, u)),
          q2 = ss(0.45, 1, u);
        v0.set(P.x + Math.sin(a) * R_, y + mix(0.62, e.h, ss(0.3, 1, u)), P.z + Math.cos(a) * R_);
        v1.set(P.x + Math.sin(P.yaw) * mix(0.3, 9, q2), y + mix(G.H * 0.45, e.y, q2), P.z + Math.cos(P.yaw) * mix(0.3, 9, q2));
        return { p: v0, l: v1, fov: mix(38, e.fov, q2), cut: 3 };
      },
    };
    // по носу своей машины пробегает последняя волна света
    if (row) S.Q.unshift({ t: T3, f: () => ((g.pv.mz.value = 0.92), (g.pv.mzv = 1.1)) });
    grN++;
    // название заезда слева внизу
    if (!again) {
      const n = grN;
      lower.replaceChildren(el('b', '', name), el('span', '', facts), ...(place ? [el('em', '', place)] : []), g.touch ? '' : skipE);
      lower.hidden = false;
      const d = cov ? 420 : 60;
      [...lower.children].forEach((e, i) => e != skipE && mv(e, [{ opacity: 0, transform: 'translateX(-4rem)' }, { opacity: 1, transform: 'none' }], 240, d + i * 70));
      S.Q.splice(-1, 0, { t: L - 0.75, f: () => (mv(lower, [{ opacity: 1 }, { opacity: 0 }], 200, 0, { fill: 'forwards' })?.finished.then(a => (a.cancel(), n == grN && (lower.hidden = true)), () => {})) });
    }
    return true;
  }
  // камера долетела: обычная камера гонки продолжает с того же места
  const land = () => {
    const c = g.cc;
    if (g.camI) return void (c.init = 0);
    c.init = 1;
    c.yaw = g.P.yaw;
    c.ax = c.rz = c.fl = 0;
    c.oc = 1;
    c.ly = null;
  };
  // пока идёт пролёт, отсчёт стоит
  const hold = () => S?.k == 'grid' && S.r < S.Q.at(-1).t - 0.35;
  // дым из-под колёс на старте: у тебя от газа, у соперников перед самыми огнями
  let smT = 0;
  function warm(dt, cd, th) {
    if ((smT -= dt) > 0) return;
    smT = 0.045;
    const P = g.P;
    if (th > 0.5) burn(P, g.pv.g, 0.2 + 0.12 * Math.random(), 0.5);
    P.om[2] = P.om[3] = th > 0.5 ? 52 : 0; // колёса видно крутятся, на месте держит тормоз
    if (cd > 4.6 || hold())
      for (const c of g.riv) {
        if (c.hid || c.wr || Math.hypot(c.x - g.cam.position.x, c.z - g.cam.position.z) > 45) continue;
        if (Math.sin(cd * 5 + c.vi * 2.1) > (cd > 6 ? -0.6 : 0.35)) burn(c, g.vOf(c).g, 0.16, 0.45);
      }
  }
  // огни погасли
  function go(perfect) {
    const P = g.P;
    P.om[2] = P.om[3] = 0;
    if (!LMP.hidden) {
      LMP.classList.add('grn');
      const A = mv(LMP, [{ opacity: 1, transform: 'translateX(-50%)' }, { opacity: 1, transform: 'translateX(-50%) scale(1.12,1)', offset: 0.35 }, { opacity: 0, transform: 'translateX(-50%) scale(1.5,.1)' }], 420, 0, { fill: 'forwards' });
      const f = () => {
        LMP.hidden = true;
        A?.cancel();
        [...LMP.children].forEach(e => e.classList.remove('y'));
      };
      A ? (A.onfinish = f) : f();
    }
    if (calm) return;
    const X = Math.sin(P.yaw),
      Z = Math.cos(P.yaw);
    for (const i of [2, 3])
      for (let k = 0; k < (perfect ? 9 : 5); k++) {
        const [x, z] = g.pv.g.hubs[i];
        g.puff(P.x + X * z + Z * x, g.y(P) + 0.15, P.z + Z * z - X * x, -X * (2 + 4 * Math.random()), -Z * (2 + 4 * Math.random()), 0.7 + Math.random() * 0.5, 0.34, g.SMP, 1.9);
      }
    if (perfect) (P.pop = 1), snd.pop(1);
    g.shake(perfect ? 0.6 : 0.3);
  }

  // ---------- черта
  const plc = el('div');
  plc.id = 'plc';
  plc.hidden = true;
  document.body.append(plc);
  const dim = el('div');
  dim.id = 'dim';
  document.body.append(dim);
  // big крупно («1» или «Победа»), small подпись, kind: win, ok, bad
  function finish({ big, small, kind }) {
    lower.hidden = true;
    lamp(-1);
    dim.className = '';
    if (skip()) return;
    document.body.classList.add('scene');
    const P = g.P,
      win = kind == 'win',
      sd = P.d > 0 ? -1 : 1; // камера с той стороны, где дорога шире
    spot(v1, P.s + (win ? 13 : 9), cl(P.d + sd * (win ? 4.6 : 5.4), -9, 9), win ? 0.55 : 1.0);
    const cam0 = v1.clone(),
      l = new T.Vector3(P.x, g.y(P) + 0.6, P.z);
    let a0 = null,
      av = 0,
      bk = 1.1;
    S = {
      k: 'fin',
      t: 0,
      r: 0,
      win,
      kind,
      side: sd,
      skip() {
        if (S.r < 2.5) S.r = 2.5;
      },
      Q: at([0.22, () => place(big, small, kind)], [0.25, () => (win ? UIS.win() : kind == 'bad' ? UIS.lose() : UIS.star(1))], [2.55, () => unplace()]),
      shot(dt) {
        const y = g.y(P);
        if (S.r < 1.55) {
          // у самой черты: машина в замедлении проходит мимо камеры
          const k = 1 - Math.exp(-dt * 60);
          l.lerp(v1.set(P.x, y + 0.55, P.z), k);
          return { p: v0.copy(cam0), l, fov: win ? 44 : 40, cut: 1 };
        }
        // облёт: победителя показываем спереди и вплотную, остальных издали, со спины
        const t = S.r - 1.55,
          G = g.pv.g,
          big_ = (bk += ((innerWidth > 860 && !$('over').hidden ? 1.36 : 1.1) - bk) * (1 - Math.exp(-dt * 2.2))); // при таблице отъезжаем: машина целиком между окнами
        // встаём со стороны середины дороги: там нет ни столбов, ни деревьев. У победителя видно нос, у остальных корму
        const f = P.f,
          mid = Math.atan2(-f.tz * Math.sign(P.d || sd), f.tx * Math.sign(P.d || sd)),
          w = win ? 0.62 : 2.0,
          [c0, c1] = [P.yaw + w, P.yaw - w].map(q => near(q - mid)),
          to = mid + cl(Math.abs(c0) < Math.abs(c1) ? c0 : c1, -1.1, 1.1) + 0.13 * Math.sin(t * 0.21);
        if (a0 == null) (a0 = P.yaw + sd * (win ? 2.5 : 2.75)), (av = 0);
        // пружина без качания: облёт начинается и кончается мягко
        const om = win ? 1.9 : 1.15,
          x = near(a0 - to),
          e = Math.exp(-om * dt),
          q = (av + om * x) * dt;
        av = (av - om * q) * e;
        a0 = to + (x + q) * e;
        const u = 1 - Math.exp(-t * (win ? 0.95 : 0.42)),
          a = a0,
          R = (win ? mix(5.4, 7.2, u) : mix(6.4, 8.6, u)) * big_ + (G.L[0] - G.L[1] - 4.8) * 0.6,
          h = win ? mix(0.55, 1.15, u) : mix(1.3, 2.1, u);
        v0.set(P.x + Math.sin(a) * R, y + h, P.z + Math.cos(a) * R);
        v1.set(P.x, y + 0.5, P.z);
        return { p: v0, l: v1, fov: win ? 42 : 40, cut: 2 };
      },
    };
    if (kind == 'bad') dim.className = 'on';
  }
  const place = (big, small, kind) => {
    plc.className = kind + (big.length > 3 ? ' word' : '');
    plc.replaceChildren(el('b', '', big), el('span', '', small));
    plc.hidden = false;
    const [b, s] = plc.children;
    mv(b, [{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(.97)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], 260, 0, { easing: 'cubic-bezier(.3,0,.2,1)' });
    mv(s, [{ transform: 'translateX(-3rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220, 170);
    g.shake(kind == 'win' ? 0.5 : 0.2);
  };
  const unplace = () => {
    const A = mv(plc, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-3rem,-9rem) scale(.42)', opacity: 0 }], 210, 0, { easing: IN, fill: 'forwards' });
    const f = () => {
      plc.hidden = true;
      A?.cancel();
    };
    A ? (A.onfinish = f) : f();
  };
  // после черты машина сама прижимается к краю и встаёт, победитель разворачивает её в занос
  function drive(I) {
    const P = g.P,
      sp = Math.abs(P.speed);
    if (S?.k != 'fin' || S.r < 1.4) return;
    I.th = 0;
    I.br = sp > 5 ? (S.win ? 0.62 : 0.5) : 0.4; // сильнее половины у самой остановки включило бы задний ход
    const turn = Math.abs(near(P.yaw - Math.atan2(P.f.tx, P.f.tz)));
    if (S.win && sp < 18 && sp > 3 && turn < 1.15 && Math.abs(P.d) < 6) {
      I.st = P.d > 0 ? -1 : 1; // разворот к середине дороги, дым остаётся за машиной
      I.hb = 1;
      I.br = 0;
      I.fast = 1;
    }
    if (sp < 1.2) {
      I.st = 0.3 * S.side;
      I.hb = 1;
      I.br = 0;
    }
  }

  // ---------- итоги: звёзды и деньги начисляются по одному
  // o: title, kind, stars, pay [[название, сумма]], sum, notes [строки], table [[...]], me, pod [первые трое], head, btn [кнопки], gifts
  const rows1 = (T, pod) => {
    const L = T.map(r => {
      const d = el('div', r.me ? 'me' : r.L.length == 2 ? 'kv' : '');
      r.L.forEach((x, i) => d.append(el(i == 1 ? 'b' : 'span', '', x)));
      return d;
    });
    if (!pod?.length) return L;
    const pd = el('div', 'x-pod' + (pod.length < 3 ? ' two' : ''));
    for (const q of pod) {
      const d = el('div', 'p' + q.n + (q.me ? ' me' : '') + (q.ok ? ' ok' : '') + (q.name.length > 9 ? ' ln' : ''));
      d.append(...(q.pic ? [q.pic] : []), el('b', '', q.n), el('span', '', q.name), el('small', '', q.ok ? 'готов' : q.t));
      pd.append(d);
    }
    return [pd, ...L];
  };
  function board(o) {
    const box = el('div', 'x-glass'),
      l = el('div', 'x-wing l'),
      w = el('div', 'x-wing r'),
      pn = el('div', 'x-pane'),
      tb = el('div', 'x-pane x-res'),
      st = stars(o.stars),
      sum = el('b', 'x-sum', '+' + rub(o.sum)),
      rows = o.pay.map(([n, v]) => {
        const d = el('div');
        d.append(el('span', '', n), el('b', '', rub(v)));
        return d;
      }),
      pay = el('div', 'x-paid'),
      got = el('div', 'x-got');
    pay.append(...rows);
    pn.append(st, pay, sum, ...o.notes.map(t => el('p', 'x-text', t)));
    l.append(el('h2', 'x-name', o.title), pn, ...o.btn);
    const TR = rows1(o.table, o.pod),
      PD = o.pod?.length ? [...TR[0].children] : [];
    tb.append(...TR);
    if (PD.length) TR.shift();
    w.append(el('h3', '', o.head), tb, ...(o.gifts.length ? [got] : []));
    box.append(l, w);
    const v = $('over');
    v.replaceChildren(box);
    v.className = 'x-modal fin ' + o.kind;
    v.hidden = false;
    for (const x of o.gifts) got.append(chip(x));
    // много наград за раз или мало места под таблицей: ряд знаков
    got.classList.toggle('many', o.gifts.length > 4);
    if (o.gifts.length && got.getBoundingClientRect().bottom > innerHeight - 8) got.classList.add('many');
    if (skip()) return;
    // начисление
    const ST = [...st.children],
      Q = [];
    let t = 0.3,
      shown = 0;
    mv(l.firstChild, [{ opacity: 0, transform: 'translateX(-4rem)' }, { opacity: 1, transform: 'none' }], 240);
    mv(pn, [{ opacity: 0, transform: 'translateX(-4rem)' }, { opacity: 1, transform: 'none' }], 240, 60);
    o.btn.forEach((b, i) => mv(b, [{ opacity: 0, transform: 'translateX(-4rem)' }, { opacity: 1, transform: 'none' }], 240, 130 + i * 50));
    mv(w.firstChild, [{ opacity: 0, transform: 'translateX(4rem)' }, { opacity: 1, transform: 'none' }], 240, 60);
    // третий, второй, первый: ступени поднимаются по очереди
    PD.forEach((e, i) => mv(e, [{ opacity: 0, transform: 'translateY(5rem)' }, { opacity: 1, transform: 'none' }], 300, 180 + (2 - i) * 130));
    TR.forEach((e, i) => mv(e, [{ opacity: 0, transform: 'translateX(5rem)' }, { opacity: 1, transform: 'none' }], 230, 160 + i * 45));
    ST.forEach((e, i) => {
      if (i >= o.stars) return;
      e.classList.remove('y');
      Q.push({ t: (t += i ? 0.26 : 0.1), f: q => (e.classList.add('y'), q || (mv(e, [{ transform: 'scale(2.2) rotate(-24deg)', opacity: 0 }, { transform: 'scale(.9)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 280), UIS.star(i))) });
    });
    t += 0.22;
    let sumv = 0;
    const cnt = { v: 0, to: 0 };
    sum.textContent = '+' + rub(0);
    rows.forEach((e, i) => {
      e.style.visibility = 'hidden';
      Q.push({
        t: (t += i ? 0.24 : 0),
        f: q => {
          e.style.visibility = '';
          cnt.to = sumv += o.pay[i][1];
          if (!q) mv(e, [{ opacity: 0, transform: 'translateX(-2rem)' }, { opacity: 1, transform: 'none' }], 180), UIS.coin(i);
        },
      });
    });
    Q.push({ t: (t += 0.42), f: q => ((cnt.to = o.sum), q || (UIS.sum(), mv(sum, [{ transform: 'scale(1.18)', color: '#ffe0a0' }, { transform: 'none' }], 260))) });
    if (o.gifts.length) {
      [...got.children].forEach(e => (e.style.visibility = 'hidden'));
      Q.push({ t: t + 0.25, f: q => (q ? [...got.children].forEach(e => (e.style.visibility = '')) : gift(o.gifts, i => got.children[i] && ((got.children[i].style.visibility = ''), mv(got.children[i], [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'none' }], 200)))) });
    }
    const B = (cntN = { Q, r: 0, box, step(dt) {
      this.r += dt;
      while (Q.length && this.r >= Q[0].t) Q.shift().f();
      if (cnt.v != cnt.to) {
        cnt.v += (cnt.to - cnt.v) * Math.min(1, dt * 14);
        if (cnt.to - cnt.v < 2) cnt.v = cnt.to;
        sum.textContent = '+' + rub(cnt.v);
        if ((shown -= dt) <= 0) (shown = 0.055), UIS.coin(cl(cnt.v / o.sum, 0, 1));
      }
    }, skip() {
      if (!Q.length) return false;
      for (const q of Q.splice(0)) q.f(1);
      cnt.v = cnt.to = o.sum;
      sum.textContent = '+' + rub(o.sum);
      return true;
    } });
    return B;
  }
  let cntN = null;

  // ---------- награды: круг замыкается вокруг знака
  // x: k way | task | col | lvl | day, t название, s подпись, n номер ступени, c цвет краски
  const NAME = { way: 'Новая ступень', task: 'Задание выполнено', col: 'Новая краска', lvl: 'Новый уровень', day: 'Испытание дня' };
  const face = x => {
    const f = el('div', 'gf ' + x.k);
    if (x.k == 'col') f.style.setProperty('--c', '#' + x.c.toString(16).padStart(6, '0'));
    f.append(x.k == 'way' || x.k == 'lvl' ? el('b', '', x.n) : x.k == 'col' ? el('i') : icon(x.ic || 'task'));
    return f;
  };
  const chip = x => {
    const d = el('div');
    d.append(face(x), el('b', '', x.t), el('span', '', NAME[x.k]));
    d.title = NAME[x.k] + ': ' + x.t;
    return d;
  };
  const gf = el('div');
  gf.id = 'gift';
  gf.hidden = true;
  gf.setAttribute('role', 'status');
  document.body.append(gf);
  let GQ = [],
    gT = 0,
    gE = null;
  function gift(L, on) {
    if (!L.length) return;
    if (skip()) return void L.forEach((_, i) => on?.(i));
    L.forEach((x, i) => GQ.push({ x, on: () => on?.(i) }));
    if (!gE) nextG();
  }
  function nextG() {
    const q = GQ.shift();
    if (gE) {
      const [e, o] = gE;
      gE = null;
      o.on();
      const A = mv(e, [{ opacity: 1, transform: 'translateX(-50%)' }, { opacity: 0, transform: 'translateX(-50%) translateY(-3rem)' }], 130, 0, { easing: IN, fill: 'forwards' });
      if (A) A.onfinish = () => e.remove();
      else e.remove();
    }
    if (!q) {
      if (!gf.children.length) gf.hidden = true;
      return;
    }
    gf.hidden = false;
    const nt = document.getElementById('xnote');
    if (nt) nt.hidden = true;
    const e = el('div', 'gc'),
      r = el('div', 'gr'),
      t = el('div', 'gt');
    r.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<path d="M24 3.500a20.500 20.500 0 019.300 2.230" transform="rotate(${i * 36} 24 24)"/>`).join('')}</svg>`;
    r.append(face(q.x));
    t.append(el('span', '', NAME[q.x.k]), el('b', '', q.x.t), el('p', '', q.x.s || ''));
    e.append(r, t);
    gf.append(e);
    gE = [e, q];
    gT = 1.75;
    UIS.gift();
    mv(e, [{ clipPath: 'polygon(47% 0,47% 0,53% 100%,53% 100%)' }, { clipPath: 'polygon(-4% 0,100% 0,104% 100%,0 100%)' }], 240);
    [...r.querySelectorAll('path')].forEach((p, i) => mv(p, [{ opacity: 0.12 }, { opacity: 1 }], 40, 90 + i * 38, { easing: 'linear' }));
    mv(r.lastChild, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.16)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }], 300, 300);
    [...t.children].forEach((c, i) => mv(c, [{ opacity: 0, transform: 'translateX(-2rem)' }, { opacity: 1, transform: 'none' }], 200, 130 + i * 60));
  }

  // ---------- часы сцен
  let cutN = 0,
    pools = false;
  const api = {
    UIS,
    m,
    kick,
    rev,
    flash,
    cover,
    reveal,
    boot,
    launch,
    race,
    hold,
    warm,
    lamp,
    go,
    finish,
    drive,
    board,
    rows: rows1,
    gift,
    bind: q => (MENU = q),
    get on() {
      return S?.k || (cov ? 'cut' : '');
    },
    // настоящее время кадра, замедление его не трогает
    tick(raw) {
      if (S) {
        if (S.wait && cov) return;
        if (!(S.k == 'fin' ? g.st == 'finish' : S.k == 'grid' ? g.st == 'grid' : g.st == 'menu')) {
          S = null; // заезд сменили на полпути
          plc.hidden = lower.hidden = true;
        } else {
          S.r += raw;
          events();
        }
      }
      if (cntN) {
        if (!cntN.box.isConnected || $('over').hidden) cntN = null;
        else cntN.step(raw);
      }
      if (gE && (gT -= raw) <= 0) nextG();
      if (g.st != 'finish' && (dim.className || document.body.classList.contains('scene'))) {
        dim.className = '';
        document.body.classList.remove('scene');
      }
      // под фарами соперников на мокрой дороге белые столбы: на пролёте свет на асфальте гасим
      const low = S?.k == 'grid' && g.st == 'grid';
      if (low !== pools) {
        pools = low;
        for (const c of g.riv) {
          const v = g.vOf(c);
          if (v?.pool) v.pool.visible = !low && g.night();
        }
      }
    },
    // шаг мира в меню
    menu(dt) {
      S?.step?.(dt);
      if (!S?.dr) live(dt);
    },
    lights,
    ring,
    // звук мотора в меню: в гонке его ведёт sound.js сам
    sound() {
      if (g.st != 'menu' || !snd.ready || !snd.me) return;
      const P = g.P;
      if (S?.dr) snd.engine(snd.me, P.rpm, P.thr, 0.34 * (0.55 + (0.45 * P.rpm) / 8300));
      else if (m.rpm > 60) snd.engine(snd.me, m.rpm, m.thr, m.crank > 0 ? 0.16 : 0.3 * Math.min(1, m.rpm / 800) * (0.5 + (0.5 * m.rpm) / 8000));
      if (snd.L?.city) snd.set(snd.L.city.g.gain, 0.05, 0.4);
    },
    // камера сцены или ничего. cut растёт на склейках, чтобы смаз не тянулся через них
    shot(dt) {
      const q = S?.shot?.(dt);
      if (!q) {
        cutN = 0;
        return null;
      }
      if (q.cut && q.cut != cutN) {
        q.snap = 1;
        cutN = q.cut;
      }
      return q;
    },
    ex: () => (g.st == 'menu' ? m.ex : 1),
    // витринный свет вне меню: своя машина на пролёте, пока фары не зажглись, и на финише
    hero: () => (S?.k == 'fin' ? g.st == 'finish' : S?.k == 'grid' && g.st == 'grid' && S.r > S.T3 && S.r < S.T3 + (S.L - S.T3) * 0.55),
    skip() {
      if (gE) return nextG(), true;
      if (cntN?.skip()) return true;
      if (S?.skip && !(S.wait && cov)) return S.skip(), true;
      return false;
    },
  };
  // пропуск: в заставке любой клавишей, дальше Enter, пробелом, мышью или кнопкой A
  const hit = any => {
    const k = S?.k;
    if (k == 'boot') return any && api.skip();
    if (k == 'go' || k == 'grid' || (k == 'fin' && S.r < 2.5) || gE || cntN?.Q.length) return api.skip();
    return false;
  };
  addEventListener(
    'keydown',
    e => {
      if (e.repeat) return;
      const y = /^(Enter|Space|NumpadEnter)$/.test(e.code);
      if (S?.k == 'boot' ? !/^(F\d+|Alt|Meta|Control)/.test(e.code) && hit(1) : y && (document.activeElement?.tagName != 'BUTTON' || S || !cntN?.Q.length) && hit(0)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  addEventListener(
    'pointerdown',
    e => {
      if (S?.k == 'boot') return void hit(1);
      if (!e.target.closest?.('button,a,input,.x-pane')) hit(0);
    },
    true,
  );
  let ga = 0;
  setInterval(() => {
    const p = KB.gamepad(),
      a = !!p?.buttons.some((b, i) => b.pressed && (S?.k == 'boot' || i == 0));
    if (a && !ga && (S || gE)) hit(1);
    ga = a;
  }, 50);
  return api;
}
