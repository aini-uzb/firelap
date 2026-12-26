// Камни, скальные выступы, валежник, папоротник и кусты открытых карт: настоящие модели (Poly Haven, CC0) по три ступени густоты.
// Сетки assets/scat.bin и сжатые картинки assets/tex/scat.bc делают tools/land/scat_geo.py и scat.py. Все картинки в одном наборе слоёв, поэтому материалов два: твёрдое и зелень.
// Скалы и камни расставлены один раз, подлесок растёт клетками вокруг машины. Каждые несколько кадров списки собираются заново: только то, что впереди, и той густоты, какая видна.
// В лёгком режиме и без сжатых картинок этого слоя нет: там хватает камня из самой земли
import * as T from 'three';
import { U, fx, RICH, thriftShadow } from './gfx.js';
import { HAVE, groundU, groundWords, layers } from './tex.js';
import { within } from './lands.js';
import { frame, rng, clamp, lerp, sstep, noise } from './sim.js';
let come = null;
export const scatLoad = () =>
  RICH && HAVE.bc
    ? (come ||= Promise.all(
        ['assets/scat.bin', 'assets/tex/scat.bc'].map(async p => {
          const q = await fetch(p);
          if (!q.ok) throw Error(p + ' ' + q.status);
          return q.arrayBuffer();
        }),
      ).catch(e => (console.warn('камни не прочитались:', e), null)))
    : null;
// какие камни на каком участке: сколько на метр дороги с каждой стороны, из чего, насколько крупные
const M = ['moss1', 'moss3', 'moss4', 'moss5', 'mosb13'],
  B = ['boula', 'slaba', 'boula'],
  ZONE = {
    farm: [0.012, [...B, 'moss3'], 0.8],
    shore: [0.05, [...B, 'moss1', 'shora'], 1],
    village: [0.004, B, 0.6],
    pine: [0.085, [...M, ...M, 'boula', 'stmpa', 'trnka', 'stmpa'], 1],
    gorge: [0.2, [...M, ...B, 'shora', 'trnka'], 1.25],
    mount: [0.14, [...M, ...B, ...B, 'stmpa'], 1.15],
    heath: [0.24, [...B, ...B, 'shora', 'moss4'], 1.3],
    lake: [0.05, [...M, 'shora', 'boula', 'trnka'], 1],
    birch: [0.05, [...M, 'stmpa', 'trnka'], 0.8],
    lavender: [0.006, B, 0.7],
    camp: [0.035, [...M, 'stmpa', 'stmpa', 'trnka'], 0.8],
    start: [0.008, B, 0.7],
  },
  FERN = ['fernb', 'fernc'],
  SHRB = ['shrba', 'shrbb', 'shrbd'],
  RR = ['boula', 'slaba', 'nuba', 'boula'],
  // чем карты отличаются: камни по участкам, чем закрыты обрывы (большие, средние, малые), подлесок (папоротник, густота), краска камня, что лежит на нём сверху и у подошвы, краска кустов
  LOOK = {
    les: {
      zone: ZONE,
      big: [['clfca', 'mntsa', 'clfba', 'clfaa'], ['mntsa', 'clfba', 'clfaa'], ['clfba', 'mntsa', 'clfaa']],
      mid: [['clfba', 'clfaa'], ['mntsa', 'clfaa']],
      fern: 1, thick: 1, tint: '', top: '.050,.070,.020', foot: '.060,.058,.034', topK: [0.85, 0.62], leaf: '1.', shore: ['shora', 'boula', 'moss1'],
    },
    sea: {
      zone: {
        start: [0.012, B, 0.7],
        port: [0.004, B, 0.5],
        corn: [0.16, [...RR, 'shora', 'shora'], 1.2],
        grove: [0.05, RR, 0.8],
        serp: [0.15, [...RR, 'shora'], 1.2],
        ridge: [0.2, [...RR, 'slaba'], 1.25],
        pinia: [0.05, [...RR, 'stmpa', 'trnka'], 0.9],
        vine: [0.006, B, 0.7],
        town: [0.004, B, 0.6],
        field: [0.01, B, 0.7],
        pine: [0.05, [...RR, 'stmpa', 'trnka'], 0.9],
        beach: [0.06, [...B, 'shora', 'nuba'], 0.9],
      },
      big: [['clfca', 'clfba', 'mntsa', 'clfaa'], ['clfca', 'clfba', 'clfaa'], ['clfba', 'clfca', 'clfaa']],
      mid: [['clfba', 'clfaa'], ['clfaa']],
      fern: 0, thick: 0.55, tint: 'float lb=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(lb),c,.55)*vec3(1.75,1.55,1.24);', top: '.150,.140,.062', foot: '.180,.140,.085', topK: [0.5, 0.35], leaf: 'vec3(1.30,1.12,.86)', shore: ['shora', 'boula', 'nuba'],
    },
    red: {
      zone: {
        start: [0.012, RR, 0.7],
        plain: [0.03, RR, 0.8],
        gate: [0.12, RR, 1.3],
        canyon: [0.24, RR, 1.35],
        serp: [0.16, RR, 1.2],
        mesa: [0.14, RR, 1.1],
        motel: [0.02, RR, 0.7],
        river: [0.12, RR, 1.2],
        cactus: [0.09, RR, 1],
        ghost: [0.02, RR, 0.7],
        arch: [0.16, RR, 1.3],
        wash: [0.15, RR, 1.2],
      },
      big: [['clfba', 'clfaa'], ['clfba', 'mntsa', 'clfaa'], ['clfba', 'clfaa']],
      mid: [['clfba', 'clfaa'], ['clfaa']],
      fern: 0, thick: 0.4, tint: 'float lb=dot(c,vec3(.2126,.7152,.0722));c=mix(lb*vec3(2.42,1.05,.58),lb*vec3(2.5,1.5,.95),smoothstep(.45,.62,texture2D(tN,vec2(vSw.y*.043,.4)).g));', top: '.330,.150,.072', foot: '.300,.135,.062', topK: [0.42, 0.45], leaf: 'vec3(2.3,1.38,.95)', shore: ['boula', 'nuba', 'slaba'],
    },
    fan: {
      zone: { start: [0.012, B, 0.7], cliff: [0.22, RR, 1.25], mount: [0.18, RR, 1.2], heath: [0.2, RR, 1.3], pine: [0.08, [...RR, 'stmpa', 'trnka'], 0.95], camp: [0.05, [...RR, 'stmpa'], 0.9], lake: [0.06, [...B, 'shora', 'nuba'], 0.9] },
      big: [['clfca', 'mntsa', 'clfba', 'clfaa'], ['mntsa', 'clfba', 'clfaa'], ['clfba', 'mntsa', 'clfaa']],
      mid: [['clfba', 'clfaa'], ['mntsa', 'clfaa']],
      fern: 0, thick: 0.7, tint: '', top: '.074,.084,.030', foot: '.090,.082,.056', topK: [0.6, 0.45], leaf: 'vec3(1.12,1.04,.86)', shore: ['shora', 'boula', 'moss1'],
    },
    dry: {
      zone: { start: [0.003, B, 0.5], box: [0, B, 0.5], hub: [0.01, B, 0.6], yard: [0, B, 0.5], sheds: [0, B, 0.5], rail: [0.02, B, 0.6] },
      big: [['clfba', 'clfaa'], ['clfba', 'mntsa', 'clfaa'], ['clfba', 'clfaa']],
      mid: [['clfba', 'clfaa'], ['clfaa']],
      fern: 0, thick: 0.3, tint: 'float lb=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(lb),c,.6)*vec3(1.4,1.28,1.08);', top: '.170,.150,.080', foot: '.170,.150,.110', topK: [0.4, 0.35], leaf: 'vec3(1.5,1.25,.8)', shore: ['boula', 'nuba', 'slaba'],
    },
    salt: {
      zone: { start: [0.002, B, 0.5], flat: [0.002, B, 0.5], dam: [0.02, B, 0.7], tech: [0.002, B, 0.5], works: [0.002, B, 0.5] },
      big: [['clfba', 'clfaa'], ['clfba', 'mntsa', 'clfaa'], ['clfba', 'clfaa']],
      mid: [['clfba', 'clfaa'], ['clfaa']],
      fern: 0, thick: 0.2, tint: 'float lb=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(lb),c,.4)*vec3(1.9,1.82,1.68);', top: '.360,.345,.315', foot: '.380,.365,.335', topK: [0.4, 0.35], leaf: 'vec3(1.6,1.35,.9)', shore: ['shora', 'boula', 'nuba'],
    },
    tash: {
      zone: { start: [0.002, B, 0.5], alley: [0, B, 0.5], canal: [0, B, 0.5], park: [0.05, RR, 0.8], modern: [0, B, 0.5], ring: [0.004, B, 0.6] },
      big: [['clfca', 'clfba', 'mntsa', 'clfaa'], ['clfca', 'clfba', 'clfaa'], ['clfba', 'clfca', 'clfaa']],
      mid: [['clfba', 'clfaa'], ['clfaa']],
      fern: 0, thick: 0.35, tint: '', top: '.060,.090,.026', foot: '.110,.100,.070', topK: [0.6, 0.45], leaf: '1.', shore: ['shora', 'boula', 'nuba'],
    },
  };
export async function scatter({ S, D, trk, hAt, dAt, upAt, kc, K, farD, busy, uF, FW, FH, FS, CX, CZ, solid, L, straight, seed = 77 }) {
  const files = await scatLoad();
  if (!files) return null;
  const Lk = LOOK[D.look || 'les'],
    CLIFF = [...new Set([...Lk.big, ...Lk.mid].flat())];
  const [bin, bc] = files,
    n0 = new Uint32Array(bin, 0, 1)[0],
    H = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n0))),
    at0 = 4 + n0,
    SEA = D.sea,
    R = rng(seed),
    ds = trk.ds;
  // ---------- картинки: в файле слой за слоем, видеокарте нужны ступени со всеми слоями сразу
  const size = q => Math.max(1, q >> 2) ** 2 * 16,
    one = (() => {
      let s = 0;
      for (let q = H.n; q >= 1; q >>= 1) s += size(q);
      return s;
    })(),
    tex = (o0, fmt, srgb) => {
      const mips = [];
      let o = 0;
      for (let q = H.n; q >= 1; q >>= 1) {
        const z = size(q),
          d = new Uint8Array(z * H.layers);
        for (let l = 0; l < H.layers; l++) d.set(new Uint8Array(bc, o0 + l * one + o, z), l * z);
        mips.push({ data: d, width: q, height: q });
        o += z;
      }
      const t = new T.CompressedArrayTexture(mips, H.n, H.n, H.layers, fmt, T.UnsignedByteType);
      t.minFilter = T.LinearMipmapLinearFilter;
      t.magFilter = T.LinearFilter;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 6;
      if (srgb) t.colorSpace = T.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    },
    tSc = { value: tex(0, T.RGBA_BPTC_Format, 1) },
    tSn = { value: tex(one * H.layers, T.RED_GREEN_RGTC2_Format, 0) };
  // ---------- материалы
  const { mrok } = layers(D.set ?? D.kin, D.lay),
    vp = 'attribute vec2 aL;varying vec2 vSu;varying vec3 vSw,vSn,vSk;',
    vert = '{mat4 m_=modelMatrix*instanceMatrix;vec4 w_=m_*vec4(transformed,1.);vSu=uv;vSw=w_.xyz;vSn=mat3(m_)*normal;vSk=vec3(aL,position.y*length(instanceMatrix[1].xyz));}',
    fp = 'uniform sampler2D tN;uniform highp sampler2DArray tSc,tSn;uniform vec4 uRn;varying vec2 vSu;varying vec3 vSw,vSn,vSk;vec3 gS=vec3(0.,1.,0.);float gSr=.9;',
    // наклон из картинки: оси берутся из соседних точек экрана, поэтому в сетке их хранить не надо
    TBN = `float l=floor(vSk.x+.5),ds=length(vViewPosition);vec4 a=texture(tSc,vec3(vSu,l));vec2 m=texture(tSn,vec3(vSu,l)).rg*2.-1.;vec3 N=normalize(vSn),wx=dFdx(vSw),wy=dFdy(vSw);
   {vec2 s0=dFdx(vSu),s1=dFdy(vSu);vec3 p0=cross(wy,N),p1=cross(N,wx),t=p0*s0.x+p1*s1.x,b=p0*s0.y+p1*s1.y;float e=max(dot(t,t),dot(b,b)),k=e==0.?0.:inversesqrt(e);gS=normalize(t*(m.x*k)+b*(m.y*k)+N*sqrt(max(.04,1.-dot(m,m))));}
   vec3 n1=texture2D(tN,vSw.xz*.0061).rgb,n2=texture2D(tN,vSw.xz*.043+vSw.y*.03).rgb;vec3 c=a.rgb;`,
    u = { tSc, tSn, tN: U.noiseT, uRn: U.rn },
    hard = fx(new T.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), {
      key: 'scatH' + D.id,
      u: groundU({ ...u }),
      vp,
      v: [['#include <begin_vertex>', '#include <begin_vertex>\n' + vert]],
      fp: fp + groundWords(D.set ?? D.kin),
      f: [
        [
          '#include <color_fragment>',
          `{${TBN}
   if(vSk.y<1.5){// камень: зерно вблизи, цвет заодно со склоном, сверху мох
    vec3 an=pow(abs(N),vec3(3.));vec2 q=an.y>.5*(an.x+an.z)+.25?vSw.xz:an.x>an.z?vec2(vSw.z,-vSw.y):vec2(vSw.x,-vSw.y);vec2 x=vec2(length(wx)),y=vec2(length(wy));x.y=0.;y.x=0.;
    ${Lk.tint}
    vec4 d=grC(${mrok},q*.8,x*.8,y*.8);float gr=dot(d.rgb*GM[${mrok}],vec3(.2126,.7152,.0722)),nr=1.-smoothstep(60.,150.,ds);c*=mix(1.,gr,(vSk.y>.5?.75:.45)*nr);
    c*=(.80+.42*n2.b)*(.86+.28*n1.g);c=mix(c,c*vec3(1.10,1.,.86),n1.r*.6);
    float ms=smoothstep(.50,.82,gS.y+(n2.g-.5)*.7+(d.a-.5)*.3)*(vSk.y>.5?${Lk.topK[0].toFixed(2)}:${Lk.topK[1].toFixed(2)});c=mix(c,vec3(${Lk.top})*(.55+.9*d.a)*(.7+.6*n2.r),ms);
    c=mix(c,vec3(${Lk.foot})*(.6+.8*d.a),(1.-smoothstep(.0,vSk.y>.5?1.4:.28,vSk.z+(n2.r-.5)*.3))*.7);
    if(nr>0.){vec2 t=grN(${mrok},q*.8,x*.8,y*.8)*nr*.8;gS=normalize(gS+(an.y>.5*(an.x+an.z)+.25?vec3(t.x,0.,t.y):an.x>an.z?vec3(0.,-t.y,t.x):vec3(t.x,-t.y,0.)));}
   }else c*=.9+.3*n2.g;
   if(uRn.y>0.){c*=1.-.38*uRn.y;gSr=mix(gSr,.42,uRn.y*.8);}
   diffuseColor.rgb=c;}`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=gSr;'],
        ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(gS,0.)).xyz);'],
      ],
    }),
    soft = fx(new T.MeshStandardMaterial({ roughness: 0.8, metalness: 0, side: 2, alphaTest: 0.45 }), {
      key: 'scatP',
      u: { ...u, uTime: U.time, uGust: U.gust },
      vp: vp + 'uniform float uTime;uniform vec4 uGust;',
      v: [
        [
          '#include <begin_vertex>',
          `#include <begin_vertex>
   {vec3 o=instanceMatrix[3].xyz;float h=max(position.y,0.),w=sin(uTime*1.9+o.x*.7+position.x*2.)*.5+sin(uTime*4.3+position.z*3.+o.z)*.3;transformed.xz+=w*.045*h;vec2 gd=o.xz-uGust.xy;float gl=length(gd)+.1,gk=uGust.z*smoothstep(uGust.w,uGust.w*.25,gl)*h;transformed.xz+=gd/gl*gk*(.35+.3*sin(uTime*21.+position.x*4.));}
   ` + vert,
        ],
      ],
      fp,
      f: [
        [
          '#include <map_fragment>',
          `{${TBN}
   diffuseColor.a=a.a;float hz=fract(sin(dot(floor(vSw.xz*.35),vec2(12.7,78.2)))*437.5);c*=(1.05+.75*n2.g)*mix(vec3(.94,1.05,.80),vec3(1.40,1.16,.70),hz*hz*.8);c*=mix(.5,1.,smoothstep(.0,.5,vSk.z))*${Lk.leaf};
   if(uRn.y>0.){c*=1.-.22*uRn.y;gSr=.5;}
   if(!gl_FrontFacing)gS=-gS;gS=normalize(mix(gS,vec3(0.,1.,0.),.45));diffuseColor.rgb=c;}`,
        ],
        thriftShadow(0),
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=gSr;'],
        ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(gS,0.)).xyz);'],
      ],
    });
  soft.alphaToCoverage = true;
  // ---------- сетки
  const V = {},
    KIND = { r: 0, c: 1, w: 2, p: 3 },
    want = new Set([...Object.values(Lk.zone).flatMap(z => z[1]), ...Lk.shore, ...CLIFF, 'clfaa', ...(Lk.fern ? FERN : []), ...SHRB]);
  for (const q of H.V) {
    const id = q.id + q.v;
    if (!want.has(id)) continue;
    const pl = q.k == 'p',
      cap = pl ? 640 : q.k == 'c' ? 160 : 200;
    V[id] = {
      s: q.s,
      k: q.k,
      r: Math.hypot(...q.s) / 2,
      o: q.L.map(([v, t, p, n, uv, i], l) => {
        const g = new T.BufferGeometry(),
          a = new Uint8Array(v * 4);
        for (let e = 0; e < v; e++) ((a[e * 4] = q.l), (a[e * 4 + 1] = KIND[q.k]));
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(bin, at0 + p, v * 3), 3));
        g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(bin, at0 + n, v * 4), 4), 3, 0, true));
        g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(bin, at0 + uv, v * 2), 2, true));
        g.setAttribute('aL', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(a, 4), 2, 0, false));
        g.setIndex(new T.BufferAttribute(new Uint16Array(bin, at0 + i, t), 1));
        const m = new T.InstancedMesh(g, pl ? soft : hard, l == 2 && !pl ? cap * 3 : cap);
        m.frustumCulled = false;
        m.receiveShadow = true;
        m.castShadow = !pl && (l < 2 || q.k == 'c');
        m.count = 0;
        m.visible = false;
        m.matrixAutoUpdate = false;
        m.layers.set(2);
        S.add(m);
        return m;
      }),
    };
  }
  // ---------- расстановка
  const M4 = new T.Matrix4(),
    Qa = new T.Quaternion(),
    Qb = new T.Quaternion(),
    Y = new T.Vector3(0, 1, 0),
    X = new T.Vector3(1, 0, 0),
    P = new T.Vector3(),
    Sc = new T.Vector3(),
    Nn = new T.Vector3(),
    put = (id, x, y, z, ry, s, sy = s, tilt = null, sz = s) => {
      Qa.setFromAxisAngle(Y, ry);
      if (tilt) Qa.multiply(Qb.setFromAxisAngle(X, tilt));
      return M4.compose(P.set(x, y, z), Qa, Sc.set(s, sy, sz)).toArray(new Float32Array(16));
    },
    // камень ложится на склон
    lay = (id, x, z, ry, s, sink) => {
      const e = 0.8 * s,
        nx = hAt(x - e, z) - hAt(x + e, z),
        nz = hAt(x, z - e) - hAt(x, z + e);
      Nn.set(nx, 2 * e, nz).normalize().lerp(Y, 0.35).normalize();
      Qa.setFromUnitVectors(Y, Nn).multiply(Qb.setFromAxisAngle(Y, ry));
      return M4.compose(P.set(x, hAt(x, z) - sink * V[id].s[1] * s, z), Qa, Sc.set(s, s, s)).toArray(new Float32Array(16));
    },
    grid = new Map(),
    G = 64,
    drop = (id, x, z, s, m) => {
      const k = Math.floor(x / G) * 4096 + Math.floor(z / G);
      (grid.get(k) || grid.set(k, []).get(k)).push({ v: V[id], x, y: m[13], z, r: V[id].r * s, m });
      count.rock++;
    },
    cliffs = [],
    count = { rock: 0, cliff: 0, shore: 0 },
    wd = (f, sd) => (sd > 0 ? f.wl : f.wr),
    // у входа в тоннель место порталу и тротуару
    mouth = (s, e, r = 13) => trk.tunnels.length > 0 && e < 7 + (r - 13) * 0.6 && within(L, trk.tunnels, s) > -r,
    ob = (x, z, ry, a, b, h, y) => solid.push({ k: 'crag', m: new T.Matrix4().makeRotationY(ry).setPosition(x, y, z), a, b, h });
  // скальные выступы на крутых откосах: ищем стенку от подошвы вверх и закрываем её рядами
  for (let s = 0; s < L; s += 5)
    for (const sd of [1, -1]) {
      const f = frame(trk, s, {});
      if (!trk.solidAt(s) || straight(f.i)) continue;
      const w = wd(f, sd),
        pt = e => [f.x + f.tz * (w + e) * sd, f.z - f.tx * (w + e) * sd];
      let a = 0,
        h0 = 0,
        pv = hAt(...pt(1.5));
      for (let e = 3; e < 62; e += 1.5) {
        const h = hAt(...pt(e)),
          up = (h - pv) / 1.5;
        pv = h;
        if (up > 0.72) {
          if (!a) ((a = e - 1.5), (h0 = h - up * 1.5));
          if (e < 60) continue;
        }
        if (!a) continue;
        const b = e - 1.5,
          rise = pv - h0;
        // ряды снизу вверх: сперва крупный кусок, не влез в изгиб — поменьше
        for (let y = 0, row = 0; rise > 3 && y < rise - 2 && row < 6; row++) {
          const left = rise - y,
            v = R(),
            set = left > 11 ? Lk.big[v < 0.4 ? 0 : v < 0.7 ? 1 : 2] : left > 6 ? (v < 0.5 ? Lk.mid[0] : v < 0.7 ? Lk.mid[1] : ['clfaa']) : ['clfaa'],
            mul = [0.75 + R() * 0.4, 0.88 + R() * 0.24],
            turn = (R() - 0.5) * 0.25;
          let up1 = 3.5;
          for (const id of set) {
            const q = V[id],
              sc = clamp((left * mul[0]) / q.s[1], 0.5, id == 'clfaa' ? 1.6 : 1.35) * mul[1],
              len = q.s[0] * sc,
              hh = q.s[1] * sc,
              de = q.s[2] * sc,
              e0 = a + ((b - a) * Math.min(rise, y + hh * 0.5)) / rise, // где откос на высоте середины куска
              ym = h0 + y + hh * 0.46,
              [x, z] = pt(e0);
            if (dAt(x, z) < w + e0 - 2.5 || mouth(s, e0, 21) || busy(x, z) || hAt(x, z) < SEA + 0.4) break;
            if (cliffs.some(c => Math.hypot(c.mx - x, c.mz - z, (c.my - ym) * 0.9) < (c.len + len) * 0.33)) continue;
            // куда смотрит склон и насколько он крут: кусок наклоняется вместе с ним
            const g = 4,
              gx = hAt(x - g, z) - hAt(x + g, z),
              gz = hAt(x, z - g) - hAt(x, z + g),
              ry = Math.atan2(gx, gz) + turn,
              cs = Math.sin(ry),
              cc = Math.cos(ry),
              st = Math.atan(Math.hypot(gx, gz) / (2 * g));
            // у самой дороги кусок сплющивается к стене: углы не должны нависать над асфальтом
            let cx, cz, y0, tilt, fl;
            for (fl of [1, 0.72, 0.5, 0.34, 0]) {
              tilt = clamp(st - Math.atan(q.s[1] / (q.s[2] * fl)), -0.45, 0.4);
              const out = de * fl * 0.13 - Math.sin(tilt) * hh * 0.5;
              cx = x + cs * out;
              cz = z + cc * out;
              y0 = ym - Math.cos(tilt) * hh * 0.5;
              if ([-0.45, 0, 0.45].every(i => dAt(cx + cc * len * i + cs * de * fl * 0.4, cz - cs * len * i + cc * de * fl * 0.4) > w + 1)) break;
            }
            if (!fl) continue;
            cliffs.push({ v: q, x: cx, y: y0, z: cz, mx: x, my: ym, mz: z, r: q.r * sc, len, m: put(id, cx, y0, cz, ry, sc, sc, tilt, sc * fl) });
            count.cliff++;
            if (e0 < 10) ob(cx, cz, ry, len * 0.44, de * fl * 0.42, hh * 0.8, y0);
            up1 = hh * 0.72;
            break;
          }
          y += up1;
        }
        a = 0;
        if (e > 30) break;
      }
    }
  // камни вдоль дороги
  for (const z of trk.zones) {
    const [rho, set, big] = Lk.zone[z.id] || [0.02, B, 0.8];
    for (let q = 0, n = z.len * rho * 2; q < n; q++) {
      const f = frame(trk, z.s0 + R() * z.len, {}),
        sd = R() < 0.5 ? 1 : -1,
        w = wd(f, sd),
        e = 1.9 + Math.pow(R(), 1.7) * 46,
        x = f.x + f.tz * (w + e) * sd,
        zz = f.z - f.tx * (w + e) * sd,
        c = kc(x, zz) * 4;
      if (!trk.solidAt(f.s) || mouth(f.s, e) || straight(f.i) || dAt(x, zz) < w + e - 2 || K[c + 1] + K[c + 2] > 60 || busy(x, zz) || upAt(x, zz) < 0.72 || hAt(x, zz) < SEA + 0.2) continue;
      const id = set[(R() * set.length) | 0],
        wood = V[id].k == 'w',
        s = wood ? 0.8 + R() * 0.5 : (0.3 + 1.1 * Math.pow(R(), 2.2)) * big * (e < 5 ? 0.6 : 1) * (V[id].r > 1.6 ? 0.75 : 1.25),
        ry = R() * 6.28;
      drop(id, x, zz, s, lay(id, x, zz, ry, s, wood ? 0.06 : 0.2));
      const [a, h, b] = V[id].s;
      if (e < 13 && h * s > 0.42) ob(x, zz, ry, a * s * 0.4, b * s * 0.4, h * s * 0.78, hAt(x, zz) - 0.1);
      // у крупного камня лежит мелочь
      if (!wood && s * V[id].r > 1.1)
        for (let k = 0; k < 3; k++) {
          const an = R() * 6.28,
            dd = V[id].r * s * (0.75 + R() * 0.8),
            x1 = x + Math.cos(an) * dd,
            z1 = zz + Math.sin(an) * dd,
            j = set.filter(t => V[t].k == 'r')[(R() * 3) | 0],
            s1 = (0.16 + R() * 0.24) * (V[j].r > 1.6 ? 0.7 : 1.3);
          if (dAt(x1, z1) > w + 1.4 && hAt(x1, z1) > SEA) drop(j, x1, z1, s1, lay(j, x1, z1, R() * 6.28, s1, 0.2));
        }
    }
  }
  // камни у воды
  for (const z of trk.zones)
    for (let s = z.s0; s < z.s0 + z.len; s += 9)
      for (const sd of [1, -1]) {
        if (R() > 0.5) continue;
        const f = frame(trk, s, {}),
          w = wd(f, sd);
        for (let e = 3; e < 130; e += 1.2) {
          const x = f.x + f.tz * (w + e) * sd,
            zz = f.z - f.tx * (w + e) * sd,
            h = hAt(x, zz);
          if (h > SEA + 0.12) continue;
          if (dAt(x, zz) < w + e - 6 || busy(x, zz) || !trk.solidAt(s)) break;
          for (let k = 0, n = 1 + ((R() * 3) | 0); k < n; k++) {
            const x1 = x + (R() - 0.5) * 9,
              z1 = zz + (R() - 0.5) * 9,
              id = Lk.shore[R() < 0.62 ? 0 : R() < 0.5 ? 1 : 2],
              s1 = 0.35 + R() * 0.75;
            if (dAt(x1, z1) < w + 2) continue;
            drop(id, x1, z1, s1, lay(id, x1, z1, R() * 6.28, s1, 0.18));
            count.shore++;
          }
          break;
        }
      }
  // ---------- подлесок: клетка 16 м засевается, когда машина подъезжает, и каждый раз одинаково
  const C = 16,
    FAR = 74,
    cellP = new Map(),
    crown = uF.value.image.data,
    cn = (x, z) => {
      const a = clamp(((x - CX) / FS + FW / 2) | 0, 0, FW - 1),
        b = clamp(((z - CZ) / FS + FH / 2) | 0, 0, FH - 1);
      return T.DataUtils.fromHalfFloat(crown[(b * FW + a) * 4 + 3]);
    },
    sow = (a, b) => {
      const o = [],
        x0 = a * C,
        z0 = b * C;
      if (farD(x0 + C / 2, z0 + C / 2) > 96) return o;
      const r = rng(((a + 5000) * 9973 + b * 131) >>> 0);
      for (let q = 0; q < 130; q++) {
        const x = x0 + r() * C,
          z = z0 + r() * C,
          v = r(),
          t = r(),
          ry = r() * 6.28,
          sz = r(),
          k = cn(x, z);
        if (k < 0) continue; // дорога и обочина
        const c = kc(x, z) * 4,
          pine = K[c] > 127,
          cl = sstep(-0.1, 0.35, noise(x / 17 + 31, z / 17)),
          p = (k > 0.12 ? (0.16 + 0.75 * cl) * Math.min(1, k * 1.8) : (Lk.fern ? 0.05 : 0.09) * cl) * Lk.thick;
        if (v > p || K[c + 1] + K[c + 2] + K[c + 3] > 60) continue;
        const h = hAt(x, z);
        if (h < SEA + 0.5 || upAt(x, z) < 0.66 || busy(x, z)) continue;
        const d = dAt(x, z),
          n = trk.near(x, z),
          fern = Lk.fern && (k > 0.3 ? t < (pine ? 0.86 : 0.6) : t < 0.22);
        if (n >= 0) {
          const lf = (x - trk.x[n]) * trk.tz[n] - (z - trk.z[n]) * trk.tx[n] > 0,
            w = lf ? trk.wl[n] : trk.wr[n];
          if (d < w + (fern ? 0.9 : 1.7) || (straight(n) && d < 58)) continue;
        }
        const id = fern ? FERN[(sz * 97) & 1] : SHRB[(sz * 97) % 3 | 0],
          s = fern ? 1.25 + sz * 1.05 : 0.7 + sz * sz * 0.95;
        o.push({ v: V[id], x, y: h, z, r: V[id].r * s, m: put(id, x, h - 0.04, z, ry, s, s * (fern ? 1.05 + t * 0.4 : 0.9 + t * 0.3)) });
      }
      return o;
    };
  // ---------- что рисуем
  const all = Object.values(V),
    N3 = new Map(all.map(v => [v, [0, 0, 0]]));
  let tick = 0,
    lx = 1e9,
    lz = 0,
    ox = 0,
    oz = 0;
  const upd = (cam, dx, dz) => {
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const mv = Math.hypot(cam.x - lx, cam.z - lz);
    if (tick++ % 4 && mv < 6 && dx * ox + dz * oz > 0.992) return;
    const first = mv > 60;
    lx = cam.x;
    lz = cam.z;
    ox = dx;
    oz = dz;
    for (const q of N3.values()) q[0] = q[1] = q[2] = 0;
    // клин взгляда с запасом: половина угла 62 градуса
    const see = (e, far, a, b, sh) => {
      const x = e.x - cam.x,
        z = e.z - cam.z,
        d = Math.hypot(x, z, e.y - cam.y);
      if (d > far) return;
      if (d > e.r + 12 && Math.abs(x * dz - z * dx) * 0.47 - (x * dx + z * dz) * 0.883 > e.r + 5) return;
      const q = d - e.r * 0.8,
        k = q < a ? 0 : q < b ? 1 : 2,
        n = N3.get(e.v),
        o = e.v.o[k];
      if (n[k] >= o.instanceMatrix.count) return;
      const A = o.instanceMatrix.array,
        p = n[k]++ * 16;
      A.set(e.m, p);
      // у края видимости зелень уходит в землю, а не пропадает разом
      if (sh && d > far - 14) {
        const f = (far - d) / 14;
        for (let i = 0; i < 11; i++) A[p + i] *= f;
      }
    };
    for (const e of cliffs) see(e, 950, 46, 170);
    const g0 = Math.floor((cam.x - 330) / G),
      g1 = Math.floor((cam.x + 330) / G),
      h0 = Math.floor((cam.z - 330) / G),
      h1 = Math.floor((cam.z + 330) / G);
    for (let a = g0; a <= g1; a++)
      for (let b = h0; b <= h1; b++) {
        const Lc = grid.get(a * 4096 + b);
        if (Lc) for (const e of Lc) see(e, Math.min(330, 60 + e.r * 150), 9 + e.r * 7, 26 + e.r * 22);
      }
    let made = 0;
    const cx = Math.floor(cam.x / C),
      cz = Math.floor(cam.z / C),
      nr = Math.ceil(FAR / C);
    for (let a = -nr; a <= nr; a++)
      for (let b = -nr; b <= nr; b++) {
        const x = (cx + a + 0.5) * C - cam.x,
          z = (cz + b + 0.5) * C - cam.z,
          d = Math.hypot(x, z);
        if (d > FAR + 11 || (d > 24 && Math.abs(x * dz - z * dx) * 0.47 - (x * dx + z * dz) * 0.883 > 14)) continue;
        const k = (cx + a) * 65536 + cz + b;
        let q = cellP.get(k);
        if (!q) {
          if (made++ > 7 && !first) continue;
          cellP.set(k, (q = sow(cx + a, cz + b)));
        }
        for (const e of q) see(e, FAR, 11, 27, 1);
      }
    if (cellP.size > 3000) for (const k of cellP.keys()) if (cellP.size > 2000) cellP.delete(k);
    for (const v of all) {
      const n = N3.get(v);
      for (let k = 0; k < 3; k++) {
        const o = v.o[k],
          i = o.instanceMatrix;
        o.count = n[k];
        o.visible = n[k] > 0;
        if (!n[k]) continue;
        i.clearUpdateRanges();
        i.addUpdateRange(0, n[k] * 16);
        i.needsUpdate = true;
      }
    }
  };
  return Object.assign(upd, { count, cliffs, V, grid, meshes: all.flatMap(v => v.o) });
}
