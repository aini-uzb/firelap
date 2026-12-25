import numpy as np,cv2
from scipy.ndimage import gaussian_filter as gf
from scipy.spatial import cKDTree
r=np.random.default_rng(5)
def vor(S,n):
  p=r.random((n,2))*S;q=np.vstack([p+[i*S,j*S]for i in(-1,0,1)for j in(-1,0,1)]);g=np.stack(np.meshgrid(np.arange(S),np.arange(S)),-1).reshape(-1,2)
  d,i=cKDTree(q).query(g,k=2);return d.reshape(S,S,2),(i[:,0]%n).reshape(S,S)
def nrm(h,k):
  dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;l=np.sqrt(dx*dx+dy*dy+1);return np.dstack([-dx/l,dy/l,1/l])*.5+.5
def sv(f,a,q=88):cv2.imwrite('assets/'+f,(a.clip(0,1)*255).astype('u1')[...,::-1] if a.ndim==3 else (a.clip(0,1)*255).astype('u1'),[cv2.IMWRITE_JPEG_QUALITY,q])
S=1024
fb=lambda s:(lambda a:(a-a.mean())/a.std())(gf(r.standard_normal((S,S)),s,mode='wrap'))
d,i=vor(S,26000);e=np.minimum((d[...,1]-d[...,0])/3.2,1);t=r.random(26000);hi=(r.random(26000))
stone=np.where(t<.10,1.55,np.where(t<.35,.72,1.0))*(0.86+.28*hi)
h=e**.6*(.55+.45*hi)[i];c=.40*stone[i]*(.42+.58*e)*(1+.05*fb(30)+.05*fb(2))
col=np.dstack([c*1.02,c,c*.97]);sv('asphalt.jpg',col,84);sv('asphalt_n.jpg',nrm(gf(h,.7,mode='wrap'),1.5)[...,:],84)
d,i=vor(S,3800);e=np.minimum((d[...,1]-d[...,0])/9,1);hi=r.random(3800);c=(.34+.42*hi)[i]*(.25+.75*e**.7)*(1+.04*fb(1.2));tn=r.random(3800)[i]
sv('gravel.jpg',np.dstack([c*(1.08+.08*tn),c*(1+.02*tn),c*(.86-.04*tn)]),82)
g=cv2.resize(cv2.imread('src_assets/grasslight-big.jpg'),(1024,1024),interpolation=cv2.INTER_AREA);cv2.imwrite('assets/grass.jpg',g,[cv2.IMWRITE_JPEG_QUALITY,84]);print('grass mean',(g.mean((0,1))[::-1]/255)**2.2)
S=256;n=np.dstack([.5+.17*(fb(s)) for s in(2,6,14)]);sv('noise.png',n)
# дым
S=256;y,x=np.mgrid[-1:1:256j,-1:1:256j];R=np.hypot(x,y);f=.5+.22*fb(14)+.13*fb(6)+.07*fb(3);a=(np.clip(1-R,0,1)**.8*1.5*f.clip(0,1.3)).clip(0,1)*np.clip((1-R)*4,0,1)
cv2.imwrite('assets/smoke.png',np.dstack([np.full((S,S,3),255,'u1'),(a*255).astype('u1')]))
cv2.imwrite('assets/tuft.png',cv2.imread('src_assets/tuft0.png',-1))
# небо
H=cv2.imread('src_assets/spruit_sunrise_1k.hdr',-1);l=gf(H.max(2),3);yy,xx=np.unravel_index(l.argmax(),l.shape);u=xx/H.shape[1];print('sun u',u,'elev',(0.5-yy/H.shape[0])*180,'max',H.max(),'med',np.median(H),'horizon',H[250,:].mean(0)[::-1])
az=np.array([.78,.62]);tu=np.arctan2(az[1],az[0])/(2*np.pi)+.5;H=np.roll(H,int((tu-u)*H.shape[1]),1);H=np.minimum(H,40)
cv2.imwrite('assets/env.hdr',cv2.resize(H,(512,256),interpolation=cv2.INTER_AREA))
J=cv2.imread('src_assets/spruit_sunrise_4k.hdr.jpg');J=np.roll(J,int((tu-u)*J.shape[1]),1);
hh=J.shape[0];ww=J.shape[1];j2=J.astype('f4')
a,bb=[int(ww*((v-u+tu)%1)) for v in(.665,.965)];print('range',a,bb)
idx=np.arange(a,bb) if a<bb else np.r_[np.arange(a,ww),np.arange(0,bb)]
top=int(hh*.0);bot=int(hh*.5);bl=gf(j2[:bot],(10,30,0),mode=('nearest','wrap','nearest'));t=np.linspace(0,1,len(idx))[None,:,None];L_=bl[:,(idx[0]-10)%ww][:,None];R_=bl[:,(idx[-1]+10)%ww][:,None]
f=L_*(1-t)+R_*t;kk=int(hh*(.5-6/180));e_=np.clip((np.arange(bot)-kk)/(bot-kk),0,1)[:,None,None];f=np.where(e_>0,f[kk][None]*(1-e_)+(f[kk][None]*.45+np.array([176,190,196])*.55)*e_,f);m=np.clip((bot-np.arange(bot))/6,0,1)[:,None,None]*np.clip(np.minimum(t,1-t)*12,0,1);cv2.imwrite('skyr.jpg',np.hstack([J[int(hh*.3):int(hh*.55),idx]])[::2,::2]);J[:bot,idx]=(j2[:bot,idx]*(1-m)+f*m+r.normal(0,.6,(bot,len(idx),1))).clip(0,255).astype('u1')
cv2.imwrite('assets/sky.jpg',J[:int(J.shape[0]*.56)],[cv2.IMWRITE_JPEG_QUALITY,88])
b=J.shape[0];q=J.astype('f4').copy();hz=q[int(b*.475):int(b*.495)].mean(0);q[int(b*.485):]=hz;q=cv2.resize(q,(128,64),interpolation=cv2.INTER_AREA);q=gf(q,(1.2,3,0),mode=('nearest','wrap','nearest'));cv2.imwrite('assets/fog.png',q.clip(0,255).astype('u1'))
