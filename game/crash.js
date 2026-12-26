// Что слышно и видно, когда что-то ломается: дерево трещит и сыплет щепки, железо звенит и искрит, бетон крошится, листья летят.
// Сюда приходят события из solid.js: brk сломалось, land упало, bend удержало удар, shove блок поехал, push толкнули лежачее, roll переехали, crown задели крону
import { TREE } from './solid.js';
const rn = (a, b) => a + Math.random() * (b - a),
  pick = L => L[(Math.random() * L.length) | 0],
  cl = (x, a, b) => (x < a ? a : x > b ? b : x);
const CHIP = [0xb98f58, 0xd2ae78, 0x8a6538, 0x6b4c2c],
  LEAF = [
    [0x5a7a30, 0x6f8c3a, 0x476428],
    [0x5a7a30, 0x6f8c3a, 0x476428],
    [0x547a2c, 0x7a9440, 0x3f5f26],
    [0xc9a42e, 0xb58a24, 0x9aa03a],
    [0x2f4f2a, 0x3d5f30, 0x4a6a34],
    [0x2f4f2a, 0x3d5f30, 0x4a6a34],
  ],
  HEDGE = [0x3f5a24, 0x567030, 0x2f4720],
  DUST = { conc: [0.5, 0.49, 0.46], brick: [0.44, 0.31, 0.25], wood: [0.42, 0.35, 0.25], leaf: [0.3, 0.32, 0.2], iron: [0.42, 0.4, 0.38], sheet: [0.42, 0.4, 0.38], rub: [0.3, 0.29, 0.28] };
// у карты свои породы: ствол для удара и цвет листьев
export const treeKinds = L => {
  TREE.length = LEAF.length = 0;
  for (const m of L) {
    if (TREE.length < 6) TREE.push(m.D);
    LEAF.push(m.C);
  }
};
export class Crash {
  constructor(hk) {
    this.hk = hk;
    this.L = [];
    this.m = 0;
  }
  later(t, f) {
    if (this.L.length < 24) this.L.push([t, f]);
  }
  reset() {
    this.L.length = 0;
  }
  update(dt) {
    this.m = 0;
    for (let i = this.L.length - 1; i >= 0; i--) if ((this.L[i][0] -= dt) <= 0) this.L.splice(i, 1)[0][1]();
  }
  on(e) {
    const hk = this.hk,
      P = hk.P,
      me = e.c === P,
      D = hk.far(e.x, e.z);
    if (e.t == 'brk') this.brk(e, me, D);
    else if (D < 130) this[e.t]?.(e, me, D);
  }
  // сколько рисовать на таком расстоянии
  n(k, D) {
    return Math.round(k * (D < 45 ? 1 : D < 80 ? 0.5 : 0.25) * (this.hk.lo ? 0.5 : 1));
  }
  leaves(x, y, z, r, n, vx, vz, L) {
    for (let i = 0; i < n; i++) this.hk.leaf(x + rn(-r, r), y + rn(-r, r) * 0.6, z + rn(-r, r), vx * rn(0.05, 0.35) + rn(-2, 2), rn(-0.5, 2.5), vz * rn(0.05, 0.35) + rn(-2, 2), pick(L));
  }
  dust(x, y, z, mt, n, sz, sp = 2) {
    for (let i = 0; i < n; i++) this.hk.puff(x + rn(-0.7, 0.7), y + rn(0.1, 0.5), z + rn(-0.7, 0.7), rn(-sp, sp), rn(-sp, sp), sz * rn(0.7, 1.3), 0.26, DUST[mt] || DUST.conc, rn(0.8, 1.5));
  }
  play(name, v, e, o = {}) {
    this.hk.snd.play(name, cl(v, 0, 1), { ...this.hk.snd.near(e), ...o });
  }
  brk(e, me, D) {
    const hk = this.hk,
      { q, sp, vn, c } = e,
      K = q.k,
      x = q.x,
      y = q.y,
      z = q.z,
      vx = c ? c.vx : 0,
      vz = c ? c.vz : 0,
      f = cl(0.35 + sp * 0.012 + (e.bang || 0) * 0.02, 0, 1),
      tree = q.t && q.D,
      hy = y + (e.over || 0);
    if (q.e) hk.street(['prop', q.e, sp, me]);
    // вырвало секцию: соседние концы отогнуты наружу
    if (q.i != null && /iron|sheet/.test(K.mt)) hk.warp(x, z, e.nx, e.nz, 0.75, 0.5, 2.9);
    if (e.bang && ++this.m > 5) return; // от одного взрыва валится многое сразу, слышно и видно хватает пяти
    if (D < 140) {
      if (tree) {
        // дерево: треск ствола, щепки из слома, листья из всей кроны
        const L = LEAF[q.t.k] || LEAF[0],
          r = q.D[2] * q.t.s;
        this.play('f_timber', 0.55 + f * 0.45, e, { n: 2, r: cl(1.35 - q.a * 1.3, 0.7, 1.3) });
        this.play('f_wood', f, e, { n: 3, r: 0.8 });
        for (let i = this.n(16, D); i > 0; i--) hk.bit('wood', x + rn(-0.3, 0.3), hy + rn(0.2, 0.9), z + rn(-0.3, 0.3), vx * rn(0.1, 0.5) + rn(-3, 3), rn(1, 5), vz * rn(0.1, 0.5) + rn(-3, 3), rn(0.12, 0.42), pick(CHIP), rn(4, 7), y);
        this.leaves(x, y + q.D[3] * q.t.s, z, r * 0.6, this.n(26, D), vx, vz, L);
        this.dust(x, hy, z, 'wood', this.n(5, D), 0.7);
      } else if (K.mt == 'leaf') {
        this.play('f_hedge', f, e, { n: 2, r: 0.95 });
        for (let i = this.n(q.t ? 14 : 34, D); i > 0; i--) hk.leaf(x + rn(-1, 1), y + rn(0.2, 1), z + rn(-1, 1), vx * rn(0.1, 0.6) + rn(-2, 2), rn(1, 4.5), vz * rn(0.1, 0.6) + rn(-2, 2), pick(HEDGE));
        if (!q.t) for (let i = this.n(8, D); i > 0; i--) hk.bit('wood', x + rn(-1, 1), y + rn(0.2, 0.8), z + rn(-1, 1), vx * rn(0.2, 0.6), rn(1, 4), vz * rn(0.2, 0.6), rn(0.1, 0.25), 0x5a4a2c, 3, y);
      } else if (!q.e) {
        if (K.s != null) hk.snd.prop(K.s, sp, { x, y, z });
        const wall = q.i != null;
        if (K.mt == 'iron') {
          this.play('f_metal', wall || K.how == 'pole' ? f : f * 0.4, e, { n: 3, r: K.how == 'pole' ? 0.85 : 1 });
          if (K.how == 'pole' || wall) this.play('railH', f * 0.7, e, { n: 3, r: 0.8 });
          hk.sparks(x, hy + 0.5, z, vx * 0.6, vz * 0.6, this.n(K.w > 0.08 ? 36 : 14, D), 5 + sp * 0.08);
        } else if (K.mt == 'sheet') {
          this.play('f_sheet', f, e, { n: 3 });
          hk.sparks(x, y + 0.7, z, vx * 0.6, vz * 0.6, this.n(18, D), 5);
          this.dust(x, y, z, 'conc', this.n(4, D), 0.7);
        } else if (K.mt == 'brick' || K.mt == 'conc') {
          this.play('f_conc', f, e, { n: 3, r: 0.9 });
          this.play('conc', f * 0.8, e, { n: 3 });
          for (let i = this.n(K.mt == 'brick' ? 22 : 10, D); i > 0; i--) hk.bit('chip', x + rn(-1, 1), y + rn(0.2, 1.8), z + rn(-1, 1), vx * rn(0.1, 0.6) + rn(-3, 3), rn(1, 5), vz * rn(0.1, 0.6) + rn(-3, 3), rn(0.05, 0.16), pick([K.c, 0x9c8f80]), rn(3, 6), y);
          this.dust(x, y, z, K.mt, this.n(K.mt == 'brick' ? 14 : 5, D), 1.1, 3.4);
        } else if (K.mt == 'wood') {
          this.play('f_wood', f, e, { n: 3 });
          for (let i = this.n(12, D); i > 0; i--) hk.bit('wood', x + rn(-1, 1), y + rn(0.3, 1.2), z + rn(-1, 1), vx * rn(0.2, 0.6) + rn(-2, 2), rn(1, 4), vz * rn(0.2, 0.6) + rn(-2, 2), rn(0.1, 0.3), pick(CHIP), 4, y);
        } else if (K.mt == 'rub') this.play('f_drop', f * 0.5, e, { n: 3, r: 1.7 });
        if (!wall && K.mt != 'rub') hk.debris(x, y + 0.5, z, vx * 0.7, vz * 0.7, this.n(K.w > 0.1 ? 14 : 6, D), K.c, y);
        if (K.gl) hk.glass(q, vx, vz);
      }
      // электричество: вспышка, потом ещё несколько искр у обломка
      if (K.el) {
        const zap = v => {
          hk.sparks(x, y + 0.4, z, 0, 0, this.n(14, D), 5);
          hk.glow(x, y + 0.7, z, 4 * v, [1.6 * v, 2.2 * v, 4.2 * v]);
          this.play('railH', 0.14 * v, e, { n: 3, r: 2.1 });
        };
        zap(1);
        for (const t of [0.22, 0.6, 1.15]) this.later(t + rn(0, 0.2), () => zap(rn(0.4, 0.9)));
      }
    }
    if (!me) return;
    if (!q.e) hk.got(q);
    if (K.w > 0.04 || tree) {
      const nx = q.x - hk.P.x,
        nz = q.z - hk.P.z,
        l = Math.hypot(nx, nz) || 1,
        ax = e.nx ?? nx / l,
        az = e.nz ?? nz / l,
        r = Math.min(l, 1.9);
      hk.dent(hk.P.x + (nx / l) * r, hk.yOf() + 0.5, hk.P.z + (nz / l) * r, -ax, -az, cl(sp * 0.0016 * K.d, 0.01, 0.09));
      hk.shake(0.1 + K.w * 1.5);
      hk.rumble(cl(0.4 + K.w * 2, 0, 1), 0.5, 130 + K.w * 300);
      hk.bang(Math.min(20, vn * 0.5 + 3 + K.w * 14), K);
    }
    hk.nick(sp, K.d);
  }
  // упало на землю
  land(e, me, D) {
    const { q, b, vn } = e,
      K = q?.k,
      v = cl(vn / 9, 0.12, 1),
      mt = K?.mt || 'conc';
    if (D > 100) return;
    if (q?.t && q.D) {
      this.play('f_drop', 0.35 + v * 0.55, e, { n: 3, r: 0.75 });
      this.play('f_hedge', 0.4 + v * 0.5, e, { n: 2, r: 0.8 });
      this.dust(e.x, e.y, e.z, 'wood', this.n(6 + 8 * v, D), 1.4, 3);
      this.leaves(e.x, e.y + 1, e.z, 3, this.n(18 * v, D), 0, 0, LEAF[q.t.k] || LEAF[0]);
      if (D < 30) this.hk.shake(0.25 * v);
      return;
    }
    const big = (K?.m || 0.05) > 0.08 || b.long;
    if (mt == 'iron') {
      this.play(big ? 'f_metal' : 'railH', (big ? 0.5 : 0.2) * v, e, { n: 3, r: big ? 0.8 : 1.3 });
      if (vn > 3) this.hk.sparks(e.x, e.y + 0.08, e.z, b.v.x * 0.5, b.v.z * 0.5, this.n(10 * v, D), 3);
    } else if (mt == 'sheet') this.play('f_sheet', 0.5 * v, e, { n: 3, r: 1.1 });
    else if (mt == 'wood') this.play('f_wood', 0.45 * v, e, { n: 3, r: 1.1 });
    else if (mt == 'leaf') this.play('f_hedge', 0.4 * v, e, { n: 2 });
    else if (mt == 'rub') this.play('f_drop', 0.25 * v, e, { n: 3, r: 1.8 });
    else this.play('f_conc', 0.4 * v, e, { n: 3, r: 1.1 });
    if (big && vn > 3) this.dust(e.x, e.y, e.z, mt, this.n(4, D), 0.7);
    if (K?.m > 0.5 && D < 30) this.hk.shake(0.3 * v);
  }
  // удержало удар
  bend(e, me, D) {
    const { q, vn } = e,
      f = cl(vn / 22, 0.15, 1);
    if (q.t) {
      this.play('f_wood', 0.3 + f * 0.6, e, { n: 3, r: 0.72 });
      const n = this.n(10 + 34 * f, D);
      if (q.D) this.leaves(q.x, q.y + q.D[3] * q.t.s * 0.8, q.z, q.D[2] * q.t.s * 0.6, n, 0, 0, LEAF[q.t.k] || LEAF[0]);
      for (let i = this.n(6 * f + 2, D); i > 0; i--) this.hk.bit('wood', e.x, e.y + rn(0, 0.5), e.z, rn(-3, 3), rn(1, 3), rn(-3, 3), rn(0.06, 0.16), pick(CHIP), 3, q.y);
    } else {
      this.play('f_metal', 0.25 + f * 0.6, e, { n: 3, r: 0.9 });
      this.hk.sparks(e.x, e.y, e.z, 0, 0, this.n(14 * f + 4, D), 4);
    }
  }
  // ограда удержала удар: звук и крошки из того, из чего она сделана. Урон машине посчитал сам удар о стену
  shove(e, me, D) {
    const hk = this.hk,
      K = e.q.k,
      mt = K.mt,
      f = cl(e.vn / 26, 0.12, 1),
      y = e.q.y,
      nx = e.nx || 0,
      nz = e.nz || 0,
      vx = (e.c?.vx || 0) * 0.35,
      vz = (e.c?.vz || 0) * 0.35;
    if (mt == 'leaf') {
      this.play('f_hedge', 0.35 + f * 0.6, e, { n: 2, r: 0.95 });
      for (let i = this.n(8 + 22 * f, D); i > 0; i--) hk.leaf(e.x + rn(-0.8, 0.8), y + rn(0.3, 1.1), e.z + rn(-0.8, 0.8), vx + nx * rn(0, 3) + rn(-1.5, 1.5), rn(1, 3.5), vz + nz * rn(0, 3) + rn(-1.5, 1.5), pick(HEDGE));
    } else if (mt == 'wood') {
      this.play('f_wood', 0.3 + f * 0.65, e, { n: 3, r: 0.85 });
      for (let i = this.n(3 + 10 * f, D); i > 0; i--) hk.bit('wood', e.x + rn(-0.8, 0.8), y + rn(0.3, 0.95), e.z + rn(-0.8, 0.8), vx + nx * rn(0, 3) + rn(-1, 1), rn(1, 3.5), vz + nz * rn(0, 3) + rn(-1, 1), rn(0.07, 0.24), pick(CHIP), 4, y);
    } else if (mt == 'iron' || mt == 'sheet') {
      this.play(mt == 'iron' ? 'f_metal' : 'f_sheet', 0.3 + f * 0.6, e, { n: 3, r: mt == 'iron' ? 0.9 : 1 });
      hk.sparks(e.x, y + 0.6, e.z, vx * 2, vz * 2, this.n(6 + 20 * f, D), 4 + f * 3);
    } else {
      this.play('f_conc', 0.3 + f * 0.65, e, { n: 3, r: 0.8 });
      this.dust(e.x, y, e.z, mt, this.n(2 + 6 * f, D), 0.8, 2.2);
      for (let i = this.n(3 + 9 * f, D); i > 0; i--) hk.bit('chip', e.x + rn(-0.7, 0.7), y + rn(0.2, 1), e.z + rn(-0.7, 0.7), vx + nx * rn(0, 3) + rn(-1.5, 1.5), rn(1, 4), vz + nz * rn(0, 3) + rn(-1.5, 1.5), rn(0.03, 0.1), K.c, 4, y);
    }
  }
  // сетка над бетоном зазвенела и погнулась
  net(e, me, D) {
    this.play('railH', 0.3 + cl(e.vn / 40, 0, 0.4), e, { n: 3, r: 1.35 });
    this.hk.sparks(e.x, e.y, e.z, 0, 0, this.n(10, D), 3);
  }
  push(e, me, D) {
    const K = e.q?.k,
      mt = K?.mt || 'iron',
      h = cl((e.b.m || 0.1) / 0.24, 0.08, 1), // лёгкое и звучит, и бьёт слабее
      v = cl(e.vn / 16, 0.15, 1) * (0.35 + 0.65 * h),
      vx = e.b.v.x * 0.6,
      vz = e.b.v.z * 0.6;
    if (K?.s != null && h < 0.5) this.hk.snd.prop(K.s, e.vn, e);
    else this.play(mt == 'wood' ? 'f_wood' : mt == 'iron' ? 'f_metal' : mt == 'sheet' ? 'f_sheet' : mt == 'leaf' ? 'f_hedge' : mt == 'rub' ? 'f_drop' : 'f_conc', v, e, { n: 3, r: mt == 'rub' ? 1.7 : 0.85 });
    if (mt == 'iron' || mt == 'sheet') this.hk.sparks(e.x, e.y, e.z, vx, vz, this.n(20 * v, D), 5);
    else if (mt == 'leaf') for (let i = this.n(10 * v, D); i > 0; i--) this.hk.leaf(e.x, e.y, e.z, vx + rn(-2, 2), rn(1, 4), vz + rn(-2, 2), pick(HEDGE));
    else if (mt != 'rub')
      for (let i = this.n(9 * v, D); i > 0; i--) this.hk.bit(mt == 'wood' ? 'wood' : 'chip', e.x, e.y, e.z, vx + rn(-3, 3), rn(1, 4), vz + rn(-3, 3), mt == 'wood' ? rn(0.08, 0.2) : rn(0.03, 0.1), mt == 'wood' ? pick(CHIP) : K.c, 3, e.y - 0.5);
    if (me) {
      this.hk.shake((0.15 + v * 0.35) * h);
      if (h > 0.15) this.hk.rumble(0.5 * h, 0.4 * h, 120);
      if (e.vn > 6 && h > 0.2) this.hk.nick(e.vn, 0.8 * h);
    }
  }
  roll(e, me) {
    if (e.b.m < 0.06) return this.play('f_drop', 0.3, e, { n: 3, r: 1.5 });
    this.play('f_joint', 0.6, e, { n: 3, r: 0.8 });
    this.play('railH', 0.25, e, { n: 3, r: 1.2 });
    if (me) {
      this.hk.shake(0.16);
      this.hk.rumble(0.3, 0.5, 90);
    }
  }
  crown(e, me, D) {
    const q = e.q,
      L = LEAF[q.t.k] || HEDGE;
    this.leaves(e.x, e.y, e.z, 1.6, this.n(16, D), e.c?.vx || 0, e.c?.vz || 0, L);
    if (me) {
      this.play('f_hedge', 0.6, e, { n: 2, r: 1.1 });
      this.hk.shake(0.08);
    }
  }
}
