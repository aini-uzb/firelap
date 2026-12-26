// Все двадцать разделов мастерской на одной машине: каждый вариант примеряется, ставится, деньги считаются верно. args: номер машины
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, put, vis, till, cut, still, end, args } = (await import('./check/qa_lib.js')).qa(); const GO = () => { document.getElementById('xgo').click(); document.querySelector('#ask .x-key.main')?.click(); }; // покупка спрашивает ещё раз
  const P = await import('./parts.js'), H = g.SHOP, ci = +args[0] || 0, id = g.CARS[ci].id, saved = () => get('opt2', {}), sty = () => g.OPT.sty[id] || {}, own = () => g.OPT.own[id] || {};
  if (g.CARS[ci].ext) { g.OPT.have = [id]; yes('новая машина загрузилась', await g.need(ci)); }
  g.pickCar(ci); is('на витрине она', g.pv.cfg.id, id); g.CASH = 0; g.UX.spend(0); g.tabTo('shop'); await w(700); await still(); say(g.CARS[ci].name);
  is('разделов', H.lines.length, 20); const hid = H.lines.filter(l => l.b.hidden).map(l => l.n); say('спрятаны: ' + (hid.join(', ') || 'нет'));
  // 1. без денег ничего платного не взять, всё бесплатное ставится
  let paid = 0, free = 0, total = 0;
  for (const l of H.lines) {
    if (l.b.hidden) continue; l.b.click(); await w(40); if (H.sec != l.k) { bad(l.n + ': раздел не открылся'); continue; }
    if (vis('xvars')) for (let i = 0; i < H.items.length; i++) {
      H.deck.go(i, 1); H.flush(); const it = H.items[i], [c] = H.state(), before = JSON.stringify(sty()), k0 = g.CASH, ups = JSON.stringify(get('ups', {}));
      if (/undefined|NaN|null/.test($('xgo').textContent + it.name + g.pv.kk)) bad(`${l.n}, ${it.name}: ${$('xgo').textContent} ${g.pv.kk}`);
      if (c == 'buy') { paid++; const p = l.k == 'up' ? g.UX.upCost(g.UX.upOf(it.id)) : +(H.state()[1].replace(/\D/g, '')); total += p; if (!(p > 0)) bad(`${l.n}, ${it.name}: цена ${p}`); GO(); if (g.CASH !== k0 || JSON.stringify(sty()) !== before || JSON.stringify(get('ups', {})) !== ups) bad(`${l.n}, ${it.name}: куплено без денег`); if (g.CASH < 0) bad('деньги ушли в минус'); }
      else if (c == 'free' || c == 'own') { free++; GO(); if (H.state()[0] != 'on') bad(`${l.n}, ${it.name}: бесплатное не встало`); if (JSON.stringify(saved().sty[id]?.[l.k == 'liv' ? 'lk' : l.k] ?? null) !== JSON.stringify(it.id)) bad(`${l.n}, ${it.name}: не записалось`); if (g.CASH !== k0) bad('за бесплатное взяли деньги'); }
    }
    else if (vis('xcon')) { // пульт: нажимаем всё подряд
      const n = document.querySelectorAll('#xcon button').length; for (let i = 0; i < n; i++) { const b = document.querySelectorAll('#xcon button')[i]; if (!b || b.classList.contains('lock')) continue; b.click(); await w(5); if (/undefined|NaN/.test($('xcon').textContent)) bad(l.n + ': ' + $('xcon').textContent.slice(0, 60)); }
      for (const r of document.querySelectorAll('#xcon input[type=range]')) for (const v of [r.min, r.max]) { r.value = v; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); if (/undefined|NaN/.test(r.parentNode.textContent)) bad(l.n + ': ползунок ' + r.parentNode.textContent); }
    }
    await w(380); cut(l.n, $('menu'));
  }
  say(`бесплатных поставлено ${free}, платных без денег не дали ${paid}, на всё нужно ${total}`);
  // 2. с деньгами купить всё платное по одному разу, второй раз не берут
  g.UX.spend(-5e6); const c0 = g.CASH; let spent = 0, n = 0;
  for (const l of H.lines) { if (l.b.hidden || l.k == 'up') continue; H.pick(l.k); if (!vis('xvars')) { if (l.k == 'neo') { const a = g.CASH; if (vis('xgo')) { GO(); await w(30); is('неон 300 ₽', a - g.CASH, 300); spent += 300; const b = g.CASH; is('второй раз неон не продают', vis('xgo'), false); } } continue; } for (let i = 0; i < H.items.length; i++) { H.deck.go(i, 1); if (H.state()[0] != 'buy') continue; const p = +(H.state()[1].replace(/\D/g, '')), a = g.CASH; GO(); GO(); n++; spent += p; if (a - g.CASH != p) bad(`${l.n}, ${H.items[i].name}: списано ${a - g.CASH} вместо ${p}`); if (H.state()[0] != 'on') bad(`${l.n}, ${H.items[i].name}: куплено, но не стоит`); } }
  is('куплено ' + n + ', списано ровно по ценам', c0 - g.CASH, spent); is('деньги записаны', get('cash'), g.CASH);
  // улучшения до упора
  H.pick('up'); for (let i = 0; i < H.items.length; i++) { H.deck.go(i, 1); let s = 0; const a = g.CASH; for (let q = 0; q < 12; q++) GO(); s = a - g.CASH; const l = g.UX.upOf(H.items[i].id); if (l != 8 || s != 40500) bad(`${H.items[i].name}: ступень ${l}, списано ${s}`); if (H.state()[0] != 'max') bad(H.items[i].name + ': нет «Максимум»'); } say('десять улучшений доведены до восьмой ступени'); for (let i = 0; i < 40; i++) { await w(100); if (i > 4 && !document.getAnimations().some(a => a.playState == 'running' && isFinite(a.effect?.getComputedTiming().endTime))) break; } await snap('check/shots/qs_max.png'); cut('улучшения на максимуме', $('menu'));
  // 3. заводской вид: обвес снят, купленное осталось
  const o0 = JSON.stringify(own()), u0 = JSON.stringify(get('ups', {})[id]), kk0 = g.pv.kk; H.pick(null); await w(50); const back = [...document.querySelectorAll('#xside button')].find(b => b.textContent.includes('заводской')); yes('есть «Вернуть заводской вид»', !!back); back?.click(); await w(200); const f = g.UX.sty(1);
  is('заводской вид: обвеса нет', ['sp', 'sl', 'sk', 'df', 'hd', 'rf', 'ar', 'ex', 'xm'].map(k => f[k]), [0, 0, 0, 0, 0, 0, 0, 0, 0]); is('купленное осталось', [JSON.stringify(own()), JSON.stringify(get('ups', {})[id])], [o0, u0]); say(`вид ${kk0} > ${g.pv.kk}`); is('краска и рисунок заводские', [f.col, f.lk, f.rim, f.plate, f.num], [null, -1, null, '', null]); yes('краска гаража тоже заводская', !g.OPT.cols[id], g.OPT.cols[id]);
  H.pick('sp'); const io = H.items.findIndex(x => own().sp?.includes(x.id)); if (io >= 0) { H.deck.go(io, 1); is('купленное ставится бесплатно', H.state()[0], 'own'); const a = g.CASH; GO(); is('и деньги не тронуты', g.CASH, a); }
  // машина едет со всем этим
  window.__noin = 1; window.__auto = 0.9; g.OPT.mode = 7; g.start(); run(14, () => g.st == 'race'); run(6); g.draw(); yes('поехала', g.P.dist > 60, g.P.dist);
  return end();
})();
