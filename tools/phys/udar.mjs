// Удары машин друг о друга: не растёт ли энергия, цел ли импульс, сильнее ли разворачивает угол кормы. Нужен Node.js.
// node --import ./tools/phys/reg.mjs tools/phys/udar.mjs [папка игры]
import { pathToFileURL } from 'node:url';
const root = process.argv[2] || process.cwd();
const { load } = await import(pathToFileURL(root + '/tools/phys/race.mjs').href);
const sim = await import(pathToFileURL(root + '/game/sim.js').href);
const R = load(3, { up: 8 }), { P, trk: T, S, X } = R;
const I2 = 1.9; // квадрат радиуса инерции кузова, м²
const w = c => Math.sqrt((c.rd ? c.rd.ram : c.me ? c.ram : 1) || 1);
// ровный прямой кусок
let i0 = 0; for (let i = 200; i < T.N - 200; i++) { let ok = 1; for (let j = 0; j < 120; j += 4) if (Math.abs(T.k[i + j]) > 1e-4 || T.ramps.some(r => Math.abs(r.s - (i + j) * T.ds) < 60)) { ok = 0; break; } if (ok) { i0 = i; break; } }
const s0 = (i0 + 40) * T.ds, E = c => (c.me ? 0.5 * w(c) * (c.vx ** 2 + c.vz ** 2 + I2 * c.r ** 2) : 0.5 * w(c) * (c.v ** 2 + c.bv ** 2 + I2 * c.by ** 2));
const riv = R.start({ seed: 1, lvl: 1, arm: 0, tr: 0 });
const pose = (g, d, va, vb, wa = 0, wb = 0, hunt = false) => {
  // игрок впереди на g метров, вбок на d; va, vb скорости вдоль, wa, wb вбок
  const c = riv[0]; for (const q of riv) q.ghost = 0; P.wr = null; c.wr = null; c.out = 0; c.hunt = hunt; c.bite = 0; c.ord = hunt ? { ram: 1 } : null; P.nosOn = false; P.dmg = c.dmg = 0; P.ghost = 0; P.fan = 0;
  c.place(s0, 0); c.ghost = 0; c.v = c.speed = vb; c.bv = wb; c.by = c.ys = 0; const f = c.f; c.pose(); c.yaw = Math.atan2(f.tx, f.tz); c.vx = f.tx * vb + f.tz * wb; c.vz = f.tz * vb - f.tx * wb;
  P.place(s0 + g, d); P.vx = P.f.tx * va + P.f.tz * wa; P.vz = P.f.tz * va - P.f.tx * wa; P.speed = va; P.r = 0; P.yaw = Math.atan2(P.f.tx, P.f.tz); R.S.st = 'race'; return c;
};
let worst = [0, ''], pw = [0, ''], bad = 0, n = 0, nan = 0;
const one = (nm, g, d, va, vb, wa, wb, hunt) => {
  const c = pose(g, d, va, vb, wa, wb, hunt), e0 = E(P) + E(c), f = c.f, p0 = [w(P) * P.vx + w(c) * c.vx, w(P) * P.vz + w(c) * c.vz], ev = [];
  sim.collide(P, [c], ev); if (!ev.length) return null; const rv = ev[0].rv;
  c.vx = f.tx * c.v + f.tz * c.bv; c.vz = f.tz * c.v - f.tx * c.bv;
  for (const e of ev) X.impact(e); if (P.wr || c.wr) return { rv, kill: 1 };
  c.vx = f.tx * c.v + f.tz * c.bv; c.vz = f.tz * c.v - f.tx * c.bv;
  const e1 = E(P) + E(c), q = (e1 - e0) / (0.5 * 0.5 * rv * rv + 1e-9), p1 = [w(P) * P.vx + w(c) * c.vx, w(P) * P.vz + w(c) * c.vz], dp = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  n++; if (![e1, dp, P.r, c.by].every(Number.isFinite)) nan++; if (e1 > e0 + 0.02 * rv * rv + 0.01) bad++;
  if (q > worst[0]) worst = [q, `${nm} сближение ${rv.toFixed(1)} м/с, скорость ${(va * 3.6) | 0}: энергия ${((e1 / e0 - 1) * 100).toFixed(1)}%`]; if (dp > pw[0]) pw = [dp, `${nm} сближение ${rv.toFixed(1)}, скорость ${(va * 3.6) | 0}`];
  return { rv, r: P.r, by: c.by, dv: Math.hypot(P.vx, P.vz) - va };
};
for (const hunt of [false, true]) for (const v of [8, 30, 60, 95]) for (const dv of [1.5, 3, 6, 10, 14]) {
  for (const d of [-1.7, -1.1, -0.5, 0, 0.5, 1.1, 1.7]) { one(hunt ? 'полиция мне в корму' : 'мне в корму', 4.4, d, v, v + dv, 0, 0, hunt); if (v > dv) one('я в корму', -4.4, d, v + dv, v, 0, 0, hunt); }
  for (const g of [-3.6, -2, 0, 2, 3.6]) for (const sd of [-1, 1]) { one(hunt ? 'полиция бортом' : 'бортом', g, sd * 1.95, v, v, -sd * dv, 0, hunt); one('бортом в меня', g, sd * 1.95, v, v, 0, sd * dv, hunt); }
}
console.log(`ударов ${n}, NaN ${nan}, энергия выросла в ${bad}`); console.log('худший рост:', worst[0] ? `${worst[1]} (${worst[0].toFixed(2)} от энергии сближения)` : 'нет'); console.log('пропало или взялось импульса, м/с:', pw[0].toFixed(2), pw[1]);
const A = one('', 4.2, 0, 50, 58, 0, 0), B = one('', 4.2, 1.0, 50, 58, 0, 0), C = one('', 3.4, 1.95, 50, 50, -6, 0), D = one('', 0, 1.95, 50, 50, -6, 0);
console.log('меня в корму: по центру', A?.r?.toFixed(2), 'рад/с, в угол', B?.r?.toFixed(2), '| борт у кормы', C?.r?.toFixed(2), 'борт посередине', D?.r?.toFixed(2));
const A2 = one('', -4.4, 0, 56, 50, 0, 0), B2 = one('', -4.2, 1.0, 56, 50, 0, 0);
console.log('я в корму: по центру', A2?.kill ? 'разбил' : A2?.by?.toFixed(2), 'в угол', B2?.kill ? 'разбил' : B2?.by?.toFixed(2));
