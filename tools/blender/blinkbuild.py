"""Вторая половина конвейера blink.py: разобранная машина -> детали игры, три ступени, размеры, файл.
Имена деталей в файле: L<ступень>_Z<панель>_<материал>. Панели: b, u бамперы, h капот, t крышка сзади, w спойлер, m, n зеркала, st руль, y мотор под крышкой, f закладка, a0/a1 колесо спереди и сзади."""
import blink, blinkio, real, collections, json, math, os, time
from lib import *
from blink import CLEAR, SC, R0, W0, REC, WORK, OUT, HERE, lum, srgb, lin
from real import in_wheel, faces_in, cutv, refine, outer, area
COLD = ('trim', 'gloss', 'chrome', 'accent', 'metal') # у этих видов цвет свой в каждой точке
LAMP = ('glass', 'lens', 'lensr', 'lenso', 'head', 'brake', 'signal')
V3 = lambda *a: Vector(a)
TWO = 100000
DENS = 1500 # точек картинки на метр: мельче глаз на экране не увидит


# ---------- что видно
def views():
    o = [(a + (e % 3) * 7.5, e) for e in (2, 14, 30, 55) for a in range(0, 360, 22 if e < 40 else 45)]
    return o + [(0, 88)], [(a, e) for e in (-18, -50) for a in range(20, 380, 60)] + [(0, -86)]


def shoot(b, n, clear, dirs, box, step=.018, hits=None, seed=3):
    """лучи сеткой с каждой стороны: сколько раз грань увидели спереди и сзади. Сквозь прозрачное луч идёт дальше"""
    F, K = hits if hits else (np.zeros(n, 'i4'), np.zeros(n, 'i4'))
    r = np.random.default_rng(seed)
    lo, hi = box
    c = (lo + hi) / 2
    R = np.linalg.norm(hi - lo) / 2
    cn = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]) - c
    cast = b.ray_cast
    for a, e in dirs:
        a, e = math.radians(a), math.radians(e)
        d = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
        x = np.cross([0, 1, 0], d); x /= np.linalg.norm(x)
        y = np.cross(d, x)
        u, v = cn @ x, cn @ y
        U, V = np.meshgrid(np.arange(u.min(), u.max(), step), np.arange(v.min(), v.max(), step))
        O = c + d * (R + .5) + (U.ravel() + r.random(U.size) * step)[:, None] * x + (V.ravel() + r.random(U.size) * step)[:, None] * y
        w = Vector(-d)
        for o in O.tolist():
            h = cast(o, w, 30)
            for _ in range(5):
                k = h[2]
                if k is None: break
                if h[1].dot(w) < 0: F[k] += 1
                else: K[k] += 1
                if not clear[k]: break
                h = cast(h[0] + w * .0008, w, 30)
    return F, K


def around(b, n, clear, eye, hits, rays=26000):
    """то же из одной точки во все стороны: что видно водителю"""
    F, K = hits
    i = np.arange(rays) + .5
    ph, ct = i * 2.399963, 1 - 2 * i / rays
    st = np.sqrt(1 - ct * ct)
    D = np.c_[st * np.cos(ph), ct, st * np.sin(ph)]
    e = Vector(eye)
    for d in D.tolist():
        w = Vector(d)
        h = b.ray_cast(e, w, 9)
        for _ in range(4):
            k = h[2]
            if k is None: break
            if h[1].dot(w) < 0: F[k] += 1
            else: K[k] += 1
            if not clear[k]: break
            h = b.ray_cast(h[0] + w * .0008, w, 9)


def bvh(P): return BVHTree.FromPolygons(P.reshape(-1, 3).tolist(), np.arange(len(P) * 3).reshape(-1, 3).tolist(), epsilon=0)


def spread(s, f, m, rounds=2):
    """видимое расширяется на соседей: сетка лучей пропускает мелкие грани"""
    v = blinkio.weld(s.P[f].reshape(-1, 3), 2e-4).reshape(-1, 3)
    for _ in range(rounds):
        q = np.zeros(v.max() + 1, bool)
        q[v[m]] = True
        m = m | q[v].any(1)
    return m


def single(s, f, F, K):
    """одинаковые грани, лежащие друг на друге (так делают двусторонние листы), сводит в одну и складывает их попадания.
    Иначе после упрощения остаётся случайная из двух, и в кузове появляются треугольные дырки"""
    o = np.argsort(np.where(np.isin(s.cat[f], ('paint1', 'paint2')), 0, 1), kind='stable') # краска главнее того, что лежит точно на ней
    f, F, K = f[o], F[o], K[o]
    v = blinkio.weld(s.P[f].reshape(-1, 3), 2e-4).reshape(-1, 3)
    _, first, inv = np.unique(np.sort(v, 1), axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    odd = (v[:, 0] > v[:, 1]) ^ (v[:, 1] > v[:, 2]) ^ (v[:, 0] > v[:, 2])
    same = odd == odd[first][inv]
    F2, K2 = np.bincount(inv, np.where(same, F, K)).astype('i8'), np.bincount(inv, np.where(same, K, F)).astype('i8')
    if len(first) < len(f): s.say('сдвоенных граней сведено', len(f) - len(first))
    gone = np.ones(len(f), bool)
    gone[first] = False
    s.live[f[gone]] = False
    k = np.argsort(f[first])
    return f[first][k], F2[k], K2[k]


def turned(s, f, F, K):
    """какие грани смотрят изнанкой наружу. Мелкие, в которые лучи почти не попали, решают вместе с соседями"""
    v = blinkio.weld(s.P[f].reshape(-1, 3), 2e-4).reshape(-1, 3)
    d = np.clip(F - K, -4, 4).astype('f8')
    weak = np.abs(F - K) < 3
    q = d.copy()
    c = np.maximum(np.bincount(v.ravel()), 1)
    for _ in range(8):
        n = (np.bincount(v.ravel(), np.repeat(q, 3)) / c)[v].mean(1)
        q[weak] = d[weak] * .4 + n[weak]
    return q < 0


# ---------- панели, которые отлетают
def panels(s):
    """код панели у каждой грани. Сначала по именам предметов, потом по форме куска"""
    H, (L0, L1) = s.Ht, s.L
    zf, zr, R = s.H[0]['z'], s.H[2]['z'], s.H[0]['R']
    pan = np.full(len(s.P), '', 'U1')
    nm = [o.split('/')[-1].lower() for o in s.g.obj]
    m = (s.lo + s.hi) / 2
    e = s.hi - s.lo
    import re
    T = [('h', r'hood|bonnet|capot|motorhaube'), ('b', r'(front|_f).*bumper|bumper.*(front|_f(\b|_|\d))'), ('u', r'(rear|back|_r).*bumper|bumper.*(rear|back|_r(\b|_|\d))'), ('w', r'spoiler|rear_?wing'), ('m', r'mirror'), ('t', r'trunk|tailgate|decklid|boot(\b|_)')]
    s.pw = {}
    for j, n in enumerate(nm):
        for k, r in T:
            if re.search(r, n) and not re.search(r'interior|engine|inner|lock_?in', n):
                f = np.nonzero(s.live & (s.O == j))[0]
                if not len(f): break
                cm = m[s.c[f]]
                ok = {'h': cm[:, 2] > .1, 'b': cm[:, 2] > zf, 'u': cm[:, 2] < zr, 'w': cm[:, 2] < zr + .5, 't': cm[:, 2] < zr + .7, 'm': np.abs(cm[:, 0]) > .5}[k]
                pan[f[ok]] = k
                if k == 'm': pan[f[ok & (cm[:, 0] < 0)]] = 'n'
                s.pw.setdefault(k, 'имя')
                break
    A = np.bincount(s.c, s.ar, minlength=len(s.cnt))
    fn = np.cross(s.P[:, 1] - s.P[:, 0], s.P[:, 2] - s.P[:, 0])
    up = np.bincount(s.c, np.abs(fn[:, 1]) / 2, minlength=len(s.cnt)) / np.maximum(A, 1e-9)
    paint = np.isin(s.cat, ('paint1', 'paint2', 'carbon', 'gloss')) & s.live
    have = set(pan[s.live])
    side = max(abs(s.H[0]['x']), abs(s.H[2]['x'])) + .10
    s.big = []
    for j in np.unique(s.c[paint]):
        a, l, h, c, w = A[j], s.lo[j], s.hi[j], m[j], e[j]
        if a > .12: s.big.append((round(float(a), 2), [round(float(v), 2) for v in l], [round(float(v), 2) for v in h], round(float(up[j]), 2), s.cat[np.argmax(s.c == j)], nm[s.O[np.argmax(s.c == j)]]))
        k = None
        if max(abs(l[0]), abs(h[0])) > side and .5 * H < c[1] < .92 * H and w.max() < .5 and 0 < c[2] < zf and w[0] < .5: k = 'm' if c[0] > 0 else 'n'
        elif abs(c[0]) < .1 and w[0] > .9:
            if l[2] > .3 and h[2] > zf and l[1] > .36 * H and .5 < a < 4.5 and up[j] > .55 and w[1] < .55: k = 'h'
            elif h[2] > L0 - .16 and l[1] < .34 and l[2] > zf - .3 and a < 5: k = 'b'
            elif l[2] < L1 + .16 and l[1] < .4 and h[2] < zr + .3 and h[1] < .82 * H and a < 5: k = 'u'
            elif h[2] < zr + .6 and l[1] > .60 * H and w[2] < .7 and a < 1.6 and h[1] > .74 * H and w[0] > 1.1 and up[j] > .3: k = 'w'
            elif h[2] < zr + .9 and l[1] > .42 * H and w[0] < 1.7 and .3 < a < 4.5: k = 't'
        if k and (k not in have or k in 'mn'):
            f = paint & (s.c == j)
            pan[f & (pan == '')] = k
            s.pw[k] = 'форма'
    for f, k in s.pin:
        pan[f] = '' if k == '-' else k
        s.pw[k] = 'запись'
    # мелочь едет вместе с панелью, на которой стоит
    big = np.nonzero(paint & (A[s.c] > .02))[0]
    if len(big):
        b = bvh(s.P[big])
        for j in np.unique(s.c[s.live & (pan == '')]):
            f = np.nonzero(s.live & (s.c == j))[0]
            if A[j] > .5 or s.cat[f[0]] in ('glass', 'accent') or not len(f) or e[j].max() > 1.7: continue
            q = s.ce[f[np.linspace(0, len(f) - 1, 9).astype(int)]]
            v = collections.Counter()
            for x in q:
                h = b.find_nearest(Vector(x), .06)
                v[pan[big[h[2]]] if h[0] is not None else ''] += 1
            k, n = v.most_common(1)[0]
            if n > 5 and k in ('h', 'b', 'u', 't', 'w', 'm', 'n'): pan[f] = k
    return pan


# ---------- упрощение
def reduce_uv(q, n):
    """упрощение вместе с развёрткой картинки"""
    if len(q['I']) <= n: return q
    P, I = q['P'], q['I']
    me = bpy.data.meshes.new('d')
    w = blinkio.weld(P, 1e-4)
    u, k = np.unique(w, return_index=True)
    T = w[I]
    ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])
    T, J = T[ok], I[ok]
    _, uq = np.unique(np.sort(T, 1), axis=0, return_index=True)
    T, J = T[uq], J[uq]
    me.from_pydata(P[k].tolist(), [], T.tolist())
    me.uv_layers.new(name='u').data.foreach_set('uv', q['uv'][J].astype('f4').ravel())
    o = bpy.data.objects.new('d', me)
    bpy.context.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = n / len(T)
    m.use_collapse_triangulate = True
    r = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    r.calc_loop_triangles()
    p = np.zeros(len(r.vertices) * 3, 'f4'); r.vertices.foreach_get('co', p); p = p.reshape(-1, 3)
    t = np.zeros(len(r.loop_triangles) * 3, 'i4'); r.loop_triangles.foreach_get('vertices', t)
    l = np.zeros(len(r.loop_triangles) * 3, 'i4'); r.loop_triangles.foreach_get('loops', l)
    uv = np.zeros(len(r.loops) * 2, 'f4'); r.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)[l]
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    b = cast_bvh([q])
    QN, QI = q['N'], q['I']
    c = p[t].reshape(-1, 3, 3).mean(1)
    N = np.zeros((len(t), 3), 'f4')
    for a in range(len(t)):
        h = b.find_nearest(Vector(p[t[a]] + (c[a // 3] - p[t[a]]) * .12), .05)
        if h[0] is not None:
            T_ = QI[h[2]]
            wg = 1 / (np.linalg.norm(q['P'][T_] - np.array(h[0]), axis=1) + 1e-5)
            N[a] = (QN[T_] * wg[:, None]).sum(0)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    return blinkio.index(p[t].reshape(-1, 3, 3), N.reshape(-1, 3, 3), uv.reshape(-1, 3, 2))


def share(G, total):
    """сколько граней кому: по площади и важности, крупному не меньше, чем нужно для гладкости"""
    K = list(G)
    n = np.array([len(G[k]['I']) for k in K])
    w = np.array([blink.SHARE.get(k[1], 1.) * max(area(G[k]), 1e-5) ** .55 for k in K])
    lo, hi = 0., 1e9
    if n.sum() <= total: return dict(zip(K, n.tolist()))
    for _ in range(60):
        m = (lo + hi) / 2
        t = np.minimum(n, np.maximum(12, w * m)).sum()
        lo, hi = (m, hi) if t < total else (lo, m)
    return dict(zip(K, np.minimum(n, np.maximum(12, w * lo)).astype(int).tolist()))


def decim(P, T, n):
    """упрощение средствами Blender"""
    me = bpy.data.meshes.new('d')
    me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel())
    me.loops.add(len(T) * 3); me.loops.foreach_set('vertex_index', T.ravel().astype('i4'))
    me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, len(T) * 3, 3, 'i4'))
    me.update(calc_edges=True)
    o = bpy.data.objects.new('d', me)
    bpy.context.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = n / len(T)
    m.use_collapse_triangulate = True
    r = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    r.calc_loop_triangles()
    p = np.zeros(len(r.vertices) * 3, 'f4'); r.vertices.foreach_get('co', p)
    t = np.zeros(len(r.loop_triangles) * 3, 'i4'); r.loop_triangles.foreach_get('vertices', t)
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    return p.reshape(-1, 3), t.reshape(-1, 3)


def plain(P, T, d, ang=.15):
    """без потерь: сварка на d метров и слияние граней, лежащих в одной плоскости"""
    import bmesh
    me = bpy.data.meshes.new('d')
    me.from_pydata(P.tolist(), [], T.tolist())
    b = bmesh.new(); b.from_mesh(me); bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=d)
    bmesh.ops.dissolve_limit(b, angle_limit=ang, verts=b.verts, edges=b.edges)
    bmesh.ops.triangulate(b, faces=b.faces)
    b.verts.index_update()
    p = np.array([v.co[:] for v in b.verts], 'f4').reshape(-1, 3)
    t = np.array([[v.index for v in f.verts] for f in b.faces], 'i4').reshape(-1, 3)
    b.free()
    return p, t


def coarse(q, d):
    """плетёные шланги и рифлёные трубы, которые упрощение не берёт вовсе: слияние углов по сетке d метров, форма остаётся, плетение пропадает"""
    P, I = q['P'], q['I']
    if len(I) < 9000 or 'uv' in q: return q, 0
    c = blinkio.pieces(P[I], np.zeros(len(I), 'i8'), 1e-4)
    N = np.bincount(c)
    out, m = [], np.zeros(len(I), bool)
    for j in np.nonzero(N > 9000)[0]:
        w = c == j
        if len(real.reduce(sub_(q, w), 1500)['I']) < 4500: continue
        u, r = np.unique(np.round(P[I[w]].reshape(-1, 3) / d).astype('i8'), axis=0, return_inverse=True)
        r = r.ravel()
        n = np.bincount(r)
        C = np.stack([np.bincount(r, P[I[w]].reshape(-1, 3)[:, a]) / n for a in range(3)], 1)
        t = r.reshape(-1, 3)
        t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
        t = t[np.unique(np.sort(t, 1), axis=0, return_index=True)[1]]
        if len(t): out.append(normals(C, t, q, w))
        m |= w
    if not m.any(): return q, 0
    return merge(([sub_(q, ~m)] if not m.all() else []) + out), int(m.sum())


def lace(q):
    """соты и сетки решёток: обычное упрощение рвёт их в осколки, а лишнее у них лежит в плоскости. Отдаёт (остальное, соты)"""
    P, I = q['P'], q['I']
    if len(I) < 6000 or 'uv' in q: return q, None
    c = blinkio.pieces(P[I], np.zeros(len(I), 'i8'), 1e-4)
    A = np.bincount(c, np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) / 2)
    N = np.bincount(c)
    out, m = [], np.zeros(len(I), bool)
    for j in np.nonzero((N > 6000) & (N > 6e4 * A))[0]:
        f = I[c == j]
        u, r = np.unique(f, return_inverse=True)
        L = []
        for d in (.0005, .001, .002, .003):
            L.append(plain(P[u], r.reshape(-1, 3), d))
            if len(L[-1][1]) < 7000: break
        L = [o for o in L if len(o[1]) > 40] # от сетки ничего не осталось: пусть упрощается обычным путём
        if not L: continue
        p, t = min(L, key=lambda o: len(o[1]))
        if len(t) > .5 * len(f): continue
        out.append(normals(p, t, q, c == j)); m |= c == j
    if not out: return q, None
    return (sub_(q, ~m) if not m.all() else None), merge(out)


BOOST = []
UNF = []


def unflip(q):
    """вывернутая грань среди правильных: общее ребро она обходит в ту же сторону, что и соседи. Выворачиваем обратно, иначе в краске чёрная дырка"""
    T, tot = blinkio.weld(q['P'], 1e-4)[q['I']].astype('i8'), 0
    I, N = q['I'].copy(), q['N'].copy()
    fl = np.zeros(len(T), bool)
    for _ in range(3):
        a, b = T.ravel(), T[:, [1, 2, 0]].ravel()
        k = np.minimum(a, b) * (T.max() + 1) + np.maximum(a, b)
        o = np.argsort(k, kind='stable')
        s_ = np.nonzero((k[o][1:] == k[o][:-1]) & ~np.r_[False, k[o][2:] == k[o][:-2]][:len(o) - 1] & ~np.r_[k[o][2:] == k[o][:-2], False][:len(o) - 1])[0]
        x, y = o[s_], o[s_ + 1]
        bad = a[x] == a[y]
        v = np.bincount(np.r_[x, y] // 3, np.where(np.r_[bad, bad], 1, -1), len(T))
        f = q['P'][q['I']]
        A = np.linalg.norm(np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]), axis=1)
        z = (v > 0) & (A < 4e-3)
        if not z.any(): break
        T[z] = T[z][:, ::-1]; fl ^= z; tot += int(z.sum())
    if not fl.any(): return q, 0
    # у вывернутых свои углы: нормаль по новой стороне грани
    f = q['P'][I[fl]][:, ::-1]
    g = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-12)
    n = N[I[fl]][:, ::-1]
    w = (n * g[:, None]).sum(2) < .25
    n[w] = np.repeat(g[:, None], 3, 1)[w]
    o = {a: np.concatenate([v, v[I[fl]][:, ::-1].reshape(-1, *v.shape[1:])]) for a, v in q.items() if a != 'I'}
    o['N'][len(N):] = n.reshape(-1, 3)
    o['I'] = np.concatenate([I[~fl], np.arange(fl.sum() * 3).reshape(-1, 3) + len(N)]).astype('i4')
    return o, int(fl.sum())


def fit(q, n, tiny=2.5e-5, tol=0):
    """n граней на всю деталь: доля куска по площади, пыль пропадает, нормали берём с исходной поверхности.
    tol: кусок, который от упрощения отошёл от себя дальше этого (дворник осколком), получает граней больше"""
    if q is None or not len(q['I']): return None
    if 'uv' in q: return reduce_uv(q, n)
    P, I = q['P'], q['I']
    w = blinkio.weld(P, 1e-4)
    c = blinkio.pieces(P[I], np.zeros(len(I), 'i8'), 1e-4)
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    A = np.bincount(c, np.linalg.norm(f, axis=1) / 2)
    N = np.bincount(c)
    ok = A > tiny
    if not ok.any(): return None
    if N[ok].sum() > n:
        W, lo, hi = A ** .55 * ok, 0., 1e9
        for _ in range(60):
            m = (lo + hi) / 2
            t = np.minimum(N, np.maximum(8, W * m))[ok].sum()
            lo, hi = (m, hi) if t < n else (lo, m)
        K = np.minimum(N, np.maximum(8, W * lo)).astype(int)
        # не влезает даже по восемь граней на кусок: мельчайшие убираем
        if K[ok].sum() > n * 1.3:
            o = np.argsort(-A * ok)
            ok[o[np.searchsorted(np.cumsum(K[o]), n * 1.15):]] = False
    else: K = N
    out = []
    same = ok & (K >= N)
    if same[c].any(): out.append(sub_(q, same[c]))
    s_ = np.argsort(c, kind='stable')
    st = np.searchsorted(c[s_], np.arange(len(N) + 1))
    VP, VT, b = [], [], 0
    for j in np.nonzero(ok & ~same)[0]:
        T = w[I[s_[st[j]:st[j + 1]]]]
        T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        if not len(T): continue
        T = T[np.unique(np.sort(T, 1), axis=0, return_index=True)[1]]
        u, r = np.unique(T, return_inverse=True)
        if b == 0: first = np.zeros(w.max() + 1, 'i8'); first[w[::-1]] = np.arange(len(w))[::-1]
        X, r, k = P[first[u]], r.reshape(-1, 3), min(K[j], len(T))
        p, t = decim(X, r, k)
        if tol and A[j] > 3e-4:
            near = BVHTree.FromPolygons(X.tolist(), r.tolist(), epsilon=0).find_nearest
            for _ in range(4):
                if k >= len(T) or not len(t): break
                e = np.concatenate([p[t].mean(1), (p[t[:, 0]] + p[t[:, 1]]) / 2, (p[t[:, 1]] + p[t[:, 2]]) / 2, (p[t[:, 2]] + p[t[:, 0]]) / 2])
                if max(near(x)[3] or 0 for x in e.tolist()) < tol: break
                k = min(len(T), k * 2)
                BOOST.append((k, len(T), round(float(A[j]), 4)))
                p, t = decim(X, r, k)
        VP.append(p); VT.append(t + b); b += len(p)
    if VP:
        p, t = np.concatenate(VP), np.concatenate(VT)
        out.append(normals(p, t, q, ok[c]))
    return merge(out)


def sub_(q, m):
    u, r = np.unique(q['I'][m], return_inverse=True)
    return {**{a: v[u] for a, v in q.items() if a != 'I'}, 'I': r.reshape(-1, 3).astype('i4')}


def normals(p, t, q, m):
    """нормали с исходной поверхности: ближайшая грань к каждому углу, чуть сдвинутому к середине своей грани"""
    I = q['I'][m]
    b = BVHTree.FromPolygons(q['P'].tolist(), I.tolist(), epsilon=0)
    f = p[t].astype('f8')
    g = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0])
    l = np.linalg.norm(g, axis=1)
    ok = l > 1e-13
    t, f, g = t[ok], f[ok], g[ok] / l[ok, None]
    X = (f + (f.mean(1, keepdims=True) - f) * .12).reshape(-1, 3)
    near = b.find_nearest
    H = [near(x, .05) for x in X.tolist()]
    k = np.array([-1 if h[2] is None else h[2] for h in H], 'i8')
    Y = np.array([(0, 0, 0) if h[0] is None else h[0][:] for h in H], 'f8').reshape(-1, 3)
    T = I[np.maximum(k, 0)]
    A, B, C = (q['P'][T[:, j]].astype('f8') for j in range(3))
    v0, v1, v2 = B - A, C - A, Y - A
    d00, d01, d11, d20, d21 = ((a * c).sum(1) for a, c in ((v0, v0), (v0, v1), (v1, v1), (v2, v0), (v2, v1)))
    dn = d00 * d11 - d01 * d01
    s = np.abs(dn) > 1e-20
    v = np.where(s, (d11 * d20 - d01 * d21) / np.where(s, dn, 1), 1 / 3)
    w = np.where(s, (d00 * d21 - d01 * d20) / np.where(s, dn, 1), 1 / 3)
    N = q['N'][T[:, 0]] * (1 - v - w)[:, None] + q['N'][T[:, 1]] * v[:, None] + q['N'][T[:, 2]] * w[:, None]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    G = np.repeat(g, 3, 0)
    if UNF: # упрощение вывернуло грань изнанкой наружу: в краске это чёрная дырка. Сверяемся с исходной поверхностью и выворачиваем обратно
        z = (k >= 0).reshape(-1, 3).all(1) & ((N * G).sum(1).reshape(-1, 3).mean(1) < 0)
        f[z] = f[z][:, ::-1]
        N = N.reshape(-1, 3, 3); N[z] = N[z][:, ::-1]; N = N.reshape(-1, 3)
        G[np.repeat(z, 3)] *= -1
    bad = (k < 0) | ((N * G).sum(1) < .25)
    N[bad] = G[bad]
    return blinkio.index(f, N.reshape(-1, 3, 3))


def ao(q, b, rays=18, dist=.42, k=.95):
    """затенение углов: доля неба, открытая точке"""
    i = np.arange(rays) + .5
    ph, ct = i * 2.399963, np.sqrt(1 - i / rays)
    st = np.sqrt(1 - ct * ct)
    H = np.c_[st * np.cos(ph), st * np.sin(ph), ct]
    N = q['N'].astype('f8')
    u = np.cross(N, np.where(np.abs(N[:, :1]) < .9, [[1., 0, 0]], [[0, 1., 0]]))
    u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9)
    v = np.cross(N, u)
    O = (q['P'] + N * .0025).tolist()
    D = (H[None, :, :1] * u[:, None] + H[None, :, 1:2] * v[:, None] + H[None, :, 2:] * N[:, None]).tolist()
    cast = b.ray_cast
    o = np.array([[(lambda h: 1. if h is None else h)(cast(p, d, dist)[3]) if True else 0 for d in L] for p, L in zip(O, D)])
    near = o < dist
    a = np.where(near, np.minimum(o / dist, 1) ** .7 * .9, 1.).mean(1)
    q['ao'] = np.clip(1 - (1 - a) * k, .02, 1).astype('f4')
    return q


# ---------- колёса
def tyre(hi, rr):
    """шина с тремя канавками: профиль тот же, что у общей, посадка под свой диск rr (в мерах общего колеса)"""
    half = [(.262, .100), (.268, .120), (.281, .1345), (.296, .1395), (.318, .1428), (.336, .1405), (.350, .1310), (.3585, .1130), (.3612, .0930), (.3560, .0915), (.3560, .0800), (.3615, .0785), (.3620, .0290), (.3565, .0275), (.3565, .0100), (.3620, .0085)] if hi else [(.262, .100), (.275, .1330), (.318, .1420), (.350, .1300), (.3620, .0800)]
    k = (R0 - rr) / (R0 - .262)
    p = [(R0 - (R0 - r) * k, x) for r, x in half]
    return lathe(p + [(r, -x) for r, x in p[::-1]], 68 if hi else 24, ang=30 if hi else 45)


def rims(s, res, cfg):
    """колесо передней и задней оси в мерах общего: x наружу, радиус .362, полуширина .1432"""
    cfg['RA'], cfg['W'], cfg['hubs'] = [], [], [[round(h['x'], 3), round(h['z'], 3)] for h in s.H]
    main = None
    for ax, j in ((0, 0), (1, 2)):
        h = s.H[j]
        f = np.nonzero(s.wh == j)[0]
        # ось колеса вдоль x: повёрнутые колёса выпрямляем
        a, b = h['ax'], np.array([1., 0, 0])
        v = np.cross(a, b)
        c = a @ b
        K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        M = np.eye(3) + K + K @ K / (1 + c)
        P = ((s.P[f].astype('f8') - h['m']) @ M.T)
        N = s.N[f].astype('f8') @ M.T
        cat = s.cat[f]
        t = P[cat == 'tyre'].reshape(-1, 3)
        if not len(t): raise SystemExit(f'{s.i}: в колесе нет шины, подскажи запись wheel')
        x0, x1 = np.percentile(t[:, 0], [.5, 99.5])
        hw = (x1 - x0) / 2
        cx = (x0 + x1) / 2
        P[..., 0] -= cx
        R = h['R']
        cfg['RA'] += [round(R, 3)]
        W = hw / W0
        cfg['W'] += [round(W, 3)]
        S = np.array([1 / W, R0 / R, R0 / R])
        P *= S
        N = N / S
        N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
        r = np.linalg.norm(P[..., 1:], axis=2)
        spin = np.isin(cat, ('rim', 'chrome', 'trim', 'gloss', 'metal', 'nut'))
        out = spin & (P[..., 0].max(1) > .02)
        rr = float(np.percentile(r[out], 99.6)) if out.any() else .26
        rr = min(max(rr, .19), .318)
        if ax == 0:
            for hb in cfg['hubs'][:2]: hb[0] = round(hb[0] + (cx if hb[0] > 0 else -cx), 3)
        else:
            for hb in cfg['hubs'][2:]: hb[0] = round(hb[0] + (cx if hb[0] > 0 else -cx), 3)
        # смаз спиц: круг чуть перед самими спицами, а не у кромки обода
        q = r[spin]
        xs = P[spin][..., 0][(q > .35 * rr) & (q < .8 * rr)]
        cfg.setdefault('bd', []).append([round(float(np.percentile(xs, 97)) + .004 if len(xs) else .06, 4), round(rr * .93, 4)])
        cfg.setdefault('rr', []).append(round(rr, 4))
        G = {}
        A = collections.Counter()
        # невидимое в колесе выбрасываем: смотрим снаружи и чуть сбоку
        keep = np.ones(len(f), bool)
        if len(f) > 9000:
            T_ = P[cat != 'tyre']
            idx = np.nonzero(cat != 'tyre')[0]
            b_ = bvh(T_)
            H_ = shoot(b_, len(T_), np.zeros(len(T_), bool), [(90 + q_, e_) for q_ in (-52, -25, 0, 25, 52) for e_ in (-35, 0, 35)], (np.array([-.15, -.32, -.32]), np.array([.2, .32, .32])), .0032)
            keep[:] = False
            sv = s.P
            s.P = P.astype('f4')
            keep[idx[spread(s, idx, (H_[0] + H_[1]) > 0, 1)]] = True
            s.P = sv
            bk = np.zeros(len(f), bool); bk[idx] = (H_[1] > 0) & (H_[0] == 0)
            P[bk] = P[bk][:, ::-1]; N[bk] = -N[bk][:, ::-1]
        for k in np.unique(s.sub[f]):
            for c_ in np.unique(cat[s.sub[f] == k]):
                if c_ in ('tyre', 'x'): continue
                g = (s.sub[f] == k) & (cat == c_) & keep
                if not g.any(): continue
                q = blinkio.index(P[g], N[g])
                if len(q['I']): G[(c_, k)] = q; A[(c_, k)] = area(q)
        rk = [k for k in G if k[0] == 'rim']
        if main is None and rk: main = max(rk, key=lambda k: A[k])[1]
        L = {}
        for (c_, k), q in G.items():
            x = s.S[k]
            if c_ == 'rim' and k != main and np.abs(srgb(x['c']) - srgb(s.S[main]['c'])).max() > .1: c_ = 'metal' if x['metal'] > .4 else 'trim'
            part = 'dc' if c_ == 'disc' else 'cl' if c_ == 'caliper' else 'sp'
            L.setdefault((part, c_), []).append((q, x))
        for lod, bud in ((0, dict(sp=6200, dc=900, cl=800)), (1, dict(sp=700, dc=110, cl=90)), (2, dict(sp=110, dc=0, cl=0))):
            cn = collections.Counter()
            for (part, c_), l in L.items(): cn[part] += sum(area(q) ** .6 for q, x in l)
            for (part, c_), l in L.items():
                if not bud[part]: continue
                o = []
                for q, x in l:
                    r_ = fit(q, max(16, int(bud[part] * area(q) ** .6 / cn[part])), 6e-5 if lod else 1.2e-5)
                    if r_ is None or not len(r_['I']): continue
                    if c_ in COLD: r_['col'] = np.tile(np.maximum(x['c'], .012), (len(r_['P']), 1)).astype('f4')
                    o.append(r_)
                if o: res[f'L{lod}_Z{part}{ax}_{c_}'] = merge(o)
        for lod in (0, 1, 2): res[f'L{lod}_Zty{ax}_tyre'] = tyre(lod == 0, rr) if lod < 2 else lathe([(rr, .10), (.33, .1428), (.362, .10), (.362, -.10), (.33, -.1428), (rr, -.10)], 14, ang=50)
        # задняя стенка: сквозь спицы видно темноту, а не улицу
        for lod in (0, 1): res[f'L{lod}_Zdc{ax}_gap'] = lathe([(.02, -.100), (rr, -.100), (rr, -.103), (.02, -.103)], 40 if lod == 0 else 16)
        if ax == 0 and 'rimc' not in cfg and main is not None: cfg['rimc'] = [float(v) for v in s.S[main]['c']]; cfg['rimR'] = round(float(np.clip(s.S[main]['rough'], .12, .5)), 2)
        cal = [k for k in G if k[0] == 'caliper']
        if ax == 0 and cal: cfg['calc'] = [float(v) for v in s.S[max(cal, key=lambda k: A[k])[1]]['c']]
        for lod in (0, 1):
            Q = {k: q for k, q in res.items() if k.startswith(f'L{lod}_Z') and k.split('_')[1][-1] == str(ax) and k.split('_')[1][:3] in ('Zsp', 'Zty', 'Zdc', 'Zcl')}
            b_ = cast_bvh(list(Q.values()))
            for q in Q.values(): ao(q, b_, 24 if lod == 0 else 12, .16, .92)


# ---------- колёсные ниши (по образцу real.py)
def arches(P, H4, cfg, drawn=()):
    """убирает то, что задевает колесо, ставит чистый подкрылок, находит предельный угол руля. P: (панель, вид, оттенок) -> сетка"""
    skin = np.concatenate([q['P'] for (k, m, _), q in P.items() if m.startswith('paint')] + list(drawn)) # drawn: кузов с раскраской картинкой
    stv = .16
    for a in np.arange(.42, .15, -.02):
        n = 0
        for x, z, R, w in H4[:2]:
            for sg in (-1, 1):
                d = skin - [x, R, z]
                c, q_ = math.cos(a * sg), math.sin(a * sg)
                X = d[:, 0] * c - d[:, 2] * q_
                Z = d[:, 0] * q_ + d[:, 2] * c
                n += int(((np.abs(X) < w / 2 - .006) & (d[:, 1] ** 2 + Z ** 2 < (R - .004) ** 2) & (np.abs(skin[:, 0]) > abs(x) + w / 2 - .06)).sum())
        if n < 6:
            stv = float(a)
            break
    cfg['st'] = round(stv, 2)
    for key, q in list(P.items()):
        m = key[1]
        if m in LAMP: continue
        def f(p, pt=m.startswith('paint')):
            r = np.zeros(len(p), bool)
            for j, h in enumerate(H4):
                r |= in_wheel(p, h if pt else (h[0], h[1], h[2] + .006, h[3]), j < 2, h[3] + (0 if pt else .010)) & (~np.bool_(pt) | ((p[:, 0] * np.sign(h[0]) < abs(h[0]) - .03) & (p[:, 1] < h[2] * 1.6)))
            return r
        near = np.zeros(len(q['I']), bool)
        c = q['P'][q['I']].mean(1)
        for h in H4: near |= (np.abs(c[:, 2] - h[1]) < h[2] + .5) & (c[:, 0] * h[0] > 0) & (c[:, 1] < h[2] * 2 + .4)
        if not near.any(): continue
        t = np.zeros(len(q['I']), bool)
        t[near] = faces_in({**q, 'I': q['I'][near]}, f)
        if not t.any(): continue
        P[key] = {**q, 'I': q['I'][~t]}
        F = q['P'][q['I']]
        big = t & (np.linalg.norm(F - np.roll(F, 1, 1), axis=2).max(1) > .04)
        if m.startswith('paint') or not big.any() or set(q) != {'P', 'N', 'I'}: continue
        # крупную грань накладки режем на мелкие: у колеса пропадает только узкая полоска, а не зубья по всей арке
        g = real.refine({**q, 'I': q['I'][big]}, .02)
        g = {**g, 'I': g['I'][~faces_in(g, f)]}
        if len(g['I']): P[key] = merge([P[key], sub_(g, np.ones(len(g['I']), bool))])
    bp = cast_bvh([q for (k, m, _), q in P.items() if m in ('paint1', 'paint2', 'carbon', 'gloss', 'trim') and len(q['I'])])
    L_, AN = [], np.linspace(-.50, math.pi + .50, 33)
    for j, (x, z, R, w) in enumerate(H4):
        sg = np.sign(x)
        e = []
        for a in AN:
            d = Vector((0, math.sin(a), math.cos(a)))
            lip = None
            for X in np.arange(abs(x) + .24, abs(x) - w / 2, -.006):
                h = bp.ray_cast(Vector((sg * X, R, z)) + d * (R * .6), d, R * .4 + .17)
                if h[0] is not None and h[0][1] > .06:
                    lip = X
                    break
            e.append(lip)
        ok = [k for k, v in enumerate(e) if v is not None]
        if not ok: continue # колесо открыто: ниши нет
        e = np.array([e[min(ok, key=lambda q: abs(q - k))] if v is None else v for k, v in enumerate(e)])
        e = np.minimum(e, np.r_[e[1:], e[-1:]])
        e = np.minimum(e, np.r_[e[:1], e[:-1]])
        for key, q in list(P.items()):
            m = key[1]
            Q = q['P']
            if not len(q['I']): continue
            c = Q[q['I']].mean(1) - [0, R, z]
            same = c[:, 0] * sg > 0
            rad = np.hypot(c[:, 1], c[:, 2])
            an = np.arctan2(c[:, 1], c[:, 2])
            an = np.where(an < -math.pi / 2, an + math.tau, an)
            lp = np.interp(an, AN, e)
            t = same & (rad < R + .062) & (np.abs(c[:, 0]) < lp - .020) & (np.abs(c[:, 0]) > abs(x) - w / 2 - (.17 if j < 2 else .03)) & (an > -.55) & (an < math.pi + .55)
            if m in ('paint1', 'paint2', 'carbon', 'gloss'):
                n_ = np.cross(Q[q['I'][:, 1]] - Q[q['I'][:, 0]], Q[q['I'][:, 2]] - Q[q['I'][:, 0]])
                n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-12)
                t &= (n_[:, 1] * c[:, 1] + n_[:, 2] * c[:, 2]) / np.maximum(rad, 1e-6) < .15
            if m not in LAMP and t.any(): P[key] = {**q, 'I': q['I'][~t]}
        near = []
        for (k, m, _), q in P.items():
            if m not in ('paint1', 'paint2', 'carbon', 'gloss', 'trim') or not len(q['I']): continue
            Q = q['P']
            c = Q[q['I']].mean(1) - [0, R, z]
            n_ = np.cross(Q[q['I'][:, 1]] - Q[q['I'][:, 0]], Q[q['I'][:, 2]] - Q[q['I'][:, 0]])
            t = (c[:, 0] * sg > .1) & (np.hypot(c[:, 1], c[:, 2]) < .95) & (n_[:, 1] * c[:, 1] + n_[:, 2] * c[:, 2] > 0)
            if t.any(): near.append(dict(P=Q, I=q['I'][t]))
        bq = cast_bvh(near)
        xi = abs(x) - w / 2 - (.185 if j < 2 else .045)
        S = []
        for a, lp in zip(AN, e):
            row = []
            d = Vector((0, math.sin(a), math.cos(a)))
            for t in np.linspace(0, 1, 8):
                X = xi + (lp - .010 - xi) * t
                h = bq.ray_cast(Vector((sg * X, R, z)) + d * (R * .72), d, .7)
                lim = h[3] + R * .72 - .004 if h[0] is not None else 9.
                rr = lim if t == 1 and lim < R + .17 else min(R + .055, lim) # у высокой арки край подкрылка доходит до крыла, иначе в щель видно улицу
                row.append((sg * X, max(R + rr * math.sin(a), .10), z + rr * math.cos(a)))
            S.append(row)
        V = np.array(S).reshape(-1, 3)
        T = tri([(a * 8 + b_, a * 8 + b_ + 1, (a + 1) * 8 + b_ + 1, (a + 1) * 8 + b_) for a in range(len(AN) - 1) for b_ in range(7)])
        c0 = np.array([0, R, z])
        f = V[T].mean(1) - c0
        f[:, 0] = 0
        nn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        L_.append(smooth(V, T[:, ::-1] if (nn * f).sum() > 0 else T, 60))
        C_ = np.r_[[[sg * xi, R, z]], np.array(S)[:, 0]]
        T = np.array([(0, k + 1, k + 2) for k in range(len(AN) - 1)])
        nn = np.cross(C_[T[:, 1]] - C_[T[:, 0]], C_[T[:, 2]] - C_[T[:, 0]])
        L_.append(smooth(C_, T if nn[:, 0].sum() * sg > 0 else T[:, ::-1], 60))
    return merge(L_)


def tuck(s, cfg):
    """шина, которая торчит из-под крыла, встаёт под него: у многих моделей диски шире кузова"""
    f = s.live & np.isin(s.cat, ('paint1', 'paint2', 'carbon', 'gloss', 'trim'))
    b = bvh(s.P[f])
    for a in (0, 2):
        x, z = cfg['hubs'][a]
        R, hw = cfg['RA'][a > 1], cfg['W'][a > 1] * W0
        L = []
        for an in np.radians([60, 75, 90, 105, 120]):
            d = Vector((0, math.sin(an), math.cos(an)))
            for X in np.arange(x + hw + .08, x - hw, -.004):
                h = b.ray_cast(V3(X, R, z) + d * R * .7, d, R * .3 + .16)
                if h[0] is not None:
                    L.append(X)
                    break
        if len(L) < 3: continue
        over = x + hw - (float(np.median(L)) - .006)
        if 0 < over < .11:
            for h in (a, a + 1): cfg['hubs'][h][0] = round(cfg['hubs'][h][0] - math.copysign(over, cfg['hubs'][h][0]), 3)
            s.say('колёса', 'сзади' if a else 'спереди', f'торчали на {over * 100:.1f} см, задвинуты')


def tuck_more(s, cfg):
    """запись tuck: [спереди, сзади] в метрах, если крыло закрывает верх шины и она стоит прямо в его кромке"""
    for a, v in zip((0, 2), s.r.get('tuck', (0, 0))):
        for h in (a, a + 1): cfg['hubs'][h][0] = round(cfg['hubs'][h][0] - math.copysign(v, cfg['hubs'][h][0]), 3)


def untyre(res, cfg):
    """последняя уборка у колёс: тёмная мелочь, которая при повороте руля или сжатой подвеске оказалась бы в шине (мерка та же, что в blink_fit.py).
    Длинную грань сперва режет на короткие: убирается только место у колеса, а не лист во всю машину"""
    PR = np.array([(.262, .100), (.286, .1375), (.300, .1395), (.318, .1415), (.334, .1400), (.346, .1335), (.3555, .1215), (.3600, .0920), (.3620, .0400), (.3621, 0)])
    uv = np.array([(a / 12, b / 12) for a in range(13) for b in range(13 - a)])
    def hit(F):
        t = np.zeros(len(F), bool)
        for j, (x, z) in enumerate(cfg['hubs']):
            R, W, sg = cfg['RA'][j > 1], cfg['W'][j > 1], np.sign(x)
            k = np.nonzero(((F[:, :, 0] * sg).max(1) > abs(x) - .30) & (F[:, :, 2].min(1) < z + R + .1) & (F[:, :, 2].max(1) > z - R - .1) & (F[:, :, 1].min(1) < R * 2 + .06))[0]
            if not len(k): continue
            A = F[k]
            Q = A[:, None, 0] + uv[None, :, :1] * (A[:, None, 1] - A[:, None, 0]) + uv[None, :, 1:] * (A[:, None, 2] - A[:, None, 0])
            for a in np.linspace(-cfg['st'], cfg['st'], 9) if j < 2 else (0,):
                for up in (0, cfg['tr']):
                    d = Q - [x, R + up, z]
                    c, s_ = math.cos(a), math.sin(a)
                    X = np.abs(d[..., 0] * c - d[..., 2] * s_)
                    r = np.hypot(d[..., 1], d[..., 0] * s_ + d[..., 2] * c) / (R / .362)
                    v = np.minimum(np.interp(r, PR[:, 0], PR[:, 1] * W, left=PR[0, 1] * W, right=-1) - X, (.362 - r) * R / .362)
                    t[k[v.max(1) > .002]] = True
        return t
    n = 0
    for key, q in list(res.items()):
        p = key.split('_')
        if p[0] not in ('L0', 'L1') or len(p) != 3 or p[1][1:3] in ('sp', 'ty', 'dc', 'cl') or p[1][1:2] in ('k', 'y') or p[1] == 'Zst' or p[2] not in ('trim', 'gloss', 'chrome', 'carbon', 'accent', 'metal') and p[1:] != ['Zf', 'inner']: continue
        t = hit(q['P'][q['I']].astype('f8'))
        if not t.any(): continue
        F = q['P'][q['I'][t]]
        e = np.linalg.norm(F - np.roll(F, 1, 1), axis=2).max(1)
        n += int(t.sum())
        o = [sub_(q, ~t)] if not t.all() else []
        for T in q['I'][t][e > .12]:
            f = real.refine(dict(P=q['P'][T], N=q['N'][T], I=np.array([[0, 1, 2]])), .06)
            k = np.linalg.norm(f['P'][:, None] - q['P'][T][None], axis=2).argmin(1)
            for a in q:
                if a not in ('P', 'N', 'I'): f[a] = q[a][T][k]
            g = ~hit(f['P'][f['I']].astype('f8'))
            if g.any(): o.append(sub_(f, g))
        if o: res[key] = merge(o)
        else: del res[key]
    return n


def travel(res, H4, cfg):
    """насколько можно сжать подвеску, пока шина не коснулась краски (как fit_check.py)"""
    from numpy import interp
    PR = np.array([(.262, .100), (.286, .1375), (.300, .1395), (.318, .1415), (.334, .1400), (.346, .1335), (.3555, .1215), (.3600, .0920), (.3620, .0400), (.3621, 0)])
    A = np.concatenate([q['P'] for k, q in res.items() if k.startswith('L0_') and '_paint' in k])
    A = A[A[:, 1] < 1.]
    def deep(a, up, j):
        x, z, R, w = H4[j]
        p = A[A[:, 0] * x > 0]
        d = p - [x, R + up, z]
        c, s = math.cos(a), math.sin(a)
        X = np.abs(d[:, 0] * c - d[:, 2] * s)
        Z = d[:, 0] * s + d[:, 2] * c
        r = np.hypot(d[:, 1], Z) / (R / R0)
        W = w / 2 / W0
        lim = interp(r, PR[:, 0], PR[:, 1] * W, left=PR[0, 1] * W, right=-1)
        return bool(((X < lim - .002) & (r < R0 - .002)).any())
    st = cfg['st']
    while True:
        tr = .028
        while tr > .004 and any(deep(a, tr, j) for j in range(4) for a in (np.linspace(-st, st, 7) if j < 2 else (0,))): tr -= .003
        if tr >= .010 or st <= .26: break
        st -= .03
    cfg['st'], cfg['tr'] = round(st, 2), round(max(tr, .004), 3)


# ---------- то, чего в модели нет
def floor(P, H4, zmin, zmax, half=None):
    """сплошной пол и перегородки в носу и корме: при кувырке и сквозь решётки машина не пустая"""
    lo = np.concatenate([q['P'] for (k, m, _), q in P.items() if m != 'inner' and len(q['I'])])
    yb = max(.105, float(np.percentile(lo[(np.abs(lo[:, 2]) < .8), 1], .5)) + .008)
    z0, z1 = zmin + .52, zmax - .42
    hub = [(h[0], h[1]) for h in H4]
    RF, RB = H4[0][2], H4[2][2]
    xi = half or min(abs(hub[0][0]), abs(hub[2][0])) - .27 # half: у машины с очень широкими шинами пол уже
    xs = min(abs(hub[0][0]), abs(hub[2][0])) + .02
    fl = [box((0, yb + .006, (a + b) / 2), (x * 2, .010, b - a), 0, 1) for x, a, b in ((xi, z0, z1), (xs, hub[2][1] + RB + .11, hub[0][1] - RF - .11))]
    ba = cast_bvh([q for (k, m, _), q in P.items() if m not in CLEAR and len(q['I'])])
    cells, cs = [], .045
    for zc, fc in ((zmax - .34, 1), (zmax - .52, 1), (zmax - .74, 1), (zmin + .30, -1), (zmin + .46, -1), (zmin + .66, -1)):
        for X in np.arange(-.99, 1., cs):
            for Y in np.arange(.13, .95, cs):
                p = V3(X + cs / 2, Y + cs / 2, zc)
                h = ba.ray_cast(p, V3(0, 1, 0), 1.2)
                if h[0] is None or h[3] < cs * 1.3: continue
                l_, r_ = ba.ray_cast(p, V3(1, 0, 0), 1.6), ba.ray_cast(p, V3(-1, 0, 0), 1.6)
                if l_[0] is None or r_[0] is None or min(l_[3], r_[3]) < cs * .75: continue
                if any(abs(X) > abs(x) - w / 2 - .06 and abs(zc - z) < R + .08 for x, z, R, w in H4): continue
                d = ba.ray_cast(p, V3(0, -1, 0), .8)
                if d[0] is not None and d[3] < cs * .75: continue
                if any(ba.ray_cast(p, V3(*q).normalized(), .9)[0] is None for q in ((.7, .7, 0), (-.7, .7, 0), (0, .8, .6), (0, .8, -.6), (.8, .15, -.6 * fc), (-.8, .15, -.6 * fc))): continue # торчало бы наружу
                cells.append([(X, Y, zc), (X + cs, Y, zc), (X + cs, Y + cs, zc), (X, Y + cs, zc)][::fc])
    pr = None
    if cells:
        V = np.array(cells).reshape(-1, 3)
        T = np.array([t for k in range(len(cells)) for t in ((4 * k, 4 * k + 1, 4 * k + 2), (4 * k, 4 * k + 2, 4 * k + 3))])
        pr = smooth(V, T, 30)
    return merge(fl), pr, yb


def indoor(G, eye):
    """краска, которую водитель видит изнутри мимо стёкол (стойки, рамка окна), становится чёрной обивкой: иначе в салоне торчат цветные осколки"""
    L = [(k, v) for k, v in G.items() if k[0] not in ('y', 'st') and len(v['I'])]
    if not L: return 0
    own = np.concatenate([np.full(len(v['I']), a) for a, (k, v) in enumerate(L)])
    base = np.cumsum([0] + [len(v['I']) for _, v in L])
    bv, n = cast_bvh([v for _, v in L]), 0
    E = [np.array(eye) + d for d in ([0, 0, 0], [0, .06, -.10], [-.5 * np.sign(eye[0]), 0, 0])]
    for a, (k, v) in enumerate(L):
        if not k[1].startswith('paint') and k[1] != 'gloss': continue  # лаковая панель в салоне тоже зеркалит улицу
        F = v['P'][v['I']]
        c = F.mean(1)
        nn = np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0])
        t = np.zeros(len(c), bool)
        for e in E:
            d = e - c
            for j in np.nonzero(~t & ((nn * d).sum(1) > 0) & (np.abs(d) < [1.6, .7, 1.7]).all(1) & (c[:, 1] > (.5 if k[1] == 'gloss' else .75)))[0]:
                w = V3(*(c[j] - e))
                h = bv.ray_cast(V3(*e), w.normalized(), w.length + .01)
                t[j] = h[0] is not None and h[2] == base[a] + j
        if not t.any(): continue
        n += int(t.sum())
        G[k] = sub_(v, ~t)
        o = (k[0], 'inner', 0)
        G[o] = merge([G.get(o), sub_(v, t)])
    for k in [k for k, v in G.items() if not len(v['I'])]: del G[k]
    return n


def engine(lid, foot, front, accent, motor=True):
    """простой мотор под крышкой, если в модели его нет: блок, крышки клапанов, впуск, шланги, тёмное корыто. Садится под саму крышку"""
    b = cast_bvh(lid)
    A = np.concatenate([q['P'] for q in lid])
    lo, hi = A.min(0), A.max(0)
    top = lambda x, z: (lambda h: h[0][1] if h[0] is not None else None)(b.ray_cast(V3(x, 0, z), V3(0, 1, 0), 3))
    XS, ZS = np.linspace(lo[0], hi[0], 15), np.linspace(lo[2], hi[2], 15)
    Y = np.array([[top(x, z) or np.nan for z in ZS] for x in XS])
    D = foot(*np.meshgrid(XS, ZS, indexing='ij'))
    ok = ~np.isnan(Y) & (D < 0)
    if ok.sum() < 20: return None
    # корыто: у края под самой крышкой, к середине уходит вниз
    dp = np.where(np.isnan(Y), 0, np.nan_to_num(Y) - .035 - .30 * np.clip((-D - .02) / .10, 0, 1) ** .7)
    V, F = [], []
    for i in range(15):
        for j in range(15): V.append((XS[i], max(dp[i, j], .16), ZS[j]))
    for i in range(14):
        for j in range(14):
            if ok[i, j] and ok[i + 1, j] and ok[i, j + 1] and ok[i + 1, j + 1]: F.append((i * 15 + j, i * 15 + j + 1, (i + 1) * 15 + j + 1, (i + 1) * 15 + j))
    if not F: return None
    T = tri(F)
    V = np.array(V)
    n = np.cross(V[T[0, 1]] - V[T[0, 0]], V[T[0, 2]] - V[T[0, 0]])
    o = dict(inner=smooth(V, T if n[1] > 0 else T[:, ::-1], 40))
    if not motor: return o
    zc = (lo[2] + hi[2]) / 2 + (-.04 if front else .02)
    ln = min(.62, (hi[2] - lo[2]) * .62)
    # высота мотора: ниже крышки на 3,5 см по всей длине
    ym = min([y for y in (top(x, z) for x in (-.18, 0, .18) for z in np.linspace(zc - ln / 2, zc + ln / 2, 5)) if y] or [.7]) - .035
    m = []
    m.append(box((0, ym - .19, zc), (.40, .20, ln), .012, 2))
    tr = [box((sx * .115, ym - .055, zc), (.125, .075, ln * .92), .016, 3) for sx in (-1, 1)]
    ch = [box((0, ym - .070, zc), (.085, .050, ln * .80), .012, 2)] + [cyl((sx * .115, ym - .018, zc + ln * k), (sx * .115, ym - .008, zc + ln * k), .012, 10, bev=.002) for sx in (-1, 1) for k in (-.36, -.12, .12, .36)]
    ch += [tube([(sx * .05, ym - .06, zc + ln * k), (sx * .16, ym - .035, zc + ln * k), (sx * .235, ym - .10, zc + ln * k), (sx * .245, ym - .20, zc + ln * k)], .015, 8) for sx in (-1, 1) for k in (-.33, -.11, .11, .33)]
    sg = 1 if front else -1
    bl = [tube([(.12, ym - .10, zc + sg * ln * .5), (.14, ym - .08, zc + sg * (ln * .5 + .10)), (.20, ym - .14, zc + sg * (ln * .5 + .20))], .024, 10), box((0, ym - .15, zc + sg * (ln / 2 + .035)), (.26, .20, .03), .008, 2), box((-.36, ym - .13, zc - sg * ln * .30), (.17, .15, .22), .010, 2), box((.36, ym - .12, zc + sg * ln * .22), (.16, .12, .20), .03, 3)]
    o['trim'] = merge(m + bl)
    o['trim']['col'] = np.tile([.02, .021, .023], (len(o['trim']['P']), 1)).astype('f4')
    o['metal'] = merge(ch)
    o['metal']['col'] = np.tile([.42, .43, .45], (len(o['metal']['P']), 1)).astype('f4')
    o['gloss'] = merge(tr)
    o['gloss']['col'] = np.tile(accent, (len(o['gloss']['P']), 1)).astype('f4')
    for k in ('trim', 'metal', 'gloss'): # что вылезло за крышку или выше неё, срезаем
        q = o[k]
        c = q['P'][q['I']].mean(1)
        good = np.array([(lambda y: y is not None and p[1] < y - .012)(top(p[0], p[2])) for p in c]) & (foot(c[:, 0], c[:, 2]) < -.015)
        o[k] = {**q, 'I': q['I'][good]}
    return {k: q for k, q in o.items() if len(q['I'])}


def real_motor(lid, foot, res, front):
    """под серединой крышки в модели что-то стоит близко к ней: значит, мотор свой"""
    b = cast_bvh(lid)
    y = [q for n, q in res.items() if n != '+' and n.startswith('L0_Zy_')]
    if not y: return False
    m = cast_bvh(y)
    A = np.concatenate([q['P'] for q in lid])
    lo, hi = A.min(0), A.max(0)
    d = []
    for x in np.linspace(-.2, .2, 7):
        for z in np.linspace(lo[2] + .3 * (hi[2] - lo[2]), lo[2] + .75 * (hi[2] - lo[2]), 9):
            t = b.ray_cast(V3(x, 0, z), V3(0, 1, 0), 3)
            if t[0] is None: continue
            h = m.ray_cast(t[0] - V3(0, .012, 0), V3(0, -1, 0), 1.5)
            d.append(h[3] if h[0] is not None else 1.5)
    return len(d) > 10 and float(np.median(d)) < .24 and float(np.mean(np.array(d) < .34)) > .75


def wheel_of(s, cfg):
    """руль: плоское кольцо 30…46 см в салоне. Вместе с ним спицы и подушка"""
    r = s.r.get('stw') # [x, y, z] примерное место, если нашлось не то, четвёртым наименьший радиус; 0: руля в модели нет
    if r == 0: return None
    e = s.hi - s.lo
    m = (s.lo + s.hi) / 2
    dg = np.linalg.norm(e, axis=1)
    k = np.nonzero((np.abs(m[:, 0]) > .16) & (np.abs(m[:, 0]) < .62) & (m[:, 1] > .42 * s.Ht) & (m[:, 1] < .82 * s.Ht) & (np.abs(m[:, 2]) < 1.05) & (dg > .36) & (dg < .72) & (s.cnt > (20 if r else 60)))[0]
    if r: k = k[np.linalg.norm(m[k] - r[:3], axis=1) < .2]
    best = None
    for j in k:
        q = s.P[(s.c == j)].reshape(-1, 3).astype('f8')
        if not s.live[np.argmax(s.c == j)]: continue
        c = (q.min(0) + q.max(0)) / 2
        w, v = np.linalg.eigh(np.cov((q - q.mean(0)).T))
        ax = v[:, 0]
        t = (q - c) @ ax
        rad = np.linalg.norm(q - c - t[:, None] * ax, axis=1)
        if r and len(r) > 3 and rad.max() < r[3]: continue
        if not .15 < rad.max() < .235 or np.percentile(np.abs(t), 95) > .09 or abs(ax[2]) < .5: continue
        sc = np.percentile(rad, 30) / rad.max()
        if best is None or sc > best[0]: best = (sc, c, ax, rad.max(), j)
    if best is None or best[0] < .35: return None
    _, c, ax, R, j = best
    ax = ax * -np.sign(ax[2])
    # всё, что целиком внутри кольца, крутится вместе с ним
    f = np.nonzero(s.live & (np.linalg.norm(s.ce - c, axis=1) < R * 1.1))[0]
    d = s.P[f].astype('f8') - c
    t = d @ ax
    r = np.linalg.norm(d - t[..., None] * ax, axis=2)
    n = len(s.cnt)
    R_, X_, N_ = np.zeros(n), np.zeros(n), np.bincount(s.c[f], minlength=n)
    np.maximum.at(R_, s.c[f], r.max(1)); np.maximum.at(X_, s.c[f], np.abs(t).max(1))
    ok = (N_ == s.cnt) & (R_ < R * 1.02) & (X_ < .10)
    ok[j] = True
    cfg['stc'] = [round(float(v), 3) for v in c]
    cfg['sta'] = [round(float(v), 3) for v in ax]
    return f[ok[s.c[f]]]


def pipes(s, cfg):
    """концы выхлопа: круглые кольца внизу сзади"""
    if 'pipes' in s.r:
        L = s.r['pipes']
        cfg.update(pipes=[p[0] for p in L], py=round(sum(p[1] for p in L) / len(L), 3), pz=round(min(p[2] for p in L), 3), lip=[s.r.get('lipr', .045), 0, 0])
        return 'запись'
    e, m = s.hi - s.lo, (s.lo + s.hi) / 2
    k = np.nonzero((s.lo[:, 2] < s.L[1] + .34) & (m[:, 1] < .5) & (m[:, 1] > .12) & (e[:, 0] > .04) & (e[:, 0] < .17) & (np.abs(e[:, 0] - e[:, 1]) < .3 * e[:, 0]) & (s.cnt >= 16))[0]
    o = []
    for j in k:
        f = np.nonzero(s.c == j)[0]
        if not s.live[f[0]] or s.cat[f[0]] in LAMP + ('paint1',): continue
        q = s.P[f].reshape(-1, 3)
        q = q[q[:, 2] < s.lo[j, 2] + .02]
        r = np.linalg.norm(q[:, :2] - m[j, :2], axis=1)
        if len(q) < 12 or np.ptp(r) > .55 * r.max() or r.max() > .62 * e[j, 0]: continue
        if any(np.linalg.norm(m[j, :2] - p[0][:2]) < .05 for p in o): continue
        o.append((m[j], s.lo[j, 2], r.max()))
    if not o:
        cfg.update(pipes=[.45, -.45], py=.30, pz=round(s.L[1] + .03, 3), lip=[.045, 0, 0])
        return 'не нашлись, стоят по умолчанию'
    cfg.update(pipes=[round(float(p[0][0]), 3) for p in o], py=round(float(np.mean([p[0][1] for p in o])), 3), pz=round(float(min(p[1] for p in o)) - .005, 3), lip=[round(float(np.mean([p[2] for p in o])) * .85, 3), 0, 0])
    return f'нашлось {len(o)}'


# ---------- картинки
def atlas(s, T, big=2048):
    """T: имя -> сетка с uv и номером картинки по граням (img). Берёт только нужные куски картинок и складывает на один лист"""
    R = [] # куски картинок: [номер, картинка, x, y, ширина, высота, размеры картинки, мельче во сколько раз]
    for q in T.values():
        q['isl'] = np.zeros(len(q['I']), 'i4')
        for k in np.unique(q['img']):
            f = np.nonzero(q['img'] == k)[0]
            I = q['I'][f]
            u = q['uv'][I].astype('f8')
            h, w = s.pic(k).shape[:2]
            c = blinkio.pieces(np.concatenate([u, np.zeros((*u.shape[:2], 1))], 2), np.zeros(len(u), 'i8'), 1e-4)
            n = c.max() + 1
            lo, hi = np.full((n, 2), 9.), np.full((n, 2), -9.)
            np.minimum.at(lo, c, u.min(1)); np.maximum.at(hi, c, u.max(1))
            lo, hi = lo * [w, h] - 3, hi * [w, h] + 3
            own = np.arange(n)
            while True: # перекрывающиеся куски складываем в один
                hit = False
                L = np.unique(own)
                for i_, a_ in enumerate(L):
                    o = L[i_ + 1:]
                    o = o[own[o] == o]
                    if own[a_] != a_ or not len(o): continue
                    m = o[(lo[o, 0] < hi[a_, 0]) & (hi[o, 0] > lo[a_, 0]) & (lo[o, 1] < hi[a_, 1]) & (hi[o, 1] > lo[a_, 1])]
                    if len(m):
                        lo[a_], hi[a_] = np.minimum(lo[a_], lo[m].min(0)), np.maximum(hi[a_], hi[m].max(0))
                        own[np.isin(own, m)] = a_
                        hit = True
                if not hit: break
            c = own[c]
            area2 = lambda p: np.abs((p[:, 1, 0] - p[:, 0, 0]) * (p[:, 2, 1] - p[:, 0, 1]) - (p[:, 1, 1] - p[:, 0, 1]) * (p[:, 2, 0] - p[:, 0, 0]))
            P3 = q['P'][I]
            wa = np.linalg.norm(np.cross(P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0]), axis=1)
            ua = area2(u * [w, h])
            for a_ in np.unique(c):
                m = c == a_
                x0, y0 = np.floor(lo[a_]).astype(int)
                x1, y1 = np.ceil(hi[a_]).astype(int)
                d = math.sqrt(ua[m].sum() / max(wa[m].sum(), 1e-9)) # точек картинки на метр
                q['isl'][f[m]] = len(R)
                R.append([len(R), k, x0, y0, x1 - x0, y1 - y0, w, h, min(1., DENS / max(d, 1))])
    def pack(W, k): # полками, от высоких к низким
        x = y = row = 0
        o = {}
        for r in sorted(R, key=lambda r: -r[5] * r[8]):
            w, h = max(8, int(r[4] * k * r[8])), max(8, int(r[5] * k * r[8]))
            if w > W: return None
            if x + w > W: x, y, row = 0, y + row, 0
            o[r[0]] = (x, y, w, h)
            x += w
            row = max(row, h)
        return o if y + row <= W else None
    k = 1.
    W = next((w for w in (128, 256, 512, 1024, 2048) if w <= big and pack(w, 1.)), big)
    while not pack(W, k): k *= .93 # не влезло и на самый большой лист: всё чуть мельче
    put = pack(W, k)
    A = np.zeros((W, W, 4), 'u1')
    A[..., 3] = 255
    for r in R:
        n_, k_, x0, y0, w0, h0, w, h, _ = r
        x, y, a, b = put[n_]
        src = s.pic(k_)
        # среднее по площади: мелкий рисунок не рябит
        ss = max(1, int(math.ceil(max(w0 / a, h0 / b))))
        acc = np.zeros((b, a, 4), 'f4')
        for i in range(ss):
            for j in range(ss):
                X = (x0 + (np.arange(a) + (i + .5) / ss) * w0 / a).astype(int) % w
                Y = (y0 + (np.arange(b) + (j + .5) / ss) * h0 / b).astype(int) % h
                acc += src[Y][:, X]
        A[y:y + b, x:x + a] = np.round(acc / ss / ss)
    for q in T.values():
        im = np.zeros(len(q['uv']), 'i8')
        im[q['I'].ravel()] = np.repeat(q['isl'], 3)
        B = np.array([[put[r[0]][0], put[r[0]][1], put[r[0]][2] / r[4], put[r[0]][3] / r[5], r[2], r[3], r[6], r[7]] for r in R])[im]
        uv = q['uv'].astype('f8') * B[:, 6:8]
        q['uv'] = np.clip((B[:, :2] + (uv - B[:, 4:6]) * B[:, 2:4]) / W, 0, 1).astype('f4')
        del q['img'], q['isl']
    return A


def webp(A, name, quality=88):
    h, w = A.shape[:2]
    m = bpy.data.images.new(name, w, h, alpha=False)
    m.pixels.foreach_set((A[::-1].astype('f4') / 255).ravel())
    f = f'{WORK}/{name}.webp'
    m.filepath_raw = f
    m.file_format = 'WEBP'
    m.save(quality=quality)
    bpy.data.images.remove(m)
    return open(f, 'rb').read()


# ---------- сборка
def build(i):
    s = blink.Src(i)
    s.pin = []
    blink.sort(s)
    s.size() # ещё раз: запись могла убрать антенну или мачту, а по высоте крыши считают салон и толчки
    r = s.r
    cfg = {}
    res = {}
    rims(s, res, cfg)
    s.say('диски', {k: len(q['I']) for k, q in res.items() if k[:2] == 'L0'})
    tuck(s, cfg)
    tuck_more(s, cfg)
    H4 = [(cfg['hubs'][k][0], cfg['hubs'][k][1], cfg['RA'][k > 1], cfg['W'][k > 1] * W0 * 2) for k in range(4)]
    s.H2 = H4
    stw = wheel_of(s, cfg)
    if 'stc' in cfg:
        x, y, z = cfg['stc']
        cfg['drv'] = [x, round(y - .365 * .84, 3), round(z - .43, 3)]
    if 'drv' in r: cfg['drv'] = r['drv']
    if 'drv' not in cfg: # руля нет: водителя сажаем от верхней кромки лобового стекла
        g = s.P[s.live & (s.cat == 'glass') & (s.ce[:, 2] > 0) & (np.abs(s.ce[:, 0]) < .35)].reshape(-1, 3)
        top = g[g[:, 1] > np.percentile(g[:, 1], 92)][:, 2].mean() if len(g) else .1
        cfg['drv'] = [.36, round(.30 * s.Ht, 3), round(float(np.clip(top - .34, -.45, .1)), 3)]
    d = cfg['drv']
    cfg['eye'] = r.get('eye', [d[0], round(min(d[1] + .66, s.Ht - .13), 3), round(d[2] + .02, 3)])
    s.say('руль', cfg.get('stc'), 'глаза', cfg['eye'], '| трубы', pipes(s, cfg), cfg['pipes'], cfg['py'], cfg['pz'])
    # что видно снаружи, снизу и с места водителя
    live = np.nonzero(s.live)[0]
    clear = np.isin(s.cat[live], CLEAR)
    b = bvh(s.P[live])
    bx = (np.array([-1.15, 0, s.L[1] - .05]), np.array([1.15, max(s.Ht, 1.2) + .15, s.L[0] + .05]))
    up, dn = views()
    F, K = shoot(b, len(live), clear, up, bx)
    shoot(b, len(live), clear, dn, bx, .03, (F, K))
    # изнутри считаем отдельно: с места водителя потолок виден сотнями лучей, и его наружная сторона проиграла бы
    I = np.zeros(len(live), 'i4'), np.zeros(len(live), 'i4')
    for e in (cfg['eye'], [-cfg['eye'][0], cfg['eye'][1], cfg['eye'][2]], [0, cfg['eye'][1] + .02, -.5]): around(b, len(live), clear, e, I)
    ins = F + K == 0
    F, K = np.where(ins, I[0], F * 1000 + np.minimum(I[0], 9)), np.where(ins, I[1], K * 1000 + np.minimum(I[1], 9)) # снаружи главнее
    live, F, K = single(s, live, F, K)
    clear = np.isin(s.cat[live], CLEAR)
    vis = spread(s, live, (F + K) > 0)
    # изнанкой наружу: переворачиваем; видно с двух сторон: добавляем вторую сторону
    bad = turned(s, live, F, K)
    F, K = np.where(F >= 1000, F // 1000 + F % 1000, F), np.where(K >= 1000, K // 1000 + K % 1000, K)
    two = (K > 2) & (F > 0) & (K > .12 * F) & ~clear & ~bad
    fl = live[bad]
    s.P[fl] = s.P[fl][:, ::-1]
    s.N[fl] = s.N[fl][:, ::-1]
    n = np.cross(s.P[live, 1] - s.P[live, 0], s.P[live, 2] - s.P[live, 0])
    dt = (s.N[live] * n[:, None]).sum(2)
    neg = dt.sum(1) < 0
    s.N[live[neg]] *= -1
    s.say('видно', int(vis.sum()), 'из', len(live), 'перевёрнуто', int(bad.sum()), 'двусторонних', int(two.sum()))
    pan = panels(s)
    cn = collections.Counter()
    for k in np.unique(pan[live]).tolist(): cn[str(k) or 'кузов'] = round(float(s.ar[live][pan[live] == k].sum()), 2)
    s.say('панели, м2:', dict(cn), s.pw)
    if 'h' not in cn or 'b' not in cn or 'u' not in cn: print('   крупные куски:', *sorted(s.big, reverse=True)[:14], sep='\n   ')
    # мотор и начинка самой модели: что откроется, если снять крышки
    use = np.zeros(len(s.P), bool)
    use[live[vis]] = True
    bay = np.zeros(len(s.P), bool)
    lids = np.isin(pan, ('h', 't'))
    if (lids & s.live).any() and not r.get('nobay'):
        rest = np.nonzero(s.live & ~lids)[0]
        cl_ = np.isin(s.cat[rest], CLEAR)
        F2 = [np.zeros(len(rest), 'i4'), np.zeros(len(rest), 'i4')]
        b2 = bvh(s.P[rest])
        for k in 'ht':
            q = s.P[(pan == k) & s.live].reshape(-1, 3)
            if len(q): shoot(b2, len(rest), cl_, [(a, e) for e in (38, 62) for a in range(0, 360, 60)] + [(0, 88)], (q.min(0) + [0, -.45, 0], q.max(0)), .014, F2)
        v2 = spread(s, rest, (F2[0] + F2[1]) > 0, 1)
        bay[rest[v2]] = True
        bay &= ~use
        s.say('под крышками своего', int(bay.sum()), 'граней')
    # ---------- детали
    G, TX = {}, {}
    sub = s.sub
    code = np.where(bay, 'y', pan)
    # блестящее стекло на зеркале заднего вида это само зеркало
    s.cat[np.isin(pan, ('m', 'n')) & (s.cat == 'chrome')] = 'mirror'
    if stw is not None:
        code = code.astype('U2')
        code[stw] = 'st'
        use[stw] = True
    keep = use | bay
    keep &= s.cat != 'plate'
    second = np.zeros(len(s.P), bool)
    second[live[two & vis]] = True
    paintish = np.isin(s.cat, ('paint1', 'paint2'))
    liv = bool(r.get('livery'))
    textured = s.tx & ~np.isin(s.cat, LAMP + ('paint1', 'paint2', 'inner', 'gap')) & keep & ~bay
    span = np.ptp(s.U, axis=1).max(1)
    textured &= span < .9
    q = s.live & keep
    for k in np.unique(np.char.add(np.char.add(code[q].astype('U2'), '|'), np.char.add(s.cat[q], np.char.add('|', sub[q].astype('U6'))))):
        c, m, j = k.split('|')
        j = int(j)
        f = np.nonzero(q & (code == c) & (s.cat == m) & (sub == j))[0]
        x = s.S[j]
        for tx in (False, True):
            g = f[textured[f] == tx]
            if not len(g): continue
            P, N, U = s.P[g], s.N[g], s.U[g]
            h = second[g]
            if h.any() and not tx: # вторая сторона тонкого листа: держим отдельно (номер от TWO), чтобы изнанка панелей строилась только по лицевой
                k2 = (c, m, TWO + (j if m in COLD else 0))
                G[k2] = merge([G.get(k2), blinkio.index(P[h][:, ::-1] - N[h][:, ::-1] * .0012, -N[h][:, ::-1])])
            if tx:
                U = U - np.floor(U.min(1, keepdims=True) + 1e-6)
                mm = 'texe' if x['em'] and x.get('emt') is not None else 'tex'
                o = blinkio.index(P, N, U)
                o['img'] = np.full(len(o['I']), x['emt'] if mm == 'texe' and x['img'] is None else x['img'])
                TX.setdefault((c, mm), []).append(o)
            elif liv and m == 'paint1' and x['img'] is not None:
                U = U - np.floor(U.min(1, keepdims=True) + 1e-6)
                o = blinkio.index(P, N, U)
                o['img'] = np.full(len(o['I']), x['img'])
                TX.setdefault((c, 'paint1'), []).append(o)
            else: G[(c, m, j if m in COLD else 0)] = merge([G.get((c, m, j if m in COLD else 0)), blinkio.index(P, N)])
    G = {k: v for k, v in G.items() if v is not None and len(v['I'])}
    for k in list(G):
        if k[1] == 'glass' and k[0] != 'y': G[k] = outer(G[k])
    glow(s, G)
    s.say('граней до упрощения', sum(len(v['I']) for v in G.values()), 'с рисунком', sum(len(o['I']) for v in TX.values() for o in v))
    ZM = s.L[1], s.L[0]
    cfg['L'], cfg['H'] = [round(s.L[0], 3), round(s.L[1], 3)], round(s.Ht, 3)
    main = {k: v for k, v in G.items() if k[0] not in ('y', 'st')}
    liner = arches(main, H4, cfg, [o['P'] for (c, m), v in TX.items() if m == 'paint1' for o in v])
    G.update(main)
    fl, pr, yb = floor(main, H4, *ZM, r.get('floor'))
    # салон: свой, если водителю есть на что смотреть
    own = r.get('own', int(sum(area(v) for (c, m, j), v in G.items() if m == 'accent') + sum(area(v) for (c, m, j), v in G.items() if c == 'st') > 1.2))
    cfg['own'] = int(own)
    extra = {('', 'inner'): liner, ('', 'gap'): fl, ('f', 'inner'): pr}
    if not own:
        Q = {('', m): merge([v for (c, mm, j), v in G.items() if mm == m]) for m in ('paint1', 'paint2', 'gloss', 'trim', 'carbon', 'glass')}
        extra[('in', 'trim')] = real.cabin({k: v for k, v in Q.items() if v is not None})
        # торпедо доходит до стекла и у длинного наклонного стекла вылезало клином над капотом: держим его под обшивкой
        o_, q_ = cast_bvh([v for v in Q.values() if v is not None]), extra[('in', 'trim')]
        for p_ in q_['P']:
            h_ = o_.ray_cast(V3(p_[0], 3, p_[2]), V3(0, -1, 0), 4)
            if h_[0] is not None and p_[1] > h_[0][1] - .025: p_[1] = h_[0][1] - .025
        extra[('in', 'trim')]['col'] = np.tile([.022, .023, .025], (len(extra[('in', 'trim')]['P']), 1)).astype('f4')
    s.say('ниши готовы, руль до', round(math.degrees(cfg['st'])), 'градусов, пол', round(yb, 3), 'свой салон' if own else 'салон простой')
    s.say('краски, видной из салона, граней', 0 if r.get('lin') else indoor(G, cfg['eye'])) # lin: обивку кладём сами, лист остаётся целым
    # три ступени
    body = {k: v for k, v in G.items() if k[0] != 'y'}
    motor = {k: v for k, v in G.items() if k[0] == 'y'}
    k_ = r.get('bud', 1.)
    back = {} # вторые стороны листов
    nets = {}
    UNF[:] = [1] if r.get('unf') else []
    for k in list(body):
        if k[1] not in ('trim', 'gloss', 'chrome', 'carbon', 'metal', 'accent', 'inner'): continue
        if r.get('rem'):
            body[k], g_ = coarse(body[k], r['rem'])
            if g_: s.say('слито по сетке', k, g_, 'всего стало', len(body[k]['I']))
        v, nets[k] = lace(body[k])
        if nets[k] is not None: s.say('соты', k, len(body[k]['I']) - (len(v['I']) if v else 0), '->', len(nets[k]['I']))
        if v is None: del body[k]
        else: body[k] = v
    for lod, bud in ((0, blink.BUD0 * k_), (1, blink.BUD1)):
        g = {k: v for k, v in body.items() if not lod or (k[1] not in blink.FAR_OFF and k[0] != 'st')}
        n = share(g, bud - sum(len(o['I']) for v in TX.values() for o in v) * (.6 if not lod else 0))
        col = {}
        for (c, m, j), v in g.items():
            q = fit(v, n[(c, m, j)], 2.5e-5 if not lod else 3e-4, 0 if lod else .006)
            if q is None or not len(q['I']): continue
            if m in COLD: q['col'] = np.tile(np.maximum(s.S[j % TWO]['c'], .010), (len(q['P']), 1)).astype('f4')
            to = back if j >= TWO else res
            to[f'L{lod}_Z{c}_{m}'] = merge([to.get(f'L{lod}_Z{c}_{m}'), q])
        for (c, m, j), q in nets.items() if not lod else (): # вдали сот нет: за ними и так темно
            if q is None: continue
            if m in COLD: q['col'] = np.tile(np.maximum(s.S[j % TWO]['c'], .010), (len(q['P']), 1)).astype('f4')
            to = back if j >= TWO else res
            to[f'L0_Z{c}_{m}'] = merge([to.get(f'L0_Z{c}_{m}'), q])
        for (c, m), v in extra.items():
            if v is None or (lod and c == 'in'): continue
            q = v if not lod or m == 'gap' else real.reduce(v, max(60, len(v['I']) // 3))
            res[f'L{lod}_Z{c}_{m}'] = merge([res.get(f'L{lod}_Z{c}_{m}'), {a: b_ for a, b_ in q.items()}])
    if motor:
        n = share(motor, 15000)
        for (c, m, j), v in motor.items():
            q = fit(v, n[(c, m, j)], 6e-5, .012)
            if q is None or not len(q['I']): continue
            mm = m if m not in ('paint1', 'glass', 'lens') else 'gloss'
            if mm in COLD: q['col'] = np.tile(np.maximum(s.S[j % TWO]['c'], .010), (len(q['P']), 1)).astype('f4')
            res[f'L0_Zy_{mm}'] = merge([res.get(f'L0_Zy_{mm}'), q])
    # тёмный слой за стеклом: у соперника салона нет, у машины без салона его видно только изнутри
    for lod in (0, 1):
        if own and not lod: continue
        g = merge([q for k, q in res.items() if k.startswith(f'L{lod}_Z') and k.endswith('_glass')])
        if g is not None: res[f'L{lod}_Z_inner'] = merge([res.get(f'L{lod}_Z_inner'), dict(P=g['P'] - g['N'] * .022, N=g['N'], I=g['I'])])
    if UNF:
        for k in [k for k in res if k.endswith('_paint1')]:
            res[k], g_ = unflip(res[k])
            if g_: s.say('вывернуто обратно граней', k, g_)
    # лист в один слой: dbl видно с двух сторон той же краской (кузов пикапа), lin изнутри закрыт чёрной обивкой (двери без изнанки)
    for f_, lods in (('dbl', (0, 1)), ('lin', (0,))):
        if not r.get(f_): continue
        x0, x1, y0, y1, z0, z1 = r[f_]
        for k in [f'L{lod}_Z_{m}' for lod in lods for m in ('paint1', 'trim', 'gloss')]:
            if res.get(k) is None: continue
            q = res[k]
            c = q['P'][q['I']].mean(1)
            w = (np.abs(c[:, 0]) >= x0) & (np.abs(c[:, 0]) <= x1) & (c[:, 1] > y0) & (c[:, 1] < y1) & (c[:, 2] > z0) & (c[:, 2] < z1)
            if f_ == 'lin': # только грани, что смотрят наружу от середины салона: иначе обивка вылезет поверх краски
                g_ = q['P'][q['I']]
                w &= (np.cross(g_[:, 1] - g_[:, 0], g_[:, 2] - g_[:, 0]) * (c - [0, (y0 + y1) / 2, (z0 + z1) / 2])).sum(1) > 0
            if not w.any(): continue
            o = sub_(q, w)
            o = {**o, 'N': -o['N'], 'I': o['I'][:, ::-1]}
            if f_ == 'lin':
                o = dict(P=o['P'] + o['N'] * .010, N=o['N'], I=o['I'])
                k = 'L0_Z_inner'
            res[k] = merge([res.get(k), o])
            s.say('вторая сторона', f_, k, len(o['I']))
    s.say('упрощено, кусков с добавкой', len(BOOST), 'граней', sum(b[0] // 2 for b in BOOST))
    cutout(s, res, back, r)
    # картинки
    img = []
    if TX:
        T = {}
        for (c, m), L in TX.items():
            q = dict(P=np.concatenate([o['P'] for o in L]), N=np.concatenate([o['N'] for o in L]), uv=np.concatenate([o['uv'] for o in L]), I=np.concatenate([o['I'] + sum(len(p['P']) for p in L[:k]) for k, o in enumerate(L)]), img=np.concatenate([o['img'] for o in L]))
            T[(c, m)] = q
        if liv and not own: # потолок: крыша с раскраской изнутри прозрачна, и над головой видно небо
            e_ = cfg['eye']
            for (c, m), q in T.items():
                if m != 'paint1': continue
                f = q['P'][q['I']]
                g, n_ = f.mean(1), np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0])
                w = (n_[:, 1] > .25 * np.linalg.norm(n_, axis=1)) & (g[:, 1] > e_[1] - .06) & (np.abs(g[:, 0]) < .85) & (g[:, 2] > e_[2] - 1.) & (g[:, 2] < e_[2] + .9)
                if w.sum() < 4: continue
                o = real.reduce(sub_({a: q[a] for a in 'PNI'}, w), 900)
                o = dict(P=o['P'] - o['N'] * .012, N=-o['N'], I=o['I'][:, ::-1])
                res['L0_Z_inner'] = merge([res.get('L0_Z_inner'), o])
                s.say('потолок под раскраской, граней', len(o['I']))
        A = atlas(s, T)
        img = [('sheet', webp(A, f'{i}_sheet'))]
        half = A.shape[0] // 2
        if liv: img.append(('small', webp(A.reshape(half, 2, half, 2, 4).astype('f4').mean((1, 3)).astype('u1'), f'{i}_small', 80)))
        for (c, m), q in T.items():
            res[f'L0_Z{c}_{m}'] = reduce_uv(q, 60000 if m == 'paint1' else 16000)
            if m == 'paint1': res[f'L1_Z{c}_{m}'] = reduce_uv(q, int(9000 * len(q['I']) / sum(len(v['I']) for (_, mm), v in T.items() if mm == m)))
            else: # вдали вместо рисунка средний цвет
                Y = np.clip((q['uv'][:, 1] * A.shape[0]).astype(int), 0, A.shape[0] - 1)
                X = np.clip((q['uv'][:, 0] * A.shape[1]).astype(int), 0, A.shape[1] - 1)
                o = {a: q[a] for a in 'PNI'}
                cl = lin(A[Y, X, :3].astype('f4') / 255)
                if len(o['I']) > 1500: # цвет переносим с ближайшей точки
                    o = fit(o, 1500, 2e-4)
                    if o is None: continue
                    from mathutils.kdtree import KDTree
                    kd = KDTree(len(q['P']))
                    for a, p in enumerate(q['P']): kd.insert(p, a)
                    kd.balance()
                    cl = cl[[kd.find(p)[1] for p in o['P']]]
                o['col'] = cl.astype('f4')
                if c != 'st' and abs(o['P'][:, 2]).max() > 1.5: res[f'L1_Z{c}_trim'] = merge([res.get(f'L1_Z{c}_trim'), o])
        s.say('лист картинок', A.shape[0], 'на', sum(len(b_) for _, b_ in img) >> 10, 'КБ')
    # стык сторон: повтор одного и того же места на двух сторонах листа не мерцает
    res = {k: q for k, q in res.items() if q is not None and len(q['I'])}
    # подвеска, мотор под крышкой, изнанка панелей
    travel(res, H4, cfg)
    lid = {}
    for k in 'ht':
        L = [q for n_, q in res.items() if n_.startswith(f'L0_Z{k}_') and n_.split('_')[-1] in ('paint1', 'paint2', 'carbon', 'gloss', 'trim', 'glass') and area(q) > .05]
        if L and sum(area(q) for q in L) > .3: lid[k] = L
    for k, L in lid.items():
        ft = real.Foot(L)
        front = np.concatenate([q['P'] for q in L])[:, 2].mean() > 0
        if real_motor(L, ft, res, front): s.say('мотор под', k, 'из самой модели')
        elif front or k == s.r.get('eng'):
            e = engine(L, ft, front, s.r.get('engc', [.30, .02, .02]), s.r.get('eng', 'h') == k) # мотор не здесь: только корыто багажника
            for n_ in [n_ for n_ in res if n_ != '+' and n_.startswith('L0_Zy_')] if e else []: # чужая пустая начинка под этой крышкой уступает место
                q = res[n_]
                c = q['P'][q['I']].mean(1)
                t = ft(c[:, 0], c[:, 2]) < .05
                if t.all(): del res[n_]
                elif t.any(): res[n_] = sub_(q, ~t)
            for m, q in (e or {}).items(): # капот бывает вместе с крыльями: край корыта прижимаем к колёсам изнутри
                P_ = q['P'].copy()
                for h in H4:
                    in_ = (P_[:, 0] * np.sign(h[0]) > abs(h[0]) - h[3] / 2 - .05) & (np.abs(P_[:, 2] - h[1]) < h[2] + .12)
                    P_[in_, 0] = np.sign(h[0]) * (abs(h[0]) - h[3] / 2 - .05)
                f_ = P_[q['I']]
                e[m] = sub_({**q, 'P': P_}, np.linalg.norm(np.cross(f_[:, 1] - f_[:, 0], f_[:, 2] - f_[:, 0]), axis=1) > 1e-6)
            for m, q in (e or {}).items(): res[f'L0_Zy_{m}'] = merge([res.get(f'L0_Zy_{m}'), q])
        U_ = real.under(L, ft, ('gloss', 'trim'), wh=H4)
        bb = cast_bvh(L + list(U_.values()))
        for m, q in U_.items():
            for lod, o in ((0, q), (1, real.reduce(q, max(60, len(q['I']) // 5)))):
                o = ao({**o}, bb, 14, .25, .8)
                if m in COLD: o['col'] = np.tile([.35, .35, .36] if m == 'chrome' else [.02, .021, .022], (len(o['P']), 1)).astype('f4')
                o['ok'] = 1
                res.setdefault('+', []).append((f'L{lod}_Z{k}_{m}', o))
    for k in 'bu':
        L = [q for n_, q in res.items() if n_ != '+' and n_.startswith(f'L0_Z{k}_paint')]
        if not L: continue
        b_ = cast_bvh(L)
        q = merge([fit({a: v[a] for a in 'PNI'}, 900) for v in L])
        # закрытая накладкой краска бывает вывернута: наружу считаем от середины машины, иначе лист встаёт перед бампером
        c = q['P'].mean(0)
        n_ = np.where(((q['P'] - [0, c[1], c[2] - np.sign(c[2]) * .9]) * q['N']).sum(1, keepdims=True) < 0, -1, 1)
        q['N'] = q['N'] * n_
        f = q['P'][q['I']]
        w = (np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]) * q['N'][q['I']].sum(1)).sum(1) < 0
        q['I'] = np.where(w[:, None], q['I'][:, ::-1], q['I'])
        # садится на полтора сантиметра под настоящей поверхностью, иначе после упрощения выглядывает наружу
        p = q['P'].copy()
        for j, (v, n_) in enumerate(zip(q['P'].tolist(), q['N'].tolist())):
            v, n_ = Vector(v), Vector(n_)
            h_ = b_.ray_cast(v - n_ * .035, n_, .07)
            d_ = (h_[3] - .035) if h_[0] is not None else 0
            p[j] = v + n_ * (min(d_, 0) - .015)
        # лист грубее самой панели: на вогнутом месте он вылез бы наружу чёрными клиньями. Грань, перед которой краски нет, лишняя
        good = np.ones(len(q['I']), bool)
        for j, i_ in enumerate(q['I']):
            v, n_ = p[i_], Vector(q['N'][i_].mean(0)).normalized()
            c = v.mean(0)
            for x in (c, *(c + (v - c) * .85), *(c + ((v + v[[1, 2, 0]]) / 2 - c) * .85)):
                h_ = b_.ray_cast(Vector(x), n_, .09)
                g_ = b_.ray_cast(Vector(x), -n_, .05) # краска позади и смотрит наружу: лист уже снаружи (ниша номера)
                if h_[0] is None or h_[3] < .003 or h_[1].dot(n_) < .2 and h_[3] > .02 or g_[0] is not None and g_[1].dot(n_) > .2:
                    good[j] = False
                    break
        q = dict(P=p, N=-q['N'], I=q['I'][good][:, ::-1])
        q['col'] = np.tile([.02, .021, .022], (len(q['P']), 1)).astype('f4')
        q['ao'] = np.full(len(q['P']), .7, 'f4')
        for lod in (0, 1): res.setdefault('+', []).append((f'L{lod}_Z{k}_trim', q))
    add = res.pop('+', [])
    for k, q in back.items():
        if len(q['I']): res[k] = merge([res.get(k), q])
    s.say('изнанка готова')
    # затенение углов
    gv = dict(P=np.array([[-9, 0, -9], [9, 0, -9], [9, 0, 9], [-9, 0, 9]], 'f8'), I=np.array([[0, 2, 1], [0, 3, 2]]))
    for lod, rays in ((0, 18), (1, 10)):
        N_ = [k for k in res if k.startswith(f'L{lod}_Z') and 'ao' not in res[k]]
        b_ = cast_bvh([res[k] for k in N_ if k.split('_')[-1] not in CLEAR and '_Zy_' not in k] + [gv])
        be = cast_bvh([res[k] for k in N_ if '_Zy_' in k]) if any('_Zy_' in k for k in N_) else None
        for k in N_:
            if k.split('_')[-1] in CLEAR: res[k]['ao'] = np.ones(len(res[k]['P']), 'f4')
            else: ao(res[k], be if '_Zy_' in k else b_, rays, .42 if '_Zy_' not in k else .2, .95)
    for n_, q in add: q.pop('ok', None); res[n_] = merge([res.get(n_), q])
    if not r.get('nokit') is True:
        import blinkparts
        res.update(blinkparts.kit(s, res, H4, cfg))
    s.say('из шины убрано граней', untyre(res, cfg))
    far(s, res, H4)
    lamps(res, cfg, r)
    f = (s.cat == 'plate') & (s.ce[:, 2] < -1) & s.live
    if f.any() and 'plate' not in r: # рамка номера в самой модели: наш встаёт на её место
        q = s.P[f].reshape(-1, 3)
        cfg['plate'] = round(float((q[:, 1].min() + q[:, 1].max()) / 2), 3)
        w = float(np.ptp(q[:, 0]))
        if w < .5: cfg['ps'] = round(max(.55, w / .53), 2)
    spots(res, cfg, r)
    # паспорт
    W = max(abs(h[0]) for h in H4) + W0 * max(cfg['W'])
    cfg.update(R=round(sum(cfg['RA']) / 2, 3), wd=round(W / 1.02, 3), lie=1, up=r.get('up', 0), col=[float(v) for v in s.main['c']])
    # руль и сиденья в мерах водителя, номер на двери
    zm = (H4[0][1] + H4[2][1]) / 2
    cfg['rn'] = r.get('rn', [round(zm + .05, 2), round(.47 * s.Ht, 2), 112])
    cfg['rt'] = r.get('rt', [0, round(-.18, 2), 96])
    if 'stc' in cfg: # руль лежит около своей середины
        pass
    n = {f'L{l}': sum(len(q['I']) * (4 if 0 else 1) * (2 if k[4:6] in ('sp', 'ty', 'dc', 'cl') and k[6] in '01' else 1) for k, q in res.items() if k.startswith(f'L{l}_') and '_Zy_' not in k and '_Zk' not in k) for l in (0, 1, 2)}
    cfg['tri'] = [n['L0'], n['L1'], n['L2']]
    cfg['img'] = [k for k, _ in img]
    sz = blinkio.save(dict(sorted(res.items())), f'{OUT}/{i}.glb', dict(id=i, src=r['file'], **cfg), img) # размеры лежат в самом файле, их читает blink_pack.py
    json.dump(cfg, open(f'{WORK}/cfg_{i}.json', 'w'), ensure_ascii=False)
    s.say(f"файл {sz / 1e6:.1f} МБ, деталей {len(res)}, граней вместе с колёсами {cfg['tri']}, размеры", json.dumps({k: cfg[k] for k in ('hubs', 'RA', 'W', 'st', 'tr', 'L', 'H', 'pipes', 'tl', 'hl', 'plate') if k in cfg}))
    show(s, res, H4, cfg)


def bulbs(s, G):
    """круглая лампа за каждым стеклом фары, за длинным две"""
    q = merge([{a: v[a] for a in 'PNI'} for (c, m, j), v in G.items() if m == 'lens' and c != 'y'])
    if q is None: return 0
    o, seen = [], []
    for p in sorted(real.pieces(q), key=lambda p: -np.ptp(p['P'], 0)[:2].prod()):
        l, h = p['P'].min(0), p['P'].max(0)
        c, e = (l + h) / 2, h - l
        if c[2] < 1.2 or c[1] < .36 * s.Ht or e[0] < .06 or e[1] < .05: continue
        b = cast_bvh([p])
        r = float(np.clip(.27 * e[1], .022, .052))
        for x in ((c[0] - .21 * e[0], c[0] + .21 * e[0]) if e[0] > 1.7 * e[1] else (c[0],)):
            if any(math.hypot(x - a, c[1] - y) < .07 for a, y in seen): continue
            k = b.ray_cast(V3(x, c[1], 4), V3(0, 0, -1), 5)
            if k[0] is None: continue
            seen.append((x, c[1]))
            o.append(lathe([(.001, 0), (r * .75, 0), (r, -.006), (r, -.012)], 20, closed=False, ax='z') if 0 else disc(x, c[1], k[0][2] - .030, r))
    if o: G[('', 'head', 0)] = merge([G.get(('', 'head', 0)), *o])
    return len(o)


def disc(x, y, z, r, n=20):
    a = np.arange(n) * math.tau / n
    V = np.r_[[[x, y, z + r * .22]], np.c_[x + r * .7 * np.cos(a), y + r * .7 * np.sin(a), np.full(n, z + r * .14)], np.c_[x + r * np.cos(a), y + r * np.sin(a), np.full(n, z)]]
    T = [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)] + [t_ for k in range(n) for t_ in ((1 + k, 1 + n + k, 1 + n + (k + 1) % n), (1 + k, 1 + n + (k + 1) % n, 1 + (k + 1) % n))]
    return smooth(V, np.array(T), 60)


def glow(s, G):
    """у модели есть стёкла фар и фонарей, но под ними нечему гореть: ставим лампы"""
    def put(src, front, to, k, back):
        L = [q for (c, m, j), q in G.items() if m in src and c != 'y']
        q = merge([{a: v[a] for a in 'PNI'} for v in L])
        if q is None: return 0
        o, n = [], 0
        for p in real.pieces(q):
            l, h = p['P'].min(0), p['P'].max(0)
            c, e = (l + h) / 2, h - l
            if (c[2] > 0) != front or abs(c[2]) < 1.2 or e.max() < .05 or c[1] < .28 * s.Ht: continue
            f = np.cross(p['P'][p['I'][:, 1]] - p['P'][p['I'][:, 0]], p['P'][p['I'][:, 2]] - p['P'][p['I'][:, 0]])
            u = (f[:, 2] > 0) == front # только наружная сторона
            if not u.any(): continue
            p = sub_(p, u)
            o.append(dict(P=((p['P'] - c) * [k, k, 1] + c - [0, 0, back if front else -back]).astype('f4'), N=p['N'], I=p['I']))
            n += 1
        if o: G[('', to, 0)] = merge([G.get(('', to, 0)), *o])
        return n
    kinds = lambda front: {m for (c, m, j), q in G.items() if c != 'y' and len(q['I']) and (np.abs(q['P'][:, 2]) > 1.2).any() and ((q['P'][:, 2].mean() > 0) == front)}
    for x, y, z, rr, *k in s.r.get('lamps', []): # лампы по записи, сразу обе стороны
        for sx in (-1, 1): G[(k[0] if k else '', 'head', 0)] = merge([G.get((k[0] if k else '', 'head', 0)), disc(sx * x, y, z, rr)])
    if 'head' not in kinds(True): s.say('свои лампы фар не нашлись, поставлено', bulbs(s, G))
    if 'brake' not in kinds(False): s.say('свои огни стопов не нашлись, поставлено', put(('lensr',), False, 'brake', .94, .012))


def cutout(s, res, back, r):
    """чего у модели нет отдельной панелью, вырезаем ровной линией из общего кузова: в покое шва не видно"""
    H, (L0, L1) = s.Ht, s.L
    zf, zr, RF, RB = s.H2[0][1], s.H2[2][1], s.H2[0][2], s.H2[2][2]
    have = {k.split('_')[1][1:] for k in res if k.startswith('L0_Z')}
    done = []
    def low(m, front):
        q = [v['P'][(v['P'][:, 2] > 0) == front] for k, v in res.items() if k.startswith('L0_') and k.split('_')[-1] in m]
        q = np.concatenate(q) if q else np.zeros((0, 3))
        return q[np.abs(q[:, 2]) > 1.2]
    C = r.get('cut', {})
    hl, tl = low(('head', 'lens'), True), low(('brake', 'lensr'), False)
    glass = np.concatenate([v['P'] for k, v in res.items() if k.startswith('L0_') and k.endswith('_glass')] or [np.zeros((0, 3))])
    gf = glass[(glass[:, 2] > .1) & (np.abs(glass[:, 0]) < .3)]
    T = {}
    if 'b' not in have and C.get('b', 1):
        yb = C.get('by', float(np.percentile(hl[:, 1], 2)) - .015 if len(hl) else .5 * H)
        zb = zf + RF + .075
        T['b'] = lambda p: np.maximum(zb - p[:, 2], p[:, 1] - yb)
    if 'u' not in have and C.get('u', 1):
        yu = C.get('uy', float(np.percentile(tl[:, 1], 2)) - .015 if len(tl) else .5 * H)
        zu = zr - RB - .075
        T['u'] = lambda p: np.maximum(p[:, 2] - zu, p[:, 1] - yu)
    if 'h' not in have and C.get('h', 1) and len(gf):
        z0 = C.get('hz0', float(gf[:, 2].max()) + .05)
        z1 = C.get('hz1', min(L0 - .24, float(np.percentile(hl[:, 2], 40)) if len(hl) else 9))
        xh = C.get('hx', min(abs(s.H2[0][0]) - .10, .66))
        yh = C.get('hy', .40 * H)
        # к носу капот сужается, углы скруглены
        T['h'] = lambda p: np.maximum.reduce([np.abs(p[:, 0]) - (xh - .10 * np.clip((p[:, 2] - z0) / max(z1 - z0, .1), 0, 1) ** 2), z0 - p[:, 2], p[:, 2] - z1, yh - p[:, 1]])
    for q in C.get('box', []): # своя крышка: панель и пределы [x, y0, y1, z0, z1]
        x_, y0, y1, z0_, z1_ = q[1:]
        T[q[0]] = lambda p, a=(x_, y0, y1, z0_, z1_): np.maximum.reduce([np.abs(p[:, 0]) - a[0], a[1] - p[:, 1], p[:, 1] - a[2], a[3] - p[:, 2], p[:, 2] - a[4]])
    for k, f in T.items():
        a = 0
        for R_, n in [(res, n) for n in list(res)] + [(back, n) for n in list(back)]:
            l, z, m = n.split('_')
            if z != 'Z' or l == 'L2' or m in ('inner', 'gap', 'glass', 'accent') or (m in LAMP and k in 'ht') or (m in ('head', 'lens', 'brake', 'lensr')): continue
            q = R_[n]
            if not len(q['I']): continue
            d = f(q['P'].astype('f8'))
            if d.min() >= 0: continue
            if 'uv' in q or 'col' in q: # цвет и рисунок не режем: берём грани целиком по середине
                t = f(q['P'][q['I']].mean(1).astype('f8')) < 0
                if t.any():
                    sp = lambda I: (lambda u, i_: {**{a_: v[u] for a_, v in q.items() if a_ != 'I'}, 'I': i_.reshape(-1, 3).astype('i4')})(*np.unique(I, return_inverse=True))
                    R_[f'{l}_Z{k}_{m}'] = merge([R_.get(f'{l}_Z{k}_{m}'), sp(q['I'][t])])
                    R_[n] = sp(q['I'][~t])
                continue
            i_, o = cutv(q, d)
            if i_ is None: continue
            if m.startswith('paint') and l == 'L0' and R_ is res: a += area(i_)
            R_[f'{l}_Z{k}_{m}'] = merge([R_.get(f'{l}_Z{k}_{m}'), i_])
            if o is None: del R_[n]
            else: R_[n] = o
        done.append((k, round(a, 2)))
    if done: s.say('вырезано из кузова, м2 краски:', done)


def lamps(res, cfg, r):
    """середина левых фар и фонарей, место номера"""
    def mid(m):
        C, A = [], []
        for k, q in res.items():
            if not k.startswith('L0_Z') or k.split('_')[-1] not in m: continue
            c = q['P'][q['I']].mean(1)
            a = np.linalg.norm(np.cross(q['P'][q['I'][:, 1]] - q['P'][q['I'][:, 0]], q['P'][q['I'][:, 2]] - q['P'][q['I'][:, 0]]), axis=1)
            t = (c[:, 0] > .3) & ((c[:, 2] > 1) if 'head' in m else (c[:, 2] < -1))
            C.append(c[t]); A.append(a[t])
        if not C or sum(a.sum() for a in A) < 1e-6: return None
        C, A = np.concatenate(C), np.concatenate(A)
        return [round(float(x), 3) for x in (C * A[:, None]).sum(0) / A.sum()]
    cfg['tl'] = r.get('tl') or mid(('brake',)) or mid(('lensr',)) or [.6, round(.55 * cfg['H'], 3), cfg['L'][1] + .1]
    cfg['hl'] = r.get('hl') or mid(('head',)) or mid(('head', 'lens')) or [.65, round(.5 * cfg['H'], 3), cfg['L'][0] - .2]
    cfg['plate'] = r.get('plate')


def spots(res, cfg, r):
    """где стоит номер (вдоль машины) и экран приборов: то же, что игра искала бы лучами при каждой сборке машины"""
    k = [q for n, q in res.items() if n.startswith('L0_Z') and not n.startswith('L0_Zk') and n.split('_')[1][1:] not in ('y', 'st') and n.split('_')[1][1:3] not in ('sp', 'ty', 'dc', 'cl')]
    b = cast_bvh(k)
    y = r.get('plate') or cfg.get('plate')
    if y:
        z, w = [], r.get('ps') or cfg.get('ps') or 1
        for x in (0, -.24, -.12, .12, .24):
            for d in (0, -.045, .045):
                h = b.ray_cast(V3(x * w, y + d * w, -6), V3(0, 0, 1), 9)
                if h[0] is not None: z.append((x == 0 and d == 0, h[0][2]))
        m = next((v for c, v in z if c), None)
        if m is not None: cfg['pp'] = round(float(min([m] + [v for _, v in z if m - v < (r.get('pd') or .12)])), 3)
    c = cfg.get('stc') or cfg['drv']
    d = V3(0, -.12, 1).normalized()
    h = b.ray_cast(V3(c[0], c[1] + .07, c[2] + .02), d, 3)
    cfg['sc'] = round(min(h[3] - .012 if h[0] is not None else .2, .26), 3)


def far(s, res, H4):
    """дальняя ступень: шесть тысяч граней вместе с колёсами"""
    bud = dict(paint1=1700, paint2=450, glass=300, carbon=220, trim=420, gloss=260, chrome=150, gap=40, inner=60, head=100, brake=100, signal=30, lensr=40, pipe=30, metal=40)
    g = {}
    for k, q in res.items():
        l, z, m = k.split('_')
        if l == 'L1' and z[1:3] not in ('sp', 'ty', 'dc', 'cl') and z != 'Zy' and m in bud: g.setdefault(m, []).append(q)
    tot = 0
    for m, L in g.items():
        a = np.array([area(q) for q in L])
        for q, w in zip(L, a / max(a.sum(), 1e-9)):
            n = max(12, int(bud[m] * w))
            cols = [None]
            if 'col' in q: # каждый цвет отдельно, иначе упрощение их перемешает
                u, r = np.unique(np.round(q['col'] * 4000).astype(int), axis=0, return_inverse=True)
                cols = range(len(u))
                r = r.ravel()
            for c in cols:
                p = q if c is None else {**q, 'I': q['I'][r[q['I'][:, 0]] == c]}
                if not len(p['I']) or area(p) < 4e-4: continue
                o = fit({a_: p[a_] for a_ in 'PNI'}, max(12, int(n * area(p) / max(area(q), 1e-9))), 4e-4)
                if o is None or not len(o['I']): continue
                b = np.zeros(len(o['P']), 'f4')
                from mathutils.kdtree import KDTree
                ix = np.unique(p['I'])
                kd = KDTree(len(ix))
                for e, v in enumerate(ix): kd.insert(q['P'][v], e)
                kd.balance()
                nr = np.array([ix[kd.find(v)[1]] for v in o['P']])
                o['ao'] = q['ao'][nr]
                if 'col' in q: o['col'] = q['col'][nr]
                if 'uv' in q: o['uv'] = q['uv'][nr]
                res[f'L2_Z_{m}'] = merge([res.get(f'L2_Z_{m}'), o])
    for k in list(res):
        if k.startswith('L2_Z') and 'ao' not in res[k]: res[k]['ao'] = np.full(len(res[k]['P']), .8, 'f4')


def show(s, res, H4, cfg):
    """снимки готового: своя ступень со всех сторон и дальняя"""
    for l, vs in ((0, 'abfr'), (1, 'ab'), (2, 'ab')) if not s.r.get('fast') else ():
        P, C, T = [], [], []
        def put(q, m, M=None):
            p = q['P'] if M is None else q['P'] * M[0] * [M[2], 1, M[2]] + M[1]
            c = np.array(blink.SHOW.get(m, (0, 1, 0)))
            if m == 'metal': c = np.array([.5, .5, .5])
            cl = np.tile(c, (len(q['I']), 1)) if 'col' not in q else q['col'][q['I']].mean(1) * .9 + .02
            P.append(p[q['I']]); C.append(cl * (.35 + .65 * q['ao'][q['I']].mean(1)[:, None])); T.append(np.full(len(q['I']), m in CLEAR))
        for k, q in res.items():
            a, z, m = k.split('_')
            if a != f'L{l}' or z == 'Zy' or z[:2] == 'Zk': continue
            if z[1:3] in ('sp', 'ty', 'dc', 'cl'):
                for j, (x, zz, R, w) in enumerate(H4):
                    if int(z[3]) == (j > 1): put(q, m, (np.array([w / 2 / W0, R / R0, R / R0]), np.array([x, R, zz]), 1 if x > 0 else -1))
            else: put(q, m)
        P = np.concatenate(P)
        blink.peek(P.reshape(-1, 3), np.arange(len(P) * 3).reshape(-1, 3), np.concatenate(C), f'{WORK}/out_{s.i}_{l}.jpg', vs, clear=np.concatenate(T), w=460 if l == 0 else 320)
    s.say('снимки', f'{WORK}/out_{s.i}_0.jpg')
