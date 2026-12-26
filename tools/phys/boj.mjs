// Сухой бой на настоящих картах: каждая способность по очереди в деле, без картинки и видеокарты.
//   node --import ./tools/phys/reg.mjs tools/phys/boj.mjs 0,1,2,3        таблица «способность × случай», в конце число расхождений
//   ...boj.mjs 0 4 look        только мина на карте 0 и подробности каждого случая
// Код игры берёт race.mjs (дословно из main.js), здесь только расстановка, счёт попаданий, урона и побед.
import { load, seed } from './race.mjs';
import fs from 'node:fs';
const G = new URL('../../game/', import.meta.url).href,
  main = fs.readFileSync(new URL(G + 'main.js'), 'utf8');
export const N = ['Очередь', 'Таран', 'Разряд', 'Аптечка', 'Мина', 'Щит', 'Волна', 'Гроза', 'Воронка', 'Фантом', 'Масло', 'Рой', 'Комета', 'Луч', 'Сетка', 'Дракон'];
const fk = await import(G + 'forks.js').catch(() => ({}));
const nop = new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? [][Symbol.iterator] : k === 'length' ? 0 : k === 'then' ? undefined : nop), apply: () => nop, set: () => true, construct: () => nop, has: () => false });
const cutF = n => { const a = main.indexOf('\nfunction ' + n + '('), b = main.indexOf('\n}', a); return main.slice(a + 1, b + 2); };
// стол: одна карта, свои счётчики поверх настоящих функций игры
export function table(map, opt = {}) {
  const R = load(map, { car: 'C', up: 8, obs: 0, pk: 0, ...opt }), { P, trk: T, AR, PL } = R, S = R.S, hk = AR.hk, L = T.L;
  const B = { R, P, T, AR, S, L };
  T.med = null; // аптечка посреди случая лечила бы цель
  AR.err = () => 0; // выстрелы соперников здесь точные: меткость по уровням считает metko.mjs
  // победы считает настоящая killOf: деньги, счётчики и строка «кто кого»
  const KS = { get cash() { return B.cash; } };
  B.log = [];
  const say = (t, o) => B.log.push({ t: +R.t.toFixed(3), e: t, ...o });
  B.say = say;
  const sc = new Proxy({}, { has: (o, k) => typeof k == 'string' && !['Math', 'undefined'].includes(k), get: (o, k) => (k === Symbol.unscopables ? undefined : k == 'cash' ? x => ((B.cash += x), say('деньги', { x })) : k == 'stat' ? (k, n = 1) => ((B.st[k] = (B.st[k] || 0) + n)) : k == 'HU' ? S.HU : k == 'killCam' ? () => false : k in S ? S[k] : nop), set: (o, k, v) => ((S[k] = v), true) });
  S.killOf = new Function('scope', 'with(scope){' + cutF('killOf') + '\nreturn killOf}')(sc);
  S.stat = (k, n = 1) => (B.st[k] = (B.st[k] || 0) + n);
  S.HU = new Proxy({ kill: (by, c, k) => say('сбил', { by: by === P ? 'я' : by.name, c: c === P ? 'я' : c.name, k }), hit: () => {}, card: (...a) => { if (a[2] && a[6] !== undefined || a[2] == 'Авария' || a[2] == 'Взрыв' || a[2] == 'Ты разбит') B.card = [a[2], a[3], a[4]]; } }, { get: (o, k) => o[k] ?? nop });
  const w = { hit: hk.hit, wave: hk.wave, holeHit: hk.holeHit, ice: hk.ice, block: hk.block };
  const nm = c => (c === P ? 'я' : c?.name);
  hk.hit = function (c, k, by, p) { const d0 = c.dmg || 0, was = !!c.wr; const z = w.hit.call(this, c, k, by, p); say('удар', { c: nm(c), k: p.vk ?? k, by: nm(by), d: +((c.dmg || 0) - d0).toFixed(3), wr: !!c.wr && !was, dead: was, alt: c.alt }); return z; };
  hk.wave = function (c, by, nx, nz, q) { const d0 = c.dmg || 0, was = !!c.wr; const z = w.wave.call(this, c, by, nx, nz, q); say('волна', { c: nm(c), k: 6, by: nm(by), d: +((c.dmg || 0) - d0).toFixed(3), wr: !!c.wr && !was, dead: was, q }); return z; };
  hk.holeHit = function (c, q) { const d0 = c.dmg || 0, was = !!c.wr; const z = w.holeHit.call(this, c, q); say('воронка', { c: nm(c), k: 8, by: nm(q.c), d: +((c.dmg || 0) - d0).toFixed(3), wr: !!c.wr && !was, dead: was }); return z; };
  hk.ice = function (c, by, q) { const d0 = c.dmg || 0; const z = w.ice.call(this, c, by, q); say('масло', { c: nm(c), k: 10, by: nm(by), d: +((c.dmg || 0) - d0).toFixed(3) }); return z; };
  hk.block = function (c, k, ...a) { const z = w.block?.call(this, c, k, ...a); say('щит', { c: nm(c), k }); return z; };
  B.clear = () => { for (const k of ['shots', 'q', 'mines', 'waves', 'zones', 'ice', 'holes', 'beams', 'walls', 'drg']) AR[k].length = 0; AR.done?.clear(); AR.owe?.clear(); AR.gone?.clear(); AR.ct = null; PL.cars.length = 0; };
  // новый заезд: все соперники далеко и без оружия, дальше случай ставит их сам
  B.start = (o = {}) => {
    B.hold = [];
    R.start({ lvl: 2, seed: 1, sec: 60, arm: 1, tr: 0, laps: 9, pace: 0.9, ...o });
    B.clear(); B.log.length = 0; B.cash = 0; B.st = {}; B.card = null;
    for (const e of PL.pk || []) if (e.t == 1) e.off = 1e9; // и на дороге аптечек нет
    S.riv.forEach((c, j) => { c.hid = 0; c.arm = []; c.fcd = 99; c.dmg = 0; c.held = c.band = c.leg = 0; });
    S.riv.length = Math.min(S.riv.length, o.n || 3); // меньше машин, быстрее счёт
    P.arm = []; P.dmg = 0; P.ghost = 0; P.sh = 0;
    return S.riv;
  };
  const wrap = s => ((s % L) + L) % L;
  B.at = (c, s, d, v) => {
    c.wr = null; c.wrT = 0; c.out = 0; c.hid = 0; c.fin = null; c.ghost = c.emp = c.sh = c.icy = c.com = c.ics = c.ev = 0; c.dmg = 0;
    c.place(s, d);
    c.fk = null; if (c === P) { P.fkP = 0; P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.speed = v; P.om?.fill?.(v / 0.362); P.gear = v > 60 ? 6 : 4; P.sct = P.mag = 0; AR.wn.v = v; AR.wn.acc = 0; }
    else { c.v = v; c.vx = c.f.tx * v; c.vz = c.f.tz * v; c.speed = v; }
  };
  // поставить на вторую дорогу развилки F: u метров от её начала, e метров от её середины
  B.on2 = (c, F, u, e, v) => {
    const s = wrap(F.s0 + u);
    B.at(c, s, 0, v);
    const m = fk.midAt(T, F, s);
    fk.put(c, s, m + e, 0);
    c.d = m + e; c.pose?.();
    const f = c.f; c.x = f.x + f.tz * c.d; c.z = f.z - f.tx * c.d;
    if (c === P) { P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.speed = v; P.fkP = 1; } else { c.v = v; c.fk = { F, on: true }; c.vx = Math.sin(c.yaw) * v; c.vz = Math.cos(c.yaw) * v; }
  };
  // короткий путь города: соперник едет по нему сам (rf), меня ведём по точкам. u метров от въезда, o метров вбок
  B.cutR = (c, D, u, o, v) => { B.at(c, wrap(D.s0), 0, v); const P_ = D.pts; let k = 0; while (k < P_.length - 2 && P_[k + 1][2] < u) k++; c.rf = { D, u, k, o, d0: c.dist }; c.alt = T.plat(P_[k][0], P_[k][1], 9); c.yaw = Math.atan2(P_[k + 1][0] - P_[k][0], P_[k + 1][1] - P_[k][1]); c.v = v; };
  B.cutP = (D, u, o, v) => {
    B.at(P, wrap(D.s0), 0, v); const Q = D.pts; let w = u;
    const set = dt => { if (P.wr) return; w += v * dt; let k = 0; while (k < Q.length - 2 && Q[k + 1][2] < w) k++; const a = Q[k], b = Q[k + 1], q = Math.min(1, Math.max(0, (w - a[2]) / (b[2] - a[2]))), h = Math.atan2(b[0] - a[0], b[1] - a[1]); P.x = a[0] + (b[0] - a[0]) * q + Math.cos(h) * o; P.z = a[1] + (b[1] - a[1]) * q - Math.sin(h) * o; P.yaw = h; P.vx = Math.sin(h) * v; P.vz = Math.cos(h) * v; P.speed = v; P.r = 0; P.alt = T.plat(P.x, P.z, 9); P.va = 0; P.air = 0; P.steer = 0; };
    set(0); B.hold.push(set);
  };
  B.lane = c => fk.lane?.(T, c.s, c.d || 0) || 0;
  B.mid = (F, s) => fk.midAt(T, F, s);
  B.far = L_ => L_.forEach((c, j) => { if (S.riv.includes(c)) { B.at(c, wrap(P.s + L * 0.5 + j * 25), j % 2 ? 3 : -3, 40); c.dist = P.dist - L * 0.5 + j * 25; c.fcd = 99; } });
  B.step = (dt = 1 / 60) => {
    for (const f of B.hold) f(dt);
    for (const c of S.riv) { if (!c.armed) c.fcd = 99; if (c.arm.length && !c.armed) c.arm.length = 0; }
    PL.cars.length = 0;
    R.step(dt);
    for (const c of [P, ...S.riv]) if (!Number.isFinite(c.x + c.z + (c.dmg || 0))) throw Error('NaN у ' + nm(c));
  };
  B.run = (sec, f, dt = 1 / 60) => { const n = Math.round(sec / dt); for (let i = 0; i < n; i++) { B.step(dt); if (f?.()) return i * dt; } return sec; };
  B.live = () => AR.shots.length + AR.q.length + AR.mines.length + AR.waves.length + AR.holes.length + AR.beams.length + AR.drg.length + AR.zones.length;
  // прямой ровный кусок без трамплинов и съездов, где хватает места на встречу
  B.flat = (len = 420, from = 300) => {
    let best = null, bk = 9;
    for (let s = from; s < L - len - 200; s += 20) {
      if (T.ramps.some(r => r.s > s - 120 && r.s < s + len) || T.dia?.some(D => D.s0 > s - 120 && D.s0 < s + len || D.s1 > s - 60 && D.s1 < s + len)) continue;
      let k = 0; for (let q = 0; q < len; q += 20) { const i = Math.floor(wrap(s + q) / T.ds) % T.N; k = Math.max(k, Math.abs(T.k[i])); }
      if (k < bk) (bk = k), (best = s);
    }
    B.fk = bk; return best;
  };
  return B;
}
const HARM = [0, 1, 2, 4, 6, 7, 8, 10, 11, 12, 13, 14, 15]; // чем бьют; 3, 5, 9 только себе
// сколько ждать конца: лежащее (мина, лужа, сеть) само не пропадает
const LONG = { 4: 5, 7: 8, 8: 4.5, 10: 5, 14: 5, 12: 5, 15: 7.5 };
// расстояние, на котором эту способность применяют: вперёд и назад
const GAP = { 0: [60, -40], 1: [70, -40], 2: [120, -60], 4: [45, -30], 6: [12, -16], 7: [90, -60], 8: [60, -34], 10: [45, -30], 11: [70, -45], 12: [30, -14], 13: [35, -30], 14: [60, -30], 15: [60, -45] };
export { HARM, LONG, GAP };
const hurtBy = e => e.d > 0;
// один выстрел: кто k-й способностью стреляет, dir куда. Возвращает журнал событий
export function shoot(B, who, k, dir, tg, sec = LONG[k] || 3.2, dt = 1 / 60, f) {
  const { AR, P } = B;
  who.arm = [k]; who.armed = 1; who.fcd = 99;
  AR.fire(who, dir, who === P || dir === 0 && ![4, 10, 14, 8].includes(k) ? tg : tg);
  who.armed = 0;
  if (k == 0 && who === P) { who.sct = 0; for (let i = 0; i < 2; i++) { B.run(0.17, f, dt); if (P.wr) break; AR.fire(P, dir); } }
  B.run(sec, () => { f?.(); return ![4, 10, 14, 12].includes(k) && B.live() == 0 && !AR.beams.length; }, dt);
  if (k == 11 || k == 0) B.run(0.5, f, dt);
  return B.log;
}
const sum = (B, c, by) => B.log.filter(e => e.c == c && (!by || e.by == by) && e.d > 0).reduce((a, e) => a + e.d, 0),
  cnt = (B, c) => B.log.filter(e => e.c == c && 'd' in e).length;
// случаи. Каждый возвращает [сколько раз вышло, из скольких, пометка]; bad: что нарушено
export const CASES = {
  // P стреляет в того, кто на обычном расстоянии
  'цель'(B, k, b, n, look) {
    let h = 0, bad = [];
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9;
      B.at(B.P, s, (i % 3 - 1) * 2, 52); B.far(riv.slice(1)); B.at(riv[0], s + GAP[k][b], (i % 4 - 1.5) * 2, 48 + (b ? 6 : 0)); B.step();
      shoot(B, B.P, k, b);
      const d = sum(B, riv[0].name, 'я'); if (d > 0 || k == 12 && riv[0].wr) h++;
      if (sum(B, 'я', 'я') > 0) bad.push('своё ударило хозяина');
      look && console.log(N[k], b, i, JSON.stringify(B.log));
    }
    return [h, n, bad];
  },
  // соперник стреляет в меня (точный выстрел)
  'в меня'(B, k, b, n, look) {
    let h = 0, bad = [], late = 0;
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9, c = riv[0];
      B.at(B.P, s, (i % 3 - 1) * 2, 50); B.far(riv.slice(1)); B.at(c, s - GAP[k][b], (i % 4 - 1.5) * 2, b ? 52 : 56); B.step();
      let wt = null, ht = null, hl = B.P.dmg;
      shoot(B, c, k, b, B.P, undefined, 1 / 60, () => { for (const p of [...B.AR.shots, ...B.AR.drg]) if (p.c === c) p.win = !(p.er = 0); if (B.AR.threats.length && wt == null) wt = B.R.t; if (ht == null && (B.P.dmg > hl + 0.001 || B.P.emp > 0 || B.P.icy > 0)) ht = B.R.t; });
      if (sum(B, 'я') > 0 || B.P.icy > 0 || k == 10 && cnt(B, 'я')) h++;
      if (ht != null && k != 10 && (wt == null || ht - wt < 0.2)) late++;
      if (sum(B, c.name, c.name) > 0) bad.push('своё ударило хозяина');
      look && console.log('в меня', N[k], b, i, 'предупредил за', ht && wt ? (ht - wt).toFixed(2) : wt, JSON.stringify(B.log));
    }
    if (late) bad.push('без предупреждения ' + late);
    return [h, n, bad];
  },
  // никого рядом: ничего не ломается, никого не бьёт, всё летящее пропадает
  'мимо'(B, k, b, n, look) {
    let h = 0, bad = [];
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9;
      B.at(B.P, s, 0, 52); B.far(riv); for (const c of riv) c.hid = 1; B.step();
      shoot(B, B.P, k, b, null, 11.5); // самый долгий снаряд живёт 10,9 с
      const live = B.AR.shots.length + B.AR.q.length + B.AR.waves.length + B.AR.holes.length + B.AR.beams.length + B.AR.drg.length;
      if (!B.log.some(e => e.d > 0) && !live) h++; else bad.push(live ? 'осталось в воздухе ' + live : 'кого-то ударило');
      look && console.log('мимо', N[k], b, i, live, JSON.stringify(B.log));
    }
    return [h, n, bad];
  },
  // у цели щит
  'щит'(B, k, b, n, look) {
    let h = 0, bad = [];
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9;
      B.at(B.P, s, (i % 3 - 1) * 2, 52); B.far(riv.slice(1)); B.at(riv[0], s + GAP[k][b], (i % 4 - 1.5) * 2, 48 + (b ? 6 : 0)); B.step();
      riv[0].sh = 30; shoot(B, B.P, k, b);
      const d = sum(B, riv[0].name); if (d == 0 && !riv[0].wr) h++; else bad.push('сквозь щит ' + d.toFixed(2));
      look && console.log('щит', N[k], b, i, JSON.stringify(B.log));
    }
    return [h, n, bad];
  },
  // взрыв рядом: сосед в четырёх метрах от цели. Задеть его могут только те, кто бьёт по площади или идёт по очереди
  'сосед'(B, k, b, n, look) {
    let h = 0, bad = [];
    const wide = [4, 6, 7, 8, 10, 11, 12, 13, 14, 15, 2, 0];
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9;
      B.at(B.P, s, -2, 52); B.far(riv.slice(2)); B.at(riv[0], s + GAP[k][b], -2.4, 50); B.at(riv[1], s + GAP[k][b] + 1, 2.4, 50); B.step();
      shoot(B, B.P, k, b, riv[0]);
      const d = sum(B, riv[1].name, 'я'); if (d > 0) h++;
      if (d > 0 && !wide.includes(k)) bad.push('задело соседа ' + d.toFixed(2));
      look && console.log('сосед', N[k], b, i, JSON.stringify(B.log));
    }
    return [h, n, bad];
  },
  // оба на коротком пути города: по крыше и по проулку
  'короткий'(B, k, b, n, look) {
    let h = 0, q = 0, bad = [];
    const L_ = (B.T.dia || []).filter(D => D.L > 190 + Math.abs(GAP[k][b])), J = [L_.find(D => D.b.roof), L_.find(D => !D.b.roof), L_.filter(D => D.b.roof)[1]].filter(Boolean);
    for (const D of J) for (let i = 0; i < Math.max(1, n >> 1); i++) {
      const riv = B.start({ seed: i + 1 }), v = 34, g = GAP[k][b] * 0.7, u = b ? 95 + i * 5 : 60 + i * 5;
      B.cutP(D, u, (i % 3 - 1) * 1.2, v); B.far(riv.slice(1)); B.cutR(riv[0], D, u + g, (i % 4 - 1.5) * 1.2, v); B.step();
      if (!B.AR.onCut(B.P.x, B.P.z) || !riv[0].rf) { bad.push('расстановка ' + D.b.roof); continue; }
      q++; let lay = '';
      shoot(B, B.P, k, b, undefined, undefined, 1 / 60, () => { for (const [L_, r] of [['mines', 1], ['ice', 2], ['walls', 3], ['holes', 2]]) for (const m of B.AR[L_]) { if (m.fl || (m.t != null && m.t < 0) || (L_ == 'holes' && !m.on)) continue; const c = B.T.gr.locB(m.x, m.z); if (!(c.b && c.a < c.b.w + 2)) lay = L_; } });
      const d = sum(B, riv[0].name, 'я'); if (d > 0) h++; else if (lay) bad.push('легло мимо короткого пути: ' + lay);
      look && console.log('короткий', D.b.roof ? 'крыша' : 'проулок', Math.round(D.s0), N[k], b, i, JSON.stringify(B.log), lay);
    }
    return [h, q, bad];
  },
  // цель в воздухе над трамплином: снаряд достаёт, ловушка на земле не задевает
  'в прыжке'(B, k, b, n, look) {
    let h = 0, bad = [];
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9;
      B.at(B.P, s, (i % 3 - 1) * 2, 52); B.far(riv.slice(1)); B.at(riv[0], s + GAP[k][b], (i % 4 - 1.5) * 2, 48 + (b ? 6 : 0)); B.step();
      riv[0].alt = 0.6; riv[0].va = 8; riv[0].air = 0.1;
      shoot(B, B.P, k, b);
      if (sum(B, riv[0].name, 'я') > 0) h++;
      look && console.log('в прыжке', N[k], b, i, JSON.stringify(B.log));
    }
    return [h, n, bad];
  },
  // я в воздухе, соперник бьёт
  'я в прыжке'(B, k, b, n, look) {
    let h = 0, bad = [], late = 0;
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9, c = riv[0];
      B.at(B.P, s, (i % 3 - 1) * 2, 50); B.far(riv.slice(1)); B.at(c, s - GAP[k][b], (i % 4 - 1.5) * 2, b ? 52 : 56); B.step();
      B.P.alt = 0.6; B.P.va = 8; B.P.air = 0.1;
      let wt = null, ht = null, hl = B.P.dmg;
      shoot(B, c, k, b, B.P, undefined, 1 / 60, () => { for (const p of [...B.AR.shots, ...B.AR.drg]) if (p.c === c) p.win = !(p.er = 0); if (B.AR.threats.length && wt == null) wt = B.R.t; if (ht == null && (sum(B, "я") > 0 || B.P.emp > 0)) ht = B.R.t; });
      if (sum(B, 'я') > 0) h++;
      if (ht != null && (wt == null || ht - wt < 0.2)) late++;
      look && console.log('я в прыжке', N[k], b, i, 'предупредил за', ht && wt ? (ht - wt).toFixed(2) : wt, JSON.stringify(B.log));
    }
    if (late) bad.push('без предупреждения ' + late);
    return [h, n, bad];
  },
  // погоня: бью по патрулю
  'полиция'(B, k, b, n, look) {
    let h = 0, bad = [];
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1, mode: 'hunt', n: 3 }), s = B.fl + i * 9;
      B.at(B.P, s, (i % 3 - 1) * 2, 40); B.far(riv.slice(1)); B.at(riv[0], s + GAP[k][b], (i % 4 - 1.5) * 2, 40 + (b ? 6 : 0)); B.step();
      shoot(B, B.P, k, b);
      if (sum(B, riv[0].name, 'я') > 0) h++;
      if (sum(B, 'я', 'я') > 0) bad.push('своё ударило хозяина');
      look && console.log('полиция', N[k], b, i, JSON.stringify(B.log));
    }
    return [h, n, bad];
  },
  // цель сбивает кто-то другой, пока моё летит: второй победы и удара по обломкам нет
  'сбитая'(B, k, b, n, look) {
    let h = 0, bad = [];
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9;
      B.at(B.P, s, (i % 3 - 1) * 2, 52); B.far(riv.slice(1)); B.at(riv[0], s + GAP[k][b], (i % 4 - 1.5) * 2, 48 + (b ? 6 : 0)); B.step();
      riv[0].dmg = 0.99; B.R.X.ARH.hit(riv[0], 0, riv[1], { x: riv[0].x, y: 1, z: riv[0].z, h: 0, k: 0, dm: 1 });
      const n0 = B.log.length, cash = B.cash;
      if (!riv[0].wr) bad.push('не сбилась');
      shoot(B, B.P, k, b, k < 3 || k == 11 ? riv[0] : undefined, 2.2);
      const L = B.log.slice(n0).filter(e => e.c == riv[0].name && e.d > 0);
      const kills = B.log.filter(e => e.e == 'сбил');
      if (!L.length && kills.length == 1 && kills[0].by == riv[1].name && B.cash == cash) h++; else bad.push(L.length ? 'бьёт обломки' : 'побед ' + kills.length + ' ' + kills.map(e => e.by).join());
      look && console.log('сбитая', N[k], b, i, JSON.stringify(B.log));
    }
    return [h, n, bad];
  },
  // последний удар мой: одна победа, одна строка «Ты сбил», одни деньги
  'победа'(B, k, b, n, look) {
    let h = 0, q = 0, bad = [];
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9;
      B.at(B.P, s, (i % 3 - 1) * 2, 52); B.far(riv.slice(1)); B.at(riv[0], s + GAP[k][b], (i % 4 - 1.5) * 2, 48 + (b ? 6 : 0)); B.step();
      riv[0].dmg = 0.99; shoot(B, B.P, k, b);
      const hits = B.log.filter(e => e.c == riv[0].name && e.d > 0), kills = B.log.filter(e => e.e == 'сбил');
      if (!hits.length) continue;
      q++;
      if (k == 10) { if (!kills.length && !riv[0].wr) h++; else bad.push('масло сбило'); continue; }
      if (kills.length == 1 && kills[0].by == 'я' && kills[0].k == k && B.cash == 80 && B.S.RUN.kill == 1) h++; else bad.push(`побед ${kills.length} (${kills.map(e => e.by + ' ' + e.k)}), денег ${B.cash}, счёт ${B.S.RUN.kill}`);
      look && console.log('победа', N[k], b, i, JSON.stringify(B.log));
    }
    return [h, q, bad];
  },
  // последний удар соперника по мне: одна авария, имя и способность верные
  'меня сбили'(B, k, b, n, look) {
    let h = 0, q = 0, bad = [];
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9, c = riv[0];
      B.at(B.P, s, (i % 3 - 1) * 2, 50); B.far(riv.slice(1)); B.at(c, s - GAP[k][b], (i % 4 - 1.5) * 2, b ? 52 : 56); B.step();
      B.P.dmg = 0.99; const w0 = B.S.RUN.wrecks || 0;
      shoot(B, c, k, b, B.P, 3, 1 / 60, () => { for (const p of [...B.AR.shots, ...B.AR.drg]) if (p.c === c) p.win = !(p.er = 0); });
      const hits = B.log.filter(e => e.c == 'я' && (e.d > 0 || e.wr)), kills = B.log.filter(e => e.e == 'сбил');
      if (!hits.length || k == 10) continue;
      q++;
      if (kills.length == 1 && kills[0].by == c.name && kills[0].c == 'я' && kills[0].k == k && B.S.RUN.wrecks - w0 == 1 && B.card?.[0] == 'Тебя сбил' && B.card[2] == k) h++; else bad.push(`строк ${kills.length} (${kills.map(e => e.by + ' ' + e.c + ' ' + e.k)}), аварий ${B.S.RUN.wrecks - w0}, надпись ${B.card}`);
      look && console.log('меня сбили', N[k], b, i, JSON.stringify(B.log), B.card);
    }
    return [h, q, bad];
  },
  // соперник добивает соперника: строка верная, мне ничего
  'чужие'(B, k, b, n, look) {
    let h = 0, q = 0, bad = [];
    for (let i = 0; i < n; i++) {
      const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9, [c, o] = riv;
      B.far([riv[2]]); B.at(B.P, s - 420, 0, 50); B.at(c, s, (i % 3 - 1) * 2, 52); B.at(o, s + GAP[k][b], (i % 4 - 1.5) * 2, 48 + (b ? 6 : 0)); B.step();
      o.dmg = 0.99; shoot(B, c, k, b, k < 3 || k == 11 || k == 13 ? o : undefined, undefined, 1 / 60, () => { for (const p of B.AR.shots) if (p.c === c) p.er = 0; });
      const hits = B.log.filter(e => e.c == o.name && e.d > 0), kills = B.log.filter(e => e.e == 'сбил');
      if (!hits.length || k == 10) continue;
      q++;
      if (kills.length == 1 && kills[0].by == c.name && kills[0].c == o.name && kills[0].k == k && !B.cash && !B.S.RUN.kill) h++; else bad.push(`строк ${kills.length} (${kills.map(e => e.by + ' ' + e.c + ' ' + e.k)}), денег ${B.cash}, счёт ${B.S.RUN.kill}`);
      look && console.log('чужие', N[k], b, i, JSON.stringify(B.log));
    }
    return [h, q, bad];
  },
  // заезд закончен, а моё ещё летит: ни победы, ни денег, меня тоже не сбить
  'финиш'(B, k, b, n, look) {
    let h = 0, q = 0, bad = [];
    for (let i = 0; i < Math.max(1, n >> 1); i++) {
      for (const me of [1, 0]) {
        const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9, c = riv[0];
        B.at(B.P, s, (i % 3 - 1) * 2, 50); B.far(riv.slice(1)); B.at(c, s + (me ? 1 : -1) * GAP[k][b], (i % 4 - 1.5) * 2, 50); B.step();
        c.dmg = B.P.dmg = 0.99; q++;
        const who = me ? B.P : c; who.arm = [k]; who.armed = 1; B.AR.fire(who, b, me ? undefined : B.P); who.armed = 0;
        B.S.st = 'finish'; B.P.fin = 1;
        B.run(LONG[k] || 3.2);
        if (!B.S.RUN.kill && !B.cash && !B.P.wr && !B.log.some(e => e.c == 'я' && e.d > 0)) h++; else bad.push((me ? 'я' : 'в меня') + ` счёт ${B.S.RUN.kill}, денег ${B.cash}, разбит ${!!B.P.wr}, урон ${B.P.dmg}`);
        look && console.log('финиш', me, N[k], b, i, JSON.stringify(B.log));
      }
    }
    return [h, q, bad];
  },
  // оба на второй дороге развилки
  'вторая'(B, k, b, n, look) {
    let h = 0, q = 0, bad = [];
    for (const F of B.T.forks || []) for (let i = 0; i < Math.max(1, n >> 1); i++) {
      const riv = B.start({ seed: i + 1 }), v = 38, u = F.len * 0.42 + i * 9 - (b ? 0 : 25);
      B.on2(B.P, F, u, (i % 3 - 1) * 1.5, v); B.far(riv.slice(1)); B.on2(riv[0], F, u + GAP[k][b] * 0.8, (i % 4 - 1.5) * 1.4, v + (b ? 5 : -2)); B.step();
      q++;
      const L0 = !!B.lane(B.P) && !!B.lane(riv[0]);
      if (!L0) bad.push('расстановка');
      let off = 0;
      shoot(B, B.P, k, b, undefined, undefined, 1 / 60, () => {
        // всё, что легло на дорогу, лежит на второй дороге и на её высоте
        for (const [L_, r] of [['mines', 1], ['ice', 2], ['walls', 3], ['holes', 2]]) for (const m of B.AR[L_]) { if (m.fl || (m.t != null && m.t < 0) || (L_ == 'holes' && !m.on)) continue; const l = B.S.locate(B.T, m.x, m.z, m.s); if (fk.forkAt(B.T, l.s) !== F) continue; const o = fk.lane(B.T, l.s, l.d); if (!o) off = L_; else if (Math.abs(l.d - o) > F.w + 0.3) off = L_ + ' за оградой'; else if (Math.abs(m.y - B.S.groundY(B.S.frame(B.T, l.s, {}), l.d)) > 1) off = L_ + ' висит ' + (m.y - B.S.groundY(B.S.frame(B.T, l.s, {}), l.d)).toFixed(1); }
      });
      if (off) bad.push('мимо второй дороги: ' + off);
      if (sum(B, riv[0].name, 'я') > 0) h++;
      look && console.log('вторая', F.nm, N[k], b, i, JSON.stringify(B.log));
    }
    return [h, q, bad];
  },
  // я на главной рядом с островом, цель на второй дороге почти на том же метре вперёд
  'через остров'(B, k, b, n, look) {
    let h = 0, q = 0, bad = [];
    for (const F of B.T.forks || []) for (let i = 0; i < Math.max(1, n >> 1); i++) {
      const riv = B.start({ seed: i + 1 }), v = 38, u = F.len * 0.42 + i * 9;
      B.at(B.P, (F.s0 + u) % B.L, -F.sg * 2, v); B.far(riv.slice(1)); B.on2(riv[0], F, u + GAP[k][b] * 0.8, (i % 4 - 1.5) * 1.4, v); B.step();
      q++;
      const riv0 = riv[0].name; shoot(B, B.P, k, b, k < 3 || k == 11 ? riv[0] : undefined, 2);
      const d = sum(B, riv0, 'я');
      if (d > 0) { h++; if (F.adit && k != 7) bad.push('сквозь скалу'); }
      look && console.log('через остров', F.nm, N[k], b, i, JSON.stringify(B.log));
    }
    return [h, q, bad];
  },
  // я перед развилкой, цель уже свернула на вторую дорогу
  'свернул'(B, k, b, n, look) {
    let h = 0, q = 0, bad = [];
    if (b) return [0, 0, []];
    for (const F of B.T.forks || []) for (let i = 0; i < Math.max(1, n >> 1); i++) {
      const riv = B.start({ seed: i + 1 }), v = 38, u = F.i0 * B.T.ds + 40;
      B.at(B.P, (F.s0 + u - 170 + i * 12 + B.L) % B.L, 0, v); B.far(riv.slice(1)); B.on2(riv[0], F, u, (i % 4 - 1.5) * 1.4, v); B.step();
      q++;
      shoot(B, B.P, k, b, k < 3 || k == 11 ? riv[0] : undefined, 5);
      if (sum(B, riv[0].name, 'я') > 0) h++;
      look && console.log('свернул', F.nm, N[k], b, i, JSON.stringify(B.log));
    }
    return [h, q, bad];
  },
  // соперник сзади или спереди на второй дороге бьёт в меня: попадает и предупреждает
  'в меня 2'(B, k, b, n, look) {
    let h = 0, q = 0, bad = [], late = 0, fals = 0;
    for (const F of B.T.forks || []) for (let i = 0; i < Math.max(1, n >> 1); i++) {
      const riv = B.start({ seed: i + 1 }), v = 38, u = F.len * 0.42 + i * 9 + (b ? -20 : 20), c = riv[0];
      B.on2(B.P, F, u, (i % 3 - 1) * 1.5, v); B.far(riv.slice(1)); B.on2(c, F, u - GAP[k][b] * 0.8, (i % 4 - 1.5) * 1.4, b ? v : v + 4); B.step();
      q++;
      let wt = null, ht = null, hl = B.P.dmg, wl = 0;
      shoot(B, c, k, b, B.P, undefined, 1 / 60, () => { for (const p of [...B.AR.shots, ...B.AR.drg]) if (p.c === c) p.win = !(p.er = 0); if (B.AR.threats.length) { wl = B.R.t; if (wt == null) wt = B.R.t; } if (ht == null && (B.P.dmg > hl + 0.001 || B.P.emp > 0 || B.P.icy > 0)) ht = B.R.t; });
      if (sum(B, 'я') > 0 || (k == 10 && cnt(B, 'я'))) h++;
      if (ht != null && k != 10 && (wt == null || ht - wt < 0.2)) late++;
      if (ht == null && wt != null) fals++;
      look && console.log('в меня 2', F.nm, N[k], b, i, 'предупредил за', ht && wt ? (ht - wt).toFixed(2) : wt, JSON.stringify(B.log));
    }
    if (late) bad.push('без предупреждения ' + late);
    return [h, q, bad, fals ? 'тревог без удара ' + fals : ''];
  },
};
if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/phys/boj.mjs')) {
  const maps = (process.argv[2] || '0').split(',').map(x => (isNaN(x) ? x : +x)), ks = process.argv[3] && process.argv[3] != 'all' ? process.argv[3].split(',').map(Number) : HARM, cs = process.argv[4] ? process.argv[4].split(',') : Object.keys(CASES), look = process.argv[5] == 'look', n = +process.argv[6] || 4;
  let tot = 0;
  for (const m of maps) {
    const B = table(m); B.fl = B.flat();
    console.log('карта', m, 'ровный кусок с', B.fl);
    for (const c of cs) {
      const row = [];
      for (const k of ks) for (const b of [0, 1]) { const [h, q, bad, note] = CASES[c](B, k, b, n, look); tot += bad.length; row.push(`${N[k]}${b ? '<' : '>'}${h}/${q}${note ? ' ' + note : ''}${bad.length ? ' ПЛОХО: ' + [...new Set(bad)].join('; ') : ''}`); }
      console.log(c.padEnd(8), row.join('  '));
    }
  }
  console.log('расхождений', tot);
}
