// Ломаем всё подряд, потом «заново»: всё снова целое. И сбитая машина не пропадает на глазах, а за спиной убирается. args: "сколько ударов"
(async () => {
  const g = __g, n0 = +(window.__args || 24) || 24, T = g.trk, SO = g.SO, PL = g.PL, P = g.P, out = [], bad = [], say = (n, ok, t) => { out.push(`${ok ? 'верно' : 'ПЛОХО'}: ${n}${t ? ', ' + t : ''}`); ok || bad.push(n); };
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  const go = () => { g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.pickCar(0); g.start(); g.setCur(null); for (let i = 0; i < 60 * 14 && (g.st != 'race' || i < 540); i++) g.advance(1 / 60); };
  const W = i => ((i % T.N) + T.N) % T.N, all = () => { const s = new Set(); for (const L of SO.H.values()) for (const q of L) s.add(q); return [...s]; };
  const cnt = () => { const A = all(); let sec = 0; for (const L of SO.E.S) for (const s of L) for (let q = s; q; q = q.alt) if (q && (q.st || Math.abs(q.of) > 0.02)) sec++; for (const b of SO.E.C) for (const L of b) for (const s of L) if (s.st || Math.abs(s.of) > 0.02) sec++; return { предметов: A.filter(q => q.st).length, тел: SO.B.L.length, секций: sec, сбитых: PL.cars.filter(c => c.wr).length, кусков: PL.CV?.pieces.length ?? 0 }; };
  const str = o => Object.entries(o).map(q => q.join(' ')).join(', '), sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  go(); g.riv.forEach((c, i) => { c.wr = null; c.place((T.L / 2 + i * 60) % T.L, 0); c.fcd = 99; });
  const A = all().filter(q => q.k.v < 1e8 && !q.st), hit = (x, z, i, v) => { const H = Math.atan2(x - T.x[i], z - T.z[i]), a = Math.atan2(T.tx[i], T.tz[i]), H2 = a + Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(H - a), Math.cos(H - a)))); P.wr = null; P.dmg = 0; P.place(i * T.ds, 0); P.x = x - Math.sin(H2) * 9; P.z = z - Math.cos(H2) * 9; P.yaw = H2; P.vx = Math.sin(H2) * v; P.vz = Math.cos(H2) * v; P.speed = v; P.r = 0; P.relocate?.(); for (let t = 0; t < 40; t++) g.advance(1 / 60); };
  for (let q = 0; q < n0; q++) { const e = A[Math.floor((q + 0.5) * A.length / n0)], i = T.near ? T.near(e.x, e.z) : T.gr.loc(e.x, e.z).i; if (i == null || i < 0) continue; hit(e.x, e.z, i, 32); if (q % 4 == 0) await new Promise(q => setTimeout(q, 0)); }
  const s0 = 1000, i = W(Math.round((s0 + 40) / T.ds)), c = PL.civ1('S', s0 + 40, 0); hit(c.x, c.z, i, 32); const a = cnt(); say('сломалось', a.сбитых > 0 && a.предметов + a.секций > 3, str(a));
  // стоим и смотрим на сбитую машину 40 секунд
  const b = c.b?.p || [c.x, 0, c.z], j = T.near ? T.near(b[0], b[2]) : T.gr.loc(b[0], b[2]).i; P.wr = null; let see = 1;
  for (let t = 0; t < 2400; t++) { if (t % 60 == 0) { P.place(((j * T.ds - 25) % T.L + T.L) % T.L, 0); P.vx = P.vz = 0; P.speed = 0; } g.advance(1 / 60); if (!PL.cars.includes(c)) see = 0; if (t % 200 == 0) { g.draw(); await new Promise(q => setTimeout(q, 0)); } }
  say('сбитая машина не пропала за 40 секунд на глазах', see);
  for (let t = 0; t < 900; t++) { if (t % 60 == 0) { P.place((j * T.ds + 900) % T.L, 0); P.vx = P.vz = 0; } g.advance(1 / 60); }
  say('далеко за спиной она убрана', !PL.cars.includes(c));
  hit(c.x, c.z, i, 5); const c2 = PL.civ1('T', s0 + 40, 0); hit(c2.x, c2.z, i, 32); go(); const z = cnt(); say('после «заново» всё целое', sum(z) == 0, str(z)); say('старой сбитой машины нет', !PL.cars.includes(c2));
  window.requestAnimationFrame = raf; return { ok: !bad.length, out };
})();
