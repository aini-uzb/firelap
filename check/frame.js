// Цена кода кадра без чужих помех: в одних и тех же местах считаем по 240 кадров подряд тройками и берём лучшие тройки: занятый компьютер только прибавляет время, нижняя часть замеров остаётся честной.
// args: "время суток;погода;ступени через запятую;места". Шаг игры (физика, соперники, оружие, приборы) и отрисовка (команды видеокарте) отдельно. Пятое слово: имя профиля процессора второго места
(async () => {
  const g = __g, [tod, wet, lv, pl, prof] = (window.__args || '0;0;3;').split(';'), wait = t => new Promise(q => setTimeout(q, t)), N = () => performance.now(), out = [], S = {}, raf = window.requestAnimationFrame, gl = g.r.getContext();
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.9; window.requestAnimationFrame = () => 0; await wait(200);
  g.OPT.wet = +(wet || 0); g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +(tod || 0); g.wetSet(); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
  const lo = a => { a = [...a].sort((x, y) => x - y); const n = Math.max(1, Math.round(a.length * 0.2)); return a.slice(0, n).reduce((p, q) => p + q, 0) / n; }, U = (pl || '0.03,0.44,0.7,0.95').split(',').map(Number);
  for (const l of String(lv).split(',')) for (const u of U) {
    g.PF.start(+l, 0); const s = g.trk.L * u, P = g.P; P.wr = null; P.dmg = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + 12 + i * 13, ((i % 3) - 1) * 3); c.v = 45; });
    g.cc.init = 0; for (let i = 0; i < 40; i++) { g.advance(1 / 60); g.draw(); if (i % 8 == 7) await wait(0); }
    if (prof && u == U[1]) await snap('prof:start');
    const A = [], D = []; let calls = 0;
    for (let i = 0; i < 80; i++) { let a = 0, d = 0; for (let k = 0; k < 3; k++) { const t0 = N(); g.advance(1 / 60); const t1 = N(); g.r.info.reset(); g.draw(); const t2 = N(); a += t1 - t0; d += t2 - t1; calls += g.r.info.render.calls; } A.push(a / 3); D.push(d / 3); /* очередь команд видеокарте должна опустеть, иначе в отрисовку попадает ожидание */ const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (const e = N() + 400; N() < e && gl.getSyncParameter(f, gl.SYNC_STATUS) != gl.SIGNALED; ) await wait(2); gl.deleteSync(f); await wait(4); }
    if (prof && u == U[1]) await snap('prof:' + prof);
    const a = lo(A), d = lo(D); out.push(`ступень ${l} место ${u}: шаг ${a.toFixed(2)}, отрисовка ${d.toFixed(2)}, вызовов ${Math.round(calls / 240)}`); (S[l] ||= []).push([a, d, calls / 240]);
  }
  window.requestAnimationFrame = raf; const av = (L, k) => L.reduce((p, e) => p + e[k], 0) / L.length;
  return { ok: true, качество: g.OPT.q, места: out, ...Object.fromEntries(Object.entries(S).map(([l, L]) => ['ступень ' + l, `код кадра ${(av(L, 0) + av(L, 1)).toFixed(2)} мс: шаг ${av(L, 0).toFixed(2)}, отрисовка ${av(L, 1).toFixed(2)}, вызовов ${Math.round(av(L, 2))}`])) };
})();
