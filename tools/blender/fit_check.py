"""Проверка посадки: не входит ли шина в кузов ни при каком повороте руля и ходе подвески, не торчит ли что-то ниже земли.
python fit_check.py [A G C W X L]   выход 1, если есть пересечения"""
import sys, os, json, re, math
import numpy as np, glbio
D = os.path.dirname(os.path.abspath(__file__)); M = 'D:/GameTools/models'; bad = 0
# профиль шины: полуширина на данном радиусе (для радиуса .362, ширина 1)
PR = np.array([(.262, .100), (.286, .1375), (.300, .1395), (.318, .1415), (.334, .1400), (.346, .1335), (.3555, .1215), (.3600, .0920), (.3620, .0400), (.3621, 0)])
def inside(P, h, R, W, a, up, tol):
    x, z = h; d = P - [x, R + up, z]; c, s = math.cos(a), math.sin(a); X = np.abs(d[:, 0] * c - d[:, 2] * s); Z = d[:, 0] * s + d[:, 2] * c; r = np.hypot(d[:, 1], Z) / (R / .362); w = np.interp(r, PR[:, 0], PR[:, 1] * W, left=PR[0, 1] * W, right=-1); return np.where(r < .3621, np.minimum(w - X, (.362 - r) * R / .362), -1) - tol
def dense(q, step=.02):
    """точки по граням, а не только вершины"""
    P, T = q['P'], q['I']; A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; ar = np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2; o = [P]
    for k in np.nonzero(ar > step * step)[0]: n = int(min(14, math.sqrt(ar[k]) / step + 1)); u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, n + 1)); m = u + v <= 1; o.append(A[k] + np.outer(u[m], B[k] - A[k]) + np.outer(v[m], C[k] - A[k]))
    return np.concatenate(o)
for i in (sys.argv[1:] or list('AGCWXL')):
    c = json.load(open(f'{M}/cfg_{i}.json')); q = glbio.load_npz(f'{D}/rout/{i}.npz'); st = c.get('st', .3); near = {}
    for k, v in q.items():
        if k[:2] != 'L0': continue
        P = dense(v); near[k] = P[(P[:, 1] < .9)]
    kit = f'{D}/rout/kit_{i}.npz'; kq = glbio.load_npz(kit) if os.path.exists(kit) else {}
    for k, v in kq.items(): near[k] = dense(v)
    up_ = json.load(open(f'{D}/real_extra.json')).get(i, {}).get('up', 0) # кузов приподнят над колёсами
    for P in near.values():
        if len(P): P[:, 1] += up_
    # сколько можно сжать подвеску, пока шина не коснулась краски: пишем в размеры машины, игра держит этот предел
    PT = {k: P for k, P in near.items() if '_paint' in k and not k.startswith('L0_k')}; tr = .028
    while tr > .004 and any(inside(P[P[:, 0] * h[0] > 0], h, c['RA'][j > 1], c['W'][j > 1], a, tr, .001).max(initial=-1) > 0 for P in PT.values() for j, h in enumerate(c['hubs']) for a in (np.linspace(-st, st, 7) if j < 2 else (0,))): tr -= .003
    # если на самом полном повороте шина близко к кромке, чуть уменьшаем предел руля, а подвеску оставляем живой
    while tr < .010 and st > .30:
        st -= .03; tr = .028
        while tr > .004 and any(inside(P[P[:, 0] * h[0] > 0], h, c['RA'][j > 1], c['W'][j > 1], a, tr, .001).max(initial=-1) > 0 for P in PT.values() for j, h in enumerate(c['hubs']) for a in (np.linspace(-st, st, 7) if j < 2 else (0,))): tr -= .003
    c['st'] = round(st, 2)
    c['tr'] = round(tr, 3); json.dump(c, open(f'{M}/cfg_{i}.json', 'w')); rep = {}
    for k, P in near.items():
        for j, h in enumerate(c['hubs']):
            m = (np.abs(P[:, 2] - h[1]) < .55) & (P[:, 0] * h[0] > 0); Q = P[m]
            if not len(Q): continue
            worst = 0
            for a in (np.linspace(-st, st, 9) if j < 2 else (0,)):
                for up in (0, tr): worst = max(worst, float(inside(Q, h, c['RA'][j > 1], c['W'][j > 1], a, up, .003).max()))
            if worst > (.012 if '_inner' in k else 0): rep[k] = max(rep.get(k, 0), worst) # подкрылок чёрный и гнётся, сантиметр ему не виден
    low = {k: round(float(P[:, 1].min()), 3) for k, P in near.items() if len(P) and P[:, 1].min() < .055}
    body = {k[3:]: round(v * 1000) for k, v in rep.items() if not k.startswith('L0_k')}; kk = {k[4:]: round(v * 1000) for k, v in rep.items() if k.startswith('L0_k')}; bad += len(rep) + len(low)
    print(i, 'поворот до', round(math.degrees(st), 1), 'ход', round(tr * 1000), 'мм | кузов в шине, мм:', body or 'нет', '| обвес в шине, мм:', kk or 'нет', '| ниже 5,5 см:', low or 'нет', flush=True)
sys.exit(1 if bad else 0)
