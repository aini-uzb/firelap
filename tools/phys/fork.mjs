// Соперники на развилках: сколько едут по второй дороге, за сколько проходят, трутся ли об ограду.
//   node --import ./tools/phys/reg.mjs tools/phys/fork.mjs '{"map":[4,5],"lv":[0,1,2,3],"seeds":[1,2],"sec":100,"solo":1,"fair":0}'
import { load, race } from './race.mjs';
import { forkAt, lane, midAt } from '../../game/forks.js';
const A = { map: [4], lv: [0, 1, 2, 3], seeds: [1, 2], sec: 100, arm: 0, tr: 1, solo: 1, laps: 9, ...JSON.parse(process.argv[2] || '{}') };
const MN = { 4: 'марина', 5: 'арка', 6: 'озеро', 7: 'перевал', 8: 'серпантин', 9: 'мотель', 10: 'ташкент', 11: 'фаны', 12: 'порт', 13: 'горизонт' };
for (const map of [].concat(A.map)) {
  const R = load(map, {}), T = R.trk;
  for (const lv of A.lv) {
    const Z = T.forks.map(() => ({ a: [], b: [] })), q = { rub: 0, wr: 0, slow: 0, jump: 0, flip: 0, n: 0, hop: 0 };
    let ai = 0, k = 0;
    for (const s of A.seeds) {
      const M = new Map();
      const r = race(R, { ...A, map: undefined, lv: undefined, lvl: lv, seed: s, tick: R => {
        for (const c of R.S.riv) {
          if (A.cut != null) c.cutP = A.cut; // 0 все по главной, 1 все по второй
          const m = M.get(c) || {}, F = forkAt(T, c.s);
          M.set(c, m);
          if (c.wr) { if (!m.w && F) q.wr++; m.w = 1; m.F = null; continue; }
          if (m.x != null && !m.w && Math.hypot(c.x - m.x, c.z - m.z) > 3 && c.tpT === m.tp) q.jump = Math.max(q.jump, Math.hypot(c.x - m.x, c.z - m.z));
          m.w = 0; m.x = c.x; m.z = c.z; m.tp = c.tpT;
          if (F !== m.F) { if (m.F && m.t0 != null && R.t - m.t0 > 1) Z[m.F.id][m.on > 0.5 * m.n ? 'b' : 'a'].push(R.t - m.t0); m.F = F; m.t0 = m.was === null && F ? R.t : null; m.on = m.n = 0; m.L0 = null; }
          m.was = F;
          if (!F) continue;
          const l = lane(T, c.s, c.d), mid = Math.abs(midAt(T, F, c.s)), sep = mid - F.w - 1.2 - T.half - 1.9 > 1.2;
          q.n++;
          if (sep) { m.n++; if (l) m.on++; if (m.L0 != null && !!l != m.L0) q.hop++; m.L0 = !!l; const rel = l ? c.d - l : c.d, w = (l ? F.w : T.half); if (Math.abs(rel) > w - 0.95) q.rub++; if (c.v < 14 && R.t > 5) q.slow++; } else m.L0 = null;
        }
      } });
      ai += r.aiMs; k++;
    }
    const md = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1].toFixed(2) : '-';
    console.log(`${MN[map]} ур.${lv}: ` + Z.map((z, i) => `${T.forks[i].nm || i}: главная ${md(z.a)} с ×${z.a.length}, вторая ${md(z.b)} с ×${z.b.length} (расчёт выгоды ${T.forks[i].gain.toFixed(2)})`).join('; ') + `; у края ${(q.rub / 60).toFixed(1)} с из ${(q.n / 60).toFixed(0)}, аварий ${q.wr}, медленно ${(q.slow / 60).toFixed(1)} с, скачок ${q.jump.toFixed(1)} м, перепрыгнул остров ${q.hop}, ИИ ${(ai / k).toFixed(2)} мс`);
  }
}
