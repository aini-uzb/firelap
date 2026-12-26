"""Дальняя сетка (L2) без граней, которых не видно ни с одной стороны: python tools/blender/cull.py [--fix] код [код…]
Видимость считает flipv.mjs с 21 стороны, колёса сквозные; соседи видимых граней остаются, чтобы не было щелей.
--grid=0.025 ещё и сводит точки краски и пластика в клетки такого размера (65 м: точка экрана 7 см)."""
import os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from flip import SEE, views

def grid(q, e):
    """точки одной клетки с одинаковым направлением нормали сливаются в среднюю"""
    k = np.concatenate([np.round(q['P'] / e), np.round(q['N'] * 1.2)], 1).astype('i8'); _, r = np.unique(k, axis=0, return_inverse=True); r = r.reshape(-1); n = r.max() + 1; c = np.bincount(r, minlength=n)[:, None]; o = {}
    for a, v in q.items():
        if a == 'I': continue
        u = v.reshape(len(v), -1).astype('f8'); m = np.stack([np.bincount(r, u[:, j], n) for j in range(u.shape[1])], 1) / c
        if a == 'N': m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
        o[a] = m.reshape((n,) + v.shape[1:]).astype(v.dtype)
    _, w = np.unique(np.round(q['P'] / e).astype('i8'), axis=0, return_inverse=True); w = w.reshape(-1); cw = np.bincount(w)[:, None]; M = np.stack([np.bincount(w, q['P'][:, j].astype('f8')) for j in range(3)], 1) / cw; o['P'][r] = M[w] # швы между нормалями не расходятся
    T = r[q['I']]; W = w[q['I']]; ok = (W[:, 0] != W[:, 1]) & (W[:, 1] != W[:, 2]) & (W[:, 0] != W[:, 2]); T = T[ok]; _, u = np.unique(np.sort(W[ok], 1), axis=0, return_index=True); T = T[np.sort(u)]; x, t = np.unique(T, return_inverse=True)
    return {**{a: v[x] for a, v in o.items()}, 'I': t.reshape(-1, 3).astype('i4')}

if __name__ == '__main__':
    fix = '--fix' in sys.argv; g = next((float(a[7:]) for a in sys.argv if a.startswith('--grid=')), 0)
    for i in [a for a in sys.argv[1:] if a[0] != '-']:
        P, info, im = cario.load(i); ks = [k for k in P if SEE.match(k) and k[1] == '2']; op = [k for k in ks if not re.search('_(glass|lens|lensr|lenso)$', k)]
        F = views(P, ks, .003)[0]; O = views(P, op, .003)[0]; n0 = sum(len(P[k]['I']) for k in P if k[1] == '2'); w = 0
        for k in ks:
            q = P[k]; see = F[k].sum(1) + (O[k].sum(1) if k in O else 0) > 0; p = np.round(q['P'] / 2e-4).astype('i8'); _, r = np.unique(p, axis=0, return_inverse=True); T = r.reshape(-1)[q['I']]; v = np.zeros(r.max() + 1, bool); v[T[see]] = 1; keep = see | (v[T].sum(1) >= 2); w += int((~keep).sum())
            if keep.all(): continue
            s = cario.sub(q, keep) if keep.any() else None
            if s is None: del P[k]
            else: P[k] = s
        if g:
            for k in [k for k in ks if k in P and re.search('_(paint1|paint2|trim|gloss|inner|carbon|chrome)$', k)]:
                n = len(P[k]['I']); s = grid(P[k], g); w += n - len(s['I'])
                if len(s['I']): P[k] = s
        print(f'{i}: дальняя {n0} -> {n0 - w} граней', flush=True)
        if fix and w: os.remove(cario.path(i)); cario.save(i, P, info, im)
