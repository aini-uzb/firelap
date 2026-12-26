// Гибель каждой новой машины: взрыв, разлёт, возвращение. args: "15-40;приставка". Кадры приставка_код_0.jpg (взрыв) и _1.jpg (обломки), лист: check/sheet.py
(async () => {
  const { g, w, say, yes, end, args } = (await import('./check/qa_lib.js')).qa(); const [a, b] = (args[0] || '15-99').split('-').map(Number), p = args[1] || 'die', K = [1, 12, 0, 6, 2, 8, 15, 13, 5];
  window.__noin = 1; window.__auto = 0.95; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); g.OPT.kc = 0; g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = 0; g.OPT.wet = 0;
  for (let i = a; i <= Math.min(b, g.CARS.length - 1); i++) {
    const C = g.CARS[i], P = g.P; if (!C || C.off) continue; g.OPT.have = [...new Set([...(g.OPT.have || []), C.id])]; await g.need?.(i); g.pickCar(i); g.start(); for (let k = 0; k < 1500 && (g.st != 'race' || Math.hypot(P.vx, P.vz) < 38); k++) g.advance(1 / 60); g.draw(); await w(30); let dm = 99; const step = () => { g.advance(1 / 60); const q = P.wr?.p; if (q) dm = Math.min(dm, Math.hypot(q[0] - g.cam.position.x, q[1] + 0.5 - g.cam.position.y, q[2] - g.cam.position.z)); };
    const k = K[i % K.length], sp = Math.hypot(P.vx, P.vz); P.wr = null; const t0 = performance.now(); g.wreckCar(P, 5.2, [(i % 2 ? 1 : -1) * 4, 1.4, (i % 5) - 2], 1, k); g.advance(1 / 60); g.draw(); const ms = performance.now() - t0;
    for (let q = 0; q < 14; q++) step(); g.draw(); await snap(`check/shots/${p}_${C.id}_0.jpg`);
    for (let q = 0; q < 50; q++) step(); g.draw(); await snap(`check/shots/${p}_${C.id}_1.jpg`);
    const W = P.wr, y = W?.p?.[1]; let n = 0; while (P.wr && n++ < 900) step();
    const ok = !P.wr && [P.x, P.z, P.vx, P.vz].every(Number.isFinite) && P.dmg < 100; g.draw(); await w(10); say(`${C.name}: оружие ${k}, на ${Math.round(sp * 3.6)} км/ч, кадр гибели ${ms.toFixed(0)} мс, вернулась через ${(n / 60 + 1.1).toFixed(1)} с, камера не ближе ${dm.toFixed(1)} м`); if (dm < 2.4) yes(`${C.name}: камера не внутри обломков`, false, dm); if (!ok) yes(`${C.name} вернулась целой`, false, [!!P.wr, P.x, P.z, P.dmg]); if (y != null && !(y > -30 && y < 200)) yes(`${C.name} не ушла под землю`, false, y);
  }
  return end();
})();
