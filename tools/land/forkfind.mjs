// Где на карте хорошо встанет развилка: перебирает все места, проверяет соседние куски дороги, мосты, воду и глубину выемки. node --import ./tools/phys/reg.mjs tools/land/forkfind.mjs карта [сколько показать]
import { LANDS } from '../../game/lands.js';
import { buildTrack, MASS, DOWN } from '../../game/sim.js';
import { makeForks, forkSpeeds } from '../../game/forks.js';
const [, , id, show = 8] = process.argv, D = LANDS[id]; delete D.forks;
const T0 = buildTrack(id), { N, ds, L, vs, x, z, y } = T0, n = vs.length, R = [];
const at = (v, o) => (((vs[(v + n) % n] + o) % L) + L) % L;
for (let v = 0; v < n; v++) for (const w of [0, 1, 2]) for (const c of [-26, -34, -42, 26, 34, 42]) for (const [a, b, i, o] of [[-200, 200, 150, 150], [-280, 280, 190, 190], [-200, 360, 190, 230], [-360, 200, 230, 190], [-280, 440, 190, 230], [-360, 360, 230, 230], [-200, 520, 190, 230], [-520, 360, 270, 230]]) {
  const s0 = at(v, a), s1 = at((v + w) % n, b), len = (s1 - s0 + L) % L;
  if (len > 1250 || len < i + o + 60 || s0 < 240 || s0 + len > L - 220) continue;
  const T = Object.create(T0); T.wl = T0.wl.slice(); T.wr = T0.wr.slice();
  makeForks({ half: 7.5, forks: [{ a: [v, a], b: [(v + w) % n, b], c, i, o }] }, T, T.wl, T.wr); const F = T.forks[0];
  if (F.i1 - F.i0 < 130 / ds * ds / ds) continue;
  forkSpeeds(T, MASS, DOWN); const rad = 1 / Math.max(...F.pts.map((_, k) => Math.abs(F.lk[(F.I + k) % N])));
  if (rad < 55) continue;
  let bad = 0, cut = 0, wet = 0;
  for (let k = 0; k <= F.M && !bad; k += 6) {
    const j = (F.I + k) % N, s = j * ds, e = F.C[j] + F.sg * 9, X = x[j] + T0.tz[j] * e, Z = z[j] - T0.tx[j] * e;
    if (!T0.solidAt(s)) { bad = 1; break; }
    const h = D.nat(X, Z); cut += Math.max(0, h - y[j]) + Math.max(0, y[j] - h) * 0.7; if (h < D.sea + 1) wet++;
    for (let q = 0; q < N; q += 8) { const g = Math.min(Math.abs(q - j), N - Math.abs(q - j)) * ds; if (g > Math.abs(e) * 3 + 60 && Math.hypot(X - x[q], Z - z[q]) < 34) { bad = 1; break; } }
  }
  if (bad || wet > 2) continue; cut /= F.M / 6;
  if (F.gain < 0.4 || F.gain > 3.2 || F.L > F.len - 20) continue; // короче, а не только шире
  R.push([F.gain - cut * 0.06 + (F.len - F.L) * 0.012 + Math.min(rad, 90) * 0.01, v, `{ a: [${v}, ${a}], b: [${(v + w) % n}, ${b}], c: ${c}, i: ${i}, o: ${o} } ${Math.round(s0)}–${Math.round(s1)} выигрыш ${F.gain.toFixed(2)} с, короче на ${Math.round(F.len - F.L)} м, радиус ${Math.round(rad)}, остров ${F.i1 - F.i0}, выемка ${cut.toFixed(1)} м, участок ${T0.zone(s0).id}`]);
}
R.sort((p, q) => q[0] - p[0]); const seen = {}; let k = 0;
for (const r of R) { if ((seen[r[1]] = (seen[r[1]] || 0) + 1) > 2) continue; console.log(r[2]); if (++k >= +show) break; }
console.log(`${id} ${Math.round(L)} м, вариантов ${R.length}`);
