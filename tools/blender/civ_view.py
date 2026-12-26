# студия для обычных машин: снимок разложенных материалов (вызывается из civ.py)
PAL={'paint':(.35,.03,.03,.3,.35),'glass':(.01,.012,.014,0,.05),'blk':(.02,.02,.021,0,.6),'chrome':(.8,.8,.82,1,.08),'head':(1,.95,.85,0,.2),'tail':(.6,.0,.0,0,.2),'plate':(.8,.8,.75,0,.4),'tire':(.015,.015,.015,0,.85),'rim':(.55,.56,.58,1,.25),'gloss':(.006,.006,.007,0,.05),'cab':(.03,.03,.032,0,.8),'cab2':(.35,.3,.24,0,.8),'disc':(.35,.35,.36,1,.35),'turn':(.9,.25,.01,0,.2),'refl':(.7,.7,.72,1,.12),'under':(.01,.01,.01,0,.9),'drl':(1,1,1,0,.2),'sign':(1,.7,.1,0,.4),'paint2':(.6,.5,.05,0,.3),'engine':(.12,.12,.13,.6,.5),'lens':(.75,.8,.85,0,.03),'redlens':(.5,.0,.0,0,.05),'mir':(.7,.75,.8,1,.02),'white':(.9,.9,.9,0,.2),'cal':(.5,.02,.02,0,.4),'seat':(.12,.08,.05,0,.7),'mesh':(.02,.02,.02,.3,.5)}
def studio(w=800,h=450,smp=14):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=smp; cy.use_denoising=True; cy.max_bounces=5; cy.transparent_max_bounces=12
    p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='OPTIX'; p.get_devices(); [setattr(d,'use',d.type=='OPTIX') for d in p.devices]; cy.device='GPU'
    W=bpy.data.worlds.get('w') or bpy.data.worlds.new('w'); sc.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(.75,.8,.9,1); W.node_tree.nodes['Background'].inputs[1].default_value=.8
    sc.render.resolution_x=w; sc.render.resolution_y=h; sc.view_settings.view_transform='AgX'; return sc
def pmat(k):
    m=bpy.data.materials.get('v_'+k)
    if m: return m
    m=bpy.data.materials.new('v_'+k); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; q=PAL[k]; b.inputs['Base Color'].default_value=(*q[:3],1); b.inputs['Metallic'].default_value=q[3]; b.inputs['Roughness'].default_value=q[4]
    if k in('lens','redlens','glass'): b.inputs['Alpha'].default_value={'lens':.16,'redlens':.55,'glass':.45}[k]
    if k=='paint': b.inputs['Coat Weight'].default_value=1
    if k in('head','drl','tail'): b.inputs['Emission Color'].default_value=(*q[:3],1); b.inputs['Emission Strength'].default_value=1.5
    return m
def toobj(n,V,F,mats=None,mi=None,sm=35):
    me=bpy.data.meshes.new(n); me.from_pydata([(v[0],-v[2],v[1]) for v in V],[],[tuple(map(int,f)) for f in F]); o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o)
    if mats: [me.materials.append(m) for m in mats]
    if mi is not None: me.polygons.foreach_set('material_index',np.asarray(mi,'i4'))
    me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.set_sharp_from_angle(angle=math.radians(sm)); return o
def shots(sc,K,V,suf='',cams=None):
    cams=cams or [c for c in (('a',2.5,.24,1.75),('b',-.55,.3,1.75),('c',math.pi/2,.06,1.6)) if c[0] in os.environ.get('CAMS','abc')]
    lo,hi=V.min(0),V.max(0); c=(lo+hi)/2; s=(hi-lo).max(); C0=Vector((c[0],-c[2],c[1]))
    if not bpy.data.objects.get('sun'):
        l=bpy.data.lights.new('sun','SUN'); l.energy=3; l.angle=.1; q=bpy.data.objects.new('sun',l); q.rotation_euler=(.8,.3,.6); sc.collection.objects.link(q)
        me=bpy.data.meshes.new('fl'); me.from_pydata([(-30,-30,0),(30,-30,0),(30,30,0),(-30,30,0)],[],[(0,1,2,3)]); q=bpy.data.objects.new('fl',me); m=bpy.data.materials.new('fl'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.2,.2,.21,1); me.materials.append(m); sc.collection.objects.link(q)
    for n,a,el,di in cams:
        cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); cam.lens=60; d=Vector((math.sin(a),-(-math.cos(a)),0))
        d=Vector((math.sin(a),math.cos(a),el)); co.location=C0+d.normalized()*s*di; co.rotation_euler=(C0-co.location).to_track_quat('-Z','Y').to_euler(); sc.camera=co; sc.render.filepath=f'{D}w_{K}{suf}{n}.png'; bpy.ops.render.render(write_still=True)
def rawview(K):
    clear(); sc=studio(); Z=np.load(f'{D}c_{K}.npz'); P=[]
    for k in Z.files:
        T_=Z[k]; V=T_.reshape(-1,3); q,ix=np.unique((V*4000).round().astype('i8'),axis=0,return_inverse=True); F=ix.reshape(-1,3); ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]); toobj(k,q/4000,F[ok],[pmat(k)]); P.append(V)
    shots(sc,K,np.concatenate(P),'r')
