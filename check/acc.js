// Аккаунты: создать, выйти, войти, чужой прогресс не смешивается, владелец без пароля не входит, окно на экране
(async () => {
  const { g, $, w, say, bad, yes, is, end, get, put, vis, cut } = (await import('./check/qa_lib.js')).qa(), { Acc, RICH } = await import(new URL('account.js', location.href).href), { OWNER } = await import(new URL('owner.js', location.href).href);
  const err = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
  put('cash', 1234); put('career', { 0: 2 });
  is('сначала никто не вошёл', [Acc.asked(), Acc.name], [false, '']);
  yes('короткий пароль не берёт', /4 знака/.test(await err(() => Acc.make('Вася', '1'))));
  yes('логин владельца занят', /занят/.test(await err(() => Acc.make(OWNER.show, 'qwerty12'))));
  await Acc.make('Вася', 'парол1'); await Acc.start(); is('первый аккаунт забрал прогресс гостя', [Acc.name, get('cash', 0), get('career', {})], ['Вася', 1234, { 0: 2 }]);
  await Acc.make('Petya', 'secret'); await Acc.start(); is('второй начинает с нуля', [Acc.name, get('cash', 0), get('career', {})], ['Petya', 0, {}]); put('cash', 777);
  yes('чужой пароль не подходит', /не подходит/.test(await err(() => Acc.enter('вася', 'secret'))));
  await Acc.enter('ВАСЯ', 'парол1'); await Acc.start(); is('вернулся первый', [Acc.name, get('cash', 0)], ['Вася', 1234]);
  await Acc.enter('petya', 'secret'); await Acc.start(); is('вернулся второй', [Acc.name, get('cash', 0)], ['Petya', 777]);
  Acc.guest(); await Acc.start(); is('гость начинает с нуля', [Acc.name, get('cash', 0)], ['', 0]);
  yes('владелец без пароля не войдёт', /не подходит/.test(await err(() => Acc.enter(OWNER.show, '1234'))));
  localStorage.setItem('pk_me', JSON.stringify({ n: OWNER.show, k: 'ab'.repeat(32) })); await Acc.start(); is('подделка ключа не проходит', Acc.own, false);
  await Acc.enter('petya', 'secret'); await Acc.start(); await Acc.change('secret', 'newpass'); yes('старый пароль больше не подходит', !!(await err(() => Acc.enter('petya', 'secret')))); is('новый подходит', await err(() => Acc.enter('petya', 'newpass')), '');
  // владелец: деньги не кончаются (ключ подменяем только в проверке)
  Acc.own = true; g.UX.spend(5000); is('у владельца деньги не кончаются', g.UX.cash(), RICH); Acc.own = false; g.UX.spend(RICH - 100); is('у остальных кончаются', g.UX.cash(), 100);
  g.UX.account(); await w(400); yes('окно открыто', vis('acc')); cut('окно аккаунта', $('acc')); await snap('check/shots/acc1.png');
  Acc.name = ''; g.UX.account(); await w(300); cut('окно входа', $('acc')); await snap('check/shots/acc2.png'); g.UX.accClose(); yes('окно закрыто', !vis('acc'));
  await w(300); await snap('check/shots/acc3.png');
  return end();
})();
