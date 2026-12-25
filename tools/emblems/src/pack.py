# Готовит чужие модели для эмблем: сварить точки, упростить, привести к размеру. run.sh pack.py папка_с_npz папка_куда (npz из glTF: v0,f0,v1,f1...)
import bpy, sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from lib import *
I, O = sys.argv[sys.argv.index('--') + 1:][:2]; bpy.ops.wm.read_factory_settings(use_empty=True)
def simp(parts, z, faces, c, s):
    V, F, n = [], [], 0
    for k in parts: V.append(z[f'v{k}']); F.append(z[f'f{k}'] + n); n += len(V[-1])
    me = bpy.data.meshes.new('m'); me.from_pydata(((np.concatenate(V) - c) * s).tolist(), [], np.concatenate(F).tolist()); b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.0008); b.to_mesh(me); b.free(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    if len(me.polygons) > faces: q = o.modifiers.new('d', 'DECIMATE'); q.ratio = faces / len(me.polygons)
    q = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = q.to_mesh(); me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', v); f = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get('vertices', f); print(len(v) // 3, len(f) // 3); return np.round(v.reshape(-1, 3), 4).astype('f2'), f.reshape(-1, 3).astype('u2' if len(v) < 196000 else 'u4')
def shade(V, F, rays=40, far=.9):
    'затенение в щелях: сколько лучей от точки уходит наружу. Считается один раз и лежит в модели'
    from mathutils.bvhtree import BVHTree; V = V.astype('f8'); T = BVHTree.FromPolygons(V.tolist(), F.tolist()); N = np.zeros_like(V); n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); [np.add.at(N, F[:, i], n) for i in range(3)]; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
    r = np.random.default_rng(1); D = r.normal(size=(rays, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; o = np.zeros(len(V))
    for i, (p, q) in enumerate(zip(V, N)):
        c = 0.
        for d in D: w = d if d @ q > 0 else -d; h = T.ray_cast(Vector(p + q * .006), Vector(w), far); c += 1 if h[0] is None else (h[3] / far) ** 1.5 * .7
        o[i] = c / rays
    return (o * 255).astype('u1')
def pack(name, src, groups, s, c):
    z = np.load(f'{I}/{src}.npz'); d = {}
    for g, (p, n) in groups.items(): d['v' + g], d['f' + g] = simp(p, z, n, np.array(c), s)
    n, V, F = 0, [], []
    for g in groups: V.append(d['v' + g].astype('f')); F.append(d['f' + g].astype('i8') + n); n += len(V[-1])
    o = shade(np.concatenate(V), np.concatenate(F)); n = 0
    for g in groups: k = len(d['v' + g]); d['o' + g] = o[n:n + k]; n += k
    np.savez_compressed(f'{O}/{name}.npz', **d); print(name, os.path.getsize(f'{O}/{name}.npz') >> 10, 'КБ')
pack('dragon', '31ee92d9', dict(head=([0, 1, 2], 60000), hglow=([3], 6000), jaw=([4, 5], 26000), jglow=([6], 6000)), 4., (0, -.06, .42))
pack('skull', 'f1eaaef5', dict(a=([0, 1], 60000)), 1.9 / 19.5, (0, .9, 2.83))
