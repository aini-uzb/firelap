// Звуковая мастерская: генераторы, фильтры, насыщение, эхо, сжатие. Чужих записей и библиотек нет, всё считается здесь.
// Волна это Float32Array на 48 кГц, стерео это [левый, правый]. Параметр может быть числом или функцией времени (секунды от начала)
import fs from 'fs';
export const SR = 48000,
  TAU = Math.PI * 2;
export const len = t => Math.max(1, Math.round(t * SR)),
  mono = t => new Float32Array(len(t)),
  duo = t => [mono(t), mono(t)],
  cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  mix = (a, b, k) => a + (b - a) * k,
  db = v => Math.pow(10, v / 20),
  mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const fnc = v => typeof v == 'function';
export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const u = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 9; i++) u();
  return { u, r: () => u() * 2 - 1, a: (x, y) => x + (y - x) * u(), pick: L => L[(u() * L.length) | 0] };
}

// ---------- огибающие
// ломаная с экспонентами: [[время, уровень, кривизна]], кривизна >0 быстро в начале
export function env(P) {
  return t => {
    if (t <= P[0][0]) return P[0][1];
    for (let i = 1; i < P.length; i++)
      if (t < P[i][0]) {
        const [t0, a] = P[i - 1],
          [t1, b, c = 0] = P[i],
          x = (t - t0) / (t1 - t0);
        return a + (b - a) * (c ? (1 - Math.exp(-c * x)) / (1 - Math.exp(-c)) : x);
      }
    return P[P.length - 1][1];
  };
}
export const dec = (d, a = 0.001, g = 1) => t => (t < a ? (t / a) * g : g * Math.exp(-(t - a) / d)),
  hold = (h, d, a = 0.001) => t => (t < a ? t / a : t < h ? 1 : Math.exp(-(t - h) / d)),
  bell = (c, w, p = 2) => t => Math.exp(-Math.pow(Math.abs(t - c) / w, p));

// ---------- генераторы
export function noise(T, R, kind = 'w') {
  const o = mono(T);
  let a = 0,
    b = 0,
    c = 0,
    d = 0;
  for (let i = 0; i < o.length; i++) {
    const w = R.r();
    if (kind == 'w') o[i] = w;
    else if (kind == 'p') {
      a = 0.99765 * a + w * 0.099046;
      b = 0.963 * b + w * 0.2965164;
      c = 0.57 * c + w * 1.0526913;
      o[i] = (a + b + c + w * 0.1848) * 0.22;
    } else {
      d = (d + 0.02 * w) / 1.02;
      o[i] = d * 3.5;
    }
  }
  return o;
}
// редкие щелчки: треск, искры. dens сколько в секунду
export function crackle(T, R, dens, d = 0.0006) {
  const o = mono(T),
    f = fnc(dens) ? dens : () => dens;
  let v = 0;
  const k = Math.exp(-1 / (d * SR));
  for (let i = 0; i < o.length; i++) {
    if (R.u() < f(i / SR) / SR) v += R.r() * (0.3 + 0.7 * R.u());
    v *= k;
    o[i] = v;
  }
  return o;
}
const blep = (t, d) => (t < d ? ((t /= d), t + t - t * t - 1) : t > 1 - d ? ((t = (t - 1) / d), t * t + t + t + 1) : 0);
// kind: sin, saw, sq, tri. f частота, o: ph начальная фаза, pw скважность, fm(i) добавка в радианах
export function osc(kind, T, f, o = {}) {
  const y = mono(T),
    F = fnc(f),
    pw = o.pw ?? 0.5,
    PW = fnc(pw),
    fm = o.fm,
    nn = (o.at || 0) * SR;
  let ph = o.ph ?? 0;
  for (let i = 0; i < y.length; i++) {
    const t = i / SR,
      hz = F ? f(t) : f,
      d = Math.min(0.49, Math.abs(hz) / SR);
    let v;
    if (kind == 'sin') v = Math.sin(TAU * ph + (fm ? fm[i] || 0 : 0));
    else {
      let p = fm ? (ph + (fm[i] || 0) / TAU) % 1 : ph;
      if (p < 0) p += 1;
      if (kind == 'saw') v = 2 * p - 1 - blep(p, d);
      else if (kind == 'sq') {
        const w = PW ? pw(t) : pw;
        v = (p < w ? 1 : -1) + blep(p, d) - blep((p + 1 - w) % 1, d);
      } else v = 1 - 4 * Math.abs(p - 0.5);
    }
    y[i] = v;
    ph += hz / SR;
    ph -= Math.floor(ph);
  }
  return y;
}
// пачка расстроенных пил на оба уха
export function supersaw(T, f, n = 7, det = 0.012, R = rng(5), w = 1) {
  const o = duo(T);
  for (let k = 0; k < n; k++) {
    const q = n > 1 ? (k / (n - 1)) * 2 - 1 : 0,
      m = 1 + det * q * (1 + 0.15 * R.r()),
      s = osc('saw', T, fnc(f) ? t => f(t) * m : f * m, { ph: R.u() }),
      p = w * (k % 2 ? 1 : -1) * Math.abs(q),
      gl = Math.cos(((p + 1) * Math.PI) / 4),
      gr = Math.sin(((p + 1) * Math.PI) / 4),
      g = (1 - 0.35 * Math.abs(q)) / Math.sqrt(n);
    for (let i = 0; i < s.length; i++) {
      o[0][i] += s[i] * gl * g * 1.4;
      o[1][i] += s[i] * gr * g * 1.4;
    }
  }
  return o;
}
// звон тела: [[частота, затухание с, громкость]]
export function modes(T, L, R = rng(3), o = {}) {
  const y = mono(T);
  for (const [f, d, g] of L) {
    if (f > SR * 0.45) continue;
    const w = (TAU * f) / SR,
      k = Math.exp(-1 / (SR * d)),
      n = Math.min(y.length, (SR * d * 8) | 0),
      a = Math.max(1, (o.a ?? 0.0004) * SR),
      dr = o.drop || 0; // высота чуть сползает
    let e = g,
      ph = R.u() * 0.6;
    for (let i = 0; i < n; i++) {
      y[i] += Math.sin(ph) * e * (i < a ? i / a : 1);
      ph += w * (dr ? 1 + dr * Math.exp(-i / (SR * 0.02)) : 1);
      e *= k;
    }
  }
  return y;
}

// ---------- поправки по месту
export function amp(x, g) {
  if (Array.isArray(x)) return x.forEach(c => amp(c, g)), x;
  if (fnc(g)) for (let i = 0; i < x.length; i++) x[i] *= g(i / SR);
  else for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}
export function add(o, x, at = 0, g = 1, pan = 0) {
  const i0 = Math.round(at * SR);
  if (Array.isArray(o)) {
    const S = Array.isArray(x),
      gl = g * (S ? Math.min(1, 1 - pan) : Math.cos(((pan + 1) * Math.PI) / 4) * 1.414),
      gr = g * (S ? Math.min(1, 1 + pan) : Math.sin(((pan + 1) * Math.PI) / 4) * 1.414);
    add(o[0], S ? x[0] : x, at, gl);
    add(o[1], S ? x[1] : x, at, gr);
    return o;
  }
  if (Array.isArray(x)) {
    add(o, x[0], at, g * 0.5);
    return add(o, x[1], at, g * 0.5);
  }
  const n = Math.min(x.length, o.length - i0);
  for (let i = Math.max(0, -i0); i < n; i++) o[i0 + i] += x[i] * g;
  return o;
}
export const copy = x => (Array.isArray(x) ? x.map(c => c.slice()) : x.slice()),
  toDuo = x => (Array.isArray(x) ? x : [x.slice(), x.slice()]),
  toMono = x => (Array.isArray(x) ? x[0].map((v, i) => (v + x[1][i]) / 2) : x),
  cut = (x, T) => (Array.isArray(x) ? x.map(c => cut(c, T)) : x.slice(0, len(T))),
  pad = (x, T) => {
    if (Array.isArray(x)) return x.map(c => pad(c, T));
    const o = mono(T);
    o.set(x.subarray(0, Math.min(x.length, o.length)));
    return o;
  };
export const each = (x, f) => (Array.isArray(x) ? x.map((c, i) => f(c, i)) : f(x, 0));
export function rev(x) {
  return each(x, c => c.slice().reverse());
}
export function fade(x, a = 0, b = 0) {
  each(x, c => {
    const n = len(a),
      m = len(b);
    if (a) for (let i = 0; i < n && i < c.length; i++) c[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / n);
    if (b) for (let i = 0; i < m && i < c.length; i++) c[c.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / m);
  });
  return x;
}
export const peak = x => {
  let m = 1e-9;
  for (const c of Array.isArray(x) ? x : [x]) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i]));
  return m;
};
export const norm = (x, p = 0.9) => amp(x, p / peak(x));
export const rms = x => {
  let s = 0,
    n = 0;
  for (const c of Array.isArray(x) ? x : [x]) {
    for (let i = 0; i < c.length; i++) s += c[i] * c[i];
    n += c.length;
  }
  return Math.sqrt(s / n) || 1e-9;
};

// ---------- фильтры
// SVF без предискажений частоты; fc и q могут меняться во времени
export function svf(x, kind, fc, q = 0.707) {
  if (Array.isArray(x)) return x.map(c => svf(c, kind, fc, q));
  const o = new Float32Array(x.length),
    F = fnc(fc),
    Q = fnc(q);
  let a = 0,
    b = 0,
    g = 0,
    k = 0,
    a1 = 0,
    a2 = 0,
    a3 = 0;
  for (let i = 0; i < x.length; i++) {
    if (i == 0 || ((F || Q) && !(i & 7))) {
      const t = i / SR;
      g = Math.tan((Math.PI * cl(F ? fc(t) : fc, 8, SR * 0.47)) / SR);
      k = 1 / (Q ? q(t) : q);
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
    }
    const v3 = x[i] - b,
      v1 = a1 * a + a2 * v3,
      v2 = b + a2 * a + a3 * v3;
    a = 2 * v1 - a;
    b = 2 * v2 - b;
    o[i] = kind == 'lp' ? v2 : kind == 'bp' ? v1 * k : kind == 'hp' ? x[i] - k * v1 - v2 : kind == 'no' ? x[i] - k * v1 : v1;
  }
  return o;
}
export const lp = (x, f, q) => svf(x, 'lp', f, q),
  hp = (x, f, q) => svf(x, 'hp', f, q),
  bp = (x, f, q = 1) => svf(x, 'bp', f, q),
  lp4 = (x, f, q = 0.9) => svf(svf(x, 'lp', f, 0.54), 'lp', f, q),
  hp4 = (x, f) => svf(svf(x, 'hp', f, 0.54), 'hp', f, 1.31);
// лестница Муга с насыщением, внутри счёт вдвое чаще
export function ladder(x, fc, res = 0.3, drive = 1) {
  if (Array.isArray(x)) return x.map(c => ladder(c, fc, res, drive));
  const o = new Float32Array(x.length),
    F = fnc(fc),
    RR = fnc(res);
  let s1 = 0,
    s2 = 0,
    s3 = 0,
    s4 = 0,
    g = 0,
    k = 0,
    px = 0;
  for (let i = 0; i < x.length; i++) {
    if (!(i & 3)) {
      const t = i / SR;
      g = 1 - Math.exp((-TAU * cl(F ? fc(t) : fc, 10, 21000)) / (SR * 2));
      k = 4 * (RR ? res(t) : res);
    }
    for (let j = 0; j < 2; j++) {
      const xi = j ? x[i] : (px + x[i]) * 0.5,
        u = Math.tanh((xi * (1 + k * 0.45) - k * s4) * drive);
      s1 += g * (u - Math.tanh(s1));
      s2 += g * (Math.tanh(s1) - Math.tanh(s2));
      s3 += g * (Math.tanh(s2) - Math.tanh(s3));
      s4 += g * (Math.tanh(s3) - Math.tanh(s4));
    }
    px = x[i];
    o[i] = s4;
  }
  return o;
}
// полки и горб: kind ls, hs, pk
export function eq(x, kind, f, g, q = 0.8) {
  if (Array.isArray(x)) return x.map(c => eq(c, kind, f, g, q));
  const A = Math.pow(10, g / 40),
    w = (TAU * f) / SR,
    c = Math.cos(w),
    a = Math.sin(w) / (2 * q),
    s = 2 * Math.sqrt(A) * a;
  let b0, b1, b2, a0, a1, a2;
  if (kind == 'pk') [b0, b1, b2, a0, a1, a2] = [1 + a * A, -2 * c, 1 - a * A, 1 + a / A, -2 * c, 1 - a / A];
  else if (kind == 'ls') [b0, b1, b2, a0, a1, a2] = [A * (A + 1 - (A - 1) * c + s), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - s), A + 1 + (A - 1) * c + s, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - s];
  else [b0, b1, b2, a0, a1, a2] = [A * (A + 1 + (A - 1) * c + s), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - s), A + 1 - (A - 1) * c + s, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - s];
  const o = new Float32Array(x.length);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    o[i] = y;
  }
  return o;
}
// гребёнка: труба, металл
export function comb(x, f, fb = 0.8, damp = 0.4) {
  if (Array.isArray(x)) return x.map(c => comb(c, f, fb, damp));
  const o = new Float32Array(x.length),
    F = fnc(f),
    D = 8192,
    d = new Float32Array(D);
  let w = 0,
    l = 0;
  for (let i = 0; i < x.length; i++) {
    const n = cl(SR / (F ? f(i / SR) : f), 2, D - 3),
      p = w - n + D * 2,
      j = Math.floor(p),
      r = p - j,
      v = d[j % D] * (1 - r) + d[(j + 1) % D] * r;
    l += (v - l) * (1 - damp);
    d[w] = x[i] + l * fb;
    o[i] = d[w];
    w = (w + 1) % D;
  }
  return o;
}
// гласные: сумма полос
const VOW = { a: [[730, 1], [1090, 0.5], [2440, 0.25]], o: [[570, 1], [840, 0.45], [2410, 0.12]], u: [[300, 1], [870, 0.25], [2240, 0.08]], e: [[530, 1], [1840, 0.4], [2480, 0.3]], i: [[270, 1], [2290, 0.35], [3010, 0.3]] };
export function vowel(x, a, b = a, k = () => 0, q = 7) {
  const A = VOW[a],
    B = VOW[b];
  let o = null;
  for (let i = 0; i < 3; i++) {
    const y = svf(x, 'bp', t => mix(A[i][0], B[i][0], k(t)), q);
    amp(y, t => mix(A[i][1], B[i][1], k(t)));
    o = o ? add(o, y) : y;
  }
  return o;
}

// ---------- нелинейность с передискретизацией ×4
const HB = (() => {
  const n = 63,
    h = new Float64Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    const m = i - (n - 1) / 2,
      v = m == 0 ? 0.25 : Math.sin((Math.PI * m) / 4) / (Math.PI * m),
      w = 0.42 - 0.5 * Math.cos((TAU * i) / (n - 1)) + 0.08 * Math.cos((2 * TAU * i) / (n - 1));
    h[i] = v * w;
    s += h[i];
  }
  return h.map(v => v / s);
})();
export function shape(x, f) {
  if (Array.isArray(x)) return x.map(c => shape(c, f));
  const n = x.length,
    U = new Float32Array(n * 4),
    o = new Float32Array(n),
    H = HB.length,
    c = (H - 1) / 2;
  for (let i = 0; i < n * 4; i++) {
    let s = 0;
    for (let k = ((i + c) % 4 + 4) % 4; k < H; k += 4) {
      const j = (i + c - k) / 4;
      if (j >= 0 && j < n) s += x[j] * HB[k];
    }
    U[i] = f(s * 4);
  }
  for (let i = 0; i < n; i++) {
    let s = 0;
    const b = i * 4 - c;
    for (let k = 0; k < H; k++) {
      const j = b + k;
      if (j >= 0 && j < n * 4) s += U[j] * HB[k];
    }
    o[i] = s;
  }
  return o;
}
export const sat = (x, d = 2, asym = 0) => {
    const z = Math.tanh(asym * d),
      m = Math.tanh(d);
    return shape(x, v => (Math.tanh((v + asym) * d) - z) / m);
  },
  fold = (x, d = 2) => shape(x, v => Math.sin(v * d)),
  crush = (x, bits = 8, hold_ = 1) =>
    each(x, c => {
      const o = new Float32Array(c.length),
        q = Math.pow(2, bits - 1);
      let v = 0;
      for (let i = 0; i < c.length; i++) {
        if (i % hold_ == 0) v = Math.round(c[i] * q) / q;
        o[i] = v;
      }
      return o;
    });
export const ring = (x, f) => each(x, c => c.map((v, i) => v * Math.sin(TAU * (i / SR) * f)));

// ---------- время и пространство
// чтение с переменной скоростью: rate(t) по выходному времени
export function vari(x, rate, T) {
  if (Array.isArray(x)) return x.map(c => vari(c, rate, T));
  const o = mono(T ?? x.length / SR),
    F = fnc(rate);
  let p = 0;
  for (let i = 0; i < o.length; i++) {
    const j = Math.floor(p),
      r = p - j;
    if (j + 2 >= x.length) break;
    const a = x[j - 1] || 0,
      b = x[j],
      c = x[j + 1],
      d = x[j + 2];
    o[i] = b + 0.5 * r * (c - a + r * (2 * a - 5 * b + 4 * c - d + r * (3 * (b - c) + d - a)));
    p += F ? rate(i / SR) : rate;
  }
  return o;
}
// плавающая задержка: хор, фленжер. L слоёв: [задержка мс, размах мс, Гц, фаза, громкость]
export function moddel(x, L, dry = 1, fb = 0) {
  const o = new Float32Array(x.length),
    D = 8192,
    d = new Float32Array(D);
  for (let i = 0; i < x.length; i++) {
    let s = 0;
    for (const [m, a, f, p, g] of L) {
      const n = ((m + a * Math.sin((TAU * f * i) / SR + p)) * SR) / 1000,
        q = i - n + D * 4,
        j = Math.floor(q),
        r = q - j;
      s += (d[j % D] * (1 - r) + d[(j + 1) % D] * r) * g;
    }
    d[i % D] = x[i] + s * fb;
    o[i] = x[i] * dry + s;
  }
  return o;
}
export const chorus = (x, k = 0.6) => {
  const S = toDuo(x);
  return [moddel(S[0], [[11, 2.2, 0.53, 0, k], [17, 2.8, 0.31, 1.7, k * 0.8]], 1), moddel(S[1], [[12.5, 2.4, 0.47, 2.1, k], [19, 2.6, 0.37, 0.4, k * 0.8]], 1)];
};
export function phaser(x, f, n = 6, fb = 0.5, wet = 1) {
  if (Array.isArray(x)) return x.map((c, i) => phaser(c, fnc(f) && i ? t => f(t + 0.21) : f, n, fb, wet));
  const o = new Float32Array(x.length),
    z = new Float64Array(n),
    F = fnc(f);
  let y = 0,
    a = 0;
  for (let i = 0; i < x.length; i++) {
    if (!(i & 7)) {
      const w = Math.tan((Math.PI * cl(F ? f(i / SR) : f, 20, 18000)) / SR);
      a = (w - 1) / (w + 1);
    }
    let v = x[i] + y * fb;
    for (let k = 0; k < n; k++) {
      const q = a * v + z[k];
      z[k] = v - a * q;
      v = q;
    }
    y = v;
    o[i] = x[i] + v * wet;
  }
  return o;
}
// эхо пинг-понгом: d задержка с, fb возврат, цвет каждого повтора темнее
export function pong(x, d, fb = 0.45, lpf = 3800, hpf = 260, T = x[0].length / SR) {
  const n = Math.round(d * SR),
    o = duo(T),
    a = new Float32Array(n),
    b = new Float32Array(n),
    kl = 1 - Math.exp((-TAU * lpf) / SR),
    kh = 1 - Math.exp((-TAU * hpf) / SR);
  let i1 = 0,
    la = 0,
    lb = 0,
    ha = 0,
    hb = 0;
  for (let i = 0; i < o[0].length; i++) {
    const l = a[i1],
      r = b[i1];
    o[0][i] = l;
    o[1][i] = r;
    la += (l - la) * kl;
    lb += (r - lb) * kl;
    ha += (la - ha) * kh;
    hb += (lb - hb) * kh;
    const xi = ((x[0][i] || 0) + (x[1][i] || 0)) * 0.5;
    a[i1] = xi + (lb - hb) * fb;
    b[i1] = (la - ha) * fb * 1.0 + 0;
    if (++i1 >= n) i1 = 0;
  }
  return o;
}
export function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let L = 2; L <= n; L <<= 1) {
    const h = L >> 1,
      a = ((inv ? 1 : -1) * TAU) / L,
      C = new Float64Array(h),
      S = new Float64Array(h);
    for (let k = 0; k < h; k++) {
      C[k] = Math.cos(a * k);
      S[k] = Math.sin(a * k);
    }
    for (let i = 0; i < n; i += L)
      for (let k = 0; k < h; k++) {
        const p = i + k,
          q = p + h,
          xr = re[q] * C[k] - im[q] * S[k],
          xi = re[q] * S[k] + im[q] * C[k];
        re[q] = re[p] - xr;
        im[q] = im[p] - xi;
        re[p] += xr;
        im[p] += xi;
      }
  }
  if (inv)
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
}
// свёртка: стерео вход со стерео отзвуком разом (левый в действительной части, правый в мнимой, если отзвук один)
export function conv(x, h, T) {
  if (Array.isArray(x) || Array.isArray(h)) {
    const X = Array.isArray(x) ? x : [x, x],
      H = Array.isArray(h) ? h : [h, h];
    return [conv(X[0], H[0], T), conv(X[1], H[1], T)];
  }
  const nO = T ? len(T) : x.length + h.length - 1;
  let n = 1;
  while (n < h.length * 2) n <<= 1;
  n = Math.max(n, 4096);
  const B = n - h.length + 1,
    hr = new Float64Array(n),
    hi = new Float64Array(n),
    o = new Float32Array(nO);
  hr.set(h);
  fft(hr, hi);
  // два куска за одно преобразование: один в действительной части, другой в мнимой
  for (let s = 0; s < x.length; s += B * 2) {
    const a = new Float64Array(n),
      b = new Float64Array(n);
    for (let i = 0; i < B; i++) {
      a[i] = x[s + i] || 0;
      b[i] = x[s + B + i] || 0;
    }
    fft(a, b);
    for (let i = 0; i < n; i++) {
      const r = a[i] * hr[i] - b[i] * hi[i];
      b[i] = a[i] * hi[i] + b[i] * hr[i];
      a[i] = r;
    }
    fft(a, b, 1);
    for (let i = 0; i < n; i++) {
      if (s + i < nO) o[s + i] += a[i];
      if (s + B + i < nO) o[s + B + i] += b[i];
    }
  }
  return o;
}
// отзвук помещения: t60 внизу, в середине и вверху, первые отражения
export function space({ t = 1.6, lo = 1.1, hi = 0.45, pre = 0.012, er = 0.5, bright = 7000, low = 140, seed = 11, w = 1 } = {}) {
  const R = rng(seed),
    T = Math.max(t, t * lo) * 1.15 + pre,
    out = duo(T);
  const mid = noise(T, R);
  for (let c = 0; c < 2; c++) {
    const o = out[c],
      n = noise(T, R);
    if (w < 1) for (let i = 0; i < n.length; i++) n[i] = n[i] * w + mid[i] * (1 - w);
    const bands = [[lp(n, 320), t * lo], [svf(n, 'bp', 1000, 0.5), t], [hp(n, 3200), t * hi]];
    for (const [b, d] of bands) {
      const k = 6.91 / d;
      for (let i = 0; i < b.length; i++) {
        const u = i / SR - pre;
        if (u > 0) o[i] += b[i] * Math.exp(-u * k) * Math.min(1, u / 0.006);
      }
    }
    for (let i = 0; i < 9; i++) {
      const j = Math.round((pre * 0.6 + 0.004 + 0.052 * R.u()) * SR);
      if (j < o.length) o[j] += er * R.r() * 9 * Math.exp(-i * 0.12);
    }
    const y = hp(lp(o, bright), low);
    out[c] = y;
  }
  let e = 0;
  for (const c of out) for (const v of c) e += v * v;
  return amp(out, 1 / Math.sqrt(e / 2));
}
// зерна из звука: облако
export function grains(x, T, R, { size = 0.06, dens = 40, rate = 1, pos = t => t / T, jit = 0.05, w = 0.8 } = {}) {
  const o = duo(T),
    n = Math.round(T * (fnc(dens) ? 60 : dens));
  for (let i = 0; i < n; i++) {
    const t = R.u() * T,
      s = (fnc(size) ? size(t) : size) * R.a(0.7, 1.3),
      r = (fnc(rate) ? rate(t) : rate) * (1 + 0.02 * R.r()),
      p = cl(pos(t) + jit * R.r(), 0, 0.98) * x.length,
      m = len(s),
      pn = w * R.r(),
      gl = Math.cos(((pn + 1) * Math.PI) / 4),
      gr = Math.sin(((pn + 1) * Math.PI) / 4),
      i0 = (t * SR) | 0;
    for (let k = 0; k < m && i0 + k < o[0].length; k++) {
      const q = p + k * r,
        j = q | 0;
      if (j + 1 >= x.length) break;
      const v = (x[j] + (x[j + 1] - x[j]) * (q - j)) * (0.5 - 0.5 * Math.cos((TAU * k) / m));
      o[0][i0 + k] += v * gl;
      o[1][i0 + k] += v * gr;
    }
  }
  return o;
}

// ---------- динамика
// следящий уровень; key другой сигнал (для приседания под бочку)
export function comp(x, { th = -18, r = 3, a = 0.005, rel = 0.12, knee = 6, up = 0, key = null, look = 0 } = {}) {
  const S = Array.isArray(x) ? x : [x],
    K = key ? (Array.isArray(key) ? key : [key]) : S,
    n = S[0].length,
    ka = 1 - Math.exp(-1 / (a * SR)),
    kr = 1 - Math.exp(-1 / (rel * SR)),
    L = (look * SR) | 0,
    m = db(up);
  let g = 0;
  const G = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let p = 0;
    const j = Math.min(n - 1, i + L);
    for (const c of K) p = Math.max(p, Math.abs(c[j] || 0));
    const d = 20 * Math.log10(p + 1e-9) - th;
    let red = d <= -knee / 2 ? 0 : d >= knee / 2 ? d * (1 - 1 / r) : ((1 - 1 / r) * (d + knee / 2) ** 2) / (2 * knee);
    g += (red - g) * (red > g ? ka : kr);
    G[i] = Math.pow(10, -g / 20) * m;
  }
  for (const c of S) for (let i = 0; i < n; i++) c[i] *= G[i];
  return x;
}
// потолок без хрипа: заглядывает вперёд на 3 мс
export function limit(x, top = 0.9, rel = 0.08) {
  const S = Array.isArray(x) ? x : [x],
    n = S[0].length,
    L = 144,
    need = new Float32Array(n + L),
    kr = 1 - Math.exp(-1 / (rel * SR));
  need.fill(1);
  for (let i = 0; i < n; i++) {
    let p = 0;
    for (const c of S) p = Math.max(p, Math.abs(c[i]));
    need[i] = p > top ? top / p : 1;
  }
  // минимум вперёд по окну, затем сглаживание окном той же длины
  const mn = new Float32Array(n),
    q = new Int32Array(n + L);
  let h = 0,
    e = 0;
  for (let i = 0; i < n + L; i++) {
    while (e > h && need[q[e - 1]] >= need[i]) e--;
    q[e++] = i;
    if (i >= L) {
      const k = i - L;
      while (q[h] < k) h++;
      mn[k] = need[q[h]];
    }
  }
  let g = 1,
    s = L;
  const box = new Float32Array(L).fill(1);
  for (let i = 0; i < n; i++) {
    g = mn[i] < g ? mn[i] : g + (mn[i] - g) * kr;
    s += g - box[i % L];
    box[i % L] = g;
    const v = Math.min(s / L, 1);
    for (const c of S) c[i] *= v;
  }
  return x;
}
// удар резче или мягче: a усиливает начало, s хвост
export function punch(x, a = 0.6, s = 0) {
  each(x, c => {
    let f = 0,
      l = 0;
    for (let i = 0; i < c.length; i++) {
      const v = Math.abs(c[i]);
      f += (v - f) * (v > f ? 0.05 : 0.0007);
      l += (v - l) * (v > l ? 0.0012 : 0.0007);
      const d = cl((f - l) / (f + 1e-6), 0, 1);
      c[i] *= 1 + a * d + s * (1 - d);
    }
  });
  return x;
}
// шире или уже: k 0 моно, 1 как есть
export function width(x, k) {
  const [l, r] = x;
  for (let i = 0; i < l.length; i++) {
    const m = (l[i] + r[i]) / 2,
      s = ((l[i] - r[i]) / 2) * k;
    l[i] = m + s;
    r[i] = m - s;
  }
  return x;
}
// всё ниже f сводится в середину
export function monoLow(x, f = 140) {
  const m = lp(lp(toMono(x), f, 0.707), f, 0.707),
    o = x.map(c => {
      const l = lp(lp(c, f, 0.707), f, 0.707);
      return c.map((v, i) => v - l[i] + m[i]);
    });
  return o;
}
// петля без щелчка: конец вливается в начало
export function loop(x, k = 0.3) {
  return each(x, c => {
    const n = len(k),
      L = c.length - n,
      o = c.slice(0, L);
    for (let i = 0; i < n; i++) {
      const u = (i / n) * (Math.PI / 2);
      o[i] = c[i] * Math.sin(u) + c[L + i] * Math.cos(u);
    }
    return o;
  });
}
// тишина в хвосте отрезается, конец гаснет
export function trim(x, th = 0.0012, f = 0.03) {
  const S = Array.isArray(x) ? x : [x];
  let e = 0;
  for (const c of S) for (let i = c.length - 1; i > e; i--) if (Math.abs(c[i]) > th) e = i;
  const n = Math.min(S[0].length, e + len(f)),
    o = S.map(c => c.slice(0, n));
  fade(o, 0, f);
  return Array.isArray(x) ? o : o[0];
}

// ---------- файл
export function wav(file, x) {
  const S = Array.isArray(x) ? x : [x],
    n = S[0].length,
    c = S.length,
    b = Buffer.alloc(44 + n * c * 4);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * c * 4, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(3, 20);
  b.writeUInt16LE(c, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * c * 4, 28);
  b.writeUInt16LE(c * 4, 32);
  b.writeUInt16LE(32, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * c * 4, 40);
  const f = new Float32Array(n * c);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) f[i * c + k] = S[k][i];
  Buffer.from(f.buffer).copy(b, 44);
  fs.writeFileSync(file, b);
}
export function readF32(file, ch) {
  const b = fs.readFileSync(file),
    f = new Float32Array(b.buffer, b.byteOffset, b.length >> 2),
    n = (f.length / ch) | 0,
    o = Array.from({ length: ch }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let k = 0; k < ch; k++) o[k][i] = f[i * ch + k];
  return ch == 1 ? o[0] : o;
}
