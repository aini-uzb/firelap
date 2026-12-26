// Погода: дождь и ливень. Струи, круги и волны на лужах, всплески, водяная пыль из-под колёс, свет фар в каплях, капли с мостов и крыш, гроза, капли на объективе.
// Почти всё считает видеокарта: процессор только рождает брызги и двигает десяток капель на стекле. Сухой заезд не платит ничего: сетки спрятаны, проходы не идут.
// Мокрый асфальт и лужи рисуют сами материалы дорог (city.js, world.js) словами из RAINU (gfx.js), небо с тучами sky.js, осколки shard.js
import * as T from 'three';
import { U, LITE, shadowRT } from './gfx.js';

export const WET = [
  [0, 'Сухо'],
  [1, 'Дождь'],
  [2, 'Ливень'],
  [3, 'Как повезёт'],
];
export const GRIP = [1, 0.96, 0.92], // сцепление своей машины
  PACE = [1, 0.985, 0.965]; // во сколько раз осторожнее едут соперники
const FALL = [0, 0.55, 1], // сила струй
  POOL = [0, 0.5, 1]; // сколько луж
const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => ((x = cl((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x)),
  rnd = Math.random,
  fr = x => x - Math.floor(x);

// свет на капле или облачке воды: небо, фары машин, фонари улицы, выстрелы и взрывы
const LIT = `uniform vec3 rA;uniform vec4 hP[4],hD[4],uRdP,uRdT,uRn;uniform float lm;uniform vec4 fL[4];uniform vec3 fC[4];
vec3 rLit(vec3 p){vec3 o=rA*(1.+uRn.z*5.);
 for(int i=0;i<4;i++){if(hP[i].w<=0.)continue;vec3 d=p-hP[i].xyz;float l=length(d)+.01,c=dot(d/l,hD[i].xyz);o+=vec3(.92,.96,1.)*hP[i].w*smoothstep(.80,.985,c)*smoothstep(46.,8.,l)/(1.+l*.10);}
 if(lm>0.){vec2 r=p.xz-uRdP.xz;float s=uRdP.w+dot(r,uRdT.xy),d=dot(r,vec2(uRdT.y,-uRdT.x)),k=floor(s/40.+.5),sg=mod(k,2.)<.5?1.:-1.;vec3 g=vec3(s-k*40.,p.y-uRdP.y-8.2,d-sg*7.);float y=max(-g.y,0.);o+=vec3(1.,.70,.40)*lm*step(g.y,.3)*exp(-dot(g.xz,g.xz)/(1.5+y*y*.55))*9./(4.+y*y);}
 for(int i=0;i<4;i++){vec3 e=fL[i].xyz-p;o+=fC[i]*3./(1.+dot(e,e)*7./(fL[i].w*fL[i].w));}
 return o;}
`;
// закрыто ли место сверху
const OPEN = `uniform sampler2D uRh;uniform mat4 uRm;float openS(vec3 w){vec2 u=(uRm*vec4(w,1.)).xy;return step(textureLod(uRh,u,0.).r,w.y+.6);}
`;
const box4 = () => {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = 0;
  return g;
};
const inst = (g, k, a, n = 4, dyn = false) => {
  const b = new T.InstancedBufferAttribute(a, n);
  if (dyn) b.setUsage(T.DynamicDrawUsage);
  g.setAttribute(k, b);
  return b;
};
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';

const NSP = 640, // облачка и брызги из-под колёс
  NDR = 46, // крупные капли на объективе
  NMI = 110; // мелкие
export class Rain {
  // o: r, post, FXL, trk, city, cam, calm, noise (рисунок шума), area [x, z, половина ширины карты], P, riv, vOf(c), yOf(c), gnd(x, z), foc() на кого смотрит камера, snd
  constructor(o) {
    const { r, post, FXL, trk, city, cam, calm, noise, area, snd, gnd, vOf, yOf, foc } = o;
    this.tW = { value: o.water }; // рисунок брызг: tools/env/water.py
    Object.assign(this, { hk: o, r, post, FXL, trk, city, cam, calm, noise, area, snd, gnd, vOf, yOf, foc });
    this.amb = new T.Vector3(0.5, 0.55, 0.6);
    this.mi = [];
    this.wx = 0; // погода заезда: 0, 1, 2
    this.next = null; // что выпало на следующий заезд при «как повезёт»
    this.now = 0;
    this.on = false;
    this.cv = new T.Vector3();
    this.cp = new T.Vector3();
    this.fT = 9;
    this.fl = 0;
    this.last = -1;
    this.dirt = 0;
    this.sp0 = [];
    this.masks();
    this.water();
    this.streaks();
    this.splashes();
    this.drips();
    this.spray();
    this.beads();
    this.lens();
    // картинка шума нужна и процессору: по ней он знает, где на дороге стоит лужа
    const im = o.noise.image,
      c = document.createElement('canvas');
    c.width = im.width;
    c.height = im.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    this.nd = x.getImageData(0, 0, c.width, c.height).data;
    this.nw = c.width;
    U.rs.value = this.roofM.shadow.map.depthTexture;
    this.level(0);
  }
  get P() {
    return this.hk.P;
  }
  get riv() {
    return this.hk.riv;
  }
  // что выпадет: v из настроек или задания
  roll() {
    const q = /check/.test(location.search) ? 0 : rnd(); // проверкам нужна одинаковая погода
    return (this.next = q < 0.66 ? 0 : q < 0.87 ? 1 : 2);
  }
  pick(v) {
    return v === 0 || v === 1 || v === 2 ? v : (this.next ?? this.roll());
  }
  // погода заезда: лужи и мокрый блеск сразу, струи с первого кадра
  set(w) {
    this.wx = w;
    this.on = w > 0;
    this.now = FALL[w];
    U.rn.value.set(FALL[w], POOL[w], 0, w ? 1 : 0);
    U.cw.value = w ? 1 : 0;
    this.fT = 5 + rnd() * 6;
    if (!w) {
      for (const m of [this.ms, this.mc, this.md, this.mp, this.mb]) m.visible = false;
      U.wo.value.w = 0;
      this.dr.length = 0;
    }
    this.sk = null;
  }
  // ступень нагрузки из perf.js: сначала уходят капли на объективе, потом волны и всплески, потом струи
  level(q) {
    this.lv = { k: [1, 1, 0.75, 0.6, 0.5, 0.4, 0.3, 0.2][Math.max(0, q)] * (LITE ? 0.6 : 1), lens: q < 1 && !LITE ? 1 : 0, wave: q < 3 && !LITE ? 1 : 0 };
    if (!this.lv.lens) this.dr.length = 0;
  }

  // ---------- карта «что закрыто сверху»: один раз на загрузке город снимается отвесно сверху, как для теней
  masks() {
    const [cx, cz, ex] = this.area,
      n = this.city ? (LITE ? 2048 : 3072) : LITE ? 1024 : 2048, // город шире открытой карты: мельче клетка, иначе в тоннеле и под мостом рваный край
      l = (this.roofM = new T.DirectionalLight()),
      k = l.shadow.camera;
    l.castShadow = true;
    l.shadow.mapSize.set(n, n);
    l.shadow.map = shadowRT(n);
    this.r.setRenderTarget(l.shadow.map);
    this.r.clear();
    this.r.setRenderTarget(null);
    k.left = k.bottom = -ex;
    k.right = k.top = ex;
    k.near = 1;
    k.far = 700;
    k.updateProjectionMatrix();
    this.top = 520;
    l.position.set(cx, this.top, cz + 0.05);
    l.target.position.set(cx, 0, cz);
    l.updateMatrixWorld();
    l.target.updateMatrixWorld();
    this.due = true;
    this.H = null;
  }
  // зовёт main.js внутри прохода теней: draw рисует одну лампу l
  roof(draw, PK) {
    this.due = false;
    const l = this.roofM,
      [cx, cz, ex] = this.area;
    PK.wide(cx, cz, ex * 1.5, () => draw(l));
    U.rm.value.copy(l.shadow.matrix);
  }
  // те же высоты процессору: где камера и машины под крышей, где с моста капает
  heights() {
    if (this.H || this.due) return;
    const n = (this.hn = this.city && !LITE ? 2048 : 1024),
      r = this.r,
      rt = new T.WebGLRenderTarget(n, n, { type: T.FloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }),
      m = new T.ShaderMaterial({
        vertexShader: VS,
        fragmentShader: '#include <packing>\nuniform sampler2D t;uniform float top;varying vec2 v;void main(){gl_FragColor=vec4(top-1.-unpackRGBAToDepth(textureLod(t,v,0.))*699.);}',
        uniforms: { t: { value: this.roofM.shadow.map.texture }, top: { value: this.top } },
        depthTest: false,
        depthWrite: false,
      }),
      was = r.getRenderTarget(),
      b = new Float32Array(n * n * 4);
    this.post.pass(m, rt);
    r.readRenderTargetPixels(rt, 0, 0, n, n, b);
    r.setRenderTarget(was);
    this.H = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) this.H[i] = b[i * 4];
    // видеокарте хватает одной высоты на клетку: большую картинку сразу отпускаем
    const t = new T.DataTexture(this.H, n, n, T.RedFormat, T.FloatType);
    t.needsUpdate = true;
    this.uRh.value = t;
    rt.dispose();
    m.dispose();
  }
  // высота самого верхнего предмета над точкой
  hi(x, z) {
    if (!this.H) return -1e9;
    const q = this._q || (this._q = new T.Vector3());
    q.set(x, 0, z).applyMatrix4(U.rm.value);
    const n = this.hn,
      i = (q.x * n) | 0,
      j = (q.y * n) | 0;
    return i < 0 || j < 0 || i >= n || j >= n ? -1e9 : this.H[j * n + i];
  }
  open(x, y, z) {
    return this.hi(x, z) < y + 1.2;
  }

  // ---------- вода: круги от капель одной картинкой, волны от машин настоящим расчётом
  water() {
    const n = LITE ? 256 : 512,
      o = { depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping };
    this.rip = new T.WebGLRenderTarget(n, n, { ...o, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    U.rip.value = this.rip.texture;
    this.mR = new T.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: `uniform float t;varying vec2 v;vec3 h3(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yxx)*q.zyx);}
void main(){vec2 o=vec2(0.);for(int k=0;k<2;k++){float N=k==0?9.:14.;vec2 u=v*N,c=floor(u);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 g=c+vec2(i,j),m=mod(g,N)+float(k)*31.;vec3 h=h3(m);float a=t*(.9+.7*h.z)+h.x*9.,y=floor(a);a-=y;vec3 q=h3(m+y*1.71+57.);if(q.z>.72)continue;vec2 d=u-g-.15-.7*q.xy;float l=length(d)+1e-4,R=a*.92,e=(l-R)/.135;if(e>1.||e<-3.2)continue;
 o+=d/l*sin(e*3.6)*exp(-e*e*.55)*pow(1.-a,1.7)*(k==0?1.:.7);}}
 gl_FragColor=vec4(clamp(o*.5+.5,0.,1.),0.,1.);}`,
      uniforms: { t: U.time },
      depthTest: false,
      depthWrite: false,
    });
    if (LITE) return;
    const w = (this.wn = 512);
    this.ws = 56; // сколько метров вокруг камеры
    this.wv = [0, 1].map(() => new T.WebGLRenderTarget(w, w, { ...o, type: T.HalfFloatType, format: T.RGFormat }));
    U.wav.value = this.wv[0].texture;
    this.stamps = Array.from({ length: 16 }, () => new T.Vector4());
    this.stA = new Float32Array(16);
    this.mW = new T.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: `uniform sampler2D t;uniform vec4 o,st[16];uniform float am[16];uniform int n;uniform float px;varying vec2 v;void main(){vec2 c=textureLod(t,v,0.).rg;float s=textureLod(t,v+vec2(px,0.),0.).r+textureLod(t,v-vec2(px,0.),0.).r+textureLod(t,v+vec2(0.,px),0.).r+textureLod(t,v-vec2(0.,px),0.).r;
 float h=(s*.5-c.g)*.972;vec2 p=o.xy+(fract(v-o.xy*o.z+.5)-.5)/o.z;for(int i=0;i<16;i++){if(i>=n)break;vec4 q=st[i];vec2 b=q.zw-q.xy,a=p-q.xy;float k=clamp(dot(a,b)/max(dot(b,b),1e-4),0.,1.);float d=length(a-b*k);h-=am[i]*exp(-d*d*22.);}
 vec2 e=abs(p-o.xy)*o.z;h*=1.-smoothstep(.44,.5,max(e.x,e.y));gl_FragColor=vec4(clamp(h,-1.,1.),c.r,0.,1.);}`,
      uniforms: { t: { value: null }, o: U.wo, st: { value: this.stamps }, am: { value: this.stA }, n: { value: 0 }, px: { value: 1 / w } },
      depthTest: false,
      depthWrite: false,
    });
    this.wt = 0;
    this.wq = new Map();
  }
  stepWater(dt) {
    const r = this.r,
      m = r.shadowMap.needsUpdate,
      was = r.getRenderTarget();
    r.shadowMap.needsUpdate = false;
    if ((this.odd ^= 1) || dt > 0.02) this.post.pass(this.mR, this.rip);
    const o = U.wo.value;
    o.w = this.lv.wave && !LITE ? 1 : 0;
    if (o.w) {
      const c = this.cam.position;
      o.set(c.x, c.z, 1 / this.ws, 1);
      // колёса ближних машин чертят по воде
      let n = 0;
      const seen = this.wq;
      for (const e of [this.P, ...this.riv]) {
        if (n > 12 || e.wr || e.hid || e.out || (e.alt || 0) > 0.15 || Math.abs(e.x - c.x) > 26 || Math.abs(e.z - c.z) > 26) continue;
        const V = this.vOf(e);
        if (!V) continue;
        const s = Math.sin(e.yaw),
          k = Math.cos(e.yaw),
          v = Math.hypot(e.vx || 0, e.vz || 0);
        if (v < 0.5) continue;
        for (const i of [2, 3, 0, 1]) {
          if (n >= 16) break;
          if (i < 2 && e !== this.P) continue;
          const h = V.g.hubs[i],
            x = e.x + s * h[1] + k * h[0],
            z = e.z + k * h[1] - s * h[0],
            id = (e === this.P ? 0 : 1 + e.vi) * 4 + i,
            q = seen.get(id);
          if (q && Math.hypot(q[0] - x, q[1] - z) < 4) {
            this.stamps[n].set(q[0], q[1], x, z);
            this.stA[n++] = Math.min(0.12, 0.03 + v * 0.002);
          }
          seen.set(id, [x, z]);
        }
      }
      // шестьдесят шагов волны в секунду при любой частоте кадров
      this.wt = Math.min(this.wt + dt * 60, 2.5);
      const u = this.mW.uniforms;
      u.n.value = n;
      while (this.wt >= 1) {
        this.wt--;
        u.t.value = this.wv[0].texture;
        this.post.pass(this.mW, this.wv[1]);
        this.wv.reverse();
        u.n.value = 0;
      }
      U.wav.value = this.wv[0].texture;
    }
    r.setRenderTarget(was);
    r.shadowMap.needsUpdate = m;
  }

  // ---------- лужа под точкой: та же формула, что в шейдере дороги
  nz(u, v, c) {
    const n = this.nw,
      D = this.nd;
    u = fr(u) * n - 0.5;
    v = fr(v) * n - 0.5;
    const i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      g = (x, y) => D[(((y + n) % n) * n + ((x + n) % n)) * 4 + c];
    return (g(i, j) * (1 - a) * (1 - b) + g(i + 1, j) * a * (1 - b) + g(i, j + 1) * (1 - a) * b + g(i + 1, j + 1) * a * b) / 255;
  }
  pud(x, z, s, d) {
    if (!this.wx) return 0;
    const N = this.trk.N * this.trk.ds,
      e = Math.abs(d),
      C = this.city;
    if (e > (C ? 12 : 6.2)) return 0;
    if (C && s > N - 100) s -= N;
    const a = this.nz(C ? x * 0.037 : d * 0.037, C ? z * 0.037 : s * 0.037, 0),
      b = this.nz(d * 0.012, s * 0.0043, 1),
      ld = (fr(d / 6) - 0.5) * 6,
      rut = Math.exp(-(((Math.abs(ld) - 0.86) / 0.36) ** 2)),
      v = a * 0.52 + b * 0.48 + rut * 0.055 + (C ? ss(8.6, 11.7, e) : ss(4.2, 5.9, e)) * 0.13,
      th = 0.8 + (0.575 - 0.8) * POOL[this.wx];
    return cl((v - th) / 0.05, 0, 1);
  }

  // ---------- струи: коробка капель ездит вместе с камерой, размер от близости, длина от скорости
  mat(vs, fs, u) {
    return this.FXL.mat(OPEN + LIT + vs, fs, {}, u);
  }
  streaks() {
    const n = LITE ? 2600 : 6400,
      g = box4(),
      a = new Float32Array(n * 4),
      b = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const k = i % 16,
        L = k < 2 ? 9 : k < 8 ? 30 : 84;
      a.set([rnd(), rnd(), rnd(), rnd()], i * 4);
      b.set([L, k < 2 ? 0.0042 : k < 8 ? 0.0052 : 0.012, k < 2 ? 0.55 : k < 8 ? 0.8 : 0.75, k < 2 ? 9 : k < 8 ? 15 : 26], i * 4);
    }
    inst(g, 'a', a);
    inst(g, 'b', b);
    this.sn = n;
    this.R = {
      rA: { value: new T.Vector3() },
      hP: { value: [0, 1, 2, 3].map(() => new T.Vector4()) },
      hD: { value: [0, 1, 2, 3].map(() => new T.Vector4()) },
      uRdP: U.rdP,
      uRdT: U.rdT,
      uRn: U.rn,
      lm: { value: 0 },
      uRh: (this.uRh = { value: null }),
      uRm: U.rm,
      wv: { value: new T.Vector3(1.5, 0, 0.8) }, // ветер
      cv: { value: this.cv },
    };
    this.ms = this.FXL.put(
      new T.Mesh(
        g,
        this.mat(
          `attribute vec4 a,b;uniform vec3 wv,cv;uniform float rk;varying vec2 q;varying vec4 c;varying float vz;
void main(){q=position.xy;vec3 B=vec3(b.x,b.w,b.x),vel=vec3(wv.x,-9.2-2.4*a.w,wv.z);vec3 f=vec3(-iV[2].x,0.,-iV[2].z);vec3 o=eye+normalize(f+1e-4)*b.x*.36+vec3(0.,b.w*.12,0.);vec3 p=mod(a.xyz*B+vel*t-o,B)-B*.5+o;
 vec3 dv=(vel-cv)*.021;float L=length(dv);dv*=min(1.,1.1/L);vec4 v0=viewMatrix*vec4(p,1.),v1=viewMatrix*vec4(p-dv,1.);float D=-v0.z,D1=-v1.z;c=vec4(0.);vz=D;gl_Position=vec4(2.,2.,2.,1.);if(D<.35||D1<.35)return;float op=openS(p);if(op<.02)return;
 vec2 ax=v0.xy/D-v1.xy/D1;float l=length(ax);ax=l>1e-5?ax/l:vec2(0.,1.);float w=max(b.y,.62*D/pxk);vec4 v=mix(v1,v0,q.x*.5+.5);v.xy+=vec2(-ax.y,ax.x)*q.y*w;vz=-v.z;
 float al=b.z*rk*op*sqrt(.24/max(.24,min(L,1.5)))*min(1.,b.y/w*1.25)*smoothstep(.35,1.6,D)*smoothstep(b.x*.62,b.x*.42,length(p.xz-o.xz));c=vec4(rLit(p),al);gl_Position=projectionMatrix*v;}`,
          `varying vec2 q;varying vec4 c;varying float vz;void main(){if(ez(gl_FragCoord.xy*rs)<vz)discard;float x=q.x*.5+.5,y=1.-q.y*q.y;float s=y*smoothstep(0.,.35,x)*smoothstep(1.,.9,x)*c.a;if(s<.003)discard;gl_FragColor=vec4(c.rgb*s*ek,s*.30);}`,
          { ...this.R, rk: { value: 0 } },
        ),
      ),
      27,
    );
  }
  // ---------- всплески на асфальте и на крышах машин: место берётся из глубины кадра
  splashes() {
    const n = LITE ? 260 : 900,
      g = box4(),
      a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([rnd(), rnd(), rnd(), i < n * 0.45 ? 11 : 30], i * 4);
    inst(g, 'a', a);
    this.cn = n;
    this.gp = { value: new T.Vector4() }; // плоскость дороги у машины: высота и два уклона
    this.mc = this.FXL.put(
      new T.Mesh(
        g,
        this.mat(
          `attribute vec4 a;uniform vec4 gp;uniform vec3 g0,cv;varying vec2 q;varying vec3 c;varying float vz,ag,sd;
void main(){q=position.xy;vz=0.;c=vec3(0.);float S=a.w,T=t*(2.6+1.6*a.z)+a.z*37.,n=floor(T);ag=T-n;vec2 h=fract(a.xy+vec2(h1(n+a.x*91.),h1(n*1.7+a.y*57.)));vec3 f=normalize(vec3(-iV[2].x,0.,-iV[2].z)+1e-4);vec2 o=eye.xz+f.xz*S*.55;vec2 p=mod(h*S-o,S)-S*.5+o;sd=h1(n+a.z*13.);
 gl_Position=vec4(2.,2.,2.,1.);vec3 w=vec3(p.x,gp.x+dot(p-g0.xz,gp.yz),p.y);vec4 k=viewMatrix*vec4(w,1.);if(-k.z<1.2)return;vec2 u=k.xy*pj/-k.z*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return;vec3 W=wp(u,ez(u));if(distance(W.xz,p)>1.1||W.y>w.y+2.)return;vec3 W2=wp(u+vec2(0.,3.*rs.y),ez(u+vec2(0.,3.*rs.y)));if(abs(W2.y-W.y)>length(W2.xz-W.xz)*.9+.004)return;w=W;if(openS(w+vec3(0.,1.,0.))<.5)return;
 k=viewMatrix*vec4(w,1.);float D=-k.z,s=.026+.040*a.z*a.z,s0=s;s=max(s,1.9*D/pxk);k.xy+=vec2(q.x,q.y+.80)*s;vz=D-.05;c=rLit(w+vec3(0.,.1,0.))*(s0/s)*mix(.62,.20,smoothstep(6.,38.,length(cv)))*smoothstep(1.2,3.,D)*smoothstep(S*.5,S*.36,length(p-o));gl_Position=projectionMatrix*k;}`,
          `uniform sampler2D tWa;varying vec2 q;varying vec3 c;varying float vz,ag,sd;void main(){if(ez(gl_FragCoord.xy*rs)<vz)discard;vec2 p=clamp(q*.5+.5,.02,.98);float f=ag*7.99,i=floor(f),k=f-i,v=step(.5,sd)*2.;if(fract(sd*8.)>.5)p.x=1.-p.x;
 float a=texture2D(tWa,vec2(.5+(mod(i,4.)+p.x)*.125,(v+floor(i*.25)+1.-p.y)*.25)).r,s=min(1.,a*1.6)*(1.-ag*.5);if(s<.02)discard;gl_FragColor=vec4(c*s*.85*ek,s*.22);}`,
          { ...this.R, tWa: this.tW, gp: this.gp, g0: { value: new T.Vector3() } },
        ),
      ),
      18,
    );
  }
  // ---------- капель с края мостов, навесов и порталов: края находит процессор по карте высот
  drips() {
    const n = (this.dn = LITE ? 160 : 420),
      g = box4(),
      a = new Float32Array(n * 4);
    this.da = inst(g, 'a', a, 4, true);
    this.md = this.FXL.put(
      new T.Mesh(
        g,
        this.mat(
          `attribute vec4 a;uniform vec3 cv;uniform float rk;varying vec2 q;varying vec4 c;varying float vz;void main(){q=position.xy;c=vec4(0.);vz=0.;gl_Position=vec4(2.,2.,2.,1.);float sd=h1(a.x*3.1+a.z*7.7+a.w);float T=fract(t*(.75+.25*sd)+sd*7.)*1.15;vec3 p=vec3(a.x,a.y-4.9*T*T,a.z);vec3 dv=(vec3(0.,-9.8*T-.4,0.)-cv)*.018;float L=length(dv);dv*=min(1.,.8/max(L,.01));
 vec4 v0=viewMatrix*vec4(p,1.),v1=viewMatrix*vec4(p-dv,1.);float D=-v0.z;if(D<.8||-v1.z<.8)return;vec2 ax=v0.xy/D+v1.xy/v1.z;float l=length(ax);ax=l>1e-5?ax/l:vec2(0.,1.);float w=max(.010,.75*D/pxk);vec4 v=mix(v1,v0,q.x*.5+.5);v.xy+=vec2(-ax.y,ax.x)*q.y*w+ax*q.x*w;vz=-v.z;c=vec4(rLit(p),min(1.,.010/w*1.6)*smoothstep(70.,40.,D)*(.6+.4*rk));gl_Position=projectionMatrix*v;}`,
          `varying vec2 q;varying vec4 c;varying float vz;void main(){if(ez(gl_FragCoord.xy*rs)<vz)discard;float s=(1.-q.y*q.y)*smoothstep(-1.,.2,q.x)*smoothstep(1.,.8,q.x)*c.a;gl_FragColor=vec4(c.rgb*s*1.5*ek,s*.35);}`,
          { ...this.R, rk: { value: 1 } },
        ),
      ),
      22,
    );
    this.dt_ = 0;
  }
  edges() {
    const c = this.cam.position,
      e = this.cam.matrixWorld.elements,
      st = (this.area[2] * 2) / this.hn,
      fx = c.x - e[8] * 22,
      fz = c.z - e[10] * 22,
      A = this.da.array,
      gy = this.gnd,
      g0 = gy(c.x, c.z);
    let n = 0;
    for (let i = -20; i <= 20 && n < this.dn; i++)
      for (let j = -20; j <= 20 && n < this.dn; j++) {
        const x = fx + i * st,
          z = fz + j * st,
          h = this.hi(x, z);
        if (h < g0 - 3 || h > g0 + 18) continue; // открытая дорога и высокие дома: высоту земли там и не спрашиваем
        const g = gy(x, z);
        if (h < g + 2.4 || h > g + 13) continue;
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (this.hi(x + a * st, z + b * st) > h - 2) continue;
          for (let k = 0; k < 3 && n < this.dn; k++) {
            const u = rnd() - 0.5;
            A.set([x + (a * 0.5 + b * u) * st, h - 0.15, z + (b * 0.5 + a * u) * st, rnd() * 50], n++ * 4);
          }
        }
      }
    this.md.geometry.instanceCount = n;
    this.md.visible = n > 0;
    if (n) {
      this.da.clearUpdateRanges();
      this.da.addUpdateRange(0, n * 4);
      this.da.needsUpdate = true;
    }
  }
  // ---------- водяная пыль и брызги из-под колёс. Виды: 0 облачко, 1 лист воды, рвётся на капли
  spray() {
    const g = box4(),
      a = new Float32Array(NSP * 16),
      b = (this.pb = new T.InstancedInterleavedBuffer(a, 16));
    b.setUsage(T.DynamicDrawUsage);
    ['a', 'b', 'c', 'd'].forEach((k, i) => g.setAttribute(k, new T.InterleavedBufferAttribute(b, 4, i * 4)));
    this.pi = 0;
    this.pq = 0;
    this.pT = -9;
    this.mp = this.FXL.put(
      new T.Mesh(
        g,
        this.mat(
          `attribute vec4 a,b,c,d;uniform vec3 wv;varying vec2 q;varying vec4 cl;varying float vz,ag,sd;flat varying int ty;
void main(){q=position.xy;cl=vec4(0.);vz=0.;float T=t-a.w,u=T/max(b.w,.001);ag=u;ty=int(c.w);sd=fract(c.w);gl_Position=vec4(2.,2.,2.,1.);if(u<0.||u>=1.||b.w<=0.)return;
 float k=ty==0?2.6:.7,e=(1.-exp(-k*T))/k;vec3 p=a.xyz+b.xyz*e,v=b.xyz*exp(-k*T);if(ty==0){p.xz+=wv.xz*T*.5;p.y+=T*.25;}else{p.y-=4.9*T*T;v.y-=9.8*T;p.y=max(p.y,d.x);}
 float s=mix(c.x,c.y,ty==0?sqrt(u):u);vec4 o=viewMatrix*vec4(p,1.);float D=-o.z;if(D<.6)return;
 if(ty==0){float r=sd*6.283,cs=cos(r),sn=sin(r);o.xy+=mat2(cs,-sn,sn,cs)*q*s;}
 else{vec3 w=(viewMatrix*vec4(v,0.)).xyz;vec2 ax=w.xy-o.xy*w.z/o.z;float l=length(ax);ax=l>.2?ax/l:vec2(0.,1.);o.xy+=(ax*(q.x*1.05+.55)+vec2(-ax.y,ax.x)*q.y*.95)*s;}
 vz=D;cl.rgb=rLit(p)+d.yzw*(1.-u);cl.a=c.z*smoothstep(ty==0?2.2:.9,ty==0?8.:2.6,D)*(ty==0?min(1.,u*7.)*(1.-u)*(1.-u):(1.-u));if(cl.a<.004)return;gl_Position=projectionMatrix*o;}`,
          `uniform sampler2D tWa;varying vec2 q;varying vec4 cl;varying float vz,ag,sd;flat varying int ty;void main(){float Z=ez(gl_FragCoord.xy*rs),sf=clamp((Z-vz)/(ty==0?.7:.12),0.,1.);if(sf<=0.)discard;float r=dot(q,q),s,A;
 if(ty==0){if(r>1.)discard;float n=textureLod(nse,q*.21+vec2(sd*7.,sd*3.+ag*.12),0.).r*.65+textureLod(nse,q*.55+vec2(sd*3.,-ag*.3),0.).g*.45;s=smoothstep(.10,.75,(1.-r)*(.45+n)-.18)*cl.a*sf;A=s*.62;}
 else{float i=floor(sd*3.99);vec2 u=clamp(q*.5+.5,.01,.99);vec2 w=texture2D(tWa,vec2((mod(i,2.)+u.y)*.25,(floor(i*.5)+1.-u.x)*.5)).rg;s=mix(w.r,w.g,smoothstep(.0,.55,ag))*smoothstep(1.,.35,r)*cl.a*sf;A=s*.45;}
 if(s<.004)discard;gl_FragColor=vec4(cl.rgb*s*ek,A);}`,
          { ...this.R, tWa: this.tW },
        ),
      ),
      21,
    );
  }
  // ty, место, скорость, жизнь, размер от и до, сила, высота земли, подсветка
  drop(ty, x, y, z, vx, vy, vz, l, s0, s1, al, g, c) {
    const o = this.pi * 16,
      A = this.pb.array,
      t = U.time.value;
    A[o] = x;
    A[o + 1] = y;
    A[o + 2] = z;
    A[o + 3] = t;
    A[o + 4] = vx;
    A[o + 5] = vy;
    A[o + 6] = vz;
    A[o + 7] = l;
    A[o + 8] = s0;
    A[o + 9] = s1;
    A[o + 10] = al;
    A[o + 11] = ty + rnd() * 0.98;
    A[o + 12] = g;
    A[o + 13] = c ? c[0] : 0;
    A[o + 14] = c ? c[1] : 0;
    A[o + 15] = c ? c[2] : 0;
    this.pi = (this.pi + 1) % NSP;
    this.pq++;
    this.pT = Math.max(this.pT, t + l);
  }
  // всплеск: удар о воду, взрыв в луже, съезд в озеро. k сила 0..2
  splash(x, y, z, k = 1, vx = 0, vz = 0) {
    const n = Math.round(10 + 16 * k);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rnd() * 0.4,
        v = (2 + rnd() * 4) * (0.6 + 0.5 * k);
      this.drop(1, x + Math.cos(a) * 0.5 * k, y + 0.05, z + Math.sin(a) * 0.5 * k, vx * 0.3 + Math.cos(a) * v, 2.5 + rnd() * 4.5 * k, vz * 0.3 + Math.sin(a) * v, 0.6 + rnd() * 0.5, 0.35, 0.9 + 0.5 * k, 0.75, y);
      if (i % 2) this.drop(0, x, y + 0.4, z, vx * 0.2 + Math.cos(a) * v * 0.5, 1 + rnd() * 2 * k, vz * 0.2 + Math.sin(a) * v * 0.5, 0.9 + rnd() * 0.7, 0.6, 1.8 + k, 0.3, y);
    }
    this.play('splash', Math.min(1, 0.45 + 0.4 * k), x, z);
  }
  play(k, v, x, z, o) {
    const s = this.snd;
    if (!s?.play) return;
    s.play(k, v, { ...(x != null && s.near ? s.near({ x, z }) : 0), ...o });
  }
  wheels(dt) {
    const cam = this.cam.position,
      K = this.wx,
      t = U.time.value,
      nt = U.night.value;
    for (const c of [this.P, ...this.riv]) {
      if (c.wr || c.hid || c.out || c.fan > 0 || (c.alt || 0) > 0.12 || (c.air || 0) > 0.08) continue;
      const v = Math.hypot(c.vx || 0, c.vz || 0),
        D = Math.hypot(c.x - cam.x, c.z - cam.z);
      if (v < 5 || D > 95) continue;
      const me = c === this.P,
        y = this.yOf(c);
      if (!this.open(c.x, y, c.z)) continue;
      const V = this.vOf(c),
        s = Math.sin(c.yaw),
        k = Math.cos(c.yaw),
        bk = c.brk > 0.3 ? 1 : 0.35,
        red = nt > 0.3 ? [0.5 * bk * nt, 0.03 * nt, 0.02 * nt] : null,
        q = Math.min(1, v / 50),
        far = D > 45 ? 0.5 : 1;
      // хвост водяной пыли за машиной: у своей ниже и реже, чтобы не закрывать дорогу
      c.wmT = (c.wmT || 0) + dt * (me ? 13 : 17) * q * (0.6 + 0.4 * K) * far * this.lv.k;
      while (c.wmT > 1) {
        c.wmT--;
        const h = V.g.hubs[2 + ((rnd() * 2) | 0)],
          x = c.x + s * (h[1] - 0.45) + k * h[0],
          z = c.z + k * (h[1] - 0.45) - s * h[0];
        this.drop(0, x, y + 0.18, z, c.vx * 0.62 + (rnd() - 0.5) * 2, 0.7 + rnd() * 1.4, c.vz * 0.62 + (rnd() - 0.5) * 2, 0.55 + rnd() * 0.5 + 0.2 * q, 0.22, (me ? 0.75 : 1.35) * (0.7 + 0.6 * q), (me ? 0.13 : 0.24) * (0.5 + 0.5 * K) * (0.4 + 0.6 * q), y, red);
      }
      // струи с протектора
      c.wsT = (c.wsT || 0) + dt * (me ? 34 : 22) * q * far * this.lv.k;
      while (c.wsT > 1) {
        c.wsT--;
        const i = 2 + ((rnd() * 2) | 0),
          h = V.g.hubs[i],
          x = c.x + s * (h[1] - 0.3) + k * h[0],
          z = c.z + k * (h[1] - 0.3) - s * h[0],
          b = v * (0.1 + 0.16 * rnd());
        this.drop(1, x, y + 0.1, z, c.vx - s * b * 2 + (rnd() - 0.5) * 2, 1.2 + rnd() * 2.6 * q + 0.6, c.vz - k * b * 2 + (rnd() - 0.5) * 2, 0.24 + rnd() * 0.22, 0.16, 0.6 + 0.6 * q, (me ? 0.2 : 0.3) + 0.12 * rnd(), y);
      }
      // лужа: вода встаёт стеной в обе стороны
      if (D > 60) continue;
      const S = c.s,
        G = this.city;
      let hit = 0;
      for (let i = 0; i < 4; i++) {
        const h = V.g.hubs[i],
          side = Math.sign(h[0]) || 1,
          x = c.x + s * h[1] + k * h[0],
          z = c.z + k * h[1] - s * h[0],
          f = c.f,
          d = f && f.tx != null ? (x - f.x) * f.tz - (z - f.z) * f.tx : c.d,
          al = f && f.tx != null ? (x - f.x) * f.tx + (z - f.z) * f.tz : 0,
          p = this.pud(x, z, (f?.s ?? S) + al, d);
        if (p < 0.35) continue;
        hit = Math.max(hit, p);
        const key = 'pw' + i;
        c[key] = (c[key] || 0) + v * dt * p;
        const gap = me ? 0.75 : 1.1;
        let m = 0;
        while (c[key] > gap && m++ < 3) {
          c[key] -= gap;
          const o = 1.5 + v * (0.05 + 0.05 * rnd());
          this.drop(1, x + k * side * 0.18, y + 0.06, z - s * side * 0.18, c.vx * 0.55 + k * side * o, 1.4 + v * 0.045 * (0.6 + rnd() * 0.8), c.vz * 0.55 - s * side * o, 0.45 + rnd() * 0.35, 0.22, 0.75 + 0.012 * v, 0.85, y);
          if (rnd() < 0.35) this.drop(0, x, y + 0.2, z, c.vx * 0.5 + k * side * o * 0.6, 1 + rnd(), c.vz * 0.5 - s * side * o * 0.6, 0.7 + rnd() * 0.4, 0.3, 1.3, 0.2, y);
        }
      }
      if (hit > 0.5 && v > 9 && !(t - (c.puT ?? -9) < 0.28)) {
        this.play('splash', cl(0.18 + v * 0.011, 0, 0.8) * (me ? 1 : 0.7), me ? null : c.x, c.z, { r: 1.25 - 0.25 * q });
        if (me && v > 24 && rnd() < 0.5) this.wetLens(1 + ((rnd() * 2) | 0));
      }
      if (hit > 0.5) c.puT = t;
      // едем в чужой водяной пыли: капли летят на объектив
      if (!me && this.lv.lens && D < 13 && v > 18) {
        const dx = cam.x - c.x,
          dz = cam.z - c.z,
          bh = -(dx * s + dz * k),
          sd = Math.abs(dx * k - dz * s);
        if (bh > 1 && sd < 3 && rnd() < dt * 7 * q) this.wetLens(1);
      }
    }
  }
  // ---------- свет фар и фонарей в мокром воздухе: мягкие шары вдоль луча
  beads() {
    const n = (this.bn = 40),
      g = box4();
    this.bA = inst(g, 'a', new Float32Array(n * 4), 4, true);
    this.bC = inst(g, 'c', new Float32Array(n * 4), 4, true);
    this.mb = this.FXL.put(
      new T.Mesh(
        g,
        this.FXL.mat(
          `attribute vec4 a,c;varying vec2 q;varying float vz,R;varying vec4 k;void main(){q=position.xy;vec4 v=viewMatrix*vec4(a.xyz,1.);float D=-v.z;vz=D;R=a.w;k=c;k.a*=smoothstep(1.2,5.,D);v.xy+=q*a.w;gl_Position=projectionMatrix*v;if(D<.5)gl_Position=vec4(2.,2.,2.,1.);}`,
          `varying vec2 q;varying float vz,R;varying vec4 k;void main(){float r=dot(q,q);if(r>1.)discard;float z=ez(gl_FragCoord.xy*rs),h=R*sqrt(1.-r);float d=clamp((min(z,vz+h)-(vz-h))/(2.*R),0.,1.);float n=textureLod(nse,gl_FragCoord.xy*rs*vec2(1.6,.35)+vec2(t*.05,t*.9),0.).r;float s=d*(1.-r)*(1.-r)*k.a*(.65+.7*n);gl_FragColor=vec4(k.rgb*s*ek,0.);}`,
        ),
      ),
      15,
    );
  }
  lights() {
    const { hP, hD, rA, lm } = this.R,
      nt = U.night.value,
      K = FALL[this.wx],
      cam = this.cam.position,
      W = this.cam.matrixWorld.elements,
      A = this.bA.array,
      C = this.bC.array,
      day = nt < 0.1 ? 0.35 : 1;
    let n = 0;
    const put = (x, y, z, R, r, g, b, a) => {
      if (n >= this.bn || a < 0.004) return;
      A.set([x, y, z, R], n * 4);
      C.set([r, g, b, a], n * 4);
      n++;
    };
    // своя машина и три ближних
    const L = this.L4 || (this.L4 = [0, 1, 2, 3].map(() => [0, null])),
      far = c => (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2;
    for (const e of L) {
      e[0] = 1e9;
      e[1] = null;
    }
    const own = this.P;
    if (!own.wr && !own.hid) {
      L[0][0] = far(own);
      L[0][1] = own;
    }
    for (const c of this.riv) {
      if (c.wr || c.hid || c.out) continue;
      let d = far(c),
        e = c;
      for (let i = 1; i < 4; i++)
        if (d < L[i][0]) {
          const a = L[i][0],
            b = L[i][1];
          L[i][0] = d;
          L[i][1] = e;
          d = a;
          e = b;
        }
    }
    for (let i = 0; i < 4; i++) {
      const c = L[i][1],
        V = c && this.vOf(c);
      if (!V || !V.root.visible) {
        hP.value[i].w = 0;
        continue;
      }
      const e = V.root.matrixWorld.elements,
        l = V.g.L[0] - 0.2,
        x = e[12] + e[8] * l + e[4] * 0.62,
        y = e[13] + e[9] * l + e[5] * 0.62,
        z = e[14] + e[10] * l + e[6] * 0.62;
      hP.value[i].set(x, y, z, (nt > 0.1 ? 1.5 : 0.35) * (1 + nt));
      hD.value[i].set(e[8], e[9] - 0.03, e[10], 0);
      if (L[i][0] > 70 * 70) continue; // издалека луч уже не разглядеть
      const fc = -(e[8] * W[8] + e[10] * W[10]), // 1: фары смотрят туда же, куда камера
        p = 0.085 * K * day * (fc < 0 ? 1.7 : 1);
      for (let k = c === this.P && fc > 0 ? 5 : 0; k < 5; k++) {
        const u = [1, 2.6, 5, 8.6, 13.5][k];
        put(x + e[8] * u, y + (e[9] - 0.02) * u, z + e[10] * u, 0.55 + u * 0.19, 0.85, 0.93, 1.05, p / (1 + u * 0.13));
      }
    }
    // фонари вдоль улицы
    lm.value = this.city ? nt * 1.0 : 0;
    if (this.city && nt > 0.3) {
      const P = U.rdP.value,
        R = U.rdT.value,
        f = R.x * -W[8] + R.y * -W[10] > 0 ? 1 : -1;
      for (let i = 0; i < 4; i++) {
        const k = Math.round(P.w / 40) + f * i,
          u = k * 40 - P.w,
          sg = ((k % 2) + 2) % 2 < 0.5 ? 1 : -1,
          x = P.x + R.x * u + R.y * sg * 7,
          z = P.z + R.y * u - R.x * sg * 7,
          y = this.gnd(x, z);
        if (!this.open(x, y + 9, z) && this.hi(x, z) > y + 9.5) continue;
        for (let q = 0; q < 3; q++) put(x, y + 7.4 - q * 1.9, z, 1.1 + q * 0.95, 1, 0.7, 0.4, 0.11 * K * nt * (1 - q * 0.25));
      }
    }
    this.mb.geometry.instanceCount = n;
    this.mb.visible = n > 0;
    for (const b of [this.bA, this.bC]) {
      b.clearUpdateRanges();
      b.addUpdateRange(0, n * 4);
      b.needsUpdate = true;
    }
    rA.value.copy(this.amb);
  }

  // ---------- капли на объективе: рисуются поверх готового кадра, каждая показывает перевёрнутую картинку, как настоящая линза
  lens() {
    this.dr = [];
    const n = NDR + NMI,
      g = box4();
    this.lA = inst(g, 'a', new Float32Array(n * 4), 4, true);
    this.lB = inst(g, 'b', new Float32Array(n * 4), 4, true);
    this.small = new T.WebGLRenderTarget(320, 180, { depthBuffer: false });
    this.mS = new T.ShaderMaterial({
      vertexShader: VS,
      fragmentShader:
        'uniform sampler2D t;uniform vec2 px;varying vec2 v;void main(){vec3 s=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=textureLod(t,v+vec2(i,j)*px,0.).rgb;gl_FragColor=vec4(s/9.,1.);}',
      uniforms: { t: { value: null }, px: { value: new T.Vector2(1 / 960, 1 / 540) } },
      depthTest: false,
      depthWrite: false,
    });
    this.lS = new T.Scene();
    this.lm = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        uniforms: { t: { value: this.small.texture }, as: { value: 1.78 }, fd: { value: 1 } },
        vertexShader:
          'attribute vec4 a,b;uniform float as;varying vec2 q,c;varying vec4 k;void main(){q=position.xy;c=a.xy;k=b;vec2 p=q*a.zw;float s=sin(b.z),o=cos(b.z);p=mat2(o,s,-s,o)*p;gl_Position=vec4(a.xy*2.-1.+p*vec2(1./as,1.)*2.,0.,1.);}',
        // k: сила, зерно, поворот, вид (0 капля, 1 след)
        fragmentShader: `uniform sampler2D t;uniform float fd;varying vec2 q,c;varying vec4 k;void main(){float a=atan(q.y,q.x),r=length(q)*(1.+.10*sin(a*2.+k.y*6.)+.07*sin(a*3.+k.y*17.));if(r>1.)discard;float z=sqrt(1.-r*r);vec2 n=q/max(length(q),1e-3)*r;
 vec3 o=textureLod(t,clamp(c-n*vec2(.20,.26)*(.5+.6*r*r)+vec2(0.,.05),.004,.996),0.).rgb;float e=smoothstep(1.,.80,r);o*=mix(.42,1.08,smoothstep(1.,.45,r+n.y*.28));o+=vec3(.85,.92,1.)*pow(max(0.,1.-length(q-vec2(-.30,.42))*2.6),2.)*.55*(.25+max(o.r,max(o.g,o.b)));o+=vec3(.10,.12,.14)*smoothstep(.55,.98,r)*smoothstep(-.2,-.9,q.y);
 float A=e*k.x*fd;gl_FragColor=vec4(o*A,A);}`,
      }),
    );
    this.lm.frustumCulled = false;
    this.lS.add(this.lm);
    this.lT = 0;
  }
  // n капель на объектив, мимо середины кадра
  wetLens(n, big = 1) {
    if (!this.lv.lens || !this.on) return;
    for (let i = 0; i < n && this.dr.length < NDR; i++) {
      let x, y;
      for (let k = 0; k < 6; k++) {
        x = rnd();
        y = 0.08 + rnd() * 0.92;
        if (Math.hypot((x - 0.5) * 1.5, (y - 0.46) * 1.7) > 0.42 + rnd() * 0.3) break;
      }
      this.dr.push({ x, y, r: (0.0035 + 0.0085 * rnd() ** 2.2) * (big ? 1 : 0.6), sd: rnd() * 6.28, a: 0, vx: 0, vy: 0, w: rnd() * 0.6, st: 1, tr: 0 });
    }
  }
  drops(dt) {
    const L = this.dr,
      M = this.mi || (this.mi = []),
      as = this.cam.aspect,
      v = this.cam.position.distanceTo(this.cp0 || this.cam.position) / Math.max(dt, 1e-3),
      sp = cl(v, 0, 80),
      out = this.lOpen ? 1 : 0;
    // дождь бьёт в стекло: чем быстрее едем, тем чаще, но и сдувает быстрее
    this.lT += dt * out * this.now * (2.2 + sp * 0.07);
    while (this.lT > 1) {
      this.lT--;
      if (L.length < 12 + 16 * this.now) this.wetLens(1);
      if (M.length < NMI) M.push({ x: rnd(), y: rnd(), r: 0.0011 + 0.0016 * rnd(), l: 1.2 + rnd() * 3, a: 1, sd: rnd() * 6 });
    }
    const wind = ss(16, 60, sp);
    for (const d of L) {
      d.a = Math.min(1, d.a + dt * 14);
      // ползёт рывками: тяжёлая капля срывается раньше; на скорости ветер гонит от середины к краям
      const dx = (d.x - 0.5) * as,
        dy = d.y - 0.42,
        l = Math.hypot(dx, dy) + 0.05,
        hv = d.r / 0.009;
      d.w -= dt * (0.5 + hv);
      if (d.w < 0) {
        d.w = 0.15 + rnd() * 0.9;
        d.go = rnd() < 0.35 + 0.4 * hv + wind ? 1 : 0;
      }
      const g = d.go ? 0.05 + 0.10 * hv : 0.004;
      d.vx += ((dx / l) * wind * (0.25 + 0.75 * hv) * 0.95 - d.vx) * Math.min(1, dt * 5);
      d.vy += (-g * (1 - wind * 0.7) + (dy / l) * wind * (0.2 + 0.7 * hv) * 0.95 - d.vy) * Math.min(1, dt * 5);
      const ox = d.x,
        oy = d.y;
      d.x += (d.vx * dt) / as;
      d.y += d.vy * dt;
      d.tr += Math.hypot((d.x - ox) * as, d.y - oy);
      // за собой оставляет бусинки и худеет
      if (d.tr > d.r * 2.6) {
        d.tr = 0;
        if (M.length < NMI) M.push({ x: ox + (rnd() - 0.5) * d.r * 0.5, y: oy, r: d.r * (0.16 + 0.2 * rnd()), l: 0.6 + rnd() * 1.6, a: 1, sd: rnd() * 6 });
        d.r *= 0.985;
      }
      if (!out) d.r *= 1 - dt * 0.35; // под крышей стекло сохнет
    }
    for (let i = 0; i < L.length; i++)
      for (let j = i + 1; j < L.length; j++) {
        const a = L[i],
          b = L[j];
        if (Math.hypot((a.x - b.x) * as, a.y - b.y) < (a.r + b.r) * 0.85) {
          const k = a.r >= b.r ? a : b,
            m = k === a ? b : a;
          k.r = Math.min(0.0155, Math.cbrt(k.r ** 3 + m.r ** 3));
          k.go = 1;
          k.w = 0.6;
          m.r = 0;
        }
      }
    this.dr = L.filter(d => d.r > 0.0022 && d.x > -0.03 && d.x < 1.03 && d.y > -0.04 && d.y < 1.05);
    for (const m of M) {
      m.l -= dt * (1 + wind * 1.6) * (out ? 1 : 1.8);
      m.y -= dt * 0.002;
    }
    this.mi = M.filter(m => m.l > 0);
    // собираем список на показ
    const A = this.lA.array,
      B = this.lB.array;
    let n = 0;
    for (const m of this.mi) {
      if (n >= NMI) break;
      const o = n++ * 4;
      A[o] = m.x;
      A[o + 1] = m.y;
      A[o + 2] = A[o + 3] = m.r;
      B[o] = Math.min(1, m.l * 2) * 0.85;
      B[o + 1] = m.sd;
      B[o + 2] = 0;
      B[o + 3] = 0;
    }
    for (const d of this.dr) {
      const o = n++ * 4,
        s = Math.hypot(d.vx, d.vy),
        k = Math.min(1.1, s * 3.2);
      A[o] = d.x;
      A[o + 1] = d.y;
      A[o + 2] = d.r * (1 - k * 0.16);
      A[o + 3] = d.r * (1.06 + k);
      B[o] = d.a * 0.96;
      B[o + 1] = d.sd;
      B[o + 2] = s > 0.012 ? Math.atan2(-d.vx, d.vy) + (d.vy < 0 ? Math.PI : 0) : 0;
      B[o + 3] = 0;
    }
    this.lm.geometry.instanceCount = n;
    this.lN = n;
    for (const b of [this.lA, this.lB]) {
      b.clearUpdateRanges();
      b.addUpdateRange(0, n * 4);
      b.needsUpdate = true;
    }
  }
  // после сборки кадра
  over() {
    if (!this.on || !this.lN || !this.lv.lens || this.calm) return;
    const r = this.r,
      ac = r.autoClear;
    this.mS.uniforms.t.value = this.post.ldr.texture;
    this.post.pass(this.mS, this.small);
    this.lm.material.uniforms.as.value = this.cam.aspect;
    r.autoClear = false;
    r.setRenderTarget(null);
    r.render(this.lS, this.post.cam);
    r.autoClear = ac;
  }

  // ---------- гроза: вспышка освещает тучи, улицу и капли, гром догоняет позже
  storm(dt) {
    const z = U.rn.value;
    if (this.wx == 2 && this.now > 0) {
      this.fT -= dt;
      if (this.fT < 0) this.bolt();
    }
    if (this.fl > 0) {
      const u = (this.fA += dt);
      this.fl -= dt;
      // две-три вспышки подряд, вторая слабее
      const f = Math.exp(-u * 16) + 0.75 * (u > 0.11 ? Math.exp(-(u - 0.11) * 9) : 0) + 0.3 * (u > 0.3 ? Math.exp(-(u - 0.3) * 7) : 0);
      z.z = f * this.fK;
      if (this.fl <= 0) z.z = 0;
    }
    if (this.th > 0 && (this.th -= dt) <= 0) this.play('thunder', this.tv, null, null, { p: this.tp, r: 0.85 + rnd() * 0.3 });
  }
  bolt(near) {
    const W = this.cam.matrixWorld.elements,
      a = Math.atan2(-W[8], -W[10]) + (rnd() - 0.5) * (near ? 0.8 : 2.4),
      D = 700 + rnd() * 1300,
      c = this.cam.position,
      x = c.x + Math.sin(a) * D,
      z = c.z + Math.cos(a) * D;
    this.bz = [x + (rnd() - 0.5) * 260, 620, z + (rnd() - 0.5) * 260, x, -20, z, rnd() * 900];
    U.bolt.value.set(Math.sin(a), 0.16, Math.cos(a), 1);
    this.fl = 0.9;
    this.fA = 0;
    this.fK = 1.25 - D / 2600;
    this.th = Math.min(4.2, D / 340);
    this.tv = cl(1.15 - D / 2400, 0.3, 1);
    this.tp = cl(Math.sin(a - Math.atan2(-W[8], -W[10])), -0.8, 0.8);
    this.fT = 9 + rnd() * 15;
  }

  // раз в шаг игры
  update(dt, go) {
    this.live = go;
    if (go) this.dive();
    if (!this.on) return;
    this.storm(dt);
    if (go) this.wheels(dt);
  }
  // машина, обломок или деталь упали в воду: столб брызг, и только один раз
  dive() {
    const see = (e, x, y, z, vx, vz, k) => {
      const w = this.hk.wat(x, z);
      if (w == null || y > w + 0.5) return void (e.inW = 0);
      if (e.inW) return;
      e.inW = 1;
      if (Math.hypot(x - this.cam.position.x, z - this.cam.position.z) < 160) this.splash(x, w, z, k, vx, vz);
    };
    for (const c of [this.P, ...this.riv]) {
      if (c.hid || c.out) continue;
      const p = c.wr?.p;
      p ? see(c, p[0], p[1] - 0.5, p[2], c.wr.v[0], c.wr.v[2], 1.8) : see(c, c.x, this.yOf(c), c.z, c.vx || 0, c.vz || 0, 1.8);
    }
    for (const l of this.hk.loose()) see(l, l.o.position.x, l.o.position.y, l.o.position.z, l.vx || 0, l.vz || 0, 0.5);
  }
  // взрыв на мокрой дороге поднимает кольцо воды
  blast(x, y, z, R, k) {
    if (this.on && this.open(x, y, z)) this.splash(x, y, z, Math.min(1.5, 0.35 + k * 0.7));
  }
  // перед самым кадром
  draw() {
    const F = this.FXL,
      t = U.time.value,
      dt = cl(t - this.last, 0, 0.05),
      moved = t !== this.last,
      c = this.cam.position;
    this.last = t;
    this.mp.visible = this.pT > t;
    if (this.pq) this.sendSpray();
    if (!this.on) return;
    this.heights();
    const cv = this._c || (this._c = new T.Vector3());
    if (moved && dt > 0) {
      cv.copy(c).sub(this.cp).divideScalar(dt);
      if (cv.lengthSq() > 200 * 200) cv.set(0, 0, 0); // камера перескочила
      this.cv.lerp(cv, Math.min(1, dt * 14));
      const op = this.open(c.x, c.y - 1.3, c.z);
      this.lOpen = op;
      this.now += ((op ? FALL[this.wx] : 0.12) - this.now) * Math.min(1, dt * 3.5);
      U.rn.value.x = this.now;
      // под крышей машины подсыхают медленно
      U.cw.value += ((op ? 1 : 0.45) - U.cw.value) * Math.min(1, dt * (op ? 3 : 0.25));
      U.rn.value.w = U.cw.value;
      this.R.wv.value.set(2.2 * Math.sin(t * 0.11 + 1) + 0.9 * Math.sin(t * 0.7), 0, 2.4 * Math.cos(t * 0.09) + 0.8 * Math.sin(t * 0.53 + 2)).multiplyScalar(0.5 + 0.5 * this.wx);
      this.cp0 = this.cp.clone();
      this.cp.copy(c);
    }
    this.lights();
    const k = this.lv.k,
      w = FALL[this.wx];
    this.ms.geometry.instanceCount = Math.round(this.sn * k * (0.45 + 0.55 * w));
    this.ms.material.uniforms.rk.value = 0.55 + 0.45 * w;
    this.ms.visible = true;
    // всплески: высота и уклон дороги рядом с машиной
    const P = this.foc() || this.P,
      g = this.gnd,
      h = g(P.x, P.z);
    this.gp.value.set(h, (g(P.x + 4, P.z) - g(P.x - 4, P.z)) / 8, (g(P.x, P.z + 4) - g(P.x, P.z - 4)) / 8, 0);
    this.mc.material.uniforms.g0.value.set(P.x, h, P.z);
    this.mc.geometry.instanceCount = Math.round(this.cn * k * (0.35 + 0.65 * w));
    this.mc.visible = this.lv.k > 0.4;
    if ((this.dt_ -= dt) <= 0) {
      this.dt_ = 0.2;
      if (this.H) this.edges();
    }
    if (this.fl > 0.55 && this.bz && moved) {
      const z = this.bz;
      F.zig(z[0], z[1], z[2], z[3], z[4], z[5], [1.5, 1.7, 2.4], 5.5, Math.min(1, U.rn.value.z * 1.6), 0.1, 1, z[6]);
    }
    if (moved) {
      this.stepWater(dt);
      if (this.lv.lens) this.drops(Math.max(dt, 0.001));
    }
  }
  // новые брызги уходят в видеопамять одним или двумя кусками
  sendSpray() {
    const n = Math.min(this.pq, NSP),
      b = this.pb,
      i0 = (this.pi - n + NSP) % NSP;
    b.clearUpdateRanges();
    if (i0 + n <= NSP) b.addUpdateRange(i0 * 16, n * 16);
    else {
      b.addUpdateRange(i0 * 16, (NSP - i0) * 16);
      b.addUpdateRange(0, (i0 + n - NSP) * 16);
    }
    b.needsUpdate = true;
    this.pq = 0;
    this.mp.geometry.instanceCount = NSP;
    if (!this.on) {
      this.R.rA.value.copy(U.smk.value).multiplyScalar(0.8); // в сухую погоду брызги бывают только у воды
      for (const h of this.R.hP.value) h.w = 0;
      this.R.lm.value = 0;
    }
  }
  reset() {
    this.pb.array.fill(0);
    this.pb.clearUpdateRanges();
    this.pb.needsUpdate = true;
    this.pT = -9;
    this.dr.length = 0;
    this.mi = [];
    this.lN = 0;
    this.wq?.clear();
    this.fl = 0;
    this.th = 0;
    U.rn.value.z = 0;
    this.sk = null;
  }
  // загрузка: программы собираются и картинки рисуются заранее, первая капля не даёт рывка
  brew(B) {
    const p = this.post,
      L = [...B.pass(p.quad, p.cam, [this.mR], this.rip), ...B.pass(p.quad, p.cam, [this.mS], this.small), ...B.add(this.lS, p.cam, null, null)];
    if (this.mW) L.push(...B.pass(p.quad, p.cam, [this.mW], this.wv[1]));
    return L;
  }
  warm() {
    const r = this.r,
      ac = r.autoClear,
      was = r.getRenderTarget();
    this.post.pass(this.mR, this.rip);
    if (this.mW) {
      this.mW.uniforms.t.value = this.wv[0].texture;
      this.post.pass(this.mW, this.wv[1]);
      this.post.pass(this.mW, this.wv[0]);
    }
    this.mS.uniforms.t.value = this.post.ldr.texture;
    this.post.pass(this.mS, this.small);
    r.autoClear = false;
    r.setRenderTarget(this.small);
    this.lm.geometry.instanceCount = 1;
    r.render(this.lS, this.post.cam);
    r.autoClear = ac;
    r.setRenderTarget(was);
    this.heights();
  }
}
