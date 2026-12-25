// Карта «Побережье»: городок у моря и городок на холме, набережная с пальмами, пляжи с зонтами, причалы и яхты, лайнер, виноградники, ветряки на хребте.
// plan() решает, где что стоит, build() складывает в общие сетки. Вызывает hamlet.js.
import * as T from 'three';
import { K } from './block.js';
import { clamp, lerp } from './sim.js';
const { MAT, MET, PNT, GLS, CLO, LMP, NEO, WOOD, STN, CON, WIN } = K,
  TAU = Math.PI * 2;
const WALL = [0xf3e7cf, 0xf0d3a4, 0xeab98c, 0xe59b7c, 0xf2ddc0, 0xdc8b72, 0xf6efe0, 0xe8c57e, 0xd9a08c, 0xcfd6cc],
  TILE = [0xb3603c, 0xa85636, 0xbd6c46, 0x9c5236],
  SHUT = [0x2f6a5a, 0x3b7a8a, 0x2f4f7a, 0x5a7a4a, 0x7a4a38, 0xe9e4d8];
export const homes = {
  casa(R, P) {
    const gb = R() < 0.3;
    return {
      st: 'plas', gb,
      w: gb ? 9 + R() * 2 : 8.6 + R() * 4.6,
      d: gb ? 10 + R() * 2 : 8.8 + R() * 1.6,
      n: R() < 0.5 ? 3 : R() < 0.7 ? 2 : 4,
      pit: 0.36 + R() * 0.08,
      wall: P(WALL), trim: 0xf4ecdc, roof: P(TILE), sh: P(SHUT), box: R() < 0.6, bal: R() < 0.4, wood: P([0x5e4028, 0xe9e4d8, 0x6a5138]), tim: 0x7a5a40,
    };
  },
  villa: (R, P) => ({ st: 'plas', w: 14 + R() * 5, d: 9.4, n: 2, pit: 0.34, wall: P([0xf6efe0, 0xf3e7cf, 0xf0d3a4]), trim: 0xfaf4e6, roof: P(TILE), sh: P(SHUT), box: 1, bal: 1, wood: 0xe9e4d8, tim: 0x7a5a40 }),
  stone: (R, P) => ({ st: 'stone', w: 13 + R() * 5, d: 8.6, n: 2, pit: 0.42, wall: P([0xd8c49c, 0xcdb68c, 0xdccba6]), roof: P(TILE), sh: P([0x6f86a0, 0x5a7a4a, 0x7f8fb5]), box: 1, tim: 0x6a5138 }),
};
export function plan(c) {
  const { trk, hAt, dAt, SEA, clear, K: GK, kc, R, Z, P, fr, wd, spot, put, house, few, S, lamps, poles, vine, KW, KH, kx, kz } = c,
    o = { umb: [], piers: [], yachts: [], ships: [], rows: [], turb: [], kiosk: [], trees: [] },
    tree = (x, z, k, s, r = 2.4) => {
      if (S.some(e => Math.hypot(e.x - x, e.z - z) < e.r + 0.6)) return 0;
      o.trees.push({ x, z, k, s });
      clear.push([x, z, r]);
      return 1;
    };
  // ---------- причал с яхтами: уходит в море от берега
  const seaAt = (s, sd = 1) => {
    const f = fr(s);
    for (let e = wd(f, sd) + 4; e < 170; e++) {
      const x = f.x + f.tz * e * sd,
        z = f.z - f.tx * e * sd;
      if (hAt(x, z) < SEA + 0.15) return { x, z, e: e - wd(f, sd), dx: f.tz * sd, dz: -f.tx * sd };
    }
    return null;
  };
  const pier = (s, len, big) => {
    const b = seaAt(s);
    if (!b || o.piers.some(q => Math.hypot(q.x - b.x, q.z - b.z) < 105)) return 0;
    for (const u of [0.4, 0.7, 1]) if (hAt(b.x + b.dx * len * u, b.z + b.dz * len * u) > SEA - 1.2) return 0;
    o.piers.push({ x: b.x, z: b.z, ry: Math.atan2(b.dx, b.dz), len, big });
    clear.push([b.x, b.z, 9]);
    return 1;
  };
  if (Z.port) {
    const z = Z.port;
    for (let q = 0, n = 0; q < 16 && n < 5; q++) n += pier(z.s0 + z.len * (0.08 + 0.055 * q), n == 2 ? 118 : 84, 1);
  }
  for (const id of ['start', 'beach']) if (Z[id]) for (let q = 0, n = 0; q < 12 && n < 2; q++) n += pier(Z[id].s0 + Z[id].len * (0.18 + 0.06 * q), 46, 0);
  // ---------- город у моря и город на холме: ряды домов, церковь на ровном месте
  const town = (z, sides, rows, kirkAt) => {
    const s0 = z.s0 + 40,
      s1 = z.s0 + z.len - 40;
    const kirk = [];
    for (let u = kirkAt - 0.2; u < kirkAt + 0.2; u += 0.02)
      for (const sd of sides)
        for (const e of [22, 27, 33]) {
          const p = spot(lerp(s0, s1, u), sd, e),
            [lo, hi] = c.foot(p.x, p.z, p.ry, 7, 17);
          kirk.push([hi - lo + Math.abs(u - kirkAt) * 6, p]);
        }
    kirk.sort((a, b) => a[0] - b[0]);
    for (const q of kirk) if (put('church', q[1], 7, 17, { m: 10, out: 5, yard: 6, h: { wall: 0xf3e3c2, roof: 0xa85a3a } })) break;
    for (const sd of sides)
      rows.forEach(([off, m], r) => {
        for (let s = s0 + R() * 6 + r * 4; s < s1; ) {
          const h = homes.casa(R, P),
            e = house(spot(s + h.w / 2, sd, off + R() * 2 + h.d / 2), 'casa', { h, gap: r ? 1.6 : 0.5, m, out: 2 });
          s += e ? h.w + (R() < 0.25 ? 6 : 1.4) + R() * 2 : 5;
        }
      });
  };
  if (Z.port) town(Z.port, [-1], [[5.6, 5], [22, 6.5], [39, 8]], 0.46);
  if (Z.town) town(Z.town, [1, -1], [[5.4, 5], [23, 6.5]], 0.5);
  // ---------- набережная: пальмы в ряд, фонари, киоски, лотки
  for (const id of ['start', 'port', 'beach'])
    if (Z[id]) {
      const z = Z[id];
      let n = 0;
      for (let s = z.s0 + 8; s < z.s0 + z.len - 6; s += id == 'port' ? 13 : 19, n++) {
        const L = trk.L,
          m = ((s % L) + L) % L;
        if (m < 200 || m > L - 160) continue; // у старта трибуны
        if (id == 'beach' && R() < 0.45) continue;
        const p = spot(s, 1, 3.4 + R() * 0.6);
        if (hAt(p.x, p.z) < SEA + 0.8 || dAt(p.x, p.z) < Math.abs(p.d) - 2) continue;
        tree(p.x, p.z, 4 + (R() < 0.35 ? 1 : 0), 0.86 + R() * 0.3);
        if (id == 'port' && n % 2) lamps.push([s + 6.5, 1, 1.4]);
        if (n % 9 == 4) {
          const q = spot(s + 6, 1, 8.6 + R() * 2);
          put('kiosk', q, 2.4, 2, { m: 1.6, out: 2.5, free: 1, h: P([0x2f7f8f, 0xc8482e, 0x2f6a4a, 0xd9a02a]) });
        }
      }
    }
  if (Z.town) for (let s = Z.town.s0 + 30, q = 0; s < Z.town.s0 + Z.town.len - 30; s += 27, q++) lamps.push([s, q % 2 ? 1 : -1, 1.2]);
  // ---------- пляж: зонты и лежаки рядами вдоль воды
  for (const id of ['start', 'port', 'beach'])
    if (Z[id])
      for (let s = Z[id].s0 + 20, g = 0; s < Z[id].s0 + Z[id].len - 20; s += 5.6, g++) {
        if (g % 21 > 14) continue; // между группами проходы
        const b = seaAt(s),
          w = b && wd(fr(s), 1);
        if (!b || b.e < 16) continue;
        const f = fr(s),
          pal = (Math.floor(g / 21) * 7 + (id == 'port' ? 1 : 0)) % 4;
        for (let r = 0; r < 4; r++) {
          const e = w + b.e - 7 - r * 5.2;
          if (e < w + 8) break;
          const x = f.x + f.tz * e,
            z = f.z - f.tx * e,
            h = hAt(x, z);
          if (h < SEA + 0.35 || h > SEA + 3.4 || S.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 2.4) || o.piers.some(q => Math.hypot(q.x - x, q.z - z) < 8) || o.trees.some(q => Math.hypot(q.x - x, q.z - z) < 2.2)) continue;
          o.umb.push([x, h, z, Math.atan2(f.tz, -f.tx) + (R() - 0.5) * 0.12, r % 2 ? (pal + 1) % 4 : pal]);
          clear.push([x, z, 2.6]);
        }
      }
  // ---------- виллы над морем, фермы, усадьбы
  few(Z.corn, 9, (s, sd) => house(spot(s, sd, 11 + R() * 14), 'villa', { gap: 10, m: 6.5, yard: 5 }));
  few(Z.serp, 5, (s, sd) => house(spot(s, sd, 14 + R() * 16), 'villa', { gap: 30, m: 6 }));
  few(Z.grove, 6, (s, sd) => house(spot(s, sd, 15 + R() * 16), 'stone', { gap: 40, m: 4, yard: 6 }));
  few(Z.vine, 7, (s, sd) => {
    const e = house(spot(s, sd, 15 + R() * 8), 'stone', { gap: 50, m: 3.6, yard: 7 });
    if (e) house(spot(s + 21, sd, 26), 'stone', { h: { w: 9, n: 1, d: 7 } });
    return e;
  });
  few(Z.field, 6, (s, sd) => house(spot(s, sd, 15 + R() * 10), 'stone', { gap: 50, m: 3.6, yard: 7 }));
  few(Z.pinia, 4, (s, sd) => house(spot(s, sd, 16 + R() * 14), 'villa', { gap: 60, m: 4.5, yard: 5 }));
  few(Z.pine, 4, (s, sd) => house(spot(s, sd, 16 + R() * 14), 'stone', { gap: 60, m: 4.5, yard: 5 }));
  few(Z.ridge, 1, (s, sd) => put('chapel', spot(s, sd, 13), 3.2, 4.6, { m: 4, out: 4, yard: 4 }), 0.6, 0.95);
  few(Z.start, 5, (s, sd) => house(spot(s, -1, 24 + R() * 20), 'villa', { gap: 14, m: 5, yard: 5 }), 0.1, 0.5);
  // ---------- ветряки на хребте: далеко видно
  if (Z.ridge)
    for (let q = 0; q < 160 && o.turb.length < 7; q++) {
      const p = spot(Z.ridge.s0 + R() * Z.ridge.len, R() < 0.5 ? 1 : -1, 55 + R() * 120),
        h = hAt(p.x, p.z);
      if (dAt(p.x, p.z) < 52 || h < p.y - 25 || o.turb.some(t => Math.hypot(t[0] - p.x, t[2] - p.z) < 210)) continue;
      o.turb.push([p.x, h, p.z, 1.1 + R() * 0.5, R() * 6]);
      clear.push([p.x, p.z, 9]);
    }
  // ---------- виноградники: ряды кустов. Ряд идёт вдоль x мира, как и рисунок земли
  for (let b = 0; b < KH; b++)
    for (let a = 0; a < KW; a++) {
      const q = b * KW + a;
      if (!vine[q]) continue;
      const x = kx(a),
        z = kz(b);
      if (b % 1 || S.some(e => Math.abs(e.x - x) < e.r + 6 && Math.abs(e.z - z) < e.r + 6)) continue;
      const h0 = hAt(x - 2.5, z),
        h1 = hAt(x + 2.5, z);
      if (Math.abs(h1 - h0) > 2.4 || h0 < SEA + 1) continue;
      o.rows.push([x, z - 1.25, 0], [x, z + 1.25, 0]);
    }
  // ---------- паруса, катера, лайнер
  const sea = (x, z, d) => hAt(x, z) < SEA - 3 && dAt(x, z) > 30 && !o.ships.some(q => Math.hypot(q[0] - x, q[1] - z) < d) && !o.piers.some(q => Math.hypot(q.x - x, q.z - z) < q.len + 20);
  for (let q = 0; q < 4000 && o.ships.length < 54; q++) {
    const z = -2680 + R() * 4880,
      x = -1300 + R() * 2100,
      c = trk.land.shore(x, z);
    if (c < -60 && c > -640 && R() < 1.15 + c / 640 && sea(x, z, 34)) o.ships.push([x, z, R() * TAU, R() < 0.58 ? 1 : 2]);
  }
  o.liner = [[1080, 260, 0.35, 1], [1240, -1250, 2.7, 0.8]];
  // ---------- провода вдоль полей
  o.poles = [
    ['grove', -1, 14],
    ['vine', 1, 13],
    ['field', -1, 13],
  ];
  void clamp;
  void GK;
  void kc;
  void poles;
  return o;
}
export function build({ B, k, PL, X, form, list, M4, hAt, SEA, R, add, mat }) {
  const { at, side, lod, rect, pane, door, pick } = k;
  // ---------- моторная яхта: корпус по шпангоутам, две надстройки с тёмными окнами
  const yacht = (x, y, z, ry, L = 16, c = 0xf4f2ec) => {
    at(x, y, z, ry);
    const W = L * 0.135,
      H = L * 0.115,
      n = 10,
      V = [],
      I = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        w = W * Math.max(0.02, u < 0.45 ? 0.9 + 0.1 * Math.sin((u / 0.45) * 1.57) : Math.pow(Math.cos(((u - 0.45) / 0.55) * 1.57), 0.7)),
        t = H * (1 + 0.5 * u * u);
      for (const [a, b] of [[-1, t], [-0.9, 0.2 * t], [-0.5, -0.3 * H], [0.5, -0.3 * H], [0.9, 0.2 * t], [1, t]]) V.push([a * w, b, (u - 0.45) * L]);
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 5; j++) {
        const o = i * 6 + j;
        I.push(o, o + 1, o + 6, o + 1, o + 7, o + 6);
      }
    B.mesh(V, I, c, PNT);
    B.mesh(V.slice(0, 6), [0, 5, 1, 1, 5, 4, 1, 4, 2, 2, 4, 3], c, PNT);
    // палуба
    const D = [];
    for (let i = 0; i <= n; i++) D.push([V[i * 6][0] * 0.97, V[i * 6][1] - 0.12, V[i * 6][2]], [V[i * 6 + 5][0] * 0.97, V[i * 6 + 5][1] - 0.12, V[i * 6 + 5][2]]);
    B.mesh(D, Array.from({ length: n }, (_, i) => [i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3]).flat(), 0xb98d5a, WOOD);
    const cab = (w, y0, y1, z0, z1, r) => {
      // скошенный нос рубки
      const p = [[z0, y0], [z1, y0], [z1 - r, y1], [z0 + r * 0.35, y1]];
      for (const e of [-1, 1]) {
        const q = p.map(([zz, yy]) => [e * w * (yy > y0 ? 0.9 : 1), yy, zz]);
        e > 0 ? B.quad(...q[1], ...q[0], ...q[3], ...q[2], c, PNT) : B.quad(...q[0], ...q[1], ...q[2], ...q[3], c, PNT);
        const g = [0.24, 0.8].map(v => p[0][1] + (y1 - y0) * v),
          xx = v => e * (w * (1 - 0.1 * v) + 0.02),
          za = z0 + r * 0.35 + 0.2,
          zb = v => z1 - r * v - 0.25,
          t = [[xx(0.24), g[0], za], [xx(0.24), g[0], zb(0.24)], [xx(0.8), g[1], zb(0.8)], [xx(0.8), g[1], za]];
        e > 0 ? B.quad(...t[1], ...t[0], ...t[3], ...t[2], 0x10181d, GLS) : B.quad(...t[0], ...t[1], ...t[2], ...t[3], 0x10181d, GLS);
      }
      B.quad(-w, y0, z1, w, y0, z1, w * 0.9, y1, z1 - r, -w * 0.9, y1, z1 - r, 0x141d22, GLS);
      B.quad(w, y0, z0, -w, y0, z0, -w * 0.9, y1, z0 + r * 0.35, w * 0.9, y1, z0 + r * 0.35, c, PNT);
      B.box(-w * 0.98, w * 0.98, y1, y1 + 0.1, z0 - L * 0.05, z1 - r + 0.1, c, PNT);
    };
    cab(W * 0.78, H * 0.95, H * 0.95 + L * 0.105, -L * 0.3, L * 0.24, L * 0.13);
    cab(W * 0.6, H * 0.95 + L * 0.111, H * 0.95 + L * 0.185, -L * 0.2, L * 0.1, L * 0.09);
    B.bar(0, H * 0.95 + L * 0.19, -L * 0.1, 0, H * 0.95 + L * 0.29, -L * 0.13, 0.12, c, PNT);
    lod(1);
    for (const e of [-1, 1])
      for (let i = 4; i < n; i++) {
        const a = V[i * 6 + (e > 0 ? 5 : 0)],
          b = V[(i + 1) * 6 + (e > 0 ? 5 : 0)];
        B.bar(a[0] * 0.96, a[1] + 0.7, a[2], b[0] * 0.96, b[1] + 0.7, b[2], 0.05, 0xc9ced2, MET);
        B.bar(a[0] * 0.96, a[1], a[2], a[0] * 0.96, a[1] + 0.7, a[2], 0.04, 0xc9ced2, MET);
      }
  };
  // ---------- причалы
  for (const q of X.piers) {
    const s = Math.sin(q.ry),
      c = Math.cos(q.ry),
      w = q.big ? 2.6 : 1.7,
      y = 1.25;
    at(q.x, SEA, q.z, q.ry);
    B.box(-w, w, y - 0.45, y, -9, q.len, q.big ? 0xb7b0a2 : 0x8f7250, q.big ? CON : WOOD);
    if (q.big) B.box(-w - 5, w + 5, y - 0.45, y, q.len, q.len + 8, 0xb7b0a2, CON);
    for (let z = 2; z < q.len; z += q.big ? 7 : 4) for (const e of [-1, 1]) B.cyl(e * (w - 0.25), z, -9, y - 0.4, q.big ? 0.42 : 0.16, q.big ? 0.42 : 0.15, 8, q.big ? 0x8d877a : 0x5f4a34, q.big ? CON : WOOD, 0);
    lod(1);
    for (let z = 3; z < q.len; z += 7) for (const e of [-1, 1]) B.cyl(e * (w - 0.3), z, y, y + 0.45, 0.13, 0.17, 8, 0x2a2d30, PNT);
    if (q.big)
      for (let z = 6; z < q.len; z += 18) {
        lod(0);
        B.bar(0, y, z, 0, y + 4.2, z, 0.1, 0x23272a, PNT);
        B.box(-0.22, 0.22, y + 4.2, y + 4.45, z - 0.22, z + 0.22, 0xffd9a0, LMP);
      }
    const berth = (u, v, ry, L, kind) => {
      const x = q.x + s * v + c * u,
        z = q.z + c * v - s * u;
      if (hAt(x, z) > SEA - 0.9) return;
      kind ? k.boat(x, SEA + 0.05, z, ry, kind, pick([0xf0ede4, 0x24425f, 0x8a2c22, 0x2f6a5a])) : yacht(x, SEA + 0.05, z, ry, L, pick([0xf4f2ec, 0xf4f2ec, 0x1d2c3c, 0xe8e4da]));
    };
    if (q.big)
      for (const e of [-1, 1])
        for (let v = 17; v < q.len - 3; ) {
          const L = R() < 0.24 ? 0 : 11 + R() * 9;
          if (!L) {
            berth(e * (w + 5.4), v, q.ry + (e * Math.PI) / 2, 0, 1);
            v += 6;
            continue;
          }
          berth(e * (w + 1 + L * 0.47), v + L * 0.13, q.ry + (e * Math.PI) / 2, L, 0);
          v += L * 0.29 + 2.4;
        }
    else for (const [u, v, t] of [[-3.2, 20, 1], [3.1, 28, 2], [-3, 36, 2]]) berth(u, v, q.ry + (R() - 0.5) * 0.2, 0, t);
    if (q.big) berth(0, q.len + 17, q.ry + Math.PI / 2, 30, 0);
  }
  for (const [x, z, a, t] of X.ships) k.boat(x, SEA + 0.08, z, a, t, pick([0xf0ede4, 0x24425f, 0xf0ede4, 0x8a2c22]));
  // ---------- лайнер на рейде
  for (const [x, z, a, q] of X.liner) {
    at(x, SEA, z, a);
    const L = 190 * q,
      W = 14 * q,
      H = 15 * q,
      V = [],
      I = [],
      n = 14;
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        w = W * Math.max(0.02, u < 0.08 ? 0.75 + u * 3.1 : u < 0.72 ? 1 : Math.pow(Math.cos(((u - 0.72) / 0.28) * 1.57), 0.6)),
        t = H * (1 + 0.22 * Math.pow(u, 5));
      for (const [a, b] of [[-1, t], [-0.96, 0.24 * t], [-0.8, -3], [0.8, -3], [0.96, 0.24 * t], [1, t]]) V.push([a * w, b, (u - 0.5) * L]);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) I.push(i * 6 + j, i * 6 + j + 1, i * 6 + j + 6, i * 6 + j + 1, i * 6 + j + 7, i * 6 + j + 6);
    B.mesh(V, I, 0xf3f1ea, PNT);
    B.mesh(V.slice(0, 6), [0, 5, 1, 1, 5, 4, 1, 4, 2, 2, 4, 3], 0xf3f1ea, PNT);
    for (const e of [-1, 1]) B.box(e * W - 0.05, e * W + 0.05, H * 0.3, H * 0.42, -L * 0.44, L * 0.2, 0x1f4f7c, PNT);
    for (let t = 0; t < 7; t++) {
      const y0 = H + t * 3.1 * q,
        w = W * (0.98 - t * 0.045),
        z0 = -L * (0.45 - t * 0.028),
        z1 = L * (0.29 - t * 0.032);
      B.box(-w, w, y0, y0 + 3.1 * q, z0, z1, 0xf5f3ec, PNT);
      for (const e of [-1, 1]) B.box(e * w - 0.06, e * w + 0.06, y0 + 0.9 * q, y0 + 2.3 * q, z0 + 2, z1 - 2, t % 2 ? 0xffd9a0 : 0x1a2b36, t % 2 ? WIN : GLS);
      B.box(-w * 0.94, w * 0.94, y0 + 0.9 * q, y0 + 2.3 * q, z1, z1 + 0.08, 0x1a2b36, GLS);
    }
    const y1 = H + 21.7 * q;
    B.box(-4 * q, 4 * q, y1, y1 + 9 * q, -L * 0.2, -L * 0.12, 0x1f4f7c, PNT);
    B.box(-4.05 * q, 4.05 * q, y1 + 6 * q, y1 + 7.4 * q, -L * 0.2 - 0.1, -L * 0.12 + 0.1, 0xf5f3ec, PNT);
    B.bar(0, y1, L * 0.1, 0, y1 + 13 * q, L * 0.08, 0.6, 0xf5f3ec, PNT);
  }
  // ---------- киоски и часовня
  for (const e of PL.S) {
    if (e.t == 'kiosk') {
      const c = e.o.h;
      at(e.x, e.y, e.z, e.ry);
      B.box(-2.2, 2.2, -1.4, 0.12, -1.7, 1.7, 0xa79f90, CON);
      B.box(-2, 2, 0.12, 1.1, -1.5, 1.5, c, PNT);
      for (const [a, b] of [[-1.9, -1.4], [1.9, -1.4], [-1.9, 1.4], [1.9, 1.4]]) B.box(a - 0.08, a + 0.08, 1.1, 2.6, b - 0.08, b + 0.08, 0xefe9dc, PNT);
      B.box(-1.9, 1.9, 1.1, 2.6, -1.45, -1.35, c, PNT);
      B.box(-2.15, 2.15, 1.1, 1.2, 1.4, 1.95, 0xefe9dc, WOOD);
      B.box(-2.3, 2.3, 2.6, 2.95, -1.8, 1.8, c, PNT);
      for (let q = 0; q < 10; q++) {
        const a = -2.4 + q * 0.48;
        B.quad(a, 2.25, 3.0, a + 0.48, 2.25, 3.0, a + 0.48, 2.85, 1.8, a, 2.85, 1.8, q % 2 ? 0xf4efe2 : c, CLO);
        B.quad(a + 0.48, 2.24, 3.0, a, 2.24, 3.0, a, 2.84, 1.8, a + 0.48, 2.84, 1.8, q % 2 ? 0xd9d3c4 : c, CLO);
      }
      B.box(-1.6, 1.6, 1.25, 2.5, -1.3, -1.25, 0xffd39a, WIN);
      lod(1);
      for (let q = 0; q < 7; q++) B.cyl(-1.5 + q * 0.5, 1.7, 1.2, 1.5, 0.08, 0.06, 7, pick([0xd9472e, 0x2f8a5a, 0xe8b52a, 0x3b7ac0]), PNT);
    } else if (e.t == 'chapel') {
      at(e.x, e.y, e.z, e.ry);
      B.box(-2.9, 2.9, -e.deep, 0.3, -4.3, 4.3, 0xa79f90, STN);
      B.box(-2.6, 2.6, 0.3, 4.2, -4, 4, 0xf6f1e4, MAT);
      B.lod(0);
      const n = 12,
        V = [],
        I = [];
      for (let j = 0; j <= 5; j++) for (let i = 0; i <= n; i++) V.push([Math.cos((i / n) * TAU) * 2.3 * Math.cos((j / 5) * 1.5), 4.7 + Math.sin((j / 5) * 1.57) * 2.4, Math.sin((i / n) * TAU) * 2.3 * Math.cos((j / 5) * 1.5) - 0.8]);
      for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) I.push(j * (n + 1) + i, (j + 1) * (n + 1) + i, j * (n + 1) + i + 1, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1);
      B.cyl(0, -0.8, 4.2, 4.7, 2.35, 2.35, 12, 0xf6f1e4, MAT, 0);
      B.mesh(V, I, 0x2f6fae, PNT);
      B.box(-0.9, 0.9, 4.2, 6.4, 3.2, 4, 0xf6f1e4, MAT);
      B.box(-0.42, 0.42, 4.7, 5.8, 3.15, 4.05, 0x3a4c5a, MAT);
      for (const [y, a] of [[7.1, 0], [6.4, 3.6]]) (B.bar(0, y, a - (a ? 0 : 0.8), 0, y + 1.1, a - (a ? 0 : 0.8), 0.1, 0xd7b45a, MET), B.bar(-0.32, y + 0.7, a - (a ? 0 : 0.8), 0.32, y + 0.7, a - (a ? 0 : 0.8), 0.1, 0xd7b45a, MET));
      door(0, 4, { roof: 0, c: 0x2f6fae });
      side(1);
      for (const x of [-1.8, 1.2]) pane(x, 1.7, 0.7, 1.4, 2.6, { fr: 0x2f6fae });
      side(3);
      for (const x of [-1.8, 1.2]) pane(x, 1.7, 0.7, 1.4, 2.6, { fr: 0x2f6fae });
      side(0);
    }
  }
  // ---------- зонт с двумя лежаками, четыре раскраски
  const PAL = [
    [0xd9472e, 0xf4efe2],
    [0x2f7fb0, 0xf4efe2],
    [0xe8b52a, 0xf4efe2],
    [0x2f8a72, 0xf4efe2],
  ];
  PAL.forEach(([a, b], q) =>
    list(
      form(b_ => {
        b_.cyl(0, 0, -0.5, 2.35, 0.035, 0.03, 6, 0xe9e4d8, PNT, 0);
        for (let i = 0; i < 8; i++) {
          const u = (i / 8) * TAU,
            v = ((i + 1) / 8) * TAU,
            r = 1.45,
            p = [Math.cos(u) * r, 1.92, Math.sin(u) * r],
            t = [Math.cos(v) * r, 1.92, Math.sin(v) * r];
          b_.quad(...t, ...p, 0, 2.42, 0, 0, 2.42, 0, i % 2 ? a : b, CLO);
          b_.quad(...p, ...t, 0, 2.4, 0, 0, 2.4, 0, i % 2 ? a : b, CLO);
        }
        for (const e of [-1, 1]) {
          b_.box(e * 1.05 - 0.32, e * 1.05 + 0.32, 0.26, 0.34, -0.7, 0.75, 0xf4efe2, CLO, 31);
          b_.quad(e * 1.05 + 0.32, 0.34, -0.7, e * 1.05 - 0.32, 0.34, -0.7, e * 1.05 - 0.32, 0.82, -1.15, e * 1.05 + 0.32, 0.82, -1.15, 0xf4efe2, CLO);
          b_.quad(e * 1.05 - 0.32, 0.34, -0.7, e * 1.05 + 0.32, 0.34, -0.7, e * 1.05 + 0.32, 0.82, -1.15, e * 1.05 - 0.32, 0.82, -1.15, a, CLO);
          for (const f of [-0.6, 0.65]) b_.box(e * 1.05 - 0.3, e * 1.05 + 0.3, -0.1, 0.26, f - 0.03, f + 0.03, 0x9a7a54, WOOD, 51);
        }
      }),
      X.umb.filter(u => u[4] == q).map(u => M4(u[0], u[1], u[2], u[3])),
      null,
      300,
    ),
  );
  // ---------- виноград: кусок ряда пять метров, два столбика, проволока, листва
  list(
    form(b_ => {
      for (const x of [-2.4, 0]) b_.box(x - 0.04, x + 0.04, -0.4, 1.55, -0.04, 0.04, 0x8a7458, WOOD, 51);
      const r = (() => {
        let s = 7;
        return () => ((s = (s * 16807) % 2147483647) / 2147483647);
      })();
      for (let i = 0; i < 6; i++) {
        const x = -2.1 + i * 0.84,
          w = 0.62 + r() * 0.2,
          y = 0.42 + r() * 0.12,
          h = 0.85 + r() * 0.25,
          c = [0x5b7a2e, 0x4d6c28, 0x6b8636][i % 3];
        b_.leaf(x, y, (r() - 0.5) * 0.12, w, h, c, 3, r());
        b_.leaf(x + 0.4, y - 0.1, 0, 0.5, h * 0.8, c, 2, r() * 2);
      }
    }),
    X.rows.map(([x, z]) => {
      const h0 = hAt(x - 2.5, z),
        h1 = hAt(x + 2.5, z);
      return new T.Matrix4().makeRotationZ(Math.atan2(h1 - h0, 5)).setPosition(x, (h0 + h1) / 2 - 0.05, z);
    }),
    null,
    230,
  );
  // ---------- ветряки: башня в общей сетке, винт крутится
  for (const [x, y, z, a] of X.turb) {
    at(x, y, z, a);
    B.cyl(0, 0, -3, 0.6, 3.6, 3.4, 16, 0xb7b0a2, CON);
    B.cyl(0, 0, 0.6, 62, 1.9, 1.05, 18, 0xf0efeb, PNT, 0);
    B.box(-1.25, 1.25, 61.4, 64, -4.2, 2.4, 0xf0efeb, PNT);
    B.cylZ(0, 62.7, 2.4, 3.6, 1.1, 14, 0xe4e3df, PNT);
    B.box(-0.2, 0.2, 64, 64.4, -3.4, -3, 0xff2a1a, NEO);
  }
  const rot = form(b_ => {
      for (let q = 0; q < 3; q++) {
        const a = (q / 3) * TAU,
          c = Math.cos(a),
          s = Math.sin(a),
          p = (u, v, w) => [c * u - s * v, s * u + c * v, w];
        for (let i = 0; i < 5; i++) {
          const u0 = 0.8 + i * 5.8,
            u1 = u0 + 5.8,
            w0 = [1.1, 1.75, 1.35, 1.0, 0.7][i],
            w1 = [1.75, 1.35, 1.0, 0.7, 0.18][i],
            z0 = 0.5 - i * 0.07,
            z1 = z0 - 0.07;
          b_.quad(...p(u0, -w0 * 0.3, z0), ...p(u1, -w1 * 0.3, z1), ...p(u1, w1 * 0.7, z1 - 0.22), ...p(u0, w0 * 0.7, z0 - 0.3), 0xf3f2ee, PNT);
          b_.quad(...p(u0, w0 * 0.7, z0 - 0.34), ...p(u1, w1 * 0.7, z1 - 0.26), ...p(u1, -w1 * 0.3, z1 - 0.06), ...p(u0, -w0 * 0.3, z0 - 0.08), 0xf3f2ee, PNT);
        }
      }
      b_.cylZ(0, 0, -0.2, 1.3, 0.75, 12, 0xe4e3df, PNT);
    }),
    spin = X.turb.map(([x, y, z, a, f]) => {
      const m = new T.Mesh(rot, mat);
      m.position.set(x + Math.sin(a) * 3.6, y + 62.7, z + Math.cos(a) * 3.6);
      m.rotation.set(0, a, f, 'YXZ');
      add(m, 1, 0);
      m.matrixAutoUpdate = true;
      return m;
    });
  let t0 = 0;
  void rect;
  void lerp;
  return cam => {
    const t = performance.now() / 1000,
      dt = Math.min(0.1, t - t0);
    t0 = t;
    for (const m of spin) if (Math.hypot(m.position.x - cam.x, m.position.z - cam.z) < 2600) ((m.visible = true), (m.rotation.z -= dt * 1.15), m.updateMatrix());
    else m.visible = false;
  };
}
