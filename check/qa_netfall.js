// Комната: игра хозяина «вылетает» посреди гонки (страница пропала, никому ничего не сказав), открывается заново и сама возвращается к другу.
// Гость едет дальше, выходит в меню, и гонка вдвоём начинается снова. Запуск: check\net.ps1 -Js qa_netfall.js
(async () => {
  const { g, $, w, say, bad, is, yes, till, end, args } = (await import('./check/qa_lib.js')).qa(), [who, code] = args, N = g.NET; window.__noin = 1; window.__auto = 0.9;
  try {
  const tell = o => N.R?.presence(o), see = async (v, s = 60) => { const r = await till(() => N.F[0]?.fp?.qa === v, s); if (!r) bad('друг не дошёл до шага ' + v + ': ' + N.err); return r; };
  const race = async t => { N.ready(); yes(t + ': гонка началась', await till(() => g.st == 'race', 40), g.st); const c = N.F[0]?.car; yes(t + ': друг едет', await till(() => c?.dist > 5 && c.v > 3, 25), [c?.dist, c?.v]); };
  if (who == 'host2') { say('прощался бы: ' + localStorage.getItem('qa_leave')); yes('хозяин сам вернулся после вылета', await till(() => N.code == code && N.host && N.F.length, 80), [N.code, N.err]); is('отметка о комнате снова стоит', sessionStorage.getItem('pk_in'), 'h' + code); await w(1000); tell({ qa: 3 }); await see(3, 60); await race('после вылета'); await w(1500); return end(); }
  g.tabTo('net');
  if (who == 'host') { const R = Math.random; Math.random = () => (+code - 1000 + 0.5) / 9000; const p = N.create(); await w(80); await p; Math.random = R; is('комната', [N.code, N.err], [code, '']); }
  else { await w(500); for (let i = 0; i < 40 && !N.F.length; i++) { await N.join(code); await w(1000); } }
  if (!(await till(() => N.F.length, 110))) { bad('друга нет: ' + N.err); return end(); }
  if (who != 'host') { const o = N.drop; N.drop = function (w) { say(`обрыв «${w}», узел сказал «${this.R?.why}», ` + new Error().stack.split('\n').slice(2, 5).map(s => s.trim().slice(0, 90)).join(' < ')); return o.call(this, w); }; }
  tell({ qa: 1 }); await see(1); await w(500); await race('первая'); await w(1500);
  if (who == 'host') { const rm = Storage.prototype.removeItem; Storage.prototype.removeItem = function (k) { k == 'pk_in' || rm.call(this, k); }; N.R.leave = () => localStorage.setItem('qa_leave', new Error().stack.split('\n').slice(2, 5).map(s => s.trim().slice(0, 90)).join(' < ')); /* вылет: прощания нет. Подмена send не годится: peerjs держит свою копию в каждом канале */ window.__frozen = 1; window.__bye = 1; setTimeout(() => location.reload(), 300); return { ...end(), next: 'host2;' + code }; }
  yes('хозяин пропал', await till(() => !N.F.length, 40)); is('ждём его сами', [N.err, N.auto], ['Связь пропала, возвращаю в комнату', 1]); is('своя гонка не прервалась', g.st, 'race');
  yes('хозяин вернулся, комната та же', await till(() => N.F.length && !N.job, 100), N.err); is('без ошибки', [N.code, N.err], [code, '']); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(300); $('tomenu')?.click(); await w(2500); is('вышли в меню, комната цела', [g.st, N.code, N.F.length], ['menu', code, 1]);
  tell({ qa: 3 }); await see(3); await w(500); await race('после вылета'); await w(2000); await snap('check/shots/qnf_guest.png'); return end();
  } catch (e) { bad('сценарий сломался: ' + e.stack); return end(); } // печатаем всё, что успели проверить
})();
