// Случайный старт: настоящими нажатиями пробуем завести гонку там, где её заводить нельзя. Где кнопка и должна заводить, запуск ровно один. args: повторов на случай
(async () => {
  const { g, $, w, say, bad, is, yes, vis, till, still, end, args } = (await import('./check/qa_lib.js')).qa(), N = +args[0] || 3;
  const K = c => snap('key:' + c), SC = g.SC, at = () => $('menu').dataset.w, run0 = [];
  let n = 0; const L0 = SC.launch, C0 = SC.cover;
  let ride = 0;
  // считаем сами запуски, а не надписи на кнопках: отъезд, шторка, переезд на другую карту
  SC.launch = (...a) => { n++; }; SC.cover = (...a) => { ride ? (ride = 0) : n++; }; const S0 = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k == 'pk_go') { n++; ride = 1; return; } return S0.call(this, k, v); };
  const hit = async e => { const r = e.getBoundingClientRect(); await snap(`click:${Math.round(r.left + r.width / 2)},${Math.round(r.top + r.height / 2)}`); };
  const open = async t => { g.MENU.open('home'); await w(60); g.MENU.open(t); await w(500); await still(); };
  const T = async (name, f, want = 0) => { let k = 0, e = ''; for (let i = 0; i < N; i++) { n = 0; ride = 0; g.MENU.flow.busy = 0; try { await f(i); } catch (x) { e = String(x).slice(0, 90); } await w(60); k += n; SC.on = SC.on == 'go' ? null : SC.on; } run0.push([name, k - want * N]); (k != want * N || e ? bad : say)(`${name}: запусков ${k} за ${N}${want ? ', надо ' + want * N : ''}${e ? ', ошибка ' + e : ''}`); };
  g.OPT.mode = 0; g.OPT.stage = 0; g.tabTo('home'); await w(900);
  const sel = p => document.querySelector(`.x-page[data-p=${p}] .x-card[aria-pressed=true]`);
  for (const [p, t] of [['mode', 'режим'], ['map', 'карта'], ['way', 'ступень карьеры']]) {
    await T(`${t}: щелчок по уже выбранной карточке`, async () => { await open(p); await hit(sel(p)); });
    await T(`${t}: два быстрых щелчка`, async () => { await open(p); const b = sel(p); await hit(b); await hit(b); });
    await T(`${t}: Enter на карточке`, async () => { await open(p); sel(p).focus(); await K('Enter'); });
    await T(`${t}: Enter без фокуса`, async () => { await open(p); document.activeElement?.blur?.(); await K('Enter'); });
    await T(`${t}: пробел на карточке`, async () => { await open(p); sel(p).focus(); await K('Space'); });
  }
  await T('главная: Enter без фокуса', async () => { await open('home'); document.activeElement?.blur?.(); await K('Enter'); });
  await T('главная: главная кнопка', async () => { await open('home'); await hit($('xgo')); }, 1);
  await T('главная: два быстрых щелчка по кнопке', async () => { await open('home'); await hit($('xgo')); await hit($('xgo')); }, 1);
  await T('гараж: главная кнопка', async () => { await open('car'); await hit($('xgo')); }, 1);
  await T('режимы: выбрал другой и старт', async i => { await open('mode'); const L = document.querySelectorAll('#xmodes .x-card'); await hit(L[i % 2 ? 0 : 2]); await w(120); await hit($('xgo')); }, 1);
  g.OPT.mode = 0;
  await T('трасса: другая карта и старт', async i => { await open('map'); const L = document.querySelectorAll('.x-mapc'); await hit(L[(g.OPT.map + 1) % 4]); await w(120); await hit($('xgo')); }, 1);
  g.OPT.dmap = g.OPT.map;
  await T('другая детализация и старт', async i => { const q = g.OPT.q; g.OPT.q = q ? 0 : 1; await open('map'); await hit($('xgo')); g.OPT.q = q; }, 1);
  await T('гараж: щелчок по выбранной машине', async () => { await open('car'); await hit(sel('car')); });
  await T('гараж: Enter в поиске', async () => { await open('car'); const f = document.querySelector('.x-find input'); f.focus(); await K('Enter'); await K('Enter'); });
  await T('испытания дня: кнопка испытания', async () => { await open('day'); const b = [...document.querySelectorAll('.x-day .x-key')].find(b => !/Забрать/.test(b.textContent)); if (b) await hit(b); }, 1);
  // нажал на одной кнопке, отпустил на другой
  await T('перетаскивание с пустого места на кнопку', async () => { await open('mode'); const r = $('xgo').getBoundingClientRect(); $('menu').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 400 })); $('xgo').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: r.left + 9, clientY: r.top + 9 })); });
  // зажатый Enter: первый открывает окно, повторы не должны пройти дальше
  await T('зажатый Enter с главной', async () => { await open('home'); $('xgo').focus(); $('xgo').click(); await w(30); for (let i = 0; i < 12; i++) { const a = document.activeElement; const e = new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', repeat: true, bubbles: true, cancelable: true }); if ((a || document.body).dispatchEvent(e) && a?.tagName == 'BUTTON') a.click(); await w(25); } }, 1);
  SC.launch = L0; SC.cover = C0; Storage.prototype.setItem = S0;
  say('всего лишних запусков: ' + run0.reduce((a, b) => a + b[1], 0));
  return end();
})();
