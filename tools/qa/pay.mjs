// Перевод денег другу в комнате: сколько бы ни рвалась связь и кто бы ни вышел, денег на двоих столько же, сколько было.
// node --import ./tools/phys/reg.mjs tools/qa/pay.mjs
import './clock.mjs'; // часы на перемотке: занятый компьютер проверку не сбивает
import { player, wait, till, is, end, WIRE } from './netlab.mjs';
const node = t => ({ t, k: [], textContent: '', append(...a) { this.k.push(...a); }, replaceChildren(...a) { this.k = a; }, setAttribute() {}, all() { return [this, ...this.k.flatMap(q => q.all?.() || [])]; } });
const B = {};
let who = '';
globalThis.document = { createElement: node, getElementById: i => (B[who + i] ||= node('div')) };
const { initPay } = await import(process.env.GIFT || '../../game/gift.js');
const mk = (name, cash) => {
  const G = player(name),
    M = {};
  G.cash = cash;
  G.said = [];
  who = name;
  const Y = initPay({ NET: G.N, store: { get: (k, d) => (k in M ? JSON.parse(M[k]) : d), set: (k, v) => (M[k] = JSON.stringify(v)) }, name: () => name, cash: () => G.cash, hint: t => G.said.push(t), add: n => (G.cash = Math.max(0, G.cash + n)) });
  G.pay = (f, p) => Y.seen(f, p);
  G.away = (f, w) => Y.left?.(f, w);
  G.send = n => {
    Y.draw();
    const L = B[name + 'xpay'].all(),
      i = L.find(q => q.t == 'input');
    i.value = String(n);
    i.oninput();
    L.find(q => q.textContent == 'Отправить')?.onclick();
  };
  return G;
};
const pair = async (a = 5000, b = 100) => {
  const A = mk('А' + Math.random(), a),
    C = mk('Б' + Math.random(), b);
  await A.N.create();
  await C.N.join(A.N.code);
  await till(() => A.N.F.length && C.N.F.length);
  return [A, C];
};
const bye = async (...L) => {
  for (const G of L) {
    await G.N.quit();
    G.stop();
  }
  await wait(150);
};
{
  const [A, C] = await pair();
  A.send(1000);
  is('списано сразу', A.cash, 4000);
  A.send(1000);
  is('второй раз, пока идёт первый, не уходит', A.cash, 4000);
  await wait(400);
  is('дошло', [A.cash, C.cash, /получил/.test(A.said.at(-1))], [4000, 1100, true]);
  A.send(1000);
  await wait(400);
  is('ещё раз', [A.cash, C.cash], [3000, 2100]);
  C.send(5000);
  await wait(200);
  is('больше, чем есть, не отдать', [A.cash, C.cash], [3000, 2100]);
  C.send(2100);
  await wait(400);
  is('обратно всё', [A.cash, C.cash], [5100, 0]);
  A.send(100);
  await A.N.quit();
  await wait(400);
  is('отправил и сразу вышел: деньги у друга, второй раз не появились', [A.cash, C.cash], [5000, 100]);
  await wait(9500);
  is('и через десять секунд тоже', [A.cash, C.cash], [5000, 100]);
  await bye(A, C);
}
{
  const [A, C] = await pair();
  C.send(100);
  await wait(5);
  await A.N.quit();
  await wait(500);
  is('хозяин вышел, пока гость отправлял: сумма на двоих та же', A.cash + C.cash, 5100);
  await bye(A, C);
}
{
  const [A, C] = await pair();
  WIRE.lag = 200;
  A.send(1000);
  C.N.quit();
  await wait(900);
  WIRE.lag = 20;
  is('друг вышел раньше, чем дошло: деньги вернулись, сумма та же', [A.cash + C.cash, A.cash], [5100, 5000]);
  await bye(A, C);
}
{
  const [A, C] = await pair();
  C.cut(300);
  C.send(100);
  await wait(5);
  is('связь пропала, гость отправил: списано', C.cash, 0);
  await till(() => A.cash > 5000 || C.cash > 0, 15);
  await wait(600);
  is('вернулся сам и довёл перевод до конца', [A.cash, C.cash], [5100, 0]);
  await bye(A, C);
}
{
  const [A, C] = await pair();
  C.send(100);
  await wait(30);
  C.cut(300); // хозяин деньги взял, а подтверждение пропало вместе со связью
  await till(() => A.cash > 5000);
  await till(() => C.N.code && C.N.F.length, 15);
  await wait(800);
  is('подтверждение потерялось при обрыве: денег на двоих столько же', [A.cash, C.cash], [5100, 0]);
  await wait(9500);
  is('и потом тоже', [A.cash, C.cash], [5100, 0]);
  await bye(A, C);
}
end();
