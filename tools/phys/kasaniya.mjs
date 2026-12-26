// Кто кого задевает: касания соперников с игроком, по виновнику (кто сзади и кто сдвинулся вбок) и по силе.
//   node --import ./tools/phys/reg.mjs tools/phys/kasaniya.mjs карты уровни секунд зёрна темп
import { load, race, MN } from './race.mjs';
const A = process.argv.slice(2), ls = (s, d) => (s ? s.split(',').map(Number) : d), maps = ls(A[0], [0]), lvs = ls(A[1], [0, 1, 2, 3]), sec = +(A[2] || 60), seeds = ls(A[3], [1, 2]), pace = +(A[4] || 1.05);
for (const map of maps) {
  const R = load(map, { up: 8 });
  for (const lv of lvs) {
    const W = { zad: 0, bok: 0, sam: 0, sil: 0, start: 0, wr: 0, km: 0, kick: [] }, V = [];
    for (const seed of seeds) {
      const last = new Map(), S = R.S;
      let hooked = 0;
      race(R, { sec, arm: 0, tr: 1, lvl: lv, seed, pace, tick: R => {
        const P = R.P;
        if (!hooked) {
          hooked = 1;
          const cc = S.collide, base = S.collide;
          S.collide = (p, r, ev) => { const n = ev.length, a = cc(p, r, ev); for (const e of ev.slice(n)) if (!e.rr && e.c) { const c = e.c, t = last.get(c) ?? -9; last.set(c, R.t); if (R.t - t < 0.6) continue;
            const dx = c.x - P.x, dz = c.z - P.z, f = dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw), l = dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw), k = e.imp ?? e.v ?? e.p ?? 0;
            if (R.t < 6) W.start++; else if (f < -2.6 && c.v > P.speed) W.zad++; else if (f > 2.6 && P.speed > c.v) W.sam++; else W.bok++;
            if (k > 4) W.sil++; V.push(`t${R.t.toFixed(1)} с${c.vi} f${f.toFixed(1)} l${l.toFixed(1)} v${c.v.toFixed(0)}/${P.speed.toFixed(0)} ${JSON.stringify(k).slice(0, 5)}`); } return a; };
          R._un = () => (S.collide = base);
        }
        W.km += P.speed / 60000; if (P.wr && !P._w) W.wr++; P._w = !!P.wr;
      } });
    }
    console.log(`${MN[map]} ур.${lv}, темп ${pace}: на старте ${W.start}, въехали мне в зад ${W.zad}, борт о борт ${W.bok}, я в них ${W.sam}, сильных ${W.sil}, моих аварий ${W.wr}, путь ${W.km.toFixed(1)} км`);
    if (process.env.V) console.log('  ' + V.slice(0, 30).join('; '));
  }
}
