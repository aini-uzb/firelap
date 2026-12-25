// Отдельный поток: считает голос мотора теми же формулами, что и sound.js, и отдаёт готовые волны
import { Sound } from './sound.js';
self.onmessage = ({ data: [k, sr, anch] }) => {
  const box = () => ({ d: [], copyToChannel(a, i) { this.d[i] = a; } }),
    o = Sound.prototype.bufs.call({ eb: {}, ctx: { sampleRate: sr, createBuffer: box }, anch }, k),
    on = o.on.map(b => b.d),
    off = o.off.map(b => b.d);
  self.postMessage([k, on, off, o.E], [...on, ...off].flat().map(a => a.buffer));
};
