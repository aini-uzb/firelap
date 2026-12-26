// Камера сзади: виден ли выход из поворота (точка дороги через 1,5 с) и не наезжает ли камера на корму при торможении.
// node --import ./tools/phys/reg.mjs tools/phys/kam.mjs
import { load } from './race.mjs';
const sim = await import(new URL('../../game/sim.js', import.meta.url).href), { clamp, frame } = sim;
const fs = await import('node:fs'), src = fs.readFileSync(new URL('../../game/main.js', import.meta.url), 'utf8');
// та же строка, что в camUpdate: проверка упадёт, если её поменяли и забыли здесь
const line = src.match(/const ty = c\.yaw \+ ([^;]*);/)[1], lead = src.includes('function camLead(') ? new Function('trk', 'frame', 'clamp', src.slice(src.indexOf('function camLead('), src.indexOf('\n}', src.indexOf('function camLead(')) + 2) + ';return camLead') : null;
for (const m of [0, 1, 2, 3]) {
  const R = load(m, { up: 8 }), T = R.trk, P = R.P; R.start({ seed: 1, lvl: 1, arm: 0, tr: 0 }); const RV = R.S.riv; for (const c of RV) c.held = c.leg = c.band = 0;
  const fn = new Function('c', 'e', 'sp', 'clamp', 'return c.yaw + ' + line);
  let yaw = P.yaw, cl = 0, axc = 0, n = 0, out = 0, tight = 0, tout = 0, mx = 0, Rm = 99, jerk = 0, y1 = 0, y2 = 0, prev = yaw;
  for (let i = 0; i < 60 * 150; i++) {
    for (const c of RV) c.ghost = 9; P.dmg = 0; R.step(1 / 60); R.S.st = "race"; if (P.wr) { yaw = P.yaw; continue; } const sp = Math.max(0, P.speed), dt = 1 / 60;
    let e = sp > 5 ? Math.atan2(P.vx, P.vz) - P.yaw : 0; e = Math.atan2(Math.sin(e), Math.cos(e));
    let q = fn(P, e, sp, clamp) - yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); yaw += q * Math.min(1, dt * (5.2 + Math.abs(q) * 3));
    axc += (P.ax - axc) * Math.min(1, dt * 4); const Rr = 5.3 + clamp(axc * 0.05, -0.5, 0.55) + sp * 0.006; if (P.brk > 0.5) Rm = Math.min(Rm, Rr);
    const w = yaw - prev; prev = yaw; if (i > 60) jerk += Math.abs(w - y1); y1 = w;
    if (sp < 12 || P.br || P.air > 0.05) continue;
    const fov = 55 + sp * 0.16 + (sp / 80) ** 2 * 9, hf = Math.atan(Math.tan((fov / 2) * 0.01745) * 1.778), f = frame(T, P.s + sp * 1.5, {}), cx = P.x - Math.sin(yaw) * Rr, cz = P.z - Math.cos(yaw) * Rr;
    let a = Math.atan2(f.x - cx, f.z - cz) - yaw; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / hf; n++; mx = Math.max(mx, a); if (a > 0.85) out++;
    if (Math.abs(T.lk[f.i] || 0) > 0.012 || Math.abs(T.lk[P.f.i]) > 0.012) { tight++; if (a > 0.85) tout++; }
  }
  console.log(['город', 'лес', 'побережье', 'каньон'][m].padEnd(10), 'выход за краем кадра', ((100 * out) / n).toFixed(1) + '% времени, в крутых поворотах', ((100 * tout) / Math.max(1, tight)).toFixed(0) + '%, дальше всего', (mx * 100).toFixed(0) + '% полукадра; при торможении от камеры до середины машины не меньше', Rm.toFixed(2), 'м; дёрганье', ((jerk / 9000) * 57.3 * 60).toFixed(3) + '°/с');
}
