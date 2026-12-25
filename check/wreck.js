// Чего стоит гибель машины: сам разлёт, следующий шаг и отрисовка. args: "сколько раз;имя профиля"
(async () => {
  const g = __g, [n, pr] = (window.__args || '24;').split(';'), N = () => performance.now(), gl = g.r.getContext(), A = [], B = [], C = [], D = [], raf = window.requestAnimationFrame; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0;
  window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 200));
  g.setCur(null); g.OPT.mode = 0; g.OPT.tod = 0; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 540; i++) g.advance(1 / 60); for (let i = 0; i < 30; i++) { g.advance(1 / 60); g.draw(); }
  if (pr) await snap('prof:start');
  for (let k = 0; k < +n; k++) {
    const c = g.riv[k % g.riv.length], P = g.P; P.wr = null; P.dmg = 0; if (c.wr || c.out) { c.wr = null; g.views()[c.vi + 1].repair(); } c.dmg = 0; c.place(P.s + 14, 2); c.v = 40;
    for (let i = 0; i < 4; i++) { g.advance(1 / 60); g.draw(); }
    const c0 = g.r.info.render.calls; g.r.info.reset(); g.draw(); const base = g.r.info.render.calls; let t = N(); g.wreckCar(c, 5, [3, 2, 1], 1, [1, 12, 2, 8][k % 4]); A.push(N() - t); t = N(); g.advance(1 / 60); B.push(N() - t); t = N(); g.r.info.reset(); g.draw(); C.push(N() - t); D.push([base, g.r.info.render.calls]);
    for (let i = 0; i < 50; i++) { g.advance(1 / 60); g.draw(); if (i % 10 == 9) await new Promise(q => setTimeout(q, 0)); }
  }
  if (pr) await snap('prof:' + pr);
  window.requestAnimationFrame = raf; const f = a => a.map(v => v.toFixed(1)).join(' ');
  return { ok: true, разлёт: f(A), шаг: f(B), кадр: f(C), вызовов_до_и_после: D.map(d => d.join('→')).join(' ') };
})();
