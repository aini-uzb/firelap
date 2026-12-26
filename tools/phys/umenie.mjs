// Глава 11: умения соперников с умом. Считает в настоящих заездах, когда и зачем нажато каждое умение.
//   node --import ./tools/phys/reg.mjs tools/phys/umenie.mjs '{"map":[0,1],"lv":[1,2,3],"seeds":[1,2],"sec":80}'
import { load, race } from './race.mjs';
const A = { map: [0], lv: [1, 2, 3], seeds: [1, 2], sec: 80, arm: 1, tr: 1, laps: 9, ...JSON.parse(process.argv[2] || '{}') };
const pc = (a, b) => (b ? ((a / b) * 100).toFixed(0) + '%' : '-');
for (const map of [].concat(A.map)) {
  const R = load(map, {}), T = R.trk, L = T.L, w = g => (g > L / 2 ? g - L : g < -L / 2 ? g + L : g);
  if (!globalThis.__names) { globalThis.__names = R.S.ARMS.map(a => a.n); console.log(R.S.ARMS.map((a, i) => i + ' ' + a.n).join(', ')); }
  for (const lv of A.lv) {
    const K = {}, q = { sh: 0, shHit: 0, ph: 0, phT: 0, nar: 0, boostNo: 0, shThreat: 0, mine: 0, mineNo: 0, swarmSh: 0, swarm: 0, boost: 0, boostTurn: 0, me: 0, bots: 0, hitSh: 0, blk: 0, thr: 0, thrA: 0 };
    for (const s of A.seeds) {
      const hk = R.AR.hk, f0 = R.AR.fire, own = Object.hasOwn(R.AR, 'fire'), open = [];
      R.AR.fire = function (c, back, tg, ...z) {
        const j = z[0] ?? 0, k = c.arm?.[j], thr = this.shots.some(p => p.tg === c && p.c !== c), ok = f0.call(this, c, back, tg, ...z);
        if (ok !== false && c !== R.P && k != null) {
          K[k] = (K[k] || 0) + 1;
          const all = [R.P, ...R.S.riv], near = all.filter(o => o !== c && !o.wr && !o.out).map(o => [w(o.s - c.s), o]);
          if (tg === R.P) q.me++; else if (tg) q.bots++;
          if (k == 5) { q.sh++; if (thr) q.shThreat++; open.push({ c, t: R.t, h: 0 }); }
          if (k == 4 || k == 10 || k == 14) { q.mine++; const i = Math.floor(c.s / T.ds) % T.N; if (R.AR.tight?.(c)) q.nar++; if (back && !near.some(([g]) => g < -2 && g > -140)) q.mineNo++; }
          if (k == 11) { q.swarm++; if (tg && tg.sh > 0.3) q.swarmSh++; }
          if (k == 12) { q.boost++; if (c.clr < 1.6) q.boostTurn++; if (!near.some(([g]) => g > 4 && g < 160)) q.boostNo++; }
          if (k == 9) { q.ph++; if (thr) q.phT++; }
        }
        return ok;
      };
      const bk = hk.block; hk.block = function (c, k) { if (c !== R.P) { q.blk++; const o = open.findLast(o => o.c === c); if (o) o.h++; } return bk.call(this, c, k); };
      race(R, { ...A, map: undefined, lv: undefined, lvl: lv, seed: s });
      hk.block = bk; if (own) R.AR.fire = f0; else delete R.AR.fire;
      q.shHit += open.filter(o => o.h).length;
    }
    console.log(`${['город', 'лес', 'побережье', 'каньон', 'марина', 'арка', 'озеро', 'перевал', 'серпантин', 'мотель', 'ташкент', 'фаны', 'порт', 'горизонт'][map]} ур.${lv}: применено ${JSON.stringify(K)}; щит ${q.sh}: под снаряд ${pc(q.shThreat, q.sh)}, пригодился ${pc(q.shHit, q.sh)}; фантом ${q.ph}: под снаряд ${pc(q.phT, q.ph)}; ловушка ${q.mine}: на узком ${pc(q.nar, q.mine)}, назад, а там никого ${q.mineNo}; комета ${q.boost}: перед поворотом ${q.boostTurn}, впереди никого ${q.boostNo}; рой ${q.swarm}, в чужой щит ${q.swarmSh}; в меня ${q.me}, друг в друга ${q.bots}`);
  }
}
