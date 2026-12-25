// Вылет через ограду под разными углами и возврат на дорогу. Аргумент: 1 город, 0 лес. «рывок» больше 0,3 значит, что машину дёрнуло
import { stand } from './stand.mjs';
const map = +process.argv[2], S = stand(map), { trk, sim } = S, kinds = map ? ['hedge', 'wood', 'hoard', 'noise', 'wall', 'guard', 'steel', 'par', 'block'] : ['guard', 'conc'];
let i = 400; const at = {}; for (const k of kinds) { while (Math.abs(trk.k[i]) > 1e-3 || Math.abs(trk.k[i + 80]) > 1e-3) i += 10; at[k] = i + 20; S.fence(k, i, i + 160); i += 200; }
const SO = S.make(), P = new sim.Car(trk); P.me = 1;
for (const k of kinds) for (const [v, a] of [[20, 60], [45, 60], [45, 25], [60, 10], [30, 12]]) {
  SO.reset(); const j = at[k], w = map ? trk.gr.wl[j] : trk.wl[j]; P.place(j * trk.ds, w - 4); const r = a / 57.3, h = Math.atan2(trk.tx[j], trk.tz[j]) + r; P.oS = 0; P.dmg = 0; P.vx = Math.sin(h) * v; P.vz = Math.cos(h) * v; P.yaw = h; P.om.fill(v / .362);
  let I = { th: 0, br: 0, st: 0, hb: 0 }, n0 = SO.n, far = 0, back = 0, jump = 0, px = P.x, pz = P.z, hit = 0, vm = v, ev = {};
  for (let n = 0; n < 60 * 9; n++) { if (n > 25) I = sim.pilot(P, I); for (let q = 0; q < 4; q++) { P.hit = 0; P.step(1 / 240, I); hit = Math.max(hit, P.hit); const d = Math.hypot(P.x - px, P.z - pz) - Math.hypot(P.vx, P.vz) / 240; jump = Math.max(jump, d); px = P.x; pz = P.z; } for (const e of SO.ev) ev[e.t] = (ev[e.t] || 0) + 1; SO.ev.length = 0; SO.update(1 / 60, P); const e = SO.edge(P.x, P.z); far = Math.max(far, e.a - e.w); if (n < 40) vm = Math.min(vm, Math.hypot(P.vx, P.vz)); if (!back && n > 25 && e.a < e.w - 1.5 && P.speed > 10) back = n / 60; }
  console.log(k.padEnd(6), `${v} м/с ${a}°`, 'сломано', SO.n - n0, 'дальше края', far.toFixed(1), 'назад через', back.toFixed(1), 'рывок', jump.toFixed(2), 'удар', hit.toFixed(1), 'минимум', vm.toFixed(1), JSON.stringify(ev), P.x !== P.x ? 'NaN' : '');
}
