"""Решётки и заплаты по проёму: проём снимается с готового кузова (где из-под краски видно другое), поэтому рамка и соты всегда кончаются ровно по краю.
hole() решётка: стенки, дно, рамка, соты или планки. plug() заплата в тон краски под щель. Зовёт own2.py"""
import re, numpy as np, cario
from cario import sub, tris, pieces
from scipy import ndimage as nd
from lampkit2 import Lamp, poly, grid, cut


class Hole(Lamp):
    def __init__(o, P, s, end, box, seed, yaw=0, solid=r'_(paint1|paint2|gloss|carbon)$', lim=None, lod='L0', d=.002, z=(.6, 3), grow=0., on=r'_paint1$', deg=2, close=.004, ring=.02, low=.12, net=None, behind=.045):
        """net: материалы родной решётки, поверхность проёма берётся по её лицу. box рамка (x0 x1 y0 y1; у средних проёмов x0 < 0), seed точка внутри проёма, solid что считается кузовом, lim многоугольник, за который не выходить"""
        o.P, o.s, o.end, o.lod, o.d, o.box = P, s, end, lod, d, box; a = np.radians(yaw); o.B = np.array([np.sin(a), 0, end * np.cos(a)]); o.U = np.array([np.cos(a), 0, -end * np.sin(a)]); R = {}
        for k in P:
            if not re.match(lod + r'_Z(?!k|y|in|st|sp|ty|dc|cl|f_|q|p_)', k) or not re.search(solid, k): continue
            q = P[k]; c = tris(q).mean(1); X = c[:, 0] * s; m = (X > box[0] - .2) & (X < box[1] + .2) & (c[:, 1] > box[2] - .2) & (c[:, 1] < box[3] + .2) & (c[:, 2] * end > z[0]) & (c[:, 2] * end < z[1])
            if m.any(): w = sub(q, m); R[k] = dict(P=o.fwd(w['P']).astype('f4'), I=w['I'] if s * end > 0 else w['I'][:, ::-1])
        zz = [abs(tris(P[k])[..., 2]).max() for k in R]; Z = end * max(zz); C = np.array([[x, 0, end * z_] for x in box[:2] for z_ in (z[0], abs(Z))]) @ o.U; seedu = None
        o.v0, o.v1 = box[2] - .03, box[3] + .03; A = np.concatenate([R[k]['P'] for k in R]); W = np.stack([A[:, 0] * o.U[0] + A[:, 2] * o.B[0], A[:, 1]], 1); A = A[(W[:, 0] > box[0]) & (W[:, 0] < box[1]) & (A[:, 1] > box[2]) & (A[:, 1] < box[3])]; o.u0, o.u1 = A[:, 0].min() - .03, A[:, 0].max() + .03
        ks = list(R); D, N, _ = cario.raster(R, ks, x0=o.u0, x1=o.u1, y0=o.v0, y1=o.v1, d=d, near=-9); H, Wd = D.shape
        gu, gv = np.meshgrid(o.u0 + (np.arange(Wd) + .5) * d, o.v0 + (np.arange(H) + .5) * d); o.gu, o.gv = gu, gv
        vis = np.array([bool(re.search(on, k)) for k in ks] + [False])[N] & (D > -8)
        # поверхность проёма: гладкая через кромку вокруг; дно и дальние детали за ней не считаются кузовом
        zm = None; m = ~(D > -8); T = lambda u, v, c0=(o.u0 + o.u1) / 2, c1=(o.v0 + o.v1) / 2: np.stack([np.ones_like(u), u - c0, v - c1] + ([(u - c0) ** 2, (u - c0) * (v - c1), (v - c1) ** 2] if deg > 1 else []), -1)
        if net: # лицо родных сот: верхняя огибающая их точек
            V = []
            for k in [k for k in P if re.match(lod + r'_Z(?!k|y|in|st|sp|ty|dc|cl|f_)', k) and re.search(net, k)]:
                t = tris(P[k]); c = t.mean(1); a_ = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) / 2; j = (c[:, 0] * s > box[0]) & (c[:, 0] * s < box[1]) & (c[:, 1] > box[2]) & (c[:, 1] < box[3]) & (c[:, 2] * end > z[0]) & (a_ < 2e-4); V.append(o.fwd(c[j]))
            V = np.concatenate(V); K = np.linalg.lstsq(T(V[:, 0], V[:, 1]), V[:, 2], rcond=None)[0]
            for _ in range(12): r_ = V[:, 2] - T(V[:, 0], V[:, 1]) @ K; j = (r_ > -.004) & (r_ < .02); K = np.linalg.lstsq(T(V[j, 0], V[j, 1]), V[j, 2], rcond=None)[0]
            zn = T(gu, gv) @ K; o.net = (net, K, T)
        for it in range(1 if net else 3):
            if net: zm = zn
            if zm is not None: m = ~(D > zm - behind)
            x = gu * o.U[0] + (zm if zm is not None else np.median(D[vis])) * o.B[0]; b = (x > box[0]) & (x < box[1]) & (gv > box[2]) & (gv < box[3]); m &= b
            if lim is not None: m &= lim(x, gv) < 0
            r = max(1, int(close / d)) | 1; m = nd.binary_opening(m, np.ones((r, r))); l, n = nd.label(m); j = np.argmin(np.hypot(x - seed[0], gv - seed[1]) + (l == 0) * 9); m = nd.binary_fill_holes(l == l.flat[j]) if n else m
            if net: break
            e = nd.binary_dilation(m, np.ones((3, 3)), iterations=int(ring / d)) & ~nd.binary_dilation(m, np.ones((3, 3)), iterations=1) & vis
            if zm is not None: e &= abs(D - zm) < .05
            if e.sum() < 50: raise SystemExit(f'проём не найден {box}')
            X, Y = gu[e], gv[e]; c0, c1 = gu[m].mean(), gv[m].mean(); T = lambda u, v, c0=c0, c1=c1: np.stack([np.ones_like(u), u - c0, v - c1] + ([(u - c0) ** 2, (u - c0) * (v - c1), (v - c1) ** 2] if deg > 1 else []), -1); K = np.linalg.lstsq(T(X, Y), D[e], rcond=None)[0]
            for _ in range(2): q = abs(T(X, Y) @ K - D[e]); g = q < np.quantile(q, .8) + 1e-4; K = np.linalg.lstsq(T(X[g], Y[g]), D[e][g], rcond=None)[0]
            zm = T(gu, gv) @ K + min(0, np.quantile(D[e] - T(X, Y) @ K, low))
        o.S = zm; o.m = m; e = nd.distance_transform_edt(m) - nd.distance_transform_edt(~m); o.D = nd.gaussian_filter(e, 3) * d + grow; o.area = m.sum() * d * d; o.edge = np.where(D > -8, D, zm)
        gy, gx = np.gradient(o.S, d); o.Nn = np.stack([-gx, -gy, np.ones_like(gx)], -1); o.Nn /= np.linalg.norm(o.Nn, axis=-1, keepdims=True)

    def clip(o, mats, deep=.06, out=.02, edge=.002):
        """родная решётка обрезается ровно по проёму: лохмотья, лежавшие на краске, уходят"""
        n = 0
        for k in [k for k in o.P if re.match(o.lod + r'_Z(?!k|in|st|sp|ty|dc|cl)', k) and re.search(mats, k)]:
            q = o.P[k]; t = tris(q); c = t.mean(1); Q = o.fwd(t.reshape(-1, 3)).reshape(-1, 3, 3); C = Q.mean(1); w = o.at(o.S, C[:, :2]); L = np.ptp(Q[..., :2], 1).max(1); dm = o.at(o.D, Q.reshape(-1, 3)[:, :2]).reshape(-1, 3)
            m = (C[:, 0] > o.u0) & (C[:, 0] < o.u1) & (C[:, 1] > o.v0) & (C[:, 1] < o.v1) & (c[:, 2] * o.end > .6) & (C[:, 2] > w - deep) & (C[:, 2] < w + out) & (L < .12) & (dm.min(1) < edge) & ((c[:, 0] * o.s > 0) | (o.box[0] < 0))
            if not m.any(): continue
            a = sub(q, m); r = sub(q, ~m); E = [e for e in a if e not in ('P', 'N', 'I')]; A = [o.fwd(a['P']), a['N']] + [np.asarray(a[e], 'f8').reshape(len(a['P']), -1) for e in E]
            V, T, _ = cut(np.concatenate(A, 1).astype('f8'), a['I'], lambda v: o.at(o.D, v[:, :2]) - edge, .005, tol=.0015); n += int(m.sum()) - len(T)
            if len(T):
                b = dict(P=Lamp.back(o, V[:, :3]).astype('f4'), N=(V[:, 3:6] / np.maximum(np.linalg.norm(V[:, 3:6], axis=1, keepdims=True), 1e-9)).astype('f4'), I=T.astype('i4')); j = 6
                for e in E: h = int(np.prod(a[e].shape[1:])) or 1; b[e] = V[:, j:j + h].reshape((len(V),) + a[e].shape[1:]).astype(a[e].dtype); j += h
                o.P[k] = cario.join(r, b) if r is not None else b
            elif r is not None: o.P[k] = r
            else: del o.P[k]
        return n

    def kill(o, mats, deep=.12, out=.03, grow=.012, part=None):
        """убрать старую решётку в проёме и её лохматый край на краске"""
        n = 0
        for k in [k for k in o.P if re.match(o.lod + r'_Z(?!k|in|st|sp|ty|dc|cl)', k) and re.search(mats, k)]:
            q = o.P[k]; c = tris(q).mean(1); Q = o.fwd(c); i = (Q[:, 0] > o.u0) & (Q[:, 0] < o.u1) & (Q[:, 1] > o.v0) & (Q[:, 1] < o.v1) & (c[:, 2] * o.end > .6); w = o.at(o.S, Q[:, :2]); m = i & (o.at(o.D, Q[:, :2]) > -grow) & (Q[:, 2] > w - deep) & (Q[:, 2] < w + out)
            if m.any(): n += int(m.sum()); r = sub(q, ~m); (o.P.pop(k) if r is None else o.P.__setitem__(k, r))
        return n

    def bars(o, L, w, deep, t, mat='trim', col=None, edge=.001):
        """планки по отрезкам L [(u1 v1 u2 v2)] шириной w: лицо на глубине deep, бока до deep + t; концы обрезаны по краю проёма"""
        V, N, T = [], [], []
        for u1, v1, u2, v2 in L:
            l = np.hypot(u2 - u1, v2 - v1); n = max(2, int(l / .003)); s = np.linspace(0, 1, n + 1); p = np.stack([u1 + (u2 - u1) * s, v1 + (v2 - v1) * s], 1); g = o.at(o.D, p) > edge; j = 0
            while j <= n:
                if not g[j]: j += 1; continue
                k = j
                while k < n and g[k + 1]: k += 1
                if k > j:
                    st = max(1, int(np.ceil((s[k] - s[j]) * l / .12))) if l > .12 else 1; q = np.linspace(s[j], s[k], st + 1); c = np.stack([u1 + (u2 - u1) * q, v1 + (v2 - v1) * q], 1); d = np.array([u2 - u1, v2 - v1]) / l; h = np.array([-d[1], d[0]]); z = o.at(o.S, c) - deep
                    for a, b, da, db, nn in ((-.5, -.32, t, 0, (-.9, .45)), (-.32, .32, 0, 0, (0, 1)), (.32, .5, 0, t, (.9, .45))):
                        i = len(V); nr = np.array([h[0] * nn[0], h[1] * nn[0], nn[1]])
                        for x in range(st + 1): A = c[x] + h * a * w; B = c[x] + h * b * w; V += [(A[0], A[1], z[x] - da), (B[0], B[1], z[x] - db)]; N += [nr, nr]
                        for x in range(st): T += [(i + 2 * x, i + 2 * x + 2, i + 2 * x + 3), (i + 2 * x, i + 2 * x + 3, i + 2 * x + 1)]
                j = k + 1
        if not T: return 0
        V, N, T = np.array(V), np.array(N, 'f8'), np.array(T); a = V[T]; f = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); b = (f * N[T[:, 0]]).sum(1) < 0; T[b] = T[b][:, ::-1]
        return o.add(mat, V, N, T, col=col, ao=.95)

    def hexes(o, c, flat=0, asp=1.):
        """рёбра сот: c расстояние между центрами, asp вытянутость поперёк, flat 1: плоской стороной вверх"""
        r = c / np.sqrt(3); E = {}; H, W = o.v1 - o.v0, o.u1 - o.u0; u0, v0 = (o.u0 + o.u1) / 2, (o.v0 + o.v1) / 2; n = int(max(W / asp, H) / c) + 4
        for i in range(-n, n + 1):
            for j in range(-n, n + 1):
                x, y = c * (i + .5 * (j % 2)), 1.5 * r * j; a = np.pi / 6 + np.arange(7) * np.pi / 3; p = np.stack([x + r * np.cos(a), y + r * np.sin(a)], 1)
                if flat: p = p[:, ::-1]
                p = p * [asp, 1] + [u0, v0]
                if p[:, 0].max() < o.u0 or p[:, 0].min() > o.u1 or p[:, 1].max() < o.v0 or p[:, 1].min() > o.v1: continue
                for A, B in zip(p, p[1:]): k = tuple(sorted([tuple(np.round(A, 4)), tuple(np.round(B, 4))])); E[k] = (*k[0], *k[1])
        return list(E.values())

    def frame(o, w, deep, t, mat='gloss', col=(.015, .015, .017)):
        """рамка по краю проёма шириной w"""
        S = o.rim(); uv, T, E = S; i, r = np.unique(E, return_inverse=True); r = r.reshape(-1, 2); m = len(i); p = uv[i]; h = .003; g = np.stack([o.at(o.D, p + [h, 0]) - o.at(o.D, p - [h, 0]), o.at(o.D, p + [0, h]) - o.at(o.D, p - [0, h])], 1); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9); q = p + g * w
        A, n = o.pos(p, deep); B, _ = o.pos(q, deep); C, _ = o.pos(q, deep + t); F = np.concatenate([np.stack([r[:, 0], r[:, 1], r[:, 1] + m], 1), np.stack([r[:, 0], r[:, 1] + m, r[:, 0] + m], 1)]); z = np.array([0, 0, 1.])
        def face(X, Y, N): V = np.concatenate([X, Y]); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); NN = np.concatenate([N, N]); G = F.copy(); b = (f * NN[F[:, 0]]).sum(1) < 0; G[b] = G[b][:, ::-1]; return o.add(mat, V, NN, G, col=col)
        return face(A, B, np.tile(z, (m, 1))) + face(B, C, np.concatenate([g, 0 * g[:, :1]], 1))

    def rim(o):
        if not hasattr(o, '_rim'): o._rim = o.sheet(edge=-.0015, g=.08, h=.012, tol=.0015)
        return o._rim

    def bed(o, deep=.07, lip=.0, wall='trim', floor='trim', col=(.010, .010, .011)):
        S = o.rim(); return o.wall(wall, S, lip, deep, 1, col=(.018, .018, .02)) + o.top(floor, S, deep, col=col, ao=.5)


def grille(P, end, box, seed, cell=.03, w=.0045, deep=.016, t=.014, floor=.06, frame=.006, yaw=0, kill=r'_(trim|gloss|metal|inner|chrome|carbon)$', asp=1., flat=0, slats=None, mid=0, solid=r'_paint1$', lim=None, col=(.028, .028, .031), fcol=(.015, .015, .017), kdeep=.10, grow=0., deg=2, mat='trim', fmat='gloss', close=.004, kgrow=.012, lip=0., on=r'_paint1$', ring=.006, low=.12, kout=.10):
    """решётка в проём: соты cell или планки slats [(x1 y1 x2 y2)]. mid 1: один проём посередине"""
    out = []
    for s in (1,) if mid else (1, -1):
        o = Hole(P, s, end, box, seed, yaw, solid=solid, lim=lim, grow=grow, deg=deg, close=close, on=on, ring=ring, low=low); a = o.kill(kill, kdeep, kout, grow=kgrow); n = o.bed(floor, lip)
        if frame: n += o.frame(frame, max(lip, deep - .006), .012, fmat, fcol)
        n += o.bars(slats(o) if slats else o.hexes(cell, flat, asp), w, deep, t, mat, col); out.append(f'{o.area * 1e4:.0f}см2 -{a} +{n}')
    return 'решётка ' + ' | '.join(out)


def edge(P, end, box, seed, net=r'_trim$', yaw=0, mid=0, w=.006, t=.014, up=.002, solid=r'_paint1$', behind=.012, cout=.06, clip=None, mat='gloss', col=(.015, .015, .017), lim=None, deg=2, close=.004, cdeep=.06, bed=.022):
    """родную решётку обрезать по проёму и закрыть край рамкой"""
    out = []
    for s in (1,) if mid else (1, -1):
        o = Hole(P, s, end, box, seed, yaw, solid=solid, lim=lim, net=net, behind=behind, deg=deg, close=close); a = o.clip(clip or net, cdeep, cout); n = o.frame(w, -up, t, mat, col) if w else 0; n += o.bed(bed, 0) if bed else 0; out.append(f'{o.area * 1e4:.0f}см2 -{a} +{n}')
    return 'край решётки ' + ' | '.join(out)


def plug(P, end, pts, deep=.003, mat='paint1', part='', mid=0, yaw=0, lod=('L0', 'L1'), on=r'_paint1$', gap=.05, g=.02):
    """заплата под щель в кузове: гладкая поверхность через края, чуть глубже краски, в многоугольнике pts"""
    n = 0; a = poly(pts); x = [p[0] for p in pts]; y = [p[1] for p in pts]; box = (min(x) - .01, max(x) + .01, min(y) - .01, max(y) + .01)
    for l in lod:
        for s in (1,) if mid else (1, -1):
            o = Lamp(P, s, end, box, yaw, on=on, see=on, area=a, lod=l, smooth=1.5); r = int(gap / o.d) | 1; Z = np.where(np.char.endswith(o.N0, tuple(on.strip('_$()').split('|'))[0]) | (o.D0 > -8), np.maximum(o.D0, np.median(o.D0[o.m & (o.D0 > -8)]) - .15), np.median(o.D0[o.D0 > -8]) - .15); o.S = nd.gaussian_filter(nd.grey_closing(Z, (r, r)), 1.5); S = o.sheet(g=g if l == 'L0' else .05, tol=.001); n += o.top(mat, S, deep, z=part)
    return n
