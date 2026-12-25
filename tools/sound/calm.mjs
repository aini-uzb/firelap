// Меню (92 удара, ночная поездка), мастерская (108, неторопливый грув с электропианино), итоги (100, светло). По 8 тактов, один слой
import { Sec, D, I, FX, lead, lev, master, add, hp, lp, bp, sat, chorus, cl, toDuo, TAU, crush } from './synth.mjs';
const B = 8,
  Fm9 = [29, [51, 55, 56, 60]],
  Dbm7 = [25, [53, 56, 60, 63]],
  Abm7 = [32, [51, 55, 56, 60]],
  Eb6 = [27, [55, 58, 60, 63]],
  Bbm9 = [34, [53, 56, 60, 61]],
  C7 = [24, [52, 55, 58, 61]],
  Cm7 = [24, [51, 55, 58, 60]],
  low = r => (r < 28 ? r + 12 : r);
// тема игры: та же мелодия, что во весь голос звучит в городской гонке
const THEME = [[0, 3, 65], [3, 3, 68], [6, 4, 72], [10, 2, 70], [12, 6, 68], [20, 6, 63], [26, 4, 65]],
  THEME2 = [[0, 3, 67], [3, 3, 70], [6, 4, 75], [10, 2, 73], [12, 8, 72], [22, 4, 70], [26, 6, 68]];
const sum = (S, L) => L.reduce((o, x) => add(o, x), S.bus());

export function menu(sec) {
  const S = new Sec(92, B, 3.2),
    P = { A: [Fm9, Fm9, Dbm7, Eb6], B: [Fm9, Abm7, Dbm7, C7], C: [Dbm7, Eb6, Fm9, Cm7], D: [Bbm9, Fm9, Dbm7, C7] }[sec],
    ch = b => P[(b >> 1) % 4],
    K = sec == 'D' ? ['x...............', 'x.........4.....'] : ['x.........x.....', 'x......5..x.....'],
    G = S.pump(['x...x...x...x...'], 0.55, 0.3),
    L = [];
  const dr = S.bus();
  S.pat(dr, K, () => D.kick({ k: 0.35, d: 0.11, f: 46 }), { g: 0.95 });
  if (sec != 'D') S.pat(dr, ['....x.......x...', '....x.......x..2'], () => D.snare({ d: 0.12, f: 172 }), { g: 0.62 });
  L.push(S.send(sat(dr, 1.2), { gate: 0.3, hall: 0.07, lv: -21.5 }));
  const h = S.bus();
  S.pat(h, ['7.4.6.4.7.4.6.43'], s => D.hat({ s: s % 4, d: 0.022, top: 6000 }), { g: 0.5, pan: 0.2, j: 0.004 });
  if (sec == 'B' || sec == 'C') S.pat(h, ['..5...5...5...5.'], () => D.hat({ op: 1, d: 0.09 }), { g: 0.5, pan: -0.25 });
  S.pat(h, ['.......3..4.....', '...4......3...4.'], s => D.wood(s % 2 ? 415 : 349), { g: 0.8, pan: -0.35, j: 0.004 });
  L.push(S.send(lp(h, 10500), { dly: 0.18, plate: 0.12, lv: -30 }));
  // пульс баса восьмыми, как разметка под колёсами
  const bs = S.bus(),
    sb = S.bus();
  for (let b = 0; b < B; b++) {
    const r = low(ch(b)[0]);
    add(sb, I.sub(r, S.bar * 0.98, 0.9), S.at(b));
    for (let s = 0; s < 16; s += 2) add(bs, I.roll(r + (s == 14 && b % 2 ? 12 : 0), S.st * 1.7, 0.55 + 0.3 * (s % 4 == 2), { lo: 210, hi: 620 + 420 * Math.sin((Math.PI * (b + s / 16)) / B), d: 0.12, res: 0.3 }), S.at(b, s));
  }
  L.push(S.send(toDuo(sb), { duck: G, lv: -23.5 }), S.send(hp(bs, 70), { duck: G, plate: 0.06, lv: -21 }));
  const pd = S.bus();
  for (let i = 0; i < 4; i++) add(pd, I.pad([...P[i][1], P[i][1][0] + 12], S.bar * 2, 0.9, { a: 0.6, f: t => 620 + 700 * Math.sin((Math.PI * t) / (S.bar * 2)) + (sec == 'C' ? 300 : 0) }), S.at(i * 2));
  L.push(S.send(chorus(pd, 0.6), { duck: G, hall: 0.42, w: 1.35, lv: -21.5 }));
  // редкие огни вдоль дороги
  const bl = S.bus();
  for (let b = 0; b < B; b++)
    for (const [s, i] of [[0, 3], [6, 1], [11, 2]].slice(0, sec == 'D' ? 1 : b % 2 ? 3 : 2)) add(bl, I.bell(ch(b)[1][i] + 12, 0, 0.6 + 0.2 * (s == 0), { d: 0.5 }), S.at(b, s), 1, s % 2 ? 0.5 : -0.4);
  L.push(S.send(bl, { dly: 0.5, dt: 3, fb: 0.52, hall: 0.4, lv: -27 }));
  if (sec == 'B' || sec == 'C') {
    const ar = S.bus();
    for (let b = 0; b < B; b++) for (let s = 0; s < 16; s++) add(ar, I.arp(ch(b)[1][[0, 1, 2, 3, 2, 1][(s + b * 4) % 6]] + (s % 8 == 5 ? 12 : 0), S.st, 0.35 + 0.35 * (s % 4 == 0), { hi: 900 + 1500 * Math.sin((Math.PI * (b + s / 16)) / B), d: 0.08 }), S.at(b, s), 1, s % 2 ? 0.55 : -0.55);
    L.push(S.send(ar, { duck: G, dly: 0.32, dt: 3, fb: 0.48, hall: 0.12, lv: -26 }));
  }
  if (sec == 'C') {
    const N = [];
    for (const [b0, M, tr] of [[0, THEME, 0], [2, THEME2, 0], [4, THEME, 0], [6, THEME2.map(q => [q[0], q[1], q[2] - 3 + (q[2] == 73 ? 0 : 0)]), 0]]) for (const [s, n, k] of M) N.push([S.at(b0, s), S.st * n * 0.95, k + tr, s ? 0.8 : 1]);
    // последний ход держим в аккорде до минор
    N.splice(-7, 7, ...[[0, 3, 63], [3, 3, 67], [6, 4, 70], [10, 2, 68], [12, 8, 67], [24, 8, 60]].map(([s, n, k]) => [S.at(6, s), S.st * n * 0.95, k, 0.9]));
    L.push(S.send(lead(S.T, N, { lo: 520, hi: 1500, glide: 0.045 }), { duck: G, dly: 0.36, dt: 3, fb: 0.45, hall: 0.3, lv: -22.5 }));
  }
  const f = S.bus();
  if (sec == 'B' || sec == 'C') add(f, FX.rise(S.bar, 9), S.at(7), 0.5);
  add(f, FX.fall(S.bar * 1.5), 0, 0.3);
  L.push(S.send(f, { hall: 0.25, lv: -32 }));
  return { a: master(sum(S, L), { lv: -16, eq: [['pk', 300, -1.5, 0.8], ['pk', 2400, 2, 0.5], ['hs', 10500, -2]] }) };
}
menu.secs = 'ABCD';

export function shop(sec) {
  const S = new Sec(108, B, 2.6),
    P = { A: [Dbm7, Cm7, Fm9, Eb6], B: [Bbm9, Eb6, Abm7, C7], C: [Dbm7, Eb6, Fm9, Abm7], D: [Fm9, Bbm9, Dbm7, C7] }[sec],
    ch = b => P[(b >> 1) % 4],
    sw = 0.17, // ленивая вторая шестнадцатая
    KK = ['x...x...x...x...', 'x...x...x...x..4'],
    G = S.pump(['x...x...x...x...'], 0.55, 0.2),
    L = [];
  const dr = S.bus();
  S.pat(dr, sec == 'D' ? ['x.........x.....'] : KK, () => D.kick({ k: 0.3, d: 0.08, f: 50 }), { sw });
  S.pat(dr, ['....7.......7...', '....7..2....7...'], (s, v) => (v > 0.5 ? D.clap({ d: 0.05 }) : D.rim()), { g: 0.5, sw });
  S.pat(dr, ['.......3.....4..', '..4......3......'], () => D.rim(), { g: 0.7, sw, pan: 0.3 });
  L.push(S.send(sat(dr, 1.2), { plate: 0.1, lv: -20.5 }));
  const h = S.bus();
  S.pat(h, ['..7...7...7...74'], () => D.hat({ op: 1, d: 0.05, top: 6200 }), { g: 0.5, sw, pan: -0.15 });
  S.pat(h, ['5352535253525354'], s => D.shk({ s: s % 3 }), { g: 0.5, sw, j: 0.005, pan: s => (s % 2 ? 0.45 : -0.45) });
  // инструмент на верстаке: ключ, головка, ящик
  S.pat(h, ['.....5......3...', '..........4..5..', '.....5..3.......', '...3......4..6..'], (s, v, b) => D.wood([392, 523, 466, 622][(s + b) % 4]), { g: 1.1, sw, j: 0.004, pan: s => (s % 3) / 2 - 0.4 });
  L.push(S.send(lp(h, 11000), { dly: 0.14, plate: 0.1, lv: -28.5 }));
  // круглый бас, который ходит
  const bs = S.bus(),
    BP = [[[0, 3, 0], [3, 2, 0], [6, 2, 12], [10, 3, 7], [14, 2, 10]], [[0, 3, 0], [4, 2, 0], [7, 2, 7], [10, 2, 12], [13, 2, 0]]];
  for (let b = 0; b < B; b++)
    for (const [s, n, k] of BP[b % 2]) {
      const m = low(ch(b)[0]) + k;
      add(bs, I.sub(m, S.st * n * 0.9, s ? 0.75 : 0.95), S.at(b, s) + (s % 2 ? sw * S.st : 0));
      add(bs, I.fm(m + 12, 0, 0.35, { d: 0.09, m: 1, b: 1.6, lp: 1500 }), S.at(b, s) + (s % 2 ? sw * S.st : 0), 0.5);
    }
  L.push(S.send(toDuo(sat(bs, 1.5)), { duck: G, lv: -20.5 }));
  // электропианино
  const rh = S.bus(),
    RP = { A: ['x..x......x.....', '..x...x.........'], B: ['x.....x...x.....', '..x......x......'], C: ['x..x..x.........', 'x.....x...x..x..'], D: ['x...............', '......x...x.....'] }[sec];
  for (let b = 0; b < B; b++)
    for (let s = 0; s < 16; s++) if (RP[b % 2][s] == 'x') ch(b)[1].forEach((m, i) => add(rh, I.rhodes(m, S.st * (RP[b % 2][s + 3] == 'x' ? 2.6 : 5), 0.55 + 0.2 * (s == 0) - 0.04 * i), S.at(b, s) + i * 0.007 + (s % 2 ? sw * S.st : 0), 0.6, (i - 1.5) * 0.35));
  L.push(S.send(chorus(rh, 0.45), { duck: G, dly: 0.16, dt: 3, plate: 0.2, lv: -20 }));
  const pd = S.bus();
  for (let i = 0; i < 4; i++) add(pd, I.pad(P[i][1], S.bar * 2, 0.7, { a: 0.5, f: 720 }), S.at(i * 2));
  L.push(S.send(pd, { duck: G, hall: 0.35, w: 1.3, lv: -27 }));
  if (sec == 'C') {
    // тема игры по-домашнему, на пластинках
    const m = S.bus();
    for (const [b0, M] of [[0, THEME], [2, THEME2], [4, THEME]]) for (const [s, , k] of M) add(m, I.kal(k, 0, 0.7 - 0.02 * s, { d: 0.3 }), S.at(b0, s) + (s % 2 ? sw * S.st : 0), 1, 0.25);
    L.push(S.send(m, { dly: 0.35, dt: 3, fb: 0.4, plate: 0.2, lv: -24 }));
  }
  if (sec == 'B') {
    const g = S.bus();
    for (let b = 0; b < B; b++) for (const s of [3, 7, 10, 14]) add(g, I.arp(ch(b)[1][(s + b) % 4] + 12, S.st, 0.5, { hi: 1300, d: 0.05 }), S.at(b, s) + (s % 2 ? sw * S.st : 0), 1, s % 4 == 3 ? -0.5 : 0.5);
    L.push(S.send(g, { duck: G, dly: 0.3, dt: 3, plate: 0.15, lv: -26 }));
  }
  return { a: master(sum(S, L), { lv: -16, eq: [['pk', 260, -2, 0.8], ['pk', 2600, 5, 0.4], ['hs', 10500, -2]] }) };
}
shop.secs = 'ABCD';

export function end(sec) {
  const S = new Sec(100, B, 3),
    P = { A: [Abm7, Eb6, Fm9, Dbm7], B: [Dbm7, Eb6, Abm7, Fm9] }[sec],
    ch = b => P[(b >> 1) % 4],
    G = S.pump(['x...x...x...x...'], 0.5, 0.26),
    L = [],
    dr = S.bus();
  S.pat(dr, ['x.....x...x.....', 'x.....x...x..4..'], () => D.kick({ k: 0.35, d: 0.09 }));
  S.pat(dr, ['....x.......x...'], () => D.snare({ d: 0.09, f: 180 }), { g: 0.55 });
  S.pat(dr, ['....x.......x...'], () => D.clap({}), { g: 0.35 });
  L.push(S.send(sat(dr, 1.2), { gate: 0.15, plate: 0.08, lv: -21 }));
  const h = S.bus();
  S.pat(h, ['7.5.7.5.7.5.7.55'], s => D.hat({ s: s % 4, top: 6200 }), { g: 0.5, j: 0.003, pan: 0.2 });
  S.pat(h, ['..5...5...5...5.'], () => D.hat({ op: 1, d: 0.07 }), { g: 0.4, pan: -0.2 });
  L.push(S.send(lp(h, 11000), { plate: 0.1, lv: -30 }));
  const bs = S.bus();
  for (let b = 0; b < B; b++) for (const [s, n, k] of [[0, 5, 0], [6, 3, 0], [10, 3, 12], [14, 2, 7]]) add(bs, I.sub(low(ch(b)[0]) + k, S.st * n * 0.92, 0.85), S.at(b, s)), add(bs, I.roll(low(ch(b)[0]) + k + 12, S.st * n * 0.6, 0.5, { hi: 700, d: 0.1 }), S.at(b, s), 0.35);
  L.push(S.send(toDuo(sat(bs, 1.4)), { duck: G, lv: -21.5 }));
  const pd = S.bus();
  for (let i = 0; i < 4; i++) add(pd, I.pad([...P[i][1], P[i][1][1] + 12], S.bar * 2, 0.9, { a: 0.3, f: t => 1000 + 700 * Math.sin((Math.PI * t) / (S.bar * 2)) }), S.at(i * 2));
  L.push(S.send(chorus(pd, 0.6), { duck: G, hall: 0.36, w: 1.3, lv: -21.5 }));
  const ar = S.bus();
  for (let b = 0; b < B; b++) for (let s = 0; s < 16; s++) if ((s * 3 + b) % 5 < 3) add(ar, I.fm(ch(b)[1][[0, 2, 1, 3][(s + b) % 4]] + 12, 0, 0.4 + 0.3 * (s % 4 == 0), { d: 0.13, lp: 3600 }), S.at(b, s), 1, s % 2 ? 0.55 : -0.55);
  L.push(S.send(ar, { duck: G, dly: 0.36, dt: 3, fb: 0.45, hall: 0.18, lv: -25 }));
  const m = S.bus();
  for (const [b0, M] of sec == 'A' ? [[0, THEME.map(q => [q[0], q[1], q[2] == 65 ? 67 : q[2]])], [4, THEME]] : [[0, THEME], [2, THEME2]]) for (const [s, n, k] of M) add(m, I.bell(k + 12, 0, 0.6, { d: 0.32 }), S.at(b0, s), 0.7, 0.2), add(m, I.fm(k, 0, 0.7, { d: 0.09 * n, b: 0.8, lp: 2600 }), S.at(b0, s), 0.8, -0.15);
  L.push(S.send(m, { dly: 0.34, dt: 3, fb: 0.42, hall: 0.24, lv: -23 }));
  return { a: master(sum(S, L), { lv: -16, eq: [['pk', 320, -1.5, 0.8], ['pk', 2400, 1.5, 0.5], ['hs', 10500, -2]] }) };
}
end.secs = 'AB';
