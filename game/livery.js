// Рисунки на кузове. Всё считается в краске машины: ни стёкла, ни фары, ни шины краски не имеют, поэтому рисунок на них попасть не может.
// Опорные места (оси, порог, кромка окон, капот, крыша) у каждой машины свои: livfit.js, пишет tools/blender/liv_fit.py
import * as T from 'three';
import { FIT } from './livfit.js';
// что крутит игрок: [поле стиля, название, от, до, шаг, как с завода]
export const KNOB = [
  ['ls', 'Масштаб', 0.5, 2, 0.05, 1],
  ['lz', 'Сдвиг вдоль', -0.8, 0.8, 0.05, 0],
  ['ly', 'Высота', -0.2, 0.2, 0.01, 0],
  ['la', 'Поворот', -45, 45, 5, 0],
];
// какому рисунку что крутить есть смысл: масштаб, сдвиг, высота, поворот, симметрия
const CAN = ['', 's', 'syr', 's', 'zrm', 'szyrm', 'szy', 'szyr', 'szyrm', 'szr', 'szyrm', 'szm', 'sy', 'szyrm', '', 'szyr'],
  BIT = { ls: 's', lz: 'z', ly: 'y', la: 'r', lm: 'm' };
export const can = (k, f) => (CAN[k] || '').includes(BIT[f]);
// почему поле не крутится
export const WHY = { ls: 'Размер задан кузовом', lz: 'Рисунок идёт по всей длине', ly: 'Рисунок лежит сверху', la: 'Рисунок держится оси машины', lm: 'Рисунок одинаков с обеих сторон' };

const V = (x, y, z, w) => ({ value: new T.Vector4(x, y, z, w) });
// числа одной машины: краска и второй цвет смотрят в один набор
export function livU(id, g, num) {
  const h = g.hubs,
    f = FIT[id] || [h[0][1], h[2][1], 0.25, g.H * 0.68, g.H * 0.7, g.L[0], g.L[1], h[0][1] - 0.4, 0.4, -1.1, -1.6, 0.9, 0.6, g.H];
  return {
    lvA: V(f[0], f[1], f[2], Math.max(f[3], f[2] + 0.3)),
    lvB: V(f[5], f[6], f[7], f[8]),
    lvC: V(f[9], Math.min(f[10], f[9] - 0.2), f[11], f[12]),
    lvP: V(1, 0, 0, 0),
    lvQ: V(1, num ? 1 : 0, f[4], f[13]),
    lvN: V(0, 0, 0, 0),
    lvT: V(0, 0, 0, 0),
  };
}
// место под номер: рисунок его обходит. o: [вдоль, высота, размер букв], t: [поперёк, вдоль, размер]
export function livNum(u, num, o, t) {
  const n = String(num || '').length;
  u.lvQ.value.y = n ? 1 : 0;
  if (n && o) u.lvN.value.set(o[0], o[1], (o[2] / 320) * (0.21 * n + 0.13), (o[2] / 320) * 0.43);
  else u.lvN.value.set(0, 0, 0, 0);
  if (n && t) u.lvT.value.set(t[0], t[1], (t[2] / 200) * (0.21 * n + 0.13), (t[2] / 200) * 0.43);
  else u.lvT.value.set(0, 0, 0, 0);
}
export function livSet(u, k, s) {
  const q = (f, d) => (s && can(k, f) && s[f] != null ? s[f] : d);
  u.lvP.value.set(q('ls', 1), q('lz', 0), q('ly', 0), (q('la', 0) * Math.PI) / 180);
  u.lvQ.value.x = q('lm', 1) ? 1 : 0;
}

export const LIVFN = `uniform vec4 lvA,lvB,lvC,lvP,lvQ,lvN,lvT;
float hh(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.7)))*43758.5);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float lvBox(vec2 p,vec2 b){vec2 d=abs(p)-b+.03;return length(max(d,0.))+min(max(d.x,d.y),0.)-.03;}
// молния: шесть вершин, отрицательно внутри
float lvBolt(vec2 p,vec2 m){vec2 v[6];v[0]=vec2(0.,.10);v[1]=vec2(.535,.5);v[2]=vec2(.47,.06);v[3]=vec2(1.,-.10);v[4]=vec2(.465,-.5);v[5]=vec2(.53,-.06);
float d=9.,s=1.;p*=m;for(int i=0;i<6;i++){vec2 a=v[i]*m,b=v[i==0?5:i-1]*m,e=b-a,w=p-a,q=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(q,q));bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);}
// языки пламени: x назад от корня, y поперёк (-1..1); положительно внутри
float lvFire(vec2 p){float s=-1.;for(int i=0;i<5;i++){float f=float(i),c=-.84+.42*f,l=i==1||i==3?1.:(i==2?.74:.58),x=p.x/l,y=p.y-c-.16*sin(p.x*5.5+f*2.1)*p.x*(1.-.35*x);s=max(s,.25*pow(max(1.-x,0.),.75)*(1.+.5*sin(clamp(x,0.,1.)*3.14))-abs(y)-.6*max(x-1.,0.));}return p.x<0.?max(s,min(1.,-p.x*3.)):s;}
// ячейки: 5 шашечки, 10 соты, 13 цифровой камуфляж. u: 0 у носа, 1 у кормы
float lvCell(float k,vec2 p,float u){
if(k<5.5){vec2 c=floor(p*6.2);return mod(c.x+c.y,2.)*step(hh(vec3(c,1.)),smoothstep(.18,.92,u));}
if(k<10.5){vec2 q=p.yx*7.4,a=mod(q,vec2(1.,1.732))-vec2(.5,.866),b=mod(q-vec2(.5,.866),vec2(1.,1.732))-vec2(.5,.866),g=dot(a,a)<dot(b,b)?a:b,i=floor((q-g)*4.+.5);g=abs(g);return step(max(g.x,dot(g,vec2(.5,.866))),.44)*step(hh(vec3(i,2.)),smoothstep(.12,.95,u));}
vec2 c=floor(p*13.);return step(.5,vn(vec3(c*.21,3.))*.6+vn(vec3(c*.5,9.))*.4);}
float lvAvg(float k,vec2 p,float u,float e){vec2 o=vec2(e*.45,e*.18);return .25*(lvCell(k,p+o,u)+lvCell(k,p-o,u)+lvCell(k,p+vec2(-o.y,o.x),u)+lvCell(k,p+vec2(o.y,-o.x),u));}
`;
// vB место на кузове (влево, вверх, вперёд; от земли и середины машины), vNb нормаль там же
export const LIVGL = `{float lk_=floor(lv.x+.5);if(lk_>.5){
vec3 nb_=normalize(vNb),an=abs(nb_);float k=lk_,ax=abs(vB.x),sm=lvQ.x,Z=vB.z,Y=vB.y,e=clamp(length(fwidth(vB))*.6,.0007,.03),s=0.;
float zm=(lvA.x+lvA.y)*.5,ym=(lvA.z+lvA.w)*.5,dh=lvA.w-lvA.z,sc=1./lvP.x,u=clamp((lvB.x-Z)/(lvB.x-lvB.y),0.,1.);
bool top=nb_.y>.62;float sd=smoothstep(.34,.46,an.x);
// полуширина верха: капот, крыша, багажник
float W=mix(mix(lvC.z,lvC.w,smoothstep(lvB.z+.05,lvB.w,Z)),lvC.z,smoothstep(lvC.x,lvC.y,Z))/.92*lvP.x;
// развёртка: вдоль кузова и вверх по борту, с борта без шва на капот и крышу, за угол на нос и корму
float fz=(1.-smoothstep(.45,.75,an.x))*step(an.y,.62)*sign(nb_.z);
vec2 p=vec2(zm-Z-fz*max(lvC.z-ax,0.),Y-ym+(top?max(lvC.z-ax,0.):0.));
if(sm<.5){if(top)p.y=vB.x;else if(vB.x<0.)p.y=-p.y+.37;}
{vec2 q=p-vec2(-lvP.y,lvP.z);float a=sm<.5&&vB.x<0.?-lvP.w:lvP.w,c=cos(a),d=sin(a);p=vec2(q.x*c+q.y*d,q.y*c-q.x*d)*sc;}
vec3 pn=(vec3(sm>.5?ax:vB.x,Y,Z)-vec3(0.,ym+lvP.z,zm+lvP.y))*sc;
if(lvP.w!=0.){float a=(sm<.5?sign(vB.x):1.)*lvP.w,c=cos(a),d=sin(a);pn.yz=vec2(pn.y*c+pn.z*d,pn.z*c-pn.y*d);}
#define LB(v,a,b) (smoothstep(a-e,a+e,v)*(1.-smoothstep(b-e,b+e,v)))
if(k<1.5)s=LB(ax,.075*W,.245*W);
else if(k<2.5){float t=p.y/dh+.30;s=max(LB(abs(t),-1.,.095),LB(abs(t-.165),-1.,.018))*sd;}
else if(k<3.5)s=max(LB(ax,-1.,.30*W),LB(ax,.345*W,.372*W));
else if(k<4.5){float a=.75+lvP.w,d=(zm-Z+lvP.y)*cos(a)-(Y-ym)*sin(a)+(sm<.5?.55*vB.x:0.);s=smoothstep(-e,e,d);}
else if(k<5.5)s=mix(lvAvg(k,p,u,e*sc),.5*u,smoothstep(.05,.14,e*sc));
else if(k<6.5){float r;if(top||(Y>lvA.w+.02&&Z>lvB.z)){vec2 q=vec2((lvB.x-.42+lvP.y-Z)/(lvB.x-.42-lvB.z)*sc*.98,(ax/max(lvC.z,.1)-.42)*2.);r=lvFire(q);s=smoothstep(-.012-e*2.,.012+e*2.,r);if(Z<lvB.z-.05)s=0.;}
else{float L=lvA.x-lvA.y-.55;vec2 q=vec2((lvA.x-.34+lvP.y-Z)/L*sc,(Y-ym-lvP.z)/(dh*.5)*mix(1.,sc,.5));r=lvFire(q);s=smoothstep(-.012-e*3.,.012+e*3.,r);}
s=max(s,LB(r,-.115,-.078)*step(.02,zm+1.-u*2.));}
else if(k<7.5){float L=lvA.x-lvA.y-.70;vec2 q,m;float t;if(top){m=vec2(lvB.x-lvB.z-.35,.42*lvC.z);q=vec2((lvB.x-.22+lvP.y-Z)/m.x-.5,(ax-lvC.z*.44)/m.y);}else{m=vec2(L,dh*.62);q=vec2((zm+L*.5+lvP.y-Z)/L-.5,(Y-(lvA.z+dh*.46)-lvP.z)/m.y);}
{float c=cos(lvP.w),d=sin(lvP.w);q=vec2(q.x*m.x*c+q.y*m.y*d,q.y*m.y*c-q.x*m.x*d)/m*sc;}t=lvBolt(q+vec2(.5,0.),m)/sc;s=max(1.-smoothstep(-e,e,t),LB(t,.022,.034));if(top){if(Z<lvB.z-.02)s=0.;}else s*=sd;}
else if(k<8.5){float n=vn(pn*2.6)*.6+vn(pn*5.4)*.4,w=max(e*3.*sc,.006);s=smoothstep(.52-w,.52+w,n);diffuseColor.rgb*=mix(1.,.25,1.-smoothstep(.368-w,.368+w,n));}
else if(k<9.5)s=smoothstep(-.5,.5,(p.x/(lvB.x-lvB.y))*1.15);
else if(k<10.5)s=mix(lvAvg(k,p,u,e*sc),.62*u,smoothstep(.05,.12,e*sc));
else if(k<11.5){float w=max(e*6.*sc,.012),g=vn(pn*vec3(6.,6.,3.4))*.5+vn(pn*vec3(17.,17.,11.))*.5+.21*smoothstep(.25,1.,u);s=smoothstep(.62-w,.62+w,g);}
else if(k<12.5){float t=(Y-ym-lvP.z)/dh-.27;s=max(max(LB(ax,-1.,.030*W),LB(abs(ax-.066*W),-1.,.010*W)),LB(abs(ax-.098*W),-1.,.006*W));s=max(s,sd*max(LB(abs(t),-1.,.020*lvP.x),LB(abs(t-.060*lvP.x),-1.,.008)));}
else if(k<13.5){s=mix(lvAvg(k,p,u,e*sc),.45,smoothstep(.04,.1,e*sc));vec2 c=floor(p*13.);float n=vn(vec3(c*.21,3.))*.6+vn(vec3(c*.5,9.))*.4;diffuseColor.rgb*=mix(1.,.32,step(n,.35)*(1.-s));}
else if(k<14.5){float h=ax/lvC.z;s=smoothstep(.48,.56,nb_.y)*smoothstep(lvB.z-.06-e,lvB.z-.06+e,Z)*(1.-smoothstep(-e,e,Z-(lvB.x-.24-.30*h*h)))*(1.-smoothstep(.80*lvC.z-e,.80*lvC.z+e,ax));float y=mix(lvQ.z,lvQ.w,.58);s=max(s,smoothstep(y-e,y+e,Y)*step(Z,lvB.z-.02)*step(lvC.x-.42,Z));}
else{float a;if(top){a=atan((sm>.5?ax:vB.x),lvB.x+.9*lvP.x+lvP.y-Z)*9.;}else a=atan(Y-lvA.z+.12-lvP.z,lvA.x+.55*lvP.x+lvP.y-Z)*5.5;a+=lvP.w*2.+.25;float f=abs(fract(a)-.5)*2.,w=clamp(fwidth(a)*1.6,.004,.5);s=smoothstep(.5-w,.5+w,f);}
if(lvQ.y>.5&&k>4.5&&(k<8.5||k>9.5)&&(k<13.6||k>14.5)&&(k<11.6||k>12.6)){float d=9.;if(lvN.z>0.&&an.x>.5)d=lvBox(vec2(Z-lvN.x,Y-lvN.y),lvN.zw);if(lvT.z>0.&&nb_.y>.55)d=min(d,lvBox(vec2(vB.x-lvT.x,Z-lvT.y),lvT.zw));s*=smoothstep(-e,e,d);}
diffuseColor.rgb=mix(diffuseColor.rgb,lc,clamp(s,0.,1.));}}`;
