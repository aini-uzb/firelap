// Лица боссов в самой дуэли: одна и та же ступень, меняется только характер. Что игрок чувствует: тараны, касания, выстрелы, отбитое, закрытое место, рывки на нитро.
//   node --import ./tools/phys/reg.mjs tools/phys/lico.mjs карта зёрна темп [имена]
import { load } from './race.mjs';
const [mapS = '10', seedS = '1,2,3', pace = '1.2', nms = ',Fang,Scar,Wolf,Moose,Shark,Viper,Tiger,Eagle,Rhino,Cobra'] = process.argv.slice(2);
const R = load(+mapS, { up: 6 }), S = R.S, f = (x, w = 6, n = 1) => x.toFixed(n).padStart(w);
console.log('характер      | таранов  касаний  выстрелов  отбил %  закрыл место %  в мешке %  рядом %  нитро, рывков  моих аварий  отрыв, м');
for (const nm of nms.split(',')) {
  const Z = { ram: 0, hit: 0, sh: 0, def: 0, th: 0, cov: 0, tow: 0, near: 0, nos: 0, wr: 0, t: 0, n: 0, gap: 0 };
  for (const sd of seedS.split(',').map(Number)) {
    S.CUR = { map: +mapS, lvl: 3, laps: 9, tod: 1, boss: nm || 'X', bk: 1 }; R.OPT.boss = nm || undefined;
    R.start({ seed: sd, arm: 1, tr: 1, mode: 'duel', lvl: 3, laps: 9, pace: +pace });
    const P = R.P, c = S.riv[0], hk = R.AR.hk, s0 = hk.shot, b0 = hk.block, cc = S.collide; let r0 = 0, n0 = 0, w0 = 0, tl = -9, nf = 3;
    hk.shot = function (q, k, tg, bk) { if (q === c) Z.sh++; else if (q === P && tg === c) Z.th++; return s0.call(this, q, k, tg, bk); };
    hk.block = function (q, k) { if (q === c) Z.def++; return b0.call(this, q, k); };
    S.collide = (p, r, ev) => { const n = ev.length, a = cc(p, r, ev); if (ev.length > n && R.t - tl > 0.6) { Z.hit++; tl = R.t; } return a; };
    for (let i = 0; i < 60 * 110; i++) {
      if (P.arm?.length && !P.wr && R.t > nf) { const g = c.dist - P.dist, q = P.arm[0]; if ([0, 1, 2, 12, 15, 16].includes(q) && g > 8 && g < 130 && !c.wr) { if (R.AR.fire(P, 0, c)) nf = R.t + (q ? 1.2 : 0.35); } else { P.arm.push(P.arm.shift()); nf = R.t + 0.6; } }
      R.step(1 / 60); Z.t += 1 / 60;
      if (c.ram > 0 && !r0) Z.ram++; r0 = c.ram > 0; if (c.nosOn && !n0) Z.nos++; n0 = c.nosOn; if (P.wr && !w0) Z.wr++; w0 = P.wr;
      const g = c.dist - P.dist, l = Math.abs(c.d - P.d); Z.n++; Z.gap += g;
      if (g > 5 && g < 45 && l < 1.6) Z.cov++; if (g < -5 && g > -30 && l < 1.8) Z.tow++; if (Math.abs(g) < 12) Z.near++;
    }
    hk.shot = s0; hk.block = b0; S.collide = cc;
  }
  const m = Z.t / 60; console.log((nm || 'без характера').padEnd(14) + '|', f(Z.ram / m), f(Z.hit / m, 8), f(Z.sh / m, 9), f(100 * Z.def / Math.max(1, Z.th), 9, 0), f(100 * Z.cov / Z.n, 13), f(100 * Z.tow / Z.n, 11), f(100 * Z.near / Z.n, 9), f(Z.nos / m, 10), f(Z.wr / m, 14), f(Z.gap / Z.n, 11, 0));
}
