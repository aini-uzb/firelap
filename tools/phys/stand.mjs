// Сухой стенд: настоящая физика машины и предметов без картинки и без видеокарты. Нужен Node.js. Из корня проекта: node --import ./tools/phys/reg.mjs tools/phys/tolk.mjs 1
const G = new URL('../../game/', import.meta.url).href;
globalThis.document = { createElement: () => ({ getContext: () => null }) };
const T = await import('three'), sim = await import(G + 'sim.js'), { Solids, KIND } = await import(G + 'solid.js');
export const stand = map => {
  const trk = sim.buildTrack(map), N = trk.N, gr = trk.gr, scene = new T.Scene(), solid = [], geo = new T.BoxGeometry(1, 1, 1), mat = new T.MeshStandardMaterial();
  const at = (i, d) => { const j = ((i % N) + N) % N, x = trk.x[j] + trk.tz[j] * d, z = trk.z[j] - trk.tx[j] * d; return new T.Matrix4().makeRotationY(Math.atan2(trk.tx[j], trk.tz[j])).setPosition(x, trk.gy ? trk.gy(x, z) : trk.y[j], z); };
  const W = { solid, trees: [], hAt: (x, z) => { let b = 1e18, y = 0; for (let i = 0; i < N; i += 8) { const q = (trk.x[i] - x) ** 2 + (trk.z[i] - z) ** 2; if (q < b) (b = q), (y = trk.y[i]); } return y; }, spare: [] };
  const add = (k, i, d, o = {}) => { const m = at(i, d), im = new T.InstancedMesh(geo, mat, 1); im.setMatrixAt(0, m); const s = { k, m, ref: [im, 0], ...o }; solid.push(s); return s; };
  // деревья рисовать нечем: даём пустые сетки
  const tb = [0, 1, 2, 3, 4, 5].map(() => [new T.InstancedMesh(geo, mat, 1), new T.InstancedMesh(geo, mat, 1)]);
  W.treeRefs = t => (t ? [[tb[t.k][0], -1], [tb[t.k][1], -1, new T.Color(1, 1, 1)]] : tb.flat().map(o => [o, -1])); W.treeHide = (t, off) => { if (off) { if (t.s) t.s0 = t.s; t.s = 0; } else t.s = t.s0 || t.s; };
  const sec = [[], []], room = [new Float32Array(N).fill(6), new Float32Array(N).fill(6)];
  W.fence = { sec, room, open() {} };
  const fence = (k, a, b) => { for (const sd of [0, 1]) for (let i = a; i < b; i += 2) { const w = gr ? gr.wl[i] : (sd ? trk.wr : trk.wl)[i], s = { k, i, m: at(i + 1, (sd ? -1 : 1) * (w + 0.2)) }, im = new T.InstancedMesh(geo, mat, 1); im.setMatrixAt(0, s.m); s.ref = [im, 0]; sec[sd][i >> 1] = s; } };
  const tree = (k, i, d, s) => { const m = at(i, d).elements, t = { k, x: m[12], z: m[14], y: m[13] - 0.1, s, r: 1, t: 0.5, ix: 0 }; W.trees.push(t); return t; };
  const make = () => { const SO = new Solids(W, { PL: [] }, trk, { obs: 1 }, { scene, props() {}, nick: (o, v, w) => (o.dmg = (o.dmg || 0) + v * w * 0.0007) }); SO.warm(); return SO; };
  return { T, sim, trk, W, add, fence, tree, make, at, KIND, geo, mat, scene };
};
