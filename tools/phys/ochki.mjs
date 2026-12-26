// «Трюки» без окна: сколько очков набирает робот за две минуты. Считают настоящие trick(), onLand() и modeStep() из main.js.
//   node --import ./tools/phys/reg.mjs tools/phys/ochki.mjs карта прокачка темп зёрна доля
// доля: какую часть трамплинов робот берёт (1 все, 0,6 как обычный игрок). KAR=1 печатает трамплины карты
import fs from 'node:fs';
import { load } from './race.mjs';
import { CAREER, MODES, ruleOf } from '../../game/modes.js';
const [m = '0', up = '4', pace = '1.0', seedS = '1,2,3', share = '0.6'] = process.argv.slice(2), main = fs.readFileSync(new URL('../../game/main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const cut = h => { const a = main.indexOf('\nfunction ' + h + '('), b = main.indexOf('\n}', a); if (a < 0) throw Error(h); return main.slice(a + 1, b + 2); };
const R = load(+m, { up: +up, rules: 1 }), S = R.S, T = R.trk, L = T.L, md = a => [...a].sort((x, y) => x - y)[a.length >> 1], wrp = g => (((g % L) + 1.5 * L) % L) - L / 2;
if (process.env.KAR) console.log('карта ' + m + ': ' + T.ramps.map(r => Math.round(r.s) + 'прыжок,бочка,сальто'.split(',')[r.t][0]).join(' '));
const no = CAREER.findIndex(c => (c.map || 0) == +m && c.mode == 3), cur = no < 0 ? { map: +m, mode: 3, lvl: 2, tod: 1, n: 'вне карьеры', t: '' } : CAREER[no], rule = ruleOf(cur);
for (const f of ['trick', 'onLand']) S[f] = new Function('S', 'with(S){' + cut(f) + '\nreturn ' + f + '}')(new Proxy(S, { has: (o, k) => typeof k == 'string' && !['Math', f].includes(k), get: (o, k) => (k === Symbol.unscopables ? undefined : k in o ? o[k] : () => 0) }));
// монеты берутся по правилу игры (Play.pick): в прыжке притягиваются с восьми метров, с дороги только низкие
const pk = R.PL.pk, coin = pk.filter(e => e.t == 2), rest = pk.filter(e => e.t != 2);
R.PL.pk = rest;
let got = 0;
const coins_ = dt => {
  const P = R.P, py = (T.free ? T.gy(P.x, P.z) : 0) + (P.alt || 0) + 0.7;
  for (const e of coin) {
    if (e.off > 0) { e.off -= dt; continue; }
    if (P.wr) continue;
    const dx = P.x - e.x, dz = P.z - e.z, h = Math.hypot(dx, dz);
    if (h > 9 || !(T.free ? Math.hypot(h, py - e.Y) < (P.air > 0.08 ? 8 : 3.4) : h < 2.6 && Math.abs(e.y - 0.85 - (P.alt || 0)) < 1.9)) continue;
    e.off = 25; got++; S.RUN.score += 60;
  }
};
const out = [];
for (const sd of seedS.split(',').map(Number)) {
  S.CUR = { ...cur, train: 1 }; S.STAT = {}; S.fin = null; // учебный признак: заезд не кончается на трёх звёздах, видно весь счёт за две минуты
  R.start({ seed: sd, tr: 1, mode: 'stunt', lvl: cur.lvl, laps: 1, pace: +pace, rv: 7 });
  const P = R.P, log = [], tr0 = S.trick; got = 0; for (const e of coin) e.off = 0; let w = 0, w0 = 0, drift = 0, rnd = sd * 9301 + 49297; const seen = new Map();
  const take = r => { if (!seen.has(r) || R.t - seen.get(r)[0] > 40) { rnd = (rnd * 9301 + 49297) % 233280; seen.set(r, [R.t, rnd / 233280 < +share]); } return seen.get(r)[1]; };
  S.trick = (n, p) => { log.push([R.t, n, p * S.RUN.mult]); if (/Занос/.test(n)) drift += p * S.RUN.mult; tr0(n, p); };
  const pil = S.pilot; S.pilot = (P_, I, pc, off) => {
    let o = off || 0; const li = T.line[Math.floor((((P_.s + 7 + 0.42 * P_.speed) % L) + L) % L / T.ds) % T.N];
    let b = null, bg = 1e9; for (const r of T.ramps) { const g = wrp(r.s - P_.s); if (g > -r.L && g < 25 + P_.speed * 2.2 && g < bg && take(r)) { b = r; bg = g; } }
    if (b) o = b.d - li;
    return pil(P_, I, pc, o);
  };
  for (let i = 0; i < 60 * 125 && !S.fin; i++) {
    const k = q => Math.abs(T.lk[Math.floor((((P.s + q) % L) + L) % L / T.ds) % T.N]);
    globalThis.__nos = P.nos > 0.12 && P.speed > 20 && k(10) < 0.003 && k(60) < 0.004 && k(P.speed * 1.5) < 0.005 && (globalThis.__nos || P.nos > 0.45) ? 1 : 0;
    R.step(1 / 60);
    if (!S.fin) coins_(1 / 60);
    if (P.wr && !w0) w++; w0 = P.wr;
  }
  S.pilot = pil; S.trick = tr0;
  const n = q => log.filter(l => q.test(l[1])).length, U = S.RUN;
  out.push(Math.round(U.score));
  console.log(`  зерно ${sd}: ${Math.round(U.score)} очков; прыжков ${n(/прыжок|Прыжок/)}, бочек ${n(/очка/)}, сальто ${n(/Сальто/)}, заносов ${n(/Занос/)} (${Math.round(drift)} очков), монет ${got}, аварий ${w}, путь ${Math.round(P.dist)} м` + (process.env.LOG ? '\n    ' + log.map(l => l[0].toFixed(0) + 'с ' + l[1] + ' ' + Math.round(l[2])).join('; ') : ''));
}
console.log(`карта ${m} №${no} «${cur.n}», берёт ${share} трамплинов, темп ${pace}, прокачка ${up}: середина ${md(out)} очков, звёзды от ${rule.need.join(', ')}: ${out.map(x => rule.need.filter(v => x >= v).length + '★').join(' ')}; трамплинов на карте ${T.ramps.length}, из них бочек ${T.ramps.filter(r => r.t == 1).length}, сальто ${T.ramps.filter(r => r.t == 2).length}`);
