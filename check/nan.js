// Ищет не-числа в физике: тысячи коротких сцен вокруг аварии, черты, возврата на дорогу и столкновений. args: "зерно;сколько секунд"
(async () => {
  const { g, say, bad, end, args } = (await import('./check/qa_lib.js')).qa();
  let s = +args[0] || 1; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), P = g.P, T0 = performance.now(), LIM = (+args[1] || 150) * 1000; window.__noin = 1; g.OPT.laps = 1;
  const num = o => { const q = {}; for (const k in o) if (typeof o[k] == 'number') q[k] = +o[k].toFixed(4); return q; }, sick = o => { for (const k in o) { const v = o[k]; if (typeof v == 'number' && v !== v) return k; if (Array.isArray(v) && v.length < 9 && v.some(e => typeof e == 'number' && e !== e)) return k + '[]'; } return ''; };
  let was, wasR, n = 0, last = [], fails = 0; const go = (t, dt) => { for (let i = 0; i < t / dt; i++) { was = num(P); wasR = g.riv.map(num); g.advance(dt); const k = sick(P), r = g.riv.findIndex(c => sick(c)); if (k || r >= 0) { fails++; bad(`сцена ${n}: не число ${k ? 'у игрока ' + k : 'у соперника ' + sick(g.riv[r])}; ${last.join(', ')}; состояние ${g.st}, режим ${g.M.id}, кувырок ${!!P.wr}; кадром раньше ${JSON.stringify(k ? was : wasR[r])}`); return true; } } return false; };
  while (performance.now() - T0 < LIM && fails < 3) {
    n++; last = []; g.setCur(null); g.OPT.mode = (R() * 8) | 0; g.start(); g.setCur(null); const dt = [1 / 144, 1 / 60, 1 / 30, 1 / 20][(R() * 4) | 0]; last.push('режим ' + g.M.id, 'шаг ' + dt.toFixed(3)); window.__auto = R() < 0.5 ? 0.9 : 0; let b = go(6 + R() * 2, dt);
    for (let k = 0; k < 5 && !b; k++) {
      const a = (R() * 7) | 0, c = g.riv[(R() * g.riv.length) | 0]; if (g.st == 'menu') break;
      if (a == 0) { g.crashMe(0, 0, 1, 'Кимура', (R() * 15) | 0); last.push('авария'); }
      else if (a == 1) { P.wr || P.place(g.trk.L - 20, 0); P.lapN = 1; P.vx = Math.sin(P.yaw) * 50; P.vz = Math.cos(P.yaw) * 50; last.push('к черте'); }
      else if (a == 2 && c) { P.wr || (P.place(c.s, c.d), (P.ghost = 0)); last.push('внутрь соперника'); }
      else if (a == 3 && c) { if (!c.wr && !c.out) { c.dmg = 1; g.wreckCar(c, 5, [3, 2, 1], 1, 1); } last.push('сбил'); }
      else if (a == 4) { P.arm = [(R() * 15) | 0]; const w = P.arm[0]; g.fireArm(R() < 0.4 ? 1 : 0); last.push('заряд ' + w); }
      else if (a == 5) { const q = R() * g.trk.L; P.wr || P.place(q, R() * 12 - 6); P.vx = Math.sin(P.yaw) * 60; P.vz = Math.cos(P.yaw) * 60; last.push('на ' + (q | 0)); }
      else { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', key: 'r' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR', key: 'r' })); last.push('возврат'); }
      b = go(0.05 + R() * 2.2, dt);
    }
  }
  say(`зерно ${args[0]}: сцен ${n}`); return end();
})();
