// Сколько вызовов отрисовки даёт каждая часть сцены в обычном кадре гонки
(async () => {
  const g = __g, w = t => new Promise(q => setTimeout(q, t)); localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.95;
  g.setCur(null); g.OPT.mode = 0; g.OPT.tod = 3; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 700; i++) g.advance(1 / 60); await w(1200);
  const V = g.views(), C = {}, D = {}; let cur = null, tot = 0;
  g.scene.traverse(o => { if (!o.isMesh && !o.isPoints && !o.isLine) return; let p = o, n = 'прочее ' + o.type + ' ' + (o.name || o.geometry.type); while (p) { const i = V.findIndex(v => v && v.root === p); if (i >= 0) { n = i ? 'соперник ' + i : 'игрок'; break; } if (p === g.W.group) { n = 'город'; break; } p = p.parent; }
    const f = o.onBeforeRender; o.onBeforeRender = function (r, s, c, ...a) { if (c === g.cam && s === g.scene) { C[n] = (C[n] || 0) + 1; tot++; if (n == 'игрок') { const k = (o.userData.k || '?'); D[k] = (D[k] || 0) + 1; } } return f.call(this, r, s, c, ...a); }; });
  const f0 = g.r.info.render.frame; C.x = 0; for (const k in C) delete C[k]; for (const k in D) delete D[k]; tot = 0; g.advance(1 / 60); g.draw();
  return { ok: true, всего: tot, части: Object.entries(C).sort((a, b) => b[1] - a[1]).slice(0, 18), игрок: Object.entries(D).sort((a, b) => b[1] - a[1]).map(e => e.join(' ')).join(', ') };
})();
