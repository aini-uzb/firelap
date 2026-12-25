// Сколько стоит густой бой: вокруг семь соперников, каждые 0.3 с кто-то стреляет, гибнут и горят. args: "времена суток;секунд;лишний вес (1 чередовать слой эффектов включён и выключен)"
// Отвечает: видеокарта и процессор на кадр (середина и худшие 5%), самый долгий кадр при первом выстреле каждой способности
(async () => {
  const g = __g, [tods, sec, ab] = (window.__args || '03;8;1').split(';'), gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), wait = t => new Promise(q => setTimeout(q, t));
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0;
  const raf = window.requestAnimationFrame, rnd = Math.random, mc = new MessageChannel(); let go = null, sd = 1; mc.port1.onmessage = () => go?.();
  const next = () => new Promise(q => { go = q; mc.port2.postMessage(0); });
  window.requestAnimationFrame = () => 0; await wait(200);
  g.PF.start(0, 0); g.post.size(1920, 1080, 4);
  const pc = (a, k) => { a = [...a].sort((x, y) => x - y); return a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * k))].toFixed(2) : null; }, av = a => +(a.reduce((x, y) => x + y, 0) / (a.length || 1)).toFixed(2), out = [];
  const prog = () => g.r.info.programs.length;
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.pickCar(0); g.start(); g.setCur(null); g.todSet();
    for (let i = 0; i < 60 * 12 && (g.st != 'race' || i < 540); i++) g.advance(1 / 60);
    sd = 5; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
    // первый выстрел: не собирает ли движок шейдеры и не грузит ли картинки посреди боя
    const first = [], p0 = prog(), tx0 = g.r.info.memory.textures;
    for (let i = 0; i < 30; i++) { g.advance(1 / 60); g.draw(); }
    for (let k = 0; k < 15; k++) { const P = g.P; P.wr = null; P.dmg = 0.3; P.arm = [k]; let m = 0; g.AR.fire(P, 0); for (let i = 0; i < 6; i++) { const a = performance.now(); g.advance(1 / 60); g.draw(); gl.finish(); m = Math.max(m, performance.now() - a); } first.push(+m.toFixed(0)); await next(); }
    { const c = g.riv[0]; const a = performance.now(); g.wreckCar(c, 5, [3, 2, 1], 1, 1); g.advance(1 / 60); g.draw(); gl.finish(); first.push('взрыв ' + (performance.now() - a).toFixed(0)); }
    out.push(`время ${t}: первый выстрел 0..14, мс кадра: ${first.join(' ')}; новых шейдеров ${prog() - p0}, картинок ${g.r.info.memory.textures - tx0}`);
    const G = [[], []], C = [[], []], N = (+sec || 8) * 60, L = g.trk.L; let Q = [], shots = 0;
    for (let i = 0; i < N; i++) {
      const P = g.P;
      if (i % 240 == 0) { const s = L * (0.06 + ((i / 240) % 4) * 0.22); P.wr = null; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; g.riv.forEach((c, j) => { c.wr = null; c.dmg = 0; c.place(s + 10 + j * 9, ((j % 3) - 1) * 3.4); c.v = 45; }); g.cc.init = 0; g.post.first = true; }
      P.dmg = 0.2; if (i % 18 == 5) { const L_ = [P, ...g.riv].filter(c => !c.wr && !c.out && !c.hid), c = L_[shots % L_.length], k = [1, 11, 7, 12, 2, 0, 6, 13, 8, 4, 14, 5, 10, 9][shots++ % 14]; if (c) { c.arm = [k]; g.AR.fire(c, shots & 1 && c === P ? 0 : k == 4 ? 0 : shots % 3 == 0 ? 1 : 0); } }
      if (i % 90 == 60) { const c = g.riv[(i / 90 | 0) % g.riv.length]; if (!c.wr) g.wreckCar(c, 5, [3, 2, 1], 1, [1, 12, 2, 8][(i / 90 | 0) % 4]); }
      const u = ab == 1 && g.FXL ? ((i & 3) % 3 ? 1 : 0) : 0; let off = 0;
      const a = performance.now(); g.advance(1 / 60);
      if (u) { off = g.FXL.render; g.FXL.render = () => {}; }
      const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); g.draw(); gl.endQuery(ext.TIME_ELAPSED_EXT); const c1 = performance.now() - a; gl.flush(); if (u) delete g.FXL.render;
      if (i > 40) C[u].push(c1); Q.push([q, u, i > 40]);
      if (Q.length == 12) { for (const e = performance.now() + 1500; performance.now() < e && !gl.getQueryParameter(Q[11][0], gl.QUERY_RESULT_AVAILABLE); ) await wait(3); const bad = gl.getParameter(ext.GPU_DISJOINT_EXT); for (const [q, u, k] of Q) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!bad && k && v > 0.05) G[u].push(v); } Q = []; }
    }
    Math.random = rnd;
    out.push(`время ${t}: видеокарта середина ${pc(G[0], 0.5)}, четверть ${pc(G[0], 0.25)}, худшие 5% ${pc(G[0], 0.95)}; процессор середина ${pc(C[0], 0.5)}, худшие 5% ${pc(C[0], 0.95)}` + (G[1].length ? ` | без слоя: видеокарта ${pc(G[1], 0.5)}, четверть ${pc(G[1], 0.25)}, процессор ${pc(C[1], 0.5)}` : ''));
  }
  window.requestAnimationFrame = raf; g.OPT.kc = 1;
  return { ok: true, out };
})();
