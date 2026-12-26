// Голографические указатели: ряды объёмных стрелок на внешней стороне поворотов, у коротких путей и трамплинов.
// Все стрелки города или леса это одна сетка с повторами, один вызов. Место каждой считается один раз на загрузке, движение и помехи целиком в шейдере.
import * as T from 'three';
import { frame, groundY, HALF } from './sim.js';
import { forkSide } from './forks.js';

const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => ((x = cl((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x)),
  P = 0.6, // шаг между стрелками в долях высоты знака
  W = 0.32, // толщина пера
  S = 0.78, // насколько перо скошено
  N = 4, // стрелок в знаке
  EDGE = 0.45; // от края дороги до ближнего конца знака: дальше бордюра на дорогу не заходит ни один
const GREEN = [0.05, 1.0, 0.46],
  AMBER = [1.0, 0.3, 0.015],
  RED = [1.0, 0.085, 0.05],
  YELLOW = [1.0, 0.66, 0.02],
  CYAN = [0.03, 0.66, 1.0];

// повороты по самой дороге: участок одной кривизны, где руль повёрнут заметно
export function corners(T_) {
  const n = T_.N,
    ds = T_.ds,
    k = T_.k,
    lim = 0.0042,
    out = [];
  let i0 = 0;
  while (i0 < n && Math.abs(k[i0]) > lim) i0++; // начинаем с прямой
  let c = null;
  for (let q = 0; q <= n; q++) {
    const i = (i0 + q) % n,
      v = k[i],
      g = Math.abs(v) > lim ? Math.sign(v) : 0;
    if (c && g !== c.sg) {
      // короткий просвет внутри одного поворота не рвёт его на два
      let j = 1;
      while (j * ds < 14 && Math.sign(k[(i + j) % n]) === c.sg && Math.abs(k[(i + j) % n]) <= lim) j++;
      if (g === 0 && j * ds < 14 && Math.abs(k[(i + j) % n]) > lim && Math.sign(k[(i + j) % n]) === c.sg) continue;
      c.s1 = (i0 + q) * ds;
      out.push(c);
      c = null;
    }
    if (!c && g) c = { sg: g, s0: (i0 + q) * ds, a: 0, k: 0 };
    if (c) {
      c.a += Math.abs(v) * ds;
      if (Math.abs(v) > c.k) c.k = Math.abs(v);
    }
  }
  return out.filter(c => c.a > 0.24);
}

export class Signs {
  // o: сцена, трасса, время, ночь, busy(x, z, r) занято ли место столбом, домом или остановкой, near(s) можно ли ставить
  constructor(scene, trk, U, o = {}) {
    this.trk = trk;
    const L = [];
    this.L = L;
    // деревья по клеткам 16 м: знаков триста, деревьев тысячи
    this.H = new Map();
    for (const t of o.trees || []) {
      const k = Math.floor(t.x / 16) * 4096 + Math.floor(t.z / 16);
      (this.H.get(k) || this.H.set(k, []).get(k)).push(t);
    }
    this.turns(L, o);
    this.ways(L, o);
    this.ramps(L);
    const g = this.shape(),
      n = L.length,
      A = [0, 1, 2, 3].map(() => new Float32Array(n * 4));
    L.forEach((e, i) => {
      A[0].set([e.x, e.y, e.z, e.h], i * 4);
      A[1].set([...e.X, e.n], i * 4);
      A[2].set([...e.F, e.i], i * 4);
      A[3].set([...e.c, e.sd], i * 4);
    });
    A.forEach((a, i) => g.setAttribute('i' + i, new T.InstancedBufferAttribute(a, 4)));
    g.instanceCount = n;
    this.m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
        uniforms: { t: U.time, uN: U.night, k: { value: 1 } },
        vertexShader: `attribute vec4 q,i0,i1,i2,i3;uniform float t,k;varying vec2 v;flat varying vec4 C;flat varying vec3 I;varying vec3 e;varying float al;flat varying float ty;
float h1(float n){return fract(sin(n*91.345)*47453.545);}
void main(){C=i3;I=vec3(i1.w,i2.w,i3.w);ty=q.x;v=position.xy;e=vec3(q.y,q.z,q.w);vec3 X=i1.xyz,F=i2.xyz,Y=normalize(cross(F,X));vec3 d=cameraPosition-i0.xyz;float D=length(d),fc=dot(d,F)/D;
 // издали проявляется, за спиной гаснет
 al=k*smoothstep(196.,150.,D)*smoothstep(-.12,.22,fc)*smoothstep(1.4,5.,D);float up=smoothstep(190.,158.,D);
 vec3 p=position;float w=(i1.w-1.)*${P}+${W + S * 0.5};p.x-=w*.5;if(ty>.5&&q.y>i1.w-.5)al=0.;if(ty<.5)p.x=mix(-w*.5-.30,w*.5+.30,position.x);
 p.y*=mix(.04,1.,up);v=vec2(p.x+w*.5,position.y);float bob=sin(t*1.3+i3.w*6.)*.018;
 vec3 o=i0.xyz+(X*p.x+Y*(p.y+bob)+F*p.z)*i0.w;gl_Position=projectionMatrix*viewMatrix*vec4(o,1.);if(al<.004)gl_Position=vec4(2.,2.,2.,1.);}`,
        fragmentShader: `uniform float t,uN;varying vec2 v;flat varying vec4 C;flat varying vec3 I;varying vec3 e;varying float al;flat varying float ty;
float h1(float n){return fract(sin(n*91.345)*47453.545);}
// расстояние до края ближайшей стрелки и её номер
vec2 ch(vec2 p){float f=p.x+abs(p.y)*${S}-${(S * 0.5 + W * 0.5).toFixed(3)},i=clamp(floor(f/${P}+.5),0.,I.x-1.);return vec2(max((abs(f-i*${P})-${W * 0.5})*.79,abs(p.y)-.5),i);}
void main(){vec3 c=C.rgb,W=vec3(1.);float day=1.-uN;
 // волна бежит туда, куда поворот: по стрелкам знака и дальше к следующему знаку
 float id=ty>.5?e.x:0.;
 if(ty>.5){float w=fract(t*.95-(I.y*I.x+id)*.105),pu=smoothstep(.0,.05,w)*exp(-w*5.);float a=.62*al;vec3 o=c*mix(.34,.16,e.z)*(1.+2.2*pu)*mix(1.,1.25,day)+c*smoothstep(.12,.0,e.z)*.5;gl_FragColor=vec4(o*a,a*mix(.78,.55,e.z));return;}
 vec2 p=v;float b=floor(t*11.+I.z*17.),gl=step(.90,h1(b+I.z*3.)),r=floor(p.y*9.+b*3.);float sh=gl*(h1(r+b)-.5)*.16*step(.55,h1(r*1.7+b));p.x+=sh;
 float fw=max(fwidth(p.x)+fwidth(p.y),1e-4)*.75,ab=.010+.035*gl;vec2 q=ch(p);id=q.y;
 float m=clamp(.5-q.x/fw,0.,1.),mr=clamp(.5-ch(p+vec2(ab,0.)).x/fw,0.,1.),mb=clamp(.5-ch(p-vec2(ab,0.)).x/fw,0.,1.);
 float w=fract(t*.95-(I.y*I.x+id)*.105),pu=smoothstep(.0,.05,w)*exp(-w*5.);
 float ed=smoothstep(-.050-fw,-.050+fw,q.x),sc=.86+.14*step(.5,fract(p.y*13.-t*1.1))*(1.-smoothstep(.04,.12,fw)),fl=.94+.06*sin(t*47.+I.z*9.);
 // перья через одно: цветное и белёсое, край каждого горит
 float od=mod(id,2.);vec3 f=mix(c,mix(c,W,.80),od*.85);float g=.62+.38*smoothstep(-.17,0.,q.x);
 vec3 o=f*(g*sc+1.3*pu)+mix(c,W,.55)*ed*(.55+.8*pu);float A=m*mix(.90,.70,od)*fl;
 o*=mix(1.15,1.28,day);vec3 M=vec3(mr,m,mb);vec3 out_=o*M*fl*mix(.92,.80,od);
 out_+=vec3(1.,.15,.25)*max(mr-m,0.)*.55+vec3(.15,.35,1.)*max(mb-m,0.)*.65;
 // ореол и бегущая полоса развёртки
 float ha=exp(-max(q.x,0.)*11.)*(1.-m);ha*=smoothstep(.30,.0,max(q.x,0.));out_+=c*ha*(.16+.35*pu)*mix(.7,1.,day);A+=ha*.10;
 float ln=fract(p.y*.5+.5-t*.33);out_+=m*mix(c,W,.5)*smoothstep(.96,1.,ln)*.8;
 out_*=al;A*=al;if(max(out_.r,max(out_.g,out_.b))+A<.004)discard;gl_FragColor=vec4(out_,min(A,1.));}`,
      }),
    );
    this.m.frustumCulled = false;
    this.m.layers.set(2);
    this.m.renderOrder = 6;
    this.m.matrixAutoUpdate = false;
    scene.add(this.m);
  }
  // форма знака: передняя плоскость (стрелки на ней чертит шейдер) и боковые стенки каждой стрелки, уходящие вглубь
  shape() {
    const g = new T.InstancedBufferGeometry(),
      V = [],
      Q = [],
      I = [],
      D = -0.17,
      quad = (a, b, i) => {
        const o = V.length / 3;
        V.push(a[0], a[1], 0, b[0], b[1], 0, b[0], b[1], D, a[0], a[1], D);
        for (const z of [0, 0, 1, 1]) Q.push(1, i, 0, z);
        I.push(o, o + 1, o + 2, o, o + 2, o + 3);
      };
    for (let i = 0; i < N; i++) {
      const x0 = i * P,
        s = S * 0.5,
        A = [
          [x0, 0.5],
          [x0 + W, 0.5],
          [x0 + W + s, 0],
          [x0 + W, -0.5],
          [x0, -0.5],
          [x0 + s, 0],
        ];
      A.forEach((a, j) => quad(a, A[(j + 1) % 6], i));
    }
    const o = V.length / 3;
    V.push(0, -0.78, 0, 1, -0.78, 0, 1, 0.78, 0, 0, 0.78, 0);
    Q.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    g.setAttribute('position', new T.Float32BufferAttribute(V, 3));
    g.setAttribute('q', new T.Float32BufferAttribute(Q, 4));
    g.setIndex(I);
    return g;
  }
  // знак: место, куда смотрит (откуда едут) и куда указывает
  put(L, x, y, z, from, h, c, n, i, dir) {
    let fx = from[0] - x,
      fz = from[1] - z;
    const l = Math.hypot(fx, fz) || 1;
    fx /= l;
    fz /= l;
    // dir: 1 стрелка вправо от смотрящего, -1 влево, 0 вверх. Ось знака всегда поперёк взгляда
    const X = dir ? [fz * dir, 0, -fx * dir] : [0, 1, 0];
    L.push({ x, y, z, h, X, F: [fx, 0, fz], c, n, i, sd: Math.abs(Math.sin(x * 12.9 + z * 78.2) * 437.5) % 1 });
  }
  near(x, z) {
    const a = Math.floor(x / 16),
      b = Math.floor(z / 16),
      R = [];
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) R.push(...(this.H.get(i * 4096 + j) || []));
    return R;
  }
  // Место знака: целиком за бордюром. Внутренний край стрелок стоит ровно у края дороги, наружу хватает места до стены.
  // Тротуар узкий, поэтому знак развёрнут, как щит на настоящем повороте: дальним концом к дороге. Углы и места рядом по ходу перебираем,
  // берём то, где знак крупнее и дальше от крон, столбов и стен
  spot(s, sd, h, n, o) {
    const K = this.trk,
      f = {},
      b = {},
      len = (n - 1) * P + W + S * 0.5;
    let best = null;
    for (const ds of [0, 3.5, -3.5, 7, -7, 10]) {
      const q = s + ds;
      if (K.inTun?.(q) && !o.roof) continue;
      frame(K, q, f);
      if (forkSide(K, f.i, sd) && (sd > 0 ? f.wl : f.wr) > HALF + 5.6) continue; // там вторая дорога развилки
      frame(K, q - 42, b);
      const lx = f.tz * sd, // от оси дороги к знаку
        lz = -f.tx * sd,
        w = sd > 0 ? f.wl : f.wr,
        lo = HALF + EDGE,
        hi = Math.min(w - 0.35, HALF + (K.city ? 4.4 : 5.6));
      for (const a of [0.3, 0.55, 0.8, 1.02]) {
        const ex = f.x + lx * lo - b.x,
          ez = f.z + lz * lo - b.z,
          l = Math.hypot(ex, ez) || 1,
          fx = (-ex / l) * Math.cos(a) - lx * Math.sin(a),
          fz = (-ez / l) * Math.cos(a) - lz * Math.sin(a),
          fl = Math.hypot(fx, fz) || 1,
          ax = fz / fl, // ось знака
          az = -fx / fl,
          c = Math.max(0.12, Math.abs(ax * lx + az * lz)); // какая доля длины ложится поперёк дороги
        let hh = Math.min(h, (hi - lo) / (len * c));
        if (hh < 1.9) continue;
        const half = (hh * len) / 2,
          d = lo + half * c,
          x = f.x + lx * d,
          z = f.z + lz * d;
        // под сводом тоннеля знак ниже и меньше, в галереях его нет
        const top = o.roof?.(x, z, q) ?? 1e9;
        hh = Math.min(hh, top - 3.3);
        if (hh < 1.9) continue;
        if (o.busy && [-1, -0.6, -0.2, 0.2, 0.6, 1].some(e => o.busy(x + ax * half * e, z + az * half * e, 0.3))) continue;
        let m = 9;
        for (const t of this.near(x, z)) {
          const X = t.x - x,
            Z = t.z - z;
          if (Math.abs(X) > 14 || Math.abs(Z) > 14) continue;
          const u = cl(X * ax + Z * az, -half, half),
            r = Math.hypot(X - ax * u, Z - az * u) - 2.6 * (t.s || 1);
          if (r < m) m = r;
        }
        const v = Math.min(m, 1.2) * 2.4 - Math.abs(ds) * 0.1 + (2.2 * hh) / h + 1.6 * Math.cos(a);
        if (!best || v > best.v) best = { v, m, x, z, h: hh, y: groundY(f, sd * d), from: [x + fx * 10, z + fz * 10] };
      }
    }
    return best;
  }
  turns(L, o) {
    const K = this.trk,
      C = corners(K);
    this.C = C;
    for (const c of C) {
      const len = c.s1 - c.s0,
        // крутизна: в городе повороты плавнее, чем в лесу, поэтому учитывается и то, насколько он длинный
        hard = Math.max(ss(1 / 135, 1 / 80, c.k), 0.8 * ss(1.15, 1.7, c.a)),
        n = cl(Math.round(len / (hard > 0.5 ? 17 : 22)), 3, 6),
        st = cl(len / n, 19, 30),
        h = 3.1 + 0.9 * hard,
        col = hard > 0.62 ? RED : hard > 0.3 ? AMBER : GREEN,
        // первый знак виден ещё с прямой, последний держит выход из поворота
        s0 = c.s0 + Math.min(len * 0.12, 8);
      c.hard = hard;
      for (let q = 0; q < n; q++) {
        const e = this.spot(s0 + q * st, -c.sg, h, 3, o);
        if (e) this.put(L, e.x, e.y + 1.9 + e.h * 0.5, e.z, e.from, e.h, col, 3, q, -c.sg);
      }
    }
  }
  // короткие пути: жёлтые зовут сквозь дом, голубые на крышу
  ways(L, o) {
    for (const D of [...(this.trk.dia || []), ...(this.trk.forks || [])]) {
      const col = D.roof ? CYAN : YELLOW;
      let i = 0;
      for (const ds of [-96, -68, -42, -18]) {
        const e = this.spot(D.s0 + ds, D.sg, 3, 3, o);
        if (e) this.put(L, e.x, e.y + 1.9 + e.h * 0.5, e.z, e.from, e.h, col, 3, i++, -D.sg);
      }
    }
  }
  // трамплин: колонки стрелок вверх на обоих бордюрах
  ramps(L) {
    const K = this.trk,
      f = {},
      b = {},
      h = 1.15;
    for (const r of K.ramps || []) {
      frame(K, r.s + 0.6, f);
      frame(K, r.s - 40, b);
      for (const e of [-1, 1]) {
        const d = e * (HALF + EDGE + h * 0.5);
        if (Math.abs(d) > (d > 0 ? f.wl : f.wr) - 0.4) continue;
        const x = f.x + f.tz * d,
          z = f.z - f.tx * d;
        this.put(L, x, groundY(f, d) + 1.9, z, [b.x + b.tz * d, b.z - b.tx * d], h, CYAN, 3, 0, 0);
      }
    }
  }
  // ночью и в дождь ближние стрелки красят своим светом тротуар и стены: два самых близких впереди знака
  glow(X, P, k) {
    if (k < 0.1) return;
    let a = null,
      b = null,
      da = 55,
      db = 55;
    for (const e of this.L) {
      const x = e.x - P.x,
        z = e.z - P.z;
      if (Math.abs(x) > 55 || Math.abs(z) > 55 || x * Math.sin(P.yaw) + z * Math.cos(P.yaw) < -6) continue;
      const d = Math.hypot(x, z);
      if (d < da) {
        b = a;
        db = da;
        a = e;
        da = d;
      } else if (d < db) {
        b = e;
        db = d;
      }
    }
    for (const [e, d] of [[a, da], [b, db]]) if (e) X.glow(e.x + e.F[0] * 0.8, e.y - 0.6, e.z + e.F[2] * 0.8, 7.5, e.c.map(v => v * 0.3 * k * (1 - d / 55)));
  }
  // виден только в гонке
  show(on) {
    this.m.visible = on;
  }
}
