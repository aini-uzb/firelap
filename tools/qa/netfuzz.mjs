// Комната: сотни случайных вечеров подряд. Двое-четверо входят, выходят, теряют связь, меняют условия, жмут «Готов» когда попало.
// После каждой неразберихи все должны собраться, увидеть одни условия, стартовать вместе, получить все попадания и чужие финиши.
// node --import ./tools/phys/reg.mjs tools/qa/netfuzz.mjs [сколько] [первый номер] [подробно]
import { seed } from './clock.mjs';
const { WIRE, wait, till, player } = await import('./netlab.mjs');
const N = +(process.argv[2] || 100),
  S0 = +(process.argv[3] || 1),
  talk = process.argv[4];
const R = () => Math.random(),
  one = L => L[(R() * L.length) | 0];
let bad = 0,
  races = 0,
  acts = 0;
const same = s => {
  const { by, wx, v, ...q } = s || {};
  return JSON.stringify(q);
};
for (let k = S0; k < S0 + N; k++) {
  seed(k * 7919);
  WIRE.lag = 5 + R() * 180;
  WIRE.jit = R() * 90;
  WIRE.ids.clear();
  const log = [],
    say = s => (log.push((performance.now() / 1000).toFixed(1) + ' ' + s), talk && console.log(log.at(-1))),
    fail = s => {
      bad++;
      console.log(`ПЛОХО   заход ${k}: ${s}\n        ${log.slice(-14).join('\n        ')}`);
    };
  let n = 2 + ((R() * 3) | 0),
    A = player('Хозяин'),
    G = [A];
  await A.N.create();
  const code = A.N.code;
  if (!code) {
    fail('комната не создалась: ' + A.N.err);
    continue;
  }
  for (let i = 1; i < n; i++) G.push(player('Гость' + i));
  await Promise.all(G.slice(1).map(async g => (await wait(R() * 1500), g.N.join(code))));
  const ends = [];
  let round = 0;
  try {
    for (; round < 3; round++) {
      // неразбериха
      for (let a = 0, m = 2 + R() * 8; a < m; a++) {
        const g = one(G),
          B = G.length > 1 ? one(G.slice(1)) : null,
          x = R();
        acts++;
        if (x < 0.3) say(g.name + ' готов ' + (g.N.rdy ? 0 : 1)), g.N.R && g.N.ready(g.N.rdy ? 0 : 1);
        else if (x < 0.5) {
          const key = one(['laps', 'dmg', 'pk', 'tr']),
            v = (R() * 4) | 0;
          say(g.name + ' ставит ' + key + ' ' + v);
          g.nset(key, v);
        } else if (x < 0.62) say(B.name + ' вышел'), B.N.quit();
        else if (x < 0.74) say(B.name + ' входит'), B.N.busy || B.N.R || B.N.auto || B.N.join(code);
        else if (x < 0.88) {
          const late = R() < 0.5 ? 0 : R() * 6000;
          say(B.name + ' теряет связь, заметят через ' + (late | 0));
          B.peer?.destroyed || B.cut(100 + R() * 900, late);
        } else if (x < 0.94) for (const q of G) q.st != 'menu' && (say(q.name + ' в меню'), q.menu());
        else if (x > 0.97) {
          // игра хозяина вылетела или перезапустилась посреди чего угодно: он возвращается под тем же кодом
          const t = 1000 + R() * 40000,
            c = R() < 0.6;
          say(`у хозяина игра ${c ? 'вылетела' : 'перезапустилась'}, вернётся через ${t | 0}`);
          c ? A.crash() : A.again();
          await wait(t);
          A = G[0] = player(A.name);
          await A.N.create(code);
          if (!A.N.R) fail('хозяин не вернулся в свою комнату: ' + A.N.err);
        } else {
          // закрыл игру и открыл заново
          const i = G.indexOf(B);
          say(B.name + ' закрыл игру и открыл заново');
          [() => B.again(), () => B.kill(), () => B.crash()][(R() * 3) | 0]();
          G[i] = player(B.name);
          G[i].N.join(code);
        }
        await wait(R() < 0.4 ? R() * 60 : R() * 2500);
      }
      // успокоились: все в меню, кто выпал, входит снова
      say('— собираемся');
      for (const g of G) g.N.R && g.N.ready(0);
      await wait(1500); // гонка, на которую уже согласились, успевает начаться
      for (const g of G) g.menu();
      await till(() => G.every(g => !g.N.job), 100);
      for (let i = 0; i < 4 && G.some(g => !g.N.R); i++) {
        await wait(7000); // прежнее место освободилось
        await Promise.all(G.slice(1).map(g => g.N.R || g.N.join(code)));
      }
      await wait(9000);
      if (!A.N.R || A.N.code != code) {
        fail('комната хозяина пропала: ' + A.N.err);
        break;
      }
      const all = n - 1;
      if (G.some(g => g.N.F.length != all)) {
        fail('собрались не все: ' + G.map(g => g.name + ' ' + g.N.F.length + (g.N.err ? ' «' + g.N.err + '»' : '')).join(', '));
        break;
      }
      const want = same(A.N.cb.set());
      for (const g of G.slice(1)) if (same(g.N.F.find(f => f.p == g.N.hp)?.fp.set) != want) fail(g.name + ' видит другие условия');
      // «Готов» у всех: гонка начинается у каждого ровно один раз
      const was = G.map(g => g.started.length);
      for (const g of G) g.N.rdy && g.N.ready(0);
      await wait(1000);
      if (G.some((g, i) => g.started.length != was[i])) {
        fail('гонка началась без «Готов»');
        break;
      }
      for (const g of G) g.N.ready(1), await wait(R() * 700);
      await till(() => G.every((g, i) => g.started.length > was[i]), 8);
      await wait(300);
      const st = G.map((g, i) => g.started.length - was[i]);
      if (st.some(v => v != 1)) {
        fail('старт не у всех: ' + st + ' ' + G.map(g => JSON.stringify({ rdy: g.N.rdy, sv: g.N.sv, on: g.N.on, go: g.N.go, st: g.st, F: g.N.F.map(f => [f.fp.r, f.fp.rv, f.dm, f.fp.go]) })).join(' '));
        break;
      }
      races++;
      if (new Set(G.map(g => same(g.started.at(-1)))).size > 1) fail('условия гонки у всех разные');
      const o = G.map(g => g.N.order());
      if (new Set(o).size != n || Math.max(...o) != n - 1) fail('места на старте: ' + o);
      // каждый видит остальных на тех же местах
      for (const g of G)
        for (const f of g.N.F) {
          const h = G.find(q => q.N.me()?.peer == f.p);
          if (g.N.orderOf(f) != h?.N.order()) fail(`${g.name} видит ${h?.name} на месте ${g.N.orderOf(f)}, а он на ${h?.N.order()}`);
        }
      const d = Math.max(...G.map(g => g.N.t0)) - Math.min(...G.map(g => g.N.t0));
      if (d > WIRE.lag + WIRE.jit + 40) fail('старт разошёлся на ' + (d | 0) + ' мс при задержке ' + (WIRE.lag | 0) + '+' + (WIRE.jit | 0));
      if (R() < 0.2) {
        for (const g of G) g.menu();
        continue;
      }
      // попадания: ни одно не пропало и не повторилось
      for (const g of G) (g.hits.length = 0), (g.P.fin = null), (g.gone.length = 0);
      const sent = new Map(G.map(g => [g.N.me().peer, 0]));
      for (let i = 0; i < 12; i++) {
        const g = one(G),
          f = one(g.N.F);
        g.N.kick(f, 1, 1, 2, 0, 1);
        sent.set(f.p, sent.get(f.p) + 1);
        await wait(R() * 80);
      }
      await wait(5000);
      for (const g of G) if (g.hits.length != sent.get(g.N.me().peer)) fail(`${g.name}: попаданий ${g.hits.length}, а послали ${sent.get(g.N.me().peer)}`);
      if (G.some(g => g.gone.length)) fail('кто-то «вышел», хотя все едут');
      // финиш: у всех одна таблица
      for (const g of G) (g.P.fin = +(60 + R() * 20).toFixed(3)), await wait(R() * 400);
      await wait(1500);
      const T = G.map(g => {
        const L = [[g.name, g.P.fin], ...g.N.F.map(f => [g.N.name(f), f.fp.fin])].sort((a, b) => a[1] - b[1]);
        return JSON.stringify(L);
      });
      if (new Set(T).size > 1) fail('итоги у всех разные: ' + T.join(' / '));
      for (const g of G) g.menu(), await wait(R() * 500);
    }
  } catch (e) {
    fail('ошибка ' + e.stack);
  }
  for (const g of G) g.kill();
  await wait(1000);
}
console.log(bad ? `ИТОГ: ПЛОХО ${bad}, заходов ${N}` : `ИТОГ: ВСЁ ВЕРНО. Заходов ${N}, поступков ${acts}, гонок ${races}`);
process.exit(bad ? 1 : 0);
