// Опыт: чего стоит часть шейдера. args: "метр;начало ключа материала". Через fps.ps1 -Js landexp.js
(async () => {
  const g = __g, [m, key] = (window.__args || '6600;imp').split(';'), gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), wait = t => new Promise(q => setTimeout(q, t)), r = g.r, out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await wait(200); g.PF.start(0, 0);
  let on = 0, Q = []; const rr = r.render;
  r.render = function (s, c) { if (!on || s !== g.scene || c !== g.cam) return rr.call(r, s, c); const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); try { return rr.call(r, s, c); } finally { gl.endQuery(ext.TIME_ELAPSED_EXT); Q.push(q); } };
  const world = async () => { on = 1; Q = []; for (let i = 0; i < 40; i++) { g.draw(); gl.flush(); if (i % 6 == 5) await wait(4); } on = 0; for (const e = performance.now() + 1500; Q.length && performance.now() < e && !gl.getQueryParameter(Q[Q.length - 1], gl.QUERY_RESULT_AVAILABLE); ) await wait(4); const v = Q.map(q => { const x = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); return x; }).sort((a, b) => a - b); return v[Math.floor(v.length * 0.3)].toFixed(2); };
  g.setCur(null); g.OPT.mode = 0; g.OPT.tod = 0; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
  const P = g.P, s = +m; P.wr = null; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; g.riv.forEach((c, j) => { c.wr = null; c.place(s + 10 + j * 9, 0); }); g.cc.init = 0; for (let i = 0; i < 40; i++) { g.advance(1 / 60); g.draw(); }
  const L = []; g.scene.traverse(o => { if (o.isMesh && o.layers.mask && ([].concat(o.material)[0].customProgramCacheKey?.() || '').startsWith(key)) L.push(o); });
  const M = [...new Set(L.map(o => o.material))], old = M.map(x => [x.onBeforeCompile, x.customProgramCacheKey]);
  let n = 0;
  const set = (f, pre) => { n++; M.forEach((x, i) => { x.onBeforeCompile = s => { old[i][0](s); if (f) f(s); }; const k = old[i][1].call(x) + 'x' + n; x.customProgramCacheKey = () => k; pre && pre(x); x.needsUpdate = true; }); };
  const cut = (w, c) => s => { if (!s.fragmentShader.includes(w)) out.push('нет места ' + w); s.fragmentShader = s.fragmentShader.replace(w, c); };
  const T = async (name, f, pre) => { set(f, pre); for (let i = 0; i < 6; i++) g.draw(); await wait(300); for (let i = 0; i < 6; i++) g.draw(); const a = await world(), b = await world(); out.push(name + ': ' + Math.min(a, b).toFixed(2)); };
  const z = L.map(o => o.layers.mask);
  await T('как есть');
  L.forEach(o => (o.layers.mask = 0)); out.push('спрятано: ' + (await world())); L.forEach((o, i) => (o.layers.mask = z[i]));
  await T('без света и наклона', cut('#include <normal_fragment_begin>', 'if(diffuseColor.a>-1.){gl_FragColor=vec4(diffuseColor.rgb,diffuseColor.a);return;}\n#include <normal_fragment_begin>'));
  await T('без отражений неба', s => { s.fragmentShader = '#undef USE_ENVMAP\n' + s.fragmentShader; });
  await T('без теней', cut('#include <lights_fragment_begin>', '#undef USE_SHADOWMAP\n#include <lights_fragment_begin>'));
  await T('без сглаженного края', null, x => (x.alphaToCoverage = false));
  M.forEach(x => (x.alphaToCoverage = true));
  await T('как есть');
  window.requestAnimationFrame = raf;
  return { ok: true, найдено: L.length, out };
})();
