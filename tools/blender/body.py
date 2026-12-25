"""Мастерская кузовов: борта, оптика, решётки, шильдики, затенение."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game')
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, 'f8') - a) / (b - a), 0, 1))
PAINT = ('paint1', 'paint2')

class Car:
    def __init__(s, i, src):
        s.i = i; import re
        w = lambda n: re.fullmatch(r'L[01]_' + i + r'k?(in|st|[buhtlrmnwy])?_\w+', n) is not None; s.p = {k: v for k, v in glbio.load_npz(src).items() if w(k)} if src.endswith('.npz') else glbio.load(src, w); s.dirty = set(); s._b = {}
    def mat(s, k): return k.split('_')[-1]
    def add(s, name, q):
        if q is None: return
        k = 'L0_' + name; s.p[k] = merge([s.p[k], q]) if k in s.p else q; s.dirty.add(k); s._b.clear()
    def bvh(s, mats=PAINT, lod='L0'):
        key = (lod, tuple(mats))
        if key not in s._b: s._b[key] = cast_bvh([q for k, q in s.p.items() if k[:2] == lod and s.mat(k) in mats and len(q['I'])])
        return s._b[key]
    def ray(s, o, d, mats=PAINT, dist=9):
        h = s.bvh(mats).ray_cast(Vector(o), Vector(d).normalized(), dist); return (np.array(h[0]), np.array(h[1])) if h[0] is not None else (None, None)

# ---------- мельче треугольники там, где появятся рёбра
def refine(q, sel, lim=.028, it=4):
    A = [a for a in ('P', 'N', 'ao', 'col', 'uv') if a in q]; q = dict(q)
    for _ in range(it):
        T = q['I'].astype('i8'); P = q['P']; inz = sel(P); e = np.stack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1); ln = np.linalg.norm(P[e[..., 0]] - P[e[..., 1]], axis=2); cut = (ln > lim) & (inz[e[..., 0]] | inz[e[..., 1]])
        if not cut.any(): break
        n = len(P); lo = np.minimum(e[..., 0], e[..., 1]); hi = np.maximum(e[..., 0], e[..., 1]); key = lo * n + hi; u, inv = np.unique(key[cut], return_inverse=True); a, b = u // n, u % n
        for k in A: q[k] = np.concatenate([q[k], ((q[k][a] + q[k][b]) / 2).astype(q[k].dtype)])
        q['N'][n:] /= np.maximum(np.linalg.norm(q['N'][n:], axis=1, keepdims=True), 1e-9); m = np.full(cut.shape, -1, 'i8'); m[cut] = n + inv.ravel(); c = cut.sum(1); O = [T[c == 0]]
        t, w = T[c == 3], m[c == 3]; O += [np.c_[t[:, 0], w[:, 0], w[:, 2]], np.c_[w[:, 0], t[:, 1], w[:, 1]], np.c_[w[:, 2], w[:, 1], t[:, 2]], w]
        for k in range(3):
            r = np.roll(np.arange(3), -k); g = (c == 1) & cut[:, k]; t, w = T[g][:, r], m[g][:, k]; O += [np.c_[t[:, 0], w, t[:, 2]], np.c_[w, t[:, 1], t[:, 2]]]
            g = (c == 2) & ~cut[:, k]; t = T[g][:, r]; w1, w2 = m[g][:, (k + 1) % 3], m[g][:, (k + 2) % 3]; O += [np.c_[w1, t[:, 2], w2], np.c_[t[:, 0], t[:, 1], w1], np.c_[t[:, 0], w1, w2]]
        q['I'] = np.concatenate(O).astype('i4')
    return q

def side(c, z0, z1, y0, belt, lines=(), deg=(3, 3), fade=(.13, .05), lim=.045, crown=0.):
    """Борт заново: гладкая поверхность вместо волнистой плюс рёбра.
    belt: функция z -> верх борта; lines: (y(z), высота, ширина вверх, ширина вниз, z от, z до)"""
    gy = np.arange(y0 - .03, max(belt(z0), belt(z1)) + .05, .0125); gz = np.arange(z0 - .05, z1 + .05, .02); O = np.full((len(gy), len(gz)), np.nan); NX = np.zeros_like(O)
    for a, y in enumerate(gy):
        for b, z in enumerate(gz):
            h, n = c.ray((2.5, y, z), (-1, 0, 0))
            if h is not None and h[0] > .4: O[a, b] = h[0]; NX[a, b] = abs(n[0])
    W7 = np.lib.stride_tricks.sliding_window_view(np.pad(O, ((0, 0), (4, 4)), 'edge'), 9, 1); med = np.nanmedian(np.where(np.isnan(W7).all(-1, keepdims=True), 0, W7), -1); bad = ((~np.isnan(W7)).sum(-1) >= 5) & (np.isnan(O) | (O < med - .003)); O[bad] = med[bad]; NX[bad] = 1 # швы дверей: луч проваливается в щель
    Y, Z = np.meshgrid(gy, gz, indexing='ij'); top = belt(Z); ok = ~np.isnan(O) & (NX > .72) & (Y < top) & (Y > y0); yn = (Y - y0) / .3; zn = (Z - (z0 + z1) / 2) / (z1 - z0) * 2
    B = np.stack([yn ** i * zn ** j for i in range(deg[0] + 1) for j in range(deg[1] + 1)], -1); w = np.ones(ok.sum())
    for _ in range(4):
        C, *_r = np.linalg.lstsq(B[ok] * w[:, None], O[ok] * w, rcond=None); r = O[ok] - B[ok] @ C; w = 1 / (1 + (r / .008) ** 2)
    def target(y, z):
        yn = (y - y0) / .3; zn = (z - (z0 + z1) / 2) / (z1 - z0) * 2; x = sum(C[i * (deg[1] + 1) + j] * yn ** i * zn ** j for i in range(deg[0] + 1) for j in range(deg[1] + 1))
        x = x + crown * np.sin(np.pi * np.clip((y - y0) / (belt(z) - y0), 0, 1))
        for (f, h, up, dn, a, b) in lines:
            d = y - f(z); e = np.where(d > 0, d / up, -d / dn); x = x + h * np.exp(-(np.sqrt(e * e + .09) - .30)) * ss(a, a + .22, z) * (1 - ss(b - .22, b, z))
        return x
    # дыры сетки заполняем самой целью, чтобы там ничего не двигалось
    G = np.where(np.isnan(O) | (NX < .3), target(Y, Z), O)
    def orig(y, z):
        a = np.clip((y - gy[0]) / .0125, 0, len(gy) - 1.001); b = np.clip((z - gz[0]) / .02, 0, len(gz) - 1.001); i, j = a.astype(int), b.astype(int); u, v = a - i, b - j
        return G[i, j] * (1 - u) * (1 - v) + G[i + 1, j] * u * (1 - v) + G[i, j + 1] * (1 - u) * v + G[i + 1, j + 1] * u * v
    W = lambda y, z: ss(z0, z0 + fade[0], z) * (1 - ss(z1 - fade[0], z1, z)) * ss(y0, y0 + fade[1], y) * (1 - ss(belt(z) - fade[1], belt(z), y))
    sel = lambda P: (P[:, 2] > z0) & (P[:, 2] < z1) & (P[:, 1] > y0) & (P[:, 1] < belt(P[:, 2])) & (np.abs(P[:, 0]) > .45)
    for k, q in list(c.p.items()):
        if c.mat(k) in ('glass', 'accent') or k.split('_')[1].endswith(('in', 'st', 'y')): continue
        m = sel(q['P'])
        if not m.any(): continue
        if k[:2] == 'L0' and c.mat(k) in PAINT:
            q = refine(q, sel, lim); q = refine(q, lambda P: sel(P) & np.any([np.abs(P[:, 1] - l[0](P[:, 2])) < .024 for l in lines], 0), .015, 4) # у рёбер сетка чаще, иначе блик идёт пилой
        P, N = q['P'].astype('f8'), q['N'].astype('f8').copy(); m = sel(P); x, y, z = P[m].T; s = np.sign(x); ax = np.abs(x); o = orig(y, z); g = 1 - ss(.05, .16, o - ax); g = np.where(ax - o > .12, 0, g); w = W(y, z); f = lambda y, z: W(y, z) * (target(y, z) - orig(y, z)); e = .004
        fy = (f(y + e, z) - f(y - e, z)) / (2 * e); fz = (f(y, z + e) - f(y, z - e)) / (2 * e); n = N[m]; n1 = np.c_[n[:, 0], n[:, 1] - fy * g * n[:, 0] * s, n[:, 2] - fz * g * n[:, 0] * s]
        if c.mat(k) in PAINT:
            ty = (target(y + e, z) - target(y - e, z)) / (2 * e); tz = (target(y, z + e) - target(y, z - e)) / (2 * e); nt = np.c_[s, -ty, -tz]; nt /= np.linalg.norm(nt, axis=1, keepdims=True); skin = (np.abs(o - ax) < .006) & (n[:, 0] * s > .82); k2 = (w * skin)[:, None]; n1 = n1 / np.linalg.norm(n1, axis=1, keepdims=True); n1 = n1 * (1 - k2) + nt * k2
        P[m, 0] = s * (ax + f(y, z) * g - (.034 * w if c.mat(k) == 'inner' else 0)); N[m] = n1 / np.maximum(np.linalg.norm(n1, axis=1, keepdims=True), 1e-9); c.p[k] = {**q, 'P': P.astype('f4'), 'N': N.astype('f4')}
    c._b.clear(); return float(np.nanstd((O - target(Y, Z))[ok]))

# ---------- рамка детали: центр, вправо u, вверх v, наружу n
class Frame:
    def __init__(s, o, n, up=(0, 1, 0)):
        s.o = np.array(o, 'f8'); s.n = np.array(n, 'f8'); s.n /= np.linalg.norm(s.n); u = np.cross(up, s.n); s.u = u / np.linalg.norm(u); s.v = np.cross(s.n, s.u); s.M = np.c_[s.u, s.v, s.n]
    def put(s, q): return xf(q, s.M, s.o)
    def loc(s, P): return (np.asarray(P, 'f8') - s.o) @ s.M
def hull(p):
    p = sorted(map(tuple, np.round(p, 5))); 
    def h(p):
        r = []
        for q in p:
            while len(r) > 1 and (r[-1][0] - r[-2][0]) * (q[1] - r[-2][1]) - (r[-1][1] - r[-2][1]) * (q[0] - r[-2][0]) <= 1e-9: r.pop()
            r.append(q)
        return r
    return np.array(h(p)[:-1] + h(p[::-1])[:-1])
def simplify(p, n):
    """оставляет n главных углов выпуклого контура"""
    p = [np.array(q) for q in p]
    while len(p) > n:
        a = [abs((p[i][0] - p[i - 1][0]) * (p[(i + 1) % len(p)][1] - p[i - 1][1]) - (p[i][1] - p[i - 1][1]) * (p[(i + 1) % len(p)][0] - p[i - 1][0])) for i in range(len(p))]; p.pop(int(np.argmin(a)))
    return np.array(p)
def inset(p, d):
    """сдвигает выпуклый контур внутрь на d"""
    n = len(p); o = []
    for i in range(n):
        a, b, e = p[i - 1], p[i], p[(i + 1) % n]; t0 = (b - a) / np.linalg.norm(b - a); t1 = (e - b) / np.linalg.norm(e - b); n0, n1 = np.array([-t0[1], t0[0]]), np.array([-t1[1], t1[0]]); o.append(b + (n0 + n1) * d / max(.35, 1 + n0 @ n1))
    return np.array(o)
def roundp(p, r, k=5):
    """скругляет углы"""
    n = len(p); o = []
    for i in range(n):
        a, b, e = p[i - 1], p[i], p[(i + 1) % n]; l0, l1 = np.linalg.norm(a - b), np.linalg.norm(e - b); r_ = min(r, l0 * .45, l1 * .45); A, E_ = b + (a - b) / l0 * r_, b + (e - b) / l1 * r_
        for t in np.linspace(0, 1, k): o.append((1 - t) ** 2 * A + 2 * t * (1 - t) * b + t * t * E_)
    return np.array(o)
def cut(c, F, p, d0=-.10, d1=.05, skip=('glass', 'lens', 'accent', 'pipe'), parts=None):
    """вырезает в кузове окно по выпуклому контуру p (против часовой, в рамке F)"""
    n = len(p); r = np.abs(p).max(0) + .01
    for k, q in list(c.p.items()):
        if k[:2] != 'L0' or c.mat(k) in skip or (parts and c.mat(k) not in parts): continue
        T = q['I']; Q = F.loc(q['P']); t = Q[T]; near = (t[..., 2].max(1) > d0) & (t[..., 2].min(1) < d1) & (t[..., 0].max(1) > -r[0]) & (t[..., 0].min(1) < r[0]) & (t[..., 1].max(1) > -r[1]) & (t[..., 1].min(1) < r[1])
        near &= ((t[..., 2] > d0) & (t[..., 2] < d1)).all(1)
        if not near.any(): continue
        A = [a for a in ('P', 'N', 'ao', 'col', 'uv') if a in q]; w = [q[a].reshape(len(q[a]), -1) for a in A]; X = np.concatenate([Q[:, :2], *w], 1); new = []; keep = list(np.where(~near)[0]); 
        for j in np.where(near)[0]:
            poly_ = [X[i] for i in T[j]]; pc = []
            for e in range(n):
                a, b = p[e], p[(e + 1) % n]; nx, ny = b[1] - a[1], a[0] - b[0]; dd = [(v[0] - a[0]) * nx + (v[1] - a[1]) * ny for v in poly_]; out, ins = [], []
                for g in range(len(poly_)):
                    v, z = poly_[g], poly_[(g + 1) % len(poly_)]; dv, dz = dd[g], dd[(g + 1) % len(poly_)]
                    if dv > 0: out.append(v)
                    else: ins.append(v)
                    if (dv > 0) != (dz > 0): m = v + (z - v) * dv / (dv - dz); out.append(m); ins.append(m)
                if len(out) > 2: pc.append(out)
                poly_ = ins
                if len(poly_) < 3: break
            if len(poly_) < 3: keep.append(j) # внутрь ничего не попало: оставляем целым
            else: new += pc
        o = {a: [q[a]] for a in A}; b = len(q['P']); I = [T[keep]]
        for f in new:
            f = np.array(f)[:, 2:]; s = 0
            for a, x in zip(A, w): o[a].append(f[:, s:s + x.shape[1]].reshape((len(f),) + q[a].shape[1:]).astype('f4')); s += x.shape[1]
            I.append(np.array([(b, b + g, b + g + 1) for g in range(1, len(f) - 1)], 'i4')); b += len(f)
        r_ = {a: np.concatenate(v) for a, v in o.items()}; I = np.concatenate(I); u, iv = np.unique(I, return_inverse=True); c.p[k] = {**{a: v[u] for a, v in r_.items()}, 'I': iv.reshape(-1, 3).astype('i4')}
    c._b.clear()

# ---------- оптика. Локально: x вправо, y вверх, z наружу
def zlathe(p, n=40, ang=30, closed=True): return xf(lathe([(r, z) for r, z in p], n, ang=ang, closed=closed), [[0, 0, -1], [0, 1, 0], [1, 0, 0]])
def ringtube(p, z, r, k=6):
    p = np.asarray(p); P = np.c_[p, np.full(len(p), z)]; n = len(P); S = []
    for i in range(n):
        t = P[(i + 1) % n] - P[i - 1]; t /= np.linalg.norm(t); u = np.array([t[1], -t[0], 0]); S.append([P[i] + r * (u * math.cos(TAU * j / k) + np.array([0, 0, 1]) * math.sin(TAU * j / k)) for j in range(k)])
    V = np.concatenate(S); F = [(i * k + j, i * k + (j + 1) % k, (i + 1) % n * k + (j + 1) % k, (i + 1) % n * k + j) for i in range(n) for j in range(k)]; return poly(V, F, sm=70)
def walls(p, z0, q, z1, sm=30):
    """полоса между двумя контурами, видна изнутри"""
    n = len(p); V = np.r_[np.c_[p, np.full(n, z0)], np.c_[q, np.full(n, z1)]]; T = []
    for i in range(n): j = (i + 1) % n; T += [(i, j, n + j), (i, n + j, n + i)]
    return smooth(V, np.array(T), sm)
def plate(p, z, dome=0, rings=3):
    """крышка по контуру, слегка выпуклая"""
    m = p.mean(0); V = []; n = len(p); T = []
    for k in range(rings + 1): f = 1 - k / (rings + 1); V.append(np.c_[m + (p - m) * f, np.full(n, z + dome * (1 - f * f))])
    V = np.concatenate(V + [np.array([[*m, z + dome]])])
    for k in range(rings):
        for i in range(n): j = (i + 1) % n; a, b = k * n, (k + 1) * n; T += [(a + i, a + j, b + j), (a + i, b + j, b + i)]
    T += [(rings * n + i, rings * n + (i + 1) % n, len(V) - 1) for i in range(n)]; return smooth(V, np.array(T), 60)
def dome(r, h, n=20, k=5): return zlathe([(max(r * math.cos(math.pi / 2 * i / k), .0004), h * math.sin(math.pi / 2 * i / k)) for i in range(k + 1)], n, 70, False)
def at(q, x, y, z=0): return xf(q, t=(x, y, z))
circ = lambda r, n=40: np.array([(r * math.cos(TAU * k / n), r * math.sin(TAU * k / n)) for k in range(n)])
def projector(r):
    """линза прожектора в кольце"""
    return dict(chrome=zlathe([(r, -.022), (r * 1.14, -.020), (r * 1.18, -.004), (r * 1.08, .002), (r * 1.0, -.003)], 28), gloss=zlathe([(r * 1.18, -.004), (r * 1.18, -.040), (r * 1.10, -.040), (r * 1.10, -.006)], 28), head=at(dome(r * 1.0, r * .55, 24, 5), 0, 0, -.012))
def acc(o, d, *t):
    for k, q in d.items():
        if q is not None: o.setdefault(k, []).append(at(q, *t) if t else q)
def headround(r, drl=1, bez='chrome'):
    o = {}; acc(o, {bez: zlathe([(r * .985, -.012), (r * .985, .004), (r * 1.03, .011), (r * 1.09, .009), (r * 1.13, -.002), (r * 1.13, -.014)], 48)})
    acc(o, dict(chrome=zlathe([(r * .985, -.004), (r * .90, -.020), (r * .88, -.021), (r * .74, -.040), (r * .72, -.041), (r * .52, -.056), (r * .40, -.060)][::-1], 48, 18, False), gloss=zlathe([(r * .42, -.060), (r * .42, -.030), (r * .36, -.030), (r * .36, -.060)], 32), head=at(dome(r * .35, r * .22, 24), 0, 0, -.036)))
    if drl: acc(o, dict(head=ringtube(circ(r * .84, 44), -.016, r * .042)))
    acc(o, dict(lens=plate(circ(r * .985, 40), .002, r * .16, 3))); return {k: merge(v) for k, v in o.items()}
def headpoly(p, n=None, drl='full', dep=.055, bez='gloss', rad=.02, r=None):
    R_ = roundp(p, rad); w, h = np.ptp(p, 0); n = n or max(1, round(w / h * .85)); r = r or min(h * .30, w / n * .34); i = roundp(inset(p, h * .10), rad); o = {}
    acc(o, {bez: ringtube(R_, .001, .0045, 6)}); acc(o, dict(gloss=merge([walls(R_, .0, i, -dep), plate(i, -dep)]), lens=plate(R_, .0015, .006, 2)))
    a = roundp(inset(p, h * .15), rad); a = a if drl == 'full' else a
    if drl == 'full': acc(o, dict(head=ringtube(a, -.012, max(.0026, h * .028), 5)))
    elif drl:
        # световая полоса: низ и внешний край
        k = [j for j, q in enumerate(a) if (q[1] < p.mean(0)[1] - h * .12) or q[0] > p[:, 0].max() - w * .16]; b = a[k]; b = b[np.argsort(np.arctan2(b[:, 1] - p.mean(0)[1], b[:, 0] - p.mean(0)[0]))]; acc(o, dict(head=tube(np.c_[b, np.full(len(b), -.012)], max(.0032, h * .038), 6)))
    x0, x1 = p[:, 0].min(), p[:, 0].max()
    for k in range(n):
        x = x0 + (x1 - x0) * (k + .5) / n * .92 + (x1 - x0) * .04; L_ = []
        for j in range(len(p)):
            a_, b_ = p[j], p[(j + 1) % len(p)]
            if (a_[0] - x) * (b_[0] - x) < 0: L_.append(a_[1] + (b_[1] - a_[1]) * (x - a_[0]) / (b_[0] - a_[0]))
        y = sum(L_) / len(L_) if L_ else p.mean(0)[1]; hh = (max(L_) - min(L_)) if len(L_) > 1 else h; acc(o, projector(min(r, hh * .30)), x, y, -dep + .034)
    return {k: merge(v) for k, v in o.items()}
def tailround(r, bez='chrome', core=1):
    o = {}; acc(o, {bez: zlathe([(r * .98, -.010), (r * .98, .004), (r * 1.04, .010), (r * 1.11, .006), (r * 1.13, -.012)], 40)})
    acc(o, dict(gloss=zlathe([(r * .98, -.002), (r * .90, -.030), (r * .30, -.034), (.0005, -.034)][::-1], 40, 25, False), brake=merge([ringtube(circ(r * .76, 40), -.014, r * .085), ringtube(circ(r * .46, 28), -.020, r * .060)]), lensr=plate(circ(r * .98, 36), .001, r * .10, 2)))
    if core: acc(o, dict(brake=at(dome(r * .20, r * .10, 16, 3), 0, 0, -.028)))
    return {k: merge(v) for k, v in o.items()}
def tailpoly(p, bars=2, bez='gloss', rad=.012, dep=.035, vert=False):
    R_ = roundp(p, rad, 4); w, h = np.ptp(p, 0); s = min(w, h); i = roundp(inset(p, s * .07), rad, 4); o = {}
    acc(o, {bez: ringtube(R_, .001, .0042, 6)}); acc(o, dict(gloss=merge([walls(R_, 0, i, -dep), plate(i, -dep)]), lensr=plate(R_, .0015, .003, 1), brake=ringtube(roundp(inset(p, s * .15), rad, 4), -.012, max(.0034, s * .036), 6)))
    q = inset(p, s * .27); lo, hi = q.min(0), q.max(0)
    for k in range(bars):
        t = (k + .5) / bars; b = box((lo[0] + (hi[0] - lo[0]) * t, (lo[1] + hi[1]) / 2, -dep + .010), ((hi[0] - lo[0]) / bars * .62, hi[1] - lo[1], .012), .003, 1) if vert else box(((lo[0] + hi[0]) / 2, lo[1] + (hi[1] - lo[1]) * t, -dep + .010), (hi[0] - lo[0], (hi[1] - lo[1]) / bars * .55, .012), .003, 1); acc(o, dict(brake=b))
    return {k: merge(v) for k, v in o.items()}
def lamps(c, mat, make, pick=None, tail=False, grow=1.0, d0=-.10, corners=5):
    """каждый старый плоский фонарь этого материала меняет на объёмный. make(форма, F, k) -> детали"""
    done = 0
    for k in [k for k in c.p if k[:2] == 'L0' and c.mat(k) == mat]:
        q = c.p[k]; l, n = glbio.comps(q); drop = np.zeros(len(q['P']), bool); pn = k.split('_')[1]; jobs = []
        for j in range(n):
            m = l == j; P = q['P'][m]; o = (P.min(0) + P.max(0)) / 2
            if pick and not pick(o): continue
            f = m[q['I']].all(1); nn, a = fnorm(q['P'].astype('f8'), q['I'][f].astype('i8')); sgn = -1 if tail else 1; g = nn[:, 2] * sgn > .3
            if not g.any(): continue
            d = (nn[g] * a[g, None]).sum(0); F = Frame(o, d); u = F.loc(P); h = hull(u[:, :2]); F.o = F.o + F.n * u[:, 2].max() * .6; h = h * grow; w, e = np.ptp(h, 0); area = .5 * abs(np.dot(h[:, 0], np.roll(h[:, 1], -1)) - np.dot(h[:, 1], np.roll(h[:, 0], -1))); rnd = abs(w - e) < .08 * w and abs(area / (w * e) - .785) < .05
            jobs.append((F, ('round', w / 2) if rnd else ('poly', simplify(h, corners)))); drop |= m
        if not jobs: continue
        f = ~drop[q['I']].any(1); u, iv = np.unique(q['I'][f], return_inverse=True)
        if len(u): c.p[k] = {**{a: v[u] for a, v in q.items() if a != 'I'}, 'I': iv.reshape(-1, 3).astype('i4')}
        else: del c.p[k]
        c._b.clear()
        for F, sh in jobs:
            o = make(sh, F)
            if o is None: continue
            cut(c, F, circ(sh[1], 28) if sh[0] == 'round' else roundp(sh[1], .012, 3), d0)
            for a, g in o.items(): c.add(f'{pn}_{a}', F.put(g))
            done += 1
    return done
def honey(w, h, s=.020, t=.0028, dep=.010, inside=None):
    """соты: w x h, ячейка s, стенка t"""
    o = []; dx = s; dy = s * .866; a = s / math.sqrt(3); b = a - t / math.sqrt(3) * 1.0; T0 = []; V = []; n = 0
    for j in range(-int(h / dy / 2) - 1, int(h / dy / 2) + 2):
        for i in range(-int(w / dx / 2) - 1, int(w / dx / 2) + 2):
            x = i * dx + (dx / 2 if j & 1 else 0); y = j * dy
            if (inside and not inside(x, y)) or (not inside and (abs(x) > w / 2 or abs(y) > h / 2)): continue
            for r, z in ((a, 0), (b, 0), (b, -dep)): V += [(x + r * math.sin(TAU * k / 6), y + r * math.cos(TAU * k / 6), z) for k in range(6)]
            for k in range(6): e = (k + 1) % 6; T0 += [(n + e, n + k, n + 6 + k), (n + e, n + 6 + k, n + 6 + e), (n + 6 + e, n + 6 + k, n + 12 + k), (n + 6 + e, n + 12 + k, n + 12 + e)]
            n += 18
    return smooth(np.array(V), np.array(T0), 30) if V else None
def onto(c, q, F, off=.004, mats=PAINT + ('gloss', 'gap', 'trim', 'carbon'), far=.25):
    """прижимает плоскую деталь (z=0) к кузову вдоль нормали рамки"""
    P = q['P'].astype('f8').copy(); b = c.bvh(mats); D = Vector((-F.n).tolist()); hit = {}; N = q['N'].astype('f8').copy()
    for i, (x, y, z) in enumerate(P):
        k = (round(x, 4), round(y, 4))
        if k not in hit: h = b.ray_cast(Vector((F.o + F.u * x + F.v * y + F.n * far).tolist()), D, far * 2.4); hit[k] = far - h[3] if h[0] is not None else None
    v = [d for d in hit.values() if d is not None]; md = float(np.median(v)) if v else 0
    for i in range(len(P)): d = hit[(round(P[i][0], 4), round(P[i][1], 4))]; P[i][2] += (md if d is None else d) + off
    return F.put(smooth(P, q['I'], 34))
_font = {}
def text(s, h, depth=.006, shear=.0, font='x', space=1.0, bev=.0008):
    """объёмная надпись высотой h, центр в нуле"""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = 1; cu.extrude = 0; cu.shear = shear; cu.space_character = space; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 3
    if FONT: cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    cu.extrude = depth / h / 2 * .75; cu.bevel_depth = bev / h; cu.bevel_resolution = 0; o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', V); me.calc_loop_triangles(); T = np.zeros(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get('vertices', T); V = V.reshape(-1, 3); a, b = V.min(0), V.max(0); V = (V - (a + b) / 2) * h / (b[1] - a[1]); V[:, 2] += depth / 2; bpy.data.objects.remove(o); return smooth(V, T.reshape(-1, 3), 30)
FONT = next((f for f in (r'C:\Windows\Fonts\ariblk.ttf', r'C:\Windows\Fonts\impact.ttf') if os.path.exists(f)), None)
def badge(c, s, h, o, n, part=None, mat='chrome', shear=.18, off=.0005, space=1.05, up=(0, 1, 0)):
    """надпись на кузове: луч из o против n находит место"""
    n = np.array(n, 'f8') / np.linalg.norm(n); p, m = c.ray(np.array(o) + n * .6, -n, PAINT + ('gloss', 'trim', 'gap', 'carbon'))
    if p is None: print('  шильдик мимо:', s); return
    F = Frame(p, m if m @ n > 0 else -m, up); c.add(f'{part or c.i}_{mat}', onto(c, text(s, h, .004, shear, space=space), F, off, far=.05))
def pipe(x, y, z, r, L=.16, sq=1.0, part=None):
    """выхлоп: двойная стенка, закат снаружи, тёмное нутро"""
    q = zlathe([(r * .80, -.004), (r * .86, .004), (r * .98, .006), (r * 1.04, .000), (r * 1.04, -.020), (r, -.028), (r, -L), (r * .78, -L), (r * .78, -.012)], 32, 28); i = zlathe([(.0005, -.05), (r * .80, -.05)], 20, 30, False); T = lambda g: xf(xf(g, rot('y', math.pi)), s=(1, sq, 1), t=(x, y, z)); return dict(pipe=T(q), gap=T(i))
def finish(c, rays=30, only=None):
    """затенение заново там, где что-то менялось: лучи видят всю машину"""
    b = c.bvh(tuple(sorted({c.mat(k) for k in c.p if k[:2] == 'L0'} - {'glass', 'lens', 'lensr'})))
    for k in list(c.p):
        q = c.p[k]
        if k[:2] != 'L0': continue
        if c.mat(k) in ('glass', 'lens', 'lensr', 'head', 'brake'): q['ao'] = q.get('ao', np.ones(len(q['P']), 'f4')) if c.mat(k) == 'glass' else np.ones(len(q['P']), 'f4'); continue
        if k in c.dirty: ao(q, b, rays, .30, .95)
        elif 'ao' not in q: q['ao'] = np.ones(len(q['P']), 'f4')

# ---------- накладки по обводу кузова
import re as _re
def drop(c, pat, pred=lambda o, d: True):
    """убирает куски детали; o — центр, d — размер"""
    n = 0
    for k in [k for k in c.p if k[:2] == 'L0' and _re.fullmatch(pat, k[3:])]:
        q = c.p[k]; l, m = glbio.comps(q); dead = np.zeros(m, bool)
        for j in range(m): P = q['P'][l == j]; a, b = P.min(0), P.max(0); dead[j] = bool(pred((a + b) / 2, b - a))
        if not dead.any(): continue
        n += int(dead.sum()); f = ~dead[l][q['I'][:, 0]]; u, iv = np.unique(q['I'][f], return_inverse=True)
        if len(u): c.p[k] = {**{a: v[u] for a, v in q.items() if a != 'I'}, 'I': iv.reshape(-1, 3).astype('i4')}
        else: del c.p[k]
    c._b.clear(); return n
def wrap(c, y, front=1, half=1.0, n=61, zc=None, mats=('paint1',), ph=None):
    """обвод кузова на высоте y, если смотреть сверху: точки и направления наружу"""
    hb = c.hub; zc = zc if zc is not None else (hb[0][1] + .10 if front > 0 else hb[2][1] - .10); pts = []; ph = ph or math.radians(100)
    for t in np.linspace(-1, 1, n):
        a = t * ph; d = np.array([math.sin(a), 0, math.cos(a) * front]); h, _ = c.ray(np.array([0, y, zc]) + d * 3, -d, mats, 3); pts.append(h)
    ok = [i for i, p in enumerate(pts) if p is not None]; P = np.array([pts[min(ok, key=lambda j: abs(j - i))] if p is None else p for i, p in enumerate(pts)])
    P = (P + P[::-1] * [-1, 1, 1]) / 2
    P0 = P.copy()
    for _ in range(3): Q = P.copy(); Q[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; P = Q
    # сглаживание срезает углы кузова: возвращаем линию наружу, чтобы накладка не тонула
    r = P - [0, y, zc]; r[:, 1] = 0; r /= np.linalg.norm(r, axis=1, keepdims=True); e = np.maximum(0, ((P0 - P) * r).sum(1)); e = np.array([e[max(0, i - 2):i + 3].max() for i in range(len(e))]); e = np.convolve(np.pad(e, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid'); P = P + r * e[:, None]
    P = P[np.abs(P[:, 0]) <= half * np.abs(P[:, 0]).max() + 1e-6]; t = np.gradient(P, axis=0); N = np.c_[t[:, 2], 0 * t[:, 0], -t[:, 0]]; N /= np.linalg.norm(N, axis=1, keepdims=True); N *= np.sign((N * (P - [0, y, zc])).sum(1))[:, None]; return P, N
def sweep(c, y, prof, front=1, half=1.0, taper=0, sm=34, rise=0, **k):
    """тянет профиль [(наружу, вверх), ...] по обводу; taper сужает к концам, rise поднимает края"""
    P, N = wrap(c, y, front, half, **k); m = len(P); S = []
    for i in range(m):
        t = abs(2 * i / (m - 1) - 1); f = 1 - taper * ss(.55, 1, t); S.append([P[i] + N[i] * (a * f) + np.array([0, b * f + rise * t ** 3, 0]) for a, b in prof])
    return loft(S, sm=sm)
def rail(w, h, o=0, k=4, sq=.55):
    """скруглённый профиль бруса: ширина наружу w, высота h"""
    r = min(w, h) * sq; q = []
    for cx, cy, a0 in ((o + w - r, h / 2 - r, 0), (o + r * .2, h / 2 - r * .2, 90), (o + r * .2, -h / 2 + r * .2, 180), (o + w - r, -h / 2 + r, 270)):
        rr = r if cx > o + w / 2 else r * .2
        for j in range(k): a = math.radians(a0 + 90 * j / (k - 1)); q.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return q
def bumper(c, y, h, w, front, part, mat='chrome', half=.98, groove=1, lift=0):
    """бампер: брус с проточкой"""
    p = [(-.02, -h * .42), (w * .55, -h * .50), (w * .86, -h * .40), (w, -h * .16), (w * .97, -.004), (w * .90, 0), (w * .97, .004), (w, h * .16), (w * .86, h * .40), (w * .55, h * .50), (-.02, h * .42)] if groove else rail(w + .02, h, -.02); c.add(f'{part}_{mat}', sweep(c, y, p, front, half, .25, 26, lift))
def calm(c, pat, it=8, lim=.045):
    """успокаивает блики: длинные кривые треугольники дробим, нормали усредняем по соседям, острые рёбра бережём"""
    import re
    for k in [k for k in c.p if re.fullmatch('L0_' + pat, k)]:
        q = refine(c.p[k], lambda P: np.ones(len(P), bool), lim, 3); P, N = q['P'], q['N'].astype('f8'); T = q['I']; u, w = np.unique(np.c_[np.round(P * 5000), np.round(N * 2)], axis=0, return_inverse=True); w = w.ravel(); M = np.zeros((len(u), 3)); np.add.at(M, w, N); M /= np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9)
        E = np.unique(np.sort(np.concatenate([w[T[:, [0, 1]]], w[T[:, [1, 2]]], w[T[:, [2, 0]]]]), 1), axis=0); E = E[E[:, 0] != E[:, 1]]
        for _ in range(it):
            g = ((M[E[:, 0]] * M[E[:, 1]]).sum(1) > .80)[:, None]; S = M.copy(); np.add.at(S, E[:, 0], M[E[:, 1]] * g); np.add.at(S, E[:, 1], M[E[:, 0]] * g); M = S / np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9)
        c.p[k] = {**q, 'N': M[w].astype('f4')}
def lipr(c, y, out, front, part, mat='carbon', th=.012, half=.94, ends=0, src=None, back=.24, n=45, rods=0):
    """сплиттер: выпуклый обвод бампера (дыры решёток не мешают), прижат к нижней кромке, к краям сходит на нет"""
    P = np.concatenate([wrap(c, v, front, half)[0] for v in ((src or y + .12), (src or y + .12) + .05)]); h = np.array(hull(P[:, [0, 2]] * [1, front])); i0, i1 = int(np.argmin(h[:, 0])), int(np.argmax(h[:, 0])); m = len(h)
    A = [h[(i0 + j) % m] for j in range((i1 - i0) % m + 1)]; B = [h[(i0 - j) % m] for j in range((i0 - i1) % m + 1)]; q = np.array(A if np.mean([v[1] for v in A]) > np.mean([v[1] for v in B]) else B); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    t = np.linspace(0, L[-1], n); q = np.c_[np.interp(t, L, q[:, 0]), np.interp(t, L, q[:, 1])]
    for _ in range(4): v = q.copy(); v[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4; q = v
    q = (q + q[::-1] * [-1, 1]) / 2; d = np.gradient(q, axis=0); N = np.c_[-d[:, 1], d[:, 0]]; N /= np.linalg.norm(N, axis=1, keepdims=True); N *= np.sign((N * (q - [0, q[:, 1].min() - .5])).sum(1))[:, None]
    b = c.bvh(('paint1', 'gloss', 'trim', 'gap')); yb = []
    for i in range(n // 5, n - n // 5):
        o = q[i] - N[i] * .035; g = b.ray_cast(Vector((float(o[0]), -.2, float(o[1] * front))), Vector((0, 1, 0)), 1.2)
        if g[0] is not None: yb.append(g[0][1])
    y1 = float(np.clip(np.percentile(yb, 25) if yb else y, y - .02, y + .09)) - th * .55; print('  сплиттер', part, 'низ бампера', None if not yb else np.round(np.percentile(yb, [0, 25, 50, 100]), 3), 'y', round(y1, 3)); u = np.abs(np.linspace(-1, 1, n)); O = out * (1 - .82 * ss(.70, 1, u))
    W3 = lambda p, h: np.array([p[0], y1 + h, p[1] * front]); S = [[W3(p * [.86, 1] - [0, back], 0), W3(p + e * o * .9, 0), W3(p + e * o, th * .35), W3(p + e * o * .92, th), W3(p * [.86, 1] - [0, back], th)] for p, e, o in zip(q, N, O)]; c.add(f'{part}_{mat}', loft(S if front > 0 else S[::-1], sm=28))
    for s in (-1, 1):
        if ends: # щиток-ребро поперёк губы
            i = n // 2 + s * int(n * .36); p, e, o = q[i], N[i], O[i]; tt = np.array([-e[1], e[0]]) * .003; Z = [(p - e * .02, 0), (p + e * o * .97, 0), (p + e * o * .92, ends * .45), (p + e * o * .35, ends), (p - e * .02, ends)]; k = len(Z)
            c.add(f'{part}_{mat}', poly([W3(a + tt * w, h + th * .5) for w in (-1, 1) for a, h in Z], [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], .002, 1))
        if rods:
            i = n // 2 + s * int(n * .22); p, e = q[i], N[i]; g = b.ray_cast(Vector(W3(p + e * .4, rods).tolist()), Vector((-e[0], 0, -e[1] * front)), 1)
            if g[0] is not None: c.add(f'{part}_chrome', cyl(np.array(g[0]) - 0, W3(p + e * O[i] * .72, th), .0042, 8))
def opening(c, p, front=1, dep=.045, cell=.018, bez='gloss', part=None, mats=('paint1', 'gloss', 'trim', 'gap', 'chrome', 'carbon'), rad=.02, back=True, mesh='trim', bz=.005, d0=.12, skip=('glass', 'lens', 'lensr', 'accent', 'pipe', 'head', 'brake')):
    """врезная решётка по контуру p (x, y): стенки, соты, окантовка"""
    part = part or c.i; p = np.array(p, 'f8'); a = np.dot(p[:, 0], np.roll(p[:, 1], -1)) - np.dot(p[:, 1], np.roll(p[:, 0], -1)); p = p if a > 0 else p[::-1]; R_ = roundp(p, rad, 5); L_ = np.linalg.norm(np.roll(R_, -1, 0) - R_, axis=1); D = []
    for i in range(len(R_)): # длинные стороны дробим, чтобы шли по кривизне бампера
        n = max(1, int(L_[i] / .05)); D += [R_[i] + (R_[(i + 1) % len(R_)] - R_[i]) * j / n for j in range(n)]
    D = np.array(D); b = c.bvh(mats); s = front
    def z(x, y):
        h = b.ray_cast(Vector((float(x), float(y), 4 * s)), Vector((0, 0, -s)), 4); return h[0][2] if h[0] is not None else None
    Z = [z(x, y) for x, y in D]; g = [v for v in Z if v is not None]
    if not g: print('  проём мимо', part); return
    Z = np.array([v if v is not None else np.median(g) for v in Z]); zz = lambda x, y: (lambda v: float(np.median(g)) if v is None else v)(z(x, y)); cen = D.mean(0); F = Frame((cen[0], cen[1], float(np.mean(Z))), (0, 0, s)); q2 = (D - cen) * [s, 1]; q2 = q2 if s > 0 else q2[::-1]; Zs = Z if s > 0 else Z[::-1]
    P3 = np.c_[q2, (Zs - F.o[2]) * s]; n = len(P3); sp = float(np.ptp(P3[:, 2])); inn = inset(roundp((p - cen) * [s, 1] if s > 0 else ((p - cen) * [s, 1])[::-1], rad, 5), .002) if 0 else None
    # соты по поверхности, утоплены
    H = None
    if cell:
        poly2 = P3[:, :2]
        def ins(x, y): e = np.roll(poly2, -1, 0) - poly2; r = np.array([x, y]) - poly2; return bool(np.all(e[:, 0] * r[:, 1] - e[:, 1] * r[:, 0] > -cell * .2 * np.linalg.norm(e, axis=1)))
        H = honey(np.ptp(poly2[:, 0]), np.ptp(poly2[:, 1]), cell, cell * .16, .012, ins)
        if H is not None: P = H['P'].astype('f8'); w = {}; P[:, 2] += [w.setdefault((round(x, 4), round(y, 4)), (zz(cen[0] + x * s, cen[1] + y) - F.o[2]) * s) - dep * .45 for x, y in P[:, :2]]; H = smooth(P, H['I'], 30)
    cut(c, F, P3[:, :2], -d0, d0, skip); V = np.r_[P3, P3 - [0, 0, dep]]; T = [t for i in range(n) for j in [(i + 1) % n] for t in ((i, j, n + j), (i, n + j, n + i))]; c.add(f'{part}_gloss', F.put(smooth(V, np.array(T), 40)))
    if back: V = np.r_[P3 - [0, 0, dep], [[*P3[:, :2].mean(0), np.median(P3[:, 2]) - dep]]]; c.add(f'{part}_gap', F.put(smooth(V, np.array([(i, (i + 1) % n, n) for i in range(n)]), 60)))
    if H is not None: c.add(f'{part}_{mesh}', F.put(H))
    if bez: S = []; k = 6; t = np.roll(P3, -1, 0) - np.roll(P3, 1, 0); t /= np.linalg.norm(t, axis=1, keepdims=True); u = np.cross(t, [0, 0, 1.]); u /= np.linalg.norm(u, axis=1, keepdims=True); v = np.cross(u, t); V = np.concatenate([[P3[i] + bz * (u[i] * math.cos(TAU * j / k) + v[i] * math.sin(TAU * j / k)) for j in range(k)] for i in range(n)]); c.add(f'{part}_{bez}', F.put(poly(V, [(i * k + j, i * k + (j + 1) % k, (i + 1) % n * k + (j + 1) % k, (i + 1) % n * k + j) for i in range(n) for j in range(k)], sm=70)))
rect = lambda x, y, w, h, sk=0: [(x - w / 2 - sk, y - h / 2), (x + w / 2 - sk, y - h / 2), (x + w / 2 + sk, y + h / 2), (x - w / 2 + sk, y + h / 2)]
mir = lambda p: [(-x, y) for x, y in p][::-1]
def fog(c, x, y, r, front=1, part=None, kind=headround):
    for s in (1, -1):
        h, n = c.ray((s * x, y, 4 * front), (0, 0, -front), ('paint1', 'trim', 'gloss', 'gap'))
        if h is None: continue
        n = n * np.sign(n[2] * front); n = n * .4 + np.array([0, 0, front]) * .6; F = Frame(h, n); cut(c, F, circ(r, 24), -.08); [c.add(f'{part or c.i}_{k}', F.put(q)) for k, q in kind(r).items()]
def rivets(c, k, ra, n=11, a0=.25, a1=math.pi - .25, r=.0065, part=None, mat='chrome'):
    """болты по краю накладки крыла"""
    x, z = c.hub[k]; s = np.sign(x)
    for a in np.linspace(a0, a1, n):
        h, m = c.ray((s * 2.5, c.R + ra * math.sin(a), z + ra * math.cos(a)), (-s, 0, 0), ('paint1', 'trim'))
        if h is not None and abs(m[0]) > .45: m = m * np.sign(m[0] * s); c.add(f'{part or c.i}_{mat}', Frame(h, m).put(zlathe([(r, -.002), (r, .0015), (r * .8, .0035), (r * .45, .0035), (r * .35, .001), (.0004, .001)], 6, 25, False)))
def wipers(c, xs=((.62, .04), (.06, -.52)), lift=.10, part=None):
    """щётки на лобовом стекле"""
    allm = ('glass', 'paint1', 'paint2', 'gloss', 'trim', 'gap', 'carbon', 'chrome'); g = c.bvh(('glass',)); b = c.bvh(allm)
    def hit(x, y): h = g.ray_cast(Vector((x, y, 4)), Vector((0, 0, -1)), 6); return np.array(h[0]) if h[0] is not None and h[1][2] * np.sign(h[1][2]) > .1 and h[0][2] > -.6 else None
    for x0, x1 in xs:
        base = None
        for y in np.arange(.6, 1.7, .01):
            h = b.ray_cast(Vector((x0, y, 4)), Vector((0, 0, -1)), 6); q = hit(x0, y)
            if q is not None and h[0] is not None and abs(h[0][2] - q[2]) < .004: base = y; break
        if base is None: continue
        L_ = [hit(x0 + (x1 - x0) * t, base + .012 + lift * t) for t in np.linspace(0, 1, 9)]; L_ = [q + [0, .006, .010] for q in L_ if q is not None]
        if len(L_) < 5: continue
        c.add(f'{part or c.i}_trim', tube(L_, .0045, 6)); m = L_[len(L_) // 2 + 1]; o = L_[0] + [0, -.012, .004]; c.add(f'{part or c.i}_gloss', tube([o, (o + m) / 2 + [0, .010, .012], m + [0, .003, .006]], [.0085, .0055, .004], 7)); c.add(f'{part or c.i}_gloss', cyl(o - [0, .012, .006], o + [0, .008, .006], .013, 12, .010, .002))
def flap(c, x, z, y0, y1, w, part, mat='trim'):
    for s in (1, -1): c.add(f'{part}_{mat}', box((s * x, (y0 + y1) / 2, z), (w, y1 - y0, .006), .002, 1))
def louvres(c, o, n, w, d, k, step, part=None, mat='gloss', up=(0, 0, 1)):
    """ряд жабр: каждая — приподнятая планка с тёмной щелью"""
    F = Frame(o, n, up)
    for j in range(k):
        y = (j - (k - 1) / 2) * step; V = [(-w / 2, y - d / 2, 0), (w / 2, y - d / 2, 0), (w / 2, y + d / 2, 0), (-w / 2, y + d / 2, 0)]; g = np.array([(-w / 2 + w * i / 8, y + d * (.5 - e), 0) for e in (0, 1) for i in range(9)]); T = np.array([t for i in range(8) for t in ((i, i + 9, i + 10), (i, i + 10, i + 1))]); q = onto(c, smooth(g, T), F, .0012, far=.12); c.add(f'{part or c.i}_gap', q)
        P, N = q['P'], q['N']; r = onto(c, smooth(g, T), F, .0012, far=.12); L_ = [r['P'][np.argmin(np.abs(((r['P'] - F.o) @ F.u) - (-w / 2 + w * i / 8)) + np.abs((r['P'] - F.o) @ F.v - (y + d * .5)))] for i in range(9)]; L_ = np.array(L_); c.add(f'{part or c.i}_{mat}', loft([[p + F.v * a + F.n * b for a, b in ((.004, -.004), (.002, .004), (-d * .55, .0135), (-d * .62, .0115), (-d * .2, .002))] for p in L_], sm=30))
