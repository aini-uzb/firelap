import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio, glbio, bpy, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; P = glbio.load_npz(a[0]); sc = studio.scene(False, 1500, 28); sc.render.resolution_y = 860
for k, (s, i) in enumerate((('spA', 'R'), ('spB', 'D'), ('spC', 'C'), ('spM', 'M'), ('spT', 'T'), ('spW', 'O'))):
    mt = {}
    for n, q in P.items():
        L, p, m = n.split('_')
        if L != 'L0' or p not in ('wheel', 'disc', 'caliper', s): continue
        if m not in mt: mt[m] = studio.material(m + i, i, False) if 0 else studio.material(m, i, False)
        me = studio.tomesh(n + i, q); me.materials.append(mt[m]); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); o.location = (0, 0, 0)
        o.rotation_euler = (0, 0, math.radians(-62)); o.location = ((k % 3 - 1) * .86, 0, .362 + (k // 3) * .80)
c = sc.camera; t = Vector((0, 0, .76)); c.location = (0, -4.2, .95); c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 58
l = bpy.data.lights.new('k', 'AREA'); l.size = 2.4; l.energy = 160; o = bpy.data.objects.new('k', l); sc.collection.objects.link(o); o.location = (1.4, -3.2, 2.4); o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.filepath = a[1]; bpy.ops.render.render(write_still=True)
