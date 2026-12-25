// Мелочь на тротуарах для полного режима: урны, конусы, столики, ящики, заграждения, газетные ящики, гидранты, меловые доски, клумбы.
// Размеры прежние (их знает физика: PROP и KIND в solid.js), подробнее только вид. Четвёртое число цвета вершины говорит, из чего кусок: дерево, бетон, резина, листва, железо
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bitMat } from './fence.js';
export { bitMat };
const IRON = 0,
  WOOD = 1,
  CONC = 2,
  RUB = 3,
  LEAF = 4,
  C = new T.Color();
const col = (g, c, k = IRON) => {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    const n = g.attributes.position.count,
      a = new Float32Array(n * 4);
    C.set(c);
    for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b, k / 8], i * 4);
    g.setAttribute('color', new T.BufferAttribute(a, 4));
    return g;
  },
  B = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z),
  cy = (a, b, h, n, x = 0, y = 0, z = 0, o = false) => new T.CylinderGeometry(a, b, h, n, 1, o).translate(x, y, z),
  // труба между двумя точками
  rod = (a, b, r, n = 6) => {
    const u = new T.Vector3(...a),
      v = new T.Vector3(...b),
      l = u.distanceTo(v),
      q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().sub(u).normalize());
    return new T.CylinderGeometry(r, r, l, n).applyMatrix4(new T.Matrix4().compose(u.add(v).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1)));
  },
  ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i)),
  mm = L => mergeGeometries(L);
// профиль [z, y], вытянутый вдоль x от a до b
const prism = (P, a, b) => {
  const s = new T.Shape(P.map(p => new T.Vector2(p[0], p[1])));
  return new T.ExtrudeGeometry(s, { depth: b - a, bevelEnabled: false }).applyMatrix4(new T.Matrix4().makeRotationY(-Math.PI / 2)).translate(b, 0, 0);
};
const bin = () =>
  mm([
    col(cy(0.24, 0.26, 0.06, 16, 0, 0.03, 0), 0x16191b),
    col(cy(0.235, 0.215, 0.7, 16, 0, 0.42, 0), 0x0d0f10),
    ...ring(18, a => col(B(0.062, 0.7, 0.016, 0, 0, 0.262).rotateX(0.03).rotateY(a).translate(0, 0.44, 0), 0x23382c)),
    ...[0.14, 0.76].map(y => col(cy(0.283, 0.279, 0.045, 20, 0, y, 0), 0x1a2a21)),
    ...ring(4, a => col(B(0.03, 0.12, 0.03, Math.cos(a) * 0.24, 0.83, Math.sin(a) * 0.24), 0x16191b)),
    col(cy(0.29, 0.31, 0.03, 20, 0, 0.885, 0), 0x1a2a21),
    col(cy(0.1, 0.285, 0.065, 20, 0, 0.93, 0), 0x23382c),
  ]);
const cone = () => {
  const r = y => 0.155 - ((y - 0.03) / 0.57) * 0.12,
    b = (y0, y1, c, e = 0) => col(cy(r(y1) + e, r(y0) + e, y1 - y0, 18, 0, (y0 + y1) / 2, 0), c, RUB);
  return mm([
    col(B(0.4, 0.028, 0.32, 0, 0.014, 0), 0x17181a, RUB),
    col(B(0.32, 0.028, 0.4, 0, 0.0142, 0), 0x17181a, RUB),
    col(cy(0.165, 0.185, 0.03, 18, 0, 0.042, 0), 0xc8431a, RUB),
    b(0.05, 0.22, 0xc8431a),
    b(0.22, 0.34, 0xd9d6cc, 0.002),
    b(0.34, 0.42, 0xc8431a),
    b(0.42, 0.49, 0xd9d6cc, 0.002),
    b(0.49, 0.6, 0xc8431a),
  ]);
};
const cafe = () => {
  const IR = 0x1d2225,
    n = 8,
    U = [];
  // зонт из восьми полотнищ со свесом, снизу тоже виден
  const pos = [],
    pt = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      b = ((i + 1) / n) * 6.2832,
      m = (a + b) / 2,
      T_ = pt(0, 0, 2.68),
      A = pt(a, 1.18, 2.28),
      D = pt(b, 1.18, 2.28),
      E = pt(m, 1.09, 2.31), // между спицами ткань провисает
      f = (p, q, s) => pos.push(...p, ...q, ...s, ...p.map((v, k) => (k == 1 ? v - 0.012 : v)), ...s.map((v, k) => (k == 1 ? v - 0.012 : v)), ...q.map((v, k) => (k == 1 ? v - 0.012 : v)));
    f(T_, A, E);
    f(T_, E, D);
    const lo = (p, h) => [p[0], p[1] - h, p[2]];
    f(A, lo(A, 0.13), E);
    f(E, lo(A, 0.13), lo(E, 0.16));
    f(E, lo(E, 0.16), D);
    f(D, lo(E, 0.16), lo(D, 0.13));
    U.push(col(rod([0, 2.5, 0], pt(a, 1.15, 2.27), 0.008, 4), IR));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  const chair = [
    col(cy(0.2, 0.195, 0.03, 16, 0, 0.45, 0), 0x7d5f42, WOOD),
    col(cy(0.205, 0.205, 0.016, 16, 0, 0.43, 0), IR),
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => col(rod([a * 0.13, 0.43, b * 0.13], [a * 0.19, 0, b * 0.19], 0.011, 5), IR)),
    ...[-1, 1].map(s => col(rod([0.17, 0.43, s * 0.14], [0.235, 0.88, s * 0.17], 0.012, 5), IR)),
    ...[0.6, 0.72, 0.84].map(y => col(B(0.014, 0.07, 0.36, 0.185 + (y - 0.45) * 0.115, y, 0), 0x7d5f42, WOOD)),
  ];
  return mm([
    col(cy(0.36, 0.36, 0.022, 24, 0, 0.745, 0), 0xc9c3b6, CONC),
    col(cy(0.367, 0.367, 0.014, 24, 0, 0.732, 0), IR),
    col(cy(0.026, 0.03, 2.62, 8, 0, 1.33, 0), 0x2b3033),
    col(cy(0.2, 0.25, 0.05, 18, 0, 0.03, 0), 0x2b3033),
    ...ring(4, a => col(rod([Math.cos(a) * 0.03, 0.3, Math.sin(a) * 0.03], [Math.cos(a) * 0.22, 0.05, Math.sin(a) * 0.22], 0.012, 5), IR)),
    col(g, 0x8a2c24, RUB),
    ...U,
    ...chair.map(q => q.clone().translate(0.55, 0, 0)),
    ...chair.map(q => q.clone().rotateY(Math.PI - 0.35).translate(-0.55, 0, 0.1)),
  ]);
};
const crate = () => {
  const one = (w, h, d, c) => {
    const L = [col(B(w - 0.05, h - 0.03, d - 0.05, 0, h / 2, 0), 0x2a2118, WOOD)],
      n = 4,
      s = (h - 0.02) / n;
    for (let i = 0; i < n; i++) {
      const y = s * (i + 0.5) + 0.01,
        k = [0, 0x050403, 0x0a0806, 0x030201][i];
      for (const e of [-1, 1]) {
        L.push(col(B(w - 0.01, s - 0.018, 0.016, 0, y, e * (d / 2 - 0.014)), c - k, WOOD));
        L.push(col(B(0.016, s - 0.018, d - 0.05, e * (w / 2 - 0.014), y, 0), c - k, WOOD));
      }
      L.push(col(B(w - 0.02, 0.016, d / n - 0.015, 0, h - 0.004, (i - 1.5) * (d / n)), c - k, WOOD));
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) L.push(col(B(0.055, h, 0.012, a * (w / 2 - 0.03), h / 2, b * (d / 2)), 0x6f5539, WOOD));
    return L;
  };
  return mm([...one(0.62, 0.5, 0.5, 0x8d7050), ...one(0.52, 0.4, 0.42, 0x9a7c58).map(g => g.rotateY(0.22).translate(0.03, 0.51, 0.01))]);
};
const barrier = () => {
  const P = (k = 0) => [[-0.17 + k, 0], [0.17 - k, 0], [0.17 - k, 0.13], [0.1 - k, 0.24], [0.075 - k, 0.73], [0.055 - k, 0.775], [-0.055 + k, 0.775], [-0.075 + k, 0.73], [-0.1 + k, 0.24], [-0.17 + k, 0.13]];
  return mm([
    ...[[-0.75, -0.26, 0xb8331f], [-0.24, 0.24, 0xd3d0c6], [0.26, 0.75, 0xb8331f]].map(([a, b, c]) => col(prism(P(), a, b), c, RUB)),
    col(prism(P(0.012), -0.74, 0.74), 0x5c5a55, RUB),
    ...[-0.42, 0.42].flatMap(x => [-1, 1].map(s => col(B(0.2, 0.07, 0.01, x, 0.05, s * 0.168), 0x1b1b1b, RUB))),
    ...[-0.5, 0, 0.5].map(x => col(cy(0.03, 0.03, 0.03, 10, x, 0.785, 0), 0x35383a, RUB)),
  ]);
};
const news = () =>
  mm([
    col(prism([[-0.21, 0.4], [0.2, 0.4], [0.2, 0.98], [0.1, 1.08], [-0.21, 1.08]], -0.25, 0.25), 0x1c4a7c),
    col(B(0.42, 0.36, 0.012, 0, 0.75, 0.202), 0x10151a),
    col(B(0.36, 0.3, 0.012, 0, 0.75, 0.206), 0xb9b7ac, CONC),
    ...[0.84, 0.79, 0.74, 0.7, 0.66].map((y, i) => col(B(i ? 0.3 - (i % 2) * 0.06 : 0.33, i ? 0.014 : 0.04, 0.012, i ? -0.01 * i : 0, y, 0.208), 0x23272a)),
    col(B(0.46, 0.03, 0.03, 0, 0.55, 0.212), 0xa7adb1),
    col(B(0.1, 0.13, 0.05, 0.17, 1.03, 0.13), 0x8f969b),
    col(cy(0.05, 0.05, 0.38, 10, 0, 0.21, 0), 0x1a1d20),
    col(B(0.4, 0.025, 0.36, 0, 0.0125, 0), 0x1a1d20),
  ]);
const hydrant = () => {
  const R = 0xa32a1f,
    D = 0x86231a,
    cap = (r, l) => [col(cy(r, r, l, 12).rotateZ(-Math.PI / 2).translate(0.09 + l / 2, 0, 0), D), col(cy(r * 1.22, r * 1.22, 0.035, 12).rotateZ(-Math.PI / 2).translate(0.1 + l, 0, 0), 0xb7b2a6), col(cy(0.02, 0.02, 0.035, 5).rotateZ(-Math.PI / 2).translate(0.13 + l, 0, 0), 0xb7b2a6)];
  return mm([
    col(cy(0.165, 0.17, 0.035, 18, 0, 0.018, 0), D),
    ...ring(6, a => col(cy(0.016, 0.016, 0.03, 6, Math.cos(a) * 0.14, 0.048, Math.sin(a) * 0.14), 0x6b675f)),
    col(cy(0.098, 0.112, 0.38, 18, 0, 0.22, 0), R),
    ...[0.125, 0.41].map(y => col(cy(0.132, 0.132, 0.03, 18, 0, y, 0), D)),
    col(cy(0.108, 0.1, 0.2, 18, 0, 0.52, 0), R),
    col(cy(0.13, 0.13, 0.026, 18, 0, 0.625, 0), D),
    col(new T.SphereGeometry(0.108, 18, 8, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.95, 1).translate(0, 0.635, 0), R),
    col(cy(0.028, 0.03, 0.05, 5, 0, 0.755, 0), 0xb7b2a6),
    ...cap(0.042, 0.03).map(g => g.translate(0, 0.52, 0)),
    ...cap(0.042, 0.03).map(g => g.rotateY(Math.PI).translate(0, 0.52, 0)),
    ...cap(0.062, 0.035).map(g => g.rotateY(-Math.PI / 2).translate(0, 0.49, 0)),
  ]);
};
export const board = () => {
  const one = s => {
    const L = [
      ...[-0.285, 0.285].map(x => col(B(0.045, 1.08, 0.028, x, 0.54, 0), 0x6b4d32, WOOD)),
      ...[0.2, 1.05].map(y => col(B(0.56, 0.05, 0.026, 0, y, 0), 0x6b4d32, WOOD)),
      col(B(0.54, 0.82, 0.012, 0, 0.62, 0), 0x15191a, CONC),
      // мел: заголовок и строчки
      ...[[0.92, 0.3, 0.035], [0.86, 0.18, 0.012], [0.77, 0.38, 0.016], [0.71, 0.32, 0.016], [0.65, 0.4, 0.016], [0.59, 0.26, 0.016], [0.46, 0.22, 0.05]].map(([y, w, h]) => col(B(w, h, 0.003, 0, y, s * 0.0075), 0xb9b8ae, CONC)),
    ];
    return L.map(g => g.applyMatrix4(new T.Matrix4().makeRotationX(-s * 0.13).setPosition(0, 0, s * 0.15)));
  };
  return mm([...one(1), ...one(-1), col(B(0.02, 0.02, 0.2, 0, 0.4, 0), 0x2a2d2f)]);
};
// восемь видов по порядку PROP: урна, конус, столик, ящики, заграждение, газетный ящик, гидрант, меловая доска
export const props = () => [bin(), cone(), cafe(), crate(), barrier(), news(), hydrant(), board()];
// клумба: бетонная кадка, земля, листья и цветы
export function planter(R) {
  const L = [
      col(prism([[-0.27, 0], [0.27, 0], [0.31, 0.5], [-0.31, 0.5]], -0.86, 0.86), 0x8a857a, CONC),
      col(B(1.84, 0.07, 0.7, 0, 0.5, 0), 0x9b958a, CONC),
      col(B(1.68, 0.02, 0.54, 0, 0.541, 0), 0x1d150e, CONC),
    ],
    pos = [],
    nor = [],
    cc = [],
    V = (...a) => new T.Vector3(...a),
    quad = (o, u, v, w, c, n) => {
      // листок ромбом: от o по u длиной, шириной w вдоль v; виден с обеих сторон
      const a = o,
        b = o.clone().addScaledVector(u, 0.5).addScaledVector(v, w),
        d = o.clone().addScaledVector(u, 0.5).addScaledVector(v, -w),
        e = o.clone().add(u);
      for (const t of [[a, b, e], [a, e, d], [a, e, b], [a, d, e]])
        for (const p of t) {
          pos.push(p.x, p.y, p.z);
          nor.push(n.x, n.y, n.z);
          const k = p === a ? 0.45 : p === e ? 1.1 : 0.85;
          cc.push(c.r * k, c.g * k, c.b * k, LEAF / 8);
        }
    };
  const GR = [0x3c5c26, 0x4c6d2e, 0x2e4c22, 0x5b7434].map(c => new T.Color(c)),
    FL = [0xb03a34, 0xd9a43a, 0xd8d2de, 0x9a4a78].map(c => new T.Color(c));
  for (let i = 0; i < 34; i++) {
    const x = (R() - 0.5) * 1.52,
      z = (R() - 0.5) * 0.4,
      h = 0.1 + R() * 0.12,
      bl = i % 2 == 0;
    for (let k = 0; k < 6; k++) {
      const a = (k + R()) * 1.047,
        u = V(Math.cos(a), 0.55 + R() * 0.8, Math.sin(a)).normalize().multiplyScalar(h * (0.8 + R() * 0.5)),
        v = V(-Math.sin(a), 0, Math.cos(a));
      quad(V(x, 0.545, z), u, v, 0.022 + R() * 0.014, GR[(i + k) % 4], V(Math.cos(a) * 0.5, 0.86, Math.sin(a) * 0.5));
    }
    if (bl) {
      const y = 0.55 + h + 0.03,
        c = FL[((x + 0.8) * 2.5) | 0] || FL[0]; // цвет меняется пятнами вдоль кадки
      quad(V(x, 0.545, z), V(0.005, h + 0.03, 0), V(1, 0, 0), 0.006, GR[0], V(0, 1, 0));
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047 + R() * 0.3;
        quad(V(x, y, z), V(Math.cos(a) * 0.055, 0.034, Math.sin(a) * 0.055), V(-Math.sin(a), 0, Math.cos(a)), 0.03, c, V(Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3));
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(cc, 4));
  return mm([...L, g]);
}
