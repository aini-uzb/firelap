// Датчик снарядов: всё, о чём предупредил, попало, и всё, что попало, было с предупреждением.
// args: "уровни;секунд;ведёт автопилот 0..1;щит и рывки 0/1;1 = погоня;1 = игрок отбивается: на предупреждение отвечает Сеткой, Волной, выстрелом или Щитом (AR.canStop)"
(async () => {
  const { g, w, run, say, bad, yes, end, args } = (await import('./check/qa_lib.js')).qa(); window.__noin = 1; g.OPT.kc = 0; g.OPT.rv = 7; g.OPT.laps = 9; g.OPT.wet = 0; g.OPT.tr = 1;
  const S = +args[1] || 80, med = L => (L = L.slice().sort((a, b) => a - b))[L.length >> 1] ?? 0;
  for (const lv of (args[0] || '1,2,3').split(',').map(Number)) {
    window.__auto = +(args[2] || 0.97); g.OPT.lvl = lv; g.OPT.mode = args[4] == '1' ? 6 : 0; g.setCur(null); g.start(); run(14, () => g.st == 'race');
    const P = g.P, AR = g.AR, hk = AR.hk, W = new Map(), hits = []; let t = 0, cost = 0, peak = 0, fr = 0;
    const near = (o, k, q) => { // какая тревога была об этом ударе
      let b = null; for (const [j, a] of W) if ((q && j === q) || (!q && a.k == k && (a.live || t - a.t1 < 0.25))) if (!b || a.t1 > b.t1) b = a; return b; };
    const ev = (c, k, q) => { if (c !== P) return; const a = near(c, k, W.has(q?.qj) ? q.qj : W.has(q) ? q : null); hits.push({ k, t, lead: a ? t - a.t0 : 0, a, d: q && q.x != null ? Math.hypot(q.x - P.x, q.z - P.z) : 0 }); if (a) a.hit = t; };
    const O = { hit: hk.hit, wave: hk.wave, holeHit: hk.holeHit, block: hk.block }; hk.hit = function (c, k, by, p) { ev(c, p?.vk ?? k, p); return O.hit.call(this, c, k, by, p); }; hk.wave = function (c, ...a) { ev(c, 6); return O.wave.call(this, c, ...a); }; hk.holeHit = function (c, z) { ev(c, 8, z); return O.holeHit.call(this, c, z); };
    const st0 = AR.wn.step; AR.wn.step = function (...a) { const x = performance.now(), r = st0.apply(this, a), d = performance.now() - x; cost += d; peak = Math.max(peak, d); fr++; return r; };
    const err = []; let shown = 0;
    let def = 0, dn = 0, seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, how = {};
    for (let i = 0; i < S * 60; i++) {
      if (args[5] == '1' && t > def && AR.threats.length && !P.wr) { // отбиться тем, что выпало
        const j0 = AR.threats[0].j, q = AR.shots.find(p => p.qj === j0) || j0, keep = P.arm; P.arm = [[14, 6, 5, 0, 9][Math.floor(rnd() * 5)]]; const c = q.hp > 0 && q.v ? AR.canStop(P, q).find(c => c.now) : null; if (c) { P.sct = 0; P.mag = 1; AR.fire(P, c.back, c.by == 'выстрел' ? q.c : undefined); def = t + 1.2; dn++; how[c.by] = (how[c.by] || 0) + 1; } P.arm = keep;
      }
      g.advance(1 / 60); t += 1 / 60; const now = new Set();
      for (const q of AR.threats) { now.add(q.j); let a = W.get(q.j); if (!a) W.set(q.j, (a = { k: q.k, t0: t, t1: t, live: 1, L: [], tm: 0 })); a.t1 = t; a.live = 1; a.tm += 1 / 60; a.L.push([t, q.t]); a.x = Math.hypot(q.x - P.x, q.z - P.z); a.belt = q.j.d1 != null && q.j.hit !== 0 && !!q.j.hit; }
      for (const [j, a] of W) if (j.d1 != null && j.hit) a.belt = 1; // цепь с шипами: наехал, это не ложная
      if (AR.threats.length) shown++;
      for (const [j, a] of W) if (!now.has(j) && a.live) { a.live = 0; a.why = P.wr ? 'разбит' : P.sh > 0 ? 'щит' : P.ghost > 0 ? 'фантом' : AR.evs.some(e => [e.a, e.b].some(q => (q === j || q.qj === j) && q.hp <= 0)) ? 'погашен' : !AR.shots.includes(j) && a.k < 3 ? 'снаряда нет' : 'передумал'; a.at = a.L.at(-1)[1]; }
      if (i % 200 == 0) await w(0);
    }
    Object.assign(hk, O); AR.wn.step = st0;
    const A = [...W.values()].filter(a => !a.live), ok = A.filter(a => a.hit), no = A.filter(a => !a.hit && !/разбит|щит|фантом|погашен/.test(a.why) && !a.belt), H = hits, miss = H.filter(h => !h.a || h.lead < 0.12);
    for (const a of ok) for (const [q, p] of a.L) if (Math.abs(a.hit - q - 0.5) < 0.05) err.push(Math.abs(p - (a.hit - q)));
    const by = L => Object.entries(L.reduce((o, a) => ((o[a.k] = (o[a.k] || 0) + 1), o), {})).map(([k, n]) => k + ':' + n).join(' ');
    say(`уровень ${lv}: ударов ${H.length} (${by(H)}), предупреждений ${A.length}, из них попало ${ok.length}, ложных ${no.length} (${by(no)}), горело ${Math.round((shown / S / 60) * 100)}% времени`);
    say(`без предупреждения ${miss.length} (${by(miss)}); за сколько предупреждает: обычно ${med(ok.map(a => a.hit - a.t0)).toFixed(2)} с, минимум ${Math.min(...ok.map(a => a.hit - a.t0), 9).toFixed(2)}; ошибка времени за полсекунды до удара ${med(err).toFixed(3)} с; ложные горели ${no.map(a => a.k + ' ' + a.tm.toFixed(2) + 'с ' + a.why + ' за ' + a.at.toFixed(2) + ' в ' + Math.round(a.x) + 'м').join(' | ')}`);
    if (args[5] == '1') { const gone = A.filter(a => !a.hit && /погашен|щит|фантом/.test(a.why)); say(`отбивался ${dn} раз (${Object.entries(how).map(q => q.join(' ')).join(', ')}): предупреждение → защита ${gone.length}, из них погашено в воздухе ${gone.filter(a => a.why == 'погашен').length}; предупреждение → попадание ${ok.length}`); }
    say('пропущенные: ' + miss.map(h => `${h.k} на ${h.t.toFixed(1)}с тревога ${h.lead.toFixed(2)}`).join(' | ')); say(`цена ${(cost / fr).toFixed(3)} мс на кадр, самый дорогой ${peak.toFixed(2)} мс`);
    yes(`уровень ${lv}: ложных не больше 8%`, no.length <= Math.max(1, A.length * 0.08), no.length + ' из ' + A.length); yes(`уровень ${lv}: пропущенных не больше 8%`, miss.length <= Math.max(1, H.length * 0.08), miss.length + ' из ' + H.length);
  }
  return end();
})();
