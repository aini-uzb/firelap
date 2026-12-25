// Из чего складывается кадр открытой карты: прячем материалы по одному и смотрим, на сколько легче стал мир. args: "время суток;метры через запятую". Через fps.ps1 -Js landgpu.js
(async () => {
  const g = __g, [tod, list] = (window.__args || '0;6600').split(';'), gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), wait = t => new Promise(q => setTimeout(q, t)), r = g.r, out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await wait(200);
  g.PF.start(0, 0);
  let on = 0, Q = []; const rr = r.render;
  r.render = function (s, c) { if (!on || s !== g.scene || c !== g.cam) return rr.call(r, s, c); const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); try { return rr.call(r, s, c); } finally { gl.endQuery(ext.TIME_ELAPSED_EXT); Q.push(q); } };
  const world = async () => { on = 1; Q = []; for (let i = 0; i < 30; i++) { g.draw(); gl.flush(); if (i % 6 == 5) await wait(4); } on = 0; for (const e = performance.now() + 1500; Q.length && performance.now() < e && !gl.getQueryParameter(Q[Q.length - 1], gl.QUERY_RESULT_AVAILABLE); ) await wait(4); const v = Q.map(q => { const x = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); return x; }).sort((a, b) => a - b); return v[Math.floor(v.length * 0.3)]; };
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
  for (const m of list.split(',')) {
    const P = g.P, s = +m; P.wr = null; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; g.riv.forEach((c, j) => { c.wr = null; c.dmg = 0; c.place(s + 10 + j * 9, ((j % 3) - 1) * 3.4); c.v = 45; }); g.cc.init = 0;
    for (let i = 0; i < 40; i++) { g.advance(1 / 60); g.draw(); }
    const H = {}; g.scene.traverse(o => { if (!o.isMesh || o._sk || !o.layers.mask) return; let p = o, car = 0; while (p) { if (g.views().some(v => v && v.root === p)) car = 1; p = p.parent; } const x = [].concat(o.material)[0], k = car ? 'машины' : o.customDepthMaterial && x.isShaderMaterial ? 'щиты теней' : (x.customProgramCacheKey?.() || x.type).slice(0, 14); (H[k] ||= []).push(o); });
    const L = [];
    for (const k in H) { const a = await world(), z = H[k].map(o => o.layers.mask); H[k].forEach(o => (o.layers.mask = 0)); const b = await world(); H[k].forEach((o, i) => (o.layers.mask = z[i])); const c = await world(); L.push([k, (a + c) / 2 - b]); }
    r.shadowMap.enabled = true; const all = await world(), v = r.shadowMap.render; r.shadowMap.render = () => {}; const ns = await world(); r.shadowMap.render = v;
    out.push(`${m} ${g.trk.zone(s).id}: мир ${all.toFixed(2)}, без теней ${ns.toFixed(2)}; ` + L.sort((a, b) => b[1] - a[1]).filter(q => Math.abs(q[1]) > 0.06).map(q => q[0] + ' ' + q[1].toFixed(2)).join(', '));
  }
  window.requestAnimationFrame = raf;
  return { ok: true, out };
})();
