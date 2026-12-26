// Предметы у дороги: бьём каждый вид, ждём, пока обломки улягутся, и бьём снова то, что лежит, до пяти раз.
// Машина не должна пройти сквозь лежащее: либо предмет сдвинулся, либо машина потеряла скорость, либо подпрыгнула на нём.
// node --import ./tools/phys/reg.mjs tools/phys/snova.mjs карта [образцов на вид]
import { world, sim, T, solid } from './world.mjs';
const map = +(process.argv[2] || 0), per = +(process.argv[3] || 2), S = world(map), { trk, SO } = S, P = S.car(), I = { th: 0, br: 0, st: 0, hb: 0 };
const all = new Set(); for (const l of SO.H.values()) for (const q of l) all.add(q);
const nm = q => Object.keys(solid.KIND).find(n => solid.KIND[n] === q.k) || (q.e ? 'улица' + q.e.t : '?'), G = {};
for (const q of all) { const n = nm(q); if (q.k.how == 'slab' || q.k.v > 1e8) continue; const e = sim.locate(trk, q.x, q.z), d = Math.hypot(q.x - trk.x[e.i], q.z - trk.z[e.i]); if (d > 40) continue; (G[n] ||= []).push(q); }
const run = (x, z, h, v, D, see) => { // разбег с D метров на точку, полторы секунды
  P.wr = null; P.ghost = P.fan = 0; const X = x - Math.sin(h) * D, Z = z - Math.cos(h) * D, l = sim.locate(trk, X, Z); P.place(l.s, 0); P.x = X; P.z = Z; P.yaw = h; P.vx = Math.sin(h) * v; P.vz = Math.cos(h) * v; P.r = 0; P.alt = P.va = 0; P.hv = 0; P.om.fill(v / 0.362); P.relocate?.();
  let vm = v, up = 0, near = 99; for (let t = 0; t < D / v + 0.7; t += 1 / 60) { for (let j = 0; j < 4; j++) P.step(1 / 240, I); SO.t; SO.update(1 / 60, P); for (const e of SO.ev) see?.(e); SO.ev.length = 0; vm = Math.min(vm, Math.hypot(P.vx, P.vz)); near = Math.min(near, Math.hypot(P.x - x, P.z - z)); up = Math.max(up, P.alt || 0, Math.abs(P.hv || 0) * 0.1); if (P.x !== P.x) return { nan: 1 }; } return { vm: vm / v, up, near };
};
let bad = 0, hits = 0, first = 0; const out = [];
for (const n of Object.keys(G).sort()) {
  const L = G[n], pick = []; for (let i = 0; i < per; i++) pick.push(L[Math.floor(((i + 0.5) / per) * L.length)]);
  let thru = 0, H = 0, held = 0, broke = 0, stay = 0, nan = 0, moved = 0, vs = 0;
  for (const q of new Set(pick)) for (const v of [14, 32]) {
    SO.reset(); const e = sim.locate(trk, q.x, q.z), h = Math.atan2(trk.tx[e.i], trk.tz[e.i]); first++;
    const r = run(q.x, q.z, h, v, 7); if (r.nan) { nan++; continue; } if (q.st) broke++; else held++;
    P.place((e.s + 900) % trk.L, 0); P.vx = P.vz = 0; for (let t = 0; t < 9; t += 1 / 60) { SO.update(1 / 60, P); SO.ev.length = 0; }
    for (let k = 0; k < 5; k++) {
      const B = SO.B.L.filter(b => b.t > 0.4 && Math.hypot(b.p.x - q.x, b.p.z - q.z) < 60 && !b.hg && !b.hold); if (!B.length) break; const b = B.sort((a, c) => c.m - a.m)[0]; stay++;
      const f = trk.gy ? 0 : 0, x0 = b.p.x, z0 = b.p.z, q0 = b.q.clone(); let got = 0; const E = sim.locate(trk, x0, z0), hh = Math.atan2(trk.tx[E.i], trk.tz[E.i]) + k * 1.1; const w = run(x0, z0, hh, v, 5, e => { if ((e.t == 'push' || e.t == 'roll') && e.b === b) got = 1; }); if (w.near > 2) break; /* до него не доехать: стоит за оградой */ H++; hits++;
      if (w.nan) { nan++; break; } const mv = Math.hypot(b.p.x - x0, b.p.z - z0) + b.q.angleTo(q0); if (mv > 0.08) moved++; vs += w.vm; if (!got && mv < 0.05 && w.vm > 0.96 && w.up < 0.01) { thru++; if (process.env.DBG) console.log(n, 'насквозь: вес', b.m.toFixed(3), 'R', b.R.toFixed(2), 'th', b.th.toFixed(2), 'верх', (b.p.y - SO.gnd(x0, z0)).toFixed(2), 'd', E.d.toFixed(1), 'машина у', Math.hypot(P.x - x0, P.z - z0).toFixed(1)); }
      for (let t = 0; t < 5; t += 1 / 60) { P.vx = P.vz = 0; P.x += 0; SO.update(1 / 60, { ...P, x: P.x + 500, vx: 0, vz: 0 }); SO.ev.length = 0; }
    }
  }
  bad += thru + nan; out.push(`${n.padEnd(7)} сломан ${broke}, устоял ${held}; повторных ударов ${H}, сдвинуто ${moved}, скорость в среднем ${(vs / Math.max(1, H)).toFixed(2)}, насквозь ${thru}${nan ? ' NaN ' + nan : ''}`);
}
console.log(out.join('\n')); console.log(`карта ${map}: видов ${out.length}, первых ударов ${first}, повторных ${hits}, ошибок ${bad}`);
