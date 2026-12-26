// Свет витрин у дороги: тёплое пятно на тротуаре перед каждой освещённой лавкой и на краю проезжей части.
// Вся трасса лежит в картинке 4096 на 4: по длине метры дороги, строки 0 и 1 правая и левая сторона (цвет и расстояние от оси до стены),
// строки 2 и 3 то же, но размыто вдоль: дальше от стекла край пятна мягче. В шейдере это два чтения, ламп не прибавляется
import * as T from 'three';
import { locate } from './sim.js';
const W = 4096;
// L: [x левого края, z, x правого края, z, цвет] от houses.js, at(x, z): номер ближайшей точки дороги
export function shopLight(trk, L, at) {
  const dx = trk.L / W,
    c = new Float32Array(W * 6),
    far = new Float32Array(W * 2).fill(99);
  for (const [x0, z0, x1, z1, k] of L) {
    const p = locate(trk, x0, z0, at(x0, z0) * trk.ds),
      q = locate(trk, x1, z1, at(x1, z1) * trk.ds),
      s0 = Math.min(p.s, q.s),
      s1 = Math.max(p.s, q.s),
      d = Math.abs(p.d + q.d) / 2;
    if (d > 30 || p.d * q.d < 0 || s1 - s0 > 40) continue;
    const r = p.d > 0 ? W : 0;
    for (let i = Math.max(0, Math.floor(s0 / dx)); i <= Math.min(W - 1, Math.floor(s1 / dx)); i++) {
      const v = Math.max(0, Math.min(s1, (i + 1) * dx) - Math.max(s0, i * dx)) / dx;
      for (let e = 0; e < 3; e++) c[(r + i) * 3 + e] += k[e] * v;
      far[r + i] = Math.min(far[r + i], d);
    }
  }
  const H = new Uint16Array(W * 16),
    h = T.DataUtils.toHalfFloat,
    sg = 3.2 / dx, // размытие вдоль дороги, метры
    n = Math.ceil(sg * 2.5),
    g = Array.from({ length: n * 2 + 1 }, (_, i) => Math.exp((-(i - n) * (i - n)) / (2 * sg * sg))),
    gs = g.reduce((a, b) => a + b, 0),
    mod = i => ((i % W) + W) % W;
  for (const r of [0, 1])
    for (let i = 0; i < W; i++) {
      // между лавками расстояние до стены берём у ближайшей соседки
      let d = far[r * W + i];
      for (let e = 1; d > 90 && e < 10 / dx; e++) d = Math.min(far[r * W + mod(i + e)], far[r * W + mod(i - e)]);
      if (d > 90) d = 40;
      const o = (r * W + i) * 4;
      for (let e = 0; e < 3; e++) {
        let s = 0;
        for (let j = -n; j <= n; j++) s += c[(r * W + mod(i + j)) * 3 + e] * g[j + n];
        H[o + e] = h(c[(r * W + i) * 3 + e]);
        H[o + W * 8 + e] = h(s / gs);
      }
      H[o + 3] = H[o + W * 8 + 3] = h(d);
    }
  const t = new T.DataTexture(H, W, 4, T.RGBAFormat, T.HalfFloatType);
  t.minFilter = t.magFilter = T.LinearFilter;
  t.wrapS = T.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
// r: метр дороги и расстояние вбок. Возвращает, сколько света витрин доходит до этой точки
export const SHOPG = `uniform sampler2D tSh;uniform float uShL;
vec3 shopG(vec2 r){float v=r.y>0.?.375:.125,u=r.x/uShL;vec4 q=textureLod(tSh,vec2(u,v),0.);float x=q.a-abs(r.y);if(x>13.)return vec3(0.);vec3 b=textureLod(tSh,vec2(u,v+.5),0.).rgb;x=max(x,0.);
 return mix(q.rgb,b,smoothstep(.3,4.,x))*(.55+.45*smoothstep(0.,.7,x))/(1.+x*x*.10)*smoothstep(13.,8.,x);}
`;
