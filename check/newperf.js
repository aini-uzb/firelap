// Новые машины против прежних в одной загрузке, поочерёдно: своя и соперники то старые, то новые. args: "время суток;секунд на отрезок;повторов;код своей новой машины"
// Запускать через check\fps.ps1 -Js newperf.js
(async () => {
  const g = __g, [tod, sec, rep, me] = (window.__args || '3;5;3;f40').split(';'), w = t => new Promise(q => setTimeout(q, t)), PF = g.PF, out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.95;
  let D = null; PF.frame = (raw, cpu) => D && D.push([raw * 1000, cpu]); const G = []; let gt = null; PF.gpu = ms => gt && gt.push(ms);
  const own = g.CARS.map((c, i) => (c.ext ? i : -1)).filter(i => i >= 0), my = g.CARS.findIndex(c => c.id == me), old = [0, 8, 10];
  await g.need(my);
  const A = [0, 1].map(() => ({ d: [], c: [], g: [], n: [], t: [] }));
  for (let i = 0; i < +rep * 4; i++) {
    const o = [0, 1, 1, 0][i & 3], a = A[o];
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.OPT.wet = 0; g.OPT.rv = 7;
    await g.line(o ? own.slice(0, 5).map((k, s) => [s, k, g.CARS[k].col]) : []);
    g.pickCar(o ? my : old[i % 3]); g.start(); g.setCur(null); g.todSet(); for (let k = 0; k < 240; k++) g.advance(1 / 60);
    PF.start(0, 0); await w(900); D = []; gt = [];
    const e = performance.now() + sec * 1000; while (performance.now() < e) { await w(400); a.n.push(g.r.info.render.calls); a.t.push(g.r.info.render.triangles / 1000); }
    a.d.push(...D.map(q => q[0])); a.c.push(...D.map(q => q[1])); a.g.push(...gt); D = gt = null;
  }
  const av = v => v.reduce((p, q) => p + q, 0) / (v.length || 1), f = a => { const x = [...a.d].sort((p, q) => p - q); return `${(1000 / av(x)).toFixed(1)} к/с, худший 1% ${Math.round(1000 / x[Math.floor(x.length * 0.99)])}, карта ${av(a.g).toFixed(2)} мс, код ${av(a.c).toFixed(2)} мс, вызовов ${Math.round(av(a.n))}, треуг ${Math.round(av(a.t))}т`; };
  out.push('прежние: ' + f(A[0]), 'новые:   ' + f(A[1]), `разница кадра ${((av(A[1].d) / av(A[0].d) - 1) * 100).toFixed(1)} %`);
  const m = g.r.info.memory; out.push(`сеток ${m.geometries}, рисунков ${m.textures}`);
  return { ok: true, out };
})();
