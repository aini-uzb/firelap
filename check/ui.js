// Окна меню и окна поверх гонки. args: приставка;список (load,menu,sets,how,room,pause,dead,kill,warn,fin,keys,tut,photo). Мастерская отдельно: shop.js
(async () => {
  const g = __g, [p, l] = (window.__args || 'ui;').split(';'), L = (l || 'sets,room,pause,dead,kill,fin').split(','), w = t => new Promise(q => setTimeout(q, t)), out = [], $ = i => document.getElementById(i);
  const cap = n => snap(`check/shots/${p}_${n}.png`), run = s => { for (let i = 0; i < s * 60; i++) g.advance(1 / 60); };
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.95;
  // что вылезло за край или обрезано
  const cut = n => {
    const bad = [];
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('#load,#touch') || getComputedStyle(e).visibility == 'hidden' || (e.closest('.x-card') && e.closest('.x-card').style.opacity < 0.9) || !e.offsetParent || !e.childNodes.length || ![...e.childNodes].some(q => q.nodeType == 3 && q.data.trim())) continue;
      const r = e.getBoundingClientRect();
      if (!r.width) continue;
      const sc = e.closest('.x-list,.x-rows');
      if (!sc && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) bad.push('за краем: ' + e.textContent.slice(0, 40));
      if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX != 'visible') bad.push('обрезано: ' + e.textContent.slice(0, 40));
    }
    out.push(n + ': ' + (bad.length ? [...new Set(bad)].join(' | ') : 'чисто'));
  };
  window.__cut = cut;
  if (L.includes('load')) {
    // экран загрузки к этому времени уже убран, собираем его заново из страницы
    await w(1500);
    const t = await (await fetch('index.html')).text(), d = document.createElement('div'); d.innerHTML = t.slice(t.indexOf('<div id="load"'), t.indexOf('<script>(()=>')); document.body.append(d);
    d.querySelector('#tip').textContent = 'Держи пробел с рулём: чем дольше занос, тем сильнее рывок на выходе'; d.querySelector('.bar i').style.transform = 'translateX(-38%)';
    await w(500); await cap('load'); cut('загрузка'); d.remove();
  }
  if (L.includes('sets')) {
    g.UI2.openSets();
    for (let i = 0; i < 6; i++) { document.querySelectorAll('#sets .x-wing.l .x-key[aria-pressed]')[i].click(); await w(i ? 300 : 1500); await cap('sets' + i); cut('настройки ' + i); }
    g.UI2.closeSets();
  }
  if (L.includes('how')) { $('xhow').click(); await w(500); await cap('how'); cut('как играть'); g.MENU && dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); out.push('Esc закрывает инструктаж: ' + $('how').hidden); }
  if (L.includes('menu')) for (const t of (window.__only || ['home', 'way', 'mode', 'map', 'day', 'rec', 'net', 'car', 'shop', 'arms', 'me', 'task'])) { g.tabTo(t); await w(900); await cap(t); cut(t); }
  if (L.includes('keys')) {
    // стрелки, Esc и рамка выбора
    const k = c => { dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code: c, key: c, bubbles: true })); }, A = () => document.activeElement?.textContent.trim().slice(0, 26) || '-', go = c => { k(c); return A(); };
    g.tabTo('home'); await w(300);
    out.push('главная вниз/вправо/вверх: ' + ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].map(go).join(' > '));
    // окно проверки не в фокусе, поэтому рамку показываем через класс fv
    const fv = R => { for (const q of R) { if (q.styleSheet) fv(q.styleSheet.cssRules); else if (q.cssRules?.length) fv(q.cssRules); if (q.selectorText?.includes(':focus-visible')) q.selectorText = q.selectorText.replaceAll(':focus-visible', ':is(:focus-visible, .fv)'); } };
    for (const q of document.styleSheets) fv(q.cssRules);
    await w(1200);
    const F = (e, n) => { e.classList.add('fv'); return w(200).then(() => cap(n)).then(() => e.classList.remove('fv')); };
    await F(document.querySelectorAll('.x-key.big')[1], 'focus');
    for (const [t, q] of [['way', '#xgo'], ['mode', '#xmodes [aria-pressed=true]'], ['car', '#xcars [aria-pressed=true]'], ['shop', '#xsl button:nth-child(4)']]) { g.tabTo(t); await w(700); await F(document.querySelector(q), 'f_' + t); }
    for (const t of ['way', 'mode', 'net', 'car', 'shop', 'task']) { g.tabTo(t); await w(200); document.activeElement?.blur?.(); const q = ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowRight'].map(go).join(' > '); k('Escape'); if (t == 'shop') k('Escape'); await w(100); out.push(t + ': ' + q + ' | Esc > ' + $('menu').dataset.w); }
    g.UI2.openSets(); await w(200); k('Escape'); await w(200); out.push('настройки закрыты: ' + $('sets').hidden);
  }
  if (L.includes('photo')) {
    g.tabTo('home'); $('xpho').click(); await w(2600); await cap('photo'); cut('фото'); [...document.querySelectorAll('#photo button')].at(-1).click(); await w(300);
  }
  if (L.includes('tut')) {
    g.tabTo('home'); $('xhow').click(); await w(200); document.querySelector('#how .main').click(); run(10); await w(400); await cap('tut'); cut('обучение ' + !!$('tut') + ' ' + g.st);
  }
  if (L.includes('room')) {
    const N = g.NET, was = [N.R, N.code, N.F, N.host];
    try {
      Object.assign(N, { R: { presence: async () => {} }, code: '4821', host: 1, F: [{ p: 1, fp: { car: 3, r: 1, nm: 'Константин', n: 'Константин' } }, { p: 2, fp: { car: 13, r: 0, nm: 'Бобур', n: 'Бобур' } }] });
      g.tabTo('home'); g.tabTo('net'); await w(1500); await cap('room'); cut('комната');
    } catch (e) { out.push('комната: ' + e.message); }
    [N.R, N.code, N.F, N.host] = was; g.tabTo('home');
  }
  if (/pause|dead|kill|fin|warn/.test(L.join())) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 1; g.OPT.tod = 3; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); run(14);
    if (L.includes('pause')) { await w(300); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(500); await cap('pause'); cut('пауза'); $('res')?.click(); }
    if (L.includes('warn')) {
      const c = g.riv[0]; g.P.place(1500, 1); g.P.dmg = 0.3; g.P.nos = 1; g.P.arm = [0, 14, 13]; g.P.vx = Math.sin(g.P.yaw) * 60; g.P.vz = Math.cos(g.P.yaw) * 60; c.place(1440, 1); c.v = 60; c.wr = null; c.arm = [1]; c.fcd = 0; g.P.ghost = 0; g.P.sh = 0;
      g.AR.fire(c, 0); for (let i = 0; i < 90 && !g.HU.wt?.length; i++) g.advance(1 / 60);
      const M = $('msg'), was = M.innerHTML; M.innerHTML = 'Сначала пройди обучение<small> соперник получил твою комету</small>'; M.style.opacity = 1; $('toast').innerHTML = '<b>Последний герой</b><span>Задание выполнено. Открыта краска: Матовый чёрный</span>'; $('toast').classList.add('on');
      await w(120); await cap('warn'); cut('ракета'); M.innerHTML = was; $('toast').classList.remove('on'); run(4);
    }
    if (L.includes('dead')) { g.P.ghost = 0; g.P.wr = null; g.crashMe(0, 0, 0, 'Константин', 6); await w(650); await cap('dead'); cut('гибель'); run(5); }
    if (L.includes('kill')) {
      g.P.wr = null; g.P.dmg = 0; g.P.ghost = 0; g.P.place(1500, 1); g.P.vx = Math.sin(g.P.yaw) * 38; g.P.vz = Math.cos(g.P.yaw) * 38;
      g.riv.forEach((c, i) => { c.place(1500 + (i ? 400 + i * 40 : 60), i ? 3 : -1); c.v = 38; c.wr = null; c.dmg = 0.9; c.sh = 0; c.ghost = 0; c.arm = []; c.fcd = 99; });
      g.P.arm = [1, 7, 11]; await w(400); cut('приборы'); await cap('hud'); g.AR.fire(g.P, 0);
      for (let i = 0; i < 400 && !g.KC; i++) g.advance(1 / 60);
      await w(900); await cap('kill'); cut('сбил ' + !!g.KC); run(6);
    }
    if (L.includes('fin')) { for (let i = 0; i < 60 * 400 && g.st != 'finish'; i++) g.advance(1 / 60); run(4); await w(700); await cap('fin'); cut('итоги ' + g.st); }
  }
  return { ok: true, out };
})();
