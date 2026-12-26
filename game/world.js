import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, fx, SHD, LITE, LOW, ULTRA, RAINU, rainU, CSH, cshU, thriftShadow } from './gfx.js';
import { SU, ASPH, PUDL, SEAG, BUMP, TRAIL, fenceMat } from './surf.js';
import { wild, rise, zoneAt } from './wild.js';
import { HALF, frame, locate, groundY, noise, rng, clamp, lerp, sstep, kerbAt, rampH, outside } from './sim.js';
const FN = 1060,
  FS = 2,
  CX = -800,
  CZ = -15; // поле высот: 2120×2120 м
// озёра: середина, размер, сжатие по осям, с какой стороны берег открыт к дороге. Первое за шпилькой, второе длинное вдоль осенней рощи: вода видна из машины всю прямую
const PONDS = [
  { x: -540, z: -90, r: 124, ax: 0.8, az: 1.15, near: 180, open: (x, z) => sstep(70, -10, x) },
  { x: -1130, z: -84, r: 124, ax: 0.5, az: 1.95, near: 190, open: (x, z) => sstep(-34, 14, z) },
];
// дышим между частями, чтобы экран загрузки не замирал на слабом процессоре
const pause = () => new Promise(q => setTimeout(q, 0));
export async function buildWorld(trk, A, Q) {
  const S = new T.Group(),
    R = rng(4242),
    stat = [];
  const add = (m, c, r) => {
    if (c) m.castShadow = true;
    if (r) m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    S.add(m);
    return m;
  };
  // ---------- высоты
  const nat = (x, z) => {
    const h = noise(x / 210, z / 210) * 24 + noise(x / 90 + 9, z / 90) * 8 + noise(x / 33, z / 33 + 5) * 1.6;
    const e = Math.max(Math.abs(x - CX) / 900, Math.abs(z - CZ) / 780);
    return h + 5 + sstep(0.85, 1.5, e) * (26 + noise(x / 160, z / 160 + 40) * 34);
  };
  // вода чуть ниже ближней дороги, чтобы озеро было видно из машины
  const pq = (p, x, z) => Math.hypot((x - p.x) * p.ax, (z - p.z) * p.az);
  for (const p of PONDS) {
    p.y = 1e9;
    for (let i = 0; i < trk.N; i++) if (pq(p, trk.x[i], trk.z[i]) < p.near) p.y = Math.min(p.y, trk.y[i] - 0.7);
  }
  const H = new Float32Array(FN * FN),
    D = new Float32Array(FN * FN).fill(1e4),
    Wg = new Float32Array(FN * FN),
    Yg = new Float32Array(FN * FN),
    WL = new Float32Array(FN * FN),
    NI = new Int16Array(FN * FN).fill(-1); // ближайшая точка трассы, у левой стороны номер со сдвигом
  for (let i = 0; i < trk.N; i += 2) {
    const gx = (trk.x[i] - CX) / FS + FN / 2,
      gz = (trk.z[i] - CZ) / FS + FN / 2,
      r = 52;
    for (let b = Math.max(0, (gz - r) | 0); b < Math.min(FN, gz + r); b++)
      for (let a = Math.max(0, (gx - r) | 0); a < Math.min(FN, gx + r); a++) {
        const dx = (a - gx) * FS,
          dz = (b - gz) * FS,
          d2 = dx * dx + dz * dz;
        if (d2 > 10000) continue;
        const o = b * FN + a,
          w = 1 / ((d2 + 6) * (d2 + 6) * (d2 + 6));
        Wg[o] += w;
        Yg[o] += w * trk.y[i];
        if (d2 < D[o]) {
          D[o] = d2;
          const lf = dx * trk.tz[i] - dz * trk.tx[i] > 0;
          WL[o] = lf ? trk.wl[i] : trk.wr[i];
          NI[o] = lf ? i + 10000 : i;
        }
      }
  }
  for (let b = 0; b < FN; b++)
    for (let a = 0; a < FN; a++) {
      const o = b * FN + a,
        n = nat((a - FN / 2) * FS + CX, (b - FN / 2) * FS + CZ);
      const d = (D[o] = Math.sqrt(D[o]));
      let y = Wg[o] ? lerp(Yg[o] / Wg[o], n, sstep(30, 88, d)) : n;
      if (NI[o] >= 0) {
        // ущелье: склон за отбойником поднимается каменной стеной
        const i = NI[o] % 10000,
          up = rise(i * trk.ds, NI[o] >= 10000 ? 1 : -1, trk.L);
        if (up) y += up * sstep(WL[o] + 8, WL[o] + 12, d) * (1 - 0.75 * sstep(40, 100, d));
      }
      for (const p of PONDS) {
        const px = (a - FN / 2) * FS + CX - p.x,
          pz = (b - FN / 2) * FS + CZ - p.z,
          q = Math.hypot(px * p.ax, pz * p.az) + noise(px / 34, pz / 34) * 22;
        if (q > p.r + 200) continue;
        // со стороны дороги берег пологий: из машины видна вода
        const cap = p.y + 0.4 + Math.max(0, q - p.r) * 0.03 + Math.max(0, q - p.r - 90) * 0.2,
          w = D[o] < 99 ? sstep(WL[o] + 3, WL[o] + 15, d) : 1;
        if (y > cap) y = lerp(y, cap, p.open(px, pz) * (1 - sstep(p.r + 110, p.r + 190, q)) * w);
        y = lerp(p.y - 3.5, y, Math.max(sstep(p.r - 26, p.r + 34, q), D[o] < 99 ? 1 - sstep(WL[o] + 6, WL[o] + 20, d) : 0));
      }
      H[o] = y;
    }
  const samp = (F, x, z) => {
    const gx = clamp((x - CX) / FS + FN / 2, 0, FN - 1.01),
      gz = clamp((z - CZ) / FS + FN / 2, 0, FN - 1.01),
      a = gx | 0,
      b = gz | 0,
      u = gx - a,
      v = gz - b,
      o = b * FN + a;
    return lerp(lerp(F[o], F[o + 1], u), lerp(F[o + FN], F[o + FN + 1], u), v);
  };
  const inF = (x, z) => Math.abs(x - CX) < (FN * FS) / 2 - 3 && Math.abs(z - CZ) < (FN * FS) / 2 - 3;
  const hAt = (x, z) => (inF(x, z) ? samp(H, x, z) : nat(x, z)),
    dAt = (x, z) => (inF(x, z) ? samp(D, x, z) : 999);
  const hf = T.DataUtils.toHalfFloat,
    fd = new Uint16Array(FN * FN * 4);
  for (let b = 0; b < FN; b++)
    for (let a = 0; a < FN; a++) {
      const o = b * FN + a,
        d = D[o],
        w = WL[o] || 0;
      let den = d > HALF + 2.4 ? 1 : 0;
      if (w > 17 && d > HALF + 1.6 && d < w - 0.5) den = 0;
      fd[o * 4] = hf(H[o]);
      fd[o * 4 + 1] = hf(den);
      fd[o * 4 + 2] = hf(d < w + 0.5 ? 0.34 : 1);
      fd[o * 4 + 3] = hf(1);
    }
  const ftex = new T.DataTexture(fd, FN, FN, T.RGBAFormat, T.HalfFloatType);
  ftex.magFilter = ftex.minFilter = T.LinearFilter;
  ftex.needsUpdate = true;

  // ---------- земля
  const GU = { tG: { value: A.grass }, tV: { value: A.gravel }, tN: U.noiseT, uF: { value: ftex }, uTr: SU.uTr, uTo: SU.uTo };
  const gfp = 'uniform sampler2D tG,tV,tN,uF;varying vec4 vR;varying vec3 vW,vGn;float gGr=0.,gH=0.,gK=0.;' + TRAIL + BUMP;
  const gcol = `#include <color_fragment>
  {vec2 p=vW.xz;vec3 n1=texture2D(tN,p*.0061).rgb,n2=texture2D(tN,p*.043).rgb;
   vec3 a=texture2D(tG,p*.31).rgb,b=texture2D(tG,p*.083+.37).rgb,c=texture2D(tG,p*.021).rgb;float D=length(vW-cameraPosition);
   vec3 g=mix(a,b,.35+.3*smoothstep(10.,60.,D));g=mix(g,c,.45*smoothstep(30.,160.,D));
   float dry=smoothstep(.42,.72,n1.g*.6+n2.b*.4);g=mix(g*vec3(1.12,.70,1.5)+vec3(.004,.004,.003),g*vec3(1.75,.95,1.8)+vec3(.014,.009,.004),dry*.8);g*=.62+.55*n1.b+.25*n2.g;
   // луг пятнами цветов, под деревьями хвоя и листья, на крутом склоне камень
   float cn=1.-textureLod(uF,(p-vec2(${CX}.,${CZ}.))/${FN * FS}.+.5+${0.5 / FN},0.).a;{vec3 fl=mix(vec3(.30,.24,.05),vec3(.26,.20,.30),step(.5,n1.r));g=mix(g,fl*(.5+b.g*3.),smoothstep(.56,.68,n1.b)*smoothstep(.5,.7,n2.r)*.34*(1.-cn));
   vec3 nd=mix(vec3(.105,.070,.040),vec3(.070,.058,.032),n2.g)*(.55+1.6*c.g+.5*n2.b);g=mix(g,nd,smoothstep(.12,.75,cn+(n2.r-.5)*.5)*.88);
   float sl=smoothstep(.80,.64,vGn.y+(n2.g-.5)*.16);if(sl>.0){vec3 rk=texture2D(tN,vec2(p.x+p.y,vW.y*2.2)*.09).rgb;g=mix(g,mix(vec3(.16,.15,.135),vec3(.34,.315,.28),rk.r)*(.45+.9*rk.g),sl);}}
   float d=abs(vR.x);if(vR.w>.5){float mow=smoothstep(-.12,.12,sin(vR.y*.42));g*=mix(1.,.86+.24*mow,1.-smoothstep(vR.z-1.,vR.z+1.,d));
    float e=(n2.r-.5)*2.2+(n2.g-.5)*1.4;float gr=smoothstep(17.,18.5,vR.z)*smoothstep(${HALF}.+2.6,${HALF}.+3.1,d+e*.35)*(1.-smoothstep(vR.z-1.9,vR.z-1.4,d+e*.35));gGr=gr;
    vec3 v=texture2D(tV,p*.42).rgb;v=mix(v,texture2D(tV,p*.09).rgb,.35);float rake=.93+.1*sin(d*9.+n2.g*3.);v*=vec3(1.02,.93,.8)*rake*(.8+.4*n1.r);
    vec3 dirt=vec3(.135,.098,.062)*(.6+.9*b.g*2.);float ed=1.-smoothstep(${HALF}.+.25,${HALF}.+1.25+e*.5,d);ed=max(ed,(1.-smoothstep(.0,.55,abs(d-vR.z)))*.7);g=mix(g,dirt,ed*.85);g=mix(g,v,gr);float px=max(fwidth(p.x),fwidth(p.y));gK=1.-smoothstep(.006,.05,px);float tr=trail(p);gH=mix(g.g*.04,v.g*.06,gr)-.035*tr;g=mix(g,g*.62,smoothstep(.05,.45,tr));g=mix(g,mix(dirt*.8,v*.55,gr),smoothstep(.45,.85,tr+(n2.r-.5)*.3)*.9);}
   diffuseColor.rgb=g;}`;
  const gv = [
    ['#include <common>', '#include <common>\nattribute vec4 aR;varying vec4 vR;varying vec3 vW,vGn;'],
    ['#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;vW=position;vGn=normal;'],
  ];
  const mGround = fx(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), {
    u: GU,
    fp: gfp,
    v: gv,
    f: [
      ['#include <color_fragment>', gcol],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(1.,.92,gGr);'],
      ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(gK>.02)normal=bmp(normal,gH,gK,vViewPosition);'],
    ],
    key: 'ground3',
  });
  {
    const G = Q.lo ? 270 : 410,
      sz = 2200,
      st = sz / G,
      P = [],
      N = [],
      I = [],
      AR = [];
    const ext = [];
    const line = [];
    for (let i = -7; i < 0; i++) line.push(-sz / 2 - Math.pow(-i, 1.75) * 62);
    for (let i = 0; i <= G; i++) line.push(-sz / 2 + i * st);
    for (let i = 1; i <= 7; i++) line.push(sz / 2 + Math.pow(i, 1.75) * 62);
    const M = line.length;
    for (const lz of line)
      for (const lx of line) {
        const x = lx + CX,
          z = lz + CZ;
        let y = hAt(x, z);
        const d = dAt(x, z);
        y -= 0.9 * (1 - sstep(26, 37, d));
        P.push(x, y, z);
        const e = 3,
          nx = hAt(x - e, z) - hAt(x + e, z),
          nz = hAt(x, z - e) - hAt(x, z + e),
          l = Math.hypot(nx, 2 * e, nz);
        N.push(nx / l, (2 * e) / l, nz / l);
        AR.push(99, 0, 0, 0);
      }
    for (let b = 0; b < M - 1; b++)
      for (let a = 0; a < M - 1; a++) {
        const o = b * M + a;
        I.push(o, o + M, o + 1, o + 1, o + M, o + M + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('aR', new T.Float32BufferAttribute(AR, 4));
    g.setIndex(I);
    add(new T.Mesh(g, mGround), 0, 1);
  }
  const F = [];
  for (let i = 0; i < trk.N; i++) F.push(frame(trk, i * trk.ds, {}));
  const strip = (offs, yf, skip, attr, cw) => {
    const n = trk.N,
      K = offs(F[0]).length,
      P = [],
      N = [],
      AR = [],
      I = [];
    for (let q = 0; q <= n; q++) {
      const i = q % n,
        f = F[i],
        o = offs(f, i);
      for (let j = 0; j < K; j++) {
        const d = o[j],
          x = f.x + f.tz * d,
          z = f.z - f.tx * d;
        P.push(x, yf(f, d, j, x, z, i), z);
        N.push(0, 1, 0);
        AR.push(...attr(f, d, q * trk.ds, i, j));
      }
    }
    for (let q = 0; q < n; q++) {
      if (skip && skip(q)) continue;
      for (let j = 0; j < K - 1; j++) {
        const a = q * K + j,
          b = a + K;
        const up = offs(F[q % n], q % n)[1] > offs(F[q % n], q % n)[0];
        up ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('aR', new T.Float32BufferAttribute(AR, 4));
    g.setIndex(I);
    g.computeVertexNormals();
    const nn = g.attributes.normal;
    for (let j = 0; j < K; j++) {
      const e = n * K + j;
      const v = [0, 1, 2].map(k => nn.array[j * 3 + k] + nn.array[e * 3 + k]);
      const l = Math.hypot(...v);
      for (let k = 0; k < 3; k++) nn.array[j * 3 + k] = nn.array[e * 3 + k] = v[k] / l;
    }
    return g;
  };
  for (const sd of [1, -1]) {
    const w = f => (sd > 0 ? f.wl : f.wr);
    const g = strip(
      f => {
        const W = w(f);
        return [5.9, 6.6, 8, lerp(8, W, 0.4), lerp(8, W, 0.8), W, W + 3, W + 6, W + 11].map(d => d * sd);
      },
      (f, d, j, x, z) => {
        const a = Math.abs(d),
          W = w(f);
        let y = lerp(groundY(f, d), hAt(x, z), sstep(W, W + 9, a));
        if (j == 0) y -= 0.05;
        else if (j == 1) y -= 0.015;
        if (j == 8) y -= 0.75;
        return y + (j > 1 && j < 8 ? noise(x * 0.35, z * 0.35) * 0.05 : 0);
      },
      null,
      (f, d, s) => [d, s, w(f), 1],
    );
    add(new T.Mesh(g, mGround), 0, 1);
  }

  await pause();
  // ---------- асфальт
  const brake = new Float32Array(trk.N);
  for (let i = 0; i < trk.N; i++) {
    const v0 = trk.v[i],
      v1 = trk.v[(i + 6) % trk.N];
    brake[i] = clamp((v0 - v1) / 6, 0, 1);
  }
  const mRoad = fx(
    new T.MeshStandardMaterial({ roughness: 0.9, metalness: 0, normalMap: LOW ? null : A.asphaltN, normalScale: new T.Vector2(0.9, 0.9) }),
    {
      u: { tA: { value: A.asphalt }, tN: U.noiseT, tR: { value: A.roadD }, uWet: U.wet, uNight: U.night, ...rainU({}), ...cshU({}) },
      key: 'road5',
      v: [
        ['#include <common>', '#include <common>\nattribute vec4 aR;varying vec4 vR;varying vec3 vWq;'],
        ['#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;vWq=position;'],
        ['#include <uv_vertex>', LOW ? '' : 'vNormalMapUv=vec2(aR.x,aR.y)/1.5;'],
      ],
      fp:
        'uniform sampler2D tA,tN;varying vec4 vR;varying vec3 vWq;uniform float uWet,uNight;float rRg=.9,rRf=0.,rPu=0.,rFi=0.;float ln(float x,float c,float w){return 1.-smoothstep(w,w+max(fwidth(x)*1.1,.012),abs(x-c));}' +
        RAINU +
        (LOW ? 'vec3 cshP;' : CSH) +
        ASPH,
      f: [
        [
          '#include <color_fragment>',
          `#include <color_fragment>
     {cshP=vWq;float d=vR.x,s=vR.y;vec3 n1=texture2D(tN,vec2(d*.012,s*.0043)).rgb,n2=texture2D(tN,vec2(d,s)*.037).rgb,n3=texture2D(tN,vec2(d*.21,s*.0035)).rgb;
      float dsV=length(vViewPosition);vec3 c=asphalt(vec2(d,s),s,d,n1,n2,n3,vec2(vR.z,vR.w),6.,0.,dsV)*.80,a=aA;
      float e=abs(d);float wear=smoothstep(.22,.52,n2.r*.55+a.r*.95);float w=ln(e,5.78,.075);
      float gs=mod(s+4.,${trk.L.toFixed(3)})-4.;
      if(gs>-.2&&gs<1.2){vec2 q=floor(vec2(d*2.5,gs*2.5));float ck=mod(q.x+q.y,2.);if(gs>0.&&e<5.7)w=max(w,ck);}
      float bk=${trk.L.toFixed(3)}-s;if(bk<78.&&bk>4.){float r=mod(bk-8.,9.),row=floor((bk-8.)/9.),sg=mod(row,2.)<.5?-1.:1.;float x=d-sg*2.5;if(bk>8.&&row<8.)w=max(w,max(ln(r,.2,.07)*step(abs(x),1.25),step(r,2.)*step(.2,r)*max(ln(x,1.2,.06),ln(x,-1.2,.06))));}
      c=mix(c,vec3(.62,.62,.6)*(.7+.5*a.r),w*wear*.92);
      float du=smoothstep(5.85,6.25,e+(n2.g-.5)*.5);c=mix(c,vec3(.13,.1,.07)*(.6+a.r),du*.7);
      diffuseColor.rgb=c;rRg=clamp(aRg-.18*w+.1*(n2.b-.5),.38,1.);float wet=uWet*mix(.70,1.,smoothstep(.46,.66,n2.b*.6+n1.r*.55));diffuseColor.rgb*=1.-.42*wet;rRg=mix(rRg,.16,wet);rRf=mix(mix(.06,.28,uNight),1.,wet);
      if(uRn.y>0.){float op=mix(.45,1.,openS(vWq+vec3((n2.g-.5)*4.,1.6,(n2.r-.5)*4.)));rFi=op;rPu=pudl(n1,n2,aTr,smoothstep(4.2,5.9,e),a.g*3.+.3)*smoothstep(.3,.8,op);diffuseColor.rgb*=1.-.16*op;diffuseColor.rgb*=1.-.45*rPu;rRf=mix(.74*op,1.,rPu);rRg=mix(max(rRg,.26),.035,rPu);}}`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=rRg;'],
        [
          '#include <aomap_fragment>',
          '#include <aomap_fragment>\nreflectedLight.indirectSpecular*=mix(1.,.36,uWet);reflectedLight.directSpecular*=mix(1.,.5,uWet);' + PUDL,
        ],
        ['#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=1.-rRf;'],
        [
          '#include <normal_fragment_maps>',
          LOW
            ? '{if(rFi>0.){normal=normalize(nonPerturbedNormal);if(length(vViewPosition)<60.){vec2 q_=rip(vWq.xz,sqrt(max(fwidth(vWq.x),1e-4)*max(fwidth(vWq.z),1e-4)))*mix(.10,.42,rPu)*rFi;normal=normalize(normal+(viewMatrix*vec4(q_.x,0.,q_.y,0.)).xyz);}}}'
            : '{float ds=length(vViewPosition);vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;mapN.xy*=normalScale*(1.-smoothstep(4.,36.,ds)*.88)*(1.-.7*uWet);normal=normalize(tbn*mapN);normal=bmp(normal,aH,aK_,vViewPosition);if(rFi>0.){normal=normalize(mix(normal,normalize(nonPerturbedNormal),max(rPu,.35*rFi)));if(ds<60.){vec2 q_=rip(vWq.xz,sqrt(max(fwidth(vWq.x),1e-4)*max(fwidth(vWq.z),1e-4)))*mix(.10,.42,rPu)*rFi;normal=normalize(normal+(viewMatrix*vec4(q_.x,0.,q_.y,0.)).xyz);}}}',
        ],
      ],
    },
  );
  const roadG = strip(
    () => [-6.25, -5, -3.5, -1.7, 0, 1.7, 3.5, 5, 6.25],
    (f, d) => groundY(f, d) + 0.012,
    null,
    (f, d, s, i) => [d, s, trk.line[i], brake[i]],
  );
  {
    const n = roadG.attributes.position.count,
      uv = new Float32Array(n * 2),
      a = roadG.attributes.aR.array;
    for (let i = 0; i < n; i++) {
      uv[i * 2] = a[i * 4] / 2.4;
      uv[i * 2 + 1] = a[i * 4 + 1] / 2.4;
    }
    roadG.setAttribute('uv', new T.BufferAttribute(uv, 2));
  }
  add(new T.Mesh(roadG, mRoad), 0, 1);

  // ---------- поребрики
  const mKerb = fx(new T.MeshStandardMaterial({ roughness: 0.6 }), {
    u: { tN: U.noiseT },
    key: 'kerb',
    v: [
      ['#include <common>', '#include <common>\nattribute vec4 aR;varying vec4 vR;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;'],
    ],
    fp: 'uniform sampler2D tN;varying vec4 vR;',
    f: [
      [
        '#include <color_fragment>',
        `{float k=smoothstep(-.03,.03,sin(vR.y*3.14159/1.1));vec3 n=texture2D(tN,vec2(vR.x*.3,vR.y*.06)).rgb,m=texture2D(tN,vec2(vR.x*.9,vR.y*.011)).rgb;vec3 c=mix(vec3(.46,.022,.018),vec3(.6,.59,.56),k);c*=.62+.6*n.r;float e=smoothstep(.45,.75,m.g*.7+n.b*.35);c=mix(c,vec3(.05,.048,.046),e*.55*(1.-smoothstep(6.1,7.1,abs(vR.x))*.6));float r=.5+.5*sin(vR.y*20.);c*=.82+.18*r;diffuseColor.rgb=c;}`,
      ],
    ],
  });
  for (const sd of [1, -1]) {
    const g = strip(
      () => [5.95, 6.05, 6.35, 6.75, 7.1, 7.22].map(d => d * sd),
      (f, d, j) => groundY(f, d) + [-0.03, 0.02, 0.055, 0.08, 0.085, -0.04][j],
      i => !kerbAt(trk, i % trk.N, sd),
      (f, d, s) => [d, s, 0, 0],
    );
    add(new T.Mesh(g, mKerb), 0, 1);
  }

  await pause();
  // ---------- отбойники, бетон, сетка, шины
  const straight = i => {
    const s = i * trk.ds;
    return s < 330 || s > trk.L - 150;
  };
  const metal = fenceMat({ color: 0x9a9d9f, roughness: 0.44, metalness: 0.75, side: 2 }, { key: 'm' }),
    conc = fenceMat({ color: 0x8f8c86, roughness: 0.95, side: 2 }, { key: 'c', bare: 0 });
  const wallStrip = (prof, sd, sel, off = 0) => {
    const g = strip(
      () => prof.map((_, j) => j * sd),
      (f, d, j, x, z) => 0,
      i => !sel(i % trk.N),
      () => [0, 0, 0, 0],
    );
    const P = g.attributes.position,
      K = prof.length;
    for (let q = 0; q <= trk.N; q++) {
      const f = F[q % trk.N],
        W = (sd > 0 ? f.wl : f.wr) + off;
      for (let j = 0; j < K; j++) {
        const d = (W - prof[j][0]) * sd;
        P.setXYZ(q * K + j, f.x + f.tz * d, groundY(f, d) + prof[j][1], f.z - f.tx * d);
        g.attributes.aR.setX(q * K + j, prof[j][1]); // высота над землёй: низ стоит, верх гнётся
      }
    }
    g.computeVertexNormals();
    return g;
  };
  const post = new T.BoxGeometry(0.1, 0.95, 0.14).translate(0, 0.42, 0);
  const solid = [], // твёрдые предметы для solid.js: одна строка на вещь
    SEC = [[], []], // ограда по четыре метра: левая и правая сторона
    strips = [],
    posts = [],
    fposts = [],
    nets = [], // сетка над бетоном: левая и правая
    tyres = [],
    M4 = new T.Matrix4(),
    q0 = new T.Quaternion(),
    Y = new T.Vector3(0, 1, 0),
    V = (x, y, z) => new T.Vector3(x, y, z),
    one = V(1, 1, 1);
  const at = (i, d, dy = 0, ry = 0, sc = one) => {
    const f = F[((i % trk.N) + trk.N) % trk.N];
    return new T.Matrix4()
      .compose(V(f.x + f.tz * d, groundY(f, d) + dy, f.z - f.tx * d), new T.Quaternion().setFromAxisAngle(Y, Math.atan2(f.tx, f.tz)), one)
      .multiply(new T.Matrix4().set(1, 0, 0, 0, 0, 1, f.ty, 0, 0, 0, 1, 0, 0, 0, 0, 1))
      .multiply(new T.Matrix4().compose(V(0, 0, 0), new T.Quaternion().setFromAxisAngle(Y, ry), sc));
  };
  for (const sd of [1, -1]) {
    const rail = add(
      new T.Mesh(
        wallStrip(
          [
            [0, 0.34],
            [0.07, 0.39],
            [0.07, 0.46],
            [0, 0.51],
            [0, 0.55],
            [0.07, 0.6],
            [0.07, 0.67],
            [0, 0.72],
          ],
          sd,
          i => !straight(i),
        ),
        metal,
      ),
      1,
      1,
    );
    strips.push(rail);
    add(
      new T.Mesh(
        wallStrip(
          [
            [0.12, 0],
            [0.1, 0.15],
            [0, 0.42],
            [-0.02, 1.02],
            [-0.2, 1.02],
            [-0.24, 0],
          ],
          sd,
          straight,
        ),
        conc,
      ),
      1,
      1,
    );
    for (let i = 0; i < trk.N; i += 2) {
      const W = sd > 0 ? F[i].wl : F[i].wr;
      {
        const s = { k: straight(i) ? 'conc' : 'guard', i, m: at(i + 1, (W + 0.05) * sd), lk: [] };
        SEC[sd > 0 ? 0 : 1][i >> 1] = s;
        if (!straight(i)) s.po = posts.length;
        else s.fp = fposts.length;
      }
      if (!straight(i)) {
        posts.push(at(i, (W + 0.1) * sd));
        if (W > 21.5)
          for (let k = 0; k < 3; k++)
            for (let h = 0; h < 3; h++)
              tyres.push([at(i, (W - 0.42) * sd, 0.12 + h * 0.235).multiply(M4.makeTranslation(0, 0, (k - 1) * 0.68)), h]);
      } else if (i % 2 == 0) fposts.push(at(i, (W + 0.12) * sd, 1));
    }
  }
  const inst = (g, m, ms, cs = 1, rs = 1) => {
    const o = new T.InstancedMesh(g, m, ms.length);
    ms.forEach((x, i) => o.setMatrixAt(i, x));
    o.computeBoundingSphere();
    return add(o, cs, rs);
  };
  const postM = inst(post, metal, posts);
  const fpostM = inst(new T.CylinderGeometry(0.035, 0.035, 3.1, 6).translate(0, 1.55, 0), metal, fposts);
  {
    const tm = fx(new T.MeshStandardMaterial({ roughness: 0.85 }));
    const g = new T.TorusGeometry(0.23, 0.115, 7, 14).rotateX(Math.PI / 2);
    const o = inst(
      g,
      tm,
      tyres.map(t => t[0]),
    );
    tyres.forEach(([m], i) => solid.push({ k: 'tyre', m, ref: [o, i], y0: -0.115 }));
    tyres.forEach((t, i) => o.setColorAt(i, new T.Color(t[1] == 2 ? (((i / 27) | 0) % 2 ? 0x8c1310 : 0xb9b5ac) : 0x0d0d0e)));
  }
  {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.strokeStyle = '#c9cccd';
    x.lineWidth = 3.4;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(64, 64);
    x.moveTo(64, 0);
    x.lineTo(0, 64);
    x.stroke();
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    t.colorSpace = T.SRGBColorSpace;
    const fm = fx(new T.MeshStandardMaterial({ map: t, transparent: true, side: 2, roughness: 0.6, metalness: 0.4, depthWrite: false }));
    for (const sd of [1, -1]) {
      const g = wallStrip(
        [
          [-0.12, 1.02],
          [-0.12, 3.4],
          [0.25, 4.05],
        ],
        sd,
        straight,
      );
      const uv = new Float32Array(g.attributes.position.count * 2);
      for (let q = 0; q <= trk.N; q++)
        for (let j = 0; j < 3; j++) {
          uv[(q * 3 + j) * 2] = q * trk.ds * 8;
          uv[(q * 3 + j) * 2 + 1] = [0, 19, 25][j];
        }
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      nets.push(add(new T.Mesh(g, fm), 0, 0));
    }
  }

  await pause();
  // ---------- реклама (выдуманные марки)
  const ads = document.createElement('canvas');
  ads.width = 2048;
  ads.height = 1024;
  {
    const x = ads.getContext('2d');
    const B = [
      ['#f2f0ea', '#c3121c', 'NORDVARR', '800 italic 176px'],
      ['#0f3d2c', '#f0ead8', 'Voltega', '700 170px'],
      ['#c3121c', '#ffffff', 'ROUTE 95', '800 176px'],
      ['#151617', '#f4f4f2', 'MIRVENNE', '500 170px'],
      ['#e9b10d', '#151515', 'KESSENDORF', '800 140px'],
      ['#f2f0ea', '#143a78', 'Asteria', '700 176px'],
      ['#143a78', '#ffffff', 'SEVERNA', '800 italic 170px'],
      ['#efeee9', '#151515', 'APEX TYRES', '800 142px'],
    ];
    B.forEach(([bg, fg, t, f], i) => {
      const X = (i % 2) * 1024,
        Y = (i >> 1) * 256;
      x.fillStyle = bg;
      x.fillRect(X, Y, 1024, 256);
      x.fillStyle = fg;
      x.font = f + ' "Sofia Sans Extra Condensed",sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(t, X + 512, Y + 136, 900);
      if (i == 0 || i == 6) {
        x.fillRect(X + 40, Y + 60, 14, 140);
        x.fillRect(X + 66, Y + 60, 6, 140);
      }
      if (i == 3) {
        x.fillStyle = '#c3121c';
        x.beginPath();
        x.arc(X + 160, Y + 128, 44, 0, 7);
        x.fill();
      }
    });
  }
  const adT = new T.CanvasTexture(ads);
  adT.colorSpace = T.SRGBColorSpace;
  adT.anisotropy = 8;
  const adM = fx(new T.MeshStandardMaterial({ map: adT, roughness: 0.62, side: 2 }));
  const adQ = (w, h, k) => {
    const g = new T.PlaneGeometry(w, h);
    const u = g.attributes.uv,
      c = k % 2,
      r = (k >> 1) % 4;
    for (let i = 0; i < u.count; i++) u.setXY(i, (c + u.getX(i) * 0.998 + 0.001) / 2, 1 - (r + 1 - u.getY(i) * 0.996 - 0.002) / 4);
    return g;
  };
  {
    const L = [];
    const put = (i, sd, k, off, y, w = 3.9, h = 0.95) => {
      const W = sd > 0 ? F[(i + trk.N) % trk.N].wl : F[(i + trk.N) % trk.N].wr;
      L.push(adQ(w, h, k).applyMatrix4(at(i, (W - off) * sd, y, sd > 0 ? -Math.PI / 2 : Math.PI / 2)));
    };
    for (let i = -70; i < 160; i += 2)
      for (const sd of [1, -1]) put(i, sd, Math.floor((i + 70) / 10) + (sd > 0 ? 0 : 3), 0.02, 0.56, 4.05, 0.84);
    for (let i = 0; i < trk.N; i++)
      for (const sd of [1, -1]) {
        const W = sd > 0 ? F[i].wl : F[i].wr;
        if (!straight(i) && W > 23.4 && i % 2 == 0) {
          // щит за отбойником отдельной сеткой: вылетает вместе со своей секцией
          put(i, sd, ((i / 12) | 0) + (sd > 0 ? 1 : 4), -0.45, 1.35, 4.02 * (1 + Math.abs(F[i].k) * W), 1.0);
          const o = add(new T.Mesh(L.pop(), adM), 1, 1),
            q = { k: 'adb', m: at(i, (W + 0.45) * sd), ref: [o] };
          solid.push(q);
          SEC[sd > 0 ? 0 : 1][i >> 1].lk.push(q);
        }
      }
    add(new T.Mesh(mergeGeometries(L), adM), 1, 1);
  }
  // щиты торможения
  {
    const G = [];
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 128;
    const x = c.getContext('2d');
    ['150', '100', '50'].forEach((t, i) => {
      x.fillStyle = '#f1efe9';
      x.fillRect(i * 128, 0, 128, 128);
      x.fillStyle = '#141414';
      x.font = '800 84px "Sofia Sans Extra Condensed",sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(t, i * 128 + 64, 70);
    });
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    for (let i = 0; i < trk.N; i++) {
      if (
        trk.v[i] > 45 &&
        trk.v[(i + 30) % trk.N] < trk.v[i] - 12 &&
        trk.v[(i - 1 + trk.N) % trk.N] <= trk.v[i] &&
        trk.v[(i + 1) % trk.N] < trk.v[i]
      ) {
        let e = i;
        while (trk.v[(e + 1) % trk.N] < trk.v[e % trk.N] - 0.02) e++;
        [150, 100, 50].forEach((m, k) => {
          const j = e - Math.round((m * 0.62 + 10) / trk.ds);
          for (const sd of [1, -1]) {
            const W = Math.min(sd > 0 ? F[(j + trk.N) % trk.N].wl : F[(j + trk.N) % trk.N].wr, 12);
            const g = new T.PlaneGeometry(1, 1.1);
            const u = g.attributes.uv;
            for (let q = 0; q < 4; q++) u.setX(q, (u.getX(q) + k) / 3);
            G.push([g.applyMatrix4(at(j, (W - 1.3) * sd, 1.35, Math.PI)), at(j, (W - 1.3) * sd)]);
          }
        });
      }
    }
    const bm = fx(new T.MeshStandardMaterial({ map: t, side: 2, roughness: 0.7 }));
    for (const [g, m] of G) solid.push({ k: 'tab', m, ref: [add(new T.Mesh(g, bm), 1, 1)] });
  }
  // ---------- стартовая арка, трибуна, боксы
  const dark = fx(new T.MeshStandardMaterial({ color: 0x17191b, roughness: 0.55, metalness: 0.4 })),
    white = fx(new T.MeshStandardMaterial({ color: 0xb9b7b1, roughness: 0.6 })),
    glass = fx(new T.MeshStandardMaterial({ color: 0x0b1114, roughness: 0.06, metalness: 0.85 })),
    red = fx(new T.MeshStandardMaterial({ color: 0x8f0f12, roughness: 0.5 }));
  const box = (w, h, d, m4) => new T.BoxGeometry(w, h, d).applyMatrix4(m4);
  const lights = [];
  {
    const g = [];
    for (const sd of [1, -1]) {
      g.push(box(0.5, 8.2, 0.5, at(3, 11.6 * sd, 4)));
      g.push(box(0.5, 8.2, 0.5, at(4, 11.6 * sd, 4)));
    }
    for (const y of [6.3, 8]) for (const k of [3, 4]) g.push(box(23.6, 0.16, 0.16, at(k, 0, y)));
    for (let j = -11; j <= 11; j++) g.push(box(0.09, 1.75, 0.09, at(3, j, 7.15)));
    add(new T.Mesh(mergeGeometries(g), dark), 1, 1);
    const b = [
      adQ(9, 1.5, 0).applyMatrix4(at(3, 4.9, 7.15, Math.PI).multiply(M4.makeTranslation(0, 0, 0.14))),
      adQ(9, 1.5, 7).applyMatrix4(at(3, -4.9, 7.15, Math.PI).multiply(M4.makeTranslation(0, 0, 0.14))),
    ];
    add(new T.Mesh(mergeGeometries(b), adM), 0, 1);
    add(new T.Mesh(box(4.4, 0.95, 0.3, at(2, 0, 5.6)), dark), 1, 0);
    for (let k = 0; k < 5; k++) {
      const m = new T.MeshBasicMaterial({ color: 0x160202 });
      const o = new T.Mesh(
        new T.CircleGeometry(0.3, 20).applyMatrix4(at(2, (2 - k) * 0.82, 5.6, Math.PI).multiply(M4.makeTranslation(0, 0, 0.17))),
        m,
      );
      S.add(o);
      lights.push(m);
    }
  }
  {
    const st = [],
      rf = [],
      ppl = [],
      cols = [],
      seat = [];
    const pal = [0x9d9a94, 0x23262b, 0x7a1a1a, 0x1e3355, 0xc9c4b8, 0x3d4a3a, 0xb08d57, 0x54565a, 0x8d2f1f, 0xe4e0d8];
    for (let i = -34; i < 62; i += 3) {
      for (let r = 0; r < 9; r++) {
        st.push(box(0.82, 0.42 + r * 0.42, 6.06, at(i, 15.2 + r * 0.82, (0.42 + r * 0.42) / 2)));
        for (let k = 0; k < 9; k++)
          if (R() < 0.74) {
            ppl.push(
              at(i, 15.35 + r * 0.82 + R() * 0.12, 0.42 + r * 0.42 + (R() < 0.25 ? 0.32 : 0), -Math.PI / 2 + (R() - 0.5) * 0.7).multiply(
                M4.makeTranslation((k - 4) * 0.64 + R() * 0.12, 0, 0),
              ),
            );
            cols.push(pal[(R() * pal.length) | 0]);
          }
      }
      rf.push(box(9.4, 0.16, 6.1, at(i, 18.8, 6.9)));
      if ((i + 34) % 6 == 0) {
        st.push(box(0.26, 6.9, 0.26, at(i, 22.7, 3.4)));
        rf.push(box(9.2, 0.35, 0.2, at(i, 18.8, 6.65)));
      }
      st.push(box(0.2, 5.2, 6.06, at(i, 22.95, 2.6)));
    }
    add(new T.Mesh(mergeGeometries(st), conc), 1, 1);
    add(new T.Mesh(mergeGeometries(rf), white), 1, 1);
    const p = mergeGeometries([
      new T.CapsuleGeometry(0.17, 0.34, 2, 6).scale(1.15, 1, 0.75).translate(0, 0.42, 0),
      new T.BoxGeometry(0.32, 0.14, 0.42).translate(0, 0.16, 0.18),
    ]);
    const hd = new T.SphereGeometry(0.115, 7, 6).translate(0, 0.95, 0);
    const cl = fx(new T.MeshStandardMaterial({ roughness: 0.9 }));
    const o = inst(p, cl, ppl, 1, 1);
    ppl.forEach((_, i) => o.setColorAt(i, new T.Color(cols[i])));
    const o2 = inst(hd, fx(new T.MeshStandardMaterial({ roughness: 0.8 })), ppl, 0, 1);
    ppl.forEach((_, i) => o2.setColorAt(i, new T.Color([0x8a5f48, 0x9b7159, 0x3a271d, 0xa67c62, 0x24201e][i % 5])));
  }
  {
    const w = [],
      gl = [],
      dk = [],
      rd = [];
    for (let i = -42; i < 66; i += 3) {
      w.push(
        box(9, 0.5, 6.1, at(i, -25, 3.7)),
        box(8.4, 0.35, 6.1, at(i, -25, 7.1)),
        box(0.4, 3.6, 0.45, at(i, -20.7, 1.75).multiply(M4.makeTranslation(0, 0, 2.9))),
        box(0.3, 7, 6.1, at(i, -29.4, 3.4)),
      );
      gl.push(box(0.1, 2.95, 5.7, at(i, -21.5, 5.4)));
      dk.push(box(0.2, 3.3, 5.4, at(i, -21.6, 1.65)), box(0.14, 3, 0.12, at(i, -21.45, 5.4).multiply(M4.makeTranslation(0, 0, 3))));
      rd.push(box(0.12, 0.3, 6.1, at(i, -20.45, 3.72)));
    }
    add(new T.Mesh(mergeGeometries(w), white), 1, 1);
    add(new T.Mesh(mergeGeometries(gl), glass), 0, 1);
    add(new T.Mesh(mergeGeometries(dk), dark), 0, 1);
    add(new T.Mesh(mergeGeometries(rd), red), 0, 1);
    const ap = [];
    for (let i = -50; i < 72; i += 3) ap.push(box(9.5, 0.08, 6.1, at(i, -15.9, 0.0)));
    add(new T.Mesh(mergeGeometries(ap), fx(new T.MeshStandardMaterial({ color: 0x3b3b3c, roughness: 0.92 }))), 0, 1);
  }
  // мост с баннером
  const BR = [1010, 2640, 3560, 4560, 5760];
  for (const s of BR) {
    const i = Math.round(s / trk.ds) % trk.N,
      g = [],
      b = [];
    const l = F[i].wl + 2.5,
      r = F[i].wr + 2.5,
      w = l + r,
      c = (l - r) / 2;
    g.push(box(w, 0.9, 3, at(i, c, 6.6)));
    for (const d of [l - 0.6, -r + 0.6]) (g.push(box(1, 6.8, 2.6, at(i, d, 3.1))), solid.push({ k: 'col', m: at(i, d), a: 0.5, b: 1.3, h: 6.6 }));
    add(new T.Mesh(mergeGeometries(g), conc), 1, 1);
    const n = Math.floor(w / 8);
    for (let k = 0; k < n; k++)
      for (const q of [0, 1])
        b.push(
          adQ(w / n - 0.05, 1.7, (s > 2000 ? 2 : 6) + (k % 2) * 3).applyMatrix4(
            at(i, c + ((k - (n - 1) / 2) * w) / n, 7.2, q * Math.PI).multiply(M4.makeTranslation(0, 0, 1.62)),
          ),
        );
    add(new T.Mesh(mergeGeometries(b), adM), 1, 1);
  }

  await pause();
  // ---------- трамплины
  {
    const g = [],
      sd = [],
      K = 16;
    for (const r of trk.ramps) {
      const P = [],
        UV = [],
        I = [],
        SP = [],
        CT = [];
      for (let q = 0; q <= K; q++) {
        const u = q / K,
          f = frame(trk, r.s + u * r.L, {});
        for (const k of [-1, 1]) {
          const d = r.d + k * r.w,
            h = rampH(r, u, d);
          P.push(f.x + f.tz * d, groundY(f, d) + h + 0.03, f.z - f.tx * d);
          UV.push(((k + 1) / 2) * 5, u * 9.5);
          CT.push(r.t);
        }
        if (q) {
          const a = (q - 1) * 2;
          I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const G = new T.BufferGeometry();
      G.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      G.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
      G.setAttribute('aT', new T.Float32BufferAttribute(CT, 1));
      G.setIndex(I);
      G.computeVertexNormals();
      g.push(G.toNonIndexed());
      const S2 = [];
      const tri = (a, b, c) => S2.push(...a, ...b, ...c),
        pt = (q, k, top) => {
          const o = (q * 2 + (k > 0 ? 1 : 0)) * 3,
            f = frame(trk, r.s + (q / K) * r.L, {});
          return [P[o], top ? P[o + 1] - 0.005 : groundY(f, r.d + k * r.w) - 0.05, P[o + 2]];
        };
      for (let q = 0; q < K; q++)
        for (const k of [-1, 1]) {
          tri(pt(q, k, 1), pt(q + 1, k, 1), pt(q, k, 0));
          tri(pt(q + 1, k, 1), pt(q + 1, k, 0), pt(q, k, 0));
        }
      tri(pt(K, -1, 1), pt(K, 1, 1), pt(K, -1, 0));
      tri(pt(K, 1, 1), pt(K, 1, 0), pt(K, -1, 0));
      const G2 = new T.BufferGeometry();
      G2.setAttribute('position', new T.Float32BufferAttribute(S2, 3));
      G2.computeVertexNormals();
      sd.push(G2);
    }
    const rm = fx(new T.MeshStandardMaterial({ roughness: 0.7, side: 2 }), {
      key: 'ramp',
      u: { tN: U.noiseT },
      fp: 'uniform sampler2D tN;varying vec2 vQ;varying float vK;',
      vp: 'varying vec2 vQ;attribute float aT;varying float vK;',
      v: [['#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;vK=aT;']],
      f: [
        [
          '#include <color_fragment>',
          `{float W=5.,x=vQ.x-W*.5,y=vQ.y;float ch=fract((y+abs(x)*.9)/2.4);vec3 n=texture2D(tN,vQ*.11).rgb,m=texture2D(tN,vQ*vec2(.9,.05)).rgb;vec3 bs=vK<.5?vec3(.62,.36,.02):vK<1.5?vec3(.04,.30,.62):vec3(.42,.06,.60);vec3 c=mix(bs,vec3(.025),smoothstep(.48,.5,ch)*(1.-smoothstep(.98,1.,ch)));float e=step(W*.5-.16,abs(x));c=mix(c,vec3(.6,.03,.02),e);c*=.6+.7*n.r;c=mix(c,vec3(.03),smoothstep(.5,.7,m.g)*.55*smoothstep(1.5,.5,abs(abs(x)-.85)));c=mix(c,vec3(.75),step(9.5-.22,y));diffuseColor.rgb=c;}`,
        ],
      ],
    });
    if (g.length) {
      add(new T.Mesh(mergeGeometries(g), rm), 1, 1);
      add(
        new T.Mesh(mergeGeometries(sd), fx(new T.MeshStandardMaterial({ color: 0x202225, roughness: 0.6, metalness: 0.5, side: 2 }))),
        1,
        1,
      );
      const fl = [];
      for (const r of trk.ramps)
        for (const k of [-1, 1])
          for (const u of [0.1, 0.95]) {
            const i = Math.round((r.s + u * r.L) / trk.ds) % trk.N;
            fl.push(at(i, r.d + k * (r.w + 0.35)));
          }
      const p = mergeGeometries([
        new T.CylinderGeometry(0.03, 0.03, 2.6, 6).translate(0, 1.3, 0),
        new T.PlaneGeometry(0.9, 0.55).translate(0.48, 2.25, 0),
      ]);
      const o = inst(p, fx(new T.MeshStandardMaterial({ side: 2, roughness: 0.7 })), fl);
      fl.forEach((m, i) => (o.setColorAt(i, new T.Color([0xd8201c, 0x1f7bff, 0xa03cff][trk.ramps[(i / 4) | 0].t])), solid.push({ k: 'flag', m, ref: [o, i] })));
    }
  }
  // ---------- пруд
  {
    const g = mergeGeometries(
      PONDS.map(p => {
        const c = new T.CircleGeometry(p.r * 1.45, 64);
        c.setAttribute('aS', new T.Float32BufferAttribute(Float32Array.from({ length: c.attributes.position.count }, (_, i) => (i ? -p.r * 0.45 : p.r)), 1)); // метров до берега
        return c.rotateX(-Math.PI / 2).scale(1 / p.ax, 1, 1 / p.az).translate(p.x, p.y - 1.15, p.z);
      }),
    );
    const m = fx(new T.MeshPhysicalMaterial({ color: 0x0c1a1a, roughness: 0.06, metalness: 0, ior: 1.33, specularIntensity: 1 }), {
      key: 'pond2',
      u: { tN: U.noiseT, uTime: U.time, uNight: U.night, ...rainU({}) },
      vp: 'attribute float aS;varying vec3 vP;varying float vS;',
      v: [['#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vS=aS;']],
      fp: RAINU + SEAG + 'varying float vS;',
      f: [
        ['#include <color_fragment>', '{float ds=length(vViewPosition);diffuseColor.rgb=seaC(vP.xz,vS+2.,uTime*.7,0.,vec3(.0035,.010,.010),vec3(.020,.036,.028),ds);wFo*=.55;diffuseColor.rgb=mix(vec3(.004,.012,.011),diffuseColor.rgb,.55);}'],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.06,.16,uRn.y),.9,wFo);'],
        [
          '#include <normal_fragment_maps>',
          '{float ds=length(vViewPosition);vec3 a=seaN(vP.xz*1.6,uTime*.8,ds,.34+.5*uRn.y);if(uRn.y>0.&&ds<50.){vec2 q_=rip(vP.xz,ds*.004);a+=vec3(q_.x,0.,q_.y)*.3;}normal=normalize(normal+(viewMatrix*vec4(a,0.)).xyz);}',
        ],
        ['#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=mix(-1.,1.,wFo);'],
      ],
    });
    add(new T.Mesh(g, m), 0, 1);
  }
  // ---------- воздушные шары
  {
    const pr = [];
    for (let i = 0; i <= 22; i++) {
      const u = i / 22,
        a = u * Math.PI * 0.9;
      pr.push(new T.Vector2(Math.max(0.02, Math.sin(a) * (1 - 0.1 * u) * (u > 0.72 ? 1 - (u - 0.72) * 0.55 : 1)), Math.cos(a) * 1.12));
    }
    const g = new T.LatheGeometry(pr, 32);
    const col = [
      [0xc3121c, 0xf2ead8],
      [0x143a78, 0xf0b51a],
      [0x0a5a44, 0xf2ead8],
      [0xd8640c, 0x2a1744],
    ];
    [
      [-250, 95, 120, 11],
      [-700, 150, 220, 12],
      [-1150, 120, -420, 11],
      [-360, 175, -760, 13],
    ].forEach(([x, y, z, r], k) => {
      const gg = g.clone(),
        p = gg.attributes.position,
        c = new Float32Array(p.count * 3),
        A2 = new T.Color(col[k][0]),
        B2 = new T.Color(col[k][1]);
      for (let i = 0; i < p.count; i++) {
        const s = Math.floor((Math.atan2(p.getZ(i), p.getX(i)) / 6.2832 + 1) * 16 + 0.01) % 2;
        (s ? A2 : B2).toArray(c, i * 3);
      }
      gg.setAttribute('color', new T.BufferAttribute(c, 3));
      gg.scale(r, r, r).translate(x, y, z);
      add(new T.Mesh(gg, fx(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: 2 }))), 0, 0);
      add(
        new T.Mesh(
          new T.BoxGeometry(2, 1.6, 2).translate(x, y - r * 1.55, z),
          fx(new T.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.9 })),
        ),
        0,
        0,
      );
    });
  }

  await pause();
  // ---------- лес
  const sp = A.trees,
    trees = [];
  const zone = (x, z) => (x > -75 && x < 75 && z > -330 && z < 230) || PONDS.some(p => pq(p, x, z) < p.r + 16);
  const want = Q.lo ? 4200 : 10500;
  let guard = 0;
  while (trees.length < want && guard++ < 160000) {
    const x = CX + (R() - 0.5) * 2250,
      z = CZ + (R() - 0.5) * 1950,
      d = dAt(x, z);
    const wl = inF(x, z) ? samp(WL, x, z) : 0;
    if (d < Math.max(wl, 10) + 5.5) continue;
    if (zone(x, z) && (d < 44 || x < -200)) continue;
    const den = noise(x / 75 + 3, z / 75) * 0.9 + 0.5 + (d < 60 ? 0.08 : 0);
    if (R() > den) continue;
    const con = noise(x / 120 + 50, z / 120) > 0.02;
    const r = R();
    // у трассы свои деревья на каждом участке, вдали обычный лес
    const ni = inF(x, z) ? NI[(((z - CZ) / FS + FN / 2) | 0) * FN + (((x - CX) / FS + FN / 2) | 0)] : -1;
    if (ni >= 0 && d < 100) {
      const zn = zoneAt(((ni % 10000) * trk.ds) / trk.L);
      if (R() < 1 - sstep(60, 100, d)) {
        if (R() > zn[3]) continue;
        if (PONDS.some(p => p.open(x - p.x, z - p.z) > 0.5 && pq(p, x, z) < p.r + (p.ax < 0.6 ? 90 : 130))) continue; // к озеру открыт вид
        if (rise((ni % 10000) * trk.ds, ni >= 10000 ? 1 : -1, trk.L) > 2 && d < wl + 9) continue;
        trees.push({ x, z, k: zn[2][(r * zn[2].length) | 0], s: 0.6 + R() * 0.75, r: R() * 6.28, t: R() });
        continue;
      }
    }
    let k = con ? (r < 0.62 ? 4 + ((R() * 2) | 0) : r < 0.84 ? 3 : (R() * 3) | 0) : r < 0.7 ? (R() * 3) | 0 : r < 0.86 ? 3 : 4;
    trees.push({ x, z, k, s: 0.72 + R() * 0.5, r: R() * 6.28, t: R() });
  }
  for (let i = 0; i < (Q.lo ? 700 : 1900); i++) {
    const s = R() * trk.L,
      f = frame(trk, s, {}),
      sd = R() < 0.5 ? 1 : -1,
      d = ((sd > 0 ? f.wl : f.wr) + 2.4 + R() * R() * 22) * sd,
      x = f.x + f.tz * d,
      z = f.z - f.tx * d;
    if ((zone(x, z) && Math.abs(d) < 46) || dAt(x, z) < Math.abs(d) - 3) continue;
    trees.push({ x, z, k: R() < 0.62 ? 6 : 7, s: 0.7 + R() * 0.9, r: R() * 6.28, t: R() });
  }
  // хвойный участок и осенняя роща стоят плотной стеной у самой дороги
  if (!Q.lo)
    for (let s = 0.27 * trk.L; s < 0.51 * trk.L; s += 4.2)
      for (const sd of [1, -1]) {
        const f = frame(trk, s, {}),
          pine = s < 0.42 * trk.L,
          d = ((sd > 0 ? f.wl : f.wr) + 6.5 + R() * R() * 34) * sd,
          x = f.x + f.tz * d,
          z = f.z - f.tx * d;
        if (R() > (pine ? 0.8 : 0.5) || dAt(x, z) < Math.abs(d) - 3 || PONDS.some(p => pq(p, x, z) < p.r + 90)) continue;
        trees.push({ x, z, k: pine ? 4 + ((R() * 2) | 0) : R() < 0.72 ? 3 : 2, s: 0.55 + R() * 0.75, r: R() * 6.28, t: R() });
      }
  for (const t of trees) t.y = hAt(t.x, t.z) - 0.12;
  const upd = forest(trees, { A, Q, add, S });
  await pause();
  // под кронами земля темнее, без травы: хвоя и листья
  {
    const cv = new Float32Array(FN * FN);
    for (const t of trees) {
      if (t.k > 5 || !inF(t.x, t.z)) continue;
      const r = (sp[t.k].R * t.s * 0.62) / FS,
        gx = (t.x - CX) / FS + FN / 2,
        gz = (t.z - CZ) / FS + FN / 2;
      for (let b = Math.max(0, Math.ceil(gz - r)); b <= Math.min(FN - 1, gz + r); b++)
        for (let a = Math.max(0, Math.ceil(gx - r)); a <= Math.min(FN - 1, gx + r); a++) {
          const q = 1 - ((a - gx) ** 2 + (b - gz) ** 2) / (r * r);
          if (q > 0) cv[b * FN + a] = 1 - (1 - cv[b * FN + a]) * (1 - q * 0.9);
        }
    }
    for (let o = 0; o < cv.length; o++) if (cv[o]) fd[o * 4 + 3] = hf(1 - cv[o]);
    ftex.needsUpdate = true;
  }
  const wu = wild({ S, add, trk, F, hAt, dAt, A, Q, lite: LITE, PONDS, pq, CX, CZ, solid });
  // ---------- трава
  if (Q.grass) {
    const g = new T.InstancedBufferGeometry(),
      P = [],
      UV = [],
      N = [],
      I = [];
    for (let k = 0; k < 2; k++) {
      const a = (k * Math.PI) / 2,
        c = Math.cos(a) * 0.5,
        s = Math.sin(a) * 0.5,
        o = k * 4;
      P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s);
      UV.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (let i = 0; i < 4; i++) N.push(0, 1, 0);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
    g.setIndex(I);
    const n = Q.grass,
      a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([R(), R(), R(), R()], i * 4);
    g.setAttribute('iG', new T.InstancedBufferAttribute(a, 4));
    g.instanceCount = n;
    const RR = Q.lo ? 34 : 46;
    const m = fx(new T.MeshStandardMaterial({ roughness: 0.9, alphaTest: 0.33, side: 2 }), {
      key: 'tuft4',
      u: { uTr: SU.uTr, uTo: SU.uTo, uCw: SU.uCw, uCam: U.cam, uF: { value: ftex }, uTime: U.time, tT: { value: A.tuft }, tN: U.noiseT },
      vp: 'attribute vec4 iG;uniform vec4 uCw[3];uniform vec3 uCam;uniform sampler2D uF;uniform float uTime;varying vec2 vU;varying vec3 vWp;varying float vH;' + TRAIL,
      v: [
        [
          '#include <begin_vertex>',
          `float R=${RR}.;vec2 b=iG.xy*2.*R;vec2 p=b+floor((uCam.xz-b)/(2.*R)+.5)*2.*R;vec2 fu=(p-vec2(${CX}.,${CZ}.))/${FN * FS}.+.5+${0.5 / FN};vec4 fl=textureLod(uF,fu,0.);float ds=distance(p,uCam.xz);
      float k=step(.97,fl.g)*(1.-smoothstep(R*.62,R*.98,ds));float tr=trail(p);float h=(.3+.34*iG.z*iG.z)*fl.b*k*(1.-.8*tr);float an=iG.w*6.28;vec3 q=position;q.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*q.xz*(.55+.35*iG.z)*mix(.22,1.,fl.b);vec2 wd=vec2(0.);for(int i=0;i<3;i++){vec4 c=uCw[i];vec2 g=p-c.xy;float L=dot(g,g);if(L<30.)wd+=(normalize(g+.001)*.5+c.zw*.016)*exp(-L*.16);}
      vec3 transformed=vec3(p.x+q.x,fl.r-.03+q.y*h,p.y+q.z);transformed.x+=sin(uTime*2.1+p.x*.6+p.y*.4)*.06*q.y*h*2.;transformed.xz+=wd*q.y*h*(1.-tr);if(k<.02)transformed.y=-999.;vU=uv;vWp=transformed;vH=q.y;`,
        ],
      ],
      fp: 'uniform sampler2D tT,tN;varying vec2 vU;varying vec3 vWp;varying float vH;',
      f: [
        [
          '#include <map_fragment>',
          `{vec4 c=texture2D(tT,vU);vec3 n1=texture2D(tN,vWp.xz*.0061).rgb,n2=texture2D(tN,vWp.xz*.043).rgb;float dry=smoothstep(.42,.72,n1.g*.6+n2.b*.4);vec3 g=mix(vec3(.115,.15,.028),vec3(.25,.2,.07),dry*.8);g*=(.62+.55*n1.b+.25*n2.g)*(.55+.8*vH)*(.55+.9*c.r);diffuseColor=vec4(g,c.a*1.25);}`,
        ],
        [
          '#include <normal_fragment_begin>',
          'vec3 normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 nonPerturbedNormal=normal;float faceDirection=1.;',
        ],
        [
          '#include <lights_fragment_end>',
          '#include <lights_fragment_end>\nreflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(.3,.32,.1)*vH;',
        ],
      ],
    });
    m.alphaToCoverage = true;
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    o.layers.set(2);
    add(o, 0, 1);
  }
  // из чего ограждение: на прямых у боксов бетон, дальше отбойник
  const wallAt = (x, z) => ({ k: straight(locate(trk, x, z).i) ? 'conc' : 'metal', gap: 0.08 });
  const update = (cam, dx, dz) => {
    upd(cam, dx, dz);
    wu(cam);
  };
  Object.assign(update, upd);
  // уровень воды в точке или null
  const wat = (x, z) => {
    for (const p of PONDS) if (pq(p, x, z) < p.r) return p.y - 1.15;
    return null;
  };
  // ---------- ограда для solid.js: сколько места за ней и как рвётся отбойник
  outside(hAt);
  const room = [1, -1].map(sd => {
    const o = new Float32Array(trk.N);
    for (let i = 0; i < trk.N; i++) {
      const f = F[i],
        s = i * trk.ds,
        W = sd > 0 ? f.wl : f.wr;
      if (straight(i)) continue;
      let r = rise(s, sd, trk.L) > 0.3 ? 0.8 : 7.2;
      // к воде и на крутой откос не пускаем
      for (let e = 2; e < r + 1; e += 1.5) {
        const h = hAt(f.x + f.tz * (W + e) * sd, f.z - f.tx * (W + e) * sd) - groundY(f, W * sd);
        if (Math.abs(h) > 0.5 + e * 0.22) r = e - 1.5;
      }
      if (BR.some(b => Math.abs(s - b) < 5)) r = 0;
      o[i] = r;
    }
    return o;
  });
  // оторванная секция: та же волна и два столба, но прямой кусок в своей сетке
  const railG = mergeGeometries(
    [
      ...[1, -1].map(e => {
        const P = [[0, 0.34], [0.07, 0.39], [0.07, 0.46], [0, 0.51], [0, 0.55], [0.07, 0.6], [0.07, 0.67], [0, 0.72]],
          g = new T.BufferGeometry(),
          V_ = [],
          I = [];
        for (let q = 0; q <= 8; q++) for (const p of P) V_.push(-p[0], p[1], (q / 8 - 0.5) * 4);
        for (let q = 0; q < 8; q++)
          for (let j = 0; j < 7; j++) {
            const a = q * 8 + j;
            e > 0 ? I.push(a, a + 1, a + 8, a + 1, a + 9, a + 8) : I.push(a, a + 8, a + 1, a + 1, a + 8, a + 9);
          }
        g.setAttribute('position', new T.Float32BufferAttribute(V_, 3));
        g.setIndex(I);
        g.computeVertexNormals();
        return g;
      }),
      ...[-1, 1].map(e => post.clone().translate(0.08, 0, e)),
    ].map(g => (g.deleteAttribute('uv'), g)),
  );
  const railM = new T.InstancedMesh(railG, metal, 1);
  railM.setMatrixAt(0, M4.makeScale(0, 0, 0));
  railM.count = 0;
  railM.sh = 1;
  add(railM, 1, 1);
  // где в списке треугольников лежит каждый шаг ленты. Считаем после сборки города: лёгкий режим перекладывает треугольники по-своему
  let rows = null;
  const find = () => {
    rows = strips.map(o => {
      const m = new Map(),
        a = o.geometry.index.array;
      for (let i = 0; i < a.length; i += 3) {
        const q = (Math.min(a[i], a[i + 1], a[i + 2]) / 8) | 0;
        (m.get(q) || m.set(q, []).get(q)).push(i, a[i], a[i + 1], a[i + 2]);
      }
      return m;
    });
  };
  // удар в бетон с сеткой: стена стоит, а столбики над ней отгибает наружу вместе с сеткой. a: угол
  const flat = nets.map(o => Float32Array.from(o.geometry.attributes.position.array)),
    tilt = (s, a) => {
      const f = F[(s.i + trk.N) % trk.N],
        g = s.sd ? -1 : 1,
        P = nets[s.sd].geometry.attributes.position,
        O = flat[s.sd],
        m = fposts[s.fp],
        e = m.elements;
      fpostM.setMatrixAt(s.fp, a ? new T.Matrix4().makeRotationAxis(V(f.tx, 0, f.tz), a * -g).multiply(new T.Matrix4().copy(m).setPosition(0, 0, 0)).setPosition(e[12], e[13] + 1 - Math.cos(a), e[14]) : m);
      fpostM.instanceMatrix.needsUpdate = true;
      for (let q = s.i - 1; q <= s.i + 1; q++) {
        const b = q === s.i ? a : a * 0.5;
        if (q < 0 || q > trk.N) continue;
        for (let j = 1; j < 3; j++) {
          const k = (q * 3 + j) * 3,
            h = j == 1 ? 2.4 : 3;
          P.array[k] = O[k] + f.tz * g * Math.sin(b) * h;
          P.array[k + 1] = O[k + 1] - (1 - Math.cos(b)) * h;
          P.array[k + 2] = O[k + 2] - f.tx * g * Math.sin(b) * h;
        }
      }
      P.addUpdateRange(Math.max(0, (s.i - 1) * 9), 27);
      P.needsUpdate = true;
    };
  SEC.forEach((L, sd) =>
    L.forEach(s => {
      if (s.k == 'guard') s.body = () => ({ refs: [[railM, -1]] });
      else s.tilt = a => tilt(s, a);
    }),
  );
  trk.ext = [new Float32Array(trk.N), new Float32Array(trk.N)]; // выбитый отбойник: насколько дальше здесь край
  const open = (s, on) => {
    if (s.po == null) return;
    for (const q of [s.i, s.i + 1]) trk.ext[s.sd][q % trk.N] = on ? room[s.sd][s.i] : 0;
    postM.setMatrixAt(s.po, on ? M4.makeScale(0, 0, 0) : posts[s.po]);
    postM.instanceMatrix.needsUpdate = true;
    const ix = strips[s.sd].geometry.index;
    if (!rows) find();
    for (const q of [s.i, s.i + 1]) {
      const L = rows[s.sd].get(q) || [];
      for (let j = 0; j < L.length; j += 4) {
        for (let k = 0; k < 3; k++) ix.array[L[j] + k] = on ? 0 : L[j + 1 + k];
        ix.addUpdateRange(L[j], 3);
      }
    }
    ix.needsUpdate = true;
  };
  return {
    group: S,
    trees,
    lights,
    update,
    hAt,
    F,
    wallAt,
    wat,
    ease: (q, k = 1) => (wu.k = k),
    solid,
    fence: { sec: SEC, room, open, find },
    spare: [railM],
    treeHide: upd.hide,
    treeRefs: upd.refs,
  };
}

// Свет в кроне: vCn это место внутри кроны от -1 до 1. С солнечной стороны листья светлые, вглубь и вниз темнее, против солнца край просвечивает зелёным.
// Тень от собственного ствола и щита крону не режет: место для карты теней сдвинуто к солнцу на радиус кроны, чужие тени остаются
const CROWN_V = r => `#include <shadowmap_vertex>
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>1
vDirectionalShadowCoord[0].z-=(${r})/${(SHD.near.far - 1).toFixed(1)};vDirectionalShadowCoord[1].z-=(${r})/${(SHD.far.far - 1).toFixed(1)};
#endif`,
  CROWN_L = `{float sd=dot(vCn,uSun),dp=clamp(length(vCn),0.,1.),Lt=exp(-1.15*max(0.,1.-sd));float bk=pow(max(dot(-geometryViewDir,directLight.direction),0.),4.);
  reflectedLight.directDiffuse=reflectedLight.directDiffuse*(.30+.80*Lt)+directLight.color*diffuseColor.rgb*vec3(.12,.155,.028)*Lt*(.6+2.2*bk*dp);
  float ao=1.8*mix(.55,1.,smoothstep(.1,1.,dp))*mix(.72,1.,smoothstep(-.9,.5,vCn.y));reflectedLight.indirectDiffuse*=ao;}`;
// деревья: вдали картинки с четырёх сторон, рядом настоящая геометрия
// ветки качаются от ветра и от взрыва. Скобка остаётся открытой: дальше каждый шейдер дописывает своё
const SWAY = `{vec3 o=instanceMatrix[3].xyz;float w=sin(uTime*1.7+o.x+position.y*.3)*.5+sin(uTime*3.9+position.x*1.3+o.z)*.25;transformed.xz+=w*.05*smoothstep(1.,12.,position.y);vec2 gd=o.xz-uGust.xy;float gl=length(gd)+.1,gk=uGust.z*smoothstep(uGust.w,uGust.w*.25,gl)*smoothstep(.5,7.,position.y);transformed.xz+=gd/gl*gk*(.55+.45*sin(uTime*23.+position.x*2.+position.y*1.7));`;
// только глубина: цвет не пишется, место чуть дальше настоящего, чтобы сам предмет потом прошёл проверку
const depthOnly = (key, o, alphaTest, map = null) => {
  const m = fx(new T.MeshBasicMaterial({ map, alphaTest, side: 2, colorWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 6 }), { key, ...o });
  m.alphaToCoverage = true;
  return m;
};
// leaf: { k, c, t } своя краска кроны у карты: имя, множитель цвета, просвет на солнце
// ночью ближние фонари освещают кроны сбоку и снизу: свет считается по вершинам, в тени и вдали от ламп крона тёмная. Лампы те же, что в воздухе (U.lA)
const CROWN_N = `vLp=0.;if(uNi>.05){vLp=.075-.045*vCn.y;for(int i=0;i<8;i++){vec4 l=uLA[i];if(l.w<=0.)continue;vec3 d=l.xyz-P_;float r2=dot(d,d);vLp+=max(dot(vCn,d)*inversesqrt(r2)*.6+.42,0.)*smoothstep(-2.5,2.,d.y)*l.w*smoothstep(170.,115.,length(l.xz))*46./(r2+9.);}vLp*=uNi;}`;
export function forest(trees, { A, Q, add, S, leaf = null, lamps = 0 }) {
  const lit = leaf ? `{vec3 lc=vec3(${leaf.c});diffuseColor.rgb*=lc;reflectedLight.directDiffuse*=lc;reflectedLight.indirectDiffuse*=lc;reflectedLight.directSpecular*=.22;` + CROWN_L.slice(1).replace('.12,.155,.028', leaf.t) : CROWN_L,
    lk = (leaf ? leaf.k : '') + (lamps ? 'N' : ''),
    nU = lamps ? { uNi: U.night, uLA: U.lA } : {},
    nV = lamps ? 'uniform float uNi;uniform vec4 uLA[8];varying float vLp;' : '',
    nP = lamps ? 'varying float vLp;' : '',
    nF = lamps ? '\nreflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.72,.42)*vLp;' : '',
    nW = p => (lamps ? [['#include <project_vertex>', '#include <project_vertex>\n{vec3 P_=' + p + '-uCam;' + CROWN_N + '}']] : []);
  const sp = A.trees,
    M4 = new T.Matrix4(),
    q0 = new T.Quaternion(),
    Y = new T.Vector3(0, 1, 0),
    V = (x, y, z) => new T.Vector3(x, y, z);
  const near = Q.lo ? 0 : ULTRA ? 62 : 36,
    IGN = 'fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))'; // точечный рисунок смены: картинка и настоящая крона меняются местами на пяти метрах, а не щелчком
  U.nearR = { value: near };
  let iaA,
    sift = null; // большой лес: каждые несколько кадров в списке только то, что впереди, ближние первыми
  {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 2, 0, -1, 2, 0], 3));
    g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(trees.length * 4),
      b = new Float32Array(trees.length * 4);
    trees.forEach((t, i) => {
      a.set([t.x, t.y, t.z, t.s * sp[t.k].R], i * 4);
      b.set([t.k, t.r, t.t, 0], i * 4);
    });
    g.setAttribute('iA', new T.InstancedBufferAttribute(a, 4));
    g.setAttribute('iB', new T.InstancedBufferAttribute(b, 4));
    g.instanceCount = trees.length;
    iaA = g.getAttribute('iA');
    trees.forEach((t, i) => (t.ix = i));
    let gs = g; // список для теней
    if (trees.length > 12000) {
      // деревья лежат квадратами по 48 м подряд, поэтому квадрат переписывается в список одним куском
      const CS = 48,
        by = new Map(),
        A1 = new Float32Array(a.length),
        B1 = new Float32Array(b.length),
        C = [];
      trees.forEach((t, i) => {
        const k = Math.floor(t.x / CS) * 4096 + Math.floor(t.z / CS);
        (by.get(k) || by.set(k, []).get(k)).push(i);
      });
      let n = 0;
      for (const L of by.values()) {
        const t0 = trees[L[0]],
          c = { x: (Math.floor(t0.x / CS) + 0.5) * CS, z: (Math.floor(t0.z / CS) + 0.5) * CS, s: n, e: 0, nx: null };
        for (const i of L) {
          A1.set(a.subarray(i * 4, i * 4 + 4), n * 4);
          B1.set(b.subarray(i * 4, i * 4 + 4), n * 4);
          trees[i].ix = n++;
        }
        c.e = n;
        C.push(c);
      }
      a.set(A1);
      b.set(B1);
      const dyn = (g, cap) => {
        for (const k of ['iA', 'iB']) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage));
        g.instanceCount = 0;
        return g;
      };
      const all = g.clone(); // полный список для дальней карты теней
      all.setAttribute('iA', iaA);
      all.setAttribute('iB', g.getAttribute('iB'));
      all.instanceCount = trees.length;
      dyn(g, trees.length);
      gs = dyn(all.clone(), 14000);
      const RB = Array(256),
        send = (g, n) => {
          g.instanceCount = n;
          for (const k of ['iA', 'iB']) {
            const q = g.attributes[k];
            q.clearUpdateRanges();
            q.addUpdateRange(0, n * 4);
            q.needsUpdate = true;
          }
        };
      let lx = 1e9,
        lz = 0,
        ox = 0,
        oz = 0;
      sift = (cam, dx, dz) => {
        const l = Math.hypot(dx, dz) || 1;
        dx /= l;
        dz /= l;
        if (sift.on && Math.abs(cam.x - lx) + Math.abs(cam.z - lz) < 7 && dx * ox + dz * oz > 0.996) return;
        sift.on = 1;
        lx = cam.x;
        lz = cam.z;
        ox = dx;
        oz = dz;
        RB.fill(null);
        const T1 = [],
          T2 = [];
        let m = 0;
        const P = gs.attributes.iA.array,
          Q1 = gs.attributes.iB.array;
        for (const c of C) {
          const x = c.x - lx,
            z = c.z - lz,
            d = Math.hypot(x, z);
          if (d < 330) (d < 170 ? T1 : T2).push(c);
          // клин взгляда с запасом; вокруг машины берём всё: лес отражается на кузове
          if (d > 170 && Math.abs(x * dz - z * dx) * 0.47 - (x * dx + z * dz) * 0.883 > 46) continue;
          const q = Math.min(255, (d / 24) | 0);
          c.nx = RB[q];
          RB[q] = c;
        }
        let n = 0;
        const P0 = g.attributes.iA.array,
          Q0 = g.attributes.iB.array;
        // у самой камеры дерево закрывает пол-экрана: там по порядку стоит каждое, а не только квадраты
        const N1 = [];
        for (let q = 0; q < 6; q++) {
          for (let c = RB[q]; c; c = c.nx) for (let i = c.s; i < c.e; i++) N1.push([i, (a[i * 4] - lx) ** 2 + (a[i * 4 + 2] - lz) ** 2]);
          RB[q] = null;
        }
        N1.sort((p, q) => p[1] - q[1]);
        for (const [i] of N1) {
          for (let k = 0; k < 4; k++) ((P0[n * 4 + k] = a[i * 4 + k]), (Q0[n * 4 + k] = b[i * 4 + k]));
          n++;
        }
        for (let c of RB)
          for (; c; c = c.nx) {
            P0.set(a.subarray(c.s * 4, c.e * 4), n * 4);
            Q0.set(b.subarray(c.s * 4, c.e * 4), n * 4);
            n += c.e - c.s;
          }
        {
          // от солнца вглубь и только полоса, которая попадает в ближнюю карту: закрытое другими деревьями не считается
          const s = U.sun.value,
            h = Math.hypot(s.x, s.z) || 1,
            N2 = [];
          for (const c of T1)
            for (let i = c.s; i < c.e; i++) {
              const x = a[i * 4] - lx,
                z = a[i * 4 + 2] - lz,
                u = (x * s.x + z * s.z) / h;
              if (Math.abs(x * s.z - z * s.x) / h < 82 && u > -85) N2.push([i, u]);
            }
          N2.sort((p, q) => q[1] - p[1]);
          for (const [i] of N2) {
            for (let k = 0; k < 4; k++) ((P[m * 4 + k] = a[i * 4 + k]), (Q1[m * 4 + k] = b[i * 4 + k]));
            m++;
          }
          sift.m = m;
        }
        for (const L of [T1, T2]) {
          for (const c of L) {
            if (m + c.e - c.s > 14000) break;
            P.set(a.subarray(c.s * 4, c.e * 4), m * 4);
            Q1.set(b.subarray(c.s * 4, c.e * 4), m * 4);
            m += c.e - c.s;
          }
        }
        send(g, n);
        send(gs, m);
        sift.n = m;
      };
      sift.all = all;
    }
    const vp = 'attribute vec4 iA,iB;uniform vec3 uCam;uniform float uNear;varying vec3 vRt,vFw,vCn;varying float vT,vFd;varying vec2 vI;';
    const pos = dir => `vec3 to=${dir};to.y=0.;to=normalize(to);vec3 rt=normalize(cross(vec3(0.,1.,0.),to));vRt=rt;vFw=to;vT=iB.z;
     float az=atan(to.x,to.z)-iB.y;float col=mod(floor(az/1.5707963+.5),4.);vI=vec2((col+uv.x)/4.,1.-(iB.x+1.-uv.y)/8.);
     {vec2 q=vec2(position.x*1.15,(position.y-1.15)/.88);vCn=rt*q.x+vec3(0.,1.,0.)*q.y+to*.45;}
     vec3 transformed=iA.xyz+(rt*position.x+vec3(0.,1.,0.)*position.y)*iA.w;`;
    const m = fx(new T.MeshStandardMaterial({ roughness: 0.95, alphaTest: 0.42, side: 2 }), {
      key: (sift ? 'impS' : 'imp') + lk,
      u: { uCam: U.cam, uNear: U.nearR, tI: { value: A.impA }, tIN: { value: A.impN }, ...nU },
      vp: nV + vp,
      v: [
        [
          '#include <begin_vertex>',
          pos('cameraPosition-iA.xyz') + '{float d_=distance(uCam.xz,iA.xz);vFd=iB.x<5.5?clamp((d_-uNear)*.2+1.,0.,1.):1.;if(vFd<=0.)transformed=vec3(0.,-999.,0.);}',
        ],
        ['#include <shadowmap_vertex>', CROWN_V('iA.w*.95')],
        ...nW('transformed'),
      ],
      fp: nP + 'uniform sampler2D tI,tIN;varying vec3 vRt,vFw,vCn;varying float vT,vFd;varying vec2 vI;',
      f: [
        [
          '#include <map_fragment>',
          `if(vFd<1.&&${IGN}>=vFd)discard;` +
            '{vec4 c=texture2D(tI,vI);float mip=max(0.,.5*log2(max(dot(dFdx(vI*vec2(2048.,4096.)),dFdx(vI*vec2(2048.,4096.))),dot(dFdy(vI*vec2(2048.,4096.)),dFdy(vI*vec2(2048.,4096.))))));c.a*=1.+mip*.28;diffuseColor=vec4(pow(c.rgb,vec3(1.))*mix(vec3(.80,.66,.95),vec3(1.25,.80,.75),vT*vT)*(.34+.66*smoothstep(-.7,.75,texture2D(tIN,vI).y*2.-1.)),c.a);}',
        ],
        [
          '#include <normal_fragment_maps>',
          '{vec3 n=texture2D(tIN,vI).xyz*2.-1.;normal=normalize((viewMatrix*vec4(mix(vRt*n.x+vec3(0.,1.,0.)*n.y+vFw*n.z,normalize(vCn+vFw*.35),.45),0.)).xyz);}',
        ],
        [
          '#include <lights_fragment_end>',
          '#include <lights_fragment_end>\n' + lit + nF,
        ],
        ...(sift ? [thriftShadow(0)] : []),
      ],
    });
    m.alphaToCoverage = !Q.lo;
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    add(o, 0, 1);
    if (sift && near) {
      // густой лес лежит слоями: сперва дешёвым шейдером размечаем глубину, и тяжёлый цвет считается один раз на точку
      const z = new T.Mesh(
        g,
        depthOnly('zimp', {
          u: { uCam: U.cam, uNear: U.nearR, tI: { value: A.impA } },
          vp: 'attribute vec4 iA,iB;uniform vec3 uCam;uniform float uNear;varying vec3 vRt,vFw,vCn;varying float vT,vFd;varying vec2 vI;',
          v: [['#include <begin_vertex>', pos('cameraPosition-iA.xyz') + '{float d_=distance(uCam.xz,iA.xz);vFd=iB.x<5.5?clamp((d_-uNear)*.2+1.,0.,1.):1.;if(vFd<=0.)transformed=vec3(0.,-999.,0.);}']],
          fp: 'uniform sampler2D tI;varying vec2 vI;varying float vFd;',
          f: [['#include <map_fragment>', `if(vFd<1.&&${IGN}>=vFd)discard;` + '{vec4 c=texture2D(tI,vI);float mip=max(0.,.5*log2(max(dot(dFdx(vI*vec2(2048.,4096.)),dFdx(vI*vec2(2048.,4096.))),dot(dFdy(vI*vec2(2048.,4096.)),dFdy(vI*vec2(2048.,4096.))))));diffuseColor.a=c.a*(1.+mip*.28);}']],
        }, 0.42),
      );
      z.frustumCulled = false;
      add(z, 0, 0);
      z.layers.set(2);
    }
    // теневые щиты, повёрнутые к солнцу
    const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: 2 });
    dm.onBeforeCompile = s => {
      s.uniforms.tI = { value: A.impA };
      s.uniforms.uSun = U.sun;
      s.vertexShader =
        'attribute vec4 iA,iB;uniform vec3 uSun;varying vec3 vRt,vFw,vCn;varying float vT;varying vec2 vI;\n' +
        s.vertexShader.replace('#include <begin_vertex>', pos('uSun'));
      s.fragmentShader =
        'uniform sampler2D tI;varying vec2 vI;\n' +
        s.fragmentShader.replace('#include <map_fragment>', 'if(texture2D(tI,vI).a<.4)discard;');
    };
    const sh = new T.Mesh(
      gs,
      new T.ShaderMaterial({
        side: 2, // иначе в карту теней идёт только изнанка, а щит повёрнут к солнцу лицом: деревья остаются без теней
        vertexShader: 'void main(){gl_Position=vec4(2.,2.,2.,1.);}',
        fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
      }),
    );
    sh.customDepthMaterial = dm;
    sh.frustumCulled = false;
    add(sh, 1, 0);
    if (sift) {
      // дальняя карта теней накрывает больше километра и считается редко: ей весь лес, а ближним только деревья рядом
      const o = new T.Mesh(sift.all, sh.material),
        wide = c => c.right - c.left > 1000;
      o.customDepthMaterial = dm;
      o.frustumCulled = false;
      add(o, 1, 0);
      o.onBeforeShadow = (r, q, c, sc) => (sift.all.instanceCount = wide(sc) ? trees.length : 0);
      sh.onBeforeShadow = (r, q, c, sc) => (gs.instanceCount = wide(sc) ? 0 : sc.right - sc.left < 100 ? sift.m : sift.n); // ближней карте хватает деревьев до 170 м
    }
  }
  // ближние деревья настоящей геометрией
  const near3 = [],
    cap3 = ULTRA ? 110 : 40;
  if (near) {
    for (let k = 0; k < 6; k++) {
      const t = sp[k];
      const bm = fx(
        new T.MeshStandardMaterial({ map: A['bark_' + (t.bk == 'willow' ? 'oak' : t.bk)], color: new T.Color(...t.bt), roughness: 1 }),
        {
          key: 'bark2',
          fp: BUMP + 'float bH=0.,bK=0.;',
          f: [
            // кора: борозды из того же рисунка в двух размерах, вблизи с настоящим рельефом
            [
              '#include <map_fragment>',
              '#include <map_fragment>\n{float l=dot(sampledDiffuseColor.rgb,vec3(.333)),l2=dot(texture2D(map,vMapUv*vec2(3.,2.3)+.37).rgb,vec3(.333));vec3 wq=vFogW+cameraPosition,n1=texture2D(uNz,vec2((wq.x+wq.z*1.3)*2.1,wq.y*.23)).rgb,n2=texture2D(uNz,vec2((wq.x-wq.z*.8)*5.3,wq.y*.71)).rgb;float cr=smoothstep(.36,.60,n1.r*.6+n2.g*.4);bK=1.-smoothstep(7.,26.,length(vViewPosition));bH=l*.04+l2*.02+cr*.022;diffuseColor.rgb*=mix(1.,(.42+1.0*l+.9*l2)*mix(.45,1.15,cr),.9);}',
            ],
            ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(bK>0.)normal=bmp(normal,bH,bK,vViewPosition);'],
          ],
        },
      );
      const lm = fx(
        new T.MeshStandardMaterial({ map: A['leaf_' + t.lt], color: new T.Color(...t.tint), alphaTest: 0.45, side: 2, roughness: 0.75 }),
        {
          key: (sift ? 'leafS' : 'leaf') + lk,
          v: [
            [
              '#include <begin_vertex>',
              '#include <begin_vertex>\n' + SWAY + 'vCn=mat3(instanceMatrix)*((position-vec3(0.,uR*1.15,0.))/(uR*.88))/length(instanceMatrix[0].xyz);}',
            ],
            ['#include <shadowmap_vertex>', CROWN_V('uR*.95*length(instanceMatrix[0].xyz)')],
            ...nW('(instanceMatrix*vec4(transformed,1.)).xyz'),
            // в красном канале цвета у стоящих лежит метка +8; у упавшего дерева её нет, оно не тает
            ['#include <color_vertex>', '#include <color_vertex>\nvFd=0.;\n#ifdef USE_INSTANCING_COLOR\nif(instanceColor.r>4.){vColor.r=instanceColor.r-8.;vFd=clamp((distance(uCam.xz,instanceMatrix[3].xz)-uNear)*.2+1.,0.,1.);}\n#endif'],
          ],
          vp: nV + 'uniform float uTime,uR,uNear;uniform vec3 uCam;uniform vec4 uGust;varying vec3 vCn;varying float vFd;',
          fp: nP + 'varying vec3 vCn;varying float vFd;',
          u: { uTime: U.time, uGust: U.gust, uR: { value: t.R }, uCam: U.cam, uNear: U.nearR, ...nU },
          f: [
            ['#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(normal*faceDirection*.55+(viewMatrix*vec4(normalize(vCn+vec3(0.,.15,0.)),0.)).xyz*.65);'],
            // ветка у самой камеры тает и не закрывает машину
            [
              '#include <map_fragment>',
              `#include <map_fragment>\nif(vFd>0.&&${IGN}<vFd)discard;` +
                '{float nd=length(vViewPosition);if(nd<3.6&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>smoothstep(1.6,3.6,nd))discard;}',
            ],
            [
              '#include <lights_fragment_end>',
              '#include <lights_fragment_end>\n' + lit + nF,
            ],
            ...(sift ? [thriftShadow(1)] : []),
          ],
        },
      );
      lm.alphaToCoverage = true;
      const cap = cap3,
        B = new T.InstancedMesh(t.B, bm, cap),
        L = new T.InstancedMesh(t.L, lm, cap);
      if (sift) {
        L.pre = new T.InstancedMesh(
          t.L,
          depthOnly('zleaf', {
            u: { uTime: U.time, uGust: U.gust, uCam: U.cam, uNear: U.nearR },
            vp: 'uniform float uTime,uNear;uniform vec3 uCam;uniform vec4 uGust;varying float vNd,vFd;',
            v: [
              ['#include <begin_vertex>', '#include <begin_vertex>\nvFd=clamp((distance(uCam.xz,instanceMatrix[3].xz)-uNear)*.2+1.,0.,1.);' + SWAY + '}'],
              ['#include <project_vertex>', '#include <project_vertex>\nvNd=length(mvPosition.xyz);'],
            ],
            fp: 'varying float vNd,vFd;',
            f: [['#include <map_fragment>', `#include <map_fragment>\nif(vFd>0.&&${IGN}<vFd)discard;` + 'if(vNd<3.6&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>smoothstep(1.6,3.6,vNd))discard;']],
          }, 0.45, A['leaf_' + t.lt]),
          cap,
        );
        L.pre.instanceMatrix = L.instanceMatrix;
      }
      for (const o of L.pre ? [B, L, L.pre] : [B, L]) {
        o.frustumCulled = false;
        o.receiveShadow = true;
        o.count = 0;
        o.layers.set(2);
        S.add(o);
      }
      near3.push([B, L]);
    }
  }
  const grid = new Map();
  trees.forEach(t => {
    if (t.k > 5) return;
    const c = ((t.x / 40) | 0) + ',' + ((t.z / 40) | 0);
    (grid.get(c) || grid.set(c, []).get(c)).push(t);
  });
  const CL = new T.Color();
  let tick = 0;
  const upd = (cam, dirx, dirz) => {
    sift?.(cam, dirx, dirz);
    if (!near || tick++ % 4) return;
    const n = [0, 0, 0, 0, 0, 0];
    const cx = (cam.x / 40) | 0,
      cz = (cam.z / 40) | 0;
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) {
        const L = grid.get(cx + a + ',' + (cz + b));
        if (L)
          for (const t of L) {
            const dx = t.x - cam.x,
              dz = t.z - cam.z;
            if (dx * dx + dz * dz > (near + 3) ** 2 || dx * dirx + dz * dirz < -11 || n[t.k] >= cap3) continue;
            M4.compose(V(t.x, t.y, t.z), q0.setFromAxisAngle(Y, t.r), V(t.s, t.s, t.s));
            near3[t.k][0].setMatrixAt(n[t.k], M4);
            near3[t.k][1].setColorAt(
              n[t.k],
              CL.setRGB(
                8 + lerp(0.8, 1.25, t.t * t.t) * 0.86,
                lerp(0.66, 0.8, t.t * t.t) * 0.86,
                lerp(0.95, 0.75, t.t * t.t) * 0.86,
                T.LinearSRGBColorSpace,
              ),
            );
            near3[t.k][1].setMatrixAt(n[t.k]++, M4);
          }
      }
    near3.forEach(([B, L], k) => {
      B.count = L.count = n[k];
      B.visible = L.visible = n[k] > 0;
      if (L.pre) ((L.pre.count = n[k]), (L.pre.visible = n[k] > 0));
      if (L.instanceColor) L.instanceColor.needsUpdate = true;
      B.instanceMatrix.needsUpdate = L.instanceMatrix.needsUpdate = true;
    });
  };
  // сбитое дерево уходит из строя (t.s = 0), дальше его роняет своей копией phys.js
  upd.hide = (t, off) => {
    if (off ? !t.s : t.s) return;
    if (off) t.s0 = t.s;
    t.s = off ? 0 : t.s0;
    iaA.setW(t.ix, t.s * sp[t.k].R);
    iaA.addUpdateRange(t.ix * 4, 4);
    iaA.needsUpdate = true;
    if (sift) sift.on = 0;
    tick = 0; // ближние деревья пересчитать сразу, а не через четыре кадра
  };
  // чем нарисовано дерево: ствол и листва. Без t весь набор, чтобы показать видеокарте на загрузке
  for (const q of near3) for (const o of q) o.sh = 1; // у упавшего тень настоящая, а у стоящих её рисуют щиты
  for (const q of near3) q[1].tint = 1;
  upd.refs = t => {
    if (!near) return null;
    if (!t) return near3.flatMap(q => q.map(o => [o, -1]));
    const [B, L] = near3[t.k] || [],
      e = t.t * t.t;
    return B && [[B, -1], [L, -1, new T.Color().setRGB(lerp(0.8, 1.25, e) * 0.86, lerp(0.66, 0.8, e) * 0.86, lerp(0.95, 0.75, e) * 0.86, T.LinearSRGBColorSpace)]];
  };
  return upd;
}
