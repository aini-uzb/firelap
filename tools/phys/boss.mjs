// Характеры боссов в числах: один и тот же заезд на уровне легенды, меняется только характер. Нужен Node.js.
// node --import ./tools/phys/reg.mjs tools/phys/boss.mjs [карта] [секунд]
import { load } from './race.mjs';
const m = +(process.argv[2] ?? 0), sec = +(process.argv[3] ?? 100), R = load(m, { up: 8 }), { P, trk: T, S, AR } = R, r2 = x => +x.toFixed(2);
for (const nm of (process.argv[4] || ',Fang,Scar,Wolf,Moose,Shark,Viper,Tiger,Eagle,Rhino,Cobra').split(',')) {
  const Z = { sh: 0, km: 0, dv: 0, ram: 0, gate: 0, lat: 0, sw: 0, nos: 0, nl: 0, def: 0, th: 0, trap: 0, tr: 0, vin: 0, vn: 0, t: 0, n2: 0, tow: 0, guard: 0 };
  for (const seed of [1, 2, 3, 4, 5]) {
    S.OPT = R.OPT; R.OPT.boss = nm || undefined; const riv = R.start({ seed, lvl: 3, arm: 1, tr: 1, mode: 'race' }), c = riv[riv.length - 1];
    for (const q of riv) { q.held = q.band = q.leg = 0; if (q !== c) q.soul = null; } if (!nm) c.soul = null; else c.soul = S.soulOf(nm);
    c.cutP = 1; let k0 = '', ram0 = 0, n0 = 0, d0 = c.d; const h0 = AR.hk.block, s0 = AR.hk.shot, th = new Set();
    AR.hk.block = function (q, ...a) { if (q === c) Z.def++; return h0.call(this, q, ...a); };
    AR.hk.shot = function (q, k, ...a) { if (q === c) { if (k < 3 || k == 11 || k == 13 || k == 15) Z.sh++; if (k == 4 || k == 10 || k == 14) { Z.trap++; if (T.dia?.some(D => Math.abs(D.s0 - c.s) < 40)) Z.tr++; } if (c.hot_ > 1.2 && k < 2) Z.def++; if (k == 5 || k == 9 || k == 6) Z.def++; } return s0.call(this, q, k, ...a); };
    for (let i = 0; i < sec * 60; i++) { R.step(1 / 60); S.st = 'race'; if (c.wr) { c.dmg = 0; continue; } const k = c.tac?.kind || ''; for (const p of AR.shots) if (p.tg === c && p.c !== c && !th.has(p)) { th.add(p); Z.th++; }
      Z.t += 1 / 60; Z.km += c.v / 6e4; Z.lat += Math.abs(c.d - d0) < 3 ? Math.abs(c.d - d0) : 0; d0 = c.d; if (k !== k0) { Z.sw++; if (k == 'dive') Z.dv++; if (k == 'gate') Z.gate++; if (k == 'guard') Z.guard++; } k0 = k; if (k == 'tow') Z.tow += 1 / 60; if (c.ram > 0 && !(ram0 > 0)) Z.ram++; ram0 = c.ram; if (c.nosOn && !n0) { Z.nos++; Z.nl += c.clr || 0; } n0 = c.nosOn; const A = T.ai, q = Math.floor(c.s / T.ds) % T.N; if (A && A.V[3][q] < 60) { Z.vin += c.v / A.V[3][q]; Z.vn++; } }
    AR.hk.block = h0; AR.hk.shot = s0;
  }
  const u = Z.t / 60;
  console.log((nm || 'без характера').padEnd(14), `${(Z.km / Z.t * 3600).toFixed(0)} км/ч; в минуту: нырков ${r2(Z.dv / u)}, таранов ${r2(Z.ram / u)}, закрыл въезд ${r2(Z.gate / u)}, закрыл место ${r2(Z.guard / u)}, решений ${r2(Z.sw / u)}, нитро ${r2(Z.nos / u)} (впереди чисто ${r2(Z.nl / Math.max(1, Z.nos))} с), в мешке ${r2(Z.tow / Z.t * 100)}%; вбок ${r2(Z.lat / Z.km)} м/км; угроз ${Z.th}, ответов ${Z.def}; выстрелов ${r2(Z.sh / u)} в минуту; ловушек ${Z.trap}, у въезда ${Z.tr}; в повороте от предела ${r2(Z.vin / Math.max(1, Z.vn) * 100)}%`);
}
