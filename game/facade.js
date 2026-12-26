// Стены домов: проёмы с глубиной, рамы, кладка, комнаты за стеклом и товар в витринах. Один материал на все дома города.
// Комнаты и шторы лежат в картинках rooms.webp и front.webp (tools/env/rooms.py): снимок сделан от середины проёма,
// поэтому луч взгляда идёт сквозь коробку комнаты и попадает в нужное место снимка. Получается глубина за одно чтение.
// У каждого дома: iA вид, зерно, доля горящих окон, комната лавки; iB ширина секции, высота этажа, стена, углубление; iC окно в секции: слева, снизу, справа, сверху;
// iD переплёт, арка, ставни и наличник, оттенок. У первого этажа: iB.x, iB.w, iD.w цвет самого дома для боковых стен, iC дверь, цоколь, верх стекла, товар
import * as T from 'three';
import { U, fx, LOW, RICH } from './gfx.js';
import { WALL, LW, wallU } from './tex.js';
import { SU } from './surf.js';
// виды стен: 0 штукатурка, 1 кирпич, 2 камень блоками, 3 бетонные плиты, 4 металлические кассеты, 5 плитка, 6 рейки, 7 профлист
// переплёты: 0 одно стекло, 1 две створки, 2 створки и фрамуга, 3 мелкая решётка, 4 три секции
export const RM = `
float h1(float p){return fract(sin(p*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float bd(float a,float b,float x,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
vec2 tl(float k,vec2 q){return (vec2(mod(k,4.),3.-floor(k*.25))+clamp(q,.004,.996))*.25;}
// мелкость картинки по шагу точки: дешевле, чем textureGrad с восемью чтениями вкось
float lodA(vec2 dx,vec2 dy){return max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))*4194304.)-.55);}
// q: точка проёма от 0 до 1, v: взгляд внутрь в долях комнаты, k: номер снимка, m: зеркально
vec3 rom(vec2 q,vec3 v,float k,float m,vec2 dx,vec2 dy){vec3 iv=1./(abs(v)+1e-4);vec2 t2=vec2(v.x>0.?1.-q.x:q.x,v.y>0.?1.-q.y:q.y)*iv.xy;float t=min(iv.z,min(t2.x,t2.y));vec3 h=vec3(q,0.)+v*t;float s=1.15/(1.15+h.z);vec2 w=(h.xy-.5)*s+.5;if(m>.5)w.x=1.-w.x;
 vec3 c=textureLod(tRm,tl(k,w),lodA(dx*s,dy*s)).rgb;return c*mix(1.,.80,step(t2.x,min(iv.z,t2.y)));}`;
// Настоящая кладка: цвет и наклон из слоя l (tex.js), краска дома поверх. То, что по цвету не похоже на саму стену (раствор, ржавчина, сколы), остаётся своим
export const CLADR = WALL + `vec2 wNm=vec2(0.);float lu(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 tint(int l,vec3 c,vec3 t,float k){vec3 m=1./WM[l],g=t*WM[l];float a=max(lu(t),1e-3),dv=distance(t/a,m*WI[l]);g=mix(vec3(lu(g)),g,k);return mix(c*g,t*WI[l]*lu(c),smoothstep(.22,.62,dv));}`;
const CLADF = `
     vec3 cladR(int l,int w,vec3 c,vec2 p,vec2 g0,float seed,float pm,vec2 dx,vec2 dy){vec2 o=p+floor(vec2(fract(seed*3.71),fract(seed*7.13))*16.)*vec2(1.,.5);vec4 t=waC(l,o,dx,dy);c=tint(l,c,t.rgb,.85);fR=t.a;if(pm<.09)wNm=waN(l,o,dx,dy)*(1.-smoothstep(.05,.09,pm));
      if(w==3){vec2 f=fract(vec2(g0.x,g0.y+.06));float lo=1.-smoothstep(.05,.25,pm),ln=bd(.010,.990,f.x,.005)*bd(.010,.990,f.y,.006);c*=mix(1.,mix(.42,.93+.14*h2(floor(vec2(g0.x,g0.y+.06))+seed),ln),lo);fH+=.02*ln*lo;}
      else if(w==4){vec2 b=vec2(g0.x*2.,g0.y*2.),f=fract(b);float lo=1.-smoothstep(.05,.25,pm),ln=bd(.012,.988,f.x,.006)*bd(.012,.988,f.y,.008);c*=mix(1.,mix(.36,.92+.16*h2(floor(b)+seed),ln),lo);fH+=.012*ln*lo;fR=.40;fM=.35;}
      else if(w==5)fR=min(fR,mix(.30,.6,fR));else if(w==7){fR=max(.34,fR*.85);fM=.25;}
      return c;}`;
// Лёгкий режим: те же дома, те же окна и цвета, но без просчёта комнат, штор и рельефа. За стеклом одна картинка без глубины, отражение неба одним чтением
const LOWF = `#include <color_fragment>
     {vec3 base=diffuseColor.rgb;float st=vA.x,seed=vA.y;vec3 n=vN0;
     if(abs(n.y)>.5){diffuseColor.rgb=mix(vec3(.12),vec3(.24,.235,.22),texture2D(tN,vWp.xz*.05).g);fR=.95;}
     else{bool X=abs(n.x)>.5;bool shop=st>4.5;float W=X?vSc.z:vSc.x,sg=X?-n.x:n.z,u=(X?vP.z:vP.x)*sg+W*.5,y=vP.y;vec3 e=normalize(vE);vec3 v=vec3((X?e.z:e.x)*sg,e.y,abs(X?e.x:e.z));
      float pm=max(max(abs(dFdx(u)),abs(dFdy(u))),max(abs(dFdx(y)),abs(dFdy(y))));vec3 nz=texture2D(tN,vec2(u,y)*.045+seed).rgb;vec3 wall=base*(.70+.42*nz.g),o=wall;float lit=0.;
      // отражение: над крышами напротив небо, ниже дома
      float ev=v.y+(y-14.)*.006,sm=smoothstep(.16,.24,ev+.10*h1(floor((atan(v.x,v.z)+u*.012)*5.5)+seed)),fr2=pow(1.-clamp(v.z,0.,1.),3.);
      if(shop&&!(n.z>.5)){wall=vec3(vB.x,vB.w,vD.w)*(.62+.42*nz.g);o=wall*mix(vec3(1.),vec3(.7),step(y,.7)*.6);}
      else if(shop){float gb=vC.y,gt=vC.z;bool dr=abs(u-vC.x*W)<.62;float b0=dr?.04:gb,in0=bd(.16,W-.16,u,pm)*bd(b0,gt,y,pm);o=wall*(1.-.35*exp(-y*3.));fR=.42;
       if(in0>.001){vec2 q=vec2((u+v.x*.8)/W,(y+v.y*.8)/3.55);q=clamp(q,.02,.98);vec3 c=textureLod(tRm,tl(vA.w,(q-.5)*.74+.5),max(0.,log2(pm*512./W))).rgb;
        if(vC.w>-.5&&!dr){float un=max(1.,floor(W/5.4+.5)),uu=u/W*un;vec4 f=textureLod(tFr,tl(vC.w,vec2(fract(uu),y/3.55)*.945+.027),max(0.,log2(pm*512./W*un)));c=mix(c,f.rgb,f.a);}
        float nb=floor(W/mix(1.9,2.7,vD.x)+.5),mx=abs(fract(u/W*nb)-.5)/nb*W;mx=abs(W/nb*.5-mx);float mul=1.-smoothstep(.03,.03+pm,mx);
        fE+=c*vec3(1.,.90,.74)*(1.-mul)*(uNight*1.45+.17)*in0;vec3 g=c*.52*(1.-.4*fr2);fE+=vec3(.55,.68,.85)*(1.-uNight*.92)*sm*(.05+.4*fr2)*(1.-mul)*in0;g=mix(g,vec3(.045),mul);
        // разбитая витрина: дыра с рваным краем и трещины лучами
        for(int i=0;i<uBc;i++){vec4 b=uBr[i];vec3 z=vWp-b.xyz;float L=length(z);if(L>b.w*1.7||uTm-uBt[i].x<L/34.)continue;float an=atan(z.y,length(z.xz)*sign(dot(z.xz,vec2(1.,.37))))*2.4+b.x,ho=step(L,b.w*(.42+.42*h1(floor(an))));g=mix(g,c*.35,ho);g=mix(g,vec3(.55,.64,.66),(1.-ho)*step(abs(fract(an*1.6)-.5)*L,.02+pm)*(1.-L/(b.w*1.7)));fE*=1.-.4*ho;}
        fR=mix(fR,mix(.10,.42,mul),in0);o=mix(o,g,in0);}}
      else{float nb=max(1.,floor(W/vB.x+.5)),bw=W/nb,fh=vB.y;vec2 sz=vec2(bw,fh),g0=vec2(u,y)/sz,c0=floor(g0);float px=pm/min(bw,fh),lod=smoothstep(.16,.60,px);bool glassT=st<.5;vec2 hs=(vC.zw-vC.xy)*.5*sz,mc=(vC.xy+vC.zw)*.5,m=(g0-c0-mc)*sz;
       float r=vD.y*min(hs.x,hs.y*.9),d=win(m,hs,r),aa=max(pm*.7,.012),open=1.-smoothstep(-aa,aa,d),id=h2(c0+seed);
       // кладка: только швы и пестрота, ближе двух десятков метров
       int w=int(vB.z+.5);float lo=1.-smoothstep(.02,.07,pm);if(lo>0.){vec2 b=w==1?vec2(4.2,13.):w==2?vec2(.95,1.92):w==5?vec2(3.3,10.):w==6?vec2(5.5,.01):vec2(0.);if(b.x>0.){vec2 q=vec2(u,y)*b;if(w<6)q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);wall*=mix(1.,(.80+.34*h2(floor(q)))*mix(.66,1.,step(.10,f.x)*(w==6?1.:step(.12,f.y))),lo);}}
       if(w==4||w==7){fR=.5;fM=.3;}wall*=1.-.22*exp(-(vSc.y-y)*1.2);if(!glassT){float tr=(1.-smoothstep(.13,.13+pm,d))*step(0.,d);if(vD.z>.5)wall=mix(wall,wall*1.25+.06,tr*(1.-lod));wall*=1.-.35*(1.-smoothstep(.0,.16,-(m.y+hs.y)))*step(m.y,-hs.y)*step(abs(m.x),hs.x+.12)*(1.-lod);}
       else{float sp=step(g0.y-c0.y,vC.y);wall=mix(vD.w>.5?vec3(.50,.51,.52):vec3(.09,.10,.11),base*.42,sp);fR=.3;fM=.45;}
       o=wall;float mul=0.;if(!glassT&&vD.x>.5){mul=1.-smoothstep(.03,.03+pm,abs(m.x));if(vD.x>1.5&&vD.x<2.5)mul=max(mul,1.-smoothstep(.03,.03+pm,abs(m.y-hs.y*.42)));if(vD.x>2.5&&vD.x<3.5)mul=max(mul,1.-smoothstep(.03,.03+pm,abs(abs(m.x)-hs.x*.5)));}mul*=1.-lod;
       float cu=step(h1(id*37.),.42);vec3 cc=mix(vec3(.62,.57,.48),vec3(.34,.38,.46),h1(id*5.3)),rm=mix(vec3(.075,.085,.10),cc*(.45+.3*smoothstep(-.2,.6,m.x/hs.x*sign(id-.5))),cu);if(glassT)rm=base*.40;
       vec3 g=rm*(1.-.5*fr2)*mix(1.,.55,smoothstep(hs.y-.45,hs.y,m.y));fE=vec3(.62,.78,1.)*(1.-uNight*.93)*sm*((glassT?.20:.085)+.42*fr2)*(1.-mul)*open*(1.-.5*cu)*(.8+.4*id);
       float on=step(h1(id*13.+seed),vA.z);fE+=mix(vec3(1.,.74,.44),vec3(.84,.92,1.),step(.72,h1(id*29.)))*on*(.10+.42*h1(id*41.))*uNight*(1.-mul)*open;
       vec3 fc=glassT?vec3(.05):vD.w>.5?vec3(.60,.59,.56):vec3(.07,.065,.06);g=mix(g,fc,max(mul,(1.-smoothstep(.06,.06+pm,-d))*(1.-lod)));
       fR=mix(fR,.16,open*(1.-mul));fM*=1.-open*(glassT?0.:1.);o=mix(o,g,open);
       vec2 cv=vC.zw-vC.xy;float ar=cv.x*cv.y;o=mix(o,mix(wall,glassT?base*.42:vec3(.075,.085,.10),ar),lod);fE=mix(fE,vec3(.9,.68,.42)*.42*ar*vA.z*uNight*step(.35,h2(floor(g0*.34)+seed))+vec3(.62,.78,1.)*(1.-uNight)*sm*ar*.09,lod);}
      float wm=uNight*exp(-max(y+(shop?0.:4.6),0.)/7.5)*.55;vec3 nn=neo(floor(seed*97.));float hb=h1(seed*13.7);fE+=o*vec3(1.,.70,.40)*wm*.55+o*nn*uNight*(hb>.45?1.:.16)*.9*exp(-max(y-4.,0.)/6.5);if(hb>.52&&vSc.y>9.)fE+=nn*uNight*2.4*(1.-smoothstep(.10,.10+pm,abs(vSc.y-y-.55)))*min(1.,.18/max(pm,.02));
      diffuseColor.rgb=o;}}`;
// Свет фонарей на стене (полный режим): vLs метры дороги у левого и правого края лица дома, расстояние лица от середины дороги со знаком, есть ли фонари.
// Лампа на высоте 9.4 м светит вниз: под каждой на стене пятно, над лампой темно. Номера сбитых в uDl, под ними темно
const LAMPW = `if(vLs.w>.5&&uNight>.05){float bk=vSc.z*.5-vP.z,rs=mix(vLs.x,vLs.y,vP.x/vSc.x+.5),rd=abs(vLs.z)+bk,du=sign(vLs.y-vLs.x),h=9.4-y-(shop?0.:4.6),k=floor(rs/40.+.5),s=0.;if(rd<48.&&h>-3.)for(int i=-1;i<=1;i++){float q=k+float(i),d0=1.;for(int j=0;j<6;j++)d0*=step(.5,abs(q-uDl[j]));
       vec2 L=vec2((q*40.-rs)*du,rd-((mod(q,2.)<.5)==(vLs.z>0.)?7.4:-7.4));float r2=L.x*L.x+L.y*L.y+h*h,ir=inversesqrt(r2),c=n.x*L.x+n.z*L.y+wNm.x*(n.z*L.x-n.x*L.y)+wNm.y*h;s+=d0*max(c*ir,0.)*smoothstep(-.04,.42,h*ir)/r2;}
       fE+=o*vec3(1.,.70,.40)*uNight*s*125.;wm*=.42;}`;
export function facadeMat(A, uDl) {
  return fx(new T.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }), {
    key: LOW ? 'cfacL' : RICH ? 'cfacR' : 'cfac7',
    u: { ...(RICH ? { ...wallU({}), uDl } : {}), tN: U.noiseT, tRm: { value: A.rooms }, tFr: { value: A.front }, uNight: U.night, uBr: SU.uBr, uBt: SU.uBt, uBc: SU.uBc, uTm: U.time },
    vp: 'attribute vec4 iA,iB,iC,iD;varying vec3 vP,vN0,vE,vWp;flat varying vec3 vSc,vTw;flat varying vec4 vA,vB,vC,vD;' + (RICH ? 'attribute vec4 iE;flat varying vec4 vLs;' : ''),
    v: [
      [
        '#include <begin_vertex>',
        `#include <begin_vertex>
     vSc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vP=position*vSc;vN0=normal;vA=iA;vB=iB;vC=iC;vD=iD;mat3 rm=mat3(instanceMatrix[0].xyz/vSc.x,instanceMatrix[1].xyz/vSc.y,instanceMatrix[2].xyz/vSc.z);vE=vP-transpose(rm)*(cameraPosition-instanceMatrix[3].xyz);vWp=(instanceMatrix*vec4(position,1.)).xyz;vTw=cross(vec3(0.,1.,0.),rm*normal);${RICH ? 'vLs=iE;' : ''}`,
      ],
    ],
    fp:
      `uniform vec4 uBr[${SU.uBr.value.length}],uBt[${SU.uBr.value.length}];uniform int uBc;uniform float uTm;` +
      'varying vec3 vP,vN0,vE,vWp;flat varying vec3 vSc,vTw;flat varying vec4 vA,vB,vC,vD;uniform sampler2D tN,tRm,tFr;uniform float uNight;float fR=.85,fM=0.,fH=0.,fB=0.,fS=1.;vec3 fE=vec3(0.);' +
      (RICH ? CLADR + 'uniform float uDl[6];flat varying vec4 vLs;' : '') +
      'vec3 neo(float k){float p=h1(k*3.71+1.3);return p<.34?vec3(.02,.56,.88):p<.60?vec3(1.,.40,.07):p<.82?vec3(1.,.07,.16):vec3(.16,.22,1.);}'.replace('vec3 neo', RM + '\nvec3 neo') +
      `
     // расстояние до края проёма в метрах, внутри меньше нуля; r: высота арки
     float win(vec2 m,vec2 hs,float r){float d=max(abs(m.x)-hs.x,abs(m.y)-hs.y);if(r>.01){float y=m.y-hs.y+r;if(y>0.)d=(length(vec2(m.x/hs.x,y/r))-1.)*min(hs.x,r);}return d;}
     // кладка: цвет и рельеф
     vec3 clad(int w,vec3 c,vec2 p,vec2 g0,vec2 sz,float seed,float pm){vec2 f,i;float ln,lo;
      if(w==1){vec2 b=p*vec2(4.2,13.);b.x+=.5*mod(floor(b.y),2.);f=fract(b);i=floor(b);lo=1.-smoothstep(.02,.05,pm);ln=smoothstep(.0,.10,f.x)*smoothstep(.0,.16,f.y);c*=mix(1.,mix(.62,.80+.42*h2(i),ln),lo);c=mix(c,c*mix(vec3(1.),vec3(.70,.78,.90),step(.88,h2(i+7.))),lo);fH+=.009*ln*lo;}
      else if(w==2){vec2 b=p/vec2(1.05,.52);b.x+=.5*mod(floor(b.y),2.);f=fract(b);i=floor(b);lo=1.-smoothstep(.04,.16,pm);ln=bd(.022,.978,f.x,.012)*bd(.045,.955,f.y,.02);c*=mix(1.,mix(.58,.93+.16*h2(i),ln),lo);fH+=.018*ln*lo;}
      else if(w==3){f=fract(vec2(g0.x,g0.y+.06));lo=1.-smoothstep(.05,.25,pm);ln=bd(.012,.988,f.x,.006)*bd(.012,.988,f.y,.008);c*=mix(1.,mix(.50,.95+.10*h2(floor(vec2(g0.x,g0.y+.06))+seed),ln),lo);fH+=.02*ln*lo;}
      else if(w==4){vec2 b=vec2(g0.x*2.,g0.y*2.);f=fract(b);i=floor(b);lo=1.-smoothstep(.05,.25,pm);ln=bd(.012,.988,f.x,.006)*bd(.012,.988,f.y,.008);c*=mix(1.,mix(.40,.92+.16*h2(i+seed),ln),lo);fH+=.012*ln*lo;fR=.44;fM=.35;}
      else if(w==5){vec2 b=p/vec2(.30,.10);b.x+=.5*mod(floor(b.y),2.);f=fract(b);i=floor(b);lo=1.-smoothstep(.02,.07,pm);ln=bd(.03,.97,f.x,.02)*bd(.07,.93,f.y,.04);c*=mix(1.,mix(.66,.88+.24*h2(i),ln),lo);fH+=.004*ln*lo;fR=mix(.6,.34,ln);}
      else if(w==6){float x=p.x*5.5;f=vec2(fract(x));lo=1.-smoothstep(.03,.11,pm);ln=bd(.10,.90,f.x,.06);c*=mix(.80,mix(.30,.88+.24*h1(floor(x)+seed),ln),lo);fH+=.03*ln*lo;}
      else if(w==7){float x=abs(fract(p.x*3.2)-.5)*2.;lo=1.-smoothstep(.04,.14,pm);ln=smoothstep(.15,.6,x);c*=mix(.92,.76+.28*ln,lo);fH+=.03*ln*lo;fR=.5;fM=.25;}
      return c;}` + (RICH ? CLADF : ''),
    f: LOW
      ? [
          ['#include <color_fragment>', LOWF],
          ['#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(fR,.05,1.);'],
          ['#include <metalnessmap_fragment>', 'float metalnessFactor=fM;'],
          ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fE;'],
        ]
      : [
      [
        '#include <color_fragment>',
        `#include <color_fragment>
     {vec3 base=diffuseColor.rgb;float st=vA.x,seed=vA.y;vec3 n=vN0;
     if(abs(n.y)>.5){vec3 q=texture2D(tN,vWp.xz*.05).rgb;diffuseColor.rgb=mix(vec3(.12,.12,.12),vec3(.24,.235,.22),q.g)*(.7+.5*q.b);fR=.95;}
     else{bool X=abs(n.x)>.5;bool shop=st>4.5;float W=X?vSc.z:vSc.x;float sg=X?-n.x:n.z;float u=(X?vP.z:vP.x)*sg+W*.5,y=vP.y;vec3 e=normalize(vE);vec3 v=vec3((X?e.z:e.x)*sg,e.y,abs(X?e.x:e.z));
      vec3 sL=vec3(dot(uSun,vTw),uSun.y,dot(uSun,cross(vTw,vec3(0.,1.,0.))));// солнце относительно стены
      vec2 dU=vec2(dFdx(u),dFdy(u)),dY=vec2(dFdx(y),dFdy(y));float pm=max(length(dU),length(dY));int wt=int(vB.z+.5);${RICH ? 'vec2 gx=vec2(dU.x,dY.x),gy=vec2(dU.y,dY.y);' : ''}
      vec3 nz=texture2D(tN,vec2(u,y)*.021+seed).rgb,n3=vec3(.5),n4=vec3(.5);bool far_=!shop&&pm>vB.x*.5;if(!far_){if(pm<.09)n3=texture2D(tN,vec2(u,y)*.13+seed*.7).rgb;if(!shop&&pm<.35)n4=texture2D(tN,vec2(u*.31+seed*3.,y*.035)).rgb;}
      vec3 wall=base;float tp=vSc.y-y,lodW=1.-smoothstep(.02,.12,pm);vec3 o;
      if(shop&&!(n.z>.5)){// бок первого этажа: глухая стена с цоколем
       base=vec3(vB.x,vB.w,vD.w);${RICH ? 'wall=cladR(int(vD.x+.01),wt,base,vec2(u,y),vec2(u,y)/3.,seed,pm,gx,gy);' : 'wall=clad(wt,base,vec2(u,y),vec2(u,y)/vec2(3.,3.),vec2(3.),seed,pm);'}wall*=.62+.36*nz.g+.18*n3.r;wall=mix(wall,wall*vec3(.55,.53,.5),step(y,.7)*.6);o=wall;fB=lodW;}
      else if(shop){// витрина: рама, дверь, цоколь, фриз; за стеклом лавка и товар
       float gb=vC.y,gt=vC.z,rec=.20,un=max(1.,floor(W/5.4+.5)),fw=.11;vec2 p=vec2(u,y)+v.xy/max(v.z,.06)*rec;float dx_=abs(u-vC.x*W);bool dr=dx_<.62;float b0=dr?.04:gb;
       float in0=bd(.16,W-.16,u,pm)*bd(b0,gt,y,pm);wall=base*(.80+.30*n3.r);${RICH ? `{vec4 t=waC(${LW.rust},vec2(u,y)+seed,gx,gy);wall*=mix(1.,clamp(lu(t.rgb)*WI[${LW.rust}],.3,1.7),.55);if(pm<.05)wNm=waN(${LW.rust},vec2(u,y)+seed,gx,gy)*.7;}` : ''}float mold=bd(.05,.10,abs(fract((y-gt)/.55)-.5),.02);fH+=.008*mold;wall*=.80+.25*mold;if(y<gb)wall*=.72+.40*bd(.06,.94,fract(u/1.1),.02);wall*=1.-.35*exp(-y*3.);o=wall;fR=.42;
       // рама: стойки через секцию, над дверью и окнами фрамуга
       float nb=floor(W/mix(1.9,2.7,vD.x)+.5),mx=abs(fract(p.x/W*nb)-.5)/nb*W;mx=abs(W/nb*.5-mx);float mul=1.-smoothstep(.028,.028+pm,mx);if(abs(p.x-vC.x*W)<.72)mul=1.-smoothstep(.035,.035+pm,min(abs(abs(p.x-vC.x*W)-.60),abs(p.x-vC.x*W)+(vD.y>.5?0.:9.)));
       float fr=gt-mix(.62,.0,step(vD.y,.5));mul=max(mul,1.-smoothstep(.025,.025+pm,abs(p.y-min(fr,2.55+.0*fr)))*step(.0,.5));vec2 ed=vec2(min(p.x-.16,W-.16-p.x),min(p.y-b0,gt-p.y));mul=max(mul,1.-smoothstep(.05,.05+pm,min(ed.x,ed.y)));
       float ins_=step(.16,p.x)*step(p.x,W-.16)*step(b0,p.y)*step(p.y,gt);
       if(in0>.001){if(ins_<.5){o=wall*.42;}else{
         vec2 q=vec2(p.x/W,p.y/3.55);vec2 g1=vec2(1./W,1./3.55)*.25;vec2 dx=vec2(dU.x,dY.x)*g1,dy=vec2(dU.y,dY.y)*g1;vec3 vr=vec3(v.x/W,v.y/3.55,v.z/6.);
         vec3 c=rom(q,vr,vA.w,step(.5,h1(seed*3.1)),dx,dy);
         if(vC.w>-.5){float zf=.42;vec2 pf=p+v.xy/max(v.z,.06)*zf;float uu=pf.x/W*un,id=floor(uu);vec2 w=vec2(fract(uu),pf.y/3.55);if(mod(id+floor(seed),2.)>.5)w.x=1.-w.x;w=(w-.5)*.945+.5;vec4 f=textureLod(tFr,tl(vC.w,w),lodA(dx*un,dy*un));float ok=step(.16,pf.x)*step(pf.x,W-.16)*step(.0,pf.y)*step(pf.y,3.5)*(1.-step(abs(pf.x-vC.x*W),.75));c=mix(c,f.rgb,f.a*ok);}
         c*=1.35;vec3 gc=c*.42;fE+=c*vec3(1.,.90,.74)*(1.-mul)*(uNight*1.25+.13);fS=.35;
         {float fr2=pow(1.-clamp(v.z,0.,1.),3.);float az=atan(v.x,v.z)+u*.012+seed,ev=v.y+(y-14.)*.006;vec3 nW=inverseTransformDirection(normalize(vNormal),viewMatrix),rW=reflect(normalize(vWp-cameraPosition),nW);
          float k0=floor(az*5.5),s1=.10+.30*h1(k0+seed),aa=max(fwidth(ev),.004),sm=smoothstep(s1-aa,s1+aa,ev);vec2 wq=fract(vec2(az*62.,ev*46.));float ww=step(.25,wq.x)*step(wq.x,.75)*step(.3,wq.y)*step(wq.y,.8)*(1.-smoothstep(.15,.5,aa*46.));vec3 bl=mix(vec3(.20,.17,.14),vec3(.13,.16,.20),h1(k0*3.1+seed));bl=mix(bl,bl*.45,ww);
          vec3 sk=skyLin(textureLod(fogMap,eq(normalize(vec3(rW.x,max(rW.y,.03),rW.z))),0.).rgb);vec3 rf=mix(bl*(1.-uNight*.92)*.5,min(sk,vec3(1.6)),sm);fE+=rf*(.06+.62*fr2)*(1.-mul);gc*=1.-.5*fr2;}
         vec3 mc=mix(vec3(.045,.047,.05),base*.8,step(.5,vD.z));gc=mix(gc,mc,mul);fR=mix(.06,.42,mul);
         for(int i=0;i<uBc;i++){vec4 b=uBr[i];vec3 q3=vWp-b.xyz;float L=length(q3),tb=uTm-uBt[i].x;/* сначала за сотую долю секунды разбегаются трещины, потом середина осыпается и дыра растёт */if(L>b.w*1.9||L>tb*34.)continue;float op=smoothstep(.10,.34,tb-.05*L);float hx=length(q3.xz)*sign(dot(q3.xz,vec2(1.,.37))),an=atan(q3.y,hx),se=fract(b.x*.37+b.z*.21)*40.,t=an*2.4+se,k=floor(t),f=t-k;float R=b.w*(.60+.40*mix(h1(k+se),h1(k+1.+se),f))-b.w*.22*(1.-abs(f*2.-1.))*h1(k*3.+se);R*=op;float pw=max(pm*.62,.004),ho=1.-smoothstep(R-pw,R+pw,L);
          float ra=an*3.3+se*2.,k2=floor(ra),fz=smoothstep(b.w*1.9,b.w*.8,L)*(1.-ho);float cr=1.-smoothstep(pw*.4,pw*1.3+.004,abs(ra-k2-.5+.05*sin(L*7.+k2*3.))*L*.303);cr=max(cr,1.-smoothstep(pw*.4,pw+.004,abs(L-R*(1.16+.16*h1(k2+se)+.05*abs(ra-k2-.5)))));cr=max(cr,.8*(1.-smoothstep(pw*.4,pw+.004,abs(L-R*(1.42+.22*h1(k2*1.7+se))))));cr*=fz;{/* куски стекла стоят чуть вразнобой: каждый отражает своё */float fa=h1(k2*3.1+floor(L/b.w*4.6)*7.+se);gc*=mix(1.,.55+.95*fa,fz);gc+=vec3(.10,.13,.14)*step(.80,fa)*fz*(uNight*.5+.6);}
          gc=mix(gc,vec3(.36,.45,.48),fz*.30);gc=mix(gc,c*.42*(1.-mul)+vec3(.05)*mul,ho);gc=mix(gc,vec3(.62,.72,.74),cr*.75);if(op>.01){float rim=1.-smoothstep(pw*.5,pw+.012,abs(L-R));gc+=vec3(.50,.62,.64)*rim*(1.-mul);fE+=fE*rim*.8;}fR=mix(fR,.85,ho);fE*=1.-.45*ho;}
         o=gc;}
        float ao=(1.-.5*exp(-max(gt-y,0.)*5.));o=mix(wall,o*ao,in0);}
       else fB=lodW;
       fE*=in0;}
      else if(far_){// совсем далеко окна меньше точки: ровный тон и редкие огни
       vec2 cv=vC.zw-vC.xy;float ar=cv.x*cv.y;${RICH ? 'if(st>.5&&W<vB.x*.62)ar=0.;' : ''}wall=base*(.74+.34*nz.g);o=mix(wall,st<.5?base*.42:vec3(.075,.085,.10),ar);fR=.45;fM=st<.5?.45:0.;fE=vec3(.9,.68,.42)*.42*ar*vA.z*uNight*step(.35,h2(floor(vec2(u/vB.x,y/vB.y)*.34)+seed));}
      else{// этажи с окнами
       float nb=max(1.,floor(W/vB.x+.5)),bw=W/nb,fh=vB.y,rec=vB.w;vec2 sz=vec2(bw,fh);vec2 g0=vec2(u,y)/sz,c0=floor(g0);float px=max(fwidth(g0.x),fwidth(g0.y)),lod=smoothstep(.12,.55,px),fs=X?(n.x>0.?1.:2.):(n.z>0.?3.:4.);vec4 wr=vC;
       vec2 hs=(wr.zw-wr.xy)*.5*sz,mc=(wr.xy+wr.zw)*.5,m=(g0-c0-mc)*sz;float r=vD.y*min(hs.x,hs.y*.9),id=h2(c0+seed+fs*17.),kind=h1(id*91.+seed);${RICH ? 'bool te=st<.5&&nb>5.&&mod(c0.y+floor(seed*7.),13.)<1.&&c0.y>3.,no=te||st>.5&&W<vB.x*.62;if(no){hs=vec2(-1.);r=0.;}' : ''}float d=win(m,hs,r);
       float open=1.-smoothstep(-pm*.6,pm*.6,d);vec2 mp=m+v.xy/max(v.z,.05)*rec;float dp=win(mp,hs,r);
       bool glassT=st<.5;
       // стена
       ${RICH ? 'int wl=int(vA.w+.004);float wo=fract(vA.w+.004);wall=cladR(wl,wt,base,vec2(u,y),g0,seed,pm,gx,gy);' : 'wall=clad(wt,base,vec2(u,y),g0,sz,seed,pm);'}
       if(st>1.5&&st<2.5&&vD.w>.5){float pn=step(.70,h1(floor(u/(bw*2.))+seed*3.));wall=mix(wall,wall*mix(vec3(.50,.26,.16),vec3(.22,.42,.52),step(.5,h1(seed*5.))),pn*.75);}
       wall*=.66+.34*nz.g+.16*n3.r;${RICH ? '' : 'fH+=(n3.g*.004)*(1.-lod);'}
       // выцветшая штукатурка, потёки под карнизом и подоконниками, грязь у земли
       {float pt=smoothstep(.62,.72,nz.r*.62+n3.g*.42);if(wt<3)wall=mix(wall,mix(wall*1.16,vec3(dot(wall,vec3(.33)))*vec3(1.02,.98,.92),.5),pt*.4);wall*=1.-.26*smoothstep(.45,.75,n4.r)*exp(-tp*.35);wall*=1.-.22*exp(-tp*2.4);wall=mix(wall,wall*vec3(.66,.63,.58),smoothstep(.35,.75,n4.g)*exp(-y*.30)*.7);}
       ${RICH ? `if(wo>.02&&pm<.2){float cd=min(u,W-u),pk=nz.r*.55+n3.g*.30+n3.b*.22+.30*exp(-y*.55)+.16*exp(-tp*.9)+.20*(1.-smoothstep(.05,.5,cd)),th=mix(1.06,.70,wo),pl=smoothstep(th,th+.018+pm*.4,pk);if(pk>th-.05){float rim=smoothstep(th-.035,th,pk)*(1.-pl);vec2 o=vec2(u,y)+seed;vec4 t=waC(${LW.brko},o,gx,gy);vec3 bk=t.rgb*(.72+.5*nz.g);vec4 q=waC(${LW.peel},o*.7,gx*.7,gy*.7);bk=mix(bk,q.rgb*1.25,smoothstep(.55,.42,n3.r+.25*(pk-th)*6.));wall=mix(wall*mix(1.,1.18,rim),bk,pl);wall*=1.-.45*pl*(1.-smoothstep(th+.018,th+.05,pk));wNm=mix(wNm,waN(${LW.brko},o,gx,gy),pl);fR=mix(fR,.92,pl);fH-=.018*pl;}}` : ''}
       ${RICH ? `if(fract(vB.z)>.2&&pm<.4){float cd=min(u,W-u),ro=floor(y/.46),ql=mix(.38,.70,mod(ro+(X?1.:0.),2.)),qn=1.-smoothstep(ql,ql+pm+.008,cd),f=fract(y/.46),li=1.-smoothstep(.06,.2,pm),ln=mix(1.,bd(.035,.965,f,.02+pm)*(1.-bd(ql-.02,ql+.02,cd,.008+pm)),li);vec3 qs=mix(vec3(.60,.56,.48),wall,.25)*(.84+.26*h2(vec2(ro,seed)))*(.72+.3*nz.g+.2*n3.r);wall=mix(wall,qs*mix(.5,1.,ln),qn);fH+=.03*qn*ln;wNm*=1.-.6*qn;}` : ''}
       if(!glassT){float tr=(1.-smoothstep(.13,.13+pm,d))*step(0.,d);float un_=step(abs(m.x),hs.x+.05)*step(m.y,-hs.y);// наличник, подоконник, потёк под ним
        if(vD.z>.5){wall=mix(wall,mix(vec3(.62,.59,.53),wall*1.3,.35),tr*(1.-lod)*.9);fH+=.022*tr*(1.-lod);}
        float sy=m.y+hs.y,sill=bd(-.15,-.01,sy,pm)*step(abs(m.x),hs.x+.15);wall=mix(wall,vec3(.56,.54,.50),sill*(1.-lod)*.9);wall*=1.-.22*un_*exp((sy+.15)*1.7)*step(sy,-.15)*(1.-lod)*smoothstep(.3,.7,n4.b);
        // тень подоконника от солнца
        if(sL.z>.03){float L=.13*sL.y/sL.z,ox=-.13*sL.x/sL.z*clamp((-.15-sy)/max(L,.01),0.,1.);fS=1.-(1.-lod)*.9*bd(-.15-min(L,1.2),-.15,sy,.02+pm)*step(abs(m.x+ox),hs.x+.15);}
        // ставни по бокам
        if(vD.z>1.5){float sx=abs(m.x)-hs.x-.04,sw=hs.x*.92,sh=bd(0.,sw,sx,pm)*step(abs(m.y),hs.y);vec3 sc=mix(vec3(.10,.22,.20),vec3(.22,.10,.07),step(.5,h1(seed*7.7)));sc=mix(sc,vec3(.16,.22,.30),step(.7,h1(seed*3.3)));sc*=.55+.6*step(.35,fract(m.y*11.))*(1.-smoothstep(.02,.06,pm))+.35*smoothstep(.02,.06,pm);sc*=1.-.5*(1.-bd(.05,sw-.05,sx,.02));wall=mix(wall,sc,sh*(1.-lod));fH+=.02*sh*(1.-lod);${RICH ? 'wNm*=1.-sh;' : ''}}}
       o=wall;
       if(glassT){float sp=step(g0.y-c0.y,wr.y);vec3 sc=vD.z>.5?mix(vec3(.62,.62,.60),base,.4)*(.8+.3*n3.r):base*.40;o=mix(vD.w>.5?vec3(.50,.51,.52):vec3(.09,.10,.11),sc,sp);fR=mix(.40,.20,sp);fM=mix(.6,.40,sp);${RICH ? 'if(te){float s_=fract(y*4.5),li=1.-smoothstep(.06,.2,pm);wall=o=vec3(.085,.09,.095)*mix(1.,.45+1.1*s_,li)*(.8+.4*step(.03,fract(g0.x*.5)));fR=.55;fM=.3;fH+=.02*s_*li;}' : ''}}
       if(open>.001){vec3 gc;
        if(dp<0.){
         // переплёт
         vec2 a=abs(mp);float mul=1.-smoothstep(.05,.05+pm,-dp),mt=vD.x;
         if(!glassT){if(mt>.5&&mt<2.5)mul=max(mul,1.-smoothstep(.03,.03+pm,a.x));if(mt>1.5&&mt<2.5)mul=max(mul,1.-smoothstep(.03,.03+pm,abs(mp.y-hs.y*.42)));if(mt>2.5&&mt<3.5){vec2 q=abs(fract(vec2(mp.x/hs.x*2.5,mp.y/hs.y*2.))-.5)*vec2(hs.x/2.5,hs.y/2.);mul=max(mul,smoothstep(.022+pm,.022,.5*min(hs.x/2.5,hs.y/2.)-max(q.x-.5*(hs.x/2.5)+.5*min(hs.x/2.5,hs.y/2.),q.y-.5*(hs.y/2.)+.5*min(hs.x/2.5,hs.y/2.))));}if(mt>3.5)mul=max(mul,1.-smoothstep(.035,.035+pm,abs(a.x-hs.x*.36)));}
         mul*=1.-lod;
         // комната: жилой дом или контора, у части окон шторы
         float of_=glassT||st>2.5&&st<3.5?1.:0.,k=of_>.5?12.+floor(h1(id*17.)*3.):8.+floor(h1(id*17.)*4.);if(id>.94)k=15.;
         vec2 q=clamp((mp+mc*sz)/sz,.0,1.),g1=vec2(.25)/sz;vec2 dx=vec2(dU.x,dY.x)*g1,dy=vec2(dU.y,dY.y)*g1;vec3 c=rom(q,vec3(v.xy/sz,v.z/4.4),k,step(.5,kind),dx,dy)*1.25;
         float cu=0.;{float w=h1(id*37.+seed),kf=of_>.5?(w<.30?11.:w<.42?15.:w<.55?12.:-1.):(w<.17?8.:w<.29?9.:w<.42?10.:w<.50?11.:w<.58?12.:w<.68?13.:w<.72?14.:-1.);if(kf>0.){vec2 wq=(mp+v.xy/max(v.z,.05)*.10+hs)/(hs*2.);if(kind>.5)wq.x=1.-wq.x;vec4 f=textureLod(tFr,tl(kf,wq),lodA(dx*sz/(hs*2.),dy*sz/(hs*2.)));cu=f.a*step(0.,wq.x)*step(wq.x,1.)*step(0.,wq.y)*step(wq.y,1.);if(cu>.0)c=mix(c,f.rgb*mix(vec3(1.),.6+.5*cos(6.28*(h1(id*5.3+seed)+vec3(0.,.2,.45))),kf<9.5?.45:.0),cu);}}
         float on=step(h1(id*13.+seed),vA.z);vec3 lc=mix(vec3(1.,.74,.44),vec3(.84,.92,1.),step(.72,h1(id*29.)));gc=c*mix(.30,.62,cu);
         fE+=c*lc*on*(1.-mul)*(.45+.95*h1(id*41.+seed))*uNight*.92*mix(1.,.62,cu)+c*(1.-mul)*(1.-uNight)*.045;
         // отражение: улица напротив, над крышами небо; каждое стекло чуть повёрнуто по-своему
         {float fr2=pow(1.-clamp(v.z,0.,1.),3.);vec2 ti=(vec2(h2(c0+seed*1.7),h2(c0+seed*2.9))-.5)*(glassT?.05:.03);float az=atan(v.x,v.z)+u*.012+fs*1.7+ti.x,ev=v.y+(y-14.)*.006+ti.y,k0=floor(az*5.5),k1=floor(az*13.+3.),s1=.10+.30*h1(k0+seed),aa=max(fwidth(ev),.004);if(aa>.02)aa=.02;vec2 wq=fract(vec2(az*62.,ev*46.));float ww=step(.25,wq.x)*step(wq.x,.75)*step(.3,wq.y)*step(wq.y,.8)*(1.-smoothstep(.15,.5,aa*46.));vec3 bl=mix(vec3(.20,.17,.14),vec3(.13,.16,.20),h1(k0*3.1+seed))*(.8+.5*h1(k0*7.));bl=mix(bl,bl*.45,ww);float tr=.02+.07*h1(k1*1.7+seed),sm=smoothstep(s1-aa,s1+aa,ev);
          vec3 sk=mix(bl,vec3(.10,.13,.17),sm);sk=mix(sk,vec3(.07,.09,.045),1.-smoothstep(tr-aa*2.,tr+aa*2.,ev));sk=mix(sk,vec3(.10,.10,.105),1.-smoothstep(-.05,-.02,ev));sk*=1.-uNight*.92;gc=mix(gc,sk,clamp(.26+.65*fr2,0.,.85)*(1.-.45*cu));
          vec3 nW=inverseTransformDirection(normalize(vNormal),viewMatrix),rW=reflect(normalize(vWp-cameraPosition),nW);rW+=vTw*ti.x+vec3(0.,ti.y,0.);nW=skyLin(textureLod(fogMap,eq(normalize(vec3(rW.x,max(rW.y,.03),rW.z))),0.).rgb);fE+=min(nW,vec3(2.2))*sm*(.86+.28*h2(c0+seed*3.))*(1.-mul)*(1.-cu*.5)*((glassT?.30:.15)+.55*fr2);}
         vec3 fc=glassT?vec3(.05,.052,.055):vD.w>.5?vec3(.62,.61,.58):mix(vec3(.055,.056,.06),vec3(.20,.11,.06),step(.6,h1(seed*9.1)));gc=mix(gc,fc,mul);fR=mix(glassT?.08:.06,.5,mul);fM=glassT?.60*(1.-mul):0.;if(glassT)gc=mix(base*.55,gc,.45)*(1.-mul)+vec3(.05)*mul;
         // тень откоса на стекле
         if(sL.z>.03&&rec>.12){float so=win(mp+sL.xy/sL.z*rec,hs,r);fS=mix(1.,1.-smoothstep(-.03,.03,so),1.-lod);}else fS=1.;fS*=mix(.55,1.,mul);
        }else{float up=step(hs.y-r-.02,abs(mp.y)+0.)*step(0.,mp.y);gc=wall*mix(.62,.34,up);fR=.9;if(sL.z>.03)fS=mix(1.,.25,1.-lod);}
        float ao=(1.-.45*exp(-max(hs.y-m.y,0.)*6.)*(1.-lod))*(1.-.22*exp(-max(hs.x-abs(m.x),0.)*8.)*(1.-lod));o=mix(o,gc*ao,open);}
       // вдали окна сливаются в ровный тон, иначе рябит
       {vec2 cv=wr.zw-wr.xy;float ar=cv.x*cv.y;${RICH ? 'if(no)ar=0.;' : ''}vec3 av=mix(wall,glassT?base*.42:vec3(.075,.085,.10),ar);o=mix(o,av,lod);fR=mix(fR,.45,lod);fM=mix(fM,glassT?.45:0.,lod);fE=mix(fE,vec3(.9,.68,.42)*.42*ar*vA.z*uNight*step(.35,h2(floor(g0*.34)+seed)),lod);}
       fB=(1.-smoothstep(.02,.16,px))*(1.-step(.001,open));${RICH ? 'wNm*=glassT?0.:1.-open;' : ''}}
      // ночью низ стены освещён фонарями и вывесками, у части домов светится кромка крыши
      float wm=uNight*exp(-max(y+(shop?0.:4.6),0.)/7.5)*.55;${RICH ? LAMPW : ''}vec3 nn=neo(floor(seed*97.));float hb=h1(seed*13.7);${RICH ? 'vec3 nw=mix(nn,vec3(dot(nn,vec3(.33))+.10),.22)*.74*uNight;' : '\n#define nw nn\n'}fE+=o*vec3(1.,.70,.40)*wm*.55+o*nw*uNight*(hb>.45?1.:.16)*(.30+1.5*pow(abs(cos(u/6.*3.1416)),6.))*exp(-max(y-4.,0.)/6.5)*1.15;float aw=max(fwidth(y),.02);if(hb>.52&&vSc.y>9.)fE+=nn*uNight*2.6*(1.-smoothstep(.09,.09+aw,abs(tp-.55)))*min(1.,.18/aw);
      diffuseColor.rgb=o;}}`,
      ],
      [
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
     {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(clamp(dFdx(fH),-.02,.02)*r1+clamp(dFdy(fH),-.02,.02)*r2);if(fB>.01)normal=normalize(abs(dt)*normal-gr*fB);${RICH ? 'if(dot(wNm,wNm)>1e-6)normal=normalize(normal+(viewMatrix*vec4(vTw,0.)).xyz*wNm.x+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*wNm.y);' : ''}}`,
      ],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(fR,.05,1.);'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor=fM;'],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fE;'],
      [
        '#include <lights_fragment_begin>',
        T.ShaderChunk.lights_fragment_begin.replace('RE_Direct(directLight,geometryPosition', 'directLight.color*=fS;RE_Direct(directLight,geometryPosition'),
      ],
    ],
  });
}
