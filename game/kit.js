// Обвес для мастерской: спойлеры, губы, пороги, диффузоры, капоты, крыша, выхлоп и новые диски.
// Всё ставится лучом точно на кузов, поэтому подходит любой машине и отлетает вместе со своей панелью
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fits } from './parts.js';
const Y = Math.PI,
  ln = (a, b, t) => a + (b - a) * t;
export const RIM2 = [
  ['spD', 'Звезда'],
  ['spE', 'Сетка'],
  ['spF', 'Монета'],
  ['spG', 'Лопасти'],
  ['spH', 'Двойной луч'],
  ['spI', 'Турбо-диск'],
  ['spJ', 'Шесть лучей'],
  ['spK', 'Клинки'],
  ['spN', 'Соты'],
  ['spO', 'Стальной штамп'],
];
// ---------- геометрия
const mk = (P, I) => {
  let g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  return g;
};
const AF = [
  [0, 0],
  [0.02, 0.032],
  [0.06, 0.06],
  [0.14, 0.09],
  [0.27, 0.104],
  [0.42, 0.1],
  [0.6, 0.082],
  [0.8, 0.048],
  [1, 0.004],
  [0.8, 0.02],
  [0.6, 0.03],
  [0.4, 0.028],
  [0.22, 0.01],
  [0.1, -0.012],
  [0.03, -0.016],
];
// крыло: полуразмах, высота, z передней кромки, хорда, угол, изгиб краёв, стреловидность
export function foil(half, y, z, ch, a, arc = 0, sw = 0, n = 26, x0 = 0) {
  const P = [],
    I = [],
    m = AF.length,
    c = Math.cos(a),
    s = Math.sin(a);
  for (let i = 0; i <= n; i++) {
    const x = x0 ? ln(x0, half, i / n) : ln(-half, half, i / n),
      t = Math.abs(x) / Math.abs(half);
    for (const [u, v] of AF) P.push(x, y + v * ch * c + u * ch * s + arc * t * t, z - u * ch * c + v * ch * s - sw * t);
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const o = i * m + j,
        q = i * m + ((j + 1) % m);
      I.push(o, o + m, q, q, o + m, q + m);
    }
  for (const [e, f] of [
    [0, 1],
    [n, 0],
  ])
    for (let j = 1; j < m - 1; j++) f ? I.push(e * m, e * m + j, e * m + j + 1) : I.push(e * m, e * m + j + 1, e * m + j);
  let g = mk(P, I);
  if ((x0 ? half - x0 : 1) < 0) {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 9)
      for (let k = 0; k < 3; k++) {
        const t = p[i + 3 + k];
        p[i + 3 + k] = p[i + 6 + k];
        p[i + 6 + k] = t;
      }
  }
  g.computeVertexNormals();
  // сгладить вдоль профиля: нормаль зависит только от места на профиле
  return smooth(g, 42);
}
function smooth(g, deg) {
  const p = g.attributes.position.array,
    n = p.length / 3,
    M = new Map(),
    N = g.attributes.normal.array.slice(),
    c = Math.cos(deg / 57.3),
    K = i => Math.round(p[i * 3] * 2e3) + ',' + Math.round(p[i * 3 + 1] * 2e3) + ',' + Math.round(p[i * 3 + 2] * 2e3);
  for (let i = 0; i < n; i++) {
    const k = K(i);
    (M.get(k) || M.set(k, []).get(k)).push(i);
  }
  const O = g.attributes.normal.array;
  for (const L of M.values())
    for (const i of L) {
      let x = 0,
        y = 0,
        z = 0;
      for (const j of L)
        if (N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2] > c) {
          x += N[j * 3];
          y += N[j * 3 + 1];
          z += N[j * 3 + 2];
        }
      const l = Math.hypot(x, y, z) || 1;
      O[i * 3] = x / l;
      O[i * 3 + 1] = y / l;
      O[i * 3 + 2] = z / l;
    }
  return g;
}
// пластина: контур (z,y), толщина по x, кромка со скосом
export function plate(pts, x, w = 0.012) {
  const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
  const g = new T.ExtrudeGeometry(s, {
    depth: w,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
    curveSegments: 4,
  });
  g.deleteAttribute('uv');
  g.translate(0, 0, -w / 2);
  const P = g.attributes.position,
    N = g.attributes.normal;
  for (const A of [P, N])
    for (let i = 0; i < A.count; i++) {
      const a = A.getX(i),
        b = A.getY(i),
        c = A.getZ(i);
      A.setXYZ(i, -c + (A === P ? x : 0), b, a);
    }
  return g.index ? g.toNonIndexed() : g;
}
const box = (w, h, d, x, y, z, rx = 0, rz = 0) => {
  const g = new T.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z).toNonIndexed();
  g.deleteAttribute('uv');
  return g;
};
const cyl = (a, b, l, x, y, z, ax = 'z', n = 22, open = false) => {
  const g = new T.CylinderGeometry(a, b, l, n, 1, open);
  if (ax == 'z') g.rotateX(Y / 2);
  if (ax == 'x') g.rotateZ(Y / 2);
  g.translate(x, y, z);
  const q = g.toNonIndexed();
  q.deleteAttribute('uv');
  return q;
};
const rod = (a, b, r, n = 8) => {
  const A = new T.Vector3(...a),
    B = new T.Vector3(...b),
    d = B.clone().sub(A),
    g = new T.CylinderGeometry(r, r, d.length(), n)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()))
      .translate(...A.add(B).multiplyScalar(0.5).toArray())
      .toNonIndexed();
  g.deleteAttribute('uv');
  return g;
};
const lathe = (pts, x, y, z, ax = 'z', n = 26) => {
  const g = new T.LatheGeometry(
    pts.map(p => new T.Vector2(p[0], p[1])),
    n,
  );
  if (ax == 'z') g.rotateX(-Y / 2);
  const q = g.translate(x, y, z).toNonIndexed();
  q.deleteAttribute('uv');
  return q;
};
// ---------- диски: ось x, наружу +x, радиус обода .262
export function rims(scene) {
  const r0 = 0.262,
    sp = (a0, a1, w0, w1, xh, th = 0.028, dish = 0.055, r1 = 0.04, n = 9) => {
      const P = [],
        I = [];
      for (let k = 0; k <= n; k++) {
        const t = k / n,
          r = ln(r1, r0 - 0.02, t),
          a = ln(a0, a1, Math.pow(t, 1.2)),
          x = xh + dish * t * t + 0.01 * Math.sin(t * Y),
          w = ln(w0, w1, t) * (1 - 0.22 * Math.sin(Y * t)),
          c = Math.cos(a),
          s = Math.sin(a);
        for (const [p, q] of [
          [-0.5, -1],
          [-0.36, 0],
          [0.36, 0],
          [0.5, -1],
        ])
          P.push(x + q * th, r * c - s * p * w, r * s + c * p * w);
      }
      for (let k = 0; k < n; k++)
        for (let j = 0; j < 4; j++) {
          const o = k * 4 + j,
            q = k * 4 + ((j + 1) % 4);
          I.push(o, q, o + 4, q, q + 4, o + 4);
        }
      let g = mk(P, I);
      const p = g.attributes.position.array,
        N = g.attributes.normal.array;
      let f = 0;
      for (let i = 0; i < p.length; i += 9) f += N[i] * (p[i] - xh + 0.02);
      if (f < 0) {
        for (let i = 0; i < p.length; i += 9)
          for (let k = 0; k < 3; k++) {
            const t = p[i + 3 + k];
            p[i + 3 + k] = p[i + 6 + k];
            p[i + 6 + k] = t;
          }
        g.computeVertexNormals();
      }
      return g;
    },
    ring = (a, b, x, w = 0.012) => {
      const g = new T.LatheGeometry(
        [
          [a, x - w],
          [a, x],
          [b, x + 0.004],
          [b, x - w],
          [a, x - w],
        ].map(p => new T.Vector2(p[0], p[1])),
        48,
      )
        .rotateZ(-Y / 2)
        .toNonIndexed();
      g.deleteAttribute('uv');
      g.computeVertexNormals();
      return g;
    },
    hub = (r, x) => cyl(r * 0.82, r, 0.05, x - 0.012, 0, 0, 'x', 26),
    nut = x =>
      [0, 1, 2, 3, 4].map(k => {
        const a = k * 1.2566 + 0.63;
        return cyl(0.0085, 0.0085, 0.016, x, 0.056 * Math.cos(a), 0.056 * Math.sin(a), 'x', 6);
      }),
    R = (n, f) => Array.from({ length: n }, (_, k) => f((k * 2 * Y) / n, k)).flat();
  const D = {
    spD: [R(5, a => [sp(a, a, 0.12, 0.034, 0.056, 0.034)]), R(5, a => [sp(a + 0.628, a + 0.628, 0.02, 0.02, 0.04)]), nut(0.066)],
    spE: [
      R(14, a => [sp(a, a + 0.42, 0.02, 0.018, 0.046, 0.018), sp(a, a - 0.42, 0.02, 0.018, 0.046, 0.018)]),
      [ring(0.225, 0.246, 0.094)],
      nut(0.066),
    ],
    spF: [R(20, a => [sp(a, a, 0.012, 0.03, 0.05, 0.016, 0.05)]).concat([ring(0.04, 0.1, 0.058)]), [ring(0.232, 0.246, 0.098)], nut(0.07)],
    spG: [
      R(7, a => [sp(a, a + 0.55, 0.05, 0.12, 0.05, 0.018, 0.052)]),
      R(7, a => [sp(a + 0.45, a + 0.95, 0.012, 0.014, 0.04)]),
      nut(0.066),
    ],
    spH: [
      R(6, a => [sp(a - 0.1, a - 0.1, 0.022, 0.026, 0.054), sp(a + 0.1, a + 0.1, 0.022, 0.026, 0.054)]),
      R(6, a => [sp(a + 0.52, a + 0.52, 0.016, 0.018, 0.04)]),
      nut(0.066),
    ],
    spI: [
      [ring(0.05, 0.236, 0.08, 0.01)].concat(R(16, a => [sp(a, a + 0.1, 0.008, 0.034, 0.066, 0.02, 0.03, 0.12)])),
      [ring(0.232, 0.244, 0.09)],
      nut(0.08),
    ],
    spJ: [R(6, a => [sp(a, a, 0.056, 0.062, 0.052, 0.036)]), R(6, a => [sp(a + 0.5236, a + 0.5236, 0.02, 0.034, 0.034)]), nut(0.066)],
    spK: [
      R(10, (a, k) => [sp(a, a + (k % 2 ? 0.22 : 0.05), k % 2 ? 0.024 : 0.044, k % 2 ? 0.014 : 0.024, k % 2 ? 0.044 : 0.056)]),
      R(10, a => [sp(a + 0.31, a + 0.31, 0.008, 0.01, 0.036)]),
      nut(0.066),
    ],
    spN: [
      R(12, a => [
        sp(a, a + 0.2618, 0.018, 0.018, 0.05, 0.018, 0.03, 0.04),
        sp(a, a - 0.2618, 0.018, 0.018, 0.05, 0.018, 0.03, 0.04),
        sp(a + 0.1309, a + 0.1309, 0.014, 0.022, 0.06, 0.018, 0.04, 0.15),
      ]),
      [ring(0.14, 0.152, 0.07)],
      nut(0.066),
    ],
    spO: [
      [ring(0.048, 0.15, 0.06), ring(0.15, 0.244, 0.076, 0.008)].concat(R(8, a => [sp(a, a, 0.05, 0.06, 0.064, 0.012, 0.026, 0.14)])),
      [ring(0.06, 0.075, 0.066)],
      nut(0.07),
    ],
  };
  for (const k in D) {
    const [a, b, c] = D[k].map(L => smooth(mergeGeometries(L), 35)),
      h = smooth(hub(0.05, 0.07), 40),
      A = mergeGeometries([a, h]);
    const id = g => {
      const n = g.attributes.position.count,
        i = new Uint32Array(n);
      for (let q = 0; q < n; q++) i[q] = q;
      g.setIndex(new T.BufferAttribute(i, 1));
      return g;
    };
    for (const l of [0, 1])
      for (const [m, g] of [
        ['rim', A],
        ['rim2', b],
        ['nut', c],
      ]) {
        if (l && m == 'nut') continue;
        const o = new T.Mesh(id(g.clone()));
        o.name = `L${l}_${k}_${m}`;
        scene.add(o);
      }
  }
}
// ---------- примерить
// Настоящие машины: детали сделаны в Blender отдельно под каждый кузов (tools/blender/kit_real.py), здесь их только ставят на место
const KITP = { sp: 'w', sl: 'b', sk: 0, df: 'u', hd: 'h', rf: 0, ar: 0, ex: 'u' };
// что стоит на крышке мотора или багажника: сорвало крышку, улетело и оно
const LID = { A: 'sp2 sp3', G: 'sp15', C: 'sp3 sp4 sp5 sp6 sp7 sp13 rf10', W: 'sp2 sp3 sp4 sp15', X: 'sp2 sp3 sp4 sp6 sp15', L: 'rf10' };
for (const k in LID) LID[k] = new Set(LID[k].split(' '));
export function dressReal(V, s, Mt) {
  for (const o of V.xt || []) o.parent?.remove(o);
  V.xt = [];
  const id = V.X ? V.cfg.id : V.mid;
  if (V.X) {
    // заводское крыло новой машины: своё поставили, оно снимается целиком, выбрали «Заводской», вернулось
    V.fw ||= V.pn.w ? [...V.pn.w.in.children] : [];
    if (V.fw.length) for (const o of V.fw) s.sp && fits(id, 'sp', s.sp) ? o.parent?.remove(o) : o.parent || V.pan('w').add(o);
  }
  if (V.pn.w && !V.pn.w.in.children.length) {
    V.pn.w.g.parent?.remove(V.pn.w.g);
    delete V.pn.w;
  }
  const col = [null, V.p1, null, V.xm][s.xm ?? 0];
  for (const key in KITP) {
    // чего у машины нет в продаже (старое сохранение, друг со старой версией), того на ней и не видно: стоит штатное
    const L = s[key] && fits(id, key, s[key]) ? (V.X ? V.X.kit.get(key + s[key]) : V.constructor.kits.get(id + '_' + key + s[key])) : null;
    if (!L) continue;
    // деталь стоит на той же панели, что и под ней: оторвало бампер, улетела и губа
    const p = V.pn.t && (LID[id]?.has(key + s[key]) || (key == 'sp' && V.X && V.g.lid)) ? 't' : KITP[key],
      to = p == 'w' ? V.pan('w') : (p && V.pn[p]?.in) || V.body;
    for (const [c, n] of L) {
      const g = n.geometry,
        m = c == 'k' ? col || V.mtl(s.xm == 2 ? 'gloss' : 'carbon', 'kit', g) : c == 'paint1' ? V.p1 : c == 'paint2' ? V.p2 : c == 'brake' ? V.brk : Mt[c] && /^(ti|cu)$/.test(c) ? Mt[c] : V.mtl(c, 'kit', g),
        o = new T.Mesh(g, m);
      o.position.copy(n.position);
      o.quaternion.copy(n.quaternion);
      o.scale.copy(n.scale);
      o.castShadow = c != 'gap';
      o.receiveShadow = true;
      o.layers.set(1);
      if (V.X) o.userData.kit = 1; // петля крышки считается без крыла на ней: hinge() в car.js
      to.add(o);
      V.xt.push(o);
    }
  }
  V.hinge();
}
export function dress(V, s, Mt) {
  if (V.real) return dressReal(V, s, Mt);
  const G = V.g,
    L0 = G.L[0],
    L1 = G.L[1],
    H = G.H,
    W = Math.max(...G.hubs.map(h => Math.abs(h[0]))) + 0.06,
    hf = G.hubs[0][1],
    hr = G.hubs[2][1],
    Rw = G.R;
  for (const o of V.xt || []) {
    o.parent?.remove(o);
    o.geometry.dispose();
  }
  V.xt = [];
  for (const m of V.xh || []) m.visible = true;
  V.xh = [];
  if (!V.rcL) {
    V.root.updateMatrixWorld(true);
    V.rcL = [];
    const add = g =>
      g.traverse(o => {
        if (o.isMesh && o.geometry.index && o.castShadow && !/drv|hlm|arm|stw|[wymn]_|inner/.test(o.userData.k || '')) V.rcL.push(o);
      });
    add(V.body);
  }
  const inv = new T.Matrix4().copy(V.body.matrixWorld).invert(),
    rc = new T.Raycaster();
  rc.layers.enableAll();
  const cast = (o, d) => {
      V.body.updateWorldMatrix(true, true);
      const O = new T.Vector3(...o).applyMatrix4(V.body.matrixWorld),
        D = new T.Vector3(...d).transformDirection(V.body.matrixWorld);
      rc.set(O, D);
      const h = rc.intersectObjects(V.rcL, false)[0];
      return h ? h.point.applyMatrix4(inv.copy(V.body.matrixWorld).invert()) : null;
    },
    top = (x, z, f = 0.8) => cast([x, 4, z], [0, -1, 0])?.y ?? f,
    side = (y, z, e) => cast([4 * e, y, z], [-e, 0, 0])?.x ?? W * e,
    front = (x, y) => cast([x, y, 6], [0, 0, -1])?.z ?? L0,
    back = (x, y) => cast([x, y, -7], [0, 0, 1])?.z ?? L1,
    low = (x, z) => cast([x, -1, z], [0, 1, 0])?.y ?? 0.12,
    // ровный обвод вместо отдельных замеров: огибающая снаружи не проваливается в ниши и решётки
    hull = P => {
      const h = [];
      for (const p of P) {
        while (h.length > 1) {
          const [a, b] = h.slice(-2);
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0) h.pop();
          else break;
        }
        h.push(p);
      }
      return x => {
        let i = 1;
        while (i < h.length - 1 && h[i][0] < x) i++;
        const [a, b] = [h[i - 1], h[i]];
        return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)));
      };
    };
  const col = [Mt.carbon, V.p1, Mt.gloss, V.xm][s.xm ?? 0] || Mt.carbon,
    put = (k, g, m = col) => {
      if (Array.isArray(g) && !g.length) return;
      const L = (Array.isArray(g) ? g : [g]).map(q => {
          q = q.index ? q.toNonIndexed() : q;
          for (const a in q.attributes) if (!/^(position|normal)$/.test(a)) q.deleteAttribute(a);
          return q;
        }),
        q = mergeGeometries(L),
        o = new T.Mesh(q, m);
      o.castShadow = o.receiveShadow = true;
      o.layers.set(1);
      (k ? V.pan(k) : V.body).add(o);
      V.xt.push(o);
      return o;
    };
  const both = f => [1, -1].flatMap(e => f(e));
  // спойлер: заводское крыло прячем, своё ставим на ту же панель
  if (s.sp > 0) {
    if (V.pn.w)
      for (const m of V.pn.w.in.children) {
        V.xh.push(m);
        m.visible = false;
      }
    const zt = L1 + 0.3,
      xs = Math.min(0.42, W * 0.46),
      ty = z => top(xs, z, 0.8),
      half = Math.min(0.94, W - 0.02),
      z0 = zt + 0.1,
      y0 = ty(zt + 0.02);
    const strut = (x, yb, yt, zb, z1, w = 0.13, t = 0.016) =>
        plate(
          [
            [zb + w * 0.6, yb - 0.03],
            [z1 + w * 0.4, yt],
            [z1 - w * 0.5, yt],
            [zb - w * 0.6, yb - 0.03],
          ],
          x,
          t,
        ),
      end = (x, y, z, h, l) =>
        plate(
          [
            [z + 0.05, y - h * 0.55],
            [z + 0.02, y + h * 0.42],
            [z - l, y + h * 0.5],
            [z - l - 0.02, y - h * 0.5],
          ],
          x,
          0.011,
        );
    const Q = s.sp;
    let g = [];
    if (Q == 2 || Q == 3) {
      const P = [],
        I = [],
        n = 22,
        h = Q == 2 ? 0.032 : 0.085,
        w = Q == 2 ? 0.1 : 0.2;
      for (let i = 0; i <= n; i++) {
        const x = ln(-half * 0.84, half * 0.84, i / n),
          t = Math.abs((i / n) * 2 - 1),
          zr = back(Math.min(Math.abs(x), half * 0.8) * Math.sign(x || 1), y0 - 0.05) + 0.03,
          k = Math.sqrt(Math.max(0, 1 - Math.pow(t, 6)));
        for (const [a, b] of [
          [w, 0],
          [w * 0.45, h * 0.45],
          [0.02, h],
          [-0.035, h * 0.96],
          [-0.02, h * 0.55],
          [0.02, -0.01],
        ]) {
          const z = zr + a;
          P.push(x, top(x, Math.max(z, zr + 0.02), y0) + 0.004 + b * k - (a <= 0.02 && b < 0 ? 0.02 : 0), z);
        }
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 5; j++) {
          const o = i * 6 + j;
          I.push(o, o + 1, o + 6, o + 1, o + 7, o + 6);
        }
      g = [mk(P, I)];
      g[0] = smooth(g[0], 50);
      put('w', g, s.xm ? col : V.p1);
    } else {
      const y = y0,
        add = (...a) => g.push(...a);
      if (Q == 4) add(foil(half * 0.86, y + 0.13, z0, 0.22, 0.14, -0.03), ...both(e => [strut(e * xs, y, y + 0.14, zt, z0 - 0.08)]));
      if (Q == 5)
        add(
          foil(half, y + 0.3, z0, 0.3, 0.16),
          ...both(e => [strut(e * xs, y, y + 0.31, zt + 0.05, z0 - 0.12), end(e * half, y + 0.31, z0, 0.22, 0.32)]),
        );
      if (Q == 6)
        add(
          foil(half, y + 0.34, z0 - 0.05, 0.3, 0.16),
          foil(half, y + 0.42, z0 - 0.31, 0.11, 0.52),
          ...both(e => [
            plate(
              [
                [zt + 0.22, y - 0.03],
                [zt + 0.1, y + 0.38],
                [z0 - 0.1, y + 0.47],
                [z0 - 0.2, y + 0.44],
                [zt - 0.02, y + 0.3],
                [zt + 0.06, y - 0.03],
              ],
              e * xs,
              0.018,
            ),
            end(e * half, y + 0.36, z0 - 0.05, 0.24, 0.4),
          ]),
        );
      if (Q == 7)
        add(
          foil(half, y + 0.26, z0, 0.26, 0.14),
          foil(half, y + 0.4, z0 - 0.1, 0.2, 0.26),
          ...both(e => [strut(e * xs, y, y + 0.27, zt + 0.05, z0 - 0.12), end(e * half, y + 0.33, z0, 0.34, 0.36)]),
        );
      if (Q == 8)
        add(
          foil(half, y + 0.52, z0 - 0.1, 0.4, 0.22),
          foil(half, y + 0.64, z0 - 0.46, 0.16, 0.62),
          ...both(e => [
            strut(e * xs * 0.8, y, y + 0.54, zt + 0.05, z0 - 0.24, 0.2, 0.02),
            rod([e * xs * 0.8, y + 0.12, zt + 0.12], [e * half * 0.8, y + 0.52, z0 - 0.24], 0.01),
            end(e * half, y + 0.54, z0 - 0.06, 0.44, 0.56),
          ]),
        );
      if (Q == 9)
        add(
          foil(half * 0.94, y + 0.2, z0, 0.22, 0.12),
          foil(half * 0.94, y + 0.46, z0 - 0.08, 0.28, 0.2),
          ...both(e => [strut(e * xs * 0.7, y, y + 0.48, zt + 0.06, z0 - 0.14, 0.16), end(e * half * 0.94, y + 0.34, z0 + 0.02, 0.4, 0.4)]),
        );
      if (Q == 10)
        add(
          ...both(e => [
            foil(e * half * 0.98, y + 0.2, z0, 0.28, 0.24, 0.05, 0.05, 14, e * half * 0.3),
            strut(e * xs, y, y + 0.21, zt, z0 - 0.11),
            end(e * half * 0.98, y + 0.25, z0 - 0.05, 0.2, 0.28),
          ]),
        );
      if (Q == 11) {
        const zr = Math.max(L1 + 0.9, hr + 0.3);
        add(
          foil(half * 0.95, y + 0.34, z0 - 0.02, 0.26, 0.15),
          ...both(e => [end(e * half * 0.95, y + 0.35, z0 - 0.02, 0.24, 0.3), strut(e * xs * 0.7, y, y + 0.35, zt + 0.04, z0 - 0.12)]),
          plate(
            [
              [zr, top(0, zr, H) - 0.02],
              [zr - 0.35, Math.max(y + 0.36, top(0, zr, H) + 0.05)],
              [L1 + 0.16, y + 0.36],
              [L1 + 0.14, top(0, L1 + 0.2, y) - 0.02],
            ],
            0,
            0.016,
          ),
        );
      }
      if (Q == 12)
        add(foil(half * 0.96, y + 0.12, z0, 0.24, 0.12, 0.16, 0.1), ...both(e => [strut(e * xs * 0.8, y, y + 0.14, zt, z0 - 0.09)]));
      if (Q == 13)
        add(
          foil(half * 1.02, y + 0.36, z0 - 0.16, 0.34, 0.3),
          ...both(e => [
            rod([e * xs, y - 0.01, zt + 0.16], [e * xs, y + 0.37, z0 - 0.26], 0.014),
            rod([e * xs, y - 0.01, zt - 0.06], [e * xs, y + 0.37, z0 - 0.34], 0.014),
            end(e * half * 1.02, y + 0.36, z0 - 0.12, 0.3, 0.44),
          ]),
        );
      put('w', g);
    }
  }
  // передний бампер
  if (s.sl > 0 && !/[FH]/.test(V.cfg.id)) {
    const P = [],
      I = [],
      n = 30,
      Q = s.sl,
      out = [0, 0.05, 0.1, 0.17, 0.1, 0.12][Q],
      hw = W * 0.97,
      // обвод бампера и его настоящая нижняя кромка: губа крепится к ней, а не висит под днищем
      F = hull(
        Array.from({ length: 25 }, (_, i) => {
          const x = ln(-hw * 0.95, hw * 0.95, i / 24);
          return [x, Math.max(hf + Rw + 0.06, ...[0.32, 0.38, 0.44].flatMap(q => [front(x, q), front(-x, q)]))];
        }),
      ),
      yb = [-0.6, -0.35, 0, 0.35, 0.6].map(k => low(k * W, F(k * W) - 0.06)).sort((a, b) => a - b)[2],
      y = Math.max(0.075, Math.min(yb, 0.36) - 0.002);
    const lip = (yy, o, b = 0.26) => {
      const P = [],
        I = [];
      for (let i = 0; i <= n; i++) {
        const x = ln(-hw, hw, i / n),
          z = (F(x - 0.05) + F(x) * 2 + F(x + 0.05)) / 4;
        for (const [a, c] of [
          [o, 0.004],
          [o + 0.008, -0.004],
          [o, -0.012],
          [-b, -0.012],
          [-b, 0.004],
        ])
          P.push(x, yy + c, z + a);
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 5; j++) {
          const a = i * 5 + j,
            q = i * 5 + ((j + 1) % 5);
          I.push(a, a + 5, q, q, a + 5, q + 5);
        }
      return smooth(mk(P, I), 30);
    };
    const g = [lip(y, out)];
    if (Q == 3 || Q == 5)
      g.push(
        ...both(e =>
          [0.3, 0.62].map(x => {
            const z = front(e * x, 0.42);
            return rod([e * x, y + 0.005, z + out - 0.03], [e * x, 0.42, z - 0.01], 0.007);
          }),
        ),
      );
    if (Q == 2 || Q == 3)
      g.push(
        ...both(e => {
          const z = front(e * hw * 0.9, y + 0.12);
          return [
            plate(
              [
                [z + out - 0.02, y],
                [z + out - 0.1, y + 0.16],
                [z - 0.22, y + 0.18],
                [z - 0.26, y],
              ],
              e * (hw + 0.004),
              0.01,
            ),
          ];
        }),
      );
    if (Q == 4 || Q == 3)
      g.push(
        ...both(e =>
          [0, 1].map(k => {
            const yy = 0.34 + k * 0.13,
              x = side(yy, hf + Rw + 0.1, e);
            return plate(
              [
                [hf + Rw + 0.24 - k * 0.03, yy - 0.035],
                [hf + Rw + 0.05, yy + 0.045],
                [hf + Rw + 0.05, yy + 0.03],
                [hf + Rw + 0.23 - k * 0.03, yy - 0.048],
              ],
              x + e * 0.055,
              0.11,
            );
          }),
        ),
      );
    if (Q == 5) g.push(lip(y + 0.075, out * 0.55, 0.1));
    put('b', g);
  }
  // пороги
  if (s.sk > 0) {
    const a = hr + Rw + 0.12,
      b = hf - Rw - 0.12,
      Q = s.sk,
      w = [0, 0.045, 0.095, 0.085, 0.07][Q];
    put(
      0,
      both(e => {
        const P = [],
          I = [],
          n = 18,
          raw = Array.from({ length: 13 }, (_, i) => {
            const z = ln(a, b, i / 12);
            return [z, Math.max(...[0.3, 0.36].map(q => Math.abs(side(q, z, e))))];
          }),
          mid = raw.map(p => p[1]).sort((p, q) => p - q)[6],
          S = hull(raw.map(([z, x]) => [z, Math.min(x, mid + 0.03)])),
          yb = [0.2, 0.35, 0.5, 0.65, 0.8].map(k => low(e * (mid - 0.06), ln(a, b, k))).sort((p, q) => p - q)[2],
          y = Math.max(0.085, Math.min(yb, 0.36) - 0.028);
        for (let i = 0; i <= n; i++) {
          const z = ln(a, b, i / n),
            x = e * S(z),
            k = Math.min(1, Math.min(i, n - i) / 2.5 + 0.35);
          for (const [o, h] of [
            [-0.06, 0.035],
            [0.004, 0.03],
            [w * k, 0.004],
            [w * k, -0.008],
            [-0.06, -0.01],
          ])
            P.push(x + e * o, y + h, z);
        }
        for (let i = 0; i < n; i++)
          for (let j = 0; j < 5; j++) {
            const o = i * 5 + j,
              q = i * 5 + ((j + 1) % 5);
            e > 0 ? I.push(o, q, o + 5, q, q + 5, o + 5) : I.push(o, o + 5, q, q, o + 5, q + 5);
          }
        const g = [smooth(mk(P, I), 35)];
        if (Q == 3)
          g.push(
            plate(
              [
                [a + 0.02, y],
                [a + 0.02, y + 0.17],
                [a + 0.2, y + 0.1],
                [a + 0.34, y],
              ],
              side(0.3, a + 0.1, e) + e * w,
              0.01,
            ),
          );
        if (Q == 4)
          for (let k = 0; k < 5; k++) {
            const z = ln(a + 0.12, b - 0.12, k / 4);
            g.push(
              plate(
                [
                  [z + 0.05, y],
                  [z - 0.05, y + 0.06],
                  [z - 0.07, y],
                ],
                side(0.3, z, e) + e * w * 0.8,
                0.008,
              ),
            );
          }
        return g;
      }),
    );
  }
  if (s.df > 0) {
    const Q = s.df,
      xs = [[], [-0.3, 0, 0.3], [-0.56, -0.28, 0, 0.28, 0.56], [-0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66], [-0.44, -0.18, 0.18, 0.44]][Q],
      y = 0.1,
      zb = back(0, 0.3),
      l = Q == 3 ? 0.24 : 0.13,
      hw = W * 0.86,
      g = [box(hw * 2, 0.012, 0.46, 0, 0.135, zb + 0.12, 0.12)];
    for (const x of xs)
      g.push(
        plate(
          [
            [zb + 0.4, y + 0.03],
            [zb + 0.32, y],
            [zb - l, y + 0.03],
            [zb - l + 0.02, 0.3],
            [zb + 0.1, 0.3],
          ],
          x,
          0.01,
        ),
      );
    if (Q == 3)
      g.push(
        ...both(e => [
          plate(
            [
              [zb + 0.4, y],
              [zb - l, y + 0.02],
              [zb - l + 0.03, 0.38],
              [zb + 0.05, 0.36],
            ],
            e * hw,
            0.012,
          ),
        ]),
      );
    put('u', g);
    if (Q == 4) put('u', box(0.13, 0.05, 0.03, 0, 0.235, zb - l * 0.6), V.brk);
  }
  // капот
  if (s.hd > 0) {
    const Q = s.hd,
      c = /C|G|A|W|X|L/.test(V.cfg.id),
      zh = c ? 1.62 : Math.min(L0 - 0.62, hf + 0.12),
      y = (x, z) => top(x, z, 0.8),
      g = [],
      dk = [];
    const scoop = (x, z, w, h, l) => {
        const P = [],
          I = [],
          n = 10,
          m = 8;
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            zz = z - l * t,
            k = Math.sin(Math.min(1, t * 1.6 + 0.62) * Y * 0.5) * (t < 0.45 ? 1 : Math.cos((((t - 0.45) / 0.55) * Y) / 2)),
            b = y(x, zz);
          for (let j = 0; j <= m; j++) {
            const u = (j / m) * 2 - 1,
              q = Math.pow(1 - Math.pow(Math.abs(u), 4), 0.6);
            P.push(x + u * w * (1 - 0.25 * t), b - 0.012 + (h * k + 0.012) * q, zz);
          }
        }
        for (let i = 0; i < n; i++)
          for (let j = 0; j < m; j++) {
            const o = i * (m + 1) + j;
            I.push(o, o + 1, o + m + 1, o + 1, o + m + 2, o + m + 1);
          }
        g.push(smooth(mk(P, I), 55));
        dk.push(box(w * 1.72, h * 0.72, 0.012, x, b0(x, z) + h * 0.36, z - 0.012));
      },
      b0 = (x, z) => y(x, z);
    if (Q == 1)
      for (const e of [1, -1])
        for (let k = 0; k < 3; k++) {
          const z = zh - k * 0.1;
          g.push(box(0.24, 0.01, 0.055, e * 0.27, y(e * 0.27, z) + 0.014, z, -0.32));
          dk.push(box(0.22, 0.004, 0.045, e * 0.27, y(e * 0.27, z - 0.02) + 0.004, z - 0.02));
        }
    if (Q == 2) scoop(0, zh + 0.05, 0.24, 0.095, 0.62);
    if (Q == 3) for (const e of [1, -1]) scoop(e * 0.3, zh + 0.05, 0.13, 0.07, 0.5);
    if (Q == 5) scoop(0, zh + 0.22, 0.36, 0.055, 0.95);
    if (Q == 6)
      for (const e of [1, -1])
        for (let k = 0; k < 6; k++) {
          const z = zh + 0.1 - k * 0.075,
            x = e * (0.36 + k * 0.012);
          g.push(box(0.2, 0.007, 0.04, x, y(x, z) + 0.011, z, -0.34));
          dk.push(box(0.18, 0.004, 0.03, x, y(x, z - 0.015) + 0.003, z - 0.015));
        }
    if (Q == 4) {
      const b = y(0, zh - 0.1);
      put(
        'h',
        [
          box(0.3, 0.15, 0.44, 0, b + 0.05, zh - 0.12),
          cyl(0.075, 0.075, 0.46, 0.075, b + 0.13, zh - 0.12),
          cyl(0.075, 0.075, 0.46, -0.075, b + 0.13, zh - 0.12),
          cyl(0.1, 0.1, 0.035, 0, b + 0.06, zh + 0.14),
          cyl(0.06, 0.06, 0.035, 0.13, b + 0.0, zh + 0.14),
        ],
        Mt.chrome,
      );
      put('h', [box(0.36, 0.1, 0.26, 0, b + 0.255, zh - 0.1), box(0.4, 0.05, 0.1, 0, b + 0.33, zh - 0.02, -0.2)], Mt.nut || Mt.gloss);
      dk.push(...[-0.12, 0, 0.12].map(x => box(0.09, 0.06, 0.012, x, b + 0.262, zh + 0.034)));
      put('h', box(0.13, 0.012, 0.3, 0.05, b + 0.05, zh + 0.16), Mt.belt || Mt.gloss);
    }
    if (g.length) put('h', g, s.xm ? col : Q == 1 || Q == 6 ? Mt.gloss : V.p1);
    if (dk.length) put('h', dk, Mt.gap);
  }
  // крыша
  if (s.rf > 0 && !/[FHK]/.test(V.cfg.id)) {
    const Q = s.rf,
      c = /C|G|A|W|X|L/.test(V.cfg.id);
    let zc = c ? -0.12 : G.drv[2] + 0.02;
    if (V.cfg.id == 'P') zc = 1.5;
    if (V.cfg.id == 'T') zc = 0.1;
    const y = (x, z) => top(x, z, H),
      hw = c ? 0.4 : 0.5;
    if (Q == 1) {
      const b = y(0, zc + 0.12);
      put(
        0,
        [
          plate(
            [
              [zc + 0.2, b - 0.01],
              [zc + 0.16, b + 0.11],
              [zc - 0.1, b + 0.13],
              [zc - 0.55, y(0, zc - 0.55) - 0.01],
            ],
            0.17,
            0.012,
          ),
          plate(
            [
              [zc + 0.2, b - 0.01],
              [zc + 0.16, b + 0.11],
              [zc - 0.1, b + 0.13],
              [zc - 0.55, y(0, zc - 0.55) - 0.01],
            ],
            -0.17,
            0.012,
          ),
          box(0.35, 0.012, 0.3, 0, b + 0.123, zc + 0.03, 0.06),
          box(0.35, 0.012, 0.52, 0, (b + 0.13 + y(0, zc - 0.55)) / 2, zc - 0.32, -Math.atan2(b + 0.13 - y(0, zc - 0.55), 0.45)),
        ],
        s.xm ? col : V.p1,
      );
      put(0, box(0.32, 0.1, 0.01, 0, b + 0.055, zc + 0.15), Mt.gap);
    }
    if ((Q >= 2 && Q <= 5 && Q != 5) || Q == 5)
      put(
        0,
        both(e => [
          rod([e * hw, y(e * hw, zc + 0.32) + 0.045, zc + 0.32], [e * hw, y(e * hw, zc - 0.4) + 0.045, zc - 0.4], 0.012),
          ...[0.3, -0.38].map(o => box(0.03, 0.05, 0.05, e * hw, y(e * hw, zc + o) + 0.022, zc + o)),
        ]),
        Mt.trim,
      );
    if (Q == 3) {
      const b = y(0, zc) + 0.1;
      put(
        0,
        [
          ...[-0.32, 0, 0.28].map(o => rod([-hw, b - 0.03, zc + o], [hw, b - 0.03, zc + o], 0.01)),
          ...[-0.4, -0.2, 0, 0.2, 0.4].map(x => rod([x * hw * 2, b, zc + 0.34], [x * hw * 2, b, zc - 0.4], 0.007)),
          rod([-hw, b + 0.07, zc + 0.36], [hw, b + 0.07, zc + 0.36], 0.01),
          rod([-hw, b + 0.07, zc - 0.42], [hw, b + 0.07, zc - 0.42], 0.01),
        ],
        Mt.trim,
      );
      put(0, [box(0.42, 0.2, 0.3, -0.16, b + 0.11, zc - 0.18)], Mt.accent);
      put(
        0,
        lathe(
          [
            [0.1, -0.06],
            [0.19, -0.06],
            [0.205, 0],
            [0.19, 0.06],
            [0.1, 0.06],
          ],
          0.24,
          b + 0.08,
          zc + 0.05,
          'y',
        ),
        Mt.tyre,
      );
    }
    if (Q == 4) {
      const b = y(0, zc + 0.34) + 0.095;
      put(0, rod([-hw, b - 0.05, zc + 0.36], [hw, b - 0.05, zc + 0.36], 0.014), Mt.trim);
      put(
        0,
        [-0.375, -0.125, 0.125, 0.375].map(x => cyl(0.082, 0.06, 0.09, x * hw * 2.1, b + 0.02, zc + 0.36)),
        Mt.trim,
      );
      put(
        0,
        [-0.375, -0.125, 0.125, 0.375].map(x => cyl(0.07, 0.07, 0.008, x * hw * 2.1, b + 0.02, zc + 0.408)),
        V.head,
      );
    }
    if (Q == 5) {
      const b = y(0, zc) + 0.07;
      put(
        0,
        smooth(
          lathe(
            [
              [0, -0.62],
              [0.12, -0.6],
              [0.24, -0.48],
              [0.29, -0.2],
              [0.29, 0.22],
              [0.22, 0.48],
              [0.1, 0.6],
              [0, 0.62],
            ],
            0,
            0,
            0,
          )
            .scale(1.25, 0.46, 1)
            .translate(0, b + 0.12, zc - 0.04),
          60,
        ),
        s.xm ? col : Mt.gloss,
      );
    }
    if (Q == 6)
      put(
        0,
        plate(
          [
            [zc - 0.05, y(0, zc - 0.05) - 0.01],
            [zc - 0.28, y(0, zc - 0.2) + 0.1],
            [zc - 0.36, y(0, zc - 0.2) + 0.1],
            [zc - 0.34, y(0, zc - 0.34) - 0.01],
          ],
          0,
          0.022,
        ),
        s.xm ? col : V.p1,
      );
    if (Q == 7)
      put(
        0,
        [-3, -2, -1, 1, 2, 3].map(k => {
          const z = zc - 0.42,
            b = y(k * 0.12, z);
          return plate(
            [
              [z + 0.09, b - 0.005],
              [z - 0.02, b + 0.045],
              [z - 0.03, b - 0.005],
            ],
            k * 0.12,
            0.006,
          );
        }),
      );
  }
  // расширители арок
  if (s.ar > 0) {
    const Q = s.ar,
      w = [0, 0.055, 0.085, 0.07][Q],
      o = [0, 0.035, 0.075, 0.06][Q],
      B = [];
    put(
      0,
      G.hubs.flatMap(([hx, hz]) => {
        const e = Math.sign(hx),
          P = [],
          I = [],
          n = Q == 3 ? 7 : 26,
          ra = Rw + 0.055,
          xo = Math.abs(hx) + 0.1432 * G.W[hz > 0 ? 0 : 1] + 0.012;
        for (let i = 0; i <= n; i++) {
          const a = ln(-0.12, Y + 0.12, i / n),
            c = Math.cos(a),
            q = Math.sin(a),
            xs = Math.max(xo - 0.05, Math.min(xo + 0.03, Math.abs(side(Rw + (ra + w) * q, hz + (ra + w) * c, e))));
          for (const [r, x] of [
            [ra, xo - 0.07],
            [ra, xo + o * 0.8],
            [ra + w * 0.4, xo + o],
            [ra + w, xs + 0.012],
            [ra + w + 0.008, xs - 0.03],
          ])
            P.push(e * x, Rw + r * q, hz + r * c);
          if (Q == 1 && i % 4 == 2)
            B.push(cyl(0.011, 0.011, 0.014, e * (xs + (xo + o - xs) * 0.55), Rw + (ra + w * 0.72) * q, hz + (ra + w * 0.72) * c, 'x', 6));
        }
        for (let i = 0; i < n; i++)
          for (let j = 0; j < 4; j++) {
            const k = i * 5 + j;
            e > 0 ? I.push(k, k + 1, k + 5, k + 1, k + 6, k + 5) : I.push(k, k + 5, k + 1, k + 1, k + 5, k + 6);
          }
        return [smooth(mk(P, I), Q == 3 ? 20 : 40)];
      }),
      s.xm == 1 || (Q > 1 && !s.xm) ? V.p1 : col,
    );
    if (B.length) put(0, B, Mt.chrome);
  }
  // выхлоп
  if (s.ex > 0 && G.pipes) {
    const Q = s.ex,
      r = [0, 0.062, 0.056, 0.055, 0.054, 0.06][Q],
      z = G.pz - 0.02,
      T_ = [],
      D_ = [];
    for (const x of G.pipes) {
      if (Q == 3) {
        T_.push(
          box(r * 2.2, 0.012, 0.2, x, G.py + r, z + 0.06),
          box(r * 2.2, 0.012, 0.2, x, G.py - r, z + 0.06),
          box(0.012, r * 2, 0.2, x + r * 1.05, G.py, z + 0.06),
          box(0.012, r * 2, 0.2, x - r * 1.05, G.py, z + 0.06),
        );
      } else {
        const g = lathe(
          [
            [r * 0.9, 0.14],
            [r * 0.93, -0.005],
            [r, -0.012],
            [r * 1.04, 0],
            [r, 0.15],
          ],
          x,
          G.py,
          z,
        );
        if (Q == 4) {
          const p = g.attributes.position;
          for (let i = 0; i < p.count; i++) if (p.getZ(i) < z + 0.03) p.setZ(i, p.getZ(i) + (p.getY(i) - G.py) * 0.8);
        }
        T_.push(g);
      }
      D_.push(cyl(r * 0.86, r * 0.86, 0.004, x, G.py, z + 0.1));
    }
    put('u', T_, Q == 2 ? Mt.ti : Q == 5 ? Mt.cu : Q == 3 ? Mt.gloss : Mt.chrome);
    put('u', D_, Mt.gap);
  }
  V.hinge(1);
}
