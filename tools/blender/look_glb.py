"""Смотрим чужую модель: run.sh look_glb.py -- <glb> <папка> <имя> : 4 вида и список материалов"""
import bpy, sys, os, math, collections
import numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio
a = sys.argv[sys.argv.index('--') + 1:]; src, out, name = a[:3]; os.makedirs(out, exist_ok=True)
sc = studio.scene(False, 960, 24); sc.view_settings.view_transform = 'AgX'
old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=src); O = [o for o in bpy.data.objects if o not in old]; M = [o for o in O if o.type == 'MESH']
bpy.context.view_layer.update()
lo, hi = np.full(3, 1e9), np.full(3, -1e9); st = collections.Counter(); P = []
for o in M:
    me = o.data; n = len(me.vertices); c = np.empty(n * 3, 'f4'); me.vertices.foreach_get('co', c); c = c.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation); P.append(c)
    me.calc_loop_triangles(); st[(me.materials[0].name if me.materials and me.materials[0] else '-')] += len(me.loop_triangles)
A = np.concatenate(P); lo, hi = np.percentile(A, .02, 0), np.percentile(A, 99.98, 0); e = hi - lo; print(name, 'габариты', np.round(e, 2), 'сеток', len(M), 'треуг', sum(st.values()))
for k, v in st.most_common(40): print('   ', v, k)
L = max(e[0], e[1]); s = 4.6 / L; ax = 0 if e[0] > e[1] else 1; c = (lo + hi) / 2
R = Matrix.Scale(s, 4) @ Matrix.Translation((-c[0], -c[1], -lo[2])); R = (Matrix.Rotation(math.pi / 2, 4, 'Z') if ax == 0 else Matrix()) @ R
for o in O:
    if o.parent is None: o.matrix_world = R @ o.matrix_world
cam = sc.camera; cam.data.lens = 50
for t, (an, h, d) in dict(a=(38, 1.15, 6.6), b=(144, 1.35, 6.6), s=(90, .85, 7.2), c=(200, 1.2, 6.4), d=(325, 1.2, 6.4)).items():
    if t in (a[3] if len(a) > 3 else 'absd'):
        q = math.radians(an); T = Vector((0, 0, .5)); cam.location = (math.sin(q) * d, -math.cos(q) * d, h); cam.rotation_euler = (T - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{out}/{name}_{t}.jpg'; bpy.ops.render.render(write_still=True)
