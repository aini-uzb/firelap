// Таран каждого вида на 8, 22 и 50 м/с за три секунды. Аргумент: 1 город, 0 лес
import { stand } from './stand.mjs';
const S = stand(+process.argv[2]), { trk, sim, T } = S;
const L = {}; let i = 300; const kinds = ['lamp','bol','cab','hoop','bed','ben','stop','rock','sig','sgn','cush','log','hut','adb','blk'].filter(k => S.KIND[k]);
for (const k of kinds) { L[k] = S.add(k, i, 5); i += 40; }
const tr = {}; for (const [n, k, s] of [['twig', 1, .55], ['tree', 0, .9], ['oak', 5, 1.1], ['bush', 6, 1]]) { tr[n] = S.tree(k, i, trk.gr ? 5 : 4, s); i += 40; }
S.fence('guard', 0, trk.N - 2);
const SO = S.make(), P = new sim.Car(trk); P.me = 1; const I = { th: 0, br: 0, st: 0, hb: 0 };
const all = new Set(); for (const l of SO.H.values()) for (const q of l) all.add(q);
const isn = o => { for (const k in o) if (typeof o[k] == 'number' && o[k] !== o[k]) return k; };
for (const q of all) for (const v of [8, 22, 50]) {
  SO.reset(); const e = SO.edge(q.x, q.z), s = e.i * trk.ds; P.place(s - 14, trk.gr ? 5 : (q.t ? 4 : 5)); P.oS = 0; P.vx = trk.tx[e.i] * v; P.vz = trk.tz[e.i] * v; P.yaw = Math.atan2(P.vx, P.vz); P.om.fill(v / .362); let ev = [];
  let bad = '', v1 = 0, k = 0, y = 0;
  for (let n = 0; n < 60 * (14 / v + 4); n++) { for (let j = 0; j < 4; j++) P.step(1 / 240, I); if (SO.ev.length) ev.push(...SO.ev.map(e => e.t + (e.b ? '' : ''))); SO.ev.length = 0; SO.update(1 / 60, P); const b = isn(P); if (b) { bad = 'NaN ' + b + ' шаг ' + n; break; } for (const b of SO.B.L) if (b.p.x !== b.p.x) bad = 'тело NaN'; if (q.st && !k) { k = 1; v1 = Math.hypot(P.vx, P.vz); } }
  let snk = SO.B.L.map(b => { let m = 1e9; for (const p of b.P) { const w = p.clone().applyQuaternion(b.q); m = Math.min(m, b.p.y + w.y * b.sq - SO.gnd(b.p.x + w.x, b.p.z + w.z)); } return m.toFixed(2) + (b.z ? 'z' : '') + '@' + Math.hypot(b.p.x - q.x, b.p.z - q.z).toFixed(1); });
  console.log((Object.keys(S.KIND).find(n => S.KIND[n] === q.k)).padEnd(6), v, q.st ? 'сломал' : q.of ? 'сдвинул ' + q.of.toFixed(2) : 'держит', 'v1', (v1 / v).toFixed(2), 'v4с', Math.hypot(P.vx, P.vz).toFixed(1), [...new Set(ev)].join(), 'низ', snk.join(' '), bad);
}
