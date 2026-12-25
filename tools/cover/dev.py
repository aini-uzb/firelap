"""Проявка: свечение, блики фар, тон, цвет, виньетка"""
import numpy as np,cv2,sys,json
def srgb(x): x=np.clip(x,0,1); return np.where(x<=.0031308,x*12.92,1.055*x**(1/2.4)-.055)
def tone(x,e=1.):
    m=x.max(-1,keepdims=True)+1e-6; t=1-np.exp(-m*e); w=np.clip((m*e-1.6)/9,0,1)**.8; return x/m*t*(1-w)+t*w
def blur(x,s):
    k=max(1,int(s/6)); y=cv2.resize(x,(max(2,x.shape[1]//k),max(2,x.shape[0]//k)),interpolation=cv2.INTER_AREA) if k>1 else x; y=cv2.GaussianBlur(y,(0,0),s/k); return cv2.resize(y,(x.shape[1],x.shape[0]),interpolation=cv2.INTER_CUBIC) if k>1 else y
def bloom(x,K=((.003,.22),(.010,.14),(.03,.10),(.09,.07)),lim=14): H=x.shape[0]; b=np.minimum(np.maximum(x-.55,0),lim); return sum(blur(b,s*H)*k for s,k in K)
if __name__=='__main__':
    a=np.load(sys.argv[1]).astype(np.float32); x=a+bloom(a); y=srgb(tone(x,1.25)); cv2.imwrite(sys.argv[2],(y[...,::-1]*255).astype(np.uint8)); print(a.mean((0,1)),np.percentile(a.max(-1),[5,50,90,99]))
