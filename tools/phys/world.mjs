// Сухой стенд целой карты: настоящие трасса, ограда и предметы (снимок из игры) и настоящая физика, но без картинки и видеокарты.
// Снимок делает check/dump.js: он кладёт check/dump_N.txt. Использование: const S = world(карта)
import fs from 'node:fs';
const G = new URL('../../game/', import.meta.url).href;
globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }) };
globalThis.window = globalThis;
export const T = await import('three'), sim = await import(G + 'sim.js'), solid = await import(G + 'solid.js'), civ = await import(G + 'civphys.js').catch(() => null);
export function world(map, { props = true } = {}) {
  const f = new URL(`../../check/ctdump_${map}.txt`, import.meta.url), txt = fs.readFileSync(f, 'utf8'), D = JSON.parse(JSON.parse(/^\s*("\{\\"map.*\}")\s*$/m.exec(txt)[1]));
  const trk = sim.buildTrack([1, 'les', 'sea', 'red'][map]), N = trk.N, scene = new T.Scene(), geo = new T.BoxGeometry(1, 1, 1), mat = new T.MeshStandardMaterial();
  if (N !== D.N || Math.abs(trk.L - D.L) > 0.01) throw Error('трасса изменилась: сделай новый снимок (check/dump.js)');
  trk.wl.set(D.wl); trk.wr.set(D.wr);
  const M = m => new T.Matrix4().fromArray(m), one = m => { const im = new T.InstancedMesh(geo, mat, 1); im.setMatrixAt(0, m); return [im, 0]; };
  const S = s => { const m = M(s.m); return { k: s.k, i: s.i, u0: s.u0, u1: s.u1, g0: s.g0, g1: s.g1, alt: s.alt && S(s.alt), fx: s.fx, m, ref: one(m) }; };
  const near = (x, z) => { let b = 1e18, q = 0; for (let i = 0; i < N; i += 8) { const d = (trk.x[i] - x) ** 2 + (trk.z[i] - z) ** 2; if (d < b) (b = d), (q = i); } return trk.y[q]; };
  const W = { solid: [], trees: [], hAt: near, treeHide() {}, treeRefs: () => [] };
  if (D.fence) W.fence = { sec: D.fence.sec.map(L => { const a = []; for (const [n, s] of L) a[n] = S(s); return a; }), room: D.fence.room.map(a => Float32Array.from(a)), wall: D.fence.wall?.map(L => { const a = []; for (const [n, x, z, ox, oz] of L) a[n] = { x, z, ox, oz }; return a; }), cut: D.fence.cut.map(b => b.map(L => L.map(S))) };
  if (props) {
    for (const s of D.solid) if (!s.g) { const m = M(s.m); W.solid.push({ k: s.k, m, a: s.a, b: s.b, h: s.h, y0: s.y0, ref: one(m) }); }
    W.trees = D.trees.map(([x, y, z, s, r, k]) => ({ x, y, z, s, r, k, t: 0.5, ix: 0 }));
  }
  const PL = { PL: props ? D.props.map((L, t) => L.map(([x, y, z, a, ob]) => ({ t, x, y, z, a, ob, st: 0, m: new T.Matrix4().makeRotationY(a).setPosition(x, y, z) }))) : [] };
  const SO = new solid.Solids(W, PL, trk, { obs: 1 }, { scene, props() {}, nick() {} });
  const car = () => { const c = new sim.Car(trk); c.me = 1; Object.assign(c, D.P); return c; };
  return { D, trk, W, PL, SO, car, scene };
}
