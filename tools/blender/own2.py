"""Свои правки готовых машин под каждый кузов: e30 b1m m4 m6 m8 rs5 r8 etron a45 amggt sl65 ghost delta.
Фары и фонари строит lampkit2.py: стекло по поверхности кузова, корпус, светящиеся планки, линзы. Те же фигуры уходят в game/lamps2.js, поэтому свет совпадает с деталью.
python tools/blender/own2.py коды|all   берёт tools/blender/out/base2/<код>.glb (машина до этих правок, при первом запуске копируется из игры) и пишет game/assets/cars/<код>.glb"""
import json, os, re, shutil, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from cario import sub, tris, mid, move, pieces
from lampkit2 import *
from grille2 import edge, grille, plug
from wheel2 import brake, cap, hub_rr, lip, mesh, resmooth, spokes
from mirror2 import glass
from holes2 import sew
import arch2
from prune2 import prune
from wing2 import wing
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = f'{HERE}/../../game'
IDS = 'e30 b1m m4 m6 m8 rs5 r8 etron a45 amggt sl65 ghost delta'.split()
RED = (.030, .004, .005); RED2 = (.09, .010, .012); BLK = (.012, .012, .014); GREY = (.10, .10, .105)


class Side:
    """простая сторона машины без развёртки: круглые фары и всё, что ставится по точкам"""
    U = np.array([1., 0, 0])
    def __init__(o, P, s, end, lod='L0'): o.P, o.s, o.end, o.lod = P, s, end, lod
    def fwd(o, V): return np.asarray(V, 'f8') * [o.s, 1, o.end]
    back = fwd
    add = Lamp.add


def pick(P, end, box, mat, lod='L0', z=(-9, 9), by='piece', n=(0, 1e9), part=None, side=0, lum=None):
    """[(деталь, грани)] в рамке box (x0 x1 y0 y1 по модулю x). by: piece кусок целиком, face каждая грань"""
    out = []
    for k in list(P):
        if not re.match(lod + r'_Z(?!k)', k) or not re.search(mat, k) or (part is not None and not re.match(lod + f'_Z{part}_', k)): continue
        q = P[k]; t = tris(q)
        if by == 'piece':
            p = pieces(q); m = np.zeros(len(t), bool); c = np.bincount(p); lo = np.full((len(c), 3), 9.); hi = -lo; a = t.copy(); np.minimum.at(lo, p, a.min(1)); np.maximum.at(hi, p, a.max(1))
            X0 = np.where(lo[:, 0] * hi[:, 0] < 0, 0, np.minimum(abs(lo[:, 0]), abs(hi[:, 0]))); X1 = np.maximum(abs(lo[:, 0]), abs(hi[:, 0])); s = (lo[:, 0] + hi[:, 0]) * side >= 0
            m = ((X0 >= box[0]) & (X1 <= box[1]) & (lo[:, 1] >= box[2]) & (hi[:, 1] <= box[3]) & (lo[:, 2] >= z[0]) & (hi[:, 2] <= z[1]) & ((lo[:, 2] + hi[:, 2]) * end > 0) & (c >= n[0]) & (c <= n[1]) & s)[p]
        else:
            c = t.mean(1); m = (abs(c[:, 0]) >= box[0]) & (abs(c[:, 0]) <= box[1]) & (c[:, 1] >= box[2]) & (c[:, 1] <= box[3]) & (c[:, 2] >= z[0]) & (c[:, 2] <= z[1]) & (c[:, 2] * end > 0) & (c[:, 0] * side >= 0)
        if lum and 'col' in q: l = q['col'][q['I']].mean((1, 2)); m = m & (l >= lum[0]) & (l <= lum[1])
        if m.any(): out.append((k, m))
    return out


def to(P, end, box, mat, new, col=None, **k):
    """перекрасить или убрать (new=None) куски в рамке; new: материал или панель+материал ('t_paint1')"""
    n = 0
    for a, m in pick(P, end, box, mat, **k):
        b = None if new is None else (re.sub(r'_[a-z0-9]+$', '_' + new, a) if '_' not in new else a[:2] + '_Z' + new)
        n += move(P, a, m, b, col)
    return n


def rear(P, i, box, bars, yaw=35, deep=.034, col=RED, parts=(), glass='lensr', inner=None, dead=(), on=None, see=LAMPS, clear=.075, g=.025, lod1=True, face=-.0025, keep=None, z=None, fill=.012, mask=None, end=-1, sheet='brake', hide=None, area=None, punch=None, near=True, smooth=4, bh=.0045):
    """фонарь на обе стороны. bars [(фигуры, глубина)] светится, dead [(фигуры, глубина, материал, цвет)] не светится, parts [(фигуры, стекло)]"""
    out = []
    for s in (1, -1):
        o = Lamp(P, s, end, box, yaw, on=on, see=see, z=z, fill=fill, mask=mask, hide=hide, area=area, smooth=smooth); n0 = n = n1 = 0
        if near:
            n0 = o.clear(clear, keep=keep)
            if punch: o.punch(punch)
            n += o.body(deep, col, glass=glass, parts=parts, g=g)
            for L, d in bars: n += o.bar(L, d, deep, sheet, h=bh)
            for L, d, m, c in dead: n += o.bar(L, d, deep, m, col=c)
            if inner: n += inner(o) or 0
        if lod1: # соперник: та же лампа крупнее; издалека один лист, рисунок на нём чертит шейдер
            o.lod = 'L1'; o.clear(.09, .03, grow=.008); S = o.sheet(edge=.002, g=.06, h=.02, tol=.0015); o.D += .001
            if end < 0: n1 += o.top(sheet, S, face); n1 += o.wall('gloss', S, face, .02, -1, col=BLK)
            else: n1 += o.body(deep, col, glass=glass, g=.05); n1 += sum(o.bar(L, d, deep, sheet, h=.012, g=.05) for L, d in bars); n1 += (inner(o) or 0) if inner else 0
            o.lod = 'L2'; o.clear(.12, .05, grow=.012); S = o.sheet(edge=.002, g=.16, h=.04, tol=.004); n1 += o.top(sheet, S, face * 1.6)
        out.append(f'{o.area * 1e4:.0f}см2 -{n0} +{n}/{n1}')
    return ' | '.join(out)


def round_lamp(P, x, y, r, z, lod='L0', depth=.05, warm=1, bulb=.24, rim='chrome', n=32, ring=.0):
    """круглая фара: отражатель чашей (он и горит), колпачок лампы, ободок"""
    m = 0; n = n if lod == 'L0' else 14 if lod == 'L1' else 8
    for s in (1, -1):
        o = Side(P, s, 1, lod); c = (x, y, z); a = np.linspace(.12, 1, 6 if lod == 'L0' else 3); prof = [(r * t, -depth * (1 - t * t)) for t in a]
        m += lathe(o, 'head', c, prof, n)
        if lod != 'L2':
            m += disc(o, 'head', (x, y, z - depth * .985), r * .13, n, 0, 1)
            m += disc(o, 'chrome', (x, y, z - depth * .5), r * bulb, n // 2, r * .08, 2, col=(.55, .55, .56)); m += lathe(o, rim, c, [(r, 0), (r * 1.03, .006), (r * 1.10, .005), (r * 1.13, -.012)], n, col=None if rim == 'chrome' else BLK)
    return m


# ------------------------------------------------------------------ машины
CAR, LIGHT = {}, {}
def car(f): CAR[f.__name__] = f; return f
def flat(L): return [q for a in L for q in (a[0] if isinstance(a[0], list) else [a]) if not callable(q)]



REFL = (.26, .008, .010) # красный катафот: сам не горит, только отражает


def lens2(o, x, y, r, z, bez='chrome', back=.03, n=24, dome=.4, col=None):
    """линза прожектора по точке: купол, кольцо, труба назад"""
    c = (x, y, z); m = disc(o, 'head', c, r, n, r * dome, 3 if n > 16 else 1); m += lathe(o, bez, c, [(r * .97, 0), (r * 1.05, .005), (r * 1.18, .003), (r * 1.22, -.006)], n, col=col)
    return m + lathe(o, 'gloss', c, [(r * 1.22, -.006), (r * 1.25, -back)], n, col=(.03, .03, .033), ao=.7)


def rings(P, L, dome=.4, lods=('L0', 'L1', 'L2')):
    """линзы и кольца по точкам на обе стороны: L [(x, y, z линзы, радиус линзы, радиус кольца или 0, ширина кольца, z кольца)]"""
    n = 0
    for lod in lods:
        for s in (1, -1):
            o = Side(P, s, 1, lod)
            for x, y, z, r, R, w, zr in L:
                m = {'L0': 28, 'L1': 12, 'L2': 6}[lod]; n += lens2(o, x, y, r, z, n=m, dome=dome) if lod != 'L2' else disc(o, 'head', (x, y, z), r, m)
                if R and lod != 'L2': n += lathe(o, 'head', (x, y, zr), [(R - w, -.004), (R - w * .5, .001), (R + w * .5, .001), (R + w, -.004)], 40 if lod == 'L0' else 16)
    return n


def carve(P, end, mats, C, z=(0, 9), lod='L0'):
    """вырезать в деталях круги C [(x по модулю, y, r)]: проём под круглую фару, ровный край. Режутся только грани, которых круг касается"""
    n = 0; C = [(s * x, y, r) for x, y, r in C for s in (1, -1)]; f = lambda x, y: np.min([np.hypot(x - a, y - b) - r for a, b, r in C], 0)
    for k in [k for k in P if re.match(lod + r'_Z', k) and re.search(mats, k)]:
        q = P[k]; t = tris(q); c = t.mean(1); d = np.full(len(t), 9.)
        for a, b, r in C:
            A, B, D = t[:, 0, :2], t[:, 1, :2], t[:, 2, :2]; p = np.array([a, b]); e = lambda u, v: (v[:, 0] - u[:, 0]) * (p[1] - u[:, 1]) - (v[:, 1] - u[:, 1]) * (p[0] - u[:, 0]); g = np.stack([e(A, B), e(B, D), e(D, A)], 1); ins = (g >= 0).all(1) | (g <= 0).all(1)
            w = np.min([seg2(p, u, v) for u, v in ((A, B), (B, D), (D, A))], 0); d = np.minimum(d, np.where(ins, -r, w - r))
        m = (c[:, 2] * end > z[0]) & (c[:, 2] * end < z[1]) & (d < 0)
        if not m.any(): continue
        w = sub(q, m); r = sub(q, ~m); E = [e for e in w if e not in ('P', 'N', 'I')]; V, T, _ = cut(np.concatenate([w['P'], w['N']] + [np.asarray(w[e], 'f8').reshape(len(w['P']), -1) for e in E], 1).astype('f8'), w['I'], lambda v: -f(v[:, 0], v[:, 1]), .008 if lod == 'L0' else .03, tol=.0012 if lod == 'L0' else .005); n += len(T) - int(m.sum())
        if len(T):
            g = dict(P=V[:, :3].astype('f4'), N=V[:, 3:6].astype('f4'), I=T.astype('i4')); j = 6
            for e in E: h = int(np.prod(w[e].shape[1:])) or 1; g[e] = V[:, j:j + h].reshape((len(V),) + w[e].shape[1:]).astype(w[e].dtype); j += h
            P[k] = cario.join(r, g) if r is not None else g
        elif r is None: del P[k]
        else: P[k] = r
    return n


def seg2(p, a, b): e = b - a; t = np.clip(((p - a) * e).sum(1) / np.maximum((e * e).sum(1), 1e-12), 0, 1); return np.hypot(*(p - a - e * t[:, None]).T)


INFO = {} # размеры текущей машины (hubs, W): можно править в записи машины, попадут в файл; потом blink_pack.py


def warp(P, box, f, mats='_paint1$', lod='L[012]', z=(0, 9)):
    """сдвинуть точки в рамке box (x по модулю) по правилу f(x, y, z) -> x, y, z"""
    n = 0
    for k in P:
        if not re.match(lod + r'_Z(?!k|w|st|ty|dc|cl|sp|in)', k) or not re.search(mats, k): continue
        V = P[k]['P']; X = np.abs(V[:, 0]); m = (X >= box[0]) & (X <= box[1]) & (V[:, 1] >= box[2]) & (V[:, 1] <= box[3]) & (V[:, 2] >= z[0]) & (V[:, 2] <= z[1])
        if m.any(): V = V.copy(); x, y, w = f(X[m], V[m, 1], V[m, 2]); V[m] = np.stack([x * np.sign(V[m, 0]), y, w], 1); P[k]['P'] = V.astype('f4'); n += int(m.sum())
    return n


def sidex(P, z0, z1, y0, y1, d=.004, lod='L0', mat=r'_(paint1|paint2|gloss|trim|carbon|inner)$'):
    """самый наружный x кузова слева по (y, z): функция"""
    R = {k: dict(P=np.stack([-q['P'][:, 2], q['P'][:, 1], q['P'][:, 0]], 1).astype('f4'), I=q['I']) for k, q in P.items() if re.match(lod + r'_Z(?!k|in|st|sp|ty|dc|cl|f_|y)', k) and re.search(mat, k)}
    D = cario.raster(R, list(R), x0=-z1, x1=-z0, y0=y0, y1=y1, d=d, near=-9)[0]
    return lambda y, z: nd.map_coordinates(D, [(np.asarray(y) - y0) / d - .5, (-np.asarray(z) + z1) / d - .5], order=1, mode='nearest')


def skin(P, f, ins, z, y, mat='paint1', lod='L0', g=.03, h=.006, part='', lip=.05, tol=.0008):
    """кусок кузова сбоку: x = f(y, z), там где ins(y, z) < 0. По краю отворот внутрь шириной lip. На обе стороны"""
    n = 0; G = grid(-z[1], -z[0], y[0], y[1], g if lod == 'L0' else g * 2 if lod == 'L1' else g * 4); V, T, E = cut(*G, lambda v: ins(v[:, 1], -v[:, 0]), h if lod == 'L0' else h * 4, tol=tol if lod == 'L0' else tol * 6)
    e = .004; X = f(V[:, 1], -V[:, 0]); fz = (f(V[:, 1], -V[:, 0] + e) - f(V[:, 1], -V[:, 0] - e)) / 2 / e; fy = (f(V[:, 1] + e, -V[:, 0]) - f(V[:, 1] - e, -V[:, 0])) / 2 / e
    N = np.stack([np.ones_like(X), -fy, -fz], 1); N /= np.linalg.norm(N, axis=1, keepdims=True); W = np.stack([X, V[:, 1], -V[:, 0]], 1)
    for s in (1, -1):
        def put(m, W, N, T, ao=1., col=None):
            k = f'{lod}_Z{part}_{m}'; T = T if s > 0 else T[:, ::-1]; q = dict(P=(W * [s, 1, 1]).astype('f4'), N=(N * [s, 1, 1]).astype('f4'), I=T.astype('i4'), ao=np.full(len(W), ao, 'f4'))
            if col is not None: q['col'] = np.tile(np.array(col, 'f4'), (len(W), 1))
            t = P.get(k)
            if t is not None:
                for e in {*t, *q} - {'P', 'N', 'I'}:
                    for c, r in ((t, q), (q, t)):
                        if e not in c: c[e] = np.full((len(c['P']),) + r[e].shape[1:], {'ao': .9, 'col': .02}.get(e, 0), 'f4')
                q = cario.join(t, q)
            P[k] = q; return len(T)
        n += put(mat, W, N, T)
        if lip and len(E): # отворот: из точек края внутрь
            i, r = np.unique(E, return_inverse=True); r = r.reshape(-1, 2); m = len(i); A = W[i]; B = A - [lip, 0, 0]; d = np.zeros((m, 2)); t = V[E[:, 1], :2] - V[E[:, 0], :2]
            for j in (0, 1): np.add.at(d, r[:, j], t)
            w = np.stack([0 * d[:, 0], -d[:, 0], -d[:, 1]], 1); w /= np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-9); F = np.concatenate([np.stack([r[:, 0], r[:, 0] + m, r[:, 1] + m], 1), np.stack([r[:, 0], r[:, 1] + m, r[:, 1]], 1)])
            n += put('gloss', np.concatenate([A, B]), np.concatenate([w, w]), F, .8, (.02, .02, .022)) + put('gloss', np.concatenate([A, B]), -np.concatenate([w, w]), F[:, ::-1], .8, (.02, .02, .022))
    return n


def soft(P, mats, box, z=(-9, 9), lod='L0', deg=50, eps=2e-4):
    """сгладить нормали: грани мельче deg градусов между собой читаются одной поверхностью (было гранёным стеклом)"""
    n = 0
    for k in list(P):
        if not re.match(lod + r'_Z(?!k)', k) or not re.search(mats, k): continue
        q = P[k]; t = tris(q); c = t.mean(1); m = (abs(c[:, 0]) >= box[0]) & (abs(c[:, 0]) <= box[1]) & (c[:, 1] >= box[2]) & (c[:, 1] <= box[3]) & (c[:, 2] >= z[0]) & (c[:, 2] <= z[1])
        if not m.any(): continue
        i = np.nonzero(m)[0]; T = q['I'][i]; f = t[i].astype('f8'); fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); ln = np.linalg.norm(fn, axis=1, keepdims=True); un = fn / np.maximum(ln, 1e-12)
        _, w = np.unique(np.round(q['P'][T.ravel()] / eps).astype('i8'), axis=0, return_inverse=True); w = w.ravel(); fi = np.repeat(np.arange(len(T)), 3); o = np.argsort(w, kind='stable'); b = np.split(o, np.cumsum(np.bincount(w))[:-1]); N = np.zeros((len(w), 3)); C = np.cos(np.radians(deg))
        for g in b: u = un[fi[g]]; N[g] = ((u @ u.T) > C).astype('f8') @ fn[fi[g]]
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); a = {e: q[e][T.ravel()] for e in q if e != 'I'}; a['N'] = N.astype('f4'); R_ = np.concatenate([np.round(np.asarray(a[e], 'f8').reshape(len(w), -1), 4) for e in a], 1); _, u, r_ = np.unique(R_, axis=0, return_index=True, return_inverse=True); a = {e: v[u] for e, v in a.items()}; a['I'] = r_.ravel().reshape(-1, 3).astype('i4')
        r = sub(q, ~m); P[k] = cario.join(r, a) if r is not None else a; n += len(i)
    return n


def bore(P, x, y, rx, ry, z, mats='_trim$', deep=.09, wall=.004, lod='L0', col=(.06, .055, .05)):
    """труба выхлопа насквозь: крышка в торце снимается, внутрь идёт тёмная стенка, в глубине темнота. z край трубы"""
    m = 0; k0 = [k for k in P if re.match(lod + '_Z_', k) and re.search(mats, k)]
    for k in k0:
        q = P[k]; t = tris(q); c = t.mean(1); r = np.hypot((np.abs(t[..., 0]) - x) / rx, (t[..., 1] - y) / ry); w = (r.min(1) < .6) & (r.max(1) < 1.02) & (abs(c[:, 2] - z) < .10)
        if w.any(): m += int(w.sum()); a = sub(q, ~w); (P.pop(k) if a is None else P.__setitem__(k, a))
    n = 32 if lod == 'L0' else 12; a = np.arange(n) / n * 2 * np.pi; C, S = np.cos(a), np.sin(a)
    for s in (1, -1):
        o = Side(P, s, -1, lod); V, N, T = [], [], []
        for i, (g, d, dark) in enumerate(((1, 0, 0), (1 - wall / rx, 0, 0), (1 - wall / rx, 0, 1), (.9, -deep, 1))):
            for j in range(n): V.append((rx * g * C[j], ry * g * S[j], d)); N.append((0, 0, 1) if not dark else (-C[j], -S[j], .1))
        for b in (0, 2):
            for j in range(n): k = (j + 1) % n; p = b * n; T += [(p + j, p + n + k, p + n + j), (p + j, p + k, p + n + k)] if b else [(p + j, p + n + j, p + n + k), (p + j, p + n + k, p + k)]
        V, N, T = np.array(V), np.array(N, 'f8'), np.array(T); q = V[T]; f = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); b = (f * N[T[:, 0]]).sum(1) < 0; T[b] = T[b][:, ::-1]
        t0 = T[T.max(1) < 2 * n]; t1 = T[T.min(1) >= 2 * n]
        m += raw(o, 'chrome', V, N, t0, (x, y, z), (.45, .45, .46), 1, ''); m += raw(o, 'trim', V, N, t1, (x, y, z), col, .5, ''); m += disc(o, 'gap', (x, y, z + deep * .98), min(rx, ry) * .0 + max(rx, ry) * .92, n, col=(.004, .004, .004))
    return m


def wipe(P, end, box, mats=r'_(head|brake)$', z=(-9, 9), lods=('L0', 'L1', 'L2'), by='face'): return sum(to(P, end, box, mats, None, lod=l, z=z, by=by) for l in lods)


def insert(P, box, L, on, d, deep, yaw=35, mat='brake', col=None, **k):
    """добавить светящиеся планки в готовую лампу по поверхности деталей on; d < 0: заподлицо со стеклом"""
    return sum(Lamp(P, s, -1, box, yaw, on=on, see=on, **k).bar(L, d, deep, mat, col=col) for s in (1, -1))


@car
def m4(P):
    B = ['pt', .0115, .37, .868, .47, .852, .62, .840, .80, .830, .826, .845, .834, .905]
    W = [['ba', .752, .895, .040, .010, .004], ['br', .738, .869, .034, .008, .003]]; LIGHT['m4'] = dict(r=[B, *W], f=[['pd', .009, .538, .608, .562, .595, .655, .600, .688, .640, .678, .684], ['pd', .009, .705, .624, .742, .608, .800, .613, .838, .625, .860, .665, .848, .706], ['bl', .605, .627, .036, .012, .004], ['bl', .788, .642, .024, .011, .004]])
    out = [rear(P, 'm4', (.25, .92, .78, .96), [([B], .012)], fill=.003)]
    to(P, -1, (.75, .95, .30, .70), '_brake$', 'gloss', REFL); wipe(P, 1, (.4, .95, .5, .8))
    # тёмное окно над дугой: за чистым стеклом поворотник и задний ход, торчавшие обрывки убраны
    to(P, -1, (.60, .87, .84, .94), '_glass$', 'lens', z=(-2.36, -1.9), n=(100, 200)); to(P, -1, (.66, .80, .845, .915), '_tex$', None, n=(20, 30)); to(P, -1, (.64, .84, .82, .95), '_inner$', None, part='f', by='face', z=(-2.11, -2.09)); out.append(insert(P, (.62, .87, .84, .94), W, r'_lens$', .008, .017))
    to(P, 1, (.52, .90, .58, .73), '_tex$', 'head', z=(1.99, 2.32)); to(P, 1, (.535, .70, .58, .69), '_trim$', 'head', z=(2.19, 2.30), n=(15, 40)); to(P, 1, (.70, .87, .60, .715), '_trim$', 'head', z=(2.07, 2.21), n=(15, 40))
    return out


@car
def e30(P):
    # свои отражатели в пять ячеек уже есть: горят они сами. Снаружи внутрь: поворотник, два габарита, стоп, задний ход
    LIGHT['e30'] = dict(warm=1, r=[['ba', .688, .70, .028, .070, .01], ['bt', .617, .70, .030, .070, .012], ['bt', .530, .70, .048, .070, .014], ['bs', .428, .70, .048, .070, .014], ['br', .343, .70, .026, .070, .010]], f=[['ol', .397, .642, .072], ['ol', .571, .642, .072]])
    n = to(P, -1, (.30, .74, .60, .80), '_chrome$', 'brake', z=(-2.2, -2.0))
    wipe(P, 1, (.30, .68, .54, .74), r'_(head|chrome)$', z=(1.9, 2.1)); to(P, 1, (.29, .68, .54, .74), '_trim$', None, z=(1.99, 2.09), n=(30, 45)); to(P, 1, (.30, .68, .62, .72), '_trim$', None, z=(2.04, 2.13), n=(28, 45), part='h')
    for l in ('L0', 'L1', 'L2'):
        if l != 'L2': carve(P, 1, 'Z[bh]?_(trim|gloss)$', [(.397, .642, .080), (.571, .642, .080)], z=(1.97, 2.2), lod=l) # решётка заходила углами на фары
        round_lamp(P, .397, .642, .072, 2.060, l); round_lamp(P, .571, .642, .072, 2.020, l)
    r = rear(P, 'e30', (.30, .74, .60, .80), [], near=False, yaw=25)
    return [n, r]


@car
def b1m(P):
    A = ['pt', .0085, .505, .958, .735, .958, .765, .945, .768, .888]; C = ['pt', .0085, .525, .921, .700, .921, .722, .908, .724, .880]
    LIGHT['b1m'] = dict(r=[A, C, ['bs', .620, .888, .055, .009, .004], ['br', .530, .888, .022, .009, .004]], f=[['rd', .521, .736, .043, .0055], ['rd', .652, .729, .056, .006], ['ol', .521, .736, .027], ['ol', .652, .729, .037]])
    # чёткий край фонаря: трапеция E82, внутренний край по крышке багажника
    ar = poly([(.462, .866), (.468, .858), (.700, .857), (.745, .864), (.772, .882), (.790, .908), (.797, .938), (.790, .966), (.768, .984), (.725, .991), (.522, .990)])
    out = [rear(P, 'b1m', (.42, .84, .84, 1.01), [([A, C], .012), ([['bs', .620, .888, .055, .009, .004], ['br', .530, .888, .022, .009, .004]], .018)], yaw=30, area=ar, punch=r'_(paint1|gloss|trim|chrome|inner)$', on=r'_(lensr|paint1)$', smooth=6, parts=[([['b.', .530, .888, .030, .014, .005]], 'lens')])]
    wipe(P, 1, (.40, .86, .62, .85)); to(P, 1, (.46, .58, .68, .79), '_chrome$', None, z=(1.985, 2.015), n=(6, 65)); to(P, 1, (.57, .73, .66, .81), '_chrome$', None, z=(1.89, 1.965), n=(90, 100))
    rings(P, [(.521, .736, 1.990, .027, .043, .0045, 2.005), (.652, .729, 1.930, .037, .056, .005, 1.955)])
    # соты заходили зубцами на краску
    return out + [edge(P, 1, (.36, .80, .22, .56), (.55, .40), yaw=8), edge(P, 1, (-.42, .42, .18, .40), (0, .30), mid=1, lim=poly([(-.5, .246), (-.3, .240), (0, .238), (.3, .240), (.5, .246), (.5, .45), (-.5, .45)]))]


@car
def m6(P):
    # три дуги повторяют край фонаря, внизу у крышки задний ход
    a = ['pt', .0075, .585, .772, .790, .772, .812, .795, .806, .845, .775, .888]; b = ['pt', .0075, .640, .803, .755, .803, .775, .818, .770, .850, .744, .885]; c = ['pt', .007, .690, .833, .730, .833, .740, .845, .728, .872]
    LIGHT['m6'] = dict(r=[a, b, c, ['br', .575, .800, .026, .008, .004]], f=[['rd', .617, .636, .039, .005], ['rd', .747, .623, .049, .0055], ['ol', .617, .636, .025], ['ol', .747, .623, .032]])
    out = [rear(P, 'm6', (.47, .90, .72, .95), [([a, b], .012), ([c], .012), ([['br', .575, .800, .026, .008, .004]], .018)], yaw=35, parts=[([['b.', .575, .800, .033, .014, .005]], 'lens')], fill=.02)]
    wipe(P, 1, (.5, .92, .5, .74)); rings(P, [(.617, .636, 2.185, .025, .039, .005, 2.205), (.747, .623, 2.085, .032, .049, .0055, 2.105)])
    for l in ('L0', 'L1'): to(P, 1, (.80, .85, .95, 1.03), '_inner$', 'paint1', lod=l, part='m', z=(.5, .6))
    # рваные щели вокруг площадок номера закрыты, в нижнем проёме вместо обрывков целые соты
    out += [bore(P, x, .310, .0405, .0405, -2.426, mats='_chrome$') for x in (.6035, .503)] # трубы были заглушены светлым
    return out + [plug(P, 1, [(-.36, .470), (.36, .470), (.36, .494), (-.36, .494)], mid=1), plug(P, 1, [(.31, .387), (.365, .387), (.365, .485), (.31, .485)]), plug(P, -1, [(.33, .55), (.43, .55), (.43, .63), (.33, .63)]), plug(P, -1, [(-.32, .534), (.32, .534), (.32, .550), (-.32, .550)], mid=1),
        grille(P, 1, (-.62, .62, .12, .42), (0, .30), cell=.030, w=.004, mid=1, deep=.02)]


@car
def m8(P):
    a = ['pt', .0125, .350, .890, .420, .864, .560, .858, .790, .862, .838, .880, .858, .915, .845, .965]
    LIGHT['m8'] = dict(r=[a, ['bs', .47, .905, .10, .005, .003], ['ba', .73, .925, .05, .006, .003], ['br', .565, .912, .04, .006, .003]], f=[['pd', .007, .582, .667, .612, .650, .705, .660, .728, .695, .735, .738], ['pd', .007, .745, .688, .770, .668, .872, .685, .902, .738, .890, .770], ['bl', .660, .684, .036, .010, .004], ['bl', .815, .710, .036, .010, .004], ['bl', .663, .713, .027, .011, .004], ['bl', .818, .740, .027, .011, .004]])
    out = [rear(P, 'm8', (.28, .95, .82, 1.02), [([a], .012), (LIGHT['m8']['r'][1:], .020)], yaw=38, fill=.003, see=r'_(lens|lensr|brake|texe|trim|gloss|chrome)$', on=r'_(brake|texe|trim)$', area=None, mask=poly([(.300, .892), (.318, .872), (.392, .8385), (.80, .8395), (.875, .848), (.905, .88), (.905, .965), (.885, 1.005), (.83, 1.005), (.800, .985), (.788, .9635), (.40, .945), (.335, .925)]))]
    to(P, -1, (.30, .92, .83, 1.01), '_texe$', None); to(P, -1, (.60, .70, .93, .95), '_trim$', None, z=(-2.36, -2.31), n=(1, 8))
    to(P, -1, (.25, .64, .72, .90), '_trim$', None, part='t', n=(30, 36)); out.append(plug(P, -1, [(.20, .722), (.52, .722), (.52, .760), (.20, .760)])) # щель под крышкой багажника
    to(P, -1, (.45, .85, .60, .72), '_(brake|texe)$', 'gloss', REFL); wipe(P, 1, (.5, .94, .6, .82))
    for l in ('L0', 'L1'): to(P, 1, (.57, .92, .63, .79), '_chrome$', 'head', z=(1.95, 2.26), n=(20, 125), lod=l, part='')
    return out


@car
def rs5(P):
    S = [['br' if i < 2 else 'bt', round(.350 + i * .0373, 4), .889, .0118, .036, .003] for i in range(14)]; a = ['pt', .0065, .470, .848, .590, .8335, .845, .8335]
    LIGHT['rs5'] = dict(r=[*S, a], f=[['pd', .0055, .490, .690, .552, .652, .600, .643, .842, .664, .846, .742], ['bl', .640, .686, .036, .020, .006], ['bl', .765, .710, .036, .020, .006]])
    ar = poly([(.302, .913), (.345, .934), (.480, .943), (.700, .947), (.800, .938), (.845, .925), (.866, .880), (.866, .824), (.855, .818), (.590, .822), (.455, .846), (.395, .853), (.352, .868)])
    return [emblem(P, 'L0_Z_chrome', 1, .56, .69), emblem(P, 'L0_Z_chrome', -1, .93, 1.03), rear(P, 'rs5', (.28, .90, .78, .97), [(S, .013), ([a], .010)], yaw=30, area=ar, see=r'_(lens|lensr|brake|gloss|trim|chrome)$', on='_lensr$', smooth=6, parts=[([['b.', .3685, .889, .0315, .040, .004]], 'lens')]), to(P, -1, (.35, .60, .80, .87), '_gloss$', None, n=(70, 85)), to(P, -1, (.40, .55, .82, .845), '_brake$', None, n=(8, 12)), to(P, 1, (.66, .95, .72, .76), '_trim$', None, z=(1.3, 1.56), n=(1, 3)), wipe(P, 1, (.45, .9, .6, .82)), to(P, 1, (.46, .88, .62, .80), '_trim$', 'head', z=(1.8, 2.32), by='face', lum=(.2, .5)),
        to(P, 1, (.59, .69, .65, .72), '_chrome$', 'head', z=(2.13, 2.15), n=(25, 35)), to(P, 1, (.72, .81, .68, .74), '_chrome$', 'head', z=(2.01, 2.04), n=(20, 32))]


@car
def sl65(P):
    # верх красный, посередине светлая полоса с задним ходом и поворотником, внизу два ряда диодов
    lo = [['bt', .625, .602, .150, .0075, .003], ['bt', .632, .578, .165, .0075, .003]]; up = [['pt', .008, .660, .722, .735, .722, .742, .748]]; md = [['br', .625, .664, .055, .010, .004], ['ba', .758, .664, .030, .010, .004]]
    LIGHT['sl65'] = dict(r=lo + up + [['bs', .700, .7425, .020, .006, .003]] + md, f=[['ol', .637, .506, .032], ['ol', .777, .525, .030], ['rd', .777, .525, .037, .003]])
    out = [rear(P, 'sl65', (.36, .90, .52, .82), [(lo, .012), (up + [['bs', .700, .7425, .020, .006, .003]], .012), (md, .022)], yaw=35, parts=[([['b.', .66, .664, .30, .021, .002]], 'lens')], see=r'_(lens|lensr|brake|tex)$', on='_lensr$', g=.05, bh=.010)]
    wipe(P, 1, (.5, .92, .42, .74)); to(P, 1, (.54, .72, .44, .57), '_tex$', None, z=(1.98, 2.08), n=(40, 60)); to(P, 1, (.73, .82, .48, .57), '_tex$', None, z=(1.99, 2.01), n=(14, 18))
    for s_ in (1, -1): # корпус фары заново: внутри торчали обрывки крыла и просвечивала краска
        o = Lamp(P, s_, 1, (.48, .94, .42, .74), 30, on=r'_lens$', see=r'_lens$', smooth=14); o.clear(.12); o.body(.105, (.030, .030, .033), glass='lens', g=.045); o.bar([['pt', .0045, .560, .568, .660, .590, .760, .606, .868, .622]], .030, .105, 'chrome', col=(.5, .5, .52), h=.008, g=.05)
    for l in ('L0', 'L1', 'L2'): round_lamp(P, .637, .506, .036, 2.085, l, depth=.03)
    rings(P, [(.777, .525, 2.004, .028, .037, .003, 2.008)])
    C = r'_(paint1|chrome)$'; out += [bore(P, .5965, .194, .076, .060, -2.300), soft(P, '_paint1$', (0, .34, .55, .80), z=(-2.5, -1.9), deg=35)]
    to(P, -1, (.55, 1.06, .06, .72), '_tex$', 'trim', (.012, .012, .013), by='face', z=(-1.80, -.80)); to(P, 1, (.50, 1.05, .06, .74), '_tex$', 'trim', (.012, .012, .013), by='face', z=(.85, 1.85)) # серая картинка подкрылков
    for k in P: P[k]['P'][:, 1] = np.maximum(P[k]['P'][:, 1], .0515) if re.match(r'L\d_Z_tex$', k) else P[k]['P'][:, 1] # днище было на миллиметр ниже нормы
    # соты нижних проёмов ровно по краю, за верхней решёткой тёмная стенка (был виден коричневый отсек)
    return out + [edge(P, 1, (-.56, .56, .08, .36), (0, .20), mid=1), edge(P, 1, (.48, .98, .08, .36), (.68, .24), yaw=25, behind=.05, lim=poly([(.50, .338), (.825, .338), (.888, .20), (.900, .105), (.50, .105)])),
        plug(P, 1, [(-.50, .43), (.50, .43), (.53, .64), (-.53, .64)], deep=.07, mat='trim', mid=1, on='_(paint1|chrome)$', lod=('L0',), gap=.25, g=.08)]


@car
def delta(P):
    a = [['ba', .690, .850, .044, .025, .008]]; b = [['bt', .682, .760, .066, .036, .010]]; c = [['bs', .722, .655, .040, .040, .010]]; d = [['br', .633, .655, .030, .040, .010]]
    LIGHT['delta'] = dict(warm=1, r=a + b + c + d, f=[['ol', .478, .690, .057], ['ol', .620, .690, .057], ['ol', .096, .733, .060], ['ol', .278, .733, .060]])
    out = [rear(P, 'delta', (.56, .80, .59, .90), [(a, .016), (b, .016), (c + d, .016)], yaw=18, deep=.030, parts=[([['b.', .69, .86, .2, .047, .001]], 'lenso'), ([['b.', .590, .655, .0745, .051, .001]], 'lens')])]
    wipe(P, 1, (0, .72, .60, .85)); to(P, 1, (0, .70, .62, .82), '_trim$', None, z=(1.88, 2.065), n=(270, 360)); to(P, 1, (0, .70, .62, .82), '_tex$', None, z=(2.05, 2.07), n=(1, 3)); to(P, 1, (.40, .70, .62, .76), '_chrome$', None, z=(1.85, 1.91))
    # брызговики сзади: от листа оставалась одна рамка; обломки под бампером убраны
    for l in ('L0', 'L1'): to(P, -1, (.60, .92, .10, .62), '_trim$', None, z=(-1.76, -1.59), lod=l, part='', n=(20, 120))
    to(P, -1, (.50, .92, .10, .285), '_inner$', None, part='', by='face', z=(-1.80, -1.60)); flap(P, .645, .868, [(.50, -1.688), (.40, -1.716), (.30, -1.731), (.20, -1.739), (.120, -1.742)]); to(P, -1, (.50, .59, .29, .36), '_trim$', None, z=(-1.90, -1.84), n=(20, 30))
    # переднее колесо: спицы закрывал рваный чёрный диск; ставим то же литьё, что сзади
    for l in ('L0', 'L1', 'L2'):
        for k in [k for k in P if k.startswith(l + '_Zsp0_')]: del P[k]
        for k in [k for k in P if k.startswith(l + '_Zsp1_')]: P[k.replace('_Zsp1_', '_Zsp0_')] = {e: v.copy() for e, v in P[k].items()}
    INFO['bd'] = [INFO['bd'][1]] * 2; INFO['rr'] = [INFO['rr'][1]] * 2
    for l in ('L0', 'L1'): carve(P, 1, r'Zy?_(trim|chrome)$', [(.096, .733, .0585), (.278, .733, .0585)], z=(2.004, 2.2), lod=l)
    to(P, 1, (.46, .60, .30, .40), '_trim$', 'chrome', (.62, .62, .63), z=(1.92, 1.98), n=(50, 70))
    for l in ('L0', 'L1', 'L2'):
        for x, y, r, z in ((.478, .690, .057, 1.898), (.620, .690, .057, 1.896), (.096, .733, .060, 2.050), (.278, .733, .060, 2.050)): round_lamp(P, x, y, r, z, l, depth=.04, n=28)
    return out


@car
def r8(P):
    # Gen 2: внизу сужающаяся полоса с двумя поднятыми зубцами, над ней ячейки стопа, у наружного края задний ход
    a = ['pt', .0085, .400, .8325, .600, .829, .852, .8215, .860, .890]; b = ['pt', .0065, .741, .829, .747, .892]; S = [['bs', x, .869, .030, .013, .004] for x in (.485, .565, .645)] + [['bs', .706, .869, .018, .013, .004]]; d = ['br', .800, .860, .026, .012, .004]
    LIGHT['r8'] = dict(r=[a, b, *S, d], f=[['pd', .0055, .495, .634, .600, .650, .836, .686], ['bd', .848, .627, .0045, .045, .002], ['bd', .741, .624, .0055, .036, .002], ['bl', .794, .622, .017, .027, .008], ['bl', .701, .607, .0125, .0185, .004], ['bl', .660, .605, .0125, .0185, .004], ['bl', .617, .603, .0125, .0185, .004]])
    # клыки губы убраны до низкого ребра; крыло за задним колесом доведено донизу: раньше шина торчала из-за бампера открытой
    fang = warp(P, (.755, .816, .30, .44), lambda x, y, z: (x, .30 + (y - .30) * .10, z), z=(1.87, 2.07)); INFO['hubs'] = [[.896, 1.186], [-.896, 1.186], [.985, -1.596], [-.985, -1.596]]; INFO['W'] = [1.251, 1.12]; sk = 0
    for k in [k for k in P if re.match(r'L\d_Zb_trim$', k)]: # от клыков оставались торчащие чёрные клинья
        t = tris(P[k]); X = abs(t[:, :, 0]); m = (X.min(1) > .735) & (X.max(1) < .81) & (t[:, :, 1].min(1) > .17) & (t[:, :, 1].max(1) > .40) & (t[:, :, 1].max(1) < .445) & (t[:, :, 2].min(1) > 1.85) & (t[:, :, 2].max(1) < 2.08); q = sub(P[k], ~m); P[k] = q if q is not None else P[k]
    for k in [k for k in P if re.match(r'L\d_Z_gloss$', k)]: # зеркальная плита сразу за сотами: теперь матовая и глубже
        t = tris(P[k]); m = (t[:, :, 2].min(1) > 2.10) & (t[:, :, 2].max(1) < 2.22) & (abs(t[:, :, 0]).max(1) < .48) & (t[:, :, 1].min(1) > .27) & (t[:, :, 1].max(1) < .64); w = sub(P[k], m); q = sub(P[k], ~m)
        if w is not None and q is not None: P[k] = q; w = dict(w); w.pop('col', None); w['P'] = w['P'] - np.array([0, 0, .035], 'f4'); j = k[:2] + '_Z_inner'; P[j] = cario.join(P[j], w) if j in P else w
    for l in ('L0', 'L1', 'L2'):
        F = sidex(P, -2.3, -1.6, .2, 1.0, lod=l); ys = np.linspace(.2, 1, 81); bx = nd.gaussian_filter1d(np.maximum(F(ys, np.full(81, -2.12)), .80), 3); arc = lambda y: 1.596 + np.sqrt(np.maximum(.412 ** 2 - (y - .38) ** 2, 1e-4))
        def x(y, z): z0 = np.maximum(arc(y) + .02, 1.80); h = np.clip((-z - z0) / (2.115 - z0), 0, 1) ** 1.25; return (1.156 - .05 * np.clip((.8 - y) / .5, 0, 1) ** 1.5) * (1 - h) + (np.interp(y, ys, bx) - .006) * h
        sk += skin(P, x, lambda y, z: np.maximum.reduce([arc(y) + z, .285 + .10 * np.clip((-z - 1.95) / .2, 0, 1) - y, y - .806, -z - 2.112]), (-2.14, -1.70), (.27, .83), lod=l)
    return [emblem(P, 'L0_Zh_chrome', 1, .64, .74, front=1), fang, sk, rear(P, 'r8', (.34, .92, .77, .93), [([a, b], .012), (S + [d], .020)], yaw=30, see=r'_lensr$', parts=[([['b.', .800, .860, .034, .019, .005]], 'lens')])]


@car
def etron(P):
    # корпус фонаря родной и подробный: светят его же детали. Полоса во всю ширину, стрелки, наружный бумеранг; ниже решётка стопа и задний ход
    LIGHT['etron'] = dict(r=[['bt', 0, .868, .62, .024, .004], ['pt', .022, .62, .880, .775, .888], ['pt', .022, .845, .915, .822, .845, .790, .785], ['bs', .690, .777, .125, .036, .006], ['br', .527, .792, .050, .030, .004]],
        f=[['pd', .0095, .800, .672, .748, .729, .912, .772], ['pd', .0085, .575, .689, .716, .725, .684, .690], ['bl', .850, .724, .030, .015, .010], ['bl', .647, .678, .020, .0075, .003]])
    n = to(P, 1, (.80, .92, .69, .75), '_chrome$', 'head', z=(2.095, 2.135), n=(80, 110)); n += to(P, 1, (.61, .68, .665, .695), '_chrome$', 'head', z=(2.155, 2.34), n=(4, 80)); return [resmooth(P, 'L0_Z_chrome', 40), resmooth(P, 'L0_Zt_chrome', 40), n, soft(P, '_carbon$', (0, 1, .2, .85), z=(1.9, 2.7), deg=60), spokes(P, 0, 'wheel_etron.npz'), spokes(P, 1, 'wheel_etron.npz', dx=-.002)]


@car
def a45(P):
    # две красные планки родные, между ними ряд диодов стопа, внизу задний ход и поворотник; хром вокруг был розовым под стеклом
    LIGHT['a45'] = dict(r=[['pt', .013, .715, .996, .700, .974, .530, .966], ['pt', .013, .742, .869, .700, .893, .548, .905], ['bs', .617, .933, .098, .015, .004], ['ba', .618, .991, .05, .012, .003], ['br', .660, .823, .056, .014, .004]],
        f=[['pd', .010, .528, .600, .556, .650, .612, .706, .690, .742, .795, .768], ['ol', .741, .687, .024]])
    n = to(P, -1, (.48, .86, .78, 1.05), '_chrome$', 'gloss', (.050, .008, .010), z=(-2.13, -1.7), n=(400, 460)); n += to(P, -1, (.48, .86, .78, 1.05), '_trim$', 'gloss', (.020, .005, .006), z=(-2.13, -1.7), n=(220, 250))
    n += to(P, -1, (.50, .73, .90, .96), '_chrome$', 'brake', z=(-2.12, -1.95)) + to(P, -1, (.53, .67, .97, 1.01), '_chrome$', 'brake', z=(-2.12, -1.95)) + to(P, -1, (.58, .75, .80, .85), '_chrome$', 'brake', z=(-2.12, -1.95))
    to(P, 1, (.895, .915, .755, .795), '_trim$', None, z=(.84, 1.012), n=(5, 25)); words(P, 'TURBO', .9075, .7785, .996, .0095, .0095, .0045, 'trim', (.012, .012, .012)); words(P, '4MATIC', .9092, .7625, .918, .0052, .0052, .0030, 'trim', (.8, .8, .8)) # от букв на крыле оставались обломки
    to(P, 1, (.70, .78, .65, .72), '_head$', None, z=(1.86, 1.89), n=(55, 65)); rings(P, [(.741, .687, 1.868, .027, 0, 0, 0)], lods=('L0',)); return [n]


@car
def amggt(P):
    a = ['pt', .0065, .425, .805, .600, .8085, .795, .803]; b = ['pt', .0065, .445, .762, .600, .7605, .785, .759]
    LIGHT['amggt'] = dict(r=[a, b, ['bs', .600, .783, .185, .009, .002], ['ba', .855, .755, .02, .010, .003], ['br', .850, .785, .022, .010, .003]], f=[['pd', .0055, .648, .515, .614, .590, .690, .648, .800, .704, .884, .738], ['pc', .005, .856, .588, .893, .660, .884, .705], ['ol', .780, .618, .036]])
    n = to(P, -1, (.36, .90, .72, .84), '_chrome$', 'gloss', (.028, .005, .006), z=(-2.3, -1.79), n=(60, 90)) + to(P, -1, (.36, .90, .72, .84), '_trim$', 'gloss', (.020, .004, .005), z=(-2.3, -1.79), n=(290, 320))
    insert(P, (.80, .90, .72, .84), [['br', .850, .785, .022, .010, .003]], '_lensr$', -.0012, .002); to(P, -1, (.38, .72, .43, .50), '_brake$', 'gloss', REFL); to(P, 1, (.63, .88, .62, .75), '_head$', 'chrome', (.55, .55, .56), z=(1.77, 2.1), n=(58, 64))
    to(P, 1, (.73, .83, .57, .67), '_head$', None, z=(1.93, 1.97), n=(38, 42)); rings(P, [(.780, .618, 1.945, .038, 0, 0, 0)], lods=('L0',))
    return [n, edge(P, 1, (.50, .92, .18, .44), (.72, .32), yaw=8, lim=poly([(.552, .334), (.636, .374), (.7375, .397), (.825, .397), (.850, .376), (.859, .316), (.855, .224), (.694, .222), (.636, .236), (.600, .268), (.572, .300)]))]


def under(P):
    """дно корпусов зеркал Ghost было в дырах: гладкий лист по его же форме на миллиметр ниже"""
    from arch2 import ras
    B0 = tris(P['L0_Zm_paint1'])
    for l, st in (('L0', 4), ('L1', 8)):
        for s in (1, -1):
            t = B0 * [s, 1, 1]; t = t[(t[:, :, 0].min(1) > .80)]; d = .003; Z = ras(t[:, :, 0], t[:, :, 2], -t[:, :, 1], .84, .47, 112, 72, d); Z[Z < -1.18] = -9; m = Z > -8; m = nd.binary_fill_holes(nd.binary_closing(np.pad(m, 9), np.ones((15, 15)))[9:-9, 9:-9]); g = m & (Z > -8)
            j = nd.distance_transform_edt(~g, return_distances=False, return_indices=True); H = Z[tuple(j)]; H = nd.median_filter(H, 9)
            for _ in range(20): H = np.where(g, np.maximum(H, Z), nd.gaussian_filter(H, 3))
            H = nd.gaussian_filter(H, 2.5) + .0015; e = nd.binary_erosion(m, np.ones((3, 3)), iterations=1); Y, X = np.arange(0, 72, st), np.arange(0, 112, st); id_ = -np.ones((len(Y), len(X)), int); V, N, T = [], [], []; gy, gx = np.gradient(H, d)
            for a, y in enumerate(Y):
                for b, x in enumerate(X):
                    if e[y, x]: id_[a, b] = len(V); V.append((s * (.84 + (x + .5) * d), -H[y, x], .47 + (y + .5) * d)); N.append((-s * gx[y, x], -1, -gy[y, x]))
            for a in range(len(Y) - 1):
                for b in range(len(X) - 1):
                    q = [id_[a, b], id_[a, b + 1], id_[a + 1, b + 1], id_[a + 1, b]]; k = [v for v in q if v >= 0]
                    if len(k) >= 3: T.append(k[:3]); T += [[k[0], k[2], k[3]]] if len(k) == 4 else []
            mesh(P, f'{l}_Zm_paint1', V, N, T, .8)


@car
def ghost(P):
    # фара: светящаяся рамка вокруг блока и круглая линза; фонарь: две рамки, в середине задний ход
    R0 = ['pt', .010, .640, .846, .846, .858, .833, .985, .768, 1.022, .690, 1.034, .640, .846]; R1 = ['ps', .009, .672, .883, .795, .889, .787, .978, .752, .998, .708, 1.005, .672, .883]
    LIGHT['ghost'] = dict(r=[R0, R1, ['br', .740, .938, .045, .045, .010]], f=[['pd', .0055, .755, .8175, .548, .8175, .556, .868, .755, .868], ['ol', .777, .853, .026]] + [['od', x, .693, .008] for x in (.567, .624, .672, .720, .766, .812)])
    n = to(P, 1, (.53, .78, .80, .89), '_chrome$', 'head', z=(2.39, 2.62), n=(40, 48)); n += to(P, -1, (.65, .80, .86, 1.02), '_chrome$', 'brake', z=(-2.66, -2.55))
    under(P); [to(P, 1, (.86, .89, 1.10, 1.16), '_inner$', None, z=(.6, .68), lod=l) for l in ('L0', 'L1')]; to(P, 1, (.74, .82, .81, .89), '_head$', None, z=(2.45, 2.48), n=(50, 65)); rings(P, [(.777, .853, 2.476, .029, 0, 0, 0)], lods=('L0',)); return [n]


GLY = dict(T=[(0, 1, 1, 1), (.5, 0, .5, 1)], U=[(0, 0, 0, 1), (0, 0, 1, 0), (1, 0, 1, 1)], R=[(0, 0, 0, 1), (0, 1, 1, 1), (1, .5, 1, 1), (0, .5, 1, .5), (.45, .5, 1, 0)], B=[(0, 0, 0, 1), (0, 1, .9, 1), (.95, .5, .95, 1), (0, .5, 1, .5), (1, 0, 1, .5), (0, 0, 1, 0)], O=[(0, 0, 0, 1), (0, 1, 1, 1), (1, 0, 1, 1), (0, 0, 1, 0)],
    M=[(0, 0, 0, 1), (0, 1, .5, .4), (.5, .4, 1, 1), (1, 0, 1, 1)], A=[(0, 0, .5, 1), (.5, 1, 1, 0), (.2, .35, .8, .35)], I=[(.5, 0, .5, 1)], C=[(1, 1, 0, 1), (0, 0, 0, 1), (0, 0, 1, 0)])
GLY['4'] = [(0, .4, .7, 1), (0, .4, 1, .4), (.7, 0, .7, 1)]
def words(P, text, x, y, z, h, w, gap, mat, col, t=.18):
    """надпись на боку из ровных штрихов: читается с обеих сторон; z: ближний к носу край надписи"""
    n = 0
    for s in (1, -1):
        V, T = [], []
        for i, c in enumerate(text):
            for a, b, a1, b1 in GLY.get(c, ()):
                p, q = np.array([a * w, b * h]), np.array([a1 * w, b1 * h]); d = q - p; l = np.hypot(*d) or 1; d = d / l * t * h / 2; e = np.array([-d[1], d[0]]); p, q = p - d, q + d; k = len(V)
                for r in (p - e, q - e, q + e, p + e): f = i * (w + gap) + r[0]; f = f if s > 0 else len(text) * (w + gap) - gap - f; V.append((s * x, y + r[1], z - f))
                T += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
        n += mesh(P, f'L0_Z_{mat}', V, [(s, 0, 0)] * len(V), T, 1., col)
    return n


def emblem(P, key, end, y0, y1, n=36, front=0):
    """четыре кольца Audi: на месте прежних рваных ровные, наклон и изгиб взяты по ним же"""
    q = P[key]; t = tris(q); m = t[:, :, 2] * end; f = (abs(t[:, :, 0]).max(1) < .145) & (t[:, :, 1].min(1) > y0) & (t[:, :, 1].max(1) < y1) & (m.min(1) > 1.3); p = t[f].reshape(-1, 3).astype('f8')
    if not f.any(): return 'кольца не найдены'
    c = (p.max(0) + p.min(0)) / 2; A = np.stack([np.ones(len(p)), p[:, 1] - c[1], (p[:, 0] - c[0]) ** 2], 1); g = np.linalg.lstsq(A, p[:, 2], rcond=None)[0]; v = np.array([0, 1, g[1]]); v /= np.linalg.norm(v); nn = np.array([0, -v[2], v[1]]) * end; nn *= np.sign(nn[2] * end); r = p - [c[0], c[1], g[0]]; r = r - np.stack([0 * r[:, 0], 0 * r[:, 0], g[2] * r[:, 0] ** 2], 1); W = np.ptp(p[:, 0]); D = np.ptp(np.percentile(r @ v, (1, 99))); off = r @ nn; lo, hi = np.percentile(off, (3, 97)); hi = max(hi, lo + .004)
    b = sub(q, ~f); P.pop(key)
    if b is not None: P[key] = b
    if front: D = W / 2.88; v = np.array([0, 1, g[1]]); hi = lo + .004 # круглые для взгляда спереди, хотя капот наклонный
    R = D / 2; w = .105 * D / 2; S = (W - D) / 3; a = np.arange(n) / n * 2 * np.pi; pr = [(R, lo, 1., -.1), (R - .25 * w, hi - .0008, .8, .7), (R - w, hi, 0, 1), (R - 1.75 * w, hi - .0008, -.8, .7), (R - 2 * w, lo, -1., -.1)]; k = 0
    for i in range(4):
        x0 = c[0] - 1.5 * S + i * S; V, N = [], []
        for rr, h, er, eh in pr:
            for s_, c_ in zip(np.sin(a), np.cos(a)): x = x0 + rr * c_; V.append(np.array([x, c[1], g[0] + g[2] * (x - c[0]) ** 2]) + v * rr * s_ + nn * (h + (.0004 if i % 2 else 0))); N.append(np.array([c_, 0, 0]) * er + v * s_ * er + nn * eh)
        k += mesh(P, key, V, N, [u for j in range(len(pr) - 1) for e in range(n) for u in ((j * n + e, j * n + (e + 1) % n, (j + 1) * n + (e + 1) % n), (j * n + e, (j + 1) * n + (e + 1) % n, (j + 1) * n + e))], 1.)
    return 'кольца %d->%d граней, %.0fx%.0f мм' % (f.sum(), k, W * 1e3, D * 1e3)


def flap(P, x0, x1, pts, th=.006, lods=('L0', 'L1'), col=(.012, .012, .013)):
    """брызговик: ровный лист по точкам (y, z) сверху вниз, виден с обеих сторон"""
    n = 0; pts = np.array(pts, 'f8'); g = np.gradient(pts, axis=0); g /= np.linalg.norm(g, axis=1)[:, None]
    for l in lods:
        for s in (1, -1):
            for sd in (1, -1):
                N = np.stack([g[:, 1], -g[:, 0]], 1) * sd; N = N * np.sign((N * [0, 1]).sum(1).mean()) * sd; V, M, T = [], [], []
                for (y, z), (a, b) in zip(pts, N):
                    for x in (x0, x1): V.append((s * x, y + a * th / 2, z + b * th / 2)); M.append((0, a, b))
                for i in range(len(pts) - 1): k = 2 * i; T += [(k, k + 1, k + 3), (k, k + 3, k + 2)]
                n += mesh(P, f'{l}_Z_trim', V, M, T, .8, col)
    return n


def nuts(P):
    """у SL65 гайки и заклёпки лежали вместе с тормозным диском: остаются на колесе"""
    n = 0
    for a in (0, 1):
        k = f'L0_Zdc{a}_disc'; q = P[k]; p = pieces(q); t = tris(q); c = np.bincount(p); lo = np.full(len(c), 9.); np.minimum.at(lo, p, t[:, :, 0].min(1)); n += move(P, k, (lo > .0)[p], f'L0_Zsp{a}_metal', (.62, .62, .64))
    return n


LEAN = ('sl65',) # у бампера больше половины граней сеток не видно ни с одной стороны
MIR = dict(m4=(.93, 1.12, .945, 1.12, .43, .66), m6=(.86, 1.12, .94, 1.13, .40, .64), r8=(.86, 1.10, .92, 1.07, .42, .62), a45=(.85, 1.08, .985, 1.12, .43, .66), ghost=(.875, 1.17, 1.125, 1.32, .48, .69))


# тормоза и борта дисков: код -> [(ось, что сделать)]; родные диски смялись при упрощении, часть суппортов рассыпалась
def vent(P):
    """M4: за передним колесом край крыла был рваным, сверху ровная чёрная вставка, как у настоящей решётки за аркой"""
    ys = (.632, .600, .566, .532); L = ((1.300, .998), (1.304, .990), (1.292, .986), (1.282, .986)); R = ((1.212, .9665), (1.208, .9595), (1.204, .9525), (1.200, .9475)); n = 0
    for s in (1, -1):
        V, N, T = [], [], []
        for j, y in enumerate(ys):
            (z0, x0), (z1, x1) = L[j], R[j]
            for k in (0, .5, 1): V.append((s * (x0 + (x1 - x0) * k + .002), y, z0 + (z1 - z0) * k)); N.append((s, 0, -.35))
        T += [t for j in range(3) for k in range(2) for t in ((j * 3 + k, j * 3 + k + 1, j * 3 + k + 4), (j * 3 + k, j * 3 + k + 4, j * 3 + k + 3))]; n += mesh(P, 'L0_Z_trim', V, N, T, .8, (.012, .012, .013))
        for j in range(3): # три ребра решётки
            y = .612 - .028 * j; a = np.interp(y, ys[::-1], [q[0] for q in L[::-1]]) - .01, np.interp(y, ys[::-1], [q[1] for q in L[::-1]]); b = np.interp(y, ys[::-1], [q[0] for q in R[::-1]]) + .004, np.interp(y, ys[::-1], [q[1] for q in R[::-1]])
            V = [(s * (x + h), y + dy, z) for dy, h in ((.004, .002), (.001, .008), (-.004, .002)) for z, x in (a, b)]; n += mesh(P, 'L0_Z_trim', V, [(s, .6, 0)] * 2 + [(s, .2, 0)] * 2 + [(s, -.8, 0)] * 2, [(0, 1, 3), (0, 3, 2), (2, 3, 5), (2, 5, 4)], .9, (.03, .03, .032))
    return n


WHEEL = dict(m4=lambda P: [vent(P)] + [cap(P, a, cario.load(f'{HERE}/out/base2/b1m.glb')[0], .0168 - .1052, 1.12) for a in (0, 1)], e30=lambda P: [brake(P, a, holes=0) for a in (0, 1)] + [lip(P, a, INFO['rr'][a]) for a in (0, 1)],
    b1m=lambda P: [brake(P, a) for a in (0, 1)], m8=lambda P: [brake(P, 0, cal=180), brake(P, 1, cal=0, deg=28)] + [lip(P, a, INFO['rr'][a]) for a in (0, 1)],
    m6=lambda P: [brake(P, 0, cal=180), brake(P, 1, cal=0, deg=27)], rs5=lambda P: [brake(P, 0, cal=0, deg=36), brake(P, 1, cal=0, deg=28)],
    etron=lambda P: [brake(P, a) for a in (0, 1)], a45=lambda P: [brake(P, 0, cal=14), brake(P, 1, cal=166, deg=30)], r8=lambda P: [lip(P, a, INFO['rr'][a]) for a in (0, 1)],
    sl65=lambda P: [nuts(P), brake(P, 0, R=.215, x=-.02, cal=180), brake(P, 1, R=.215, x=-.02, cal=0, deg=28)] + [lip(P, a, INFO['rr'][a]) for a in (0, 1)], ghost=lambda P: [hub_rr(P, 0), hub_rr(P, 1), brake(P, 0, holes=0, cal=180), brake(P, 1, holes=0, cal=180, deg=28)] + [lip(P, a, INFO['rr'][a]) for a in (0, 1)])

def under_wing(P, k='L0_Zw_gloss', h=.013):
    """SL65: рваный низ заводского крыла заменён ровным: копия верха на h ниже и кромка по контуру"""
    q = P[k]; t = tris(q); l = np.asarray(pieces(q)[1] if isinstance(pieces(q), tuple) else pieces(q)); top = max(np.unique(l), key=lambda i: t[l == i][:, :, 1].max()); T = t[l == top].astype('f8'); v = np.round(T.reshape(-1, 3) / 2e-4).astype('i8'); _, i, r = np.unique(v, axis=0, return_index=True, return_inverse=True); V = T.reshape(-1, 3)[i]; I = r.reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    nm = np.zeros_like(V); f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    for c in range(3): np.add.at(nm, I[:, c], f)
    nm /= np.maximum(np.linalg.norm(nm, axis=1), 1e-9)[:, None]; D = V - [0, h, 0]; P[k] = sub(q, l == top); n = mesh(P, k, D, -nm, I[:, ::-1], .7)
    e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); s = np.sort(e, 1); _, j, c = np.unique(s, axis=0, return_index=True, return_counts=True); e = e[j[c == 1]]; A, B = V[e[:, 0]], V[e[:, 1]]; W = np.concatenate([A, B, D[e[:, 1]], D[e[:, 0]]]); m = len(e); g = np.cross(B - A, np.tile([0, -1., 0], (m, 1))); g /= np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]; a = np.arange(m); mid_ = (A + B) / 2 - V.mean(0); g *= np.sign((g * mid_).sum(1))[:, None]
    return n + mesh(P, k, W, np.tile(g, (4, 1)), np.concatenate([np.stack([a, a + m, a + 2 * m], 1), np.stack([a, a + 2 * m, a + 3 * m], 1)]), .9)


def topy(P, xz):
    """высота капота сверху в точках (x, z)"""
    T = np.concatenate([tris(q) for k, q in P.items() if re.match(r'L0_Z[bh]_', k)]).astype('f8'); T = T[(T[:, :, 1].max(1) > .7) & (T[:, :, 2].max(1) > .85) & (np.abs(T[:, :, 0]).min(1) < .35)]; o = np.full(len(xz), np.nan); A, B, C = T[:, 0][:, [0, 2]], T[:, 1][:, [0, 2]], T[:, 2][:, [0, 2]]; d = (B[:, 1] - C[:, 1]) * (A[:, 0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (A[:, 1] - C[:, 1]); s = np.abs(d) > 1e-9; T, A, B, C, d = T[s], A[s], B[s], C[s], d[s]
    for i, (x, z) in enumerate(xz):
        u = ((B[:, 1] - C[:, 1]) * (x - C[:, 0]) + (C[:, 0] - B[:, 0]) * (z - C[:, 1])) / d; v = ((C[:, 1] - A[:, 1]) * (x - C[:, 0]) + (A[:, 0] - C[:, 0]) * (z - C[:, 1])) / d; w = 1 - u - v; f = (u > -1e-4) & (v > -1e-4) & (w > -1e-4)
        if f.any(): o[i] = (u * T[:, 0, 1] + v * T[:, 1, 1] + w * T[:, 2, 1])[f].max()
    return o


def tail(P, z, r='Zkhd8_'):
    """E30: хвост ковша задирался на дворники обломком; срезан там, где он уже под капотом"""
    n = 0
    for k in [k for k in P if r in k]: f = tris(P[k])[:, :, 2].min(1) > z; n += int((~f).sum()); P[k] = sub(P[k], f)
    return 'хвост ковша: -%d граней' % n


def scoop(P, frm='e30', r='Zkhd8_'):
    """1M: ковш капота стоял торчком сквозь кузов; взят ровный ковш соседней марки и уложен по своему капоту"""
    S = cario.load(f'{HERE}/out/base2/{frm}.glb')[0]; tail(S, 1.06, r); K = [k for k in S if r in k]; Z = np.concatenate([S[k]['P'][:, 2] for k in K if k.startswith('L0')]); X, Y = np.meshgrid(np.linspace(-.24, .24, 9), np.linspace(Z.min(), Z.max(), 12)); g = np.stack([X.ravel(), Y.ravel()], 1); d = topy(P, g) - topy(S, g); f = np.isfinite(d); d, g = d[f], g[f]
    F = lambda x, z: np.stack([np.ones_like(x), x * x, z, z * z], 1); c = np.linalg.lstsq(F(g[:, 0], g[:, 1]), d, rcond=None)[0]; e = F(g[:, 0], g[:, 1]) @ c - d; g, d = g[np.abs(e) < .02], d[np.abs(e) < .02]; c = np.linalg.lstsq(F(g[:, 0], g[:, 1]), d, rcond=None)[0]; e = np.abs(F(g[:, 0], g[:, 1]) @ c - d).max()
    for k in [k for k in P if r in k]: P.pop(k)
    for k in K:
        q = {a: v.copy() for a, v in S[k].items()}; p = q['P'].astype('f8'); p[:, 1] += F(p[:, 0], p[:, 2]) @ c; q['P'] = p.astype('f4'); P[k] = q
    return 'ковш капота: %d деталей, ошибка посадки %.1f мм' % (len(K), e * 1000)


def relip(P, ids=(1, 2, 3, 5, 7), th=.015):
    """M6: губы были посажены на днище (середина на 6 см ниже бампера, у углов рваный скачок); переложены по нижнему краю бампера"""
    X = np.array([0, .1, .2, .3, .35, .4, .45, .5, .55, .6, .65, .7, .75, .8, .85, .9, .95, 1.1]); LOW = np.array([.177, .178, .178, .179, .180, .184, .190, .192, .191, .189, .187, .184, .180, .177, .174, .172, .172, .172]); NOSE = np.array([2.53, 2.525, 2.515, 2.495, 2.48, 2.465, 2.45, 2.43, 2.41, 2.39, 2.36, 2.33, 2.30, 2.26, 2.20, 2.11, 2.01, 1.99])
    w = np.random.default_rng(0).dirichlet([1, 1, 1], 40); S = lambda k: np.einsum('ij,tjk->tik', w, tris(P[k]).astype('f8')).reshape(-1, 3); g = np.arange(0, 1.0, .005); G = {}
    for l in ('L0', 'L1'):
        if f'{l}_Zksl1_k' not in P: continue
        s = S(f'{l}_Zksl1_k'); fr = np.array([s[np.abs(np.abs(s[:, 0]) - x) < .02][:, 2].max() if (np.abs(np.abs(s[:, 0]) - x) < .02).any() else np.nan for x in g]); f = np.isfinite(fr); F1 = np.interp(g, g[f], fr[f])
        for i in ids:
            k0 = f'{l}_Zksl{i}_k'
            if k0 not in P: continue
            s = S(k0); ax = np.abs(s[:, 0]); lo = np.array([s[np.abs(ax - x) < .006][:, 1].min(initial=9) for x in g]); f = lo < 5; lo = np.interp(g, g[f], lo[f])
            for k in [k for k in P if k.startswith(f'{l}_Zksl{i}_')]:
                p = P[k]['P'].astype('f8'); x = np.abs(p[:, 0]); m = np.interp(x, g, lo); d = np.interp(x, X, LOW) + .003 - th - m; h = np.clip(1 - (p[:, 1] - m - .06) / .2, 0, 1); p[:, 1] += d * h
                a = np.interp(x, g, F1); z0 = a - .08; dz = np.maximum(np.interp(x, X, NOSE) - .012 - a, 0); p[:, 2] += h * dz * np.clip((p[:, 2] - z0) / .08, 0, 1); P[k] = {**P[k], 'P': p.astype('f4')}
    return 'губы переложены: ' + ' '.join(map(str, ids))


def recol(P, L, tol=.02):
    """цвета вершин: (было, стало)"""
    n = 0
    for k, q in P.items():
        if 'col' not in q: continue
        c = np.asarray(q['col']).reshape(len(q['P']), -1).copy()
        for a, b in L: f = (np.abs(c[:, :3].astype('f8') - a) < tol).all(1); c[f, :3] = b; n += int(f.sum())
        P[k] = {**q, 'col': c.reshape(np.asarray(q['col']).shape)}
    return 'цвет: %d вершин' % n


def muffler(P, c=(.05, .05, .055)):
    """M6: хромовый короб глушителя торчал белым ящиком под бампером; тёмный, хром остаётся на трубах"""
    n = 0
    for k in ('L0_Z_chrome', 'L1_Z_chrome', 'L2_Z_chrome'):
        if k not in P or 'col' not in P[k]: continue
        q = P[k]; t = tris(q); v = t.reshape(len(t), -1, 3); a = np.abs(v[:, :, 0]); f = (v[:, :, 2].max(1) < -1.87) & (v[:, :, 2].min(1) > -2.28) & (v[:, :, 1].max(1) < .37) & (a.min(1) > .41) & (a.max(1) < .69); l = pieces(q); l = np.asarray(l[1] if isinstance(l, tuple) else l)
        for u in np.unique(l[f]):
            if t[l == u][:, :, 2].min() < -2.3: f &= l != u # трубы
        if not f.any(): continue
        g = {x: y[q['I'][f].ravel()].copy() for x, y in q.items() if x != 'I'}; w = np.asarray(g['col']).copy(); w[..., :3] = c; g['col'] = w; g['I'] = np.arange(int(f.sum()) * 3).reshape(-1, 3).astype(q['I'].dtype); P[k] = cario.join(sub(q, ~f), g); n += int(f.sum())
    return 'глушитель тёмный: %d граней' % n


def tug(P, r, box, d):
    """кусок обвеса, что не доставал до кузова, сдвинут к нему на d м по x (к середине машины)"""
    n = 0
    for k in [k for k in P if re.search(r, k)]:
        q = P[k]; t = tris(q); l = pieces(q); l = np.asarray(l[1] if isinstance(l, tuple) else l); p = q['P'].copy()
        for u in np.unique(l):
            a = t[l == u].reshape(-1, 3); c = (a.min(0) + a.max(0)) / 2
            if (l == u).sum() > 60 or not (box[0] < abs(c[0]) < box[1] and box[2] < c[1] < box[3] and box[4] < c[2] < box[5]): continue
            w = np.unique(q['I'][l == u]); p[w, 0] -= np.sign(c[0]) * d; n += 1
        P[k] = {**q, 'P': p}
    return 'подтянуто кусков: %d' % n


SHIFT = dict(amggt=[(r'_Zksl6_', -.14)], sl65=[(r'_Zw_', .014)]) # губа висела поперёк решётки; крыло врезалось низом в крышку


def shift(P, L):
    for pat, dy in L:
        for k in [k for k in P if re.search(pat, k)]: P[k] = dict(P[k]); P[k]['P'] = P[k]['P'] + np.array([0, dy, 0], 'f4')


LOOSE = dict(m4=[('Z_trim', (.81, 1.16, -2.31), (.84, 1.23, -2.16), 'Zw_trim')], delta=[('Z_inner', (.49, 1.24, -1.39), (.58, 1.38, -1.28), 'Zw_trim')], sl65=[('Zt_trim', (0, .78, -2.37), (.74, .90, -2.07), 'big')])


def loose(P, L):
    """куски заводского крыла, забытые на кузове: уходят вместе с крылом, когда ставят другой спойлер"""
    n = 0
    for name, lo, hi, new in L:
        for k in [k for k in P if re.match(r'L\d_' + name + '$', k)]:
            t = tris(P[k]); X = np.stack([abs(t[:, :, 0]), t[:, :, 1], t[:, :, 2]], 2); m = (X >= np.array(lo)).all((1, 2)) & (X <= np.array(hi)).all((1, 2))
            if new == 'big': l = np.asarray(pieces(P[k])[1] if isinstance(pieces(P[k]), tuple) else pieces(P[k])); m &= np.isin(l, [i for i in np.unique(l) if np.ptp(t[l == i][:, :, 0]) > 1.2])
            if not m.any(): continue
            n += int(m.sum()); b = sub(P[k], m); q = sub(P[k], ~m); P.pop(k)
            if q is not None: P[k] = q
            if new == 'big': continue
            j = k[:3] + new
            if j in P and ('col' in P[j]) != ('col' in b): b = dict(b); b.pop('col') if 'col' in b else b.update(col=np.tile(P[j]['col'][:1], (len(b['P']), 1)))
            P[j] = cario.join(P[j], b) if j in P else b
    return 'остатки крыла: %d граней' % n


WALL = ('b1m', 'm6', 'm8', 'etron', 'sl65', 'ghost', 'delta')


def main(ids):
    for i in ids:
        src = f'{HERE}/out/base2/{i}.glb'; dst = cario.path(i); os.makedirs(os.path.dirname(src), exist_ok=True)
        if not os.path.exists(src): shutil.copyfile(dst, src)
        P, info, im = cario.load(src); n0 = {l: sum(len(q['I']) for k, q in P.items() if k.startswith(l) and '_Zk' not in k) for l in ('L0', 'L1', 'L2')}; INFO.clear(); INFO.update(info); r = CAR[i](P); r = r if isinstance(r, list) else [r]; r += WHEEL[i](P) if i in WHEEL else []; r += [glass(P, MIR[i])] if i in MIR else []; r += ['невидимых граней бампера убрано %d' % prune(P, '_Zb_(inner|trim)$')] if i in LEAN else []; r.append('кромка арок +%d' % (arch2.rim(P, INFO, **(dict(inn=.0, deep=.03) if i == 'e30' else {})) if i != 'r8' else arch2.rim(P, INFO, only=(0, 1)) + arch2.rim(P, INFO, only=(2, 3), near=-.03, inn=.045))); r += [loose(P, LOOSE[i])] if i in LOOSE else []; shift(P, SHIFT.get(i, [])); r += [under_wing(P)] if i == 'sl65' else [scoop(P)] if i == 'b1m' else [tail(P, 1.06), tug(P, r'L\d_Zksl6_', (.74, .84, .15, .25, 1.8, 1.96), .012)] if i == 'e30' else [tug(P, r'L\d_Zksl6_', (.91, 1.01, .14, .24, 1.83, 1.99), .028)] if i == 'amggt' else [tug(P, r'L\d_Zksl6_', (1.02, 1.12, .19, .29, 1.57, 1.73), .022)] if i == 'r8' else [relip(P), muffler(P), recol(P, [((.19, .51, .61), (.05, .25, .6))])] if i == 'm6' else [recol(P, [((.01, .65, .82), (.05, .25, .6)), ((.36, .84, .84), (.8, .8, .8))])] if i == 'm8' else []; r += ['стенки арок +%d' % arch2.wall(P, INFO)] if i in WALL else []; r += ['накладки арок +%d' % wing(P, INFO)] if i == 'r8' else []; r.append('дыр %d/%d' % tuple(sew(P, (0, 1.2, .35, 1.6, -2.8, 2.8), lod=l, per=.10) for l in ('L0', 'L1'))); info = dict(INFO)
        if os.path.exists(dst): os.remove(dst)
        cario.save(i, P, info, im); n1 = {l: sum(len(q['I']) for k, q in P.items() if k.startswith(l) and '_Zk' not in k) for l in ('L0', 'L1', 'L2')}
        write(); print(i, ' '.join(f'{l} {n0[l]}->{n1[l]}' for l in n0), f'{os.path.getsize(src) >> 10}->{os.path.getsize(dst) >> 10} КБ;', '; '.join(str(x) for x in r if x), flush=True)


def write():
    """фигуры ламп в игру"""
    f = f'{GAME}/lamps2.js'
    if not os.path.exists(f) and not LIGHT: return
    old = json.load(open(f'{HERE}/own2_light.json', encoding='utf8')) if os.path.exists(f'{HERE}/own2_light.json') else {}
    old.update(LIGHT); json.dump(old, open(f'{HERE}/own2_light.json', 'w', encoding='utf8'), separators=(',', ':'))
    R = lambda v: '[' + ', '.join(repr(q) if isinstance(q, str) else f'{q:.4g}' for q in v) + ']'
    L = ['// Огни машин e30…delta: пишет tools/blender/own2.py вместе с сеткой ламп, руками не править. Формат в lamps.js', 'export const L2 = {']
    for i in IDS:
        if i in old: d = old[i]; L.append(f"  {i}: {{ " + ', '.join([f"{k}: {json.dumps(v)}" for k, v in d.items() if k not in 'rf'] + [f"{k}: [{', '.join(R(q) for q in d[k])}]" for k in 'rf' if k in d]) + ' },')
    open(f, 'w', encoding='utf8', newline='\n').write('\n'.join(L + ['};', '']))


if __name__ == '__main__': main(IDS if sys.argv[1:] in ([], ['all']) else sys.argv[1:])
