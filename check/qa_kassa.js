// Касса: покупатель жмёт в гараже и мастерской что попало. Каждый рубль на счету: списано ровно столько, сколько стояло в вопросе, куплено ровно то, о чём спросили,
// без согласия деньги не уходят, купленное не пропадает, запись на диске та же. args: зерно;шагов
(async () => {
  const { g, $, w, say, bad, is, yes, get, vis, end, errs, args } = (await import('./check/qa_lib.js')).qa();
  let s = +args[0] || 1, B = 0; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), pick = L => L[(R() * L.length) | 0], N = +args[1] || 900, log = [], T0 = performance.now(), H = g.SHOP, J = JSON.stringify;
  window.__noin = 1; g.OPT.sm = 0; const F0 = [g.MENU.flow.go, g.UX.travel, g.UX.launch]; g.MENU.flow.go = g.UX.travel = g.UX.launch = () => log.push('старт'); // в гонку отсюда не едем
  g.UX.spend(-60000);
  const rubN = t => +(/за ([\d\s\u00a0\u202f]+)\s*₽/.exec(t)?.[1].replace(/\D/g, '') || NaN);
  const own = () => { const L = [...(g.OPT.have || []).map(i => 'машина ' + i)]; for (const c in g.OPT.own || {}) for (const k in g.OPT.own[c]) for (const i of g.OPT.own[c][k]) L.push(`${c} ${k} ${i}`); const U = get('ups', {}); for (const c in U) for (const k in U[c]) for (let i = 0; i < +U[c][k]; i++) L.push(`${c} улучшение ${k} ${i + 1}`); return L; };
  const snapS = () => ({ c: g.CASH, o: own(), d: J(get('done', {})) }), wrong = t => { if (B++ < 8) bad(`шаг ${n}: ${t}. До этого: ${log.slice(-8).join(', ')}`); };
  const key = c => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true, cancelable: true }));
  const NOT = /Выход|Выйти|Скачать|Загруз|Скопир|комнат|Войти|Снимок|Сбросить|Отправить|Аккаунт|Настройки|Фото/i;
  const btns = root => [...root.querySelectorAll('button')].filter(b => !b.disabled && vis(b) && !NOT.test(b.textContent + (b.title || '') + (b.ariaLabel || '')) && !/^x(exit|acc|set|how|pho|book)$/.test(b.id));
  let n = 0, asks = 0, buys = 0, spent = 0, prize = 0, no = 0, poor = 0;
  const A = {
    tab: () => { const t = pick(['car', 'shop', 'shop', 'shop']); g.tabTo(t); return 'окно ' + t; },
    sec: () => { if (g.MENU.tab?.() == 'car') return ''; const L = H.lines.filter(l => !l.b.hidden); if (!L.length || !vis(L[0].b)) return ''; const l = pick(L); l.b.click(); return 'раздел ' + l.n; },
    card: () => { if (!vis('xvars') || !H.items.length) return ''; const i = (R() * H.items.length) | 0; H.deck.go(i, 1); return 'карточка ' + i; },
    key: () => { const c = pick(['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Enter', 'Escape', 'Tab']); key(c); return c; },
    wheel: () => { const e = document.querySelector('.x-deck, #xvars, #menu'); e?.dispatchEvent(new WheelEvent('wheel', { deltaY: R() < 0.5 ? 120 : -120, bubbles: true, cancelable: true })); return 'колесо'; },
    btn: () => { const L = btns($('menu')); if (!L.length) return ''; const b = pick(L); b.click(); return 'кнопка «' + b.textContent.trim().slice(0, 20) + '»'; },
    go: () => { if (!vis('xgo') || $('xgo').disabled) return ''; const t = $('xgo').textContent; if (/старт|поехали/i.test(t)) return ''; $('xgo').click(); if (R() < 0.3) $('xgo').click(); return 'главная «' + t.slice(0, 24) + '»'; },
    money: () => { if (R() < 0.6) return ''; const v = pick([0, 100, 799, 3000, 20000, 90000, 400000]); g.UX.spend(g.CASH - v); return 'на счету ' + v; },
  };
  const W = ['tab', 'sec', 'sec', 'sec', 'card', 'card', 'card', 'card', 'key', 'key', 'wheel', 'btn', 'btn', 'go', 'go', 'go', 'go', 'money'];
  for (n = 0; n < N && performance.now() - T0 < 200000 && B < 8; n++) {
    const k = pick(W), a = snapS(); let d = '';
    try { d = A[k](); } catch (e) { wrong('ошибка ' + (e.stack || e).split('\n').slice(0, 3).join(' ')); }
    if (d) log.push(d); await w(R() < 0.7 ? 6 : 90);
    if (k != 'money') { const b = snapS(); if (b.o.length != a.o.length) wrong('без согласия куплено или пропало: ' + b.o.filter(x => !a.o.includes(x)) + ' / ' + a.o.filter(x => !b.o.includes(x))); if (b.c < a.c) wrong(`без согласия ушло ${a.c - b.c} ₽`); }
    if (vis('ask')) {
      asks++; const t = $('askt').textContent, p = rubN(t), z = snapS(), what = /«(.+?)»/.exec(t)?.[1] || ''; log.push('вопрос ' + t);
      if (!/Купить\?/.test(t)) { key('Escape'); await w(20); continue; }
      if (!(p > 0)) wrong('в вопросе нет цены: ' + t); if (p > z.c) wrong(`спросили о покупке за ${p}, а на счету ${z.c}`);
      // пока вопрос открыт, крутим всё вокруг: выбор под ним меняться не должен
      const q = R(); if (q < 0.5) { for (let i = 0; i < 3; i++) { const c = pick(['ArrowLeft', 'ArrowRight', 'ArrowDown', 'KeyQ', 'KeyE']); key(c); if (R() < 0.4) A.wheel(); } await w(60); if (!vis('ask')) { log.push('вопрос закрылся сам'); continue; } }
      const Y = document.querySelector('#ask .x-key.main'), u = R();
      if (u < 0.65) { const r = Y.getBoundingClientRect(), xy = [r.x + r.width / 2, r.y + r.height / 2]; Y.click(); if (R() < 0.5) document.elementFromPoint(...xy)?.click(); /* второй щелчок двойного попадает в то, что под вопросом */ if (R() < 0.3) key('Enter'); log.push('да'); } else { u < 0.8 ? key('Escape') : u < 0.9 ? document.querySelector('#ask .x-key:not(.main)').click() : key('Enter'); log.push('нет'); }
      await w(R() < 0.5 ? 10 : 120); if (vis('ask')) { if (u < 0.65) continue; wrong('вопрос не закрылся'); key('Escape'); }
      const b = snapS(), got = b.o.filter(x => !z.o.includes(x)), lost = z.o.filter(x => !b.o.includes(x)), paid = z.c - b.c;
      if (lost.length) wrong('пропало купленное: ' + lost);
      if (u < 0.65) {
        if (got.length != 1) wrong(`за «${what}» куплено вещей ${got.length}: ${got}`); buys++; spent += p;
        if (paid != p) { const f = p - paid; if (f > 0 && b.d != z.d) prize += f; else wrong(`«${what}» стоит ${p}, списано ${paid}`); }
      } else { no++; if (got.length || paid > 0) wrong(`отказался от «${what}», а куплено ${got}, списано ${paid}`); }
    } else if ($('xgo').classList.contains('poor')) { poor++; if (R() < 0.5) { g.UX.spend(g.CASH - pick([20000, 90000, 400000])); log.push('на счету ' + g.CASH); } }
    if (g.CASH < 0 || !Number.isFinite(g.CASH)) wrong('счёт ' + g.CASH); if (get('cash') !== g.CASH) wrong(`на диске ${get('cash')}, на счету ${g.CASH}`);
    if (J(get('opt2', {}).own || {}) !== J(g.OPT.own || {})) { await w(400); if (J(get('opt2', {}).own || {}) !== J(g.OPT.own || {})) wrong('купленные детали не записаны'); }
    if (errs.length) wrong('ошибка страницы ' + errs.splice(0).join(' ; '));
    if (n % 40 == 0) { g.advance(1 / 60); g.draw(); }
  }
  say(`шагов ${n}, вопросов ${asks}, куплено ${buys} на ${spent} ₽, отказов ${no}, наград за задания ${prize} ₽, не хватало денег ${poor} раз, вещей ${own().length}`);
  yes('покупок достаточно, чтобы верить проверке', buys >= Math.min(20, N / 40), buys); yes('отказы тоже были', no >= 3, no);
  [g.MENU.flow.go, g.UX.travel, g.UX.launch] = F0; if (vis('ask')) key('Escape'); g.tabTo('home'); return end();
})();
