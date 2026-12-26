"""Мелкие дыры в краске: замкнутые края короче порога зашиваются той же краской (own2.py)."""
import re
import numpy as np
from cario import tris, join


def sew(P, box, mats='_paint1$', per=.12, lod='L0', end=0, big=40):
    """box: x0 x1 (по модулю) y0 y1 z0 z1. per: самая длинная дыра по периметру, м"""
    n = 0
    for k in [k for k in P if re.match(lod + r'_Z(?!k|in|st|sp|ty|dc|cl)', k) and re.search(mats, k)]:
        q = P[k]; V = np.round(q['P'] / 1.5e-4).astype('i8'); u, inv = np.unique(V, axis=0, return_inverse=True); inv = inv.ravel(); I = inv[q['I']]; ok = (I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 2] != I[:, 0]); I = I[ok]; src = q['I'][ok]
        E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); O = np.concatenate([src[:, [0, 1]], src[:, [1, 2]], src[:, [2, 0]]]); key = E[:, 0] * len(u) + E[:, 1]; rev = E[:, 1] * len(u) + E[:, 0]; free = ~np.isin(key, rev)
        nx = {}; pt = {}
        for (a, b), (oa, ob) in zip(E[free], O[free]): nx.setdefault(b, []).append(a); pt[a] = oa; pt[b] = ob # обход против грани: заплата лицом туда же
        used = set(); T = []
        for a in list(nx):
            if a in used: continue
            L = [a]; c = a
            while True:
                w = [v for v in nx.get(c, ()) if v not in L[1:]]
                if not w: L = None; break
                c = w[0]
                if c == a: break
                L.append(c)
                if len(L) > big: L = None; break
            if not L or len(L) < 3: continue
            used.update(L); p = q['P'][[pt[v] for v in L]]; r = np.linalg.norm(p - np.roll(p, 1, 0), axis=1).sum(); c = p.mean(0)
            if r > per or not (box[0] <= abs(c[0]) <= box[1] and box[2] <= c[1] <= box[3] and box[4] <= c[2] <= box[5]): continue
            j = [pt[v] for v in L]
            while len(j) > 3: # отрезаем самые острые уши
                p = q['P'][j]; a_ = np.roll(p, 1, 0) - p; b_ = np.roll(p, -1, 0) - p; co = (a_ * b_).sum(1) / np.maximum(np.linalg.norm(a_, axis=1) * np.linalg.norm(b_, axis=1), 1e-12); m = int(np.argmax(co)); T.append((j[m - 1], j[m], j[(m + 1) % len(j)])); j.pop(m)
            T.append(tuple(j)); n += 1
        if T: P[k] = {**q, 'I': np.concatenate([q['I'], np.array(T, 'i4')])}
    return n
