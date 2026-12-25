// Сколько видеокарты стоит каждая часть кадра, 1920x1080. args: "времена суток;уровень 0..6;качество из настроек 0..3 (страница перезагрузится)". Запускать через check\fps.ps1 -Js gpu.js
(async () => {
  const g = __g, [tods, lv, qu] = (window.__args || '03;0').split(';'); if (qu && g.OPT.q != +qu) { localStorage.setItem('pk_opt2', JSON.stringify({ ...JSON.parse(localStorage.getItem('pk_opt2') || '{}'), q: +qu })); setTimeout(() => location.reload(), 80); return { next: window.__args }; }
  const gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), wait = t => new Promise(q => setTimeout(q, t)), r = g.r, post = g.post, out = [];
  if (!ext) return { ok: false, out: ['видеокарта не сообщает своё время'] };
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame, rnd = Math.random; window.requestAnimationFrame = () => 0; await wait(200);
  g.PF.start(+(lv || 0), 0); if (!qu) post.size(1920, 1080, post.rt.samples);
  let want = '', Q = [], open = 0;
  const T = (k, f) => { if (want !== k || open) return f(); const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); open = 1; try { return f(); } finally { gl.endQuery(ext.TIME_ELAPSED_EXT); open = 0; Q.push(q); } };
  const mats = Object.fromEntries(['down', 'up', 'ex', 'ao', 'aob', 'sha', 'ssr', 'srb', 'fin', 'aa'].map(k => [k, post[k]])), rr = r.render, sr = r.shadowMap.render, ps = post.pass;
  r.render = function (s, c) { return s === g.scene ? T(c === g.cam ? 'мир с тенями' : 'отражение', () => rr.call(r, s, c)) : rr.call(r, s, c); };
  r.shadowMap.render = function (...a) { return a[2] !== g.cam ? sr.apply(this, a) : T('тени', () => sr.apply(this, a)); };
  post.pass = function (m, rt) { const k = Object.keys(mats).find(k => mats[k] === m); return T('проход ' + k, () => ps.call(post, m, rt)); };
  const fr = g.FXL.render; g.FXL.render = function (c) { return T('эффекты', () => fr.call(this, c)); };
  const med = a => { a = [...a].sort((x, y) => x - y); return a.length ? a[Math.floor(a.length * 0.3)] : 0; };
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 540; i++) g.advance(1 / 60);
    let sd = 7; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
    const P = g.P, L = g.trk.L; P.wr = null; P.place(L * 0.36, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; g.riv.forEach((c, j) => { c.wr = null; c.dmg = 0; c.place(L * 0.36 + 10 + j * 9, ((j % 3) - 1) * 3.4); c.v = 45; }); g.cc.init = 0;
    for (let i = 0; i < 60; i++) { g.advance(1 / 60); g.draw(); }
    const K = ['весь кадр', 'мир с тенями', 'тени', 'отражение', 'эффекты', ...Object.keys(mats).map(k => 'проход ' + k)], R = {};
    for (let rep = 0; rep < 3; rep++) for (const k of K) {
      want = k; Q = []; const N = k == 'отражение' ? 90 : 36;
      for (let i = 0; i < N; i++) { T('весь кадр', () => g.draw()); gl.flush(); if (i % 6 == 5) await wait(4); }
      want = ''; for (const e = performance.now() + 1500; Q.length && performance.now() < e && !gl.getQueryParameter(Q[Q.length - 1], gl.QUERY_RESULT_AVAILABLE); ) await wait(4);
      const bad = gl.getParameter(ext.GPU_DISJOINT_EXT), n = Q.length / N, v = Q.map(q => { const x = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); return x; }); if (!bad && v.length) (R[k] ||= []).push([med(v), n]);
    }
    // чего стоят части мира: прячем по одной и смотрим, на сколько легче стал кадр
    const H = {}; g.scene.traverse(o => { if (!o.isMesh || o._sk) return; let p = o, w = 'прочее'; while (p) { if (p === g.W.group) { w = 'город'; break; } if (g.views().some(v => v && v.root === p)) { w = 'машины'; break; } p = p.parent; } if (w == 'город') { const k = o.material.customProgramCacheKey?.() || ''; w = /^croad|^cwalk|^cground|^rd/.test(k) ? 'дорога' : /^facade|^trim/.test(k) ? 'дома' : /leaf|hedge|tuft|imp|bark/.test(k) ? 'зелень' : 'город: мелочь'; } (H[w] ||= []).push(o); });
    const world = async () => { want = 'мир с тенями'; Q = []; for (let i = 0; i < 36; i++) { g.draw(); gl.flush(); if (i % 6 == 5) await wait(4); } want = ''; for (const e = performance.now() + 1500; Q.length && performance.now() < e && !gl.getQueryParameter(Q[Q.length - 1], gl.QUERY_RESULT_AVAILABLE); ) await wait(4); return med(Q.map(q => { const x = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); return x; })); };
    const parts = []; for (const k in H) { const a = await world(), m = H[k].map(o => o.layers.mask); H[k].forEach(o => (o.layers.mask = 0)); const b = await world(); H[k].forEach((o, i) => (o.layers.mask = m[i])); const c = await world(); parts.push(`${k} ${((a + c) / 2 - b).toFixed(2)}`); }
    Math.random = rnd;
    out.push('время ' + t + ', части мира, мс: ' + parts.join(', '));
    out.push(`время ${t}: ` + K.filter(k => R[k]).map(k => { const b = R[k].sort((a, b) => a[0] - b[0])[0]; return `${k} ${(b[0] * (k == 'отражение' ? 1 : b[1])).toFixed(2)}${b[1] != 1 ? ' (x' + b[1].toFixed(1) + ')' : ''}`; }).join(', '));
  }
  window.requestAnimationFrame = raf;
  out.push('качество ' + g.OPT.q + ', уровень ' + g.PF.q + ', кадр ' + post.rt.width + 'x' + post.rt.height + ', сглаживание ' + post.rt.samples + ', вызовов ' + g.r.info.render.calls);
  return { ok: true, out };
})();
