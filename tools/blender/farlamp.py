"""Лампы дальних сеток (L1 соперник, L2 дальняя): видно ли светящиеся поверхности и той ли они формы, что вблизи.
python tools/blender/farlamp.py [код…]          отчёт: какая доля площади лампы L0, видимой сзади и спереди, видна и на L1 и L2
python tools/blender/farlamp.py --fix код…      лампы L1 и L2 берутся у ближней сетки (упрощённо, если граней много) и выдвигаются из-под огрублённого кузова"""
import os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from cario import sub, pieces
MEM = {}; d = .005; X0, X1, Y0, Y1 = -1.1, 1.1, .15, 1.45
def names(P, l, m): return [k for k in P if re.match(l + r'_Z[a-z]?_(' + m + ')$', k) and '_Zy_' not in k]
def depth(P, ks, sg): return cario.raster(P, ks, ax=(0, 1, 2), sg=sg, x0=X0, x1=X1, y0=Y0, y1=Y1, d=d, near=.5)[0] if ks else np.full((int(round((Y1 - Y0) / d)), int(round((X1 - X0) / d))), -99.)
def body(P, l, sg):
    if (l, sg) not in MEM: MEM[l, sg] = body_(P, l, sg)
    return MEM[l, sg]
def body_(P, l, sg): # стекло не заслоняет, поднятые фары (зона p) и детали обвеса не считаются
    return depth(P, [k for k in P if re.match(l + r'_Z[a-oq-z]?_', k) and not re.search(r'_(lens|lensr|glass|brake|head|signal)$', k)], sg)
def seen(P, l, m, sg, tol=.002):
    ks = names(P, l, m); H = depth(P, ks, sg); B = body(P, l, sg); a = H > -5; return a, a & (H > B - tol)
def report(i, P):
    r = [f'{i:6s}']
    for m, sg, nm in (('brake', -1, 'зад'), ('head', 1, 'перед')):
        a0, v0 = seen(P, 'L0', m, sg)
        for l in ('L1', 'L2'):
            if not names(P, l, '[a-z0-9]+'): r.append(f'{nm} {l}   нет'); continue
            a, v = seen(P, l, m, sg); inter = (v & v0).sum(); r.append(f'{nm} {l} {100 * inter / max(1, v0.sum()):4.0f}% лишнее {100 * (v & ~v0).sum() / max(1, v0.sum()):4.0f}%')
    return ' | '.join(r)
def thin(q, n):
    """не больше n граней: точки в клетках сливаются, пока не хватит"""
    if len(q['I']) <= n: return q
    for c in (.003, .004, .006, .008, .010, .013, .017, .022):
        V = q['P'].astype('f8'); _, w = np.unique(np.round(V / c).astype('i8'), axis=0, return_inverse=True); w = w.reshape(-1); k = w.max() + 1; N = np.bincount(w, minlength=k)[:, None]; P = np.stack([np.bincount(w, V[:, j], k) for j in range(3)], 1) / N; T = w[q['I']]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; T = T[np.unique(np.sort(T, 1), axis=0, return_index=True)[1]]
        if len(T) <= n: break
    M = np.stack([np.bincount(w, q['N'][:, j], k) for j in range(3)], 1); M /= np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9); return dict(P=P.astype('f4'), N=M.astype('f4'), I=T.astype('i4'))
def out(q, B, sg, gap, cap=.06):
    """точки лампы, закрытые огрублённым кузовом, выходят вперёд по его поверхности"""
    V = q['P'].copy(); t = q['I']; w = np.zeros(len(V)); S = [(1, 0, 0), (0, 1, 0), (0, 0, 1), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (1 / 3, 1 / 3, 1 / 3)]
    for c in S: # заслон смотрится и в вершинах, и внутри граней
        p = np.einsum('i,fij->fj', np.array(c), q['P'][t]); x = ((p[:, 0] - X0) / d - .5).round().astype(int).clip(0, B.shape[1] - 1); y = ((p[:, 1] - Y0) / d - .5).round().astype(int).clip(0, B.shape[0] - 1); h = B[y, x] - p[:, 2] * sg + gap; h = np.where((h > 0) & (h < .12), np.minimum(h, cap), 0)
        for j in range(3): np.maximum.at(w, t[:, j], h * (c[j] > 0))
    V[:, 2] += sg * w; return {**q, 'P': V.astype('f4')}, w.max()
def shown(q, A, V):
    """грани, которые у ближней сетки действительно видны: скрытую часть лампы наружу не выносим"""
    t = q['P'][q['I']]; ok = np.zeros(len(t), bool)
    for c in ((1 / 3, 1 / 3, 1 / 3), (.6, .2, .2), (.2, .6, .2), (.2, .2, .6)):
        p = np.einsum('i,fij->fj', np.array(c), t); x = ((p[:, 0] - X0) / d - .5).round().astype(int).clip(1, V.shape[1] - 2); y = ((p[:, 1] - Y0) / d - .5).round().astype(int).clip(1, V.shape[0] - 2); ok |= V[y, x]
    return ok
def fix(i, P, n1=420, n2=220, lim=.9):
    log = []
    for m, sg in (('brake', -1), ('head', 1)):
        a0, v0 = seen(P, 'L0', m, sg)
        for l, n, gap in (('L1', n1, .003), ('L2', n2, .005)):
            if not names(P, l, '[a-z0-9]+') or not v0.any(): continue
            v = seen(P, l, m, sg)[1]
            if (v & v0).sum() / v0.sum() > lim and (v & ~v0).sum() / v0.sum() < .25: continue # лампа и так на месте
            B = body(P, l, sg); src = names(P, 'L0', m)
            for k in names(P, l, m): del P[k]
            for k in src:
                if k.startswith('L0_Zp'): continue
                q = P[k]; t = q['P'][q['I']]; nz = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])[:, 2] * sg; f = sub(q, (nz > -1e-9) & shown(q, a0, v0))
                if f is None: continue
                f = {e: f[e] for e in ('P', 'N', 'I')}; q, s = out(thin(f, n), B, sg, gap); z = '_Z' + k.split('_Z')[1]; w = l + (z if l == 'L1' else re.sub('_Z[a-z]*_', '_Z_', z)); P[w] = join(P[w], q) if w in P else q; log.append(f'{l}{z} {len(q["I"])} гр, вперёд до {s * 1000:.0f} мм')
    return '; '.join(log) or 'менять нечего'
def join(a, b): return dict(P=np.concatenate([a['P'], b['P']]), N=np.concatenate([a['N'], b['N']]), I=np.concatenate([a['I'], b['I'] + len(a['P'])]))
if __name__ == '__main__':
    a = sys.argv[1:]; do = '--fix' in a; a = [v for v in a if v != '--fix'] or sorted(f[:-4] for f in os.listdir(os.path.dirname(cario.path('agera'))) if f.endswith('.glb'))
    for i in a:
        MEM.clear(); P, info, im = cario.load(i)
        if not do: print(report(i, P), flush=True); continue
        if do:
            print(i, end=' ', flush=True); r = fix(i, P); print('  ', r, flush=True)
            if r == 'менять нечего': continue
            print(report(i, P), flush=True); f = cario.path(i)
            if len(i) > 1 and os.path.exists(f): os.remove(f)
            cario.save(i, P, info, im)
