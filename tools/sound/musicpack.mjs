// Музыка в игру: волны из OUT в game/assets/music. node musicpack.mjs [кбит/с]
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
const D = process.env.OUT || 'out',
  O = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../game/assets/music'),
  R = process.argv[2] || 104;
fs.mkdirSync(O, { recursive: true });
let b = 0,
  n = 0;
for (const f of fs.readdirSync(D).filter(f => f.endsWith('.wav'))) {
  const o = path.join(O, f.replace('.wav', '.ogg')),
    w = path.join(D, f);
  if (!fs.existsSync(o) || fs.statSync(o).mtimeMs < fs.statSync(w).mtimeMs || process.argv[3])
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-ar', '48000', '-c:a', 'libopus', '-b:a', R + 'k', '-vbr', 'on', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', o]);
  b += fs.statSync(o).size;
  n++;
}
console.log(`${n} кусков, ${(b / 1048576).toFixed(2)} МБ`);
