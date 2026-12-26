// Твёрдые предметы: у каждого вида свой размер, вес, прочность и характер. Слабый удар вещь держит, сильный ломает её и тормозит машину.
// Новая карта подключает физику одной строкой: solid.push({ k: 'lamp', m: матрица, ref: [сетка, номер] }), деревья сами берутся из trees, ограда из fence (см. CLAUDE.md)
import * as T from 'three';
import { Bodies } from './phys.js';
import { groundY } from './sim.js';
import { isle } from './forks.js';
// a, b: половина ширины и глубины, h: высота, v: с какой скорости ломается (м/с), w: какую долю скорости отнимает, d: насколько бьёт по кузову,
// m: вес (машина это 1), mt: из чего (звук и крошки), c: цвет крошки, s: звук мелочи,
// how: fly отлетает сразу; pole гнётся, потом срывается с основания; tree качается, потом ломается у пня; slab тяжело сдвигается; hard не поддаётся
export const KIND = {
  // ---- мелочь у тротуара
  bol: { a: 0.1, b: 0.1, h: 0.92, v: 11, w: 0.1, d: 1.1, m: 0.06, mt: 'iron', c: 0x2b3036, s: 6 },
  cab: { a: 0.5, b: 0.24, h: 1.45, v: 13, w: 0.16, d: 1.4, m: 0.16, mt: 'iron', c: 0x7b8a80, s: 5, el: 1 },
  met: { a: 0.08, b: 0.08, h: 1.5, v: 3, w: 0.02, d: 0.35, m: 0.02, mt: 'iron', c: 0x2d5f9a, s: 5 },
  hoop: { a: 0.64, b: 0.35, h: 0.8, v: 8, w: 0.07, d: 0.8, m: 0.05, mt: 'iron', c: 0xa3abb1, s: 6 },
  bed: { a: 0.92, b: 0.35, h: 0.62, v: 19, w: 0.26, d: 2, m: 0.4, mt: 'conc', c: 0x857b71, s: 4, lf: 1 },
  brd: { a: 0.35, b: 0.24, h: 1.1, v: 0, w: 0.006, d: 0.1, m: 0.01, mt: 'wood', c: 0x5a3d24, s: 7 },
  ben: { a: 0.95, b: 0.24, h: 0.9, v: 9, w: 0.08, d: 0.8, m: 0.08, mt: 'wood', c: 0x7a5230, s: 3 },
  stop: { a: 2.3, b: 0.82, h: 2.6, v: 23, w: 0.3, d: 2.2, m: 0.5, mt: 'iron', c: 0x6d8791, s: 5, gl: 1, big: 1 },
  rock: { a: 0.4, b: 0.4, h: 0.5, v: 8, w: 0.05, d: 0.6, m: 0.12, mt: 'conc', c: 0x8e8a82, s: 4 },
  crag: { a: 0.6, b: 0.6, h: 0.7, v: 1e9, w: 0, d: 1.4, m: 9, mt: 'conc', c: 0x8a857b, s: 4, how: 'hard' }, // валун: скала
  col: { a: 0.3, b: 0.3, h: 9, v: 1e9, w: 0, d: 1.4, m: 9, mt: 'iron', c: 0x2b2f33, s: 4, how: 'hard' }, // опора арки и моста
  sig: { a: 1, b: 0.2, h: 1.3, v: 5, w: 0.035, d: 0.45, m: 0.04, mt: 'iron', c: 0xd99a10, s: 5 },
  tyre: { a: 0.345, b: 0.345, h: 0.23, v: 2, w: 0.012, d: 0.1, m: 0.05, mt: 'rub', c: 0x141415, s: 1, re: 0.55 },
  cush: { a: 1.1, b: 1.1, h: 0.62, v: 4, w: 0.05, d: 0.2, m: 0.09, mt: 'rub', c: 0xffc21a, s: 1, re: 0.5 },
  adb: { a: 2, b: 0.08, h: 1.9, v: 3, w: 0.02, d: 0.3, m: 0.05, mt: 'sheet', c: 0xf2f0ea, s: 7 },
  log: { a: 0.3, b: 1.6, h: 0.5, v: 9, w: 0.12, d: 0.9, m: 0.25, mt: 'wood', c: 0x7a5c3c, s: 3 },
  bale: { a: 0.85, b: 0.65, h: 1.65, v: 0, w: 0.07, d: 0.25, m: 0.22, mt: 'leaf', c: 0xc9a45a, s: 3, big: 1 }, // тюк соломы
  hut: { a: 1.2, b: 0.9, h: 2.7, v: 6, w: 0.1, d: 0.9, m: 0.14, mt: 'wood', c: 0xe0621a, s: 3, big: 1 },
  // ---- стоит на столбе
  lamp: { a: 0.17, b: 0.17, h: 9.9, v: 6, w: 0.12, d: 1.1, m: 0.24, mt: 'iron', c: 0x3b4146, how: 'pole', el: 1, st: 0.17, cx: 0.7, pt: [[0, 9.9, 0], [6, 9.9, 0]] },
  post: { a: 0.12, b: 0.12, h: 4.5, v: 4, w: 0.06, d: 0.7, m: 0.12, mt: 'iron', c: 0x23272a, how: 'pole', el: 1, st: 0.09, pt: [[0, 4.5, 0], [0.3, 3.5, 0], [-0.3, 3.5, 0]] }, // деревенский фонарь
  sgn: { a: 0.09, b: 0.09, h: 4.2, v: 3, w: 0.04, d: 0.5, m: 0.07, mt: 'iron', c: 0x2b3036, how: 'pole', st: 0.07, pt: [[-1.6, 3.1, 0], [1.6, 3.1, 0], [-1.6, 4.2, 0], [1.6, 4.2, 0]] },
  tab: { a: 0.45, b: 0.08, h: 1.9, v: 0, w: 0.015, d: 0.2, m: 0.02, mt: 'wood', c: 0xf1efe9, s: 7 },
  flag: { a: 0.07, b: 0.07, h: 2.6, v: 0, w: 0.008, d: 0.1, m: 0.012, mt: 'iron', c: 0xd8dadc, s: 6 },
  gan: { a: 0.22, b: 0.22, h: 7.6, v: 9, w: 0.2, d: 1.7, m: 0.9, mt: 'iron', c: 0x2b3036, how: 'pole', big: 1 },
  // ---- растёт: толщина ствола решает, какое это дерево
  bush: { a: 0.7, b: 0.7, h: 1.5, v: 0, w: 0.02, d: 0.05, m: 0.02, mt: 'leaf', c: 0x4a6a2c, how: 'tree' },
  twig: { v: 6, w: 0.1, d: 0.8, m: 0.3, mt: 'wood', c: 0x7a5c3c, how: 'tree' },
  tree: { v: 13, w: 0.2, d: 1.5, m: 0.8, mt: 'wood', c: 0x6e5236, how: 'tree' },
  oak: { v: 21, w: 0.42, d: 2.6, m: 2.4, mt: 'wood', c: 0x5e4630, how: 'tree' },
  // ---- ограда секциями по четыре метра. Держит любую машину на любой скорости: сквозь неё и над ней не проехать.
  // mv: на сколько метров её может сдвинуть, ln: насколько наклонить (дальше край стоит уже там), fx: где лицо секции относительно её середины
  hedge: { a: 0.27, b: 2, h: 1.05, v: 1e9, w: 0, d: 0.5, m: 0.9, mt: 'leaf', c: 0x46602a, how: 'slab', mv: 0.1, ln: 0.05, fx: -0.26 },
  wood: { a: 0.16, b: 2, h: 1.02, v: 1e9, w: 0, d: 0.9, m: 0.9, mt: 'wood', c: 0x86603a, how: 'slab', mv: 0.2, ln: 0.14, fx: -0.13 },
  hoard: { a: 0.16, b: 2, h: 2.4, v: 1e9, w: 0, d: 0.9, m: 0.9, mt: 'sheet', c: 0x3f6f98, how: 'slab', mv: 0.12, ln: 0.09, fx: 0.03 },
  noise: { a: 0.25, b: 2, h: 4, v: 1e9, w: 0, d: 1.2, m: 1.6, mt: 'sheet', c: 0x515e58, how: 'slab', mv: 0.1, ln: 0.04, fx: -0.11 },
  wall: { a: 0.23, b: 2, h: 2.64, v: 1e9, w: 0, d: 1.4, m: 2.4, mt: 'brick', c: 0x8d5a42, how: 'slab', mv: 0.06, ln: 0.02, fx: -0.08 },
  guard: { a: 0.15, b: 2, h: 0.88, v: 1e9, w: 0, d: 1, m: 0.6, mt: 'iron', c: 0xb9bfc4, how: 'slab', mv: 0.3, ln: 0.2, fx: -0.088 },
  steel: { a: 0.16, b: 2, h: 1.2, v: 1e9, w: 0, d: 1, m: 0.9, mt: 'iron', c: 0xb9bfc4, how: 'slab', mv: 0.1, ln: 0.08, fx: -0.03 },
  par: { a: 0.26, b: 2, h: 1.14, v: 1e9, w: 0, d: 1.2, m: 1.6, mt: 'conc', c: 0xd9cdb8, how: 'slab', mv: 0.12, ln: 0.02, fx: -0.16 },
  block: { a: 0.27, b: 2, h: 1.07, v: 1e9, w: 0, d: 1.2, m: 1.4, mt: 'conc', c: 0xa9a59c, how: 'slab', mv: 0.4, ln: 0.04, fx: -0.12 },
  stone: { a: 0.28, b: 2, h: 1.08, v: 1e9, w: 0, d: 1.4, m: 1.8, mt: 'conc', c: 0x8f887a, how: 'slab', mv: 0.1, ln: 0.03, fx: -0.13 }, // сухая кладка из камня
  conc: { a: 0.2, b: 2, h: 1.02, v: 1e9, w: 0, d: 1.2, m: 9, mt: 'conc', c: 0x8f8c86, how: 'slab', mv: 0.04, ln: 0.01, fx: -0.12 },
  lux: { a: 0.2, b: 2, h: 1.28, v: 1e9, w: 0, d: 1.1, m: 1.6, mt: 'conc', c: 0x23252a, how: 'slab', mv: 0.07, ln: 0.03, fx: -0.15 }, // чёрный гранит, латунь и стекло: центр города и короткие пути
};
// урны, конусы, столы, коробки, заграждения, ящики, гидранты, щиты: их рисует play.js
const PROP = [
  { a: 0.29, b: 0.29, h: 0.95, v: 3, w: 0.022, d: 0.25, m: 0.03, mt: 'iron' },
  { a: 0.2, b: 0.2, h: 0.6, v: 0, w: 0.002, d: 0.03, m: 0.005, mt: 'rub', re: 0.45 },
  { a: 0.8, b: 0.45, h: 0.8, v: 2, w: 0.02, d: 0.25, m: 0.04, mt: 'wood' },
  { a: 0.34, b: 0.3, h: 0.9, v: 1.2, w: 0.015, d: 0.15, m: 0.02, mt: 'wood' },
  { a: 0.76, b: 0.17, h: 0.78, v: 7, w: 0.11, d: 1.2, m: 0.12, mt: 'conc' },
  { a: 0.28, b: 0.23, h: 1.1, v: 6, w: 0.05, d: 0.7, m: 0.06, mt: 'iron' },
  { a: 0.17, b: 0.17, h: 0.8, v: 10, w: 0.09, d: 1, m: 0.07, mt: 'iron' },
  { a: 0.31, b: 0.16, h: 1.1, v: 0, w: 0.007, d: 0.1, m: 0.01, mt: 'wood' },
];
// деревья по видам: радиус ствола у земли, высота, радиус кроны, где её середина. Кусты: ствола нет
export const TREE = [
  [0.35, 17, 7.4, 11],
  [0.28, 14, 5.8, 8],
  [0.48, 18, 9, 10.5],
  [0.16, 16, 4.3, 12],
  [0.42, 21, 6.5, 9.5],
  [0.48, 26, 8, 10],
];
const C = 6,
  key = (x, z) => Math.floor(x / C) * 8192 + Math.floor(z / C),
  cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  sm = (a, b, x) => ((x = cl((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x)),
  rnd = Math.random,
  HU0 = [
    [0, 1.4, 0.95],
    [0, 0, 0.95],
    [0, -1.4, 0.95],
  ],
  _m = new T.Matrix4(),
  _n = new T.Matrix4(),
  _q = new T.Quaternion(),
  _v = new T.Vector3(),
  _u = new T.Vector3(),
  _s = new T.Vector3();
export class Solids {
  // hk: scene, props(e) предмет улицы сбит, nick(машина, скорость, сила) урон сопернику
  constructor(W, PL, trk, OPT, hk) {
    this.T = trk;
    this.W = W;
    this.OPT = OPT;
    this.hk = hk;
    this.KIND = KIND;
    this.H = new Map();
    this.moved = [];
    this.sway = [];
    this.slide = [];
    this.ev = [];
    this.out = []; // что сломал игрок: уходит друзьям в комнату
    this.t = 0;
    this.n = 0; // сколько всего сломано за заезд
    this.ct = { p: 0, x: 0, z: 0, o: 0 };
    this.B = new Bodies(hk.scene, { gnd: (x, z) => this.gnd(x, z), wall: (x, z, r, y) => this.wall(x, z, r, y) });
    for (const s of W.solid || []) {
      const k = KIND[s.k],
        e = s.m.elements,
        l = Math.hypot(e[0], e[2]) || 1,
        q = { k, x: e[12], y: e[13] + (s.y0 || 0), z: e[14], y0: s.y0, c: e[0] / l, n: -e[2] / l, a: s.a || k.a, b: s.b || k.b, h: s.h || k.h, ref: s.ref, m: s.m, g: s.g, off: s.off, cb: s.cb, st: 0, of: 0 };
      if (s.g) (s.g.L ||= []).push(q);
      s.q = q;
      this.add(q);
    }
    (PL.PL || []).forEach((L, t) => {
      for (const e of L) this.add({ k: PROP[t], e, x: e.x, y: e.y, z: e.z, c: Math.cos(e.a), n: Math.sin(e.a), a: PROP[t].a, b: PROP[t].b, h: PROP[t].h, st: 0 });
    });
    // ограда: секции по индексу дороги (S), вдоль коротких путей (C: путь, сторона, номер), за ней место для обломков (R)
    const F = W.fence,
      sec = (s, sd, n, L) => {
        const k = KIND[s.k],
          e = s.m.elements,
          l = Math.hypot(e[0], e[2]) || 1;
        // ox, oz: наружу; fx: на сколько лицо секции ближе к дороге, чем её середина. Край для машины ровно там, где видно ограду
        Object.assign(s, { id: s.k, k, sd, n, L, x: e[12], y: e[13], z: e[14], ox: e[0] / l, oz: e[2] / l, fx: s.fx ?? k.fx ?? 0, a: k.a, b: k.b, h: k.h, st: 0, of: 0 });
      };
    this.E = F && { S: F.sec, R: F.room, C: F.cut || [], H: F.wall || null };
    if (F) {
      F.sec.forEach((L, sd) =>
        L.forEach((s, n) => {
          for (let q = s; q; q = q.alt) sec(q, sd, n, L);
        }),
      );
      for (const b of this.E.C) for (const L of b) L.forEach((s, n) => sec(s, 0, n, L));
    }
    // деревья: те, до которых машина может доехать
    for (const t of W.trees || []) {
      const e = this.edge(t.x, t.z);
      if (!e || e.a > e.w + (this.E ? this.E.R[e.sd][e.i] : 0) + 2.4) continue;
      const D = TREE[t.k];
      if (!D) {
        this.add({ k: KIND.bush, t, x: t.x, y: t.y, z: t.z, c: 1, n: 0, a: 0.6 * t.s, b: 0.6 * t.s, h: (t.k == 6 ? 2 : 1.5) * t.s, st: 0 });
        continue;
      }
      const r = D[0] * t.s,
        th = e.a < e.w ? r * 0.75 : r; // у тротуара посажены молодые: их валит легче
      this.add({ k: th < 0.2 ? KIND.twig : th < 0.34 ? KIND.tree : KIND.oak, t, D, x: t.x, y: t.y + 0.1, z: t.z, c: 1, n: 0, a: r * 0.85, b: r * 0.85, h: D[1] * t.s, st: 0 });
    }
    trk.box = c => this.hit(c);
    if (this.E) {
      trk.rim = (c, x, z, r) => this.rim(c, x, z, r);
      trk.rimR = (c, v) => this.rival(c, v);
      trk.fend = c => this.fend(c);
    }
  }
  // запасные сетки для всего, что ломается: их показывают видеокарте на загрузке
  warm() {
    this.W.fence?.find?.();
    const L = new Set(),
      put = r => r && [r, ...(r.more || [])].forEach(([o]) => o.isInstancedMesh && L.add(o));
    for (const s of this.W.solid || []) if (KIND[s.k].how != 'hard') put(s.ref);
    for (const [o] of this.W.treeRefs?.() || []) L.add(o);
    for (const o of this.W.spare || []) L.add(o);
    // одна форма и одна краска: одна запасная сетка
    return this.B.warm([...L]);
  }
  add(q) {
    const R = Math.max(Math.hypot(q.a, q.b), q.D ? 3 : 0); // у дерева ещё и крона
    for (let i = Math.floor((q.x - R) / C); i <= Math.floor((q.x + R) / C); i++)
      for (let j = Math.floor((q.z - R) / C); j <= Math.floor((q.z + R) / C); j++) {
        const k = i * 8192 + j;
        (this.H.get(k) || this.H.set(k, []).get(k)).push(q);
      }
  }
  // стоит ли в точке что-то выше h: для голограмм и прочего, что висит над землёй
  at(x, z, r, h) {
    for (const q of this.H.get(key(x, z)) || []) {
      if (q.st || q.h < h || !q.k.v) continue;
      const dx = x - q.x,
        dz = z - q.z;
      if (Math.abs(dx * q.c - dz * q.n) < q.a + r && Math.abs(dx * q.n + dz * q.c) < q.b + r) return q;
    }
    return null;
  }
  // ---------- край трассы
  // где точка относительно дороги: a от середины, w где край, i номер, sd сторона, nx nz к дороге
  edge(x, z, f) {
    const T_ = this.T,
      o = this._e || (this._e = {});
    if (T_.gr) {
      const G = T_.gr,
        e = G.loc(x, z);
      if (e.a > 1e7) {
        // короткий путь ушёл далеко от главной дороги: край есть только у него
        const q = G.locB(x, z);
        if (!q.b || q.a > 1e7) return null;
        o.a = 1e8;
        o.i = o.v = o.w = o.sd = o.nx = o.nz = 0;
        o.cut = q.a - q.b.w;
        return o;
      }
      const s = e.d > 0 ? -1 : 1;
      o.a = e.a;
      o.i = e.i;
      o.v = (e.i + Math.max(-1, Math.min(0.999, e.u / T_.ds)) + T_.N) % T_.N; // место вдоль дороги в узлах
      o.w = G.wl[e.i];
      o.sd = e.d > 0 ? 0 : 1;
      o.nx = G.tz[e.i] * s;
      o.nz = -G.tx[e.i] * s;
      const q = G.locB(x, z);
      o.cut = q.b && q.a < 1e7 ? q.a - q.b.w : 1e9; // на срезке своя дорога
      return o;
    }
    // без карты города: по рамке машины или перебором
    let i, d;
    if (f) {
      const dx = x - f.x,
        dz = z - f.z;
      i = (Math.round((f.s + dx * f.tx + dz * f.tz) / T_.ds) + T_.N) % T_.N;
      d = dx * f.tz - dz * f.tx;
    } else {
      let b = 1e18;
      i = T_.near ? T_.near(x, z) : 0;
      if (i < 0) return null;
      if (T_.near) b = (x - T_.x[i]) ** 2 + (z - T_.z[i]) ** 2;
      else
        for (let p = 0; p < T_.N; p += 12) {
          const q = (x - T_.x[p]) ** 2 + (z - T_.z[p]) ** 2;
          if (q < b) ((b = q), (i = p));
        }
      if (b > 6400) return null;
      const c = i;
      for (let p = c - 12; p <= c + 12; p++) {
        const j = (p + T_.N) % T_.N,
          q = (x - T_.x[j]) ** 2 + (z - T_.z[j]) ** 2;
        if (q < b) ((b = q), (i = j));
      }
      d = (x - T_.x[i]) * T_.tz[i] - (z - T_.z[i]) * T_.tx[i];
    }
    const s = d > 0 ? -1 : 1;
    o.a = Math.abs(d);
    o.i = i;
    o.v = (i + Math.max(-1, Math.min(0.999, ((x - T_.x[i]) * T_.tx[i] + (z - T_.z[i]) * T_.tz[i]) / T_.ds)) + T_.N) % T_.N;
    o.w = (d > 0 ? T_.wl : T_.wr)[i];
    o.sd = d > 0 ? 0 : 1;
    o.nx = T_.tz[i] * s;
    o.nz = -T_.tx[i] * s;
    o.cut = 1e9;
    return o;
  }
  // секция ограды в этом месте. Между домами она только в самом просвете, дальше стена
  sx(e) {
    let s = this.E.S[e.sd][Math.floor(e.v) >> 1];
    while (s && s.g0 != null && (e.v < s.g0 - 0.03 || e.v > s.g1 + 0.03)) s = s.alt;
    return s;
  }
  // стена дома у края: прямая ровно по цоколю. Насколько точка за ней (меньше нуля: перед ней); null: здесь дома нет
  home(e, x, z) {
    const h = (this._h = this.E?.H?.[e.sd][Math.floor(e.v)]);
    return h ? (x - h.x) * h.ox + (z - h.z) * h.oz : null;
  }
  // куда не залетают обломки: дома и всё, что стоит за оградой вплотную
  wall(x, z, r, y) {
    const e = this.edge(x, z);
    if (!e || e.a > 1e7 || e.cut + r < 0) return null;
    const f = this.T.fk && this.isle(e, x, z, r, y);
    if (f) return f;
    // низко летящее отскакивает от ограды, а не проходит сквозь неё
    const s = y != null && this.E && (e.cut < e.a - e.w ? null : this.sx(e));
    if (s && y < s.y + s.h) {
      const q = (x - s.x) * s.ox + (z - s.z) * s.oz - s.fx - s.of + r * 0.5;
      if (q > 0 && q < 0.8) return [-s.ox, -s.oz, q];
    }
    const w = this.E && !(e.cut < e.a - e.w) && !this.sx(e) ? this.home(e, x, z) : null;
    if (w != null) return w + r > 0 ? [-this._h.ox, -this._h.oz, Math.min(w + r, 2)] : null;
    const m = this.E ? this.E.R[e.sd][e.i] : 0,
      p = e.a + r - (e.w + (m > 2.3 ? m + 6 : m > 0.6 ? 1.2 : 0.1));
    return p > 0 ? [e.nx, e.nz, Math.min(p, 2)] : null;
  }
  // ограда острова развилки: держит с обеих сторон, y высота того, что летит
  isle(e, x, z, r, y) {
    const T_ = this.T,
      d = e.sd ? -e.a : e.a,
      p = isle(T_, e.i, d, r);
    if (!p || (y != null && y > T_.y[e.i] + 1.1)) return null;
    const g = (p > 0 ? -1 : 1) * T_.forks[T_.fk[e.i] - 1].sg;
    return [T_.tz[e.i] * g, -T_.tx[e.i] * g, Math.min(Math.abs(p), 2), null];
  }
  // одна точка борта машины у края. null: здесь пусто; иначе [nx, nz, насколько зашёл]
  rim(c, x, z, r) {
    const T_ = this.T,
      e = this.edge(x, z, T_.gr ? null : c.f);
    if (!e) return T_.push ? T_.push(x, z, r, c.alt) : null;
    if (e.cut < 1e8 && e.cut < e.a - e.w) {
      // у срезки свой край
      const p = T_.push(x, z, r, c.alt),
        s = p && this.cutAt(x, z);
      return p ? this.hold(c, s, p[0], p[1], s ? p[2] - s.of : p[2]) : null;
    }
    const s = this.sx(e);
    if (!s) {
      const w = this.home(e, x, z);
      if (w != null) return w + r > 0 ? this.hold(c, null, -this._h.ox, -this._h.oz, w + r) : null; // стена дома
      return e.a + r > e.w ? this.hold(c, null, e.nx, e.nz, e.a + r - e.w) : null; // тоннель
    }
    const p = (x - s.x) * s.ox + (z - s.z) * s.oz + r - s.fx + 0.02 - s.of;
    return p > 0 ? this.hold(c, s, -s.ox, -s.oz, p) : null;
  }
  // край для сбитой машины и кувыркающегося кузова: ровно там, где видно ограду, стену дома или опору. [nx, nz, насколько зашла, секция]
  bord(x, z, r, h) {
    const T_ = this.T,
      e = this.edge(x, z);
    if (!e) return T_.push ? T_.push(x, z, r, h) : null;
    const f = T_.fk && this.isle(e, x, z, r);
    if (f) return f;
    if (e.cut < 1e8 && e.cut < e.a - e.w) {
      const p = T_.push(x, z, r, h);
      if (!p) return null;
      const s = this.cutAt(x, z),
        d = s ? p[2] - s.of : p[2];
      return d > 0 ? [p[0], p[1], d, s] : null;
    }
    const s = (this.E && this.sx(e));
    if (!s) {
      const w = this.home(e, x, z);
      if (w != null) return w + r > 0 ? [-this._h.ox, -this._h.oz, w + r, null] : null;
      return e.a + r > e.w ? [e.nx, e.nz, e.a + r - e.w, null] : null;
    }
    const p = (x - s.x) * s.ox + (z - s.z) * s.oz + r - s.fx - s.of;
    return p > 0 ? [-s.ox, -s.oz, p, s] : null;
  }
  // секция ограды короткого пути рядом с точкой
  cutAt(x, z) {
    const G = this.T.gr,
      q = G.locB(x, z),
      L = q.b && this.E.C[G.BR.indexOf(q.b)]?.[q.e > 0 ? 0 : 1];
    if (L) for (const s of L) if (q.u >= s.u0 - 0.1 && q.u < s.u1 + 0.1) return s;
    return null;
  }
  // ограда держит. Колёса выше её верха: удара нет, наружу не пускает воздух (fend)
  hold(c, s, nx, nz, p) {
    if (s) {
      if (this.floor(c) > s.y + s.h - 0.05) {
        c.ovr = 1; // угол уже над оградой: дальше держит fend, даже если середина напротив соседней, более высокой секции
        return null;
      }
      const vn = -(c.vx * nx + c.vz * nz);
      if (vn > 5) this.strike(c, s, vn, -nx, -nz);
      this.lq = s;
    }
    // за один шаг глубже ладони не войти: значит, борт опустился на ограду сверху, такого отжимаем плавно
    return p > 0 ? [nx, nz, p > 0.55 ? 0.1 : p] : null;
  }
  // машина подпрыгнула выше ограды: чем ближе борт к краю, тем сильнее воздух разворачивает её вдоль дороги. Скорость не теряется, наружу не вылететь ни с какой высоты
  fend(c) {
    const T_ = this.T,
      e = this.edge(c.x, c.z, T_.gr ? null : c.f);
    if (!e) return;
    let { nx, nz } = e,
      o = e.a - e.w,
      s = null;
    if (e.cut < 1e8 && e.cut < o) {
      const q = T_.gr.locB(c.x, c.z),
        t = q.b.pts[q.k].t,
        g = q.e > 0 ? -1 : 1;
      o = e.cut;
      nx = t[1] * g;
      nz = -t[0] * g;
      if (o > -9) s = this.cutAt(c.x, c.z);
    } else if (o > -9 && !(s = this.sx(e))) {
      const w = this.home(e, c.x, c.z);
      if (w != null) ((o = w), (nx = -this._h.ox), (nz = -this._h.oz));
    }
    const city = T_.gr && this.E.H && (e.cut > 1e8 || e.cut >= e.a - e.w);
    const fly = c.ovr;
    c.ovr = 0;
    if (o < -9 || (s && !fly && this.floor(c) < s.y + s.h - 0.05)) return;
    // нос и углы повёрнутой машины достают до ограды раньше, чем борт
    let ex = c.hw || 1.05;
    if (c.hull) {
      const S = Math.sin(c.yaw),
        K = Math.cos(c.yaw);
      for (const [a, b, r] of c.hull()) ex = Math.max(ex, r - (S * b + K * a) * nx - (K * b - S * a) * nz);
    }
    let q = -o - ex - 0.12; // сколько ещё свободно до борта
    if (city && o > -7 && c.hull) {
      // улица: соседние два метра это уже другой дом или решётка, поэтому каждый угол машины меряет свою стену
      const S = Math.sin(c.yaw),
        K = Math.cos(c.yaw),
        top = this.floor(c);
      for (const [a, b, r] of c.hull()) {
        const X = c.x + S * b + K * a,
          Z = c.z + K * b - S * a,
          k = this.edge(X, Z);
        if (!k || k.a > 1e7 || k.cut < k.a - k.w) continue;
        const g = this.sx(k),
          w = g ? null : this.home(k, X, Z);
        if (g ? g.g0 == null || (!fly && top < g.y + g.h - 0.05) : w == null) continue;
        const d = -(g ? (X - g.x) * g.ox + (Z - g.z) * g.oz - g.fx - g.of : w) - r - 0.12;
        if (d < q) {
          const n = g || this._h;
          q = d;
          nx = -n.ox;
          nz = -n.oz;
        }
      }
    }
    const vo = -(c.vx * nx + c.vz * nz),
      vm = q > 0 ? Math.sqrt(110 * q) : 0;
    if (q < 0) {
      const p = Math.min(-q, 0.25);
      c.x += nx * p;
      c.z += nz * p;
    }
    if (vo <= vm) return;
    const v = Math.hypot(c.vx, c.vz),
      tx = -nz,
      tz = nx,
      g = c.vx * tx + c.vz * tz < 0 ? -1 : 1,
      vt = Math.sqrt(Math.max(0, v * v - vm * vm)) * 0.9985,
      h0 = Math.atan2(c.vx, c.vz);
    c.vx = tx * g * vt - nx * vm;
    c.vz = tz * g * vt - nz * vm;
    let a = Math.atan2(c.vx, c.vz) - h0;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(a) < 1.4) c.yaw += cl(a * 0.9, -0.11, 0.11); // доворачивается за несколько шагов, иначе хвост на миг входит в стену
    c.r *= 0.98;
  }
  floor(c) {
    return (this.T.gy ? this.T.gy(c.x, c.z) : groundY(c.f, c.d)) + (c.alt || 0);
  }
  // высота нарисованной земли: на дороге, на обочине и на склоне за оградой
  gnd(x, z) {
    const T_ = this.T,
      e = this.edge(x, z);
    if (T_.gr) {
      const G = T_.gr;
      if (!e) return G.terr(x, z);
      if (e.a < 22 || e.cut < 3) return G.gy(x, z);
      const h = G.y[e.i];
      return Math.max(G.terr(x, z), e.a < 28 ? h + 0.15 - ((e.a - 22) / 6) * 1.65 : -1e9);
    }
    const h = this.W.hAt(x, z);
    if (!e) return h;
    const d = cl(e.sd ? -e.a : e.a, -9, 9),
      y = T_.y[e.i] + T_.bank[e.i] * d;
    return y + (h - y) * sm(e.w, e.w + 9, e.a);
  }
  // удар в секцию: она сдвигается и наклоняется, соседние слабее, летят крошки, щепки, листья
  strike(c, s, vn, dx, dz) {
    if (s.bt > this.t) return;
    s.bt = this.t + 0.22;
    for (const [d, w] of [[0, 1], [-1, 0.5], [1, 0.5]]) {
      const p = s.L[s.n + d];
      if (p && Math.hypot(p.x - s.x, p.z - s.z) < 7) this.shove(p, vn * w, dx, dz, null);
    }
    const u = Math.min(1.8, Math.max(-1.8, (c.x - s.x) * -s.oz + (c.z - s.z) * s.ox));
    this.ev.push({ t: 'shove', q: s, c, sp: Math.hypot(c.vx, c.vz), vn, x: s.x + s.ox * s.fx - s.oz * u, y: s.y + 0.4, z: s.z + s.oz * s.fx + s.ox * u, nx: -s.ox, nz: -s.oz });
  }
  // машину всё-таки занесло за край (взрыв, стык): через полсекунды её пора вернуть на дорогу. Возвращает main.js
  side(c) {
    if (!this.E || !c.me) return;
    const e = this.edge(c.x, c.z, this.T.gr ? null : c.f),
      o = e ? Math.min(this.home(e, c.x, c.z) ?? e.a - e.w, e.cut) : 9;
    c.lost = o > 1.2 ? (c.lost || 0) + 1 / 240 : 0;
  }
  // сколько скорости стоит удар и как разворачивает машину. bo: каким местом задели, вперёд или назад от середины
  slow(c, k, nx, nz, bo, vn, sp, f = 1) {
    const w = k.w * f;
    c.vx *= 1 - w * 0.7;
    c.vz *= 1 - w * 0.7;
    if (vn > 0) {
      c.vx += nx * vn * w * 0.6;
      c.vz += nz * vn * w * 0.6;
    }
    if (bo) {
      const l = nx * Math.cos(c.yaw) - nz * Math.sin(c.yaw);
      c.r += cl(l * bo * w * sp * 0.06, -0.5, 0.5);
    }
  }
  // ---------- машина и предмет: машина это круги по длине, предмет это повёрнутый прямоугольник
  touch(q, X, Z, s, k, HU) {
    let bp = 0,
      bx = 0,
      bz = 0,
      bo = 0;
    for (const [sd, o, r] of HU) {
      const dx = X + s * o + k * sd,
        dz = Z + k * o - s * sd,
        u = dx * q.c - dz * q.n,
        v = dx * q.n + dz * q.c,
        cu = u < -q.a ? -q.a : u > q.a ? q.a : u,
        cv = v < -q.b ? -q.b : v > q.b ? q.b : v;
      let nu = u - cu,
        nv = v - cv,
        l = Math.hypot(nu, nv),
        pen;
      if (l > 1e-4) {
        pen = r - l;
        if (pen <= bp) continue;
        nu /= l;
        nv /= l;
      } else {
        const pu = q.a - Math.abs(u),
          pv = q.b - Math.abs(v);
        if (pu < pv) {
          nu = u < 0 ? -1 : 1;
          nv = 0;
          pen = r + pu;
        } else {
          nu = 0;
          nv = v < 0 ? -1 : 1;
          pen = r + pv;
        }
        if (pen <= bp) continue;
      }
      bp = pen;
      bx = nu * q.c + nv * q.n;
      bz = -nu * q.n + nv * q.c;
      bo = o;
    }
    const o = this.ct;
    o.p = bp;
    o.x = bx;
    o.z = bz;
    o.o = bo;
    return bp > 0;
  }
  hit(c) {
    if (c.fan > 0 || c.wr) return;
    this.side(c);
    const s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      HU = c.hull(),
      cy = this.floor(c);
    const seen = this._s || (this._s = new Set());
    seen.clear();
    // вещь записана во все клетки, которых касается, поэтому хватает клеток под самой машиной
    const ex = Math.abs(s) * 2.7 + Math.abs(k) * 1.1,
      ez = Math.abs(k) * 2.7 + Math.abs(s) * 1.1,
      i1 = Math.floor((c.x + ex) / C),
      j0 = Math.floor((c.z - ez) / C),
      j1 = Math.floor((c.z + ez) / C);
    for (let i = Math.floor((c.x - ex) / C); i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const L = this.H.get(i * 8192 + j);
        if (!L) continue;
        for (const q of L) {
          if (q.st || seen.has(q)) continue;
          seen.add(q);
          if (q.e && (q.e.st || (q.e.ob && !this.OPT.obs))) continue;
          const X = c.x - q.x,
            Z = c.z - q.z;
          if (X * X + Z * Z > 40 || cy < q.y - 2.2) continue;
          if (q.D && cy > q.y + q.h * 0.34) this.leaves(c, q, cy); // летим сквозь крону
          if (cy > q.y + q.h - 0.12 || !this.touch(q, X, Z, s, k, HU)) continue;
          const { p, x: bx, z: bz, o } = this.ct,
            K = q.k,
            vn = -(c.vx * bx + c.vz * bz),
            sp = Math.hypot(c.vx, c.vz),
            over = cy - q.y,
            up = over > Math.max(0.7, q.h * 0.12) && q.h > 1.4;
          // по касательной столб и ствол тоже ломает: машина цепляет их всем боком
          const eff = vn + (K.how == 'pole' || K.how == 'tree' ? sp * 0.25 : 0);
          // машина упала на скамейку сверху или зажала её у самой ограды: давит, а не отскакивает сквозь край дороги
          const jam = K.v > 0 && K.v < 1e8 && (p > 0.3 || this.pinch(c, bx, bz));
          if (eff >= K.v * (up ? 0.5 : 1) || K.v == 0 || jam) {
            if (sp < 0.6) continue;
            this.slow(c, K, bx, bz, o, vn, sp, up ? 0.5 : 1);
            this.brk(q, c, sp, Math.max(vn, 0), { nx: -bx, nz: -bz, over: up ? over : 0 });
          } else {
            const was = c.hit;
            this.lq = q; // кто удержал: для проверки
            c.hitWall(bx, bz, Math.min(p, 0.5));
            if (o && vn > 0) {
              const l = bx * k - bz * s;
              c.r += cl(l * o * 0.012 * Math.min(8, sp), -0.06, 0.06);
            }
            c.wall = 1;
            if (c.hit > was) c.hk = K;
            if (vn > 1.5) this.bend(q, vn, -bx, -bz, c);
          }
        }
      }
    if (this.B.L.length) this.press(c, s, k, HU, cy, 1 / 240, 1);
  }
  // предмет толкает машину наружу, а там уже ограда
  pinch(c, nx, nz) {
    const e = this.edge(c.x, c.z, this.T.gr ? null : c.f);
    return !!e && nx * e.nx + nz * e.nz < -0.3 && Math.min(e.a - e.w, e.cut) > -2.6;
  }
  // крона: листья летят, скорость почти не падает
  leaves(c, q, cy) {
    if (q.lt > this.t) return;
    const D = q.D,
      s = q.t.s,
      dy = cy + 0.6 - (q.y + D[3] * s),
      d = Math.hypot(c.x - q.x, dy, c.z - q.z);
    if (d > D[2] * s * 0.85) return;
    q.lt = this.t + 0.25;
    c.vx *= 0.985;
    c.vz *= 0.985;
    this.ev.push({ t: 'crown', q, c, sp: Math.hypot(c.vx, c.vz), x: c.x, y: cy + 0.8, z: c.z });
  }
  // удержал удар: качнулся, погнулся, посыпались листья
  bend(q, vn, dx, dz, c) {
    const K = q.k;
    if (K.how == 'slab') return this.shove(q, vn, dx, dz, c);
    if (K.how != 'pole' && K.how != 'tree') return;
    if (q.bt > this.t) return;
    q.bt = this.t + 0.3;
    this.shake(q, dx, dz, vn / K.v);
    this.ev.push({ t: 'bend', q, c, sp: c ? Math.hypot(c.vx, c.vz) : vn, vn, // c нет: задела сбитая машина
      x: q.x - dx * 0.3, y: q.y + 0.6, z: q.z - dz * 0.3 });
  }
  // качать стоящее: f сила 0..1. Столб после этого остаётся наклонённым
  shake(q, dx, dz, f) {
    if (q.g || q.t?.k > 5) return;
    let e = q.sw;
    if (!e) {
      e = q.sw = { q, x: 0, z: 0, vx: 0, vz: 0, lx: q.lx || 0, lz: q.lz || 0, b: null };
      this.sway.push(e);
      const o = this.body(q, 0);
      if (q.t) this.W.treeHide?.(q.t, 1);
      e.b = this.B.add({ ...o, hold: 1 });
      e.p = e.b.p.clone();
      e.r = e.b.q.clone();
    }
    const v = Math.min(1, f) * (q.t ? 0.75 : 1.1);
    e.vx += dx * v;
    e.vz += dz * v;
    if (!q.t && f > 0.25) {
      const l = Math.min(0.2, Math.hypot(e.lx + dx * f * 0.14, e.lz + dz * f * 0.14));
      e.lx = dx * l;
      e.lz = dz * l;
    }
    e.t = 0;
  }
  // сдвинуть и наклонить тяжёлое: ограда, бетонный блок
  shove(s, vn, dx, dz, c) {
    const K = s.k,
      full = s.of >= K.mv - 0.01;
    if (vn < 5) return;
    if (K.ln) s.lt = Math.min(K.ln, (s.lt || 0) + (vn - 4) * K.ln * 0.05);
    if (!s.sl && !(full && (s.ln || 0) >= (s.lt || 0) - 1e-3)) {
      s.sl = { v: Math.min(5, (vn - 4) * 0.28) * Math.min(1, 0.35 + K.mv * 1.6), dx, dz, w: s.i != null || s.u0 != null ? 0 : (rnd() - 0.5) * 0.12 };
      s.px ??= 0;
      s.pz ??= 0;
      this.slide.push(s);
      if (!this.moved.includes(s)) this.moved.push(s);
    }
    if (c) this.ev.push({ t: 'shove', q: s, c, sp: Math.hypot(c.vx, c.vz), vn, x: s.x - dx * 0.3, y: s.y + 0.4, z: s.z - dz * 0.3 });
  }
  // ---------- соперники: удары стоят им столько же, сколько игроку
  rivals(dt, L) {
    for (const o of L) {
      if (o.wr || o.hid || o.out || o.fan > 0) continue;
      const s = Math.sin(o.yaw),
        k = Math.cos(o.yaw),
        near = this.B.L.length;
      let cy = null;
      // только клетки, которых касается сама машина
      const ex = Math.abs(s) * 2.4 + Math.abs(k) * 1,
        ez = Math.abs(k) * 2.4 + Math.abs(s) * 1,
        i1 = Math.floor((o.x + ex) / C),
        j0 = Math.floor((o.z - ez) / C),
        j1 = Math.floor((o.z + ez) / C);
      for (let i = Math.floor((o.x - ex) / C); i <= i1; i++)
        for (let j = j0; j <= j1; j++)
          for (const q of this.H.get(i * 8192 + j) || []) {
            if (q.st || (q.e && (q.e.st || (q.e.ob && !this.OPT.obs)))) continue;
            const X = o.x - q.x,
              Z = o.z - q.z;
            if (X * X + Z * Z > 30) continue;
            cy ??= this.floor(o);
            if (cy > q.y + q.h - 0.12 || cy < q.y - 2.2 || !this.touch(q, X, Z, s, k, HU0)) continue;
            const K = q.k,
              { x: bx, z: bz } = this.ct,
              vn = -(o.vx * bx + o.vz * bz),
              sp = Math.hypot(o.vx, o.vz);
            // за кадр соперник проезжает метр, столб может оказаться уже под капотом: тогда поперечной скорости нет, считаем долю прямой
            if (sp < 1.5 || K.v > 1e8 || Math.max(vn, sp * 0.55) < Math.min(K.v, 14)) continue;
            this.toll(o, K, sp);
            this.brk(q, o, sp, Math.max(vn, 0), { nx: -bx, nz: -bz, over: 0 });
          }
      if (near) this.press(o, s, k, HU0, cy ?? this.floor(o), dt, 0);
    }
  }
  // сбитая машина b (civphys.js) и всё, что стоит и лежит вокруг: слабое ломает, о крепкое бьётся сама
  civ(b, dt) {
    const c = b.px || (b.px = { hv: 0 }),
      D = b.D,
      s = Math.sin((c.yaw = b.yaw)),
      k = Math.cos(c.yaw),
      flat = Math.abs(b.R[4]) > 0.5 || Math.abs(b.R[5]) > 0.5 ? 1 : 0.7,
      r = Math.min(D.hw, 1.05) * flat,
      L = D.hl * Math.max(0.35, Math.hypot(b.R[2], b.R[8])) - r * 0.8,
      HU = b.hu || (b.hu = [0, 1, 2, 3, 4].map(() => [0, 0, 0])),
      n = D.hl > 4 ? 5 : 3;
    HU.length = n;
    for (let i = 0; i < n; i++) ((HU[i][1] = L * (1 - (2 * i) / (n - 1))), (HU[i][2] = r));
    c.x = b.p[0];
    c.z = b.p[2];
    c.vx = b.v[0];
    c.vz = b.v[2];
    c.r = b.w[1];
    c.hv = 0;
    const ex = Math.abs(s) * D.hl + Math.abs(k) * D.hw,
      ez = Math.abs(k) * D.hl + Math.abs(s) * D.hw,
      i1 = Math.floor((c.x + ex) / C),
      j0 = Math.floor((c.z - ez) / C),
      j1 = Math.floor((c.z + ez) / C),
      seen = this._s || (this._s = new Set());
    seen.clear();
    for (let i = Math.floor((c.x - ex) / C); i <= i1; i++)
      for (let j = j0; j <= j1; j++)
        for (const q of this.H.get(i * 8192 + j) || []) {
          if (q.st || seen.has(q) || (q.e && (q.e.st || (q.e.ob && !this.OPT.obs)))) continue;
          seen.add(q);
          if (b.lo > q.y + q.h - 0.1 || b.hi < q.y || !this.touch(q, c.x - q.x, c.z - q.z, s, k, HU)) continue;
          const { p, x: bx, z: bz, o } = this.ct,
            K = q.k,
            vn = -(c.vx * bx + c.vz * bz),
            sp = Math.hypot(c.vx, c.vz),
            f = Math.sqrt(b.m);
          if (sp > 0.8 && (vn + (K.how == 'pole' || K.how == 'tree' ? sp * 0.25 : 0)) * f >= K.v) {
            const w = Math.min(0.8, K.w / b.m);
            b.v[0] *= 1 - w;
            b.v[2] *= 1 - w;
            if (o) b.w[1] += cl((bx * k - bz * s) * o * w * sp * 0.05, -1.5, 1.5);
            this.brk(q, { vx: c.vx, vz: c.vz }, sp, Math.max(vn, 0), { nx: -bx, nz: -bz, over: 0 });
          } else {
            b.shift(bx * Math.min(p, 0.6) * 0.8, bz * Math.min(p, 0.6) * 0.8);
            b.pin = 0.12;
            if (vn > 0) {
              b.touch(s * o - bx * r, -0.1, k * o - bz * r, bx, 0, bz, 0.12, 0.3, 0);
              if (vn > 2.5) {
                if (b.ev.length < 4) b.ev.push([c.x + s * o - bx * r, b.p[1], c.z + k * o - bz * r, vn, 1]);
                this.bend(q, vn * f, -bx, -bz, null);
              }
            }
          }
        }
    if (this.B.L.length) {
      const x = (c.x = b.p[0]),
        z = (c.z = b.p[2]),
        vx = (c.vx = b.v[0]),
        vz = (c.vz = b.v[2]);
      this.press(c, s, k, HU, b.g, dt, 1);
      if (c.x != x || c.z != z) b.shift(c.x - x, c.z - z);
      b.v[0] = vx + (c.vx - vx) / b.m;
      b.v[2] = vz + (c.vz - vz) / b.m;
    }
  }
  // цена удара для соперника: доля скорости и здоровье, как у игрока
  toll(o, K, sp) {
    if (o.isNet) return;
    o.v *= 1 - K.w * 0.7;
    this.hk.nick(o, sp, K.d);
  }
  // соперника вытолкнули в ограду со скоростью v поперёк
  rival(c, v) {
    if (c.isNet) return;
    const f = c.f,
      sd = c.d > 0 ? 0 : 1,
      s = this.E.S[sd][f.i >> 1],
      g = c.d > 0 ? 1 : -1,
      nx = f.tz * g,
      nz = -f.tx * g;
    if (!s || v < 3 || this.floor(c) > s.y + s.h - 0.05) return;
    if (v > 5) this.strike(c, s, v, nx, nz);
  }
  // ---------- сбитое: столб, ствол, скамья, урна, конус. Твёрдое, сколько бы раз его ни ударили: тяжёлое держит удар,
  // лёгкое отлетает, через тонкое машина подпрыгивает. Уснувшее просыпается
  press(c, s, k, HU, cy, dt, me) {
    const L = this.B.L;
    for (let i = L.length - 1; i >= 0; i--) {
      const b = L[i];
      if (b.hg || b.hold || b.t < (b.big ? 0.35 : 0.22)) continue;
      const X = c.x - b.p.x,
        Z = c.z - b.p.z,
        R = b.R + 3.4;
      if (X * X + Z * Z > R * R) continue;
      // длинная ось тела: отрезок, который ищем кругами машины
      const own = b.cr == null,
        th = own ? b.th : b.cr,
        u = (own ? (b.ax0 ? _u.set(1, 0, 0) : _u.set(0, 1, 0)) : _u.set(b.ax == 0 ? 1 : 0, b.ax == 1 ? 1 : 0, b.ax == 2 ? 1 : 0)).applyQuaternion(b.q),
        h0 = own ? b.lo ?? -b.len / 2 : b.c0,
        h1 = own ? b.hi ?? b.len / 2 : b.c1,
        ax = u.x,
        az = u.z,
        ll = ax * ax + az * az;
      let bp = 0,
        bx = 0,
        bz = 0,
        bt = 0,
        bo = 0;
      for (const [sd, o, r] of HU) {
        const dx = X + s * o + k * sd,
          dz = Z + k * o - s * sd,
          t = ll > 1e-6 ? cl((dx * ax + dz * az) / ll, h0, h1) : 0,
          ex = dx - ax * t,
          ez = dz - az * t,
          l = Math.hypot(ex, ez) || 1e-3,
          p = r + th - l;
        if (p <= bp) continue;
        const y = b.p.y + u.y * t * b.sq;
        if (y - th > cy + 1.35 || y + th < cy + 0.02) continue;
        bp = p;
        bx = ex / l;
        bz = ez / l;
        bt = t;
        bo = o;
      }
      if (bp <= 0) continue;
      const top = b.p.y + u.y * bt * b.sq + th - cy,
        w = b.w,
        rx = ax * bt,
        rz = az * bt,
        rv = -((c.vx - (b.v.x + w.y * rz)) * bx + (c.vz - (b.v.z - w.y * rx)) * bz),
        sp = Math.hypot(c.vx, c.vz),
        m = b.m,
        im = 1 / m;
      if (top < 0.34 && th < 0.2) {
        // тонкое переезжаем: подбросило, а оно отъехало
        if (b.bt > this.t || sp < 3) continue;
        b.bt = this.t + 0.35;
        this.B.wake(b);
        this.B.kick(b, _v.set(rx, 0, rz), c.vx * (m < 0.05 ? 0.35 : 0.12), 0.6 + (m < 0.05 ? 1.2 * rnd() : 0), c.vz * (m < 0.05 ? 0.35 : 0.12));
        if (me) c.hv += Math.min(1.1, 0.25 + sp * 0.018) * Math.min(1, m * 9);
        else if (!c.isNet) c.v *= 1 - Math.min(0.01, m * 0.1);
        this.ev.push({ t: 'roll', b, q: b.src, c, sp, vn: 2, x: c.x, y: cy + 0.1, z: c.z });
        continue;
      }
      const // конец лежачего легче сдвинуть, чем середину
        K = 1 + im * (1 + (rx * bz - rz * bx) ** 2 * b.I[b.ax == 1 && !b.ax0 ? 0 : 1]),
        J = (Math.max(0, rv) * (rv > 3 ? 1.15 : 1)) / K;
      if (b.z && rv < 0.25 && bp < 0.02) continue; // просто стоит рядом
      this.B.wake(b);
      const q = 1 / (1 + m);
      b.p.x -= bx * bp * q * 0.8;
      b.p.z -= bz * bp * q * 0.8;
      if (J > 0) {
        // лёгкое взлетает и уходит вбок, тяжёлое только сдвигается
        const f = m < 0.2 && rv > 4 ? (1 - m * 5) * rv : 0,
          g = f * (rnd() - 0.5) * 0.34;
        this.B.kick(b, _v.set(rx, f ? -0.06 : 0, rz), -bx * J * im - bz * g, (me ? 0.05 * J : 0.3) + Math.min(5, f * (0.08 + 0.12 * rnd())), -bz * J * im + bx * g);
        if (f) b.w.clampLength(0, 16);
      }
      if (me) {
        c.x += bx * bp * (1 - q) * 0.8;
        c.z += bz * bp * (1 - q) * 0.8;
        c.vx += bx * J;
        c.vz += bz * J;
        if (bo) c.r += cl((bx * k - bz * s) * bo * J * 0.04, -0.3, 0.3);
      } else if (!c.isNet && !(b.toll > this.t)) {
        b.toll = this.t + 0.6;
        this.toll(c, { w: Math.min(0.4, m * 0.25), d: Math.min(0.6 + Math.min(1.6, m), m * 8) }, sp);
      }
      if (rv > 3 && !(b.bt > this.t)) {
        b.bt = this.t + 0.3;
        this.ev.push({ t: 'push', b, q: b.src, c, sp, vn: rv, x: c.x - bx * 1.2, y: cy + 0.5, z: c.z - bz * 1.2 });
      }
    }
  }
  // ---------- сломалось
  // чем рисовать падающее и где у него вес
  body(q, over) {
    const k = q.k;
    if (q.t) {
      const t = q.t,
        D = q.D || [0.12, t.k == 6 ? 2.2 : 1.7, 0.8, 1],
        [r, H, Rc, yc] = D,
        f = over ? cl(1 - over / (H * t.s), 0.35, 1) : 1,
        M = new T.Matrix4().compose(_v.set(t.x, t.y + over, t.z), _q.setFromAxisAngle(_u.set(0, 1, 0), t.r), _s.set(t.s * f, t.s * f, t.s * f)),
        R = Rc * 0.62,
        P = [[r, 0, 0], [-r, 0, r], [-r, 0, -r], [0, H * 0.97, 0]];
      for (let i = 0; i < 6; i++) P.push([Math.cos(i * 1.047) * R, yc, Math.sin(i * 1.047) * R]);
      for (let i = 0; i < 3; i++) P.push([Math.cos(i * 2.09) * R * 0.6, yc + (H - yc) * 0.6, Math.sin(i * 2.09) * R * 0.6]);
      return { M, a: 1.1, b: 1.1, h: H, com: 0.4, pts: P, refs: this.W.treeRefs?.(t), len: H * t.s * f, lo: -H * t.s * f * 0.4, hi: (yc - H * 0.4) * t.s * f, th: r * t.s * f, m: k.m, keep: 1, re: 0.12, mu: 0.8, sq0: 0.6 };
    }
    const refs = q.g ? q.g.refs : q.ref ? [q.ref, ...(q.ref.more || [])] : null;
    if (q.g) return { M: q.g.m, a: q.g.a, b: 0.18, h: q.h, com: 0.62, refs, ax0: 1, len: q.g.a * 2, th: 0.18, m: k.m, keep: 1, re: 0.15, mu: 0.6 };
    let M = q.m,
      f = 1;
    if (over && k.how == 'pole') {
      // сбило верх: он укорочен на оставшийся низ
      f = cl(1 - over / q.h, 0.25, 1);
      M = new T.Matrix4().copy(M).scale(_s.set(1, f, 1));
      M.elements[13] += over;
    }
    return { M, y0: q.y0, a: q.a, b: q.b, h: q.h, com: k.how == 'pole' ? 0.52 : 0.45, pts: k.pt ? [[-q.a, 0, -q.b], [q.a, 0, q.b], [q.a, 0, -q.b], [-q.a, 0, q.b], ...k.pt] : null, refs, cx: k.cx, len: k.how == 'pole' ? q.h * f : undefined, m: k.m, re: k.re ?? 0.28 };
  }
  // c: кто сломал (vx, vz), sp: его скорость, vn: поперёк, o: направление, высота удара
  brk(q, c, sp, vn, o) {
    if (q.st) return;
    const K = q.k,
      B = this.B,
      bang = o.bang || 0;
    if (q.sw) this.still(q.sw);
    q.st = 1;
    if (!this.moved.includes(q)) this.moved.push(q);
    this.n++;
    const ev = { t: 'brk', q, c, sp, vn, x: q.x, y: q.y, z: q.z, nx: o.nx, nz: o.nz, over: o.over || 0, bang };
    this.ev.push(ev);
    if (c?.me) this.out.push([q.x, q.z, c.vx, c.vz]);
    const vx = c ? c.vx : 0,
      vz = c ? c.vz : 0,
      kk = K.w > 0.2 ? 0.45 : 0.55 + rnd() * 0.35;
    q.cb?.(1);
    if (q.off) for (const [m, j] of q.off) (m.setMatrixAt(j, _m.makeScale(0, 0, 0)), (m.instanceMatrix.needsUpdate = true));
    // предметы улицы рисует play.js, ему нужно только место
    if (q.e) {
      const e = q.e;
      e.st = 1;
      this.hk.props(e);
      const b = B.add({ M: e.m, a: q.a, b: q.b, h: q.h, com: 0.45, m: K.m, re: K.re ?? 0.3, src: q, put: M => ((e.x = M.elements[12]), (e.y = M.elements[13]), (e.z = M.elements[14]), e.m.copy(M)) });
      this.fling(b, vx * kk, vz * kk, sp, 14, o);
      e.vx = b.v.x;
      e.vz = b.v.z;
      return b;
    }
    if (q.t) return this.timber(q, c, sp, vn, o);
    if (q.g) {
      for (const p of q.g.L) p.st = 1;
      if (!this.moved.includes(q.g.L[0])) this.moved.push(q.g.L[0]);
    }
    const b = B.add({ ...this.body(q, o.over), src: q, big: K.big || K.how == 'pole', nw: !!q.g, mu: K.mt == 'rub' ? 0.5 : 0.55, hit: (b, v) => this.thud(b, v) });
    if (K.how != 'pole') {
      this.fling(b, vx * kk, vz * kk, sp, K.w > 0.2 ? 4 : 13, o);
      if (K.w > 0.2) b.v.y *= 0.5;
      return b;
    }
    // столб: обломок остаётся, сам падает. На большой скорости его выбивает из-под низа
    const l = Math.hypot(vx, vz) || 1;
    let dx = bang ? o.nx : vx / l,
      dz = bang ? o.nz : vz / l;
    if (K.st && !q.g) B.pipe.put(_m.makeScale(K.st, Math.max(0.25, o.over || 0.3), K.st).setPosition(q.x, q.y, q.z));
    if (q.g) {
      // рама над дорогой падает целиком вперёд
      const e = q.g.m.elements,
        g = Math.sign(vx * e[8] + vz * e[10]) || 1;
      dx = e[8] * g;
      dz = e[10] * g;
    }
    if (sp > 25 && !q.g && !bang) {
      const J = 0.34 * kk;
      B.kick(b, _v.set(0, -b.len * 0.42, 0), vx * J, 1.6 + rnd() * 1.4, vz * J);
      b.w.clampLength(0, 2.7);
      b.w.y += (rnd() - 0.5) * 1.6;
    } else b.hg = { b: new T.Vector3(q.g ? q.g.m.elements[12] : q.x, q.y + (q.g ? 0 : o.over || 0), q.g ? q.g.m.elements[14] : q.z), ax: new T.Vector3(dz, 0, -dx).normalize(), a: 0.04, wa: 0.5 + sp * 0.035, H: q.h, end: q.g ? 1.5 : 1.15 };
    return b;
  }
  fling(b, vx, vz, sp, sw, o) {
    if (o.bang) {
      const f = o.bang / (1 + b.m * 2.5);
      b.v.set(o.nx * f, f * (0.45 + rnd() * 0.4), o.nz * f);
    } else {
      // мелочь отлетает вперёд и вбок, с той стороны, какой задели: перед носом она не едет
      const l = Math.hypot(vx, vz) || 1,
        e = o.nx * (vz / l) - o.nz * (vx / l),
        g = (Math.abs(e) > 0.08 ? Math.sign(e) : rnd() < 0.5 ? -1 : 1) * (1.5 + rnd() * 2.5 + sp * 0.07 * rnd());
      b.v.set(vx + (vz / l) * g, 1.3 + Math.min(5.5, sp * 0.09) * (0.4 + rnd() * 0.7), vz - (vx / l) * g);
    }
    b.w.set((rnd() - 0.5) * sw, (rnd() - 0.5) * sw * 0.6, (rnd() - 0.5) * sw);
  }
  // дерево: слом у пня, падает туда, куда ударили; высокий удар сносит верх
  timber(q, c, sp, vn, o) {
    const t = q.t,
      K = q.k,
      W = this.W;
    if (!q.D) return W.treeHide?.(t, 1), null; // куст: ветки и листья врассыпную, на месте остаётся пусто
    const over = o.over > 0.7 ? Math.min(o.over, q.h * 0.75) : 0,
      hs = over || 0.32 + rnd() * 0.25,
      r = q.D[0] * t.s,
      S = this.body(q, over); // размер берём, пока дерево ещё стоит
    W.treeHide?.(t, 1);
    this.B.stump.put(_m.makeRotationY(t.r).scale(_s.set(r * 1.04, hs, r * 1.04)).setPosition(t.x, t.y + 0.02, t.z), [0xffffff, 0xffffff, 0xf4e6d4, 0xf6f3ea, 0xffe2cc, 0xffe2cc][t.k]);
    if (!S.refs?.length) return null; // самая слабая картинка: настоящих стволов нет, остаётся пень
    const b = this.B.add({ ...S, src: q, big: 1, l: 11, rl: 1.6, hit: (b, v) => this.thud(b, v) }),
      l = Math.hypot(c?.vx || 0, c?.vz || 0);
    let dx = l > 1 && !o.bang ? c.vx / l : o.nx,
      dz = l > 1 && !o.bang ? c.vz / l : o.nz;
    // тяжёлое дерево не ложится поперёк дороги: его клонит от неё
    const e = this.edge(t.x, t.z, null);
    if (e && r > 0.15) {
      const p = dx * e.nx + dz * e.nz;
      if (p > -0.35) {
        dx -= e.nx * (p + 0.55);
        dz -= e.nz * (p + 0.55);
        const n = Math.hypot(dx, dz) || 1;
        dx /= n;
        dz /= n;
      }
    }
    b.hg = {
      b: new T.Vector3(t.x, t.y + hs, t.z),
      ax: new T.Vector3(dz, 0, -dx),
      a: 0.05,
      wa: 0.28 + Math.min(1.5, (sp * 0.032) / (0.5 + K.m)) + (o.bang ? 0.5 : 0),
      H: q.h * 0.8,
      end: 1.02,
      dr: 0.5,
    };
    return b;
  }
  // упало на землю: звук и пыль
  thud(b, v) {
    if (b.tt > this.t) return;
    b.tt = this.t + (b.src?.t ? 0.5 : 0.22);
    this.ev.push({ t: 'land', b, q: b.src, vn: v, x: b.p.x, y: b.p.y - b.th, z: b.p.z });
  }
  // ---------- волна, мина, взрыв: k сила, R радиус
  blast(x, y, z, R, k = 1, c = null) {
    const L = [],
      put = (q, d, dx, dz, o = 1) => {
        const f = k * 34 * (1 - d / R) * o,
          K = q.k;
        L.push([q, f, dx / d, dz / d, d, K.v > 1e8 || f < Math.max(q.t ? 9 : 4, K.v * (q.t ? 1.15 : 1)) ? 0 : 1]);
      },
      i0 = Math.floor((x - R) / C),
      i1 = Math.floor((x + R) / C),
      j0 = Math.floor((z - R) / C),
      j1 = Math.floor((z + R) / C),
      seen = new Set();
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++)
        for (const q of this.H.get(i * 8192 + j) || []) {
          if (q.st || seen.has(q) || (q.e && (q.e.st || (q.e.ob && !this.OPT.obs))) || Math.abs(q.y - y) > 6) continue;
          seen.add(q);
          const dx = q.x - x,
            dz = q.z - z,
            d = Math.hypot(dx, dz) || 1;
          if (d < R) put(q, d, dx, dz);
        }
    const e = this.E && this.edge(x, z);
    if (e && e.cut > 0) {
      const n = Math.ceil(R / this.T.ds / 2),
        i = e.i >> 1,
        N = (this.T.N + 1) >> 1;
      for (let sd = 0; sd < 2; sd++)
        for (let p = -n; p <= n; p++) {
          const s = this.E.S[sd][(i + p + N) % N],
            d = s ? Math.hypot(s.x - x, s.z - z) : 1e9;
          if (d < R) this.shove(s, k * 26 * (1 - d / R), s.ox, s.oz, null);
        }
    }
    L.sort((a, b) => a[4] - b[4]);
    let n = 0,
      sh = 0;
    for (const [q, f, dx, dz, , go] of L) {
      if (go && n < 11) {
        n++;
        this.brk(q, c?.me ? { me: 1, vx: 0, vz: 0 } : null, f * 0.6, f * 0.5, { nx: dx, nz: dz, over: 0, bang: Math.min(16, f * 0.62) });
      } else if (!go && f > 4 && sh < 5 && (q.k.how == 'tree' || q.k.how == 'pole')) {
        sh++;
        this.shake(q, dx, dz, Math.min(0.9, f / 26));
        if (q.t) this.ev.push({ t: 'crown', q, sp: f, x: q.x, y: q.y + q.h * 0.55, z: q.z });
      }
    }
    for (const b of this.B.L) {
      const dx = b.p.x - x,
        dz = b.p.z - z,
        d = Math.hypot(dx, dz) || 1;
      if (d > R || b.hg || b.hold || (b.z && !b.big && !b.vw)) continue;
      const f = (k * 12 * (1 - d / R)) / (1 + b.m * 2);
      if (f < 0.6) continue;
      this.B.wake(b, 1);
      if (b.z) continue;
      this.B.kick(b, _v.set((rnd() - 0.5) * b.R, -0.2, (rnd() - 0.5) * b.R), (dx / d) * f, f * 0.55, (dz / d) * f);
    }
    return n;
  }
  // способность пролетела через точку: комета, луч, дракон, ракета. f сила удара, r радиус
  poke(x, y, z, r, dx, dz, f, c) {
    const seen = this._s || (this._s = new Set());
    seen.clear();
    for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++)
      for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++)
        for (const q of this.H.get(i * 8192 + j) || []) {
          if (q.st || seen.has(q) || q.k.v > f || (q.e && (q.e.st || (q.e.ob && !this.OPT.obs))) || y > q.y + q.h || y < q.y - 1.5) continue;
          seen.add(q);
          if (Math.hypot(q.x - x, q.z - z) > r + Math.max(q.a, q.b)) continue;
          this.brk(q, c?.me ? { me: 1, vx: 0, vz: 0 } : null, f, f * 0.6, { nx: dx, nz: dz, over: 0, bang: Math.min(13, f * 0.6) });
          return q;
        }
    return null;
  }
  // воронка тянет всё, что лежит
  pull(x, y, z, R, dt) {
    for (const b of this.B.L) {
      const dx = x - b.p.x,
        dz = z - b.p.z,
        d = Math.hypot(dx, dz) || 1;
      if (d > R || b.hg || b.hold || b.m > 1) continue;
      this.B.wake(b, 1);
      if (b.z) continue;
      const f = ((26 + 30 * (1 - d / R)) * dt) / (1 + b.m * 2);
      b.v.x += (dx / d) * f + (dz / d) * f * 0.4;
      b.v.z += (dz / d) * f - (dx / d) * f * 0.4;
      b.v.y += (9.8 + (y + 2 - b.p.y) * 3) * dt;
      b.w.y += dt * 4;
    }
  }
  // друг в комнате что-то сломал: ломаем то же самое у себя
  far(L) {
    for (const [x, z, vx, vz] of L) {
      let q = null,
        bd = 1.2;
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (const p of this.H.get((Math.floor(x / C) + i) * 8192 + Math.floor(z / C) + j) || []) {
            const d = Math.hypot(p.x - x, p.z - z);
            if (!p.st && d < bd) ((bd = d), (q = p));
          }
      if (!q || q.k.v > 1e8) continue;
      const l = Math.hypot(vx, vz),
        e = this.edge(q.x, q.z);
      this.brk(q, { vx, vz }, l, 6, { nx: l > 1 ? vx / l : -(e?.nx || 0), nz: l > 1 ? vz / l : -(e?.nz || 0), over: 0, bang: l > 1 ? 0 : 7 });
    }
  }
  // разбитая машина ударилась о край в точке x z со скоростью v
  wreck(x, z, vx, vz, v) {
    const e = this.E && this.edge(x, z),
      s = e && (e.cut < e.a - e.w ? this.cutAt(x, z) : this.sx(e));
    if (s && v > 5) this.strike({ x, z, vx, vz }, s, v, s.ox, s.oz);
  }
  // разбитые машины и сбитый поток тоже валят то, во что влетели
  junk(L) {
    for (const o of L) {
      const b = o.wr && o.wr.v ? o.wr : null, // сбитый поток считает civ()
        vx = b ? b.v[0] : 0,
        vz = b ? b.v[2] : 0,
        sp = Math.hypot(vx, vz);
      if (sp < 6 || o.hid || o.out) continue;
      const g = this.gnd(o.x, o.z);
      this.poke(o.x, b ? Math.max(g, b.p[1] - 0.6) : g + 0.3, o.z, 1.1, vx / sp, vz / sp, sp * 0.7, null);
    }
  }
  // ---------- раз в кадр
  update(dt, P) {
    this.t += dt;
    for (let i = this.sway.length - 1; i >= 0; i--) this.wave(this.sway[i], dt);
    for (let i = this.slide.length - 1; i >= 0; i--) this.creep(this.slide[i], dt, i);
    this.B.update(Math.min(dt, 0.05), P.x, P.z);
  }
  // стоящее качается: пружина у основания
  wave(e, dt) {
    const n = Math.max(1, Math.ceil(dt * 120)),
      h = dt / n,
      K = e.q.t ? 42 : 95,
      D = e.q.t ? 2.1 : 3.4;
    for (let i = 0; i < n; i++) {
      e.vx += (-(e.x - e.lx) * K - e.vx * D) * h;
      e.vz += (-(e.z - e.lz) * K - e.vz * D) * h;
      e.x += e.vx * h;
      e.z += e.vz * h;
    }
    e.t += dt;
    const b = e.b,
      a = Math.hypot(e.x, e.z);
    if (a > 1e-5) _q.setFromAxisAngle(_u.set(e.z / a, 0, -e.x / a), Math.min(a, 0.5));
    else _q.identity();
    b.q.copy(_q).multiply(e.r);
    b.p.copy(e.p).sub(_v.set(e.q.x, e.q.y, e.q.z)).applyQuaternion(_q).add(_v);
    if ((e.t > 0.6 && Math.hypot(e.vx, e.vz) + Math.hypot(e.x - e.lx, e.z - e.lz) * 4 < 0.02) || e.t > 5) this.still(e);
  }
  // перестало качаться: вернуть в общую сетку, столб так и останется кривым
  still(e) {
    const q = e.q,
      i = this.sway.indexOf(e);
    if (i >= 0) this.sway.splice(i, 1);
    q.sw = null;
    q.lx = e.lx;
    q.lz = e.lz;
    this.B.drop(e.b);
    if (q.t) return this.W.treeHide?.(q.t, 0);
    const a = Math.hypot(e.lx, e.lz);
    _m.copy(q.m);
    if (a > 1e-4) {
      const R = new T.Matrix4().makeRotationAxis(_u.set(e.lz / a, 0, -e.lx / a), a);
      _m.setPosition(0, 0, 0).premultiply(R).setPosition(q.x, q.m.elements[13], q.z);
      if (!this.moved.includes(q)) this.moved.push(q);
    }
    for (const [o, j] of [q.ref, ...(q.ref?.more || []), ...(q.off || [])].filter(Boolean))
      if (o.isInstancedMesh) (o.setMatrixAt(j, _m), (o.instanceMatrix.needsUpdate = true));
      else o.visible = true;
  }
  // блок ползёт, секция ограды сдвигается и кренится наружу. Для машины край стоит там же, где видно
  creep(s, dt, i) {
    const e = s.sl,
      K = s.k,
      sec = s.ox != null;
    e.v -= (sec ? 11 : 7) * dt;
    if (s.lt) s.ln = Math.min(s.lt, (s.ln || 0) + dt * 2.6);
    if (e.v > 0 && s.of < K.mv) {
      const d = Math.min(e.v * dt, K.mv - s.of);
      s.of += d;
      s.px += e.dx * d;
      s.pz += e.dz * d;
      s.ry = (s.ry || 0) + e.w * d;
      if (!sec) ((s.x += e.dx * d), (s.z += e.dz * d));
    } else if (!s.lt || s.ln >= s.lt - 1e-3) {
      s.sl = null;
      this.slide.splice(i, 1);
    }
    _m.makeRotationY(s.ry || 0).multiply(_n.copy(s.m).setPosition(0, 0, 0));
    if (s.ln) _m.multiply(_n.makeRotationZ(-s.ln));
    _m.setPosition(s.m.elements[12] + s.px, s.m.elements[13], s.m.elements[14] + s.pz);
    for (const [o, j] of s.ref ? [s.ref, ...(s.ref.more || [])] : []) if (o.isInstancedMesh) (o.setMatrixAt(j, _m), (o.instanceMatrix.needsUpdate = true));
  }
  draw(cam) {
    this.B.draw(cam);
  }
  // новый заезд: всё стоит на местах
  reset() {
    for (const e of [...this.sway]) this.still(e);
    this.ev.length = this.out.length = this.slide.length = this.n = 0;
    this.B.clear();
    const put = ([o, j, , Mi], m) => {
      if (o.isInstancedMesh) {
        if (j < 0) return;
        o.setMatrixAt(j, Mi || m);
        o.instanceMatrix.needsUpdate = true;
      } else o.visible = true;
    };
    for (const q of this.moved) {
      if (q.st) q.cb?.(0);
      q.st = 0;
      q.lx = q.lz = q.of = q.px = q.pz = q.ry = q.ln = q.lt = 0;
      q.sl = null;
      if (q.t) this.W.treeHide?.(q.t, 0);
      if (q.m && q.ox == null) ((q.x = q.m.elements[12]), (q.z = q.m.elements[14]));
      if (q.g) {
        for (const r of q.g.refs) put(r, q.g.m);
        for (const p of q.g.L) p.st = 0;
      }
      if (q.ref) for (const r of [q.ref, ...(q.ref.more || [])]) put(r, q.m);
      if (q.off) for (const r of q.off) put(r, q.m);
    }
    this.moved.length = 0;
  }
}
