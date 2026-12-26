"""Обвес числом: деталь не висит в воздухе, прилегает к кузову по всей длине, не режет шину, не закрывает фары и номер, не спрятана в кузове.
python tools/blender/kit_air.py код [код…]   строки только про замечания; ALL=1 показывает всё; работает и у старых шести (C G L A W X)"""
import os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from cario import pieces
from scipy.spatial import cKDTree as KD
cKDTree = lambda p: KD(np.unique(np.round(np.asarray(p, 'f8'), 4), axis=0), balanced_tree=False, compact_nodes=False) # много одинаковых точек: сбалансированное дерево строится минутами
SKIP = re.compile(r'L0_Z(y|in|st|sp\d|ty\d|dc\d|cl\d|p)_')
def pts(t, h, own=False):
    """точки по поверхности граней t (n,3,3) с шагом h; own ещё и номера граней"""
    e = np.linalg.norm(t - np.roll(t, -1, 1), axis=2).max(1); o = [t.reshape(-1, 3), t.mean(1)]; w = [np.repeat(np.arange(len(t)), 3), np.arange(len(t))]; k = np.ceil(e / h).astype(int)
    for n in np.unique(k[k > 1]):
        n = int(min(n, 160)); f = np.nonzero(np.minimum(k, 160) == n)[0]; T = t[f]; g = np.array([(i, j, n - i - j) for i in range(n + 1) for j in range(n + 1 - i)], 'f4') / n
        for a in range(0, len(T), 4000): o.append(np.einsum('gi,fij->fgj', g, T[a:a + 4000]).reshape(-1, 3)); w.append(np.repeat(f[a:a + 4000], len(g)))
    return (np.concatenate(o), np.concatenate(w)) if own else np.concatenate(o)
def tri(q): return q['P'][q['I']].astype('f4')
d = .006; BOX = dict(z=((0, 1, 2), -1.2, 0., 2.4, 1.7), x=((2, 1, 0), -2.7, 0., 5.4, 1.7), y=((0, 2, 1), -1.2, -2.7, 2.4, 5.4))
def depth(P, ks, a, sg): (ax, x0, y0, w, h) = BOX[a]; return cario.raster(P, ks, ax=ax, sg=sg, x0=x0, x1=x0 + w, y0=y0, y1=y0 + h, d=d, near=-9)[0]
def look(H, a, v): (ax, x0, y0, w, h) = BOX[a]; i = ((v[:, ax[0]] - x0) / d - .5).round().astype(int).clip(0, H.shape[1] - 1); j = ((v[:, ax[1]] - y0) / d - .5).round().astype(int).clip(0, H.shape[0] - 1); return j, i, v[:, ax[2]]
def car(i):
    P, info, _ = cario.load(i); B = [k for k in P if k.startswith('L0_Z') and not re.match(r'L0_Zk[a-z]{2}\d', k) and not SKIP.match(k)]; W = [k for k in B if k.startswith('L0_Zw_')]; NW = [k for k in B if k not in W]; bad = 0; n = 0
    D = {(a, s): depth(P, NW, a, s) for a in 'zxy' for s in (1, -1)}; lk = [k for k in B if re.search('_(head|brake)$', k)]; LD = {s: depth(P, lk, 'z', s) for s in (1, -1)}; LV = {s: (LD[s] > -5) & (LD[s] > D['z', s] - .012) for s in (1, -1)}
    body = np.concatenate([tri(P[k]) for k in NW]); CP, CF = pts(body, .035, True); hub = info['hubs']; RA = info['RA']; WW = info['W']; parts = sorted({re.match(r'L0_Zk([a-z]{2})(\d+)_', k).groups() for k in P if re.match(r'L0_Zk[a-z]{2}\d', k)}, key=lambda t: (t[0], int(t[1]))); print(f'== {i}: {len(parts)} деталей', flush=True)
    for s, v in parts:
        n += 1; ks = [k for k in P if k.startswith(f'L0_Zk{s}{v}_')]; T = np.concatenate([tri(P[k]) for k in ks]); note = []; a, b = T.reshape(-1, 3).min(0) - .03, T.reshape(-1, 3).max(0) + .03; m = ((CP > a) & (CP < b)).all(1); q = cKDTree(pts(T, .02)).query(CP[m], distance_upper_bound=.05)[0]; f = np.unique(CF[m][q < .05]); S = pts(body[f], .007) if len(f) else np.array([[9., 9, 9]]); S = S[((S > a) & (S < b)).all(1)] if len(f) else S; tree = cKDTree(S)
        comp = []; off = 0
        for k in ks: pc = pieces(P[k]); t = tri(P[k]); comp += [t[pc == j] for j in np.unique(pc)]
        C = [np.unique(np.round(pts(t, .010), 3), axis=0) for t in comp]; db = [tree.query(c, distance_upper_bound=.3)[0] for c in C]; ok = np.array([x.min() < .009 for x in db]); tr = [cKDTree(c) for c in C]; go = True
        while go and not ok.all(): # кусок держится за кузов или за другой закреплённый кусок
            go = False
            for x in np.nonzero(~ok)[0]:
                for y in np.nonzero(ok)[0]:
                    if tr[y].query(C[x], distance_upper_bound=.009)[0].min() < .009: ok[x] = go = True; break
        for x in np.nonzero(~ok)[0]:
            c = C[x]; gap = db[x].min(); note.append(f'ВИСИТ кусок {len(comp[x])} гр у x{c[:, 0].mean():.2f} y{c[:, 1].mean():.2f} z{c[:, 2].mean():.2f}, до кузова {gap * 1000:.0f} мм')
        A = np.concatenate(C); DB = np.concatenate(db)
        if s in ('sl', 'sk', 'df', 'ar', 'hd', 'rf') or (s == 'sp' and v in ('2', '3', '18')): # прилегание по длине
            for sd in ((1, -1) if s in ('sk', 'ar') else (0,)):
                m = A[:, 0] * sd > 0 if sd else np.ones(len(A), bool)
                for q, (hx, hz) in enumerate([(0, 0)] if s != 'ar' else [h for h in hub if h[0] * sd > 0]):
                    mm = m & (np.hypot(A[:, 2] - hz, A[:, 1] - RA[0]) < .62) if s == 'ar' else m; X = A[mm]
                    if len(X) < 9: continue
                    u = np.arctan2(X[:, 1] - RA[0], X[:, 2] - hz) * .42 if s == 'ar' else X[:, 2] if s in ('sk', 'hd', 'rf') else X[:, 0]; g = np.floor((u - u.min()) / .025).astype(int); mn = np.full(g.max() + 1, 9.); np.minimum.at(mn, g, DB[mm]); mn = mn[mn < 9]; f = mn > .012; run = best = 0; w = 0
                    for z, e in enumerate(f):
                        run = run + 1 if e else 0
                        if run > best: best, w = run, mn[z - run + 1:z + 1].max()
                    if best >= 3: note.append(f'щель {best * 2.5:.0f} см до {w * 1000:.0f} мм' + (f' сторона {sd}' if sd else ''))
        see = np.zeros(len(A), bool)
        for (a_, sg), H in D.items(): j, k, z = look(H, a_, A); see |= z * sg > H[j, k] - .0015
        if see.mean() < .06: note.append(f'УТОПЛЕНА: видно {100 * see.mean():.0f}%')
        for sg in (1, -1): # фары и фонари за деталью
            j, k, z = look(LD[sg], 'z', A); m = LV[sg][j, k] & (z * sg > LD[sg][j, k] + .004); cov = len(np.unique(j[m] * 9999 + k[m])) / max(1, LV[sg].sum())
            if cov > .03: note.append(f'закрывает {"фары" if sg > 0 else "фонари"} {100 * cov:.0f}%')
        for q, (hx, hz) in enumerate(hub):
            R = RA[q > 1]; w = .143 * WW[q > 1]; o = A - np.array([hx, R, hz]); best = 0
            for st in ((-.5, -.25, 0, .25, .5) if q < 2 else (0,)):
                x = o[:, 0] * np.cos(st) - o[:, 2] * np.sin(st); z = o[:, 0] * np.sin(st) + o[:, 2] * np.cos(st); r = np.hypot(z, o[:, 1]); pen = np.minimum(R - r, w - np.abs(x)); 
                if pen.max() > (.006 if st == 0 else .02) and pen.max() > best: best = pen.max(); at = st
            if best: note.append(f'В ШИНЕ {best * 1000:.0f} мм колесо {q} руль {at}')
        if A[:, 1].min() < .055: note.append(f'низ {A[:, 1].min() * 100:.1f} см')
        if note or os.environ.get('ALL'): bad += bool(note); print(f'   {s}{v}: ' + ('; '.join(note) or 'ok'), flush=True)
    print(f'   {i}: проверено {n}, с замечаниями {bad}', flush=True)
if __name__ == '__main__':
    for i in sys.argv[1:]: car(i)
