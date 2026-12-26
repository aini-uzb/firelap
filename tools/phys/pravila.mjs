// Правила заезда всухую: круги, финиш, места, выбывание, таймеры, попытки, звёзды, награды. Считает код самой игры.
//   node --import ./tools/phys/reg.mjs tools/phys/pravila.mjs [карты через запятую] [часть имени проверки]
import { load, MAPS } from './race.mjs';
import { MODES, CAREER, starsOf } from '../../game/modes.js';
import { forkAt, lane } from '../../game/forks.js';
const MN = ['город', 'лес', 'побережье', 'каньон', 'марина', 'арка', 'у озера', 'перевал', 'серпантин', 'мотель', 'ташкент', 'фаны', 'сухой порт', 'горизонт'],
  maps = (process.argv[2] || '0,1,2,3').split(',').map(Number),
  only = process.argv[3] || '';
let bad = 0, all = 0;
const ok = (n, v, t = '') => { all++; if (!v) bad++; console.log((v ? '  да   ' : '  НЕТ  ') + n + (t !== '' ? ': ' + t : '')); };
const DT = 1 / 60;
for (const map of maps) {
  console.log(MN[map]);
  const R = load(map, { rules: 1 }), S = R.S, P = R.P, L = R.trk.L;
  // записи вместо памяти игрока
  const LOG = { rec: [], stat: [], pay: [], store: {} };
  S.starsOf = starsOf;
  S.CAREER = CAREER; S.CAR_ = {}; S.STARS = {};
  S.DRV = { rec: (k, v) => LOG.rec.push([k, v]), grew: () => null };
  S.stat = (k, v) => LOG.stat.push([k, v]);
  S.pay = v => LOG.pay.push(-v);
  S.store = { get: (k, d) => (k in LOG.store ? LOG.store[k] : d), set: (k, v) => (LOG.store[k] = JSON.parse(JSON.stringify(v))) };
  S.many = (n, a, b, c) => c;
  const clear = () => { LOG.rec = []; LOG.stat = []; LOG.pay = []; };
  const go = o => { clear(); S.CUR = o.cur || null; S.fin = null; return R.start({ arm: 0, tr: 0, rv: 7, laps: 1, lvl: 2, ...o }); };
  const T = (n, f) => { if (n.includes(only)) f(n); };
  const near = (a, b) => Math.abs(((((a - b) % L) + L * 1.5) % L) - L / 2);
  // едет до конца заезда и записывает, кто когда пересёк черту на самом деле
  const drive = (o, max, each) => {
    const riv = go(o), A = [P, ...riv], was = new Map(A.map(c => [c, c.dist])), at = new Map(), end = (S.CF('laps') || 1) * L;
    let i = 0, jump = 0, off = 0, back = 0;
    const N = Math.round(max / DT);
    for (; i < N && S.st == 'race'; i++) {
      each?.(i * DT, i);
      S.RUN.late = undefined; // ждём, пока доеду сам
      const b4 = new Map(A.map(c => [c, [c.dist, c.tpT, !!c.rf]])), t0 = S.tRace;
      R.step(DT);
      for (const c of A) {
        const [d, tp, rf] = b4.get(c), q = c.dist - d;
        if (c.out) continue;
        if (d < end && c.dist >= end && !at.has(c)) at.set(c, t0 + DT * Math.min(1, Math.max(0, (end - d) / Math.max(q, 1e-6))));
        // разбитый кувыркается через угол: ближайшая точка дороги перескакивает на соседнюю улицу, это до 20 м
        if (Math.abs(q) > (c.wr ? 20 : 130 * DT * 1.6 + 3) && c.tpT === tp && !rf && !o.jumpOk && !(c === P && (P.br || c.jmp))) jump = Math.max(jump, Math.abs(q));
        if (c !== P && !c.rf && near(c.s, c.dist) > 1.5) off = Math.max(off, near(c.s, c.dist));
      }
    }
    const end1 = S.tRace;
    for (let k = 0; k < (o.after || 0) / DT; k++) { const b4 = A.map(c => c.dist), t0 = S.tRace; R.step(DT); A.forEach((c, j) => { if (!c.out && b4[j] < end && c.dist >= end && !at.has(c)) at.set(c, t0 + DT * Math.min(1, Math.max(0, (end - b4[j]) / Math.max(c.dist - b4[j], 1e-6)))); }); }
    return { riv, A, at, end, t: end1, jump, off };
  };
  const cm = (o, D, n) => {
    const F = D.A.filter(c => c.fin != null && D.at.has(c) && !c.dnf), er = Math.max(0, ...F.map(c => Math.abs(c.fin - D.at.get(c))));
    ok(n + ': время на финише равно настоящему', er < 0.002, 'расхождение до ' + (er * 1000).toFixed(1) + ' мс, доехали ' + F.length);
    const rk = X_rank(), real = [...D.A].filter(c => !c.out).sort((a, b) => (D.at.get(a) ?? 1e9) - (D.at.get(b) ?? 1e9) || b.dist - a.dist);
    ok(n + ': места по порядку пересечения черты', rk.every((c, i) => c === real[i]), rk.map(c => c.name).join(' '));
    ok(n + ': путь соперника не рвётся и совпадает с дорогой', D.jump < 1e-6 && D.off < 1.5, 'скачок ' + D.jump.toFixed(1) + ' м, расхождение ' + D.off.toFixed(1) + ' м');
  };
  const X_rank = () => R.X.ranking();
  T('гонка', n => {
    for (const laps of map && map < 4 ? [1] : [1, 3]) {
      const D = drive({ laps, seed: 3 + laps, after: 25 }, 900);
      cm({}, D, n + ' ' + laps + ' кр.');
      ok(n + ' ' + laps + ' кр.: кругов у меня столько, сколько в условиях', S.lapsT.length == laps && S.P.lapN == laps + 1, S.lapsT.map(t => t.toFixed(1)).join(' + '));
      const start = S.lapsT.reduce((a, b) => a + b, 0);
      ok(n + ' ' + laps + ' кр.: сумма кругов сходится со временем заезда', Math.abs(P.fin - start - (S.t0_ ?? P.fin - start)) < 1, (P.fin - start).toFixed(2) + ' с от старта до черты');
      const p = X_rank().indexOf(P) + 1, w = S.fin.t == 'Победа' ? 1 : parseInt(S.fin.t);
      ok(n + ' ' + laps + ' кр.: место в итоге то же, что в таблице', p == w, 'итог ' + S.fin.t + ', таблица ' + p + ', звёзд ' + S.fin.s);
    }
  });
  // короткое кольцо: Легенды с оружием и появлением за спиной, три круга; обогнавшие на круг не путают места
  if (map > 3) T('кольцо, Легенды с оружием, 3 круга', n => {
    const D = drive({ laps: 3, seed: 21, lvl: 3, arm: 1, tr: 1, after: 25 }, 900);
    cm({}, D, n);
    ok(n + ': кругов у меня три', S.lapsT.length == 3 && S.P.lapN == 4, S.lapsT.map(t => t.toFixed(1)).join(' + '));
    ok(n + ': место в итоге то же, что в таблице', X_rank().indexOf(P) + 1 == (S.fin.t == 'Победа' ? 1 : parseInt(S.fin.t)), S.fin.t + ', появлений Легенд ' + (S.RUN.leg || 0));
    D.off < 1.5 || ok(n + ': путь', false);
  });
  T('гонка с авариями и возвратами', n => {
    let w = 0, r = 0;
    const D = drive({ laps: map && map < 4 ? 1 : 2, seed: 11, lvl: 1, after: 25 }, 900, (t, i) => {
      if (i % 700 == 699) { R.X.crashMe(0, 0, 0); w++; }
      if (i % 1100 == 500 && !P.wr) { const a = P.dist; R.X.reset(); r++; if (Math.abs(P.dist - a) > 1) D_.push(P.dist - a); }
      if (i % 430 == 429) { const c = S.riv[(i / 430) % S.riv.length | 0]; if (!c.wr && !c.out) c.wreckNow = 1; }
      // нажать возврат прямо у черты: круг не должен засчитаться дважды
      const m = ((P.dist % L) + L) % L;
      if ((m < 6 || m > L - 8) && t > 20 && !P.wr && (S._rr ?? -9) < t - 3) { S._rr = t; R.X.reset(); r++; }
    });
    S._rr = -9;
    cm({}, D, n);
    ok(n + ': кругов ровно сколько надо', S.lapsT.length == (map && map < 4 ? 1 : 2), 'аварий ' + w + ', возвратов ' + r + ', круги ' + S.lapsT.map(t => t.toFixed(1)).join(' '));
  });
  const D_ = [];
  T('стою на месте', n => {
    const o = { laps: 1, seed: 2, lvl: 3 };
    go(o);
    let t = 0, all_ = null;
    P.place(60, 0);
    globalThis.__auto = 0;
    const I0 = R.X;
    while (S.st == 'race' && t < 600) { P.vx = P.vz = 0; P.speed = 0; R.step(DT); t += DT; if (all_ == null && S.riv.every(c => c.fin != null)) all_ = S.tRace; }
    ok(n + ': заезд кончается через 40 с после последнего', S.st != 'race' && Math.abs(S.tRace - all_ - 40) < 0.1, 'через ' + (S.tRace - all_).toFixed(2) + ' с');
    ok(n + ': последнее место и ноль звёзд', S.fin?.t == '8-е место' && S.fin?.s == 0, S.fin?.t);
    ok(n + ': рекорд времени не записан, круг не доехан', !LOG.rec.some(([k]) => /race/.test(k)), JSON.stringify(LOG.rec));
  });
  if (R.trk.forks) T('возврат на развилке', n => {
    let e = [], k = 0;
    for (const F of R.trk.forks) for (const two of [0, 1]) for (const how of ['сброс', 'авария']) {
      go({ laps: 1, rv: 1 });
      P.fkP = two;
      const s = (F.s0 + F.len * 0.5) % L, i = Math.floor(s / R.trk.ds) % R.trk.N;
      S.riv[0].place(s + 900, 0);
      P.place(s, two ? F.C[i] + 2 : 2);
      P.vx = Math.sin(P.yaw) * 40; P.vz = Math.cos(P.yaw) * 40; P.speed = 40;
      R.step(DT);
      const d0 = P.dist, was = !!lane(R.trk, P.s, P.d);
      if (how == 'сброс') { R.X.reset(); const v = Math.hypot(P.vx, P.vz); if (v > 12.01) e.push('скорость ' + v.toFixed(0)); }
      else { R.X.crashMe(0, 0, 0); for (let j = 0; j < 6 / DT && P.wr; j++) R.step(DT); }
      k++;
      if (!!lane(R.trk, P.s, P.d) != !!two || was != !!two) e.push(F.nm + ' ' + how + ': был на ' + (was ? 'второй' : 'главной') + ', стал на ' + (lane(R.trk, P.s, P.d) ? 'второй' : 'главной'));
      if (P.dist - d0 > 125 || /* кузов катится на 40 м/с три секунды */ d0 - P.dist > 1) e.push(F.nm + ' ' + how + ': сдвиг ' + (P.dist - d0).toFixed(0) + ' м');
      const c = lane(R.trk, P.s, P.d), rel = P.d - c; if (Math.abs(rel) > (c ? F.w : 7.5)) e.push(F.nm + ' ' + how + ': мимо дороги ' + rel.toFixed(1));
      for (let j = 0; j < 3 / DT; j++) R.step(DT);
      if (P.speed < 8 && !P.wr) e.push(F.nm + ' ' + how + ': не поехал');
    }
    P.fkP = 0;
    ok(n + ': остаётся на своей дороге', !e.length, e.slice(0, 5).join('; ') || k + ' случаев');
  });
  T('соперников', n => {
    for (const rv of [1, 3, 5, 7]) {
      const riv = go({ rv }), b = Math.min(...riv.map(c => c.dist));
      ok(n + ' ' + rv + ': я прямо за последним', riv.length == rv && Math.abs(b - P.dist - 9) < 0.5 && Math.abs(riv.at(-1).d - P.d) > 3, 'до последнего ' + (b - P.dist).toFixed(1) + ' м, ряд ' + P.d);
    }
  });
  T('на вылет', n => {
    const bye = [];
    const seen = new Set();
    const D = drive({ mode: 'elim', seed: 5, lvl: 0, jumpOk: 1 }, 200, (t) => {});
    ok(n + ': кончается за семь вылетов или на мне', S.st == 'finish' && Math.abs(S.tRace / 22 - Math.round(S.tRace / 22)) < 0.02, S.tRace.toFixed(2) + ' с, ' + S.fin?.t + ', звёзд ' + S.fin?.s);
    ok(n + ': место равно числу оставшихся', S.RUN.place == S.riv.filter(c => !c.out).length + 1, 'осталось соперников ' + S.riv.filter(c => !c.out).length + ', место ' + S.RUN.place);
    // порядок вылета: каждый раз последний, даже если он разбит или я разбит
    go({ mode: 'elim', seed: 6, lvl: 2 });
    let good = 1, k = 0, txt = [];
    for (let i = 0; i < 200 / DT && S.st == 'race'; i++) {
      const left = S.RUN.out, A = [P, ...S.riv.filter(c => !c.out)];
      // робот медленнее соперников: держим его в середине, чтобы проверить все вылеты
      if (i % 120 == 60 && !P.wr) { const z = A.map(c => c.dist).sort((a, b) => b - a); if (P.dist < z[Math.ceil(z.length / 2) - 1] - 1) { const at = z[0] + 25; P.place(at, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.speed = 45; P.lapN = Math.max(1, Math.floor(at / L) + 1); } }
      P.dmg = 0;
      if (left < 1 && left > 1 - DT * 1.5) { const z = [...A].sort((a, b) => a.dist - b.dist)[0]; if (z !== P && !z.wr) z.wreckNow = 1; }
      R.step(DT);
      const B = [P, ...S.riv.filter(c => !c.out)];
      if (B.length < A.length) { k++; const g = A.find(c => !B.includes(c)); if (A.some(c => c !== g && c.dist < g.dist - 3)) good = 0; txt.push(g.name); }
    }
    ok(n + ': вылетает именно последний', good && k > 0, k + ' вылетов: ' + txt.join(' ') + ', итог ' + S.fin?.t);
    let sh = 0; for (let i = 0; i < 8 / DT; i++) R.step(DT);
    ok(n + ': вылетевшие не возвращаются', S.riv.filter(c => c.out).every(c => c.hid && !c.wr), S.riv.filter(c => c.out).length);
  });
  T('дуэль', n => {
    for (const [lvl, pace] of [[0, 1], [3, 0.8]]) {
      const D = drive({ mode: 'duel', seed: 4, lvl, pace, after: 60 }, 900);
      const c = S.riv[0], d = (c.fin ?? 1e9) - P.fin, s = d > 3 ? 3 : d > 0 ? 2 : d > -3 ? 1 : 0;
      ok(n + ' ур.' + lvl + ': звёзды по настоящему отрыву', S.fin.s == s, 'отрыв ' + d.toFixed(2) + ' с, звёзд ' + S.fin.s + ', ' + S.fin.t);
    }
  });
  T('отрыв в дуэли', n => {
    // соперник отстал на малую величину: звёзды должны считаться по его настоящей скорости
    let er = 0, k = 0, t = '';
    for (const gap of [1.2, 2.2, 2.8, 3.3, 4]) {
      go({ mode: 'duel', seed: 9, lvl: 3, pace: 1 });
      for (let i = 0; i < 30 / DT; i++) R.step(DT);
      const c = S.riv[0];
      const v = c.v; c.wr = null;
      const s0 = L - 140;
      P.place(s0, 0); P.vx = Math.sin(P.yaw) * 70; P.vz = Math.cos(P.yaw) * 70; P.speed = 70; P.lapN = 1;
      c.place(s0 - gap * 70, R.trk.line[Math.floor(((s0 - gap * 70) % L) / R.trk.ds)]); c.v = 70; c.fin = null;
      for (let i = 0; i < 40 / DT && (S.st == 'race' || c.fin == null); i++) R.step(DT);
      const d = c.fin - P.fin, s = d > 3 ? 3 : d > 0 ? 2 : d > -3 ? 1 : 0;
      k++; if (s != S.fin.s) er++; t += ` ${d.toFixed(1)}с→${S.fin.s}(${s})`;
    }
    ok(n + ': звёзды не дарятся и не отнимаются', er == 0, t.trim());
  });
  T('таймер', n => {
    for (const m of ['smash', 'stunt', 'hunt']) {
      go({ mode: m, seed: 3, lvl: 0 });
      if (m == 'hunt') S.RUN.lives = 99;
      let t = 0; while (S.st == 'race' && t < 300) { R.step(DT); t += DT; }
      ok(n + ' ' + m + ': две минуты ровно', Math.abs(t - 120) < 0.05, t.toFixed(2) + ' с, итог ' + S.fin?.t);
    }
  });
  T('ворота', n => {
    go({ mode: 'gates', seed: 3 });
    let t = 0, was = 0, fw = 0; while (S.st == 'race' && t < 500) { R.step(DT); t += DT; if (S.RUN.gate - was > 1) fw++; was = S.RUN.gate; }
    ok(n + ': кончаются, ворота считаны по пройденному пути', S.st == 'finish' && Math.abs(P.dist / (map ? 560 : 430) - S.RUN.gate) < 1.01, `${t.toFixed(1)} с, ворот ${S.RUN.gate}, путь ${(P.dist).toFixed(0)} м`);
  });
  T('погоня', n => {
    // три аварии: конец на третьей. Две: одна звезда. Авария на последней секунде тоже стоит попытки
    const run = L_ => { go({ mode: 'hunt', seed: 3, lvl: 0 }); let t = 0; const q = [...L_]; const c0 = S.riv; while (S.st == 'race' && t < 140) { for (const c of S.riv) if (Math.hypot(c.x - P.x, c.z - P.z) < 60) c.v = Math.min(c.v, 20); P.sh = 1; P.dmg = 0; if (q.length && t > q[0]) { q.shift(); P.wr || R.X.crashMe(0, 0, 0); } R.step(DT); t += DT; } return [S.fin?.s, S.fin?.t, t, S.RUN.wrecks]; };
    const a = run([5, 20, 40]), b = run([5, 119.2]), c = run([30]), d = run([]);
    ok(n + ': три аварии, догнали', a[0] == Math.max(0, 3 - a[3]) && a[1] == 'Догнали', a.join(' '));
    ok(n + ': две аварии, вторая на последней секунде', b[0] == Math.max(0, 3 - b[3]), b.join(' '));
    ok(n + ': одна авария', c[0] == Math.max(0, 3 - c[3]), c.join(' '));
    ok(n + ': ни одной', d[0] == Math.max(0, 3 - d[3]), d.join(' '));
  });
  T('карьера', n => {
    const mine = CAREER.map((c, i) => [c, i]).filter(([c]) => (c.map | 0) == map);
    let e = [];
    for (const [c, i] of mine) {
      const M_ = MODES[c.mode], lap = c.laps || 0;
      S.CAR_ = {}; LOG.store = {};
      go({ cur: c, seed: 3 });
      // условия ступени доехали до правил
      if (M_.laps && lap && S.riv[0]?.end && Math.abs(S.riv[0].end - lap * L) > 1) e.push(c.n + ': кругов у соперника ' + S.riv[0].end / L);
      if (S.CF('lvl') != c.lvl) e.push(c.n + ': сложность');
      if (c.boss && S.riv[0].name != c.boss) e.push(c.n + ': босс ' + S.riv[0].name);
      if (c.cops && S.riv.length != c.cops) e.push(c.n + ': экипажей ' + S.riv.length);
      // провал: карьера не двигается, полная оплата только за первое прохождение, потом 15 %
      const res = s => { S.st = 'race'; clear(); S.RUN.cash = S.RUN.kill = S.RUN.tram = S.RUN.props = 0; S.RUN.got = []; if (M_.need) { S.RUN.kill = S.RUN.tram = 0; S.RUN.score = S.RUN.gate = 0; const x = s ? M_.need[s - 1] : 0; M_.id == 'smash' ? (S.RUN.tram = x) : M_.id == 'stunt' ? (S.RUN.score = x) : (S.RUN.gate = x); R.X.endMode(); } else if (M_.id == 'elim') { S.RUN.place = [7, 5, 3, 1][s]; R.X.endMode(); } else if (M_.id == 'hunt') { P.wr = null; S.RUN.lives = s; R.X.endMode(); } else { P.fin = 100; S.tRace = 100; P.dist = lap * L + 1; S.riv.forEach((q, j) => { q.fin = M_.id == 'duel' ? 100 + [-5, -1, 1, 5][s] : j < [7, 2, 1, 0][s] ? 90 + j : 110 + j; q.dist = lap * L; }); R.X.endRace(); } return [S.fin.s, LOG.pay.reduce((a, b) => a + b, 0), S.CAR_[i] || 0]; };
      const r0 = res(0), r1 = res(1), r3 = res(3), r1b = res(1);
      if (r0[0] != 0 || r0[2] != 0) e.push(c.n + ': провал засчитан ' + r0);
      if (r1[0] != 1 || r1[2] != 1 || r1[1] < c.pay) e.push(c.n + ': первая звезда ' + r1);
      if (r3[0] != 3 || r3[2] != 3 || r3[1] >= c.pay + 2500) e.push(c.n + ': три звезды ' + r3);
      if (r1b[2] != 3) e.push(c.n + ': лучший результат стёрт ' + r1b);
      S.CUR = null;
    }
    ok(n + ': ' + mine.length + ' ступеней', !e.length, e.slice(0, 6).join('; '));
  });
}
console.log(bad ? `ИТОГ: ${bad} из ${all} не сошлось` : `ИТОГ: всё сошлось, проверок ${all}`);
process.exit(bad ? 1 : 0);
