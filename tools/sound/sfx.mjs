// Все звуки игры, кроме моторов и покрытий (их считает сама игра). node sfx.mjs [имя…|начало*] пишет волны в папку OUT
import fs from 'fs';
import { SR, wav } from './dsp.mjs';
import { S as A } from './arms.mjs';
import { S as W } from './world.mjs';
import { S as U } from './ui.mjs';
export const S = { ...A, ...W, ...U };
const D = process.env.OUT || 'out',
  want = process.argv.slice(2),
  t0 = Date.now();
fs.mkdirSync(D, { recursive: true });
let n = 0,
  sec = 0;
for (const k in S) {
  if (want.length && !want.some(w => (w.endsWith('*') ? k.startsWith(w.slice(0, -1)) : k == w))) continue;
  const x = S[k]();
  wav(`${D}/${k}.wav`, x);
  n++;
  sec += (Array.isArray(x) ? x[0] : x).length / SR;
}
console.log(n + ' звуков, ' + sec.toFixed(1) + ' с, счёт ' + ((Date.now() - t0) / 1000).toFixed(1) + ' с');
