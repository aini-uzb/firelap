import { buildCityMap, base as gridBase, ROUTE, HW } from './grid.js';
import { LANDS, pathOf, profile, within, zones } from './lands.js';
import { makeForks, forkSpeeds, forkStep, forkWall, forkAt, midAt, onFork, mouth, level, put, isle, forkTy } from './forks.js';
import { noise, rng } from './noise.js';
import { plan, vAt, decide, WIT } from './brain.js';
// Трасса, физика и соперники. Без зависимостей от графики.
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  lerp = (a, b, t) => a + (b - a) * t,
  sstep = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
export let HALF = 6,
  CITY = 0;
export const STEP = 2;
export { rng, noise };
const CV = ROUTE;
let GR = null;
export const lump = (x, z) => gridBase(x, z);
function cityFine() {
  const o = [],
    n = CV.length,
    add = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        k = Math.max(1, Math.round(l));
      for (let i = 0; i < k; i++) o.push([a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k]);
    };
  let cur = [0, -120];
  for (let i = 0; i < n; i++) {
    const p = CV[(i - 1 + n) % n],
      v = CV[i],
      q = CV[(i + 1) % n],
      R = v[2];
    const A = [p[0] - v[0], p[1] - v[1]],
      B = [q[0] - v[0], q[1] - v[1]],
      a = Math.hypot(...A),
      b = Math.hypot(...B);
    A[0] /= a;
    A[1] /= a;
    B[0] /= b;
    B[1] /= b;
    const th = Math.acos(clamp(A[0] * B[0] + A[1] * B[1], -1, 1)),
      t = R / Math.tan(th / 2),
      s0 = [v[0] + A[0] * t, v[1] + A[1] * t],
      s1 = [v[0] + B[0] * t, v[1] + B[1] * t],
      m = [A[0] + B[0], A[1] + B[1]],
      ml = Math.hypot(...m),
      cd = R / Math.sin(th / 2),
      c = [v[0] + (m[0] / ml) * cd, v[1] + (m[1] / ml) * cd];
    add(cur, s0);
    let a0 = Math.atan2(s0[1] - c[1], s0[0] - c[0]),
      a1 = Math.atan2(s1[1] - c[1], s1[0] - c[0]),
      d = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
    const k = Math.ceil(Math.abs(d) * R);
    for (let j = 0; j < k; j++) {
      const w = a0 + (d * j) / k;
      o.push([c[0] + Math.cos(w) * R, c[1] + Math.sin(w) * R]);
    }
    cur = s1;
  }
  add(cur, [0, -120]);
  return o;
}
const IN_ = 6.6,
  OU = 7.6,
  WA = 22,
  SO = 62,
  WO = 30;
// срезки: вершина, за сколько метров до неё и после, по крыше или сквозь дом
export const BRS = [
  [0, 230, 430, 1],
  [3, 190, 190, 0],
  [5, 210, 430, 1],
  [7, 180, 190, 0],
  [9, 170, 250, 0],
  [14, 170, 500, 0],
  [16, 180, 480, 1],
  [21, 170, 470, 0],
  [26, 170, 345, 1],
  [33, 150, 150, 0],
  [38, 170, 190, 0],
  [40, 200, 430, 0],
  [43, 170, 190, 0],
];
// map: 1 город, иначе имя открытой карты из lands.js
export function buildTrack(map = 'les') {
  const name = map,
    D = LANDS[map] || null;
  if (D) map = 0;
  CITY = map;
  HALF = D ? D.half : HW;
  const fine = D ? pathOf(D) : cityFine();
  let L = 0;
  const cum = [0];
  for (let i = 0; i < fine.length; i++) {
    const a = fine[i],
      b = fine[(i + 1) % fine.length];
    L += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(L);
  }
  const N = Math.round(L / STEP),
    ds = L / N;
  const A = () => new Float32Array(N);
  let x = A(),
    z = A();
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * ds;
    while (cum[j + 1] < s) j++;
    const t = (s - cum[j]) / (cum[j + 1] - cum[j]),
      a = fine[j],
      b = fine[(j + 1) % fine.length];
    x[i] = lerp(a[0], b[0], t);
    z[i] = lerp(a[1], b[1], t);
  }
  const blur = (a, w, it = 1) => {
    for (let q = 0; q < it; q++) {
      const b = A();
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let k = -w; k <= w; k++) s += a[(i + k + N) % N];
        b[i] = s / (2 * w + 1);
      }
      a = b;
    }
    return a;
  };
  x = blur(x, 5, 2);
  z = blur(z, 5, 2);
  const y = A(),
    tx = A(),
    tz = A(),
    k = A(),
    ty = A(),
    hd = A();
  const vs = [];
  for (const [px, pz] of D ? D.pts : CV) {
    let b = 0,
      bd = 1e9;
    for (let i = 0; i < N; i++) {
      const d = (x[i] - px) ** 2 + (z[i] - pz) ** 2;
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
    vs.push(b * ds);
  }
  const E = { x, z, ds, vs };
  if (D) {
    y.set(profile(D, E));
    const Z = zones(D, { L: N * ds, vs });
    E.zones = Z;
    E.zone = s => {
      s = ((s % (N * ds)) + N * ds) % (N * ds);
      for (let i = Z.length - 1; i >= 0; i--) if (s >= Z[i].s0) return Z[i];
      return Z[Z.length - 1];
    };
  }
  const lift = A();
  for (let i = 0; i < N; i++) {
    const a = (i + 1) % N,
      b = (i - 1 + N) % N;
    let dx = x[a] - x[b],
      dz = z[a] - z[b];
    const l = Math.hypot(dx, dz);
    tx[i] = dx / l;
    tz[i] = dz / l;
    ty[i] = (y[a] - y[b]) / l;
    hd[i] = Math.atan2(dx, dz);
  }
  for (let i = 0; i < N; i++) {
    let d = hd[(i + 1) % N] - hd[(i - 1 + N) % N];
    d = Math.atan2(Math.sin(d), Math.cos(d));
    k[i] = d / (2 * ds);
  } // + = влево (к +x)
  const ks = blur(k, 6, 2),
    kb = blur(k, 14, 2);
  if (map) {
    GR = buildCityMap({ x, z, tx, tz, k: ks, N, ds, vs, br: BRS });
    y.set(GR.y);
    for (let i = 0; i < N; i++) {
      const a = (i + 1) % N,
        b = (i - 1 + N) % N;
      ty[i] = (y[a] - y[b]) / Math.hypot(x[a] - x[b], z[a] - z[b]);
    }
  }
  // d>0 — влево: нормаль (tz,-tx)
  const bank = A(),
    wl = A(),
    wr = A();
  for (let i = 0; i < N; i++) {
    bank[i] = clamp(-kb[i] * 5, -0.055, 0.055);
    if (map) {
      bank[i] = 0;
      wl[i] = wr[i] = GR.wl[i];
    } else {
      // в поворотах снаружи просторно, на мосту, в тоннеле и в ущелье стены рядом
      const q = (E.zone(i * ds).k ?? 1) * sstep(-10, -70, within(N * ds, [...E.bridges, ...E.tunnels], i * ds)),
        o = HALF + (D.side ?? 4.5);
      wl[i] = o + 14 * sstep(0.004, 0.013, -kb[i]) * q;
      wr[i] = o + 14 * sstep(0.004, 0.013, kb[i]) * q;
    }
  }
  const T = { city: map, lift, N, ds, L: N * ds, x, y, z, tx, ty, tz, k: ks, hd, bank, wl: blur(wl, 12, 2), wr: blur(wr, 12, 2) };
  if (D) {
    T.land = D;
    T.vs = vs;
    T.bridges = E.bridges;
    T.tunnels = E.tunnels;
    T.zones = E.zones;
    T.zone = E.zone;
    T.solidAt = s => within(T.L, T.bridges, s) < 0 && within(T.L, T.tunnels, s) < 0; // дорога лежит на земле
    makeForks(D, T, T.wl, T.wr); // развилки: forks.js
  }
  if (map) {
    T.gr = GR;
    T.free = 1;
    T.gy = GR.gy;
    T.plat = GR.plat;
    T.push = GR.push;
    T.surf = GR.surf;
    T.gate = [N * ds - 20, N * ds];
    T.tun = [-9, -9];
    T.via = [-9, -9];
    T.vs = vs;
    T.zAt = GR.zAt;
    T.cps = [];
    const inB = (s, p = 0) =>
      GR.BR.find(b => {
        let g = (s - b.s0 + T.L) % T.L;
        return g < b.len + p || g > T.L - p;
      });
    T.inB = inB;
    for (let s = 520; s < T.L - 300; s += 560) {
      let q = s;
      while (inB(q, 25)) q += 10;
      if (q > T.L - 200) break;
      const i = Math.round(q / ds) % N;
      T.cps.push({ x: x[i], z: z[i], s: i * ds });
    }
    T.cps.push({ x: x[0], z: z[0], s: N * ds, fin: 1 });
  }
  T.inTun = s => {
    if (!map) return T.tunnels.length > 0 && within(T.L, T.tunnels, s) > 0;
    const q = ((s % T.L) + T.L) % T.L;
    return (q > GR.TA && q < GR.TB) || !!GR.inGal(q);
  };
  // гоночная линия: релаксация упругой нити внутри полотна
  let o = A();
  const lim = HALF - 1.35;
  for (const [st, it] of [
    [8, 900],
    [4, 700],
    [2, 500],
    [1, 300],
  ])
    for (let q = 0; q < it; q++)
      for (let i = 0; i < N; i += 1) {
        const a = (i - st * 4 + N) % N,
          b = (i + st * 4) % N,
          mx = (x[a] + tz[a] * o[a] + x[b] + tz[b] * o[b]) / 2,
          mz = (z[a] - tx[a] * o[a] + z[b] - tx[b] * o[b]) / 2;
        const w = (mx - x[i]) * tz[i] - (mz - z[i]) * tx[i];
        o[i] = clamp(o[i] + (w - o[i]) * 0.5, -lim, lim);
      }
  o = blur(o, 6, 2);
  if (map)
    T.cor = vs
      .map(q => {
        const i = Math.round(q / ds) % N;
        return { i, s: q, sg: Math.sign(ks[i]), k: Math.abs(ks[i]) };
      })
      .sort((a, b) => a.s - b.s);
  T.line = o;
  const lx = A(),
    lz = A(),
    lk = A();
  for (let i = 0; i < N; i++) {
    lx[i] = x[i] + tz[i] * o[i];
    lz[i] = z[i] - tx[i] * o[i];
  }
  for (let i = 0; i < N; i++) {
    const a = (i - 4 + N) % N,
      b = (i + 4) % N,
      x1 = lx[i] - lx[a],
      z1 = lz[i] - lz[a],
      x2 = lx[b] - lx[i],
      z2 = lz[b] - lz[i];
    lk[i] = (2 * (z1 * x2 - x1 * z2)) / (Math.hypot(x1, z1) * Math.hypot(x2, z2) * Math.hypot(x1 + x2, z1 + z2));
  }
  T.lk = blur(lk, 4, 2);
  const v = A();
  for (let i = 0; i < N; i++) {
    const c = Math.abs(T.lk[i]) + 1e-5;
    const mu = map ? 1.98 : 1.86,
      q = (mu * DOWN) / MASS;
    v[i] = c > q * 1.02 ? Math.min(88, Math.sqrt((mu * 9.81) / (c - q))) : 88;
  }
  for (let r = 0; r < 2; r++) {
    for (let i = N - 1; i >= 0; i--) {
      const j = (i + 1) % N,
        u = v[j],
        al = u * u * Math.abs(T.lk[i]),
        g = 1.65 * (9.81 + (DOWN / MASS) * u * u),
        a = Math.sqrt(Math.max(0, g * g - al * al)) * 0.86;
      v[i] = Math.min(v[i], Math.sqrt(u * u + 2 * a * ds));
    }
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N,
        u = v[i],
        a = Math.min(9.2, 430000 / MASS / Math.max(u, 8)) - (DRAG * u * u) / MASS;
      v[j] = Math.min(v[j], Math.sqrt(u * u + 2 * Math.max(0, a) * ds));
    }
  }
  T.v = v;
  // то же без оглядки на слабый мотор: только повороты и торможение. По ней едут профи, их разгон считает их собственный мотор
  {
    const b = A();
    for (let i = 0; i < N; i++) {
      const c = Math.abs(T.lk[i]) + 1e-5,
        mu = map ? 1.98 : 1.86,
        q = (mu * DOWN) / MASS;
      b[i] = c > q * 1.02 ? Math.min(125, Math.sqrt((mu * 9.81) / (c - q))) : 125; // на прямой держит мотор, а не эта таблица
    }
    for (let r = 0; r < 2; r++)
      for (let i = N - 1; i >= 0; i--) {
        const u = b[(i + 1) % N],
          al = u * u * Math.abs(T.lk[i]),
          g = 1.65 * (9.81 + (DOWN / MASS) * u * u);
        b[i] = Math.min(b[i], Math.sqrt(u * u + 2 * Math.sqrt(Math.max(0, g * g - al * al)) * 0.86 * ds));
      }
    T.vb = b;
    forkSpeeds(T, MASS, DOWN);
  }
  // с какой скоростью ещё успеешь затормозить перед поворотом
  if (map) {
    const q = A();
    for (let i = 0; i < N; i++) {
      const c = Math.abs(T.k[i]);
      q[i] = c > 0.0012 ? Math.min(125, Math.sqrt(21 / c)) : 125;
    }
    for (let k = 0; k < 2; k++) for (let i = N - 1; i >= 0; i--) q[i] = Math.min(q[i], Math.sqrt(q[(i + 1) % N] ** 2 + 2 * 13.5 * ds));
    T.vb = q;
  }
  // трамплины: длинные прямые участки, где есть куда лететь
  const zone = i => {
    if (!map) {
      for (let q = -10; q < 90; q += 5) if (!T.solidAt(((i + q + N) % N) * ds) || (T.fk && q < 60 && mouth(T, (i + q + N) % N))) return false;
      return i * ds > 90 && i * ds < N * ds - 260;
    }
    const s = i * ds;
    if (s > N * ds - 200 || s < 70 || T.inB(s, 30) || T.inB(s + 90, 20) || (/bridge/.test(T.zAt(i)) && 0)) return false;
    for (let q = -4; q < 80; q += 4) if (T.inTun(s + q * ds)) return false;
    for (const c of T.cps) if (Math.abs(c.s - s) < 24) return false;
    return true;
  };
  T.ramps = [];
  const ok = i => {
    if (!zone(i)) return false;
    for (let q = -16; q < 70; q++) if (Math.abs(T.k[(i + q + N) % N]) > 0.0026) return false;
    return true;
  };
  // куда прилетишь, если с трамплина лететь прямо: дорога под машиной должна остаться дорогой, а до поворота ещё хватит места затормозить
  const Wi = i => ((i % N) + N) % N,
    fly = (i, d, Lr) => {
      const j0 = Wi(i + Math.round(Lr / ds)),
        x0 = x[j0] + tz[j0] * d,
        z0 = z[j0] - tx[j0] * d;
      for (let u = 0; u < 260; u += 6) {
        const j = Wi(j0 + Math.round(u / ds)),
          e = (x0 + tx[j0] * u - x[j]) * tz[j] - (z0 + tz[j0] * u - z[j]) * tx[j],
          w = Math.min(e > 0 ? T.wl[j] : T.wr[j], T.fk?.[j] ? HALF + 4 : 1e9) - (map ? 2.2 : 1.7);
        if (Math.abs(e) > w) return u;
      }
      return 260;
    },
    LAND = map ? 205 : 150;
  const safe = (i, d, Lr) => fly(i, d, Lr) >= LAND && (!T.vb || T.vb[Wi(i + Math.round((Lr + LAND - 20) / ds))] >= 62),
    gap = (i, m) =>
      T.ramps.every(r => {
        const q = Math.abs(r.i - i);
        return Math.min(q, N - q) > m;
      });
  for (let i = 130; i < N - 160; i++)
    if (ok(i) && v[i] > 30 && gap(i, map ? 110 : 260) && T.ramps.length < (map ? 12 : 18)) {
      const n = T.ramps.length,
        a = (n % 2 ? 1 : -1) * (map ? 3.4 : 1.5),
        d = safe(i, a, 9.5) ? a : safe(i, -a, 9.5) ? -a : null;
      if (d != null) T.ramps.push({ i, s: i * ds, d, w: 2.5, L: 9.5, h: 1.05 + 0.12 * (n % 3), t: 0, sg: 0 });
    }
  // эти кольца короче старых карт, и обычные трамплины занимают все места. Каждый третий там трюковой: бочка, бочка, сальто
  if (/^(tash|fan|salt)$/.test(name))
    T.ramps.forEach((r, q) => {
      if (q % 3 != 1) return;
      const flip = q % 9 == 7,
        D = flip ? 3.0 : HALF - 1.75,
        a = q % 2 ? 1 : -1,
        Lr = flip ? 8.5 : 10,
        sd = safe(r.i, a * D, Lr) ? a : safe(r.i, -a * D, Lr) ? -a : 0;
      if (sd) Object.assign(r, flip ? { d: sd * D, w: 1.9, L: 8.5, h: 1.45, t: 2 } : { d: sd * D, w: 1.55, L: 10, h: 1.02, t: 1, sg: sd });
    });
  {
    let n = 0;
    for (let i = 70; i < N - 90; i++)
      if (zone(i) && v[i] > 27 && gap(i, map ? 84 : 210)) {
        const flip = n % 3 == 2,
          D = flip ? (map ? 5 : 3.0) : HALF - (map ? 2.7 : 1.75),
          Lr = flip ? 8.5 : 10,
          a = n % 2 ? 1 : -1,
          sd = safe(i, a * D, Lr) ? a : safe(i, -a * D, Lr) ? -a : 0;
        if (!sd) continue;
        T.ramps.push(
          flip
            ? { i, s: i * ds, d: sd * D, w: 1.9, L: 8.5, h: 1.45, t: 2, sg: 0 }
            : { i, s: i * ds, d: sd * D, w: 1.55, L: 10, h: 1.02, t: 1, sg: sd },
        );
        n++;
      }
    T.ramps.sort((a, b) => a.i - b.i);
  }
  if (map) T.dia = GR.BR.map(b => ({ b, pts: b.pts, L: b.L, s0: b.s0, s1: b.s0 + b.len, d0: 6 * b.sg, roof: b.roof, sg: b.sg }));
  return T;
}
// высота трамплина в точке трассы
export const rampH = (r, u, d) => r.h * Math.pow(u, 1.55) * (1 + (0.62 * r.sg * (d - r.d)) / r.w);
export function rampAt(T, s, d) {
  for (const r of T.ramps) {
    const u = (s - r.s) / r.L;
    if (u >= 0 && u <= 1 && Math.abs(d - r.d) < r.w + 0.35) return r;
  }
  return null;
}
export function ramp(T, s, d) {
  const r = Math.abs(d) > HALF + 1 ? null : rampAt(T, s, d);
  return r ? rampH(r, (s - r.s) / r.L, clamp(d, r.d - r.w, r.d + r.w)) : 0;
}
export const MASS = 1330,
  DRAG = 0.78,
  DOWN = 2.1;
// рамка трассы в точке s
export function frame(T, s, out = {}) {
  s = ((s % T.L) + T.L) % T.L;
  const f = s / T.ds,
    i = Math.floor(f) % T.N,
    j = (i + 1) % T.N,
    t = f - Math.floor(f);
  let a = T.x;
  out.x = a[i] + (a[j] - a[i]) * t;
  a = T.y;
  out.y = a[i] + (a[j] - a[i]) * t;
  a = T.z;
  out.z = a[i] + (a[j] - a[i]) * t;
  a = T.tx;
  out.tx = a[i] + (a[j] - a[i]) * t;
  a = T.ty;
  out.ty = a[i] + (a[j] - a[i]) * t;
  a = T.tz;
  out.tz = a[i] + (a[j] - a[i]) * t;
  a = T.bank;
  out.bank = a[i] + (a[j] - a[i]) * t;
  a = T.wl;
  out.wl = a[i] + (a[j] - a[i]) * t;
  a = T.wr;
  out.wr = a[i] + (a[j] - a[i]) * t;
  a = T.k;
  out.k = a[i] + (a[j] - a[i]) * t;
  a = T.line;
  out.line = a[i] + (a[j] - a[i]) * t;
  a = T.v;
  out.v = a[i] + (a[j] - a[i]) * t;
  const l = Math.hypot(out.tx, out.tz);
  out.tx /= l;
  out.tz /= l;
  out.i = i;
  out.s = s;
  if (T.fk) level(T, out, i, j, t);
  return out;
}
// насколько место s на кольце впереди пройденного пути dist, по короткой стороне
const apart = (T, s, dist) => ((((s - dist) % T.L) + T.L * 1.5) % T.L) - T.L / 2;
export function locate(T, x, z, hint) {
  let b = -1,
    bd = 1e9,
    g = hint == null && T.near ? T.near(x, z) : -1; // открытая карта знает ближайшую точку дороги сама
  const r = g >= 0 ? 8 : hint == null ? T.N : 30,
    h = g >= 0 ? g : hint == null ? 0 : Math.floor(hint / T.ds);
  for (let q = -r; q <= r; q++) {
    const i = (((h + q) % T.N) + T.N) % T.N,
      dx = x - T.x[i],
      dz = z - T.z[i],
      d = dx * dx + dz * dz;
    if (d < bd) {
      bd = d;
      b = i;
    }
  }
  const dx = x - T.x[b],
    dz = z - T.z[b];
  return { s: (((b * T.ds + dx * T.tx[b] + dz * T.tz[b]) % T.L) + T.L) % T.L, d: dx * T.tz[b] - dz * T.tx[b], i: b };
}
export function surface(T, f, d) {
  const a = Math.abs(d);
  if (a < HALF + 0.15) return 0;
  const w = d > 0 ? f.wl : f.wr;
  if (T.city) return a < HALF + 0.5 ? 1 : 0;
  if (T.fk && onFork(T, f.i, d)) return 0;
  if (a < HALF + 1.25 && kerbAt(T, f.i, d > 0 ? 1 : -1)) return 1;
  if (w > 17 && a > HALF + 3 && a < w - 1.5) return 3;
  return 2;
}
export function kerbAt(T, i, side) {
  if (T.fk && mouth(T, i, side)) return false;
  return T.k[i] * side > 0.0042 || T.k[(i - 22 + T.N) % T.N] * -side > 0.0062 || T.k[(i + 22) % T.N] * -side > 0.0062;
}
export function groundY(f, d) {
  if (CITY) return GR.gy(f.x + f.tz * d, f.z - f.tx * d);
  const y = f.y + f.bank * clamp(d, -9, 9) + (f.fH && d * f.fg > f.fb ? f.fH : 0), // вторая дорога развилки бывает ниже или выше главной
    w = d > 0 ? f.wl : f.wr,
    a = Math.abs(d);
  // за оградой леса дорога плавно переходит в склон, как и нарисованная обочина
  return a > w && OUT ? lerp(y, OUT(f.x + f.tz * d, f.z - f.tx * d), sstep(w, w + 9, a)) : y;
}
let OUT = null;
export const outside = f => (OUT = f);

const GEAR = [0, 3.1, 2.18, 1.64, 1.29, 1.05, 0.88, 0.75],
  FINAL = 4.55,
  RW = 0.362,
  LF = 1.56,
  LR = 1.415,
  WB = LF + LR,
  IZ = 1950,
  HCG = 0.5,
  G = 9.81;
export const REDLINE = 8300;
const TQ = r => {
  const x = r / 1000;
  return x < 1
    ? 300
    : x < 3
      ? lerp(330, 520, (x - 1) / 2)
      : x < 6.2
        ? lerp(520, 640, (x - 3) / 3.2)
        : x < 8.3
          ? lerp(640, 560, (x - 6.2) / 2.1)
          : 0;
};
const WX = [0.94, -0.94, 0.93, -0.93],
  WZ = [LF, LF, -LR, -LR],
  FS = [(MASS * G * LR) / WB / 2, (MASS * G * LR) / WB / 2, (MASS * G * LF) / WB / 2, (MASS * G * LF) / WB / 2];
const MU = [2.2, 2.05, 1.52, 1.15],
  ROLL = [60, 75, 150, 420];
const AB = [0.088, 0.088, 0.094, 0.094],
  SB = 0.095,
  MC = 1.42,
  MB = Math.tan(Math.PI / 2 / MC); // углы и скольжения, на которых шина держит лучше всего
const KS = [52e3, 52e3, 60e3, 60e3],
  CB = [3900, 3900, 4300, 4300],
  CR = [6200, 6200, 6800, 6800],
  ARB = [21e3, 13e3];
// высота покрытия под колесом: поребрик ребристый, трава и гравий в кочках
function relief(T, f, d, s, su) {
  if (su === 1 && CITY) return 0.02 * Math.sin(s * 3.1);
  if (su === 1) {
    const a = Math.abs(d) - HALF;
    return 0.014 + 0.06 * clamp(a / 0.75, 0, 1) + 0.011 * Math.sin(s * 11.4);
  }
  if (su === 2) return noise(s * 0.55, d * 0.6) * 0.03 + noise(s * 1.7, d) * 0.012;
  if (su === 3) return -0.02 + noise(s * 0.8, d * 0.9) * 0.034;
  return noise(s * 0.35, d * 0.4) * 0.0035 + noise(s * 1.9, d * 1.3) * 0.0016;
}
const EM = {};
export class Car {
  constructor(T) {
    this.T = T;
    Object.assign(this, {
      x: 0,
      z: 0,
      yaw: 0,
      vx: 0,
      vz: 0,
      r: 0,
      steer: 0,
      thr: 0,
      brk: 0,
      gear: 1,
      rpm: 1100,
      shiftT: 0,
      s: 0,
      d: 0,
      dist: 0,
      surf: [0, 0],
      slipR: 0,
      slipF: 0,
      spin: 0,
      ax: 0,
      ay: 0,
      hit: 0,
      speed: 0,
      tc: true,
      f: frame(T, 0),
      pitch: 0,
      roll: 0,
      pv: 0,
      rv: 0,
      heave: 0,
      hv: 0,
      bump: 0,
      pop: 0,
      lift: 0,
      nos: 1,
      nosOn: false,
      dmg: 0,
      ghost: 0,
      wr: null,
      wrT: 0,
      scr: 0,
      power: 1,
      aero: 1,
      drag: 1,
      gripK: 1,
      off: 1,
      alt: 0,
      va: 0,
      gh: 0,
      air: 0,
      rp: 0,
      nosM: 0,
      wd: 1,
      hw: 1.05,
      hl: 2.35,
      rl: 0,
      fp: 0,
      tr: null,
      did: null,
    });
    this.om = [0, 0, 0, 0];
    this.wy = [0, 0, 0, 0];
    this.ws = [0, 0, 0, 0];
    this.load = FS.slice();
    this.sl = [0, 0, 0, 0];
    this.kap = [0, 0, 0, 0];
  }
  place(s, d) {
    const f = frame(this.T, s, this.f);
    this.ex_ = null;
    this.s = f.s;
    this.dist = s;
    this.d = d;
    this.x = f.x + f.tz * d;
    this.z = f.z - f.tx * d;
    this.yaw = Math.atan2(f.tx, f.tz);
    this.vx =
      this.vz =
      this.r =
      this.steer =
      this.pitch =
      this.roll =
      this.heave =
      this.pv =
      this.rv =
      this.hv =
      this.ax =
      this.ay =
      this.spin =
      this.speed =
        0;
    this.om.fill(0);
    this.wy.fill(0);
    this.gear = 1;
    this.rpm = 1100;
    this.pop = 0;
    this.wr = null;
    this.nosOn = false;
    this.nosM = this.nx = 0;
    this.adv = 1;
    this.scr = 0;
    this.alt = this.va = this.gh = this.air = this.rp = this.rl = this.fp = 0;
    this.tr = this.did = this.rk = null;
    this.ry_ = 0;
    this.ds = this.da = this.dx = this.slide = this.dl = this.mt = this.as = this.tier = this.mz = this.cu = 0;
    this.br = null;
    if (this.T.free) {
      const n = this.T.cps.length,
        lp = Math.floor(s / this.T.L);
      let k = 0;
      const q = s - lp * this.T.L;
      while (k < n - 1 && this.T.cps[k].s <= q) k++;
      this.cp = Math.max(0, s < 0 ? 0 : lp * n + k);
      if (s < 0) this.cp = 0;
    }
  }
  // ввод: st [-1 вправо..1 влево], th, br, hb
  step(dt, I) {
    if (this.icy > 0) this.icy -= dt;
    if (this.flat > 0) this.flat -= dt; // пробитые шипами колёса: хуже держат и тянут назад
    if (this.emp > 0) {
      this.emp -= dt;
      I = Object.assign(EM, I);
      I.th = 0;
      I.nos = 0;
      I.st = I.st * 0.45;
    }
    const T = this.T,
      f = this.f,
      sy = Math.sin(this.yaw),
      cy = Math.cos(this.yaw);
    let u = this.vx * sy + this.vz * cy,
      w = this.vx * cy - this.vz * sy; // u вперёд, w влево
    const sp = Math.hypot(u, w),
      help = this.tc,
      DF = DOWN * this.aero * u * Math.abs(u),
      offK = this.pkOT > 0 ? 1.7 : T.free ? 0.92 : this.off; // в городе off занято: там лежит расстояние до середины дороги
    // руль: чем быстрее едешь, тем меньше угол; помощник чуть доворачивает в занос
    const beta = sp > 5 && u > 0 ? Math.atan2(w, u) : 0,
      mg = 2.06 * this.gripK * (this.wet || 1) * (this.ws[0] > 1 ? offK : 1) * (MU[this.ws[0]] / MU[0]) * (G + DF / MASS),
      grip = (WB * mg) / Math.max(sp * sp, 70),
      tk = this.me ? lerp(1, Math.min(0.98, (this.turnK || 0.6) * 0.55 + 0.5), sstep(9, 24, sp)) : 1,
      lim =
        this.me && tk < 1
          ? clamp(
              Math.min(
                (grip * 0.95 + 0.088) * (1 - 0.25 * this.brk),
                (WB * mg * tk * (1 + 0.35 * this.brk)) / Math.max(sp * sp, 40) + 0.01,
              ),
              0.022,
              0.56,
            )
          : clamp((grip * 0.95 + 0.088) * (1 - 0.25 * this.brk), 0.08, 0.56);
    const dr = clamp(Math.abs(beta) * 4 - 0.55, 0, 1),
      mx = lerp(lim, Math.max(lim, 0.5), dr);
    let tgt = clamp(I.st * mx + (help ? 0.82 : 0.7) * beta + (help ? clamp(-this.r * 0.012 * dr, -0.05, 0.05) : 0), -0.6, 0.6);
    if (sp > 6 && u > 3) {
      const av = Math.atan2(w + this.r * LF, u),
        k = AB[0] * (help ? 1.25 : 1.45);
      tgt = clamp(clamp(tgt, av - k, av + k), -0.6, 0.6);
    }
    const back = Math.abs(tgt) < Math.abs(this.steer) ? 1.7 : 1,
      rate = (I.fast ? 7 : this.me ? 4.3 * (this.sens || 1) : 4.4) * back * (0.1 + mx) * (1 + dr) * dt * 1.55;
    this.steer += clamp(tgt - this.steer, -rate, rate);
    this.thr += clamp(I.th - this.thr, -10 * dt, 5.5 * dt);
    this.brk += clamp(I.br - this.brk, -12 * dt, 7 * dt);
    const rev = this.gear < 0;
    let th = this.thr,
      br = this.brk;
    if (rev) {
      [th, br] = [br, th];
    }
    if (I.hold) {
      this.vx = this.vz = this.r = 0;
      u = w = 0;
      const t = 1100 + th * 5600 + (th > 0.9 ? Math.sin((this.rt = (this.rt || 0) + dt) * 34) * 320 : 0);
      this.rpm += (t - this.rpm) * Math.min(1, dt * 7);
      this.susp(dt, 0, 0, 0);
      this.speed = 0;
      this.relocate();
      return;
    }
    this.ab = 0;
    // двигатель и коробка: крутящий момент идёт на задние колёса через блокировку
    const wr = (this.om[2] + this.om[3]) / 2,
      ratio = rev ? -3.2 : GEAR[this.gear],
      fin = FINAL * (this.finK || 1), // длина главной передачи: у быстрых машин максимум выше
      tot = ratio * fin;
    const wrpm = Math.abs(wr * tot) * 9.549;
    this.shiftT = Math.max(0, this.shiftT - dt);
    const low = this.gear === 1 || rev;
    const eng = low ? Math.max(wrpm, 1100 + th * 3900 * (1 - sstep(4, 15, sp))) : wrpm;
    this.rpm += (clamp(eng, 1000, REDLINE + 150) - this.rpm) * Math.min(1, dt * (this.shiftT > 0 ? 17 : 30));
    let Te = 0;
    if (this.shiftT <= 0) {
      Te = TQ(this.rpm) * th * 0.9 * this.power * (1 - 0.28 * this.dmg) * (sp < 45 ? lerp(this.accK || 1, 1, sstep(16, 45, sp)) : 1);
      if (wrpm > REDLINE) Te = -120;
      else if (th < 0.04 && sp > 2) Te = -(26 + this.rpm * 0.0115);
    }
    if (rev) Te = Math.max(Te, 0) * (u < -13 ? 0 : u > -6 ? 0.95 : 0.7);
    const vrpm = (Math.abs(u) / RW) * Math.abs(tot) * 9.549;
    if (!rev && this.shiftT <= 0) {
      if (this.rpm > REDLINE - 170 && vrpm > REDLINE - 1500 && this.gear < 7) this.shift(1);
      else if (
        this.gear > 1 &&
        vrpm < (th > 0.6 ? 5000 : br > 0.3 ? 5400 : 4100) &&
        (Math.abs(u) / RW) * GEAR[this.gear - 1] * fin * 9.549 < REDLINE - 1100
      )
        this.shift(-1);
    }
    if (sp < 2.8 && I.br > 0.5 && I.th < 0.1 && this.gear > 0) {
      this.gear = -1;
      this.shiftT = 0;
    } else if (rev && this.thr > 0.1 && u > -1.5) this.gear = 1;
    if (this.lt != null && this.lt > 0.75 && I.th < 0.1 && this.rpm > 5600 && sp > 12) this.pop = Math.max(this.pop, 0.75);
    this.lt += (I.th - (this.lt ?? 0)) * Math.min(1, dt * 9);
    if (!(this.lt >= 0)) this.lt = 0;
    // шины
    let Fx = 0,
      Fy = 0,
      M = 0,
      kr = 0;
    const cs = Math.cos(this.steer),
      sn = Math.sin(this.steer);
    const diff = clamp((this.om[2] - this.om[3]) * 95, -900, 900) * (0.35 + 0.65 * th);
    let cut = 1;
    if (help) {
      const k = Math.max(this.kap[2], this.kap[3]) * Math.sign(tot),
        a = Math.abs(this.sl[2] + this.sl[3]) * 0.5;
      cut =
        clamp(1 - (k - SB * 0.85) * 9, 0.06, 1) *
        clamp(1.45 - a / 0.26, 0.35, 1) *
        (1 - 0.86 * Math.min(1, Math.abs(I.st)) * clamp(Math.abs(this.ay) / (mg * 0.5) - 0.12, 0, 1) * (sp < 65 ? 1 : 0.6));
    } else cut = clamp(1.5 - (Math.max(this.kap[2], this.kap[3]) * Math.sign(tot)) / (SB * 3), 0.25, 1);
    for (let i = 0; i < 4; i++) {
      const fr = i < 2;
      const vyb = w + this.r * WZ[i],
        vxb = u - this.r * WX[i];
      const vx = fr ? vxb * cs + vyb * sn : vxb,
        vy = fr ? vyb * cs - vxb * sn : vyb;
      const su = this.ws[i],
        N = this.air > 0.04 ? 0 : this.load[i],
        ref = Math.max(Math.abs(vx), 3.2);
      const mu =
          MU[su] * (this.icy > 0 ? 0.34 : 1) * (this.flat > 0 ? 0.74 : 1) * this.gripK * (this.wet || 1) * (su > 1 ? offK : 1) * (1 - 0.055 * (N / FS[i] - 1)),
        R = RW;
      let k = (this.om[i] * R - vx) / ref,
        al = Math.atan2(vy, ref);
      this.kap[i] = k;
      this.sl[i] = al;
      let Tb = br * (fr ? 3900 : 1950) * (this.brkK || 1);
      if (help && k * Math.sign(vx || 1) < -SB * 1.1 && Math.abs(vx) > 3) Tb *= clamp(1 - (Math.abs(k) - SB * 1.1) * 9, 0.05, 1);
      if (I.hb && !fr) Tb = 5200;
      let Td = 0;
      if (!fr) Td = Te * tot * 0.5 * (Te > 0 ? cut : 1) + (i == 2 ? -diff : diff);
      const loose = su > 1 ? 1.35 : 1,
        sx = k / (SB * loose),
        syy = Math.tan(al) / (AB[i] * loose),
        q = Math.hypot(sx, syy) + 1e-6,
        D = mu * N * Math.sin(MC * Math.atan(MB * q));
      let fx = (D * sx) / q,
        fy = (-D * syy) / q;
      // вращение колеса, неявный шаг для устойчивости
      const Iw = fr ? 1.25 : 1.35 + 0.085 * tot * tot * (this.shiftT > 0 ? 0.1 : 0.5),
        dk = ((((mu * N * MC * MB) / (SB * loose)) * R) / ref) * (q < 1 ? 1 : 0.25);
      let o = this.om[i];
      const tq = Td - R * fx,
        on = o + (tq * dt) / (Iw + dt * R * dk);
      const bt = (Tb * dt) / (Iw + dt * R * dk * 0.35);
      o = Math.abs(on) < bt ? 0 : on - Math.sign(on) * bt;
      this.om[i] = o;
      fx = clamp(fx + dk * (o - this.om[i]) * 0, -mu * N, mu * N);
      if (sp < 1.2) fy *= sp / 1.2 + 0.05;
      const rl =
        (((ROLL[su] / (su > 1 ? offK : 1)) * N) / FS[i]) *
        Math.sign(vx) *
        Math.min(1, Math.abs(vx) / 2) *
        0.5 *
        (su > 1 ? 1 + sp * 0.012 : 1);
      fx -= rl;
      const X = fr ? fx * cs - fy * sn : fx,
        Yy = fr ? fx * sn + fy * cs : fy;
      Fx += X;
      Fy += Yy;
      M += Yy * WZ[i] - X * WX[i];
      if (!fr) kr += k * 0.5;
    }
    // нитро: держишь кнопку, тянет ровно. Два быстрых нажатия: двойное, само дожигает весь запас, вдвое резвее
    if (I.nos === 2 && !this.nx && this.nos > 0.28 && !rev) {
      this.nx = 1;
      this.nxF = this.nos > 0.96 ? 2 : 1;
    }
    if (this.nx && (this.nos <= 0 || rev || I.br > 0.45)) this.nx = 0;
    this.nosOn = !!this.nx || (!!I.nos && this.nos > 0 && !rev && th > 0.1 && (this.nosOn || this.nos > 0.05));
    this.nosM = this.nosOn ? (this.nx ? 2 : 1) : 0;
    if (this.nosOn) {
      const x = this.nx;
      this.nos = Math.max(0, this.nos - dt * (x ? 0.58 : 0.36) * (this.nosK || 1));
      Fx += MASS * (this.nosP || 1) * (x ? 15 : 9.4) * (this.ws[2] > 1 ? 0.5 : 1) * (x ? 1 - sstep(116, 140, u) : 1 - sstep(102, 124, u));
    } else {
      // занос наполняет бак, только пока машина продвигается по трассе: круги на месте ничего не дают
      this.adv = (this.adv ?? 1) + ((sp > 6 ? (this.vx * this.f.tx + this.vz * this.f.tz) / sp : 0) - (this.adv ?? 1)) * Math.min(1, dt * 0.7);
      this.nos = Math.min(1, this.nos + dt * (0.006 + (this.ds && sp > 12 && this.air < 0.05 ? 0.032 * clamp((this.adv - 0.2) / 0.35, 0, 1) : 0)));
    }
    const rel = this.yaw - Math.atan2(f.tx, f.tz),
      gs = -f.ty * MASS * G;
    Fx += -DRAG * this.drag * u * Math.abs(u) + gs * Math.cos(rel) - f.bank * MASS * G * Math.sin(rel) * 0.0;
    Fy += -DRAG * w * Math.abs(w) * 1.5 - gs * Math.sin(rel) * -1 * -1;
    // курсовая устойчивость: лёгкая, не мешает заносить
    const cap = (mg * 1.03 * tk) / Math.max(sp, 5),
      rk = ((u * Math.tan(this.steer - (help ? 0 : 0))) / WB) * (1 / (1 + sp * sp * 0.0006));
    let rd = clamp(rk, -cap, cap);
    if (help && !I.hb && u > 4) {
      rd = lerp(rd, I.st * Math.min(cap, (Math.abs(u) * Math.tan(0.5)) / WB), 0.72 * (1 - dr * 0.5));
      const gone = clamp(Math.abs(beta) * 3.4 - 0.42, 0, 1);
      rd = lerp(rd, rd * 0.35 - beta * -1.6, gone * (I.st * beta > 0 ? 0.25 : 0.75));
    }
    const Ky = help ? (I.hb ? 350 : 9800) : 3600;
    if (this.air < 0.05)
      M -=
        (this.r - rd) * Ky * Math.min(1, sp / 9) * (this.ws[2] > 1 ? 0.9 : 1) + this.r * (help && !I.hb ? 300 : 1300) * Math.min(1, sp / 8);
    this.r += (M / IZ) * dt;
    if (sp < 3.5) {
      const kk = 1 - sp / 3.5;
      this.r = lerp(this.r, (u * Math.tan(this.steer)) / WB, kk * 0.35);
      w *= 1 - kk * Math.min(1, dt * 18);
    }
    let ax = Fx / MASS,
      ay = Fy / MASS;
    // занос: пробел с рулём срывает корму, дальше машина держит угол и сама идёт по дуге, пока держишь руль
    if (this.me) {
      const st = I.st,
        gr = this.air < 0.05 && this.alt < 9;
      if (I.hb && Math.abs(st) > 0.25 && u > 9 && gr && !this.ds) {
        this.ds = Math.sign(st);
        this.da = Math.max(0.02, -beta * this.ds);
        this.dt0 = 0;
      }
      if (this.ds) {
        const d = this.ds,
          in_ = clamp(st * d, -1, 1);
        this.dt0 += dt;
        this.dx = in_ < 0.12 && !I.hb ? (this.dx || 0) + dt : 0;
        const live = this.dx < 0.1 && sp > 7.5 && gr,
          A = live ? (I.hb ? 0.82 : 0.64) * (0.55 + 0.45 * Math.max(0, in_)) * (this.driftA || 1) : 0;
        this.da += clamp(A - this.da, -(in_ < -0.3 ? 3.6 : 2.3) * dt, 3.0 * dt);
        if (gr && in_ < -0.3 && this.da < 0.13 && sp > 11 && this.dt0 > 0.35) {
          this.ds = -d;
          this.da = 0.1;
          this.dt0 = 0;
          this.dx = 0;
        } else if (!gr || (!live && this.da < 0.07) || u < 3 || (this.scr > 4 && this.dt0 > 0.3 && Math.abs(beta) > 1.1)) {
          this.ds = 0;
          this.dn = 0.35;
        } else {
          const w8 = Math.min(1, this.da / 0.22),
            aL =
              21 *
              (this.driftK || 1) *
              Math.min(1.15, this.gripK / 1.08) *
              (this.wet || 1) *
              (this.ws[2] > 1 ? 0.7 : 1) *
              w8 *
              (live ? 0.42 + 0.58 * Math.max(0, in_) : 0.45) *
              (1 + sp * sp * 0.00022),
            om = Math.min(1.75, aL / Math.max(sp, 6)),
            aa = om * sp * d,
            al = Math.max(0, ax) * 0.62 - (I.hb ? 5.2 : 1.2) * Math.min(1, sp / 12) - br * 9 - (this.nosOn ? 0 : sp * sp * 0.0011);
          ax = (al * u) / sp - (aa * w) / sp;
          ay = (al * w) / sp + (aa * u) / sp;
          const rd2 = om * d + (beta + d * this.da) * 7;
          this.r += (rd2 - this.r) * Math.min(1, dt * 10);
          this.slide = this.da;
        }
      } else {
        this.slide = 0;
        if (this.dn > 0) this.dn -= dt;
      }
    }
    if (this.me && help && T.free && !this.ds && !I.hb && sp > 9 && u > 0 && this.air < 0.05 && Math.abs(beta) < 0.35) {
      const h = Math.atan2(this.vx, this.vz);
      let e = Math.atan2(f.tx, f.tz) - h;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      if (Math.abs(e) < 0.6) {
        const q = 1 - Math.min(1, Math.abs(I.st) * 1.6),
          kf = (this.br ? this.br.k : f.k) * sp,
          ed = Math.abs(this.d) > HALF - 1.6 && !this.br ? -Math.sign(this.d) * 0.1 : 0,
          hp = this.hlp ?? 1,
          o = (I.st * kf > 0 ? 0.34 : I.st ? 0 : 0.5) * hp;
        let a = clamp(kf * o + (e * 1.25 + ed) * q * q * hp, -0.75, 0.75) * Math.min(1, sp / 22);
        this.as = (this.as || 0) + (a - (this.as || 0)) * Math.min(1, dt * 6);
      } else this.as = (this.as || 0) * (1 - Math.min(1, dt * 8));
      const w8 = this.as * dt,
        c = Math.cos(w8),
        n = Math.sin(w8),
        U0 = u;
      this.yaw += w8;
      {
        const S = Math.sin(this.yaw),
          C = Math.cos(this.yaw);
        const vX = this.vx * c + this.vz * n,
          vZ = this.vz * c - this.vx * n;
        this.vx = vX;
        this.vz = vZ;
      }
    }
    // выход из длинного заноса даёт короткий рывок
    if (this.me) {
      if (this.ds) {
        this.dl = (this.dl || 0) + dt * (0.6 + Math.min(1.1, this.da * 1.2));
        this.tier = this.dl > 2.7 ? 3 : this.dl > 1.5 ? 2 : this.dl > 0.7 ? 1 : 0;
      } else if (this.dl) {
        if (this.tier && sp > 12 && this.air < 0.05) {
          this.mt = [0, 0.55, 1, 1.6][this.tier];
          this.mk = [0, 7, 9, 11][this.tier];
          this.mz = this.tier;
          this.pop = 1;
        }
        this.dl = 0;
        this.tier = 0;
      }
      if (this.mt > 0) {
        this.mt -= dt;
        if (!this.ds) ax += (this.mk || 8) * (1 - sstep(64, 84, u));
      }
      if (this.cu > 0 && th > 0.5) ax += this.cu * (1 - sstep(84, 102, u));
      else if (this.cu < 0 && u > 38) ax += this.cu;
      if (this.flat > 0 && u > 12) ax -= 2.2 + u * 0.05;
      if (this.br && this.br.boost && sp > 8) ax += 5 * (1 - sstep(66, 82, u));
    }
    if (sp < 0.7 && th < 0.05 && (br > 0.2 || !rev)) {
      u *= 1 - Math.min(1, dt * 20);
      ax = 0;
    }
    u += ax * dt;
    w += ay * dt;
    this.ax += (ax - this.ax) * Math.min(1, dt * 24);
    this.ay += (ay - this.ay) * Math.min(1, dt * 24);
    {
      const S = Math.sin(this.yaw),
        C = Math.cos(this.yaw);
      this.vx = u * S + w * C;
      this.vz = u * C - w * S;
    }
    this.yaw += this.r * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.speed = u;
    const a = Math.min(1, sp / 8);
    this.slipF = (Math.abs(this.sl[0]) + Math.abs(this.sl[1])) * 0.5 * a;
    this.slipR = (Math.abs(this.sl[2]) + Math.abs(this.sl[3])) * 0.5 * a;
    this.spin += (clamp((Math.abs(kr) - SB * 1.2) * 2.2, 0, 1.2) * (kr * Math.sign(tot) > 0 ? 1 : 0) - this.spin) * Math.min(1, dt * 14);
    this.lock = (I.hb && sp > 3 ? 1 : 0) + (sp > 4 && Math.min(this.kap[0], this.kap[1]) < -0.3 ? 1 : 0);
    // срезка: машину мягко держит по её оси, на крыше и в полёте сильнее
    if (T.free && this.me && this.br && this.speed > 9) {
      const q = this.br,
        h = Math.atan2(this.vx, this.vz);
      let e = q.h - h;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      if (Math.abs(e) < 0.9) {
        const up = this.alt > 0.2 || this.air > 0.05,
          hp = this.hlp ?? 1,
          k = (up ? 0.55 : 0.4) * hp,
          w =
            clamp(
              q.k * this.speed * (0.22 + 0.5 * hp) + (e * 2.4 - clamp(q.e * 0.05, -0.35, 0.35)) * k + I.st * (up ? 0.42 : 0.22),
              -1.3,
              1.3,
            ) * dt,
          c = Math.cos(w),
          n = Math.sin(w),
          X = this.vx * c + this.vz * n;
        this.vz = this.vz * c - this.vx * n;
        this.vx = X;
        this.yaw += w;
      }
    }
    this.dia = this.br ? 1 : 0;
    this.relocate();
    this.fly(dt);
    // в полёте машина летит туда, куда вылетела: сама к дороге не доворачивает. Рулём можно чуть поправить
    if (this.air > 0.05) {
      const a = I.st * (T.free ? 0.22 : 0.3) * dt;
      this.yaw += a;
      const c = Math.cos(a),
        n = Math.sin(a),
        X = this.vx * c + this.vz * n;
      this.vz = this.vz * c - this.vx * n;
      this.vx = X;
      this.r *= 1 - dt * 2.5;
    }
    this.susp(dt, this.ax, this.ay, DF);
    this.walls();
  }
  // прыжки: высота над полотном, вертикальная скорость, приземление
  under(o = 0) {
    const T = this.T,
      g = ramp(T, this.s + o * (this.fwd || 0), this.d + o * (this.lat || 0));
    if (!T.free) return g;
    const p = T.plat(this.x + Math.sin(this.yaw) * o, this.z + Math.cos(this.yaw) * o, this.alt);
    return g > p && g <= this.alt + 1.2 ? g : p;
  }
  fly(dt) {
    const T = this.T,
      q0 = rampAt(T, this.s, this.d),
      g = this.under(0);
    if (q0 && !(T.free && Math.abs(this.d) > HALF + 1)) this.rk = q0;
    const v = T.free ? Math.hypot(this.vx, this.vz) : Math.max(0, this.speed * (this.fwd || 0));
    if (T.free && this.air < 0.03 && this.alt > g && this.alt - g < v * 0.3 * dt + 0.012 && this.va <= 0.6 && g > 0) {
      this.va = clamp((g - this.gh) / dt, -v * 0.34, 0);
      this.alt = g;
    }
    const vg = clamp((g - this.gh) / dt, -1, v * 0.34 + 1);
    this.va -= 9.81 * 1.12 * dt;
    this.alt += this.va * dt;
    if (T.free && this.alt > 4.2) {
      const c = T.gr.ceil(this.x, this.z);
      if (this.alt > c) {
        this.alt += (c - this.alt) * Math.min(1, dt * 30);
        if (this.alt > c + 0.25) this.alt = c + 0.25;
        if (this.va > -1) this.va = -1;
      }
    }
    if (this.alt <= g) {
      if (this.tr) {
        this.did = this.tr.t > this.tr.T * 0.8 ? this.tr : null;
        this.tr = null;
      }
      this.rl = this.fp = 0;
      if (this.air > 0.18) {
        this.land = Math.max(0, vg - this.va);
        this.airT = this.air;
        // у соперников своя подвеска: bv, by
        if (this.hv != null) {
          this.hv -= Math.min(2.4, this.land * 0.26);
          this.pv += clamp(this.rp * 2, -0.4, 0.4);
        }
      }
      this.alt = g;
      // с трамплина: медленно подъехал, еле подпрыгнул; разогнался, летишь далеко
      const jk = this.rk && !this.br ? 0.55 + 0.45 * sstep(9, 30, v) : 1,
        jm = (this.nosOn ? 12 : 9.4) + (this.rk && !this.br ? 2.4 * sstep(48, 88, v) : 0);
      this.va = g > this.gh ? Math.min(jm, Math.max(vg, 0) * jk) : Math.max(0, Math.min(this.va, 0));
      this.air = 0;
      const sl = g > 0 ? -Math.atan(((this.under(1.2) || g) - (this.under(-1.2) || g)) / 2.4) : 0;
      this.rp += (sl - this.rp) * Math.min(1, dt * 14);
      this.rpe = this.rp - sl;
      this.cl = 0;
    } else {
      if (!this.air) {
        this.jv = v; // скорость на взлёте: по ней считается сила прыжка
        const k = this.rk,
          G1 = 9.81 * 1.12,
          Tf = (this.va + Math.sqrt(Math.max(0, this.va * this.va + 2 * G1 * this.alt))) / G1;
        if (k && k.t && Tf > 0.8) this.tr = { k: k.t, sg: k.sg, n: k.t == 1 && Tf > 2.02 ? 2 : 1, T: Tf, t: 0 };
        this.rk = null;
      }
      this.air += dt;
      if (this.tr) {
        const q = this.tr,
          p = clamp((q.t += dt) / (q.T * 0.97), 0, 1),
          e = p + Math.sin(p * Math.PI * 2 - Math.PI) * 0 - 0.09 * Math.sin(p * Math.PI * 2),
          a = e * Math.PI * 2 * q.n;
        if (q.k == 1) this.rl = a * q.sg;
        else this.fp = a;
      }
      const tr = clamp(-this.va * 0.028, -0.24, 0.2);
      this.rp += (tr - this.rp) * Math.min(1, dt * 1.8);
      this.rpe = this.rp;
      this.cl = this.alt - g;
    }
    this.gh = g;
  }
  // пружины, амортизаторы и стабилизаторы на каждом колесе
  susp(dt, ax, ay, DF) {
    const T = this.T,
      f = this.f,
      rel = this.yaw - Math.atan2(f.tx, f.tz),
      c = Math.cos(rel),
      n = Math.sin(rel);
    let S = 0,
      P = 0,
      R = 0,
      b = 0;
    const sp = Math.abs(this.speed);
    const ar = [this.roll * WX[0] * ARB[0], this.roll * WX[2] * ARB[1]];
    for (let i = 0; i < 4; i++) {
      const d = this.d + WX[i] * c + WZ[i] * n,
        s = this.s + WZ[i] * c - WX[i] * n;
      const su = T.free
        ? this.alt > 1
          ? 0
          : T.surf(
              this.x + WX[i] * Math.cos(this.yaw) + WZ[i] * Math.sin(this.yaw),
              this.z - WX[i] * Math.sin(this.yaw) + WZ[i] * Math.cos(this.yaw),
            )
        : surface(T, f, d);
      this.ws[i] = su;
      const g = this.air > 0.05 ? -0.075 : relief(T, f, d, s, su),
        og = this.wy[i];
      const y = og + (g - og) * Math.min(1, dt * 60);
      const gv = (y - og) / dt;
      this.wy[i] = y;
      const h = this.heave - WZ[i] * this.pitch + WX[i] * this.roll,
        hv = this.hv - WZ[i] * this.pv + WX[i] * this.rv,
        comp = y - h,
        cv = clamp(gv - hv, -3, 3);
      let F = FS[i] + KS[i] * comp + (cv > 0 ? CB[i] : CR[i]) * cv - (WX[i] > 0 ? 1 : -1) * ar[i < 2 ? 0 : 1];
      if (comp > 0.055) F += (comp - 0.055) * 3e5;
      F = clamp(F, 0, 16000);
      if (this.air > 0.05) F = FS[i] + KS[i] * (-h - 0.0) * 0.8 - CB[i] * hv;
      this.load[i] = F;
      S += F;
      P += F * WZ[i];
      R += F * WX[i];
      if (su) b += su == 1 ? 0.5 : 0.8;
    }
    this.surf[0] = Math.max(this.ws[0], this.ws[1]);
    this.surf[1] = Math.max(this.ws[2], this.ws[3]);
    this.bump = Math.min(1, b * 0.5) * Math.min(1, sp / 18);
    this.hv += ((S - MASS * G - DF) / MASS) * dt;
    this.pv += ((-P - MASS * ax * HCG - DF * 0.04) / 1750) * dt;
    this.ry_ = (this.ry_ || 0) + (15.5 * Math.tanh(ay / 16) - (this.ry_ || 0)) * Math.min(1, dt * 13);
    this.rv += ((R + MASS * this.ry_ * HCG * (this.stf || 1)) / 560 - this.rv * 3.2) * dt;
    this.heave = clamp(this.heave + this.hv * dt, -0.098, 0.11);
    this.pitch = clamp(this.pitch + this.pv * dt, -0.07, 0.07);
    this.roll = clamp(this.roll + this.rv * dt, -0.085, 0.085);
  }
  leg() {
    const T = this.T,
      L = T.L,
      C = T.cps,
      n = C.length,
      lap = Math.floor(this.cp / n),
      k = this.cp % n,
      D1 = lap * L + C[k].s,
      G = T.gr,
      q = G.onB(this.x, this.z);
    let D,
      f = this.f,
      b = null;
    const m = G.loc(this.x, this.z),
      ma = m.a,
      mi = m.i,
      mu = m.u,
      md = m.d;
    if (q && (ma > HALF + 1.5 || (this.br && ma > HALF - 3 && q.a < q.b.w))) {
      b = q.b;
      let s = b.s0 + b.len * clamp(q.u / b.L, 0, 1);
      D = s + L * Math.round((this.dist - s) / L);
      const t = b.pts[q.k].t,
        k2 = Math.min(b.n - 1, q.k + 4),
        k1 = Math.max(0, q.k - 4),
        A = b.pts[k1].t,
        B = b.pts[k2].t;
      const h = Math.atan2(t[0], t[1]),
        dh = Math.atan2(B[0], B[1]) - Math.atan2(A[0], A[1]);
      const o = this.br || {};
      o.b = b;
      o.u = q.u;
      o.e = q.e;
      o.h = h;
      o.k = Math.atan2(Math.sin(dh), Math.cos(dh)) / ((k2 - k1) * b.st);
      o.boost = q.u > b.ua - 4 && q.u < b.ub - 20;
      this.br = o;
      this.dist = Math.min(D, D1 - 1);
      this.s = ((s % L) + L) % L;
      frame(T, this.s, f);
      f.tx = t[0];
      f.tz = t[1];
      f.x = b.pts[q.k][0];
      f.z = b.pts[q.k][1];
      f.k = o.k;
      this.d = q.e + (q.e >= 0 ? 1 : -1) * (HALF + 2);
      this.off = q.a;
    } else {
      this.br = null;
      if (ma < 1e8) {
        const s = mi * T.ds + mu;
        D = s + L * Math.round((this.dist - s) / L);
        this.off = ma;
      } else {
        D = this.dist;
        this.off = 99;
      }
      const c = C[k],
        R = Math.hypot(this.x - c.x, this.z - c.z);
      if ((R < 34 && (!c.fin || D >= D1)) || (D > D1 && D < D1 + 90 && !c.fin)) {
        this.cp++;
        this.cpn = this.cp;
      } else D = Math.min(D, D1 - (c.fin ? 0.02 : 1));
      this.dist = D;
      this.s = (((mi * T.ds + mu) % L) + L) % L;
      this.d = ma < 1e8 ? md : this.d;
      frame(T, this.s, f);
    }
    const e = 2.4,
      h0 = G.base(this.x + f.tx * e, this.z + f.tz * e),
      h1 = G.base(this.x - f.tx * e, this.z - f.tz * e);
    f.ty = clamp((h0 - h1) / (2 * e), -0.14, 0.14);
    f.bank = 0;
    this.fwd = Math.cos(this.yaw) * f.tz + Math.sin(this.yaw) * f.tx;
    this.lat = Math.sin(this.yaw) * f.tz - Math.cos(this.yaw) * f.tx;
  }
  relocate() {
    if (this.T.free && this.me) return this.leg();
    const T = this.T,
      l = locate(T, this.x, this.z, this.s);
    let q = l.s - this.s;
    if (q > T.L / 2) q -= T.L;
    if (q < -T.L / 2) q += T.L;
    this.dist += q;
    this.s = l.s;
    this.d = l.d;
    frame(T, l.s, this.f);
    this.fwd = Math.cos(this.yaw) * this.f.tz + Math.sin(this.yaw) * this.f.tx;
  }
  hitWall(nx, nz, pen) {
    this.scr = Math.hypot(this.vx, this.vz);
    this.sx = this.x - nx * 1.1;
    this.sz = this.z - nz * 1.1;
    this.x += nx * pen;
    this.z += nz * pen;
    const vn = this.vx * nx + this.vz * nz;
    if (vn < 0) {
      const J = -vn * (vn < -9 ? 1.18 : 1.03);
      this.vx += nx * J;
      this.vz += nz * J;
      const k = 1 - Math.min(0.08, -vn * 0.004);
      this.vx *= k;
      this.vz *= k;
      if (-vn > this.hit) {
        this.hit = -vn;
        this.hx = this.x - nx * 1.1;
        this.hz = this.z - nz * 1.1;
        this.hnx = nx;
        this.hnz = nz;
      }
      const sp = Math.hypot(this.vx, this.vz);
      if (sp > 4) {
        const hd = Math.atan2(this.vx, this.vz);
        let e = hd - this.yaw;
        e = Math.atan2(Math.sin(e), Math.cos(e));
        if (Math.abs(e) < 1.4) {
          this.yaw += e * 0.085;
          this.r = this.r * 0.86 + clamp(e * 3.2, -2.2, 2.2) * 0.12;
          this.ds = 0;
        }
      }
    }
  }
  // машина для стен: три круга по длине и четыре угла бамперов, чтобы нос и крылья не торчали сквозь ограждение
  hull() {
    if (this.hu_ && this.hu_.f === this.fL) return this.hu_;
    const F = this.fL || 2.3,
      B = this.rL || -2.3,
      w = this.hw - 0.04,
      q = 0.24,
      x = Math.max(0.5, Math.min(w, this.nW || w) - q);
    const L = [
      [0, Math.min(F - w, (1.42 * F) / 2.3), w],
      [0, -0.05, w],
      [0, Math.max(B + w, (-1.42 * -B) / 2.3), w],
      [x, F - q, q],
      [-x, F - q, q],
      [x, B + q, q],
      [-x, B + q, q],
    ];
    L.f = this.fL;
    return (this.hu_ = L);
  }
  solids() {
    const T = this.T,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    for (const [a, o, r] of this.hull()) {
      const X = this.x + s * o + c * a,
        Z = this.z + c * o - s * a,
        p = T.rim ? T.rim(this, X, Z, r) : T.push(X, Z, r, this.alt);
      if (p) {
        this.hitWall(p[0], p[1], p[2]);
        if (o) {
          const l = p[0] * c - p[1] * s,
            m = l * o - (p[0] * s + p[1] * c) * a;
          this.r += clamp(m * 0.1 * Math.min(8, Math.hypot(this.vx, this.vz)), -0.5, 0.5) * 0.12;
        }
        this.wall = 1;
      }
    }
    if (this.alt > 0.3 || this.ovr) T.fend?.(this);
    T.box?.(this);
  }
  walls() {
    if (this.T.fk) forkWall(this);
    if (this.T.free || this.T.rim) return this.solids(); // край знает solid.js: ровно там, где стоит ограда
    const f = this.f;
    const w = this.d > 0 ? f.wl : f.wr,
      sg = this.d > 0 ? 1 : -1,
      q = Math.abs(Math.sin(this.yaw) * f.tz - Math.cos(this.yaw) * f.tx),
      ext = this.hw * Math.sqrt(Math.max(0, 1 - q * q)) + this.hl * q + 0.03,
      pen = Math.abs(this.d) + ext - (w - 0.07);
    if (pen > 0) {
      const nx = -f.tz * sg,
        nz = f.tx * sg;
      this.scr = Math.hypot(this.vx, this.vz);
      this.sx = this.x - nx * 1.1;
      this.sz = this.z - nz * 1.1;
      this.x += nx * pen;
      this.z += nz * pen;
      const vn = this.vx * nx + this.vz * nz;
      if (vn < 0) {
        const J = -vn * 1.28;
        this.vx += nx * J;
        this.vz += nz * J;
        const k = 1 - Math.min(0.12, -vn * 0.012);
        this.vx *= k;
        this.vz *= k;
        if (-vn > this.hit) {
          this.hit = -vn;
          this.hx = this.x - nx * 1.1;
          this.hz = this.z - nz * 1.1;
          this.hnx = nx;
          this.hnz = nz;
        }
        const hd = Math.atan2(f.tx, f.tz);
        let e = hd - this.yaw;
        e = Math.atan2(Math.sin(e), Math.cos(e));
        if (Math.abs(e) < 1.3) this.r += clamp(e * -vn * 0.35, -1.6, 1.6);
        this.wall = sg;
      }
    }
    T_box(this);
  }
  crash(vy, spin) {
    this.wr = new Tumble(this.T, this, vy, spin);
    this.wrT = 0;
    this.nosOn = false;
    this.nosM = this.nx = 0;
    this.alt = this.air = this.rp = this.va = this.rl = this.fp = 0;
    this.tr = null;
    this.thr = this.brk = 0;
  }
  stepWreck(dt) {
    const b = this.wr;
    b.step(dt);
    this.x = b.p[0];
    this.z = b.p[2];
    this.vx = b.v[0];
    this.vz = b.v[2];
    this.relocate();
    this.speed = Math.hypot(b.v[0], b.v[2]);
    this.wrT += dt;
    for (let i = 0; i < 4; i++) this.om[i] *= 1 - dt * 0.8;
    this.rpm += (900 - this.rpm) * dt * 3;
    this.surf[0] = this.surf[1] = 0;
    this.slipR = this.slipF = this.spin = this.lock = 0;
  }
  shift(k) {
    const g = this.gear + k;
    if (g < 1 || g > 7 || this.shiftT > 0) return;
    this.gear = g;
    this.shiftT = (k > 0 ? 0.075 : 0.1) * (this.shK || 1);
    this.shifted = k;
    if (k > 0 && this.thr > 0.6) this.pop = 1;
    else if (k < 0 && this.rpm > 4300) this.pop = 0.65;
  }
}
const T_box = c => c.T.box?.(c);
// автопилот на полной физике (после финиша и в меню)
export function pilot(c, I = {}, pace = 0.96, off = 0) {
  const T = c.T,
    la = 7 + c.speed * 0.42,
    f = frame(T, c.s + la, pilot.f || (pilot.f = {})),
    F2 = c.fkP && T.forks ? forkAt(T, c.s + la) : null, // автопилот проверки едет по второй дороге развилки
    o = F2 ? midAt(T, F2, c.s + la) + F2.line[f.i] : clamp(f.line + off, -HALF + 1.6, HALF - 1.6),
    dx = f.x + f.tz * o - c.x,
    dz = f.z - f.tx * o - c.z;
  let e = Math.atan2(dx, dz) - c.yaw;
  e = Math.atan2(Math.sin(e), Math.cos(e));
  const need = Math.atan((2 * WB * Math.sin(e)) / Math.hypot(dx, dz)),
    sp = Math.max(c.speed, 1),
    mg = 2.06 * (9.81 + (DOWN / MASS) * sp * sp),
    mx = clamp(((WB * mg) / Math.max(sp * sp, 70)) * 0.95 + 0.088, 0.085, 0.56);
  I.st = clamp((need * 1.3 - c.r * 0.02) / mx, -1, 1);
  I.fast = 1;
  const i = Math.floor((c.s + c.speed * 0.1) / T.ds) % T.N,
    v = (F2 ? F2.v : T.v)[i] * pace;
  const er = v - c.speed;
  I.th = er > 0 ? clamp(er * 0.6, 0, 1) : 0;
  I.br = er < -0.6 ? clamp(-er * 0.35, 0, 1) : 0;
  I.hb = 0;
  return I;
}
// соперник: линия, прогноз и манёвры в brain.js, здесь его машина
const NOSOUL = {},
  OQ = {},
  A_ = T => plan(T),
  HOLDK = [
    [[0.86, 0.74], [0.86, 0.74]],
    [[0.86, 0.74], [0.86, 0.74]],
    [[0.66, 0.52], [0.77, 0.7]],
    [[0.62, 0.5], [0.8, 0.72]],
  ]; // ниже какой доли своего темпа не опускается, поджидая игрока: охотник и тот, кто едет за победой; рядом и вдали
export class Rival {
  constructor(T, skill, seed) {
    this.T = T;
    this.skill = skill;
    this.f = {};
    this.wy = [0, 0, 0, 0];
    this.R = rng(seed);
    Object.assign(this, {
      s: 0,
      d: 0,
      dist: 0,
      v: 0,
      dv: 0,
      side: 0,
      sideT: 0,
      yaw: 0,
      ys: 0,
      wheel: 0,
      ax: 0,
      ay: 0,
      pitch: 0,
      roll: 0,
      heave: 0,
      steer: 0,
      brk: 0,
      bv: 0,
      by: 0,
      pop: 0,
      dmg: 0,
      ghost: 0,
      wr: null,
      wrT: 0,
      nosOn: false,
      nosM: 0,
      nosT: 0,
      alt: 0,
      va: 0,
      gh: 0,
      air: 0,
      rp: 0,
      nosC: 4 + (seed % 11),
      speed: 0,
      gear: 1,
      rpm: 1100,
      ph: seed % 10,
      surf: [0, 0],
      slipR: 0,
      vx: 0,
      vz: 0,
      react: 0.12 + (seed % 7) * 0.035,
      hit: 0,
      f2: {},
      rl: 0,
      fp: 0,
      tr: null,
      did: null,
      ram: 0,
      agg: 0,
      block: 0,
      dodge: 0,
      band: 0,
      leg: 0, // легенда: 1, в карьере 0,5. Короткие пути всегда, отстала: едет на пределе и ещё чуть быстрее
      rush: 0, // секунд: только что появилась позади далеко уехавшего игрока и рвётся вперёд
      cutP: 0.4, // как часто сворачивает на короткий путь
      cut: null,
      edge: 1, // во сколько раз он сильнее полностью прокачанной машины игрока: профи и легенды (EDGE в main.js)
      held: false, // охотник: держится рядом с тобой, пока не пора уезжать
      hunt: false,
      cool: 0,
      sl: 0,
      hq: 0,
      hp_: 0,
    });
  }
  place(s, d) {
    this.dist = s;
    this.d = d;
    this.side = 0;
    this.v = this.dv = this.bv = this.by = this.ys = this.hq = this.hp_ = this.sl = 0;
    frame(this.T, s, this.f);
    this.s = this.f.s;
    this.alt = this.va = this.gh = this.air = this.rp = this.rl = this.fp = 0;
    this.tn = this.uT = this.rv = 0;
    this.tr = this.rf = this.cut = null;
    this.pose();
  }
  pose() {
    const f = this.f;
    this.x = f.x + f.tz * this.d;
    this.z = f.z - f.tx * this.d;
  }
  crash(vy, spin) {
    this.wr = new Tumble(this.T, this, vy, spin);
    this.uT = this.rv = this.tn = 0;
    this.wrT = 0;
    this.nosOn = false;
    this.pop = 0;
    this.brk = 0;
  }
  stepWreck(dt) {
    const T = this.T,
      b = this.wr;
    b.step(dt);
    this.wrT += dt;
    this.x = b.p[0];
    this.z = b.p[2];
    const l = locate(T, this.x, this.z, this.s);
    this.dist += apart(T, l.s, this.dist); // пройденный путь всегда сходится с местом на дороге, иначе черту засчитает раньше или позже
    this.s = l.s;
    this.d = l.d;
    frame(T, l.s, this.f);
    this.speed = this.v = Math.hypot(b.v[0], b.v[2]);
    this.vx = b.v[0];
    this.vz = b.v[2];
    if (this.wrT > 4.2 / this.edge ** 2) {
      this.wr = null;
      this.dmg = 0;
      this.fixed = true;
      this.ghost = 2;
      const i = Math.floor(this.s / T.ds) % T.N;
      put(this, this.dist, this.d, T.line[i]);
      this.alt = this.air = this.va = this.rp = 0;
      this.v = T.v[i] * 0.5 * this.edge ** 2;
    }
  }
  // короткий путь через крышу: соперники тоже по нему летают
  roof(dt, cars) {
    const T = this.T,
      r = this.rf,
      P = r.D.pts,
      v1 = (Math.min(74, 40 + 30 * this.skill) + (this.nosOn ? 5 : 0)) * Math.min(this.leg ? 1.15 : 1.08, this.edge) * (this.rush > 0 ? 1.06 : 1);
    if (this.rush > 0) this.rush -= dt;
    // тот, кто впереди в этом же проезде: обходит его стороной, а если тесно, держится сзади
    let v0 = v1,
      side = 0;
    for (const c of cars) {
      if (c === this || c.wr || (Math.abs((c.alt || 0) - this.alt) > 2.5 && c.rf?.D !== r.D)) continue; // тот, кто ниже на том же пути, важен: на него и приземлишься
      const dx = c.x - this.x,
        dz = c.z - this.z,
        g = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw),
        l = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
      if (g < -4 || g > 7 + this.v * 0.5 || Math.abs(l) > 3.4) continue;
      if (Math.abs(l) < 2.3 && Math.abs((c.alt || 0) - this.alt) < 2.5) side = l > 0 || (l == 0 && this.ph > 5) ? -1 : 1;
      // во второй половине все съезжаются к выходу: там идут уже друг за другом
      if (g > 0 && Math.abs(l) < (r.u > r.D.L * 0.45 ? 3.4 : 2)) v0 = Math.min(v0, (c.speed ?? c.v ?? 0) + (g < 7 ? g - 8 : Math.sqrt(20 * (g - 7)) - 0.5));
    }
    r.o += clamp((side ? clamp(r.o + side * 2.6, -3, 3) : clamp(r.o, -3, 3)) - r.o, -(Math.abs(r.o) > 3 ? 8.5 : 3.4) * dt, (Math.abs(r.o) > 3 ? 8.5 : 3.4) * dt);
    this.v = Math.max(0, this.v + clamp(v0 - this.v, -14 * dt, 7 * this.edge ** 2 * dt));
    r.u += this.v * dt;
    let k = r.k;
    while (k < P.length - 2 && P[k + 1][2] < r.u) k++;
    r.k = k;
    const a = P[k],
      b = P[k + 1],
      w = clamp((r.u - a[2]) / (b[2] - a[2]), 0, 1),
      x = lerp(a[0], b[0], w),
      z = lerp(a[1], b[1], w),
      yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    let e = yaw - this.yaw;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    this.yaw += e * Math.min(1, dt * 9);
    this.steer = clamp(e * 2, -0.4, 0.4);
    const o = r.o * (1 - 0.8 * sstep(0.8, 1, r.u / r.D.L));
    this.x = x + Math.cos(yaw) * o;
    this.z = z - Math.sin(yaw) * o;
    const g = T.plat(this.x, this.z, this.alt);
    this.va -= 10.9 * dt;
    this.alt = Math.min(this.alt + this.va * dt, T.gr.ceil(this.x, this.z));
    if (this.alt <= g) {
      this.va = clamp((g - (r.g ?? g)) / dt, -this.v * 0.2, this.v * 0.2);
      this.alt = g;
      this.air = 0;
    } else this.air += dt;
    r.g = g;
    this.rp +=
      ((this.air > 0.05 ? clamp(-this.va * 0.028, -0.24, 0.2) : -Math.atan2(this.va, Math.max(this.v, 5))) - this.rp) * Math.min(1, dt * 7);
    this.roll = clamp(-e * 0.3, -0.06, 0.06);
    this.dist = r.d0 + (r.D.s1 - r.D.s0) * clamp(r.u / r.D.L, 0, 1);
    const f = this.f;
    f.y = T.gy(this.x, this.z);
    f.x = this.x;
    f.z = this.z;
    f.tx = Math.sin(yaw);
    f.tz = Math.cos(yaw);
    this.s = ((this.dist % T.L) + T.L) % T.L;
    this.d = 0;
    // у въезда и у выезда его видят те, кто едет по дороге: место поперёк настоящее
    if (r.u < 45 || r.u > r.D.L - 80) {
      const l = locate(T, this.x, this.z, r.u < 45 ? r.D.s0 : r.D.s1);
      if (Math.abs(l.d) < HALF + 4) {
        this.s = l.s;
        this.d = l.d;
      }
    }
    f.s = this.s;
    f.i = Math.floor(this.s / T.ds) % T.N;
    f.ty = f.bank = 0;
    this.speed = this.v;
    this.vx = f.tx * this.v;
    this.vz = f.tz * this.v;
    this.fwd = 1;
    this.wheel += (this.v / RW) * dt;
    this.brk = 0;
    this.nosT -= dt;
    this.nosOn = this.nosT > 0;
    this.nosM = this.nosOn ? 1 : 0;
    this.gear = clamp(1 + Math.floor(this.v / 13), 1, 7);
    this.rpm = 3200 + ((this.v % 13) / 13) * 4600;
    for (let i = 0; i < 4; i++) this.wy[i] = 0;
    if (r.u >= r.D.L) {
      this.rf = null;
      const l = locate(T, this.x, this.z, r.D.s1);
      frame(T, l.s, f);
      this.dist += apart(T, l.s, this.dist);
      this.s = l.s;
      this.d = clamp(l.d, -HALF + 1, HALF - 1);
      this.dv = this.dy = 0;
    }
  }
  step(dt, go, cars, t) {
    if (!this.fkIn) {
      // место перестало быть числом (такого быть не должно): едет дальше с последнего верного места
      if (Number.isFinite(this.s + this.d + this.v + this.dist + this.dv + this.bv)) ((this.gS = this.s), (this.gD = this.d), (this.gO = this.dist));
      else if (this.gS != null) ((this.s = this.gS), (this.d = this.gD), (this.dist = this.gO), (this.v = 12), (this.dv = this.bv = 0), (this.tac = null));
    }
    if (this.T.forks && !this.fkIn) {
      plan(this.T);
      return forkStep(this, dt, go, cars, t, frame);
    }
    if (this.wr) {
      this.rf = null;
      return this.stepWreck(dt);
    }
    if (this.ghost > 0) this.ghost -= dt;
    const T = this.T,
      f = this.f;
    if (this.rf) return this.roof(dt, cars);
    // короткий путь: решает один раз метров за сто, заранее перестраивается к съезду и сворачивает. Легенда сворачивает всегда
    let turn = 1e9;
    if (T.dia && !this.hunt && go > this.react) {
      const far = D => {
        const g = D.s0 - this.s;
        return g > T.L / 2 ? g - T.L : g < -T.L / 2 ? g + T.L : g;
      };
      if (!this.cut)
        for (const D of T.dia) {
          const g = far(D);
          if (g > 0 && g < 130 + this.v * 3.2) {
            this.cut = { D, on: this.fair && this.lv > 1 ? plan(T).gain(D, this) > 0.15 : this.R() < this.cutP }; // в честном темпе считает, что быстрее
            break;
          }
        }
      const q = this.cut;
      if (q) {
        const g = far(q.D),
          e = this.d - q.D.d0;
        if (g < -16 || g > 620) this.cut = null;
        else if (q.on) {
          turn = g;
          // легенда садится прямо в проезд, если к съезду подлетела с трамплина
          const fly = this.air >= 0.05,
            can = !fly || (this.leg && this.alt < 4.2 && Math.abs(this.rl) < 0.15 && Math.abs(this.fp) < 0.15);
          if (g <= 0.2 && can && this.v > (this.leg ? 6 : 18) && Math.abs(e) < (this.leg ? 7.5 : 3.6)) {
            this.cut = null;
            this.rf = { D: q.D, u: Math.max(0, -g), k: 0, o: e, d0: this.dist + Math.min(0, g) };
            if (fly) this.tr = null;
            else this.alt = this.va = 0;
            this.rl = this.fp = 0;
            return this.roof(dt, cars);
          }
        }
      }
    }
    if (go > this.react) {
      const K = this.edge,
        ace = K > 1.1 ? 2 : K > 1.02 ? 1 : 0, // 1 профи, 2 легенда
        l = this.lv ?? (ace ? ace + 1 : 1),
        ch = this.soul || NOSOUL,
        A = plan(T),
        i = Math.floor(this.s / T.ds) % T.N,
        // сколько держат его шины и сколько из этого он решается взять. Прямую решают мотор и воздух ниже
        grip = (this.pw ? this.crn || 1 : 1) * this.skill * K * (1 + (l > 2 ? 0.003 : l > 1 ? 0.006 : 0.012) * Math.sin(t * 0.21 + this.ph * 3)),
        me = cars.find(c => c.me);
      let pg = 1e9;
      if (me) {
        pg = me.dist - this.dist;
        if (this.hunt) {
          pg = me.s - this.s;
          if (pg > T.L / 2) pg -= T.L;
          if (pg < -T.L / 2) pg += T.L;
        }
      }
      // ---------- ошибки: новичок и гонщик иногда проскакивают точку торможения и вылетают шире
      if (WIT.err[l] && !this.hunt && (this.erN = (this.erN ?? WIT.err[l] * (0.5 + this.R())) - dt) < 0 && A.V[l][(i + 14) % T.N] * grip < this.v - 4) {
        this.erN = WIT.err[l] * (0.6 + 0.8 * this.R());
        this.erT = 1.5;
      }
      if (this.erT > 0) this.erT -= dt;
      const late = this.erT > 0 ? (this.erT > 0.9 ? 1.05 : 0.93) : 1;
      let cap = Math.min(vAt(A, l, i, this.d), vAt(A, l, (i + Math.round((this.v * 0.27) / K / T.ds)) % T.N, this.d)) * grip * late;
      if (this.emp > 0) {
        this.emp -= dt;
        cap *= 0.4;
        this.nosT = 0;
      }
      if (this.hw_ > 0) cap *= 0.9;
      // Белый Акула входит чуть тише, зато на выходе держит полный газ и дорогу шире
      if (ch.exit) cap *= A.V[l][(i + 10) % T.N] < A.V[l][i] - 0.5 ? 0.955 : 1.035;
      if (this.rush > 0) {
        this.rush -= dt;
        cap *= 1.06;
      }
      cap = Math.min(cap, 114 * K); // выше 410 км/ч машины игры не едут и с нитро; сильный соперник быстрее ровно во столько, во сколько он сильнее
      if (turn < 400) cap = Math.min(cap, Math.sqrt(6600 + 26 * Math.max(0, turn))); // к съезду подходит на такой скорости, чтобы вписаться
      // ---------- что видит: сколько секунд до торможения, что лежит на дороге. Десяток раз в секунду, каждый в свой черёд
      const think = (this.thT = (this.thT ?? (this.ph % 1) * 0.1) - dt) <= 0;
      if (think) {
        this.thT = 1 / WIT.tick[l];
        let j = 2;
        for (const e = (this.v * 4.6) / T.ds; j < e; j += 3) if (A.V[l][(i + j) % T.N] * grip < this.v + 3) break;
        this.clr = (j * T.ds) / Math.max(this.v, 8);
      }
      if ((this.lkT = (this.lkT ?? (this.ph % 1) * 0.3) - dt) < 0) {
        this.lkT = 0.26;
        this.look(l, pg);
      }
      // ---------- нитро
      this.nosC -= dt;
      this.fuel(dt, go, l, ace, i, pg, cars, me, grip, ch);
      // ---------- держится ли рядом с игроком
      let base = null,
        turned = false;
      if (me && this.hunt) {
        // своё место в строю назначает police.js: ord.g метров впереди игрока, ord.d поперёк дороги
        const o = this.ord,
          e = pg + (o?.g ?? -14); // сколько ещё ехать до своего места
        // ты развернулся: строй разворачивается за тобой и гонит тебя против хода трассы (tn: твоя скорость в ту сторону, места в строю считаются по ходу погони)
        turned = this.tn > 0 || this.uT > 0.4;
        if (this.tn > 0) {
          const far = (o?.g ?? -14) - pg;
          let V = this.tn + clamp(far * 0.85, -18, 34);
          if (this.tn > 8 && far < -9) V = Math.max(V, 7);
          for (let j = 1; j < (this.rv || 0) * 1.4 + 20; j += 8) V = Math.min(V, Math.sqrt(T.v[(i - Math.round(j / T.ds) + T.N * 2) % T.N] ** 2 * K * K * 1.2 + 18 * j));
          if (o?.ram) V = Math.max(V, this.tn + 5);
          this.rvT = Math.max(0.01, o?.v != null ? Math.min(V, o.v) : V);
        }
        cap = clamp(me.speed + clamp(e * 0.85, e < -70 ? Math.min(-18, me.speed * -0.45) : -18, 34), 0, T.v[i] * K * 1.24 + 9);
        if (me.speed > 8 && e < -9 && !me.wr) cap = Math.max(cap, 7); // далеко впереди тебя катится потихоньку, а не стоит столбом
        if (o?.v != null) cap = Math.min(cap, o.v);
        if (turned) {
          cap = 0;
          this.nosT = 0;
          this.v = Math.max(0, this.v - 9 * dt);
        } else if (me.speed < 7 && !me.wr && e < -2.5 && o) this.rvT = Math.min(11, -e * 0.7);
        this.cool -= dt;
        if (o?.ram && !turned) this.ram = 0.12;
        // застрял: через 0,7 с ищет другую дорогу, через 1,4 с сдаёт назад и просит поменять ему место
        const mv_ = Math.abs(this.dist - (this.jD ?? this.dist)) / dt;
        this.jD = this.dist;
        if (go > 3 && !turned && me.speed > 8 && !me.wr && !(this.emp > 0) && !(this.back > 0) && Math.abs(e) > 9 && Math.min(mv_, this.v) < 3) {
          this.jam = (this.jam || 0) + dt;
          if (this.jam > 0.7 && !this.jS) {
            this.jS = (this.d > 0 ? -1 : 1) * (this.jN && this.jN % 2 ? -1 : 1); // туда, где больше дороги; второй раз с другой стороны
            this.jN = (this.jN || 0) + 1;
            if (this.tac) this.tac.till = 0;
          }
          if (this.jam > 1.4) {
            this.back = 0.85;
            this.swap = 1;
            this.jam = 0;
          }
        } else if (this.v > 9 && !(this.back > 0)) this.jam = this.jS = 0;
        if (e > 40 && this.nosT <= 0 && this.nosC < 0 && Math.abs(T.lk[i]) < 0.005) {
          this.nosT = 1.5;
          this.nosC = 3;
        }
        // далеко: едет своей линией, рядом: на своё место
        const w = sstep(16, 60, Math.abs(e)),
          od = o ? o.d : me.d;
        base = q => lerp(od, A.L[l][q], w);
      } else if (me) {
        if (this.band && pg < -40) cap *= 1 - this.band * sstep(25, 190, -pg);
        // охотник держится у тебя на прицеле, но ползти ради этого не станет: ниже своей доли темпа не опускается, а ближе к концу едет во всю силу
        this.hold_ = 0;
        this.pace_ ??= 50;
        if (!me.wr && me.speed > 8) this.pace_ += (me.speed - this.pace_) * Math.min(1, dt / 12); // обычный темп игрока, а не то, что он делает сию секунду
        // какую долю лучшей скорости берёт игрок на своём месте трассы: по ней и в поворотах, и на прямых видно, как держаться рядом
        const top = this.held == 4 ? 1e9 : 95; // на длинных прямых линия разрешает и 500 км/ч, а машины столько не едут
        if ((this.held == 4 || this.near) && !me.wr && me.speed > 8) this.rt_ = (this.rt_ ??= 0.8) + (clamp(me.speed / clamp(A.V[l][Math.floor(me.s / T.ds) % T.N], 20, top), 0.35, 1.3) - this.rt_) * Math.min(1, dt / 5);
        if (this.held == 4) {
          // босс: до последнего километра дуэль идёт рядом, дальше он уезжает во всю силу
          const E = this.end || 1e9,
            at = (ch.at ?? 60) + (ch.wave ? ch.wave * Math.sin(t * 0.13) : 0), // у каждого босса своё место в дуэли: кто дверь в дверь, кто впереди, кто в мешке за кормой
            x = -pg - at;
          if (this.dist < Math.max(E * 0.7, E - 750 - Math.max(0, 60 - at) * 3)) {
            if (x > -60) cap = Math.min(cap, Math.max(A.V[l][i] * (this.rt_ ?? 0.8) * (1 - clamp(x / 260, -0.22, 0.24) - 0.14 * sstep(60, 240, x)), Math.min(cap, 95) * 0.52)); // порог считаем от скорости, которую машина берёт на деле: на длинной прямой линия разрешает 440 км/ч, и босс не мог ехать тише 230
            this.hold_ = x > -20 ? 1 : 0;
          } else if (pg < 6) cap = Math.min(cap, Math.max(this.pace_ * [1.05, 1.07, 1.1, 1.13][l], cap * 0.55)); // последний рывок: быстрее тебя, но бак, сбережённый к финишу, ещё решает
        } else if (this.held == 5) {
          // «на вылет» в карьере: трое слабых держатся сразу за тобой и давят. Едешь чисто, вылетают они; ошибся, вылетаешь ты
          const q = sstep(-50, -6, -pg);
          cap = Math.min(cap, lerp(cap, Math.max(this.pace_ * (me.wr ? 0.35 : lerp(0.93, 0.55, sstep(-10, 60, -pg))), Math.min(cap, 95) * 0.3), q)); // после твоей аварии они ждут: одна ошибка ещё не вылет, две подряд уже да
          this.hold_ = q > 0.25 ? 1 : 0;
        } else if (this.held && pg < -20 && this.dist < (this.near ? Math.max((this.end || 1e9) * 0.7, (this.end || 1e9) - 2400) : (this.end || 1e9) * 0.7)) {
          const Q = this.held, // 1 охотник, 2 едет за победой, 3 гонщик
            h = HOLDK[l][Q > 1 ? 1 : 0],
            nr = this.near ? 0.16 : 0, // карьеру проходят и на средней машине: пелотон держится ближе, развязка на последних километрах
            q = Q > 1 ? (nr ? sstep(70, 240, -pg) : sstep(120, 380, -pg)) : sstep(24, 130, -pg);
          cap = Math.min(cap, lerp(cap, Math.max(this.pace_ * (Q > 1 ? 1.02 : 0.97), cap * (lerp(h[0], h[1], sstep(180, 520, -pg)) - nr)), q));
          this.hold_ = q > 0.25 ? 1 : 0;
        }
        // карьера: и на последних километрах вырваться вперёд могут, а уехать на полминуты нет: на прямых соляной равнины это решало всё
        if (this.near && this.held != 4 && pg < -8) cap = Math.min(cap, Math.max(Math.min(A.V[l][i], top) * (this.rt_ ?? 0.8) * [1.03, 1.05, 1.08, 1.11][l], cap * 0.6));
        if (pg > 14 && !this.fair) cap *= 1 + (0.035 + 0.05 * this.leg) * sstep(14, 90, pg); // отстал: едет на пределе. Легенда ещё и быстрее своей машины: так велел владелец
        this.cool -= dt;
        this.fight(dt, cars, me, go, l, ch, i);
      }
      const ramming = this.ram > 0 && (this.hunt ? me : this.foe || me);
      if (ramming) this.ram -= dt;
      const solo = !!(ramming || this.hunt);
      // ---------- воздушный мешок: за чужой кормой тянет вперёд так же, как игрока. И кто стоит вплотную
      let tow = 0,
        push = 0;
      const wr = g => (g > T.L / 2 ? g - T.L : g < -T.L / 2 ? g + T.L : g);
      for (const c of cars) {
        if (c === this || c.ghost > 0 || (c.me && solo)) continue;
        const g = wr(c.s - this.s);
        if (g > 5 && g < 30 && Math.abs(c.d - this.d) < 1.7 && !c.onc && !c.still && c.speed > 9) tow = 1;
        if (!c.tr && c !== ramming && Math.abs(g) < 5.4 && Math.abs((c.alt || 0) - this.alt) < 1.6) {
          const m = (this.hw || 1.02) + (c.hw || 1.02) + 0.42 - Math.abs(c.d - this.d);
          if (m > 0) push += (this.d > c.d || (this.d == c.d && this.ph > 5) ? 1 : -1) * m;
        }
      }
      this.sl = tow && this.v > 28 && this.air < 0.05 ? Math.min(1.5, this.sl + dt) : Math.max(0, this.sl - dt * 2);
      // ---------- манёвр
      const lat = WIT.lat[l] * (0.7 + 0.3 * Math.min(K, 1.2));
      if (think || !this.tac) {
        const q = OQ;
        q.t = go;
        q.base = base || (w => A.L[l][w % T.N]);
        q.grip = grip;
        q.lat = lat;
        q.solo = solo;
        q.turn = turn;
        q.hop = this.air > 0.05;
        q.clear = this.clr;
        q.guard = this.hunt ? 0 : (this.block || 0) * (ch.guard || 1);
        q.bendK = T.k[(i + 20) % T.N];
        q.brake = (this.clr < 1.1 && Math.abs(q.bendK) > 0.004) || (ch.dive && Math.abs(q.bendK) > 0.0026); // Стальной Клык ныряет внутрь в любом повороте
        q.loot = this.hunt || this.air > 0.05 || turn < 200 ? null : this.loot;
        decide(this, cars, q);
      }
      const M = this.tac,
        L0 = A.L[l];
      let rel = M.rel && !base,
        want = M.rel ? (base ? base(i) : L0[i]) + M.w : M.w,
        ff = rel ? ((L0[(i + 2) % T.N] - L0[(i - 1 + T.N) % T.N]) / (3 * T.ds)) * this.v : 0;
      if (WIT.noise[l] && rel) want += WIT.noise[l] * noise(this.dist * 0.012, this.ph * 9);
      if (this.erT > 0) want -= Math.sign(T.k[i]) * 2.6;
      want += push * 0.9;
      if (!ramming) cap = Math.min(cap, M.v);
      // от летящего снаряда виляет
      if (this.ev > 0) {
        this.ev -= dt;
        want = clamp(this.d + this.evs * 4.5, -HALF + 1.4, HALF - 1.4);
        rel = 0;
        ff = 0;
        this.dodge = 0.3;
      }
      // к съезду
      if (turn < 1e9) {
        const w = 1 - sstep(60 + this.v * 1.8, 120 + this.v * 3, turn);
        if (w > 0) {
          want = lerp(want, this.cut.D.d0 + (((this.ph * 7) % 3) - 1) * 0.8, w);
          ff *= 1 - w;
        }
        // перед съездом объезжает любой трамплин: иначе пролетит мимо
        const j = T.ramps.find(q => {
          const g = wr(q.s - this.s);
          return g < turn && g > turn - 170 && g > -10 && g < 110;
        });
        if (j && Math.abs(want - j.d) < j.w + (T.free ? 3 : 1.25)) want = j.d - Math.sign(j.d) * (j.w + (T.free ? 3.2 : 1.3));
        this.queue(cars, turn, wr, q => (cap = Math.min(cap, q)));
      }
      if (ramming) {
        want = ramming.d;
        ff = rel = 0;
      }
      if (this.jS) {
        want = clamp(this.d + this.jS * 4, -HALF + 1.2, HALF - 1.2);
        ff = rel = 0;
      }
      want = clamp(want, -HALF + 1.1 - (ramming ? 2 : 0), HALF - 1.1 + (ramming ? 2 : 0));
      if (Math.abs(this.d) > HALF) cap *= 0.8;
      // тот же мотор, тот же воздух и то же нитро, что у машины игрока (Car.step)
      const pw = this.pw || 1,
        v_ = this.v / K, // сильнее в K раз: та же машина, но всё происходит в K раз быстрее (скорость ×K, разгон и тормоза ×K²)
        amax =
          (Math.min(8.8 * Math.min(1.35, Math.sqrt(pw)) * (v_ < 45 ? lerp(this.accK || 1, 1, sstep(16, 45, v_)) : 1), (410000 * pw * (this.fair ? 0.82 : 1) * (1 - 0.28 * Math.min(1, this.dmg || 0))) / MASS / Math.max(v_, 9)) * (1 - sstep(90 / (this.finK || 1), 93 / (this.finK || 1), v_)) - // коробка кончается на той же скорости, дальше разгоняет только нитро
          (DRAG * (this.dragK || 1) * v_ * v_) / MASS -
          f.ty * 9.81 +
          (this.nosOn ? (this.nosP || 1) * (this.n2 ? 15 * (1 - sstep(116, 140, v_)) : 9.4 * (1 - sstep(102, 124, v_))) : 0)) *
          K *
          K;
      const e = cap - this.v;
      const a = clamp(
        e * 3.2 * K,
        -17 * (this.brkQ || 1) * K * K,
        (this.fair && amax > 0 ? amax * WIT.gas[l] : amax) + (this.sl > 0 ? 2.6 * Math.min(1, this.sl) : 0) + (this.leg && pg < 1e9 && !this.fair ? 3 * this.leg * sstep(20, 140, pg) : 0) + (this.rush > 0 ? 3 : 0),
      );
      this.v = Math.max(0, this.v + a * dt);
      this.ax += (a - this.ax) * Math.min(1, dt * 10);
      this.brk = a < -3 ? 1 : 0;
      if (this.dodge > 0) this.dodge -= dt;
      // руль: по линии едет заранее, поправка к ней ограничена, как у живых рук
      const hot = ramming || this.dodge > 0,
        mv = Math.min(ramming ? 7.5 : this.dodge > 0 ? Math.max(6.5, lat) : turn < 60 + this.v * 1.5 ? Math.max(6, lat) : lat, this.v * (hot ? 0.2 : 0.12)) * K,
        c0 = this.dv - (this.ffm === !!rel ? this.ffv || 0 : ff),
        er = want - this.d,
        sv = hot ? 24 : l > 1 ? 12 : 9, // как резко двигает машину вбок, м/с²
        c1 = clamp(clamp(Math.sign(er) * Math.min(Math.abs(er) * (l > 1 ? 2.1 : 1.7), Math.sqrt(1.5 * sv * Math.abs(er))) * K, -mv, mv), -Math.max(mv, Math.abs(ff)) - ff, Math.max(mv, Math.abs(ff)) - ff),
        ac = (c0 * (c1 - c0) < 0 ? Math.max(sv, 22) : sv) * K * dt; // гасит чужой ход вбок резче, чем набирает: иначе проскочит полосу и достанет ограду
      this.dv = ff + c0 + clamp(c1 - c0, -ac, ac);
      this.ffv = ff;
      this.ffm = !!rel;
    } else this.v *= 1 - dt;
    this.bv *= Math.exp(-dt * 2.2);
    // корма от удара уходит и возвращается сама за секунду, пока машина боком, она теряет ход
    this.by += (-this.by * 7 - this.ys * 24) * dt;
    this.ys = clamp(this.ys + this.by * dt, -0.7, 0.7);
    this.v *= 1 - Math.min(0.5, Math.max(0, Math.abs(this.ys) - 0.1)) * 1.4 * dt;
    // сдаёт назад и выворачивает
    let bk = 0;
    if (this.back > 0) {
      this.back -= dt;
      this.v = 0;
      bk = 7 * Math.min(1, 4 * (0.9 - this.back));
      this.dv = (this.jS || 1) * 2.6 * Math.min(1, bk / 5);
    }
    // патруль проскочил, а ты встал: возвращается задним ходом и перекрывает
    if (this.hunt) {
      const tn = this.tn > 0,
        u = this.uT || 0,
        r = this.rv || 0;
      // разворот юзом: сбросил ход, кузов провернулся, дальше едет носом вперёд против хода трассы
      if (tn ? this.v < 24 : r < 16) {
        if (tn && !u) this.uS = this.d > 0 ? -1 : 1; // нос идёт через свободную сторону дороги
        this.uT = clamp(u + (tn ? dt : -dt) / 0.85, 0, 1);
      }
      const q = this.rvT > 0 && this.v < (tn ? 6 : 2) && !(this.back > 0) && !(this.emp > 0) && !(this.air > 0.05) && (!tn || u > 0.5) ? this.rvT : 0;
      this.rvT = 0;
      this.rv = r + clamp(q - r, (tn || u ? -20 : -14) * dt, (tn ? clamp(15 - r * 0.13, 4, 13) : 7) * dt);
      if (this.rv > 0.3) {
        bk += this.rv;
        if (tn || u > 0) {
          const me = cars.find(c => c.me);
          let to = this.ord?.ram && me ? me.d : this.ord ? this.ord.d : this.d;
          // навстречу идёт поток, рядом свои: объезжает
          for (const c of cars) {
            if (c === this || c.me) continue;
            let g = this.s - c.s;
            if (g > T.L / 2) g -= T.L;
            else if (g < -T.L / 2) g += T.L;
            const near = c.hunt ? 9 : 8 + (this.rv + Math.max(0, c.v || 0)) * 0.9;
            if (g < -5 || g > near || Math.abs(c.d - this.d) > 6) continue;
            const w = 2.5 + (c.hw > 1.1 ? 0.5 : 0);
            if (Math.abs(to - c.d) < w) to = c.d + (this.d > c.d ? w : -w);
          }
          const W = (this.d > 0 ? f.wl : f.wr) - 1.6,
            m = Math.min(8, 0.3 * this.rv);
          this.rd = (this.rd || 0) + clamp(clamp((clamp(to, -W, W) - this.d) * 1.7, -m, m) - (this.rd || 0), -26 * dt, 26 * dt);
          this.dv = this.rd;
        } else this.dv = clamp((this.ord ? this.ord.d - this.d : 0) * 0.9, -0.32 * this.rv, 0.32 * this.rv);
      } else this.rd = 0;
    }
    this.d += (this.dv + this.bv) * dt;
    const w = (this.d > 0 ? f.wl : f.wr) - 1.24;
    if (Math.abs(this.d) > w) {
      const q = this.dv + this.bv,
        g = Math.sign(this.d);
      T.rimR?.(this, Math.abs(q));
      this.d = g * w;
      if (q * g > 2.5) this.by -= g * Math.min(1.6, q * g * 0.2); // нос отбрасывает от стены
      this.bv *= -0.3;
      this.dv = go > this.react ? -g * Math.min(3, this.v * 0.1) : 0; // отворачивает от ограды, а не тащится вдоль неё
      this.v *= Math.exp(-1.83 * dt);
    }
    if (this.air > 0.05) this.dv *= 1 - dt;
    const kq = 1 / (1 - clamp(f.k * this.d, -0.5, 0.5) * 1);
    const adv = (this.v - bk) * dt * kq;
    this.dist += adv;
    frame(T, this.s + adv, f);
    this.s = f.s;
    const flip = this.uT > 0.5;
    this.fwd = flip ? -1 : 1;
    this.fly(dt);
    // пружины: после прыжка приседает и поднимается
    if (this.land > 0) {
      this.hq -= Math.min(1.7, this.land * 0.2);
      this.land = 0;
    }
    this.hq -= (this.hp_ * 210 + this.hq * 17) * Math.min(dt, 0.04);
    this.hp_ = clamp(this.hp_ + this.hq * Math.min(dt, 0.04), -0.085, 0.05);
    const i = f.i,
      q0 = T.ai ? clamp(Math.abs(this.d - T.ai.L[this.lv ?? 2][i]) / 4, 0, 1) : 1,
      lk = T.ai ? lerp(T.ai.K[this.lv ?? 2][i], T.k[i] / (1 - clamp(T.k[i] * this.d, -0.5, 0.5)), q0) : T.lk[i]; // дуга, по которой едет на самом деле
    this.ay += (this.v * this.v * lk - this.ay) * Math.min(1, dt * 7);
    const hv = flip ? -Math.atan2(this.dv, Math.max(this.rv, 6)) * 0.9 : Math.atan2(this.dv, Math.max(this.v, 6)) * 0.9;
    this.yaw =
      Math.atan2(f.tx, f.tz) +
      (this.uT > 0 ? Math.PI * (this.uS || 1) * sstep(0, 1, this.uT) : 0) +
      hv +
      clamp(-this.ay * 0.0022, -0.05, 0.05) +
      this.ys +
      (this.dy =
        (this.dy || 0) +
        (clamp(lk * this.v * this.v * 0.014 * (1 + 0.5 * Math.sin(this.ph * 5)), -0.42, 0.42) *
          (Math.abs(lk) > 0.009 && this.v > 14 ? 1 : 0) -
          (this.dy || 0)) *
          Math.min(1, dt * 3.2));
    this.steer = clamp(lk * 3.2 + (this.dv ? hv * 0.3 : 0) + this.ys * -0.6, -0.4, 0.4);
    this.pose();
    this.speed = flip ? bk - this.v : this.v - bk;
    const vr = this.v - (this.rv > 0.3 ? this.rv : 0);
    if (this.uT > 0) {
      this.vx = f.tx * vr + f.tz * (this.dv + this.bv);
      this.vz = f.tz * vr - f.tx * (this.dv + this.bv);
    } else {
      this.vx = Math.sin(this.yaw) * vr + f.tz * this.bv;
      this.vz = Math.cos(this.yaw) * vr - f.tx * this.bv;
    }
    this.wheel += ((flip ? -vr : vr) / RW) * dt;
    this.wheelR = this.wheel;
    const sp = Math.min(1, this.v / 20);
    this.pitch += (-this.ax * 0.0026 + noise(this.dist * 0.9, this.ph) * 0.003 * sp - this.pitch) * Math.min(1, dt * 9);
    this.roll += (this.ay * 0.0027 + noise(this.dist * 0.7, this.ph + 4) * 0.003 * sp - this.roll) * Math.min(1, dt * 8);
    const vm = (this.v / RW) * FINAL * (this.finK || 1) * 9.549;
    let g = this.gear;
    if (vm * GEAR[g] > REDLINE - 200 && g < 7) {
      g++;
      if (this.R() < 0.7) this.pop = 1;
    } else if (g > 1 && vm * GEAR[g] < 4700) {
      g--;
      if (this.R() < 0.5) this.pop = 0.6;
    }
    this.gear = g;
    this.rpm = Math.max(1100, vm * GEAR[g]);
    {
      const m = (this.surf[0] = this.surf[1] = surface(T, f, this.d));
      for (let i = 0; i < 4; i++) {
        const d = this.d + (i % 2 ? -0.94 : 0.94),
          q = relief(T, f, d, this.s + (i < 2 ? 1.57 : -1.4), surface(T, f, d));
        this.wy[i] += (q - this.wy[i]) * Math.min(1, dt * 30);
      }
      this.heave = (this.wy[0] + this.wy[1] + this.wy[2] + this.wy[3]) * 0.18 + this.hp_;
    }
    this.slipR = Math.abs(this.ys) + (this.bv ? Math.abs(this.bv) * 0.03 : 0);
  }
  // что лежит впереди и нужно ли оно: баллон при пустом баке, заряд при пустых слотах, аптечка при битом кузове
  look(l, pg) {
    const T = this.T,
      L = T.L,
      out = (this.loot ||= []),
      far = 34 + this.v * 2.1,
      eye = WIT.see[l],
      ch = this.soul || NOSOUL,
      full = this.fair ? (this.nf || 0) > 0.76 : (this.cg ?? 1) >= 2,
      low = this.fair ? (this.nf || 0) < 0.12 : (this.cg ?? 1) < 1,
      add = (e, kind, val) => {
        let g = e.s - this.s;
        if (g < -L / 2) g += L;
        else if (g > L / 2) g -= L;
        if (g < 6 || g > far || e.off > 0) return;
        if (eye < 1 && ((e.i ?? e.g ?? 0) * 7.31 + this.ph * 3.7 + (kind == 'nitro' ? 0 : 5)) % 1 > eye) return; // проглядел
        out.push({ s: e.s, d: T.mid ? e.d - T.mid(e.s) : e.d, kind, val, x: e, get off() { return e.off; } });
      };
    out.length = 0;
    if (this.hunt || this.emp > 0) return;
    if (T.pk && !full) for (const e of T.pk) add(e, 'nitro', low ? 1.15 : 0.5);
    if (this.hot_ > 0) this.hot_ -= 0.26;
    if (T.med && this.dmg > 0.3 && !(this.hot_ > 0)) for (const e of T.med) add(e, 'med', (ch.calm ? 2 : 1.4) * this.dmg + (this.dmg > 0.7 ? 0.8 : 0));
    if (T.ak && this.arm && this.arm.length < 3) {
      const val = [0.75, 0.42, 0.2][this.arm.length];
      for (const e of T.ak()) if (this.rw !== e.g) add(e, e.t == 3 ? 'med' : 'arm', e.t == 3 ? (this.dmg > 0.25 ? 1.3 * this.dmg : -1) : val);
    }
  }
  // нитро: на выходе из поворота и на прямой, когда до торможения ещё далеко. Тратит то, что есть в баке
  fuel(dt, go, l, ace, i, pg, cars, me, grip, ch) {
    const T = this.T,
      air = this.air >= 0.05;
    if (this.fair) {
      // честный темп: тот же бак, тот же расход и та же прибавка, что у игрока
      if (this.nf == null) this.nf = 0.35;
      if (this.cg > 0) {
        this.nf = Math.min(1, this.nf + 0.25 * this.cg);
        this.cg = 0;
      }
      this.nf = Math.min(1, this.nf + dt * (0.006 + (this.sl > 0.3 ? 0.01 : 0) + (Math.abs(this.dy || 0) > 0.12 ? 0.032 : 0)));
      if (this.nosT > 0) {
        this.nf -= dt * (this.n2 ? 0.58 : 0.36) * (this.nosK || 1);
        this.nosT = this.nf > 0 && this.clr > 0.35 && !(this.emp > 0) ? 1 : 0;
      }
    } else if (T.free && !this.hunt && (this.cgT = (this.cgT || 0) + dt * (this.iq ?? 0.5)) > (ace > 1 ? 9 : ace ? 11 : 15)) {
      this.cgT = 0;
      this.cg = Math.min(2, (this.cg ?? 1) + 1);
    }
    if (this.nosT > 0) {
      if (!this.fair) this.nosT -= dt;
    } else if (!this.hunt && l > 0) {
      const has = this.fair ? this.nf : T.free || this.cg > 0 || ace ? (T.free ? (this.cg ??= 1) * 0.5 : this.nosC < 0 || this.cg > 0 ? 0.5 : 0) : 0,
        // копит: с полным баком жмёт на любой прямой, с последним баллоном ждёт прямую подлиннее
        need = (has > 0.7 ? 1.25 : 1.7) + (l < 2 ? 0.7 : 0) + (ch.save ? (has < 0.9 ? 2.4 : 0.6) : 0) - (ch.exit ? 0.4 : 0) - (pg > 8 && pg < 90 ? 0.25 : 0),
        out = Math.min(A_(T).V[l][i], A_(T).V[l][(i + 4) % T.N]) * grip > this.v + (ch.exit ? 0.8 : 2.5); // вершина позади, шины свободны
      if (has >= (this.fair ? 0.16 : 0.45) && go > (l > 1 ? 0.7 : 3) && !air && this.v > 6 && !(this.hold_ > 0) && !(this.emp > 0) && this.clr > need && out && !(this.tac?.gap < 5)) {
        this.n2 = l > 1 && (this.clr > 1.6 || has > 0.7) && (this.fair ? this.nf > 0.3 : this.R() < (l > 2 ? 0.9 : 0.7));
        this.nosT = this.fair ? 1 : 1.7 + this.R() * 0.9;
        if (!this.fair) {
          if (this.cg > 0) this.cg--;
          else if (!T.free) this.nosC = l > 2 ? 4.5 + this.R() * 4 : l > 1 ? 6.5 + this.R() * 6 : 11 + this.R() * 9;
        }
      }
    } else if (!this.hunt && this.nosC < 0 && go > 4) {
      // новичок жмёт когда вспомнит, лишь бы было прямо
      if ((this.fair ? this.nf > 0.2 : T.free ? (this.cg ?? (this.cg = 1)) > 0 : 1) && Math.abs(T.lk[i]) < 0.002 && Math.abs(T.lk[(i + 40) % T.N]) < 0.003) {
        this.nosT = this.fair ? 1 : 1.6 + this.R();
        this.n2 = false;
        if (!this.fair && this.cg > 0) this.cg--;
        this.nosC = T.free ? 3 + this.R() * 5 : 11 + this.R() * 12;
      } else this.nosC = 0.5;
    } else if (this.hunt && this.nosC < 0 && go > 4 && Math.abs(T.lk[i]) < 0.002 && Math.abs(T.lk[(i + 40) % T.N]) < 0.003) {
      this.nosT = 1.6 + this.R();
      this.n2 = false;
      this.nosC = 11 + this.R() * 12;
    }
    this.nosOn = this.nosT > 0 && !air;
    this.nosM = this.nosOn ? (this.n2 ? 2 : 1) : 0;
  }
  // удар бортом: того, кто рядом и мешает, а не одного игрока. На торможении, у края дороги и когда самому не опасно
  fight(dt, cars, me, go, l, ch, i) {
    if (this.ram > 0 || !this.agg || go < 8 || this.cool > 0 || this.dmg > 0.75 || (this.fgT = (this.fgT || 0) - dt) > 0) return;
    this.fgT = 0.2;
    const T = this.T;
    let b = null,
      bs = 0.12;
    for (const c of cars) {
      if (c === this || c.wr || c.tr || c.out || c.ghost > 0 || c.hunt) continue;
      let g = c.s - this.s;
      if (g > T.L / 2) g -= T.L;
      if (g < -T.L / 2) g += T.L;
      const e = Math.abs(c.d - this.d);
      if (Math.abs(g) > 3.6 || e > 4.4 || e < 1.2 || Math.abs((c.alt || 0) - this.alt) > 1) continue;
      // чем ближе он к краю и чем круче поворот, тем больнее удар
      const edge = sstep(HALF - 5, HALF - 1.5, c.d * Math.sign(c.d - this.d)),
        w = this.agg * (ch.ram || 1) * (0.45 + 0.8 * edge + (this.clr < 0.8 ? 0.35 * (ch.dive ? 2 : 1) : 0)) * (c.me ? 1 : l > 1 ? 0.6 : 0.35);
      if (w > bs) {
        bs = w;
        b = c;
      }
    }
    if (b && this.R() < bs) {
      this.ram = 0.7;
      this.foe = b;
      this.cool = (6 - 1.2 * l) / (ch.ram > 1 ? 2.2 : 1);
    }
  }
  // очередь в узкий проезд: раньше въезжает тот, кто раньше доедет, при равенстве тот, чей номер меньше. Второй сбрасывает ход
  queue(cars, turn, wr, lim) {
    if (turn > 60 + this.v * 2) return;
    const D = this.cut.D,
      mine = turn / Math.max(8, this.v);
    for (const c of cars) {
      if (c === this || c.ghost > 0 || c.wr) continue;
      const g = wr(c.s - this.s);
      if (g < -7 || g > 24) continue;
      const cv = c.speed ?? c.v ?? 0;
      if (Math.abs(this.d - D.d0) > 2.6 && (c.d - this.d) * Math.sign(D.d0) > 0.8 && Math.abs(c.d - this.d) < 6 && g > -5 && g < 9) lim(Math.max(12, cv - (g > -1 || this.ph > 5 ? 5 : 0)));
      else if (c.cut?.on && c.cut.D === D && Math.abs(g) < 7 && Math.abs(c.d - D.d0) < 4.5) {
        const his = (turn - g) / Math.max(8, cv);
        if (his < mine - 0.04 || (Math.abs(his - mine) <= 0.04 && (c.vi ?? 0) < (this.vi ?? 0))) lim(Math.max(14, cv - 2.5));
      }
    }
  }
  push(dvLong, dvLat, spin) {
    this.v = Math.max(0, this.v + dvLong);
    this.bv += dvLat;
    this.by += spin;
  }
}
Rival.prototype.fly = Car.prototype.fly;
Rival.prototype.under = Car.prototype.under;
// столкновения машин: три круга на машину, по её настоящей длине и ширине
const PAD = c => {
    if (c.pd_ && c.pd_.f === c.fL && c.pd_.h === c.hw) return c.pd_;
    const r = (c.hw || 1.02) + 0.06,
      F = c.fL || 2.36,
      B = c.rL || -2.26,
      L = [F - r, (F + B) / 2, B + r];
    L.r = r;
    L.f = c.fL;
    L.h = c.hw;
    L.F = F;
    L.B = B;
    return (c.pd_ = L);
  },
  // тяжёлую машину сдвинуть труднее, лёгкая отлетает дальше
  HEFT = c => Math.sqrt((c.rd ? c.rd.ram : c.me ? c.ram : 1) || 1),
  BOUNCE = 1.18, // сколько скорости сближения уходит в толчок: немного упруго
  SPIN = 0.4;
// добавка к удару: её отдаёт тот, кто бил, и только из того, что осталось от скорости сближения. Из ничего скорость не берётся
export function shove(P, c, nx, nz, rv, want, part = 0.5) {
  const mp = HEFT(P),
    mc = HEFT(c),
    k = Math.min(want, (part * rv * mc) / (mp + mc)),
    f = c.f;
  P.vx += nx * k;
  P.vz += nz * k;
  c.push?.((-(nx * f.tx + nz * f.tz) * k * mp) / mc, (-(nx * f.tz - nz * f.tx) * k * mp) / mc, 0);
  return k;
}
export function collide(P, rivals, ev = []) {
  let hit = 0;
  const cs = c => {
    const s = Math.sin(c.yaw),
      k = Math.cos(c.yaw);
    return PAD(c).map(q => [c.x + s * q, c.z + k * q, q]);
  };
  const A = cs(P);
  for (const c of rivals) {
    if (P.wr || P.ghost > 0 || c.ghost > 0 || Math.hypot(c.x - P.x, c.z - P.z) > 5) continue;
    if (c.wr) {
      const dx = P.x - c.x,
        dz = P.z - c.z,
        l = Math.hypot(dx, dz) || 1,
        p = 2.3 - l;
      if (p > 0 && c.wr.p[1] - c.wr.g < 1.6) {
        const nx = dx / l,
          nz = dz / l,
          rv = (P.vx - c.vx) * nx + (P.vz - c.vz) * nz;
        P.x += nx * p * 0.5;
        P.z += nz * p * 0.5;
        c.wr.p[0] -= nx * p * 0.5;
        c.wr.p[2] -= nz * p * 0.5;
        if (rv < 0) {
          P.vx -= nx * rv * 0.35;
          P.vz -= nz * rv * 0.35;
          c.wr.v[0] += nx * rv * 0.8;
          c.wr.v[2] += nz * rv * 0.8;
          c.wr.v[1] += -rv * 0.1;
          c.wr.w[1] += rv * 0.1;
          ev.push({ c, rv: -rv * 0.5, x: P.x - nx * 1.1, z: P.z - nz * 1.1, nx, nz, wreck: 1 });
        }
      }
      continue;
    }
    if (Math.abs((P.alt || 0) - (c.alt || 0)) > 1.25) continue;
    const B = cs(c),
      R = PAD(P).r + PAD(c).r;
    let bp = 0,
      n = null;
    for (const a of A)
      for (const b of B) {
        const dx = a[0] - b[0],
          dz = a[1] - b[1],
          l = Math.hypot(dx, dz),
          p = R - l;
        if (p > bp) {
          bp = p;
          // машины ровно в одной точке: направления нет, расталкиваем вбок
          n = l > 1e-5 ? [dx / l, dz / l, a[2], b[2]] : [Math.cos(P.yaw), -Math.sin(P.yaw), a[2], b[2]];
        }
      }
    if (n) {
      P.x += n[0] * bp * 0.6;
      P.z += n[1] * bp * 0.6;
      const f = c.f,
        nl = n[0] * f.tx + n[1] * f.tz,
        nd = n[0] * f.tz - n[1] * f.tx;
      c.d -= nd * bp * 0.4;
      c.dist -= nl * bp * 0.4;
      c.s = (((c.s - nl * bp * 0.4) % c.T.L) + c.T.L) % c.T.L;
      const rv = (P.vx - c.vx) * n[0] + (P.vz - c.vz) * n[1],
        mine = -(P.vx * n[0] + P.vz * n[1]),
        his = c.vx * n[0] + c.vz * n[1],
        top = (P.alt || 0) > 0.45 && P.va < -1.5;
      if (rv < 0) {
        const mp = HEFT(P),
          mc = HEFT(c),
          J = (-rv * BOUNCE * mc) / (mp + mc),
          K = (-rv * BOUNCE * mp) / (mp + mc);
        P.vx += n[0] * J;
        P.vz += n[1] * J;
        // толчок не в середину разворачивает: в угол кормы сильнее всего
        c.push(-nl * K, -nd * K, clamp(n[3] * nd * K * -SPIN, -3.2, 3.2));
        const cy = Math.cos(P.yaw),
          sy = Math.sin(P.yaw);
        P.r += clamp((n[0] * cy - n[1] * sy) * n[2] * J * 0.2, -1.2, 1.2);
        hit = Math.max(hit, -rv);
        ev.push({
          c,
          rv: -rv,
          x: (P.x + c.x) / 2,
          z: (P.z + c.z) / 2,
          nx: n[0],
          nz: n[1],
          mine,
          his,
          top,
          rear: n[3] < -0.5 && n[2] > 0.5,
          ahead: n[2] < -0.5 && n[3] > 0.5,
        });
      }
    }
  }
  for (let i = 0; i < rivals.length; i++)
    for (let j = i + 1; j < rivals.length; j++) {
      const a = rivals[i],
        b = rivals[j];
      if (a.wr || b.wr || a.ghost > 0 || b.ghost > 0) continue;
      let g = a.s - b.s;
      const L = a.T.L;
      if (g > L / 2) g -= L;
      if (g < -L / 2) g += L;
      const e = a.d - b.d,
        pa = PAD(a),
        pb = PAD(b),
        px = (g > 0 ? pb.F - pa.B : pa.F - pb.B) - Math.abs(g),
        pd = pa.r + pb.r + 0.08 - Math.abs(e);
      if (px > 0 && pd > 0 && Math.abs((a.alt || 0) - (b.alt || 0)) < 1.25) {
        const ma = HEFT(a),
          mb = HEFT(b),
          M = ma + mb;
        let rv = 0;
        if (pd < px * 1.4) {
          // бортами: расходятся и обмениваются толчком
          const sg = e >= 0 ? 1 : -1,
            q = sg * pd * 0.25;
          a.d += q;
          b.d -= q;
          rv = -((a.dv || 0) + a.bv - (b.dv || 0) - b.bv) * sg;
          if (rv > 0.6) {
            const J = rv * BOUNCE;
            a.push(0, (sg * J * mb) / M, clamp(-g * 0.5 * sg * J * (mb / M) * SPIN, -2.4, 2.4));
            b.push(0, (-sg * J * ma) / M, clamp(-g * 0.5 * sg * J * (ma / M) * SPIN, -2.4, 2.4));
            a.dv *= 0.5;
            b.dv *= 0.5;
          }
        } else {
          // в корму: задний отдаёт ход переднему, удар в угол закручивает
          const r = g > 0 ? b : a,
            fr = g > 0 ? a : b,
            mr = g > 0 ? mb : ma,
            mf = M - mr,
            q = Math.min(px * 0.2, 0.12);
          rv = r.v - fr.v;
          r.dist -= q;
          r.s = (r.s - q + L) % L;
          if (rv > 0) {
            const J = rv * BOUNCE,
              o = (r.d - fr.d) * 0.5;
            fr.push((J * mr) / M, 0, clamp(-o * J * (mr / M) * SPIN, -2.4, 2.4));
            r.push((-J * mf) / M, 0, clamp(-o * J * (mf / M) * SPIN * 0.6, -1.6, 1.6));
          }
        }
        if (rv > 1.6) ev.push({ rr: 1, a, b, rv, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
      }
    }
  return hit;
}

// разбитая машина: твёрдое тело с кувырками, ударами о землю и отбойник
const HB = [1.02, 0.5, 2.12],
  IB = [1 / 1.62, 1 / 1.9, 1 / 0.5],
  CORN = [];
for (const x of [-1, 1])
  for (const y of [-1, 1])
    for (const z of [-1, 1]) CORN.push([x * HB[0] * (y > 0 ? 0.72 : 1), y * HB[1] + (y > 0 ? -0.02 : 0), z * HB[2] * (y > 0 ? 0.42 : 1)]);
CORN.push([0, 0.56, -0.1], [0, -0.45, 2.25], [0, -0.4, -2.25]);
const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dt3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const qrot = (q, v) => {
  const [x, y, z, w] = q,
    t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
  return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]];
};
export class Tumble {
  constructor(T, c, vy, sp) {
    this.T = T;
    this.f = frame(T, c.s, {});
    this.hint = c.s;
    const f = this.f;
    this.g = groundY(f, c.d);
    this.p = [c.x, this.g + 0.56 + (c.alt || 0), c.z];
    this.v = [c.vx, vy, c.vz];
    const h = c.yaw / 2;
    this.q = [0, Math.sin(h), 0, Math.cos(h)];
    const F = [Math.sin(c.yaw), 0, Math.cos(c.yaw)],
      L = [F[2], 0, -F[0]];
    this.w = [F[0] * sp[0] + L[0] * sp[1], sp[2], F[2] * sp[0] + L[2] * sp[1]];
    this.imp = 0;
    this.ev = [];
  }
  inv(a) {
    const q = this.q,
      l = qrot([-q[0], -q[1], -q[2], q[3]], a);
    return qrot(q, [l[0] * IB[0], l[1] * IB[1], l[2] * IB[2]]);
  }
  hitP(r, n, pen, e, mu) {
    const v = this.v,
      w = this.w,
      c = cr(w, r),
      vp = [v[0] + c[0], v[1] + c[1], v[2] + c[2]],
      vn = dt3(vp, n);
    if (vn >= 0) return 0;
    const rn = cr(r, n),
      k = 1 + dt3(cr(this.inv(rn), r), n),
      j = (-(1 + (vn < -1.2 ? e : 0)) * vn) / k;
    const t = [vp[0] - n[0] * vn, vp[1] - n[1] * vn, vp[2] - n[2] * vn],
      tl = Math.hypot(...t);
    let J = [n[0] * j, n[1] * j, n[2] * j];
    if (tl > 0.01) {
      const u = t.map(x => x / tl),
        ku = 1 + dt3(cr(this.inv(cr(r, u)), r), u),
        jt = Math.min(tl / ku, mu * j);
      J = J.map((x, i) => x - u[i] * jt);
    }
    for (let i = 0; i < 3; i++) v[i] += J[i];
    const dw = this.inv(cr(r, J));
    for (let i = 0; i < 3; i++) w[i] += dw[i];
    return -vn;
  }
  step(DT) {
    const n = Math.max(1, Math.ceil(DT * 240)),
      dt = DT / n;
    for (let s = 0; s < n; s++) {
      this.v[1] -= 9.81 * dt;
      const w = this.w,
        q = this.q;
      for (let i = 0; i < 3; i++) this.p[i] += this.v[i] * dt;
      const a = [(w[0] * dt) / 2, (w[1] * dt) / 2, (w[2] * dt) / 2],
        Q = [
          q[0] + a[0] * q[3] + a[1] * q[2] - a[2] * q[1],
          q[1] + a[1] * q[3] + a[2] * q[0] - a[0] * q[2],
          q[2] + a[2] * q[3] + a[0] * q[1] - a[1] * q[0],
          q[3] - a[0] * q[0] - a[1] * q[1] - a[2] * q[2],
        ],
        l = Math.hypot(...Q);
      this.q = Q.map(x => x / l);
      const L = locate(this.T, this.p[0], this.p[2], this.hint);
      this.hint = L.s;
      const f = frame(this.T, L.s, this.f);
      const fr_ = this.T.free;
      if (fr_) {
        this.g = this.T.gy(this.p[0], this.p[2]);
        const pl = this.T.plat(this.p[0], this.p[2], this.p[1] - this.g);
        this.g += pl;
        f.x = this.p[0];
        f.z = this.p[2];
        f.y = this.g;
        f.ty = 0;
        f.bank = 0;
        f.wl = f.wr = 1e4;
      }
      let mp = 0,
        rest = 0;
      const N = [-(f.tx * f.ty + f.tz * f.bank), 1, -(f.tz * f.ty - f.tx * f.bank)],
        nl = Math.hypot(...N);
      for (let i = 0; i < 3; i++) N[i] /= nl;
      if (!fr_) this.g = groundY(f, L.d);
      for (const c of CORN) {
        const r = qrot(this.q, c),
          x = this.p[0] + r[0],
          y = this.p[1] + r[1],
          z = this.p[2] + r[2],
          d = (x - f.x) * f.tz - (z - f.z) * f.tx,
          al = (x - f.x) * f.tx + (z - f.z) * f.tz,
          gy = f.y + al * (f.ty + forkTy(f, d)) + f.bank * clamp(d, -9, 9) + (f.fH && d * f.fg > f.fb ? f.fH : 0),
          pen = gy - y;
        if (pen > 0) {
          rest++;
          mp = Math.max(mp, pen);
          const i = this.hitP(r, N, pen, 0.26, Math.abs(d) > HALF + 1 ? 0.62 : 0.42);
          if (i > 2.2) this.ev.push([x, gy + 0.05, z, i, 0]);
        }
        if (fr_) {
          const P = this.T.push(x, z, 0.05, Math.max(0, y - this.g) + (this.g - this.T.gy(this.p[0], this.p[2])));
          if (P) {
            this.p[0] += P[0] * P[2] * 0.5;
            this.p[2] += P[1] * P[2] * 0.5;
            const i = this.hitP(r, [P[0], 0, P[1]], P[2], 0.3, 0.3);
            if (i > 2.2) this.ev.push([x, y, z, i, 1]);
          }
          continue;
        }
        // ограда острова между двумя дорогами держит кузов на любой высоте: он остаётся на своей дороге
        const is = this.T.fk && isle(this.T, f.i, d, 0.05);
        if (is) {
          const g = (is > 0 ? -1 : 1) * this.T.forks[this.T.fk[f.i] - 1].sg,
            n = [f.tz * g, 0, -f.tx * g],
            q = Math.min(Math.abs(is), 1.2);
          this.p[0] += n[0] * q * 0.5;
          this.p[2] += n[2] * q * 0.5;
          const i = this.hitP(r, n, q, 0.35, 0.3);
          if (i > 2.2) this.ev.push([x, y, z, i, 1]);
          continue;
        }
        const W = d > 0 ? f.wl : f.wr,
          sg = d > 0 ? 1 : -1,
          pw = Math.abs(d) - W;
        if (pw > 0) {
          const nx = [-f.tz * sg, 0, f.tx * sg];
          this.p[0] += nx[0] * pw * 0.5;
          this.p[2] += nx[2] * pw * 0.5;
          const i = this.hitP(r, nx, pw, 0.35, 0.3);
          if (i > 2.2) this.ev.push([x, y, z, i, 1]);
        }
      }
      if (fr_) {
        const c = this.T.gr.ceil(this.p[0], this.p[2]) + 0.6;
        if (this.p[1] - this.g > c) {
          this.p[1] = this.g + c;
          if (this.v[1] > 0) this.v[1] *= -0.3;
        }
      }
      this.p[1] += mp * 0.35;
      const damp = rest ? 1 - dt * (rest > 2 ? 2.4 : 0.9) : 1 - dt * 0.05;
      for (let i = 0; i < 3; i++) this.w[i] *= damp;
      if (rest > 2) {
        this.v[0] *= 1 - dt * 0.5;
        this.v[2] *= 1 - dt * 0.5;
      }
      // на носу или корме машина не стоит столбом: тяжесть валит её дальше
      if (rest) {
        const f = qrot(this.q, [0, 0, 1]),
          k = Math.abs(f[1]);
        if (k > 0.72 && Math.hypot(...this.w) < 3.2) {
          const s_ = Math.sign(f[1]) || 1,
            hx = -f[2] * s_,
            hz = f[0] * s_,
            hl = Math.hypot(hx, hz),
            q = (dt * 9 * k) / (hl || 1);
          if (hl > 1e-3) {
            this.w[0] -= hx * q;
            this.w[2] -= hz * q;
          } else this.w[0] += dt * 9;
        }
      }
      const wm = Math.hypot(...this.w);
      if (wm > 11) this.w = this.w.map(x => (x * 11) / wm);
    }
  }
}
