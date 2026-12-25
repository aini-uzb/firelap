// Первый показ каждой способности: самый долгий кадр, какие программы и картинки появились. Два прохода: второй показывает, сколько стоит то же самое без первого раза
(async () => {
  const g = __g, gl = g.r.getContext(), out = [], raf = window.requestAnimationFrame; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0; g.OPT.wet = 0;
  window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 200)); g.PF.start(0, 0); g.post.size(1920, 1080, 4);
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = 0; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 60 * 12 && (g.st != 'race' || i < 540); i++) g.advance(1 / 60);
  for (let i = 0; i < 60; i++) { g.advance(1 / 60); g.draw(); }
  const names = () => new Set(g.r.info.programs.map(p => p.cacheKey + p.name)), P = g.P;
  for (let r = 0; r < 2; r++) { const L = [];
    for (let k = 0; k < (g.AR.drg ? 16 : 15); k++) { P.wr = null; P.dmg = 0.3; P.arm = [k]; g.riv.forEach((c, i) => { c.arm = []; c.fcd = 99; }); const p0 = names(), t0 = g.r.info.memory.textures; let ms = 0, a_ = 0, d_ = 0; g.AR.fire(P, 0);
      for (let i = 0; i < 26; i++) { const a = performance.now(); g.advance(1 / 60); const b = performance.now(); g.draw(); gl.finish(); const c = performance.now(); if (c - a > ms) { ms = c - a; a_ = b - a; d_ = c - b; } }
      const nw = [...names()].filter(q => !p0.has(q)).map(q => (q.match(/(ShaderMaterial|MeshPhysical|MeshStandard|MeshBasic|MeshDepth|customDepth|[A-Za-z]+Material)/) || [''])[0] + ' ' + q.length); L.push(`${k}: ${ms.toFixed(0)} (шаг ${a_.toFixed(0)}, кадр ${d_.toFixed(0)})${nw.length ? ' НОВЫЕ ' + nw.join('; ') : ''}${g.r.info.memory.textures - t0 ? ' картинок +' + (g.r.info.memory.textures - t0) : ''}`); await new Promise(q => setTimeout(q, 30)); }
    out.push('проход ' + r + ' | ' + L.join(' | ')); }
  // гибель
  for (let q = 0; q < 6; q++) { const c = g.riv[q % g.riv.length]; c.wr = null; c.dmg = 0; c.place(P.s + 14, 2); c.v = 40; for (let i = 0; i < 4; i++) { g.advance(1 / 60); g.draw(); } let ms = 0, at = 0; g.wreckCar(c, 5, [3, 2, 1], 1, [1, 4, 6, 14, 15, 13][q]); for (let i = 0; i < 60; i++) { const a = performance.now(); g.advance(1 / 60); g.draw(); gl.finish(); const e = performance.now() - a; if (e > ms) { ms = e; at = i; } } out.push('гибель ' + [1, 4, 6, 14, 15, 13][q] + ': ' + ms.toFixed(0) + ' мс на кадре ' + at); }
  window.requestAnimationFrame = raf; return { ok: true, out };
})();
