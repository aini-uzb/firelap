// Чем соперник закрывается от выстрела игрока, если в кармане есть чем: по уровням, 6 раз каждый случай. Доля урона, который всё же дошёл
//   node --import ./tools/phys/reg.mjs tools/phys/zashita.mjs [карта] [уровни] [раз] [чем через запятую] [номера выстрелов]
import { table, N } from './boj.mjs';
const [m = '0', lvs = '0,1,2,3', n = '6', by = '', ks = '0,1,2,11,15,13,12'] = process.argv.slice(2), B = table(+m), { AR, P } = B;
B.fl = B.flat();
for (const lv of lvs.split(',').map(Number))
  for (const [nm, arm] of [['Сетка', [14]], ['Очередь', [0]], ['Таран', [1]], ['Очередь и Сетка', [0, 14]], ['Щит', [5]], ['Фантом', [9]], ['Волна', [6]]].filter(q => !by || by.split(',').includes(q[0]))) {
    const row = [];
    for (const k of ks.split(',').map(Number)) {
      let full = 0, got = 0, used = 0;
      for (const has of [0, 1])
        for (let i = 0; i < +n; i++) {
          const c = B.start({ seed: i + 1, lvl: lv })[0], D = k == 13 ? 40 : k == 12 ? 45 : 75;
          B.at(P, B.fl + i * 9, 1, 52); B.far(B.S.riv.slice(1)); B.at(c, B.fl + i * 9 + D, 0.5, 48); B.step();
          c.armed = 1; c.arm = has ? [...arm] : []; let was = 0;
          P.arm = [k]; P.sct = 0; P.mag = 0; AR.fire(P, 0, k < 3 || k == 11 ? c : undefined);
          B.run(3.2, () => { c.fcd = 9; if (has && !c.arm.includes(arm[0])) was = 1; }); // сам не нападает, только закрывается
          const d = B.log.filter(e => e.c == c.name && e.by == 'я' && e.d > 0).reduce((a, e) => a + e.d, 0);
          if (has) { got += d; used += was; } else full += d;
        }
      row.push(`${N[k]} ${full ? Math.round((got / full) * 100) : '-'}% (${used})`);
    }
    console.log(`ур.${lv} ${nm}: ${row.join(', ')}`);
  }
