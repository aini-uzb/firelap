// Лесная трасса: у каждого участка свой вид. Луг, ферма, хвойный лес с валунами, осенняя роща, озеро, каменное ущелье, лагерь, лаванда.
// Скалы, камни, папоротник и постройки лежат в сетках кварталов (block.js), горы на горизонте одной сеткой, туман в низинах одним вызовом.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, fx } from './gfx.js';
import { frame, groundY, noise, rng, clamp, lerp, sstep } from './sim.js';
import { Block, blockMat, K } from './block.js';
const { MAT, MET, PNT, GLS, LMP, NEO, TIL, CLO, ROCK, BUSH } = K;
const TAU = 6.28318;
// участки по доле круга: что растёт (виды деревьев 0–2 лиственные, 3 осина, 4–5 хвойные) и насколько густо
export const ZONES = [
  [0.09, 'start', [0, 1, 2, 3], 0.55],
  [0.17, 'field', [2, 3, 0], 0.35],
  [0.27, 'farm', [0, 2, 1], 0.3],
  [0.42, 'pine', [4, 5, 4, 5, 4], 1.5],
  [0.515, 'birch', [3, 3, 3, 2, 3], 1.15],
  [0.6, 'lake', [4, 2, 5, 0], 0.4],
  [0.72, 'gorge', [4, 5, 4, 3], 0.9],
  [0.83, 'camp', [0, 1, 4, 5, 2], 1.1],
  [0.93, 'lavender', [2, 0], 0.22],
  [1.01, 'start', [0, 1, 2, 3], 0.55],
];
export const zoneAt = u => ZONES.find(z => u < z[0]);
// насколько поднят склон у дороги в ущелье, метры
export const rise = (s, sd, L) => {
  const u = s / L,
    k = sstep(0.603, 0.622, u) * (1 - sstep(0.7, 0.718, u));
  return k <= 0 ? 0 : k * Math.max(3.5, 10.5 + 6 * noise(s / 60 + sd * 7, 3.1) + 3 * noise(s / 17, sd * 5));
};
export function wild({ S, add, trk, F, hAt, dAt, A, Q, lite, PONDS, pq, CX, CZ, solid = [] }) {
  const B = new Block(150),
    R = rng(911),
    L = trk.L,
    ds = trk.ds,
    small = !Q.lo && !lite,
    cells = [],
    fr = s => frame(trk, ((s % L) + L) % L, {}),
    // встать у трассы: x вдоль дороги, z наружу
    go = (s, d, dy = 0, turn = 0) => {
      const f = fr(s),
        x = f.x + f.tz * d,
        z = f.z - f.tx * d;
      B.set(x, hAt(x, z) + dy, z, Math.atan2(f.tx, f.tz) + (d > 0 ? Math.PI / 2 : -Math.PI / 2) + turn);
      return [x, z];
    },
    W = (s, sd) => {
      const f = fr(s);
      return sd > 0 ? f.wl : f.wr;
    },
    free = (s, d, r) => {
      const f = fr(s),
        x = f.x + f.tz * d,
        z = f.z - f.tx * d;
      return dAt(x, z) > Math.abs(d) - 4 && dAt(x, z) > r;
    };
  // ---------- камни
  const ICO = (() => {
    const g = new T.IcosahedronGeometry(1, 1),
      p = g.attributes.position,
      V = [],
      I = [],
      M = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join();
      if (!M.has(k)) {
        M.set(k, V.length);
        V.push([p.getX(i), p.getY(i), p.getZ(i)]);
      }
      I.push(M.get(k));
    }
    return { V, I };
  })();
  const rock = (x, y, z, rx, ry, rz, c = 0x8a857b) => {
    const sd = R() * 50,
      P = ICO.V.map(v => {
        const n = 1 + 0.34 * noise(v[0] * 1.3 + sd, v[1] * 1.3 + v[2] * 1.7) + 0.16 * noise(v[0] * 3.1 + sd, v[2] * 3.3 - v[1] * 2.1);
        return [x + v[0] * rx * n, y + Math.max(-0.35, v[1]) * ry * n, z + v[2] * rz * n];
      });
    B.mesh(P, ICO.I, c, ROCK);
    // большой валун у дороги твёрдый: в него можно врезаться, если вылетел за отбойник
    if (Math.min(rx, rz) > 0.45) {
      const X = B.x + B.c * x + B.s * z,
        Z = B.z - B.s * x + B.c * z;
      if (dAt(X, Z) < 40) solid.push({ k: 'crag', m: new T.Matrix4().setPosition(X, B.y + y, Z), a: rx * 0.72, b: rz * 0.72, h: ry * 0.95 });
    }
  };
  const fern = (x, y, z, r, c = 0x3f6b2c) => {
    const n = 6 + ((R() * 3) | 0),
      p = R() * TAU;
    for (let i = 0; i < n; i++) {
      const a = p + (i / n) * TAU,
        k = Math.cos(a),
        s = Math.sin(a),
        h = r * (0.55 + R() * 0.3),
        w = r * 0.24;
      B.ribbon([x, y, z], [x + k * r * 0.55, y + h + 0.12, z + s * r * 0.55], s * w * 0.6, -k * w * 0.6, s * w, -k * w, c, 0, 0.5);
      B.ribbon([x + k * r * 0.55, y + h + 0.12, z + s * r * 0.55], [x + k * r * 1.1, y + h * 0.75, z + s * r * 1.1], s * w, -k * w, s * w * 0.2, -k * w * 0.2, c, 0.5, 1);
    }
  };
  // брёвна отдельной сеткой: их можно сбить
  const LOGS = [],
    HUTS = [],
    log = (l, r, c = 0x5a4632) => LOGS.push([new T.Matrix4().makeRotationY(Math.atan2(B.s, B.c)).setPosition(B.x, B.y - r * 0.2, B.z).multiply(new T.Matrix4().makeScale(r, r, l)), c, r, l]);
  // ---------- скалы ущелья: каменная стена вдоль дороги, верх сходится со склоном
  const NX = 10;
  for (const sd of [1, -1]) {
    let row = null,
      last = null;
    for (let s = Math.floor(0.603 * L); s < 0.719 * L; s += 2.6) {
      const h = rise(s, sd, L);
      if (h < 1.2) {
        row = null;
        continue;
      }
      const w = W(s, sd),
        f = fr(s),
        g = groundY(f, w * sd) - 0.4,
        P = [];
      for (let j = 0; j < NX; j++) {
        const t = Math.min(1, j / (NX - 2)),
          b = noise(s / 11 + sd * 3, j * 0.5) * 1.5 + noise(s / 4.1, j * 1.7 + sd) * 0.9,
          d = Math.max(w + 1.4, w + 2.6 + t * 5.2 + (j ? b : 0) + Math.floor(t * 3.2) * 0.5) * sd,
          y = g + (h + 0.6) * Math.pow(t, 0.72) + noise(s / 6, j * 2.3 + sd * 9) * 1.1 * t;
        P.push([f.x + f.tz * d, y, f.z - f.tx * d]);
      }
      {
        // верхний край ложится на склон
        const d = (w + 12.5) * sd,
          x = f.x + f.tz * d,
          z = f.z - f.tx * d;
        P[NX - 1] = [x, hAt(x, z) - 0.4, z];
      }
      if (row) {
        B.set(0, 0, 0, 0, Math.floor(P[0][0] / 150) + ',' + Math.floor(P[0][2] / 150));
        const V = [...row, ...P],
          I = [];
        for (let j = 0; j < NX - 1; j++) sd > 0 ? I.push(j, j + NX, j + 1, j + 1, j + NX, j + NX + 1) : I.push(j, j + 1, j + NX, j + 1, j + NX + 1, j + NX);
        B.mesh(V, I, 0x8d8578, ROCK, 1);
      }
      row = P;
    }
  }
  // ---------- вдоль трассы по участкам
  const flower = [0xe8e0f0, 0xf0c030, 0xd84a5a, 0x8a5ad0, 0xf2f2ea];
  const lean = Q.lo || lite ? 0.4 : 1;
  for (let s = 10; s < L; s += 3.4) {
    const z = zoneAt(s / L)[1];
    for (const sd of [1, -1]) {
      const w = W(s, sd),
        r = R(),
        u = s + R() * 3,
        d = sd * (w + 2.2 + R() * R() * 26);
      if (R() > lean || !free(u, d, w + 1.5)) continue;
      const near = Math.abs(d) < w + 13,
        fit = Math.max(0.25, (Math.abs(d) - w - 0.7) / 1.5); // камень не толще, чем до отбойника
      go(u, d, 0, R() * TAU);
      B.lod(near && small ? 1 : 0);
      if (z == 'pine') {
        if (r < 0.5) for (let q = 0; q < 3; q++) (B.lod(1), small && fern((R() - 0.5) * 3, -0.05, (R() - 0.5) * 3, 0.55 + R() * 0.45, [0x3f6b2c, 0x4f7a34, 0x34592a][q]));
        else if (r < 0.66) {
          const k = Math.min(fit, 0.5 + R() * R() * 2.2);
          B.lod(0);
          rock(0, 0.1, 0, k, k * 0.75, k * 0.9);
          if (R() < 0.5) rock(k * 1.1, 0, 0.5, k * 0.45, k * 0.35, k * 0.5);
        } else if (r < 0.72) (go(u, d + sd, 0, 1.57 + (R() - 0.5) * 0.5), B.lod(0), log(4 + R() * 4, 0.22 + R() * 0.12));
        else if (r < 0.76) (B.lod(0), B.cyl(0, 0, -0.2, 0.55, 0.42, 0.34, 10, 0x6a5238, MAT));
      } else if (z == 'gorge') {
        if (r < 0.3 && Math.abs(d) < w + 3.4) {
          const k = Math.min(fit, 0.4 + R() * 0.8);
          B.lod(0);
          rock(0, 0, 0, k, k * 0.7, k);
          rock(k, 0, -0.4, k * 0.5, k * 0.4, k * 0.4);
        }
      } else if (z == 'birch' || z == 'camp') {
        if (r < 0.3 && small) (B.lod(1), fern(0, -0.05, 0, 0.5 + R() * 0.4, z == 'birch' ? 0x8a7a34 : 0x4a7030));
        else if (r < 0.36) (B.lod(0), rock(0, 0, 0, Math.min(fit, 0.7 + R()), 0.6 + R() * 0.4, Math.min(fit, 0.8)));
        else if (r < 0.4) (go(u, d + sd, 0, 1.57 + (R() - 0.5) * 0.5), B.lod(0), log(3.5 + R() * 3, 0.2, 0xb8b0a0));
      } else if (small && (z == 'field' || z == 'farm' || z == 'start') && r < 0.5 && Math.abs(d) > w + 3) {
        // цветы россыпью
        B.lod(1);
        const c = flower[(noise(u / 40, sd * 3) * 2.4 + 2.5) | 0] || flower[0];
        for (let q = 0; q < 7; q++) {
          const X = (R() - 0.5) * 3.4,
            Z = (R() - 0.5) * 3.4,
            h = 0.3 + R() * 0.25;
          B.quad(X - 0.09, h - 0.02, Z - 0.09, X - 0.09, h, Z + 0.09, X + 0.09, h - 0.02, Z + 0.09, X + 0.09, h, Z - 0.09, c, MAT);
          B.quad(X - 0.012, 0, Z, X + 0.012, 0, Z, X + 0.012, h, Z, X - 0.012, h, Z, 0x4f7a34, MAT);
          B.quad(X + 0.012, 0, Z, X - 0.012, 0, Z, X - 0.012, h, Z, X + 0.012, h, Z, 0x4f7a34, MAT);
        }
      } else if (r < 0.05) (B.lod(0), rock(0, 0, 0, Math.min(fit, 0.6 + R() * 0.8), 0.5, Math.min(fit, 0.7)));
    }
  }
  // ---------- лаванда рядами: грядки лежат на склоне, верх лиловый
  {
    const row = (s, q, sd) => {
        const f = fr(s),
          d = sd * (W(s, sd) + 5.5 + q * 2.9),
          P = [];
        for (const [o, h] of [
          [-0.85, -0.1],
          [-0.62, 0.5],
          [-0.2, 0.86],
          [0.24, 0.84],
          [0.64, 0.48],
          [0.85, -0.1],
        ]) {
          const e = d + o + 0.12 * noise(s * 0.7, q + o * 3),
            x = f.x + f.tz * e,
            z = f.z - f.tx * e;
          P.push([x, hAt(x, z) + h * (0.86 + 0.22 * noise(s * 0.9, q * 2.1 + o)), z]);
        }
        return P;
      },
      st = small ? 2.4 : 5;
    for (const sd of [1, -1])
      for (let q = 0; q < (small ? 12 : 5); q++) {
        let p = null;
        for (let s = 0.838 * L; s < 0.922 * L; s += st) {
          const d = sd * (W(s, sd) + 5.5 + q * 2.9);
          if (!free(s, d, W(s, sd) + 4) || Math.abs(fr(s).k * d) > 0.7) {
            p = null;
            continue;
          }
          const c = row(s, q, sd);
          if (p) {
            B.set(0, 0, 0, 0, Math.floor(c[0][0] / 150) + ',' + Math.floor(c[0][2] / 150));
            const I = [];
            for (let j = 0; j < 5; j++) I.push(j, j + 6, j + 1, j + 1, j + 6, j + 7);
            const V = [...p, ...c];
            B.mesh([0, 1, 6, 7].map(i => V[i]), [0, 2, 1, 1, 2, 3], 0x5f6f48, BUSH, 1);
            B.mesh(V, I.slice(6, 24), [0x7d68a8, 0x8a74b4, 0x72609c][(q * 7) % 3], BUSH, 1);
          }
          p = c;
        }
      }
  }
  // ---------- постройки
  const gable = (w, h, d, hr, wall, roof, o = 0.5) => {
    // дом с двускатной крышей, конёк вдоль x
    B.box(-w / 2, w / 2, -1.2, h, -d / 2, d / 2, wall, MAT, 51);
    for (const e of [-1, 1]) {
      B.quad(e * -w * 0.5 - e * o, h - (o * hr * 2) / d, e * (d / 2 + o), e * w * 0.5 + e * o, h - (o * hr * 2) / d, e * (d / 2 + o), e * w * 0.5 + e * o, h + hr, 0, e * -w * 0.5 - e * o, h + hr, 0, roof, TIL);
      B.quad(e * w * 0.5 + e * o, h - (o * hr * 2) / d - 0.12, e * (d / 2 + o), -e * w * 0.5 - e * o, h - (o * hr * 2) / d - 0.12, e * (d / 2 + o), -e * w * 0.5 - e * o, h + hr - 0.12, 0, e * w * 0.5 + e * o, h + hr - 0.12, 0, 0x4a3a2c, MAT);
      B.quad(e * (w / 2), h, e * (d / 2), e * (w / 2), h, -e * (d / 2), e * (w / 2), h + hr, 0, e * (w / 2), h + hr, 0, wall, MAT);
    }
  };
  const win = (x, y, z, w, h, lit = 1) => {
    B.box(x - w / 2 - 0.08, x + w / 2 + 0.08, y - 0.08, y + h + 0.08, z - 0.02, z + 0.05, 0xe9e4d8, MAT, 31);
    B.quad(x - w / 2, y, z + 0.06, x + w / 2, y, z + 0.06, x + w / 2, y + h, z + 0.06, x - w / 2, y + h, z + 0.06, lit ? 0xffd9a0 : 0x24343c, lit ? K.WIN : GLS);
    B.box(x - 0.03, x + 0.03, y, y + h, z + 0.06, z + 0.09, 0xe9e4d8, MAT, 19);
  };
  const place = (u0, u1, d0, d1, r, f, n = 40) => {
    // свободное место на участке
    for (let q = 0; q < n; q++) {
      const s = L * lerp(u0, u1, R()),
        sd = R() < 0.5 ? 1 : -1,
        d = sd * (W(s, sd) + lerp(d0, d1, R())),
        p = go(s, d);
      if (!free(s, d, r + 14) || p.some((v, i) => Math.abs(v - (i ? CZ : CX)) > 1000)) continue;
      const h = [
        [r, r],
        [-r, r],
        [r, -r],
        [-r, -r],
      ].map(([a, b]) => hAt(p[0] + a, p[1] + b));
      if (Math.max(...h) - Math.min(...h) > r * 0.42 || PONDS.some(o => pq(o, ...p) < o.r + 60 && Math.min(...h) < o.y - 0.5)) continue;
      B.y = Math.min(...h) + 0.35;
      f(s, d, sd);
      return p;
    }
    return null;
  };
  const taken = [];
  // ферма: красный амбар, силос, мельница, тюки
  place(0.18, 0.26, 22, 40, 9, () => {
    gable(16, 5.2, 10, 4.4, 0x8a2f26, 0x4a4e54);
    B.box(-2.2, 2.2, 0, 4.2, 5, 5.06, 0x6f241d, MAT, 16);
    for (const e of [-1, 1]) (B.bar(-2.1 * e, 0.1, 5.1, 2.1 * e, 4.1, 5.1, 0.18, 0xe9e4d8, MAT), B.box(e * 2.2 - 0.12, e * 2.2 + 0.12, 0, 4.3, 5, 5.12, 0xe9e4d8, MAT, 19));
    B.box(-2.3, 2.3, 4.2, 4.42, 5, 5.12, 0xe9e4d8, MAT, 31);
    win(0, 6, 5.01, 1.2, 1.2);
    B.cyl(11.5, -2, -1, 11, 2.6, 2.6, 18, 0xb9bec2, MET, 0);
    B.cyl(11.5, -2, 11, 12.8, 2.7, 0.3, 18, 0x9aa0a4, MET);
    for (let q = 1; q < 11; q += 2) B.cyl(11.5, -2, q, q + 0.08, 2.64, 2.64, 18, 0x8a9094, MET, 0);
  });
  place(0.185, 0.265, 45, 95, 6, () => {
    // ветряная мельница
    B.cyl(0, 0, -1, 10, 3.4, 2.3, 12, 0xe6ddc9, MAT, 0);
    B.cyl(0, 0, 10, 12.2, 2.6, 0.2, 12, 0x5a3f2c, MAT);
    B.bar(0, 10.4, 1.6, 0, 10.4, 3.2, 0.3, 0x4a3a2c, MAT);
    for (let q = 0; q < 4; q++) {
      const a = q * 1.5708 + 0.5,
        c = Math.cos(a),
        s = Math.sin(a);
      B.bar(0, 10.4, 3.2, c * 8, 10.4 + s * 8, 3.2, 0.18, 0x4a3a2c, MAT);
      B.quad(c * 1.6, 10.4 + s * 1.6, 3.25, c * 7.9, 10.4 + s * 7.9, 3.25, c * 7.9 - s * 1.5, 10.4 + s * 7.9 + c * 1.5, 3.25, c * 1.6 - s * 1.5, 10.4 + s * 1.6 + c * 1.5, 3.25, 0xf0ead8, CLO);
      B.quad(c * 1.6 - s * 1.5, 10.4 + s * 1.6 + c * 1.5, 3.23, c * 7.9 - s * 1.5, 10.4 + s * 7.9 + c * 1.5, 3.23, c * 7.9, 10.4 + s * 7.9, 3.23, c * 1.6, 10.4 + s * 1.6, 3.23, 0xf0ead8, CLO);
    }
    win(0, 3, 3.0, 0.9, 1.3);
  });
  for (let q = 0; q < 34; q++)
    place(0.1, 0.268, 8, 60, 1.5, () => {
      B.y -= 0.3;
      B.cylZ(0, 0.85, -0.65, 0.65, 0.88, 14, 0xc9a45a, MAT);
    }, 4);
  // лагерь: домики из брёвен, палатки, костёр
  for (let q = 0; q < 6; q++)
    place(0.725, 0.825, 16, 42, 5, () => {
      gable(7.5, 2.9, 6, 2.6, [0x6a4a30, 0x7a5638][q % 2], [0x3f5a48, 0x4a3a30, 0x5a3a30][q % 3], 0.8);
      for (let k = 0; k < 7; k++) for (const e of [-1, 1]) B.box(-3.85, 3.85, k * 0.42, k * 0.42 + 0.34, e * 3 - 0.09, e * 3 + 0.09, 0x7f5c3c, MAT, 55);
      win(-2, 1, 3.1, 1.2, 1.1);
      win(2, 1, 3.1, 1.2, 1.1);
      B.box(-0.55, 0.55, 0, 2.1, 3.05, 3.16, 0x4a2c1c, MAT, 31);
      B.box(-3.8, 3.8, -0.4, 0.05, 3, 5, 0x6a5038, MAT, 63);
      for (const e of [-3.6, 3.6]) B.box(e - 0.09, e + 0.09, 0, 2.7, 4.7, 4.9, 0x5a4028, MAT, 51);
      B.box(1.9, 2.7, 3, 6.6, -1.4, -0.6, 0x7a736a, MAT, 55);
      B.box(-0.12, 0.12, 2.3, 2.5, 3.1, 3.3, 0xffd9a0, LMP, 63);
    });
  for (let q = 0; q < 12; q++)
    place(0.73, 0.822, 9, 26, 2, () => {
      const c = [0xd8622a, 0x2f7a8a, 0xd9a520, 0x4a7a3a][q % 4];
      for (const e of [-1, 1]) {
        B.quad(e * -1.3, 0, e * 1.15, e * 1.3, 0, e * 1.15, e * 1.2, 1.5, 0, e * -1.2, 1.5, 0, c, CLO);
        B.quad(e * 1.3, 0, e * 1.15, e * 1.3, 0, -e * 1.15, e * 1.2, 1.5, 0, e * 1.2, 1.5, 0, e > 0 ? 0x2a2622 : c, CLO);
      }
    });
  // ---------- озеро: пирс, лодочный дом, камыш, лодки
  for (const [PD, piers] of [
    [PONDS[0], [[Math.PI - 0.25, 1], [Math.PI + 0.75, 0]]],
    [PONDS[1], [[2.55, 1], [1.15, 0], [0.5, 0]]],
  ]) {
    const POND = [PD.x, PD.z],
      WY = PD.y - 1.15;
    const near = (a, k = 1) => {
      // точка берега в сторону a
      for (let r = 30; r < 330; r += 1.5) {
        const x = POND[0] + Math.cos(a) * r,
          z = POND[1] + Math.sin(a) * r;
        if (hAt(x, z) > WY + 0.15) return [x, z, r];
      }
      return null;
    };
    for (const [a, big] of piers) {
      const p = near(a);
      if (!p) continue;
      B.set(p[0], WY, p[1], Math.atan2(-Math.cos(a), -Math.sin(a)));
      B.lod(0);
      B.box(-1.2, 1.2, 0.55, 0.7, -3, 24, 0x8a6a4a, MAT, 63);
      for (let q = -2; q < 24; q += 3.2) for (const e of [-1, 1]) B.box(e * 1.1 - 0.1, e * 1.1 + 0.1, -3, 1.3, q - 0.1, q + 0.1, 0x5f4a34, MAT, 55);
      B.box(-3.4, 3.4, 0.55, 0.7, 24, 29, 0x8a6a4a, MAT, 63);
      for (const [x, z, c] of [
        [-2.6, 10, 0xb3382a],
        [2.7, 17, 0x2f6a8a],
        [2.6, 6, 0xe9e4d8],
      ]) {
        B.box(x - 0.7, x + 0.7, -0.25, 0.4, z - 1.9, z + 1.5, c, PNT, 55);
        B.quad(x - 0.7, -0.2, z + 1.5, x + 0.7, -0.2, z + 1.5, x, 0.5, z + 2.7, x - 0.7, 0.4, z + 1.5, c, PNT);
        B.quad(x + 0.7, -0.2, z + 1.5, x + 0.7, 0.4, z + 1.5, x, 0.5, z + 2.7, x, 0.45, z + 2.5, c, PNT);
        for (const q of [-0.9, 0.5]) B.box(x - 0.66, x + 0.66, 0.38, 0.45, z + q - 0.14, z + q + 0.14, 0x9a7a54, MAT, 63);
      }
      if (big) {
        B.x += B.s * -9;
        B.z += B.c * -9;
        B.y = hAt(B.x, B.z) + 0.3;
        gable(9, 3.4, 7, 3, 0x9a4a38, 0x4a4e54, 0.7);
        win(-2.4, 1, 3.55, 1.4, 1.3);
        win(2.4, 1, 3.55, 1.4, 1.3);
        B.box(-0.9, 0.9, 0, 2.5, 3.5, 3.6, 0xe9e4d8, MAT, 31);
      }
    }
    if (small)
      for (let q = 0; q < 150; q++) {
        const a = R() * TAU,
          p = near(a);
        if (!p || noise(a * 6, 2 + PD.x) < -0.15) continue;
        const r = p[2] - 1 - R() * 3;
        B.set(POND[0] + Math.cos(a) * r, WY - 0.3, POND[1] + Math.sin(a) * r, R() * TAU).lod(0);
        for (let k = 0; k < 5; k++) {
          const X = (R() - 0.5) * 2.4,
            Z = (R() - 0.5) * 1.6,
            h = 1.5 + R() * 1.1;
          B.leaf(X, 0, Z, 0.5, h, 0x6f8a3c, 2, k);
          if (k < 2) B.box(X - 0.05, X + 0.05, h, h + 0.32, Z - 0.05, Z + 0.05, 0x5a3a22, MAT, 55);
        }
      }
  }
  // ---------- у самой трассы: посты маршалов, вышки операторов, флаги, световые табло
  for (let s = 260, n = 0; s < L - 160; s += 235, n++) {
    const sd = n % 2 ? 1 : -1,
      w = W(s, sd);
    if (rise(s, sd, L) > 0.5 || !free(s, sd * (w + 2.4), w)) continue;
    go(s, sd * (w + 1.9));
    HUTS.push(new T.Matrix4().makeRotationY(Math.atan2(B.s, B.c)).setPosition(B.x, B.y, B.z));
    if (n % 3 == 1) {
      go(s + 40, sd * (w + 7));
      if (free(s + 40, sd * (w + 7), w + 3)) {
        // вышка оператора
        for (const i of [-1, 1]) for (const j of [-1, 1]) B.bar(i * 1.2, -0.8, j * 1.2, i * 1.0, 7, j * 1.0, 0.09, 0x8f969a, MET);
        for (let q = 0; q < 4; q++) for (const i of [-1, 1]) (B.bar(-1.15, q * 1.75, i * 1.15, 1.1, q * 1.75 + 1.75, i * 1.1, 0.05, 0x8f969a, MET), B.bar(i * 1.15, q * 1.75, -1.15, i * 1.1, q * 1.75 + 1.75, 1.1, 0.05, 0x8f969a, MET));
        B.box(-1.4, 1.4, 7, 7.12, -1.4, 1.4, 0x5a6167, MET, 63);
        for (const e of [-1, 1]) (B.box(-1.4, 1.4, 7.4, 8.1, e * 1.4 - 0.03, e * 1.4 + 0.03, 0x2f5b86, CLO, 48), B.box(e * 1.4 - 0.03, e * 1.4 + 0.03, 7.4, 8.1, -1.4, 1.4, 0x2f5b86, CLO, 3));
        B.box(-0.25, 0.25, 8.2, 8.65, -0.7, 0.2, 0x1a1c1f, PNT, 63);
        B.bar(0, 7.1, 0, 0, 8.2, 0, 0.08, 0x2a2d30, PNT);
      }
    }
  }
  // флаги над стартовой прямой и у трибун
  for (let s = -60; s < 150; s += 14)
    for (const sd of [1, -1]) {
      const w = W(s, sd);
      go(s, sd * (w + (sd > 0 ? 12.5 : 15.5)));
      const y0 = sd > 0 ? 7 : 7.3,
        c = [0xc3121c, 0xf0b51a, 0x143a78, 0x0a7a54][((s + 60) / 14) & 3];
      B.lod(0);
      B.bar(0, y0, 0, 0, y0 + 5.4, 0, 0.09, 0xd8dadc, PNT);
      for (const e of [0, 1]) {
        const X = e ? 0.05 : 1.15,
          Y = e ? 1.15 : 0.05;
        B.quad(X, y0 + 2.6, 0.02, Y, y0 + 2.6, 0.02, Y, y0 + 5.3, 0.02, X, y0 + 5.3, 0.02, c, CLO);
      }
    }
  {
    const col = (g, c) => {
        g = g.index ? g.toNonIndexed() : g;
        g.deleteAttribute('uv');
        const a = new Float32Array(g.attributes.position.count * 3),
          q = new T.Color(c);
        for (let i = 0; i < a.length; i += 3) q.toArray(a, i);
        return g.setAttribute('color', new T.BufferAttribute(a, 3));
      },
      bx = (x0, x1, y0, y1, z0, z1, c) => col(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c),
      mt = fx(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { key: 'std' }),
      put = (g, L, k, cs, o) => {
        if (!L.length) return;
        const m = new T.InstancedMesh(g, mt, L.length);
        L.forEach((M, i) => (m.setMatrixAt(i, M), cs && m.setColorAt(i, new T.Color(cs[i]))));
        m.computeBoundingSphere();
        add(m, 1, 1);
        m.layers.set(2);
        L.forEach((M, i) => solid.push({ k, m: M, ref: [m, i], ...o?.(i) }));
      };
    // пост маршала: тумба, навес на двух стойках и табло
    put(
      mergeGeometries([
        bx(-1.1, 1.1, -0.6, 0.35, -0.8, 0.8, 0x6d7378),
        bx(-1.05, 1.05, 0.35, 1.25, -0.8, -0.74, 0xe0621a),
        ...[-1, 1].map(e => bx(e - 0.05, e + 0.05, 0.35, 2.6, -0.75, 0.75, 0x4a4f54)),
        bx(-1.3, 1.3, 2.6, 2.72, -1.0, 1.0, 0xe9e4d8),
        bx(-1.95, -1.85, 0, 2.5, -0.45, -0.35, 0x2a2d30),
        bx(-2.35, -1.45, 2.3, 3.0, -0.5, -0.36, 0x14181c),
        bx(-2.27, -1.53, 2.38, 2.92, -0.52, -0.5, 0x2dff6a),
      ]),
      HUTS,
      'hut',
    );
    put(
      mergeGeometries([col(new T.CylinderGeometry(1, 1.06, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 1, 0), 0xffffff), ...[-1, 1].map(e => col(new T.CircleGeometry(0.99, 10).rotateY(e > 0 ? 0 : Math.PI).translate(0, 1, e * 0.5), 0xf0d2a4))]),
      LOGS.map(l => l[0]),
      'log',
      LOGS.map(l => l[1]),
      i => ({ a: LOGS[i][2], b: LOGS[i][3] / 2, h: LOGS[i][2] * 2 }),
    );
  }
  const mat = blockMat(A, 0);
  B.finish(add, cells, mat, [620, 150]);
  S.userData.block = { tris: B.tris, meshes: B.meshes };
  // ---------- горы на горизонте: два хребта, снег наверху, лес внизу
  {
    const n = Q.lo ? 180 : 420,
      m = Q.lo ? 9 : 15,
      P = [],
      I = [],
      // хребты: острые гребни трёх размеров, большие собраны в цепи
      ridge = (x, z) => {
        let h = 0,
          a = 0.58,
          f = 1 / 760,
          w = 1;
        for (let k = 0; k < 4; k++) {
          const r = 1 - Math.abs(noise(x * f + k * 17.3, z * f - k * 9.1)) * 1.7,
            q = Math.max(0, r) ** 2 * w;
          h += q * a;
          w = Math.min(1, q * 1.6 + 0.25);
          a *= 0.47;
          f *= 2.15;
        }
        return h;
      };
    for (let j = 0; j < m; j++)
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU,
          t = j / (m - 1),
          r = lerp(1400, 2860, t),
          x = CX + Math.cos(a) * r,
          z = CZ + Math.sin(a) * r,
          big = 0.55 + 0.75 * noise(Math.cos(a) * 1.6 + 4, Math.sin(a) * 1.6),
          e = sstep(0, 0.55, t) * (1 - 0.35 * sstep(0.75, 1, t));
        P.push(x, -26 + e * (60 + ridge(x, z) * 430 * clamp(big, 0.3, 1.2)), z);
      }
    for (let j = 0; j < m - 1; j++)
      for (let i = 0; i < n; i++) {
        const o = j * (n + 1) + i;
        I.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const mm = fx(new T.MeshStandardMaterial({ roughness: 1 }), {
      key: 'mount1',
      u: { tN: U.noiseT },
      vp: 'varying vec3 vW,vNn;',
      v: [['#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vNn=normal;']],
      fp: 'uniform sampler2D tN;varying vec3 vW,vNn;',
      f: [
        [
          '#include <color_fragment>',
          `{vec3 n=texture2D(tN,vW.xz*.0021).rgb,m=texture2D(tN,vec2(vW.x+vW.z,vW.y*2.)*.0052).rgb;float h=vW.y+(n.g-.5)*90.+(m.r-.5)*60.;vec3 fo=mix(vec3(.030,.055,.026),vec3(.075,.10,.036),n.b)*(.7+.7*m.g);vec3 ro=mix(vec3(.17,.165,.165),vec3(.30,.285,.265),m.r)*(.55+.9*m.b);
        vec3 c=mix(fo,ro,smoothstep(120.,210.,h+(1.-vNn.y)*120.));c=mix(c,vec3(.78,.82,.88),smoothstep(270.,320.,h-(1.-vNn.y)*60.));diffuseColor.rgb=c;}`,
        ],
      ],
    });
    add(new T.Mesh(g, mm), 0, 0);
  }
  // ---------- туман в низинах: мягкие пласты, только утром и вечером
  let mist = null;
  if (small) {
    const pos = [],
      sz = [];
    for (let q = 0; q < 900 && pos.length < 90 * 3; q++) {
      const s = R() * L,
        sd = R() < 0.5 ? 1 : -1,
        d = sd * (W(s, sd) + 14 + R() * 120),
        f = fr(s),
        x = f.x + f.tz * d,
        z = f.z - f.tx * d,
        y = hAt(x, z);
      if (dAt(x, z) < 24) continue;
      // низина: вокруг выше, чем здесь; над водой туман всегда
      let up = 0;
      for (let k = 0; k < 6; k++) up += hAt(x + Math.cos(k) * 45, z + Math.sin(k) * 45) - y;
      const lake = PONDS.find(p => pq(p, x, z) < p.r + 40);
      if (up / 6 < 1.6 && !lake) continue;
      pos.push(x, Math.max(y, lake ? lake.y - 1.15 : -1e9) + 1.4 + R(), z);
      sz.push(26 + R() * 30, 3 + R() * 3.4, R() * 10);
    }
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iP', new T.InstancedBufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('iS', new T.InstancedBufferAttribute(new Float32Array(sz), 3));
    g.instanceCount = pos.length / 3;
    const mm = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tN: U.noiseT, uTime: U.time, k: { value: 0 }, fogMap: U.fogMap },
      vertexShader:
        'attribute vec3 iP,iS;varying vec2 q;varying float a,z;varying vec3 w;void main(){q=position.xy;vec4 p=viewMatrix*vec4(iP,1.);float d=-p.z;a=smoothstep(22.,60.,d)*smoothstep(620.,300.,d);p.xy+=position.xy*iS.xy;w=vec3(iP.x+position.x*iS.x,iP.y,iP.z);z=iS.z;gl_Position=projectionMatrix*p;if(a<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
      fragmentShader:
        'uniform sampler2D tN,fogMap;uniform float uTime,k;varying vec2 q;varying float a,z;varying vec3 w;void main(){float n=texture2D(tN,vec2(q.x*.16+z+uTime*.004,q.y*.10+z*.7)).g*.6+texture2D(tN,vec2(q.x*.41-uTime*.006,q.y*.22+z)).r*.4;float e=(1.-q.x*q.x)*(1.-q.y*q.y);float o=smoothstep(.10,.95,e*e*(.5+n))*a*k;vec3 d=normalize(w-cameraPosition);vec3 c=textureLod(fogMap,vec2(atan(d.z,d.x)*.15915494+.5,.52),0.).rgb;gl_FragColor=vec4(c*1.05,o*.42);}',
    });
    mist = new T.Mesh(g, mm);
    mist.frustumCulled = false;
    mist.renderOrder = 5;
    add(mist, 0, 0);
    mist.layers.set(2);
    mist.visible = false;
  }
  let tk = 0;
  const see = cam => {
    if (tk++ % 10 == 0) for (const [o, x, z, f] of cells) o.visible = Math.hypot(x - cam.x, z - cam.z) < f * see.k + 100;
    if (mist && tk % 30 == 1) {
      // закат и сумерки: солнце низко или уже село
      const t = U.tod.value,
        k = t.x > 1 ? 0.85 : t.x > 0.05 && t.x < 0.5 ? 1 : 0;
      mist.visible = k > 0;
      mist.material.uniforms.k.value = k;
    }
  };
  see.k = 1; // лёгкий режим: до какой доли обычной дальности видна мелочь
  return see;
}
