// На что способна машина игрока: круг роботом при разном темпе, без соперников. Рядом круг соперника на такой же машине.
//   node --import ./tools/phys/reg.mjs tools/phys/predel.mjs карта прокачка темпы
import { load } from './race.mjs';
import { plan } from '../../game/brain.js';
const [m = '3', upS = '8', paceS = '0.98,1.1,1.2,1.3', own = '0'] = process.argv.slice(2);
for (const up of upS.split(',').map(Number)) {
  const R = load(+m, { up }), S = R.S, T = R.trk;
  for (const pace of paceS.split(',').map(Number)) {
    R.start({ seed: 1, arm: 0, tr: 0, mode: 'race', lvl: 3, laps: 1, pace, rv: 1, fair: 1 });
    const P = R.P, A = plan(T), pil = S.pilot;
    // own: линия и скорости Легенды, а не осторожного автопилота. Так едет очень хороший игрок
    if (+own) S.pilot = (c, I) => {
      const la = 6 + c.speed * 0.36, i = Math.floor((((c.s + la) % T.L) + T.L) % T.L / T.ds) % T.N, o = A.L[3][i], X = T.x[i] + T.tz[i] * o, Z = T.z[i] - T.tx[i] * o, dx = X - c.x, dz = Z - c.z;
      let e = Math.atan2(dx, dz) - c.yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
      const sp = Math.max(c.speed, 1), WB = 2.6, need = Math.atan((2 * WB * Math.sin(e)) / Math.hypot(dx, dz)), mx = Math.min(0.56, Math.max(0.085, ((WB * 2.06 * (9.81 + 0.0022 * sp * sp)) / Math.max(sp * sp, 70)) * 0.95 + 0.088));
      I.st = Math.min(1, Math.max(-1, (need * 1.3 - c.r * 0.02) / mx)); I.fast = 1;
      const j = Math.floor((((c.s + c.speed * 0.12) % T.L) + T.L) % T.L / T.ds) % T.N, er = A.V[3][j] * pace - c.speed;
      I.th = er > 0 ? Math.min(1, er * 0.6) : 0; I.br = er < -0.6 ? Math.min(1, -er * 0.35) : 0; I.hb = 0;
      return I;
    };
    let wr = 0, w0 = 0, off = 0, vm = 0, n2 = 0, n = 0, wall = 0; P.fkP = 1; const rm = T.rimR;
    let t1 = null;
    for (let i = 0; i < 60 * 700 && P.dist < T.L; i++) {
      const k = q => Math.abs(T.lk[Math.floor((((P.s + q) % T.L) + T.L) % T.L / T.ds) % T.N]);
      globalThis.__nos = P.nos > 0.05 && P.speed > 20 && k(10) < 0.003 && k(60) < 0.004 && k(P.speed * 1.5) < 0.005 && (globalThis.__nos || P.nos > 0.3) ? 1 : 0;
      R.step(1 / 60); n++; vm = Math.max(vm, P.speed); if (globalThis.__nos) n2++;
      if (P.wr && !w0) wr++; w0 = P.wr; if (Math.abs(P.d) > 12 && !T.free) off++;
      const c = S.riv[0]; if (t1 == null && c.dist >= T.L) t1 = R.t;
    }
    S.pilot = pil;
    console.log(`карта ${m} прокачка ${up} темп ${pace}: круг ${R.t.toFixed(1)} с, до ${(vm * 3.6) | 0} км/ч, нитро ${(n2 / n * 100) | 0} %, аварий ${wr}, вне дороги ${(off / 60).toFixed(1)} с, прочность ${(100 - P.dmg * 100) | 0}; Легенда на равной машине ${t1 ? t1.toFixed(1) : '-'}`);
  }
}
