"""Одинаковы ли левая и правая стороны: карты глубины спереди, сзади, сверху и сбоку против отражённых. python tools/blender/sym4.py "коды" [порог мм=20] [папка с glb]
Печатает пятна, где стороны расходятся: место, размер, что там стоит. Зеркала, крышка бака, труба с одной стороны законны"""
import sys, os, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, cario, lampkit
ids = sys.argv[1].split(); th = float(sys.argv[2]) / 1000 if len(sys.argv) > 2 else .02; src = sys.argv[3] if len(sys.argv) > 3 else None
for i in ids:
    P = cario.load(f'{src}/{i}.glb' if src else i)[0]; ks = [k for k in P if re.match(r'L0_Z([a-z]?)_', k) and not re.search(r'_Zy_|_(glass|lens|lensr|lenso|inner|accent|gap)$', k)]; print(i)
    for nm, ax, sg, b, d in (('спереди', (0, 1, 2), 1, (-1.1, 1.1, .1, 1.4), .006), ('сзади', (0, 1, 2), -1, (-1.1, 1.1, .1, 1.4), .006), ('сверху', (0, 2, 1), 1, (-1.1, 1.1, -2.7, 2.7), .008), ('сбоку', (2, 1, 0), 1, (-2.7, 2.7, .1, 1.4), .008)):
        a = cario.raster(P, ks, ax=ax, sg=sg, x0=b[0], x1=b[1], y0=b[2], y1=b[3], d=d)
        if nm == 'сбоку': r = cario.raster(P, ks, ax=ax, sg=-1, x0=b[0], x1=b[1], y0=b[2], y1=b[3], d=d); A, B = a[0], r[0]
        else: A, B, r = a[0], a[0][:, ::-1], None
        lo = cv2.erode(B.astype('f4'), np.ones((5, 5), 'u1')); hi = cv2.dilate(B.astype('f4'), np.ones((5, 5), 'u1')); e = ((A > hi + th) | (A < lo - th)) & (A > -5) & (hi > -5); e = cv2.morphologyEx(e.astype('u1'), cv2.MORPH_OPEN, np.ones((3, 3), 'u1')); n, L, S, C = cv2.connectedComponentsWithStats(e)
        for j in sorted(range(1, n), key=lambda j: -S[j, 4])[:8]:
            m = L == j; ar = S[j, 4] * d * d * 1e4
            if ar < 6: continue
            c = np.array([b[0] + C[j][0] * d, b[2] + C[j][1] * d]); w = S[j, 2:4] * d; df = float(np.median((A - B)[m])); v, q = np.unique(a[1][m], return_counts=True); v2, q2 = np.unique((r[1] if r else a[1][:, ::-1])[m], return_counts=True); nn = lambda v, q: ' '.join(ks[z][4:] for z in v[np.argsort(-q)][:2] if z >= 0); print(f'  {nm} {c[0]:.2f} {c[1]:.2f} размер {w[0]:.2f}x{w[1]:.2f} площадь {ar:.0f} см2 разница {df * 1000:.0f} мм: {nn(v, q)} | {nn(v2, q2)}')
