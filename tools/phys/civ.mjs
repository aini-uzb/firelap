// Обычные машины: бьём одну и ту же раз за разом. Машина игрока не должна пройти сквозь неё, должна терять скорость, а сбитая ехать и крутиться.
// node --import ./tools/phys/reg.mjs tools/phys/civ.mjs карта
import { world, sim, T } from './world.mjs';
const map = +(process.argv[2] || 0), S = world(map), { trk, SO, PL: W0 } = S;
const { Play } = await import(new URL('../../game/play.js', import.meta.url).href);
const { Flat, Roll, overlap } = await import(new URL('../../game/civphys.js', import.meta.url).href);
const KD = { S: { hw: 0.98, hl: 2.35, m: 1, h: 1.46 }, V: { hw: 1.03, hl: 2.6, m: 1.7, h: 2.1 }, B: { hw: 1.28, hl: 5.75, m: 6, h: 3.1 }, K: { hw: 0.92, hl: 2.08, m: 0.8, h: 1.1 } };
const PL = Object.create(Play.prototype); Object.assign(PL, { T: trk, W: S.W, SO, cars: [], parked: [], R: Math.random, t: 0, eP: new Flat(), eR: new Flat(), eT: new Roll(), nr: [], wk: [] });
const cam = new T.PerspectiveCamera(60, 1.7, 0.1, 900), P = S.car(), I = { th: 0, br: 0, st: 0, hb: 0 };
const at = (s, d) => { const f = sim.frame(trk, ((s % trk.L) + trk.L) % trk.L, {}); return { x: f.x + f.tz * d, z: f.z - f.tx * d, yaw: Math.atan2(f.tx, f.tz), y: trk.gy ? trk.gy(f.x + f.tz * d, f.z - f.tx * d) : SO.gnd(f.x + f.tz * d, f.z - f.tx * d) }; };
const add = (k, s, d, ya = 0, v = 0) => { const q = at(s, d), c = { tr: 1, k, ...q, yaw: q.yaw + ya, vx: Math.sin(q.yaw + ya) * v, vz: Math.cos(q.yaw + ya) * v, v, speed: v, s, d, col: 1, ...KD[k], still: v ? 0 : 1, ghost: 0, alt: 0 }; PL.cars.push(c); return c; };
const put = (s, d, v, h = 0) => { P.place(((s % trk.L) + trk.L) % trk.L, d); P.yaw += h; P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.om.fill(v / 0.362); P.r = 0; P.alt = P.va = 0; P.wr = null; };
const tick = (dt, go = 1, riv = []) => { const n = Math.round(dt * 240); for (let i = 0; i < n; i++) P.step(1 / 240, I); PL.t += dt; const ev = []; cam.position.set(P.x - Math.sin(P.yaw) * 8, (trk.gy?.(P.x, P.z) || 0) + 3, P.z - Math.cos(P.yaw) * 8); cam.lookAt(P.x, cam.position.y - 0.5, P.z); cam.updateMatrixWorld(); PL.crash(dt, P, riv, ev, go, cam); SO.ev.length = 0; SO.update(dt, P); return ev; };
let bad = 0; const out = [];
const N = 30, at0 = +(process.argv[3] || 300);
for (const k of ['S', 'V', 'B', 'K']) for (const v of [12, 30, 60, 88]) for (const [ya, off] of [[0, 0], [1.57, 0.3], [0.6, -0.8]]) {
  PL.cars.length = 0; SO.reset(); const c = add(k, at0 + 14, 0, ya), row = [];
  let through = 0, maxPen = 0, h = 0, rest = 0;
  for (let hit = 0; hit < 10; hit++) {
    if (c.wr) { put((c.s || at0) + 700, 0, 0); let w = 0; for (; w < 12 && !c.b.z; w += 1 / 60) { P.vx = P.vz = 0; c.b.ground(); if (process.env.DBG && Math.round(w * 60) % 60 == 0) console.log(k, v, hit, w.toFixed(1), 'v', c.b.v.map(q => q.toFixed(3)).join(), 'w', c.b.w.map(q => q.toFixed(3)).join(), 'on', c.b.on, 'up', c.b.R[4].toFixed(2), 'y', (c.b.p[1] - c.b.g).toFixed(2), 'pin', c.b.pin.toFixed(2)); c.b.step(1 / 240, 1); c.b.step(1 / 240, 0); c.b.step(1 / 240, 1); c.b.step(1 / 240, 0); } rest = Math.max(rest, w); if (!c.b.z) bad++; }
    // подъезжаем к тому месту, где она лежит сейчас
    const cx = c.wr ? c.b.p[0] : c.x, cz = c.wr ? c.b.p[2] : c.z, q = sim.locate(trk, cx, cz, c.s);
    if (Math.abs(q.d) > 9) break;
    put(q.s - 10, q.d + off, v); const v0 = v, x0 = cx, z0 = cz; let got = 0, t = 0;
    const side = () => { const b = c.b; if (!b) return 1; return Math.sign((b.p[0] - P.x) * Math.sin(P.yaw) + (b.p[2] - P.z) * Math.cos(P.yaw)); };
    for (; t < 1.6; t += 1 / 60) {
      const ev = tick(1 / 60); if (ev.some(e => e[0] == 'hit' || e[0] == 'rub')) got = 1;
      if (c.b) { c.b.shape(); const o = !P.alt && overlap(PL.eP.set(P, P.x, P.z, SO.floor(P), 1).poly, c.b.poly); if (o && c.b.lo < SO.floor(P) + 1) maxPen = Math.max(maxPen, o.d); }
      if (P.x !== P.x || (c.b && c.b.p[0] !== c.b.p[0])) { bad++; row.push('NaN'); break; }
    }
    const dv = Math.hypot(P.vx, P.vz) / v0, mv = Math.hypot(c.b?.p[0] - x0, c.b?.p[2] - z0);
    if (!got) { through++; row.push('мимо:' + [q.d, c.b.lo - c.b.g, c.b.hi - c.b.g, c.b.R[4]].map(v => v.toFixed(1))); }
    row.push(`${dv.toFixed(2)}/${mv.toFixed(0)}`);
  }
  if (through) bad++;
  if (maxPen > 0.9) bad++;
  const u = c.b ? c.b.R[4] : 1;
  out.push(`${k} ${String(v).padStart(2)} м/с поворот ${ya}: без удара ${through}, глубже всего ${maxPen.toFixed(2)} м, покой через ${rest.toFixed(1)} с, лежит ${u > 0.7 ? 'на колёсах' : u < -0.7 ? 'на крыше' : 'на боку'} | доля скорости после/сдвиг, м: ${row.join(' ')}`);
}
console.log(out.join('\n')); console.log('ошибок', bad);
