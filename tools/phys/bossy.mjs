// Проходимы ли дуэли с боссами: робот за рулём игрока едет ступень карьеры, босс настоящий, со своим оружием и поблажками.
//   node --import ./tools/phys/reg.mjs tools/phys/bossy.mjs имя[,имя] прокачка[,прокачка] зёрна темп
import { load } from './race.mjs';
import { CAREER } from '../../game/modes.js';
const [nmS = 'Tiger,Eagle,Rhino,Cobra', upS = '4', seedS = '1,2,3', paceS = '0.98', shoot = '0'] = process.argv.slice(2), md = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const LATE = { Eagle: { map: 11, lvl: 3, laps: 1, tod: 1, boss: 'Eagle', bk: 3 }, Rhino: { map: 12, lvl: 3, laps: 2, tod: 2, boss: 'Rhino', bk: 1 }, Cobra: { map: 13, lvl: 3, laps: 2, tod: 1, boss: 'Cobra', bk: 4 } }; // главы ещё закрыты: условия из modes.js
for (const nm of nmS.split(',')) {
  const cur = CAREER.find(s => s.boss == nm) || LATE[nm]; if (!cur) { console.log(nm, 'нет такой ступени'); continue; }
  for (const up of upS.split(',').map(Number)) {
    const R = load(cur.map || 0, { up, rules: 1 }), S = R.S, mg = [], wr = [], tm = [], md_ = [], bw = [], ss = [], lead = [];
    for (const sd of seedS.split(',').map(Number)) {
      S.CUR = null; S.STAT = {}; S.fin = null; S.PF = { start() {}, on: 0 }; S.CUR = cur;
      R.OPT.boss = cur.boss; R.OPT.up = up;
      R.start({ seed: sd, arm: 1, tr: cur.tr ?? 1, mode: 'duel', lvl: cur.lvl, laps: cur.laps, pace: +paceS });
      const P = R.P, T = R.trk, c = S.riv[0]; let nf = 0, sw = 0, sh = 0, w = 0, w0 = 0, b = 0, b0 = 0, ld = 0, n = 0; P.fkP = 1;
      for (let i = 0; i < 60 * 900 && !(P.fin && c.fin); i++) {
        const k = q => Math.abs(T.lk[Math.floor((((P.s + q) % T.L) + T.L) % T.L / T.ds) % T.N]);
        globalThis.__nos = P.nos > 0.12 && P.speed > 20 && k(10) < 0.003 && k(60) < 0.004 && k(P.speed * 1.5) < 0.005 && (globalThis.__nos || P.nos > 0.45) && (T.L * cur.laps - P.dist < 900 || P.dist < T.L * cur.laps - 5000 || P.nos > 0.9) ? 1 : 0; // к финишу бак бережёт, как живой игрок
        // стреляет, как живой игрок: по видимому боссу впереди, ловушку только когда он сзади, ремонт при битом кузове
        if (+shoot && P.arm?.length && !P.wr && R.t > nf) {
          let g = c.dist - P.dist; const q = P.arm[0], tr = q == 4 || q == 10 || q == 14 || q == 8, far = [90, 170, 130][q] ?? 150;
          if (q == 3 ? P.dmg > 0.35 : q == 5 || q == 9 || q == 6 ? g < 40 && g > -60 : tr ? g < -8 && g > -70 : g > 8 && g < far && !c.wr) { if (R.AR.fire(P, tr ? 1 : 0, tr || q == 3 ? undefined : c)) sh++; nf = R.t + (q ? 1.2 : 0.35); }
          else if (P.arm.length > 1 && R.t > sw) { P.arm.push(P.arm.shift()); sw = R.t + 1; }
        }
        R.step(1 / 60); n++; if (P.dist > c.dist) ld++;
        if (process.env.V && i % (60 * +process.env.V) == 0) console.log(`   t${R.t.toFixed(0)} я ${P.dist | 0} м ${(P.speed * 3.6) | 0} км/ч, босс впереди ${(c.dist - P.dist) | 0} м ${(c.v * 3.6) | 0} км/ч, темп ${((c.pace_ || 0) * 3.6) | 0}, держит ${c.hold_ || 0}, ${P.wr ? 'разбит' : ''}`);
        if (P.wr && !w0) w++; w0 = P.wr; if (c.wr && !b0) b++; b0 = c.wr;
        if (S.st != 'race' && S.st != 'finish') break;
        if (P.fin && !c.fin && R.t - P.fin > 60) break; if (c.fin && !P.fin && R.t - c.fin > 39) break;
      }
      const L = T.L * cur.laps, pf = P.fin ?? R.t + (L - P.dist) / 55, cf = c.fin ?? R.t + (L - c.dist) / 60;
      mg.push(cf - pf); wr.push(w); bw.push(b); ss.push(sh); tm.push(pf); lead.push(ld / n);
    }
    console.log(`${nm} (карта ${cur.map || 0}, ур.${cur.lvl}, кругов ${cur.laps}) прокачка ${up}: мой отрыв ${mg.map(x => (x > 0 ? '+' : '') + x.toFixed(1)).join(' ')} с, медиана ${md(mg).toFixed(1)}; моё время ${md(tm).toFixed(0)} с, аварий у меня ${md(wr)}, у босса ${md(bw)}, выстрелов ${md(ss)}, веду ${(md(lead) * 100).toFixed(0)} % времени`);
  }
}
