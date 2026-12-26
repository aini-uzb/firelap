// Приборы гонки по случаям. args: "приставка;время суток;список;машина". Мир стоит, пока снимаем: кадры одинаковые.
// Список: base,left,right,back,front,two,mine,inc,near,far,behind,swap,fire,low,hit,done,dead,kill,modes,names,cams,track,perf
(async () => {
  const g = __g, [p, tod, l, car] = (window.__args || 'hud;3;').split(';'), w = t => new Promise(q => setTimeout(q, t)), out = [], $ = i => document.getElementById(i);
  const L = (l || 'base,left,right,back,front,two,mine,inc,near,far,behind,swap,fire,low,hit,done,dead,kill').split(','), on = k => L.includes(k);
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.95;
  // свой ход времени: игра считает кадры только по нашей команде
  const raf = window.requestAnimationFrame.bind(window); let held = null;
  window.requestAnimationFrame = f => { held = f; return 0; };
  await w(300);
  const step = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); g.advance(1 / 60); } };
  const cap = async n => { for (let i = 0; i < 2; i++) { g.draw(); await new Promise(raf); } await w(40); await snap(`check/shots/${p}_${n}.png`); };
  const cut = n => {
    const bad = [];
    for (const e of document.querySelectorAll('#hud *, #dead *, #kcT *')) {
      if (!e.childNodes.length || ![...e.childNodes].some(q => q.nodeType == 3 && q.data.trim()) || getComputedStyle(e).visibility == 'hidden') continue;
      const r = e.getBoundingClientRect(); if (!r.width || +getComputedStyle(e).opacity == 0 || e.closest('.vz-tag,.vz-inf')) continue;
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push('за краем: ' + e.textContent.slice(0, 30));
      if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX != 'visible') bad.push('обрезано: ' + e.textContent.slice(0, 30));
    }
    out.push(n + ': ' + (bad.length ? [...new Set(bad)].join(' | ') : 'чисто'));
  };
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 2; g.OPT.tod = +(tod || 3); g.pickCar(+(car || 0)); g.start(); g.setCur(null); g.todSet(); step(60 * 9); for (let i = 0; i < 40; i++) g.draw(); // портреты машин снимаются по одному за несколько кадров
  const S = 1500, NAMES = g.riv.map(c => c.name);
  // чистая расстановка: ты на прямой, соперники где сказано [метры, вбок]
  const set = (P_ = {}, R = [[45, -3], [90, 3], [-30, 2], [140, 0], [200, 2], [260, -2], [330, 0]]) => {
    const P = g.P; P.wr = null; P.ghost = 0; P.sh = P.emp = P.fan = P.icy = 0; P.place(S, 1); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.gear = 4;
    Object.assign(P, { dmg: 0.2, nos: 0.6, arm: [1, 7, 0], mag: 2 }, P_);
    g.AR.shots.length = g.AR.q.length = g.AR.mines.length = 0;
    g.riv.forEach((c, i) => { const [a, d] = R[i] || [400 + i * 30, 0]; c.wr = null; c.out = c.hid = 0; c.ghost = c.sh = c.emp = 0; c.place(S + a, d); c.v = 45; c.dmg = [0.35, 0.1, 0, 0.6, 0, 0, 0][i] || 0; c.arm = []; c.fcd = 99; c.rgT = 99; });
    g.HU.arcs.length = 0; $('feed').replaceChildren(); $('msg').style.opacity = 0;
    step(45, () => g.riv.forEach(c => { c.arm = []; c.fcd = 99; }));
  };
  const hit = (c, k, dm) => { const P = g.P, a = Math.atan2(P.x - c.x, P.z - c.z); g.AR.hk.hit(P, k > 9 ? 0 : k, c, { x: P.x, y: 0.7, z: P.z, h: a, k, vk: k > 9 ? k : undefined, dm }); };
  const sideShot = async (n, a, d, k) => { set(); const c = g.riv[2]; c.place(g.P.dist + a, d); c.v = 45; step(4); hit(c, k); step(9); await cap(n); };
  if (on('base')) { set(); await cap('base'); cut('приборы'); }
  if (on('left')) await sideShot('left', 0, 7.5, 0);
  if (on('right')) await sideShot('right', 0, -6, 2);
  if (on('back')) await sideShot('back', -26, 1, 1);
  if (on('front')) await sideShot('front', 34, 0, 13);
  if (on('two')) { set(); g.riv[2].place(g.P.dist - 18, 5); g.riv[3].place(g.P.dist - 24, -2); step(3); hit(g.riv[2], 0); step(5); hit(g.riv[3], 11); step(8); await cap('two'); }
  if (on('mine')) { set(); g.AR.hk.hit(g.P, 4, g.riv[0], { x: g.P.x, y: 0.3, z: g.P.z, h: g.P.yaw, k: 4 }); step(9); await cap('mine'); }
  if (on('inc')) for (const [n, m] of [['inc1', 12], ['inc2', 34]]) {
    set(); const c = g.riv[2]; c.place(g.P.dist - 120, 2); c.v = 45; c.arm = [1]; g.AR.fire(c, 0, g.P); step(m);
    const s = g.AR.shots.find(q => q.tg === g.P); out.push(n + ': до ракеты ' + (s ? Math.hypot(s.x - g.P.x, s.z - g.P.z).toFixed(0) : 'нет')); await cap(n);
  }
  if (on('inc')) { set(); const c = g.riv[2]; c.place(g.P.dist - 45, 2); c.v = 60; c.arm = [12]; g.AR.fire(c, 0, null); step(12); await cap('inc3'); }
  if (on('near')) { set({ arm: [0, 5] }, [[14, 4]]); step(20); await cap('near'); }
  if (on('far')) { set({ arm: [2] }, [[210, -2]]); step(20); await cap('far'); }
  if (on('behind')) { set({ arm: [1, 4, 6] }, [[60, 0], [-24, -1]]); g.key.KeyB = 1; step(40); await cap('behind'); hit(g.riv[1], 0); step(8); await cap('behind2'); g.key.KeyB = 0; step(5); }
  if (on('swap')) { set({ arm: [1, 7, 11] }); g.P.arm = [7, 11, 1]; for (const [n, m] of [['swap1', 3], ['swap2', 4], ['swap3', 5]]) { step(m); await cap(n); } }
  if (on('fire')) { set({ arm: [1, 7, 11] }); g.AR.fire(g.P, 0); step(3); await cap('fire1'); step(8); await cap('fire2'); }
  if (on('low')) { set({ dmg: 0.62, arm: [], nos: 1 }); g.P.dmg = 0.78; step(9); await cap('low'); }
  // отметка живёт в настоящем времени: для снимка ставим её на 90-ю миллисекунду
  const at = ms => document.getAnimations().forEach(a => { if (/^vz[hlm]\d/.test(a.animationName || '') || a.effect?.target?.className == 'vz-fly') { a.pause(); a.currentTime = ms; } });
  if (on('hit')) { set({ arm: [0, 5] }, [[30, 0]]); g.riv[0].dmg = 0.2; g.AR.hk.hit(g.riv[0], 0, g.P, { x: g.riv[0].x, y: 0.7, z: g.riv[0].z, h: g.P.yaw, k: 0 }); step(2); at(90); await cap('hit'); }
  if (on('done')) { set({ arm: [0, 5] }, [[30, 0]]); g.OPT.kc = 0; g.riv[0].dmg = 0.95; g.AR.hk.hit(g.riv[0], 0, g.P, { x: g.riv[0].x, y: 0.7, z: g.riv[0].z, h: g.P.yaw, k: 0 }); step(2); at(200); await cap('done'); g.OPT.kc = 1; }
  if (on('names')) { g.riv[0].name = 'Александр Константинопольский'; g.riv[2].name = 'Абдурахмон Мирзахужаев'; set({ arm: [1] }, [[26, -2], [60, 3], [-20, 2]]); hit(g.riv[2], 1); step(8); await cap('names'); cut('длинные имена'); g.crashMe(0, 0, 0, g.riv[2].name, 6); step(30); await w(500); await cap('names2'); cut('длинное имя, гибель'); step(60 * 5); g.riv.forEach((c, i) => (c.name = NAMES[i])); }
  if (on('dead')) { set(); g.crashMe(0, 0, 0, g.riv[1].name, 1); step(50); await w(500); await cap('dead'); cut('гибель'); step(60 * 5); set(); g.crashMe(3, 0, 0); step(40); await w(500); await cap('dead2'); step(60 * 5); }
  if (on('kill')) { set({ arm: [1, 7] }, [[55, 1]]); g.riv[0].dmg = 0.9; g.AR.fire(g.P, 0); for (let i = 0; i < 400 && !g.KC; i++) g.advance(1 / 60); step(2); await cap('kill0'); step(55); await w(500); await cap('kill'); cut('сбил ' + !!g.KC); step(60 * 7); }
  if (on('cams')) for (let i = 1; i < 4; i++) { g.setCam(i); set(); hit(g.riv[2], 0); step(8); await cap('cam' + i); g.setCam(0); }
  if (on('modes')) for (let m = 1; m < g.MODES.length; m++) { g.OPT.mode = m; g.start(); g.setCur(null); step(60 * 12); await cap('m' + m); cut(g.MODES[m].n); }
  // лента движения: захват цели, смена цели и дуга по кадрам в одном снимке
  if (on('strip')) {
    const F = [], grab = async () => { g.draw(); await new Promise(raf); await w(30); await snap(`check/shots/${p}_s${String(F.length).padStart(2, '0')}.png`); F.push(1); };
    set({ arm: [] }, [[34, -2], [30, 4]]); g.P.arm = [1]; for (let i = 0; i < 8; i++) { step(2); await grab(); }
    g.riv[0].hid = 1; for (let i = 0; i < 8; i++) { step(3); await grab(); } g.riv[0].hid = 0;
  }
  if (on('road')) { set({ arm: [] }); const e = g.AR.items.filter(q => q.s > 1540).slice(0, 5); const it = e[0] || g.AR.items[0]; const q = g.AR.items.filter(z => z.g === it.g); q.forEach((z, i) => (z.t = [1, 13, 9, 6][i % 4])); g.P.place((it.s || 1800) - 13, 0); g.P.vx *= 0.1; g.P.vz *= 0.1; step(4); await cap('road'); }
  // насколько ровно прицел ведёт цель: рывок рамки против рывка самой цели на экране
  if (on('track')) {
    g.OPT.mode = 0; g.start(); g.setCur(null); step(60 * 9);
    for (const [n, k, a] of [['близкая', 1, 30], ['далёкая', 2, 170]]) {
      set({ arm: [k] }, [[a, 2]]); const T = [], X = []; let clicks = 0; const H = g.HU, c0 = H.click; H.click = () => clicks++;
      for (let i = 0; i < 300; i++) {
        g.riv.forEach((c, j) => { c.arm = []; c.fcd = 99; if (j) c.hid = 1; }); g.P.arm = [k]; g.P.ghost = 0;
        if (i % 90 == 40) { const d = g.P.dmg; hit(g.riv[3], 0); g.P.dmg = d; }
        g.advance(1 / 60); if (!H.L.c || H.L.a < 1) continue;
        const c = H.L.c; H.pr(c.x, H.g.y(c) + 0.58, c.z); T.push([H.px, H.py]); X.push([H.L.x, H.L.y]);
      }
      H.click = c0;
      const jr = A => { let s = 0; for (let i = 2; i < A.length; i++) s += (A[i][0] - 2 * A[i - 1][0] + A[i - 2][0]) ** 2 + (A[i][1] - 2 * A[i - 1][1] + A[i - 2][1]) ** 2; return Math.sqrt(s / A.length); }, lag = Math.sqrt(T.reduce((s, q, i) => s + (q[0] - X[i][0]) ** 2 + (q[1] - X[i][1]) ** 2, 0) / T.length);
      out.push(`цель ${n}: кадров ${T.length}, рывок цели ${jr(T).toFixed(2)} px, рамки ${jr(X).toFixed(2)} px, отставание ${lag.toFixed(1)} px, щелчков ${clicks}`);
    }
  }
  if (on('perf')) {
    set({ arm: [1, 7, 0] }); const H = g.HU, f = H.frame.bind(H); let t = 0, n = 0, mx = 0, warm = 1;
    const parts = {}; for (const m of ['center', 'time', 'gauge', 'map', 'slots', 'bars', 'incoming', 'ring', 'lock', 'tags', 'marks', 'slow']) { if (!H[m]) continue; const q = H[m].bind(H); parts[m] = 0; H[m] = (...a) => { const t0 = performance.now(); q(...a); parts[m] += performance.now() - t0; }; }
    H.frame = d => { const a = performance.now(); f(d); const e = performance.now() - a; if (warm) { for (const k in parts) parts[k] = 0; return; } t += e; n++; mx = Math.max(mx, e); };
    for (let i = 0; i < 1000; i++) { warm = i < 100; if (i % 60 == 0) { const d = g.P.dmg; hit(g.riv[i % 7], i % 120 ? 0 : 1); g.P.dmg = Math.min(d + 0.05, 0.8); } g.P.arm = [1, 7, 0]; g.advance(1 / 60); g.draw(); await new Promise(raf); }
    H.frame = f; out.push(`приборы: в среднем ${(t / n).toFixed(3)} мс на кадр, худший ${mx.toFixed(2)} мс`); out.push(Object.entries(parts).map(([k, v]) => k + ' ' + (v / n).toFixed(3)).join(', '));
  }
  window.requestAnimationFrame = raf; if (held) raf(held);
  return { ok: true, out };
})();
