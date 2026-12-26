// Обычные машины города: рисование в три ступени подробности, стёкла и салон вблизи, вмятины, оторванные детали.
// Модели собирает tools/blender/civ.py (assets/civ.json). Сетка в файле сжата: место int16 (доля от 7 м, четвёртое число затенение),
// нормаль int8 (четвёртое число номер материала), байты: часть кузова и место на картинке номера.
import * as T from 'three';
import { U, fx, LOW, RICH } from './gfx.js';
const V = (x, y, z) => new T.Vector3(x, y, z),
  S7 = V(7, 7, 7),
  _m = new T.Matrix4(),
  _p = V(),
  _q = new T.Quaternion(),
  _c = new T.Color(),
  E = [0, 0, 0, 0];
// части: что отлетает и что видно только под ними
export const PT = { hood: 1, fb: 2, rb: 3, trunk: 4, ml: 5, mr: 6, gf: 9, gr: 10, gl: 11, gR: 12, fl: 13, fr: 14, bl: 15, br: 16, drv: 21, sign: 22 };
const CRF = 8, // трещины лобового
  CRR = 17, // трещины заднего
  bit = n => 2 ** n;
export const EMPTY = bit(PT.drv); // стоит без водителя
export const has = (v, n) => Math.floor(v / 2 ** n) % 2 === 1;
const Z12 = new Float32Array(12);

// цвет и блеск материалов по номерам: r, g, b, матовость / металл, лак
const MAT = [
  [1, 1, 1, 0.34, 0.25, 1], // 0 краска
  [0.012, 0.016, 0.019, 0.03, 0, 1], // 1 стекло
  [0.02, 0.02, 0.021, 0.62, 0.05, 0], // 2 чёрный пластик
  [0.6, 0.61, 0.62, 0.12, 1, 0], // 3 хром
  [0.55, 0.55, 0.52, 0.1, 0, 1], // 4 лампа фары
  [0.24, 0.006, 0.006, 0.12, 0, 1], // 5 задний фонарь
  [0.62, 0.61, 0.58, 0.4, 0, 0], // 6 номер
  [0.017, 0.017, 0.018, 0.82, 0, 0], // 7 шина
  [0.42, 0.43, 0.45, 0.26, 1, 0.4], // 8 диск
  [0.007, 0.007, 0.008, 0.05, 0, 1], // 9 чёрный глянец
  [0.03, 0.03, 0.032, 0.8, 0, 0], // 10 салон
  [0.3, 0.27, 0.23, 0.85, 0, 0], // 11 светлая обивка
  [0.3, 0.3, 0.31, 0.36, 1, 0], // 12 тормозной диск, радиатор
  [0.7, 0.2, 0.01, 0.12, 0, 1], // 13 поворотник
  [0.72, 0.73, 0.75, 0.1, 1, 0], // 14 отражатель фары
  [0.008, 0.008, 0.009, 0.95, 0, 0], // 15 днище
  [0.75, 0.76, 0.78, 0.12, 0, 1], // 16 дневные огни
  [0.8, 0.45, 0.03, 0.35, 0, 0], // 17 шашка такси
  [0.72, 0.7, 0.62, 0.36, 0, 1], // 18 второй цвет
  [0.26, 0.265, 0.27, 0.42, 0.75, 0], // 19 мотор и балки
  [0.5, 0.55, 0.58, 0.02, 0, 1], // 20 стекло фары
  [0.3, 0.004, 0.005, 0.03, 0, 1], // 21 красное стекло
  [0.6, 0.65, 0.7, 0.02, 1, 0], // 22 зеркало
  [0.7, 0.7, 0.7, 0.15, 0, 1], // 23 белый фонарь
  [0.4, 0.02, 0.015, 0.4, 0.1, 0], // 24 суппорт
  [0.075, 0.05, 0.035, 0.62, 0, 0], // 25 кожа сидений
  [0.42, 0.25, 0.17, 0.6, 0, 0], // 26 кожа человека
  [0.05, 0.07, 0.13, 0.9, 0, 0], // 27 рубашка
  [0.016, 0.016, 0.017, 0.5, 0.3, 0], // 28 сетка решётки
];
const f = v => (Number.isInteger(v) ? v + '.' : '' + v),
  TAB = `const vec4 mA[${MAT.length}]=vec4[${MAT.length}](${MAT.map(m => `vec4(${m.slice(0, 4).map(f)})`)});const vec2 mB[${MAT.length}]=vec2[${MAT.length}](${MAT.map(m => `vec2(${m.slice(4).map(f)})`)});`;

// номера: выдуманные, латиницей; последняя клетка для шашки такси
function plates() {
  const c = document.createElement('canvas'),
    x = c.getContext('2d'),
    L = 'ABCEHKMPTX';
  c.width = 1024;
  c.height = 512;
  let s = 7919;
  const r = n => ((s = (s * 48271) % 2147483647), s % n);
  for (let i = 0; i < 32; i++) {
    const X = (i % 4) * 256,
      Y = (i >> 2) * 64;
    if (i == 31) {
      x.fillStyle = '#ffc21a';
      x.fillRect(X, Y, 256, 64);
      x.fillStyle = '#111';
      x.font = '900 60px "Arial Black",Arial,sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('TAXI', X + 128, Y + 35, 220);
      continue;
    }
    x.fillStyle = i % 9 == 4 ? '#e9c64a' : '#eceae2';
    x.fillRect(X, Y, 256, 64);
    x.strokeStyle = '#16181b';
    x.lineWidth = 3;
    x.strokeRect(X + 4, Y + 4, 248, 56);
    x.fillStyle = '#173a7a';
    x.fillRect(X + 7, Y + 7, 26, 50);
    x.fillStyle = '#fff';
    x.font = '700 15px Arial,sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('FR', X + 20, Y + 45);
    x.beginPath();
    x.arc(X + 20, Y + 22, 7, 0, 7);
    x.lineWidth = 2;
    x.strokeStyle = '#fff';
    x.stroke();
    x.fillStyle = '#111316';
    x.font = '700 47px "Sofia Sans Extra Condensed","Arial Narrow",Arial,sans-serif';
    x.fillText(`${L[r(10)]}${L[r(10)]} ${1000 + r(8999)} ${L[r(10)]}${L[r(10)]}`, X + 142, Y + 35, 206);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  t.flipY = false;
  return t;
}

export class Civ {
  constructor(scene, meta, buf) {
    this.scene = scene;
    this.D = meta.m;
    this.t = { value: 0 };
    this.pieces = [];
    this.pm = new Map();
    const u = { uNight: U.night, uPl: { value: plates() }, uCt: this.t },
      vp = `${TAB}attribute vec4 aP,aN,aC,iS,iD0,iD1,iD2;attribute vec2 aW;varying vec4 vC,vK;varying vec4 vX;varying vec3 vO;varying vec4 vF;
float ch3(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5);}
float cn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(ch3(i),ch3(i+vec3(1,0,0)),f.x),mix(ch3(i+vec3(0,1,0)),ch3(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch3(i+vec3(0,0,1)),ch3(i+vec3(1,0,1)),f.x),mix(ch3(i+vec3(0,1,1)),ch3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void dentc(vec4 d,inout vec3 p,inout float k){if(d.w<=0.)return;float r=.42+d.w*2.3,f=1.-smoothstep(0.,r,distance(p*vec3(1.,.8,1.),d.xyz*vec3(1.,.8,1.)));if(f<=0.)return;vec2 q=abs(d.xz)/vec2(.95,2.4);vec3 n=d.y>1.3?vec3(0.,-1.,0.):q.y>q.x?vec3(0.,-.12,-sign(d.z)):vec3(-sign(d.x),-.05,0.);float w=cn3(p*7.),w2=cn3(p*17.+3.);p+=n*d.w*f*(.7+.6*w)+(vec3(w2,w,w2*w)-.4)*d.w*.45*f;k=max(k,f*min(1.,d.w*9.));}
#define BT(n) (((bt>>(n))&1)==1)
`,
      v = [
        ['#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat cw=cos(iS.x),sw=sin(iS.x);if(aW.y>0.)objectNormal.yz=vec2(objectNormal.y*cw-objectNormal.z*sw,objectNormal.y*sw+objectNormal.z*cw);'],
        [
          '#include <begin_vertex>',
          `vec3 cp=aP.xyz*7.;int pt=int(aC.x*255.+.5),bt=int(iS.z+.5),mi=int(aN.w*127.+.5);
vC=mA[mi];vK=vec4(mB[mi],float(mi),0.);vX=vec4(aC.yz,iS.y,mod(iS.w,32.));vO=cp;vF=vec4(0.,aP.w,0.,0.);
if(aW.y>0.){vec2 q=cp.yz-vec2(aW.y,aW.x);cp.yz=vec2(q.x*cw-q.y*sw,q.x*sw+q.y*cw)+vec2(aW.y,aW.x);}
else if(pt<17||pt>20){dentc(iD0,cp,vF.x);dentc(iD1,cp,vF.x);dentc(iD2,cp,vF.x);}
bool hd=(pt>0&&pt<7||pt>8&&pt<13)&&BT(pt)||pt==18&&!BT(1)||pt==19&&!BT(2)||pt==20&&!BT(3)||pt==21&&BT(21)||pt==22&&!BT(22);
if(pt>12&&pt<17&&BT(pt)){vF.z=1.;if(mi==20||mi==21&&cn3(cp*31.)>.42)hd=true;}
if(pt==9&&BT(8)||pt==10&&BT(17))vF.w=1.;
if(BT(22)&&pt==22)vX.w=31.;vK.w=BT(22)?1.:0.;if(BT(0))vF.z-=2.;
vec3 transformed=hd?vec3(0.):cp/7.;`,
        ],
      ],
      fp = `varying vec4 vC,vK;varying vec4 vX;varying vec3 vO;varying vec4 vF;uniform float uNight,uCt;uniform sampler2D uPl;float cR=.34,cM=.35,cC=1.;vec3 cE=vec3(0.);
float cg2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float crk(vec2 p){vec2 g=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y),q=o+vec2(cg2(g+o),cg2(g+o+7.3))-f;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return 1.-smoothstep(0.,.07,sqrt(b)-sqrt(a));}
`,
      col = `#include <color_fragment>
{int k=int(vK.z+.5);cR=vC.a;cM=vK.x;cC=vK.y;bool dead=vF.z>.5||vF.z<-.5&&vF.z>-1.5;float hz=vF.z<-.5?1.:0.;
if(k==0){if(vK.w>.5&&abs(vO.x)>.6&&vO.y>.60&&vO.y<.74){vec2 c=floor(vec2(vO.z*14.,(vO.y-.60)*14.3));diffuseColor.rgb=mod(c.x+c.y,2.)<1.?vec3(.012):vec3(.8);}
if(vF.x>.03){float s=cg2(floor(vO.zy*90.))*.5+cg2(floor(vO.xy*37.))*.5;float w=smoothstep(.55,.95,vF.x*.75+s*.45);diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.35*vF.x),vec3(.20,.195,.19),w);cR=mix(cR,.62,vF.x);cC*=1.-.8*vF.x;}}
else diffuseColor.rgb=vC.rgb;
if(k==6){vec2 q=vec2(mod(vX.w+.01,4.),floor((vX.w+.01)/4.));diffuseColor.rgb=texture2D(uPl,(vec2(floor(q.x),q.y)+vec2(vX.x,1.-vX.y)*vec2(.99,.98)+.005)/vec2(4.,8.)).rgb;if(vX.w>30.5)cE=diffuseColor.rgb*mix(.35,1.6,uNight);}
else if(k==7){float a=abs(vX.y-.5);if(a<.33){float z=step(.5,fract(vX.x*64.+vX.y*5.*sign(vX.y-.5)));diffuseColor.rgb*=.55+.6*z;}}
else if(k==4){vec2 c=fract(vO.xy*18.)-.5;cE=dead?vec3(0.):vec3(1.,.93,.80)*(.35+.65*smoothstep(.5,.1,length(c)))*mix(1.2,8.,uNight);if(dead)diffuseColor.rgb*=.12;}
else if(k==16){cE=dead?vec3(0.):vec3(1.,.97,.92)*mix(1.6,3.,uNight);if(dead)diffuseColor.rgb*=.15;}
else if(k==5||k==21){float g=.72+.28*step(.35,fract(vO.y*34.));cE=dead?vec3(0.):vec3(1.,.02,.015)*(mix(.10,1.7,uNight)+vX.z*6.)*g*(k==21?.5:1.);if(dead)diffuseColor.rgb*=.3;}
else if(k==14){float g=.7+.3*step(.5,fract(vO.y*46.));diffuseColor.rgb*=g;if(!dead)cE=vec3(1.,.95,.85)*uNight*(vO.z>0.?1.5:0.)*g;if(dead)diffuseColor.rgb*=.25;}
else if(k==13)cE=vec3(1.,.32,.01)*hz*step(.5,fract(uCt*1.5))*5.;
else if(k==17)cE=vec3(1.,.55,.05)*mix(.25,1.5,uNight);
else if(k==12)diffuseColor.rgb*=.8+.2*sin(length(vO.yz-vec2(.33,vO.z>0.?1.4:-1.4))*420.);
}`,
      phys = [
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=cR;'],
        ['#include <metalnessmap_fragment>', 'float metalnessFactor=cM;'],
        ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(vF.x>.04){vec3 g_=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));if(dot(g_,normal)<0.)g_=-g_;normal=normalize(mix(normal,g_,min(.75,vF.x*1.1)));}'],
        ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=cC;\n#endif'],
        ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=cE;'],
        [
          '#include <aomap_fragment>',
          '#include <aomap_fragment>\n{float a_=vF.y*vF.y*.55+vF.y*.45,s_=clamp(vF.y*1.35-.1,0.,1.);reflectedLight.indirectDiffuse*=a_;reflectedLight.indirectSpecular*=s_;reflectedLight.directDiffuse*=.35+.65*a_;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=s_;\n#endif\n}',
        ],
      ];
    const mat = (this.mat = fx(new T.MeshPhysicalMaterial({ roughness: 0.34, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04, side: T.DoubleSide }), { key: 'civ', u, vp, v, fp, f: [['#include <color_fragment>', col], ...phys] }));
    // стёкла: отражение в полную силу, а пропускание по цвету стекла
    const cl = (this.cl = fx(
      new T.MeshPhysicalMaterial({ roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }),
      {
        key: 'civg',
        u,
        vp,
        v,
        fp,
        f: [
          [
            '#include <color_fragment>',
            col +
              '\n{int k=int(vK.z+.5);float a=k==1?.50:k==20?.12:.62;vec3 c=diffuseColor.rgb;if(k==1&&vF.w>.5){vec2 p=abs(vO.x)>.99?vO.zy:vO.xy;float w=max(crk(p*11.),crk(p*27.)*.7);c=mix(c,vec3(.55,.6,.62),w*.8);a=mix(a,.85,w);cR=mix(cR,.6,w);}if(k==20)cE=vec3(0.);diffuseColor=vec4(c*a,a);}',
          ],
          ...phys,
        ],
      },
    ));
    const inst = cap => ['iS', 'iD0', 'iD1', 'iD2'].map(k => [k, new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage)]);
    this.mk = (at, ix, from, n, m, cap, sh, A = inst(cap)) => {
      const G = new T.BufferGeometry();
      for (const k in at) G.setAttribute(k, at[k]);
      for (const [k, a] of A) G.setAttribute(k, a);
      G.setIndex(ix);
      G.setDrawRange(from, n);
      G.boundingSphere = new T.Sphere(V(0, 0, 0), 1);
      const o = new T.InstancedMesh(G, m, cap);
      o.setColorAt(0, _c.set(0));
      o.instanceMatrix.setUsage(T.DynamicDrawUsage);
      o.frustumCulled = false;
      o.castShadow = sh;
      o.receiveShadow = true;
      o.layers.set(1);
      o.count = 0;
      o.visible = false;
      o.cap = cap;
      o.A = A.map(a => a[1]);
      scene.add(o);
      return o;
    };
    this.K = {};
    for (const k in this.D) {
      const d = this.D[k],
        big = k == 'B';
      this.K[k] = d.l.map((g, l) => {
        if (!l && LOW) return null; // в лёгком режиме самой подробной ступени нет
        const P = new T.BufferAttribute(new Int16Array(buf, ...g.p), 4, true),
          N = new T.BufferAttribute(new Int8Array(buf, ...g.n), 4, true),
          c = new Uint8Array(buf, ...g.c),
          w = new Float32Array(P.count * 2);
        for (let i = 0; i < P.count; i++) {
          const a = c[i * 4];
          if (a == 7 || a == 8) ((w[i * 2] = a == 7 ? d.zf : d.zr), (w[i * 2 + 1] = a == 7 ? d.Rf : d.Rr));
        }
        const at = { position: P, aP: P, normal: N, aN: N, aC: new T.BufferAttribute(c, 4, true), aW: new T.BufferAttribute(w, 2) },
          ix = new T.BufferAttribute(new Uint16Array(buf, ...g.i), 1),
          cap = l == 0 ? (big ? 2 : 6) : l == 1 ? (big ? 4 : 18) : big ? 6 : 40,
          o = this.mk(at, ix, 0, l ? ix.count : g.o, mat, cap, l < 2);
        o.at = at;
        o.ix = ix;
        // стёкла той же машины: те же места и вмятины, свой материал
        if (!l) {
          o.gl = this.mk(at, ix, g.o, ix.count - g.o, cl, cap, false, [
            ['iS', o.A[0]],
            ['iD0', o.A[1]],
            ['iD1', o.A[2]],
            ['iD2', o.A[3]],
          ]);
          o.gl.instanceMatrix = o.instanceMatrix;
          o.gl.instanceColor = o.instanceColor;
          o.gl.renderOrder = 6;
        }
        return o;
      });
    }
    this.R1 = RICH ? 34 : 24;
    this.R2 = LOW ? 60 : 105;
  }
  // всё, что должно быть готово до гонки
  all() {
    return Object.values(this.K).flatMap(L => L.filter(Boolean).flatMap(o => (o.gl ? [o, o.gl] : [o])));
  }
  begin(dt) {
    this.t.value += dt;
    for (const k in this.K) for (const o of this.K[k]) if (o) o.count = 0;
  }
  set(o, i, m, c, ph, bk, b, pl, D) {
    const A = o.A[0].array,
      j = i * 4;
    A[j] = ph;
    A[j + 1] = bk;
    A[j + 2] = b;
    A[j + 3] = pl;
    for (let k = 0; k < 3; k++) {
      const a = o.A[k + 1].array;
      for (let e = 0; e < 4; e++) a[j + e] = D[k * 4 + e];
    }
    o.setMatrixAt(i, _m.copy(m).scale(S7));
    o.setColorAt(i, _c.set(c));
  }
  // c: цвет, d: метры до камеры, bits: что оторвано и разбито, D: вмятины, pl: какой номер
  put(k, m, c, d, ph = 0, bk = 0, bits = 0, pl = 0, D = Z12) {
    const L = this.K[k];
    let l = d < this.R1 * (k == 'B' ? 1.4 : 1) ? 0 : d < this.R2 * (k == 'B' ? 1.5 : 1) ? 1 : 2;
    if (!L[0] && !l) l = 1;
    while (l < 2 && L[l].count >= L[l].cap) l++;
    const o = L[l];
    if (o.count >= o.cap) return;
    this.set(o, o.count++, m, c, ph, bk, bits, pl, D);
  }
  end() {
    const up = o => {
      const v = o.count > 0;
      o.visible = v;
      if (o.gl) ((o.gl.visible = v), (o.gl.count = o.count));
      if (!v) return;
      o.instanceMatrix.needsUpdate = true;
      o.instanceColor.needsUpdate = true;
      for (const a of o.A) a.needsUpdate = true;
    };
    for (const k in this.K) for (const o of this.K[k]) if (o) up(o);
    // оторванные детали
    for (const o of this.pm.values()) o.count = 0;
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const e = this.pieces[i];
      if (e.b && e.B.L.indexOf(e.b) < 0) {
        this.pieces.splice(i, 1);
        continue;
      }
      const o = this.part(e.k, e.p);
      if (o && o.count < o.cap) this.set(o, o.count++, e.M, e.c, 0, 0, 0, e.pl, e.D);
    }
    for (const o of this.pm.values()) up(o);
  }
  // сетка одной детали: те же данные, что у машины, только свой кусок списка граней
  part(k, p) {
    const id = k + p;
    let o = this.pm.get(id);
    if (o !== undefined) return o;
    const l = LOW ? 1 : 0,
      s = this.K[k][l],
      g = this.D[k].l[l].s?.[p];
    o = g && g[1] ? this.mk(s.at, s.ix, g[0], g[1], this.mat, 5, true) : null;
    if (o) this.pm.set(id, o);
    return o;
  }
  // оторвать деталь: дальше она летит, катится и лежит своим телом. B: тела phys.js, m: место машины
  tear(B, c, p, m, v, w) {
    const b = this.D[c.k].l[0].b?.[p];
    if (!b || !this.part(c.k, p)) return null;
    const [lo, hi] = b,
      x = (lo[0] + hi[0]) / 2,
      y = (lo[1] + hi[1]) / 2,
      z = (lo[2] + hi[2]) / 2,
      M = new T.Matrix4().copy(m).multiply(new T.Matrix4().makeTranslation(x, y, z)),
      e = { k: c.k, p, c: c.col, D: Float32Array.from(c.dm.D), pl: c.pl || 0, B, M: new T.Matrix4().copy(m) },
      back = new T.Matrix4().makeTranslation(-x, -y, -z),
      thin = p == 1 || p == 4,
      hy = Math.max(0.05, (hi[1] - lo[1]) / 2);
    e.b = B.add({ M, a: (hi[0] - lo[0]) / 2, b: Math.max(0.05, (hi[2] - lo[2]) / 2) * (thin ? 1 : 0.7), h: hy * 2, y0: -hy, com: 0.5, m: thin ? 0.03 : 0.025, re: 0.22, l: 9, mt: 'metal', put: q => e.M.multiplyMatrices(q, back) });
    e.b.v.set(v[0], v[1], v[2]);
    e.b.w.set(w[0], w[1], w[2]);
    this.pieces.push(e);
    if (this.pieces.length > 26) this.pieces.shift().b.put = () => {};
    return e;
  }
  clear() {
    this.pieces.length = 0;
    for (const o of this.pm.values()) ((o.count = 0), (o.visible = false));
  }
}

// ---------- что ломается от удара. c: машина, x y z: место удара в мире, v: скорость удара
// возвращает список: что отлетело ('p', номер), что разбилось ('g' стекло, 'l' фара)
const FRONT = [PT.fl, PT.fr],
  BACK = [PT.bl, PT.br];
export function wound(c, m, x, y, z, v, out = []) {
  const d = (c.dm ||= { b: 0, D: new Float32Array(12), n: 0 });
  _m.copy(m).invert();
  _p.set(x, y, z).applyMatrix4(_m);
  const lx = Math.max(-c.hw, Math.min(c.hw, _p.x)),
    ly = Math.max(0.2, Math.min(c.h, _p.y)),
    lz = Math.max(-c.hl, Math.min(c.hl, _p.z)),
    on = p => {
      if (has(d.b, p)) return false;
      d.b += bit(p);
      return true;
    },
    off = p => on(p) && out.push(['p', p]),
    gls = p => on(p) && out.push(['g', p]),
    lmp = p => on(p) && out.push(['l', p]),
    f = lz / c.hl,
    s = Math.abs(lx) / c.hw,
    top = ly > c.h * 0.86;
  // вмятина: рядом со старой делает её глубже
  const w = Math.min(0.34, v * 0.0135);
  if (w > 0.03) {
    let j = -1,
      a = 9;
    for (let i = 0; i < 3; i++) {
      const e = i * 4,
        q = d.D[e + 3] ? Math.hypot(d.D[e] - lx, d.D[e + 1] - ly, d.D[e + 2] - lz) : 8;
      if (q < a) ((a = q), (j = i));
    }
    if (a > 0.7 && a < 8) {
      j = [0, 1, 2].find(i => !d.D[i * 4 + 3]) ?? [0, 1, 2].reduce((p, i) => (d.D[i * 4 + 3] < d.D[p * 4 + 3] ? i : p), 0);
      if (d.D[j * 4 + 3] > w) j = -1;
    }
    if (j >= 0) {
      const e = j * 4,
        old = a < 0.7 ? d.D[e + 3] : 0;
      if (!old) ((d.D[e] = lx), (d.D[e + 1] = ly), (d.D[e + 2] = lz));
      d.D[e + 3] = Math.min(0.4, Math.max(w, old + w * 0.45));
    }
  }
  if (top) {
    if (v > 5) (on(CRF), v > 8 && gls(PT.gf), gls(lx > 0 ? PT.gl : PT.gR));
    if (v > 7) gls(PT.gr);
  } else if (f > 0.55) {
    if (v > 4) for (const [i, p] of FRONT.entries()) if (v > 13 || s < 0.25 || lx > 0 == !i) lmp(p);
    if (v > 9) off(PT.fb);
    if (v > 12) on(CRF);
    if (v > 15) off(PT.hood);
    if (v > 22) gls(PT.gf);
  } else if (f < -0.55) {
    if (v > 4) for (const [i, p] of BACK.entries()) if (v > 13 || s < 0.25 || lx > 0 == !i) lmp(p);
    if (v > 9) off(PT.rb);
    if (v > 10) on(CRR);
    if (v > 14) gls(PT.gr);
    if (v > 17) off(PT.trunk);
  } else {
    if (v > 5) off(lx > 0 ? PT.ml : PT.mr);
    if (v > 7) gls(lx > 0 ? PT.gl : PT.gR);
    if (v > 16) (on(CRF), gls(PT.gr));
  }
  if (v > 6 && !has(d.b, 0)) d.b += 1; // аварийка
  return out;
}
// кто сделал кузова: этого требует лицензия CC BY. Строку показывают настройки (ui2.js), подробно в docs/credits.md
export const BY = [['Savelliy 07', 'a50e6423aa49488bb1e6936979884748'], ['SINNIK', 'da7dc289aeee4c8590762a1218b1bc6d'], ['Fishboe', 'bf29aca039c447ab913608e3f6818875'], ['matisosanimation', '501c2fa5bd1a4ecd822365fa7daa8019'], ['own.guest', '14fe03d792914d51b6c6250b393c44fd']];
