// Город: улицы, дома с комнатами за стеклом, витрины, эстакада, тоннель, набережная
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, fx, LITE, LOW, RICH, RAINU, rainU, CSH, cshU } from './gfx.js';
import { groundU, wallU } from './tex.js';
import { PAVEG, ASPHR, ROADF, ROADN, BD2, WALKG, WALKF, WALKN, LANDG, LANDF, LANDN } from './pave.js';
import { HALF, frame, groundY, noise, rng, clamp, lerp, sstep, rampH, lump, locate } from './sim.js';
import { HW, SW, RH, SEA, SEAX } from './grid.js';
import { forest } from './world.js';
import { fan } from './man.js';
import { houses } from './houses.js';
import { around, domeAt } from './around.js';
import { quarters, landMask } from './quarter.js';
import { fences, vary, LUMP } from './fence.js';
import { planter, board, bitMat } from './bits.js';
import { RM } from './facade.js';
import { shopLight, SHOPG } from './shoplight.js';
import { SK } from './street_map.js';
import { SU, ASPH, PUDL, SEAG, BUMP, TRAIL, fenceMat, FCOL, hedgeMat, leafMat, tuftMat, tuftGeo } from './surf.js';
const CX = -550,
  CZ = -320;
const FONT = 'Sofia,"Arial Narrow",sans-serif';
// фонари стоят через 40 м по длине дороги, поэтому их свет считается формулой
const NEO =
  'vec3 neo(float k){float p=h1(k*3.71+1.3);return p<.34?vec3(.02,.56,.88):p<.60?vec3(1.,.40,.07):p<.82?vec3(1.,.07,.16):vec3(.16,.22,1.);}';
// uDl: номера сбитых фонарей, под ними темно
const LAMP = `uniform float uNight,uWet,uDl[6];float dl(float q){float r=1.;for(int i=0;i<6;i++)r*=step(.5,abs(q-uDl[i]));return r;}float lamp1(float s,float d,float st,float o){float k=floor((s-o)/st+.5),r=0.;for(int i=-1;i<=1;i++){float q=k+float(i),a=s-o-q*st,b=d-(mod(q,2.)<.5?1.:-1.)*7.4;float e=1.+(a*a+b*b)/44.;r+=dl(q)/(e*e);}return r;}
float lampG(vec2 r){return lamp1(r.x,r.y,40.,0.);}`,
  // то же, но рядом с машинами каждый фонарь отбрасывает их тень: проезжаешь под фонарём, и тень обегает машину
  LAMPS = LOW ? 'float lampS(vec2 r,vec3 w){return uNight<.05?0.:lampG(r);}' : `float lampS(vec2 r,vec3 w){if(uNight<.05)return 0.;cshP=w;bool nr=false;for(int i=0;i<uCn;i++){vec2 q=w.xz-uCs[i].xy;if(dot(q,q)<200.){nr=true;break;}}if(!nr)return lampG(r);
 float k=floor(r.x/40.+.5),o=0.;for(int i=-1;i<=1;i++){float q=k+float(i),a=r.x-q*40.,b=r.y-(mod(q,2.)<.5?1.:-1.)*7.4,e=1.+(a*a+b*b)/44.;e=dl(q)/(e*e);if(e>.02)e*=carSh(w,w+vec3(-uRdT.x*a-uRdT.y*b,5.8,-uRdT.y*a+uRdT.x*b),0);o+=e;}return o;}`;
const HASH =
  'float h1(float p){return fract(sin(p*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}';
// дышим между частями: иначе на слабом процессоре страница стоит несколько секунд подряд и экран загрузки замирает
const pause = () => new Promise(q => setTimeout(q, 0));
export async function buildCity(trk, A, Q) {
  const S = new T.Group(),
    R = rng(9173),
    RQ = rng(5511); // для того, чего нет на слабых картах: твёрдые предметы у всех игроков стоят одинаково
  const add = (m, c, r) => {
    if (c) m.castShadow = true;
    if (r) m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    S.add(m);
    return m;
  };
  const G = trk.gr,
    uL = { uNight: U.night, uWet: U.wet, uDl: { value: new Float32Array(6).fill(1e6) } },
    uRa = rainU({}),
    uCS = cshU({ uRdT: U.rdT });
  const F = [];
  for (let i = 0; i < trk.N; i++) F.push(frame(trk, i * trk.ds, {}));
  const M4 = new T.Matrix4(),
    q0 = new T.Quaternion(),
    Y = new T.Vector3(0, 1, 0),
    V = (x, y, z) => new T.Vector3(x, y, z),
    one = V(1, 1, 1);
  const at = (i, d, dy = 0, ry = 0, sc = one) => {
    const f = F[((Math.round(i) % trk.N) + trk.N) % trk.N];
    return new T.Matrix4()
      .compose(V(f.x + f.tz * d, groundY(f, d) + dy, f.z - f.tx * d), new T.Quaternion().setFromAxisAngle(Y, Math.atan2(f.tx, f.tz)), one)
      .multiply(new T.Matrix4().compose(V(0, 0, 0), new T.Quaternion().setFromAxisAngle(Y, ry), sc));
  };
  const box = (w, h, d, m4) => new T.BoxGeometry(w, h, d).applyMatrix4(m4),
    B = (w, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0) => {
      const g = new T.BoxGeometry(w, h, d);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      return g.translate(x, y, z);
    };
  const cy = (r0, r1, h, n, x = 0, y = 0, z = 0) => new T.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
  const C0 = new T.Color(),
    col = (g, c) => {
      if (g.index) g = g.toNonIndexed();
      for (const k of Object.keys(g.attributes)) if (!/^(position|normal)$/.test(k)) g.deleteAttribute(k);
      C0.set(c);
      const n = g.attributes.position.count,
        a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) C0.toArray(a, i * 3);
      g.setAttribute('color', new T.BufferAttribute(a, 3));
      return g;
    };
  // уличная мелочь одного цвета вблизи не должна выглядеть пластмассой: потёртости, потёки и пыль из общего шума по месту в мире
  const vm = (o = {}) =>
    fx(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.15, ...o }), {
      key: 'vmat',
      u: { tN: U.noiseT },
      vp: 'varying vec3 vWm;',
      v: [['#include <project_vertex>', '#include <project_vertex>\n{vec4 q_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq_=instanceMatrix*q_;\n#endif\nvWm=(modelMatrix*q_).xyz;}']],
      fp: 'uniform sampler2D tN;varying vec3 vWm;float vMr=0.;',
      f: [
        [
          '#include <color_fragment>',
          '#include <color_fragment>\n{float ds=length(vViewPosition);if(ds<70.){vec2 q=vec2(vWm.x+vWm.z*.83,vWm.y+vWm.x*.21);vec3 a=texture2D(tN,q*.42).rgb,b=texture2D(tN,vec2(q.x*1.9,vWm.y*.16)).rgb,c=texture2D(tN,q*2.6+vWm.z).rgb;float k=1.-smoothstep(40.,70.,ds);diffuseColor.rgb*=mix(1.,(.80+.24*a.g+.16*c.r)*(1.-.20*smoothstep(.55,.80,b.r)),k);vMr=((a.b-.5)*.34+(c.g-.5)*.22)*k;}}',
        ],
        ['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+vMr,.12,1.);'],
      ],
    });
  const VM = vm(),
    VMm = vm({ roughness: 0.42, metalness: 0.7 });
  const inst = (g, m, ms, cs = 1, rs = 1) => {
    const o = new T.InstancedMesh(g, m, Math.max(1, ms.length));
    ms.forEach((x, i) => o.setMatrixAt(i, x));
    o.count = ms.length;
    o.computeBoundingSphere();
    return add(o, cs, rs);
  };
  // мелочь разложена по квадратам 130 м: рисуются только ближние и попавшие в кадр
  // твёрдые предметы: место, размер и какая фигура его рисует
  const solid = [],
    sol = (k, ms, refs, o = {}) => ms.forEach((m, i) => solid.push({ k, m: m.clone(), ref: refs?.[i], ...o }));
  const cells = [],
    split = (g, m, ms, far = 380, cols = null, cs = 1, soft = 0) => {
      const refs = [];
      const B = new Map();
      ms.forEach((x, i) => {
        const e = x.elements,
          k = Math.floor(e[12] / 130) + ',' + Math.floor(e[14] / 130);
        (B.get(k) || B.set(k, []).get(k)).push(i);
      });
      for (const L of B.values()) {
        const o = new T.InstancedMesh(g, m, L.length);
        let X = 0,
          Z = 0;
        L.forEach((i, j) => {
          refs[i] = [o, j];
          o.setMatrixAt(j, ms[i]);
          if (cols) o.setColorAt(j, C0.set(cols[i]));
          X += ms[i].elements[12];
          Z += ms[i].elements[14];
        });
        o.computeBoundingSphere();
        add(o, cs, 1);
        o.layers.set(2);
        cells.push([o, X / L.length, Z / L.length, far, soft]);
      }
      return refs;
    };
  const glow = (c, k = 1) => {
      const m = new T.MeshBasicMaterial({ color: c });
      m.userData.g = [new T.Color(c), k];
      glows.push(m);
      return m;
    },
    glows = [];
  const hAt = (x, z) => G.base(x, z) - 0.04;
  const wm = (x, z, ry = 0, dy = 0) => new T.Matrix4().compose(V(x, G.gy(x, z) + dy, z), new T.Quaternion().setFromAxisAngle(Y, ry), one);
  // ---------- надписи и реклама (всё выдумано)
  const cnv = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return [c, c.getContext('2d')];
    },
    tx = (c, o = {}) => {
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 8;
      Object.assign(t, o);
      return t;
    };
  // реклама, растяжки, флаги и указатели нарисованы заранее: tools/env/ads.py
  const tA = A.adsA;
  const adM = fx(
    new T.MeshStandardMaterial({ map: tA, emissiveMap: tA, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.5, side: 2 }),
    { key: 'std' },
  );
  const tB2 = A.adsB,
    bnM = fx(
      new T.MeshStandardMaterial({ map: tB2, emissiveMap: tB2, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.5, side: 2 }),
      { key: 'std' },
    );
  // щит берёт из клетки свою долю по высоте: на узком видно имя марки, на высоком весь рисунок
  const adQ = (w, h, k, m4) => {
    const g = new T.PlaneGeometry(w, h),
      u = g.attributes.uv,
      c = k % 4,
      r = (k >> 2) % 2,
      a = Math.min(1, h / w),
      y = Math.max(0, Math.min(1 - a, 0.33 - a / 2));
    for (let i = 0; i < 4; i++) u.setXY(i, (c + u.getX(i) * 0.99 + 0.005) / 4, 1 - (r + 0.005 + (y + (1 - u.getY(i)) * a) * 0.99) / 2);
    return g.applyMatrix4(m4);
  };
  // ---------- дома: стены, лавки, балконы и крыши собирает houses.js
  const mt = (x, y, z, ry, w, h, d) =>
    new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromAxisAngle(Y, ry), V(w, h, d));
  const roofs = { red: [] },
    boards = [],
    HS = houses({
      A, Q, S, add, cells, hAt, lump, red: roofs.red, boards,
      uDl: uL.uDl,
      // метр дороги и отступ от её середины; в тоннеле и под домом уличных фонарей нет
      onRoad: (x, z) => {
        const l = locate(trk, x, z, G.loc(x, z).i * trk.ds);
        return Math.abs(l.d) > 90 || trk.inTun?.(l.s) || G.inGal(l.s, 4) ? null : { ...l, tx: trk.tx[l.i], tz: trk.tz[l.i] };
      },
      // не заходит ли точка туда, где ездят: на повороте прямая стена ближе к дороге, чем её середина
      off: (x, z) => {
        const e = G.loc(x, z);
        return e.a > G.wl[e.i] && G.locB(x, z).a > 8;
      },
      // нет ли у точки другого дома: у голого угла может стоять башенка
      lone: (x, z, l) =>
        !G.lots.some(q => {
          const X = x - q.x,
            Z = z - q.z,
            s = Math.sin(q.ry),
            c = Math.cos(q.ry);
          return !(Math.abs(q.x - l.x) + Math.abs(q.z - l.z) < 0.01) && Math.abs(X * c - Z * s) < q.w / 2 + 2.2 && Math.abs(X * s + Z * c) < q.d / 2 + 2.2;
        }) && G.loc(x, z).a > 14.5 && G.locB(x, z).a > 9,
    }),
    building = HS.building;
  for (const l of G.lots) l.seg = building(l.x, l.z, l.ry, l.w, l.d, l.h, l.st, { shop: l.shop, zn: l.zn, inner: l.inner, wall: 1 }).seg;
  if (!Q.lo)
    for (let i = 0; i < 1500; i++) {
      const x = -1500 + RQ() * 3300,
        z = -560 + RQ() * 2300;
      if (G.loc(x, z).a < 150 || G.locB(x, z).a < 60 || G.water(x, z) > -40) continue;
      let near = 0;
      for (let k = 0; k < trk.N; k += 20)
        if ((x - G.x[k]) ** 2 + (z - G.z[k]) ** 2 < 22500) {
          near = 1;
          break;
        }
      if (near) continue;
      const e = [RQ() * 3, 24 + RQ() * 22, 24 + RQ() * 22, 16 + RQ() * 34 + (RQ() < 0.14 ? 64 * RQ() : 0), (RQ() * 4) | 0];
      if (!RICH) building(x, z, ...e, { far: 1, base: 3 }); // в полном режиме за трассой настоящие кварталы: quarter.js
    }
  const uSh = RICH ? { tSh: { value: shopLight(trk, HS.glow, (x, z) => G.loc(x, z).i) }, uShL: { value: trk.L } } : {};
  await pause();
  // ---------- дорога: лента вдоль маршрута, разметка считается по длине и ширине
  const rb = (rows, cols, f, flip) => {
    const P = [],
      A_ = [],
      Ln = [],
      I = [],
      n = cols;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < n; c++) {
        const q = f(r, c);
        P.push(q[0], q[1], q[2]);
        A_.push(q[3], q[4], q[5]);
        if (q.length > 6) Ln.push(q[6], q[7]);
      }
    for (let r = 0; r < rows - 1; r++)
      for (let c = 0; c < n - 1; c++) {
        const o = r * n + c;
        flip ? I.push(o, o + 1, o + n, o + 1, o + n + 1, o + n) : I.push(o, o + n, o + 1, o + 1, o + n, o + n + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('aK', new T.Float32BufferAttribute(A_, 3));
    if (Ln.length) g.setAttribute('aL', new T.Float32BufferAttribute(Ln, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  };
  const N = trk.N,
    ds = trk.ds,
    WI = i => ((i % N) + N) % N,
    zn = i => G.zAt(WI(i)),
    pt = (i, d) => {
      const j = WI(i);
      return [G.x[j] + G.tz[j] * d, G.z[j] - G.tx[j] * d, j];
    },
    yw = i => Math.atan2(G.tx[WI(i)], G.tz[WI(i)]);
  // где на дороге больше резины: торможение перед поворотом и сам поворот
  const rubA = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let v = 0;
    for (let q = -5; q <= 5; q++) {
      const a = WI(i + q);
      v += clamp((trk.v[a] - trk.v[WI(a + 8)]) / 7, 0, 1) * 0.8 + sstep(1 / 170, 1 / 55, Math.abs(trk.k[a])) * 0.62;
    }
    rubA[i] = clamp(v / 11, 0, 1);
  }
  const RK = { old: 1, vill: 0, bridge: 2, bridge2: 2, port: 2, works: 2, hwy: 3, sea: 3, tunnel: 3, air: 2, stad: 3, tech: 3 };
  const mRoad = fx(
    new T.MeshStandardMaterial({ roughness: 0.9, metalness: 0, normalMap: LOW || RICH ? null : A.asphaltN, normalScale: new T.Vector2(0.8, 0.8) }),
    {
      u: { ...(RICH ? groundU({}) : { tA: { value: A.asphalt } }), tN: U.noiseT, tR: { value: A.roadD }, ...uL, ...uRa, ...uCS, ...uSh },
      key: RICH ? 'croadR' : 'croad11',
      v: [
        ['#include <common>', '#include <common>\nattribute vec3 aK;attribute vec2 aL;varying vec3 vW,vR;varying vec2 vL;'],
        ['#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vR=aK;vL=aL;'],
        ['#include <uv_vertex>', LOW || RICH ? '' : 'vNormalMapUv=position.xz/1.5;'],
      ],
      fp:
        (RICH ? 'uniform sampler2D tN;' : 'uniform sampler2D tA,tN;') + 'varying vec3 vW,vR;varying vec2 vL;float rRg=.9,rRf=0.,rPu=0.,rFi=0.;vec2 rQ=vec2(0.);vec3 rE=vec3(0.);float ln(float x,float c,float w){return 1.-smoothstep(w,w+max(fwidth(x)*1.1,.012),abs(x-c));}' +
        HASH +
        RAINU +
        (RICH ? BUMP + PAVEG + BD2 + SHOPG + ASPHR : ASPH) +
        NEO +
        LAMP +
        (LOW ? '' : CSH) +
        'uniform vec4 uRdT;' +
        LAMPS,
      f: [
        [
          '#include <color_fragment>',
          RICH ? ROADF : `#include <color_fragment>
     {vec2 P=vW.xz;float s=vR.x,d=vR.y,e=abs(d),dsV=length(vViewPosition);int kd=int(floor(vR.z+.5));
      vec3 n1=texture2D(tN,vec2(d*.012,s*.0043)).rgb,n2=texture2D(tN,P*.037).rgb,n3=texture2D(tN,vec2(d*.21,s*.0035)).rgb;vec3 c=asphalt(P,s,d,n1,n2,n3,vL,6.,0.,dsV),a=aA;
      if(kd==3)c*=vec3(.74,.75,.79);
      if(kd==2){// серый бетон плитами: швы залиты битумом, края сколоты, по колеям следы шин
       vec2 pl=vec2(s/6.+.5,(d+15.)/6.),pi_=floor(pl);c=mix(c,vec3(.166,.176,.189)*(.42+2.7*a.g),.74)*(.84+.24*h2(pi_))*(.86+.28*n2.g);
       float w_=.022+.030*smoothstep(.52,.75,n2.b),jt=max(ln(abs(fract(pl.x)-.5)*6.,3.,w_),ln(abs(fract(pl.y)-.5)*6.,3.,w_*.8));c=mix(c,vec3(.030,.031,.033),.82*jt);aH-=.010*jt;
       float ld=(fract(d/6.)-.5)*6.,tk=exp(-pow((abs(ld)-.86)/.34,2.))*(.45+.8*n3.r),L=d-vL.x,rb=exp(-pow((abs(L)-.8)/.28,2.))*(.20+1.1*vL.y)*(.4+1.1*n3.b)+exp(-L*L/6.)*vL.y*.35;c*=1.-.24*tk;c*=1.-.15*exp(-ld*ld*3.)*(.4+.9*n3.g);c=mix(c,c*vec3(.34,.34,.35),clamp(rb,0.,.72));}
      if(kd==1){vec2 q=vec2(d,s)*vec2(4.6,3.1);vec2 q0=q;q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q),id=floor(q);float px=fwidth(q0.x)+fwidth(q0.y);vec2 m=smoothstep(vec2(0.),vec2(.16),f)*smoothstep(vec2(0.),vec2(.16),1.-f);float st=m.x*m.y;vec3 cb=mix(vec3(.30,.285,.27),vec3(.40,.35,.31),h2(id))*(.55+.8*a.g);c=mix(cb*mix(.30,1.08,st),cb*.84,smoothstep(.25,.9,px));aH=.016*sqrt(st)*(1.-smoothstep(.10,.45,px))+.003*a.g/.07;aK_=1.-smoothstep(.15,.6,px);aRg=mix(.95,.72+.12*h2(id+3.),st);}
      if(kd<4&&kd!=1){
       vec2 cl=floor(vec2(s/43.,d/10.));vec2 q=vec2(s,d)-(cl+.25+.5*vec2(h2(cl),h2(cl+7.)))*vec2(43.,10.);float mh=length(q);float ml=1.-smoothstep(.40,.42,mh);if(ml>0.&&kd==0){vec2 f=fract(P*9.);float pl=smoothstep(.16,.24,f.x)*smoothstep(.16,.24,f.y);c=mix(c,vec3(.10,.095,.09)*(.45+.85*pl),ml);aH=mix(aH,.004*pl,ml);aRg=mix(aRg,.5,ml);aH-=.008*(1.-smoothstep(.0,.02,abs(mh-.41)));}}
      float wear=smoothstep(.14,.44,n2.r*.55+a.r*2.6)*(1.-.45*smoothstep(.2,.8,vL.y)*exp(-(d-vL.x)*(d-vL.x)/5.)),w=0.,yl=0.,cy=0.;
      if(kd<4){float ds_=step(fract(s/9.),.42);w=max(w,max(ln(e,0.,.065),ln(e,6.,.06))*ds_);w=max(w,ln(e,11.42,.07));
       if(kd==3)yl=max(yl,ln(e,11.05,.05));
       if(kd<2){float zb=mod(s,280.)-140.;if(abs(zb)<2.2&&s>300.)w=max(w*0.,step(fract(d/1.15+.02),.52)*step(e,11.2));}
       if(e<11.4){if(s>0.&&s<1.6){vec2 q=floor(vec2(d*2.,s*2.));w=max(w,mod(q.x+q.y,2.));}float bk=-s;if(bk<84.&&bk>4.){float r=mod(bk-8.,9.),row=floor((bk-8.)/9.),sg=mod(row,2.)<.5?-1.:1.;float x=d-sg*2.5;if(bk>8.&&row<8.)w=max(w,max(ln(r,.2,.07)*step(abs(x),1.25),step(r,2.)*step(.2,r)*max(ln(x,1.2,.06),ln(x,-1.2,.06))));}}}
      else{// срезка: крупные стрелки по ходу
       float sq=(s-e*.75)/9.,aw=max(fwidth(sq),1e-4),ew=max(fwidth(e),1e-3),ar=mix(smoothstep(.13+aw,.13-aw*.4,abs(fract(sq)-.5)),.26,smoothstep(.3,.8,aw))*smoothstep(4.2+ew,4.2-ew*.4,e);wear=mix(wear,1.,.75);cy=kd==4?ar:0.;yl=kd==5?ar:0.;float ed=step(5.9,e)*step(e,6.7);float ch=step(.5,fract((s+d)/1.6));yl=max(yl,ed*ch);c=mix(c,vec3(.03),ed*(1.-ch)*.8);}
      c=mix(c,vec3(.72,.71,.67)*(.7+.5*a.r),clamp(w,0.,1.)*wear*.94);c=mix(c,vec3(.80,.50,.03)*(.7+.5*a.r),clamp(yl,0.,1.)*wear*.92);c=mix(c,vec3(.03,.55,.74)*(.7+.5*a.r),clamp(cy,0.,1.)*wear*.92);
      float gut=smoothstep(-1.4,-.2,e-12.+(n2.g-.5)*.6)*(kd<4?1.:0.);c*=1.-.40*gut;aH+=.0016*clamp(w+yl,0.,1.);float wet=uWet*mix(.72,1.,smoothstep(.46,.66,n2.b*.6+n1.r*.55));if(uRn.y>0.){/* дождь: под мостом и в тоннеле сухо, вода стоит в колее, у бордюра и в низинах */float op=openS(vW+vec3((n2.g-.5)*4.,1.4,(n2.r-.5)*4.));wet*=mix(.45,1.,op);rFi=op;float gu=smoothstep(8.6,11.7,e)*(kd<4?1.:0.);rPu=pudl(n1,n2,aTr,gu,a.g*3.+.3)*op*(kd==1?.75:1.);c*=1.-.10*op;if(dsV<60.)rQ=rip(vW.xz,sqrt(max(fwidth(vW.x),1e-4)*max(fwidth(vW.z),1e-4)))*mix(.10,.42,rPu)*rFi;}c*=1.-.40*wet;c*=1.-.40*rPu;
      vec3 lm=vec3(1.,.72,.42)*lampS(vR.xy,vW)*uNight*3.6;{float uz=smoothstep(.12,.25,(fract(vR.z+.25)-.25)),q=s/27.,k0=floor(q-.5),w0=smoothstep(.2,.8,fract(q-.5)),sd=d>0.?91.:0.;vec3 nn=mix(neo(k0+sd),neo(k0+1.+sd),w0);lm+=nn*uz*uNight*1.5*exp(-max(12.-e,0.)/3.4);}rE=c*lm+lm*.10*smoothstep(.04,.30,length(rQ));
      rRf=clamp(mix(mix(.07,kd==1?.42:.34,uNight)*(.5+n2.g),1.,wet)*(kd==4||kd==5?.6:1.),0.,1.);if(uRn.y>0.)rRf=mix(mix(rRf*.6,.74,rFi),1.,rPu);diffuseColor.rgb=c;{float gz=pow(1.-clamp((cameraPosition.y-vW.y)/dsV,0.,1.),6.);aRg-=.10*gz*(1.-uWet);}rRg=clamp(aRg-.16*w-.80*wet+.08*(n2.b-.5),.07,1.);if(uRn.y>0.)rRg=mix(max(rRg,mix(.5,.24,rFi)),.035,rPu);}`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=rRg;'],
        ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=rE;'],
        ['#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular*=mix(1.,.38,uWet);' + PUDL],
        ['#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=1.-rRf;'],
        [
          '#include <normal_fragment_maps>',
          RICH ? ROADN : LOW ? '{if(rFi>0.)normal=normalize(normalize(nonPerturbedNormal)+(viewMatrix*vec4(rQ.x,0.,rQ.y,0.)).xyz);}' : '{float ds=length(vViewPosition);vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;mapN.xy*=normalScale*(1.-smoothstep(4.,36.,ds)*.88)*smoothstep(.2,.6,rRg);normal=normalize(tbn*mapN);normal=bmp(normal,aH,aK_,vViewPosition);if(rFi>0.){vec3 up_=normalize(nonPerturbedNormal);normal=normalize(mix(normal,up_,max(rPu,.35*rFi)));normal=normalize(normal+(viewMatrix*vec4(rQ.x,0.,rQ.y,0.)).xyz);}}',
        ],
      ],
    },
  );
  const mWalk = fx(new T.MeshStandardMaterial({ roughness: 0.85 }), {
    u: { ...(RICH ? groundU({}) : { tA: { value: A.asphalt }, tG: { value: A.grass } }), tN: U.noiseT, uTr: SU.uTr, uTo: SU.uTo, uBr: SU.uBr, uBt: SU.uBt, uBc: SU.uBc, uTm: U.time, ...uL, ...uRa, ...uCS, ...uSh },
    key: RICH ? 'cwalkR' : 'cwalk10',
    v: [
      ['#include <common>', '#include <common>\nattribute vec3 aK;varying vec3 vR,vW;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvR=aK;vW=position;'],
    ],
    fp:
      `uniform vec4 uBr[${SU.uBr.value.length}],uBt[${SU.uBr.value.length}];uniform int uBc;uniform float uTm;` +
      TRAIL +
      BUMP +
      RAINU +
      (RICH ? 'float wRf=0.,wOp=0.;uniform sampler2D tN;varying' : 'float wRf=0.,wOp=0.;uniform sampler2D tA,tN,tG;varying') + ' vec3 vR,vW;vec3 rE=vec3(0.);float wH=0.,wK=0.,wR=.86;float ln(float x,float c,float w){return 1.-smoothstep(w,w+max(fwidth(x)*1.1,.012),abs(x-c));}' +
      HASH +
      NEO +
      LAMP +
      (LOW ? '' : CSH) +
      'uniform vec4 uRdT;' +
      LAMPS +
      (RICH ? WALKG + SHOPG : 'vec3 lawn(vec2 P,vec3 n,vec3 n2){vec3 g1=texture2D(tG,P*.43).rgb,g2=texture2D(tG,P*.053).rgb;vec3 c=mix(g1,g2,.40)*(.62+.42*n2.g);float y=dot(c,vec3(.4,.5,.1));c=mix(vec3(y),c,.52)*vec3(1.04,.90,.66)*.80;c=mix(c,c*vec3(1.20,1.03,.80),smoothstep(.48,.72,n.g*.6+n2.b*.5));return c;}'),
    f: [
      [
        '#include <color_fragment>',
        RICH ? WALKF : `{vec2 P=vW.xz;float d=abs(vR.y)-12.;vec3 a=texture2D(tA,P/1.5).rgb,n=texture2D(tN,P*.05).rgb,n2=texture2D(tN,P*.011).rgb;int kd=int(floor(vR.z+.5));vec3 c;float pxw=max(fwidth(P.x),fwidth(P.y));wK=1.-smoothstep(.006,.045,pxw);
      if(kd==1){c=lawn(P,n,n2);wH=c.g*.028;float tr=trail(P);vec3 so=vec3(.105,.078,.050)*(.45+8.*a.g)*(.8+.4*n.b);wH-=.035*tr;wR=.96;c=mix(c,c*.62,smoothstep(.05,.45,tr));c=mix(c,so*.8,smoothstep(.45,.85,tr+(n.r-.5)*.3));c=mix(so*1.5,c,smoothstep(.35,.95,d+(n.r-.5)*.7+(a.g-.07)*2.));}
      else if(kd==2){vec2 q=vec2(vR.x,d)/vec2(1.9,.95);wR=.80;vec2 q0=q;q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);float px=fwidth(q0.x)+fwidth(q0.y);float j=smoothstep(.0,.03,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));wH=.009*j+.002*h2(floor(q))*(f.x-.5);c=mix(vec3(.60,.52,.43),vec3(.66,.60,.52),h2(floor(q)))*.86*(.55+.7*a.g)*mix(.74,1.10,h2(floor(q)+5.7))*(1.-.10*smoothstep(.12,.0,min(min(f.x,1.-f.x)*2.,min(f.y,1.-f.y))))*mix(mix(.6,1.,j),1.,smoothstep(.2,.7,px));}
      else if(kd==3){c=vec3(.33,.325,.31)*(.5+.95*a.g)*(.8+.4*n.g);float jt=ln(fract(vR.x/4.)*4.,2.,.02);c*=1.-.5*jt;wH=-.009*jt;c*=1.-.22*smoothstep(.55,.72,n.r);}
      else{vec2 p=vec2(vR.x,d)/vec2(.9,.62);vec2 p0=p;p.x+=.5*mod(floor(p.y),2.);vec2 f=fract(p);float px=fwidth(p0.x)+fwidth(p0.y);float j=smoothstep(.0,.022,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));float ht=h2(floor(p));wH=.0075*j+.004*(ht-.5)*(f.x-.5)+.0008*a.g/.07;wR=.74+.20*ht;c=vec3(.40,.365,.33)*(.50+2.6*a.g)*(1.-.30*smoothstep(.62,.80,n.b+.25*(ht-.5)));c*=mix(1.,(.80+.38*h2(floor(p)))*mix(.55,1.,j),1.-smoothstep(.15,.6,px));float tc=step(.75,d)*step(d,1.2);c=mix(c,vec3(.62,.44,.08)*(.6+.7*a.g),tc*.8);if(d>5.6)c=vec3(.12,.12,.125)*(.5+1.4*a.r);}
      if(kd!=1){/* камень плитки: зерно двух размеров, поры и редкие пятна */float g1=min(a.g/.066,2.4);c*=.84+.16*g1;if(pxw<.03){float k2=1.-smoothstep(.006,.03,pxw),g2=min(textureLod(tA,P/.47,max(0.,log2(pxw*2179.))).g/.066,2.6);c*=mix(1.,.76+.24*g2,k2);wH+=.0011*(g2-1.)*k2;wR-=.05*(g2-1.)*k2;}c*=1.-.24*smoothstep(.56,.74,n.r*.55+n2.g*.5);c*=.90+.20*texture2D(tN,P*.61).g;wK*=smoothstep(0.,1.,abs(d-.34)/(pxw*2.5));}
      float cb=1.-step(.34,d);{vec2 ku=vec2(vR.x,vW.y+d*1.3)/1.5,kx=dFdx(ku),ky=dFdy(ku);if(d<.36){float ar=textureGrad(tA,ku,kx,ky).r;float cj=1.-smoothstep(.006,.014,abs(fract(vR.x/1.5)-.5));vec3 cc=vec3(.44,.435,.425)*(.52+3.*ar)*(1.-.62*cj);cc*=1.-.26*smoothstep(.40,.80,textureLod(tN,vec2(vR.x*.09,vW.y*.9+d*1.7),0.).g);cc=mix(cc,vec3(.035),.55*smoothstep(.50,.66,textureLod(tN,vec2(vR.x*.031,.37),0.).r)*(1.-smoothstep(.0,.10,d)));c=mix(c,cc,cb);wH=mix(wH,-.012*cj,cb);wR=mix(wR,.8,cb);}}c*=.72+.52*n.g;{float gz=pow(1.-clamp((cameraPosition.y-vW.y)/length(vViewPosition),0.,1.),6.);wR-=.20*gz;}
      for(int i=0;i<uBc;i++){vec4 b=uBr[i];vec2 g=P-b.xz;float L=length(g);if(L<b.w*1.9&&uTm-uBt[i].x>.45){float k=0.,hq=0.;for(int j=0;j<2;j++){vec2 pj=P*(j==0?15.:27.)+float(j)*7.3,gi=floor(pj),gf=fract(pj)-.5;float hh=h2(gi+b.xz),h3=fract(hh*91.7);vec2 sh=gf-(vec2(h3,fract(hh*53.1))-.5)*.5;float an=hh*6.283;sh=mat2(cos(an),-sin(an),sin(an),cos(an))*sh;float on=step(.52+.46*L/(b.w*1.9),fract(hh*17.3))*step(max(abs(sh.x)*1.3+sh.y*.9,-sh.y*1.6),.10+.17*h3);k=max(k,on);hq=mix(hq,h3,on);}k*=1.-smoothstep(.02,.05,pxw);c=mix(c,vec3(.40,.50,.52)*(.25+1.3*hq*hq),k*.9);wR=mix(wR,.07,k);}}
      if(uRn.y>0.){wOp=openS(vW+vec3((n.g-.5)*1.5,1.2,(n.r-.5)*1.5));float pv=kd==1?0.:1.;float pu=pv*(1.-cb)*smoothstep(mix(.70,.56,uRn.y),mix(.74,.61,uRn.y),n.r*.6+n2.g*.4)*wOp;c*=1.-(.30+.12*pv)*wOp;c*=1.-.40*pu;wR=mix(wR,mix(.30,.75,1.-pv),wOp);wR=mix(wR,.05,pu);wK*=1.-pu;wRf=pv*wOp*mix(.42,1.,pu);wOp*=pv*mix(.12,.40,pu);}rE=c*vec3(1.,.72,.42)*lampS(vR.xy,vW)*uNight*3.6;{float uz=smoothstep(.12,.25,(fract(vR.z+.25)-.25)),q=vR.x/27.,k0=floor(q-.5),w0=smoothstep(.2,.8,fract(q-.5)),sd=vR.y>0.?91.:0.;rE+=c*mix(neo(k0+sd),neo(k0+1.+sd),w0)*uz*uNight*.62;}diffuseColor.rgb=c;}`,
      ],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(wR,.06,1.);'],
      ['#include <normal_fragment_maps>', RICH ? WALKN : '#include <normal_fragment_maps>\nnormal=bmp(normal,wH,wK,vViewPosition);if(wOp>0.&&length(vViewPosition)<40.){vec2 q_=rip(vW.xz,sqrt(max(fwidth(vW.x),1e-4)*max(fwidth(vW.z),1e-4)))*wOp;normal=normalize(normal+(viewMatrix*vec4(q_.x,0.,q_.y,0.)).xyz);}'],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=rE;'],
      ['#include <opaque_fragment>', '#include <opaque_fragment>\nif(uRn.y>0.)gl_FragColor.a=1.-wRf;'],
    ],
  });
  // 0 плиты, 1 газон, 2 набережная, 3 бетон; 4 гранит и 5 мелкая брусчатка есть только у настоящих поверхностей, прежние рисуют их плитами
  const WK = { park: 1, forest: 1, vill: 1, hwy: 1, uni: 1, air: 3, sea: 2, port: 3, works: 3, bridge: 3, bridge2: 3, tunnel: 3, ...(RICH && { down: 4, biz: 4, tech: 4, shop: 4, old: 5, neon: 5 }) },
    CH = 120;
  for (let i0 = 0; i0 < N; i0 += CH) {
    const n = Math.min(CH, N - i0),
      rows = Math.ceil(n / 2) + 1, // при нечётном числе шагов последний тоже нужен, иначе на старте дыра в дороге
      ix = r => i0 + Math.min(n, r * 2),
      back = i0 + n / 2 > N - 100, // последний кусок считает метры от финиша назад: весь целиком, без скачка внутри
      S_ = i => (back ? (i - N) * ds : i * ds);
    add(
      new T.Mesh(
        rb(
          rows,
          7,
          (r, c) => {
            const i = ix(r),
              d = [-12.02, -8.4, -4.2, 0, 4.2, 8.4, 12.02][c],
              p = pt(i, d);
            return [
              p[0],
              G.y[p[2]],
              p[1],
              S_(i),
              d,
              (RK[zn(i)] ?? 0) + (/^(down|biz|mid|mid2|old|neon|shop|stad|sleep|uni|tech)$/.test(zn(i)) ? 0.3 : 0),
              trk.line[p[2]],
              rubA[p[2]],
            ];
          },
          0,
        ),
        mRoad,
      ),
      0,
      1,
    );
    for (const sd of [1, -1])
      add(
        new T.Mesh(
          rb(
            rows,
            8,
            (r, c) => {
              const i = ix(r),
                j = WI(i),
                k = zn(i),
                w = G.wl[j],
                br = k[0] == 'b' && k != 'biz',
                tu = k == 'tunnel' && i * ds > G.TA - 4 && i * ds < G.TB + 4;
              let d = [12, 12, 12.36, 13.3, Math.max(14.3, w - 1), w + 0.9, 22, 28][c],
                dy = c == 0 ? -0.05 : 0.15;
              if (br || tu) {
                d = Math.min(d, 14.25);
                if (c > 5) dy = -1.7;
              } else if (k == 'sea' && sd > 0 && c > 5) {
                d = 19 + (c - 6) * 0.1;
                dy = c == 6 ? 0.15 : -7;
              } else if (c == 7) dy = -1.5;
              const p = pt(i, d * sd);
              let y = G.y[j] + dy;
              if (c > 0 && !br && !tu) {
                const q = G.locB(p[0], p[1]);
                if (q.b && q.a < q.b.w + 3.2) y = G.base(p[0], p[1]) - 0.12 + (c == 7 ? -0.8 : 0);
              }
              return [
                p[0],
                y,
                p[1],
                S_(i),
                d * sd,
                (WK[k] ?? 0) + (/^(down|biz|mid|mid2|old|neon|shop|stad|sleep|uni|tech)$/.test(zn(i)) ? 0.3 : 0),
              ];
            },
            sd < 0,
          ),
          mWalk,
        ),
        0,
        1,
      );
  }
  await pause();
  // ---------- земля вокруг
  {
    const { X0, Z0, H, nx, nz, T: Tt, hill } = G.T,
      P = [],
      K = [],
      I = [],
      grn = new Set(['park', 'forest', 'tunnel', 'vill', 'hwy', 'air', 'uni', 'stad']),
      sm = [];
    for (let i = 0; i < N; i += RICH ? 10 : 30) sm.push(i);
    for (let b = 0; b <= nz; b++)
      for (let a = 0; a <= nx; a++) {
        const x = X0 + a * H,
          z = Z0 + b * H,
          k = b * (nx + 1) + a;
        let bd = 1e12,
          bi = 0;
        for (const i of sm) {
          const d = (x - G.x[i]) ** 2 + (z - G.z[i]) ** 2;
          if (d < bd) {
            bd = d;
            bi = i;
          }
        }
        P.push(x, Tt[k] + hill[k], z);
        const lm = RICH ? landMask(zn(bi), Math.sqrt(bd), G.water(x, z)) : null;
        K.push(grn.has(zn(bi)) ? 1 : zn(bi) == 'sea' && G.water(x, z) > -110 ? -2 : 0, lm ? lm[1] : hill[k] / 40, lm ? lm[0] : Math.sqrt(bd) / 400);
      }
    for (let b = 0; b < nz; b++)
      for (let a = 0; a < nx; a++) {
        const o = b * (nx + 1) + a,
          n = nx + 1;
        for (const t of [
          [o, o + n, o + 1],
          [o + 1, o + n, o + n + 1],
        ]) {
          let skip = 0;
          const cx = (P[t[0] * 3] + P[t[1] * 3] + P[t[2] * 3]) / 3,
            cz = (P[t[0] * 3 + 2] + P[t[1] * 3 + 2] + P[t[2] * 3 + 2]) / 3,
            e = G.loc(cx, cz);
          if (e.a < 30 && e.i * ds > G.TA - 22 && e.i * ds < G.TB + 22) {
            const y = G.y[e.i];
            if (t.some(v => P[v * 3 + 1] > y - 0.3) && t.some(v => P[v * 3 + 1] < y + 9)) skip = 1;
          }
          if (!skip) I.push(...t);
        }
      }
    // полный режим: насыпь за порталами тоннеля. Клетки земли у свода вырезаны, без неё над стеной дыра и край горы висит в воздухе
    if (RICH)
      for (const [s0, e] of [
        [G.TA, 1],
        [G.TB, -1],
      ]) {
        const nr = 13,
          nc = 21,
          o = P.length / 3;
        for (let j = 0; j < nr; j++)
          for (let c = 0; c < nc; c++) {
            const i = WI(Math.round((s0 + e * (0.2 + j * 5)) / ds)),
              d = (c / (nc - 1) - 0.5) * 116,
              [x, z] = pt(i, d),
              h = G.terr(x, z),
              q = Math.min(1, Math.max(0, (Math.abs(d) - 49) / 8)),
              u = Math.max(q, Math.max(0, (j - nr + 3) / 2)),
              lm = landMask(zn(i), Math.abs(d), G.water(x, z));
            P.push(x, lerp(Math.max(h + 0.15, G.y[i] + 17.2 - j * 0.25), h - 0.5, u), z);
            K.push(1, lm[1], lm[0]);
          }
        for (let j = 0; j < nr - 1; j++)
          for (let c = 0; c < nc - 1; c++) {
            const k = o + j * nc + c,
              A_ = [k, k + 1, k + nc],
              C_ = [k + 1, k + nc + 1, k + nc],
              up = (P[A_[1] * 3 + 2] - P[A_[0] * 3 + 2]) * (P[A_[2] * 3] - P[A_[0] * 3]) - (P[A_[1] * 3] - P[A_[0] * 3]) * (P[A_[2] * 3 + 2] - P[A_[0] * 3 + 2]) > 0;
            I.push(...(up ? A_ : A_.reverse()), ...(up ? C_ : C_.reverse()));
          }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('aK', new T.Float32BufferAttribute(K, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const m = fx(new T.MeshStandardMaterial({ roughness: 0.95 }), {
      key: RICH ? 'cgroundR' : 'cground6',
      u: { tA: { value: A.asphalt }, tN: U.noiseT, ...(RICH ? groundU({ uNight: U.night }) : { tG: { value: A.grass } }) },
      vp: 'attribute vec3 aK;varying vec3 vW,vK,vNn;',
      v: [['#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vK=aK;vNn=normal;']],
      fp: RICH ? 'uniform sampler2D tA,tN;varying vec3 vW,vK,vNn;' + LANDG : 'uniform sampler2D tA,tN,tG;varying vec3 vW,vK,vNn;vec3 lawn(vec2 P,vec3 n,vec3 n2){vec3 g1=texture2D(tG,P*.43).rgb,g2=texture2D(tG,P*.053).rgb;vec3 c=mix(g1,g2,.40)*(.62+.42*n2.g);float y=dot(c,vec3(.4,.5,.1));c=mix(vec3(y),c,.52)*vec3(1.04,.90,.66)*.80;c=mix(c,c*vec3(1.20,1.03,.80),smoothstep(.48,.72,n.g*.6+n2.b*.5));return c;}',
      f: [
        [
          '#include <color_fragment>',
          RICH ? LANDF : `{vec2 p=vW.xz;vec3 n=texture2D(tN,p*.02).rgb,n2=texture2D(tN,p*.004).rgb;vec3 yd=mix(vec3(.15,.15,.155),vec3(.27,.255,.225),n.g)*(.6+.8*texture2D(tA,p*.2).r);vec3 g=lawn(p,texture2D(tN,p*.05).rgb,texture2D(tN,p*.011).rgb);vec3 rk=mix(vec3(.34,.31,.28),vec3(.46,.42,.36),n.r)*(.5+.9*texture2D(tA,vec2(p.x+p.y,vW.y*1.7)*.11).g);float gr=clamp(vK.x+smoothstep(.45,.6,n2.b)*.5,0.,1.);vec3 c=mix(yd,g,gr);c=mix(c,vec3(.62,.52,.37)*(.74+.34*n.g+.16*texture2D(tN,p*.31).r),smoothstep(-.35,-1.1,vK.x+(n2.r-.5)*.5));c=mix(c,rk,smoothstep(.86,.70,vNn.y+(n.b-.5)*.2));c=mix(c,vec3(.42,.38,.30)*(.6+.6*n.g),smoothstep(-1.6,-2.8,vW.y));diffuseColor.rgb=c;}`,
        ],
        ...(RICH ? [['#include <normal_fragment_maps>', LANDN], ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=qE*uNight;']] : []),
      ],
    });
    add(new T.Mesh(g, m), 0, 1);
  }
  {
    const m = fx(new T.MeshPhysicalMaterial({ color: 0x0b3240, roughness: 0.09, metalness: 0, ior: 1.33 }), {
      key: 'sea2',
      u: { tN: U.noiseT, uTime: U.time, uNight: U.night, ...uRa },
      vp: 'varying vec3 vP;',
      v: [['#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;']],
      // берег там же, где в grid.js: море слева, река посередине
      fp:
        RAINU +
        SEAG +
        'float shore(vec2 p){float z=p.y,a=-1548.+18.*sin(z/210.)-90.*smoothstep(-900.,-1050.,z)-p.x,b=mix(62.,175.,smoothstep(-1050.,-1380.,p.x))-abs(z+620.-26.*sin(p.x/190.));return max(a,b)-2.;}',
      f: [
        ['#include <color_fragment>', '{float ds=length(vViewPosition);diffuseColor.rgb=seaC(vP.xz,shore(vP.xz),uTime,uRn.y,vec3(.004,.030,.044),vec3(.030,.105,.110),ds);}'],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.09,.20,uRn.y)+.17*smoothstep(50.,600.,length(vViewPosition)),.9,wFo);'],
        [
          '#include <normal_fragment_maps>',
          '{float ds=length(vViewPosition);vec3 a=seaN(vP.xz,uTime,ds,.44+.6*uRn.y);if(uRn.y>0.&&ds<50.){vec2 q_=rip(vP.xz,ds*.004);a+=vec3(q_.x,0.,q_.y)*.25;}normal=normalize(normal+(viewMatrix*vec4(a,0.)).xyz);}',
        ],
        ['#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=mix(-1.,1.,wFo);'],
      ],
    });
    add(new T.Mesh(new T.PlaneGeometry(7600, 7600).rotateX(-Math.PI / 2).translate(CX, SEA, CZ), m), 0, 1);
  }
  await pause();
  // ---------- срезки: заезд, крыша, прыжок; и дом насквозь
  const gN = glow(0x18d8ff, 1.5),
    gM_ = glow(0xff2fa0, 1.5),
    gY = glow(0xffc21a, 1.3),
    nb = g => {
      g = g.index ? g.toNonIndexed() : g;
      for (const k of Object.keys(g.attributes)) if (!/^(position|normal)$/.test(k)) g.deleteAttribute(k);
      return g;
    };
  const poly = (P, I, UV) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  };
  const panes = [];
  {
    const wl = [],
      dk = [],
      rp = [],
      fr = [],
      n1 = [],
      n2 = [],
      n3 = [],
      lm = [],
      mt_ = [];
    const BP = (b, u, e) => {
      const f = Math.max(0, Math.min(b.n - 1e-3, u / b.st)),
        k = Math.floor(f),
        w = f - k,
        p = b.pts[k],
        q = b.pts[k + 1] || p,
        tx = lerp(p.t[0], q.t[0], w),
        tz = lerp(p.t[1], q.t[1], w);
      return [lerp(p[0], q[0], w) + tz * e, lerp(p[1], q[1], w) - tx * e, lerp(p.y, q.y, w), Math.atan2(tx, tz)];
    };
    const strip = (b, u0, u1, es, f, L, uv, flip) => {
      const n = Math.max(1, Math.round((u1 - u0) / 3)),
        P = [],
        I = [],
        UV = [],
        m = es.length;
      for (let i = 0; i <= n; i++) {
        const u = lerp(u0, u1, i / n);
        es.forEach((e, j) => {
          const p = BP(b, u, e);
          P.push(p[0], p[2] + f(u, j), p[1]);
          UV.push(...uv(u, e, j));
        });
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m - 1; j++) {
          const o = i * m + j;
          flip ? I.push(o, o + 1, o + m, o + 1, o + m + 1, o + m) : I.push(o, o + m, o + 1, o + 1, o + m, o + m + 1);
        }
      L.push(poly(P, I, UV));
    };
    const tube = (b, u0, u1, e, f, L, w = 0.16) => {
      const n = Math.max(1, Math.round((u1 - u0) / 6));
      let a = null;
      for (let i = 0; i <= n; i++) {
        const u = lerp(u0, u1, i / n),
          p = BP(b, u, e),
          q = V(p[0], p[2] + f(u), p[1]);
        if (a) {
          const g = new T.BoxGeometry(w, w, a.distanceTo(q) + 0.05);
          g.lookAt(q.clone().sub(a).normalize());
          const m = a.clone().add(q).multiplyScalar(0.5);
          L.push(g.translate(m.x, m.y, m.z));
        }
        a = q;
      }
    };
    const gate = (b, u, w, hh, y0, L) => {
      const p = BP(b, u, 0),
        M = new T.Matrix4().compose(V(p[0], p[2] + y0, p[1]), new T.Quaternion().setFromAxisAngle(Y, p[3]), one);
      for (const s of [-1, 1]) L.push(B(0.35, hh, 0.35, (s * w) / 2, hh / 2, 0).applyMatrix4(M));
      L.push(B(w + 0.35, 0.35, 0.35, 0, hh, 0).applyMatrix4(M));
      return M;
    };
    const hall = (b, bi, big) => {
      const w = b.w,
        Hh = big ? 8.4 : 7.4;
      for (const s of [-1, 1])
        strip(
          b,
          b.r1,
          b.r2,
          [s * (w + 0.15), s * (w + 0.15)],
          (u, j) => (j ? Hh : -0.2),
          wl,
          (u, e, j) => [(s > 0 ? u : 200 - u) + bi * 240, j ? RH : 0],
          s < 0,
        );
      const p0 = BP(b, (b.r1 + b.r2) / 2, 0),
        ry = p0[3],
        L_ = b.r2 - b.r1,
        c = Math.cos(ry),
        q = Math.sin(ry);
      for (let k = 0; k < 3; k++) {
        const z0 = ((k - 1) * L_) / 3;
        building(
          p0[0] + q * z0,
          p0[1] + c * z0,
          ry,
          2 * w + 12.4,
          L_ / 3 - 0.2,
          (big ? [15, 26, 18] : [12, 19, 14])[k],
          [1, 4, 2][(k + bi) % 3],
          { base: -(Hh + 1.4), zn: b.zn },
        );
      }
      for (const s of [-1, 1])
        building(p0[0] + c * s * (w + 4.1), p0[1] - q * s * (w + 4.1), ry + (s * Math.PI) / 2, L_ - 0.4, 4.2, Hh + 1.3, 1, {
          shop: 1,
          low: 1,
          zn: b.zn,
        });
      for (const e of [-1, 1]) {
        const u = e < 0 ? b.r1 : b.r2,
          M = gate(b, u, 2 * w + 0.5, Hh - 1.3, 0, n3);
        const p = BP(b, u, 0);
        fr.push(B(2 * w + 12.4, 1.4, 0.8, 0, Hh - 0.2, 0).applyMatrix4(M));
        for (let k = 0; k < (big ? 5 : 3); k++) {
          const m = M.clone().multiply(new T.Matrix4().makeTranslation((k - (big ? 2 : 1)) * 4.5, 0, e < 0 ? 1.2 : -1.2));
          panes.push({ m, x: m.elements[12], z: m.elements[14], nx: Math.sin(p[3]), nz: Math.cos(p[3]), w: 2.2 });
        }
      }
      for (let u = b.r1 + 5; u < b.r2 - 2; u += 7) {
        const p = BP(b, u, 0);
        for (const e of big ? [-6, 6] : [0])
          lm.push(
            B(big ? 6 : 7, 0.06, 0.35)
              .translate(e, 0, 0)
              .applyMatrix4(new T.Matrix4().compose(V(p[0], p[2] + Hh - 0.3, p[1]), new T.Quaternion().setFromAxisAngle(Y, p[3]), one)),
          );
      }
    };
    // дома, сквозь которые идёт сама трасса: тот же проезд, только шире
    G.gal.forEach((q, gi) => {
      const s0 = q.s0 - 8,
        n = Math.ceil((q.d + 16) / 2),
        pts = [];
      for (let k = 0; k <= n; k++) {
        const i = WI(Math.round((s0 + k * 2) / ds)),
          p = [G.x[i], G.z[i], k * 2];
        p.y = G.y[i];
        p.t = [G.tx[i], G.tz[i]];
        pts.push(p);
      }
      hall({ pts, n, st: 2, w: 14.35, r1: 8, r2: 8 + q.d, zn: q.k }, gi + 3, 1);
    });
    G.BR.forEach((b, bi) => {
      const w = b.w;
      // земля под срезкой
      {
        let k0 = 0,
          k1 = b.n;
        while (b.pts[k0].m < 11.6) k0++;
        while (b.pts[k1].m < 11.6) k1--;
        const lay = (a, c) => {
          const n = Math.max(2, Math.round((c - a) / 3) + 1);
          add(
            new T.Mesh(
              rb(
                n,
                8,
                (r, q) => {
                  const u = lerp(a, c, r / (n - 1)),
                    e = [-w - 7, -w - 1.2, -w, -3, 3, w, w + 1.2, w + 7][q],
                    p = BP(b, u, e);
                  return [p[0], p[2] + (q == 0 || q == 7 ? -1.6 : 0.035), p[1], u, e, b.roof ? 4 : 5];
                },
                0,
              ),
              mRoad,
            ),
            0,
            1,
          );
        };
        const u0 = k0 * b.st,
          u1 = k1 * b.st;
        if (b.roof) {
          lay(u0, b.r0 + 0.5);
          lay(b.r2, u1);
        } else lay(u0, u1);
      }
      if (b.roof) {
        const W1 = w + 1,
          H_ = u => b.h(Math.min(u, b.r2 - 0.01));
        strip(
          b,
          b.r0,
          b.r1,
          [-W1, 0, W1],
          u => H_(u) + 0.03,
          rp,
          (u, e) => [e * 0.75 + 6, u - b.r0],
          0,
        );
        strip(
          b,
          b.r1,
          b.r2,
          [-W1, -4, 0, 4, W1],
          u => H_(u) + 0.02,
          dk,
          (u, e) => [(u % 60) - 20, e],
          0,
        );
        for (const s of [-1, 1]) {
          const fl = s < 0;
          strip(
            b,
            b.r1,
            b.r2,
            [s * W1, s * W1],
            (u, j) => (j ? H_(u) - 0.02 : -1),
            wl,
            (u, e, j) => [(s > 0 ? 400 - u : u) + bi * 240, j ? RH : -1],
            !fl,
          );
          strip(
            b,
            b.r0,
            b.r1,
            [s * W1, s * W1],
            (u, j) => (j ? H_(u) : -1),
            fr,
            (u, e, j) => [u, j],
            !fl,
          );
          tube(b, b.r0, b.r2, s * (W1 - 0.05), u => H_(u) + 0.02, n3, 0.08);
        }
        {
          const p = BP(b, b.r2, -W1),
            q = BP(b, b.r2, W1),
            h = H_(b.r2);
          fr.push(
            poly(
              [p[0], p[2] - 1, p[1], p[0], p[2] + h, p[1], q[0], q[2] - 1, q[1], q[0], q[2] + h, q[1]],
              [0, 1, 2, 2, 1, 3],
              [0, 0, 0, 1, 1, 0, 1, 1],
            ),
          );
          tube(b, b.r2 - 0.2, b.r2, 0, () => h, n2);
          const M = new T.Matrix4().compose(
            V((p[0] + q[0]) / 2, p[2] + h - 0.2, (p[1] + q[1]) / 2),
            new T.Quaternion().setFromAxisAngle(Y, p[3]),
            one,
          );
          n2.push(B(2 * W1, 0.2, 0.2).applyMatrix4(M));
        }
        gate(b, b.r0 - 1, 2 * W1 + 0.6, 6.4, 0, n1);
        gate(b, b.r2 - 14, 2 * W1 + 0.6, 5.6, RH, n2);
        for (let u = b.r1 + 40; u < b.r2 - 40; u += 70) gate(b, u, 2 * W1 + 0.6, 5.4, RH, n3);
        // техника на соседних крышах
        for (let u = b.r1 + 12; u < b.r2 - 20; u += 19) {
          const s = ((u / 19) | 0) % 2 ? 1 : -1,
            p = BP(b, u, s * (W1 + 0.9));
          mt_.push(
            col(B(1.2, 1.3, 2.6, 0, RH + 0.2, 0), 0x9aa1a3).applyMatrix4(
              new T.Matrix4().compose(V(p[0], p[2], p[1]), new T.Quaternion().setFromAxisAngle(Y, p[3]), one),
            ),
          );
        }
      } else hall(b, bi, 0);
    });
    const strips = (L, mat) => L.length && add(new T.Mesh(mergeGeometries(L.map(nb)), mat), 0, 0);
    strips(n1, gN);
    strips(n2, gM_);
    strips(n3, gY);
    strips(lm, glow(0xffe2b8, 0.9));
    // лавки внутри проезда: те же комнаты и вывески, что на улице
    const shop = fx(new T.MeshStandardMaterial({ roughness: 0.5, side: 2 }), {
      key: 'cmall2',
      u: { tN: U.noiseT, tSt: { value: A.street }, tRm: { value: A.rooms }, tFr: { value: A.front }, ...uL },
      vp: 'varying vec2 vQ;varying vec3 vWp;',
      v: [['#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;vWp=position;']],
      fp:
        'uniform sampler2D tN,tSt,tRm,tFr;uniform float uNight;varying vec2 vQ;varying vec3 vWp;float rq=.5,mq=0.;vec3 rE=vec3(0.);' +
        RM +
        `const int SK[40]=int[40](${SK.join()});const int RO[11]=int[11](0,1,2,3,4,5,6,7,5,2,13);const int FO[11]=int[11](0,1,2,3,4,5,-1,0,6,7,6);`,
      f: [
        [
          '#include <color_fragment>',
          `{float u=vQ.x,y=vQ.y;vec3 n=texture2D(tN,vec2(u,y)*.05).rgb;vec3 p1=dFdx(vWp),p2=dFdy(vWp);vec2 q1=dFdx(vQ),q2=dFdy(vQ);float pm=max(length(vec2(q1.x,q2.x)),length(vec2(q1.y,q2.y)));vec3 tw=(p1*q2.y-p2*q1.y)*sign(q1.x*q2.y-q1.y*q2.x);tw=normalize(vec3(tw.x,0.,tw.z)+1e-5);
       vec3 v=normalize(vWp-cameraPosition),vl=vec3(dot(v,tw),v.y,max(abs(dot(v,cross(tw,vec3(0.,1.,0.)))),.03));float k=floor(u/6.),f=fract(u/6.);int g=int(h1(k*3.7+.3)*39.99),kd=SK[g];vec3 stone=vec3(.52,.49,.44)*(.72+.4*n.g);vec3 c=stone;
       float in_=bd(.045,.955,f,pm/6.)*bd(.30,3.35,y,pm);
       if(in_>.001){vec2 q=vec2((f-.045)/.91,y/3.4),g1=vec2(1./5.46,1./3.4)*.25;vec2 dx=q1*g1,dy=q2*g1;vec3 r=rom(q,vec3(vl.x/5.46,vl.y/3.4,vl.z/6.),float(RO[kd]),step(.5,h1(k*1.3)),dx,dy);if(FO[kd]>=0){vec2 w=q+vl.xy/vl.z*.45*vec2(1./5.46,1./3.4);w=(w-.5)*.945+.5;vec4 t=textureLod(tFr,tl(float(FO[kd]),w),lodA(dx,dy));r=mix(r,t.rgb,t.a*step(0.,w.x)*step(w.x,1.)*step(0.,w.y));}
        float mu=max(1.-smoothstep(.02,.02+pm,abs(fract(q.x*3.)-.5<0.?min(fract(q.x*3.),1.):1.-fract(q.x*3.))*1.8),1.-smoothstep(.03,.03+pm,min(min(f-.045,.955-f)*6.,min(y-.30,3.35-y))));vec3 gl=r*1.2;c=mix(c,mix(gl*.4,vec3(.05),mu),in_);rE=gl*vec3(1.,.9,.74)*(1.-mu)*in_*(.30+1.0*uNight);rq=mix(.5,mix(.08,.4,mu),in_);}
       else if(y>3.45&&y<4.75&&f>.05&&f<.95){vec2 t=vec2((f-.05)/.9,(y-3.5)/1.1);if(t.y>0.&&t.y<1.){vec2 w=(vec2(mod(float(g),4.)*512.+2.,2048.-floor(float(g)*.25)*104.-102.)+clamp(t,0.,1.)*vec2(508.,100.))/2048.;vec2 e=vec2(508./5.4,100./1.1)/2048.;vec4 x=textureGrad(tSt,w,q1*e,q2*e);c=x.rgb;rE=x.rgb*(x.a*x.a*(.35+2.6*uNight)+.06);}else c=vec3(.05);}
       else if(y>4.9){float w=abs(fract(u*1.6)-.5);c=mix(vec3(.30,.19,.11),vec3(.42,.28,.17),h1(floor(u*1.6)))*(.7+.5*n.g)*smoothstep(.5,.46,w);}
       if(abs(y-4.84)<.045){c=vec3(1.);rE=vec3(1.,.80,.52)*(1.4+1.8*uNight);}
       c*=.55+.45*smoothstep(-.2,.7,y);rE*=smoothstep(-.1,.4,y);rE+=c*vec3(1.,.82,.58)*(.10+.30*uNight)*exp(-abs(y-4.8)*.55);diffuseColor.rgb=c;}`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=rq;'],
        ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=rE;'],
      ],
    });
    const surfM = (key, body) =>
      fx(new T.MeshStandardMaterial({ roughness: 0.7, side: 2 }), {
        key,
        u: { tN: U.noiseT, tA: { value: A.asphalt } },
        vp: 'varying vec2 vQ;',
        v: [['#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;']],
        fp: 'uniform sampler2D tN,tA;varying vec2 vQ;float rq=.8,mq=0.;float ln(float x,float c,float w){return 1.-smoothstep(w,w+max(fwidth(x)*1.1,.012),abs(x-c));}',
        f: [
          [
            '#include <color_fragment>',
            '{vec3 n=texture2D(tN,vQ*.07).rgb,a=texture2D(tA,vQ/2.2).rgb;vec3 c;' + body + 'diffuseColor.rgb=c;}',
          ],
          ['#include <roughnessmap_fragment>', 'float roughnessFactor=rq;'],
          ['#include <metalnessmap_fragment>', 'float metalnessFactor=mq;'],
        ],
      });
    const deckM = surfM(
      'cdeck2',
      `c=vec3(.30,.30,.31)*(.55+1.0*a.r)*(.8+.4*n.g);vec2 g=abs(fract(vQ/5.)-.5);c*=1.-.22*smoothstep(.485,.495,max(g.x,g.y));float e=abs(vQ.y);
     if(e>14.){float w=ln(fract(vQ.x/2.7)*2.7,1.35,.06)*step(fract(e/14.),.36);c=mix(c,vec3(.75),w*.7);}
     float ch=step(abs(fract((vQ.x-e*.7)/8.)-.5),.15)*step(e,6.);c=mix(c,vec3(.02,.55,.75),ch*.85);c=mix(c,vec3(.80,.78,.72),ln(e,8.,.10)*.9);
     float ed=min(vQ.x+34.,12.-vQ.x);c=mix(c,mix(vec3(.85,.62,.05),vec3(.05),step(.5,fract(vQ.y/1.6))),(1.-step(.8,ed))*step(8.4,e));`,
    );
    const rampM = surfM(
      'cramp',
      `vec2 q=fract(vQ*7.);float pl=step(abs(q.x-.5)+abs(q.y-.5)*2.2,.40);c=vec3(.30,.32,.35)*(.6+.75*n.g)+pl*.08*(1.-smoothstep(.2,.6,fwidth(vQ.y*7.)));mq=.55;rq=.42+.25*n.r;float ar=step(abs(fract((vQ.y-(6.-abs(vQ.x-6.))*.8)/6.)-.5),.14)*step(abs(vQ.x-6.),4.6);c=mix(c,vec3(.02,.62,.85),ar*.9);mq*=1.-ar*.8;float ed=step(5.4,abs(vQ.x-6.));c=mix(c,mix(vec3(.85,.6,.03),vec3(.03),step(.5,fract((vQ.y+vQ.x)/1.4))),ed);`,
    );
    const uvo = L =>
      L.map(g => {
        g = g.index ? g.toNonIndexed() : g;
        return g;
      });
    add(new T.Mesh(mergeGeometries(uvo(wl)), shop), 1, 1);
    add(new T.Mesh(mergeGeometries(uvo(dk)), deckM), 1, 1);
    add(new T.Mesh(mergeGeometries(uvo(rp)), rampM), 1, 1);
    add(
      new T.Mesh(
        mergeGeometries(fr.map(nb)),
        fx(new T.MeshStandardMaterial({ color: 0x39424b, roughness: 0.5, metalness: 0.5, side: 2 }), { key: 'std' }),
      ),
      1,
      1,
    );
    add(new T.Mesh(mergeGeometries(mt_), VM), 1, 1);
    const pg = new T.BoxGeometry(4.4, 5.6, 0.05).translate(0, 2.9, 0),
      pm = fx(
        new T.MeshPhysicalMaterial({
          color: 0x30464c,
          transparent: true,
          opacity: 0.2,
          roughness: 0.05,
          metalness: 0,
          envMapIntensity: 0.55,
          depthWrite: false,
          side: 2,
        }),
        { key: 'std' },
      ),
      po = new T.InstancedMesh(pg, pm, panes.length);
    panes.forEach((p, i) => {
      p.i = i;
      po.setMatrixAt(i, p.m);
    });
    po.frustumCulled = false;
    po.layers.set(2);
    po.renderOrder = 5;
    S.add(po);
    panes.o = po;
  }
  {
    const L = [],
      fr = [];
    boards.forEach(([x, y, z, ry, w, h, k]) => {
      const m = mt(x, y, z, ry, 1, 1, 1);
      L.push(adQ(w, h, k, m.clone().multiply(M4.makeTranslation(0, 0, 0.12))));
      fr.push(col(B(w + 0.4, h + 0.4, 0.2), 0x1d2023).applyMatrix4(m));
    });
    if (L.length) {
      add(new T.Mesh(mergeGeometries(L), adM), 1, 1);
      add(new T.Mesh(mergeGeometries(fr), VM), 1, 1);
    }
  }
  const crack = p => {
      p.off = 1;
      panes.o.setMatrixAt(p.i, new T.Matrix4().makeScale(0, 0, 0));
      panes.o.instanceMatrix.needsUpdate = true;
    },
    glaze = () => {
      for (const p of panes)
        if (p.off) {
          p.off = 0;
          panes.o.setMatrixAt(p.i, p.m);
        }
      panes.o.instanceMatrix.needsUpdate = true;
    };
  await pause();
  // ---------- вдоль дороги: фонари, деревья, ограждения, мебель
  const posts = [],
    trees = [],
    bench = [],
    stops = [],
    park_ = [],
    lampP = [];
  const urb = k => /^(down|biz|mid|mid2|old|neon|shop|stad|sleep|uni|tech|sea)$/.test(k);
  const clear = (x, z, r) => {
      const q = G.locB(x, z);
      return !(q.b && q.a < q.b.w + r + 0.4) && !G.push(x, z, r, 0);
    },
    onR = s =>
      trk.ramps.some(r => {
        const g = s - r.s;
        return g > -6 && g < r.L + 6;
      });
  const atS = (s, d, dy = 0, ry = 0) => {
    const i = s / ds,
      p = pt(Math.round(i), d);
    return new T.Matrix4().compose(
      V(p[0], G.gy(p[0], p[1]) + dy, p[1]),
      new T.Quaternion().setFromAxisAngle(Y, yw(Math.round(i)) + ry),
      one,
    );
  };
  for (let k = -2; k * 40 < trk.L - 110; k++) {
    const s = k * 40,
      sd = ((k % 2) + 2) % 2 ? -1 : 1,
      i = Math.round(s / ds),
      z = zn(i);
    if ((z == 'tunnel' && s > G.TA - 6 && s < G.TB + 6) || G.inGal(s, 14)) continue;
    const d = sd * (z == 'park' || z == 'forest' ? 13.6 : 12.8),
      p = pt(i, d);
    if (clear(p[0], p[1], 0.2)) lampP.push(Object.assign(atS(s, d, 0, sd > 0 ? Math.PI : 0), { k }));
  }
  {
    const arm = mergeGeometries([
      col(cy(0.075, 0.12, 8.6, 10, 0, 4.3, 0), 0x2b2f33),
      col(cy(0.17, 0.22, 0.95, 12, 0, 0.47, 0), 0x24282b),
      col(cy(0.26, 0.3, 0.1, 12, 0, 0.05, 0), 0x1d2023),
      col(cy(0.24, 0.24, 0.05, 12, 0, 0.98, 0), 0x3b4146),
      col(B(0.16, 0.34, 0.03, 0, 0.62, -0.2), 0x3b4146),
      col(cy(0.115, 0.115, 0.05, 10, 0, 3.2, 0), 0x3b4146),
      col(cy(0.105, 0.105, 0.05, 10, 0, 5.6, 0), 0x3b4146),
      col(B(0.06, 0.05, 0.72, 0, 5.55, -0.42), 0x2b2f33),
      col(B(0.06, 0.05, 0.72, 0, 3.55, -0.42), 0x2b2f33),
      col(cy(0.09, 0.06, 0.14, 8, 0, 8.66, 0), 0x3b4146),
      col(new T.TorusGeometry(1.6, 0.055, 6, 10, Math.PI / 2).rotateZ(Math.PI / 2).translate(1.6, 8.4, 0), 0x2b2f33),
      col(B(4.4, 0.1, 0.1, 3.8, 9.98, 0), 0x2b2f33),
      col(B(1.25, 0.16, 0.42, 5.6, 9.93, 0), 0x34393d),
    ]);
    {
      const by = new Map();
      lampP.forEach((m, i) => {
        const k = Math.floor(m.elements[12] / 130) + ',' + Math.floor(m.elements[14] / 130);
        (by.get(k) || by.set(k, []).get(k)).push(m);
      });
      for (const L of by.values()) {
        const o = new T.InstancedMesh(arm, VMm, L.length);
        let X = 0,
          Z = 0;
        L.forEach((m, j) => {
          o.setMatrixAt(j, m);
          X += m.elements[12];
          Z += m.elements[14];
          posts.push({ x: m.elements[12], z: m.elements[14], r: 0.2, k: 'lamp', o, j, m });
        });
        o.computeBoundingSphere();
        add(o, 1, 1);
        o.layers.set(2);
        cells.push([o, X / L.length, Z / L.length, 520]);
      }
    }
    const hm = glow(0xffc98a, 1);
    const lh = inst(new T.BoxGeometry(1.05, 0.03, 0.34).translate(5.6, 9.84, 0), hm, lampP, 0, 0);
    // конус света под фонарём
    const cg = new T.CylinderGeometry(0.35, 3.4, 8.8, 14, 1, true).translate(5.6, 5.4, 0);
    const cm = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: 2,
      blending: T.AdditiveBlending,
      uniforms: { n: U.night },
      vertexShader:
        'varying float y;varying float r;void main(){y=(position.y-1.)/8.8;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);vec3 nn=normalize(normalMatrix*mat3(instanceMatrix)*normal);r=abs(dot(nn,normalize(p.xyz)));gl_Position=projectionMatrix*p;}',
      fragmentShader:
        'uniform float n;varying float y,r;void main(){gl_FragColor=vec4(vec3(1.,.68,.36)*pow(clamp(y,0.,1.),2.2)*r*r*.16*n,1.);}',
    });
    const cn = inst(cg, cm, lampP, 0, 0);
    cn.layers.set(2);
    cn.renderOrder = 6;
    S.userData.cone = cn;
    lampP.forEach((m, i) => posts[i] && 0);
    {
      const q = new T.PlaneGeometry(1, 1);
      const hm = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { n: U.night },
        vertexShader:
          'varying vec2 q;varying float f;void main(){q=uv*2.-1.;vec4 c=modelViewMatrix*instanceMatrix*vec4(5.6,9.8,0.,1.);float d=-c.z;f=smoothstep(260.,60.,d)*smoothstep(3.,14.,d);c.xy+=position.xy*vec2(5.2,3.4);c.z+=.6;gl_Position=projectionMatrix*c;}',
        fragmentShader:
          'uniform float n;varying vec2 q;varying float f;void main(){float r=length(q);float a=pow(max(1.-r,0.),2.6)*.34+pow(max(1.-r*3.2,0.),2.)*.9;gl_FragColor=vec4(vec3(1.,.70,.40)*a*n*f,1.);}',
      });
      const ho = inst(q, hm, lampP, 0, 0);
      ho.layers.set(2);
      ho.renderOrder = 6;
      ho.frustumCulled = false;
      S.userData.halo = ho;
    }
    const at_ = new Map(lampP.map((m, i) => [m, i])),
      dl = uL.uDl.value,
      dead = new Set(), // сбитые фонари: сколько угодно, а шейдер дороги знает шесть ближайших к камере
      dim = (k, off) => {
        if (off) dead.add(k);
        else dead.delete(k);
        lampT = 0;
      },
      byK = new Map(lampP.map(m => [m.k, V(5.6, 9.7, 0).applyMatrix4(m)]));
    let lampT = 0;
    // восемь ближайших горящих фонарей для света в воздухе (Post.air) и шесть ближайших погасших для пятен на дороге
    S.userData.lamps = cam => {
      const k0 = U.rdP.value.w / 40,
        A = U.lA.value;
      if (--lampT <= 0) {
        lampT = 12;
        const L = [...dead].sort((a, b) => Math.abs(a - k0) - Math.abs(b - k0));
        for (let i = 0; i < 6; i++) dl[i] = L[i] ?? 1e6;
      }
      U.lK = 1;
      const q0 = Math.round(k0);
      for (let i = 0; i < 8; i++) {
        const q = q0 + (i & 1 ? (i + 1) >> 1 : -(i >> 1)), // 0, 1, -1, 2, -2, 3, -3, 4
          p = dead.has(q) ? null : byK.get(q);
        if (p) A[i].set(p.x - cam.x, p.y - cam.y, p.z - cam.z, 1);
        else A[i].w = 0;
      }
    };
    for (const p of posts) {
      const i = at_.get(p.m);
      // плафон, конус света и ореол гаснут, когда фонарь сбит
      solid.push((p.q = { k: 'lamp', m: p.m, ref: [p.o, p.j], off: [lh, cn, S.userData.halo].map(o => [o, i]), cb: off => dim(p.m.k, off) }));
    }
  }
  // флаги на фонарях
  {
    const ft = A.adsF,
      fm = fx(new T.MeshStandardMaterial({ map: ft, side: 2, roughness: 0.9 }), { key: 'std' });
    // флаг падает вместе со своим фонарём, поэтому у каждого своё место в сетке
    for (let k = 0; k < 4; k++) {
      const g = new T.PlaneGeometry(0.66, 1.92, 3, 1).rotateY(Math.PI / 2).translate(0, 4.55, -0.45),
        u = g.attributes.uv,
        L = lampP.filter((_, i) => i % 3 == 0 && ((i / 3) | 0) % 4 == k);
      for (let q = 0; q < u.count; q++) u.setX(q, (k + 0.03 + u.getX(q) * 0.94) / 4);
      const o = inst(g, fm, L);
      L.forEach((m, i) => (posts.find(p => p.m === m).q.ref.more = [[o, i]]));
    }
  }
  for (let s = 18; s < trk.L - 30; s += 6.5) {
    const i = Math.round(s / ds),
      k = zn(i);
    if (!urb(k) || G.inGal(s, 9)) continue;
    for (const sd of [1, -1]) {
      const r = R(),
        p = pt(i, sd * 13.7);
      if (
        ((s / 6.5) | 0) % 2 &&
        R() < (k == 'old' ? 0.35 : k == 'neon' ? 0.3 : 0.66) &&
        clear(p[0], p[1], 0.4) &&
        !lampP.some(m => Math.abs(m.elements[12] - p[0]) + Math.abs(m.elements[14] - p[1]) < 3.4)
      ) {
        const e = { x: p[0], z: p[1], k: (R() * 3) | 0, s: 0.5 + R() * 0.24, r: R() * 6.28, t: R() * 0.55, y: G.gy(p[0], p[1]) - 0.05 };
        trees.push(e);
        posts.push({ x: p[0], z: p[1], r: 0.18, k: 'tree', e });
      } else if (r < 0.13) {
        const q = pt(i, sd * 15.7);
        if (clear(q[0], q[1], 0.8)) bench.push(atS(s, sd * 15.7, 0, sd > 0 ? -Math.PI / 2 : Math.PI / 2));
      } else if (r > 0.965) {
        const q = pt(i, sd * 14.9);
        if (clear(q[0], q[1], 1.8)) stops.push(atS(s, sd * 15, 0, sd > 0 ? -Math.PI / 2 : Math.PI / 2));
      }
    }
  }
  for (const t of G.trees) {
    const e = G.loc(t.x, t.z),
      tu = e.a < 200 && zn(e.i) == 'tunnel';
    trees.push({
      x: t.x,
      z: t.z,
      k: (R() * 4) | 0,
      s: (t.f ? 0.78 : 0.62) + R() * 0.45,
      r: R() * 6.28,
      t: R() * 0.6,
      y: (e.a < 20 && !tu ? G.base(t.x, t.z) : G.terr(t.x, t.z)) - 0.25,
    });
  }
  // дворы за домами: деревья между корпусами
  if (!Q.lo)
    for (let s = 20; s < trk.L - 20; s += 11)
      for (const sd of [1, -1]) {
        const i = Math.round(s / ds),
          k = zn(i);
        if (!urb(k) || RQ() < 0.35) continue;
        const p = pt(i, sd * (G.wl[WI(i)] + 24 + RQ() * 46));
        if (!G.free_(G.cor(p[0], p[1], 3.4, 3.4, 0), 6)) continue;
        trees.push({ x: p[0], z: p[1], k: (RQ() * 4) | 0, s: 0.55 + RQ() * 0.4, r: RQ() * 6.28, t: RQ() * 0.6, y: G.terr(p[0], p[1]) - 0.25 });
      }
  {
    const cv = [2, 2, 3, 3];
    /* дальний лес на холмах */ if (!Q.lo)
      for (let q = 0; q < 1300; q++) {
        const x = -1700 + RQ() * 3500,
          z = -2050 + RQ() * 900,
          y = G.terr(x, z);
        if (y < 0 || G.loc(x, z).a < 70 || G.locB(x, z).a < 40) continue;
        trees.push({ x, z, k: (RQ() * 4) | 0, s: 0.85 + RQ() * 0.6, r: RQ() * 6.28, t: RQ() * 0.6, y: y - 0.3 });
      }
  }
  // поля у шоссе и деревни: межи с кустами уходят от дороги вглубь, между ними редкие кусты. Издали это картинки, цена как у дальних деревьев
  if (!LITE) {
    const f = rng(4127),
      put = (i, d, s) => {
        const p = pt(i, d),
          y = G.terr(p[0], p[1]);
        if (y < 0.3 || G.loc(p[0], p[1]).a < 34 || G.locB(p[0], p[1]).a < 24 || !G.free_(G.cor(p[0], p[1], 2, 2, 0), 5)) return;
        trees.push({ x: p[0], z: p[1], k: (f() * 4) | 0, s, r: f() * 6.28, t: f() * 0.6, y: y - 5.2 * s });
      };
    for (let s = 30; s < trk.L - 30; s += 9) {
      const i = Math.round(s / ds);
      if (!/^(hwy|vill|air|uni)$/.test(zn(i))) continue;
      for (const sd of [1, -1]) {
        if (((s / 9) | 0) % 13 == (sd > 0 ? 3 : 9)) for (let d = 40; d < 230; d += 3.2 + f() * 3) put(WI(i + Math.round(((d - 40) * 0.22 + (f() - 0.5) * 2) / ds)), sd * d, 0.2 + f() * f() * 0.34);
        if (f() < 0.55) put(i, sd * (38 + f() * 170), 0.16 + f() * 0.16);
      }
    }
  }
  const bn = mergeGeometries([
    col(B(1.9, 0.07, 0.42, 0, 0.46, 0), 0x7a5230),
    col(B(1.9, 0.34, 0.05, 0, 0.78, -0.2), 0x7a5230),
    col(B(0.07, 0.46, 0.4, -0.75, 0.23, 0), 0x24282b),
    col(B(0.07, 0.46, 0.4, 0.75, 0.23, 0), 0x24282b),
  ]);
  sol('ben', bench, split(bn, VM, bench, 220));
  const sp = mergeGeometries([
    col(B(4.6, 0.12, 1.7, 0, 2.6, 0), 0x2b3035),
    col(B(0.1, 2.6, 0.1, -2.2, 1.3, -0.75), 0x2b3035),
    col(B(0.1, 2.6, 0.1, 2.2, 1.3, -0.75), 0x2b3035),
    col(B(4.3, 1.9, 0.04, 0, 1.35, -0.78), 0x6d8791),
    col(B(2.6, 0.08, 0.4, -0.4, 0.5, -0.5), 0x3a3f44),
    col(B(0.12, 2.5, 1.5, 2.24, 1.25, 0), 0x1d2023),
  ]);
  {
    const o = inst(sp, vm({ roughness: 0.3 }), stops);
    sol(
      'stop',
      stops,
      stops.map((_, i) => [o, i]),
    );
  }
  // афиша на остановке улетает вместе с ней
  stops.forEach((m, k) => {
    const o = add(new T.Mesh(adQ(1.3, 2, k, m.clone().multiply(new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(2.32, 1.35, 0))), adM), 0, 1);
    solid.find(s => s.k == 'stop' && s.ref[1] == k).ref.more = [[o]];
  });
  // ограждение по краю: своё в каждом районе, в домах его нет
  const FK = [new Uint8Array(N), new Uint8Array(N)],
    FN_ = ['par', 'steel', 'hedge', 'guard', 'wood', 'wall', 'block', 'noise', 'hoard', 'lux'],
    CUT = [], // секции вдоль коротких путей: путь, сторона, по порядку
    COV = [], // где край дороги это стена дома, а не ограда
    HW = [], // стены домов у края: прямая для каждых двух метров
    PLAN_ = { down: 1, biz: 1, shop: 1, tech: 1, neon: 1, sea: 1, mid: 1, mid2: 1 },
    SEC = [[], []], // секции ограды по четыре метра: слева и справа, номер по длине дороги
    tie = (L, refs) => L.forEach((M, i) => M.at && (M.at.ref ? (M.at.ref.more ||= []).push(refs[i]) : (M.at.ref = refs[i])));
  {
    const cov = [new Uint8Array(N), new Uint8Array(N)];
    COV.push(...cov);
    for (const l of G.lots) {
      if (l.inner) continue;
      const a = Math.round(l.s / ds),
        n = Math.ceil(l.w / ds);
      for (let k = -1; k <= n; k++) cov[l.sd > 0 ? 0 : 1][WI(a + k)] = 1;
    }
    const L = 4.06,
      U = { pan: [], par: [], steel: [], hedge: [], guard: [], wood: [], wall: [], block: [], noise: [], hoard: [], noiseT: [], hoardG: [], hoardB: [], hoardR: [], net: [], forge: [], pil: [], po2: [], lux: [] },
      // насколько дальше края отодвинута середина секции, чтобы её лицо было вплотную к борту машины, но не заходило в проезд
      OF = { par: 0.24, steel: 0.13, hedge: 0.42, guard: 0.17, wood: 0.17, wall: 0.17, block: 0.27, noise: 0.23, hoard: 0.03, lux: 0.2 },
      KT = {
        down: 'hoard',
        biz: 'hoard',
        mid: 'wall',
        mid2: 'hedge',
        old: 'wall',
        neon: 'hoard',
        sea: 'hoard',
        park: 'hedge',
        forest: 'guard',
        vill: 'wood',
        works: 'wall',
        port: 'block',
        hwy: 'noise',
        bridge: 'steel',
        bridge2: 'steel',
        tunnel: 'guard',
        shop: 'hoard',
        stad: 'hedge',
        sleep: 'wall',
        uni: 'hedge',
        air: 'block',
        tech: 'hoard',
      };
    // секция между точками a и b [x, z, высота]. sd: по какую сторону дорога, k: вид для физики, view: как выглядит
    const lay = (a, b, sd, k, view, o) => {
      const f = V(b[0] - a[0], b[2] - a[2], b[1] - a[1]),
        l = f.length();
      f.normalize();
      const x = new T.Vector3().crossVectors(Y, f).normalize(),
        u = new T.Vector3().crossVectors(f, x),
        M = new T.Matrix4().makeBasis(x.multiplyScalar(sd), u, f.multiplyScalar((sd * l) / L)); // лицом к дороге с обеих сторон
      M.setPosition((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, (a[1] + b[1]) / 2);
      M.at = { k, m: M, ...o };
      U[view].push(M);
      return M.at;
    };
    // край трассы и края коротких путей вместе одна линия: там, где они пересекаются, одна ограда кончается и сразу начинается другая
    const half = (f, lo, hi) => {
      // где f меняет знак между lo и hi
      const s0 = f(lo) > 0;
      for (let q = 0; q < 14; q++) {
        const m = (lo + hi) / 2;
        f(m) > 0 == s0 ? (lo = m) : (hi = m);
      }
      return (lo + hi) / 2;
    };
    const RUNS = [], // участки, где край это дома
      CC = cov.map(c => {
        // просвет до двенадцати метров между домами тоже их участок: решётка идёт от стены до стены
        const n = (N + 1) >> 1,
          o = Uint8Array.from({ length: n }, (_, k) => +!!(c[k * 2] && c[WI(k * 2 + 1)]));
        for (let k = 1; k < n; k++)
          if (!o[k] && o[k - 1]) {
            let q = k;
            while (q < n && q < k + 4 && !o[q]) q++;
            if (q < n && o[q] && q <= k + 3) o.fill(1, k, q);
          }
        return o;
      });
    for (const sd of [1, -1])
      for (let i = 0; i < N; i += 2) {
        const k = zn(i),
          s = i * ds;
        const in_ = s => (s > G.TA - 3 && s < G.TB + 1 && zn(Math.round(s / ds)) == 'tunnel') || G.inGal(s, 0);
        let v0 = 0; // после тоннеля и галереи ограда начинается сразу от их стены
        if ((k == 'tunnel' && s > G.TA - 3 && s < G.TB + 3) || G.inGal(s, 1)) {
          while (v0 < 1 && in_(s + v0 * 2 * ds)) v0 += 0.05;
          if (v0 > 0.95) continue;
        } else if (CC[sd > 0 ? 0 : 1][i >> 1]) {
          (RUNS[sd > 0 ? 0 : 1] ||= []).push(i);
          continue;
        }
        const j = WI(i + 1),
          t0 = k == 'sea' && sd > 0 ? 'par' : KT[k],
          [t, view] = RICH ? vary(t0, k, s, sd) : [t0, t0], // вид для физики и то, как он выглядит
          d = sd * (G.wl[j] + (OF[t] || 0.3)),
          // концы соседних секций сходятся в одной точке, даже где улица сужается; внутрь проезда хорда не заходит
          nd = e => (RICH ? sd * (Math.max(G.wl[WI(e - 1)], G.wl[WI(e)], G.wl[WI(e + 1)]) + (OF[t] || 0.3)) : d),
          a = pt(i, nd(i)),
          b = pt(i + 2, nd(i + 2)),
          at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)],
          out = t => {
            const p = at(t),
              q = G.locB(p[0], p[1]);
            return q.b && q.a < 1e7 ? q.a - q.b.w - 0.1 : 1;
          };
        let u0 = 0,
          u1 = 1;
        const o0 = out(0) > 0,
          o1 = out(1) > 0;
        if (!o0 && !o1) continue;
        if (!o0) u0 = half(out, 0, 1);
        if (!o1) u1 = half(out, 0, 1);
        u0 = Math.max(u0, v0);
        if (u1 - u0 < 0.03) continue;
        const A_ = at(u0),
          B_ = at(u1);
        A_[2] = G.base(A_[0], A_[1]) + 0.1;
        B_[2] = G.base(B_[0], B_[1]) + 0.1;
        SEC[sd > 0 ? 0 : 1][i >> 1] = lay(A_, B_, sd, t, view, { i, cl: LUMP[view] });
        FK[sd > 0 ? 0 : 1][i] = FK[sd > 0 ? 0 : 1][j] = FN_.indexOf(t) + 1;
      }
    // у домов край ровно там, где стоит стена, а не по линии тротуара; просветы между домами закрыты решёткой
    {
      const LA = G.lots.filter(l => !l.inner).map(l => [l.x, l.z, G.cor(l.x, l.z, l.w, l.d, l.ry)]),
        PRO = 0.24, // насколько цоколь и витрина выступают из стены
        at = (u, sd, h) => {
          // точка у края: u место в узлах дороги, h сколько от края наружу
          const i = Math.floor(u),
            t = u - i,
            a = WI(i),
            b = WI(i + 1),
            w = lerp(G.wl[a], G.wl[b], t) + h,
            tx = lerp(G.tx[a], G.tx[b], t),
            tz = lerp(G.tz[a], G.tz[b], t);
          return [lerp(G.x[a], G.x[b], t) + tz * sd * w, lerp(G.z[a], G.z[b], t) - tx * sd * w, tz * sd, -tx * sd];
        },
        fac = (u, sd) => {
          // сколько от края до стены дома; null: стены тут нет
          const [x, z, dx, dz] = at(u, sd, -1);
          let b = 9;
          for (const [X, Z, P] of LR) {
            if (Math.abs(X - x) + Math.abs(Z - z) > 110) continue;
            for (let k = 0; k < 4; k++) {
              const p = P[k],
                q = P[(k + 1) & 3],
                ex = q[0] - p[0],
                ez = q[1] - p[1],
                D = dx * ez - dz * ex;
              if (Math.abs(D) < 1e-6) continue;
              const t = ((p[0] - x) * ez - (p[1] - z) * ex) / D,
                v = ((p[0] - x) * dz - (p[1] - z) * dx) / D;
              if (t > 0 && t < b && v >= 0 && v <= 1) b = t;
            }
          }
          return b < 4.2 ? b - 1 : null;
        },
        road = (u, sd) => {
          const p = at(u, sd, 0.4),
            q = G.locB(p[0], p[1]);
          return q.b && q.a < q.b.w + 0.1;
        };
      let LR = LA;
      HW.push([], []);
      for (const sd of [1, -1]) {
        const o = sd > 0 ? 0 : 1,
          L_ = RUNS[o] || [];
        for (let a = 0, b; a < L_.length; a = b) {
          for (b = a + 1; b < L_.length && L_[b] == L_[b - 1] + 2; ) b++;
          const u0 = L_[a],
            u1 = L_[b - 1] + 2,
            open = [],
            m = WI((u0 + u1) >> 1),
            far = 120 + (u1 - u0) * ds * 0.5;
          LR = LA.filter(q => Math.abs(q[0] - G.x[m]) + Math.abs(q[1] - G.z[m]) < far * 1.5);
          let g0 = null;
          for (let u = u0; u <= u1 + 1e-6; u += 0.125) {
            const no = fac(u, sd) == null;
            if (no && g0 == null) g0 = u;
            if ((!no || u + 0.125 > u1 + 1e-6) && g0 != null) {
              const fine = (lo, hi, s) => {
                  for (let q = 0; q < 8; q++) {
                    const m = (lo + hi) / 2;
                    (fac(m, sd) == null) == s ? (lo = m) : (hi = m);
                  }
                  return (lo + hi) / 2;
                },
                A_ = g0 > u0 ? fine(g0 - 0.125, g0, false) : g0,
                B_ = no ? u1 : fine(u - 0.125, u, true);
              if ((B_ - A_) * ds > 0.25) {
                // там, где дома кончаются, решётка сходится с обычной оградой
                const near = (u, k) => Math.min(1.6, ...[0.03, 0.1, 0.2, 0.3].map(q => fac(u + q * k, sd) ?? 9)); // лицо крайнего дома, а не его боковая стена
                open.push([A_, B_, A_ < u0 + 0.02 ? 0.2 : near(A_, -1), B_ > u1 - 0.02 ? 0.2 : near(B_, 1)]);
              }
              g0 = null;
            }
          }
          const pl = []; // узел, сколько от края до стены в начале и в конце
          for (let i = u0; i < u1; i += 2) {
            const k = zn(i),
              c = i >> 1;
            for (const [A_, B_, hA, hB] of open) {
              let p = Math.max(A_, i),
                q = Math.min(B_, i + 2);
              if (q - p < 0.02) continue;
              // короткий путь выходит сюда: его проезд не загораживаем
              while (p < q && road(p, sd)) p += 0.05;
              while (q > p && road(q, sd)) q -= 0.05;
              if (q - p < 0.02) continue;
              const h = u => lerp(hA, hB, (u - A_) / (B_ - A_ || 1)),
                a = at(p, sd, h(p)),
                b = at(q, sd, h(q)),
                [t, view] = !RICH || PLAN_[k] ? ['lux', 'lux'] : ['wall', 'forge'];
              a[2] = G.base(a[0], a[1]) + 0.1;
              b[2] = G.base(b[0], b[1]) + 0.1;
              const S_ = lay(a, b, sd, t, view, { i, cl: LUMP[view], g0: p, g1: q });
              if (SEC[o][c]) S_.alt = SEC[o][c]; // два просвета в одном отрезке
              SEC[o][c] = S_;
              for (const n of [i, i + 1]) if (n > p - 0.5 && n < q + 0.5) FK[o][WI(n)] = FN_.indexOf(t) + 1;
            }
            // сплошная стена: прямая вдоль неё на каждые два метра, нигде не глубже самой стены
            for (const n of [i, i + 1]) {
              const H_ = [0.01, 0.25, 0.5, 0.75, 0.99].map(t => fac(n + t, sd));
              let h0 = H_.find(h => h != null);
              if (h0 == null) continue;
              let h1 = H_.findLast(h => h != null);
              if (Math.abs(h1 - h0) > 0.35) h0 = h1 = Math.min(h0, h1); // уступ между домами: держим по тому, что ближе
              const ov = Math.max(0, ...H_.map((h, q) => (h == null ? 0 : lerp(h0, h1, q / 4) - h))) + PRO;
              pl.push([n, h0 - ov, h1 - ov]);
            }
          }
          // на уступах стена для машины идёт наискось: углом дома её не цепляет
          const face = (n, u) => {
            for (const [A_, B_, hA, hB] of open) if (u >= A_ - 0.03 && u <= B_ + 0.03) return lerp(hA, hB, (u - A_) / (B_ - A_ || 1)) - 0.17;
            return n < u0 || n >= u1 ? 0.03 : 9;
          };
          pl.forEach((p, q) => {
            const n = p[0],
              A_ = pl[q - 1]?.[0] == n - 1 ? pl[q - 1][3] : face(n - 1, n),
              B_ = pl[q + 1]?.[0] == n + 1 ? pl[q + 1][1] : face(n + 1, n + 1);
            p[3] = p[2]; // свой конец до сглаживания
            const a = at(n, sd, Math.min(p[1], A_)),
              b = at(n + 1, sd, Math.min(p[2], B_)),
              l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            HW[o][WI(n)] = { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, ox: ((b[1] - a[1]) / l) * sd, oz: (-(b[0] - a[0]) / l) * sd };
          });
        }
      }
    }
    for (const b of G.BR) {
      const e2 = [];
      CUT.push(e2);
      for (const e of [1, -1]) {
        const Ls = [],
          w = b.w + 0.17, // лицо ограды ровно на краю, который держит машину
          P = u => {
            const f = Math.max(0, Math.min(b.n - 1e-3, u / b.st)),
              k = Math.floor(f),
              t = f - k,
              p = b.pts[k],
              q = b.pts[k + 1] || p,
              tx = lerp(p.t[0], q.t[0], t),
              tz = lerp(p.t[1], q.t[1], t);
            return [lerp(p[0], q[0], t) + tz * w * e, lerp(p[1], q[1], t) - tx * w * e, lerp(p.y, q.y, t) + 0.05 + (b.roof ? b.h(u) : 0)];
          },
          out = u => {
            const p = P(u),
              m = G.loc(p[0], p[1]),
              r = m.a > 1e8 ? 1 : m.a - G.wl[m.i] - 0.1,
              q = G.locB(p[0], p[1]);
            return q.b && q.b !== b && q.a < 1e7 ? Math.min(r, q.a - q.b.w - 0.1) : r; // два пути сходятся: ограды между ними нет
          },
          stop = b.roof ? [b.r0, b.r1, b.r2] : [b.r1, b.r2],
          put = (u0, u1) => {
            const n = Math.max(1, Math.round((u1 - u0) / 4));
            for (let q = 0; q < n; q++) {
              const a = u0 + ((u1 - u0) * q) / n,
                c = u0 + ((u1 - u0) * (q + 1)) / n;
              Ls.push(lay(P(a + 1e-3), P(c - 1e-3), e, 'lux', 'lux', { u0: a, u1: c, cut: 1 }));
            }
          };
        let a = null;
        for (let u = 0; u <= b.L; u += 0.5) {
          const on = out(u) > 0;
          if (on && a == null) a = u > 0 ? half(out, u - 0.5, u) : 0;
          if ((!on || u + 0.5 > b.L) && a != null) {
            const z = on ? b.L : half(out, u - 0.5, u),
              S_ = [a, ...stop.filter(q => q > a + 0.2 && q < z - 0.2), z];
            for (let q = 0; q < S_.length - 1; q++) if (S_[q + 1] - S_[q] > 0.15 && !(!b.roof && S_[q] >= b.r1 - 0.01 && S_[q + 1] <= b.r2 + 0.01)) put(S_[q], S_[q + 1]); // внутри дома свои стены
            a = null;
          }
        }
        e2.push(Ls);
      }
    }
    // коробка, разбитая по длине: тогда железо гнётся плавно, а не ломается пополам
    const B2 = (w, h, d, x, y, z, n = 10) => new T.BoxGeometry(w, h, d, 1, 1, n).translate(x, y, z),
      // профиль, вытянутый вдоль дороги: волна отбойника, трубы перил
      ext = (P, c, n = 10, shut = 0) => {
        const V_ = [],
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
            V_.push(p[0], p[1], (q / n - 0.5) * (L + 0.02));
            Nn.push(e[0], e[1], 0);
          }
        for (let q = 0; q < n; q++)
          for (let i = 0; i < K - 1; i++) {
            const o = q * K + i;
            I.push(o, o + 1, o + K, o + 1, o + K + 1, o + K);
          }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(V_, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3));
        g.setIndex(I);
        return col(g, c);
      },
      tube = (x, y, r_, c, n = 9) =>
        ext(
          Array.from({ length: 9 }, (_, i) => [x + Math.cos((i / 9) * 6.2832) * r_, y + Math.sin((i / 9) * 6.2832) * r_]),
          c,
          n,
          1,
        ),
      // волна отбойника: лицо к дороге, спинка с другой стороны
      wave = [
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
      ],
      lr = rng(5);
    const SH = {
        steel: [
          col(B2(0.3, 0.26, L, 0.1, 0.13, 0), 0x8d9296),
          tube(0.02, 0.5, 0.034, 0xb9bfc4),
          tube(0.02, 0.76, 0.034, 0xb9bfc4),
          tube(0.03, 1.14, 0.058, 0xc9ced2),
          ...[-1.52, 0.5].flatMap(z => [col(B(0.05, 1.1, 0.13, 0.09, 0.62, z), 0x6f777d), col(B(0.13, 0.03, 0.2, 0.09, 0.27, z), 0x5d656b)]),
        ],
        par: [
          col(B2(0.42, 0.62, L, 0.1, 0.31, 0, 2), 0xd9cdb8),
          col(B2(0.52, 0.1, L, 0.1, 0.66, 0, 2), 0xe9dfcd),
          tube(0.1, 1.1, 0.045, 0xf2efe8, 3),
          ...[-1.5, -0.5, 0.5, 1.5].map(z => col(cy(0.028, 0.028, 0.42, 7, 0.1, 0.9, z), 0xf2efe8)),
        ],
        guard: [
          ext(wave, 0xb9bfc4, 12),
          ext([...wave].reverse().map(p => [p[0] + 0.007, p[1]]), 0x8f979c, 12),
          ...[-1, 1].flatMap(z => [
            col(B(0.012, 0.92, 0.12, 0.05, 0.42, z), 0x7c858b),
            col(B(0.09, 0.92, 0.012, 0.095, 0.42, z - 0.055), 0x7c858b),
            col(B(0.09, 0.92, 0.012, 0.095, 0.42, z + 0.055), 0x6c757b),
            col(B(0.06, 0.2, 0.07, 0.015, 0.674, z), 0x8a9297),
            col(cy(0.018, 0.018, 0.02, 6).rotateZ(Math.PI / 2).translate(-0.034, 0.674, z), 0x5c6469),
          ]),
          col(B(0.014, 0.07, 0.11, -0.036, 0.674, 1.5), 0xe0541a),
        ],
        wood: [
          ...[0.42, 0.78].map((y, i) => col(B2(0.16, 0.28, L, -0.05, y, 0, 8), [0x7c5833, 0x86603a][i])),
          ...[-1.0, 1.0].map(z => col(B(0.2, 1.02, 0.2, 0.13, 0.5, z), 0x64442a)),
        ],
        wall: [
          col(B(0.34, 2.5, L, 0.15, 1.25, 0), 0x8d5a42),
          col(B(0.46, 0.16, L, 0.15, 2.56, 0), 0xb9af9e),
          col(B(0.44, 0.5, L, 0.13, 0.25, 0), 0x837c70),
          col(B(0.46, 2.7, 0.42, 0.15, 1.35, -1.8), 0x93644c),
        ],
        // бетонный блок: скошенная подошва, на торцах полосы
        block: [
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
          ...[-1.5, -0.5, 0.5, 1.5].map((z, k) => col(B(0.27, 0.2, 0.98, 0.05, 0.93, z), k % 2 ? 0xa8281d : 0xd8d4ca)),
        ],
        noise: [
          col(B(0.5, 0.6, L, 0.1, 0.3, 0), 0x6f6c66),
          ...[0, 1, 2].map(k => col(B2(0.12, 0.98, L * 0.97, 0.1, 1.1 + k, 0, 8), k == 2 ? 0x5f7078 : [0x47534e, 0x515e58][k])),
          col(B(0.24, 4, 0.24, 0.1, 2, -1.95), 0x4c545a),
        ],
        // чёрный цоколь с латунной полосой и перила: центр города и короткие пути
        lux: [
          col(B(0.36, 0.62, L, 0.03, 0.31, 0), 0x1b1d21),
          col(B(0.02, 0.05, L, -0.155, 0.5, 0), 0xd8a850),
          tube(0.03, 0.92, 0.03, 0xc9a25a, 2),
          tube(0.03, 1.24, 0.05, 0xd8b068, 2),
          ...[-1.35, 0, 1.35].map(z => col(B(0.06, 0.66, 0.08, 0.03, 0.92, z), 0x9a7a3c)),
        ],
        hoard: [
          col(B2(0.05, 2.5, 1.98, 0.09, 1.32, -1, 7), 0x3f6f98),
          col(B2(0.05, 2.5, 1.98, 0.09, 1.32, 1, 7), 0xb9b6ad),
          ...[0.5, 2.1].map(y => col(B2(0.06, 0.08, L, 0.15, y, 0, 8), 0x5a6167)),
          ...[-1.98, 0].map(z => col(B(0.07, 2.66, 0.07, 0.16, 1.33, z), 0x4b5258)),
          col(B(0.5, 0.36, L * 0.9, 0.42, 0.18, 0), 0x9a978e),
        ],
      },
      vf = (p, o) => fenceMat({ vertexColors: true, roughness: 0.62, metalness: 0.15, ...p }, o),
      FM = {
        steel: vf({ roughness: 0.4, metalness: 0.72 }, { key: 'm', col: FCOL.steel }),
        wood: vf({ roughness: 0.82, metalness: 0 }, { key: 'w', bare: 0, col: FCOL.wood, bump: 1 }),
        wall: vf({ roughness: 0.9, metalness: 0 }, { key: 'b', bare: 0, col: FCOL.brick, bump: 1 }),
        block: vf({ roughness: 0.9, metalness: 0 }, { key: 'c', bare: 0, col: FCOL.conc, bump: 1 }),
        noise: vf({ roughness: 0.6, metalness: 0.25 }, { key: 'n', col: FCOL.noise, bump: 1 }),
        hoard: vf({ roughness: 0.55, metalness: 0.2 }, { key: 's', col: FCOL.sheet, bump: 1 }),
      };
    FM.guard = FM.steel;
    FM.lux = FM.steel;
    FM.par = FM.block;
    if (RICH) {
      const F = fences({ L, col, ext, tube, B, B2, cy });
      for (const k in F.SH) ((SH[k] = F.SH[k]), (FM[k] = F.FM[k]));
    }
    for (const k in SH) if (U[k].length) tie(U[k], split(mergeGeometries(SH[k]), FM[k], U[k], /noise|wall|hoard|po2|forge|pil|net/.test(k) ? 620 : 460));
    // живая изгородь: плотная середина и ветки, торчащие во все стороны
    if (U.hedge.length) {
      tie(U.hedge, split(new T.BoxGeometry(0.5, 1.04, L + 0.3, 2, 4, 12).translate(0, 0.52, 0), hedgeMat(A), U.hedge, 460));
      if (!Q.lo) {
        const lv = [];
        for (let q = 0; q < (LITE ? 30 : 76); q++) {
          const g = new T.PlaneGeometry(0.34, 0.34).translate(0, 0.13, 0),
            top = q % 3 == 0,
            sg = q % 2 ? 1 : -1,
            z = (lr() - 0.5) * L;
          g.rotateY(lr() * 6.28).rotateX((lr() - 0.5) * 0.9);
          if (top) g.rotateZ((lr() - 0.5) * 1.1).translate((lr() - 0.5) * 0.4, 0.92 + lr() * 0.06, z);
          else g.rotateZ(-sg * (0.9 + lr() * 0.7)).translate(sg * 0.17, 0.2 + lr() * 0.72, z);
          lv.push(g);
        }
        tie(U.hedge, split(mergeGeometries(lv), leafMat(A), U.hedge, 40, null, 0, 1));
      }
    }
  }
  // из чего край дороги в этом месте: для удара, звука, вмятин и осколков
  const LT = [new Int32Array(N), new Int32Array(N)];
  G.lots.forEach((l, n) => {
    if (l.inner) return;
    const a = Math.round(l.s / ds);
    for (let k = 0; k <= Math.ceil(l.w / ds); k++) LT[l.sd > 0 ? 0 : 1][WI(a + k)] = n + 1;
  });
  const KW = { par: 'conc', steel: 'steel', hedge: 'hedge', guard: 'metal', wood: 'wood', wall: 'brick', block: 'conc', noise: 'noise', hoard: 'sheet', lux: 'conc' },
    GP = { hedge: 0.08 };
  const wallAt = (x, z) => {
    const e = G.loc(x, z),
      i = e.i,
      sd = e.d > 0 ? 0 : 1,
      far = e.a > G.wl[i] + 3.2;
    if (far) return { k: 'conc', gap: 0.1 };
    const t = FN_[FK[sd][i] - 1];
    if (t) return { k: KW[t], gap: GP[t] ?? 0.06 };
    const l = G.lots[LT[sd][i] - 1];
    if (!l) return { k: 'conc', gap: 0.12 };
    const nx = Math.sin(l.ry),
      nz = Math.cos(l.ry),
      o = l.d / 2 + (l.shop ? 0.15 : 0);
    if (l.seg) {
      // лавка закрыта железной шторой: гремит, а не бьётся
      const u = (x - l.x) * nz - (z - l.z) * nx;
      if (l.seg.some(q => q[2] && u > q[0] && u < q[1])) return { k: 'sheet', gap: 0.06 };
    }
    return { k: l.shop ? 'glass' : l.st == 4 || l.st == 1 ? 'brick' : 'conc', gap: 0.06, face: l.shop && { x: l.x + nx * o, z: l.z + nz * o, nx, nz } };
  };
  await pause();
  // ---------- трава пучками на газонах вдоль дороги
  if (Q.grass) {
    const mt = tuftMat(A),
      gr = rng(77),
      CL = 24;
    for (const sd of [1, -1])
      for (let i0 = 0; i0 < N; i0 += CL) {
        const L = [];
        let X = 0,
          Z = 0;
        for (let i = i0; i < Math.min(N, i0 + CL); i++) {
          if (WK[zn(i)] !== 1) continue;
          const w = G.wl[i],
            n = Math.round((LITE ? 9 : 30) * ds);
          for (let q = 0; q < n * 2; q++) {
            // гуще у самой дороги, где по ней проедут
            const d = q < n * 1.35 ? 12.5 + gr() * (w - 12.3) : w + 0.3 + gr() * gr() * 6,
              u = gr(),
              j = WI(i),
              x = lerp(G.x[j], G.x[WI(i + 1)], u) + G.tz[j] * d * sd,
              z = lerp(G.z[j], G.z[WI(i + 1)], u) - G.tx[j] * d * sd,
              b = G.locB(x, z);
            if (b.b && b.a < b.b.w + 1.4) continue;
            if (LT[sd > 0 ? 0 : 1][j] && d > w) continue;
            L.push(x, lerp(G.y[j], G.y[WI(i + 1)], u) + 0.15, z, gr());
            X += x;
            Z += z;
          }
        }
        if (L.length < 40) continue;
        const o = new T.Mesh(tuftGeo(L), mt),
          k = L.length / 4;
        o.frustumCulled = true;
        o.geometry.boundingSphere = new T.Sphere(V(X / k, L[1], Z / k), 40);
        add(o, 0, 1);
        o.layers.set(2);
        cells.push([o, X / k, Z / k, -4, 1]);
      }
  }
  // ---------- мосты
  {
    const g = [],
      cab = [];
    const span = k => [G.zs0(k), G.zs1(k)];
    const seg = (a, b, w, c, L) => {
        const q = new T.BoxGeometry(w, w, a.distanceTo(b) + 0.05);
        q.lookAt(b.clone().sub(a).normalize());
        const m = a.clone().add(b).multiplyScalar(0.5);
        L.push(col(q.translate(m.x, m.y, m.z), c));
      },
      P3 = (s, d, dy) => {
        const p = pt(Math.round(s / ds), d);
        return V(p[0], G.y[p[2]] + dy, p[1]);
      };
    for (const k of ['bridge', 'bridge2']) {
      const [a, b] = span(k),
        big = k == 'bridge',
        Lh = b - a;
      for (let s = a; s < b; s += 4) {
        for (const e of [-1, 1]) seg(P3(s, e * 14.2, -0.9), P3(s + 4, e * 14.2, -0.9), 1.7, big ? 0x8f3a26 : 0x4f6f7f, g);
        if ((s - a) % 12 < 4) seg(P3(s, -14.2, -1.3), P3(s, 14.2, -1.3), 1, 0x5d6468, g);
      }
      for (let s = a + 30; s < b - 20; s += 62)
        for (const e of [-1, 1]) {
          const p = P3(s, e * 8, -1.5);
          g.push(col(cy(1.5, 1.8, p.y + 11, 14, p.x, (p.y - 11) / 2, p.z), 0x9a958b));
        }
      if (big) {
        const T1 = a + Lh * 0.24,
          T2 = a + Lh * 0.76,
          H_ = 44,
          h = s =>
            s < T1
              ? lerp(2, H_, Math.pow(Math.max(0, s - a) / (T1 - a), 1.5))
              : s > T2
                ? lerp(2, H_, Math.pow(Math.max(0, b - s) / (b - T2), 1.5))
                : 5 + (H_ - 5) * ((s - (T1 + T2) / 2) / ((T2 - T1) / 2)) ** 2;
        for (const t of [T1, T2]) {
          for (const e of [-1, 1]) {
            const p = P3(t, e * 15.4, 0),
              M = new T.Matrix4().compose(V(p.x, 0, p.z), new T.Quaternion().setFromAxisAngle(Y, yw(Math.round(t / ds))), one);
            g.push(col(B(2.4, p.y + H_ + 10, 3.6, 0, (p.y + H_ - 6) / 2, 0), 0xb8432a).applyMatrix4(M));
          }
          for (const y of [16, 30, H_ - 1]) {
            const p = P3(t, 0, y);
            g.push(
              col(B(31, 2, 2.6), 0xb8432a).applyMatrix4(
                new T.Matrix4().compose(p, new T.Quaternion().setFromAxisAngle(Y, yw(Math.round(t / ds))), one),
              ),
            );
          }
          {
            const p = P3(t, 0, H_ + 3);
            roofs.red.push(mt(p.x, p.y, p.z, 0, 1.4, 1.4, 1.4));
          }
        }
        for (const e of [-1, 1])
          for (let s = a; s < b - 3; s += 6) {
            seg(P3(s, e * 15.4, h(s)), P3(s + 6, e * 15.4, h(s + 6)), 0.55, 0xa23a24, cab);
            if ((s - a) % 12 < 6 && h(s) > 3) seg(P3(s, e * 15.4, -0.5), P3(s, e * 15.4, h(s)), 0.1, 0x6a4a40, cab);
          }
      } else {
        const h = s => 15 * Math.sin(((s - a) / Lh) * Math.PI);
        for (const e of [-1, 1])
          for (let s = a; s < b - 3; s += 6) {
            seg(P3(s, e * 15, h(s)), P3(s + 6, e * 15, h(s + 6)), 1.1, 0xe4e0d6, cab);
            if (h(s) > 1.4) seg(P3(s, e * 15, 0), P3(s, e * 15, h(s)), 0.12, 0xcfccc4, cab);
          }
        for (let s = a + Lh * 0.25; s < a + Lh * 0.78; s += 18) seg(P3(s, -13, h(s)), P3(s, 13, h(s)), 0.6, 0xe4e0d6, cab);
      }
    }
    add(new T.Mesh(mergeGeometries(g), VM), 1, 1);
    add(new T.Mesh(mergeGeometries(cab), VM), 1, 1);
  }
  // ---------- тоннель: свод, лампы, порталы
  {
    const pr = [
        [14, -0.3],
        [14, 3.6],
        [12.4, 5.6],
        [8.6, 7],
        [3.5, 7.6],
        [-3.5, 7.6],
        [-8.6, 7],
        [-12.4, 5.6],
        [-14, 3.6],
        [-14, -0.3],
      ],
      P = [],
      UV = [],
      I = [],
      n = Math.ceil((G.TB - G.TA) / 4),
      m = pr.length;
    let v = [0];
    for (let j = 1; j < m; j++) v.push(v[j - 1] + Math.hypot(pr[j][0] - pr[j - 1][0], pr[j][1] - pr[j - 1][1]));
    for (let r = 0; r <= n; r++) {
      const s = lerp(G.TA, G.TB, r / n),
        i = Math.round(s / ds);
      pr.forEach(([d, y], j) => {
        const p = pt(i, d);
        P.push(p[0], G.y[p[2]] + y, p[1]);
        UV.push(s, v[j]);
      });
    }
    for (let r = 0; r < n; r++)
      for (let j = 0; j < m - 1; j++) {
        const o = r * m + j;
        I.push(o, o + m, o + 1, o + 1, o + m, o + m + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    const vl = v.at(-1).toFixed(2);
    const m_ = fx(new T.MeshStandardMaterial({ roughness: 0.6, side: 2 }), {
      key: 'ctun',
      u: { tN: U.noiseT },
      vp: 'varying vec2 vQ;',
      v: [['#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;']],
      fp: 'uniform sampler2D tN;varying vec2 vQ;vec3 rE=vec3(0.);',
      f: [
        [
          '#include <color_fragment>',
          `{float s=vQ.x,v=min(vQ.y,${vl}-vQ.y);vec3 n=texture2D(tN,vec2(s,vQ.y)*.05).rgb;vec2 t=abs(fract(vec2(s/1.2,v/.6))-.5);float px=fwidth(s/1.2)+fwidth(v/.6);float j=mix(smoothstep(.5,.46,max(t.x,t.y)),1.,smoothstep(.1,.5,px));vec3 c=v<3.5?vec3(.62,.63,.60)*(.65+.35*j)*(.75+.4*n.g):vec3(.24,.235,.225)*(.7+.6*n.g);c=mix(c,vec3(.75,.42,.05),step(abs(v-1.5),.16));c*=.55+.45*smoothstep(0.,1.6,v);float k=fract(s/9.);float lp=step(abs(v-4.9),.22)*step(abs(k-.5),.26);float gl=exp(-pow((v-4.6)/2.4,2.))*(.35+.65*exp(-pow((k-.5)/.34,2.)));gl=max(gl,.34*exp(-max(v-4.6,0.)/7.)*smoothstep(3.6,5.2,v)*(.8+.2*exp(-pow((k-.5)/.34,2.))));vec3 lc=vec3(1.,.80,.52);rE=c*lc*gl*1.5+lc*lp*5.;float ex=step(abs(v-2.5),.35)*step(abs(fract(s/54.)-.5),.012);rE+=vec3(.05,1.6,.5)*ex;diffuseColor.rgb=c;}`,
        ],
        ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=rE;'],
      ],
    });
    add(new T.Mesh(g, m_), 1, 1);
    const p = [];
    for (const [s, o] of [
      [G.TA, -1],
      [G.TB, 1],
    ]) {
      const M = atS(s + o * 0.6, 0, -0.15);
      for (const e of [-1, 1])
        p.push(
          col(B(36, 19, 1.6, e * 32.1, 8, 0), 0x8a8478).applyMatrix4(M),
          col(B(1.4, 20, 2.4, e * 14.8, 8.6, 0), 0xb0a898).applyMatrix4(M),
        );
      p.push(
        col(B(30, 9.6, 1.6, 0, 12.7, 0), 0x8a8478).applyMatrix4(M),
        col(B(102, 1.2, 2.6, 0, 17.9, 0), 0xb0a898).applyMatrix4(M),
        col(B(30, 1, 2.4, 0, 8.2, 0), 0xb0a898).applyMatrix4(M),
      );
    }
    if (!RICH) add(new T.Mesh(mergeGeometries(p), VM), 1, 1); // в полном режиме портал каменный, он в around.js
  }
  await pause();
  // ---------- порт: контейнеры и краны; заводы: трубы и баки; шоссе: ветряки
  let mills = [];
  const marks = [[-1150, 300, 18]]; // что стоит за трассой: [x, z, радиус], кварталы это обходят. Первая телебашня
  {
    const cm = [],
      cc = [],
      PC = [0xb3261e, 0x2a5d8a, 0x3b7a4a, 0xc98a1e, 0x8a8d90, 0x7a3b2c, 0xd8d4ca];
    const a = G.zs0('port'),
      b = G.zs1('port');
    for (const sd of [1, -1])
      for (let s = a + 14; s < b - 10; s += 13)
        for (let q = 0; q < 3; q++) {
          const i = Math.round(s / ds),
            d = sd * (G.wl[WI(i)] + 3.2 + q * 3.1),
            p = pt(i, d),
            ry = yw(i);
          if (!G.free_(G.cor(p[0], p[1], 2.5, 12.3, ry), 1.2)) continue;
          const n = 1 + ((R() * (1.6 + q * 1.3)) | 0);
          for (let h = 0; h < n; h++) {
            cm.push(
              new T.Matrix4().compose(
                V(p[0], G.base(p[0], p[1]) + 0.05 + h * 2.62, p[1]),
                new T.Quaternion().setFromAxisAngle(Y, ry + (R() - 0.5) * 0.02),
                one,
              ),
            );
            cc.push(PC[(R() * 7) | 0]);
            // надпись перевозчика на боку, лицом к дороге
            if (!Q.lo && RQ() < 0.7) {
              const e = sd > 0 ? -1 : 1,
                x = e * 1.32,
                l = 2.6 * e;
              HS.B.set(p[0], G.base(p[0], p[1]) + 0.05 + h * 2.62, p[1], ry)
                .lod(0)
                .quad(x, 0.75, l, x, 0.75, -l, x, 2.2, -l, x, 2.2, l, cc.at(-1), 6, 'c' + ((RQ() * 4) | 0));
            }
          }
        }
    const rib = [];
    for (let k = 0; k < 30; k++)
      rib.push(col(B(0.05, 2.3, 0.16, 1.22, 1.3, -5.8 + k * 0.4), 0xd0d0d0), col(B(0.05, 2.3, 0.16, -1.22, 1.3, -5.8 + k * 0.4), 0xd0d0d0));
    split(
      mergeGeometries([
        col(B(2.4, 2.55, 12.1, 0, 1.3, 0), 0xffffff),
        ...rib,
        ...[-1, 1].map(e => col(B(2.46, 2.62, 0.16, 0, 1.31, e * 6.02), 0xb8b8b8)),
        ...[-0.6, 0.6].map(x => col(B(0.05, 2.3, 0.05, x, 1.3, -6.12), 0x777777)),
      ]),
      VM,
      cm,
      520,
      cc,
    );
    const g = [];
    const crane = (x, z, ry) => {
      marks.push([x, z, 40]);
      const y = Math.max(G.terr(x, z), SEA),
        M = new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromAxisAngle(Y, ry), one),
        L = [];
      for (const a of [-9, 9]) for (const c of [-7, 7]) L.push(B(1.1, 36, 1.1, a, 17, c));
      L.push(
        B(64, 2, 2.2, -16, 35, -5),
        B(64, 2, 2.2, -16, 35, 5),
        B(20, 1.2, 1.2, 0, 21, -7),
        B(20, 1.2, 1.2, 0, 21, 7),
        B(1, 16, 1, 0, 43, 0),
        B(1.2, 1.2, 15, -9, 28, 0),
        B(1.2, 1.2, 15, 9, 28, 0),
      );
      for (const q of L) g.push(col(q, 0xc2511a).applyMatrix4(M));
      g.push(col(B(6, 4, 8, 4, 38, 0), 0xd8d4ca).applyMatrix4(M));
    };
    let nc = 0;
    for (let s = a + 60; s < b && nc < 4; s += 95) {
      const i = Math.round(s / ds);
      for (const sd of [1, -1]) {
        const p = pt(i, sd * 78);
        if (G.water(p[0], p[1]) > -70 && G.loc(p[0], p[1]).a > 40 && G.locB(p[0], p[1]).a > 30) {
          crane(p[0], p[1], yw(i) + (sd > 0 ? Math.PI : 0));
          nc++;
          break;
        }
      }
    }
    for (const f of [0.18, 0.5, 0.82]) {
      const s = lerp(G.zs0('works'), G.zs1('works'), f),
        i = Math.round(s / ds);
      for (const sd of [1, -1]) {
        const p = pt(i, sd * 74);
        if (G.loc(p[0], p[1]).a < 60 || G.locB(p[0], p[1]).a < 24 || !G.free_(G.cor(p[0], p[1], 14, 14, 0), 20)) continue;
        const y = G.terr(p[0], p[1]);
        marks.push([p[0], p[1], 20]);
        if (sd > 0 || f == 0.5) {
          g.push(col(cy(2, 3.6, 58, 18, p[0], y + 28, p[1]), 0x9c4a34));
          for (const h of [44, 51, 56])
            g.push(col(cy(2.25 + (56 - h) * 0.03, 2.3 + (56 - h) * 0.03, 2.4, 18, p[0], y + h, p[1]), 0xe9e4d8));
          roofs.red.push(mt(p[0], y + 58, p[1], 0, 1, 1, 1));
        } else
          for (let k = 0; k < 3; k++)
            g.push(
              col(cy(5, 5, 11, 24, p[0] + (k - 1) * 12, y + 5, p[1]), 0xd3d0c6),
              col(new T.SphereGeometry(5, 20, 6, 0, 7, 0, 1.2).scale(1, 0.4, 1).translate(p[0] + (k - 1) * 12, y + 10, p[1]), 0xb9b6ad),
              col(cy(5.06, 5.06, 0.8, 24, p[0] + (k - 1) * 12, y + 7.4, p[1]), 0xc2511a),
            );
      }
    }
    if (g.length) add(new T.Mesh(mergeGeometries(g), VM), 1, 1);
    const bl = mergeGeometries(
        [0, 1, 2].map(k => {
          const q = new T.BoxGeometry(1.7, 30, 0.35);
          const P = q.attributes.position;
          for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) P.setX(i, P.getX(i) * 0.25);
          return col(q.translate(0, 16, 0).rotateZ(k * 2.0944), 0xf0f0ec);
        }),
      ),
      tw = [];
    const h0 = G.zs0('hwy'),
      h1 = G.zs1('hwy');
    for (let k = 0; k < 6; k++) {
      const i = Math.round(lerp(h0 + 40, h1 - 40, k / 5) / ds),
        p = pt(i, -(110 + (k % 3) * 46));
      if (G.loc(p[0], p[1]).a < 70 && G.loc(p[0], p[1]).a > 0) continue;
      const y = G.terr(p[0], p[1]);
      marks.push([p[0], p[1], 26]);
      tw.push(col(cy(1, 2, 62, 16, p[0], y + 31, p[1]), 0xeeeee9), col(B(2.6, 2.6, 6, p[0], y + 63, p[1]), 0xe4e4de));
      const m = new T.Mesh(bl, VM);
      m.position.set(p[0], y + 63, p[1] - 3.6);
      m.castShadow = true;
      m.layers.set(0);
      S.add(m);
      mills.push(m);
    }
    if (tw.length) add(new T.Mesh(mergeGeometries(tw), VM), 1, 1);
  }
  let tower = null; // вышка аэропорта полного режима: [x, y, z, поворот], строит её around.js
  // ---------- ориентиры: стадион, аэропорт, колесо обозрения
  {
    const g = [],
      spot = (k, w, d, D, f0 = 0, f1 = 1) => {
        const a = G.zs0(k),
          b = G.zs1(k);
        for (let q = 0; q < 60; q++) {
          const s = lerp(a, b, f0 + (f1 - f0) * ((q * 0.618) % 1)),
            i = Math.round(s / ds),
            sd = q % 2 ? 1 : -1,
            e = sd * (D + (q % 5) * 9),
            p = pt(i, e),
            ry = yw(i);
          let near = 1e9;
          for (const u of [-0.5, 0, 0.5])
            for (const v of [-0.5, 0, 0.5]) {
              const X = p[0] + Math.cos(ry) * w * u + Math.sin(ry) * d * v,
                Z = p[1] - Math.sin(ry) * w * u + Math.cos(ry) * d * v;
              for (let j = 0; j < N; j += 8) near = Math.min(near, Math.hypot(X - G.x[j], Z - G.z[j]));
              near = Math.min(near, G.locB(X, Z).a + 8);
            }
          if (near < 24 || G.water(p[0], p[1]) > -Math.max(w, d) / 2 || !G.free_(G.cor(p[0], p[1], w * 0.8, d * 0.8, ry), 1)) continue;
          marks.push([p[0], p[1], Math.max(w, d) * 0.62]);
          return [p[0], G.terr(p[0], p[1]), p[1], ry, sd];
        }
        return null;
      },
      at = p => new T.Matrix4().compose(V(p[0], p[1], p[2]), new T.Quaternion().setFromAxisAngle(Y, p[3]), one),
      put = (q, c, M) => g.push(col(nb(q), c).applyMatrix4(M));
    const st = spot('stad', 110, 140, 96);
    if (st) {
      const M = at(st),
        L = (r, sc) =>
          new T.LatheGeometry(
            r.map(p => new T.Vector2(p[0], p[1])),
            56,
          ).scale(sc, 1, 1.28 * sc);
      put(
        L(
          [
            [33, 1],
            [46, 13],
            [46.6, 13],
            [46.6, -2],
          ],
          1,
        ),
        0xc9ccd0,
        M,
      );
      put(
        L(
          [
            [34, 1.6],
            [45, 12.2],
          ],
          1,
        ),
        0xb3261e,
        M.clone().multiply(M4.clone().makeTranslation(0, 0.25, 0)),
      );
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * 6.283,
          c = Math.cos(a),
          q = Math.sin(a);
        put(
          B(0.9, 24, 2.2)
            .rotateY(-a + Math.PI / 2)
            .translate(c * 48, 9, q * 48 * 1.28),
          0xe9e6de,
          M,
        );
        put(
          B(18, 0.35, 3)
            .rotateZ(0.1)
            .rotateY(-a)
            .translate(c * 41, 21.5, q * 41 * 1.28),
          0xf0ede4,
          M,
        );
      }
      put(B(50, 0.3, 74), 0x3b7a3a, M);
      for (const [a, b] of [
        [-40, -56],
        [40, -56],
        [-40, 56],
        [40, 56],
      ]) {
        put(cy(0.6, 0.9, 44, 10, a, 22, b), 0x8d9296, M);
        put(
          B(9, 5, 0.8)
            .lookAt(V(-a, -22, -b))
            .translate(a, 45, b),
          0xf6f4ea,
          M,
        );
        roofs.red.push(mt(...V(a, 48, b).applyMatrix4(M).toArray(), 0, 1, 1, 1));
      }
    }
    const wing = (pts, t, c, M) => {
      const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))),
        q = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).rotateX(Math.PI / 2);
      put(q, c, M);
    };
    const plane = (p, c) => {
      const M = at(p).multiply(M4.clone().makeTranslation(0, 3.6, 0)),
        R_ = 2;
      put(
        new T.LatheGeometry(
          [
            [0.02, -19],
            [0.7, -17.5],
            [1.35, -13],
            [R_, -7],
            [R_, 11],
            [1.8, 14],
            [1.2, 16.4],
            [0.5, 17.6],
            [0.02, 18],
          ].map(q => new T.Vector2(q[0], q[1])),
          22,
        ).rotateX(Math.PI / 2),
        0xf2f1ec,
        M,
      );
      put(B(4.06, 0.42, 24, 0, 0.55, 1), c, M);
      put(B(2.2, 0.6, 0.9, 0, 1.1, 16.0), 0x14181c, M);
      // окна салона лежат по обводу
      if (RICH) for (let k = 0; k < 17; k++) for (const e of [0.5, Math.PI - 0.5]) put(B(0.05, 0.36, 0.26, 2.0, 0, 0).rotateZ(e).translate(0, 0, -8 + k * 1.12), 0x1d2a33, M);
      for (const e of [-1, 1]) {
        wing(
          [
            [e * 1.6, -4.5],
            [e * 17, 4.6],
            [e * 17, 6.8],
            [e * 1.6, 3.2],
          ]
            .map(q => [q[0], -q[1]])
            .map(q => [q[0], q[1] * 1]),
          0.45,
          0xc9ccd0,
          M.clone().multiply(M4.clone().makeTranslation(0, -0.7, 0)),
        );
        wing(
          [
            [e * 0.6, -13.5],
            [e * 6, -17],
            [e * 6, -18.4],
            [e * 0.6, -17.4],
          ],
          0.25,
          0xc9ccd0,
          M.clone().multiply(M4.clone().makeTranslation(0, 0.9, 0)),
        );
        put(new T.CylinderGeometry(1.05, 0.8, 4, 16).rotateX(Math.PI / 2).translate(e * 6, -2, 3.2), 0xb9bdc2, M);
        put(new T.CylinderGeometry(0.9, 0.9, 0.1, 16).rotateX(Math.PI / 2).translate(e * 6, -2, 5.24), 0x202326, M);
        put(cy(0.16, 0.16, 2, 8, e * 2.6, -2.6, -1), 0x5a5f64, M);
        put(new T.CylinderGeometry(0.62, 0.62, 0.7, 14).rotateZ(Math.PI / 2).translate(e * 2.6, -3.1, -1), 0x17191b, M);
      }
      put(
        new T.ExtrudeGeometry(
          new T.Shape(
            [
              [0, 0],
              [4.6, 0],
              [1.2, 6.4],
              [-1.0, 6.4],
            ].map(q => new T.Vector2(q[0], q[1])),
          ),
          { depth: 0.4, bevelEnabled: false },
        )
          .rotateY(-Math.PI / 2)
          .translate(0.2, 1.4, -17.6),
        c,
        M,
      );
      put(cy(0.14, 0.14, 2, 8, 0, -2.6, 12.5), 0x5a5f64, M);
    };
    let np = 0;
    for (let k = 0; k < 9 && np < 5; k++) {
      const p = spot('air', 38, 38, 48 + k * 7, k / 9, (k + 1.6) / 9 > 1 ? 1 : (k + 1.6) / 9);
      if (!p) continue;
      p[3] += 0.5 * ((k % 3) - 1);
      plane(p, [0xb3261e, 0x1450b8, 0x0e7d5b, 0xd98a10, 0x3a3f8f][np++]);
      const s_ = [p[0], p[1] + 0.12, p[2], p[3]];
      put(B(44, 0.3, 44), 0x5a5c5e, at(s_));
    }
    const tw = spot('air', 14, 14, 54);
    if (tw && RICH) {
      tower = tw;
      roofs.red.push(mt(tw[0], tw[1] + 53, tw[2], 0, 1, 1, 1));
    } else if (tw) {
      const M = at(tw);
      put(cy(2.2, 3.2, 34, 18, 0, 17, 0), 0xd9d6cc, M);
      put(cy(6.2, 4.2, 3, 18, 0, 35, 0), 0xc9c5bb, M);
      put(cy(6.6, 5.8, 4, 18, 0, 38.6, 0), 0x24465a, M);
      put(cy(6.9, 6.9, 0.6, 18, 0, 41, 0), 0xe9e6de, M);
      put(cy(0.12, 0.2, 9, 6, 0, 46, 0), 0xb3261e, M);
      roofs.red.push(mt(tw[0], tw[1] + 50, tw[2], 0, 1, 1, 1));
    }
    const fw = spot('mid2', 52, 16, 58) || spot('park', 52, 16, 58);
    if (fw) {
      const M = at(fw),
        W = [],
        r0 = 25;
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * 6.283,
          b = ((k + 1) / 24) * 6.283,
          A = V(Math.cos(a) * r0, Math.sin(a) * r0, 0),
          C = V(Math.cos(b) * r0, Math.sin(b) * r0, 0);
        for (const z of [-1.6, 1.6]) {
          const q = new T.BoxGeometry(0.32, 0.32, A.distanceTo(C));
          q.lookAt(C.clone().sub(A).normalize());
          W.push(col(nb(q.translate((A.x + C.x) / 2, (A.y + C.y) / 2, z)), 0xf0ede4));
          if (k % 2 == 0) {
            const s = new T.BoxGeometry(0.14, 0.14, r0);
            s.lookAt(A.clone().normalize());
            W.push(col(nb(s.translate(A.x / 2, A.y / 2, z)), 0xd8d4ca));
          }
        }
        W.push(col(nb(B(2.2, 2.3, 2.4, A.x * 1.04, A.y * 1.04, 0)), [0xb3261e, 0xe0b010, 0x1450b8, 0x0e7d5b][k % 4]));
      }
      W.push(col(nb(new T.CylinderGeometry(1.4, 1.4, 4.6, 18).rotateX(Math.PI / 2)), 0xb3261e));
      const m = new T.Mesh(mergeGeometries(W), VM);
      m.applyMatrix4(M.clone().multiply(M4.clone().makeTranslation(0, 30, 0)));
      m.rotation.order = 'YXZ';
      m.castShadow = true;
      m.layers.set(0);
      m.userData.k = 0.07;
      S.add(m);
      mills.push(m);
      for (const e of [-1, 1])
        for (const z of [-3, 3]) {
          const q = new T.BoxGeometry(0.9, 0.9, 33);
          q.lookAt(V(-e * 11, 30, 0).normalize());
          put(q.translate(e * 5.5, 15, z), 0xc9ccd0, M);
        }
    }
    if (g.length) add(new T.Mesh(mergeGeometries(g), VM), 1, 1);
  }
  await pause();
  // ---------- указатели: названия районов над дорогой, стрелки в поворотах, срезки
  {
    // порядок районов тот же, что на картинке (tools/env/ads.py). 22 крыша, 23 сквозь дом, ниже две ленты со стрелками
    const ks = ['down', 'mid', 'park', 'old', 'neon', 'mid2', 'sea', 'bridge', 'port', 'tunnel', 'forest', 'vill', 'works', 'hwy', 'bridge2', 'biz', 'shop', 'stad', 'sleep', 'uni', 'air', 'tech'],
      t = A.adsG,
      pm = fx(
        new T.MeshStandardMaterial({
          map: t,
          roughness: 0.45,
          metalness: 0.1,
          emissiveMap: t,
          emissive: 0xffffff,
          emissiveIntensity: 0.06,
          side: 2,
        }),
        { key: 'std' },
      );
    S.userData.sg = pm;
    const P = [],
      F_ = [],
      cush = []; // мягкие бочки на развилках
    const quad = (w, h, u0, u1, v0, v1, m) => {
        const g = new T.PlaneGeometry(w, h),
          u = g.attributes.uv;
        for (let i = 0; i < 4; i++) u.setXY(i, lerp(u0, u1, u.getX(i)), 1 - lerp(v1, v0, u.getY(i)));
        P.push(g.applyMatrix4(m));
      },
      pl = (k, w, h, m) => quad(w, h, (k % 4) / 4, ((k % 4) + 1) / 4, ((k >> 2) * 160) / 1280, (((k >> 2) + 1) * 160) / 1280, m);
    const gan = (s, k) => {
      const j = WI(Math.round(s / ds)),
        w = G.wl[j] - 0.6,
        M = atS(s, 0);
      const f = [
        ...[-1, 1].map(e => col(cy(0.16, 0.2, 7.6, 10, e * w, 3.8, 0), 0x2b3036)),
        col(B(2 * w, 0.24, 0.24, 0, 7.5, 0), 0x2b3036),
        col(B(2 * w, 0.18, 0.18, 0, 6.1, 0), 0x2b3036),
        col(B(7.3, 2.4, 0.12, 0, 6.8, 0.12), 0x14181c),
      ].map(g => g.applyMatrix4(M));
      pl(k, 7.1, 2.22, atS(s, 0, 6.8, Math.PI).multiply(M4.makeTranslation(0, 0, 0.02)));
      // рама стоит на двух опорах: сбил любую, падает вся
      const g = { m: M, a: w, refs: [[add(new T.Mesh(mergeGeometries(f), VMm), 1, 1)], [add(new T.Mesh(P.pop(), pm), 0, 1)]] };
      for (const e of [-1, 1]) solid.push({ k: 'gan', g, m: M.clone().multiply(new T.Matrix4().makeTranslation(e * w, 0, 0)) });
    };
    for (const z of G.zs) {
      let s = z.s + 20;
      if (z.k == 'tunnel') s = G.TA - 34;
      if (z.k == 'down') continue;
      // опоры не стоят на проезде короткого пути
      const inB = s =>
        [-1, 1].some(e => {
          const j = WI(Math.round(s / ds)),
            p = pt(j, e * (G.wl[j] - 0.6)),
            q = G.locB(p[0], p[1]);
          return q.b && q.a < q.b.w + 1.2;
        });
      while (trk.ramps.some(r => s > r.s - 14 && s < r.s + 80) || G.inGal(s, 60) || inB(s)) s += 20;
      gan(s, ks.indexOf(z.k));
    }
    // стрелки поворотов теперь голограммы, их ставит signs.js
    // срезки: рама со стрелкой у въезда
    for (const b of G.BR) {
      const k = Math.max(2, Math.round((b.ua - 2) / b.st)),
        p = b.pts[k],
        ry = Math.atan2(p.t[0], p.t[1]),
        M = new T.Matrix4().compose(V(p[0], p.y, p[1]), new T.Quaternion().setFromAxisAngle(Y, ry), one);
      for (const e of [-1, 1]) F_.push(col(cy(0.13, 0.16, 5.2, 10, e * (b.w + 0.7), 2.6, 0), b.roof ? 0x18a8d0 : 0xc78a00).applyMatrix4(M));
      F_.push(
        col(B(2 * b.w + 1.6, 0.2, 0.2, 0, 5.1, 0), 0x2b3036).applyMatrix4(M),
        col(B(6.1, 1.95, 0.12, 0, 6.1, 0.1), 0x14181c).applyMatrix4(M),
      );
      pl(
        b.roof ? 22 : 23,
        5.9,
        1.84,
        M.clone()
          .multiply(new T.Matrix4().makeRotationY(Math.PI))
          .multiply(M4.makeTranslation(0, 6.1, 0.02)),
      );
      const m = atS(b.s0 - 70, b.sg * -0 + -b.sg * -1 * (G.wl[WI(Math.round((b.s0 - 70) / ds))] - 1), 3.6, Math.PI);
      pl(b.roof ? 22 : 23, 3.4, 1.06, m.clone().multiply(M4.makeTranslation(0, 0, 0.05)));
      solid.push({
        k: 'sgn',
        m: m.clone().multiply(new T.Matrix4().makeTranslation(0, -3.6, 0)),
        ref: Object.assign([add(new T.Mesh(mergeGeometries([col(B(3.5, 1.16, 0.08), 0x14181c), col(cy(0.07, 0.08, 3.8, 10, 0, -1.7, -0.05), 0x2b3036)]).applyMatrix4(m), VMm), 1, 1)], { more: [[add(new T.Mesh(P.pop(), pm), 0, 1)]] }),
      });
      // подушка на развилке
      const q = b.pts.find(q => q[2] > 10 && q.m > G.wl[0] + b.w + 1.2);
      if (q) {
        const e = (b.w + 1.6) * b.sg * -1;
        for (let k = 0; k < 2; k++)
          cush.push([new T.Matrix4().makeTranslation(q[0] + q.t[1] * e, q.y + 0.04 + k * 0.62, q[1] - q.t[0] * e), k ? 0xffc21a : 0x17191b]);
      }
    }
    if (cush.length) {
      const o = inst(col(cy(1.1, 1.1, 0.6, 20, 0, 0.3, 0), 0xffffff), VM, cush.map(c => c[0]));
      cush.forEach(([m, c], i) => (o.setColorAt(i, new T.Color(c)), solid.push({ k: 'cush', m, ref: [o, i] })));
    }
    const gs = mergeGeometries(P),
      gf = mergeGeometries(F_);
    add(new T.Mesh(gs, pm), 0, 1);
    add(new T.Mesh(gf, VMm), 1, 1);
  }
  await pause();
  // ---------- уличная мебель
  {
    const a = { m: [], b: [], p: [], v: [], f: [], g: [], h: [] };
    for (const e of trees) if (e.s < 0.75 && posts.some(p => p.e === e)) a.g.push(wm(e.x, e.z, 0, 0.012));
    for (let s = 12; s < trk.L - 20; s += 5.5) {
      const i = Math.round(s / ds),
        k = zn(i);
      if (!urb(k) || G.inGal(s, 9)) continue;
      for (const sd of [1, -1]) {
        const r = R(),
          d = sd * (r < 0.16 || r > 0.72 ? 12.75 : 15.9),
          p = pt(i, d);
        if (!clear(p[0], p[1], 0.4) || lampP.some(m => Math.abs(m.elements[12] - p[0]) + Math.abs(m.elements[14] - p[1]) < 1.4)) continue;
        const m = atS(s, d, 0, sd > 0 ? -Math.PI / 2 : Math.PI / 2);
        if (r < 0.12) a.m.push(m);
        else if (r < 0.22) a.b.push(m);
        else if (r < 0.31) a.v.push(m);
        else if (r < 0.44) a.f.push(m);
        else if (r > 0.93) a.h.push(m);
        else if (r > 0.8) a.p.push(m);
      }
    }
    const far = 170;
    sol(
      'met',
      a.m,
      split(
        mergeGeometries([
          col(cy(0.035, 0.04, 1.15, 8, 0, 0.57, 0), 0x6d747a),
          col(B(0.17, 0.3, 0.14, 0, 1.28, 0), 0x2d5f9a),
          col(B(0.11, 0.09, 0.01, 0, 1.33, 0.075), 0xa9c2b0),
          col(
            cy(0.085, 0.085, 0.14, 12, 0, 0, 0)
              .rotateX(Math.PI / 2)
              .translate(0, 1.43, 0),
            0x2d5f9a,
          ),
        ]),
        VMm,
        a.m,
        far,
      ),
    );
    sol(
      'cab',
      a.b,
      split(
        mergeGeometries([
          col(B(0.95, 1.35, 0.42, 0, 0.72, 0), 0x7b8a80),
          col(B(1.02, 0.07, 0.48, 0, 1.42, 0), 0x5b6860),
          col(B(0.015, 1.15, 0.01, 0, 0.74, 0.215), 0x39423d),
          col(B(0.03, 0.16, 0.03, 0.1, 0.78, 0.22), 0x2b302d),
          col(B(0.3, 0.08, 0.012, -0.26, 1.18, 0.214), 0x4d5852),
          col(B(1.0, 0.08, 0.46, 0, 0.04, 0), 0x8d8980),
        ]),
        VM,
        a.b,
        far,
      ),
    );
    sol(
      'bol',
      a.p,
      split(
        mergeGeometries([
          col(cy(0.065, 0.075, 0.82, 12, 0, 0.41, 0), 0x2b3036),
          col(new T.SphereGeometry(0.075, 12, 8).translate(0, 0.84, 0), 0x2b3036),
          col(cy(0.069, 0.069, 0.1, 12, 0, 0.7, 0), 0xe9e6dc),
        ]),
        VMm,
        a.p,
        150,
      ),
    );
    const hoop = x => new T.TorusGeometry(0.32, 0.028, 8, 16, Math.PI).rotateY(Math.PI / 2).translate(x, 0.45, 0);
    sol(
      'hoop',
      a.v,
      split(
        mergeGeometries(
          [-0.6, 0, 0.6].flatMap(x => [
            col(hoop(x), 0xa3abb1),
            col(cy(0.028, 0.028, 0.46, 8, x, 0.23, 0.32), 0xa3abb1),
            col(cy(0.028, 0.028, 0.46, 8, x, 0.23, -0.32), 0xa3abb1),
          ]),
        ),
        VMm,
        a.v,
        far,
      ),
    );
    const lf = [],
      bm = RICH && bitMat();
    const LR = rng(31);
    for (let i = 0; i < 46; i++) {
      const X = (LR() - 0.5) * 1.5,
        Z = (LR() - 0.5) * 0.42,
        s = 0.08 + LR() * 0.09;
      lf.push(
        col(
          new T.IcosahedronGeometry(s, 0).translate(X, 0.6 + LR() * 0.2, Z),
          i % 5 == 0 ? [0xd8433a, 0xf0b321, 0xe6dff0][i % 3] : [0x3f6b2c, 0x55803a, 0x2f5a26][i % 3],
        ),
      );
    }
    sol(
      'bed',
      a.f,
      split(
        bm ? planter(rng(31)) : mergeGeometries([
          col(B(1.75, 0.52, 0.62, 0, 0.27, 0), 0x6b625a),
          col(B(1.83, 0.07, 0.7, 0, 0.53, 0), 0x857b71),
          col(B(1.6, 0.03, 0.5, 0, 0.56, 0), 0x3a2a1c),
          ...lf,
        ]),
        bm || VM,
        a.f,
        far,
      ),
    );
    sol(
      'brd',
      a.h,
      split(
        bm ? board() : mergeGeometries([
          col(B(0.7, 1.02, 0.04, 0, 0.6, 0.16, 0, -0.2), 0x5a3d24),
          col(B(0.7, 1.02, 0.04, 0, 0.6, -0.16, 0, 0.2), 0x5a3d24),
          col(B(0.58, 0.84, 0.045, 0, 0.62, 0.165, 0, -0.2), 0x1b1f1d),
          col(B(0.4, 0.05, 0.05, 0, 0.86, 0.13, 0, -0.2), 0xe9e6dc),
          col(B(0.32, 0.03, 0.05, 0, 0.72, 0.155, 0, -0.2), 0xbcb8ac),
          col(B(0.36, 0.03, 0.05, 0, 0.6, 0.18, 0, -0.2), 0xbcb8ac),
        ]),
        bm || VM,
        a.h,
        130,
      ),
    );
    const gr = [col(B(1.5, 0.03, 1.5, 0, 0, 0), 0x24221f)];
    for (let k = -3; k <= 3; k++) gr.push(col(B(1.5, 0.02, 0.05, 0, 0.02, k * 0.2), 0x53565a));
    for (const s of [-1, 1])
      gr.push(col(B(0.07, 0.06, 1.56, s * 0.76, 0.01, 0), 0x6b6e72), col(B(1.56, 0.06, 0.07, 0, 0.01, s * 0.76), 0x6b6e72));
    split(mergeGeometries(gr), VMm, a.g, 120, null, 0);
  }
  // ---------- кварталы за домами: дворы, улицы, башни вдали (quarter.js)
  const dome = domeAt({ G, WI, ds, pt, yw });
  if (RICH && !Q.lo) {
    if (dome) marks.push([dome[2], dome[3], 24]);
    const red = [];
    S.userData.quarter = quarters({ HS, G, trees, marks, zn, ds, N, red });
    for (const p of red) roofs.red.push(mt(p[0], p[1], p[2], 0, 1, 1, 1));
    await pause();
  }
  U.nearR = { value: 0 };
  const upd = forest(trees, { A, Q, add, S, lamps: !LITE });
  // гирлянды через улицу
  {
    const w = [],
      bulbs = [],
      ban = [];
    for (let i = 30; i < trk.N; i += 26) {
      const f = F[i];
      if (
        !/old|neon|mid$/.test(zn(i)) ||
        G.inGal(i * ds, 4) || // внутри дома гирлянд нет: там потолок ниже
        G.BR.some(b => {
          const s = i * ds;
          return (s > b.s0 - 20 && s < b.s0 + 130) || (s > b.s1 - 130 && s < b.s1 + 20);
        }) ||
        trk.ramps.some(r => i > r.i - 6 && i < r.i + 70)
      )
        continue;
      const n = 22,
        a = -14.6,
        b = 14.6;
      let p0 = null;
      for (let k = 0; k <= n; k++) {
        const u = k / n,
          d = lerp(a, b, u),
          y = 9.6 - 2.1 * 4 * u * (1 - u),
          m = at(i, d, y);
        const q = new T.Vector3().setFromMatrixPosition(m);
        bulbs.push(m);
        if (p0) {
          const c = p0.clone().add(q).multiplyScalar(0.5),
            L = p0.distanceTo(q);
          const g = new T.BoxGeometry(0.03, 0.03, L);
          g.lookAt(q.clone().sub(p0).normalize());
          w.push(col(g.translate(c.x, c.y, c.z), 0x15171a));
        }
        p0 = q;
      }
    }
    if (w.length) add(new T.Mesh(mergeGeometries(w), VM), 0, 0);
    inst(LOW ? new T.OctahedronGeometry(0.09, 0) : new T.SphereGeometry(0.085, 6, 5), glow(0xffcf87, 0.9), bulbs, 0, 0); // лампочек тысячи: в лёгком режиме это восемь граней вместо сорока восьми
  }
  // ---------- стартовая арка
  const lights = [];
  {
    const g = [];
    for (const sd of [1, -1]) for (const k of [3, 4]) g.push(box(0.5, 9.2, 0.5, at(k, 16.4 * sd, 4.6)));
    for (const y of [7.3, 9]) for (const k of [3, 4]) g.push(box(33, 0.16, 0.16, at(k, 0, y)));
    for (let j = -14; j <= 14; j++) g.push(box(0.09, 1.75, 0.09, at(3, j, 8.15)));
    add(new T.Mesh(mergeGeometries(g.map(q => col(q, 0x1a1d20))), VMm), 1, 1);
    add(
      new T.Mesh(
        mergeGeometries(
          [-8.6, 0, 8.6].map((d, k) => adQ(8.2, 1.7, [0, 3, 6][k], at(3, d, 8.15, Math.PI).multiply(M4.makeTranslation(0, 0, 0.14)))),
        ),
        adM,
      ),
      0,
      1,
    );
    add(new T.Mesh(col(box(4.4, 0.95, 0.3, at(2, 0, 6.6)), 0x101214), VM), 1, 0);
    for (let k = 0; k < 5; k++) {
      const m = new T.MeshBasicMaterial({ color: 0x160202 });
      S.add(
        new T.Mesh(
          new T.CircleGeometry(0.3, 20).applyMatrix4(at(2, (2 - k) * 0.82, 6.6, Math.PI).multiply(M4.makeTranslation(0, 0, 0.17))),
          m,
        ),
      );
      lights.push(m);
    }
  }
  await pause();
  // ---------- трамплины из того, что стоит на улице
  {
    const G = [],
      hz = [],
      rk = [],
      cone = [],
      flash = [];
    const [c, x] = cnv(256, 64);
    x.fillStyle = '#d99a10';
    x.fillRect(0, 0, 256, 64);
    x.fillStyle = '#111';
    for (let i = -2; i < 9; i++) {
      x.beginPath();
      x.moveTo(i * 42, 64);
      x.lineTo(i * 42 + 21, 64);
      x.lineTo(i * 42 + 53, 0);
      x.lineTo(i * 42 + 32, 0);
      x.fill();
    }
    const ht = tx(c, { wrapS: T.RepeatWrapping });
    const top = (r, c1, ty) => {
      const K = 14,
        P = [],
        U_ = [],
        I = [],
        Cc = [];
      for (let q = 0; q <= K; q++) {
        const u = q / K,
          f = frame(trk, r.s + u * r.L, {});
        for (const k of [-1, 1]) {
          const d = r.d + k * r.w;
          P.push(f.x + f.tz * d, groundY(f, d) + rampH(r, u, d) + 0.03, f.z - f.tx * d);
          U_.push((k + 1) * r.w, u * r.L);
        }
        if (q) {
          const a = (q - 1) * 2;
          I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(U_, 2));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    };
    const deck = { 0: [], 1: [], 2: [] };
    for (const r of trk.ramps) {
      deck[r.t].push(top(r));
      const pt = (u, k, dy = 0) => {
        const f = frame(trk, r.s + u * r.L, {}),
          d = r.d + k * r.w;
        return V(f.x + f.tz * d, groundY(f, d) + rampH(r, clamp(u, 0, 1), d) + dy, f.z - f.tx * d);
      };
      const bar = (a, b, w, h, c) => {
        const g = new T.BoxGeometry(w, h, a.distanceTo(b));
        g.lookAt(b.clone().sub(a).normalize());
        const m = a.clone().add(b).multiplyScalar(0.5);
        G.push(col(g.translate(m.x, m.y, m.z), c));
      };
      const mid = u => Math.round((r.s + u * r.L) / trk.ds);
      for (const k of [-1, 1]) {
        let p = pt(0.02, k, -0.08);
        for (let q = 1; q <= 6; q++) {
          const n = pt(q / 6, k, -0.1);
          bar(p, n, 0.12, 0.24, r.t == 1 ? 0x3b6ea5 : 0x24282b);
          p = n;
        }
      }
      const f1 = frame(trk, r.s + r.L, {}),
        M = (u, dd, y) => {
          const f = frame(trk, r.s + u * r.L, {}),
            d = r.d + dd;
          return new T.Matrix4().compose(
            V(f.x + f.tz * d, groundY(f, d) + y, f.z - f.tx * d),
            new T.Quaternion().setFromAxisAngle(Y, Math.atan2(f.tx, f.tz)),
            one,
          );
        };
      if (r.t == 0) {
        // низкорамный прицеп с откинутым трапом
        for (const u of [0.58, 0.7])
          for (const k of [-1, 1]) {
            G.push(
              col(
                cy(0.36, 0.36, 0.34, 18)
                  .rotateZ(Math.PI / 2)
                  .applyMatrix4(M(u, k * (r.w - 0.1), 0.36)),
                0x101113,
              ),
              col(
                cy(0.19, 0.19, 0.37, 12)
                  .rotateZ(Math.PI / 2)
                  .applyMatrix4(M(u, k * (r.w - 0.1), 0.36)),
                0x9a9da0,
              ),
              col(B(0.44, 0.08, 0.9).applyMatrix4(M(u, k * (r.w - 0.1), 0.8)), 0x1b1e21),
            );
          }
        for (const k of [-0.6, 0.6]) bar(pt(0.35, k, -0.25), pt(1, k, -0.25), 0.2, 0.3, 0x7c1d14);
        bar(M(1, -r.w, r.h - 0.12).multiply(M4.identity()) && pt(1, -1, -0.16), pt(1, 1, -0.16), 0.16, 0.34, 0x7c1d14);
        for (const k of [-0.8, 0.8])
          G.push(
            col(B(0.16, r.h, 0.16).applyMatrix4(M(0.97, k * r.w, r.h / 2)), 0x2b2f33),
            col(B(0.4, 0.08, 0.4).applyMatrix4(M(0.97, k * r.w, 0.04)), 0x2b2f33),
          );
        for (const k of [-0.85, 0.85]) flash.push(M(1.012, k * r.w, rampH(r, 1, r.d + k * r.w) - 0.16));
      } else if (r.t == 1) {
        // строительные леса со стальными листами
        for (let u = 0.25; u <= 1.01; u += 0.25)
          for (const k of [-1, 0, 1]) {
            const h = rampH(r, Math.min(u, 1), r.d + k * r.w);
            G.push(col(cy(0.045, 0.045, h, 8).applyMatrix4(M(Math.min(u, 0.99), k * r.w * 0.97, h / 2)), 0xc9921c));
          }
        for (let u = 0.25; u < 1; u += 0.25)
          for (const k of [-1, 1]) {
            bar(
              M4.copy(M(u, k * r.w * 0.97, 0.12)) && new T.Vector3().setFromMatrixPosition(M(u, k * r.w * 0.97, 0.12)),
              new T.Vector3().setFromMatrixPosition(M(u + 0.25, k * r.w * 0.97, rampH(r, u + 0.25, r.d + k * r.w) * 0.86)),
              0.05,
              0.05,
              0xc9921c,
            );
          }
        for (let q = 0; q < 5; q++)
          rk.push([M(0.15 + q * 0.2, r.sg * (r.w + 0.55), 0.2).multiply(new T.Matrix4().makeRotationY(q)), 0.32 + 0.2 * ((q * 7) % 3)]);
        G.push(col(B(1.3, 0.75, 0.9).applyMatrix4(M(0.8, r.sg * (r.w + 1), 0.4)), 0x8a5a32));
      } else {
        // обломок бетонной плиты с арматурой
        for (let q = 0; q < 16; q++)
          rk.push([
            M(0.35 + R() * 0.7, (R() - 0.5) * 2 * r.w, rampH(r, 0.5, r.d) * 0.35 * R() + 0.12).multiply(
              new T.Matrix4().makeRotationFromEuler(new T.Euler(R() * 3, R() * 3, R() * 3)),
            ),
            0.25 + R() * 0.42,
          ]);
        for (let q = 0; q < 9; q++) {
          const k = -0.9 + q * 0.225,
            a = pt(1, k, -0.1);
          bar(a, a.clone().add(V(f1.tx * (0.5 + R() * 0.5), 0.12 + R() * 0.45, f1.tz * (0.5 + R() * 0.5))), 0.03, 0.03, 0x6b3a22);
        }
        bar(pt(1, -1, -0.12), pt(1, 1, -0.12), 0.34, 0.3, 0x8f8b83);
      }
      for (const k of [-1, 1]) for (let q = 0; q < 3; q++) cone.push(M(-0.25 - q * 0.42, k * (r.w + 0.35 + q * 0.3), 0));
      hz.push([M(0.0, -(r.w + 1.1), 0.0), r], [M(0.0, r.w + 1.1, 0.0), r]);
    }
    const mk = (L, m) => {
      if (L.length) add(new T.Mesh(mergeGeometries(L), m), 1, 1);
    };
    const dm = (key, f) =>
      fx(new T.MeshStandardMaterial({ roughness: 0.6, side: 2 }), {
        key,
        u: { tN: U.noiseT, tA: { value: A.asphalt } },
        fp: 'uniform sampler2D tN,tA;varying vec2 vQ;float rq=.6,mq=0.;',
        vp: 'varying vec2 vQ;',
        v: [['#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;']],
        f: [
          [
            '#include <color_fragment>',
            '{vec3 n=texture2D(tN,vQ*.11).rgb,m=texture2D(tN,vQ*vec2(.9,.05)).rgb;vec3 c;' + f + 'diffuseColor.rgb=c;}',
          ],
          ['#include <roughnessmap_fragment>', 'float roughnessFactor=rq;'],
          ['#include <metalnessmap_fragment>', 'float metalnessFactor=mq;'],
        ],
      });
    mk(
      deck[0],
      dm(
        'rd0',
        'float w=5.;float pl=fract(vQ.x/.42);c=vec3(.30,.17,.085)*(.55+.9*n.r)*(.8+.35*fract(sin(floor(vQ.x/.42)*37.)*99.));c*=smoothstep(.0,.06,pl);float ed=step(w*.5-.30,abs(vQ.x-w*.5));float ch=step(.5,fract((vQ.y+abs(vQ.x-w*.5))/.9));c=mix(c,mix(vec3(.72,.42,.02),vec3(.03),ch),ed);float ar=step(abs(fract((vQ.y+abs(vQ.x-w*.5)*.9)/2.6)-.5),.13)*step(abs(vQ.x-w*.5),1.5);c=mix(c,vec3(.80,.78,.72),ar*.75);rq=.75;c=mix(c,vec3(.03),smoothstep(.5,.72,m.g)*.55*smoothstep(1.4,.4,abs(abs(vQ.x-w*.5)-.85)));',
      ),
    );
    mk(
      deck[1],
      dm(
        'rd1',
        'vec2 q=fract(vQ*vec2(8.,8.));float dm0=step(abs(q.x-.5)+abs(q.y-.5)*2.4,.42);c=vec3(.33,.35,.37)*(.6+.75*n.g)+dm0*.10*(1.-smoothstep(.2,.6,fwidth(vQ.y*8.)));float st=step(abs(fract(vQ.y/2.5)-.5),.008);c*=1.-.6*st;mq=.75;rq=.38+.3*n.r;float ar=step(abs(fract((vQ.y+abs(vQ.x-1.55)*.9)/2.6)-.5),.12);c=mix(c,vec3(.03,.30,.72),ar*.85);mq*=1.-ar*.8;c=mix(c,vec3(.25,.10,.04),smoothstep(.58,.75,n.b)*.7);',
      ),
    );
    mk(
      deck[2],
      dm(
        'rd2',
        'vec3 a=texture2D(tA,vQ/2.4).rgb;c=a*vec3(.75,.74,.76)*(.6+.7*n.g);float ar=step(abs(fract((vQ.y+abs(vQ.x-1.9)*.9)/2.6)-.5),.13);c=mix(c,vec3(.42,.08,.62),ar*.85);float ck=smoothstep(.03,.0,abs(texture2D(tN,vQ*.07).g-.5));c*=1.-.6*ck;rq=.9;',
      ),
    );
    mk(G, VMm);
    const rr = inst(
      new T.IcosahedronGeometry(1, 0),
      fx(new T.MeshStandardMaterial({ color: 0x8e8a82, roughness: 0.95, flatShading: true }), { key: 'std' }),
      rk.map(([m, s]) => m.clone().multiply(new T.Matrix4().makeScale(s, s * 0.7, s * 1.2))),
    );
    S.userData.cones = cone;
    rk.forEach(([m, s], i) => {
      const q = new T.Matrix4().makeRotationY(i).setPosition(m.elements[12], m.elements[13] - s * 0.5, m.elements[14]);
      if (s > 0.3) solid.push({ k: 'rock', m: q, a: s * 0.8, b: s * 0.8, h: s, ref: [rr, i, null, m.clone().multiply(new T.Matrix4().makeScale(s, s * 0.7, s * 1.2))] });
    });
    const bg = mergeGeometries([col(B(2, 0.24, 0.06, 0, 1.05, 0), 0xffffff), col(B(2, 0.24, 0.06, 0, 0.66, 0), 0xffffff)]);
    const pl = inst(
      mergeGeometries(
        [1.05, 0.66].map(y => {
          const g = new T.PlaneGeometry(2, 0.24);
          const u = g.attributes.uv;
          for (let i = 0; i < 4; i++) u.setX(i, u.getX(i) * 1.2);
          return g.rotateY(Math.PI).translate(0, y, -0.035);
        }),
      ),
      fx(new T.MeshStandardMaterial({ map: ht, roughness: 0.5, side: 2 }), { key: 'std' }),
      hz.map(q => q[0]),
    );
    const hf = inst(
      mergeGeometries([
        col(B(0.06, 1.25, 0.06, -0.85, 0.62, 0.03), 0x34383c),
        col(B(0.06, 1.25, 0.06, 0.85, 0.62, 0.03), 0x34383c),
        col(B(0.1, 0.05, 0.7, -0.85, 0.03, 0), 0x34383c),
        col(B(0.1, 0.05, 0.7, 0.85, 0.03, 0), 0x34383c),
        col(cy(0.09, 0.09, 0.16, 10, -0.85, 1.33, 0), 0x3a2a08),
        col(cy(0.09, 0.09, 0.16, 10, 0.85, 1.33, 0), 0x3a2a08),
      ]),
      VM,
      hz.map(q => q[0]),
    );
    const fm = new T.MeshBasicMaterial({ color: 0xffa020 });
    const hl = inst(
      mergeGeometries([
        new T.SphereGeometry(0.1, 10, 8).translate(-0.85, 1.44, 0),
        new T.SphereGeometry(0.1, 10, 8).translate(0.85, 1.44, 0),
      ]),
      fm,
      hz.map(q => q[0]),
      0,
      0,
    );
    hz.forEach(([m], i) => solid.push({ k: 'sig', m, ref: Object.assign([hf, i], { more: [[pl, i]] }), off: [[hl, i]] }));
    S.userData.blink = fm;
    if (flash.length) inst(new T.BoxGeometry(0.34, 0.14, 0.04), glow(0xff1a10, 0), flash, 0, 0);
  }
  // ---------- ориентиры
  let wheel;
  {
    const QUAY = SEAX(40) - 4,
      x = QUAY - 46,
      z = 40,
      p = [];
    p.push(col(B(70, 1.6, 46, QUAY - 34, -0.4, z), 0x8d8574));
    for (let k = 0; k < 12; k++) p.push(col(cy(0.7, 0.7, 8, 8, QUAY - 8 - (k % 6) * 11, -4.6, z + (k < 6 ? -20 : 20)), 0x5d5850));
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const a = V(x + s * 3.4, 0.4, z + t * 13),
          b = V(x + s * 1.6, 31, z);
        const g = new T.CylinderGeometry(0.42, 0.6, a.distanceTo(b), 8).rotateX(Math.PI / 2);
        g.lookAt(b.clone().sub(a).normalize());
        const m = a.add(b).multiplyScalar(0.5);
        p.push(col(g.translate(m.x, m.y, m.z), 0xe6e3da));
      }
    add(new T.Mesh(mergeGeometries(p), VM), 1, 1);
    const w = [],
      n = 20;
    for (const s of [-1.3, 1.3]) {
      w.push(col(new T.TorusGeometry(27, 0.28, 6, 60).rotateY(Math.PI / 2).translate(s, 0, 0), 0xe6e3da));
      for (let k = 0; k < n; k++)
        w.push(
          col(
            cy(0.07, 0.07, 27, 5, 0, 13.5, 0)
              .rotateX((k / n) * 6.2832)
              .translate(s, 0, 0),
            0xcfccc4,
          ),
        );
    }
    w.push(col(cy(1.1, 1.1, 4, 16).rotateZ(Math.PI / 2), 0xa8261f));
    wheel = new T.Group();
    const wm = new T.Mesh(mergeGeometries(w), VM);
    wheel.add(wm);
    const bl = [];
    for (let k = 0; k < 80; k++) {
      const a = (k / 80) * 6.2832;
      for (const s of [-1.5, 1.5]) bl.push(M4.clone().makeTranslation(s, Math.cos(a) * 27, Math.sin(a) * 27));
    }
    const lm = new T.InstancedMesh(LOW ? new T.OctahedronGeometry(0.25, 0) : new T.SphereGeometry(0.24, 6, 5), glow(0xff5ad0, 1.1), bl.length);
    bl.forEach((m, i) => lm.setMatrixAt(i, m));
    lm.frustumCulled = false;
    wheel.add(lm);
    wheel.position.set(x, 31, z);
    S.add(wheel);
    const cab = new T.InstancedMesh(
      mergeGeometries([
        col(cy(1.5, 1.5, 1.1, 12, 0, -1.9, 0), 0xb3261e),
        col(cy(1.5, 1.5, 1.1, 12, 0, -0.6, 0), 0x7f9aa5),
        col(new T.ConeGeometry(1.7, 0.7, 12).translate(0, 0.3, 0), 0xe6e3da),
      ]),
      VM,
      n,
    );
    cab.frustumCulled = false;
    S.add(cab);
    wheel.userData = { cab, n, x, z };
  }
  {
    const g = [],
      x = -1150,
      z = 300,
      y = G.terr(x, z);
    const pr = [
      [7, 0],
      [4.4, 24],
      [3, 70],
      [2.6, 118],
      [6.8, 124],
      [7.4, 130],
      [5, 136],
      [2, 139],
      [1.6, 172],
      [0.5, 176],
      [0.25, 206],
    ];
    g.push(
      col(
        new T.LatheGeometry(
          pr.map(p => new T.Vector2(...p)),
          20,
        ).translate(x, y, z),
        0xcac6bc,
      ),
    );
    for (const k of [125, 127, 129.5, 132]) g.push(col(cy(7.5, 7.5, 0.5, 24, x, y + k, z), k == 127 ? 0x9fb4bd : 0x2b3035));
    for (let k = 0; k < 3; k++) g.push(col(cy(1.7, 1.7, 5, 12, x, y + 146 + k * 10, z), 0xb3261e));
    add(new T.Mesh(mergeGeometries(g), VM), 1, 1);
    roofs.red.push(mt(x, y + 206, z, 0, 2, 2, 2), mt(x, y + 134, z, 0, 8, 0.6, 8));
  }
  {
    const g = [],
      QUAY = SEAX(-1300) - 30,
      cx = QUAY - 50,
      cz = -1330;
    g.push(
      col(B(24, 9, 150, cx, 0, cz), 0x243a52),
      col(B(23, 0.6, 146, cx, 4.7, cz), 0x7a2a1e),
      col(B(20, 20, 12, cx, 14, cz - 60), 0xe2dfd6),
    );
    for (let a = 0; a < 11; a++)
      for (let b = 0; b < 8; b++)
        for (let c = 0; c < 2 + ((a * 7 + b * 3) % 4); c++)
          g.push(
            col(
              B(2.4, 2.5, 11.4, cx - 8.6 + b * 2.46, 6.3 + c * 2.56, cz - 42 + a * 10.8),
              [0xb3261e, 0x2a5d8a, 0x3b7a4a, 0xc98a1e, 0x8a8d90, 0x7a3b2c][(a * 5 + b * 3 + c * 7) % 6],
            ),
          );
    for (let k = 0; k < 9; k++) {
      const x = SEAX(0) - 120 - R() * 260,
        z = -300 + R() * 900;
      g.push(
        col(B(3.4, 1.6, 11, x, SEA + 0.6, z), 0xf2efe8),
        col(B(2.4, 1.5, 4, x, SEA + 2, z - 0.6), 0x2b4a66),
        col(cy(0.09, 0.12, 9, 6, x, SEA + 6, z + 1), 0xd8d4ca),
      );
    }
    add(new T.Mesh(mergeGeometries(g), VM), 1, 1);
  }
  const redM = new T.MeshBasicMaterial({ color: 0xff2010 });
  inst(LOW ? new T.OctahedronGeometry(0.44, 0) : new T.SphereGeometry(0.42, 8, 6), redM, roofs.red, 0, 0);
  // парящие облака пара из люков, вертолёт над городом
  const M5 = new T.Matrix4();
  let tk = 0,
    farK = 1, // лёгкий режим: до какой доли обычной дальности видна мелочь
    easy = 0; // не хватает скорости: без пучков травы и веток изгороди
  const update = (cam, dx, dz) => {
    upd(cam, dx, dz);
    S.userData.lamps?.(cam);
    if (tk++ % 10 == 0) for (const [o, x, z, f, soft] of cells) o.visible = !(soft && easy) && Math.hypot(x - cam.x, z - cam.z) < f * farK + 90;
    const t = U.time.value,
      n = U.night.value;
    for (const m of mills) m.rotation.z = -t * (m.userData.k || 0.9);
    S.userData.blink.color.setRGB(...((t * 2.2) % 1 < 0.5 ? [3.2, 1.5, 0.1] : [0.12, 0.05, 0.0]));
    redM.color.setRGB(t % 1.6 < 0.8 ? 4 * (0.25 + n) : 0.3, 0.05, 0.03);
    wheel.rotation.x = t * 0.05;
    wheel.updateMatrixWorld();
    const { cab, n: k } = wheel.userData;
    for (let i = 0; i < k; i++) {
      const a = t * 0.05 + (i / k) * 6.2832;
      cab.setMatrixAt(i, M5.makeTranslation(wheel.position.x, wheel.position.y + Math.cos(a) * 27, wheel.position.z + Math.sin(a) * 27));
    }
    cab.instanceMatrix.needsUpdate = true;
  };
  const night = n => {
    for (const m of glows) {
      const [c, k] = m.userData.g;
      m.color.copy(c).multiplyScalar(k == 0 ? 2.6 : lerp(0.42, 3.4 * k, n));
    }
    adM.emissiveIntensity = lerp(0.05, 1.1, n);
    if (S.userData.sg) S.userData.sg.emissiveIntensity = lerp(0.05, 0.42, n);
    bnM.emissiveIntensity = lerp(0.03, 0.35, n);
    S.userData.cone.visible = n > 0.05;
  };
  night(0);
  await pause();
  // всё накладное складывается последним, когда уже известно, что где стоит
  const spans = around({ B: HS.B, trk, G, Q, LITE, WI, pt, yw, zn, dome, tower });
  HS.finish();
  // сколько свободного места за оградой: туда падают обломки. У домов, воды, мостов и тоннеля нисколько
  const room = [1, -1].map(sd => {
      const o = new Float32Array(N);
      for (let i = 0; i < N; i += 4) {
        const k = zn(i),
          s = i * ds,
          w = G.wl[i];
        let r = Math.min(6, 20.6 - w);
        if (/^(bridge|bridge2|tunnel|port)$/.test(k) || (k == 'sea' && sd > 0) || s < 30 || s > trk.L - 60 || G.inGal(s, 10) || spans.some(q => Math.abs(q - s) < 9)) r = 0;
        for (const d of [1.2, 2.8, 4.4, 6, 7.4]) {
          if (d > r + 1.4) break;
          const p = pt(i, sd * (w + d)),
            q = G.locB(p[0], p[1]);
          if ((q.b && q.a < q.b.w + 1.8) || G.water(p[0], p[1]) > -6 || !G.free_(G.cor(p[0], p[1], 0.8, 0.8, 0), 0.2)) r = Math.min(r, Math.max(0, d - 1.4));
        }
        for (let q = 0; q < 4; q++) o[WI(i + q)] = r;
      }
      return o;
    });
  // дорога и тротуар: по три соседних куска вместе, вызовов втрое меньше
  for (const m of [mRoad, mWalk]) {
    const L = S.children.filter(
      o => o.isMesh && !o.isInstancedMesh && o.material === m && o.visible && o.layers.mask === 1 && !cells.some(c => c[0] === o),
    );
    for (let i = 0; i + 1 < L.length; i += 3) {
      const Q = L.slice(i, i + 3),
        k = o => Object.keys(o.geometry.attributes).sort().join() + !!o.geometry.index + o.castShadow + o.receiveShadow + o.renderOrder;
      if (
        Q.length < 2 ||
        Q.some(o => k(o) !== k(Q[0])) ||
        Q.some(o => {
          const e = o.matrix.elements;
          return e[12] || e[13] || e[14];
        })
      )
        continue;
      for (const o of Q) o.geometry.computeBoundingSphere();
      const a = Q[0].geometry.boundingSphere.center;
      if (Q.some(o => o.geometry.boundingSphere.center.distanceTo(a) > 420)) continue;
      const g = mergeGeometries(Q.map(o => o.geometry));
      if (!g) continue;
      Q[0].geometry = g;
      for (const o of Q.slice(1)) {
        S.remove(o);
        o.geometry.dispose();
      }
    }
  }
  await pause();
  // настоящая высота нарисованной дороги на срезках: по ней ставим колёса, чтобы не тонули
  const near = new Set(),
    CL = 6;
  for (const b of G.BR)
    for (let i = 0; i < b.pts.length; i += 2)
      for (let a = -2; a <= 2; a++)
        for (let q = -2; q <= 2; q++) near.add((Math.floor(b.pts[i][0] / CL) + a) * 8192 + Math.floor(b.pts[i][1] / CL) + q);
  const DH = new Map();
  for (const o of S.children) {
    if (
      !o.isMesh ||
      o.isInstancedMesh ||
      !(o.material === mRoad || o.material === mWalk || /cramp|cdeck2/.test(o.material.customProgramCacheKey?.() || ''))
    )
      continue;
    const p = o.geometry.attributes.position.array,
      I = o.geometry.index?.array,
      n = I ? I.length : p.length / 3;
    for (let i = 0; i < n; i += 3) {
      const a = (I ? I[i] : i) * 3,
        b = (I ? I[i + 1] : i + 1) * 3,
        c_ = (I ? I[i + 2] : i + 2) * 3;
      if (
        !near.has(Math.floor(p[a] / CL) * 8192 + Math.floor(p[a + 2] / CL)) &&
        !near.has(Math.floor(p[b] / CL) * 8192 + Math.floor(p[b + 2] / CL))
      )
        continue;
      const t = [p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c_], p[c_ + 1], p[c_ + 2]],
        x0 = Math.floor(Math.min(t[0], t[3], t[6]) / CL),
        x1 = Math.floor(Math.max(t[0], t[3], t[6]) / CL),
        z0 = Math.floor(Math.min(t[2], t[5], t[8]) / CL),
        z1 = Math.floor(Math.max(t[2], t[5], t[8]) / CL);
      for (let x = x0; x <= x1; x++)
        for (let z = z0; z <= z1; z++) {
          const k = x * 8192 + z;
          (DH.get(k) || DH.set(k, []).get(k)).push(t);
        }
    }
  }
  const deck = (x, z, ym) => {
    const L = DH.get(Math.floor(x / CL) * 8192 + Math.floor(z / CL));
    let h = null;
    if (L)
      for (const t of L) {
        const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]);
        if (d > -1e-7 && d < 1e-7) continue;
        const a = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d,
          b = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d;
        if (a < -0.001 || b < -0.001 || a + b > 1.001) continue;
        const y = a * t[1] + b * t[4] + (1 - a - b) * t[7];
        if (y < ym && (h == null || y > h)) h = y;
      }
    return h;
  };
  return {
    group: S,
    trees,
    deck,
    lights,
    update,
    hAt,
    F,
    night,
    // карта крыш снимается со всем городом сразу, а не с тем, что рядом с камерой
    bare: on => {
      for (const c of cells) {
        if (c[3] < 300) continue;
        if (on) ((c.v = c[0].visible), (c[0].visible = true));
        else c[0].visible = c.v;
      }
      for (const o of S.children) if (o.multi) o.multi.all = on;
    },
    // середина и половина ширины всего города: по ним снимаются карта «что закрыто от дождя» и дальние тени
    ...(() => {
      const lo = q => Math.min(...F.map(f => f[q])),
        hi = q => Math.max(...F.map(f => f[q]));
      return { c: [(lo('x') + hi('x')) / 2, (lo('z') + hi('z')) / 2], ex: Math.max(hi('x') - lo('x'), hi('z') - lo('z')) / 2 + 90 };
    })(),
    parked: park_,
    cones: S.userData.cones,
    posts,
    solid,
    wallAt,
    ease: (q, k = 1) => ((easy = q > 2), (farK = k)),
    fence: { sec: SEC, cut: CUT, cov: COV, wall: HW, room },
    treeHide: upd.hide,
    treeRefs: upd.refs,
    panes,
    crack,
    glaze,
    bench,
    count: HS.counts(),
  };
}
