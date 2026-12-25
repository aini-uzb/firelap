# Смотр моделей: blender -b -P sheet_cars.py -- папка_glb папка_снимков остаток_от_деления сколько_потоков
import bpy,sys,os,glob,math,json,time
import numpy as np
from mathutils import Vector,Matrix
a=sys.argv[sys.argv.index('--')+1:]; src,out,k,n=a[0],a[1],int(a[2]),int(a[3]); os.makedirs(out,exist_ok=True)
for i,p in enumerate(sorted(glob.glob(src+'/*.glb'))):
    if i%n!=k: continue
    nm=os.path.basename(p)[:-4]; t0=time.time()
    if os.path.exists(f'{out}/{nm}_b.jpg'): continue
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
    try: bpy.ops.import_scene.gltf(filepath=p)
    except Exception as e: print('НЕ ОТКРЫЛАСЬ',nm,str(e)[:200]); continue
    bpy.context.view_layer.update(); O=list(bpy.data.objects); M=[o for o in O if o.type=='MESH']; P=[]
    for o in M:
        m=len(o.data.vertices); c=np.empty(m*3,'f4'); o.data.vertices.foreach_get('co',c); W=np.array(o.matrix_world); P.append(c.reshape(-1,3)@W[:3,:3].T+W[:3,3])
    A=np.concatenate(P); lo,hi=np.percentile(A,.05,0),np.percentile(A,99.95,0); e=hi-lo; L=max(e[0],e[1]); s=4.6/L; c=(lo+hi)/2
    R=Matrix.Scale(s,4)@Matrix.Translation((-c[0],-c[1],-lo[2])); R=(Matrix.Rotation(math.pi/2,4,'Z') if e[0]>e[1] else Matrix())@R
    for o in O:
        if o.parent is None: o.matrix_world=R@o.matrix_world
        if o.type in('LIGHT','CAMERA'): o.hide_render=True
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.62,.75,1); w.node_tree.nodes['Background'].inputs[1].default_value=.9
    for r,en,sz in(((50,10,30),4,3),((-60,-20,200),2,8)):
        l=bpy.data.lights.new('s','SUN'); l.energy=en; l.angle=.2; q=bpy.data.objects.new('s',l); q.rotation_euler=[math.radians(v) for v in r]; sc.collection.objects.link(q)
    bpy.ops.mesh.primitive_plane_add(size=60); f=bpy.context.object; g=bpy.data.materials.new('пол'); g.use_nodes=True; g.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.13,.13,.15,1); f.data.materials.append(g)
    cm=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cm); sc.collection.objects.link(cam); sc.camera=cam; cm.lens=52
    sc.render.engine='BLENDER_EEVEE'; sc.eevee.taa_render_samples=12; sc.render.resolution_x,sc.render.resolution_y=480,270; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=88; sc.view_settings.view_transform='AgX'
    for t,(an,h) in dict(a=(38,1.5),b=(214,1.7)).items():
        q=math.radians(an); T=Vector((0,0,.55)); cam.location=(math.sin(q)*7,-math.cos(q)*7,h); cam.rotation_euler=(T-cam.location).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=f'{out}/{nm}_{t}.jpg'; bpy.ops.render.render(write_still=True)
    print(f'{nm}: габариты {np.round(e,2).tolist()}, {time.time()-t0:.1f} с',flush=True)
