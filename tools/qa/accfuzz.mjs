// Свет погас посреди смены игрока: на каждом шаге записи. После нового запуска у обоих игроков весь прогресс на месте.
// node --import ./tools/phys/reg.mjs tools/qa/accfuzz.mjs [подробно]
import './dom.mjs';
import { LS } from './ls.mjs';
import { is, end } from './netlab.mjs';
const loud = process.argv[2],
  J = JSON.stringify;
// вход считает отпечаток пароля честно и долго: здесь берём готовые отпечатки по паролю
const memo = new Map(),
  D = crypto.subtle.deriveBits.bind(crypto.subtle);
let pw = '';
const imp = crypto.subtle.importKey.bind(crypto.subtle);
crypto.subtle.importKey = (a, k, ...r) => ((pw = new TextDecoder().decode(k)), imp(a, k, ...r));
crypto.subtle.deriveBits = async (o, k, n) => {
  const id = pw + J([...o.salt]);
  if (!memo.has(id)) memo.set(id, await D({ ...o, iterations: 10 }, k, n));
  return memo.get(id);
};
globalThis.localStorage = new LS({});
const { Acc } = await import('../../game/account.js');
class Off extends LS {
  constructor(o, left) {
    super(o);
    this.left = left;
  }
  setItem(k, v) {
    if (this.left-- <= 0) throw Error('свет погас');
    super.setItem(k, v);
  }
  removeItem(k) {
    if (this.left-- <= 0) throw Error('свет погас');
    super.removeItem(k);
  }
}
const use = L => (globalThis.localStorage = L),
  prog = () => {
    const s = Acc.snap();
    return [s.pk_cash ?? null, s.pk_career ?? null, s.pk_ups ?? null, s.pk_stat ?? null];
  },
  fill = (c, k) => {
    localStorage.setItem('pk_cash', '' + c);
    localStorage.setItem('pk_career', J({ 0: k }));
    localStorage.setItem('pk_ups', J({ A: { e: k } }));
    localStorage.setItem('pk_stat', J({ kill: c }));
    localStorage.setItem('pk_opt2', J({ q: 1, car: k, have: ['e30'] }));
  };
// исходное: гость с прогрессом, двое с аккаунтами; сейчас играет первый
use(new LS({}));
await Acc.make('Anna', 'aaaa');
fill(100, 1);
await Acc.make('Boris', 'bbbb');
fill(200, 2);
Acc.guest();
fill(300, 3);
await Acc.enter('Anna', 'aaaa');
const base = localStorage.all(),
  WANT = { Anna: ['100', J({ 0: 1 }), J({ A: { e: 1 } }), J({ kill: 100 })], Boris: ['200', J({ 0: 2 }), J({ A: { e: 2 } }), J({ kill: 200 })], '': ['300', J({ 0: 3 }), J({ A: { e: 3 } }), J({ kill: 300 })] };
const OPS = {
  'вход другого игрока': () => Acc.enter('Boris', 'bbbb'),
  'играть гостем': async () => Acc.guest(),
  'новый игрок': () => Acc.make('Vera', 'cccc'),
  'новый пароль': async () => (await Acc.start(), Acc.change('aaaa', 'dddd')),
};
for (const [n, f] of Object.entries(OPS)) {
  const bad = [];
  let steps = 0;
  for (let k = 0; ; k++) {
    use(new Off(base, k));
    let cut = 0;
    try {
      await f();
    } catch (e) {
      if (!/свет погас|Не хватило места/.test(e.message)) throw e;
      cut = 1;
    }
    if (!cut) {
      steps = k;
      break;
    }
    let after = localStorage.all();
    // и починка тоже может оборваться, на любом своём шаге
    for (let j = 0; j < 30; j++) {
      use(new Off(after, j));
      try {
        Acc.mend();
        break;
      } catch {
        const L = new LS(localStorage.all());
        use(L);
        Acc.mend();
        const x = L.all();
        use(new LS(after));
        Acc.mend();
        if (J(x) != J(localStorage.all())) bad.push([k, 'починка оборвалась на шаге ' + j]);
      }
    }
    // новый запуск: каждый по очереди входит к себе, порядок любой
    for (const order of [['Anna', 'Boris', ''], ['Boris', '', 'Anna'], ['', 'Anna', 'Boris']]) {
      use(new LS(after));
      Acc.mend();
      await Acc.start();
      for (const who of order) {
        try {
          if (who) await Acc.enter(who, who == 'Anna' ? 'aaaa' : 'bbbb').catch(e => (who == 'Anna' && n == 'новый пароль' ? Acc.enter(who, 'dddd') : Promise.reject(e)));
          else Acc.guest();
          await Acc.start();
          if (J(prog()) != J(WANT[who])) bad.push([k, order.join('>'), who || 'гость', prog()]);
        } catch (e) {
          bad.push([k, order.join('>'), who || 'гость', e.message]);
        }
      }
    }
  }
  if (loud) for (const b of bad) console.log('   ', J(b));
  is(`${n}: обрыв на любом из ${steps} шагов, у всех всё на месте`, bad.length, 0);
}
// место кончилось посреди смены: у второго прогресс больше, чем у первого
{
  const big = JSON.parse(base.pk_acc);
  big.L.boris.data.pk_ghost_x = 'x'.repeat(5000);
  const o = { ...base, pk_acc: J(big) },
    size = q => Object.entries(q).reduce((a, [k, v]) => a + k.length + v.length, 0);
  let fail = 0;
  const bad = [];
  for (let m = 0; m < 6000; m += 50) {
    const L = use(new LS(o, size(o) + m));
    const e = await Acc.enter('Boris', 'bbbb').then(() => '', e => e.message);
    if (!e) continue;
    fail++;
    await Acc.start();
    if (e != 'Не хватило места на диске. Всё осталось как было') bad.push([m, e]);
    if (Acc.name != 'Anna' || J(L.all()) != J(o)) bad.push([m, 'изменилось']);
  }
  is('место кончилось на любом шаге: отказов ' + (fail > 5 ? 'много' : fail) + ', всё как было', bad.slice(0, 3), []);
}
end();
