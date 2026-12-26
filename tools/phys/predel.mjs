// На что способна машина игрока: круг роботом при разном темпе, без соперников. Рядом круг соперника на такой же машине.
//   node --import ./tools/phys/reg.mjs tools/phys/predel.mjs карта прокачка темпы
import { load } from './race.mjs';
const [m = '3', upS = '8', paceS = '0.98,1.1,1.2,1.3'] = process.argv.slice(2);
for (const up of upS.split(',').map(Number)) {
  const R = load(+m, { up }), S = R.S, T = R.trk;
  for (const pace of paceS.split(',').map(Number)) {
    R.start({ seed: 1, arm: 0, tr: 0, mode: 'race', lvl: 3, laps: 1, pace, rv: 1, fair: 1 });
    const P = R.P; let wr = 0, w0 = 0, off = 0, vm = 0, n2 = 0, n = 0, wall = 0; P.fkP = 1; const rm = T.rimR;
    let t1 = null;
    for (let i = 0; i < 60 * 700 && P.dist < T.L; i++) {
      const k = q => Math.abs(T.lk[Math.floor((((P.s + q) % T.L) + T.L) % T.L / T.ds) % T.N]);
      globalThis.__nos = P.nos > 0.05 && P.speed > 20 && k(10) < 0.003 && k(60) < 0.004 && k(P.speed * 1.5) < 0.005 && (globalThis.__nos || P.nos > 0.3) ? 1 : 0;
      R.step(1 / 60); n++; vm = Math.max(vm, P.speed); if (globalThis.__nos) n2++;
      if (P.wr && !w0) wr++; w0 = P.wr; if (Math.abs(P.d) > 12 && !T.free) off++;
      const c = S.riv[0]; if (t1 == null && c.dist >= T.L) t1 = R.t;
    }
    console.log(`карта ${m} прокачка ${up} темп ${pace}: круг ${R.t.toFixed(1)} с, до ${(vm * 3.6) | 0} км/ч, нитро ${(n2 / n * 100) | 0} %, аварий ${wr}, вне дороги ${(off / 60).toFixed(1)} с, прочность ${(100 - P.dmg * 100) | 0}; Легенда на равной машине ${t1 ? t1.toFixed(1) : '-'}`);
  }
}
