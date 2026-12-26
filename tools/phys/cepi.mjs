// Где лежат цепи, ловушки и заслоны: на полотне или на обочине, хватает ли проезда. Карты и уровни через запятую.
import { load } from './race.mjs';
import { forkAt, midAt } from '../../game/forks.js';
const [mapS = '4,5,6,7,8,10', lvS = '1,3', seedS = '1,2'] = process.argv.slice(2);
for (const m of mapS.split(',').map(Number)) {
  const R = load(m, { up: 8 });
  for (const lv of lvS.split(',').map(Number)) {
    let n = 0, off = 0, gaps = [], cars = 0, coff = 0, own = 0, min = 1e9; const ex = [], seen = new Set();
    for (const seed of seedS.split(',').map(Number)) {
      const riv = R.start({ seed, lvl: lv, arm: 1, tr: 1, mode: 'hunt' }), P = R.P, S = R.S, T = R.trk, PO = R.PO; P.fkP = seed % 2; S.endMode = () => {};
      for (let i = 0; i < 5400; i++) {
        R.step(1 / 60); if (S.RUN) { S.RUN.lives = 3; S.RUN.left = 60; }
        for (const b of PO.belts) if (!seen.has(b)) {
          seen.add(b); n++; const j = Math.floor(b.s / T.ds) % T.N, F = T.forks && forkAt(T, b.s), wl = b.mid ? b.hw : T.wl[j], wr = b.mid ? b.hw : T.wr[j], a = b.d0 - b.mid, c = b.d1 - b.mid;
          if (a < -wr - 0.05 || c > wl + 0.05) { off++; ex.push(`s${b.s | 0} ${a.toFixed(1)}..${c.toFixed(1)} полотно -${wr.toFixed(1)}..${wl.toFixed(1)} ${F ? F.nm : ''} ${b.crew ? 'наряд' : 'сброс'}`); }
          if (F && !b.mid) { const e = midAt(T, F, b.s); if (Math.abs(e) - F.w < Math.max(Math.abs(a), Math.abs(c)) && Math.sign(e) == Math.sign(Math.abs(a) > Math.abs(c) ? a : c)) own++; }
          if (b.crew && PO.gate) { const [gs, gd, gw] = PO.gate; const f = [gd - gw / 2, gd + gw / 2]; const room = Math.min(f[1], wl) - Math.max(f[0], -wr); min = Math.min(min, room); }
        }
        for (const q of R.PL.cars) if (q.pol && !seen.has(q)) { seen.add(q); cars++; const j = Math.floor(q.s / T.ds) % T.N; if (q.d > T.wl[j] || q.d < -T.wr[j]) coff++; }
      }
    }
    console.log(`карта ${m} ур.${lv}: цепей и ловушек ${n}, за краем полотна ${off}, поперёк другой дороги ${own}, проезд от ${min.toFixed(1)} м, машин заслона ${cars}, из них за краем ${coff}${ex.length ? ' | ' + ex.slice(0, 4).join('; ') : ''}`);
  }
}
