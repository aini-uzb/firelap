// человек из частей: туловище, голова, нога, рука, кисть. Общий для прохожих и зрителей
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const K = {};
export function man(lo = 0) {
  if (K[lo]) return K[lo];
  const n = k => (lo ? Math.max(5, Math.round(k * 0.55)) : k);
  const vc = (g, f) => {
      g = g.index ? g.toNonIndexed() : g;
      g.deleteAttribute('uv');
      const p = g.attributes.position,
        c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const k = f(p.getX(i), p.getY(i), p.getZ(i));
        c[i * 3] = k[0];
        c[i * 3 + 1] = k[1];
        c[i * 3 + 2] = k[2];
      }
      g.setAttribute('color', new T.BufferAttribute(c, 3));
      return g;
    },
    la = (P, n, sz) => {
      const g = new T.LatheGeometry(
        P.map(q => new T.Vector2(q[0], q[1])),
        n,
      ).scale(1, 1, sz);
      return g;
    },
    w1 = [1, 1, 1];
  const torso = vc(
    la(
      [
        [0.0, 0.8],
        [0.155, 0.8],
        [0.172, 0.88],
        [0.16, 0.98],
        [0.158, 1.06],
        [0.178, 1.18],
        [0.196, 1.3],
        [0.19, 1.38],
        [0.15, 1.445],
        [0.075, 1.485],
        [0.066, 1.5],
      ],
      n(14),
      0.64,
    ),
    (x, y, z) =>
      y < 0.9
        ? [0.3, 0.3, 0.32]
        : z > 0.07 && Math.abs(x) < (y - 1.02) * 0.17
          ? [1.9, 1.9, 1.85]
          : Math.abs(x) < 0.012 && z > 0.05
            ? [0.45, 0.45, 0.45]
            : w1,
  );
  const neck = la(
      [
        [0.052, 1.46],
        [0.05, 1.56],
      ],
      n(10),
      1,
    ),
    skull = new T.SphereGeometry(0.105, n(16), n(12)).scale(0.86, 1.12, 1.0).translate(0, 1.655, 0.008),
    nose = new T.ConeGeometry(0.018, 0.045, 5).rotateX(1.9).translate(0, 1.645, 0.115),
    ears = [-1, 1].map(e => new T.SphereGeometry(0.02, 6, 5).scale(0.5, 1, 0.8).translate(e * 0.092, 1.65, 0));
  const hair = (x, y, z) =>
    (y > 1.7 - 0.0 * z && !(z > 0.075 && y < 1.725)) || (z < -0.02 && y > 1.61)
      ? [0.13, 0.1, 0.08]
      : Math.abs(y - 1.672) < 0.01 && z > 0.07 && Math.abs(Math.abs(x) - 0.036) < 0.016
        ? [0.2, 0.2, 0.22]
        : w1;
  const head = mergeGeometries((lo ? [neck, skull] : [neck, skull, nose, ...ears]).map(g => vc(g, hair)));
  const leg = mergeGeometries([
    vc(
      la(
        [
          [0.0, -0.8],
          [0.05, -0.8],
          [0.056, -0.62],
          [0.06, -0.44],
          [0.074, -0.22],
          [0.088, 0],
          [0.0, 0.03],
        ],
        n(10),
        1.05,
      ),
      (x, y) => w1,
    ),
    vc(
      (lo ? new T.BoxGeometry(0.08, 0.22, 0.08) : new T.CapsuleGeometry(0.045, 0.15, 3, 8))
        .rotateX(1.5708)
        .scale(0.95, 0.85, 1)
        .translate(0, -0.8, 0.045),
      () => [0.22, 0.2, 0.19],
    ),
  ]);
  const arm = vc(
      la(
        [
          [0.0, -0.5],
          [0.036, -0.5],
          [0.042, -0.3],
          [0.052, -0.1],
          [0.06, 0.0],
          [0.04, 0.04],
          [0.0, 0.05],
        ],
        n(9),
        1,
      ),
      () => w1,
    ),
    hand = vc(new T.SphereGeometry(0.04, n(8), n(6)).scale(0.75, 1.35, 1).translate(0, -0.55, 0.012), () => w1);
  return (K[lo] = { torso, head, leg, arm, hand, vc });
}
// зритель: одна сетка одежды и одна сетка кожи; up: руки подняты
export function fan(up) {
  const { torso, head, leg, arm, hand } = man(1),
    M = new T.Matrix4(),
    dk = g => {
      g = g.clone();
      const c = g.attributes.color;
      for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.28, c.getY(i) * 0.29, c.getZ(i) * 0.33);
      return g;
    };
  const cl = [torso.clone()],
    sk = [head.clone()];
  for (const s of [-1, 1]) {
    cl.push(dk(leg).applyMatrix4(M.makeTranslation(s * 0.085, 0.86, 0)));
    const a = up
      ? new T.Matrix4().makeRotationZ(s * (Math.PI - 0.42)).setPosition(s * 0.19, 1.4, 0)
      : new T.Matrix4().makeRotationX(-0.35).setPosition(s * 0.205, 1.385, 0);
    cl.push(arm.clone().applyMatrix4(a));
    sk.push(hand.clone().applyMatrix4(a));
  }
  return [mergeGeometries(cl), mergeGeometries(sk)];
}
