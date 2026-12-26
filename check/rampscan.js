// Какие трамплины карты годятся для съёмки: пускаем машину с разгона, пишем высоту и чем кончилось
(async () => {
  const { g, w, say, run, end } = (await import('./check/qa_lib.js')).qa(), T = g.trk; window.__noin = 1; window.__auto = 0.93; g.OPT.kc = 0; g.OPT.mode = 0; g.OPT.wet = 0; g.OPT.tod = 3; g.setCur(null); g.start(); run(14, () => g.st == 'race'); const P = g.P;
  T.ramps.forEach((r, i) => {
    for (const v of [48, 62]) {
      g.riv.forEach((c, k) => (c.place(r.s + T.L / 2 + k * 9, 0), (c.ghost = 9))); P.wr = null; P.dmg = 0; P.ghost = 0; P.place(r.s - 40, r.d); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; let h = 0, a = 0, m = 99, wr = 0;
      for (let k = 0; k < 150; k++) { g.advance(1 / 60); h = Math.max(h, P.alt || 0); a = Math.max(a, P.air || 0); m = Math.min(m, P.speed); if (P.wr) { wr = k; break; } }
      say(`r${i} ${Math.round(r.s)} м, вбок ${r.d.toFixed(1)}, вид ${r.t}/${r.sg}, ход ${v}: высота ${h.toFixed(1)}, в воздухе ${a.toFixed(2)} с, минимум ${Math.round(m)} м/с${wr ? ', разбился на кадре ' + wr : ''}`);
    }
  });
  return end();
})();
