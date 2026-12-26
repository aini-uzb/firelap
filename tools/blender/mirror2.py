"""Зеркала для own2.py: ровное зеркальное стекло по контуру корпуса, заплаты корпуса."""
import re
import numpy as np
from scipy import ndimage as nd
from cario import tris
from wheel2 import mesh


def look(P, s, box, lod='L0', d=.002, end=-1, mats=r'.'):
    """карта ближайших точек корпуса зеркала, если смотреть сзади (end=-1) или спереди. box: x0 x1 y0 y1 z0 z1, x по модулю"""
    x0, x1, y0, y1, z0, z1 = box; w, h = int((x1 - x0) / d), int((y1 - y0) / d); Z = np.full((h, w), 9.)
    for k, q in P.items():
        if not re.match(lod + r'_Z(?!k|y|in|st|sp|ty|dc|cl)', k) or re.search('_glass$', k) or not re.search(mats, k): continue
        t = tris(q) * [s, 1, 1]; c = t.mean(1); m = (t[:, :, 0].min(1) > x0 - .02) & (t[:, :, 0].max(1) < x1 + .02) & (t[:, :, 1].min(1) > y0 - .05) & (t[:, :, 1].max(1) < y1 + .03) & (c[:, 2] > z0) & (c[:, 2] < z1)
        for T in t[m]:
            u = (T[:, 0] - x0) / d - .5; v = (T[:, 1] - y0) / d - .5; a0, a1 = int(max(np.ceil(u.min()), 0)), int(min(np.floor(u.max()), w - 1)); b0, b1 = int(max(np.ceil(v.min()), 0)), int(min(np.floor(v.max()), h - 1))
            if a1 < a0 or b1 < b0: continue
            X, Y = np.meshgrid(np.arange(a0, a1 + 1), np.arange(b0, b1 + 1)); D = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0])
            if abs(D) < 1e-9: continue
            p = ((X - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (Y - v[0])) / D; q_ = ((u[1] - u[0]) * (Y - v[0]) - (X - u[0]) * (v[1] - v[0])) / D; i = (p >= -.01) & (q_ >= -.01) & (p + q_ <= 1.01)
            z = (T[0, 2] + p * (T[1, 2] - T[0, 2]) + q_ * (T[2, 2] - T[0, 2])) * -end; S = Z[b0:b1 + 1, a0:a1 + 1]; S[i] = np.minimum(S[i], z[i])
    return Z, (x0, y0, d)


def glass(P, box, rim=.008, rec=.003, open=.02, n=40, lods=('L0', 'L1'), tilt=None):
    """стекло: контур корпуса сзади, внутрь на rim, плоскость по самому краю и на rec глубже. Старое за ним остаётся закрытым"""
    r = []
    for lod in lods:
        for s in (1, -1):
            Z, (x0, y0, d) = look(P, s, box, lod); m = nd.binary_fill_holes(nd.binary_closing(np.pad(Z < 8, 8), np.ones((9, 9)))[8:-8, 8:-8])
            k = int(open / d) | 1; yy, xx = np.mgrid[-(k // 2):k // 2 + 1, -(k // 2):k // 2 + 1]; m = nd.binary_opening(m, xx ** 2 + yy ** 2 <= (k // 2) ** 2); l, c = nd.label(m)
            if not c: r.append('нет корпуса'); continue
            m = l == 1 + np.argmax(nd.sum(m, l, range(1, c + 1))); e = nd.distance_transform_edt(m) * d; g = (e > .0025) & (e < rim) & (Z < 8); Y, X = np.nonzero(g); A = np.stack([np.ones(len(X)), x0 + (X + .5) * d, y0 + (Y + .5) * d], 1); z = Z[g]; w = np.ones(len(z), bool)
            for _ in range(8): f = np.linalg.lstsq(A[w], z[w], rcond=None)[0]; q = z - A @ f; w = (q < .004) & (q > -.02)
            top = np.percentile((z - A @ f)[w], 8); Y, X = np.nonzero(m); cx, cy = X.mean(), Y.mean(); a = np.arange(n) / n * 2 * np.pi; R = np.arange(0, 200, .25); q = nd.map_coordinates(e, [cy + np.sin(a)[:, None] * R, cx + np.cos(a)[:, None] * R], order=1, cval=0); R = np.array([R[np.nonzero(v > rim)[0].max()] if (v > rim).any() else 0 for v in q]); R = nd.gaussian_filter1d(R, .8, mode='wrap')
            x = x0 + (np.append(cx, cx + np.cos(a) * R) + .5) * d; y = y0 + (np.append(cy, cy + np.sin(a) * R) + .5) * d; zz = f[0] + f[1] * x + f[2] * y + top + rec; V = np.stack([x * s, y, zz], 1); N = np.tile([-f[1] * s * -1., f[2], -1.], (n + 1, 1)); N[:, 0] = f[1] * s; T = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
            mesh(P, f'{lod}_Zm_mirror', V, N, T); r.append(f'{lod} {"лп"[s < 0]} {R.min() * d * 2e2:.0f}..{R.max() * d * 2e2:.0f}см z{zz.min():.3f}..{zz.max():.3f}')
    return 'зеркало ' + ', '.join(r)
