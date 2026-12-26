// Все окна меню одним запуском: снимки и проверка обрезанных надписей. args: имя снимков;окна через запятую (пусто все);размеры через запятую (пусто один, как открыли)
(async () => {
  const { g, $, w, say, bad, cut, still, end, args } = (await import('./check/qa_lib.js')).qa(), n = args[0] || 'fa', only = args[1]?.split(',').filter(Boolean), Z = args[2]?.split(',').filter(Boolean);
  g.OPT.have = [...new Set([...(g.OPT.have || []), 's15', 'gt3', 'A'])]; g.CASH = 54000; g.head?.();
  for (const z of Z?.length ? Z : ['']) {
    if (z) { await snap('size:' + z); await w(900); }
    const S = async k => { await w(700); await still(); await w(200); await snap(`check/shots/${n}${z}_${k}.png`); cut(z + ' ' + k, $('menu')); };
    for (const t of ['home', 'way', 'mode', 'map', 'car', 'arms', 'task', 'day', 'rec', 'me', 'net', 'shop']) { if (only && !only.includes(t)) continue; try { g.MENU.open(t); } catch (e) { bad(t + ': ' + e.message); continue; } await S(t); }
    if (!only || only.includes('sets')) { g.MENU.open('home'); await w(400); $('xset').click(); await w(900); const q = [...document.querySelectorAll('.x-modal .x-wing.l .x-key, #sets .x-key')].filter(b => b.hasAttribute('aria-pressed') && b.offsetWidth); if (!q.length) bad('разделов настроек нет'); for (let i = 0; i < q.length; i++) { [...document.querySelectorAll('.x-modal .x-wing.l .x-key, #sets .x-key')].filter(b => b.hasAttribute('aria-pressed') && b.offsetWidth)[i]?.click(); await w(500); await snap(`check/shots/${n}${z}_set${i}.png`); } }
  }
  return end();
})();
