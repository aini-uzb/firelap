// Справочник и окна заезда: args "приставка"
(async () => {
  const { g, $, w, say, bad, yes, run, vis, cut, end, args } = (await import('./check/qa_lib.js')).qa(), p = args[0] || 'bk'; window.__noin = 1; window.__auto = 0.9;
  g.UX.book(); await w(700); yes('открыт', vis('book')); cut('справочник', $('book')); await snap(`check/shots/${p}1.png`);
  const B = [...document.querySelectorAll('.x-key.arm')]; yes('шестнадцать способностей', B.length == 16, B.length);
  for (const [i, b] of B.entries()) { b.click(); await w(30); if (!/%|не ранит|разбивает/.test(document.querySelector('.x-arminfo').textContent) || /undefined|NaN/.test(document.querySelector('.x-arminfo').textContent)) bad('пусто у ' + i); }
  B[15].click(); await w(500); cut('дракон', $('book')); await snap(`check/shots/${p}2.png`);
  dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(100); yes('Esc закрывает', !vis('book'));
  return end();
})();
