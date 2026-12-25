// Инструменты и сведение для музыки. Всё считается из формул: ни одной чужой записи
import { SR, len, mono, duo, cl, mix, rng, env, dec, hold, bell, noise, crackle, osc, supersaw, modes, amp, add, rev, fade, peak, svf, lp, hp, bp, lp4, ladder, eq, comb, vowel, sat, shape, moddel, chorus, phaser, pong, conv, space, comp, limit, punch, width, monoLow, toDuo, toMono, pad, copy, TAU, mtof } from './dsp.mjs';
import { thump, snap, air, shardOf } from './words.mjs';
export * from './dsp.mjs';

// ---------- громкость по стандарту вещания: фильтр K и отсечка тихого. Баланс инструментов ставим числами, а не на глаз
export function lufs(x) {
  const S = toDuo(x).map(c => hp(eq(c, 'hs', 1500, 4, 0.7), 38, 0.5)),
    n = len(0.4),
    h = n >> 2,
    L = [];
  for (let i = 0; i + n <= S[0].length; i += h) {
    let m = 0;
    for (const c of S) for (let k = i; k < i + n; k += 2) m += c[k] * c[k];
    L.push((m * 2) / n);
  }
  const av = A => A.reduce((a, v) => a + v, 0) / (A.length || 1),
    A = L.filter(v => v > 1e-7);
  if (!A.length) return -99;
  const g = av(A) * 0.1;
  return -0.691 + 10 * Math.log10(av(A.filter(v => v > g)));
}
// поставить дорожке громкость
export const lev = (x, d) => {
  const l = lufs(x);
  return l < -90 ? x : amp(x, Math.pow(10, (d - l) / 20));
};

// ---------- барабаны. Каждый удар считается раз, дальше берётся из памяти
const MEM = new Map();
export const memo = (k, f) => {
  if (!MEM.has(k)) MEM.set(k, f());
  return MEM.get(k);
};
const METAL = [263.1, 400.3, 421.7, 474.2, 587.9, 845.5];
const metal = (T, R, k, top) => {
  const o = mono(T);
  for (const f of METAL) add(o, osc('sq', T, f * k, { ph: R.u(), pw: 0.48 }), 0, 0.17);
  return hp(add(hp(o, top), noise(T, R), 0, 0.35), top);
};
export const D = {
  kick: (o = {}) =>
    memo('kick' + JSON.stringify(o), () => {
      const T = 0.5,
        R = rng(1),
        x = osc('sin', T, t => (o.f ?? 48) + 205 * Math.exp(-t / 0.013) + 48 * Math.exp(-t / 0.055)),
        y = sat(amp(x, hold(o.h ?? 0.07, o.d ?? 0.075, 0.0008)), 1.9);
      add(y, snap(T, R, 3600, 0.5, 0.0013), 0, o.k ?? 0.55);
      add(y, snap(T, R, 1100, 0.6, 0.0045), 0, 0.55);
      return fade(eq(y, 'pk', 320, -4, 0.9), 0, 0.05);
    }),
  snare: (o = {}) =>
    memo('sn' + JSON.stringify(o), () => {
      const T = 0.5,
        R = rng(o.s ?? 2),
        f = o.f ?? 188,
        y = duo(T);
      add(y, thump(T, f * 1.75, f, 0.012, 0.062, 2), 0, 0.9);
      add(y, modes(T, [[f * 1.78, 0.045, 0.5], [f * 2.71, 0.03, 0.3]], R), 0, 0.45);
      for (const p of [-1, 1]) {
        add(y, amp(bp(noise(T, R), 2100, 0.45), dec(o.d ?? 0.075, 0.0008)), 0, 1.05, p * 0.6);
        add(y, amp(hp(noise(T, R), 4800), dec((o.d ?? 0.075) * 0.8, 0.0008)), 0, 0.55, p * 0.8);
      }
      return fade(sat(y, 1.7), 0, 0.05);
    }),
  clap: (o = {}) =>
    memo('cl' + JSON.stringify(o), () => {
      const T = 0.45,
        y = duo(T);
      for (const p of [-1, 1]) {
        const R = rng(p > 0 ? 33 : 44),
          n = noise(T, R),
          e = t => {
            let v = 0;
            for (const [a, g] of [[0, 0.8], [0.0105 + 0.001 * p, 0.7], [0.0215, 0.85]]) if (t >= a) v = Math.max(v, g * Math.exp(-(t - a) / 0.0042));
            return t >= 0.03 ? Math.max(v, Math.exp(-(t - 0.03) / (o.d ?? 0.07))) : v;
          };
        add(y, amp(add(bp(n, 1350, 0.8), bp(n, 2600, 0.7), 0, 0.6), e), 0, 1, p * 0.85);
      }
      return fade(y, 0, 0.05);
    }),
  hat: (o = {}) =>
    memo('hh' + JSON.stringify(o), () => {
      const T = o.op ? 0.5 : 0.12,
        R = rng(6 + (o.s ?? 0));
      return amp(metal(T, R, 1.62 * (o.k ?? 1), o.top ?? 6800), o.op ? hold(0.02, o.d ?? 0.085, 0.001) : dec(o.d ?? 0.018, 0.0006));
    }),
  shk: (o = {}) => memo('sh' + JSON.stringify(o), () => amp(bp(noise(0.14, rng(9 + (o.s ?? 0))), 6900, 0.8), t => (t < 0.022 ? (t / 0.022) ** 1.6 : Math.exp(-(t - 0.022) / 0.026)))),
  ride: () =>
    memo('ride', () => {
      const T = 0.9,
        R = rng(12);
      return add(amp(metal(T, R, 1.31, 5200), dec(0.2, 0.0008)), modes(T, [[3120, 0.11, 0.3], [4730, 0.09, 0.2], [2210, 0.08, 0.14]], R), 0, 0.5);
    }),
  crash: () =>
    memo('crash', () => {
      const T = 2.4,
        y = duo(T);
      for (const p of [-1, 1]) {
        const R = rng(20 + p);
        add(y, amp(add(metal(T, R, 1.47 + 0.02 * p, 3600), hp(noise(T, R), 4200), 0, 0.6), dec(0.55, 0.002)), 0, 0.8, p * 0.8);
      }
      return y;
    }),
  rim: () => memo('rim', () => add(modes(0.12, [[1710, 0.009, 0.7], [745, 0.013, 0.7], [2620, 0.006, 0.3]], rng(15)), snap(0.12, rng(16), 2300, 0.8, 0.002), 0, 0.7)),
  tom: (f = 110) => memo('tom' + f, () => add(thump(0.6, f * 1.7, f, 0.03, 0.13, 2), snap(0.6, rng(17), 900, 0.7, 0.006), 0, 0.6)),
  wood: (f = 520) => memo('wd' + f, () => add(modes(0.25, [[f, 0.034, 0.8], [f * 2.72, 0.017, 0.4], [f * 4.1, 0.008, 0.2]], rng(18)), snap(0.25, rng(19), f * 3, 0.8, 0.002), 0, 0.35)),
  conga: (f = 230) => memo('cg' + f, () => add(modes(0.4, [[f, 0.075, 0.9], [f * 1.51, 0.04, 0.3], [f * 2.3, 0.02, 0.2]], rng(21), { drop: 0.12 }), snap(0.4, rng(22), 1500, 0.6, 0.003), 0, 0.5)),
};

// ---------- тональные. Каждый возвращает волну ноты: m номер ноты, T длительность, v сила
export const I = {
  sub: (m, T, v = 1) => amp(sat(add(osc('sin', T + 0.05, mtof(m)), osc('tri', T + 0.05, mtof(m)), 0, 0.18), 1.4), env([[0, 0], [0.006, v], [T - 0.02, v * 0.92], [T + 0.03, 0]])),
  // катящийся бас шестнадцатыми
  roll: (m, T, v = 1, o = {}) => {
    const L = T + 0.06,
      f = mtof(m),
      x = add(osc('saw', L, f), osc('sq', L, f * 0.5, { pw: 0.42 }), 0, 0.7);
    return amp(ladder(x, t => (o.lo ?? 170) + (o.hi ?? 1500) * v * Math.exp(-t / (o.d ?? 0.055)), o.res ?? 0.38, o.dr ?? 2.2), env([[0, 0], [0.003, v], [T * 0.75, v * 0.75], [T + 0.03, 0]]));
  },
  // рычащий бас из трёх расстроенных пил: движется сам
  reese: (m, T, v = 1, o = {}) => {
    const L = T + 0.12,
      f = mtof(m),
      R = rng(m * 7 + Math.round(T * 100)),
      x = duo(L);
    for (const [d, p] of [[1, 0], [1.0058, -0.7], [0.9946, 0.7], [2.003, 0.25]]) add(x, osc('saw', L, f * d, { ph: R.u() }), 0, d > 1.5 ? 0.35 : 0.75, p);
    const w = o.w ?? 0.35,
      y = ladder(x, t => (o.lo ?? 330) + (o.hi ?? 900) * (0.5 + 0.5 * Math.sin(TAU * w * (t + (o.at || 0)))), 0.22, 2.4);
    return amp(phaser(y, t => 300 + 900 * (0.5 + 0.5 * Math.sin(TAU * 0.21 * (t + (o.at || 0)))), 4, 0.4, 0.7), env([[0, 0], [0.012, v], [T, v * 0.9], [T + 0.09, 0]]));
  },
  // бас с «голосом»: гласная едет от u к a, сила ЧМ едет вместе с ней
  growl: (m, T, v = 1, o = {}) => {
    const L = T + 0.05,
      f = mtof(m),
      k = o.k ?? (t => Math.sin((Math.PI * t) / T)),
      md = osc('sin', L, f * (o.r ?? 1.5));
    amp(md, t => 0.8 + 3.4 * k(t));
    const x = add(osc('saw', L, f, { fm: md }), osc('sq', L, f * 0.5, { pw: 0.4 }), 0, 0.5),
      y = add(vowel(sat(x, 2.4), o.a ?? 'u', o.b ?? 'a', k, 3.5), lp(x, 420), 0, 0.5);
    return amp(sat(y, 2.6), env([[0, 0], [0.004, v], [T * 0.85, v * 0.9], [T + 0.02, 0]]));
  },
  pad: (L, T, v = 1, o = {}) => {
    const y = duo(T + 1.1);
    L.forEach((m, i) => add(y, supersaw(T + 1.1, t => mtof(m) * (1 + 0.0016 * Math.sin(TAU * 0.4 * t + i)), 7, 0.0105, rng(m), 1), 0, 1 / Math.sqrt(L.length)));
    return amp(svf(svf(y, 'lp', o.f ?? (t => 700 + 900 * Math.sin((Math.PI * t) / (T + 1))), 0.6), 'hp', 170, 0.6), env([[0, 0], [o.a ?? 0.5, v], [T, v * 0.85], [T + 1.05, 0, 1.5]]));
  },
  // тёплый хор из шума и гласных
  choir: (L, T, v = 1) => {
    const y = duo(T + 1.4);
    L.forEach((m, i) => {
      for (const p of [-1, 1]) {
        const R = rng(m * 3 + p),
          f = mtof(m),
          x = osc('saw', T + 1.4, t => f * (1 + 0.004 * Math.sin(TAU * (4.6 + 0.3 * i) * t + i + p) + 0.0025 * p));
        add(x, noise(T + 1.4, R, 'p'), 0, 0.35);
        add(y, vowel(x, 'u', 'o', t => 0.5 + 0.5 * Math.sin(TAU * 0.11 * t + i), 5), 0, 0.8 / Math.sqrt(L.length), p * 0.75);
      }
    });
    return amp(y, env([[0, 0], [0.7, v], [T, v * 0.85], [T + 1.35, 0, 1.5]]));
  },
  stab: (L, T, v = 1, o = {}) => {
    const E = T + (o.r ?? 0.14) * 4,
      y = duo(E);
    for (const m of L) add(y, supersaw(E, mtof(m), 5, 0.0115, rng(m + 5), 0.9), 0, 1 / Math.sqrt(L.length));
    return amp(ladder(y, t => (o.lo ?? 260) + (o.hi ?? 3600) * v * Math.exp(-t / (o.d ?? 0.11)), o.res ?? 0.22, 1.6), t => (t < 0.003 ? t / 0.003 : t < T ? 1 : Math.exp(-(t - T) / (o.r ?? 0.14))) * v);
  },
  // щипок пилой: арпеджио
  arp: (m, T, v = 1, o = {}) => {
    const E = 0.42,
      x = add(osc('saw', E, mtof(m)), osc('sq', E, mtof(m) * 1.003, { pw: 0.35 }), 0, 0.5);
    return amp(ladder(x, t => (o.lo ?? 420) + (o.hi ?? 2600) * v * Math.exp(-t / 0.05), 0.3, 1.5), dec(o.d ?? 0.085, 0.002, v));
  },
  fm: (m, T, v = 1, o = {}) => {
    const f = mtof(m),
      E = (o.d ?? 0.3) * 6,
      md = amp(osc('sin', E, f * (o.m ?? 2)), dec((o.d ?? 0.3) * 0.4, 0.001, (o.b ?? 1.1) * v));
    return amp(lp(osc('sin', E, f, { fm: md }), o.lp ?? 5200), dec(o.d ?? 0.3, o.a ?? 0.002, v));
  },
  // электропианино: язычок и колокольчик
  rhodes: (m, T, v = 1) => {
    const f = mtof(m),
      E = T + 0.5,
      a = amp(osc('sin', E, f), dec(0.5, 0.001, 0.95 * v)),
      b = amp(osc('sin', E, f * 14.02), dec(0.07, 0.001, 0.32 * v)),
      x = add(osc('sin', E, f, { fm: a }), osc('sin', E, f * 1.002, { fm: b }), 0, 0.35);
    return amp(sat(x, 1.2), t => dec(1.1, 0.002, v)(t) * (t < T ? 1 : Math.exp(-(t - T) / 0.09)));
  },
  // деревянные пластинки и язычки: лес
  kal: (m, T, v = 1, o = {}) => {
    const f = mtof(m);
    return add(modes(1.4, [[f, o.d ?? 0.32, 0.9 * v], [f * 3.93, 0.055, 0.28 * v * v], [f * 9.1, 0.018, 0.12 * v * v], [f * 0.5, 0.12, 0.15 * v]], rng(m)), snap(1.4, rng(m + 1), 1900, 0.7, 0.0016), 0, 0.22 * v);
  },
  bell: (m, T, v = 1, o = {}) => modes(2.2, [[mtof(m), o.d ?? 0.6, 0.7 * v], [mtof(m) * 2.76, 0.22, 0.25 * v * v], [mtof(m) * 5.4, 0.08, 0.1 * v * v]], rng(m), { a: 0.001 }),
};
// мелодия одним голосом: ноты плавно перетекают, на длинных появляется вибрато. N = [[начало с, длительность с, нота, сила]]
export function lead(T, N, o = {}) {
  const y = duo(T),
    g = o.glide ?? 0.022;
  let i = 0,
    f = mtof(N[0][2]);
  const F = new Float32Array(len(T)),
    A = new Float32Array(len(T)),
    C = new Float32Array(len(T)),
    kg = 1 - Math.exp(-1 / (g * SR));
  let a = 0,
    c = 0;
  for (let s = 0; s < F.length; s++) {
    const t = s / SR;
    while (i + 1 < N.length && t >= N[i + 1][0]) i++;
    const [t0, d, m, v = 1] = N[i],
      on = t >= t0 && t < t0 + d,
      u = t - t0;
    f += (mtof(m) - f) * kg;
    F[s] = f * (1 + 0.0055 * cl((u - 0.22) / 0.3) * Math.sin(TAU * 5.4 * t));
    a += ((on ? v : 0) - a) * (on ? 0.004 : 0.0009);
    A[s] = a;
    c = on ? Math.max(c * 0.99996, u < 0.004 ? 1 : 0) : c * 0.9999;
    C[s] = c;
  }
  const w = t => F[Math.min(F.length - 1, (t * SR) | 0)];
  for (const [d, p, k] of [[1, 0, 'saw'], [1.0045, -0.7, 'saw'], [0.9957, 0.7, 'saw'], [0.5, 0, 'sq']]) add(y, osc(k, T, t => w(t) * d, { ph: Math.abs(p) * 0.4 }), 0, k == 'sq' ? 0.4 : 0.6, p * 0.7);
  const q = ladder(y, t => (o.lo ?? 900) + (o.hi ?? 2600) * C[Math.min(C.length - 1, (t * SR) | 0)], 0.18, 1.7);
  for (const ch of q) for (let s = 0; s < ch.length; s++) ch[s] *= A[s];
  return q;
}

// ---------- переходы
export const FX = {
  rise: (T, seed = 1) => {
    const R = rng(seed),
      u = t => t / T;
    return amp(svf([noise(T, R), noise(T, R)], 'bp', t => 300 * Math.pow(24, u(t)), 1.1), t => u(t) ** 2.2 * (0.75 + 0.25 * Math.sin(TAU * (2 + 14 * u(t) ** 2) * t)));
  },
  fall: (T, seed = 2) => {
    const R = rng(seed);
    return amp(svf([noise(T, R), noise(T, R)], 'bp', t => 5200 * Math.pow(0.05, t / T), 0.9), t => Math.pow(1 - t / T, 2.2));
  },
  hit: () => memo('fxhit', () => add(toDuo(thump(1.8, 95, 34, 0.07, 0.42, 2.2)), amp([noise(1.8, rng(3)), noise(1.8, rng(4))].map(n => lp(n, t => 260 + 5200 * Math.exp(-t / 0.12))), dec(0.22, 0.002)), 0, 0.5)),
  back: () => memo('fxback', () => rev(D.crash())),
};

// ---------- сведение одного куска
const IR = {};
const ir = (k, o) => (IR[k] ||= space(o));
export const HALL = () => ir('hall', { t: 2.9, hi: 0.32, pre: 0.026, er: 0.25, bright: 4600, low: 260, seed: 21 }),
  PLATE = () => ir('plate', { t: 1.5, hi: 0.5, pre: 0.008, er: 0.4, bright: 7400, low: 320, seed: 22 }),
  GATE = () => ir('gate', { t: 0.42, hi: 0.6, pre: 0.002, er: 0.9, bright: 6800, low: 220, seed: 23 });
export class Sec {
  // bpm, тактов, хвост в секундах (звенит поверх следующего куска)
  constructor(bpm, bars, tail = 2.4) {
    this.st = 15 / bpm; // шестнадцатая
    this.bar = this.st * 16;
    this.bars = bars;
    this.T = this.bar * bars + tail;
    this.R = rng(Math.round(bpm * bars));
    this.duck = null;
  }
  at(b, s = 0) {
    return b * this.bar + s * this.st;
  }
  bus() {
    return duo(this.T);
  }
  // рисунок по шагам: строка на такт, цифра сила 1…9, x это 8, точка пауза. f(шаг, сила) возвращает волну; j дрожь руки, sw свинг
  pat(o, rows, f, { g = 1, pan = 0, j = 0, sw = 0, from = 0, to = this.bars } = {}) {
    for (let b = from; b < to; b++) {
      const r = rows[(b - from) % rows.length];
      if (!r) continue;
      for (let s = 0; s < r.length; s++) {
        const c = r[s];
        if (c == '.' || c == ' ') continue;
        const v = c == 'x' ? 0.85 : +c / 9,
          w = f(s, v, b);
        if (w) add(o, w, this.at(b, s) + (s % 2 ? sw * this.st : 0) + Math.abs(this.R.r()) * j, g * v * (1 + (j ? 0.12 * this.R.r() : 0)), typeof pan == 'function' ? pan(s, b) : pan);
      }
    }
    return o;
  }
  // приседание под бочку: rows рисунок бочки, k глубина, d как быстро возвращается
  pump(rows, k = 0.75, d = 0.2, from = 0, to = this.bars) {
    const G = new Float32Array(len(this.T)).fill(1),
      n = len(d * 2.2);
    for (let b = from; b < to; b++) {
      const r = rows[(b - from) % rows.length];
      for (let s = 0; s < (r || '').length; s++) {
        if (r[s] == '.') continue;
        const i0 = Math.round(this.at(b, s) * SR);
        for (let i = -120; i < n && i0 + i < G.length; i++) {
          if (i0 + i < 0) continue;
          const u = i < 0 ? 1 + i / 120 : Math.pow(1 - i / n, 1.7);
          G[i0 + i] = Math.min(G[i0 + i], 1 - k * u);
        }
      }
    }
    return G;
  }
  // дорожку: приседание, посылы в зал и пластину, эхо, громкость
  send(o, { duck, hall = 0, plate = 0, gate = 0, dly = 0, dt = 3, fb = 0.42, w = 1, lv = null } = {}) {
    if (duck) for (const c of o) for (let i = 0; i < c.length; i++) c[i] *= duck[i];
    if (w != 1) width(o, w);
    const y = copy(o);
    if (dly) add(y, pong(o, dt * this.st, fb), 0, dly);
    if (hall) add(y, conv(o, HALL(), this.T), 0, hall);
    if (plate) add(y, conv(o, PLATE(), this.T), 0, plate);
    if (gate) add(y, conv(o, GATE(), this.T), 0, gate);
    return lv == null ? y : lev(y, lv);
  }
}
// общий выход: клей, лёгкая лента, тон, потолок
export function master(x, o = {}) {
  let y = monoLow(x.map(c => hp(c, 28, 0.6)), 120);
  if (o.eq) for (const [k, f, g, q] of o.eq) y = eq(y, k, f, g, q);
  comp(y, { th: o.th ?? -20, r: 1.8, a: 0.02, rel: 0.16, knee: 8 });
  y = sat(amp(y, o.drive ?? 0.9), 1.05);
  lev(y, o.lv ?? -15);
  limit(y, o.top ?? 0.89, 0.09);
  fade(y, 0, 0.25);
  return y;
}
