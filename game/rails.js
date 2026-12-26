// Ограда открытых карт секциями по четыре метра: отбойник, доски, каменная кладка, бетон, стальные перила моста.
// Каждая секция отдельный предмет в общем списке: solid.js её ломает, гнёт и роняет. Лицо секции смотрит в сторону -x
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fenceMat, FCOL } from './surf.js';
import { rng } from './sim.js';
import { U } from './gfx.js';
export const LEN = 4.06;
// насколько дальше края стоит середина секции, чтобы лицо было вплотную к борту машины
export const OFF = { guard: 0.17, wood: 0.17, stone: 0.24, conc: 0.27, steel: 0.13 };
export const SOUND = { guard: 'metal', wood: 'wood', stone: 'brick', conc: 'conc', steel: 'steel' };
const col = (g, c) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    const a = new Float32Array(g.attributes.position.count * 3),
      q = new T.Color(c);
    for (let i = 0; i < a.length; i += 3) q.toArray(a, i);
    return g.setAttribute('color', new T.BufferAttribute(a, 3));
  },
  B = (w, h, d, x, y, z, n = 1) => new T.BoxGeometry(w, h, d, 1, 1, n).translate(x, y, z);
// профиль, вытянутый вдоль дороги
const ext = (P, c, n = 10, shut = 0) => {
  const V = [],
    Nn = [],
    I = [],
    m = P.length,
    nn = P.map((p, i) => {
      const a = P[shut ? (i + m - 1) % m : Math.max(0, i - 1)],
        b = P[shut ? (i + 1) % m : Math.min(m - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    }),
    K = shut ? m + 1 : m;
  for (let q = 0; q <= n; q++)
    for (let i = 0; i < K; i++) {
      const p = P[i % m],
        e = nn[i % m];
      V.push(p[0], p[1], (q / n - 0.5) * (LEN + 0.02));
      Nn.push(e[0], e[1], 0);
    }
  for (let q = 0; q < n; q++)
    for (let i = 0; i < K - 1; i++) {
      const o = q * K + i;
      I.push(o, o + 1, o + K, o + 1, o + K + 1, o + K);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(V, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3));
  g.setIndex(I);
  return col(g, c);
};
const tube = (x, y, r, c, n = 9) => ext(Array.from({ length: 9 }, (_, i) => [x + Math.cos((i / 9) * 6.2832) * r, y + Math.sin((i / 9) * 6.2832) * r]), c, n, 1);
const WAVE = [
  [0.0, 0.5],
  [-0.03, 0.505],
  [-0.082, 0.545],
  [-0.086, 0.6],
  [-0.03, 0.648],
  [-0.026, 0.7],
  [-0.08, 0.748],
  [-0.082, 0.8],
  [-0.03, 0.842],
  [0.0, 0.848],
];
// камень сухой кладки: коробка со сбитыми углами
const lump = (w, h, d, x, y, z, R) => {
  const g = new T.BoxGeometry(w, h, d, 1, 1, 1),
    p = g.attributes.position,
    M = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.sign(v)).join();
    if (!M.has(k)) M.set(k, [1 - R() * 0.24, 1 - R() * 0.2, 1 - R() * 0.2]);
    const e = M.get(k);
    p.setXYZ(i, p.getX(i) * e[0], p.getY(i) * e[1], p.getZ(i) * e[2]);
  }
  g.computeVertexNormals();
  return g.translate(x, y, z);
};
// световозвращатель на каждой секции: днём оранжевый прямоугольник, ночью горит от своих фар. Вдали он растёт до пары точек экрана, чтобы не мигал
const RC = 0xe0541a,
  RZ = 1.5,
  RY = 0.674,
  RFV = `
vRf=step(.7,color.r)*step(color.b,.05);
#ifdef USE_INSTANCING
if(vRf>.5&&uNight>.3){float rd=distance(cameraPosition,(modelMatrix*instanceMatrix*vec4(position,1.)).xyz),rk=clamp(rd*.02-.5,0.,2.6);transformed.yz+=(position.yz-vec2(${RY},${RZ}))*rk;transformed.x-=min(rk,1.)*.06;}
#endif
`,
  RFC = `if(vRf>.5){float rd=length(vViewPosition);totalEmissiveRadiance+=vec3(1.,.22,.02)*2.8*smoothstep(.35,1.,uNight)*exp(-rd*.011)*smoothstep(.62,.92,vViewPosition.z/rd)*smoothstep(4.,12.,rd);}`;
const SHAPE = {
  guard: () => [
    ext(WAVE, 0xb9bfc4, 12),
    ext([...WAVE].reverse().map(p => [p[0] + 0.007, p[1]]), 0x8f979c, 12),
    ...[-1, 1].flatMap(z => [
      col(B(0.012, 0.92, 0.12, 0.05, 0.42, z), 0x7c858b),
      col(B(0.09, 0.92, 0.012, 0.095, 0.42, z - 0.055), 0x7c858b),
      col(B(0.09, 0.92, 0.012, 0.095, 0.42, z + 0.055), 0x6c757b),
      col(B(0.06, 0.2, 0.07, 0.015, 0.674, z), 0x8a9297),
    ]),
    col(B(0.014, 0.07, 0.11, -0.036, RY, RZ), RC),
  ],
  // деревянный отбойник: толстые брёвна на стойках, внутри стальная полоса. Держит машину на любой скорости
  wood: () => [
    ...[0.42, 0.78].flatMap((y, i) => [
      ext(Array.from({ length: 9 }, (_, q) => [0.02 - Math.cos((q / 8 - 0.5) * Math.PI) * 0.15, y - 0.15 + (q / 8) * 0.3]), [0x7a5633, 0x86603a][i], 8),
      col(B(0.02, 0.24, LEN + 0.01, 0.03, y, 0, 8), 0x43484d),
    ]),
    ...[-1.015, 1.015].flatMap(z => [col(B(0.2, 1.3, 0.2, 0.15, 0.32, z), 0x64442a), col(B(0.23, 0.04, 0.23, 0.15, 0.985, z), 0x43484d)]),
    col(B(0.05, 0.07, 0.11, -0.11, RY, RZ), RC),
  ],
  stone: () => {
    const R = rng(77),
      G = [];
    for (let r = 0; r < 4; r++) {
      let z = -LEN / 2 - (r % 2) * 0.2;
      while (z < LEN / 2) {
        const w = 0.34 + R() * 0.46;
        G.push(col(lump(0.5 - r * 0.025, 0.27, w + 0.05, 0.13 + (R() - 0.5) * 0.05, 0.1 + r * 0.225, z + w / 2, R), [0x8f887a, 0x7d776b, 0x9a917f, 0x86806f][(R() * 4) | 0]));
        z += w;
      }
    }
    for (let z = -LEN / 2 + 0.16; z < LEN / 2; z += 0.31) G.push(col(lump(0.46, 0.2, 0.3, 0.13, 0.99, z, R), [0x99907f, 0x837c6e][(R() * 2) | 0]));
    G.push(col(B(0.06, 0.07, 0.11, -0.09, RY, RZ), RC));
    return G;
  },
  conc: () => [
    ext(
      [
        [-0.2, 0],
        [-0.2, 0.09],
        [-0.13, 0.3],
        [-0.075, 1.02],
        [-0.03, 1.07],
        [0.13, 1.07],
        [0.175, 1.02],
        [0.23, 0.3],
        [0.3, 0.09],
        [0.3, 0],
      ],
      0xa9a59c,
      1,
    ),
    col(B(0.014, 0.07, 0.11, -0.106, RY, RZ), RC),
  ],
  steel: () => [
    col(B(0.34, 0.3, LEN, 0.1, 0.13, 0), 0x8d9296),
    tube(0.02, 0.5, 0.034, 0xb9bfc4),
    tube(0.02, 0.76, 0.034, 0xb9bfc4),
    tube(0.03, 1.14, 0.058, 0xc9ced2),
    ...[-1.52, 0.5].flatMap(z => [col(B(0.05, 1.1, 0.13, 0.09, 0.62, z), 0x6f777d), col(B(0.13, 0.03, 0.2, 0.09, 0.27, z), 0x5d656b)]),
    col(B(0.012, 0.3, 0.05, -0.02, 0.63, RZ), 0x6f777d),
    col(B(0.014, 0.07, 0.11, -0.032, RY, RZ), RC),
  ],
};
// put(форма, материал, список матриц) кладёт секции в мир и отдаёт [сетка, номер] каждой
export function rails(SEC, put) {
  const vf = (p, o) =>
      fenceMat({ vertexColors: true, roughness: 0.62, metalness: 0.15, ...p }, { ...o, key: 'r' + o.key, col: o.col + RFC, u: { uNight: U.night }, vp: 'uniform float uNight;varying float vRf;', v: RFV, fp: 'uniform float uNight;varying float vRf;' }),
    iron = vf({ roughness: 0.4, metalness: 0.72 }, { key: 'm', col: FCOL.steel }),
    mat = {
      guard: iron,
      steel: iron,
      wood: vf({ roughness: 0.82, metalness: 0 }, { key: 'w', bare: 0, col: FCOL.wood, bump: 1 }),
      stone: vf({ roughness: 0.95, metalness: 0 }, { key: 'st', bare: 0, col: 'c*=.70+.55*nq.r;c=mix(c,vec3(.075,.095,.035),smoothstep(.55,.75,nq.b+.2*nw.r)*.6);', bump: 0 }),
      conc: vf({ roughness: 0.9, metalness: 0 }, { key: 'c', bare: 0, col: FCOL.conc, bump: 1 }),
    };
  for (const k in SHAPE) {
    const L = SEC.flat().filter(s => s && s.k == k && !s.no); // no: твёрдая, но не видна, на её месте стена
    if (!L.length) continue;
    const refs = put(mergeGeometries(SHAPE[k]()), mat[k], L.map(s => s.m), k == 'stone' ? 520 : 460);
    L.forEach((s, i) => (s.ref = refs[i]));
  }
}
