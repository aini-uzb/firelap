// Перезагрузка посреди гонки (F5), смена карты и качества из настроек, перенос сохранения кодом. Сам проходит все загрузки по очереди, args не нужны
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, put, vis, cut, end, args } = (await import('./check/qa_lib.js')).qa(), step = +args[0] || 0; window.__noin = 1; window.__auto = 0.9;
  const next = (n, f) => { const r = end(); setTimeout(f, 250); return { ...r, next: '' + n }; }, race = () => { g.OPT.mode = 0; g.setCur(null); g.start(); run(14, () => g.st == 'race'); run(6); yes('едет', g.st == 'race' && g.P.dist > 20, g.P.dist); };
  const opt = async (i, n, t) => { g.UI2.openSets(); document.querySelectorAll('#sets .x-wing.l .x-key[aria-pressed]')[i].click(); await w(60); return [...[...document.querySelectorAll('#sets .x-row')].find(d => d.querySelector('span')?.firstChild?.data == n).querySelectorAll('button')].find(b => b.textContent == t); };
  say('загрузка номер ' + (step + 1));
  if (step == 0) { g.CASH = 7000; g.UX.spend(1); g.UX.pick(11); race(); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); return next(1, () => location.reload()); }
  is('после загрузки меню без лишних окон', [g.st, vis('menu'), vis('over'), vis('sets'), vis('hud')], ['menu', true, false, false, false]); is('деньги и машина на месте', [g.CASH, g.CARS[g.OPT.car].id], [step == 4 ? 123456 : 6999, 'W']);
  if (step == 1) { is('город', [g.OPT.map, !!g.trk.free], [0, true]); const b = await opt(0, 'Карта', 'Лес'); return next(2, () => b.click()); }
  if (step == 2) { is('лес', [g.OPT.map, !!g.trk.free], [1, false]); race(); await snap('check/shots/qr_forest.png'); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); $('tomenu').click(); await w(200); const b = await opt(3, 'Графика', 'Низкая'); return next(3, () => b.click()); }
  if (step == 3) { is('низкое качество', g.OPT.q, 0); race(); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); $('tomenu').click(); await w(200); g.UI2.openSets(); document.querySelectorAll('#sets .x-wing.l .x-key[aria-pressed]')[5].click(); await w(100); const t = document.querySelector('#sets textarea'), j = JSON.parse(t.value); j.data.pk_cash = '123456'; t.value = JSON.stringify(j); return next(4, () => [...document.querySelectorAll('#sets button')].find(b => b.textContent.includes('Загрузить код')).click()); }
  race(); return end();
})();
