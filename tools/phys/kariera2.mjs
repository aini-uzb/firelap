// Ступени карьеры «Ворота» и «Погоня»: робот за рулём игрока, настоящие правила. В погоне цепи и ловушки объезжает, как живой игрок.
//   node --import ./tools/phys/reg.mjs tools/phys/kariera2.mjs карта прокачка темп зёрна
import { load } from './race.mjs';
import { CAREER, MODES } from '../../game/modes.js';
const [m = '10', up = '4', pace = '1.2', seedS = '1,2,3'] = process.argv.slice(2), R = load(+m, { up: +up, rules: 1 }), S = R.S;
CAREER.forEach((cur, no) => {
  const id = MODES[cur.mode].id;
  if ((cur.map || 0) != +m || !(process.env.ID ? id == process.env.ID : /gates|hunt/.test(id))) return;
  const res = [];
  for (const sd of seedS.split(',').map(Number)) {
    S.CUR = null; S.STAT = {}; S.fin = null; S.CUR = cur; R.OPT.boss = undefined;
    R.start({ seed: sd, arm: 1, tr: 1, mode: id, lvl: cur.lvl, laps: cur.laps || 1, pace: +pace, rv: 7 });
    const P = R.P, T = R.trk, L = T.L, H = R.HALF, PO = R.PO, wrp = g => (g > L / 2 ? g - L : g < -L / 2 ? g + L : g); let w = 0, w0 = 0, near = 0, n = 0, nf = 0, sw = 0; P.fkP = 1; const U0 = P.tough || 1; const why = [];
    const pil = S.pilot; S.pilot = (P_, I, pc, off) => {
      let o = off || 0;
      if (id == 'hunt' && PO.on) { // видит цепь за 3–4 секунды и целится в проезд; ловушку обходит по другой стороне
        const G = PO.gate, li = T.line[Math.floor((((P_.s + 7 + 0.42 * P_.speed) % L) + L) % L / T.ds) % T.N];
        if (G) { const g = wrp(G[0] - P_.s); if (g > -4 && g < 40 + P_.speed * 3) o = G[1] - li; }
        for (const b of PO.belts) { if (b.crew || b.hit) continue; const g = wrp(b.s - P_.s); if (g > 0 && g < 30 + P_.speed * 1.3) { const a = b.d0 - 1.6, c = b.d1 + 1.6, d = Math.abs(P_.d - a) < Math.abs(P_.d - c) ? a : c; o = (Math.abs(d) > H - 1.2 ? (d == a ? c : a) : d) - li; } }
      }
      if (process.env.Z && id == 'hunt' && !o) o = 3.2 * Math.sin(R.t * 2.2); // уворачивается: виляет, пока сзади стреляют
      return pil(P_, I, pc, o);
    };
    for (let i = 0; i < 60 * 600 && !S.fin; i++) {
      const k = q => Math.abs(T.lk[Math.floor((((P.s + q) % L) + L) % L / T.ds) % T.N]);
      globalThis.__nos = P.nos > 0.12 && P.speed > 20 && k(10) < 0.003 && k(60) < 0.004 && k(P.speed * 1.5) < 0.005 && (globalThis.__nos || P.nos > 0.45) ? 1 : 0;
      if (P.arm?.length && !P.wr && R.t > nf) { // стреляет по экипажу впереди, ловушку тому, кто сзади, щит и волну вблизи, ремонт при битом кузове
        const q = P.arm[0], tr = q == 4 || q == 10 || q == 14 || q == 8, at = (a, b) => S.riv.find(c => { const g = wrp(c.s - P.s); return !c.wr && !c.out && g > a && g < b; }), c = tr ? at(-60, -6) : at(6, 130);
        if (q == 3 ? P.dmg > 0.35 : q == 5 || q == 9 || q == 6 ? at(-40, 30) : c) { R.AR.fire(P, tr ? 1 : 0, tr || q == 3 ? undefined : c); nf = R.t + (q ? 1 : 0.35); }
        else if (P.arm.length > 1 && R.t > sw) { P.arm.push(P.arm.shift()); sw = R.t + 0.7; }
      }
      if (process.env.U) P.tough = U0 * +process.env.U; // живой игрок уклоняется от части ударов: доля, которая доходит
      R.step(1 / 60); n++; if (P.wr && !w0) { w++; why.push(R.t.toFixed(0)); } w0 = P.wr; if (S.riv.some(c => c.hunt && !c.wr && Math.hypot(c.x - P.x, c.z - P.z) < 25)) near++;
    }
    S.pilot = pil;
    res.push(id == 'gates' ? `${S.RUN.gate} ворот (${S.fin?.s ?? '-'}★, ${R.t.toFixed(0)} с, аварий ${w})` : `${S.fin?.t || '?'} (${S.fin?.s ?? '-'}★, аварий ${w}: ${why.join(',')} с, рядом ${(100 * near / n) | 0} %)`);
  }
  console.log(`карта ${m} №${no} «${cur.n}» ${id} ур.${cur.lvl} прокачка ${up} темп ${pace}: ${res.join('; ')}`);
});
