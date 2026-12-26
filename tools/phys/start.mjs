// Старт: толкотня в первые секунды. node --import ./tools/phys/reg.mjs tools/phys/start.mjs '{"map":0,"lv":[0,1,2,3],"seeds":[1,2,3,4,5]}'
import { load, race } from './race.mjs';
const A = { map: 0, lv: [0, 1, 2, 3], seeds: [1, 2, 3, 4, 5], sec: 20, arm: 0, tr: 1, pace: 1, ...JSON.parse(process.argv[2] || '{}') },
  MN = ['город', 'лес', 'побережье', 'каньон'], md = a => [...a].sort((x, y) => x - y)[a.length >> 1];
for (const map of [].concat(A.map)) {
  const R = load(map, {});
  for (const lv of A.lv) {
    const Z = [];
    for (const s of A.seeds) {
      let t0 = 0, ov = 0, tight = 0, n = 0, slow = 0, ord0 = null, tr = [];
      const r = race(R, { ...A, map: undefined, lv: undefined, lvl: lv, seed: s, tick: (R, i) => {
        const C = [R.P, ...R.S.riv].filter(c => !c.wr);
        for (let a = 0; a < C.length; a++) for (let b = a + 1; b < C.length; b++) {
          const x = C[a], y = C[b], g = Math.abs(x.dist - y.dist), l = Math.abs(x.d - y.d);
          if (g < 6 && l < 1.2 && Math.abs(x.alt - y.alt) < 1) tight++;
        }
        for (const c of R.S.riv) if (!c.wr && R.t > 3 && c.v < 18) slow++;
      } });
      const d = R.S.riv.map(c => c.dist), sp = Math.max(...d) - Math.min(...d);
      Z.push({ cont: r.cont10 * d.reduce((a, b) => a + b, 0) / 1e4, wr: r.wrecks, wall: r.wall, mean: d.reduce((a, b) => a + b, 0) / d.length, sp, tight: tight / 60, slow: slow / 60, mw: R.S.RUN.wrecks, over: r.over });
    }
    const m = k => md(Z.map(z => z[k])), w = k => Math.max(...Z.map(z => z[k]));
    console.log(`${MN[map]} ур.${lv}: за ${A.sec} с касаний ${m('cont').toFixed(0)} (худший ${w('cont').toFixed(0)}), аварий соперников ${m('wr')} (${w('wr')}), моих ${w('mw')}, стена ${m('wall')} (${w('wall')}), проехали ${m('mean').toFixed(0)} м, растянулись на ${m('sp').toFixed(0)} м, в чужом кузове ${m('tight').toFixed(1)} с (${w('tight').toFixed(1)}), медленно ${m('slow').toFixed(1)} с, обгонов ${m('over')}`);
  }
}
