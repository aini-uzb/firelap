"""Обвес, сделанный под каждую настоящую машину: каждая деталь построена по поверхности её кузова.
run.sh kit_real.py -- "A G" rout [детали, напр. sp2,sl]  ->  rout/kit_<ID>.npz, детали L0_k<ID>_<ключ><номер>_<материал>
Рядом пишется rout/mnt_<ID>.npz: точки, которыми деталь должна касаться кузова (их проверяет kit_check.py).
Материал k красится в мастерской (карбон, цвет кузова, глянец, свой цвет). Где что стоит у каждой машины: таблица CAR."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import json, re, collections
M_ = 'D:/GameTools/models'; HERE = os.path.dirname(os.path.abspath(__file__))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, 'f8') - a) / (b - a), 0, 1))
L = lambda a, b, t: a + (b - a) * t
MNT = [] # точки крепления текущей детали
def mount(p): MNT.extend([tuple(float(v) for v in q) for q in p])

# ---------- что у кого
# edge: полуширина кормы, где лежит губа и утиный хвост; post: где стоят стойки (x, z подошвы); low: нижняя кромка носа для губы
CAR = dict(
    A=dict(edge=.90, post=(.60, -2.13), wy=.0, wz=.0, hw=.97,
           louv=((.29, 1.90, .115), (.29, 1.93, .10)), dome=[(0, 1.90, .26, .36, .030)], scoop2=[(.27, 1.95, .095, .36, .036)],
           roofcut=dict(z=(-.71, .345), x=.585, seed=[(.4, 0)]), vort=[(s * x, -.60) for s in (1, -1) for x in (.31, .39, .47, .55)], slats=(.155, .12, -.56, 9),
           rods=(.12, .36), can=[((2.13, .185), (1.80, .235), .083), ((2.04, .320), (1.87, .375), .068)],
           diff=dict(w=.60, z=(-1.92, -2.31), fins=(.14, .33, .52), lamp=.0), tips='round'),
    G=dict(edge=.70, post=(.50, -1.98), hw=.93,
           louv=((.36, 1.72, .115), (.40, 1.80, .10)), dome=[(0, 1.80, .30, .36, .030)], scoop2=[(.33, 1.86, .095, .38, .036)],
           roofcut=dict(z=(-.76, .30), x=.50, seed=[(0, 0)]), vort=[(x, -.66) for x in (-.36, -.24, -.12, 0, .12, .24, .36)], scoop=(0, .22, .115, .72, .085), ant=(0, -.52), fin=(-.10, -.72, .085),
           rods=(.14, .34), can=[((1.97, .27), (1.72, .32), .075), ((1.92, .38), (1.72, .43), .063)],
           diff=dict(w=.60, z=(-1.86, -2.29), fins=(.18, .38, .56), lamp=.0), tips='leaf'),
    C=dict(edge=.755, post=(.44, -2.07), hw=.93,
           louv=((.43, 1.42, .105), (.44, 1.46, .09)), dome=[(.42, 1.36, .19, .46, .030), (-.42, 1.36, .19, .46, .030)], scoop=(0, 1.42, .17, .52, .058), scoop2=[(.42, 1.55, .095, .46, .042)],
           roofcut=dict(seed=[(.3, -.4)]), vort=[(x, -.74) for x in (-.45, -.30, -.15, 0, .15, .30, .45)], ant=(0, -.62), slats=(.36, -1.12, -1.90, 6), rf1=(0, -.14, .115, .60, .075), fin=(-.18, -.78, .08),
           rods=(.16, .40), can=[((2.10, .30), (1.88, .345), .075), ((2.08, .40), (1.90, .45), .060)],
           diff=dict(w=.58, z=(-1.84, -2.20), fins=(.17, .36, .54), lamp=.0), tips='round'),
    W=dict(edge=.50, post=(.36, -2.03), hw=.88,
           louv=((.30, 1.78, .10), (.33, 1.80, .085)), dome=[(0, 1.72, .30, .38, .026)],
           hoodcut=2.135, roofcut=dict(z=(-.56, .40), x=.50, seed=[(0, 0)]), vort=[(x, -.46) for x in (-.25, -.16, -.07, .07, .16, .25)], fin=(.34, -.54, .052),
           can=[((1.99, .215), (1.82, .245), .068)],
           diff=dict(w=.60, z=(-1.80, -2.09), fins=(.22, .40, .57), lamp=.0), tips='box'),
    X=dict(edge=.52, post=(.25, -1.99), hw=.95,
           louv=((.44, 1.72, .10), (.46, 1.80, .085)), dome=[(.46, 1.66, .17, .36, .026), (-.46, 1.66, .17, .36, .026)],
           hoodcut=None, roofcut=dict(seed=[(.4, 0)]), vort=[(s * x, -.32) for s in (1, -1) for x in (.24, .31, .38)], slats=(.125, .27, -.30, 8),
           rods=(.10, .26), can=[((2.12, .425), (1.90, .49), .075)],
           diff=dict(w=.66, z=(-1.94, -2.27), fins=(.24, .42, .60), lamp=.0), tips='box'),
    L=dict(edge=.68, post=(.52, -2.12), hw=.95,
           louv=((.395, 1.58, .070), (.405, 1.58, .065)), dome=[],
           hoodcut=None, roofcut=dict(z=(-.755, .32), x=.52, seed=[(0, 0), (.3, -.3), (-.3, -.3)]), vort=[(x, -.68) for x in (-.36, -.24, -.12, .12, .24, .36)], scoop=(0, .16, .115, .70, .085), ant=(0, -.60), slats=(.24, -.86, -1.66, 9), fin=(-.10, -.74, .085),
           can=[((1.93, .265), (1.68, .325), .075), ((1.95, .375), (1.71, .435), .068)],
           diff=dict(w=.60, z=(-2.02, -2.31), fins=(.24, .40, .56), lamp=None), tips='round'),
)

class Body:
    def __init__(s, i):
        s.i = i; s.c = CAR[i]; P = glbio.load_npz(f'{HERE}/rout/{i}.npz'); s.cfg = json.load(open(f'{M_}/cfg_{i}.json')); s.P = {k: q for k, q in P.items() if k.startswith('L0_') and not re.search(r'_(lens|lensr)$|^L0_.(y|in|st)_', k)}
        s.lamps = {k: q for k, q in P.items() if re.search(r'^L0_.*_(lens|lensr|head|brake|signal)$', k)}
        hard = {k: v for k, v in s.P.items() if not re.search(r'_(inner|gap|glass)$', k)}; s.K = list(hard); V = []; T = []; N = []; F = []; b = 0
        for n, k in enumerate(s.K): q = hard[k]; V.append(q['P']); N.append(q['N']); T.append(q['I'] + b); F.append(np.full(len(q['I']), n)); b += len(q['P'])
        s.V, s.N, s.T, s.F = (np.concatenate(v) for v in (V, N, T, F)); s.V = s.V.astype('f8'); s.b = BVHTree.FromPolygons(s.V.tolist(), s.T.tolist(), epsilon=0)
        s.bp = cast_bvh([v for k, v in s.P.items() if '_paint' in k]); s.all = cast_bvh(list(P[k] for k in P if k.startswith('L0_') and not re.match(r'L0_.(y|in|st)_', k)))
        s.z1, s.z0 = s.cfg['L']; s.H = s.cfg['H']; s.hub = s.cfg['hubs']; s.RA = s.cfg['RA']; s.W = s.cfg['W']; s.cloud = None
    def ray(s, o, d, b=None, dist=9):
        h = (b or s.b).ray_cast(Vector([float(x) for x in o]), Vector([float(x) for x in d]).normalized(), dist); return (None, None) if h[0] is None else (np.array(h[0]), np.array(h[1]) * (1 if np.dot(h[1], d) < 0 else -1))
    def hit(s, o, d, dist=9):
        """точка, гладкая нормаль и материал"""
        h = s.b.ray_cast(Vector([float(x) for x in o]), Vector([float(x) for x in d]).normalized(), dist)
        if h[0] is None: return None, None, None
        I = s.T[h[2]]; A, B, C = s.V[I]; p = np.array(h[0]); v0, v1, v2 = B - A, C - A, p - A; a, b_, c, d0, d1 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; dn = a * c - b_ * b_
        if abs(dn) < 1e-18: n = np.array(h[1])
        else: v = (c * d0 - b_ * d1) / dn; w = (a * d1 - b_ * d0) / dn; n = s.N[I[0]] * (1 - v - w) + s.N[I[1]] * v + s.N[I[2]] * w
        n = n / max(np.linalg.norm(n), 1e-9); f = np.array(h[1]); f = f if f @ d < 0 else -f; n = n if n @ f > .2 else f; return p, n, s.K[s.F[h[2]]].split('_')[-1]
    def top(s, x, z, b=None): return s.ray((x, 3, z), (0, -1, 0), b)
    def side(s, y, z, sg, b=None): return s.ray((sg * 3, y, z), (-sg, 0, 0), b)
    def Y(s, x, z, d=None): h, _ = s.top(x, z); return h[1] if h is not None else d
    def Yr(s, x, z, d=0.):
        """верх кузова без провалов в щели между панелями"""
        a = s.Y(x, z, -9); l, r = (max(s.Y(x, z + g * v, -9) for v in ((.008, .016, .026, .036) if s.i == 'C' else (.007, .014, .020))) for g in (1, -1)); m = min(l, r); return m if m > a + .008 and m > 0 else a if a > 0 else d
    def under(s, x, z): h, _ = s.ray((x, -.5, z), (0, 1, 0)); return None if h is None else h[1]
    def pts(s):
        """густое облако точек наружного кузова: по нему считаются обводы носа и порогов"""
        if s.cloud is None:
            q = dict(P=s.V, I=s.T); A, B, C = (s.V[s.T[:, k]] for k in range(3)); ar = np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2; o = [s.V]
            for k in np.nonzero(ar > 1e-4)[0]: n = int(min(22, math.sqrt(ar[k]) / .008 + 1)); u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, n + 1)); m = u + v <= 1; o.append(A[k] + np.outer(u[m], B[k] - A[k]) + np.outer(v[m], C[k] - A[k]))
            s.cloud = np.concatenate(o)
        return s.cloud
    def edge(s, half, n=61):
        """задняя кромка верха кузова, гладкая и симметричная: x, y, z"""
        xs = np.linspace(-half, half, n); Z = np.full(n, np.nan)
        for k, x in enumerate(xs):
            zs = np.arange(s.z0 - .02, s.z0 + .75, .006); Y = np.array([s.Y(x, z, -1) for z in zs]); w = 8
            for j in range(len(zs) - 2 * w):
                if Y[j] < s.H * .55: continue
                d = np.diff(Y[j:j + 2 * w]) / .006
                if d.max() < .9 and (Y[j + w] - Y[j]) / (.006 * w) < .42 and Y[j:j + 2 * w].min() > Y[j] - .014: Z[k] = zs[j]; break
        Z = np.nanmean([Z, Z[::-1]], axis=0); u = np.abs(xs) / half; ok = ~np.isnan(Z)
        for _ in range(4): # гладкая кривая, выбросы у фонарей в счёт не идут
            A = np.stack([u ** 0, u ** 2, u ** 4], 1); c = np.linalg.lstsq(A[ok], Z[ok], rcond=None)[0]; r = np.abs(A @ c - Z); ok = ~np.isnan(Z) & (r < max(.012, 2 * np.nanmedian(r)))
        Rw = np.where(np.isnan(Z), -9, Z); Z = smo(np.maximum(A @ c, np.minimum(Rw + .003, A @ c + (.004 if s.i == 'X' else .05))), 3, 'max'); return np.array([(x, s.Y(x, z + .004, s.H * .75), z) for x, z in zip(xs, Z)])
def cached(f):
    """обводы кузова считаются долго, а нужны многим деталям"""
    def g(B, *a): c = B.__dict__.setdefault('_c', {}); k = (f.__name__, a); c[k] = c.get(k) or (f(B, *a),); return c[k][0]
    return g
Body.edge = cached(Body.edge)
def smo(v, n=1, mode=None):
    v = np.array(v, 'f8')
    for _ in range(n):
        w = v.copy(); w[1:-1] = (v[:-2] + 2 * v[1:-1] + v[2:]) / 4; v = np.minimum(v, w) if mode == 'min' else np.maximum(v, w) if mode == 'max' else w
    return v
def fillnan(v): v = np.array(v, 'f8'); i = np.arange(len(v)); k = ~np.isnan(v); return np.interp(i, i[k], v[k]) if k.any() else v
def grid(P, sm=50, ref=(0, 1, 0), N=None):
    """сетка точек [строки][столбцы] -> поверхность, лицом к ref"""
    P = np.array(P, 'f8'); a, c = P.shape[:2]; T = tri([(i * c + j, i * c + j + 1, (i + 1) * c + j + 1, (i + 1) * c + j) for i in range(a - 1) for j in range(c - 1)]); V = P.reshape(-1, 3); f = (np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]) @ np.array(ref, 'f8')).sum(); T = T if f > 0 else T[:, ::-1]
    if N is not None: return dict(P=V.astype('f4'), N=np.array(N, 'f8').reshape(-1, 3).astype('f4'), I=T.astype('i4'))
    return smooth(V, T, sm)

# ---------- кирпичики
def foil_pts(ch, a, th=.10, cam=.10, n=14):
    """профиль перевёрнутого крыла: носок в нуле, хвост назад (-z) и вверх"""
    t = (1 - np.cos(np.linspace(0, math.pi, n))) / 2; y = 5 * th * (.2969 * np.sqrt(t) - .126 * t - .3516 * t ** 2 + .2843 * t ** 3 - .1036 * t ** 4); c = -cam * np.sin(math.pi * t) * (1 - .25 * t); up = np.c_[t, c + y]; dn = np.c_[t, c - y][1:-1][::-1]; p = np.r_[up, dn]; co, si = math.cos(a), math.sin(a); return np.c_[(p[:, 0] * si + p[:, 1] * co) * ch, -(p[:, 0] * co - p[:, 1] * si) * ch]
def wing(x0, x1, f, n=33, sm=40, flat=False):
    """крыло от x0 до x1: f(x) -> (y носка, z носка, хорда, угол, толщина, изгиб)"""
    S = []
    for x in np.linspace(x0, x1, n): y, z, ch, a, th, cam = f(x); S.append([(x, y + v, z + w) for v, w in foil_pts(ch, a, th, cam, 5 if flat else 14)])
    return loft(S, sm=sm)
def under_wing(f, x, t):
    """середина толщины крыла в доле хорды t: сюда входят стойки"""
    y, z, ch, a, th, cam = f(x); p = foil_pts(ch, a, th, cam); m = len(p) // 2; k = int(round((math.acos(1 - 2 * t) / math.pi) * 13)); return y + p[k, 0] * .5 + (p[(len(p) - k) % len(p), 0]) * .5, z + p[k, 1]
def slab(pts, x, t, bev=.003, lean=0):
    """пластина в плоскости yz: точки (z, y)"""
    p = np.array(pts, 'f8'); a = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - p[:, 1] * np.roll(p[:, 0], -1)); p = p if a > 0 else p[::-1]; n = len(p); y0 = p[:, 1].min(); X = lambda q: x + lean * (q[1] - y0); V = [(X(q) - t / 2, q[1], q[0]) for q in p] + [(X(q) + t / 2, q[1], q[0]) for q in p]; return poly(V, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], bev, 2, sm=30)
def rounded(p, r, k=4):
    p = np.array(p, 'f8'); o = []
    for i in range(len(p)):
        a, b, c = p[i - 1], p[i], p[(i + 1) % len(p)]; u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); rr = min(r, lu * .45, lv * .45); A, C = b + u / lu * rr, b + v / lv * rr
        for t in np.linspace(0, 1, k): o.append((1 - t) ** 2 * A + 2 * t * (1 - t) * b + t * t * C)
    return o
def pad(B, cx, cz, w, l, h=.005, p=4, sg=1, n=28):
    """подошва точно по поверхности: толщина h, края сходят в кузов на полмиллиметра"""
    R = []; an = np.linspace(0, TAU, n, endpoint=False)
    for r, hh in ((1., -.0008), (.985, h * .7), (.93, h), (.5, h), (0., h)):
        c = np.abs(np.cos(an)) ** (2 / p) * np.sign(np.cos(an)); s = np.abs(np.sin(an)) ** (2 / p) * np.sign(np.sin(an)); row = []
        for u, v in zip(c, s): x, z = cx + u * w * r, cz + v * l * r; row.append((x, B.Yr(x, z) + hh, z))
        R.append(row)
    mount([q for q in R[0]]); V = np.array(R); F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(4) for j in range(n)]; bot = np.array([[(p[0], B.Yr(p[0], p[2]) - .0006, p[2]) for p in ((cx + (v[0] - cx) * r, 0, cz + (v[2] - cz) * r) for v in V[0])] for r in (1., .6, .25)] + [[(cx, B.Yr(cx, cz) - .0006, cz)] * n]); P = np.r_[V.reshape(-1, 3), bot.reshape(-1, 3)]; F += [(5 * n + (j + 1) % n, 5 * n + j, j, (j + 1) % n) for j in range(n)] + [((5 + i) * n + j, (5 + i) * n + (j + 1) % n, (6 + i) * n + (j + 1) % n, (6 + i) * n + j) for i in range(3) for j in range(n)]; return poly(P, F, sm=35)
def bolts(L_, r=.006, h=.006): return merge([cyl(p, np.array(p) + np.array(n) * h, r, 6, r * .9, .0008) for p, n in L_])

# ---------- крылья и губы на корме
def tail_strip(B, half, hgt, ln, over, ends=.80, pw=1.7):
    """губа или утиный хвост: начинается с самой крышки багажника и растёт из неё, торец стоит на кромке"""
    E = B.edge(half, 97); S = []; n = len(E); top = []; ein = B.c.get('ein', .004); dx = half / (n - 1)
    for x, ye, ze in E:
        ze = ze + ein
        t = abs(x) / half; k = float(1 - ss(ends, 1., t)); lk = ln * (.45 + .55 * k); hh = hgt * (.10 + .90 * k); r = []; U = (0, .03, .12, .25, .40, .55, .70, .84, .94, 1.)
        for u in U: z = ze + lk * (1 - u); y = B.Yr(x, z, ye); y = y if u == 0 else max(y, B.Yr(x + dx, z, -1), B.Yr(x - dx, z, -1)); r.append([y + (-.0006 if u == 0 else .0025 + hh * u ** pw), z])
        top.append(max(q[0] for q in r)); y0 = max(B.Yr(x + v, ze + .004, -1) for v in (0, dx, -dx)); r += [[r[-1][0] + .002, ze - over * k], [r[-1][0] - .007, ze - over * k - .001], [y0 + hh * .45 + .001, ze - .001 * k], [y0 - .0006, ze + .004]]; S.append(r)
    S = np.array(S)
    for j in range(2, S.shape[1] - 1): S[:, j, 0] = np.maximum(smo(smo(S[:, j, 0], 14, 'max'), 4), S[:, j, 0]) if j < 10 else smo(S[:, j, 0], 2)
    low = [[(min(max(B.Yr(E[k][0] + d, z_) for d in (0, dx, -dx)) - .0006, np.interp(z_, S[k, :10, 1][::-1], S[k, :10, 0][::-1]) - .0008), z_) for z_ in (S[k, 0, 1] + (S[k, -1, 1] - S[k, 0, 1]) * np.linspace(.97, .03, 11))] for k in range(n)] # изнанка повторяет крышку
    mount([(E[k][0], S[k, 0, 0], S[k, 0, 1]) for k in range(1, n - 1)] + [(E[k][0], S[k, -1, 0], S[k, -1, 1]) for k in range(1, n - 1)])
    return loft([[(E[k][0], y, z) for y, z in [*S[k], *low[k]]] for k in range(n)], sm=44)
def spoilers(B, want):
    o = {}; c = B.c; hl = c['edge']; hw = c['hw']; xp, zp = c['post']; E = B.edge(hl); me = len(E) // 2; ye, ze = E[me][1], E[me][2]; yp = B.Y(xp, zp); ymax = max(E[:, 1].max(), yp); zt = B.z0
    if want('sp2'): o['sp2'] = dict(k=tail_strip(B, hl, .024, .095 if B.i != 'X' else .052, .014))
    if want('sp3'): o['sp3'] = dict(k=tail_strip(B, hl, .060 if B.i != 'X' else .045, dict(X=.062, W=.105).get(B.i, .20 if B.i != 'L' else .165), .030, .84, 2.1))
    def post(f, x, t0, t1, zb, l0, th=.014, sweep=0, x1=None):
        """стойка: снизу стоит на подошве, сверху входит в крыло"""
        yt0, zt0 = under_wing(f, x, t0); yt1, zt1 = under_wing(f, x, t1); a, b = zb + l0 / 2, zb - l0 / 2; bot = [(z, max(B.Yr(x + d, z) for d in (-th / 2, 0, th / 2)) + .0032) for z in np.linspace(b, a, 5)]; mid = lambda p, q, s: ((p[0] + q[0]) / 2 + s, (p[1] + q[1]) / 2)
        pts = [*bot, mid(bot[-1], (zt0, yt0), sweep), (zt0, yt0), (zt1, yt1), mid(bot[0], (zt1, yt1), sweep)]; return [slab(rounded(pts, .010, 3), x, th, .0035), pad(B, x, zb, th * 1.6 + .012, l0 / 2 + .020)]
    def put(n, w, posts, ends=(), **ex):
        g = collections.defaultdict(list); g['k'] += w + list(ends); [g['gloss'].extend(p) for p in posts]; [g[a].extend(b) for a, b in ex.items()]; o[n] = {k: merge(v) for k, v in g.items() if v}
    def tip(f, x, h0, h1, fr=.02, bk=.02, rk=.35, t=.009, r=.018):
        """торец крыла: повторяет хорду, передняя кромка скошена"""
        y, z, ch, a, _, _ = f(x); zb = z - ch * math.cos(a); yb = y + ch * math.sin(a); return slab(rounded([(z + fr, y - h0 * .35), (z + fr * .4, y + h1 * .35), (z - ch * rk, max(y, yb) + h1 * .8), (zb - bk, yb + h1), (zb - bk, yb - h0 * .25), (z - ch * .62, y - h0), (z - ch * .15, y - h0 * .9)], r), x, t, .0025)
    B2 = lambda x, w: abs(x) / w
    Z = ze - .02 # хвост крыла чуть за кромкой кормы, носок впереди на хорду
    if want('sp4'): # низкое крыло повторяет изгиб кормы
        w = min(hw * .93, .86); f = lambda x: (ymax + .085 - .018 * B2(x, w) ** 2, Z + .185 - .05 * B2(x, w) ** 2, .185 * (1 - .22 * B2(x, w) ** 2), .08, .10, .08); put('sp4', [wing(-w, w, f)], [post(f, s * xp, .22, .62, zp, .13) for s in (1, -1)], [tip(f, s * w, .012, .030, .008, .012, .5, .008, .010) for s in (1, -1)])
    def big(n, h, ch, a, dz=.0, st=(.18, .60), swan=0, e=(.07, .055), extra=None, w=hw):
        f = lambda x: (ymax + h + .012 * B2(x, w) ** 2, Z + ch + dz - .045 * B2(x, w) ** 2, ch * (1 - .12 * B2(x, w) ** 3), a * (1 - .35 * B2(x, w) ** 2), .10, .10); bl = []
        for s in (1, -1): y, z, c_, a_, _, _ = f(s * w); bl += [((s * (w + .0035), y + c_ * t * math.sin(a_) + .004, z - c_ * t * math.cos(a_)), (s, 0, 0)) for t in (.30, .72)]
        put(n, [wing(-w, w, f)] + (extra(f) if extra else []), [post(f, s * xp, *st, zp + .035, .17, .016, -.015) for s in (1, -1)] if not swan else [], [tip(f, s * w, *e) for s in (1, -1)], chrome=[bolts(bl, .0065, .004)]); return f
    if want('sp5'): big('sp5', .235, .255, .13)
    if want('sp6'): # лебединая шея: стойки обходят крыло спереди и держат его сверху
        h = .265; ch = .265; f = big('sp6', h, ch, .13, swan=1); g = []
        for s in (1, -1):
            x = s * xp; y, z, c_, a_, _, _ = f(x); zb = max(zp + .13, z + .075); q0 = B.Y(x, zb) + .003; pts = [(zb + .075, B.Y(x, zb + .075) + .003), (zb + .055, q0 + (y - q0) * .55), (z + .052, y + .030), (z - .01, y + .056), (z - c_ * .42, y + .052 + c_ * .42 * a_), (z - c_ * .52, y + .030 + c_ * .5 * a_), (z - c_ * .50, y + .002 + c_ * .5 * a_ - .012), (z - c_ * .20, y - .012), (z + .004, y + .026), (z + .012, y - .02), (zb - .035, q0 + (y - q0) * .40), (zb - .075, B.Y(x, zb - .075) + .003), (zb, B.Y(x, zb) + .003)]; g += [slab(rounded(pts, .016), x, .016, .0035), pad(B, x, zb, .036, .10)]
        o['sp6']['gloss'] = merge(g)
    if want('sp7'): # второй ряд висит на тех же торцах, над задней кромкой первого
        def ex(f): g = lambda x: (f(x)[0] + .078 + .02, f(x)[1] - .175, .135, .38, .10, .10); return [wing(-hw, hw, g)]
        big('sp7', .20, .225, .10, e=(.055, .155), extra=ex)
    if want('sp10'): # LaFerrari FXX K: два плавника на крыльях и по крылышку внутрь от каждого
        x1, x2, zf = .70, .43, -1.90; g = []; k_ = []
        for s in (1, -1):
            zz = np.linspace(zf + .10, zf - .26, 9); yb = [B.Y(s * x1, z) + .003 for z in zz]; yt = B.Y(s * x1, zf) + .215; ytop = [L(yb[0] + .02, yt, float(ss(0, 1, t)) ** .8) for t in np.linspace(0, 1, 9)]; g.append(slab([*zip(zz, yb), *list(zip(zz - np.linspace(0, .055, 9), ytop))[::-1]], s * x1, .013, .003)); g.append(pad(B, s * x1, (zz[0] + zz[-1]) / 2, .026, .20))
            f = lambda x: (yt - .035 - .02 * (x1 - abs(x)) / (x1 - x2), zf - .085, .165 * (1 - .25 * (x1 - abs(x)) / (x1 - x2)), .16, .10, .10); k_.append(wing(*sorted((s * x2, s * x1)), f, 15)); k_.append(tip(f, s * x2, .035, .03, .008, .008, .5, .008, .010))
        o['sp10'] = dict(k=merge(k_), gloss=merge(g))
    if want('sp11'): # плавник от крыши до крыла
        def ex(f):
            z1 = ze + .16; z0_ = -1.71; zz = np.linspace(z0_, z1, 23); yb = np.array([max(B.Y(0, z) or 0, (lambda h: h[0][1] if h[0] is not None else 0)(B.ray((0, 3, z), (0, -1, 0), B.all))) for z in zz]); y1 = f(0)[0] + .004; t = np.linspace(0, 1, 23); yt = np.maximum(yb + .012, L(yb[0] + .012, y1, ss(0, .82, t))); mount([(0, y - .0006, z) for y, z in zip(yb[1:-1], zz[1:-1])]); return [slab([*zip(zz, yb - .0008), *list(zip(zz, yt))[::-1]], 0, .012, .003)]
        big('sp11', .20, .235, .12, extra=ex)
    if want('sp12'): # чайка
        w = min(hw * .95, .90); f = lambda x: (ymax + .075 + .085 * B2(x, w) ** 2.2, Z + .20 - .09 * B2(x, w) ** 2, .20 * (1 - .42 * B2(x, w) ** 2), .10, .10, .09); put('sp12', [wing(-w, w, f)], [post(f, s * xp * .8, .25, .65, zp, .13) for s in (1, -1)])
    if want('sp13'): # дрифт: крыло на трубках
        w = hw; f = lambda x: (ymax + .285, Z + .27, .30, .20, .10, .10); g = []; k_ = []
        for s in (1, -1):
            for zb, t in ((zp + .13, .22), (zp - .04, .60)): x = s * xp; yb = B.Yr(x, zb) + .0120; yt, zt_ = under_wing(f, x, t); g.append(tube([(x, yb, zb), (x, (yb + yt) / 2, (zb + zt_) / 2 + .003), (x, yt, zt_)], .0100, 12)); k_.append(pad(B, x, zb, .026, .026, .012, 2.2))
        put('sp13', [wing(-w, w, f)], [k_], [tip(f, s * w, .075, .075) for s in (1, -1)], chrome=g)
    if want('sp14'): # Countach: плоская стрела на двух стойках, концы загнуты вниз и стоят на крыльях
        w = .985; f = lambda x: (ymax + .150 + .035 * B2(x, w), Z + .40 - .20 * B2(x, w), .265 - .005 * B2(x, w), .115, .070, .025); xs = [-w, -.30, 0, .30, w]; S = []
        for x in xs: y, z, ch, a, th, cam = f(x); S.append([(x, y + v, z + q) for v, q in foil_pts(ch, a, th, cam, 6)])
        en = []
        for s in (1, -1): y, z, ch, a, _, _ = f(w); en.append(slab(rounded([(z + .012, y + .012), (z - ch * .5, y + .030), (z - ch - .012, y + .050), (z - ch - .012, y - .012), (z - ch * .75, y - .058), (z - .02, y - .035)], .012), s * w, .012, .003, 0))
        put('sp14', [loft(S, sm=24)], [post(f, s * .58, .25, .80, zp + .10, .19, .020, -.004) for s in (1, -1)], en)
    if want('sp15'): # выдвижное: крыло вырезано по линии кормы и поднято на двух штоках, под ним ниша
        w = dict(W=.50, X=.56, L=.66, G=.68).get(B.i, .6); E2 = B.edge(w); h = dict(W=.150, X=.125, L=.125, G=.125).get(B.i, .13); ch = dict(W=.30, X=.215, L=.225, G=.20).get(B.i, .2); fy = lambda x: np.interp(x, E2[:, 0], smo(E2[:, 1], 6)); fz = lambda x: np.interp(x, E2[:, 0], E2[:, 2])
        f = lambda x: (fy(x) + h, fz(x) + ch - .012, ch * (1 - .10 * B2(x, w) ** 4), .10, .085, .055); pn = 'paint2' if B.i == 'W' else 'paint1'; g = collections.defaultdict(list); wb = dict(X=.335, G=.300).get(B.i, w * .955); xr = dict(X=.24, G=.25).get(B.i, w * .52); zr = fz(xr) + ch * (.60 if B.i != 'X' else .48)
        S = [[(x, max(B.Yr(x + v, z) for v in (0, .02, -.02)) + .0022 if 0 < j < 8 and 0 < k < 24 else B.Yr(x, z) - .0006, z) for j, z in enumerate(np.linspace(fz(x) + (.135 if B.i == 'G' else .020), fz(x) + ch * (.70 if B.i == 'X' else .93), 9))] for k, x in enumerate(np.linspace(-wb, wb, 25))]; g['gloss'].append(grid(S)); mount([S[0][j] for j in range(9)] + [S[k][0] for k in range(25)] + [S[k][-1] for k in range(25)])
        for s in (1, -1):
            x = s * xr; yb = B.Y(x, zr); yt, zt_ = under_wing(f, x, .40); g['gloss'] += [pad(B, x, zr, .034, .060, .009), cyl((x, yb + .004, zr), (x, L(yb, yt, .55), L(zr, zt_, .55)), .0135, 20, .0120, .0015)]; g['chrome'].append(cyl((x, L(yb, yt, .5), L(zr, zt_, .5)), (x, yt, zt_), .0082, 18))
            y, z, c_, a_, _, _ = f(s * w); g['k'].append(tip(f, s * w, .014, .012, .004, .004, .5, .007, .008))
        g[pn].append(wing(-w, w, f)); g['k'].append(wing(-w * .99, w * .99, lambda x: (f(x)[0] + ch * .985 * math.sin(.10) + .001, f(x)[1] - ch * .965 * math.cos(.10), .030, .75, .10, 0), 25)); o['sp15'] = {k: merge(v) for k, v in g.items()}
    return o

# ---------- пластина под кромкой кузова: губа спереди и пороги
def ledge(B, P, N, yt, out, th=.012, inset=.055, curl=None, band=None):
    """P: точки нижней кромки (x, z), N: наружу, yt: верх пластины, out: вылет. Валик у кузова закрывает щель; band: накладка вверх по борту"""
    def side(p, e, y, bh):
        H = [y + .0045 + bh * v for v in (.05, .11, .18, .26, .36, .50, .68, .84, .95, 1.)]; F = [(lambda h: None if h is None else (h - np.array([p[0], 0, p[1]]))[[0, 2]] @ np.array(e))(B.ray((p[0] + e[0] * .4, h_, p[1] + e[1] * .4), (-e[0], 0, -e[1]), None, .6)[0]) for h_ in H]; ls = next((v for v in F if v is not None and v > -.08), -.004); return H, [(ls := (ls if v is None or v < -.08 else v)) for v in F]
    FF = None if band is None else [side(p, e, y, b_) for p, e, y, b_ in zip(P, N, yt, band)]
    S = []; C = []; n = len(P); curl = np.zeros(n) if curl is None else curl; mt = []
    for k, (p, e, y, o_, c) in enumerate(zip(P, N, yt, out, curl)):
        q = lambda s, h: (p[0] + e[0] * s, h, p[1] + e[1] * s); f = min(.022, o_ * .6); t = None
        for s_ in (.004, .007, .010, .014, .019, .025, .032, .040, .048): # где пластина касается низа кузова
            v = B.under(p[0] - e[0] * s_, p[1] - e[1] * s_)
            if v is not None and v < y + (.012 if s_ < .02 else .03): t = (s_, v); break
        tail = [q(-t[0], t[1] + .0003), q(-t[0] - .0025, min(t[1], y) - .0004), q(-t[0] - .004, y - .0008), q(-max(inset, t[0] + .006), y - .0008)] if t else [q(-.008, y + .0004), q(-.010, y - .0004), q(-.012, y - .0008), q(-inset, y - .0008)]; mt += [q(-t[0], t[1])] if t and 2 < k < n - 3 else []
        lid = lambda s, h: min([h] + [v - .0004 for v in (B.under(p[0] + e[0] * s, p[1] + e[1] * s),) if v is not None and v < h + .03])
        low = [q(-inset, y - th), q(max(o_ * .80, .001), y - th + c * .45), q(o_, y - th * .55 + c), q(o_ - .0015, y - th * .15 + c), q(max(o_ - .006, f), y + c * .9), q(f, lid(f, y + c * .10)), q(min(.004, f * .3), lid(min(.004, f * .3), max(y, t[1] if t and t[0] < .011 else y) + (.0015 if B.i == 'C' else .0045)))]
        if band is None: S.append(low + tail); continue
        H = FF[k][0]; nb_ = [FF[max(0, k - 1)][1], FF[k][1], FF[min(n - 1, k + 1)][1]]; F = [v if abs(v - m_) < .009 else m_ for v, m_ in zip(FF[k][1], np.median(nb_, 0))]; Fm = [min(v, u + .02) for v, u in zip(np.max(nb_, 0), F)]; E = [max(Fm[max(0, j - 1):j + 2]) if j < 8 else F[j] for j in range(10)]
        S.append(low + [q(v + (.0066 if j < 7 else .0050 if j == 7 else .0028 if j == 8 else -.0004), h_) for j, (v, h_) in enumerate(zip(E, H))]); mt.append(q(F[-1], H[-1])); C.append([q(v - .0004, h_) for v, h_ in list(zip(F, H))[-2::-1]] + tail)
    if band is not None: # изнанки нет, торцы закрыты только снаружи кузова
        mount(mt); m = len(S[0]); V = np.concatenate(S); g = [grid(S, 30, (0, 0, 0))]; Fc = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)]; g = [poly(V, Fc, sm=30)]
        for k in (0, n - 1): e = S[k] + C[k]; g.append(poly(e, [tuple(range(len(e)))], fix=False)); g.append(poly(e, [tuple(range(len(e)))[::-1]], fix=False))
        return merge(g)
    mount(mt); return loft(S, sm=30)
@cached
def front(B, n=65):
    """нижний обвод носа, если смотреть снизу: гладкая выпуклая линия, низ кузова у неё"""
    c = B.c; zc = B.hub[0][1] + B.RA[0] + .062; A = B.pts(); A = A[(A[:, 2] > zc - .02) & (A[:, 1] < .42)]; low = []
    lo = {}
    for x in np.arange(-1.12, 1.121, .02): # нижняя точка кузова у самой передней кромки по каждой полосе
        m = np.abs(A[:, 0] - x) < .013; q = A[m]
        if len(q) < 4: continue
        yb = q[:, 1].min() if B.i != 'C' else q[q[:, 2] > 2.09 - .5 * max(0, abs(x) - .62), 1].min(initial=9)
        if yb > 1: continue
        r = q[q[:, 1] < yb + (.02 if B.i == 'C' else .05)]; low.append((x, r[:, 2].max())); lo[round(x, 2)] = yb
    p = [(x, z) for x, z in low if z > zc]; p = sorted(p + [(-x, z) for x, z in p]); xm = max(x for x, z in p); p = [(-xm, zc)] + p + [(xm, zc)]; h = []
    for q in p:
        while len(h) > 1 and (h[-1][0] - h[-2][0]) * (q[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (q[0] - h[-2][0]) >= 0: h.pop()
        h.append(q)
    h = np.array(h); l = np.r_[0, np.cumsum(np.hypot(*np.diff(h, axis=0).T))]; t = np.linspace(0, l[-1], n); q = np.c_[np.interp(t, l, h[:, 0]), np.interp(t, l, h[:, 1])]
    for _ in range(4): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    q = (q + q[::-1] * [-1, 1]) / 2; d = np.gradient(q, axis=0); N = np.c_[-d[:, 1], d[:, 0]]; N /= np.linalg.norm(N, axis=1, keepdims=True); N *= np.sign(N[:, 1:2] + 1e-9); yl = []
    for p, e in zip(q, N): # низ кузова в полосе от кромки на 6 см внутрь
        v = [y for s in (.0, .004, .008, .012, .016, .022, .03, .038, .046, .054) for y in (B.under(p[0] - e[0] * s, p[1] - e[1] * s),) if y is not None and y < .36]; yl.append(min(v) if v else np.nan)
    yl = fillnan(yl); yl = np.minimum(yl, yl[::-1]); yl = np.min([yl[np.clip(np.arange(n) + d, 0, n - 1)] for d in range(-7, 8)], 0) if B.i == 'C' else yl # у Corvette низ бампера с зубцами, губа идёт ровно под ними
    lim = np.median(yl) + .16; yl = np.minimum(yl, lim); yt = smo(np.minimum.reduce([yl, np.r_[yl[1:], yl[-1]], np.r_[yl[0], yl[:-1]]]), 6, 'min'); yt = np.maximum(np.minimum(smo(yt, 3), yl) - .0012, .0893); s = np.linspace(-1, 1, n); return q, N, yl, yt, s, np.abs(s)
def lips(B, want):
    o = {}; q, N, yl, yt, s, u = front(B); n = len(q); lat = 1 - np.abs(N[:, 1]) # 0 спереди, 1 сбоку
    def plate(cen, sid, th=.012, curl=None): return ledge(B, q, N, yt, (L(cen, sid, ss(.25, .85, lat))) * (.10 + .90 * (1 - ss(.93, 1., u))), th, curl=curl), L(cen, sid, ss(.25, .85, lat)) * (.10 + .90 * (1 - ss(.93, 1., u)))
    def fence(O_, u0, u1, h, t=.0075):
        """вертикальный торец на краю пластины, вдоль борта"""
        g = []
        for sg in (1, -1):
            S = []
            for v in np.linspace(u0, u1, 15): k = (sg * v + 1) / 2 * (n - 1); a = int(min(k, n - 2)); f = k - a; I = lambda A: A[a] * (1 - f) + A[a + 1] * f; p, e, y, w = I(q), I(N), I(yt), I(O_); e = e / np.linalg.norm(e); r = (v - u0) / (u1 - u0); hh = h * r ** 1.25 + .003; S.append([(p[0] + e[0] * d, y - .006 + b, p[1] + e[1] * d) for d, b in ((w - .003, 0), (w + t - .003, 0), (w + t + .004, hh), (w + .004, hh))])
            g.append(loft(S, sm=28))
        return g
    if want('sl1'): o['sl1'] = dict(k=plate(.026, .014, .011)[0])
    if want('sl2'): A, O = plate(.050, .026, curl=.010 * ss(.45, .9, u)); o['sl2'] = dict(k=merge([A, *fence(O, .66, .925, .062)]))
    if want('sl3'):
        A, O = plate(.082, .030); rd = []; fx = []
        for x in [v * s_ for v in B.c.get('rods', ()) for s_ in (1, -1)]:
            k = int(np.argmin(np.abs(q[:, 0] - x))); p, e = q[k], N[k]; a = np.array((p[0] + e[0] * O[k] * .66, yt[k] + .002, p[1] + e[1] * O[k] * .66)); best = None
            for dy in np.arange(.10, .42, .01): # тяга держится за сплошную краску прямо над пластиной
                h, nn, m = B.hit((p[0] + e[0] * .5, yt[k] + dy, p[1] + e[1] * .5), (-e[0], 0, -e[1]))
                if h is not None and m.startswith('paint') and (h[2] - p[1]) > -.10 and abs(nn[1]) < .75:
                    pr = (h - (p[0], 0, p[1]))[[0, 2]] @ e
                    if best and (pr < best[2] + .0004 or dy > best[3] + .05): break
                    best = (h, nn, pr, best[3] if best else dy)
                elif best: break
            if best: h, nn = best[:2]; d = (h - a) / np.linalg.norm(h - a); rd.append(cyl(a, h + nn * .0052, .0040, 12)); fx += [cyl(a - (0, .002, 0), a + (0, .009, 0), .0105, 14, .0085, .001), cyl(h + nn * .0006, h + nn * .0062, .0072, 14, .0062, .001)]; mount([h])
        o['sl3'] = {a: b for a, b in dict(k=merge([A, *fence(O, .68, .925, .072)]), chrome=merge(rd), gloss=merge(fx)).items() if b is not None}
    def canard(sg, a, b, w):
        """клык: плоскость растёт из борта, корень лежит точно на краске"""
        S = []; m = 17; R = []
        for t in np.linspace(0, 1, m):
            z = L(a[0], b[0], t); y = L(a[1], b[1], t ** 1.25); h, nn, mt = B.hit((sg * 2.2, y, z + .55 * (1 - t)), (-sg * 1.6, 0, -.55 * (1 - t) * .9)); R.append(None if h is None else (h, nn))
        if any(r is None for r in R): return None
        H = np.array([r[0] for r in R]); NN = np.array([r[1] for r in R])
        for k in range(m):
            t = k / (m - 1); h = H[k]; e = np.array([NN[k][0], 0, NN[k][2]]); e = e / max(np.linalg.norm(e), 1e-6); up = np.array([0, 1, 0]); ww = w * (math.sin(math.pi * min(1, .06 + t * .72)) ** .8); tl = .0030; c = .50 * ww; S.append([h - e * .0006 - up * tl, h + e * ww * .6 - up * tl * .9 + up * c * .35, h + e * ww + up * (c - tl * .5), h + e * ww + up * (c + tl * .3), h + e * ww * .6 + up * (tl * .9 + c * .35), h - e * .0006 + up * tl])
        mount(H[1:-1]); return loft(S, sm=30)
    if want('sl4'):
        A, O = plate(.040, .020, curl=.006 * ss(.45, .9, u)); C_ = [canard(sg, *v) for sg in (1, -1) for v in B.c['can']]; o['sl4'] = dict(k=merge([A, *[v for v in C_ if v is not None]]))
    if want('sl5'): # второй ярус стоит на рёбрах над первым
        A, O = plate(.090, .034); O2 = O * .74; g = []; U = []; h2 = .036
        for k in range(n):
            if u[k] > .80: continue
            p, e = q[k], N[k]; f = float(1 - ss(.66, .80, u[k])); y = yt[k] + h2; F = [((h - (p[0], 0, p[1]))[[0, 2]] @ e) for h in (B.ray((p[0] + e[0] * .4, y + v, p[1] + e[1] * .4), (-e[0], 0, -e[1]), None, .5)[0] for v in (-.004, .004, .013)) if h is not None]; i0 = max([.018] + [v + .002 for v in F]); a = np.array([i0, L(i0 + .001, max(O2[k], i0 + .004), f), L(i0 + .0015, max(O2[k] + .002, i0 + .006), f), L(i0 + .001, max(O2[k] - .003, i0 + .003), f), i0]); U.append([(p[0] + e[0] * d, y + b, p[1] + e[1] * d) for d, b in zip(a, (0, 0, .004, .0085, .0085))])
        for v in (.12, .36, .60):
            for sg in (1, -1): k = int(round((sg * v + 1) / 2 * (n - 1))); p, e = q[k], N[k]; g.append(xf(slab(rounded([(.024, -.002), (O2[k] - .010, -.002), (O2[k] - .016, h2 + .004), (.024, h2 + .004)], .004, 2), 0, .007, .0015), rot('y', math.atan2(e[0], e[1])), (p[0], yt[k], p[1])))
        o['sl5'] = dict(k=merge([A, loft(U, sm=30)]), gloss=merge(g))
    return o
@cached
def sill(B, n=41):
    """нижний обвод порога между арками: x кромки и низ кузова"""
    (xf_, zf), _, (xr, zr), _ = B.hub; a, b = zr + B.RA[1] + .100, zf - B.RA[0] - .100; Z = np.linspace(a, b, n); A = B.pts(); A = A[(A[:, 1] < .40) & (A[:, 2] > a - .02) & (A[:, 2] < b + .02) & (np.abs(A[:, 0]) > .70)]; X = []; Y = []
    for z in Z:
        r = []
        for sg in (1, -1): q = A[(np.abs(A[:, 2] - z) < .02) & (A[:, 0] * sg > 0)]; y = np.percentile(q[:, 1], .5); r.append((np.abs(q[q[:, 1] < y + .012, 0]).max(), y))
        X.append(min(v[0] for v in r)); Y.append(min(np.abs(A[(np.abs(A[:, 2] - z) < .02) & (A[:, 0] * sg > 0) & (A[:, 1] < .36), 0]).max() for sg in (1, -1)))
    X = smo(np.array(X), 4); Yl = []
    for z, x in zip(Z, X): v = [y for sg in (1, -1) for s in (.0, .004, .010, .016, .024, .032, .04, .05) for y in (B.under(sg * (x - s), z),) if y is not None and y < .36]; Yl.append(min(v) if v else np.nan)
    Yl = fillnan(Yl); yt = smo(np.minimum.reduce([Yl, np.r_[Yl[1:], Yl[-1]], np.r_[Yl[0], Yl[:-1]]]), 8, 'min'); return Z, X, smo(np.maximum(np.array(Y) - X, 0), 6), np.maximum(np.minimum(smo(yt, 3), Yl) - .0012, .0893)
def skirts(B, want):
    o = {}; Z, X, wide, yt = sill(B); n = len(Z); t = np.linspace(0, 1, n); a, b = Z[0], Z[-1]
    def blade(out, curl=None, rear=.0, band=None):
        r = []; O = (np.maximum(out, np.minimum(wide, .13) * .80 + out * .55) + rear * (1 - ss(0, .45, t))) * (.12 + .88 * ss(0, .06, t) * (1 - ss(.90, 1, t)))
        for sg in (1, -1): r.append(ledge(B, [(sg * x, z) for x, z in zip(X, Z)], [(sg, 0)] * n, yt, O, .011, .05, curl, None if band is None else band * (.44 if B.i == 'W' else 1.) * (.45 + .55 * ss(0, .08, t) * (1 - ss(.92, 1, t)))))
        return r, O
    if want('sk1'): o['sk1'] = dict(k=merge(blade(.024)[0]))
    if want('sk2'): o['sk2'] = dict(k=merge(blade(.052, .014 * ss(0, .2, t) * (1 - ss(.75, 1, t)), .012, .070)[0]))
    if want('sk3'): # плавник растёт из лезвия перед задним колесом, стоит чуть в стороне от борта
        A, O = blade(.044, None, .016, .050); g = []
        for sg in (1, -1):
            S = []
            for z in np.linspace(a + .085, a + .40, 13): r = (z - a - .085) / .315; x = np.interp(z, Z, X) + np.interp(z, Z, O) - .010; y = np.interp(z, Z, yt); h = .105 * (1 - r) ** 1.5 + .002; S.append([(sg * (x - .004), y - .004, z), (sg * (x + .005), y - .004, z), (sg * (x + .005 + h * .10), y + h, z - h * .55), (sg * (x - .003 + h * .10), y + h, z - h * .55)])
            g.append(loft(S, sm=28))
        o['sk3'] = dict(k=merge([*A, *g]))
    if want('sk4'): # рёбра: длинные, низкие, чуть развёрнуты
        A, O = blade(.056, None, .010, .050); g = []
        for sg in (1, -1):
            for v in np.linspace(.14, .86, 6): zc = L(a, b, v); x = np.interp(zc, Z, X); w = np.interp(zc, Z, O); y = np.interp(zc, Z, yt); q = slab(rounded([(.052, -.004), (.030, .012), (-.040, .030), (-.052, .026), (-.052, -.004)], .006, 3), 0, .0065, .0015); g.append(xf(q, rot('y', sg * .20), (sg * (x + w * .60), y, zc)))
        o['sk4'] = dict(k=merge([*A, *g]))
    return o

# ---------- диффузор: поддон по нижней огибающей штатного, рёбра растут из поддона
def diffs(B, want):
    o = {}; c = B.c['diff']; w = c['w']; za, zb = c['z']; A = B.pts(); A = A[(np.abs(A[:, 0]) < w + .02) & (A[:, 1] < .5) & (A[:, 2] < za + .05)]; zz = np.linspace(za, zb, 16); y = np.array([A[(A[:, 2] < z + .022) & (A[:, 2] > z - .022), 1].min(initial=.5) for z in zz])
    y[0] = min(y[0], B.cfg['floor'] - .004); h_ = []
    for q in zip(-zz, y): # нижняя выпуклая огибающая: рёбра штатного диффузора остаются внутри
        while len(h_) > 1 and (h_[-1][0] - h_[-2][0]) * (q[1] - h_[-2][1]) - (h_[-1][1] - h_[-2][1]) * (q[0] - h_[-2][0]) <= 0: h_.pop()
        h_.append(q)
    y = np.interp(-zz, *np.array(h_).T); y = np.minimum(y, smo(y, 6)); y = np.maximum(y - .0015, .094); prof = lambda z: np.interp(-z, -zz, y); ye = y[-1]
    def tray(out=.0): # сверху закрыт до самого кузова: щели между поддоном и бампером нет. Под насадками выхлопа в кромке вырез
        S = []; n_ = int((zz > zb + .050).sum()); cut = getattr(B, 'notch', None); X_ = [(x, zb) for x in np.linspace(-w, w, 57)]
        if cut: X_ = cut(X_, lambda z: float(prof(z)), za, zb, w)
        for x, z1 in X_:
            zz_ = np.linspace(za, z1, 16) if z1 != zb else zz; y_ = prof(zz_) if z1 != zb else y; ye_ = y_[-1]
            U_ = lambda z: min([v for v in (B.under(x + d, z) for d in (0, .008, -.008)) if v is not None] or [None], key=lambda v: 9 if v is None else v); yu = U_(z1 + .034); ok = yu is not None and yu < ye_ + .045; yu = yu + .0003 if ok else ye_ + .004; mid = []
            for d in (.009, .018, .026): v = U_(z1 + d); mid.append((x, max(min(L(ye_ + .003, yu, d / .034), (v if v is not None else 9) - .0010), prof(z1 + d) - .0012), z1 + d))
            r = [(x, v - .0095, z) for z, v in zip(zz_, y_)]; e = z1 - (out if z1 == zb else 0); S.append([*r, (x, ye_ - .004, e), (x, ye_ + .001, e - .001), (x, ye_ + .001, e + .004), *mid, (x, yu, z1 + .034), (x, min(yu, prof(z1 + .037)) - .0012, z1 + .037), *[(x, v - .0015, z) for z, v in ([q for q in list(zip(zz, y))[::-1] if q[0] > zb + .050] if z1 == zb else list(zip(np.linspace(za, z1 + .045, n_), prof(np.linspace(za, z1 + .045, n_))))[::-1])]])
            if ok and abs(x) < w * .95 and abs((B.under(x, z1 + .034) or 9) - yu) < .0015: mount([(x, yu, z1 + .034)])
        return loft(S, sm=24)
    def fins(xs, dep, out, t=.009, up=.0):
        g = []
        if getattr(B, 'spread', None): xs = B.spread(xs, max(.080, ye - dep) - .006, ye + up + .004, w) # рёбра расступаются перед насадками выхлопа
        for x in xs:
            zs = np.linspace(za - .10, zb - .002, 13); top = [(z, prof(z) - .006) for z in zs]; yb_ = lambda r: max(.080, L(prof(za - .10) - .012, prof(zb) - dep, r)); g.append(slab(rounded([*top, (zb - out * .55, ye + up), (zb - out, ye - .012 + up), (zb - out - .012, max(.082, ye - dep * .55)), (zb - out * .55, yb_(1.)), (L(za, zb, .55), max(.080, prof(L(za, zb, .55)) - dep * .80)), (za - .10, prof(za - .10) - .010)], .010, 3), x, t, .002))
        return g
    F = c['fins']; d = min(.115, ye - .083); d = max(d, .045); sym = lambda v: [s * x for x in v for s in ((1, -1) if x else (1,))]; T0 = tray() if any(want(f'df{k}') for k in (1, 2, 3, 4)) else None; KEEP = list(MNT)
    if want('df1'): o['df1'] = dict(k=merge([T0, *fins(sym((0, F[1])), d, .040)]))
    if want('df2'): o['df2'] = dict(k=merge([T0, *fins(sym((0, *F[1:])) if len(F) > 2 else sym(F), d, .055)]))
    if want('df3'): o['df3'] = dict(k=merge([tray(.030), *fins(sym((0, F[0], F[1])), d, .095), *fins(sym((w - .008,)), d, .100, .011, .004)]))
    if want('df4') and c['lamp'] is not None: # дождевой фонарь под кромкой поддона, рёбра по бокам
        zl = zb - .016; yl_ = ye - .030; o['df4'] = dict(k=merge([T0, *fins(sym(F[-2:]), d, .055)]), gloss=box((0, yl_, zl), (.150, .044, .036), .007, 2), brake=merge([box((x, yl_ + v, zl - .0190), (.0185, .0125, .003), .002, 1) for x in np.linspace(-.054, .054, 6) for v in (-.0085, .0085)]))
    return o

# ---------- капот, крыша: оболочка, снятая с настоящей панели
def piece(B, x, z):
    """кусок кузова под точкой (x, z), если смотреть сверху"""
    b = None
    for k in B.K:
        q = B.P[k]; key = '_bv'
        if not hasattr(B, key): B._bv = {}
        t = B._bv.setdefault(k, cast_bvh([q])); h = t.ray_cast(Vector((x, 3, z)), Vector((0, -1, 0)), 5)
        if h[0] is not None and (b is None or h[0][1] > b[0]): b = (h[0][1], k, h[2])
    _, k, f = b; q = B.P[k]; c = glbio.comps(q, 2e-4)[0]; m = c[q['I'][:, 0]] == c[q['I'][f, 0]]; I = q['I'][m]; u, r = np.unique(I, return_inverse=True); return dict(P=q['P'][u], N=q['N'][u], I=r.reshape(-1, 3))
def shell(B, parts, t=.0025, f=None, planes=(), sub=.030, keep=None):
    """новая панель поверх настоящей: те же края, та же кривизна, плюс рельеф f(x, z)"""
    from real import renorm
    o = []
    for q in parts:
        fi, i = weld(q['P'], 1e-4); V = q['P'][fi].astype('f8'); T = i[q['I']]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; T = T[np.unique(np.sort(T, 1), axis=0, return_index=True)[1]]
        fn, _ = fnorm(V, T); cen = V[T].mean(1); vis = np.zeros(len(T), bool)
        for k in range(len(T)): # только наружный слой: внутренняя сторона панели не нужна
            if fn[k, 1] < .12 or (keep and not keep(cen[k])): continue
            h = B.b.ray_cast(Vector(cen[k] + fn[k] * .002), Vector((fn[k] + (0, .6, 0)) / np.linalg.norm(fn[k] + (0, .6, 0))), .5); vis[k] = h[0] is None
        T = T[vis]; bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]
        for a in T:
            try: bm.faces.new([vs[j] for j in a])
            except ValueError: pass
        for co, no in planes: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        if f:
            for _ in range(5):
                E = [e for e in bm.edges if e.calc_length() > sub and any(f(*((e.verts[0].co * (1 - v) + e.verts[1].co * v).xz)) > 1e-4 for v in (0, .25, .5, .75, 1))]
                if not E: break
                bmesh.ops.subdivide_edges(bm, edges=E, cuts=1); bmesh.ops.triangulate(bm, faces=bm.faces)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.verts.index_update(); bm.faces.index_update(); P = np.array([v.co[:] for v in bm.verts]); I = np.array([[v.index for v in c.verts] for c in bm.faces]); bd = [(e.verts[0].index, e.verts[1].index, e.link_loops[0].vert.index, e.link_faces[0].index) for e in bm.edges if len(e.link_faces) == 1]; bm.free(); mv = np.zeros((len(P), 3)); g0, _ = fnorm(P, I)
        for a, b, _, fc in bd: # край новой панели на 3 мм внутри шва: соседей и фар она не касается
            e = np.cross(P[b] - P[a], g0[fc]); e /= max(np.linalg.norm(e), 1e-9); e = e if e @ (P[I[fc]].mean(0) - P[a]) > 0 else -e; mv[a] += e; mv[b] += e
        l_ = np.linalg.norm(mv, axis=1, keepdims=True); P = P + np.where(l_ > .3, mv / np.maximum(l_, 1e-9) * (.006 if B.i == 'W' else .002), 0); nb = cast_bvh([q])
        for k in np.nonzero(l_[:, 0] > .3)[0]: h = nb.find_nearest(Vector(P[k]), .02); P[k] = P[k] if h[0] is None else h[0]
        r = renorm(P, I, q); RP = r['P'].astype('f8'); RN = r['N'].astype('f8'); key = {}; vn = np.zeros((len(P), 3)); g_, a_ = fnorm(P, I); [np.add.at(vn, I[:, k], g_ * a_[:, None]) for k in range(3)]; vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9)
        ix = {tuple(np.round(p / 1e-5).astype(int)): k for k, p in enumerate(P)}; own = np.array([ix[tuple(np.round(p / 1e-5).astype(int))] for p in RP]); D = RP + vn[own] * t
        if f:
            h = 1e-3; F0 = np.array([f(p[0], p[2]) for p in RP]); fx = np.array([(f(p[0] + h, p[2]) - f(p[0] - h, p[2])) / (2 * h) for p in RP]); fz = np.array([(f(p[0], p[2] + h) - f(p[0], p[2] - h)) / (2 * h) for p in RP]); D[:, 1] += F0; ny = np.maximum(RN[:, 1], .15); RN = np.c_[RN[:, 0] / ny - fx, np.ones(len(RN)), RN[:, 2] / ny - fz]; RN /= np.linalg.norm(RN, axis=1, keepdims=True)
        o.append(dict(P=D.astype('f4'), N=RN.astype('f4'), I=r['I']))
        if bd: # отогнутый край
            E = np.array(bd); A, C = P[E[:, 0]], P[E[:, 1]]; nA, nC = vn[E[:, 0]], vn[E[:, 1]]; sw = E[:, 0] != E[:, 2]; Q = np.stack([A + nA * t, C + nC * t, C - nC * .0004, A - nA * .0004], 1); Q[sw] = Q[sw][:, [1, 0, 3, 2]]; TT = np.array([(4 * k + a, 4 * k + b, 4 * k + c) for k in range(len(E)) for a, b, c in ((0, 2, 1), (0, 3, 2))]); W_ = Q.reshape(-1, 3); fn, _ = fnorm(W_, TT); o.append(dict(P=W_.astype('f4'), N=np.repeat(fn[::2], 4, 0).astype('f4'), I=TT.astype('i4'))); mount((A - nA * .0004)[::3])
    return merge(o)
def hoods(B, want):
    o = {}; c = B.c; Y = lambda x, z: B.Y(x, z, .6)
    def dome(x, z):
        v = 0.
        for cx, cz, w, l, h in c['dome']: a, b = abs(x - cx) / w, (z - cz) / l; v = max(v, h * float(1 - ss(.45, 1., a)) * float(ss(-1., -.35, b) * (1 - ss(-.10, 1., b))))
        return v
    if want('hd7') or want('hd5'):
        def make(f):
            zc = c.get('hoodcut'); return shell(B, [piece(B, .3, 1.9)], f=f, planes=[((0, 0, zc), (0, 0, 1))] if zc else [((s_ * .955, 0, 0), (s_, 0, 0)) for s_ in (1, -1)] if B.i == 'X' else ()) # у Regera капот цельный с крыльями: карбон кончается по гребню крыла
        if want('hd7'): o['hd7'] = dict(k=make(None))
        if want('hd5') and c['dome']: keep = list(MNT); MNT.clear() if not want('hd7') else None; o['hd5'] = dict(k=make(dome))
    def louvre(cx, z, w, l=.050, h=.013): # щель с приподнятой задней кромкой
        n = 9; a = []; b = []
        for u in np.linspace(-1, 1, n): x = cx + u * w; e = max(0., 1 - u ** 6); a.append([(x, Y(x, z + l * .5) - .0008, z + l * .5), (x, Y(x, z) + h * .75 * e + .0004, z), (x, Y(x, z - l * .42) + h * e + .0004, z - l * .42), (x, Y(x, z - l * .42) + (h - .004) * e, z - l * .42), (x, Y(x, z) + (h * .75 - .004) * e, z), (x, Y(x, z + l * .5) - .0020, z + l * .5)]); b.append([(x, Y(x, z - l * .42) + .0015, z - l * .40), (x, Y(x, z - l * .42) + (h - .0035) * e, z - l * .40)])
        mount([r[0] for r in a[1:-1]]); G = np.array(b); return loft(a, sm=30), grid(G, 30, (0, 0, -1))
    if want('hd1'): cx, cz, w = c['louv'][0]; p = [louvre(s * (cx + .004 * k), cz + .072 - k * .072, w - k * .007) for s in (1, -1) for k in range(3)]; o['hd1'] = dict(k=merge([a for a, b in p]), gap=merge([b for a, b in p]))
    if want('hd6'): cx, cz, w = c['louv'][1]; p = [louvre(s * (cx + k * .004), cz + .15 - k * .058, w * .82, .041, .010) for s in (1, -1) for k in range(6)]; o['hd6'] = dict(k=merge([a for a, b in p]), gap=merge([b for a, b in p]))
    if want('hd2') and 'scoop' in c and B.i == 'C': a, b = scoop(B, *c['scoop']); o['hd2'] = dict(k=a, gap=b)
    if want('hd3') and 'scoop2' in c: p = [scoop(B, s * x, z, w, l, h) for s in (1, -1) for x, z, w, l, h in c['scoop2']]; o['hd3'] = dict(k=merge([a for a, b in p]), gap=merge([b for a, b in p]))
    return o
def scoop(B, cx, z, w, l, h, tap=.30):
    """воздухозаборник: рот смотрит вперёд, бока и спина плавно вырастают из панели"""
    Yb = lambda x, zz: max(v for v in (B.Y(x, zz, -9), B.Y(x, zz + .006, -9), B.Y(x, zz - .006, -9))); n = 25; m = 24; U = np.linspace(-1.16, 1.16, n); S = []; prof = lambda u, k: max(0., 1 - abs(u) ** k) ** (1 / 2.2) if abs(u) < 1 else 0.
    for t in np.linspace(0, 1, m):
        zz = z - t * l; hh = h * float(1 - ss(.22, 1, t)); ww = w * (1 - tap * float(ss(0, 1, t))); k = L(5.5, 2.4, float(ss(0, .6, t))); r = []
        for j, u in enumerate(U): x = cx + u * ww; e = j in (0, n - 1) or t == 1; r.append((x, B.Y(x, zz) - .0006 if e else Yb(x, zz) + .0022 + hh * prof(u, k), zz + (.010 * (1 - abs(u) ** 2) if t == 0 else 0)))
        S.append(r)
    top = grid(S, 52); f0 = S[0]; j0 = [j for j, u in enumerate(U) if abs(u) < 1.]; lip = [(x, max(y - .0045, B.Y(x, zz - .001) + .0004) if abs(U[j]) < 1.05 else y - .0002, zz - .001) for j, (x, y, zz) in enumerate(f0)]; r1 = [(x, max(y - .0050, B.Y(x, zz - .05) + .0008), zz - .050) for x, y, zz in f0]
    under_ = grid([f0, lip, r1], 25, (0, -1, .5)); fl = [[(p[0], B.Y(p[0], q) + .0010, q) for p in (f0[j] for j in j0)] for q in np.linspace(z - .004, z - .052, 5)]; back = [[r1[j] for j in j0], [(r1[j][0], B.Y(r1[j][0], z - .05) + .0006, r1[j][2]) for j in j0]]
    mount([r[0] for r in S[1:-1]] + [r[-1] for r in S[1:-1]] + S[-1][1:-1]); return merge([top, grid([f0, lip], 25, (0, -.3, 1))]), merge([grid([lip, r1], 25, (0, -1, .5)), grid(fl, 40), grid(back, 30, (0, 0, 1))])
def roofs(B, want):
    o = {}; c = B.c
    A = lambda x, z: (lambda h: h[1] if h is not None else None)(B.ray((x, 3, z), (0, -1, 0), B.all)[0]) # вместе со стеклом
    if want('rf1') and (c.get('rf1') or (B.i in 'GL')): a, b = scoop(B, *(c.get('rf1') or c['scoop'])); o['rf1'] = dict(k=a, gap=b)
    if want('rf6') and 'fin' in c: # длинный низкий плавник по середине
        z0, z1, h = c['fin']; zz = np.linspace(z0, z1, 25); t = np.linspace(0, 1, 25); yb = np.array([A(0, z) for z in zz]); hh = h * np.sin(math.pi * np.minimum(1, t * .62 + .0)) ** 1.15 * (1 - .10 * ss(.8, 1, t)); mount([(0, y, z) for y, z in zip(yb, zz)]); o['rf6'] = dict(k=slab([*zip(zz, yb - .0008), *list(zip(zz - hh * .30, yb + np.maximum(hh, .002)))[::-1]], 0, .010, .0028))
    if want('rf7'):
        v = []
        for x, z in c['vort']:
            f = lambda dz: B.Y(x, z + dz); sg = np.sign(x); w = .0032; P = [(x - w, f(.034) - .0008, z + .034), (x + w, f(.034) - .0008, z + .034), (x + w * 1.5, f(-.034) - .0008, z - .034), (x - w * 1.5, f(-.034) - .0008, z - .034), (x - .0016, f(-.03) + .024, z - .032), (x + .0016, f(-.03) + .024, z - .032)]; mount(P[:4]); v.append(xf(poly([(p[0] - x, p[1], p[2] - z) for p in P], [(0, 3, 2, 1), (3, 4, 5, 2), (0, 4, 3), (1, 2, 5), (0, 1, 5, 4)], .0008, 1), None, (x, 0, z))); v.append(pad(B, x, z, .014, .046, .0022, 3, n=18))
        o['rf7'] = dict(k=merge(v))
    if want('rf8'):
        r = c['roofcut']; pl = []
        if 'z' in r: pl = [((0, 0, r['z'][0]), (0, 0, -1)), ((0, 0, r['z'][1]), (0, 0, 1)), ((r['x'], 0, 0), (1, 0, 0)), ((-r['x'], 0, 0), (-1, 0, 0))]
        o['rf8'] = dict(k=shell(B, [piece(B, *p) for p in r['seed']], planes=pl))
    if want('rf9') and 'ant' in c: # плавник-антенна
        x, z = c['ant']; S = []
        for t in np.linspace(0, 1, 9): w = .021 * (1 - t) ** .7 + .0016; l = L(.075, .012, t ** .8); zc = z - .052 * t; y = .044 * t; S.append([(x + w * math.cos(a) * (abs(math.sin(a)) ** .15), (B.Y(x + w * math.cos(a), zc + l * math.sin(a), B.H) - .0006) * (1 - min(1, t * 6)) + (B.Y(x, z) + y + .002) * min(1, t * 6), zc + l * math.sin(a)) for a in np.linspace(0, TAU, 20, endpoint=False)])
        mount(S[0]); m = 20; o['rf9'] = dict(k=poly(np.concatenate(S), [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(8) for j in range(m)] + [tuple(range(8 * m, 9 * m))], sm=50))
    if want('rf10') and 'slats' in c: # жалюзи над стеклом: планки на двух рейках
        w, z0, z1, m = c['slats']; g = []; T_ = lambda z: w if B.i not in 'AL' else (w * (1 + .30 * (z0 - z) / (z0 - z1)) if B.i == 'A' else w * (1 - .45 * (z0 - z) / (z0 - z1))); H = lambda x, z: max(A(x, z), A(x * .5, z), A(0, z)) if B.i in 'AX' else A(x, z)
        for sg in (1, -1): zz = np.linspace(z0 + .012, z1 - .012, 61); S = [[(sg * (T_(z) + d), A(sg * (T_(z) + d), z) + b, z) for d, b in ((-.009, -.0006), (0, -.0006), (.009, -.0006), (.007, .010), (-.007, .010))] for z in zz]; mount([r[0] for r in S[1:-1]]); g.append(loft(S, sm=30))
        step = (z0 - z1) / m
        for k in range(m):
            zc = z0 - step * (k + .5); S = []
            for u in np.linspace(-1, 1, 15): x = u * (T_(zc) + .004); yb = max(A(x, zc + step * .45), A(x, zc - step * .45)); d = step * .56; S.append([(x, A(x, zc + d) + .0085, zc + d), (x, A(x, zc - d) + .0085 + step * .20, zc - d), (x, A(x, zc - d) + .0045 + step * .20, zc - d + .001), (x, A(x, zc + d) + .0050, zc + d - .001)])
            g.append(loft(S, sm=30))
        o['rf10'] = dict(k=merge(g))
    return o

# ---------- расширители: ширина в каждой точке арки такая, чтобы не лечь на фару, поворотник или решётку
def flares(B, want):
    o = {}; AN = np.linspace(-.20, math.pi + .20, 69); R_ = []; ok_m = re.compile('paint|gloss|carbon|trim') if B.i in 'AL' else re.compile('paint|gloss|carbon')
    for j, (x, z) in enumerate(B.hub):
        sg = np.sign(x); R = B.RA[j > 1]; w = .143 * B.W[j > 1]; r0 = []; xo = []; wm = []
        for a in AN:
            d = np.array([0, math.sin(a), math.cos(a)]); f = None
            for X in np.arange(abs(x) + w + .10, abs(x) + w * .2, -.0025):
                if f and X < f[0] - .016: break # кромка арки в полутора сантиметрах от самого края крыла, глубже уже подкрылок
                h, _ = B.ray((sg * X, R, z) + d * (R * .8), d, None, .40)
                if h is not None and h[1] > .10: r = float(np.hypot(h[1] - R, h[2] - z)); f = f or [X, r]; f[1] = min(f[1], r)
            r0.append(f[1] if f else np.nan); xo.append(f[0] if f else np.nan)
        r0, xo = np.array(r0), np.array(xo); ok = ~np.isnan(r0) & (r0 < R + .16); r0[~ok] = np.nan; xo[~ok] = np.nan; r0, xo = fillnan(r0), fillnan(xo); ex = lambda v, f: f([np.r_[v[k:], np.full(k, v[-1])] if k >= 0 else np.r_[np.full(-k, v[0]), v[:k]] for k in range(-2, 3)], axis=0); e1 = np.minimum.reduce([r0, np.r_[r0[1:], r0[-1]], np.r_[r0[0], r0[:-1]]]); r0 = np.minimum(smo(e1, 6), e1 + .0006); xo = smo(smo(ex(xo, np.max), 8, 'max'), 4)
        for k, a in enumerate(AN):
            px = None; g = 0.
            for v in np.arange(.006, .105, .006):
                r = r0[k] + v; h, nn, m = B.hit((sg * 3, R + r * math.sin(a), z + r * math.cos(a)), (-sg, 0, 0), 3.)
                if h is None or not ok_m.search(m) or abs(nn[0]) < .30 or xo[k] - abs(h[0]) > .030 + v * .9 or (px is not None and abs(abs(h[0]) - px) > .010): break
                if B.lamps and B.ray((sg * 3, R + r * math.sin(a), z + r * math.cos(a)), (-sg, 0, 0), B.lb)[0] is not None: break
                px = abs(h[0]); g = v
            wm.append(g if ok[k] else 0.)
        wm = np.array(wm); wm = np.minimum.reduce([wm, np.r_[wm[1:], wm[-1]], np.r_[wm[0], wm[:-1]]]); R_.append((sg, R, z, r0, xo, wm))
    for j in (0, 2): # левый и правый борт одинаковы
        A, C = R_[j], R_[j + 1]; m = [(A[k] + C[k]) / 2 if k < 5 else np.minimum(A[k], C[k]) for k in (3, 4, 5)]; R_[j], R_[j + 1] = (*A[:3], *m), (*C[:3], *m)
    ys = [.34 if B.i == 'W' else sill(B)[3].min() + .105] * 2
    def ring(off, wd, facet=0, bolt=0, mn=.026):
        q = []; bl = []
        for j, (sg, R, z, r0, xo, wm) in enumerate(R_):
            W_ = np.minimum(wm - .004, wd); y = R + r0 * np.sin(AN); g = (W_ > mn) & (y > ys[j > 1]); k = len(AN) // 2
            if not g[k]: k = int(np.argmax(g))
            a = b = k
            while a > 0 and g[a - 1]: a -= 1
            while b < len(AN) - 1 and g[b + 1]: b += 1
            ks = np.arange(a, b + 1); wv = smo(W_[ks], 8, 'min'); wv = np.minimum(smo(wv, 3), W_[ks]); arc = np.r_[0, np.cumsum(np.hypot(*np.diff(np.c_[r0[ks] * np.sin(AN[ks]), r0[ks] * np.cos(AN[ks])], axis=0).T))]; ln = arc[-1]; tp = ss(0, .12, arc) * (1 - ss(ln - .12, ln, arc)) ; wv = wv * (.35 + .65 * tp); S = []; idx = np.arange(len(ks))
            if facet: # рубленый край: наружная кромка из прямых отрезков, но сама деталь лежит на кузове в каждой точке
                bp = np.linspace(0, len(ks) - 1, max(5, int(ln / facet)) + 1).round().astype(int); Q = np.c_[(r0[ks] + wv) * np.cos(AN[ks]), (r0[ks] + wv) * np.sin(AN[ks])]
                for u, v in zip(bp, bp[1:]): 
                    n0 = Q[v] - Q[u]; n0 = np.array([n0[1], -n0[0]]) / np.linalg.norm(n0); c0 = n0 @ Q[u]
                    for m_ in range(u, v + 1): e_ = np.array([math.cos(AN[ks[m_]]), math.sin(AN[ks[m_]])]); wv[m_] = np.clip(c0 / (n0 @ e_) - r0[ks[m_]], min(.022, wv[m_]), wv[m_])
            for n_ in idx:
                k = ks[n_]; a_ = AN[k]; c, s_ = math.cos(a_), math.sin(a_); f = off * (.10 + .90 * tp[n_]); r = r0[k]; X = xo[k]; w = wv[n_]; pt = lambda rr, xx: (sg * xx, R + rr * s_, z + rr * c)
                xb = lambda rr: float(np.median([(lambda h: abs(h[0]) if h is not None else X - .02)(B.side(R + (rr + u) * s_ + v * c, z + (rr + u) * c - v * s_, sg)[0]) for u, v in ((0, 0), (0, .003), (0, -.003))])); # луч, попавший в щель между панелями, не в счёт
                lg = .001 if B.i == 'X' else .006; row = [pt(r - .0024, X - lg), pt(r - .0024, X + f - .004), pt(r + .001, X + f)]; back = []
                sh = (0, .16, .30, .42, .50, .80, .95, 1.) if bolt else (0, .15, .30, .44, .47, .75, .95, 1.) if facet else (0, .18, .36, .54, .72, .86, .95, 1.)
                for t in sh[1:]:
                    rr = r + w * t; e = (1 - ss(0, .46, t)) if bolt else (1. if t < .45 else (1 - t) / .53) if facet else (1 - t) ** 1.5; lift = f * float(e) + (.0055 if bolt else .0048 if B.i in 'XL' else .0030) * (1 if t < .96 else 0); b_ = max(xb(rr), X - .012 - .95 * t * w); row.append(pt(rr, max(b_ + lift, L(X + f, b_ + lift, float(ss(0, .5, t)))) if t < .5 else b_ + lift - (.0008 if t == 1 else 0))); back.append(pt(rr, b_ - .0005)) if t < 1 else None
                S.append(row + back[::-1] + [pt(r - .0012, xb(r + .012) - .0006), pt(r - .0012, X - lg)]); mount([row[-1]])
                if bolt and tp[n_] > .97 and n_ % 6 == 3: rr = r + w * .66; bl.append(((sg * (xb(rr) + .0050), R + rr * s_, z + rr * c), B.hit((sg * 3, R + rr * s_, z + rr * c), (-sg, 0, 0))[1]))
            q.append(loft(S, sm=24 if facet else 50))
        return q, (bolts(bl, .0066, .0060) if bl else None)
    if want('ar1'): a, b = ring(.016, .058, bolt=1); o['ar1'] = {k: v for k, v in dict(k=merge(a), chrome=b).items() if v is not None}
    if want('ar2'): a, _ = ring(.036, .090); h = len(a) // 2; o['ar2'] = dict(paint1=merge(a[:h]), paint2=merge(a[h:])) if B.i == 'W' else dict(paint1=merge(a))
    if want('ar3'): a, _ = ring(.026, .072, .115); o['ar3'] = dict(k=merge(a))
    return o

# ---------- выхлоп: насадка входит в свою трубу, повторяет её обрез и закрывает его снаружи
PIPES = dict(A=[(.136, .398, 0)], L=[(.682, .338, 0), (.802, .338, 0)], C=[(.062, .361, 0), (.184, .361, 0)], G=[(.665, .355, 0)], W=[(0, .395, 0)], X=[(.080, .283, .042)])
PIPES['A'].append((.265, .398, 0))
def rims(B):
    """обрез каждой трубы: радиус и z по кругу"""
    o = []; ch = cast_bvh([v for k, v in B.P.items() if k.endswith('_chrome')]); n = 56; An = np.linspace(0, TAU, n, endpoint=False)
    for cx, cy, r0 in PIPES[B.i]:
        for sg in ((1, -1) if cx else (1,)):
            if r0: o.append((sg * cx, cy, np.full(n, r0), np.full(n, B.z0 + .029), An)); continue
            R = np.full(n, np.nan); Z = np.full(n, np.nan)
            for k, a in enumerate(An):
                for z in np.arange(B.z0 - .02, B.z0 + .30, .003):
                    h = ch.ray_cast(Vector((sg * cx, cy, z)), Vector((math.cos(a), math.sin(a), 0)), .11)
                    if h[0] is not None: R[k], Z[k] = h[3], z; break
            f = lambda v, m=None: (lambda q: q[n:2 * n])(smo(fillnan(np.r_[v, v, v]), 4, m)); R = f(R, 'min'); Z = f(Z); R2 = np.array([min([R[k]] + [h[3] for d in (.008, .016, .024, .034) for h in (ch.ray_cast(Vector((sg * cx, cy, Z[k] + d)), Vector((math.cos(a), math.sin(a), 0)), .11),) if h[0] is not None]) for k, a in enumerate(An)]); o.append((sg * cx, cy, np.minimum(R, f(R2, 'min') + .0005), Z, An))
    return o
rims = cached(rims)
def pipes(B, want):
    o = {}
    def tip(m, cx, cy, R, Z, An, off, ln, sq=0, cut=0, dbl=0):
        c, s_ = np.cos(An), np.sin(An); k = 1 / np.maximum(np.abs(c) ** 7 + np.abs(s_) ** 7, 1e-6) ** (1 / 7) * .90 if sq else np.ones(len(An)); flat = Z.min()
        def ring(dr, dz, t=0.): # t: насколько сечение уже отошло от обреза трубы и стало самостоятельным
            r = (R + dr) * (1 + (k - 1) * t); z = L(Z, np.full(len(Z), flat), t) + dz - (cut * (s_ * (R + dr) / R.max() + 1) / 2 if t else 0); return np.c_[cx + c * r, cy + s_ * r, z]
        P = [ring(-.0020, .034), ring(-.0020, .003), ring(-.0020, -.0030, 1), ring(off - .001, -.0042, 1), ring(off, -.0075, 1), ring(off, -ln, 1), ring(off - .0012, -ln - .0028, 1), ring(off - .0050, -ln - .0030, 1), ring(off - .0066, -ln - .0008, 1), ring(off - .0078, -.012, 1), ring(-.0046, -.0045, 1), ring(-.0046, .034)]
        n = len(An); V = np.concatenate(P); a = len(P); F = [(i * n + j, i * n + (j + 1) % n, (i + 1) % a * n + (j + 1) % n, (i + 1) % a * n + j) for i in range(a) for j in range(n)]; q = poly(V, F, sm=34); e = ring(-.0046, .032); mid = e.mean(0); W_ = np.r_[e, [mid]]; d = smooth(W_, np.array([(j, n, (j + 1) % n) for j in range(n)]), 60); d = d if d['N'][:, 2].mean() < 0 else {**d, 'I': d['I'][:, ::-1], 'N': -d['N']}; return q, d
    big = dict(A=.0095, C=.0140, L=.0110, X=.0120).get(B.i, .012)
    for k, (m, off, ln, kw) in dict(ex1=('chrome', 1., .046, {}), ex2=('ti', .80, .038, {}), ex3=('gloss', .92, .044, dict(sq=1)), ex4=('chrome', .85, .026, dict(cut=.040)), ex5=('cu', .80, .042, {})).items():
        if not want(k): continue
        g = collections.defaultdict(list); R_ = rims(B)
        if B.i == 'W' and k in ('ex2', 'ex5'): # у Veyron один квадратный раструб: вставляем две круглые трубы
            cx, cy, R, Z, An = R_[0]; z_ = float(np.median(Z)) + .010; g['gloss'].append(loft([[(cx + (r - .0010) * math.cos(a), cy + (r - .0010) * math.sin(a), z_ + d) for r, a in zip(R, An)] for d in (0, .008)], sm=30)); R_ = [(s * .0290, cy, np.full(len(An), .0250), np.full(len(An), Z.min() - .001), An) for s in (1, -1)]; off = off * .5
        if B.i == 'X': z_ = B.z0 + .036; an_ = np.linspace(0, TAU, 40, endpoint=False); cs = lambda v: np.sign(v) * np.abs(v) ** .62; ov = np.c_[.1285 * cs(np.cos(an_)), .2815 + .0475 * cs(np.sin(an_))]; g['gloss'].append(loft([[(x, y, z_ + d) for x, y in ov] for d in (0, .008)], sm=30)) # две трубы держит накладка внутри овала
        for r in R_: a, d = tip(m, *r, big * off, ln, **kw); g[m].append(a); g['gap'].append(d)
        o[k] = {a: merge(v) for a, v in g.items()}
    return o

PARTS = dict(sp=(spoilers, range(2, 16)), sl=(lips, range(1, 6)), sk=(skirts, range(1, 5)), df=(diffs, range(1, 5)), hd=(hoods, (1, 2, 3, 5, 6, 7)), rf=(roofs, (1, 6, 7, 8, 9, 10)), ar=(flares, (1, 2, 3)), ex=(pipes, range(1, 6)))
def nofit(i):
    """что этой машине не продаётся: список один на игру и сборку, лежит в game/parts.js"""
    t = open(f'{HERE}/../../game/parts.js', encoding='utf8').read(); f = lambda n: json.loads(re.sub(r',(\s*[}\]])', r'\1', re.sub(r'(\w+):', r'"\1":', re.search(rf'export const {n} = (\{{.*?\}});', t, re.S)[1]))); o = set()
    for d in (f('OFF'), f('NOFIT').get(i, {})): o |= {f'{k}{n}' for k, v in d.items() for n in v}
    return o
def build(i, out, only=None, fast=False):
    import time; t0 = time.time(); B = Body(i); B.lb = cast_bvh(list(B.lamps.values())); K = {}; M = {}; skip = nofit(i); old = {}; oldm = {}
    if only: # пересобираем только часть, остальное берём из прошлой сборки
        f = f'{out}/kit_{i}.npz'; old = glbio.load_npz(f) if os.path.exists(f) else {}; f = f'{out}/mnt_{i}.npz'; oldm = dict(np.load(f)) if os.path.exists(f) else {}
    for key, (f, ns) in PARTS.items():
        for n in ns:
            nm = f'{key}{n}'
            if nm in skip or (only and nm not in only and key not in only): continue
            MNT.clear(); t1 = time.time()
            try: r = f(B, lambda k: k == nm)
            except Exception as e: import traceback; print(i, nm, 'ОШИБКА', e); traceback.print_exc(); continue
            if r.get(nm): K[nm] = {m: q for m, q in r[nm].items() if q is not None and len(q['I'])}; M[nm] = np.array(MNT, 'f4').reshape(-1, 3)
            if time.time() - t1 > 6: print('  долго', nm, round(time.time() - t1), 'с', flush=True)
    R = {}; base = [q for k, q in B.P.items() if not k.endswith('_glass')]
    for n, d in K.items():
        b = None if fast else cast_bvh(base + list(d.values()))
        for m, q in d.items(): q = {k: v for k, v in q.items() if k in 'PNI'}; R[f'L0_k{i}_{n}_{m}'] = {**q, 'ao': np.ones(len(q['P']), 'f4')} if fast else ao(q, b, 16, .30, .85)
    done = lambda k: (lambda nm: (nm in only or nm[:2] in only))(re.match(r'L0_k._([a-z]+\d+)_', k)[1]) if only else True
    keep = {k: v for k, v in old.items() if not done(k)}; km = {k: v for k, v in oldm.items() if only and not (k in only or k[:2] in only)}
    glbio.save_npz({**keep, **R}, f'{out}/kit_{i}.npz'); np.savez_compressed(f'{out}/mnt_{i}.npz', **km, **M); print(i, 'деталей', len(K), 'треугольников', sum(len(q['I']) for q in R.values()), 'низ', round(min(q['P'][:, 1].min() for q in R.values()), 3), round(time.time() - t0), 'с', flush=True)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; [build(i, a[1], a[2].split(',') if len(a) > 2 and a[2] != '-' else None, 'fast' in a) for i in a[0].split()]
