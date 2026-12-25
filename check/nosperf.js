// Цена нитро, лент и указателей в мс видеокарты при 1920x1080: один и тот же застывший кадр рисуется то с ними, то без них. Запуск через fps.ps1 -Js nosperf.js. args: "времена суток;погода"
(async () => {
  const g = __g, [tods, wet] = (window.__args || '03;0').split(';'), gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), wait = t => new Promise(q => setTimeout(q, t)), out = [], X = g.FXL, F = g.VX.nf, rnd = Math.random;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await wait(200); g.PF.start(0, 0); g.post.size(1920, 1080, 4);
  let sd = 9; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
  const T = g.trk, L = T.L, med = A => { A.sort((a, b) => a - b); return A[(A.length * 0.3) | 0]; };
  const run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); g.riv.forEach(c => { c.arm = []; c.fcd = 99; }); g.advance(1 / 60); g.draw(); } };
  const put = (s, gap) => { const P = g.P; P.wr = null; P.dmg = 0; P.nos = 1; P.nx = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.arm = []; g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.sh = c.com = c.fan = 0; c.place(s + gap + i * gap * 0.7, ((i % 3) - 1) * 3.4); c.v = 45; }); g.cc.init = 0; g.post.first = true; run(24); };
  // чередуем: с частью и без неё, по 60 пар
  const pair = async (a, b) => { const A = [[], []]; for (let r = 0; r < 12; r++) { const Q = []; for (let i = 0; i < 10; i++) { const k = (i + r) & 1, q = gl.createQuery(); (k ? b : a)(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); X.render(g.cam); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); Q.push([q, k]); } for (const e = performance.now() + 1500; performance.now() < e && !gl.getQueryParameter(Q[9][0], gl.QUERY_RESULT_AVAILABLE); ) await wait(3); const bad = gl.getParameter(ext.GPU_DISJOINT_EXT); Q.forEach(([q, k], i) => { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!bad && i) A[k].push(v); }); } return [med(A[0]), med(A[1])]; };
  const whole = async (a, b) => { const A = [[], []]; for (let r = 0; r < 14; r++) { const Q = []; for (let i = 0; i < 10; i++) { const k = (i + r) & 1, q = gl.createQuery(); (k ? b : a)(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); g.draw(); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); Q.push([q, k]); } for (const e = performance.now() + 2500; performance.now() < e && !gl.getQueryParameter(Q[9][0], gl.QUERY_RESULT_AVAILABLE); ) await wait(3); const bad = gl.getParameter(ext.GPU_DISJOINT_EXT); Q.forEach(([q, k], i) => { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!bad && i) A[k].push(v); }); } return [med(A[0]), med(A[1])]; };
  const pre = X.pre;
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.OPT.wet = +(wet || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 60 * 12 && (g.st != 'race' || i < 540); i++) g.advance(1 / 60);
    for (const [nm, m, all] of [['своё двойное', 2, 0], ['своё обычное', 1, 0], ['все восемь рядом', 2, 1]]) {
      put(L * 0.3, all ? 7 : 400); window.__nos = m; run(26, () => { if (all) g.riv.forEach((c, i) => { c.nosT = 1; c.n2 = i & 1; }); }); window.__nos = 0; g.draw();
      const on = [F.jm, F.gm, F.rm], keep = on.map(o => o.visible), r = [nm]; X.pre = cam => {}; // застывший кадр: пересобирать нечего
      const show = L_ => () => on.forEach((o, i) => (o.visible = keep[i] && L_.includes(i)));
      for (const [n, W] of [['всё', []], ['струи', [1, 2]], ['блеск', [0, 2]], ['ленты', [0, 1]]]) { const [a, b] = await pair(show([0, 1, 2]), show(W)); r.push(n + ' ' + Math.max(0, a - b).toFixed(3)); }
      X.pre = pre; show([0, 1, 2])(); out.push(`время ${t}, ${r.join(', ')}; струй ${F.nj}, машин ${F.ng}, точек лент ${F.nr}`); run(8);
    }
    // процессор: сборка
    { put(L * 0.3, 9); let s = 0, n = 0; X.pre = c => { const a = performance.now(); pre(c); s += performance.now() - a; n++; }; window.__nos = 2; run(60, () => g.riv.forEach(c => { c.nosT = 1; c.n2 = 1; })); window.__nos = 0; X.pre = pre; out.push(`время ${t}, процессор: сборка нитро восьми машин ${(s / n).toFixed(3)} мс`); }
    if (g.SG) for (const j of [3, 17, 30]) { const c = g.SG.C[j % g.SG.C.length]; put((c.s0 - 30 + L) % L, 400); const m = g.SG.m, sh = g.SG.show; g.SG.show = () => {}; const [a, b] = await whole(() => (m.visible = true), () => (m.visible = false)); g.SG.show = sh; m.visible = true; out.push(`время ${t}, указатели у поворота ${j}: весь кадр ${a.toFixed(2)}, без них ${b.toFixed(2)}, разница ${(a - b).toFixed(3)}`); }
  }
  Math.random = rnd; window.requestAnimationFrame = raf; delete window.__nos; g.OPT.kc = 1; return { ok: true, out };
})();
