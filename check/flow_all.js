// Все окна меню одним запуском: снимки и проверка обрезанных надписей. args: имя снимков;окна через запятую (пусто все);размеры через запятую (пусто один, как открыли)
(async () => {
  const { g, $, w, say, bad, cut, still, end, args } = (await import('./check/qa_lib.js')).qa(), n = args[0] || 'fa', only = args[1]?.split(',').filter(Boolean), Z = args[2]?.split(',').filter(Boolean);
  g.OPT.have = [...new Set([...(g.OPT.have || []), 's15', 'gt3', 'A'])]; g.CASH = 54000; g.head?.();
  for (const z of Z?.length ? Z : ['']) {
    if (z) { await snap('size:' + z); await w(900); }
    // что не должно лежать друг на друге на главной
    const OV = { home: ['.x-quick .x-seg', '.x-quick .x-cap', '#xgo', '#xhn', '#xhs', '#xsub', '.x-key.big[data-to]', '#xset', '#xph'], way: ['#xchap .x-opt', '.x-page[data-p=way] .x-wing.r > *', '.x-page[data-p=way] .x-wing.l > *', '#xways button', '#xgo'], map: ['.x-mbar > *', '.x-maps', '.x-cond', '#xgo'] };
    const over = t => { const L = OV[t].flatMap(q => [...document.querySelectorAll('#menu ' + q)].filter(e => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })).map(e => [q, e.getBoundingClientRect()])); for (let i = 0; i < L.length; i++) { const A = L[i][1]; if (A.left < 0 || A.top < 0 || A.right > innerWidth + 1 || A.bottom > innerHeight + 1) bad(`${z} ${t}: ${L[i][0]} за краем`); for (let j = i + 1; j < L.length; j++) { const B = L[j][1]; if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 1 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 1) bad(`${z} ${t}: ${L[i][0]} лежит на ${L[j][0]}`); } } };
    [...document.querySelectorAll('.x-modal .x-key.main')].find(b => b.offsetWidth && /Готово/i.test(b.textContent))?.click(); await w(400);
    const S = async k => { await w(700); await still(); await w(200); await snap(`check/shots/${n}${z}_${k}.png`); cut(z + ' ' + k, $('menu')); };
    for (const t of ['home', 'way', 'mode', 'map', 'car', 'arms', 'task', 'day', 'rec', 'me', 'net', 'shop']) { if (only && !only.includes(t)) continue; try { g.MENU.open(t); } catch (e) { bad(t + ': ' + e.message); continue; } await S(t); if (OV[t]) over(t); if (t == 'home') say(`${z} окно ${innerWidth}×${innerHeight}`); }
    if (!only || only.includes('sets')) { g.MENU.open('home'); await w(400); $('xset').click(); await w(900); const q = [...document.querySelectorAll('.x-modal .x-wing.l .x-key, #sets .x-key')].filter(b => b.hasAttribute('aria-pressed') && b.offsetWidth); if (!q.length) bad('разделов настроек нет'); for (let i = 0; i < q.length; i++) { [...document.querySelectorAll('.x-modal .x-wing.l .x-key, #sets .x-key')].filter(b => b.hasAttribute('aria-pressed') && b.offsetWidth)[i]?.click(); await w(500); await snap(`check/shots/${n}${z}_set${i}.png`); } }
  }
  return end();
})();
