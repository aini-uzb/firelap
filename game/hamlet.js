// Постройки открытой карты: деревня с церковью, фермы, усадьбы среди лаванды, лагерь, причалы, маяк, каменный мост, столбы с проводами, посты у трассы.
// plan() расставляет всё на числах (до деревьев, чтобы они не росли сквозь дома), сама hamlet() строит: крупное и мелкое одной сеткой (block.js), сбиваемое отдельными списками.
import * as T from 'three';
import { RICH, LITE } from './gfx.js';
import { Block, blockMat, K } from './block.js';
import { kit } from './cottage.js';
import { tunnel, truss } from './tunnel.js';
import * as coast from './coast.js';
import * as desert from './desert.js';
import * as tash from './tash.js';
import * as fan from './fan.js';
import * as dry from './dry.js';
import * as salt from './salt.js';
import { forkWalls } from './forkroad.js';
import { HALF, frame, rng, clamp, lerp } from './sim.js';
const { MAT, MET, PNT, CLO, LMP, NEO, WOOD, STN, CON } = K;
const WALL = [0xefe6d2, 0xe8d9b8, 0xf0ece2, 0xe2c69a, 0xd9b9a0, 0xc9d0bd, 0xe6cfc0],
  CLAY = [0x7d4a3a, 0x70413a, 0x86553f, 0x64392f, 0x7a5d48],
  SLATE = [0x5d6468, 0x4f565b, 0x6a625c],
  SHUT = [0x3f5f4a, 0x2f4a63, 0x7a2f28, 0x5b4632, 0x4a6a78];
// какие дома где стоят
const homes = {
  village(R, P) {
    const v = R(),
      st = v < 0.42 ? 'half' : v < 0.76 ? 'plas' : 'chal',
      gb = R() < 0.42,
      sl = R() < 0.25;
    return {
      st,
      gb,
      w: gb ? 8.4 + R() * 1.6 : 9.5 + R() * 4,
      d: gb ? 10 + R() * 3 : 8.6 + R() * 1.6,
      n: R() < 0.16 ? 3 : 2,
      pit: st == 'chal' ? 0.62 : 0.95 + R() * 0.2,
      wall: P(WALL),
      roof: P(sl ? SLATE : CLAY),
      rm: sl ? K.SLT : K.TIL,
      sh: st == 'half' && R() < 0.5 ? 0 : P(SHUT),
      box: 1,
      bal: st == 'chal' || R() < 0.12,
      dorm: R() < 0.4,
    };
  },
  farm: (R, P) => ({ st: 'plas', w: 13, d: 9, n: 2, pit: 0.9, wall: 0xf0ece2, roof: P(CLAY), sh: 0x3f5f4a, box: 1, dorm: 1 }),
  stone: (R, P) => ({ st: 'stone', w: 14 + R() * 4, d: 8.4, n: 2, pit: 0.5, wall: P([0xcdb893, 0xc4ae88, 0xd6c5a4]), roof: P([0x8d6148, 0x835641, 0x96705a]), sh: P([0x7f8fb5, 0x8a9bbd, 0x6f86a0]), box: 1, tim: 0x6a5138 }),
  chalet: (R, P) => ({ st: 'chal', w: 10 + R() * 2.5, d: 9.4, n: 2, pit: 0.6, wall: 0xf0ece2, roof: P(SLATE), rm: K.SLT, sh: P(SHUT), box: 1, bal: 1, wood: P([0x7b5636, 0x6a4830, 0x8a6240]) }),
};
// c: дорога, рельеф и clear, куда складываем круги без деревьев
function plan(c) {
  const { trk, hAt, dAt, L, SEA, clear, K: GK, kc, R } = c,
    S = [],
    poles = [],
    lamps = [],
    P = a => a[(R() * a.length) | 0],
    Z = Object.fromEntries(trk.zones.map(z => [z.id, z])),
    fr = s => frame(trk, s, {}),
    wd = (f, sd) => (sd > 0 ? f.wl : f.wr),
    // точка в off метрах за оградой, лицом к дороге
    spot = (s, sd, off) => {
      const f = fr(s),
        d = sd * (wd(f, sd) + off);
      return { x: f.x + f.tz * d, z: f.z - f.tx * d, y: f.y, ry: Math.atan2(-sd * f.tz, sd * f.tx), d, f };
    },
    // самое низкое и самое высокое место под постройкой
    foot = (x, z, ry, a, b) => {
      const s = Math.sin(ry),
        q = Math.cos(ry);
      let lo = 1e9,
        hi = -1e9;
      for (const [i, j] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
        [0, 0],
      ]) {
        const h = hAt(x + q * a * i + s * b * j, z - s * a * i + q * b * j);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
      return [lo, hi];
    },
    // стены двух домов входят друг в друга: длинные дома на повороте кругами не проверить
    into = (p, a, b, q) => {
      const s = Math.sin(q.ry - p.ry),
        c = Math.cos(q.ry - p.ry),
        out = (r, w, l, W, L) => {
          const x = q.x - p.x,
            z = q.z - p.z;
          return Math.abs(x * Math.cos(r) - z * Math.sin(r)) > w + W * Math.abs(c) + L * Math.abs(s) || Math.abs(x * Math.sin(r) + z * Math.cos(r)) > l + W * Math.abs(s) + L * Math.abs(c);
        };
      return !out(p.ry, a, b, q.a, q.b) && !out(q.ry, q.a, q.b, a, b);
    },
    // поставить: a, b половины по осям дома, m сколько перепада терпим
    put = (t, p, a, b, o = {}) => {
      const r = Math.hypot(a, b);
      if (!o.free && dAt(p.x, p.z) < Math.abs(p.d) - b - 2) return null; // там уже другая ветка дороги
      if (S.some(q => Math.hypot(q.x - p.x, q.z - p.z) < Math.max(r, q.r) + Math.min(r, q.r) * 0.62 + (o.gap ?? 1))) return null;
      if (trk.land.own && S.some(q => q.t != '-' && into(p, a, b, q))) return null;
      const [lo, hi] = foot(p.x, p.z, p.ry, a, b);
      if (hi - lo > (o.m ?? 3.2) || lo < SEA + 0.8) return null;
      const e = { t, x: p.x, z: p.z, y: hi + 0.12, ry: p.ry, a, b, r, deep: hi - lo + 1.6, o };
      S.push(e);
      clear.push([p.x, p.z, r + (o.out ?? 3)]);
      // двор: утоптанная земля вокруг
      if (o.yard)
        for (let i = -3; i <= 3; i++)
          for (let j = -3; j <= 3; j++) {
            const d = Math.hypot(i * 5, j * 5),
              g = kc(p.x + i * 5, p.z + j * 5) * 4 + 3;
            if (d < r + o.yard) GK[g] = Math.max(GK[g], 200 * clamp((r + o.yard - d) / 4, 0, 1));
          }
      return e;
    },
    house = (p, k, o = {}) => {
      const h = { ...(homes[k] || coast.homes[k])(R, P), ...o.h };
      return put('house', p, h.w / 2 + 0.6, h.d / 2 + 0.6, { yard: 3, m: 3.4, ...o, h });
    };
  // ---------- деревня: дома по обе стороны, церковь посередине, второй ряд выше
  if (Z.village) {
    const z = Z.village,
      s0 = z.s0 + 66,
      s1 = z.s0 + z.len - 60;
    // церковь там, где у середины улицы ровнее всего
    const kirk = [];
    for (let u = 0.28; u < 0.72; u += 0.02)
      for (const sd of [1, -1])
        for (const o of [22, 26, 31]) {
          const p = spot(lerp(s0, s1, u), sd, o),
            [lo, hi] = foot(p.x, p.z, p.ry, 7, 17);
          kirk.push([hi - lo + Math.abs(u - 0.48) * 6, p]);
        }
    kirk.sort((a, b) => a[0] - b[0]);
    for (const q of kirk) if (put('church', q[1], 7, 17, { m: 9, out: 5, yard: 6 })) break;
    for (const sd of [1, -1])
      for (let s = s0 + R() * 5; s < s1; ) {
        const h = homes.village(R, P),
          e = house(spot(s + h.w / 2, sd, 5.4 + R() * 2 + h.d / 2), 'village', { h, gap: 0.6, m: 4.5, out: 2 });
        s += e ? h.w + 3.2 + R() * 4.5 : 5;
      }
    for (const sd of [1, -1])
      for (let s = s0 + 12; s < s1; s += 9 + R() * 5) if (house(spot(s, sd, 26 + R() * 7), 'village', { gap: 3, m: 5.5 })) s += 12;
    for (let s = s0 - 12, q = 0; s < s1 + 12; s += 27, q++) lamps.push([s, q % 2 ? 1 : -1, 1]);
  }
  // ---------- фермы
  const farm = (s, sd) => {
    if (!put('barn', spot(s, sd, 24), 9.5, 7, { m: 4.5, yard: 8, h: { c: R() < 0.7 ? 0x8a2c22 : 0x6f7a62, w: 16 + R() * 3 } })) return 0;
    for (const e of [34, -34, 42]) if (house(spot(s + e, sd, 20), 'farm')) break;
    for (const [e, o] of [
      [-46, 46],
      [58, 52],
      [12, 74],
    ])
      if (put('mill', spot(s + e, sd, o), 4, 4, { m: 4, out: 9 })) break;
    return 1;
  };
  for (const u of Z.field ? [0.2, 0.62] : []) for (let q = 0, ok = 0; q < 12 && !ok; q++) ok = farm(Z.field.s0 + Z.field.len * u + (q >> 1) * 22, q % 2 ? 1 : -1);
  if (Z.farm) for (const u of [0.13, 0.42, 0.7, 0.92]) for (let q = 0, ok = 0; q < 12 && !ok; q++) ok = farm(Z.farm.s0 + Z.farm.len * u + (q >> 1) * 22, q % 2 ? 1 : -1);
  // ---------- усадьбы среди лаванды
  if (Z.lavender)
    for (const u of [0.2, 0.5, 0.82])
      for (let q = 0, ok = 0; q < 10 && !ok; q++) {
        const s = Z.lavender.s0 + Z.lavender.len * u + (q >> 1) * 20,
          sd = q % 2 ? 1 : -1;
        ok = !!house(spot(s, sd, 19), 'stone', { m: 3, yard: 6 });
        if (ok) house(spot(s + 21, sd, 27), 'stone', { h: { w: 9, n: 1, d: 7 } });
      }
  // ---------- лагерь, домики в лесу, у берёз и на горе: n штук в случайных местах участка
  const few = (z, n, f, a = 0.05, b = 0.95) => {
    if (z) for (let q = 0, k = 0; q < n * 14 && k < n; q++) k += f(z.s0 + z.len * lerp(a, b, R()), R() < 0.5 ? 1 : -1) ? 1 : 0;
  };
  few(Z.camp, 9, (s, sd) => put('cabin', spot(s, sd, 13 + R() * 26), 4.8, 5.6, { yard: 3, h: { c: P([0x7c5838, 0x8a6440, 0x6a4a30]), roof: P([0x4b5a4a, 0x5b4636, 0x5d6468]), sh: P(SHUT) } }));
  few(Z.camp, 8, (s, sd) => put('van', spot(s, sd, 9 + R() * 16), 3, 3, { yard: 2, m: 1.2, out: 2, h: P([0x3f8f8a, 0xc85a32, 0x3b6ea8, 0xd9a520]) }));
  few(Z.camp, 16, (s, sd) => {
    const p = spot(s, sd, 8 + R() * 22);
    p.ry += (R() - 0.5) * 1.6;
    return put('tent', p, 1.6, 2, { m: 1.1, out: 1.6, gap: 0.5, h: P([0xd8622a, 0x2f7a8a, 0xd9a520, 0x4a7a3a, 0xb5383a]) });
  });
  const cab = (s, sd) => put('cabin', spot(s, sd, 14 + R() * 14), 4.8, 5.6, { yard: 3, gap: 60, h: { c: P([0x7c5838, 0x6a4a30]), roof: P([0x4b5a4a, 0x5b4636]), sh: P(SHUT) } });
  const own = whose(c.D),
    X = own?.plan({ ...c, S, Z, P, fr, wd, spot, foot, put, house, few, lamps, poles });
  if (!own) few(Z.pine, 4, cab);
  few(Z.birch, 3, cab);
  few(Z.birch, 4, (s, sd) => house(spot(s, sd, 18 + R() * 10), 'chalet', { gap: 40 }));
  few(Z.mount, 5, (s, sd) => house(spot(s, sd, 17 + R() * 10), 'chalet', { gap: 24, m: 5.5 }));
  const rest = (s, sd) => house(spot(s, sd, 20 + R() * 18), 'farm', { gap: 50, h: { wall: P(WALL) } });
  if (!own) {
    few(Z.start, 3, rest, 0.08, 0.36);
    few(Z.start, 2, rest, 0.64, 0.94);
  }
  few(Z.pinia || Z.pine, 1, (s, sd) => put('tower', spot(s, sd, 30), 3, 3, { m: 3, out: 6 }));
  few(Z.heath, 1, (s, sd) => put('tower', spot(s, sd, 18), 3, 3, { m: 4, out: 8 }));
  // мачта на самом высоком месте карты, подальше от дороги
  if (c.D.kin != 'red' && !c.D.lamp) {
    const [mx, mz] = trk.land.mid,
      [ex, ez] = trk.land.size.map(v => v / 2 - 200);
    let b = null;
    for (let x = mx - ex; x < mx + ex; x += 24)
      for (let z = mz - ez; z < mz + ez; z += 24) {
        const h = hAt(x, z),
          d = c.farD(x, z);
        if ((!b || h > b[2]) && d > 46 && d < 420) b = [x, z, h];
      }
    if (b) put('mast', { x: b[0], z: b[1], ry: 0.4 }, 4, 4, { m: 9, out: 14, free: 1 });
  }
  // ---------- берега: причалы, лодочные домики, лодки на воде
  const quay = [],
    beach = (s, sd) => {
      const f = fr(s);
      for (let o = wd(f, sd) + 5; o < 190; o++) {
        const x = f.x + f.tz * o * sd,
          z = f.z - f.tx * o * sd;
        if (hAt(x, z) < SEA + 0.1) return dAt(x, z) > o - 6 ? { x, z, o: o - wd(f, sd), s, sd } : null;
      }
      return null;
    };
  for (const [id, n, gap] of [
    ['shore', 5, 190],
    ['lake', 8, 210],
  ])
    if (Z[id])
      for (let s = Z[id].s0 + 60, k = 0; s < Z[id].s0 + Z[id].len - 60 && k < n; s += 12)
        for (const sd of [1, -1]) {
          const b = beach(s, sd);
          if (!b || quay.some(q => Math.hypot(q.x - b.x, q.z - b.z) < gap)) continue;
          // мостки ведут туда, где глубже
          let best = null;
          for (let q = 0; q < 16; q++) {
            const a = (q / 16) * 6.2832,
              h = hAt(b.x + Math.sin(a) * 26, b.z + Math.cos(a) * 26);
            if (!best || h < best[1]) best = [a, h];
          }
          if (best[1] > SEA - 1.4) continue;
          b.ry = best[0];
          quay.push(b);
          k++;
          clear.push([b.x + Math.sin(b.ry) * 8, b.z + Math.cos(b.ry) * 8, 16]);
          // домик на сухом месте между дорогой и водой
          if (b.o > 21) put('cabin', spot(s + 9, sd, b.o - 13), 4.8, 5.6, { free: 1, yard: 3, m: 3.4, h: { c: P([0x9a4a38, 0x4f6f78, 0x7c5838]), roof: 0x5d6468, sh: 0xe9e4d8 } });
        }
  const sail = [];
  for (const [id, n] of [
    ['lake', 16],
    ['shore', 24],
  ])
    if (Z[id])
      for (let q = 0; q < 400 && sail.length < n; q++) {
        const f = fr(Z[id].s0 + R() * Z[id].len),
          d = (R() < 0.5 ? 1 : -1) * (34 + R() * 210),
          x = f.x + f.tz * d,
          z = f.z - f.tx * d;
        if (hAt(x, z) > SEA - 2 || dAt(x, z) < 30 || sail.some(e => Math.hypot(e[0] - x, e[1] - z) < 26)) continue;
        sail.push([x, z, R() * 6.28, R() < 0.62 ? 1 : 2]);
      }
  // маяк на отмели у моста, фонари на мосту
  const br = c.D.kin != 'red' && trk.bridges[0];
  if (br) {
    let b = null;
    for (let s = br.s0 - 120; s < br.s1 + 160; s += 10)
      for (const sd of [1, -1])
        for (const o of [34, 46, 60]) {
          const p = spot(s, sd, o),
            h = hAt(p.x, p.z);
          if (h < SEA + 1.5 && h > SEA - 3.6 && dAt(p.x, p.z) > 30 && (!b || Math.abs(h - SEA + 1.2) < b[1])) b = [p, Math.abs(h - SEA + 1.2)];
        }
    if (b) S.push({ t: 'beacon', x: b[0].x, z: b[0].z, y: SEA + 0.1, ry: b[0].ry, a: 5, b: 5, r: 7, o: {} });
    for (let s = br.s0 + 11.5; s < br.s1 - 4; s += 34.5) for (const sd of [1, -1]) lamps.push([s, sd, 0.42, 1]);
  }
  // ---------- столбы с проводами
  for (const [id, sd, off] of [
    ['farm', -1, 15],
    ['village', 1, 19],
    ['birch', 1, 13],
    ['lavender', -1, 13],
    ['camp', 1, 12],
    ...(X?.poles || []),
  ]) {
    const z = Z[id];
    if (!z) continue;
    let run = [];
    for (let s = z.s0 + 20; ; s += 43) {
      let p = null;
      if (s < z.s0 + z.len - 10)
        for (const o of [0, 5, -4, 10]) {
          const q = spot(s, sd, off + o),
            h = hAt(q.x, q.z);
          if (h < SEA + 0.8 || dAt(q.x, q.z) < 12 || Math.abs(h - q.y) > 9 || S.some(e => Math.hypot(e.x - q.x, e.z - q.z) < e.r + 1.5)) continue;
          p = [q.x, h, q.z];
          break;
        }
      const l = run[run.length - 1];
      if (p) {
        clear.push([p[0], p[2], 3.6]);
        if (l) for (const u of [0.2, 0.4, 0.6, 0.8]) clear.push([lerp(l[0], p[0], u), lerp(l[2], p[2], u), 3]);
        run.push(p);
        continue;
      }
      if (run.length > 1) poles.push(run);
      run = [];
      if (s >= z.s0 + z.len - 10) break;
    }
  }
  // ---------- тюки на стерне и у полей: их можно сбить
  const bales = [];
  for (const [id, n] of [
    ['farm', 90],
    ['lavender', 110],
    ['field', 80],
  ])
    if (Z[id])
      for (let q = 0; q < 900 && bales.length < n; q++) {
        const p = spot(Z[id].s0 + 20 + R() * (Z[id].len - 40), R() < 0.5 ? 1 : -1, R() < 0.4 ? 1.7 + R() * 4.5 : 8 + R() * 90),
          k = kc(p.x, p.z) * 4;
        if (GK[k + 1] + GK[k + 2] > 90 || hAt(p.x, p.z) < SEA + 1 || dAt(p.x, p.z) < Math.abs(p.d) - 2) continue;
        const h = foot(p.x, p.z, 0, 1, 1);
        if (h[1] - h[0] > 0.7 || S.some(e => Math.hypot(e.x - p.x, e.z - p.z) < e.r + 2) || bales.some(e => Math.hypot(e[0] - p.x, e[2] - p.z) < 5)) continue;
        bales.push([p.x, (h[0] + h[1]) / 2 - 0.05, p.z, R() * 3.14]);
        clear.push([p.x, p.z, 2]);
      }
  // стоит ли здесь дом: туда вылетевшую машину не пускаем
  const hit = (x, z, m = 1) =>
    S.some(e => {
      const dx = x - e.x,
        dz = z - e.z;
      if (dx * dx + dz * dz > (e.r + 2) ** 2) return false;
      const s = Math.sin(e.ry),
        q = Math.cos(e.ry);
      return Math.abs(q * dx - s * dz) < e.a + m && Math.abs(s * dx + q * dz) < e.b + m;
    });
  return { S, poles, lamps, bales, quay, sail, hit, X, trees: X?.trees };
}
// что своё у карты: побережье и каньон
const OWN = { sea: coast, red: desert, tash, fan, dry, salt },
  whose = D => OWN[D.own ?? D.kin]; // у новой локации свои постройки, у короткого кольца постройки его карты
const cell = (x, z) => Math.floor(x / 150) + ',' + Math.floor(z / 150);
// каменный мост арками: q участок дороги от s0 длиной len
function viaduct(B, trk, q, hAt, SEA) {
  const n = Math.max(1, Math.round(q.len / 23)),
    ls = q.len / n,
    st = 0x9d978a,
    lt = 0xb4ada0,
    fr = s => frame(trk, s, {}),
    pt = (s, d, y) => {
      const f = fr(s);
      return [f.x + f.tz * d, y, f.z - f.tx * d];
    },
    top = (s, d) => {
      const f = fr(s);
      return f.y + f.bank * clamp(d, -9, 9);
    },
    wd = (s, sd) => (sd > 0 ? fr(s).wl : fr(s).wr) + 0.5,
    here = s => {
      const f = fr(s);
      B.set(0, 0, 0, 0, cell(f.x, f.z));
    },
    // четыре точки против часовой при виде со стороны +; для другой стороны порядок обратный
    face = (ok, a, b, c, d, col) => (ok ? B.quad(...a, ...b, ...c, ...d, col, STN) : B.quad(...b, ...a, ...d, ...c, col, STN)),
    arch = k => {
      const a = q.s0 + k * ls + 1.5,
        b = q.s0 + (k + 1) * ls - 1.5;
      let yc = 1e9;
      for (let u = 0; u <= 4; u++) for (const d of [-12, 12]) yc = Math.min(yc, top(lerp(a, b, u / 4), d) - 1.35);
      const rise = clamp(yc - SEA - 0.5, 0.6, (b - a) / 2);
      return { a, b, rise, ys: yc - rise };
    };
  for (let j = 0; j <= n; j++) {
    const s = q.s0 + j * ls,
      yb =
        Math.min(
          ...[-12, 0, 12].map(d => {
            const p = pt(s, d, 0);
            return hAt(p[0], p[2]);
          }),
        ) - 2.5;
    here(s);
    // бык: стенка от дна до полотна и водорезы
    for (const sd of [1, -1]) {
      const a = s - 1.5,
        b = s + 1.5,
        e0 = wd(a, sd) * sd,
        e1 = wd(b, sd) * sd,
        em = (wd(s, sd) + 1.7) * sd,
        yw = Math.max(SEA + 1.4, Math.min(j ? arch(j - 1).ys : 1e9, j < n ? arch(j).ys : 1e9) + 0.5),
        r = sd < 0;
      face(r, pt(a, e0, yb), pt(b, e1, yb), pt(b, e1, top(b, e1)), pt(a, e0, top(a, e0)), st);
      face(r, pt(a, e0, yb), pt(s, em, yb), pt(s, em, yw), pt(a, e0, yw), lt);
      face(r, pt(s, em, yb), pt(b, e1, yb), pt(b, e1, yw), pt(s, em, yw), lt);
      const [u, v] = sd > 0 ? [pt(b, e1, yw), pt(a, e0, yw)] : [pt(a, e0, yw), pt(b, e1, yw)];
      B.quad(...u, ...pt(s, em, yw), ...v, ...v, lt, STN);
    }
    if (j == n) break;
    const { a, b, rise, ys } = arch(j),
      M = 14,
      mid = (a + b) / 2,
      h = (b - a) / 2,
      cv = (i, k = 0) => {
        const t = Math.PI * (1 - i / M);
        return [mid + (h + k) * Math.cos(t), ys + (rise + k) * Math.sin(t)];
      };
    // щёки быков под пятой арки
    for (const [e, ok] of [
      [a, 0],
      [b, 1],
    ])
      face(ok, pt(e, wd(e, 1), yb), pt(e, -wd(e, -1), yb), pt(e, -wd(e, -1), ys), pt(e, wd(e, 1), ys), st);
    for (let i = 0; i < M; i++) {
      const [s0, y0] = cv(i),
        [s1, y1] = cv(i + 1),
        [p0, h0] = cv(i, 0.85),
        [p1, h1] = cv(i + 1, 0.85);
      for (const sd of [1, -1]) {
        const e0 = wd(s0, sd) * sd,
          e1 = wd(s1, sd) * sd,
          o = 0.09 * sd;
        face(sd < 0, pt(s0, e0, y0), pt(s1, e1, y1), pt(s1, e1, top(s1, e1)), pt(s0, e0, top(s0, e0)), st);
        // клинчатые камни вокруг арки
        face(sd < 0, pt(s0, e0 + o, y0), pt(s1, e1 + o, y1), pt(p1, e1 + o, Math.min(h1, top(s1, e1) - 0.3)), pt(p0, e0 + o, Math.min(h0, top(s0, e0) - 0.3)), i % 2 ? lt : 0xa49d90);
      }
      // свод
      B.quad(...pt(s0, -wd(s0, -1), y0), ...pt(s0, wd(s0, 1), y0), ...pt(s1, wd(s1, 1), y1), ...pt(s1, -wd(s1, -1), y1), 0x8c867a, STN);
    }
  }
  // полотно: тротуар плитами, каменный поясок по краю
  for (let s = q.s0 - 7; s < q.s0 + q.len + 7; s += 3) {
    here(s);
    for (const sd of [1, -1]) {
      const w = wd(s, sd),
        P = (e, d, dy) => pt(e, d * sd, top(e, d * sd) + dy);
      for (const [d0, d1, y0, y1, col] of [
        [HALF - 0.05, HALF + 0.35, -0.04, 0.05, 0xc9c0ae],
        [HALF + 0.35, HALF + 0.55, 0.05, 0.02, 0xc9c0ae],
        [HALF + 0.55, w, 0.02, 0, 0xa39a88],
        [w, w + 0.32, 0, 0, lt],
        [w + 0.32, w + 0.32, 0, -0.4, lt],
        [w + 0.32, w, -0.4, -0.62, lt],
      ])
        face(sd > 0, P(s, d0, y0), P(s + 3, d0, y0), P(s + 3, d1, y1), P(s, d1, y1), col);
    }
  }
}
export function hamlet({ add, split, cells, trk, D, MT, solid, hAt, plan: PL, zone, A }) {
  const SEA = D.sea,
    B = new Block(150),
    R = rng(4711),
    k = kit(B, R),
    L = trk.L,
    mat = blockMat(A, D.lamp ? 1 : 0, RICH),
    M4 = (x, y, z, ry = 0) => new T.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  for (const e of PL.S) {
    if (!k[e.t]) continue; // это поставит своя часть карты
    if (e.t == 'van' || e.t == 'tent') k[e.t](e.x, e.y - 0.1, e.z, e.ry, e.o.h);
    else k[e.t](e.x, e.y, e.z, e.ry, e.t == 'tower' ? 16 : e.t == 'mast' ? 46 : { ...e.o.h, deep: e.deep });
  }
  // ---------- мостки на сваях, в конце площадка; лодки у причалов и на воде
  const hull = [0xb3382a, 0x2f6a8a, 0xe9e4d8, 0x3f6f4a, 0xd9a520],
    deck = [0x9a7d58, 0x8a6c4a, 0xa08560];
  for (const q of PL.quay) {
    const s = Math.sin(q.ry),
      c = Math.cos(q.ry);
    k.at(q.x, SEA, q.z, q.ry);
    B.box(-1.15, 1.15, 0.62, 0.74, -5, 21, 0x8f7250, WOOD);
    B.box(-3.4, 3.4, 0.62, 0.74, 21, 26, 0x8f7250, WOOD);
    for (let z = -3, i = 0; z < 21; z += 3, i++) for (const e of [-1, 1]) B.cyl(e * 1.05, z, -4, e > 0 || i % 2 ? 1.5 : 0.7, 0.13, 0.12, 7, 0x5f4a34, WOOD);
    for (const x of [-3.2, 0, 3.2]) for (const z of [21.2, 25.8]) B.cyl(x, z, -5, 1.6, 0.14, 0.13, 7, 0x5f4a34, WOOD);
    k.lod(1);
    for (let z = -4.9; z < 26; z += 0.42) {
      const w = z < 21 ? 1.2 : 3.45;
      B.box(-w, w, 0.74, 0.77, z, z + 0.36, k.pick(deck), WOOD, 55);
    }
    B.bar(1.05, 1.42, -3, 1.05, 1.42, 18, 0.05, 0x5f4a34, WOOD);
    for (const [u, v, t] of [
      [-2.4, 8, 0],
      [2.5, 13, 0],
      [-2.6, 16.5, 0],
      [5.2, 23, 2],
    ]) {
      const x = q.x + s * v + c * u,
        z = q.z + c * v - s * u;
      if (hAt(x, z) < SEA - 0.5) k.boat(x, SEA + 0.05, z, q.ry + (R() - 0.5) * 0.3, t, k.pick(hull));
    }
  }
  for (const [x, z, a, t] of PL.sail) k.boat(x, SEA + 0.08, z, a, t, k.pick([0xf0ede4, 0x24425f, 0xf0ede4, 0x8a2c22]));
  for (const q of trk.bridges) q.steel ? truss(B, trk, q, hAt, SEA) : viaduct(B, trk, q, hAt, SEA);
  for (const q of trk.tunnels) tunnel(B, trk, q, D.kin == 'red' ? { face: 0xa8694a, trim: 0xc08a64, wall: 0xb08c70, vault: 0x7a5c4a, band: 0xe0a040 } : {});
  if (trk.forks) forkWalls(B, trk, D);
  // ---------- столбы и провода
  for (const run of PL.poles) {
    const tip = run.map((p, i) => {
      const a = run[Math.max(0, i - 1)],
        b = run[Math.min(run.length - 1, i + 1)],
        ry = Math.atan2(b[0] - a[0], b[2] - a[2]);
      k.at(p[0], p[1], p[2], ry);
      B.cyl(0, 0, -1, 9.2, 0.17, 0.12, 8, 0x6a5038, WOOD);
      B.box(-1.25, 1.25, 8.35, 8.5, -0.07, 0.07, 0x5a432e, WOOD);
      for (const e of [-1.12, 0, 1.12]) B.cyl(e, 0, e ? 8.5 : 9.2, e ? 8.75 : 9.45, 0.06, 0.045, 6, 0xd8d4c8, MAT);
      if (i % 4 == 1) B.cyl(0.42, 0, 6.6, 7.6, 0.27, 0.27, 12, 0x8a9094, MET);
      k.lod(1);
      for (const e of [-1, 1]) B.bar(e * 0.95, 8.35, 0, 0, 7.5, 0, 0.07, 0x5a432e, WOOD);
      return [-1.12, 0, 1.12].map(e => [p[0] + Math.cos(ry) * e, p[1] + (e ? 8.75 : 9.45), p[2] - Math.sin(ry) * e]);
    });
    for (let i = 0; i < run.length - 1; i++) {
      B.set(0, 0, 0, 0, cell(run[i][0], run[i][2])).lod(1);
      for (let w = 0; w < 3; w++) {
        const a = tip[i][w],
          b = tip[i + 1][w],
          p = u => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - 3 * u * (1 - u), lerp(a[2], b[2], u)];
        for (let q = 0; q < 6; q++) B.wire(...p(q / 6), ...p((q + 1) / 6), 0.028, 0x1d1f21, MAT);
      }
    }
  }
  // ---------- у самой трассы: посты маршалов, вышки операторов, флаги у старта
  const huts = [],
    go = (s, sd, off) => {
      const f = frame(trk, s, {}),
        d = sd * ((sd > 0 ? f.wl : f.wr) + off),
        x = f.x + f.tz * d,
        z = f.z - f.tx * d;
      return { x, y: hAt(x, z), z, ry: Math.atan2(-sd * f.tz, sd * f.tx), f };
    };
  for (let s = 330, n = 0; s < L - 230; s += 290, n++) {
    const sd = n % 2 ? 1 : -1;
    if (/village|port|town|ghost|alley|modern|sheds/.test(zone(s).id)) continue;
    let p = go(s, sd, 1.9);
    if (trk.solidAt(s) && Math.abs(p.y - p.f.y) < 1.6 && p.y > SEA + 0.6 && !PL.hit(p.x, p.z)) huts.push(M4(p.x, p.y, p.z, p.ry));
    if (n % 3 != 1) continue;
    p = go(s + 60, sd, 9.5);
    if (!trk.solidAt(s + 60) || Math.abs(p.y - p.f.y) > 4 || p.y < SEA + 0.6 || PL.hit(p.x, p.z, 3)) continue;
    k.at(p.x, p.y, p.z, p.ry);
    const c = 0x8f969a;
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) B.bar(i * 1.2, -1.4, j * 1.2, i, 7, j, 0.09, c, MET);
      for (let q = 0; q < 4; q++) {
        B.bar(-1.15, q * 1.75, i * 1.15, 1.1, q * 1.75 + 1.75, i * 1.1, 0.05, c, MET);
        B.bar(i * 1.15, q * 1.75, -1.15, i * 1.1, q * 1.75 + 1.75, 1.1, 0.05, c, MET);
      }
    }
    B.box(-1.4, 1.4, 7, 7.12, -1.4, 1.4, 0x5a6167, MET);
    B.box(-0.25, 0.25, 8.2, 8.65, -0.2, 0.7, 0x1a1c1f, PNT);
    B.bar(0, 7.1, 0, 0, 8.2, 0, 0.08, 0x2a2d30, PNT);
    for (let i = 0; i < 4; i++) (k.side(i), B.box(-1.4, 1.4, 7.4, 8.1, 1.38, 1.42, 0x2f5b86, CLO));
  }
  for (let s = -60; s < 150; s += 14)
    for (const sd of [1, -1]) {
      const p = go(s, sd, sd > 0 ? 12.5 : 15.5),
        y = sd > 0 ? 7 : 7.3;
      k.at(p.x, p.f.y, p.z, p.ry);
      B.bar(0, y, 0, 0, y + 5.4, 0, 0.09, 0xd8dadc, PNT);
      const c = [0xc3121c, 0xf0b51a, 0x143a78, 0x0a7a54][((s + 60) / 14) & 3];
      k.rect(0.05, 1.15, y + 2.6, y + 5.3, 0.02, c, CLO);
      k.side(2);
      k.rect(-1.15, -0.05, y + 2.6, y + 5.3, 0, c, CLO);
    }
  // ---------- сбиваемое: одна форма на весь список
  const form = f => {
      const b = new Block(1e7);
      let g = null;
      f(b);
      b.finish(o => (g = o.geometry), [], mat, [1, 1]);
      return g;
    },
    list = (g, M, kind, far, cols) => {
      if (!M.length) return;
      const r = split(g, mat, M, far, 1, cols); // cols: свой цвет у каждой штуки, форма тогда белая
      if (kind) M.forEach((m, i) => solid.push({ k: kind, m, ref: r[i] }));
    };
  // своё у карты: побережье или каньон
  const live = whose(D)?.build({ B, k, PL, X: PL.X, form, list, M4, hAt, SEA, R, add, mat, trk, MT, solid });
  B.finish(add, cells, mat, [LITE ? 700 : 1500, LITE ? 90 : 190]);
  // чугунный столб с фонарём
  const lamp = form(b => {
      const c = 0x23272a;
      b.cyl(0, 0, -0.4, 0.55, 0.16, 0.12, 10, c, PNT);
      b.cyl(0, 0, 0.55, 3.7, 0.065, 0.05, 8, c, PNT);
      b.cyl(0, 0, 3.7, 3.78, 0.2, 0.2, 10, c, PNT);
      b.cyl(0, 0, 3.78, 4.28, 0.13, 0.2, 6, 0xffd9a0, LMP, 0);
      b.cyl(0, 0, 4.28, 4.55, 0.27, 0.03, 6, c, PNT);
      b.bar(-0.32, 3.45, 0, 0.32, 3.45, 0, 0.04, c, PNT);
    }),
    LM = [[], []];
  for (const [s, sd, off, hard] of PL.lamps) {
    const p = go(s, sd, off);
    LM[hard ? 1 : 0].push(M4(p.x, hard ? p.f.y + p.f.bank * 9 * sd : p.y, p.z, p.ry));
  }
  list(lamp, LM[0], 'post', 520);
  list(lamp, LM[1], null, 700);
  list(
    form(b => {
      b.cylZ(0, 0.8, -0.62, 0.62, 0.86, 18, 0xc9a45a, CLO);
      const ring = z => [[0, 0.8, z], ...Array.from({ length: 19 }, (_, q) => [Math.cos((q / 18) * 6.2832) * 0.85, 0.8 + Math.sin((q / 18) * 6.2832) * 0.85, z])],
        I = Array.from({ length: 18 }, (_, q) => [0, q + 1, q + 2]).flat();
      b.mesh(ring(0.64), I, 0xdcb86c, CLO);
      b.mesh(ring(-0.64), [...I].reverse(), 0xdcb86c, CLO);
    }),
    PL.bales.map(q => M4(...q)),
    'bale',
    420,
  );
  // пост маршала: тумба, навес и табло
  list(
    form(b => {
      b.box(-1.1, 1.1, -0.6, 0.35, -0.8, 0.8, 0x8f8b82, CON);
      b.box(-1.05, 1.05, 0.35, 1.25, 0.74, 0.8, 0xe0621a, PNT);
      for (const e of [-1, 1]) b.box(e - 0.05, e + 0.05, 0.35, 2.6, -0.75, 0.75, 0x4a4f54, PNT);
      b.box(-1.3, 1.3, 2.6, 2.72, -1, 1, 0xe9e4d8, PNT);
      b.box(-1.95, -1.85, 0, 2.5, 0.35, 0.45, 0x2a2d30, PNT);
      b.box(-2.35, -1.45, 2.3, 3, 0.36, 0.5, 0x14181c, PNT);
      b.box(-2.27, -1.53, 2.38, 2.92, 0.5, 0.52, 0x2dff6a, NEO);
    }),
    huts,
    'hut',
    420,
  );
  return live;
}
hamlet.plan = plan;
