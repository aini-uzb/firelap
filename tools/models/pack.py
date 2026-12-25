import pickle,json,base64,numpy as np,cv2
from PIL import Image
T=pickle.load(open('trees.pkl','rb'));S=512
def dec(u):return cv2.imdecode(np.frombuffer(base64.b64decode(u.split(',')[1]),'u1'),-1)
def dil(rgb,a):
  # push-pull fill
  lv=[(rgb*a[...,None],a)]
  while lv[-1][1].shape[0]>1:
    c,w=lv[-1];h=c.shape[0]//2;c=c.reshape(h,2,h,2,3).mean((1,3));w=w.reshape(h,2,h,2).mean((1,3));lv.append((c,w))
  f=lv[-1][0]/max(1e-6,lv[-1][1].max())
  for c,w in lv[-2::-1]:
    f=cv2.resize(f.reshape(c.shape[0]//2,-1,3),(c.shape[1],c.shape[0]),interpolation=cv2.INTER_LINEAR).reshape(c.shape)
    k=np.minimum(1,w*4)[...,None];f=np.where(w[...,None]>1e-4,c/np.maximum(w,1e-4)[...,None],f)*k+f*(1-k)
  return f
A=np.zeros((S*8,S*4,4),'u1');N=np.zeros((S*8,S*4,3),'u1');blob=b'';meta=[]
def put(a):
  global blob
  blob+=b'\0'*(-len(blob)%4);o=len(blob);blob+=a.tobytes();return[o,a.size]
for k,o in enumerate(T):
  for j,(a,n) in enumerate(o['img']):
    a=dec(a).astype('f4')/255;n=dec(n).astype('f4')/255;al=a[...,3]
    f=lambda x:x.reshape(S,2,S,2,-1).mean((1,3))
    pa=f(a[...,:3]*al[...,None]);sa=f(al)[...,0];c=dil(pa/np.maximum(sa,1e-4)[...,None],sa)
    na=n[...,3];pn=f(n[...,:3]*na[...,None]);nn=dil(pn/np.maximum(f(na),1e-4),f(na)[...,0])
    A[k*S:k*S+S,j*S:j*S+S]=np.dstack([c,sa]).clip(0,1)*255;N[k*S:k*S+S,j*S:j*S+S]=nn.clip(0,1)*255
  m=dict(H=o['H'],R=o['R'],tint=o['tint'],bt=o['bt'],lt=o['lt'],bk=o['bk'])
  for q in'BL':
    g=o[q];p=np.array(g['p'],'f4').reshape(-1,3);ps=float(np.abs(p).max());u=np.array(g['u'],'f4').reshape(-1,2);us=float(max(1e-6,np.abs(u).max()))
    pp=np.zeros((len(p),4),'i2');pp[:,:3]=np.round(p/ps*32767);nr=np.array(g['q'],'f4').reshape(-1,3);nn=np.zeros((len(p),4),'i1');nn[:,:3]=np.round(nr.clip(-1,1)*127)
    m[q]=dict(ps=ps,us=us,p=put(pp),n=put(nn),u=put(np.round(u/us*32767).astype('i2')),i=put(np.array(g['i'],'u2')))
  meta.append(m)
json.dump(meta,open('assets/trees.json','w'));open('assets/trees.bin','wb').write(blob)
Image.fromarray(A[...,[2,1,0,3]]).save('assets/imp_a.webp',quality=86,alpha_quality=90,exact=True);Image.fromarray(N[...,::-1]).save('assets/imp_n.webp',quality=80)
import os
L='nm/@dgreenheck/ez-tree/src/lib/assets/'
for n in['oak','ash','aspen','pine']:
  a=np.array(Image.open(L+f'leaves/{n}_color.png').convert('RGBA').resize((512,512),3)).astype('f4')/255
  c=dil(a[...,:3],a[...,3]);Image.fromarray((np.dstack([c,a[...,3]]).clip(0,1)*255).astype('u1')).save(f'assets/leaf_{n}.webp',quality=88,exact=True)
for n in['oak','birch','pine']:Image.open(L+f'bark/{n}_color_1k.jpg').resize((512,512)).save(f'assets/bark_{n}.jpg',quality=82)
P='nm/@dgreenheck/ez-tree/src/app/public/'
for f in['grass.jpg','dirt_color.jpg','dirt_normal.jpg']:print(f,Image.open(P+f).size)
g=Image.open('src_assets/grasslight-big.jpg');print(g.size)
v=Image.new('RGB',(1600,1200),(90,120,160))
im=Image.fromarray(A[...,[2,1,0,3]]).resize((600,1200));v.paste(im,(0,0),im);v.paste(Image.fromarray(N[...,::-1]).resize((300,600)),(600,0))
v.paste(g.resize((500,500)),(900,0));v.paste(Image.open(P+'grass.jpg').resize((500,500)),(900,500));v.paste(Image.open(P+'dirt_color.jpg').resize((300,300)),(600,600))
import struct
b=open(P+'grass.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];G=json.loads(b[20:20+n]);bn=b[28+n:]
for i,q in enumerate(G['images']):
  w=G['bufferViews'][q['bufferView']];o=w.get('byteOffset',0);x=cv2.imdecode(np.frombuffer(bn[o:o+w['byteLength']],'u1'),-1);print(x.shape);cv2.imwrite(f'src_assets/tuft{i}.png',x);x=Image.open(f'src_assets/tuft{i}.png').convert('RGBA').resize((200,200));v.paste(x,(1400,i*200),x)
v.save('v.jpg');print({f:os.path.getsize('assets/'+f)for f in os.listdir('assets')})
