// Вторая дорога развилки в мире: лента асфальта, остров с бетонной оградой, круглый нос с жёлтым щитом, зелень на острове. Числа в forks.js
import * as T from 'three';
import { fx } from './gfx.js';
import { OFF } from './rails.js';
import { E1, E2 } from './forks.js';
import { HALF, groundY, rng } from './sim.js';
import { K } from './block.js';
import { road } from './tunnel.js';
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
// края острова в точке i: от и до, метров вбок в сторону развилки
const span = (F, i) => [HALF + E1, F.C[i] * F.sg - F.w - E2];
// какая трава в клетке: d метров от середины главной, lf слева ли. null: здесь развилки нет
export function forkGrass(trk, i, d, lf) {
  const q = trk.fk?.[i];
  if (!q) return null;
  const F = trk.forks[q - 1];
  if ((F.sg > 0) != lf) return null;
  const [a, b] = span(F, i),
    k = F.C[i] * F.sg;
  if (d < HALF + 1.6 || Math.abs(d - k) < F.w + 1.3) return 0;
  return b - a > 3 && d > a + 0.6 && d < b - 0.6 ? 0.8 : 0.3;
}
// деревья и кусты острова: крона не нависает над дорогой ниже грузовика, ствол дальше двух метров от ограды
export function forkTrees(trk, hAt) {
  const L = [];
  for (const F of trk.forks || []) {
    const R = rng(71 + F.id * 13);
    let last = -99;
    for (let k = F.i0; k < F.i1; k++) {
      const i = (F.I + k) % trk.N,
        [a, b] = span(F, i),
        w = b - a - (F.H[i] ? 3 : 0), // у стенки в два уровня деревьев нет
        put = (e, t, s) => {
          const d = (a + e) * F.sg,
            x = trk.x[i] + trk.tz[i] * d,
            z = trk.z[i] - trk.tx[i] * d;
          if (hAt(x, z) > trk.land.sea + 1) L.push({ x, z, k: t, s });
        };
      if (!trk.solidAt(i * trk.ds)) continue;
      const Z = trk.zone(i * trk.ds);
      if (w > 9 && (k - last) * trk.ds > 11 + R() * 9) {
        last = k;
        put(4 + R() * (w - 8), Z.t[(R() * Z.t.length) | 0], 0.6 + R() * 0.3);
      }
      if (w > 3.4 && R() < 0.24) put(1.5 + R() * (w - 3), R() < 0.6 ? 6 : 7, 0.55 + R() * 0.45);
    }
  }
  return L;
}
// дорога, ограда острова и нос. strip режет ленту по кускам, isl сюда складываются секции ограды
export function forkRoad({ trk, F: P, strip, MT, add, at }) {
  const { N, ds } = trk,
    U = [-1, -0.8, -0.55, -0.27, 0, 0.27, 0.55, 0.8, 1],
    isl = [],
    V = (x, y, z) => new T.Vector3(x, y, z),
    Y = V(0, 1, 0),
    cap = [],
    board = [];
  for (const F of trk.forks || []) {
    const w = F.w * (1 + 0.25 / HALF),
      sc = HALF / F.w,
      E = HALF - 0.1;
    strip(
      (f, i) => {
        if (trk.fk[i] - 1 != F.id) return U.map((_, j) => j);
        const c = F.C[i];
        return U.map(u => (F.sg > 0 ? Math.max(c + u * w, E) : Math.min(c + u * w, -E)));
      },
      (f, d) => f.y + f.bank * cl(d, -9, 9) + (f.fH || 0) + 0.03,
      (f, d, s, i) => [(d - F.C[i]) * sc, s, F.line[i] * sc, cl((F.v[i] - F.v[(i + 6) % N]) / 6, 0, 1)],
      q => {
        const g = i => trk.fk[i % N] - 1 == F.id && F.C[i % N] * F.sg + F.w > E;
        return g(q) && g(q + 1);
      },
      MT.road,
      0,
      2000,
    );
    // ограда: бетонные блоки лицом к своей дороге с обеих сторон острова
    for (let k = F.i0; k + 2 <= F.i1; k += 2)
      for (const e of [0, 1]) {
        const p = q => {
            const i = (F.I + q) % N,
              f = P[i],
              [a, b] = span(F, i),
              d = (e ? b - OFF.conc : a + OFF.conc) * F.sg;
            return V(f.x + f.tz * d, groundY(f, d), f.z - f.tx * d);
          },
          sd = e ? -F.sg : F.sg,
          a = p(k),
          b = p(k + 2),
          c = V().addVectors(a, b).multiplyScalar(0.5),
          t = V().subVectors(b, a),
          l = t.length();
        t.normalize();
        const x = V().crossVectors(Y, t).normalize(),
          u = V().crossVectors(t, x);
        isl.push({ k: 'conc', i: (F.I + k) % N, m: new T.Matrix4().makeBasis(x.multiplyScalar(sd), u, t.multiplyScalar((sd * l) / 4)).setPosition(c), lk: [] });
      }
    // нос: полукруглый бетонный торец с обеих сторон, на въезде жёлто-чёрный щит
    for (const e of [0, 1]) {
      const k = e ? F.i0 + ((F.i1 - F.i0) >> 1) * 2 : F.i0,
        i = (F.I + k) % N,
        [a, b] = span(F, i),
        r = Math.max(0.35, (b - a) / 2 - 0.09),
        g = new T.CylinderGeometry(r, r + 0.13, 1.07, 14, 1, false, e ? -Math.PI / 2 : Math.PI / 2, Math.PI);
      cap.push(g.translate(0, 0.535, 0).applyMatrix4(at(i, ((a + b) / 2) * F.sg)));
      if (e) continue;
      let q = F.i0;
      while (q < F.i1 && span(F, (F.I + q) % N)[1] - HALF - E1 < 2.5) q++;
      const j = (F.I + q) % N,
        [c, d] = span(F, j);
      board.push([at(j, ((c + d) / 2) * F.sg)]);
    }
  }
  if (cap.length) {
    const cm = fx(new T.MeshStandardMaterial({ color: 0x9a958b, roughness: 0.9 }), { key: 'std' });
    for (const g of cap) add(new T.Mesh(g, cm), 1, 1);
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#f0b400';
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#15140f';
    // стрелы в обе стороны от середины
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const X = 128 + s * (18 + i * 40);
        x.beginPath();
        x.moveTo(X + s * 20, 128);
        x.lineTo(X - s * 6, 22);
        x.lineTo(X + s * 14, 22);
        x.lineTo(X + s * 40, 128);
        x.lineTo(X + s * 14, 234);
        x.lineTo(X - s * 6, 234);
        x.closePath();
        x.fill();
      }
    x.strokeStyle = '#15140f';
    x.lineWidth = 10;
    x.strokeRect(5, 5, 246, 246);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    const bm = fx(new T.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0x3a2c00, emissiveMap: t })),
      pm = fx(new T.MeshStandardMaterial({ color: 0x6f777d, roughness: 0.5, metalness: 0.6 }));
    for (const [m] of board) {
      add(new T.Mesh(new T.PlaneGeometry(1.7, 1.7).rotateY(Math.PI).translate(0, 2.05, -0.06).applyMatrix4(m), bm), 1, 1);
      add(new T.Mesh(new T.BoxGeometry(1.74, 1.74, 0.05).translate(0, 2.05, -0.02).applyMatrix4(m), pm), 1, 1);
      for (const s of [-0.6, 0.6]) add(new T.Mesh(new T.BoxGeometry(0.09, 2.3, 0.09).translate(s, 1.15, 0.05).applyMatrix4(m), pm), 1, 1);
    }
  }
  return isl;
}


// подпорная стенка развилки в два уровня: стоит на острове сразу за оградой второй дороги, сверху плита и светящаяся нить
export function forkWalls(B, trk, D) {
  const { fr, Q, here } = road(B, trk),
    lit = !!D.lamp;
  for (const F of trk.forks) {
    if (!F.h) continue;
    for (let k = F.i0; k < F.i1; k += 2) {
      const s0 = (F.I + k) * trk.ds,
        s1 = s0 + 2 * trk.ds,
        a = fr(s0),
        b = fr(s1);
      if (Math.abs(a.fH || 0) < 0.12 && Math.abs(b.fH || 0) < 0.12) continue;
      const f = here(s0),
        out = F.h < 0 ? 1 : -1, // нижняя дорога видит стенку снаружи, у верхней она смотрит на главную
        P = (q, e, y) => {
          const d = (q.fb + e) * F.sg;
          return [q.x + q.tz * d, q.y + q.bank * 9 * F.sg + y, q.z - q.tx * d];
        },
        lo = q => Math.min(0, q.fH || 0) - 0.5,
        hi = q => Math.max(0, q.fH || 0) + 0.14,
        w = out * 0.05,
        N = [f.tz * F.sg * out, 0, -f.tx * F.sg * out];
      Q(P(a, w, lo(a)), P(b, w, lo(b)), P(b, w, hi(b)), P(a, w, hi(a)), N, 0xb9ad98, K.STN);
      Q(P(a, out * 0.14, hi(a)), P(b, out * 0.14, hi(b)), P(b, -out * 0.5, hi(b)), P(a, -out * 0.5, hi(a)), [0, 1, 0], 0xd6ccb8, K.STN);
      Q(P(a, out * 0.14, hi(a) - 0.22), P(b, out * 0.14, hi(b) - 0.22), P(b, out * 0.14, hi(b)), P(a, out * 0.14, hi(a)), N, 0xd6ccb8, K.STN);
      if (lit) Q(P(a, out * 0.08, hi(a) - 0.42), P(b, out * 0.08, hi(b) - 0.42), P(b, out * 0.08, hi(b) - 0.32), P(a, out * 0.08, hi(a) - 0.32), N, 0xffb45a, K.NEO);
    }
  }
}
