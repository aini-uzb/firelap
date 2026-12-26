// Переключатели рядом с кнопкой гонки: машины города убираются и возвращаются, детализация меняется через перезапуск, игра сама выезжает на старт
(async () => {
  const g = __g, a = window.__args || '', w = t => new Promise(q => setTimeout(q, t)), out = [], bad = [], $ = i => document.getElementById(i);
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__auto = 0.9;
  const is = (t, v, q) => (v === q ? out.push(`верно: ${t}`) : bad.push(`${t}: ${JSON.stringify(v)} вместо ${JSON.stringify(q)}`)),
    press = (row, name) => { const s = [...document.querySelectorAll('.x-quick .x-grp')].find(e => e.textContent.startsWith(row)), b = [...s.querySelectorAll('button')].find(b => b.textContent == name); b.click(); },
    traffic = () => (g.PL.cars.length > g.PL.max ? "лишние" : g.PL.max),
    race = async () => { for (let i = 0; i < 60 && g.st != 'race'; i++) await w(300); await w(2500); },
    menu = async () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(400); $('tomenu')?.click(); await w(1500); };
  const done = next => ({ ok: !bad.length, out: out.concat(bad.map(t => 'ПЛОХО: ' + t)), ...(next ? { next } : {}) });
  if (!a) {
    g.OPT.mode = 0; g.tabTo('home'); await w(900);
    for (const [n, k] of [['Нет', 0], ['Много', 10], ['Мало', 3]]) {
      press('Гражданские', n); await w(200); $('xgo').click(); await race(); is(`«${n}»: машин города`, traffic(), k); out.push(`скорость ${(g.P.speed * 3.6).toFixed(0)}`); await menu(); is('снова меню', g.st, 'menu');
    }
    press('Гражданские', 'Нет'); press('Детализация', 'Низкая'); await w(300); out.push('под кнопкой: ' + $('xsub').textContent); setTimeout(() => $('xgo').click(), 80); return done('low');
  }
  if (a == 'low') {
    await w(1500); is('детализация сохранилась', g.OPT.q, 0); await race(); is('сам выехал в гонку', g.st, 'race'); is('машин города нет', traffic(), 0); await snap('check/shots/sw_low.png'); await menu();
    is('под кнопкой не про перезапуск', /перезапуск|Загрузка/.test($('xsub').textContent), false); press('Детализация', 'Ультра'); await w(300); setTimeout(() => $('xgo').click(), 80); return done('ultra');
  }
  await w(1500); is('детализация ультра', g.OPT.q, 3); await race(); is('сам выехал в гонку', g.st, 'race'); await snap('check/shots/sw_ultra.png'); return done();
})();
