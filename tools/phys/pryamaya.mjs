// Честно ли едет соперник: моя машина и машина Легенды (честный темп) на одном круге одни. Где кто быстрее: доля нитро, скорость на прямых и в поворотах, прирост скорости на полном газу.
import { load } from './race.mjs';
import { plan } from '../../game/brain.js';
const [m = '3', up = '8'] = process.argv.slice(2), R = load(+m, { up: +up }), S = R.S, T = R.trk;
R.start({ seed: 1, arm: 0, tr: 0, mode: 'race', lvl: 3, laps: 1, pace: 1, rv: 1, fair: 1 });
const P = R.P, c = S.riv[0], A = plan(T), pil = S.pilot, bin = {}, Q = { me: { t: 0, n: 0, st: 0, sn: 0, cu: 0, cn: 0, nn: 0, got: 0 }, he: { t: 0, n: 0, st: 0, sn: 0, cu: 0, cn: 0, nn: 0, got: 0 } };
S.pilot = (q, I) => { pil(q, I, 1.3); return I; };
let pv = 0, cv = 0, pn = 0, cn = 0;
const add = (q, who, v, a, nos) => { const i = Math.floor(q.s / T.ds) % T.N, k = Math.abs(T.lk[i]), z = Q[who]; z.t++; if (nos) z.nn++; if (k < 0.002) ((z.st += v), z.sn++); else ((z.cu += v), z.cn++); if (k < 0.0015 && a > 0.3 && Math.abs(T.ty[i]) < 0.01) { const b = Math.round(v * 3.6 / 20) * 20, x = ((bin[b] ||= {})[who + (nos ? 'N' : '')] ||= []); x.push(a); } };
for (let i = 0; i < 60 * 700 && (P.dist < T.L || c.dist < T.L); i++) {
  const k = q => Math.abs(T.lk[Math.floor((((P.s + q) % T.L) + T.L) % T.L / T.ds) % T.N]);
  globalThis.__nos = P.nos > 0.05 && k(10) < 0.003 && k(60) < 0.004 && k(P.speed * 1.5) < 0.005 && (globalThis.__nos || P.nos > 0.3) ? 1 : 0;
  R.step(1 / 60);
  if (P.dist < T.L && P.dist > 100) { add(P, 'me', P.speed, (P.speed - pv) * 60, P.nosOn); if (P.nos > pn + 0.05) Q.me.got += P.nos - pn; }
  if (c.dist < T.L && c.dist > 100) { add(c, 'he', c.v, (c.v - cv) * 60, c.nosOn); if ((c.nf || 0) > cn + 0.05) Q.he.got += c.nf - cn; }
  pv = P.speed; cv = c.v; pn = P.nos; cn = c.nf || 0;
}
const md = a => (a ? [...a].sort((x, y) => x - y)[a.length >> 1].toFixed(1) + ' (' + a.length + ')' : '-');
for (const w of ['me', 'he']) { const z = Q[w]; console.log(w == 'me' ? 'я      ' : 'Легенда', `круг ${(z.t / 60).toFixed(1)} с, прямые ${(z.st / z.sn * 3.6) | 0} км/ч, повороты ${(z.cu / z.cn * 3.6) | 0}, нитро ${(z.nn / z.t * 100) | 0} % времени, добыто баков ${z.got.toFixed(1)}`); }
console.log('разгон на ровной прямой, м/с², медиана (кадров): скорость | я | Легенда | я с нитро | Легенда с нитро');
for (const b of Object.keys(bin).map(Number).sort((a, b) => a - b)) console.log(String(b).padStart(4), md(bin[b].me), '|', md(bin[b].he), '|', md(bin[b].meN), '|', md(bin[b].heN));
console.log('машина соперника', c.pw?.toFixed(3), c.dragK?.toFixed(3), c.finK?.toFixed(3), c.edge, 'моя', P.power?.toFixed(3), P.drag?.toFixed(3), P.finK?.toFixed(3));
