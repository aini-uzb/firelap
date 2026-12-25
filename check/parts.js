// Какие предметы города дают вызовы видеокарты: по материалам и видам, в среднем по кругу. args: "время суток;сколько мест"
(async () => {
  const g = __g, [tod, n] = (window.__args || '3;24').split(';').map(Number), r = g.r; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.95;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 200));
  g.setCur(null); g.OPT.mode = 0; g.OPT.tod = tod; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 500; i++) g.advance(1 / 60);
  const V = g.views(), S = {}, own = new Map(), who = o => { if (own.has(o)) return own.get(o); let p = o, n = 'прочее'; while (p) { const i = V.findIndex(v => v && v.root === p); if (i >= 0) { n = i ? 'соперник' : 'игрок'; break; } if (p === g.W.group) { n = 'город'; break; } if (p === g.FXL?.scene) { n = 'эффекты'; break; } p = p.parent; } own.set(o, n); return n; };
  const mid = new Map(), nm = m => { if (!mid.has(m)) mid.set(m, (m.customProgramCacheKey?.() || '').slice(0, 14) + '#' + m.id); return mid.get(m); };
  let on = 0, sh = 0; const rb = r.renderBufferDirect, sm = r.shadowMap.render; r.shadowMap.render = function (...a) { sh++; try { return sm.apply(this, a); } finally { sh--; } };
  r.renderBufferDirect = function (c, s, ge, m, o, gr) { if (on && c !== g.post.cam) { const w = sh ? (c.right > 100 ? 'тень2' : 'тень1') : c === g.cam ? 'мир' : 'отр', k = who(o) + ' ' + nm(o.material) + ' ' + (o.isInstancedMesh ? 'i' : 'm') + (o.material.transparent ? ' прозр' : '') + (o.userData.k ? ' ' + o.userData.k : ''), e = ((S[w] ||= {})[k] ||= [0, 0]); e[0]++; e[1] += ((ge.index ? ge.index.count : ge.attributes.position?.count || 0) / 3) * (o.isInstancedMesh ? o.count : ge.instanceCount || 1); } return rb.call(this, c, s, ge, m, o, gr); };
  const P = g.P, L = g.trk.L; let fr = 0;
  for (let q = 0; q < n; q++) { const s = (L * q) / n; P.wr = null; P.dmg = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 40; P.vz = Math.cos(P.yaw) * 40; g.riv.forEach((c, j) => { c.wr = null; c.dmg = 0; c.place(s + 10 + j * 11, ((j % 3) - 1) * 3.2); c.v = 40; }); g.cc.init = 0; for (let i = 0; i < 12; i++) { on = i > 3; if (on) fr++; g.advance(1 / 60); g.draw(); } }
  const tot = {}; for (const k of ['Mesh', 'всего']) tot[k] = 0; const cnt = {}; g.scene.traverse(o => { const w = who(o); cnt[w] = (cnt[w] || 0) + 1; }); let vis = {}; g.scene.traverseVisible(o => { const w = who(o); vis[w] = (vis[w] || 0) + 1; });
  window.requestAnimationFrame = raf;
  return { ok: true, предметов_в_сцене: cnt, видимых: vis, ...Object.fromEntries(Object.entries(S).map(([w, o]) => [w, ['ВСЕГО ' + (Object.values(o).reduce((a, e) => a + e[0], 0) / fr).toFixed(1), ...Object.entries(o).sort((a, b) => b[1][0] - a[1][0]).slice(0, w == 'мир' ? 90 : 40).map(([k, e]) => `${(e[0] / fr).toFixed(2)}  ${(e[1] / fr / 1000).toFixed(1)}т  ${k}`)]])) };
})();
