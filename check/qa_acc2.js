// Смена игрока настоящими кнопками окна «Аккаунт», с перезапусками: машины, обвес и деньги у каждого свои. Сам проходит все загрузки, args не нужны
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, put, vis, till, end, args } = (await import('./check/qa_lib.js')).qa(), step = +args[0] || 0; window.__noin = 1;
  const next = (n, f) => { const r = end(); window.__bye = 1; setTimeout(f, 250); return { ...r, next: '' + n }; }, key = t => [...document.querySelectorAll('#acc button')].find(b => b.textContent.trim().startsWith(t)), me = () => document.querySelector('#acc .x-name')?.textContent;
  const fill = (n, p) => { const [a, b] = document.querySelectorAll('#acc input'); a.value = n; b.value = p; }, X = g.CARS.filter(c => c.ext && c.pr && !c.off).map(c => c.id);
  const mine = () => [g.CASH, g.OPT.have || [], Object.keys(g.OPT.own || {}).length, Object.keys(g.OPT.sty || {}).length, Object.keys(get('career', {})).length];
  if (step == 0) { g.CASH = 5000; g.UX.spend(0); put('career', { 0: 3, 1: 1 }); g.OPT.have = [X[0]]; g.OPT.own = { W: { sp: [5] } }; g.OPT.sty = { W: { sp: 5 } }; g.UX.save?.(); put('opt2', g.OPT); return next(1, () => { g.UX.account(); key('Создать аккаунт').click(); fill('Вася', 'парол1'); key('Создать').click(); }); }
  g.UX.account(); await w(200);
  if (step == 1) { is('первый аккаунт забрал всё, что накатал гость', [me(), mine().slice(1)], ['Вася', [[X[0]], 1, 1, 2]]); yes('деньги не меньше прежних', g.CASH >= 5000, g.CASH); g.UX.accClose(); g.CASH = 6000; g.UX.spend(0); return next(2, () => { g.UX.account(); key('Выйти из аккаунта').click(); }); }
  if (step == 2) { is('вышел: гость с нуля, чужих машин нет', [!!document.querySelector('#acc input'), mine()], [true, [0, [], 0, 0, 0]]); return next(3, () => { key('Создать аккаунт').click(); fill('Petya', 'secret'); key('Создать').click(); }); }
  if (step == 3) { is('второй игрок с нуля', [me(), mine()], ['Petya', [0, [], 0, 0, 0]]); g.UX.accClose(); g.CASH = 77; g.UX.spend(0); g.OPT.have = [X[1]]; put('opt2', g.OPT); return next(4, () => { g.UX.account(); key('Выйти из аккаунта').click(); }); }
  if (step == 4) return next(5, () => { key('Вася').click(); document.querySelectorAll('#acc input')[1].value = 'парол1'; key('Войти').click(); });
  if (step == 5) { is('вернулся первый: всё его и ничего чужого', [me(), mine()], ['Вася', [6000, [X[0]], 1, 1, 2]]); return end(); }
})();
