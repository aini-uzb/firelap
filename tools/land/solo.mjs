// Один автопилот: сколько едет каждые 500 м. node --import ./tools/phys/reg.mjs tools/land/solo.mjs карта [1 = по развилке] [1 = без развилок]
import { LANDS } from '../../game/lands.js';
import { buildTrack, Car, pilot } from '../../game/sim.js';
const [, , id, side = 0, off = 0] = process.argv; if (+off) delete LANDS[id].forks;
const T = buildTrack(id), c = new Car(T); c.me = 1; c.tc = 1; c.fkP = +side; c.place(-60, 0);
let t = 0, m = -1, q = [], w = 0, n = 0, l0 = 0, ls = c.s; const dt = 1 / 240;
for (; t < 400 && n < 2; t += dt) { const I = pilot(c, {}, 0.95); c.step(dt, I); if (c.wall) w++; c.wall = 0; if (c.s < ls - T.L / 2) { n++; console.log(`круг ${(t - l0).toFixed(2)} с: ` + q.join(' ')); q = []; l0 = t; m = -1; } ls = c.s; const k = Math.floor(c.s / 250); if (k > m) { m = k; q.push(k * 250 + ':' + (t - l0).toFixed(1)); } }
console.log('касаний ограды', w);
