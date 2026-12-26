// Светящаяся часть приборов: плитки способностей, крылья нитро и здоровья, прицел, попадания, предупреждения, искры.
// Рисуется видеокартой одним вызовом поверх готового кадра, в полном разрешении экрана. Вид: docs/ui-fire.md, где что стоит: hud.js
import * as T from 'three';
export const K = { TILE: 0, ART: 1, EMPTY: 2, TUBE: 3, LOCK: 4, BURST: 5, ARROWS: 6, GLOW: 7, EDGE: 8, SPARK: 9, STAR: 10 };
const MAX = 220,
  NA = 5;
const VS = `precision highp float;
in vec2 position;in vec4 a0,a1,a2,a3,a4;uniform vec2 res;out vec2 p;flat out vec4 col,k,ex;flat out vec2 hs;flat out float sd;
void main(){p=position*2.;hs=a0.zw;col=a1;k=a2;sd=a3.w;ex=a4;vec2 q=p*a0.zw;float s=sin(a3.x),c=cos(a3.x);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
 /* наклон плитки: y вверх экрана отрицательный, дальний край меньше */
 vec3 v=vec3(q,0.);float sx=sin(a3.y),cx=cos(a3.y),sy=sin(a3.z),cy=cos(a3.z);v=vec3(v.x,v.y*cx,-v.y*sx);v=vec3(v.x*cy+v.z*sy,v.y,-v.x*sy+v.z*cy);
 float w=1.+v.z/(res.y*.62);vec2 o=a0.xy/res*2.-1.;o.y=-o.y;vec2 e=v.xy/res*2.;e.y=-e.y;gl_Position=vec4((o*1.+e/w)*w,0.,w);p.y=p.y;}`;
const FS = `precision highp float;precision highp int;
in vec2 p;flat in vec4 col,k,ex;flat in vec2 hs;flat in float sd;uniform sampler2D atlas;uniform vec4 grid;uniform float t;uniform vec2 res;out vec4 O;
float h1(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float rb(vec2 q,vec2 b,float r){q=abs(q)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec4 fr(float f,vec2 uv){float c=mod(f,grid.x),r=floor(f/grid.x);vec2 m=vec2(.5)/grid.zw;return texture(atlas,(vec2(c,r)+clamp(uv,m,1.-m))/grid.xy);}
void main(){int ty=int(k.x+.5);vec3 C=col.rgb,W=vec3(1.);float al=col.a;vec4 o=vec4(0.);
if(ty==0){/* плитка: p1 горит, p2 вспышка, p3 растворение */
 vec2 q=p*1.62;float aa=fwidth(q.x)*1.2;float d=rb(q,vec2(1.),.26);float on=k.y,fl=k.z;
 float n=vn(q*1.7+vec2(t*.35+sd,-t*.55)),n2=vn(q*3.1-vec2(t*.6,t*.25+sd));float en=smoothstep(.35,.95,n*.6+n2*.5);
 float in_=smoothstep(aa,-aa,d);
 vec3 g=mix(C*.10,C*.42,smoothstep(-1.,1.05,q.y+.25*q.x));g+=C*(.40+.5*on)*exp(-dot(q-vec2(0.,1.2),q-vec2(0.,1.2))*1.5);g+=C*en*(.10+.36*on);
 /* чёткий диагональный срез света, как на гранёном стекле */ float fc=q.x*.62+q.y;g+=mix(C,W,.5)*(.10+.12*on)*smoothstep(aa*2.,-aa*2.,fc+.42);
 float sh=fract(t*.23+sd*.37)*7.-2.2;g+=(C*.6+.4)*smoothstep(.20,.17,abs(q.x*.8+q.y*.55-sh))*(.22+.40*on);
 float rim=exp(-abs(d)*22.);g+=mix(C,W,.35)*rim*(.35+.55*on);
 float ln=smoothstep(.042+aa,.030-aa,abs(d+.026));vec3 lc=mix(mix(C,W,.85),mix(C,W,.25),smoothstep(-.9,.8,q.y-q.x*.4));
 /* искорки в стекле */ vec2 sc=q*7.+sd;vec2 si=floor(sc);float sr=h1(si);float tw=pow(max(0.,sin(t*(2.+4.*sr)+sr*40.)),14.);vec2 sf=fract(sc)-.5-(vec2(h1(si+3.),h1(si+7.))-.5)*.6;float st=tw*step(.72,sr)*(exp(-abs(sf.x)*26.)*exp(-abs(sf.y)*7.)+exp(-abs(sf.y)*26.)*exp(-abs(sf.x)*7.));g+=W*st*(.6+on)*1.4;
 g+=mix(C,W,.6)*fl*1.3;
 float A=in_*mix(.62,.80,on);o=vec4(g*in_,A);o.rgb=mix(o.rgb,lc*(.8+.35*on),ln*.92);o.a=max(o.a,ln*.92);
 float gw=exp(-max(d,0.)*4.6)*(1.-in_)*(.16+.62*on+fl*.8);gw*=smoothstep(.62,.30,max(d,0.));o.rgb+=C*gw;
 if(k.w>0.){float dn=vn(q*4.+sd*9.)*.7+vn(q*11.)*.3;float e=smoothstep(k.w*1.15-.10,k.w*1.15,dn+.02);float hot=smoothstep(.16,.0,abs(dn-k.w*1.15))*step(.01,k.w)*in_;o*=e;o.rgb+=mix(C,W,.5)*hot*1.4;}
}else if(ty==1){/* живая эмблема: ex.x кадр, ex.y строка, ex.z вспышка */
 vec2 uv=p*.5+.5;float n=grid.x,f=ex.x;float a=floor(f),b=mod(a+1.,n);vec4 c=mix(fr(ex.y*n+mod(a,n),uv),fr(ex.y*n+b,uv),fract(f));
 o=c;o.rgb+=c.a*mix(C,W,.7)*ex.z;o.rgb+=c.rgb*k.y;
}else if(ty==2){/* пустое место: только тонкая светящаяся черта понизу, рамок нет */
 vec2 q=p*1.3;float aa=fwidth(q.y)*1.2;float w=smoothstep(1.02,.55,abs(q.x));float d=abs(q.y-.95);float ln=smoothstep(.030+aa,.030-aa,d)*w;float gw=exp(-d*9.)*w;float up=exp(-max(.95-q.y,0.)*2.6)*step(q.y,.95)*w;
 o=vec4(mix(C,W,.55)*ln*.75+C*gw*.42+C*up*.10,ln*.6);
}else if(ty==3){/* крыло: у середины экрана толстое, к концу сходит на нет, низ ровный. sd<0 зеркально. k.y сколько есть, k.z сколько было, k.w жжём (0..1); ex.x 0 нитро 1 здоровье, ex.y вспышка, ex.z мигает, ex.w порог двойного или щит */
 float R=hs.x/hs.y;vec2 q=vec2(p.x*R*(sd<0.?-1.:1.),p.y);float sl=.62,L=R-1.9,X=q.x+q.y*sl,aa=1.4/hs.y;float u=(X+L)/(2.*L),uc=clamp(u,0.,1.);
 float tk=ex.x>.5?.40:.44,th=mix(tk,tk*.42,uc*(.35+.65*uc)),y=q.y-(.44-th);
 float in_=smoothstep(aa,-aa,abs(y)-th)*smoothstep(aa,-aa,abs(X)-L);float v=k.y;float bl=mix(1.,.45+.55*step(0.,sin(t*13.)),ex.z);float yn=y/th;
 float bk=in_*mix(.62,.34,uc);vec3 g=vec3(.03,.02,.075)*in_;float fill=smoothstep(aa,-aa,(u-v)*2.*L)*in_;vec3 f;
 if(ex.x<.5){/* пурпурное топливо: потоки бегут к горящему краю */
  float s1=vn(vec2(q.x*.55-t*(1.6+7.*k.w),q.y*5.+3.)),s2=vn(vec2(q.x*1.6-t*(3.+13.*k.w),q.y*9.));float r=u/max(v,.001),hd=smoothstep(.55,1.,r);
  f=mix(vec3(.30,.07,1.),vec3(.95,.14,.98),smoothstep(0.,1.,r));f*=.76+.5*s1;f+=vec3(1.,.55,1.)*pow(s2,2.)*(.18+.9*k.w)*hd;
  /* белое ядро, как у линии на карте */ f+=vec3(1.,.86,1.)*exp(-pow((yn+.15)*3.1,2.))*(.34+.4*k.w)*smoothstep(0.,.5,r);
 }else{float c=fract(uc*10.),c2=smoothstep(.0,.05,c)*smoothstep(1.,.95,c);f=C*(.80+.20*c2);f+=mix(C,W,.45)*exp(-pow((yn+.2)*3.1,2.))*.34;fill*=mix(.10,1.,c2);bk*=mix(.45,1.,c2);}
 float lost=smoothstep(aa,-aa,(u-k.z)*2.*L)*in_*(1.-smoothstep(aa,-aa,(u-v)*2.*L));g=mix(g,vec3(1.,.93,.95),lost*.92);bk=max(bk,lost*.92);g=mix(g,f,fill);bk=max(bk,fill*.97);g+=W*ex.y*fill*.8;
 o=vec4(g,bk)*bl;
 /* мягкий свет вокруг полного */ {float d=max(abs(y)-th,0.);float e=exp(-d*(3.4))*smoothstep(-.6,.4,X+L)*smoothstep(.9,-.5,(u-v)*2.*L)*(1.-in_);vec3 gc=ex.x<.5?mix(vec3(.36,.08,1.),vec3(.85,.2,1.),clamp(u/max(v,.001),0.,1.)):C;o.rgb+=gc*e*(.22+.4*k.w+.5*ex.y)*bl;}
 /* край: белое пламя, при нитро рвётся вперёд */ if(ex.x<.5&&v>.004){float hx=X-(v*2.-1.)*L;float n=vn(vec2(q.x*3.-t*16.,q.y*6.+t*3.))*.6+vn(vec2(q.x*7.-t*30.,q.y*11.))*.4;float ln=mix(.30,1.9,k.w);float w=th*mix(.9,1.5,k.w);
  float fw=exp(-pow(y/(w*(1.-.55*clamp(hx/ln,0.,1.))),2.)*1.5)*smoothstep(ln*(.35+.9*n),0.,hx)*smoothstep(-.9-.6*k.w,.0,hx);float hot=exp(-abs(hx)*mix(9.,3.4,k.w))*exp(-pow(y/(w*1.1),2.)*1.6);
  o.rgb+=(vec3(.95,.25,1.)*fw*(.5+.9*k.w)+W*hot*(.55+.75*k.w))*bl;o.rgb+=vec3(.8,.2,1.)*exp(-length(vec2(hx*.55,y*1.2))*2.6)*(.22+.55*k.w)*bl;o.a=max(o.a,clamp(fw*.5+hot*.6,0.,1.)*bl);}
 /* тонкая кромка, к концу гаснет */ float ed=smoothstep(aa*1.6,0.,abs(abs(y)-th-.04))*smoothstep(aa,-aa,abs(X)-L)*mix(.42,.10,uc);o=mix(o,vec4(vec3(.86,.78,1.)*.6,.6),ed);
 if(ex.x<.5){float m=smoothstep(aa*1.5,0.,abs((u-ex.w)*2.*L))*step(abs(y),th+.04);o=mix(o,vec4(1.),m*.8);}
 else if(ex.w>0.){/* щит: голубая линия поверх, короче с каждой секундой */ float d=abs(abs(y)-th-.10),m=smoothstep(aa,-aa,(u-ex.w)*2.*L)*smoothstep(aa,-aa,abs(X)-L-.1);o.rgb+=vec3(.45,.85,1.)*exp(-d*7.)*m*.7+W*smoothstep(.05+aa,.05-aa,d)*m*.8;o.a=max(o.a,smoothstep(.05+aa,.05-aa,d)*m*.8);}
}else if(ty==4){/* прицел: k.y захват 0..1, k.z вспышка, ex.x длина уголка */
 float mn=min(hs.x,hs.y);vec2 q=p*hs/mn,b=hs/mn-.34;float d=rb(q,b,.10);float aa=1.3/mn;vec2 c=abs(q)-(b-ex.x);float m=smoothstep(.0,.10,min(c.x,c.y)+.0);
 float w=.020+.018*k.y;float ln=smoothstep(w+aa,w-aa,abs(d))*m;float gw=exp(-abs(d)*(13.-4.*k.y))*m;o=vec4(mix(C,W,.55+.35*k.z)*ln,ln)+vec4(C*gw*(.42+.5*k.z+.22*k.y),0.);
 float sc=smoothstep(.0,-.06,d)*k.y;o.rgb+=C*sc*(.05+.16*k.z);
}else if(ty==5){/* попал: волна плитки. k.y ход 0..1, k.z сила */
 float u=k.y,s=mix(.16,.86,1.-pow(1.-u,3.));float d=rb(p,vec2(s),s*.24);float w=mix(.085,.012,u);float f=pow(1.-u,1.4);float aa=fwidth(p.x);
 float ln=smoothstep(w+aa,w*.4,abs(d));o.rgb+=mix(C,W,.55*(1.-u))*ln*f*1.25+C*exp(-abs(d)*(9.+14.*u))*f*.75;o.rgb+=mix(C,W,.4)*exp(-dot(p,p)*(8.+30.*u))*pow(1.-u,3.)*1.2*k.z;
 float a=atan(p.y,p.x),r=length(p);float ry=pow(max(0.,sin(a*6.+sd*9.)*.5+.5*sin(a*11.-sd*4.)),6.);o.rgb+=mix(C,W,.4)*ry*smoothstep(s+.02,s-.32,r)*smoothstep(.10,.3,r)*f*f*.9*k.z;
}else if(ty==6){/* стрелки к машине: k.y близость */
 vec2 q=vec2(p.x*hs.x/hs.y,p.y);for(int i=0;i<3;i++){float ph=fract(t*(1.1+2.2*k.y)-float(i)*.333);float X=mix(-1.5,1.5,ph);vec2 z=q-vec2(X,0.);float d=abs(z.x+abs(z.y)*.72-.2)-.115;d=max(d,abs(z.y)-.56);float a=sin(ph*3.1416);float m=smoothstep(.05,-.03,d);o.rgb+=(mix(C,W,.45)*m+C*exp(-max(d,0.)*8.)*.42)*a;}
}else if(ty==7){float d=dot(p,p);o.rgb=C*exp(-d*3.6)*smoothstep(1.,.55,d)*k.y;
}else if(ty==8){/* край экрана наливается цветом: k.y угол, k.z ширина, ex.x все края */
 vec2 q=p;vec2 dr=vec2(sin(k.y),-cos(k.y));float e=max(abs(q.x)-.0,abs(q.y));float ed=smoothstep(.52,1.06,max(abs(q.x),abs(q.y)*1.02))*1.;ed=max(smoothstep(.62,1.05,abs(q.x)),smoothstep(.58,1.05,abs(q.y)));float dn=dot(normalize(q+1e-4),dr);float m=mix(smoothstep(cos(k.z),1.,dn),1.,ex.x);float n=.72+.45*vn(q*5.+t*1.7);o.rgb=C*ed*ed*m*n*1.15;o.a=ed*ed*m*.20;
}else if(ty==10){/* звёздочка */ vec2 q=abs(p);float s=exp(-q.x*22.)*exp(-q.y*4.2)+exp(-q.y*22.)*exp(-q.x*4.2);float c=exp(-dot(p,p)*26.);o.rgb=(mix(C,W,.75)*s*1.1+W*c+C*exp(-dot(p,p)*7.)*.45)*smoothstep(1.,.5,length(p));
}else{/* искра */ float d=length(vec2(p.x,p.y));float c=exp(-p.y*p.y*9.)*smoothstep(1.,.1,abs(p.x));o.rgb=(mix(C,W,.65)*c*c+C*c*.5)*1.2;}
o*=al;O=o;}`;

export class HudGL {
  constructor(r) {
    this.r = r;
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = new T.InstancedInterleavedBuffer(new Float32Array(MAX * NA * 4), NA * 4);
    this.buf.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < NA; i++) g.setAttribute('a' + i, new T.InterleavedBufferAttribute(this.buf, 4, i * 4));
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1);
    this.g = g;
    this.u = { res: { value: new T.Vector2(1, 1) }, t: { value: 0 }, atlas: { value: null }, grid: { value: new T.Vector4(1, 1, 1, 1) } };
    this.m = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      vertexShader: VS,
      fragmentShader: FS,
      uniforms: this.u,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      premultipliedAlpha: true,
      toneMapped: false,
    });
    this.o = new T.Mesh(g, this.m);
    this.o.frustumCulled = false;
    this.s = new T.Scene();
    this.s.matrixWorldAutoUpdate = false;
    this.s.add(this.o);
    this.cam = new T.Camera();
    this.n = 0;
    this.P = []; // искры: x, y, vx, vy, l, L, s, c, g
  }
  // лента эмблем: cols кадров в строке, rows строк. До её загрузки стоят простые знаки
  atlas(img, cols, rows) {
    const t = new T.Texture(img);
    t.premultiplyAlpha = true;
    t.flipY = false;
    t.colorSpace = T.NoColorSpace;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.anisotropy = 2;
    t.needsUpdate = true;
    this.r.initTexture(t);
    this.u.atlas.value?.dispose();
    this.u.atlas.value = t;
    this.u.grid.value.set(cols, rows, img.width / cols, img.height / rows);
    this.cols = cols;
    this.rows = rows;
    this.on?.(t, cols, rows);
  }
  begin(W, H, dt) {
    this.n = 0;
    this.u.res.value.set(W, H);
    this.u.t.value = (this.u.t.value + dt) % 1000;
  }
  // x, y середина в точках экрана, w, h размер целиком, C цвет [0..1], a прозрачность, type и три числа, поворот и наклоны, четыре запасных
  add(type, x, y, w, h, C, a, k1 = 0, k2 = 0, k3 = 0, rz = 0, rx = 0, ry = 0, sd = 0, e0 = 0, e1 = 0, e2 = 0, e3 = 0) {
    if (this.n >= MAX || a <= 0.003) return;
    const A = this.buf.array;
    let i = this.n++ * NA * 4;
    A[i++] = x;
    A[i++] = y;
    A[i++] = w / 2;
    A[i++] = h / 2;
    A[i++] = C[0];
    A[i++] = C[1];
    A[i++] = C[2];
    A[i++] = a;
    A[i++] = type;
    A[i++] = k1;
    A[i++] = k2;
    A[i++] = k3;
    A[i++] = rz;
    A[i++] = rx;
    A[i++] = ry;
    A[i++] = sd;
    A[i++] = e0;
    A[i++] = e1;
    A[i++] = e2;
    A[i] = e3;
  }
  // горсть искр из точки: v скорость, up подъём, w разброс места
  sparks(x, y, C, n, v, up = 0, w = 0, L = 0.6, s = 1) {
    for (let i = 0; i < n && this.P.length < 110; i++) {
      const a = Math.random() * 6.283,
        q = v * (0.25 + Math.random() * 0.75);
      this.P.push({ x: x + (Math.random() - 0.5) * w, y: y + (Math.random() - 0.5) * w, vx: Math.cos(a) * q, vy: Math.sin(a) * q - up, l: L * (0.5 + Math.random() * 0.5), L, s: s * (0.6 + Math.random() * 0.8), c: C });
    }
  }
  flySparks(dt, u) {
    const P = this.P;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      if ((p.l -= dt) <= 0) {
        P[i] = P[P.length - 1];
        P.pop();
        continue;
      }
      p.vx *= 1 - 1.6 * dt;
      p.vy += 38 * u * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const v = Math.hypot(p.vx, p.vy),
        k = Math.min(1, (p.l / p.L) * 1.8);
      this.add(K.SPARK, p.x, p.y, (0.7 + Math.min(3.2, v / (13 * u))) * u * p.s, 0.55 * u * p.s, p.c, k, 0, 0, 0, Math.atan2(p.vy, p.vx));
    }
  }
  draw() {
    if (!this.n || !this.u.atlas.value) return;
    const r = this.r,
      ac = r.autoClear;
    this.g.instanceCount = this.n;
    this.buf.clearUpdateRanges();
    this.buf.addUpdateRange(0, this.n * NA * 4);
    this.buf.needsUpdate = true;
    r.autoClear = false;
    r.setRenderTarget(null);
    r.render(this.s, this.cam);
    r.autoClear = ac;
  }
}
