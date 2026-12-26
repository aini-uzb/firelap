// Гонщик: уровень, рекорды заездов и испытания дня. Здесь только счёт и правила, окна в pages.js.
// Сохраняет ключи lvl (за какой уровень уже награждён), rec (рекорды), day (испытания). Старые рекорды rec_smash, rec_stunt, rec_gates, bestG, best2 тоже читает
import { MODES } from './modes.js';
import { LANDN } from './lands.js';

// ---------- уровень: опыт складывается из того, что уже копится в счёте игрока, поэтому старое сохранение сразу получает свой уровень
const XPK = { kill: 12, win: 120, winelim: 120, winhunt: 90, jump: 3, near: 6, arm: 3, tram: 2, prop: 0.5, blk: 5, mine: 8, clean: 40, barrel: 5, flip: 5, stomp: 20, dbl: 2, pass: 3, roofn: 4 },
  need = l => 150 * (l - 1) + 50 * (l - 1) ** 2, // сколько опыта нужно для уровня l
  RANK = [[50, 'Легенда'], [35, 'Мастер'], [22, 'Профи'], [12, 'Гонщик'], [5, 'Уличный'], [1, 'Новичок']];

// ---------- испытания дня: [название, что сделать, счёт, сколько (три сложности), режим, номер снимка (SHOTS в menu.js), награда]
const POOL = [
  ['Охота', 'Выбей соперников: N', 'kill', [5, 7, 9], 2, 2, 900],
  ['Полёты', 'Прыгни с трамплина раз: N', 'jump', [10, 14, 18], 3, 3, 700],
  ['Бочки', 'Сделай бочек: N', 'barrel', [3, 4, 6], 3, 12, 800],
  ['Впритирку', 'Обгони вплотную раз: N', 'near', [6, 9, 12], 0, 15, 700],
  ['Победитель', 'Выиграй гонок: N', 'win', [1, 1, 2], 0, 0, 1100],
  ['Каскадёр', 'Сбей машин из потока: N', 'tram', [10, 15, 20], 2, 10, 700],
  ['Погром улиц', 'Разнеси предметов: N', 'prop', [30, 45, 60], 7, 7, 600],
  ['Полный бак', 'Собери баллонов нитро: N', 'dbl', [8, 11, 14], 0, 19, 600],
  ['Сапёр', 'Подорви соперников на минах: N', 'mine', [1, 2, 3], 0, 1, 1000],
  ['Непробиваемый', 'Отбей ударов щитом или волной: N', 'blk', [2, 3, 5], 0, 6, 800],
  ['Меткий', 'Попади оружием раз: N', 'arm', [12, 18, 25], 0, 20, 800],
  ['Без царапин', 'Проедь кругов без аварий: N', 'clean', [1, 1, 2], 0, 8, 900],
];
// премия за полный день: растёт каждый день подряд, седьмой самый щедрый
export const ROW = [500, 700, 900, 1200, 1500, 2000, 5000];

const stamp = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(),
  before = s => stamp(new Date((s / 10000) | 0, (((s / 100) | 0) % 100) - 1, (s % 100) - 1));

// o: store, stat() счёт, done() задания, stars() звёзды режимов, career() ступени, map() номер карты, car() имя машины, pay(n) отдать деньги игроку
export function makeDriver(o) {
  const A = {},
    S = o.store;
  A.xp = () => {
    const s = o.stat(),
      sum = v => Object.values(v || {}).reduce((a, b) => a + (+b || 0), 0);
    let x = 0;
    for (const k in XPK) x += (s[k] || 0) * XPK[k];
    return Math.round(x + o.done().length * 150 + sum(o.stars()) * 80 + sum(o.career()) * 120);
  };
  // l уровень, a сколько набрано внутри уровня, b сколько в нём всего, name звание
  A.level = () => {
    const x = A.xp();
    let l = 1;
    while (l < 999 && x >= need(l + 1)) l++;
    return { l, x, a: x - need(l), b: need(l + 1) - need(l), name: RANK.find(r => l >= r[0])[1] };
  };
  // выросли ли с прошлого раза: награда за каждый новый уровень. Первый раз только запоминаем
  A.grew = () => {
    const { l, name } = A.level(),
      was = S.get('lvl', 0);
    if (l === was) return null;
    S.set('lvl', l);
    if (!was || l < was) return null;
    let n = 0;
    for (let i = was + 1; i <= l; i++) n += 200 + i * 50;
    o.pay(n);
    return { l, name, pay: n };
  };

  // ---------- рекорды. Больше лучше у очков и ворот, меньше у времени и места
  const less = id => /^(race|duel|elim|lap)/.test(id);
  // у новой лесной трассы круг 23 км, старые времена с ней не сравнить: у неё своя запись
  const book = m => ({ 1: 'les', 2: 'sea', 3: 'red' })[m] ?? m;
  A.rec = (id, v, extra) => {
    const R = S.get('rec', {}),
      m = (R[book(o.map())] ||= {}),
      q = m[id];
    if (!(v > 0) || (q && (less(id) ? q.v <= v : q.v >= v))) return false;
    m[id] = { v, c: o.car(), ...extra };
    S.set('rec', R);
    return true;
  };
  A.recs = map => {
    const m = { ...(S.get('rec', {})[book(map)] || {}) };
    // рекорды очков раньше писались без карты: их ставили в городе
    if (!map) for (const id of ['smash', 'stunt', 'gates']) {
      const v = S.get('rec_' + id, 0);
      if (v && !(m[id]?.v >= v)) m[id] = { v };
    }
    // лучший круг у каждой карты свой (ключи те же, что KB в main.js)
    const lap = S.get(!map ? 'bestG' : LANDN[map] == 'les' ? 'best3' : 'best_' + LANDN[map], null);
    if (lap && !(m.lap?.v <= lap)) m.lap = { v: lap };
    return m;
  };

  // ---------- испытания дня
  let D = S.get('day', null);
  const rnd = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const plan = d => {
    const r = rnd((d * 7919) % 2147483647 || 1),
      L = POOL.map((q, i) => [r(), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]),
      P = [];
    for (const i of L) if (P.length < 3 && !(P.filter(j => POOL[j][4] == POOL[i][4]).length > 1)) P.push(i);
    return P.map((i, k) => ({ i, n: POOL[i][3][k], pay: POOL[i][6] + k * 200 }));
  };
  const stat0 = P => Object.fromEntries(P.map(p => [POOL[p.i][2], o.stat()[POOL[p.i][2]] || 0]));
  const have = (p, b) => Math.max(0, (o.stat()[POOL[p.i][2]] || 0) - (b[POOL[p.i][2]] || 0));
  // забрать награду i. Забрал все три: ещё и премия за день подряд
  const take = i => {
    const P = plan(D.d),
      p = P[i];
    if (!p || D.g[i] || have(p, D.b) < p.n) return 0;
    D.g[i] = 1;
    let n = p.pay;
    if (D.g.every(Boolean)) {
      D.row = D.last === before(D.d) ? (D.row % 7) + 1 : 1;
      D.last = D.d;
      n += ROW[D.row - 1];
    }
    return n;
  };
  // наступил новый день: выполненное, но не забранное отдаём сами. Возвращает, сколько отдали
  A.roll = () => {
    const d = stamp();
    if (D && D.d === d && D.b && D.g) return 0;
    let n = 0;
    if (D?.b && D.g && D.d < d) for (let i = 0; i < 3; i++) n += take(i);
    // часы переводили назад или поехали в другой пояс: забранное в тот день помним две недели, второй раз не платим
    const H = { ...D?.h };
    if (D?.g?.some(Boolean)) H[D.d] = D.g;
    for (const k of Object.keys(H).sort((a, b) => b - a).slice(14)) delete H[k];
    D = { d, b: stat0(plan(d)), g: [0, 1, 2].map(i => (H[d]?.[i] ? 1 : 0)), row: D?.row || 0, last: D?.last || 0, h: H };
    S.set('day', D);
    if (n) o.pay(n);
    return n;
  };
  A.claim = i => {
    A.roll();
    const n = take(i);
    if (n) {
      S.set('day', D);
      o.pay(n);
    }
    return n;
  };
  A.today = () => {
    A.roll();
    return plan(D.d).map((p, i) => {
      const [t, s, k, , mode, shot] = POOL[p.i],
        v = Math.min(p.n, have(p, D.b));
      return { i, t, s: s.replace('N', p.n), k, n: p.n, v, ok: v >= p.n, got: !!D.g[i], pay: p.pay, mode, shot, mn: MODES[mode].n };
    });
  };
  // дней подряд: сегодняшний считается, когда всё забрано; вчера не доделал: счёт начнётся сначала
  A.row = () => {
    A.roll();
    const live = D.last === D.d || D.last === before(D.d);
    return { n: live ? (D.last === D.d ? D.row : D.row % 7) : 0, today: D.last === D.d };
  };
  A.ready = () => A.today().filter(q => q.ok && !q.got).length;
  // сколько секунд осталось до новых испытаний
  A.left = () => {
    const n = new Date();
    return Math.max(0, (new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n) / 1000);
  };
  // счёт вырос прямо в заезде: какое испытание только что выполнено
  const told = new Set();
  A.hit = k => {
    if (!D || !D.b || !(k in D.b)) return null;
    const q = A.today().find(x => x.k == k && x.ok && !x.got && !told.has(D.d + '.' + x.i));
    if (!q) return null;
    told.add(D.d + '.' + q.i);
    return q;
  };
  return A;
}
