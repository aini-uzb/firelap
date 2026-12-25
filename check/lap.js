// Целый круг автопилотом без показа: не застревает ли машина игрока и соперники. args: "время суток;сколько секунд гонки". Круг города 18 км, за 200 с его не проехать, поэтому хватает и средней скорости 160 км/ч
(async () => {
  const g = __g, [t, sec] = (window.__args || '0;200').split(';'); localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.95;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
  const L = g.trk.L, all = () => [g.P, ...g.riv], S = all().map(c => ({ d: 0, s: c.s, st: 0, bad: [], walls: 0 })), out = [];
  for (let i = 0; i < sec * 60; i++) {
    g.advance(1 / 60); if (i % 240 == 0) { g.draw(); await new Promise(q => setTimeout(q, 0)); }
    all().forEach((c, k) => { const e = S[k]; let d = c.s - e.s; if (d < -L / 2) d += L; if (d > L / 2) d -= L; e.s = c.s; e.d += d; const v = k ? c.v ?? Math.hypot(c.vx, c.vz) : Math.hypot(c.vx, c.vz); if (v < 2 && !c.wr && !c.fin) { if (++e.st == 240) e.bad.push(Math.round(c.s) + ' м, вбок ' + (c.d || 0).toFixed(1)); } else e.st = 0; });
  }
  window.requestAnimationFrame = raf; S.forEach((e, k) => out.push(`${k ? 'соперник ' + k : 'игрок'}: ${(e.d / L).toFixed(2)} круга${e.bad.length ? ', ЗАСТРЯЛ ' + e.bad.join('; ') : ''}`));
  return { ok: !S.some(e => e.bad.length) && S[0].d > Math.min(L * 0.9, sec * 45), out, кругов: +(S[0].d / L).toFixed(2), длина: Math.round(L) };
})();
