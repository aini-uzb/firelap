// Взрывы, сбивания, возвращение, дождь, лужи, стекло, гром, тревога
import { SR, len, mono, duo, cl, rng, env, dec, hold, bell, noise, crackle, osc, supersaw, modes, amp, add, peak, svf, lp, hp, bp, ladder, sat, grains, loop, eq, limit, TAU } from './dsp.mjs';
import { thump, snap, air, flame, debris, glass, shardOf, room, street, norm1, fin, pluck, layer, nt, boomL } from './words.mjs';
export const S = {};
const V = (n, k, f) => {
  for (let i = 0; i < k; i++) S[n + '_' + i] = () => f(rng(n.length * 977 + n.charCodeAt(0) * 31 + n.charCodeAt(1) + i * 101), i);
};
const [F2, F3, C4, F4, C5, F5, Ab5] = ['F2', 'F3', 'C4', 'F4', 'C5', 'F5', 'Ab5'].map(nt);

V('boom', 2, (R, i) => {
  const T = 3.3,
    o = boomL(T, R, { f0: 150 - i * 14, f1: 32 + i * 3, d: 0.36, top: 6500, fire: 0.8, deb: 30, crack: 1.25, metal: 0.9 });
  add(o, glass(1.8, R, 60, 1300, 5600), 0.12, 0.4);
  return fin(street(o, 0.4), -8.8, 0.95);
});
// бак: глухой хлопок паров, огонь раскатывается
S.tank = () => {
  const T = 2.6,
    R = rng(701),
    o = duo(T);
  add(o, thump(T, 88, 27, 0.11, 0.46, 2.4, 0.05), 0, 1.3);
  for (const p of [-1, 1]) add(o, amp(lp(flame(T, R, { top: 7000, fl: 22, cr: 55 }), t => 260 + 3600 * bell(0.14, 0.26)(t)), env([[0, 0], [0.07, 1, 1], [0.5, 0.6], [2.5, 0, 2.2]])), p > 0 ? 0.013 : 0, 2.1, p * 0.8);
  add(o, amp(lp([noise(T, R, 'b'), noise(T, R, 'b')], 210), env([[0, 0], [0.05, 1], [2.4, 0, 2.6]])), 0, 1.2);
  add(o, snap(T, R, 620, 0.4, 0.03, 0.004), 0, 1.4);
  add(o, debris(T, R, { n: 12, t0: 0.35, k: 0.8 }), 0, 0.4);
  return fin(street(o, 0.4), -11.5, 0.94);
};
// раскат: низкий шум с неровными горбами
const rollN = (T, R, f, d, jag, o = duo(T), a = 0.03) => {
  const roll = lp(noise(T, R), jag),
    k = 1 / peak(roll);
  for (const p of [-1, 1]) {
    const b = lp(noise(T, R, 'b'), f);
    for (let i = 0; i < b.length; i++) b[i] *= Math.min(1, i / SR / a) ** 1.5 * Math.exp(-i / SR / d) * (0.3 + 1.1 * Math.abs(roll[i] * k));
    add(o, b, p > 0 ? 0.02 : 0, 1.6, p * 0.8);
  }
  return o;
};
S.far = () => {
  const R = rng(702),
    o = rollN(2.6, R, 330, 0.7, 6);
  add(o, thump(2.6, 70, 32, 0.08, 0.36, 1.8, 0.03), 0, 1);
  return fin(street(o, 0.6), -14, 0.9);
};
V('thunder', 2, (R, i) => {
  const T = 6.5,
    o = rollN(T, R, t => 480 - 50 * t, 1.7, 3.2 + i, duo(T), 0.55);
  rollN(T, R, 130, 2.2, 2.1, o, 0.9);
  add(o, thump(2, 66, 36, 0.2, 0.5, 1.6, 0.1), 0.5 + 0.3 * i, 0.6);
  add(o, thump(2, 58, 34, 0.2, 0.5, 1.6, 0.1), 1.5 + 0.25 * i, 0.4);
  return fin(room(o, 0.35, 2.4, { bright: 900, low: 60 }), -20, 0.7, 0.0007);
});
// свою машину разбили: удар, и всё проваливается вниз. Мир в это время глушит сама игра
S.dead = () => {
  const T = 2.7,
    R = rng(703),
    o = layer(T, [thump(T, 150, 25, 0.13, 0.6, 2.6, 0.05), 1.3], [snap(T, R, 800, 0.4, 0.016), 1.8]);
  add(o, amp(ladder(supersaw(T, t => 33 + 54 * Math.exp(-t / 0.5), 9, 0.024, R), t => 110 + 1700 * Math.exp(-t / 0.35), 0.4, 2.8), env([[0, 0], [0.02, 1], [0.6, 0.6], [2.5, 0, 1.8]])), 0, 1.1);
  add(o, amp(lp([noise(T, R, 'b'), noise(T, R, 'b')], t => 130 + 900 * Math.exp(-t / 0.3)), dec(0.7, 0.01)), 0, 1.1);
  add(o, modes(T, [[87, 0.5, 0.5], [131, 0.44, 0.4], [208, 0.34, 0.3], [415, 0.2, 0.15]], R), 0, 0.5);
  return fin(room(o, 0.3, 1.6, { bright: 2400 }), -10.5, 0.94);
};
// возвращение: свет собирает машину, осколки слетаются, толчок
S.spawn = () => {
  const T = 1.9,
    R = rng(704),
    o = duo(T),
    h = 0.62,
    src = modes(1.2, [[F4, 0.5, 0.5], [C5, 0.45, 0.4], [F5, 0.36, 0.3], [Ab5, 0.3, 0.2]], R);
  add(o, amp(grains(src, h + 0.1, R, { size: 0.05, dens: 90, rate: t => 0.5 + 0.55 * (t / h), pos: () => 0.05 + 0.2 * R.u() }), env([[0, 0], [h, 1, -1.5], [h + 0.02, 0]])), 0, 0.55);
  add(o, amp(svf([noise(h + 0.05, R, 'p'), noise(h + 0.05, R, 'p')], 'bp', t => 300 + 2700 * (t / h) ** 2, 1.4), t => (t < h ? (t / h) ** 2.2 : 0)), 0, 1.3);
  for (let i = 0; i < 9; i++) add(o, shardOf(R, [F4, C5, F5, Ab5][i % 4], 0.05), 0.12 + 0.055 * i, 0.06 + 0.025 * i, i % 2 ? 0.6 : -0.6);
  add(o, layer(T, [thump(T, 140, 44, 0.035, 0.2, 2.2), 1.15], [snap(T, R, 1200, 0.5, 0.01), 1.2]), h, 1);
  add(o, amp(ladder(supersaw(1.2, F2, 7, 0.012, R), t => 220 + 1800 * Math.exp(-t / 0.2), 0.3, 1.8), dec(0.3, 0.006)), h, 0.7);
  [F4, C5].forEach((f, i) => add(o, pluck(f, 0.22, { b: 1, lp: 3000 }), h, 0.3, i ? 0.4 : -0.4));
  return fin(room(o, 0.25, 1), -12.5);
};
// сбил соперника: тяжёлая печать и звон
S.kill = () => {
  const T = 1.1,
    R = rng(705),
    o = layer(T, [thump(T, 165, 43, 0.03, 0.17, 2.6), 1.2], [snap(T, R, 1500, 0.5, 0.008), 1.5], [shardOf(R, F4, 0.22, T), 0.4], [shardOf(R, C5, 0.18, T), 0.3, 0.012]);
  add(o, amp(ladder(supersaw(T, F2 * 0.5, 7, 0.014, R), t => 260 + 2300 * Math.exp(-t / 0.1), 0.35, 2.2), dec(0.24, 0.004)), 0, 0.8);
  add(o, glass(0.5, R, 14, 1400, 3800), 0.05, 0.4);
  return fin(room(o, 0.22, 0.8), -11.5);
};

// плотный слой музыки входит: обратная тарелка 0.6 с, потом удар с тарелкой точно в такт
S.m_in = () => {
  const T = 2.4,
    R = rng(706),
    o = duo(T),
    h = 0.6;
  add(o, amp([noise(h, R), noise(h, R)].map(n => bp(n, t => 1200 + 4200 * (t / h) ** 2, 0.7)), t => (t / h) ** 3), 0, 0.8);
  add(o, thump(1.6, 105, 40, 0.05, 0.3, 2.2), h, 1.1);
  add(o, amp([noise(1.8, R), noise(1.8, R)].map(n => bp(n, t => 3200 + 3600 * Math.exp(-t / 0.5), 0.5)), dec(0.34, 0.002)), h, 0.8);
  return fin(room(o, 0.2, 1), -14);
};

// ---------- дождь и вода
S.rain = () => {
  const T = 5,
    R = rng(730),
    o = duo(T);
  for (const p of [-1, 1]) {
    const n = noise(T, R, 'p'),
      g = lp(noise(T, R), 1.2),
      k = 1 / peak(g);
    const x = add(add(hp(lp(n, 7200), 1100), lp(n, 380), 0, 0.3), hp(lp(crackle(T, R, 620, 0.0011), 5200), 700), 0, 1.5);
    for (let i = 0; i < x.length; i++) x[i] *= 0.85 + 0.2 * g[i] * k; // порывы
    add(o, x, 0, 1, p * 0.85);
  }
  // отдельные крупные капли рядом
  for (let i = 0; i < 130; i++) add(o, modes(0.05, [[R.a(700, 2300), R.a(0.003, 0.009), 1]], R), R.u() * (T - 0.1), 0.1 * R.a(0.2, 1), R.r());
  return loop(limit(norm1(eq(o, 'hs', 5000, -4), -19), 0.36), 0.9);
};
// капли по крыше: тонкий лист отвечает глухим стуком
S.rainr = () => {
  const T = 4,
    R = rng(731),
    o = duo(T);
  for (let i = 0; i < 260; i++) {
    const f = R.a(210, 620),
      g = R.u() ** 2;
    add(o, layer(0.12, [modes(0.12, [[f, R.a(0.01, 0.026), 0.8], [f * 2.3, 0.009, 0.4], [f * 4.1, 0.005, 0.2]], R), 1], [snap(0.12, R, 2300, 0.7, 0.002), 0.5]), R.u() * (T - 0.15), 0.12 + 0.6 * g, R.r() * 0.9);
  }
  add(o, bp([noise(T, R, 'p'), noise(T, R, 'p')], 500, 0.6), 0, 0.12);
  return loop(norm1(o, -20), 0.5);
};
V('splash', 3, (R, i) => {
  const T = 0.95,
    o = duo(T);
  for (const p of [-1, 1]) {
    add(o, amp(lp(noise(T, R), t => 700 + 6200 * Math.exp(-t / 0.07)), dec(0.075, 0.006)), p > 0 ? 0.006 : 0, 1.1, p * 0.7);
    add(o, amp(hp(noise(T, R, 'p'), 1700), env([[0, 0], [0.05, 1], [0.8, 0, 3]])), 0, 0.55, p * 0.8);
  }
  add(o, thump(0.4, 135 - 12 * i, 52, 0.03, 0.08, 2), 0, 0.9);
  for (let k = 0; k < 26; k++) {
    const f = R.a(420, 1500);
    add(o, amp(osc('sin', 0.05, t => f * (1 + 9 * t)), dec(R.a(0.004, 0.011), 0.0015)), 0.05 + 0.6 * R.u() ** 1.6, 0.16 * R.u(), R.r() * 0.9);
  }
  return fin(room(o, 0.08, 0.3), -13);
});

// ---------- стекло
// трещина бежит: первый щелчок и дробь мелких, всё быстрее и тише
V('crack', 3, (R, i) => {
  const T = 0.42,
    o = layer(T, [snap(T, R, 3300, 0.5, 0.0018), 1.8], [shardOf(R, 1700 + 260 * i, 0.012, T), 0.9], [thump(T, 260, 140, 0.008, 0.02, 2), 0.7]);
  let t = 0.012;
  for (let k = 0; k < 17; k++) {
    add(o, layer(0.04, [snap(0.04, R, R.a(2300, 5200), 0.9, R.a(0.0008, 0.002)), 1.2], [shardOf(R, R.a(1800, 3600), 0.005, 0.04), 0.5]), t, R.a(0.25, 0.8) * Math.exp(-k * 0.09), R.r() * 0.6);
    t += R.a(0.004, 0.03);
  }
  return fin(room(o, 0.1, 0.25), -16);
});
// закалённое окно машины: хлопок и ливень мелкой крошки
V('glass1', 2, (R, i) => {
  const T = 1.25,
    o = layer(T, [thump(T, 240, 110, 0.012, 0.03, 2.4), 0.8], [snap(T, R, 2600, 0.4, 0.006), 2], [snap(T, R, 900, 0.7, 0.014), 1]);
  for (let k = 0; k < 240; k++) {
    const t = k < 90 ? 0.07 * R.u() : 0.05 + 0.95 * R.u() ** 1.8,
      f = 1700 * Math.pow(3.4, R.u());
    add(o, layer(0.05, [shardOf(R, f, R.a(0.003, 0.011), 0.05), 1], [snap(0.05, R, f * 1.3, 1, 0.0012), 0.7]), t, 0.5 * R.a(0.2, 1) * Math.exp(-t * 2.1), R.r() * 0.9);
  }
  return fin(room(o, 0.12, 0.35), -12);
});
// витрина: лист лопнул, пластины съезжают и бьются о плитку, долгий звон
V('glass2', 2, (R, i) => {
  const T = 3.6,
    o = layer(T, [snap(T, R, 3000, 0.4, 0.005), 2.2], [thump(T, 170, 70, 0.02, 0.08, 2.2), 1], [snap(T, R, 700, 0.6, 0.03), 1.1]);
  for (let k = 0; k < 9; k++) {
    // большая пластина: низкий звон, удар, разлетается на мелочь
    const t = k < 3 ? 0.03 + 0.09 * k : 0.25 + 0.95 * R.u(),
      f = R.a(520, 1250);
    add(o, layer(0.7, [shardOf(R, f, R.a(0.06, 0.16), 0.7), 0.8], [snap(0.7, R, 2100, 0.6, 0.005), 1.1], [thump(0.7, 210, 110, 0.01, 0.02, 1.6), 0.4]), t, R.a(0.45, 0.85) * Math.exp(-t * 0.8), R.r() * 0.8);
    add(o, glass(0.7, R, 24, 1500, 6000, { d: 0.03, k: 3 }), t, 0.5 * Math.exp(-t * 0.8));
  }
  add(o, glass(3.1, R, 260, 950, 6000, { d: 0.075, k: 0.75, p: 1.35 }), 0.05, 1.1);
  return fin(room(o, 0.16, 0.7), -15);
});
// хруст под шиной
V('shard', 3, (R, i) => {
  const T = 0.24,
    o = duo(T);
  for (let k = 0; k < 30; k++) add(o, layer(0.03, [snap(0.03, R, R.a(1300, 4300), 1, R.a(0.0008, 0.0025)), 1], [shardOf(R, R.a(1500, 3800), 0.004, 0.03), 0.45]), 0.19 * R.u() ** 1.3, R.a(0.2, 0.9), R.r() * 0.7);
  add(o, amp(bp(noise(T, R), 620, 0.9), bell(0.06, 0.05)), 0, 0.7);
  return fin(o, -18);
});

// ---------- в тебя летит: удар тревоги и нарастающий слой под ним
S.warn = () => {
  const T = 0.16,
    R = rng(720),
    o = duo(T);
  for (const [f, g] of [[C4, 0.7], [C4 * 1.4983, 0.5], [C5, 0.25]]) add(o, osc('sq', T, f, { pw: 0.42 }), 0, g * 0.5);
  const y = amp(ladder(o, t => 700 + 3600 * Math.exp(-t / 0.03), 0.25, 1.8), dec(0.034, 0.002));
  add(y, thump(T, 190, 98, 0.01, 0.03, 1.8), 0, 0.8);
  add(y, snap(T, R, 1700, 0.8, 0.003), 0, 0.5);
  return fin(y, -15);
};
S.l_warn = () => {
  const T = 2.4,
    R = rng(721),
    o = duo(T);
  add(o, amp(ladder(supersaw(T, 98, 7, 0.03, R), 900, 0.35, 2), t => 0.6 + 0.4 * Math.sin(TAU * 12.5 * t)), 0, 0.8);
  add(o, amp(svf([noise(T, R, 'p'), noise(T, R, 'p')], 'bp', 1200, 1.4), t => 0.6 + 0.4 * Math.sin(TAU * 12.5 * t)), 0, 0.8);
  return loop(norm1(o, -16), 0.32);
};
