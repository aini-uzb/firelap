// Глава 11: ровно ли едут соперники. Считает виляния (вбок туда и обратно больше 0,7 м быстрее чем за 2,5 с), рывки носа,
// сколько времени машина идёт у самой кромки, и сколько раз она тормозит в пустоту на прямой.
//   node --import ./tools/phys/reg.mjs tools/phys/gladko.mjs карты уровни секунд зёрна [оружие]
import { load, race, MN, med } from './race.mjs';
const A = process.argv.slice(2), ls = (s, d) => (s ? s.split(',').map(Number) : d), maps = ls(A[0], [0]), lvs = ls(A[1], [1, 2, 3]), sec = +(A[2] || 70), seeds = ls(A[3], [1, 2]), arm = +(A[4] ?? 1);
for (const map of maps) {
  const R = load(map, { up: 8 }), T = R.trk;
  for (const lv of lvs) {
    const W = { vil: 0, nos: 0, edge: 0, n: 0, pust: 0, km: 0 }, bad = [];
    for (const seed of seeds) {
      const M = new Map();
      const r = race(R, { sec, arm, tr: 1, lvl: lv, seed, tick: (R, i) => {
        if (R.t < 6) return;
        for (const c of R.S.riv) {
          let m = M.get(c);
          if (!m) M.set(c, (m = { d: null, dir: 0, ext: 0, te: 0, amp: 0, yr: 0, ty: 0, v: c.v, pt: 0 }));
          if (c.wr || c.rf || c.ghost > 0 || c.air > 0.05 || (c.hitT > 0)) { m.d = null; m.dir = 0; m.pt = 0; continue; }
          W.n++; W.km += c.v / 60000;
          if (m.d != null) {
            const dv = c.d - m.d;
            if (Math.abs(dv) > 3) { m.d = null; m.dir = 0; continue; } // сменилась дорога на развилке
            if (Math.abs(dv) > 0.004) {
              const s = Math.sign(dv);
              if (s != m.dir) {
                const amp = Math.abs(m.d - m.ext);
                if (m.dir && amp > 0.7 && m.amp > 0.7 && R.t - m.te < 2.5) { W.vil++; if (process.env.V) bad.push(`с${c.vi} t${R.t.toFixed(1)} s${c.s.toFixed(0)} d${c.d.toFixed(1)} ${amp.toFixed(1)}/${m.amp.toFixed(1)} v${c.v.toFixed(0)}`); }
                m.amp = amp; m.ext = m.d; m.te = R.t; m.dir = s;
              }
            }
          }
          const e = typeof T.half == 'number' ? T.half : R.HALF, room = Math.abs(e) - Math.abs(c.d) - 0.95;
          if (room < 0.15) W.edge++;
          // тормозит в пустоту: впереди 60 м никого, дорога прямая 120 м, а скорость падает быстрее 9 м/с2 дольше 0,4 с
          const a = (c.v - m.v) * 60;
          m.v = c.v; m.d = c.d;
          if (a < -9 && c.v > 20) {
            let k = 0; for (let j = 0; j < 14; j++) k = Math.max(k, Math.abs(T.k?.[(T.near ? 0 : 0) + (Math.round((c.s + j * 9) / T.L * T.k.length) % T.k.length)] ?? 0));
            const busy = [R.P, ...R.S.riv, ...(R.PL.cars || [])].some(o => { if (o === c) return 0; const dx = o.x - c.x, dz = o.z - c.z, f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw); return f > -4 && f < 70 && Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)) < 6; });
            if (k * c.v * c.v < 9 && !busy) m.pt += 1 / 60; else m.pt = 0;
            if (Math.abs(m.pt - 0.4) < 1 / 120) { W.pust++; if (process.env.V) bad.push(`пустота с${c.vi} t${R.t.toFixed(1)} s${c.s.toFixed(0)} v${c.v.toFixed(0)}`); }
          } else m.pt = 0;
        }
      } });
    }
    console.log(`${MN[map]} ур.${lv}: виляний ${(W.vil / W.km).toFixed(2)} на км, у кромки ${(100 * W.edge / W.n).toFixed(1)} % времени, торможений в пустоту ${(W.pust / W.km * 10).toFixed(2)} на 10 км`);
    if (process.env.V) console.log('  ' + bad.slice(0, 40).join('; '));
  }
}
