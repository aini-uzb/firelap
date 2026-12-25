// Цена каждой части слоя эффектов на застывших кадрах боя, мс видеокарты при 1920x1080. args: "время суток"
(async () => {
  const g = __g, gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), wait = t => new Promise(q => setTimeout(q, t)), out = [], X = g.FXL, rnd = Math.random; let sd = 9;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await wait(200);
  g.PF.start(0, 0); g.post.size(1920, 1080, 4);
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +(window.__args || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet();
  for (let i = 0; i < 60 * 12 && (g.st != 'race' || i < 540); i++) g.advance(1 / 60);
  Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
  const L = g.trk.L, run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); g.riv.forEach(c => { c.arm = []; c.fcd = 99; }); g.advance(1 / 60); g.draw(); } };
  const put = u => { const P = g.P, s = L * u; P.wr = null; P.dmg = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.arm = []; g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.sh = c.com = c.fan = 0; c.place(s + 11 + i * 9, ((i % 3) - 1) * 3.4); c.v = 45; }); g.cc.init = 0; g.post.first = true; run(30); };
  const fire = (c, k, b = 0) => { c.arm = [k]; g.AR.fire(c, b); };
  const S = {
    'взрыв рядом': () => { put(0.06); g.wreckCar(g.riv[0], 5, [3, 2, 1], 1, 1); run(9); },
    'дым после взрыва': () => { put(0.28); g.wreckCar(g.riv[0], 5, [3, 2, 1], 1, 12); run(34); },
    'бой: таран, рой, комета, щит, гроза': () => { put(0.5); fire(g.riv[1], 5); fire(g.riv[2], 12); fire(g.P, 7, 1); fire(g.riv[3], 11, 1); fire(g.riv[4], 1, 1); run(8); fire(g.P, 1); fire(g.riv[0], 6); run(8); },
    'воронка и заслон': () => { put(0.72); fire(g.riv[0], 8); fire(g.riv[2], 14); run(60); },
    'занос и нитро': () => { put(0.84); window.__nos = 2; run(26); window.__nos = 0; },
  };
  const parts = { 'всё': null, 'без слоя': 'x', 'свет': ['lt'], 'преломление': ['dm'], 'спрайты': ['sm'], 'искры': ['km'], 'ленты': ['rm'], 'оболочки': 'sh', 'линии': ['rl'], 'значки': 'im' };
  const time = async (n, set) => { const A = []; for (let i = 0; i < n; i += 10) { const Q = []; for (let k = 0; k < 10; k++) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); set(); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); Q.push(q); } for (const e = performance.now() + 1500; performance.now() < e && !gl.getQueryParameter(Q[9], gl.QUERY_RESULT_AVAILABLE); ) await wait(3); const bad = gl.getParameter(ext.GPU_DISJOINT_EXT); for (const q of Q) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!bad && i) A.push(v); } } A.sort((a, b) => a - b); return A[(A.length * 0.25) | 0]; };
  for (const n in S) {
    S[n](); g.draw(); const R0 = X.render, cam = g.cam, V = X.scene.children, own = new Set([X.lt, X.dm, X.sm, X.km, X.rm, X.rl, g.AR.im]);
    // сам слой без остальной картинки: рисуем его ещё раз поверх того же кадра
    const once = part => () => { const vis = V.map(o => o.visible), rr = g.r.render; g.r.render = function (s, c) { if (s === X.scene) { V.forEach((o, i) => { const k = part === null ? 1 : part === 'x' ? 0 : part === 'sh' ? !own.has(o) : part === 'im' ? o === g.AR.im : part.some(p => X[p] === o); if (!k) o.visible = false; }); } return rr.call(this, s, c); }; R0.call(X, cam); g.r.render = rr; V.forEach((o, i) => (o.visible = vis[i])); };
    const r = {}; for (const p in parts) r[p] = +(await time(50, once(parts[p]))).toFixed(2);
    const e = r['без слоя']; out.push(n + ': всего ' + r['всё'] + ' (копия кадра и вход ' + e + ') ' + Object.entries(r).slice(2).map(([k, v]) => k + ' ' + Math.max(0, v - e).toFixed(2)).join(', ') + `; спрайтов ${X.sm.geometry.instanceCount}, пятен света ${X.lt.geometry.instanceCount}, преломлений ${X.dm.geometry.instanceCount}, точек лент ${X.nr}`);
  }
  // процессор: шаг и сборка
  { put(0.5); let a = 0, b = 0, n = 0; const U = g.VX.update.bind(g.VX), R0 = X.render.bind(X); g.VX.update = (...q) => { const t = performance.now(); U(...q); a += performance.now() - t; }; X.render = c => { const t = performance.now(); R0(c); b += performance.now() - t; n++; }; for (let k = 0; k < 300; k++) { if (k % 15 == 3) fire(g.riv[k % 7], [1, 2, 11, 7, 12, 6, 0, 13][(k / 15 | 0) % 8], k & 1); if (k % 70 == 40) g.wreckCar(g.riv[(k / 70 | 0) % 7], 5, [3, 2, 1], 1, 1); g.advance(1 / 60); g.draw(); } out.push(`процессор на кадр: шаг эффектов ${(a / n).toFixed(2)}, сборка и отправка ${(b / n).toFixed(2)} мс`); }
  Math.random = rnd; window.requestAnimationFrame = raf; g.OPT.kc = 1; delete window.__nos;
  return { ok: true, out };
})();
