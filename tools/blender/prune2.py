"""Убрать грани, которых не видно ни с одной стороны (own2.py): только в деталях, заданных шаблоном."""
import re
import numpy as np
import cario
from cario import tris, sub


def prune(P, keys, lod='L0', d=.003, tol=.004, n=34):
    """keys: шаблон деталей, где ищем лишнее. Смотрим с n сторон сверху, сбоку, снизу; колёса и стёкла ничего не закрывают"""
    C = [k for k in P if k.startswith(lod) and re.search(keys, k)]; O = [k for k in P if re.match(lod + r'_Z(?!k|y|in|st|sp|ty|dc|cl)', k) and not re.search(r'_(glass|lens\w*)$', k)]
    if not C: return 0
    S = {}
    for k in C: t = tris(P[k]); c = t.mean(1, keepdims=True); S[k] = [np.concatenate([c, c + (t - c) * .8, c + (t[:, [0, 1, 2]] + t[:, [1, 2, 0]] - 2 * c) * .4], 1), np.zeros(len(t), bool)]
    i = np.arange(n) + .5; h = 1 - 1.35 * i / n; a = np.pi * (1 + 5 ** .5) * i; r = np.sqrt(np.maximum(1 - h * h, 0)); m0 = np.array([0, .6, 0])
    for D in np.stack([r * np.cos(a), h, r * np.sin(a)], 1):
        u = np.cross([0, 1, 0], D); u /= np.linalg.norm(u); v = np.cross(D, u); M = np.stack([u, v, D], 1); Q = {k: dict(P=((P[k]['P'] - m0) @ M).astype('f4'), I=P[k]['I']) for k in O}; Z = cario.raster(Q, O, x0=-2.9, x1=2.9, y0=-1.7, y1=1.7, d=d, near=-99)[0]
        for k in C:
            q = (S[k][0] - m0) @ M; x = ((q[..., 0] + 2.9) / d).astype(int).clip(0, Z.shape[1] - 1); y = ((q[..., 1] + 1.7) / d).astype(int).clip(0, Z.shape[0] - 1); S[k][1] |= (q[..., 2] > Z[y, x] - tol).any(1)
    g = 0
    for k in C:
        m = S[k][1]; g += int((~m).sum()); w = sub(P[k], m)
        if w is None: del P[k]
        else: P[k] = w
    return g
