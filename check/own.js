// Правила способностей: E всегда вперёд, X всегда назад, своё хозяину не вредит. args не нужны
(async () => {
  const { g, say, bad, run, end } = (await import('./check/qa_lib.js')).qa(); window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0; g.OPT.arm = 1; g.OPT.laps = 1; g.OPT.mode = 0; g.OPT.lvl = 1; g.setCur(null); g.start(); run(14, () => g.st == 'race');
  const P = g.P, A = g.AR, clear = () => { for (const k of ['shots', 'q', 'mines', 'waves', 'zones', 'ice', 'holes', 'beams', 'walls', 'drg']) A[k].length = 0; g.PL.cars.length = 0; };
  const put = (d = null) => { clear(); P.wr = null; P.dmg = 0; P.ghost = P.emp = P.sh = P.icy = P.com = P.ics = 0; P.place(1500, 1); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.speed = 45; P.om.fill(45 / 0.362); P.gear = 4; P.sct = P.mag = 0;
    g.riv.forEach((q, j) => { q.wr = null; q.hid = q.out = 0; q.fin = null; q.place(1500 + (j || d == null ? 900 + j * 40 : d), j ? 3 : 1); q.v = 45; q.sh = q.ghost = q.emp = 0; q.arm = []; q.fcd = 99; q.dmg = 0; }); };
  // куда легло: вперёд или назад от того места, где была машина в миг выстрела
  for (const [k, n, L] of [[4, 'мина', 'mines'], [10, 'масло', 'ice'], [14, 'сетка', 'walls']]) for (const b of [0, 1]) for (const d of [null, b ? -28 : 60]) {
    put(d); g.advance(1 / 60); P.arm = [k]; const x = P.x, z = P.z, s = Math.sin(P.yaw), c = Math.cos(P.yaw); A.fire(P, b); let q = null, hit = 0; const r = g.riv[0];
    run(d == null ? 1.2 : 4, () => { g.riv.forEach(q => (q.arm = [])); g.PL.cars.length = 0; const m = A[L][0]; if (m && !m.fl && q == null && (m.t == null || m.t >= 0)) q = (m.x - x) * s + (m.z - z) * c - (b ? 0 : 0); if (r.dmg > 0.04 || r.emp > 0 || r.wr) hit = 1; });
    say(`${n} ${b ? 'X' : 'E'}${d == null ? '' : ', соперник ' + d + ' м'}: легла на ${q == null ? '?' : q.toFixed(0)} м${d == null ? '' : hit ? ', попала' : ', мимо'}`);
    if (d == null && (q == null || (b ? q > 12 : q < 25))) bad(`${n}: не в ту сторону`); if (d != null && !hit) bad(`${n} ${b ? 'назад' : 'вперёд'}: мимо`);
  }
  // дракон: сбивает нескольких по очереди и гаснет
  for (const b of [0, 1]) { put(); g.riv.forEach((q, j) => { if (j < 4) { q.place(1500 + (b ? -1 : 1) * (26 + j * 24), [-3, 3, 0, 4][j]); q.v = 45; } }); g.advance(1 / 60); const near = g.riv.filter(q => Math.hypot(q.x - P.x, q.z - P.z) < 130).length; /* кого игра успела переставить, те не в счёт */ P.arm = [15]; A.fire(P, b); let mx = 0, hit = new Set(); const t = run(9, () => { g.riv.forEach(q => { q.arm = []; if (q.wr || q.dmg > 0.05) hit.add(q); /* броня у соперников по уровням разная */ }); mx = Math.max(mx, A.drg[0]?.tr.length || 0); return !A.drg.length; }); say(`дракон ${b ? 'X' : 'E'}: задел ${hit.size} из ${near} рядом, тело ${mx} точек, жил ${t.toFixed(1)} с`); if (hit.size < Math.min(2, near)) bad('дракон почти никого не задел'); if (A.drg.length) bad('дракон не исчез'); }
  // своё не вредит: проезжаем сквозь всё своё
  for (const k of [4, 7, 8, 10, 14, 6, 12, 15]) { put(); g.advance(1 / 60); P.arm = [k]; A.fire(P, 0); let em = 0, ic = 0; run(5, () => { g.riv.forEach(q => (q.arm = [])); g.PL.cars.length = 0; for (const m of A.mines) if (!m.fl) { m.x = P.x + Math.sin(P.yaw) * 3; m.z = P.z + Math.cos(P.yaw) * 3; } em = Math.max(em, P.emp || 0); ic = Math.max(ic, P.icy || 0); return !!P.wr; }); if (P.wr || P.dmg > 0.02 || em || ic) bad(`своя способность ${k} навредила: урон ${P.dmg.toFixed(2)}, мотор ${em}, скользит ${ic}, разбит ${!!P.wr}`); }
  say('своё проверено');
  return end();
})();
