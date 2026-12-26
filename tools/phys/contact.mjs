// Встречи снарядов без окна: node --import ./tools/phys/reg.mjs tools/phys/contact.mjs [уклоны, warn, all16, perks, room, roomwarn или answers] [1 только плохие]. Случаи в check/contact_lib.js, те же гоняет check/contact.js в игре
const G = new URL('../../game/', import.meta.url).href;
globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }) };
globalThis.window = globalThis;
const sim = await import(G + 'sim.js'), { Arms } = await import(G + 'arms.js'), L = await import(new URL('../../check/contact_lib.js', import.meta.url).href), T = await import('three');
const fx = { mat: () => new T.MeshBasicMaterial(), scene: new T.Scene() }, a = process.argv[2] || '0,0.08,-0.08';
if (a == 'warn')
  for (const fps of [30, 60, 144]) {
    const { ok, lines } = L.warnSum(L.episodes({ sim, Arms, fx }, fps));
    console.log(`${ok ? 'верно' : 'ПЛОХО'}: ${fps} кадров\n  ` + lines.join('\n  '));
  }
// таблица личных умений: машина, тип, фазирование, величина, что с ракетой, ядром и разрядом сзади, свой урон открыто / в сетку / в щит, сетевое событие
else if (a == 'perks') {
  const PK = await import(G + 'perk.js'), N = Object.fromEntries((await import(G + 'car.js')).CARS.filter(c => !c.off).map(c => [c.id, c.name]));
  const R = L.perks({ sim, Arms, fx, ...PK }).filter(r => N[r.id]);
  console.log(['ID', 'машина', 'умение', 'тип', 'фазирование', 'величина', 'ракета сзади', 'ядро сзади', 'разряд сзади', 'свой урон', 'в чужую сетку', 'в щит', 'сетевое событие'].join('\t'));
  for (const { id, ...r } of R) console.log([id, N[id], ...Object.values(r)].join('\t'));
}
// шестнадцать способностей вперёд и назад: урон цели без защиты, за сеткой, под волной, в щите, в фантоме
else if (a == 'all16') {
  const N = (await import(G + 'arms.js')).ARMS.map(x => x.n), E_ = { sim, Arms, fx }, J = JSON.stringify, A = L.table(E_, 60, 0);
  console.log('частота и порядок списков не важны: ' + (J(A) == J(L.table(E_, 30, 0)) && J(A) == J(L.table(E_, 144, 1)) ? 'верно' : 'ПЛОХО'));
  console.log(['умение', 'куда', ...L.GUARD].join('\t'));
  for (const r of A) console.log([N[r.k], r.back ? 'назад' : 'вперёд', ...r.cell.map(c => `${c.heal ? 'лечит ' + c.heal : c.dmg}${c.stop ? `, снято ${c.stop}` : ''}${c.block ? `, щит принял ${c.block}` : ''}`)].join('\t'));
}
// комната из двух миров с задержкой вестей
else if (a == 'room') {
  const R = L.room({ sim, Arms, fx }), by = Object.groupBy(R, r => r.name);
  for (const [n, L_] of Object.entries(by)) console.log(`${L_.every(r => r.same && r.good) ? 'верно' : 'ПЛОХО'} ${n}: одинаково у обоих ${L_.filter(r => r.same).length} из ${L_.length}, итог верный ${L_.filter(r => r.good).length} из ${L_.length}`);
  for (const r of R) if (!r.same || !r.good) console.log(' ', r.name, r.lag, r.fps.join('/'), JSON.stringify(r.r));
}
// датчик против выстрелов друга: задержка, хозяин виляет, удар решает стрелок
else if (a == 'roomwarn') {
  const R = L.room({ sim, Arms, fx }, 1), by = Object.groupBy(R, r => r.name), n = (Q, k) => Q.reduce((a, r) => a + r[k], 0);
  for (const [k, Q] of Object.entries(by)) console.log(`${k}: выстрелов ${n(Q, 'shots')}, дошло ${n(Q, 'hits')}, без предупреждения ${n(Q, 'late')}, тревог ${n(Q, 'al')}, залпов с тревогой и без единого удара ${n(Q, 'none')}, обычно за ${Q.map(r => r.lead).sort((a, b) => a - b)[Q.length >> 1].toFixed(2)} с`);
  if (process.argv[3]) for (const r of R) if (r.late || r.none) console.log(JSON.stringify(r));
}
// AR.canStop: сказал «погашу», значит погасил
else if (a == 'answers') {
  const R = L.answers({ sim, Arms, fx }), by = Object.groupBy(R.filter(r => r.said), r => r.by);
  for (const [n, q] of Object.entries(by)) console.log(`${n}: обещал погасить ${q.filter(r => !r.left).length}, не сдержал ${q.filter(r => !r.left && r.hit).length}, обещал ослабить ${q.filter(r => r.left).length}`);
}
// ровная дорога, подъём и спуск 8 %, как самые крутые на картах
else
  for (const m of a.split(',')) {
    const R = L.cases({ sim, Arms, fx }, +m);
    for (const r of R) if (!process.argv[3] || !r.ok) console.log(r.ok ? 'верно ' : 'ПЛОХО ', r.id, r.name, `| ${r.good}/${r.n}${r.same ? '' : ' РАЗНОЕ'} | ${r.sig}`);
    console.log(`уклон ${m}: верно ${R.filter(r => r.ok).length} из ${R.length}`);
  }
