// Не остаются ли сетки машин в видеопамяти: круг за кругом по всему гаражу, счёт на каждой машине
(async () => {
  const { g, w, say, yes, end } = (await import('./check/qa_lib.js')).qa(), I = g.r.info.memory;
  g.GAR.near = () => {};
  g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id); g.tabTo('car'); await w(800);
  const L = (window.__args ? window.__args.split(',') : g.UX.LIVE.map(c => c.id)).map(q => g.CARS.findIndex(c => c.id == q)), C = [];
  const st = () => { g.advance(1 / 60); g.draw(); };
  for (let k = 0; k < 4; k++) {
    const R = [];
    for (const i of L) { g.UX.pick(i); for (let t = 0; t < 200 && g.OPT.car != i; t++) await w(30); for (let q = 0; q < 6; q++) { st(); await w(30); } R.push(I.geometries); }
    C.push(R); say(`круг ${k}: ${R.join(' ')} | рисунков ${I.textures} | собрано ${Object.keys(g.GAR.g.pvs).filter(i => g.GAR.g.pvs[i]).length}`);
  }
  const d = C[3].map((v, i) => v - C[1][i]); say('рост за два круга: ' + d.join(' ')); yes('сетки не копятся', Math.max(...d) <= 25, d);
  return end();
})();
