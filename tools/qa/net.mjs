// Комната без окон: вход, выход, обрыв, повторный вход, трое и четверо, настройки, старые попадания. Всё на настоящих net.js и online.js.
// node --import ./tools/phys/reg.mjs tools/qa/net.mjs [номера частей через запятую]
import fs from 'node:fs';
import './clock.mjs'; // часы на перемотке: занятый компьютер проверку не сбивает
import { player, wait, till, is, end, WIRE } from './netlab.mjs';
const only = process.argv[2]?.split(',').map(Number),
  part = async (n, t, f) => {
    if (only && !only.includes(n)) return;
    console.log('--- ' + n + '. ' + t);
    await f();
  };
const pair = async (...names) => {
  const G = names.map(n => player(n)),
    [H, ...L] = G;
  await H.N.create();
  for (const g of L) await g.N.join(H.N.code);
  await till(() => G.every(g => g.N.F.length == names.length - 1), 4);
  return G;
};
const race = async (...G) => {
  for (const g of G) g.N.ready();
  return till(() => G.every(g => g.st == 'race'), 4);
};

await part(1, 'двое: вход, гонка, выход, снова вход к тому же хозяину', async () => {
  const [A, B] = await pair('Хозяин', 'Гость');
  is('видят друг друга', [A.N.F.length, B.N.F.length, A.N.host, B.N.host], [1, 1, true, false]);
  is('гонка началась у обоих', await race(A, B), true);
  B.N.kick(B.N.F[0], 3, 3, 2, 0, 1);
  B.N.kick(B.N.F[0], 3, 3, 2, 0, 1);
  B.N.arm(0, 0, []);
  B.N.broke([[1, 1, 1, 1]]);
  B.N.toss([[5, 1, 1, 1, 0]]);
  await wait(200);
  is('попаданий дошло', [A.hits.length, A.arms.length, A.broke.length, A.tossed.length], [2, 1, 1, 1]);
  await B.N.quit();
  B.menu();
  await wait(700);
  is('хозяин видит, что гость вышел', [A.N.F.length, A.gone], [0, ['Гость']]);
  A.menu();
  await B.N.join(A.N.code || B.code0 || '');
  is('гость вошёл снова', [B.N.F.length, B.N.err], [1, '']);
  A.hits.length = A.arms.length = A.broke.length = A.tossed.length = 0;
  is('вторая гонка началась', await race(A, B), true);
  await wait(100);
  B.N.kick(B.N.F[0], 3, 3, 1, 0, 1);
  B.N.arm(1, 0, []);
  B.N.broke([[2, 2, 2, 2]]);
  B.N.toss([[6, 1, 1, 1, 0]]);
  await wait(200);
  is('старые попадания и выстрелы второй раз не приходят', [A.hits.length, A.arms.length, A.broke.length, A.tossed.length], [1, 1, 1, 1]);
  A.kill(), B.kill();
});

await part(2, 'гость меняет настройку в новой комнате: старые просьбы не повторяются', async () => {
  const [A, B] = await pair('Х1', 'Г');
  B.nset('laps', 7);
  await till(() => A.edits.length, 2);
  is('просьба дошла', A.edits, [['laps', 7]]);
  await B.N.quit();
  const C = player('Х2');
  await C.N.create();
  await B.N.join(C.N.code);
  await till(() => C.N.F.length, 3);
  B.nset('tod', 1);
  await till(() => C.edits.length, 2);
  await wait(100);
  is('в новой комнате только новая просьба', [C.edits, C.set.laps], [[['tod', 1]], 1]);
  A.kill(), B.kill(), C.kill();
});

await part(3, 'хозяин закрыл игру; гость входит в другую комнату и гонка там начинается', async () => {
  const [A, B] = await pair('Х1', 'Г');
  is('первая гонка', await race(A, B), true);
  A.menu(), B.menu();
  await wait(600);
  is('вторая гонка', await race(A, B), true);
  A.kill();
  await till(() => B.N.err, 9);
  is('гость узнал, что хозяин вышел', [!!B.N.err, B.N.R, B.N.rdy, B.N.go], [true, null, 0, 0]);
  B.menu();
  const C = player('Х2');
  await C.N.create();
  await B.N.join(C.N.code);
  is('вошёл в другую', [B.N.F.length, B.N.err], [1, '']);
  is('гонка в другой комнате началась у обоих', await race(C, B), true);
  B.kill(), C.kill();
});

await part(4, 'смена карты: первым загрузился гость, потом гость вышел', async () => {
  // после смены карты все открывают комнату с тем же кодом заново. Гость с быстрым диском бывает первым
  const code = '4321',
    A = player('Хозяин'),
    B = player('Быстрый'),
    C = player('Третий');
  const pb = B.N.join(code, 20);
  await wait(500);
  const pa = A.N.create(code);
  await wait(300);
  const pc = C.N.join(code, 20);
  await Promise.all([pa, pb, pc]);
  await till(() => [A, B, C].every(g => g.N.F.length == 2), 4);
  is('собрались втроём, код прежний', [A.N.F.length, B.N.F.length, C.N.F.length, A.N.code, A.N.host], [2, 2, 2, code, true]);
  await B.N.quit();
  await wait(800);
  is('гость вышел, а хозяин и третий остались вместе', [A.N.F.length, C.N.F.length, A.N.err, C.N.err], [1, 1, '', '']);
  A.kill(), B.kill(), C.kill();
});

await part(5, 'четверо и пятый', async () => {
  const G = await pair('А', 'Б', 'В', 'Г');
  is('четверо', G.map(g => g.N.F.length), [3, 3, 3, 3]);
  is('места на старте у всех разные', new Set(G.map(g => g.N.order())).size, 4);
  const E = player('Д');
  await E.N.join(G[0].N.code);
  is('пятому отказано', [E.N.R, E.N.err], [null, 'В этой комнате уже четверо']);
  is('четверым он не помешал', G.map(g => g.N.F.length), [3, 3, 3, 3]);
  is('гонка вчетвером', await race(...G), true);
  // посреди гонки один вышел: у остальных порядок мест не сломался
  G[1].kill();
  await wait(800);
  is('вышел один', [G[0], G[2], G[3]].map(g => [g.N.F.length, g.gone.length]), [[2, 1], [2, 1], [2, 1]]);
  G.forEach(g => g.kill()), E.kill();
});

await part(6, 'передумал в последний момент', async () => {
  const [A, B, C] = await pair('Хозяин', 'Гость', 'Третий');
  B.N.ready(), C.N.ready();
  await wait(200);
  A.N.ready(); // хозяин пустил гонку, а гость в этот миг снял «Готов»
  B.N.ready(0);
  await wait(400);
  is('гость остался в меню, двое едут', [A.st, B.st, C.st], ['race', 'menu', 'race']);
  await till(() => A.gone.length && C.gone.length, 13);
  is('машину передумавшего с дороги убрали у обоих', [A.gone, C.gone], [['Гость'], ['Гость']]);
  is('в комнате он остался', [A.N.F.length, B.N.F.length], [2, 2]);
  A.kill(), B.kill(), C.kill();
});

await part(7, 'неверный код, нет сервера', async () => {
  const A = player('А');
  await A.N.join('99');
  is('короткий код', A.N.err, 'Код состоит из четырёх цифр');
  const t = performance.now();
  await A.N.join('9876');
  is('нет такой комнаты', [/нет/.test(A.N.err), A.N.R, A.N.busy], [true, null, false]);
  is('ответ быстрый, меньше трёх секунд', performance.now() - t < 3000, true);
  WIRE.down = 1;
  await A.N.join('9876');
  is('сервер молчит', [!!A.N.err, A.N.R, A.N.busy], [true, null, false]);
  await A.N.create();
  is('создать без сервера', [!!A.N.err, A.N.R, A.N.busy, A.N.host], [true, null, false, false]);
  WIRE.down = 0;
  A.kill();
});

await part(8, 'поменяли условия после «Готов»', async () => {
  const [A, B, C] = await pair('Хозяин', 'Гость', 'Третий');
  B.N.ready(), C.N.ready();
  await wait(150);
  A.nset('laps', 5);
  await wait(150);
  is('готовность сброшена у всех', [A.N.rdy, B.N.rdy, C.N.rdy], [0, 0, 0]);
  A.N.ready(), C.N.ready();
  await wait(150);
  B.nset('tod', 1);
  await wait(200);
  is('гость поменял: у готовых сброшено, условия дошли', [A.N.rdy, C.N.rdy, A.set.tod, C.N.F.find(f => f.p == C.N.hp).fp.set.tod], [0, 0, 1, 1]);
  B.N.ready();
  await wait(150);
  A.nset('laps', 5); // то же самое значение: ничего не изменилось
  await wait(150);
  is('то же значение готовность не снимает', B.N.rdy, 1);
  // правка и «Готов» разминулись в пути
  C.N.ready();
  await wait(150);
  WIRE.lag = 150;
  A.nset('laps', 2);
  A.N.ready();
  await wait(80);
  is('хозяин не стартует по старому согласию', [A.st, B.st, C.st], ['menu', 'menu', 'menu']);
  await wait(500);
  is('и потом тоже', [A.st, B.N.rdy, C.N.rdy], ['menu', 0, 0]);
  WIRE.lag = 20;
  is('после нового согласия едут', await race(B, C) || (await till(() => [A, B, C].every(g => g.st == 'race'), 3)), true);
  is('едут на одних и тех же условиях', new Set([A, B, C].map(g => { const { v, by, wx, ...q } = { ...g.started[0] }; return JSON.stringify(q); })).size, 1);
  A.kill(), B.kill(), C.kill();
});

await part(9, 'обрыв связи: гость сам возвращается', async () => {
  const [A, B, C] = await pair('Хозяин', 'Гость', 'Третий');
  await B.cut();
  is('связь оборвалась', [B.N.R, !!B.N.err || B.N.busy], [null, true]);
  await till(() => B.N.F.length == 2, 6);
  is('вернулся в ту же комнату', [B.N.code, B.N.err, B.N.F.length], [A.N.code, '', 2]);
  await wait(500);
  is('лишних машин ни у кого', [A.N.F.length, C.N.F.length], [2, 2]);
  is('гонка втроём', await race(A, B, C), true);
  await B.cut();
  is('посреди гонки: у него друзья пропали с дороги', B.gone.sort(), ['Третий', 'Хозяин'].sort());
  await till(() => B.N.F.length == 2, 6);
  is('вернулся в комнату, а гонка его не дёргает', [B.N.F.length, B.st, B.started.length], [2, 'race', 1]);
  A.menu(), B.menu(), C.menu();
  await wait(600);
  is('следующая гонка опять втроём', await race(A, B, C), true);
  A.kill(), B.kill(), C.kill();
});

await part(10, 'хозяин нажал «Выйти из комнаты»', async () => {
  const [A, B, C] = await pair('Хозяин', 'Гость', 'Третий');
  await A.N.quit();
  await wait(400);
  is('гости узнали сразу и не стучатся обратно', [B.N.err, C.N.err, B.N.busy, B.N.F.length], ['Хозяин закрыл комнату', 'Хозяин закрыл комнату', false, 0]);
  await A.N.create();
  is('хозяин завёл новую', [A.N.host, A.N.F.length, A.N.err], [true, 0, '']);
  A.kill(), B.kill(), C.kill();
});

await part(11, 'смена карты: адрес комнаты освободился не сразу', async () => {
  const [A, B] = await pair('Хозяин', 'Гость'),
    code = A.N.code,
    old = A.peer;
  A.kill(), B.kill();
  WIRE.ids.set('polnyy-krug-v1-duel-' + code, old); // сервер связи ещё помнит прежнее окно
  setTimeout(() => WIRE.ids.delete('polnyy-krug-v1-duel-' + code), 2500);
  const A2 = player('Хозяин'),
    B2 = player('Гость');
  await Promise.all([A2.N.create(code), B2.N.join(code, 20)]);
  await till(() => A2.N.F.length && B2.N.F.length, 4);
  is('снова вместе под тем же кодом', [A2.N.code, A2.N.host, A2.N.F.length, B2.N.F.length, A2.N.err], [code, true, 1, 1, '']);
  A2.kill(), B2.kill();
});

await part(12, 'плохая связь: 200 мс и разброс, двадцать попаданий подряд', async () => {
  WIRE.lag = 200;
  WIRE.jit = 80;
  const [A, B] = await pair('Хозяин', 'Гость');
  is('гонка началась', await race(A, B), true);
  is('старт у обоих в один миг', Math.abs(A.N.t0 - B.N.t0) < 90, true);
  for (let i = 0; i < 20; i++) B.N.kick(B.N.F[0], 1, 1, 2, 0, 1), await wait(20);
  await wait(900);
  is('каждое попадание дошло один раз', A.hits.length, 20);
  WIRE.lag = 20;
  WIRE.jit = 0;
  A.kill(), B.kill();
});
await part(13, 'четверо, у одного оборвалась связь, а хозяин заметил это на пять секунд позже', async () => {
  WIRE.lag = 20;
  WIRE.jit = 0;
  const [A, B, C, D] = await pair('Хозяин', 'Гость', 'Третий', 'Четвёртый');
  await B.cut(300, 5000);
  await till(() => B.N.F.length == 3, 8);
  is('место за ним: вернулся, а не «уже четверо»', [B.N.err, B.N.F.length, A.N.F.length, C.N.F.length, D.N.F.length], ['', 3, 3, 3, 3]);
  is('гонка вчетвером', await race(A, B, C, D), true);
  const E = player('Пятый');
  await E.N.join(A.N.code);
  is('а чужому пятому отказ сразу', E.N.err, 'В этой комнате уже четверо');
  A.kill(), B.kill(), C.kill(), D.kill(), E.kill();
});

await part(14, 'у друга старт грузился двенадцать секунд', async () => {
  const [A, B] = await pair('Хозяин', 'Гость'),
    go = B.N.cb.start;
  B.N.cb.start = s => setTimeout(() => go(s), 12500);
  A.N.ready(), B.N.ready();
  await till(() => A.gone.length, 14);
  is('пока его нет, машина не стоит столбом', [A.st, A.gone], ['race', ['Гость']]);
  await till(() => !A.gone.length, 6);
  is('поехал: машина вернулась', [B.st, A.gone], ['race', []]);
  A.kill(), B.kill();
});

await part(15, 'хозяин сменил графику: игра перезапустилась', async () => {
  const [A, B, C] = await pair('Хозяин', 'Гость', 'Третий'),
    code = A.N.code;
  A.again();
  await till(() => B.N.auto && C.N.auto, 2);
  is('гости ждут хозяина, а не выходят', [B.N.err, C.N.err], ['Хозяин перезапускает игру, ждём его', 'Хозяин перезапускает игру, ждём его']);
  await wait(3000);
  const A2 = player('Хозяин');
  await A2.N.create(code);
  await till(() => [A2, B, C].every(g => g.N.F.length == 2), 10);
  is('все снова вместе под тем же кодом', [A2.N.code, A2.N.F.length, B.N.F.length, C.N.F.length, B.N.err, C.N.err], [code, 2, 2, 2, '', '']);
  is('гонка втроём', await race(A2, B, C), true);
  A2.kill(), B.kill(), C.kill();
  const [D, E] = await pair('Хозяин', 'Гость');
  E.again();
  await till(() => !D.N.F.length, 2);
  const E2 = player('Гость');
  await E2.N.join(D.N.code, 120);
  await till(() => D.N.F.length && E2.N.F.length, 5);
  is('и гость возвращается', [D.N.F.length, E2.N.F.length], [1, 1]);
  // хозяин ушёл перезапускаться и не вернулся: гость не заперт, а может завести свою комнату или войти в другую
  D.again();
  await till(() => E2.N.auto, 2);
  await wait(700);
  const X = player('Другой');
  await X.N.create();
  is('пока ждём, кнопки живые', E2.N.busy, false);
  await E2.N.join(X.N.code);
  await till(() => E2.N.F.length && X.N.F.length, 3);
  is('вошёл в другую комнату, прежнюю не ждёт', [E2.N.code == X.N.code, E2.N.F.length, E2.N.err, E2.N.busy, E2.N.auto], [true, 1, '', false, 0]);
  X.again();
  await till(() => E2.N.auto, 2);
  await E2.N.create();
  is('или завёл свою', [E2.N.host, E2.N.code.length, E2.N.err, E2.N.busy], [true, 4, '', false]);
  const Y = player('Третий');
  await Y.N.join(E2.N.code);
  await till(() => Y.N.F.length, 3);
  E2.again();
  await till(() => Y.N.auto, 2);
  await Y.N.quit();
  await wait(1500);
  is('или вышел совсем', [Y.N.R, Y.N.code, Y.N.err, Y.N.auto > 0 && !!Y.N.job], [null, '', '', false]);
  X.kill(), Y.kill();
  D.kill(), E2.kill();
});

await part(16, 'игра вылетела посреди комнаты', async () => {
  const [A, B, C] = await pair('Хозяин', 'Гость', 'Третий'),
    code = A.N.code;
  is('в комнате отметка, куда вернуться', [A.ses.get('pk_in'), B.ses.get('pk_in')], ['h' + code, 'j' + code]);
  A.crash();
  is('после вылета отметка осталась', A.ses.get('pk_in'), 'h' + code);
  await till(() => B.N.auto && C.N.auto, 10);
  is('гости возвращаются сами', [B.N.err, B.ses.get('pk_in') ?? null], ['Связь пропала, возвращаю в комнату', null]);
  await wait(40000);
  const A2 = player('Хозяин');
  await A2.N.create(code);
  await till(() => [A2, B, C].every(g => g.N.F.length == 2), 15);
  is('хозяин загружался сорок секунд: все снова вместе', [A2.N.F.length, B.N.F.length, C.N.F.length, B.N.err, C.N.err], [2, 2, 2, '', '']);
  await C.N.quit();
  is('вышел сам: возвращаться некуда', C.ses.get('pk_in') ?? null, null);
  A2.kill();
  is('закрыл игру: тоже', A2.ses.get('pk_in') ?? null, null);
  B.kill(), C.kill();
});

await part(17, 'запуск игры: в какую комнату вернуться (код из main.js)', async () => {
  const src = fs.readFileSync(new URL('../../game/main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'),
    a = src.indexOf("    let c = null,\n      h = null;\n    try {\n      c = sessionStorage.getItem('pk_join')"),
    b = src.indexOf('\n  }\n  makeHud();', a);
  if (a < 0 || b < 0) return is('код возврата в main.js найден', [a, b], 'место в файле');
  const f = new Function('sessionStorage', 'Date', 'NET', 'tabTo', src.slice(a, b));
  const go = (o, now = 1e9) => {
    const M = new Map(Object.entries(o)),
      R = [];
    f(
      { getItem: k => M.get(k) ?? null, setItem: (k, v) => M.set(k, '' + v), removeItem: k => M.delete(k) },
      { now: () => now },
      { create: h => R.push('хозяин ' + h), join: (c, s) => R.push('гость ' + c + ' ' + s) },
      t => R.push(t)
    );
    return [R, ['pk_join', 'pk_host', 'pk_in'].filter(k => M.has(k)), M.get('pk_inT') ?? null];
  };
  is('обычный запуск: в комнату не идём', go({}), [[], [], null]);
  is('вылетел хозяин', go({ pk_in: 'h4321' }), [['net', 'хозяин 4321'], [], '1000000000']);
  is('вылетел гость', go({ pk_in: 'j4321' }), [['net', 'гость 4321 120'], [], '1000000000']);
  is('второй вылет за две минуты: остаёмся в меню', go({ pk_in: 'h4321', pk_inT: '999950000' }), [[], [], '999950000']);
  is('вылет через три минуты: снова возвращаемся', go({ pk_in: 'h4321', pk_inT: '999820000' })[0], ['net', 'хозяин 4321']);
  is('перезапуск ради графики важнее отметки', go({ pk_in: 'j1111', pk_host: '4321' }), [['net', 'хозяин 4321'], [], null]);
  is('битая отметка', [go({ pk_in: 'h12' })[0], go({ pk_in: 'мусор' })[0], go({ pk_in: '' })[0]], [[], [], []]);
});

end();
