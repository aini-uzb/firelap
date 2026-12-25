// Сколько стоит каждая часть окружения: в одном запуске по очереди рисуем кадр целиком и без неё. args: "времена суток;места;части через +: order порядок рисования, kit накладные детали, small мелкие детали, fac стены, trees дальние деревья, near ближние деревья, walk тротуар, road дорога, land земля, fence ограды, ground вся земля разом, an4 чёткость поверхностей под углом 4, kit0..kit3 слои накладных деталей"
(async () => {
  const g = __g, [tods, pl, parts] = (window.__args || '0;;order+kit').split(';'), gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), city = !!g.trk.free;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.9;
  const rnd = Math.random, wait = t => new Promise(q => setTimeout(q, t)); let sd = 1;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await wait(150); g.PF.start(0, 0);
  const key = o => o.material?.customProgramCacheKey?.() || '', all = []; g.W.group.traverse(o => o.isMesh && all.push(o));
  const pick = { kit: all.filter(o => /^block/.test(key(o))), small: all.filter(o => /^block/.test(key(o)) && !o.castShadow), fac: all.filter(o => /^cfac/.test(key(o))), trees: all.filter(o => /^imp/.test(key(o))), near: all.filter(o => /^(leaf|bark)/.test(key(o))), walk: all.filter(o => /^cwalk/.test(key(o))), road: all.filter(o => /^croad/.test(key(o))), kit0: all.filter(o => /^block/.test(key(o)) && o.userData.lod === 0), kit1: all.filter(o => /^block/.test(key(o)) && o.userData.lod === 1), kit2: all.filter(o => /^block/.test(key(o)) && o.userData.lod === 2), kit3: all.filter(o => /^block/.test(key(o)) && o.userData.lod === 3), land: all.filter(o => /^cground/.test(key(o))), fence: all.filter(o => /^fence/.test(key(o))), order: all.filter(o => o.renderOrder && o.renderOrder < 3) };
  const RO = pick.order.map(o => o.renderOrder), F = parts.split('+'), an = v => { const e = gl.getExtension('EXT_texture_filter_anisotropic'); for (const q of g.TXR?.K || []) q.t.forEach(t => { g.r.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, v || (q.k == 'g' ? 12 : 8)); }); g.r.state.unbindTexture(); },
    hide = (k, off) => { if (/^an/.test(k)) return an(off && +k.slice(2)); if (k == 'ground') return ['road', 'walk', 'land'].forEach(z => hide(z, off)); if (k == 'order') return pick.order.forEach((o, i) => (o.renderOrder = off ? 0 : RO[i])); for (const o of pick[k]) { if (off) { o._v = o.layers.mask; o.layers.mask = 0; } else o.layers.mask = o._v; } };
  const L = g.trk.L, U = (pl || (city ? '0.03,0.13,0.44,0.52,0.95' : '0.01,0.3,0.53,0.65,0.88')).split(',').map(Number), out = [], SUM = {};
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
    for (const u of U) {
      sd = 7 + ((u * 1000) | 0); Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
      const P = g.P, s = L * u; P.wr = null; P.dmg = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.arm = [];
      g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + 12 + i * 13, ((i % 3) - 1) * 3); c.v = 45; c.arm = []; c.fcd = 99; });
      g.cc.init = 0; g.post.first = true; for (let i = 0; i < 50; i++) { g.advance(1 / 60); g.draw(); if (i % 10 == 9) await wait(0); }
      Math.random = rnd; const A = { всё: [], ...Object.fromEntries(F.map(f => [f, []])) }, K = Object.keys(A);
      for (let i = 0; i < 12 * K.length * 6; i += 12) {
        const k = K[(i / 12) % K.length], Q = []; if (k != 'всё') hide(k, 1);
        for (let j = 0; j < 12; j++) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); g.draw(); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); Q.push(q); }
        if (k != 'всё') hide(k, 0);
        for (const e = performance.now() + 1500; performance.now() < e && !gl.getQueryParameter(Q[11], gl.QUERY_RESULT_AVAILABLE); ) await wait(4);
        const bad = gl.getParameter(ext.GPU_DISJOINT_EXT); Q.forEach((q, j) => { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!bad && v > 0.05 && i >= 12 * K.length && j > 2) A[k].push(v); });
      }
      const m = Object.fromEntries(K.map(k => [k, A[k].sort((x, y) => x - y)[(A[k].length * 0.3) | 0]])); for (const k of K) SUM[k] = (SUM[k] || 0) + m[k];
      out.push(`время ${t} место ${u}: ` + K.map(k => `${k == 'всё' ? k : 'без ' + k} ${m[k].toFixed(2)}`).join(', '));
    }
  }
  window.requestAnimationFrame = raf; const n = out.length; return { ok: true, out: [...out, 'СРЕДНЕЕ ' + Object.entries(SUM).map(([k, v]) => `${k == 'всё' ? k : 'без ' + k} ${(v / n).toFixed(3)}`).join(', ')] };
})();
