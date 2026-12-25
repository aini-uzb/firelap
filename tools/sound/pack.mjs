// Собирает звуки в игру: волны из OUT сжимает в Opus и кладёт в game/assets/sfx.json рядом с прежними записями. node pack.mjs
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { load, stats } from './look.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)),
  D = process.env.OUT || 'out',
  F = path.join(here, '../../game/assets/sfx.json'),
  P = JSON.parse(fs.readFileSync(F, 'utf8'))[0],
  t = path.join(D, '_t.ogg');
// прежние голоса способностей и окон заменены новыми
for (const k in P) if (k != '_len' && (/^(wa?\d+|ha?\d+|pk\d+|coin\d|spawn|kill|dead|boom0)$/.test(k) || (P[k].startsWith('T2dn') && !fs.existsSync(`${D}/${k}.wav`)))) delete P[k];
// имя glass1 теперь занято окном машины: старый звон стекла зовётся shv
for (const i of [0, 1]) if (P['glass' + i]) (P['shv' + i] = P['glass' + i]), delete P['glass' + i];
P._len = {};
let n = 0,
  b = 0;
const CF = path.join(D, '_done.json'),
  done = fs.existsSync(CF) ? JSON.parse(fs.readFileSync(CF, 'utf8')) : {}; // что уже сжато и с тех пор не менялось
for (const f of fs.readdirSync(D).filter(f => f.endsWith('.wav'))) {
  const k = f.slice(0, -4),
    w = path.join(D, f),
    mt = fs.statSync(w).mtimeMs,
    c = done[k];
  if (c?.mt === mt) {
    P[k] = c.q;
    if (c.len) P._len[k] = c.len;
    b += c.q.length * 0.75;
    n++;
    continue;
  }
  const x = load(w),
    s = stats(x),
    lp = /^(fl|l\d|l_|rain)/.test(k),
    m = /^fl(?!15)/.test(k) || s.cor > 0.985;
  if (lp) P._len[k] = +(x[0].length / 48000).toFixed(6);
  // петли с запасом по краям: конец и начало повторяются, поэтому сжатие не оставит щелчка (game/sound.js крутит середину)
  const a = lp ? ['-af', `aloop=loop=2:size=${x[0].length},atrim=start_sample=${x[0].length - 4800}:end_sample=${x[0].length * 2 + 4800},asetpts=N/SR/TB`] : [];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, ...a, '-ac', m ? '1' : '2', '-ar', '48000', '-c:a', 'libopus', '-b:a', m ? '56k' : k == 'rain' ? '80k' : '88k', '-vbr', 'on', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', t]);
  const q = fs.readFileSync(t);
  P[k] = q.toString('base64');
  done[k] = { mt, q: P[k], len: P._len[k] };
  b += q.length;
  n++;
}
fs.writeFileSync(CF, JSON.stringify(done));
if (fs.existsSync(t)) fs.unlinkSync(t);
fs.writeFileSync(F, JSON.stringify([P]));
console.log(`${n} новых звуков, ${(b / 1024).toFixed(0)} КБ; весь файл ${(fs.statSync(F).size / 1024).toFixed(0)} КБ, записей ${Object.keys(P).length}`);
