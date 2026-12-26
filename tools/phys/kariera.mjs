// Ступени карьеры «Гонка» и «На вылет»: робот за рулём игрока, настоящие правила. Место и звёзды.
//   node --import ./tools/phys/reg.mjs tools/phys/kariera.mjs карта прокачка темп зёрна
import { load } from './race.mjs';
import { CAREER, MODES } from '../../game/modes.js';
const [m = '0', up = '4', pace = '1.2', seedS = '1,2'] = process.argv.slice(2), R = load(+m, { up: +up, rules: 1 }), S = R.S;
CAREER.forEach((cur, no) => {
  if (process.env.LV) cur = { ...cur, lvl: +process.env.LV }; // проба другой сложности
  const id = MODES[cur.mode].id;
  if ((cur.map || 0) != +m || !(process.env.ID ? id == process.env.ID : /race|elim/.test(id))) return;
  const res = [];
  for (const sd of seedS.split(',').map(Number)) {
    S.CUR = null; S.STAT = {}; S.fin = null; S.CUR = cur; R.OPT.boss = undefined;
    R.start({ seed: sd, arm: 1, tr: 1, mode: id, lvl: cur.lvl, laps: cur.laps || 1, pace: +pace, rv: 7 });
    const P = R.P, T = R.trk; P.fkP = 1; const U0 = P.tough || 1; let w = 0, w0 = 0, nf = 0, sw = 0, sh = 0;
    for (let i = 0; i < 60 * 1100 && !S.fin; i++) {
      const k = q => Math.abs(T.lk[Math.floor((((P.s + q) % T.L) + T.L) % T.L / T.ds) % T.N]);
      globalThis.__nos = P.nos > 0.12 && P.speed > 20 && k(10) < 0.003 && k(60) < 0.004 && k(P.speed * 1.5) < 0.005 && (globalThis.__nos || P.nos > 0.45) ? 1 : 0;
      if (P.arm?.length && !P.wr && R.t > nf) {
        const q = P.arm[0], tr = q == 4 || q == 10 || q == 14 || q == 8, near = (a, b) => S.riv.find(c => !c.wr && !c.out && c.dist - P.dist > a && c.dist - P.dist < b), c = tr ? near(-70, -8) : near(8, 140);
        if (q == 3 ? P.dmg > 0.35 : q == 5 || q == 9 || q == 6 ? near(-50, 40) : c) { if (R.AR.fire(P, tr ? 1 : 0, tr || q == 3 ? undefined : c)) sh++; nf = R.t + (q ? 1.2 : 0.35); }
        else if (P.arm.length > 1 && R.t > sw) { P.arm.push(P.arm.shift()); sw = R.t + 1; }
      }
      if (process.env.U) P.tough = U0 * +process.env.U; // живой игрок уклоняется от части ударов: доля, которая доходит
      R.step(1 / 60); if (P.wr && !w0) w++; w0 = P.wr;
    }
    res.push(`${S.fin?.t || 'не кончилась'} (${S.fin?.s ?? '-'}★, аварий ${w}, от первого ${(Math.min(...S.riv.map(c => c.fin || 1e9)) - (P.fin || 0)).toFixed(0)} с)`);
  }
  console.log(`карта ${m} №${no} «${cur.n}» ${id} ур.${cur.lvl} кругов ${cur.laps || '-'} прокачка ${up} темп ${pace}: ${res.join('; ')}`);
});
