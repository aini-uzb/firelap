// Тексты: собирает всё написанное в окнах и подсказках. Ищет латиницу вместо кириллицы, старые имена, мусор. args: файл со списком не нужен
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, put, vis, till, cut, end, args } = (await import('./check/qa_lib.js')).qa();
  window.__noin = 1; const ALL = new Map(), add = (t, at) => { t = (t || '').replace(/\s+/g, ' ').trim(); if (t && !ALL.has(t)) ALL.set(t, at); };
  const grab = (root, at) => { for (const e of root.querySelectorAll('*')) { if (/^(SCRIPT|STYLE)$/.test(e.tagName)) continue; for (const q of e.childNodes) if (q.nodeType == 3) add(q.data, at); for (const a of ['aria-label', 'title', 'placeholder']) if (e.getAttribute?.(a)) add(e.getAttribute(a), at + ' (' + a + ')'); } };
  for (const t of ['home', 'way', 'mode', 'net', 'car', 'task', 'shop']) { g.tabTo(t); await w(150); grab($('menu'), t); }
  for (let i = 0; i < 14; i++) { const c = $('xways').children[i]; g.tabTo('way'); g.OPT.stage = i; g.headUI(); grab(document.querySelector('.x-page[data-p=way]'), 'карьера ' + (i + 1)); }
  for (let i = 0; i < 8; i++) { g.OPT.mode = i; g.tabTo('mode'); g.headUI(); grab(document.querySelector('.x-page[data-p=mode]'), 'режим ' + i); }
  for (const c of g.UX.LIVE) { g.pickCar(g.CARS.indexOf(c)); g.tabTo('car'); await w(30); grab(document.querySelector('.x-page[data-p=car]'), 'машина ' + c.id); }
  g.tabTo('shop'); g.CASH = 1e6; for (const l of g.SHOP.lines) { g.SHOP.pick(l.k); await w(30); grab($('menu'), 'мастерская ' + l.k); if (g.SHOP.items?.length && !$('xvars').hidden) for (let i = 0; i < g.SHOP.items.length; i++) { g.SHOP.deck.go(i, 1); grab($('menu'), 'мастерская ' + l.k); } }
  g.tabTo('home'); g.UI2.openSets(); for (let i = 0; i < 6; i++) { document.querySelectorAll('#sets .x-wing.l .x-key[aria-pressed]')[i].click(); await w(40); grab($('sets'), 'настройки ' + i); } g.UI2.closeSets(); g.UX.how(); await w(50); grab($('how'), 'как играть'); g.UX.howClose(); grab(document.body, 'страница');
  const A = await import('./arms.js'); A.ARMS.forEach(a => (add(a.n, 'способность'), add(a.t, 'способность')));
  const L = [...ALL], lat = L.filter(([t]) => /[A-Za-z]/.test(t) && /[А-Яа-яЁё]/.test(t)), mix = L.filter(([t]) => /[A-Za-z][А-Яа-яЁё]|[А-Яа-яЁё][A-Za-z]/.test(t)), eng = L.filter(([t]) => /[A-Za-z]{3,}/.test(t) && !/[А-Яа-яЁё]/.test(t));
  say('всего строк ' + L.length); say('смешанные буквы в слове: ' + (mix.map(q => q.join(' @ ')).join(' | ') || 'нет')); say('латиница внутри русских строк: ' + lat.map(q => q.join(' @ ')).join(' | ')); say('только латиница: ' + eng.map(q => q.join(' @ ')).join(' | '));
  if (mix.length) bad('смешанные буквы'); const old = L.filter(([t]) => /Severna|Brutt|Kodar|Kaito|Nordal|Lastra|Vanta|Tarn/i.test(t)); if (old.length) bad('старые названия: ' + old.map(q => q.join(' @ ')).join(' | '));
  const trash = L.filter(([t]) => /undefined|NaN|null|\[object|  /.test(t)); if (trash.length) bad('мусор: ' + trash.map(q => q.join(' @ ')).join(' | ')); say('ВСЕ СТРОКИ:'); say(L.map(q => q[0]).join('\n'));
  return end();
})();
