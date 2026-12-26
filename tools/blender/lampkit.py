"""Конструктор ламп: стекло, корпус со стенками, световоды, линзы, чаши отражателей строятся по поверхности самой машины, одинаково для вида вблизи (L0), соперника (L1) и дали (L2).
Место на лампе задаётся двумя числами: |x| и y в метрах (как в game/lamps*.js); глубина d в метрах внутрь от стекла. Как пользоваться: lamp4.py"""
import inspect, os, re, struct, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import numpy as np, cv2, cario
from scipy.spatial import Delaunay
from cario import sub, tris, mid, area, pieces
class Raster: # карта глубины: один процесс node на весь запуск
    p = None
    def run(a, *_, **__):
        import subprocess
        if Raster.p is None: Raster.p = subprocess.Popen(['node', f'{os.path.dirname(os.path.abspath(__file__))}/rasterd.mjs'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        Raster.p.stdin.write('|'.join(a[2:]) + '\n'); Raster.p.stdin.flush(); assert Raster.p.stdout.readline().strip() == 'ok', 'rasterd.mjs'
cario.__dict__['Raster'] = Raster; exec(inspect.getsource(cario.raster).replace('subprocess.run(', 'Raster.run('), cario.__dict__)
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
    def __init__(s, b, keys, box, deg=3, rear=1, even=0, tol=.008, poly=None, l='L0', pts=None):
        d = .003; x0, x1, y0, y1 = box; ks = [k for k in b.P if re.fullmatch(f'{l}_Z{keys}', k)]; assert ks, keys; D = cario.raster(b.P, ks, ax=(0, 1, 2), sg=-1 if rear else 1, x0=x0, x1=x1, y0=y0, y1=y1, d=d, near=-99)[0]; i, j = np.nonzero(D > -5); X = np.stack([x0 + (j + .5) * d, y0 + (i + .5) * d], 1); z = D[i, j] * (-1 if rear else 1)
        if pts is not None: X, z = pts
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
        for q in [q for n, q in s.P.items() if not re.match(r'L\d_Z(sp|ty|dc|cl)\d?_|L\d_Zk(?!ar|sk)', n)]: p = q['P'].copy(); p[:, 0] -= a + k * p[:, 2]; q['P'] = p # арки и пороги обвеса снимались с кривого кузова: едут вместе с ним
        s.log.append(f'кузов поставлен ровно: сдвиг {a * 1000:.1f} мм, поворот {k * 57.3:.2f}°')
    # ---- убрать старое
    def rm(s, m, box, by='mid', to=None, col=None, pan=None, lods=(0, 1, 2), rgb=None, tol=.06, n=None, side=0, near=None, size=None):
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
            if by == 'piece' and size is not None: lo = np.full((pc.max() + 1, 3), 9.); hi = -lo; np.minimum.at(lo, pc, t.min(1)); np.maximum.at(hi, pc, t.max(1)); on &= ((hi - lo).max(1) < size)[pc]
            if side: on &= t.mean(1)[:, 0] * side > 0
            if rgb is not None and 'col' in q: on &= np.abs(q['col'][q['I']].mean(1) - np.array(rgb)).max(1) < tol
            elif rgb is not None: on &= False
            if near is not None: on &= near(t.mean(1))
            if on.any(): c += cario.move(s.P, k, on, f'{k[:4]}{g[1] if pan is None else pan}_{to}' if to else None, col)
        s.log.append(f'{m}{"→" + to if to else " убрано"} {c}'); return c
    # ---- ремонт кузова
    def under_side(s, m, box, by='carbon', d=.008, lods=(0, 1), far=.03):
        """материал m, торчащий сквозь накладку by (расширители арок), уходит под неё на d метров; вид сбоку, обе стороны"""
        g = .004; n = 0
        for l in s.lod(lods):
            for sd in (1, -1):
                D = cario.raster(s.P, [k for k in s.P if re.fullmatch(f'L{l}_Z[a-z]?_(?:{by})', k)], ax=(2, 1, 0), sg=sd, x0=-2.8, x1=2.8, y0=0, y1=1.5, d=g, near=-99)[0]; D = cv2.erode(np.where(D > -5, D, -9).astype('f4'), np.ones((3, 3), 'u1'))
                for k in [k for k in s.P if re.fullmatch(f'L{l}_Z(?:{m})', k)]:
                    p = s.P[k]['P'].copy(); i = np.clip((p[:, 1] / g).astype(int), 0, D.shape[0] - 1); j = np.clip(((p[:, 2] + 2.8) / g).astype(int), 0, D.shape[1] - 1); h = D[i, j]; x = p[:, 0] * sd; on = (h > .3) & (x > h - d) & (x < h + far) & (p[:, 1] >= box[2]) & (p[:, 1] <= box[3]) & (p[:, 2] >= box[4]) & (p[:, 2] <= box[5]); p[on, 0] = (h[on] - d) * sd; s.P[k]['P'] = p; n += int(on.sum())
        s.log.append(f'{m} спрятано под {by} сбоку: {n} точек')
    def tuck(s, m, box, by='paint1', d=.012, lods=(0, 1), rear=None, far=.12):
        """подкладка крышки (заплатка) вылезла наружу сквозь кузов: вершины материала m уходят под поверхность by на d метров; смотрим сзади или спереди"""
        rear = s.rear if rear is None else rear; w = 1. if rear else -1.; g = .003; n = 0
        for l in s.lod(lods):
            D = cario.raster(s.P, [k for k in s.P if re.fullmatch(f'L{l}_Z[a-z]?_(?:{by})', k)], ax=(0, 1, 2), sg=-w, x0=-1.2, x1=1.2, y0=0, y1=1.5, d=g, near=-99)[0]; D = cv2.dilate(D.astype('f4'), np.ones((3, 3), 'u1'))
            for k in [k for k in s.P if re.fullmatch(f'L{l}_Z(?:{m})', k)]:
                p = s.P[k]['P'].copy(); i = np.clip(((p[:, 1]) / g).astype(int), 0, D.shape[0] - 1); j = np.clip(((p[:, 0] + 1.2) / g).astype(int), 0, D.shape[1] - 1); z = -w * D[i, j]; on = (np.abs(p[:, 0]) >= box[0]) & (np.abs(p[:, 0]) <= box[1]) & (p[:, 1] >= box[2]) & (p[:, 1] <= box[3]) & (p[:, 2] >= box[4]) & (p[:, 2] <= box[5]) & (D[i, j] > -5) & ((p[:, 2] - z) * w < d) & ((p[:, 2] - z) * w > -far); p[on, 2] = z[on] + w * d; s.P[k]['P'] = p; n += int(on.sum())
        s.log.append(f'{m} спрятано под {by}: {n} точек'); return n
    def smooth(s, m, box=(0, 9, -9, 9, -9, 9), ang=38, weld=4e-4, lods=(0, 1)):
        """гладкие нормали заново: у сжатых поверхностей они сбиты и блик рвётся зубцами; рёбра острее ang градусов остаются острыми"""
        c = np.cos(np.radians(ang))
        for l in s.lod(lods):
            for k in [k for k in s.P if re.fullmatch(f'L{l}_Z(?:{m})', k)]:
                q = s.P[k]; t = q['P'][q['I']].astype('f8'); mm = t.mean(1); on = (np.abs(mm[:, 0]) >= box[0]) & (np.abs(mm[:, 0]) <= box[1]) & (mm[:, 1] >= box[2]) & (mm[:, 1] <= box[3]) & (mm[:, 2] >= box[4]) & (mm[:, 2] <= box[5]); f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); ar = np.linalg.norm(f, axis=1, keepdims=True); fn = f / np.maximum(ar, 1e-14); key = np.unique(np.round(t.reshape(-1, 3) / weld).astype('i8'), axis=0, return_inverse=True)[1].reshape(-1, 3); nv = key.max() + 1
                e = [t[:, (a + 1) % 3] - t[:, a] for a in range(3)]; an = np.stack([np.arccos(np.clip(-(e[a] * e[a - 1]).sum(1) / np.maximum(np.linalg.norm(e[a], axis=1) * np.linalg.norm(e[a - 1], axis=1), 1e-14), -1, 1)) for a in range(3)], 1) # углы граней
                o = np.argsort(key.ravel(), kind='stable'); st = np.searchsorted(key.ravel()[o], np.arange(nv + 1)); N = q['N'][q['I']].astype('f8').copy(); W = (fn[:, None] * an[..., None] * np.sqrt(ar)[:, None]).reshape(-1, 3); FF = np.repeat(np.arange(len(t)), 3)
                for v in range(nv):
                    z = o[st[v]:st[v + 1]]; F = fn[FF[z]]; A = F @ F.T > c; R = A @ W[z]; R /= np.maximum(np.linalg.norm(R, axis=1, keepdims=True), 1e-12)
                    for r, zz in zip(R, z):
                        if on[zz // 3] and r @ r > .5: N[zz // 3, zz % 3] = r
                oi = q['I'].ravel(); U, ix, inv = np.unique(np.concatenate([oi[:, None], np.round(N.reshape(-1, 3) * 60).astype('i4')], 1), axis=0, return_index=True, return_inverse=True); s.P[k] = {**{a: q[a][oi[ix]] for a in q if a not in ('I', 'N')}, 'N': N.reshape(-1, 3)[ix].astype('f4'), 'I': inv.reshape(-1, 3).astype('i4')}
        s.log.append(f'{m} нормали заново')
    def wheel(s, src, what=('dc0', 'dc1', 'cl0', 'cl1'), r=1., dx=0., cx=None, both=None, keep=0):
        """тормозной диск и суппорт взяты у другой машины: колесо у всех стоит одинаково (ось в нуле, x наружу); r размер, dx сдвиг наружу"""
        if src not in s.sk: s.sk[src] = cario.load(f'{BASE}/{src}.glb')[0]
        S = s.sk[src]
        for w in what:
            for k in [k for k in s.P if re.match(rf'L\d_Z{w}_(disc|caliper)', k)]:
                if keep and 'disc' in k: cario.move(s.P, k, np.ones(len(s.P[k]['I']), bool), f'{k[:4]}sp{w[2]}_gloss', (.022, .022, .024)) # лепестки обода лежали в диске тормоза и не крутились с колесом
                else: del s.P[k]
            f = w if both is None else w[:2] + both
            for k in [k for k in S if re.match(rf'L\d_Z{f}_(disc|caliper)', k)]: q = {a: v.copy() for a, v in S[k].items()}; q['P'] = (q['P'] * np.array([1, r, r]) + np.array([dx, 0, 0])).astype('f4'); s.P[k.replace(f, w)] = q
        s.log.append(f'{" ".join(what)} от {src}')
    def fit_rim(s, k):
        """обод колеса k встаёт в центр, а шина подгоняется под его настоящий размер: внутренний край и задняя крышка по краю обода"""
        for l in s.lods:
            ks = [n for n in s.P if re.match(rf'L{l}_Zsp{k}_', n)]
            if not ks: continue
            if l == 0:
                q = np.concatenate([s.P[n]['P'] for n in ks]); q = q[q[:, 0] > -.02]; y, z = q[:, 1], q[:, 2]; c = np.zeros(2)
                for _ in range(10): # окружность по самым дальним точкам каждого сектора
                    r = np.hypot(y - c[0], z - c[1]); a = ((np.arctan2(z - c[1], y - c[0]) + np.pi) / (2 * np.pi) * 24).astype(int) % 24; e = [w[np.argmax(r[w])] for w in (np.nonzero(a == u)[0] for u in range(24)) if len(w)]; Y, Z = y[e], z[e]; h = np.linalg.lstsq(np.stack([Y, Z, np.ones(len(e))], 1), Y * Y + Z * Z, rcond=None)[0]; c = h[:2] / 2; R = float(np.sqrt(h[2] + c @ c))
            for n in ks: p = s.P[n]['P'].copy(); p[:, 1:] -= c; s.P[n]['P'] = p.astype('f4')
            for n in [n for n in s.P if re.match(rf'L{l}_Zty{k}_', n)]:
                p = s.P[n]['P'].copy(); r = np.hypot(p[:, 1], p[:, 2]); r0, r1 = r.min(), r.max(); R1 = R - .002; p[:, 1:] *= ((R1 + (r - r0) / (r1 - r0) * (r1 - R1)) / r)[:, None]; s.P[n]['P'] = p.astype('f4')
            for n in [n for n in s.P if re.match(rf'L{l}_Zdc{k}_gap', n)]: p = s.P[n]['P'].copy(); p[:, 1:] *= R / np.hypot(p[:, 1], p[:, 2]).max(); s.P[n]['P'] = p.astype('f4')
        s.info['rr'][int(k)] = round(R, 4); s.log.append(f'обод {k}: центр был {c[0] * 1000:.0f} {c[1] * 1000:.0f} мм, радиус {R:.3f}')
    def lathe(s, k, mat, prof, col=None, lods=(0, 1), n=56, ao=.6): # тело вращения в колесе k: точки (x наружу, радиус), лицом к оси и наружу
        dome = prof[-1][1] == 0 and prof[-1][0] > prof[0][0] # колпак: выпуклый, лицом наружу
        for l in s.lod(lods):
            u = np.linspace(0, 2 * np.pi, (n if l == 0 else n // 2) + 1)[:-1]; m = len(u); c, h = np.cos(u), np.sin(u); V, N, T = [], [], []
            for (x0, r0), (x1, r1) in zip(prof, prof[1:]):
                d = np.array([r1 - r0, x0 - x1]); d = d / np.hypot(*d); d = -d if (d[0] < 0 if dome else d[1] > 0 or (abs(d[1]) < 1e-6 and d[0] < 0)) else d; g = 2 * m * len(V); i = np.arange(m); j = (i + 1) % m
                V.append(np.concatenate([np.stack([np.full(m, x), r * c, r * h], 1) for x, r in ((x0, r0), (x1, r1))])); N.append(np.concatenate([np.stack([np.full(m, d[0]), d[1] * c, d[1] * h], 1)] * 2)); T.append(np.concatenate([np.stack([i, j, j + m], 1), np.stack([i, j + m, i + m], 1)]) + g)
            q, s.mir = s.mir, 0; s.put(l, mat, np.concatenate(V), np.concatenate(N), np.concatenate(T), col, ao, f'sp{k}'); s.mir = q
    def patch_top(s, pan, box, step=.006, lods=(0, 1), mat='paint1', sd=0):
        """заделывает дыру в капоте или крыле: вид сверху, рамка |x| от до, z от до; гладкая поверхность натянута по краям дыры из той же детали pan. sd: 0 дыра одинаковая с двух сторон, 1 и -1 только с одной"""
        from scipy.interpolate import RBFInterpolator
        x0, x1, z0, z1 = box; m = .03
        for l in s.lod(lods):
            h = step * (1, 2)[l]; kk = f'L{l}_Z{pan}_{mat}'; D = cario.raster({kk: {**s.P[kk], 'P': s.P[kk]['P'] * np.array([sd or 1, 1, 1], 'f4')}}, [kk], ax=(0, 2, 1), sg=1, x0=x0 - m, x1=x1 + m, y0=z0 - m, y1=z1 + m, d=h, near=-99)[0]; ny, nx = D.shape; gx, gz = np.meshgrid(x0 - m + (np.arange(nx) + .5) * h, z0 - m + (np.arange(ny) + .5) * h); md = cv2.medianBlur(np.where(D > -5, D, 0).astype('f4'), 5); top = float(np.median(D[D > -5]))
            bad = D < top - .12; inb = (gx > x0) & (gx < x1) & (gz > z0) & (gz < z1); hole = bad & inb
            if not hole.any(): continue
            near = cv2.dilate(hole.astype('u1'), np.ones((9, 9), 'u1')) > 0; ring = near & ~cv2.dilate(bad.astype('u1'), np.ones((3, 3), 'u1')).astype(bool); i, j = np.nonzero(ring); k = np.random.default_rng(1).permutation(len(i))[:700]; f = RBFInterpolator(np.stack([gx[i[k], j[k]], gz[i[k], j[k]]], 1), D[i[k], j[k]], kernel='thin_plate_spline', smoothing=1e-7)
            use = cv2.dilate(hole.astype('u1'), np.ones((3, 3), 'u1')) > 0; c = np.pad(use, 1); v = np.zeros((ny + 1, nx + 1), bool); v[:-1, :-1] |= use; v[1:, :-1] |= use; v[:-1, 1:] |= use; v[1:, 1:] |= use; hv = np.pad(hole, ((1, 1), (1, 1))); inn = hv[:-1, :-1] | hv[1:, :-1] | hv[:-1, 1:] | hv[1:, 1:]
            a, b_ = np.nonzero(v); idx = -np.ones(v.shape, int); idx[a, b_] = np.arange(len(a)); X = np.stack([x0 - m + b_ * h, z0 - m + a * h], 1); y = f(X); e = 1e-3; dx = (f(X + [e, 0]) - f(X - [e, 0])) / 2 / e; dz = (f(X + [0, e]) - f(X - [0, e])) / 2 / e; y = y - np.where(inn[a, b_], 0, .0012); p, q = np.nonzero(use); T = np.concatenate([np.stack([idx[p, q], idx[p, q + 1], idx[p + 1, q + 1]], 1), np.stack([idx[p, q], idx[p + 1, q + 1], idx[p + 1, q]], 1)])
            mir, s.mir = s.mir, s.mir and not sd; s.put(l, mat, np.stack([X[:, 0] * (sd or 1), y, X[:, 1]], 1), np.stack([-dx * (sd or 1), np.ones(len(X)), -dz], 1), T, None, .95, pan); s.mir = mir; s.log.append(f'дыра L{l} {pan or "кузов"}: {int(hole.sum() * h * h * 1e4)} см2')
    def close_side(s, m, box, sd, lods=(0, 1), weld=6e-4, g=.0015, end=0):
        """сквозная дырка в боку (при сжатии потерялись грани): рамка z от до, y от до; дыра затягивается гранями по её же краям, поэтому блик идёт дальше без шва. end=1: то же на носу или корме (рамка x от до, y от до; sd -1 корма)"""
        n = 0; z0, z1, y0, y1 = box
        for l in s.lod(lods):
            k = f'L{l}_Z{m}'; q = s.P.get(k)
            if q is None: continue
            o = [2, 1, 0] if end else [0, 1, 2]; q0, q = q, {**q, 'P': q['P'][:, o], 'N': q['N'][:, o]}; D = cario.raster({k: q}, [k], ax=(2, 1, 0), sg=sd, x0=z0, x1=z1, y0=y0, y1=y1, d=g, near=-99)[0]; ref = cv2.GaussianBlur(np.where(D > .5, D, np.median(D[D > .5])).astype('f4'), (0, 0), 12); w = np.unique(np.round(q['P'] / weld).astype('i8'), axis=0, return_inverse=True)[1].ravel(); t = q['I']; E = {}
            for a in range(3):
                for u, v in zip(w[t[:, a]].tolist(), w[t[:, (a + 1) % 3]].tolist()): E[min(u, v), max(u, v)] = E.get((min(u, v), max(u, v)), 0) + 1
            B = {x for e, c in E.items() if c == 1 for x in e}; p = q['P']; i = np.array([j for j in range(len(p)) if w[j] in B and z0 < p[j, 2] < z1 and y0 < p[j, 1] < y1 and p[j, 0] * sd > .5 and q['N'][j, 0] * sd > .2], int); i = i[np.unique(w[i], return_index=True)[1]]
            if len(i) < 3: continue
            T = Delaunay(p[i][:, [2, 1]]).simplices; c = p[i][T]; W = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]]) / np.array([[3], [6], [6], [6]]); X = np.einsum('ab,nbc->nac', W, c); a = np.clip(((X[..., 1] - y0) / g).astype(int), 0, D.shape[0] - 1); b = np.clip(((X[..., 2] - z0) / g).astype(int), 0, D.shape[1] - 1); on = (D[a, b] < X[..., 0] * sd - .012).sum(1) >= 3; T = i[T[on]]
            f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); T = np.where((f[:, 0] * sd * (-1 if end else 1) < 0)[:, None], T[:, ::-1], T); s.P[k] = {**q0, 'I': np.concatenate([t, T]).astype('i4')}; n += len(T)
        s.log.append(f'{m} дыра в боку: {n} граней'); return n
    def mirror_copy(s, a, b, also=None):
        """зеркало b (m или n) становится отражением зеркала a: у машины они стояли на разных местах двери"""
        for k in [k for k in s.P if re.match(rf'L\d_Z{b}_', k)]: del s.P[k]
        for k in [k for k in s.P if re.match(rf'L\d_Z{a}_', k)]: q = {e: v.copy() for e, v in s.P[k].items()}; q['P'][:, 0] *= -1; q['N'][:, 0] *= -1; q['I'] = q['I'][:, ::-1].copy(); s.P[k.replace(f'_Z{a}_', f'_Z{b}_')] = q
        if also: # мелочь кузова у ножки: куски материала also[0] слева в рамке also[1] отражаются вправо
            x0, x1, y0, y1, z0, z1 = also[1]
            for l in s.lods:
                k = f'L{l}_Z{also[0]}'; q = s.P.get(k)
                if q is None: continue
                t = tris(q); pc = pieces(q); bad = np.bincount(pc, ~((t[..., 0] > x0) & (t[..., 0] < x1) & (t[..., 1] > y0) & (t[..., 1] < y1) & (t[..., 2] > z0) & (t[..., 2] < z1)).all(1)) > 0; on = ~bad[pc]
                if on.any(): I = q['I'][on]; u, i = np.unique(I, return_inverse=True); n = len(q['P']); s.P[k] = {**{e: np.concatenate([v, v[u] * np.array([-1, 1, 1], 'f4') if e in 'PN' else v[u]]) for e, v in q.items() if e != 'I'}, 'I': np.concatenate([q['I'], i.reshape(-1, 3)[:, ::-1] + n]).astype('i4')}
        s.log.append(f'зеркало {b} отражено с {a}')
    def graft(s, src, pans, off=(0, 0, 0), to={}):
        """детали pans (например зеркала 'mn') от другой машины, сдвиг off для левой стороны, правая зеркально; to: замена материалов"""
        if src not in s.sk: s.sk[src] = cario.load(f'{BASE}/{src}.glb')[0]
        for k, v in s.sk[src].items():
            g = re.fullmatch(rf'(L\d_Z)([{pans}])_(\w+)', k)
            if not g or int(k[1]) not in s.lods: continue
            q = {e: x.copy() for e, x in v.items()}; q['P'] = (q['P'] + np.where(q['P'][:, :1] > 0, 1, -1) * np.array([[off[0], 0, 0]]) + np.array([0, off[1], off[2]])).astype('f4'); mt = to.get(g[3], g[3]); mir, s.mir = s.mir, 0
            s.put(int(k[1]), mt, q['P'], q['N'], q['I'], None if mt != g[3] or 'col' not in q else q['col'].mean(0), q.get('ao', .95), g[2]); s.mir = mir
        s.log.append(f'{pans} от {src}')
    def pipe(s, mat, P3, r, n=10, col=None, pan='', lods=(0, 1), ao=.9, cap=1):
        """труба по точкам в пространстве (x, y, z); r: радиус или пары (по высоте, вбок); обе стороны машины"""
        P3 = np.array(P3, 'f8'); r = np.broadcast_to(np.array(r, 'f8').reshape(-1, 1) if np.ndim(r) == 1 and len(np.ravel(r)) == len(P3) and np.ndim(r[0]) == 0 else np.array(r, 'f8'), (len(P3), 2)); t = np.gradient(P3, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.array([0, 1., 0]); b = np.cross(t, up); bad = np.linalg.norm(b, axis=1) < .2; b[bad] = np.cross(t[bad], [0, 0, 1.]); b /= np.linalg.norm(b, axis=1, keepdims=True); u = np.cross(b, t)
        for l in s.lod(lods):
            m = n if l == 0 else max(5, n // 2); a = np.arange(m) / m * 2 * np.pi; c, d = np.cos(a), np.sin(a); O = u[:, None] * c[None, :, None] * r[:, None, :1] + b[:, None] * d[None, :, None] * r[:, None, 1:]; N = u[:, None] * c[None, :, None] / r[:, None, :1] + b[:, None] * d[None, :, None] / r[:, None, 1:]; V = P3[:, None] + O; i = np.arange(len(P3) - 1)[:, None] * m; j = np.arange(m)[None]; k = (j + 1) % m; T = [np.stack([i + j, i + k, i + m + k], -1).reshape(-1, 3), np.stack([i + j, i + m + k, i + m + j], -1).reshape(-1, 3)]; V, N = V.reshape(-1, 3), N.reshape(-1, 3)
            if cap:
                for e, w in ((0, -1), (len(P3) - 1, 1)): q = len(V); V = np.concatenate([V, V[e * m:e * m + m], P3[e:e + 1]]); N = np.concatenate([N, np.repeat(t[e:e + 1] * w, m + 1, 0)]); T.append(np.stack([q + j[0], q + k[0], np.full(m, q + m)], 1))
            s.put(l, mat, V, N, np.concatenate(T), col, ao, pan)
    def nudge(s, m, box, d, lods=(0, 1)):
        """точки деталей m внутри рамки (|x|, y, z) сдвигаются на d (x наружу), чтобы нутро не торчало сквозь краску"""
        n = 0
        for l in s.lod(lods):
            for k in [k for k in s.P if re.fullmatch(f'L{l}_Z(?:{m})', k)]:
                p = s.P[k]['P'].copy(); on = (np.abs(p[:, 0]) >= box[0]) & (np.abs(p[:, 0]) <= box[1]) & (p[:, 1] >= box[2]) & (p[:, 1] <= box[3]) & (p[:, 2] >= box[4]) & (p[:, 2] <= box[5]); p[on] += np.stack([np.sign(p[on, 0]) * d[0], np.full(on.sum(), d[1]), np.full(on.sum(), d[2])], 1); s.P[k]['P'] = p.astype('f4'); n += int(on.sum())
        s.log.append(f'{m} сдвинуто {n} точек')
    def clear_tyre(s, m='[a-z]?_(paint1|trim)', gap=.002, lods=(0, 1)):
        """край кузова, задетый шиной на полном руле или ходе подвески, отходит от колеса; тот же расчёт, что в blink_fit.py"""
        src = open(f'{HERE}/blink_fit.py', encoding='utf8').read(); ns = {'np': np, 'math': __import__('math')}; exec(src[src.index('PR = np.array'):src.index('def load')], ns); exec(src[src.index('def inside'):src.index('def tries')], ns); c = s.info; n = 0
        for _ in range(4):
            for l in s.lod(lods):
                for k in [k for k in s.P if re.fullmatch(f'L{l}_Z(?:{m})', k)]:
                    p = s.P[k]['P'].astype('f8').copy()
                    for j, h in enumerate(c['hubs']):
                        for a in (np.linspace(-c['st'], c['st'], 9) if j < 2 else (0,)):
                            for up in (0, c['tr']):
                                i = np.nonzero((np.abs(p[:, 2] - h[1]) < .55) & (p[:, 0] * h[0] > 0) & (p[:, 1] < 1))[0]; d = ns['inside'](p[i], h, c['RA'][j > 1], c['W'][j > 1], a, up); i, d = i[d > -gap / 2], d[d > -gap / 2]
                                if len(i): v = p[i][:, 1:] - [c['RA'][j > 1] + up, h[1]]; p[i, 1:] += v / np.linalg.norm(v, axis=1, keepdims=True) * (d + gap)[:, None]; n += len(i)
                    s.P[k]['P'] = p.astype('f4')
        s.log.append(f'край арки отведён от шины: {n} точек')
    def inlay(s, m, behind, box, mat='paint1', pan=None, deg=4, step=.008, d=.001, lods=(0, 1)): # вырезанные насквозь буквы и щели на носу или корме (s.rear): там, где вместо m видно behind, ставится лист по той же поверхности
        x0, x1, y0, y1 = box; mir, s.mir = s.mir, 0; n = s.count()[0]
        ka, kb = ([k for k in s.P if re.fullmatch(f'L0_Z{q}', k)] for q in (m, behind)); I = cario.raster(s.P, ka + kb, ax=(0, 1, 2), sg=-1 if s.rear else 1, x0=x0, x1=x1, y0=y0, y1=y1, d=d, near=-99); D = I[0] * (-1 if s.rear else 1); gx, gy = np.meshgrid(x0 + (np.arange(D.shape[1]) + .5) * d, y0 + (np.arange(D.shape[0]) + .5) * d); on = (D > -5) & (D < 5) & (I[1] < len(ka)); on[:, ::2] = False; on[::2] = False; z = Surf(s, m, (0, max(abs(x0), abs(x1)), y0, y1), deg, rear=s.rear, even=1, tol=.004, pts=(np.stack([np.abs(gx[on]), gy[on]], 1), D[on].astype('f8'))); deep = (z(np.stack([gx.ravel(), gy.ravel()], 1)).reshape(D.shape) - D) * (-1 if s.rear else 1) > .005; deep |= (np.abs(D) > 5) | (I[1] >= len(ka))
        g = cv2.dilate(cv2.morphologyEx(deep.astype('u1'), cv2.MORPH_OPEN, np.ones((2, 2), 'u1')), np.ones((9, 9), 'u1')); C, tr = cv2.findContours(g, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); to = lambda c: np.stack([x0 + (c[:, 0] + .5) * d, y0 + (c[:, 1] + .5) * d], 1)
        for j, c in enumerate(C):
            if tr[0][j][3] >= 0 or cv2.contourArea(c) < 12: continue
            H = [C[v] for v in range(len(C)) if tr[0][v][3] == j and cv2.contourArea(C[v]) > 9e9]; f = lambda c: to(cv2.approxPolyDP(c, .7, True)[:, 0].astype('f8')); s.sheet(mat, f(c), z, -.0009, step, None, lods, hole=[f(h) for h in H], pan=pan)
        s.mir = mir; s.log.append(f'заплатка {m}: погрешность поверхности {z.err * 1000:.2f} мм, граней {s.count()[0] - n}')
    def door(s, z0, z1, y0=.45, off=.045, h=.03, col=(.03, .03, .033), lods=(0, 1), rail=1): # обивка двери изнутри: повторяет кузов на off глубже, верх по нижнему краю бокового стекла
        d = .004; f = lambda m: cario.raster(s.P, [k for k in s.P if re.fullmatch(f'L0_Z({m})', k)], ax=(2, 1, 0), sg=1, x0=z0, x1=z1, y0=.3, y1=1.4, d=d, near=-99)[0]; B, G = f('[a-z]?_(paint1|paint2|carbon|gloss|trim)'), f('[a-z]?_glass'); m = B.shape[1]; Y = .3 + (np.arange(B.shape[0]) + .5) * d; see = (G > .3) & (G > B - .002) & (Y[:, None] > .6)
        top = np.array([Y[np.argmax(see[:, j])] if see[:, j].sum() > 6 else np.nan for j in range(m)]); ok = ~np.isnan(top); j = np.arange(m); top = np.interp(j, j[ok], top[ok]); top = cv2.blur(cv2.medianBlur(top.astype('f4')[None], 5), (31, 1), borderType=cv2.BORDER_REPLICATE)[0]; base = int((.62 - .3) / d); lim = np.array([Y[base + np.argmax(np.append(B[base:, c] < np.median(B[base - 8:base + 8, c]) - .13, True)[:B.shape[0] - base])] if (B[base:, c] < np.median(B[base - 8:base + 8, c]) - .13).any() else 9 for c in range(m)]); top = np.minimum(top, cv2.blur(lim.astype('f4')[None], (9, 1), borderType=cv2.BORDER_REPLICATE)[0] - .012); Bf = cv2.GaussianBlur(np.where(B > .3, B, np.median(B[B > .3])).astype('f4'), (0, 0), 6)
        for l in s.lod(lods):
            n, k = int((z1 - z0) / (h * (1, 2)[l])) + 1, 7; J = np.linspace(0, m - 1, n).round().astype(int); V = []
            for q in J:
                for v in np.linspace(0, 1, k): y = y0 + (top[q] - .004 - y0) * v; V.append((Bf[min(int((y - .3) / d), B.shape[0] - 1), q] - off + .012 * np.cos(v * 9) * .5, y, z0 + (q + .5) * d))
                V.append((Bf[min(int((top[q] - .3) / d), B.shape[0] - 1), q] - .006, top[q] - .002, z0 + (q + .5) * d)) # верхняя полочка до стекла
            V = np.array(V); e = k + 1; a, b_ = np.meshgrid(np.arange(n - 1), np.arange(e - 1), indexing='ij'); a, b_ = a.ravel(), b_.ravel(); i = a * e + b_; T = np.concatenate([np.stack([i, i + e, i + e + 1], 1), np.stack([i, i + e + 1, i + 1], 1)]); N = np.tile([[-1., .12, 0]], (len(V), 1)); N[e - 1::e] = (-.2, 1, 0); s.put(l, 'trim', V, N, T, col, .8, 'in')
        s.log.append(f'обивка двери: верх {top.min():.3f}..{top.max():.3f}')
    def cap(s, k, r, x=.05): # знак в середине колеса: куски целиком ближе r к оси
        q = s.P.get(k)
        if q is None: return
        t = tris(q); pc = pieces(q); R = np.zeros(pc.max() + 1); np.maximum.at(R, pc, np.hypot(t[..., 1], t[..., 2]).max(1)); X = np.full(pc.max() + 1, -9.); np.maximum.at(X, pc, t[..., 0].max(1)); on = (R < r)[pc] & (X > x)[pc]
        if on.any(): s.log.append(f'{k[3:]} знак в центре: {cario.move(s.P, k, on, None)}')
    def bits(s, k, r, size): # обрывки надписей на шине: мелкие куски колеса дальше r от оси
        q = s.P.get(k)
        if q is None: return
        t = tris(q); pc = pieces(q); n = pc.max() + 1; R = np.full(n, 9.); np.minimum.at(R, pc, np.hypot(t[..., 1], t[..., 2]).min(1)); X = np.full(n, 9.); np.minimum.at(X, pc, t[..., 0].min(1)); lo = np.full((n, 3), 9.); hi = -lo; np.minimum.at(lo, pc, t.min(1)); np.maximum.at(hi, pc, t.max(1)); on = ((R > r) & (X > .05) & ((hi - lo).max(1) < size))[pc]
        if on.any(): s.log.append(f'{k[3:]} обрывки: {cario.move(s.P, k, on, None)}')
    def skirt(s, path, low, top, mat='trim', pan='t', step=.012, dn=.02, up=.01, col=None, lods=(0, 1)): # юбка между двумя деталями: путь (x, z) в плане, низ по верхней из точек low, верх по низу детали top; обе стороны
        def ys(k, X): T = np.concatenate([tris(s.P[q]) for q in s.P if re.fullmatch(f'L0_Z{k}', q)]).astype('f8'); A, B, C = T[:, 0], T[:, 1], T[:, 2]; d = (B[:, 2] - C[:, 2]) * (A[:, 0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (A[:, 2] - C[:, 2]); d = np.where(np.abs(d) < 1e-12, 1e-12, d); return [(lambda u, v: np.sort((u * A[:, 1] + v * B[:, 1] + (1 - u - v) * C[:, 1])[(u >= 0) & (v >= 0) & (u + v <= 1)]))(((B[:, 2] - C[:, 2]) * (x - C[:, 0]) + (C[:, 0] - B[:, 0]) * (z - C[:, 2])) / d, ((C[:, 2] - A[:, 2]) * (x - C[:, 0]) + (A[:, 0] - C[:, 0]) * (z - C[:, 2])) / d) for x, z in X]
        X = resample(path, step, 0); lo, hi = ys(low, X), ys(top, X); Q = []
        for (x, z), a, b in zip(X, lo, hi):
            b_ = [q for q in b if q > .74]; t = min(b_) if b_ else None; a = [q for q in a if q < (t if t else 9) + .02]
            if t is not None and a: Q.append((x, z, max(a) - dn, max(t + up, max(a) + .004)))
        Q = np.array(Q); Q[:, 2:] = cv2.blur(Q[:, 2:].astype('f4'), (1, 3), borderType=cv2.BORDER_REPLICATE); n = len(Q); t = np.gradient(Q[:, :2], axis=0); N = np.stack([-t[:, 1], np.zeros(n), t[:, 0]], 1); N *= np.sign((N * np.stack([Q[:, 0], np.zeros(n), 0 * Q[:, 0]], 1)).sum(1).mean()) or 1; V = np.concatenate([Q[:, [0, 2, 1]], Q[:, [0, 3, 1]]]); i = np.arange(n - 1); T = np.concatenate([np.stack([i, i + 1, i + 1 + n], 1), np.stack([i, i + 1 + n, i + n], 1)])
        for l in s.lod(lods): s.put(l, mat, V, np.concatenate([N, N]), T, col, .75, pan)
        s.log.append(f'юбка: точек {n}, высота {(Q[:, 3] - Q[:, 2]).min():.3f}..{(Q[:, 3] - Q[:, 2]).max():.3f}')
    def letters(s, r=.3185): # обрывки букв на боковине шины: колесо красится в мастерской, а буквы от старой шины рваные
        n = 0
        for k in [k for k in s.P if re.match(r'L\d_Zsp\d_', k)]:
            q = s.P[k]; t = tris(q); a = np.hypot(t[..., 1], t[..., 2]); on = (a.min(1) > r - .035) & (a.max(1) > r) & (t[..., 0].min(1) > .10)
            if on.any(): n += cario.move(s.P, k, on, None)
        s.log.append(f'буквы на шине убрано {n}')
    def light_ao(s, m, box, v=.95, side=0): # тёмное пятно запечённой тени там, где убрана деталь
        for k in [k for k in s.P if re.fullmatch(f'L\\d_Z(?:{m})', k)]: p = s.P[k]['P']; on = (np.abs(p[:, 0]) >= box[0]) & (np.abs(p[:, 0]) <= box[1]) & (p[:, 1] >= box[2]) & (p[:, 1] <= box[3]) & (p[:, 2] >= box[4]) & (p[:, 2] <= box[5]) & (p[:, 0] * side >= 0); s.P[k]['ao'] = np.where(on, np.maximum(s.P[k]['ao'], v), s.P[k]['ao']).astype('f4')
    def under(s, keys, x, y, R, m=.004): # глубина для линзы радиуса R: самая низкая точка стекла над ней, минус запас
        d = .003; D = cario.raster(s.P, [k for k in s.P if re.fullmatch(f'L0_Z{keys}', k)], ax=(0, 1, 2), sg=1, x0=x - R, x1=x + R, y0=y - R, y1=y + R, d=d, near=-99)[0]; g = np.arange(D.shape[1]) * d - R; h = np.arange(D.shape[0]) * d - R; on = (g[None] ** 2 + h[:, None] ** 2 < R * R) & (D > -5); return float(np.percentile(D[on], 3)) - m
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
    def sign(s, text, x, y, h, zf, mat='chrome', up=.004, gap=.12, slant=.12, w=1., col=None, pan=None, lods=(0, 1), wght=800): # объёмная надпись своим шрифтом игры (OFL): середина (x, y), высота букв h, вылет up
        import io; from fontTools.ttLib import TTFont; from fontTools.varLib.instancer import instantiateVariableFont; from PIL import Image, ImageDraw, ImageFont
        q = io.BytesIO(); f = instantiateVariableFont(TTFont(f'{HERE}/../../game/assets/fonts/fire.woff2'), {'wght': wght}); f.flavor = None; f.save(q); q.seek(0); F = ImageFont.truetype(q, 400); L, at = [], 0.
        for ch in text: # очертания берутся с картинки: штрихи букв в шрифте лежат внахлёст
            im = Image.new('L', (700, 700)); ImageDraw.Draw(im).text((100, 100), ch, 255, F); C, tr = cv2.findContours((np.array(im) > 127).astype('u1'), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
            for j, c in enumerate(C):
                if tr[0][j][3] < 0: L.append([np.array([[1, -1]]) * cv2.approxPolyDP(C[v], 1.6, True)[:, 0].astype('f8') + (at, 0) for v in [j] + [v for v in range(len(C)) if tr[0][v][3] == j]])
            at += F.getlength(ch) * (1 + gap)
        A = np.concatenate([q for c in L for q in c]); lo, hi = A.min(0), A.max(0); k = h / (hi[1] - lo[1]); sg = -1 if s.rear else 1; to = lambda c: np.stack([x + sg * ((c[:, 0] - (lo[0] + hi[0]) / 2) * k * w + slant * (c[:, 1] - (lo[1] + hi[1]) / 2) * k), y + (c[:, 1] - (lo[1] + hi[1]) / 2) * k], 1); m, s.mir = s.mir, 0; o = s.count()[0]
        for c in L:
            c, *H = [to(q) for q in c]; s.letter(mat, c, H, zf, -up, h * .3, col, lods, pan)
            for q, u in [(c, 1)] + [(q, 0) for q in H]: s.wall(mat, q, zf, -up, .002, col, lods, step=h * .2, out=u, pan=pan, ao=.85)
        s.mir = m; s.log.append(f'надпись {text}: ширина {(hi[0] - lo[0]) * k * w:.3f}, граней {s.count()[0] - o}')
    def letter(s, mat, c, H, zf, d, step, col, lods, pan): # плоская буква: углы остаются на месте, лишних точек внутри нет
        def fine(c): n = len(c); return np.concatenate([c[i] + (c[(i + 1) % n] - c[i]) * np.arange(max(1, int(np.ceil(np.linalg.norm(c[(i + 1) % n] - c[i]) / step))))[:, None] / max(1, int(np.ceil(np.linalg.norm(c[(i + 1) % n] - c[i]) / step))) for i in range(n)])
        B = [fine(ccw(q)) for q in (c, *H)]; X = np.concatenate(B); T = Delaunay(X + np.random.default_rng(3).uniform(-1e-7, 1e-7, X.shape)).simplices; m = X[T].mean(1); ok = inside(B[0], m)
        for q in B[1:]: ok &= ~inside(q, m)
        for l in s.lod(lods): V, N = s.frame(X, zf, d); s.put(l, mat, s.lift(l, V, zf), N, T[ok], col, .95, pan)
    def plate(s, x, y, w, h, zf, pan='', up=.008, back=.014): # номерная рамка со своей надписью
        O = rr(x - w / 2, x + w / 2, y - h / 2, y + h / 2, .010); I = rr(x - w / 2 + .010, x + w / 2 - .010, y - h / 2 + .010, y + h / 2 - .010, .006); m, s.mir = s.mir, 0; c = (.022, .022, .025); L = (0, 1)
        s.sheet('gloss', O, zf, -up - .003, .03, c, L, hole=[I], pan=pan); s.wall('gloss', O, zf, -up - .003, back, c, L, out=1, pan=pan, step=.02); s.wall('gloss', I, zf, -up - .003, -up, c, (0,), pan=pan, step=.02); s.sheet('trim', I, zf, -up, .03, (.03, .03, .034), L, pan=pan); s.mir = m
        s.sign('FIRELAP', x, y, min(h * .34, w * .125), lambda X: zf(X) + (1 if s.rear else -1) * -up, 'chrome', up=.0015, gap=.12, pan=pan)
    def badge(s, x, y, r, zf, rim='chrome', core='gloss', col=None, pan=None, up=.003, sq=1.): # ничейный значок: круглая шайба с тремя косыми полосами
        m, s.mir = s.mir, 0; P = circ(x, y, r, 28, ry=r * sq); I = circ(x, y, r * .84, 28, ry=r * .84 * sq); lods = (0, 1)
        s.sheet(rim, P, zf, -up, r, None, lods, hole=[I], pan=pan); s.wall(rim, P, zf, -up, .003, None, lods, step=r * .25, out=1, pan=pan); s.wall(rim, I, zf, -up, -up * .3, None, lods, step=r * .3, pan=pan); s.sheet(core, I, zf, -up * .3, r, col, lods, pan=pan)
        for q, h in ((-.34, .40), (0, .52), (.34, .40)): c = np.array([(q - .11 - h * .28, -h), (q + .11 - h * .28, -h), (q + .11 + h * .28, h), (q - .11 + h * .28, h)]) * (r, r * sq) + (x, y); s.sheet(rim, c, zf, -up * 1.1, r, None, lods, pan=pan); s.wall(rim, c, zf, -up * 1.1, 0, None, (0,), step=r, out=1, pan=pan)
        s.mir = m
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
