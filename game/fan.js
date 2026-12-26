// Карта «Фанские высоты»: галерея под скалой, штольня на второй дороге, юрты на перевале. Вызывает hamlet.js
import { K } from './block.js';
import { lerp, rng } from './sim.js';
import { E2 } from './forks.js';
import { road } from './tunnel.js';
const { MET, NEO, CLO, WOOD, STN, CON } = K,
  TAU = Math.PI * 2;
// метры второй дороги под сводом: остров там уже шире стенки
export function adit(trk, F) {
  let a = 0,
    b = 0;
  for (let k = F.i0; k <= F.i1; k++)
    if (Math.abs(F.C[(F.I + k) % trk.N]) - F.w - E2 - trk.half - 1.9 > 3.2) {
      a ||= k;
      b = k;
    }
  return [(F.I + a) * trk.ds, (F.I + b) * trk.ds];
}
export function plan(c) {
  const { trk, clear, R, Z, P, spot, put, few, house } = c,
    o = { yurt: [], trees: [] };
  for (const F of trk.forks || [])
    if (F.adit) {
      const [a, b] = adit(trk, F);
      for (let s = a; s <= b; s += 8) {
        const f = c.fr(s),
          d = F.C[f.i] + F.sg * 4;
        clear.push([f.x + f.tz * d, f.z - f.tx * d, F.w + 7]);
      }
    }
  for (const q of trk.gals || [])
    for (let s = 0; s <= q.len; s += 8) {
      const f = c.fr(q.s0 + s),
        d = f.wl + 3;
      clear.push([f.x + f.tz * d, f.z - f.tx * d, 7]);
    }
  const WL = [0xe9dfc9, 0xd9c7a4, 0xe4d2b0],
    rest = (s, sd) => house(spot(s, sd, 20 + R() * 18), 'farm', { gap: 50, h: { wall: P(WL) } }),
    cab = (s, sd) => put('cabin', spot(s, sd, 14 + R() * 14), 4.8, 5.6, { yard: 3, gap: 60, h: { c: P([0x7c5838, 0x6a4a30]), roof: P([0x4b5a4a, 0x5b4636]), sh: 0x3f6f4a } }),
    yurt = (s, sd) => put('yurt', spot(s, sd, 12 + R() * 20), 3.6, 3.6, { m: 1.6, out: 3, gap: 3, h: { c: P([0xe9e2d2, 0xf0eadc, 0xdcd2bd]), t: P([0x9a2f2a, 0x2a6f8a, 0xb5762a]) } });
  few(Z.start, 2, rest, 0.62, 0.92);
  few(Z.pine, 4, cab);
  few(Z.heath, 7, yurt, 0.45, 0.95);
  few(Z.camp, 4, yurt);
  few(Z.lake, 2, rest);
  return o;
}
export function build({ B, k, PL, trk, solid, M4, hAt }) {
  const { fr, pt, top, here, Q } = road(B, trk),
    { at, lod } = k,
    G = rng(77);
  // ---------- юрта: решётчатая стенка под войлоком, купол, пояс с узором, дверь
  for (const e of PL.S) {
    if (e.t != 'yurt') continue;
    const { c, t } = e.o.h,
      n = 20;
    at(e.x, e.y, e.z, e.ry);
    B.cyl(0, 0, -e.deep, 0.12, 3.5, 3.45, n, 0x8a8272, STN);
    B.cyl(0, 0, 0.12, 1.85, 3.1, 3.1, n, c, CLO, 0);
    B.cyl(0, 0, 1.5, 1.8, 3.13, 3.13, n, t, CLO, 0);
    B.cyl(0, 0, 0.5, 0.58, 3.13, 3.13, n, 0x6a5238, WOOD, 0);
    B.cyl(0, 0, 1.85, 2.95, 3.2, 1.75, n, c, CLO, 0);
    B.cyl(0, 0, 2.95, 3.45, 1.75, 0.6, n, c, CLO, 0);
    B.cyl(0, 0, 3.45, 3.62, 0.62, 0.55, 12, 0x6a5238, WOOD);
    B.box(-0.62, 0.62, 0.12, 1.72, 2.95, 3.2, t, WOOD);
    B.box(-0.72, 0.72, 1.72, 1.84, 2.95, 3.26, 0x6a5238, WOOD);
    lod(1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      B.bar(Math.cos(a) * 1.8, 2.96, Math.sin(a) * 1.8, Math.cos(a) * 3.9, -0.1, Math.sin(a) * 3.9, 0.03, 0x6a5238, CLO);
    }
    lod(0);
  }
  // ---------- скальная галерея: стенка у горы, наклонная плита, бетонные столбы над озером
  for (const q of trk.gals || []) {
    const n = Math.round(q.len / 6),
      st = q.len / n;
    for (let i = 0; i < n; i++) {
      const s = q.s0 + i * st,
        e = s + st,
        f = here(s),
        L = [fr(s).wl + 1.3, fr(e).wl + 1.3],
        W = [-fr(s).wr - 1.5, -fr(e).wr - 1.5],
        y = [top(s, 0), top(e, 0)],
        rt = [-f.tz, 0, f.tx],
        P = (j, d, h) => pt(j ? e : s, d, y[j] + h),
        seam = i % 5 == 4,
        tone = 0.94 + G() * 0.12,
        gr = v => (Math.min(255, v * tone) << 16) | (Math.min(255, v * 0.97 * tone) << 8) | Math.min(255, v * 0.9 * tone);
      // стенка у горы, пол до ограды
      Q(P(0, L[0], -0.6), P(1, L[1], -0.6), P(1, L[1], 7.3), P(0, L[0], 7.3), rt, seam ? 0x8d877b : gr(158), STN);
      // потолок и балка
      Q(P(0, L[0], 7.25), P(1, L[1], 7.25), P(1, W[1], 6.6), P(0, W[0], 6.6), [0, -1, 0], 0x8f8a7f, CON);
      const m = 0.32 / st,
        X = (u, d, h) => pt(lerp(s, e, u), d, lerp(y[0], y[1], u) + h);
      Q(X(0, L[0], 6.65), X(m, L[0], 6.65), X(m, W[0], 6), X(0, W[0], 6), [0, -1, 0], 0x9b968a, CON);
      Q(X(0, L[0], 6.65), X(0, L[0], 7.25), X(0, W[0], 6.6), X(0, W[0], 6), [-f.tx, 0, -f.tz], 0xa39e92, CON);
      Q(X(m, L[0], 6.65), X(m, L[0], 7.25), X(m, W[0], 6.6), X(m, W[0], 6), [f.tx, 0, f.tz], 0xa39e92, CON);
      // верх плиты: земля и камень, дальше заходит в склон
      Q(P(0, L[0] + 7, 9.4), P(1, L[1] + 7, 9.4), P(1, L[1], 8.35), P(0, L[0], 8.35), [0, 1, 0], 0x5b6238, CLO);
      Q(P(0, L[0], 8.35), P(1, L[1], 8.35), P(1, W[1] - 0.9, 7.5), P(0, W[0] - 0.9, 7.5), [0, 1, 0], i % 2 ? 0x6e6c52 : 0x646448, STN);
      // наружный край плиты
      Q(P(0, W[0] - 0.9, 6.35), P(1, W[1] - 0.9, 6.35), P(1, W[1] - 0.9, 7.5), P(0, W[0] - 0.9, 7.5), rt, 0xb9b3a4, CON);
      Q(P(0, W[0] - 0.9, 6.35), P(1, W[1] - 0.9, 6.35), P(1, W[1], 6.6), P(0, W[0], 6.6), [0, -1, 0], 0x8f8a7f, CON);
      // столб: стоит за оградой, уходит в откос
      const c = pt(s, W[0], y[0]),
        g = Math.min(hAt(c[0], c[2]), y[0]) - 1.2;
      B.set(c[0], 0, c[2], Math.atan2(f.tx, f.tz), Math.floor(f.x / 150) + ',' + Math.floor(f.z / 150));
      B.box(-0.55, 0.55, g, y[0] + 6.7, -0.42, 0.42, 0xaaa496, CON, 51);
      solid.push({ k: 'col', m: M4(c[0], y[0], c[2], Math.atan2(f.tx, f.tz)), a: 0.55, b: 0.42, h: 6 });
      here(s);
      // лампы вдоль стенки: шаг тот же, что у пятен света на дороге (landmat.js)
      if (i % 3 == 1) {
        const u0 = 0.2,
          u1 = 0.8,
          d = L[0] - 0.12;
        Q(X(u0, d, 5.5), X(u1, d, 5.5), X(u1, d, 5.72), X(u0, d, 5.72), rt, 0xffc98a, NEO);
        Q(X(u0, d + 0.12, 5.72), X(u1, d + 0.12, 5.72), X(u1, d, 5.72), X(u0, d, 5.72), [0, 1, 0], 0x3a3d40, MET);
      }
    }
    // торцы: каменный портал с карнизом
    for (const [s, kk] of [
      [q.s0, -1],
      [q.s0 + q.len, 1],
    ]) {
      const f = here(s),
        N = [f.tx * kk, 0, f.tz * kk],
        y = top(s, 0),
        a = f.wl + 1.3,
        b = -f.wr - 1.5,
        V = (d, h, z = 0) => pt(s + kk * z, d, y + h);
      Q(V(a, 5.9, 0.3), V(b - 0.9, 5.5, 0.3), V(b - 0.9, 8.1, 0.3), V(a, 9.2, 0.3), N, 0xb4ada0, STN);
      Q(V(a, -1, 0.3), V(a + 5.5, -1, 0.3), V(a + 5.5, 9.8, 0.3), V(a, 9.2, 0.3), N, 0xb4ada0, STN);
      Q(V(a, 5.9, 0.3), V(b - 0.9, 5.5, 0.3), V(b - 0.9, 5.5, -0.5), V(a, 5.9, -0.5), [0, -1, 0], 0x9b968a, STN);
      Q(V(a + 5.5, 9.8, 0.5), V(b - 0.9, 8.1, 0.5), V(b - 0.9, 8.1, -0.8), V(a + 5.5, 9.8, -0.8), [0, 1, 0], 0xcfc6b4, STN);
      Q(V(a + 5.5, 9.4, 0.5), V(b - 0.9, 7.7, 0.5), V(b - 0.9, 8.1, 0.5), V(a + 5.5, 9.8, 0.5), N, 0xcfc6b4, STN);
      // жёлто-чёрная полоса по нижней кромке: видно высоту проёма
      for (let j = 0, w = a - b; j < Math.floor(w / 1.2); j++) Q(V(a - j * 1.2, 5.92 - (j * 1.2 * 0.4) / w, 0.33), V(a - (j + 1) * 1.2, 5.92 - ((j + 1) * 1.2 * 0.4) / w, 0.33), V(a - (j + 1) * 1.2, 6.2 - ((j + 1) * 1.2 * 0.4) / w, 0.33), V(a - j * 1.2, 6.2 - (j * 1.2 * 0.4) / w, 0.33), N, j % 2 ? 0x1c1c1a : 0xe0a030, K.PNT);
    }
  }
  // ---------- штольня: тесный каменный свод на второй дороге, крепь из брёвен, снаружи насыпь
  const ARC = [
      [1, -0.5],
      [1, 2.5],
      [0.95, 3.7],
      [0.8, 4.8],
      [0.55, 5.6],
      [0.28, 6],
      [0, 6.15],
    ],
    PR = [...ARC, ...ARC.slice(0, -1).reverse().map(([a, b]) => [-a, b])];
  for (const F of trk.forks || []) {
    if (!F.adit) continue;
    const [a, b] = adit(trk, F),
      n = Math.ceil((b - a) / 4),
      st = (b - a) / n,
      W = F.w + E2 + 0.12,
      C = s => {
        const u = s / trk.ds,
          i = Math.floor(u);
        return lerp(F.C[i % trk.N], F.C[(i + 1) % trk.N], u - i);
      },
      at_ = (s, u, h) => pt(s, C(s) + u, top(s, C(s)) + h),
      J = [];
    for (let i = 0; i <= n; i++) J.push(PR.map((_, j) => (j == 0 || j == PR.length - 1 ? 0 : (G() - 0.35) * 0.32)));
    for (let i = 0; i < n; i++) {
      const s = a + i * st,
        e = s + st,
        f = here(s + st / 2),
        c = at_(s + st / 2, 0, 3);
      for (let j = 0; j < PR.length - 1; j++) {
        const V = (t, q, jj) => at_(t, PR[jj][0] * (W + J[q][jj]), PR[jj][1] + J[q][jj] * 0.7),
          A = V(s, i, j),
          D = V(e, i + 1, j),
          E = V(e, i + 1, j + 1),
          H = V(s, i, j + 1);
        Q(A, D, E, H, [c[0] - (A[0] + E[0]) / 2, c[1] - (A[1] + E[1]) / 2, c[2] - (A[2] + E[2]) / 2], [0x6e665a, 0x7a7164, 0x655e53][(i + j * 2) % 3], STN);
      }
      // снаружи: стенка на острове и насыпь, что уходит в склон
      const sg = F.sg,
        V = (t, u, h) => at_(t, u * sg, h),
        w = W + 0.95,
        inn = [-f.tz * sg, 0, f.tx * sg],
        out = [f.tz * sg, 0, -f.tx * sg],
        far = t => {
          const p = V(t, w + 9, 0);
          return Math.max(-0.6, hAt(p[0], p[2]) - p[1] - 0.25);
        };
      Q(V(s, -w, -0.6), V(e, -w, -0.6), V(e, -w, 6.6), V(s, -w, 6.6), inn, [0x8d8474, 0x958b7a, 0x857c6c][i % 3], STN);
      Q(V(s, -w, 6.6), V(e, -w, 6.6), V(e, 0, 7.7), V(s, 0, 7.7), [inn[0], 2, inn[2]], i % 2 ? 0x515a30 : 0x596236, CLO);
      Q(V(s, 0, 7.7), V(e, 0, 7.7), V(e, w, 7.3), V(s, w, 7.3), [0, 1, 0], i % 2 ? 0x596236 : 0x515a30, CLO);
      Q(V(s, w, 7.3), V(e, w, 7.3), V(e, w + 9, far(e)), V(s, w + 9, far(s)), [out[0], 1, out[2]], 0x59603a, CLO);
      // крепь: стойки и перекладина через секцию, под перекладиной лампа
      if (i % 2 == 0 && i > 0) {
        for (const q of [-1, 1]) B.bar(...at_(s, q * (W - 0.32), -0.4), ...at_(s, q * (W - 0.5), 4.5), 0.3, 0x5a4632, WOOD);
        B.bar(...at_(s, -(W - 0.3), 4.62), ...at_(s, W - 0.3, 4.62), 0.32, 0x4f3d2b, WOOD);
        for (const q of [-1, 1]) B.bar(...at_(s, q * (W - 0.4), 3.3), ...at_(s, q * (W - 2), 4.5), 0.2, 0x5a4632, WOOD);
        if (i % 4 == 0) B.bar(...at_(s, -0.45, 4.32), ...at_(s, 0.45, 4.32), 0.16, 0xffc070, NEO);
      }
    }
    // порталы: кольцо из тёсаного камня
    for (const [s, kk] of [
      [a, -1],
      [b, 1],
    ]) {
      const f = here(s),
        N = [f.tx * kk, 0, f.tz * kk],
        z = s + kk * 0.35,
        P0 = PR.map(([u, h]) => [u * (W - 0.02), h]),
        P1 = PR.map(([u, h], j) => (j == 0 || j == PR.length - 1 ? [Math.sign(u) * (W + 1.5), -0.6] : [u * (W + 1.5), h + 0.3 + 1.7 * (h / 6.15)]));
      for (let j = 0; j < PR.length - 1; j++) {
        Q(at_(z, ...P0[j]), at_(z, ...P0[j + 1]), at_(z, ...P1[j + 1]), at_(z, ...P1[j]), N, j % 2 ? 0xb4ada0 : 0xa79f8f, STN);
        const m = at_(s, 0, 3),
          A = at_(z, ...P0[j]),
          E = at_(s - kk * 0.4, ...P0[j + 1]);
        Q(A, at_(z, ...P0[j + 1]), E, at_(s - kk * 0.4, ...P0[j]), [m[0] - A[0], m[1] - A[1], m[2] - A[2]], 0x8d8474, STN);
        const O = at_(z, ...P1[j]);
        Q(O, at_(z, ...P1[j + 1]), at_(s - kk * 0.5, ...P1[j + 1]), at_(s - kk * 0.5, ...P1[j]), [O[0] - m[0], O[1] - m[1], O[2] - m[2]], 0x9d9585, STN);
      }
      // лампы у входа: его видно издалека
      for (const q of [-1, 1]) B.bar(...at_(z + kk * 0.2, q * (W + 0.75), 3), ...at_(z + kk * 0.2, q * (W + 0.75), 4.1), 0.24, 0xffb45a, NEO);
      B.bar(...at_(z + kk * 0.2, -1.6, 7), ...at_(z + kk * 0.2, 1.6, 7), 0.2, 0xffb45a, NEO);
    }
  }
}
