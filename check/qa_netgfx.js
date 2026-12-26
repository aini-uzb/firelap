// Комната: хозяин меняет графику в настройках, игра перезапускается. Гость ждёт, хозяин возвращается под тем же кодом, гонка начинается.
// Потом игра хозяина «вылетает» посреди гонки: открылась заново и сама вернулась в комнату, гость доехал и снова в комнате с ним.
// Запуск: check\net.ps1 -Js qa_netgfx.js
(async () => {
  const { g, $, w, say, bad, is, yes, till, vis, end, args } = (await import('./check/qa_lib.js')).qa(), [who, code] = args, N = g.NET; window.__noin = 1; window.__auto = 0.9;
  const tell = o => N.R?.presence(o), see = async (v, s = 60) => { const r = await till(() => N.F[0]?.fp?.qa === v, s); if (!r) bad('друг не дошёл до шага ' + v); return r; };
  if (who == 'host') { g.tabTo('net'); const R = Math.random; Math.random = () => (+code - 1000 + 0.5) / 9000; const p = N.create(); await w(80); await p; Math.random = R; is('комната', [N.code, N.err], [code, '']); }
  if (who == 'guest') { g.tabTo('net'); await w(500); for (let i = 0; i < 40 && !N.F.length; i++) { await N.join(code); await w(1000); } }
  if (who == 'host3') { yes('после вылета хозяин сам вернулся', await till(() => N.code == code && N.host, 40), [N.code, N.err]); yes('друг снова в комнате', await till(() => N.F.length, 60), N.err); is('отметка о комнате стоит', sessionStorage.getItem('pk_in'), 'h' + code); await w(1500); tell({ qa: 3 }); await see(3, 90); N.ready(); yes('гонка вдвоём началась', await till(() => g.st == 'race' && N.F[0]?.car, 40), g.st); await w(4000); return end(); }
  if (who != 'host2' && !(await till(() => N.F.length, 110))) { bad('друга нет: ' + N.err); return end(); }
  if (who == 'host') {
    await w(1500); tell({ qa: 1 }); await see(1); const q = g.OPT.q, to = q == 1 ? 0 : 1; g.UI2.openSets(); await w(300);
    [...document.querySelectorAll('#sets .x-key')].find(b => /картинка/i.test(b.textContent))?.click(); await w(300);
    const row = [...document.querySelectorAll('#sets .x-row')].find(r => /Графика/.test(r.textContent)), b = [...(row?.querySelectorAll('button') || [])].find(b => b.textContent.trim() == ['Низкая', 'Средняя'][to]);
    yes('кнопка другой графики есть', !!b); say('графика была ' + q); window.__bye = 1; setTimeout(() => b.click(), 300); return { ...end(), next: 'host2;' + code + ';' + to };
  }
  if (who == 'host2') { is('графика другая', g.OPT.q, +args[2]); yes('хозяин сам вернулся в свою комнату', await till(() => N.code == code && N.host, 40), [N.code, N.err]); yes('друг пришёл обратно', await till(() => N.F.length, 60), N.err); }
  else { tell({ qa: 1 }); await see(1); yes('хозяин ушёл перезапускаться', await till(() => !N.F.length, 30)); is('гость ждёт', [N.err, N.busy, N.auto], ['Хозяин перезапускает игру, ждём его', false, 1]); await snap('check/shots/qng_wait.png'); yes('снова вместе', await till(() => N.F.length && !N.job, 120), N.err); is('без ошибки на экране', [N.code, N.err], [code, '']); }
  await w(1500); N.ready(); yes('гонка началась', await till(() => g.st == 'race', 40), g.st); const c = N.F[0]?.car; yes('друг едет', await till(() => c?.dist > 5 && c.v > 3, 25), [c?.dist, c?.v]);
  await w(1500);
  if (who == 'host2') {
    // вылет: страница пропала, никому ничего не сказав, а отметка о комнате осталась
    const rm = Storage.prototype.removeItem; Storage.prototype.removeItem = function (k) { k == 'pk_in' || rm.call(this, k); }; RTCDataChannel.prototype.send = () => {}; window.__frozen = 1; window.__bye = 1; setTimeout(() => location.reload(), 300); return { ...end(), next: 'host3;' + code };
  }
  yes('хозяин пропал', await till(() => !N.F.length, 40)); is('ждём его сами', [N.err, N.auto], ['Связь пропала, возвращаю в комнату', 1]); is('своя гонка не прервалась', g.st, 'race'); await snap('check/shots/qng_lost.png');
  yes('хозяин вернулся, комната та же', await till(() => N.F.length && !N.job, 120), N.err); is('без ошибки', [N.code, N.err], [code, '']); await snap('check/shots/qng_back.png'); $('tomenu').onclick(); await w(3000); is('вышли в меню, комната цела', [g.st, N.code, N.F.length], ['menu', code, 1]);
  tell({ qa: 3 }); await see(3); await w(500); N.ready(); yes('и снова гонка вдвоём', await till(() => g.st == 'race' && N.F[0]?.car, 60), g.st); await w(4000); return end();
})();