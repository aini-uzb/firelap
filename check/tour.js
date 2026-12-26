// Гонка глазами игрока: с приборами, соперниками и оружием, кадр каждые N секунд. args: "приставка;сколько кадров;через сколько секунд;код машины;время суток;погода"
(async () => {
  const { g, w, say, end, args } = (await import('./check/qa_lib.js')).qa(); const [p = 'tour', n = 8, dt = 6, car = '', tod = 0, wet = 0] = args;
  window.__noin = 1; window.__auto = 0.95; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  if (car) { const i = g.CARS.findIndex(c => c.id == car); g.OPT.have = [car]; await g.need?.(i); g.pickCar(i); }
  g.OPT.mode = 0; g.OPT.laps = 1; g.OPT.tod = +tod; g.OPT.wet = +wet; g.todSet?.(); g.start(); for (let i = 0; i < 60; i++) { g.advance(1 / 60); if (i % 6 == 0) { g.draw(); await w(8); } }
  for (let k = 0; k < +n; k++) {
    for (let i = 0; i < +dt * 60; i++) { g.advance(1 / 60); if (i % 5 == 0) { g.draw(); await w(4); } if (g.AR && i % 170 == 80 && g.P.arm?.length) g.AR.fire(g.P, 0); }
    g.draw(); await snap(`check/shots/${p}_${k}.jpg`); say(`${k}: ${g.st}, ${Math.round(g.P.dist || 0)} м, ${Math.round((g.P.v || g.P.speed || 0) * 3.6)} км/ч, место ${g.place?.() ?? ''}`);
  }
  return end();
})();
