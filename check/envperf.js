// Цена окружения: время видеокарты и процессора на кадр в одинаковых местах, чтобы сравнить «до» и «после».
// Запускать через check\fps.ps1 -Js envperf.js -Arg "времена суток;места через запятую (доля круга)". Меньше четверти замеров быстрее показанного: случайные помехи отсеяны
(async () => {
  const g = __g, [tods, pl] = (window.__args || '03').split(';'), gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), city = !!g.trk.free;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.9;
  const rnd = Math.random, wait = t => new Promise(q => setTimeout(q, t)); let sd = 1;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await wait(150); g.PF.start(0, 0);
  const L = g.trk.L, out = [], U = (pl || (city ? '0.03,0.13,0.27,0.36,0.44,0.52,0.75,0.95' : '0.01,0.14,0.3,0.46,0.53,0.65,0.77,0.88')).split(',').map(Number), S = { g: 0, c: 0 };
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.pickCar(0); g.start(); g.setCur(null); g.todSet();
    for (let i = 0; i < 300; i++) g.advance(1 / 60);
    for (const u of U) {
      sd = 7 + ((u * 1000) | 0); Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
      const P = g.P, s = L * u; P.wr = null; P.dmg = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.arm = [];
      g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + 12 + i * 13, ((i % 3) - 1) * 3); c.v = 45; c.arm = []; c.fcd = 99; });
      g.cc.init = 0; g.post.first = true; for (let i = 0; i < 50; i++) { g.advance(1 / 60); g.draw(); if (i % 10 == 9) await wait(0); }
      Math.random = rnd; const A = [], C = [];
      for (let i = 0; i < 132; i += 12) {
        const Q = [];
        for (let k = 0; k < 12; k++) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); const a = performance.now(); g.draw(); if (i > 35) C.push(performance.now() - a); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); Q.push(q); }
        for (const e = performance.now() + 1500; performance.now() < e && !gl.getQueryParameter(Q[11], gl.QUERY_RESULT_AVAILABLE); ) await wait(4);
        const bad = gl.getParameter(ext.GPU_DISJOINT_EXT); for (const q of Q) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!bad && v > 0.05 && i > 35) A.push(v); }
      }
      const pc = a => a.sort((x, y) => x - y)[(a.length * 0.2) | 0] || 0, a = pc(A), c = pc(C); S.g += a; S.c += c; g.r.info.reset(); g.draw();
      out.push(`время ${t} место ${u}: карта ${a.toFixed(2)} процессор ${c.toFixed(2)} вызовов ${g.r.info.render.calls} треуг ${Math.round(g.r.info.render.triangles / 1000)}т`);
    }
  }
  window.requestAnimationFrame = raf; const n = out.length;
  return { ok: true, out: [...out, `СРЕДНЕЕ карта ${(S.g / n).toFixed(3)} мс, процессор ${(S.c / n).toFixed(3)} мс`], сборка: Math.round(window.__tw) };
})();
