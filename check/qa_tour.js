// Обход глазами: снимки настоящей езды в разных местах, видах и состояниях. args: приставка;город или лес сам по сохранению
(async () => {
  const { g, $, w, say, bad, run, end, cut, args } = (await import('./check/qa_lib.js')).qa(), p = args[0] || 'qt', P = g.P, T = g.trk; window.__noin = 1; window.__auto = 0.95; g.OPT.kc = 0; g.OPT.laps = 1;
  const shot = async n => { g.draw(); await w(80); await snap(`check/shots/${p}_${n}.png`); }; const go = (m, t, c) => { g.OPT.mode = m; g.OPT.tod = t; g.setCur(null); g.UX.pick(c); g.start(); run(14, () => g.st == 'race'); };
  const at = (s, d, v) => { P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, d); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.speed = v; P.om.fill(v / 0.362); P.gear = Math.ceil(v / 13); g.riv.forEach((c, i) => { c.wr = null; c.place(s + 14 + i * 11, i % 2 ? 3 : -3); c.v = v; c.ghost = 0; }); run(0.7); };
  let k = 0; const L = T.L; for (const [m, t, c, f, v] of [[0, 0, 6, 0.12, 45], [0, 1, 8, 0.3, 55], [0, 3, 10, 0.45, 60], [0, 2, 11, 0.6, 50], [6, 2, 12, 0.75, 45], [4, 1, 0, 0.88, 55]]) { go(m, t, c); at(L * f, 0, v); await shot('r' + k); cut(`езда ${k}`, $('hud')); k++; }
  go(0, 3, 10); at(L * 0.2, 0, 50); for (const c of [1, 2, 3]) { g.setCam(c); run(0.4); await shot('cam' + c); } g.setCam(0); g.key.KeyB = 1; run(0.3); await shot('back'); g.key.KeyB = 0; g.crashMe(4, 2, 1, 'Кимура', 1); run(0.9); await shot('dead'); await w(200);
  return end();
})();
