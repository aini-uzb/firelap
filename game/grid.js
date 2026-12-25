// Город вдоль одной длинной дороги: районы, дома, мосты, тоннель, срезки. Только данные и геометрия, без графики
const cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    x = cl((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  },
  lp = (a, b, t) => a + (b - a) * t;
function rng(s) {
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const G2 = (() => {
  const r = rng(77),
    a = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) a[i] = r() * 2 - 1;
  return a;
})();
const ns = (x, y) => {
  const X = Math.floor(x),
    Y = Math.floor(y);
  let u = x - X,
    v = y - Y;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const g = (i, j) => G2[(i & 255) + ((j & 255) << 8)],
    l = (a, b, t) => a + (b - a) * t;
  return l(l(g(X, Y), g(X + 1, Y), u), l(g(X, Y + 1), g(X + 1, Y + 1), u), v);
};
export const HW = 12,
  SW = 5,
  RH = 6,
  SEA = -3.2,
  GAP = 28;
// вершины маршрута и радиусы: все повороты плавные
export const ROUTE = [
  [0, 700, 150],
  [260, 960, 150],
  [640, 770, 170],
  [900, 420, 150],
  [1250, 560, 170],
  [1440, 1060, 170],
  [1170, 1440, 170],
  [760, 1270, 150],
  [420, 1540, 150],
  [40, 1230, 150],
  [-300, 1250, 130],
  [-330, 930, 120],
  [-575, 720, 150],
  [-480, 390, 115],
  [-215, 170, 130],
  [-260, -190, 140],
  [-520, -340, 150],
  [-770, -150, 150],
  [-690, 200, 170],
  [-870, 500, 150],
  [-830, 820, 140],
  [-1130, 1090, 160],
  [-1420, 760, 170],
  [-1500, 330, 240],
  [-1500, -300, 240],
  [-1400, -930, 200],
  [-1580, -1220, 150],
  [-1390, -1640, 150],
  [-1060, -1480, 170],
  [-800, -1680, 160],
  [-490, -1570, 170],
  [-420, -1130, 130],
  [-650, -940, 95],
  [-440, -790, 88],
  [-180, -870, 130],
  [-150, -1160, 130],
  [130, -1400, 150],
  [430, -1640, 150],
  [800, -1470, 150],
  [1160, -1660, 150],
  [1480, -1310, 170],
  [1290, -870, 150],
  [900, -790, 130],
  [620, -1010, 130],
  [320, -760, 200],
  [0, -440, 190],
];
// районы: с какой вершины начинаются
const ZN = [
  ['down', 45],
  ['shop', 0.45],
  ['stad', 2.6],
  ['sleep', 4.6],
  ['uni', 7.5],
  ['mid', 9.6],
  ['park', 12.5],
  ['old', 15.45],
  ['neon', 17.6],
  ['mid2', 19.5],
  ['sea', 21.75],
  ['bridge', 24.32],
  ['port', 24.93],
  ['tunnel', 27.45],
  ['forest', 28.5],
  ['vill', 30.6],
  ['works', 33.55],
  ['hwy', 35.55],
  ['air', 38.5],
  ['tech', 41.45],
  ['bridge2', 44.08],
  ['biz', 44.72],
];
// дома, сквозь которые идёт сама трасса: район, место в районе, длина
const GAL = [
  ['shop', 0.42, 96],
  ['stad', 0.5, 54],
  ['sleep', 0.35, 48],
  ['uni', 0.45, 46],
  ['mid', 0.5, 44],
  ['old', 0.5, 36],
  ['neon', 0.5, 60],
  ['mid2', 0.5, 44],
  ['works', 0.45, 84],
  ['air', 0.35, 110],
  ['tech', 0.4, 64],
  ['biz', 0.5, 54],
];
export const SEAX = z => -1548 + 18 * Math.sin(z / 210) + (z < -900 ? -90 * ss(-900, -1050, z) : 0);
const RIV = x => -620 + 26 * Math.sin(x / 190); // река посередине города
export const water = (x, z) => {
  const a = SEAX(z) - x,
    b = (x < -1050 ? lp(62, 175, ss(-1050, -1380, x)) : 62) - Math.abs(z - RIV(x));
  return Math.max(a, b);
}; // больше нуля это вода
export let CITY_ = null;
// нитки маршрута приходят из sim.js: x,z,tx,tz,k, ds, N
export function buildCityMap(o) {
  const { x, z, tx, tz, N, ds, vs } = o,
    L = N * ds,
    R = rng(5150),
    W = i => ((i % N) + N) % N;
  // районы по длине
  const sV = v => {
    const a = Math.floor(v),
      b = (a + 1) % vs.length,
      s0 = vs[a],
      s1 = vs[b];
    let d = s1 - s0;
    if (d < 0) d += L;
    return (((s0 + d * (v - a)) % L) + L) % L;
  };
  const zs = ZN.map(([k, v]) => ({ k, s: sV(v) })).sort((a, b) => a.s - b.s),
    zone = new Uint8Array(N),
    names = ZN.map(q => q[0]);
  for (let i = 0; i < N; i++) {
    const s = i * ds;
    let q = zs.at(-1);
    for (const e of zs) if (e.s <= s) q = e;
    zone[i] = names.indexOf(q.k);
  }
  const zAt = i => names[zone[W(Math.round(i))]],
    zs0 = k => zs.find(q => q.k == k).s,
    zs1 = k => {
      const i = zs.findIndex(q => q.k == k);
      return zs[(i + 1) % zs.length].s;
    };
  // высота дороги: мосты горбом, холмы в лесу и парке, набережная ровная
  const blur = (a, w, it) => {
    for (let q = 0; q < it; q++) {
      const b = new Float32Array(N);
      let s = 0;
      for (let k = -w; k <= w; k++) s += a[W(k)];
      for (let i = 0; i < N; i++) {
        b[i] = s / (2 * w + 1);
        s += a[W(i + w + 1)] - a[W(i - w)];
      }
      a = b;
    }
    return a;
  };
  let y = new Float32Array(N);
  const hum = (k, h) => {
      const a = zs0(k),
        b = zs1(k);
      return i => {
        const u = (i * ds - a) / (b - a);
        return u < 0 || u > 1 ? 0 : h * Math.pow(Math.sin(u * Math.PI), 1.2);
      };
    },
    hA = hum('bridge', 11),
    hB = hum('bridge2', 6);
  for (let i = 0; i < N; i++) {
    const k = zAt(i),
      n = ns(x[i] / 210 + 3, z[i] / 210) * 0.5 + 0.5;
    y[i] = 1.2 + n * ({ forest: 17, park: 9, tunnel: 12, vill: 7, works: 4, hwy: 5, old: 5 }[k] ?? 2.4) + (k == 'forest' ? 4 : 0);
  }
  y = blur(y, 55, 3);
  for (let i = 0; i < N; i++) y[i] += hA(i) + hB(i);
  y = blur(y, 9, 2);
  // где кончается место для езды: слева и справа
  const wid = {
    down: 17,
    mid: 17,
    mid2: 17,
    park: 14.6,
    old: 16,
    neon: 16.4,
    sea: 17,
    bridge: 13.9,
    bridge2: 13.9,
    port: 16.4,
    tunnel: 13.9,
    forest: 14.6,
    vill: 15.4,
    works: 16.4,
    hwy: 14.4,
    biz: 17,
    shop: 17,
    stad: 16.4,
    sleep: 16.4,
    uni: 15.6,
    air: 16.4,
    tech: 16.6,
  };
  let wl = new Float32Array(N);
  for (let i = 0; i < N; i++) wl[i] = i * ds < 60 || i * ds > L - 76 ? 14.6 : wid[zAt(i)];
  wl = blur(wl, 7, 2);
  // быстрый поиск ближайшей точки маршрута
  const C = 12,
    near = new Map(),
    put = i => {
      const a = Math.floor(x[i] / C),
        b = Math.floor(z[i] / C);
      for (let p = -4; p <= 4; p++)
        for (let q = -4; q <= 4; q++) {
          const k = (a + p) * 8192 + b + q,
            cx = (a + p + 0.5) * C,
            cz = (b + q + 0.5) * C,
            d = (cx - x[i]) ** 2 + (cz - z[i]) ** 2,
            e = near.get(k);
          if (!e || d < e[1]) near.set(k, [i, d]);
        }
    };
  for (let i = 0; i < N; i++) put(i);
  const O = { i: 0, d: 0, a: 1e9, u: 0 };
  // высоту, тротуар и настил спрашивают подряд про одну и ту же точку: второй раз отдаём готовое
  let lX = NaN,
    lZ = NaN;
  const loc = (X, Z) => {
    if (X === lX && Z === lZ) return O;
    lX = X;
    lZ = Z;
    const e = near.get(Math.floor(X / C) * 8192 + Math.floor(Z / C));
    if (!e) {
      O.a = 1e9;
      return O;
    }
    let b = e[0],
      bd = 1e9;
    for (let r = 9; r > 0; r = r > 3 ? 3 : r > 1 ? 1 : 0) {
      let c = b;
      for (let q = -2; q <= 2; q++) {
        const i = W(b + q * r),
          d = (X - x[i]) ** 2 + (Z - z[i]) ** 2;
        if (d < bd) {
          bd = d;
          c = i;
        }
      }
      b = c;
    }
    O.i = b;
    const dx = X - x[b],
      dz = Z - z[b];
    O.u = dx * tx[b] + dz * tz[b];
    O.d = dx * tz[b] - dz * tx[b];
    O.a = Math.abs(O.d);
    if (Math.abs(O.u) > 4) O.a = Math.hypot(dx, dz);
    return O;
  };
  // ---------- срезки: по крыше и сквозь дом
  const BR = [];
  const mkB = (v, a, b, roof) => {
    const sc = vs[v],
      s0 = (((sc - a) % L) + L) % L,
      s1 = (sc + b) % L,
      i0 = Math.round(s0 / ds) % N,
      i1 = Math.round(s1 / ds) % N,
      cr = tx[i0] * tz[i1] - tz[i0] * tx[i1],
      sg = -Math.sign(cr),
      q = 6 * sg,
      A = [x[i0] + tz[i0] * q, z[i0] - tx[i0] * q],
      B = [x[i1] + tz[i1] * q, z[i1] - tx[i1] * q],
      D = Math.hypot(B[0] - A[0], B[1] - A[1]),
      m = D * 0.78,
      P = [];
    let u = 0;
    const f = t => {
      const t2 = t * t,
        t3 = t2 * t,
        h0 = 2 * t3 - 3 * t2 + 1,
        h1 = t3 - 2 * t2 + t,
        h2 = -2 * t3 + 3 * t2,
        h3 = t3 - t2;
      return [h0 * A[0] + h1 * m * tx[i0] + h2 * B[0] + h3 * m * tx[i1], h0 * A[1] + h1 * m * tz[i0] + h2 * B[1] + h3 * m * tz[i1]];
    };
    const raw = [];
    for (let k = 0; k <= 400; k++) raw.push(f(k / 400));
    let cum = [0];
    for (let k = 1; k <= 400; k++) cum.push(cum[k - 1] + Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]));
    const Lb = cum[400],
      n = Math.round(Lb / 2),
      st = Lb / n;
    for (let k = 0, j = 0; k <= n; k++) {
      while (j < 399 && cum[j + 1] < k * st) j++;
      const w = (k * st - cum[j]) / (cum[j + 1] - cum[j]);
      P.push([lp(raw[j][0], raw[j + 1][0], w), lp(raw[j][1], raw[j + 1][1], w), k * st]);
    }
    for (let k = 0; k <= n; k++) {
      const a = P[Math.max(0, k - 1)],
        c = P[Math.min(n, k + 1)],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      P[k].t = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
      loc(P[k][0], P[k][1]);
      P[k].m = O.a;
      P[k].y = O.a < 40 ? y[O.i] : 0;
    }
    // высота земли под срезкой: ровно между концами
    for (let k = 0; k <= n; k++) {
      const t = ss(0.12, 0.88, k / n);
      P[k].y = lp(y[i0], y[i1], t);
      if (P[k].m < HW + 3) P[k].y = lp(P[k].y, y[(loc(P[k][0], P[k][1]), O.i)], 1 - ss(HW - 2, HW + 3, P[k].m));
    }
    let e0 = 0,
      e1 = n;
    while (e0 < n && P[e0].m < HW + 7.5) e0++;
    while (e1 > 0 && P[e1].m < HW + 7.5) e1--;
    if ((e1 - e0) * st < 54) {
      BR.bad = (BR.bad || []).concat(v);
      return;
    }
    const b_ = {
      v,
      s0,
      s1,
      sg,
      pts: P,
      L: Lb,
      n,
      st,
      roof,
      w: roof ? 7.5 : 6.8,
      ua: e0 * st,
      ub: e1 * st,
      x0: 1e9,
      x1: -1e9,
      z0: 1e9,
      z1: -1e9,
    };
    for (const p of P) {
      b_.x0 = Math.min(b_.x0, p[0] - 60);
      b_.x1 = Math.max(b_.x1, p[0] + 60);
      b_.z0 = Math.min(b_.z0, p[1] - 60);
      b_.z1 = Math.max(b_.z1, p[1] + 60);
    }
    if (roof) {
      b_.r0 = b_.ua;
      b_.r1 = b_.ua + 40;
      b_.r2 = b_.ub - 24;
      b_.len = (b_.s1 - b_.s0 + L) % L;
    } else {
      b_.len = (b_.s1 - b_.s0 + L) % L;
      const mid = (b_.ua + b_.ub) / 2,
        h = Math.min(30, (b_.ub - b_.ua) / 2 - 4);
      b_.r1 = mid - h;
      b_.r2 = mid + h;
    }
    b_.h = u =>
      !roof || u < b_.r0 || u > b_.r2
        ? 0
        : u < b_.r1
          ? (RH * (u - b_.r0)) / (b_.r1 - b_.r0)
          : RH + (b_.lip ?? 0.9) * Math.pow(cl((u - b_.r2 + 9) / 9, 0, 1), 1.6);
    BR.push(b_);
    qX = NaN;
  };
  let qX = NaN,
    qZ = NaN;
  for (const q of o.br) mkB(...q);
  const Q = { b: null, u: 0, e: 0, a: 1e9, k: 0 };
  const locB = (X, Z) => {
    if (X === qX && Z === qZ) return Q;
    qX = X;
    qZ = Z;
    Q.b = null;
    Q.a = 1e9;
    for (const b of BR) {
      if (X < b.x0 || X > b.x1 || Z < b.z0 || Z > b.z1) continue;
      let m = 0,
        md = 1e9;
      for (let k = 0; k <= b.n; k += 6) {
        const p = b.pts[k],
          d = (X - p[0]) ** 2 + (Z - p[1]) ** 2;
        if (d < md) {
          md = d;
          m = k;
        }
      }
      for (let k = Math.max(0, m - 5); k <= Math.min(b.n, m + 5); k++) {
        const p = b.pts[k],
          d = (X - p[0]) ** 2 + (Z - p[1]) ** 2;
        if (d < md) {
          md = d;
          m = k;
        }
      }
      const p = b.pts[m],
        dx = X - p[0],
        dz = Z - p[1],
        u = dx * p.t[0] + dz * p.t[1],
        e = dx * p.t[1] - dz * p.t[0],
        a = Math.abs(u) > 3 ? 1e8 : Math.abs(e);
      if (a < Q.a) {
        Q.b = b;
        Q.u = p[2] + u;
        Q.e = e;
        Q.a = a;
        Q.k = m;
      }
    }
    return Q;
  };
  // проезды сквозь дома на самой трассе: только на прямой, подальше от срезок и старта
  const gal = [];
  {
    const inC = s => {
        const i = Math.round(s / ds) % N;
        for (const e of [-20, 0, 20]) if (locB(x[i] + tz[i] * e, z[i] - tx[i] * e).a < 16) return 1;
        return BR.some(b => Math.min(Math.abs(s - b.s0), Math.abs(s - b.s1)) < 70);
      },
      t0 = zs0('tunnel'),
      t1 = zs1('tunnel');
    for (const [k, f, len] of GAL) {
      const a = zs0(k),
        b0 = zs1(k),
        b = b0 < a ? b0 + L : b0;
      let best = null;
      for (let s = a + 26; s + len < b - 26; s += 6) {
        const q = s % L;
        if (q < 330 || q + len > L - 330 || (q + len > t0 - 160 && q < t1 + 60)) continue;
        let ok = 1;
        for (let u = -14; u <= len + 14 && ok; u += 4) {
          const e = (q + u + L) % L;
          if (Math.abs(o.k[Math.round(e / ds) % N]) > 0.003 || inC(e)) ok = 0;
        }
        if (!ok) continue;
        const c = Math.abs((s + len / 2 - a) / (b - a) - f);
        if (!best || c < best[0]) best = [c, q];
      }
      if (best) {
        gal.push({ s0: best[1], s1: best[1] + len, k });
        for (let i = Math.floor((best[1] - 14) / ds); i < (best[1] + len + 14) / ds; i++) wl[W(i)] = 14.2;
      }
    }
  }
  const inGal = (s, p = 0) => gal.find(q => s > q.s0 - p && s < q.s1 + p);
  wl = blur(wl, 7, 1);
  // ---------- рельеф вокруг: плавная поверхность, привязанная к дороге
  const X0 = -2300,
    X1 = 1900,
    Z0 = -2200,
    Z1 = 1900,
    H = 25,
    nx = (X1 - X0) / H,
    nz = (Z1 - Z0) / H,
    T = new Float32Array((nx + 1) * (nz + 1)),
    hill = new Float32Array(T.length);
  const t0 = zs0('tunnel'),
    t1 = zs1('tunnel'),
    TA = t0 + 30,
    TB = t1 - 30;
  const sm = [];
  for (let i = 0; i < N; i += 12) sm.push(i);
  for (let b = 0; b <= nz; b++)
    for (let a = 0; a <= nx; a++) {
      const X = X0 + a * H,
        Z = Z0 + b * H;
      let sw = 0,
        sy = 0,
        bd = 1e9,
        bi = 0;
      for (const i of sm) {
        const d = (X - x[i]) ** 2 + (Z - z[i]) ** 2;
        if (d < bd) {
          bd = d;
          bi = i;
        }
        const w = 1 / ((d + 900) * (d + 900));
        sw += w;
        sy += w * y[i];
      }
      const D = Math.sqrt(bd);
      let h = sy / sw;
      const e = loc(X, Z);
      if (e.a < 60) h = lp(y[e.i], h, ss(26, 60, e.a));
      {
        const q = locB(X, Z);
        if (q.b && q.a < 70) h = lp(q.b.pts[q.k].y, h, ss(18, 70, q.a));
      }
      h -= 1.05;
      h += ss(70, 260, D) * (ns(X / 160, Z / 160) * 0.5 + 0.5) * 6;
      // гора над тоннелем
      let hm = 0;
      for (let s = TA + 14; s < TB - 14; s += 24) {
        const i = W(Math.round(s / ds)),
          d = (X - x[i]) ** 2 + (Z - z[i]) ** 2;
        hm = Math.max(hm, Math.exp(-d / 9000));
      }
      const inS = lp(e.a < 1e8 ? ss(TA + 4, TA + 38, e.i * ds) * (1 - ss(TB - 38, TB - 4, e.i * ds)) : 1, 1, ss(48, 115, D));
      hill[b * (nx + 1) + a] = hm * 44 * inS;
      const wt = water(X, Z);
      const onB = e.a < 60 && zAt(e.i)[0] == 'b' && zAt(e.i) != 'biz';
      h = lp(h, -8, ss(-6, 20, wt) * (e.a < 34 && !onB && wt < 8 ? 0 : 1));
      T[b * (nx + 1) + a] = h;
    }
  const terr = (X, Z) => {
    const a = cl((X - X0) / H, 0, nx - 1e-3),
      b = cl((Z - Z0) / H, 0, nz - 1e-3),
      i = Math.floor(a),
      j = Math.floor(b),
      u = a - i,
      v = b - j,
      k = j * (nx + 1) + i;
    return lp(lp(T[k] + hill[k], T[k + 1] + hill[k + 1], u), lp(T[k + nx + 1] + hill[k + nx + 1], T[k + nx + 2] + hill[k + nx + 2], u), v);
  };
  // высота земли там, где ездят
  const roadY = e => {
    const j = W(e.i + (e.u >= 0 ? 1 : -1));
    return lp(y[e.i], y[j], Math.min(1, Math.abs(e.u) / ds));
  };
  const base = (X, Z) => {
    const e = loc(X, Z);
    if (e.a < GAP) {
      const h = roadY(e);
      if (e.a < HW + 1) return h;
      const q = locB(X, Z);
      if (q.b && q.a < q.b.w + 6) {
        const p = q.b.pts[q.k];
        return lp(p.y, h, Math.min(ss(q.b.w + 1, q.b.w + 6, q.a), 1));
      }
      return h;
    }
    const q = locB(X, Z);
    if (q.b && q.a < GAP) {
      return q.b.pts[q.k].y;
    }
    return terr(X, Z);
  };
  // насколько точка зашла на тротуар: меньше нуля это проезжая часть
  const walk = (X, Z) => {
    const e = loc(X, Z),
      a = e.a - HW;
    if (a < 0) return a;
    const q = locB(X, Z);
    return q.b ? Math.min(a, q.a - q.b.w + 0.6) : a;
  };
  const gy = (X, Z) => {
    const w = walk(X, Z);
    return base(X, Z) + (w > 0 && w < 40 ? 0.15 * ss(0, 0.35, w) : 0);
  };
  const LAWN = names.map(k => /^(park|forest|vill|hwy|uni)$/.test(k));
  const surf = (X, Z) => {
    const w = walk(X, Z);
    if (w < 0.45) return w < -0.05 ? 0 : 1;
    // за бордюром парка, леса, деревни, шоссе и кампуса настоящая трава
    const e = loc(X, Z);
    if (e.a > HW + 9 || !LAWN[zone[e.i]]) return 0;
    const q = locB(X, Z);
    return q.b && q.a < q.b.w + 0.8 ? 0 : 2;
  };
  const plat = (X, Z) => {
    const q = locB(X, Z);
    if (!q.b || !q.b.roof || q.a > q.b.w + 0.6) return 0;
    /* там, где виден настил, по нему и едем */ if (loc(X, Z).a < HW - 0.3) return 0;
    return q.b.h(q.u);
  };
  // стены: вся езда идёт внутри коридора дороги и срезок
  const ext = [new Float32Array(N), new Float32Array(N)], // выбитая ограда: насколько дальше здесь край (solid.js)
    wAt = (i, d) => wl[i] + ext[d > 0 ? 0 : 1][i];
  const push = (X, Z, r, alt) => {
    const e = loc(X, Z);
    let pm = 1e9,
      nX = 0,
      nZ = 0;
    if (e.a < 1e8) {
      pm = e.a + r - wAt(e.i, e.d);
      if (pm <= 0) return null;
      const s = -Math.sign(e.d);
      nX = tz[e.i] * s;
      nZ = -tx[e.i] * s;
    }
    const q = locB(X, Z);
    if (q.b && q.a < 1e7) {
      const pb = q.a + r - q.b.w;
      if (pb <= 0) return null;
      if (pb < pm) {
        const p = q.b.pts[q.k],
          s = -Math.sign(q.e);
        return [p.t[1] * s, -p.t[0] * s, Math.min(pb, 3), null];
      }
    }
    if (pm > 1e8) return null;
    return [nX, nZ, Math.min(pm, 3), null];
  };
  // если после прыжка с крыши улица скоро поворачивает, край ровный и полёт короче
  for (const b of BR)
    if (b.roof) {
      const p = b.pts[Math.round(b.r2 / b.st)];
      let u = 0;
      for (; u < 240; u += 4) if (push(p[0] + p.t[0] * u, p[1] + p.t[1] * u, 1, 3)) break;
      b.lip = u < 150 ? 0 : 0.9;
    }
  const see = (x0, z0, x1, z1, alt) => {
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      if (push(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, 0.45, alt)) return (k - 1) / 8;
    }
    return 1;
  };
  const onB = (X, Z) => {
    const q = locB(X, Z);
    return q.b && q.a < q.b.w + 1 && q.u > q.b.ua - 6 && q.u < q.b.ub + 6 ? q : null;
  };
  // потолок над машиной: свод тоннеля, этаж над проездом, перед порталом плавно прижимает
  const ceil = (X, Z) => {
    const e = loc(X, Z);
    let c = 16;
    if (e.a < 18) {
      const s = e.i * ds;
      if (s > TA - 95 && s < TB + 3) c = Math.min(c, s >= TA - 4 ? 5.7 : 5.7 + (TA - 4 - s) * 0.1);
      for (const q of gal) if (s > q.s0 - 95 && s < q.s1 + 2) c = Math.min(c, s >= q.s0 - 4 ? 6.6 : 6.6 + (q.s0 - 4 - s) * 0.1);
    }
    const q = locB(X, Z);
    if (q.b && !q.b.roof && q.a < q.b.w + 1 && e.a > HW + 1) {
      const g = q.u < q.b.r1 ? q.b.r1 - q.u : q.u > q.b.r2 ? 0 : 0;
      if (q.u <= q.b.r2 + 2) c = Math.min(c, 5.5 + g * 0.12);
    }
    return c;
  };
  // ---------- дома вдоль улиц
  const lots = [],
    hash = new Map(),
    K = 40,
    cor = (X, Z, w, d, ry) => {
      const s = Math.sin(ry),
        c = Math.cos(ry);
      return [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ].map(([a, b]) => [X + (c * a * w) / 2 + (s * b * d) / 2, Z - (s * a * w) / 2 + (c * b * d) / 2]);
    };
  const sat = (A, B) => {
    for (const P of [A, B])
      for (let k = 0; k < 2; k++) {
        const nx_ = P[k + 1][1] - P[k][1],
          nz_ = P[k][0] - P[k + 1][0];
        let a0 = 1e9,
          a1 = -1e9,
          b0 = 1e9,
          b1 = -1e9;
        for (const p of A) {
          const v = p[0] * nx_ + p[1] * nz_;
          a0 = Math.min(a0, v);
          a1 = Math.max(a1, v);
        }
        for (const p of B) {
          const v = p[0] * nx_ + p[1] * nz_;
          b0 = Math.min(b0, v);
          b1 = Math.max(b1, v);
        }
        const l = Math.hypot(nx_, nz_) * 0.12;
        if (a1 <= b0 + l || b1 <= a0 + l) return false;
      }
    return true;
  };
  const cells = P => {
    const o = new Set();
    let a0 = 1e9,
      a1 = -1e9,
      b0 = 1e9,
      b1 = -1e9;
    for (const p of P) {
      a0 = Math.min(a0, p[0]);
      a1 = Math.max(a1, p[0]);
      b0 = Math.min(b0, p[1]);
      b1 = Math.max(b1, p[1]);
    }
    for (let a = Math.floor(a0 / K); a <= Math.floor(a1 / K); a++)
      for (let b = Math.floor(b0 / K); b <= Math.floor(b1 / K); b++) o.add(a * 4096 + b);
    return o;
  };
  const free_ = (P, pad, wet) => {
    for (const p of [
      ...P,
      ...P.map((p, i) => [(p[0] + P[(i + 1) % 4][0]) / 2, (p[1] + P[(i + 1) % 4][1]) / 2]),
      [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2],
    ]) {
      const e = loc(p[0], p[1]);
      if (e.a < 1e8 && e.a < wl[e.i] + pad) return false;
      const q = locB(p[0], p[1]);
      if (q.b && q.a < q.b.w + (q.b.roof && q.u > q.b.r0 - 4 && q.u < q.b.r2 + 2 ? 1.2 : 1.6)) return false;
      if (!wet && water(p[0], p[1]) > -4) return false;
    }
    for (const c of cells(P)) for (const l of hash.get(c) || []) if (sat(P, l)) return false;
    return true;
  };
  // занять место: кварталы за трассой (quarter.js) встают после домов у дороги
  const hold = P => {
    for (const c of cells(P)) (hash.get(c) || hash.set(c, []).get(c)).push(P);
  };
  const add = (l, P) => {
    hold(P);
    lots.push(l);
  };
  // дом над срезкой: низ пустой
  for (const b of BR)
    if (!b.roof) {
      const L_ = b.r2 - b.r1,
        k = Math.round((b.r1 + b.r2) / 2 / b.st),
        p = b.pts[k],
        ry = Math.atan2(p.t[0], p.t[1]);
      b.hall = { x: p[0], z: p[1], ry, w: 26, d: L_ };
    }
  for (const q of gal) {
    const m = (q.s0 + q.s1) / 2,
      i = Math.round(m / ds) % N;
    q.x = x[i];
    q.z = z[i];
    q.ry = Math.atan2(tx[i], tz[i]);
    q.w = 14.3;
    q.d = q.s1 - q.s0;
    const P = cor(q.x, q.z, 2 * q.w + 14, q.d + 0.6, q.ry);
    for (const c of cells(P)) (hash.get(c) || hash.set(c, []).get(c)).push(P);
  }
  const cfg = {
    shop: { st: [0, 3, 2, 0], h: [15, 30], p: 1.4, w: [24, 38], d: 26, in: 0.7 },
    stad: { st: [2, 3, 0], h: [11, 15], p: 1, w: [24, 40], d: 22, in: 0.4, sp: 0.35 },
    sleep: { st: [2, 2, 3], h: [24, 26], p: 1, w: [22, 40], d: 16, in: 0.9, sp: 0.3 },
    uni: { st: [1, 1, 3], h: [11, 10], p: 1, w: [22, 38], d: 20, in: 0.4, sp: 0.3 },
    tech: { st: [0, 0, 3], h: [10, 28], p: 1.3, w: [24, 40], d: 26, in: 0.7, sp: 0.25 },
    air: { st: [3, 4], h: [8, 6], p: 1, w: [34, 52], d: 26, in: 0.2, sp: 0.7 },
    down: { st: [0, 0, 0, 3, 1], h: [26, 70], p: 1.6, w: [22, 34], d: 24, in: 0.9 },
    biz: { st: [0, 0, 3, 3, 1], h: [24, 48], p: 1.2, w: [22, 34], d: 24, in: 0.8 },
    mid: { st: [1, 1, 2, 2, 3, 0], h: [14, 22], p: 1, w: [16, 28], d: 20, in: 0.5 },
    mid2: { st: [2, 2, 1, 3], h: [13, 30], p: 1, w: [18, 30], d: 20, in: 0.5 },
    old: { st: [1, 1, 1, 4], h: [9.5, 9], p: 1, w: [11, 19], d: 15, in: 0.35 },
    neon: { st: [4, 3, 0, 1], h: [11, 34], p: 1.7, w: [11, 20], d: 17, in: 0.8 },
    sea: { st: [2, 2, 1], h: [16, 26], p: 1, w: [20, 32], d: 20, in: 0.4 },
    vill: { st: [1, 4, 2], h: [6.6, 3.6], p: 1, w: [10, 15], d: 12, in: 0, sp: 0.45 },
    works: { st: [4, 4, 3], h: [9, 12], p: 1, w: [26, 44], d: 26, in: 0.5 },
    port: { st: [3, 4], h: [9, 7], p: 1, w: [30, 46], d: 26, in: 0.3, sp: 0.6 },
  };
  for (const sd of [1, -1])
    for (let s = 2; s < L - 6;) {
      const i = Math.round(s / ds) % N,
        k = zAt(i),
        c = cfg[k];
      if (!c || (k == 'sea' && sd > 0 && water(x[i] + tz[i] * 70, z[i] - tx[i] * 70) > -30)) {
        s += 8;
        continue;
      }
      const w = c.w[0] + R() * (c.w[1] - c.w[0]);
      if (c.sp && R() < c.sp) {
        s += w * 0.8;
        continue;
      }
      const im = Math.round((s + w / 2) / ds) % N,
        d0 = wl[im] + 0.55 + (w * w * Math.max(0, o.k[im] * sd)) / 8,
        D = c.d,
        g = (d0 + D / 2) * sd,
        X = x[im] + tz[im] * g,
        Z = z[im] - tx[im] * g,
        ry = Math.atan2(tx[im], tz[im]) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2),
        P = cor(X, Z, w - 0.3, D, ry);
      if (zAt(im) != k) {
        s += 4;
        continue;
      }
      if (!free_(P, 0.2)) {
        s += 4;
        continue;
      }
      const h = c.h[0] + Math.pow(R(), c.p) * c.h[1],
        st = c.st[(R() * c.st.length) | 0];
      add({ x: X, z: Z, w: w - 0.3, d: D, h, st, ry, zn: k, s, sd, shop: !/works|port|vill/.test(k) || (k == 'vill' && R() < 0.3) }, P);
      s += w * (1 + Math.max(0, -o.k[im] * sd) * -6 * 0) + (o.k[im] * sd < -0.002 ? w * Math.abs(o.k[im]) * 0 : 0) + 0.1;
    }
  // второй ряд: высокие дома за первым
  for (const sd of [1, -1])
    for (let s = 10; s < L - 10; s += 38) {
      const i = Math.round(s / ds) % N,
        k = zAt(i),
        c = cfg[k];
      if (!c || R() > c.in) continue;
      const w = 26 + R() * 12,
        D = 24 + R() * 8,
        g = (wl[i] + c.d + 16 + R() * 8 + D / 2) * sd,
        X = x[i] + tz[i] * g,
        Z = z[i] - tx[i] * g,
        ry = Math.atan2(tx[i], tz[i]) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2),
        P = cor(X, Z, w, D, ry);
      if (!free_(P, 6)) continue;
      add(
        {
          x: X,
          z: Z,
          w,
          d: D,
          h: k == 'down' ? 60 + R() * 95 : k == 'biz' ? 46 + R() * 60 : k == 'neon' ? 30 + R() * 50 : 14 + R() * 20,
          st: c.st[(R() * c.st.length) | 0],
          ry,
          zn: k,
          inner: 1,
        },
        P,
      );
    }
  // деревья в парке и на холмах, отдельно за ограждением
  const trees = [];
  for (const sd of [1, -1])
    for (let i = 0; i < N; i += 2) {
      const k = zAt(i),
        f = k == 'forest' || k == 'tunnel';
      if (!f && k != 'park' && k != 'vill' && k != 'uni' && k != 'stad') continue;
      for (let q = 0; q < (f ? 3 : k == 'park' ? 2 : 1); q++) {
        if (R() > (f ? 0.8 : k == 'park' ? 0.62 : 0.3)) continue;
        const g = (wl[i] + 3 + Math.pow(R(), 1.35) * (f ? 95 : 70)) * sd,
          X = x[i] + tz[i] * g + (R() - 0.5) * 4,
          Z = z[i] - tx[i] * g + (R() - 0.5) * 4,
          P = cor(X, Z, 2.4, 2.4, 0);
        if (!free_(P, 1.6)) continue;
        if (trees.some(t => Math.abs(t.x - X) + Math.abs(t.z - Z) < 4.6)) continue;
        trees.push({ x: X, z: Z, f });
      }
    }
  for (const t of trees) t.y = 0;
  return (CITY_ = {
    N,
    L,
    ds,
    x,
    z,
    tx,
    tz,
    y,
    k: o.k,
    wl,
    ext,
    zone,
    zAt,
    names,
    zs,
    zs0,
    zs1,
    TA,
    TB,
    BR,
    lots,
    trees,
    bad: BR.bad || [],
    gal,
    inGal,
    loc,
    locB,
    onB,
    ceil,
    base,
    walk,
    gy,
    surf,
    plat,
    push,
    see,
    terr,
    T: { X0, Z0, H, nx, nz, T, hill },
    water,
    cor,
    free_,
    hold,
  });
}
export const walk = (x, z) => CITY_.walk(x, z),
  base = (x, z) => (CITY_ ? CITY_.base(x, z) : 0);
