// Мастерская. args: "приставка;части;разделы через запятую (без них все);номер машины". Части:
//   sec    все разделы: снимок и обрезанный текст
//   buy    примерка, возврат без покупки, покупка, нехватка денег, улучшение, неон, смена машины
//   after  то же сохранение после перезапуска: запускать второй раз с тем же именем части
//   nav    клавиатура
//   fps    частота кадров в мастерской (окно за краем экрана рисует как обычное)
(async () => {
  const g = __g, [p, l, only, cn] = (window.__args || 'shop;sec,buy,nav').split(';'), L = l.split(','), w = t => new Promise(q => setTimeout(q, t)), out = [], $ = i => document.getElementById(i), H = g.SHOP;
  let ok = true;
  const bad = t => { ok = false; out.push('ПЛОХО: ' + t); }, is = (n, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? out.push('верно: ' + n) : bad(`${n}: ${JSON.stringify(a)} вместо ${JSON.stringify(b)}`));
  const cap = n => snap(`check/shots/${p}_${n}.png`), saved = () => JSON.parse(localStorage.getItem('pk_opt2'));
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  const cut = n => {
    const B = [];
    for (const e of document.querySelectorAll('#menu *')) {
      if (!e.offsetParent || !e.childNodes.length || ![...e.childNodes].some(q => q.nodeType == 3 && q.data.trim()) || getComputedStyle(e).visibility == 'hidden') continue;
      const c = e.closest('.x-card'); if (c && c.style.opacity < 0.9) continue;
      const r = e.getBoundingClientRect(); if (!r.width) continue;
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) B.push('за краем: ' + e.textContent.slice(0, 40));
      if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX != 'visible') B.push('обрезано: ' + e.textContent.slice(0, 40));
      const k = e.closest('.x-key,.x-opt,.x-card,.x-pane'); if (k && k != e) { const q = k.getBoundingClientRect(); if (r.right > q.right + 2 || r.bottom > q.bottom + 2) B.push('вылезло из плашки: ' + e.textContent.slice(0, 40)); }
    }
    if (B.length) bad(n + ': ' + [...new Set(B)].join(' | ')); else out.push(n + ': чисто');
  };
  const id = () => g.CARS[g.OPT.car].id, sty = () => g.OPT.sty[id()] || {}, P = await import('./parts.js');
  // найти в дуге первый вариант с нужным состоянием
  const find = s => { for (let i = 0; i < H.items.length; i++) { H.deck.go(i, 1); if (H.state()[0] == s) return H.items[i]; } return null; };

  if (L.includes('after')) {
    // второй запуск с тем же сохранением
    const t = JSON.parse(localStorage.getItem('t_shop') || '{}');
    g.pickCar(t.car); is('деталь стоит после перезапуска', sty()[t.k], t.id); is('покупка помнится', !!g.OPT.own?.[id()]?.[t.k]?.includes(t.id), true); is('деньги те же', g.CASH, t.cash);
    g.tabTo('shop'); H.pick(t.k); await w(900); is('в дуге она стоит', H.state()[0], 'on'); is('улучшение на месте', (JSON.parse(localStorage.getItem('pk_ups')) || {})[id()]?.e, t.e); await cap('after');
    return { ok, out };
  }
  g.pickCar(+cn || 0); g.CASH = 12500; g.upUI(); g.tabTo('shop'); await w(1800); await cap('all'); cut('обзор');
  if (L.includes('sec')) for (const q of H.lines) {
    if (only && !only.split(',').includes(q.k)) continue;
    if (q.b.hidden) { out.push(q.k + ': раздела у этой машины нет'); continue; }
    H.pick(q.k); await w(1700); await cap(q.k); cut(q.n);
  }
  if (L.includes('buy')) {
    // старое сохранение без цен: всё, что стояло, остаётся своим
    const M = await import('./shop.js'), O = { sty: { A: { sp: 6, sl: 3 }, C: { sp: 1 } } }; M.keepOwn(O, g.CARS);
    is('стоявшее на машине считается купленным', [P.owned(O.own, 'A', 'sp', 6), P.owned(O.own, 'A', 'sl', 3), P.owned(O.own, 'A', 'sp', 9)], [true, true, false]);
    is('второй раз не переписывает', M.keepOwn(O, g.CARS), false);
    g.OPT.own = {}; g.OPT.sty[id()] = {}; __w(g.pv, g.CARS[g.OPT.car]);
    for (const k of ['sp', 'sl', 'sk', 'df', 'hd', 'rf', 'ar', 'ex']) {
      if (H.lines.find(x => x.k == k)?.b.hidden) continue;
      g.CASH = 20000; H.pick(k); await w(150);
      const was = g.pv.kk, base = H.items[H.deck.cur].id, it = find('buy');
      if (!it) { out.push(k + ': платных вариантов нет'); continue; }
      H.flush();
      is(k + ': примеряется, но не сохраняется', [H.over?.[k], sty()[k] ?? base], [it.id, base]);
      if (g.pv.kk === was) bad(k + ': на машине ничего не изменилось');
      H.pick('col'); is(k + ': ушёл без покупки, вернулось как было', [H.over, g.pv.kk], [null, was]);
      H.pick(k); const j = find('buy'), pr = P.priceOf(id(), k, j.id); g.CASH = pr - 1; H.deck.go(H.deck.cur, 1); $('xgo').click();
      is(k + ': не хватает денег, не купилось', [g.CASH, H.state()[0], !!g.OPT.own[id()]?.[k]], [pr - 1, 'buy', false]);
      g.CASH = pr + 50; $('xgo').click();
      is(k + ': куплено и стоит', [g.CASH, H.state()[0], saved().own[id()][k], saved().sty[id()][k]], [50, 'on', [j.id], j.id]);
      const free = find('free'); $('xgo').click(); is(k + ': бесплатный ставится', saved().sty[id()][k], free.id);
      H.deck.go(H.items.findIndex(x => x.id == j.id), 1); is(k + ': купленное ставится без денег', H.state()[0], 'own'); $('xgo').click(); is(k + ': стоит снова', [saved().sty[id()][k], g.CASH], [j.id, 50]);
    }
    H.pick('rim'); await w(100); H.deck.go(4, 1); H.flush(); const rm = H.items[4].id; is('диски примеряются', [H.over.rim, sty().rim ?? null], [rm, null]); H.pick('col'); H.pick('rim'); H.deck.go(1, 1); $('xgo').click(); is('открытые диски ставятся', [saved().sty[id()].rim, g.CASH], [H.items[1].id, g.CASH]); H.deck.go(4, 1); g.CASH = 9000; $('xgo').click(); is('диски куплены и стоят', [saved().sty[id()].rim, saved().own[id()].rim, g.CASH < 9000], [rm, [rm], true]);
    H.pick('up'); await w(100); H.deck.go(0, 1); const pw = g.P.power; g.CASH = 299; $('xgo').click(); is('улучшение без денег не купить', g.CASH, 299);
    g.CASH = 5000; const e0 = (JSON.parse(localStorage.getItem('pk_ups') || '{}')[id()] || {}).e || 0; $('xgo').click(); const e1 = JSON.parse(localStorage.getItem('pk_ups'))[id()].e; is('улучшение куплено', e1, e0 + 1); if (!(g.P.power > pw)) bad('мощность не выросла');
    out.push('числа: ' + [...$('xnums').querySelectorAll('div')].map(d => d.textContent).join(', '));
    const spent = g.CASH; H.pick('sp'); find('buy'); H.flush(); const k0 = g.pv; document.getElementById('xcn').click(); await w(400); is('при смене машины примерка снята', H.over, null); is('деньги не тронуты', g.CASH, spent); document.getElementById('xcp').click(); await w(400);
    if (/undefined/.test(g.pv.kk)) bad('вид машины не определён');
    H.pick('neo'); g.CASH = 1000; const had = g.UI2.styleOf(g.CARS[g.OPT.car]).own; if (!had) $('xgo').click(); is('неон куплен', [g.UI2.styleOf(g.CARS[g.OPT.car]).own, g.CASH], [true, had ? 1000 : 700]); await w(1200); await cap('neon2');
    H.pick('sp'); const T = H.items[H.deck.cur].id; localStorage.setItem('t_shop', JSON.stringify({ car: g.OPT.car, k: 'sp', id: T, cash: g.CASH, e: JSON.parse(localStorage.getItem('pk_ups'))[id()].e })); localStorage.setItem('pk_cash', JSON.stringify(g.CASH));
  }
  if (L.includes('nav')) {
    const k = c => { const a = document.activeElement || document.body, o = { code: c, key: c, bubbles: true, cancelable: true }; a.dispatchEvent(new KeyboardEvent('keydown', o)); a.dispatchEvent(new KeyboardEvent('keyup', o)); };
    H.pick(null); document.activeElement?.blur?.(); k('ArrowDown'); const a = H.sec; k('ArrowDown'); k('ArrowDown'); is('вниз по разделам', [!!a, H.sec != a], [true, true]);
    H.pick('sp'); H.lines.find(x => x.k == 'sp').b.focus(); const c0 = H.deck.cur; k('ArrowRight'); is('вправо по вариантам', H.deck.cur, (c0 + 1) % H.items.length); await w(900); await cap('nav'); k('ArrowLeft'); is('и обратно', H.deck.cur, c0);
    H.pick('gls'); H.lines.find(x => x.k == 'gls').b.focus(); k('ArrowRight'); is('вправо в пульт', $('xcon').contains(document.activeElement), true); await w(300); await cap('nav2'); k('ArrowDown'); k('ArrowUp'); k('ArrowUp'); is('вверх обратно к разделу', document.activeElement === H.lines.find(x => x.k == 'gls').b, true);
    k('Escape'); is('Esc закрывает раздел', [H.sec, $('menu').dataset.w], [null, 'shop']); k('Escape'); is('Esc ведёт в меню', $('menu').dataset.w, 'home');
  }
  if (L.includes('fps')) for (const [t, s] of [['home'], ['car'], ['way'], ['shop', null], ['shop', 'sp'], ['shop', 'col']]) {
    g.tabTo(t); if (t == 'shop') H.pick(s); await w(1200);
    const D = await new Promise(q => { const A = []; let a = performance.now(); const f = b => { A.push(b - a); a = b; A.length < 150 ? requestAnimationFrame(f) : q(A.slice(5).sort((x, y) => x - y)); }; requestAnimationFrame(f); });
    out.push(`${t} ${s || ''}: средний ${(1000 / (D.reduce((x, y) => x + y) / D.length)).toFixed(0)} к/с, худший кадр ${D.at(-1).toFixed(0)} мс, 95% ${D[(D.length * 0.95) | 0].toFixed(1)} мс`);
  }
  return { ok, out };
})();
