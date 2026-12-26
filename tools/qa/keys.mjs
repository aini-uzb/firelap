// Клавиши и геймпад: тысячи случайных переназначений с перезапусками. Одна кнопка делает одно дело, после перезапуска всё то же.
// node --import ./tools/phys/reg.mjs tools/qa/keys.mjs
import { LS } from './ls.mjs';
import { is, end } from './netlab.mjs';
globalThis.window ||= globalThis;
globalThis.localStorage = new LS();
let n = 0;
const open = async () => (await import('../../game/keys.js?' + ++n)).KB;
let K = await open();
const all = (K, p) => K.ALL.map(([id]) => [id, p ? K.pads(id) : K.keys(id)]),
  dup = K => [0, 1].flatMap(p => { const L = all(K, p).flatMap(q => q[1]); return L.filter((c, i) => c == null || L.indexOf(c) != i); }),
  act = K => all(K).every(([id, L]) => L.every(c => K.act(c) == id)),
  C = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyG', 'KeyC', 'KeyX', 'Space', 'Shift', 'ControlLeft', 'ArrowUp', 'ArrowLeft', 'Digit1', 'Digit2', 'Mouse0', 'Mouse2', 'WheelUp', 'WheelDown', 'Enter', 'Tab', 'KeyM', 'KeyP', 'Numpad5'];
is('заводские без повторов', dup(K), []);
let s = 7;
const rnd = k => ((s = (s * 16807) % 2147483647), s % k);
let bad = 0, lost = 0, off = 0, len = 0;
for (let i = 0; i < 3000; i++) {
  const id = K.ALL[rnd(K.ALL.length)][0],
    p = rnd(4) == 0,
    c = rnd(9) == 0 ? null : p ? rnd(17) : C[rnd(C.length)];
  if (c != null && !p && !K.can(id, c)) continue;
  K.set(id, rnd(2), c, p);
  if (dup(K).length) bad++;
  if (!act(K)) off++;
  if (all(K).some(q => q[1].length > 2)) len++;
  if (i % 10 == 0) {
    const was = JSON.stringify([all(K), all(K, 1)]);
    K = await open();
    if (JSON.stringify([all(K), all(K, 1)]) != was) lost++;
  }
}
is('3000 замен: повторов нет', bad, 0);
is('каждая клавиша включает своё дело', off, 0);
is('не больше двух клавиш на дело', len, 0);
is('после 300 перезапусков всё как поставил игрок', lost, 0);
K.reset();
is('сброс возвращает заводские', [K.same(), dup(K)], [true, []]);
K = await open();
is('и после перезапуска', K.same(), true);
for (const [t, v] of [['обрыв', '{"k":'], ['не то', '[1,2]'], ['число', '5'], ['чужое', '{"k":{"gas":"KeyW","нет":["KeyP"]},"p":{"gas":[99]}}'], ['повтор в файле', '{"k":{"gas":["KeyI"],"brk":["KeyI"]}}']]) {
  localStorage.setItem('pk_keys', v);
  K = await open();
  is('испорчено (' + t + '): клавиши есть, повторов нет', [K.keys('gas').length > 0 || K.keys("brk").length > 0, dup(K), act(K)], [true, [], true]);
}
end();
