# сборка обычных машин: салон, колёса, мотор, детали, ступени подробности (вызывается из civ.py)
import bmesh
M.update(skin=26,shirt=27,mesh=28); PAL.update(skin=(.45,.28,.2,0,.6),shirt=(.05,.07,.14,0,.8))
PT.update(beamf=19,beamr=20,drv=21,sign=22)
CLEAR=('glass','lens','redlens'); LAMP=('refl','head','lens','drl','turn','white','tail','redlens')
RN=np.random.RandomState(5)
def sph_dirs(n):
    i=np.arange(n)+.5; y=1-2*i/n; r=np.sqrt(1-y*y); a=i*2.399963; return np.stack([np.cos(a)*r,y,np.sin(a)*r],1)
# ---- простые тела
def bmt(bm):
    bmesh.ops.triangulate(bm,faces=bm.faces); r=np.array([[v.co[:] for v in f.verts] for f in bm.faces]); bm.free(); return r
def rbox(c,s,b=.03,seg=2,rx=0,ry=0,rz=0,taper=None):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); S_=np.array(s)
    for v in bm.verts:
        q=np.array(v.co)*S_
        if taper: q[0]*=1-taper*(.5+q[1]/S_[1])
        v.co=q
    if b: bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(b,min(s)*.45),segments=seg,affect='EDGES',profile=.5)
    from mathutils import Euler
    e=Euler((rx,ry,rz)).to_matrix()
    for v in bm.verts: v.co=e@v.co+Vector(c)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return bmt(bm)
def cyl(a,b,r,seg=12,r2=None):
    a,b=Vector(a),Vector(b); d=b-a; bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=d.length); q=d.to_track_quat('Z','Y')
    for v in bm.verts: v.co=q@v.co+(a+b)/2
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return bmt(bm)
def ball(c,s,u=12,v=8):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=u,v_segments=v,radius=1)
    for q in bm.verts: q.co=Vector((q.co.x*s[0]+c[0],q.co.z*s[1]+c[1],q.co.y*s[2]+c[2]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return bmt(bm)
def pipe(P,r,seg=8): return np.concatenate([cyl(P[i],P[i+1],r,seg) for i in range(len(P)-1)])
def lathe(pr,x0,z0,y0,sx,seg):
    # pr: (x вдоль оси, радиус); колесо вокруг оси x
    a=np.linspace(0,2*np.pi,seg+1); p=np.array(pr); P=np.stack([np.stack([np.full(len(a),x0+sx*x),y0+r*np.cos(a),z0+r*np.sin(a)],1) for x,r in p]); O=[]; UV=[]
    for i in range(len(p)-1):
        for j in range(seg):
            q=[P[i,j],P[i+1,j],P[i+1,j+1],P[i,j+1]]; u=[(j/seg,i/(len(p)-1)),(j/seg,(i+1)/(len(p)-1)),((j+1)/seg,(i+1)/(len(p)-1)),((j+1)/seg,i/(len(p)-1))]
            for t in ((0,1,2),(0,2,3)):
                w=t if sx>0 else t[::-1]; O.append([q[k] for k in w]); UV.append([u[k] for k in w])
    return np.array(O),np.array(UV)
def tyre(x0,x1,z,R,r0,s,seg,fine):
    m=(x0+x1)/2; h=(x1-x0)/2; H=R-r0
    pr=[(-.7,r0-.012),(-.86,r0+.05*H),(-1,r0+.45*H),(-.97,r0+.74*H),(-.84,R-.05*H)]
    if fine:
        pr+=[(-.72,R)]
        for g in (-.42,0,.42): pr+=[(g-.07,R),(g-.05,R-.008),(g+.05,R-.008),(g+.07,R)]
        pr+=[(.72,R)]
    else: pr+=[(-.7,R),(.7,R)]
    pr+=[(.84,R-.05*H),(.97,r0+.74*H),(1,r0+.45*H),(.86,r0+.05*H),(.7,r0-.012)]
    return lathe([(a*h,b) for a,b in pr],s*m,z,R,s,seg)
# ---- сетка: сварить, вывернуть наружу, убрать невидимое, проредить, сгладить
def weld(T_,w=.0006):
    V=T_.reshape(-1,3); q,ix=np.unique((V/w).round().astype('i8'),axis=0,return_inverse=True); F=ix.reshape(-1,3); ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]); F=F[ok]
    k=np.sort(F,1); _,u=np.unique(k,axis=0,return_index=True); return q*w,F[np.sort(u)]
def comp(F,n):
    p=np.arange(n)
    while True:
        m=p[F].min(1); o=p.copy(); np.minimum.at(p,F.ravel(),np.repeat(m,3)); p=p[p]
        if (p==o).all(): return p[F[:,0]]
def mesh(V,F):
    me=bpy.data.meshes.new('m'); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.astype('f4').ravel()); me.loops.add(len(F)*3); me.loops.foreach_set('vertex_index',F.astype('i4').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,len(F)*3,3,dtype='i4')); me.update(calc_edges=True); me.validate(); return me
def arr(me):
    V=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',V); me.calc_loop_triangles(); F=np.empty(len(me.loop_triangles)*3,'i4'); me.loop_triangles.foreach_get('vertices',F); return V.reshape(-1,3).astype(float),F.reshape(-1,3)
def even(V,F):
    me=mesh(V,F); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); r=arr(me); bpy.data.meshes.remove(me); return r
def dec(V,F,n):
    if len(F)<=n or n<=0: return V,F
    me=mesh(V,F); o=bpy.data.objects.new('d',me); bpy.context.scene.collection.objects.link(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=n/len(F); m.use_collapse_triangulate=True
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q=e.to_mesh(); r=arr(q); e.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return r
def wn(me):
    # нормали с учётом площади граней: большие ровные панели не идут волнами
    o=bpy.data.objects.new('w',me); bpy.context.scene.collection.objects.link(o); m=o.modifiers.new('w','WEIGHTED_NORMAL'); m.keep_sharp=True; m.mode='FACE_AREA'; m.weight=60; r=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return r
def smooth(V,F,ang):
    me=mesh(V,F); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.set_sharp_from_angle(angle=math.radians(ang)); me=wn(me) if ang<30 else me; n=len(me.loops); N=np.empty(n*3,'f4'); me.corner_normals.foreach_get('vector',N); li=np.empty(n,'i4'); me.loops.foreach_get('vertex_index',li)
    P=arr(me)[0][li].reshape(-1,3,3); N=N.reshape(-1,3,3).astype(float); bpy.data.meshes.remove(me); return P,N
def tree(L):
    V=[];F=[];n=0
    for v,f in L: V.append(v); F.append(f+n); n+=len(v)
    V=np.concatenate(V); F=np.concatenate(F); return BVHTree.FromPolygons(V.tolist(),F.tolist(),epsilon=0)
DR=sph_dirs(26); DV=[Vector(d) for d in DR]
def seen(bv,V,F):
    c=V[F].mean(1); n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); a=np.linalg.norm(n,axis=1); n=n/np.maximum(a,1e-12)[:,None]; S=n@DR.T; f=np.zeros((len(F),2)); rc=bv.ray_cast
    for i in range(len(F)):
        for j in range(26):
            s=S[i,j]
            if abs(s)<.12: continue
            k=0 if s>0 else 1
            if f[i,k]>=4: continue
            o=c[i]+n[i]*(.0025 if s>0 else -.0025)
            if rc(o,DV[j])[0] is None: f[i,k]+=1
    return f,a
def clip(P,N,pl):
    # разрезать треугольники плоскостью: внутри a*x+b*y+c*z>=d
    n=np.array(pl[:3],float); s=P@n-pl[3]; i=(s>=-1e-6).all(1); o=(s<1e-6).all(1)&~i; m=~i&~o; A=[[P[i],N[i]]]; B=[[P[o],N[o]]]; Ip=[];In=[];Op=[];On=[]
    for p,q,t in zip(P[m],N[m],s[m]):
        X=[[],[]];Y=[[],[]]
        for k in range(3):
            j=(k+1)%3; z=0 if t[k]>=0 else 1; X[z].append(p[k]); Y[z].append(q[k])
            if (t[k]>=0)!=(t[j]>=0):
                f=t[k]/(t[k]-t[j]); a=p[k]+(p[j]-p[k])*f; b=q[k]+(q[j]-q[k])*f
                for z in (0,1): X[z].append(a); Y[z].append(b)
        for z,(U,W) in enumerate(((Ip,In),(Op,On))):
            for k in range(1,len(X[z])-1): U.append([X[z][0],X[z][k],X[z][k+1]]); W.append([Y[z][0],Y[z][k],Y[z][k+1]])
    if Ip: A.append([np.array(Ip),np.array(In)])
    if Op: B.append([np.array(Op),np.array(On)])
    return [np.concatenate([a[k] for a in A]) for k in (0,1)],[np.concatenate([b[k] for b in B]) for k in (0,1)]
def region(P,N,pls):
    outP,outN=[],[]
    for pl in pls:
        (P,N),(p,q)=clip(P,N,pl); outP.append(p); outN.append(q)
    return (P,N),(np.concatenate(outP),np.concatenate(outN))
# ---- настройка видов: y низа капота и бамперов, зеркала, номера, что достроить
G={
 'S':dict(hood=('c',(-.85,.85,.70,1.02,.95,2.3)),fb=.68,rb=.60,trunk=[(-1,0,0,-.6),(1,0,0,-.6),(0,1,0,.60),(0,0,-1,2.0)],mir=(.80,.92,1.16,.35,.80),pf=.44,pr=.70,eng=(1.05,2.05)),
 'R':dict(drv=(.36,.07,.01),hood=('c',(-.85,.85,.70,1.08,1.05,2.2)),fb=.64,rb=.60,trunk=('c',(-.7,.7,.65,1.25,-2.1,-1.65)),mir=(.80,.92,1.2,.45,.85),pf=.42,pr=.86,eng=(1.15,1.95)),
 'T':dict(drv=(.37,.08,.15),hood=('c',(-.85,.85,.88,1.28,.98,2.15)),fb=.80,rb=.66,trunk=('c',(-.75,.75,.65,1.3,-2.3,-1.9)),mir=(.80,1.02,1.36,.25,.80),pf=.60,pr=.88,eng=(1.1,1.95),side=1),
 'V':dict(drv=(.49,.97,.62),hood=('c',(-.92,.92,.90,1.45,1.8,2.8)),fb=.74,rb=.52,trunk=('c',(-.02,.9,.45,2.55,-3.1,-2.8)),mir=(.97,1.0,2.0,.9,1.75),pf=.50,pr=.62,eng=(1.95,2.6)),
 'M':dict(hood=[(-1,0,0,-.74),(1,0,0,-.74),(0,1,0,.66),(0,0,1,.92),(0,0,-1,-2.24)],fb=.60,rb=.58,trunk=[(-1,0,0,-.60),(1,0,0,-.60),(0,1,0,.60),(0,0,-1,2.02)],mir=(.80,.92,1.18,.30,.75),pf=.40,pr=.76,eng=(1.0,2.05),cabin=1),
 'K':dict(hood=[(-1,0,0,-.72),(1,0,0,-.72),(0,1,0,.70),(0,0,1,1.02),(0,0,-1,-2.36)],fb=.52,rb=.50,trunk=[(-1,0,0,-.66),(1,0,0,-.66),(0,1,0,.66),(0,0,-1,2.1)],mir=(.79,.92,1.16,.45,.80),pf=0,pr=0,eng=(1.15,2.1),cabin=1),
 'P':dict(drv=(.33,.55,.25),hood=('c',(-.9,.9,1.1,1.4,1.15,2.2)),fb=.74,rb=.66,trunk=[(-1,0,0,-.78),(1,0,0,-.78),(0,1,0,.70),(0,0,-1,2.72)],mir=(.88,1.05,1.65,.40,1.5),pf=.62,pr=.80,eng=(1.25,2.1)),
 'B':dict(hood=None,fb=.62,rb=0,trunk=None,mir=(1.28,1.4,2.9,4.5,6.6),pf=.50,pr=.92,eng=None),
}
BUD=dict(paint=15000,blk=8000,rim=7000,gloss=4500,chrome=4500,cab=5000,seat=4200,cab2=1500,disc=1200,refl=2600,mesh=2600,under=1500,cal=700,tail=900,redlens=900,lens=700,glass=1500,drl=800,head=700,white=500,turn=400,mir=100,paint2=900,engine=900)
BK=dict(V=dict(paint=21000,blk=9000),M=dict(rim=5600,gloss=3600,chrome=3000,mesh=1600),K=dict(chrome=6500,paint=13000,gloss=5000,rim=5600))
def interior(I,g,O):
    # салон для машин, у которых его нет: пол, сиденья, панель, руль, двери изнутри
    A=[]; w=.78; add=lambda m,t:A.append((m,t)); z0=g.get('zc',.10)
    add('cab',rbox((0,.30,-.45),(1.52,.08,2.5),.02,1)); add('cab',rbox((0,.44,z0+.72),(1.5,.30,.10),.03,1,rx=-.5))
    for s in (1,-1): add('cab',rbox((s*w,.60,-.35),(.07,.56,2.2),.03,2)); add('seat',rbox((s*(w-.045),.66,-.35),(.03,.16,1.9),.015,2))
    D_=g.get('zd',.62); add('cab',rbox((0,.80,D_),(1.46,.20,.40),.07,3)); add('cab',rbox((.38,.89,D_-.10),(.42,.10,.22),.04,3)); add('gloss',rbox((0,.84,D_-.215),(.30,.15,.02),.01,2)); add('cab',rbox((0,.52,z0-.05),(.26,.34,1.05),.05,2)); add('chrome',rbox((0,.70,z0+.02),(.07,.05,.12),.02,2))
    c=Vector((.38,.80,D_-.34)); R=.185
    for k in range(18):
        a,b=k/18*2*math.pi,(k+1)/18*2*math.pi; f=lambda t:(c.x+math.cos(t)*R,c.y+math.sin(t)*R*.92,c.z+math.sin(t)*R*.40); add('cab',cyl(f(a),f(b),.016,6))
    add('cab',rbox(c[:],(.15,.11,.05),.02,2,rx=-.4)); add('cab',rbox(c[:],(.34,.035,.03),.012,1,rx=-.4))
    def seat(x,z,W=.50):
        add('seat',rbox((x,.50,z),(W,.17,.52),.06,3,rx=-.08)); add('seat',rbox((x,.80,z-.33),(W,.62,.15),.065,3,rx=.22)); add('seat',rbox((x+W*.40,.80,z-.29),(.10,.52,.16),.045,2,rx=.22)); add('seat',rbox((x-W*.40,.80,z-.29),(.10,.52,.16),.045,2,rx=.22)); add('seat',rbox((x,1.16,z-.425),(.26,.17,.10),.045,3,rx=.12)); add('chrome',cyl((x-.06,1.04,z-.40),(x-.06,1.12,z-.42),.007,6)); add('chrome',cyl((x+.06,1.04,z-.40),(x+.06,1.12,z-.42),.007,6))
    for s in (1,-1): seat(s*.38,z0-.05)
    zr=g.get('zs',-.98); add('seat',rbox((0,.50,zr),(1.32,.18,.54),.06,3)); add('seat',rbox((0,.80,zr-.33),(1.32,.60,.16),.07,3,rx=.28))
    for x in (-.42,0,.42): add('seat',rbox((x,1.13,zr-.44),(.25,.14,.09),.04,3,rx=.12))
    add('cab',rbox((0,.93,zr-.72),(1.3,.03,.5),.01,1))
    for m,t in A: O.append((m,'cabin',t,40))
def driver(g,O):
    x,z,y=g.get('drv',(.38,.02,0)); a=lambda m,t:O.append((m,'drv',t,50))
    a('skin',ball((x,1.20+y,z-.16),(.082,.115,.10))); a('cab',ball((x,1.235+y,z-.18),(.09,.10,.105))); a('skin',cyl((x,1.02+y,z-.19),(x,1.12+y,z-.17),.05,8)); a('shirt',rbox((x,.83+y,z-.20),(.40,.46,.22),.09,3,rx=.16,taper=-.1)); a('shirt',ball((x-.20,.99+y,z-.20),(.075,.075,.08))); a('shirt',ball((x+.20,.99+y,z-.20),(.075,.075,.08)))
    for s in (1,-1): a('shirt',cyl((x+s*.215,.97+y,z-.18),(x+s*.24,.76+y,z+.02),.048,8,.04)); a('skin',cyl((x+s*.24,.76+y,z+.02),(x+s*.15,.88+y,z+.24),.038,8,.03)); a('skin',ball((x+s*.15,.89+y,z+.26),(.04,.04,.05),8,6))
    for s in (1,-1): a('cab',cyl((x+s*.10,.62+y,z-.05),(x+s*.12,.62+y,z+.34),.075,8,.06))
def engine(g,bv,bb,O):
    z0,z1=g['eng']; top=lambda z:min([h[0].y for x in(-.45,0,.45) for h in[bv.ray_cast(Vector((x,3,z)),Vector((0,-1,0)))] if h[0]] or [.8]); a=lambda m,t,s=40:O.append((m,'eng',t,s)); zm=(z0+z1)/2; h=lambda z:top(z)-.075
    W=.60; a('under',rbox((0,.40,zm),(1.36,.04,z1-z0+.1),.01,1)); a('under',rbox((0,.60,z0-.02),(1.36,.5,.03),.01,1))
    for s in (1,-1): a('blk',rbox((s*.68,.58,zm),(.04,.34,z1-z0),.01,1)); a('engine',cyl((s*.56,.52,z0+.18),(s*.56,h(z0+.18)-.02,z0+.18),.085,14)); a('chrome',cyl((s*.56,h(z0+.18)-.02,z0+.18),(s*.56,h(z0+.18),z0+.18),.03,10))
    y=h(zm)-.06; a('engine',rbox((.02,y-.16,zm-.02),(.62,.30,.46),.04,2)); a('gloss',rbox((.02,y+.005,zm-.02),(.56,.06,.38),.028,3))
    for x in (-.17,-.055,.06,.175): a('blk',rbox((x+.02,y+.045,zm-.02),(.05,.025,.30),.01,2)); a('cal',cyl((x+.02,y+.03,zm+.15),(x+.02,y+.08,zm+.15),.014,8))
    yb=h(z0+.40)-.08; a('blk',rbox((-.47,yb-.10,z0+.42),(.24,.19,.17),.012,1)); a('cal',cyl((-.53,yb,z0+.42),(-.53,yb+.02,z0+.42),.012,8)); a('chrome',cyl((-.41,yb,z0+.42),(-.41,yb+.02,z0+.42),.012,8)); a('white',rbox((.48,yb-.08,z0+.43),(.17,.17,.20),.05,3)); a('blk',cyl((.48,yb,z0+.43),(.48,yb+.025,z0+.43),.032,12))
    yf=h(z1-.05); a('blk',rbox((-.44,yf-.12,z1-.18),(.30,.18,.26),.04,2)); a('gloss',pipe([(-.30,yf-.08,z1-.2),(-.18,yf-.05,z1-.28),(-.06,y,zm+.2)],.045,10)); a('blk',rbox((0,yf-.02,z1),(1.30,.05,.07),.015,2)); a('blk',pipe([(.24,y-.05,zm+.2),(.33,yf-.10,z1-.12),(.36,yf-.13,z1-.02)],.024,8))
def beams(g,I,bb,O):
    zf=bb[1][2]; zr=bb[0][2]; yb=(g['fb']+.24)/2; a=lambda p,m,t,s=40:O.append((m,p,t,s)); H=max(.3,g['fb']-.22)
    a('beamf','under',rbox((0,.24+H/2,zf-.36),(1.42,H,.03),.01,1)); a('beamf','engine',rbox((0,yb,zf-.21),(1.24,.11,.05),.012,2)); a('beamf','blk',rbox((0,yb+.07,zf-.31),(1.0,H*.8,.035),.006,1))
    for i in range(11): a('beamf','disc',rbox((0,yb+.07-H*.36+i*H*.072,zf-.288),(.94,.006,.01),0,1))
    for s in (1,-1): a('beamf','engine',rbox((s*.48,yb,zf-.29),(.09,.10,.18),.01,1)); a('beamf','under',rbox((s*.60,yb+.02,zf-.44),(.20,H*.7,.16),.03,1))
    if g['rb']:
        yr=(g['rb']+.24)/2; h=max(.25,g['rb']-.22); a('beamr','under',rbox((0,.24+h/2,zr+.34),(1.40,h,.03),.01,1)); a('beamr','engine',rbox((0,yr,zr+.21),(1.2,.10,.05),.012,2)); [a('beamr','engine',rbox((s*.46,yr,zr+.28),(.08,.09,.14),.01,1)) for s in (1,-1)]; a('beamr','blk',cyl((-.5,.30,zr+.42),(.5,.30,zr+.42),.09,12))
def sideglass(K,V0):
    # боковые стёкла внедорожника: лист под рамками дверей
    O=[]
    for s in (1,-1):
        ys=np.linspace(.98,1.60,6); zs=np.linspace(-1.62,.86,15); X=lambda y,z:s*(.835-.02-(max(0,y-1.0)**1.25)*.42-max(0,abs(z+.2)-.8)*.06)
        P=[[np.array([X(y,z),y,z]) for z in zs] for y in ys]
        for i in range(5):
            for j in range(14):
                q=[P[i][j],P[i][j+1],P[i+1][j+1],P[i+1][j]]; c=sum(q)/4
                if c[1]>1.0+(.86-c[2])*.62 or c[1]>1.58 or c[1]>1.0+(c[2]+1.72)*1.6: continue
                O+= [[q[0],q[1],q[2]],[q[0],q[2],q[3]]]
    return np.array(O)
def build(K):
    import time; t0=time.time(); clear(); Z=np.load(f'{D}c_{K}.npz'); I=json.load(open(f'{D}c_{K}.json')); g=G[K]; bb=I['bb']; L={}
    dz=(I['zf']+I['zr'])/2; I['zf']-=dz; I['zr']-=dz; bb[0][2]-=dz; bb[1][2]-=dz # здесь ноль между осями, в игре ноль в середине кузова
    for k in Z.files:
        T_=Z[k]-[0,0,dz]
        if k=='tire': tire=T_; continue
        for fn in FIX.get(K,{}).get(k,[]): T_=T_[~np.array([fn(q) for q in T_.mean(1)],bool)]
        for n,b in DROPC.get(K,[]):
            if n==k:
                V,F=weld(T_,.0005); c=comp(F,len(V)); P0=V[F]; z=np.zeros(len(F),bool)
                for u in np.unique(c):
                    q=P0[c==u].reshape(-1,3); a,e=q.min(0),q.max(0)
                    if a[0]>=b[0] and e[0]<=b[1] and a[1]>=b[2] and e[1]<=b[3] and a[2]>=b[4] and e[2]<=b[5]: z|=c==u
                print('  убрано значков',k,int(z.sum())); T_=P0[~z]
        if len(T_): L[k]=T_
    if K=='T': L['glass']=np.concatenate([L['glass'],sideglass(K,None)])
    if K=='B': # у автобуса диск и шина одним куском: оставляем только диск
        c=tire.mean(1); z=np.where(c[:,2]>0,I['zf'],I['zr']); r=np.hypot(c[:,1]-I['Rf'],c[:,2]-z); L['rim']=tire[r<I['Rf']*.60]
    W={}
    for k,T_ in L.items():
        V,F=weld(T_); n=dict(mesh=9000,rim=26000).get(k,60000)
        if len(F)>n: V,F=dec(V,F,n)
        W[k]=even(V,F)
    if 'cal' in W: # гайки и колпачок в середине колеса крутятся вместе с диском
        V,F=W['cal']; c=V[F].mean(1); q=np.minimum(np.hypot(c[:,1]-I['Rf'],c[:,2]-I['zf']),np.hypot(c[:,1]-I['Rr'],c[:,2]-I['zr']))<.10
        if q.any(): a,b=W['rim']; W['rim']=(np.concatenate([a,V]),np.concatenate([b,F[q]+len(a)])); W['cal']=(V,F[~q])
        if not len(W['cal'][1]): del W['cal']
    # радиус диска
    rm=W['rim'][0]; side=[]
    for nm in 'fr':
        q=rm[(np.abs(rm[:,2]-I['z'+nm])<I['R'+nm])&(rm[:,1]<I['R'+nm]*2)&(np.abs(rm[:,0])>I['x'+nm][0]-.05)]; rr=np.hypot(q[:,1]-I['R'+nm],q[:,2]-I['z'+nm]); I['r'+nm]=float(min(np.percentile(rr,99.5),I['R'+nm]*.78))
    TY=[]
    for nm in 'fr':
        for s in (1,-1):
            for x0,x1 in ([I['x'+nm]] if K!='B' or nm=='f' else [(.60,.86),(.92,1.187)]): TY.append((nm,s,x0,x1))
    ty=[tyre(x0,x1,I['z'+nm],I['R'+nm],I['r'+nm],s,40,True) for nm,s,x0,x1 in TY]
    bv=tree([weld(t[0]) for t in ty]+[W[k] for k in W if k not in CLEAR]); st={}
    for k in list(W):
        V,F=W[k]; f,a=seen(bv,V,F); v=f.sum(1)>0
        hv=np.zeros(len(V),bool); hv[F[v].ravel()]=True; keep=hv[F].any(1) if k not in('cab','seat','under','blk','mesh') else v
        c=comp(F,len(V)); u,ci=np.unique(c,return_inverse=True); sg=(f[:,0]-f[:,1]); s=np.bincount(ci,sg*a); q=np.where(sg!=0,sg,0)*np.sqrt(a)
        # какой стороной грань наружу: своё мнение и соседей, а если никто не видел, то всей детали
        for _ in range(3): vv=np.bincount(F.ravel(),np.repeat(q,3),len(V)); q=.5*q+.5*vv[F].mean(1)
        fl=np.where(np.abs(q)>1e-9,q,s[ci])<0; F=F.copy(); F[fl]=F[fl][:,::-1]; n0=len(F); F=F[keep]
        if len(F): W[k]=(V,F); st[k]=(n0,len(F))
        else: del W[k]
    print(K,'видно',st,round(time.time()-t0),'с',flush=True)
    # треугольники с нормалями
    S=[]; O=[]
    def put(P,N,mat,part,uv=None):
        if len(P): S.append((P,N,np.full(len(P),M[mat]),np.full(len(P),PT[part]),np.zeros((len(P),3,2)) if uv is None else uv))
    zF=I['zf']+I['Rf']+.075; zR=I['zr']-I['Rr']-.075; mi=g['mir']; hb=g['hood']; tb=g['trunk']
    for k,(V,F) in W.items():
        cc=None
        if k=='paint':
            c=comp(F,len(V)); P0=V[F]; cc={}
            for u in np.unique(c): q=P0[c==u].reshape(-1,3); cc[u]=(q.min(0),q.max(0))
            inb=lambda u,b:cc[u][0][0]>=b[0] and cc[u][1][0]<=b[1] and cc[u][0][1]>=b[2] and cc[u][1][1]<=b[3] and cc[u][0][2]>=b[4] and cc[u][1][2]<=b[5]; tot=len(F); GR=[]
            hs={u for u in cc if hb and hb[0]=='c' and inb(u,hb[1])}; ts={u for u in cc if tb and tb[0]=='c' and inb(u,tb[1])}; sel=np.array([1 if u in hs else 2 if u in ts else 0 for u in c]); GR=[('hood',F[sel==1]),('trunk',F[sel==2]),(None,F[sel==0])]; print('  капот',len(hs),'багажник',len(ts))
        else: GR=[(None,F)]; tot=len(F)
        for part,f in GR:
            if not len(f): continue
            v,f=dec(V,f,int(BK.get(K,{}).get(k,BUD.get(k,800))*len(f)/tot)); P,N=smooth(v,f,28 if k in('paint','gloss','glass') else 55 if k in('rim','disc','cal','mesh','seat','cab','refl') else 42)
            if part: put(P,N,k,part); continue
            c=P.mean(1)
            if k in('rim','disc'):
                w=np.zeros(len(P),int)
                for q,nm in ((1,'f'),(2,'r')): w[(np.hypot(c[:,1]-I['R'+nm],c[:,2]-I['z'+nm])<I['R'+nm]*.97)&(np.abs(c[:,0])>I['x'+nm][0]-.12)]=q
                put(P[w==1],N[w==1],k,'wf'); put(P[w==2],N[w==2],k,'wr'); put(P[w==0],N[w==0],k,'body'); continue
            m=(np.abs(c[:,0])>mi[0])&(c[:,1]>mi[1])&(c[:,1]<mi[2])&(c[:,2]>mi[3])&(c[:,2]<mi[4])&(k not in('cab','seat','glass'))
            for s,nm in ((1,'mirl'),(-1,'mirr')): z=m&(c[:,0]*s>0); put(P[z],N[z],k,nm)
            P,N,c=P[~m],N[~m],c[~m]
            if k=='glass':
                fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); fn/=np.maximum(np.linalg.norm(fn,axis=1),1e-9)[:,None]; a=np.where(np.abs(fn[:,0])>.72,np.where(c[:,0]>0,11,12),np.where(c[:,2]>g.get('zg',-.2),9,10)); a[(np.abs(c[:,0])>.80)&(np.abs(fn[:,0])>.45)]=np.where(c[(np.abs(c[:,0])>.80)&(np.abs(fn[:,0])>.45)][:,0]>0,11,12)
                for q in (9,10,11,12): put(P[a==q],N[a==q],k,[n for n,x in PT.items() if x==q][0])
                continue
            if k in('cab','cab2','seat'): put(P,N,k,'cabin'); continue
            if k in('under','cal','engine'): put(P,N,k,'body'); continue
            (p,n),(P,N)=region(P,N,[(0,0,1,zF),(0,-1,0,-g['fb'])]); put(p,n,k,'fbump')
            if g['rb']: (p,n),(P,N)=region(P,N,[(0,0,-1,-zR),(0,-1,0,-g['rb'])]); put(p,n,k,'rbump')
            if k in LAMP:
                c=P.mean(1); z=c[:,2]>0
                for q,nm in ((z&(c[:,0]>0),'lfl'),(z&(c[:,0]<=0),'lfr'),(~z&(c[:,0]>0),'lrl'),(~z&(c[:,0]<=0),'lrr')): put(P[q],N[q],k,nm)
                continue
            if k=='paint' and hb and hb[0]!='c': (p,n),(P,N)=region(P,N,hb); up=n.mean(1)[:,1]>.3; put(p[up],n[up],k,'hood'); P=np.concatenate([P,p[~up]]); N=np.concatenate([N,n[~up]])
            if k=='paint' and tb and tb[0]!='c': (p,n),(P,N)=region(P,N,tb); put(p,n,k,'trunk')
            put(P,N,k,'body')
    if g.get('cabin'): interior(I,g,O)
    if K in 'M': # тормозные диски проще: у модели они в сотнях дырок
        for nm in 'fr':
            for s in (1,-1): P,_=lathe([(-.014,.07),(-.014,I['r'+nm]*.80),(.014,I['r'+nm]*.80),(.014,.10),(.05,.095),(.05,.0)],s*(I['x'+nm][0]+.09),I['z'+nm],I['R'+nm],s,28); O.append(('disc','w'+nm,P,30))
    if K!='B': driver(g,O)
    bvb=tree([W[k] for k in W if k in('paint','blk','gloss')])
    if g['eng']: engine(g,bvb,bb,O)
    if K!='B': beams(g,I,bb,O)
    for m,p,t,a in O: V,F=weld(t,.0002); P,N=smooth(V,F,a); put(P,N,m,p)
    # номера: поле 52 x 11 см на том месте, где стоит бампер
    for e,(y,z,part) in enumerate(((g['pf'],1,'fbump'),(g['pr'],-1,'rbump' if g['pr']<g['rb'] else 'trunk' if tb else 'body'))):
        if not y: continue
        H=[]
        for x in (-.2,0,.2):
            for dy in (-.045,.045):
                h=bvb.ray_cast(Vector((x,y+dy,z*9)),Vector((0,0,-z)))
                if h[0]: H.append(h[0][:])
        H=np.array(H); zt=(H[:,2]*z).max()*z; q=np.polyfit(H[:,1],H[:,2],1)[0]; tl=max(-.35,min(.35,math.atan(q))); t=rbox((0,y,zt+z*.006),(.545,.135,.014),.004,1,rx=tl); V,F=weld(t,.0002); P,N=smooth(V,F,40); put(P,N,'blk',part)
        c=Vector((0,y,zt+z*.0142)); u=Vector((z*.26,0,0)); v=Vector((0,.056*math.cos(tl),.056*math.sin(tl))); n=u.cross(v).normalized(); a,b,cc_,d=c-u-v,c+u-v,c+u+v,c-u+v; P=np.array([[a,b,cc_],[a,cc_,d]]); N=np.tile(np.array(n[:]),(2,3,1)); put(P,N,'plate',part,np.array([[[0,0],[1,0],[1,1]],[[0,0],[1,1],[0,1]]],float))
    if K in 'SMR': # шашка такси на крыше: видна только у такси
        h=bvb.ray_cast(Vector((0,3,-.15)),Vector((0,-1,0)))[0]; y=h.y; V,F=weld(rbox((0,y+.012,-.15),(.50,.03,.15),.012,2),.0002); P,N=smooth(V,F,40); put(P,N,'blk','sign'); V,F=weld(rbox((0,y+.092,-.15),(.46,.13,.125),.028,3,taper=.14),.0002); P,N=smooth(V,F,40); put(P,N,'sign','sign')
        for z in (1,-1): x=.185; q=[(-z*x,y+.045,-.15+z*.0645),(z*x,y+.045,-.15+z*.0645),(z*x,y+.138,-.15+z*.0645),(-z*x,y+.138,-.15+z*.0645)]; q=[np.array(a) for a in q]; P=np.array([[q[0],q[1],q[2]],[q[0],q[2],q[3]]]); put(P,np.tile(np.array([0,0,z],float),(2,3,1)),'plate','sign',np.array([[[0,0],[1,0],[1,1]],[[0,0],[1,1],[0,1]]],float))
    if K=='K':
        for i,s in enumerate(S): # своя площадка номера у модели
            if s[2][0]==M['plate'] and s[4].max()==0:
                P=s[0]; uv=np.stack([(P[...,0]*np.sign(P[...,2])+.26)/.52,(P[...,1]-np.where(P[...,2]>0,P[P[...,2]>0][:,1].min() if (P[...,2]>0).any() else 0,P[P[...,2]<0][:,1].min() if (P[...,2]<0).any() else 0))/.12],-1); S[i]=(P,s[1],s[2],s[3],uv.clip(0,1))
    body=S; near=list(S)
    for (nm,s,x0,x1),(P,uv) in zip(TY,ty): V,F=weld(P,.0002); near.append((P,tyren(P,I['z'+nm],I['R'+nm],x0,x1,s),np.full(len(P),M['tire']),np.full(len(P),PT['w'+nm]),uv))
    J=[np.concatenate([s[i] for s in near]) for i in range(5)]
    # средняя и дальняя ступени
    EXT=[M[k] for k in('paint','blk','chrome','head','tail','plate','gloss','turn','refl','drl','sign','paint2','redlens','mir','white','mesh','glass','rim')]
    def lod(total,seg,rimn,ang):
        out=[]; q=[s for s in S if s[2][0] in EXT and s[3][0] not in(PT['cabin'],PT['eng'],PT['beamf'],PT['beamr'],PT['drv'])]; area=lambda s:np.linalg.norm(np.cross(s[0][:,1]-s[0][:,0],s[0][:,2]-s[0][:,0]),axis=1).sum(); ws=[(area(s)+.02)*{0:1.6,8:0}.get(int(s[2][0]),1) for s in q]; w=sum(ws)
        for s,a in zip(q,ws):
            m,pt=int(s[2][0]),int(s[3][0])
            if m==M['plate']: out.append(s); continue
            n=rimn if m==M['rim'] and pt in(7,8) else max(8,int(total*a/w))
            V,F=weld(s[0],.0015); V,F=dec(V,F,n)
            if not len(F): continue
            P,N=smooth(V,F,ang); out.append((P,N,np.full(len(P),m),np.full(len(P),pt),np.zeros((len(P),3,2))))
        for nm,s,x0,x1 in TY: P,uv=tyre(x0,x1,I['z'+nm],I['R'+nm],I['r'+nm],s,seg,False); out.append((P,tyren(P,I['z'+nm],I['R'+nm],x0,x1,s),np.full(len(P),M['tire']),np.full(len(P),PT['w'+nm]),uv))
        return [np.concatenate([s[i] for s in out]) for i in range(5)]
    LODS=[J,lod(7000,20,360,34),lod(900,10,30,50)]; R={}; print(K,'граней',[len(l[0]) for l in LODS],round(time.time()-t0),'с',flush=True)
    for l in LODS: l[0]=l[0]+[0,0,dz]
    I['zf']+=dz; I['zr']+=dz; bb[0][2]+=dz; bb[1][2]+=dz
    AO=sph_dirs(40); bv=tree([weld(J[0][(~np.isin(J[2],[1,20,21]))&(~np.isin(J[3],[18,19,20,22]))])]); bvo=tree([weld(J[0][(~np.isin(J[2],[1,20,21]))&(~np.isin(J[3],[1,2,3,4,22]))])]) # мотор и балки видны, когда капота и бампера уже нет
    for i,(P,N,m,p,uv) in enumerate(LODS):
        o=np.lexsort((np.isin(m,[1,20,21]),p)) if i else np.lexsort((p,np.isin(m,[1,20,21]))); P,N,m,p,uv=P[o],N[o],m[o],p[o],uv[o]; N=N/np.maximum(np.linalg.norm(N,axis=-1,keepdims=True),1e-9); k=len(P)
        A=np.concatenate([(P.reshape(-1,3)/7*32767).round(),(N.reshape(-1,3)*127).round(),np.repeat(m,3)[:,None],np.repeat(p,3)[:,None],(uv.reshape(-1,2)*255).round()],1).astype('i4'); U,ix=np.unique(A,axis=0,return_inverse=True); ix=ix.ravel(); fst=np.full(len(U),1<<30); np.minimum.at(fst,ix,np.arange(len(ix))); od=np.argsort(fst); rk=np.empty(len(U),int); rk[od]=np.arange(len(U)); U=U[od]; ix=rk[ix]; len(U)<65536 or sys.exit(str((K,i,len(U),{a:(int((U[:,6]==b).sum()),int((m==b).sum())) for a,b in M.items() if (m==b).any()})))
        ao=np.empty(len(U)); q=U[:,:3]/32767*7; n=U[:,3:6]/127; dn=AO@n.T; dv=[Vector(d) for d in AO]
        for j in range(len(U)):
            rc=bvo.ray_cast if 18<=U[j,7]<=20 else bv.ray_cast
            b=w=0; o_=q[j]+n[j]*.016
            for e in range(40):
                c=dn[e,j]
                if c<.1: continue
                w+=c; h=rc(o_,dv[e],1.6)
                if h[0] is None: b+=c
                elif h[3]>.02: b+=c*(h[3]/1.6)**.8*.75
            ao[j]=max(b/max(w,1e-6),.42 if U[j,6] in(0,18) and U[j,7]<17 else 0)
        R[f'v{i}']=U; R[f'a{i}']=ao; R[f'i{i}']=ix
    I['hl']=max(bb[1][2],-bb[0][2]); np.savez_compressed(f'{D}b_{K}.npz',**R); json.dump(I,open(f'{D}b_{K}.json','w')); print(K,'вершин',[len(R[f'v{i}']) for i in range(3)],'граней',[len(R[f'i{i}'])//3 for i in range(3)],round(time.time()-t0),'с',flush=True)
def tyren(P,z,R,x0,x1,s):
    # гладкие нормали шины: боковина наружу, протектор по радиусу
    n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]; r=np.stack([np.zeros(P.shape[:2]),P[...,1]-R,P[...,2]-z],-1); r/=np.maximum(np.linalg.norm(r,axis=-1),1e-9)[...,None]; N=np.empty_like(P)
    a=n[:,0]; rad=np.sqrt(np.maximum(0,1-a*a))*np.sign((n*r.mean(1)).sum(1)); N[...,0]=a[:,None]; N[...,1:]=r[...,1:]*rad[:,None,None]; return N
# мелкие детали целиком внутри ящика (остатки значков и букв)
DROPC={'V':[('blk',(-.10,.10,.76,.97,2.74,2.84))],'M':[('chrome',(.25,.45,.595,.635,2.2,2.3))]}
FIX={'T':{'chrome':[lambda c:abs(c[0])<.16 and abs(c[2])>1.9 and c[1]>.8]},'V':{'blk':[lambda c:abs(c[0])<.2 and c[2]>2.74 and .78<c[1]<1.12 and False]},'K':{'tail':[lambda c:c[2]>-1.6]}}
def view(K,lod=0,hide=(18,19,20),suf='v'):
    clear(); sc=studio(); R=np.load(f'{D}b_{K}.npz'); U=R[f'v{lod}']; ix=R[f'i{lod}'].reshape(-1,3); V=U[:,:3]/32767*7; m=U[:,6][ix[:,0]]; p=U[:,7][ix[:,0]]; nm={v:k for k,v in M.items()}
    for k in np.unique(m):
        f=ix[(m==k)&~np.isin(p,hide)]
        if len(f):
            u,w=np.unique(f,return_inverse=True); f=w.reshape(-1,3); v=V[u]; me=mesh(np.stack([v[:,0],-v[:,2],v[:,1]],1),f); o=bpy.data.objects.new('q',me); sc.collection.objects.link(o); me.materials.append(pmat(nm[k])); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); n=U[u,3:6]/127; n=n/np.maximum(np.linalg.norm(n,axis=1),1e-6)[:,None]; me.normals_split_custom_set_from_vertices([(float(a),float(-c),float(b)) for a,b,c in n])
    shots(sc,K,V,suf)
def view1(K): view(K,1,suf='m')
def view2(K): view(K,2,suf='f')
def viewx(K): view(K,0,(1,2,3,4,9,13),'x')
fn.update(view1=view1,view2=view2,viewx=viewx)
def pack(Ks):
    B=bytearray(); J={}
    def add(a):
        while len(B)%4: B.append(0)
        o=len(B); B.extend(a.tobytes()); return [o,int(a.size)]
    for K in Ks:
        R=np.load(f'{D}b_{K}.npz'); I=json.load(open(f'{D}b_{K}.json')); L=[]
        for i in range(3):
            U=R[f'v{i}']; ix=R[f'i{i}'].reshape(-1,3); p=np.concatenate([U[:,:3],(R[f'a{i}']*32767).round()[:,None]],1).astype('<i2'); n=np.concatenate([U[:,3:6],U[:,6:7]],1).astype('i1'); c=np.concatenate([U[:,7:8],U[:,8:10],U[:,7:8]*0],1).astype('u1'); pt=U[:,7][ix[:,0]]; cl=np.isin(U[:,6][ix[:,0]],[1,20,21]); q=dict(p=add(p),n=add(n),c=add(c),i=add(ix.astype('<u2')))
            if i==0:
                k=int((~cl).sum()); q['o']=k*3; q['s']={}
                for a in np.unique(pt):
                    w=np.nonzero((pt==a)&~cl)[0]; z=np.nonzero((pt==a)&cl)[0]; q['s'][int(a)]=[int(w[0])*3 if len(w) else 0,len(w)*3,int(z[0])*3 if len(z) else 0,len(z)*3]
            if i==0: X=U[:,:3]/32767*7; q['b']={int(a):[X[U[:,7]==a].min(0).round(3).tolist(),X[U[:,7]==a].max(0).round(3).tolist()] for a in np.unique(pt)}
            L.append(q)
        J[K]=dict(l=L,Rf=round(I['Rf'],4),Rr=round(I['Rr'],4),zf=round(I['zf'],4),zr=round(I['zr'],4),bb=[[round(x,3) for x in q] for q in I['bb']]); print(K,[ (l['p'][1]//4,l['i'][1]//3) for l in L])
    s='['+json.dumps(dict(m=J,gz=1,b64=base64.b64encode(gzip.compress(bytes(B),9)).decode()),separators=(',',':'))+']'; f=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../game/assets/civ.json'); open(f,'w').write(s); print('civ.json',len(s)//1024,'КБ, в памяти',len(B)//1024,'КБ')
