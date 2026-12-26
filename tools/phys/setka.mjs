// Сравнительная сетка главы 11: карты × сложности × зёрна, полный круг без оружия и помощи, меня на дороге нет.
//   node --import ./tools/phys/reg.mjs tools/phys/setka.mjs карта "зёрна через запятую" файл.jsonl ['{"arm":0,"tr":1,"fair":1,"solo":1}']
import fs from 'node:fs';
import { load, race } from './race.mjs';
const map = +process.argv[2], seeds = process.argv[3].split(',').map(Number), out = process.argv[4], X = JSON.parse(process.argv[5] || '{}');
const R = load(map, {});
const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map(s => { const q = JSON.parse(s); return q.lv + '/' + q.seed; }) : []);
for (const s of seeds) for (const lv of [0, 1, 2, 3]) {
  if (done.has(lv + '/' + s)) continue;
  const r = race(R, { sec: 700, arm: 0, tr: 1, fair: 1, solo: 1, laps: 1, ...X, lvl: lv, seed: s, tick: (R, i) => { if (R.S.riv.every(c => c.fin != null || c.dist >= R.trk.L)) R.end = 1; } });
  const T = R.S.riv.map(c => c.fin).filter(v => v != null).sort((a, b) => a - b);
  fs.appendFileSync(out, JSON.stringify({ map, lv, seed: s, fin: T.map(v => +v.toFixed(2)), n: R.S.riv.length, over: r.over, cont10: r.cont10, stuck: r.stuck, wrecks: r.wrecks, wall: r.wall, cut: r.cut, nit: r.nit, can: r.can, shots: r.shots, hits: r.hits, def: r.def, civ: r.civ, thru: r.thru, nan: r.nan, ai: r.aiMs, t: r.t }) + '\n');
}
