// Разгон по прямой без нитро: моя машина на полной физике и та же машина у соперника (честный темп). Скорость через каждую секунду, км/ч.
//   node --import ./tools/phys/reg.mjs tools/phys/razgon.mjs карта прокачка,прокачка скорость нитро
import { load } from './race.mjs';
const [m = '13', upS = '0,4,8', v0S = '40', nos = '0'] = process.argv.slice(2), v0 = +v0S;
for (const up of upS.split(',').map(Number)) {
  const R = load(+m, { up }), S = R.S, T = R.trk; let best = 0, bs = 0;
  for (let i = 0; i < T.N; i += 5) { let n = 0; while (n < 900 && Math.abs(T.lk[(i + n) % T.N]) < 0.0012 && Math.abs(T.ty[(i + n) % T.N]) < 0.012) n++; if (n > best) ((best = n), (bs = i * T.ds)); }
  R.start({ seed: 1, arm: 0, tr: 0, mode: 'race', lvl: 3, laps: 1, pace: 3, rv: 1, fair: 1 });
  const P = R.P, c = S.riv[0], out = [[], []];
  S.PL.pick = () => {}; R.PL.pick = () => {};
  P.place(bs + 5, 0); P.vx = Math.sin(P.yaw) * v0; P.vz = Math.cos(P.yaw) * v0; P.speed = v0; P.om.fill(v0 / 0.362); P.gear = 3; c.place(bs + 5, 6); c.v = v0; c.react = 0; c.held = 0;
  R.t = 20; S.tRace = 20;
  const p0 = P.dist, c0 = c.dist;
  for (let i = 0; i < 60 * 14; i++) {
    P.nos = +nos ? 1 : 0; c.nf = +nos ? 1 : 0; c.cg = 0; if (!+nos) { c.nosT = 0; c.nosC = 9; } globalThis.__nos = +nos;
    if (i % 60 == 0) { out[0].push((P.speed * 3.6) | 0); out[1].push((c.v * 3.6) | 0); }
    if (P.dist - p0 > best * T.ds - 150 || c.dist - c0 > best * T.ds - 150) break;
    R.step(1 / 60);
  }
  console.log(`прокачка ${up}, прямая ${(best * T.ds) | 0} м, мощность моя ${P.power.toFixed(2)} его ${c.pw.toFixed(2)}\n  я       ${out[0].join(' ')}\n  соперник ${out[1].join(' ')}`);
}
