// Поверхности: асфальт с крошкой и трещинами, живая трава, борта, которые гнутся, битые витрины,
// след шин, пятно контакта под машиной, комья и щепки, посадка после прыжка
import * as T from 'three';
import { U, fx, LITE, LOW } from './gfx.js';

const ND = LITE ? 8 : 20, // вмятин на бортах одновременно
  NS = LITE ? 4 : 12, // царапин
  NB = LITE ? 4 : 10, // битых витрин
  v4 = n => ({ value: Array.from({ length: n }, () => new T.Vector4()) }),
  cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  rnd = Math.random;
export const SU = {
  uDt: v4(ND), // место x,z, глубина, полуширина
  uDn: v4(ND), // куда гнёт x,z, высота удара, рисунок складок
  uDc: { value: 0 },
  uSc: v4(NS), // царапина: от x,z до x,z
  uSk: v4(NS), // высота, полувысота, сила, доля краски
  uSp: { value: Array.from({ length: NS }, () => new T.Vector3()) },
  uSo: { value: 0 },
  uBr: v4(NB), // дыра в витрине: x,y,z, радиус
  uBt: v4(NB), // когда разбито, зерно рисунка, сила
  uBc: { value: 0 },
  uTr: { value: null }, // примятая трава вокруг камеры
  uTo: { value: new T.Vector4(0, 0, 1, 0) }, // середина карты примятостей, масштаб, есть ли следы
  uCw: v4(3), // машины рядом: ветер от них клонит траву
};
// ---------- куски шейдеров
// наклон света по рельефу h (в метрах): швы, трещины и камни видны без лишних картинок
// лёгкий режим рельефа не считает: на мелкой картинке его не видно, а стоит он как половина дороги
export const BUMP = LOW ? 'vec3 bmp(vec3 n,float h,float k,vec3 v){return n;}' : `vec3 bmp(vec3 n,float h,float k,vec3 v){vec3 sx=dFdx(-v),sy=dFdy(-v);vec3 r1=cross(sy,n),r2=cross(n,sx);float dt=dot(sx,r1);vec3 g=sign(dt)*(clamp(dFdx(h),-.03,.03)*r1+clamp(dFdy(h),-.03,.03)*r2);return normalize(abs(dt)*n-g*k);}`;
// лёгкий режим: лужа отражает небо в эту сторону (картинка дымки), а не общий рассеянный свет, от него лужи выходят бежевыми. rPu лужа, rFi мокро ли здесь
export const PUDL = LOW
  ? '\nif(rFi>0.){vec3 r_=normalize(vFogW);r_.y=abs(r_.y);float f_=.04+.96*pow(1.-r_.y,3.6);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,textureLod(fogMap,eq(r_),0.).rgb*vec3(.86,.93,1.)*f_*.8,max(rPu,rFi*.5));}'
  : '';
// асфальт: крошка, накатанная колея, резина, заплатки, трещины, битум. Общий для города и лесной трассы
export const ASPH =
  BUMP +
  (LOW
    ? `
uniform sampler2D tR;float aH=0.,aK_=0.,aRg=.9,aTr=0.;vec3 aA=vec3(.0685);
vec3 asphalt(vec2 P,float s,float d,vec3 n1,vec3 n2,vec3 n3,vec2 ln_,float lw,float lo,float ds){
 vec3 a=texture2D(tA,P/1.5).rgb,rd=texture2D(tR,vec2(d/24.+.5,s/24.)).rgb*(.25+.95*smoothstep(.40,.60,n1.b));aA=a;float px=max(fwidth(P.x),fwidth(P.y));aK_=1.-smoothstep(.006,.05,px);
 vec3 c=vec3(.0655,.0665,.0685)*mix(1.,a.g/.0685,mix(.30,.70,aK_));c*=.74+.40*n1.g+.24*n2.b;
 float ld=(fract((d-lo)/lw)-.5)*lw,tr=exp(-pow((abs(ld)-.86)/.36,2.));aTr=tr;float tk=tr*(.55+.75*n3.r);c*=1.+.26*tk;c*=1.-.24*exp(-ld*ld*3.)*(.4+.9*n3.g);aRg=.95-.05*tk;
 float L=d-ln_.x,rb=clamp((exp(-pow((abs(L)-.8)/.30,2.))*(.10+1.25*ln_.y)*(.35+1.1*n3.b)+exp(-L*L/6.)*ln_.y*.42)*.8,0.,.80);c*=mix(1.,.31,rb);aRg=mix(aRg,.80,rb*.8);
 c*=1.-.80*clamp(rd.r*1.5,0.,1.);c=mix(c,vec3(.017),clamp(rd.g*1.15-.12,0.,.82));c*=1.-.46*rd.b;aRg=mix(aRg,.71,max(rd.g,rd.b)*.9);
 return c;}`
    : `
uniform sampler2D tR;float aH=0.,aK_=0.,aRg=.9,aTr=0.;vec3 aA=vec3(.0685);
float hs1(float p){return fract(sin(p*127.1)*43758.5453);}
vec3 asphalt(vec2 P,float s,float d,vec3 n1,vec3 n2,vec3 n3,vec2 ln_,float lw,float lo,float ds){
 vec3 a=texture2D(tA,P/1.5).rgb,b=texture2D(tA,P.yx/5.3).rgb;aA=a;float px=max(fwidth(P.x),fwidth(P.y));aK_=1.-smoothstep(.006,.05,px);
 // крошка: вблизи отдельные камни, вдали ровный тон без ряби
 float st=a.g/.0685;st=mix(1.,st,mix(.30,.70,aK_));vec3 c=vec3(.0655,.0665,.0685)*st*(.80+.40*(b.g/.0685))*.835;
 c*=.74+.40*n1.g+.24*n2.b;c*=mix(vec3(1.05,1.,.94),vec3(.95,1.,1.05),n1.r);
 // колея: камни отшлифованы, светлее и глаже; между колёсами тёмная полоса от масла
 float ld=(fract((d-lo)/lw)-.5)*lw,tr=exp(-pow((abs(ld)-.86)/.36,2.)),oil=exp(-ld*ld*3.);
 aTr=tr;float tk=tr*(.55+.75*n3.r);c*=1.+.26*tk;c*=1.-.24*oil*(.4+.9*n3.g);aRg=.95-.05*tk;
 // резина по траектории: на торможении и в поворотах гуще
 float L=d-ln_.x,r1=exp(-pow((abs(L)-.8)/.30,2.)),rb=r1*(.10+1.25*ln_.y)*(.35+1.1*n3.b)+exp(-L*L/6.)*ln_.y*.42;
 float fine=.62+.38*sin(L*71.+n3.r*9.);rb=clamp(rb*mix(1.,fine,aK_*.8),0.,.80);c=mix(c,c*vec3(.30,.30,.315),rb);aRg=mix(aRg,.80,rb*.8);
 // заплатки: другая смесь, края залиты битумом
 {vec2 q=vec2(s/19.,(d+12.)/6.),id=floor(q);float h=hs1(id.x*1.7+id.y*31.3),h2_=hs1(h*57.+3.);if(h>.72){vec2 e=(fract(q)-.5)*vec2(19.,6.),hf=vec2(1.1+4.2*h2_,.55+1.7*hs1(h*91.));e-=vec2((hs1(h*13.)-.5)*8.,(hs1(h*29.)-.5)*1.6);
  float bx=max(abs(e.x)-hf.x,abs(e.y)-hf.y)+(n2.g-.5)*.05;float aa=max(px*1.2,.006),in_=1.-smoothstep(-aa,aa,bx),ed=1.-smoothstep(.016,.016+aa,abs(bx));vec3 pc=vec3(.047,.0485,.051)*mix(1.,b.g/.0685,.7)*(.75+.5*h2_);c=mix(c,pc,in_*.86);c=mix(c,vec3(.017),ed*.8);aRg=mix(mix(aRg,.90,in_),.72,ed);aH-=.006*in_-.007*ed;}}
 // трещины, заливка и капли масла из картинки 24 на 24 м; на стыке кусков гаснут, чтобы рисунок не повторялся подряд
 {float k=floor(s/24.),f=s/24.-k,am=smoothstep(0.,.035,f)*smoothstep(1.,.965,f)*(.25+.95*smoothstep(.40,.60,n1.b));vec2 uv=vec2((hs1(k*3.7)>.5?d:-d)/24.+.5,s/24.);vec3 rd=textureGrad(tR,uv,vec2(dFdx(d),dFdx(s))/24.,vec2(dFdy(d),dFdy(s))/24.).rgb*am;
  float ck=clamp(rd.r*1.5,0.,1.);c*=1.-.80*ck;c=mix(c,vec3(.017),clamp(rd.g*1.15-.12,0.,.82));c*=1.-.46*rd.b;aRg=mix(aRg,.72,rd.g*.9);aRg=mix(aRg,.70,rd.b);aH-=.011*ck;aH+=.003*rd.g;}
 aH+=.0014*(st-1.)*aK_;
 return c;}`);
// вмятины на ограждениях: место удара выгибается наружу и остаётся таким до конца заезда
const DENTV = `uniform vec4 uDt[${ND}];uniform vec4 uDn[${ND}];uniform int uDc;varying vec3 vWf;varying float vDn;
vec3 dentW(vec3 w,float y,inout vec3 nw){vec3 o=vec3(0.);vDn=0.;for(int i=0;i<${ND};i++){if(i>=uDc)break;vec4 a=uDt[i],b=uDn[i];vec2 r=w.xz-a.xy;float L=a.w;if(dot(r,r)>L*L*7.)continue;vec2 t=vec2(-b.y,b.x);float u=dot(r,t)/L,g=exp(-u*u*1.5),q=(y-b.z)/.55,v=mix(exp(-q*q),1.,.30)*smoothstep(.02,.38,y);
 float f=u*8.5+b.w,wr=1.+.26*sin(f)*g,k=a.z*g*v*wr;o.xz+=b.xy*k;o.y-=k*.16;vDn=max(vDn,g*v*min(1.,a.z*5.));float dk=a.z*g*v*(-3.*u*wr+.26*8.5*cos(f)*g)/L;float s=dot(nw.xz,b.xy);nw=normalize(nw-vec3(t.x,0.,t.y)*dk*s);}return o;}`;
const DENTN = `#include <beginnormal_vertex>
vec3 dO=vec3(0.);{
#ifdef USE_INSTANCING
 mat4 iM=modelMatrix*instanceMatrix;float yB=position.y;
#else
 mat4 iM=modelMatrix;float yB=aR.x;
#endif
 mat3 m3=mat3(iM);vec3 w0=(iM*vec4(position,1.)).xyz,nw=normalize(m3*objectNormal);vec3 o_=dentW(w0,yB,nw);objectNormal=transpose(m3)*nw;dO=transpose(m3)*o_;vWf=w0;}`;
// царапины: где тёрлись, там ободрано до металла и осталась краска машины
const SCRF = `uniform vec4 uSc[${NS}];uniform vec4 uSk[${NS}];uniform vec3 uSp[${NS}];uniform int uSo;uniform sampler2D tNs;varying vec3 vWf;varying float vDn;float sR=0.,sM=0.;
void scrape(inout vec3 c,float bare){for(int i=0;i<${NS};i++){if(i>=uSo)break;vec4 a=uSc[i],k=uSk[i];vec2 ba=a.zw-a.xy,pa=vWf.xz-a.xy;float l=max(dot(ba,ba),.0004),h=clamp(dot(pa,ba)/l,0.,1.),D=length(pa-ba*h);if(D>.75)continue;float dy=abs(vWf.y-k.x);if(dy>k.y)continue;l=sqrt(l);float al=h*l,e=smoothstep(0.,.25,al)*smoothstep(0.,.35,l-al),n=texture2D(tNs,vec2(al*.05+k.w,vWf.y*2.7+k.x)).r,n2=texture2D(tNs,vec2(al*.021,vWf.y*7.3)).g;
 float v=e*(1.-smoothstep(k.y*.45,k.y,dy))*k.z,m=v*smoothstep(.40,.56,n),p=v*smoothstep(.50,.62,n2);c=mix(c,mix(c*.55,vec3(.46,.47,.48),bare),m*.85);c=mix(c,uSp[i],p*.80);sR=max(sR,m);sM=max(sM,m*bare*(1.-p));}}`;
export const NOI = `float hz2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`;
// материал любого ограждения. bare: 1 железо, 0 камень и дерево; f: чем покрыта поверхность
// u, vp, v, fp, nrm: добавки настоящих поверхностей (fence.js), у лёгкого режима пусто
export function fenceMat(p, { bare = 1, key = '', col = '', bump = 0, u = null, vp = '', v = '', fp = '', nrm = '' } = {}) {
  const m = fx(new T.MeshStandardMaterial(p), {
    key: 'fence' + key + (p.side || 0) + (p.vertexColors ? 'v' : ''),
    u: { uDt: SU.uDt, uDn: SU.uDn, uDc: SU.uDc, uSc: SU.uSc, uSk: SU.uSk, uSp: SU.uSp, uSo: SU.uSo, tNs: U.noiseT, ...u },
    vp: '#ifndef USE_INSTANCING\nattribute vec4 aR;\n#endif\nvarying vec3 vOb;' + DENTV + vp,
    v: [
      ['#include <beginnormal_vertex>', DENTN],
      ['#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=dO;vOb=position;\n#ifndef USE_INSTANCING\nvOb.y=aR.x;\n#endif' + v],
    ],
    fp: SCRF + BUMP + NOI + 'varying vec3 vOb;float fH=0.,fRo=0.,fMe=0.;' + fp,
    f: [
      [
        '#include <color_fragment>',
        `#include <color_fragment>
        {vec3 c=diffuseColor.rgb;vec3 nq=texture2D(tNs,vec2(vWf.x+vWf.z,vWf.y*1.6)*.21).rgb,nw=texture2D(tNs,vec2((vWf.x-vWf.z)*.9,vWf.y*.05)).rgb;float px=max(fwidth(vWf.x)+fwidth(vWf.z),fwidth(vWf.y));${col}
        c*=.80+.30*nq.g+.14*nw.b;c*=1.-.30*exp(-max(vOb.y,0.)*5.);c*=1.-.35*vDn;scrape(c,${bare.toFixed(1)});diffuseColor.rgb=c;}`,
      ],
      ['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(mix(roughnessFactor+fRo,.36,sM),.05,1.);'],
      ['#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor+fMe,.85,sM);'],
      ...(bump ? [['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bmp(normal,fH,1.,vViewPosition);' + nrm]] : []),
    ],
  });
  return m;
}
// кирпич, бетон с опалубкой, шумозащитный щит, профлист
export const FCOL = {
  brick: `if(vOb.y<2.5){vec2 b=vec2(vOb.z*4.3,vOb.y*12.5);b.x+=.5*mod(floor(b.y),2.);vec2 f=fract(b),i=floor(b);float lo=1.-smoothstep(.05,.35,fwidth(b.y));float ml=smoothstep(0.,.07,f.x)*smoothstep(1.,.93,f.x)*smoothstep(0.,.14,f.y)*smoothstep(1.,.86,f.y);c*=mix(1.,.72+.56*hz2(i),lo);c=mix(c,mix(vec3(.30,.28,.255),c,ml),lo);fH+=.010*ml*lo;}`,
  conc: `float fj=smoothstep(.0,.02,abs(fract(vOb.z*.985+.5)-.5));c*=mix(.62,1.,fj);c*=.86+.24*nw.r;vec2 hq=fract(vec2(vOb.z*1.97,vOb.y*2.9)+.25)-.5;float hp=1.-smoothstep(.028,.05,length(hq*vec2(1.,.68)));c*=1.-.45*hp*step(px,.02);fH-=.006*hp;`,
  sheet: `float w=abs(fract(vOb.z*4.05)-.5)*2.;float rb=smoothstep(.12,.62,w);fH+=.011*rb*(1.-smoothstep(.005,.03,px));c*=.80+.24*rb-.16*(1.-smoothstep(.0,.30,abs(w-.36)));float rs=smoothstep(.60,.72,nw.g+nq.r*.2)*smoothstep(1.4,0.,vOb.y);c=mix(c,vec3(.17,.075,.035),rs*.55);`,
  noise: `float w=abs(fract(vOb.y*5.1)-.5)*2.;float rb=smoothstep(.12,.60,w);fH+=.010*rb*(1.-smoothstep(.005,.03,px));c*=.78+.26*rb;`,
  wood: `float gr=texture2D(tNs,vec2(vOb.z*.045+floor(vOb.y*2.4)*.37,vOb.y*2.1)).r;c*=.66+.68*gr;fH+=.003*gr;`,
  steel: `c*=.93+.14*nw.r;`,
};
// ---------- вода моря, реки и озёр: волна в три слоя, пена у берега, в дождь рябь. w: сколько метров от берега, t: время.
// В прозрачность кадра пишется -1: по ней отражения (gfx.js) узнают воду и смотрят дальше, чем на дороге
export const SEAG = `uniform sampler2D tN;uniform float uTime,uNight;varying vec3 vP;float wFo=0.;
vec3 seaN(vec2 p,float t,float ds,float k){vec3 a=texture2D(tN,p*.028+t*vec2(.010,.006)).rgb-.5,b=texture2D(tN,p*.066-t*vec2(.013,.019)).rgb-.5,c=texture2D(tN,p*.17+t*vec2(.028,-.021)).rgb-.5,d=ds<90.?texture2D(tN,p*.61+t*vec2(-.05,.06)).rgb-.5:vec3(0.);
 vec2 o=a.rg*.50+b.gb*.46+c.br*.34+d.rg*.26*smoothstep(90.,15.,ds);return vec3(o.x,0.,o.y)*k*mix(1.,.40,smoothstep(80.,900.,ds));}
vec3 seaC(vec2 p,float w,float t,float st,vec3 deep,vec3 shal,float ds){float n=texture2D(tN,p*.045+t*.004).g,m=texture2D(tN,p*.23-t*vec2(.010,.014)).r,q=texture2D(tN,p*.75+t*.011).b;vec3 c=mix(shal,deep,smoothstep(0.,22.,w));
 float ph=w*.42+t*.55+n*7.;float br=pow(.5+.5*sin(ph),9.)*smoothstep(17.,5.,w)*smoothstep(-1.,2.,w),ed=smoothstep(4.6,1.2,w+(n-.5)*3.+.8*sin(t*.55+n*7.));float cap=st*smoothstep(.60,.74,m*.6+n*.45)*smoothstep(8.,30.,w);
 float eg=smoothstep(3.,.4,w+(n-.5)*2.4+.6*sin(t*.55+n*7.));wFo=clamp((br*1.1+ed)*smoothstep(.36-.36*eg,.60-.26*eg,m*.55+q*.5)+cap*smoothstep(.4,.6,q),0.,1.)*smoothstep(260.,120.,ds);return mix(c,vec3(.72,.76,.78),wFo);}
`;
// ---------- живая изгородь
export function hedgeMat(A) {
  return fx(new T.MeshStandardMaterial({ roughness: 0.95 }), {
    key: 'hedge',
    u: { tG: { value: A.grass }, tN: U.noiseT },
    vp: 'varying vec3 vWf,vOb,vOn;',
    v: [
      [
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {vec3 w=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;float k=smoothstep(.1,.5,position.y);transformed+=vec3(sign(position.x)*step(.1,abs(position.x)),step(.9,position.y),0.)*k*(.05*sin(w.x*3.1+w.z*2.3+position.y*4.)+.04*sin(w.x*7.3-w.z*6.1+position.y*9.)-.02);vWf=w;vOb=position;vOn=normal;}`,
      ],
    ],
    fp: 'uniform sampler2D tG,tN;varying vec3 vWf,vOb,vOn;' + BUMP + 'float fH=0.;',
    f: [
      [
        '#include <color_fragment>',
        `{vec2 p=abs(vOn.y)>.5?vWf.xz:vec2(vOb.z+dot(floor(vWf.xz*.25),vec2(1.7,3.1)),vWf.y);float g=texture2D(tG,p*.55).g,g2=texture2D(tG,p.yx*.23+.3).g;vec3 n=texture2D(tN,vWf.xz*.11).rgb;float k=g*.7+g2*.5;fH=k*.022;vec3 c=mix(vec3(.010,.019,.007),vec3(.062,.098,.028),smoothstep(.06,.36,k));c*=mix(.8,1.25,n.g);c*=.35+.75*smoothstep(0.,1.,vOb.y);diffuseColor.rgb=c;}`,
      ],
      ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bmp(normal,fH,.8,vViewPosition);'],
    ],
  });
}
export function leafMat(A) {
  const m = fx(new T.MeshStandardMaterial({ map: A.leaf_ash, roughness: 0.8, alphaTest: 0.42, side: 2 }), {
    key: 'hleaf',
    u: { uTime: U.time },
    vp: 'uniform float uTime;varying float vY;',
    v: [
      [
        '#include <begin_vertex>',
        '#include <begin_vertex>\n{vec3 w=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;transformed.x+=sin(uTime*2.3+w.x*1.7+w.z*2.1)*.018*position.y;vY=position.y;}',
      ],
    ],
    fp: 'varying float vY;',
    f: [
      [
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb*=vec3(.46,.50,.36)*(.34+.70*smoothstep(.1,1.15,vY));',
      ],
      [
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal=normalize(normal*.35+(viewMatrix*vec4(0.,1.,0.,0.)).xyz);',
      ],
    ],
  });
  m.alphaToCoverage = !LITE;
  return m;
}
// ---------- трава у дороги пучками: ветер, порывы от взрывов и машин, примятый след
const TRG = `uniform sampler2D uTr;uniform vec4 uTo;float trail(vec2 p){if(uTo.w<.5)return 0.;vec2 e=abs(p-uTo.xy);float k=1.-smoothstep(uTo.z*.40,uTo.z*.47,max(e.x,e.y));return k<=0.?0.:textureLod(uTr,p/uTo.z,0.).r*k;}`;
export const TRAIL = TRG;
export function tuftMat(A) {
  const m = fx(new T.MeshStandardMaterial({ roughness: 0.9, alphaTest: 0.33, side: 2 }), {
    key: 'tuft3',
    u: { uTime: U.time, tT: { value: A.tuft }, tN: U.noiseT, uTr: SU.uTr, uTo: SU.uTo, uCw: SU.uCw, uGu: U.gust, uCam: U.cam },
    vp: 'attribute vec4 iG;uniform vec4 uCw[3],uGu;uniform vec3 uCam;uniform float uTime;uniform sampler2D tN;varying vec2 vU;varying vec3 vWp;varying float vH,vF;' + TRG,
    v: [
      [
        '#include <begin_vertex>',
        `float r1=fract(iG.w*17.31),r2=fract(iG.w*53.7),r3=fract(iG.w*91.13);float ds=distance(iG.xz,uCam.xz),k=1.-smoothstep(46.,60.,ds);float tall=step(.86,r2);
        float fl=trail(iG.xz);float h=(mix(.15,.27,r1)+tall*.20)*k,an=r3*6.283;vec3 q=position;q.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*q.xz*mix(.28,.44,r1);
        vec2 wd=vec2(sin(uTime*1.7+iG.x*.35+iG.z*.22)+.5*sin(uTime*3.9+iG.x*1.3),cos(uTime*1.4+iG.z*.31))*.10;
        {vec2 g=iG.xz-uGu.xy;float L=length(g)+.01;wd+=g/L*uGu.z*.9*smoothstep(uGu.w,0.,L);}
        for(int i=0;i<3;i++){vec4 c=uCw[i];vec2 g=iG.xz-c.xy;float L=dot(g,g);if(L<30.){float w=exp(-L*.16);wd+=(normalize(g+.001)*.5+c.zw*.016)*w;}}
        wd*=1.-fl*.85;float y=q.y*h*(1.-.82*fl);vec3 transformed=vec3(iG.x+q.x+wd.x*q.y*q.y*h*2.2,iG.y-.015+y,iG.z+q.z+wd.y*q.y*q.y*h*2.2);transformed.xz+=(vec2(r1,r2)-.5)*fl*q.y*.42;
        if(k<.02)transformed.y=-999.;vU=uv;vWp=transformed;vH=q.y;vF=fl;`,
      ],
    ],
    fp: 'uniform sampler2D tT,tN;varying vec2 vU;varying vec3 vWp;varying float vH,vF;',
    f: [
      [
        '#include <map_fragment>',
        `{vec4 c=texture2D(tT,vU);vec3 n1=texture2D(tN,vWp.xz*.05).rgb,n2=texture2D(tN,vWp.xz*.011).rgb;float dry=smoothstep(.45,.75,n1.g*.55+n2.b*.5);vec3 g=mix(vec3(.088,.122,.034),vec3(.190,.165,.070),dry*.7);g*=(.74+.46*vH)*(.66+.80*c.r)*(.8+.4*n2.g);g=mix(g,vec3(.10,.078,.045),vF*.6);diffuseColor=vec4(g,c.a*1.25);}`,
      ],
      [
        '#include <normal_fragment_begin>',
        'vec3 normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 nonPerturbedNormal=normal;float faceDirection=1.;',
      ],
      [
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(.26,.28,.09)*vH*(1.-vF);',
      ],
    ],
  });
  m.alphaToCoverage = !LITE;
  return m;
}
export function tuftGeo(list) {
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
  g.setAttribute('iG', new T.InstancedBufferAttribute(new Float32Array(list), 4));
  g.instanceCount = list.length / 4;
  return g;
}

// ---------- карта примятой травы: 77 м вокруг камеры, ездит вместе с ней
class Trail {
  constructor() {
    this.n = 512;
    this.w = 76.8;
    this.d = new Uint8Array(this.n * this.n);
    const t = (this.t = new T.DataTexture(this.d, this.n, this.n, T.RedFormat));
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
    SU.uTr.value = t;
    SU.uTo.value.set(0, 0, this.w, 0);
    this.live = 0;
  }
  clear() {
    this.d.fill(0);
    this.live = 0;
    this.t.needsUpdate = true;
    SU.uTo.value.w = 0;
  }
  center(x, z) {
    const n = this.n,
      s = n / this.w,
      cx = Math.floor(x * s),
      cz = Math.floor(z * s),
      o = SU.uTo.value;
    o.x = x;
    o.y = z;
    if (this.live && this.cx != null) {
      const dx = cx - this.cx,
        dz = cz - this.cz;
      if (Math.abs(dx) >= n / 2 || Math.abs(dz) >= n / 2) this.clear();
      else if (dx || dz) {
        // то, что въехало в карту с другого края, ещё не примято
        const h = n / 2,
          m = n - 1;
        let hit = 0;
        for (let k = 0; k < Math.abs(dx); k++) {
          const c = (dx > 0 ? this.cx + h + k : this.cx - h - 1 - k) & m;
          for (let j = 0; j < n; j++)
            if (this.d[j * n + c]) {
              this.d[j * n + c] = 0;
              hit = 1;
            }
        }
        for (let k = 0; k < Math.abs(dz); k++) {
          const c = ((dz > 0 ? this.cz + h + k : this.cz - h - 1 - k) & m) * n;
          for (let j = 0; j < n; j++)
            if (this.d[c + j]) {
              this.d[c + j] = 0;
              hit = 1;
            }
        }
        if (hit) this.t.needsUpdate = true;
      }
    }
    this.cx = cx;
    this.cz = cz;
  }
  line(x0, z0, x1, z1, v) {
    const n = this.n,
      m = n - 1,
      s = n / this.w,
      L = Math.hypot(x1 - x0, z1 - z0),
      k = Math.min(60, Math.ceil(L * s) + 1);
    for (let i = 0; i <= k; i++) {
      const X = (x0 + ((x1 - x0) * i) / k) * s - 0.5,
        Z = (z0 + ((z1 - z0) * i) / k) * s - 0.5,
        ix = Math.floor(X),
        iz = Math.floor(Z);
      if (Math.abs(ix - this.cx) > n * 0.48 || Math.abs(iz - this.cz) > n * 0.48) continue;
      for (let a = -1; a <= 2; a++)
        for (let b = -1; b <= 2; b++) {
          const q = ((iz + b) & m) * n + ((ix + a) & m),
            w = Math.max(0, 1.5 - Math.hypot(ix + a - X, iz + b - Z)) * v;
          if (w > this.d[q]) this.d[q] = Math.min(255, w);
        }
    }
    this.live = 1;
    SU.uTo.value.w = 1;
    this.t.needsUpdate = true;
  }
}

// ---------- пятно контакта: под днищем мягкое, под каждой шиной плотное. Все машины одним вызовом
class Contact {
  constructor(scene, n) {
    const b = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      g = new T.InstancedBufferGeometry();
    g.index = b.index;
    g.attributes.position = b.attributes.position;
    this.n = n;
    for (const k of ['A', 'B']) {
      this[k] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
      g.setAttribute('i' + k, this[k]);
    }
    this.M = [0, 1, 2].map(k => {
      const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
      g.setAttribute('iM' + k, a);
      return a;
    });
    g.instanceCount = 0;
    this.m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        uniforms: { uNight: U.night },
        // iM: строки места машины; iA: полуширина, нос, корма, сила; iB: ширина колеи спереди, ось, сзади, ось
        vertexShader: `attribute vec4 iA,iB,iM0,iM1,iM2;varying vec2 q;varying vec4 a,b;varying float h;void main(){a=iA;b=iB;h=fract(iA.w)*4.;float g=.75+h;q=vec2(position.x*2.*(iA.x+g),mix(iA.z-g,iA.y+g,.5-position.z));q.y=mix(iA.z-g,iA.y+g,position.z+.5);vec4 p=vec4(q.x,.016,q.y,1.);vec4 w=vec4(dot(iM0,p),dot(iM1,p),dot(iM2,p),1.);gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform float uNight;varying vec2 q;varying vec4 a,b;varying float h;float bx(vec2 p,vec2 s,float r){vec2 d=abs(p)-s+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
        float wh(vec2 c){vec2 r=q-c;r.x=max(abs(r.x)-.085,0.);r.y=max(abs(r.y)-.045,0.);float d=length(r);return .97*exp(-d*d*150.)+.42*exp(-d*d*17.);}
        void main(){float f=floor(a.w)/100.;float e=bx(q-vec2(0.,(a.y+a.z)*.5),vec2(a.x,(a.y-a.z)*.5),.42);float s=.16+h*.8;float u=(1.-smoothstep(-.62-h*.4,s,e))*(.80-h*.30);u*=u*.35+.65;
        float w=max(max(wh(vec2(b.x,b.y)),wh(vec2(-b.x,b.y))),max(wh(vec2(b.z,b.w)),wh(vec2(-b.z,b.w))));w*=1.-smoothstep(0.,.35,h);float o=(1.-(1.-u*mix(.86,.94,uNight))*(1.-min(w,.97)))*f;if(o<.004)discard;gl_FragColor=vec4(0.,0.,0.,o);}`,
      }),
    );
    this.m.frustumCulled = false;
    this.m.layers.set(1);
    this.m.renderOrder = 1;
    scene.add(this.m);
    this.k = 0;
  }
  begin() {
    this.k = 0;
  }
  // e: матрица машины, h: высота над дорогой, f: сила 0..1
  add(e, hw, F, B, hf, zf, hr, zr, h, f) {
    if (this.k >= this.n || f < 0.02) return;
    const o = this.k++ * 4;
    for (let r = 0; r < 3; r++) {
      const m = this.M[r].array;
      m[o] = e[r];
      m[o + 1] = e[4 + r];
      m[o + 2] = e[8 + r];
      m[o + 3] = e[12 + r];
    }
    this.A.array.set([hw, F, B, Math.floor(f * 100) + Math.min(0.99, h / 4)], o);
    this.B.array.set([hf, zf, hr, zr], o);
  }
  end() {
    const g = this.m.geometry;
    g.instanceCount = this.k;
    this.m.visible = this.k > 0;
    if (this.k)
      for (const q of [this.A, this.B, ...this.M]) {
        q.clearUpdateRanges();
        q.addUpdateRange(0, this.k * 4);
        q.needsUpdate = true;
      }
  }
}

// ---------- следы шин: резина с рисунком протектора, рваная по краям
class Marks {
  constructor(scene, n) {
    const g = new T.BufferGeometry(),
      I = new Uint32Array(n * 6);
    for (let i = 0; i < n; i++) I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
    this.n = n;
    this.i = 0;
    this.p = new T.BufferAttribute(new Float32Array(n * 12), 3).setUsage(T.DynamicDrawUsage);
    this.k = new T.BufferAttribute(new Float32Array(n * 16), 4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', this.p);
    g.setAttribute('k', this.k);
    g.setIndex(new T.BufferAttribute(I, 1));
    g.setDrawRange(0, 0);
    this.L = new Map();
    this.m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: 2,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: { tN: U.noiseT, uWet: U.wet },
        vertexShader:
          'attribute vec4 k;varying vec4 a;varying float z;void main(){a=k;vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}',
        fragmentShader: `uniform sampler2D tN;uniform float uWet;varying vec4 a;varying float z;void main(){float u=abs(a.x);vec3 n=texture2D(tN,vec2(a.x*.23+a.w,a.y*.055)).rgb,m=texture2D(tN,vec2(a.x*.9,a.y*.9)).rgb;float nr=1.-smoothstep(7.,24.,z);
        float gr=mix(1.,smoothstep(.0,.16,abs(fract(a.x*2.5+.5)-.5)),nr*.75);float e=1.-smoothstep(.74,1.,u+(m.r-.5)*.34);float o=a.z*e*gr*(.55+.75*n.g)*(.75+.35*u)*mix(1.,.5+.9*m.g,nr);gl_FragColor=vec4(vec3(.0085,.0085,.009),min(o,.86)*(1.-smoothstep(70.,170.,z))*(1.-.35*uWet));}`,
      }),
    );
    this.m.frustumCulled = false;
    this.m.layers.set(2);
    scene.add(this.m);
  }
  // колесо id: точка, направление поперёк, сила
  add(id, x, y, z, nx, nz, a) {
    const q = this.L.get(id);
    if (!q) {
      this.L.set(id, [x, y, z, nx, nz, 0, 0, rnd()]);
      return;
    }
    const d = Math.hypot(x - q[0], z - q[2]);
    if (d < 0.16) return;
    if (d > 4) {
      this.L.set(id, [x, y, z, nx, nz, 0, 0, rnd()]);
      return;
    }
    const i = this.i++ % this.n,
      l = q[6] + d;
    this.p.array.set(
      [q[0] + q[3], q[1], q[2] + q[4], q[0] - q[3], q[1], q[2] - q[4], x + nx, y, z + nz, x - nx, y, z - nz],
      i * 12,
    );
    this.k.array.set([1, q[6], q[5], q[7], -1, q[6], q[5], q[7], 1, l, a, q[7], -1, l, a, q[7]], i * 16);
    this.p.addUpdateRange(i * 12, 12);
    this.k.addUpdateRange(i * 16, 16);
    this.p.needsUpdate = this.k.needsUpdate = true;
    this.m.geometry.setDrawRange(0, Math.min(this.i, this.n) * 6);
    this.L.set(id, [x, y, z, nx, nz, a, l, q[7]]);
  }
  cut(id) {
    const q = this.L.get(id);
    if (!q) return;
    // след сходит на нет, а не обрывается ножом
    if (q[5] > 0.02 && this.i) {
      const i = (this.i - 1) % this.n;
      if (this.k.array[i * 16 + 9] === q[6]) {
        this.k.array[i * 16 + 10] = this.k.array[i * 16 + 14] = 0;
        this.k.addUpdateRange(i * 16, 16);
        this.k.needsUpdate = true;
      }
    }
    this.L.delete(id);
  }
  clear() {
    this.L.clear();
    this.i = 0;
    this.m.geometry.setDrawRange(0, 0);
  }
}

// ---------- комья земли, крошка бетона, щепки, осколки: один вызов
const SH = { clod: [1, 0.8, 0.9], turf: [1.3, 0.35, 1], chip: [1, 0.6, 0.8], wood: [0.18, 0.14, 1.5], glass: [1, 0.05, 0.8] };
class Bits {
  constructor(scene, n) {
    this.n = n;
    this.L = [];
    const g = new T.IcosahedronGeometry(0.5, 0),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k = 0.82 + 0.36 * Math.abs(Math.sin(x * 9.1 + y * 5.3 + z * 7.7));
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    this.m = new T.InstancedMesh(g, fx(new T.MeshStandardMaterial({ roughness: 0.92 }), { key: 'std' }), n);
    this.m.setColorAt(0, new T.Color(1, 1, 1));
    this.m.count = 0;
    this.m.visible = false;
    this.m.frustumCulled = false;
    this.m.castShadow = false;
    this.m.receiveShadow = true;
    this.m.layers.set(1);
    scene.add(this.m);
    this.o = new T.Object3D();
    this.c = new T.Color();
  }
  add(sh, x, y, z, vx, vy, vz, s, col, l, g) {
    if (this.L.length >= this.n) this.L.shift();
    this.L.push({ sh: SH[sh], x, y, z, vx, vy, vz, s, col, l, g, a: rnd() * 6, b: rnd() * 6, wa: (rnd() - 0.5) * 24, wb: (rnd() - 0.5) * 24 });
  }
  update(dt, c) {
    const L = this.L,
      m = this.m,
      o = this.o;
    if (!L.length) {
      if (m.visible) m.visible = false;
      return;
    }
    let k = 0;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      e.l -= dt;
      if (e.l <= 0) continue;
      if (!e.r) {
        e.vy -= 9.8 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
        e.a += e.wa * dt;
        e.b += e.wb * dt;
        if (e.y < e.g + e.s * 0.2) {
          e.y = e.g + e.s * 0.2;
          e.vy = Math.abs(e.vy) > 0.9 ? -e.vy * 0.28 : 0;
          e.vx *= 0.55;
          e.vz *= 0.55;
          e.wa *= 0.4;
          e.wb *= 0.4;
          if (!e.vy && Math.hypot(e.vx, e.vz) < 0.3) e.r = 1;
        }
      }
      L[k++] = e;
    }
    L.length = k;
    m.visible = k > 0;
    m.count = k;
    for (let i = 0; i < k; i++) {
      const e = L[i],
        s = e.s * Math.min(1, e.l * 2.5) * cl((Math.hypot(e.x - c.x, e.y - c.y, e.z - c.z) - 1.2) / 2.6, 0, 1); // у самой камеры мельче
      o.position.set(e.x, e.y, e.z);
      o.rotation.set(e.a, e.b, 0);
      o.scale.set(e.sh[0] * s, e.sh[1] * s, e.sh[2] * s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, this.c.setHex(e.col));
    }
    if (k) {
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }
}

const DIRT = [0x6b4f33, 0x7d5e3d, 0x57412a],
  TURF = [0x66803a, 0x7d8b42, 0x587233],
  pick = L => L[(rnd() * L.length) | 0];
const M4 = new T.Matrix4(),
  Q4 = new T.Quaternion(),
  V1 = new T.Vector3(),
  ONE = new T.Vector3(1, 1, 1),
  UP = new T.Vector3(0, 1, 0);
// склейка: main.js зовёт update в каждом шаге и draw перед кадром, остальное по событиям
export class Surf {
  constructor(scene, hk) {
    this.hk = hk;
    this.trail = new Trail();
    this.ct = new Contact(scene, 18);
    this.mk = new Marks(scene, hk.lo ? 1200 : 3600);
    this.bits = new Bits(scene, hk.lo ? 60 : 180);
    this.dip = this.dv = 0;
    this.sc = null;
    this.di = this.si = this.bi = 0;
    this.kind = 'conc';
  }
  // новый заезд: борта ровные, стёкла целые, трава стоит
  reset() {
    this.di = this.si = this.bi = 0;
    SU.uDc.value = SU.uSo.value = SU.uBc.value = 0;
    for (const L of [SU.uDt, SU.uSk, SU.uBr]) for (const q of L.value) q.set(0, 0, 0, 0);
    this.sc = null;
    this.trail.clear();
    this.mk.clear();
    this.bits.L.length = 0;
    this.dip = this.dv = 0;
    this.gk = null;
  }
  // из чего сделано то, во что упёрлись
  what(x, z, nx, nz) {
    const w = this.hk.W.wallAt?.(x, z, nx, nz);
    return w || { k: this.hk.conc() ? 'conc' : 'metal' };
  }
  dent(x, z, nx, nz, y, dp, L) {
    // рядом уже погнуто: углубляем то же место, а не заводим новое
    for (let i = 0; i < SU.uDc.value; i++) {
      const a = SU.uDt.value[i];
      if (Math.hypot(a.x - x, a.y - z) < Math.max(0.9, a.w * 0.55)) {
        a.z = Math.min(0.55, a.z + dp * 0.5);
        a.w = Math.min(3.2, a.w + L * 0.12);
        return;
      }
    }
    const i = this.di++ % ND;
    SU.uDt.value[i].set(x, z, dp, L);
    SU.uDn.value[i].set(nx, nz, y, rnd() * 6.28);
    SU.uDc.value = Math.min(ND, this.di);
  }
  scratch(x0, z0, x1, z1, y, hh, k, col) {
    const i = this.si++ % NS;
    SU.uSc.value[i].set(x0, z0, x1, z1);
    SU.uSk.value[i].set(y, hh, k, rnd());
    const c = this._c || (this._c = new T.Color());
    c.setHex(col);
    SU.uSp.value[i].set(c.r, c.g, c.b);
    SU.uSo.value = Math.min(NS, this.si);
    return i;
  }
  // от середины машины до стены в эту сторону
  ext(P, nx, nz) {
    const s = Math.sin(P.yaw),
      c = Math.cos(P.yaw),
      f = s * nx + c * nz;
    return P.hw * Math.abs(c * nx - s * nz) + (f < 0 ? -f * (P.fL || 2.3) : f * -(P.rL || -2.3)) * 0.94;
  }
  // удар в ограждение: h скорость поперёк, м/с. Возвращает, из чего оно
  hit(P, h) {
    const hk = this.hk,
      nx = P.hnx,
      nz = P.hnz,
      w = this.what(P.hx, P.hz, nx, nz),
      k = (this.kind = w.k),
      y = hk.yOf(P),
      gap = w.gap ?? 0.12,
      // точка касания: какой угол машины ближе к стене
      s = Math.sin(P.yaw),
      c = Math.cos(P.yaw),
      fr = s * nx + c * nz,
      o = fr < -0.1 ? (P.fL || 2.2) - 0.25 : fr > 0.1 ? (P.rL || -2.2) + 0.25 : 0,
      al = s * -nz + c * nx, // насколько машина смотрит вдоль стены
      e = this.ext(P, nx, nz) + gap,
      tx = -nz * Math.sign(al || 1),
      tz = nx * Math.sign(al || 1),
      ox = P.hx + nx * (1.1 - e) - nz * al * o,
      oz = P.hz + nz * (1.1 - e) + nx * al * o,
      pw = cl(h / 16, 0.1, 1.3);
    if (/metal|sheet|steel|noise/.test(k) && h > 2.2) this.dent(ox, oz, -nx, -nz, 0.62, cl((h - 1.2) * (k == 'sheet' ? 0.034 : 0.027), 0.03, 0.42), 0.75 + pw * 0.85);
    if (k == 'wood' && h > 4) this.dent(ox, oz, -nx, -nz, 0.7, cl(h * 0.02, 0.04, 0.3), 0.7);
    if (h > 3 && k != 'hedge' && k != 'glass') this.scratch(ox - tx * 0.7, oz - tz * 0.7, ox + tx * (0.9 + pw), oz + tz * (0.9 + pw), y + 0.55, 0.2 + pw * 0.12, 0.95, hk.col());
    if (k == 'metal' || k == 'sheet' || k == 'steel' || k == 'noise') hk.sparks(ox + nx * 0.1, y + 0.5, oz + nz * 0.1, P.vx, P.vz, Math.min(70, (h * 6) | 0), 4.5);
    else if (k == 'conc' || k == 'brick') {
      hk.sparks(ox + nx * 0.1, y + 0.45, oz + nz * 0.1, P.vx, P.vz, Math.min(30, (h * 2.4) | 0), 3.6);
      const n = Math.min(10, (h * 0.7) | 0);
      for (let i = 0; i < n; i++) {
        this.bits.add('chip', ox + nx * 0.15, y + 0.2 + rnd() * 0.7, oz + nz * 0.15, P.vx * (0.2 + rnd() * 0.4) + nx * (1 + rnd() * 4), 1 + rnd() * 4, P.vz * (0.2 + rnd() * 0.4) + nz * (1 + rnd() * 4), 0.03 + rnd() * 0.07, k == 'brick' ? 0x8a4a36 : 0x8f8b84, 2 + rnd() * 2, y);
      }
      if (h > 3) for (let i = 0; i < 3 + pw * 4; i++) hk.puff(ox + nx * 0.2, y + 0.3 + rnd() * 0.6, oz + nz * 0.2, P.vx * 0.2 + nx * 2, P.vz * 0.2 + nz * 2, 0.55 + rnd() * 0.5, 0.26 * Math.min(1, pw + 0.4), k == 'brick' ? [0.42, 0.3, 0.25] : [0.5, 0.49, 0.47], 1.1);
    } else if (k == 'wood') {
      for (let i = 0; i < Math.min(12, 2 + h * 0.6); i++) this.bits.add('wood', ox, y + 0.4 + rnd() * 0.8, oz, P.vx * (0.3 + rnd() * 0.5) + nx * 2, 1.5 + rnd() * 4, P.vz * (0.3 + rnd() * 0.5) + nz * 2, 0.08 + rnd() * 0.2, pick([0x8a623a, 0xa9804e, 0x6e4a2a]), 2.5 + rnd() * 2, y);
    } else if (k == 'hedge') {
      for (let i = 0; i < Math.min(26, 6 + h * 1.6); i++) hk.leaf(ox, y + 0.3 + rnd() * 0.9, oz, P.vx * (0.2 + rnd() * 0.5) + nx * (1 + rnd() * 3), 1.5 + rnd() * 3.5, P.vz * (0.2 + rnd() * 0.5) + nz * (1 + rnd() * 3), pick([0x3f5a24, 0x567030, 0x2f4720]));
    } else if (k == 'glass') this.smash(w, ox, oz, y, h, P);
    return k;
  }
  // витрина: стекло осыпается, в проёме остаются зубья
  smash(w, x, z, y, h, P) {
    if (!w.face || h < 3.2) return;
    // место удара сажаем точно на стекло
    const f = w.face,
      d = (x - f.x) * f.nx + (z - f.z) * f.nz,
      X = x - f.nx * d,
      Z = z - f.nz * d,
      B = SU.uBr.value;
    for (let i = 0; i < SU.uBc.value; i++)
      if (Math.hypot(B[i].x - X, B[i].z - Z) < B[i].w * 1.15) {
        B[i].w = Math.min(3.4, B[i].w + 0.25);
        return;
      }
    const i = this.bi++ % NB,
      R = cl(1 + h * 0.075, 1.1, 2.7);
    B[i].set(X, y + 1.05 + rnd() * 0.3, Z, R);
    SU.uBt.value[i].set(U.time.value, rnd(), 0, 0);
    SU.uBc.value = Math.min(NB, this.bi);
    this.hk.glass(X, B[i].y, Z, f.nx, f.nz, R, P.vx, P.vz, y); // осколки: shard.js
    this.broke = 1;
  }
  // взрыв у края дороги гнёт отбойник и выбивает витрину
  blast(x, y, z, R, k) {
    this.hk.wave?.(x, y, z, R, k); // витрины вокруг выбивает волной по очереди
    const G = this.hk.trk.gr;
    if (!G) return;
    const e = G.loc(x, z),
      i = e.i,
      gap = G.wl[i] - e.a,
      sd = e.d > 0 ? 1 : -1;
    if (e.a > 60 || gap > R * 0.45 || gap < -2) return;
    const nx = -G.tz[i] * sd,
      nz = G.tx[i] * sd,
      X = x - nx * gap,
      Z = z - nz * gap,
      w = this.what(X, Z, nx, nz),
      q = k * (1 - Math.max(0, gap) / (R * 0.45));
    if (/metal|sheet|steel|noise/.test(w.k)) this.dent(X, Z, -nx, -nz, 0.75, cl(0.12 + q * 0.3, 0.08, 0.5), 1.2 + q);
  }
  // трётся о борт: длинная царапина растёт, пока не отпустит
  rub(P, dt) {
    const v = P.scr;
    if (!(v > 3) || P.wr) {
      if (this.sc && (this.sc.t -= dt) < 0) this.sc = null;
      return;
    }
    const hk = this.hk,
      nx = (P.x - P.sx) / 1.1,
      nz = (P.z - P.sz) / 1.1,
      w = this.what(P.sx, P.sz, nx, nz),
      gap = w.gap ?? 0.12,
      e = this.ext(P, nx, nz) + gap,
      X = P.x - nx * e,
      Z = P.z - nz * e,
      y = hk.yOf(P);
    this.kind = w.k;
    if (w.k == 'hedge') {
      if (rnd() < dt * 40) hk.leaf(X, y + 0.4 + rnd() * 0.7, Z, P.vx * 0.5 + nx * 2, 1 + rnd() * 3, P.vz * 0.5 + nz * 2, pick([0x3f5a24, 0x567030, 0x2f4720]));
      return;
    }
    if (w.k == 'glass' && v > 12 && rnd() < dt * 5) this.smash(w, X, Z, y, 5, P);
    if (w.k == 'conc' || w.k == 'brick') {
      if (rnd() < dt * 26) hk.puff(X + nx * 0.2, y + 0.4, Z + nz * 0.2, P.vx * 0.35, P.vz * 0.35, 0.4, 0.16, [0.5, 0.49, 0.47], 0.9);
    } else if (w.k == 'wood' && rnd() < dt * 14) this.bits.add('wood', X, y + 0.5 + rnd() * 0.5, Z, P.vx * 0.6, 1 + rnd() * 3, P.vz * 0.6, 0.06 + rnd() * 0.1, 0x9a7044, 2, y);
    const s = this.sc;
    if (s && Math.hypot(X - s.x, Z - s.z) < 5) {
      // продолжаем ту же черту, на повороте начинаем новую
      const a = SU.uSc.value[s.i],
        L = Math.hypot(X - a.x, Z - a.y);
      const ex = X - a.x,
        ez = Z - a.y,
        off = Math.abs(ex * nx + ez * nz);
      if (L > 14 || off > 0.35) {
        this.sc = { i: this.scratch(s.x, s.z, X, Z, y + 0.55, 0.17, 0.85, hk.col()), x: X, z: Z, t: 0.3 };
      } else {
        a.z = X;
        a.w = Z;
        s.x = X;
        s.z = Z;
        s.t = 0.3;
      }
    } else this.sc = { i: this.scratch(X, Z, X + P.vx * 0.01, Z + P.vz * 0.01, y + 0.55, 0.17, 0.85, hk.col()), x: X, z: Z, t: 0.3 };
    if (/metal|sheet|steel/.test(w.k)) {
      this.dw = (this.dw || 0) + v * dt;
      if (this.dw > 3.2) {
        this.dw = 0;
        this.dent(X, Z, -nx, -nz, 0.6, 0.05 + rnd() * 0.05, 0.9);
      }
    }
  }
  // колесо машины: след резины на твёрдом, примятая трава и комья на мягком
  wheel(c, i, x, y, z, su, sl, hw, me) {
    const id = (c.vi ?? -1) * 8 + i + 8;
    if (su > 1) {
      this.mk.cut(id);
      const G = this.gk || (this.gk = new Map()),
        q = G.get(id),
        v = Math.hypot(c.vx || 0, c.vz || 0);
      if (q && Math.hypot(q[0] - x, q[1] - z) < 5) this.trail.line(q[0], q[1], x, z, 150 + Math.min(105, sl * 260 + v * 1.2));
      G.set(id, [x, z]);
      return;
    }
    this.gk?.delete(id);
    if (sl > 0.02) this.mk.add(id, x, y, z, Math.cos(c.yaw) * hw, -Math.sin(c.yaw) * hw, sl);
    else this.mk.cut(id);
  }
  lift(c) {
    const b = (c.vi ?? -1) * 8 + 8;
    for (let i = 0; i < 4; i++) {
      this.mk.cut(b + i);
      this.gk?.delete(b + i);
    }
  }
  // клочья дёрна из-под колеса
  clods(c, x, y, z, dt, k) {
    const v = Math.hypot(c.vx, c.vz);
    if (rnd() > dt * (10 + v * 0.75) * k) return;
    const s = Math.sin(c.yaw),
      q = Math.cos(c.yaw),
      e = (rnd() - 0.5) * 2.4;
    const t = rnd() < 0.42;
    this.bits.add(t ? 'turf' : 'clod', x - s * 0.3, y + 0.12, z - q * 0.3, c.vx * (0.25 + rnd() * 0.45) - s * 2 + q * e, 1.6 + rnd() * (2 + v * 0.09), c.vz * (0.25 + rnd() * 0.45) - q * 2 - s * e, 0.022 + rnd() * rnd() * 0.075, pick(t ? TURF : DIRT), 1.8 + rnd() * 1.6, y);
    if (t && rnd() < 0.7) this.hk.leaf(x, y + 0.15, z, c.vx * 0.5 + q * e, 1.5 + rnd() * 3, c.vz * 0.5 - s * e, pick([0x5d7330, 0x748538, 0x4a5e28]));
  }
  // посадка: вес, пыль кольцом, следы под всеми колёсами
  land(P, v, air) {
    const hk = this.hk,
      y = hk.yOf(P),
      k = cl(v / 9, 0.12, 1.4),
      soft = P.surf[0] > 1 || P.surf[1] > 1;
    this.dv -= cl(v * 0.17, 0, 2.1);
    if (v > 1.2) {
      const n = Math.round(6 + 20 * k),
        a0 = rnd() * 6;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * 6.283,
          q = 2.4 + 5 * k * (0.6 + rnd() * 0.7),
          dx = Math.cos(a),
          dz = Math.sin(a);
        hk.puff(P.x + dx * 1.1, y + 0.1, P.z + dz * 1.5, P.vx * 0.42 + dx * q, P.vz * 0.42 + dz * q, 0.6 + 0.55 * k * rnd(), 0.13 + 0.17 * k, soft ? [0.42, 0.33, 0.21] : [0.46, 0.44, 0.42], 0.9 + rnd() * 0.7);
        hk.low(0.15 + rnd() * 0.5);
      }
    }
    if (v > 3) hk.sparks(P.x, y + 0.06, P.z, P.vx, P.vz, Math.min(46, (v * 5) | 0), 2.6);
    this.press = cl(v * 0.09, 0, 0.85);
    this.pt = 0.13;
  }
  update(dt) {
    const hk = this.hk,
      P = hk.P,
      cam = hk.cam.position;
    this.trail.center(cam.x, cam.z);
    // пружина камеры: проседает вместе с машиной и мягко возвращается
    this.dv += (-this.dip * 150 - this.dv * 15) * dt;
    this.dip = cl(this.dip + this.dv * dt, -0.34, 0.12);
    if (this.pt > 0) this.pt -= dt;
    this.rub(P, dt);
    // соперники тоже чертят на торможении и в заносе и мнут траву
    let n = 0;
    const W = SU.uCw.value;
    for (const q of W) q.set(0, -1e6, 0, 0);
    W[n++].set(P.x, P.z, P.vx, P.vz);
    for (const c of hk.riv) {
      if (c.wr || c.hid || c.out || c.fan > 0) {
        this.lift(c);
        continue;
      }
      const D = Math.hypot(c.x - cam.x, c.z - cam.z);
      if (D < 40 && n < 3) W[n++].set(c.x, c.z, c.vx || 0, c.vz || 0);
      if (D > 95 || (c.alt || 0) > 0.05) {
        this.lift(c);
        continue;
      }
      const v = Math.abs(c.speed || c.v || 0),
        a = Math.max(Math.abs(c.ys || 0) > 0.1 ? cl(Math.abs(c.ys) * 2.6, 0, 0.6) : 0, (c.ax || 0) < -13 && v > 9 ? cl((-c.ax - 11) * 0.03, 0, 0.4) : 0),
        V = hk.vOf(c),
        s = Math.sin(c.yaw),
        k = Math.cos(c.yaw);
      for (let i = 2; i < 4; i++) {
        const h = V.g.hubs[i],
          x = c.x + s * h[1] + k * h[0],
          z = c.z + k * h[1] - s * h[0],
          su = hk.trk.free ? hk.trk.surf(x, z) : c.surf?.[1] || 0;
        this.wheel(c, i, x, hk.yOf(c) + 0.02, z, su, a, 0.145);
        if (su > 1 && v > 6 && D < 60) this.clods(c, x, hk.yOf(c), z, dt, 0.5);
      }
    }
    this.bits.update(dt, cam);
  }
  // место пятен считаем перед самым кадром, иначе на скорости они отстают
  draw() {
    const hk = this.hk,
      ct = this.ct,
      cam = hk.cam.position;
    ct.begin();
    U.cn.value = 0;
    U.hl.value.w = 0;
    const one = (c, V) => {
      if (!V?.root.visible || c.wr || c.hid || c.fan > 0) return;
      if (V.blob?.layers.mask) V.blob.layers.mask = 0; // вместо старого размытого квадрата
      const G = V.g,
        r = V.root,
        D = r.position.distanceTo(cam);
      if (D > 110) return;
      if (D < 42 && U.cn.value < 6 && U.night.value > 0.05) {
        // от фонарей и фар машина бросает настоящую тень
        const i = U.cn.value++;
        U.cs.value[i].set(r.position.x, r.position.z, Math.cos(c.yaw), Math.sin(c.yaw));
        U.cb.value[i].set(r.position.y, (G.hw || 0.95) - 0.06, G.L[0] - 0.12, G.L[1] + 0.12);
        if (!i && c === hk.P && !hk.menu) U.hl.value.set(c.x + Math.sin(c.yaw) * G.L[0], r.position.y + 1.5, c.z + Math.cos(c.yaw) * G.L[0], 1);
      }
      const hb = G.hubs,
        h = Math.max(0, c.cl ?? 0),
        f = (1 - cl((D - 70) / 40, 0, 1)) * (V.mz ? cl(V.mz.value * 2 + 0.3, 0, 1) : 1);
      if (h > 0.22 || c.rl || c.fp) {
        const y = hk.gnd(c, c.x, c.z);
        M4.compose(V1.set(c.x, y + 0.01, c.z), Q4.setFromAxisAngle(UP, c.yaw), ONE);
        const H = Math.max(0, r.position.y - y);
        ct.add(M4.elements, G.hw || c.hw || 0.95, G.L[0] - 0.1, G.L[1] + 0.1, hb[0][0], hb[0][1], hb[2][0], hb[2][1], Math.min(3.9, H), f * cl(1 - H * 0.24, 0, 1));
      } else {
        r.updateMatrix();
        ct.add(r.matrix.elements, c.hw ? c.hw - 0.1 : 0.88, G.L[0] - 0.1, G.L[1] + 0.1, Math.abs(hb[0][0]), hb[0][1], Math.abs(hb[2][0]), hb[2][1], h, f);
      }
    };
    one(hk.P, hk.pv);
    if (!hk.menu) for (const c of hk.riv) one(c, hk.vOf(c));
    // обычные машины улицы
    let k = 0;
    if (!hk.menu)
      for (const c of hk.traffic()) {
        if (c.b || c.wr || k > 7) continue;
        const D = Math.hypot(c.x - cam.x, c.z - cam.z);
        if (D > 80) continue;
        k++;
        const L = c.hl || 2.2,
          w = c.hw || 0.9;
        M4.compose(V1.set(c.x, (c.y || 0) + 0.01, c.z), Q4.setFromAxisAngle(UP, c.yaw), ONE);
        ct.add(M4.elements, w, L, -L, w - 0.13, L * 0.62, w - 0.13, -L * 0.6, 0, 1 - cl((D - 50) / 30, 0, 1));
      }
    ct.end();
  }
}
