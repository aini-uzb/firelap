// Сколько процессора берёт кадр в настоящей гонке с боем, ступени по очереди. «Чистый счёт» это секунды процессора самой игры (все её потоки): занятый чужим компьютер его почти не портит; «по часам» портит.
// args: "время суток;погода;ступени;сколько кругов очереди;имя профиля, если нужен". Через check\fps.ps1 -Js cpu.js
(async () => {
  const g = __g, [tod, wet, lv, rep, prof] = (window.__args || '0;0;3;4').split(';'), w = t => new Promise(q => setTimeout(q, t)), PF = g.PF, R = {}, LV = String(lv).split(','), av = a => a.reduce((p, q) => p + q, 0) / (a.length || 1), q = (a, k) => [...a].sort((x, y) => x - y)[Math.floor(a.length * k)] || 0;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.95;
  let on = null; PF.frame = (raw, cpu) => { if (on) { on.c.push(cpu); on.d.push(raw * 1000); } };
  // отрисовка: от начала прохода мира до конца приборов; остальное в кадре это шаг игры
  const pr = g.post.render, hd = g.HU.draw; let t0 = 0; g.post.render = function (...a) { t0 = performance.now(); return pr.apply(this, a); }; g.HU.draw = function (...a) { const v = hd.apply(this, a); if (on) on.r.push(performance.now() - t0); return v; };
  g.OPT.wet = +(wet || 0); g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.wetSet(); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
  for (const l of LV) R[l] = { c: [], d: [], r: [], u: {}, f: 0, n: 0, t: 0 };
  let n = 0;
  for (let k = 0; k < +(rep || 4); k++) for (const l of LV) {
    PF.start(+l, 0); await w(500); const pf = prof && !k && l == LV[0]; if (pf) await snap('prof:start');
    const u0 = await snap('use'); on = R[l]; const f0 = on.d.length, e = performance.now() + (pf ? 6000 : 2500);
    while (performance.now() < e) { await w(650); g.P.arm = [[0, 6, 11, 2, 1, 7, 12][n++ % 7]]; g.AR.fire(g.P, 0); on.n++; on.t += g.r.info.render.calls; }
    const u1 = await snap('use'), o = on; on = null; o.f += o.d.length - f0; for (const p of ['Tab', 'GPU']) o.u[p] = (o.u[p] || 0) + (u1.find(e => e[0] == p)?.[1] || 0) - (u0.find(e => e[0] == p)?.[1] || 0);
    if (pf) await snap('prof:' + prof);
  }
  const o = {}; for (const l of LV) { const e = R[l]; o['ступень ' + l] = `ЧИСТЫЙ СЧЁТ НА КАДР: страница ${((e.u.Tab / e.f) * 1000).toFixed(2)} мс, видеопоток ${((e.u.GPU / e.f) * 1000).toFixed(2)} мс, вызовов ${Math.round(e.t / e.n)}; по часам: код кадра ${av(e.c).toFixed(2)} мс (середина ${q(e.c, 0.5).toFixed(2)}, хуже 5% ${q(e.c, 0.95).toFixed(1)}), картинка ${av(e.r).toFixed(2)} (середина ${q(e.r, 0.5).toFixed(2)}), кадров ${Math.round(1000 / av(e.d))}`; }
  return { ok: true, качество: g.OPT.q, ...o };
})();
