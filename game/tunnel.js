// Тоннели и стальные мосты открытых карт. Труба, порталы, лампы складываются в общую сетку block.js, дырку в земле у входа вырезает landmat.js.
import { K } from './block.js';
import { HALF, frame, clamp, lerp } from './sim.js';
const { MAT, MET, PNT, NEO, CON, STN } = K;
const cell = (x, z) => Math.floor(x / 150) + ',' + Math.floor(z / 150);
// общие слова: точка у дороги и четырёхугольник, который сам поворачивается лицом куда надо
export const road = (B, trk) => {
  const fr = s => frame(trk, s, {}),
    pt = (s, d, y) => {
      const f = fr(s);
      return [f.x + f.tz * d, y, f.z - f.tx * d];
    },
    top = (s, d) => {
      const f = fr(s);
      return f.y + f.bank * clamp(d, -9, 9);
    },
    here = s => {
      const f = fr(s);
      B.set(0, 0, 0, 0, cell(f.x, f.z));
      return f;
    },
    // лицо в сторону n
    Q = (a, b, c, d, n, col, m = MAT) => {
      const ux = c[0] - a[0],
        uy = c[1] - a[1],
        uz = c[2] - a[2],
        vx = d[0] - b[0],
        vy = d[1] - b[1],
        vz = d[2] - b[2];
      if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0) B.quad(...b, ...a, ...d, ...c, col, m);
      else B.quad(...a, ...b, ...c, ...d, col, m);
    };
  return { fr, pt, top, here, Q };
};
export const LIP = 4.6; // насколько труба выходит наружу перед склоном: скала над входом начинается за порталом
// профиль свода: [поперёк в долях полуширины, высота]
const ARCH = [
  [1, -0.4],
  [1, 1.15],
  [1, 3.3],
  [0.985, 4.4],
  [0.93, 5.5],
  [0.83, 6.45],
  [0.68, 7.2],
  [0.49, 7.75],
  [0.25, 8.08],
  [0, 8.2],
];
const PROF = [...ARCH, ...ARCH.slice(0, -1).reverse().map(([a, b]) => [-a, b])];
export const TOP = 9.6; // выше дороги на столько земля над трубой есть всегда
export function tunnel(B, trk, q, o = {}) {
  const { fr, pt, top, here, Q } = road(B, trk),
    wall = o.wall || 0xb9b3a4,
    vault = o.vault || 0x77726a,
    band = o.band || 0xd98a2e,
    face = o.face || 0xb4ada0,
    trim = o.trim || 0xcfc6b4,
    wd = (s, sd) => (sd > 0 ? fr(s).wl : fr(s).wr) + 0.55,
    at = (s, j, k = 0) => {
      const [u, h] = PROF[j],
        d = u * (wd(s, u < 0 ? -1 : 1) + k);
      return pt(s, d, top(s, 0) + (u ? 0 : 0) + h + (j > 1 && j < PROF.length - 2 ? k : 0));
    },
    a = q.s0 - LIP,
    b = q.s1 < q.s0 ? q.s0 + q.len + LIP : q.s1 + LIP,
    n = Math.ceil((b - a) / 3),
    st = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const s = a + i * st,
      e = s + st,
      f = here(s + st / 2),
      c = [f.x, f.y + 3.5, f.z];
    for (let j = 0; j < PROF.length - 1; j++) {
      const A = at(s, j),
        D = at(e, j),
        C = at(e, j + 1),
        E = at(s, j + 1),
        low = Math.min(j, PROF.length - 2 - j),
        seam = i % 4 == 3;
      Q(A, D, C, E, [c[0] - (A[0] + C[0]) / 2, c[1] - (A[1] + C[1]) / 2, c[2] - (A[2] + C[2]) / 2], low == 0 ? 0x4b4a46 : low == 1 ? (seam ? 0x9b9688 : wall) : seam ? 0x64605a : vault, low == 1 ? MAT : CON);
    }
    // тротуар и бордюр
    for (const sd of [1, -1]) {
      const w = [wd(s, sd), wd(e, sd)],
        P = (t, d, dy) => pt(t, d * sd, top(t, d * sd) + dy),
        up = [0, 1, 0];
      Q(P(s, HALF - 0.05, 0.02), P(e, HALF - 0.05, 0.02), P(e, HALF + 0.4, 0.03), P(s, HALF + 0.4, 0.03), up, 0xb9b0a0, CON);
      Q(P(s, HALF + 0.4, 0.03), P(e, HALF + 0.4, 0.03), P(e, w[1], 0.03), P(s, w[0], 0.03), up, 0x6d6a63, CON);
      // светящаяся полоса вдоль стены
      const y = 2.62,
        t = [top(s, 0), top(e, 0)],
        k = 0.05;
      Q(pt(s, (w[0] - k) * sd, t[0] + y), pt(e, (w[1] - k) * sd, t[1] + y), pt(e, (w[1] - k) * sd, t[1] + y + 0.22), pt(s, (w[0] - k) * sd, t[0] + y + 0.22), [-f.tz * sd, 0, f.tx * sd], band, PNT);
    }
    // лампы под сводом через одну секцию
    if (i % 3 == 1)
      for (const sd of [1, -1]) {
        const w = wd(s, sd) * 0.6 * sd,
          y = top(s, 0) + 7.28,
          r = 0.28 * sd,
          L0 = s + 0.35,
          L1 = e - 0.35,
          P = (t, d, dy) => pt(t, w + d, y + dy);
        Q(P(L0, -r, 0), P(L1, -r, 0), P(L1, r, -0.12), P(L0, r, -0.12), [0, -1, 0], o.lamp || 0xffd9a0, NEO);
        Q(P(L0, -r, 0), P(L1, -r, 0), P(L1, -r, 0.4), P(L0, -r, 0.4), [-f.tz * sd, 0, f.tx * sd], 0x3a3d40, MET);
        Q(P(L0, r, -0.12), P(L1, r, -0.12), P(L1, r, 0.4), P(L0, r, 0.4), [f.tz * sd, 0, -f.tx * sd], 0x3a3d40, MET);
        for (const t of [L0, L1]) Q(P(t, -r, 0), P(t, r, -0.12), P(t, r, 0.4), P(t, -r, 0.4), [f.tx * (t == L0 ? -1 : 1), 0, f.tz * (t == L0 ? -1 : 1)], 0x3a3d40, MET);
      }
  }
  // ---------- порталы: стенка с проёмом, клинчатые камни, карниз, крылья вдоль откоса
  for (const [s, k] of [
    [a, -1],
    [b, 1],
  ]) {
    const f = here(s),
      N = [f.tx * k, 0, f.tz * k],
      W = Math.max(wd(s, 1), wd(s, -1)),
      X = W + 3.4,
      y0 = top(s, 0),
      H = TOP + 1.1,
      in_ = s - k * 0.9,
      edge = p => {
        // на край стенки: луч от середины проёма
        const u = p[0] * W,
          v = p[1] - 2.4,
          t = Math.min(X / Math.max(1e-3, Math.abs(u)), v > 0 ? (H - 2.4) / v : 1e9);
        return p[1] < 2.4 ? [Math.sign(u) * X, p[1]] : [u * t, 2.4 + v * t];
      },
      V = (d, h, dz = 0) => pt(s + dz * k, d, y0 + h);
    for (let j = 0; j < PROF.length - 1; j++) {
      const p = PROF[j],
        r = PROF[j + 1],
        W0 = u => u * wd(s, u < 0 ? -1 : 1),
        e0 = edge(p),
        e1 = edge(r);
      Q(V(W0(p[0]), p[1]), V(W0(r[0]), r[1]), V(e1[0], e1[1]), V(e0[0], e0[1]), N, face, STN);
      // угол стенки, где луч переходит с бока на верх
      if (Math.abs(e0[0]) != Math.abs(e1[0]) && (Math.abs(e0[0]) > X - 0.01) != (Math.abs(e1[0]) > X - 0.01)) {
        const cx = Math.sign(e0[0] || e1[0]) * X;
        Q(V(e0[0], e0[1]), V(e1[0], e1[1]), V(cx, H), V(cx, H), N, face, STN);
      }
      // клинья вокруг проёма
      if (j > 0 && j < PROF.length - 2) {
        const g = 0.75,
          O = ([u, h]) => [W0(u) * (1 + g / W), h + (h > 3.3 ? g * clamp((h - 3.3) / 3, 0, 1) : 0)],
          o0 = O(p),
          o1 = O(r);
        Q(V(W0(p[0]), p[1], 0.16), V(W0(r[0]), r[1], 0.16), V(o1[0], o1[1], 0.16), V(o0[0], o0[1], 0.16), N, j % 2 ? trim : face, STN);
      }
    }
    // карниз и верх
    const box = (d0, d1, h0, h1, z0, z1, c, m = STN) => {
      const P = (d, h, z) => V(d, h, z);
      Q(P(d0, h0, z1), P(d1, h0, z1), P(d1, h1, z1), P(d0, h1, z1), N, c, m);
      Q(P(d0, h1, z0), P(d1, h1, z0), P(d1, h1, z1), P(d0, h1, z1), [0, 1, 0], c, m);
      Q(P(d0, h0, z0), P(d1, h0, z0), P(d1, h0, z1), P(d0, h0, z1), [0, -1, 0], c, m);
      for (const d of [d0, d1]) {
        const g = d == Math.max(d0, d1) ? 1 : -1;
        Q(P(d, h0, z0), P(d, h0, z1), P(d, h1, z1), P(d, h1, z0), [f.tz * g, 0, -f.tx * g], c, m);
      }
    };
    box(-X - 0.25, X + 0.25, H - 0.1, H + 0.55, -4.6, 0.35, trim);
    // бока стенки и крылья: чем дальше, тем ниже
    for (const sd of [1, -1]) {
      box(sd * X, sd * (X + 1.1), -2, H + 0.9, -4.6, 0.5, trim);
      for (let w = 0; w < 3; w++) box(sd * (X + 1.1 + w * 2.6), sd * (X + 1.1 + w * 2.6 + 2.6), -2.5, H - 1.6 - w * 2.4, -2.6, 0.1, w % 2 ? trim : face);
      // фонари у входа
      box(sd * (W + 1.3), sd * (W + 1.8), 4.2, 5.0, 0, 0.45, o.lamp || 0xffd9a0, NEO);
    }
    void in_;
  }
}
// ---------- стальной мост: балки под полотном, решётчатые опоры
export function truss(B, trk, q, hAt, SEA, o = {}) {
  const { fr, pt, top, here, Q } = road(B, trk),
    c = o.c || 0x8a3f2a,
    c2 = o.c2 || 0x6f3324,
    wd = (s, sd) => (sd > 0 ? fr(s).wl : fr(s).wr) + 0.45,
    up = [0, 1, 0],
    n = Math.max(2, Math.round(q.len / 9)),
    ls = q.len / n,
    bar = (a, b, w, col = c) => B.bar(...a, ...b, w, col, PNT);
  for (let i = 0; i < n; i++) {
    const s = q.s0 + i * ls,
      e = s + ls;
    here(s + ls / 2);
    // полотно: бордюр, тротуар, край
    for (let g = 0; g < 3; g++) {
      const a = lerp(s, e, g / 3),
        b = lerp(s, e, (g + 1) / 3);
      for (const sd of [1, -1]) {
        const P = (t, d, dy) => pt(t, d * sd, top(t, d * sd) + dy),
          w0 = wd(a, sd),
          w1 = wd(b, sd),
          f = fr(a),
          out = [f.tz * sd, 0, -f.tx * sd];
        Q(P(a, HALF - 0.05, 0.02), P(b, HALF - 0.05, 0.02), P(b, w1, 0.03), P(a, w0, 0.03), up, 0x8d8a83, CON);
        Q(P(a, w0, 0.03), P(b, w1, 0.03), P(b, w1, -0.5), P(a, w0, -0.5), out, 0x9a958a, CON);
      }
      const P = (t, sd, dy) => pt(t, wd(t, sd) * sd, top(t, 0) + dy);
      Q(P(a, 1, -0.5), P(b, 1, -0.5), P(b, -1, -0.5), P(a, -1, -0.5), [0, -1, 0], 0x5f5c56, CON);
    }
    // продольные фермы по краям
    for (const sd of [1, -1]) {
      const P = (t, dy) => pt(t, (wd(t, sd) - 0.5) * sd, top(t, 0) + dy),
        m = (s + e) / 2;
      bar(P(s, -0.7), P(e, -0.7), 0.42);
      bar(P(s, -3.9), P(e, -3.9), 0.42);
      bar(P(s, -3.9), P(m, -0.7), 0.26, c2);
      bar(P(m, -0.7), P(e, -3.9), 0.26, c2);
      bar(P(s, -0.7), P(s, -3.9), 0.24, c2);
    }
    // поперечины
    for (const dy of [-0.75, -3.9]) bar(pt(s, wd(s, 1) - 0.5, top(s, 0) + dy), pt(s, -wd(s, -1) + 0.5, top(s, 0) + dy), 0.3, c2);
    B.lod(1);
    bar(pt(s, wd(s, 1) - 0.5, top(s, 0) - 3.9), pt(e, -wd(e, -1) + 0.5, top(e, 0) - 3.9), 0.16, c2);
    bar(pt(s, -wd(s, -1) + 0.5, top(s, 0) - 3.9), pt(e, wd(e, 1) - 0.5, top(e, 0) - 3.9), 0.16, c2);
    B.lod(0);
  }
  // опоры: четыре ноги врозь, кресты, бетонная пята. Там, где до земли меньше пяти метров, опоры нет
  const k = Math.max(1, Math.round(q.len / 36));
  for (let j = 0; j <= k; j++) {
    const s = q.s0 + (q.len * j) / k + (j ? (j == k ? -2.5 : 0) : 2.5);
    here(s);
    const y1 = top(s, 0) - 4.1,
      legs = [];
    let lo = 1e9;
    for (const sd of [1, -1]) {
      const p = pt(s, (wd(s, sd) + 1) * sd, 0);
      lo = Math.min(lo, hAt(p[0], p[2]));
    }
    const h = y1 - lo;
    if (h < 3) {
      // береговой устой
      const w = wd(s, 1),
        v = wd(s, -1),
        a = s - 1.4,
        b = s + 1.4,
        f = fr(s);
      for (const [t, g] of [
        [a, -1],
        [b, 1],
      ])
        Q(pt(t, w, lo - 4), pt(t, -v, lo - 4), pt(t, -v, y1 + 3.5), pt(t, w, y1 + 3.5), [f.tx * g, 0, f.tz * g], 0xa59b8c, STN);
      for (const [d, g] of [
        [w, 1],
        [-v, -1],
      ])
        Q(pt(a, d, lo - 4), pt(b, d, lo - 4), pt(b, d, y1 + 3.5), pt(a, d, y1 + 3.5), [f.tz * g, 0, -f.tx * g], 0xa59b8c, STN);
      continue;
    }
    const m = Math.max(1, Math.round(h / 8)),
      leg = (sd, e, u) => pt(s + e * lerp(1.2, 1.2 + h * 0.09, u), (wd(s, sd) - 0.7 + h * 0.1 * u) * sd, y1 - h * u);
    for (const sd of [1, -1])
      for (const e of [1, -1]) {
        const g = leg(sd, e, 1),
          gy = Math.max(hAt(g[0], g[2]), SEA - 3);
        bar(leg(sd, e, 0), leg(sd, e, 1.06), 0.46);
        B.cyl(g[0], g[2], gy - 3, Math.max(gy, SEA) + 1.1, 1.5, 1.25, 10, 0xa59b8c, CON);
        legs.push(g);
      }
    for (let r = 0; r <= m; r++) {
      const u = r / (m + 0.15);
      bar(leg(1, 1, u), leg(-1, 1, u), 0.24, c2);
      bar(leg(1, -1, u), leg(-1, -1, u), 0.24, c2);
      for (const sd of [1, -1]) bar(leg(sd, 1, u), leg(sd, -1, u), 0.2, c2);
      if (r == m) break;
      const v = (r + 1) / (m + 0.15);
      for (const e of [1, -1]) {
        bar(leg(1, e, u), leg(-1, e, v), 0.17, c2);
        bar(leg(-1, e, u), leg(1, e, v), 0.17, c2);
      }
      for (const sd of [1, -1]) {
        bar(leg(sd, 1, u), leg(sd, -1, v), 0.14, c2);
        bar(leg(sd, -1, u), leg(sd, 1, v), 0.14, c2);
      }
    }
  }
}
