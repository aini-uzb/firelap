// Снимки гонки. args: "время суток;приставка"
(async () => {
  const g = __g, [tod, p] = (window.__args || '3;race').split(';'), w = t => new Promise(q => setTimeout(q, t)), out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.95;
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 2; g.OPT.tod = +tod; g.pickCar(0); g.start(); g.setCur(null); g.todSet();
  await w(300); await snap(`check/shots/${p}_start.png`);
  for (let i = 0; i < 60 * 9; i++) g.advance(1 / 60);
  await w(700); await snap(`check/shots/${p}_1.png`);
  for (let i = 0; i < 60 * 14; i++) g.advance(1 / 60);
  g.P.arm = [1, 7, 11]; await w(600); g.AR.fire(g.P, 0); await w(260); await snap(`check/shots/${p}_2.png`);
  for (let i = 0; i < 60 * 12; i++) g.advance(1 / 60);
  await w(500); await snap(`check/shots/${p}_3.png`);
  return { ok: true, out: [g.st, Math.round(g.P.dist)] };
})();
