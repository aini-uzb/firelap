// Подбор развилки: node --import ./tools/phys/reg.mjs tools/land/forkscan.mjs карта вершина0 вершина1 знак [от до по вершинам]. Печатает лучшие: выигрыш, радиус, длины
import { LANDS } from '../../game/lands.js';
import { buildTrack } from '../../game/sim.js';
const [, , id, v0, v1, sg, lim = 60] = process.argv, D = LANDS[id], keep = D.forks, R = [];
const quiet = D.forks; D.forks = null; const T0 = buildTrack(id); // сама дорога от развилок не зависит: пересчитываем только их
const { makeForks, forkSpeeds } = await import('../../game/forks.js'), { MASS, DOWN } = await import('../../game/sim.js');
for (const a of [-600, -520, -440, -360, -280, -200, -120]) for (const b of [120, 200, 280, 360, 440, 520, 600]) for (const c of [26, 30, 34, 38, 42, 46, 52]) for (const i of [150, 190, 230, 270, 320, 380, 440]) for (const o of [150, 190, 230, 270, 320, 380, 440]) {
  if (c > lim) continue;
  const T = Object.create(T0); T.wl = T0.wl.slice(); T.wr = T0.wr.slice();
  makeForks({ half: 7.5, forks: [{ a: [+v0, a], b: [+v1, b], c: c * +sg, i, o }] }, T, T.wl, T.wr); const F = T.forks[0];
  if (F.len > 1300 || F.i1 - F.i0 < 140 || F.len < i + o) continue; forkSpeeds(T, MASS, DOWN);
  R.push([F.gain, `a:[${v0},${a}] b:[${v1},${b}] c:${c * sg} i:${i} o:${o}  выигрыш ${F.gain.toFixed(2)} с, путь ${Math.round(F.L)}/${Math.round(F.len)}, остров ${Math.round((F.i1 - F.i0) * T.ds)} м, радиус ${Math.round(1 / Math.max(...F.pts.map((_, k) => Math.abs(F.lk[(F.I + k) % T.N]))))}`]);
}
R.sort((p, q) => q[0] - p[0]); console.log(R.slice(0, 6).map(q => q[1]).join('\n')); const M = R.filter(q => q[0] > 1 && q[0] < 2.2); console.log('около полутора секунд:\n' + M.filter((_, i) => i % Math.ceil(M.length / 6) == 0).map(q => q[1]).join('\n'));
