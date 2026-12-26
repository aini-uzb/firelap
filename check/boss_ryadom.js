// Дуэль карьеры: босс держит своё место рядом с игроком, а не уезжает. args: "номер ступени;секунд;темп"
(async () => {
  const { g, say, yes, end, args } = (await import('./check/qa_lib.js')).qa(), P = g.P, raf = window.requestAnimationFrame; const no = +(args[0] || 5), sec = +(args[1] || 45), i0 = g.CARS.findIndex(c => c.id == 'C');
  await g.need(i0); g.pickCar(i0); g.setCur(no); window.__auto = +(args[2] || 1.05); g.start(); window.requestAnimationFrame = () => 0; const c = g.riv[0], G = []; let t = 0, wr = 0, w0 = 0, bad = 0;
  for (let i = 0; i < 60 * (sec + 16) && t < sec; i++) { g.advance(1 / 60); if (g.st != 'race') continue; t += 1 / 60; if (P.wr && !w0) wr++; w0 = P.wr; if (!isFinite(c.x + c.v + c.d)) bad++; if (t > 8) G.push(c.dist - P.dist); }
  window.requestAnimationFrame = raf; const s = [...G].sort((a, b) => a - b), q = k => Math.round(s[Math.floor(s.length * k)] ?? 0);
  say(`${c.name}, ступень ${no}: отрыв босса, м: середина ${q(0.5)}, от ${q(0.1)} до ${q(0.9)}; меня сбили ${wr} раз, скорость босса ${Math.round(c.v * 3.6)} км/ч`); yes('босс рядом', Math.abs(q(0.5)) < 140, q(0.5)); yes('не чисел нет', !bad); g.setCur(null); return end();
})();
