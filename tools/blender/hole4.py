"""Дырки в кузове: python tools/blender/hole4.py "ids" [мин.см2]. Смотрим сверху, с боков, спереди и сзади: маленькое пятно, где вместо краски видно нутро (или небо), а вокруг краска, это потерянная грань или торчащая подкладка"""
import os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, lampkit, cario
G = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game', 'assets', 'cars'); g = .003; mn = float(sys.argv[2]) if len(sys.argv) > 2 else 1.
V = {'верх': ((0, 2, 1), 1, -1.15, 1.15, -2.7, 2.7), 'бок+': ((2, 1, 0), 1, -2.7, 2.7, .1, 1.5), 'бок-': ((2, 1, 0), -1, -2.7, 2.7, .1, 1.5), 'перед': ((0, 1, 2), 1, -1.15, 1.15, .1, 1.5), 'зад': ((0, 1, 2), -1, -1.15, 1.15, .1, 1.5)}
for i in sys.argv[1].split():
    P = cario.load(f'{G}/{i}.glb')[0]; ks = [k for k in P if k.startswith('L0_') and not re.match('L0_Z(k|sp|ty|dc|cl)', k)]; out = []
    for v, (ax, sg, x0, x1, y0, y1) in V.items():
        D, N, _ = cario.raster(P, ks, ax=ax, sg=sg, x0=x0, x1=x1, y0=y0, y1=y1, d=g); m = np.array([k.rsplit('_', 1)[1] for k in ks] + ['нет'])[N]
        body = np.isin(m, ['paint1', 'paint2']); bad = np.isin(m, ['inner', 'gap', 'нет', 'trim', 'gloss']); n, L, S, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(bad.astype('u1'), cv2.MORPH_OPEN, np.ones((2, 2), 'u1')), connectivity=4)
        for a in range(1, n):
            x, y, w, h, ar = S[a]; c = ar * g * g * 1e4
            if not mn <= c <= 60 or w < 3 or h < 3: continue
            b = (slice(max(y - 3, 0), y + h + 3), slice(max(x - 3, 0), x + w + 3)); q = L[b] == a; r = cv2.dilate(q.astype('u1'), np.ones((5, 5), 'u1')).astype(bool) & ~q; p = body[b][r].mean()
            if p < .8: continue
            mm = m[b][q]; dz = np.median(D[b][r & body[b]]) - np.median(D[b][q]); u, k = np.unique(mm, return_counts=True); out.append((c, f'{v} {x0 + (x + w / 2) * g:+.2f},{y0 + (y + h / 2) * g:+.2f} {c:.0f}см2 {u[k.argmax()]} глубже {min(dz, 9) * 100:.0f}см'))
    print(i, *[t for _, t in sorted(out, reverse=True)[:14]], sep='\n   ')
