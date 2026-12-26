"""Вывернутые грани: краска односторонняя, грань, повёрнутая внутрь, не рисуется, и на кузове чёрная или сквозная дыра.
Ищет грани, которые камера снаружи видит с изнанки, а соседи по ребру у них повёрнуты наоборот, и разворачивает (точки и нормали).
python tools/blender/flip.py [--fix] код [код…]   отчёт: деталь, граней, площадь см², где"""
import os, re, struct, subprocess, sys, tempfile; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
SEE = re.compile(r'L(\d)_Z(?!k|sp|ty|dc|cl|in)'); DIR = [(a, e) for a in range(0, 360, 45) for e in (3, 28)] + [(0, 88), (20, 60), (160, 60), (200, 60), (340, 60)]

def views(P, ks, e=.004):
    """на грань: сколько см² видно с лица и сколько с изнанки"""
    T = {k: P[k]['P'][P[k]['I']].astype('f8') for k in ks}; G = {}; M = []
    for k in ks: n = np.cross(T[k][:, 1] - T[k][:, 0], T[k][:, 2] - T[k][:, 0]); G[k] = n / np.maximum(np.linalg.norm(n, axis=1), 1e-14)[:, None]
    for a, el in DIR: a, el = np.radians(a), np.radians(el); w = np.array([np.sin(a) * np.cos(el), np.sin(el), np.cos(a) * np.cos(el)]); u = np.cross([0, 1, 0], w); u /= np.linalg.norm(u); M += [u, np.cross(w, u), w]
    V = np.concatenate([T[k] for k in ks]).astype('f4'); a = tempfile.mktemp('.tri'); b = a + '.out'
    with open(a, 'wb') as f: f.write(struct.pack('<ifi', len(V), e, len(DIR)) + np.array(M, 'f4').tobytes() + V.tobytes())
    subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'flipv.mjs'), a, b], check=True); c = np.fromfile(b, '<i4').reshape(-1, 2) * e * e * 1e4; os.remove(a); os.remove(b)
    o = np.cumsum([0] + [len(T[k]) for k in ks]); return {k: c[o[i]:o[i + 1]] for i, k in enumerate(ks)}, G, T

def bad(q, F, G):
    """грани, вывернутые относительно соседей: связные куски одинаковой намотки"""
    p = np.round(q['P'] / 2e-4).astype('i8'); _, r = np.unique(p, axis=0, return_inverse=True); T = r.reshape(-1)[q['I']]; n = len(T); A = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); f = np.tile(np.arange(n), 3); s = A[:, 0] < A[:, 1]; key = np.sort(A, 1); key = key[:, 0] * (r.max() + 1) + key[:, 1]; o = np.argsort(key, kind='stable'); key, f, s = key[o], f[o], s[o]
    st = np.nonzero(np.r_[True, key[1:] != key[:-1]])[0]; ln = np.diff(np.r_[st, len(key)]); st = st[ln == 2]; a, b = f[st], f[st + 1]; same = s[st] != s[st + 1]
    _, C = connected_components(coo_matrix((np.ones(same.sum()), (a[same], b[same])), (n, n)), directed=False); S = np.stack([np.bincount(C, F[:, 0]), np.bincount(C, F[:, 1])], 1)
    x = ~same & ((G[a] * G[b]).sum(1) < -.35); L = np.zeros(len(S)) # сосед по ребру лежит почти в той же плоскости, а повёрнут наоборот
    for u, v in ((a, b), (b, a)): np.maximum.at(L, C[u[x]], np.where(S[C[v[x]], 0] > S[C[v[x]], 1], S[C[v[x]], 0], 0))
    B = (S[:, 1] > .3) & (S[:, 1] > 1.5 * S[:, 0]) & (L > S[:, 1] * .2); return B[C]

if __name__ == '__main__':
    fix = '--fix' in sys.argv
    for i in [a for a in sys.argv[1:] if a[0] != '-']:
        P, info, im = cario.load(i); tot = 0; ch = 0
        for l, gl in (('0', 1), ('0', 0), ('1', 1), ('2', 1)): # второй раз без стёкол: подложка за ними
            ks = [k for k in P if SEE.match(k) and k[1] == l and (gl or not re.search('_(glass|lens|lensr|lenso)$', k))]
            if not ks: continue
            F, G, T = views(P, ks, .004 if l == '0' else .006)
            for k in ks:
                if k.endswith('_gap') or not gl and not k.endswith('_inner'): continue
                m = bad(P[k], F[k], G[k])
                if not m.any(): continue
                c = T[k][m].mean(1); w = np.argsort(-F[k][m, 1])[:3]; tot += F[k][m, 1].sum(); print(f'   {i} {k}: {m.sum()} гр, {F[k][m, 1].sum():.0f} см² с изнанки;', ' '.join(f'({c[j, 0]:.2f} {c[j, 1]:.2f} {c[j, 2]:.2f})' for j in w))
                if fix:
                    q = {a: v.copy() for a, v in P[k].items()}; t = q['I'][m]; keep = set(np.unique(q['I'][~m])); u = np.unique(t); mp = {}; n = len(q['P']); ex = []
                    for x in u:
                        if x in keep: mp[x] = n + len(ex); ex.append(x)
                        else: mp[x] = x
                    if ex:
                        for a in q:
                            if a != 'I': q[a] = np.concatenate([q[a], q[a][ex]])
                    t2 = np.vectorize(mp.get)(t)[:, ::-1]; q['I'][m] = t2; v = np.unique(t2); g = np.zeros((len(q['P']), 3)); np.add.at(g, t2.reshape(-1), np.repeat(-G[k][m], 3, 0)); s = (q['N'][v] * g[v]).sum(1) < 0; q['N'][v[s]] *= -1; P[k] = q; ch += 1
        print(f'{i}: вывернуто видно {tot:.0f} см²' + (', исправлено' if ch else ''), flush=True)
        if ch:
            if len(i) > 1: os.remove(cario.path(i))
            cario.save(i, P, info, im)
