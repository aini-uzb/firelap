// Слой эффектов. Рисуется отдельным проходом сразу после мира, поверх готовой картинки, и видит её глубину. Поэтому:
// - дым и огонь мягко уходят в дорогу и машины, без резкого среза;
// - вспышки и снаряды по-настоящему освещают асфальт, кузова и дома вокруг;
// - ударная волна, жар и линзы преломляют картинку за собой.
// Здесь только кирпичики (спрайты, искры, молнии и ленты, свет, преломление). Как из них сложены взрывы и способности, смотри fxs.js и bfx.js
import * as T from 'three';

// общее начало всех шейдеров слоя: глубина кадра, место точки в мире, шум
export const GL = `uniform sampler2D dep,scn,nse;uniform vec2 rs,nf,pj;uniform mat4 iV;uniform vec3 eye,amb,sunC;uniform float t,pxk,ek,kn,lk;
float ez(vec2 p){float d=textureLod(dep,p,0.).x;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
vec3 wp(vec2 p,float z){vec2 n=p*2.-1.;return (iV*vec4(n*z/pj,-z,1.)).xyz;}
float h1(float n){return fract(sin(n*91.345)*47453.545);}
vec3 hot(vec3 c,float e){float m=max(c.r,max(c.g,c.b))+1e-3;return c*e+vec3(m)*smoothstep(.75,2.6,e)*e*.55;}
`;
const NS = 1500, // спрайты
  NK = 1600, // искры
  NR = 1700, // точки лент и молний
  NL = 48, // пятна света и кольца
  ND = 26; // преломления
const PM = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
  blendSrcAlpha: T.OneFactor,
  blendDstAlpha: T.OneMinusSrcAlphaFactor,
};
const quad = () => {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = 0;
  return g;
};
// данные одного вида лежат в одном буфере, в видеокарту уходит только занятая часть
const pack = (g, n, names, inst = true) => {
  const a = new Float32Array(n * names.length * 4),
    b = inst ? new T.InstancedInterleavedBuffer(a, names.length * 4) : new T.InterleavedBuffer(a, names.length * 4);
  b.setUsage(T.DynamicDrawUsage);
  names.forEach((k, i) => g.setAttribute(k, new T.InterleavedBufferAttribute(b, 4, i * 4)));
  return b;
};
const send = (b, n, from = 0) => {
  b.clearUpdateRanges();
  b.addUpdateRange(from, n);
  b.needsUpdate = true;
};

export class FxLayer {
  constructor(r, U, post, A) {
    const L = this;
    this.r = r;
    this.U = U;
    this.post = post;
    this.on = true;
    this.scene = new T.Scene();
    this.time = 0;
    this.nr = 0;
    this.cc = new T.Color();
    this.show = false; // камера гибели стоит вплотную к взрыву: свет вполсилы, искры и вспышки у стекла тают
    this.foc = null; // разбитая машина на показе: дым и огонь между ней и камерой расступаются
    this.thin = 1; // лёгкий режим: какая доля клубов дыма рисуется
    this.nk = 1; // насколько большой дым и огонь тают у камеры: 1 в гонке, меньше на показе гибели
    const V4 = () => new T.Vector4(),
      V3 = () => new T.Vector3();
    // общие для всех шейдеров слоя
    this.S = {
      dep: { value: null },
      scn: { value: null },
      nse: { value: A.noise },
      rs: { value: new T.Vector2() },
      nf: { value: new T.Vector2() },
      pj: { value: new T.Vector2() },
      iV: { value: new T.Matrix4() },
      eye: { value: V3() },
      amb: { value: V3() },
      sunC: { value: V3() },
      t: U.time,
      pxk: { value: 500 },
      ek: { value: 1 },
      kn: { value: 1 }, // насколько дальше от камеры тают искры и обручи: на показе гибели камера стоит в самом взрыве
      lk: { value: 1 }, // сила света слоя
      fL: { value: [V4(), V4(), V4(), V4()] },
      fC: { value: [V3(), V3(), V3(), V3()] },
    };
    this.sprites(A);
    this.sparksInit();
    this.ribbons();
    this.lights();
    this.distort();
    this.rushInit();
    // слой сам встаёт сразу после прохода мира и до свечения: сборка кадра (gfx.js) про него не знает
    let now = null;
    const draw = r.render,
      frame = post.render;
    r.render = function (s, c) {
      draw.call(r, s, c);
      if (s === now) {
        now = null;
        L.render(c);
      }
    };
    post.render = function (s, c) {
      now = s;
      frame.call(post, s, c);
      now = null;
    };
  }
  mat(vs, fs, o = {}, u = {}) {
    return new T.ShaderMaterial({ ...PM, uniforms: { ...this.S, ...u }, vertexShader: GL + vs, fragmentShader: GL + fs, ...o });
  }
  put(o, order) {
    o.frustumCulled = false;
    o.renderOrder = order;
    o.visible = false;
    this.scene.add(o);
    return o;
  }

  // ---------- спрайты: дым, огонь, вспышки. Виды: 0 и 1 дым, 2 и 3 огненный шар, 4 пламя, 5 сияние, 6 вспышка-звезда, 7 кольцо, 8 шар плазмы, 9 шаровая молния, 10 хлопья огня, 11 крупинка света
  sprites(A) {
    const g = quad();
    this.sb = pack(g, NS, ['a', 'b', 'c', 'd']);
    this.sm = this.put(
      new T.Mesh(
        g,
        this.mat(
          `attribute vec4 a,b,c,d;uniform vec4 fL[4];uniform vec3 fC[4];varying vec2 q;varying vec4 cl;varying vec4 pr;varying float vz,lod;flat varying int ty;varying vec3 lt;
void main(){ty=int(b.x+.5);cl=c;vec4 v=viewMatrix*vec4(a.xyz,1.);vec2 p=position.xy;q=vec2(p.x*d.y,p.y)*.5+.5;float s=sin(b.z),k=cos(b.z);p=mat2(k,-s,s,k)*p;
 vec3 dv=normalize(v.xyz),u=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;u=normalize(u-dv*dot(u,dv)+vec3(0.,.001,0.));vec3 r=normalize(cross(dv,u));float D=-v.z;v.xyz+=(r*p.x+u*p.y)*a.w;vz=-v.z;
 pr=vec4(b.y,b.w*smoothstep(d.z*.35,d.z,D),d.x,d.w);if(D<.2)pr.y=0.;
 lod=log2(max(1.,(ty<2?128.:ty==2?409.:ty==3?205.:256.)/max(2.,2.*a.w*pxk/max(D,.3))));
 lt=amb;if(ty<5)for(int i=0;i<4;i++){vec3 e=fL[i].xyz-a.xyz;lt+=fC[i]/(1.+dot(e,e)*7./(fL[i].w*fL[i].w));}
 gl_Position=projectionMatrix*v;if(pr.y<.002)gl_Position=vec4(2.,2.,2.,1.);}`,
          `uniform sampler2D tS,tA,tAv,tB,tBv,tF;varying vec2 q;varying vec4 cl;varying vec4 pr;varying float vz,lod;flat varying int ty;varying vec3 lt;
vec3 sm(float i,float h){vec2 u=clamp(q,.02,.98);return textureLod(tS,(vec2(mod(i,8.),7.-floor(i/8.))+u)*vec2(.0625,.125)+vec2(h*.5,0.),lod).rgb;}
vec2 c5(float i){return vec2(mod(i,5.),4.-floor(i/5.));}
vec3 fire(sampler2D s,sampler2D m,float f){float i=min(floor(f),23.),w=clamp(f-i,0.,1.);vec2 u=clamp(q,.015,.985),fl=(textureLod(m,(c5(i)+u)*.2,0.).rg-.5)*vec2(.16,-.16);
 return mix(textureLod(s,(c5(i)+clamp(u-fl*w,.01,.99))*.2,lod).rgb,textureLod(s,(c5(i+1.)+clamp(u+fl*(1.-w),.01,.99))*.2,lod).rgb,w);}
vec3 heat(float h){vec3 c=mix(vec3(1.,.13,.010),vec3(1.,.25,.022),smoothstep(.03,.40,h));c=mix(c,vec3(1.,.42,.07),smoothstep(.36,.72,h));return mix(c,vec3(1.,.66,.26),smoothstep(.72,1.,h));}
void main(){float Z=ez(gl_FragCoord.xy*rs),sf=clamp((Z-vz)/pr.w,0.,1.);if(sf<=0.)discard;float al=pr.y*sf*(2.-sf);vec3 o=vec3(0.);float A=0.;vec2 e=q*2.-1.;float r=length(e);
 if(ty<2){float f=floor(pr.x),h=float(ty);vec3 s=mix(sm(mod(f,64.),h),sm(mod(f+1.,64.),h),pr.x-f);float k=cl.a;A=smoothstep(k*.80,k*.80+.46+.44*(1.-k),s.g)*smoothstep(1.,.55,r);/* край мягкий: клубы сливаются в дым, а не висят комками ваты */A*=al;o=cl.rgb*(lt+sunC*(.16+1.05*s.r))*A;}
 else if(ty<4){vec3 s=ty==2?fire(tA,tAv,pr.x):fire(tB,tBv,pr.x);float h=s.r*cl.a,hp=1.8;A=s.g*al;vec3 c=heat(h);{float m=max(cl.r,max(cl.g,cl.b));if(m>0.){c=mix(c,mix(pow(cl.rgb/m,vec3(1.35)),vec3(1.),smoothstep(.80,1.10,h)*.55),.88)*.78;h*=.92;hp=2.9;}}
  vec3 sk=vec3(.060,.056,.054)*(lt+sunC*(.10+.95*s.b));o=(c*pow(h,hp)*4.8*ek+sk*(1.-smoothstep(.02,.22,h)))*A;}
 else if(ty==4){float f=floor(pr.x);vec2 u=clamp(q,.012,.988);vec3 s=mix(textureLod(tF,(vec2(mod(f,8.),7.-floor(f/8.))+u)/8.,lod).rgb,textureLod(tF,(vec2(mod(mod(f+1.,64.),8.),7.-floor(mod(f+1.,64.)/8.))+u)/8.,lod).rgb,pr.x-f);s*=s;
  float ed=smoothstep(0.,.05,q.x)*smoothstep(1.,.95,q.x)*smoothstep(1.,.85,q.y)*smoothstep(0.,.10,q.y),h=s.r*1.18*cl.a;vec3 c=heat(h*.8);{float m=max(cl.r,max(cl.g,cl.b));if(m>0.)c=mix(c,mix(cl.rgb/m,vec3(1.),smoothstep(.6,1.1,h)*.7),.86);}A=min(s.g*.65,1.)*al*ed;o=(c*pow(h,1.5)*3.*ek+vec3(.02)*lt*s.g*(1.-smoothstep(.01,.16,h)))*al*ed;}
 else if(ty==5){float a=exp(-r*r*4.2)*.34+exp(-r*r*30.);a*=smoothstep(1.,.6,r);o=(cl.rgb*a+vec3(max(cl.r,max(cl.g,cl.b)))*exp(-r*r*70.)*cl.a)*al;}
 else if(ty==6){// вспышка: рваная звезда, белая в середине, к концу раскрывается дыркой
  float a=atan(e.y,e.x),u=pr.x,n=textureLod(nse,vec2(a*.318+cl.a,cl.a*3.1),0.).r,n2=textureLod(nse,vec2(a*.955-cl.a,cl.a*1.7+.3),0.).g;float R=(.30+.95*pow(clamp(n*1.25-.1,0.,1.),2.2)+.25*(n2-.5))*(.55+.6*sqrt(u));
  float b=1.-smoothstep(R*.25,R,r);b*=smoothstep(u*u*.9-.15,u*u*.9+.15,r+.02);float w=1.-smoothstep(0.,R*.55,r);o=(cl.rgb*b*1.9+vec3(max(cl.r,max(cl.g,cl.b)))*w*w*1.5*(1.-u))*al*(1.-u*u);}
 else if(ty==7){float a=atan(e.y,e.x),n=textureLod(nse,vec2(a*.4775+cl.a,t*.25),0.).r,w=mix(.16,.025,pr.x);float d=(r-.90-.05*(n-.5))/w;float b=exp(-d*d*4.)+.35*smoothstep(.90,.90-w*5.,r)*0.+.25*exp(-abs(d)*1.6)*step(r,.9);o=cl.rgb*b*(.55+.9*n)*al;}
 else if(ty==8){// шар плазмы: тёмная толща, яркие жилы, горячий край
  if(r>1.)discard;float z=sqrt(1.-r*r);vec2 s=e*(.55+.45*r)/(.35+.65*z);float w=t*.9+cl.a*7.,cs=cos(w),sn=sin(w);vec2 g=mat2(cs,-sn,sn,cs)*s;float n1=textureLod(nse,g*.23+vec2(t*.21,-t*.13),0.).r,n2=textureLod(nse,g*.47-vec2(t*.33,t*.12)+n1*.35,0.).g;
  float v=pow(1.-abs(n2*2.-1.),7.)+.7*pow(1.-abs(n1*2.-1.),9.),fr=pow(1.-z,2.4);vec3 m=vec3(max(cl.r,max(cl.g,cl.b)));o=(cl.rgb*(.16+1.5*v+2.1*fr)+m*(exp(-r*r*9.)*1.5+v*v*.55+pow(fr,3.)*1.2))*smoothstep(1.,.965,r)*al;A=.42*z*al*smoothstep(1.,.9,r);}
 else if(ty==9){// шаровая молния: белое ядро и ломаные разряды
  float a=atan(e.y,e.x),s=0.;for(int i=0;i<5;i++){float f=float(i),b=floor(t*22.+f*7.3),w=h1(b+f*13.+cl.a)*6.283,j=(textureLod(nse,vec2(r*.55+h1(b+f),f*.17+cl.a),0.).r-.5)*1.5*r;float d=abs(mod(a-w-j+9.4248,6.2832)-3.1416)*r;s+=exp(-d*d*1100.)*1.5*smoothstep(.55+.45*h1(b+f*3.),.1,r)+exp(-d*40.)*.16*smoothstep(1.,.2,r);}
  float c=exp(-r*r*26.);vec3 m=vec3(max(cl.r,max(cl.g,cl.b)));o=(cl.rgb*(s*1.15+c*1.6+exp(-r*r*5.)*.30)+m*(s*s*.30+exp(-r*r*70.)*2.2))*smoothstep(1.,.7,r)*al;}
 else if(ty==11){// крупинка света: чёткий ромб с тонкими лучами, мерцает
  vec2 b=abs(e);float d=b.x+b.y,tw=.65+.35*sin(t*31.+cl.a*40.);float k=smoothstep(.40,.26,d),g=exp(-b.y*30.)*pow(max(1.-b.x,0.),2.)+exp(-b.x*30.)*pow(max(1.-b.y,0.),2.);vec3 m=vec3(max(cl.r,max(cl.g,cl.b)));o=(cl.rgb*(k*1.2+g*.75*tw)+m*smoothstep(.26,.05,d)*1.1)*al;}
 else{float n=textureLod(nse,q*.5+cl.a,0.).r;float b=smoothstep(r+.1,r-.25,n+.35-pr.x*.6);o=heat(1.-pr.x)*b*3.*al;}
 if(max(max(o.r,o.g),max(o.b,A))<.002)discard;gl_FragColor=vec4(o,A);}`,
          {},
          { tS: { value: A.fxSmoke }, tA: { value: A.fxFire }, tAv: { value: A.fxFireV }, tB: { value: A.fxFire2 }, tBv: { value: A.fxFire2V }, tF: { value: A.flame } },
        ),
      ),
      20,
    );
    this.sp = Array.from({ length: NS }, () => ({ l: 0 }));
    this.si = 0;
    this.act = [];
    this.bk = Array.from({ length: 96 }, () => []);
  }
  // k вид, место, размер, жизнь в секундах, остальное в o: vx vy vz скорость, dr торможение, gr тяжесть, gs рост, c цвет, a непрозрачность, dl задержка, f0 f1 кадры
  add(k, x, y, z, s, l, o) {
    // ищем свободное место, иначе затираем самое старое
    let p;
    for (let i = 0; i < 24; i++) if ((p = this.sp[this.si++ % NS]).l <= 0) break;
    p.k = k;
    p.x = x;
    p.y = y;
    p.z = z;
    p.s = s;
    p.l = p.L = l;
    p.vx = p.vy = p.vz = p.dr = p.gr = p.gs = p.dl = p.w = 0;
    p.r = Math.random() * 6.283;
    p.a = p.h = 1;
    p.c = null;
    p.sd = Math.random();
    p.fx = Math.random() < 0.5 ? -1 : 1;
    p.nr = 2;
    p.sf = 0.6;
    p.m = 0; // 0 плавно гаснет, 1 вспышка (сразу ярко), 2 горит ровно
    p.fr = 0;
    p.g = -1e9;
    if (o) Object.assign(p, o);
    if (!(p.dl > 0)) this.act.push(p); // видно уже в этом кадре
    return p;
  }
  step(dt) {
    const A = this.act;
    A.length = 0;
    for (let i = 0; i < NS; i++) {
      const p = this.sp[i];
      if (p.l <= 0) continue;
      if (p.dl > 0) {
        p.dl -= dt;
        const q = p.dr > 0.8 ? 0.6 : 1; // пока ждёт своей очереди, едет вместе с машиной
        p.x += p.vx * dt * q;
        p.z += p.vz * dt * q;
        continue;
      }
      p.l -= dt;
      if (p.l <= 0) continue;
      if (p.dr) {
        const e = Math.exp(-dt * p.dr);
        p.vx *= e;
        p.vz *= e;
        p.vy *= Math.exp(-dt * p.dr * 0.55);
      }
      if (p.gr) p.vy -= p.gr * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < p.g) p.y = p.g;
      p.s += p.gs * dt;
      p.gs *= 1 - Math.min(1, dt * 1.3);
      p.r += p.w * dt;
      p.fr += dt;
      A.push(p);
    }
    for (const L of [this.lm, this.rg, this.sk])
      for (const e of L)
        if (e.l > 0) {
          e.l -= dt;
          if (e.vx) e.x += e.vx * dt;
          if (e.vz) e.z += e.vz * dt;
        }
    for (const b of this.bo) if (b.l > 0) b.l -= dt;
  }

  // ---------- искры: видеокарта сама считает полёт, отскок и остывание, процессор только рождает
  sparksInit() {
    const g = quad();
    this.kb = pack(g, NK, ['a', 'b', 'c', 'd']);
    this.km = this.put(
      new T.Mesh(
        g,
        this.mat(
          `attribute vec4 a,b,c,d;uniform vec3 cv;varying vec2 q;varying vec4 cl;varying float vz,ag;
void main(){float T=t-a.w,u=T/max(b.w,.001);q=position.xy;cl=c;ag=u;if(u<0.||u>=1.||b.w<=0.){gl_Position=vec4(2.,2.,2.,1.);vz=0.;return;}
 float k=.8,G=12.,e=(1.-exp(-k*T))/k;vec3 v=vec3(b.x*exp(-k*T),b.y-G*T,b.z*exp(-k*T)),p=a.xyz+vec3(b.x*e,b.y*T-.5*G*T*T,b.z*e);
 float th=(b.y+sqrt(max(0.,b.y*b.y+2.*G*max(0.,a.y-d.x))))/G;if(T>th){float y=(G*th-b.y)*d.y,s=T-th,tt=2.*y/G;if(s>tt){s-=tt;y*=.4;}p.y=d.x+max(0.,y*s-.5*G*s*s);v.y=y-G*s;if(p.y<=d.x+.001)v.y=0.;float eh=(1.-exp(-k*th))/k;p.xz=a.xz+b.xz*(eh+(e-eh)*.72);v.xz*=.72;}
 vec4 o=viewMatrix*vec4(p,1.);vec3 dv=(viewMatrix*vec4(v-cv*d.z,0.)).xyz*d.w;float D=max(.3,-o.z);vec2 s0=o.xy/D,s1=(o.xy-dv.xy)/max(.3,-(o.z-dv.z)),ax=s0-s1;float L=length(ax);ax=L>1e-5?ax/L:vec2(0.,1.);
 float w=max(c.w,1.15*D/pxk);vec3 tl=o.xyz-dv;vec3 P=mix(tl,o.xyz,q.x*.5+.5);P.xy+=vec2(-ax.y,ax.x)*q.y*w+ax*q.x*w;vz=-P.z;cl.a=smoothstep(.8*kn,4.5*kn,D)*min(1.,c.w/w*1.35);gl_Position=projectionMatrix*vec4(P,1.);}`,
          `varying vec2 q;varying vec4 cl;varying float vz,ag;void main(){if(ez(gl_FragCoord.xy*rs)<vz-.12)discard;float y=1.-q.y*q.y,x=q.x*.5+.5;float b=y*y*smoothstep(0.,.75,x)*smoothstep(1.,.93,x);float f=(1.-ag)*(1.-ag*.4);
 vec3 c=cl.rgb,m=vec3(max(c.r,max(c.g,c.b)));vec3 o=mix(c*c/max(m,.01),mix(c,m,.72),smoothstep(.15,.95,x)*(1.-smoothstep(.0,.55,ag)));gl_FragColor=vec4(o*b*f*cl.a*2.6*ek,0.);}`,
          {},
          { cv: { value: new T.Vector3() } },
        ),
      ),
      24,
    );
    this.ki = 0;
    this.kq = [];
    this.kT = -9;
  }
  // x y z, скорость, жизнь, высота земли, цвет, толщина в метрах, упругость
  spark(x, y, z, vx, vy, vz, l, g, c, w = 0.018, el = 0.42, st = 0.03) {
    if (this.kq.length < NK) this.kq.push([x, y, z, vx, vy, vz, l, g, c, w, el, st]);
  }
  flushSparks() {
    const q = this.kq;
    if (!q.length) return;
    const a = this.kb.array,
      T0 = this.U.time.value,
      i0 = this.ki;
    for (const e of q) {
      const o = this.ki * 16,
        c = e[8];
      a[o] = e[0];
      a[o + 1] = e[1];
      a[o + 2] = e[2];
      a[o + 3] = T0;
      a[o + 4] = e[3];
      a[o + 5] = e[4];
      a[o + 6] = e[5];
      a[o + 7] = e[6];
      a[o + 8] = c[0];
      a[o + 9] = c[1];
      a[o + 10] = c[2];
      a[o + 11] = e[9];
      a[o + 12] = e[7];
      a[o + 13] = e[10];
      a[o + 14] = 0.55;
      a[o + 15] = e[11];
      this.ki = (this.ki + 1) % NK;
      this.kT = Math.max(this.kT, T0 + e[6]);
    }
    const b = this.kb;
    b.clearUpdateRanges();
    if (this.ki > i0) b.addUpdateRange(i0 * 16, (this.ki - i0) * 16);
    else {
      b.addUpdateRange(i0 * 16, (NK - i0) * 16);
      if (this.ki) b.addUpdateRange(0, this.ki * 16);
    }
    b.needsUpdate = true;
    q.length = 0;
  }

  // ---------- ленты: хвосты снарядов, лучи и молнии. Виды: 0 молния, 1 хвост энергии, 2 трассер, 3 луч, 4 дымный след, 5 огонь, 6 обруч, 7 ровная полоса, 8 бегущие чёрточки
  ribbons() {
    const g = new T.BufferGeometry(),
      I = [];
    this.rb = pack(g, NR * 2, ['a', 'b', 'c', 'd'], false);
    g.setAttribute('position', new T.InterleavedBufferAttribute(this.rb, 3, 0)); // движку нужно имя position
    for (let i = 0; i < NR - 1; i++) {
      const o = i * 2;
      I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    g.setIndex(I);
    this.rm = this.put(
      new T.Mesh(
        g,
        this.mat(
          `attribute vec4 a,b,c,d;varying vec4 cl,k;varying float vz;void main(){cl=c;k=vec4(d.x,b.w,d.z,d.w);vec4 o=viewMatrix*vec4(a.xyz,1.);vec3 tg=(viewMatrix*vec4(b.xyz,0.)).xyz,n=cross(tg,o.xyz);float l=length(n),D=max(.2,-o.z);n=l>1e-5?n/l:vec3(1.,0.,0.);float w=a.w>0.?max(a.w,1.1*D/pxk):0.;cl.a*=a.w>0.?min(1.,a.w/w*1.4):0.;cl.a*=d.z>3.5&&d.z<4.5?smoothstep(2.5,9.,D):d.z>5.5&&d.z<6.5?smoothstep(1.4*kn,4.6*kn,D):d.z>.5&&d.z<1.5?smoothstep(1.4,6.,D):smoothstep(.4*kn,2.4*kn,D);o.xyz+=n*b.w*w;vz=-o.z;gl_Position=projectionMatrix*o;}`,
          `varying vec4 cl,k;varying float vz;void main(){float Z=ez(gl_FragCoord.xy*rs);float sf=clamp((Z-vz)/.25+.4,0.,1.);if(sf<=0.||cl.a<.002)discard;float u=k.x,v=k.y,y=abs(v);int ty=int(k.z+.5);float sd=k.w;vec3 c=cl.rgb,m=vec3(max(c.r,max(c.g,c.b))),o=vec3(0.);float A=0.;
 if(ty==0){float g=exp(-v*v*7.)*.42,q=exp(-v*v*190.);o=c*(g+q*1.5)+m*q*1.7;o*=smoothstep(1.,.6,y);}
 else if(ty==1){float n=textureLod(nse,vec2(u*.9-t*1.7+sd,v*.19+sd*3.),0.).r,n2=textureLod(nse,vec2(u*2.3-t*3.1+sd,v*.4+sd),0.).g;float b=(1.-y*y)*(1.-u*.55);float s=smoothstep(u*.62,u*.62+.34,b*(.35+1.1*n)*(.5+n2));float q=smoothstep(.55,1.05,b*(.5+n))*(1.-u);o=c*s*1.25+m*q*q*1.5;o*=smoothstep(1.,.82,y);}
 else if(ty==2){float f=(1.-u);float q=exp(-v*v*26.);o=(c*(exp(-v*v*4.5)*.5+q)+m*q*q*f*f*1.6)*f*f;}
 else if(ty==3){float n=textureLod(nse,vec2(u*sd-t*5.5,v*.22),0.).r,n2=textureLod(nse,vec2(u*sd*2.3-t*9.,v*.5+.4),0.).g;float q=exp(-v*v*42.),b=exp(-v*v*(5.+7.*n));float st=pow(1.-abs(n2*2.-1.),6.)*exp(-v*v*3.);o=c*(b*.75+q*2.+st*1.3)+m*q*2.8;o*=smoothstep(1.,.7,y);}
 else if(ty==4){float n=textureLod(nse,vec2(u*1.7+sd,v*.3+sd*2.),0.).r;A=smoothstep(u*.7+.05,u*.7+.75,(1.-y*y)*(.35+1.1*n))*.5;o=c*(amb+sunC*(.35+.8*n))*A;}
 else if(ty==6){float n=textureLod(nse,vec2(u*1.+sd,sd*7.+t*.3),0.).r;float q=exp(-v*v*60.);o=(c*(exp(-v*v*6.)*.32+q*1.1)+m*q*.55*cl.a)*(.35+1.15*n);o*=smoothstep(1.,.7,y);}
 else if(ty==7){float q=exp(-v*v*16.);o=c*(exp(-v*v*3.)*.25+q)+m*q*q*.35;o*=smoothstep(1.,.75,y);}
 else if(ty==8){float f=fract(u*sd-t*2.6),d=smoothstep(.0,.18,f)*smoothstep(.62,.5,f);float q=smoothstep(1.,.55,y);o=(c*(.30+1.0*d)+m*d*.18)*q*smoothstep(0.,.10,u)*smoothstep(1.,.8,u);}
 else{float n=textureLod(nse,vec2(u*1.3-t*2.4+sd,v*.25+sd),0.).r,n2=textureLod(nse,vec2(u*3.1-t*4.3,v*.6+sd),0.).g;float b=(1.-y*y)*(1.05-u);float h=clamp(b*(.45+1.1*n)*(.55+.9*n2)*1.5-u*.35,0.,1.);o=mix(mix(vec3(1.,.09,.008),vec3(1.,.36,.05),smoothstep(.05,.45,h)),vec3(1.,.80,.45),smoothstep(.5,1.,h))*pow(h,1.3)*4.*m;}
 float al=cl.a*sf;gl_FragColor=vec4(o*al*(ty==4?1.:ek),A*al);}`,
        ),
      ),
      26,
    );
    this.rm.material.side = T.DoubleSide;
    this.bo = Array.from({ length: 40 }, () => ({ l: 0 }));
    this.bi = 0;
    this.rq = null;
  }
  // лента: begin, потом точки от головы к хвосту, потом end
  begin(k, sd = 0) {
    this.rk = k;
    this.rs_ = sd;
    this.r0 = this.nr;
  }
  pt(x, y, z, w, c, a, u) {
    if (this.nr >= NR - 3) return;
    if (this.nr === this.r0) this._pt(x, y, z, 0, c, 0, u); // нулевая ширина: ленты не склеиваются
    this._pt(x, y, z, w, c, a, u);
  }
  _pt(x, y, z, w, c, a, u) {
    const F = this.rb.array;
    for (let s = 0; s < 2; s++) {
      const o = (this.nr * 2 + s) * 16;
      F[o] = x;
      F[o + 1] = y;
      F[o + 2] = z;
      F[o + 3] = w;
      F[o + 7] = s ? -1 : 1;
      F[o + 8] = c[0];
      F[o + 9] = c[1];
      F[o + 10] = c[2];
      F[o + 11] = a;
      F[o + 12] = u;
      F[o + 14] = this.rk;
      F[o + 15] = this.rs_;
    }
    this.nr++;
  }
  end() {
    const F = this.rb.array,
      a = this.r0,
      b = this.nr - 1;
    if (b - a < 2) {
      this.nr = a;
      return;
    }
    if (this.nr < NR) {
      const o = b * 32;
      this._pt(F[o], F[o + 1], F[o + 2], 0, [0, 0, 0], 0, 1);
    }
    for (let i = a; i <= b + 1 && i < this.nr; i++) {
      const p = Math.max(a + 1, i - 1) * 32,
        q = Math.min(b, i + 1) * 32,
        x = F[q] - F[p],
        y = F[q + 1] - F[p + 1],
        z = F[q + 2] - F[p + 2];
      for (let s = 0; s < 2; s++) {
        const o = (i * 2 + s) * 16;
        F[o + 4] = x;
        F[o + 5] = y;
        F[o + 6] = z;
      }
    }
  }
  // молния из точки в точку; живёт l секунд и каждые 40 мс ломается заново. f функция [x0,y0,z0,x1,y1,z1], если концы движутся
  bolt(x0, y0, z0, x1, y1, z1, c, w = 0.09, l = 0.14, jag = 0.16, br = 1, f = null) {
    const b = this.bo[this.bi++ % this.bo.length];
    b.p = [x0, y0, z0, x1, y1, z1];
    b.c = c;
    b.w = w;
    b.l = b.L = l;
    b.j = jag;
    b.br = br;
    b.f = f;
    b.sd = Math.random() * 1e3;
    return b;
  }
  drawBolts() {
    for (const b of this.bo) {
      if (b.l <= 0) continue;
      const p = b.f ? b.f() || b.p : b.p;
      b.p = p;
      const age = b.L - b.l,
        a = Math.min(1, (b.l / b.L) * 1.8) * (0.75 + 0.5 * Math.random()),
        sd = b.sd + Math.floor(age / 0.042) * 17.3;
      this.zig(p[0], p[1], p[2], p[3], p[4], p[5], b.c, b.w, a, b.j, b.br, sd);
    }
  }
  zig(x0, y0, z0, x1, y1, z1, c, w, a, jag, br, sd) {
    const dx = x1 - x0,
      dy = y1 - y0,
      dz = z1 - z0,
      L = Math.hypot(dx, dy, dz) || 1,
      n = Math.max(5, L > 14 ? Math.min(36, (L / 1.2) | 0) : Math.min(18, (L / 0.42) | 0)),
      h = k => {
        const s = Math.sin(k * 127.1 + sd * 3.7) * 43758.5453;
        return s - Math.floor(s) - 0.5;
      },
      // две оси поперёк разряда
      ux = Math.abs(dy) > L * 0.9 ? 1 : dz / L,
      uy = 0,
      uz = Math.abs(dy) > L * 0.9 ? 0 : -dx / L,
      wx = (dy * uz - dz * uy) / L,
      wy = (dz * ux - dx * uz) / L,
      wz = (dx * uy - dy * ux) / L,
      B = [];
    this.begin(0, sd);
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        e = Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.6 * L * jag,
        // крупный изгиб и мелкая дрожь
        p = (h(((i / 4) | 0) + 40) * (1 - ((i % 4) / 4)) + h(((i / 4) | 0) + 41) * ((i % 4) / 4)) * 1.3 + h(i) * 0.75,
        q = (h(((i / 4) | 0) + 60) * (1 - ((i % 4) / 4)) + h(((i / 4) | 0) + 61) * ((i % 4) / 4)) * 1.3 + h(i + 20) * 0.75,
        x = x0 + dx * u + (ux * p + wx * q) * e,
        y = y0 + dy * u + (uy * p + wy * q) * e,
        z = z0 + dz * u + (uz * p + wz * q) * e;
      this.pt(x, y, z, w * (1 - 0.45 * u), c, a, u);
      if (br > 0 && i > 1 && i < n - 1 && h(i + 80) > 0.5 - 0.13 * br) B.push([x, y, z, i]);
    }
    this.end();
    for (const q of B.slice(0, 3)) {
      const l = L * (0.16 + 0.16 * (h(q[3] + 90) + 0.5));
      this.zig(
        q[0],
        q[1],
        q[2],
        q[0] + (dx / L) * l * 0.7 + (ux * h(q[3] + 91) + wx * h(q[3] + 92)) * l * 2,
        q[1] + (dy / L) * l * 0.7 + (wy * h(q[3] + 92) + (Math.abs(dy) > L * 0.7 ? 0 : 0.2)) * l * 2,
        q[2] + (dz / L) * l * 0.7 + (uz * h(q[3] + 91) + wz * h(q[3] + 92)) * l * 2,
        c,
        w * 0.55,
        a * 0.7,
        jag * 1.2,
        0,
        sd + q[3] * 7,
      );
    }
  }

  // ---------- свет на дорогу, машины и дома: место точки берём из глубины кадра. Виды: 0 лампа или отрезок, 1 кольцо, бегущее по всему, что рядом.
  // Все лампы сперва складываются в картинку вчетверо меньше (дёшево), потом один раз умножаются на цвет того, что освещают
  lights() {
    const g = new T.InstancedBufferGeometry(),
      b = new T.BoxGeometry(2, 2, 2);
    g.index = b.index;
    g.setAttribute('position', b.attributes.position);
    this.lb = pack(g, NL, ['a', 'b', 'c']);
    g.instanceCount = 0;
    this.lt = this.put(
      new T.Mesh(
        g,
        this.mat(
          `attribute vec4 a,b,c;varying vec4 P,E,C;void main(){P=a;E=b;C=c;float L=b.w>.5?0.:length(b.xyz),R=a.w;vec3 d=L>.01?b.xyz/L:vec3(0.,0.,1.),r=normalize(cross(vec3(0.,1.,.013),d)),u=cross(d,r);float hh=b.w>.5?min(R,4.5):R;vec3 p=a.xyz+(b.w>.5?vec3(0.):b.xyz*.5)+d*position.z*(L*.5+R)+r*position.x*R+u*position.y*hh;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
          `varying vec4 P,E,C;void main(){vec2 p=gl_FragCoord.xy*rs*2.;float Z=ez(p);if(Z>200.)discard;vec3 w=wp(p,Z),o;float R=P.w,sp=0.;
 if(E.w<.5){vec3 q=w-P.xyz;float h=clamp(dot(q,E.xyz)/max(dot(E.xyz,E.xyz),1e-3),0.,1.);vec3 d=q-E.xyz*h;float l=length(d),x=l/R;if(x>1.)discard;vec3 N=normalize(cross(dFdx(w),dFdy(w))),V=normalize(w-eye);if(dot(N,V)>0.)N=-N;vec3 D=-d/max(l,.01);
  float a=(1.-x*x);a=a*a/(1.+C.w*x*x);o=C.rgb*a*(.16+.84*clamp(dot(N,D)*.88+.12,0.,1.));sp=pow(max(dot(reflect(V,N),D),0.),18.)*a*max(C.r,max(C.g,C.b));}
 else{vec2 rl=w.xz-P.xz;if(E.w>1.5){float ya=E.w-2.,cs=cos(ya),sn=sin(ya);rl=vec2(rl.x*cs-rl.y*sn,rl.x*sn+rl.y*cs);if(E.z>0.)rl=sign(rl)*max(abs(rl)-vec2(.5,1.8),0.);}float d=length(rl),r=C.w,W=E.x,bk=E.z<0.?smoothstep(-.15,.55,-rl.y/max(d,.1)):1.;if(d>r+W*3.||d>R*1.1)discard;float a=atan(w.x-P.x,w.z-P.z),n=textureLod(nse,vec2(a*.955+E.y,d*.05),0.).r,n2=textureLod(nse,w.xz*.17+E.y,0.).g;if(E.z<-1.2){n=.5;n2=0.;}float e=(d-r-(n-.5)*W*1.2)/W;float k=exp(-e*e*(e>0.?5.:1.6))*(.65+.7*n)+.30*smoothstep(-9.,0.,e)*step(e,0.)*n2*n2*2.;k*=exp(-max(abs(w.y-P.y)-.2,0.)*abs(E.z))*bk;float e2=e*3.2+.1;o=C.rgb*k*2.1+vec3(max(C.r,max(C.g,C.b)))*exp(-e2*e2)*.8*(.4+n)*step(.02,k);}
 gl_FragColor=vec4(o,sp);}`,
          { side: T.BackSide, blendDst: T.OneMinusConstantColorFactor, blendDstAlpha: T.OneMinusConstantColorFactor }, // то же сложение, но прозрачность тоже складывается: в ней блик мокрой дороги
        ),
      ),
      10,
    );
    this.scene.remove(this.lt);
    this.ls = new T.Scene();
    this.ls.add(this.lt);
    // сложенный свет ложится на картинку: умножаем на цвет поверхности, общий предел не даёт залить дорогу белым
    const q = new T.PlaneGeometry(2, 2);
    this.lc = this.put(
      new T.Mesh(
        q,
        this.mat(
          'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
          `uniform sampler2D lit;varying vec2 v;void main(){vec4 L=textureLod(lit,v,0.)*lk;float M=max(L.r,max(L.g,L.b));if(M<.004)discard;vec4 s=textureLod(scn,v,0.);float m=max(s.r,max(s.g,s.b));vec3 al=mix(vec3(.36),s.rgb/(m+.03),.42)*(.42+.58*smoothstep(0.,.55,m));
 vec3 o=(L.rgb*al+L.rgb/M*L.a*(1.-s.a)*.9)*.62;o/=1.+.55*max(o.r,max(o.g,o.b));gl_FragColor=vec4(o*ek,0.);}`,
          {},
          { lit: { value: null } },
        ),
      ),
      10,
    );
    const L = n => Array.from({ length: n }, () => ({ l: 0 }));
    this.lm = L(18); // вспышки света с затуханием
    this.rg = L(14); // бегущие кольца
    this.li = this.ri = 0;
    this.ll = []; // свет этого кадра: снаряды, лучи
    this.wl = [];
  }
  // вспышка света: гаснет сама
  lamp(x, y, z, R, c, l = 0.3, o) {
    const e = this.lm[this.li++ % this.lm.length];
    Object.assign(e, { x, y, z, R, c, l, L: l, vx: 0, vz: 0, k: 9, p: 1.6, up: 0 }, o);
    return e;
  }
  // свет на один кадр: из точки или вдоль отрезка
  glow(x, y, z, R, c, ex = 0, ey = 0, ez_ = 0, k = 9) {
    if (this.ll.length < NL) this.ll.push([x, y, z, R, c, ex, ey, ez_, k]);
  }
  // кольцо, которое бежит по дороге, машинам и стенам
  ring(x, y, z, R, c, l = 0.5, w = 0.8, o) {
    const e = this.rg[this.ri++ % this.rg.length];
    Object.assign(e, { x, y, z, R, c, l, L: l, w, vx: 0, vz: 0, sd: Math.random(), r0: 0.4, a: 1 }, o);
    return e;
  }
  // кольцо на один кадр: r сейчас, R граница. yaw задан: кольцо повторяет контур машины, r это расстояние от бортов; fo меньше нуля: светит только половина позади
  wave(x, y, z, r, R_, w, c, sd = 0, yaw = null, fo = 3) {
    if (this.wl.length < 14) this.wl.push([x, y, z, r, R_, w, c, sd, yaw == null ? 1 : 2 + (((yaw % 6.2832) + 6.2832) % 6.2832), fo]);
  }
  drawLights(cam) {
    const F = this.lb.array,
      cx = cam.position.x,
      cz = cam.position.z,
      top = [];
    let n = 0;
    // лампы рядом друг с другом не складываются в белое пятно, а кольцо вокруг камеры светит вполсилы
    const put = (x, y, z, R, ex, ey, ez_, k, r, g, b, w) => {
      if (n >= NL) return;
      const o = n * 12;
      let q = 1;
      if (k) q = Math.max(0.4, Math.min(1, Math.hypot(x - cx, z - cz) / (R * 0.9)));
      else {
        let s = 0;
        for (let i = 0; i < n; i++) {
          const j = i * 12;
          if (F[j + 7] || Math.abs(F[j] - x) + Math.abs(F[j + 2] - z) > 9) continue;
          s += Math.max(F[j + 8], F[j + 9], F[j + 10]);
        }
        q = 1 / (1 + s * 0.45);
        if (q < 0.12) return;
      }
      n++;
      r *= q;
      g *= q;
      b *= q;
      F[o] = x;
      F[o + 1] = y;
      F[o + 2] = z;
      F[o + 3] = R;
      F[o + 4] = ex;
      F[o + 5] = ey;
      F[o + 6] = ez_;
      F[o + 7] = k;
      F[o + 8] = r;
      F[o + 9] = g;
      F[o + 10] = b;
      F[o + 11] = w;
    };
    const smoke = (x, y, z, R, c, a) => {
      const D = (x - cx) ** 2 + (z - cz) ** 2;
      if (D < 14400) top.push([x, y, z, R, c, a, (a * R * Math.max(c[0], c[1], c[2])) / (400 + D)]);
    };
    for (const e of this.rg) {
      if (e.l <= 0) continue;
      const u = 1 - e.l / e.L,
        r = e.r0 + (e.R - e.r0) * (1 - (1 - u) ** 2.6),
        a = (1 - u) ** 1.35 * e.a;
      if (Math.hypot(e.x - cx, e.z - cz) - e.R > 170) continue;
      put(e.x, e.y, e.z, e.R * 1.08 + 0.5, e.w * (1.25 - 0.6 * u), e.sd, e.R < 9 ? 2.6 : 0.45, 1, e.c[0] * a, e.c[1] * a, e.c[2] * a, r);
    }
    for (const e of this.wl) if (Math.hypot(e[0] - cx, e[2] - cz) < 120) put(e[0], e[1], e[2], e[4], e[5], e[7], e[9], e[8], e[6][0], e[6][1], e[6][2], e[3]);
    for (const e of this.lm) {
      if (e.l <= 0) continue;
      const a = Math.min(1, (e.l / e.L) ** e.p);
      if (Math.hypot(e.x - cx, e.z - cz) - e.R > 170) continue;
      put(e.x, e.y, e.z, e.R, 0, 0, 0, 0, e.c[0] * a, e.c[1] * a, e.c[2] * a, e.k);
      smoke(e.x, e.y, e.z, e.R, e.c, a);
    }
    for (const e of this.ll) {
      if (Math.hypot(e[0] - cx, e[2] - cz) - e[3] - Math.abs(e[5]) - Math.abs(e[7]) > 170) continue;
      put(e[0], e[1], e[2], e[3], e[5], e[6], e[7], 0, e[4][0], e[4][1], e[4][2], e[8]);
      smoke(e[0] + e[5] * 0.3, e[1], e[2] + e[7] * 0.3, e[3], e[4], 1);
    }
    // четыре самых заметных огня подсвечивают и дым
    top.sort((a, b) => b[6] - a[6]);
    for (let i = 0; i < 4; i++) {
      const e = top[i],
        L = this.S.fL.value[i],
        C = this.S.fC.value[i];
      if (e) {
        L.set(e[0], e[1], e[2], e[3]);
        C.set(e[4][0], e[4][1], e[4][2]).multiplyScalar(e[5] * (this.show ? 0.08 : 0.17));
      } else {
        L.w = 1;
        C.set(0, 0, 0);
      }
    }
    this.lt.geometry.instanceCount = n;
    this.lt.visible = this.lc.visible = n > 0;
    if (n) send(this.lb, n * 12);
    return n;
  }

  // ---------- преломление: 0 ударная волна, 1 жар, 2 линза, 3 воронка
  distort() {
    const g = quad();
    this.db = pack(g, ND, ['a', 'b']);
    this.dm = this.put(
      new T.Mesh(
        g,
        this.mat(
          `attribute vec4 a,b;varying vec2 q;varying float vz;varying vec4 k;varying vec2 sz;void main(){q=position.xy;k=b;vec4 v=viewMatrix*vec4(a.xyz,1.);float D=-v.z;v.xy+=q*a.w;vz=D;sz=a.w*pj*.5/max(D,.3);k.y*=b.x>2.5?smoothstep(3.,10.,D):smoothstep(.4,2.5,D);gl_Position=projectionMatrix*v;if(D<.3)gl_Position=vec4(2.,2.,2.,1.);}`,
          `varying vec2 q;varying float vz;varying vec4 k;varying vec2 sz;void main(){vec2 p=gl_FragCoord.xy*rs;float r=length(q);if(r>1.||ez(p)<vz-.4)discard;vec2 n=q/max(r,1e-3),o=vec2(0.);float ch=0.,br=1.,dk=1.;int ty=int(k.x+.5);
 if(ty==0){float w=mix(.26,.12,k.z),e=(r-.99+w*1.5)/w;float g=exp(-e*e*2.2);o=-n*g*e*k.y*.34*w*3.;br+=g*(e>0.?.22:-.10)*k.y;ch=.05;o*=smoothstep(1.,.93,r);}
 else if(ty==1){float a=t*.9+k.w*9.;vec2 u=q*.42;float x=textureLod(nse,u+vec2(k.w,-a),0.).r-.5,y=textureLod(nse,u*1.3+vec2(.37+k.w,-a*1.4),0.).g-.5;o=vec2(x,y)*k.y*.075*smoothstep(1.,.15,r);}
 else if(ty==2){float z=r*r*(1.-r)*4.;o=-q*z*k.y*.55;ch=.04;}
 else{float R=.13,l=max(r,.02);float f=smoothstep(1.,.2,r);float d=min(R*R*1.7/l,l*.9);float s=k.w*f*f*1.5*k.y,cs=cos(s),sn=sin(s);vec2 g=q-n*d*f*k.y*1.7;g=mat2(cs,-sn,sn,cs)*g;o=g-q;dk=mix(1.,smoothstep(R*.92,R*1.06,r),k.y);dk*=mix(1.,.55+.45*smoothstep(R,.75,r),k.y);}
 vec2 u=p+o*sz;if(ez(u)<vz-1.)u=p;vec4 s=textureLod(scn,clamp(u,.001,.999),0.);if(ch>0.){s.r=textureLod(scn,clamp(p+o*sz*(1.-ch*2.),.001,.999),0.).r;s.b=textureLod(scn,clamp(p+o*sz*(1.+ch*2.),.001,.999),0.).b;}gl_FragColor=vec4(s.rgb*br*dk,s.a);}`,
          { blending: T.NoBlending },
        ),
      ),
      5,
    );
    this.sk = Array.from({ length: 10 }, () => ({ l: 0 }));
    this.ski = 0;
    this.dl = [];
  }
  // волна сжатого воздуха: растёт до R метров
  shock(x, y, z, R, k = 1, l = 0.42, vx = 0, vz = 0) {
    Object.assign(this.sk[this.ski++ % this.sk.length], { x, y, z, R, k, l, L: l, vx, vz });
  }
  // на один кадр
  warp(ty, x, y, z, s, k, sd = 0) {
    if (this.dl.length < ND) this.dl.push([ty, x, y, z, s, k, sd]);
  }
  drawDistort(cam) {
    const F = this.db.array,
      cx = cam.position.x,
      cz = cam.position.z;
    let n = 0;
    const put = (x, y, z, s, ty, k, u, sd) => {
      if (n >= ND || k <= 0.003 || Math.hypot(x - cx, z - cz) > 150) return;
      const o = n++ * 8;
      F[o] = x;
      F[o + 1] = y;
      F[o + 2] = z;
      F[o + 3] = s;
      F[o + 4] = ty;
      F[o + 5] = k;
      F[o + 6] = u;
      F[o + 7] = sd;
    };
    if (!this.calm)
      for (const e of this.sk) {
        if (e.l <= 0) continue;
        const u = 1 - e.l / e.L;
        put(e.x, e.y, e.z, e.R * (0.12 + 0.88 * (1 - (1 - u) ** 2.2)), 0, e.k * (1 - u) ** 1.4, u, 0);
      }
    for (const e of this.dl) if (!this.calm || e[0] == 3) put(e[1], e[2], e[3], e[4], e[0], e[5], 0, e[6]);
    this.dm.geometry.instanceCount = n;
    this.dm.visible = n > 0;
    if (n) send(this.db, n * 8);
    return n;
  }

  // линии скорости: живут в мире вокруг камеры, видны только у края кадра
  rushInit() {
    const g = quad(),
      n = 170,
      a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 6.283,
        r = 3.6 + Math.random() * 8;
      let x = Math.cos(w) * r,
        y = Math.sin(w) * r * 0.8;
      if (y < -1.1) y = -1.1 + Math.random() * 0.8;
      if (Math.abs(x) < 3) x = Math.sign(x || 1) * (3 + Math.random() * 3);
      a.set([x, y, Math.random(), 0.4 + Math.random()], i * 4);
    }
    g.setAttribute('a', new T.InstancedBufferAttribute(a, 4));
    g.instanceCount = n;
    this.rl = this.put(
      new T.Mesh(
        g,
        this.mat(
          `attribute vec4 a;uniform vec4 rd;uniform float rk,ro;varying float x,vz,al,hs;varying vec2 q;void main(){q=position.xy;hs=fract(a.w*37.7);vec3 d=vec3(rd.x,0.,rd.y),r=vec3(d.z,0.,-d.x);float z=mod(a.z*62.-ro*(.8+.4*a.w),62.)-9.;vec3 p=eye+r*a.x+vec3(0.,a.y,0.)+d*z,e=p+d*(2.2+rd.z*.055*a.w)*(hs<.34?.22:1.);
 vec4 v0=viewMatrix*vec4(p,1.),v1=viewMatrix*vec4(e,1.);x=position.x*.5+.5;vec4 v=mix(v0,v1,x);vec2 ax=v1.xy/max(.3,-v1.z)-v0.xy/max(.3,-v0.z);float L=length(ax);ax=L>1e-5?ax/L:vec2(1.,0.);float D=max(.3,-v.z);v.xy+=vec2(-ax.y,ax.x)*q.y*max(.011,1.05*D/pxk);vz=D;al=a.w*rk*smoothstep(-8.,-1.,z)*smoothstep(53.,30.,z);gl_Position=projectionMatrix*v;if(-v0.z<.4||-v1.z<.4)gl_Position=vec4(2.,2.,2.,1.);}`,
          `uniform vec3 rc,rc2;varying float x,vz,al,hs;varying vec2 q;void main(){vec2 p=gl_FragCoord.xy*rs;vec2 c=(p-vec2(.5,.5))*vec2(2.,2.);float e=smoothstep(.62,1.05,length(c*vec2(1.,.86)));float o=al*e*(1.-q.y*q.y)*smoothstep(0.,.5,x)*smoothstep(1.,.7,x);if(o<.004||ez(p)<vz)discard;gl_FragColor=vec4(mix(rc,rc2,step(.62,hs))*o*(hs<.34?1.1:.7)*ek,0.);}`,
          {},
          { rd: { value: new T.Vector4(0, 1, 0, 0) }, rk: { value: 0 }, ro: { value: 0 }, rc: { value: new T.Vector3(1, 1, 1) }, rc2: { value: new T.Vector3(1, 1, 1) } },
        ),
      ),
      30,
    );
  }
  rush(k, c, vx, vz, dt, c2 = c) {
    const u = this.rl.material.uniforms,
      v = Math.hypot(vx, vz);
    u.rk.value += (k - u.rk.value) * Math.min(1, dt * 5);
    this.rl.visible = u.rk.value > 0.01 && v > 5;
    if (!this.rl.visible) return;
    u.rd.value.set(vx / v, vz / v, v, 0);
    u.ro.value = (u.ro.value + v * dt * 0.55) % 6200;
    u.rc.value.set(...c);
    u.rc2.value.set(...c2);
  }

  // начало нового шага игры: то, что рисуется на один кадр, собирается заново
  clear() {
    this.ll.length = this.dl.length = this.wl.length = 0;
    this.nr = 0;
  }
  reset() {
    this.clear();
    for (const L of [this.sp, this.lm, this.rg, this.sk, this.bo]) for (const e of L) e.l = 0;
    this.act.length = this.kq.length = 0;
    this.kb.array.fill(0);
    this.kT = -9;
    send(this.kb, NK * 16);
  }
  drawSprites(cam) {
    const F = this.sb.array,
      E = cam.matrixWorldInverse.elements,
      B = this.bk;
    let n = 0;
    const W = cam.matrixWorld.elements,
      fo = this.show ? this.foc : null;
    let fx = 0,
      fy = 0,
      fz = 0,
      fl = 0;
    if (fo) {
      fx = fo[0] - W[12];
      fy = fo[1] + 0.5 - W[13];
      fz = fo[2] - W[14];
      fl = Math.hypot(fx, fy, fz) || 1;
      fx /= fl;
      fy /= fl;
      fz /= fl;
    }
    for (const b of B) b.length = 0;
    for (const p of this.act) {
      if (p.l <= 0) continue;
      const D = -(E[2] * p.x + E[6] * p.y + E[10] * p.z + E[14]);
      if (D < 0.2 - p.s || D > 320 || (p.k < 2 && p.sd > this.thin)) continue;
      // порядок от дальних к ближним: корзины по глубине, внутри корзины порядок не важен. Свечение всегда поверх дыма той же глубины
      B[95 - Math.min(95, (Math.log2(1 + Math.max(0, D - (p.k > 4 ? 0.8 : 0))) * 11.4) | 0)].push(p);
    }
    for (const b of B)
      for (const p of b) {
        if (n >= NS) break;
        const o = n++ * 16,
          u = 1 - p.l / p.L,
          c = p.c;
        let a = p.a,
          f = 0,
          w = p.h;
        if (p.k < 2) {
          f = (p.sd * 64 + p.fr * 17) % 64;
          a *= Math.min(1, u * 11) * (1 - u * u);
          w = p.h * u * 0.9;
        } else if (p.k < 4) {
          f = (1 - (1 - u) ** 1.45) * 23.9;
          a *= this.show ? Math.min(1, (1 - u) * 1.45) ** 1.6 : Math.min(1, (1 - u) * 2.6); // на показе гибели хвост дыма не прячет машину
          w = p.h * (1 - 0.35 * u);
        } else if (p.k === 4) {
          f = (p.sd * 64 + p.fr * 32) % 64;
          a *= Math.min(1, u * 8) * Math.min(1, p.l * 3.2);
        } else {
          f = u;
          if (p.m === 0) a *= (1 - u) * (1 - u);
          else if (p.m === 1) a *= 1 - u;
          w = p.k === 5 ? p.h : p.sd;
        }
        if (!this.show && p.k < 5) {
          // дорога должна читаться: клуб, который закрывает середину кадра, после первой вспышки становится прозрачнее
          const D = Math.max(1, -(E[2] * p.x + E[6] * p.y + E[10] * p.z + E[14])),
            k = p.s / D - 0.1;
          if (k > 0) {
            const X = Math.max(0, Math.abs(E[0] * p.x + E[4] * p.y + E[8] * p.z + E[12]) / D - (k + 0.1) * 0.6);
            if (X < 0.3) a *= 1 - (p.k < 2 ? 0.62 : 0.5) * Math.min(1, k * 4.5) * (1 - X / 0.3) * Math.min(1, Math.max(0, p.L - p.l - 0.07) / 0.16);
          }
        }
        if (fo && p.k < 5) {
          // первые мгновения взрыв закрывает всё, потом в дыму открывается окно на машину
          const X = p.x - W[12],
            Y = p.y - W[13],
            Z = p.z - W[14],
            t = X * fx + Y * fy + Z * fz;
          if (t < fl + 0.8) {
            const rr = p.s * 0.55 + 1.7,
              h = Math.sqrt(Math.max(0, X * X + Y * Y + Z * Z - t * t)) / rr;
            if (h < 1) a *= 1 - 0.88 * Math.min(1, (p.L - p.l) / 0.2) * Math.min(1, (1 - h) * 2.2);
          }
        }
        F[o] = p.x;
        F[o + 1] = p.y;
        F[o + 2] = p.z;
        F[o + 3] = p.k === 7 ? p.s * (0.15 + 0.85 * (1 - (1 - u) ** 2.4)) : p.s;
        F[o + 4] = p.k;
        F[o + 5] = f;
        F[o + 6] = p.r;
        F[o + 7] = a;
        F[o + 8] = c ? c[0] : 0;
        F[o + 9] = c ? c[1] : 0;
        F[o + 10] = c ? c[2] : 0;
        F[o + 11] = w;
        F[o + 12] = 0;
        F[o + 13] = p.fx;
        F[o + 14] = p.nr > 6 ? p.nr * (this.show && p.k < 2 ? 0.8 : this.nk) : this.show && p.k > 4 ? Math.max(p.nr, 9) : p.nr;
        F[o + 15] = p.sf;
      }
    this.sm.geometry.instanceCount = n;
    this.sm.visible = n > 0;
    if (n) send(this.sb, n * 16);
    return n;
  }
  // наш буфер цвета: та же картинка кадра, но без глубины, чтобы глубину можно было читать
  bind(rt) {
    if (this.rt === rt && this.w === rt.width && this.h === rt.height) return true;
    const r = this.r,
      gl = r.getContext(),
      tx = r.properties.get(rt.texture).__webglTexture,
      fb = r.properties.get(rt).__webglFramebuffer;
    if (!tx || !fb) return false;
    this.fb && gl.deleteFramebuffer(this.fb);
    this.copy?.dispose();
    this.half?.dispose();
    const o = { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false };
    this.copy = new T.WebGLRenderTarget(rt.width, rt.height, o);
    r.initRenderTarget(this.copy);
    this.half = new T.WebGLRenderTarget(Math.max(2, rt.width >> 1), Math.max(2, rt.height >> 1), o);
    this.lc.material.uniforms.lit.value = this.half.texture;
    this.to = new T.WebGLRenderTarget(rt.width, rt.height, o);
    this.fb = gl.createFramebuffer();
    r.state.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
    r.setRenderTargetFramebuffer(this.to, this.fb);
    this.rt = rt;
    this.w = rt.width;
    this.h = rt.height;
    this.src = fb;
    return true;
  }
  render(cam) {
    if (!this.on) return;
    const r = this.r,
      rt = this.post.rt,
      S = this.S,
      U = this.U;
    if (!this.bind(rt)) return;
    S.dep.value = rt.depthTexture;
    S.scn.value = this.copy.texture;
    S.rs.value.set(1 / rt.width, 1 / rt.height);
    S.nf.value.set(cam.near, cam.far);
    const P = cam.projectionMatrix.elements;
    S.pj.value.set(P[0], P[5]);
    S.pxk.value = (rt.height * P[5]) / 2;
    S.iV.value.copy(cam.matrixWorld);
    S.eye.value.setFromMatrixPosition(cam.matrixWorld);
    // свет на дыме тот же, что задан для времени суток: часть приходит со всех сторон, часть только на светлый бок клуба
    const q = U.smk.value,
      nt = U.night.value;
    S.amb.value.copy(q).multiplyScalar(0.5 + 0.25 * nt);
    S.sunC.value.copy(q).multiplyScalar(0.92 - 0.3 * nt);
    S.ek.value = (1 - 0.3 * nt) * (this.show ? 0.8 : 1);
    S.kn.value = this.show ? 2.4 : 1;
    S.lk.value = this.show ? 0.45 : 1;
    const a = this.drawLights(cam),
      b = this.drawDistort(cam);
    this.drawSprites(cam);
    this.flushSparks();
    this.km.visible = this.kT > U.time.value;
    this.km.geometry.instanceCount = NK;
    this.pre?.(cam);
    this.rm.visible = this.nr > 1;
    if (this.nr > 1) {
      this.rm.geometry.setDrawRange(0, (this.nr - 1) * 6);
      send(this.rb, this.nr * 32);
    }
    if (a || b || this.need) {
      const gl = r.getContext();
      r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, this.src);
      r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, r.properties.get(this.copy).__webglFramebuffer);
      gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    }
    const ac = r.autoClear;
    if (a) {
      r.getClearColor(this.cc);
      const k = r.getClearAlpha();
      r.setClearColor(0, 0);
      r.autoClear = true;
      r.setRenderTarget(this.half);
      r.render(this.ls, cam);
      r.setClearColor(this.cc, k);
    }
    r.autoClear = false;
    r.setRenderTarget(this.to);
    r.render(this.scene, cam);
    r.autoClear = ac;
  }
  // на загрузке: собираем шейдеры и отдаём картинки видеокарте, чтобы первый выстрел не дёрнул кадр.
  // scene мир игры, more предметы, которые впервые покажутся посреди боя: обломки, пятно гари, пламя, огни машин
  warm(cam, scene, more = []) {
    const r = this.r,
      L = [...this.scene.children, this.lt, ...more],
      v = L.map(o => [o, o.visible, o.frustumCulled, o.geometry.instanceCount, o.count]);
    for (const [o, , , n, c] of v) {
      o.visible = true;
      o.frustumCulled = false;
      if (n === 0) o.geometry.instanceCount = 1;
      if (c === 0) o.count = 1;
    }
    // отлетевшая деталь бросает тень: у обычного и у повторённого предмета свои теневые шейдеры
    const box = new T.Mesh(new T.BoxGeometry(0.01, 0.01, 0.01), more.find(o => !o.isInstancedMesh && o.material?.isMeshBasicMaterial)?.material || new T.MeshBasicMaterial()); // свой материал не нужен: важна только тень
    box.castShadow = box.receiveShadow = true;
    box.frustumCulled = false;
    box.layers.set(1);
    box.position.copy(cam.position);
    box.updateMatrixWorld();
    // рисуем только эти предметы, а не весь город: лампы те же, поэтому программы получаются ровно те, что нужны в гонке
    const ch = scene.children;
    scene.children = [...ch.filter(o => o.isLight), ...more, box];
    const rt = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType }),
      ac = r.autoClear,
      sh = r.shadowMap.needsUpdate;
    this.S.dep.value = this.S.scn.value = this.lc.material.uniforms.lit.value = this.S.nse.value;
    r.setRenderTarget(rt);
    r.shadowMap.needsUpdate = true;
    r.render(scene, cam);
    r.shadowMap.needsUpdate = sh;
    r.autoClear = false;
    r.render(this.ls, cam);
    r.render(this.scene, cam);
    r.autoClear = ac;
    r.setRenderTarget(null);
    rt.dispose();
    scene.children = ch;
    box.geometry.dispose();
    for (const [o, q, f, n, c] of v) {
      o.visible = q;
      o.frustumCulled = f;
      if (n === 0) o.geometry.instanceCount = 0;
      if (c === 0) o.count = 0;
    }
  }
}
