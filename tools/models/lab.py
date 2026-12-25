# Мастерская: кузова строятся по сечениям, сглаживаются, в них вырезаются арки, сверху ставятся детали
import json,collections,sys
src=open('kit.py').read();exec(src[:src.index('def split(g,e,h)')])
MATS=['paint1','glass','gap','gloss','trim','paint2','chrome','carbon','accent'];MI={m:i for i,m in enumerate(MATS)}
bmat=[bpy.data.materials.new(m) for m in MATS]
def ip(rows,z,k):
  a=np.array([(r[0],r[k]) for r in rows],float);o=np.argsort(a[:,0]);return float(np.interp(z,a[o,0],a[o,1]))
BODY={};HUBS={};SEALS={}
def loft(gname,rows,cab=None,lev=3,cut=(),matf=None,crease=.55,Ra=0,hubs=(),bed=None,edge=.75):
  """rows: z,yb,ws,wm,ym,yh,wh,crown. cab: dict w0,w1,r1,r0 (стойки), yr, wr, bp=[z..] стойки, belt"""
  zs=[r[0] for r in rows]
  if cab:zs+=[cab['w0'],cab['w1'],cab['r1'],cab['r0']]+[b+s for b in cab.get('bp',[]) for s in(.045,-.045)]
  zs=sorted(set(round(z,4) for z in zs),reverse=True);S=[]
  for z in zs:
    yb,ws,wm,ym,yh,wh,cr=[ip(rows,z,k) for k in range(1,8)]
    p=[(0,yb),(ws*.9,yb),(ws,yb+.045),(wm,ym),(wm-.012,ym+(yh-ym)*.62),(wh,yh-.022),(wh-.045,yh)]
    inn=cab and cab['r0']<z<cab['w0']
    if inn:
      yr=cab['yr'](z) if callable(cab['yr']) else cab['yr'];wr=cab['wr'];t=1.
      if z>cab['w1']:t=(cab['w0']-z)/(cab['w0']-cab['w1'])
      elif z<cab['r1']:t=(z-cab['r0'])/(cab['r1']-cab['r0'])
      x7=wh-.075;x8=L(wh-.11,wr+.02,t);x9=L(wh-.16,wr-.035,t);Y=L(yh+.01,yr,t)
      p+=[(x7,yh+.022),(x8,L(yh+.02,yr-.075,t)),(x9,L(yh+.018,yr-.012,t)),(x9*.55,Y+.028*t+cr*(1-t)*.8),(0,Y+.036*t+cr*(1-t))]
    else:p+=[(wh-.075,yh+.006),(wh-.11,yh+cr*.22),(wh-.16,yh+cr*.42),((wh-.16)*.55,yh+cr*.85),(0,yh+cr)]
    S.append(p)
  K=12;V=[];n=len(S)
  for z,p in zip(zs,S):
    for x,y in p:V.append((x,y,z))
    for x,y in p[1:-1]:V.append((-x,y,z))
  M=2*K-2;R=lambda i,j:i*M+j;Lf=lambda i,j:i*M+(j if j in(0,K-1) else K-1+j)
  F=[];mt=[];q=lambda z:cab and cab['r0']-1e-6<=z<=cab['w0']+1e-6
  for i in range(n-1):
    za,zb=zs[i],zs[i+1];zm=(za+zb)/2
    for j in range(K-1):
      m='paint1'
      if j<=1:m='gap' if j==0 else 'trim'
      if cab and cab['r0']<zm<cab['w0']:
        ws_=zm>cab['w1'];rs=zm<cab['r1'];pil=any(abs(zm-b)<.044 for b in cab.get('bp',[]))
        if j==6:m='gloss'
        if j==7:m='gloss' if pil else('glass' if not(rs and cab.get('cp')) else 'paint1')
        if j in(9,10):
          if ws_ or(rs and not cab.get('norw')):m='glass'
          elif cab.get('groof') and not rs:m='gloss'
        if j==8 and cab.get('dark'):m='gloss'
      if matf:m=matf(zm,j) or m
      F.append((R(i,j),R(i,j+1),R(i+1,j+1),R(i+1,j)));mt.append(m);F.append((Lf(i,j+1),Lf(i,j),Lf(i+1,j),Lf(i+1,j+1)));mt.append(m)
  for i,fl in((0,1),(n-1,0)):
    for j in range(K-1):
      f=(R(i,j),Lf(i,j),Lf(i,j+1),R(i,j+1));f=tuple(dict.fromkeys(f));F.append(f if fl else f[::-1]);mt.append('trim' if j<2 else 'paint1')
  F=[f[::-1] for f in F];me=bpy.data.meshes.new('b');me.from_pydata([(v[0],-v[2],v[1]) for v in V],[],F)
  for m in bmat:me.materials.append(m)
  for p_,m in zip(me.polygons,mt):p_.material_index=MI[m];p_.use_smooth=True
  o=bpy.data.objects.new('b',me);bpy.context.collection.objects.link(o)
  cr=me.attributes.new('crease_edge','FLOAT','EDGE')
  key={}
  for i in range(n):
    for j in range(K):
      key[R(i,j)]=(i,j);key[Lf(i,j)]=(i,j)
  for e in me.edges:
    (a,b),(c,d)=key[e.vertices[0]],key[e.vertices[1]];w=0
    if b==d and a!=c:
      if b==2:w=.6
      if b in(5,6):w=crease
      if cab and b in(7,8,9) and cab['r0']<=min(zs[a],zs[c]) and max(zs[a],zs[c])<=cab['w0']:w=.7
    if a==c and cab and any(abs(zs[a]-cab[k])<1e-3 for k in('w0','w1','r1','r0')) and b>=6:w=.62
    if a==c and cab and any(abs(abs(zs[a]-bb)-.045)<1e-3 for bb in cab.get('bp',[])) and b>=6:w=.9
    if a in(0,n-1) and a==c:w=max(w,edge if a else edge)
    cr.data[e.index].value=w
  ms=o.modifiers.new('s','SUBSURF');ms.levels=lev;ms.render_levels=lev
  cs=[]
  def cutter(m2,mat):
    c=bpy.data.objects.new('c',m2);bpy.context.collection.objects.link(c);m2.materials.clear()
    for m in bmat:m2.materials.append(m)
    for p_ in m2.polygons:p_.material_index=MI[mat];p_.use_smooth=True
    bo=o.modifiers.new('x','BOOLEAN');bo.operation='DIFFERENCE';bo.solver='EXACT';bo.object=c
    try:bo.material_mode='TRANSFER'
    except Exception as ex:pass
    c.hide_render=True;cs.append(c)
  for (hx,hy,hz,ra,dep) in hubs:
    for s in(1,-1):
      bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=56,radius1=ra,radius2=ra,depth=dep,matrix=Matrix.Translation((s*hx,-hz,hy))@Matrix.Rotation(math.pi/2,4,'Y'));m2=bpy.data.meshes.new('c');bm.to_mesh(m2);bm.free();cutter(m2,'gap')
  for (c0,sz,mat) in cut:
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation((c0[0],-c0[2],c0[1]))@Matrix.Diagonal((sz[0],sz[2],sz[1],1)));m2=bpy.data.meshes.new('c');bm.to_mesh(m2);bm.free();cutter(m2,mat)
  dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg);m3=bpy.data.meshes.new_from_object(ev);bpy.data.objects.remove(o)
  for c in cs:bpy.data.objects.remove(c)
  m3.set_sharp_from_angle(angle=math.radians(38));objs.append((gname,None,m3))
  # резиновый уплотнитель по границе каждого стекла
  gi=MI['glass'];em={}
  for p_ in m3.polygons:
    vs=p_.vertices[:]
    for k in range(len(vs)):
      e=(vs[k],vs[(k+1)%len(vs)]);e=tuple(sorted(e));em.setdefault(e,[0,0]);em[e][0 if p_.material_index==gi else 1]+=1
  E_=[e for e,c in em.items() if c[0]==1 and c[1]>=1];ad=collections.defaultdict(list)
  for a_,b_ in E_:ad[a_].append(b_);ad[b_].append(a_)
  seen=set();vc=[tuple(v.co) for v in m3.vertices];chains=[]
  for st in sorted(ad,key=lambda q:len(ad[q])==2):
    for nb in ad[st]:
      if (st,nb) in seen:continue
      ch=[st,nb];seen|={(st,nb),(nb,st)}
      while len(ad[ch[-1]])==2:
        nx=[q for q in ad[ch[-1]] if (ch[-1],q) not in seen]
        if not nx:break
        seen|={(ch[-1],nx[0]),(nx[0],ch[-1])};ch.append(nx[0])
      if len(ch)>3:chains.append([(vc[q][0],vc[q][2],-vc[q][1]) for q in ch])
  SEALS[gname]=chains
  P=np.array([v.co[:] for v in m3.vertices]);m3.calc_loop_triangles();T_=np.array([t.vertices[:] for t in m3.loop_triangles]);BODY[gname]=trimesh.Trimesh(np.c_[P[:,0],P[:,2],-P[:,1]],T_,process=False);HUBS[gname]=[h[:4] for h in hubs];return BODY[gname]
def seam(g,pts,d,w=.007,mat='gap',mir=True,off=.0018,n=10):
  """тонкая линия стыка по точкам (в плоскости, перпендикулярной лучу)"""
  d=np.array(d,float);ax=int(np.argmax(abs(d)));P=[]
  for a,b in zip(pts[:-1],pts[1:]):
    for t in np.linspace(0,1,n,endpoint=False):P.append(L(np.array(a,float),np.array(b,float),t))
  P.append(np.array(pts[-1],float));P=np.array(P);T_=np.gradient(P,axis=0);T_/=np.linalg.norm(T_,axis=1)[:,None]+1e-9;N=np.cross(T_,d)
  O=np.vstack([P+N*w/2,P-N*w/2]);O[:,ax]=-d[ax]*6;H=cast(O,d)
  if np.isnan(H).any():
    k=np.isnan(H[:,0]);H[k]=O[k];H[k,ax]=np.interp(np.where(k)[0],np.where(~k)[0],H[~k,ax]) if (~k).any() else 0
  H=H-d*off;m=len(P);F=[(i,i+1,m+i+1,m+i) for i in range(m-1)];mk(g,mat,H,F,0,ang=60)
  if mir:mk(g,mat,H*[-1,1,1],F,0,ang=60)
def tube(g,mat,pts,r,n=10,closed=False,flat=1):
  P=np.array(pts,float);V=[];m=len(P);up=np.array([0,1,0.])
  for i in range(m):
    t=(P[(i+1)%m]-P[i-1]) if closed else P[min(i+1,m-1)]-P[max(i-1,0)];t/=np.linalg.norm(t)+1e-9;a=np.cross(t,up);a=a/np.linalg.norm(a) if np.linalg.norm(a)>.05 else np.array([1.,0,0]);b=np.cross(a,t);rr=r[i] if hasattr(r,'__len__') else r
    for k in range(n):q=2*math.pi*k/n;V.append(P[i]+a*rr*math.cos(q)+b*rr*flat*math.sin(q))
  F=[(i*n+k,((i+1)%m)*n+k,((i+1)%m)*n+(k+1)%n,i*n+(k+1)%n) for i in range(m if closed else m-1) for k in range(n)]
  if not closed:F+=[tuple(range(n)),tuple(range((m-1)*n,m*n))]
  mk(g,mat,V,F,0,ang=50)
def both(f):
  for s in(1,-1):f(s)
def curve(pts,n=24):
  from scipy.interpolate import CubicSpline as CS
  P=np.array(pts,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];return CS(t,P)(np.linspace(0,t[-1],n))
def foil(g,mat,y,z0,c_,half,ang_,sweep=0,arc=0,n=25,th=1.):
  af2=[(0,0),(.04,.055),(.17,.09),(.40,.10),(.67,.085),(.97,.03),(1,.0),(.67,.02),(.33,-.012),(.10,-.034)];V=[];m=len(af2);co,s_=math.cos(ang_),math.sin(ang_)
  for x in np.linspace(-half,half,n):
    t=abs(x)/half
    for a,b in af2:a*=c_;b*=c_*th;V.append((x,y+b*co+a*s_+arc*t*t,z0-a*co+b*s_-sweep*t))
  mk(g,mat,V,[(k*m+j,(k+1)*m+j,(k+1)*m+(j+1)%m,k*m+(j+1)%m) for k in range(n-1) for j in range(m)]+[tuple(range(m)),tuple(range(n*m-1,(n-1)*m-1,-1))],0,ang=50)
def flare(g,mat,hz,hy,ra,w=.05,out=.045,a0=-.25,a1=math.pi+.25,n=30,x0=1):
  """расширитель арки: дуга вокруг колеса, прижатая к кузову"""
  A=np.linspace(a0,a1,n);O=[(3,hy+(ra+w)*math.sin(a),hz+(ra+w)*math.cos(a)) for a in A];H=cast(O,(-1,0,0))[:,0]
  k=np.isnan(H);H[k]=np.interp(np.where(k)[0],np.where(~k)[0],H[~k]) if (~k).any() else x0
  H=np.convolve(np.pad(H,2,'edge'),np.ones(5)/5,'valid')
  V=[]
  for a,x in zip(A,H):
    for rr,dx in((ra-.004,-.10),(ra-.004,out*.85),(ra+w*.35,out),(ra+w,out*.35),(ra+w+.012,-.012)):V.append((x+dx,hy+rr*math.sin(a),hz+rr*math.cos(a)))
  F=[(i*5+j,(i+1)*5+j,(i+1)*5+j+1,i*5+j+1) for i in range(n-1) for j in range(4)]+[tuple(range(5)),tuple(range(n*5-1,n*5-6,-1))]
  mk(g,mat,V,F,.003,2,ang=40);mk(g,mat,np.array(V)*[-1,1,1],F,.003,2,ang=40)
def ell(g,mat,c,r,n=20,m=14,cutf=None):
  V=[];F=[]
  for i in range(m+1):
    t=math.pi*i/m
    for j in range(n):p=2*math.pi*j/n;V.append((c[0]+r[0]*math.sin(t)*math.cos(p),c[1]+r[1]*math.cos(t),c[2]+r[2]*math.sin(t)*math.sin(p)))
  for i in range(m):
    for j in range(n):F.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
  if cutf:F=[f for f in F if cutf(np.mean([V[k] for k in f],0))]
  mk(g,mat,V,F,0,ang=60)
def exhaust(g,x,y,z,r,mat='pipe',ln=.16):
  lathe(g,mat,[(r*.93,z+ln),(r,z+ln-.02),(r,z+.012),(r*.985,z+.003),(r*.95,z),(r*.90,z+.004),(r*.87,z+.02),(r*.84,z+ln-.01)],(x,y,0),'z',32);lathe(g,'gap',[(r*.86,z+.05),(.0005,z+.07)],(x,y,0),'z',20)
def mirror_(g,x,y,z,mat='paint1',s=1.):
  both(lambda k:(box(g,mat,(k*(x+.10*s),y+.04,z),(.17*s,.105*s,.10*s),.03),box(g,'mirror',(k*(x+.10*s),y+.04,z-.052*s),(.145*s,.082*s,.006),.002),tube(g,'trim',[(k*(x-.03),y-.03,z+.02),(k*(x+.05),y,z)],.014)))
def handle(g,z,y,mat='paint1',L_=.17):
  h=cast([(3,y,z+a) for a in(-L_/2,0,L_/2)],(-1,0,0))[:,0];both(lambda s:tube(g,mat,[(s*(h[0]-.005),y,z-L_/2),(s*(h[0]+.026),y,z-L_/2+.02),(s*(h[1]+.030),y,z),(s*(h[2]+.026),y,z+L_/2-.02),(s*(h[2]-.005),y,z+L_/2)],.0105,8))
def cabin(g,zd,ys,xs,dash_y,w,back=.55,roll=False):
  """салон: пол, торпедо, экран, два кресла"""
  ext(g,'trim',[(zd+.42,dash_y-.02),(zd+.02,dash_y+.015),(zd-.09,dash_y-.03),(zd-.10,dash_y-.22),(zd+.30,dash_y-.30)],-w,w,'x',.015)
  for s in xs:
    ext(g,'accent',[(zd-.52,ys+.02),(zd-.55,ys+.14),(zd-1.0,ys+.10),(zd-1.18,ys+.72),(zd-1.28,ys+.72),(zd-1.16,ys-.02)],s-.23,s+.23,'x',.03);box(g,'accent',(s,ys+.80,zd-1.24),(.26,.17,.09),.03)
  if roll:
    zr=zd-1.36;both(lambda s:tube(g,'trim',[(s*w*.93,ys,zr),(s*w*.86,ys+.55,zr),(s*w*.62,ys+.86,zr)],.02));tube(g,'trim',[(-w*.62,ys+.86,zr),(w*.62,ys+.86,zr)],.02);tube(g,'trim',[(-w*.9,ys+.1,zr),(w*.62,ys+.86,zr)],.017)
CFG={}
