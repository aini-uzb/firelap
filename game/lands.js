// Открытые карты: путь дороги, холмы, вода, участки. Только числа и формулы, без графики: этот же файл читают физика и мастерская карт (tools/land).
// Дорога задана вершинами [x, z, радиус поворота]: между ними прямые, в вершинах дуги. Старт в точке (0, -120), едем к +z. Влево это +x.
import { noise } from './noise.js';
const cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => ((x = cl((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x)),
  mix = (a, b, t) => a + (b - a) * t;
const bump = (x, z, cx, cz, r, h, p = 1) => h * Math.exp(-Math.pow(((x - cx) ** 2 + (z - cz) ** 2) / (r * r), p));
// гряды: острые гребни трёх размеров
export const ridge = (x, z, f, k = 0) => {
  let h = 0,
    a = 0.55,
    w = 1;
  for (let i = 0; i < 4; i++) {
    const r = 1 - Math.abs(noise(x * f + k + i * 17.3, z * f - i * 9.1)) * 1.7,
      q = Math.max(0, r) ** 2 * w;
    h += q * a;
    w = Math.min(1, q * 1.6 + 0.25);
    a *= 0.47;
    f *= 2.15;
  }
  return h;
};

// ---------- карта «Лес и холмы»
const LES = {
  id: 'les',
  half: 7.5,
  start: [0, -120],
  sea: 4, // уровень воды: всё, что ниже, становится озером
  // естественный рельеф без дороги
  nat(x, z) {
    let h = 30 * noise(x / 640 + 3.7, z / 640) + 15 * noise(x / 270 + 9, z / 270 + 2) + 4.5 * noise(x / 92 + 9, z / 92) + 1.3 * noise(x / 33, z / 33 + 5);
    h += 14;
    // гора с серпантином, за ней спуск к озеру
    h += bump(x, z, 210, -1130, 470, 104, 1.25) + bump(x, z, 120, -2250, 520, 60);
    // хвойные увалы на востоке, холм с вышкой, гряда за полями
    h += bump(x, z, 2150, -90, 420, 42) + bump(x, z, 2750, -300, 700, 90) + bump(x, z, 1500, 1980, 520, 46) + bump(x, z, 760, 200, 420, 34);
    // плечи ущелья и сам овраг с речкой
    const g = ss(620, 120, Math.abs(x - 1260 - 60 * noise(z / 300, 3))) * ss(-520, -760, z) * ss(-2500, -2150, z);
    h += g * (44 + 16 * noise(x / 140, z / 140 + 7));
    // рощи на западе стоят на мягких волнах, у старта долина
    h += bump(x, z, -2250, 380, 700, 40) + bump(x, z, -1350, 420, 380, 30) + bump(x, z, -300, 1650, 900, 60);
    h = mix(h, 6 + h * 0.18, ss(700, 260, Math.hypot(x * 1.5, (z - 120) * 0.62)));
    // чаша озера
    for (const p of this.lakes) {
      const q = Math.hypot((x - p.x) / p.a, (z - p.z) / p.b) * p.r + noise(x / 85, z / 85 + 3) * 34 + noise(x / 31, z / 31) * 9;
      h = mix(this.sea - 11 + 11 * ss(p.r * 0.45, p.r, q), h, ss(p.r - 40, p.r + 330, q));
      if (q < p.r) h = Math.min(h, this.sea - 0.5 - (p.r - q) * 0.06);
    }
    // дальше границ поднимаются настоящие горы
    const e = Math.max(Math.abs(x - this.mid[0]) / 2900, Math.abs(z - this.mid[1]) / 2500);
    return h + ss(0.93, 1.7, e) * (120 + ridge(x, z, 1 / 900) * 420);
  },
  road(x, z) {
    let h = this.nat(x, z);
    // по ущелью дорога идёт дном: стены выше неё
    const g = ss(300, 60, Math.abs(x - 1260 - 60 * noise(z / 300, 3))) * ss(-560, -800, z) * ss(-2250, -1950, z);
    return Math.max(h - g * 34, this.sea + 2.4);
  },
  // площадка у старта под трибуны и боксы: насколько она шире обычной обочины
  apron: (s, L, z) =>
    24 * ss(230, 180, s > L / 2 ? 0 : s) * ss(L - 200, L - 150, s < L / 2 ? L : s) +
    // деревня стоит на ступени: дома вдоль улицы на одном уровне с ней
    (z.id == 'village' ? 31 * ss(0, 70, s - z.s0) * ss(0, 70, z.s0 + z.len - s) : 0),
  // откос у дороги: насколько круто вверх и вниз
  cut: z => [z.up || 0.62, 0.45],
  // озёра: середина, полуоси как доли r, уровень воды
  lakes: [
    { x: -1130, z: -1330, a: 1.55, b: 1.0, r: 290 },
  ],
  // мосты и тоннели: от вершины дороги со сдвигом до вершины со сдвигом
  bridges: [{ a: [37, 165], b: [38, -40], up: 3.5 }],
  tunnels: [],
  // участки: от вершины дороги со сдвигом. t деревья у дороги (0–2 лиственные, 3 осина, 4–5 хвойные), den их густота, f ограда, k насколько тесно (1 просторно), up крутизна откоса
  zones: [
    [[49, 260], 'start', { t: [0, 1, 2, 3], den: 0.45, f: 'guard' }],
    [[0, 160], 'farm', { t: [0, 2, 1], den: 0.18, f: 'wood' }],
    [[4, 60], 'shore', { t: [2, 0, 3, 4], den: 0.4, f: 'guard' }],
    [[7, 330], 'village', { t: [2, 0, 1, 3], den: 0.3, f: 'stone', k: 0.4, up: 1.1 }],
    [[10, -140], 'pine', { t: [4, 5, 4, 5, 4], den: 1.5, f: 'guard' }],
    [[17, -170], 'gorge', { t: [4, 5, 4, 3], den: 0.8, f: 'guard', k: 0.25, up: 3.4 }],
    [[21, -60], 'mount', { t: [4, 5, 5, 4, 3], den: 1.0, f: 'stone', k: 0.6, up: 1.5 }],
    [[29, 120], 'heath', { t: [3, 4, 2], den: 0.35, f: 'guard' }],
    [[31, -150], 'lake', { t: [4, 2, 5, 0], den: 0.5, f: 'guard' }],
    [[39, -120], 'birch', { t: [3, 3, 3, 2, 3], den: 1.25, f: 'wood' }],
    [[43, 60], 'lavender', { t: [2, 0], den: 0.12, f: 'wood' }],
    [[46, 60], 'camp', { t: [0, 1, 4, 5, 2], den: 1.15, f: 'guard' }],
  ],
  size: [5760, 5120], // поле высот, метры: целое число клеток по 160
  mid: [-40, 60],
  pts: [
    [0, 880, 170],
    [520, 1190, 210],
    [1000, 900, 200],
    [1180, 500, 150],
    [1620, 560, 180],
    [1770, 1040, 200],
    [1640, 1540, 190],
    [2040, 1850, 190],
    [2370, 1440, 220],
    [2170, 1080, 180],
    [2430, 640, 160],
    [2380, 230, 120],
    [1980, 120, 100],
    [1960, -270, 95],
    [2370, -460, 110],
    [2340, -870, 120],
    [1900, -1010, 130],
    [1620, -690, 120],
    [1270, -760, 120],
    [1180, -1240, 170],
    [1430, -1640, 120],
    [1160, -1980, 130],
    [700, -1930, 120],
    [640, -1700, 70],
    [190, -1660, 38],
    [175, -1570, 38],
    [600, -1530, 38],
    [620, -1435, 38],
    [150, -1390, 60],
    [60, -1180, 90],
    [-310, -1210, 130],
    [-520, -900, 130],
    [-930, -830, 200],
    [-1430, -860, 200],
    [-1730, -1210, 220],
    [-1640, -1720, 190],
    [-2010, -2020, 170],
    [-2440, -1760, 180],
    [-2470, -1200, 260],
    [-2150, -790, 180],
    [-2370, -340, 170],
    [-2060, 60, 180],
    [-1560, -160, 170],
    [-1060, -300, 150],
    [-880, 160, 160],
    [-1130, 620, 170],
    [-760, 1010, 170],
    [-380, 760, 130],
    [-470, 330, 160],
    [-560, -80, 160],
    [-400, -560, 110],
    [0, -640, 105],
  ],
};

// ---------- путь: прямые и дуги, шаг около метра
export function pathOf(D) {
  const o = [],
    P = D.pts,
    n = P.length,
    add = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        k = Math.max(1, Math.round(l));
      for (let i = 0; i < k; i++) o.push([a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k]);
    };
  let cur = D.start;
  for (let i = 0; i < n; i++) {
    const p = P[(i - 1 + n) % n],
      v = P[i],
      q = P[(i + 1) % n],
      R = v[2],
      un = (a, b) => {
        const l = Math.hypot(a[0] - b[0], a[1] - b[1]);
        return [(a[0] - b[0]) / l, (a[1] - b[1]) / l];
      },
      A = un(p, v),
      B = un(q, v),
      th = Math.acos(cl(A[0] * B[0] + A[1] * B[1], -1, 1));
    if (th > 3.1) {
      add(cur, v);
      cur = [v[0], v[1]];
      continue;
    }
    const t = R / Math.tan(th / 2),
      s0 = [v[0] + A[0] * t, v[1] + A[1] * t],
      s1 = [v[0] + B[0] * t, v[1] + B[1] * t],
      m = [A[0] + B[0], A[1] + B[1]],
      ml = Math.hypot(...m),
      cd = R / Math.sin(th / 2),
      c = [v[0] + (m[0] / ml) * cd, v[1] + (m[1] / ml) * cd];
    add(cur, s0);
    const a0 = Math.atan2(s0[1] - c[1], s0[0] - c[0]),
      a1 = Math.atan2(s1[1] - c[1], s1[0] - c[0]),
      d = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)),
      k = Math.ceil(Math.abs(d) * R);
    for (let j = 0; j < k; j++) {
      const w = a0 + (d * j) / k;
      o.push([c[0] + Math.cos(w) * R, c[1] + Math.sin(w) * R]);
    }
    cur = s1;
  }
  add(cur, D.start);
  return o;
}
const blurL = (a, w, it) => {
  const N = a.length;
  for (let q = 0; q < it; q++) {
    const b = new Float32Array(N);
    let s = 0;
    for (let k = -w; k <= w; k++) s += a[(k + N) % N];
    for (let i = 0; i < N; i++) {
      b[i] = s / (2 * w + 1);
      s += a[(i + w + 1) % N] - a[(i - w + N) % N];
    }
    a = b;
  }
  return a;
};
// высота полотна: идёт по холмам, но без ям и ступеней; на мостах прямой пролёт, в тоннеле ровный уклон. T: x, z, ds, vs (метр дороги у каждой вершины)
export function profile(D, T) {
  const { x, z, ds } = T,
    N = x.length,
    L = N * ds,
    at = ([v, o]) => (((T.vs[v] + o) % L) + L) % L,
    seg = q => {
      const s0 = at(q.a),
        s1 = at(q.b);
      return { ...q, s0, s1, len: (s1 - s0 + L) % L };
    };
  T.bridges = (D.bridges || []).map(seg);
  T.tunnels = (D.tunnels || []).map(seg);
  const y = new Float32Array(N),
    raw = i => D.road(x[i], z[i], i * ds, L, T);
  for (let i = 0; i < N; i++) y[i] = raw(i);
  // над мостом и в тоннеле берём не дно оврага и не верх горы, а прямую между краями
  for (const q of [...T.bridges, ...T.tunnels]) {
    const pad = q.pad ?? 60,
      a = q.s0 - pad,
      n = q.len + pad * 2,
      g = s => y[((Math.round(s / ds) % N) + N) % N],
      ya = g(a),
      yb = g(a + n);
    for (let s = 0; s <= n; s += ds) y[((Math.round((a + s) / ds) % N) + N) % N] = mix(ya, yb, ss(0, 1, s / n)) + (q.up || 0) * Math.sin((Math.PI * s) / n);
  }
  let o = blurL(y, Math.round((D.soft || 46) / ds), 3);
  // не круче, чем осилит машина и выдержит глаз
  const g = (D.grade || 0.085) * ds;
  for (let r = 0; r < 6; r++) {
    for (let i = 0; i < N * 2; i++) {
      const j = (i + 1) % N;
      o[j] = cl(o[j], o[i % N] - g, o[i % N] + g);
    }
    for (let i = N * 2; i > 0; i--) {
      const j = (i - 1) % N;
      o[j] = cl(o[j], o[i % N] - g, o[i % N] + g);
    }
    o = blurL(o, Math.round(14 / ds), 2);
  }
  return o;
}
// участки по метрам дороги
export function zones(D, T) {
  const L = T.L,
    Z = D.zones.map(([[v, o], id, q]) => ({ id, s0: (((T.vs[v] + o) % L) + L) % L, ...q })).sort((a, b) => a.s0 - b.s0);
  Z.forEach((z, i) => (z.len = (Z[(i + 1) % Z.length].s0 - z.s0 + L) % L));
  return Z;
}
// насколько точка внутри моста или тоннеля, метры до края (меньше нуля снаружи)
export const within = (L, Q, s) => {
  let b = -1e9;
  for (const q of Q) {
    const g = (((s - q.s0) % L) + L) % L;
    b = Math.max(b, g < q.len ? Math.min(g, q.len - g) : -Math.min(g - q.len, L - g));
  }
  return b;
};
export const LANDS = { les: LES };
