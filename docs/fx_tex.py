"""Картинки эффектов (game/assets/fx_*.webp) из готовых симуляций Unity Labs, лицензия CC0, ссылки в docs/credits.md.
Для игры не нужно, оставлено, чтобы можно было пересобрать: python docs/fx_tex.py папка_с_распакованными_архивами куда_положить
Нужны numpy, opencv-python, Pillow. Каналы: красный жар (логарифм), зелёный плотность, синий свет на дыме; *_v.webp поток между кадрами."""
import os, struct, sys
import cv2, numpy as np
from PIL import Image

# читает несжатый EXR (половинная точность, строки)
def read(p):
    b=open(p,'rb').read(); assert b[:4]==b'\x76\x2f\x31\x01'; i=8; A={}
    while b[i]!=0:
        j=b.index(b'\0',i); n=b[i:j].decode(); i=j+1; j=b.index(b'\0',i); t=b[i:j].decode(); i=j+1; s=struct.unpack('<i',b[i:i+4])[0]; i+=4; 
        if t=='chlist': # Unity пишет в заголовок неверную длину списка каналов
            k=i
            while b[k]!=0: k=b.index(b'\0',k)+17
            s=k+1-i
        A[n]=(t,b[i:i+s]); i+=s
    i+=1; comp=A['compression'][1][0]; x0,y0,x1,y1=struct.unpack('<4i',A['dataWindow'][1]); w,h=x1-x0+1,y1-y0+1
    ch=[]; c=A['channels'][1]; k=0
    while c[k]!=0:
        j=c.index(b'\0',k); ch.append((c[k:j].decode(),struct.unpack('<i',c[j+1:j+5])[0])); k=j+17
    print(p.split('/')[-1],w,h,ch,'compression',comp)
    assert comp==0 and all(t==1 for _,t in ch)
    off=np.frombuffer(b,'<u8',h,i); ln=w*2*len(ch); o=np.zeros((h,w,len(ch)),np.float32)
    for y in range(h):
        q=int(off[y]); yy=struct.unpack('<i',b[q:q+4])[0]-y0; r=np.frombuffer(b,'<f2',w*len(ch),q+8).reshape(len(ch),w); o[yy]=r.T
    return {n:o[...,m] for m,(n,_) in enumerate(ch)}

R, O = sys.argv[1], sys.argv[2]
lum=lambda a:.2126*a['R']+.7152*a['G']+.0722*a['B']
def flow(gray,n,S,out):
    # поток от кадра к следующему, в долях клетки
    c=gray.shape[0]/n; F=np.zeros((S,S,2),np.float32); q=S//n; dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); mx=0
    fr=[cv2.resize(gray[int(round(j*c)):int(round((j+1)*c)),int(round(i*c)):int(round((i+1)*c))],(256,256),interpolation=cv2.INTER_AREA) for j in range(n) for i in range(n)]
    for k in range(n*n-1):
        f=dis.calc((fr[k]*255).astype(np.uint8),(fr[k+1]*255).astype(np.uint8),None)
        m=cv2.GaussianBlur((np.maximum(fr[k],fr[k+1])>.02).astype(np.float32),(0,0),3)[...,None]+1e-3
        f=cv2.GaussianBlur(f*m,(0,0),5)/np.maximum(cv2.GaussianBlur(m,(0,0),5)[...,None] if cv2.GaussianBlur(m,(0,0),5).ndim==2 else cv2.GaussianBlur(m,(0,0),5),1e-3)
        f=cv2.resize(f,(q,q),interpolation=cv2.INTER_AREA)/256.
        j,i=divmod(k,n); F[j*q:(j+1)*q,i*q:(i+1)*q]=f; mx=max(mx,np.abs(f).max())
    M=.08; print('поток: наибольший',round(float(mx),3))
    im=np.zeros((q*n,q*n,3),np.float32); im[...,:2]=np.clip(F[:q*n,:q*n]/M*.5+.5,0,1); im[...,2]=.5
    Image.fromarray((im*255+.5).astype(np.uint8)).save(out,lossless=True,method=6)
def fill(x,A,r=7): # за краем продолжаем цвет края, чтобы не было тёмной каймы
    w=cv2.GaussianBlur(A,(0,0),r)+1e-4; return np.where(A>.05,x,cv2.GaussianBlur(x*A,(0,0),r)/w)
def fire(name,out,n,base,lit=None):
    a=read(R+'/'+name); L=np.maximum(lum(a),0); A=np.clip(a['A'],0,1).astype(np.float32)
    red=np.maximum(a['R']-a['B'],0); H=np.clip(np.log2(1+red*8.)/np.log2(1+24*8.),0,1)
    if lit: sh=np.clip(lum(read(R+'/'+lit))/.5,0,1)
    else:
        sh=np.clip(L/base,0,1)**.7; hot=np.clip(red*20,0,1); sh=sh*(1-hot)+hot*np.clip(cv2.GaussianBlur(sh*(1-hot),(0,0),9)/np.maximum(cv2.GaussianBlur(1-hot,(0,0),9),.05),0,1)
    print(name,'shade',np.percentile(sh[(A>.5)],[5,50,95]),'heat',[round(float(H[int(j*H.shape[0]/n):int((j+1)*H.shape[0]/n)].max()),2) for j in range(n)])
    im=np.stack([H,A,fill(sh.astype(np.float32),A)],-1); Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8)).save(out,quality=93,method=6)
    flow(np.clip(H*.6+A*.25+sh*A*.4,0,1).astype(np.float32),n,640,out.replace('.webp','_v.webp'))
def smoke(names,out):
    P=[]
    for f in names:
        a=read(R+'/'+f); A=np.clip(a['A']/.95,0,1).astype(np.float32); s=fill(np.clip(lum(a)/.46,0,1).astype(np.float32),A,4); P.append(np.stack([s,A,A],-1)); print(f,'shade',np.percentile(s[A>.3],[5,50,95]))
    im=np.concatenate(P,1); Image.fromarray((im*255+.5).astype(np.uint8)).save(out,quality=90,method=6)
fire('Explosion02HD/Explosion02HD_5x5.exr',O+'/fx_fire.webp',5,.06)
fire('Explosion01/Explosion01_5x5.exr',O+'/fx_fire2.webp',5,.3,'Explosion01-light-nofire/Explosion01-light-nofire_5x5.exr')
smoke(['WispySmoke03/WispySmoke03_8x8.exr','WispySmoke01/WispySmoke01_8x8.exr'],O+'/fx_smoke.webp')
for f in os.listdir(O): print(f,os.path.getsize(O+'/'+f)//1024,'КБ')
