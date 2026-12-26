// Рисунок и регуляторы переживают запись, пересборку машины и передачу другу: все 15 рисунков на каждой машине. args: "коды|all"
(async () => {
  const g = __g, ids = (window.__args || 'all').split(';')[0], w = t => new Promise(q => setTimeout(q, t)), U = await import('./ui2.js'), L = await import('./livery.js'), out = [], res = {}; let bad = 0;
  window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); const raf = window.requestAnimationFrame, A = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off && (ids == 'all' || ids.split(' ').includes(c.id))); g.OPT.have = A.map(([c]) => c.id);
  const see = v => { const p = v.lvU.lvP.value; return JSON.stringify([v.lv.value.x, v.lc.value.getHex(), +p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3), +((p.w * 180) / Math.PI).toFixed(2), v.lvU.lvQ.value.x]); };
  for (const [c, i] of A) {
    if (!(await g.need(i))) { out.push(c.id + ': НЕ ЗАГРУЗИЛАСЬ'); bad++; continue; }
    g.pickCar(i); window.requestAnimationFrame = () => 0; await w(10); const R = (res[c.id] = []);
    for (let k = 1; k < 16; k++) {
      const t = { lk: k, lc: 0x102030 + k * 0x050709, ls: 0.6 + (k % 5) * 0.25, lz: -0.6 + (k % 7) * 0.2, ly: -0.15 + (k % 4) * 0.1, la: -40 + (k % 6) * 15, lm: k & 1, lw: k % 3 ? 1 : 0 }, q = (f, d) => (L.can(k, f) ? +t[f].toFixed(3) : d);
      const want = JSON.stringify([k, t.lc, q('ls', 1), q('lz', 0), q('ly', 0), +q('la', 0).toFixed(2), L.can(k, 'lm') ? t.lm : 1]), er = [];
      g.OPT.sty[c.id] = { ...t }; g.UX.save(); const s = JSON.parse(localStorage.getItem('pk_opt2')).sty[c.id]; if (Object.keys(t).some(f => s[f] !== t[f])) er.push('запись'); g.OPT.sty[c.id] = s; g.UX.restyle(); if (see(g.pv) !== want) er.push(`машина ${see(g.pv)} вместо ${want}`);
      g.pv.livery(0, 0); U.wear(g.pv, c, { ...U.DEF, ...U.unpackSty(JSON.parse(JSON.stringify(U.packSty({ ...U.DEF, ...s })))) }); if (see(g.pv) !== want) er.push(`у друга ${see(g.pv)}`);
      if (g.pv.g.pat && g.pv.p1.map) er.push('поверх заводской раскраски');
      R.push(er.length ? er.join('; ') : 'OK'); if (er.length) bad++;
    }
    g.OPT.sty[c.id] = { lk: 7, lc: 0xffffff, ls: 1.4 }; g.UX.rebuild(); await w(10); if (g.pv.lv.value.x !== 7 || Math.abs(g.pv.lvU.lvP.value.x - 1.4) > 1e-3) { out.push(c.id + ': пересборка потеряла рисунок'); bad++; }
    delete g.OPT.sty[c.id]; g.UX.save(); window.requestAnimationFrame = raf; const e = R.filter(q => q != 'OK'); out.push(`${c.id}: ${e.length ? 'ПЛОХО ' + e.slice(0, 2).join(' | ') : '15 из 15'}`); await w(5);
  }
  return { ok: !bad, bad, out, res };
})();
