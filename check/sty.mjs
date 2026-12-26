// стиль машины туда и обратно, как его получает друг: node --import ./tools/phys/reg.mjs check/sty.mjs
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); // окна здесь нет
globalThis.document ??= { fonts: { ready: { then() {} } }, addEventListener() {}, createElement: () => ({ style: {}, getContext: () => null }), documentElement: {}, querySelectorAll: () => [], getElementById: () => null };
globalThis.addEventListener ??= () => {};
for (const k of ['MutationObserver', 'ResizeObserver']) globalThis[k] ??= class { observe() {} };
const { packSty, unpackSty, DEF } = await import('../game/ui2.js');
const { PARTS } = await import('../game/parts.js');
let bad = 0;
const ok = (n, c, x = '') => { console.log((c ? 'ok   ' : 'ПЛОХО ') + n, c ? '' : x); if (!c) bad = 1; };
const full = { ...DEF, lk: 9, lc: 0x1450b8, ls: 1.35, lz: -0.4, ly: 0.07, la: -25, lm: 0, lw: 1, num: '79', col: 0x123456, ...Object.fromEntries(PARTS.map(p => [p.key, p.items.length - 1])) };
const send = s => JSON.parse(JSON.stringify(packSty(s))), a = send(full), b = { ...DEF, ...unpackSty(a) };
for (const k of ['lk', 'lc', 'ls', 'lz', 'ly', 'la', 'lm', 'lw', 'num', 'col', ...PARTS.map(p => p.key)]) ok('новый → новый ' + k, b[k] === full[k], `${full[k]} стало ${b[k]}`);
const old = a.slice(0, 28), c = { ...DEF, ...unpackSty(old) };
ok('старое сообщение (28 чисел): рисунок цел, регуляторы заводские', c.lk === 9 && c.lc === full.lc && c.ls === 1 && c.lz === 0 && c.ly === 0 && c.la === 0 && c.lm === 1 && c.lw === 0 && c.num === '79', JSON.stringify(c));
ok('длина сообщения', a.length === 34, a.length);
const e = { ...DEF, ...unpackSty(send({ ...DEF })) };
ok('машина без изменений', JSON.stringify(e) === JSON.stringify({ ...DEF }) || Object.keys(DEF).filter(k => e[k] !== DEF[k]).join(), Object.keys(DEF).filter(k => e[k] !== DEF[k]).map(k => `${k}: ${DEF[k]} стало ${e[k]}`).join('; '));
const j = [...a]; j[28] = 99; j[29] = -7; j[30] = 5; j[31] = 720; j[14] = 9999;
const f = unpackSty(j); ok('мусор от чужой программы обрезан', f.ls === 2 && f.lz === -0.8 && f.la === 45 && f.sp === PARTS.find(p => p.key == 'sp').items.length - 1 && f.ly === 0.2, JSON.stringify([f.ls, f.lz, f.ly, f.la, f.sp]));
j[30] = 'x'; ok('буквы вместо чисел: стиль отброшен целиком', unpackSty(j) === null);
console.log(bad ? 'ЕСТЬ ОШИБКИ' : 'ВСЁ ХОРОШО'); process.exit(bad);
