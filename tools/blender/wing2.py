"""Накладка арки по краю крыла (own2.py): ровный профиль ведётся по кромке арки и лежит на кузове, поэтому нет ни щелей, ни ступенек."""
import re
import numpy as np
from scipy import ndimage as nd
from cario import tris, sub
from arch2 import side, ras, D
from wheel2 import mesh
FORM = dict(ar1=[(-.003, -.014), (-.003, .028), (.004, .033), (.046, .031), (.058, .025), (.062, -.004)], ar2=[(-.003, -.014), (-.003, .036), (.004, .041), (.030, .038), (.060, .027), (.088, .013), (.110, .003), (.114, -.004)])
FORM['ar4'] = FORM['ar2']


def grid(G, s, crease=.75):
    """полосы между строками G [строка, угол, 3] с нормалями: острые рёбра остаются острыми"""
    m, n = G.shape[:2]; du = np.gradient(G, axis=1); S = np.cross(G[1:] - G[:-1], (du[1:] + du[:-1]) / 2); S /= np.maximum(np.linalg.norm(S, axis=2), 1e-9)[:, :, None]; S *= np.sign(S[3, :, 0].mean() * s); V, N, T = [], [], []
    for i in range(m - 1):
        for r, o in ((i, i - 1), (i + 1, i + 1)):
            q = S[i].copy()
            if 0 <= o < m - 1: k = (S[o] * S[i]).sum(1) > crease; q[k] += S[o][k]
            V.append(G[r]); N.append(q)
        b = 2 * i * n; j = np.arange(n - 1); T += [np.stack([b + j, b + j + 1, b + n + j + 1], 1), np.stack([b + j, b + n + j + 1, b + n + j], 1)]
    return np.concatenate(V), np.concatenate(N), np.concatenate(T)


def wing(P, info, wheels=(2, 3), lo=-9, hi=188, step=4., near=.42, end=14., lip=-.03):
    n = 0
    for i in wheels:
        o = side(P, info, i, 'L0', lip); s, z, R = o['s'], o['z'], o['R']; ok = np.isfinite(o['L']); a = np.radians(np.arange(max(lo, np.degrees(o['th'][ok][0]) + .5), min(hi, np.degrees(o['th'][ok][-1]) - .5) + .01, step)); L = np.interp(a, o['th'][ok], nd.gaussian_filter1d(nd.median_filter(o['L'][ok], 5), 1.))
        S = [t[((t[:, :, 0] * s).min(1) > abs(o['x']) - near) & (abs(t[:, :, 2] - z).min(1) < .64)] for k, q in P.items() if re.match(r'L0_Z(?!k|y|in|st|sp|ty|dc|cl).*_(paint\d|carbon|gloss|trim)$', k) for t in [tris(q)]]; S = np.concatenate(S); A = ras(S[:, :, 2] - z, S[:, :, 1], S[:, :, 0] * s, -.62, .10, int(1.24 / D), int(.85 / D))
        bad = A < 0; j = nd.distance_transform_edt(bad, return_distances=False, return_indices=True); A = np.where(bad, A[tuple(j)], A); e = np.clip(np.minimum(a - a[0], a[-1] - a) / np.radians(end), 0, 1); e = .12 + .88 * (3 * e * e - 2 * e ** 3); c, q = np.cos(a), np.sin(a)
        F = {}
        for k in [k for k in P if re.match(r'L0_Zkar[124]_', k)]:
            m = tris(P[k]); f = (abs(m[:, :, 2].mean(1) - z) < .8) & (m[:, :, 0].mean(1) * s > 0); r = sub(P[k], ~f)
            if r is None: P.pop(k); F[k] = 1
            else: P[k] = r; F[k] = 1
        for ar in ('ar1', 'ar2', 'ar4'):
            ks = [k for k in F if k.startswith('L0_Zk' + ar)]
            if not ks: continue
            G = []
            for t, h in FORM[ar]:
                tt = t * (.35 + .65 * e) if t > 0 else t + 0 * e; x = nd.gaussian_filter1d(np.array([nd.map_coordinates(A, [[(R + (l + max(u, .006)) * b - .10) / D - .5], [((l + max(u, .006)) * d + .62) / D - .5]], order=1, mode='nearest')[0] for l, u, d, b in zip(L, tt, c, q)]), 1.); h = h * e if h > 0 else h + 0 * e; r = L + tt; G.append(np.stack([s * (x + h), R + r * q, z + r * c], 1))
            G = np.array(G); key = 'L0_Zk' + ar + ('_k' if ar == 'ar1' else '_paint1'); n += mesh(P, key, *grid(G, s))
            for w, nz in ((0, G[1, 0] - G[1, 1]), (-1, G[1, -1] - G[1, -2])): V = G[:, w]; n += mesh(P, key, V, [nz] * len(V), [(0, u, u + 1) for u in range(1, len(V) - 1)]) # торцы
            row = lambda g, v: np.array([np.interp(v, np.degrees(a), g[:, d]) for d in range(3)])
            if ar == 'ar1':
                for v in np.arange(8, 180, 18.):
                    p, p2, p3 = (row(G[2], v) + row(G[3], v)) / 2, row(G[3], v), row(G[2], v + 2); u = p2 - row(G[2], v); u /= np.linalg.norm(u); w = p3 - row(G[2], v); w -= u * (w @ u); w /= np.linalg.norm(w); nn = np.cross(u, w); nn *= np.sign(nn[0] * s); t = np.arange(8) / 8 * 2 * np.pi; ring = np.array([u * np.cos(b) + w * np.sin(b) for b in t]); V = np.concatenate([p + ring * .0062, p + ring * .0045 + nn * .0032, [p + nn * .0036]]); N = np.concatenate([ring + nn * .3, ring * .5 + nn, [nn]])
                    n += mesh(P, 'L0_Zkar1_chrome', V, N, [x for b in range(8) for x in ((b, (b + 1) % 8, 8 + (b + 1) % 8), (b, 8 + (b + 1) % 8, 8 + b), (8 + b, 8 + (b + 1) % 8, 16))])
            if ar == 'ar4':
                for v in np.arange(70, 112, 6.):
                    q4 = [row(G[2], v), row(G[2], v + 1.5), row(G[4], v + 1.5), row(G[4], v)]; nn = np.cross(q4[1] - q4[0], q4[3] - q4[0]); nn /= np.linalg.norm(nn); nn *= np.sign(nn[0] * s); m4 = [(row(G[3], v) + nn * .0022), (row(G[3], v + 1.5) + nn * .0022)]; V = [p + nn * .0016 for p in q4] + m4; n += mesh(P, 'L0_Zkar4_gloss', V, [nn] * 6, [(0, 1, 5), (0, 5, 4), (4, 5, 2), (4, 2, 3)])
    return n
