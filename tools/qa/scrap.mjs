// Машину сняли с игры: деньги за улучшения и детали к ней возвращаются один раз и до рубля, остальное не трогается.
// node --import ./tools/phys/reg.mjs tools/qa/scrap.mjs
import './dom.mjs';
import { is, end } from './netlab.mjs';
const { sellOff } = await import('../../game/shop.js'),
  { CARS } = await import('../../game/car.js'),
  { UPS, UPM, upCost } = await import('../../game/modes.js'),
  { PARTS, priceOf } = await import('../../game/parts.js');
const all = Array.from({ length: UPM }, (_, l) => upCost(l)).reduce((a, b) => a + b, 0),
  copy = o => JSON.parse(JSON.stringify(o));
is('снятые машины с ценой', CARS.filter(c => c.off && c.pr).map(c => c.id).sort(), ['cyber', 'defender', 'tesla']);
{
  const live = CARS.find(c => !c.off).id,
    part = PARTS.find(p => p.items.some(i => i.id && priceOf('defender', p.key, i.id))),
    it = part.items.find(i => i.id && priceOf('defender', part.key, i.id)).id,
    ups = { defender: { e: UPM, n: 2, g: 1 }, [live]: { e: 3 } },
    OPT = { own: { defender: { [part.key]: [it] }, [live]: { sp: [5] } }, sty: { defender: { col: 2 } } },
    need = all + 300 + 700 + 300 + priceOf('defender', part.key, it);
  is('вернулось всё до рубля', sellOff(OPT, ups, CARS), need);
  is('записей о снятой больше нет, живая не тронута', [ups, OPT.own], [{ [live]: { e: 3 } }, { [live]: { sp: [5] } }]);
  is('второй раз возвращать нечего', sellOff(OPT, ups, CARS), 0);
}
{
  const ups = Object.fromEntries(CARS.filter(c => !c.off).map(c => [c.id, Object.fromEntries(UPS.map(u => [u[0], 4]))])),
    was = copy(ups);
  is('без снятых машин ничего не происходит', [sellOff({ own: undefined }, ups, CARS), ups], [0, was]);
  is('пустое сохранение', sellOff({}, {}, CARS), 0);
}
end();
