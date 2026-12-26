// Глава 9: игровая телеметрия машин на ровной сухой площадке. Сток (0) и полная прокачка (8), без нитро и деталей.
//   node --import ./tools/phys/reg.mjs tools/phys/pasport.mjs [коды машин через запятую или all] [прокачки]
import { load } from './race.mjs';
const sim = await import(new URL('../../game/sim.js', import.meta.url).href);
const R = load(10, { up: 0 }), C = R.CARS, NM = { C: 1 };
const [ids = 'C,H,r34,rx7,urus,O,tesla,M,K,p1gtr', ups = '0,8'] = process.argv.slice(2);
const N = 12000, ds = 2, z = () => new Float32Array(N), T = { N, ds, L: N * ds, x: z(), y: z(), z: z(), tx: z(), ty: z(), tz: z().fill(1), bank: z(), wl: z().fill(900), wr: z().fill(900), k: z(), lk: z(), line: z(), v: z().fill(200), vb: z().fill(200), ramps: [] };
for (let i = 0; i < N; i++) T.z[i] = i * ds;
const H = 1 / 240, I0 = { th: 0, br: 0, st: 0, hb: 0, nos: 0 };
const mk = (c, up, v) => { const P = new sim.Car(T); Object.assign(P, R.X.ride(() => up, () => 0, c.ph, c.id, null)); P.me = 1; P.wd = 1; const g = c.g || {}; if (g.L) ((P.fL = g.L[0]), (P.rL = g.L[1]), (P.hl = Math.max(g.L[0], -g.L[1]))); P.place(2000, 0); P.vx = 0; P.vz = v; P.speed = v; P.om.fill(v / 0.362); P.gear = v < 1 ? 1 : 7; for (let q = 1; q < 8 && v >= 1; q++) if ((v / 0.362) * [0, 3.1, 2.18, 1.64, 1.29, 1.05, 0.88, 0.75][q] * 4.55 * 9.549 < 7800) { P.gear = q; break; } return P; };
// дорога шириной 20 м: машину, ушедшую вбок, молча возвращаем к середине, иначе дальше мерится трава (P.sx — путь вбок)
const go = (P, I, t, f) => { P.sx ||= 0; for (let i = 0; i < t / H; i++) { P.step(H, typeof I == 'function' ? I(i * H) : I); if (Math.abs(P.x) > 2) { P.sx += P.x; P.x = 0; P.relocate(); } if (f && f(i * H)) return i * H; } return t; };
export function tel(c, up) {
  const r = {};
  { const P = mk(c, up, 0.01); let last = 0; go(P, { ...I0, th: 1 }, 45, t => { const k = P.speed * 3.6; if (!r.a && k > 100) r.a = t; if (!r.b && k > 200) r.b = t; if (!r.c && k > 300) r.c = t; r.max = Math.max(r.max || 0, k); if (!Number.isFinite(k)) throw Error('не число ' + c.id); }); }
  for (const [n, v] of [['t1', 100 / 3.6], ['t2', 200 / 3.6]]) { const P = mk(c, up, v), z0 = P.z; go(P, { ...I0, br: 1 }, 12, () => P.speed < 0.5); r[n] = P.z - z0; r[n + 'x'] = Math.abs(P.sx + P.x); }
  for (const [n, v] of [['g1', 100 / 3.6], ['g2', 200 / 3.6]]) { const P = mk(c, up, v); let s = 0, q = 0, da = 0; go(P, t => ({ ...I0, th: P.speed < v ? 0.8 : 0, st: 1 }), 2.4, t => { if (t > 0.8) ((s += Math.abs(P.r) * P.speed), q++); da = Math.max(da, Math.abs(P.da || 0)); }); r[n] = s / q / 9.81; r[n + 'v'] = P.speed * 3.6; r[n + 'd'] = da * 57.3; }
  { const P = mk(c, up, 40); let mx = 0; go(P, t => ({ ...I0, th: 1, st: t < 0.35 ? 1 : t < 0.7 ? -1 : 0 }), 2.4, t => { mx = Math.max(mx, Math.abs(P.sx + P.x)); }); r.per = mx; r.ug = Math.abs(P.yaw * 57.3); }
  { const P = mk(c, up, 38); go(P, t => ({ ...I0, th: 1, st: 1, hb: t < 0.35 ? 1 : 0 }), 2); r.zan = Math.abs((P.da || 0) * 57.3); r.zv = P.speed * 3.6; r.vy = go(P, { ...I0, th: 1 }, 4, () => !P.ds && Math.abs(P.r) < 0.05); }
  { const P = mk(c, up, 45); P.alt = 2; P.va = 0; P.air = 0.3; P.gh = 0; let t0 = 0, calm = 0; const hv = []; go(P, { ...I0, th: 1 }, 4, t => { if (P.land > 0) { if (!t0) t0 = t; P.land = 0; } if (t0) hv.push([t - t0, P.heave]); }); const h1 = hv.at(-1)[1]; for (const [t, h] of hv) if (Math.abs(h - h1) > 0.01) calm = t; r.pr = calm; }
  return r;
}
if (process.argv[1]?.replace(/\\/g, '/').endsWith('pasport.mjs')) {
  const L = ids == 'all' ? C.filter(c => !c.off) : ids.split(',').map(i => C.find(c => c.id == i)).filter(Boolean), f = (x, n = 1, w = 6) => (x == null || !Number.isFinite(x) ? '-' : x.toFixed(n)).padStart(w);
  console.log('машина'.padEnd(26) + ' пр   0-100 0-200 0-300 предел | тормоз 100 и 200, м | дуга g 100 и 200 | перестр. | занос° выход с | прыжок с');
  for (const c of L) for (const up of ups.split(',').map(Number)) { const r = tel(c, up); console.log(((c.name || '') + ' ' + c.id).slice(0, 25).padEnd(26), up, f(r.a, 2), f(r.b, 2), f(r.c, 1, 5), f(r.max, 0), '|', f(r.t1), f(r.t2), '|', f(r.g1, 2), f(r.g2, 2), '|', f(r.per), '|', f(r.zan, 0), f(r.vy, 2), '|', f(r.pr, 2)); }
}
