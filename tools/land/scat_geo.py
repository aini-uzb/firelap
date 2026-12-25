# Камни, скалы, пни, папоротник и причалы открытых карт: из моделей Poly Haven (CC0) делает по три ступени густоты.
#   bash tools/blender/run.sh tools/land/scat_geo.py E:/GameTools/polyhaven/models E:/GameTools/scat
# Дальше картинки и сборку в один файл делает tools/land/scat.py
import bpy, sys, os, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scat_list import ITEMS

SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
os.makedirs(OUT, exist_ok=True)


def grab(o, mats):
    """точки без повторов: место, наклон, место на картинке, слой"""
    m = o.data
    m.calc_loop_triangles()
    n = len(m.loops)
    P = np.empty(len(m.vertices) * 3, np.float32)
    m.vertices.foreach_get('co', P)
    P = P.reshape(-1, 3)
    vi = np.empty(n, np.int32)
    m.loops.foreach_get('vertex_index', vi)
    uv = np.zeros(n * 2, np.float32)
    m.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    nr = np.empty(n * 3, np.float32)
    m.corner_normals.foreach_get('vector', nr)
    nr = nr.reshape(-1, 3)
    t = np.empty(len(m.loop_triangles) * 3, np.int32)
    m.loop_triangles.foreach_get('loops', t)
    tm = np.empty(len(m.loop_triangles), np.int32)
    m.loop_triangles.foreach_get('material_index', tm)
    lay = np.repeat(tm, 3)
    # Blender: вверх z. В игре вверх y
    V = np.column_stack([P[vi][:, 0], P[vi][:, 2], -P[vi][:, 1]])[t]
    N = np.column_stack([nr[:, 0], nr[:, 2], -nr[:, 1]])[t]
    U = uv[t]
    key = np.column_stack([np.round(V * 2000), np.round(U * 4096), lay, np.round(N * 6)]).astype(np.int64)
    _, i0, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return dict(p=V[i0], n=N[i0], u=U[i0], l=lay[i0].astype(np.int32), i=inv.reshape(-1).astype(np.int32))


meta, arr = [], {}
only = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
for it in ITEMS:
    if only and it['id'] not in only:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f"{SRC}/{it['m']}/{it['m']}.gltf")
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    for vn, pick in it['v'].items():
        L = [o for o in obs if o.name in pick or o.data.name in pick] if pick else obs
        if not L:
            raise SystemExit(f"{it['id']} {vn}: нет частей {pick}, есть {[o.name for o in obs]}")
        bpy.ops.object.select_all(action='DESELECT')
        C = []
        for o in L:
            c = o.copy()
            c.data = o.data.copy()
            bpy.context.scene.collection.objects.link(c)
            c.parent = None
            c.matrix_world = o.matrix_world
            c.select_set(True)
            C.append(c)
        bpy.context.view_layer.objects.active = C[0]
        if len(C) > 1:
            bpy.ops.object.join()
        c = bpy.context.view_layer.objects.active
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        # середина основания в нуле
        co = np.empty(len(c.data.vertices) * 3, np.float32)
        c.data.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        mn, mx = co.min(0), co.max(0)
        co -= np.float32([(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]])
        co *= it.get('s', 1)
        c.data.vertices.foreach_set('co', co.ravel())
        mats = [m.name for m in c.data.materials]
        full = len(c.data.polygons)
        out = []
        for k, tris in enumerate(it['t']):
            d = c.copy()
            d.data = c.data.copy()
            bpy.context.scene.collection.objects.link(d)
            bpy.context.view_layer.objects.active = d
            bpy.ops.object.select_all(action='DESELECT')
            d.select_set(True)
            if it['k'] != 'p':
                # швы картинки не дают сетке схлопнуться: сперва сварить точки
                w = d.modifiers.new('w', 'WELD')
                w.merge_threshold = 1e-4
            d.data.calc_loop_triangles()
            r = tris / max(1, len(d.data.loop_triangles))
            if r < 1:
                q = d.modifiers.new('d', 'DECIMATE')
                q.ratio = r
                q.use_collapse_triangulate = True
            bpy.ops.object.convert(target='MESH')
            d = bpy.context.view_layer.objects.active
            if it['k'] != 'p':
                bpy.ops.object.shade_smooth()
            g = grab(d, mats)
            for f, a in g.items():
                arr[f"{it['id']}|{vn}|{k}|{f}"] = a
            out.append(len(g['i']) // 3)
            bpy.data.objects.remove(d)
        size = (co.max(0) - co.min(0)).tolist()
        meta.append(dict(id=it['id'], v=vn, k=it['k'], mats=mats, t=out, full=full, size=[round(size[0], 3), round(size[2], 3), round(size[1], 3)], uv=[round(float(x), 3) for x in (*g['u'].min(0), *g['u'].max(0))]))
        print('ВЕЩЬ', json.dumps(meta[-1], ensure_ascii=False), flush=True)
        for o in list(bpy.context.scene.collection.objects):
            if o not in obs:
                bpy.data.objects.remove(o)
np.savez(f"{OUT}/geo{'_' + '_'.join(only) if only else ''}.npz", **arr)
json.dump(meta, open(f"{OUT}/geo{'_' + '_'.join(only) if only else ''}.json", 'w', encoding='utf8'), ensure_ascii=False, indent=1)
