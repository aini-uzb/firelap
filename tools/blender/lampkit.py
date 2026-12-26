"""Конструктор ламп: стекло, корпус со стенками, световоды, линзы, чаши отражателей строятся по поверхности самой машины, одинаково для вида вблизи (L0), соперника (L1) и дали (L2).
Место на лампе задаётся двумя числами: |x| и y в метрах (как в game/lamps*.js); глубина d в метрах внутрь от стекла. Как пользоваться: lamp4.py"""
import inspect, os, re, struct, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import numpy as np, cv2, cario
from scipy.spatial import Delaunay
from cario import sub, tris, mid, area, pieces
exec(inspect.getsource(cario.raster).replace('0x4000', '0'), cario.__dict__) # короткая работа с обычным приоритетом, иначе ждёт минутами, когда компьютер занят
HERE = os.path.dirname(os.path.abspath(__file__)); BASE = f'{HERE}/out/base4'
COL = dict(gloss=(.02, .02, .022), chrome=(.6, .6, .62), trim=(.02, .02, .022), metal=(.3, .3, .32), accent=(.04, .03, .03)); SC = 2000 # точек на метр при работе с очертаниями
def rr(x0, x1, y0, y1, r=.01, n=6): # прямоугольник со скруглением
    return round_([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], r, n)
def round_(P, r, n=6):
    """скругляет углы ломаной замкнутой линии; r одно число или по числу на угол"""
    P = np.array(P, 'f8'); m = len(P); r = [r] * m if np.isscalar(r) else r; o = []
    for i in range(m):
        a, b, c = P[i - 1], P[i], P[(i + 1) % m]; u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); u /= lu; v /= lv; th = np.arccos(np.clip(u @ v, -1, 1))
        if r[i] <= 0 or th > 3.1: o.append(b); continue
        t = min(r[i] / np.tan(th / 2), .49 * lu, .49 * lv); p, q = b + u * t, b + v * t
        for s in np.linspace(0, 1, n): o.append((1 - s) ** 2 * p + 2 * s * (1 - s) * b + s * s * q)
    return np.array(o)
def circ(x, y, r, n=48, a0=0, a1=2 * np.pi, ry=None):
    t = np.linspace(a0, a1, n, endpoint=abs(a1 - a0) < 6.28); return np.stack([x + r * np.cos(t), y + (ry or r) * np.sin(t)], 1)
def resample(P, step, closed=True):
    P = np.array(P, 'f8'); Q = np.concatenate([P, P[:1]]) if closed else P; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; n = max(3 if closed else 1, int(np.ceil(l[-1] / step))); t = np.linspace(0, l[-1], n + 1)[:n if closed else n + 1]
    return np.stack([np.interp(t, l, Q[:, 0]), np.interp(t, l, Q[:, 1])], 1)
def ccw(P): P = np.array(P, 'f8'); return P if ((P[:, 0] - np.roll(P[:, 0], 1)) * (P[:, 1] + np.roll(P[:, 1], 1))).sum() < 0 else P[::-1]
def inset(P, d, smooth=0):
    """те же очертания, отступившие внутрь на d метров (d меньше нуля: наружу)"""
    P = np.array(P, 'f8'); o = P.min(0) - .06; sz = np.ceil((P.max(0) - P.min(0) + .12) * SC).astype(int); m = np.zeros((sz[1], sz[0]), 'u1'); cv2.fillPoly(m, [np.round((P - o) * SC * 16).astype('i4')], 1, shift=4)
    D = cv2.distanceTransform(m, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - m, cv2.DIST_L2, 5); D = cv2.GaussianBlur(D, (0, 0), 1.5 + smooth * SC); k = (D > d * SC).astype('u1'); c = max(cv2.findContours(k, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0].astype('f8')
    for _ in range(3): c = (np.roll(c, 1, 0) + 2 * c + np.roll(c, -1, 0)) / 4
    return resample(c / SC + o, .0025)
def inside(P, X):
    P = np.array(P); x, y = X[:, 0], X[:, 1]; c = np.zeros(len(X), bool); j = len(P) - 1
    for i in range(len(P)):
        a = (P[i, 1] > y) != (P[j, 1] > y); w = np.where(a, (P[j, 0] - P[i, 0]) * (y - P[i, 1]) / np.where(P[j, 1] == P[i, 1], 1, P[j, 1] - P[i, 1]) + P[i, 0], 0); c ^= a & (x < w); j = i
    return c
class Surf:
    """гладкая поверхность z(|x|, y), подогнанная под то, что уже есть на машине"""
    def __init__(s, b, keys, box, deg=3, rear=1, even=0, tol=.008, poly=None, l='L0'):
        d = .003; x0, x1, y0, y1 = box; ks = [k for k in b.P if re.fullmatch(f'{l}_Z{keys}', k)]; assert ks, keys; D = cario.raster(b.P, ks, ax=(0, 1, 2), sg=-1 if rear else 1, x0=x0, x1=x1, y0=y0, y1=y1, d=d, near=-99)[0]; i, j = np.nonzero(D > -5); X = np.stack([x0 + (j + .5) * d, y0 + (i + .5) * d], 1); z = D[i, j] * (-1 if rear else 1)
        if poly is not None: m = inside(poly, X); X, z = X[m], z[m]
        s.o = X.mean(0) * [0 if even else 1, 1]; s.s = np.abs(X - s.o).max(0); s.E = [(a, c) for a in range(deg + 1) for c in range(deg + 1 - a) if not (even and a % 2)]; s.lo, s.hi = X.min(0), X.max(0); s.rear = rear; m = np.ones(len(X), bool)
        for _ in range(6):
            s.k = np.linalg.lstsq(s.A(X[m]), z[m], rcond=None)[0]; e = z - s.A(X) @ s.k; g = np.abs(e) < max(tol, 2 * np.median(np.abs(e)));
            if (g == m).all(): break
            m = g
        s.err = float(np.abs(e[m]).mean()); s.n = int(m.sum())
    def A(s, X): u = (np.stack([np.abs(X[:, 0]), X[:, 1]], 1) - s.o) / s.s; return np.stack([u[:, 0] ** a * u[:, 1] ** c for a, c in s.E], 1)
    def __call__(s, X): X = np.asarray(X, 'f8').reshape(-1, 2); return s.A(np.clip(np.stack([np.abs(X[:, 0]), X[:, 1]], 1), s.lo, s.hi)) @ s.k
class Flat:
    def __init__(s, z, sx=0, sy=0, at=(0, 0), rear=0): s.z, s.sx, s.sy, s.at, s.rear = z, sx, sy, at, rear
    def __call__(s, X): X = np.asarray(X, 'f8').reshape(-1, 2); return s.z + (np.abs(X[:, 0]) - s.at[0]) * s.sx + (X[:, 1] - s.at[1]) * s.sy
class Build:
    def __init__(s, i, src=None):
        s.i = i; s.P, s.info, s.im = cario.load(src or f'{BASE}/{i}.glb'); s.log = []; s.pan = ''; s.rear = 0; s.lods = (0, 1, 2); s.mir = 1; s.sk = {}; s.R, s.F, s.opt = [], [], {}; s.n0 = s.count()
    def count(s): return [sum(len(q['I']) for k, q in s.P.items() if k[1] == str(l) and '_Zk' not in k) for l in (0, 1, 2)]
    def center(s, a, k=0):
        """кузов стоит в модели чуть боком: сдвиг a и поворот k (метр на метр), колёса и обвес на месте"""
        for q in [q for n, q in s.P.items() if not re.match(r'L\d_Z(sp|ty|dc|cl)\d?_|L\d_Zk', n)]: p = q['P'].copy(); p[:, 0] -= a + k * p[:, 2]; q['P'] = p
        s.log.append(f'кузов поставлен ровно: сдвиг {a * 1000:.1f} мм, поворот {k * 57.3:.2f}°')
    # ---- убрать старое
    def rm(s, m, box, by='mid', to=None, col=None, pan=None, lods=(0, 1, 2), rgb=None, tol=.06, n=None, side=0, near=None):
        """грани материала m (выражение: 'brake|lensr', с панелью 'u_brake') внутри рамки: |x| от до, y от до, z от до. by piece: кусок целиком внутри рамки; to: не убрать, а перевести в другой вид"""
        c = 0; b = box
        for k in [k for k in s.P if '_Zk' not in k and int(k[1]) in lods]:
            g = re.fullmatch(r'L\d_Z([a-z]*\d?)_(\w+)', k)
            if not g or not re.fullmatch(m if '_' in m else f'[a-z]?_(?:{m})', g[1] + '_' + g[2]) or g[1] in ('y',) and 'y' not in m: continue
            q = s.P[k]; t = tris(q)
            def box_(p): return (np.abs(p[..., 0]) >= b[0]) & (np.abs(p[..., 0]) <= b[1]) & (p[..., 1] >= b[2]) & (p[..., 1] <= b[3]) & (p[..., 2] >= b[4]) & (p[..., 2] <= b[5])
            if by == 'mid': on = box_(t.mean(1))
            elif by == 'all': on = box_(t).all(1)
            else: pc = pieces(q); bad = np.bincount(pc, ~box_(t).all(1)) > 0; on = ~bad[pc]; on &= True if n is None else (np.bincount(pc)[pc] >= n[0]) & (np.bincount(pc)[pc] <= n[1])
            if side: on &= t.mean(1)[:, 0] * side > 0
            if rgb is not None and 'col' in q: on &= np.abs(q['col'][q['I']].mean(1) - np.array(rgb)).max(1) < tol
            elif rgb is not None: on &= False
            if near is not None: on &= near(t.mean(1))
            if on.any(): c += cario.move(s.P, k, on, f'{k[:4]}{g[1] if pan is None else pan}_{to}' if to else None, col)
        s.log.append(f'{m}{"→" + to if to else " убрано"} {c}'); return c
    # ---- добавить
    def put(s, l, mat, V, N, T, col=None, ao=.95, pan=None):
        V, N, T = np.asarray(V, 'f8'), np.asarray(N, 'f8'), np.asarray(T, 'i4')
        if not len(T): return
        N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); f = V[T]; g = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); fl = (g * N[T].mean(1)).sum(1) < 0; T = np.where(fl[:, None], T[:, ::-1], T); T = T[np.linalg.norm(g, axis=1) > 1e-10]
        if s.mir: m = np.array([-1, 1, 1]); n = len(V); V, N, T = np.concatenate([V, V * m]), np.concatenate([N, N * m]), np.concatenate([T, T[:, ::-1] + n])
        n = len(V); q = dict(P=V.astype('f4'), N=N.astype('f4'), I=T.astype('i4'), ao=(np.full(n, ao) if np.isscalar(ao) else np.concatenate([ao, ao]) if s.mir else ao).astype('f4')); c = col if col is not None else COL.get(mat)
        if mat in COL: q['col'] = np.tile(np.array(c, 'f4'), (n, 1))
        k = f'L{l}_Z{s.pan if pan is None else pan}_{mat}'; t = s.P.get(k)
        if t is not None:
            for e in {*t, *q} - {'P', 'N', 'I'}:
                for a, o in ((t, q), (q, t)):
                    if e not in a: a[e] = np.full((len(a['P']),) + o[e].shape[1:], {'ao': .9, 'col': .02}.get(e, 0), 'f4')
            q = {**{e: np.concatenate([t[e], q[e]]) for e in t if e != 'I'}, 'I': np.concatenate([t['I'], q['I'] + len(t['P'])]).astype('i4')}
        s.P[k] = q
    def frame(s, X, zf, d):
        """точки поверхности на глубине d (число или функция от X) и нормаль наружу"""
        w = 1. if s.rear else -1.; D = d if callable(d) else (lambda Y: np.full(len(Y), d)); z = lambda Y: zf(Y) + w * D(Y); e = 1e-4; ex, ey = np.array([e, 0]), np.array([0, e]); X = np.asarray(X, 'f8').reshape(-1, 2); a = z(X)
        gx = (z(X + ex) - z(X - ex)) / (2 * e); gy = (z(X + ey) - z(X - ey)) / (2 * e); N = np.stack([gx, gy, -np.ones(len(X))], 1) * w; N /= np.linalg.norm(N, axis=1, keepdims=True); return np.stack([X[:, 0], X[:, 1], a], 1), N
    def shift(s, l, X, zf):
        """у дальних видов кузов грубее: на сколько лампу надо выдвинуть, чтобы она не утонула в нём"""
        if l == 0: return 0.
        k = (l, s.rear); d = .005
        if k not in s.sk:
            ks = [q for q in s.P if re.match(f'L{l}_Z([a-z]?)_', q) and not re.search('_Z[yf]_|_(lens|lensr|lenso|brake|head|glass|signal)$', q)]; D = cario.raster(s.P, ks, ax=(0, 1, 2), sg=-1 if s.rear else 1, x0=0, x1=1.2, y0=0, y1=1.4, d=d, near=-99)[0]; s.sk[k] = cv2.dilate(np.where(D > -5, D, -9).astype('f4'), np.ones((3, 3), 'u1'))
        D = s.sk[k]; X = np.asarray(X); i = np.clip((X[:, 1] / d).astype(int), 0, D.shape[0] - 1); j = np.clip((np.abs(X[:, 0]) / d).astype(int), 0, D.shape[1] - 1); w = -1. if s.rear else 1.; g = D[i, j] - w * zf(X) + .003; return (np.where(g > .06, 0, np.clip(g, 0, .03)) if l == 1 else np.where(g > .09, 0, np.clip(g, 0, .06))) if len(g) else 0.
    def lift(s, l, V, zf):
        """выдвигает точки V вместе с лампой, одинаково для стекла и всего, что под ним"""
        if l: e = s.shift(l, V[:, :2], zf); V = V.copy(); V[:, 2] += (-1. if s.rear else 1.) * e
        return V
    # ---- рисунок огня: копится и пишется в game/lamps4.js
    def light(s, k, *v): (s.F if k[1:] in ('l', 'd', 'c') else s.R).append([k, *(round(float(x), 4) for x in v)])
    def trace(s, k, path, w, closed=1, eps=.0016):
        P = np.array(path, 'f8'); q = cv2.approxPolyDP((P * 1e4).astype('f4')[:, None], eps * 1e4, bool(closed))[:, 0] / 1e4; q = np.concatenate([q, q[:1]]) if closed else q; s.light(k, w, *q.ravel()); return len(q) - 1
    def lod(s, lods): return [l for l in (s.lods if lods is None else lods) if l in s.lods]
    def sheet(s, mat, poly, zf, d=0., step=.012, col=None, lods=None, sx=1., sy=1., hole=(), ao=.95, far=.003, pan=None, flip=0):
        """лист по поверхности, обрезанный по очертанию poly; hole вырезы; sx sy во сколько раз реже точки вдоль осей"""
        for l in s.lod(lods):
            h = step * (1, 2.2, 5)[l]; S = np.array([sx, sy]); h = min(h, np.linalg.norm(np.diff(np.array(poly) / S, axis=0), axis=1).sum() / 12); B = [resample(ccw(poly) / S, h)] + [resample(ccw(q) / S, h) for q in hole]; lo, hi = B[0].min(0), B[0].max(0); g = np.stack(np.meshgrid(np.arange(lo[0] + h / 2, hi[0], h), np.arange(lo[1] + h / 2, hi[1], h * .87)), -1); g[1::2, :, 0] += h / 2; g = g.reshape(-1, 2)
            on = inside(B[0], g)
            for q in B[1:]: on &= ~inside(q, g)
            g = g[on]; E = np.concatenate(B)
            if len(g): g = g[(np.linalg.norm(g[:, None] - E[None], axis=2).min(1) > .55 * h)]
            X = np.concatenate([E, g]); T = Delaunay(X).simplices; c = X[T].mean(1); ok = inside(B[0], c)
            for q in B[1:]: ok &= ~inside(q, c)
            V, N = s.frame(X * S, zf, (d if l < 2 or callable(d) else min(d, 0) - far)); s.put(l, mat, s.lift(l, V, zf), -N if flip else N, T[ok], col, ao, pan)
    def wall(s, mat, poly, zf, d0, d1, col=None, lods=(0, 1), step=.008, out=0, closed=1, ao=.7, pan=None):
        """стенка вдоль очертания от глубины d0 до d1; лицом внутрь (out=1 наружу)"""
        for l in s.lod(lods):
            P = ccw(poly) if closed else np.array(poly, 'f8'); P = resample(P, step * (1, 2.2, 5)[l], closed); n = len(P); t = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0); m = np.stack([-t[:, 1], t[:, 0]], 1); m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9); m = -m if out else m
            a, b = s.frame(P, zf, d0)[0], s.frame(P, zf, d1)[0]; N = np.concatenate([m, np.zeros((n, 1))], 1); i = np.arange(n if closed else n - 1); j = (i + 1) % n; s.put(l, mat, s.lift(l, np.concatenate([a, b]), zf), np.concatenate([N, N]), np.concatenate([np.stack([i, j, j + n], 1), np.stack([i, j + n, i + n], 1)]), col, ao, pan)
    def tube(s, mat, path, zf, d=0., r=.004, h=None, closed=0, n=5, step=.008, col=None, lods=None, flat=0, ao=.95, pan=None):
        """световод: полукруглая жилка (flat=1 плоская полоса с ребром) вдоль пути, r полуширина, h высота над глубиной d"""
        h = r if h is None else h; lods = lods or ((0, 1, 2) if mat in ('head', 'brake') else (0, 1))
        for l in s.lod(lods):
            P = resample(path, step * (1, 2.2, 5)[l], closed); m = len(P); C, N = s.frame(P, zf, d); t = np.roll(C, -1, 0) - np.roll(C, 1, 0) if closed else np.gradient(C, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); b = np.cross(t, N); b /= np.linalg.norm(b, axis=1, keepdims=True); k = n if l == 0 else 3
            if l == 2: pr = [(-r, h, 0, 1), (r, h, 0, 1)]; seg = [(0, 1)]
            elif flat: pr = [(-r, 0, -1, .1), (-r, h, -1, .1), (-r, h, 0, 1), (r, h, 0, 1), (r, h, 1, .1), (r, 0, 1, .1)]; seg = [(0, 1), (2, 3), (4, 5)]
            else: a = np.linspace(0, np.pi, k + 1); pr = [(-r * np.cos(q), h * np.sin(q), -np.cos(q), np.sin(q) + 1e-3) for q in a]; seg = [(q, q + 1) for q in range(k)]
            V = np.concatenate([C + b * u + N * v for u, v, _, _ in pr]); M = np.concatenate([b * u + N * v for _, _, u, v in pr]); i = np.arange(m if closed else m - 1); j = (i + 1) % m; T = [np.stack([i + p * m, j + p * m, j + q * m], 1) for p, q in seg] + [np.stack([i + p * m, j + q * m, i + q * m], 1) for p, q in seg]; s.put(l, mat, s.lift(l, V, zf), M, np.concatenate(T), col, ao, pan)
    def bowl(s, mat, x, y, rs, ds, zf, col=None, n=40, lods=(0, 1), ry=None, sq=None, flut=0, ao=.9, pan=None, a=(0, 2 * np.pi), z=None):
        """тело вращения вокруг (x, y): радиусы rs и глубины ds от стекла (чаша, кольцо, линза). z: глубина считается от одной точки z(x,y), а не вслед за наклоном стекла. flut: рёбра чаши"""
        for l in s.lod(lods):
            k = max(10, int(n / (1, 2, 3.4)[l])); full = abs(a[1] - a[0]) > 6.28; t = np.linspace(a[0], a[1], k, endpoint=not full); R = np.array(rs, 'f8'); D = np.array(ds, 'f8'); m = len(R); w = 1. if s.rear else -1.; e = (ry or 1)
            if l and m > 6: q = np.unique(np.linspace(0, m - 1, 4 if l == 1 else 3).astype(int)); R, D = R[q], D[q]; m = len(R)
            c, sn = np.cos(t), np.sin(t); f = (1 + (flut * np.cos(t * k / 2) if flut and l == 0 else 0)); X = np.stack([np.stack([x + r * f * c, y + r * f * sn * e], 1) for r in R]); zc = zf([[x, y]])[0] if z is None else z; Z = np.stack([(zf(X[q]) if z is None and z is not False else zc) * 0 + (zf(X[q]) if z is None else zc) + w * D[q] for q in range(m)]); V = np.concatenate([X, Z[..., None]], -1)
            du = np.gradient(V, axis=0) if m > 1 else V; dv = (np.roll(V, -1, 1) - np.roll(V, 1, 1)) if full else np.gradient(V, axis=1); dv[0 if R[0] < 1e-6 else slice(0, 0)] = 0; N = np.cross(du, dv); N = N * np.sign((N * np.array([0, 0, -w])).sum(-1, keepdims=True) + 1e-12)
            if R[-1] < 1e-6: N[-1] = [0, 0, -w]
            if R[0] < 1e-6: N[0] = [0, 0, -w]
            i, j = np.meshgrid(np.arange(m - 1), np.arange(k if full else k - 1), indexing='ij'); i, j = i.ravel(), j.ravel(); j2 = (j + 1) % k; g = lambda p, q: p * k + q; s.put(l, mat, V.reshape(-1, 3) + (np.array([0, 0, -w]) * float(np.percentile(s.shift(l, V.reshape(-1, 3)[:, :2], (lambda Y: np.full(len(Y), z)) if z is not None else zf), 50 if l == 1 else 92)) if l else 0), N.reshape(-1, 3), np.concatenate([np.stack([g(i, j), g(i, j2), g(i + 1, j2)], 1), np.stack([g(i, j), g(i + 1, j2), g(i + 1, j)], 1)]), col, ao, pan)
    def ball(s, mat, x, y, r, zf, d, h, n=36, m=6, col=None, lods=(0, 1, 2), ry=None, z=None, pan=None): # линза: выпуклая шапка радиуса r, край на глубине d, вершина на h ближе к нам
        t = np.linspace(0, 1, m + 1); s.bowl(mat, x, y, r * np.sin(t[::-1] * np.pi / 2), d - h * np.cos(t[::-1] * np.pi / 2), zf, col, n, lods, ry, z=z, pan=pan)
    def clear(s, x, y, r, z0, z1, mats='(head|lens|lensr|chrome|gloss|trim|metal|accent|carbon|tex|inner|gap|signal|mirror)', ry=None, **k): # убрать всё, кроме краски, внутри трубы радиуса r
        return s.rm(f'[a-z]?_{mats}', (0, 2, 0, 2, z0, z1), near=lambda c: (np.abs(c[:, 0]) - x) ** 2 + ((c[:, 1] - y) / ((ry or r) / r)) ** 2 < r * r, **k)
    def eye(s, x, y, R, z, ring=0, w=.004, ball=0, depth=.045, bowl='chrome', col=None, glass=1, fire='l', low=1., bulge=.35, flut=0, rim=0, z2=None, rd=.002, dome=.008, glow=.22):
        """круглая фара целиком: колпак, ободок света ring, чаша отражателя и линза ball. x y центр, R радиус колпака, z передняя кромка"""
        s.rear = 0; zf = z if callable(z) else Flat(z); C = col or ((.62, .62, .64) if bowl == 'chrome' else (.016, .016, .018)); q = max(ball, R * .16)
        if rim: s.bowl('gloss', x, y, [R + rim, R + rim, R + rim * .3, R], [.02, -.004, -.006, .002], zf, (.014, .014, .016), n=48, lods=(0, 1))
        if bowl: t = np.linspace(0, 1, 7); s.bowl(bowl, x, y, R * .985 + (q * 1.08 - R * .985) * t, .004 + depth * (1 - (1 - t) ** 2), zf, C, n=44, flut=flut, lods=(0, 1))
        if ring: s.tube('head', circ(x, y, ring, 56), zf, rd, w, w, closed=1, n=4, lods=(0, 1)); s.light('rd', x, y, ring, w * .95)
        if ball: s.bowl('gloss', x, y, [ball * 1.12, ball * 1.12, ball], [depth + .004, depth - .008, depth - .004], zf, (.012, .012, .013), lods=(0,)); s.ball('head', x, y, ball, zf, depth, ball * bulge, lods=(0, 1))
        if bowl == 'head': s.light('od', x, y, R * .9, glow)
        if ball and fire: s.light('o' + fire, x, y, ball * .97, low)
        if glass: s.ball('lens', x, y, R * .99, zf, .001, dome, n=44, m=4, lods=(0, 1))
        if 2 in s.lods: s.sheet('head', circ(x, y, R, 14), zf, 0, lods=(2,), step=.02)
    def outline(s, keys, box, l='L0', rear=None, grow=0, close=.006, eps=.0012):
        """очертание того, что нарисовано деталями keys (вид прямо сзади или спереди)"""
        d = .0015; x0, x1, y0, y1 = box; rear = s.rear if rear is None else rear; ks = [k for k in s.P if re.fullmatch(f'{l}_Z{keys}', k)]; D = cario.raster(s.P, ks, ax=(0, 1, 2), sg=-1 if rear else 1, x0=x0, x1=x1, y0=y0, y1=y1, d=d, near=-99)[0]; m = (D > -5).astype('u1'); k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(close / d) + 1,) * 2); m = cv2.morphologyEx(np.pad(m, 20), cv2.MORPH_CLOSE, k)[20:-20, 20:-20]
        c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0].astype('f8')
        for _ in range(6): c = (np.roll(c, 1, 0) + 2 * c + np.roll(c, -1, 0)) / 4
        c = resample(c * d + [x0 + d / 2, y0 + d / 2], .003); return inset(c, -grow) if grow else c
    def save(s):
        import json; f = f'{HERE}/../../game/lamps4.js'; t = open(f, encoding='utf8').read(); d = {**({'rear': s.rear} if 0 else {}), **s.opt, **({'r': s.R} if s.R else {}), **({'f': s.F} if s.F else {})}; js = json.dumps(d, separators=(', ', ': '), ensure_ascii=False); js = re.sub(r'"(\w+)":', r'\1:', js).replace('"', "'"); n = len(re.findall(r'\n  ' + s.i + r': \{', t)); assert n == 1, s.i
        t = re.sub(r'\n  ' + s.i + r': \{.*?\},(?=\n)', lambda m: f'\n  {s.i}: {js},', t, count=1, flags=re.S); open(f, 'w', encoding='utf8', newline='\n').write(t); k = sum((len(q) - 4) // 2 if q[0][0] == 'p' else 1 for q in s.R + s.F); s.log.append(f'фигур огня {k}'); assert k <= 32, f'{s.i}: фигур {k}, а можно 32'
    def done(s, out=None):
        if s.R or s.F or s.opt: s.save()
        a = s.count(); print(s.i, 'граней', s.n0, '→', a, '|', '; '.join(s.log)); p = out or cario.path(s.i)
        if os.path.exists(p): os.remove(p)
        n = cario.save(p if out else s.i, s.P, s.info, s.im); print('  файл', n // 1024, 'КБ')
