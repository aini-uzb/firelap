// Постройки карты без окна: node --import ./tools/phys/reg.mjs tools/land/build.mjs tash [out.json]. Что встало, сколько треугольников, не стоит ли что на дороге. Схема: draw.py рисует out.json
import { writeFileSync } from 'fs';
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (k == 'measureText' ? () => ({ width: 10 }) : k == 'createRadialGradient' || k == 'createLinearGradient' ? () => ({ addColorStop() {} }) : k == 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {})), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }), documentElement: { classList: { add() {} } } };
const T = await import('three'),
  { field, FS } = await import('../../game/ground.js'),
  { buildTrack, frame, rng } = await import('../../game/sim.js'),
  { hamlet } = await import('../../game/hamlet.js');
const [, , id = 'tash', out] = process.argv,
  trk = buildTrack(id), D = trk.land, G = field(trk), { W: FW, Hh: FH, Dd, NI, CX, CZ, hAt, dAt } = G, { N, ds, L } = trk,
  KW = FW >> 1, KH = FH >> 1, KS = FS * 2, kx = a => (a + 0.5 - KW / 2) * KS + CX, kz = b => (b + 0.5 - KH / 2) * KS + CZ, NF = new Int16Array(KW * KH).fill(-1), DF = new Float32Array(KW * KH).fill(1e9), cl = (v, a, b) => Math.min(b, Math.max(a, v));
for (let b = 0; b < KH; b++) for (let a = 0; a < KW; a++) { const n = NI[b * 2 * FW + a * 2]; if (n) ((NF[b * KW + a] = Math.abs(n) - 1), (DF[b * KW + a] = Dd[b * 2 * FW + a * 2])); }
const see = (o, x, z, q) => { const n = NF[q]; if (n < 0) return; const d = Math.hypot(x - trk.x[n], z - trk.z[n]); if (d < DF[o]) ((DF[o] = d), (NF[o] = n)); };
for (let r = 0; r < 2; r++) {
  for (let b = 0; b < KH; b++) for (let a = 0; a < KW; a++) { const o = b * KW + a; if (DF[o] < 99) continue; const x = kx(a), z = kz(b); if (a) see(o, x, z, o - 1); if (b) see(o, x, z, o - KW); }
  for (let b = KH - 1; b >= 0; b--) for (let a = KW - 1; a >= 0; a--) { const o = b * KW + a; if (DF[o] < 99) continue; const x = kx(a), z = kz(b); if (a < KW - 1) see(o, x, z, o + 1); if (b < KH - 1) see(o, x, z, o + KW); }
}
const kc = (x, z) => cl(((z - CZ) / KS + KH / 2) | 0, 0, KH - 1) * KW + cl(((x - CX) / KS + KW / 2) | 0, 0, KW - 1), farD = (x, z) => DF[kc(x, z)];
trk.near = (x, z) => NF[kc(x, z)];
const F = []; for (let i = 0; i < N; i++) F.push(frame(trk, i * ds, {}));
const F_ = i => F[i];
const upAt = (x, z) => { const a = hAt(x - 3, z) - hAt(x + 3, z), b = hAt(x, z - 3) - hAt(x, z + 3); return 6 / Math.hypot(a, 6, b); };
trk.gals = (D.galleries || []).map(([a, p, b, q]) => ({ s0: trk.vs[a] + p, len: trk.vs[b] + q - trk.vs[a] - p }));
const K = new Uint8Array(KW * KH * 4), clear = [], t0 = performance.now();
const P = hamlet.plan({ D, trk, F, hAt, dAt, farD, upAt, L, ds, N, SEA: D.sea, clear, K, kc, vine: new Uint8Array(KW * KH), KW, KH, kx, kz, zone: trk.zone, R: rng(911) });
const cnt = {}; P.S.forEach(e => (cnt[e.t] = (cnt[e.t] || 0) + 1));
console.log(id, 'план', Math.round(performance.now() - t0), 'мс', JSON.stringify(cnt), Object.fromEntries(Object.entries(P.X || {}).filter(([, v]) => v?.length != null).map(([k, v]) => [k, v.length])));
// стоит ли что-то на дороге
let bad = 0;
for (const e of P.S) { if (e.t == '-') continue; for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) { const s = Math.sin(e.ry), c = Math.cos(e.ry), x = e.x + c * e.a * u + s * e.b * v, z = e.z - s * e.a * u + c * e.b * v, d = dAt(x, z), n = Math.abs(G.near(x, z)) - 1; if (n >= 0 && d < Math.max(trk.wl[n], trk.wr[n]) + 0.5) { const lf = (x - trk.x[n]) * trk.tz[n] - (z - trk.z[n]) * trk.tx[n] > 0; if (d < (lf ? trk.wl[n] : trk.wr[n]) + 0.5) { bad++; console.log('НА ДОРОГЕ', e.t, Math.round(n * ds), d.toFixed(1)); u = v = 9; } } } }
const SPL = []; let tri = 0, inst = 0, m = 0; const solid = [], cells = [], geo = [];
const add = o => { o.updateMatrix(); const g = o.geometry; geo.push(o); return o; };
const LST = []; // списки по клеткам 130 м: [форма, x, z, видно до, штук]
const split = (g, mat, M, far = 380, cs, cols) => { { const C = new Map(); for (const q of M) { const e = q.elements, k = Math.floor(e[12] / 130) + ',' + Math.floor(e[14] / 130), c = C.get(k) || C.set(k, [0, 0, 0]).get(k); c[0] += e[12]; c[1] += e[14]; c[2]++; } for (const c of C.values()) LST.push([m, c[0] / c[2], c[1] / c[2], far, c[2]]); } M.forEach((q, i) => SPL.push([g, q, cols?.[i]])); inst += (g.index.count / 3) * M.length; m++; return M.map(() => ({})); };
const t1 = performance.now();
hamlet({ S: new T.Group(), add, inst: split, split, cells, trk, F, G, A: { street: null, noise: null, trees: [] }, Q: {}, D, MT: new Proxy({}, { get: (t, k) => (k == 'ground' || k == 'grass' ? () => new T.MeshStandardMaterial() : new T.MeshStandardMaterial()) }), at: () => {}, solid, hAt, dAt, farD, upAt, BR: [], plan: P, zone: trk.zone, K, kc, conc: new T.MeshStandardMaterial() });
for (const o of geo) { const q = o.geometry.index?.count / 3 || 2; tri += q; if (o.userData.lod != null) (cnt['слой' + o.userData.lod] = (cnt['слой' + o.userData.lod] || 0) + q); let b = 0; for (const v of o.geometry.attributes.position.array) if (!(Math.abs(v) < 1e5)) b++; if (b) console.log('КРИВЫЕ ЧИСЛА', b); }
{ const { readFileSync } = await import('fs'), src = readFileSync(new URL('../../game/solid.js', import.meta.url), 'utf8'), un = [...new Set(solid.map(s => s.k))].filter(k => !new RegExp('^  ' + k + ': \\{', 'm').test(src)); if (un.length) console.log('НЕИЗВЕСТНЫЕ ТВЁРДЫЕ', un.join()); }
console.log('сетки', geo.length, 'треугольников', Math.round(tri), 'слои', JSON.stringify(Object.fromEntries(Object.entries(cnt).filter(([k]) => k[0] == 'с'))), 'в списках', Math.round(inst), 'твёрдых', solid.length, 'за', Math.round(performance.now() - t1), 'мс', bad ? 'НА ДОРОГЕ ' + bad : 'дорога чистая');
{ // штуки из списков, у которых низ выше земли: стоят на другом (контейнеры ярусами, вагоны на рельсах) или висят
  const by = new Map(); let k = -1, G0 = null; for (const [g, q] of SPL) { if (g !== G0) (k++, (G0 = g)); g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox, e = q.elements, low = e[13] + b.min.y * e[5]; let hi = -1e9; for (const i of [b.min.x, 0, b.max.x]) for (const j of [b.min.z, 0, b.max.z]) hi = Math.max(hi, hAt(e[12] + e[0] * i + e[8] * j, e[14] + e[2] * i + e[10] * j)); { const n = trk.near(e[12], e[14]), d = n < 0 ? 99 : Math.hypot(e[12] - trk.x[n], e[14] - trk.z[n]); if (n >= 0 && !trk.solidAt(n * ds) && d < Math.max(trk.wl[n], trk.wr[n]) + 3) hi = Math.max(hi, trk.y[n]); } const u = low - hi; if (u > 0.12) { const c = by.get(k) || by.set(k, [0, 0, 0, 0]).get(k); c[0]++; if (u > c[1]) ((c[1] = u), (c[2] = e[12]), (c[3] = e[14])); } }
  for (const [k, c] of by) console.log(`выше земли: форма ${k}, штук ${c[0]}, больше всего на ${c[1].toFixed(2)} м у ${Math.round(c[2])}, ${Math.round(c[3])}`); }
{ let mx = 0, at = 0, sm = 0, n = 0; for (let i = 0; i < N; i += Math.round(100 / ds)) { let c = 0; for (const [, x, z, far] of LST) { const dx = x - trk.x[i], dz = z - trk.z[i], d = Math.hypot(dx, dz); if (d < far + 60 && (d < 110 || (dx * trk.tx[i] + dz * trk.tz[i]) / d > 0.55)) c++; } sm += c; n++; if (c > mx) ((mx = c), (at = i * ds)); } console.log('списков в кадре: в среднем', Math.round(sm / n), 'больше всего', mx, 'на', Math.round(at), 'м; форм', m); if (process.env.LST) { const by = {}; for (const [k, x, z, far, q] of LST) { const e = (by[k] ||= [0, 0, far, 0]); const dx = x - trk.x[(at / ds) | 0], dz = z - trk.z[(at / ds) | 0], d = Math.hypot(dx, dz); e[0]++; e[3] += q; if (d < far + 60 && (d < 110 || (dx * trk.tx[(at / ds) | 0] + dz * trk.tz[(at / ds) | 0]) / d > 0.55)) e[1]++; } console.log(Object.entries(by).map(([k, e]) => `форма ${k}: клеток ${e[0]}, в кадре ${e[1]}, видно до ${e[2]}, штук ${e[3]}`).join('\n')); } }
if (out) writeFileSync(out, JSON.stringify({ mid: D.mid, size: D.size, road: Array.from({ length: N }, (_, i) => [trk.x[i], trk.z[i], trk.wl[i], trk.wr[i]].map(v => +v.toFixed(1))), S: P.S.map(e => [e.t, e.x, e.z, e.ry, e.a, e.b]), trees: P.trees?.map(t => [t.x, t.z]) || [], X: P.X }));

// ---------- серый снимок без видеокарты: ... build.mjs карта - "метр,вбок,высота,поворот,наклон;..." папка/имя. Видна только лицевая сторона граней, как в игре
if (process.argv[4]) {
  const { execFileSync } = await import('child_process'), W = 1280, H = 720, base = process.argv[5] || 'look';
  const tris = []; // куски: позиции, номера, цвета
  for (const o of geo) { if (o.userData.lod > 1) continue; const g = o.geometry; tris.push([g.attributes.position.array, g.index?.array, g.attributes.color?.array, o.geometry.attributes.color ? 4 : 0, null]); }
  for (const [g, q, tn] of SPL) tris.push([g.attributes.position.array, g.index.array, g.attributes.color?.array, 4, q.elements, tn]);
  const shots = process.argv[4].split(';');
  shots.forEach((q, n) => {
    const [s, d, h, yaw = 0, pit = 0, near = 1400] = q.split(',').map(Number), f = frame(trk, s, {}), a = Math.atan2(f.tx, f.tz) + yaw * 0.01745, X = f.x + f.tz * d, Z = f.z - f.tx * d, Y = f.y + (f.fH && d * f.fg > f.fb ? f.fH : 0) + h, sa = Math.sin(a), ca = Math.cos(a), sp = Math.sin(pit * 0.01745), cp = Math.cos(pit * 0.01745), F = H / 2 / Math.tan(0.52);
    const zb = new Float32Array(W * H).fill(1e9), px = new Uint8Array(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 3, t = y / H; px[k] = 130 + 60 * t; px[k + 1] = 165 + 40 * t; px[k + 2] = 215; }
    const pr = (x, y, z) => { const u = x - X, v = y - Y, w = z - Z, r = -(u * ca - w * sa), e = u * sa + w * ca; return [r, v * cp - e * sp, e * cp + v * sp]; };
    const draw = (A, B, C, c, one = 1) => {
      const nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]), l = Math.hypot(nx, ny, nz) || 1;
      if (one && nx * (X - A[0]) + ny * (Y - A[1]) + nz * (Z - A[2]) <= 0) return;
      let P = [pr(...A), pr(...B), pr(...C)]; if (P[0][2] < 0.3 && P[1][2] < 0.3 && P[2][2] < 0.3) return; if (P[0][2] > near && P[1][2] > near) return;
      const Pn = []; for (let i = 0; i < 3; i++) { const p = P[i], r = P[(i + 1) % 3]; if (p[2] >= 0.3) Pn.push(p); if (p[2] >= 0.3 != r[2] >= 0.3) { const t = (0.3 - p[2]) / (r[2] - p[2]); Pn.push(p.map((v, j) => v + (r[j] - v) * t)); } }
      const S = Pn.map(p => [W / 2 + (p[0] / p[2]) * F, H / 2 - (p[1] / p[2]) * F, 1 / p[2]]), li = (0.55 + 0.45 * Math.max(0, (nx * 0.45 + ny * 0.8 + nz * -0.4) / l)) * (1 - Math.min(0.55, P[0][2] / 2600));
      for (let i = 1; i + 1 < S.length; i++) { const p = S[0], q = S[i], r = S[i + 1], D = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1]); if (Math.abs(D) < 1e-6) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(p[0], q[0], r[0]))), x1 = Math.min(W - 1, Math.floor(Math.max(p[0], q[0], r[0]))), y0 = Math.max(0, Math.ceil(Math.min(p[1], q[1], r[1]))), y1 = Math.min(H - 1, Math.floor(Math.max(p[1], q[1], r[1])));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((q[1] - r[1]) * (x - r[0]) + (r[0] - q[0]) * (y - r[1])) / D, v = ((r[1] - p[1]) * (x - r[0]) + (p[0] - r[0]) * (y - r[1])) / D, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; const z = 1 / (u * p[2] + v * q[2] + w * r[2]), k = y * W + x; if (z < zb[k]) { zb[k] = z; px[k * 3] = c[0] * li; px[k * 3 + 1] = c[1] * li; px[k * 3 + 2] = c[2] * li; } } }
    };
    // земля клетками 5 м, вода, дорога, ограды лентой
    const st = 2.5, R0 = 300; for (let x = Math.floor((X - R0) / st) * st; x < X + R0; x += st) for (let z = Math.floor((Z - R0) / st) * st; z < Z + R0; z += st) { const v = (p, q) => [p, hAt(p, q), q], A = v(x, z), B = v(x, z + st), C = v(x + st, z + st), E = v(x + st, z), g = K[kc(x, z) * 4 + 3], c = g > 128 ? [196, 186, 164] : [104, 128, 62]; draw(A, B, C, c, 0); draw(A, C, E, c, 0); }
    { const y = D.sea; for (let x = -10; x < 10; x++) for (let z = -10; z < 10; z++) { const v = (p, q) => [X + p * 80, y, Z + q * 80]; draw(v(x, z), v(x, z + 1), v(x + 1, z + 1), [40, 130, 140], 0); draw(v(x, z), v(x + 1, z + 1), v(x + 1, z), [40, 130, 140], 0); } }
    for (let i = 0; i < N; i++) { const A = F_(i), B = F_((i + 1) % N); if (Math.hypot(A.x - X, A.z - Z) > 700) continue; const P = (f, d, h) => { const y = f.y + f.bank * Math.max(-9, Math.min(9, d)) + (f.fH && d * f.fg > f.fb ? f.fH : 0) + h; return [f.x + f.tz * d, y, f.z - f.tx * d]; }, qd = (d0, d1, e0, e1, h0, h1, c) => { draw(P(A, d0, h0), P(B, e0, h0), P(B, e1, h1), c, 0); draw(P(A, d0, h0), P(B, e1, h1), P(A, d1, h1), c, 0); };
      qd(-7.5, 7.5, -7.5, 7.5, 0.04, 0.04, i % 8 < 4 ? [66, 66, 70] : [74, 74, 78]); for (const sg of [1, -1]) { const w = sg > 0 ? [A.wl, B.wl] : [A.wr, B.wr]; qd(w[0] * sg, w[0] * sg, w[1] * sg, w[1] * sg, 0, 0.9, [210, 205, 190]); }
      const Fk = trk.fk?.[i] && trk.forks[trk.fk[i] - 1]; if (Fk) { const k0 = Fk.C[i], k1 = Fk.C[(i + 1) % N] || k0; qd(k0 - Fk.w, k0 + Fk.w, k1 - Fk.w, k1 + Fk.w, 0.05, 0.05, [90, 80, 74]); }
    }
    const SK = near > 1400 ? near : 700; for (const [Pa, I, C, w, M, tn] of tris) { const cnt = I ? I.length : Pa.length / 3; if (M && Math.hypot(M[12] - X, M[14] - Z) > SK) continue; for (let i = 0; i < cnt; i += 3) { const v = j => { const a = (I ? I[i + j] : i + j) * 3, x = Pa[a], y = Pa[a + 1], z = Pa[a + 2]; return M ? [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]] : [x, y, z]; }, A = v(0); if (Math.abs(A[0] - X) > SK || Math.abs(A[2] - Z) > SK) continue; const c0 = (I ? I[i] : i) * w, c = C ? [C[c0] * (tn ? tn.r : 1), C[c0 + 1] * (tn ? tn.g : 1), C[c0 + 2] * (tn ? tn.b : 1)].map(q => 255 * Math.pow(q / 255, 0.62)) : [255, 90, 220]; draw(A, v(1), v(2), c); } }
    writeFileSync(base + n + '.ppm', Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), Buffer.from(px.buffer)]));
  });
  execFileSync('python', ['-c', 'import sys;from PIL import Image\nfor i in range(int(sys.argv[2])):\n  p=sys.argv[1]+str(i);Image.open(p+".ppm").save(p+".jpg",quality=88)', base, String(shots.length)]);
}
