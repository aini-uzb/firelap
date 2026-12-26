// Восемь режимов от старта до конца. args: что;номера режимов через запятую
//   full  автопилот до итогов: место, звёзды, деньги, рекорды
//   stay  стоять на месте, back ехать назад
//   edge  погибнуть на черте, погибнуть в последнюю секунду, вылететь за край
//   quit  в меню посередине, десять перезапусков подряд
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, put, vis, till, cut, end, args } = (await import('./check/qa_lib.js')).qa();
  const [what, list] = args, L = (list || '0,1,2,3,4,5,6,7').split(',').map(Number), N = m => g.MODES[m].n;
  window.__noin = 1; g.OPT.laps = 1; g.OPT.kc = 1;
  const go = m => { g.OPT.mode = m; g.setCur(null); g.start(); run(12, () => g.st == 'race'); };
  const sums = m => {
    const f = g.fin, R = g.RUN, id = g.MODES[m].id;
    if (!f) return bad(N(m) + ': нет итога');
    is(N(m) + ': деньги записаны', get('cash'), g.CASH);
    is(N(m) + ': строки итога сходятся с суммой', f.pay.reduce((a, q) => a + q[1], 0), f.c);
    yes(N(m) + ': звёзды от 0 до 3', Number.isInteger(f.s) && f.s >= 0 && f.s <= 3, f.s);
    yes(N(m) + ': лучшие звёзды помнятся', (get('stars', {})[id] || 0) >= f.s);
  };
  if (what == 'full') for (const m of L) {
    window.__auto = 0.95; g.pickCar([0, 6, 8, 10, 11, 12][m % 6]);
    const c0 = g.CASH; go(m);
    const T = []; let lastL = null;
    const t = run(m == 7 ? 60 : 560, () => { if (g.MODES[m].id == 'elim') { const k = g.riv.filter(c => !c.out).length; if (k !== lastL) { lastL = k; T.push(k); } } return g.st == 'finish'; });
    run(4); await w(60);
    if (m == 7) { yes('Прогулка: не кончается сама', g.st == 'race'); yes('Прогулка: машина едет', g.P.dist > 800, g.P.dist); continue; }
    const f = g.fin, R = g.RUN;
    say(`${N(m)}: ${t.toFixed(0)} с, «${f?.t}», звёзд ${f?.s}, сумма ${f?.c}, строки ${JSON.stringify(f?.pay)}, очки ${Math.round(R.score)}, сбито ${R.kill}/${R.tram}, ворот ${R.gate}, жизней ${R.lives}, аварий ${R.wrecks}, выбыли ${T}`);
    yes(N(m) + ': заезд закончился', g.st == 'finish'); if (g.st != 'finish') continue;
    is(N(m) + ': деньги прибавились один раз', g.CASH - c0, f.c + f.lv); sums(m);
    yes(N(m) + ': итоги на экране', vis('over')); cut(N(m) + ' итоги', $('over'));
    if (m == 0) {
      const P = g.P, before = g.riv.filter(c => c.fin != null && c.fin < P.fin).length + 1;
      is('Гонка: место равно числу пришедших раньше', f.t, before == 1 ? 'Победа' : before + '-е место');
      // первые трое на ступенях со своими машинами, остальные строками; «Твой лучший круг» местом не считается
      const PD = [...document.querySelectorAll('#over .x-pod > div')], T2 = [...PD, ...document.querySelectorAll('#over .x-res > div:not(.x-pod):not(.kv)')], X = T2.map(d => d.textContent); say('таблица: ' + X.join(' / ')); is('Гонка: на ступенях трое, всего мест', [PD.length, T2.length], [g.riv.length > 2 ? 3 : 0, g.riv.length + 1]);
      is('Гонка: ты в таблице на своём месте', T2.findIndex(d => d.classList.contains('me')) + 1, before); const G_ = X.slice(1).filter((t, i, L) => !(P.dnf && i == L.length - 1 && /не доехал/.test(t))).map(t => +(t.match(/\+(\d+,\d{3})/)?.[1] || 'NaN').replace(',', '.')); yes('Гонка: отставание растёт с местом', G_.every((v, i) => v >= 0 && (!i || v >= G_[i - 1])), G_);
    }
  }
  if (what == 'stay' || what == 'back') for (const m of L) {
    window.__auto = 0; go(m);
    if (what == 'back') g.key.KeyS = 1;
    const c0 = g.CASH, d0 = g.P.dist, t = run(m == 0 || m == 5 || m == 7 ? 150 : 200, () => g.st == 'finish');
    g.key.KeyS = 0; run(4);
    say(`${N(m)}: ${t.toFixed(0)} с, ${g.st}, «${g.fin?.t}», звёзд ${g.fin?.s}, проехал ${Math.round(g.P.dist - d0)}, аварий ${g.RUN.wrecks}, круг ${g.P.lapN}, соперники финишировали ${g.riv.filter(c => c.fin != null).length}, деньги +${g.CASH - c0}`);
    if (!Number.isFinite(g.P.x + g.P.dist)) bad(N(m) + ': NaN');
    if (g.P.lapN > 1) bad(N(m) + ': засчитан круг без езды');
    if (g.st == 'finish' && g.fin.s > 0) bad(N(m) + ': звёзды без езды');
  }
  if (what == 'edge') {
    await w(50); // классы открытых окон меняются после паузы
    window.__auto = 0.9;
    // разбился за двадцать метров до черты и докатился кубарем
    for (const m of [0, 5]) {
      go(m); run(2); const L0 = g.trk.L; g.P.wr = null; g.P.ghost = 0; g.P.place(L0 - 14, 0); g.P.lapN = 1; g.P.vx = Math.sin(g.P.yaw) * 55; g.P.vz = Math.cos(g.P.yaw) * 55; g.advance(1 / 60); g.crashMe(0, 0, 1);
      yes(N(m) + ': машина разбита', !!g.P.wr);
      const t = run(12, () => g.st == 'finish'); run(5);
      say(`${N(m)}: разбился у черты, ${g.st} через ${t.toFixed(1)} с, «${g.fin?.t}», разбита ли в конце ${!!g.P.wr}`);
      yes(N(m) + ': финиш засчитан', g.st == 'finish'); yes(N(m) + ': итоги показаны', vis('over'));
      yes(N(m) + ': машина на финише стоит целая', !g.P.wr);
    }
    // погоня: разбился, а время вышло раньше, чем машина вернулась
    go(6); run(3); g.P.wr = null; g.P.ghost = 0; g.RUN.lives = 3; g.RUN.left = 1.2; g.advance(1 / 60); g.crashMe(0, 0, 1); run(8, () => g.st == 'finish'); run(3);
    is('Погоня: авария на последней секунде стоит попытки', g.fin?.s, 2);
    go(6); run(3); g.P.wr = null; g.P.ghost = 0; g.RUN.lives = 1; g.RUN.left = 1.2; g.advance(1 / 60); g.crashMe(0, 0, 1); run(8, () => g.st == 'finish'); run(3);
    is('Погоня: последняя машина разбита на последней секунде, это не победа', [g.fin?.s, g.fin?.t], [0, 'Догнали']);
    // на вылет: разбит в момент выбывания
    go(1); run(3); g.P.wr = null; g.P.place(-60, 0); g.RUN.out = 0.8; g.advance(1 / 60); g.crashMe(0, 0, 1); run(4, () => g.st == 'finish'); run(3);
    is('На вылет: последним вылетел игрок', [g.st, g.fin?.t, g.fin?.s], ['finish', '8-е место', 0]);
    // ворота: время кончилось в тот же миг, что и ворота
    go(4); run(2); g.RUN.left = 0.4; run(2, () => g.st == 'finish'); is('Ворота: время вышло, заезд закончен', g.st, 'finish');
    // трюки: очки в серии не теряются по концу времени
    go(3); run(3); g.RUN.score = 2999; g.RUN.left = 0.2; run(1, () => g.st == 'finish'); is('Трюки: 2999 очков это ещё не звезда', g.fin?.s, g.RUN.score >= 3000 ? 1 : 0);
    // улетел далеко за карту
    go(0); run(4); g.P.wr = null; g.P.x += 900; g.P.z += 900; window.__auto = 0; g.key.KeyW = 1; run(14); g.key.KeyW = 0; say(`за картой: ${Math.round(g.P.x)}, ${Math.round(g.P.z)}, от дороги ${Math.round(g.P.off ?? Math.abs(g.P.d))} м, высота ${g.P.alt?.toFixed(1)}`);
    if (!Number.isFinite(g.P.x)) bad('за картой NaN'); yes('из-за карты вернуло на трассу', (g.P.off ?? Math.abs(g.P.d)) < 60, g.P.off);
  }
  if (what == 'quit') {
    window.__auto = 0.9;
    for (const m of L) {
      const c0 = g.CASH; go(m); run(9); g.P.arm = [1, 2]; const k = () => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }));
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(500);
      const a = g.P.dist; run(1); is(N(m) + ': на паузе мир стоит', g.P.dist, a); cut(N(m) + ' пауза', $('over'));
      $('tomenu').click(); await w(80);
      is(N(m) + ': вышел в меню', [g.st, vis('menu'), vis('hud'), vis('over'), g.UX.pausedNow(), document.body.classList.contains('kc')], ['menu', true, false, false, false, false]);
      is(N(m) + ': без награды', g.CASH, c0); run(0.5);
    }
    const n0 = g.r.info.memory.geometries, k0 = g.scene.children.length;
    for (let i = 0; i < 10; i++) { g.OPT.mode = i % 8; g.start(); run(1.5); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); $('again').click(); run(0.3); is('перезапуск ' + (i + 1), [g.st, g.UX.pausedNow(), vis('over')], ['grid', false, false]); }
    run(8); yes('после десяти перезапусков едет', g.st == 'race' && g.P.speed > 5, [g.st, g.P.speed]);
    say(`геометрий ${n0} > ${g.r.info.memory.geometries}, предметов сцены ${k0} > ${g.scene.children.length}`);
  }
  return end();
})();
