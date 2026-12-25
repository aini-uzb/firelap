// Карта «Каньон»: городок старателей с ложными фасадами, мотель и заправка с неоном, ранчо, ветряные насосы, щиты у дороги, каменные арки, столбы-останцы, воздушные шары.
// plan() решает, где что стоит, build() складывает в общие сетки. Вызывает hamlet.js.
import * as T from 'three';
import { K } from './block.js';
import { frame, noise, clamp, lerp } from './sim.js';
const { MAT, MET, PNT, GLS, CLO, LMP, NEO, PIC, WOOD, STN, CON, WIN } = K,
  TAU = Math.PI * 2;
const OLD = [0x9a7a58, 0x86684a, 0xa88a66, 0x7a5c44, 0xb09a7c, 0x8f5a44, 0x6f7f7a, 0xa39a86],
  RUST = [0x7a4a34, 0x8a5a3e, 0x6f6a62, 0x7d5642];
// буквы чёрточками: пары точек в клетке 1 на 1
const FONT = {
  A: [0, 0, 0.5, 1, 0.5, 1, 1, 0, 0.2, 0.4, 0.8, 0.4],
  B: [0, 0, 0, 1, 0, 1, 0.8, 0.9, 0.8, 0.9, 0.8, 0.6, 0.8, 0.6, 0, 0.5, 0, 0.5, 0.95, 0.4, 0.95, 0.4, 0.95, 0.1, 0.95, 0.1, 0, 0],
  D: [0, 0, 0, 1, 0, 1, 0.65, 1, 0.65, 1, 1, 0.7, 1, 0.7, 1, 0.3, 1, 0.3, 0.65, 0, 0.65, 0, 0, 0],
  E: [1, 1, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0.52, 0.75, 0.52],
  G: [1, 0.85, 0.7, 1, 0.7, 1, 0.25, 1, 0.25, 1, 0, 0.75, 0, 0.75, 0, 0.25, 0, 0.25, 0.25, 0, 0.25, 0, 0.75, 0, 0.75, 0, 1, 0.2, 1, 0.2, 1, 0.48, 1, 0.48, 0.55, 0.48],
  H: [0, 0, 0, 1, 1, 0, 1, 1, 0, 0.5, 1, 0.5],
  I: [0.5, 0, 0.5, 1],
  K: [0, 0, 0, 1, 1, 1, 0, 0.42, 0.3, 0.6, 1, 0],
  L: [0, 1, 0, 0, 0, 0, 0.95, 0],
  M: [0, 0, 0, 1, 0, 1, 0.5, 0.35, 0.5, 0.35, 1, 1, 1, 1, 1, 0],
  N: [0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1],
  O: [0.25, 1, 0.75, 1, 0.75, 1, 1, 0.75, 1, 0.75, 1, 0.25, 1, 0.25, 0.75, 0, 0.75, 0, 0.25, 0, 0.25, 0, 0, 0.25, 0, 0.25, 0, 0.75, 0, 0.75, 0.25, 1],
  R: [0, 0, 0, 1, 0, 1, 0.75, 1, 0.75, 1, 1, 0.78, 1, 0.78, 0.75, 0.5, 0.75, 0.5, 0, 0.5, 0.45, 0.5, 1, 0],
  S: [1, 0.85, 0.7, 1, 0.7, 1, 0.3, 1, 0.3, 1, 0, 0.8, 0, 0.8, 0.25, 0.55, 0.25, 0.55, 0.75, 0.45, 0.75, 0.45, 1, 0.22, 1, 0.22, 0.7, 0, 0.7, 0, 0.3, 0, 0.3, 0, 0, 0.15],
  T: [0, 1, 1, 1, 0.5, 1, 0.5, 0],
};
export function plan(c) {
  const { trk, hAt, dAt, SEA, clear, R, Z, P, fr, wd, spot, put, few, S, lamps } = c,
    o = { arches: [], spires: [], balloons: [], barrels: [], wheel: [], poles: [] };
  // ---------- городок: два ряда домов с ложными фасадами, дощатые тротуары
  if (Z.ghost) {
    const z = Z.ghost,
      s0 = z.s0 + 70,
      s1 = z.s0 + z.len - 70,
      names = ['SALOON', 'BANK', 'STORE', 'HOTEL', 'SMITH', 'BARBER', 'GOLD', 'DINER', 'MINE', 'STABLE'];
    let n = 0;
    put('kirk', spot(lerp(s0, s1, 0.62), 1, 24), 4, 8, { m: 5, out: 4, yard: 5 });
    put('tank', spot(lerp(s0, s1, 0.3), -1, 25), 3, 3, { m: 4, out: 4 });
    put('tank', spot(lerp(s0, s1, 0.86), 1, 21), 3, 3, { m: 4, out: 4 });
    for (const sd of [1, -1])
      for (let s = s0 + R() * 6; s < s1; ) {
        const w = 8 + R() * 6,
          d = 9 + R() * 4,
          e = put('saloon', spot(s + w / 2, sd, 4.2 + d / 2 + 2.6), w / 2 + 0.2, d / 2 + 0.2, {
            m: 3.6,
            out: 3,
            gap: 0.2,
            yard: 4,
            h: { w, d, f: 1.6 + R() * 1.9, two: R() < 0.42, c: P(OLD), c2: P(OLD), t: P([0xd8cdb4, 0x5a4634, 0xb9a688]), nm: names[n++ % names.length], por: R() < 0.82 },
          });
        s += e ? w + (R() < 0.3 ? 5 + R() * 6 : 1.2) : 5;
      }
    for (const sd of [1, -1])
      for (let s = s0; s < s1; s += 13 + R() * 12) if (R() < 0.7) put('shack', spot(s, sd, 27 + R() * 16), 3.6, 3, { m: 3.6, out: 2.5, gap: 4, yard: 2, h: P(OLD) });
    for (let q = 0; q < 34; q++) {
      const p = spot(lerp(s0, s1, R()), R() < 0.5 ? 1 : -1, 1.6 + R() * 1.2);
      if (!S.some(e => Math.hypot(e.x - p.x, e.z - p.z) < 3)) o.barrels.push([p.x, hAt(p.x, p.z), p.z, R() * 6]);
    }
    for (let s = s0 - 10, q = 0; s < s1 + 12; s += 31, q++) lamps.push([s, q % 2 ? 1 : -1, 1.1]);
  }
  // ---------- мотель, заправка, закусочная
  if (Z.motel) {
    const z = Z.motel;
    let k = 0;
    for (let q = 0; q < 26 && k < 3; q++) {
      const s = z.s0 + z.len * (0.12 + 0.028 * q),
        t = ['gas', 'motel', 'diner'][k],
        [a, b, off] = { gas: [15, 10, 14], motel: [22, 7, 24], diner: [9, 6, 15] }[t];
      if (put(t, spot(s, k == 1 ? -1 : 1, off), a, b, { m: 3.4, out: 6, yard: 9, h: {} })) (k++, (q += 5));
    }
  }
  // ---------- ранчо, лачуги, насосы
  const ranch = (s, sd) => {
    if (!put('barn', spot(s, sd, 26), 9.5, 7, { m: 4.5, yard: 9, gap: 40, h: { c: P([0x8a2c22, 0x7d5a40, 0x8f8674]), w: 16 + R() * 3 } })) return 0;
    for (const e of [30, -30, 38]) if (put('home', spot(s + e, sd, 18), 7.5, 5.6, { m: 3, yard: 6, h: P([0xe9dfc9, 0xc9b48e, 0xb9c4bc]) })) break;
    for (const [e, f] of [
      [-14, 48],
      [15, 52],
      [-40, 34],
    ])
      if (put('pump', spot(s + e, sd, f), 2.4, 2.4, { m: 3, out: 4, h: 11 })) break;
    return 1;
  };
  few(Z.plain, 3, ranch, 0.2, 0.95);
  few(Z.cactus, 2, ranch);
  few(Z.wash, 1, ranch);
  for (const [id, n] of [['plain', 3], ['motel', 3], ['cactus', 5], ['mesa', 2], ['ghost', 2], ['river', 2]])
    few(Z[id], n, (s, sd) => put('pump', spot(s, sd, 14 + R() * 26), 2.4, 2.4, { m: 3, out: 4, gap: 60, h: 9 + R() * 4 }));
  for (const [id, n] of [['cactus', 5], ['wash', 3], ['mesa', 3], ['arch', 3], ['river', 3]])
    few(Z[id], n, (s, sd) => put('shack', spot(s, sd, 12 + R() * 20), 3.6, 3, { m: 3, out: 3, gap: 50, yard: 3, h: P(OLD) }));
  // ---------- щиты у дороги: лицом навстречу едущим
  for (const [id, n] of [['start', 3], ['plain', 4], ['motel', 5], ['mesa', 2], ['cactus', 4], ['wash', 2], ['ghost', 1]])
    few(Z[id], n, (s, sd) => {
      const p = spot(s, sd, 7.5 + R() * 6),
        f = p.f;
      if (Math.abs(hAt(p.x, p.z) - p.y) > 3) return null;
      p.ry = Math.atan2(-f.tx, -f.tz) + sd * 0.32;
      return put('bill', p, 4.6, 1.2, { m: 2, out: 2, gap: 70, h: (R() * 32) | 0 });
    });
  // ---------- каменные арки над дорогой и останцы
  const L = trk.L,
    flat = s => Math.abs(frame(trk, s, {}).k || 0) < 0.004;
  for (const [id, u, r] of [['arch', 0.34, 1], ['gate', 0.62, 0.86], ['wash', 0.5, 0.92]])
    if (Z[id])
      for (let q = 0; q < 60; q++) {
        const s = Z[id].s0 + Z[id].len * u + (q % 2 ? 1 : -1) * q * 6,
          a = spot(s, 1, 9 * r),
          b = spot(s, -1, 9 * r);
        if (!trk.solidAt(s) || !flat(s) || trk.ramps?.some(e => Math.abs(e.s - s) < 130)) continue;
        if (dAt(a.x, a.z) < Math.abs(a.d) - 3 || dAt(b.x, b.z) < Math.abs(b.d) - 3) continue;
        if (Math.abs(hAt(a.x, a.z) - a.y) > 9 || Math.abs(hAt(b.x, b.z) - b.y) > 9) continue;
        if (S.some(e => Math.min(Math.hypot(e.x - a.x, e.z - a.z), Math.hypot(e.x - b.x, e.z - b.z)) < e.r + 12)) continue;
        o.arches.push({ s: ((s % L) + L) % L, r, a: [a.x, a.z], b: [b.x, b.z], d: [a.d, b.d] });
        for (const p of [a, b]) {
          S.push({ t: 'none', x: p.x, z: p.z, y: p.y, ry: p.ry, a: 6.4 * r, b: 6.4 * r, r: 8 * r, o: {} });
          clear.push([p.x, p.z, 11 * r]);
        }
        break;
      }
  for (const [id, n] of [['wash', 9], ['arch', 7], ['mesa', 7], ['gate', 5], ['river', 5], ['plain', 4], ['cactus', 4], ['serp', 4]])
    few(Z[id], n, (s, sd) => {
      const p = spot(s, sd, 14 + R() * 60),
        r = 2.2 + R() * 3.4,
        [lo, hi] = c.foot(p.x, p.z, 0, r, r);
      if (dAt(p.x, p.z) < wd(fr(s), sd) + r + 7 || hi - lo > 7 || lo < SEA + 2 || S.some(e => Math.hypot(e.x - p.x, e.z - p.z) < e.r + r + 5)) return null;
      const e = { t: 'none', x: p.x, z: p.z, y: lo, ry: 0, a: r, b: r, r: r * 1.3, o: {} };
      S.push(e);
      clear.push([p.x, p.z, r + 3]);
      o.spires.push([p.x, lo, p.z, r, r * (3.2 + R() * 3.2), R() * 100]);
      return e;
    });
  // ---------- воздушные шары: x, z, выше земли, радиус, раскраска
  for (const [x, z, h, r, q] of [[620, 420, 105, 9, 0], [-330, 1250, 70, 8, 1], [1020, -260, 130, 10, 2], [-1750, 700, 95, 9, 3], [-2050, -300, 65, 8, 4], [2150, 1200, 120, 10, 0], [-950, -1950, 110, 9, 2], [250, -900, 160, 9, 3]])
    o.balloons.push([x, hAt(x, z) + h, z, r, q]);
  o.poles = [['plain', -1, 14], ['motel', 1, 11], ['cactus', -1, 13], ['ghost', 1, 21], ['mesa', 1, 12], ['wash', -1, 12]];
  return o;
}
export function build({ B, k, PL, X, form, list, M4, hAt, R, add, mat, trk, MT }) {
  const { at, side, lod, rect, plank, pane, door, roof, pedim, chim, pick } = k;
  // слово чёрточками: x середина, y низ
  const word = (s, x, y, h, z, w, c, m = PNT) => {
    const cw = h * 0.62,
      gap = h * 0.24,
      W = s.length * cw + (s.length - 1) * gap;
    [...s].forEach((ch, i) => {
      const F = FONT[ch] || [],
        x0 = x - W / 2 + i * (cw + gap);
      for (let q = 0; q < F.length; q += 4) plank(x0 + F[q] * cw, y + F[q + 1] * h, x0 + F[q + 2] * cw, y + F[q + 3] * h, z, w, c, m);
    });
  };
  const make = {
    // дом с ложным фасадом, навес над тротуаром
    saloon(e, h) {
      const { w, d, c, c2, t } = h,
        H = h.two ? 6.2 : 3.6,
        top = H + h.f,
        z = d / 2;
      B.box(-w / 2 - 0.05, w / 2 + 0.05, -e.deep, 0.35, -d / 2, z + 2.5, 0x6a5138, WOOD, 55);
      B.box(-w / 2, w / 2, 0.35, H, -d / 2, z, c2, WOOD, 47);
      // скат назад
      B.quad(-w / 2 - 0.2, H + 1.1, z, w / 2 + 0.2, H + 1.1, z, w / 2 + 0.2, H - 0.05, -d / 2 - 0.4, -w / 2 - 0.2, H - 0.05, -d / 2 - 0.4, pick(RUST), MET);
      for (const s of [-1, 1]) {
        const P = [
          [(s * w) / 2, H, z],
          [(s * w) / 2, H, -d / 2],
          [(s * w) / 2, H + 1.1, z],
        ];
        if (s < 0) P.reverse();
        B.quad(...P[0], ...P[1], ...P[2], ...P[2], c2, WOOD);
      }
      B.quad(w / 2 + 0.2, H + 1.1, z, -w / 2 - 0.2, H + 1.1, z, -w / 2 - 0.2, H - 0.2, -d / 2 - 0.4, w / 2 + 0.2, H - 0.2, -d / 2 - 0.4, 0x4a3828, WOOD);
      // фасад выше крыши
      B.box(-w / 2 - 0.15, w / 2 + 0.15, 0.35, top, z, z + 0.16, c, WOOD);
      B.box(-w / 2 - 0.3, w / 2 + 0.3, top, top + 0.28, z - 0.12, z + 0.42, t, WOOD);
      if (w > 10.5) {
        B.box(-w * 0.24, w * 0.24, top + 0.28, top + 1.1, z - 0.02, z + 0.2, c, WOOD);
        B.box(-w * 0.26, w * 0.26, top + 1.1, top + 1.3, z - 0.1, z + 0.36, t, WOOD);
      }
      const by = H + 0.25,
        bh = Math.min(1.35, h.f - 0.35),
        lh = Math.min(0.85, h.f - 0.8),
        need = h.nm.length * lh * 0.86,
        hh = need > w * 0.8 ? (lh * w * 0.8) / need : lh;
      B.box(-w * 0.42, w * 0.42, by, by + bh, z + 0.16, z + 0.24, 0x3b2c20, WOOD);
      word(h.nm, 0, by + (bh - hh) / 2, hh, z + 0.27, 0.16, 0xf0dfb4);
      const z0 = z + 0.16;
      B.y += 0.35;
      door(0, z0, { roof: 0, w: 1.5, h: 2.1, c: 0x5a3a26, fr: t });
      for (const s of [-1, 1]) {
        pane(s * w * 0.31, 0.75, Math.min(1.7, w * 0.17), 1.35, z0, { fr: t });
        if (h.two) pane(s * w * 0.27, 3.55, 0.95, 1.4, z0, { fr: t, sh: R() < 0.5 ? 0x4f5b4a : 0 });
      }
      B.y -= 0.35;
      for (const i of [1, 3]) {
        side(i);
        for (const x of [-d * 0.2, d * 0.22]) pane(x, 1.2, 0.9, 1.2, w / 2, { fr: t });
      }
      side(0);
      if (h.por) {
        lod(0);
        const y = 3.0;
        B.quad(-w / 2 - 0.2, y, z + 2.6, w / 2 + 0.2, y, z + 2.6, w / 2 + 0.2, y + 0.55, z0, -w / 2 - 0.2, y + 0.55, z0, pick(RUST), MET);
        B.quad(w / 2 + 0.2, y - 0.08, z + 2.6, -w / 2 - 0.2, y - 0.08, z + 2.6, -w / 2 - 0.2, y + 0.47, z0, w / 2 + 0.2, y + 0.47, z0, 0x5a4430, WOOD);
        B.box(-w / 2 - 0.1, w / 2 + 0.1, y - 0.22, y - 0.04, z + 2.3, z + 2.45, t, WOOD);
        const n = Math.max(2, Math.round(w / 3.2));
        for (let q = 0; q <= n; q++) {
          const x = -w / 2 + 0.15 + (q / n) * (w - 0.3);
          B.box(x - 0.08, x + 0.08, 0.35, y - 0.1, z + 2.3, z + 2.46, t, WOOD, 51);
          lod(1);
          for (const s of [-1, 1]) B.bar(x, y - 0.75, z + 2.38, x + s * 0.55, y - 0.2, z + 2.38, 0.07, t, WOOD);
          lod(0);
        }
        lod(1);
        for (const s of [-1, 1]) {
          B.bar((s * w) / 2, 1.2, z + 2.38, s * 0.95, 1.2, z + 2.38, 0.09, t, WOOD);
          for (let x = 1.2; x < w / 2; x += 0.42) B.box(s * x - 0.03, s * x + 0.03, 0.35, 1.2, z + 2.35, z + 2.41, t, WOOD, 51);
        }
        // бочка и скамья у входа
        B.cyl(w * 0.4, z + 1.1, 0.35, 1.2, 0.32, 0.32, 12, 0x7a5a3a, WOOD);
        B.box(-w * 0.42, -w * 0.22, 0.75, 0.83, z + 0.5, z + 0.95, 0x8a6a48, WOOD);
      }
      lod(0);
      if (R() < 0.6) chim(w * 0.3, -d * 0.2, H - 0.5, H + 1.9, 0x8a5a44);
    },
    shack(e, c) {
      const w = 6.4,
        d = 5;
      B.box(-w / 2, w / 2, -e.deep, 2.7, -d / 2, d / 2, c, WOOD, 51);
      pedim(w, d, 2.7, 1.3, c, WOOD);
      roof(w, d, 2.7, 1.3, pick(RUST), MET, { ov: 0.5, og: 0.4, gut: 0, t: 0.1 });
      door(0.4, d / 2, { roof: 0, c: 0x5a4430 });
      pane(-1.9, 1, 0.8, 0.9, d / 2, { fr: 0x5a4634 });
    },
    home(e, c) {
      k.cabin(e.x, e.y, e.z, e.ry, { w: 13, d: 8, c, roof: pick(RUST), rm: MET, deep: e.deep, sh: 0x4a6a78 });
    },
    // дощатая церквушка с колокольней
    kirk(e) {
      const w = 13,
        d = 7,
        c = 0xe6dfcf;
      side(1);
      B.box(-w / 2, w / 2, -e.deep, 0.4, -d / 2, d / 2, 0x8f8778, STN, 55);
      B.box(-w / 2, w / 2, 0.4, 4.6, -d / 2, d / 2, c, WOOD, 51);
      pedim(w, d, 4.6, 3.6, c, WOOD);
      roof(w, d, 4.6, 3.6, 0x6f6a62, K.SLT, { ov: 0.4, og: 0.3, gut: 0 });
      side(0);
      const z = w / 2 + 1.2,
        a = [
          [-1.8, 1.8],
          [1.8, 1.8],
          [1.8, -1.8],
          [-1.8, -1.8],
        ];
      B.box(-1.5, 1.5, -e.deep, 9.4, z - 1.5, z + 1.5, c, WOOD, 55);
      for (let i = 0; i < 4; i++) {
        const p = a[i],
          q = a[(i + 1) % 4];
        B.quad(p[0], 9.4, z + p[1], q[0], 9.4, z + q[1], 0, 14.6, z, 0, 14.6, z, 0x6f6a62, K.SLT);
      }
      B.bar(0, 14.4, z, 0, 16.2, z, 0.12, 0x5a4634, WOOD);
      B.bar(-0.5, 15.5, z, 0.5, 15.5, z, 0.12, 0x5a4634, WOOD);
      B.box(-0.8, 0.8, 6.8, 8.6, z - 1.53, z + 1.53, 0x2a2320, MAT);
      door(0, z + 1.5, { w: 1.4, h: 2.6, roof: 0, c: 0x6a4a34, fr: 0xf0eadc });
      for (const i of [1, 3]) {
        side(i);
        for (const x of [-3.6, 0, 3.6]) pane(x, 1.4, 0.8, 2, d / 2, { fr: 0xf0eadc });
      }
      side(0);
    },
    // водонапорный бак на ногах
    tank(e) {
      const c = 0x7a5a3e;
      for (const i of [-1, 1]) for (const j of [-1, 1]) B.bar(i * 2.2, -e.deep, j * 2.2, i * 1.7, 7, j * 1.7, 0.3, c, WOOD);
      for (let q = 0; q < 4; q++) {
        side(q);
        for (const y of [2.2, 4.6]) B.bar(-2.1, y, 2.05, 2.1, y, 2.05, 0.16, c, WOOD);
        B.bar(-2.1, 0.3, 2.15, 1.9, 4.6, 1.9, 0.12, c, WOOD);
        B.bar(2.1, 0.3, 2.15, -1.9, 4.6, 1.9, 0.12, c, WOOD);
      }
      side(0);
      B.box(-2.5, 2.5, 7, 7.25, -2.5, 2.5, 0x5a4430, WOOD);
      B.cyl(0, 0, 7.25, 11.2, 2.45, 2.35, 18, 0x94704c, WOOD, 0);
      B.cyl(0, 0, 11.2, 12.6, 2.7, 0.1, 18, 0x6f5a48, MET);
      lod(1);
      for (const y of [7.7, 8.8, 9.9, 10.8]) B.cyl(0, 0, y, y + 0.09, 2.47, 2.47, 18, 0x3b3f42, MET, 0);
      B.bar(0, 7.4, 2.4, 0, 5.4, 4.2, 0.22, 0x4a4f54, MET);
    },
    // ветряной насос: башенка, бак, колесо крутится отдельно
    pump(e, h) {
      const c = 0x8f8a80,
        w = u => lerp(1.3, 0.22, u);
      for (const i of [-1, 1]) for (const j of [-1, 1]) B.bar(i * 1.3, -e.deep, j * 1.3, i * 0.22, h, j * 0.22, 0.12, c, MET);
      for (let q = 0; q < 4; q++) {
        side(q);
        for (let r = 0; r < 4; r++) {
          const a = r / 4,
            b = (r + 1) / 4;
          B.bar(-w(a), a * h, w(a), w(b), b * h, w(b), 0.05, c, MET);
          B.bar(w(a), a * h, w(a), -w(b), b * h, w(b), 0.05, c, MET);
        }
      }
      side(0);
      B.quad(0, h - 0.1, -2.6, 0, h - 0.1, -0.7, 0, h + 0.9, -1.0, 0, h + 1.2, -2.8, 0xb5533a, PNT);
      B.quad(0, h - 0.1, -0.7, 0, h - 0.1, -2.6, 0, h + 1.2, -2.8, 0, h + 0.9, -1.0, 0xb5533a, PNT);
      B.bar(0, h + 0.4, 0.5, 0, h + 0.4, -1.2, 0.12, c, MET);
      B.cyl(3.1, 0, -0.8, 1.1, 1.6, 1.6, 18, 0x8a8f92, MET, 0);
      B.cyl(3.1, 0, 0.9, 0.95, 1.55, 1.55, 18, 0x24424a, GLS);
      X.wheel.push([e.x + Math.sin(e.ry) * 0.62, e.y + h + 0.4, e.z + Math.cos(e.ry) * 0.62, e.ry]);
    },
    // щит с картинкой на деревянных ногах
    bill(e, n) {
      for (const x of [-3, 0, 3]) {
        B.box(x - 0.13, x + 0.13, -e.deep, 7.4, -0.35, -0.1, 0x6a5138, WOOD, 51);
        B.bar(x, 3.4, -0.25, x, -0.6, -1.9, 0.16, 0x6a5138, WOOD);
      }
      B.box(-4.5, 4.5, 3.1, 7.2, -0.1, 0.06, 0x5a4634, WOOD, 55);
      // три афиши рядом
      rect(-4.35, 4.35, 3.25, 7.05, 0.07, [0x1b2a48, 0xb8261c, 0x0f5f6c, 0x2b1838][n & 3], PNT);
      for (let q = 0; q < 3; q++) rect(q * 2.86 - 4.1, q * 2.86 - 1.62, 3.32, 6.98, 0.09, 0xffffff, PIC, 'p' + ((n * 3 + q * 5 + (n >> 2)) & 7));
      B.box(-4.6, 4.6, 7.2, 7.34, -0.15, 0.14, 0xb9a688, WOOD);
      B.box(-4.6, 4.6, 2.95, 3.1, -0.15, 0.5, 0x7a5c44, WOOD);
      lod(1);
      for (const x of [-3, -1, 1, 3]) {
        B.bar(x, 7.3, 0, x, 7.7, 1.1, 0.05, 0x2a2d30, PNT);
        B.box(x - 0.22, x + 0.22, 7.58, 7.72, 1, 1.25, 0xffe2ae, LMP);
      }
    },
    // заправка: навес на столбах, колонки, лавка, высокий знак
    gas(e) {
      B.box(-14.5, 14.5, -e.deep, 0.08, -9.5, 9.5, 0x8d8a83, CON, 55);
      for (const x of [-9.5, -1.5]) for (const z of [1.4, 6.4]) B.box(x - 0.22, x + 0.22, 0, 5, z - 0.22, z + 0.22, 0xe9e4d8, PNT, 51);
      B.box(-12, 1, 5, 5.75, -0.4, 8.4, 0xefe9dc, PNT);
      B.box(-12.05, 1.05, 5.2, 5.55, -0.45, 8.45, 0xc8321e, PNT);
      for (const x of [-9.5, -5.5, -1.5]) B.box(x - 0.8, x + 0.8, 4.94, 5, 2.6, 5.2, 0xfff0d2, NEO);
      for (const x of [-8.2, -2.8]) {
        B.box(x - 1.5, x + 1.5, 0.08, 0.28, 3.1, 4.7, 0xb9b3a4, CON);
        for (const q of [-0.8, 0.8]) {
          B.box(x + q - 0.36, x + q + 0.36, 0.28, 1.75, 3.65, 4.15, 0xc8321e, PNT);
          B.box(x + q - 0.3, x + q + 0.3, 1.1, 1.6, 4.15, 4.18, 0xe9f4ff, NEO);
          B.cyl(x + q, 3.9, 1.75, 2.2, 0.26, 0.26, 12, 0xfff0d2, LMP);
        }
      }
      B.box(4, 13.6, 0.08, 4, -7.5, 0.4, 0xe6dcc6, MAT, 55);
      B.box(3.8, 13.8, 4, 4.5, -7.7, 0.7, 0xc8321e, PNT);
      rect(4.6, 9.4, 0.8, 3.2, 0.44, 0xffd9a0, WIN);
      for (const x of [6.2, 7.8]) B.box(x - 0.04, x + 0.04, 0.8, 3.2, 0.44, 0.5, 0xefe9dc, PNT);
      rect(10.4, 11.9, 0.1, 2.5, 0.44, 0x33464e, GLS);
      // знак у дороги
      for (const x of [-13.2, -10]) B.box(x - 0.2, x + 0.2, 0, 11, 8.2, 8.6, 0xb9bcc0, PNT, 51);
      B.box(-14.2, -9, 7.4, 11.4, 8.1, 8.75, 0x1d2430, PNT);
      B.box(-14.35, -8.85, 11.4, 11.6, 8, 8.85, 0xff4a2a, NEO);
      word('GAS', -11.6, 8.2, 2.3, 8.8, 0.3, 0xff5a3a, NEO);
    },
    // мотель: длинный дом с дверями, навес, неон
    motel(e) {
      const w = 42;
      B.box(-w / 2 - 0.4, w / 2 + 0.4, -e.deep, 0.2, -5.5, 6.8, 0x9a958a, CON, 55);
      B.box(-w / 2, w / 2, 0.2, 3.5, -5, 3, 0xe9cfa6, MAT, 55);
      B.box(-w / 2 - 0.7, w / 2 + 0.7, 3.5, 3.9, -5.5, 5.4, 0x2f8a8a, PNT);
      for (let q = 0; q < 8; q++) {
        const x = -w / 2 + 2.7 + q * 5.23,
          lit = R() < 0.6;
        rect(x - 0.5, x + 0.5, 0.22, 2.35, 3.04, [0xd9572e, 0x2f8a8a, 0xe8b52a][q % 3], WOOD);
        rect(x + 0.95, x + 2.75, 0.9, 2.3, 3.04, lit ? 0xffd39a : 0x26343c, lit ? WIN : GLS);
        B.box(x + 0.85, x + 2.85, 0.75, 0.88, 3, 3.16, 0xf4efe2, PNT);
        B.box(x - 0.1, x + 0.1, 2.75, 3, 3.02, 3.2, 0xffd9a0, LMP);
        B.box(x - 1.45, x - 1.3, 0.2, 3.5, 5.05, 5.2, 0xf4efe2, PNT, 51);
      }
      for (let q = 0; q < 4; q++) B.box(-w / 2 + 4 + q * 10.5, -w / 2 + 5.2 + q * 10.5, 3.9, 4.5, -3.4, -2.2, 0x9aa0a4, MET);
      // знак со словом MOTEL, видно с обеих сторон
      const x = w / 2 - 3;
      for (const q of [-1.6, 1.6]) B.box(x + q - 0.16, x + q + 0.16, 0, 12.2, 8.1, 8.4, 0xb9bcc0, PNT, 51);
      B.box(x - 5, x + 5, 7.4, 10.6, 8, 8.55, 0x1a2436, PNT);
      B.box(x - 5.1, x + 5.1, 10.6, 10.78, 7.95, 8.62, 0xff3a8a, NEO);
      B.box(x - 5.1, x + 5.1, 7.22, 7.4, 7.95, 8.62, 0xff3a8a, NEO);
      word('MOTEL', x, 8.15, 1.8, 8.6, 0.24, 0x5ae8ff, NEO);
      side(2);
      word('MOTEL', -x, 8.15, 1.8, -7.95, 0.24, 0x5ae8ff, NEO);
      side(0);
      for (let q = 0; q < 6; q++) {
        const c = Math.cos((q / 6) * TAU) * 0.9,
          s = Math.sin((q / 6) * TAU) * 0.9 + 13.1;
        B.cyl(x + c, 8.27, s, s + 0.3, 0.16, 0.16, 6, 0xffe08a, NEO);
      }
    },
    // закусочная: блестящий вагончик
    diner(e) {
      const w = 16,
        d = 6,
        n = 8,
        p = a => [3 + Math.sin(a) * 1.2, Math.cos(a) * (d / 2 + 0.15)];
      B.box(-w / 2 - 0.4, w / 2 + 0.4, -e.deep, 0.5, -d / 2 - 0.4, d / 2 + 0.4, 0x9a958a, CON, 55);
      B.box(-w / 2, w / 2, 0.5, 1.5, -d / 2, d / 2, 0xc8321e, PNT, 51);
      B.box(-w / 2, w / 2, 1.5, 3, -d / 2, d / 2, 0xd8dcdf, MET, 51);
      for (let q = 0; q < n; q++) {
        const [y0, z0] = p((q / n) * Math.PI),
          [y1, z1] = p(((q + 1) / n) * Math.PI);
        B.quad(-w / 2 - 0.2, y0, z0, w / 2 + 0.2, y0, z0, w / 2 + 0.2, y1, z1, -w / 2 - 0.2, y1, z1, 0xd3d8dc, MET);
        for (const s of [-1, 1]) {
          const P = [
            [s * (w / 2 + 0.2), 3, 0],
            [s * (w / 2 + 0.2), y0, z0],
            [s * (w / 2 + 0.2), y1, z1],
          ];
          if (s < 0) P.reverse();
          B.quad(...P[0], ...P[1], ...P[2], ...P[2], 0xc4c9cd, MET);
        }
      }
      rect(-w / 2 + 0.6, -1.1, 1.65, 2.8, d / 2 + 0.03, 0xffd9a0, WIN);
      rect(1.1, w / 2 - 0.6, 1.65, 2.8, d / 2 + 0.03, 0xffd9a0, WIN);
      for (let q = -6; q <= 6; q++) if (Math.abs(q) > 1) B.box(q * 1.15 - 0.05, q * 1.15 + 0.05, 1.6, 2.85, d / 2, d / 2 + 0.07, 0xb9bec2, MET);
      rect(-0.7, 0.7, 0.55, 2.8, d / 2 + 0.04, 0x2a3a42, GLS);
      B.box(-w / 2 - 0.05, w / 2 + 0.05, 1.42, 1.54, d / 2, d / 2 + 0.08, 0x5ae8ff, NEO);
      B.box(-3.2, 3.2, 4.3, 5.7, 0.2, 0.5, 0x1a2436, PNT);
      word('DINER', 0, 4.55, 0.95, 0.54, 0.14, 0xff4a8a, NEO);
    },
  };
  for (const e of PL.S)
    if (make[e.t]) {
      at(e.x, e.y, e.z, e.ry);
      make[e.t](e, e.o.h);
    }
  // ---------- бочки у домов
  list(
    form(b => {
      b.cyl(0, 0, -0.05, 0.45, 0.27, 0.33, 12, 0x7a5a3a, WOOD, 0);
      b.cyl(0, 0, 0.45, 0.92, 0.33, 0.27, 12, 0x7a5a3a, WOOD);
      for (const y of [0.08, 0.3, 0.6, 0.8]) b.cyl(0, 0, y, y + 0.05, 0.335, 0.335, 12, 0x3b3f42, MET, 0);
    }),
    X.barrels.map(q => M4(...q)),
    X.kindB || null,
    260,
  );
  // ---------- скалы: арка над дорогой и столбы-останцы одной сеткой, краска как у земли
  const P = [],
    I = [],
    norm = v => {
      const l = Math.hypot(...v) || 1;
      return v.map(q => q / l);
    },
    // труба по точкам C с радиусами rad(доля длины) и шумом по поверхности
    tube = (C, rad, n, seed, cap) => {
      const o = P.length / 3,
        m = C.length;
      for (let j = 0; j < m; j++) {
        const a = C[Math.max(0, j - 1)],
          b = C[Math.min(m - 1, j + 1)],
          t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
          s = cap ? [1, 0, 0] : norm([t[2], 0, -t[0]]),
          u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]],
          [rx, ry] = rad(j / (m - 1));
        for (let i = 0; i <= n; i++) {
          const w = ((i % n) / n) * TAU,
            c = Math.cos(w) * rx,
            q = Math.sin(w) * ry,
            x = C[j][0] + s[0] * c + u[0] * q,
            y = C[j][1] + s[1] * c + u[1] * q,
            z = C[j][2] + s[2] * c + u[2] * q,
            f = 0.16 * noise((x + seed) / 5.5, (z + y * 1.3) / 5.5) + 0.1 * noise((x + y) / 2.1, (z - y * 0.7 + seed) / 2.1) + 0.09 * Math.sin(y * 1.7 + noise(x / 9, z / 9) * 5);
          P.push(x + (x - C[j][0]) * f, y + (y - C[j][1]) * f * 0.6, z + (z - C[j][2]) * f);
        }
        if (j)
          for (let i = 0; i < n; i++) {
            const e = o + (j - 1) * (n + 1) + i;
            I.push(e, e + 1, e + n + 1, e + 1, e + n + 2, e + n + 1);
          }
      }
      if (cap) {
        const e = o + (m - 1) * (n + 1),
          t = P.length / 3,
          q = C[m - 1];
        P.push(q[0], q[1] + rad(1)[0] * 0.12, q[2]);
        for (let i = 0; i < n; i++) I.push(e + i, e + i + 1, t);
      }
    };
  for (const q of X.arches) {
    const f = frame(trk, q.s, {}),
      [d0, d1] = q.d,
      r = q.r,
      H = 23 * r,
      n = 34,
      g0 = hAt(...q.a),
      g1 = hAt(...q.b),
      C = Array.from({ length: n + 1 }, (_, i) => {
        const u = i / n,
          a = u * Math.PI,
          d = lerp(d1, d0, 0.5 + 0.5 * Math.cos(a)),
          w = 1.7 * noise(u * 5 + q.s, 3);
        return [f.x + f.tz * d + f.tx * w, lerp(g0, g1, u) - 5 + (H + 5) * Math.pow(Math.sin(a), 0.62), f.z - f.tx * d + f.tz * w];
      });
    tube(
      C,
      u => {
        const e = Math.pow(Math.abs(u * 2 - 1), 1.6);
        return [lerp(3.6, 7.2, e) * r, lerp(3.1, 5.6, e) * r];
      },
      22,
      q.s,
      0,
    );
  }
  for (const [x, y, z, r, h, sd] of X.spires) {
    const n = 16,
      C = Array.from({ length: n + 1 }, (_, i) => [x + noise(i / 6 + sd, 1) * r * 0.35, y - 3 + ((h + 3) * i) / n, z + noise(i / 6 + sd, 7) * r * 0.35]);
    tube(
      C,
      u => {
        // осыпь внизу, шея, шапка из твёрдого камня
        const k = 1.35 - 0.75 * Math.pow(u, 0.6) + 0.12 * Math.sin(u * 21 + sd),
          cap = clamp((u - 0.8) / 0.05, 0, 1) * 0.42 * clamp((1.03 - u) / 0.06, 0.55, 1),
          w = r * Math.max(0.32, k + cap);
        return [w, w];
      },
      14,
      sd,
      1,
    );
  }
  if (I.length) {
    const g = new T.BufferGeometry(),
      n = P.length / 3,
      A = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) A[i * 4] = 99;
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('aR', new T.BufferAttribute(A, 4));
    g.setIndex(I);
    g.computeVertexNormals();
    const m = MT.ground('R');
    m.side = T.DoubleSide;
    add(new T.Mesh(g, m), 1, 1).frustumCulled = false;
  }
  // ---------- шары: одна форма, пять раскрасок
  const BAL = [
      [0xd9382a, 0xf2c12e],
      [0x2f7fc0, 0xf4f0e4],
      [0xe8762a, 0x7a2a6a],
      [0x2f9a72, 0xf2d24a],
      [0xc82a5a, 0xf4f0e4],
    ],
    fly = [];
  BAL.forEach(([a, b], q) => {
    const mine = X.balloons.filter(e => e[4] == q);
    if (!mine.length) return;
    const g = form(b_ => {
      const n = 20,
        m = 12,
        rr = v => (v < 0.62 ? Math.sin((v / 0.62) * 1.571) : 0.24 + 0.76 * Math.pow(Math.max(0, Math.cos(((v - 0.62) / 0.38) * 1.571)), 0.8)),
        yy = v => 1.02 * Math.cos(Math.min(1, v / 0.62) * 1.571) - (v > 0.62 ? ((v - 0.62) / 0.38) * 1.18 : 0),
        p = (ii, jj) => {
          const w = (ii / n) * TAU,
            v = jj / m;
          return [Math.cos(w) * rr(v), yy(v), Math.sin(w) * rr(v)];
        };
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) b_.quad(...p(i + 1, j + 1), ...p(i, j + 1), ...p(i, j), ...p(i + 1, j), j == 5 || j == 6 ? b : i % 4 < 2 ? a : b, CLO);
      for (let i = 0; i < 4; i++) {
        const w = (i / 4) * TAU + 0.78;
        b_.bar(Math.cos(w) * 0.23, -1.14, Math.sin(w) * 0.23, Math.cos(w) * 0.13, -1.62, Math.sin(w) * 0.13, 0.012, 0x3b2c20, WOOD);
      }
      b_.box(-0.12, 0.12, -1.82, -1.6, -0.12, 0.12, 0x9a6a3a, WOOD);
      b_.box(-0.03, 0.03, -1.36, -1.26, -0.03, 0.03, 0xffb04a, NEO);
    });
    for (const [x, y, z, r] of mine) {
      const m = new T.Mesh(g, mat);
      m.position.set(x, y, z);
      m.scale.setScalar(r);
      add(m, 1, 0);
      m.matrixAutoUpdate = true;
      fly.push([m, x, y, z, R() * 6]);
    }
  });
  // колёса насосов
  const wheel = form(b_ => {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU,
          t = ((i + 1) / 16) * TAU,
          c = Math.cos(a),
          s = Math.sin(a),
          p = (u, v, w) => [c * u - s * v, s * u + c * v, w],
          Q = [p(0.5, -0.09, 0.05), p(1.55, -0.2, 0.09), p(1.55, 0.2, -0.09), p(0.5, 0.09, -0.05)];
        b_.quad(...Q.flat(), 0xb9b3a6, MET);
        b_.quad(...[...Q].reverse().flat(), 0xa09a8e, MET);
        b_.bar(c * 1.1, s * 1.1, 0, Math.cos(t) * 1.1, Math.sin(t) * 1.1, 0, 0.04, 0x7a4a34, MET);
      }
      b_.cylZ(0, 0, -0.12, 0.14, 0.16, 8, 0x6f6a62, MET);
    }),
    spin = X.wheel.map(([x, y, z, a]) => {
      const m = new T.Mesh(wheel, mat);
      m.position.set(x, y, z);
      m.rotation.set(0, a, R() * 6, 'YXZ');
      add(m, 1, 0);
      m.matrixAutoUpdate = true;
      return m;
    });
  let t0 = 0;
  return cam => {
    const t = performance.now() / 1000,
      dt = Math.min(0.1, t - t0);
    t0 = t;
    for (const m of spin)
      if ((m.visible = Math.hypot(m.position.x - cam.x, m.position.z - cam.z) < 420)) {
        m.rotation.z -= dt * 2.1;
        m.updateMatrix();
      }
    for (const [m, x, y, z, f] of fly)
      if ((m.visible = Math.hypot(x - cam.x, z - cam.z) < 3200)) {
        m.position.set(x + Math.sin(t * 0.03 + f) * 14, y + Math.sin(t * 0.11 + f) * 5, z + Math.cos(t * 0.026 + f) * 14);
        m.updateMatrix();
      }
  };
}
