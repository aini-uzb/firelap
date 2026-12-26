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
const upAt = (x, z) => { const a = hAt(x - 3, z) - hAt(x + 3, z), b = hAt(x, z - 3) - hAt(x, z + 3); return 6 / Math.hypot(a, 6, b); };
trk.gals = (D.galleries || []).map(([a, p, b, q]) => ({ s0: trk.vs[a] + p, len: trk.vs[b] + q - trk.vs[a] - p }));
const K = new Uint8Array(KW * KH * 4), clear = [], t0 = performance.now();
const P = hamlet.plan({ D, trk, F, hAt, dAt, farD, upAt, L, ds, N, SEA: D.sea, clear, K, kc, vine: new Uint8Array(KW * KH), KW, KH, kx, kz, zone: trk.zone, R: rng(911) });
const cnt = {}; P.S.forEach(e => (cnt[e.t] = (cnt[e.t] || 0) + 1));
console.log(id, 'план', Math.round(performance.now() - t0), 'мс', JSON.stringify(cnt), Object.fromEntries(Object.entries(P.X || {}).filter(([, v]) => v?.length != null).map(([k, v]) => [k, v.length])));
// стоит ли что-то на дороге
let bad = 0;
for (const e of P.S) { if (e.t == '-') continue; for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) { const s = Math.sin(e.ry), c = Math.cos(e.ry), x = e.x + c * e.a * u + s * e.b * v, z = e.z - s * e.a * u + c * e.b * v, d = dAt(x, z), n = Math.abs(G.near(x, z)) - 1; if (n >= 0 && d < Math.max(trk.wl[n], trk.wr[n]) + 0.5) { const lf = (x - trk.x[n]) * trk.tz[n] - (z - trk.z[n]) * trk.tx[n] > 0; if (d < (lf ? trk.wl[n] : trk.wr[n]) + 0.5) { bad++; console.log('НА ДОРОГЕ', e.t, Math.round(n * ds), d.toFixed(1)); u = v = 9; } } } }
let tri = 0, inst = 0, m = 0; const solid = [], cells = [], geo = [];
const add = o => { o.updateMatrix(); const g = o.geometry; geo.push(o); return o; };
const split = (g, mat, M) => { inst += (g.index.count / 3) * M.length; m++; return M.map(() => ({})); };
const t1 = performance.now();
hamlet({ S: new T.Group(), add, inst: split, split, cells, trk, F, G, A: { street: null, noise: null, trees: [] }, Q: {}, D, MT: new Proxy({}, { get: (t, k) => (k == 'ground' || k == 'grass' ? () => new T.MeshStandardMaterial() : new T.MeshStandardMaterial()) }), at: () => {}, solid, hAt, dAt, farD, upAt, BR: [], plan: P, zone: trk.zone, K, kc, conc: new T.MeshStandardMaterial() });
for (const o of geo) { const q = o.geometry.index?.count / 3 || 2; tri += q; if (o.userData.lod != null) (cnt['слой' + o.userData.lod] = (cnt['слой' + o.userData.lod] || 0) + q); let b = 0; for (const v of o.geometry.attributes.position.array) if (!(Math.abs(v) < 1e5)) b++; if (b) console.log('КРИВЫЕ ЧИСЛА', b); }
console.log('сетки', geo.length, 'треугольников', Math.round(tri), 'слои', JSON.stringify(Object.fromEntries(Object.entries(cnt).filter(([k]) => k[0] == 'с'))), 'в списках', Math.round(inst), 'твёрдых', solid.length, 'за', Math.round(performance.now() - t1), 'мс', bad ? 'НА ДОРОГЕ ' + bad : 'дорога чистая');
if (out) writeFileSync(out, JSON.stringify({ mid: D.mid, size: D.size, road: Array.from({ length: N }, (_, i) => [trk.x[i], trk.z[i], trk.wl[i], trk.wr[i]].map(v => +v.toFixed(1))), S: P.S.map(e => [e.t, e.x, e.z, e.ry, e.a, e.b]), trees: P.trees?.map(t => [t.x, t.z]) || [], X: P.X }));
