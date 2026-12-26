// Перевод денег другу в комнате: сколько бы ни рвалась связь и кто бы ни вышел, денег на двоих столько же, сколько было.
// node --import ./tools/phys/reg.mjs tools/qa/pay.mjs [сколько случайных вечеров]
import { seed } from './clock.mjs'; // часы на перемотке: занятый компьютер проверку не сбивает
import { player, wait, till, is, end, WIRE } from './netlab.mjs';
const node = t => ({ t, k: [], textContent: '', append(...a) { this.k.push(...a); }, replaceChildren(...a) { this.k = a; }, setAttribute() {}, all() { return [this, ...this.k.flatMap(q => q.all?.() || [])]; } });
const B = {};
let who = '';
globalThis.document = { createElement: node, getElementById: i => (B[who + i] ||= node('div')) };
const { initPay } = await import(process.env.GIFT || '../../game/gift.js');
// M: что лежит на диске у этого игрока. Игру закрыли и открыли: новое окно с тем же M
const mk = (name, cash, M = {}) => {
  const G = player(name),
    me = G.N.cb.me;
  G.M = M;
  G.cash = cash;
  G.said = [];
  who = name;
  const Y = initPay({ NET: G.N, store: { get: (k, d) => (k in M ? JSON.parse(M[k]) : d), set: (k, v) => (M[k] = JSON.stringify(v)) }, name: () => name, cash: () => G.cash, hint: t => G.said.push(t), add: n => (G.cash = Math.max(0, G.cash + n)) });
  G.N.cb.me = () => ({ ...me(), pgs: Y.got?.() });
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
{
  const [A, C] = await pair();
  C.cut(3000, 3000);
  C.send(100);
  await wait(2000);
  await C.N.quit();
  is('связь мертва, ответа нет две секунды, гость вышел сам: деньги вернулись', [A.cash, C.cash], [5000, 100]);
  await bye(A, C);
}
{
  const [A, C] = await pair();
  A.send(1000);
  await wait(30);
  A.cut(300); // гость взял, а его ответ до хозяина не дошёл
  await till(() => !A.N.F.length || C.N.job, 15);
  await till(() => C.N.F.length && A.N.F.length && !C.N.job, 30);
  await wait(500);
  is('ответ гостя потерялся: вернулся и назвал номер перевода, сочлись', [A.cash, C.cash], [4000, 1100]);
  await bye(A, C);
}
// случайные вечера: переводят друг другу, теряют связь, выходят, закрывают и открывают игру. Когда все снова встретились, денег столько же
{
  let bad = 0,
    sent = 0,
    first = '';
  const N = +(process.argv[2] || 60),
    R = () => Math.random(),
    one = L => L[(R() * L.length) | 0];
  for (let k = 1; k <= N; k++) {
    seed(k * 104729);
    WIRE.lag = 5 + R() * 150;
    WIRE.jit = R() * 60;
    WIRE.ids.clear();
    const n = 2 + ((R() * 3) | 0),
      G = Array.from({ length: n }, (_, i) => mk((i ? 'Гость' : 'Хозяин') + i + '.' + k, 100000)),
      log = [];
    await G[0].N.create();
    const code = G[0].N.code,
      all = async () => {
        for (let t = 0; t < 5; t++) {
          await till(() => G.every(g => !g.N.job), 100);
          if (!G[0].N.R) await G[0].N.create(code);
          await Promise.all(G.slice(1).map(g => g.N.R || g.N.join(code)));
          await wait(9000);
          if (G.every(g => g.N.F.length == n - 1)) return true;
        }
      },
      reopen = async (i, soft) => {
        const g = G[i];
        soft ? g.again() : g.kill();
        const M = { ...g.M },
          cash = g.cash; // закрытое окно на диск больше не пишет
        await wait(300 + R() * 4000);
        G[i] = mk(g.name, cash, M);
        i ? G[i].N.join(code, 60, 'жду') : G[i].N.create(code);
      };
    await all();
    for (let a = 0, m = 6 + R() * 10; a < m; a++) {
      const x = R(),
        i = (R() * n) | 0;
      if (x < 0.55) (log.push(G[i].name + ' шлёт'), sent++, G[i].N.F.length && G[i].send(1 + ((R() * 5000) | 0)));
      else if (x < 0.75) (log.push(G[i].name + ' теряет связь'), i && G[i].peer && !G[i].peer.destroyed && G[i].cut(100 + R() * 800, R() < 0.5 ? 0 : R() * 5000));
      else if (x < 0.82) (log.push(G[i].name + ' перезапуск'), await reopen(i, 1));
      else if (x < 0.88) (log.push(G[i].name + ' закрыл и открыл'), await reopen(i, 0));
      else if (x < 0.94 && i) (log.push(G[i].name + ' вышел и вошёл'), await wait(1000), await G[i].N.quit(), G[i].N.join(code));
      await wait(R() < 0.6 ? R() * 250 : R() * 3000);
    }
    const ok = await all();
    await wait(30000);
    const sum = G.reduce((a, g) => a + g.cash, 0);
    if (!ok || sum != n * 100000) {
      bad++;
      first ||= `вечер ${k}: ${ok ? '' : 'не собрались; '}было ${n * 100000}, стало ${sum}; ${log.slice(-10).join(', ')}`;
    }
    for (const g of G) g.kill();
    await wait(500);
  }
  is(`${N} случайных вечеров, переводов ${sent}: сумма на всех не меняется`, [bad, first], [0, '']);
}
end();
