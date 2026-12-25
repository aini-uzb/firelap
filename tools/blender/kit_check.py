"""Проверка обвеса числами, без окна Blender: ./run.sh kit_check.py "A G C W X L" [папка с kit_*.npz, по умолчанию rout] [файл отчёта]
Для каждой детали каждой машины: вход в кузов, щель в местах крепления, куски в воздухе, закрытые фонари и номер, шина при любом повороте руля
и на самой низкой посадке, просвет до дороги. Для каждой пары деталей из разных разделов: не входит ли одна в другую. Выход 1, если есть ошибки."""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import json, re, collections
HERE = os.path.dirname(os.path.abspath(__file__)); M_ = 'D:/GameTools/models'
DEEP, GAP, PAIR, LOW = .003, .002, .002, .075 # метры: вход в кузов, щель, вход в другую деталь, низ над дорогой
SKIP = [(re.compile(a), re.compile(b)) for a, b in ()]
def pts(q, step=.010, cap=16):
    P, T = q['P'].astype('f8'), q['I']; A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; ar = np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2; o = [P[np.unique(T)]]
    for k in np.nonzero(ar > step * step / 2)[0]: n = int(min(cap, math.sqrt(ar[k]) / step + 1)); u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, n + 1)); m = u + v <= 1; o.append(A[k] + np.outer(u[m], B[k] - A[k]) + np.outer(v[m], C[k] - A[k]))
    return np.concatenate(o)
DIRS = [Vector((math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))) for e in (-.9, -.35, .15, .7) for a in np.linspace(0, TAU, 7)[:-1] + e] + [Vector((0, 1, 0)), Vector((0, -1, 0))]
def bvh(L): return cast_bvh(L)
class Car:
    def __init__(s, i):
        Q = {k: v for k, v in glbio.load_npz(f'{HERE}/rout/{i}.npz').items() if k[:2] == 'L0' and not re.match(r'L0_.(y|in|st)_', k)}; s.i = i; s.c = json.load(open(f'{M_}/cfg_{i}.json')); s.e = json.load(open(f'{HERE}/real_extra.json'))[i]; s.all = bvh(list(Q.values()))
        solid = [v for k, v in Q.items() if not re.search(r'_(inner|gap)$', k)]; V = np.concatenate([v['P'] for v in solid]).astype('f8'); b = np.cumsum([0] + [len(v['P']) for v in solid]); T = np.concatenate([v['I'] + o for v, o in zip(solid, b)]); n, a = fnorm(V, T); c = V[T].mean(1); vis = np.zeros(len(T), bool); rc = s.all.ray_cast
        for k in np.nonzero(a > 1e-9)[0]: # наружная сторона: грань, от которой видно небо, землю или горизонт
            N = Vector(n[k]); o = Vector(c[k] + n[k] * .0015)
            if rc(o, N, 5)[0] is None: vis[k] = True; continue
            for d in DIRS:
                if d.dot(N) > .25 and rc(o, d, 5)[0] is None: vis[k] = True; break
        s.skin = BVHTree.FromPolygons(V.tolist(), T[vis].tolist(), epsilon=0); s.solid = BVHTree.FromPolygons(V.tolist(), T.tolist(), epsilon=0); s.lamps = {k: v for k, v in Q.items() if re.search(r'_(lens|lensr|head|brake|signal)$', k)}; s.lb = bvh(list(s.lamps.values()))
        L = [v for k, v in s.lamps.items() if not re.search(r'_signal$', k) or i in 'CWG']; P = np.concatenate([v['P'][v['I']].mean(1) for v in L]).astype('f8'); N = np.concatenate([fnorm(v['P'].astype('f8'), v['I'])[0] for v in L]); A = np.concatenate([fnorm(v['P'].astype('f8'), v['I'])[1] for v in L]); D = np.where((np.abs(N[:, 0]) > .8)[:, None], np.c_[np.sign(P[:, 0]), 0 * A, 0 * A], np.c_[0 * A, 0 * A, np.sign(P[:, 2])]); ok = [(N[k] @ D[k]) > .15 and s.all.ray_cast(Vector(P[k] + D[k] * .02), Vector(D[k]), 4)[0] is None for k in range(len(P))]; s.lp, s.ld, s.la = P[ok], D[ok], A[ok]
        e = s.e; py, k = e['plate'], e.get('ps', 1); z = []; h = s.solid.ray_cast(Vector((0, py, -6)), Vector((0, 0, 1)), 9)[0]; z = h[2]
        for x in (-.24, -.12, .12, .24):
            for y in (-.045, 0, .045):
                q = s.solid.ray_cast(Vector((x * k, py + y * k, -6)), Vector((0, 0, 1)), 9)[0]
                if q is not None and q[2] < z and h[2] - q[2] < e.get('pd', .12): z = q[2]
        s.plate = (.265 * k, py - .068 * k, py + .068 * k, z - .02)
PR = np.array([(.262, .100), (.286, .1375), (.300, .1395), (.318, .1415), (.334, .1400), (.346, .1335), (.3555, .1215), (.3600, .0920), (.3620, .0400), (.3621, 0)])
def tyre(P, h, R, W, a, up):
    x, z = h; d = P - [x, R + up, z]; c, s = math.cos(a), math.sin(a); X = np.abs(d[:, 0] * c - d[:, 2] * s); Z = d[:, 0] * s + d[:, 2] * c; r = np.hypot(d[:, 1], Z) / (R / .362); w = np.interp(r, PR[:, 0], PR[:, 1] * W, left=PR[0, 1] * W, right=-1); return np.where(r < .3621, np.minimum(w - X, (.362 - r) * R / .362), -1)
def deep(C, P):
    """насколько точки ушли под наружную кожу кузова (открытые снизу места не в счёт)"""
    o = np.zeros(len(P)); near = C.skin.find_nearest; rc = C.all.ray_cast
    for k, p in enumerate(P):
        v = Vector(p); q, n, _, d = near(v, .08)
        if q is None or d <= DEEP: continue
        w = v - q; s = -w.dot(n)
        if s <= DEEP or s < .86 * d: continue
        free = 0
        for a in DIRS:
            if rc(v, a, 4)[0] is None:
                free += 1
                if free > 1: break
        if free <= 1: o[k] = s
    return o
def inside(b, P):
    """глубина точек внутри замкнутой детали b"""
    o = np.zeros(len(P))
    for k, p in enumerate(P):
        v = Vector(p); q, n, _, d = b.find_nearest(v, .06)
        if q is None or (v - q).dot(n) >= 0 or -(v - q).dot(n) < .7 * d: continue
        c = 0
        for a in (Vector((.31, .93, .17)), Vector((-.62, .21, .75)), Vector((.18, -.55, -.81))):
            a = a.normalized(); x = v; m = 0
            while m < 40:
                h = b.ray_cast(x, a, 6)
                if h[0] is None: break
                m += 1; x = h[0] + a * 1e-5
            c += m % 2
        if c >= 2: o[k] = d
    return o
def run(i, src, log):
    t0 = time.time(); C = Car(i); K = collections.defaultdict(list); bad = collections.defaultdict(list); f = f'{src}/mnt_{i}.npz'; M = dict(np.load(f)) if os.path.exists(f) else {}; num = collections.Counter(); up = C.e.get('up', 0)
    for k, v in glbio.load_npz(f'{src}/kit_{i}.npz').items(): K[k.split('_')[2]].append(v)
    B = {}; S = {}
    for n, L in K.items():
        q = merge([{k: v[k] for k in 'PNI'} for v in L]); b = B[n] = bvh(L); P = S[n] = pts(q); r = []
        ov = b.overlap(C.solid)
        if ov: d = deep(C, P); k = int(np.argmax(d)); (r.append(f'в кузов {d[k] * 1000:.0f} мм у {np.round(P[k], 2).tolist()} ({int((d > 0).sum())} т.)'), num.update(['кузов'])) if (d > 0).sum() > 5 or d[k] > .005 else 0
        if n in M and len(M[n]):
            g = np.array([(lambda h: h[3] if h[0] is not None else .06)(C.solid.find_nearest(Vector(p), .06)) for p in M[n].astype('f8')]); m = g > GAP
            if m.mean() > .05 or g.max() > .015: k = int(np.argmax(g)); r.append(f'щель {g[k] * 1000:.0f} мм у {np.round(M[n][k], 2).tolist()} ({int(m.sum())} из {len(g)})'); num['щель'] += 1
        c, m = glbio.comps(q, 2e-4); T = c[q['I'][:, 0]]; bb = [BVHTree.FromPolygons(q['P'].astype('f8').tolist(), q['I'][T == j].tolist(), epsilon=0) if (T == j).any() else None for j in range(m)]; ok = set() # висящие куски
        for j in range(m):
            if bb[j] is None: ok.add(j); continue
            v = np.unique(q['I'][T == j]); v = v[np.linspace(0, len(v) - 1, min(len(v), 400)).astype(int)]
            if bb[j].overlap(C.solid) or min((lambda h: h[3] if h[0] is not None else 1)(C.solid.find_nearest(Vector(p), .02)) for p in q['P'][v].astype('f8')) < .0025: ok.add(j)
        while True:
            new = [j for j in range(m) if j not in ok and any(bb[k] is not None and (bb[j].overlap(bb[k]) or min((lambda h: h[3] if h[0] is not None else 1)(bb[k].find_nearest(Vector(p), .02)) for p in q['P'][np.unique(q['I'][T == j])[:200]].astype('f8')) < .0025) for k in ok)]
            if not new: break
            ok.update(new)
        if len(ok) < m: r.append(f'висит кусков {m - len(ok)}'); num['висит'] += 1
        if b.overlap(C.lb): r.append('проткнут фонарь'); num['фонарь'] += 1
        cov = sum(a for p, d, a in zip(C.lp, C.ld, C.la) if b.ray_cast(Vector(p), Vector(d), .10)[0] is not None) / max(C.la.sum(), 1e-9)
        if cov > .012: r.append(f'закрыто фонарей {cov * 100:.0f}%'); num['фонарь'] += 1
        x, y0, y1, z = C.plate; m = (np.abs(P[:, 0]) < x) & (P[:, 1] > y0) & (P[:, 1] < y1) & (P[:, 2] < z + .03) & (P[:, 2] > z - .30)
        if m.any(): r.append(f'номер закрыт ({int(m.sum())} т.)'); num['номер'] += 1
        Q = P + [0, up, 0]; w = 0
        for j, h in enumerate(C.c['hubs']):
            q_ = Q[(np.abs(Q[:, 2] - h[1]) < .55) & (Q[:, 0] * h[0] > 0)]
            if len(q_): w = max(w, max(float(tyre(q_, h, C.c['RA'][j > 1], C.c['W'][j > 1], a, u).max()) for a in (np.linspace(-C.c['st'], C.c['st'], 9) if j < 2 else (0,)) for u in (0, C.c['tr'])))
        if w > .001: r.append(f'в шину {w * 1000:.0f} мм'); num['шина'] += 1
        if Q[:, 1].min() < LOW: r.append(f'низ {Q[:, 1].min() * 100:.1f} см'); num['низ'] += 1
        if r: bad[n] = r
    ns = sorted(B); np_ = 0; PB = []
    for a in range(len(ns)):
        for b in range(a + 1, len(ns)):
            x, y = ns[a], ns[b]
            if x[:2] == y[:2]: continue
            np_ += 1; ov = B[x].overlap(B[y])
            if not ov: continue
            lo = np.maximum(S[x].min(0), S[y].min(0)) - .01; hi = np.minimum(S[x].max(0), S[y].max(0)) + .01; box = lambda P: P[((P > lo) & (P < hi)).all(1)]; d = max(inside(B[y], box(S[x])).max(initial=0), inside(B[x], box(S[y])).max(initial=0))
            if d > PAIR or len(ov) > 60: PB.append((x, y, d)); num['пары'] += 1
    def out(s): print(s, flush=True); log.append(s)
    out(f'=== {i}: деталей {len(B)}, пар {np_}, ошибок {sum(num.values())} {dict(num)}, {time.time() - t0:.0f} с')
    for n in ns:
        if n in bad: out(f'  {n}: ' + '; '.join(bad[n]))
    g = collections.defaultdict(list)
    for x, y, d in PB: g[x].append(f'{y} {d * 1000:.0f}мм')
    for x, v in g.items(): out(f'  {x} входит в: ' + ', '.join(v))
    return sum(num.values()), num
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; src = a[1] if len(a) > 1 and a[1] != '-' else f'{HERE}/rout'; log = []; tot = collections.Counter(); n = 0
    for i in a[0].split(): k, c = run(i, src, log); n += k; tot.update(c)
    s = f'ВСЕГО ошибок {n}: {dict(tot)}'; print(s); log.append(s)
    if len(a) > 2: open(a[2], 'w', encoding='utf8').write('\n'.join(log) + '\n')
    sys.exit(1 if n else 0)
