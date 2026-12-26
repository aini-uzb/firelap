// Машина одним куском. Кузов, колёса, салон и водитель из сотни деталей складываются в несколько сеток: краска, стёкла и всё остальное,
// где цвет, шероховатость и свечение записаны в точках. Вид тот же, вызовов видеокарты вместо 130 около 12.
// Настоящие детали никуда не деваются: они прячутся флагом _sk и сразу возвращаются, если панель болтается, отлетела или открыта мастерская
import * as T from 'three';
import { fx, LOW } from './gfx.js';
import { carFx, Hash } from './car.js';

// кости: 0 кузов, 1-4 шина и диск, 5-8 спицы, 9-12 суппорт, 13 руль, 14 шлем, 15 водитель, 16-23 руки, 24-27 смаз диска
const NB = 28,
  NE = 8,
  KEY = /^(dyn|std)(\||$)/,
  ZERO = new T.Matrix4().makeScale(0, 0, 0),
  _i = new T.Matrix4(),
  _a = new T.Matrix4(),
  _n = new T.Matrix3(),
  _v = new T.Vector3();
const BONE = 'attribute vec4 aB;uniform mat4 uBn[' + NB + '];',
  BPOS = '\n{int b_=int(aB.x*255.+.5);if(b_>0)transformed=(uBn[b_]*vec4(transformed,1.)).xyz;}',
  BNOR = '\n{int b_=int(aB.x*255.+.5);if(b_>0){mat3 m_=mat3(uBn[b_]);objectNormal=m_*(objectNormal/max(vec3(dot(m_[0],m_[0]),dot(m_[1],m_[1]),dot(m_[2],m_[2])),1e-8));}}';
// общий материал: всё, что у деталей было своим числом, приходит из точек. aP цвет и шероховатость, aQ металл, лак и его шероховатость, aB кость, лампа, признаки, насколько ближе к глазу
export function uber(v) {
  const m = fx(new T.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.03 }), {
    dyn: 1,
    key: 'uber',
    u: { uBn: v.uBn, uEm: v.uEm },
    vp: BONE + 'attribute vec4 aP,aQ;uniform vec3 uEm[' + NE + '];varying vec4 vP_;varying vec4 vQ_;varying vec3 vE_;',
    v: [
      ['#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + BNOR],
      ['#include <begin_vertex>', '#include <begin_vertex>' + BPOS + '\nvP_=aP;vP_.rgb*=aP.rgb;vQ_=vec4(aQ.xyz,mod(floor(aB.z*255.+.5),2.));vE_=uEm[int(aB.y*255.+.5)];'],
    ],
    fp: 'varying vec4 vP_;varying vec4 vQ_;varying vec3 vE_;',
    f: [
      ['#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=vP_.rgb;'],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=vP_.w;'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor=vQ_.x;'],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance=vE_;'],
      [
        '#include <lights_physical_fragment>',
        T.ShaderChunk.lights_physical_fragment
          .replace('material.clearcoat = clearcoat;', 'material.clearcoat = vQ_.y;')
          .replace('material.clearcoatRoughness = clearcoatRoughness;', 'material.clearcoatRoughness = vQ_.z;'),
      ],
    ],
  });
  carFx(m, { wh: v.lod ? null : v.uWh, ws: v.uWs });
  const f = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    f(s, r);
    s.vertexShader = s.vertexShader
      .replace('vW3=(uWh[3]*wp_).xyz;}', 'vW3=(uWh[3]*wp_).xyz;if(aB.z*255.<1.5)vW0=vW1=vW2=vW3=vec3(99.);}') // колёса под срез не попадают
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nif(aB.w>0.){float L_=length(mvPosition.xyz);vec4 q_=projectionMatrix*vec4(mvPosition.xyz*(1.-aB.w*.255*(1.+L_*.06)/L_),1.);gl_Position.z=q_.z/q_.w*gl_Position.w;}',
      );
    // краска и металл видят живое отражение, резина и ткань только небо; запас тени у них тоже свой
    s.fragmentShader = s.fragmentShader.replace('uniform float uDynK,uDy;', 'uniform float uDynK;').replace('mix(.012,.09,uDy)', 'mix(.012,.09,vQ_.w)').replace('uDynK*uDy)', 'uDynK*vQ_.w)');
  };
  return m;
}
// колёсные наклейки и смаз диска: тот же материал, но слушает кости. У обычной детали номера кости нет, поэтому для неё ничего не меняется
function boned(v, m) {
  if (m._bn) return;
  m._bn = 1;
  const f = m.onBeforeCompile,
    k = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    f(s, r);
    s.uniforms.uBn = v.uBn;
    s.vertexShader = BONE + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + BNOR).replace('#include <begin_vertex>', '#include <begin_vertex>' + BPOS);
  };
  m.customProgramCacheKey = () => k + '|bn';
  m.needsUpdate = true;
}
// сырые числа признака: массив, шаг, начало и множитель
export const rd = a => {
  const I = a.isInterleavedBufferAttribute,
    A = I ? a.data.array : a.array;
  return {
    A,
    s: I ? a.data.stride : a.itemSize,
    o: I ? a.offset : 0,
    k: !a.normalized ? 1 : A instanceof Int8Array ? 1 / 127 : A instanceof Uint8Array ? 1 / 255 : A instanceof Int16Array ? 1 / 32767 : A instanceof Uint16Array ? 1 / 65535 : 1,
  };
};
const b8 = x => Math.max(0, Math.min(255, Math.round(x * 255)));

// лёгкий режим: точки детали ближе gr метров с почти тем же наклоном сливаются в одну, сплющенные треугольники выпадают.
// Сами точки остаются на месте, поэтому вмятины и отлёт панелей работают как раньше
function weld(ix, { P, N }, gr) {
  let lo = Infinity,
    hi = 0;
  for (const j of ix) {
    if (j < lo) lo = j;
    if (j > hi) hi = j;
  }
  if (!ix.length) return ix;
  const H = new Hash(hi - lo + 1),
    to = new Int32Array(hi - lo + 1).fill(-1),
    k = 1 / gr,
    I = new Uint32Array(ix.length);
  const at = j => {
    let t = to[j - lo];
    if (t >= 0) return t;
    const x = N[j * 4],
      y = N[j * 4 + 1],
      z = N[j * 4 + 2],
      ax = Math.abs(x),
      ay = Math.abs(y),
      az = Math.abs(z),
      f = ax > ay && ax > az ? (x > 0 ? 0 : 1) : ay > az ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5,
      h = (((Math.round(P[j * 3] * k) + 512) * 1024 + Math.round(P[j * 3 + 1] * k) + 256) * 4096 + Math.round(P[j * 3 + 2] * k) + 1024) * 6 + f;
    return (to[j - lo] = H.first(h, j));
  };
  let n = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const a = at(ix[i]),
      b = at(ix[i + 1]),
      c = at(ix[i + 2]);
    if (a === b || b === c || a === c) continue;
    I[n++] = a;
    I[n++] = b;
    I[n++] = c;
  }
  return I.slice(0, n);
}
export class Skin {
  constructor(v) {
    this.v = v;
    v.uBn ||= { value: Array.from({ length: NB }, () => new T.Matrix4()) };
    v.uEm ||= { value: Array.from({ length: NE }, () => new T.Vector3()) };
    this.g = new T.Group();
    this.G = [];
    this.by = new Map();
    this.em = [null];
    this.px = {};
    this.pc = new Map();
    this.on = false;
    this.dirty = v.own.size > 0;
    const bone = new Map(),
      bay = new Set(v.bay || []),
      wh = new Map();
    v.wheels.forEach((w, i) => wh.set(w.g, [i, w]));
    bone.set(v.steer, 13).set(v.hlm, 14).set(v.drv, 15);
    (v.arms || []).forEach((a, j) => ['u', 'f', 'e', 'h'].forEach((k, n) => bone.set(a[k], 16 + j * 4 + n)));
    const pk = Object.values(v.pn),
      pans = new Map(pk.map(e => [e.g, e])),
      groups = new Map(),
      holds = (g, o) => {
        for (; o; o = o.parent) if (o === g) return true;
        return false;
      };
    let um = null;
    // деталь → кость, её место относительно кости и панель, на которой она держится
    const place = o => {
      const C = new T.Matrix4();
      let b = 0,
        pan = null;
      for (let p = o; p && p !== v.root && p !== v.body; p = p.parent) {
        if (bone.has(p)) {
          b = bone.get(p);
          break;
        }
        const q = v.wheels.findIndex(w => w.sp === p);
        if (q >= 0) {
          b = (v.wheels[q].sk.some(s => s === o || s.children.includes(o)) ? 5 : 1) + q;
          break;
        }
        const s = v.wheels.findIndex(w => w.sp.parent === p);
        if (s >= 0) {
          b = (v.wheels[s].b === o ? 24 : 9) + s;
          break;
        }
        if (pans.has(p)) {
          pan = pans.get(p);
          continue; // в покое сдвиг панели и обратный сдвиг её начинки дают ноль
        }
        if (pan === null && pans.has(p.parent)) continue;
        p.updateMatrix();
        C.premultiply(p.matrix);
      }
      return { b, C, pan };
    };
    const see = o => {
      for (let p = o; p && p !== v.root; p = p.parent) if (!p.visible && p !== o && !wh.has(p) && !bone.has(p) && !pans.has(p)) return false;
      return true;
    };
    const L = [];
    const go = o => {
      if (o === this.g || o === v.fr || o === v.sp || o === v.nt || o === v.podR) return;
      if (o.isMesh) L.push(o);
      for (const c of o.children) go(c);
    };
    go(v.body);
    for (const w of v.wheels) go(w.g);
    for (const o of L) {
      const m = o.material,
        a = o.geometry.attributes;
      if (o.isInstancedMesh || !m?.isMeshStandardMaterial || !a.normal || bay.has(o) || !see(o)) continue;
      const sk = v.wheels.some(w => w.sk.includes(o) || w.b === o);
      if (!o.visible && !sk) continue;
      const key = m.customProgramCacheKey(),
        u = m !== v.p1 && m !== v.p2 && !m.transparent && !m.map && !m.emissiveMap && !m.alphaTest && !m.polygonOffset && m.side === 0 && !(m.iridescence > 0) && KEY.test(key),
        P = place(o);
      if (!u && P.b && m !== v.blurM && m !== v.let) continue;
      if (m === v.let && !m.visible) continue;
      const gk = u ? 'u' : m.uuid + (a.uv ? 'u' : '') + (a.aE ? 'e' : '') + (a.color ? 'c' : '') + o.renderOrder;
      let G = groups.get(gk);
      if (!G) groups.set(gk, (G = { u, m, ro: o.renderOrder, L: [], nv: 0, ni: 0, a }));
      if (P.b && !u) boned(v, m);
      // кому деталь достанется, когда отлетит: панели, колесу или шлему. Их точки лежат подряд, чтобы кусок рисовался одним вызовом
      const w = v.wheels.findIndex(q => holds(q.g, o)),
        own = P.pan ? P.pan.g : w >= 0 ? v.wheels[w].g : P.b == 14 ? v.hlm : null;
      G.L.push({ o, ...P, key, own, q: P.pan ? 1 + pk.indexOf(P.pan) : w >= 0 ? 100 + w : own ? 200 : 0 });
    }
    for (const G of groups.values()) G.L.sort((a, b) => a.q - b.q);
    for (const G of groups.values()) {
      if (!G.u && G.L.length < 2) continue; // один предмет складывать не с чем
      this.make(G, G.u ? (um ||= uber(v)) : G.m);
    }
    this.um = um;
    // группы, в которых всё уже сложено, движок не обходит совсем
    const all = o => (!o.isMesh || this.by.has(o)) && o.children.every(all);
    this.top = [];
    const mark = o => {
      if (o === this.g) return;
      if (o !== v.body && all(o) && (o.isMesh || o.children.length)) return void this.top.push(o);
      if (o.isMesh && this.by.has(o)) this.top.push(o);
      for (const c of o.children) mark(c);
    };
    for (const c of v.body.children) mark(c);
    for (const w of v.wheels) mark(w.g);
    for (const e of Object.values(v.pn)) this.px[e.k] = 0;
    this.g.visible = false;
    v.body.add(this.g);
    this.shade();
  }
  // навесное бросает тень само, а его детали спрятаны: для карты теней те же точки одной фигурой, видна она только там (main.js)
  shade() {
    const v = this.v,
      L = (v.xt || []).map(o => o.castShadow && this.by.get(o)).filter(Boolean);
    this.sh = null;
    if (!L.length) return;
    const n = L.reduce((a, e) => a + this.len(e), 0),
      P = new Float32Array(n * 3);
    let i = 0;
    this.shL = L.map(e => {
      const k = this.len(e),
        q = e.G.A.P,
        I = e.G.I0,
        i0 = i;
      for (let j = 0; j < k; j++, i++) {
        const t = I[e.i0 + j] * 3;
        P[i * 3] = q[t];
        P[i * 3 + 1] = q[t + 1];
        P[i * 3 + 2] = q[t + 2];
      }
      return { pan: e.pan, i0, k };
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.6, 0), 3.6);
    this.shP = P.slice();
    const o = (this.sh = new T.Mesh(g, v.constructor.spm));
    o.castShadow = true;
    o.visible = false;
    o.frustumCulled = false;
    o.layers.set(1);
    v.body.add(o);
  }
  make(G, mat) {
    const v = this.v;
    let nv = 0,
      ni = 0;
    for (const e of G.L) {
      const g = e.o.geometry,
        n = g.attributes.position.count,
        ix = g.index?.array,
        k = ix ? g.index.count : n,
        mp = new Int32Array(n).fill(-1),
        src = new Uint32Array(Math.min(n, k));
      let c = 0;
      e.ix = new Uint32Array(k);
      for (let i = 0; i < k; i++) {
        const q = ix ? ix[i] : i;
        if (mp[q] < 0) {
          src[c] = q;
          mp[q] = c++;
        }
        e.ix[i] = nv + mp[q];
      }
      e.src = src.slice(0, c);
      e.v0 = nv;
      e.i0 = ni;
      nv += c;
      ni += k;
      e.G = G;
      this.by.set(e.o, e);
    }
    const g = new T.BufferGeometry(),
      A = (G.A = { P: new Float32Array(nv * 3), N: new Int16Array(nv * 4), O: new Uint8Array(nv).fill(255) }),
      b = G.u || G.L.some(e => e.b);
    if (b) A.B = new Uint8Array(nv * 4);
    if (G.u) {
      A.C = new Uint8Array(nv * 4);
      A.Q = new Uint8Array(nv * 4);
    } else {
      if (G.m === v.p1) A.D = new Float32Array(nv);
      if (G.a.uv) A.U = new Float32Array(nv * 2);
      if (G.a.aE) A.E = new Float32Array(nv);
      if (G.a.color) A.K = new Float32Array(nv * 3);
    }
    let I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni),
      k0 = 0;
    for (const e of G.L) {
      this.fill(e);
      if (LOW && !/_glass/.test(e.o.userData.k || '')) e.ix = weld(e.ix, A, v.lod ? 0.024 : /_(paint\d|lensr?|head|brake)$/.test(e.o.userData.k || '') ? 0.013 : 0.024);
      e.n = e.ix.length;
      e.i0 = k0;
      I.set(e.ix, k0);
      k0 += e.n;
      const m = e.o.material,
        a = e.o.geometry.attributes,
        n = e.src.length;
      if (a._ao) {
        const q = rd(a._ao);
        for (let j = 0; j < n; j++) A.O[e.v0 + j] = b8(q.A[e.src[j] * q.s + q.o] * q.k) || 255;
      }
      if (A.B) {
        let slot = 0;
        if (G.u && (m.emissive.getHex() || m === v.dsc || m === v.pipM)) {
          slot = this.em.indexOf(m);
          if (slot < 0 && this.em.length < NE) slot = this.em.push(m) - 1;
          if (slot < 0) slot = 0;
        }
        const f = (/^std/.test(e.key) || m.userData.sky ? 0 : 1) + (m.userData.cut ? 2 : 0),
          bi = Math.round((m.userData.bias || 0) * 1000);
        for (let j = 0, q = e.v0 * 4; j < n; j++, q += 4) {
          A.B[q] = e.b;
          A.B[q + 1] = slot;
          A.B[q + 2] = f;
          A.B[q + 3] = bi;
        }
      }
      if (G.u) {
        const c = m.color,
          K = m.vertexColors && a.color ? rd(a.color) : null,
          r = b8(m.roughness),
          t = b8(m.metalness),
          cc = b8(m.clearcoat || 0),
          cr = b8(m.clearcoatRoughness || 0);
        for (let j = 0, q = e.v0 * 4; j < n; j++, q += 4) {
          const i = K ? e.src[j] * K.s + K.o : 0;
          A.C[q] = b8(Math.sqrt(c.r * (K ? K.A[i] * K.k : 1)));
          A.C[q + 1] = b8(Math.sqrt(c.g * (K ? K.A[i + 1] * K.k : 1)));
          A.C[q + 2] = b8(Math.sqrt(c.b * (K ? K.A[i + 2] * K.k : 1)));
          A.C[q + 3] = r;
          A.Q[q] = t;
          A.Q[q + 1] = cc;
          A.Q[q + 2] = cr;
        }
      }
      for (const [k, s, D] of [['uv', 2, A.U], ['aE', 1, A.E], ['color', 3, A.K]]) {
        if (!D) continue;
        const q = rd(a[k]);
        for (let j = 0; j < n; j++) for (let i = 0; i < s; i++) D[(e.v0 + j) * s + i] = q.A[e.src[j] * q.s + q.o + i] * q.k;
      }
      e.ix = null;
    }
    const at = (k, d, s, n) => d && g.setAttribute(k, new T.BufferAttribute(d, s, n));
    at('position', A.P, 3);
    at('normal', A.N, 4, true);
    at('_ao', A.O, 1, true);
    at('aB', A.B, 4, true); // доли от 255: целые числа видеокарта Windows разбирает через отдельную сборку шейдера
    at('aP', A.C, 4, true);
    at('aQ', A.Q, 4, true);
    at('aD', A.D, 1);
    at('uv', A.U, 2);
    at('aE', A.E, 1);
    at('color', A.K, 3);
    if (k0 < ni) I = I.slice(0, k0);
    g.setIndex(new T.BufferAttribute(I, 1));
    G.I0 = I.slice();
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.6, 0), 3.6);
    const o = (G.o = new T.Mesh(g, mat));
    o.receiveShadow = true;
    o.layers.set(1);
    o.renderOrder = G.ro;
    this.g.add(o);
    this.G.push(G);
    if (G.m === v.blurM) this.blur = o;
  }
  // точки детали: из её сетки в место кости
  fill(e) {
    const g = e.o.geometry,
      { P, N, D } = e.G.A,
      p = rd(g.attributes.position),
      n = rd(g.attributes.normal),
      d = D && g.attributes.aD ? g.attributes.aD.array : null,
      C = e.C.elements,
      M = _n.getNormalMatrix(e.C).elements,
      K = 32767,
      S = e.src;
    for (let j = 0, a = e.v0 * 3, b = e.v0 * 4; j < S.length; j++, a += 3, b += 4) {
      let i = S[j] * p.s + p.o,
        x = p.A[i] * p.k,
        y = p.A[i + 1] * p.k,
        z = p.A[i + 2] * p.k;
      P[a] = C[0] * x + C[4] * y + C[8] * z + C[12];
      P[a + 1] = C[1] * x + C[5] * y + C[9] * z + C[13];
      P[a + 2] = C[2] * x + C[6] * y + C[10] * z + C[14];
      i = S[j] * n.s + n.o;
      x = n.A[i];
      y = n.A[i + 1];
      z = n.A[i + 2];
      const X = M[0] * x + M[3] * y + M[6] * z,
        Y = M[1] * x + M[4] * y + M[7] * z,
        Z = M[2] * x + M[5] * y + M[8] * z,
        l = K / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
      N[b] = Math.round(X * l);
      N[b + 1] = Math.round(Y * l);
      N[b + 2] = Math.round(Z * l);
      if (D) D[e.v0 + j] = d ? d[S[j]] : 0;
    }
  }
  up(e) {
    const g = e.G.o.geometry.attributes,
      n = e.src.length;
    for (const [k, s] of [['position', 3], ['normal', 4], ['aD', 1]]) {
      if (!g[k]) continue;
      g[k].addUpdateRange(e.v0 * s, n * s);
      g[k].needsUpdate = true;
    }
  }
  // вмятина: у помятой детали точки уже посчитаны в координатах кузова, порядок их тот же (flat в car.js и make здесь берут точки по первой встрече).
  // Переписываем и отправляем видеокарте только сдвинутые, по кускам в 256 точек
  dent(o, hit, n) {
    const e = this.by.get(o);
    if (!e || n !== e.src.length) return;
    const g = o.geometry.attributes,
      p = g.position.array,
      r = g.normal.array,
      d = g.aD?.array,
      { P, N, D } = e.G.A,
      G = e.G.o.geometry.attributes,
      K = 32767,
      v = e.v0;
    e.bad = 1;
    for (let b = 0; b < n; b += 256) {
      const z = Math.min(n, b + 256);
      let any = 0;
      for (let j = b; j < z; j++) {
        if (!hit[j]) continue;
        any = 1;
        const a = (v + j) * 3,
          c = (v + j) * 4;
        P[a] = p[j * 3];
        P[a + 1] = p[j * 3 + 1];
        P[a + 2] = p[j * 3 + 2];
        N[c] = Math.round(r[j * 3] * K);
        N[c + 1] = Math.round(r[j * 3 + 1] * K);
        N[c + 2] = Math.round(r[j * 3 + 2] * K);
        if (D && d) D[v + j] = d[j];
      }
      if (!any) continue;
      G.position.addUpdateRange((v + b) * 3, (z - b) * 3);
      G.normal.addUpdateRange((v + b) * 4, (z - b) * 4);
      if (D) G.aD.addUpdateRange(v + b, z - b);
    }
    G.position.needsUpdate = G.normal.needsUpdate = true;
    if (D) G.aD.needsUpdate = true;
  }
  // панель болтается или отлетела: её рисуют настоящие детали, а здесь её треугольники схлопнуты
  pan(k, off) {
    this.px[k] = off;
    const P = this.v.pn[k];
    for (const [o, e] of this.by) {
      if (e.pan !== P) continue;
      const I = e.G.o.geometry.index,
        n = this.len(e);
      if (off) I.array.fill(e.v0, e.i0, e.i0 + n);
      else I.array.set(e.G.I0.subarray(e.i0, e.i0 + n), e.i0);
      I.addUpdateRange(e.i0, n);
      I.needsUpdate = true;
    }
    if (this.sh)
      for (const e of this.shL) {
        if (e.pan !== P) continue;
        const a = this.sh.geometry.attributes.position;
        if (off) a.array.fill(0, e.i0 * 3, (e.i0 + e.k) * 3);
        else a.array.set(this.shP.subarray(e.i0 * 3, (e.i0 + e.k) * 3), e.i0 * 3);
        a.needsUpdate = true;
      }
    this.flag();
  }
  // закладки кузова L (чёрный пол, перегородки под крышками): пока видна настоящая начинка машины (bay.js), их здесь нет
  hide(L, off) {
    for (const o of L) {
      const e = this.by.get(o);
      if (!e) continue;
      const I = e.G.o.geometry.index,
        n = this.len(e);
      if (off) I.array.fill(e.v0, e.i0, e.i0 + n);
      else I.array.set(e.G.I0.subarray(e.i0, e.i0 + n), e.i0);
      I.addUpdateRange(e.i0, n);
      I.needsUpdate = true;
    }
  }
  len(e) {
    if (e.n != null) return e.n;
    const g = e.o.geometry;
    return g.index ? g.index.count : g.attributes.position.count;
  }
  // оторванная панель, колесо или шлем: тот же кусок общей сетки, один-два вызова вместо десятка и без копирования деталей
  piece(grp) {
    const v = this.v;
    let p = this.pc.get(grp);
    if (!p) {
      const M = [],
        e = Object.values(v.pn).find(q => q.g === grp),
        c = new T.Vector3(),
        bn = e ? null : { value: Array.from({ length: NB }, () => new T.Matrix4()) };
      for (const G of this.G) {
        const L = G.L.filter(q => q.own === grp);
        if (!L.length || (bn && !G.u)) continue;
        const g = new T.BufferGeometry(),
          i0 = L[0].i0,
          n = L.reduce((a, q) => a + this.len(q), 0);
        g.attributes = G.o.geometry.attributes;
        g.setIndex(new T.BufferAttribute(G.I0.slice(i0, i0 + n), 1));
        g.boundingSphere = new T.Sphere(e ? e.bb.getCenter(new T.Vector3()) : new T.Vector3(), e ? e.bb.getSize(_v).length() / 2 + 0.3 : 0.8);
        M.push([g, bn ? uber({ uBn: bn, uEm: v.uEm, uWh: v.uWh, uWs: v.uWs, lod: v.lod }) : G.o.material]);
      }
      if (!M.length) return null;
      if (e) e.bb.getCenter(c).sub(e.o);
      else if (grp === v.hlm) c.set(0, 0.62, 0);
      this.pc.set(grp, (p = { M, c, at: e ? e.o.clone().negate() : null, bn }));
    }
    const i = v.wheels.findIndex(w => w.g === grp);
    if (i >= 0) {
      const w = v.wheels[i],
        B = p.bn.value;
      for (const o of [w.s, w.cam, w.sp.parent, w.sp]) o.updateMatrix();
      B[9 + i].multiplyMatrices(w.s.matrix, w.cam.matrix).multiply(w.sp.parent.matrix);
      B[1 + i].multiplyMatrices(B[9 + i], w.sp.matrix);
      B[5 + i].copy(B[1 + i]);
    }
    const k = new T.Group();
    for (const [g, m] of p.M) {
      const o = new T.Mesh(g, m);
      if (p.at) o.position.copy(p.at);
      o.receiveShadow = true;
      o.layers.set(1);
      k.add(o);
    }
    return { k, c: p.c };
  }
  heal() {
    for (const e of this.by.values())
      if (e.bad) {
        e.bad = 0;
        this.fill(e);
        this.up(e);
      }
  }
  flag() {
    const v = this.v;
    for (const o of this.top) o._sk = this.on;
    if (!this.on) return;
    for (const k in this.px)
      if (this.px[k]) {
        const free = o => {
          o._sk = false;
          o.children.forEach(free);
        };
        v.pn[k] && free(v.pn[k].g);
      }
  }
  // on: рисует общая сетка; far: деталей нет, но и сетку заменила дальняя модель
  show(on, far) {
    if (on !== this.on) {
      this.on = on;
      this.flag();
    }
    this.g.visible = on && !far;
  }
  // раз в кадр перед отрисовкой: где сейчас колёса, руль, руки и как горят лампы
  tick() {
    const v = this.v,
      B = v.uBn.value,
      E = v.uEm.value;
    for (const k in this.px) {
      if (!v.pn[k]) continue; // спойлер сняли, новая сетка ещё собирается
      const off = v.pn[k].st ? 1 : 0;
      if (off !== this.px[k]) this.pan(k, off);
    }
    v.body.updateMatrix();
    _i.copy(v.body.matrix).invert();
    let bl = false;
    for (let i = 0; i < 4; i++) {
      const w = v.wheels[i],
        sd = w.sp.parent;
      if (w.gone || !w.g.visible) {
        B[1 + i].copy(ZERO);
        B[5 + i].copy(ZERO);
        B[9 + i].copy(ZERO);
        B[24 + i].copy(ZERO);
        continue;
      }
      w.g.updateMatrix();
      w.s.updateMatrix();
      w.cam.updateMatrix();
      sd.updateMatrix();
      w.sp.updateMatrix();
      _a.multiplyMatrices(_i, w.g.matrix).multiply(w.s.matrix).multiply(w.cam.matrix).multiply(sd.matrix);
      B[9 + i].copy(_a);
      B[1 + i].multiplyMatrices(_a, w.sp.matrix);
      const k = w.sk.length ? w.sk[0].visible : true;
      B[5 + i].copy(k ? B[1 + i] : ZERO);
      if (w.b.visible) bl = true;
      B[24 + i].copy(w.b.visible ? _a : ZERO);
    }
    if (this.blur) this.blur.visible = bl;
    const st = (n, o) => {
      if (!o.visible) return void B[n].copy(ZERO);
      o.updateMatrix();
      B[n].copy(o.matrix);
    };
    st(13, v.steer);
    st(14, v.hlm);
    st(15, v.drv);
    if (v.arms) {
      const G = v.armG;
      if (G.visible) G.updateMatrix();
      for (let j = 0; j < 2; j++) {
        const a = v.arms[j];
        for (let n = 0; n < 4; n++) {
          const o = n == 0 ? a.u : n == 1 ? a.f : n == 2 ? a.e : a.h,
            q = B[16 + j * 4 + n];
          if (!G.visible) q.copy(ZERO);
          else {
            o.updateMatrix();
            q.multiplyMatrices(G.matrix, o.matrix);
          }
        }
      }
    }
    for (let i = 1; i < this.em.length; i++) {
      const m = this.em[i],
        k = m.emissiveIntensity;
      E[i].set(m.emissive.r * k, m.emissive.g * k, m.emissive.b * k);
    }
  }
  free() {
    this.show(false);
    this.v.body.remove(this.g);
    if (this.sh) {
      this.v.body.remove(this.sh);
      this.sh.geometry.dispose();
    }
    for (const G of this.G) G.o.geometry.dispose();
    for (const p of this.pc.values()) for (const [g, m] of p.M) (g.dispose(), p.bn && m.dispose());
    this.um?.dispose();
    this.by.clear();
  }
}
