// Отрыв босса в дуэли по секундам: node --import ./tools/phys/reg.mjs tools/phys/ryad.mjs карта ступень босс прокачка темп зёрна
import { load } from './race.mjs';
const [m = '12', no = '43', nm = 'Rhino', up = '0', pace = '1.05', seeds = '1,2'] = process.argv.slice(2);
const R = load(+m, { up: +up }), S = R.S; let all = [];
for (const sd of seeds.split(',').map(Number)) {
  S.CUR = { map: +m, lvl: 3, laps: 2, tod: 1, boss: nm, bk: 1 }; R.OPT.boss = nm;
  R.start({ seed: sd, arm: 1, tr: 1, mode: 'duel', lvl: 3, laps: 2, pace: +pace });
  const P = R.P, c = S.riv[0], G = [], L = []; let wr = 0, w0 = 0, sv = 0, n = 0;
  for (let i = 0; i < 60 * 60; i++) { R.step(1 / 60); if (P.wr && !w0) wr++; w0 = P.wr; const g = c.dist - P.dist; if (R.t > 8) G.push(g), sv += P.speed, n++; if (i % 240 == 0) L.push(Math.round(g) + (P.wr ? 'а' : '') + '/' + Math.round(P.speed * 3.6) + '/' + Math.round(c.v * 3.6) + '/' + (c.rt_ ?? 0).toFixed(2)); }
  const s = [...G].sort((a, b) => a - b), q = k => Math.round(s[Math.floor(s.length * k)] ?? 0); all.push(q(.5));
  console.log(`${nm} прокачка ${up} темп ${pace} зерно ${sd}: середина ${q(.5)}, от ${q(.1)} до ${q(.9)}, аварий ${wr}, мой средний ход ${Math.round(sv / n * 3.6)} км/ч\n   отрыв/я/босс/доля: ${L.join('  ')}`);
}
