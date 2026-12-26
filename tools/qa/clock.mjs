// Часы на перемотке: час игры проходит за секунды. Подключать первым: дальше все setTimeout, setInterval и performance.now идут по этим часам
let t = 1000,
  n = 0;
const Q = new Map(),
  imm = globalThis.setImmediate,
  real = globalThis.setTimeout;
globalThis.setTimeout = (f, ms = 0, ...a) => (Q.set(++n, { at: t + Math.max(0, +ms || 0), f: () => f(...a) }), n);
globalThis.setInterval = (f, ms = 0, ...a) => (Q.set(++n, { at: t + Math.max(1, +ms || 0), f: () => f(...a), every: Math.max(1, +ms || 0) }), n);
globalThis.clearTimeout = globalThis.clearInterval = i => void Q.delete(i);
Object.defineProperty(performance, 'now', { value: () => t, configurable: true, writable: true });
Date.now = () => 1.8e12 + t;
let on = true;
(async () => {
  while (on) {
    // сначала всё, что ждёт обещаний, потом следующий по времени таймер
    await new Promise(q => imm(q));
    let k = 0,
      b = null;
    for (const [i, e] of Q) if (!b || e.at < b.at) (b = e), (k = i);
    if (!b) {
      await new Promise(q => real(q, 1));
      continue;
    }
    t = Math.max(t, b.at);
    if (b.every) b.at = t + b.every;
    else Q.delete(k);
    try {
      b.f();
    } catch (e) {
      console.log('ОШИБКА В ТАЙМЕРЕ', e.stack);
      process.exitCode = 1;
    }
  }
})();
export const stop = () => (on = false);
export const clear = () => Q.clear();
// свой счёт случайностей: по номеру захода всё повторяется точь-в-точь
export const seed = s => {
  let a = s >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};
