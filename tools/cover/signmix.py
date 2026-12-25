"""Просмотр знака: сведение слоёв с огнём по кольцу"""
import numpy as np,cv2,json,sys,os
from dev import srgb
def tone(x,e=1.25):
    m=x.max(-1,keepdims=True)+1e-6; t=1-np.exp(-m*e); w=np.clip((m-1.5)/6,0,1)**.7; return x/m*t*(1-w)+t*w
def glow(x,H,K=((.008,.30),(.022,.20),(.06,.13),(.15,.06))):
    p=int(H*.25); y=cv2.copyMakeBorder(x,p,p,p,p,cv2.BORDER_CONSTANT); return sum(cv2.GaussianBlur(y,(0,0),s*H)*k for s,k in K)[p:-p,p:-p]
def plane(D,W,H,head,N=1200,V=5.6):
    J=json.load(open(f'{D}/cam.json')); mid=(J['RO']+J['RI'])/2; hw=(J['RO']-J['RI'])/2; yy,xx=np.mgrid[0:N,0:N]; X=(xx+.5)/N*2*V-V; Y=V-(yy+.5)/N*2*V; rr=np.hypot(X,Y); th=np.arctan2(Y,X); d=((th-head)%(2*np.pi))/(2*np.pi); dl=d*2*np.pi*mid
    A,B,C=np.array([1,.86,.5]),np.array([1,.36,.02]),np.array([1,.05,.22]); t=d[...,None]; col=np.where(t<.16,A+(B-A)*t/.16,B+(C-B)*np.clip((t-.16)/.5,0,1)); k=np.clip(1-d/.92,0,1)**1.7; nose=np.clip(dl/.9,0,1)**.5; wd=hw*(.06+.94*nose)
    body=np.exp(-(np.abs(rr-mid)/(wd*.92+1e-4))**5)*k*np.clip(dl/.12,0,1); line=np.exp(-((rr-mid)/.055)**2)*k; T=(body[...,None]*col*1.5+line[...,None]*col*(np.exp(-d*7)*7+.8)[...,None]).astype(np.float32); sp=2*V/N; T+=sum(cv2.GaussianBlur(np.minimum(T,5),(0,0),s/sp)*a for s,a in ((.07,.35),(.2,.22),(.45,.12)))
    M=np.array(J['m']); f=J['f']*W; P=lambda x,y:(lambda p:(W/2+f*p[0]/-p[2],H/2-f*p[1]/-p[2]))(M@np.array([x,y,0,1])); src=np.float32([[0,0],[N,0],[N,N],[0,N]]); dst=np.float32([P(x,y) for x,y in((-V,V),(V,V),(V,-V),(-V,-V))]); a,b=P(-J['RO'],0),P(J['RO'],0); return cv2.warpPerspective(T,cv2.getPerspectiveTransform(src,dst),(W,H),flags=cv2.INTER_AREA),a,b
if __name__=='__main__':
    D=sys.argv[1]; L=lambda n:np.load(f'{D}/{n}.npy').astype(np.float32); on,off,fi,ri=map(L,('on','off','fire','ring')); H,W=on.shape[:2]; F,a,b=plane(D,W,H,np.radians(-58)); gy,gx=np.mgrid[0:H,0:W]; fr=(gy>a[1]+(gx-a[0])*(b[1]-a[1])/(b[0]-a[0]))[...,None].astype(np.float32)
    def comp(l,k):
        bg=np.ones((H,W,3),np.float32)*np.array([.016,.007,.05]); y=bg*(1-ri[...,3:])+ri[...,:3]+F*k; y=y*(1-l[...,3:])+l[...,:3]+fi[...,:3]*k*.35; y=y*(1-ri[...,3:]*fr)+ri[...,:3]*fr+F*fr*k; e=l[...,:3]*l[...,3:]; y+=glow(np.minimum(np.maximum(e-.35,0),4),H)*.5+glow(np.minimum(F*k,5),H)*.3; return (srgb(tone(y))[...,::-1]*255).astype(np.uint8)
    cv2.imwrite(sys.argv[2],np.vstack([comp(on,1),comp(off,0)]))
