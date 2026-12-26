// Сохранение игрока: починка испорченного, перенос одной строкой, возврат прежнего. Графики и окон здесь нет, поэтому всё проверяется сухим стендом tools/qa/saves.mjs.
// Ключи pk_* не переименовывать. Испорченное значение не выбрасывается, а откладывается в pk_bad, чтобы его можно было достать
import { TASKS, CAREER, MODES, UPM } from './modes.js';

const P = 'pk_',
  // принадлежит компьютеру, а не игроку: в перенос не идёт и при смене игрока не трогается
  HERE = /^pk_(acc|me|load|lt|undo|bad)$/,
  obj = v => !!v && typeof v == 'object' && !Array.isArray(v),
  fin = v => typeof v == 'number' && isFinite(v),
  int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b,
  // оставить в объекте только годные записи
  only = (o, f) => {
    const r = {};
    for (const k in o) {
      const v = f(o[k], k);
      if (v !== undefined) r[k] = v;
    }
    return r;
  };

// какие значения у настроек заезда имеют смысл. Остальные настройки проверяют сами окна
const OPTS = {
  mode: v => int(v, 0, MODES.length - 1),
  stage: v => int(v, 0, CAREER.length - 1),
  lvl: v => int(v, 0, 3),
  rv: v => int(v, 1, 7),
  laps: v => int(v, 1, 10),
  tod: v => int(v, 0, 3),
  wet: v => int(v, 0, 3),
  tr: v => int(v, 0, 3),
  pk: v => int(v, 0, 2),
  dmg: v => int(v, 0, 3),
  obs: v => v === 0 || v === 1,
  arm: v => v === 0 || v === 1,
  sens: v => int(v, 0, 2),
  tc: v => int(v, 0, 2),
  q: v => int(v, 0, 3),
  car: v => int(v, 0, 999),
  last: v => int(v, 0, 999),
  cols: obj,
  sty: obj,
  own: obj,
  have: Array.isArray,
};
for (const k of ['vol', 've', 'vs', 'vm', 'vc', 'mbl', 'blm', 'bri', 'cd', 'cf', 'shk']) OPTS[k] = fin;

// ключ: что вернуть вместо прочитанного. undefined значит «начать с пустого»
const FIX = {
  cash: v => (fin(+v) && v !== null && !Array.isArray(v) && !obj(v) ? Math.max(0, Math.min(999999999, Math.round(+v))) : undefined),
  ups: v => (obj(v) ? only(v, u => (obj(u) ? only(u, l => (fin(l) && l > 0 ? Math.min(UPM, Math.round(l)) : undefined)) : undefined)) : undefined),
  career: v => (obj(v) || Array.isArray(v) ? only(v, (n, k) => (CAREER[k] && fin(n) && n > 0 ? Math.min(3, Math.round(n)) : undefined)) : undefined),
  stars: v => (obj(v) ? only(v, n => (fin(n) && n > 0 ? Math.min(3, Math.round(n)) : undefined)) : undefined),
  stat: v => (obj(v) ? only(v, (n, k) => (k == 'cs' ? (obj(n) ? n : undefined) : fin(n) ? n : undefined)) : undefined),
  done: v => (Array.isArray(v) ? [...new Set(v)].filter(i => int(i, 0, TASKS.length - 1)) : undefined),
  opt2: v => (obj(v) ? only(v, (x, k) => (OPTS[k] && !OPTS[k](x) ? undefined : x)) : undefined),
  opt: v => (obj(v) ? v : undefined),
  lvl: v => (int(v, 0, 999) ? v : undefined),
  rec: v => (obj(v) ? only(v, m => (obj(m) ? only(m, q => (obj(q) && fin(q.v) ? q : undefined)) : undefined)) : undefined),
  day: v => (v === null || (obj(v) && fin(v.d)) ? v : undefined),
  nset: v => (obj(v) ? v : undefined),
  nick: v => (typeof v == 'string' ? v.slice(0, 12) : undefined),
  gifts: v => (Array.isArray(v) ? v : undefined),
  films: v => (Array.isArray(v) ? v : undefined),
  cam: v => (int(v, 0, 3) ? v : undefined),
};
// лучший круг и его разбивка у каждой карты свои: bestG город, best3 лес, best_имя остальные
const fixOf = k => FIX[k] || (/^best(G|3|_.+)$/.test(k) ? v => (v === null || (fin(v) && v > 0) ? v : undefined) : /^ghost(G|3|_.+)$/.test(k) ? v => (Array.isArray(v) ? v : undefined) : null);

const lsOf = L => ({
  keys() {
    const o = [];
    for (let i = 0; i < L.length; i++) if (L.key(i)?.startsWith(P)) o.push(L.key(i));
    return o;
  },
});
// проверить одну запись: [значение строкой или null, испорчена ли]
const check = (k, s) => {
  const f = fixOf(k.slice(P.length));
  let v, r;
  try {
    v = JSON.parse(s);
    r = f?.(v);
  } catch {
    return [null, true]; // споткнулись на одной записи: чиним её, а не бросаем остальные
  }
  if (!f) return [s, false];
  if (r === undefined) return [null, true];
  const t = JSON.stringify(r);
  return [t, t !== JSON.stringify(v)];
};

// при запуске: непонятное чиним или начинаем с пустого, игра открывается всегда. Возвращает, что было испорчено
export function heal(L = localStorage) {
  const bad = {};
  try {
    for (const k of lsOf(L).keys()) {
      if (HERE.test(k)) continue;
      const s = L.getItem(k),
        [t, b] = check(k, s);
      if (!b) continue;
      bad[k] = s;
      if (t == null) L.removeItem(k);
      else L.setItem(k, t);
    }
    if (Object.keys(bad).length) L.setItem('pk_bad', JSON.stringify({ at: Date.now(), data: bad }).slice(0, 4e5));
  } catch {}
  return Object.keys(bad);
}

// весь прогресс одной строкой: деньги, машины, обвес, задания, карьера, рекорды, настройки
const grab = L => {
  const o = {};
  for (const k of lsOf(L).keys()) if (!HERE.test(k)) o[k] = L.getItem(k);
  return o;
};
export const pack = (L = localStorage) => JSON.stringify({ game: 'polny-krug', v: 1, at: Date.now(), data: grab(L) });

// разобрать строку, ничего не меняя. Возвращает готовые записи
export function parse(t) {
  let j;
  try {
    j = JSON.parse(String(t).replace(/^\uFEFF/, '').trim());
  } catch {
    throw Error('Это не сохранение: файл или код повреждён');
  }
  if (j?.game != 'polny-krug' || !obj(j.data)) throw Error('Это не сохранение от этой игры');
  const o = {};
  for (const [k, v] of Object.entries(j.data)) {
    if (!/^pk_[A-Za-z0-9_]{1,24}$/.test(k) || HERE.test(k) || typeof v != 'string' || v.length >= 4e5) continue;
    const [s, b] = check(k, v);
    // деньги, карьера, улучшения и настройки должны быть целыми: наполовину битый файл не берём
    if (s == null && /^pk_(cash|career|ups|opt2|stat|done)$/.test(k)) throw Error('Сохранение повреждено');
    if (s != null) o[k] = b ? s : v;
  }
  if (!Object.keys(o).length) throw Error('Сохранение пустое');
  return o;
}
// что внутри, словами: показать перед заменой
export function about(o) {
  const g = (k, d) => {
    try {
      return JSON.parse(o['pk_' + k]) ?? d;
    } catch {
      return d;
    }
  };
  return { cash: g('cash', 0), career: Object.keys(g('career', {})).length, tasks: g('done', []).length, stars: Object.values(g('stars', {})).reduce((a, n) => a + n, 0) };
}
// заменить весь прогресс разом. Прежний лежит в pk_undo, не вышло записать: всё возвращается на место.
// После этого страницу надо перезапустить: __frozen не даёт старому прогрессу из памяти лечь поверх нового
const swap = (o, L) => {
  const was = grab(L);
  try {
    for (const k in was) L.removeItem(k);
    for (const k in o) L.setItem(k, o[k]);
    L.setItem('pk_undo', JSON.stringify({ at: Date.now(), data: was }));
  } catch (e) {
    for (const k in o) L.removeItem(k);
    for (const k in was) L.setItem(k, was[k]);
    throw Error('Не хватило места, прогресс остался прежним');
  }
  globalThis.__frozen = 1;
  globalThis.__pkSaved?.();
};
export const unpack = (t, L = localStorage) => swap(parse(t), L);
export const hasUndo = (L = localStorage) => {
  try {
    return obj(JSON.parse(L.getItem('pk_undo'))?.data);
  } catch {
    return false;
  }
};
export const undo = (L = localStorage) => hasUndo(L) && (swap(JSON.parse(L.getItem('pk_undo')).data, L), true);
