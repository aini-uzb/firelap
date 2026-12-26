// Машины города в комнате: у каждого игрока поток считается сам по общим часам. На всех картах у двоих одни и те же машины на тех же местах,
// едут по дороге, без скачков, не друг в друге, и не стоят на старте. node --import ./tools/phys/reg.mjs tools/qa/flow.mjs
import './dom.mjs';
import { is, end } from './netlab.mjs';
const { buildTrack, frame } = await import('../../game/sim.js'),
  { Play } = await import('../../game/play.js'),
  { LANDN } = await import('../../game/lands.js'),
  { NCAN_ } = { NCAN_: 0 };
const maps = [0, ...Object.keys(LANDN).map(Number)].filter((v, i, L) => L.indexOf(v) == i);
for (const m of maps) {
  const trk = buildTrack(m ? LANDN[m] : 1),
    clock = { t: 0 },
    mk = () => Object.assign(Object.create(Play.prototype), { T: trk, cars: [], SO: null }),
    bad = [];
  if (trk.free && !trk.gy) trk.gy = () => 0;
  for (const n of [1, 2, 3]) {
    const A = mk(),
      B = mk();
    A.flowOn(n, () => clock.t);
    B.flowOn(n, () => clock.t);
    const pos = [0.1, 0.1 + 60 / trk.L]; // второй на шестьдесят метров впереди
    let met = 0;
    const was = new Map();
    for (let t = 0; t < 180 && bad.length < 4; t += 0.1) {
      clock.t = t;
      A.flowStep(0.1, { s: (pos[0] * trk.L + 55 * t) % trk.L });
      if (Math.random() < 0.7 || t % 1 < 0.1) B.flowStep(0.1, { s: (pos[1] * trk.L + 52 * t) % trk.L }); // у второго меньше кадров
      else continue;
      const by = new Map(B.cars.map(c => [c.ni, c]));
      for (const c of A.cars) {
        const f = frame(trk, c.s, {}),
          w = c.d > 0 ? f.wl : f.wr;
        if (![c.x, c.y, c.z, c.yaw, c.v].every(Number.isFinite)) bad.push(`${n} ${t.toFixed(1)} не число ${c.ni}`);
        if (Math.abs(c.d) > w + 0.2) bad.push(`${n} ${t.toFixed(1)} вне дороги ${c.d.toFixed(1)} при ширине ${w.toFixed(1)} на ${Math.round(c.s)}`);
        const q = by.get(c.ni);
        if (q) {
          met++;
          if (Math.hypot(q.x - c.x, q.z - c.z) > 0.01 || q.k != c.k || q.col != c.col) bad.push(`${n} ${t.toFixed(1)} у двоих по-разному ${c.ni}: ${Math.hypot(q.x - c.x, q.z - c.z).toFixed(2)} м`);
        }
        const p = was.get(c.ni);
        if (p && t - p[2] < 0.35 && Math.hypot(c.x - p[0], c.z - p[1]) > (t - p[2]) * 45 + 1) bad.push(`${n} ${t.toFixed(1)} скачок ${c.ni} на ${Math.hypot(c.x - p[0], c.z - p[1]).toFixed(1)} м на ${Math.round(c.s)}`);
        was.set(c.ni, [c.x, c.z, t]);
        for (const o of A.cars) if (o.ni < c.ni && o.onc == c.onc && Math.abs(o.s - c.s) < 5 && Math.abs(o.d - c.d) < 1.6) bad.push(`${n} ${t.toFixed(1)} одна в другой ${o.ni} ${c.ni} на ${Math.round(c.s)}`);
      }
    }
    if (met < 200) bad.push(n + ': общих машин мало ' + met);
  }
  is(`карта ${m} ${m ? LANDN[m] : 'город'}`, [bad.length, bad.slice(0, 3)], [0, []]);
}
end();
