"""Держит новые машины в норме по граням: 150 тысяч вблизи, 35 у соперника, 6 вдалеке. Лишнее снимается с самой густой мелочи (шланги, проволока, салон, изнанка),
краска и стёкла не трогаются, блики и цвет берутся с исходной поверхности. Затем в видах соперника и издалека снимаются шипы (calm). Запускать после polish.py и до kit_put.py:
bash tools/blender/run.sh tools/blender/lite.py "delor charger" [папка]   (без папки пишет в game/assets/cars)"""
import os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from lib import *
from real import fit, renorm, clean
import real
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
TINY = {'L0': (1e-5,), 'L1': (2.5e-5, 6e-5, 1.2e-4, 2.4e-4), 'L2': (1e-4, 3e-4, 6e-4, 1.2e-3)}; LIM = {'L0': 150000, 'L1': 35000, 'L2': 6000}; SOFT = re.compile('_(trim|inner|gloss|accent|carbon|metal|chrome|rim|tex)$')

def carry(o, q):
    """цвет и тень вершин с исходной детали"""
    ks = [a for a in q if a not in ('P', 'N', 'I') and len(q[a]) == len(q['P'])]
    if not ks: return o
    kd = KDTree(len(q['P'])); [kd.insert(p, j) for j, p in enumerate(q['P'])]; kd.balance(); idx = []
    for p, n in zip(o['P'], o['N']): c = kd.find_n(p, 6); idx.append(max(c, key=lambda h: float(np.dot(q['N'][h[1]], n)) - h[2] * 30)[1])
    return {**o, **{a: q[a][idx] for a in ks}}

def lumps(q, n):
    """гофра и рваная сетка обычному упрощению не поддаются: вершины собираются в ячейки, ячейка растёт, пока граней не станет столько, сколько надо"""
    lo, hi, best = .002, .09, None
    for _ in range(11):
        g = (lo * hi) ** .5; _, u, r = np.unique(np.round(q['P'] / g).astype('i8'), axis=0, return_index=True, return_inverse=True); r = r.ravel(); c = np.bincount(r); V = np.stack([np.bincount(r, weights=q['P'][:, a]) / c for a in range(3)], 1); T = clean(r[q['I']].astype('i4')); T = T[np.unique(np.sort(T, 1), axis=0, return_index=True)[1]]
        if len(T) > n: lo = g
        else: hi = g
        if len(T) and (best is None or len(T) <= n or len(T) < len(best[1])): best = (V, T)
    return renorm(best[0], best[1], q) if best else None
def slim(q, n, tiny, far):
    if not far: return fit(q, n, tiny)
    was = real.reduce
    def red(p, k):
        o = was(p, k)
        return o if len(o['I']) < k * 1.35 or len(p['I']) < 200 else lumps(p, k) or o
    real.reduce = red
    try: return fit(q, n, tiny)
    finally: real.reduce = was

def prick(q, B):
    """на сколько метров каждая грань отходит от настоящей поверхности машины"""
    A, D, C = (q['P'][q['I'][:, a]].astype('f8') for a in range(3)); ar = np.linalg.norm(np.cross(D - A, C - A), axis=1) / 2; k = np.minimum(24, (np.sqrt(ar) * 1.5 / .045).astype(int) + 1); d = np.zeros(len(ar))
    for n in np.unique(k):
        m = np.nonzero(k == n)[0]
        for i in range(n + 1):
            for j in range(n + 1 - i):
                if (i, j) in ((0, 0), (n, 0), (0, n)): continue
                u, v = i / n, j / n; p = A[m] * (1 - u - v) + D[m] * u + C[m] * v
                d[m] = np.maximum(d[m], [B.find_nearest(x)[3] or 0 for x in p.tolist()])
    return d, ar
def calm(P, log):
    """обычное упрощение тонких коробок тянет грани через пустоту: издалека это чёрные шипы над кузовом. Такие детали собираются заново ячейками из более подробного вида, остаток шипов снимается"""
    S = [q for k, q in P.items() if k.startswith('L0_') and '_Zk' not in k]; o = np.cumsum([0] + [len(q['P']) for q in S]); B = BVHTree.FromPolygons(np.concatenate([q['P'] for q in S]).tolist(), np.concatenate([q['I'] + a for q, a in zip(S, o)]).tolist())
    for l, up in (('L1', 'L0'), ('L2', 'L1')):
        for k in [k for k in P if k.startswith(l + '_') and '_Zk' not in k and not re.search('tyre|_Zsp', k)]:
            q = P[k]; d, ar = prick(q, B); bad = ar[d > .06].sum()
            if bad < .008: continue
            hard = re.search('paint|glass|lens', k); r = None; g = re.fullmatch(r'L2_Z_(\w+)', k); src = [P[u] for u in P if (re.fullmatch('L1_Z[bhtmnuwy]?_' + g[1], u) if g else u == up + k[2:])] # издалека двери, капот и бамперы слиты с кузовом
            if src and bad > (.04 if l == 'L2' else .08): 
                a = np.cumsum([0] + [len(s['P']) for s in src]); src = {**{e: np.concatenate([s[e] for s in src]) for e in src[0] if e != 'I' and all(e in s and len(s[e]) == len(s['P']) for s in src)}, 'I': np.concatenate([s['I'] + b for s, b in zip(src, a)])}; r = lumps(src, max(60, len(q['I'])))
            if r:
                r = {a: (b.astype('f4') if a != 'I' else b) for a, b in carry(r, src).items()}; d1, ar1 = prick(r, B); b1 = ar1[d1 > .06].sum()
                if b1 < bad * .6: q, d, b0, bad = r, d1, bad, b1
                else: r = None
            if not hard and (d > .07).any(): q = {**q, 'I': q['I'][d <= .07]}; q = drop(q)
            elif not r: continue
            log.append(f'{l} {k[3:]} шипы {(b0 if r else bad) * 1e4:.0f}>{bad * 1e4 if hard else 0:.0f}см2{"" if r else " снято"}'); P[k] = q
def drop(q):
    u, r = np.unique(q['I'], return_inverse=True); n = len(q['P'])
    return {**{a: (b[u] if a != 'I' and len(b) == n else b) for a, b in q.items()}, 'I': r.reshape(-1, 3).astype(q['I'].dtype)}

def lite(i, out=None):
    P, info, im = cario.load(i); log = []
    for l, lim in LIM.items():
        n = {k: len(q['I']) for k, q in P.items() if k.startswith(l + '_') and '_Zk' not in k}; tot = sum(n.values())
        if tot <= lim: continue
        C = {k: v for k, v in n.items() if SOFT.search(k) and v > 250}; fl = .45 if l == 'L0' else .28; src = {k: P[k] for k in C}; stuck = set()
        for _ in range(4): # что не ужалось с первого раза, добирается с остальных
            now = {k: len(P[k]['I']) for k in C}; tot1 = sum(n.values()) - sum(C.values()) + sum(now.values()); need = tot1 - lim * .992; F = {k: v for k, v in now.items() if k not in stuck}
            if tot1 <= lim or not F: break
            lo, hi = 0., max(F.values())
            for _ in range(40): # общий потолок: первыми худеют самые густые
                m = (lo + hi) / 2; s = sum(v - max(min(v, m), fl * C[k]) for k, v in F.items()); lo, hi = (m, hi) if s > need else (lo, m)
            for k, v in F.items():
                t = int(max(min(v, lo), fl * C[k]))
                if t >= v - 20: continue
                q = src[k]
                for tiny in TINY[l]: # мелочь меньше стольких квадратных метров издалека не видна
                    r = slim(q, t, tiny, l != 'L0')
                    if r is None or len(r['I']) < t * 1.08: break
                if r is None or not len(r['I']): stuck.add(k); continue
                if len(r['I']) > t * 1.08: stuck.add(k)
                P[k] = {a: (b.astype('f4') if a != 'I' else b) for a, b in carry(r, q).items()}
        log += [f"{k[3:]} {v}>{len(P[k]['I'])}" for k, v in C.items() if len(P[k]['I']) != v]
        log.append(f'{l}: {tot} > {sum(len(q["I"]) for k, q in P.items() if k.startswith(l + "_") and "_Zk" not in k)}')
    calm(P, log)
    if log: cario.save(f'{out}/{i}.glb' if out else i, P, info, im)
    print(i, '; '.join(log) or 'в норме', flush=True)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; out = a[1] if len(a) > 1 else None
    if out: os.makedirs(out, exist_ok=True)
    for i in a[0].split(): lite(i, out)
