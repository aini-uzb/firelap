"""Настоящие суперкары: чужая модель со свободной лицензией -> детали игры.
run.sh real.py -- src "ID ID"            прочитать glb, поставить на оси колёс, сохранить D:/GameTools/models/src_<ID>.npz
run.sh real.py -- view "ID" папка виды   посмотреть исходник по материалам
run.sh real.py -- build "ID ID" папка виды  собрать out/<ID>.npz"""
import sys, os, math, re, json, collections; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import studio
M_ = 'D:/GameTools/models'; MO = os.environ.get('REAL_OUT', M_); HERE = os.path.dirname(os.path.abspath(__file__)); SC = 1.05 # машины чуть крупнее жизни: так они сидят на трассе игры
SRC = dict(
    A=dict(f='d76b9488', wb=2.70, ty=(36, 35, 38, 37)),
    W=dict(f='f5e9b76a', wb=2.71, ty=(356, 391, 13, 69)),
    G=dict(f='869feee8', wb=2.67, ty=(26, 38, 157, 159)),
    X=dict(f='c4046d3e', wb=2.662, ty=(6, 24, 246, 70)),
    L=dict(f='f94a48ce', wb=2.65, ty=(4, 26, 12, 19)),
    C=dict(f='edabade6', wb=2.71, ty=(198, 204, 210, 216)),
)
def clean(I): return I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
def grab(path):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path); bpy.context.view_layer.update(); o = {}
    for ob in bpy.data.objects:
        if ob.type != 'MESH': continue
        me = ob.data; me.calc_loop_triangles(); nt = len(me.loop_triangles)
        if not nt: continue
        M = np.array(ob.matrix_world); A = M[:3, :3]; NM = np.linalg.inv(A).T; co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ A.T + M[:3, 3]
        L = np.empty(nt * 3, 'i4'); me.loop_triangles.foreach_get('loops', L); V = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', V); N = np.empty(len(me.loops) * 3, 'f4'); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3) @ NM.T; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        P = co[V[L]]; N = N[L]
        if np.linalg.det(A) < 0: P = P.reshape(-1, 3, 3)[:, ::-1].reshape(-1, 3); N = N.reshape(-1, 3, 3)[:, ::-1].reshape(-1, 3)
        s = max(np.ptp(P, 0).max(), 1e-6); u, i, r = np.unique(np.c_[np.round(P / s * 2e5), np.round(N * 60)].astype('i8'), axis=0, return_index=True, return_inverse=True); m = re.search(r'_(\d+)$', ob.name)
        o[(int(m[1]) if m else ob.name, me.materials[0].name if me.materials and me.materials[0] else '-')] = dict(P=P[i].astype('f8'), N=N[i].astype('f8'), I=clean(r.ravel().reshape(-1, 3).astype('i4')))
    return {k: q for k, q in o.items() if len(q['I'])}
def frame(o, c):
    """ставит машину: колёса на земле, база как у настоящей, нос в +z, левый борт в +x"""
    T = [next(q for (n, m), q in o.items() if n == t) for t in c['ty']]; ce = np.array([(q['P'].min(0) + q['P'].max(0)) / 2 for q in T]); ax = ce[:2].mean(0) - ce[2:].mean(0); ax[2] = 0; w = np.linalg.norm(ax); f = ax / w; s = c['wb'] * SC / w; lf = np.array([-f[1], f[0], 0]) # в Blender вверх z
    R = np.array([lf, [0, 0, 1], f]); mid = (ce[:2].mean(0) + ce[2:].mean(0)) / 2; y0 = min(q['P'][:, 2].min() for q in T)
    for q in o.values(): q['P'] = ((q['P'] - [mid[0], mid[1], y0]) * s) @ R.T; q['N'] = q['N'] @ R.T
    A = np.concatenate([q['P'] for q in o.values()]); a, b = np.percentile(A[:, 2], .02), np.percentile(A[:, 2], 99.98); dz = -(a + b) / 2
    for q in o.values(): q['P'][:, 2] += dz
    hb = []
    for q in T: p = q['P']; hb.append([float((p[:, 0].min() + p[:, 0].max()) / 2), float((p[:, 2].min() + p[:, 2].max()) / 2), float(np.ptp(p[:, 1]) / 2), float(np.ptp(p[:, 0]))])
    hb.sort(key=lambda h: (-round(h[1]), -h[0])); return hb, float(a + dz), float(b + dz)
def read(i):
    c = SRC[i]; o = grab(f'{M_}/glb/{c["f"]}.glb'); hb, z0, z1 = frame(o, c); print(i, 'колёса (x, z, радиус, ширина):', np.round(hb, 3).tolist(), 'длина', round(z1 - z0, 3), 'z', round(z0, 3), round(z1, 3), 'высота', round(max(q['P'][:, 1].max() for q in o.values()), 3))
    np.savez_compressed(f'{M_}/src_{i}.npz', hub=np.array(hb), **{f'{n}|{m}|{a}': (v.astype('f4') if a != 'I' else v) for (n, m), q in o.items() for a, v in q.items()})
def src(i):
    z = np.load(f'{M_}/src_{i}.npz'); o = {}
    for k in z.files:
        if k == 'hub': continue
        n, m, a = k.split('|'); o.setdefault((int(n) if n.isdigit() else n, m), {})[a] = z[k]
    return o, z['hub']
def view(i, out, vs):
    """каждый материал своим цветом"""
    o, hb = src(i); sc = studio.scene(False, 1200, 20); os.makedirs(out, exist_ok=True); import colorsys; ms = sorted({m for n, m in o}); 
    for k, m in enumerate(ms): print('  ', m, 'деталей', sum(1 for n, x in o if x == m), 'цвет №', k)
    for (n, m), q in o.items():
        me = studio.tomesh(f'{n}_{m}', q); t = bpy.data.materials.get('v' + m)
        if t is None: t = bpy.data.materials.new('v' + m); t.use_nodes = True; b = t.node_tree.nodes['Principled BSDF']; k = ms.index(m); b.inputs['Base Color'].default_value = (*colorsys.hsv_to_rgb((k * .618) % 1, .85, .35 + .6 * ((k * .37) % 1)), 1); b.inputs['Roughness'].default_value = .4
        me.materials.append(t); ob = bpy.data.objects.new(str(n), me); sc.collection.objects.link(ob)
    studio.shoot(sc, i, out, vs, '_m')
# ---------- материалы исходника -> материалы игры. Число: номер детали, None: не берём. Функция получает (номер, центр куска)
F = lambda f, r: (lambda c: f if c[2] > 0 else r)
MAP = dict(
    A=dict(m={'Material.012': 'paint1', 'Material.002': 'carbon', 'Material.003': 'chrome', 'Material.004': 'glass', 'Material.005': 'head', 'Material.007': 'gloss', 'Material.008': 'lens', 'Material.009': 'brake', 'Material.010': 'chrome', 'Material.013': 'signal', 'Material.016': 'mirror', 'Material.017': 'trim', 'Material.018': 'trim', 'Material.001': 'gap', 'Material.029': None, 'Lamborghini-text-logo-1440x900': None, 'Material.025': None, 'Material.020': None, 'Material.042': None, 'Material.011': 'rim'}, o={}),
    W=dict(m={'Primary_Paint': 'paint1', 'Secondary_Paint': 'paint2', 'Metal_Aluminum': 'chrome', 'Light_Metal_Aluminum': 'chrome', 'Metal_Steel': 'chrome', 'Black_Fixed_Paint': 'trim', 'Door_Inside': 'accent', 'Door_Plastic_2': 'trim', 'Metal_Steel_WIper_Exclusive': 'trim', 'Wiper_Plastic': 'trim', 'Wiper_Rubber': 'trim', 'Rubber': 'trim', 'White_Light_Glass': 'lens', 'White_Light_Designed_Glass': 'lensr', 'Red_Light': 'brake', 'Red_Light_Glass': 'lensr', 'Red_Light_Simple': 'brake', 'Red_Light_Mirror': 'signal', 'White_Light': 'signal', 'Mirror': 'mirror', 'Side_Mirrors_Glass': None, 'Number_Plate_Plastic': None, 'Emblem_Image_Metal': 'accent', 'Engine_Parts_Plastic_Dark_Grey': 'trim', 'Engine_Parts_Plastic_Light_Gray': 'chrome', 'material_0': 'chrome', 'Glass': 'glass', 'Cover_Plastic': None, 'Break_Cover_Part_Plastic': None, 'Disc_Plate_Part_Plastic': None}, o={200: 'head', 202: 'head', 204: 'head', 206: 'head', 210: 'head', 214: 'head'}),
    G=dict(m={'car-paint-v2': 'paint1', 'McLaren.black': 'gloss', 'plastic.black': 'trim', '2x_Twill_Carbon_Fibre': 'carbon', '2x_Twill_Carbon_Fibre.001': 'carbon', '2x_Twill_Carbon_Fibre.002': 'carbon', 'Metal-gray-smaller.001': 'chrome', 'metal-dark-gray': 'trim', 'MetalStainlessSteelBrushedElongated005_2K': 'chrome', 'Glass_ext': 'glass', 'glass': 'glass', 'backights.off': 'signal', 'backights.emissions': 'brake', 'headights.emissions': 'head', 'glass.headlights': 'chrome', 'mirrors': 'mirror', 'Leather_BK_glossy': 'trim', 'Leather_BK_glossy.001': 'accent', 'Plastic_int_matt': 'trim', 'floor.black': 'trim', 'tire-low': None, 'brake-caliper-paint': None}, o={81: 'lens', 143: 'lens', 87: 'lensr', 64: 'lensr'}),
    X=dict(m={'body': 'paint1', 'carbon': 'carbon', 'black': 'gap', 'black_m': 'gloss', 'chrome': 'chrome', 'glass': 'lens', 'd_glass': 'glass', 'r_glass': 'lensr', 'd_red': 'brake', 'r_lights': 'brake', 'lights': 'head', 'interior': 'accent', 'logo': 'chrome', 'material': 'trim', 'Material': 'trim', 'Material.001': 'mirror', 'Material.002': 'gap', 'tire': None, 'brakes': None, 'wheel_logo': None}, o={}),
    L=dict(m={'carpaint': 'paint1', 'czarny_mat': 'gloss', 'Kratka_texttura': 'gap', 'Material': 'chrome', 'Material.002': 'gloss', 'Material.004': 'trim', 'szko': 'lens', 'szko.001': 'chrome', 'szko.002': 'chrome', 'szko.003': 'lensr', 'szko_szyby': 'glass', 'szko_szyby.001': 'mirror', 'wiato': F('head', 'brake'), 'wiato.001': 'brake', 'czarny_mat.001': None, 'Material.003': None}, o={42: 'carbon', 79: 'carbon'}),
    C=dict(m={'material': 'paint1', 'Border': 'trim', 'Mirror': 'chrome', 'Light': F('head', 'brake'), 'Glass.001': F('lens', 'lensr'), 'TintedGlass': 'glass', 'Rubber': 'gloss', 'RoughMirror': 'chrome', 'Glass_Red': 'signal', 'Glass': 'brake', 'RoughGlass': 'chrome', 'Logo': 'chrome', 'Plate': None, 'Shadow': None, 'Tire': None, 'material_14': 'rim', 'Calipers': None, 'BrakePades': None}, o={106: 'mirror'}),
)
GRID = dict(W=[('chrome', 0, (136, 137, 138, 139, 140, 141)), ('chrome', 2, (181, 182)), ('chrome', 2, (184, 185, 186))], L=[('trim', 2, (34, 48)), ('trim', 2, (83,)), ('trim', 2, (75,))])
for k_ in (136, 137, 138, 139, 140, 141, 181, 182, 184, 185, 186, 301, 330, 307, 336, 305, 334, 303, 332): MAP['W']['o'][k_] = None
RIMS = dict(A=('spP', ('Material.011', 'Material.003')), W=('spQ', ('Metal_Aluminum', 'Metal_Steel')), G=('spR', ('Metal-gray-smaller.001', 'metal-dark-gray', 'MetalStainlessSteelBrushedElongated005_2K')), X=('spU', ('carbon.001', 'carbon', 'black_m.001', 'black_m')), L=('spV', ('Material', 'czarny_mat')), C=('spS', ('RoughMirror', 'Mirror', 'material_14')))
# сколько треугольников оставить: вблизи и вдали
BUD = dict(paint1=92000, paint2=60000, carbon=16000, gloss=16000, trim=22000, chrome=26000, glass=12000, gap=5000, accent=9000, head=5000, lens=4000, lensr=3000, brake=4000, signal=2000, mirror=800, inner=16000)
FAR = dict(paint1=9000, paint2=4500, carbon=2400, gloss=2400, trim=2200, chrome=1200, glass=1400, gap=600, accent=0, head=700, lens=0, lensr=500, brake=700, signal=200, mirror=60, inner=1400)

# у кого больше мелких щелей и сеток, тому больше граней
MORE = dict(G=dict(gloss=36000), W=dict(chrome=44000))
def pieces(q, eps=2e-4):
    c, k = glbio.comps(q, eps); t = c[q['I'][:, 0]]; o = []
    for j in np.argsort(-np.bincount(t, minlength=k)):
        I = q['I'][t == j]
        if not len(I): continue
        u, r = np.unique(I, return_inverse=True); o.append({**{a: v[u] for a, v in q.items() if a != 'I'}, 'I': r.reshape(-1, 3).astype('i4')})
    return o
def area(q): P = q['P']; T = q['I']; return float(np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1).sum() / 2)
def box_of(q): return q['P'].min(0), q['P'].max(0)
def reduce(q, n, sm=40):
    """упрощает и возвращает гладкие нормали исходной поверхности: блики остаются как у настоящей"""
    if len(q['I']) <= n: return q
    f, i = weld(q['P'], 1e-4); V = q['P'][f]; T = clean(i[q['I']].astype('i4')); T = T[np.unique(np.sort(T, 1), axis=0, return_index=True)[1]]
    me = bpy.data.meshes.new('d'); me.from_pydata(V.tolist(), [], T.tolist()); o = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n / len(T); m.use_collapse_triangulate = True; m.use_symmetry = False
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = e.to_mesh(); P = np.zeros(len(r.vertices) * 3); r.vertices.foreach_get('co', P); P = P.reshape(-1, 3); r.calc_loop_triangles(); t = np.zeros(len(r.loop_triangles) * 3, 'i4'); r.loop_triangles.foreach_get('vertices', t); t = clean(t.reshape(-1, 3)); e.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    return renorm(P, t, q)
def fit(q, n, tiny=2.5e-5):
    """бюджет делится по площади кусков: крупное остаётся гладким, мелочь не рассыпается, пыль пропадает"""
    L = [(p, area(p)) for p in pieces(q)]; L = [(p, a) for p, a in L if a > tiny]
    if not L: return None
    c = np.array([len(p['I']) for p, a in L]); w = np.array([a ** .55 for p, a in L]); lo, hi = 0., 1e9
    if c.sum() <= n: return merge([p for p, a in L])
    for _ in range(60):
        m = (lo + hi) / 2; t = np.minimum(c, np.maximum(10, w * m)); lo, hi = (m, hi) if t.sum() < n else (lo, m)
    t = np.minimum(c, np.maximum(10, w * lo)).astype(int); return merge([reduce(p, int(k)) for (p, a), k in zip(L, t)])
def renorm(P, t, q):
    b = BVHTree.FromPolygons(q['P'].tolist(), q['I'].tolist(), epsilon=0); QP, QN, QI = q['P'].astype('f8'), q['N'].astype('f8'), q['I']; fn, ar = fnorm(P, t); cen = P[t].mean(1); N = np.zeros((len(t), 3, 3))
    for a in range(len(t)):
        for k in range(3):
            p = P[t[a, k]]; h = b.find_nearest(Vector(p + (cen[a] - p) * .12), .03)
            if h[0] is None: N[a, k] = fn[a]; continue
            I = QI[h[2]]; A, B, C = QP[I]; v0, v1, v2 = B - A, C - A, np.array(h[0]) - A; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; dn = d00 * d11 - d01 * d01
            if abs(dn) < 1e-18: n = QN[I].mean(0)
            else: v = (d11 * d20 - d01 * d21) / dn; w = (d00 * d21 - d01 * d20) / dn; n = QN[I[0]] * (1 - v - w) + QN[I[1]] * v + QN[I[2]] * w
            l = np.linalg.norm(n); n = n / l if l > 1e-6 else fn[a]; N[a, k] = n if n @ fn[a] > .25 else fn[a]
    P2 = P[t].reshape(-1, 3); N2 = N.reshape(-1, 3); key = np.c_[t.ravel(), np.round(N2 * 40).astype('i8')]; _, u, r = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return dict(P=P2[u], N=N2[u], I=clean(r.ravel().reshape(-1, 3).astype('i4')))
def regrid(q, axis, cell=.021, t=.0030, dep=.008):
    """сетка решётки заново: ровные соты на том же месте и по той же кривизне. axis 0: борт, 2: нос или корма"""
    P = q['P'].astype('f8'); a = 2 if axis == 0 else 0; key = np.unique(np.round(P / (cell * .3)).astype('i8'), axis=0, return_index=True)[1]; P = P[key]; o = []
    from mathutils.kdtree import KDTree
    for sg in ((1, -1) if np.abs(P[:, 0]).min() > .02 or axis == 0 else (0,)):
        Q = P if sg == 0 else P[P[:, 0] * sg > 0]
        if len(Q) < 20: continue
        kd = KDTree(len(Q)); [kd.insert((v[a], v[1], 0), j) for j, v in enumerate(Q)]; kd.balance(); l, h = Q.min(0), Q.max(0); W, H_ = h[a] - l[a], h[1] - l[1]; c = np.array([(h[a] + l[a]) / 2, (h[1] + l[1]) / 2]); face = np.sign(Q[:, axis].mean()); R_ = cell / math.sqrt(3); nx, ny = int(W / cell) + 3, int(H_ / (1.5 * R_)) + 3
        for y in range(-ny // 2, ny // 2 + 1):
            for x in range(-nx // 2, nx // 2 + 1):
                p = np.array([(x + .5 * (y % 2)) * cell, y * 1.5 * R_]) + c; v, j, d = kd.find((p[0], p[1], 0))
                if d > cell * .62: continue
                ang = np.radians(np.arange(6) * 60 + 30); ro, ri = R_, R_ - t; V = []
                for rr, z in ((ro, 0), (ri, 0), (ri, -dep)):
                    for g in ang:
                        e = p + rr * np.array([math.cos(g), math.sin(g)]); _, j2, _ = kd.find((e[0], e[1], 0)); near = kd.find_n((e[0], e[1], 0), 5); z0 = np.mean([Q[n[1]][axis] for n in near]) + face * z; V.append((z0, e[1], e[0]) if axis == 0 else (e[0], e[1], z0))
                F_ = [(k, (k + 1) % 6, 6 + (k + 1) % 6, 6 + k) for k in range(6)] + [(6 + k, 6 + (k + 1) % 6, 12 + (k + 1) % 6, 12 + k) for k in range(6)]; V = np.array(V); T_ = tri(F_); n_ = np.cross(V[T_[0, 1]] - V[T_[0, 0]], V[T_[0, 2]] - V[T_[0, 0]])[axis]; o.append(smooth(V, T_[:, ::-1] if n_ * face < 0 else T_, 30))
    return merge(o)
STW = dict(A=[(40, 'Material.017')], G=[(10, None), (4, None), (6, None)], X=[(160, 'interior')]) # руль: крутится вместе с колёсами
def outer(q, c=(0, .62, 0)):
    """только наружная сторона стекла: без второго слоя изнутри"""
    P, T = q['P'], q['I']; n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); m = P[T].mean(1) - np.array(c); m[:, 2] *= .55; return {**q, 'I': T[(n * m).sum(1) > 0]}
L_ = lambda a, b, t: a + (b - a) * t
# ---------- крышки: какие куски исходника отлетают вместе с капотом (h) и крышкой мотора (t). '' оставить на кузове
spine_ = lambda c, e: 't' if c[2] < -.70 and c[1] > .85 and abs(c[0]) < .3 else None
PNL = dict(A={19: spine_, 21: spine_}, G={56: 't', 96: 't'}, W={218: 'h'}, L={50: 't', 52: 't', 54: lambda c, e: '' if c[1] > .6 else None, 40: lambda c, e: 'h' if abs(c[0]) < .1 and e[0] < .8 and e[2] < .3 and c[1] > .45 else None}, C={25: 't', 27: 't'}, X={})
# у этих кузовов крышка нарисована на общем листе: вырезаем её по контуру (x, z), половина справа, вторая зеркально
LID = dict(G=[(42, 'h', .40, [(0, 1.0), (.80, 1.0), (.727, 1.185), (.742, 1.30), (.735, 1.40), (.70, 1.53), (.675, 1.605), (.62, 1.73), (.57, 1.84), (.49, 1.99), (.44, 2.09), (.385, 2.15), (.29, 2.205), (.18, 2.238), (0, 2.257)])],
    X=[(62, 't', .60, [(0, -2.2), (.347, -2.2), (.347, -1.70), (.40, -1.58), (.43, -1.38), (.42, -1.18), (.36, -1.04), (.24, -.965), (0, -.95)])], W=[], A=[(9, 't', .905, [(0, -1.95), (.33, -1.95), (.33, -.715), (0, -.715)])], L=[], C=[])
# что под крышкой остаётся на месте (номера деталей исходника) и откуда начинается отсек: передний, задний
KEEP = dict(A=(21,), G=(), W=tuple(range(0, 100)) + tuple(range(119, 194)) + tuple(range(195, 218)), L=(99,), C=(188,), X=(144, 74))
ZB = dict(A=(1.30, 2.30, -.72, -2.28), G=(1.12, 2.20, -.90, -2.02), W=(1.24, 2.22, -.86, -2.28), L=(1.12, 2.16, -.80, -2.10), C=(.62, 2.03, -.90, -2.14), X=(1.30, 1.97, -.94, -1.855)) # от и до: дальше начинается то, что видно снаружи сквозь решётки
BEL = dict(A=(-1.58, 1.62), G=(-1.83, 1.90), W=(-1.70, 1.86), L=(-1.98, 1.99), C=(-1.90, 1.96), X=(-1.84, 1.975)) # днище от и до
FLOOR = dict(A=.154, G=.148, C=.198, W=.137, X=.105, L=.138) # высота пола: от неё считаются пороги обвеса и днище
UND = dict(A=('carbon', 'trim'), G=('paint1', 'trim'), W=('carbon', 'trim'), L=('carbon', 'trim'), C=('paint1', 'trim'), X=('carbon', 'trim'), Gt=('trim', 'trim')) # изнанка крышек: рёбра и утеплитель
def cutv(q, d):
    """режет сетку по нулю числа d в вершинах: (где меньше нуля, остальное). Срез ровный, нормали прежние"""
    P, N, I = q['P'].astype('f8'), q['N'].astype('f8'), q['I']; s = d[I] < 0; k = s.sum(1); o = []
    for want in (True, False):
        full = I[k == (3 if want else 0)]; V, W, T = [P], [N], [full]; b = len(P)
        for cnt in (1, 2):
            J = I[k == cnt]; sj = s[k == cnt]
            if not len(J): continue
            odd = np.argmax(sj if cnt == 1 else ~sj, 1); r = np.arange(len(J)); a, u, v = J[r, odd], J[r, (odd + 1) % 3], J[r, (odd + 2) % 3]
            f = lambda i, j: (lambda t: (P[i] + (P[j] - P[i]) * t, N[i] + (N[j] - N[i]) * t))((d[i] / (d[i] - d[j]))[:, None])
            (p1, n1), (p2, n2) = f(a, u), f(a, v); m = len(J); V += [p1, p2]; W += [n1, n2]; i1 = b + np.arange(m); i2 = i1 + m; b += 2 * m
            T += [np.c_[a, i1, i2]] if (cnt == 1) == want else [np.c_[i1, u, v], np.c_[i1, v, i2]]
        T = np.concatenate(T)
        if not len(T): o.append(None); continue
        V, W = np.concatenate(V), np.concatenate(W); u, i = np.unique(T, return_inverse=True); n = W[u]; o.append({**{a: v for a, v in q.items() if a not in 'PNI'}, 'P': V[u].astype('f4'), 'N': (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)).astype('f4'), 'I': i.reshape(-1, 3).astype('i4')})
    return o
def refine(q, L=.10):
    """крупные грани делит пополам по длинной стороне, пока они длиннее L"""
    P, N, I = q['P'].astype('f8'), q['N'].astype('f8'), q['I'].astype('i8')
    for _ in range(12):
        e = np.stack([np.linalg.norm(P[I[:, (k + 1) % 3]] - P[I[:, k]], axis=1) for k in range(3)], 1); m = e.max(1) > L
        if not m.any(): break
        J = I[m]; k = e[m].argmax(1); r = np.arange(len(J)); a, b, c = J[r, k], J[r, (k + 1) % 3], J[r, (k + 2) % 3]; n = len(P) + r; P = np.r_[P, (P[a] + P[b]) / 2]; N = np.r_[N, (N[a] + N[b]) / 2]; I = np.r_[I[~m], np.c_[a, n, c], np.c_[n, b, c]]
    return {**q, 'P': P.astype('f4'), 'N': N.astype('f4'), 'I': I.astype('i4')}
class Foot:
    """след крышки сверху: расстояние до края, внутри меньше нуля"""
    def __init__(s, L=None, poly=None, S=.01):
        s.S = S; s.x0, s.z0 = -1.2, -2.6; s.nx, s.nz = 241, 521; X, Z = np.meshgrid(s.x0 + S * np.arange(s.nx), s.z0 + S * np.arange(s.nz), indexing='ij')
        if poly is not None: m = s.inpoly(poly, X, Z)
        else:
            b = cast_bvh(L); m = np.zeros((s.nx, s.nz), bool); l = np.min([q['P'].min(0) for q in L], 0); h = np.max([q['P'].max(0) for q in L], 0)
            for i in range(s.nx):
                if not l[0] - S < X[i, 0] < h[0] + S: continue
                for j in range(s.nz):
                    if l[2] - S < Z[0, j] < h[2] + S: m[i, j] = b.ray_cast(Vector((X[i, j], 3, Z[i, j])), Vector((0, -1, 0)), 4)[0] is not None
            for k, f in ((3, np.logical_or), (3, np.logical_and)): # щели и отверстия в крышке считаем крышкой
                for _ in range(k): n = np.pad(m, 1); m = f.reduce([n[1:-1, 1:-1], n[2:, 1:-1], n[:-2, 1:-1], n[1:-1, 2:], n[1:-1, :-2]])
        n = np.pad(m, 1); e = m & ~(n[2:, 1:-1] & n[:-2, 1:-1] & n[1:-1, 2:] & n[1:-1, :-2]); E = np.c_[X[e], Z[e]]; Q = np.c_[X.ravel(), Z.ravel()]; d = np.concatenate([np.sqrt(((Q[k:k + 4000, None] - E[None]) ** 2).sum(2).min(1)) for k in range(0, len(Q), 4000)]).reshape(m.shape); s.d = np.where(m, -d, d) - S / 2 * 0; s.m = m
    @staticmethod
    def inpoly(p, X, Z):
        p = np.array(p); r = np.zeros(X.shape, bool); q = np.roll(p, -1, 0)
        for (a, b), (c, d) in zip(p, q):
            if b == d: continue
            t = ((b > Z) != (d > Z)) & (X < (c - a) * (Z - b) / (d - b) + a); r ^= t
        return r
    def __call__(s, x, z):
        u = np.clip((np.asarray(x) - s.x0) / s.S, 0, s.nx - 1.001); v = np.clip((np.asarray(z) - s.z0) / s.S, 0, s.nz - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; D = s.d; return D[i, j] * (1 - a) * (1 - b) + D[i + 1, j] * a * (1 - b) + D[i, j + 1] * (1 - a) * b + D[i + 1, j + 1] * a * b
def polyf(p, x, z):
    """расстояние до замкнутого контура, внутри меньше нуля"""
    p = np.array(p, 'f8'); a = p; b = np.roll(p, -1, 0); Q = np.c_[np.ravel(x), np.ravel(z)]; d = np.full(len(Q), 9.)
    for u, v in zip(a, b): w = v - u; t = np.clip(((Q - u) @ w) / max(w @ w, 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(Q - u - t[:, None] * w, axis=1))
    return np.where(Foot.inpoly(p, Q[:, 0], Q[:, 1]), -d, d)
def under(paint, foot, mats, glassy=None, S=.029, dep=.020, cover=None, wh=()):
    """изнанка крышки: штампованные рёбра по краю и крест-накрест, между ними утеплитель, вырванные петли. Возвращает {материал: сетка}"""
    b = cast_bvh(paint); A = np.concatenate([q['P'] for q in paint]); l, h = A.min(0), A.max(0); xs = np.linspace(l[0], h[0], int((h[0] - l[0]) / S) + 2); zs = np.linspace(l[2], h[2], int((h[2] - l[2]) / S) + 2); cz, hz, hx = (l[2] + h[2]) / 2, (h[2] - l[2]) / 2, (h[0] - l[0]) / 2
    X, Z = np.meshgrid(xs, zs, indexing='ij'); D = foot(X, Z)
    # точки у края подтягиваем к самому краю, чтобы изнанка была с ровной кромкой
    gx, gz = (foot(X + .01, Z) - foot(X - .01, Z)) / .02, (foot(X, Z + .01) - foot(X, Z - .01)) / .02; g = np.maximum(np.hypot(gx, gz), .3); near = (D > -.012 - S * .5) & (D < S * .5 + .01); mv = np.where(near, -(D + .012), 0); X = X + gx / g * mv; Z = Z + gz / g * mv; D = foot(X, Z); Y = np.full(X.shape, np.nan)
    for i in range(X.shape[0]):
        for j in range(X.shape[1]):
            if D[i, j] < -.004:
                q = b.ray_cast(Vector((X[i, j], 0, Z[i, j])), Vector((0, 1, 0)), 4) # снизу: у капота с козырьком нужен нижний лист
                if q[0] is not None and (D[i, j] > -.05 or glassy is None or not glassy(X[i, j], Z[i, j])): Y[i, j] = q[0][1] - (.016 if cover and cover(X[i, j], Z[i, j]) else 0)
    Y0 = np.where(np.isnan(Y), 9, Y); Y1 = np.pad(Y0, 1, constant_values=9); lowr = np.minimum.reduce([Y1[1 + a:Y1.shape[0] - 1 + a, 1 + c:Y1.shape[1] - 1 + c] for a in (-1, 0, 1) for c in (-1, 0, 1)]); Y = np.where(np.isnan(Y), np.nan, np.maximum(lowr, Y - .03)) # в складках изнанка идёт ниже, иначе она протыкает краску
    u, v = X / hx, (Z - cz) / hz; sm = lambda e0, e1, t: (lambda k: k * k * (3 - 2 * k))(np.clip((t - e0) / (e1 - e0), 0, 1)); ln = lambda t, w: 1 - sm(w, w + .035, np.abs(t))
    rib = np.maximum.reduce([1 - sm(.075, .110, -D), ln((np.abs(X) - .10 - .55 * hx * (Z - l[2]) / (2 * hz)), .024), ln(Z - (l[2] + .52 * 2 * hz), .026)]); rib *= sm(.012, .035, -D); Y = Y - .009 - dep * rib
    for j_, h_ in enumerate(wh): Y[in_wheel(np.c_[X.ravel(), np.nan_to_num(Y.ravel(), nan=9.), Z.ravel()], (h_[0], h_[1], h_[2] + .014, h_[3]), j_ < 2, h_[3] + .02).reshape(Y.shape)] = np.nan # над колесом изнанки нет: там ход подвески
    ok = ~np.isnan(Y); V = np.c_[X.ravel(), np.nan_to_num(Y.ravel()), Z.ravel()]; n = X.shape[1]; F, G = [], []
    for i in range(X.shape[0] - 1):
        for j in range(n - 1):
            c = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; k = [p for p in c if ok[p]]
            if len(k) < 3: continue
            yy = [Y[p] for p in k]
            if max(yy) - min(yy) > .12: continue
            (F if np.mean([rib[p] for p in k]) > .42 else G).append([p[0] * n + p[1] for p in k])
    o = {}
    Q = smooth(V, tri(F + G), 50) if F + G else None
    if Q is None: return {}
    # нормали общие, чтобы на границе материалов не было шва; низ смотрит вниз
    for m, H in ((mats[0], F), (mats[1], G)):
        if not H: continue
        T = tri(H); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T[f[:, 1] > 0] = T[f[:, 1] > 0][:, ::-1]; o[m] = merge([o.get(m), smooth(V, T, 50)])
    # вырванные петли: согнутые пластины с рваным краем и болтами
    front = foot is not None and cz > 0; ze = (l[2] if front else h[2]); sg = 1 if front else -1; H = []
    for sx in (-1, 1):
        x = sx * hx * .62; z = ze
        for _ in range(60):
            if foot(x, z) < -.05: break
            z += sg * .01
        q = b.ray_cast(Vector((x, 3, z)), Vector((0, -1, 0)), 4)
        if q[0] is None: continue
        y = q[0][1] - .032; w = .034; a = np.array([(-w, .0, .0), (w, .0, .0), (w, -.004, -.045), (w * .5, -.018, -.074), (w * .2, -.010, -.058), (-w * .2, -.026, -.085), (-w * .55, -.012, -.060), (-w, -.006, -.05)]) * [1, 1, sg]; p = a + [x, y, z]; p[2:, 2] = np.where(sg > 0, np.maximum(p[2:, 2], z - .035), np.minimum(p[2:, 2], z + .035)); m = len(p); H.append(poly(np.r_[p, p - [0, .003, 0]], [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + [(k, (k + 1) % m, m + (k + 1) % m, m + k) for k in range(m)], sm=20)); H += [cyl((x + e, y - .002, z + sg * .015), (x + e, y - .012, z + sg * .015), .008, 6) for e in (-.018, .018)]
    if H: o['chrome'] = merge([o.get('chrome'), *H])
    return o
def cabin(P):
    """салон там, где у модели его нет: пол, борта, торпедо, потолок. Смотрит внутрь, снаружи не виден"""
    b = cast_bvh([q for (k, m), q in P.items() if m in ('paint1', 'paint2', 'gloss', 'trim', 'carbon', 'glass')]); o = []; ZS = np.linspace(-.82, .66, 14); YS = np.linspace(.20, .74, 7)
    def sheet(G, ref=(0, .62, -.05)):
        G = np.array(G); a, c = G.shape[:2]; T = tri([(i * c + j, i * c + j + 1, (i + 1) * c + j + 1, (i + 1) * c + j) for i in range(a - 1) for j in range(c - 1)]); V = G.reshape(-1, 3); n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); f = (n * (np.array(ref) - V[T].mean(1))).sum(); o.append(smooth(V, T if f > 0 else T[:, ::-1], 50))
    wx = lambda y, z: (lambda h: min(.80, (abs(h[0][0]) if h[0] is not None else .8) - .05))(b.ray_cast(Vector((0, y, z)), Vector((1, 0, 0)), 1.4))
    up = lambda x, z, d=1.5: (lambda h: h[0][1] if h[0] is not None else 1.)(b.ray_cast(Vector((x, .75, z)), Vector((0, 1, 0)), d))
    W_ = np.array([[wx(y, z) for y in YS] for z in ZS]); W_ = np.minimum(W_, W_.min(0)[None] + .06)
    for s_ in (1, -1): sheet([[(s_ * W_[i, j], y, z) for j, y in enumerate(YS)] for i, z in enumerate(ZS)])
    sheet([[(x * W_[i, 0], .20, z) for x in np.linspace(-1, 1, 5)] for i, z in enumerate(ZS)]); sheet([[(x * W_[0, 2], y, -.82) for x in np.linspace(-1, 1, 7)] for y in np.linspace(.2, .92, 7)])
# торпедо доходит до самого стекла: щели под ним не остаётся
    g = refine(P[('', 'glass')], .06)['P']; g = g[(g[:, 2] > .15) & (np.abs(g[:, 0]) < .80)]; XS = np.linspace(-1, 1, 9); gx = []
    for x in XS:
        m = g[np.abs(g[:, 0] - x * W_[-1, 3]) < .09]; m = m if len(m) else g; j = m[np.argmin(m[:, 1])]; gx.append((j[1], j[2]))
    dy = min(.78, min(v[0] for v in gx) - .02); sheet([[(x * W_[-1, 3], y, .60) for x in XS] for y in np.linspace(.2, dy, 4)], (0, .95, -.3)); sheet([[(x * L_(W_[-1, 3], max(W_[-1, 3], .70), t), dy + (v[0] + .012 - dy) * t ** 1.5, .60 + (v[1] + .03 - .60) * t) for x, v in zip(XS, gx)] for t in np.linspace(0, 1, 6)], (0, 1.6, -.4)); 
# потолок кончается там, где над головой уже стекло: у длинного капота лобовое начинается за рулём, и потолок закрывал дорогу
    gl = cast_bvh([P[('', 'glass')]]); hi = max(float(q['P'][:, 1].max()) for q in P.values()); y0 = max(.75, hi * .7)
    def top(x, z): h = b.ray_cast(Vector((x, y0, z)), Vector((0, 1, 0)), 1.5); g_ = gl.ray_cast(Vector((x, y0, z)), Vector((0, 1, 0)), 1.5); return (h[0][1] if h[0] is not None else 1.), g_[0] is not None and h[0] is not None and g_[3] < h[3] + .02
    zf = next((z for z in np.linspace(-.40, .12, 27) if sum(top(x * .52, z)[1] for x in np.linspace(-1, 1, 7)) > 3), .12)
    sheet([[(x * .52, min(top(x * .52, z)[0], hi - .03) - .018, z) for x in np.linspace(-1, 1, 7)] for z in np.linspace(-.72 if zf < -.2 else -.62, zf, 7)])
# стойки по бокам лобового: изнутри от них у части моделей остаются одни обрывки накладок. Лист стоит там, где луч из середины салона между лобовым и боковым стеклом упирается в кузов
    for s_ in (1, -1):
        R_ = []
        for y in np.linspace(.86, hi - .13, 9):
            A_, D_ = np.radians(np.arange(8, 112, 1.5)), []
            for t in A_:
                d = Vector((s_ * math.sin(t), 0, math.cos(t))); h = b.ray_cast(Vector((0, y, .05)), d, 2.5); g_ = gl.ray_cast(Vector((0, y, .05)), d, 2.5); D_.append((h[3] if h[0] is not None else 9., g_[0] is not None and (h[0] is None or g_[3] < h[3] + .035)))
            k = next((i for i in range(1, len(D_)) if D_[i - 1][1] and not D_[i][1]), None); e = None if k is None else next((i for i in range(k, len(D_)) if D_[i][1]), None)
            if e is None or not 1 <= e - k <= 30: R_.append(None); continue
            r0, r1 = min(D_[k - 1][0], D_[k][0]) - .02, min(D_[e - 1][0], D_[e][0]) - .02; R_.append([(s_ * math.sin(t) * r, y, .05 + math.cos(t) * r) for t, r in zip(np.linspace(A_[k] - .012, A_[e] - .012, 5), np.linspace(r0, r1, 5))])
        k = 0
        while k < len(R_):
            e = k
            while e < len(R_) and R_[e] is not None: e += 1
            if e - k > 1: sheet(R_[k:e], (0, 1., -.2))
            k = e + 1
    return merge(o)
def panel(i, q, m):
    """к какой снимаемой панели относится кусок кузова"""
    l, h = box_of(q); c = (l + h) / 2; e = h - l; A = area(q); ax = max(abs(l[0]), abs(h[0]))
    if ax > 1.005 and l[1] > .74 and h[2] < .95 and l[2] > -.1 and e[0] < .55 and c[1] < 1.1: return 'm' if c[0] > 0 else 'n'
    if not m.startswith('paint'): return None
    if abs(c[0]) < .08 and l[2] > .45 and l[1] > .34 and A > .7 and h[1] > .7: return 'h'
    if h[2] > 2.2 and l[1] < .32 and A < 2.6: return 'b'
    if l[2] < -2.2 and l[1] < .3 and h[1] < .8 and A < 1.6: return 'u'
    if l[2] < -1.7 and l[1] > .6 and abs(c[0]) < .08 and .25 < A < 1.7: return 't'
    if abs(c[0]) > .5 and l[2] < .1 and h[2] > .6 and h[2] < 1.05 and e[2] > .9 and .35 < A < 1.7 and l[1] < .7: return '' # двери не открываются и не отлетают, поэтому они часть кузова
    return ''
def swept(hb, ang=.41, up=.03):
    """объём, который занимает переднее колесо при любом повороте руля и ходе подвески: список поворотов"""
    return [(a, u) for a in np.linspace(-ang, ang, 7) for u in (0, up)]
def in_wheel(P, h, front, w):
    """кто из точек попадает в объём колеса h=(x, z, R, w)"""
    x, z, R, _ = h; s = np.sign(x); r = np.zeros(len(P), bool)
    for a, u in (swept(h) if front else [(0, 0), (0, .035)]):
        d = P - [x, R + u, z]; c, q = math.cos(a), math.sin(a); X = d[:, 0] * c - d[:, 2] * q; Z = d[:, 0] * q + d[:, 2] * c; r |= (np.abs(X) < w / 2 + .004) & (d[:, 1] ** 2 + Z ** 2 < (R + .005) ** 2)
    return r
def faces_in(q, f, step=.022):
    """какие грани попадают в объём f(точки): проверяем и середины крупных граней, не только вершины"""
    P, T = q['P'], q['I']; bad = f(P)[T].any(1); A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; ar = np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2
    for k in np.nonzero((ar > step * step) & ~bad)[0]: n = int(min(16, math.sqrt(ar[k]) / step + 1)); u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, n + 1)); m = u + v <= 1; bad[k] = f(A[k] + np.outer(u[m], B[k] - A[k]) + np.outer(v[m], C[k] - A[k])).any()
    return bad
def build(i, out, shots=None, vs='abdl'):
    import time; t0 = time.time(); o, hb = src(i); mp = MAP[i]; raw = collections.defaultdict(list); grids = []; rim = []; lost = collections.Counter(); hub = [(float(h[0]), float(h[1])) for h in hb]; RF, RB = float(hb[0][2]), float(hb[2][2]); nm, rimm = RIMS[i]
    WD = .286 * (1.0 if i != 'A' else 1.05), .286 * (1.12 if i != 'A' else 1.22); H4 = [(hub[k][0], hub[k][1], RF if k < 2 else RB, WD[k > 1]) for k in range(4)]
    stw = []
    for (n, m), q in o.items():
        g = mp['o'].get(n, mp['m'].get(m, mp['m'].get(re.sub(r'\.\d+$', '', m), '?')))
        for p in pieces(q):
            l, h = box_of(p); c = (l + h) / 2; wh = None
            if any(n == a_ and (b_ is None or m == b_) for a_, b_ in STW.get(i, [])) and abs(c[0] - .37) < .13 and .55 < c[1] < .85 and .2 < c[2] < .5 and (h - l).max() < .5: stw.append(p); continue
            for k, (x, z, R, w) in enumerate(H4):
                if x * c[0] > 0 and abs(c[2] - z) < R and abs(c[0]) > .55:
                    d = p['P'] - [0, R, z]
                    if np.sqrt((d[:, 1:] ** 2).sum(1)).max() < R * 1.035 and np.abs(p['P'][:, 0]).max() < abs(x) + .27: wh = k
            if wh is not None:
                if wh == 0 and m in rimm: rim.append((m, p))
                continue
            gg = g(c) if callable(g) else g
            if gg is None: continue
            if gg == '?': lost[m] += len(p['I']); gg = 'trim'
            if gg == 'rim': continue
            p['n'] = n; raw[gg].append(p)
    if lost: print(i, 'без пары:', dict(lost))
    for g, ax, L in GRID.get(i, []): # решётки заново
        q = merge([dict(P=v['P'], N=v['N'], I=v['I']) for (n, m), v in o.items() if n in L]); grids.append((g, regrid(q, ax, .025, .0036)))
    for n_, k_, lo_, half in LID[i]:
        ring = half + [(-x, z) for x, z in half[::-1] if x > 0]
        for m in raw:
            L = []
            for p in raw[m]:
                if p['n'] != n_: L.append(p); continue
                c = p['P'].astype('f8'); d = polyf(ring, c[:, 0], c[:, 2]); up = c[:, 1] < lo_; d = np.where(up, np.maximum(d, .02), d); a, b = cutv(p, d)
                if a is not None and area(a) > .1: a['pf'] = k_; L.append(a)
                elif a is not None: L.append(a)
                if b is not None: L.append(b)
            raw[m] = L
    # какие куски сняты с панелями
    par = collections.defaultdict(list); pt = []
    for m in raw:
        for p in raw[m]:
            v_ = PNL[i].get(p['n']); v_ = v_(p['P'].mean(0), np.ptp(p['P'], 0)) if callable(v_) else v_; f_ = p.pop('pf', None) or v_; st_ = f_ is not None; k = f_ if st_ else panel(i, p, m)
            if m.startswith('paint') or k or st_: p['pn'] = k or ''
            if m.startswith('paint') or (st_ and m != 'glass'): pt.append((k or '', p, area(p), m))
    cnt = collections.Counter(); [cnt.update({k: round(a, 2)}) for k, p, a, m in pt if k]; print(i, 'панели, м2:', dict(cnt))
    big = [(k, p) for k, p, a, m in pt if a > .02]; V = []; T = []; tg = []; b = 0
    for k, p in big: V.append(p['P']); T.append(p['I'] + b); tg += [k] * len(p['I']); b += len(p['P'])
    bv = BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(T).tolist(), epsilon=0)
    for m in raw:
        for p in raw[m]:
            k = p.pop('pn', None)
            if k is None: # мелочь едет вместе с панелью, на которой стоит
                k = ''
                if m not in ('glass', 'head', 'lens', 'lensr', 'brake', 'accent', 'signal') and area(p) < .45:
                    s = p['P'][np.linspace(0, len(p['P']) - 1, 9).astype(int)]; v = collections.Counter()
                    for x in s:
                        h = bv.find_nearest(Vector(x), .07); v[tg[h[2]] if h[0] is not None else ''] += 1
                    k, n_ = v.most_common(1)[0]; k = k if n_ > 6 and k in ('h', 'b', 'u', 't') else ''
            par[(k, m)].append(p)
    # отсеки: всё чужое, что загораживает мотор и багажник под крышкой, переносим в закладку f. Она видна, пока крышка на месте
    FT = {k: Foot([p for (q, m), L in par.items() if q == k and m != 'chrome' for p in L]) for k in 'ht' if any(q == k for q, m in par)}
    for (k, m) in list(par):
        if k or m not in ('trim', 'gap', 'gloss', 'carbon', 'chrome'): continue
        L = []
        for p in par[(k, m)]:
            if p['n'] in KEEP[i]: L.append(p); continue
            for q_, f in FT.items():
                if p is None: break
                c = p['P']; za, zd = ZB[i][:2] if q_ == 'h' else ZB[i][:1:-1]
                if c[:, 2].max() < za or c[:, 2].min() > zd or f(c[:, 0], c[:, 2]).min() > .3: continue
                r = refine(p); c = r['P'].astype('f8'); d = np.maximum.reduce([f(c[:, 0], c[:, 2]) + .003, za - c[:, 2], c[:, 2] - zd])
                if d.min() >= 0: continue
                a, p = cutv(r, d)
                if a is not None: par[('f', m)].append(a)
            if p is not None: L.append(p)
        par[(k, m)] = L
    P = {k: merge(v) for k, v in par.items() if v}; P = {k: v for k, v in P.items() if v is not None}
    for k in list(P):
        if k[1] in ('glass', 'lens'): P[k] = outer(P[k])
    if stw: P[('st', 'trim')] = merge(stw)
    lid = {k: Foot([q for (a, m), q in P.items() if a == k and m not in ('chrome',)]) for k in 'ht' if any(a == k for a, m in P)}
    # ниши: всё, что задевает колесо при повороте и ходе подвески, убираем, ставим чистый подкрылок
    # внешнюю краску не режем: у каждой машины свой предельный угол, при котором колесо её не касается
    skin = np.concatenate([q['P'] for (k, m), q in P.items() if m.startswith('paint')]); stv = .16
    for a in np.arange(.40, .15, -.02):
        n_ = 0
        for x, z, R, w in H4[:2]:
            for sg in (-1, 1): d = skin - [x, R, z]; c, q_ = math.cos(a * sg), math.sin(a * sg); X = d[:, 0] * c - d[:, 2] * q_; Z = d[:, 0] * q_ + d[:, 2] * c; n_ += int(((np.abs(X) < w / 2 - .006) & (d[:, 1] ** 2 + Z ** 2 < (R - .004) ** 2) & (np.abs(skin[:, 0]) > abs(x) + w / 2 - .06)).sum())
        if n_ < 6: stv = float(a); break
    print(i, 'предельный угол колёс', round(math.degrees(stv), 1))
    for (k, m), q in list(P.items()):
        if m in ('glass', 'lens', 'lensr', 'head', 'brake'): continue
        def f(P, pt=m.startswith('paint')): # у краски режем только внутреннюю стенку арки, наружное крыло не трогаем
            r = np.zeros(len(P), bool)
            for j, h in enumerate(H4): r |= in_wheel(P, h if pt else (h[0], h[1], h[2] + .006, h[3]), j < 2, h[3] + (0 if pt else .010)) & (~np.bool_(pt) | ((P[:, 0] * np.sign(h[0]) < abs(h[0]) - .03) & (P[:, 1] < h[2] * 1.6)))
            return r
        t = faces_in(q, f)
        if t.any(): P[(k, m)] = {**q, 'I': q['I'][~t]}
    # край арки: до какого x по каждому углу доходит крыло
    bp = cast_bvh([q for (k, m), q in P.items() if m in ('paint1', 'paint2', 'carbon', 'gloss', 'trim')]); L_ = []; AN = np.linspace(-.50, math.pi + .50, 33); LIP = []
    for j, (x, z, R, w) in enumerate(H4):
        sg = np.sign(x); e = []
        for a in AN:
            d = Vector((0, math.sin(a), math.cos(a))); lip = None
            for X in np.arange(abs(x) + .24, abs(x) - w / 2, -.006):
                h = bp.ray_cast(Vector((sg * X, R, z)) + d * (R * .6), d, R * .4 + .17)
                if h[0] is not None and h[0][1] > .06: lip = X; break
            e.append(lip)
        ok = [k for k, v in enumerate(e) if v is not None]; e = np.array([e[min(ok, key=lambda q: abs(q - k))] if v is None else v for k, v in enumerate(e)]); e = np.minimum(e, np.r_[e[1:], e[-1:]]); e = np.minimum(e, np.r_[e[:1], e[:-1]]); LIP.append(e)
        for (k, m), q in list(P.items()): # всё, что внутри ниши, заменяет подкрылок
            Q = q['P']; c = Q[q['I']].mean(1) - [0, R, z]; same = c[:, 0] * sg > 0; rad = np.hypot(c[:, 1], c[:, 2]); an = np.arctan2(c[:, 1], c[:, 2]); an = np.where(an < -math.pi / 2, an + math.tau, an); lp = np.interp(an, AN, e); t = same & (rad < R + .062) & (np.abs(c[:, 0]) < lp - .020) & (np.abs(c[:, 0]) > abs(x) - w / 2 - (.17 if j < 2 else .03)) & (an > -.55) & (an < math.pi + .55)
            if m in ('paint1', 'paint2', 'carbon', 'gloss'): # наружная кожа крыла остаётся, даже если лежит в паре сантиметров над шиной
                n_ = np.cross(Q[q['I'][:, 1]] - Q[q['I'][:, 0]], Q[q['I'][:, 2]] - Q[q['I'][:, 0]]); n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-12); t &= (n_[:, 1] * c[:, 1] + n_[:, 2] * c[:, 2]) / np.maximum(rad, 1e-6) < .15
            if m not in ('head', 'lens', 'lensr', 'brake', 'signal', 'glass') and t.any(): P[(k, m)] = {**q, 'I': q['I'][~t]}
        # наружная кожа рядом с колесом: подкрылок обязан остаться под ней, даже где капот нависает ниже верха шины
        near = []
        for (k, m), q in P.items():
            if m not in ('paint1', 'paint2', 'carbon', 'gloss', 'trim'): continue
            Q = q['P']; c = Q[q['I']].mean(1) - [0, R, z]; n_ = np.cross(Q[q['I'][:, 1]] - Q[q['I'][:, 0]], Q[q['I'][:, 2]] - Q[q['I'][:, 0]]); t = (c[:, 0] * sg > .1) & (np.hypot(c[:, 1], c[:, 2]) < .95) & (n_[:, 1] * c[:, 1] + n_[:, 2] * c[:, 2] > 0)
            if t.any(): near.append(dict(P=Q, I=q['I'][t]))
        bq = cast_bvh(near); xi = abs(x) - w / 2 - (.185 if j < 2 else .045); S = []
        for a, lp in zip(AN, e):
            row = []; d = Vector((0, math.sin(a), math.cos(a)))
            for t in np.linspace(0, 1, 8):
                X = xi + (lp - .010 - xi) * t; o_ = Vector((sg * X, R, z)); h = bq.ray_cast(o_ + d * (R * .72), d, .7); lim = h[3] + R * .72 - .004 if h[0] is not None else 9.; rr = min(R + .055, lim); row.append((sg * X, max(R + rr * math.sin(a), .10), z + rr * math.cos(a)))
            S.append(row)
        V = np.array(S).reshape(-1, 3); Fc = [(a * 8 + b_, a * 8 + b_ + 1, (a + 1) * 8 + b_ + 1, (a + 1) * 8 + b_) for a in range(len(AN) - 1) for b_ in range(7)]; T = tri(Fc); c0 = np.array([0, R, z]); f = V[T].mean(1) - c0; f[:, 0] = 0; nn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        L_.append(smooth(V, T[:, ::-1] if (nn * f).sum() > 0 else T, 60)); C_ = np.r_[[[sg * xi, R, z]], np.array(S)[:, 0]]; T = np.array([(0, k + 1, k + 2) for k in range(len(AN) - 1)]); nn = np.cross(C_[T[:, 1]] - C_[T[:, 0]], C_[T[:, 2]] - C_[T[:, 0]]); L_.append(smooth(C_, T if nn[:, 0].sum() * sg > 0 else T[:, ::-1], 60))
    P[('', 'inner')] = merge(L_ + ([P[('', 'inner')]] if ('', 'inner') in P else []))
    # пол: сплошной, чтобы при кувырке машина не была пустой
    lo = np.concatenate([q['P'] for (k, m), q in P.items() if m not in ('inner',)]); z0, z1 = lo[:, 2].min() + .52, lo[:, 2].max() - .42; yb = FLOOR.get(i) or max(.105, float(np.percentile(lo[(np.abs(lo[:, 2]) < .8), 1], .5)) + .008); zf, zr = hub[0][1], hub[2][1]; xi = min(abs(hub[0][0]), abs(hub[2][0])) - .27; xs = min(abs(hub[0][0]), abs(hub[2][0])) + .02
    fl = []
    for (xa, za, zb) in ((xi, z0, z1), (xs, zr + RB + .11, zf - RF - .11)): fl.append(box((0, yb + .006, (za + zb) / 2), (xa * 2, .010, zb - za), 0, 1))
    P[('f', 'gap')] = merge([P.get(('f', 'gap')), *fl])
    # чужое плоское днище тоже в закладку: когда машину видно снизу, вместо него настоящее (bay.py)
    zb_, zf_ = BEL[i]; bel = [(-xi, zb_), (xi, zb_), (xi, zr + RB + .11), (xs, zr + RB + .11), (xs, zf - RF - .11), (xi, zf - RF - .11), (xi, zf_), (-xi, zf_), (-xi, zf - RF - .11), (-xs, zf - RF - .11), (-xs, zr + RB + .11), (-xi, zr + RB + .11)]
    for (k, m) in list(P):
        if k or m not in ('trim', 'gap', 'gloss', 'carbon', 'paint2', 'paint1', 'inner'): continue
        q = P[(k, m)]; Q, T = q['P'].astype('f8'), q['I']; n_ = np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]]); n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-12); c = Q[T]; t = (np.abs(n_[:, 1]) > .6) & (c[:, :, 1].max(1) < yb + .085) & (c[:, :, 2].max(1) > zb_) & (c[:, :, 2].min(1) < zf_)
        if not t.any(): continue
        r = refine({**q, 'I': T[t]}); d = polyf(bel, r['P'][:, 0], r['P'][:, 2]); a, b = cutv(r, d)
        if a is None: continue
        P[('f', m)] = merge([P.get(('f', m)), a]); P[(k, m)] = merge([{**q, 'I': T[~t]}, b])
        if P[(k, m)] is None: del P[(k, m)]
    # перегородки внутри носа и кормы: сквозь решётку видно темноту, а не улицу за машиной
    ba = cast_bvh([q for (k, m), q in P.items() if m not in ('glass', 'lens', 'lensr')]); cells = []; zmin, zmax = lo[:, 2].min(), lo[:, 2].max(); cs = .045
    for zc, fc in ((zmax - .34, 1), (zmax - .52, 1), (zmax - .74, 1), (zmin + .30, -1), (zmin + .46, -1), (zmin + .66, -1)):
        for X in np.arange(-.99, 1., cs):
            for Y in np.arange(.13, .95, cs):
                p = Vector((X + cs / 2, Y + cs / 2, zc)); h = ba.ray_cast(p, Vector((0, 1, 0)), 1.2)
                if h[0] is None or h[3] < cs * 1.3: continue
                l_, r_ = ba.ray_cast(p, Vector((1, 0, 0)), 1.6), ba.ray_cast(p, Vector((-1, 0, 0)), 1.6)
                if l_[0] is None or r_[0] is None or min(l_[3], r_[3]) < cs * .75: continue
                if any(abs(X) > abs(x) - w / 2 - .06 and abs(zc - z) < R + .08 for x, z, R, w in H4): continue
                d = ba.ray_cast(p, Vector((0, -1, 0)), .8)
                if d[0] is not None and d[3] < cs * .75: continue
                cells.append([(X, Y, zc), (X + cs, Y, zc), (X + cs, Y + cs, zc), (X, Y + cs, zc)][::fc])
    if cells: V = np.array(cells).reshape(-1, 3); T = np.array([t for k in range(len(cells)) for t in ((4 * k, 4 * k + 1, 4 * k + 2), (4 * k, 4 * k + 2, 4 * k + 3))]); P[('f', 'inner')] = merge([P.get(('f', 'inner')), smooth(V, T, 30)])
    # тёмное стекло там, где у модели нет салона
    if i in 'LCW':
        P[('in', 'trim')] = cabin(P)
        g = P[('', 'glass')]; P[('', 'inner')] = merge([P[('', 'inner')], dict(P=g['P'] - g['N'] * .022, N=g['N'], I=g['I'])]) # снаружи глухая тонировка, изнутри прозрачно
        g = P.get(('t', 'glass'))
        if g is not None: P[('f', 'inner')] = merge([P.get(('f', 'inner')), dict(P=g['P'] - g['N'] * .022, N=g['N'], I=g['I'])]) # стекло над мотором: пока отсек не нужен, под ним темно
    # упрощение и дальняя модель
    tot = collections.Counter(); [tot.update({m: len(q['I'])}) for (k, m), q in P.items()]; res = {}
    for (k, m), q in P.items():
        n = len(q['I']); q = {a: v for a, v in q.items() if a in ('P', 'N', 'I')}
        if not n: continue
        a = max(60, int(MORE.get(i, {}).get(m, BUD.get(m, 8000)) * n / tot[m])); b_ = int(FAR.get(m, 600) * n / tot[m]); a = min(a, 2400) if k == 'f' else a; res[f'L0_{i}{k}_{m}'] = fit(q, a)
        if b_ > 12: res[f'L1_{i}{k}_{m}'] = fit(q, b_, 3e-4)
    for g, q in grids: # вблизи настоящие соты, вдали тёмная сетка одним листом
        if q is not None: res[f'L0_{i}_{g}'] = merge([res.get(f'L0_{i}_{g}'), q]); res[f'L1_{i}_gap'] = merge([res.get(f'L1_{i}_gap'), reduce(q, max(60, len(q['I']) // 24))])
    res = {k: q for k, q in res.items() if q is not None and len(q['I'])}
    print(i, 'треугольников', sum(tot.values()), '-> L0', sum(len(q['I']) for k, q in res.items() if k[:2] == 'L0'), 'L1', sum(len(q['I']) for k, q in res.items() if k[:2] == 'L1'), round(time.time() - t0), 'с', flush=True)
    for lod, rays in (("L0", 20), ("L1", 12)):
        S = [q for k, q in res.items() if k[:2] == lod and not re.search(r'_(glass|lens|lensr)$', k) and True]; gv = np.array([[-9, 0, -9], [9, 0, -9], [9, 0, 9], [-9, 0, 9]], 'f8'); b = cast_bvh(S + [dict(P=gv, I=np.array([[0, 2, 1], [0, 3, 2]]))])
        for k, q in res.items():
            if k[:2] == lod:
                if re.search(r'_(glass|lens|lensr)$', k): q['ao'] = np.ones(len(q['P']), 'f4')
                else: ao(q, b, rays, .42, .95)
    # изнанка панелей: её видно, когда панель летит. Затенение считаем без машины вокруг
    for k in 'htbu':
        L = [q for (a, m), q in P.items() if a == k and m.startswith('paint')] + [q for (a, m), q in P.items() if a == k and k == 't' and m in ('gloss', 'glass', 'trim') and area(q) > .2]
        if not L: continue
        if k in 'ht': gl = P.get((k, 'glass')); gb = cast_bvh([gl]) if gl is not None else None; U_ = under(L, lid[k], UND.get(i + k, UND[i]), (lambda x, z: gb.ray_cast(Vector((x, 3, z)), Vector((0, -1, 0)), 4)[0] is not None) if gb else None, cover=(lambda b_: lambda x, z: b_.ray_cast(Vector((x, 0, z)), Vector((0, 1, 0)), 4)[0] is None)(cast_bvh([q for q in L if q is P.get((k, 'paint1')) or q is P.get((k, 'paint2'))])) if k == 't' and i in 'AC' else None, wh=H4)
        else: q = merge([reduce(q, 1100) for q in L if area(q) > .05]); U_ = dict(trim=dict(P=q['P'] - q['N'] * .007, N=-q['N'], I=q['I'][:, ::-1]))
        bb = cast_bvh(L + list(U_.values()))
        for m, q in U_.items():
            for lod, r in (('L0', q), ('L1', reduce(q, max(60, len(q['I']) // 4)))): r = ao({**r}, bb, 16, .25, .8); kk = f'{lod}_{i}{k}_{m}'; res[kk] = merge([res.get(kk), r])
    # диск: спицы своей машины под общую шину
    if rim:
        q = {}
        for m, p in rim: q.setdefault(m, []).append(p)
        x, z, R, w = H4[0]; A = np.concatenate([p['P'] for _, p in rim]) - [x, R, z]; C2 = A[:, [0, 2]] - A[:, [0, 2]].mean(0); r_ = np.hypot(A[:, 1], np.hypot(A[:, 0], A[:, 2])); u, s_, vt = np.linalg.svd(np.cov(A.T)); ax_ = u[:, 2] if s_[2] < s_[1] * .8 else np.array([1., 0, 0]); ax_ = ax_ * np.sign(ax_[0]); yaw = math.atan2(ax_[2], ax_[0]); print(i, 'диск повёрнут на', round(math.degrees(yaw), 1)); c, s = math.cos(-yaw), math.sin(-yaw); RM = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); out_ = {}
        for m in q: a = merge(q[m]); a['P'] = (a['P'] - [x, R, z]) @ RM.T; a['N'] = a['N'] @ RM.T; out_[m] = a
        A = np.concatenate([a['P'] for a in out_.values()]); rr = np.hypot(A[:, 1], A[:, 2]); ro = np.percentile(rr, 99.7); xo = np.percentile(A[rr > ro * .9][:, 0], 99); k = .2660 / ro; print(i, 'радиус диска', round(ro, 3), 'край', round(float(xo), 3), 'сжатие', round(k * R / .362, 3))
        np.savez_compressed(f'{MO}/rim_{i}.npz', k=k, xo=xo, **{f'{m}|{a}': v for m, d in out_.items() for a, v in d.items()})
    glbio.save_npz(res, f'{out}/{i}.npz'); rec = dict(hubs=[[round(h[0], 3), round(h[1], 3)] for h in H4], RA=[round(RF, 3), round(RB, 3)], W=[round(WD[0] / .2864, 3), round(WD[1] / .2864, 3)], L=[round(float(lo[:, 2].max()), 3), round(float(lo[:, 2].min()), 3)], H=round(float(lo[:, 1].max()), 3), floor=round(yb, 3), st=round(stv, 2));
    if stw: a_ = P[('st', 'trim')]['P']; ctr = (a_.min(0) + a_.max(0)) / 2; u_, s__, _ = np.linalg.svd(np.cov((a_ - a_.mean(0)).T)); ax = u_[:, 2] * -np.sign(u_[2, 2]); rec.update(stc=[round(float(v), 3) for v in ctr], sta=[round(float(v), 3) for v in ax])
    print(i, 'cfg', json.dumps(rec), round(time.time() - t0), 'с', flush=True); json.dump(rec, open(f'{MO}/cfg_{i}.json', 'w'))
    if shots:
        sc = studio.scene(False, 1100, 20); os.makedirs(shots, exist_ok=True); w8 = os.path.join(HERE, 'wheels.npz'); studio.show(sc, {**res, **(glbio.load_npz(w8) if os.path.exists(w8) else {})}, i, {i: ([list(h[:2]) for h in H4], RF, rec['W'])}); studio.shoot(sc, i, shots, vs)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    if a[0] == 'src': [read(i) for i in a[1].split()]
    if a[0] == 'view': [view(i, a[2], a[3]) for i in a[1].split()]
    if a[0] == 'build': [build(i, a[2], *(a[3:5])) for i in a[1].split()]
