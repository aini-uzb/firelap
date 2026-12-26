// Уровень, рекорды и испытания дня без игры: каждая награда один раз, дни подряд, часы назад, рекорд круга своей карты.
// node --import ./tools/phys/reg.mjs tools/qa/driver.mjs
import { is, end } from './netlab.mjs';
const Real = Date;
let now = new Real(2026, 11, 26, 12).getTime();
globalThis.Date = class extends Real {
  constructor(...a) {
    a.length ? super(...a) : super(now);
  }
  static now = () => now;
};
const day = (d, h = 12) => (now = new Real(2026, 11, d, h).getTime());
const { makeDriver, ROW } = await import(process.env.DRV || '../../game/driver.js');
const M = {},
  st = {};
let cash = 0,
  map = 0;
const store = { get: (k, d) => (k in M ? JSON.parse(M[k]) : d), set: (k, v) => (M[k] = JSON.stringify(v)) },
  make = () => makeDriver({ store, stat: () => st, done: () => [], stars: () => ({}), career: () => ({}), map: () => map, car: () => 'Тест', pay: n => (cash += n) });
let D = make();
// сделать всё, что просят сегодня
const all = () => D.today().forEach(q => (st[q.k] = (st[q.k] || 0) + q.n)),
  got = f => {
    const c = cash;
    f();
    return cash - c;
  },
  claim = () => [0, 1, 2].reduce((a, i) => a + D.claim(i), 0);
is('утром ничего не готово', [D.ready(), claim(), cash], [0, 0, 0]);
all();
const sum = D.today().reduce((a, q) => a + q.pay, 0);
is('готовы все три', D.ready(), 3);
is('награда и премия за первый день', got(claim), sum + ROW[0]);
is('второй раз не платит', got(claim), 0);
D = make();
is('после перезапуска тоже', [got(claim), D.row()], [0, { n: 1, today: true }]);
day(27);
is('новый день: забирать нечего', [got(() => D.roll()), D.ready(), D.row()], [0, 0, { n: 1, today: false }]);
all();
day(28);
is('вчерашнее отдаётся само, второй день подряд', [got(() => D.roll()) > ROW[1], D.row().n], [true, 2]);
is('и только раз', got(() => D.roll()), 0);
all();
got(claim);
is('третий день', D.row(), { n: 3, today: true });
// часы назад
day(27);
is('часы на день назад: ничего не платится', got(() => D.roll()), 0);
all();
is('вчерашнее второй раз не заработать', got(claim), 0);
day(28);
all();
is('вернули часы: сегодняшнее тоже не повторить', got(claim), 0);
day(30);
is('пропустил день: счёт с начала', [got(() => D.roll()), D.row()], [0, { n: 0, today: false }]);
all();
is('снова первый день', got(claim) > ROW[0] && D.row().n, 1);
for (let d = 1; d <= 40; d++) {
  now = new Real(2027, 0, d, 12).getTime();
  D.roll();
  all();
  claim();
}
is('за сорок дней запись не растёт', Object.keys(store.get('day').h).length <= 14, true);
is('премия по кругу из семи дней', ROW.includes(ROW[D.row().n - 1]), true);
// рекорды круга
M.bestG = '61.5';
M.best3 = '300.1';
M.best_red = '95.2';
is('лучший круг у каждой карты свой', [0, 1, 2, 3].map(m => D.recs(m).lap?.v ?? null), [61.5, 300.1, null, 95.2]);
map = 2;
is('рекорд побережья', [D.rec('lap', 120), D.rec('lap', 130), D.recs(2).lap.v], [true, false, 120]);
is('другие карты не тронуты', D.recs(1).lap.v, 300.1);
// уровень
const E = make();
E.grew();
st.kill = (st.kill || 0) + 500;
is('новый уровень оплачен один раз', [got(() => E.grew()) > 0, got(() => E.grew())], [true, 0]);
end();
