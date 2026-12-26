// Все окна меню одним запуском: снимки и проверка обрезанных надписей. args: имя снимков;список окон через запятую (пусто все)
(async () => {
  const { g, $, w, say, bad, cut, still, end, args } = (await import('./check/qa_lib.js')).qa(), n = args[0] || 'fa', only = args[1]?.split(',').filter(Boolean);
  const S = async k => { await w(900); await still(); await w(200); await snap(`check/shots/${n}_${k}.png`); cut(k, $('menu')); };
  g.OPT.have = [...new Set([...(g.OPT.have || []), 's15', 'gt3', 'A'])]; g.CASH = 54000; g.head?.();
  const L = { home: 0, way: 0, mode: 0, map: 0, car: 0, arms: 0, task: 0, day: 0, rec: 0, me: 0, net: 0, shop: 0 };
  for (const t in L) { if (only && !only.includes(t)) continue; try { g.MENU.open(t); } catch (e) { bad(t + ': ' + e.message); continue; } await S(t); }
  if (!only || only.includes('sets')) { g.MENU.open('home'); await w(400); const b = [...document.querySelectorAll('#menu [aria-label], #menu button')].find(b => /Настройки/.test((b.getAttribute('aria-label') || '') + b.title)); if (!b) bad('кнопки настроек нет'); else { b.click(); await w(900); await still(); for (const [i, q] of [...document.querySelectorAll('#sets [role=tab], #sets .x-seg button')].slice(0, 8).entries()) { if (q.closest('.x-row')) continue; q.click(); await w(500); await snap(`check/shots/${n}_sets${i}.png`); } } }
  return end();
})();
