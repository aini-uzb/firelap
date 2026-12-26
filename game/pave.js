// Дорога, бордюр, тротуар и земля города из настоящих поверхностей (tex.js). Это куски шейдера: материалы собирает city.js, а лужи, фонари и следы у них общие с прежними.
// Чтобы узор не повторялся на глазах: куски по три-четыре метра без заметных пятен, сверху тот же слой в другую крупность и под другим углом, и крупные пятна из общего шума
import { GROUND, LG } from './tex.js';
import { QUARF } from './quarter.js';
const { asph, asp2, slab, gran, pave, cobl, lawn, soil, conc } = LG;
// оси картинки в мире: где на дороге растёт первая и вторая координата. Нужны, чтобы наклон камня смотрел в верную сторону
export const AXES = `vec3 pT=vec3(1.,0.,0.),pB=vec3(0.,0.,1.);vec2 pN=vec2(0.);
void axes(vec3 a,vec3 b,vec2 x,vec2 y){float d=x.x*y.y-x.y*y.x;if(abs(d)>1e-12){pT=normalize((a*y.y-b*x.y)*sign(d)+1e-6);pB=normalize((b*x.x-a*y.x)*sign(d)+1e-6);}}
float lu(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float lq(float x,float c,float w,float p){return 1.-smoothstep(w,w+max(p*1.1,.012),abs(x-c));}
const mat2 R37=mat2(.7986,.6018,-.6018,.7986);
`;
export const PAVEG = GROUND + AXES;
// асфальт: крошка из картинки, колея, резина, заплатки другой смесью, трещины и битум. Возвращает цвет, пишет высоту aH, шероховатость aRg, наклон pN
export const ASPHR = `uniform sampler2D tR;float aH=0.,aK_=0.,aRg=.9,aTr=0.,aHt=.5;vec3 aA=vec3(.0685);float hs1(float p){return fract(sin(p*127.1)*43758.5453);}
vec3 asphalt(int L,vec2 P,vec2 Px,vec2 Py,vec2 Dx,vec2 Dy,float px,float s,float d,vec3 n1,vec3 n2,vec3 n3,vec2 ln_,float lw,float lo,float ds){
 vec4 a=grC(L,P,Px,Py),b=grC(L,R37*P*.217+3.7,R37*Px*.217,R37*Py*.217);aK_=1.-smoothstep(.006,.05,px);
 aA=a.rgb*GM[L]*.0685;aHt=a.a;float st=lu(a.rgb)*GI[L],sb=lu(b.rgb)*GI[L];vec3 c=vec3(.0655,.0665,.0685)*mix(1.,st,1.05)*(.62+.38*sb);if(ds<70.)pN=grN(L,P,Px,Py)*(L==${asph}?1.5:1.1);
 c*=.74+.40*n1.g+.24*n2.b;c*=mix(vec3(1.05,1.,.94),vec3(.95,1.,1.05),n1.r);
 // колея: камни отшлифованы, светлее и глаже; между колёсами тёмная полоса от масла
 float ld=(fract((d-lo)/lw)-.5)*lw,tr=exp(-pow((abs(ld)-.86)/.36,2.)),oil=exp(-ld*ld*3.);aTr=tr;float tk=tr*(.55+.75*n3.r);c*=1.+.26*tk;c*=1.-.24*oil*(.4+.9*n3.g);aRg=.95-.09*tk-.10*(a.a-.5)*aK_;pN*=1.-.35*tk;
 // резина по траектории: на торможении и в поворотах гуще, ложится на верхушки камней
 float L_=d-ln_.x,r1=exp(-pow((abs(L_)-.8)/.30,2.)),rb=r1*(.10+1.25*ln_.y)*(.35+1.1*n3.b)+exp(-L_*L_/6.)*ln_.y*.42;float fine=.62+.38*sin(L_*71.+n3.r*9.);rb*=mix(1.,fine*(.55+.9*a.a),aK_*.8);rb=clamp(rb,0.,.80);c=mix(c,c*vec3(.30,.30,.315),rb);aRg=mix(aRg,.80,rb*.8);
 // заплатки: другая смесь, края залиты битумом
 {vec2 q=vec2(s/19.,(d+12.)/6.),id=floor(q);float h=hs1(id.x*1.7+id.y*31.3),h2_=hs1(h*57.+3.);if(h>.78){vec2 e=(fract(q)-.5)*vec2(19.,6.),hf=vec2(1.1+4.2*h2_,.55+1.7*hs1(h*91.));e-=vec2((hs1(h*13.)-.5)*8.,(hs1(h*29.)-.5)*1.6);
  float bx=max(abs(e.x)-hf.x,abs(e.y)-hf.y)+(n2.g-.5)*.05;if(bx<.12){float aa=max(px*1.2,.006),in_=1.-smoothstep(-aa,aa,bx),ed=(1.-smoothstep(.016,.016+aa,abs(bx)))*min(1.,.03/aa);int L2=L==${asph}?${asp2}:${asph};vec4 p2=grC(L2,P*1.3+h*9.,Px*1.3,Py*1.3);vec3 pc=vec3(.052,.0535,.056)*lu(p2.rgb)*GI[L2]*(.72+.55*h2_)*(.8+.4*n2.b);c=mix(c,pc,in_*.84);c=mix(c,vec3(.020),ed*.66);aRg=mix(mix(aRg,.90,in_),.84,ed);aHt=mix(aHt,p2.a,in_);aH-=.008*in_-.010*ed;}}}
 // трещины, заливка и капли масла из картинки 24 на 24 м; на стыке кусков гаснут, чтобы рисунок не повторялся подряд
 {float k=floor(s/24.),f=s/24.-k,am=smoothstep(0.,.035,f)*smoothstep(1.,.965,f)*(.25+.95*smoothstep(.40,.60,n1.b));vec2 uv=vec2((hs1(k*3.7)>.5?d:-d)/24.+.5,s/24.);vec3 rd=textureGrad(tR,uv,Dx/24.,Dy/24.).rgb*am;
  float ck=clamp(rd.r*1.5,0.,1.);c*=1.-.80*ck;c=mix(c,vec3(.017),clamp(rd.g*1.15-.12,0.,.82));c*=1.-.46*rd.b;aRg=mix(aRg,.62,rd.g*.9);aRg=mix(aRg,.70,rd.b);aH-=.011*ck;aH+=.003*rd.g;pN*=1.-.8*clamp(rd.g*1.3,0.,1.);}
 return c;}
`;
// ---------- проезжая часть. Слова vR, vL, wear, rRf, rPu те же, что в прежнем материале
export const ROADF = `#include <color_fragment>
     {vec2 P=vW.xz;float s=vR.x,d=vR.y,e=abs(d),dsV=length(vViewPosition);int kd=int(floor(vR.z+.5));vec3 Wx=dFdx(vW),Wy=dFdy(vW);vec2 Px=Wx.xz,Py=Wy.xz,Qx=vec2(dFdx(d),dFdx(s)),Qy=vec2(dFdy(d),dFdy(s));float pd=abs(Qx.x)+abs(Qy.x),ps=abs(Qx.y)+abs(Qy.y),pw=max(abs(Px.x)+abs(Py.x),abs(Px.y)+abs(Py.y));
      vec3 n1=texture2D(tN,vec2(d*.012,s*.0043)).rgb,n2=texture2D(tN,P*.037).rgb,n3=texture2D(tN,vec2(d*.21,s*.0035)).rgb,c;
      if(kd==1){// брусчатка веером: камни стёрты в колее, в швах песок и мох
       vec2 q=vec2(d,s),x=Qx,y=Qy;axes(Wx,Wy,x,y);if(dsV<34.){vec3 v=normalize(cameraPosition-vW);float h=grC(${cobl},q,x,y).a;q+=vec2(dot(v,pT),dot(v,pB))*(h-.7)*.030/(.35+v.y)*(1.-smoothstep(20.,34.,dsV));}
       vec4 a=grC(${cobl},q,x,y);aA=a.rgb*GM[${cobl}]*.0685;aHt=a.a;aK_=1.-smoothstep(.02,.1,pw);if(dsV<110.)pN=grN(${cobl},q,x,y)*1.25;
       float ld=(fract(d/6.)-.5)*6.,tr=exp(-pow((abs(ld)-.86)/.36,2.));aTr=tr;vec3 g=a.rgb*GM[${cobl}];g=mix(vec3(lu(g)),g,1.15);c=vec3(.150,.138,.126)*g*(.72+.36*n1.g+.30*n2.b);c*=mix(vec3(1.06,1.,.92),vec3(.94,1.,1.07),smoothstep(.35,.65,n1.r));c*=1.+.20*tr*n3.r;c=mix(c,c*vec3(.62,.80,.42),smoothstep(.35,.05,a.a)*smoothstep(.45,.65,n2.r)*.7);
       float L=d-vL.x,rb=exp(-pow((abs(L)-.8)/.30,2.))*(.06+.9*vL.y)*(.35+1.1*n3.b)*smoothstep(.3,.8,a.a);c*=1.-.55*clamp(rb,0.,1.);aRg=mix(.95,.74-.12*tr,smoothstep(.25,.7,a.a));}
      else{c=asphalt(kd==3?${asp2}:${asph},P,Px,Py,Qx,Qy,pw,s,d,n1,n2,n3,vL,6.,0.,dsV);if(kd==3)c*=vec3(.80,.81,.85);}
      vec3 a=aA;
      if(kd==2){// серый бетон плитами: швы залиты битумом, края сколоты, по колеям следы шин
       vec2 x=Px,y=Py;vec4 q=grC(${conc},P,x,y);vec2 pl=vec2(s/6.+.5,(d+15.)/6.),pi_=floor(pl);vec3 g=q.rgb*GM[${conc}];c=mix(c,vec3(.200,.205,.208)*g*(.72+.45*lu(a)*14.6*.62),.86)*(.80+.28*h2(pi_))*(.80+.36*n2.g);if(dsV<60.)pN=grN(${conc},P,x,y)+pN*.25;aHt=q.a;
       float w_=.020+.026*smoothstep(.45,.75,n2.b),jt=max(lq(abs(fract(pl.x)-.5)*6.,3.,w_,ps),lq(abs(fract(pl.y)-.5)*6.,3.,w_*.8,pd));c=mix(c,vec3(.034,.035,.037)*(.8+.4*n3.g),.86*jt);aH=mix(aH,-.006,jt);pN*=1.-.85*jt;
       float ld=(fract(d/6.)-.5)*6.,tk=exp(-pow((abs(ld)-.86)/.34,2.))*(.45+.8*n3.r),L=d-vL.x,rb=exp(-pow((abs(L)-.8)/.28,2.))*(.20+1.1*vL.y)*(.4+1.1*n3.b)+exp(-L*L/6.)*vL.y*.35;c*=1.-.24*tk;c*=1.-.15*exp(-ld*ld*3.)*(.4+.9*n3.g);c=mix(c,c*vec3(.34,.34,.35),clamp(rb,0.,.72));aRg=.88-.10*tk;}
      if(kd<4&&kd!=1){// люк: обод, крышка в шашечку, два паза; у бордюра водосток с решёткой
       vec2 cl=floor(vec2(s/43.,d/10.));vec2 q=vec2(s,d)-(cl+.25+.5*vec2(h2(cl),h2(cl+7.)))*vec2(43.,10.);float mh=length(q);if(mh<.62){float px=max(ps,pd)+.002,rim=bd2(.36,.44,mh,px),lid=1.-smoothstep(.355-px,.355+px,mh),fk=1.-smoothstep(.006,.030,px);vec2 f=fract(q*11.);float ck=mod(floor(q.x*11.)+floor(q.y*11.),2.),st=ck>.5?bd2(.18,.82,f.x,.08)*bd2(.1,.9,f.y,.08):bd2(.18,.82,f.y,.08)*bd2(.1,.9,f.x,.08);
        st=mix(.6,st,fk);float slot=(1.-step(.05,abs(q.y)))*step(abs(abs(q.x)-.24),.018),ring=1.-smoothstep(.0,.012+px,abs(mh-.30));vec3 fe=vec3(.085,.080,.076)*(.55+.7*st)*(.75+.5*n2.g)*(1.-.5*ring)*(1.-.8*slot);c=mix(c,fe,lid);c=mix(c,vec3(.105,.100,.094)*(.7+.6*n2.b),rim);c*=1.-.75*(1.-smoothstep(.0,.010+px,abs(mh-.358)))-.45*(1.-smoothstep(.0,.03+px,abs(mh-.45)))*step(.44,mh);
        aRg=mix(aRg,.46,max(lid,rim));aH=mix(aH,.004*st*fk-.004*ring,lid);aH-=.007*(1.-smoothstep(.0,.014,abs(mh-.358)))*fk;pN*=1.-max(lid,rim);}
       {vec2 g=vec2(mod(s+9.+h1(floor((s+27.5)/37.)+step(0.,d)*7.)*6.,37.)-18.5,e-11.58);if(abs(g.x)<.44&&abs(g.y)<.27){float px=max(ps,pd)+.002,o=bd2(-.36,.36,g.x,px)*bd2(-.20,.20,g.y,px),br=bd2(.30,.70,fract(g.x*15.),.10+px*15.);br=max(br,1.-smoothstep(.02,.02+px,abs(g.y)));br=max(br,1.-bd2(-.325,.325,g.x,px)*bd2(-.165,.165,g.y,px));c=mix(c,mix(vec3(.006),vec3(.085,.080,.074)*(.7+.6*n2.g),br),o);aRg=mix(aRg,.5,o);aH=mix(aH,.010*br,o*(1.-smoothstep(.01,.04,px)));pN*=1.-o;}}}
      // краска: на верхушках камней стёрта, по краям обкрошена, в колее почти сошла
      float grn=(aHt-.5)*aK_,wear=smoothstep(.16,.46,n2.r*.55+.18+grn*-.42+(a.r-.0685)*1.2)*(1.-.45*smoothstep(.2,.8,vL.y)*exp(-(d-vL.x)*(d-vL.x)/5.))*(1.-.28*aTr*n3.r),w=0.,yl=0.,cy=0.;
      if(kd<4){float ds_=step(fract(s/9.),.42);w=max(w,max(lq(d,0.,.065,pd),lq(e,6.,.06,pd))*ds_);w=max(w,lq(e,11.42,.07,pd)*(1.-step(11.33,e)*step(abs(mod(s+9.+h1(floor((s+27.5)/37.)+step(0.,d)*7.)*6.,37.)-18.5),.40)));
       if(kd==3)yl=max(yl,lq(e,11.05,.05,pd));
       if(kd<2){float zb=mod(s,280.)-140.;if(abs(zb)<2.2&&s>300.)w=max(w*0.,step(fract(d/1.15+.02),.52)*step(e,11.2));}
       if(e<11.4){if(s>0.&&s<1.6){vec2 q=floor(vec2(d*2.,s*2.));w=max(w,mod(q.x+q.y,2.));}float bk=-s;if(bk<84.&&bk>4.){float r=mod(bk-8.,9.),row=floor((bk-8.)/9.),sg=mod(row,2.)<.5?-1.:1.;float x=d-sg*2.5;if(bk>8.&&row<8.)w=max(w,max(lq(r,.2,.07,ps)*step(abs(x),1.25),step(r,2.)*step(.2,r)*max(lq(x,1.2,.06,pd),lq(x,-1.2,.06,pd))));}}}
      else{// срезка: крупные стрелки по ходу
       float sq=(s-e*.75)/9.,aw=max((ps+pd*.75)/9.,1e-4),ew=max(pd,1e-3),ar=mix(smoothstep(.13+aw,.13-aw*.4,abs(fract(sq)-.5)),.26,smoothstep(.3,.8,aw))*smoothstep(4.2+ew,4.2-ew*.4,e);wear=mix(wear,1.,.75);cy=kd==4?ar:0.;yl=kd==5?ar:0.;float ed=step(5.9,e)*step(e,6.7);float ch=step(.5,fract((s+d)/1.6));yl=max(yl,ed*ch);c=mix(c,vec3(.03),ed*(1.-ch)*.8);}
      float pg=.74+.26*clamp(lu(a)*14.6,.3,1.8);c=mix(c,vec3(.70,.69,.65)*pg*(.86+.22*n2.b),clamp(w,0.,1.)*wear*.95);c=mix(c,vec3(.80,.50,.03)*pg,clamp(yl,0.,1.)*wear*.93);c=mix(c,vec3(.03,.55,.74)*pg,clamp(cy,0.,1.)*wear*.92);pN*=1.-.45*clamp(w+yl+cy,0.,1.)*wear;
      // у бордюра грязь, песок и тёмная мокрая полоса лотка
      float gut=smoothstep(-1.4,-.2,e-12.+(n2.g-.5)*.6)*(kd<4?1.:0.);c*=1.-.40*gut;c=mix(c,vec3(.105,.088,.066)*(.6+6.*a.g),smoothstep(-.55,-.05,e-12.+(n2.r-.5)*.8)*(kd<4?.55:0.));aH+=.0022*clamp(w+yl,0.,1.)*wear;float wet=uWet*mix(.72,1.,smoothstep(.46,.66,n2.b*.6+n1.r*.55));if(uRn.y>0.){/* дождь: под мостом и в тоннеле сухо, вода стоит в колее, у бордюра и в низинах */float op=openS(vW+vec3((n2.g-.5)*4.,1.4,(n2.r-.5)*4.));wet*=mix(.45,1.,op);rFi=op;float gu=smoothstep(8.6,11.7,e)*(kd<4?1.:0.);rPu=pudl(n1,n2,aTr,gu,kd==1?1.9-1.9*aHt:1.-aHt*mix(.5,1.,aK_))*op*(kd==1?.85:1.);c*=1.-.10*op;if(dsV<60.)rQ=rip(vW.xz,sqrt(max(abs(Px.x)+abs(Py.x),1e-4)*max(abs(Px.y)+abs(Py.y),1e-4)))*mix(.10,.42,rPu)*rFi;}c*=1.-.40*wet;c*=1.-.40*rPu;
      vec3 lm=vec3(1.,.72,.42)*lampS(vR.xy,vW)*uNight*3.6;{float uz=smoothstep(.12,.25,(fract(vR.z+.25)-.25)),q=s/27.,k0=floor(q-.5),w0=smoothstep(.2,.8,fract(q-.5)),sd=d>0.?91.:0.;vec3 nn=mix(neo(k0+sd),neo(k0+1.+sd),w0);lm+=nn*uz*uNight*1.5*exp(-max(12.-e,0.)/3.4);}if(kd<4&&uNight>.05)lm+=shopG(vR.xy)*uNight*3.4;lm*=1.+dot(pN,vec2(.35,.25));rE=c*lm+lm*.10*smoothstep(.04,.30,length(rQ));
      rRf=clamp(mix(mix(.07,kd==1?.42:.34,uNight)*(.5+n2.g),1.,wet)*(kd==4||kd==5?.6:1.),0.,1.);if(uRn.y>0.)rRf=mix(mix(rRf*.6,.74,rFi),1.,rPu);diffuseColor.rgb=c;{float gz=pow(1.-clamp((cameraPosition.y-vW.y)/dsV,0.,1.),6.);aRg-=.10*gz*(1.-uWet);}rRg=clamp(aRg-.16*w*wear-.80*wet+.08*(n2.b-.5),.07,1.);if(uRn.y>0.)rRg=mix(max(rRg,mix(.5,.24,rFi)),.035,rPu);}`;
export const ROADN = `{normal=normalize(normal+(viewMatrix*vec4(pT*pN.x+pB*pN.y,0.)).xyz*(1.-.6*uWet*(1.-uRn.y)));normal=bmp(normal,aH,aK_,vViewPosition);if(rFi>0.){vec3 up_=normalize(nonPerturbedNormal);normal=normalize(mix(normal,up_,max(rPu,.30*rFi)));normal=normalize(normal+(viewMatrix*vec4(rQ.x,0.,rQ.y,0.)).xyz);}}`;
export const BD2 = 'float bd2(float a,float b,float x,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}';
// газон: две крупности, пятна посуше и погуще
const LAWN = `vec3 lawnR(vec2 P,vec2 x,vec2 y,vec3 n,vec3 n2,float ds,out float h){vec4 a=grC(${lawn},P,x,y);vec2 q=R37*P*.19+1.7;vec4 b=grC(${lawn},q,R37*x*.19,R37*y*.19);h=a.a;vec3 g=a.rgb*GM[${lawn}];g=mix(vec3(lu(g)),g,.7)*(.55+.45*lu(b.rgb)*GI[${lawn}]);if(ds<45.)pN=grN(${lawn},P,x,y)*.9;
 vec3 c=vec3(.062,.092,.026)*g*(.66+.62*n2.g);return mix(c,c*vec3(1.75,1.22,.95),smoothstep(.46,.74,n.g*.6+n2.b*.5));}
`;
// ---------- тротуар и бордюр. Виды: 0 плиты, 1 газон, 2 набережная, 3 бетон, 4 гранит, 5 мелкая брусчатка
export const WALKG = PAVEG + LAWN;
export const WALKF = `{vec2 P=vW.xz;float d=abs(vR.y)-12.,dsV=length(vViewPosition);vec3 a=vec3(.0685),n=texture2D(tN,P*.05).rgb,n2=texture2D(tN,P*.011).rgb;int kd=int(floor(vR.z+.5));vec3 c;vec3 Wx=dFdx(vW),Wy=dFdy(vW);vec2 Px=Wx.xz,Py=Wy.xz,Qx=vec2(dFdx(vR.x),dFdx(d)),Qy=vec2(dFdy(vR.x),dFdy(d));float pxw=max(abs(Px.x)+abs(Py.x),abs(Px.y)+abs(Py.y)),ps=abs(Qx.x)+abs(Qy.x),hh=.5;wK=1.-smoothstep(.006,.045,pxw);
      if(kd==1){c=lawnR(P,Px,Py,n,n2,dsV,hh);float tr=trail(P);vec2 x=Px,y=Py;wH-=.035*tr;wR=.96;c=mix(c,c*.62,smoothstep(.05,.45,tr));float sm=max(smoothstep(.45,.85,tr+(n.r-.5)*.3),1.-smoothstep(.35,.95,d+(n.r-.5)*.7+(hh-.5)*.5));if(sm>.01){vec4 s4=grC(${soil},P,x,y);vec3 so=vec3(.115,.088,.060)*s4.rgb*GM[${soil}]*(.75+.5*n.b);sm=smoothstep(.0,1.,sm*1.6-.3+(s4.a-hh)*.5);c=mix(c,so,sm);pN=mix(pN,grN(${soil},P,x,y),sm);hh=mix(hh,s4.a,sm);}a=vec3(.0685)*(.5+hh);}
      else{vec2 q=vec2(vR.x,d),x=Qx,y=Qy;axes(Wx,Wy,x,y);int L=kd==4||kd==2?${gran}:kd==5?${pave}:kd==3?${conc}:${slab};vec4 t=grC(L,q,x,y);vec3 g=t.rgb*GM[L];hh=t.a;a=g*.0685;if(dsV<60.)pN=grN(L,q,x,y)*(kd==4||kd==2?1.:1.2);
       // крупные пятна: старые плиты, замены, вода со стен
       float bl=h2(floor(vec2(vR.x/7.2,vR.y>0.?3.:7.)));vec3 tn=kd==2?vec3(.52,.45,.36):kd==4?vec3(.205,.200,.195)*(.86+.28*bl):kd==5?mix(vec3(.24,.185,.155),vec3(.23,.215,.20),step(.5,bl)):kd==3?vec3(.27,.265,.25):vec3(.285,.262,.235)*(.88+.24*bl);
       c=tn*mix(vec3(lu(g)),g,.8)*(.70+.40*n.g+.22*n2.g);wR=kd==4?.62:kd==2?.72:.80;wR-=.12*(hh-.5);wH=0.;
       c*=1.-.30*smoothstep(.56,.76,n.r*.55+n2.g*.5);c*=1.-.35*smoothstep(1.2,.2,d-.34)*smoothstep(.4,.7,n.b);
       if(kd==3){float jt=lq(fract(vR.x/4.)*4.,2.,.02,ps);c*=1.-.5*jt;wH=-.009*jt;}
       if(kd==0||kd>3){// тактильная полоса: жёлтые плиты с рядами пупырей
        float tc=step(.75,d)*step(d,1.2);if(tc>0.){vec2 f=fract(vec2(vR.x,d-.75)/.15*2.)-.5;float r=length(f),dm=(1.-smoothstep(.26,.36,r)),fk=1.-smoothstep(.004,.016,pxw);c=mix(c,vec3(.56,.40,.08)*(.55+.45*lu(g))*(.72+.4*n.g)*mix(1.,.82+.36*dm,fk),.88);wH+=.0055*dm*fk;pN*=.5;float jt=lq(fract(vR.x/.45)*.45,.225,.004,0.)*fk;c*=1.-.5*jt;}
        if(d>5.6){int L2=${asp2};vec4 q4=grC(L2,P,Px,Py);c=vec3(.075,.076,.079)*lu(q4.rgb)*GI[L2]*(.7+.6*n.g);pN*=.3;wR=.92;}}
       wK*=smoothstep(0.,1.,abs(d-.34)/(pxw*2.5));}
      // бордюр: блоки по полтора метра, сколотые кромки, следы колёс
      float cb=1.-step(.34,d);if(d<.40){vec2 ku=vec2(vR.x,vW.y+d*1.3),kx=vec2(Qx.x,Wx.y+Qx.y*1.3),ky=vec2(Qy.x,Wy.y+Qy.y*1.3);vec4 t=grC(${conc},ku*1.7+vec2(floor(vR.x/1.5)*.37,0.),kx*1.7,ky*1.7);float bx=abs(fract(vR.x/1.5)-.5),cj=1.-smoothstep(.004,.010,bx),nk=textureGrad(tN,vec2(vR.x*.9,vW.y*2.+d*2.),vec2(Qx.x*.9,(Wx.y+Qx.y)*2.),vec2(Qy.x*.9,(Wy.y+Qy.y)*2.)).r,ch=smoothstep(.60,.70,nk+.28*(1.-smoothstep(.0,.05,bx))+.22*(1.-smoothstep(.0,.05,d)))*(1.-smoothstep(.03,.12,d))*(1.-smoothstep(.006,.03,pxw)); // сколы вдали гаснут, иначе рябят точками
       vec3 cc=vec3(.335,.330,.318)*t.rgb*GM[${conc}]*(1.-.62*cj)*(.78+.34*h1(floor(vR.x/1.5+.5)));cc*=1.-.30*smoothstep(.40,.80,textureLod(tN,vec2(vR.x*.09,vW.y*.9+d*1.7),0.).g);cc=mix(cc,cc*vec3(.76,.73,.68),ch);cc=mix(cc,vec3(.035),.60*smoothstep(.50,.66,textureLod(tN,vec2(vR.x*.031,.37),0.).r)*(1.-smoothstep(.0,.10,d)));cc*=1.+.30*smoothstep(.02,.045,d)*(1.-smoothstep(.045,.09,d));
       c=mix(c,cc,cb);wH=mix(wH,-.012*cj,cb);wR=mix(wR,.8,cb);pN*=1.-cb;}c*=.84+.26*n.g;{float gz=pow(1.-clamp((cameraPosition.y-vW.y)/dsV,0.,1.),6.);wR-=.20*gz;}
      for(int i=0;i<uBc;i++){vec4 b=uBr[i];vec2 g=P-b.xz;float L=length(g);if(L<b.w*1.9&&uTm-uBt[i].x>.45){float k=0.,hq=0.;for(int j=0;j<2;j++){vec2 pj=P*(j==0?15.:27.)+float(j)*7.3,gi=floor(pj),gf=fract(pj)-.5;float hh_=h2(gi+b.xz),h3=fract(hh_*91.7);vec2 sh=gf-(vec2(h3,fract(hh_*53.1))-.5)*.5;float an=hh_*6.283;sh=mat2(cos(an),-sin(an),sin(an),cos(an))*sh;float on=step(.52+.46*L/(b.w*1.9),fract(hh_*17.3))*step(max(abs(sh.x)*1.3+sh.y*.9,-sh.y*1.6),.10+.17*h3);k=max(k,on);hq=mix(hq,h3,on);}k*=1.-smoothstep(.02,.05,pxw);c=mix(c,vec3(.40,.50,.52)*(.25+1.3*hq*hq),k*.9);wR=mix(wR,.07,k);}}
      if(uRn.y>0.){wOp=openS(vW+vec3((n.g-.5)*1.5,1.2,(n.r-.5)*1.5));float pv=kd==1?0.:1.;float pu=pv*(1.-cb)*smoothstep(mix(.70,.56,uRn.y),mix(.74,.61,uRn.y),n.r*.6+n2.g*.4+(.5-hh)*.10)*wOp;c*=1.-(.30+.12*pv)*wOp;c*=1.-.40*pu;wR=mix(wR,mix(.30,.75,1.-pv),wOp);wR=mix(wR,.05,pu);wK*=1.-pu;pN*=1.-pu;wRf=pv*wOp*mix(.42,1.,pu);wOp*=pv*mix(.12,.40,pu);}rE=c*(vec3(1.,.72,.42)*lampS(vR.xy,vW)*3.6+(uNight>.05?shopG(vR.xy)*4.2:vec3(0.)))*uNight*(1.+dot(pN,vec2(.35,.25)));{float uz=smoothstep(.12,.25,(fract(vR.z+.25)-.25)),q=vR.x/27.,k0=floor(q-.5),w0=smoothstep(.2,.8,fract(q-.5)),sd=vR.y>0.?91.:0.;rE+=c*mix(neo(k0+sd),neo(k0+1.+sd),w0)*uz*uNight*.62;}diffuseColor.rgb=c;}`;
export const WALKN = `#include <normal_fragment_maps>
normal=normalize(normal+(viewMatrix*vec4(pT*pN.x+pB*pN.y,0.)).xyz);normal=bmp(normal,wH,wK,vViewPosition);if(inverseTransformDirection(nonPerturbedNormal,viewMatrix).y<.7)normal=normalize(mix(nonPerturbedNormal,normal,smoothstep(.0,.35,dot(nonPerturbedNormal,(viewMatrix*vec4(uSun,0.)).xyz))));if(wOp>0.&&length(vViewPosition)<40.){vec2 q_=rip(vW.xz,sqrt(max(fwidth(vW.x),1e-4)*max(fwidth(vW.z),1e-4)))*wOp;normal=normalize(normal+(viewMatrix*vec4(q_.x,0.,q_.y,0.)).xyz);}`;
// ---------- земля вокруг: газон, утоптанная земля, асфальт дворов с трещинами, песок пляжа, скалы
export const LANDG = PAVEG + LAWN + 'uniform float uNight;vec3 qE=vec3(0.);';
export const LANDF = `{vec2 p=vW.xz,x=dFdx(p),y=dFdy(p);vec2 k2=vec2(p.x+p.y,vW.y*1.7)*.11,k2x=dFdx(k2),k2y=dFdy(k2);float ds=length(vViewPosition),h=.5;vec3 n=texture2D(tN,p*.02).rgb,n2=texture2D(tN,p*.004).rgb,n5=texture2D(tN,p*.05).rgb;float gr=clamp(vK.x+smoothstep(.45,.6,n2.b)*.5,0.,1.);vec3 c=vec3(0.);vec2 m=vec2(0.);
 vec3 g=lawnR(p,x,y,n5,texture2D(tN,p*.011).rgb,ds,h);m=pN;c=g;
 float so=smoothstep(.55,.66,n.r*.6+n2.g*.35+(.5-h)*.12)*.9;if(so>.01){vec4 q=grC(${soil},p,x,y);c=mix(c,vec3(.150,.120,.086)*q.rgb*GM[${soil}]*(.75+.5*n.b),so);if(ds<60.)m=mix(m,grN(${soil},p,x,y),so);}
 float yd=(1.-smoothstep(.30,.62,gr+(n.g-.5)*.5+(h-.5)*.15));if(yd>.01){vec4 q=grC(${asp2},p,x,y);vec3 k=vec3(.088,.088,.090)*lu(q.rgb)*GI[${asp2}]*(.62+.75*n.g);k=mix(k,vec3(.19,.175,.150)*q.rgb*GM[${asp2}],smoothstep(.55,.75,n.b+.2*(n5.r-.5))*.7);c=mix(c,k,yd);if(ds<60.)m=mix(m,grN(${asp2},p,x,y),yd);}
 float sa=smoothstep(-.35,-1.1,vK.x+(n2.r-.5)*.5);if(sa>.01){vec4 q=grC(${soil},R37*p*.6,R37*x*.6,R37*y*.6);c=mix(c,vec3(.60,.50,.355)*(.74+.34*n.g+.16*textureGrad(tN,p*.31,x*.31,y*.31).r)*mix(1.,lu(q.rgb)*GI[${soil}],.22),sa);m=mix(m,grN(${soil},p*.6,x*.6,y*.6)*.45,sa);}
 ${QUARF}
 float rk=smoothstep(.86,.70,vNn.y+(n.b-.5)*.2);if(rk>.01){qE*=1.-rk;c=mix(c,mix(vec3(.34,.31,.28),vec3(.46,.42,.36),n.r)*(.5+.9*textureGrad(tA,k2,k2x,k2y).g),rk);m*=1.-rk;}c=mix(c,vec3(.42,.38,.30)*(.6+.6*n.g),smoothstep(-1.6,-2.8,vW.y));pN=m;diffuseColor.rgb=c;}`;
export const LANDN = '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(pN.x,0.,pN.y,0.)).xyz);';
