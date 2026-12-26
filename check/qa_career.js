// Карьера той карты, что загружена (setmap.js). args: way  все ступени главы с чистого сохранения: условия, награда, следующая открывается
//               again  второй запуск с тем же именем части: прогресс пережил перезапуск, повтор платит 15%
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, put, vis, till, cut, end, args } = (await import('./check/qa_lib.js')).qa();
  window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0;
  const C = g.CAREER, I = C.map((s, i) => i).filter(i => (C[i].map | 0) == g.OPT.map), last = I.at(-1);
  // доводит заезд до итога с нужным числом звёзд
  const win = async s => {
    const id = g.M.id, P = g.P, L = g.trk.L; run(14, () => g.st == 'race'); run(1);
    P.ghost = 9; g.riv.forEach(c => { c.arm = []; c.fcd = 99; });
    if (id == 'race' || id == 'duel') {
      const n = g.UX ? (g.CAREER[g.OPT.stage].laps || 1) : 1, end = n * L;
      // гонка: впереди ровно столько соперников, сколько нужно для звёзд; дуэль: соперник отстал или чуть впереди
      if (s) { g.riv.forEach((c, i) => { if (id == 'duel') c.place(end - (s == 3 ? 900 : s == 2 ? 130 : 12), 3); else c.place(i < 3 - s ? end - 6 - i * 6 : end - 600 - i * 40, 3); c.v = 45; }); P.place(end - 60, -2); P.lapN = n; P.vx = Math.sin(P.yaw) * 50; P.vz = Math.cos(P.yaw) * 50; }
      else { g.riv.forEach((c, i) => { c.place(end - 5 - i, 2); c.v = 60; }); run(1); P.place(end - (id == 'duel' ? 900 : 300), 0); P.lapN = n; P.vx = Math.sin(P.yaw) * 50; P.vz = Math.cos(P.yaw) * 50; }
      const t = run(90, () => g.st == 'finish'); if (g.st != 'finish') say(`не доехал: ${g.st} ${t} с, дистанция ${Math.round(P.dist)} из ${Math.round(end)}, круг ${P.lapN}, cp ${P.cp}, скорость ${P.speed.toFixed(1)}, вбок ${P.d.toFixed(1)}, разбит ${!!P.wr}`);
    } else if (id == 'elim') { if (s) run(200, () => { const A = g.riv.filter(c => !c.out), stay = [0, 4, 2, 0][s]; P.ghost = 9; if (!A.length) return g.st == 'finish'; if (A.length > stay) { P.place(Math.max(...A.map(c => c.dist)) + 40, 0); P.vx = Math.sin(P.yaw) * 30; P.vz = Math.cos(P.yaw) * 30; } else P.place(Math.min(...A.map(c => c.dist)) - 90, 0); if (g.RUN.out > 0.5) g.RUN.out = 0.3; return g.st == 'finish'; }); else { P.place(-300, 0); g.RUN.out = 0.1; run(3, () => g.st == 'finish'); } }
    else { const R = g.RUN; if (id == 'smash') R.kill = [0, 5, 11, 19][s]; if (id == 'stunt') R.score = [0, 3000, 8000, 15000][s]; if (id == 'gates') R.gate = [0, 8, 14, 22][s]; if (id == 'hunt') R.lives = s; if (id != 'hunt' || s) R.left = 0.05; else { P.ghost = 0; R.lives = 1; g.crashMe(0, 0, 1); } run(8, () => g.st == 'finish'); }
    run(5); await w(40);
  };
  if (args[0] == 'way') {
    for (const k of ['pk_career', 'pk_stat', 'pk_done']) if (localStorage.getItem(k)) bad('сохранение не чистое, запусти с новым именем части');
    for (const i of I) {
      const s = C[i], k0 = i - I[0], m = g.MODES[s.mode];
      if (i == I[0]) { g.OPT.stage = i; } g.tabTo('way'); await w(30);
      is(`${i + 1} «${s.n}»: открыта, следующая закрыта`, [g.UX.wayOpen(i), i < last ? g.UX.wayOpen(i + 1) : false], [true, false]);
      const card = $('xways').children[k0]; card.click(); if (i < last) { $('xways').children[k0 + 1].click(); await w(20); is(`${i + 1}: закрытую ступень не запустить`, [$('xgo').disabled, g.OPT.stage], [true, i]); card.click(); }
      await w(20); const left = document.querySelector('.x-page[data-p=way] .x-wing.l').textContent, pay = document.querySelector('.x-page[data-p=way] .x-pay b').textContent;
      yes(`${i + 1}: на карточке имя, режим и награда`, left.includes(s.n) && left.includes(m.n) && pay.replace(/\D/g, '') == s.pay, left.slice(0, 80) + ' ' + pay); cut('карьера ' + (i + 1), $('menu'));
      $('xgo').click(); await w(20);
      is(`${i + 1}: заезд тот самый`, [g.st, g.M.id, g.U.tod.value.x.toFixed(3)], ['grid', m.id, ['0.940', '1.060', '0.022', '0.105'][s.tod]]);
      const n = m.id == 'hunt' ? s.cops || (g.trk.gr ? [3, 3, 4, 4][s.lvl | 0] : 3) : m.n7; is(`${i + 1}: соперников`, g.riv.length, n);
      if (s.boss) is(`${i + 1}: босс на месте`, g.riv[0].name, s.boss);
      const c0 = g.CASH;
      if (k0 % 5 == 0 && i < last) { await win(0); is(`${i + 1}: без звёзд дальше не пускает`, [g.fin?.s, (get('career', {}))[i] ?? 0, g.UX.wayOpen(i + 1)], [0, 0, false]); yes(`${i + 1}: сказано, что нужна звезда`, $('over').textContent.includes('Нужна хотя бы одна звезда')); $('again').click(); await w(30); is(`${i + 1}: «Ещё раз» снова тот же заезд`, [g.st, g.M.id], ['grid', m.id]); }
      const c1 = g.CASH, stars = 1 + (i % 3); await win(stars);
      is(`${i + 1}: звёзды`, g.fin?.s, stars); if (!g.fin) { dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); $('tomenu')?.click(); break; } is(`${i + 1}: сохранено`, get('career', {})[i], stars);
      const way = g.fin.pay.find(q => q[0] == 'Карьера'); yes(`${i + 1}: награда ${s.pay}`, way && Math.abs(way[1] - s.pay) <= 10, g.fin.pay); is(`${i + 1}: деньги`, g.CASH - c1, g.fin.c + g.fin.lv);
      cut('итоги карьеры ' + (i + 1), $('over'));
      const nx = [...document.querySelectorAll('#over button')].find(b => b.textContent.includes('Дальше'));
      if (i < last) { yes(`${i + 1}: есть «Дальше»`, !!nx); if (nx && i % 2) { nx.click(); await w(30); is(`${i + 1}: «Дальше» запускает следующую`, [g.st, g.M.id, g.OPT.stage], ['grid', g.MODES[C[i + 1].mode].id, i + 1]); } g.UX.SC.cover(() => {}); }
      else { is('после последней ступени главы «Дальше» ведёт к следующей главе или к пропущенной ступени', !!nx, !!C[i + 1] || C.some((q, k) => !get('career', {})[k])); yes('финал: глава пройдена', /Карьера пройдена|Глава пройдена/.test($('over').textContent), $('over').textContent.slice(0, 200)); await snap('check/shots/qa_final.png'); }
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(20); $('tomenu')?.click(); await w(30); is(`${i + 1}: в меню`, g.st, 'menu');
    }
    is('ступеней пройдено', Object.keys(get('career', {})).length, I.length);
    if (g.OPT.map == 0) yes('задания «Кандидат» и «Легенда города» выполнены', get('done', []).includes(18) && get('done', []).includes(19), get('done', []));
    g.tabTo('home'); await w(60); yes('на главной счёт ступеней', document.querySelector('.x-key[data-to=way]').textContent.includes(I.length + ' из ' + C.length), document.querySelector('.x-key[data-to=way]').textContent); put('qa_cash', g.CASH);
  } else {
    is('карьера цела после перезапуска', Object.keys(get('career', {})).length, I.length); is('деньги целы', g.CASH, get('qa_cash', -1));
    for (const i of [I[0], I[2], last]) {
      g.tabTo('way'); await w(20); $('xways').children[i - I[0]].click(); await w(20); const pay = document.querySelector('.x-page[data-p=way] .x-pay').textContent; yes(`${i + 1}: написано «За повтор»`, pay.includes('За повтор'), pay);
      const was = get('career', {})[i]; $('xgo').click(); await w(20); await win(1); const way = g.fin.pay.find(q => q[0] == 'Карьера'); yes(`${i + 1}: повтор платит 15%`, way && Math.abs(way[1] - C[i].pay * 0.15) <= 10, g.fin.pay); is(`${i + 1}: лучший результат не испорчен`, get('career', {})[i], Math.max(was, 1));
      yes(`${i + 1}: ступень не награждают второй раз`, !$('over').textContent.includes('Новая ступень')); $('tomenu').click(); await w(30);
    }
  }
  return end();
})();
