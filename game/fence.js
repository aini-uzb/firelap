// Ограждения города для полного режима: отбойник, бетонный блок, шумозащитный экран, строительный забор, рабица, кованая и чугунная ограда, плиты с ромбами.
// Вид для физики (solid.js KIND) остаётся прежним: vary() говорит [вид предмета, какой рисовать]. Лёгкий режим сюда не заходит, его ограды в city.js
// Материал один на род поверхности: настоящая кладка, бетон, железо из tex.js, рисунок решётки считает та же функция, что у балконов (block.js)
import * as T from 'three';
import { fenceMat } from './surf.js';
import { LW, wallU } from './tex.js';
import { CLADR } from './facade.js';
import { GRID } from './block.js';
import { U } from './gfx.js';
const h1 = n => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};
// ---------- где что стоит: меняется кусками метров по сто пятьдесят, а не через секцию
const PLAN = {
  down: ['lux', 'lux'],
  biz: ['lux', 'lux'],
  shop: ['lux', 'lux'],
  tech: ['lux', 'lux'],
  neon: ['lux', 'lux'],
  sea: ['lux', 'lux'],
};
export function vary(t, k, s, sd) {
  const q = h1(Math.floor(s / 150) * 7.3 + (sd > 0 ? 1 : 2.7) + k.length);
  if (t == 'noise') return q < 0.42 ? ['guard', 'guard'] : ['noise', q < 0.7 ? 'noise' : 'noiseT'];
  if (t == 'hoard') return PLAN[k] || ['hoard', q < 0.5 ? 'hoardB' : 'hoardG'];
  if (t == 'wall') {
    if (k == 'sleep') return ['wall', 'po2'];
    if (k == 'works') return ['wall', q < 0.55 ? 'po2' : 'wall'];
    if (k == 'old') return q < 0.55 ? ['wall', 'forge'] : ['wall', 'wall'];
    return ['wall', q < 0.6 ? 'pil' : 'wall'];
  }
  return [t, t];
}
// ---------- поверхности. fu: место на предмете в метрах, vSd: сдвиг рисунка у каждой секции свой
const RUN = `vec3 oN=abs(normalize(cross(dFdx(vOb),dFdy(vOb))+1e-9));vec2 fu=(oN.x>=oN.y&&oN.x>=oN.z?vec2(vOb.z,vOb.y):oN.y>oN.z?vec2(vOb.z,vOb.x):vec2(vOb.x,vOb.y))+vec2(vSd,0.);fUv=fu;vec2 fx_=dFdx(fu),fy_=dFdy(fu);float ds_=length(vViewPosition);`;
const TEX = (l, k = 0.85) => `{vec4 t=waC(${l},fu,fx_,fy_);c=tint(${l},c,t.rgb,${k});fN=waN(${l},fu,fx_,fy_);}`;
const LUM = (l, a) => `{vec4 t=waC(${l},fu,fx_,fy_);c*=mix(1.,clamp(lu(t.rgb)*WI[${l}],.35,1.6),${a});fN=waN(${l},fu,fx_,fy_)*.6;}`;
// ржавчина и грязь: от земли и из-под болтов
const GRIME = `c=mix(c,vec3(.085,.075,.062)*(.6+.8*nq.g),.55*smoothstep(.55,0.,vOb.y+(nw.r-.5)*.5));`;
const CODE = {
  // решётка: красный меньше нуля говорит, какая, зелёный и синий от какой до какой высоты. -9 прозрачная панель
  grid: `if(vColor.r<-.5){int gk=int(.5-vColor.r);if(gk>8){c=vec3(.16,.23,.24);fA=.42;fRo=-.5;}else{float vv=(vOb.y-vColor.g)/(vColor.b-vColor.g);vec2 gq=vec2(vOb.z,vOb.y);fA=grille(8+gk,gq,vec2(0.,vv),max(fwidth(gq),1e-4));if(fA<.06)discard;c=gk==5?vec3(.42,.44,.45):vec3(.018,.020,.022);c*=.8+.4*nq.g;}}else `,
  zinc: `{float sp=hz2(floor(fu*34.))*.5+hz2(floor(fu*13.+.5))*.5;c*=.90+.16*sp*(1.-smoothstep(12.,40.,ds_));float st=smoothstep(.62,.86,texture2D(tNs,fu*.37).g*.7+nq.b*.35);c=mix(c,c*vec3(.80,.62,.48),st*.55);${GRIME}fRo=.12*nq.r+.12*st;}`,
  iron: `{${LUM('LW_rust', 0.5)}${GRIME}}`,
  conc: `{${TEX('LW_cpan', 0.7)}`,
  jers: `{${TEX('LW_cpan', 0.6)}vec3 n3=texture2D(tNs,fu*.83).rgb;float nn=nq.r*.35+n3.g*.45+n3.b*.2;
   // краска поясом, местами содрана; ниже чёрные следы шин и сколы по кромкам
   if(vOb.y>.80&&vOb.y<1.03&&oN.x>.5){float k=step(.5,fract(vOb.z*.5+.25)),wr=smoothstep(.62,.56,nn);vec3 pc=mix(vec3(.62,.60,.56),vec3(.42,.035,.028),k)*(.8+.3*nq.g);c=mix(c,pc,wr*.92);}
   float rb=smoothstep(.52,.66,texture2D(tNs,vec2(vOb.z*.06+vSd,vOb.y*.9)).r)*exp(-pow((vOb.y-.42)/.22,2.));c=mix(c,vec3(.035),rb*.62);
   float ed=1.-smoothstep(.0,.10,2.03-abs(vOb.z));c*=1.-.35*ed*smoothstep(.4,.6,nq.g);float sl=1.-smoothstep(.0,.012,max(abs(abs(vOb.z)-1.)-.14,abs(vOb.y-.05)-.055));c*=1.-.85*sl;${GRIME}}`,
  brick: `{if(vOb.y<.5||vOb.y>2.485)${TEX('LW_cpan', 0.6)}else ${TEX('LW_brko', 0.9)}c*=.80+.3*nw.g;float ef=smoothstep(.62,.76,nw.b*.6+nq.r*.4)*smoothstep(2.2,.4,vOb.y);c=mix(c,vec3(.46,.44,.41),ef*.35);${GRIME}}`,
  // плита с ромбами: пирамидки выступают на четыре сантиметра
  po2: `{${TEX('LW_cpan', 0.5)}if(oN.x>.5&&vOb.y>.46&&vOb.y<2.42&&abs(vOb.z)<1.9){vec2 q=vec2(vOb.z/.76,(vOb.y-.46)/.49),g=fract(q)-.5;float a_=.5-abs(g.x)-abs(g.y);float w=max(fwidth(q.x),fwidth(q.y));vec2 g2=fract(q+.5)-.5;float b_=.5-abs(g2.x)-abs(g2.y);float hh=max(a_,b_),lo=1.-smoothstep(.12,.45,w);fH+=.10*hh*lo;float up=(a_>b_?g.y:g2.y);c*=mix(1.,.80+.34*smoothstep(-.25,.25,up)-.22*(1.-smoothstep(.0,.05,hh)),lo);}c*=.80+.3*nw.g;c*=1.-.25*smoothstep(.5,.75,nw.r)*smoothstep(.6,2.4,vOb.y);${GRIME}}`,
  // крашеный профлист: рёбра, грязь понизу; ржавый вариант ниже
  sheet: RU => `{float w=abs(fract(vOb.z*4.05)-.5)*2.,rb=smoothstep(.12,.62,w),nr=1.-smoothstep(.005,.03,px);if(vOb.y>.3&&oN.x>.5){fH+=.016*rb*nr;c*=mix(1.,.72+.36*rb-.18*(1.-smoothstep(.0,.30,abs(w-.36))),nr);}${LUM('LW_rust', 0.35)}
   float rs=smoothstep(.56,.70,nw.g*.62+nq.r*.38+.16*smoothstep(1.3,.1,vOb.y)-${RU});c=mix(c,vec3(.16,.070,.032)*(.6+.8*nq.g),rs*.7);c*=1.-.20*smoothstep(.45,.8,nw.r)*smoothstep(2.7,1.2,vOb.y);${GRIME}fRo=.35*rs;}`,
  panel: `{if(vOb.y>.62&&oN.x>.5){float w=abs(fract(vOb.y*5.1)-.5)*2.,rb=smoothstep(.12,.60,w),nr=1.-smoothstep(.005,.035,px);fH+=.014*rb*nr;c*=mix(1.,.70+.38*rb,nr);vec2 h=fract(vec2(vOb.z,vOb.y)*vec2(26.,30.6))-.5;c*=1.-.5*(1.-smoothstep(.16,.24,length(h)))*(1.-smoothstep(.006,.02,px))*step(.5,rb);${LUM('LW_rust', 0.35)}}else ${TEX('LW_cpan', 0.5)}c*=1.-.26*smoothstep(.42,.75,nw.r);${GRIME}}`,
  wood: `{vec2 k=fu.yx*vec2(1.,1.);vec4 t=waC(LW_wood,vec2(fu.y*1.,fu.x),vec2(fx_.y,fx_.x),vec2(fy_.y,fy_.x));c=tint(LW_wood,c,t.rgb,.8);c*=.75+.4*nw.g;c=mix(c,vec3(.23,.22,.20)*(.6+.6*nq.g),.45*smoothstep(.35,.7,nq.r));}`,
  // мелочь на тротуаре (bits.js): из чего кусок, говорит четвёртое число цвета
  bit: `{int bk=int(vColor.a*8.+.5);if(bk==1){vec4 t=waC(LW_wood,vec2(fu.y,fu.x)*1.6,vec2(fx_.y,fx_.x)*1.6,vec2(fy_.y,fy_.x)*1.6);c=tint(LW_wood,c,t.rgb,.8);c*=.75+.4*nq.g;fRo=.2;}else if(bk==2){${TEX('LW_cpan', 0.5)}c*=.85+.25*nq.g;fRo=.35;}
   else if(bk==3){c*=.86+.24*nq.g;c=mix(c,vec3(.05,.046,.04),.45*smoothstep(.5,.72,nq.r));fRo=.05+.2*nq.r;}else if(bk==4){fRo=.2;}else{c*=.86+.22*nq.g;fRo=-.08+.25*nq.r;}}`,
  stone: `{${TEX('LW_clay', 0.6)}c*=.84+.26*nw.g;${GRIME}}`,
  // чёрный полированный гранит с золотой жилой, латунь и тёплая полоса света под поручнем
  lux: `{float led=step(.97,vColor.r),br=step(.16,vColor.r-vColor.b)*(1.-led);if(led>.5){c=vec3(1.,.80,.52);}else if(br>.5){c=vec3(.80,.55,.25)*(.86+.24*nq.g);fMe=.92;fRo=-.10+.16*nq.r;}
   else{vec2 q=fu*1.0;float n1=texture2D(tNs,q*.33).g,n2=texture2D(tNs,q*.9+.4).r,vn=abs(n1*.65+n2*.35-.5);float lo=1.-smoothstep(12.,40.,ds_);c=vec3(.016,.017,.020)+vec3(.030,.030,.034)*step(.93,hz2(floor(fu*210.)))*lo+vec3(.014)*nw.g;c=mix(c,vec3(.34,.25,.13),(1.-smoothstep(.0,.012,vn))*.55*lo);fRo=-.02+.10*nq.r+.25*smoothstep(.18,.0,vOb.y);
   float sl=1.-smoothstep(.0,.006,abs(abs(fract(vOb.z/2.03+.5)-.5)-.0));c*=1.-.7*sl*lo;}}`,
};
const src = s => s.replace(/LW_(\w+)/g, (_, k) => LW[k]);
const mat = (p, key, code, cov = 0, lamp = '.26', lit = '') => {
  const m = fenceMat(
    { vertexColors: true, ...p, ...(cov && { side: 2 }) },
    {
      key: 'R' + key,
      bare: p.metalness > 0.05 ? 1 : 0,
      col: src('float fA=1.;vec2 fN=vec2(0.);' + RUN + (cov ? CODE.grid : '') + code + 'wNm=fN*(1.-smoothstep(25.,60.,ds_));' + (cov ? 'diffuseColor.a=fA;' : '')),
      bump: 1,
      u: wallU({ uNight: U.night }),
      vp: '\nflat varying float vSd;',
      v: '\n#ifdef USE_INSTANCING\nvSd=fract(float(gl_InstanceID)*.618)*8.;\n#else\nvSd=0.;\n#endif',
      fp: CLADR + (cov ? GRID : '') + 'uniform float uNight;flat varying float vSd;vec2 fUv=vec2(0.);',
      // наклон из картинки камня: оси берём из того, как меняется место на предмете
      nrm: '\nif(dot(wNm,wNm)>1e-6){vec3 a0=dFdx(-vViewPosition),a1=dFdy(-vViewPosition);vec2 b0=dFdx(fUv),b1=dFdy(fUv);vec3 p1=cross(a1,normal),p0=cross(normal,a0),Tn=p1*b0.x+p0*b1.x,Bn=p1*b0.y+p0*b1.y;float dt=max(dot(Tn,Tn),dot(Bn,Bn));if(dt>0.)normal=normalize(normal+(Tn*wNm.x+Bn*wNm.y)*inversesqrt(dt));}' +
        // ночью ограду освещают фонари: сторона к дороге светлее
        '\n{vec3 n0=normalize(cross(dFdx(vOb),dFdy(vOb))+1e-9);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.47)*uNight*' + lamp + '*(n0.x<-.2?1.:.4)*exp(-max(vOb.y-1.,0.)*.22);}' + lit,
    },
  );
  if (cov) m.alphaToCoverage = true;
  return m;
};
// ---------- формы секции: x к дороге отрицательный, y вверх, z вдоль, длина L
export function fences({ L, col, ext, tube, B, B2, cy }) {
  const H = L / 2,
    // решётка плоскостью: рисунок k от высоты y0 до y1
    gr = (k, x, z0, z1, y0, y1) => {
      const g = col(new T.PlaneGeometry(z1 - z0, y1 - y0, 6, 1).rotateY(-Math.PI / 2).translate(x, (y0 + y1) / 2, (z0 + z1) / 2), 0xffffff),
        a = g.attributes.color;
      for (let i = 0; i < a.count; i++) a.setXYZ(i, -k, y0, y1);
      return g;
    },
    // призма: профиль [x, y] вдоль дороги, торцы закрыты
    prism = (P, l, c) => {
      const g = new T.ExtrudeGeometry(new T.Shape(P.map(p => new T.Vector2(p[0], p[1]))), { depth: l, bevelEnabled: false });
      return col(g.translate(0, 0, -l / 2), c);
    },
    cap = (x, y, z, w, h, d, c) => {
      // шапка столба: плита и пирамидка
      const g = new T.ConeGeometry(w * 0.66, h * 1.4, 4, 1).rotateY(Math.PI / 4).scale(1, 1, d / w);
      return [col(B(w, h, d, x, y + h / 2, z), c), col(g.translate(x, y + h * 1.7, z), c)];
    },
    wave = [
      [0.0, 0.5], [-0.018, 0.5], [-0.034, 0.508], [-0.078, 0.541], [-0.088, 0.56], [-0.088, 0.588], [-0.078, 0.607], [-0.036, 0.64], [-0.024, 0.66], [-0.024, 0.688],
      [-0.036, 0.708], [-0.078, 0.741], [-0.088, 0.76], [-0.088, 0.788], [-0.078, 0.807], [-0.034, 0.84], [-0.018, 0.848], [0.0, 0.848],
    ],
    bolt = (x, y, z) => col(cy(0.017, 0.02, 0.02, 6).rotateZ(Math.PI / 2).translate(x, y, z), 0x6c7479),
    HW_ = [0x6d7b83, 0x626f77],
    ROOFC = 0xb7b0a2,
    hoard = (a, b, top) => [
      col(B2(0.045, 2.42, 2.0, 0.08, 1.38, -1.015, 7), a),
      col(B2(0.045, 2.42, 2.0, 0.08, 1.38, 1.015, 7), b),
      col(B2(0.11, 0.05, L + 0.01, 0.08, 2.61, 0, 8), top), // планка по верху
      ...[0.62, 2.16].map(y => col(B2(0.05, 0.07, L + 0.01, 0.14, y, 0, 8), 0x4d555a)),
      ...[-2.03, 0].map(z => col(B(0.07, 2.62, 0.07, 0.16, 1.31, z), 0x454c51)),
      ...[-2.03, 0].map(z => col(B(0.62, 0.17, 0.3, 0.3, 0.085, z), 0x9a978e)), // бетонная лапа
      ...[-2.03, 0].map(z => col(B(0.045, 1.5, 0.045, 0.36, 0.78, z, 0, 0).applyMatrix4(new T.Matrix4().makeRotationZ(0).setPosition(0, 0, 0)), 0x454c51)),
    ];
  const SH = {
    guard: [
      ext(wave, 0xc6ccd0, 10),
      // изнанка: у кромок вплотную, посередине толще, иначе лист бросает тень сам на себя
      ext([...wave].reverse().map(p => [p[0] + 0.003 + Math.min(0.03, -p[0] * 0.5), p[1]]), 0x9aa2a7, 10),
      // нахлёст листов на стыке и болты
      ...[-H + 0.16].flatMap(z => [ext(wave.map(p => [p[0] * 1.03 - 0.004, 0.674 + (p[1] - 0.674) * 1.015]), 0xced4d8, 1).applyMatrix4(new T.Matrix4().makeScale(1, 1, 0.08).setPosition(0, 0, z)), ...[0.545, 0.6, 0.748, 0.803].flatMap(y => [bolt(-0.094, y, z - 0.09), bolt(-0.094, y, z + 0.09)])]),
      ...[-1.015, 1.015].flatMap(z => [
        // стойка швеллером и вставка между ней и волной
        col(B(0.008, 0.95, 0.11, 0.075, 0.43, z), 0x7d868b),
        col(B(0.07, 0.95, 0.008, 0.112, 0.43, z - 0.052), 0x757e84),
        col(B(0.07, 0.95, 0.008, 0.112, 0.43, z + 0.052), 0x6a7378),
        col(B(0.09, 0.2, 0.09, 0.022, 0.674, z), 0x8a9297),
        bolt(-0.032, 0.674, z),
        col(cy(0.17, 0.2, 0.05, 8, 0.1, 0.02, z), 0x8f8c84),
      ]),
      col(B(0.012, 0.05, 0.1, -0.034, 0.674, 0.3), 0xd8481a),
    ],
    steel: [
      col(B2(0.34, 0.24, L, 0.1, 0.12, 0, 6), 0xa39f96),
      tube(0.02, 0.44, 0.03, 0x9fa6ab, 8),
      tube(0.02, 0.68, 0.03, 0x9fa6ab, 8),
      tube(0.02, 0.92, 0.03, 0x9fa6ab, 8),
      tube(0.04, 1.16, 0.056, 0xb4bbc0, 8),
      ...[-1.015, 1.015].flatMap(z => [
        col(B(0.012, 1.0, 0.13, 0.1, 0.66, z), 0x777f85),
        col(B(0.1, 1.0, 0.012, 0.09, 0.66, z - 0.06), 0x70787e),
        col(B(0.1, 1.0, 0.012, 0.09, 0.66, z + 0.06), 0x70787e),
        col(B(0.2, 0.02, 0.24, 0.09, 0.25, z), 0x666e74),
        ...[-0.08, 0.08].map(e => bolt(0.02, 0.27, z + e)),
      ]),
    ],
    // набережная: гранитные тумбы, между ними чугун
    par: [
      col(B(0.5, 0.36, L, 0.1, -0.02, 0), 0xb0a79a),
      col(B(0.46, 1.02, 0.56, 0.1, 0.51, -H), 0xbdb3a4),
      ...cap(0.1, 1.02, -H, 0.56, 0.09, 0.66, 0xc9c0b1),
      gr(2, 0.1, -H + 0.27, H - 0.27, 0.2, 1.0),
      col(B2(0.09, 0.05, L - 0.5, 0.1, 1.02, 0, 4), 0x20242a),
      col(B2(0.06, 0.04, L - 0.5, 0.1, 0.21, 0, 4), 0x20242a),
      ...[0].map(z => col(B(0.07, 0.86, 0.07, 0.1, 0.6, z), 0x20242a)),
      ...[-1, 0, 1].map(z => col(new T.SphereGeometry(0.052, 8, 6).translate(0.1, 1.08, z), 0x20242a)),
    ],
    // деревянный отбойник: толстые брёвна на стальных стойках, внутри стальная полоса. Такие держат настоящие машины
    wood: [
      ...[0.42, 0.78].flatMap((y, i) => [
        ext(Array.from({ length: 9 }, (_, q) => [0.02 - Math.cos((q / 8 - 0.5) * Math.PI) * 0.15, y - 0.15 + (q / 8) * 0.3]), [0x7a5a3a, 0x86654a][i], 8),
        col(B2(0.02, 0.24, L + 0.01, 0.03, y, 0, 8), 0x3a3f44),
      ]),
      ...[-1.015, 1.015].flatMap(z => [
        col(B(0.2, 1.02, 0.2, 0.15, 0.46, z), 0x6a5038),
        col(B(0.23, 0.04, 0.23, 0.15, 0.985, z), 0x3a3f44),
        ...[0.42, 0.78].map(y => bolt(-0.135, y, z)),
      ]),
    ],
    // чёрный гранит, стекло и латунь
    lux: [
      col(B(0.36, 0.64, L, 0.03, 0.22, 0), 0x17181b),
      col(B(0.40, 0.045, L, 0.03, 0.56, 0), 0x17181b),
      col(B(0.012, 0.03, L, -0.155, 0.46, 0), 0xc9983f),
      col(B(0.01, 0.022, L, -0.153, 0.527, 0), 0xffffff), // свет под крышкой
      gr(9, 0.03, -H, H, 0.6, 1.17),
      tube(0.03, 1.235, 0.045, 0xc9983f, 2),
      col(B(0.05, 0.02, L, 0.03, 1.185, 0), 0xc9983f),
      ...[-1.353, 0, 1.353].flatMap(z => [col(B(0.05, 0.62, 0.035, 0.03, 0.88, z), 0xc9983f), col(B(0.13, 0.025, 0.1, 0.03, 0.59, z), 0xc9983f)]),
    ],
    wall: [
      col(B(0.3, 1.99, L, 0.15, 1.49, 0), 0x86604c),
      col(B(0.42, 0.7, L, 0.14, 0.15, 0), 0x8f897d),
      col(B(0.44, 0.1, L, 0.15, 2.535, 0), ROOFC),
      col(B(0.36, 0.06, L, 0.15, 2.61, 0), ROOFC),
      col(B(0.46, 2.0, 0.46, 0.15, 1.49, -1.8), 0x8a6450),
      ...cap(0.15, 2.5, -1.8, 0.56, 0.12, 0.56, ROOFC),
      ...[2.2, 2.42].map((y, i) => col(B(0.36 + i * 0.05, i ? 0.13 : 0.07, L, 0.15, y, 0), 0x8a6450)), // выступающие ряды под крышкой
    ],
    pil: [
      col(B(0.3, 0.42, L, 0.15, 0.71, 0), 0x86604c),
      col(B(0.42, 0.7, L, 0.14, 0.15, 0), 0x8f897d),
      col(B(0.46, 2.0, 0.5, 0.15, 1.49, -1.8), 0x8a6450),
      ...cap(0.15, 2.5, -1.8, 0.58, 0.12, 0.6, ROOFC),
      gr(2, 0.15, -1.55, 2.0, 0.96, 2.3),
      ...[1.0, 2.26].map(y => col(B2(0.04, 0.05, 3.56, 0.15, y, 0.23, 2), 0x1d2126)),
      ...Array.from({ length: 9 }, (_, i) => col(new T.ConeGeometry(0.03, 0.2, 4, 1).translate(0.15, 2.38, -1.4 + i * 0.4), 0x1d2126)),
    ],
    po2: [
      col(B2(0.14, 2.5, L - 0.03, 0.15, 1.28, 0, 1), 0xb3aea1),
      ...[0.2, 2.47].map(y => col(B(0.2, y < 1 ? 0.6 : 0.13, L - 0.03, 0.15, y < 1 ? y - 0.12 : y, 0), 0xaaa598)),
      ...[-1.95, 1.95].map(z => col(B(0.2, 2.5, 0.13, 0.15, 1.28, z), 0xaaa598)),
      col(prism([[0.05, 0], [0.58, 0], [0.44, 0.42], [0.07, 0.42]], 0.72, 0x9a958a).translate(0, 0, -H), 0x9a958a),
    ],
    block: [
      prism([[-0.2, -0.12], [0.3, -0.12], [0.3, 0.08], [0.175, 0.32], [0.125, 1.03], [0.09, 1.07], [0.01, 1.07], [-0.025, 1.03], [-0.075, 0.32], [-0.2, 0.08]], L - 0.035, 0xaaa79d),
      col(B(0.12, 0.5, 0.06, 0.05, 0.62, H), 0x5f5d58), // замок между блоками
    ],
    noise: [
      col(B(0.42, 0.82, L, 0.1, 0.21, 0), 0x99958b),
      ...[0, 1, 2].map(k => col(B2(0.11, 1.0, L - 0.1, 0.1, 1.12 + k, 0, 8), [0x5f6f66, 0x71827a, 0xb3b9b3][k])),
      col(B2(0.17, 0.06, L, 0.1, 3.65, 0, 6), 0x7d868a),
      col(B(0.03, 3.9, 0.2, 0.1, 1.95, -H), 0x646d72),
      ...[-0.02, 0.22].map(x => col(B(0.025, 3.9, 0.22, x, 1.95, -H), 0x6d767b)),
    ],
    noiseT: [
      col(B(0.42, 0.82, L, 0.1, 0.21, 0), 0x99958b),
      col(B2(0.11, 1.0, L - 0.1, 0.1, 1.12, 0, 8), 0x5a6a74),
      gr(9, 0.1, -H + 0.1, H - 0.1, 1.64, 3.6),
      ...[1.64, 2.62, 3.6].map(y => col(B2(0.07, 0.06, L, 0.1, y, 0, 6), 0x7d868a)),
      col(B(0.03, 3.9, 0.2, 0.1, 1.95, -H), 0x646d72),
      ...[-0.02, 0.22].map(x => col(B(0.025, 3.9, 0.22, x, 1.95, -H), 0x6d767b)),
    ],
    hoardG: hoard(HW_[0], HW_[1], 0x3a4247),
    hoardB: hoard(0x3f6585, 0xa9aaa4, 0x2f4a60),
    hoardR: hoard(0x7c8285, 0x5e6a66, 0x5a5048),
    // рабица на стальных столбах, поверху три нитки проволоки
    net: [
      col(B(0.26, 0.4, L, 0.06, 0, 0), 0x9b978c),
      gr(5, 0.06, -H, H, 0.2, 2.4),
      ...[-1.015, 1.015].flatMap(z => [col(cy(0.034, 0.034, 2.45, 7, 0.06, 1.22, z), 0x8d9498), col(B(0.02, 0.34, 0.02).applyMatrix4(new T.Matrix4().makeRotationZ(-0.6)).translate(0.16, 2.54, z), 0x7d858a)]),
      tube(0.06, 2.4, 0.024, 0x9aa1a5, 4),
      ...[0.08, 0.15, 0.22].map((x, i) => col(B2(0.012, 0.012, L, x + 0.0, 2.47 + i * 0.09, 0, 3), 0x8a9196)),
    ],
    // кованая ограда на каменном цоколе
    forge: [
      col(B(0.32, 0.6, L, 0.12, 0.1, 0), 0xa59d8f),
      col(B(0.4, 0.09, L, 0.12, 0.445, 0), 0xb7afa1),
      col(B(0.44, 2.2, 0.44, 0.12, 1.1, -H), 0xb0a899),
      ...cap(0.12, 2.2, -H, 0.54, 0.1, 0.54, 0xbdb5a7),
      gr(2, 0.12, -H + 0.22, H - 0.22, 0.52, 2.0),
      ...[0.55, 1.72, 1.98].map(y => col(B2(0.04, 0.045, L - 0.44, 0.12, y, 0, 2), 0x1d2126)),
      ...Array.from({ length: 13 }, (_, i) => col(new T.ConeGeometry(0.028, 0.22, 4, 1).translate(0.12, 2.1, (i - 6) * 0.27), 0x1d2126)),
      ...[0].map(z => col(B(0.05, 1.6, 0.05, 0.12, 1.28, z), 0x1d2126)),
    ],
  };
  const st = { roughness: 0.88, metalness: 0 },
    FM = {
      guard: mat({ roughness: 0.42, metalness: 0.45 }, 'z', CODE.zinc, 0, '.09'),
      block: mat(st, 'j', CODE.jers, 0, '.13'),
      wall: mat(st, 'b', CODE.brick),
      po2: mat(st, 'p', CODE.po2),
      hoardG: mat({ roughness: 0.5, metalness: 0.15 }, 's', CODE.sheet(0.17)),
      hoardR: mat({ roughness: 0.6, metalness: 0.15 }, 'sr', CODE.sheet(0.04)),
      noise: mat({ roughness: 0.55, metalness: 0.2 }, 'n', CODE.panel),
      noiseT: mat({ roughness: 0.55, metalness: 0.2 }, 'nt', CODE.panel, 1),
      wood: mat({ roughness: 0.85, metalness: 0 }, 'w', CODE.wood),
      forge: mat({ roughness: 0.7, metalness: 0 }, 'f', CODE.stone, 1),
      pil: mat({ roughness: 0.8, metalness: 0 }, 'bi', CODE.brick, 1),
      lux: mat({ roughness: 0.2, metalness: 0.02 }, 'lux', CODE.lux, 1, '.05', '\nif(vColor.r>.97)totalEmissiveRadiance+=vec3(1.,.66,.30)*(.35+3.2*uNight);'),
      net: mat({ roughness: 0.6, metalness: 0.3 }, 'net', CODE.stone, 1),
    };
  FM.steel = FM.guard;
  FM.par = FM.forge;
  FM.hoardB = FM.hoardG;
  return { SH, FM };
}
// мелочь на тротуаре: дерево, бетон, резина, крашеное железо одним материалом
export const bitMat = () => mat({ roughness: 0.5, metalness: 0 }, 'bit', CODE.bit);
// каким цветом рассыпается стена
export const LUMP = { po2: 0xa8a396, pil: 0x86604c };
