"""Огненное кольцо и комета: своя симуляция огня (Mantaflow), кадры объёма ложатся в D:/GameTools/cover/fire_<имя>"""
import sys; sys.path.insert(0,'D:/GameTools/cover')
from lib import *
a=sys.argv[sys.argv.index('--')+1:]; kind=a[0]; RES=int(a[1]); FR=int(a[2])
s=reset(); s.frame_start=1; s.frame_end=FR; s.render.fps=30
def mesh_dom(size,loc):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); d=bpy.context.object; d.scale=size; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); m=d.modifiers.new('f','FLUID'); m.fluid_type='DOMAIN'; q=m.domain_settings; q.domain_type='GAS'; q.resolution_max=RES; q.cache_directory=f'D:/GameTools/cover/fire_{kind}'; q.cache_type='ALL'; q.cache_frame_start=1; q.cache_frame_end=FR; q.cache_data_format='OPENVDB'; q.use_adaptive_domain=False; q.openvdb_cache_compress_type='ZIP'; q.openvdb_data_depth='16'; return d,q
def flow(o,fuel=1.,vel=None):
    m=o.modifiers.new('f','FLUID'); m.fluid_type='FLOW'; q=m.flow_settings; q.flow_type='FIRE'; q.flow_behavior='INFLOW'; q.fuel_amount=fuel; q.surface_distance=1.0; q.temperature=1.4; q.density=.4
    t=bpy.data.textures.new('t','CLOUDS'); t.noise_scale=.55; q.use_texture=True; q.noise_texture=t; q.texture_map_type='AUTO'; q.texture_size=.9; t.contrast=2.2
    return q
if kind=='ring':
    d,q=mesh_dom((11,2.4,12.2),(0,0,1.0))
    bpy.ops.mesh.primitive_torus_add(major_radius=4.2,minor_radius=.15,major_segments=96,minor_segments=12,rotation=(math.pi/2,0,0)); r=bpy.context.object; f=flow(r); f.use_initial_velocity=True; f.velocity_normal=2.2
    # шум едет, чтобы языки рвались
    r.rotation_mode='XYZ'
    q.burning_rate=.30; q.flame_vorticity=1.0; q.vorticity=.6; q.flame_smoke=.12; q.flame_max_temp=3.2; q.flame_ignition=1.3; q.alpha=.2; q.beta=3.4; TS=1.8
else:
    d,q=mesh_dom((2.6,8,2.6),(0,3.2,0)); bpy.ops.mesh.primitive_uv_sphere_add(radius=.34); r=bpy.context.object; f=flow(r,1.6); f.use_initial_velocity=True; f.velocity_normal=1.2; f.velocity_coord=(0,26,0)
    TS=2.0; q.burning_rate=.28; q.flame_vorticity=1.; q.vorticity=.7; q.flame_smoke=.12; q.flame_max_temp=2.4; q.flame_ignition=1.2; q.alpha=.1; q.beta=.4
q.use_noise=True; q.noise_scale=2; q.time_scale=TS; q.use_dissolve_smoke=True; q.dissolve_speed=14
bpy.context.view_layer.objects.active=d; d.select_set(True)
import time; t=time.time()
with bpy.context.temp_override(object=d,active_object=d,scene=s): print(bpy.ops.fluid.bake_all())
print('сим',kind,round(time.time()-t),'с')
