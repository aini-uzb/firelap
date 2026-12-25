"""Проявка обложки: огонь кольца и заряда, смаз скорости, колёса, дымка, брызги, дождь, блики, тон и цвет.
python finish.py wide|tall выход.png [ширина] [без знака: nologo]  Части: full_*.npy, matte_*.npy, fire_ring_*.npy, fire_comet_*.npy, pts_*.json"""
import numpy as np,cv2,sys,json,os
from dev import srgb,tone,blur
cv2.setNumThreads(6); math_cos,math_sin=np.cos,np.sin
F,OUT=sys.argv[1],sys.argv[2]; PT=os.environ.get('PARTS','fire,wheels,haze,comet,rain,flare,logo,tone').split(','); ON=lambda k:k in PT; J=json.load(open(f'pts_{F}.json')); L=lambda n:np.load(f'{n}_{F}.npy').astype(np.float32)
import fix; a=L(os.environ.get('BASE','full')); a=a if os.environ.get('BASE')=='street' else fix.fix(a,F,.55); H,W=a.shape[:2]; if_=lambda n:cv2.resize(L(n),(W,H),interpolation=cv2.INTER_CUBIC) if os.path.exists(f'{n}_{F}.npy') else np.zeros_like(a)
mt=if_('matte')*(1. if ON('cars') or os.environ.get('BASE','full')!='street' else 0.); M=np.clip(mt[...,0]+mt[...,1],0,1); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); R=np.random.default_rng(8); HS=H if F=='wide' else W*.80; S=HS/1080
pt=lambda p:(p[0]*W,p[1]*H); cx,cy=pt(J['ringc']); kx,ky=pt(J['core']); hx=lambda h:np.array([((c/255)/12.92 if c/255<=.04045 else ((c/255+.055)/1.055)**2.4) for c in (int(h[i:i+2],16) for i in (1,3,5))],np.float32)
def fbm(sx,sy,o=5,seed=0,p=.55):
    g=np.random.default_rng(seed); n=np.zeros((H,W),np.float32); k=1.; t=0
    for i in range(o): q=g.random((max(2,int(H/(sy*S)*2**i)),max(2,int(W/(sx*S)*2**i)))).astype(np.float32); n+=cv2.resize(q,(W,H),interpolation=cv2.INTER_CUBIC)*k; t+=k; k*=p
    n/=t; return (n-n.mean())/n.std()
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# слепящие пятна на дороге гасим, цвет остаётся
gv_=J['ground']*H; hot=a.max(-1,keepdims=True); lim=1.7; a=np.where(((yy>gv_-8*S)[...,None])&(hot>lim)&(M[...,None]<.5),a/np.maximum(hot,1e-3)*(lim+(np.maximum(hot,lim)-lim)*.06),a)
# ---------- 1 смаз улицы от точки схода: машин не касается
def zoom(x,cx,cy,k,n=26):
    s=np.zeros_like(x)
    for i in range(n): z=1+k*(i/(n-1)); s+=cv2.warpAffine(x,np.float32([[z,0,cx*(1-z)],[0,z,cy*(1-z)]]),(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    return s/n
Ms=cv2.dilate(M,np.ones((int(5*S)|1,)*2)); bgw=(1-Ms)[...,None]; num=zoom(a*bgw,cx,cy,.10); den=zoom(bgw[...,0],cx,cy,.10)[...,None]; bgd=num/np.maximum(den,.03); far=sm(.06,.30,np.hypot((xx-cx)/W,(yy-cy)/W))[...,None]; street=a*(1-far)+bgd*far
# края улицы: слева розовым, справа синим, белёсых пятен нет
sd_=np.clip((xx/W-.5)*2.4,-1,1)[...,None]; w_=sm(.18,.55,np.abs(xx/W-.5)*1.15)[...,None]; lu=street.mean(-1,keepdims=True); st2=street*.55+lu*.45; tn=np.where(sd_<0,np.array([1.25,.42,1.05],np.float32),np.array([.55,.50,1.45],np.float32)); street=street*(1-w_*.78)+st2*tn*w_*.78*.92
# ---------- 2 огонь кольца за машинами
fr=if_('fire_ring')*(1. if ON('fire') else 0.); gv=J['ground']*H; up=1-sm(gv-3*S,gv+3*S,yy)[...,None]; fr=fr*up
# языки огня вытягиваем наружу и вверх
q=fr.copy()
for i in range(1,15): z=1+.011*i; q=np.maximum(q,cv2.warpAffine(fr,np.float32([[z,0,cx*(1-z)],[0,z,cy*(1-z)-i*1.6*S]]),(W,H))*(1-i/15)**1.6)
fr=(fr*.62+q*.55)*np.array([1.,1.15,.8],np.float32)*up
# отражение огня в мокрой дороге
rf=cv2.warpAffine(fr,np.float32([[1,0,0],[0,-1,2*gv]]),(W,H)); rf=cv2.GaussianBlur(rf,(0,0),sigmaX=5*S,sigmaY=26*S)*(1-up)*np.exp(-np.maximum(yy-gv,0)/(H*.16))[...,None]*.42; fr=fr+rf; Mf=cv2.GaussianBlur(M,(0,0),1.2*S)[...,None]; x=(street+fr)*(1-Mf)+a*Mf
# ---------- 3 колёса крутятся: размываем по кругу внутри диска
WHL=dict(wide=[dict(c=(.3785,.6985),x=(.4025,.6975),y=(.3793,.6350),r=.90),dict(c=(.6453,.6694),x=(.6597,.6690),y=(.6445,.6170),r=.90)])
for w in (WHL.get(F,[]) if ON('wheels') else []):
    (ux,uy),(ax,ay),(bx,by)=[pt(p) for p in (w['c'],w['x'],w['y'])]; n=int(max(np.hypot(ax-ux,ay-uy),np.hypot(bx-ux,by-uy))*2.2); T=cv2.getAffineTransform(np.float32([[ux,uy],[ax,ay],[bx,by]]),np.float32([[n/2,n/2],[n/2+n*.45,n/2],[n/2,n/2+n*.45]])); q=cv2.warpAffine(x,T,(n,n),flags=cv2.INTER_CUBIC); s=np.zeros_like(q); K=22
    for i in range(K): s+=cv2.warpAffine(q,cv2.getRotationMatrix2D((n/2,n/2),-26+52*i/(K-1),1),(n,n),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    s/=K; g=np.hypot(*(np.mgrid[0:n,0:n]-n/2+.5))/(n*.45); m=(1-sm(w.get('r',.80),w.get('r',.80)+.05,g)).astype(np.float32); s=q*(1-m[...,None])+s*m[...,None]; b=cv2.warpAffine(s,cv2.invertAffineTransform(T),(W,H),flags=cv2.INTER_CUBIC); bm=cv2.warpAffine((g<.98).astype(np.float32),cv2.invertAffineTransform(T),(W,H))*w.get('a',1.); x=x*(1-bm[...,None])+b*bm[...,None]
# ---------- 4 дымка и пар, подсвеченные огнём и вывесками
dr=np.hypot(xx-cx,yy-cy)/HS*.5625; dk=np.hypot(xx-kx,yy-ky)/HS*.5625; hz=np.clip(.55+.33*fbm(620,240,5,3),0,1.6); behind=1-Mf[...,0]*.88
x+=(hz*np.exp(-(dr/.20)**2)*.12*behind)[...,None]*hx('#ff5a1a'); low=np.exp(-((yy/H-dict(wide=.60,tall=.66)[F])/.10)**2); x+=(hz*low*.055*behind)[...,None]*hx('#8a3cff'); x+=(np.clip(fbm(300,160,5,7)*.5+.4,0,2)*np.exp(-(dk/.10)**2)*(.34 if ON('comet') else 0.))[...,None]*hx('#ff6ad8')
# брызги из-под колёс: облака, вытянутые назад и вбок
for (u,v,rx,ry,c,k,sd) in J.get('spray',[]):
    q=np.exp(-(((xx/W-u)/rx)**2+((yy/H-v)/ry)**2)); n=np.clip(fbm(150,70,6,sd)*.55+.35,0,2.2); x+=(q*n*k)[...,None]*hx(c)
# ---------- 5 огонь заряда поверх
def tail(p0,p1,w0,w1,k,seed,ramp):
    """язык пламени от p0 к p1: волокна вытянуты вдоль полёта, к концу рвутся"""
    d=np.array(p1)-np.array(p0); ln=np.hypot(*d); u=d/ln; s=((xx-p0[0])*u[0]+(yy-p0[1])*u[1])/ln; t=(-(xx-p0[0])*u[1]+(yy-p0[1])*u[0])/HS; g=np.random.default_rng(seed)
    def nz(a,b,o=4):
        q=np.zeros_like(s); am=1.
        for i in range(o): tex=g.random((256,256)).astype(np.float32); tex=cv2.GaussianBlur(tex,(0,0),1.1); tex=(tex-tex.mean())/tex.std(); q+=cv2.remap(tex,((s*a*2**i+40)%255).astype(np.float32),((t*b*2**i+90)%255).astype(np.float32),cv2.INTER_LINEAR)*am; am*=.55
        return q/1.6
    wv=nz(2.6,22)*.010*np.clip(s*3,0,1)+nz(6,60)*.004*np.clip(s*4,0,1); w=(w0+(w1-w0)*np.clip(s,0,1)**.8); r=np.abs(t+wv)/w; body=np.clip(1.15-r,0,1)**1.2*np.clip(1-s,0,1)**1.15*sm(-.05,.02,s); fib=np.clip(.62+.45*nz(3,95),0,1.8); v=body*fib*(1-.75*np.clip(s*1.3-.35+.3*nz(5,30),0,1)); v=np.clip(v,0,1.4); c=np.zeros((H,W,3),np.float32); st=[(0,'#000000'),(.10,ramp[0]),(.34,ramp[1]),(.66,ramp[2]),(1.05,'#fff4d8')]
    for (a,ca),(b,cb) in zip(st,st[1:]): m_=(v>=a)&(v<b if b<1 else v<9); z=np.clip((v-a)/(b-a),0,1)[...,None]; c=np.where(m_[...,None],hx(ca)*(1-z)+hx(cb)*z,c)
    return c*(v[...,None]**1.1)*k
TP=dict(wide=(.765,.235),tall=(.86,.44))[F]; tp=pt(TP); CM=1. if ON('comet') else 0.; x+=CM*tail((kx,ky),tp,.032,.070,2.7,4,('#c8108a','#ff4a10','#ff9a20'))+CM*tail((kx,ky),(kx+(tp[0]-kx)*.72,ky+(tp[1]-ky)*.80),.015,.028,3.6,9,('#7a20ff','#ff3ad0','#ffb0f0'))
# ударные кольца вокруг заряда: сжатый воздух
ax_=np.arctan2(tp[1]-ky,tp[0]-kx)
for q_,(ds,ra,kk) in enumerate(((.0,.060,1.6),(.055,.085,.9),(.115,.112,.5))): px_,py_=kx+math_cos(ax_)*ds*HS*1.4,ky+math_sin(ax_)*ds*HS*1.4; A_=((xx-px_)*math_cos(ax_)+(yy-py_)*math_sin(ax_))/(ra*HS*.42); B__=(-(xx-px_)*math_sin(ax_)+(yy-py_)*math_cos(ax_))/(ra*HS); rr=np.hypot(A_,B__); x+=CM*(np.exp(-((rr-1)/.055)**2)*kk*(.55+.45*np.sin(np.arctan2(B__,A_)*3+q_)))[...,None]*hx('#c08aff')
# ---------- 6 дождь: падает и летит навстречу
rn=np.zeros((H,W),np.float32)
for i in range(620 if ON('rain') else 0):
    u,v=R.random()*W,R.random()*H; dx,dy=(u-cx)/W,(v-cy)/W; q=np.hypot(dx,dy)+1e-3; l=(26+190*q)*S*(.5+R.random()); vx,vy=dx/q*.75+.06,dy/q*.75+.62; n=np.hypot(vx,vy); cv2.line(rn,(int(u*8),int(v*8)),(int((u+vx/n*l)*8),int((v+vy/n*l)*8)),float(.06+.26*R.random()**2),max(1,int(round((.6+1.3*q)*S))),cv2.LINE_AA,3)
rn=cv2.GaussianBlur(rn,(0,0),.55*S); lit=blur(x.mean(-1),60*S); x+=(rn*(.10+.55*np.minimum(lit,1.2)))[...,None]*np.array([.86,.88,1.],np.float32)
# ---------- 7 свечение и блики
b=np.minimum(np.maximum(x-.62,0),16); g=sum(blur(b,s*HS)*k for s,k in ((.0022,.26),(.007,.16),(.022,.10),(.065,.075),(.16,.05))); x=x+g
def flare(u,v,k,c,sx=.20,sy=.0017,r=.020,star=0.):
    d=np.hypot(xx-u,yy-v)/HS; f=np.exp(-(d/r)**1.25)*1.5+np.exp(-d/(r*3.2))*.30+np.exp(-np.abs(yy-v)/HS/sy)*np.exp(-np.abs(xx-u)/HS/sx)*.85
    if star: an=np.arctan2(yy-v,xx-u)+.35; f+=np.exp(-d/(r*2.4))*(np.abs(np.cos(an*3))**60)*star
    return (f*k)[...,None]*hx(c)
for p,k in zip((J['lampsA']+J['lampsB']) if ON('flare') else [],J.get('lampk',[1.0,1.25,1.25,.95])): x+=flare(*pt(p),k*dict(wide=1.5,tall=.85)[F],'#dfe6ff',.13,.0016,.017,.55)
x+=(2.1 if ON('comet') else 0.)*flare(kx,ky,1.,'#ffb0f0',.40,.0022,.026,.9)
# ---------- знак: горящие буквы над улицей, свет от них ложится на всё вокруг
LK=dict(wide=1.,tall=.62)[F]
if 'nologo' not in sys.argv and ON('logo'):
    lg=np.load('sg2/on.npy').astype(np.float32); bx=json.load(open('sg2/cam.json'))['box']; LW=dict(wide=.53,tall=.90)[F]; LX,LY=dict(wide=(.497,.165),tall=(.5,.112))[F]; k=LW*W/(bx[1][0]-bx[0][0]); mx,my=(bx[0][0]+bx[1][0])/2,(bx[0][1]+bx[1][1])/2; T=np.float32([[k,0,LX*W-mx*k],[0,k,LY*H-my*k]]); q=cv2.warpAffine(lg,T,(W,H),flags=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC); c_,a_=np.maximum(q[...,:3],0),np.clip(q[...,3:],0,1)
    dk=blur(a_[...,0],.05*HS)[...,None]; x=x*(1-np.clip(dk*.8,0,.55)); x=x*(1-a_)+c_*1.12*a_; e=np.minimum(np.maximum(c_-.3,0),4)*a_; x+=sum(blur(e,s*HS)*k_ for s,k_ in ((.004,.26),(.012,.18),(.035,.14),(.10,.12)))
# ---------- 8 тон и цвет
y=tone(x,float(os.environ.get('EV','1.15'))); l=y.mean(-1,keepdims=True); y=np.clip(y,0,1); y=srgb(y); l=y@np.array([.3,.55,.15],np.float32); l=l[...,None]
y=y+(1-sm(0,.45,l))*np.array([.012,-.004,.045])+sm(.45,1,l)*np.array([.018,.004,-.014]); y=np.clip(y,0,1); y=np.clip((y-.018)/.982,0,1); y=y+(y-.5)*.24*(1-np.abs(2*y-1)); m=y.mean(-1,keepdims=True); y=m+(y-m)*1.13
vg=1-.52*sm(.42,1.02,np.hypot((xx/W-.5)*1.25,(yy/H-.52)*1.18))[...,None]; y=y*vg+(1-vg)*np.array([.030,.008,.075])
sh=y-cv2.GaussianBlur(y.astype(np.float32),(0,0),1.3*S); y=y+sh*.45; y+=R.normal(0,.0085 if ON('rain') else .003,(H,W,1)).astype(np.float32)
if os.environ.get('DBG'):
    for w in J['wheels']: c_,a_,b_=[tuple(int(v) for v in pt(p)) for p in (w['c'],w['x'],w['y'])]; cv2.line(y,c_,a_,(0,1,0),2); cv2.line(y,c_,b_,(0,1,1),2)
o=(np.clip(y,0,1)*255+.5).astype(np.uint8)
if len(sys.argv)>3 and sys.argv[3].isdigit(): o=cv2.resize(o,(int(sys.argv[3]),int(int(sys.argv[3])*H/W)),interpolation=cv2.INTER_AREA)
cv2.imwrite(OUT,o[...,::-1]); print(OUT,o.shape)
