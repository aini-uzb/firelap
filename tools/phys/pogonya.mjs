// Погоня всухую: зависания, места в строю, коробки, шипы и заслоны, появление рядом. Работает и на трассах с развилками.
//   node --import ./tools/phys/reg.mjs tools/phys/pogonya.mjs карты уровни зёрна секунд [по второй дороге развилок 0|1|2 через раз]
import { load, MAPS } from './race.mjs';
import { forkAt, lane, split } from '../../game/forks.js';
const [mapS = '0', lvS = '0,1,2,3', seedS = '1,2,3', secS = '60', second = '2'] = process.argv.slice(2),
  nm = ['город', 'лес', 'побережье', 'каньон', 'марина', 'арка', 'озеро', 'перевал', 'серпантин', 'мотель', 'ташкент', 'фаны', 'порт', 'горизонт'];
for (const m of mapS.split(',').map(Number)) {
  const R = load(m, { up: 8 });
  for (const lv of lvS.split(',').map(Number)) {
    const A = [];
    for (const seed of seedS.split(',').map(Number)) {
      const riv = R.start({ seed, lvl: lv, arm: 1, tr: 1, mode: 'hunt' }), P = R.P, S = R.S, T = R.trk, L = T.L, PO = R.PO, HF = R.HALF,
        w = g => (g > L / 2 ? g - L : g < -L / 2 ? g + L : g),
        q = { hang: 0, h25: 0, near: 1e9, tp: 0, box: 0, F: 0, B: 0, S: 0, n: 0, trap: 0, trapM: 0, wr: 0, pv: 0, pn: 0, nan: 0, fk: 0, sp: 0, fb: 0, jump: 0, see: 0 };
      let pw = 0, tr_ = 0;
      const seenB = new Set(), seenZ = new Set(), pil = S.pilot;
      q.ttB = []; q.ttD = []; q.dh = 0; q.dn = 0; q.gh = 0;
      // водитель, который видит цепь и ловушку, полсекунды соображает и целит в проезд. Скорость не сбрасывает
      S.pilot = (P_, I, pace, off) => {
        const z = PO.belts.filter(b => !b.hit && b.t > 0.5 && b.g > 0 && b.g < P.speed * 3.4 + 20).sort((a, b) => a.g - b.g)[0];
        if (z) {
          const i = Math.floor((((P.s + 7 + P.speed * 0.42) % L) + L) % L / T.ds) % T.N, hw = z.hw - 1.5;
          let to;
          if (z.crew && PO.gate && Math.abs(w(PO.gate[0] - z.s)) < 2) to = PO.gate[1];
          else { const a = z.d0 - z.mid - 1.7, b = z.d1 - z.mid + 1.7, p = P.d - z.mid; to = a < -hw ? b : b > hw ? a : Math.abs(p - a) < Math.abs(p - b) ? a : b; }
          off = to - T.line[i];
        }
        return pil(P_, I, pace, off);
      };
      const st = new Map();
      P.fkP = +second == 2 ? seed % 2 : +second;
      S.endMode = () => {};
      for (let i = 0; i < +secS * 60; i++) {
        const b = riv.map(c => [c.dist, c.s, c.wr, c.x, c.z, c.ghost]);
        R.step(1 / 60);
        if (S.st != 'race') S.st = 'race';
        if (S.RUN) { S.RUN.lives = 3; S.RUN.left = 60; }
        if (P.wr) { if (!pw) q.wr++; pw = 1; } else { pw = 0; q.pv += P.speed; q.pn++; }
        const on2 = T.forks && forkAt(T, P.s) && lane(T, P.s, P.d);
        if (on2 && !P.wr) q.fk++;
        for (const z of PO.belts) if (!seenB.has(z)) { seenB.add(z); if (z.mid && on2) q.fb++; (z.crew ? q.ttB : q.ttD).push(w(z.s - P.s) / Math.max(P.speed, 8)); if (!z.crew) q.dn++; }
        for (const z of PO.belts) if (z.hit && !z.hh) { z.hh = 1; const in_ = P.d > z.d0 - 0.75 && P.d < z.d1 + 0.75; if (in_) z.crew ? q.gh++ : q.dh++; }
        for (const z of R.AR.mines || []) if (!seenZ.has(z)) { seenZ.add(z); if (z.c?.hunt) { const g = w((z.s ?? 0) - P.s); if (g > 0 && g < 400) q.ttD.push(g / Math.max(P.speed, 8)); } }
        riv.forEach((c, j) => {
          if (!Number.isFinite(c.x + c.v + c.d)) q.nan++;
          if (c.out) return;
          const d = Math.abs(c.dist - b[j][0]), r = w(c.s - P.s), hop = Math.hypot(c.x - b[j][3], c.z - b[j][4]);
          if (hop > 20) {
            q.tp++;
            const e = Math.hypot(c.x - P.x, c.z - P.z), a = Math.atan2(c.x - P.x, c.z - P.z) - P.yaw, front = Math.cos(a) > 0.55;
            if (r > -5) q.near = Math.min(q.near, r);
            if (front && e < 120) q.see++; // появился в кадре близко
          } else if (!c.wr && !b[j][2] && hop > 3.2) q.jump = Math.max(q.jump, hop);
          if (!c.wr && !P.wr && !(P.ghost > 0) && P.speed > 10 && R.t > 4) {
            let h = d * 60 < 3 ? (st.get(c) || 0) + 1 / 60 : 0;
            if (h > q.hang) q.hang = h;
            if (h > 2.5 && h - 1 / 60 <= 2.5) q.h25++;
            st.set(c, h);
            q.n++;
            if (T.forks && split(T, P, c) && c.oth_) q.sp++;
            if (c.role == 'F' && r > 4 && r < 45) q.F++;
            if (c.role == 'B' && r < -3 && r > -45) q.B++;
            if ((c.role == 'L' || c.role == 'R') && Math.abs(r) < 9) q.S++;
          } else st.set(c, 0);
        });
        if (!P.wr && R.t > 4) {
          if (PO.box > 0) q.box++;
          const c0 = lane(T, P.s, P.d), pd = P.d - c0, hw = c0 ? forkAt(T, P.s).w : HF;
          let lo = -hw + 1, hi = hw - 1;
          const fr = [];
          for (const c of riv) if (!c.wr && c.hunt && !(c.alt > 1.5) && !c.oth_) {
            const g = w(c.s - P.s), cd = c.d - lane(T, c.s, c.d), e = cd - pd;
            if (Math.abs(g) < 4.9) { if (e > 0) hi = Math.min(hi, cd - 2.1); else lo = Math.max(lo, cd + 2.1); } else if (g > 0 && g < 16) fr.push(cd);
          }
          lo = Math.min(lo, pd); hi = Math.max(hi, pd);
          let ok = 0;
          for (let x = lo; x <= hi + 1e-6; x += 0.1) if (fr.every(d => Math.abs(d - x) >= 2.1)) { ok = 1; break; }
          if (!ok) { q.trap++; tr_++; q.trapM = Math.max(q.trapM, tr_); } else tr_ = 0;
        }
      }
      S.pilot = pil;
      A.push({ ...q, trap: q.trap / 60, trapM: q.trapM / 60, boxs: q.box / 60, box: PO.boxes, F: (q.F / q.n) * riv.length, B: (q.B / q.n) * riv.length, S: (q.S / q.n) * (riv.length - 2), v: (q.pv / q.pn) * 3.6, sh: PO.shots, drop: PO.drops, hits: PO.hits, past: PO.past, fk: q.fk / 60, sp: q.sp / 60 });
    }
    const mi = k => { const a = A.flatMap(x => x[k]).sort((a, b) => a - b); return a.length ? a[0].toFixed(1) + '/' + a[a.length >> 1].toFixed(1) : '-'; };
    const md = k => { const a = A.map(x => x[k]).sort((a, b) => a - b); return a[a.length >> 1]; }, mx = k => Math.max(...A.map(x => x[k])), mn = k => Math.min(...A.map(x => x[k])), su = k => A.reduce((a, x) => a + x[k], 0);
    console.log(`${nm[m]} ур.${lv}: зависание до ${mx('hang').toFixed(1)} с (дольше 2,5 с: ${su('h25')}), переставлены ${md('tp')}, ближе всего спереди ${mn('near') > 1e8 ? '-' : mn('near').toFixed(0)} м, вышли в кадре ближе 120 м ${su('see')}, скачок ${mx('jump').toFixed(1)} м, впереди ${(md('F') * 100).toFixed(0)}% сзади ${(md('B') * 100).toFixed(0)}% сбоку ${(md('S') * 100).toFixed(0)}%, коробок ${md('box')} (${md('boxs').toFixed(1)} с), заперт ${md('trap').toFixed(1)} с подряд до ${mx('trapM').toFixed(1)}, аварий ${md('wr')}, ${md('v').toFixed(0)} км/ч, выстр ${md('sh')}, сброс ${md('drop')}, шипы ${su('hits')} мимо ${su('past')}${T_(m) ? `, я на второй дороге ${su('fk').toFixed(0)} с, врозь ${su('sp').toFixed(0)} с, цепей на второй ${su('fb')}` : ''}, NaN ${mx('nan')}; до цепи наряда ${mi('ttB')} с, до сброшенного под колёса ${mi('ttD')} с (меньше/половина); объезжающий водитель: цепь наряда ${su('gh')} раз, сброс ${su('dh')} из ${su('dn')}`);
  }
}
function T_(m) { return m > 3; }
