// Проверка оград check/rim.js на сухом стенде: то же самое, что в игре, но без видеокарты и в несколько раз быстрее.
// node --import ./tools/phys/reg.mjs tools/phys/rim.mjs карта "road,cut,ramp,exit;шаг;от;до"
import fs from 'node:fs';
import { world } from './world.mjs';
const S = world(+(process.argv[2] || 0)), no = () => {};
S.SO.side = no;
globalThis.__g = { trk: S.trk, SO: S.SO, P: S.car(), OPT: {}, setCur: no, pickCar: no, start: no, advance: no };
globalThis.requestAnimationFrame = no;
globalThis.__args = process.argv[3] || 'road,cut,ramp,exit;2';
const r = await (0, eval)(fs.readFileSync(new URL('../../check/rim.js', import.meta.url), 'utf8'));
console.log(r.out.join('\n'));
