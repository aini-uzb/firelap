// Краски открытых карт: земля холмов, обочина, дорога, вода, трава. Рельеф лежит в картинке uF (высота, трава, кроны), наклон в uM, участки в uK.
// Землю рисуют плитки по 160 метров: сетка одна, высоту берёт шейдер, поэтому памяти почти не надо, а дальние плитки реже (land.js)
import * as T from 'three';
import { U, fx, LOW, RICH, RAINU, rainU, CSH, cshU, thriftShadow } from './gfx.js';
import { SU, ASPH, PUDL, SEAG, BUMP, TRAIL } from './surf.js';
import { groundU, groundWords, layers } from './tex.js';
import { AXES, ASPHR } from './pave.js';
import { HALF } from './sim.js';
// Краски карт. g1 g2 g3 трава и сухая трава, shl гравий, soil земля, fl подстилка под кронами (хвоя, листья), moss зелень вдали, r1 r2 скала (впадины, полки), ledge что растёт на полках,
// beach берег, deep дно, band сила слоёв в скале, snow высота снега, w1 w2 вода вглубь и на мели
const LOOK = {
  les: {
    g1: '.066,.104,.022', g2: '.090,.118,.028', g3: '.185,.150,.052', shl: '.175,.158,.134', soil: '.150,.116,.080', edge: '.135,.104,.072', dirt: '.130,.105,.078',
    n1: '.098,.066,.038', n2: '.120,.078,.036', n3: '.090,.074,.034', m1: '.040,.058,.018', m2: '.026,.040,.013', r1: '.150,.140,.126', r2: '.265,.240,.205', ledge: '.045,.066,.020', lk: '.75',
    beach: '.185,.170,.148', bk: 'smoothstep(2.6,.9,wet+(n2.g-.5)*2.2+(n1.r-.5)*1.4)', bl: 'pebb', bh: 4, deep: '.020,.030,.024', band: 0, bands: '', snow: [330, 400], ring: '.022,.038,.014',
    w1: '.0035,.0105,.0110', w2: '.034,.052,.036', w0: '.004,.012,.011', wh: '.30',
  },
  sea: {
    g1: '.098,.110,.034', g2: '.130,.128,.042', g3: '.260,.205,.092', shl: '.260,.225,.172', soil: '.225,.172,.112', edge: '.210,.165,.112', dirt: '.190,.155,.112',
    n1: '.130,.088,.050', n2: '.130,.088,.050', n3: '.120,.088,.046', m1: '.062,.070,.022', m2: '.046,.056,.018', r1: '.235,.200,.150', r2: '.430,.380,.300', ledge: '.085,.092,.030', lk: '.60',
    beach: '.440,.350,.225', bk: 'smoothstep(5.2,3.4,wet+(n2.g-.5)*1.6+(n1.r-.5)*1.6)', bl: 'sand', bh: 8, deep: '.030,.110,.110', band: 0, bands: '', snow: [470, 560], ring: '.045,.058,.022',
    w1: '.0016,.0150,.0270', w2: '.022,.128,.122', w0: '.0015,.0120,.0210', wh: '.42',
  },
  red: {
    g1: '.330,.150,.070', g2: '.400,.200,.100', g3: '.450,.290,.150', shl: '.330,.180,.105', soil: '.300,.130,.062', edge: '.310,.150,.078', dirt: '.260,.135,.075',
    n1: '.260,.125,.062', n2: '.260,.125,.062', n3: '.240,.130,.066', m1: '.210,.150,.070', m2: '.290,.140,.068', r1: '.300,.098,.040', r2: '.520,.225,.105', ledge: '.330,.150,.072', lk: '.85',
    beach: '.280,.190,.125', bk: 'smoothstep(2.4,.9,wet+(n2.g-.5)*2.+(n1.r-.5)*1.4)', bl: 'sand', bh: 4, deep: '.060,.050,.032', band: 1, snow: [9000, 9999], ring: '.330,.150,.072',
    // слои песчаника: толстые красные, тонкие светлые и тёмные, чуть волной
    bands: 'float bz=vW.y+n1.r*1.5+n3.g*5.+n2.g*.25,b1=texture2D(tN,vec2(bz*.0131,.31)).r,b2=texture2D(tN,vec2(bz*.047,.72)).g;r=mix(r,vec3(.620,.365,.205)*(.45+.55*lu(b.rgb)*GI[MR]),smoothstep(.56,.66,b1)*.72);r=mix(r,vec3(.175,.060,.034),smoothstep(.40,.30,b2)*.55);r=mix(r,vec3(.700,.520,.360),smoothstep(.70,.76,b2)*.5);',
    w1: '.0060,.0130,.0100', w2: '.070,.062,.036', w0: '.0050,.0110,.0090', wh: '.30',
  },
  // высокогорье: сухая альпийская трава, серый камень, бирюзовое ледниковое озеро, снег на вершинах
  fan: {
    g1: '.074,.098,.026', g2: '.104,.114,.034', g3: '.205,.165,.066', shl: '.190,.180,.164', soil: '.165,.136,.102', edge: '.150,.128,.096', dirt: '.130,.112,.088',
    n1: '.094,.070,.042', n2: '.120,.088,.042', n3: '.094,.080,.038', m1: '.044,.060,.020', m2: '.028,.043,.015', r1: '.165,.155,.142', r2: '.330,.305,.265', ledge: '.070,.080,.028', lk: '.62',
    beach: '.300,.285,.255', bk: 'smoothstep(3.4,1.4,wet+(n2.g-.5)*2.2+(n1.r-.5)*1.4)', bl: 'pebb', bh: 5, deep: '.030,.085,.082', band: 0, bands: '', snow: [215, 290], peak: 1, ring: '.030,.044,.018',
    w1: '.0030,.0260,.0300', w2: '.036,.170,.150', w0: '.0025,.0170,.0200', wh: '.30',
  },
  // сухой порт: выгоревшая степь, бетонные площадки
  dry: {
    g1: '.150,.132,.058', g2: '.190,.158,.072', g3: '.255,.205,.104', shl: '.230,.205,.170', soil: '.235,.222,.200', edge: '.200,.170,.128', dirt: '.150,.130,.100',
    n1: '.130,.104,.062', n2: '.130,.104,.062', n3: '.120,.098,.056', m1: '.110,.098,.046', m2: '.092,.084,.040', r1: '.220,.190,.150', r2: '.370,.320,.250', ledge: '.150,.130,.062', lk: '.55',
    beach: '.235,.222,.200', bk: '0.', bl: 'pave', bh: 1, deep: '.060,.060,.050', band: 0, bands: '', snow: [420, 520], ring: '.120,.104,.056',
    w1: '.0060,.0130,.0120', w2: '.050,.060,.046', w0: '.0050,.0100,.0090', wh: '.20',
  },
  // соляная равнина: светлая корка многоугольниками, бледный рассол. Не ярче .55, иначе днём пропадут белые машины
  salt: {
    g1: '.270,.240,.185', g2: '.310,.280,.215', g3: '.380,.340,.260', shl: '.300,.285,.255', soil: '.420,.410,.392', edge: '.330,.315,.288', dirt: '.300,.285,.255',
    n1: '.300,.270,.215', n2: '.300,.270,.215', n3: '.290,.262,.210', m1: '.290,.262,.205', m2: '.270,.244,.190', r1: '.290,.265,.230', r2: '.460,.425,.375', ledge: '.330,.300,.240', lk: '.60',
    beach: '.370,.355,.325', bk: 'smoothstep(1.3,.3,wet+(n2.g-.5)*.8)', bl: 'sand', bh: 2, deep: '.120,.190,.180', band: 0, bands: '', snow: [9000, 9999], crust: 1, ring: '.320,.292,.236',
    w1: '.012,.062,.068', w2: '.150,.250,.232', w0: '.010,.046,.052', wh: '.16',
  },
  // город у канала: стриженый газон, светлая плитка, бирюзовая вода
  tash: {
    g1: '.060,.108,.026', g2: '.082,.124,.032', g3: '.130,.140,.050', shl: '.205,.195,.176', soil: '.300,.278,.240', edge: '.170,.155,.128', dirt: '.120,.110,.094',
    n1: '.098,.076,.042', n2: '.120,.088,.040', n3: '.088,.080,.034', m1: '.046,.070,.020', m2: '.036,.056,.018', r1: '.190,.175,.150', r2: '.330,.300,.250', ledge: '.055,.080,.024', lk: '.75',
    beach: '.300,.278,.240', bk: 'smoothstep(1.2,.4,wet+(n2.g-.5)*.4)', bl: 'pave', bh: 2, deep: '.030,.070,.072', band: 0, bands: '', snow: [300, 380], ring: '.045,.060,.026',
    w1: '.0030,.0220,.0250', w2: '.030,.120,.112', w0: '.0030,.0160,.0190', wh: '.24',
  },
};
export function landMats(A, D, F, L, TUN = []) {
  const P = LOOK[D.look || 'les'],
    red = D.look == 'red',
    SET = D.set ?? D.kin,
    lay = layers(SET, D.lay),
    { asph, asp2, lawn, soil, mead, need, leaf, mrok, grav, pebb, farr } = lay,
    holes = D.tunnels.length > 0, // у входа в тоннель в земле дыра: в картинке высот там стоит -2
    // дыра только на высоту портала: скала над ним остаётся
    hole = holes
      ? `float ty=-1e9;${F.mouths
          .map(
            m =>
              `{vec2 r=vW.xz-vec2(${m[0].toFixed(1)},${m[2].toFixed(1)});if(dot(r,r)<1936.){ty=${(m[1] + 10.2).toFixed(1)};float u=dot(r,vec2(${m[3].toFixed(4)},${m[4].toFixed(4)})),d=dot(r,vec2(${m[4].toFixed(4)},${(-m[3]).toFixed(4)})),h0=vW.y-${m[1].toFixed(2)}-u*${m[7].toFixed(4)}-d*${m[8].toFixed(4)},q=u*${m[9].toFixed(1)},e=2.6;if(q<12.&&q>-40.&&d<${m[5].toFixed(2)}+e&&d>-${m[6].toFixed(2)}-e&&h0>.4+abs(u)*.012&&h0<9.)discard;}}`,
          )
          .join('')}if(ca<-1.5&&vR.w<.5&&vW.y<ty)discard;cut=ty>-1e8&&vW.y>ty-1.;`
      : '',
    // над порталом картинка наклонов врёт (там же дыра), берём наклон самой грани
    wallN = holes ? `if(cut){vec3 g=normalize(cross(dFdx(vW),dFdy(vW)));g*=sign(g.y+1e-5);if(g.y<.75)gN=normalize(mix(gN,g,smoothstep(.75,.5,g.y)));}` : '',
    C = `vec2(${F.CX.toFixed(2)},${F.CZ.toFixed(2)})`,
    S = `vec2(${F.sx.toFixed(2)},${F.sz.toFixed(2)})`,
    SEA = D.sea < 0 ? `(${D.sea.toFixed(2)})` : D.sea.toFixed(2), // со знаком минус в шейдере только в скобках
    H = HALF.toFixed(2),
    hs = { uF: F.uF, uM: F.uM, uK: F.uK, uCam: U.cam };
  // в тоннеле дорога темнее, под лампами тёплые пятна (лампа каждые три секции, tunnel.js)
  const TNL = TUN.length ? `{float tk=0.;${TUN.map(q => `tk=max(tk,smoothstep(${(q.s0 - 1).toFixed(1)},${(q.s0 + 16).toFixed(1)},vR.y)*smoothstep(${(q.s0 + q.len + 1).toFixed(1)},${(q.s0 + q.len - 16).toFixed(1)},vR.y));`).join('')}if(tk>0.){float lp=.5+.5*cos((vR.y)*.69813);tLp=tk*(.35+.65*lp)*exp(-pow(abs(abs(vR.x)-4.6),2.)*.05);diffuseColor.rgb*=1.-.45*tk;}}` : '';
  // фонари вдоль дороги (D.lamp: шаг, сила): через один по сторонам, ночью под каждым овал тёплого света. Тот же счёт у земли обочины
  const LAMP = D.lamp
    ? `{float k_=floor(vR.y/${D.lamp[0].toFixed(1)}),u_=(fract(vR.y/${D.lamp[0].toFixed(1)})-.5)*${D.lamp[0].toFixed(1)},q_=1.-2.*mod(k_,2.),a_=vR.x-q_*6.5,b_=${D.lamp[0].toFixed(1)}-abs(u_),c_=vR.x+q_*6.5;tLp=max(tLp,uNight*smoothstep(105.,150.,vR.y)*smoothstep(75.,120.,${L.toFixed(1)}-vR.y)*${D.lamp[1].toFixed(2)}*(exp(-u_*u_*.0085-a_*a_*.0125)+exp(-b_*b_*.0085-c_*c_*.0125)));}`
    : '';
  // ---------- слова, общие для земли и травы: из чего складывается цвет луга
  const MEAD = `vec3 meadC(vec2 p,vec3 n1,vec3 n2,out float dry){dry=smoothstep(.40,.70,n1.g*.6+n2.b*.4);vec3 g=mix(vec3(${P.g1}),vec3(${P.g2}),n2.g);g=mix(g,vec3(${P.g3}),dry*.72);return g*(.66+.50*n1.b+.22*n2.r);}
`;
  // камень обочины и гравийная кромка: одинаково считают и дорога, и обочина, поэтому шва между ними нет
  const EDGE = RICH
    ? `vec3 shl(vec2 p,vec2 x,vec2 y,vec3 n2,out vec2 m,out float h){vec4 a=grC(${grav},p,x,y);h=a.a;m=grN(${grav},p,x,y);return vec3(${P.shl})*a.rgb*GM[${grav}]*(.70+.55*n2.g);}
`
    : `uniform sampler2D tV;vec3 shl(vec2 p,vec2 x,vec2 y,vec3 n2,out vec2 m,out float h){vec3 v=texture2D(tV,p*.42).rgb;h=v.g;m=vec2(0.);return v*vec3(${P.shl})*5.9*(.75+.45*n2.g);}
`;
  // ---------- земля
  // T плитка с высотой из картинки, B обочина с готовой сеткой, R горы за краем карты
  const VT = `attribute vec4 iT;uniform highp sampler2D uF;uniform sampler2D uM;uniform vec3 uCam;
vec3 tileP(){vec2 g=position.xz,q=iT.xy+g*iT.z;float m=smoothstep(iT.w*.75,iT.w,distance(q,uCam.xz));q-=mod(g,2.)*iT.z*m;vec4 f=textureLod(uF,(q-${C})/${S}+.5,0.);return vec3(q.x,f.r+f.g+min(f.a,0.)*.9,q.y);}
`,
    vert = k => [
      ['#include <common>', `#include <common>\n${k == 'T' ? '' : 'attribute vec4 aR;'}varying vec4 vR;varying vec3 vW,vGn;`],
      ...(k == 'T'
        ? [
            ['#include <beginnormal_vertex>', `vec3 tp_=tileP();vec2 tn_=textureLod(uM,(tp_.xz-${C})/${S}+.5,log2(iT.z/${F.FS.toFixed(2)})).rg*2.-1.;vec3 objectNormal=vec3(tn_.x,sqrt(max(.02,1.-dot(tn_,tn_))),tn_.y);`],
            ['#include <begin_vertex>', 'vec3 transformed=tp_;vR=vec4(99.,0.,0.,0.);vW=tp_;vGn=objectNormal;'],
          ]
        : [['#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;vW=position;vGn=normal;']]),
    ];
  const GF = RICH
    ? `{vec2 p=vW.xz,x=dFdx(p),y=dFdy(p);float ds=length(vViewPosition),px=max(abs(x.x)+abs(y.x),abs(x.y)+abs(y.y));vec2 fu=(p-${C})/${S}+.5;
  vec3 n1=texture2D(tN,p*.0061).rgb,n2=texture2D(tN,p*.043).rgb,n3=texture2D(tN,p*.0011).rgb;vec4 K=vec4(0.);float cn=0.;bool cut=false;
  #ifdef RING
  gN=normalize(vGn);cn=smoothstep(.40,.62,n3.g*.5+n1.b*.5)*smoothstep(260.,170.,vW.y+(n1.r-.5)*120.);K.r=n3.r;
  #else
  K=texture2D(uK,fu);{float ca=texture2D(uF,fu).a;${hole}cn=max(ca,0.);}{vec2 m=texture2D(uM,fu).rg*2.-1.;gN=vec3(m.x,sqrt(max(.01,1.-dot(m,m))),m.y);if(vR.w>.5)gN=normalize(mix(vGn,gN,smoothstep(vR.z+2.,vR.z+7.,abs(vR.x))));${wallN}}
  #endif
  float dry,h=.5,near=1.-smoothstep(35.,75.,ds);vec2 m=vec2(0.);vec3 c;
  // луг: трава в двух крупностях, пятна короче и суше
  if(smoothstep(.10,.62,cn+(n2.r-.5)*.45-.125)>.985)c=vec3(${P.m1})*1.4;else // под сплошными кронами луга не видно, считать его незачем
  {vec4 a=grC(${mead},p,x,y),b=grC(${lawn},R37*p*.31+1.7,R37*x*.31,R37*y*.31);h=a.a;vec3 g=a.rgb*GM[${mead}];g=mix(vec3(lu(g)),g,.75);c=meadC(p,n1,n2,dry)*mix(g,vec3(lu(b.rgb)*GI[${lawn}]),.45);if(near>0.)m=grN(${mead},p,x,y)*near;}
  // поля: пшеница и лаванда рядами
  if(K.g>.02){float r=.5+.5*sin(p.y*3.4+n2.r*2.);c=mix(c,mix(vec3(.26,.175,.055),vec3(.34,.245,.085),n2.g)*(.72+.30*r*near+.3*n1.b),smoothstep(.2,.7,K.g));}
  if(K.b>.02){float r=.5+.5*cos(p.y*3.6960),w=smoothstep(.30,.62,r+(n2.g-.5)*.4),fa=1.-smoothstep(.25,.9,px);vec3 so=vec3(.120,.092,.064),lv=mix(vec3(.120,.070,.235),vec3(.200,.120,.330),n2.r);c=mix(c,mix(mix(so,lv,.62),mix(so*(.7+.5*n2.b),lv,w),fa),smoothstep(.2,.7,K.b));}
  // под кронами хвоя или листья
  {float k=smoothstep(.10,.62,cn+(n2.r-.5)*.45+(.5-h)*.25);if(k>.01){int l=K.r>.5?${need}:${leaf};vec4 a=grC(l,p,x,y),b=grC(l,R37*p*.23,R37*x*.23,R37*y*.23);vec3 g=a.rgb*GM[l]*(.6+.4*lu(b.rgb)*GI[l]);vec3 q=(K.r>.5?vec3(${P.n1}):mix(vec3(${P.n2}),vec3(${P.n3}),n1.r))*g*(.70+.55*n2.b);
   // мох и подлесок вдали
   q=mix(q,vec3(${P.m1})*(.6+.8*n2.g),smoothstep(.50,.72,n1.g*.5+n2.r*.5)*.75);q=mix(q,vec3(${P.m2})*(.7+.6*n2.g),smoothstep(90.,320.,ds)*.8);c=mix(c,q,k*.95);if(near>0.)m=mix(m,grN(l,p,x,y)*near,k);h=mix(h,a.a,k);}}
  // тропы, дворы, берег
  float wet=vW.y-${SEA},pt=K.a;
  {float k=smoothstep(.25,.75,pt+(n2.g-.5)*.5+(h-.5)*.2);if(k>.01){vec4 a=grC(${soil},p,x,y);c=mix(c,vec3(${P.soil})*a.rgb*GM[${soil}]*(.72+.5*n2.r),k);if(near>0.)m=mix(m,grN(${soil},p,x,y)*near,k);}}
  {float k=${P.bk}*smoothstep(.60,.86,gN.y);if(k>.01&&vW.y<${SEA}+${P.bh.toFixed(1)}){vec4 a=grC(${lay[P.bl]},p,x,y);vec3 q=vec3(${P.beach})*a.rgb*GM[${lay[P.bl]}]*(.75+.45*n2.b);q*=mix(.42,1.,smoothstep(.0,.55,wet+(h-.5)*.2));q=mix(q,vec3(${P.deep}),smoothstep(-.2,-3.,wet));c=mix(c,q,k);if(near>0.)m=mix(m,grN(${lay[P.bl]},p,x,y)*near,k);gR=mix(gR,mix(.35,.95,smoothstep(.0,.5,wet)),k);}}
  // скала: две проекции сбоку, на полках мох и трава
  float sl=smoothstep(.835,.70,gN.y+(n2.g-.5)*.14+(h-.5)*.06);
  if(sl>.01){vec3 an=abs(gN);an=pow(an,vec3(3.));float wx=an.x/(an.x+an.z+1e-4);vec2 a1=vec2(vW.z,-vW.y),a2=vec2(vW.x,-vW.y);vec2 q=wx>.5?a1:a2;vec2 qx=dFdx(q),qy=dFdy(q);if(abs(wx-.5)<.02){qx=vec2(px);qy=vec2(px);}
   vec4 a=grC(${mrok},q*.8,qx*.8,qy*.8),b=grC(${mrok},R37*q*.13+.4,R37*qx*.13,R37*qy*.13);float st=.5+.5*sin(vW.y*1.9+n1.r*9.+n2.g*3.);
   vec3 g=a.rgb*GM[${mrok}],r=mix(vec3(${P.r1}),vec3(${P.r2}),n2.r*.5+st*.5)*mix(vec3(lu(g)),g,.8)*(.45+.55*lu(b.rgb)*GI[${mrok}])*(.74+.5*n1.b);${P.bands.replace('MR', mrok)}r=mix(r,vec3(${P.ledge})*(.6+.8*a.a),smoothstep(.52,.74,gN.y+(b.a-.5)*.5)*${P.lk});
   c=mix(c,r,sl);if(ds<140.){vec2 t=grN(${mrok},q*.8,qx*.8,qy*.8)*1.5;gT=(wx>.5?vec3(0.,-t.y,t.x):vec3(t.x,-t.y,0.))*sl*(1.-smoothstep(80.,140.,ds));}m*=1.-sl;gR=mix(gR,.86,sl);}
  // вдали рисунок крупнее, чтобы не повторялся
  {float k=smoothstep(45.,190.,ds);if(k>0.){vec4 a=grC(${farr},R37*p*.21,R37*x*.21,R37*y*.21);c*=mix(1.,.30+.70*lu(a.rgb)*GI[${farr}],k*.8);}}
  #ifdef RING
  c=mix(c,vec3(${P.ring})*(.7+.8*n1.b),cn*.8*(1.-sl));c=mix(c,vec3(.74,.79,.86),smoothstep(${P.snow[0]}.,${P.snow[1]}.,vW.y+(n1.g-.5)*130.-(1.-gN.y)*150.));
  #endif
  ${P.peak ? `#ifndef RING\n  {float k=smoothstep(${P.snow[0]}.,${P.snow[1]}.,vW.y+(n1.g-.5)*130.-(1.-gN.y)*150.);c=mix(c,vec3(.74,.79,.86),k);gR=mix(gR,.75,k);m*=1.-.7*k;}\n  #endif` : ''}
  ${P.crust ? `{float k=smoothstep(.4,.9,pt)*(1.-sl)*smoothstep(.2,.7,wet)*(1.-smoothstep(70.,190.,ds));if(k>.01){vec2 q=p*.36+(n2.rg-.5)*1.1,i=floor(q),f=q-i;float a=9.,b=9.;for(int u=-1;u<2;u++)for(int v=-1;v<2;v++){vec2 g=vec2(float(u),float(v)),o=fract(sin(vec2(dot(i+g,vec2(127.1,311.7)),dot(i+g,vec2(269.5,183.3))))*43758.5453);float l=length(g+o*.8+.1-f);if(l<a){b=a;a=l;}else b=min(b,l);}
   float w=1.-smoothstep(.02,.13+px*.6,b-a);c*=mix(1.,.90+.12*a,k);c=mix(c,vec3(.545,.538,.520)*(.86+.28*h),w*k*.75);gR=mix(gR,.82,k*.6);}}` : ''}
  float d=abs(vR.x);
  if(vR.w>.5){// обочина: кромка из гравия, укатанная земля, дальше стриженая трава, в широком повороте ловушка
   float e=(n2.r-.5)*1.5+(h-.5)*.7;vec2 gm;float gh;vec3 v=shl(p,x,y,n2,gm,gh);float tr=trail(p);
   float tp_=smoothstep(17.,18.5,vR.z)*smoothstep(${H}+2.8,${H}+3.4,d+e*.35)*(1.-smoothstep(vR.z-1.9,vR.z-1.4,d+e*.35)),ed=max(1.-smoothstep(${H}+.7,${H}+2.1,d+e*.8),tp_);
   float du=1.-smoothstep(${H}+1.4,${H}+3.6,d+e*1.2);vec4 so=grC(${soil},p,x,y);vec3 di=vec3(${P.edge})*so.rgb*GM[${soil}]*(.7+.5*n2.b);c=mix(c,di,du*.8);c=mix(c,v,ed);gR=mix(gR,.93,ed);if(near>0.)m=mix(m,gm*near,ed);
   float ks=max(du,ed);gK=1.-smoothstep(.006,.05,px);gH=-.035*tr;c=mix(c,c*.62,smoothstep(.05,.45,tr));c=mix(c,mix(di*.85,v*.55,ed),smoothstep(.45,.85,tr+(n2.r-.5)*.3)*.9);c*=.90+.10*smoothstep(.0,.6,abs(d-vR.z));}
  if(uRn.y>0.){float w=uRn.y*.35;c*=1.-w;gR=mix(gR,.62,uRn.y*.6);}
  ${red ? 'c=mix(vec3(lu(c)),c,.84)*.95;' : ''}gM=m;diffuseColor.rgb=c;}`
    : `{vec2 p=vW.xz;vec3 n1=texture2D(tN,p*.0061).rgb,n2=texture2D(tN,p*.043).rgb;float ds=length(vViewPosition);vec2 fu=(p-${C})/${S}+.5;vec4 K=vec4(0.);float cn=0.,dry;bool cut=false;
  #ifdef RING
  gN=normalize(vGn);cn=smoothstep(.40,.62,n1.g);
  #else
  K=texture2D(uK,fu);{float ca=texture2D(uF,fu).a;${hole}cn=max(ca,0.);}{vec2 m=texture2D(uM,fu).rg*2.-1.;gN=vec3(m.x,sqrt(max(.01,1.-dot(m,m))),m.y);if(vR.w>.5)gN=normalize(vGn);${wallN}}
  #endif
  vec3 a=texture2D(tG,p*.31).rgb,b=texture2D(tG,p*.053).rgb;vec3 c=meadC(p,n1,n2,dry)*(.35+9.*mix(a.g,b.g,.5));
  c=mix(c,vec3(.30,.21,.07)*(.8+.4*n2.g),K.g);c=mix(c,vec3(.16,.10,.26)*(.8+.4*n2.g),K.b);c=mix(c,mix(vec3(${P.n1})*.9,vec3(${P.m1}),n2.g)*(.6+8.*a.g*.5),smoothstep(.12,.75,cn+(n2.r-.5)*.4)*.88);c=mix(c,vec3(${P.soil})*(.7+.5*n2.r),K.a);
  float wet=vW.y-${SEA};c=mix(c,mix(vec3(${P.deep}),vec3(${P.beach})*(.7+.5*n2.b)*mix(.42,1.,smoothstep(0.,.5,wet)),smoothstep(-3.,-.2,wet)),${P.bk});
  float sl=smoothstep(.835,.70,gN.y+(n2.g-.5)*.14);if(sl>.0){vec3 rk=texture2D(tN,vec2(p.x+p.y,vW.y*2.2)*.09).rgb;c=mix(c,mix(vec3(${P.r1}),vec3(${P.r2}),rk.r)*(.5+.8*rk.g),sl);${P.band ? 'float bz=vW.y+n1.r*5.,b1=texture2D(tN,vec2(bz*.0131,.31)).r;c=mix(c,vec3(.62,.365,.205)*(.5+.8*rk.g),smoothstep(.56,.66,b1)*.6*sl);' : ''}}
  #ifdef RING
  c=mix(c,vec3(${P.ring})*(.7+.8*n1.b),cn*.8*(1.-sl)*smoothstep(260.,170.,vW.y));c=mix(c,vec3(.74,.79,.86),smoothstep(${P.snow[0]}.,${P.snow[1]}.,vW.y+(n1.g-.5)*130.));
  #endif
  if(vR.w>.5){float d=abs(vR.x),e=(n2.r-.5)*1.5,gh;vec2 gm;vec3 v=shl(p,p,p,n2,gm,gh);float ed=max(1.-smoothstep(${H}+.7,${H}+2.1,d+e*.8),smoothstep(17.,18.5,vR.z)*smoothstep(${H}+2.8,${H}+3.4,d)*(1.-smoothstep(vR.z-1.9,vR.z-1.4,d)));c=mix(c,v,ed);float tr=trail(p);c*=1.-.45*smoothstep(.1,.7,tr);}
  if(uRn.y>0.)c*=1.-uRn.y*.3;diffuseColor.rgb=c;}`;
  const gu = { uNight: U.night, tN: U.noiseT, uRn: U.rn, uTr: SU.uTr, uTo: SU.uTo, ...hs, ...(RICH ? groundU({}) : { tG: { value: A.grass }, tV: { value: A.gravel } }) };
  const ground = k => {
    const m = fx(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), {
      key: 'ground' + k + (RICH ? D.id : 'L'),
      u: gu,
      vp: k == 'T' ? VT : '',
      v: vert(k),
      fp:
        (k == 'R' ? '#define RING\n' : '') +
        `uniform sampler2D tN,uM,uK;uniform highp sampler2D uF;uniform vec4 uRn;varying vec4 vR;varying vec3 vW,vGn;vec3 gN=vec3(0.,1.,0.),gT=vec3(0.);vec2 gM=vec2(0.);float gR=.96,gH=0.,gK=0.${LAMP ? ',tLp=0.;uniform float uNight' : ''};` +
        (RICH ? groundWords(SET) + AXES : 'uniform sampler2D tG;') +
        TRAIL +
        BUMP +
        MEAD +
        EDGE,
      f: [
        ['#include <color_fragment>', '#include <color_fragment>\n' + GF + (LAMP && k == 'B' ? 'if(vR.w>.5)' + LAMP : '')],
        ...(LAMP && k == 'B' ? [['#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*vec3(3.2,2.2,1.25)*tLp;\n#include <opaque_fragment>']] : []),
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=gR;'],
        ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(gN+vec3(gM.x,0.,gM.y)+gT,0.)).xyz);if(gK>.02&&gH!=0.)normal=bmp(normal,gH,gK,vViewPosition);'],
      ],
    });
    return m;
  };
  // тень от холмов и стен ущелья: та же сетка, чуть утоплена, чтобы склон не затенял сам себя рябью
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: 2 });
  depth.onBeforeCompile = s => {
    Object.assign(s.uniforms, hs);
    s.vertexShader = VT + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=tileP();transformed.y-=.45;');
  };
  depth.customProgramCacheKey = () => 'landDepth';
  // ---------- дорога: два ряда в каждую сторону, кромка крошится в гравий
  const LK = `clamp(max(max(lq(e,${(HALF - 0.42).toFixed(2)},.07,pd),lq(e,3.62,.06,pd)*step(fract(s/9.),.42)),max(lq(e,.14,.055,pd)*step(fract(s/520.),.55),lq(d,0.,.07,pd)*step(.55,fract(s/520.))*step(fract(s/9.),.5))),0.,1.)`;
  const START = `if(s<1.6&&s>=0.){vec2 q=floor(vec2(d*2.,s*2.));if(e<${(HALF - 0.3).toFixed(2)})w=max(w,mod(q.x+q.y,2.));}float bk=${L.toFixed(3)}-s;if(bk<84.&&bk>4.){float r=mod(bk-8.,9.),row=floor((bk-8.)/9.),sg=mod(row,2.)<.5?-1.:1.;float x=d-sg*2.5;if(bk>8.&&row<8.)w=max(w,max(lq(r,.2,.07,ps)*step(abs(x),1.25),step(r,2.)*step(.2,r)*max(lq(x,1.2,.06,pd),lq(x,-1.2,.06,pd))));}`;
  const WET = `float wet=uWet*mix(.72,1.,smoothstep(.46,.66,n2.b*.6+n1.r*.55));if(uRn.y>0.){float op=mix(.45,1.,openS(vW+vec3((n2.g-.5)*4.,1.6,(n2.r-.5)*4.)));wet*=op;rFi=op;rPu=pudl(n1,n2,aTr,smoothstep(${(HALF - 2.2).toFixed(2)},${(HALF - 0.2).toFixed(2)},e),FINE)*smoothstep(.3,.8,op);c*=1.-.12*op;if(dsV<60.)rQ=rip(vW.xz,sqrt(max(fwidth(vW.x),1e-4)*max(fwidth(vW.z),1e-4)))*mix(.10,.42,rPu)*rFi;}c*=1.-.40*wet;c*=1.-.40*rPu;`;
  const road = fx(new T.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), {
    key: (RICH ? 'road3R' : 'road3L') + (TUN.length || LAMP ? D.id : ''),
    u: { ...(RICH ? groundU({}) : { tA: { value: A.asphalt }, tV: { value: A.gravel } }), tN: U.noiseT, tR: { value: A.roadD }, uWet: U.wet, uNight: U.night, ...rainU({}), ...cshU({}) },
    v: [
      ['#include <common>', '#include <common>\nattribute vec4 aR;varying vec4 vR;varying vec3 vW;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;vW=position;'],
    ],
    fp:
      (RICH ? 'uniform sampler2D tN;' : 'uniform sampler2D tA,tN;') +
      'varying vec4 vR;varying vec3 vW;uniform float uWet,uNight;float tLp=0.,rRg=.9,rRf=0.,rPu=0.,rFi=0.;vec2 rQ=vec2(0.);float ln(float x,float c,float w){return 1.-smoothstep(w,w+max(fwidth(x)*1.1,.012),abs(x-c));}' +
      RAINU +
      (LOW ? 'vec3 cshP;' : CSH) +
      (RICH ? BUMP + groundWords(SET) + AXES + ASPHR : ASPH + 'float lq(float x,float c,float w,float p){return 1.-smoothstep(w,w+max(p*1.1,.012),abs(x-c));}') +
      EDGE,
    f: [
      [
        '#include <color_fragment>',
        RICH
          ? `#include <color_fragment>
{cshP=vW;vec2 P=vW.xz;float d=vR.x,s=vR.y,e=abs(d),dsV=length(vViewPosition);vec3 Wx=dFdx(vW),Wy=dFdy(vW);vec2 Px=Wx.xz,Py=Wy.xz,Qx=vec2(dFdx(d),dFdx(s)),Qy=vec2(dFdy(d),dFdy(s));float pd=abs(Qx.x)+abs(Qy.x),ps=abs(Qx.y)+abs(Qy.y),pw=max(abs(Px.x)+abs(Py.x),abs(Px.y)+abs(Py.y));
 vec3 n1=texture2D(tN,vec2(d*.012,s*.0043)).rgb,n2=texture2D(tN,P*.037).rgb,n3=texture2D(tN,vec2(d*.21,s*.0035)).rgb;
 vec3 c=asphalt(${asph},P,Px,Py,Qx,Qy,pw,s,d,n1,n2,n3,vec2(vR.z,vR.w),3.7,0.,dsV)*1.06,a=aA;
 float grn=(aHt-.5)*aK_,wear=smoothstep(.16,.46,n2.r*.55+.20+grn*-.42+(a.r-.0685)*1.2)*(1.-.40*smoothstep(.2,.8,vR.w)*exp(-(d-vR.z)*(d-vR.z)/5.))*(1.-.25*aTr*n3.r),w=${LK};${START}
 float pg=.74+.26*clamp(lu(a)*14.6,.3,1.8);c=mix(c,vec3(.70,.69,.65)*pg*(.86+.22*n2.b),clamp(w,0.,1.)*wear*.95);pN*=1.-.45*w*wear;aH+=.0022*w*wear;
 // край: трещины, обкрошенный асфальт, нанесённая земля
 {vec4 g=grC(${grav},P*.7,Px*.7,Py*.7);float q=e+(n2.g-.5)*.55+(g.a-.5)*.22,k=smoothstep(${(HALF - 0.12).toFixed(2)},${(HALF + 0.02).toFixed(2)},q),dt=smoothstep(${(HALF - 1.3).toFixed(2)},${(HALF - 0.1).toFixed(2)},q);c=mix(c,vec3(${P.dirt})*(.5+7.*a.g),dt*.34);if(k>0.){vec2 m;float h;vec3 v=shl(P,Px,Py,n2,m,h);c=mix(c,v,k);pN=mix(pN,m,k);aRg=mix(aRg,.95,k);aH-=.02*k;}}
 ${WET.replace('FINE', '1.-aHt*mix(.5,1.,aK_)')}
 rRf=clamp(mix(mix(.06,.30,uNight)*(.5+n2.g),1.,wet),0.,1.);if(uRn.y>0.)rRf=mix(mix(rRf*.6,.74,rFi),1.,rPu);diffuseColor.rgb=c;{float gz=pow(1.-clamp((cameraPosition.y-vW.y)/dsV,0.,1.),6.);aRg-=.10*gz*(1.-uWet);}rRg=clamp(aRg-.16*w*wear-.80*wet+.08*(n2.b-.5),.07,1.);if(uRn.y>0.)rRg=mix(max(rRg,mix(.5,.24,rFi)),.035,rPu);}${TNL}${LAMP}`
          : `#include <color_fragment>
{cshP=vW;float d=vR.x,s=vR.y,e=abs(d),pd=fwidth(d),ps=fwidth(s);vec3 n1=texture2D(tN,vec2(d*.012,s*.0043)).rgb,n2=texture2D(tN,vec2(d,s)*.037).rgb,n3=texture2D(tN,vec2(d*.21,s*.0035)).rgb;float dsV=length(vViewPosition);
 vec3 c=asphalt(vec2(d,s),s,d,n1,n2,n3,vec2(vR.z,vR.w),3.7,0.,dsV)*.80,a=aA;float wear=smoothstep(.22,.52,n2.r*.55+a.r*.95),w=${LK};${START}c=mix(c,vec3(.62,.62,.6)*(.7+.5*a.r),w*wear*.92);
 float k=smoothstep(${(HALF - 0.12).toFixed(2)},${(HALF + 0.06).toFixed(2)},e+(n2.g-.5)*.5);if(k>0.){vec2 m;float h;c=mix(c,shl(vW.xz,vW.xz,vW.xz,n2,m,h),k);}
 ${WET.replace('FINE', 'a.g*3.+.3')}
 rRf=mix(mix(.06,.28,uNight),1.,wet);if(uRn.y>0.)rRf=mix(.74*rFi,1.,rPu);diffuseColor.rgb=c;rRg=clamp(aRg-.18*w+.1*(n2.b-.5),.38,1.);rRg=mix(rRg,.16,wet);if(uRn.y>0.)rRg=mix(max(rRg,.26),.035,rPu);}${TNL}${LAMP}`,
      ],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=rRg;'],
      ['#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular*=mix(1.,.36,uWet);reflectedLight.directSpecular*=mix(1.,.5,uWet);' + PUDL],
      ['#include <opaque_fragment>', (TNL || LAMP ? 'outgoingLight+=diffuseColor.rgb*vec3(3.2,2.2,1.25)*tLp;\n' : '') + '#include <opaque_fragment>\ngl_FragColor.a=1.-rRf;'],
      [
        '#include <normal_fragment_maps>',
        (RICH ? '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(pT*pN.x+pB*pN.y,0.)).xyz*(1.-.6*uWet*(1.-uRn.y)));normal=bmp(normal,aH,aK_,vViewPosition);' : '') +
          'if(rFi>0.){normal=normalize(mix(normal,normalize(nonPerturbedNormal),max(rPu,.30*rFi)));normal=normalize(normal+(viewMatrix*vec4(rQ.x,0.,rQ.y,0.)).xyz);}',
      ],
    ],
  });
  // ---------- озёра: одна гладь на всю карту. Насколько далеко берег, видно по глубине под водой
  const water = fx(new T.MeshPhysicalMaterial({ color: 0x0c1a1a, roughness: 0.06, metalness: 0, ior: 1.33, specularIntensity: 1 }), {
    key: 'sealake',
    u: { tN: U.noiseT, uTime: U.time, uNight: U.night, uF: F.uF, ...rainU({}) },
    vp: 'varying vec3 vP;',
    v: [['#include <begin_vertex>', '#include <begin_vertex>\nvP=position;']],
    fp: 'uniform highp sampler2D uF;' + RAINU + SEAG,
    f: [
      [
        '#include <color_fragment>',
        `{float ds=length(vViewPosition);vec2 fu=(vP.xz-${C})/${S}+.5;float dp=9.;if(max(abs(fu.x-.5),abs(fu.y-.5))<.499){vec4 f=texture2D(uF,fu);dp=${SEA}-(f.r+f.g);}if(dp<-.35)discard;float sh=dp*${D.look == 'sea' ? '4.4' : '3.2'};diffuseColor.rgb=seaC(vP.xz,sh+1.2,uTime*.7,${D.look == 'sea' ? '.55' : '0.'},vec3(${P.w1}),vec3(${P.w2}),ds);wFo*=${D.look == 'sea' ? '.62' : '.50'};diffuseColor.rgb=mix(vec3(${P.w0}),diffuseColor.rgb,${D.look == 'sea' ? '1.' : '.7'});}`,
      ],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.06,.16,uRn.y),.9,wFo);'],
      [
        '#include <normal_fragment_maps>',
        `{float ds=length(vViewPosition);vec3 a=seaN(vP.xz*${D.look == 'sea' ? '1.' : '1.6'},uTime*.8,ds,${P.wh}+.5*uRn.y);if(uRn.y>0.&&ds<50.){vec2 q_=rip(vP.xz,ds*.004);a+=vec3(q_.x,0.,q_.y)*.3;}normal=normalize(normal+(viewMatrix*vec4(a,0.)).xyz);}`,
      ],
      ['#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=mix(-1.,1.,wFo);'],
    ],
  });
  // ---------- поребрик
  const kerb = fx(new T.MeshStandardMaterial({ roughness: 0.6 }), {
    u: { tN: U.noiseT },
    key: 'kerb',
    v: [
      ['#include <common>', '#include <common>\nattribute vec4 aR;varying vec4 vR;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;'],
    ],
    fp: 'uniform sampler2D tN;varying vec4 vR;',
    f: [
      [
        '#include <color_fragment>',
        `{float k=smoothstep(-.03,.03,sin(vR.y*3.14159/1.1)),e=abs(vR.x)-${H}+6.;vec3 n=texture2D(tN,vec2(vR.x*.3,vR.y*.06)).rgb,m=texture2D(tN,vec2(vR.x*.9,vR.y*.011)).rgb;vec3 c=mix(vec3(.46,.022,.018),vec3(.6,.59,.56),k);c*=.62+.6*n.r;float r=smoothstep(.45,.75,m.g*.7+n.b*.35);c=mix(c,vec3(.05,.048,.046),r*.55*(1.-smoothstep(6.1,7.1,e)*.6));c*=.82+.18*(.5+.5*sin(vR.y*20.));diffuseColor.rgb=c;}`,
      ],
    ],
  });
  // ---------- трава: кусты из настоящих травинок ходят за камерой, рисунок и цвет те же, что у земли под ними. В полях колосья и лаванда рядами
  const grass = (R, wide) => {
    const m = fx(new T.MeshStandardMaterial({ roughness: 0.82, side: 2 }), {
      key: 'tuftL' + wide,
      u: { uTr: SU.uTr, uTo: SU.uTo, uCw: SU.uCw, uGu: U.gust, uTime: U.time, tN: U.noiseT, ...hs },
      vp: `attribute vec4 iG;uniform vec4 uCw[3],uGu;uniform vec3 uCam;uniform highp sampler2D uF;uniform sampler2D uM,uK,tN;uniform float uTime;varying vec3 vCo,vWp;varying float vH;` + TRAIL + MEAD,
      v: [
        [
          '#include <begin_vertex>',
          `const float R=${R.toFixed(1)};vec2 b=iG.xy*2.*R,p=b+floor((uCam.xz-b)/(2.*R)+.5)*2.*R;vec2 fu=(p-${C})/${S}+.5;vec4 K=textureLod(uK,fu,0.);float lav=step(.5,K.b),whe=step(.5,K.g)*(1.-lav);
 if(lav>.5){p.y=(floor(p.y/1.7+.5)+(iG.w-.5)*.42)*1.7;fu=(p-${C})/${S}+.5;}
 vec4 f=textureLod(uF,fu,0.);float ds=distance(p,uCam.xz),g=f.b;vec3 n1=textureLod(tN,p*.0061,0.).rgb,n2=textureLod(tN,p*.043,0.).rgb;float dry;vec3 co=${red ? 'mix(vec3(.300,.215,.095),vec3(.200,.150,.070),n2.r);dry=.5' : 'meadC(p,n1,n2,dry)'};${red ? 'g*=smoothstep(.44,.60,n2.b*.6+n1.g*.4)*.62;' : D.look == 'sea' ? 'g*=mix(.55,1.,n2.b);' : ''}
 float r1=fract(iG.w*17.31),r2=fract(iG.w*53.7),r3=fract(iG.z*91.13),k=step(.06,g)*(1.-smoothstep(R*.70,R*.97,ds))*step(iG.z,.25+g*1.1+whe+lav);
 float tr=trail(p),h=mix(.20,.46,r1*r1)*mix(.35,1.,g)*mix(1.25,.85,dry)*(1.+.9*step(.93,r2)*step(.6,g)),wd_=mix(1.,1.5,r3)*${wide ? '1.9' : '1.'};
 if(whe>.5){h=.72+.22*r1;co=mix(vec3(.30,.205,.066),vec3(.40,.295,.105),r2);}if(lav>.5){h=.40+.18*r1;co=vec3(.060,.085,.040);}
 h*=k*(1.-.82*tr);float an=iG.w*6.283,cs=cos(an),sn=sin(an);vec3 q=position;q.xz=mat2(cs,-sn,sn,cs)*q.xz*wd_*mix(.55,1.,min(1.,h*3.));
 vec2 wd=vec2(sin(uTime*1.7+p.x*.35+p.y*.22)+.5*sin(uTime*3.9+p.x*1.3),cos(uTime*1.4+p.y*.31))*.055;for(int i=0;i<3;i++){vec4 c=uCw[i];vec2 gg=p-c.xy;float L=dot(gg,gg);if(L<30.)wd+=(normalize(gg+.001)*.5+c.zw*.016)*exp(-L*.16);}{vec2 gg=p-uGu.xy;float L=length(gg)+.01;wd+=gg/L*uGu.z*.9*smoothstep(uGu.w,0.,L);}
 float ty=q.y;vec3 transformed=vec3(p.x+q.x,f.r+f.g-.03+ty*h,p.y+q.z);transformed.xz+=wd*ty*ty*h*(1.6-tr);if(k<.02)transformed.y=-999.;
 float ti=smoothstep(.55,1.,ty);co*=mix(.42,1.32,ty)*(.80+.45*r3);if(lav>.5)co=mix(co,mix(vec3(.150,.082,.300),vec3(.265,.150,.440),r2),smoothstep(.42,.62,ty)*(.75+.5*r3));if(whe>.5)co=mix(co,vec3(.50,.375,.150),ti*.6);
 // цветы на лугу: пятнами одного цвета
 if(lav+whe<.5&&g>.5&&r2>${red ? '1.9' : '.90'}){float z=n1.r+n2.b*.4;vec3 fc=z<.60?vec3(.78,.76,.70):z<.74?vec3(.72,.50,.035):z<.86?vec3(.52,.055,.045):vec3(.30,.16,.52);if(n2.r>.50)co=mix(co,fc,step(.86,ty));}
 vCo=co;vWp=transformed;vH=ty;`,
        ],
      ],
      fp: 'varying vec3 vCo,vWp;varying float vH;uniform vec4 uRn;',
      f: [
        ['#include <color_fragment>', 'diffuseColor.rgb=vCo*(1.-.25*uRn.y);'],
        ['#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 nonPerturbedNormal=normal;float faceDirection=1.;'],
        thriftShadow(!wide),
        ['#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float bk=pow(max(dot(-geometryViewDir,directLight.direction),0.),4.);reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(.26,.30,.08)*vH*(.5+1.6*bk);reflectedLight.indirectDiffuse*=mix(.55,1.1,vH);}'],
      ],
    });
    m.own.uRn = U.rn;
    return m;
  };
  return { ground, depth, road, water, kerb, grass };
}
