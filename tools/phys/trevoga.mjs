// Датчик «в тебя летит» в целых сухих гонках: сколько ударов было без предупреждения и сколько тревог оказались ложными.
//   node --import ./tools/phys/reg.mjs tools/phys/trevoga.mjs '{"map":[0,2],"lv":[0,3],"seeds":[1,2],"sec":90,"look":1}'
import { load } from './race.mjs';
import { N } from './boj.mjs';
const A = JSON.parse(process.argv[2] || '{}'), T0 = {};
const med = L => (L = L.slice().sort((a, b) => a - b))[L.length >> 1] ?? 0;
for (const map of [].concat(A.map ?? 0)) {
  const R = load(map, { car: 'C', up: 8 }), { AR, P } = R, hk = AR.hk, S = R.S;
  for (const lv of [].concat(A.lv ?? [0, 1, 2, 3])) {
    const Z = (T0[lv] ||= { hit: 0, miss: 0, al: 0, no: 0, lead: [], kn: {}, km: {}, ga: 0, gn: 0, gk: {} });
    for (const seed of [].concat(A.seeds ?? [1])) {
      const W = new Map(), hits = [], h0 = { ...hk };
      const near = (k, q) => { let b = null; for (const [j, a] of W) if ((q && j === q) || (!q && a.k == k && (a.live || R.t - a.t1 < 0.25))) if (!b || a.t1 > b.t1) b = a; return b; };
      const ev = (c, k, q) => { if (c !== P) return; const a = near(k, W.has(q?.qj) ? q.qj : W.has(q) ? q : null); hits.push({ k, t: R.t, lead: a ? R.t - a.t0 : 0, a, er: q?.er, g: q?.ct }); if (a) a.hit = R.t; };
      hk.hit = function (c, k, by, p) { ev(c, p?.vk ?? k, p); return h0.hit.call(this, c, k, by, p); };
      let hz = null; // воронка схлопнулась: толчок от неё это удар воронки, а не Волны
      hk.holeEnd = function (z) { hz = z; h0.holeEnd.call(this, z); hz = null; };
      hk.wave = function (c, by, ...a) { hz ? ev(c, 8, hz) : ev(c, 6); return h0.wave.call(this, c, by, ...a); };
      hk.holeHit = function (c, z) { ev(c, 8, z); return h0.holeHit.call(this, c, z); };
      hk.block = function (c, k, ...a) { if (c === P) ev(c, k); return h0.block.call(this, c, k, ...a); };
      R.start({ sec: 90, arm: 1, tr: 1, pace: 0.97, ...A, map: undefined, lvl: lv, seed });
      for (let i = 0; i < (A.sec ?? 90) * 60 && !R.end; i++) {
        R.step(1 / 60); if (S.st != 'race') break;
        const now = new Set();
        for (const p of AR.shots) { const a = W.get(p) || (p.qj && W.get(p.qj)); if (a) a.min = Math.min(a.min ?? 1e9, Math.hypot(p.x - P.x, p.z - P.z)); }
        for (const q of AR.threats) { now.add(q.j); let a = W.get(q.j); if (!a) W.set(q.j, (a = { k: q.k, t0: R.t, live: 1, tm: 0 })); a.t1 = R.t; a.live = 1; a.tm += 1 / 60; a.last = q.t; a.D = Math.hypot(q.x - P.x, q.z - P.z); a.j = q.j; a.g ??= q.j.ct || (q.k == 7 ? 'гроза ' + q.j.c.name + Math.round(R.t / 4) : q.j); }
        for (const [j, a] of W) if (!now.has(j) && a.live) { a.live = 0; a.dead = !!(j.dead || j.hp <= 0) || (j.k != null && j.h != null && !AR.shots.includes(j) && !AR.shots.some(s => s.qj === j)); a.why = P.wr ? 'разбит' : P.sh > 0 ? 'щит' : P.ghost > 0 ? 'фантом' : AR.evs.some(e => [e.a, e.b].some(q => (q === j || q.qj === j) && q.hp <= 0)) ? 'погашен' : a.dead ? 'снаряда нет' : 'передумал'; a.info = { er: j.er, win: j.win, fr: j.fr, tg: j.tg === P ? 'я' : j.tg?.name, hx: j.hx?.name ?? j.hx, near: Math.min(...S.riv.filter(c => !c.wr).map(c => Math.hypot(c.x - P.x, c.z - P.z))).toFixed(1), em: P.emp > 0, alt: (P.alt || 0).toFixed(1), v: Math.round(P.speed) }; }
      }
      Object.assign(hk, h0);
      const L = [...W.values()].filter(a => !a.live), no = L.filter(a => !a.hit && !/разбит|щит|фантом|погашен/.test(a.why)), miss = hits.filter(h => !h.a || h.lead < 0.12);
      Z.hit += hits.length; Z.miss += miss.length; Z.al += L.length; Z.no += no.length; Z.by = (Z.by || 0) + no.filter(a => a.min < 7).length; // снаряд прошёл впритирку: тревога была по делу
      Z.lead.push(...L.filter(a => a.hit).map(a => a.hit - a.t0));
      for (const a of no) Z.kn[N[a.k]] = (Z.kn[N[a.k]] || 0) + 1;
      for (const a of miss) Z.km[N[a.k]] = (Z.km[N[a.k]] || 0) + 1;
      // залп целиком: Рой это шесть ракет, Гроза несколько кругов. Ложная атака та, от которой не долетело ничего
      const G = Map.groupBy(L, a => a.g);
      for (const [, B] of G) { Z.ga++; if (B.every(a => no.includes(a))) Z.gn++, (Z.gk[N[B[0].k]] = (Z.gk[N[B[0].k]] || 0) + 1); }
      Z.gm = (Z.gm || 0) + miss.filter(h => !h.g || ![...W.values()].some(a => a.g === h.g && a.t0 < h.t - 0.12)).length;
      if (A.look) { for (const a of no) console.log(` ложная карта ${map} ур.${lv} зерно ${seed} ${N[a.k]} горела ${a.tm.toFixed(2)} с, ${a.why} за ${a.last.toFixed(2)} с в ${a.D.toFixed(1)} м, t ${a.t1.toFixed(1)}, ближе всего ${a.min?.toFixed(1)}`, JSON.stringify(a.info)); for (const a of miss) console.log(` без предупреждения карта ${map} ур.${lv} зерно ${seed} ${N[a.k]} t ${a.t.toFixed(1)}, тревога за ${a.lead.toFixed(2)}`, a.er ?? ''); }
    }
  }
}
for (const lv in T0) { const z = T0[lv]; console.log(`ур.${lv}: ударов ${z.hit}, без предупреждения ${z.miss} ${JSON.stringify(z.km)}; тревог ${z.al}, ложных ${z.no} ${JSON.stringify(z.kn)}, из них снаряд прошёл ближе 7 м: ${z.by}; обычно за ${med(z.lead).toFixed(2)} с; атак с тревогой ${z.ga}, ударов совсем без тревоги о залпе ${z.gm}, впустую ${z.gn} (${Math.round((z.gn / Math.max(1, z.ga)) * 100)}%) ${JSON.stringify(z.gk)}`); }
