// Меткость соперников в настоящей сухой гонке: сколько выстрелов дошло до цели, по уровням и способностям.
//   node --import ./tools/phys/reg.mjs tools/phys/metko.mjs '{"map":[0,2],"lv":[0,1,2,3],"seeds":[1,2,3],"sec":90}'
// Попал: удар по тому, в кого целились (для ловушек по любому). Отбит: щит, встречный выстрел или сетка. Остальное промах
import { load } from './race.mjs';
import { N } from './boj.mjs';
const A = JSON.parse(process.argv[2] || '{}'), T0 = {};
const AIMED = [0, 1, 2, 4, 6, 8, 10, 11, 12, 13, 14, 15];
for (const map of [].concat(A.map ?? 0)) {
  const R = load(map, { car: 'C', up: 8 }), { AR, P } = R, hk = AR.hk, S = R.S;
  for (const lv of [].concat(A.lv ?? [0, 1, 2, 3])) {
    const C = [], K = [], own = new Map();
    let me = 0;
    for (const seed of [].concat(A.seeds ?? [1])) {
      const h = { shot: hk.shot, hit: hk.hit, wave: hk.wave, holeHit: hk.holeHit, ice: hk.ice, block: hk.block, stop: hk.stop };
      const last = (c, k) => { for (let i = C.length - 1; i >= 0; i--) if (C[i].c === c && C[i].k == k && C[i].seed == seed) return C[i]; };
      const mark = (by, k, c, how, ct) => { const q = (ct && C.find(z => z.ct === ct)) || last(by, k); if (q) (q[how] = (q[how] || 0) + 1), how == 'hit' && (q.tg === c || !q.tg) && (q.on = 1); };
      const cast0 = AR.cast;
      AR.cast = function (c, f, n, L) { const ct = cast0.call(this, c, f, n, L); AR.lastCt = ct; return ct; };
      hk.shot = function (c, k, tg, b) { if (k >= 0 && c !== P) C.push({ c, k, tg: AIMED.includes(k) ? tg : null, b, t: R.t, seed, lv, me: tg === P || (!tg && 0), ct: AR.lastCt, D: tg ? Math.hypot(tg.x - c.x, tg.z - c.z) : 0 }); return h.shot.call(this, c, k, tg, b); };
      hk.hit = function (c, k, by, p) { if (by !== P) mark(by, p.vk ?? k, c, 'hit', p.ct); return h.hit.call(this, c, k, by, p); };
      hk.wave = function (c, by, ...a) { if (by !== P) mark(by, 6, c, 'hit'); return h.wave.call(this, c, by, ...a); };
      hk.holeHit = function (c, z) { if (z.c !== P) mark(z.c, 8, c, 'hit'); return h.holeHit.call(this, c, z); };
      hk.ice = function (c, by, z) { if (by !== P) mark(by, 10, c, 'hit'); return h.ice.call(this, c, by, z); };
      // щит цели: чей снаряд, не знаем, берём последний выстрел этого вида
      hk.block = function (c, k) { for (let i = C.length - 1; i >= 0; i--) if (C[i].k == k && C[i].seed == seed && R.t - C[i].t < 5 && C[i].c !== c) { C[i].blk = 1; break; } return h.block.call(this, c, k); };
      hk.stop = function (e, ...z) { for (const q of [e?.a, e?.b, e?.p, e?.o]) if (q?.ct) { const r = C.find(z => z.ct === q.ct); if (r) r.stop = 1; } return h.stop?.call(this, e, ...z); };
      R.start({ sec: 90, arm: 1, tr: 1, pace: 0.95, ...A, map: undefined, lvl: lv, seed });
      const pk = (A.sec ?? 90) * 60;
      for (let i = 0; i < pk && !R.end; i++) { R.step(1 / 60); if (S.st != 'race') break; }
      Object.assign(hk, h); AR.cast = cast0;
    }
    const pc = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '-');
    const T = k => C.filter(q => k == null || q.k == k);
    const row = AIMED.map(k => { const L = T(k), on = L.filter(q => q.hit).length, st = L.filter(q => !q.hit && (q.blk || q.stop)).length; const m = L.length - st; T0[lv] ||= {}; const z = (T0[lv][k] ||= [0, 0, 0]); z[0] += on; z[1] += L.length; z[2] += st; return `${N[k]} ${on}/${m}${st ? '+' + st : ''}`; });
    const mL = C.filter(q => q.tg === P), mo = mL.filter(q => q.on).length, ms = mL.filter(q => !q.on && (q.blk || q.stop)).length;
    const z = (T0[lv].me ||= [0, 0, 0]); z[0] += mo; z[1] += mL.length; z[2] += ms;
    console.log(`карта ${map} ур.${lv}: ${row.join('  ')}; в меня ${mo}/${mL.length - ms}+${ms}`);
    if (A.look) for (const q of C.filter(q => !q.hit && !q.blk && !q.stop && (A.look === 1 || q.k == A.look - 2))) console.log('  мимо', N[q.k], q.b ? 'назад' : 'вперёд', 'в', q.tg === P ? 'меня' : q.tg?.name, 'с', q.D.toFixed(0), 'м, t', q.t.toFixed(1));
  }
}
const SHOT = [0, 1, 2, 11, 13, 15], TRAP = [4, 6, 8, 10, 12, 14], s3 = (z, L) => L.reduce((a, k) => a.map((v, i) => v + (z[k]?.[i] || 0)), [0, 0, 0]), f = ([a, b, c]) => `${a}/${b - c} = ${b - c ? Math.round((a / (b - c)) * 100) : 0}%`;
for (const lv in T0) console.log(`ИТОГО ур.${lv}: снаряды ${f(s3(T0[lv], SHOT))}, ловушки и волны ${f(s3(T0[lv], TRAP))}, в меня ${f(T0[lv].me)}`);
