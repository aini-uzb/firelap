// Погоня: игрок развернулся и поехал навстречу. Догоняют ли его, долго ли он один и не стоят ли экипажи.
//   node --import ./tools/phys/reg.mjs tools/phys/nazad.mjs карты уровни темп(м/с) секунд [1 по вторым дорогам] [зерно]
import { load } from './race.mjs';
import { forkAt, midAt, lane } from '../../game/forks.js';
const [mapS = '0,1', lvS = '1,3', vS = '35', secS = '45', two = '0', sd = '1'] = process.argv.slice(2);
for (const m of mapS.split(',').map(Number)) {
  const R = load(m, { up: 8 }), T = R.trk;
  for (const lv of lvS.split(',').map(Number)) {
    R.start({ seed: +sd, lvl: lv, arm: 1, tr: 1, mode: 'hunt' });
    const P = R.P, S = R.S, pil = S.pilot; S.endMode = () => {};
    const Q = new Map(); let f2 = 0, jump = 0, civ = 0, cw = 0, pop = 0, tm = [], on = 0, near = 0, n = 0, alone = 0, am = 0, wr = 0, w0 = 0, st = 0, t0 = 0, tr = []; const s0 = {};
    S.pilot = (P_, I, pace, off) => {
      if (!on) return pil(P_, I, pace, off), I;
      const i = Math.floor((((P_.s - 6 - P_.speed * 0.5) % T.L) + T.L) % T.L / T.ds) % T.N, dirx = -T.tx[i], dirz = -T.tz[i], back = P_.vx * T.tx[i] + P_.vz * T.tz[i] < 0 && Math.sin(P_.yaw) * T.tx[i] + Math.cos(P_.yaw) * T.tz[i] < 0;
      const F = +two && T.forks ? forkAt(T, T.ds * i) : null, k = F ? midAt(T, F, T.ds * i) - 2 : -4, tx = T.x[i] + T.tz[i] * k, tz = T.z[i] - T.tx[i] * k; let a = Math.atan2(tx - P_.x, tz - P_.z) - P_.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
      I.st = Math.max(-1, Math.min(1, a * 2.6 - P_.r * 0.12)); const V = back ? +vS : 9; I.th = P_.speed < V ? 0.9 : 0; I.br = P_.speed > V + 2 ? 1 : 0; I.hb = 0; I.nos = 0; return I;
    };
    for (let i = 0; i < 60 * (+secS + 12); i++) {
      R.step(1 / 60); if (S.RUN) ((S.RUN.lives = 3), (S.RUN.left = 60));
      if (!on && R.t > 12) { on = 1; s0.s = P.dist; }
      for (const c of S.riv) {
        const q = Q.get(c), D = Math.hypot(c.x - P.x, c.z - P.z), nw = { d: c.d, x: c.x, z: c.z, wr: !!c.wr, uT: c.uT || 0, gh: c.ghost > 0, D };
        if (q && !c.wr && !q.wr) {
          const mv = Math.hypot(c.x - q.x, c.z - q.z);
          if (mv > 8) { if (D < 45) pop++; } else if (mv > (Math.max(c.v, c.rv || 0) + 14) / 60 + 0.25) { jump++; tr.push(`РЫВОК ${mv.toFixed(1)} м t${R.t.toFixed(1)} s${c.s | 0} d${q.d.toFixed(1)}→${c.d.toFixed(1)} v${c.v.toFixed(0)}/${(c.rv || 0).toFixed(0)} bv${c.bv.toFixed(1)} uT${c.uT.toFixed(2)} до меня ${D.toFixed(1)}`); }
          if (nw.uT > 0 && !q.uT) c.t0_ = R.t; if (nw.uT >= 1 && q.uT < 1 && c.t0_) tm.push(R.t - c.t0_);
        }
        if (nw.wr && q && !q.wr && on) cw++;
        Q.set(c, nw);
      }
      if (R.t < 16) continue;
      if (P.wr && !w0) wr++; w0 = P.wr; if (P.wr) continue;
      n++; if (T.forks && lane(T, P.s, P.d)) f2++; let D = 1e9; for (const c of S.riv) if (!c.wr && !c.hid) { D = Math.min(D, Math.hypot(c.x - P.x, c.z - P.z)); if (c.v < 2 && c.speed < 2) st++; }
      if (D < 25) near++; if (D > 90) { alone += 1 / 60; am = Math.max(am, alone); } else alone = 0;
      if (i % 300 == 0) tr.push(`${R.t.toFixed(0)}с ${(P.speed * 3.6) | 0}км/ч ${S.riv.map(c => (c.wr ? 'x' : (c.dist - P.dist) | 0)).join('/')}`);
    }
    S.pilot = pil;
    console.log(`карта ${m} ур.${lv}: проехал назад ${(s0.s - P.dist) | 0} м${+two ? ' (вторая дорога ' + ((100 * f2 / n) | 0) + ' % времени)' : ''}, рядом (25 м) ${(100 * near / n) | 0} % времени, один подряд до ${am.toFixed(0)} с, стояли ${(100 * st / n / S.riv.length) | 0} %, сбит ${wr} раз; разворот ${tm.length ? (tm.reduce((a, b) => a + b) / tm.length).toFixed(1) : '-'} с, рывков ${jump}, рядом из воздуха ${pop}, экипажей разбито ${cw}`);
    if (process.env.V) console.log('  ' + tr.join('; '));
  }
}
