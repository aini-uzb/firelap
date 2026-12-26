// Гараж и мастерская снимками. args: "машины;разделы;приставка;размер"
(async () => {
  const { g, $, w, say, bad, yes, end, args, vis } = (await import('./check/qa_lib.js')).qa(); const [ids = 'C s15', secs = 'none,sp,up,neo,col,rim', p = 'u', z] = args; window.__noin = 1; if (z) await snap('size:' + z);
  g.OPT.have = ['s15', 'gt3']; g.CASH = 54000; g.toMenu?.();
  const over = (a, b) => { const A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return A.width && B.width && Math.min(A.right, B.right) - Math.max(A.left, B.left) > 2 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 2; };
  const clash = (t, L) => { const E = L.flatMap(q => [...document.querySelectorAll(q)].map(e => [q, e])).filter(([, e]) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })); for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) if (!E[i][1].contains(E[j][1]) && !E[j][1].contains(E[i][1]) && over(E[i][1], E[j][1])) bad(`${t}: ${E[i][0]} лежит на ${E[j][0]}`); for (const [q, e] of E) { const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) bad(`${t}: ${q} за краем ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); } };
  for (const id of ids.split(' ')) {
    const i = g.CARS.findIndex(c => c.id == id); await g.need(i); g.MENU.open('car'); g.pickCar(i); g.MENU.cars(); await w(2600); clash('гараж ' + id, ['.g-id', '.g-real', '.g-paint', '.g-band .x-stats', '.g-act', '.x-find', '#xgo']); await snap(`check/shots/${p}_car_${id}.png`);
    if (secs == '-') continue; g.MENU.open('shop'); await w(1800);
    for (const s of secs.split(',')) { if (s != 'none') { const b = document.querySelector(`.x-key.sec[data-k="${s}"]`); if (!b || b.hidden || !b.offsetWidth) { say(id + ': раздела ' + s + ' нет'); continue; } b.click(); await w(400); if (vis('xvars')) { g.SHOP.deck.go(Math.min(3, g.SHOP.items.length - 1), 1); } await w(2200); } clash(`мастерская ${id} ${s}`, ['#xsl', '.s-st', '#xvars', '#xcon', '#xnums', '#xside', '#xgo', '#xhd', '#xcar', '#xhelp']); await snap(`check/shots/${p}_shop_${id}_${s}.png`); }
  }
  return end();
})();
