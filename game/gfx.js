// Общие шейдерные доработки: свет, дымка, отражения, пост-обработка
import * as T from 'three';
import { gpuName, gpuKind } from './perf.js';
export const U = {
  fogMap: { value: null },
  time: { value: 0 },
  noiseT: { value: null },
  cam: { value: new T.Vector3() },
  sun: { value: new T.Vector3() },
  sky: new T.Vector3(0.78, 0.142, 0.62).normalize(),
  dyn: { value: null },
  dynK: { value: 1 },
  tod: { value: new T.Vector3(1, 1, 1) },
  fk: { value: new T.Vector4(0.8, 1, 1.3, 0.4) }, // дымка: насколько быстрее тает красное, зелёное, синее; w: насколько она гуще в сторону солнца
  smA: { value: new T.Matrix4() }, // из мира в ближнюю и дальнюю карты теней (main.js), нужно лучам света
  smB: { value: new T.Matrix4() },
  night: { value: 0 },
  wet: { value: 0 },
  gust: { value: new T.Vector4(0, 0, 0, 1) },
  rdP: { value: new T.Vector4() },
  rdT: { value: new T.Vector4(0, 1, 0, 0) }, // z: что вдоль дороги отражает кузов ночью. 0 улица с витринами, 1 только фонари, 2 ничего
  // тени: рядом с машиной, до 230 м и на всю трассу; откуда брать вторую по месту в первой
  sA: { value: null },
  sM: { value: null },
  sB: { value: null },
  mS: { value: new T.Vector4(1, 1, 1, 0) },
  mO: { value: new T.Vector3() },
  // рассеянный свет: сколько неба видно со дна улицы, до какой высоты, прибавка тёплого от земли
  amb: { value: new T.Vector4(1, 20, 0, 0) },
  ambG: { value: new T.Vector3() },
  // тени облаков на земле: сдвиг, сколько света съедают, размер пятен
  cl: { value: new T.Vector4(0, 0, 0, 0.00125) },
  smk: { value: new T.Vector3(1, 1, 1) }, // свет на дыме и пыли
  // дождь (rain.js). rn: сила струй над игроком, сколько луж, вспышка молнии, насколько мокрые машины
  rn: { value: new T.Vector4() },
  bolt: { value: new T.Vector4(0, 1, 0, 0) }, // в какой стороне сверкнуло
  cw: { value: 0 }, // то же, что rn.w, отдельным числом для стёкол машин
  rip: { value: null }, // круги от капель: наклон воды, картинка сходится сама с собой
  wav: { value: null }, // волны от машин на лужах вокруг камеры
  wo: { value: new T.Vector4(0, 0, 1, 0) }, // середина карты волн, единица на её размер, включена ли
  // машины, которые бросают тень от фонарей и фар (surf.js заполняет перед кадром): место и поворот; низ, полуширина, нос, корма
  cs: { value: Array.from({ length: 6 }, () => new T.Vector4()) },
  cb: { value: Array.from({ length: 6 }, () => new T.Vector4()) },
  cn: { value: 0 },
  hl: { value: new T.Vector4() }, // откуда светят свои фары; w: сила
  resH: { value: 900 }, // высота кадра в точках: по ней провода не тоньше точки (block.js)
  lA: { value: Array.from({ length: 8 }, () => new T.Vector4()) }, // ближайшие горящие фонари: место от камеры и сила (ставит city.js); их ореол считается в воздухе, см. Post.air
  lK: 0, // сила этого света, 0: фонарей нет, проход выключен
  rs: { value: null }, // что закрыто сверху: мосты, тоннель, навесы, кроны
  rm: { value: new T.Matrix4() },
};
// общее для всего мокрого. openS: видно ли отсюда небо; rip: наклон воды в точке, px размер точки кадра на дороге в метрах; pudl: стоит ли здесь лужа
export const RAINU = `uniform vec4 uRn,uWo;uniform sampler2D tRp,tWv;uniform highp sampler2DShadow uRs;uniform mat4 uRm;
float openS(vec3 w){return textureLod(uRs,(uRm*vec4(w,1.)).xyz,0.);}
vec2 rip(vec2 p,float px){vec2 o=vec2(0.);float k=(1.-smoothstep(.016,.10,px))*min(uRn.x*1.6,1.);if(k>.01){float l=max(0.,log2(px*213.));o=(textureLod(tRp,p/2.4,l).xy*2.-1.);if(uRn.x>.7)o+=(textureLod(tRp,p.yx/3.1+.37,l).yx*2.-1.)*.8;o*=k;}
 if(uWo.w>0.&&px<.25){vec2 c=abs(p-uWo.xy)*uWo.z;float f=1.-smoothstep(.38,.47,max(c.x,c.y));if(f>0.){vec2 u=p*uWo.z;float e=1./float(textureSize(tWv,0).x);o+=clamp(vec2(textureLod(tWv,u+vec2(e,0.),0.).r-textureLod(tWv,u-vec2(e,0.),0.).r,textureLod(tWv,u+vec2(0.,e),0.).r-textureLod(tWv,u-vec2(0.,e),0.).r)*-3.2,-.7,.7)*f;}}
 return o;}
float pudl(vec3 n1,vec3 n2,float rut,float gut,float fine){float v=n2.r*.52+n1.g*.48+rut*.055+gut*.13+(fine-.5)*.05,th=mix(.80,.575,uRn.y);return smoothstep(th,th+.05,v);}
`;
// блёстки металлика: зёрна лака чуть повёрнуты, и то одно, то другое ловит солнце или фонарь. Размер зерна подстраивается под точку кадра, поэтому не рябит
const GLINT = `float gli(vec3 p,vec3 n,vec3 v,vec3 l,float lo){vec3 c=floor(p*exp2(-lo)),h=fract(sin(vec3(dot(c,vec3(12.99,78.23,37.7)),dot(c,vec3(39.3,11.1,83.2)),dot(c,vec3(73.1,52.2,9.15))))*43758.5453);vec3 m=normalize(n+(h-.5)*.62);return step(.62,fract(h.x*17.3))*pow(max(dot(reflect(-v,m),l),0.),70.);}
vec3 glint(vec3 p,vec3 n,vec3 v,float met){float px=max(length(dFdx(p)),length(dFdy(p))),L=log2(max(px,2e-4)*1.5),a=floor(L),k=L-a;vec3 s=normalize((viewMatrix*vec4(uSun,0.)).xyz),u=normalize((viewMatrix*vec4(.25,1.,.15,0.)).xyz);float d=max(uTod.x,max(uTod.y,uTod.z));
 float g=mix(gli(p,n,v,s,a),gli(p,n,v,s,a+1.),k)*(.3+1.6*d)*smoothstep(-.05,.25,dot(n,s)),q=mix(gli(p,n,v,u,a),gli(p,n,v,u,a+1.),k)*(1.-min(d,1.))*.55;return (vec3(1.,.95,.86)*g+vec3(1.,.80,.56)*q)*met;}
`;
// тень машин от лампы l в точке p: 1 светло, 0 темно. Машина это два ящика, кузов и кабина; край тем мягче, чем дальше точка от машины.
// Считается формулой прямо в дороге, без карты теней: фонарей вдоль улицы десятки, а стоит это несколько умножений только рядом с машиной
export const CSH = `
#define CSHON
uniform vec4 uCs[6],uCb[6],uHl;uniform int uCn;vec3 cshP=vec3(1e6);
float cbx(vec3 o,vec3 d,vec3 c,vec3 h,float L){o-=c;vec3 m=1./(d+vec3(1e-4)),n=m*o,k=abs(m)*h,a=-n-k,b=-n+k;float t=max(max(a.x,a.y),a.z),e=min(min(b.x,b.y),b.z);if(e<0.||t>1.)return 0.;float w=.09+.18*max(t,0.)*L/(1.-min(t,.8));return smoothstep(-w*.4,w,(e-max(t,0.))*L);}
float carSh(vec3 p,vec3 l,int from){float s=0.;for(int i=from;i<6;i++){if(i>=uCn)break;vec4 a=uCs[i],b=uCb[i];vec2 r=p.xz-a.xy;if(dot(r,r)>220.)continue;vec3 q=l-p;vec3 o=vec3(r.x*a.z-r.y*a.w,p.y-b.x,r.x*a.w+r.y*a.z),d=vec3(q.x*a.z-q.z*a.w,q.y,q.x*a.w+q.z*a.z);float L=length(d),z=(b.z+b.w)*.5,h=(b.z-b.w)*.5;
 s=max(s,cbx(o,d,vec3(0.,.44,z),vec3(b.y,.28,h),L));s=max(s,cbx(o,d,vec3(0.,.90,z-h*.10),vec3(b.y*.70,.24,h*.44),L));}return 1.-s*.88;}
`;
export const cshU = u => {
  u.uCs = U.cs;
  u.uCb = U.cb;
  u.uCn = U.cn;
  u.uHl = U.hl;
  return u;
};
export const rainU = u => {
  u.uRn = U.rn;
  u.tRp = U.rip;
  u.tWv = U.wav;
  u.uWo = U.wo;
  u.uRs = U.rs;
  u.uRm = U.rm;
  return u;
};
// капли на краске и металле: сверху лежат бусинами, по бокам стекают. Меняют только наклон, поэтому блестят и днём, и под фонарями
const BEAD = `vec2 hb2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
vec3 bead(vec3 p,vec3 n,float t){vec3 a=abs(n),r=vec3(0.);vec2 q;int ax;if(a.y>.5){q=p.xz;ax=0;}else if(a.x>a.z){q=p.zy;ax=1;}else{q=p.xy;ax=2;}float px=max(fwidth(q.x),fwidth(q.y));vec2 o=vec2(0.);
 for(int k=0;k<2;k++){float f=k==0?24.:47.;float vis=1.-smoothstep(.12,.36,px*f);if(vis<=0.)continue;vec2 u=q*f+float(k)*7.3,c=floor(u),h=hb2(c);vec2 d=fract(u)-.5-(h-.5)*.5;float R=(.14+.24*h.y)*step(k==0?.45:.3,fract(h.x*7.31)),l=length(d);if(l<R)o+=d/R*(.55+.45*l/R)*vis;}
 if(ax>0||a.y<.86){float f=20.,vis=1.-smoothstep(.10,.32,px*f);if(vis>0.){float x=q.x*f,i=floor(x),h=hb2(vec2(i,3.)).x,h2=hb2(vec2(i,9.)).y;if(h>.35){float y=q.y*3.2+t*(.25+1.1*h2)+h*17.,w=sin(q.y*19.+h*40.)*.16;float j=floor(y),g=fract(y),e=x-i-.5-w;float hd=length(vec2(e,(g-.16)*8.))/.20;if(hd<1.)o+=vec2(e/.20,(g-.16)*5.)*.9*vis;else if(g>.16&&g<.9){float tw=.085*(1.-g);if(abs(e)<tw)o.x+=e/tw*.55*vis*(1.-g);}}}}
 o*=.42;return ax==0?vec3(o.x,0.,o.y):ax==1?vec3(0.,o.y,o.x):vec3(o.x,o.y,0.);}
`;
// карта теней, которую видеокарта сравнивает сама: одно чтение даёт сразу сглаженный край вместо четырёх
export function shadowRT(n) {
  const d = new T.DepthTexture(n, n, T.UnsignedIntType);
  d.compareFunction = T.LessEqualCompare;
  d.minFilter = d.magFilter = T.LinearFilter;
  return new T.WebGLRenderTarget(n, n, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: d });
}
// LITE: слабая видеокарта или в прошлый раз пришлось сильно облегчать: сразу берём более лёгкие материалы, чёткость при этом остаётся.
// LOW: настоящий лёгкий режим для встроенной графики ноутбуков и ручного качества «Низкая»: свои шейдеры стен и дороги, тень одной картой от машин и одной от города, меньше треугольников и проходов
export const [LITE, LOW] = (() => {
  try {
    const gt = (k, d) => JSON.parse(localStorage.getItem('pk_' + k) ?? 'null') ?? d,
      q = gt('opt2', {}).q ?? 2,
      s = gt('qs2', 0),
      k = gt('lt', 0);
    if (window.__lite != null) return [window.__lite, false];
    if (q == 0) return [true, true];
    if (q == 3) return [false, false];
    let n = '';
    const c = document.createElement('canvas').getContext('webgl2');
    if (c) {
      n = gpuName(c);
      c.getExtension('WEBGL_lose_context')?.loseContext();
    }
    const low = gpuKind(n) != 'ok' && !window.__test;
    if (low || q == 1) return [true, low];
    const on = (k && k[0] === n && k[1] === q) || (s && s[0] === q && s[1] >= 3);
    if (on) localStorage.setItem('pk_lt', JSON.stringify([n, q]));
    return [!!on, false];
  } catch {
    return [false, false];
  }
})();
// настоящие поверхности города из сжатых картинок (tex.js, pave.js): только полный режим. Самих картинок в git нет, их собирает tools/tex/build.py;
// нет хотя бы одного из общих файлов: игра идёт на прежних материалах и ничего не ждёт. Для проверок (setmap.js): dbg_tex = none картинок будто нет, nobc без сжатия
const DBG = localStorage.getItem('dbg_tex');
if (DBG == 'nobc') window.__nobc = 1;
// ULTRA: выбрана «Ультра» и видеокарта её тянет. Сюда всё дорогое: дальше настоящие деревья, длиннее и чётче отражения, плотнее тени в углах и лучи
export const ULTRA = (() => {
  try {
    return !LITE && JSON.parse(localStorage.getItem('pk_opt2') || '{}').q === 3;
  } catch {
    return false;
  }
})();
export const RICH =
  !LITE &&
  DBG != 'none' &&
  (await Promise.all(['g_lo.bc', 'w_lo.bc'].map(p => fetch('assets/tex/' + p, { method: 'HEAD' }).then(q => q.ok, () => false)))).every(Boolean);
// глубина карт теней в метрах: её знают шейдеры, поэтому менять только здесь
export const SHD = { near: { half: LOW ? 34 : 46, far: 420 }, mid: { half: 130, far: 620 }, far: { far: 3600 } };
// Листве и траве мягкий край тени не виден: им тень из одной выборки (soft: из девяти вблизи), а не как машине
export const thriftShadow = soft => [
  '#include <lights_fragment_begin>',
  `${soft ? '#define nearShadow(r,m,s,c,b) pcf3(m,s,c,b)' : '#define nearShadow(r,m,s,c,b) textureLod(m,vec3((c).xy,(c).z-(b)),0.)\n#define pcf3(m,s,c,b) textureLod(m,vec3((c).xy,(c).z-(b)),0.)'}
#include <lights_fragment_begin>
#undef nearShadow${soft ? '' : '\n#undef pcf3'}`,
];
const C = T.ShaderChunk;
// Солнце одно, а карт теней три: рядом с машиной каждый кадр, до 230 м только дома и деревья (раз в несколько кадров), вдали на всю трассу
{
  let s = C.lights_fragment_begin;
  /* погасшие и далёкие лампы не считаем совсем */ {
    const cut = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'),
      K = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
    s =
      s
        .slice(0, cut)
        .split(K)
        .join('if(dot(directLight.color,vec3(1.))>.0015){' + K + '}')
        // свет своих фар упирается в машины впереди
        .replace(
          'getSpotLightInfo( spotLight, geometryPosition, directLight );',
          'getSpotLightInfo( spotLight, geometryPosition, directLight );\n{vec3 sd_=geometryPosition-spotLight.position;float sl_=length(sd_);directLight.color*=1.-.80*smoothstep(.02,.24,dot(sd_,viewMatrix[1].xyz)/max(sl_,.01))*smoothstep(60.,16.,sl_);}\n#ifdef CSHON\nif(uHl.w>0.&&uCn>1&&dot(directLight.color,vec3(1.))>.0015)directLight.color*=carSh(cshP,uHl.xyz,1);\n#endif',
        ) + '\n#if NUM_SPOT_LIGHTS > 0\nreflectedLight.directSpecular/=1.+2.2*max(reflectedLight.directSpecular.r,max(reflectedLight.directSpecular.g,reflectedLight.directSpecular.b));\n#endif\n' + s.slice(cut); // свои фары в стекле стены прямо впереди давали белый шар на полэкрана
  }
  const a = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),
    b = s.indexOf('#pragma unroll_loop_end', a),
    e = s.indexOf('#endif', b) + 6;
  // лёгкий режим: ближняя карта знает только машины, дома и деревья лежат в средней, дальше общая на всю трассу
  const lowS = `vec3 q=vDirectionalShadowCoord[0].xyz;vec2 m=abs(q.xy-.5)*2.;float S=1.;if(max(m.x,m.y)<.985&&q.z<1.)S=textureLod(uSA,vec3(q.xy,q.z-(SHB+.02+.06*sl)/${(SHD.near.far - 1).toFixed(1)}),0.);
  if(S>0.){vec3 u=q*uMs.xyz+uMo;vec2 n=abs(u.xy-.5)*2.;if(max(n.x,n.y)<.985&&u.z<1.&&u.z>0.)S*=pcf3(uSM,vec2(uMs.w),u,(.08+.20*sl)/${(SHD.mid.far - 1).toFixed(1)});else{vec3 w=vDirectionalShadowCoord[1].xyz;if(w.z<1.&&min(w.x,w.y)>0.&&max(w.x,w.y)<1.)S*=textureLod(uSB,vec3(w.xy,w.z-(.6+.7*sl)/${(SHD.far.far - 1).toFixed(1)}),0.);}}
  directLight.color*=S;}`;
  C.lights_fragment_begin =
    s.slice(0, a) +
    `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
 DirectionalLight directionalLight=directionalLights[0];getDirectionalLightInfo(directionalLight,directLight);
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
 if(receiveShadow){float nl_=max(abs(dot(nonPerturbedNormal,directLight.direction)),.12),sl=min(sqrt(1.-nl_*nl_)/nl_,5.);
  ${LOW ? lowS : `vec3 q=vDirectionalShadowCoord[0].xyz;vec2 m=abs(q.xy-.5)*2.;float k=smoothstep(.88,.98,max(m.x,m.y));if(q.z>1.)k=1.;float S=1.;
  if(k<1.)S=${LITE ? 'pcf3(uSA,directionalLightShadows[0].shadowMapSize,q,(SHB+.02+.05*sl)/' : 'nearShadow(directionalShadowMap[0],uSA,directionalLightShadows[0].shadowMapSize,q,(SHB+.026*sl)/'}${(SHD.near.far - 1).toFixed(1)});
  if(k>0.){float F=1.;${
    LITE
      ? ''
      : `vec3 u=q*uMs.xyz+uMo;vec2 n=abs(u.xy-.5)*2.;float g=smoothstep(.90,.99,max(n.x,n.y));if(u.z>1.||u.z<0.)g=1.;
   if(g<1.)F=pcf3(uSM,vec2(uMs.w),u,(.05+.16*sl)/${(SHD.mid.far - 1).toFixed(1)});if(g>0.)`
  }{vec3 w=vDirectionalShadowCoord[1].xyz;float B=(w.z>1.||min(w.x,w.y)<0.||max(w.x,w.y)>1.)?1.:${LITE ? 'textureLod(uSB,vec3(w.xy,w.z-(.55+.75*sl)/' : 'pcf3(uSB,directionalLightShadows[1].shadowMapSize,w,(.45+.62*sl)/'}${(SHD.far.far - 1).toFixed(1)})${LITE ? ',0.)' : ''};${LITE ? 'F=B;' : 'F=mix(F,B,g);'}}S=mix(S,F,k);}
  directLight.color*=S;}`}
 #endif
${LOW ? '' : `
 #ifdef USE_FOG
 if(uCl.z>0.&&dot(nonPerturbedNormal,directLight.direction)>0.){vec3 c_=textureLod(uNz,(vFogW.xz+cameraPosition.xz)*uCl.w+uCl.xy,2.).rgb;directLight.color*=1.-uCl.z*smoothstep(.45,.60,c_.b*.7+c_.g*.3);}
 #endif`}
 RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#endif` +
    s.slice(e);
}
// лёгкий режим: у шероховатого (стены, дорога, земля) отражение неба почти то же, что рассеянный свет, второй раз небо не читаем
if (LOW)
  C.lights_fragment_maps = C.lights_fragment_maps.replace(
    'radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );',
    '#ifdef STANDARD\nif(material.roughness>.62)radiance+=iblIrradiance*.3183;else\n#endif\nradiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);',
  );
// Дно улицы видит меньше неба, чем крыша: рассеянный свет внизу слабее, у самой земли теплее от отражённого солнца
C.lights_fragment_maps +=
  '\n#if defined(USE_FOG)&&defined(RE_IndirectDiffuse)&&defined(USE_ENVMAP)&&defined(STANDARD)\n{vec3 nw_=inverseTransformDirection(geometryNormal,viewMatrix);float y_=vFogW.y+cameraPosition.y;float a_=mix(uAmb.x,1.,smoothstep(-1.,uAmb.y,y_)*(1.-.35*abs(nw_.y)));iblIrradiance*=a_;iblIrradiance+=uAmbG*(.5-.5*nw_.y+.25*(1.-abs(nw_.y)))*exp(-max(y_,0.)*.10);radiance*=mix(a_,1.,.45);}\n#endif';
// Край тени: четыре сглаженных чтения ложатся в ровную кривую 3 на 3 точки, без ступенек (раскладка весов И. Кастаньо, код по образцу MJP Shadows, MIT).
// Рядом с машиной сначала пять проб ищут, кто заслоняет солнце: никто, сразу свет; все, сразу тень (так считается почти вся дорога).
// На краю ширина размытия растёт с расстоянием до предмета: у колеса кромка резкая, от крыши и веток мягкая
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(
  'float getShadow(',
  `
#ifndef SHB
#define SHB .012
#endif
uniform highp sampler2DShadow uSA,uSM,uSB;uniform vec4 uMs;uniform vec3 uMo;
	float pcf3(highp sampler2DShadow m,vec2 sz,vec3 c,float bias){c.z-=bias;vec2 u=c.xy*sz,b=floor(u+.5),f=u+.5-b,t=1./sz;b=(b-.5)*t;vec2 w0=3.-2.*f,w1=1.+2.*f,o0=(2.-f)/w0-1.,o1=f/w1+1.;
	 return (w0.x*w0.y*textureLod(m,vec3(b+o0*t,c.z),0.)+w1.x*w0.y*textureLod(m,vec3(b+vec2(o1.x,o0.y)*t,c.z),0.)+w0.x*w1.y*textureLod(m,vec3(b+vec2(o0.x,o1.y)*t,c.z),0.)+w1.x*w1.y*textureLod(m,vec3(b+o1*t,c.z),0.))/16.;}
	float dpR(sampler2D r,vec2 u){return unpackRGBAToDepth(textureLod(r,u,0.));}
	float nearShadow(sampler2D r,highp sampler2DShadow m,vec2 sz,vec3 c,float bias){vec2 t=1./sz;float z0=c.z-bias*2.2,d=dpR(r,c.xy),b=step(d,z0),R=1.;vec4 e=vec4(dpR(r,c.xy+t*vec2(4.1,1.6)),dpR(r,c.xy+t*vec2(-1.6,4.1)),dpR(r,c.xy+t*vec2(-4.1,-1.6)),dpR(r,c.xy+t*vec2(1.6,-4.1))),k=step(e,vec4(z0));float n=b+dot(k,vec4(1.));
	 if(n>.5){/* во сколько точек карты расплывается край: от колеса меньше одной, от крыши четыре */float w=max((c.z-(b*d+dot(k,e))/n)*${(SHD.near.far - 1).toFixed(1)}*.020/(${(SHD.near.half * 2).toFixed(1)}*t.x),.75);if(n>4.5&&w<1.2)return 0.;R=0.;c.z-=bias*(.6+min(w,2.2)*1.1);
	  if(w<1.95){vec2 g=t*w;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)R+=textureLod(m,vec3(c.xy+vec2(i,j)*g,c.z),0.)*float((2-abs(i))*(2-abs(j)));R*=.0625;}
	  else{/* далёкий предмет: шестнадцать проб, но в сплошной тени хватает восьми */vec2 g=t*min(w*.82,2.2);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;R+=textureLod(m,vec3(c.xy+o*.5*g,c.z),0.)*9.+textureLod(m,vec3(c.xy+o*1.5*g,c.z),0.);}
	   if(n<4.5||R>0.)for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;R+=(textureLod(m,vec3(c.xy+o*vec2(.5,1.5)*g,c.z),0.)+textureLod(m,vec3(c.xy+o*vec2(1.5,.5)*g,c.z),0.))*3.;}R*=.015625;}}return R;}
	float getShadow(`,
);
// цвет неба в сторону d (без облаков) лежит в картинке fogMap, её считает sky.js
export const SKYFN = `uniform vec3 uTod;vec3 skyLin(vec3 c){return c;}
vec2 eq(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}`;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogW=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG
varying vec3 vFogW;uniform float fogDensity;uniform vec3 fogColor;uniform sampler2D fogMap;uniform vec3 uSun;uniform vec4 uAmb,uCl;uniform sampler2D uNz;uniform vec3 uAmbG;uniform vec4 uFk;${SKYFN}
#endif`;
// Дымка лежит внизу и редеет кверху: дно улицы вдали тает раньше крыш. Цвет у неё тот же, что у неба в эту сторону.
// Синее рассеивается быстрее красного, поэтому дальние планы голубеют слоями, а не просто бледнеют; к солнцу воздух гуще и светится
C.fog_fragment = `#ifdef USE_FOG
#ifndef STANDARD
{/* светящиеся трубки и полосы: вдали яркие точки, вблизи ровная цветная линия */float g_=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b)),c_=mix(.95,30.,smoothstep(3.,34.,length(vFogW)));if(g_>c_)gl_FragColor.rgb*=c_/g_;}
#endif
{float D=length(vFogW);vec3 dr=vFogW/max(D,.001);float e_=vFogW.y*.022,h_=exp(-clamp(cameraPosition.y+4.,-16.,160.)*.022)*(abs(e_)>.004?(1.-exp(-e_))/e_:1.-.5*e_);
float s_=max(dot(dr,uSun),0.);float o_=D*fogDensity*(.30+1.25*h_)*(1.+uFk.w*s_*s_*s_);vec3 F=1.-exp(-(o_+o_*o_*.30)*uFk.xyz);
gl_FragColor.rgb=mix(gl_FragColor.rgb,textureLod(fogMap,eq(vec3(dr.x,max(dr.y,0.),dr.z)),0.).rgb,F);}
#endif`;
const share = s => {
  const u = s.uniforms;
  u.fogMap = U.fogMap;
  u.uSun = U.sun;
  u.uTod = U.tod;
  u.uAmb = U.amb;
  u.uAmbG = U.ambG;
  u.uFk = U.fk;
  u.uCl = U.cl;
  u.uNz = U.noiseT;
  u.uSA = U.sA;
  u.uSM = U.sM;
  u.uSB = U.sB;
  u.uMs = U.mS;
  u.uMo = U.mO;
};
// и тем материалам, которые идут без fx
T.Material.prototype.onBeforeCompile = function (s) {
  if (!this.isShaderMaterial) share(s);
};
export function fx(m, o = {}) {
  if (LITE && m.clearcoat > 0 && !/^paint/.test(o.key || '')) m.clearcoat = 0;
  Object.defineProperty(m, 'own', { value: o.u || {}, configurable: true, enumerable: false }); // свои числа материала: трещины стекла меняет shard.js
  if (o.dyn === 0) m.userData.sky = 1; // отражает только небо: это нужно знать и общей сетке машины (skin.js)
  m.onBeforeCompile = s => {
    share(s);
    for (const k in o.u || {}) s.uniforms[k] = o.u[k];
    if (o.dyn != null) {
      s.uniforms.uDyn = U.dyn;
      s.uniforms.uDynK = U.dynK;
      s.uniforms.uDy = { value: o.dyn };
      s.uniforms.uRn = U.rn;
      s.uniforms.uRt = U.time;
    }
    if (s.known) return; // программа уже собрана для такого же материала
    for (const [a, b] of o.v || []) s.vertexShader = s.vertexShader.replace(a, b);
    for (const [a, b] of o.f || []) s.fragmentShader = s.fragmentShader.replace(a, b);
    if (o.vp) s.vertexShader = o.vp + '\n' + s.vertexShader;
    if (o.fp) s.fragmentShader = o.fp + '\n' + s.fragmentShader;
    // dyn: 1 живое отражение улицы, 0 только небо (резина, ткань). Это число, а не вид шейдера: программа на всё одна
    if (o.dyn != null) {
      s.fragmentShader = '#define SHB mix(.012,.09,uDy)\n' + s.fragmentShader; // фигура для тени чуть отличается от кузова, без запаса он рябит
      const c = C.envmap_physical_pars_fragment.replace(
        'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );',
        'vec4 envMapColor=textureCubeUV(envMap,envMapRotation*reflectVec,roughness);vec3 dy=textureLod(uDyn,reflectVec,roughness*log2(float(textureSize(uDyn,0).x))).rgb;envMapColor.rgb=mix(envMapColor.rgb,dy/max(envMapIntensity,.01),uDynK*uDy);',
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <envmap_physical_pars_fragment>',
        'uniform samplerCube uDyn;uniform float uDynK,uDy;\n' + c,
      );
      if (!/^glass/.test(o.key || '')) {
        s.vertexShader = 'varying vec3 vBd,vBn;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvBd=transformed;vBn=objectNormal;');
        s.fragmentShader =
          'uniform vec4 uRn;uniform float uRt;uniform mat3 normalMatrix;varying vec3 vBd,vBn;\n' +
          BEAD +
          s.fragmentShader.replace('void main() {', (/^paint/.test(o.key || '') && !LOW ? GLINT : '') + 'void main() {').replace(
            '#include <clearcoat_normal_fragment_maps>',
            (/^paint/.test(o.key || '') && !LOW ? '#include <clearcoat_normal_fragment_maps>\nif(metalnessFactor>.3)totalEmissiveRadiance+=glint(vBd,normal,normalize(vViewPosition),metalnessFactor*(1.-uRn.w*.6))*(diffuseColor.rgb*2.+.35);' : '#include <clearcoat_normal_fragment_maps>') +
              '\nif(uRn.w>.02&&uDyM>.5&&length(vViewPosition)<16.){vec3 b_=normalMatrix*bead(vBd,normalize(vBn),uRt)*uRn.w;normal=normalize(normal+b_);\n#ifdef USE_CLEARCOAT\nclearcoatNormal=normalize(clearcoatNormal+b_);\n#endif\n}'.replace('uDyM', o.key == 'uber' ? 'vQ_.w' : 'uDy'),
          );
      }
    }
  };
  m.customProgramCacheKey = () => o.key || (o.dyn != null ? 'dyn' : 'std');
  return m;
}

export const STREET = `uniform vec4 uRdP,uRdT;uniform float uNight;
float sh1(float p){return fract(sin(p*127.1)*43758.5453);}
vec3 street(vec3 wp,vec3 r,float rough){vec2 rel=wp.xz-uRdP.xz;float s0=uRdP.w+dot(rel,uRdT.xy),d0=dot(rel,vec2(uRdT.y,-uRdT.x)),rs=dot(r.xz,uRdT.xy),rd=dot(r.xz,vec2(uRdT.y,-uRdT.x)),h0=wp.y-uRdP.y,b=1.+rough*3.;vec3 o=vec3(0.);
 if(r.y>.04&&uRdT.z<1.5){float t=(8.2-h0)/r.y,s=s0+rs*t,d=d0+rd*t;for(int k=0;k<2;k++){float sg=k==0?1.:-1.,q=s-(k==0?0.:40.);float e=abs(fract(q/80.+.5)-.5)*80.;float a=max(0.,e-1.5)/(1.1*b),c=max(0.,abs(d-sg*6.2)-.45)/(.7*b);o+=vec3(1.,.74,.46)*exp(-a*a-c*c)*(9./b)*smoothstep(95.,20.,t);}}
 if(abs(rd)>.03&&uRdT.z<.5){float sg=sign(rd),t=(sg*15.5-d0)/rd,y=h0+r.y*t,s=s0+rs*t;if(y>.1&&y<30.){float c=floor(s/5.2),f=fract(s/5.2),h=sh1(c+sg*57.),fa=smoothstep(160.,30.,t);float win=smoothstep(.3,.7,y)*smoothstep(4.3,3.7,y)*smoothstep(.02,.02+.05*b,f)*smoothstep(1.,1.-.05*b-.02,f);vec3 w=mix(vec3(1.,.72,.42),vec3(.85,.92,1.),step(.72,h));o+=w*win*(.55+.9*h)*1.15*fa;
   float sn=smoothstep(4.4,4.55,y)*smoothstep(5.6,5.4,y);vec3 nc=.55+.45*cos(6.2832*(sh1(floor(s/10.4)+sg*31.)+vec3(0.,.33,.67)));o+=nc*nc*sn*1.15*fa*step(.35,h)*smoothstep(.02,.12,f)*smoothstep(.98,.88,f);
   if(y>6.){vec2 q=vec2(s/2.6,y/3.4),i=floor(q),z=fract(q);float on=step(.66,sh1(i.x*3.1+i.y*17.7+sg));o+=mix(vec3(1.,.68,.36),vec3(.7,.84,1.),step(.7,sh1(i.x+i.y*5.3)))*on*step(.22,z.x)*step(z.x,.78)*step(.25,z.y)*step(z.y,.85)*.42*fa;}}}
 return o*uNight;}`;
// кривая: контраст, плечо, самое яркое место, серое на входе и на выходе
export const curve = (a, d, M, mi, mo) => {
  const A = Math.pow(M, a),
    B = Math.pow(M, a * d),
    p = Math.pow(mi, a),
    q = Math.pow(mi, a * d),
    k = (B - q) * mo;
  return new T.Vector4(a, d, (-p + A * mo) / k, (B * p - A * q * mo) / k);
};
const NM = LOW ? 4 : 6; // ступеней свечения
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(r, q) {
    this.r = r;
    this.scene = new T.Scene();
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const mk = (f, u) =>
      new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + f, uniforms: u, depthTest: false, depthWrite: false });
    // уменьшение вдвое: цвет ярких мест для свечения, а в прозрачности средняя яркость, по ней ставится выдержка
    this.down = mk(
      `uniform sampler2D t;uniform vec2 px;uniform float first;void main(){vec3 s=vec3(0.);float w=0.,A=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec4 q=textureLod(t,v+vec2(i,j)*px*1.3,0.);vec3 c=min(q.rgb,vec3(60.));float k=(i==0?2.:1.)*(j==0?2.:1.);if(first>.5){float l=max(c.r,max(c.g,c.b));A+=k*log2(clamp(dot(c,vec3(.25,.6,.15)),.002,6.));k*=1./(1.+l*.35);c*=smoothstep(.62,3.,l);c=max(mix(vec3(dot(c,vec3(.33))),c,1.28),0.);}else A+=k*q.a;s+=c*k;w+=k;}gl_FragColor=vec4(s/w,A*.0625);}`,
      { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } },
    );
    this.up = mk(
      `uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec4 s=vec4(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=textureLod(t,v+vec2(i,j)*px,0.)*((i==0?2.:1.)*(j==0?2.:1.));s*=.0625;vec4 c=textureLod(b,v,0.);gl_FragColor=vec4(c.rgb+s.rgb*k,mix(s.a,c.a,.30));}`,
      { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, k: { value: 0.9 } },
    );
    // выдержка: одна точка, привыкает к свету плавно, как глаз
    this.ex = mk(
      `uniform sampler2D t,o;uniform float k,key,lim;void main(){float s=0.,w=0.;for(int i=0;i<8;i++)for(int j=0;j<6;j++){vec2 u=(vec2(i,j)+.5)/vec2(8.,6.);float q=1.-.6*length((u-vec2(.5,.45))*vec2(1.2,1.4));s+=textureLod(t,u,0.).a*q;w+=q;}s/=w;float e=clamp((key-s)*.34,-lim,lim);vec2 p=textureLod(o,vec2(.5),0.).rg;gl_FragColor=vec4(mix(p.r,e,k),mix(p.g,s,k),s,1.);}`,
      { t: { value: null }, o: { value: null }, k: { value: 1 }, key: { value: -2.2 }, lim: { value: 0.3 } },
    );
    // Затенение углов: в двух плоскостях ищем, насколько закрыто небо (способ GTAO, Х. Хименес и др., 2016; своя запись).
    // Заодно короткая тень от солнца по глубине кадра: бордюр, трава, детали кузова прижаты к земле там, где карта теней уже грубая
    const DEP = `uniform sampler2D dep;uniform vec2 nf,ts;float ld(vec2 u){return nf.x*nf.y/(nf.y-textureLod(dep,u,0.).x*(nf.y-nf.x));}vec3 vp(vec2 u){float z=ld(u);return vec3((u*2.-1.)*ts*z,-z);}`;
    this.ao = mk(
      `${DEP}uniform vec2 px;uniform float R,cs;uniform vec3 sv;
     void main(){float z=ld(v);if(z>130.){gl_FragColor=vec4(1.,z,1.,1.);return;}vec3 P=vp(v);
      vec3 r=vp(v+vec2(px.x,0.))-P,l=P-vp(v-vec2(px.x,0.)),u=vp(v+vec2(0.,px.y))-P,b=P-vp(v-vec2(0.,px.y));vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b)),V=normalize(-P);
      ivec2 g=ivec2(gl_FragCoord.xy)&3;float n1=float((g.x*4+g.y*7+((g.x^g.y)&1)*8)&15)/16.,n2=float((g.x*11+g.y*5)&15)/16.;
      float W=R*(1.+z*.035),sr=clamp(W*.5/(ts.y*z),px.y*4.,.30),A=0.;
      for(int i=0;i<${ULTRA ? 3 : 2};i++){float f=(float(i)+n1)*${ULTRA ? '1.0471976' : '1.5707963'};vec2 d=vec2(cos(f),sin(f));vec3 dv=vec3(d,0.),o=dv-dot(dv,V)*V,ax=normalize(cross(dv,V)),pn=N-ax*dot(N,ax);float pl=length(pn),cn=clamp(dot(pn,V)/max(pl,1e-4),-1.,1.),n=sign(dot(o,pn))*acos(cn);
       vec2 lo=vec2(cos(n+1.5707963),cos(n-1.5707963)),h=lo;d.x*=ts.y/ts.x;
       for(int k=0;k<${LITE ? 3 : ULTRA ? 6 : 4};k++){float s=(float(k)+.25+.75*n2)/${LITE ? '3.' : ULTRA ? '6.' : '4.'};s*=s;vec2 q=d*(sr*s+px.y);vec3 a=vp(v+q)-P,c=vp(v-q)-P;vec2 L=vec2(length(a),length(c)),w=clamp(1.-L*L/(W*W),0.,1.);vec2 H=vec2(dot(a,V),dot(c,V))/L;h=max(h,mix(lo,H,w));}
       float h0=-acos(clamp(h.y,-1.,1.)),h1=acos(clamp(h.x,-1.,1.));A+=pl*.25*((cn+2.*h0*sin(n)-cos(2.*h0-n))+(cn+2.*h1*sin(n)-cos(2.*h1-n)));}
      A=clamp(A*${ULTRA ? '.3333' : '.5'},0.,1.);A=mix(A,1.,smoothstep(80.,130.,z));
      float C=1.;if(${LITE ? 'false' : 'cs>0.'}&&z<75.){float nl=dot(N,sv);if(nl>.02){float L=.16+.018*z,j=n2;vec3 p0=P+N*(.004+.0016*z);for(int k=0;k<8;k++){float s=(float(k)+.3+.7*j)*.125;vec3 q=p0+sv*L*s;vec2 e=q.xy/(-q.z*ts)*.5+.5;float dz=-q.z-ld(e);if(dz>.004+.0012*z&&dz<.10+.02*z){C=smoothstep(.55,1.,s);break;}}C=mix(1.,C,smoothstep(.02,.18,nl)*smoothstep(75.,45.,z));}}
      gl_FragColor=vec4(A,z,C,1.);}`,
      {
        dep: { value: null },
        px: { value: new T.Vector2() },
        nf: { value: new T.Vector2() },
        ts: { value: new T.Vector2() },
        R: { value: 1.5 },
        cs: { value: 0 },
        sv: { value: new T.Vector3() },
      },
    );
    // сглаживание затенения вдоль строки и столбца, не переступая через края предметов
    this.aob = mk(
      `uniform sampler2D t;uniform vec2 d;void main(){vec3 c=textureLod(t,v,0.).rgb;vec2 s=c.rb;float w=1.,z=c.g,k=1./(.02+.012*z);for(int i=-3;i<=3;i++){if(i==0)continue;vec3 q=textureLod(t,v+d*float(i),0.).rgb;float e=max(0.,1.-abs(q.g-z)*k)*(1.-.18*abs(float(i)));s+=q.rb*e;w+=e;}s/=w;gl_FragColor=vec4(s.x,z,s.y,1.);}`,
      { t: { value: null }, d: { value: new T.Vector2() } },
    );
    this.sha = mk(
      `uniform sampler2D t;uniform vec2 c;void main(){vec3 s=vec3(0.);vec2 d=(c-v)/30.;float w=1.;for(int i=0;i<30;i++){vec3 k=textureLod(t,clamp(v+d*float(i),0.,1.),0.).rgb;s+=max(k-1.15,vec3(0.))*w;w*=.955;}gl_FragColor=vec4(min(s/30.,vec3(2.2))*vec3(.075,.060,.042),1.);}`,
      { t: { value: null }, c: { value: new T.Vector2() } },
    );
    // Свет в воздухе: идём от камеры и смотрим по картам теней, где солнце доходит, а где его держат дом или крона. Поэтому лучи стоят между домами и под деревьями, даже когда солнца в кадре нет.
    // Считается в четверть размера, соседние точки берут разные места, потом всё сглаживается (vlb), там же прибавляется сияние вокруг солнца (sha)
    this.vol = mk(
      `uniform sampler2D dep;uniform highp sampler2DShadow uSM,uSB;uniform mat4 iVP,mA,mB;uniform vec4 uMs;uniform vec3 uMo,cp,sd,cl;uniform float gy;
     void main(){vec4 w=iVP*vec4(vec3(v,textureLod(dep,v,0.).x)*2.-1.,1.);vec3 p=w.xyz/w.w-cp;float L=length(p),M=min(L,180.),s=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 r=p/L;
      for(int i=0;i<${ULTRA ? 24 : 14};i++){float u=(float(i)+j)/${ULTRA ? '24.' : '14.'},t=M*u*u;vec3 P=cp+r*t,q=(mA*vec4(P,1.)).xyz*uMs.xyz+uMo;vec2 n=abs(q.xy-.5);float S=1.;if(max(n.x,n.y)<.49&&q.z>0.&&q.z<1.)S=textureLod(uSM,vec3(q.xy,q.z-.0004),0.);else{q=(mB*vec4(P,1.)).xyz;n=abs(q.xy-.5);if(max(n.x,n.y)<.5&&q.z<1.)S=textureLod(uSB,vec3(q.xy,q.z-.0003),0.);}
       s+=S*u*exp(-clamp(P.y-gy,0.,200.)*.028-t*.007);}
      float m=dot(r,sd),h=.30*.4375/pow(1.5625-1.5*m,1.5)+.12;gl_FragColor=vec4(min(cl*s*M*h*${ULTRA ? '.00007' : '.00012'},vec3(3.)),1.);}`,
      { dep: { value: null }, uSM: U.sM, uSB: U.sB, iVP: { value: new T.Matrix4() }, mA: U.smA, mB: U.smB, uMs: U.mS, uMo: U.mO, cp: { value: new T.Vector3() }, sd: U.sun, cl: { value: new T.Vector3() }, gy: { value: 0 } },
    );
    this.vlb = mk(
      `uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 s=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=textureLod(t,v+vec2(i,j)*px*1.33,0.).rgb*((i==0?2.:1.)*(j==0?2.:1.));gl_FragColor=vec4(s*.0625+textureLod(b,v,0.).rgb*k,1.);}`,
      { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } },
    );
    // Ночью в воздухе светятся фонари: для каждого из восьми ближайших свет, рассеянный вдоль луча взгляда, считается готовой формулой (интеграл точечного источника),
    // и обрывается там, где взгляд упёрся в дом или машину. Поэтому ореол глубокий, не просвечивает сквозь стены и не требует шагов по лучу
    this.air = mk(
      `uniform sampler2D dep;uniform mat4 iVP;uniform vec4 L[8];uniform vec3 cp;uniform float k;
     void main(){vec4 w=iVP*vec4(vec3(v,textureLod(dep,v,0.).x)*2.-1.,1.);vec3 p=w.xyz/w.w-cp;float T=length(p);vec3 r=p/T;T=min(T,220.);float s=0.;
      for(int i=0;i<8;i++){vec4 l=L[i];if(l.w<=0.)continue;float b=dot(l.xyz,r),h2=max(dot(l.xyz,l.xyz)-b*b,0.),h=sqrt(h2+.55),D=length(l.xyz);float a=(atan((T-b)/h)+atan(b/h))/h;
       /* плафон светит вниз: над лампой воздух почти тёмный */float y=r.y*clamp(b,0.,T)-l.y;s+=a*l.w*mix(1.,.22,smoothstep(-.3,1.6,y))*exp(-D*.013)*smoothstep(1.5,7.,D);}
      gl_FragColor=vec4(min(vec3(1.,.70,.40)*s*k,vec3(3.)),1.);}`,
      { dep: { value: null }, iVP: { value: new T.Matrix4() }, L: U.lA, cp: { value: new T.Vector3() }, k: { value: 0 } },
    );
    this.vl = new T.Vector3(); // цвет и сила света в воздухе, 0 выключен (main.js, todSet)
    // отражения на дороге: луч идёт по кадру от мокрого места, пока не упрётся в дом, машину или фонарь. Какая дорога блестит, сказано в прозрачности кадра
    this.ssr = mk(
      `uniform sampler2D t,dep;uniform mat4 iP,Pm,iV;uniform vec3 up;uniform float time,wet,pxa;${RAINU}
     vec3 vp(vec2 u){vec4 p=iP*vec4(vec3(u,textureLod(dep,u,0.).x)*2.-1.,1.);return p.xyz/p.w;}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
     float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
     void main(){float rf=1.-textureLod(t,v,0.).a;gl_FragColor=vec4(0.);if(rf<.03)return;bool wa=rf>1.05;/* море, река, озеро */rf=min(rf,1.);vec3 P=vp(v),e=normalize(P);float fr=wa?460.:160.;if(P.z<-fr)return;vec3 w=(iV*vec4(P,1.)).xyz;
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float rg=mix(.030,.010,wet),pu=uRn.y>0.?smoothstep(.80,.97,rf):0.;vec3 dN=vec3(0.);if(uRn.y>0.){rg=mix(.024,.0015,pu);float D_=length(P);vec2 q_=rip(w.xz,D_*pxa*sqrt(1./clamp(-dot(e,up),.03,1.)))*mix(.05,.30,pu);dN=vec3(q_.x,0.,q_.y)*mat3(iV);}if(wa){rg=.004;vec2 q_=vec2(n2(w.xz*.55+time*.5)+.6*n2(w.xz*1.7-time*.9),n2(w.xz*.55+7.-time*.45)+.6*n2(w.xz*1.7+3.+time*.8))-.8;dN=vec3(q_.x,0.,q_.y)*mat3(iV)*.085;}vec3 N=normalize(up+dN+vec3(n2(w.xz*3.1)-.5,0.,n2(w.xz*3.1+9.)-.5)*rg*1.2+vec3(0.,(j-.5)*rg,0.));vec3 R=reflect(e,N);
      float F=mix(.05,1.,pow(clamp(1.+dot(e,N),0.,1.),mix(5.,3.4,wet)));if(F*rf<.012)return;
      float s=.28*(1.+.5*j),d=s,hit=0.;vec3 a=P,b=P;vec2 u=v;for(int i=0;i<${LITE ? 17 : ULTRA ? 46 : 30};i++){a=b;b=P+R*d;if(b.z>-.2)break;vec4 c=Pm*vec4(b,1.);u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float z=vp(u).z,q=z-b.z;if(q>0.&&q<.5+s*1.6){hit=1.;break;}s*=${LITE ? '1.4' : ULTRA ? '1.125' : '1.2'};d+=s;if(d>260.)break;}
      if(hit<.5)return;for(int i=0;i<5;i++){vec3 m=(a+b)*.5;vec4 c=Pm*vec4(m,1.);vec2 q=c.xy/c.w*.5+.5;if(vp(q).z-m.z>0.){b=m;u=q;}else a=m;}
      vec4 c=textureLod(t,u,0.);vec2 k=smoothstep(vec2(0.),vec2(.10,.06),u)*smoothstep(vec2(0.),vec2(.10,.02),1.-u);float o=F*rf*k.x*k.y*smoothstep(fr,fr*.56,-P.z);if(c.a<.97&&c.a>0.&&b.z>-40.)o*=.4;gl_FragColor=vec4(min(c.rgb,vec3(9.))*o,o);}`,
      {
        t: { value: null },
        dep: { value: null },
        iP: { value: new T.Matrix4() },
        Pm: { value: new T.Matrix4() },
        iV: { value: new T.Matrix4() },
        up: { value: new T.Vector3() },
        time: { value: 0 },
        wet: U.wet,
        pxa: { value: 0.001 },
        ...rainU({}),
      },
    );
    // отражение тянется вниз и размывается тем сильнее, чем дальше отражённый предмет от дороги
    this.srb = mk(
      `uniform sampler2D t;uniform vec2 px;uniform float k,k2;void main(){vec4 s=vec4(0.);float w=0.;for(int i=-6;i<=6;i++){float f=float(i),q=exp(-f*f*.055);s+=textureLod(t,v+vec2(f*k2,f*k)*px,0.)*q;w+=q;}gl_FragColor=s/w;}`,
      { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 1.6 }, k2: { value: 0.2 } },
    );
    this.ssrOn = true;
    // сглаживание готового кадра: ступеньки на ярких краях, которые не берёт обычное сглаживание
    this.aa = mk(
      `uniform sampler2D t;uniform vec2 px;float L(vec2 p){return dot(textureLod(t,p,0.).rgb,vec3(.299,.587,.114));}
     void main(){vec3 cM=textureLod(t,v,0.).rgb;float M=dot(cM,vec3(.299,.587,.114)),N=L(v+vec2(0.,px.y)),S=L(v-vec2(0.,px.y)),E=L(v+vec2(px.x,0.)),W=L(v-vec2(px.x,0.));float mx=max(M,max(max(N,S),max(E,W))),mn=min(M,min(min(N,S),min(E,W))),R=mx-mn;gl_FragColor=vec4(cM,1.);if(R<max(.035,mx*.10))return;
      float NW=L(v+vec2(-px.x,px.y)),NE=L(v+px),SW=L(v-px),SE=L(v+vec2(px.x,-px.y));float eH=abs(NW+SW-2.*W)+2.*abs(N+S-2.*M)+abs(NE+SE-2.*E),eV=abs(NW+NE-2.*N)+2.*abs(W+E-2.*M)+abs(SW+SE-2.*S);bool H=eH>=eV;
      float a=H?S:W,b=H?N:E,ga=abs(a-M),gb=abs(b-M);float st=H?px.y:px.x,la;if(ga>=gb){st=-st;la=.5*(a+M);}else la=.5*(b+M);float gs=.25*max(ga,gb);vec2 u=v;if(H)u.y+=st*.5;else u.x+=st*.5;vec2 o=H?vec2(px.x,0.):vec2(0.,px.y);
      vec2 u1=u-o,u2=u+o;float e1=L(u1)-la,e2=L(u2)-la;bool d1=abs(e1)>=gs,d2=abs(e2)>=gs;float k=1.5;for(int i=0;i<9;i++){if(d1&&d2)break;if(!d1){u1-=o*k;e1=L(u1)-la;d1=abs(e1)>=gs;}if(!d2){u2+=o*k;e2=L(u2)-la;d2=abs(e2)>=gs;}k=i<4?2.:4.;}
      float D1=H?v.x-u1.x:v.y-u1.y,D2=H?u2.x-v.x:u2.y-v.y;bool n1=D1<D2;float po=.5-min(D1,D2)/(D1+D2);bool ok=((n1?e1:e2)<0.)!=(M-la<0.);float f=ok?po:0.;float av=(2.*(N+S+E+W)+NW+NE+SW+SE)/12.,sb=clamp(abs(av-M)/R,0.,1.);sb=(-2.*sb+3.)*sb*sb;f=max(f,sb*sb*.60);vec2 q=v;if(H)q.y+=f*st;else q.x+=f*st;gl_FragColor=vec4(textureLod(t,q,0.).rgb,1.);}`,
      { t: { value: null }, px: { value: new T.Vector2() } },
    );
    const NB = 9;
    this.NB = NB;
    const mats = () => Array.from({ length: NB }, () => new T.Matrix4());
    this.fin = mk(
      `uniform sampler2D t,b,dep;uniform mat4 iVP,pVP;uniform mat4 bi[${NB}];uniform mat4 bp[${NB}];uniform int nb;uniform float exp0,mb,mbk,time,asp,fade,sat;uniform vec2 res;uniform sampler2D aoT,srT,exT;uniform vec4 tc;uniform float loc,csK;uniform float srK;uniform vec2 spx;uniform vec2 apx;uniform float aoK;uniform vec3 sp;uniform sampler2D shT;uniform float nz,ck,shp;uniform vec4 hz,sw,tint,bh;uniform float bhd;uniform vec3 grd,grc,grh;uniform vec4 vib;uniform vec2 nf;uniform float bk;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    // Кривая яркости: сжимается самый сильный канал, а соотношение цветов сохраняется, поэтому яркое остаётся цветным и только потом белеет (приём Т. Лоттеса, GDC 2016; своя запись)
    vec3 tone(vec3 x){float p=max(x.r,max(x.g,x.b));if(p<1e-5)return vec3(0.);vec3 r=x/p;float y=pow(p,tc.x);y=min(y/(pow(p,tc.x*tc.y)*tc.z+tc.w),1.);float w=y*y;w*=w;r=pow(r,vec3(mix(1.10,.84,w)));r=mix(r,vec3(1.),w*w*w*.5);vec3 a=max(x,vec3(1e-5)),k=min(pow(a,vec3(tc.x))/(pow(a,vec3(tc.x*tc.y))*tc.z+tc.w),vec3(1.));/* огонь и лампы: чем ярче, тем ближе к жёлтому и белому, как у настоящего пламени */return mix(y*r,k,smoothstep(.6,2.6,p)*.85);}
    void main(){vec2 q=v;
     if(hz.w>.01){// горячий воздух за трубами дрожит
      vec2 r=(v-hz.xy)*vec2(asp,1.);r.y*=r.y>0.?.85:1.3;float l=length(r)/hz.z;float k=hz.w*smoothstep(1.,.1,l);if(k>.002){float t=time*7.;vec2 p=v*vec2(asp,1.)/hz.z;vec2 o=vec2(sin(p.y*9.-t*2.1+sin(p.x*7.+t))+.6*sin(p.y*21.-t*3.7+p.x*5.),cos(p.x*11.+t*1.3+sin(p.y*8.-t*2.))+.6*sin(p.x*17.+p.y*14.-t*3.1));q+=o*k*hz.z*.0085;}}
     if(bh.w>.01){vec2 r=(v-bh.xy)*vec2(asp,1.);float l=length(r)+1e-4,R=bh.z;if(l<R*7.){float k=bh.w*smoothstep(R*7.,R*1.2,l);float d=R*R*1.5/l;d=min(d,l*.92);vec2 n=r/l;q-=(n*d+vec2(-n.y,n.x)*d*.35)*k/vec2(asp,1.);q=clamp(q,.001,.999);}}
     if(sw.w>.004){vec2 r=(v-sw.xy)*vec2(asp,1.);float l=length(r)+1e-4,w=max(.02,sw.z*.22),e=(l-sw.z)/w;q-=r/l/vec2(asp,1.)*sw.w*exp(-e*e*3.)*e*1.6*min(.030,sw.z*.10);q=clamp(q,.001,.999);}
     float d=textureLod(dep,q,0.).x;vec2 vel=vec2(0.);
     if(mb>0.){vec4 w=iVP*vec4(vec3(q,d)*2.-1.,1.);w/=w.w;vec4 p=w;if(d<1.)for(int i=0;i<${NB};i++){if(i>=nb)break;vec3 l=(bi[i]*w).xyz;if(abs(l.x)<1.24&&abs(l.z)<2.75&&l.y>.03&&l.y<1.35){p=bp[i]*vec4(l,1.);break;}}
      vec4 c=pVP*vec4(p.xyz,1.);vec2 o=c.xy/c.w*.5+.5;vel=(q-o)*mb*mbk;float L=length(vel*vec2(asp,1.));if(c.w<0.)vel=vec2(0.);else {/* смазываются только края кадра, дорога впереди и машины чёткие */float e_=smoothstep(.20,.75,length((q-vec2(.5,.47))*vec2(1.25,1.)));vel*=e_;L*=e_;}if(L>.010)vel*=.010/L;if(ck>0.)vel*=smoothstep(1.5,2.2,nf.x*nf.y/(nf.y-d*(nf.y-nf.x)));{/* огонь, ленты и выстрелы не смазываются вместе с дорогой под ними: у них нет своей глубины */vec3 g=textureLod(b,q,0.).rgb;vel*=1.-smoothstep(.25,1.1,max(g.r,max(g.g,g.b)));}}
     if(nz>0.){vec2 r=q-vec2(.5,.46);float l=length(r*vec2(asp*.6,1.));vel+=r*nz*.026*smoothstep(.30,.8,l);}vec4 c0_=textureLod(t,q,0.);vec3 col=min(c0_.rgb,vec3(40.));{vec2 e1=1./vec2(textureSize(t,0));vec3 nb=min(textureLod(t,q+vec2(e1.x,0.),0.).rgb,vec3(4.))+min(textureLod(t,q-vec2(e1.x,0.),0.).rgb,vec3(4.))+min(textureLod(t,q+vec2(0.,e1.y),0.).rgb,vec3(4.))+min(textureLod(t,q-vec2(0.,e1.y),0.).rgb,vec3(4.));if(max(max(col.r,nb.r*.25),max(col.g,nb.g*.25))<1.2)col=max(col+clamp((col-nb*.25)*shp,-col*.22,col*.22+.01),col*.6);}float n=1.;
     if(dot(vel,vel)>1e-7){float j=h(gl_FragCoord.xy+fract(time)*61.)-.5;for(int i=0;i<9;i++){float f=(float(i)+.5+j)/9.-.5;col+=min(textureLod(t,q+vel*f,0.).rgb,vec3(40.));n+=1.;}}
     col/=n;if(srK>0.&&c0_.a<.985){vec4 sr=textureLod(srT,q,0.);col=col*(1.-min(sr.a,.92)*(1.-smoothstep(.7,2.2,max(col.r,max(col.g,col.b)))))+sr.rgb;}
     if(nz>0.){vec2 r=(q-vec2(.5,.46));float k=nz*.004*smoothstep(.3,.8,length(r));col.r=mix(col.r,textureLod(t,q-r*k,0.).r,.35);col.b=mix(col.b,textureLod(t,q+r*k,0.).b,.35);}
     {float z0=nf.x*nf.y/(nf.y-d*(nf.y-nf.x));if(ck>0.&&z0<1.8){/* в салоне глаз привыкает к полутьме */col*=1.+1.5*(1.-smoothstep(1.,1.8,z0))*(1.-smoothstep(.15,.7,max(col.r,max(col.g,col.b))));}else if(aoK>0.&&z0<130.){vec2 p=q/apx-.5,b0=floor(p),fr=p-b0;vec3 a=vec3(0.,0.,1e-4);for(int i=0;i<2;i++)for(int j=0;j<2;j++){vec3 k=texelFetch(aoT,clamp(ivec2(b0)+ivec2(i,j),ivec2(0),textureSize(aoT,0)-1),0).rgb;float w=(i==0?1.-fr.x:fr.x)*(j==0?1.-fr.y:fr.y)+.02;w*=1./(.02+abs(k.g-z0)/(.02+.01*z0));a+=vec3(k.r,k.b,1.)*w;}a.xy/=a.z;
      float L0=dot(col,vec3(.3,.6,.1)),o=mix(1.,a.x,aoK);o=mix(o,sqrt(o),smoothstep(.35,2.5,L0)*.8);vec3 al=clamp(col/(max(max(col.r,col.g),col.b)+.02),0.,1.)*.45;col*=max(vec3(o),((al*2.0404-.3324)*o+(al*-4.7951+.6417))*o*o+(al*2.7552+.6903)*o);col*=mix(1.,.42+.58*a.y,csK*(1.-smoothstep(3.,8.,L0)));}}
     if(sp.z>0.)col+=textureLod(shT,q,0.).rgb*sp.z;{/* ореол не растёт без предела: большая яркая полоса у камеры остаётся полосой, а не стеной света */vec3 bl=min(textureLod(b,q,0.).rgb,vec3(6.))*bk;col+=bl/(1.+.55*max(bl.r,max(bl.g,bl.b)));}
     if(bh.w>.01&&nf.x*nf.y/(nf.y-textureLod(dep,v,0.).x*(nf.y-nf.x))>bhd-2.6){float l=length((v-bh.xy)*vec2(asp,1.));col*=mix(1.,smoothstep(bh.z*.70,bh.z*.80,l),bh.w);}
     vec2 e=(q-.5)*vec2(min(asp,1.6)/1.6,1.);{float vg=dot(e,e);col*=1.-vg*vib.z-vg*vg*vib.w;}
     {/* выдержка: общая и по месту. Тёмные места чуть поднимаются, яркое небо чуть гаснет, поэтому видно и там, и там */vec2 a=textureLod(exT,vec2(.5),0.).rg;float B=textureLod(b,q,0.).a;col*=exp0*exp2(a.r+clamp((a.g-B)*loc,-.55,.45));}
     float lu=dot(col,vec3(.2126,.7152,.0722));{float mx=max(col.r,max(col.g,col.b)),ch=(mx-min(col.r,min(col.g,col.b)))/(mx+.02);float wr=clamp((col.r-max(col.g,col.b))/(mx+.02),0.,1.);/* красный и янтарный сочнее: краска, фонари, закат */col=max(vec3(0.),mix(vec3(lu),col,sat*(mix(vib.x,vib.y,smoothstep(.22,.78,ch))+wr*.30*(1.-smoothstep(.5,1.5,mx)))));}if(tint.a>0.){vec3 tc=tint.rgb/max(dot(tint.rgb,vec3(.2126,.7152,.0722)),.12);col=mix(col,lu*mix(vec3(1.),tc,.75),tint.a*(1.-smoothstep(1.,3.5,lu)));}
     {vec3 sh=mix(vec3(1.),grc,(1.-smoothstep(0.,.30,lu))*grd.y);col*=sh;col*=mix(vec3(1.),grh,smoothstep(.25,1.3,lu)*grd.z);}
     col=tone(col);col=mix(col,col*col*(3.-2.*col),grd.x);
     col=pow(clamp(col,0.,1.),vec3(1./2.2));col+=(h(gl_FragCoord.xy*.7+fract(time*7.)*91.)-.5)*.007;gl_FragColor=vec4(col*fade,1.);}`,
      {
        t: { value: null },
        b: { value: null },
        dep: { value: null },
        iVP: { value: new T.Matrix4() },
        pVP: { value: new T.Matrix4() },
        bi: { value: mats() },
        bp: { value: mats() },
        nb: { value: 0 },
        exp0: { value: 1 },
        mb: { value: 1 },
        mbk: { value: 1 },
        time: { value: 0 },
        asp: { value: 1 },
        fade: { value: 1 },
        sat: { value: 1.04 },
        res: { value: new T.Vector2() },
        aoT: { value: null },
        apx: { value: new T.Vector2() },
        aoK: { value: 1 },
        srT: { value: null },
        srK: { value: 1 },
        spx: { value: new T.Vector2() },
        sp: { value: new T.Vector3() },
        shT: { value: null },
        nz: { value: 0 },
        ck: { value: 0 },
        shp: { value: 0.3 },
        hz: { value: new T.Vector4() },
        sw: { value: new T.Vector4() },
        tint: { value: new T.Vector4() },
        bh: { value: new T.Vector4() },
        bhd: { value: 0 },
        grd: { value: new T.Vector3(0.3, 0.6, 0.6) },
        grc: { value: new T.Vector3(0.82, 0.95, 1.18) },
        grh: { value: new T.Vector3(1.035, 1, 0.95) },
        vib: { value: new T.Vector4(0.86, 1.16, 0.42, 0.55) },
        nf: { value: new T.Vector2(0.1, 1000) },
        bk: { value: 0.16 },
        exT: { value: null },
        tc: { value: curve(1.8, 0.965, 9, 0.18, 0.145) },
        loc: { value: 0.12 },
        csK: { value: 0 },
      },
    );
    this.black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.black.needsUpdate = true;
    this.first = true;
    this.ray = 1; // сила лучей от солнца
  }
  size(w, h, msaa) {
    U.resH.value = h;
    const was = !!this.rt;
    if (was && this.rt.width === w && this.rt.height === h && this.rt.samples === msaa) return;
    this.rt?.dispose();
    this.rt?.depthTexture.dispose();
    const o = { type: T.HalfFloatType, samples: msaa, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) };
    this.rt = new T.WebGLRenderTarget(w, h, o);
    this.mips?.forEach(m => {
      m[0].dispose();
      m[1].dispose();
    });
    this.mips = [];
    let a = w,
      b = h;
    // лёгкий режим сразу сжимает кадр вчетверо и делает четыре ступени вместо шести: свечение то же на глаз, проходов на пять меньше
    if (LOW) {
      a >>= 1;
      b >>= 1;
    }
    for (let i = 0; i < NM; i++) {
      a = Math.max(2, a >> 1);
      b = Math.max(2, b >> 1);
      const q = () => new T.WebGLRenderTarget(a, b, { type: T.HalfFloatType, depthBuffer: false });
      this.mips.push([q(), q()]);
    }
    this.ldr?.dispose();
    this.ldr = new T.WebGLRenderTarget(w, h, { depthBuffer: false });
    this.aa.uniforms.px.value.set(1 / w, 1 / h);
    this.fin.uniforms.asp.value = w / h;
    this.aoRT?.dispose();
    this.aoRT = new T.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), {
      depthBuffer: false,
      type: T.HalfFloatType,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
    this.vlR?.forEach(q => q.dispose());
    this.vlR = LITE ? null : [0, 1].map(() => new T.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), { depthBuffer: false, type: T.HalfFloatType }));
    this.srRT?.dispose();
    const sk = ULTRA ? 0.72 : 0.5; // «Ультра»: отражения чётче
    this.srRT = new T.WebGLRenderTarget(Math.max(2, (w * sk) | 0), Math.max(2, (h * sk) | 0), { depthBuffer: false, type: T.HalfFloatType });
    for (const k of ['ao2', 'sr2']) {
      this[k]?.dispose();
      this[k] = (k == 'ao2' ? this.aoRT : this.srRT).clone();
    }
    this.exR ||= [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }));
    this.fin.uniforms.spx.value.set(1 / this.srRT.width, 1 / this.srRT.height);
    this.fin.uniforms.srT.value = this.srRT.texture;
    this.fin.uniforms.apx.value.set(1 / this.aoRT.width, 1 / this.aoRT.height);
    if (!was) this.first = true; // новый размер (другая ступень скорости, окно) не сбрасывает выдержку: картинка не вспыхивает
  }
  pass(m, rt) {
    this.quad.material = m;
    this.r.setRenderTarget(rt);
    this.r.render(this.scene, this.cam);
  }
  render(scene, cam) {
    const r = this.r,
      f = this.fin.uniforms;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, cam);
    const vp = this._vp || (this._vp = new T.Matrix4());
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const cut = this.first;
    if (cut) {
      f.pVP.value.copy(vp);
      this.first = false;
    }
    f.iVP.value.copy(vp).invert();
    const ar = r.shadowMap.autoUpdate;
    let s = this.rt;
    for (let i = 0; i < NM; i++) {
      const u = this.down.uniforms,
        w = LOW && !i ? 1.4 : 1;
      u.t.value = s.texture;
      u.px.value.set(w / s.width, w / s.height);
      u.first.value = i ? 0 : 1;
      this.pass(this.down, this.mips[i][0]);
      s = this.mips[i][0];
    }
    let up = this.mips[NM - 1][0];
    for (let i = NM - 2; i >= 0; i--) {
      const u = this.up.uniforms;
      u.t.value = up.texture;
      u.b.value = this.mips[i][0].texture;
      u.px.value.set(1 / up.width, 1 / up.height);
      this.pass(this.up, this.mips[i][1]);
      up = this.mips[i][1];
    }
    f.nf.value.set(cam.near, cam.far);
    {
      const u = this.ex.uniforms,
        [a, b] = this.exR;
      u.t.value = this.mips[NM - 1][0].texture;
      u.o.value = a.texture;
      u.k.value = cut ? 1 : 0.03;
      this.pass(this.ex, b);
      this.exR = [b, a];
      f.exT.value = b.texture;
    }
    // сухая дорога днём почти не отражает: проход и девять чтений на точку не нужны
    const srK = f.srK.value;
    if (U.wet.value + U.night.value + U.rn.value.y < 0.02) f.srK.value = 0;
    if (f.aoK.value > 0) {
      const u = this.ao.uniforms,
        P = cam.projectionMatrix.elements,
        sv = u.sv.value.copy(U.sun.value).transformDirection(cam.matrixWorldInverse);
      u.dep.value = this.rt.depthTexture;
      u.nf.value.copy(f.nf.value);
      u.ts.value.set(1 / P[0], 1 / P[5]);
      u.px.value.set(1 / this.aoRT.width, 1 / this.aoRT.height);
      u.cs.value = f.csK.value;
      this.pass(this.ao, this.aoRT);
      const b = this.aob.uniforms;
      b.t.value = this.aoRT.texture;
      b.d.value.set(u.px.value.x, 0);
      this.pass(this.aob, this.ao2);
      b.t.value = this.ao2.texture;
      b.d.value.set(0, u.px.value.y);
      this.pass(this.aob, this.aoRT);
      f.aoT.value = this.aoRT.texture;
    }
    if (f.srK.value > 0) {
      const u = this.ssr.uniforms;
      u.t.value = this.rt.texture;
      u.dep.value = this.rt.depthTexture;
      u.iP.value.copy(cam.projectionMatrixInverse);
      u.Pm.value.copy(cam.projectionMatrix);
      u.iV.value.copy(cam.matrixWorld);
      u.up.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse);
      u.time.value = U.time.value;
      u.pxa.value = 2 / (cam.projectionMatrix.elements[5] * this.rt.height);
      this.pass(this.ssr, this.srRT);
      const b = this.srb.uniforms;
      b.px.value.set(1 / this.srRT.width, 1 / this.srRT.height);
      b.t.value = this.srRT.texture;
      b.k.value = 1.7;
      b.k2.value = 0.15;
      this.pass(this.srb, this.sr2);
      b.t.value = this.sr2.texture;
      b.k.value = 0.5;
      b.k2.value = 0.9;
      this.pass(this.srb, this.srRT);
    }
    {
      const p = this._s || (this._s = new T.Vector3());
      p.copy(U.sky).multiplyScalar(1000).add(cam.position).project(cam);
      const e = Math.max(Math.abs(p.x), Math.abs(p.y));
      f.sp.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, p.z < 1 && U.night.value < 0.95 ? Math.max(0, 1 - Math.max(0, e - 1) / 0.9) : 0);
    }
    f.sp.value.z *= this.ray;
    if (f.sp.value.z > 0) {
      const u = this.sha.uniforms;
      const [i0, i1, i2] = LOW ? [1, 3, 2] : [2, 4, 3];
      u.t.value = this.mips[i0][1].texture;
      u.c.value.set(f.sp.value.x, f.sp.value.y);
      this.pass(this.sha, this.mips[i1][0]);
      const k = this.up.uniforms;
      k.t.value = this.mips[i1][0].texture;
      k.b.value = this.black;
      k.px.value.set(1.5 / this.mips[i1][0].width, 1.5 / this.mips[i1][0].height);
      const kk = k.k.value;
      k.k.value = 1;
      this.pass(this.up, this.mips[i2][0]);
      k.k.value = kk;
      f.shT.value = this.mips[i2][0].texture;
    }
    const la = this.vl.x > 0 ? 0 : U.lK * U.night.value; // солнце и фонари вместе не бывают: проход один
    if (this.vlR && (this.vl.x > 0 || la > 0.01)) {
      const m = la ? this.air : this.vol,
        u = m.uniforms,
        b = this.vlb.uniforms,
        [a, c] = this.vlR;
      u.dep.value = this.rt.depthTexture;
      u.iVP.value.copy(f.iVP.value);
      u.cp.value.setFromMatrixPosition(cam.matrixWorld);
      if (la) u.k.value = la * (0.032 + 0.03 * U.rn.value.x);
      else {
        u.gy.value = U.rdP.value.y;
        u.cl.value.copy(this.vl);
      }
      this.pass(m, a);
      b.t.value = a.texture;
      b.b.value = f.sp.value.z > 0 ? f.shT.value : this.black;
      b.k.value = f.sp.value.z;
      b.px.value.set(1 / a.width, 1 / a.height);
      this.pass(this.vlb, c);
      f.shT.value = c.texture;
      f.sp.value.z = 1;
    }
    f.t.value = this.rt.texture;
    f.b.value = up.texture;
    f.dep.value = this.rt.depthTexture;
    this.pass(this.fin, this.ldr);
    f.srK.value = srK;
    this.aa.uniforms.t.value = this.ldr.texture;
    this.pass(this.aa, null);
    this.over?.(); // капли на объективе и трещина на экране рисуются поверх готового кадра (rain.js, shard.js)
    f.pVP.value.copy(vp);
  }
}
