// То же, что raster.mjs, но один процесс на весь запуск: задания строками «вход выход ширина высота», ответ «ok». Запуск программ на занятом компьютере стоит секунды, а карт глубины нужны десятки (lampkit.py)
import fs from 'node:fs';
import rl from 'node:readline';
function go(a, b, W0, H0) {
const W = +W0, H = +H0, q = fs.readFileSync(a), n = q.readUInt32LE(0), V = new Float32Array(q.buffer.slice(q.byteOffset + 4, q.byteOffset + 4 + n * 36)), P = new Int32Array(q.buffer.slice(q.byteOffset + 4 + n * 36, q.byteOffset + 4 + n * 40)), F = new Int32Array(q.buffer.slice(q.byteOffset + 4 + n * 40, q.byteOffset + 4 + n * 44));
const Z = new Float32Array(W * H).fill(-9), A = new Int32Array(W * H).fill(-1), G = new Int32Array(W * H).fill(-1);
for (let t = 0; t < n; t++) {
  const o = t * 9, x0 = V[o], y0 = V[o + 1], z0 = V[o + 2], x1 = V[o + 3], y1 = V[o + 4], z1 = V[o + 5], x2 = V[o + 6], y2 = V[o + 7], z2 = V[o + 8];
  const ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(ar) < 1e-9) continue;
  const xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2))), xb = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2))), ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2))), yb = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2))), k = 1 / ar;
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) * k, v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) * k; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    const z = z0 * (1 - u - v) + z1 * u + z2 * v, i = y * W + x; if (z > Z[i]) (Z[i] = z), (A[i] = P[t]), (G[i] = F[t]);
  }
}
fs.writeFileSync(b, Buffer.concat([Z, A, G].map(v => Buffer.from(v.buffer))));
}
for await (const l of rl.createInterface({ input: process.stdin })) { go(...l.split('|')); process.stdout.write('ok\n'); }
