// Чем кончаются выстрелы игрока в целых сухих гонках: дошёл, закрылись щитом, погасили в воздухе, мимо. По уровням и способностям.
//   node --import ./tools/phys/reg.mjs tools/phys/moi.mjs '{"map":[0,2],"lv":[0,3],"seeds":[1,2],"sec":80}'
import { load } from './race.mjs';
import { N } from './boj.mjs';
const A = JSON.parse(process.argv[2] || '{}'), Z = {}, KS = [0, 1, 2, 11, 13, 15, 12];
for (const map of [].concat(A.map ?? 0)) {
  const R = load(map, { car: 'C', up: 8 }), { AR, P } = R, hk = AR.hk, S = R.S;
  for (const lv of [].concat(A.lv ?? [0, 1, 2, 3])) for (const seed of [].concat(A.seeds ?? [1])) {
    const h0 = { ...hk }, C = []; let on = null, t1 = 3, ki = seed;
    const mine = by => by === P && on;
    hk.hit = function (c, k, by, p) { if (mine(by)) on.hit++; return h0.hit.call(this, c, k, by, p); };
    hk.block = function (c, k, ...a) { if (c !== P && on && on.k == k) on.blk++; return h0.block.call(this, c, k, ...a); };
    hk.stop = function (e, ...z) { for (const q of [e.a, e.b]) if (q?.c === P && q.kd != null && q.kd < 2 && on) { on.stop++; const o = q === e.a ? e.b : e.a; on.by = o.tx != null ? 'сетка' : o.R != null && o.did ? 'волна' : 'выстрел'; } return h0.stop?.call(this, e, ...z); };
    R.start({ sec: 90, arm: 1, tr: 1, pace: 0.97, ...A, map: undefined, lvl: lv, seed });
    for (let i = 0; i < (A.sec ?? 80) * 60 && !R.end; i++) {
      R.step(1 / 60); if (S.st != 'race') break;
      if (R.t > t1 && !P.wr && !P.emp) {
        const k = KS[ki % KS.length], tg = k < 3 ? AR.tgt(P, k, 0) : AR.aim(P, 0, { 11: 220, 13: 110, 15: 230, 12: 70 }[k], k == 13 ? 0.2 : 0.5);
        if (tg && Math.hypot(tg.x - P.x, tg.z - P.z) < 260) { ki++; t1 = R.t + 4.5; C.push((on = { k, hit: 0, blk: 0, stop: 0, D: Math.hypot(tg.x - P.x, tg.z - P.z) })); P.arm = [k]; P.sct = 0; P.mag = k ? 0 : 1; AR.fire(P, 0); P.arm = []; }
      }
    }
    Object.assign(hk, h0);
    for (const q of C) { const z = ((Z[lv] ||= {})[q.k] ||= { n: 0, hit: 0, blk: 0, stop: 0, miss: 0, by: {} }); z.n++; if (q.hit) z.hit++; else if (q.blk) z.blk++; else if (q.stop) z.stop++, (z.by[q.by] = (z.by[q.by] || 0) + 1); else z.miss++; }
  }
}
for (const lv in Z) { const s = { n: 0, hit: 0, blk: 0, stop: 0, miss: 0 }; for (const k in Z[lv]) for (const f in s) s[f] += Z[lv][k][f]; console.log(`ур.${lv}: выстрелов ${s.n}, дошло ${s.hit} (${Math.round((s.hit / s.n) * 100)}%), щит ${s.blk}, погасили ${s.stop}, мимо ${s.miss} | ` + Object.entries(Z[lv]).map(([k, z]) => `${N[k]} ${z.hit}/${z.n}${z.blk ? ' щит ' + z.blk : ''}${z.stop ? ' погасили ' + z.stop + ' ' + JSON.stringify(z.by) : ''}`).join(', ')); }
