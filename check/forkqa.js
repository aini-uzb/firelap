// Развилки открытых карт: вторая дорога целиком, сброс R и авария на ней, заряды, полиция. Дальше по цепочке автопилот остаётся на второй дороге. args: "секунд погони;1 оставить автопилот на главной"
(async () => {
  const { g, say, bad, yes, run, end, args } = (await import('./check/qa_lib.js')).qa(), FK = await import('./forks.js'), P = g.P, T = g.trk, H = g.AR.hk;
  if (!T.forks) return say('на этой карте одна дорога'), end();
  window.__noin = 1; window.__auto = 0.93; g.OPT.kc = 0; g.OPT.arm = 1; g.OPT.laps = 3; g.OPT.mode = 0; g.setCur(null); g.start(); run(14, () => g.st == 'race');
  const L = T.L, side = c => FK.lane(T, c.s, c.d), idx = s => Math.floor((((s % L) + L) % L) / T.ds) % T.N;
  const set = (c, s, F, v = 45, o = 0) => { c.wr = null; c.dmg = 0; c.ghost = 0; c.rf = null; const d = F ? FK.midAt(T, F, s) + o : T.line[idx(s)] + o; c.place(s, d); c.fk = F ? { F, on: true } : null; if (c === P) { if (F) P.yaw += Math.atan((FK.midAt(T, F, s + 3) - FK.midAt(T, F, s - 3)) / 6); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.speed = v; P.om.fill(v / 0.362); P.gear = 4; } else { c.v = v; c.hid = c.out = c.rj = c.sh = 0; c.fin = null; c.arm = []; c.fcd = 99; } };
  const key = async c => { dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c })); g.advance(1 / 60); dispatchEvent(new KeyboardEvent('keyup', { code: c, key: c })); };
  for (const F of T.forks) {
    const n = `«${F.nm}»`, mid = F.s0 + F.len / 2, away = () => g.riv.forEach((c, j) => set(c, mid + 1500 + j * 40, null));
    // 1. вся вторая дорога автопилотом: место не прыгает, метры идут ровно, ограда не бьёт
    away(); P.fkP = 1; set(P, F.s0 - 160, null, 40); let x = P.x, z = P.z, s = P.dist, on = 0, k = 0, mx = 0, ms = 0, dm = 0, slow = 0, off = 0; const w0 = g.RUN.wrecks;
    const t = run(60, () => { const m = Math.hypot(P.x - x, P.z - z), q = P.dist - s; mx = Math.max(mx, m - P.speed / 60); ms = Math.max(ms, Math.abs(q) - P.speed / 60 * 1.6); x = P.x; z = P.z; s = P.dist; k++; const c = side(P); if (c) { on++; if (!FK.onFork(T, idx(P.s), P.d)) off++; } if (P.speed < 5) slow++; dm = Math.max(dm, P.dmg); g.riv.forEach((c, j) => { if (c.dist < P.dist + 700) set(c, P.s + 900 + j * 40, null); }); return ((P.s - F.s1 + L) % L) < 400 && k > 100; });
    say(`${n}: ${t.toFixed(1)} с, на второй дороге ${(on / 60).toFixed(1)} с, лишний сдвиг места ${mx.toFixed(2)} м, метров ${ms.toFixed(2)}, урон ${dm.toFixed(2)}, мимо асфальта ${off}, медленно ${slow}`);
    yes(n + ': вторая дорога проходится без скачков', on > 180 && mx < 0.6 && ms < 0.6 && !slow && t < 59 && g.RUN.wrecks == w0);
    // 2. сброс R и авария на второй дороге оставляют на ней
    away(); set(P, mid, F); run(0.5); let d0 = P.d, s0 = P.dist; await key('KeyR'); yes(n + ': R возвращает на ту же дорогу', !!side(P) && Math.abs(P.dist - s0) < 6, [d0, P.d, P.dist - s0]);
    run(1); yes(n + ': после R едет', P.speed > 8 && !!side(P), P.speed);
    set(P, mid - 60, F); run(0.3); P.dmg = 0.95; P.sh = 0; g.AR.hk.hit(P, 1, g.riv[0], { x: P.x - Math.sin(P.yaw) * 2, y: g.AR.hk.y(P) + 0.6, z: P.z - Math.cos(P.yaw) * 2, h: P.yaw, k: 1, dm: 1 }); run(0.1); const wr = !!P.wr; run(8, () => !P.wr && g.st == 'race'); g.advance(1 / 60); if (wr) yes(n + ': после аварии на той же дороге', !!side(P), [P.s - F.s0, P.d]); else say('  аварию вызвать не вышло, урон ' + P.dmg.toFixed(2));
    const c = g.riv[0]; away(); set(P, mid - 500, null); set(c, mid - 60, F); run(0.2); g.wreckCar(c, 5, [3, 2, 1], 1, 1); let was = 0, jump = 0, X = c.x, Z = c.z; run(9, () => { if (c.wr) was = 1; else if (was) { const m = Math.hypot(c.x - X, c.z - Z); jump = Math.max(jump, m); } X = c.x; Z = c.z; return was && !c.wr && c.v > 15; }); if (was) yes(n + ': соперник после аварии на той же дороге', !!side(c) || ((c.s - F.s1 + L) % L) < 300, [c.s - F.s0, c.d, jump]);
    // 3. заряды: по цели впереди на второй дороге, и через стенку на главной
    const kill = {}; for (const q of [0, 1, 2, 4, 11, 13, 15]) { let hit = 0; for (const [i, D] of [26, 40, 60].entries()) { away(); g.PL.cars.length = 0; (g.AR.drg || []).length = g.AR.shots.length = g.AR.mines.length = g.AR.holes.length = 0; set(P, mid - 90, F); set(c, mid - 90 + D, F, 44); g.advance(1 / 60); P.arm = [q]; g.AR.fire(P, 0); try { run(3.5, () => { const w = [['я', P], ['цель', c], ...(g.AR.drg || []).map(d => ['дракон', d]), ...g.AR.shots.map(d => ['снаряд', d])].find(([, o]) => ['x', 'z', 'y', 's', 'd', 'v', 'h', 'yaw', 'vx', 'vz', 'speed'].some(k => typeof o[k] == 'number' && isNaN(o[k]))); if (w) throw Error('не число: ' + w[0] + ' ' + JSON.stringify(Object.fromEntries(Object.entries(w[1]).filter(([k, v]) => typeof v == 'number' || v === null)))); return c.wr || c.dmg > 0.02; }); } catch (e) { bad(`заряд ${q} с ${D} м: ` + (e.stack || e).slice(0, 300) + ' | ' + (g.AR.drg || []).map(d => JSON.stringify(d, (k, v) => (k == 'c' || k == 'tg' || k == 'did' ? undefined : typeof v == 'number' && isNaN(v) ? 'NaN' : v)).slice(0, 500)).join(' ; ') + ' я ' + [P.x, P.z, P.s, P.d, P.yaw, P.vx, P.alt, P.speed] + ' цель ' + [c.x, c.z, c.s, c.d, c.vx, c.alt, c.speed]); g.AR.drg.length = g.AR.shots.length = 0; } if (c.wr || c.dmg > 0.02) hit++; } kill[q] = hit; }
    say(`${n}: попаданий из 3 по цели на второй дороге: ` + Object.entries(kill).map(([k, v]) => k + ':' + v).join(' ')); yes(n + ': прицельные заряды достают', kill[1] + kill[2] + kill[11] + kill[13] >= 8, kill);
  }
  // 4. погоня: экипажи сворачивают за тобой
  const sec = +args[0] || 0, F = T.forks[0];
  // сначала то же самое по главной дороге: с ней и сравниваем, сколько экипажи стоят
  let base = 0;
  if (sec) for (const way of [0, 1]) {
    g.OPT.mode = 6; g.OPT.lvl = 2; g.start(); g.setCur(null); run(14, () => g.st == 'race'); P.fkP = way; let on = 0, with_ = 0, near = 0, stuck = 0, n = 0, los = 0;
    for (let i = 0; i < sec * 60; i++) { if (g.RUN.lives < 5) g.RUN.lives = 9; g.RUN.left = Math.max(g.RUN.left, 30); if (i % (25 * 60) == 0) { const Q = T.forks[(i / 1500) % T.forks.length | 0]; const at = P.dist + ((Q.s0 - 200 - P.s + L) % L), v = 45; P.wr = null; P.place(at, 0); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.om.fill(v / 0.362); P.gear = 4; } g.advance(1 / 60); if (g.st != 'race') { bad('погоня кончилась сама: ' + g.st); break; } n++; if (P.wr) { los++; continue; } const A = g.riv.filter(c => !c.wr), l = side(P); if (A.some(c => Math.hypot(c.x - P.x, c.z - P.z) < 40)) near++; for (const c of A) if (c.v < 4 && P.speed > 15) stuck++; if (l) { on++; if (A.some(c => side(c) && Math.hypot(c.x - P.x, c.z - P.z) < 160)) with_++; } }
    say(`погоня ${sec} с ${way ? 'по второй дороге' : 'по главной'}: на второй дороге ${(on / 60).toFixed(1)} с, рядом с кем-то из экипажей там же ${Math.round((with_ / Math.max(1, on)) * 100)}%, ближе 40 м ${Math.round((near / n) * 100)}%, стояли ${(stuck / 60).toFixed(1)} с, разбит ${(los / 60).toFixed(0)} с`);
    if (!way) { base = stuck / n; continue; } yes('полиция едет за тобой по второй дороге', on > 120 && with_ > on * 0.35); yes('экипажи стоят не чаще, чем на главной', stuck / n < Math.max(0.04, base * 1.25), [stuck / n, base]);
  }
  P.fkP = +args[1] ? 0 : 1; return end();
})();
