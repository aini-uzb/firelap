// Нитро, выхлоп и занос. Три своих предмета в слое эффектов (fxl.js), по одному вызову на все машины сразу:
// 1. струя: настоящий объём огня, луч глаза идёт сквозь неё шагами. Рождается ровно на срезе каждой трубы;
// 2. блеск на кузове: место и излом кузова берём из глубины кадра, поэтому линии ложатся точно по форме любой машины;
// 3. ленты: пучки тонких чётких линий, повторяют путь машины.
// Всё собирается перед самой отрисовкой слоя (pre), когда кузов уже стоит на месте: огонь не отстаёт от труб ни на кадр.
import * as T from 'three';
import { GL } from './fxl.js';

// срез труб у настоящих машин: радиус, поправка по высоте и вдоль. Место самих труб лежит в carreal.js
const LIP = {
  C: [0.046, 0, 0],
  G: [0.05, 0, 0],
  A: [0.042, 0, 0],
  W: [0.062, 0, 0],
  X: [0.06, 0, 0],
  L: [0.042, 0, 0],
};
// цвета: обычное нитро синее с рыжими языками, двойное пурпурное
export const NC = {
  1: [
    [0.1, 0.5, 2.1],
    [0.35, 1.25, 2.2],
  ],
  2: [
    [1.9, 0.1, 1.55],
    [1.0, 0.16, 2.3],
  ],
};
// лента заноса по ступеням рывка
const DC = [
  null,
  [
    [1.5, 0.85, 0.32],
    [1.7, 1.25, 0.7],
  ],
  [
    [0.16, 0.7, 2.2],
    [0.4, 1.25, 2.2],
  ],
  [
    [2.3, 0.62, 0.06],
    [2.3, 1.2, 0.2],
  ],
  [
    [1.7, 0.14, 2.0],
    [0.8, 0.2, 2.4],
  ],
];
const NJ = 40, // струй
  NB = 9, // машин с блеском
  NP = 900, // точек лент
  HS = 34; // точек пути у машины
const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => ((x = cl((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x));

export class Nitro {
  constructor(L, U, hk) {
    this.L = L;
    this.U = U;
    this.hk = hk;
    this.hot = 0; // горит ли хоть одна струя: в меню слой эффектов включается только ради неё
    this.jets();
    this.gloss();
    this.ribbons();
    for (const m of [this.jm, this.gm, this.rm]) m.geometry.boundingSphere = new T.Sphere(new T.Vector3(), 1e5); // рисуются всегда, размер считать незачем
    L.pre = cam => this.pre(cam);
  }
  quadBuf(g, n, names, inst) {
    const a = new Float32Array(n * names.length * 4),
      b = inst ? new T.InstancedInterleavedBuffer(a, names.length * 4) : new T.InterleavedBuffer(a, names.length * 4);
    b.setUsage(T.DynamicDrawUsage);
    names.forEach((k, i) => g.setAttribute(k, new T.InterleavedBufferAttribute(b, 4, i * 4)));
    return b;
  }

  // ---------- струя
  jets() {
    const g = new T.InstancedBufferGeometry(),
      b = new T.BoxGeometry(2, 2, 1).translate(0, 0, 0.5);
    g.index = b.index;
    g.setAttribute('position', b.attributes.position);
    this.jb = this.quadBuf(g, NJ, ['a', 'b', 'c', 'd', 'e'], true);
    g.instanceCount = 0;
    // a срез и длина, b направление и радиус трубы, c сила, синее, пурпурное, зерно, d снос назад и шаги, e свой цвет пламени
    this.jm = this.L.put(
      new T.Mesh(
        g,
        new T.ShaderMaterial({
          ...this.look(),
          side: T.BackSide,
          uniforms: { ...this.L.S },
          vertexShader:
            GL +
            `attribute vec4 a,b,c,d,e;varying vec3 W;flat varying vec4 A,D,K,M,C;flat varying vec3 X,Y;
void main(){A=a;D=b;K=c;C=e;X=normalize(cross(vec3(.013,1.,0.),b.xyz));Y=cross(b.xyz,X);M=vec4(dot(d.xyz,X),dot(d.xyz,Y),d.w,b.w*(2.8+c.x*2.6)+length(d.xyz));float z=position.z,h=mix(b.w*3.2,M.w,z);
 W=a.xyz+b.xyz*(z*(a.w+.1)-.05)+(X*position.x+Y*position.y)*h;if(z>.5)W+=d.xyz*.5;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);if(c.x<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
          fragmentShader:
            GL +
            `varying vec3 W;flat varying vec4 A,D,K,M,C;flat varying vec3 X,Y;
void main(){vec2 sc=gl_FragCoord.xy*rs;vec3 w=normalize(W-eye);float Z=ez(sc),far=Z/max(.05,-dot(w,iV[2].xyz)),L=A.w,r0=D.w;
 vec3 o=eye-A.xyz,p=vec3(dot(o,X),dot(o,Y),dot(o,D.xyz)),d=vec3(dot(w,X),dot(w,Y),dot(w,D.xyz));
 // луч внутри конуса вокруг струи
 float R0=r0*3.,k=(M.w-R0)/L,rz=R0+k*p.z,a=dot(d.xy,d.xy)-k*k*d.z*d.z,b=dot(p.xy,d.xy)-k*d.z*rz,c=dot(p.xy,p.xy)-rz*rz,h=b*b-a*c,t0=.02,t1=far+.03;
 if(a>1e-4){if(h<0.)discard;h=sqrt(h);t0=max(t0,(-b-h)/a);t1=min(t1,(-b+h)/a);}
 float dz=abs(d.z)<1e-4?1e-4:d.z,s0=(-.04-p.z)/dz,s1=(L-p.z)/dz;t0=max(t0,min(s0,s1));t1=min(t1,max(s0,s1));if(t1<=t0)discard;
 float pw=K.x,nb=K.y,nv=K.z,sd=K.w,N=M.z,st=(t1-t0)/N,q=st/r0,ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float cell=r0*3.9,T1=t*6.2+sd,al=0.;vec3 col=vec3(0.);
 // цвета ступени: середина, края, хвост
 vec3 c0=mix(vec3(1.,.36,.05),mix(vec3(.07,.30,1.),vec3(1.,.07,.86),nv),nb),c1=mix(vec3(1.,.10,.008),mix(vec3(.10,.62,1.),vec3(1.,.20,.70),nv),nb),c2=mix(vec3(.9,.06,.004),mix(vec3(1.,.38,.05),vec3(.42,.07,1.),nv),nb);
 if(C.w>.5){vec3 u=C.rgb/max(C.r,max(C.g,C.b));c0=mix(c0,u*u,.85-.35*nv);c1=mix(c1,u,.8-.35*nv);c2=mix(c2,u*u*u,.7-.35*nv);}
 for(float i=0.;i<N;i++){vec3 e=p+d*(t0+(i+.44+.12*ig)*st);float s=max(e.z,0.),u=s/L;if(u>1.)continue;vec2 g=(e.xy-M.xy*u*u)/r0;
  float n1=textureLod(nse,vec2(s*.36-T1*.52,g.x*.085+sd),0.).r-.5,n2=textureLod(nse,vec2(s*.80-T1*.93,g.y*.125+sd*.7),0.).g-.5,n=n1+n2*.75;
  g+=vec2(n1,n2)*u*mix(2.2,2.8,1.-nb);float r=length(g);
  // оболочка: у трубы ровная, к хвосту рвётся на языки
  float W1=(1.05+mix(2.3,1.75+.7*nv,nb)*pow(u,.55))*pow(max(1.-u,0.),mix(.75,.42,nb))+n*(.5+3.4*u);
  float sh=smoothstep(W1,W1-(.22+.55*u),r);float er=smoothstep(u*1.25-.62,u*1.25-.28,n*1.5+.42);sh*=mix(1.,er,smoothstep(.18,.5,u));
  // раскалённый стержень и скачки уплотнения
  float ma=.5+.5*cos(6.2832*(s/cell-.12)),dm=exp(-u*4.2)*nb;float W0=(.80-.10*nb)*pow(max(1.-u*mix(1.7,1.75-.28*nv,nb),0.),.7)*mix(1.,.42+.95*ma,dm)+n*(.20+1.1*u);
  float co=smoothstep(W0,W0*.45-.02,r)*step(.001,W0);
  float ed=smoothstep(.35,1.,r/max(W1,.05));
  vec3 cc=mix(mix(c0,c1,ed),c2,smoothstep(mix(.10,.34,nb),mix(.65,.92,nb),u+n*.35));
  float ho=exp(-s/(r0*2.6))*exp(-r*r*.42);
  col+=(cc*sh*(1.15+1.1*ed)*mix(1.,.55,u)+mix(cc,vec3(1.,.97,.93),mix(.72,.90-.12*nv,nb))*co*(4.2+7.*ma*ma*dm)+mix(c0,vec3(1.),.4)*ho*1.6)*q;al+=(sh*.20+co*.5)*q;}
 float D0=smoothstep(.45,1.7,t0);col*=min(pw*1.25,1.35)*D0;float mx=max(col.r,max(col.g,col.b));if(mx<.004)discard;
 // самое яркое сжимаем: стержень белый, но не засвечивает полкузова своим ореолом
 if(mx>1.8)col*=(1.8+(mx-1.8)*.22)/mx;gl_FragColor=vec4(col*ek*1.05,(1.-exp(-al*1.1))*min(pw*1.6,1.)*D0*.85);}`,
        }),
      ),
      25,
    );
  }
  look() {
    return {
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.OneFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
    };
  }

  // ---------- блеск на кузове: светятся изломы и края, назад бегут отблески, над крышей тонкие линии, у колёс кольца
  gloss() {
    const g = new T.InstancedBufferGeometry(),
      b = new T.BoxGeometry(2, 1, 1).translate(0, 0.5, 0.5);
    g.index = b.index;
    g.setAttribute('position', b.attributes.position);
    this.gb = this.quadBuf(g, NB, ['a', 'b', 'c', 'd', 'e', 'f'], true);
    g.instanceCount = 0;
    // a место и сила, b вправо и полуширина, c вверх и высота, d вперёд и корма, e нос, ступень, время с включения, зерно, f оси колёс: вбок, зад, перед, радиус
    this.gm = this.L.put(
      new T.Mesh(
        g,
        new T.ShaderMaterial({
          ...this.look(),
          side: T.BackSide,
          uniforms: { ...this.L.S },
          vertexShader:
            GL +
            `attribute vec4 a,b,c,d,e,f;flat varying vec4 A,B,C,D,E,F;void main(){A=a;B=b;C=c;D=d;E=e;F=f;vec3 p=position;vec3 w=a.xyz+b.xyz*p.x*(b.w+.06)+c.xyz*(.04+p.y*c.w)+d.xyz*mix(d.w-.12,e.x+.06,p.z);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
          fragmentShader:
            GL +
            `flat varying vec4 A,B,C,D,E,F;float iz(vec2 p){return 1./ez(p);}
void main(){vec2 p=gl_FragCoord.xy*rs;float Z=ez(p);vec3 w=wp(p,Z),l=w-A.xyz;l=vec3(dot(l,B.xyz),dot(l,C.xyz),dot(l,D.xyz));vec3 n=cross(dFdx(w),dFdy(w));
 if(abs(l.x)>B.w+.05||l.y<.07||l.y>C.w+.05||l.z<D.w-.10||l.z>E.x+.05)discard;n/=max(length(n),1e-9);vec3 V=normalize(w-eye);if(dot(n,V)>0.)n=-n;
 // излом поверхности: вторая разность обратной глубины у плоскости ноль
 float c0=1./Z,px=1.25;vec2 x=vec2(rs.x*px,0.),y=vec2(0.,rs.y*px);float ex=abs(iz(p-x)+iz(p+x)-2.*c0),ey=abs(iz(p-y)+iz(p+y)-2.*c0);float e=smoothstep(.0022,.010,max(ex,ey)/c0);
 float nv=E.y,k=A.w,tm=E.z,ax=abs(l.x),up=dot(n,C.xyz),sd=abs(dot(n,B.xyz)),fr=pow(1.-abs(dot(n,V)),3.);
 vec3 c1=mix(vec3(.12,.62,2.1),vec3(2.,.12,1.45),nv),c2=mix(vec3(.5,1.4,2.2),vec3(1.25,.25,2.3),nv);
 // волна света от носа к корме
 float f=fract(l.z*.22+t*1.55+E.w),b=smoothstep(.72,.98,f)*smoothstep(1.,.985,f),f2=fract(l.z*.37+t*2.3+E.w*3.),b2=smoothstep(.86,.99,f2);
 float bk=smoothstep(1.4,-2.2,l.z);// сильнее к корме, где огонь
 vec3 o=c1*e*(.35+.9*b+.55*b2)*(.45+.75*bk)+c1*fr*(.05+.34*b)*(.25+.65*bk);
 // тонкие линии по крыше и бокам
 float fw=max(fwidth(l.x),.001),ln=0.;if(up>.25){for(int i=0;i<5;i++){float h=h1(float(i)*3.7+E.w),c=B.w*(.30+.052*float(i))+(h-.5)*.02,q=smoothstep(.10,.52,textureLod(nse,vec2(l.z*.12+t*(.55+.5*h)+h*7.,float(i)*.37),0.).r+.12);ln+=clamp((.0035+.007*h-abs(ax-c))/fw+.5,0.,1.)*q;}}
 o+=mix(c1,c2,.35)*ln*1.15*smoothstep(.9,-.5,l.z)*step(.5,l.y);
 float fy=max(fwidth(l.y),.001),ls=0.;if(sd>.6&&l.y>.3){for(int i=0;i<3;i++){float h=h1(float(i)*5.1+E.w+9.),c=C.w*(.47+.07*float(i)),q=smoothstep(.42,.62,textureLod(nse,vec2(l.z*.10+t*(.6+.6*h)+h*3.,.2+float(i)*.41),0.).g+.05);ls+=clamp((.004+.006*h-abs(l.y-c))/fy+.5,0.,1.)*q;}o+=mix(c1,c2,.6)*ls*.9;}
 // кольца энергии на колёсах
 if(F.x>0.&&ax>F.x-.16&&sd>.5){float zc=l.z<.0?F.y:F.z,r=length(vec2(l.y-F.w,l.z-zc)),q=r-F.w*.83,fq=max(fwidth(r),.001);if(r<F.w*1.02){float an=atan(l.y-F.w,l.z-zc),g=.35+.65*smoothstep(.2,.8,.5+.5*sin(an*2.+t*34.+E.w*9.));o+=c2*g*(clamp((.010-abs(q))/fq+.5,0.,1.)*1.5+exp(-abs(q)*46.)*.35);}}
 // включение: вспышка пробегает кузов за четверть секунды
 {float z=mix(D.w,E.x,clamp(tm*4.,0.,1.2)),g=exp(-abs(l.z-z)*5.)*exp(-tm*3.);o+=c2*g*(e*1.6+fr*1.3+.10);}
 o*=k*mix(.92,.92-.34*nv,smoothstep(2.5,7.,Z));if(max(o.r,max(o.g,o.b))<.004)discard;gl_FragColor=vec4(o*ek,0.);}`,
        }),
      ),
      12,
    );
  }

  // ---------- ленты: одна полоса это пучок из 3-7 линий, каждая со своей толщиной, длиной и разрывами
  ribbons() {
    const g = new T.BufferGeometry(),
      I = [];
    this.rb = this.quadBuf(g, NP * 2, ['a', 'b', 'c', 'd'], false);
    g.setAttribute('position', new T.InterleavedBufferAttribute(this.rb, 3, 0));
    for (let i = 0; i < NP - 1; i++) {
      const o = i * 2;
      I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    g.setIndex(I);
    this.nr = 0;
    // a место и полуширина, b касательная и сторона, c цвет и сила, d метры от машины, доля длины, вид (0 к глазу, 1 лежит на дороге) + число линий * 2, зерно
    this.rm = this.L.put(
      new T.Mesh(
        g,
        new T.ShaderMaterial({
          ...this.look(),
          side: T.DoubleSide,
          uniforms: { ...this.L.S },
          vertexShader:
            GL +
            `attribute vec4 a,b,c,d;varying vec4 C;varying vec3 k;varying float vz,sd;flat varying float N;void main(){C=c;k=vec3(d.x,b.w,d.y);sd=d.w;N=floor(d.z*.5);float fl=mod(d.z,2.);vec4 o=viewMatrix*vec4(a.xyz,1.);vec3 g=(viewMatrix*vec4(b.xyz,0.)).xyz,n=fl>.5?(viewMatrix*vec4(b.z,0.,-b.x,0.)).xyz:cross(g,o.xyz);float l=length(n);n=l>1e-5?n/l:vec3(1.,0.,0.);
 float D=-o.z;C.a*=smoothstep(.55,1.9,D);o.xyz+=n*b.w*a.w;vz=-o.z;gl_Position=projectionMatrix*o;}`,
          fragmentShader:
            GL +
            `varying vec4 C;varying vec3 k;varying float vz,sd;flat varying float N;void main(){float Z=ez(gl_FragCoord.xy*rs),sf=clamp((Z-vz)/.05+1.,0.,1.);if(sf<=0.||C.a<.003)discard;float v=k.y,u=k.z,fw=max(fwidth(v),1e-4);vec3 o=vec3(0.),m=vec3(max(C.r,max(C.g,C.b))),al=C.b>C.r*.5?vec3(C.r*.45,C.g*1.15,max(C.b,C.r)*1.15):C.rgb*vec3(1.,1.6,1.);
 for(float i=0.;i<N;i++){float h=h1(sd*3.+i*7.31),h2=h1(sd+i*3.17+.5),x=((i+.5+(h-.5)*.8)/N*2.-1.)*mix(.62,.95,u),hw=mix(.030,.125,h2*h2)*(1.15-.75*u);
  float q=clamp((hw-abs(v-x))/fw+.5,0.,1.)*min(1.,hw*2./fw+.25);if(q<=0.)continue;float e=mix(.42,1.,h1(sd*5.+i*1.9));q*=smoothstep(e,e*.62,u);
  float g=textureLod(nse,vec2(k.x*.085-t*(1.05+.7*h)+h*9.,i*.371+sd),0.).r;q*=smoothstep(.30+.12*u,.36+.16*u,g+.10);o+=mix(C.rgb,al,h*h*.7)*q*(.55+.75*h2)+m*q*exp(-u*7.)*.5;}
 o*=C.a*sf;if(max(o.r,max(o.g,o.b))<.004)discard;gl_FragColor=vec4(o*1.25*ek,min(.8,max(o.r,max(o.g,o.b))*.5));}`,
        }),
      ),
      23,
    );
  }
  begin(kind, lines, sd) {
    this.rk = kind + lines * 2;
    this.sd = sd;
    this.r0 = this.nr;
  }
  pt(x, y, z, w, c, a, dist, u) {
    if (this.nr >= NP - 3) return;
    if (this.nr === this.r0) this._p(x, y, z, 0, c, 0, dist, u);
    this._p(x, y, z, w, c, a, dist, u);
  }
  _p(x, y, z, w, c, a, m, u) {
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
      F[o + 12] = m;
      F[o + 13] = u;
      F[o + 14] = this.rk;
      F[o + 15] = this.sd;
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
    if (this.nr < NP) {
      const o = b * 32;
      this._p(F[o], F[o + 1], F[o + 2], 0, [0, 0, 0], 0, F[o + 12], 1);
    }
    for (let i = a; i < this.nr; i++) {
      const p = Math.max(a + 1, i - 1) * 32,
        q = Math.min(b, i + 1) * 32,
        x = F[q] - F[p],
        y = F[q + 1] - F[p + 1],
        z = F[q + 2] - F[p + 2],
        l = Math.hypot(x, y, z) || 1;
      for (let s = 0; s < 2; s++) {
        const o = (i * 2 + s) * 16;
        F[o + 4] = x / l;
        F[o + 5] = y / l;
        F[o + 6] = z / l;
      }
    }
  }
  send(b, n) {
    b.clearUpdateRanges();
    b.addUpdateRange(0, n);
    b.needsUpdate = true;
  }

  // ---------- сборка кадра
  pre(cam) {
    const hk = this.hk,
      t = this.U.time.value,
      dt = cl(t - (this.t0 ?? t), 0, 0.05),
      cp = cam.position;
    this.t0 = t;
    this.nj = this.ng = this.nr = 0;
    this.hot = 0;
    for (const c of hk.cars()) {
      const V = hk.vOf(c);
      if (!V?.root.visible || !V.nf) continue;
      const p = V.root.position,
        D = Math.hypot(p.x - cp.x, p.y - cp.y, p.z - cp.z);
      if (D > 170) {
        V.nf.H.length = 0;
        continue;
      }
      this.car(c, V, D, t, dt);
    }
    this.jm.geometry.instanceCount = this.nj;
    this.jm.visible = this.nj > 0;
    if (this.nj) this.send(this.jb, this.nj * 20);
    this.gm.geometry.instanceCount = this.ng;
    this.gm.visible = this.ng > 0;
    if (this.ng) this.send(this.gb, this.ng * 24);
    this.rm.visible = this.nr > 1;
    if (this.nr > 1) {
      this.rm.geometry.setDrawRange(0, (this.nr - 1) * 6);
      this.send(this.rb, this.nr * 32);
    }
  }
  car(c, V, D, t, dt) {
    const N = V.nf,
      G = V.g,
      m = V.body.matrixWorld.elements,
      me = c === this.hk.P,
      on = c.nosOn && !c.wr,
      two = c.nosM == 2,
      inn = me && (!V.body.visible || D < 2.2); // вид с капота, бампера и из салона: огонь и блеск на своей машине не рисуем
    if (on && !N.on) N.t1 = t;
    N.on = on;
    N.k += ((on ? 1 : 0) - N.k) * Math.min(1, dt * (on ? 14 : 5));
    if (on) N.two = two ? 1 : 0;
    // скорость поворота: хвост струи уводит в сторону
    const dy = Math.atan2(Math.sin(c.yaw - (N.yaw ?? c.yaw)), Math.cos(c.yaw - (N.yaw ?? c.yaw)));
    N.yaw = c.yaw;
    if (dt > 0) N.w += (cl(dy / dt, -2.2, 2.2) - N.w) * Math.min(1, dt * 9);
    if (V.fire > 0.01) this.hot = 1;
    if (!c.hid && !inn && V.flame.visible) this.pipes(c, V, N, D, m, t);
    if (N.k > 0.02 && !c.hid && !inn && D < 95) this.body(V, N, G, m, t);
    this.trails(c, V, N, D, m, dt, me);
  }
  pipes(c, V, N, D, m, t) {
    const G = V.g,
      P = V.fp,
      nb = V.nb,
      nv = V.nv,
      ex = V.lod ? 0 : V.worn?.ex | 0, // выхлоп из мастерской: свой срез и радиус (kit.js)
      lip = ex ? [0.052, 0, [0, -0.03, -0.03, -0.055, -0.03, -0.03][ex] ?? -0.03] : LIP[V.cfg.id] || G.lip || [0.05, 0, 0],
      few = (2 / Math.max(2, G.pipes.length)) ** 0.35,
      // длина: обычное 2,3 м, двойное 3,6 м, хлопок из трубы до полутора
      L = (1.5 + nb * (0.8 + 1.35 * nv)) * (0.3 + 0.7 * Math.min(P, 1.5)) * (0.94 + 0.05 * Math.sin(t * 57 + N.sd) + 0.04 * Math.sin(t * 91)),
      r = Math.max(lip[0] * few * (1.35 - 0.33 * nb + 0.16 * nv), D * 0.0011),
      st = (D < 9 ? 22 : D < 18 ? 16 : D < 40 ? 9 : 6) * (this.hk.lo ? 0.6 : 1),
      far = D > 45 && G.pipes.length > 2, // издали пара труб рядом это одна струя
      A = this.jb.array,
      tc = V.fm.uniforms.tc.value,
      sp = Math.abs(c.speed || 0),
      // струя прямо назад и чуть вниз, дальше её сносит воздухом: в повороте хвост уходит наружу
      bx = -N.w * L * L * 0.05 * Math.min(1, sp / 20),
      by = nb ? 0.02 : 0.12 * L * (1 - Math.min(1, sp / 25));
    G.pipes.forEach((x, i) => {
      if (this.nj >= NJ || (far && Math.abs(x) < Math.max(...G.pipes.map(Math.abs)) - 0.01)) return;
      const o = this.nj++ * 20,
        y = G.py + lip[1],
        z = G.pz + lip[2],
        rr = far ? r * 1.6 : r;
      A[o] = m[0] * x + m[4] * y + m[8] * z + m[12];
      A[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      A[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      A[o + 3] = L * (1 + 0.05 * Math.sin(t * 73 + i * 2.1));
      // чуть врозь и чуть вниз
      const dx = x * 0.035,
        dyy = -0.012;
      let ax = -m[8] + m[0] * dx + m[4] * dyy,
        ay = -m[9] + m[1] * dx + m[5] * dyy,
        az = -m[10] + m[2] * dx + m[6] * dyy;
      const l = Math.hypot(ax, ay, az) || 1;
      A[o + 4] = ax / l;
      A[o + 5] = ay / l;
      A[o + 6] = az / l;
      A[o + 7] = rr;
      A[o + 8] = P;
      A[o + 9] = nb;
      A[o + 10] = nv;
      A[o + 11] = (N.sd + i * 0.377) % 1;
      A[o + 12] = m[0] * bx;
      A[o + 13] = m[1] * bx + by;
      A[o + 14] = m[2] * bx;
      A[o + 15] = st;
      A[o + 16] = tc.x;
      A[o + 17] = tc.y;
      A[o + 18] = tc.z;
      A[o + 19] = tc.w;
    });
  }
  body(V, N, G, m, t) {
    if (this.ng >= NB) return;
    const o = this.ng++ * 24,
      A = this.gb.array,
      h = G.hubs;
    A.set([m[12], m[13], m[14], N.k, m[0], m[1], m[2], Math.max(...h.map(q => q[0])) + 0.2, m[4], m[5], m[6], G.H, m[8], m[9], m[10], G.L[1]], o);
    A.set([G.L[0], V.nv, t - N.t1, N.sd, V.lod ? 0 : h[0][0], h[2][1], h[0][1], G.R], o + 16);
  }
  // путь машины: место и поворот через каждые 0,7 м, ленты нанизываются на него
  trails(c, V, N, D, m, dt, me) {
    const H = N.H,
      G = V.g,
      sp = Math.hypot(c.vx || 0, c.vz || 0),
      dr = c.wr || c.hid || c.air > 0.1 ? 0 : me ? (c.ds ? 1 + (c.tier || 0) : 0) : Math.abs(c.ys || 0) > 0.16 && sp > 14 ? 1 : 0;
    N.dk += ((dr ? 1 : 0) - N.dk) * Math.min(1, dt * (dr ? 9 : 4));
    if (dr) N.dc = dr;
    if (c.wr || c.hid || sp < 9 || (N.k < 0.02 && N.dk < 0.02)) {
      H.length = 0;
      return;
    }
    const h0 = H[0];
    if (h0 && Math.hypot(m[12] - h0[12], m[14] - h0[14]) > 14) H.length = 0; // переставили на другое место
    if (!H.length || Math.hypot(m[12] - H[0][12], m[13] - H[0][13], m[14] - H[0][14]) > 0.7) {
      const q = H.length >= HS ? H.pop() : new Float32Array(16);
      for (let i = 0; i < 16; i++) q[i] = m[i];
      H.unshift(q);
    }
    if (H.length < 3) return;
    const lod = D < 28 ? 0 : D < 70 ? 1 : 2,
      C = NC[N.two ? 2 : 1],
      tl = G.tl || [0.64, G.H * 0.56, G.L[1] + 0.1],
      zt = G.L[1] + 0.06,
      k = N.k * Math.min(1, sp / 22),
      len = (N.two ? 13 : 8.5) * (me ? 1 : 0.8),
      R = (x, y, z, w0, w1, col, a, kind, lines, sd, ln) => this.strand(H, m, x, y, z, w0, w1, col, a, kind, lines, sd, ln, lod);
    if (k > 0.02)
      for (const e of [-1, 1]) {
        // от задних кромок и фонарей
        R(e * (tl[0] + 0.1), tl[1] + 0.02, zt, 0.07, 0.125, C[0], k * 0.8, 0, lod ? 3 : 5, 0.13 + e * 0.1, len);
        if (lod > 1) continue;
        // над крышей и задней кромкой: продолжение линий, что бегут по кузову
        R(e * 0.4, tl[1] + 0.1, zt - 0.05, 0.055, 0.1, C[1], k * 0.6, 0, 4, 0.47 + e * 0.1, len * 0.72);
        // от порогов и колёс, лежат на дороге мазками
        if (!lod) R(e * (Math.abs(G.hubs[2][0]) + 0.04), 0.035, G.hubs[2][1] - 0.25, 0.09, 0.17, C[0], k * 0.7, 1, 6, 0.71 + e * 0.1, len * 0.8);
      }
    if (N.dk > 0.02 && lod < 2) {
      const Q = DC[N.dc || 1];
      for (const e of [-1, 1]) {
        const x = Math.abs(G.hubs[2][0]);
        R(e * x, 0.04, G.hubs[2][1] - 0.18, 0.12, 0.2, Q[0], N.dk * (N.dc > 1 ? 1 : 0.6), 1, 7, 0.31 + e * 0.1, 7 + (N.dc || 1));
        if (N.dc > 1) R(e * x, 0.12, G.hubs[2][1] - 0.36, 0.05, 0.12, Q[1], N.dk * 0.8, 0, 4, 0.9 + e * 0.07, 5 + N.dc);
      }
    }
  }
  strand(H, m, x, y, z, w0, w1, col, a, kind, lines, sd, len, lod) {
    this.begin(kind, lines, sd);
    let px = m[0] * x + m[4] * y + m[8] * z + m[12],
      py = m[1] * x + m[5] * y + m[9] * z + m[13],
      pz = m[2] * x + m[6] * y + m[10] * z + m[14],
      d = 0;
    this.pt(px, py, pz, w0, col, a * 0.2, 0, 0);
    const st = lod ? 2 : 1;
    for (let i = 0; i < H.length; i += st) {
      const h = H[i],
        X = h[0] * x + h[4] * y + h[8] * z + h[12],
        Y = h[1] * x + h[5] * y + h[9] * z + h[13],
        Z = h[2] * x + h[6] * y + h[10] * z + h[14],
        q = Math.hypot(X - px, Y - py, Z - pz);
      if (q < 0.25) continue;
      let f = 1;
      if (d + q > len) f = (len - d) / q;
      d += q * f;
      const u = d / len;
      px += (X - px) * f;
      py += (Y - py) * f;
      pz += (Z - pz) * f;
      this.pt(px, py, pz, w0 + (w1 - w0) * u, col, a * (1 - ss(0.55, 1, u)), d, u);
      if (f < 1) break;
    }
    this.end();
  }
  // данные машины: заводит сама машина (car.js) вместе с трубами
  static state() {
    return { H: [], k: 0, dk: 0, dc: 1, w: 0, yaw: null, t1: -9, two: 0, on: 0, sd: Math.random() };
  }
}
