"""Фары и фонари под конкретный кузов: стекло повторяет поверхность машины, под ним корпус, светящиеся планки, кольца и линзы.
Форма огней задаётся один раз списком фигур и уходит и в сетку, и в game/lamps*.js, поэтому свет совпадает с деталью. Обычный Python, Blender не нужен.
Фигуры (x по модулю, y; метры, как в game/lamps.js): ['ot',x,y,r] круг, ['rt',x,y,r,w] кольцо, ['bt',x,y,hx,hy,скругл] прямоугольник, ['lt',x1,y1,x2,y2,w] отрезок, ['pt',w,x1,y1,x2,y2,…] ломаная.
Вторая буква: t габарит и стоп, s только стоп, r задний ход, a поворотник сзади, l ближний, d дневной, c поворотник спереди"""
import re
import numpy as np
from scipy import ndimage as nd
import cario
from cario import sub, tris


def sdf(q, x, y):
    k, *v = q
    if k[0] in 'or' and k[0] == 'o': return np.hypot(x - v[0], y - v[1]) - v[2]
    if k[0] == 'r': return np.abs(np.hypot(x - v[0], y - v[1]) - v[2]) - v[3]
    if k[0] == 'b':
        r = v[4] if len(v) > 4 else .006
        a, b = np.abs(x - v[0]) - v[2] + r, np.abs(y - v[1]) - v[3] + r
        return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r
    if k[0] == 'l': return seg(x, y, *v[:4]) - v[4]
    return np.min([seg(x, y, *v[i:i + 4]) for i in range(1, len(v) - 3, 2)], 0) - v[0]


def seg(x, y, a, b, c, d):
    ex, ey = c - a, d - b
    t = np.clip(((x - a) * ex + (y - b) * ey) / max(ex * ex + ey * ey, 1e-12), 0, 1)
    return np.hypot(x - a - ex * t, y - b - ey * t)


def poly(pts):
    """многоугольник (x по модулю, y): отрицательно внутри"""
    p = np.array(pts, 'f8')
    def f(x, y):
        d = np.full(np.shape(x), 9.); s = np.zeros(np.shape(x), bool)
        for (a, b), (c, e) in zip(p, np.roll(p, -1, 0)):
            d = np.minimum(d, seg(x, y, a, b, c, e))
            h = (b > y) != (e > y)
            s ^= h & (x < (c - a) * (y - b) / np.where(e == b, 1e-12, e - b) + a)
        return np.where(s, -d, d)
    return f


def shape(L, grow=0):
    """объединение фигур и многоугольников"""
    L = [L] if callable(L) else L
    return lambda x, y: np.min([(q(x, y) if callable(q) else sdf(q, x, y)) for q in L], 0) - grow


def cut(V, T, f, h, tol=.0004, n=7):
    """сетка (V плоские точки u v) дробится у края f=0 и режется по нему. h наименьший размер грани у края. Отдаёт точки, грани, рёбра края"""
    F = f(V)
    for _ in range(n):
        e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
        u, r = np.unique(e, axis=0, return_inverse=True); r = r.ravel()
        L = np.linalg.norm(V[u[:, 0], :2] - V[u[:, 1], :2], axis=1); d = np.minimum(np.abs(F[u[:, 0]]), np.abs(F[u[:, 1]]))
        b = (L > h) & (d < L * .75); i = np.nonzero(b)[0]; M = (V[u[i, 0]] + V[u[i, 1]]) / 2; fm = f(M); g = np.abs(fm - (F[u[i, 0]] + F[u[i, 1]]) / 2) > tol # прямой край дробить незачем
        b[i[~g]] = 0; M = M[g]
        if not b.any(): break
        m = np.where(b, len(V) + np.cumsum(b) - 1, -1)
        V = np.concatenate([V, M]); F = np.concatenate([F, fm[g]]); k = len(T); ab, bc, ca = m[r[:k]], m[r[k:2 * k]], m[r[2 * k:]]; o = []
        for (a, b1, c), p, q, s in zip(T, ab, bc, ca):
            w = (p >= 0) + (q >= 0) * 2 + (s >= 0) * 4
            if w == 0: o.append((a, b1, c)); continue
            if w == 7: o += [(a, p, s), (p, b1, q), (s, q, c), (p, q, s)]; continue
            if w in (1, 2, 4):
                if w == 2: a, b1, c, p = b1, c, a, q
                elif w == 4: a, b1, c, p = c, a, b1, s
                o += [(a, p, c), (p, b1, c)]; continue
            if w == 6: a, b1, c, p, q = b1, c, a, q, s
            elif w == 5: a, b1, c, p, q = c, a, b1, s, p
            o += [(p, b1, q), (a, p, q), (a, q, c)]
        T = np.array(o, 'i4')
    # срез по нулю
    ins = F < 0; c = ins[T].sum(1); keep = T[c == 3]; P = list(map(tuple, V)); cache = {}; o = [tuple(t) for t in keep]; E = []
    def x(i, j):
        k = (min(i, j), max(i, j))
        if k not in cache:
            a, b = k; ta, tb = F[a], F[b]; p, q = V[a], V[b]
            for _ in range(3): # точнее, чем по прямой: край у фигур ровный
                t = ta / (ta - tb) if ta != tb else .5; m = p + (q - p) * t; fm = f(m[None])[0]
                if (fm < 0) == (ta < 0): p, ta = m, fm
                else: q, tb = m, fm
                if abs(fm) < 2e-5: break
            cache[k] = len(P); P.append(tuple(m))
        return cache[k]
    for t in T[(c == 1) | (c == 2)]:
        t = list(t)
        if ins[t].sum() == 1:
            while not ins[t[0]]: t = t[1:] + t[:1]
            a, b = x(t[0], t[1]), x(t[0], t[2]); o.append((t[0], a, b)); E.append((a, b))
        else:
            while ins[t[0]]: t = t[1:] + t[:1]
            a, b = x(t[0], t[1]), x(t[0], t[2]); o += [(a, t[1], t[2]), (a, t[2], b)]; E.append((b, a))
    if not o: return np.zeros((0, V.shape[1])), np.zeros((0, 3), 'i4'), np.zeros((0, 2), 'i4')
    P = np.array(P); o = np.array(o, 'i4'); a = P[o]; ar = np.abs(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])) if 0 else np.abs((a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 1, 1] - a[:, 0, 1]) * (a[:, 2, 0] - a[:, 0, 0]))
    o = o[ar > 1e-10]; E = np.array(E, 'i4').reshape(-1, 2)
    u, r = np.unique(np.concatenate([o.ravel(), E.ravel()]), return_inverse=True); r = r.ravel()
    return P[u], r[:o.size].reshape(-1, 3), r[o.size:].reshape(-1, 2)


def grid(u0, u1, v0, v1, g):
    a, b = np.arange(u0, u1 + g, g), np.arange(v0, v1 + g, g); U, V = np.meshgrid(a, b); m = len(a); n = len(b)
    i = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)).ravel(); s = ((i // m + i % m) % 2).astype(bool)
    T = np.concatenate([np.stack([i, i + 1, i + m + 1], 1)[~s], np.stack([i, i + m + 1, i + m], 1)[~s], np.stack([i, i + 1, i + m], 1)[s], np.stack([i + 1, i + m + 1, i + m], 1)[s]])
    return np.stack([U.ravel(), V.ravel()], 1), T.astype('i4')


def _quick(f):
    """карту глубины cario считает с пониженным приоритетом, и при занятом компьютере она стоит минутами: зовём с обычным"""
    import subprocess
    def g(*a, **k):
        r = subprocess.run
        subprocess.run = lambda *x, **y: r(*x, **{e: v for e, v in y.items() if e != 'creationflags'})
        try: return f(*a, **k)
        finally: subprocess.run = r
    return g


cario.raster = _quick(cario.raster)
LAMPS = r'_(lens|lensr|lenso|brake|head|signal|texe)$'


class Lamp:
    """Одна лампа одной стороны машины. s: 1 левая по x>0, -1 правая; end: 1 перед, -1 корма; yaw: куда смотрим, градусы наружу; box: x0 x1 y0 y1 по модулю x, где искать стекло"""

    def __init__(o, P, s, end, box, yaw=35, on=None, see=LAMPS, d=.002, lod='L0', smooth=4, z=None, fill=.012, grow=0, mask=None, hide=None, area=None):
        o.P, o.s, o.end, o.lod, o.d, o.box = P, s, end, lod, d, box; a = np.radians(yaw)
        o.B = np.array([np.sin(a), 0, end * np.cos(a)]); o.U = np.array([np.cos(a), 0, -end * np.sin(a)]); z = z or (.6, 3)
        ks = [k for k in P if re.match(lod + r'_Z(?!k|y|in|st|sp|ty|dc|cl|f_|q|p_)', k) and not re.search(r'_(glass|texe)$', k) and not (hide and re.search(hide, k))]; R = {}
        for k in ks:
            q = P[k]; c = tris(q).mean(1); X = c[:, 0] * s; m = (X > box[0] - .15) & (X < box[1] + .15) & (c[:, 1] > box[2] - .15) & (c[:, 1] < box[3] + .15) & (c[:, 2] * end > z[0]) & (c[:, 2] * end < z[1])
            if m.any(): w = sub(q, m); V = o.fwd(w['P']); R[k] = dict(P=V.astype('f4'), I=w['I'] if s * end > 0 else w['I'][:, ::-1])
        C = np.array([[x, y, zz] for x in box[:2] for y in box[2:4] for zz in (z[0], z[1])]); A = np.concatenate([R[k]['P'] for k in R if re.search(LAMPS if see is None else see, k)]); X = A @ np.stack([o.U, [0, 1, 0], o.B]) ; A = A[(X[:, 0] > box[0] - .01) & (X[:, 0] < box[1] + .01) & (X[:, 1] > box[2] - .01) & (X[:, 1] < box[3] + .01)]
        o.u0, o.u1 = A[:, 0].min() - .03, A[:, 0].max() + .03; o.v0, o.v1 = box[2] - .03, box[3] + .03
        ks = list(R); D, N, _ = cario.raster(R, ks, x0=o.u0, x1=o.u1, y0=o.v0, y1=o.v1, d=d, near=-9); H, W = D.shape; o.D0, o.N0 = D, np.array(ks + [''])[N]
        vis = np.array([bool(re.search(see, k)) for k in ks] + [False])[N]; gu, gv = np.meshgrid(o.u0 + (np.arange(W) + .5) * d, o.v0 + (np.arange(H) + .5) * d); o.gu, o.gv = gu, gv
        x = gu * o.U[0] + np.where(D > -8, D, 0) * o.B[0]; m = vis & (x > box[0]) & (x < box[1]) & (gv > box[2]) & (gv < box[3])
        if mask is not None: m &= mask(x, gv) < 0
        if area is not None: m = (area(x, gv) < 0) & (D > -8) # край стекла задан точками, а не снят с машины
        r = int(fill / d) | 1; m = nd.binary_closing(np.pad(m, r), np.ones((r, r)))[r:-r, r:-r]; m = nd.binary_fill_holes(m); m = nd.binary_opening(m, np.ones((5, 5))); l, n = nd.label(m); o.area = 0
        if n: z_ = nd.sum(m, l, range(1, n + 1)); m = np.isin(l, [i + 1 for i in range(n) if z_[i] > .15 * z_.max()])
        on = on or see; kn = [k for k in ks if re.search(on, k)]; S = cario.raster({k: R[k] for k in kn}, kn, x0=o.u0, x1=o.u1, y0=o.v0, y1=o.v1, d=d, near=-9)[0]; g = m & (S > -8) & (S > np.where(vis, D, -9) - .02)
        i = nd.distance_transform_edt(~g, return_distances=False, return_indices=True); S = S[tuple(i)]; S = nd.median_filter(S, 7)
        for _ in range(3): S = np.where(g, S, nd.gaussian_filter(S, 6))
        o.S = nd.gaussian_filter(S, smooth); e = nd.distance_transform_edt(m) - nd.distance_transform_edt(~m); o.D = nd.gaussian_filter(e, 1.6) * d + grow; o.m = m; o.area = m.sum() * d * d
        gy, gx = np.gradient(nd.gaussian_filter(o.S, 7), d); o.Nn = np.stack([-gx, -gy, np.ones_like(gx)], -1); o.Nn /= np.linalg.norm(o.Nn, axis=-1, keepdims=True)

    def fwd(o, P): X = np.asarray(P, 'f8') * [o.s, 1, 1]; return np.stack([X @ o.U, X[:, 1], X @ o.B], 1)
    def back(o, Q): return (Q[:, :1] * o.U + Q[:, 1:2] * np.array([0, 1, 0]) + Q[:, 2:3] * o.B) * [o.s, 1, 1]
    def at(o, A, uv): return nd.map_coordinates(A, [(uv[:, 1] - o.v0) / o.d - .5, (uv[:, 0] - o.u0) / o.d - .5], order=1, mode='nearest')
    def xy(o, uv, deep=0): w = o.at(o.S, uv) - deep; return uv[:, 0] * o.U[0] + w * o.B[0], uv[:, 1]

    def pos(o, uv, deep):
        n = np.stack([o.at(o.Nn[..., i], uv) for i in range(3)], 1); n /= np.linalg.norm(n, axis=1, keepdims=True); w = o.at(o.S, uv)
        return np.stack([uv[:, 0], uv[:, 1], w - deep], 1), n # вглубь по взгляду, а не по нормали: иначе планка уезжает от своей фигуры

    def sheet(o, f=None, edge=0., g=.024, h=.005, tol=.0008, deep=0):
        """f(x, y) фигура, edge сколько отступить от края стекла"""
        def F(uv):
            v = edge - o.at(o.D, uv)
            if f is not None: x, y = o.xy(uv, deep); v = np.maximum(v, f(x, y))
            return v
        G = grid(o.u0, o.u1, o.v0, o.v1, g); return cut(*G, F, h, tol)

    def add(o, mat, Q, n, T, col=None, ao=.9, z=''):
        V = o.back(Q); M = o.back(n); T = np.asarray(T); T = T if o.s * o.end > 0 else T[:, ::-1]; k = f'{o.lod}_Z{z}_{mat}'; m = len(V)
        if not m or not len(T): return 0
        q = dict(P=V.astype('f4'), N=(M / np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9)).astype('f4'), I=T.astype('i4'), ao=np.broadcast_to(np.asarray(ao, 'f4'), m).copy())
        if re.search(r'_(trim|gloss|chrome|accent|metal)$', k): q['col'] = np.tile(np.array(col if col is not None else dict(chrome=(.62, .62, .63), metal=(.42, .43, .45)).get(mat, (.02, .02, .022)), 'f4'), (m, 1))
        t = o.P.get(k)
        if t is not None:
            for e in {*t, *q} - {'P', 'N', 'I'}:
                for c, r in ((t, q), (q, t)):
                    if e not in c: c[e] = np.full((len(c['P']),) + r[e].shape[1:], {'ao': .9, 'col': .02}.get(e, 0), 'f4')
            q = cario.join(t, q)
        o.P[k] = q; return len(T)

    def top(o, mat, S, deep, **k): uv, T, E = S; Q, n = o.pos(uv, deep); return o.add(mat, Q, n, T, **k)

    def wall(o, mat, S, a, b, inward=1, **k):
        """стенка по краю фигуры от глубины a до b. inward 1: смотрит внутрь (стенка корпуса), -1 наружу (бок планки)"""
        uv, T, E = S
        if not len(E): return 0
        i, r = np.unique(E, return_inverse=True); r = r.reshape(-1, 2); m = len(i); A, n = o.pos(uv[i], a); B, _ = o.pos(uv[i], b); t = np.zeros((m, 2)); d = uv[E[:, 1]] - uv[E[:, 0]]
        for j in (0, 1): np.add.at(t, r[:, j], d)
        w = np.stack([t[:, 1], -t[:, 0], 0 * t[:, 0]], 1); w /= np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-9); w = w * -inward
        F = np.concatenate([np.stack([r[:, 0], r[:, 0] + m, r[:, 1] + m], 1), np.stack([r[:, 0], r[:, 1] + m, r[:, 1]], 1)])
        if inward < 0: F = F[:, ::-1]
        ao = k.pop('ao', (.9, .5)); return o.add(mat, np.concatenate([A, B]), np.concatenate([w, w]), F, ao=np.repeat(ao, m), **k)

    def clear(o, deep=.07, out=.006, mats=r'_(lens|lensr|lenso|brake|head|signal|texe|tex|chrome|gloss|trim|metal|carbon|accent|mirror)$', grow=.001, keep=None):
        """убрать всё старое под стеклом"""
        n = 0
        for k in [k for k in o.P if re.match(o.lod + r'_Z(?!k|in|st|sp|ty|dc|cl|m_|n_)', k) and re.search(mats, k)]:
            q = o.P[k]; c = tris(q).mean(1); Q = o.fwd(c); i = (Q[:, 0] > o.u0) & (Q[:, 0] < o.u1) & (Q[:, 1] > o.v0) & (Q[:, 1] < o.v1) & (c[:, 0] * o.s > 0) & (c[:, 2] * o.end > .6)
            w = o.at(o.S, Q[:, :2]); m = i & (o.at(o.D, Q[:, :2]) > -grow) & (Q[:, 2] > w - deep) & (Q[:, 2] < w + out)
            if keep is not None: m &= ~keep(np.abs(c[:, 0]), c[:, 1], c[:, 2], k)
            if m.any(): n += int(m.sum()); r = sub(q, ~m); (o.P.pop(k) if r is None else o.P.__setitem__(k, r))
        return n

    def punch(o, mats=r'_(paint1|paint2|gloss|trim|carbon|chrome|inner)$', edge=.0, deep=.05, parts=None, out=.03):
        """вырезать в кузове проём ровно по краю стекла"""
        n = 0
        for k in [k for k in o.P if re.match(o.lod + r'_Z(?!k|in|st|sp|ty|dc|cl|m_|n_|w)', k) and re.search(mats, k)]:
            q = o.P[k]; Q = o.fwd(q['P']); t = Q[q['I']]; c = t.mean(1); d = o.at(o.D, Q[:, :2])[q['I']].max(1); L = np.ptp(t[..., :2], 1).max(1); w = o.at(o.S, c[:, :2])
            m = (o.s * q['P'][q['I']].mean(1)[:, 0] > 0) & (q['P'][q['I']].mean(1)[:, 2] * o.end > .6) & (t[..., 0].max(1) > o.u0) & (t[..., 0].min(1) < o.u1) & (t[..., 1].max(1) > o.v0) & (t[..., 1].min(1) < o.v1) & (d > -L) & (c[:, 2] > w - deep) & (c[:, 2] < w + out)
            if not m.any(): continue
            a = sub(q, m); r = sub(q, ~m); A = [o.fwd(a['P']), a['N'], a['ao'][:, None]] + ([a['col']] if 'col' in a else []) + ([a['uv']] if 'uv' in a else [])
            V, T, _ = cut(np.concatenate(A, 1).astype('f8'), a['I'], lambda v: o.at(o.D, v[:, :2]) - edge, .003, tol=.0008); n += 1
            b = dict(P=o.back(V[:, :3]).astype('f4'), N=(V[:, 3:6] / np.maximum(np.linalg.norm(V[:, 3:6], axis=1, keepdims=True), 1e-9)).astype('f4'), ao=V[:, 6].astype('f4'), I=T.astype('i4')); j = 7
            if 'col' in a: b['col'] = V[:, j:j + 3].astype('f4'); j += 3
            if 'uv' in a: b['uv'] = V[:, j:j + 2].astype('f4')
            o.P[k] = cario.join(r, b) if len(T) else r
            if o.P[k] is None: del o.P[k]
        return n

    # готовые узлы
    def body(o, deep=.035, col=(.03, .004, .005), wall=None, glass='lensr', parts=(), edge=.0008, floor='gloss', g=.025):
        """стекло, стенки и дно. parts: [(фигуры, материал стекла)] другие цвета стекла"""
        S = o.sheet(edge=edge, g=g); n = o.wall(floor, S, .0005, deep, 1, col=wall or col) + o.top(floor, S, deep, col=col, ao=.75)
        F = [shape(p) for p, _ in parts]
        for f, (_, m) in zip(F, parts): n += o.top(m, o.sheet(f, edge, g), 0, ao=1)
        n += o.top(glass, o.sheet((lambda x, y: -np.min([f(x, y) for f in F], 0)) if F else None, edge, g), 0, ao=1); return n

    def bar(o, L, deep, floor, mat='brake', edge=.003, grow=.0012, side=None, h=.0045, g=.024, col=None, bev=.0015, **k):
        """светящаяся планка по фигурам: лицо на глубине deep, бока до дна floor"""
        S = o.sheet(shape(L, grow), edge, g, h, deep=deep); return o.top(mat, S, deep, col=col, ao=1, **k) + o.wall(side or mat, S, deep, floor, -1, col=col, ao=(1, .6), **k)


def disc(o, mat, c, r, n=24, dome=0., rings=1, col=None, ao=1., z='', tilt=0.):
    """круг или купол линзы лицом по ходу машины: c = (x по модулю, y, z)"""
    a = np.arange(n) / n * 2 * np.pi; V = [(0, 0, dome)]; N = [(0, 0, 1.)]; T = []; R = dome and (r * r + dome * dome) / 2 / dome
    for i in range(1, rings + 1):
        t = r * i / rings; h = (np.sqrt(max(R * R - t * t, 0)) - R + dome) if dome else 0.; nr = t / R if dome else 0.
        V += [(t * np.cos(b), t * np.sin(b), h) for b in a]; N += [(nr * np.cos(b), nr * np.sin(b), np.sqrt(max(1 - nr * nr, 0))) for b in a]; p = 1 + (i - 1) * n
        for j in range(n):
            k = (j + 1) % n
            if i == 1: T.append((0, 1 + j, 1 + k))
            else: T += [(p - n + j, p + j, p + k), (p - n + j, p + k, p - n + k)]
    return raw(o, mat, V, N, T, c, col, ao, z)


def lathe(o, mat, c, prof, n=24, col=None, ao=1., z='', flip=0):
    """тело вращения вокруг оси по ходу машины: prof [(радиус, вперёд)] от внутреннего края к наружному, лицом вперёд"""
    a = np.arange(n) / n * 2 * np.pi; V, N, T = [], [], []
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        l = np.hypot(r1 - r0, z1 - z0) or 1; nr, nz = -(z1 - z0) / l, (r1 - r0) / l; b = len(V)
        for r, h in ((r0, z0), (r1, z1)): V += [(r * np.cos(t), r * np.sin(t), h) for t in a]; N += [(nr * np.cos(t), nr * np.sin(t), nz) for t in a]
        for j in range(n): k = (j + 1) % n; T += [(b + j, b + n + j, b + n + k), (b + j, b + n + k, b + k)]
    return raw(o, mat, V, N, T, c, col, ao, z)


def raw(o, mat, V, N, T, c, col, ao, z):
    """грани в осях (x по модулю, y, вперёд по лицу) вокруг точки c"""
    V = np.array(V, 'f8'); N = np.array(N, 'f8'); T = np.array(T, 'i4'); W = np.stack([V[:, 0] + c[0], V[:, 1] + c[1], V[:, 2] * o.end + c[2]], 1) * [o.s, 1, 1]; M = N * [o.s, 1, o.end]
    return o.add(mat, o.fwd(W), o.fwd(M), T if 1 else T, col, ao, z)


def lens(o, x, y, r, deep, floor=.05, bez='chrome', col=None, mat='head', n=28, dome=.35, tube=1, z=None):
    """линза проектора: купол, блестящее кольцо, труба до дна. Глубина от стекла"""
    uv = near(o, x, y); zz = z if z is not None else o.back(o.pos(uv, deep)[0])[0, 2]; c = (x, y, zz); m = disc(o, mat, c, r, n, r * dome, 3)
    m += lathe(o, bez, c, [(r * .97, .000), (r * 1.06, .006), (r * 1.20, .004), (r * 1.24, -.006)], n, col=col); b = floor - deep
    if tube: m += lathe(o, 'gloss', c, [(r * 1.24, -.006), (r * 1.26, -b)][::1], n, col=(.03, .03, .033), ao=.7)
    return m


def near(o, x, y):
    """место на развёртке для точки (x по модулю, y)"""
    u = np.array([[x / max(o.U[0], .1), y]])
    for _ in range(12): X, _y = o.xy(u); u[0, 0] += (x - X[0]) / max(o.U[0], .2) * .8
    return u
