// Лампы крупно без видеокарты: та же формула, что LAMPFN в game/lamps.js. Запускает lamppeek.py
// node lamppeek.mjs код|файл.glb out.raw ширина высота "виды через |" [night=1] [tl=1] [br=1] [rv=1] [hd=1] [no=lensr,lens] [z=от,до] [kit=sp5] [col=hex] [ss=2] [id=код] [lod=0] [hide=w] [pod=1]
// вид: угол,расстояние,высота камеры,z,высота цели,обзор,вбок
import fs from 'node:fs';
const [, , id, out, W0, H0, vs, ...rest] = process.argv, O = Object.fromEntries(rest.map(r => r.split('=')));
const SS = +(O.ss || 2), W = W0 * SS, H = H0 * SS, lod = +(O.lod || 0), kit = (O.kit || '').split(',').filter(Boolean), no = new Set((O.no || '').split(',')), hide = new Set((O.hide || '').split(',').filter(Boolean));
const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), hex = h => [0, 2, 4].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const G = f => new URL('../../game/' + f, import.meta.url), b = fs.readFileSync(id.endsWith('.glb') ? id : G(`assets/cars/${id}.glb`)), code = O.id || id.replace(/^.*[\\/]/, '').replace('.glb', '').replace(/_.*$/, '');
const n = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + n).toString()), B = 28 + n, C = J.asset.extras, ZR = O.z ? O.z.split(',').map(Number) : null;
const TA = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, MX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
const acc = i => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], F = TA[a.componentType], c = NC[a.type], st = v.byteStride ? v.byteStride / F.BYTES_PER_ELEMENT : c, s = B + (v.byteOffset || 0), d = new F(b.buffer.slice(b.byteOffset + s, b.byteOffset + s + v.byteLength)), o = new Float32Array(a.count * c), k = a.normalized ? 1 / MX[a.componentType] : 1, q0 = (a.byteOffset || 0) / F.BYTES_PER_ELEMENT; for (let j = 0; j < a.count; j++) for (let e = 0; e < c; e++) o[j * c + e] = d[q0 + j * st + e] * k; return o; };
let LAMP = {}; for (const i of [1, 2, 3, 4]) { const f = G(`lamps${i}.js`); if (fs.existsSync(f)) Object.assign(LAMP, Object.values(await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(f, 'utf8'))))[0]); }
const D = LAMP[code] || {}, FN = { t: 1, s: 2, r: 3, a: 4, l: 5, d: 6, c: 7 };
const pack = q => { const [k, ...v] = q, f = FN[k[1]] || 1, g = n => v[n] ?? 1; if (k[0] == 'o') return [[v[0], v[1], v[0], v[1], v[2], 0, f, g(3)]]; if (k[0] == 'r') return [[v[0], v[1], v[0], v[1], v[3], v[2], f, g(4)]]; if (k[0] == 'b') return [[v[0], v[1], v[2], v[3], v[4] ?? 0.006, -1, f, g(5)]]; if (k[0] == 'l') return [[v[0], v[1], v[2], v[3], v[4], 0, f, g(5)]]; const o = []; for (let i = 1; i + 3 < v.length; i += 2) o.push([v[i], v[i + 1], v[i + 2], v[i + 3], v[0], 0, f, 1]); return o; };
const SH = [(D.r || []).flatMap(pack), (D.f || []).flatMap(pack)], night = O.night != 0, M4 = [+(O.tl ?? (night ? 1 : 0)), +(O.br || 0), +(O.rv || 0), +(O.hd ?? (night ? 1 : 0))], warm = D.warm ? 1 : 0;
const cl = (v, a, c) => (v < a ? a : v > c ? c : v), sm = (a, c, x) => { const t = cl((x - a) / (c - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, c, k) => [0, 1, 2].map(i => a[i] + (c[i] - a[i]) * k);
const RED = [1, 0.028, 0.014], HOT = [1, 0.42, 0.3], WH = mix([0.86, 0.93, 1], [1, 0.86, 0.62], warm);
const LP = D.lp || null;
function lampE(X, y, nv, fr, px, dc) {
  const x = Math.abs(X), L = SH[fr], e = cl(px, 0.0006, 0.03), tl = M4[0] + M4[1] * 7, face = 0.45 + 0.55 * nv; let near = 9, bk = 0, s = [0, 0, 0];
  for (const [x1, y1, x2, y2, w0, r, k, g0] of L) {
    let d; if (r < 0) { const qx = Math.abs(x - x1) - x2 + w0, qy = Math.abs(y - y1) - y2 + w0; d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - w0; }
    else { const ex = x2 - x1, ey = y2 - y1, wx = x - x1, wy = y - y1, t = cl((wx * ex + wy * ey) / Math.max(ex * ex + ey * ey, 1e-8), 0, 1), l = Math.hypot(wx - ex * t, wy - ey * t); d = (r > 0 ? Math.abs(l - r) : l) - w0; }
    const w = Math.max(w0, 0.004), on = sm(e, -e, d), c = cl(-d / w, 0, 1), g = Math.exp(-Math.max(d, 0) * 46) * 0.09; near = Math.min(near, d); let q, lv;
    if (k == 1) { lv = tl; q = mix(RED, HOT, c * c * (0.55 + 0.3 * M4[1])); } else if (k == 2) { lv = 0.05 * M4[0] + M4[1] * 8; q = mix(RED, HOT, c * c * 0.8); }
    else if (k == 3) { bk = Math.max(bk, on); lv = M4[2] * 5; q = [1, 0.98, 0.95]; for (let i = 0; i < 3; i++) dc[i] += (0.62 - dc[i]) * on; } else if (k == 4) { lv = 0.1 * M4[0]; q = [1, 0.3, 0.02]; const z = mix(dc, [0.55, 0.18, 0.01], on); dc[0] = z[0]; dc[1] = z[1]; dc[2] = z[2]; }
    else if (k == 5) { lv = M4[3] * 5; q = WH.map(v => v * (0.35 + 0.65 * c)); } else if (k == 6) { lv = M4[3] * 3.2; q = WH; } else { lv = 0.25 * M4[3]; q = [1, 0.42, 0.05]; const z = mix(dc, [0.6, 0.25, 0.03], on); dc[0] = z[0]; dc[1] = z[1]; dc[2] = z[2]; }
    const m = lv * g0 * (on * (0.55 + 0.45 * c) + g * (1 - on)); for (let i = 0; i < 3; i++) s[i] = Math.max(s[i], q[i] * m);
  }
  if (!L.length || near > 0.13) { if (fr) s = WH.map(v => v * M4[3] * 4 * (0.12 + 0.88 * nv ** 3)); else if (y > (C.H || 1.2) * 0.76 && x < 0.4) s = mix(RED, HOT, 0.5).map(v => v * M4[1] * 7); else s = mix(RED, HOT, 0.45 * nv ** 5).map(v => v * tl * (0.22 + 0.78 * nv * nv)); }
  else if (!fr) s = s.map((v, i) => v + RED[i] * tl * 0.035 * (1 - bk));
  return s.map(v => v * face);
}
// цвет, отражение 0..1, 1: отражение окрашено, прозрачность
const PC = hex(O.col || '1c3c8c'), M = { paint1: [PC, 0.5, 0], paint2: [hex(O.col2 || '0c0d0f'), 0.45, 0], carbon: [[0.012, 0.012, 0.014], 0.4, 0], gloss: [[0.006, 0.006, 0.007], 0.5, 0], trim: [[0.02, 0.02, 0.022], 0.06, 0], chrome: [[0.5, 0.5, 0.52], 1, 1], mirror: [[0.7, 0.7, 0.7], 1, 1], metal: [[0.3, 0.3, 0.32], 0.6, 1], rim: [hex('9a9da2'), 0.5, 1], rimlip: [hex('9a9da2'), 0.6, 1], tyre: [[0.012, 0.012, 0.012], 0.03, 0], disc: [[0.25, 0.25, 0.26], 0.4, 1], caliper: [[0.4, 0.01, 0.01], 0.3, 0], glass: [[0.01, 0.014, 0.014], 0.6, 0, 0.72], lens: [[0.6, 0.6, 0.6], 0.8, 0, 0.12], lensr: [hex('5c0507'), 0.8, 0, 0.46], lenso: [hex('a04400'), 0.8, 0, 0.5], head: [hex('8d949a'), 0.6, 1, 1, 1], brake: [hex('4a0505'), 0.8, 0, 1, 2], signal: [[0.35, 0.1, 0], 0.3, 0], inner: [[0.003, 0.003, 0.003], 0, 0], gap: [[0.002, 0.002, 0.002], 0, 0], accent: [[0.04, 0.03, 0.03], 0.05, 0], pipe: [[0.3, 0.26, 0.22], 0.6, 1], tex: [[0.12, 0.12, 0.12], 0.1, 0], texe: [[0.12, 0.12, 0.12], 0.1, 0] };
const LS = (D.rs || '').split(' '), LF = (D.fs || '').split(' '), S = [];
for (const nd of J.nodes) {
  const m = /^L(\d)_Z([a-z]*\d*)_([a-z]+\d?)$/.exec(nd.name); if (!m || +m[1] !== lod) continue; let z = m[2], c = m[3], kk = /^k([a-z]{2}\d+)$/.exec(z);
  if (kk ? !kit.includes(kk[1]) : hide.has(z) || z == 'y') continue; if (no.has(c)) continue; if (LS.includes(c)) c = 'brake'; else if (LF.includes(c)) c = 'head';
  const p = J.meshes[nd.mesh].primitives[0], P = acc(p.attributes.POSITION), N = acc(p.attributes.NORMAL), A = acc(p.attributes._AO), I = acc(p.indices), K = p.attributes.COLOR_0 != null ? acc(p.attributes.COLOR_0) : null, s = nd.scale[0], t = nd.translation;
  for (let i = 0; i < P.length; i++) P[i] = P[i] * s + t[i % 3];
  let P0 = null; // подъёмная фара: рисунок лампы по месту в опущенном виде, как в игре
  if (z == 'q' || z == 'p') { const [y0, z0, th] = C.pod, r = th * +(O.pod || 0), c1 = Math.cos(r), s1 = Math.sin(r); if (!r) continue; if (z == 'p') P0 = P.slice(); if (z == 'p') for (let i = 0; i < P.length; i += 3) { const y = P[i + 1] - y0, q = P[i + 2] - z0, a = N[i + 1], e = N[i + 2]; P[i + 1] = y0 + y * c1 + q * s1; P[i + 2] = z0 + q * c1 - y * s1; N[i + 1] = a * c1 + e * s1; N[i + 2] = e * c1 - a * s1; } }
  const w = /^(sp|ty|dc|cl)(\d)$/.exec(z), mt = M[c] || M.trim, col = K && /^(trim|gloss|chrome|accent|metal)$/.test(c) ? K : null;
  const push = (Q, Z) => { let I2 = I; if (ZR) { I2 = []; for (let t = 0; t < I.length; t += 3) { const v = Q[I[t] * 3 + 2]; if (v > ZR[0] && v < ZR[1]) I2.push(I[t], I[t + 1], I[t + 2]); } if (!I2.length) return; } S.push({ P: Q, P0, N: Z, A, I: I2, K: col, mt, dbl: 0 }); };
  if (w) { const ax = +w[2]; C.hubs.forEach(([hx, hz], j) => { if ((j > 1 ? 1 : 0) != ax) return; const R = C.RA[ax], g = [C.W[ax], R / 0.362, R / 0.362], sx = hx < 0 ? -1 : 1, Q = new Float32Array(P.length), Z = new Float32Array(N.length); for (let i = 0; i < P.length; i += 3) { Q[i] = P[i] * g[0] * sx + hx; Q[i + 1] = P[i + 1] * g[1] + R; Q[i + 2] = P[i + 2] * g[2] * sx + hz; Z[i] = N[i] * sx; Z[i + 1] = N[i + 1]; Z[i + 2] = N[i + 2] * sx; } push(Q, Z); }); } else push(P, N);
}
S.push({ P: new Float32Array([-9, 0, -9, 9, 0, -9, 9, 0, 9, -9, 0, 9]), N: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), A: new Float32Array([1, 1, 1, 1]), I: [0, 2, 1, 0, 3, 2], K: null, mt: [[0.05, 0.05, 0.055], 0, 0], dbl: 1 });
const EV = night ? 0.13 : 1, env = (x, y, z) => { if (y > 0) { const h = (1 - y) ** 4, a = Math.abs(((Math.atan2(x, z) / Math.PI) * 4 + 9) % 1 - 0.5); let v = 0.32 + 0.5 * h; if (y > 0.32 && y < 0.5 && a < 0.42) v = night ? 3 : 2.0; if (y > 0.8) v = 1.6; return v * EV; } return (0.1 + 0.25 * (1 + y) ** 8) * EV; };
const BUF = [];
for (const [a, R, ch, cz, ty, fov = 30, side = 0] of vs.split('|').map(q => q.split(',').map(Number))) {
  const Z = new Float32Array(W * H).fill(1e9), ID = new Int32Array(W * H).fill(-1), TI = new Int32Array(W * H), F = new Float32Array(W * H * 3), ex = side + Math.sin(a) * R, ey = ch, ez = cz + Math.cos(a) * R;
  let fx = side - ex, fy = ty - ey, fz = cz - ez, l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l; let rx = -fz, rz = fx; l = Math.hypot(rx, rz); rx /= l; rz /= l; const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy, f = 1 / Math.tan((fov * Math.PI) / 360), as = W / H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = (0.16 + 0.1 * (1 - y / H)) * EV, o = (y * W + x) * 3; F[o] = g; F[o + 1] = g * 1.02; F[o + 2] = g * 1.08; }
  const V = S.map(s => { const nv = s.P.length / 3, X = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { const x = s.P[i * 3] - ex, y = s.P[i * 3 + 1] - ey, z = s.P[i * 3 + 2] - ez, d = x * fx + y * fy + z * fz; X[i * 3 + 2] = d; X[i * 3] = (((x * rx + z * rz) * f) / as / d * 0.5 + 0.5) * W; X[i * 3 + 1] = (0.5 - ((x * ux + y * uy + z * uz) * f) / d * 0.5) * H; } return X; });
  const bar = (X, i, j, k, px, py) => { const x0 = X[i * 3], y0 = X[i * 3 + 1], x1 = X[j * 3], y1 = X[j * 3 + 1], x2 = X[k * 3], y2 = X[k * 3 + 1], q = 1 / ((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)), w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) * q, w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) * q; return [1 - w1 - w2, w1, w2]; };
  const shade = (s, X, t, x, y, o, blend) => {
    const { P, N, A, I, K, mt } = s, i = I[t], j = I[t + 1], k = I[t + 2]; let [w0, w1, w2] = bar(X, i, j, k, x + 0.5, y + 0.5); const i0 = 1 / X[i * 3 + 2], i1 = 1 / X[j * 3 + 2], i2 = 1 / X[k * 3 + 2], d = 1 / (w0 * i0 + w1 * i1 + w2 * i2); w0 *= i0 * d; w1 *= i1 * d; w2 *= i2 * d;
    const at = (Q, e) => Q[i * 3 + e] * w0 + Q[j * 3 + e] * w1 + Q[k * 3 + e] * w2; let nx = at(N, 0), ny = at(N, 1), nz = at(N, 2); const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; const X0 = at(P, 0), Y0 = at(P, 1); let vx = X0 - ex, vy = Y0 - ey, vz = at(P, 2) - ez; const vl = Math.hypot(vx, vy, vz); vx /= vl; vy /= vl; vz /= vl;
    const [c0, refl, tint, alpha = 1, emit] = mt, ao = A[i] * w0 + A[j] * w1 + A[k] * w2, df = (Math.max(0, nx * 0.38 + ny * 0.78 + nz * (Math.cos(a) < 0 ? -0.5 : 0.5)) * 1.7 * (0.4 + 0.6 * ao) + (0.45 + 0.3 * ny) * ao) * (night ? 0.1 : 1), dt = vx * nx + vy * ny + vz * nz, E = env(vx - 2 * dt * nx, vy - 2 * dt * ny, vz - 2 * dt * nz), fr = tint ? refl : refl * (0.05 + 0.95 * (1 - Math.min(1, Math.abs(dt))) ** 5), g = Math.min(1, ao * 1.3) * fr;
    const c = K ? [K[i * 3], K[i * 3 + 1], K[i * 3 + 2]] : [...c0], em = emit ? lampE(X0, s.P0 ? at(s.P0, 1) : Y0, Math.abs(dt), emit == 1 ? 1 : 0, vl * 0.0011 / SS, c) : null;
    for (let e = 0; e < 3; e++) { const v = (tint ? c[e] * (0.25 * df + E * g * 1.2) : c[e] * df * alpha + E * g) + (em ? em[e] : 0); F[o * 3 + e] = blend ? F[o * 3 + e] * (1 - alpha) + v : v; }
  };
  const ras = (s, si, clear) => {
    const X = V[si], I = s.I;
    for (let t = 0; t < I.length; t += 3) {
      const i = I[t] * 3, j = I[t + 1] * 3, k = I[t + 2] * 3; if (X[i + 2] < 0.05 || X[j + 2] < 0.05 || X[k + 2] < 0.05) continue; const x0 = X[i], y0 = X[i + 1], x1 = X[j], y1 = X[j + 1], x2 = X[k], y2 = X[k + 1], ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (!(ar < 0) && !s.dbl) continue; if (ar === 0) continue;
      const xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)), xb = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - 0.5)), ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), yb = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2) - 0.5)); if (xa > xb || ya > yb) continue; const q = 1 / ar, i0 = 1 / X[i + 2], i1 = 1 / X[j + 2], i2 = 1 / X[k + 2];
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const px = x + 0.5, py = y + 0.5, w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) * q, w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) * q, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const d = 1 / (w0 * i0 + w1 * i1 + w2 * i2), o = y * W + x; if (d >= Z[o]) continue; if (clear) shade(s, X, t, x, y, o, 1); else { Z[o] = d; ID[o] = si; TI[o] = t; } }
    }
  };
  S.forEach((s, i) => (s.mt[3] ?? 1) < 1 || ras(s, i, false)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x; if (ID[o] >= 0) shade(S[ID[o]], V[ID[o]], TI[o], x, y, o, 0); }
  S.forEach((s, i) => (s.mt[3] ?? 1) < 1 && ras(s, i, true));
  // уменьшение, слабое свечение вокруг ярких мест, проявка
  const w = +W0, h = +H0, Q = new Float32Array(w * h * 3), kk = 1 / (SS * SS); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (((y / SS) | 0) * w + ((x / SS) | 0)) * 3, p = (y * W + x) * 3; for (let e = 0; e < 3; e++) Q[o + e] += Math.min(F[p + e], 9) * kk; }
  let Bm = Q.map(v => Math.max(0, v - 0.9) * 0.5), T = new Float32Array(Bm.length); for (const r of [Math.round(h * 0.008), Math.round(h * 0.016)]) for (const [dx, dy] of [[1, 0], [0, 1]]) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let e = 0; e < 3; e++) { let s = 0; for (let i = -r; i <= r; i++) { const X = x + i * dx, Y = y + i * dy; if (X >= 0 && X < w && Y >= 0 && Y < h) s += Bm[(Y * w + X) * 3 + e]; } T[(y * w + x) * 3 + e] = s / (2 * r + 1); } [Bm, T] = [T, Bm]; }
  const u = Buffer.alloc(w * h * 3); for (let i = 0; i < u.length; i += 3) { const c = [0, 1, 2].map(e => (Q[i + e] + Bm[i + e]) * 1.0), m = Math.max(...c), k = m > 0.75 ? 0.75 + 0.25 * (1 - Math.exp(-(m - 0.75) * 1.4)) : m, wht = cl((m - 1.4) * 0.09, 0, 0.6); for (let e = 0; e < 3; e++) { let s = m > 0 ? (c[e] / m) * k : 0; s += (k - s) * wht; u[i + e] = Math.round(255 * (s <= 0.0031308 ? s * 12.92 : 1.055 * s ** (1 / 2.4) - 0.055)); } }
  BUF.push(u);
}
fs.writeFileSync(out, Buffer.concat(BUF));
