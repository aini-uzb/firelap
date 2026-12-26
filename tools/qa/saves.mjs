// Сохранения без окон: испорченные чинятся, здоровые не трогаются, перенос заменяет всё разом и возвращается назад.
// node --import ./tools/phys/reg.mjs tools/qa/saves.mjs
import { LS } from './ls.mjs';
import { is, end } from './netlab.mjs';
const { heal, pack, parse, unpack, undo, hasUndo, about } = await import('../../game/saves.js');
const J = JSON.stringify,
  good = () => ({
    pk_cash: '15300', pk_ups: J({ A: { e: 3, g: 1 }, civic: { w: 8 } }), pk_career: J({ 0: 3, 1: 1, 14: 2 }), pk_stat: J({ kill: 40, air: 1.83, cs: { 0: 1, 3: 1 }, top: 341.2 }), pk_done: J([0, 4, 7]),
    pk_stars: J({ race: 3, gates: 1 }), pk_opt2: J({ q: 2, car: 3, have: ['civic', 'e30'], own: { A: { sp: [5] } }, sty: { A: { sp: 5, col: 255 } }, cols: { A: 1 }, stage: 2, mode: 0, lvl: 2, rv: 7, laps: 3, tod: 3, wet: 3, tr: 1, vol: 0.6 }),
    pk_rec: J({ 0: { lap: { v: 201.4, c: 'M3' } }, les: { race1: { v: 300 } } }), pk_day: J({ d: 20261226, b: { kill: 3 }, g: [1, 0, 0], row: 2, last: 20261225 }), pk_nick: J('Бобур'), pk_nset: J({ laps: 2 }), pk_v9: '1', pk_v10: '1', pk_v11: '1', pk_v12: '1',
    pk_bestG: '199.8', pk_ghostG: J([0, 1.2, 2.4]), pk_keys: J({ k: { gas: ['KeyI'] }, p: {} }), pk_lt: J(['UHD', 1]), pk_acc: J({ L: { вася: { n: 'Вася' } } }), pk_me: J({ n: 'Вася' }),
  });
{
  const L = new LS(good());
  is('здоровое сохранение не тронуто', [heal(L), L.all()], [[], new LS(good()).all()]);
}
{
  const bad = { pk_cash: '"много"', pk_ups: '[1,2]', pk_career: '7', pk_stat: '3', pk_done: '{}', pk_stars: '"x"', pk_opt2: J({ stage: 99, mode: -1, lvl: 'профи', sty: 5, have: 'civic', car: 2, vol: 0.5, rv: 7 }), pk_rec: '{"0":{"lap":5}}', pk_day: '4', pk_nick: '{}', pk_nset: '[]', pk_films: '5', pk_gifts: '{}', pk_ghostG: '{обрыв', pk_bestG: '-4', pk_v9: '1' },
    L = new LS({ ...good(), ...bad }),
    H = heal(L);
  is('всё испорченное найдено', H.sort(), Object.keys(bad).filter(k => k != 'pk_v9').sort());
  is('годная часть настроек осталась', JSON.parse(L.getItem('pk_opt2')), { car: 2, vol: 0.5, rv: 7 });
  is('негодное убрано', ['pk_cash', 'pk_ups', 'pk_career', 'pk_done', 'pk_ghostG'].map(k => L.getItem(k)), [null, null, null, null, null]);
  is('прежнее отложено', JSON.parse(L.getItem('pk_bad')).data.pk_career, '7');
  is('второй раз чинить нечего', heal(L), []);
  is('аккаунты и вид графики не тронуты', [L.getItem('pk_acc'), L.getItem('pk_lt')], [good().pk_acc, good().pk_lt]);
}
{
  const L = new LS({ pk_cash: '-50', pk_career: J({ 0: 3, 1: 9, 77: 2, x: 1 }), pk_ups: J({ A: { e: 40, w: -1, t: 'a' } }), pk_done: J([1, 1, 500, 'a']) });
  heal(L);
  is('минус, лишние звёзды и ступени', [L.getItem('pk_cash'), L.getItem('pk_career'), L.getItem('pk_ups'), L.getItem('pk_done')], ['0', '{"0":3,"1":3}', '{"A":{"e":8}}', '[1]']);
}
{
  // перенос на другой компьютер
  const A = new LS(good()),
    code = pack(A);
  is('в код не уходят аккаунты и вид графики этого компьютера', Object.keys(JSON.parse(code).data).filter(k => /acc|me$|lt/.test(k)), []);
  const B = new LS({ pk_cash: '20', pk_career: J({ 5: 3 }), pk_stars: J({ duel: 3 }), pk_best3: '250', pk_lt: '"свой"', pk_acc: '{}' }),
    was = B.all();
  is('что внутри, словами', about(parse(code)), { cash: 15300, career: 3, tasks: 3, stars: 4 });
  is('просмотр ничего не меняет', B.all(), was);
  delete globalThis.__frozen;
  unpack('\uFEFF' + code + '\n', B);
  const { pk_undo, ...now } = B.all(),
    want = { ...good(), pk_lt: '"свой"', pk_acc: '{}' };
  delete want.pk_me;
  is('на другом компьютере ровно тот же прогресс, чужое не примешалось', now, new LS(want).all());
  is('старый прогресс из памяти поверх не ляжет', globalThis.__frozen, 1);
  is('вернуть прежнее', [hasUndo(B), undo(B)], [true, true]);
  const { pk_undo: _, ...back } = B.all();
  is('прежнее вернулось целиком', back, was);
}
for (const [n, t] of [['пустая строка', ''], ['обрезанный код', pack(new LS(good())).slice(0, 300)], ['чужой файл', '{"game":"doom","data":{}}'], ['пустой', '{"game":"polny-krug","data":{}}'], ['битые деньги', J({ game: 'polny-krug', data: { ...good(), pk_cash: '"abc"' } })], ['битая карьера', J({ game: 'polny-krug', data: { ...good(), pk_career: '5' } })], ['число вместо данных', '5'], ['null', 'null']]) {
  const L = new LS(good()),
    was = L.all();
  let e = '';
  try {
    unpack(t, L);
  } catch (x) {
    e = x.message;
  }
  is(n + ': отказ понятный, прогресс цел', [/^(Это не сохр|Сохранение)/.test(e), L.all()], [true, was]);
}
{
  // не хватило места посреди замены
  const L = new LS({ pk_cash: '77', pk_career: '{"0":1}' }, 900),
    was = L.all();
  let e = '';
  try {
    unpack(pack(new LS({ ...good(), pk_ghostG: J(Array(300).fill(1.25)) })), L);
  } catch (x) {
    e = x.message;
  }
  is('не хватило места: всё как было', [/места/.test(e), L.all()], [true, was]);
}
{
  const L = new LS({ pk_best_tash: '"быстро"', pk_ghost_tash: '5', pk_best_solt: '88.4', pk_ghost_solt: '[1,2]' });
  is('рекорды новых карт проверяются так же', [heal(L).sort(), L.all().pk_best_solt, L.all().pk_ghost_solt], [['pk_best_tash', 'pk_ghost_tash'], '88.4', '[1,2]']);
}
// две тысячи случайно испорченных сохранений: после починки всё нужного вида, второй раз чинить нечего, здоровое не задето
{
  let s = 7,
    worse = 0,
    twice = 0,
    lost = 0,
    first = '';
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647),
    pick = L => L[(R() * L.length) | 0],
    junk = () => pick(['', '{', 'null', 'undefined', '0', '-1', '1e999', '"x"', '[]', '{}', '[null]', '{"a":null}', 'NaN', '{"0":{"0":{}}}', 'true', '[[[[1]]]]', '"' + 'ы'.repeat(300) + '"', '{"__proto__":{"x":1}}']),
    kind = v => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v),
    G = good();
  for (let i = 0; i < 2000; i++) {
    const b = { ...G },
      hit = new Set();
    for (let n = 1 + R() * 4; n > 0; n--) {
      const k = pick(Object.keys(G).filter(k => !/pk_(acc|me|lt)$/.test(k))),
        v = b[k];
      hit.add(k);
      b[k] = R() < 0.4 ? junk() : R() < 0.5 ? v.slice(0, (R() * v.length) | 0) : v.replace(/\d+/g, d => (R() < 0.4 ? pick(['-5', '1e9', '"a"', 'null', '[]', '{}', '7.7']) : d));
    }
    const L = new LS(b);
    heal(L);
    const A = L.all();
    for (const k in A) {
      let v;
      try {
        v = JSON.parse(A[k]);
      } catch {
        worse++;
        first ||= k + ' ' + A[k];
        continue;
      }
      if (G[k] && !/pk_(day|bestG|v\d+|keys|bad)$/.test(k) && kind(v) != kind(JSON.parse(G[k]))) {
        worse++;
        first ||= k + ' ' + A[k];
      }
    }
    if (JSON.parse(A.pk_cash ?? '0') < 0 || heal(L).length) twice++;
    for (const k in G) if (!hit.has(k) && A[k] !== G[k]) lost++;
  }
  is('две тысячи испорченных сохранений: негодного не осталось, со второго раза чинить нечего, здоровое не задето', [worse, twice, lost, first], [0, 0, 0, '']);
}
end();
