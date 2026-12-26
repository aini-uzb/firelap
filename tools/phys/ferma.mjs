// Глава 9, пункты 4 и 6: нитро и деньги не накручиваются на месте, одно касание не бьёт каждый кадр.
//   node --import ./tools/phys/reg.mjs tools/phys/ferma.mjs
import { load } from './race.mjs';
let bad = 0;
const ok = (n, v, t) => { if (!v) bad++; console.log((v ? '  да   ' : '  НЕТ  ') + n + ': ' + t); };
const DT = 1 / 60;
for (const map of [0, 1]) {
  console.log(['город', 'лес'][map]);
  const R = load(map, {}), S = R.S, P = R.P, T = R.trk;
  let bs = 0, bk = 9;
  for (let s = 600; s < T.L - 900; s += 20) { let a = 0; for (let q = 0; q < 500; q += 10) a = Math.max(a, Math.abs(T.k[Math.floor((s + q) / T.ds) % T.N])); if (T.ramps.some(r => r.s > s - 30 && r.s < s + 520)) a = 9; if (a < bk) { bk = a; bs = s; } }
  let cv = 0;
  S.input = () => {}; S.pilot = () => {}; S.cash = v => { cv += v; }; S.unstick = () => {};
  const I = S.I;
  const go = (sp, f, sec, o = {}) => {
    R.start({ seed: 1, lvl: 1, arm: 0, tr: 0, laps: 9, ...o }); globalThis.__auto = 0;
    for (const c of S.riv) { c.place(bs + 4000 + c.vi * 30, 0); c.ghost = 1e9; }
    P.place(bs, o.d ?? 0); P.vx = P.f.tx * sp; P.vz = P.f.tz * sp; P.speed = sp; P.om.fill(sp / 0.362); P.gear = 2; P.nos = 0; P.dmg = 0; S.RUN.dr = 0; S.RUN.drift = 0; cv = 0;
    S.PL.pk.forEach(e => (e.off = 1e9));
    let d0 = P.dist, way = 0;
    // разгон в счёт не идёт: сначала шесть секунд крутимся, потом меряем
    for (let i = 0; i < (o.warm || 0) / DT; i++) { f(i * DT, I); R.step(DT); }
    if (o.warm) { P.nos = 0; cv = 0; S.RUN.drift = S.RUN.dr = 0; d0 = P.dist; }
    for (let i = 0; i < sec / DT; i++) { f(i * DT, I); R.step(DT); way += Math.abs(P.speed) * DT; }
    return { nos: P.nos, cash: cv, drift: S.RUN.drift, dist: P.dist - d0, way, v: P.speed, dmg: P.dmg, wr: S.RUN.wrecks };
  };
  const Z = { th: 0, br: 0, st: 0, hb: 0, nos: 0 }, base = 0.006 * 30;
  let r = go(15, (t, I) => Object.assign(I, Z, { th: 1, st: 1, hb: P.speed > 16 ? 1 : 0 }), 30);
  ok('кручусь на месте 30 с', r.nos < base + 0.05 && r.cash < 5, `нитро ${(r.nos * 100).toFixed(0)}% (просто езда даёт ${(base * 100).toFixed(0)}%), денег ${r.cash.toFixed(0)}, занос в зачёт ${r.drift.toFixed(0)} м, проехал ${r.way.toFixed(0)} м, вперёд ${r.dist.toFixed(0)} м`);
  // площадь без оград: широкий круг боком на 60 км/ч
  const wl = P.walls; P.walls = () => {};
  r = go(19, (t, I) => Object.assign(I, Z, { th: 1, st: 1, hb: P.speed > 17 && t % 1 < 0.35 ? 1 : 0 }), 30, { warm: 6 });
  P.walls = wl;
  ok('круги боком по площади 30 с', r.nos < base + 0.08 && r.cash < 30, `нитро ${(r.nos * 100).toFixed(0)}%, денег ${r.cash.toFixed(0)}, занос в зачёт ${r.drift.toFixed(0)} м, проехал ${r.way.toFixed(0)} м, вперёд ${r.dist.toFixed(0)} м`);
  r = go(0, (t, I) => Object.assign(I, Z, { br: 1, st: Math.sin(t * 2) }), 30);
  ok('еду назад 30 с', r.nos < base + 0.05 && r.cash < 5, `нитро ${(r.nos * 100).toFixed(0)}%, денег ${r.cash.toFixed(0)}, занос ${r.drift.toFixed(0)} м, вперёд ${r.dist.toFixed(0)} м`);
  r = go(8, (t, I) => Object.assign(I, Z, { th: 1, st: 1 }), 20, { d: 6 });
  const wall = r;
  ok('упёрся в ограду 20 с', r.nos < 0.006 * 20 + 0.05 && r.cash < 5, `нитро ${(r.nos * 100).toFixed(0)}%, прочность снята ${(r.dmg * 100).toFixed(0)}%, аварий ${r.wr}`);
  // настоящий занос по дороге: зигзаг с ручником, вперёд едет
  r = go(34, (t, I) => { const k = Math.floor(t / 1.6) % 2 ? 1 : -1; const e = Math.atan2(P.f.tx, P.f.tz) - P.yaw, a = Math.atan2(Math.sin(e), Math.cos(e)); Object.assign(I, Z, { th: 1, hb: t % 1.6 < 0.45 ? 1 : 0, st: Math.max(-1, Math.min(1, t % 1.6 < 0.6 ? k - P.d * 0.08 : a * 2.2 - P.d * 0.06)) }); }, 10);
  ok('настоящий занос по дороге даёт нитро', r.drift > 60 && r.nos > 0.06 + 0.04, `занос в зачёт ${r.drift.toFixed(0)} м, нитро ${(r.nos * 100).toFixed(0)}%, вперёд ${r.dist.toFixed(0)} м`);
  // держим борт к борту 5 секунд: одно касание, урон не каждый кадр
  R.start({ seed: 1, lvl: 1, arm: 0, tr: 0, laps: 9 }); globalThis.__auto = 0;
  for (const c of S.riv) { c.place(bs + 4000 + c.vi * 30, 0); c.ghost = 1e9; }
  const c = S.riv[0]; c.place(bs, 0); c.ghost = 0; c.v = 40; const st = c.step;
  P.place(bs, 2.4); P.vx = P.f.tx * 40; P.vz = P.f.tz * 40; P.speed = 40; P.om.fill(40 / 0.362); P.gear = 3; P.dmg = 0;
  c.step = function (dt) { this.v = 40; this.dist += 40 * dt; this.s = ((this.dist % T.L) + T.L) % T.L; frame(T, this.s, this.f); this.d += ((0 - this.d) * 2 + (this.bv || 0)) * dt; this.bv = (this.bv || 0) * (1 - dt * 3); this.pose(); this.speed = 40; this.vx = this.f.tx * 40; this.vz = this.f.tz * 40; this.yaw = Math.atan2(this.f.tx, this.f.tz); };
  const frame = R.frame; let n = 0, mx = 0, was = 0, tch = 0;
  for (let i = 0; i < 5 / DT; i++) { const e = Math.atan2(P.f.tx, P.f.tz) - P.yaw, a = Math.atan2(Math.sin(e), Math.cos(e)); Object.assign(I, Z, { th: P.speed < 40 ? 0.8 : 0.2, st: Math.max(-1, Math.min(1, a * 2.5 - (P.d - c.d - 1.2) * 0.12)) }); const b = P.dmg; R.step(DT); if (P.dmg > b + 1e-9) n++; mx = Math.max(mx, P.dmg - b); if (Math.abs(P.d - c.d) < 2.15 && Math.abs(P.dist - c.dist) < 4) tch++; }
  c.step = st;
  ok('жмусь бортом 5 с: одно касание не бьёт каждый кадр', P.dmg < 0.25 && !P.wr && n < 12, `рядом ${(tch / 60).toFixed(1)} с, урон ${(P.dmg * 100).toFixed(1)}% за ${n} ударов, соперник ${(c.dmg * 100).toFixed(1)}%`);
}
console.log(bad ? 'ИТОГ: не сошлось ' + bad : 'ИТОГ: всё сошлось');
