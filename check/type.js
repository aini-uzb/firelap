// Можно ли печатать настоящими клавишами во всех полях: вход, пароль, имя и код комнаты, сумма другу, номер машины, код сохранения
(async () => {
  const { g, $, w, say, yes, is, end } = (await import('./check/qa_lib.js')).qa(), { Acc } = await import(new URL('account.js', location.href).href);
  const NIK = 'racer' + String(Math.random()).slice(2, 7); // проба идёт не первый раз: прежний логин уже занят
  const keys = async s => { for (const c of s) await snap('key:' + (/\d/.test(c) ? 'Digit' + c : 'Key' + c.toUpperCase())); await w(60); };
  const type = async (i, name, s, want = s) => { if (!i) return yes(name + ': поле есть', false); i.focus(); i.value = ''; await w(60); await keys(s); is('печатается: ' + name, i.value.replace(/\s/g, '').toLowerCase(), want); };
  // вход: логин, Enter ведёт к паролю, Enter входит
  Acc.name = ''; g.UX.account(); await w(500); let F = [...document.querySelectorAll('#acc input')]; await type(F[0], 'логин', 'boss1');
  await snap('key:Enter'); await w(80); is('Enter ведёт к паролю', document.activeElement === F[1], true); await type(F[1], 'пароль', 'qwe12'); await snap('check/shots/type.png'); await snap('key:Enter');
  for (let i = 0; i < 40 && !$('acc').querySelector('.x-err').textContent; i++) await w(100); is('Enter входит, неверный пароль объяснён', /не подходит/.test($('acc').querySelector('.x-err').textContent), true);
  // новый аккаунт целиком руками: логин, пароль, кнопка
  [...document.querySelectorAll('#acc button')].find(b => /Создать аккаунт/.test(b.textContent)).click(); await w(300); F = [...document.querySelectorAll('#acc input')]; await type(F[0], 'новый логин', NIK); await type(F[1], 'новый пароль', 'pass55');
  const k = [...document.querySelectorAll('#acc button')].find(b => b.textContent.trim() == 'Создать'); yes('кнопка «Создать» есть', !!k); await snap('check/shots/type2.png');
  await Acc.make(F[0].value, F[1].value); await Acc.start(); is('аккаунт из набранного создан', Acc.name, NIK); let er = ''; Acc.guest(); await Acc.enter(NIK, 'pass55').catch(e => (er = e.message)); is('и вход по нему работает', er, ''); await Acc.start();
  g.UX.accClose(); g.UX.account(); await w(300); [...document.querySelectorAll('#acc button')].find(b => /Сменить пароль/.test(b.textContent))?.click(); await w(300); F = [...document.querySelectorAll('#acc input')]; await type(F[0], 'нынешний пароль', 'pass55'); await type(F[1], 'смена пароля', 'new77'); g.UX.accClose();
  // комната
  g.tabTo('net'); await w(500); F = [...document.querySelectorAll('.x-page[data-p=net] input')]; await type(F[0], 'имя в комнате', 'samir'); await type(F[1], 'код комнаты', '4821');
  const N = g.NET, was = [N.R, N.code, N.F, N.host]; Object.assign(N, { R: { presence: async () => {} }, code: '4821', host: 1, F: [{ p: 1, slot: 0, fp: { car: 12, nm: 'Друг', n: 'Друг', r: 0 } }] }); g.tabTo('home'); g.tabTo('net'); await w(700); await type([...document.querySelectorAll('.x-page[data-p=net] input')].at(-1), 'сумма другу', '2500'); [N.R, N.code, N.F, N.host] = was; g.tabTo('home');
  // номер машины и гоночный номер
  g.tabTo('shop'); g.SHOP.pick('plt'); await w(500); F = [...document.querySelectorAll('#menu input')].filter(i => i.offsetParent && !/range|color/.test(i.type)); await type(F[0], 'надпись на номере', 'king7'); await type(F[1], 'гоночный номер', '77'); g.tabTo('home');
  // код сохранения
  g.UI2.openSets(); await w(300); for (const b of document.querySelectorAll('#sets .x-wing.l .x-key[aria-pressed]')) { if (!/Сохранение/.test(b.textContent)) continue; b.click(); await w(300); const a = document.querySelector('#sets textarea,#sets input:not([type=range],[type=color],[type=file],[type=checkbox])'); if (a) await type(a, 'код сохранения', 'abc123'); else say('в «Сохранении» поля нет'); } g.UI2.closeSets();
  return end();
})();
