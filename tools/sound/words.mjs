// Слова, из которых собраны все звуки: толчок, хлопок воздуха, дуга, пламя, обломки, стекло, комната, громкость для уха
import { SR, len, mono, duo, cl, rng, dec, hold, noise, crackle, osc, modes, amp, add, peak, svf, lp, hp, bp, eq, sat, conv, space, limit, trim, toDuo, toMono, pad, TAU } from './dsp.mjs';
// низкий толчок: частота падает, как у тяжёлого тела. Насыщение только в начале, хвост чистый и сам сходит на нет
export const thump = (T, f0, f1, tau, d, dr = 1.6, h = 0) => {
  const e = h ? hold(h, d, 0.0012) : dec(d, 0.0012),
    q = t => Math.sqrt(e(t)),
    x = amp(osc('sin', T, t => f1 + (f0 - f1) * Math.exp(-t / tau)), q);
  return amp(dr > 1 ? sat(x, dr) : x, t => q(t) * (t > T * 0.6 ? 0.5 + 0.5 * Math.cos((Math.PI * (t - T * 0.6)) / (T * 0.4)) : 1));
};
// хлопок воздуха: полоса шума
export const snap = (T, R, f, q, d, a = 0.0006) => amp(bp(noise(T, R), f, q), dec(d, a));
// срез воздуха: полоса едет, громкость по огибающей
export const air = (T, R, f, q, e, k = 'w') => amp(svf(noise(T, R, k), 'bp', f, q), e);
// электрическая дуга: разряды сто раз в секунду, каждый это пучок искр разной силы
export const arc = (T, R, o = {}) => {
  const y = mono(T),
    f = o.f ?? 100,
    keep = o.keep ?? (() => 0.7),
    n = noise(T, R),
    br = o.br ?? 4200;
  let t = 0;
  while (t < T) {
    if (R.u() < (typeof keep == 'function' ? keep(t) : keep)) {
      const g = 0.25 + 0.75 * R.u() ** 2,
        d = R.a(0.0008, 0.0032) * SR,
        i0 = (t * SR) | 0;
      for (let i = 0; i < d * 6 && i0 + i < y.length; i++) y[i0 + i] += n[i0 + i] * g * Math.exp(-i / d);
    }
    t += (1 / f) * R.a(0.82, 1.18);
  }
  const a = svf(y, 'bp', br, 0.6);
  add(a, svf(y, 'bp', br * 0.33, 0.8), 0, 0.8);
  return add(a, svf(y, 'bp', f * 2, 1.5), 0, 1.2);
};
// пламя: бурый шум дрожит клочьями, внутри потрескивает
export const flame = (T, R, o = {}) => {
  const x = noise(T, R, 'p'),
    b = noise(T, R, 'b'),
    m = lp(noise(T, R), o.fl ?? 26),
    mk = 1 / (peak(m) || 1);
  for (let i = 0; i < x.length; i++) x[i] = x[i] * cl(0.55 + m[i] * mk * 0.9, 0.05, 1.6) + b[i] * 0.8;
  return add(lp(x, o.top ?? 2600, 0.6), hp(crackle(T, R, o.cr ?? 26, 0.0012), 900), 0, 0.5);
};
// обломки: железо и крошка падают на асфальт по одному, каждая деталь подпрыгивает
export const debris = (T, R, o = {}) => {
  const y = duo(T),
    n = o.n ?? 26,
    t0 = o.t0 ?? 0.25;
  for (let i = 0; i < n; i++) {
    const t = t0 + (T - t0 - 0.25) * R.u() ** (o.p ?? 1.5),
      big = R.u() < 0.35,
      f = big ? R.a(170, 520) : R.a(700, 2600) * (o.r ?? 1),
      g = (big ? 0.55 : 0.32) * (0.35 + 0.65 * R.u()) * Math.exp(-(t - t0) * (o.k ?? 0.7)),
      x = modes(0.4, [1, 1.52, 2.27, 3.41, 4.6].map((m, j) => [f * m * (1 + 0.04 * R.r()), (big ? 0.075 : 0.035) / (1 + j * 0.45), 0.7 / (1 + j * 0.5)]), R),
      p = R.r() * 0.8;
    add(x, snap(0.05, R, f * 1.8, 0.7, 0.003), 0, 1.3);
    let q = t,
      s = R.a(0.09, 0.2),
      v = g;
    for (let b = 0; b < (big ? 4 : 2); b++) {
      add(y, x, q, v, p);
      q += s;
      s *= 0.62;
      v *= 0.5;
    }
  }
  return y;
};
// осколок стекла: стержень с собственными тонами 1 : 2.76 : 5.4
export const shardOf = (R, f, d, T = 0.25) => modes(T, [[f, d, 1], [f * 2.76, d * 0.55, 0.5], [f * 5.4, d * 0.28, 0.25]].filter(q => q[0] < 13000), R, { a: 0.0002 });
export const glass = (T, R, n = 60, f0 = 1500, f1 = 5200, o = {}) => {
  const y = duo(T);
  for (let i = 0; i < n; i++) {
    const t = (T - 0.12) * R.u() ** (o.p ?? 2.2),
      f = f0 * Math.pow(f1 / f0, R.u());
    add(y, shardOf(R, f, R.a(0.007, o.d ?? 0.032), 0.2), (o.t0 ?? 0) + t, 0.35 * R.a(0.15, 1) * Math.exp(-t * (o.k ?? 1.6)), R.r() * 0.9);
  }
  return y;
};
// короткая комната: собирает слои в одно место. Своё эхо улицы игра добавляет сама
const ROOM = {};
export const room = (x, k = 0.16, t = 0.5, o = {}) => {
  const h = (ROOM[t + JSON.stringify(o)] ||= space({ t, hi: 0.35, pre: 0.006, er: 0.7, bright: 5200, low: 180, seed: 7, ...o })),
    S = toDuo(x),
    T = S[0].length / SR + t * 0.9;
  return add(pad(S, T), conv(S, h, T), 0, k);
};
// эхо улицы: удар возвращается от домов, каждый раз темнее
export const street = (x, k = 0.3) => {
  const S = toDuo(x),
    o = pad(S, S[0].length / SR + 0.9);
  for (const [t, g, f, p] of [[0.094, 0.5, 1900, -0.7], [0.171, 0.42, 1300, 0.7], [0.293, 0.32, 800, -0.4], [0.462, 0.22, 520, 0.5]]) add(o, lp(S, f), t, g * k, p);
  return o;
};
// громкость для уха: без самого низа, верх чуть важнее; самое громкое окно 90 мс
export const ear = x => {
  const m = hp(eq(toMono(x), 'hs', 1700, 4, 0.7), 70),
    n = Math.min(m.length, len(0.09));
  let s = 0,
    b = 0;
  for (let i = 0; i < m.length; i++) {
    s += m[i] * m[i];
    if (i >= n) s -= m[i - n] * m[i - n];
    b = Math.max(b, s / n);
  }
  return 10 * Math.log10(b + 1e-12);
};
export function norm1(x, lu) {
  amp(x, Math.pow(10, (lu - ear(x)) / 20));
  return limit(x, 0.9);
}
// готово: нужная громкость, потолок без хрипа, тихий хвост отрезан
export const fin = (x, lu = -13, top = 0.9, th = 0.0014, sub = -3) => {
  x = eq(hp(x, 30), 'ls', 62, sub, 0.7);
  amp(x, Math.pow(10, (lu - ear(x)) / 20));
  limit(x, top, 0.05);
  return trim(x, th);
};
// щипок: мягкий ЧМ-тон. Без писка: верх гаснет первым
export const pluck = (f, d = 0.09, o = {}) => {
  const T = o.T ?? d * 6,
    m = amp(osc('sin', T, f * (o.m ?? 2)), dec(d * 0.35, 0.001, o.b ?? 1.3)),
    c = osc('sin', T, f, { fm: m });
  add(c, osc('tri', T, f * 0.5), 0, o.sub ?? 0.25);
  return amp(lp(c, o.lp ?? 4200), dec(d, o.a ?? 0.0015));
};
export const layer = (T, ...L) => {
  const o = duo(T);
  for (const [x, g = 1, at = 0, p = 0] of L) add(o, x, at, g, p);
  return o;
};
// ноты: фа минор, та же тональность, что у музыки в городе
const N = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
export const nt = s => 440 * Math.pow(2, (N[s.slice(0, -1)] + 12 * (+s.slice(-1) + 1) - 69) / 12);
// ближайшая нота из пяти нот фа минора: стекло кнопок не фальшивит между собой
const PENT = [];
for (let o = 1; o < 9; o++) for (const n of ['C', 'Eb', 'F', 'Ab', 'Bb']) PENT.push(nt(n + o));
export const tune = f => PENT.reduce((a, b) => (Math.abs(Math.log(b / f)) < Math.abs(Math.log(a / f)) ? b : a));
// удар + низ + огонь + обломки
export function boomL(T, R, o) {
  const y = duo(T),
    c = mono(0.5);
  add(c, snap(0.5, R, 2400, 0.35, 0.004), 0, 2.4 * o.crack);
  for (let i = 0; i < 7; i++) add(c, snap(0.3, R, R.a(600, 3000), 0.5, R.a(0.006, 0.02)), 0.05 * R.u(), o.crack * R.a(0.5, 1.1));
  add(y, sat(c, 1.7), 0, 0.85);
  add(y, thump(T, o.f0, o.f1, 0.05, o.d, 3, 0.03), 0, 1.25);
  add(y, thump(T, o.f0 * 0.5, o.f1 * 0.8, 0.09, o.d * 1.7, 1.6, 0.05), 0.012, 0.6);
  const e = q => t => (t < 0.012 ? t / 0.012 : t < o.d * 1.2 ? 1 - (0.55 * t) / (o.d * 1.2) : 0.45 * Math.pow(Math.max(0, 1 - (t - o.d * 1.2) / (T - o.d * 1.2)), q));
  // огненный шар: шум дрожит и темнеет
  for (const p of [-1, 1]) add(y, amp(lp(flame(T, R, { top: 9000, fl: 34, cr: 50 }), t => 170 + o.top * Math.exp(-t / (o.d * 0.7))), e(3)), p > 0 ? 0.009 : 0, 1.9 * o.fire, p * 0.75);
  add(y, amp(lp([noise(T, R, 'b'), noise(T, R, 'b')], t => 90 + 260 * Math.exp(-t / 0.3)), e(2.4)), 0, 0.95);
  if (o.metal) add(y, modes(T, [[118, 0.28, 0.5], [197, 0.24, 0.45], [333, 0.2, 0.36], [548, 0.15, 0.28], [871, 0.1, 0.2], [1390, 0.06, 0.14]], R), 0, 0.5 * o.metal);
  if (o.deb) add(y, debris(T, R, { n: o.deb, t0: 0.22, k: 0.9 }), 0, 0.55);
  return y;
}
