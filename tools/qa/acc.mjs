// Аккаунты без окон: у нового игрока чужих машин и деталей нет, вход возвращает своё до буквы, битые настройки ничего не ломают.
// node --import ./tools/phys/reg.mjs tools/qa/acc.mjs
import './dom.mjs';
import { LS } from './ls.mjs';
import { is, end } from './netlab.mjs';
const J = JSON.stringify,
  err = async f => {
    try {
      await f();
      return '';
    } catch (e) {
      return e.message;
    }
  };
const opt = { q: 3, vol: 0.4, car: 7, last: 7, have: ['civic', 'e30'], own: { A: { sp: [5] } }, sty: { A: { sp: 5 } }, cols: { A: 12 }, stage: 9 },
  L = (globalThis.localStorage = new LS({ pk_opt2: J(opt), pk_cash: '9000', pk_ups: J({ A: { e: 4 } }), pk_career: J({ 0: 3 }), pk_v9: '1', pk_v10: '1', pk_v11: '1', pk_v12: '1', pk_keys: J({ k: { gas: ['KeyI'] }, p: {} }), pk_day: J({ d: 20261226 }) }));
const { Acc } = await import('../../game/account.js');
await Acc.make('Вася', 'парол1');
await Acc.start();
is('первый аккаунт забирает прогресс гостя', [Acc.name, L.getItem('pk_cash'), JSON.parse(L.getItem('pk_opt2'))], ['Вася', '9000', opt]);
const vasya = Acc.snap();
await Acc.make('Petya', 'secret');
await Acc.start();
is('новый игрок: ни денег, ни карьеры, ни улучшений', [Acc.name, L.getItem('pk_cash'), L.getItem('pk_career'), L.getItem('pk_ups')], ['Petya', null, null, null]);
is('ни чужих машин, ни деталей, ни краски: только настройки экрана и звука', JSON.parse(L.getItem('pk_opt2')), { q: 3, vol: 0.4 });
is('клавиши компьютера остались', L.getItem('pk_keys'), vasya.pk_keys);
L.setItem('pk_cash', '55');
const petya = Acc.snap();
await Acc.enter('вася', 'парол1');
is('вошёл первый: его прогресс до буквы', new LS(Acc.snap()).all(), new LS(vasya).all());
await Acc.enter('petya', 'secret');
is('вернулся второй', new LS(Acc.snap()).all(), new LS(petya).all());
is('неверный пароль ничего не трогает', [await err(() => Acc.enter('вася', 'нет')), new LS(Acc.snap()).all()], ['Логин или пароль не подходит', new LS(petya).all()]);
Acc.guest();
await Acc.start();
is('гость с нуля', [Acc.name, L.getItem('pk_cash')], ['', null]);
await Acc.enter('petya', 'secret');
L.setItem('pk_opt2', '{обрыв');
is('настройки испорчены: новый аккаунт всё равно создаётся', await err(() => Acc.make('Коля', '12345')), '');
await Acc.enter('petya', 'secret');
is('и деньги второго целы', L.getItem('pk_cash'), '55');
// место кончилось посреди смены игрока
L.max = [...L.m].reduce((a, [k, v]) => a + k.length + v.length, 0) + 60;
const was = L.all(),
  e = await err(() => Acc.enter('вася', 'парол1'));
is('место кончилось: прогресс второго цел', [!!e, L.getItem('pk_cash')], [true, '55']);
is('и первого тоже', JSON.parse(L.getItem('pk_acc')).L['вася'].data.pk_cash, '9000');
L.max = Infinity;
is('потом смена проходит', [await err(() => Acc.enter('вася', 'парол1')), L.getItem('pk_cash')], ['', '9000']);
end();
