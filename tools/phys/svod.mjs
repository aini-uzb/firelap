// Сетка на второй дороге развилки, под сводом и на открытом месте: каждые 45 м Рой, Таран и Очередь сзади по тебе. Рой 3 погашены, 3 дошли; Таран и Очередь не доходят
//   node --import ./tools/phys/reg.mjs tools/phys/svod.mjs 4,10,11,12
import { table } from './boj.mjs';
const G = new URL('../../game/', import.meta.url).href, fk = await import(G + 'forks.js');
for (const m of (process.argv[2] || '11').split(',').map(Number)) {
  const B = table(m), { T, P, AR, R } = B; let tot = {}, bad = [];
  for (const [fi, F] of (T.forks || []).entries()) {
    const len = F.L ?? F.len ?? (((F.s1 - F.s0) % B.L) + B.L) % B.L;
    for (let u = 90; u < len - 260; u += 45) for (const [nm, k] of [['Рой', 11], ['Таран', 1], ['Очередь', 0]]) {
      B.start({ lvl: 3 }); const foe = B.S.riv[0]; B.on2(P, F, u + 70, 0, 45); B.on2(foe, F, u, 0, 45); foe.armed = 1; B.far(B.S.riv.slice(1));
      B.clear(); B.log.length = 0; AR.err = () => 0;
      P.arm = [14]; AR.fire(P, 1); B.run(0.45);
      const w = AR.walls.at(-1), hp0 = w?.hp; foe.arm = [k]; foe.fcd = 0; AR.fire(foe, 0, P); const T0 = AR.evs.length; let g = 0;
      B.run(3, () => { foe.arm = []; });
      const h = B.log.filter(e => (e.e == 'удар') && e.c == 'я').length, dead = B.log.some(e => e.e == 'сбил'), st = AR.evs.filter(e => e.b === w).reduce((a, e) => a + e.k, 0), key = nm + ' сняли ' + st + ' дошло ' + h;
      tot[key] = (tot[key] || 0) + 1; if (nm == 'Рой' ? st != 3 || h != 3 : nm == 'Таран' ? st != 3 || h : st != 3 || h) bad.push(`развилка ${fi} u ${u} ${key} hp ${hp0} ${w?.w?.toFixed(1)}`);
    }
  }
  console.log('карта', m, JSON.stringify(tot)); console.log(bad.slice(0, 14).join('\n'));
}
