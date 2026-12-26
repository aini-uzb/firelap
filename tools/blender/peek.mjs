// Снимок готовой машины без видеокарты: читает game/assets/cars/<код>.glb и рисует её процессором.
// node tools/blender/peek.mjs код out.raw ширина высота "виды через |" [kit=sp5,sl2] [col=c81018] [hide=w,sp] [lod=0] [pod=1] [off=1] [flat=1] [ss=2]
// вид: угол,расстояние,высота камеры,z,высота цели,обзор,вбок (как в check/carzoom.js). Пишет сырые точки RGB друг под другом, в картинку их кладёт peek.py
import fs from 'node:fs';
import zlib from 'node:zlib';
const [, , id, out, W0, H0, vs, ...rest] = process.argv, O = Object.fromEntries(rest.map(r => r.split('=')));
const SS = +(O.ss || 2), W = +W0 * SS, H = +H0 * SS, lod = +(O.lod || 0), kit = (O.kit || '').split(',').filter(Boolean), hide = new Set((O.hide || '').split(',').filter(Boolean)), only = O.only ? new Set(O.only.split(',')) : null;
const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), hex = h => [0, 2, 4].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const old = /^[A-Z]$/.test(id), G = f => new URL('../../game/' + f, import.meta.url);
const b = old ? zlib.gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(process.env.CARS || G('assets/cars.json'))).at(0).b64, 'base64')) : fs.readFileSync(id.endsWith('.glb') ? id : G(`assets/cars/${id}.glb`));
const n = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + n).toString()), B = 28 + n, C = old ? (await import(G('carreal.js'))).REAL[id] : J.asset.extras;
const TA = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, MX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
const acc = i => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], F = TA[a.componentType], c = NC[a.type], st = v.byteStride ? v.byteStride / F.BYTES_PER_ELEMENT : c, s = B + (v.byteOffset || 0), d = new F(b.buffer.slice(b.byteOffset + s, b.byteOffset + s + v.byteLength)), o = new Float64Array(a.count * c), k = a.normalized ? 1 / MX[a.componentType] : 1, q0 = (a.byteOffset || 0) / F.BYTES_PER_ELEMENT; for (let j = 0; j < a.count; j++) for (let e = 0; e < c; e++) o[j * c + e] = d[q0 + j * st + e] * k; return o; };
const PC = hex(O.col || 'b80f16'), P2 = hex(O.col2 || '0c0d0f');
// цвет, шероховатость отражения 0..1 (1 зеркало), доля окраски отражения, сила света
const M = { paint1: [PC, 0.5, 0], paint2: [P2, 0.45, 0], k: [[0.012, 0.012, 0.014], 0.4, 0], carbon: [[0.012, 0.012, 0.014], 0.4, 0], gloss: [[0.006, 0.006, 0.007], 0.5, 0], trim: [[0.02, 0.02, 0.022], 0.06, 0], chrome: [[0.5, 0.5, 0.52], 1, 1], mirror: [[0.7, 0.7, 0.7], 1, 1], metal: [[0.3, 0.3, 0.32], 0.6, 1], rim: [hex('9a9da2'), 0.5, 1], rimlip: [hex('9a9da2'), 0.6, 1], tyre: [[0.012, 0.012, 0.012], 0.03, 0], disc: [[0.25, 0.25, 0.26], 0.4, 1], caliper: [[0.4, 0.01, 0.01], 0.3, 0], glass: [[0.01, 0.014, 0.014], 0.6, 0, 0.72], lens: [[0.6, 0.6, 0.6], 0.5, 0, 0.12], lensr: [[0.2, 0.004, 0.006], 0.4, 0, 0.5], lenso: [[0.35, 0.06, 0], 0.4, 0, 0.5], head: [[1.2, 1.2, 1.15], 0, 0, 1, 1], brake: [[0.75, 0.01, 0.01], 0.1, 0, 1, 1], signal: [[0.6, 0.12, 0], 0.1, 0, 1, 1], inner: [[0.003, 0.003, 0.003], 0, 0], gap: [[0.002, 0.002, 0.002], 0, 0], accent: [[0.04, 0.03, 0.03], 0.05, 0], pipe: [[0.3, 0.26, 0.22], 0.6, 1], ti: [[0.2, 0.24, 0.4], 0.8, 1], cu: [[0.5, 0.2, 0.08], 0.8, 1], tex: [[0.12, 0.12, 0.12], 0.1, 0], texe: [[0.12, 0.12, 0.12], 0.1, 0] };
if (O.off) { M.head = [[0.42, 0.44, 0.46], 0.7, 1]; M.brake = [[0.22, 0.006, 0.006], 0.35, 0]; M.signal = [[0.35, 0.09, 0.01], 0.35, 0]; } // off=1: лампы погашены, видно их форму
const L = [];
for (const nd of J.nodes) {
  const nm = old ? nd.name.replace(`_k${id}_`, '_Zk').replace(`_${id}`, '_Z').replace('_wheel_', '_Zty_') : nd.name;
  const m = /^L(\d)_Z([a-z]*\d*)_([a-z]+\d?)$/.exec(nm); if (!m || +m[1] !== lod) continue;
  const z = m[2], c = m[3], kk = /^k([a-z]{2}\d+)$/.exec(z); if (kk ? !kit.includes(kk[1]) : hide.has(z) || z == 'y') continue; if (only && !only.has(z) && !kk) continue;
  const p = J.meshes[nd.mesh].primitives[0], P = acc(p.attributes.POSITION), N = acc(p.attributes.NORMAL), A = acc(p.attributes._AO), I = acc(p.indices), K = p.attributes.COLOR_0 != null ? acc(p.attributes.COLOR_0) : null, s = nd.scale[0], t = nd.translation;
  for (let i = 0; i < P.length; i++) P[i] = P[i] * s + t[i % 3];
  if (z == 'q' || z == 'p') { // подъёмные фары: pod=0..1 насколько открыты
    const [y0, z0, th] = C.pod, r = th * +(O.pod || 0), c1 = Math.cos(r), s1 = Math.sin(r); if (!r) continue;
    if (z == 'p') for (let i = 0; i < P.length; i += 3) { const y = P[i + 1] - y0, q = P[i + 2] - z0, a = N[i + 1], e = N[i + 2]; P[i + 1] = y0 + y * c1 + q * s1; P[i + 2] = z0 + q * c1 - y * s1; N[i + 1] = a * c1 + e * s1; N[i + 2] = e * c1 - a * s1; }
  }
  const w = old && z == 'ty' ? [0, 0, 'a'] : /^(sp|ty|dc|cl)(\d)$/.exec(z), mt = M[c] || M.trim;
  if (w) { const ax = +w[2]; C.hubs.forEach(([hx, hz], j) => { if (w[2] != 'a' && (j > 1 ? 1 : 0) != ax) return; const R = C.RA[w[2] == 'a' ? +(j > 1) : ax], g = [C.W[w[2] == 'a' ? +(j > 1) : ax], R / 0.362, R / 0.362], sx = hx < 0 ? -1 : 1, Q = new Float64Array(P.length), Z = new Float64Array(N.length); for (let i = 0; i < P.length; i += 3) { Q[i] = P[i] * g[0] * sx + hx; Q[i + 1] = P[i + 1] * g[1] + R; Q[i + 2] = P[i + 2] * g[2] * sx + hz; Z[i] = N[i] * sx; Z[i + 1] = N[i + 1]; Z[i + 2] = N[i + 2] * sx; } L.push([Q, Z, A, I, null, mt]); }); }
  else L.push([P, N, A, I, K && /^(trim|gloss|chrome|accent|metal)$/.test(c) ? K : null, mt]);
}
const env = (x, y, z) => { // небо, полоса у горизонта, земля и две длинные лампы: на них видна каждая кривизна
  if (y > 0) { const h = Math.pow(1 - y, 4), a = Math.abs(((Math.atan2(x, z) / Math.PI) * 4 + 9) % 1 - 0.5); let v = 0.32 + 0.5 * h; if (y > 0.32 && y < 0.5 && a < 0.42) v = 2.4; if (y > 0.8) v = 1.6; return [v * 0.95, v * 0.98, v * 1.05]; }
  const v = 0.10 + 0.25 * Math.pow(1 + y, 8); return [v, v * 0.98, v * 0.95];
};
const V = vs.split('|').map(q => q.split(',').map(Number)), BUF = [];
const SX = 0.38, SY = 0.78, SZ = 0.5;
for (const [a, R, ch, cz, ty, fov = 30, side = 0] of V) {
  const Z = new Float32Array(W * H).fill(1e9), F = new Float32Array(W * H * 3);
  const tx = side, tz = cz, ex = tx + Math.sin(a) * R, ey = ch, ez = tz + Math.cos(a) * R; let fx = tx - ex, fy = ty - ey, fz = tz - ez, l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l;
  let rx = -fz, rz = fx; l = Math.hypot(rx, rz); rx /= l; rz /= l; const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy, f = 1 / Math.tan((fov * Math.PI) / 360), as = W / H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = 0.16 + 0.1 * (1 - y / H), o = (y * W + x) * 3; F[o] = g; F[o + 1] = g * 1.02; F[o + 2] = g * 1.08; }
  const ground = []; { const G = 8; const gp = new Float64Array([-G, 0, -G, G, 0, -G, G, 0, G, -G, 0, G]); ground.push([gp, new Float64Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), new Float64Array([1, 1, 1, 1]), [0, 2, 1, 0, 3, 2], null, [[0.09, 0.09, 0.095], 0, 0]]); }
  const draw = (S, clear) => {
    const [P, N, A, I, K, mt] = S, [c0, refl, tint, alpha = 1, emit] = mt; if ((alpha < 1) !== clear) return;
    const nv = P.length / 3, X = new Float32Array(nv), Y = new Float32Array(nv), D = new Float32Array(nv);
    for (let i = 0; i < nv; i++) { const x = P[i * 3] - ex, y = P[i * 3 + 1] - ey, z = P[i * 3 + 2] - ez, d = x * fx + y * fy + z * fz; D[i] = d; X[i] = (((x * rx + z * rz) * f) / as / d * 0.5 + 0.5) * W; Y[i] = (0.5 - ((x * ux + y * uy + z * uz) * f) / d * 0.5) * H; }
    for (let t = 0; t < I.length; t += 3) {
      const i = I[t], j = I[t + 1], k = I[t + 2]; if (D[i] < 0.05 || D[j] < 0.05 || D[k] < 0.05) continue;
      const x0 = X[i], y0 = Y[i], x1 = X[j], y1 = Y[j], x2 = X[k], y2 = Y[k], ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (!(ar < 0) && S !== ground[0]) continue; if (ar === 0) continue; // только лицевые, как в игре
      const xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)), xb = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - 0.5)), ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), yb = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2) - 0.5)), q = 1 / ar, i0 = 1 / D[i], i1 = 1 / D[j], i2 = 1 / D[k];
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        const px = x + 0.5, py = y + 0.5; let w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) * q, w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) * q, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const iz = w0 * i0 + w1 * i1 + w2 * i2, d = 1 / iz, o = y * W + x; if (d >= Z[o]) continue; if (!clear) Z[o] = d;
        w0 = w0 * i0 * d; w1 = w1 * i1 * d; w2 = w2 * i2 * d;
        let nx = N[i * 3] * w0 + N[j * 3] * w1 + N[k * 3] * w2, ny = N[i * 3 + 1] * w0 + N[j * 3 + 1] * w1 + N[k * 3 + 1] * w2, nz = N[i * 3 + 2] * w0 + N[j * 3 + 2] * w1 + N[k * 3 + 2] * w2, nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        let vx = P[i * 3] * w0 + P[j * 3] * w1 + P[k * 3] * w2 - ex, vy = P[i * 3 + 1] * w0 + P[j * 3 + 1] * w1 + P[k * 3 + 1] * w2 - ey, vz = P[i * 3 + 2] * w0 + P[j * 3 + 2] * w1 + P[k * 3 + 2] * w2 - ez; const vl = Math.hypot(vx, vy, vz); vx /= vl; vy /= vl; vz /= vl;
        const ao = A[i] * w0 + A[j] * w1 + A[k] * w2, df = Math.max(0, nx * SX + ny * SY + nz * SZ) * 1.7 * (0.4 + 0.6 * ao) + (0.45 + 0.3 * ny) * ao, dt = vx * nx + vy * ny + vz * nz, E = env(vx - 2 * dt * nx, vy - 2 * dt * ny, vz - 2 * dt * nz), fr = tint ? refl : refl * (0.09 + 0.91 * Math.pow(1 - Math.min(1, Math.abs(dt)), 5)), g = Math.min(1, ao * 1.3) * fr, q3 = o * 3;
        for (let e = 0; e < 3; e++) { const c = K ? K[i * 3 + e] : c0[e], v = emit ? c : tint ? c * (0.25 * df + E[e] * g * 1.2) + 0 : c * df * (1 - fr * 0.6) + E[e] * g; F[q3 + e] = clear ? F[q3 + e] * (1 - alpha) + v : v; }
      }
    }
  };
  draw(ground[0], false); for (const S of L) draw(S, false); for (const S of L) draw(S, true);
  const u = Buffer.alloc(+W0 * +H0 * 3); const k = 1 / (SS * SS);
  for (let y = 0; y < +H0; y++) for (let x = 0; x < +W0; x++) for (let e = 0; e < 3; e++) { let s = 0; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) s += Math.min(1, F[((y * SS + j) * W + x * SS + i) * 3 + e]); s *= k; u[(y * +W0 + x) * 3 + e] = Math.round(255 * (s <= 0.0031308 ? s * 12.92 : 1.055 * s ** (1 / 2.4) - 0.055)); }
  BUF.push(u);
}
fs.writeFileSync(out, Buffer.concat(BUF));
