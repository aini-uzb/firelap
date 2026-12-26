// Небо: объёмные облака, воздух и свет от него. Считается один раз при смене времени суток и складывается в картинки,
// поэтому в гонке стоит одно чтение на точку. Из того же неба берутся цвет дымки и рассеянный свет: всё в кадре согласовано
import * as T from 'three';
import { U, LITE, LOW } from './gfx.js';

const V = (x, y, z) => new T.Vector3(x, y, z),
  AZ = [0.78, 0.62]; // сторона света, откуда солнце
// Времена суток: 0 день, 1 закат, 2 ночь, 3 сумерки. Яркости в одних единицах с лампами
// el: высота солнца над горизонтом в городе и в лесу, градусы; disc: высота самого диска, если он не там, откуда светит
// z, m, h: цвет неба над головой, посередине и у горизонта; s: у горизонта под солнцем; g: ореол солнца
// lc, li, ei: цвет и сила солнца на земле, сила света неба [город, лес]; cl: тени облаков на земле [город, лес]; sm: свет на дыме; et: оттенок рассеянного света, в тени прохладнее; amb: сколько неба видно со дна улицы; ag: отсвет от земли
// ray: сила лучей вокруг солнца; vl: сила света в воздухе между домами и деревьями; fk: как быстро в дымке тают красное, зелёное, синее, и насколько она гуще к солнцу; ex, bl: выдержка и свечение; fog: густота дымки [город, лес]; grd, grc, grh, vib: окраска теней и светов; key: обычная яркость кадра для выдержки; cs: короткие тени по глубине кадра
// sun: свет солнца на облаках; am, bm: свет неба на облаках сверху и снизу; rd: во что красится низ и дальние облака; cov: сколько облаков; hh: низ и верх слоя, км; tw: насколько часты высокие башни; sg: плотность; ho: насколько облака расступаются у солнца; kp: на каком расстоянии тают в воздухе; of: какой их кусок взят
// ci: перистые и рябь выше, cc: их цвет, hf: какой их кусок; be: розовый пояс напротив солнца; cg: зарево города у горизонта; gr: земля
export const TOD = [
  {
    // полдень: солнце выше, свет достаёт до мостовой между домами; небо светлее к горизонту, как на снимке, а не открыточное
    el: [53, 42],
    z: [0.07, 0.18, 0.43],
    m: [0.2, 0.375, 0.66],
    h: [0.55, 0.67, 0.82],
    s: [0.74, 0.79, 0.84],
    g: [1.0, 0.86, 0.64, 0.5],
    sun: [2.3, 2.14, 1.94],
    am: [0.46, 0.54, 0.68],
    bm: [0.165, 0.18, 0.215],
    cov: 0.5,
    of: [0, 0],
    ci: [0.7, 0],
    be: [0, 0, 0],
    cg: [0, 0, 0],
    cc: [1.15, 1.12, 1.08],
    rd: [1, 0.97, 0.93],
    hh: [1.2, 3.9],
    tw: 0.15,
    ho: 0.95,
    sg: 34,
    kp: 36,
    hf: [0, 0],
    gr: [0.115, 0.108, 0.098],
    lc: [1, 0.85, 0.62],
    li: 7.3,
    et: [1.03, 1, 0.97],
    ei: [1.85, 1.15],
    cl: [0.12, 0.4],
    sm: [1, 1.01, 1.04],
    amb: 0.52,
    ag: [0.13, 0.11, 0.085],
    vl: 0.55,
    fk: [0.74, 1, 1.42, 0.3],
    ray: 1,
    ex: 1.6,
    bl: 0.13,
    fog: [0.00066, 0.00054],
    grd: [0.34, 0.45, 1],
    grc: [0.97, 1.0, 1.05],
    grh: [1.05, 1.0, 0.92],
    vib: [1.1, 1.13, 0.28, 0.32],
    key: -2.7,
    lm: 0.6, // насколько глаз привыкает: в тени домов светлее, на открытом месте как было
    cs: 1,
  },
  {
    el: [17, 14],
    z: [0.045, 0.115, 0.275],
    m: [0.17, 0.235, 0.29],
    h: [0.58, 0.4, 0.26],
    s: [1.75, 0.83, 0.24],
    g: [1.5, 0.7, 0.17, 1.1],
    sun: [2.9, 1.45, 0.55],
    am: [0.22, 0.22, 0.36],
    bm: [0.085, 0.075, 0.13],
    cov: 0.5,
    of: [12, 30],
    ci: [0.85, 0.32],
    be: [0.16, 0.06, 0.09],
    cg: [0, 0, 0],
    cc: [2.1, 0.85, 0.42],
    rd: [0.72, 0.5, 0.5],
    hh: [1.3, 3.6],
    tw: 0.05,
    ho: 0.9,
    sg: 32,
    kp: 40,
    hf: [0.4, 0.2],
    gr: [0.09, 0.058, 0.036],
    lc: [1, 0.6, 0.26],
    li: 9.5,
    et: [0.74, 0.95, 1.3],
    ei: [1.35, 1.2],
    cl: [0.25, 0.4],
    sm: [0.62, 0.53, 0.47],
    amb: 0.62,
    ag: [0.12, 0.065, 0.03],
    vl: 1.05,
    fk: [0.88, 1, 1.22, 0.8],
    ray: 0.6,
    ex: 1.64,
    bl: 0.17,
    fog: [0.00058, 0.0006],
    grd: [0.34, 0.6, 0.7],
    grc: [0.72, 0.97, 1.2],
    grh: [1.06, 1, 0.9],
    vib: [1.2, 1.28, 0.34, 0.42],
    key: -3.4,
    cs: 1,
  },
  {
    el: [42, 38],
    disc: 24,
    z: [0.0038, 0.0098, 0.035],
    m: [0.0072, 0.02, 0.06],
    h: [0.02, 0.036, 0.072],
    s: [0.038, 0.047, 0.068],
    g: [0.035, 0.048, 0.075, 0.5],
    sun: [0.1, 0.13, 0.19],
    am: [0.009, 0.014, 0.034],
    bm: [0.019, 0.012, 0.03],
    cov: 0.46,
    of: [25, 8],
    ci: [0.6, 0.3],
    be: [0, 0, 0],
    cg: [0.1, 0.055, 0.04], // зарево города тёплое, как от уличных фонарей: вдали тепло, над крышами холодно
    cc: [0.05, 0.065, 0.1],
    rd: [1, 1, 1],
    hh: [1.3, 3.2],
    tw: 0,
    ho: 0.92,
    sg: 28,
    kp: 32,
    hf: [0.1, 0.6],
    gr: [0.012, 0.014, 0.02],
    lc: [0.32, 0.55, 1],
    li: 1.05,
    et: [0.95, 1, 1.05],
    ei: [1.5, 2.8],
    cl: [0.3, 0.5],
    sm: [0.13, 0.14, 0.17],
    amb: 0.7,
    ag: [0.02, 0.018, 0.022],
    vl: 0,
    fk: [1, 1, 1, 0],
    ray: 0.6,
    ex: 2.08,
    bl: 0.225,
    fog: [0.0013, 0.001],
    grd: [0.3, 0.65, 0.65],
    grc: [0.68, 1.0, 1.24],
    grh: [1.05, 1.01, 0.92],
    vib: [1.12, 1.28, 0.38, 0.5],
    key: -5.2,
    cs: 0,
  },
  {
    el: [40, 36],
    disc: -2.5,
    z: [0.012, 0.035, 0.125],
    m: [0.036, 0.058, 0.2],
    h: [0.16, 0.098, 0.2],
    s: [1.05, 0.36, 0.1],
    g: [0.74, 0.29, 0.04, 0.75],
    sun: [0.85, 0.27, 0.13],
    am: [0.05, 0.055, 0.17],
    bm: [0.055, 0.04, 0.105],
    cov: 0.44,
    of: [33, 21],
    ci: [0.9, 0.5],
    be: [0.1, 0.03, 0.1],
    cg: [0.04, 0.02, 0.05],
    cc: [0.8, 0.26, 0.36],
    rd: [1, 0.7, 0.75],
    hh: [1.4, 3.4],
    tw: 0,
    ho: 0.6,
    sg: 32,
    kp: 38,
    hf: [0.7, 0.1],
    gr: [0.026, 0.025, 0.032],
    lc: [0.42, 0.52, 1],
    li: 0.95,
    et: [0.85, 1, 1.12],
    ei: [1.35, 2.0],
    cl: [0, 0],
    sm: [0.24, 0.225, 0.26],
    amb: 0.68,
    ag: [0.05, 0.036, 0.04],
    vl: 0,
    fk: [0.92, 1, 1.16, 0],
    ray: 1,
    ex: 1.9,
    bl: 0.21,
    fog: [0.0013, 0.00105],
    grd: [0.3, 0.65, 0.65],
    grc: [0.72, 0.96, 1.26],
    grh: [1.07, 1, 0.9],
    vib: [1.1, 1.25, 0.38, 0.5],
    key: -4.6,
    cs: 0,
  },
];
// Те же четыре времени, но под тучами: солнца почти нет, свет ровный, у горизонта светлая полоса. w: 1 дождь, 2 ливень
const wetSky = [
  { z: [0.115, 0.15, 0.205], m: [0.2, 0.235, 0.285], h: [0.4, 0.44, 0.48], s: [0.5, 0.51, 0.5], g: [0.3, 0.29, 0.26, 0.2], sun: [0.8, 0.8, 0.78], am: [0.29, 0.335, 0.41], bm: [0.075, 0.095, 0.135], li: 1.9, lc: [1, 0.96, 0.9], ei: [1.75, 1.5], ag: [0.05, 0.05, 0.05], fog: [0.0017, 0.0016], ex: 1.62, bl: 0.17, grd: [0.36, 0.6, 0.7], grc: [0.86, 1, 1.1], grh: [1.02, 1, 0.97], vib: [1.0, 1.16, 0.3, 0.36], key: -2.6, lm: 0.7, sm: [0.62, 0.66, 0.72], rn: [0.5, 0.56, 0.64] },
  { z: [0.045, 0.07, 0.125], m: [0.105, 0.12, 0.155], h: [0.42, 0.27, 0.17], s: [1.35, 0.6, 0.17], g: [0.8, 0.34, 0.08, 0.6], sun: [1.9, 0.85, 0.28], am: [0.17, 0.16, 0.25], bm: [0.045, 0.042, 0.07], li: 3, lc: [1, 0.62, 0.32], ei: [1.45, 1.3], ag: [0.07, 0.045, 0.028], fog: [0.0017, 0.0016], ex: 1.72, bl: 0.2, grd: [0.32, 0.62, 0.7], grc: [0.72, 0.96, 1.2], grh: [1.06, 1, 0.9], vib: [1.12, 1.3, 0.38, 0.46], key: -3.8, sm: [0.36, 0.34, 0.34], rn: [0.42, 0.36, 0.34] },
  { z: [0.0045, 0.008, 0.021], m: [0.01, 0.017, 0.038], h: [0.034, 0.044, 0.068], s: [0.05, 0.052, 0.064], g: [0.01, 0.012, 0.018, 0.2], sun: [0.035, 0.042, 0.06], am: [0.012, 0.017, 0.036], bm: [0.02, 0.014, 0.026], li: 0.5, ei: [1.5, 2.6], fog: [0.0026, 0.0021], bl: 0.25, sm: [0.12, 0.13, 0.16], rn: [0.072, 0.085, 0.115] },
  { z: [0.011, 0.024, 0.068], m: [0.025, 0.048, 0.105], h: [0.1, 0.092, 0.115], s: [0.62, 0.25, 0.075], g: [0.4, 0.16, 0.03, 0.4], sun: [0.33, 0.12, 0.07], am: [0.06, 0.056, 0.125], bm: [0.017, 0.015, 0.034], li: 0.55, ei: [1.35, 1.9], fog: [0.0025, 0.002], bl: 0.235, sm: [0.19, 0.19, 0.225], rn: [0.125, 0.135, 0.175] },
];
const wetC = [];
const dim = (v, k) => v.map(q => q * k);
export const todOf = (n, w = 0) => {
  if (!w) return TOD[n];
  if (wetC[n * 2 + w]) return wetC[n * 2 + w];
  const q = wetSky[n],
    s = w > 1, // ливень темнее и ниже
    d = { ...TOD[n], ...q, cov: s ? 0.98 : 0.82, ci: [0, 0], be: [0, 0, 0], hh: s ? [0.6, 2.9] : [0.75, 2.5], tw: 0.25, ho: 0, sg: s ? 18 : 15, kp: s ? 19 : 26, rd: [1, 1, 1], cl: [0, 0], ray: 0, vl: 0, fk: [1, 1, 1.06, 0], cs: 0, fog: dim(q.fog, s ? 1.45 : 1), li: q.li * (s ? 0.6 : 1), wet: w };
  if (s) {
    // полуденный ливень светлый: небо серое, а не ночное, и мокрая дорога его отражает
    for (const k of ['sun', 'am', 'bm']) d[k] = dim(d[k], n ? 0.55 : 0.74);
    for (const k of ['z', 'm', 'h', 's']) d[k] = dim(d[k], n ? 0.78 : 0.95);
  }
  return (wetC[n * 2 + w] = d);
};
const dirOf = a => {
  const e = (a * Math.PI) / 180,
    l = Math.hypot(...AZ);
  return V((AZ[0] / l) * Math.cos(e), Math.sin(e), (AZ[1] / l) * Math.cos(e));
};

// место на картинке неба: у горизонта точек больше, там игрок смотрит чаще
export const SKYUV = `vec2 skyUV(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,sqrt(clamp(asin(clamp(d.y,0.,1.))*.63661977,0.,1.)));}`;
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
// Чистый воздух без облаков: от зенита к горизонту, тёплая сторона под солнцем, розовый пояс напротив него, зарево города и ореол солнца из четырёх слоёв, как рассеивает настоящая дымка
const AIR = `uniform vec3 aZ,aM,aH,aS,aB,aC,sD;uniform vec4 aG;
vec3 air(vec3 d){float h=max(d.y,0.);vec2 a=normalize(d.xz+1e-5),b=normalize(sD.xz);float k=.5+.5*dot(a,b),w=k*k*k;
 vec3 hz=mix(aH,aS,w);vec3 c=mix(aM,aZ,1.-exp(-max(h-.10,0.)*2.4));c=mix(c,hz,exp(-h*mix(6.8,4.2,w)));
 float q=(h-.17)*7.;c+=aB*(1.-k)*(1.-k)*exp(-q*q);
 c+=aC*exp(-h*8.5)*(.62+.24*sin(a.x*3.1+a.y*2.3+1.)+.14*sin(a.y*7.-a.x*4.));
 float m=max(dot(d,sD),0.);c+=aG.rgb*aG.a*(.10*pow(m,4.)+.20*pow(m,22.)+.34*pow(m,130.)+.55*pow(m,900.));return c;}`;

// шум: крупные комья, средние и мелкие завитки, край у куба сходится сам с собой
const NF = `vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float wo(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p);float m=1.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){vec3 o=vec3(x,y,k);vec3 r=o+h3(mod(i+o,f)+f*7.)-q;m=min(m,dot(r,r));}return 1.-sqrt(m);}
float gr(vec3 i,vec3 q,vec3 o,vec3 f){vec3 g=h3(mod(i+o,f)+f*3.)*2.-1.;return dot(g,q-o);}
float pe(vec3 p,vec3 f){p*=f;vec3 i=floor(p),q=fract(p),u=q*q*q*(q*(q*6.-15.)+10.);
 return mix(mix(mix(gr(i,q,vec3(0,0,0),f),gr(i,q,vec3(1,0,0),f),u.x),mix(gr(i,q,vec3(0,1,0),f),gr(i,q,vec3(1,1,0),f),u.x),u.y),mix(mix(gr(i,q,vec3(0,0,1),f),gr(i,q,vec3(1,0,1),f),u.x),mix(gr(i,q,vec3(0,1,1),f),gr(i,q,vec3(1,1,1),f),u.x),u.y),u.z);}`;
const NOISE = `uniform float z;${NF}
void main(){vec3 p=vec3(v,z);float P=0.,a=.5;for(float f=4.;f<70.;f*=2.){P+=pe(p,vec3(f))*a;a*=.5;}P=clamp(P*1.5+.5,0.,1.);
 float w1=wo(p,4.)*.625+wo(p,8.)*.25+wo(p,16.)*.125,w2=wo(p,8.)*.625+wo(p,16.)*.25+wo(p,32.)*.125,w3=wo(p,16.)*.625+wo(p,32.)*.375;
 float b=clamp((P-(w1-1.))/(2.-w1),0.,1.);gl_FragColor=vec4(b,w2,w3,P);}`;
// Карта погоды, 48 на 48 км: r где стоит облако и какое оно плотное, g до какой высоты растёт, b неровности низа. Меняется плавно и крупно, поэтому облака это цельные массы, а не обрывки
const WEATH = `uniform float cov,tw,cm;${NF}
void main(){vec3 p=vec3(v,.13);float m=pe(p,vec3(5.,5.,8.))*.60+pe(p+vec3(.37,.11,.2),vec3(11.,11.,8.))*.38+pe(p+vec3(.7,.3,.5),vec3(23.,23.,8.))*.09;
 float t=.50-cov,c=smoothstep(t+.02,t+.15,m);float g=.5+pe(p+vec3(.2,.6,.3),vec3(9.,9.,8.))*1.1;
 c=max(c,cm);gl_FragColor=vec4(c,clamp(mix(.24,1.,smoothstep(.25,1.,c)*clamp(g+tw,0.,1.)),.2,1.),clamp(.5+pe(p+vec3(.5,.2,.7),vec3(29.,29.,8.))*.75+pe(p+vec3(.1,.8,.4),vec3(63.,63.,8.))*.5,0.,1.),1.);}`;
// Высокие облака, 44 на 44 км: r перистые нити, g где они есть, b мелкая рябь, a где рябь
const CIRR = `${NF}
void main(){vec3 u=vec3(v,.3);vec2 w=vec2(pe(u,vec3(3.,3.,8.)),pe(u+vec3(.4,.2,.3),vec3(3.,3.,8.))),w2=vec2(pe(u+.1,vec3(9.,9.,8.)),pe(u+.6,vec3(9.,9.,8.)));vec2 q=v+w*.085+w2*.012;
 float f=0.,a=.5;vec3 F=vec3(3.,11.,8.);for(int i=0;i<6;i++){f+=a*pe(vec3(q,.17+float(i)*.11),F);F.xy*=2.;a*=.62;}
 float r=clamp(.5+f*.95,0.,1.),m=clamp(.5+pe(u+vec3(.2,.7,.1),vec3(4.,5.,8.))*1.0+pe(u+vec3(.6,.1,.4),vec3(9.,11.,8.))*.45,0.,1.);
 vec2 k=v+w*.05+w2*.008;float b=wo(vec3(k*vec2(1.,2.),.21),46.)*.55+wo(vec3(k*vec2(1.,2.),.57),96.)*.45,n=clamp(.5+pe(u+vec3(.8,.4,.6),vec3(4.,4.,8.))*1.1+pe(u+vec3(.3,.9,.2),vec3(10.,10.,8.))*.4,0.,1.);gl_FragColor=vec4(r,m,b,n);}`;

// Кучевые облака: луч идёт сквозь слой, в каждой точке смотрит, сколько света дошло от солнца и сколько неба видно сверху.
// Пишем не цвет, а доли: r свет солнца, g свет неба сверху, b прозрачность, a расстояние в километрах. Цвет накладывается при показе, а по расстоянию картинка плывёт по ветру без пересчёта
const CLOUD = (n, l) => `precision highp sampler3D;uniform sampler3D n3;uniform sampler2D wm;uniform vec3 sD,sL;uniform vec2 of,HH;uniform float jt,ho,ev,sg,bu,ya,mx;
float hg(float m,float g){float q=1.+g*g-2.*g*m;return (1.-g*g)/(q*sqrt(q));}
float den(vec3 p,bool fine,out float h){h=(p.y+dot(p.xz,p.xz)*7.848e-5-HH.x)/(HH.y-HH.x);if(h<0.||h>1.)return 0.;
 vec2 q=p.xz+of;vec4 w=textureLod(wm,q/48.,0.);float c=w.r;if(ho>0.)c*=1.-ho*smoothstep(.945,.992,dot(p,sD)/length(p));if(c<.05)return 0.;
 float u=h/w.g,k=h-bu*w.b*w.g;if(u>1.||k<0.)return 0.;
 float s=c*smoothstep(0.,.04,k)*(1.-smoothstep(.50,1.,u))*mix(1.34,.92,smoothstep(0.,.42,u));if(s<.15)return 0.;
 vec3 r=vec3(q.x,p.y+ev,q.y);float n=texture(n3,r*vec3(.148,.19,.148)).r*.60+texture(n3,r*.29+.6).g*.40+.05*(1.-smoothstep(.05,.40,u));
 float d=s-mix(.52,clamp((.82-n)*2.1,.07,mx),smoothstep(.20,.66,s));if(d<=0.)return 0.;
 if(fine){vec4 t=texture(n3,r*.53+.37);float t2=texture(n3,r*1.62).g,e=t.g*.50+t.b*.22+t2*.28;e=mix(1.-e,e,clamp(k*8.,0.,1.));d-=(1.-e)*.66*(1.-min(d*1.3,.85));}
 return clamp(d*4.2,0.,1.)*mix(.62,1.,h);}
void main(){float el=v.y*v.y*1.5707963,az=(v.x-.5)*6.2831853;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
 float b=6371.*d.y,t0=-b+sqrt(b*b+12742.*HH.x+HH.x*HH.x),t1=-b+sqrt(b*b+12742.*HH.y+HH.y*HH.y);t1=min(t1,t0+26.);
 float m=dot(d,sD),Tr=1.,ds=0.,X=0.,Y=0.,h0=fract(52.9829189*fract(dot(gl_FragCoord.xy+jt*vec2(5.588,17.1),vec2(.06711056,.00583715)))),j=(h0+jt)/${LITE ? '2.' : '4.'},j2=fract(h0*57.31+jt*.618);
 float P[4];{float G=1.;for(int o=0;o<4;o++){P[o]=mix(hg(m,.80*G),hg(m,-.20*G),.42)+.10*hg(m,.965*G)*step(float(o),.5);G*=.55;}}
 if(t0<80.){float st=clamp(t0*${LITE ? '.030,.13,.62' : '.017,.075,.34'}),fs=clamp(t0*.0065,${LITE ? '.034' : '.020'},.22),t=t0+j*st;int miss=99;
 for(int i=0;i<${n};i++){if(t>t1||Tr<.012)break;vec3 p=d*t;float h;
  if(miss>7){if(den(p,false,h)>0.){miss=0;t=max(t-st*(.4+.6*j2),t0);}else t+=st;continue;}
  float q=den(p,true,h);if(q>.003){miss=0;
   float s=0.,x=.035,hh;for(int k=0;k<${l};k++){s+=den(p+sL*(x*(.93+.2*j2)),k<2,hh)*x;x*=${l < 6 ? '2.9' : '1.95'};}
   float od=s*sg*.62,li=0.,A=1.,B=1.;for(int o=0;o<4;o++){li+=A*exp(-od*B)*P[o];A*=.47;B*=.37;}
   li*=mix(1.,1.-exp(-(od*1.3+q*1.6)),.35);
   float up=den(p+vec3(0.,.22,0.),false,hh)*.30+den(p+vec3(0.,.75,0.),false,hh)*.75;
   float a=1.-exp(-sg*q*fs);X+=Tr*a*li;Y+=Tr*a*min(exp(-up*ya)*mix(.42,1.,smoothstep(0.,.7,h))+.50*(1.-smoothstep(.05,.55,h))*smoothstep(.38,.80,texture(n3,(p+vec3(of.x,ev,of.y))*vec3(.31,.5,.31)).g),1.);ds+=Tr*a*t;Tr*=1.-a;}
  else miss++;t+=fs;}}
 float w=1.-Tr,tc=-b+sqrt(b*b+12742.*1.7+2.89);if(w<.004)X=Y=0.;gl_FragColor=vec4(min(X,24.),Y,Tr<.013?0.:Tr,w>.02?ds/w:min(tc,90.));}`;

// Небо целиком в сторону d: воздух, высокие облака, кучевые. w: сколько видно за облаками (звёзды, солнце). Кучевые лежат в двух картинках: пока досчитывается следующая, прошлая плывёт по ветру
const SKYC = `${AIR}
uniform sampler2D pA,pB,cT;uniform vec4 pO,cI;uniform vec3 cS,cA,cB,rd,cC;uniform float pK,kp;
vec4 pano(sampler2D t,vec3 d,vec2 o){vec3 p=d*textureLod(t,skyUV(d),0.).a;p.xz-=o;p.y=max(p.y,0.);return textureLod(t,skyUV(normalize(p)),0.);}
vec4 skyCol(vec3 d,vec4 ht){vec3 bg=air(d);float Tc=1.,m=dot(d,sD);
 {float g=smoothstep(.02,.20,d.y),r=smoothstep(.46,.86,ht.r)*smoothstep(.36,.70,ht.g)*cI.x,a=smoothstep(.34,.86,ht.b)*smoothstep(.50,.80,ht.a)*cI.y;a=(r+a*(1.-r))*g;
  float f=max(m,0.);f*=f;vec3 c=cC*(.62+.5*f+1.5*f*f*f*f)+cA*.35;bg=mix(bg,mix(c,bg,.10),a);Tc=1.-a*.62;}
 vec4 q=pK<=0.?pano(pA,d,pO.xy):pK>=1.?pano(pB,d,pO.zw):mix(pano(pA,d,pO.xy),pano(pB,d,pO.zw),pK);
 float w=1.-q.b,fa=1.-exp(-pow(q.a/kp,1.6));fa=max(fa,1.-smoothstep(.0,.050,d.y));float yy=clamp(q.g/max(w,.02),0.,1.);
 vec3 c=cS*mix(rd,vec3(1.),smoothstep(.12,.75,yy))*exp(-q.a*.012*(1.-rd))*q.r+cA*q.g+cB*max(w-q.g,0.)*(1.+.5*exp(-q.a*.18));
 return vec4(mix(c,bg*w,fa)+bg*q.b,Tc*mix(q.b,1.,fa*.75));}
vec2 hiP(vec3 d){float y=max(d.y,.02),b=6371.*y;return d.xz*(-b+sqrt(b*b+12742.*8.5+72.))/44.+cI.zw;}`;

const WIND = [0.0155, 0.0065]; // км в секунду: облака плывут медленно, но заметно
export class Sky {
  constructor(r, city) {
    this.r = r;
    this.city = city ? 0 : 1;
    this.n = -1;
    this.w = LITE ? 2048 : 4096;
    this.h = LITE ? 512 : 1024;
    this.spp = LITE ? 2 : 4;
    this.tw = LOW ? 64 : 128; // кусочек, который считается за кадр: на встроенной графике вчетверо меньше и через кадр
    this.th = LOW ? 32 : 64;
    this.scene = new T.Scene();
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const c3 = k => (this.u[k] = { value: V() }),
      f1 = (k, v = 0) => (this.u[k] = { value: v }),
      u = (this.u = {});
    for (const k of ['aZ', 'aM', 'aH', 'aS', 'aB', 'aC', 'sD', 'sL', 'cS', 'cA', 'cB', 'cC', 'rd', 'gr', 'et']) c3(k);
    for (const k of ['cov', 'tw', 'jt', 'ho', 'ev', 'pK', 'z', 'bu', 'ya', 'cm', 'mx']) f1(k);
    f1('sg', 30);
    f1('kp', 34);
    f1('cityK', city ? 1 : 0);
    for (const k of ['n3', 'wm', 'cT', 'pA', 'pB']) f1(k, null);
    u.aG = { value: new T.Vector4() };
    u.pO = { value: new T.Vector4() };
    u.cI = { value: new T.Vector4() };
    u.of = { value: new T.Vector2() };
    u.HH = { value: new T.Vector2(1.15, 3.6) };
    const mk = (f, o = {}) =>
      new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + f, uniforms: u, depthTest: false, depthWrite: false, ...o });
    this.mc = mk(CLOUD(LITE ? 60 : 150, LITE ? 4 : 6), {
      transparent: true,
      blending: T.CustomBlending,
      blendSrc: T.ConstantAlphaFactor,
      blendDst: T.OneMinusConstantAlphaFactor,
      blendSrcAlpha: T.ConstantAlphaFactor,
      blendDstAlpha: T.OneMinusConstantAlphaFactor,
    });
    // дымка: то же небо, но без облаков и чуть глаже, на весь шар
    this.mf = mk(
      `${AIR}void main(){float el=(v.y-.5)*3.14159265,az=(v.x-.5)*6.2831853;vec3 c=vec3(0.);for(int i=0;i<4;i++){float e=max(el,0.)+.012+float(i)*.022;c+=air(vec3(cos(az)*cos(e),sin(e),sin(az)*cos(e)));}gl_FragColor=vec4(min(c*.25,vec3(8.)),1.);}`,
    );
    this.mw = mk(WEATH);
    this.mh = mk(CIRR);
    const RT = (w, h, o) =>
      new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.ClampToEdgeWrapping, ...o });
    // облака по кругу: одна картинка видна, другая досчитывается по кусочку за кадр; lo: быстрый черновик при смене неба
    this.pan = [RT(this.w, this.h), RT(this.w, this.h)];
    this.lo = RT(this.w >> 2, this.h >> 2);
    this.wr = RT(LITE ? 512 : 1024, LITE ? 512 : 1024, { type: T.UnsignedByteType, wrapT: T.RepeatWrapping });
    this.cr = RT(LITE ? 1024 : 2048, LITE ? 1024 : 2048, { type: T.UnsignedByteType, wrapT: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: LITE ? 2 : 8 });
    u.wm.value = this.wr.texture;
    u.cT.value = this.cr.texture;
    this.A = { t: 0, rt: this.lo };
    this.B = null;
    this.job = null;
    this.t0 = 0;
    this.odd = 0;
    this.fg = RT(256, 128);
    // сцена, с которой снимается рассеянный свет: небо сверху, земля снизу, в городе ещё ряд домов у горизонта
    this.es = new T.Scene();
    this.es.add(
      new T.Mesh(
        new T.SphereGeometry(10, 48, 32),
        new T.ShaderMaterial({
          side: T.BackSide,
          depthWrite: false,
          depthTest: false,
          uniforms: u,
          vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: `uniform vec3 gr,et;uniform float cityK;varying vec3 d;${SKYUV}${SKYC}
          void main(){vec3 n=normalize(d);vec3 s=vec3(n.x,max(n.y,0.),n.z);vec3 c=min(skyCol(s,textureLod(cT,hiP(s),2.)).rgb,vec3(5.));float a=atan(n.z,n.x);
           float e=.22+.10*sin(a*3.+1.)+.07*sin(a*7.+2.);float b=cityK*(1.-smoothstep(e-.12,e+.06,n.y));vec3 w=mix(air(vec3(n.x,.05,n.z)),gr*3.1,.80);c=mix(c,w,b*.86);
           c=mix(gr,c,smoothstep(-.06,.03,n.y));gl_FragColor=vec4(c*et,1.);}`,
        }),
      ),
    );
    this.pm = new T.PMREMGenerator(r);
    this.mn = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + NOISE, uniforms: { z: { value: 0 } }, depthTest: false, depthWrite: false });
    this.env = null;
    // само небо в кадре
    this.stars = { value: 0 };
    this.moon = { value: 0 };
    this.disc = { value: V() };
    this.mesh = new T.Mesh(
      new T.SphereGeometry(2600, 48, 32),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { ...u, bo: U.bolt, rn: U.rn, sc: this.disc, st: this.stars, mo: this.moon, tm: U.time, dk: U.dynK },
        vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
        fragmentShader: `uniform vec3 sc;uniform vec4 bo,rn;uniform float st,mo,tm,dk;varying vec3 d;${SKYUV}${SKYC}
        float h1(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.7)))*43758.5);}
        void main(){vec3 n=normalize(d);vec4 c=skyCol(n,texture(cT,hiP(n)));float a=dot(n,sD),A=length(n-sD);
         if(a>.9){/* солнце с потемнением к краю, луна с морями; вокруг узкое сияние */float R=mix(.0100,.0165,mo),L=A/R,g=max(0.,1.-A*3.);vec3 k=sc*(.1+.9*dk)*(1.-smoothstep(.90,1.04,L));
          if(mo>.5&&L<1.1){vec3 x=normalize(cross(sD,vec3(0.,1.,0.))),y=cross(x,sD);vec2 p=vec2(dot(n,x),dot(n,y))/R;float s=texture(cT,p*.035+.31).r*.6+texture(cT,p*.09+.7).g*.55;k*=mix(.10,.42,smoothstep(.34,.74,s))*(.6+.4*sqrt(max(0.,1.-L*L)));}
          else k*=mix(1.,.55+.45*sqrt(max(0.,1.-min(L*L,1.))),1.-mo);
          c.rgb+=c.a*(k+sc*((1.-mo*.75)*(.024*g*g*g*g*g*g+.085*exp(-A*70.))+mo*.05*exp(-A*34.)));}
         if(st>0.&&n.y>0.){/* звёзды разной яркости и бледная полоса Млечного Пути */float v2=c.a*c.a*smoothstep(.02,.30,n.y);if(v2>.01){vec3 mw=normalize(vec3(.45,.52,-.72));float bd=dot(n,mw),W=exp(-bd*bd*13.),dn=0.;if(W>.05){dn=texture(cT,n.xz*.21+.13).g*.6+texture(cT,n.zx*.55+.4).r*.5;dn=smoothstep(.30,.95,dn);}
          for(int k=0;k<2;k++){vec3 q=n*(k==0?150.:330.),i=floor(q);float h=h1(i+float(k)*17.),th=k==0?.990:.986-.030*W*dn;if(h>th){vec3 o=vec3(h1(i+1.),h1(i+2.),h1(i+3.))*.5+.25;float s=length(fract(q)-o),b=fract(h*911.);b*=b;float tw=.78+.22*sin(tm*(1.5+3.*b)+h*400.);c.rgb+=mix(vec3(1.,.84,.66),vec3(.70,.84,1.),fract(h*317.))*st*tw*(k==0?.22+b*3.4:.16+b*.7)*smoothstep(k==0?.15+.10*b:.30,.0,s)*v2;}}
          c.rgb+=vec3(.0105,.0098,.0165)*st*W*(.25+1.4*dn)*v2;}}
         if(rn.z>.004){/* молния подсвечивает тучи изнутри, ярче всего там, где ударила */float m=max(dot(n,normalize(bo.xyz)),0.),l=dot(c.rgb,vec3(.3,.6,.1));c.rgb+=vec3(.62,.70,1.)*rn.z*(.05+.55*pow(m,6.)+1.1*pow(m,40.))*(.30+min(l*5.,1.6));}
         gl_FragColor=vec4(c.rgb,1.);}`,
      }),
    );
    this.mesh.renderOrder = 60; // после домов: закрытое ими небо не считается
    this.mesh.frustumCulled = false;
  }
  // все шейдеры неба просим собрать заранее, пока грузятся файлы (brew.js)
  brew(B) {
    const c = new T.PerspectiveCamera(),
      b = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ side: T.BackSide, depthWrite: false, depthTest: false })),
      pm = this.pm,
      L = [...B.pass(this.quad, this.cam, [this.mn, this.mc, this.mf, this.mw, this.mh], this.lo), ...B.add(this.es, c, null, this.lo), ...B.add(b, c, null, this.lo)];
    pm._setSize(256);
    pm._allocateTargets().dispose();
    return [...L, ...B.add(new T.Mesh(this.quad.geometry, pm._blurMaterial), this.cam, null, this.lo)];
  }
  noise() {
    const n = LITE ? 64 : 128,
      rt = new T.WebGL3DRenderTarget(n, n, n, { depthBuffer: false });
    const t = rt.texture;
    t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping;
    t.minFilter = t.magFilter = T.LinearFilter;
    const m = this.mn;
    for (let i = 0; i < n; i++) {
      m.uniforms.z.value = (i + 0.5) / n;
      this.pass(m, rt, i);
    }
    m.dispose();
    this.u.n3.value = t;
    this.pass(this.mh, this.cr);
  }
  // облака на момент t (секунды от смены неба) в картинку rt, проход i: каждый следующий подмешивается к среднему, поэтому зерна не остаётся
  cloud(rt, i, t) {
    const u = this.u;
    u.of.value.set(this.of[0] - this.wd[0] * t, this.of[1] - this.wd[1] * t);
    u.ev.value = -t * 0.0012; // комья медленно клубятся
    u.jt.value = i;
    this.mc.blendAlpha = 1 / (i + 1);
    this.pass(this.mc, rt);
  }
  // сколько секунд прошло от смены неба
  get now() {
    return Math.max(0, U.time.value - this.t0);
  }
  // куда сдвинуло ветром каждую картинку с тех пор, как она посчитана
  drift() {
    const t = this.now,
      a = t - this.A.t,
      b = this.B ? t - this.B.t : 0,
      [x, z] = this.wd;
    this.u.pO.value.set(x * a, z * a, x * b, z * b);
    this.u.cI.value.z = this.hf[0] - (x * t * 1.7) / 44;
    this.u.cI.value.w = this.hf[1] - (z * t * 1.7) / 44;
    const k = 1e3 * U.cl.value.w; // тени облаков на земле едут тем же ветром
    U.cl.value.x = -x * t * k;
    U.cl.value.y = -z * t * k;
  }
  // раз в кадр: кусочек следующей картинки облаков, потом плавная смена
  tick() {
    if (this.n < 0) return;
    const u = this.u,
      j = this.job;
    if (j) {
      const r = this.r,
        ac = r.autoClear,
        was = r.getRenderTarget(),
        su = r.shadowMap.needsUpdate,
        rt = j.rt,
        X = this.w / this.tw,
        Y = this.h / this.th,
        n = j.fast ? (LOW ? 24 : LITE ? 16 : 32) : LOW ? (this.odd ^= 1) : 1;
      r.autoClear = false;
      r.shadowMap.needsUpdate = false;
      rt.scissorTest = true;
      for (let q = 0; q < n; q++) {
        rt.scissor.set((j.k % X) * this.tw, Math.floor(j.k / X) * this.th, this.tw, this.th);
        this.cloud(rt, j.i, j.t);
        if (++j.k == X * Y) {
          j.k = 0;
          if (++j.i == this.spp) {
            this.job = null;
            this.B = { rt, t: j.t, on: this.now, d: j.fast ? 0.7 : 5 };
            u.pB.value = rt.texture;
            break;
          }
        }
      }
      rt.scissorTest = false;
      r.autoClear = ac;
      r.shadowMap.needsUpdate = su;
      r.setRenderTarget(was);
    } else if (this.B) {
      const k = (this.now - this.B.on) / this.B.d;
      u.pK.value = Math.max(0, Math.min(1, k));
      if (k >= 1) this.swap();
    }
    this.drift();
  }
  // следующая картинка стала видимой, начинаем считать новую: сразу на то время, когда её будет видно
  swap() {
    const u = this.u;
    this.A = this.B;
    this.B = null;
    u.pA.value = this.A.rt.texture;
    u.pK.value = 0;
    this.next(0);
  }
  next(fast) {
    const n = ((this.w * this.h * this.spp) / this.tw / this.th) * (LOW ? 2 : 1); // кадров на всю картинку
    this.job = { i: 0, k: 0, fast, rt: this.pan[this.A.rt === this.pan[0] ? 1 : 0], t: this.now + (fast ? 1 : (n / (LOW ? 40 : 80)) * 1.4) };
  }
  // досчитать небо сразу, без ожидания: для снимков и проверок
  flush() {
    for (let i = 0; i < 1e4 && (this.job?.fast || this.B); i++) {
      if (this.B) this.B.on = -1e9;
      this.tick();
    }
  }
  pass(m, rt, k = 0) {
    this.quad.material = m;
    this.r.setRenderTarget(rt, k);
    this.r.render(this.scene, this.cam);
  }
  // посчитать небо для времени суток n; повторный вызов с тем же ничего не делает
  set(n, force, w = 0) {
    if (n === this.n && w === this.wx && !force) return false;
    this.wx = w;
    const r = this.r,
      D = todOf(n, w),
      u = this.u,
      ac = r.autoClear,
      cc = r.getClearColor(new T.Color()).clone(),
      ca = r.getClearAlpha(),
      was = r.getRenderTarget(),
      su = r.shadowMap.needsUpdate;
    r.shadowMap.needsUpdate = false;
    r.autoClear = false;
    if (!u.n3.value) this.noise();
    this.n = n;
    U.sun.value.copy(dirOf(D.el[this.city]));
    const s = u.sD.value.copy(D.disc != null ? dirOf(D.disc) : U.sun.value);
    U.sky.copy(s);
    u.sL.value.copy(dirOf(Math.max(5, D.disc ?? D.el[this.city]))); // облака освещены чуть выше горизонта, иначе снизу рябит
    for (const [k, v] of [['aZ', D.z], ['aM', D.m], ['aH', D.h], ['aS', D.s], ['aB', D.be], ['aC', this.city ? D.cg.map(v => v * 0.45) : D.cg], ['cS', D.sun], ['cA', D.am], ['cB', D.bm], ['cC', D.cc], ['rd', D.rd], ['gr', D.gr], ['et', D.et]]) u[k].value.set(...v);
    u.aG.value.set(...D.g);
    u.HH.value.set(...D.hh);
    u.cov.value = D.cov;
    u.tw.value = D.tw;
    u.ho.value = D.ho;
    u.sg.value = D.sg;
    u.kp.value = D.kp;
    u.cm.value = w ? 0.72 : 0; // в дождь просветов нет
    u.mx.value = w ? 0.5 : 0.9;
    u.bu.value = w ? 0.3 : 0.15; // насколько неровен низ облаков
    u.ya.value = w ? 0.85 : 2.3; // как быстро темнеет вглубь: под сплошными тучами видно, где они толще
    u.cI.value.set(D.ci[0], D.ci[1], 0, 0);
    this.of = D.of;
    this.hf = D.hf;
    this.wd = WIND.map(v => v * (w ? 1 + w * 0.5 : 1) * (LITE ? 0.6 : 1));
    this.t0 = U.time.value;
    this.stars.value = w ? 0 : [0, 0, 1.7, 0.3][n];
    this.moon.value = n == 2 ? 1 : 0;
    this.disc.value.set(...[[34, 31, 26], [46, 23, 7.5], [1.5, 1.62, 1.75], [0, 0, 0]][n]).multiplyScalar(w ? 0.03 : 1);
    r.setClearColor(0, 0);
    this.pass(this.mw, this.wr);
    // сразу черновик, чёткое небо досчитывается по кусочкам: ни загрузка, ни смена времени суток не замирают
    for (let i = 0; i < 2; i++) this.cloud(this.lo, i, 0);
    this.A = { t: 0, rt: this.lo };
    this.B = null;
    u.pA.value = u.pB.value = this.lo.texture;
    u.pK.value = 0;
    this.next(1);
    this.drift();
    this.pass(this.mf, this.fg);
    U.fogMap.value = this.fg.texture;
    r.autoClear = ac;
    const old = this.env;
    this.env = this.pm.fromScene(this.es, 0, 0.1, 100);
    old?.dispose();
    r.setClearColor(cc, ca);
    r.setRenderTarget(was);
    r.shadowMap.needsUpdate = su;
    return true;
  }
}
