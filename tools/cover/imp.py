import bpy,sys,os
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:]
for f,n in zip(a[::2],a[1::2]):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)
    ob=[o for o in bpy.data.objects if o.type=='MESH']; bpy.context.view_layer.update()
    lo=Vector((1e9,)*3); hi=Vector((-1e9,)*3); tri=0
    for o in ob:
        tri+=sum(len(p.vertices)-2 for p in o.data.polygons)
        for c in o.bound_box:
            w=o.matrix_world@Vector(c); lo=Vector(map(min,lo,w)); hi=Vector(map(max,hi,w))
    print('==',n,len(ob),'объектов',tri,'треуг','от',[round(v,2) for v in lo],'до',[round(v,2) for v in hi])
    for m in bpy.data.materials:
        b=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None) if m.node_tree else None
        if b: print('  ',m.name[:40],[round(v,3) for v in b.inputs['Base Color'].default_value[:3]],'карта' if b.inputs['Base Color'].is_linked else '','мет',round(b.inputs['Metallic'].default_value,2),'шер',round(b.inputs['Roughness'].default_value,2),'альфа',round(b.inputs['Alpha'].default_value,2),'прозр',round(b.inputs['Transmission Weight'].default_value,2),'объектов',sum(m.name in [s.material.name for s in o.material_slots if s.material] for o in ob))
    print('  объекты',[o.name[:28] for o in ob][:60])
    bpy.ops.wm.save_as_mainfile(filepath=f'D:/GameTools/cover/{n}.blend',compress=True)
