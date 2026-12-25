// Готовим заранее то, что иначе остановило бы картинку: голоса моторов считают отдельные потоки, пока идёт загрузка.
// Без этого первый запуск звука замирал на секунды, а смена машины на секунду
import { LIVE } from './car.js';
const ANCH = [1100, 1900, 2900, 4100, 5500, 7300], // опорные обороты те же, что в sound.js
  RIVALS = ['M', 'R', 'K', 'S']; // голоса соперников
export function voices(snd, first) {
  let sr;
  try {
    const c = new AudioContext();
    sr = c.sampleRate;
    c.close();
  } catch {
    return { need: Promise.resolve(), all: Promise.resolve() };
  }
  const need = [first, ...RIVALS],
    Q = [...new Set([...need, ...LIVE.filter(c => !c.ext).map(c => c.id)])].filter(k => !snd.eb[k]),
    done = {},
    P = {};
  for (const k of Q) P[k] = new Promise(q => (done[k] = q));
  const buf = d => {
    const b = new AudioBuffer({ length: d[0].length, numberOfChannels: 2, sampleRate: sr });
    b.copyToChannel(d[0], 0);
    b.copyToChannel(d[1], 1);
    return b;
  };
  const go = () => {
    let w;
    const next = () => {
      const k = Q.shift();
      if (!k) return w.terminate();
      w.k = k;
      w.postMessage([k, sr, ANCH]);
    };
    try {
      w = new Worker(new URL('./engwork.js', import.meta.url), { type: 'module' });
    } catch {
      return Q.splice(0).forEach(k => done[k]()); // потоков нет: sound.js посчитает сам
    }
    w.onmessage = ({ data: [k, on, off, E] }) => {
      snd.eb[k] ||= { on: on.map(buf), off: off.map(buf), E };
      done[k]();
      next();
    };
    w.onerror = () => {
      done[w.k]?.();
      Q.splice(0).forEach(k => done[k]());
    };
    next();
  };
  for (let i = Math.min(4, Q.length, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)); i--; ) go();
  return { need: Promise.all(need.map(k => P[k])), all: Promise.all(Object.values(P)) };
}
// голос новой машины: считается отдельным потоком, когда машину везут в гараж
const VQ = new Map();
export function voice(snd, k) {
  if (snd.eb[k] || !snd.ctx) return Promise.resolve();
  if (!VQ.has(k))
    VQ.set(
      k,
      new Promise(ok => {
        let w;
        const end = () => {
          w?.terminate();
          VQ.delete(k);
          ok();
        };
        try {
          w = new Worker(new URL('./engwork.js', import.meta.url), { type: 'module' });
        } catch {
          return end(); // потоков нет: sound.js посчитает сам
        }
        w.onerror = end;
        w.onmessage = ({ data: [, on, off, E] }) => {
          const buf = d => {
            const b = new AudioBuffer({ length: d[0].length, numberOfChannels: 2, sampleRate: snd.ctx.sampleRate });
            b.copyToChannel(d[0], 0);
            b.copyToChannel(d[1], 1);
            return b;
          };
          snd.eb[k] ||= { on: on.map(buf), off: off.map(buf), E };
          end();
        };
        w.postMessage([k, snd.ctx.sampleRate, ANCH]);
      }),
    );
  return VQ.get(k);
}
