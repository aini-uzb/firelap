"""Общие кирпичи обложки: машины, краска, свет, съёмка"""
import bpy, math, numpy as np, os
from mathutils import Vector, Matrix
hexl=lambda h: tuple(((c/255)/12.92 if c/255<=.04045 else ((c/255+.055)/1.055)**2.4) for c in (int(h[i:i+2],16) for i in (1,3,5)))
D=math.radians
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene
def coll(n):
    c=bpy.data.collections.new(n); bpy.context.scene.collection.children.link(c); return c
def bbox(ob):
    lo=Vector((1e9,)*3); hi=Vector((-1e9,)*3)
    for o in ob:
        for c in o.bound_box: w=o.matrix_world@Vector(c); lo=Vector(map(min,lo,w)); hi=Vector(map(max,hi,w))
    return lo,hi
def node(m): return next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None)
def paint(m,col,flake=.35,rough=.32,dark=None):
    """автомобильная краска: металлик с блёстками под лаком, к краям темнее и гуще"""
    t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); b=t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(b.outputs[0],o.inputs[0])
    lw=t.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.35; mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(*col,1); mx.inputs[7].default_value=(*(dark or [c*.25 for c in col]),1); t.links.new(lw.outputs['Facing'],mx.inputs['Factor']); t.links.new(mx.outputs[2],b.inputs['Base Color'])
    b.inputs['Metallic'].default_value=.72; b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=1; b.inputs['Coat Roughness'].default_value=.012; b.inputs['Coat IOR'].default_value=1.6
    return b
def solid(m,col,metal=0,rough=.4,coat=0,emit=None,es=0,alpha=1,trans=0,ior=1.45):
    t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); b=t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(b.outputs[0],o.inputs[0])
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat; b.inputs['Alpha'].default_value=alpha; b.inputs['Transmission Weight'].default_value=trans; b.inputs['IOR'].default_value=ior
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=es
    return b
def car(n,length=4.4,flip=None):
    """машина из заготовки: стоит на земле, нос смотрит в -Y, середина в нуле. Возвращает (пустышка, предметы)"""
    with bpy.data.libraries.load(f'D:/GameTools/cover/{n}.blend') as (s,d): d.objects=s.objects
    C=coll(n); ob=[]
    for o in d.objects:
        if o: C.objects.link(o); ob.append(o)
    bpy.context.view_layer.update(); return C,ob
def soft(p,to,sx,sy,e,col,coll_=None,spread=180):
    l=bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=sx,sy; l.color=col; l.energy=e; l.spread=D(spread); o=bpy.data.objects.new('l',l); (coll_ or bpy.context.scene.collection).objects.link(o); o.location=p; o.rotation_euler=(Vector(to)-Vector(p)).to_track_quat('-Z','Y').to_euler(); return o
def camera(p,to,lens,roll=0):
    c=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); bpy.context.scene.collection.objects.link(c); bpy.context.scene.camera=c; c.data.lens=lens; c.location=p; c.rotation_euler=((Vector(to)-Vector(p)).to_track_quat('-Z','Y').to_matrix().to_4x4()@Matrix.Rotation(D(roll),4,'Z')).to_euler(); return c
def cycles(w,h,spp,threads=8,bounces=8):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=True; c.max_bounces=bounces; c.transmission_bounces=8; c.transparent_max_bounces=16; c.sample_clamp_indirect=6; c.caustics_reflective=False; c.caustics_refractive=False
    s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage=w,h,100; s.render.threads_mode='FIXED'; s.render.threads=threads; s.view_settings.view_transform='AgX'; s.render.image_settings.file_format='PNG'; return s
def ground(n,ob,length,yaw):
    """ставит машину: масштаб по длине, колёса на земле, нос в -Y"""
    e=bpy.data.objects.new(n,None); bpy.context.scene.collection.objects.link(e)
    roots=[o for o in ob if o.parent is None or o.parent not in ob]; M=[o for o in ob if o.type=='MESH']; lo,hi=bbox(M); L=hi.y-lo.y; k=length/L; c=(lo+hi)/2
    X=Matrix.Rotation(D(yaw),4,'Z')@Matrix.Scale(k,4)@Matrix.Translation((-c.x,-c.y,-lo.z))
    for o in roots: mw=o.matrix_world.copy(); o.parent=e; o.matrix_parent_inverse=Matrix(); o.matrix_world=X@mw
    bpy.context.view_layer.update(); return e
