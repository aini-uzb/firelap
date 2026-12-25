"""Обложка FIRELAP: две машины борт о борт вырываются из огненного круга на ночной улице, между ними летит заряд.
run.sh cover.py -- что ширина высота проб [кадр: wide|tall] [выход]
что: full всё; street улица без машин; matte силуэты (левая красным, правая зелёным, заряд синим)"""
import sys,random,json; sys.path.insert(0,'D:/GameTools/cover')
from lib import *
a=sys.argv[sys.argv.index('--')+1:]; what,W,H,SPP=a[0],int(a[1]),int(a[2]),int(a[3]); fmt=a[4] if len(a)>4 else 'wide'; out=a[5] if len(a)>5 else f'D:/GameTools/cover/{what}_{fmt}.png'
s=reset(); rnd=random.Random(5)
ST=coll('street'); FX=coll('fx'); LG=coll('lights')
def mat(n): m=bpy.data.materials.new(n); m.use_nodes=True; return m
def mesh(n,v,f,m,c,uv=None):
    me=bpy.data.meshes.new(n); me.from_pydata(v,[],f); me.update(); me.materials.append(m) if m else None; o=bpy.data.objects.new(n,me); c.objects.link(o); return o
def box(n,x0,x1,y0,y1,z0,z1,m,c): return mesh(n,[(x,y,z) for x in (x0,x1) for y in (y0,y1) for z in (z0,z1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,c)
def glow(n,h,e): m=mat(n); solid(m,(0,0,0),0,.5,0,hexl(h),e); return m
# ---------- улица. Едет назад, поэтому смазана, машины и камера стоят
move=bpy.data.objects.new('move',None); s.collection.objects.link(move)
# мокрый асфальт: лужи гладкие, между ними зерно
m=mat('road'); t=m.node_tree; b=node(m); N=t.nodes.new; L=t.links.new
tc=N('ShaderNodeNewGeometry'); n1=N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=.42; n1.inputs['Detail'].default_value=5; n2=N('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=60; n2.inputs['Detail'].default_value=4
for q in (n1,n2): L(tc.outputs['Position'],q.inputs['Vector'])
r=N('ShaderNodeMapRange'); r.inputs[1].default_value,r.inputs[2].default_value,r.inputs[3].default_value,r.inputs[4].default_value=.42,.62,.035,.26; L(n1.outputs[0],r.inputs[0]); L(r.outputs[0],b.inputs['Roughness'])
bp=N('ShaderNodeBump'); bp.inputs['Distance'].default_value=.006; ms=N('ShaderNodeMapRange'); ms.inputs[1].default_value,ms.inputs[2].default_value,ms.inputs[3].default_value,ms.inputs[4].default_value=.42,.62,.10,1.; L(n1.outputs[0],ms.inputs[0]); L(ms.outputs[0],bp.inputs['Strength']); L(n2.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
b.inputs['Base Color'].default_value=(.012,.011,.018,1); b.inputs['IOR'].default_value=1.45; b.inputs['Specular IOR Level'].default_value=.8
mesh('road',[(-11,-40,0),(11,-40,0),(11,220,0),(-11,220,0)],[(0,1,2,3)],m,ST)
lm=mat('mark'); solid(lm,(.75,.72,.8),0,.35)
for y in range(-40,200,8):
    for x in (-3.6,3.6): mesh('l',[(x-.07,y,.004),(x+.07,y,.004),(x+.07,y+3.6,.004),(x-.07,y+3.6,.004)],[(0,1,2,3)],lm,ST)
for sd in (-1,1): mesh('l',[(sd*9.6-.08,-40,.004),(sd*9.6+.08,-40,.004),(sd*9.6+.08,200,.004),(sd*9.6-.08,200,.004)],[(0,1,2,3)],lm,ST); wk=mat('walk'); solid(wk,(.05,.045,.07),0,.3); box('walk',min(sd*10.4,sd*16),max(sd*10.4,sd*16),-40,220,0,.16,wk,ST)
# дома: стены с окнами, витрины, вывески
def wall(i,base,warm):
    m=mat(f'wall{i}'); t=m.node_tree; b=node(m); N=t.nodes.new; L=t.links.new; b.inputs['Base Color'].default_value=(*base,1); b.inputs['Roughness'].default_value=.55
    g=N('ShaderNodeNewGeometry'); sp=N('ShaderNodeSeparateXYZ'); L(g.outputs['Position'],sp.inputs[0]); cb=N('ShaderNodeCombineXYZ'); L(sp.outputs['Y'],cb.inputs[0]); L(sp.outputs['Z'],cb.inputs[1]); br=N('ShaderNodeTexBrick'); L(cb.outputs[0],br.inputs['Vector'])
    br.inputs['Scale'].default_value=1; br.offset=0; br.inputs['Mortar Size'].default_value=.42; br.inputs['Mortar Smooth'].default_value=.05; br.inputs['Brick Width'].default_value=rnd.uniform(1.9,2.6); br.inputs['Row Height'].default_value=rnd.uniform(2.7,3.3); br.inputs['Color1'].default_value=(0,0,0,1); br.inputs['Color2'].default_value=(1,1,1,1); br.inputs['Mortar'].default_value=(0,0,0,1); br.inputs['Bias'].default_value=rnd.uniform(-.25,.1)
    cr=N('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.55; cr.color_ramp.elements[0].color=(.012,.008,.03,1); cr.color_ramp.elements[1].position=.98; cr.color_ramp.elements[1].color=(*hexl(warm),1); e_=cr.color_ramp.elements.new(.62); e_.color=tuple(v*.22 for v in hexl(warm))+(1,); e_=cr.color_ramp.elements.new(.78); e_.color=(*[v*.5 for v in hexl(rnd.choice(['#ffb070','#9ab8ff','#ff90d0']))],1); L(br.outputs['Color'],cr.inputs[0]); L(cr.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.42; return m
GA='D:/Games/firelap/game/assets/'
def pic(n,f,e,alpha=0):
    m=mat(n); t=m.node_tree; b=node(m); i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(GA+f,check_existing=True); i.extension='EXTEND'; b.inputs['Base Color'].default_value=(.01,.01,.01,1); b.inputs['Roughness'].default_value=.2; g_=t.nodes.new('ShaderNodeGamma'); g_.inputs[1].default_value=1.25; t.links.new(i.outputs[0],g_.inputs[0]); t.links.new(g_.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=e; return m
def quad(p0,p1,p2,p3,uv,m,c):
    # uv: x0 y0 x1 y1 в долях картинки, y вниз
    o=mesh('q',[p0,p1,p2,p3],[(0,1,2,3)],m,c); l=o.data.uv_layers.new(); x0,y0,x1,y1=uv
    for k,q in enumerate(((x0,1-y1),(x1,1-y1),(x1,1-y0),(x0,1-y0))): l.data[k].uv=q
    return o
import re as _re
SM={k:tuple(map(int,v.split(','))) for k,v in _re.findall(r'"(\w+)":\[([\d,]+)\]',open(GA+'../street_map.js',encoding='utf8').read())}
suv=lambda k:(SM[k][0]/2048,SM[k][1]/2048,(SM[k][0]+SM[k][2])/2048,(SM[k][1]+SM[k][3])/2048)
rooms=pic('rooms','rooms.webp',1.1); signs=pic('signs','street.webp',3.4)
NEON=['#ff2ad0','#7a3cff','#19d3ff','#ff7a1a','#ffb02a','#ff2f5e','#a45bff','#2f8bff']
gl=[glow('n'+h,h,e) for h,e in zip(NEON,(9,9,8,9,8,9,9,9))]; shop=[glow('s'+h,h,3.2) for h in ('#ffd9a0','#ffb0e8','#b9d8ff','#ffe6c8','#ffa24a')]; trim=[glow('t'+h,h,5) for h in ('#ff2ad0','#19d3ff','#8a3cff','#ff7a1a')]
pole_=mat('pole_'); solid(pole_,(.01,.01,.015),.2,.4)
walls=[wall(i,b_,w_) for i,(b_,w_) in enumerate([((.05,.03,.11),'#ffc27a'),((.09,.035,.06),'#ffd9a8'),((.03,.04,.10),'#bcd4ff'),((.07,.03,.12),'#ff9ad8'),((.10,.05,.04),'#ffcf8a')])]
for sd in (-1,1):
    y=-24.
    while y<190:
        w=rnd.uniform(11,19); h=rnd.uniform(13,34)*(1 if y<90 else 1.3); x=sd*rnd.uniform(15.4,16.4); X=sd*34; box('b',min(x,X),max(x,X),y,y+w-.5,0,h,rnd.choice(walls),ST)
        q=x-sd*.06; yy=y+.7
        while yy+4.2<y+w-.6:
            k=rnd.choice((0,1,2,3,4,5,6,7)); u0,v0=(k%4)/4+.004,(k//4)/4+.02; uv=(u0,v0,u0+.242,v0+.215); P_=[(q,yy,.45),(q,yy+4.0,.45),(q,yy+4.0,3.5),(q,yy,3.5)]; P_=P_ if sd<0 else [P_[1],P_[0],P_[3],P_[2]]; quad(*P_,uv,rooms,ST)
            z0,z1=3.62,4.46; Q_=[(q-sd*.12,yy,z0),(q-sd*.12,yy+4.0,z0),(q-sd*.12,yy+4.0,z1),(q-sd*.12,yy,z1)]; Q_=Q_ if sd<0 else [Q_[1],Q_[0],Q_[3],Q_[2]]; quad(*Q_,suv('s%d'%rnd.randint(0,39)),signs,ST); yy+=4.4
        VS=[k for k in SM if _re.fullmatch(r'v\d+',k)] or [k for k,v in SM.items() if v[3]>v[2]*2.5]
        for k in range(rnd.randint(2,3)):
            yy=y+rnd.uniform(1,w-2); z=rnd.uniform(5.2,8.5); hh=rnd.uniform(2.8,4.6); q0=x-sd*.35; ww=hh*.32; xs=sorted((q0,q0-sd*ww)); box('sbx',xs[0],xs[1],yy+.01,yy+.25,z,z+hh,pole_,ST); quad((xs[0],yy,z),(xs[1],yy,z),(xs[1],yy,z+hh),(xs[0],yy,z+hh),suv(rnd.choice(VS)),signs,ST)
        if rnd.random()<.6: box('edge',min(x,x-sd*.14),max(x,x-sd*.14),y,y+w-.5,h-.35,h-.1,rnd.choice(trim),ST)
        if rnd.random()<.5: box('edgev',min(x,x-sd*.14),max(x,x-sd*.14),y+.05,y+.25,4.6,h,rnd.choice(trim),ST)
        y+=w
pole=mat('pole'); solid(pole,(.02,.02,.03),.5,.4); lamp=glow('lamp','#ffc98a',26)
for y in range(-14,170,17):
    for sd in (-1,1): box('p',sd*10.9-.09,sd*10.9+.09,y,y+.18,0,8.4,pole,ST); box('p',min(sd*10.9,sd*7.4),max(sd*10.9,sd*7.4),y,y+.12,8.3,8.42,pole,ST); box('lamp',sd*8.1-.75,sd*8.1+.75,y-.12,y+.24,8.16,8.28,lamp,ST)
for o in ST.objects: o.parent=move
FL=3.0 if what!='matte' else 0  # сколько метров улица проезжает за выдержку
s.frame_start,s.frame_end=0,2; s.frame_set(0); move.location.y=-FL; move.keyframe_insert('location',frame=0); move.location.y=FL; move.keyframe_insert('location',frame=2)
act=move.animation_data.action
try: fc=act.fcurves
except AttributeError: fc=[f for l in act.layers for st in l.strips for bg in st.channelbags for f in bg.fcurves]
for f in fc:
    for k in f.keyframe_points: k.interpolation='LINEAR'
s.frame_set(1); s.render.use_motion_blur=FL>0; s.render.motion_blur_shutter=1.0
# ---------- машины
def f40():
    C,ob=car('f40'); e=ground('F40',ob,4.43,0); M=bpy.data.materials
    for m in {x.material for o in ob if o.type=='MESH' for x in o.material_slots if x.material}:
        n=m.name.split('.')[0]+'.'+m.name.split('.')[1] if '.' in m.name else m.name; bb=node(m); c=bb.inputs['Base Color'].default_value[:3]
        if m.name.startswith('Material.002'): paint(m,hexl('#e80c06'),dark=hexl('#5a0012'))
        elif m.name.startswith('Material.013'): solid(m,(.95,.97,1),0,.0,0,None,0,.12)
        elif m.name.startswith('Material.003'): solid(m,(.006,.006,.01),0,.02,1)
        elif m.name.startswith('Rubber'): bb.inputs['Roughness'].default_value=.5
    return e
def r34():
    C,ob=car('r34'); e=ground('R34',ob,4.6,0)
    for m in {x.material for o in ob if o.type=='MESH' for x in o.material_slots if x.material}:
        t=m.node_tree; bb=node(m)
        if m.name.startswith('Main'):
            l=bb.inputs['Base Color'].links[0]; h=t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Hue'].default_value=.632; h.inputs['Saturation'].default_value=1.3; h.inputs['Value'].default_value=.62; src=l.from_socket; t.links.new(src,h.inputs['Color']); t.links.new(h.outputs[0],bb.inputs['Base Color']); bb.inputs['Coat Weight'].default_value=1; bb.inputs['Coat Roughness'].default_value=.015; bb.inputs['Coat IOR'].default_value=1.6
            for k,v in (('Roughness',.3),('Metallic',.55)):
                for q in list(bb.inputs[k].links): t.links.remove(q)
                bb.inputs[k].default_value=v
    return e
TALL=fmt=='tall'
A=f40(); B_=r34(); A.location=(-1.56,-.10,0); A.rotation_euler=(D(1.4),D(-2.2),D(-11)); B_.location=(1.72,.85,0); B_.rotation_euler=(D(1.),D(2.),D(12))
if TALL: A.location=(-.72,-1.05,0); A.rotation_euler=(D(1.4),D(-2.2),D(-9)); B_.location=(1.02,2.35,0); B_.rotation_euler=(D(1.),D(2.),D(5))
# ---------- заряд между машинами: ядро, молнии
core=glow('core','#ffd0ff',40); ark=glow('ark','#a978ff',26); ark2=glow('ark2','#ff7a2a',22); P=Vector((.16,-1.75,1.02)) if not TALL else Vector((.62,-.6,1.50))
bpy.ops.mesh.primitive_uv_sphere_add(radius=.105,location=P,segments=32,ring_count=16); o=bpy.context.object; o.data.materials.append(core); [c.objects.unlink(o) for c in o.users_collection]; FX.objects.link(o)
def bolt(p,q,m,w,k=.22,dep=6,br=.30):
    pts=[Vector(p),Vector(q)]
    for d in range(dep):
        n=[pts[0]]
        for u,v in zip(pts,pts[1:]): mid=(u+v)/2+Vector([rnd.gauss(0,1) for _ in range(3)])*k*(v-u).length*.62; n+=[mid,v]
        pts=n
    c=bpy.data.curves.new('bolt','CURVE'); c.dimensions='3D'; c.bevel_depth=w; c.bevel_resolution=2; sp=c.splines.new('POLY'); sp.points.add(len(pts)-1)
    for i,(x,v) in enumerate(zip(sp.points,pts)): x.co=(*v,1); x.radius=1-.75*i/len(pts)
    c.materials.append(m); o=bpy.data.objects.new('bolt',c); FX.objects.link(o)
    if br>.05 and w>.002:
        for i in range(8,len(pts)-8,max(1,len(pts)//4)):
            if rnd.random()<.5: bolt(pts[i],pts[i]+(Vector(q)-Vector(p))*rnd.uniform(.15,.3)+Vector([rnd.gauss(0,.22) for _ in range(3)]),m,w*.5,k*1.2,4,0)
for q,m,w in (((-.62,-1.3,.62) if not TALL else (-.3,-1.3,.9),ark,.008),((-.75,-.5,.95),ark,.006),((.72,-.75,.72),ark,.008),((.95,-.1,1.0),ark,.006),((.1,-1.5,.02),ark2,.006),((-.2,-2.2,.02),ark,.005),((.55,-1.95,1.5),ark2,.005),((-.35,-1.9,1.55),ark,.005)): bolt(P,q,m,w)
# хвост заряда: вихрь лент назад
TX,TZ=.55,.40
for j in range(9):
    c=bpy.data.curves.new('tail','CURVE'); c.dimensions='3D'; c.bevel_depth=.010; sp=c.splines.new('POLY'); n=70; sp.points.add(n-1); ph=j*math.tau/9; r0=rnd.uniform(.05,.17)
    for i in range(n): u=i/(n-1); r=(r0*(1-u)+.02)*(1+.5*math.sin(u*9+j)); y=u*5.2; sp.points[i].co=(P.x+math.cos(ph+u*7)*r+y*TX,P.y+y,P.z+math.sin(ph+u*7)*r+y*TZ,1); sp.points[i].radius=(1-u)**.7
    c.materials.append(ark2 if j%3 else core); FX.objects.link(bpy.data.objects.new('tail',c))
# искры: из-под машин и от заряда
sm=glow('spark','#ff9a30',26)
for j in range(420):
    k=rnd.random()
    if k<.34: p=Vector((rnd.uniform(-.55,-.2),rnd.uniform(-1.2,1.2),rnd.uniform(.05,.5))); v=Vector((rnd.gauss(.25,.5),rnd.uniform(.6,2.2),abs(rnd.gauss(.35,.5))))
    elif k<.62: p=P+Vector([rnd.gauss(0,.12) for _ in range(3)]); v=Vector((rnd.gauss(0,1.),rnd.uniform(-.8,1.6),rnd.gauss(.1,.8)))
    else: sd=rnd.choice((-1,1)); p=Vector((sd*rnd.uniform(1.9,2.7),rnd.uniform(.2,3.4),rnd.uniform(.02,.2))); v=Vector((sd*abs(rnd.gauss(.35,.5)),rnd.uniform(1.,3.4),abs(rnd.gauss(.4,.55))))
    p=p+v*rnd.uniform(0,.9); p.z=max(.02,p.z); d=v*rnd.uniform(.03,.10); c=bpy.data.curves.new('sp','CURVE'); c.dimensions='3D'; c.bevel_depth=rnd.choice((.0022,.003,.0045)); sp=c.splines.new('POLY'); sp.points.add(1); sp.points[0].co=(*p,1); sp.points[1].co=(*(p+d),1); sp.points[1].radius=.2; c.materials.append(sm); FX.objects.link(bpy.data.objects.new('sp',c))
# ---------- кольцо: светящийся обод, огонь на нём снят отдельно (fire.py) и кладётся в проявке
RC=Vector((.05,7.6,3.45)); RR=5.3
bpy.ops.mesh.primitive_torus_add(major_radius=RR,minor_radius=.10,major_segments=200,minor_segments=12,location=RC,rotation=(math.pi/2,0,0)); rg=bpy.context.object; rg.data.materials.append(glow('ring','#ff5a0c',2.6)); [c.objects.unlink(rg) for c in rg.users_collection]; FX.objects.link(rg)
# ---------- свет
def pt(p,col,e,r=.2): l=bpy.data.lights.new('p','POINT'); l.color=hexl(col); l.energy=e; l.shadow_soft_size=r; o=bpy.data.objects.new('p',l); LG.objects.link(o); o.location=p; return o
pt(P,'#ff9ae8',190,.16); pt(P+Vector((.7,1.3,.5)),'#ff8a3a',160,.2)
for i in range(12): an=i*math.tau/12; z=RC.z+math.sin(an)*RR; (z>.3) and pt((RC.x+math.cos(an)*RR,RC.y-.3,z),'#ff7a22',420,.5)
soft((0,-3.5,6.5),(0,0,.4),5,3,150,hexl('#7a5aff'),LG); soft((-7.5,-1.5,2.6),(-1,0,.6),7,1.0,300,hexl('#ff2ad0'),LG); soft((7.5,-1.,2.8),(1,0,.6),7,1.0,330,hexl('#3a6dff'),LG); soft((0,-9,1.1),(0,0,.5),6,.5,30,hexl('#c9b0ff'),LG); soft((-2.6,-6,3.2),(-1.4,0,.5),1.2,1.2,70,hexl('#ffe6d0'),LG,60); soft((3.2,-6,3.2),(1.6,1,.6),1.2,1.2,90,hexl('#e0d8ff'),LG,60)
LA=[(-.70,-1.93,.60),(.70,-1.93,.60)]; LB=[(-.68,-2.03,.665),(.68,-2.03,.665)]
bpy.context.view_layer.update()
lampsA=[A.matrix_world@Vector(p) for p in LA]; lampsB=[B_.matrix_world@Vector(p) for p in LB]
for e,L_ in ((A,LA),(B_,LB)):
    for p in L_:
        l=bpy.data.lights.new('h','SPOT'); l.energy=120; l.color=hexl('#e6ecff'); l.spot_size=D(50); l.spot_blend=.7; l.shadow_soft_size=.05; o=bpy.data.objects.new('h',l); LG.objects.link(o); q=e.matrix_world@(Vector(p)+Vector((0,-.18,0))); to=e.matrix_world@(Vector(p)+Vector((0,-6,-.75))); o.location=q; o.rotation_euler=(to-q).to_track_quat('-Z','Y').to_euler()
# небо: сумерки
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; t=w.node_tree; bg=t.nodes['Background']; g=t.nodes.new('ShaderNodeTexCoord'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Generated'],sp.inputs[0]); cr=t.nodes.new('ShaderNodeValToRGB'); t.links.new(sp.outputs['Z'],cr.inputs[0]); E=cr.color_ramp.elements; E[0].position=0; E[0].color=(*hexl('#ff7a3a'),1); E[1].position=1; E[1].color=(*hexl('#0a0626'),1)
for p_,c_ in ((.05,'#ff4a7a'),(.14,'#8a2cc8'),(.34,'#2a1268')): e=E.new(p_); e.color=(*hexl(c_),1)
t.links.new(cr.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.32
# ---------- камера
c=camera((-.02,-5.75,.36),(.05,0,1.30),22,-4) if not TALL else camera((.02,-6.9,.40),(.05,0,2.10),28,-3)
cycles(W,H,SPP,int(os.environ.get('THR','9')),8); bpy.context.view_layer.update()
s.view_settings.look='AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [x.name for x in type(s.view_settings).bl_rna.properties['look'].enum_items] else 'None'
from bpy_extras.object_utils import world_to_camera_view as wv
px=lambda v:[round(wv(s,c,Vector(v)).x,5),round(1-wv(s,c,Vector(v)).y,5),round(wv(s,c,Vector(v)).z,3)]
def wheel(e,p,sd,r,rr=.80):
    M_=e.matrix_world; c_=M_@Vector(p); return dict(c=px(c_)[:2],x=px(M_@(Vector(p)+Vector((0,-r,0))))[:2],y=px(M_@(Vector(p)+Vector((0,0,r))))[:2],r=rr)
HB=json.load(open('D:/GameTools/cover/hubs.json')) if os.path.exists('D:/GameTools/cover/hubs.json') else dict(A=[[.84,-1.27,.33,.24],[.84,1.18,.34,.24]],B=[[-.76,-1.33,.33,.24],[-.76,1.33,.33,.24]])
WH=[wheel(A,h[:3],1,h[3]) for h in HB['A']]+[wheel(B_,h[:3],-1,h[3]) for h in HB['B']]
json.dump(dict(W=W,H=H,lampsA=[px(v) for v in lampsA],lampsB=[px(v) for v in lampsB],core=px(P),tail=px(P+Vector((5.2*TX,5.2,5.2*TZ))),ground=px((RC.x,RC.y-.25,0))[1],wheels=WH,ring=[px((RC.x+RR*math.cos(i*math.tau/48),RC.y,RC.z+RR*math.sin(i*math.tau/48))) for i in range(48)],ringc=px(RC),cam=[list(r) for r in c.matrix_world],lens=c.data.lens),open(f'D:/GameTools/cover/pts_{fmt}.json','w'))
if what=='pts': sys.exit(0)
if what=='street':
    for n in ('f40','r34'):
        for o in bpy.data.collections[n].objects: o.hide_render=True
    for o in FX.objects: o.hide_render=o is not rg
    for o in LG.objects:
        if o.data.type=='SPOT': o.hide_render=True
if what=='nofx':
    for o in FX.objects: o.hide_render=o is not rg
if what=='matte':
    s.render.use_motion_blur=False; s.view_settings.view_transform='Raw'; s.view_settings.look='None'; s.cycles.use_denoising=False; s.cycles.max_bounces=0; s.render.film_transparent=False; bg.inputs[1].default_value=0
    for o in LG.objects: o.hide_render=True
    for o in list(ST.objects)+[rg]: o.hide_render=True
    vl=bpy.context.view_layer
    for n,col in (('f40',(1,0,0)),('r34',(0,1,0)),('fx',(0,0,1))):
        mm=mat('mt'+n); solid(mm,(0,0,0),0,1,0,col,1); mm.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0 if 'Principled BSDF' in mm.node_tree.nodes else 0
        for o in bpy.data.collections[n].objects:
            if o.type in ('MESH','CURVE'):
                o.data=o.data.copy(); o.data.materials.clear(); o.data.materials.append(mm)
s.view_settings.view_transform='Raw'; s.view_settings.look='None'
im=s.render.image_settings
try: im.media_type='IMAGE'
except Exception: pass
im.file_format='OPEN_EXR'; im.color_depth='16'; im.color_mode='RGB'; s.render.filepath=out.replace('.png','.exr'); bpy.ops.render.render(write_still=True)
i=bpy.data.images.load(s.render.filepath); i.colorspace_settings.name='Non-Color'; q=np.empty(i.size[0]*i.size[1]*4,np.float32); i.pixels.foreach_get(q); np.save(out.replace('.png','.npy'),q.reshape(i.size[1],i.size[0],4)[::-1,:,:3].astype(np.float16)); print('готов',out)
