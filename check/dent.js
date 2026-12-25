// Сколько стоит вмятина: первый удар и следующие, по деталям. args: номера машин
(async () => {
  const g = __g, out = []; localStorage.setItem('pk_tut1', '1'); window.__noin = 1;
  for (const i of (window.__args || '0,10,11').split(',')) {
    g.pickCar(+i); await new Promise(q => setTimeout(q, 400)); const V = g.pv, G = V.g; g.draw();
    const run = () => { const t = performance.now(); let worst = 0, w = ''; for (const m of [...V.shell]) { const a = performance.now(); V.dent1(m, G.hubs[0][0], 0.5, G.L[0] - 0.2, -0.3, 0, -0.95, 0.06, 0.85); const d = performance.now() - a; if (d > worst) { worst = d; w = m.userData.k; } } return [+(performance.now() - t).toFixed(1), +worst.toFixed(1), w]; };
    const a = run(), b = run(), v = Object.fromEntries(V.shell.map(m => [m.userData.k, m.geometry.attributes.position.count]));
    out.push({ машина: g.CARS[i].name, деталей: V.shell.length, первый: a, второй: b, крупные: Object.entries(v).sort((x, y) => y[1] - x[1]).slice(0, 4) }); V.repair();
  }
  return { ok: true, out };
})();
