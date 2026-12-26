// Погоня с перестановкой игрока к развилкам, как в check/forkqa.js: сколько и где экипажи стоят.
//   node --import ./tools/phys/reg.mjs tools/phys/stoyat.mjs карты [секунд] [зёрна] [уровень]
import { load } from './race.mjs';
import { forkAt, lane } from '../../game/forks.js';
const [mapS = '9,13', secS = '100', seedS = '1,2,3', lvS = '2'] = process.argv.slice(2), sec = +secS;
for (const m of mapS.split(',').map(Number)) {
  const R = load(m, { up: 8 });
  for (const way of [0, 1]) {
    let n = 0, stuck = 0, lng = 0; const wh = {}, why = {};
    for (const seed of seedS.split(',').map(Number)) {
      R.start({ seed, lvl: +lvS, arm: 1, tr: 1, mode: 'hunt' });
      const P = R.P, S = R.S, T = R.trk, L = T.L; S.endMode = () => {}; P.fkP = way;
      for (let i = 0; i < sec * 60; i++) {
        if (S.RUN) { S.RUN.lives = 9; S.RUN.left = 60; }
        if (i % 1500 == 0) { const Q = T.forks[(i / 1500) % T.forks.length | 0], at = P.dist + ((Q.s0 - 200 - P.s + L) % L), v = 45; P.wr = null; P.place(at, 0); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.om.fill(v / 0.362); P.gear = 4; }
        R.step(1 / 60);
        if (P.wr) continue; n++;
        for (const c of S.riv) {
          if (c.wr || !(c.v < 4 && P.speed > 15)) { if (c.qs > 50 && process.env.V) console.log(`  сид ${seed} t${R.t.toFixed(1)} стоял ${(c.qs / 60).toFixed(1)} с: ${c.qw}`); c.qs = 0; continue; }
          c.qs = (c.qs || 0) + 1; if (c.qs == 1) { const G = forkAt(T, c.s); c.qw = `${G ? G.nm + ' ' + Math.round((c.s - G.s0 + L) % L) : 'дорога ' + Math.round(c.s)} d${c.d.toFixed(1)} полоса ${lane(T, c.s, c.d).toFixed(1)} роль ${c.role} впереди ${(((c.s - P.s + L * 1.5) % L) - L / 2).toFixed(0)} приказ g ${c.ord?.g?.toFixed(0)} v ${c.ord?.v?.toFixed(0)} врозь ${c.oth_ ? 1 : 0} tac ${c.tac?.kind} ${c.tac?.v?.toFixed(0)} emp ${(c.emp || 0).toFixed(1)} back ${(c.back || 0).toFixed(1)} jam ${(c.jam || 0).toFixed(1)} | я ${forkAt(T, P.s)?.nm || '-'} d${P.d.toFixed(1)} полоса ${lane(T, P.s, P.d).toFixed(1)} F2 ${R.PO.F2?.nm || '-'} c0 ${R.PO.c0} приказ d ${c.ord?.d?.toFixed(1)} v ${c.v.toFixed(1)} dv ${c.dv.toFixed(1)} fk ${c.fk ? (c.fk.on ? 'на' : 'нет') : '-'} rv ${(c.rv || 0).toFixed(1)} clr ${c.clr?.toFixed(1)} край ${T.wl[Math.floor(c.s / T.ds) % T.N].toFixed(1)}/${T.wr[Math.floor(c.s / T.ds) % T.N].toFixed(1)}`; }
          lng = Math.max(lng, c.qs); stuck++;
        }
      }
    }
    console.log(`карта ${m} ${way ? 'вторая' : 'главная'}: стояли ${(stuck / n * 100).toFixed(1)} % кадров, подряд до ${(lng / 60).toFixed(1)} с`);
  }
}
