"""Кирпичики для значков. Координаты игры: x вправо, y вверх, z к зрителю (нос машины смотрит на зрителя).
Предмет собирается из деталей put(...), потом сам приводится к одному размеру, свет и камера у всех одни.
Т() это доля петли от 0 до 1: у неподвижного значка всегда 0, у живого меняется от кадра к кадру."""
import sys, os, math, json
import numpy as np, bpy
HERE = os.path.dirname(os.path.abspath(__file__)); BL = os.path.join(HERE, '..', 'blender'); sys.path[:0] = [HERE, BL]
from lib import poly, smooth, merge, xf, rot, lathe, loft, box, cyl, tube, weld, mirror, both, TAU
import glbio
from mathutils import Vector, Matrix
MODELS = 'D:/GameTools/models'
A = lambda *a: np.array(a, 'f8')
D = math.radians
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, 'f8') - a) / (b - a), 0, 1))
rx, ry, rz = (lambda a: rot('x', D(a))), (lambda a: rot('y', D(a))), (lambda a: rot('z', D(a)))
PARTS = []
class Live: t = 0.
T = lambda: Live.t
osc = lambda k=1, p=0: math.sin(TAU * (k * Live.t + p))   # качание, стыкуется само с собой

# ---------- детали
def put(q, m, t=None, R=None, s=None, fit=True):
    """кладёт деталь: поворот, потом сдвиг. fit=False: не учитывать при вписывании в клетку"""
    if t is not None or R is not None or s is not None: q = xf(q, R, t, s)
    PARTS.append((q, m, fit)); return q
class group:
    """всё, что положено внутри, поворачивается и сдвигается вместе"""
    def __init__(s, t=None, R=None, k=None): s.a = (R, t, k)
    def __enter__(s): s.n = len(PARTS)
    def __exit__(s, *e):
        for i in range(s.n, len(PARTS)): q, m, f = PARTS[i]; PARTS[i] = (xf(q, *s.a), m, f)

# ---------- плоские контуры
def rc(P, r, n=6):
    """скругляет углы многоугольника; r число или список по углам"""
    P = [A(*p) for p in P]; o = []; m = len(P)
    for i, p in enumerate(P):
        a, b = P[i - 1] - p, P[(i + 1) % m] - p; la, lb = np.linalg.norm(a), np.linalg.norm(b); a, b = a / la, b / lb; q = r[i] if hasattr(r, '__len__') else r
        w = math.acos(np.clip(a @ b, -1, 1)); t = q / max(math.tan(w / 2), 1e-6); t = min(t, la * .49, lb * .49); q = t * math.tan(w / 2)
        if q < 1e-5 or w > math.pi - .02: o.append(p); continue
        c = p + (a + b) / np.linalg.norm(a + b) * q / math.sin(w / 2); s, e = p + a * t - c, p + b * t - c; a0 = math.atan2(s[1], s[0]); d = (math.atan2(e[1], e[0]) - a0 + math.pi) % TAU - math.pi
        for k in range(n + 1): g = a0 + d * k / n; o.append(c + q * A(math.cos(g), math.sin(g)))
    return np.array(o)
def circ(r, c=(0, 0), n=56, a0=0, sy=1): a = a0 + np.arange(n) * TAU / n; return np.c_[c[0] + r * np.cos(a), c[1] + r * sy * np.sin(a)]
def rrect(w, h, r, c=(0, 0), n=8): return rc([(c[0] - w / 2, c[1] - h / 2), (c[0] + w / 2, c[1] - h / 2), (c[0] + w / 2, c[1] + h / 2), (c[0] - w / 2, c[1] + h / 2)], r, n)
def star(n, R, r, a0=90, f=0, g=None):
    a = D(a0) + np.arange(2 * n) * math.pi / n; k = np.where(np.arange(2 * n) % 2 == 0, R, r); P = np.c_[k * np.cos(a), k * np.sin(a)]; return rc(P, [f if i % 2 == 0 else (g if g is not None else f) for i in range(2 * n)]) if f else P
def gear(n, R, r, w=.5, tw=.34, f=.03):
    """n зубьев, R вершины, r впадины, w ширина зуба у корня, tw у вершины (доли шага)"""
    P = []; q = TAU / n
    for k in range(n):
        a = k * q
        for d, z in ((-w / 2, r), (-tw / 2, R), (tw / 2, R), (w / 2, r)): P.append((z * math.sin(a + d * q), z * math.cos(a + d * q)))
    return rc(P[::-1], f)
def arcband(R0, R1, a0, a1, n=40, cap=0):
    a = np.radians(np.linspace(a0, a1, n)); m, h = (R0 + R1) / 2, (R1 - R0) / 2; O = np.c_[R1 * np.cos(a), R1 * np.sin(a)]; I = np.c_[R0 * np.cos(a), R0 * np.sin(a)][::-1]
    if not cap: return np.r_[O, I]
    t = np.linspace(0, math.pi, 10)[1:-1]; e = lambda g, sg: np.array([(m + h * math.cos(x)) * A(math.cos(g), math.sin(g)) + h * math.sin(x) * sg * A(-math.sin(g), math.cos(g)) for x in t]); return np.r_[O, e(a[-1], 1), I, e(a[0], -1)[::-1]]
def bez(*C, n=24):
    """гладкая кривая через точки (Кэтмулл-Ром)"""
    C = np.array(C, 'f8'); C = np.r_[[2 * C[0] - C[1]], C, [2 * C[-1] - C[-2]]]; o = []
    for i in range(1, len(C) - 2):
        p = C[i - 1:i + 3]
        for t in np.linspace(0, 1, n, endpoint=False): o.append(.5 * ((2 * p[1]) + (p[2] - p[0]) * t + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * t * t + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * t ** 3))
    return np.array(o + [C[-2]])
def ribbon(P, w):
    """полоса ширины w (число или список) вдоль плоской кривой -> контур"""
    P = np.array(P, 'f8'); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.c_[-t[:, 1], t[:, 0]]; w = np.broadcast_to(np.asarray(w, 'f8') / 2, len(P))[:, None]; return np.r_[P + n * w, (P - n * w)[::-1]]
turn = lambda P, a, t=(0, 0), s=1: (np.asarray(P, 'f8') * s) @ np.array([[math.cos(D(a)), math.sin(D(a))], [-math.sin(D(a)), math.cos(D(a))]]) + A(*t)

# ---------- тела
def _curve(cs, ex, b, seg):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = ex; cu.bevel_depth = b; cu.bevel_resolution = seg; cu.offset = -b
    for c in cs: s = cu.splines.new('POLY'); s.points.add(len(c) - 1); s.points.foreach_set('co', np.c_[c, np.zeros(len(c)), np.ones(len(c))].astype('f4').ravel()); s.use_cyclic_u = True
    o = bpy.data.objects.new('c', cu); bpy.context.collection.objects.link(o); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); P = np.zeros(len(m.vertices) * 3); m.vertices.foreach_get('co', P); m.calc_loop_triangles(); t = np.zeros(len(m.loop_triangles) * 3, 'i4'); m.loop_triangles.foreach_get('vertices', t); e.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.curves.remove(cu)
    return P.reshape(-1, 3), t.reshape(-1, 3)
_uniq = lambda c: c[np.linalg.norm(c - np.roll(c, 1, 0), axis=1) > 1e-4]
def ext(c, d, b=.03, seg=0, sm=40):
    """контур (или [наружный, дырка, ...]) толщиной d с острой фаской, как у станка; середина в z=0; seg > 0 округлая"""
    cs = [c] if np.ndim(c[0][0]) == 0 else c; b = min(b if seg else b * .55, d / 2 - 1e-4); P, I = _curve([_uniq(np.asarray(x, 'f8')) for x in cs], d / 2 - b, b, seg); return smooth(P, I, sm)
def rev(prof, ax='y', n=64, f=0, sm=40):
    """тело вращения: prof [(радиус, вдоль оси)] от оси до оси, f скругление углов профиля"""
    p = [A(*x) for x in prof]
    if hasattr(f, '__len__') or f:
        f = f if hasattr(f, '__len__') else f * .5; q = [p[0]]
        for i in range(1, len(p) - 1):
            a, b = p[i - 1] - p[i], p[i + 1] - p[i]; la, lb = np.linalg.norm(a), np.linalg.norm(b); r = f[i] if hasattr(f, '__len__') else f; w = math.acos(np.clip(a @ b / la / lb, -1, 1)); t = min(r / max(math.tan(w / 2), 1e-6), la * .49, lb * .49)
            if t < 1e-5 or w > 3.12: q.append(p[i]); continue
            s, e = p[i] + a / la * t, p[i] + b / lb * t
            for k in np.linspace(0, 1, 7): q.append((1 - k) ** 2 * s + 2 * k * (1 - k) * p[i] + k * k * e)
        p = q + [p[-1]]
    p = np.array(p); m = len(p); V = np.concatenate([np.c_[p[:, 0] * math.cos(a), p[:, 1], p[:, 0] * math.sin(a)] for a in TAU * np.arange(n) / n])
    F = [(i * m + j, i * m + j + 1, (i + 1) % n * m + j + 1, (i + 1) % n * m + j) for i in range(n) for j in range(m - 1)]; q = poly(V, F, sm=sm)
    return xf(q, {'y': np.eye(3), 'x': rot('z', -math.pi / 2), 'z': rot('x', math.pi / 2)}[ax])
def aim(d):
    """матрица: ось y смотрит вдоль d"""
    d = A(*d) / np.linalg.norm(d); u = np.cross(d, (0, 0, 1.) if abs(d[2]) < .9 else (1., 0, 0)); u /= np.linalg.norm(u); return np.array([u, d, np.cross(u, d)]).T
def rod(a, b, r, r2=None, f=None, n=40):
    """круглый стержень со скруглёнными краями"""
    a, b = A(*a), A(*b); L = np.linalg.norm(b - a); r2 = r if r2 is None else r2; f = min(r, r2, L / 2) * .3 if f is None else f; return xf(rev([(0, 0), (r, 0), (r2, L), (0, L)], 'y', n, f), aim(b - a), a)
def ball(r=1, c=(0, 0, 0), s=(1, 1, 1), n=48): t = np.linspace(-math.pi / 2, math.pi / 2, n // 2 + 1); return xf(rev(np.c_[np.cos(t) * r, np.sin(t) * r], n=n), None, c, s)
def torus(R, r, ax='z', n=80, m=20, a0=0, a1=TAU, sq=1):
    """кольцо; у неполного концы круглые"""
    if a1 - a0 > TAU - 1e-6:
        t = np.arange(m) * TAU / m; g = TAU * np.arange(n) / n; V = np.concatenate([np.c_[(R + r * np.cos(t)) * math.cos(a), (R + r * np.cos(t)) * math.sin(a), sq * r * np.sin(t)] for a in g]); q = poly(V, [(i * m + j, i * m + (j + 1) % m, (i + 1) % n * m + (j + 1) % m, (i + 1) % n * m + j) for i in range(n) for j in range(m)], sm=70)
    else: g = np.linspace(a0, a1, n); q = rope(np.c_[R * np.cos(g), R * np.sin(g), g * 0], r, m)
    return xf(q, {'z': np.eye(3), 'y': rot('x', math.pi / 2), 'x': rot('y', math.pi / 2)}[ax])
def rope(P, r, m=16, cap=True):
    """трубка по точкам с круглыми концами; r число или список"""
    P = np.array(P, 'f8'); r = np.broadcast_to(np.asarray(r, 'f8'), len(P)).copy(); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    if cap:
        k = np.linspace(0, math.pi / 2, 7)[::-1]; a = [P[0] - t[0] * r[0] * math.sin(x) for x in k[:-1]]; b = [P[-1] + t[-1] * r[-1] * math.sin(x) for x in k[::-1][1:]]
        P, t, r = np.r_[a, P, b], np.r_[[t[0]] * 6, t, [t[-1]] * 6], np.r_[[max(r[0] * math.cos(x), 1e-4) for x in k[:-1]], r, [max(r[-1] * math.cos(x), 1e-4) for x in k[::-1][1:]]]
    u = np.cross(t[0], (0, 1, 0) if abs(t[0][1]) < .9 else (1, 0, 0)); S = []; g = np.arange(m) * TAU / m
    for i in range(len(P)): u = u - t[i] * (u @ t[i]); u /= np.linalg.norm(u); v = np.cross(t[i], u); S.append(P[i] + r[i] * (np.outer(np.cos(g), u) + np.outer(np.sin(g), v)))
    return loft(S, sm=70)
def sheet(fn, nu=48, nv=48, th=.05, e=.06, off=0):
    """изогнутый лист: fn(u, v) -> (N,3), u и v от 0 до 1; края круглые; в 'col' лежат u, v"""
    def ax(n): k = np.linspace(0, math.pi / 2, 5); a = e * (1 - np.cos(k))[:-1] * .999; return np.r_[a, np.linspace(e, 1 - e, n), 1 - a[::-1]]
    U, V = ax(nu), ax(nv); a, b = len(U), len(V); u, v = [x.ravel() for x in np.meshgrid(U, V, indexing='ij')]; h = 1e-3; P = fn(u, v); hi, lo = (lambda x: np.minimum(x + h, 1)), (lambda x: np.maximum(x - h, 0)); N = np.cross(fn(hi(u), v) - fn(lo(u), v), fn(u, hi(v)) - fn(u, lo(v))); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    d = lambda x: np.sqrt(np.clip(1 - (np.clip(e - np.minimum(x, 1 - x), 0, e) / e) ** 2, 0, 1)); t = (th / 2 * d(u) * d(v))[:, None]; I = np.arange(a * b).reshape(a, b); q = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4); F = np.r_[q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    X = np.r_[P + N * (off + t), P + N * (off - t)]; F = np.r_[F, F[:, ::-1] + a * b]; f, w = weld(X, 1e-6); n = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); M = np.zeros((len(f), 3))
    for k in range(3): np.add.at(M, w[F[:, k]], n)
    M /= np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-14); return dict(P=X.astype('f4'), N=M[w].astype('f4'), I=F.astype('i4'), col=np.tile(np.c_[u, v, u * 0], (2, 1)).astype('f4'))
def patch(S, u0, u1, v0, v1, off=0, th=.03, r=.5, n=40):
    """накладка на поверхность S(u, v) со скруглёнными углами (r: 0 прямые, 1 овал)"""
    def f(u, v):
        x, y = 2 * u - 1, 2 * v - 1; k = r * .5; X, Y = x * np.sqrt(np.clip(1 - k * y * y, 0, 1)), y * np.sqrt(np.clip(1 - k * x * x, 0, 1)); return S(u0 + (u1 - u0) * (X + 1) / 2, v0 + (v1 - v0) * (Y + 1) / 2)
    return sheet(f, n, n, th, .05, off)
def blob(L, vox=.05, it=6):
    """слитые шары [(x, y, z, r)]: облако, дым, капля"""
    q = merge([ball(r, (x, y, z), n=20) for x, y, z, r in L]); me = bpy.data.meshes.new('b'); f, w = weld(q['P'], 1e-5); F = w[q['I']]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; me.from_pydata(q['P'][f].tolist(), [], F.tolist()); o = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(o)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox; m = o.modifiers.new('s', 'SMOOTH'); m.iterations = it; m.factor = .5; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = e.to_mesh(); P = np.zeros(len(r.vertices) * 3); r.vertices.foreach_get('co', P); r.calc_loop_triangles(); t = np.zeros(len(r.loop_triangles) * 3, 'i4'); r.loop_triangles.foreach_get('vertices', t); e.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    return smooth(P.reshape(-1, 3), t.reshape(-1, 3), 80)
def flame(L=1, r=.3, bend=(0, 0), w=.08, seed=0, n=40, m=36, fat=.32):
    """язык огня вдоль y: корень в нуле; в 'col' лежит доля длины; в петле дрожит"""
    t = np.linspace(0, 1, n); R = r * np.where(t < fat, .55 * np.sqrt(np.clip(1 - ((fat - t) / fat) ** 2, 0, 1)) + .45 * ss(0, fat, t), 1) * (1 - ss(fat * .8, 1, t) ** 1.25); R[0] = R[-1] = 1e-4; a = np.arange(m) * TAU / m; V = []; ph = TAU * T(); L = L * (1 + .07 * math.sin(2 * ph + seed))
    for k in range(n): x = bend[0] * t[k] ** 2 + w * math.sin(t[k] * 7 + seed - 2 * ph) * t[k]; z = bend[1] * t[k] ** 2 + w * math.cos(t[k] * 6 + seed * 2 - ph) * t[k]; q = R[k] * (1 + .10 * np.sin(3 * a + seed + t[k] * 5 - ph) * t[k]); V.append(np.c_[x + q * np.cos(a), np.full(m, t[k] * L), z + q * np.sin(a)])
    V = np.concatenate(V); I = np.arange(n * m).reshape(n, m); J = np.roll(I, -1, 1); Q = np.stack([I[:-1], I[1:], J[1:], J[:-1]], -1).reshape(-1, 4); F = np.r_[Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]; N = np.zeros_like(V); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(N, F[:, k], c)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); return dict(P=V.astype('f4'), N=N.astype('f4'), I=F.astype('i4'), col=np.c_[np.repeat(t, m), np.tile(np.cos(a), n), np.tile(np.sin(a), n)].astype('f4'))
def billow(q, amp=.12, k=2.6, seed=0):
    """клубы: шар или облако вспухает рваными буграми, в петле дышит"""
    from mathutils import noise; P = q['P'].astype('f8'); N = q['N']; o = Vector((seed * 7.3 + .25 * osc(1, .25), seed * 3.1 + .25 * osc(), 0)); d = np.array([sum(abs(noise.noise(Vector(p) * k * 2 ** j + o)) / 1.8 ** j for j in range(4)) for p in P]); return smooth(P + N * (d[:, None] - .35) * amp * 2.4, q['I'], 80)

# ---------- материалы
def lin(h):
    if not isinstance(h, (int, np.integer)): return tuple(h)[:3]
    c = np.array([(h >> s & 255) / 255 for s in (16, 8, 0)]); return tuple(float(x) for x in np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))
MATS = {}
def mat(key, base=(.5, .5, .5), metal=0, rough=.25, coat=1., emit=None, es=0, alpha=1, sss=0, top=None, cr=.04, build=None):
    """обычный материал; top: второй цвет, к которому краска светлеет кверху"""
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new(str(key)[:60]); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links.new; b = N['Principled BSDF']; g = lambda k, v: setattr(b.inputs[k], 'default_value', v)
    c = lin(base); g('Base Color', (*c, 1)); g('Metallic', metal); g('Roughness', rough); g('Coat Weight', coat); g('Coat Roughness', cr); g('Alpha', alpha)
    if sss: g('Subsurface Weight', sss); g('Subsurface Scale', .12); g('Subsurface Radius', (1, .6, .5))
    if emit is not None: g('Emission Color', (*lin(emit), 1)); g('Emission Strength', es)
    if top is not None:
        p = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); L(p.outputs['Position'], s.inputs[0]); r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = -.75; r.inputs['From Max'].default_value = .75; L(s.outputs['Z'], r.inputs['Value']); x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*c, 1); x.inputs[7].default_value = (*lin(top), 1); L(r.outputs[0], x.inputs[0]); L(x.outputs[2], b.inputs['Base Color'])
        if emit is not None: L(x.outputs[2], b.inputs['Emission Color'])
    if build: build(N, L, b)
    MATS[key] = m; return m
# candy это лак по металлу: густой цвет, чистый блик; e добавляет своё свечение
candy = lambda h, top=None, r=.26, e=0: mat(('candy', h, top, r, e), h, .42, r + .04, 1, top=top, emit=h if e else None, es=e, cr=.02)
paint = lambda h, top=None, m=.62: mat(('paint', h, top, m), h, m, .25, 1, top=top, cr=.015)
metal = lambda h, r=.2, top=None: mat(('metal', h, r, top), h, 1, r, .3, top=top)
chrome = lambda r=.09: mat(('chrome', r), 0xf2f3ff, 1, r, 0)
steel = lambda r=.26: mat(('steel', r), 0xb9bfdd, 1, r, 0)
gold = lambda r=.18: mat(('gold', r), 0xffb22a, .92, r + .04, .6, top=0xffdc66, emit=0xff9a10, es=.10)
rubber = lambda h=0x15142a, r=.42: mat(('rub', h, r), h, 0, r, .15)
ink = lambda h=0x17143a: mat(('ink', h), h, .2, .14, 1)
white = lambda r=.3: mat(('white', r), 0xe9ebf8, .25, r, 1)
glass = lambda h=0x2fc4ff, a=.35, r=.03: mat(('glass', h, a, r), h, 0, r, 1, alpha=a)
def carbon(s=17, h0=0x0a0826, h1=0x43359c, coat=1.):
    """карбон саржевого плетения: рисунок сидит на детали и не плывёт при повороте"""
    def f(N, L, b):
        a = N.new('ShaderNodeAttribute'); a.attribute_name = 'org'; p = N.new('ShaderNodeSeparateXYZ'); L(a.outputs['Vector'], p.inputs[0]); q = [_math(N, L, 'FLOOR', _math(N, L, 'MULTIPLY', p.outputs[i], float(s) * 1.9), 0) for i in range(3)]; k = _math(N, L, 'LESS_THAN', _math(N, L, 'FLOORED_MODULO', _math(N, L, 'ADD', _math(N, L, 'ADD', q[0], q[1]), q[2]), 4.), 2.); x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*lin(h0), 1); x.inputs[7].default_value = (*lin(h1), 1); L(k, x.inputs[0]); L(x.outputs[2], b.inputs['Base Color']); L(_math(N, L, 'MULTIPLY_ADD', k, -.14, .42), b.inputs['Roughness'])
    return mat(('carbon', s, h0, h1), h0, .45, .35, coat, build=f, cr=.03)
glow = lambda h, s=5: mat(('glow', h, s), 0x000000, 0, .5, 0, emit=h, es=s)
def _uv(N, L): a = N.new('ShaderNodeAttribute'); a.attribute_name = 'vc'; s = N.new('ShaderNodeSeparateXYZ'); L(a.outputs['Vector'], s.inputs[0]); return a, s
def _ramp(N, stops, const=False):
    r = N.new('ShaderNodeValToRGB'); E = r.color_ramp.elements; r.color_ramp.interpolation = 'CONSTANT' if const else 'LINEAR'
    while len(E) < len(stops): E.new(.5)
    for i, (p, c) in enumerate(stops): E[i].position = p
    for i, (p, c) in enumerate(stops): E[i].color = (*lin(c), 1)
    return r
def checker(c0, c1, nu, nv, rough=.35, metal=0, e=0):
    """клетка по u, v листа: nu на nv клеток"""
    def f(N, L, b):
        a, s = _uv(N, L); k = N.new('ShaderNodeTexChecker'); k.inputs['Scale'].default_value = 1; m = N.new('ShaderNodeVectorMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = (nu, nv, 0); m.inputs[2].default_value = (1e-4, 1e-4, .5); L(a.outputs['Vector'], m.inputs[0]); k.inputs['Color1'].default_value = (*lin(c0), 1); k.inputs['Color2'].default_value = (*lin(c1), 1); L(m.outputs[0], k.inputs['Vector']); L(k.outputs[0], b.inputs['Base Color'])
        if e: L(k.outputs[0], b.inputs['Emission Color'])
    return mat(('chk', c0, c1, nu, nv, rough, e), c0, metal, rough, .6, build=f, emit=c0 if e else None, es=e)
def ramp(stops, axis=0, metal=0, rough=.3, e=0, const=False):
    """цвет по u (axis=0) или v (axis=1) детали: stops [(доля, цвет)]"""
    def f(N, L, b):
        a, s = _uv(N, L); r = _ramp(N, stops, const); L(s.outputs[axis], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color'])
        if e: L(r.outputs[0], b.inputs['Emission Color'])
    return mat(('ramp', str(stops), axis, metal, rough, e), stops[0][1], metal, rough, 1, build=f, emit=0xffffff if e else None, es=e)
def _open(key):
    """материал из одного свечения с прозрачностью: возвращает узлы и вход прозрачности"""
    m = bpy.data.materials.new('open'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links.new; N.clear(); o = N.new('ShaderNodeOutputMaterial'); x = N.new('ShaderNodeMixShader'); t = N.new('ShaderNodeBsdfTransparent'); e = N.new('ShaderNodeEmission'); L(t.outputs[0], x.inputs[1]); L(e.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0]); MATS[key] = m; return m, N, L, e, x.inputs[0]
def _math(N, L, op, a, b, c=None):
    m = N.new('ShaderNodeMath'); m.operation = op
    for i, v in enumerate((a, b, c)):
        if v is None: continue
        if isinstance(v, (int, float)): m.inputs[i].default_value = v
        else: L(v, m.inputs[i])
    return m.outputs[0]
def _step(N, L, v, a, b): r = N.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; L(v, r.inputs['Value']); r.inputs['From Min'].default_value = a; r.inputs['From Max'].default_value = b; return r.outputs[0]
def fire(c0=0xfff6c0, c1=0xffa51c, c2=0xff3a10, s=4, fade=.7, a=1., rag=1.):
    """огонь: в середине светлый, к краю густой, к хвосту тает"""
    key = ('fire', c0, c1, c2, s, fade, a, rag)
    if key in MATS: return MATS[key]
    m, N, L, em, fac = _open(key); em.inputs['Strength'].default_value = s; lw = N.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .5; _, sp = _uv(N, L); r = _ramp(N, ((.12, c0), (.42, c1), (.92, c2))); L(_math(N, L, 'MULTIPLY_ADD', sp.outputs[0], .55, lw.outputs['Facing']), r.inputs[0]); L(r.outputs[0], em.inputs['Color'])
    q = _math(N, L, 'MULTIPLY', _math(N, L, 'MULTIPLY', _step(N, L, lw.outputs['Facing'], .98, .62), _step(N, L, sp.outputs[0], 1., fade)), _step(N, L, sp.outputs[0], .0, .16)); a_ = N.new('ShaderNodeAttribute'); a_.attribute_name = 'vc'; n = []
    for t in (T(), T() - 1): # два слоя шума, один сменяет другой: петля без стыка
        mp = N.new('ShaderNodeVectorMath'); mp.operation = 'MULTIPLY_ADD'; L(a_.outputs['Vector'], mp.inputs[0]); mp.inputs[1].default_value = (2.6, 2.4, 2.4); mp.inputs[2].default_value = (-2.2 * t, 3., 0); z = N.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 1.5; z.inputs['Detail'].default_value = 3.; L(mp.outputs[0], z.inputs['Vector']); n.append(z.outputs[0])
    n = _math(N, L, 'ADD', _math(N, L, 'MULTIPLY', n[0], 1. - T()), _math(N, L, 'MULTIPLY', n[1], float(T()))); cut = _math(N, L, 'MULTIPLY_ADD', sp.outputs[0], .52 * rag, .18); w = N.new('ShaderNodeMapRange'); w.interpolation_type = 'SMOOTHSTEP'; L(_math(N, L, 'SUBTRACT', n, cut), w.inputs['Value']); w.inputs['From Min'].default_value = -.06; w.inputs['From Max'].default_value = .16; L(_math(N, L, 'MULTIPLY', _math(N, L, 'MULTIPLY', q, w.outputs[0]), a), fac); return m
def boom(c0=0x7a0400, c1=0xff3a04, c2=0xffb01c, c3=0xfff0a0, s=1.5):
    """огненный шар: в складках тёмный жар, на буграх жёлтый"""
    def f(N, L, b): g = N.new('ShaderNodeNewGeometry'); r = _ramp(N, ((.44, c0), (.492, c1), (.525, c2), (.60, c3))); L(g.outputs['Pointiness'], r.inputs[0]); L(r.outputs[0], b.inputs['Emission Color'])
    return mat(('boom', c0, s), 0x1a0400, 0, .8, 0, build=f, emit=c1, es=s)
def halo(h, s=3, p=1.6):
    """светлое пятно на листе: ярко в середине, к краям гаснет"""
    key = ('halo', h, s, p)
    if key in MATS: return MATS[key]
    m, N, L, em, fac = _open(key); em.inputs['Strength'].default_value = s; em.inputs['Color'].default_value = (*lin(h), 1); a = N.new('ShaderNodeAttribute'); a.attribute_name = 'vc'; v = N.new('ShaderNodeVectorMath'); v.operation = 'DISTANCE'; L(a.outputs['Vector'], v.inputs[0]); v.inputs[1].default_value = (.5, .5, 0); r = N.new('ShaderNodeMapRange'); L(v.outputs['Value'], r.inputs['Value']); r.inputs['From Min'].default_value = .5; r.inputs['From Max'].default_value = 0; L(_math(N, L, 'POWER', r.outputs[0], p), fac); return m
def beam(h, s=3, k=1.):
    """луч: у корня (u=0) яркий, к концу гаснет, по v края мягкие"""
    key = ('beam', h, s, k)
    if key in MATS: return MATS[key]
    m, N, L, em, fac = _open(key); em.inputs['Strength'].default_value = s; em.inputs['Color'].default_value = (*lin(h), 1); _, sp = _uv(N, L); d = _math(N, L, 'ABSOLUTE', _math(N, L, 'SUBTRACT', sp.outputs[1], .5), 0); L(_math(N, L, 'MULTIPLY', _math(N, L, 'MULTIPLY', _step(N, L, d, .5, .12), _step(N, L, sp.outputs[0], 1., 0.)), k), fac); return m
def mist(h, top, a=.9, e=.25, k=2.2, cut=.40):
    """мягкий клуб: в середине плотный, к краю тает рвано. Класть много шаров puff() внахлёст"""
    key = ('mist', h, top, a, e, k, cut)
    if key in MATS: return MATS[key]
    def f(N, L, b):
        o = N.new('ShaderNodeAttribute'); o.attribute_name = 'org'; n = []
        for t in (T(), T() - 1): mp = N.new('ShaderNodeVectorMath'); mp.operation = 'ADD'; L(o.outputs['Vector'], mp.inputs[0]); mp.inputs[1].default_value = (.12 * t, -.30 * t, 3.); z = N.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = k * 2.; z.inputs['Detail'].default_value = 6.; z.inputs['Roughness'].default_value = .62; L(mp.outputs[0], z.inputs['Vector']); n.append(z.outputs[0])
        n = _math(N, L, 'ADD', _math(N, L, 'MULTIPLY', n[0], 1. - T()), _math(N, L, 'MULTIPLY', n[1], float(T()))); lw = N.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .5; body = _step(N, L, lw.outputs['Facing'], .92, .02); L(_math(N, L, 'MULTIPLY', _step(N, L, _math(N, L, 'ADD', body, _math(N, L, 'MULTIPLY_ADD', n, 2.4, -1.2)), cut - .25, cut + .75), a), b.inputs['Alpha'])
        p = N.new('ShaderNodeSeparateXYZ'); L(o.outputs['Vector'], p.inputs[0]); r = _ramp(N, ((.30, h), (.62, top))); L(_math(N, L, 'ADD', n, _math(N, L, 'MULTIPLY', p.outputs[1], .24)), r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); L(r.outputs[0], b.inputs['Emission Color'])
    return mat(key, h, 0, .9, 0, emit=h, es=e, build=f)
def puff(x, y, z, r, m, fit=True): put(ball(r, (x, y, z), n=32), m, fit=fit)
def clip(q, n, d):
    """ровный срез плоскостью: остаётся n*p > d"""
    P, N, I = q['P'].astype('f8'), q['N'].astype('f8'), q['I']; s = P @ A(*n) - d; k = s[I] > 0; c = k.sum(1); out = [I[c == 3]]; X, Y, b = [P], [N], len(P)
    for w in (1, 2):
        T_ = I[c == w]; K = k[c == w]
        if not len(T_): continue
        j = np.argmax(K if w == 1 else ~K, 1); r = np.arange(len(T_)); a, e, g = T_[r, j], T_[r, (j + 1) % 3], T_[r, (j + 2) % 3]; t1, t2 = s[a] / (s[a] - s[e]), s[a] / (s[a] - s[g])
        X += [P[a] + (P[e] - P[a]) * t1[:, None], P[a] + (P[g] - P[a]) * t2[:, None]]; Y += [N[a] + (N[e] - N[a]) * t1[:, None], N[a] + (N[g] - N[a]) * t2[:, None]]; m = len(T_); u, v = b + r, b + m + r; b += 2 * m; out += [np.c_[a, u, v]] if w == 1 else [np.c_[u, e, g], np.c_[u, g, v]]
    X, Y, I = np.concatenate(X), np.concatenate(Y), np.concatenate(out); u, v = np.unique(I, return_inverse=True); Y = Y[u]; return dict(P=X[u].astype('f4'), N=(Y / np.maximum(np.linalg.norm(Y, axis=1, keepdims=True), 1e-9)).astype('f4'), I=v.reshape(-1, 3).astype('i4'))
def smoke(h, top=None, e=.0): return mat(('smoke', h, top, e), h, 0, .75, .0, sss=.25, top=top, emit=h if e else None, es=e)

# ---------- настоящие машины игры
_npz = {}
def npz(f):
    if f not in _npz: _npz[f] = glbio.load_npz(f if os.path.isabs(f) else os.path.join(BL, f))
    return _npz[f]
SPK = dict(C='spS', G='spR', L='spV', A='spP', W='spQ', X='spU')
def carmat(k, h, top, rim, cal, stripe=None):
    if k == 'paint1':
        if stripe is None: return paint(h, top)
        def f(N, L, b): a, s = _uv(N, L); r = _ramp(N, ((0, h), (.07, stripe), (.30, h)), True); L(s.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color'])
        return mat(('strp', h, stripe), h, .2, .3, 1, build=f, cr=.02)
    if k == 'glass': return mat('cglass', 0x0c1236, .5, .03, 1, cr=.0)
    if k in ('lens', 'lensr'): return None
    if k in ('head', 'brake', 'signal'): return glow(*dict(head=(0xdcefff, 5), brake=(0xff1420, 5), signal=(0xff8a10, 3))[k])
    if k in ('rim', 'rimlip'): return metal(rim, .16)
    if k == 'caliper': return candy(cal)
    if k in ('chrome', 'mirror', 'disc', 'nut', 'ti', 'cu', 'pipe'): return chrome(.14)
    if k == 'carbon': return carbon(26)
    if k == 'tyre': return rubber()
    if k in ('gap', 'inner'): return mat('cgap', 0x0a0820, 0, .8, 0)
    return ink(0x2a1d5a if k == 'accent' else 0x17153a)
def car(i='L', h=0xffa800, top=None, t=None, R=None, s=1, L=.92, H=1.04, wheels=1.05, rim=0xf2f4ff, cal=0xff2a3a, kit=(), kitm=None, crop=None, stripe=None, steer=0, spin=0, fit=True, skip=(), pm=None, wh=True):
    """машина игры: L укорачивает, H приподнимает (в маленьком значке так узнаётся лучше); crop=[(нормаль, отступ), ...] оставить кусок, срез ровный"""
    P = npz(f'rout/{i}.npz'); c = json.load(open(f'{MODELS}/cfg_{i}.json')); G = {}
    def add(n, q, M=None, tt=None, mt=None):
        k = n.split('_')[-1]
        if k in skip: return
        m = mt or (pm if k == 'paint1' and pm else carmat(k, h, top, rim, cal, stripe))
        if m is None: return
        q = {a: q[a] for a in ('P', 'N', 'I')}
        if stripe is not None and k == 'paint1': q['col'] = np.c_[np.abs(q['P'][:, 0]), q['P'][:, 1:]].astype('f4')
        if M is not None or tt is not None: q = xf(q, M, tt)
        G.setdefault(m, []).append(q)
    for n, q in P.items():
        if n[:2] == 'L0' and not n.split('_')[1].endswith('in'): add(n, q)
    if kit:
        for n, q in npz(f'rout/kit_{i}.npz').items():
            if n[:2] == 'L0' and n.split('_')[2] in kit: add(n, q, mt=(kitm or paint(h, top)) if n.endswith('_k') or n.endswith('paint1') else None)
    W = {**npz('wheels.npz'), **npz('rout/rims.npz')}
    for j, (x, z) in enumerate(c['hubs'] if wh else ()):
        r = c['RA'][j // 2]; k = r / .362 * wheels; w = c['W'][j // 2]; Y = rot('y', (math.pi if x < 0 else 0) + (D(steer) if j < 2 else 0)); C = rot('x', TAU * spin * 2 / 5)
        for n, q in W.items():
            p = n.split('_')[1]
            if n[:2] == 'L0' and p in ('wheel', 'disc', 'caliper', SPK[i]): add(n, q, (Y if p == 'caliper' else C @ Y) @ np.diag([w, k, k]), (x, r * wheels, z))
    for m, qs in G.items():
        q = merge(qs)
        for c_ in crop or (): q = clip(q, *c_) if len(q['I']) else q
        if len(q['I']): put(xf(xf(q, None, None, (1, H, L)), R, t, s), m, fit=fit)

# ---------- сцена, свет, камера
AZ, EL, DIST = 28, 24, 7.
def basis():
    a, e = D(AZ), D(EL); f = A(math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)); r = A(math.cos(a), 0, -math.sin(a)); return r, np.cross(f, r), f # вправо, вверх, к камере
bl = lambda p: Vector((p[0], -p[2], p[1]))
def tomesh(q, org=None):
    P = q['P']; me = bpy.data.meshes.new('m'); n = len(P); I = q['I']; f = len(I); me.vertices.add(n); me.vertices.foreach_set('co', np.c_[P[:, 0], -P[:, 2], P[:, 1]].astype('f4').ravel()); me.loops.add(f * 3); me.loops.foreach_set('vertex_index', I.ravel().astype('i4')); me.polygons.add(f); me.polygons.foreach_set('loop_start', np.arange(0, f * 3, 3, 'i4')); me.polygons.foreach_set('use_smooth', np.ones(f, '?')); me.update()
    N = q['N']; me.normals_split_custom_set_from_vertices(np.c_[N[:, 0], -N[:, 2], N[:, 1]].tolist())
    if 'col' in q: me.attributes.new('vc', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', q['col'].astype('f4').ravel())
    if org is not None: me.attributes.new('org', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', org.astype('f4').ravel())
    return me
def setup(px=512, spp=96):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.denoising_use_gpu = bool(os.environ.get('GDN')); cy.max_bounces = 6; cy.transparent_max_bounces = 28; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 6
    p = bpy.context.preferences.addons['cycles'].preferences
    try:
        p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = d.type == 'OPTIX'
        cy.device = 'CPU' if os.environ.get('DEV') == 'CPU' else 'GPU' # DEV=CPU: когда видеокарта занята игрой
    except Exception: cy.device = 'CPU'
    if cy.device == 'CPU': cy.denoising_use_gpu = False
    r = sc.render; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('THR', 6)); r.film_transparent = True; r.resolution_x = r.resolution_y = px; r.resolution_percentage = 100; r.image_settings.media_type = 'MULTI_LAYER_IMAGE'; r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; r.image_settings.color_depth = '16'; sc.view_layers[0].use_pass_emit = True
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; N = w.node_tree.nodes; L = w.node_tree.links.new; bg = N['Background']; tc = N.new('ShaderNodeTexCoord'); s = N.new('ShaderNodeSeparateXYZ'); L(tc.outputs['Generated'], s.inputs[0]); m = N.new('ShaderNodeMapRange'); m.inputs['From Min'].default_value = -1; L(s.outputs['Z'], m.inputs['Value']); q = _ramp(N, ((.0, 0x2a1a7a), (.42, 0x6a4fd8), (.56, 0xb9b4ff), (1., 0xffffff))); L(m.outputs[0], q.inputs[0]); L(q.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .50
    X, U, F = basis(); B = np.array([X, U, F])
    def area(p, w_, h_, e, col):
        l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = w_; l.size_y = h_; l.energy = e; l.color = lin(col); o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); q = bl(X * p[0] + U * p[1] + F * p[2]); o.location = q; o.rotation_euler = (-q).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    area((-2.4, 3.4, 3.2), 2.2, 2.2, 330, 0xfff4e4)          # главный: слева сверху, тёплый
    area((.6, 2.3, 6.0), 5.0, 1.1, 150, 0xfff6ec)            # длинный мягкий ящик над камерой: полоса блика на металле
    area((.4, -1.7, 6.0), 4.2, .8, 70, 0xb9a8ff)             # узкий снизу
    area((4.6, .8, 3.0), .8, 3.4, 95, 0xe4dcff)              # полоса справа
    area((-3.4, .2, -2.3), .9, 4.2, 430, 0xff3fc8)           # контровой слева: розовый
    area((3.5, .6, -2.0), .9, 4.2, 500, 0x22b8ff)            # контровой справа: голубой
    area((0, 4.2, -1.6), 3.4, .9, 240, 0xffffff)             # верхняя кромка
    # ящик, который видят только отражения: в нём светятся плоские грани, повёрнутые к зрителю (иначе металл чёрный); при повороте по ним бежит блик
    v = A(-.43, -.36, .83) @ B.T; v = v / np.linalg.norm(v) * 6
    for w_, h_, e_, c_ in ((4.6, 4.2, 58, 0xe6dcff), (.62, 5., 66, 0xfff4e8)): area(v, w_, h_, e_, c_); sc.collection.objects[-1].visible_diffuse = False; v = v * .97
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(c); sc.camera = c; return sc
OBJ = []
def clear():
    for o in OBJ: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    for m in MATS.values(): bpy.data.materials.remove(m)
    OBJ.clear(); PARTS.clear(); MATS.clear()
def frame(yaw=0):
    """середина и размер предмета, объектив под все повороты до yaw градусов"""
    P = np.concatenate([q['P'][::max(1, len(q['P']) // 6000)] for q, m, f in PARTS if f]).astype('f8'); c = (P.min(0) + P.max(0)) / 2; r = np.linalg.norm(P - c, axis=1).max(); B = np.array(basis()).T; X = []
    for g in ({0} if not yaw else np.linspace(-yaw, yaw, 5)): V = ((P - c) / r) @ ry(g).T @ B; z = DIST - V[:, 2]; X.append(np.c_[V[:, 0] / z, V[:, 1] / z])
    X = np.concatenate(X); lo, hi = X.min(0), X.max(0); w, h = hi - lo; return c, r, max(w, h), np.clip(.80 / math.sqrt(w * h) * max(w, h), .84, .90), (lo + hi) / 2
def twinkle(fr):
    """живой значок искрится: три звёздочки по очереди вспыхивают на краях предмета, в кадре 0 их нет"""
    c, r = fr[:2]; P = np.concatenate([q['P'][::max(1, len(q['P']) // 3000)] for q, m, f in PARTS if f]).astype('f8'); X, U, F = basis(); m = mat(('glow', 0xffffff, 7), 0, 0, .5, 0, emit=0xffffff, es=7)
    for (a, b, d), t0, k in (((-.75, .70, .35), .06, .34), ((.90, .30, .45), .36, .27), ((-.25, -.60, .8), .64, .24)):
        u = (T() - t0) / .30
        if not 0 < u < 1: continue
        v = X * a + U * b + F * d; p = P[np.argmax((P - c) @ v)]; p = c + (p - c) * .94 + F * r * .06; s = k * r * math.sin(math.pi * u) ** .8; q = np.arange(8) * math.pi / 4; R = np.where(np.arange(8) % 2 == 0, s, s * .13); put(ext(np.c_[R * np.cos(q + .25 * u), R * np.sin(q + .25 * u)], s * .08, s * .03), m, p, ry(AZ) @ rx(-EL), fit=False)
def shoot(sc, path, fr=None, yaw=0, fill=None):
    """приводит предмет к единичному размеру, вписывает в клетку и снимает"""
    c, r, m, k, mid = fr or frame(); lens = 36 * (fill or k) / m; cam = sc.camera; cam.data.sensor_width = 36; cam.data.lens = lens; cam.data.shift_x, cam.data.shift_y = (lens / 36 * mid).tolist(); cam.data.clip_end = 60; q = bl(basis()[2] * DIST); cam.location = q; cam.rotation_euler = (-q).to_track_quat('-Z', 'Y').to_euler(); by = {}; Y = ry(yaw)
    for a, m, f in PARTS: by.setdefault((m, 'col' in a), []).append(a)
    for (m, _), L in by.items(): a = merge(L); O = (a['P'] - c) / r; a['P'] = (O @ Y.T).astype('f4'); a['N'] = (a['N'] @ Y.T).astype('f4'); me = tomesh(a, O); me.materials.append(m); o = bpy.data.objects.new('o', me); sc.collection.objects.link(o); OBJ.append(o)
    sc.render.filepath = path; bpy.ops.render.render(write_still=True); return sum(len(q['I']) for q, _, _ in PARTS)
