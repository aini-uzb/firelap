// Каталог новых трасс: названия здесь, длину, высоты, трамплины и схему считает из готовой геометрии. Запуск: node --import ./tools/phys/reg.mjs tools/tracks_new.mjs
// Пишет game/tracks_new.js. sn короткое имя до 9 букв для строки комнаты. Поля len, lo, hi, ramps, cuts, start, line те же, что в tracks_data.js. ready ставится только после приёмки
globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }) };
globalThis.window = globalThis;
const { buildTrack } = await import('../game/sim.js'), { LANDN } = await import('../game/lands.js'), { writeFileSync } = await import('fs');
const NEW = [
  { land: 'marina', sn: 'Марина', of: 2, n: 'Марина', s: 'Порт, причалы и широкий проспект у моря', tip: 'Нижняя улица короче, но тесная: сбрось скорость до щита', ready: 1 },
  { land: 'arch', sn: 'Арка', of: 3, n: 'Арка', s: 'Каменные ворота и сухое русло под скалами', tip: 'Решай у щита: русло короче, но руля меньше', ready: 1 },
  { land: 'ozero', sn: 'Озеро', of: 1, n: 'У озера', s: 'Мостик, берег и поворот вдоль воды', tip: 'Старая дорога срезает угол у воды', ready: 1 },
  { land: 'pereval', sn: 'Перевал', of: 1, n: 'Перевал', s: 'Ущелье, тесная связка и длинный выход', tip: 'Обгоняй на выходе из связки', ready: 0 },
  { land: 'serpan', sn: 'Серпантин', of: 2, n: 'Серпантин', s: 'Подъём в горы, тоннель и быстрый спуск', tip: 'Нижняя галерея экономит шпильку', ready: 1 },
  { land: 'motel', sn: 'Мотель', of: 3, n: 'Мотель', s: 'Дуэльная прямая и старое шоссе у мотеля', tip: 'Старое шоссе короче, главная прямая быстрее', ready: 0 },
  { land: 'tash', sn: 'Ташкент', n: 'Ташкент · Свет кольца', s: 'Эстакады, бульвар с чинарами, канал и стеклянный квартал', tip: 'Верхний путь открывает линию для выстрела, нижний прячет от огня', ready: 1, full: 1 },
  { land: 'fan', sn: 'Фаны', n: 'Фанские высоты', s: 'Озеро, скальная галерея, шпильки и мост над ущельем', tip: 'Штольня короткая и тесная, в объезде больше зарядов', ready: 0, full: 1 },
  { land: 'dry', sn: 'Порт', n: 'Сухой порт', s: 'Ряды контейнеров, краны, склады и развязка в два уровня', tip: 'Нижний проезд короче, сверху видно всех', ready: 0, full: 1 },
  { land: 'salt', sn: 'Горизонт', n: 'Солёный горизонт', s: 'Белая равнина, ветряки, узкая дамба и технопарк', tip: 'Сервисная петля короче, но тормозить надо рано', ready: 0, full: 1 },
];
const out = [];
for (const q of NEW) {
  const id = LANDN.indexOf(q.land);
  if (q.sn.length > 9) throw Error('длинное короткое имя: ' + q.sn);
  if (id < 0) continue;
  const T = buildTrack(q.land), X = Array.from(T.x), Z = Array.from(T.z), a = Math.min(...X), b = Math.max(...X), e = Math.min(...Z), d = Math.max(...Z), k = 1000 / Math.max(b - a, d - e), ox = (1000 - (b - a) * k) / 2, oy = (1000 - (d - e) * k) / 2;
  const m = (x, z) => Math.round(1000 - ox - (x - a) * k) + ',' + Math.round(1000 - oy - (z - e) * k), st = Math.max(1, Math.round(T.N / 260)), P = [];
  for (let i = 0; i < T.N; i += st) P.push(m(X[i], Z[i]));
  const cuts = (T.forks || []).map(F => { const L = F.draw(T).flat(), s = Math.max(1, Math.round(L.length / 14)), o = []; for (let i = 0; i < L.length; i += s) o.push(m(L[i][0], L[i][1])); o.push(m(...L[L.length - 1])); return o.join(' '); });
  const { land, n, sn, s, tip, of, ready, full } = q;
  out.push({ id, land, kind: full ? 'full' : 'short', ...(of != null ? { of } : {}), n, sn, s, tip, shot: land, len: Math.round(T.L), lo: Math.round(Math.min(...T.y)), hi: Math.round(Math.max(...T.y)), ramps: T.ramps.length, cuts, start: m(X[0], Z[0]), line: P.join(' '), ready: !!ready });
  console.log(id, land, n, Math.round(T.L), out.at(-1).lo, out.at(-1).hi, 'трамплинов', T.ramps.length, 'развилок', cuts.length, ready ? 'готова' : 'закрыта');
}
writeFileSync('game/tracks_new.js', '// Новые трассы для каталога меню. Собирает tools/tracks_new.mjs из геометрии, руками не править: названия и ready лежат там\n// id номер карты (OPT.map), of полная карта, на которой стоит короткое кольцо, shot имя картинки в assets/tiles\nexport const NEWTRACKS = ' + JSON.stringify(out).replaceAll('},{', '},\n  {').replace('[{', '[\n  {').replace(/}\]$/, '},\n]') + ';\n');
