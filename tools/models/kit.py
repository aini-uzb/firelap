import bpy,bmesh,numpy as np,trimesh,math
from mathutils import Vector,Matrix
bpy.ops.wm.read_factory_settings(use_empty=True)
B=trimesh.load('body.ply',process=False)
objs=[]
def mk(name,mat,V,F,bev=0,seg=2,smooth=True,ang=32,sub=0):
  me=bpy.data.meshes.new(name);me.from_pydata([(v[0],-v[2],v[1]) for v in V],[],[tuple(int(i) for i in f) for f in F]);me.validate();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
  bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
  if sub:m=o.modifiers.new('s','SUBSURF');m.levels=sub
  if bev:m=o.modifiers.new('b','BEVEL');m.width=bev;m.segments=seg;m.limit_method='ANGLE';m.angle_limit=math.radians(ang)
  if smooth:
    for p in me.polygons:p.use_smooth=True
  dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg);m2=bpy.data.meshes.new_from_object(ev);bpy.data.objects.remove(o)
  if smooth:m2.set_sharp_from_angle(angle=math.radians(ang))
  objs.append((name,mat,m2));return m2
def box(g,mat,c,s,bev=.006,rot=None,taper=None):
  V=[];
  for x in(-.5,.5):
    for y in(-.5,.5):
      for z in(-.5,.5):
        v=np.array([x*s[0],y*s[1],z*s[2]]);
        if taper is not None and z<0:v[:2]*=taper
        if rot is not None:v=np.array(rot@Vector(v))
        V.append(v+np.array(c))
  F=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)];return mk(g,mat,V,F,bev)
def ext(g,mat,poly,d0,d1,ax,bev=.004,seg=2,f=None):
  # poly: 2D точки, вытягивание вдоль ax ('x': poly=(z,y); 'z': poly=(x,y); 'y': poly=(x,z))
  P=lambda p,d:{'x':(d,p[1],p[0]),'z':(p[0],p[1],d),'y':(p[0],d,p[1])}[ax]
  n=len(poly);V=[P(p,d0) for p in poly]+[P(p,d1) for p in poly]
  if f:V=[f(v) for v in V]
  F=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)];return mk(g,mat,V,F,bev,seg)
def lathe(g,mat,prof,c=(0,0,0),ax='x',n=64,sy=1,ang=32,closed=False):
  V=[];m=len(prof)
  for i in range(n):
    a=2*math.pi*i/n
    for (r,t) in prof:
      p=(t,r*math.cos(a),r*math.sin(a)) if ax=='x' else (r*math.cos(a),r*math.sin(a)*sy,t);V.append(np.add(p,c))
  F=[(i*m+j,((i+1)%n)*m+j,((i+1)%n)*m+(j+1)%m,i*m+(j+1)%m) for i in range(n) for j in range(m if closed else m-1)];return mk(g,mat,V,F,0,ang=ang)
def cast(o,d):
  l,r,_=B.ray.intersects_location(np.array(o,float),np.tile(np.array(d,float),(len(o),1)),multiple_hits=False);out=np.full((len(o),3),np.nan);out[r]=l;return out
def patch(g,mat,fn,nu,nv,d,off=.006,thick=.02,mir=True,sgn=None):
  # fn(u,v)->начало луча; тонкая накладка по форме кузова
  O=[fn(i/nu,j/nv) for i in range(nu+1) for j in range(nv+1)];H=cast(O,d);d=np.array(d,float);A=np.array(O,float);ax=int(np.argmax(np.abs(d)))
  bad=np.isnan(H[:,0])
  if bad.any():
    ok=~bad
    if ok.sum()<4:print('patch miss',g,mat);return
    from scipy.interpolate import NearestNDInterpolator as NI
    ot=[k for k in range(3) if k!=ax];H[bad]=A[bad];H[bad,ax]=NI(A[ok][:,ot],H[ok,ax])(A[bad][:,ot])
  # сгладить глубину
  D=H[:,ax].reshape(nu+1,nv+1)
  for _ in range(2):
    E=np.pad(D,1,mode='edge');S=(E[1:-1,1:-1]*2+E[:-2,1:-1]+E[2:,1:-1]+E[1:-1,:-2]+E[1:-1,2:])/6;D[1:-1,1:-1]=S[1:-1,1:-1]
  H[:,ax]=D.ravel();V0=H-d*off;V1=H+d*thick;n=len(H);I=lambda i,j:i*(nv+1)+j
  F=[(I(i,j),I(i+1,j),I(i+1,j+1),I(i,j+1)) for i in range(nu) for j in range(nv)]
  rim=[I(i,0) for i in range(nu+1)]+[I(nu,j) for j in range(1,nv+1)]+[I(i,nv) for i in range(nu-1,-1,-1)]+[I(0,j) for j in range(nv-1,0,-1)]
  F+=[(rim[k],rim[(k+1)%len(rim)],rim[(k+1)%len(rim)]+n,rim[k]+n) for k in range(len(rim))]
  V=np.vstack([V0,V1])
  mk(g,mat,V,F,.004 if off>.004 else 0,2,ang=40)
  if mir:mk(g,mat,V*[-1,1,1],F,.004 if off>.004 else 0,2,ang=40)
def mir(fn):
  for s in(1,-1):fn(s)
L=lambda a,b,t:a+(b-a)*t
def quad(a,b,c,d):return lambda u,v:tuple(np.array(L(L(np.array(a,float),np.array(b,float),u),L(np.array(d,float),np.array(c,float),u),v)))
def split(g,e,h):
  xs=np.linspace(-1.02,1.02,41);zf=cast([(x,.16,5) for x in xs],(0,0,-1))[:,2];zf=np.where(np.isnan(zf),2.05,zf);V=[]
  for x,z in zip(xs,zf):
    for a in((z-.35,.085),(z+e,.080),(z+e+.006,.080+h),(z-.05,.102+h)):V.append((x,a[1],a[0]))
  n=len(xs);mk(g,'carbon',V,[(k*4+j,(k+1)*4+j,(k+1)*4+(j+1)%4,k*4+(j+1)%4) for k in range(n-1) for j in range(4)]+[(0,1,2,3),(n*4-1,n*4-2,n*4-3,n*4-4)],.002)
SRC=open('kit_src.txt').read()
# ===== В: гиперкар. Кузов вытянут и приплюснут, детали свои
def ss(a,b,x):
  t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def deform(V):
  V=np.array(V,float);x,y,z=V[:,0].copy(),V[:,1].copy(),V[:,2].copy()
  top=ss(.72,.86,y);X=x*(1-.17*top*ss(-.1,-1.5,z));X=X*(1+.045*np.exp(-((z+1.45)/.55)**2)*ss(.35,.6,y)*(1-top))*(1-.055*np.exp(-((z+.15)/.62)**2)*(1-ss(.62,.80,y))*ss(.12,.3,y))
  Y=np.where(y>.78,.78+(y-.78)*.80,y);Y=Y-np.maximum(0,y-.28)*.17*ss(1.35,2.4,z)
  Z=z-.34*ss(1.80,2.12,-z)+.17*ss(1.95,2.42,z)*(1-.25*np.abs(x));return np.c_[X,Y,Z]
B=B.copy();B.vertices=deform(B.vertices);B=trimesh.Trimesh(B.vertices,B.faces,process=False)
def part(a,b=None):
  t=SRC[SRC.index(a):];return t[:t.index(b)] if b else t
G='C'
exec(part('# ручки дверей','# передняя решётка'));exec(part('# пороги','# сплиттер'))
split('CF',.055,.010)
# нос: низкий широкий зев с вертикальными рёбрами, тонкие ходовые огни
patch(G,'gloss',lambda u,v:(L(-.93,.93,u)*(1-.07*v),L(.145,.345,v)+.05*abs(2*u-1)**2,4),56,12,(0,0,-1),off=.004,thick=.03,mir=False)
for k in range(17):
  x=-.80+k*.10;patch(G,'gap',lambda u,v,x=x:((x-.034+.068*u)*(1-.05*v),L(.165,.325,v)+.05*(x/.93)**2,4),3,8,(0,0,-1),off=.0075,thick=.004,mir=False)
patch(G,'head',lambda u,v:(L(.50,.97,u),.415+.05*u+.011*v,4),22,2,(0,0,-1),off=.007,thick=.004)
# жалюзи над колёсами
for z0,n in((1.80,6),(-1.12,6)):
  for k in range(n):patch(G,'gap',lambda u,v,k=k,z0=z0:(L(.78,.99,u),3,z0-k*.085-.045*v-.035*u),10,3,(0,-1,0),off=.0035,thick=.006)
# широкие прорези на капоте
for s in(1,-1):patch(G,'gloss',lambda u,v,s=s:(s*L(.10+.10*v,.50,u),3,L(1.86,1.36,v)),14,12,(0,-1,0),off=.003,thick=.01,mir=False)
for k in range(4):patch(G,'gap',lambda u,v,k=k:(L(.17+.02*k,.47,u),3,1.79-k*.10-.055*v),14,3,(0,-1,0),off=.0065,thick=.006)
# корма
_l=open("lab.py").read();exec(_l[_l.index("def tube("):_l.index("def both(")])
zq=lambda x,y:float(np.nan_to_num(cast([(x,y,-5)],(0,0,1))[0,2],nan=-2.2))
# задняя панель разбита на уровни: губа в цвет кузова, утопленная полоса света, соты по бокам, титановый блок труб, бампер, диффузор
patch(G,'gloss',lambda u,v:(L(-.95,.95,u),L(.40,.75,v)-.02*(2*u-1)**2,-5),64,16,(0,0,1),off=-.012,thick=.04,mir=False)
patch(G,'paint1',lambda u,v:(L(-.965,.965,u),L(.722,.785,v)-.028*(2*u-1)**2,-5),64,5,(0,0,1),off=.034,thick=.06,mir=False)
patch(G,'gloss',lambda u,v:(L(-.93,.93,u),L(.655,.712,v)-.026*(2*u-1)**2,-5),64,4,(0,0,1),off=.012,thick=.03,mir=False)
# свет: тонкая сплошная линия и наклонные лепестки
patch(G,'brake',lambda u,v:(L(-.915,.915,u),L(.660,.671,v)-.026*(2*u-1)**2,-5),64,2,(0,0,1),off=.026,thick=.01,mir=False)
for k in range(13):patch(G,'brake',lambda u,v,k=k:(.34+k*.0445+.026*u+.016*(1-v),L(.681,.706,v)-.026*(.34+k*.0445)**2/.86,-5),2,3,(0,0,1),off=.020,thick=.010)
# соты
hx=[]
for s in(1,-1):
  x0,x1,y0,y1=.315,.885,.445,.622;patch(G,'gap',lambda u,v,s=s:(s*L(x0,x1,u),L(y0,y1,v),-5),40,14,(0,0,1),off=.014,thick=.004,mir=False)
  r=.030;w=r*math.sqrt(3)/2;ny=int((y1-y0)/(1.5*r))+2;nx=int((x1-x0)/(2*w))+2;E=set()
  for a in range(ny):
    for b in range(nx):
      cx=x0+b*2*w+(w if a%2 else 0);cy=y0+a*1.5*r;C=[(round(cx+r*math.sin(q*math.pi/3),3),round(cy+r*math.cos(q*math.pi/3),3)) for q in range(6)]
      for q in range(6):
        p,t=C[q],C[(q+1)%6]
        if all(x0-.004<=c[0]<=x1+.004 and y0-.004<=c[1]<=y1+.004 for c in(p,t)):E.add(tuple(sorted((p,t))))
  Z={}
  for e in E:
    for c in e:
      if c not in Z:Z[c]=zq(s*c[0],c[1])-.034
  for p,t in sorted(E):hx.append(((s*p[0],p[1],Z[p]),(s*t[0],t[1],Z[t])))
V=[];F=[]
for a,b in hx:
  a=np.array(a);b=np.array(b);d=(b-a)/np.linalg.norm(b-a);n=np.array([-d[1],d[0],0])*.0042;k=len(V);V+=[a-n,a+n,b+n,b-n,a-n+[0,0,.022],a+n+[0,0,.022],b+n+[0,0,.022],b-n+[0,0,.022]];F+=[(k,k+1,k+2,k+3),(k,k+4,k+5,k+1),(k+3,k+2,k+6,k+7)]
mk(G,'gloss',[tuple(v) for v in V],F,0,ang=30)
# рёбра в цвет кузова вокруг сот
for s in(1,-1):
  P=[(.300,.436),(.900,.446),(.915,.626),(.318,.634)];pts=[]
  for k in range(4):
    a,b=P[k],P[(k+1)%4]
    for t in np.linspace(0,1,9)[:-1]:x,y=L(a[0],b[0],t),L(a[1],b[1],t);pts.append((s*x,y,zq(s*x,y)-.028))
  tube(G,'paint1',pts,.0135,8,closed=True,flat=1.3)
zr=float(np.nanmin(cast([(0,.5,-5),(.1,.5,-5)],(0,0,1))[:,2]))
def pipeC(x,y,r):
  z0=zr+.10;z1=zr-.115
  lathe(G,'pipe',[(r*.93,z0),(r,z0-.03),(r,z1+.030),(r*1.035,z1+.014),(r*1.03,z1+.002),(r*.98,z1-.003),(r*.91,z1+.004),(r*.86,z1+.03),(r*.84,z0-.02)],(x,y,0),'z',56)
  lathe(G,'gap',[(r*.86,z1+.075),(.0005,z1+.11)],(x,y,0),'z',28);lathe(G,'chrome',[(r*1.06,zr-.030),(r*1.17,zr-.040),(r*1.17,zr-.058),(r*1.05,zr-.064)],(x,y,0),'z',48)
patch(G,'carbon',lambda u,v:(L(-.285,.285,u)*(1-.16*abs(2*v-1)**2.4),L(.440,.660,v),-5),36,14,(0,0,1),off=.034,thick=.05,mir=False)
P=[(-.255,.448),(.255,.448),(.283,.55),(.255,.652),(-.255,.652),(-.283,.55)];tube(G,'chrome',[(L(P[k][0],P[(k+1)%6][0],t),L(P[k][1],P[(k+1)%6][1],t),zr-.040) for k in range(6) for t in np.linspace(0,1,6)[:-1]],.0075,8,closed=True)
for s in(1,-1):pipeC(.108*s,.55,.082)
# бампер в цвет кузова с карманами, стоп-сигнал посередине
patch(G,'carbon',lambda u,v:(L(-.80,.80,u)*(1-.1*v),L(.235,.43,v),-5),44,10,(0,0,1),off=.004,thick=.03,mir=False)
for s in(1,-1):
  patch(G,'paint1',lambda u,v,s=s:(s*(L(.44,.955,u)-.10*(1-v)*(1-u)),L(.285+.05*u,.428,v),-5),18,7,(0,0,1),off=.050,thick=.07,mir=False)
  patch(G,'gap',lambda u,v,s=s:(s*L(.60,.86,u),L(.335+.02*u,.392,v),-5),10,4,(0,0,1),off=.056,thick=.004,mir=False)
  for k in range(3):patch(G,'trim',lambda u,v,s=s,k=k:(s*L(.61,.85,u),.342+k*.019+.012*u+.006*v,-5),9,1,(0,0,1),off=.062,thick=.004,mir=False)
box(G,'gloss',(0,.335,zr-.022),(.62,.145,.05),.012);box(G,'brake',(0,.225,zr-.075),(.055,.085,.02),.006)
# диффузор: крутой подъём, шесть изогнутых рёбер, боковые стенки
ext(G,'carbon',[(-1.60,.085),(-1.90,.110),(-2.16,.175),(-2.38,.236),(-2.50,.282),(-2.505,.266),(-2.39,.218),(-2.17,.157),(-1.91,.092),(-1.60,.070)],-.88,.88,'x',.003)
for x in(-.70,-.44,-.18,.18,.44,.70):ext(G,'carbon',[(-1.72,.085),(-2.05,.140),(-2.38,.232),(-2.50,.276),(-2.53,.250),(-2.48,.145),(-2.36,.105),(-2.05,.075)],x-.0065,x+.0065,'x',.002)
for s in(1,-1):ext(G,'carbon',[(-1.70,.075),(-2.10,.17),(-2.38,.265),(-2.49,.300),(-2.53,.285),(-2.48,.115),(-2.30,.075)],s*.875,s*.888,'x',.003);ext(G,'accent',[(-2.500,.288),(-2.516,.282),(-2.516,.272),(-2.500,.276)],s*.02,s*.86,'x',.001)
# воздухозаборник на крыше переходит в плавник
V=[];P_=((.10,.13,.085),(.02,.135,.098),(-.30,.12,.082),(-.75,.075,.055),(-1.25,.03,.02))
for z,w,h in P_:
  yb=cast([(0,3,z)],(0,-1,0))[0,1]
  for a in np.linspace(0,math.pi,13):V.append((w*math.cos(a),yb-.012+(h+.012)*math.sin(a)**.6,z))
F=[(k*13+j,(k+1)*13+j,(k+1)*13+j+1,k*13+j+1) for k in range(len(P_)-1) for j in range(12)];mk(G,'paint1',V,F,0,ang=50);y0=cast([(0,3,.10)],(0,-1,0))[0,1]
ext(G,'gap',[(.115*math.cos(a),y0-.004+.074*math.sin(a)**.6) for a in np.linspace(0,math.pi,17)],.086,.092,'z',0)
yf=lambda z:float(cast([(0,3,z)],(0,-1,0))[0,1])
bot=[(z,yf(z)-.02) for z in np.linspace(-.55,-2.10,12)]
ext(G,'carbon',bot+[(-2.30,yf(-2.10)+.05),(-2.33,yf(-2.10)+.21),(-1.95,yf(-1.95)+.235),(-1.30,yf(-1.30)+.155),(-.75,yf(-.75)+.075)],-.007,.007,'x',.003)
G='CR'
# низкое двухэтажное крыло
def wing2(y,z0,c_,half,mat,ang_):
  af2=[(0,0),(.04,.055),(.17,.09),(.40,.10),(.67,.085),(.97,.03),(1,.0),(.67,.02),(.33,-.012),(.10,-.034)];xs=np.linspace(-half,half,31);V=[];m=len(af2);c,s_=math.cos(ang_),math.sin(ang_)
  for x in xs:
    t=abs(x)/half
    for a,b in af2:a*=c_;b*=c_;V.append((x,y+b*c+a*s_-.05*t**3,z0-a*c+b*s_+.05*t**2))
  n=len(xs);mk(G,mat,V,[(k*m+j,(k+1)*m+j,(k+1)*m+(j+1)%m,k*m+(j+1)%m) for k in range(n-1) for j in range(m)]+[tuple(range(m)),tuple(range(n*m-1,(n-1)*m-1,-1))],0,ang=50)
G='Cw';wing2(1.075,-2.06,.27,.94,'carbon',.13);wing2(1.150,-2.27,.13,.94,'paint1',.38);G='CR'
for s in(1,-1):
  yd=float(cast([(.90*s,3,-1.95)],(0,-1,0))[0,1])
  ext(G,'carbon',[(-1.86,yd-.03),(-2.02,1.09),(-2.22,1.205),(-2.42,1.215),(-2.44,1.10),(-2.34,.90),(-2.16,yd-.06)],s*.948,s*.962,'x',.003)
  ym=float(cast([(.36*s,3,-1.98)],(0,-1,0))[0,1]);ext(G,'carbon',[(-1.88,ym-.03),(-2.08,1.085),(-2.24,1.09),(-2.12,ym-.05)],s*.355,s*.369,'x',.003)
# ===== колёса (ось x, наружу +x)
W=.142;R=.362;r0=.262
prof=[(r0-.006,-W*.80),(r0+.012,-W*.90),(.300,-W*1.0),(.332,-W*.985),(.350,-W*.90),(.3585,-W*.78),(R-.0008,-W*.62)]
gr=[(-.62,-.56),(-.24,-.16),(.16,.24),(.56,.62)]
pr=prof[:-1]+[(R-.001,-W*.70)]
for a,b in gr:pr+=[(R,W*a-.001),(R-.008,W*a+.002),(R-.008,W*b-.002),(R,W*b+.001)]
pr+=[(R-.001,W*.70),(.3585,W*.78),(.350,W*.90),(.332,W*.985),(.300,W*1.0),(r0+.014,W*.92),(r0-.006,W*.84)]
G='wheel';lathe(G,'tyre',pr,n=72,ang=28)
lathe(G,'rimlip',[(r0-.012,-W*.86),(r0+.004,-W*.88),(r0+.004,-W*.80),(r0-.020,-W*.70),(r0-.030,0),(r0-.024,W*.55),(r0-.016,W*.80),(r0+.006,W*.86),(r0+.008,W*.93),(r0-.004,W*.95),(r0-.014,W*.88),(r0-.022,W*.70),(r0-.036,W*.45),(r0-.040,0),(r0-.034,-W*.7)],n=72,closed=True)
def spoke(g,mat,a0,a1,w0,w1,xh,n=9,th=.030):
  V=[]
  for k in range(n+1):
    t=k/n;r=L(.040,r0-.022,t);a=L(a0,a1,t**1.2);x=xh+(.055+.0)*(t**2.0)+.012*math.sin(t*3.14);w=L(w0,w1,t)*(1-.28*math.sin(math.pi*t));tt=th*(1-.25*t)
    er=np.array([0,math.cos(a),math.sin(a)]);et=np.array([0,-math.sin(a),math.cos(a)])
    for (p,q_) in((-.5,-1),(-.36,0),(.36,0),(.5,-1)):V.append(er*r+et*(p*w)+np.array([x+q_*tt,0,0]))
  F=[(k*4+j,(k+1)*4+j,(k+1)*4+(j+1)%4,k*4+(j+1)%4) for k in range(n) for j in range(4)]+[(0,1,2,3),(n*4+3,n*4+2,n*4+1,n*4)];mk(g,mat,V,F,.0028,2,ang=30)
for k in range(10):
  a=2*math.pi*k/10;d=.115 if k%2 else -.115;spoke('spA','rim',a,a+d,.034,.026,.052)
for k in range(5):
  a=2*math.pi*k/5
  for s in(1,-1):spoke('spB','rim',a+s*.10,a+s*.29,.040,.034,.055)
  spoke('spB','rim2',a+.628,a+.628,.030,.022,.044)
for k in range(9):
  a=2*math.pi*k/9;spoke('spC','rim',a,a+.20,.052,.118,.060,th=.020);spoke('spC','rim2',a+.35,a+.55,.018,.030,.046)
for k in range(5):
  a=2*math.pi*k/5;spoke('spM','rim',a,a,.085,.105,.050,th=.034);spoke('spM','rim2',a+.628,a+.628,.03,.05,.034)
for k in range(8):
  a=2*math.pi*k/8;spoke('spT','rim2',a,a,.075,.085,.046,th=.040);b=a+math.pi/8;lathe('spT','chrome',[(.010,.112),(.010,.128),(.0005,.130)],(0,(r0-.012)*math.cos(b),(r0-.012)*math.sin(b)),n=6)
def rod(g,m,p,q,r):
  p=np.array(p,float);q=np.array(q,float);t=(q-p)/np.linalg.norm(q-p);a=np.cross(t,[1,0,0]);a/=np.linalg.norm(a);b=np.cross(t,a);V=[c+a*r*math.cos(w)+b*r*math.sin(w) for c in(p,q) for w in np.linspace(0,2*math.pi,5)[:-1]];mk(g,m,V,[(i,(i+1)%4,4+(i+1)%4,4+i) for i in range(4)],0)
for k in range(40):
  a=2*math.pi*k/40;d=.42 if k%2 else -.42;x=.066 if k%4<2 else .020;rod('spW','rim',(x,.045*math.cos(a),.045*math.sin(a)),(.045,(r0-.020)*math.cos(a+d),(r0-.020)*math.sin(a+d)),.0034)
lathe('spW','rim',[(.046,.01),(.046,.078),(.034,.092),(.0005,.092)],n=28)
for s_ in(0,math.pi):rod('spW','rim',(.095,.0,.0),(.095,.062*math.cos(s_),.062*math.sin(s_)),.011)
for g in('spA','spB','spC','spM','spT'):lathe(g,'rim',[(.066,.012),(.066,.046),(.060,.054),(.044,.058),(.040,.052)],n=40)
lathe('spA','nut',[(.040,.040),(.040,.074),(.035,.080),(.022,.080),(.020,.070),(.0005,.070)],n=6,ang=20)
lathe('spM','rim2',[(.040,.048),(.036,.064),(.0005,.066)],n=28)
lathe('spT','rim2',[(.052,.045),(.052,.085),(.044,.095),(.0005,.095)],n=28)
lathe('spC','nut',[(.043,.040),(.043,.070),(.036,.080),(.020,.080),(.018,.068),(.0005,.068)],n=6,ang=20)
lathe('spB','rim2',[(.040,.050),(.036,.062),(.022,.066),(.0005,.066)],n=32)
for k in range(5):
  a=2*math.pi*(k+.5)/5;lathe('spB','nut',[(.0085,.045),(.0085,.0605),(.006,.063),(.0005,.063)],(0,.054*math.cos(a),.054*math.sin(a)),n=6)
G='disc';lathe(G,'disc',[(.105,-.030),(.196,-.030),(.198,-.027),(.198,-.006),(.196,-.003),(.105,-.003)],n=60);lathe(G,'gloss',[(.106,-.002),(.100,.006),(.070,.010),(.0005,.010)],n=36)
for k in range(24):
  for j,rr in enumerate((.125,.147,.170,.186)):
    a=2*math.pi*(k+j*.27)/24;V=[(-.0022,rr*math.cos(a)+.0042*math.cos(b),rr*math.sin(a)+.0042*math.sin(b)) for b in np.linspace(0,2*math.pi,7)[:-1]];mk(G,'gap',V,[tuple(range(6))],0,smooth=False)
V=[];n=12
for k in range(n+1):
  a=L(-.55,.55,k/n);er=np.array([0,math.sin(a),-math.cos(a)])
  b=1 if 0<k<n else .75
  for (r,x) in((.112,-.052),(.112,.024),(.150,.036*b),(.196,.034*b),(.212,.020),(.212,-.052)):V.append(er*r+np.array([x,0,0]))
F=[(k*6+j,(k+1)*6+j,(k+1)*6+(j+1)%6,k*6+(j+1)%6) for k in range(n) for j in range(6)]+[tuple(range(6)),tuple(range(n*6+5,n*6-1,-1))];mk('caliper','caliper',V,F,.004,2)
# ===== водитель: начало координат в бёдрах, вперёд +z
exec(open('lab.py').read().split("def tube(")[1].join(["def tube(",""]).split("def exhaust(")[0]) if False else None
_l=open('lab.py').read();exec(_l[_l.index("def tube("):_l.index("def foil(")]);exec(_l[_l.index("def ell("):_l.index("def exhaust(")])
D='drv'
ell(D,'suit',(0,.10,.0),(.175,.13,.15));ell(D,'suit',(0,.30,-.05),(.19,.24,.125));ell(D,'suit',(0,.47,-.06),(.205,.10,.105));tube(D,'suit',[(0,.50,-.055),(0,.60,-.045)],.062)
both(lambda s:(ell(D,'suit',(s*.205,.47,-.05),(.075,.08,.08)),tube('arm','suit',curve([(s*.215,.46,-.04),(s*.26,.30,.10),(s*.215,.29,.27),(s*.150,.36,.40)],14),np.linspace(.060,.040,14),12),ell('arm','glove',(s*.145,.375,.42),(.042,.05,.045),12,8),tube(D,'suit',curve([(s*.09,.08,.04),(s*.12,.20,.32),(s*.11,.02,.62)],12),np.linspace(.085,.055,12),12),tube(D,'belt',[(s*.085,.17,.105),(s*.095,.36,.072),(s*.105,.50,.03),(s*.10,.545,-.05)],.022,6,flat=.4)))
tube(D,'belt',[(-.16,.13,.10),(.16,.13,.10)],.022,6,flat=.5);ext(D,'carbonx',[(.045,.52),(.02,.60),(-.10,.62),(-.12,.52)],-.12,.12,'x',.012)
H_='hlm'
# шлем: скорлупа, вырез под глаза, стекло внутри выреза, подбородок, спойлер и воздухозаборники
eye=lambda p:p[2]>.030 and .668<p[1]<.768 and abs(p[0])<.121
ell(H_,'helmet',(0,.705,-.035),(.130,.142,.158),48,34,cutf=lambda p:not eye(p) and p[1]>.600)
ell(H_,'visor',(0,.705,-.035),(.1285,.1405,.1565),48,34,cutf=lambda p:p[2]>.010 and .655<p[1]<.782)
ell(H_,'helmet',(0,.632,.030),(.104,.046,.112),40,20)
ell(H_,'visor',(0,.628,.112),(.045,.013,.034),18,10)
ell(H_,'stripe',(0,.705,-.035),(.1312,.1434,.1594),48,34,cutf=lambda p:abs(p[0])<.030 and (p[1]>.772 or p[2]<-.05) and p[1]>.61)
ell(H_,'stripe',(0,.632,.030),(.1052,.0470,.1132),40,20,cutf=lambda p:.055<abs(p[0])<.085 and p[2]>.04)
ext(H_,'helmet',[(-.150,.800),(-.215,.812),(-.225,.800),(-.175,.752)],-.062,.062,'x',.006)
both(lambda s:(ell(H_,'visor',(s*.128,.718,.012),(.010,.026,.026),14,10),ell(H_,'visor',(s*.052,.832,.030),(.017,.008,.030),12,8)))
ell(H_,'belt',(0,.600,-.030),(.082,.030,.088),24,10)
W_='stw';a_=np.linspace(0,2*math.pi,33)[:-1];tube(W_,'trim',[(.165*math.cos(t),.165*math.sin(t),0) for t in a_],.0155,8,closed=True);both(lambda s:tube(W_,'chrome',[(s*.03,0,.01),(s*.155,.01,0)],.011,6));tube(W_,'chrome',[(0,-.03,.01),(0,-.155,0)],.011,6);lathe(W_,'trim',[(.0005,-.012),(.04,-.010),(.046,.02),(.03,.05)],(0,0,0),'z',24)
# ----- сборка
import json,collections
gr=collections.defaultdict(lambda:[[],[],0])
for g,mat,m in objs:
  m.calc_loop_triangles();cn=m.corner_normals;P=np.zeros(len(m.vertices)*3);m.vertices.foreach_get('co',P);P=P.reshape(-1,3)
  for t in m.loop_triangles:
    pass
  L_=np.array([t.loops[:] for t in m.loop_triangles]).ravel();li=np.zeros(len(m.loops),int);m.loops.foreach_get('vertex_index',li);N=np.zeros(len(m.loops)*3);cn.foreach_get('vector',N);N=N.reshape(-1,3)
  p=P[li[L_]];nn=N[L_];q=lambda a:np.c_[a[:,0],a[:,2],-a[:,1]];gr[g+'_'+mat][0].append(q(p));gr[g+'_'+mat][1].append(q(nn))
out={}
for k,(p,n,_) in gr.items():
  a=np.round(np.hstack([np.vstack(p),np.vstack(n)]),5);u,i=np.unique(a,axis=0,return_inverse=True);out[k]=dict(p=u[:,:3].ravel().tolist(),n=u[:,3:].ravel().tolist(),i=i.ravel().tolist());print(k,len(i)//3)
json.dump(out,open('kit.json','w'));print('ok',sum(len(v['i'])for v in out.values())//3)
