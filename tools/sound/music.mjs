// Собрать музыку: node music.mjs [город лес меню мастерская итоги] [куски]. Волны ложатся в OUT, потом node musicpack.mjs
import fs from 'fs';
import { wav, lufs, add, copy, peak } from './synth.mjs';
import { city } from './city.mjs';
const T = { city: [city, 'ABCD'] };
for (const [k, f] of [['wild', './wild.mjs'], ['menu', './calm.mjs'], ['shop', './calm.mjs'], ['end', './calm.mjs']])
  if (fs.existsSync(new URL(f, import.meta.url))) {
    const m = await import(f);
    if (m[k]) T[k] = [m[k], m[k].secs];
  }
const D = process.env.OUT || 'out',
  [w, s] = process.argv.slice(2);
fs.mkdirSync(D, { recursive: true });
for (const k in T) {
  if (w && !w.split(',').includes(k)) continue;
  for (const q of T[k][1]) {
    if (s && !s.includes(q)) continue;
    const t = Date.now(),
      r = T[k][0](q);
    let all = null;
    for (const l in r) {
      wav(`${D}/${k}_${q}${l}.wav`, r[l]);
      all = all ? add(all, r[l]) : copy(r[l]);
    }
    console.log(k, q, Object.keys(r).map(l => `${l} ${lufs(r[l]).toFixed(1)} LUFS пик ${peak(r[l]).toFixed(2)}`).join(', '), `вместе ${lufs(all).toFixed(1)} пик ${peak(all).toFixed(2)}`, ((Date.now() - t) / 1000).toFixed(1) + ' с');
  }
}
