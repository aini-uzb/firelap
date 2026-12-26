// Заезд по карте без окна и графики: восемь соперников и машина игрока на автопилоте едут два круга. node --import ./tools/phys/reg.mjs tools/land/drive.mjs marina [кругов] [путь игрока: 1 всегда по развилке]
import { buildTrack, Rival, Car, pilot, HALF, collide, frame } from '../../game/sim.js';
const [, , id = 'les', laps = 2, side = 0] = process.argv, T = buildTrack(id), L = T.L, out = [], bad = [];
const R = Array.from({ length: 7 }, (_, i) => { const c = new Rival(T, 0.75 + 0.03 * i, 11 + i * 7); c.edge = 1 + (i % 3) * 0.05; c.cutP = i / 6; c.place(L - 8 - i * 7, i % 2 ? 2.5 : -2.5); c.dist -= L; return c; });
const P = new Car(T); P.me = 1; P.tc = 1; P.place(-60, 0);
const all = [P, ...R], S = all.map(c => ({ s: c.s, d: 0, st: 0, t: null, mx: 0, jump: 0, x: c.x, z: c.z, laps: [] }));
let t = 0; const dt = 1 / 120, end = (L * laps) / 22;
if (+side) P.fkP = 1;
for (const F of T.forks || []) console.log(`развилка «${F.nm}» ${Math.round(F.s0)}–${Math.round(F.s1)} м, вторая ${Math.round(F.L)} м против ${Math.round(F.len)}, выигрыш ${F.gain.toFixed(2)} с, радиус от ${Math.round(1 / Math.max(...F.pts.map((_, k) => Math.abs(F.lk[(F.I + k) % T.N]))))} м, остров ${Math.round((F.i1 - F.i0) * T.ds)} м`);
for (; t < end && S.some(e => e.d < L * laps); t += dt) {
  const I = pilot(P, {}, 0.95); if (P.wr) P.stepWreck(dt); else for (let k = 0; k < 2; k++) P.step(dt / 2, I);
  for (const c of R) c.step(dt, t, all, t);
  collide(P, R, []);
  all.forEach((c, k) => {
    const e = S[k]; let d = c.s - e.s; if (d < -L / 2) d += L; if (d > L / 2) d -= L;
    if (Math.abs(d) > 6 + 160 * dt) bad.push(`${k}: скачок ${d.toFixed(1)} м на ${Math.round(c.s)}`);
    const m = Math.hypot(c.x - e.x, c.z - e.z); if (m > 160 * dt + 1.2) { e.jump++; if (e.jump < 4) bad.push(`${k}: место прыгнуло на ${m.toFixed(1)} м у ${Math.round(c.s)}`); }
    e.s = c.s; e.d += d; e.x = c.x; e.z = c.z; const v = Math.hypot(c.vx, c.vz); e.mx = Math.max(e.mx, v);
    if (v < 2 && t > 4) { if (++e.st == 360) bad.push(`${k}: стоит на ${Math.round(c.s)} вбок ${c.d.toFixed(1)}`); } else e.st = 0;
    const n = Math.floor(e.d / L); if (n > e.laps.length) e.laps.push(+t.toFixed(1));
    if (!Number.isFinite(c.x + c.s)) { bad.push(k + ': не число'); process.exit(1); }
  });
}
S.forEach((e, k) => out.push(`${k ? 'соперник ' + k : 'автопилот'}: ${(e.d / L).toFixed(2)} круга, круги ${e.laps.map((q, i) => (i ? (q - e.laps[i - 1]).toFixed(1) : q)).join(' ')} с, быстрее всего ${(e.mx * 3.6).toFixed(0)} км/ч${all[k].forkN ? ', по развилке ' + all[k].forkN : ''}`));
console.log(`${id} ${Math.round(L)} м, трамплинов ${T.ramps.length}\n` + out.join('\n') + '\n' + (bad.length ? 'ПЛОХО:\n' + bad.slice(0, 20).join('\n') : 'чисто'));
