"""что видно снаружи: сколько см² материала (или чёрной изнанки панелей) выходит на глаза. Мазки глубины с 6 сторон, без видеокарты.
python tools/blender/vis.py "коды" [маска материала|liner] [шаг мм]   печатает куски: сторона, деталь, место, площадь"""
import sys
from fix3 import *
VIEWS = {'нос': (0, .05, 1), 'корма': (0, .05, -1), 'лево': (1, .05, 0), 'верх': (0, 1, .001), 'нос-лево': (.7, .35, 1), 'корма-лево': (.7, .35, -1)}
def pts(T, st):
    e = np.maximum(np.maximum(np.linalg.norm(T[:, 1] - T[:, 0], axis=1), np.linalg.norm(T[:, 2] - T[:, 0], axis=1)), np.linalg.norm(T[:, 2] - T[:, 1], axis=1)); n = np.clip(np.ceil(e / st).astype(int), 1, 400); X, J = [], []
    for k in np.unique(n):
        i = np.flatnonzero(n == k); u, v = np.meshgrid(np.arange(k + 1) / k, np.arange(k + 1) / k); m = u + v <= 1.0001; u, v = u[m], v[m]
        X.append((T[i, None, 0] + (T[i, 1] - T[i, 0])[:, None] * u[:, None] + (T[i, 2] - T[i, 0])[:, None] * v[:, None]).reshape(-1, 3)); J.append(np.repeat(i, len(u)))
    return np.concatenate(X), np.concatenate(J)
def seen(P, st=.007, lod='0', skip=r'L\d_Z(k|sp|ty|dc|cl|in|st|y|p_|q_)'):
    """для каждой детали: какие её грани видны, по сторонам"""
    ks = [k for k in P if k[1] == lod and not re.match(skip, k)]; O = {k: {} for k in ks}; T = np.concatenate([tris(P[k]) for k in ks]).astype('f8'); off = np.cumsum([0] + [len(P[k]['I']) for k in ks]); N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); X, J = pts(T, st * .9); gl = np.concatenate([np.full(len(P[k]['I']), k.endswith(('glass', 'lens', 'lensr', 'lenso'))) for k in ks])
    for nm, d in VIEWS.items():
        d = np.array(d, float); d /= np.linalg.norm(d); r = np.cross((0, 1, 0), d); r /= np.linalg.norm(r); u = np.cross(d, r); f = (N[J] @ d > .02) & ~gl[J]; x, j = X[f], J[f]; a, b, z = x @ r, x @ u, x @ d; A = np.floor((a - a.min()) / st).astype(int); B = np.floor((b - b.min()) / st).astype(int); key = A * (B.max() + 1) + B; zb = np.full(key.max() + 1, -9.); np.maximum.at(zb, key, z); top = np.flatnonzero(z >= zb[key] - 1e-9); _, q = np.unique(key[top], return_index=True); top = top[q]
        c = np.bincount(j[top], minlength=len(T)) * st * st * 1e4
        for k, s, e in zip(ks, off[:-1], off[1:]): O[k][nm] = c[s:e]
    return O
def lin(q): return np.abs(q['col'][q['I']] - LIN).max((1, 2)) < .0016 if 'col' in q else np.zeros(len(q['I']), bool)
if __name__ == '__main__':
    m = sys.argv[2] if len(sys.argv) > 2 else 'liner'; st = float(sys.argv[3]) / 1000 if len(sys.argv) > 3 else .007
    for i in sys.argv[1].split():
        P, _, _ = cario.load(i); O = seen(P, st); R = []
        for k, V in O.items():
            f = lin(P[k]) if m == 'liner' else np.full(len(P[k]['I']), bool(re.search(m, k)))
            if not f.any(): continue
            c = mid(P[k]); g = np.round(np.c_[np.abs(c[:, 0]), c[:, 1:]] / .15).astype(int)
            for nm, a in V.items():
                h = f & (a > 0)
                if not h.any(): continue
                u, j = np.unique(g[h], axis=0, return_inverse=True); s = np.bincount(j.ravel(), a[h])
                for q in range(len(u)):
                    e = h.nonzero()[0][j.ravel() == q]; v = tris(P[k])[e]; R.append((s[q], nm, k[4:], tuple(np.round(np.r_[np.abs(v[..., 0]).min(), np.abs(v[..., 0]).max(), v[..., 1].min(), v[..., 1].max(), v[..., 2].min(), v[..., 2].max()], 2).tolist())))
        R.sort(reverse=True); print(i, 'видно всего, см²:', {n: round(sum(r[0] for r in R if r[1] == n)) for n in VIEWS})
        for r in R[:int(sys.argv[4]) if len(sys.argv) > 4 else 12]: print('   %6.1f %s %s x %.2f..%.2f y %.2f..%.2f z %.2f..%.2f' % (r[0], r[1], r[2], *r[3]))
