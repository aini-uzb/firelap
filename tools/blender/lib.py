"""Кирпичики для моделирования машин. Координаты игры: x вправо, y вверх, z вперёд."""
import sys, os, math
import numpy as np, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glbio
TAU = math.tau
rng = np.random.default_rng(7)

def fnorm(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); a = np.linalg.norm(n, axis=1); return n / np.maximum(a, 1e-14)[:, None], a

def weld(V, eps=1e-5):
    _, f, i = np.unique(np.round(V / eps).astype('i8'), axis=0, return_index=True, return_inverse=True); return f, i.ravel()

def smooth(V, T, ang=38):
    """нормали по площади граней: ровные плоскости остаются ровными, фаски их не заваливают"""
    V = np.asarray(V, 'f8'); T = np.asarray(T, 'i8'); f, i = weld(V); T = i[T]; V = V[f]
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; n, a = fnorm(V, T); k = a > 1e-12; T, n, a = T[k], n[k], a[k]
    co = T.ravel(); fc = np.repeat(np.arange(len(T)), 3); o = np.argsort(co, kind='stable'); cs = co[o]; st = np.searchsorted(cs, np.arange(len(V))); en = np.searchsorted(cs, np.arange(len(V)), 'right'); cnt = (en - st)[co]
    A = np.repeat(np.arange(len(co)), cnt); off = np.arange(len(A)) - np.repeat(np.cumsum(cnt) - cnt, cnt); B = o[st[co[A]] + off]
    ok = (n[fc[A]] * n[fc[B]]).sum(1) > math.cos(math.radians(ang)); N = np.zeros((len(co), 3)); np.add.at(N, A[ok], n[fc[B[ok]]] * a[fc[B[ok]], None])
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); key = np.c_[co, np.round(N * 400).astype('i8')]; _, u, r = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return dict(P=V[co[u]].astype('f4'), N=N[u].astype('f4'), I=r.ravel().reshape(-1, 3).astype('i4'))

def tri(F):
    o = []
    for f in F:
        for k in range(1, len(f) - 1): o.append((f[0], f[k], f[k + 1]))
    return np.array(o, 'i8').reshape(-1, 3)

def poly(V, F, bev=0, seg=2, ang=30, sm=38, fix=True, sub=0):
    """многогранник с фаской на рёбрах острее ang"""
    bm = bmesh.new(); vs = [bm.verts.new([float(x) for x in v]) for v in V]
    for f in F:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    if fix: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev:
        E = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(ang)]
        bmesh.ops.bevel(bm, geom=E, offset=bev, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)
    if sub: bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=sub, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update()
    P = np.array([v.co[:] for v in bm.verts]); T = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); return smooth(P, T, sm)

def merge(L):
    L = [q for q in L if q is not None and len(q['I'])]
    if not L: return None
    o = {}; b = 0; I = []
    for q in L: I.append(q['I'] + b); b += len(q['P'])
    for k in ('P', 'N'): o[k] = np.concatenate([q[k] for q in L])
    for k, d in (('ao', None), ('col', 3), ('uv', 2)):
        if any(k in q for q in L): o[k] = np.concatenate([q[k] if k in q else np.ones(len(q['P']) if d is None else (len(q['P']), d), 'f4') for q in L])
    o['I'] = np.concatenate(I); return o

def xf(q, M=None, t=None, s=None):
    """матрица 3x3, сдвиг, масштаб по осям; зеркало переворачивает грани"""
    P, N, I = q['P'].astype('f8'), q['N'].astype('f8'), q['I']; A = np.eye(3) if M is None else np.array(M, 'f8')
    if s is not None: A = A @ np.diag(np.broadcast_to(np.array(s, 'f8'), 3))
    P = P @ A.T; N = N @ np.linalg.inv(A); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    if t is not None: P = P + np.array(t, 'f8')
    if np.linalg.det(A) < 0: I = I[:, ::-1]
    return {**q, 'P': P.astype('f4'), 'N': N.astype('f4'), 'I': I.astype('i4')}
def rot(ax, a):
    c, s = math.cos(a), math.sin(a); return np.array(dict(x=[[1, 0, 0], [0, c, -s], [0, s, c]], y=[[c, 0, s], [0, 1, 0], [-s, 0, c]], z=[[c, -s, 0], [s, c, 0], [0, 0, 1]])[ax])
def mirror(q): return xf(q, s=(-1, 1, 1))
def both(q): return merge([q, mirror(q)])
def ringN(q, n, a0=0): return merge([xf(q, rot('x', a0 + TAU * k / n)) for k in range(n)])

def lathe(prof, n=64, ang=30, closed=True, ax='x', a0=0, a1=TAU):
    """prof: (радиус, вдоль оси) по порядку; ось x"""
    full = abs(a1 - a0 - TAU) < 1e-6; m = len(prof); k = n if full else n + 1; V = []
    for i in range(k):
        a = a0 + (a1 - a0) * i / n
        for r, x in prof: V.append((x, r * math.cos(a), r * math.sin(a)))
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) % k * m + (j + 1) % m, (i + 1) % k * m + j) for i in range(n) for j in range(m if closed else m - 1)]
    if closed and not full: F += [tuple(range(m)), tuple((k - 1) * m + j for j in range(m))[::-1]]
    q = poly(V, F, sm=ang, fix=closed)
    if ax == 'z': q = xf(q, [[0, 0, 1], [0, 1, 0], [-1, 0, 0]]) if 0 else xf(q, rot('y', -math.pi / 2))
    if ax == 'y': q = xf(q, rot('z', math.pi / 2))
    return q

def loft(S, cap=True, sm=38, bev=0, closed=True):
    """сечения одинаковой длины [(точки), ...]"""
    S = [np.asarray(s, 'f8') for s in S]; m = len(S[0]); V = np.concatenate(S)
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(len(S) - 1) for j in range(m if closed else m - 1)]
    if cap and closed: F += [tuple(range(m))[::-1], tuple((len(S) - 1) * m + j for j in range(m))]
    return poly(V, F, sm=sm, bev=bev, fix=closed)

def box(c, s, bev=.004, seg=2, R=None):
    V = np.array([(x, y, z) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * s
    if R is not None: V = V @ np.array(R).T
    return poly(V + np.array(c), [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], bev, seg)
def cyl(a, b, r, n=16, r2=None, bev=0, cap=True):
    a, b = np.array(a, 'f8'), np.array(b, 'f8'); d = b - a; L = np.linalg.norm(d); d /= L; u = np.cross(d, (0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(d, u); r2 = r if r2 is None else r2
    ring = lambda c, r: [c + r * (u * math.cos(TAU * k / n) + v * math.sin(TAU * k / n)) for k in range(n)]
    S = [ring(a, r), ring(b, r2)] if not bev else [ring(a, r - bev), ring(a + d * bev, r), ring(b - d * bev, r2), ring(b, r2 - bev)]
    return loft(S, cap=cap, sm=40)
def tube(pts, r, n=10, sm=60):
    """трубка по точкам"""
    p = np.array(pts, 'f8'); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); u = np.cross(t[0], (0, 1, 0) if abs(t[0][1]) < .9 else (1, 0, 0)); S = []
    for k in range(len(p)):
        u = u - t[k] * (u @ t[k]); u /= np.linalg.norm(u); v = np.cross(t[k], u); rr = r[k] if hasattr(r, '__len__') else r; S.append([p[k] + rr * (u * math.cos(TAU * j / n) + v * math.sin(TAU * j / n)) for j in range(n)])
    return loft(S, sm=sm)

def cast_bvh(L):
    V = []; T = []; b = 0
    for q in L: V.append(q['P']); T.append(q['I'] + b); b += len(q['P'])
    return BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(T).tolist(), epsilon=0)
_hs = {}
def ao(q, bvh, rays=36, dist=.35, k=1., ground=None):
    """затенение в вершинах лучами по полусфере"""
    if rays not in _hs:
        i = np.arange(rays) + .5; ph = i * 2.399963; ct = np.sqrt(1 - i / rays); s = np.sqrt(1 - ct * ct); _hs[rays] = np.c_[s * np.cos(ph), s * np.sin(ph), ct]
    H = _hs[rays]; P, N = q['P'].astype('f8'), q['N'].astype('f8'); u = np.cross(N, np.where(np.abs(N[:, :1]) < .9, [[1., 0, 0]], [[0, 1., 0]])); u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9); v = np.cross(N, u); O = P + N * .0025; out = np.zeros(len(P)); rc = bvh.ray_cast
    for i in range(len(P)):
        D = H[:, :1] * u[i] + H[:, 1:2] * v[i] + H[:, 2:] * N[i]; o = Vector(O[i]); a = 0.
        for d in D:
            h = rc(o, Vector(d), dist)
            if h[0] is None: a += 1
            else: a += (h[3] / dist) ** .7 * .9
        out[i] = a / rays
    q['ao'] = np.clip(1 - (1 - out) * k, .02, 1).astype('f4'); return q

def decimate(q, ratio, sm=45):
    """упрощение для дальнего вида"""
    f, i = weld(q['P'], 1e-4); V = q['P'][f]; T = i[q['I']]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    me = bpy.data.meshes.new('d'); me.from_pydata(V.tolist(), [], T.tolist()); o = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = e.to_mesh(); P = np.zeros(len(r.vertices) * 3); r.vertices.foreach_get('co', P); r.calc_loop_triangles(); t = np.zeros(len(r.loop_triangles) * 3, 'i4'); r.loop_triangles.foreach_get('vertices', t); e.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    o = smooth(P.reshape(-1, 3), t.reshape(-1, 3), sm)
    if 'ao' in q or 'col' in q:
        from mathutils.kdtree import KDTree
        kd = KDTree(len(q['P']))
        for j, p in enumerate(q['P']): kd.insert(p, j)
        kd.balance(); idx = []
        for p, n in zip(o['P'], o['N']):
            c = kd.find_n(p, 6); idx.append(max(c, key=lambda h: float(np.dot(q['N'][h[1]], n)) - h[2] * 30)[1])
        for a in ('ao', 'col'):
            if a in q: o[a] = q[a][idx]
    return o
def tris(d): return sum(len(q['I']) for q in d.values())
