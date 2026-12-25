// Гонка в лесу: 172 удара, ре минор. Спокойный слой a это тёплый хор, деревянные язычки и глубокий низ; плотный b ломаный бит и рычащий бас
import { Sec, D, I, FX, lead, lev, master, duo, add, amp, copy, hp, lp, bp, sat, conv, chorus, cl, toDuo, TAU, crush } from './synth.mjs';
const B = 16,
  Dm = [26, [53, 57, 60, 64]],
  Bb = [22, [53, 57, 58, 62]],
  F = [29, [53, 57, 60, 65]],
  C = [24, [52, 55, 60, 64]],
  Gm = [31, [53, 55, 58, 62]],
  A7 = [33, [52, 55, 57, 61]],
  Am = [33, [52, 57, 60, 64]];
const PROG = { A: [Dm, Bb, F, C, Dm, Bb, Gm, A7], B: [Gm, Dm, Bb, A7, Gm, Dm, Bb, C], C: [Dm, Dm, Bb, Bb, Gm, Gm, A7, A7], D: [Bb, C, Dm, Am, Bb, C, Dm, A7] };
const LEAD = [
  [[0, 6, 65], [6, 6, 69], [12, 4, 67]], [[0, 10, 65], [12, 4, 62]], [[0, 6, 64], [6, 6, 67], [12, 4, 72]], [[0, 12, 67]],
  [[0, 6, 69], [6, 6, 74], [12, 4, 72]], [[0, 8, 69], [8, 8, 65]], [[0, 6, 64], [6, 6, 69], [12, 4, 67]], [[0, 12, 64]],
  [[0, 6, 65], [6, 6, 69], [12, 4, 74]], [[0, 10, 77], [12, 4, 74]], [[0, 6, 72], [6, 6, 76], [12, 4, 79]], [[0, 12, 76]],
  [[0, 6, 77], [6, 6, 74], [12, 4, 72]], [[0, 8, 74], [8, 8, 69]], [[0, 6, 73], [6, 6, 76], [12, 4, 73]], [[0, 14, 69]],
];
export function wild(sec) {
  const S = new Sec(172, B),
    P = PROG[sec],
    ch = b => P[(b >> 1) % 8],
    half = sec == 'C',
    KA = ['x...............', 'x.........5.....'],
    KB = half ? ['x...............', 'x.....x...x.....'] : ['x.........x.....', 'x.........x.....', 'x.........x.....', 'x.5.......x..x..'],
    G = S.pump(KA, 0.5, 0.2),
    GB = S.pump(KB, 0.7, 0.17),
    low = r => (r < 28 ? r + 12 : r);
  const a = [];
  {
    const k = S.pat(S.bus(), KA, () => D.kick({ k: 0.2, d: 0.1, f: 45 }));
    S.pat(k, ['........6.......'], () => D.tom(92), { pan: 0.1 });
    S.pat(k, ['............4...', '..............53'], s => D.tom(s % 2 ? 138 : 116), { pan: -0.3 });
    a.push(S.send(toDuo(k), { plate: 0.08, lv: -23 }));
    const sub = S.bus();
    for (let b = 0; b < B; b++) {
      const r = low(ch(b)[0]);
      add(sub, I.sub(r, S.st * 9.6, 0.9), S.at(b, 0));
      add(sub, I.sub(b % 4 == 3 ? r + 7 : r, S.st * 5.2, 0.75), S.at(b, 10));
    }
    a.push(S.send(toDuo(sat(sub, 1.6)), { duck: G, lv: -22.5 }));
    // щётки и сухие палочки
    const h = S.bus();
    S.pat(h, ['6.4.7.4.6.4.7.45'], s => D.shk({ s: s % 3 }), { g: 0.6, pan: s => (s % 8 < 4 ? -0.4 : 0.4), j: 0.004 });
    S.pat(h, ['....4.......4...', '....4..2....4.2.'], () => D.rim(), { g: 0.7, pan: 0.25, j: 0.002 });
    a.push(S.send(lp(h, 11000), { plate: 0.16, lv: -29.5 }));
    // язычки: перелив по аккорду, эхо отвечает из глубины леса
    const kl = S.bus(),
      O = { A: [0, 2, 3, 1, 2, 3], B: [3, 1, 2, 0, 1, 2, 3, 2], C: [0, 3, 2, 3], D: [0, 1, 2, 3, 2, 1] }[sec];
    let q = 0;
    for (let b = 0; b < B; b++)
      for (let s = 0; s < 16; s += half ? 4 : 2) {
        if (!half && (s * 3 + b * 5) % 11 > 7) continue;
        const n = ch(b)[1][O[q++ % O.length]] + (s % 6 == 4 ? 12 : 0) + (half ? 0 : 12 * (b % 8 > 5 && s > 7));
        add(kl, I.kal(n, 0, 0.55 + 0.35 * (s % 8 == 0)), S.at(b, s) + 0.003 * S.R.u(), 1, s % 4 ? 0.45 : -0.45);
      }
    a.push(S.send(kl, { dly: 0.34, dt: 3, fb: 0.46, hall: 0.26, lv: -22.5 }));
    // хор и воздух
    const pd = S.bus();
    for (let i = 0; i < 8; i++) {
      add(pd, I.choir(P[i][1], S.bar * 2, 0.8), S.at(i * 2), 1);
      add(pd, I.pad(P[i][1], S.bar * 2, 0.55, { f: t => 700 + 500 * Math.sin((Math.PI * t) / (S.bar * 2)) }), S.at(i * 2), 0.7);
    }
    a.push(S.send(chorus(hp(pd, 190), 0.5), { duck: G, hall: 0.4, w: 1.3, lv: -23 }));
  }
  const b_ = [];
  {
    const dr = S.bus();
    S.pat(dr, KB, () => D.kick({ k: 0.75, d: 0.055, h: 0.045, f: 52 }), { g: 0.95 });
    const SN = half ? ['........x.......', '........x.....4.'] : ['....x.......x...', '....x..3....x..4', '....x.......x...', '....x..3.4..x.57'];
    S.pat(dr, SN, (s, v) => D.snare({ d: v > 0.7 ? 0.07 : 0.03, f: v > 0.7 ? 206 : 232 }), { g: 0.85 });
    S.pat(dr, SN.map(r => r.replace(/[1-7]/g, '.')), () => D.clap({ d: 0.05 }), { g: 0.35 });
    const br = S.bus();
    S.pat(br, half ? ['..3.4.2.x.3.2.43'] : ['..5.x.3..3..x.3.', '..5.x..3.35.x.43', '..5.x.3..3..x.3.', '3.5.x..353.3x343'], (s, v) => D.snare({ d: 0.028, f: v > 0.6 ? 220 : 262, s: 5 }), { g: 0.55, j: 0.003 });
    S.pat(br, ['8.5.8.6.8.5.8.65'], s => D.hat({ s: s % 4, d: 0.024 }), { g: 0.55, pan: 0.15, j: 0.002 });
    add(dr, sat(crush(bp(br, 1900, 0.3), 9, 2), 1.8), 0, 0.5);
    b_.push(S.send(sat(dr, 1.4), { gate: 0.1, plate: 0.04, lv: -16.8 }));
    const t = S.bus();
    S.pat(t, ['6...6...6...6.4.'], () => D.ride(), { g: 0.7, pan: 0.3 });
    S.pat(t, ['..5...5...5...5.'], () => D.hat({ op: 1, d: 0.07 }), { g: 0.6, pan: -0.25, from: 8 });
    add(t, D.crash(), 0, 0.8);
    add(t, D.crash(), S.at(8), 0.6);
    b_.push(S.send(lp(t, 12500), { plate: 0.06, lv: -27 }));
    // рычащий бас: длинные ноты со сломанным ритмом
    const m = S.bus(),
      L = { A: [[[0, 7], [7, 3], [11, 5]], [[0, 4], [6, 4], [11, 5]]], B: [[[0, 3], [3, 3], [8, 2], [11, 5]], [[0, 6], [8, 3], [13, 3]]], C: [[[0, 12]], [[0, 6], [8, 8]]], D: [[[0, 10], [10, 6]], [[0, 6], [6, 6], [12, 4]]] }[sec];
    for (let b = 0; b < B; b++)
      L[b % 2].forEach(([s, n], i) => {
        const r = low(ch(b)[0]) + (i == 2 && b % 4 == 3 ? 12 : 0);
        if (sec == 'B' && i % 2) add(m, I.growl(r, S.st * n * 0.92, 0.85, { r: 2, a: 'o', b: 'a' }), S.at(b, s), 0.8);
        else add(m, I.reese(r, S.st * n * 0.95, 0.9, { lo: 280, hi: 620 + 70 * b, w: 0.72 * (1 + (b % 3)), at: S.at(b, s) }), S.at(b, s));
      });
    b_.push(S.send(hp(sat(m, 1.5), 92), { duck: GB, plate: 0.05, w: 1.15, lv: -18.5 }));
    const c = S.bus(),
      CP = { A: ['...x.....x......', '...x.....x...x..'], B: ['x..x......x.....', '...x..x...x..x..'], C: ['x...............'], D: ['x.....x.....x...', 'x.....x.........'] }[sec];
    S.pat(c, CP, (s, v, b) => I.stab(ch(b)[1], S.st * (half ? 6 : 0.8), 0.75, { r: half ? 0.4 : 0.09, hi: 2000 + 2200 * (b / B), d: 0.1 }));
    b_.push(S.send(c, { duck: GB, dly: 0.24, dt: 3, plate: 0.2, w: 1.3, lv: sec == 'D' ? -23.5 : -21.5 }));
    if (sec == 'D') {
      const N = [];
      LEAD.forEach((q, b) => q.forEach(([s, n, k]) => N.push([S.at(b, s), S.st * n * 0.93, k, s ? 0.85 : 1])));
      b_.push(S.send(lead(S.T, N, { lo: 650, hi: 2100, glide: 0.03 }), { duck: GB, dly: 0.32, dt: 3, fb: 0.42, hall: 0.2, lv: -20.5 }));
    }
    const ar = S.bus();
    for (let b = 0; b < B; b++)
      for (let s = 0; s < 16; s++) {
        const V = ch(b)[1],
          n = V[[0, 2, 1, 3][(s + b) % 4]] + (s % 3 == 2 ? 12 : 0);
        add(ar, I.arp(n, S.st, 0.32 + 0.4 * (s % 3 == 0), { hi: 1100 + 2300 * (b / B), d: 0.05 }), S.at(b, s), 1, s % 2 ? 0.7 : -0.7);
      }
    b_.push(S.send(ar, { duck: GB, dly: 0.2, dt: 3, plate: 0.12, lv: half ? -28 : -25.5 }));
    const f = S.bus();
    add(f, FX.hit(), 0, 0.9);
    add(f, FX.fall(S.bar * 2), 0, 0.35);
    add(f, FX.rise(S.bar * 2, 8), S.at(14), 0.6);
    if (!half) for (let s = 0; s < 16; s++) add(f, D.snare({ d: 0.03, f: 224 }), S.at(15, s), 0.1 + 0.35 * (s / 16) ** 2);
    b_.push(S.send(f, { hall: 0.12, lv: -25 }));
  }
  const sum = L => L.reduce((o, x) => add(o, x), S.bus());
  return { a: master(sum(a), { lv: -17.5, eq: [['pk', 280, -1.5, 0.8], ['pk', 2300, 2, 0.5], ['hs', 11000, -3]] }), b: master(sum(b_), { lv: -14.5, top: 0.9, eq: [['pk', 340, -2, 0.8], ['pk', 2100, 3, 0.45], ['hs', 11000, -4]] }) };
}
wild.secs = 'ABCD';
