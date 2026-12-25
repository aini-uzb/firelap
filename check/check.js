// Проверка всей игры. Запуск: Проверить.bat (или windows\PolnyyKrug.exe --check)
// Выполняется на странице игры: window.__g — доступ ко всему (см. конец game/main.js).
// Мир считается быстрее настоящего времени: __g.advance(1/60) — один кадр физики без рисования.
// Частями, чтобы шло одновременно: --args="m0-2" режимы, "w" оружие, "k" камера гибели, "c0-7" машины. Без args идёт всё подряд.
(async () => {
  const g = __g, out = [], part = window.__args || '', [m0, m1] = /^[mc]\d/.test(part) ? part.slice(1).split('-').map(Number) : [0, 99], on = k => !part || part[0] == k;
  let ok = true;
  const run = s => { for (let i = 0; i < s * 60; i++) g.advance(1 / 60); };
  const bad = t => { ok = false; out.push('ПЛОХО: ' + t); };
  window.__noin = 1; // без заставки перед стартом
  window.__auto = 0.9; // машиной игрока управляет автопилот
  localStorage.setItem('pk_tut1', '1');
  localStorage.setItem('pk_tutd', '1'); // без обучения
  g.setCur(null);
  g.OPT.laps = 1;

  const own = g.CARS.map((c, i) => (c.ext ? i : -1)).filter(i => i >= 0); // новые машины: ими же едет часть режимов

  // 1. все режимы: гонка едет, цифры живые
  for (let m = m0; on('m') && m < Math.min(g.MODES.length, m1 + 1); m++) {
    try {
      g.OPT.mode = m;
      g.OPT.tod = m % 4;
      const nw = own.length && m % 2 ? own[(m >> 1) % own.length] : -1;
      if (nw >= 0) await g.need(nw);
      g.pickCar(nw >= 0 ? nw : [0, 6, 8, 10, 11, 12][m % 6]);
      g.start();
      g.setCur(null);
      const a = g.P.dist;
      run(45);
      const way = Math.round(g.P.dist - a);
      out.push(`${g.MODES[m].n}: проехал ${way} м, состояние ${g.st}, аварий ${g.RUN.wrecks}, соперников ${g.riv.length}`);
      if (!Number.isFinite(g.P.x + g.P.z + g.P.yaw)) bad(g.MODES[m].n + ': сломалась физика (NaN)');
      if (g.st !== 'finish' && way < 300) bad(g.MODES[m].n + ': машина почти не едет');
    } catch (e) { bad('режим ' + m + ': ' + e.stack); }
  }

  // 2. оружие: каждая способность срабатывает без ошибок
  if (on('w')) {
  g.OPT.mode = 0;
  g.start();
  g.setCur(null);
  run(8);
  for (let k = 0; k < 16; k++)
    for (const back of [0, 1]) {
      try {
        g.P.wr = null; g.P.dmg = 0; g.P.mag = 0; g.P.sct = 0; g.P.arm = [k];
        g.AR.fire(g.P, back);
        run(1.5);
      } catch (e) { bad(`способность ${k}, назад ${back}: ${e.stack}`); }
    }
  out.push('оружие: 16 способностей вперёд и назад');
  }

  // 3. камера гибели: сбил — камера ушла к сопернику и вернулась
  if (on('k')) for (const gap of [60, -40]) {
    let shown = 0;
    g.start();
    g.setCur(null);
    run(8);
    g.P.wr = null; g.P.dmg = 0; g.P.ghost = 0;
    g.P.place(1500, 1);
    g.P.vx = Math.sin(g.P.yaw) * 38; g.P.vz = Math.cos(g.P.yaw) * 38;
    g.riv.forEach((c, i) => { c.place(1500 + (i ? 400 + i * 40 : gap), i ? 3 : -1); c.v = 38; c.wr = null; c.dmg = 0.9; c.sh = 0; c.ghost = 0; c.arm = []; c.fcd = 99; });
    g.P.arm = [1];
    g.advance(1 / 60);
    g.AR.fire(g.P, gap < 0 ? 1 : 0);
    for (let i = 0; i < 420; i++) { g.riv.forEach(c => { c.arm = []; }); g.advance(1 / 60); if (g.KC) shown++; }
    out.push(`камера гибели (${gap > 0 ? 'впереди' : 'сзади'}): ${(shown / 60).toFixed(1)} с`);
    if (!shown || g.KC) bad('камера гибели не сработала или не вернулась');
  }
  // 4. каждая машина собирается, рисуется, едет, теряет детали и бьётся
  if (on('c')) for (let i = m0; i < Math.min(g.CARS.length, m1 + 1); i++) {
    if (g.CARS[i].off) continue;
    if (g.CARS[i].ext && !(await g.need(i))) { bad('машина ' + g.CARS[i].id + ' не загрузилась'); continue; } // новая: свой файл
    try {
      g.OPT.mode = 0;
      g.pickCar(i);
      g.start();
      g.setCur(null);
      const a = g.P.dist;
      run(13);
      g.draw();
      const way = Math.round(g.P.dist - a);
      g.P.arm = [3]; g.AR.fire(g.P, 0);
      g.wreckCar(g.riv[0], 5, [3, 2, 1], 1, 1); g.wreckCar(g.P, 5, [2, 3, 1], 1, 4);
      run(1);
      g.draw();
      out.push(`${g.CARS[i].name || g.CARS[i].id}: ${way} м`);
      if (!Number.isFinite(g.P.x + g.P.z) || way < 60) bad('машина ' + i + ' не едет');
    } catch (e) { bad('машина ' + i + ': ' + e.stack); }
  }
  g.draw();
  g.draw();
  return { ok, out };
})();
