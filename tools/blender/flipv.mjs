// Для flip.py: сколько точек каждой грани видно с лица и с изнанки со всех сторон. node flipv.mjs вход выход; вход: число граней, шаг, число видов, матрицы видов 3×3, точки граней (9 чисел)
import fs from 'node:fs';
const q = fs.readFileSync(process.argv[2]), b = q.buffer.slice(q.byteOffset, q.byteOffset + q.length), n = new Int32Array(b, 0, 1)[0], e = new Float32Array(b, 4, 1)[0], nv = new Int32Array(b, 8, 1)[0], M = new Float32Array(b, 12, nv * 9), V = new Float32Array(b, 12 + nv * 36, n * 9), out = new Int32Array(n * 2);
for (let k = 0; k < nv; k++) {
  const m = M.subarray(k * 9, k * 9 + 9), U = new Float32Array(n * 9); let ax = 1e9, bx = -1e9, ay = 1e9, by = -1e9;
  for (let i = 0; i < n * 9; i += 3) { const x = V[i], y = V[i + 1], z = V[i + 2], u = (x * m[0] + y * m[1] + z * m[2]) / e, v = (x * m[3] + y * m[4] + z * m[5]) / e; U[i] = u; U[i + 1] = v; U[i + 2] = x * m[6] + y * m[7] + z * m[8]; ax = Math.min(ax, u); bx = Math.max(bx, u); ay = Math.min(ay, v); by = Math.max(by, v); }
  const W = Math.ceil(bx - ax) + 2, H = Math.ceil(by - ay) + 2, Z = new Float32Array(W * H).fill(-1e9), G = new Int32Array(W * H).fill(-1), S = new Int8Array(n);
  for (let t = 0; t < n; t++) {
    const o = t * 9, x0 = U[o] - ax, y0 = U[o + 1] - ay, z0 = U[o + 2], x1 = U[o + 3] - ax, y1 = U[o + 4] - ay, z1 = U[o + 5], x2 = U[o + 6] - ax, y2 = U[o + 7] - ay, z2 = U[o + 8], ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(ar) < 1e-6) continue;
    const p = x1 - x0, r = y1 - y0, h = (z1 - z0) / e, p2 = x2 - x0, r2 = y2 - y0, h2 = (z2 - z0) / e, L = Math.sqrt((p * p + r * r + h * h) * (p2 * p2 + r2 * r2 + h2 * h2)) + 1e-9; S[t] = Math.abs(ar) / L < .1 ? 0 : ar > 0 ? 1 : -1; // почти ребром: не считаем
    const xa = Math.ceil(Math.min(x0, x1, x2)), xb = Math.floor(Math.max(x0, x1, x2)), ya = Math.ceil(Math.min(y0, y1, y2)), yb = Math.floor(Math.max(y0, y1, y2)), c = 1 / ar;
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) * c, v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) * c; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const z = z0 * (1 - u - v) + z1 * u + z2 * v, i = y * W + x, d = z - Z[i]; if (d > 2e-4 || (d > -2e-4 && S[t] > 0 && S[G[i]] < 1)) (Z[i] = z), (G[i] = t); // совпавшие листы: видно тот, что лицом
    }
  }
  for (let i = 0; i < W * H; i++) { const g = G[i]; if (g >= 0 && S[g]) out[g * 2 + (S[g] < 0 ? 1 : 0)]++; }
}
fs.writeFileSync(process.argv[3], Buffer.from(out.buffer));
