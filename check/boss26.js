// Просьбы владельца 25.12.2026 (docs/zadachi-26.md): карьера кончается сама, здоровье не растёт, прыжки разной силы, значок в прыжке, снаряд на короткий путь, жёлтая срезка, красная корма.
// args: части через запятую: car, hp, jump, take, cut, look
(async () => {
  const { g, w, say, yes, run, end, args } = (await import('./check/qa_lib.js')).qa(), T = g.trk, L = T.L, on = k => !args[0] || args[0].split(',').includes(k);
  window.__noin = 1; g.OPT.kc = 0; g.OPT.tod = 0; g.OPT.wet = 0;
  const race = (mode = 0) => { g.OPT.mode = mode; g.setCur(null); g.start(); run(14, () => g.st == 'race'); return g.P; };
  if (on('car')) {
    for (const [i, id, put] of [[1, 'gates'], [2, 'smash'], [4, 'stunt']]) {
      g.setCur(i); g.start(); run(14, () => g.st == 'race'); const P = g.P, R = g.RUN;
      if (id == 'gates') { let n = 0; while (g.st == 'race' && n++ < 80) { P.place((g.RUN.gate + 1) * 430 + 1, 0); P.wr = null; g.advance(1 / 60); } yes(`${id}: ступень кончилась сама`, g.st != 'race' && g.RUN.gate == 22, `${g.st}, ворот ${g.RUN.gate}`); }
      else { if (id == 'smash') R.kill = 40; else R.score = 20000; run(1, () => g.st != 'race'); yes(`${id}: ступень кончилась сама`, g.st != 'race', g.st); }
      yes(`${id}: три звезды`, g.fin?.s === 3, g.fin); g.toMenu?.(); await w(50);
    }
  }
  if (on('hp')) {
    const P = race(); window.__auto = 0; P.dmg = 0.6; const c = g.riv[0]; c.dmg = 0.4; g.AR.reset(false); for (const o of g.riv) o.ghost = 60; P.ghost = 60;
    for (const e of g.PL.pk) if (e.t == 1) e.off = 1e9; // аптечки убраны: соперники тоже умеют чиниться на дороге, а здесь проверяем, что само не растёт
    P.place(3000, 0); run(15); yes('своё здоровье само не растёт', P.dmg >= 0.6, P.dmg); yes('у соперника так же', c.dmg >= 0.4 || c.wr, c.dmg);
  }
  if (on('jump')) {
    const P = race(3); const r = T.ramps.find(q => !q.t); g.AR.reset(false); const got = [];
    for (const v of [9, 16, 28, 45, 70]) {
      P.place(r.s - 6, r.d); P.wr = null; P.dmg = 0; P.nos = 0; const sc = g.RUN.score + g.RUN.pend; P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; let h = 0, a = 0, n0 = null, na = 0;
      for (let i = 0; i < 260; i++) { const b = P.nos; g.advance(1 / 60); h = Math.max(h, P.alt || 0); a = Math.max(a, P.air || 0); if (P.nos - b > 0.005) { na = P.nos - b; break; } }
      got.push([v, +h.toFixed(1), +a.toFixed(2), +na.toFixed(3)]);
    }
    say('скорость м/с, высота, время, нитро: ' + JSON.stringify(got)); yes('быстрее едешь, больше нитро', got[4][3] > got[2][3] && got[2][3] > got[0][3], got); yes('медленный прыжок почти без нитро', got[0][3] < 0.03 && got[1][3] < 0.05, got);
  }
  if (on('take')) {
    const P = race(); for (const o of g.riv) { o.place(P.dist + L / 2, 0); o.ghost = 99; } let ok = 0, all = 0; const B = [];
    for (const alt of [0, 2, 4, 6]) for (const e of g.AR.road.filter((_, i) => i % 23 == 5).slice(0, 5)) {
      e.off = 0; P.arm = []; P.rw = null; P.place(e.s - 34, Math.max(-9, Math.min(9, e.d + 3.5))); P.wr = null; P.ghost = 0; P.vx = Math.sin(P.yaw) * 40; P.vz = Math.cos(P.yaw) * 40; P.alt = alt; P.va = alt ? 5 : 0; P.air = alt ? 0.3 : 0;
      let hit = 0; for (let i = 0; i < 80; i++) { if (alt && P.alt < alt * 0.7) { P.alt = alt; P.va = 1; P.air = 0.3; } g.advance(1 / 60); if (P.arm.length) { hit = 1; break; } } all++; ok += hit; if (!hit) B.push(alt + '/' + Math.round(e.s));
    }
    yes('значок в трёх метрах сбоку подтянулся и на земле, и в прыжке', ok >= all * 0.85, `${ok} из ${all}: ${B}`);
  }
  if (on('cut')) {
    const P = race(), AR = g.AR, hk = AR.hk, h0 = hk.hit, res = {}; let hit = null; hk.hit = function (c, k, by, p) { if (by === P) hit = c; };
    for (const D of T.dia || []) for (const [nm, back] of [['до въезда', 60], ['уже проехал въезд', -45]]) for (const k of [0, 1, 2]) {
      const c = g.riv[0], u = D.L * 0.5; for (const o of g.riv) if (o !== c) { o.place(P.dist + L / 2, 0); o.ghost = 9; } AR.shots.length = 0; hit = null; c.wr = null; c.ghost = 0; c.sh = 0;
      P.place(D.s0 - back, 0); P.ghost = 0; P.wr = null; const s0 = P.dist; c.place(D.s0 + 1, D.d0); c.rf = { D, u, k: 0, o: 0, d0: D.s0 }; c.v = 38; c.nosC = 99;
      const p = AR.launch(P, k, c, 0); p.win = true; p.l = Math.max(p.l, 5); let t = 0; for (; t < 900 && !hit && AR.shots.includes(p); t++) { P.place(s0, 0); P.ghost = 1; c.arm = []; g.advance(1 / 60); }
      const q = (res[nm + ' ' + ['Очередь', 'Таран', 'Разряд'][k]] ||= [0, 0]); q[1]++; if (hit === c) q[0]++;
    }
    hk.hit = h0; say('попал в соперника на срезке: ' + JSON.stringify(res)); const v = Object.values(res); yes('снаряды находят соперника на коротком пути', v.reduce((a, q) => a + q[0], 0) >= v.reduce((a, q) => a + q[1], 0) * 0.8, res);
  }
  if (on('look')) {
    const P = race(), D = T.dia[0]; P.place(D.s0 - 90, 0); for (const o of g.riv) { o.place(P.dist + L / 2, 0); } P.vx = Math.sin(P.yaw) * 30; P.vz = Math.cos(P.yaw) * 30; for (let i = 0; i < 40; i++) g.advance(1 / 60); g.draw(); await snap('check/shots/b26_map.png');
    for (const [d, n] of [[95, 'far'], [45, 'mid'], [16, 'near']]) { const c = g.riv[0]; P.place(4200, 0); P.vx = Math.sin(P.yaw) * 25; P.vz = Math.cos(P.yaw) * 25; for (let i = 0; i < 30; i++) g.advance(1 / 60);
      for (let i = 0; i < 16; i++) { g.AR.shots.length = 0; const p = g.AR.launch(c, 1, P, 0); const f = P.yaw; p.x = P.x - Math.sin(f) * d - Math.cos(f) * d * 0.25; p.z = P.z - Math.cos(f) * d + Math.sin(f) * d * 0.25; p.s = P.s - d; p.v = 0; g.advance(1 / 60); if (n != 'far' && i == 9) { } } g.draw(); await snap(`check/shots/b26_${n}.png`); }
  }
  return end();
})();
