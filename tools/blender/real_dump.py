"""Список деталей чужой модели в координатах игры (x вбок, y вверх, z вперёд, метры). run.sh real_dump.py -- <glb> <длина, м> <0|1 развернуть>"""
import bpy, sys, os, math
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]; src, Lm, flip = a[0], float(a[1]), int(a[2])
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); bpy.context.view_layer.update(); R = []
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    me = o.data; n = len(me.vertices); c = np.empty(n * 3, 'f4'); me.vertices.foreach_get('co', c); M = np.array(o.matrix_world); c = c.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; me.calc_loop_triangles(); R.append([o.name, me.materials[0].name if me.materials and me.materials[0] else '-', len(me.loop_triangles), c, np.linalg.det(M[:3, :3]) < 0])
A = np.concatenate([r[3] for r in R]); lo, hi = np.percentile(A, .05, 0), np.percentile(A, 99.95, 0); e = hi - lo; ax = 1 if e[1] > e[0] else 0; s = Lm / e[ax]; c0 = (lo + hi) / 2
def conv(P):
    P = (P - [c0[0], c0[1], lo[2]]) * s
    if ax == 0: P = np.c_[-P[:, 1], P[:, 0], P[:, 2]]
    if flip: P = P * [-1, -1, 1]
    return np.c_[P[:, 0], P[:, 2], -P[:, 1]]
print('масштаб', round(s, 5), 'размер', np.round(e * s, 3), 'ось', ax)
for n, m, t, P, neg in sorted(R, key=lambda r: -r[2]):
    P = conv(P); l, h = P.min(0), P.max(0); print(f"{t:7d} {n[:44]:44s} {m[:26]:26s} x{l[0]:6.2f}..{h[0]:5.2f} y{l[1]:5.2f}..{h[1]:5.2f} z{l[2]:6.2f}..{h[2]:5.2f}{' neg' if neg else ''}")
