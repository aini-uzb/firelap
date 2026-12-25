// Шестнадцать способностей. w выстрел, fl полёт (петля), h попадание, l длится (петля), pk подбор, ar заряд в слоте, by пролёт мимо
import { SR, mono, duo, cl, rng, env, dec, hold, bell, noise, crackle, osc, supersaw, modes, amp, add, peak, svf, lp, hp, bp, lp4, ladder, comb, vowel, sat, ring, vari, chorus, phaser, width, loop, toDuo, toMono, pad, copy, fade, TAU } from './dsp.mjs';
import { thump, snap, air, arc, flame, debris, glass, room, street, norm1, fin, pluck, layer, nt, boomL } from './words.mjs';
export const S = {};
export const V = (n, k, f) => {
  for (let i = 0; i < k; i++) S[n + i] = () => f(rng(n.length * 71 + n.charCodeAt(0) * 13 + n.charCodeAt(n.length - 1) + i * 101), i);
};
const [F2, F3, C4, F4, Ab4, C5] = ['F2', 'F3', 'C4', 'F4', 'Ab4', 'C5'].map(nt);

// 0 Очередь: сухие плотные выстрелы, удар в грудь и след плазмы
V('w0_', 3, (R, i) => {
  const T = 0.55,
    m = 1 + 0.05 * (i - 1),
    z = osc('saw', T, t => (2500 * Math.exp(-t / 0.02) + 210) * m, { fm: amp(osc('sin', T, 97), 2.5) });
  return fin(room(layer(T, [thump(T, 380 * m, 58, 0.016, 0.075, 3), 1], [snap(T, R, 2600, 0.5, 0.0035), 1.6], [amp(lp(z, 6500), dec(0.042)), 0.34], [air(T, R, t => 500 + 2200 * Math.exp(-t / 0.05), 0.8, dec(0.055)), 0.9], [amp(lp(noise(T, R, 'b'), 420), dec(0.09)), 0.9]), 0.2, 0.42), -12);
});
S.fl0 = () => {
  const T = 1.5,
    R = rng(40),
    o = duo(T);
  add(o, svf(noise(T, R), 'bp', t => 1500 + 260 * Math.sin(TAU * 4 * t), 2.2), 0, 1);
  add(o, lp(osc('saw', T, t => 232 + 5 * Math.sin(TAU * 8 * t)), 1500), 0, 0.2);
  return loop(norm1(o, -17), 0.3);
};
V('h0_', 3, (R, i) => {
  const T = 0.6,
    f = [430, 505, 372][i];
  return fin(room(layer(T, [thump(T, 210, 74, 0.014, 0.055, 2.4), 1], [modes(T, [[f, 0.07, 0.5], [f * 2.09, 0.05, 0.4], [f * 3.43, 0.035, 0.3], [f * 5.2, 0.02, 0.2]], R), 0.55], [snap(T, R, 3400, 0.5, 0.006), 1.4], [crackle(T, R, t => 900 * Math.exp(-t * 14), 0.0008), 0.5, 0.01, 0.3], [snap(T, R, 700, 0.8, 0.03), 0.8]), 0.18, 0.4), -13.5);
});
// 1 Таран: тяжёлый шар. Удар снизу, рык, воздух
S.w1 = () => {
  const T = 1.5,
    R = rng(11),
    g = supersaw(T, t => 41 + 34 * Math.exp(-t / 0.12), 7, 0.02, R, 0.8),
    o = layer(T, [thump(T, 150, 34, 0.05, 0.3, 2.6, 0.03), 1.1], [snap(T, R, 900, 0.5, 0.012), 1.8], [snap(T, R, 3000, 0.6, 0.004), 1.0]);
  add(o, amp(ladder(g, t => 160 + 2600 * Math.exp(-t / 0.16), 0.42, 2.6), t => dec(0.36, 0.004)(t) * (1 - 0.35 * Math.sin(TAU * 13 * t) * Math.min(1, t * 6))), 0, 1.1);
  add(o, amp(lp([noise(T, R, 'b'), noise(T, R, 'b')], t => 260 + 1500 * Math.exp(-t / 0.2)), dec(0.34, 0.01)), 0, 0.9);
  return fin(room(sat(o, 1.3), 0.16, 0.8), -10.5, 0.93);
};
S.fl1 = () => {
  const T = 2.3,
    R = rng(12),
    g = add(add(osc('saw', T, 49), osc('saw', T, 73.6)), osc('saw', T, 49.5)),
    o = duo(T);
  add(o, amp(ladder(g, t => 420 + 190 * Math.sin(TAU * 9 * t), 0.35, 2.2), t => 0.72 + 0.28 * Math.sin(TAU * 9 * t)), 0, 0.8);
  add(o, svf(noise(T, R, 'p'), 'bp', t => 620 + 170 * Math.sin(TAU * 4.5 * t), 0.8), 0, 1.1);
  add(o, lp(noise(T, R, 'b'), 170), 0, 0.8);
  return loop(norm1(o, -15), 0.3);
};
S.h1 = () => {
  const T = 1.7,
    R = rng(13),
    c = mono(T);
  for (let i = 0; i < 11; i++) add(c, snap(0.12, R, R.a(320, 2300), 0.8, R.a(0.005, 0.016)), 0.13 * R.u() ** 1.4, R.a(0.7, 1.7));
  const o = layer(T, [thump(T, 135, 31, 0.045, 0.3, 3, 0.03), 1.2], [sat(c, 1.8), 0.85], [modes(T, [[142, 0.3, 0.5], [223, 0.26, 0.42], [387, 0.2, 0.34], [611, 0.16, 0.28], [983, 0.11, 0.2], [1530, 0.07, 0.15], [2410, 0.04, 0.1]], R), 0.5], [amp(lp(noise(T, R, 'b'), 420), dec(0.24, 0.002)), 1]);
  add(o, debris(T, R, { n: 12, t0: 0.18, k: 1.4 }), 0, 0.4);
  return fin(room(o, 0.15, 0.7), -10, 0.94);
};
// 2 Разряд: трещит дуга, конденсатор хлопает
S.w2 = () => {
  const T = 0.95,
    R = rng(21),
    f = t => 150 + 900 * Math.exp(-t / 0.07),
    o = layer(T, [snap(T, R, 2700, 0.4, 0.006), 1.9], [thump(T, 190, 52, 0.03, 0.11, 2.2), 0.95], [amp(lp(osc('saw', T, f, { fm: amp(osc('sin', T, t => f(t) * 1.5), 1.8) }), 3800), dec(0.13)), 0.3]);
  add(o, amp(arc(T, R, { f: 118, keep: t => 0.95 - t }), dec(0.2, 0.001)), 0, 1.3, -0.35);
  add(o, amp(arc(T, R, { f: 96, keep: t => 0.95 - t, br: 3300 }), dec(0.24, 0.001)), 0.018, 1.2, 0.35);
  return fin(room(o, 0.16, 0.45), -11.5);
};
S.fl2 = () => {
  const T = 1.9,
    R = rng(22),
    o = duo(T);
  add(o, amp(arc(T, R, { f: 112, keep: 0.82, br: 3000 }), t => 0.7 + 0.3 * Math.sin(TAU * 7 * t)), 0, 1.3);
  add(o, lp(ring(osc('saw', T, 168), 59), 1300), 0, 0.3);
  add(o, svf(noise(T, R), 'bp', 900, 1.2), 0, 0.35);
  return loop(norm1(o, -16.5), 0.25);
};
S.h2 = () => {
  const T = 1.5,
    R = rng(23),
    dn = osc('saw', T, t => 42 + 480 * Math.exp(-t / 0.28)),
    o = layer(T, [snap(T, R, 2300, 0.4, 0.007), 2], [thump(T, 170, 44, 0.03, 0.16, 2.4), 1.1], [amp(ladder(dn, t => 200 + 2300 * Math.exp(-t / 0.3), 0.35, 1.6), dec(0.38, 0.01)), 0.55]);
  add(o, amp(arc(T, R, { f: 104, keep: t => 0.98 - t * 0.75 }), dec(0.42, 0.001)), 0, 1.4, -0.4);
  add(o, amp(arc(T, R, { f: 88, keep: t => 0.9 - t * 0.7, br: 2700 }), dec(0.5, 0.001)), 0.03, 1.2, 0.4);
  return fin(room(o, 0.14, 0.5), -11.5);
};
// 3 Аптечка: гайковёрт и тёплый аккорд вверх
S.w3 = () => {
  const T = 1.25,
    R = rng(31),
    o = duo(T);
  for (let i = 0; i < 6; i++) add(o, layer(0.12, [modes(0.12, [[610, 0.022, 0.6], [1290, 0.016, 0.45], [2130, 0.01, 0.3]], R), 1], [snap(0.12, R, 1700, 0.8, 0.004), 0.9], [thump(0.12, 170, 95, 0.01, 0.022, 1.5), 0.7]), 0.012 + i * 0.041, 0.42 + 0.05 * i, i % 2 ? 0.25 : -0.25);
  [[C4, 0.05], [F4, 0.13], [Ab4, 0.21], [C5, 0.29]].forEach(([f, t], i) => add(o, pluck(f, 0.2, { b: 0.9, lp: 3000, a: 0.006 }), t, 0.42, (i - 1.5) * 0.3));
  add(o, amp(lp(supersaw(T, F3, 5, 0.008, R), t => 300 + 900 * bell(0.35, 0.3)(t)), bell(0.36, 0.3)), 0, 0.4);
  add(o, air(T, R, t => 1400 + 2400 * cl(t / 0.4), 1.4, bell(0.3, 0.17)), 0, 0.22);
  return fin(room(o, 0.22, 0.8), -15.5);
};
// 4 Мина: лязг, магнит, взвод
S.w4 = () => {
  const T = 0.85,
    R = rng(41),
    o = layer(T, [thump(T, 165, 62, 0.02, 0.07, 2.2), 1], [modes(T, [[287, 0.07, 0.6], [521, 0.06, 0.5], [893, 0.045, 0.4], [1467, 0.03, 0.3], [2510, 0.018, 0.2]], R), 0.8], [snap(T, R, 1500, 0.6, 0.007), 1.2]);
  add(o, amp(ladder(osc('saw', T, t => 88 + 60 * cl((t - 0.07) / 0.14)), 900, 0.3, 2), env([[0.06, 0], [0.08, 1], [0.19, 0.8], [0.21, 0]])), 0, 0.42);
  add(o, layer(0.2, [thump(0.2, 230, 100, 0.01, 0.03, 2), 0.9], [modes(0.2, [[760, 0.03, 0.5], [1640, 0.02, 0.4]], R), 0.8], [snap(0.2, R, 2300, 0.7, 0.003), 0.9]), 0.215, 0.85);
  add(o, pluck(C4, 0.045, { b: 2, lp: 2200 }), 0.36, 0.3);
  add(o, pluck(C4, 0.045, { b: 2, lp: 2200 }), 0.47, 0.22);
  return fin(room(o, 0.16, 0.4), -14);
};
S.h4 = () => fin(room(boomL(1.9, rng(42), { f0: 170, f1: 40, d: 0.22, top: 5200, fire: 0.55, deb: 14, crack: 1.3, metal: 0.8 }), 0.12, 0.6), -10, 0.94);
// 5 Щит: стекло поёт, снизу поднимается гул
S.w5 = () => {
  const T = 1.5,
    R = rng(51),
    n = noise(T, R),
    o = duo(T);
  [[220, 0.5], [329.6, 0.45], [440, 0.4], [659, 0.26], [987, 0.16], [1480, 0.1]].forEach(([f, g], i) => add(o, amp(svf(n, 'bp', t => f * (1 - 0.18 * Math.exp(-t / 0.09)), 38), 5), 0, g, i % 2 ? 0.55 : -0.55));
  amp(o, env([[0, 0], [0.07, 1], [0.45, 0.62, 2], [1.4, 0, 2.5]]));
  add(o, phaser(amp(lp(supersaw(T, t => 110 - 30 * Math.exp(-t / 0.08), 5, 0.01, R), t => 260 + 1500 * bell(0.12, 0.16)(t)), env([[0, 0], [0.05, 1], [0.9, 0.15, 2], [1.4, 0]])), t => 500 + 900 * cl(t / 0.6), 4, 0.4), 0, 0.5);
  add(o, thump(T, 75, 52, 0.05, 0.22, 1.5), 0, 0.8);
  add(o, air(T, R, t => 900 + 5200 * cl(t / 0.22), 1.1, bell(0.12, 0.09)), 0, 0.35);
  return fin(room(o, 0.25, 0.9), -14);
};
S.l5 = () => {
  const T = 2.8,
    R = rng(52),
    n = noise(T, R),
    o = duo(T);
  [[110, 0.7], [165, 0.5], [220.6, 0.42], [331, 0.22], [442, 0.12]].forEach(([f, g], i) => add(o, amp(svf(n, 'bp', f, 30), t => 5 * (0.75 + 0.25 * Math.sin(TAU * (0.8 + i * 0.4) * t))), 0, g, i % 2 ? 0.5 : -0.5));
  return loop(norm1(o, -20), 0.6);
};
S.blk = () => {
  const T = 1.2,
    R = rng(53),
    o = layer(T, [thump(T, 185, 66, 0.025, 0.12, 2), 1.1], [snap(T, R, 1300, 0.6, 0.008), 1.1]);
  add(o, chorus(amp(modes(T, [[329.6, 0.34, 0.5], [493, 0.3, 0.45], [783, 0.22, 0.36], [1174, 0.15, 0.25], [1760, 0.09, 0.16], [2640, 0.05, 0.1]], R, { drop: -0.05 }), dec(0.5)), 0.6), 0, 0.42);
  add(o, air(T, R, t => 380 + 2600 * Math.exp(-t / 0.12), 1.6, dec(0.14, 0.004)), 0, 0.7);
  return fin(room(o, 0.22, 0.7), -12.5);
};
// 6 Волна: давление воздуха от кузова во все стороны
S.w6 = () => {
  const T = 1.8,
    R = rng(61),
    n = [noise(T, R, 'p'), noise(T, R, 'p')],
    o = layer(T, [thump(T, 190, 29, 0.07, 0.36, 2.4, 0.03), 1.25], [snap(T, R, 1100, 0.4, 0.01), 1.9]);
  add(o, amp(comb(lp(n, t => 240 + 6800 * Math.exp(-t / 0.2)), t => 70 + 420 * Math.exp(-t / 0.3), 0.55, 0.3), dec(0.3, 0.006)), 0, 0.8);
  add(o, amp(ladder(supersaw(T, t => 58 + 20 * Math.exp(-t / 0.2), 7, 0.014, R), t => 220 + 2100 * bell(0.07, 0.13)(t), 0.3, 2), dec(0.32, 0.012)), 0, 0.75);
  return fin(room(width(o, 1.25), 0.18, 1), -10, 0.94);
};
S.h6 = () => {
  const T = 0.8,
    R = rng(62);
  return fin(room(layer(T, [thump(T, 120, 40, 0.04, 0.17, 2), 1.1], [amp(lp(noise(T, R, 'p'), t => 300 + 2600 * Math.exp(-t / 0.06)), dec(0.12, 0.002)), 1.2], [modes(T, [[96, 0.12, 0.5], [171, 0.1, 0.4], [288, 0.08, 0.3]], R), 0.5]), 0.15, 0.5), -13);
};
// 7 Гроза: воздух заряжается, потом рвётся
S.w7 = () => {
  const T = 1.15,
    R = rng(71),
    u = t => cl(t / 0.52),
    e = env([[0, 0.12], [0.5, 1, -1.5], [0.56, 0.5], [1.1, 0, 3]]),
    o = duo(T);
  add(o, amp(arc(T, R, { f: 70, keep: t => 0.12 + 0.85 * u(t) ** 2 }), e), 0, 1.1, -0.5);
  add(o, amp(arc(T, R, { f: 90, keep: t => 0.1 + 0.8 * u(t) ** 2, br: 3000 }), e), 0.01, 1.1, 0.5);
  add(o, amp(ladder(supersaw(T, t => 52 * Math.pow(2, 1.6 * u(t)), 7, 0.016, R), t => 180 + 2400 * u(t) ** 2, 0.4, 1.8), e), 0, 0.75);
  add(o, air(T, R, t => 300 + 3300 * u(t) ** 2, 1.4, e), 0, 0.5);
  add(o, thump(T, 90, 44, 0.04, 0.14, 1.8), 0, 0.7);
  return fin(room(o, 0.2, 0.8), -13);
};
V('h7_', 3, (R, i) => {
  const T = 2.4,
    c = mono(T);
  // треск: молния идёт рывками, каждый рывок это щелчок с хвостом
  let t = 0;
  for (let k = 0; k < 16; k++) {
    add(c, snap(0.2, R, R.a(1200, 4200), 0.45, R.a(0.004, 0.02)), t, (k == 0 ? 2.4 : 1.7 * Math.exp(-k * 0.16)) * R.a(0.6, 1.2));
    t += R.a(0.003, 0.021);
  }
  const roll = lp(noise(T, R), 7),
    rk = 1 / peak(roll),
    o = layer(T, [sat(c, 1.6), 0.85], [thump(T, 130, 36 - i * 2, 0.05, 0.26, 2.6, 0.02), 1.15]);
  for (const p of [-1, 1]) {
    const b = lp(noise(T, R, 'b'), t => 110 + 900 * Math.exp(-t / 0.16));
    for (let k = 0; k < b.length; k++) b[k] *= Math.exp(-k / SR / 0.62) * (0.45 + 0.8 * Math.abs(roll[k] * rk));
    add(o, b, p > 0 ? 0.011 : 0, 1.4, p * 0.7);
  }
  add(o, amp(arc(T, R, { f: 60, keep: t => 0.7 - t }), dec(0.25, 0.01)), 0.05, 0.6);
  return fin(street(o, 0.35), -10, 0.94);
});
// 8 Воронка: бросок, воздух уходит по спирали внутрь, схлопывание
S.w8 = () => {
  const T = 1.1,
    R = rng(81),
    sp = t => 0.55 + 0.45 * Math.sin(TAU * (7 * t + 9 * t * t)),
    o = layer(T, [thump(T, 150, 46, 0.03, 0.13, 2.2), 1], [snap(T, R, 800, 0.6, 0.012), 1.2]);
  for (const p of [-1, 1]) add(o, amp(svf(noise(T, R, 'p'), 'bp', t => 420 + 900 * cl(t / 0.8), 1.6), t => (p < 0 ? sp(t) : 1.1 - sp(t)) * env([[0, 0], [0.04, 1], [0.9, 0, 1.5]])(t)), 0, 1.5, p * 0.4);
  add(o, amp(ladder(osc('sq', T, t => 66 - 18 * t, { pw: 0.35 }), 700, 0.5, 2), t => sp(t) * dec(0.35, 0.01)(t)), 0, 0.5);
  return fin(room(o, 0.18, 0.6), -13);
};
S.l8 = () => {
  const T = 2.9,
    R = rng(82),
    o = duo(T);
  for (const p of [-1, 1]) {
    add(o, amp(svf(noise(T, R, 'p'), 'bp', t => 520 * Math.pow(2, 0.8 * Math.sin(TAU * 2.4 * t + p)), 2.4), t => 0.55 + 0.45 * Math.sin(TAU * 7.2 * t + p * 1.5)), 0, 1.3, p * 0.7);
    add(o, svf(noise(T, R, 'p'), 'bp', t => 1700 * Math.pow(2, 0.5 * Math.sin(TAU * 2.4 * t - p)), 3), 0, 0.35, -p * 0.7);
  }
  add(o, amp(ladder(add(osc('saw', T, 43.2), osc('saw', T, 43.9)), 260, 0.5, 2.4), t => 0.7 + 0.3 * Math.sin(TAU * 7.2 * t)), 0, 0.9);
  return loop(norm1(o, -14.5), 0.5);
};
S.h8 = () => {
  const T = 2.6,
    R = rng(83),
    pre = 0.14,
    o = duo(T);
  add(o, amp(svf([noise(pre + 0.01, R, 'p'), noise(pre + 0.01, R, 'p')], 'bp', t => 300 + 3000 * (t / pre) ** 2, 1.2), t => (t < pre ? (t / pre) ** 2 : 0)), 0, 1.6);
  add(o, boomL(2.4, R, { f0: 120, f1: 27, d: 0.42, top: 3800, fire: 0.6, deb: 8, crack: 1, metal: 0.3 }), pre);
  add(o, amp(ladder(supersaw(T, t => 38 + 60 * Math.exp(-t / 0.3), 5, 0.02, R), t => 140 + 1500 * Math.exp(-t / 0.4), 0.45, 2.2), dec(0.5, 0.01)), pre, 0.7);
  return fin(room(o, 0.18, 1.1), -9.8, 0.94);
};
// 9 Фантом: дыхание, машина растворяется
S.w9 = () => {
  const T = 1.7,
    R = rng(91),
    e = env([[0, 0], [0.12, 1, 1], [0.5, 0.55], [1.6, 0, 1.6]]),
    v = p => vowel(add(noise(T, R, 'p'), osc('saw', T, t => 116 * (1 + 0.5 * cl(t / 0.5)) * p), 0, 0.25), 'u', 'i', t => cl(t / 0.45), 9),
    o = duo(T);
  add(o, amp(v(1), e), 0, 1.4, -0.7);
  add(o, amp(v(1.012), e), 0.014, 1.4, 0.7);
  [233, 349.6, 351.2, 523].forEach((f, i) => add(o, amp(osc('sin', T, t => f * (1 + 0.5 * cl(t / 0.5) ** 2) * (1 + 0.004 * Math.sin(TAU * 5.5 * t + i))), e), 0, 0.12, i % 2 ? 0.8 : -0.8));
  add(o, thump(T, 88, 38, 0.08, 0.2, 1.6), 0, 0.8);
  return fin(room(phaser(o, t => 300 + 2600 * cl(t / 0.7), 6, 0.55), 0.35, 1.3), -14.5);
};
S.l9 = () => {
  const T = 3,
    R = rng(92),
    o = duo(T);
  for (const p of [-1, 1]) add(o, phaser(svf(noise(T, R, 'p'), 'bp', t => 700 + 220 * Math.sin(TAU * 0.7 * t + p), 1.2), t => 900 + 700 * Math.sin(TAU * 0.67 * t + p), 6, 0.6), 0, 1, p * 0.8);
  add(o, vowel(noise(T, R, 'p'), 'o', 'u', t => 0.5 + 0.5 * Math.sin(TAU * 0.67 * t), 14), 0, 1.4);
  return loop(norm1(o, -20), 0.7);
};
S.e9 = () => {
  const T = 0.7,
    R = rng(93),
    o = duo(T);
  add(o, amp(svf(noise(T, R, 'p'), 'bp', t => 2600 - 1900 * cl(t / 0.2), 1.4), t => (t < 0.2 ? (t / 0.2) ** 2 : 0)), 0, 1.4);
  add(o, thump(0.45, 130, 58, 0.02, 0.09, 2), 0.2, 1);
  add(o, snap(0.45, R, 1500, 0.7, 0.008), 0.2, 0.8);
  return fin(room(o, 0.25, 0.6), -15);
};
// 10 Масло: густое, булькает
const blob = (R, f, d, k) => sat(amp(osc('sin', 0.22, t => f * (1 + k * cl(t / (d * 2)))), dec(d, 0.006)), 1.8);
S.w10 = () => {
  const T = 1.15,
    R = rng(101),
    o = duo(T);
  for (let i = 0; i < 9; i++) add(o, blob(R, R.a(95, 230), R.a(0.03, 0.06), 1.5), 0.02 + 0.075 * i + 0.03 * R.u(), R.a(0.5, 1), R.r() * 0.6);
  add(o, amp(lp4(noise(T, R), t => 500 + 700 * Math.abs(Math.sin(TAU * 6.5 * t)), 2.4), t => env([[0, 0], [0.02, 1], [0.7, 0.5], [1.05, 0]])(t) * (0.45 + 0.55 * Math.sin(TAU * 13 * t) ** 2)), 0, 1.1);
  add(o, layer(0.4, [thump(0.4, 130, 52, 0.03, 0.09, 2), 1], [amp(lp(noise(0.4, R), 1100), dec(0.03)), 1.1]), 0, 0.9);
  return fin(room(o, 0.12, 0.4), -14);
};
S.h10 = () => {
  const T = 1.05,
    R = rng(102),
    o = duo(T);
  add(o, amp(svf(noise(T, R), 'bp', t => 820 + 330 * Math.sin(TAU * 5 * t) - 300 * t, 2.6), t => env([[0, 0], [0.03, 1], [0.5, 0.6], [1, 0]])(t) * (0.6 + 0.4 * Math.sin(TAU * 27 * t))), 0, 1.2);
  add(o, amp(lp(noise(T, R, 'p'), 700), dec(0.12)), 0, 1.1);
  for (let i = 0; i < 4; i++) add(o, blob(R, R.a(110, 210), 0.04, 1.4), 0.03 + 0.11 * i, 0.7, R.r() * 0.6);
  return fin(room(o, 0.12, 0.4), -14);
};
// 11 Рой: крышка, шесть хлопков, злое жужжание
S.w11 = () => {
  const T = 0.9,
    R = rng(111),
    o = layer(T, [thump(T, 160, 70, 0.015, 0.05, 2), 0.9], [modes(T, [[530, 0.03, 0.5], [1080, 0.025, 0.4], [1890, 0.016, 0.3]], R), 0.8], [snap(T, R, 1900, 0.7, 0.005), 1]);
  for (let i = 0; i < 6; i++) add(o, amp(lp(osc('saw', T, t => (205 + 17 * i) * (1 + 0.35 * cl(t / 0.4)) * (1 + 0.03 * Math.sin(TAU * (17 + i) * t + i))), 1900), env([[0.03 + i * 0.05, 0], [0.09 + i * 0.05, 1], [0.8, 0, 2]])), 0, 0.17, (i % 2 ? 1 : -1) * (0.3 + 0.1 * i));
  add(o, air(T, R, t => 900 + 2600 * cl(t / 0.4), 1.2, bell(0.28, 0.2)), 0, 0.4);
  return fin(room(o, 0.14, 0.4), -14.5);
};
V('w11s_', 3, (R, i) => {
  const T = 0.5,
    m = [1, 1.09, 0.93][i];
  return fin(layer(T, [thump(T, 240 * m, 84, 0.012, 0.04, 2.2), 1], [snap(T, R, 1700 * m, 0.6, 0.008), 1.2], [air(T, R, t => (3400 - 2300 * cl(t / 0.3)) * m, 1.1, dec(0.09, 0.006)), 0.8], [amp(lp(osc('saw', T, t => (330 - 210 * cl(t / 0.35)) * m), 2000), dec(0.1, 0.01)), 0.25]), -14.5);
});
S.fl11 = () => {
  const T = 1.7,
    R = rng(112),
    o = duo(T);
  add(o, lp(osc('saw', T, t => 236 * (1 + 0.035 * Math.sin(TAU * 21 * t))), 2400), 0, 0.5);
  add(o, lp(osc('sq', T, t => 159 * (1 + 0.03 * Math.sin(TAU * 17 * t)), { pw: 0.3 }), 1500), 0, 0.3);
  add(o, svf(noise(T, R), 'bp', 2100, 1), 0, 0.55);
  return loop(norm1(o, -17), 0.2);
};
V('h11_', 2, (R, i) => {
  const T = 0.7;
  return fin(room(layer(T, [thump(T, 260 - i * 30, 82, 0.014, 0.06, 2.6), 1.1], [snap(T, R, 2100, 0.4, 0.007), 1.8], [amp(lp(noise(T, R, 'p'), t => 500 + 3000 * Math.exp(-t / 0.04)), dec(0.07, 0.002)), 1], [crackle(T, R, t => 700 * Math.exp(-t * 7), 0.0009), 0.5, 0.02]), 0.18, 0.5), -12.5);
});
// 12 Комета: бензин вспыхнул, форсаж
S.w12 = () => {
  const T = 2,
    R = rng(121),
    e = env([[0, 0], [0.03, 1], [0.35, 0.75], [1.9, 0, 1.8]]),
    o = layer(T, [thump(T, 125, 33, 0.06, 0.32, 2.6, 0.02), 1.2], [snap(T, R, 1000, 0.4, 0.014), 1.7]);
  for (const p of [-1, 1]) add(o, amp(lp(flame(T, R, { top: 7000, fl: 31, cr: 40 }), t => 420 + 5200 * bell(0.13, 0.22)(t) + 900 * Math.exp(-t)), e), p > 0 ? 0.008 : 0, 1.5, p * 0.6);
  add(o, amp(svf(noise(T, R), 'bp', t => 330 + 520 * cl(t / 0.3), 9), e), 0, 1.3);
  return fin(room(sat(o, 1.2), 0.14, 0.8), -10.5, 0.94);
};
S.l12 = () => {
  const T = 3,
    R = rng(122),
    o = duo(T);
  for (const p of [-1, 1]) add(o, flame(T, R, { top: 2100, fl: 28, cr: 34 }), 0, 1.3, p * 0.6);
  add(o, svf(noise(T, R), 'bp', t => 640 + 60 * Math.sin(TAU * 1.33 * t), 8), 0, 0.7);
  add(o, lp(noise(T, R, 'b'), 130), 0, 0.9);
  return loop(norm1(o, -13.5), 0.5);
};
S.h12 = () => {
  const T = 1.8,
    R = rng(123),
    y = pad(S.h1(), T);
  for (const p of [-1, 1]) add(y, amp(flame(T, R, { top: 3800, fl: 24, cr: 60 }), env([[0, 0], [0.05, 1], [0.4, 0.5], [1.7, 0, 2]])), 0.02, 0.6, p * 0.7);
  return fin(y, -10, 0.94);
};
// 13 Луч: набирает силу и держит плотный гул
S.w13 = () => {
  const T = 0.75,
    R = rng(131),
    o = layer(T, [thump(T, 210, 60, 0.025, 0.09, 2.4), 1], [snap(T, R, 2600, 0.5, 0.005), 1.3]);
  add(o, amp(ladder(supersaw(T, t => 110 * (1 + 2.2 * Math.exp(-t / 0.05)), 5, 0.012, R), t => 700 + 5200 * Math.exp(-t / 0.12), 0.45, 2.4), env([[0, 0], [0.015, 1], [0.2, 0.6], [0.7, 0, 1.5]])), 0, 0.8);
  add(o, air(T, R, t => 1200 + 3200 * cl(t / 0.1), 1.6, dec(0.14, 0.01)), 0, 0.5);
  return fin(room(o, 0.16, 0.5), -12.5);
};
S.l13 = () => {
  const T = 1.9,
    R = rng(132),
    o = duo(T),
    fm = amp(osc('sin', T, 220), t => 2.1 + 0.8 * Math.sin(TAU * 6 * t));
  add(o, lp(osc('saw', T, 110, { fm }), 3600), 0, 0.6, -0.25);
  add(o, lp(osc('saw', T, 110.7, { fm }), 3600), 0, 0.6, 0.25);
  add(o, osc('sin', T, 55), 0, 0.7);
  add(o, amp(bp(noise(T, R), 4200, 0.8), t => 0.35 + 0.65 * Math.max(0, Math.sin(TAU * 110 * t))), 0, 0.45);
  add(o, amp(svf(noise(T, R), 'bp', 1500, 5), t => 0.7 + 0.3 * Math.sin(TAU * 12 * t)), 0, 0.5);
  return loop(norm1(sat(o, 1.6), -13.5), 0.25);
};
S.h13 = () => {
  const T = 0.55,
    R = rng(133);
  return fin(room(layer(T, [amp(bp(noise(T, R), t => 3300 - 1500 * cl(t / 0.3), 0.7), t => dec(0.09, 0.002)(t) * (0.6 + 0.4 * Math.sin(TAU * 60 * t))), 1.2], [amp(crackle(T, R, 260, 0.001), dec(0.14)), 0.8], [thump(T, 170, 80, 0.015, 0.05, 2), 0.8], [amp(lp(osc('saw', T, 110), 900), dec(0.08)), 0.35]), 0.12, 0.35), -15);
};
// 14 Заслон: пневмопушка бросает сеть, тросы свистят, сеть раскрылась и загудела
S.w14 = () => {
  const T = 0.75,
    R = rng(141),
    o = layer(T, [thump(T, 175, 56, 0.022, 0.09, 2.4), 1.1], [amp(lp(noise(T, R), t => 500 + 5000 * Math.exp(-t / 0.03)), dec(0.05, 0.001)), 1.3]);
  for (let i = 0; i < 4; i++) add(o, air(0.3, R, t => 700 + 3000 * Math.sin(Math.PI * cl(t / 0.2)), 3.2, bell(0.1, 0.055)), 0.04 + i * 0.062, 0.62 - i * 0.08, i % 2 ? 0.7 : -0.7);
  add(o, modes(T, [[196, 0.05, 0.5], [447, 0.04, 0.4], [905, 0.025, 0.3]], R), 0, 0.5);
  return fin(room(o, 0.14, 0.4), -13);
};
S.o14 = () => {
  const T = 1.1,
    R = rng(142),
    o = duo(T);
  // четыре троса натянулись один за другим
  [[92, -0.7, 0], [123, 0.7, 0.022], [147, -0.3, 0.041], [185, 0.35, 0.063]].forEach(([f, p, t]) => add(o, layer(0.8, [modes(0.8, [[f, 0.16, 0.6], [f * 2.03, 0.12, 0.42], [f * 3.1, 0.08, 0.32], [f * 4.24, 0.05, 0.24], [f * 6.9, 0.03, 0.16]], R, { drop: 0.25 }), 1], [snap(0.8, R, 1400 + f * 6, 0.7, 0.006), 0.9]), t, 0.6, p));
  add(o, amp(arc(T, R, { f: 100, keep: t => 0.95 - 0.7 * t }), env([[0.05, 0], [0.09, 1], [0.9, 0, 2]])), 0, 1, -0.4);
  add(o, amp(arc(T, R, { f: 100, keep: t => 0.95 - 0.7 * t, br: 2900 }), env([[0.06, 0], [0.11, 1], [0.95, 0, 2]])), 0, 1, 0.4);
  add(o, thump(T, 120, 48, 0.03, 0.12, 2), 0.02, 0.8);
  return fin(room(o, 0.16, 0.5), -13);
};
S.l14 = () => {
  const T = 2.4,
    R = rng(143),
    o = duo(T);
  add(o, lp(osc('saw', T, 100), 520), 0, 0.5);
  add(o, osc('sin', T, 50), 0, 0.4);
  add(o, arc(T, R, { f: 100, keep: 0.4, br: 3400 }), 0, 1, -0.4);
  add(o, arc(T, R, { f: 100, keep: 0.35, br: 2600 }), 0, 1, 0.4);
  return loop(norm1(o, -18), 0.3);
};
S.h14 = () => {
  const T = 1.2,
    R = rng(144),
    o = layer(T, [thump(T, 150, 48, 0.03, 0.14, 2.2), 1.1], [snap(T, R, 1700, 0.5, 0.008), 1.4]);
  for (let i = 0; i < 5; i++) add(o, layer(0.4, [modes(0.4, [[R.a(150, 260), 0.07, 0.6], [R.a(420, 700), 0.05, 0.5], [R.a(1100, 1700), 0.03, 0.35]], R, { drop: 0.4 }), 1], [snap(0.4, R, R.a(1800, 3200), 0.8, 0.004), 1]), 0.02 + i * R.a(0.04, 0.07), 0.55, R.r() * 0.7);
  add(o, amp(arc(T, R, { f: 96, keep: t => 0.95 - 0.8 * t }), dec(0.32, 0.002)), 0, 1.2);
  return fin(room(o, 0.14, 0.4), -12);
};
// 15 Дракон: горло это грубая пила со срывами и гласная, поверх огонь из пасти и звон чешуи
const growl = (T, R, f, k, o = {}) => {
  const jit = lp(noise(T, R), 34),
    jk = 1 / peak(jit),
    y = duo(T);
  for (const p of [-1, 1]) {
    const src = osc('saw', T, t => f(t) * (1 + 0.04 * jit[Math.min(jit.length - 1, (t * SR) | 0)] * jk) * (1 + 0.006 * p)),
      sub = osc('sq', T, t => f(t) * 0.5, { pw: 0.3 }),
      n = noise(T, R, 'p');
    // связки срываются: каждый второй толчок слабее, громкость рвётся 25–38 раз в секунду
    for (let i = 0; i < src.length; i++) src[i] = (src[i] * 0.8 + sub[i] * 0.6 + n[i] * 0.55) * (0.62 + 0.38 * Math.sin(TAU * (o.rate ?? 31) * (i / SR) + 2.2 * jit[i] * jk + p));
    add(y, vowel(sat(src, 2.2), o.a ?? 'o', o.b ?? 'a', k, 4.5), 0, 1.5, p * 0.45);
    add(y, lp(src, 260), 0, 0.7, p * 0.2);
  }
  return sat(y, o.dr ?? 1.8);
};
S.w15 = () => {
  const T = 2.1,
    R = rng(151),
    e = env([[0, 0], [0.05, 0.8], [0.32, 1], [0.95, 0.75], [1.9, 0, 1.6]]),
    f = env([[0, 58], [0.3, 152, 1], [0.75, 118], [1.9, 47, 1]]),
    o = duo(T);
  add(o, amp(growl(T, R, f, t => bell(0.42, 0.42)(t)), e), 0, 1.1);
  for (const p of [-1, 1]) add(o, amp(lp(flame(T, R, { top: 6500, fl: 30, cr: 46 }), t => 500 + 4200 * bell(0.45, 0.4)(t)), env([[0.08, 0], [0.4, 1], [1, 0.7], [2, 0, 2]])), p > 0 ? 0.01 : 0, 0.5, p * 0.7);
  add(o, thump(T, 105, 33, 0.07, 0.34, 2.4, 0.03), 0, 1.1);
  add(o, snap(T, R, 900, 0.5, 0.012), 0, 1.2);
  add(o, glass(1.3, R, 26, 900, 3200, { d: 0.12, k: 0.8, p: 1.3 }), 0.12, 0.4);
  return fin(room(o, 0.24, 1.3), -11, 0.94);
};
S.fl15 = () => {
  const T = 3,
    R = rng(152),
    o = duo(T),
    w = t => 0.5 + 0.5 * Math.sin(TAU * 1.85 * t) ** 3; // взмахи
  add(o, amp(growl(T, R, t => 58 + 5 * Math.sin(TAU * 1.85 * t), t => 0.35 + 0.3 * Math.sin(TAU * 0.37 * t), { rate: 23, dr: 1.4 }), t => 0.5 + 0.35 * w(t + 0.12)), 0, 0.7);
  for (const p of [-1, 1]) {
    add(o, amp(svf(noise(T, R, 'p'), 'bp', t => 260 + 620 * w(t), 0.9), t => 0.3 + 1.2 * w(t)), 0, 1.4, p * 0.6);
    add(o, flame(T, R, { top: 1500, fl: 24, cr: 22 }), 0, 0.5, p * 0.7);
  }
  return loop(norm1(o, -14), 0.5);
};
S.h15 = () => {
  const T = 1.9,
    R = rng(153),
    o = pad(S.h1(), T);
  add(o, amp(growl(0.9, R, t => 150 - 80 * cl(t / 0.5), t => 1 - cl(t / 0.4), { rate: 38 }), env([[0, 0], [0.012, 1], [0.8, 0, 1.6]])), 0, 0.42);
  for (const p of [-1, 1]) add(o, amp(flame(T, R, { top: 4600, fl: 26, cr: 60 }), env([[0, 0], [0.04, 1], [0.4, 0.5], [1.8, 0, 2]])), 0.02, 0.5, p * 0.7);
  add(o, glass(1.1, R, 22, 1000, 3600, { d: 0.09, k: 1.6 }), 0.02, 0.4);
  return fin(o, -9.8, 0.94);
};

// ---- подбор и заряд: у всех один «посадочный» щелчок, а поверх короткая подпись способности
const seat = R => layer(0.16, [thump(0.16, 210, 92, 0.012, 0.03, 1.8), 0.9], [modes(0.16, [[698, 0.03, 0.5], [1926, 0.018, 0.3]], R), 0.7], [snap(0.16, R, 1900, 0.8, 0.003), 0.7]);
S.seat = null;
const SIG = [
  (T, R) => {
    const o = duo(T);
    for (let i = 0; i < 3; i++) add(o, layer(0.09, [thump(0.09, 330 + i * 40, 120, 0.012, 0.022, 2), 0.8], [snap(0.09, R, 2100, 0.8, 0.005), 1]), i * 0.05, 0.8, (i - 1) * 0.5);
    return o;
  },
  (T, R) => amp(ladder(supersaw(T, t => 62 + 26 * cl(t / 0.2), 7, 0.02, R), t => 300 + 1500 * cl(t / 0.2), 0.4, 2.4), t => 0.8 + 0.2 * Math.sin(TAU * 15 * t)),
  (T, R) => layer(T, [arc(T, R, { f: 125, keep: 0.85 }), 1.1, 0, -0.4], [arc(T, R, { f: 105, keep: 0.8, br: 3000 }), 1, 0, 0.4], [lp(osc('saw', T, 150), 700), 0.3]),
  null,
  (T, R) => layer(T, [modes(T, [[310, 0.09, 0.6], [655, 0.07, 0.5], [1130, 0.045, 0.35]], R), 1], [pluck(C4, 0.04, { b: 2, lp: 2000 }), 0.5, 0.1], [pluck(C4, 0.04, { b: 2, lp: 2000 }), 0.4, 0.18]),
  (T, R) => {
    const n = noise(T, R),
      o = duo(T);
    [[330, 0.6], [495, 0.5], [660, 0.4], [990, 0.24]].forEach(([f, g], i) => add(o, amp(svf(n, 'bp', f, 30), 5), 0, g, i % 2 ? 0.5 : -0.5));
    return o;
  },
  (T, R) => layer(T, [comb(lp(noise(T, R, 'p'), 1700), t => 90 + 260 * Math.exp(-t / 0.1), 0.6, 0.3), 1.2], [osc('sin', T, t => 58 + 30 * Math.exp(-t / 0.08)), 0.8]),
  (T, R) => layer(T, [arc(T, R, { f: 62, keep: t => 0.2 + 2.6 * t }), 1.2], [lp(noise(T, R, 'b'), 240), 1.1]),
  (T, R) => amp(svf([noise(T, R, 'p'), noise(T, R, 'p')], 'bp', t => 1500 * Math.pow(0.28, t / T), 2.4), t => 1.6 * (0.5 + 0.5 * Math.sin(TAU * (8 * t + 22 * t * t)))),
  (T, R) => phaser(toDuo(vowel(noise(T, R, 'p'), 'u', 'i', t => t / T, 10)), t => 400 + 2400 * (t / T), 6, 0.6),
  (T, R) => {
    const o = duo(T);
    for (let i = 0; i < 4; i++) add(o, blob(R, R.a(120, 250), 0.035, 1.5), i * 0.055, 1, R.r() * 0.6);
    return o;
  },
  (T, R) => {
    const o = duo(T);
    for (let i = 0; i < 4; i++) add(o, lp(osc('saw', T, t => (200 + 23 * i) * (1 + 0.04 * Math.sin(TAU * (19 + i) * t + i))), 1800), 0, 0.3, (i - 1.5) * 0.5);
    return o;
  },
  (T, R) => layer(T, [flame(T, R, { top: 3000, fl: 30, cr: 70 }), 1.2, 0, -0.4], [flame(T, R, { top: 3000, fl: 30, cr: 70 }), 1.2, 0, 0.4]),
  (T, R) => lp(osc('saw', T, t => 110 * (1 + 0.5 * (t / T)), { fm: amp(osc('sin', T, 220), 2.4) }), t => 800 + 3000 * (t / T)),
  (T, R) => layer(T, [modes(T, [[123, 0.12, 0.6], [251, 0.09, 0.5], [384, 0.06, 0.4], [860, 0.03, 0.25]], R, { drop: 0.3 }), 1.1], [arc(T, R, { f: 100, keep: 0.6 }), 0.7, 0.03]),
  (T, R) => growl(T, R, t => 74 + 40 * cl(t / 0.16), t => cl(t / 0.2), { rate: 34 }),
];
delete S.seat;
SIG.forEach((f, k) => {
  if (!f) return;
  S['pk' + k] = () => {
    const T = 0.42,
      R = rng(300 + k),
      o = duo(T),
      x = pad(toDuo(f(T, R)), T);
    add(o, amp(x, env([[0, 0], [0.012, 1], [0.13, 0.7], [0.4, 0, 2]])), 0.012, 1 / peak(x));
    add(o, seat(R), 0, 0.75);
    return fin(room(o, 0.14, 0.3), -15);
  };
  // заряд: тот же голос нарастает и защёлкивается
  S['ar' + k] = () => {
    const T = 0.3,
      R = rng(400 + k),
      o = duo(T),
      x = pad(toDuo(f(T, R)), T);
    add(o, lp(amp(x, env([[0, 0], [0.2, 1, -1.6], [0.23, 0.2], [0.29, 0]])), t => 600 + 4200 * cl(t / 0.2)), 0, 1 / peak(x));
    add(o, seat(R), 0.205, 0.45);
    return fin(o, -19);
  };
});

// ---- пролёт мимо: петля полёта проносится по настоящей дуге, тон падает сам; слева направо, игра переворачивает, если надо
const pass = (src, v, off, T, tp, lu) => {
  const x = toMono(src),
    L = mono(T + 2),
    o = duo(T),
    D = t => Math.hypot(v * (t - tp), off);
  for (let i = 0; i < L.length; i++) L[i] = x[i % x.length];
  const y = vari(L, t => 1 / (1 + (v * v * (t - tp)) / D(t) / 343), T);
  for (let i = 0; i < y.length; i++) {
    const t = i / SR,
      g = off / D(t),
      p = cl((v * (t - tp)) / 14, -1, 1) * 0.75;
    o[0][i] = y[i] * g * Math.cos(((p + 1) * Math.PI) / 4) * 1.4;
    o[1][i] = y[i] * g * Math.sin(((p + 1) * Math.PI) / 4) * 1.4;
  }
  add(o, amp(svf(noise(T, rng(9), 'p'), 'bp', t => 500 + 1900 * bell(tp, 0.1)(t), 0.9), bell(tp, 0.075)), 0, 0.55 * peak(y));
  fade(o, 0.03, 0.15);
  return fin(o, lu);
};
S.by0 = () => pass(S.fl0(), 95, 4.5, 0.6, 0.17, -14);
S.by1 = () => pass(S.fl1(), 62, 5, 0.95, 0.27, -11.5);
S.by2 = () => pass(S.fl2(), 78, 4.5, 0.75, 0.2, -13);
S.by11 = () => pass(S.fl11(), 85, 4, 0.65, 0.18, -14.5);
S.by15 = () => pass(S.fl15(), 50, 6, 1.3, 0.4, -11);
