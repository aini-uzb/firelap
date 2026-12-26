// Карта «Солёный горизонт»: ветряки, солнечная башня с зеркалами, выпарные пруды, соляные горы, технопарк. Вызывает hamlet.js
import * as T from 'three';
import { K } from './block.js';
import { U } from './gfx.js';
import { frame, rng } from './sim.js';
const { MAT, MET, PNT, GLS, LMP, NEO, CON, WIN, HOR, ROOF } = K,
  TAU = Math.PI * 2,
  WHT = 0xe6e8e6,
  TEAL = 0x27c4b8,
  POND = [0xc9707e, 0x5fa9a0, 0xd99a86, 0x3f8f94, 0xb8596c, 0x86b8a4];
export function plan(c) {
  const { trk, hAt, dAt, farD, clear, SEA, K: GK, R, Z, P, fr, spot, put, S, KW, KH, kx, kz } = c,
    L = trk.L,
    D = trk.land,
    o = { mill: [], pond: [], heap: [], helio: [], sun: null, lamps: [], conv: [], pole: [], trees: [] },
    end = z => z.s0 + z.len,
    hold = (x, z, r) => {
      S.push({ t: '-', x, z, y: hAt(x, z), ry: 0, a: r * 0.7, b: r * 0.7, r, deep: 1, o: {} });
      clear.push([x, z, r + 1]);
    },
    free = (x, z, r) => !S.some(e => Math.hypot(e.x - x, e.z - z) < e.r + r),
    dry = (x, z, r) => [0, 1, 2, 3, 4, 5].every(i => D.brine(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r) > 14);
  // ---------- соль всюду, кроме гряд за краем; к воде её рисует берег
  for (let b = 0; b < KH; b++)
    for (let a = 0; a < KW; a++) {
      const x = kx(a),
        z = kz(b),
        e = Math.max(Math.abs(x - D.mid[0]), Math.abs(z - D.mid[1])) / 2300;
      if (e < 1.02) GK[(b * KW + a) * 4 + 3] = 255;
    }
  // ---------- солнечная башня за первой дугой, вокруг кольца зеркал. Видна со старта правее дороги, а дорога уходит влево
  {
    const x = -190,
      z = 1990;
    o.sun = { x, z, y: hAt(x, z) };
    hold(x, z, 22);
    for (let r = 58, k = 0; r < 330; r += 17 + r * 0.03, k++) {
      const n = Math.floor((TAU * r) / 15);
      for (let i = 0; i < n; i++) {
        const a = ((i + (k % 2) * 0.5) / n) * TAU,
          X = x + Math.cos(a) * r,
          Q = z + Math.sin(a) * r;
        if (farD(X, Q) < 46 || !dry(X, Q, 5) || (Math.abs(Math.sin(a)) < 0.06 && Math.cos(a) < 0)) continue;
        o.helio.push([X, hAt(X, Q), Q, Math.atan2(x - X, z - Q)]);
      }
    }
    for (let r = 60; r < 330; r += 40) for (let i = 0; i < Math.ceil(r / 7); i++) clear.push([x + Math.cos((i / Math.ceil(r / 7)) * TAU) * r, z + Math.sin((i / Math.ceil(r / 7)) * TAU) * r, 24]);
  }
  // ---------- выпарные пруды справа от старта, между ними валы
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 9; j++) {
      const x = -300 - i * 118,
        z = -480 + j * 170;
      if ([-1, 0, 1].some(u => [-1, 0, 1].some(v => farD(x + u * 52, z + v * 78) < 60 || !dry(x + u * 52, z + v * 78, 4)))) continue;
      o.pond.push([x, z, 52, 78, POND[(i * 3 + j * 2 + ((i * j) % 3)) % POND.length]]);
      for (const v of [-52, 0, 52]) hold(x, z + v, 50);
    }
  // ---------- цепочка ветряков: вдоль старта, по внешней стороне дуги, у горизонта
  const mill = (x, z) => {
    if (farD(x, z) < 38 || !dry(x, z, 8) || !free(x, z, 7)) return;
    o.mill.push([x, hAt(x, z), z, (R() * 6) | 0]);
    hold(x, z, 5);
  };
  for (let z = -640; z < 1260; z += 210) mill(-150, z);
  for (let s = 1000; s < 3300; s += 230) {
    const p = spot(s, -1, 74);
    mill(p.x, p.z);
  }
  for (let i = 0; i < 16; i++) {
    const a = -0.5 + i * 0.24;
    mill(D.mid[0] + Math.cos(a) * 1950, D.mid[1] + Math.sin(a) * 1950);
  }
  // ---------- технопарк: лаборатории длинной стороной к дороге, купола и солнечные панели за ними
  const lab = (s, sd, off, h) => put('lab', spot(s, sd, off + h.d / 2), h.w / 2 + 1, h.d / 2 + 1, { m: 5, out: 4, gap: 6, h });
  if (Z.tech)
    for (const sd of [1, -1]) {
      for (let s = Z.tech.s0 + 50; s < end(Z.tech) - 30; ) {
        const h = { w: 30 + R() * 22, d: 15 + R() * 6, n: 2 + ((R() * 3) | 0), k: (R() * 3) | 0 };
        s += lab(s + h.w / 2, sd, 15 + R() * 5, h) ? h.w + 14 + R() * 12 : 11;
      }
      for (let s = Z.tech.s0 + 90; s < end(Z.tech) - 60; s += 64) if (R() < 0.7) put('dome', spot(s, sd, 62 + R() * 18), 11, 11, { m: 5, out: 3, gap: 5, h: { r: 9 + R() * 4 } });
    }
  // ---------- соляной завод: белые горы, транспортёры, склады
  if (Z.works) {
    for (const sd of [1, -1])
      for (let s = Z.works.s0 + 60, i = 0; s < end(Z.works) - 60; s += 78, i++) {
        const r = 15 + R() * 9,
          p = spot(s, sd, 20 + r + (i % 2) * 6);
        if (dAt(p.x, p.z) < r + 14 || !free(p.x, p.z, r) || !dry(p.x, p.z, r)) continue;
        o.heap.push([p.x, hAt(p.x, p.z), p.z, r, r * (0.52 + R() * 0.08), p.ry, i % 2]);
        hold(p.x, p.z, r + 2);
      }
  }
  // фонари у дороги
  for (let k = 0, st = D.lamp[0]; (k + 0.5) * st < L; k++) {
    const s = (k + 0.5) * st;
    if (s > 130 && s < L - 100) o.lamps.push([s, k % 2 ? -1 : 1]);
  }
  return o;
}
export function build({ B, k, PL, X, form, list, M4, hAt, add, trk, mat, solid }) {
  const { at, side, lod, rect } = k,
    G = rng(41);
  // ---------- ветряк: башня, гондола, винт крутится
  const H = 64,
    tower = form(b => {
      b.cyl(0, 0, -1, 0.5, 3.4, 3.2, 18, 0xb9b6ad, CON);
      b.cyl(0, 0, 0.5, H, 1.9, 1.05, 18, WHT, PNT, 0);
      b.cyl(0, 0, 8, 10.4, 1.9, 1.87, 18, TEAL, PNT, 0);
      b.box(-1.5, 1.5, H - 0.3, H + 2.9, -5.2, 2.6, WHT, PNT);
      b.box(-1.2, 1.2, H + 2.9, H + 3.2, -4.8, 1.4, 0xb9c0c4, PNT);
      b.box(-0.25, 0.25, H + 3.2, H + 3.8, -4, -3.5, 0xff2a1a, NEO);
      b.box(-0.6, 0.6, 0.5, 2.7, 1.82, 1.94, 0x5a6167, PNT);
    }),
    rotor = form(b => {
      b.box(-1, 1, -1, 1, -0.2, 1.7, WHT, PNT);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU,
          s = Math.sin(a),
          e = Math.cos(a),
          V = (u, v, z) => [u * e - v * s, u * s + v * e, z],
          q = (A, C, E, F) => b.quad(...A, ...C, ...E, ...F, WHT, PNT);
        for (const [v0, v1, w0, w1, t0, t1] of [
          [0.8, 7, 0.75, 1.45, 0.34, 0.26],
          [7, 29, 1.45, 0.34, 0.26, 0.05],
        ]) {
          const l0 = -0.45,
            z = 0.75,
            c0 = [V(l0, v0, z + t0), V(l0 + w0 * 1.6, v0, z - t0), V(l0, v0, z - t0)],
            c1 = [V(l0, v1, z + t1), V(l0 + w1 * 1.6, v1, z - t1), V(l0, v1, z - t1)];
          q(c0[0], c0[1], c1[1], c1[0]);
          q(c0[1], c0[2], c1[2], c1[1]);
          q(c0[2], c0[0], c1[0], c1[2]);
        }
      }
    }),
    // винты смотрят в одну сторону, на ветер
    RY = 0.6,
    MM = X.mill.map(q => M4(q[0], q[1], q[2], RY));
  list(tower, MM, null, 3200);
  for (const m of MM) solid.push({ k: 'col', m, a: 1.8, b: 1.8, h: 12 });
  const RT = new T.InstancedMesh(rotor, mat, Math.max(1, X.mill.length)),
    m0 = new T.Matrix4(),
    m1 = new T.Matrix4(),
    turn = t => {
      X.mill.forEach((q, i) => RT.setMatrixAt(i, m1.copy(MM[i]).multiply(m0.makeRotationZ(t * (0.95 + q[3] * 0.05) + q[3] * 1.7).setPosition(0, H + 1.3, 2.6))));
      RT.instanceMatrix.needsUpdate = true;
    };
  turn(0);
  RT.count = X.mill.length;
  RT.frustumCulled = false;
  add(RT, 1, 0);
  // ---------- солнечная башня: ствол из четырёх ног, приёмник светится
  list(form(b => {
    const h = 118;
    b.cyl(0, 0, -1, 3, 15, 14.5, 28, 0xb9b6ad, CON);
    b.cyl(0, 0, 3, 3.4, 14.7, 14.7, 28, TEAL, NEO, 0);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.5708 + 0.7854;
      b.bar(Math.cos(a) * 10, 2.6, Math.sin(a) * 10, Math.cos(a) * 3.4, h, Math.sin(a) * 3.4, 1.7, WHT, PNT);
    }
    for (let q = 20; q < h - 8; q += 19) {
      const r = 10 - (q / h) * 6.6 + 0.2;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.5708 + 0.7854;
        b.bar(Math.cos(a) * r, q, Math.sin(a) * r, Math.cos(a + 1.5708) * r, q, Math.sin(a + 1.5708) * r, 0.8, WHT, PNT);
      }
      b.cyl(0, 0, q - 0.3, q + 0.3, r * 0.62, r * 0.62, 16, 0xb9c0c4, MET);
    }
    b.cyl(0, 0, 3, h, 1.7, 1.7, 14, 0x9fb0b4, GLS, 0);
    b.cyl(0, 0, h, h + 2, 5.4, 6.2, 24, WHT, PNT);
    b.cyl(0, 0, h + 2, h + 14, 5, 5, 24, 0xffe2a8, LMP, 0);
    for (let i = 0; i < 12; i++) b.bar(Math.cos((i / 12) * TAU) * 5.2, h + 2, Math.sin((i / 12) * TAU) * 5.2, Math.cos((i / 12) * TAU) * 5.2, h + 14, Math.sin((i / 12) * TAU) * 5.2, 0.35, 0x5a6167, MET);
    b.cyl(0, 0, h + 14, h + 15.4, 6.2, 5.6, 24, WHT, PNT);
    b.cyl(0, 0, h + 15.4, h + 22, 0.4, 0.2, 8, 0xb9c0c4, MET);
    b.box(-0.4, 0.4, h + 22, h + 22.8, -0.4, 0.4, 0xff2a1a, NEO);
  }), [M4(X.sun.x, X.sun.y, X.sun.z, 0.4).scale(new T.Vector3(1.5, 1.5, 1.5))], null, 6000);
  // зеркало на стойке: наклон к башне
  list(
    form(b => {
      b.cyl(0, 0, -0.5, 2.9, 0.16, 0.13, 8, 0x8f979b, MET, 0);
      b.quad(-3.2, 1.5, 1.4, 3.2, 1.5, 1.4, 3.2, 4.8, -1.4, -3.2, 4.8, -1.4, 0x8fb4c8, GLS);
      b.quad(3.2, 1.42, 1.36, -3.2, 1.42, 1.36, -3.2, 4.72, -1.44, 3.2, 4.72, -1.44, 0x9aa1a4, PNT);
      b.bar(-3.2, 3.1, 0, 3.2, 3.1, 0, 0.14, 0x8f979b, MET);
    }),
    X.helio.map(q => M4(...q)),
    null,
    2200,
  );
  // ---------- пруды: цветной рассол в валах из соли
  for (const [x, z, a, b, c] of X.pond) {
    const y = Math.max(hAt(x - a, z - b), hAt(x + a, z - b), hAt(x - a, z + b), hAt(x + a, z + b), hAt(x, z));
    at(x, y, z, 0);
    B.quad(-a + 2, 0.32, b - 2, a - 2, 0.32, b - 2, a - 2, 0.32, -b + 2, -a + 2, 0.32, -b + 2, c, GLS);
    for (let i = 0; i < 4; i++) {
      const W = i % 2 ? b : a,
        q = i % 2 ? a : b;
      side(i);
      B.quad(-W - 1, -0.8, q + 2.2, W + 1, -0.8, q + 2.2, W - 1, 0.95, q - 0.6, -W + 1, 0.95, q - 0.6, 0xcfccc2, CON);
      B.quad(-W + 1, 0.95, q - 0.6, W - 1, 0.95, q - 0.6, W - 1.6, 0.95, q - 1.6, -W + 1.6, 0.95, q - 1.6, 0xd9d6cc, CON);
      B.quad(-W + 1.6, 0.95, q - 1.6, W - 1.6, 0.95, q - 1.6, W - 2.4, 0.2, q - 2.4, -W + 2.4, 0.2, q - 2.4, 0xdedbd2, CON);
    }
    side(0);
  }
  // ---------- гора соли: неровный конус, рядом наклонный транспортёр
  for (const [x, y, z, r, h, ry, cv] of X.heap) {
    at(x, y, z, ry);
    const n = 22,
      N = [
        [1, -0.5],
        [0.72, 0.27],
        [0.4, 0.62],
        [0.14, 0.93],
        [0, 1],
      ],
      J = N.map((_, j) => Array.from({ length: n }, () => (j && j < 4 ? 0.9 + G() * 0.2 : 1))),
      V = (j, i) => {
        const a = (i / n) * TAU,
          q = N[j][0] * r * J[j][i % n];
        return [Math.cos(a) * q, N[j][1] * h * (j == 3 ? J[j][i % n] * 0.97 + 0.02 : 1), Math.sin(a) * q];
      };
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) B.quad(...V(j, i + 1), ...V(j, i), ...V(j + 1, i), ...V(j + 1, i + 1), [0xd8d6d0, 0xdedcd6, 0xd2d1cc][(i + j) % 3], CON);
    if (cv) {
      const A = [-r - 7, 1.2, -4],
        E = [-1, h + 3.2, 0];
      B.bar(...A, ...E, 1.3, 0xd8a020, PNT);
      B.bar(A[0], A[1] + 0.9, A[2], E[0], E[1] + 0.9, E[2], 0.9, 0x3a3f43, MAT);
      for (const u of [0.35, 0.72]) {
        const p = A.map((v, i) => v + (E[i] - v) * u);
        for (const e of [-1.8, 1.8]) B.bar(p[0], p[1], p[2], p[0] - 0.6, u < 0.5 ? -0.4 : Math.max(-0.4, (1 - (Math.abs(p[0]) / r)) * h * 0.8), p[2] + e, 0.32, 0x9aa1a4, PNT);
      }
      B.box(A[0] - 2.4, A[0] + 1.6, -0.4, 2.2, A[2] - 1.8, A[2] + 1.8, 0xd8a020, PNT);
      B.box(E[0] - 0.9, E[0] + 0.9, E[1] - 0.6, E[1] + 1.6, -1, 1, 0x5a6167, PNT);
      B.box(E[0] - 0.25, E[0] + 0.25, E[1] + 1.6, E[1] + 1.9, -0.25, 0.25, 0xffc27a, LMP);
    }
  }
  // ---------- лаборатория: белые этажи с лентами окон, рёбра, бирюзовая нить под крышей
  for (const e of PL.S) {
    if (e.t == 'lab') {
      const { w, d, n, k: v } = e.o.h,
        a = w / 2,
        b = d / 2,
        FH = 3.9,
        top = 0.5 + n * FH;
      at(e.x, e.y, e.z, e.ry);
      B.box(-a - 0.5, a + 0.5, -e.deep, 0.5, -b - 0.5, b + 0.5, 0xb9b6ad, CON, 55);
      for (let i = 0; i < 4; i++) {
        const W = (i % 2 ? d : w) / 2,
          q = i % 2 ? a : b;
        side(i);
        for (let f = 0; f < n; f++) {
          const y = 0.5 + f * FH,
            lit = (f * 5 + i * 3 + v) % 4 == 0;
          rect(-W, W, y, y + 1, q, WHT, PNT);
          rect(-W + 0.4, W - 0.4, y + 1, y + 3.3, q - 0.18, lit ? 0xffe6bd : 0x7fa6b0, lit ? WIN : GLS);
          rect(-W, W, y + 3.3, y + FH, q, WHT, PNT);
          B.quad(-W, y + 1, q - 0.18, -W, y + 1, q, W, y + 1, q, W, y + 1, q - 0.18, WHT, PNT);
        }
        lod(1);
        for (let x = -W; x <= W + 0.01; x += (2 * W) / Math.max(2, Math.round((2 * W) / 3.2))) B.box(x - 0.09, x + 0.09, 0.5, top, q - 0.2, q + 0.45, v == 1 ? TEAL : 0xc9d0d0, PNT, 23);
        lod(0);
        B.box(-W - 0.5, W + 0.5, top, top + 0.7, q - 0.4, q + 0.6, WHT, PNT);
        B.box(-W - 0.5, W + 0.5, top - 0.12, top, q + 0.3, q + 0.5, TEAL, NEO, 9);
      }
      side(0);
      B.box(-a, a, top, top + 0.3, -b, b, 0x9aa1a4, ROOF, 4);
      for (let x = -a + 4; x < a - 3; x += 5.4) B.quad(x - 2.2, top + 0.6, b * 0.6, x + 2.2, top + 0.6, b * 0.6, x + 2.2, top + 2.1, -b * 0.5, x - 2.2, top + 2.1, -b * 0.5, 0x24405a, GLS);
      B.box(-3.4, 3.4, 3.5, 3.8, b, b + 3.4, WHT, PNT);
      rect(-2.2, 2.2, 0.5, 3.4, b + 0.06, 0xffe6bd, WIN);
      for (const u of [-3.1, 3.1]) B.box(u - 0.12, u + 0.12, 0, 3.5, b + 3, b + 3.24, 0xc9d0d0, PNT);
    } else if (e.t == 'dome') {
      const r = e.o.h.r;
      at(e.x, e.y, e.z, e.ry);
      B.cyl(0, 0, -e.deep, 0.9, r + 0.4, r + 0.3, 24, 0xb9b6ad, CON);
      const Q = [0, 0.38, 0.76, 1.12, 1.45, 1.5708];
      for (let j = 0; j < 5; j++) B.cyl(0, 0, 0.9 + Math.sin(Q[j]) * r * 0.92, 0.9 + Math.sin(Q[j + 1]) * r * 0.92, Math.cos(Q[j]) * r, Math.max(0.02, Math.cos(Q[j + 1]) * r), 24, j % 2 ? 0x86b4b4 : 0x9cc4c0, GLS, 0);
      lod(1);
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 4; j++) {
          const p = (q, a) => [Math.cos(a) * Math.cos(q) * (r + 0.05), 0.9 + Math.sin(q) * r * 0.92, Math.sin(a) * Math.cos(q) * (r + 0.05)],
            a0 = ((i + j * 0.5) / 12) * TAU,
            a1 = ((i + j * 0.5 + 0.5) / 12) * TAU,
            a2 = ((i + j * 0.5 - 0.5) / 12) * TAU;
          B.bar(...p(Q[j], a0), ...p(Q[j + 1], a1), 0.14, WHT, PNT);
          B.bar(...p(Q[j], a0), ...p(Q[j + 1], a2), 0.14, WHT, PNT);
        }
      lod(0);
      B.cyl(0, 0, 0.9, 1.15, r + 0.2, r + 0.2, 24, TEAL, NEO, 0);
    }
  }
  // ---------- фонарь у дороги: белая дуга
  const LM = [];
  for (const [s, sd] of X.lamps) {
    const f = frame(trk, s, {}),
      d = sd * ((sd > 0 ? f.wl : f.wr) + 1.5),
      x = f.x + f.tz * d,
      z = f.z - f.tx * d;
    if (!PL.hit(x, z, 0.4)) LM.push(M4(x, hAt(x, z), z, Math.atan2(-sd * f.tz, sd * f.tx)));
  }
  list(
    form(b => {
      b.cyl(0, 0, -1.6, 0.5, 0.2, 0.17, 10, 0xb9b6ad, CON);
      b.cyl(0, 0, 0.5, 8.2, 0.1, 0.08, 8, WHT, PNT, 0);
      b.bar(0, 8.15, 0, 0, 9.1, 1.4, 0.1, WHT, PNT);
      b.bar(0, 9.1, 1.4, 0, 9.4, 3.3, 0.1, WHT, PNT);
      b.box(-0.18, 0.18, 9.32, 9.46, 2.1, 3.4, WHT, PNT, 55);
      b.box(-0.14, 0.14, 9.26, 9.33, 2.15, 3.35, 0xffe0b0, LMP, 63);
    }),
    LM,
    'lamp',
    900,
  );
  return () => turn(U.time.value);
}
