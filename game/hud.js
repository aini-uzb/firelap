// Приборы гонки. Вид: docs/ui-fire.md. Светящееся (плитки, трубки, прицел, попадания) рисует hudgl.js, буквы и карта на странице: hud.css
// Правила скорости: страница меняется только когда изменилось значение, движение только через transform,
// рисунки (canvas) перерисовываются по ключу, пустой рисунок не трогается совсем.
import { ARMS } from './arms.js';
import { LOOK } from './warn.js';
import { ICON, kindOf } from './perk.js';
import { ART, GLYPH, mark as emblem, markURL, rgb } from './tile.js';
import { FPS, FR, SZ } from './arm_map.js';
import { HudGL, K } from './hudgl.js';
import { toneOf } from './tone.js';
import { many } from './glass.js';

const TAU = Math.PI * 2,
  WHITE = '#ffffff',
  AMBER = '#ffb81c',
  STOP = '#ff3d4a',
  LIME = '#a4f02a',
  SKY = '#2fc4ff',
  GREEN = '#2ee67a';
const cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  back = u => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, // вылет с лёгким перелётом
  C01 = h => rgb(h).map(v => v / 255),
  mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const HUE = ARMS.map(a => C01(a.h)),
  cW = [1, 1, 1],
  cR = C01(STOP),
  cD = [1, 0.13, 0.1], // тебя взяли на прицел
  cG = C01(GREEN),
  cY = C01('#ffd21a'),
  cS = C01(SKY),
  cV = C01('#8a7bff');
const mk = (tag, cls, par, t) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (t != null) e.textContent = t;
  par?.append(e);
  return e;
};
const set = (e, t) => {
  if (e._t !== t) {
    e._t = t;
    e.textContent = t;
  }
};
const cls = (e, c, on) => {
  const k = '_c' + c;
  if (e[k] !== !!on) {
    e[k] = !!on;
    e.classList.toggle(c, !!on);
  }
};
const prop = (e, k, v) => {
  const q = '_p' + k;
  if (e[q] !== v) {
    e[q] = v;
    e.style.setProperty(k, v);
  }
};
const show = (e, on) => {
  if (e._h !== !on) {
    e._h = !on;
    e.hidden = !on;
  }
};
// способности, которыми целятся: снаряд и луч летят в того, кто в уголках
const AIMED = [0, 1, 2, 4, 8, 10, 11, 12, 13, 14, 15];
// Низ экрана одной строкой под машиной: здоровье крылом влево, посередине изюминка и плитки, нитро крылом вправо, к шкале скорости.
// Всё вместе ниже 0,889 высоты: туда низ машины не доходит, даже когда она стоит и камера ближе всего (мерит check/hudaudit.js).
// Плитки: середина по ширине, сторона; нижний край у всех общий. Первая крупная слева, как в Blur
const PLACE = [
  [-2.1, 7],
  [4.9, 5.2],
  [10.9, 5.2],
];
const FOOT = 0.95, // от плиток до низа экрана
  SIDE = 14.8, // отсюда начинаются крылья
  WING = 25; // и не длиннее стольких
// где в плитке Очереди стоят снаряды, когда их 1, 2 и 3 (доли стороны и размер)
const SHOTS = [[], [[0, 0, 0.98]], [[-0.2, 0.05, 0.8], [0.2, -0.05, 0.8]], [[-0.27, 0.13, 0.66], [0, -0.03, 0.66], [0.27, -0.19, 0.66]]];

// Сообщения. Посередине сверху всегда одна строка, справа под временем одна (или две, когда середина пуста): вместе не больше двух.
// Важность: 5 опасность прямо сейчас, 4 куда ехать, 3 ход гонки, 2 что с машиной, 1 награда. Мелкое не перебивает важное, а ждёт или пропадает.
// Второе число: сколько секунд готово ждать очереди
const RANK = [
  [/^(Впереди|Перехватчик|Тебя берут|Берут в коробку|Шипы|Воронка!|Масло!|Мотор заглох|Кузов на исходе)/, 5, 0, 'bad'],
  [/^(Разворачивайся|Стрелка ведёт|Застрял|Возврат|Тормози)/, 4, 0, 'warn'],
  [/^(Последний круг|Личный рекорд|Все на финише|Три звезды|\d+$|.* вылетел$)/, 3, 3, 'gold'],
  [/^(Поехали|Идеальный старт|Круг |\d+:\d)/, 3, 1.5, ''],
  [/^(Щит выдержал|Ударная волна)/, 2, 0.6, 'good'],
];
// линия дороги на карте: широкий слабый свет, свет поуже, белое ядро
const ROAD = [['rgba(150,60,255,.22)', 2.9], ['rgba(178,84,255,.62)', 1.55], ['#f3e6ff', 0.72]];
// этого не говорим: полоса нитро и сама вспыхивает, а сбитого показывает строка с машинами
const MUTE = /^(Нитро|Нитро в прыжке|Двойное нитро|Воздушный мешок)$/;

export class Hud {
  constructor(g) {
    this.g = g;
    const B = (this.B = g.$('hud'));
    const R = (this.R = mk('div', 'vz'));
    B.prepend(R);
    this.gl = new HudGL(g.gl);
    this.gl.on = (...a) => g.AR?.art(...a);
    this.art();

    // мягкая тень под буквами в верхних углах: на небе и на снегу их иначе не прочесть
    mk('i', 'vz-sc', R);
    mk('i', 'vz-sc r', R);
    // место; под кругом светящаяся линия: сколько заезда уже позади
    const p = (this.pos = mk('div', 'vz-pos', R));
    this.pb = mk('b', '', p, '1');
    const pt = mk('div', '', p);
    this.p1 = mk('span', '', pt);
    this.p2 = mk('small', '', pt);
    this.pu = mk('s', '', mk('u', '', pt));
    // пять строк списка: первый, соседи и ты. Лесенка тем же почерком, что карта: светящаяся линия, точки машин, ты белой стрелкой
    this.li = mk('div', 'vz-li', R);
    this.lr = Array.from({ length: 5 }, () => {
      const r = mk('div', '', this.li);
      return { r, c: mk('i', '', r), n: mk('b', '', r), t: mk('span', '', r), g: mk('em', '', r) };
    });
    // время
    const t = (this.ti = mk('div', 'vz-ti', R));
    this.tc = mk('b', '', t, '0:00.000');
    this.td = mk('em', '', t);
    this.tu = mk('s', '', mk('u', '', t)); // сколько осталось, если время убывает

    // нижние углы: карта слева, скорость справа
    this.mc = mk('canvas', 'vz-map', R);
    const s = (this.sb = mk('div', 'vz-gas', R));
    this.gc = mk('canvas', '', s);
    this.gr = mk('i', '', s, 'N');
    mk('small', '', s, 'км/ч');
    const sb = mk('b', '', s);
    this.sv = mk('span', '', sb, '0');
    // размер букв сменили в настройках: рисунки пересчитываются под него
    if (window.ResizeObserver) new ResizeObserver(() => Math.abs((parseFloat(getComputedStyle(document.documentElement).fontSize) || 10) - this.u) > 0.01 && this.size()).observe(s);

    // имена и здоровье над соперниками
    this.tg = Array.from({ length: 5 }, () => {
      const e = mk('div', 'vz-tag', R),
        n = mk('span', '', e),
        u = mk('u', '', e);
      e.hidden = e._h = true;
      return { e, n, u, s: mk('s', '', u), i: mk('i', '', u), dy: 0 };
    });
    const f = (this.lf = mk('div', 'vz-tag vz-inf', R));
    this.ln = mk('span', '', f);
    const lu = mk('u', '', f);
    this.ls = mk('s', '', lu);
    this.lh = mk('i', '', lu);
    this.L = { c: null, a: 0, t: 0, lost: 0, pend: null, pt: 0, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, wx: 0, wy: 0, sx: 40, sy: 30, vsx: 0, vsy: 0, ok: 0, fl: 0, lk: 0 };
    // имя того, кто попал в тебя
    this.an = [0, 1].map(() => {
      const e = mk('span', 'vz-who', R);
      e.hidden = e._h = true;
      return e;
    });
    this.arcs = [];
    this.inc = [];
    this.mk = []; // мои попадания
    this.fl = []; // улетающие эмблемы
    this.br = []; // лопнувшие плитки
    this.it = []; // плитки: { k, x, y, s, … }
    this.ak = '';
    this.cx = this.cy = this.ry = 0;
    this.kick = { x: 0, y: 0, vx: 0, vy: 0 };
    this.hp = this.hg = 1;
    this.nv = 0;
    this.al = 0;
    // на телефоне плитки нажимаются пальцем: прозрачные кнопки поверх
    if (g.touch)
      this.tb = [0, 1, 2].map(i => {
        const e = mk('div', 'vz-tap', R),
          x = mk('em', '', e, '×');
        e.addEventListener('pointerdown', q => (q.preventDefault(), g.slot(i)));
        x.addEventListener('pointerdown', q => (q.preventDefault(), q.stopPropagation(), g.drop(i)));
        return e;
      });
    // изюминка машины: круглый значок слева от плиток, обводка копится до готовности
    this.pk = mk('div', 'vz-pk', R);
    this.pk.hidden = this.pk._h = true;
    this.me = g.$('msg');
    this.te = g.$('turn');
    this.fe = g.$('feed');
    this.S1 = null; // строка посередине: { a, b, t, p, c }
    this.SQ = []; // ждут очереди
    this.NL = []; // строки справа
    this.du = g.$('dead').querySelector(':scope > u');
    this.fr = 0;
    this.sT = 0;
    this.size();
    addEventListener('resize', () => this.size());
    document.fonts?.ready.then(() => (this.key = this.bk = null));
  }
  // эмблемы: сначала простые знаки, как только прочитана лента живых, ставим её
  art() {
    const S = 176,
      c = document.createElement('canvas');
    c.width = S;
    c.height = S * GLYPH.length;
    const x = c.getContext('2d');
    GLYPH.forEach((f, k) => x.drawImage(emblem(q => f(q, 1), ARMS[k]?.h || WHITE, S), 0, k * S));
    this.gl.atlas(c, 1, GLYPH.length);
    this.FPS = 0;
    fetch('assets/arms.webp')
      .then(async r => {
        const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply' }) /* для ImageBitmap движок сам прозрачность не домножает */;
        this.gl.atlas(b, FR, Math.round(b.height / SZ));
        this.FPS = FPS;
        // неподвижные кадры для ленты «кто кого» и карточек
        const c = document.createElement('canvas');
        c.width = c.height = 112;
        const y = c.getContext('2d');
        for (let k = 0; k < ARMS.length; k++) {
          y.clearRect(0, 0, 112, 112);
          y.drawImage(b, 0, k * SZ, SZ, SZ, 0, 0, 112, 112);
          ART.url[k] = c.toDataURL();
        }
        b.close();
      })
      .catch(() => {});
  }

  // первый показ каждой надписи браузер рисует через свой шейдер: один раз показываем копию приборов почти прозрачной под экраном загрузки
  async warm() {
    const { g } = this,
      W = document.createElement('div');
    W.id = 'hw';
    for (const o of [this.B, g.$('dead'), g.$('kcT')]) {
      const c = o.cloneNode(true),
        A = o.querySelectorAll('canvas');
      for (const e of [c, ...c.querySelectorAll('[hidden]')]) e.removeAttribute('hidden');
      c.querySelectorAll('canvas').forEach((e, i) => A[i].width && A[i].height && e.getContext('2d').drawImage(A[i], 0, 0));
      for (const e of c.querySelectorAll('b, em, span, small')) if (!e.childNodes.length) e.textContent = '88';
      W.append(c);
    }
    document.body.append(W);
    // и светящуюся часть: все виды сразу, прозрачно
    const G = this.gl;
    G.begin(this.W, this.H, 0);
    for (let k = 0; k < 10; k++) G.add(k, 40, 40, 60, 60, cW, 0.004, 0.5, 0.5, 0.5);
    G.draw();
    const n = () => Promise.race([new Promise(q => requestAnimationFrame(() => setTimeout(q, 0))), new Promise(q => setTimeout(q, 120))]);
    for (let i = 0; i < 4; i++) await n();
    W.remove();
  }
  size() {
    this.W = innerWidth || 1280;
    this.H = innerHeight || 720;
    this.u = parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;
    this.k = Math.min(devicePixelRatio || 1, 2);
    const c = (e, w, h) => {
      e.width = Math.round(w * this.u * this.k);
      e.height = Math.round(h * this.u * this.k);
    };
    c(this.mc, 20, 20);
    c(this.gc, 25, 25);
    // на широких мониторах края приборов не уезжают в самые углы: глазу до них далеко
    this.sx = Math.max(0, this.W - 150 * this.u) / 2;
    this.R.style.setProperty('--sx', this.sx.toFixed(1) + 'px');
    document.documentElement.style.setProperty('--hx', this.sx.toFixed(1) + 'px');
    // нижняя строка это рисунки, а не буквы: при крупном интерфейсе она остаётся такой, чтобы не залезть на машину
    this.uc = Math.min(this.u, this.H / 72, this.W / 100);
    this.key = this.bk = this.mk_ = null;
    this.center(0);
    this.L.c = null;
  }
  // точка мира на экране: px, py, расстояние от камеры pw
  pr(x, y, z) {
    const a = this.g.cam.matrixWorldInverse.elements,
      p = this.g.cam.projectionMatrix.elements,
      X = a[0] * x + a[4] * y + a[8] * z + a[12],
      Y = a[1] * x + a[5] * y + a[9] * z + a[13],
      Z = a[2] * x + a[6] * y + a[10] * z + a[14];
    this.pw = -Z;
    if (Z > -0.3) return false;
    this.px = ((p[0] * X + p[8] * Z) / -Z) * 0.5 * this.W + 0.5 * this.W;
    this.py = 0.5 * this.H - ((p[5] * Y + p[9] * Z) / -Z) * 0.5 * this.H;
    return true;
  }
  // угол на точку относительно взгляда камеры: 0 впереди, вправо плюс
  ang(dx, dz) {
    const e = this.g.cam.matrixWorld.elements,
      s = dx * e[0] + dz * e[2],
      f = -(dx * e[8] + dz * e[10]);
    return Math.atan2(s, f);
  }

  // ---------- новая гонка
  reset() {
    this.arcs.length = this.inc.length = this.mk.length = this.fl.length = this.br.length = this.it.length = this.gl.P.length = 0;
    this.ak = '';
    this.hp = this.hg = 1 - this.g.P.dmg;
    this.L.c = this.L.pend = null;
    this.L.a = this.L.lk = 0;
    this.key = this.bk = this.mk_ = null;
    this.sT = 0;
    this.al = 0;
    this.pl = null;
    this.S1 = null;
    this.SQ.length = 0;
    for (const n of this.NL.splice(0)) n.e.remove();
    this.hush();
    this.heal();
  }
  // приборы не должны пропасть, что бы ни случилось: одно «не число» живёт в сглаживании вечно, поэтому такие места возвращаются к началу
  heal() {
    const k = this.kick;
    for (const a in k) if (!isFinite(k[a])) k[a] = 0;
    if (!isFinite(this.ry)) this.ry = 0;
    for (const a of ['al', 'nv', 'hp', 'hg', 'hF', 'nF', 'nb']) if (!isFinite(this[a] ?? 0)) this[a] = 0;
    for (const s of this.it) if (!isFinite(s.x + s.y + s.s + s.on + s.vx + s.vy + s.vs)) s.x = null;
  }

  // ---------- каждый кадр
  frame(dt) {
    const g = this.g,
      G = this.gl;
    if (g.st == 'menu') return;
    this.fr++;
    this.heal();
    G.begin(this.W, this.H, g.calm ? 0 : dt);
    if (g.P.wr && this.du) prop(this.du, '--v', cl((g.P.wrT || 0) / 3.1, 0, 1).toFixed(2));
    this.center(dt);
    // цифры и рисунки чаще тридцати раз в секунду глаз не различает, а страница на каждую смену пересчитывается целиком
    if (this.due('time', 0.033, dt)) this.time();
    if (this.due('gauge', 0.025, dt)) this.gauge();
    if (this.due('map', 0.03, dt)) this.map();
    const on = (g.st == 'race' || g.st == 'finish') && !g.ph,
      B = document.body.classList,
      vis = !this.B.hidden && g.st != 'finish' && !g.ph && !g.KC && !g.P.wr && !B.contains('intro');
    cls(this.B, 'fin', g.st == 'finish'); // за чертой говорят место и итоги
    this.al = g.calm ? +vis : cl(this.al + (vis ? dt / 0.22 : -dt / 0.08), 0, 1);
    this.wash(dt, vis);
    this.incoming(dt);
    this.hits(dt);
    this.lock(dt, on);
    this.marks(dt);
    // пульт чуть едет за машиной и отдаёт на выстрел и попадание
    const k = this.kick;
    for (const a of ['x', 'y']) {
      k['v' + a] += (-k[a] * 420 - k['v' + a] * 26) * Math.min(dt, 0.02);
      k[a] += k['v' + a] * Math.min(dt, 0.02);
      if (Math.abs(k[a]) < 0.02 && Math.abs(k['v' + a]) < 0.4) k[a] = k['v' + a] = 0;
    }
    this.bars(dt);
    this.slots(dt);
    this.glint(dt);
    if (!g.calm) G.flySparks(dt, this.u);
    this.tags(dt, on);
    this.tick(dt);
    if ((this.sT -= dt) <= 0) {
      this.sT = 0.09;
      this.slow();
    }
  }
  // зовёт main.js сразу после готового кадра
  draw() {
    const B = document.body.classList;
    if (this.g.st != 'menu' && !B.contains('w-over') && !B.contains('w-sets') && !B.contains('w-how') && !B.contains('w-book') && !B.contains('w-photo')) this.gl.draw();
  }

  due(k, s, dt) {
    const q = this.dueT || (this.dueT = {}),
      v = (q[k] ?? 0) - dt;
    if (v > 0) {
      q[k] = v;
      return false;
    }
    q[k] = Math.max(0, v + s);
    return true;
  }

  // середина нижней строки. Стоит на месте, только чуть наклоняется вместе с машиной
  center(dt) {
    const { P, camI } = this.g,
      r = camI == 0 ? cl((P.r || 0) * 0.16, -0.22, 0.22) : 0;
    this.cx = this.W / 2;
    this.cy = this.H - (FOOT + PLACE[0][1] / 2) * this.uc;
    this.ry = isFinite(this.ry) ? this.ry + (r - this.ry) * (1 - Math.exp(-dt * 8)) : 0;
    const v = cl(((P.speed || 0) - 3) / 14, 0, 1);
    this.gv = isFinite(this.gv) ? this.gv + (v - this.gv) * (1 - Math.exp(-dt * 5)) : v;
  }

  // точка у края экрана в сторону угла a: 0 впереди, вправо плюс. Низ посередине занят плитками, поэтому оттуда сдвигаем вбок
  edge(a, m = 11) {
    const { W, H, u } = this,
      s = Math.sin(a),
      c = Math.cos(a);
    let X = W / 2 + s * (W / 2 - m * u) * 0.86,
      Y = H * 0.47 - c * (H / 2 - m * u) * 0.86;
    if (c < -0.5) {
      const q = s >= 0 ? 1 : -1;
      X = W / 2 + q * Math.max(Math.abs(X - W / 2), 24 * u);
      Y = Math.min(Y, H - 12 * u);
    }
    // слева сверху место и список, справа сверху время, в нижних углах карта и шкала
    const sx = this.sx;
    if (X < 34 * u + sx) Y = Math.max(Y, 34 * u);
    if (X > W - 34 * u - sx) Y = Math.max(Y, 22 * u);
    if (X < 24 * u + sx || X > W - 29 * u - sx) Y = Math.min(Y, H - 27 * u);
    return [X, Y];
  }

  // ---------- попадание в тебя: src машина или {x, z}; k способность (нет: удар кузовом), n сила 0..1
  hit(src, k, n = 0.4, name = '') {
    const P = this.g.P,
      A = this.arcs;
    // мина и гроза бьют в упор: направления нет, загораются все края
    // стрелок без места (его машина в комнате ещё не приехала): направления тоже нет. Раньше отсюда в отдачу попадало «не число», и плитки с нитро пропадали до перезапуска
    if (src && !(isFinite(src.x) && isFinite(src.z))) src = null;
    let all = !src;
    const p = src && { x: src.x, z: src.z };
    if (p && Math.hypot(p.x - P.x, p.z - P.z) < 1) all = true;
    let a = A.find(q => q.k === k && q.src === src && q.t < 0.55 && !q.all == !all);
    if (a) {
      a.n = Math.min(1, a.n + n * 0.5);
      a.t = Math.min(a.t, 0.06);
    } else {
      a = { src, p, k, n: cl(n, 0.12, 1), t: 0, all, name, c: k == null ? cR : HUE[k], a: all ? 0 : this.ang(p.x - P.x, p.z - P.z) };
      A.push(a);
      if (A.length > 4) A.shift();
      const [X, Y] = this.edge(a.a);
      if (!all && !this.g.calm) this.gl.sparks(X, Y, a.c, 10, 34 * this.u, 0, 3 * this.u, 0.5, 1.2);
    }
    if (!this.g.calm) {
      const q = p ? this.ang(p.x - P.x, p.z - P.z) : 0;
      this.kick.vx -= Math.sin(q) * 34 * (0.4 + n);
      this.kick.vy += 26 * (0.3 + n);
    }
  }
  // края кадра: мало здоровья, гнев от попаданий
  wash(dt, vis) {
    const { W, H } = this,
      { P, st } = this.g,
      h = 1 - P.dmg;
    if (vis && h < 0.27 && st == 'race') {
      const b = this.g.calm ? 0.4 : 0.28 + 0.24 * Math.sin(this.fr * 0.13);
      this.gl.add(K.EDGE, W / 2, H / 2, W, H, cR, b * this.al, 0, 1, 0, 0, 0, 0, 0, 1);
    }
  }
  hits(dt) {
    const A = this.arcs,
      { P } = this.g,
      { W, H, u } = this,
      G = this.gl,
      LIFE = 0.95;
    let nl = 0;
    for (let i = A.length - 1; i >= 0; i--) if ((A[i].t += dt) > LIFE || P.wr) A.splice(i, 1);
    for (const a of A) {
      const s = a.src;
      if (s && !a.all && !s.wr && !s.out && !s.hid && isFinite(s.x)) {
        a.p.x = s.x;
        a.p.z = s.z;
      }
      if (!a.all) a.a += wrap(this.ang(a.p.x - P.x, a.p.z - P.z) - a.a) * (1 - Math.exp(-dt * 20));
      const t = a.t / LIFE,
        o = Math.min(1, a.t / 0.05) * (1 - t) ** 1.5;
      G.add(K.EDGE, W / 2, H / 2, W, H, a.c, o * (0.55 + 0.75 * a.n), a.a, 0.75 + 0.5 * a.n, 0, 0, 0, 0, 0, a.all ? 1 : 0);
      // кто попал: имя у края с той стороны, без больших значков. Без стороны имя стоит посередине, если об этом не говорит уже сообщение
      if (a.name && nl < 2 && !(a.all && this.S1) && !(nl && this.an[0]._t === a.name)) {
        const [X, Y] = a.all ? [W / 2, H * 0.24] : this.edge(a.a);
        this.label(this.an[nl++], a.name, X, Y, cl((LIFE - a.t) / 0.25, 0, 1));
      }
    }
    for (; nl < 2; nl++) show(this.an[nl], false);
  }
  label(e, t, x, y, o) {
    // длинное имя не заходит на карту и шкалу внизу и за края экрана
    const u = this.u,
      h = (t.length * 0.62 + 0.8) * u,
      low = y > this.H - 28 * u;
    x = cl(x, this.sx + (low ? 23 : 1) * u + h, this.W - this.sx - (low ? 28 : 1) * u - h);
    set(e, t);
    show(e, true);
    prop(e, 'opacity', o.toFixed(2));
    e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
  }
  // живая эмблема способности k
  sprite(k, x, y, s, a, fl = 0, rz = 0, ry = 0, hot = 0) {
    const f = this.FPS ? (this.gl.u.t.value * (this.FPS[k] || 16) + k * 5) % this.gl.cols : 0;
    this.gl.add(K.ART, x, y, s, s, HUE[k], a, hot, 0, 0, rz, 0, ry, 0, f, k, fl);
  }

  // ---------- что летит в тебя: плитка у края с той стороны, стрелки к машине, край наливается цветом
  incoming(dt) {
    const { P, AR, st } = this.g,
      { u, W, H } = this,
      I = this.inc,
      G = this.gl;
    I.length = 0;
    let near = null;
    if (st == 'race' && AR?.on && !P.wr && !(P.ghost > 0) && !this.g.KC) {
      // список точный: в нём только то, что попадёт, и время до удара (warn.js)
      for (const q of AR.threats) {
        const dx = q.x - P.x,
          dz = q.z - P.z,
          a = this.ang(dx, dz),
          o = I.find(w => w.k === q.k && Math.abs(wrap(w.a - a)) < 0.4);
        // рой летит кучей: одна тревога на всех, по ближнему
        if (o) {
          if (q.t < o.t) Object.assign(o, { t: q.t, a, w: Math.atan2(dx, dz) });
          continue;
        }
        const w = { a, t: q.t, k: q.k, w: Math.atan2(dx, dz) };
        I.push(w);
        if (!near || q.t < near.t) near = w;
      }
    }
    const T_ = this.wt || (this.wt = []); // память: плитка появляется и гаснет плавно, угол не прыгает
    for (const q of I) {
      let m = T_.find(w => w.k === q.k && Math.abs(wrap(w.a - q.a)) < 1.2);
      if (!m) T_.push((m = { k: q.k, a: q.a, o: 0, t: q.t, ph: 0 }));
      m.a += wrap(q.a - m.a) * (1 - Math.exp(-dt * 14));
      m.t = q.t;
      m.w = q.w; // сторона в мире: по ней main.js кладёт дуги на дорогу
      m.on = 1;
    }
    for (let i = T_.length - 1; i >= 0; i--) {
      const m = T_[i];
      m.o = cl(m.o + (m.on ? dt / 0.1 : -dt / 0.16), 0, 1);
      if (!m.on && m.o <= 0) {
        T_.splice(i, 1);
        continue;
      }
      if (!m.on) m.t = Math.max(0, m.t - dt);
      m.on = 0;
      m.n = cl(1 - m.t / LOOK, 0, 1); // сам снаряд на экране не показываем: по этому числу main.js красит корму красным
    }
    if (near) this.g.snd.warn(1 - near.t / LOOK, Math.sin(near.a)); // тревога нарастает сама
    this.danger(dt);
  }
  // тебя взяли на прицел: красные уголки сходятся к твоей машине, пока снаряд летит (сошлись, значит удар: щит или рывок сейчас),
  // край экрана с той стороны наливается красным. Моргает всё чаще. Дуги на асфальте и свет на корме рисует threat в main.js
  danger(dt) {
    const { P, calm } = this.g,
      { u, W, H } = this,
      G = this.gl,
      Q = this.dgr || (this.dgr = { o: 0, n: 0, ph: 0, a: 0, x: 0, y: 0, s: 0 });
    let b = null;
    for (const m of this.wt) if (!b || (m.n || 0) > (b.n || 0)) b = m;
    Q.o = b ? b.o : Math.max(0, Q.o - dt / 0.16);
    if (b) {
      if (!Q.s) ((Q.n = b.n || 0), (Q.a = b.a), (Q.ph = 0));
      Q.n += ((b.n || 0) - Q.n) * (1 - Math.exp(-dt * 16));
      Q.a += wrap(b.a - Q.a) * (1 - Math.exp(-dt * 14));
    }
    if (Q.o <= 0.01) {
      Q.s = 0;
      return;
    }
    Q.ph += dt * (9 + 34 * Q.n * Q.n);
    const p = calm ? 0.7 : 0.5 + 0.5 * Math.cos(Q.ph),
      al = Q.o * this.al;
    G.add(K.EDGE, W / 2, H / 2, W, H, cD, al * (0.3 + 0.85 * Q.n) * (0.5 + 0.5 * p), Q.a, 1.15, 0, 0, 0, 0, 0, 0);
    if (!this.pr(P.x, this.g.y(P) + 0.6, P.z)) return;
    const X = this.px,
      Y = this.py,
      f = this.g.cam.projectionMatrix.elements[5] * H * 0.5,
      e = Q.s ? 1 - Math.exp(-dt * 26) : 1,
      m = 1.02 + 1.35 * Math.pow(1 - Q.n, 1.4);
    Q.x += (X - Q.x) * e;
    Q.y += (Y - Q.y) * e;
    Q.s = 1;
    const w = cl((1.32 * f) / this.pw, 3 * u, 34 * u) * 2 * m,
      h = cl((0.92 * f) / this.pw, 2.4 * u, 24 * u) * 2 * m;
    G.add(K.LOCK, Q.x, Q.y, w, h, cD, al * (0.45 + 0.55 * Q.n) * (0.62 + 0.38 * p), 1, 0.35 * p + 0.5 * Q.n * p, 0, 0, 0, 0, 0, 0.3 + 0.1 * Q.n);
  }

  // ---------- плитки у бампера: первая крупная, она стреляет; остальные ждут справа
  // Стоящая машина ближе всего к камере, её бампер ниже: крупная плитка на месте чуть меньше и на ходу вырастает
  at(i) {
    const u = this.uc,
      p = PLACE[Math.min(i, 2)],
      s = p[1] * (i ? 1 : 0.79 + 0.21 * this.gv);
    return [p[0] * u, ((PLACE[0][1] - s) / 2) * u, s * u];
  }
  slots(dt) {
    const { P, AR, st, calm } = this.g,
      u = this.uc,
      G = this.gl,
      on = !!AR?.on && st != 'menu',
      a = on && P.arm ? P.arm : [],
      key = (on ? 'o' : '-') + a.join();
    if (key != this.ak) {
      this.ak = key;
      this.arrange(a);
    }
    const X0 = this.cx + this.kick.x * u,
      Y0 = this.cy + Math.min(this.kick.y, 0.2) * this.uc,
      A = this.al,
      emp = P.emp > 0 && !calm ? 0.45 + 0.55 * +(Math.sin(this.fr * 1.7) * Math.sin(this.fr * 0.61) > -0.2) : 1,
      tilt = 0.3;
    this.perkStep(X0, Y0);
    if (on && A > 0)
      for (let i = 0; i < 3; i++) {
        const f = (this.gh || (this.gh = [1, 1, 1]))[i],
          w = i < this.it.length ? 0 : 1;
        this.gh[i] = f + (w - f) * (1 - Math.exp(-dt * 9));
        const [x, y, s] = this.at(i);
        G.add(K.EMPTY, X0 + x, Y0 + y, s * 1.24, s * 1.24, cV, A * this.gh[i]);
      }
    const h = Math.min(dt, 0.033) / 3;
    // активная рисуется последней: при смене она проходит поверх
    for (let i = this.it.length - 1; i >= 0; i--) {
      const s = this.it[i],
        [tx, ty, ts] = this.at(i);
      s.t += dt;
      if (calm || s.x == null) {
        s.x = tx;
        s.y = ty;
        s.s = ts;
        s.vx = s.vy = s.vs = 0;
      } else
        for (let q = 0; q < 3; q++) {
          s.vx += ((tx - s.x) * 330 - s.vx * 25) * h;
          s.vy += ((ty - s.y) * 330 - s.vy * 25) * h;
          s.vs += ((ts - s.s) * 330 - s.vs * 23) * h;
          s.x += s.vx * h;
          s.y += s.vy * h;
          s.s += s.vs * h;
        }
      s.on += ((i ? 0.12 : 1) - s.on) * (1 - Math.exp(-dt * 12));
      s.fl = Math.max(0, s.fl - dt * 4.2);
      const born = calm ? 1 : cl(s.t / 0.26, 0, 1),
        z = s.s * (born < 1 ? 1.7 - 0.7 * back(born) : 1) * (1 + 0.1 * s.fl),
        c = HUE[s.k],
        o = A * emp * cl(s.t / 0.07, 0, 1),
        // уходящая в конец ныряет под соседей
        dip = Math.abs(s.vx) > 30 * u && i ? 0.8 * u : 0,
        bob = calm ? 0 : Math.sin(G.u.t.value * 2.1 + s.k * 1.7) * 0.11 * u,
        X = X0 + s.x,
        Y = Y0 + s.y + dip;
      G.add(K.TILE, X, Y, z * 1.62, z * 1.62, c, o, s.on, s.fl, 0, 0, tilt, this.ry, s.k);
      if (s.k == 0) {
        const n = cl(P.arm[i] === 0 && i == a.indexOf(0) ? P.mag || 3 : 3, 1, 3);
        if (s.n !== n) s.n = n;
        SHOTS[n].forEach(([ax, ay, k], q) => {
          // оставшиеся снаряды плавно съезжаются
          const L = s.L[q] || (s.L[q] = [ax, ay, k]);
          for (let j = 0; j < 3; j++) L[j] += ([ax, ay, k][j] - L[j]) * (1 - Math.exp(-dt * 11));
          this.sprite(0, X + L[0] * z, Y + L[1] * z + bob * (1 + q * 0.3), z * L[2], o, s.fl * 0.6, 0, this.ry, 0.1 * s.on);
        });
      } else this.sprite(s.k, X + this.ry * u * 3, Y - 0.02 * z + bob, z * 1.16, o * (0.82 + 0.18 * s.on), s.fl * 0.7, 0, this.ry * 0.6, 0.12 * s.on);
      if (!calm && A > 0.9 && Math.random() < dt * (i ? 1.2 : 5.5)) {
        // с края стекла срывается искра
        const e = Math.random() * 4,
          k = z * 0.5,
          v = (e % 1) * 2 - 1,
          [ex, ey] = e < 1 ? [v * k, -k] : e < 2 ? [k, v * k] : e < 3 ? [v * k, k] : [-k, v * k];
        G.sparks(X + ex, Y + ey, c, 1, 6 * u, 5 * u, 0, 0.7, 0.9);
      }
    }
    // лопнувшая плитка: стекло рассыпается светом
    for (let i = this.br.length - 1; i >= 0; i--) {
      const b = this.br[i];
      if ((b.t += dt) > 0.42) {
        this.br.splice(i, 1);
        continue;
      }
      const q = b.t / 0.42;
      G.add(K.TILE, X0 + b.x, Y0 + b.y, b.s * 1.62, b.s * 1.62, HUE[b.k], A, 1, 1 - q, 0.05 + q, 0, tilt, this.ry, b.k);
    }
    // эмблема улетает: вперёд к горизонту, назад на зрителя, выброшенная падает
    for (let i = this.fl.length - 1; i >= 0; i--) {
      const f = this.fl[i],
        L = f.w == 'd' ? 0.5 : 0.36;
      if ((f.t += dt) > L) {
        this.fl.splice(i, 1);
        continue;
      }
      const q = f.t / L,
        x0 = X0 + f.x,
        y0 = Y0 + f.y;
      let x = x0,
        y = y0,
        s = f.s,
        r = 0;
      if (f.w == 'f') {
        const e = q * q * (3 - 2 * q);
        x += (this.W / 2 - x0) * e * 0.8;
        y += (this.H * 0.44 - y0) * e;
        s *= 1 - 0.88 * e;
      } else if (f.w == 'b') {
        y += (this.H - y0 + 6 * u) * q * q;
        s *= 1 - 0.35 * q;
      } else {
        x -= 7 * u * q;
        y += (-4 * q + 26 * q * q) * u;
        r = -1.6 * q;
        s *= 1 - 0.3 * q;
      }
      this.sprite(f.k, x, y, s, cl((1 - q) * 3, 0, 1), 0.5 * (1 - q), r);
      if (f.w != 'd' && Math.random() < dt * 70) G.sparks(x, y, HUE[f.k], 1, 9 * u, 0, s * 0.3, 0.4);
    }
    if (this.tb)
      this.tb.forEach((e, i) => {
        const [x, y, s] = this.at(i);
        show(e, i < this.it.length);
        e.style.transform = `translate(${(X0 + x - s / 2).toFixed(0)}px,${(Y0 + y - s / 2).toFixed(0)}px)`;
        prop(e, 'width', s.toFixed(0) + 'px');
        prop(e, 'height', s.toFixed(0) + 'px');
      });
  }
  perk(w) {
    const e = this.pk;
    if (this.g.calm || !e) return;
    e.classList.remove('pk-full', 'pk-go');
    void e.offsetWidth;
    e.classList.add('pk-' + w);
  }
  // значок изюминки едет вместе с плитками
  perkStep(X0, Y0) {
    const { P, PK, st, KC, ph } = this.g,
      p = P.pk,
      e = this.pk,
      on = !!p && st == 'race' && !P.wr && !KC && !ph && this.al > 0;
    show(e, on);
    if (!on) return;
    if (this.pkI !== p) {
      this.pkI = p;
      e.innerHTML = `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21.5"/><circle class="r" cx="24" cy="24" r="21.5" pathLength="100"/><path transform="translate(12 12)" d="${ICON[kindOf(p)]}"/></svg>`;
      this.pkR = e.querySelector('.r');
      this.pkV = -1;
    }
    const v0 = this.uc / this.u;
    e.style.transform = `translate(${(X0 - 13.3 * this.uc).toFixed(1)}px,${(Y0 + (PLACE[0][1] / 2 - 5.5) * this.uc).toFixed(1)}px) scale(${v0.toFixed(3)})`;
    const r = PK.ready(P),
      v = Math.round(r * 50) * 2,
      l = PK.live(P);
    if (v != this.pkV) {
      this.pkV = v;
      this.pkR.style.strokeDashoffset = 100 - v;
    }
    cls(e, 'pk-ok', r >= 1);
    cls(e, 'pk-on', l);
  }
  arrange(a) {
    const I = this.it,
      old = I.map(s => s.k),
      n = a.length,
      rot = old.length == n && n > 1 && a.every((k, i) => k === old[(i + 1) % n]),
      cut = old.length == n + 1 ? old.findIndex((_, j) => old.filter((_, i) => i != j).every((k, i) => k === a[i])) : -1;
    let nx;
    const pop = s => {
      if (s.x == null) return;
      this.br.push({ k: s.k, x: s.x, y: s.y, s: s.s, t: 0 });
      if (!this.g.calm) this.gl.sparks(this.cx + s.x, this.cy + s.y, HUE[s.k], 8, 20 * this.uc, 6 * this.uc, s.s * 0.6, 0.45, 0.9);
    };
    const ui = this.g.snd.UIS;
    if (rot) {
      ui.swap(a[0]);
      nx = [...I.slice(1), I[0]];
      nx[0].fl = Math.max(nx[0].fl, 0.5);
    } else if (cut >= 0) {
      const j = this.out && this.out.j != null && old[this.out.j] === this.out.k ? this.out.j : cut;
      nx = I.filter((_, i) => i != j);
      pop(I[j]);
      if (!j && n) ui.slotin(a[0]);
    } else {
      // что совпало, остаётся на месте, остальное появляется
      const free = [...I];
      nx = a.map(k => {
        const i = free.findIndex(s => s.k === k);
        return i < 0 ? null : free.splice(i, 1)[0];
      });
      if (this.al > 0.5) free.forEach(pop);
      nx = nx.map((s, i) => {
        if (s) return s;
        const [x, y, z] = this.at(i);
        if (!this.g.calm && this.al > 0.5) this.gl.sparks(this.cx + x, this.cy + y, HUE[a[i]], 18, 26 * this.uc, 10 * this.uc, z * 0.8, 0.7, 1.1);
        return { k: a[i], x, y, s: z, vx: 0, vy: 0, vs: 0, on: 0, fl: 1, t: 0, L: [] };
      });
    }
    this.out = null;
    this.it = nx;
  }
  // выстрел: эмблема срывается с плитки
  shot(k, bk) {
    if (k < 0 || k == null) return;
    this.out = { k, j: 0 };
    this.g.snd.UIS.slot();
    this.fly(k, 0, bk ? 'b' : 'f');
    if (this.it[0]) this.it[0].fl = 1;
    if (!this.g.calm) this.kick.vy += bk ? -34 : 40;
  }
  drop(j, k) {
    this.out = { k, j };
    this.fly(k, j, 'd');
  }
  fly(k, j, w) {
    if (this.g.calm) return;
    const s = this.it[j] || {},
      [x, y, z] = this.at(j);
    let ox = 0,
      oy = 0,
      m = 1.16;
    if (k == 0 && w != 'd') {
      // у Очереди улетает крайний снаряд, остальные остаются
      const L = SHOTS[cl(s.n || 1, 1, 3)].at(-1);
      [ox, oy, m] = [L[0] * z, L[1] * z, L[2]];
    }
    this.fl.push({ k, x: (s.x ?? x) + ox, y: (s.y ?? y) + oy, s: (s.s ?? z) * m, w, t: 0 });
  }

  // ---------- нитро и здоровье: два крыла от плиток к краям. Нитро горит с конца, как в Asphalt, здоровье делится на десять долей
  // длина крыла: сколько свободно до карты и шкалы скорости, их размер зависит от крупности букв
  wing() {
    return cl((this.W / 2 - this.sx - 27.4 * this.u) / this.uc - SIDE, 7, WING);
  }
  // где на экране конец полосы при заполнении v: s = 1 нитро справа, -1 здоровье слева
  tip(v, s) {
    return this.W / 2 + s * (SIDE + this.wing() * v) * this.uc;
  }
  bars(dt) {
    const { P, calm } = this.g,
      { W, H } = this,
      u = this.uc,
      G = this.gl,
      A = this.al,
      n = cl(P.nos, 0, 1),
      h = P.wr ? 0 : cl(1 - P.dmg, 0, 1),
      q = 4.6 * u, // высота вместе со свечением
      len = this.wing() * u,
      w = len + 1.9 * q,
      X = SIDE * u + len / 2,
      Y = H - FOOT * u - 0.22 * q + this.kick.y * u * 0.25,
      dx = this.kick.x * u * 0.4;
    if (h < this.hp - 0.012) {
      this.hF = 1;
      if (!calm && this.al > 0.5) G.sparks(this.tip(h, -1), Y, cR, 12, 30 * u, 8 * u, u, 0.6, 1.1);
    } else if (h > this.hp + 0.03) this.hF = 0.8;
    this.hp = h;
    // потерянное догоняет через миг
    if (this.hF < 0.4) this.hg += (h - this.hg) * (1 - Math.exp(-dt * 7));
    if (h > this.hg) this.hg = h;
    this.nv += (n - this.nv) * (1 - Math.exp(-dt * 22));
    this.hF = Math.max(0, (this.hF || 0) - dt * 2.4);
    this.nF = Math.max(0, (this.nF || 0) - dt * 3);
    // щит: сколько ему осталось, от того, сколько дали
    const sh = Math.max(0, P.sh || 0);
    this.sm = sh > 0 ? Math.max(this.sm || 0, sh) : 0;
    const two = P.nosM == 2 && P.nosOn,
      to = P.nosOn ? (two ? 1 : 0.6) : 0;
    this.nb = (this.nb || 0) + (to - (this.nb || 0)) * (1 - Math.exp(-dt * 18));
    if (A <= 0) return;
    const col = h > 0.55 ? mix3(cY, cG, cl((h - 0.55) / 0.25, 0, 1)) : mix3(cR, cY, cl((h - 0.25) / 0.3, 0, 1)),
      full = this.nv > 0.985 && !P.nosOn && !calm ? 0.1 + 0.1 * Math.sin(this.fr * 0.12) : 0;
    G.add(K.TUBE, W / 2 + X + dx, Y, w, q, cW, A, this.nv, this.nv, this.nb, 0, 0, 0, 1, 0, Math.max(this.nF, full), P.emp > 0 ? 1 : 0, 0.28);
    G.add(K.TUBE, W / 2 - X + dx, Y, w, q, col, A, h, this.hg, 0, 0, 0, 0, -1, 1, this.hF * 0.7, h < 0.27 && !calm ? 1 : 0, sh > 0 ? cl(sh / this.sm, 0.02, 1) : 0);
    // с горящего края летят искры
    if (P.nosOn && !calm && Math.random() < dt * (two ? 90 : 45)) G.P.length < 100 && G.P.push({ x: this.tip(n, 1), y: Y + (Math.random() - 0.5) * u, vx: (24 + Math.random() * 40) * u, vy: (Math.random() - 0.6) * 16 * u, l: 0.3, L: 0.3, s: 0.9, c: [0.95, 0.4, 1] });
  }
  // скорость чуть искрится: звёздочки на шкале и у цифр, чем быстрее, тем чаще
  glint(dt) {
    const { P, calm, st } = this.g,
      { u, W, H } = this,
      L = this.gs || (this.gs = []),
      v = cl((P.speed || 0) / 70, 0, 1.2);
    if (!calm && this.al > 0.5 && st != 'grid' && L.length < 14 && Math.random() < dt * (1.5 + 13 * v + (P.nosOn ? 14 : 0))) {
      const cx = W - this.sx - 14.3 * u,
        cy = H - 14.3 * u,
        e = Math.PI * (0.75 + 1.5 * cl(P.rpm / 9000, 0, 1));
      if (Math.random() < 0.55) {
        const a = e - Math.random() ** 2 * 1.4;
        L.push({ x: cx + Math.cos(a) * 8.85 * u, y: cy + Math.sin(a) * 8.85 * u, t: 0, L: 0.35 + Math.random() * 0.4, s: 1.2 + Math.random() * 1.6 });
      } else L.push({ x: W - this.sx - (8 + Math.random() * 13) * u, y: H - (2.4 + Math.random() * 6) * u, t: 0, L: 0.4 + Math.random() * 0.45, s: 1.3 + Math.random() * 2 });
    }
    for (let i = L.length - 1; i >= 0; i--) {
      const q = L[i];
      if ((q.t += dt) > q.L) {
        L.splice(i, 1);
        continue;
      }
      const f = Math.sin((q.t / q.L) * Math.PI);
      this.gl.add(K.STAR, q.x, q.y, q.s * 2 * u * (0.5 + 0.5 * f), q.s * 2 * u * (0.5 + 0.5 * f), i % 3 ? [0.78, 0.4, 1] : [1, 0.45, 0.95], f * this.al, 0, 0, 0, q.t * 1.4 + i);
    }
  }
  // подобрал нитро: полоса вспыхивает
  gain() {
    this.nF = 1;
    if (!this.g.calm && this.al > 0.5) this.gl.sparks(this.tip(this.nv, 1), this.H - 1.9 * this.uc, [0.95, 0.4, 1], 16, 24 * this.uc, 8 * this.uc, 2 * this.uc, 0.6, 1.1);
  }

  // ---------- прицел
  lock(dt, on) {
    const { P, AR, st, calm } = this.g,
      L = this.L,
      u = this.u,
      bk = this.g.lookB(),
      want = on && st == 'race' && AR?.on && !P.wr && !this.g.KC ? AR.lock : null;
    // цель на миг пропала или мигнула соседняя: держим прежнюю, прицел не дрожит
    if (want !== L.c) {
      if (want !== L.pend) {
        L.pend = want;
        L.pt = 0;
      }
      L.pt += dt;
      if (!L.c || L.c.wr || L.pt > (want ? 0.12 : 0.2)) {
        const was = L.c;
        L.c = want;
        L.t = 0;
        L.ok = 0;
        if (want && !(was && L.a > 0.3)) L.snap = 1;
      }
    } else L.pend = want;
    if (bk !== L.bk) {
      L.bk = bk;
      L.snap = 1;
      L.t = 0;
      L.ok = 0;
    }
    const c = L.c;
    let vis = !!c && c === (want || c);
    if (c) {
      vis = this.pr(c.x, this.g.y(c) + 0.58, c.z);
      const X = this.px,
        Y = this.py,
        D = this.pw;
      vis = vis && X > -2 * u && X < this.W + 2 * u && Y > 0 && Y < this.H;
      if (vis) {
        const f = this.g.cam.projectionMatrix.elements[5] * this.H * 0.5,
          sx = cl((1.42 * f) / D, 2.1 * u, 15 * u),
          sy = cl((0.98 * f) / D, 1.7 * u, 10 * u);
        L.t += dt;
        // захват: уголки сходятся, один щелчок
        if (!L.ok && L.t > 0.17) {
          L.ok = 1;
          if (!(this.ct > performance.now())) this.click();
          this.ct = performance.now() + 420;
          L.fl = 1;
        }
        const m = L.ok ? 1 : 1.5;
        if (L.snap) {
          L.snap = 0;
          L.x = X;
          L.y = Y;
          L.vx = L.vy = L.wx = L.wy = L.vsx = L.vsy = 0;
          L.sx = sx * 2.1;
          L.sy = sy * 2.1;
          L.tx = X;
          L.ty = Y;
          L.on = c;
        }
        // скорость цели на экране, сглаженная: из неё упреждение самой рамки, поэтому она не отстаёт
        if (L.on !== c) {
          L.on = c;
          L.tx = X;
          L.ty = Y;
        } else if (dt > 0) {
          const q = 1 - Math.exp(-dt / 0.085);
          L.wx += ((X - L.tx) / dt - L.wx) * q;
          L.wy += ((Y - L.ty) / dt - L.wy) * q;
        }
        // пружина с критическим затуханием: без перелёта и без дрожи
        const w = 19;
        this.spr(L, 'x', 'vx', L.tx, X, L.wx, w, dt);
        this.spr(L, 'y', 'vy', L.ty, Y, L.wy, w, dt);
        L.tx = X;
        L.ty = Y;
        const w2 = L.ok ? 24 : 15;
        this.spr(L, 'sx', 'vsx', sx * m, sx * m, 0, w2, dt);
        this.spr(L, 'sy', 'vsy', sy * m, sy * m, 0, w2, dt);
        if (calm) {
          L.x = X;
          L.y = Y;
          L.sx = sx;
          L.sy = sy;
        }
        // пока уголки гаснут, цвет прежней способности остаётся
        const k = P.arm?.[0];
        if (AIMED.includes(k)) L.k = k;
        // цель за домом: уголки бледнее, видно, что стрелять придётся в обход
        L.dt = (L.dt || 0) - dt;
        if (L.dt <= 0 || L.dc !== c) {
          L.dt = 0.12;
          L.dc = c;
          const G = this.g.trk.gr;
          L.far = Math.hypot(c.x - P.x, c.z - P.z) > 60 && G?.see && G.see(P.x, P.z, c.x, c.z, 0) < 1 ? 1 : 0;
          set(this.ln, c.name || 'Соперник');
        }
        this.life(this.lh, this.ls, c);
        cls(this.lf, 'fr', c.isNet);
        if (c.isNet) set(this.ln, c.nm || c.name);
      } else {
        L.snap = 1;
        L.t = 0;
        L.ok = 0;
      }
    } else vis = false;
    // появление и пропадание плавные, без мигания
    L.a = calm ? +vis : cl(L.a + (vis ? dt / 0.09 : -dt / 0.15), 0, 1);
    L.fl = Math.max(0, L.fl - dt * 3.6);
    L.lk += ((L.ok ? 1 : 0) - L.lk) * (1 - Math.exp(-dt * 16));
    if (L.a > 0) {
      const C = L.ok || L.lk > 0.3 ? mix3(cW, HUE[L.k ?? 0], cl(L.lk, 0, 1)) : cW,
        pad = 2.2 * u,
        // снаряд готов: уголки дышат и чуть покачиваются, по кругу идёт тонкая метка
        T = this.gl.u.t.value,
        rd = calm ? 0 : L.lk,
        b = rd * u * (0.55 * Math.sin(T * 5.2) + 0.2 * Math.sin(T * 11)),
        w = L.sx * 2 + pad + b,
        h = L.sy * 2 + pad + b,
        rz = rd * 0.07 * Math.sin(T * 2.3);
      this.gl.add(K.LOCK, L.x, L.y, w, h, C, L.a * (L.far ? 0.5 : 1), L.lk, L.fl, 0, rz, 0, 0, 0, 0.34 + 0.12 * L.lk);
      if (rd > 0.5) for (const q of [0, 1, 2, 3]) {
        const a = T * 1.5 + q * 1.5708,
          k2 = Math.max(w, h) * 0.5 + 0.9 * u;
        this.gl.add(K.SPARK, L.x + Math.cos(a) * k2, L.y + Math.sin(a) * k2, 1.5 * u, 0.34 * u, C, L.a * rd * 0.9, 0, 0, 0, a + 1.5708);
      }
      if (L.fl > 0.55 && !calm && !L.sp) {
        L.sp = 1;
        for (const [q, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.gl.sparks(L.x + (q * w) / 2, L.y + (z * h) / 2, C, 3, 13 * u, 0, 0, 0.4);
      }
    }
    if (L.fl < 0.3) L.sp = 0;
    // имя цели не ложится на список мест и другие приборы (взгляд назад при крупном размере): уголки остаются
    const ny = L.y - L.sy - 1.5 * u - 1.4 * u;
    show(this.lf, L.a > 0 && !!L.c && !this.busy(L.x, ny) && !this.busy(L.x - 3.2 * u, ny)); // цель отпущена: её имя сразу у обычной метки, двух имён у одной машины не бывает
    prop(this.lf, 'opacity', (L.a * (L.ok || !vis || L.c?.isNet ? 1 : 0.4)).toFixed(2));
    if (L.a > 0) this.lf.style.transform = `translate(${L.x.toFixed(1)}px,${(L.y - L.sy - 1.5 * u).toFixed(1)}px) translate(-50%,-100%)`;
  }
  // шаг пружины: точное решение, устойчиво при любом шаге времени
  spr(o, p, v, t0, t1, vt, w, dt) {
    const e = o[p] - t0,
      d = o[v] - vt,
      j = d + w * e,
      x = Math.exp(-w * dt);
    o[p] = t0 + vt * dt + (e + j * dt) * x;
    o[v] = vt + (d - w * j * dt) * x;
    if (Math.abs(t1 - o[p]) > 60 * this.u) o[p] = t1;
  }
  // здоровье соперника: белое сразу, красный остаток догоняет
  life(i, s, c) {
    const h = Math.round(cl(1 - (c.dmg || 0), 0, 1) * 100) / 100;
    if (i._v !== h) {
      i._v = h;
      i.style.transform = `scaleX(${h})`;
      s.style.transform = `scaleX(${h})`;
    }
    cls(i, 'lo', h < 0.3);
    cls(i, 'ha', h >= 0.3 && h < 0.6);
    cls(i, 'em', c.emp > 0);
  }
  click() {
    this.g.snd.UIS.aim();
  }

  // ---------- имена и здоровье над соперниками рядом
  tags(dt, on) {
    const { P, riv, KC } = this.g,
      N = this.nr || (this.nr = []);
    N.length = 0;
    if (on && !KC)
      for (const c of riv) {
        if (c.wr || c.out || c.hid || c.hunt || c === (this.L.a > 0 ? this.L.c : null)) continue;
        const D = Math.hypot(c.x - P.x, c.z - P.z);
        // друга из комнаты видно издалека и всегда, остальных рядом или когда они побиты
        if (c.isNet ? D < 420 : this.g.AR?.on && (D < 38 || (D < 150 && c.dmg > 0.02))) N.push([c.isNet ? D - 1000 : D, c, D]);
      }
    N.sort((a, b) => a[0] - b[0]);
    // двое едут вровень: кто был ниже, тот и остаётся, надписи не меняются местами каждый миг
    const was = c => {
      const i = this.tg.findIndex(T => T.c === c);
      return i < 0 ? 9 : i;
    };
    for (let i = 0; i + 1 < N.length && i < 5; i++)
      if (N[i + 1][0] - N[i][0] < 4 && was(N[i + 1][1]) < was(N[i][1])) [N[i], N[i + 1]] = [N[i + 1], N[i]];
    const u = this.u,
      put = this.tp || (this.tp = []),
      // половина ширины надписи: имена разной длины расходятся по высоте, только если правда налезают
      half = (c, z, far) => (Math.max(2.8, far ? 0 : (c.nm || c.name || '').length * (c.isNet ? 0.52 : 0.43)) + 0.7) * u * z,
      high = (c, z) => (c.isNet ? 3.2 : 2.4) * u * z;
    let m = 0;
    const mv = this.mv || (this.mv = new Map()),
      sh = [];
    this.tk = (this.tk || 0) + 1;
    for (const [c, p] of mv) if (p.k < this.tk - 1) mv.delete(c);
    if (this.L.a > 0 && this.L.c) {
      put[0] = this.L.x;
      put[1] = this.L.y - this.L.sy - 1.5 * u;
      put[2] = half(this.L.c, 1.19);
      put[3] = high(this.L.c, 1.19);
      put[4] = Math.hypot(this.L.c.x - P.x, this.L.c.z - P.z);
      sh.push([put[0], put[1], put[2] - 0.6 * u, put[3]]);
      m = 1;
    }
    for (let i = 0; i < 5; i++) {
      const q = N[i],
        T = this.tg[i];
      if (!q) {
        show(T.e, false);
        T.c = null;
        continue;
      }
      const [D, c, d] = q,
        far = D > 70; // вдали имя не прочесть: остаётся одно здоровье
      if (!this.pr(c.x, this.g.y(c) + 1.36, c.z) || this.px < -40 || this.px > this.W + 40 || this.py < 0 || this.busy(this.px, this.py)) {
        show(T.e, false);
        T.c = null;
        continue;
      }
      const X = this.px,
        Y = this.py,
        // мельче одиннадцати точек надпись не бывает
        z = Math.round(cl(15 / this.pw, Math.min(1, Math.max(c.isNet ? 0.84 : 0.7, 11 / (u * 1.35))), 1) * 25) / 25;
      let y = Y;
      const hw = half(c, z, far),
        hh = far ? 0.8 * u * z : high(c, z);
      // дальний всегда выше ближнего. Надпись поднимается заранее, пока они ещё только сближаются, поэтому не наезжает и не прыгает
      for (let n = 0; n < 2; n++)
        for (let j = 0; j < m * 5; j += 5) {
          const up = put[j + 1] - put[j + 3] - 0.15 * u,
            f = cl(1 - (Math.abs(put[j] - X) - hw - put[j + 2]) / (3 * u), 0, 1);
          if (f > 0 && y > up && (d > put[j + 4] - 4 || y - hh < put[j + 1])) y += (up - y) * f;
        }
      put[m * 5] = X;
      put[m * 5 + 1] = y;
      put[m * 5 + 2] = hw;
      put[m * 5 + 3] = hh;
      put[m * 5 + 4] = d;
      m++;
      // у того же соперника надпись отходит плавно, новая садится сразу
      const p = mv.get(c) || { dy: y - Y },
        w = hw - 0.6 * u * z;
      p.dy += (y - Y - p.dy) * (1 - Math.exp(-dt * 30));
      // и ни на миг не ложится на уже стоящую
      for (let n = 0; n < 2; n++)
        for (const o of sh) if (Math.abs(o[0] - X) < w + o[2] && Y + p.dy > o[1] - o[3] && Y + p.dy - hh < o[1]) p.dy = o[1] - o[3] - Y - 0.1 * u;
      p.k = this.tk;
      mv.set(c, p);
      T.c = c;
      // в тесной куче надпись ушла слишком высоко от своей машины: непонятно, чья она, лучше без неё. Друг подписан всегда
      p.no = !c.isNet && p.dy < (p.no ? -8 : -10) * u;
      if (p.no) {
        show(T.e, false);
        continue;
      }
      sh.push([X, Y + p.dy, w, hh]);
      T.e.style.transform = `translate(${X.toFixed(1)}px,${(Y + p.dy).toFixed(1)}px) translate(-50%,-100%) scale(${z})`;
      set(T.n, far ? '' : c.nm || c.name);
      cls(T.e, 'fr', c.isNet);
      cls(T.e, 'bs', this.g.boss?.(c));
      this.life(T.i, T.s, c);
      show(T.e, true);
    }
  }

  // место занято приборами: метка соперника на время, список, скорость или плитки не ложится
  busy(x, y) {
    const u = this.u,
      { W, H } = this;
    const sx = this.sx;
    if (y < 38.5 * u && x < 37 * u + sx) return true; // список мест до самого низа
    if (y < 20 * u && x > W - 38 * u - sx) return true;
    if (y < 12.5 * u && Math.abs(x - W / 2) < 30 * u) return true;
    if (y > H - 26 * u && (x < 26 * u + sx || x > W - 30 * u - sx)) return true;
    return y > H - 10 * this.uc;
  }

  // ---------- ты попал: четыре коротких штриха разлетаются от цели, добил: штрихи длиннее и горсть искр. Значков здесь нет
  mark(c, kill, k) {
    if (this.mk.length > 5) this.mk.shift();
    this.mk.push({ c, kill, k: k ?? null, t: 0, wx: c.x, wz: c.z, y: this.g.y(c) + 0.7, new: 1 });
  }
  marks(dt) {
    const { u, W, H } = this,
      G = this.gl,
      M = this.mk;
    for (let i = M.length - 1; i >= 0; i--) {
      const m = M[i],
        L = m.kill ? 0.42 : 0.24;
      if ((m.t += dt) > L) {
        M.splice(i, 1);
        continue;
      }
      const c = m.c;
      if (!c.wr) {
        m.wx = c.x;
        m.wz = c.z;
        m.y = this.g.y(c) + 0.7;
      }
      if (this.g.ph || this.g.KC || this.g.P.wr) continue;
      const ok = this.pr(m.wx, m.y, m.wz) && this.px > 0 && this.px < W && this.py > 0 && this.py < H;
      if (!ok) continue;
      const x = this.px,
        y = this.py,
        C = m.k == null ? cY : mix3(HUE[m.k], cW, 0.25),
        q = m.t / L,
        e = 1 - (1 - q) ** 3,
        r = (m.kill ? 2.4 + 2.6 * e : 1.7 + 1.1 * e) * u,
        l = (m.kill ? 3.4 : 2.1) * u * (1 - 0.45 * q),
        o = cl((1 - q) * 2.4, 0, 1);
      if (m.new) {
        m.new = 0;
        if (!this.g.calm) G.sparks(x, y, C, m.kill ? 12 : 5, (m.kill ? 34 : 22) * u, 0, 0.5 * u, 0.35, 0.9);
      }
      for (let k = 0; k < 4; k++) {
        const a = 0.7854 + k * 1.5708;
        G.add(K.SPARK, x + Math.cos(a) * (r + l / 2), y + Math.sin(a) * (r + l / 2), l, (m.kill ? 0.62 : 0.46) * u, C, o, 0, 0, 0, a);
      }
    }
  }

  // ---------- скорость и обороты: тонкая шкала с засечками и стрелкой, как в Forza
  gauge() {
    const { P, st } = this.g,
      G = st == 'grid' ? 'N' : P.gear < 0 ? 'R' : String(P.gear),
      N = 135,
      n = Math.round(cl(P.rpm / 9000, 0, 1) * N),
      hot = P.rpm > 7650,
      v = Math.round(Math.abs(P.speed) * 3.6);
    // только сама скорость, без нулей впереди. Стоит посередине просвета шкалы, цифры одной ширины и не прыгают
    const V = String(v);
    set(this.sv, V);
    if (V.length > (this.vn || 1) && !this.g.calm) this.sv.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)' });
    this.vn = V.length;
    set(this.gr, G);
    cls(this.gr, 'hot', hot);
    const key = n + (hot ? 'h' : '');
    if (key == this.key) return;
    this.key = key;
    const x = this.gx || (this.gx = this.gc.getContext('2d')),
      u = this.u,
      cx = 12.5 * u,
      cy = 12.5 * u,
      R = 10.8 * u,
      a0 = Math.PI * 0.75,
      A = Math.PI * 1.5,
      at = (a, r0, r1) => {
        x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      };
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, this.gc.width, this.gc.height);
    x.setTransform(this.k, 0, 0, this.k, 0, 0);
    x.lineCap = 'butt';
    // дуга и засечки
    x.strokeStyle = 'rgba(255,255,255,.42)';
    x.lineWidth = 0.11 * u;
    x.beginPath();
    x.arc(cx, cy, R, a0, a0 + A);
    x.stroke();
    x.beginPath();
    for (let i = 0; i <= 45; i++) if (i % 5) at(a0 + (A * i) / 45, R - 0.55 * u, R);
    x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.95)';
    x.lineWidth = 0.2 * u;
    x.beginPath();
    for (let i = 0; i <= 9; i++) at(a0 + (A * i) / 9, R - 1.25 * u, R);
    x.stroke();
    // красная зона
    x.strokeStyle = '#ff3cf0';
    x.lineWidth = 0.42 * u;
    x.beginPath();
    x.arc(cx, cy, R + 0.02 * u, a0 + A * 0.85, a0 + A);
    x.stroke();
    // набранные обороты: яркая полоска внутри шкалы
    const e = a0 + (A * n) / N;
    if (!this.gg || this.gu !== u) {
      this.gu = u;
      const q = (this.gg = x.createConicGradient(Math.PI * 0.72, cx, cy));
      for (const [p, c] of [[0, '#5a1cff'], [0.4, '#a035ff'], [0.68, '#ff3cf0'], [0.76, '#ff3cf0'], [1, '#5a1cff']]) q.addColorStop(p, c);
    }
    x.strokeStyle = this.gg;
    for (const [w, al] of [[2.1, 0.16], [1.25, 0.28], [0.5, 1]]) {
      x.globalAlpha = al;
      x.lineWidth = w * u;
      x.beginPath();
      x.arc(cx, cy, R - 1.95 * u, a0, e);
      x.stroke();
    }
    x.globalAlpha = 0.8;
    x.strokeStyle = '#fff';
    x.lineWidth = 0.12 * u;
    x.beginPath();
    x.arc(cx, cy, R - 1.85 * u, Math.max(a0, e - 1.1), e);
    x.stroke();
    // стрелка: сужается, светлая, с коротким следом
    for (const [d, al] of [[0.05, 0.16], [0.025, 0.3]]) {
      x.globalAlpha = al;
      x.fillStyle = hot ? '#ff3cf0' : '#fff';
      x.beginPath();
      x.moveTo(cx + Math.cos(e) * (R + 0.4 * u), cy + Math.sin(e) * (R + 0.4 * u));
      x.lineTo(cx + Math.cos(e - d * 3) * 4.4 * u, cy + Math.sin(e - d * 3) * 4.4 * u);
      x.lineTo(cx + Math.cos(e) * 4.4 * u, cy + Math.sin(e) * 4.4 * u);
      x.fill();
    }
    x.globalAlpha = 1;
    x.fillStyle = hot ? '#ff3cf0' : '#fff';
    x.beginPath();
    x.moveTo(cx + Math.cos(e) * (R + 0.5 * u), cy + Math.sin(e) * (R + 0.5 * u));
    x.lineTo(cx + Math.cos(e + 0.05) * 4.2 * u, cy + Math.sin(e + 0.05) * 4.2 * u);
    x.lineTo(cx + Math.cos(e - 0.05) * 4.2 * u, cy + Math.sin(e - 0.05) * 4.2 * u);
    x.fill();
  }

  // ---------- карта: одна линия твоей дороги, к краям растворяется (маска в hud.css)
  paths() {
    const t = this.g.trk;
    if (this.mt === t) return this.mp;
    this.mt = t;
    const M = (this.mp = { C: [], n: 45, all: new Path2D(), br: [], rp: [] });
    for (let i = 0; i <= t.N; i += 6) M.all[i ? 'lineTo' : 'moveTo'](t.x[i % t.N], t.z[i % t.N]);
    M.m = Math.floor(t.N / M.n);
    for (let c = 0; c < M.m; c++) {
      const p = new Path2D(),
        a = c * M.n,
        b = c == M.m - 1 ? t.N : a + M.n;
      for (let i = a; i <= b; i += 3) p[i > a ? 'lineTo' : 'moveTo'](t.x[i % t.N], t.z[i % t.N]);
      M.C.push(p);
    }
    if (t.free && t.gr?.BR)
      for (const b of t.gr.BR) {
        const p = new Path2D();
        for (let k = 0; k <= b.n; k += 4) p[k ? 'lineTo' : 'moveTo'](b.pts[k][0], b.pts[k][1]);
        M.br.push({ p, b, c: b.roof ? SKY : AMBER });
      }
    // развилки открытых карт
    for (const b of t.forks || []) {
      const p = new Path2D();
      b.pts.forEach((q, k) => k % 4 == 0 && p[k ? 'lineTo' : 'moveTo'](q[0], q[1]));
      M.br.push({ p, b, c: AMBER });
    }
    for (const r of t.ramps) {
      const f = this.g.frame(t, r.s, {}),
        q = this.g.frame(t, r.s + r.L + 7, {}),
        p = new Path2D();
      p.moveTo(f.x + f.tz * r.d, f.z - f.tx * r.d);
      p.lineTo(q.x + q.tz * r.d, q.z - q.tx * r.d);
      M.rp.push({ p, s: r.s });
    }
    return M;
  }
  map() {
    const { P, trk, riv, M: mode, RUN } = this.g,
      x = this.mx || (this.mx = this.mc.getContext('2d')),
      u = this.u,
      S = 20 * u,
      Q = this.paths(),
      k = 0.078 * u,
      s = Math.sin(P.yaw),
      c = Math.cos(P.yaw),
      cx = 10 * u,
      oy = 13.4 * u,
      L = trk.L,
      px = 1 / k;
    x.setTransform(this.k, 0, 0, this.k, 0, 0);
    x.globalAlpha = 1;
    x.clearRect(0, 0, S, S);
    x.save();
    // мир на карту одним преобразованием, дорога впереди сверху
    x.transform(-c * k, -s * k, s * k, -c * k, cx + (P.x * c - P.z * s) * k, oy + (P.x * s + P.z * c) * k);
    x.lineJoin = x.lineCap = 'round';
    const i0 = P.s / trk.ds / Q.n,
      I = Math.floor(i0),
      w = Math.ceil(300 / trk.ds / Q.n),
      n = trk.N,
      i1 = (I - Math.ceil(w * 0.5)) * Q.n,
      i2 = (I + w) * Q.n;
    // одной чертой: у полупрозрачной линии на стыках кусков не видно точек. Сам путь собирается один раз, обводится трижды
    x.beginPath();
    for (let i = i1; i <= i2; i += 3) {
      const q = ((i % n) + n) % n;
      i > i1 ? x.lineTo(trk.x[q], trk.z[q]) : x.moveTo(trk.x[q], trk.z[q]);
    }
    for (const [col, lw] of ROAD) {
      x.strokeStyle = col;
      x.lineWidth = lw * u * px;
      x.stroke();
    }
    // короткие пути жёлтым: видно, где съехать и где вернёшься
    for (const { p, b } of Q.br) {
      let d = b.s0 - P.s;
      if (d > L / 2) d -= L;
      if (d < -L / 2) d += L;
      if (d > 330 || d < -(b.len + 90)) continue;
      for (const [w, col] of [[2.4, 'rgba(255,190,0,.26)'], [0.95, '#ffd21e']]) {
        x.strokeStyle = col;
        x.lineWidth = w * u * px;
        x.stroke(p);
      }
    }
    const near = (a, b, g) => {
        let d = a - P.s;
        if (d > L / 2) d -= L;
        if (d < -L / 2) d += L;
        return d > b && d < g;
      },
      // старт и ворота: черта поперёк
      bar = (q, h, col) => {
        const f = this.g.frame(trk, q, {});
        x.strokeStyle = col;
        x.lineWidth = 0.42 * u * px;
        x.beginPath();
        x.moveTo(f.x + f.tz * h, f.z - f.tx * h);
        x.lineTo(f.x - f.tz * h, f.z + f.tx * h);
        x.stroke();
      };
    if (near(0, -140, 320)) bar(0, 15, '#fff');
    if (mode.id == 'gates') bar((RUN.gate + 1) * this.g.gate, 15, LIME);
    // соперники: маленькие точки своего цвета
    for (const o of riv) {
      if (o.wr || o.hid || o.out || Math.hypot(o.x - P.x, o.z - P.z) > 300) continue;
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(o.x, o.z, 0.62 * u * px, 0, TAU);
      x.fill();
      x.fillStyle = this.tone(o);
      x.beginPath();
      x.arc(o.x, o.z, 0.44 * u * px, 0, TAU);
      x.fill();
    }
    x.restore();
    // ты: белая стрелка, вокруг мягко дышит фиолетовый свет
    const b = this.g.calm ? 0.8 : 0.72 + 0.28 * Math.sin(this.fr * 0.085),
      q = x.createRadialGradient(cx, oy, 0, cx, oy, 3.3 * u);
    q.addColorStop(0, `rgba(214,120,255,${(0.95 * b).toFixed(2)})`);
    q.addColorStop(0.42, `rgba(168,64,255,${(0.42 * b).toFixed(2)})`);
    q.addColorStop(1, 'rgba(150,50,255,0)');
    x.fillStyle = q;
    x.fillRect(cx - 3.4 * u, oy - 3.4 * u, 6.8 * u, 6.8 * u);
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(cx, oy - 1.35 * u);
    x.lineTo(cx + 0.92 * u, oy + 0.95 * u);
    x.lineTo(cx, oy + 0.42 * u);
    x.lineTo(cx - 0.92 * u, oy + 0.95 * u);
    x.fill();
  }
  // краска соперника, которую видно на тёмном
  tone(o) {
    const h = this.g.col(o),
      T = this.tn || (this.tn = {});
    return T[h] || (T[h] = toneOf(parseInt(h, 16))[0]);
  }

  // ---------- одиннадцать раз в секунду: место, список, время
  slow() {
    const g = this.g,
      { P, M, RUN, st, riv } = g,
      id = M.id,
      R = g.ranking(),
      p = R.indexOf(P),
      laps = g.laps(),
      lap = laps ? 'круг ' + cl(P.lapN, 1, laps) + ' из ' + laps : 'круг ' + P.lapN,
      need = v => (M.need ? 'нужно ' + (M.need.find(q => q > v) ?? M.need[2]) : lap);
    let b = p + 1,
      a = 'из ' + R.length,
      c = lap;
    // линия под словами: сколько заезда позади, а где копят очки, сколько до трёх звёзд
    let w = laps ? P.dist / (laps * g.trk.L) : null;
    if (id == 'elim') [c, w] = [p == R.length - 1 && R.length > 1 ? 'сейчас вылетаешь ты' : 'последний вылетает', null];
    else if (id == 'smash') [b, a, c, w] = [g.smk(), pts(g.smk()), need(g.smk()), M.need && g.smk() / M.need[2]];
    else if (id == 'stunt') [b, a, c, w] = [Math.round(RUN.score), pts(RUN.score), 'серия ×' + RUN.mult, M.need && RUN.score / M.need[2]];
    else if (id == 'gates') [b, a, c, w] = [RUN.gate, 'ворот', need(RUN.gate), M.need && RUN.gate / M.need[2]];
    else if (id == 'hunt') [b, a, c, w] = [Math.max(0, RUN.lives), 'из 3 машин', (g.city ? 'патрулей ' : 'охотников ') + riv.filter(q => !q.wr).length, null];
    else if (id == 'free') [b, a, c, w] = [Math.round(RUN.top), 'км/ч', 'лучшая скорость', null];
    if (this.pl != null && b !== this.pl && /race|elim|duel/.test(id) && st == 'race' && !g.calm) {
      const up = b < this.pl;
      this.pb.animate([{ color: up ? '#e9a8ff' : STOP, transform: `translateY(${up ? 0.9 : -0.9}rem)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.2,1)' });
      if (up && this.al > 0.5) this.gl.sparks(this.sx + 6.4 * this.u, 6.2 * this.u, [0.85, 0.45, 1], 14, 26 * this.u, 6 * this.u, 3 * this.u, 0.6, 1.1);
    }
    this.pl = b;
    set(this.pb, String(b));
    cls(this.pos, 'w', String(b).length > 2);
    set(this.p1, a);
    set(this.p2, c);
    cls(this.p2, 'bad', id == 'elim' && p == R.length - 1 && R.length > 1);
    show(this.pu.parentNode, w != null);
    if (w != null) prop(this.pu, 'transform', `scaleX(${cl(w || 0, 0, 1).toFixed(3)})`);

    // список: первый, кто перед тобой, ты, кто за тобой, последний
    const tb = /race|elim|duel/.test(id);
    show(this.li, tb);
    if (tb) {
      const n = R.length,
        I = [];
      if (n <= 5) for (let i = 0; i < n; i++) I.push(i);
      else {
        const lo = cl(p - 1, 1, n - 4);
        I.push(0, lo, lo + 1, lo + 2, n - 1);
      }
      const was = this.lw || (this.lw = []);
      for (let i = 0; i < 5; i++) {
        const r = this.lr[i],
          q = R[I[i]];
        show(r.r, q);
        if (!q) {
          was[i] = null;
          continue;
        }
        cls(r.r, 'me', q === P);
        cls(r.r, 'bs', q !== P && g.boss?.(q));
        cls(r.r, 'nx', Math.abs(I[i] - p) == 1);
        cls(r.r, 'gp', i && I[i] - I[i - 1] > 1);
        set(r.n, String(I[i] + 1));
        prop(r.c, 'background', q === P ? '' : this.tone(q));
        set(r.t, q === P ? 'Ты' : q.name || 'Гонщик');
        // обогнали: строка переезжает на своё место, а не меняет имя рывком
        const o = was.indexOf(q);
        if (o >= 0 && o != i && !g.calm && st == 'race') r.mv = o - i;
        // сколько секунд до него от тебя; скорость одна на весь список, иначе третий оказывался дальше четвёртого
        const d = Math.abs(q.dist - P.dist) / Math.max(18, P.speed || 0);
        set(r.g, q === P || st == 'grid' || !isFinite(d) ? '' : d > 99 ? '99' : d.toFixed(1).replace('.', ','));
      }
      for (let i = 0; i < 5; i++) {
        const r = this.lr[i];
        was[i] = R[I[i]] || null;
        if (r.mv) r.r.animate([{ transform: `translateY(${r.mv * 2.9}rem)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.9,.2,1)' });
        r.mv = 0;
      }
    }

    const left = M.time ? RUN.left : id == 'elim' ? RUN.out : null;
    this.left = left;
    cls(this.ti, 'hot', left != null && left < 6);
    // время убывает: под ним тает линия. Добавили секунд, линия снова полная
    if (left == null) this.tm = 0;
    else if (!this.tm || left > this.tm) this.tm = left;
    show(this.tu.parentNode, left != null);
    if (left != null) prop(this.tu, 'transform', `scaleX(${cl(left / this.tm, 0, 1).toFixed(3)})`);
    const q = Math.floor((P.dist - (P.lapN - 1) * g.trk.L) / 20),
      B = g.bestG,
      dl = B && q > 3 && B[q] ? g.curG[q] - B[q] : null,
      ok = left == null && dl != null && isFinite(dl); // там, где время убывает, отставание от лучшего круга только путает
    show(this.td, ok);
    if (ok) {
      set(this.td, (dl < 0 ? '−' : '+') + Math.abs(dl).toFixed(2).replace('.', ','));
      cls(this.td, 'up', dl < 0);
    }
  }
  time() {
    set(this.tc, this.left != null ? this.left.toFixed(1).replace('.', ',') : this.g.fmt(this.g.lapT));
  }

  // ---------- сообщения. Всё, что игра хочет сказать, приходит сюда: say посередине, cue подсказка дороги, note справа
  // a крупно, b мелко рядом, t секунд. Важность, ожидание и цвет: таблица RANK, вызывающий может задать свои { p, w, c }
  say(a, b = '', t = 2.2, o) {
    if (MUTE.test(a)) return;
    const r = RANK.find(q => q[0].test(a)),
      m = { a, b: b || '', t, p: o?.p ?? r?.[1] ?? 2, w: o?.w ?? r?.[2] ?? 0, c: o?.c ?? r?.[3] ?? '', on: 0 },
      n = this.S1;
    if (n?.a === a) {
      // то же самое ещё раз: не прыгает, а держится дольше
      n.t = Math.max(n.t, t);
      if (n.b !== m.b) this.fill(Object.assign(n, { b: m.b }));
      return;
    }
    if (!n) return this.put(m);
    if (m.p > n.p || (m.p == n.p && (m.p > 3 || n.on > 0.9 || /^\d+$/.test(a)))) {
      // важное перебило недосказанное: договорим потом
      if (n.w && n.t > 0.8) this.SQ.unshift(Object.assign(n, { w: 4 }));
      this.put(m);
    } else if (m.w && !this.SQ.some(q => q.a === a)) {
      this.SQ.push(m);
      this.SQ.sort((x, y) => y.p - x.p);
      this.SQ.length = Math.min(this.SQ.length, 5);
    }
  }
  fill(m) {
    const e = this.me;
    e.replaceChildren(m.a);
    if (m.b) mk('small', '', e, m.b);
  }
  put(m) {
    const e = this.me;
    this.S1 = m;
    this.fill(m);
    if (e.className !== m.c) e.className = m.c;
    e.style.opacity = 1;
    if (!this.g.calm) e.animate([{ opacity: 0, transform: 'translate(-50%, -1.1rem) scale(1.06)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1)' });
    // вместе с серединой справа помещается только одна строка
    this.trim(1);
  }
  // убрать всё сразу: сбили тебя, показ сбитого, финиш
  hush() {
    if (this.S1?.w && this.S1.t > 0.8) this.SQ.unshift(Object.assign(this.S1, { w: 4 }));
    this.S1 = null;
    this.me.style.opacity = 0;
    this.gap = 0.1;
  }
  clear() {
    this.S1 = null;
    this.SQ.length = 0;
    this.me.style.opacity = 0;
    for (const n of this.NL.splice(0)) n.e.remove();
  }
  // живая подсказка дороги: видна, только когда середина свободна
  cue(t, c = '') {
    this.ct_ = t;
    this.cc_ = c;
  }
  // строка справа под временем: t текст или готовый узел, c: r плохо, g хорошо, t трюк
  note(t, c = '') {
    const s = t.nodeType ? null : String(t);
    if (s && MUTE.test(s)) return;
    // опасность впереди это не мелочь: ей место посередине
    if (s) {
      const r = RANK.find(q => q[0].test(s));
      if (r && r[1] > 4) {
        const [a, ...b] = s.split(', ');
        return this.say(a, b.join(', '), 2);
      }
    }
    const L = this.NL,
      old = s && L.find(n => n.s === s && n.c === c),
      p = s ? (c == 't' && /: \D/.test(s) ? 2 : ({ r: 3, g: 2, t: 1 }[c] ?? 2)) : // слова друга и что делает способность важнее «впритирку»
         t.matches('.my, .die') ? 4 : 0;
    if (old) {
      old.t = 2.3;
      old.n++;
      set(old.x || (old.x = mk('em', '', old.e)), '×' + old.n);
      return;
    }
    if (this.gone()) return;
    const max = this.S1 || this.ct_ ? 1 : 2;
    this.trim(max - 1, p);
    if (L.length >= max) return;
    const e = s ? mk('div', c, null) : t;
    if (s) mk('span', '', e, s);
    this.fe.append(e);
    L.push({ e, s, c, p, n: 1, t: (t.ms || 2300) / 1000 });
  }
  // приборов не видно: сбили тебя или идёт показ сбитого
  gone() {
    return !!(this.g.P.wr || this.g.KC);
  }
  // оставить не больше n строк; строки важнее p не трогаем
  trim(n, p = 9) {
    const L = this.NL;
    while (L.length > n) {
      let j = 0;
      for (let i = 1; i < L.length; i++) if (L[i].p < L[j].p) j = i;
      if (L[j].p > p) return;
      this.off(L.splice(j, 1)[0]);
    }
  }
  off(n) {
    if (this.g.calm || !n.e.animate) return n.e.remove();
    n.e.style.position = 'absolute';
    n.e.style.right = 0;
    n.e.style.top = n.e.offsetTop + 'px';
    n.e.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(1.6rem)' }], { duration: 150, fill: 'forwards' }).onfinish = () => n.e.remove();
  }
  tick(dt) {
    const m = this.S1,
      L = this.NL,
      dead = this.gone();
    if (m && dead && m.w); // приборов не видно: важное дождётся, пока они вернутся
    else if (m) {
      m.on += dt;
      if ((m.t -= dt) <= 0) {
        this.S1 = null;
        this.me.style.opacity = 0;
        this.gap = 0.18;
      }
    } else if ((this.gap = (this.gap || 0) - dt) <= 0 && this.SQ.length && !dead && this.g.st == 'race') this.put(this.SQ.shift());
    // не дождались вовремя: уже неважно
    for (let i = this.SQ.length - 1; i >= 0; i--) if ((this.SQ[i].w -= dt) <= 0) this.SQ.splice(i, 1);
    for (let i = L.length - 1; i >= 0; i--)
      if (dead && L[i].p == 4) L.splice(i, 1)[0].e.remove(); // об этом уже говорит карточка с машинами
      else if ((L[i].t -= dt) <= 0) this.off(L.splice(i, 1)[0]);
    // подсказка дороги
    const t = this.S1 || dead || this.gap > 0 || this.g.lookB() ? '' : this.ct_ || '',
      e = this.te;
    if (t) {
      set(e, t);
      if (e.className !== this.cc_) e.className = this.cc_;
      if (L.length > 1) this.trim(1);
    }
    prop(e, 'opacity', t ? '1' : '0');
  }

  // ---------- кто кого сбил. Всегда слева направо: целая машина того, кто сбил, чем, и перевёрнутая машина того, кого сбили.
  // Зелёное: сбил ты. Красное: сбили тебя. Серое: соперники между собой
  duel(by, c, k, par) {
    const d = mk('span', 'duel', par),
      pic = (q, w) => {
        const e = q && this.g.face(q);
        if (e) ((e.className = w), d.append(e));
        return !!e;
      };
    pic(by, 'a');
    const i = mk('i', k != null && ARMS[k] ? 'w' : '', d);
    if (k != null && ARMS[k]) mk('s', '', i).style.backgroundImage = `url(${markURL(k, ARMS[k].h)})`;
    pic(c, 'z');
    return d;
  }
  kill(by, c, k) {
    const P = this.g.P,
      my = by === P,
      me = c === P,
      e = mk('div', 'kl ' + (my ? 'my' : me ? 'die' : 'oth')),
      nm = q => mk('b', '', e, q === P ? 'Ты' : q.name);
    nm(by);
    this.duel(my || me ? by : null, my || me ? c : null, k, e);
    nm(c);
    if (my) mk('em', '', e, k == null ? 'нитро +30%' : '+80 ₽');
    e.ms = my ? 3400 : me ? 4000 : 2200;
    this.note(e);
  }
  // «Ты сбил» слева снизу зелёным, «Тебя сбил» справа снизу красным. by и c: кто и кого, если это поединок
  card(e, col, title, name, k, line, by, c) {
    e.style.setProperty('--fx', col);
    const [em, b, sm] = e.querySelectorAll(':scope > :is(em, b, small)');
    set(em, title);
    set(b, name);
    cls(e, 'ic', k != null && ARMS[k]);
    if (k != null && ARMS[k]) e.style.setProperty('--ic', `url(${markURL(k, ARMS[k].h)})`);
    set(sm, line);
    e.querySelector('.duel')?.remove();
    cls(e, 'solo', !by);
    cls(e, 'long', name.length > 9);
    if (by) this.duel(by, c, k, e);
  }
}
const pts = n => many(n, 'очко', 'очка', 'очков');
