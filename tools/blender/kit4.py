"""Обвес после правки кузова: python tools/blender/kit4.py "ids". Для каждой детали обвеса щель до кузова и доля точек у самого кузова, было (out/base4) и стало; печатает только то, что отошло больше чем на 2 мм или потеряло больше 5 % касания"""
import os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from scipy.spatial import cKDTree
H = os.path.dirname(os.path.abspath(__file__)); G = f'{H}/../../game/assets/cars'
def pts(q, st=.012):
    t = cario.tris(q).astype('f8'); a = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) / 2; r = np.random.default_rng(1); n = np.minimum(np.ceil(a / st / st * 2).astype(int) + 1, 400); i = np.repeat(np.arange(len(t)), n); u, v = r.random((2, len(i))); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]
    return np.concatenate([t.reshape(-1, 3), t[i, 0] + u[:, None] * (t[i, 1] - t[i, 0]) + v[:, None] * (t[i, 2] - t[i, 0])])
def gaps(p):
    P = cario.load(p)[0]; T = cKDTree(np.concatenate([pts(q) for k, q in P.items() if k[:3] == 'L0_' and not re.match(r'L0_Z(k|sp\d|ty|dc|cl|in|y_|st)', k)])); o = {}; K = {}
    for k, q in P.items():
        g = re.match(r'L0_Z(k[a-z]+\d+)_', k)
        if g: K.setdefault(g[1], []).append(q['P'])
    for k, v in K.items(): d = T.query(np.concatenate(v))[0]; o[k[1:]] = (d.min() * 1000, (d < .012).mean() * 100)
    return o
if __name__ == '__main__':
    bad = 0
    for i in sys.argv[1].split():
        a, b = gaps(f'{H}/out/base4/{i}.glb'), gaps(f'{G}/{i}.glb'); L = [f'{k} щель {a[k][0]:.0f}→{b[k][0]:.0f} мм, касание {a[k][1]:.0f}→{b[k][1]:.0f} %' for k in b if b[k][0] > max(a[k][0], 6) + 2 or b[k][1] < a[k][1] - 5]; bad += len(L); print(f'{i}: деталей {len(b)}, хуже стало {len(L)}', *L, sep='\n   ')
    sys.exit(bad > 0)
