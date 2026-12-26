"""Арки: чёрная кромка подкрылка ровно по краю крыла (own2.py) и проверка, что в щель между крылом и шиной не видно улицу.
python tools/blender/arch2.py коды   печатает просвет у каждого колеса, см2: прямо сбоку и под углом"""
import os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy import ndimage as nd
from cario import tris
from wheel2 import mesh
D = .004


def ras(U, V, W, u0, v0, w, h, d=D):
    """карта самых близких (больших W) точек граней: U V W по три угла"""
    Z = np.full((h, w), -9.); U = (U - u0) / d - .5; V = (V - v0) / d - .5; k = (U.max(1) > 0) & (U.min(1) < w) & (V.max(1) > 0) & (V.min(1) < h)
    for u, v, z in zip(U[k], V[k], W[k]):
        a0, a1, b0, b1 = max(int(np.ceil(u.min())), 0), min(int(np.floor(u.max())), w - 1), max(int(np.ceil(v.min())), 0), min(int(np.floor(v.max())), h - 1)
        if a1 < a0 or b1 < b0: continue
        E = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0])
        if abs(E) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(a0, a1 + 1), np.arange(b0, b1 + 1)); p = ((X - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (Y - v[0])) / E; q = ((u[1] - u[0]) * (Y - v[0]) - (X - u[0]) * (v[1] - v[0])) / E; i = (p >= -.001) & (q >= -.001) & (p + q <= 1.001)
        S = Z[b0:b1 + 1, a0:a1 + 1]; S[i] = np.maximum(S[i], (z[0] + p * (z[1] - z[0]) + q * (z[2] - z[0]))[i])
    return Z


def side(P, info, i, lod='L0', near=.10):
    """край арки у колеса i: углы, радиус края, вылет края; и просветы"""
    x, z = info['hubs'][i]; s = 1 if x > 0 else -1; R = info['R'] if isinstance(info['R'], (int, float)) else info['R'][i // 2]; W = info['W'][i // 2] * .2856; T = []; S = []
    for k, q in P.items():
        if not re.match(lod + r'_Z(?!k|y|in|st|sp|ty|dc|cl)', k): continue
        t = tris(q); t = t[(abs(t[:, :, 2] - z).min(1) < .62) & ((t[:, :, 0] * s).max(1) > .0)]
        if not len(t): continue
        T.append(t)
        if re.search(r'_(paint\d|carbon|gloss|trim)$', k): u = t[(t[:, :, 0] * s).min(1) > abs(x) - near]; S.append(u)
    T = np.concatenate(T); S = np.concatenate(S); n = int(1.24 / D); m = int(.85 / D); A = ras(S[:, :, 2] - z, S[:, :, 1], S[:, :, 0] * s, -.62, .10, n, m)
    th = np.radians(np.arange(-6, 187, 4.)); L, X = [], []
    for a in th:
        r = np.arange(R * 1.0, .60, .002); v = nd.map_coordinates(A, [(R + r * np.sin(a) - .10) / D - .5, (r * np.cos(a) + .62) / D - .5], order=0, cval=-9); ok = v > 0; g = np.convolve(ok, np.ones(8), 'valid') >= 8; j = np.argmax(g) if g.any() else -1
        L.append(r[j] if j >= 0 else np.nan); X.append(np.median(v[j:j + 4]) if j >= 0 else np.nan)
    return dict(s=s, x=x, z=z, R=R, th=th, L=np.array(L), X=np.array(X), T=T)


def gap(o, shear=((0, 0), (.45, 0), (-.45, 0), (0, .30))):
    """просвет между краем крыла и шиной, см2, для взглядов прямо и наискось"""
    n, m = int(1.24 / D), int(.85 / D); r = []; th, L = o['th'], o['L']; ok = np.isfinite(L)
    if ok.sum() < 8: return [0.] * len(shear)
    Y, X = np.mgrid[0:m, 0:n]; v = .10 + (Y + .5) * D - o['R']; u = -.62 + (X + .5) * D; rr = np.hypot(u, v); a = np.arctan2(v, u); a = np.where(a < -np.pi / 2, a + 2 * np.pi, a); Li = np.interp(a, th[ok], L[ok], left=0, right=0); open_ = (rr < Li - .003) & (rr > o['R'] + .004) & (v > -.02)
    for kz, ky in shear:
        T = o['T']; dx = abs(o['x']) + .1 - T[:, :, 0] * o['s']; Z = ras(T[:, :, 2] - o['z'] + kz * dx, T[:, :, 1] + ky * dx, T[:, :, 0] * o['s'], -.62, .10, n, m); r.append(float((open_ & (Z < 0)).sum() * D * D * 1e4))
    return r


def rim(P, info, lod='L0', inn=.010, out=.015, deep=.09, only=(0, 1, 2, 3), near=.10, dx=.012):
    """чёрная кромка по краю крыла и полоса внутрь за ней"""
    n = 0
    for i in only:
        o = side(P, info, i, lod, near); L, X = o['L'].copy(), o['X'].copy(); ok = np.isfinite(L)
        if ok.sum() < 12: continue
        a = o['th'][ok]; L, X = L[ok], X[ok]; M = nd.median_filter(L, 5); b = abs(L - M) > .012; L[b] = M[b]; X = nd.median_filter(X, 5); L = nd.gaussian_filter1d(L, .6); X = nd.gaussian_filter1d(X, 1.); lo = np.maximum(L - inn, o['R'] + .006); c, s_ = np.cos(a), np.sin(a); s = o['s']; m = len(a); V, N, T = [], [], []
        def row(r, x, nx, nr): V.extend(zip(s * x, o['R'] + r * s_, o['z'] + r * c)); N.extend([(s * nx, nr * q, nr * p) for p, q in zip(c, s_)])
        row(lo, X - dx, 1, 0); row(L + out, X - dx, 1, 0); row(lo, X - dx, 0, -1); row(L + .02, X - dx - deep, 0, -1)
        for k in (0, 2):
            for j in range(m - 1):
                if a[j + 1] - a[j] > .1: continue
                p = k * m + j; T += [(p, p + 1, p + m + 1), (p, p + m + 1, p + m)]
        n += mesh(P, f'{lod}_Z_inner', V, N, T, .4)
    return n


def wall(P, info, only=(0, 1, 2, 3), lod='L0', dx=.31, r0=.75):
    """чёрная внутренняя стенка арки за колесом: в щель между шиной и крылом не видно улицу. Лицом наружу, повёрнутое колесо её не достаёт"""
    n = 0
    for i in only:
        o = side(P, info, i, lod); ok = np.isfinite(o['L']); a = np.radians(np.arange(-24, 205, 6.)); L = np.interp(a, o['th'][ok], o['L'][ok]); s, R = o['s'], o['R']; V = []
        X = s * (abs(o['x']) - dx); B = [t for k, q in P.items() if re.match(lod + r'_Z(?!k|y|in|st|sp|ty|dc|cl)', k) and k != f'{lod}_Z_inner' for t in [tris(q)]]; B = np.concatenate(B); B = B[(B[:, :, 0].min(1) < X + .06) & (B[:, :, 0].max(1) > X - .06) & (abs(B[:, :, 2] - o['z']).min(1) < .7) & (B[:, :, 1].min(1) > .45)]; H = ras(B[:, :, 2] - o['z'], B[:, :, 0], B[:, :, 1], -.7, X - .06, 140, 12, .01); H = np.where(H > 0, H, 9).min(0) # кузов над стенкой: выше него не выходить
        far = np.cos(a) * np.sign(o['z']) > 0; L = np.where(far, -.035, L) # к бамперу стенка не шире шины: иначе торчит перед ним
        for r in (R * r0 + 0 * a, R + L + .03): z = r * np.cos(a); top = nd.minimum_filter1d(H, 9)[np.clip(((z + .7) / .01).astype(int), 0, 139)] - .05; V += list(zip(X + 0 * a, np.clip(R + r * np.sin(a), .20, np.minimum(top, R + .22)), o['z'] + z))
        m = len(a); n += mesh(P, f'{lod}_Z_inner', V, [(s, 0, 0)] * len(V), [t for j in range(m - 1) for t in ((j, j + 1, m + j + 1), (j, m + j + 1, m + j))], .4)
    return n


if __name__ == '__main__':
    import cario
    for c in sys.argv[1:]:
        P, info, _ = cario.load(c); r = [];
        for i in range(4): o = side(P, info, i); r.append('/'.join('%.0f' % v for v in gap(o)) + ' край %.0f–%.0f мм над шиной' % (1e3 * (np.nanmin(o['L']) - o['R']), 1e3 * (np.nanmax(o['L'][8:-8]) - o['R'])))
        print(os.path.basename(c), ' | '.join(r), flush=True)
