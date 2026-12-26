// «На вылет» в карьере: что решает место. Печатает каждые 22 с, где робот и где те, кто может вылететь.
//   node --import ./tools/phys/reg.mjs tools/phys/vylet.mjs карта прокачка темп зёрна
import { load } from './race.mjs';
import { CAREER } from '../../game/modes.js';
const [m = '11', up = '4', pace = '1.2', seedS = '1,2'] = process.argv.slice(2), R = load(+m, { up: +up, rules: 1 }), S = R.S;
for (const cur of CAREER.filter(c => (c.map || 0) == +m && c.mode == 1)) for (const sd of seedS.split(',').map(Number)) {
  S.CUR = null; S.STAT = {}; S.fin = null; S.CUR = cur; R.OPT.boss = undefined;
  R.start({ seed: sd, arm: 1, tr: 1, mode: 'elim', lvl: cur.lvl, laps: 1, pace: +pace, rv: 7 });
  const P = R.P, T = R.trk, W = [], G = [], lost = []; P.fkP = 1; let w0 = 0, nf = 0, sw = 0, k0 = 0;
  for (let i = 0; i < 60 * 200 && !S.fin; i++) {
    const k = q => Math.abs(T.lk[Math.floor((((P.s + q) % T.L) + T.L) % T.L / T.ds) % T.N]);
    globalThis.__nos = P.nos > 0.12 && P.speed > 20 && k(10) < 0.003 && k(60) < 0.004 && k(P.speed * 1.5) < 0.005 && (globalThis.__nos || P.nos > 0.45) ? 1 : 0;
    if (P.arm?.length && !P.wr && R.t > nf) {
      const q = P.arm[0], tr = q == 4 || q == 10 || q == 14 || q == 8, near = (a, b) => S.riv.find(c => !c.wr && !c.out && c.dist - P.dist > a && c.dist - P.dist < b), c = tr ? near(-70, -8) : near(8, 140);
      if (q == 3 ? P.dmg > 0.35 : q == 5 || q == 9 || q == 6 ? near(-50, 40) : c) { R.AR.fire(P, tr ? 1 : 0, tr || q == 3 ? undefined : c); nf = R.t + (q ? 1.2 : 0.35); }
      else if (P.arm.length > 1 && R.t > sw) { P.arm.push(P.arm.shift()); sw = R.t + 1; }
    }
    R.step(1 / 60); if (P.wr && !w0) W.push(R.t.toFixed(0)); w0 = P.wr;
    const z = Math.floor((R.t + 0.3) / 22); if (z > k0) { k0 = z; const L = S.riv.filter(c => !c.out).map(c => Math.round(c.dist - P.dist) + (c.held == 5 ? 'с' : '') + (c.wr ? 'а' : '')).sort((a, b) => parseInt(a) - parseInt(b)); G.push(z * 22 + 'с: ' + L.join(' ')); }
  }
  console.log(`${cur.n} зерно ${sd}: ${S.fin?.t}, звёзд ${S.fin?.s}, аварии ${W.join(',')} с\n   ${G.join('\n   ')}`);
}
