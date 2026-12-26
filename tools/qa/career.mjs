// Карьера без окна: настоящие функции из main.js (награда, «Дальше», что открыто, приезд на другую карту) и настоящая починка сохранений.
// Восемь глав подряд, перескоки, повторы, проигрыш, сохранение версии 2.1. node --import ./tools/phys/reg.mjs tools/qa/career.mjs
import './dom.mjs';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { LS } from './ls.mjs';
import { is, end } from './netlab.mjs';
globalThis.localStorage = new LS({});
const { CAREER, MODES, TASKS, starsOf } = await import('../../game/modes.js'),
  { heal } = await import('../../game/saves.js'),
  { TRACKS, trackOf } = await import('../../game/tracks.js'),
  { LANDN } = await import('../../game/lands.js'),
  { CARS } = await import('../../game/car.js'),
  J = JSON.stringify,
  SRC = fs.readFileSync(new URL('../../game/main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'),
  cut = (a, b) => {
    const i = SRC.indexOf(a),
      j = SRC.indexOf(b, i);
    if (i < 0 || j < 0) throw Error('в main.js не нашлось: ' + (i < 0 ? a : b));
    return SRC.slice(i, j);
  };
// страница: записи на диске, загрузка читает их заново, как настоящая игра
const make = new Function(
  'X',
  `const { CAREER, MODES, store, stat, CF_, save, pay, sessionStorage, hasCar, Acc, MENU } = X;
  let { CAR_, OPT } = X, CUR = null, fin = {}, RUN = {};
  const CF = k => CUR && CUR[k] != null ? CUR[k] : OPT[k];
  ${cut('function wayNext(i) {', '// в комнате звёзды за место')}
  const ${cut('wayOpen = i =>', '\n// заезд на другой карте')}
  ${cut('function travelIn(s) {', '\nfunction headUI')}
  return { payout, wayNext, wayOpen, travelIn, CAR: () => CAR_, OPT, stage(i, s, run) { CUR = CAREER[i]; fin = { s }; RUN = { kill: 0, tram: 0, props: 0, cash: 0, ...run }; payout(); return fin; } };`,
);
const LSS = new LS({}),
  ses = new LS({});
let L = LSS;
const load = () => {
  heal(L);
  const store = { get: (k, d) => JSON.parse(L.getItem('pk_' + k) ?? 'null') ?? d, set: (k, v) => L.setItem('pk_' + k, J(v)) },
    OPT = { map: 0, lvl: 1, stage: 0, ...store.get('opt2', {}) },
    STAT = store.get('stat', {}),
    G = { cash: store.get('cash', 0), STAT };
  Object.assign(
    G,
    make({ CAREER, MODES, store, OPT, CAR_: store.get('career', {}), stat: (k, v, max) => (STAT[k] = max ? Math.max(STAT[k] || 0, v) : (STAT[k] || 0) + v), save: () => store.set('opt2', OPT), pay: n => store.set('cash', (G.cash -= n)), sessionStorage: ses, hasCar: () => true, Acc: { name: '' }, MENU: { flow: { put() {} } } }),
  );
  G.done = () => (store.set('stat', STAT), store.set('opt2', OPT));
  return G;
};
const map = i => CAREER[i].map | 0,
  chaps = [...new Set(CAREER.map((_, i) => map(i)))];

// ---------- сами главы
is('глав восемь, по порядку', chaps, [0, 1, 2, 3, 10, 11, 12, 13]);
is('ступеней', [CAREER.length, chaps.map(m => CAREER.filter((_, i) => map(i) == m).length)], [49, [14, 5, 5, 5, 5, 5, 5, 5]]);
is('у каждой главы карта есть и открыта', chaps.filter(m => m && !(LANDN[m] && TRACKS.some(t => t.id == m))), []);
is('у каждой ступени режим, награда, имя и описание', CAREER.map((s, i) => (MODES[s.mode] && s.pay > 0 && s.n && s.t && s.lvl >= 0 && s.lvl <= 3 && s.tod >= 0 && s.tod <= 3 ? '' : i)).filter(v => v !== ''), []);
is('каждая глава кончается боссом', chaps.map(m => !!CAREER.findLast((_, i) => map(i) == m).boss), chaps.map(() => true));
is('имена ступеней не повторяются внутри главы', chaps.filter(m => new Set(CAREER.filter((_, i) => map(i) == m).map(s => s.n)).size != CAREER.filter((_, i) => map(i) == m).length), []);

// ---------- всё подряд с чистого сохранения, перезапуск игры при каждой смене карты
{
  let G = load(),
    i = 0,
    sum = 0,
    n = 0;
  const path = [],
    bad = [];
  for (; i >= 0 && n < 200; n++) {
    if (!G.wayOpen(i)) bad.push('закрыта ' + i);
    if (CAREER[i + 1] && map(i + 1) == map(i) && G.wayOpen(i + 1)) bad.push('открыта раньше времени ' + (i + 1));
    // сначала проигрыш: ничего не открылось
    let f = G.stage(i, 0);
    sum += f.c;
    if (G.CAR()[i] || f.up_ || f.c != 50) bad.push('проигрыш ' + i + ' ' + J(f));
    const s = 1 + (n % 3);
    f = G.stage(i, s);
    const st = s * [180, 260, 360, 480][CAREER[i].lvl];
    if (f.c != Math.round((CAREER[i].pay + st) / 10) * 10 || f.pay.reduce((a, q) => a + q[1], 0) != f.c) bad.push('награда ' + i + ' ' + J(f));
    sum += f.c;
    path.push(i);
    G.done();
    const to = G.wayNext(i);
    // карточка в итогах называет ту же ступень, куда ведёт кнопка
    const name = to < 0 || path.length == CAREER.length ? 'Все ступени позади' : map(to) == map(i) ? CAREER[to].t : 'Дальше «' + CAREER[to].n + '»';
    if (f.up_?.s != name) bad.push(`после ${i} карточка «${f.up_?.s}», а кнопка ведёт на «${CAREER[to]?.n}»`);
    if (path.length == CAREER.length) break;
    if (map(to) != map(i)) {
      // «Дальше» на другую карту: перезагрузка и записка
      ses.setItem('pk_go', J({ v: 2, t: Date.now(), by: '', map: map(to), stage: to }));
      G.OPT.map = map(to);
      G.done();
      G = load();
      const q = G.travelIn(ses.getItem('pk_go'));
      if (!q?.ok || q.stage != to || G.OPT.stage != to) bad.push('не приехал на ' + to + ' ' + J(q));
    }
    i = to;
  }
  is('49 ступеней подряд: по порядку, каждая открыта, награды и надписи верны', [path, bad], [CAREER.map((_, i) => i), []]);
  is('деньги сошлись', G.cash, sum);
  is('звёзды сохранились все', Object.keys(load().CAR()).length, 49);
  is('счёт пройденных для заданий', G.STAT.car5, 49);
  const c = G.cash,
    f = G.stage(48, 1);
  is('повтор последней: 15 %, звёзды не упали', [f.c, G.cash - c, G.CAR()[48], f.up_ ?? null], [Math.round((20000 * 0.15 + 480) / 10) * 10, f.c, Math.max(1, 1 + (48 % 3)), null]);
  is('всё пройдено: «Дальше» после главы ведёт просто на следующую, после последней кнопки нет', [G.wayNext(13), G.wayNext(28), G.wayNext(48)], [14, 29, -1]);
}

// ---------- сохранение версии 2.1: 29 ступеней, четыре главы
{
  const old = { 0: 3, 1: 1, 2: 2, 3: 3, 4: 1, 5: 2, 14: 3, 15: 2, 24: 1 },
    base = () => ({
      pk_career: J(old),
      pk_cash: '48210',
      pk_opt2: J({ car: 11, map: 3, stage: 24, lvl: 2, have: ['e30', 'supra'], sty: {}, own: {}, tod: 3, laps: 1, q: 2 }),
      pk_stat: J({ kill: 40, win: 9, car5: 9, cs: { 11: 4 } }),
      pk_done: J([0, 1, 13, 18]),
      pk_stars: J({ race: 3, duel: 2 }),
      pk_rec: J({ les: { race1: { v: 401.2, c: 'E30' } }, 0: { smash: { v: 21, c: 'E30' } } }),
      pk_ups: J({ e30: { e: 4, t: 2 } }),
      pk_v9: '1',
      pk_v10: '1',
      pk_v11: '1',
      pk_v12: '1',
    });
  L = new LS(base());
  const was = L.all();
  is('починка ничего не трогает', [heal(L), L.all()], [[], was]);
  const G = load();
  is('пройденное на месте', G.CAR(), old);
  is('открыты: первые ступени всех глав и следующие за пройденными', [...CAREER.keys()].filter(i => G.wayOpen(i)), [0, 1, 2, 3, 4, 5, 6, 14, 15, 16, 19, 24, 25, 29, 34, 39, 44]);
  let f = G.stage(6, 2);
  is('продолжил город: открыта следующая ступень', [f.up_.t, G.wayNext(6)], [CAREER[7].n, 7]);
  // все старые пройдены до последней
  const full = Object.fromEntries([...Array(28).keys()].map(i => [i, 3]));
  L = new LS({ ...base(), pk_career: J(full) });
  const H = load();
  f = H.stage(28, 1);
  is('Viper пройден: дальше первая новая глава, а не «Карьера пройдена»', [f.up_.t, f.up_.s, H.wayNext(28)], ['Глава пройдена', 'Дальше «Свет кольца»', 29]);
  // в 2.1 карьера была пройдена целиком
  L = new LS({ ...base(), pk_career: J({ ...full, 28: 2 }) });
  const K = load();
  is('карьера 2.1 пройдена целиком: новые главы открыты, старое не пропало', [Object.keys(K.CAR()).length, [29, 30, 34, 39, 44].map(i => K.wayOpen(i))], [29, [true, false, true, true, true]]);
  const c = K.cash;
  f = K.stage(28, 3);
  is('повтор Viper: 15 % и кнопка в новую главу', [f.c, K.cash - c, K.CAR()[28], K.wayNext(28)], [Math.round((12000 * 0.15 + 3 * 480) / 10) * 10, f.c, 3, 29]);
  // перескок: прошёл Ташкент, а город брошен на пятой
  L = new LS(base());
  const S = load();
  for (const i of [29, 30, 31, 32]) S.stage(i, 1);
  f = S.stage(33, 1);
  is('после Tiger: следующая глава, карточка и кнопка про одно', [f.up_.s, S.wayNext(33)], ['Дальше «Выше озера»', 34]);
  for (const i of [...Array(15).keys()].map(k => 34 + k)) f = S.stage(i, 1);
  is('после Cobra: кнопка ведёт к брошенной ступени города, она открыта', [f.up_.s, S.wayNext(48), S.wayOpen(6)], ['Дальше «' + CAREER[6].n + '»', 6, true]);
  is('записка на закрытую ступень не пускает', S.travelIn(J({ v: 2, t: Date.now(), by: '', map: 0, stage: 9 })), null);
  is('записка на несуществующую тоже', S.travelIn(J({ v: 2, t: Date.now(), by: '', map: 0, stage: 77 })), null);
}
// ---------- прежняя версия игры открывает новое сохранение и обратно: лишние ступени не теряются тихо
{
  // настоящие данные версии 2.1 из git, если метка на месте
  let v = null;
  try {
    v = p => execSync('git show v2.1:game/' + p, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 });
    v('modes.js');
  } catch {
    v = null;
  }
  if (v) {
    const list = t => [...t.matchAll(/^ {2}S\('([^']+)', (\d), \{([^}]*)\}, (\d+)/gm)].map(m => m.slice(1, 5).join('|')),
      a = list(v('modes.js')),
      b = list(fs.readFileSync(new URL('../../game/modes.js', import.meta.url), 'utf8'));
    is('29 ступеней версии 2.1 стоят на своих местах с теми же условиями и наградами', [a.length, b.slice(0, 29)], [29, a]);
    const ids = t => [...t.matchAll(/^\s*\{?\s*id: '([A-Za-z0-9]+)'/gm)].map(m => m[1]),
      cars = [...ids(v('car.js')).filter(k => k != 'S'), ...[...v('carnew.js').matchAll(/^ {2}\{"id": "([a-z0-9]+)"/gm)].map(m => m[1])];
    is('машины версии 2.1 стоят под теми же номерами, всего ' + cars.length, CARS.slice(0, cars.length).map(c => c.id), cars);
  } else console.log('        метки v2.1 в git нет, сверка с ней пропущена');
}
end();
