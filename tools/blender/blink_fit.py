"""Посадка новых машин по готовому файлу игры: не входит ли шина в кузов ни при каком повороте руля и ходе подвески, не ушло ли что-то под дорогу.
python tools/blender/blink_fit.py [supra r8]   без имён все. Blender не нужен. Код выхода 1, если нашлось
python tools/blender/blink_fit.py lift supra   подбор записи lift и tuck без новой сборки: угол руля и ход подвески при каждом сочетании"""
import json, math, os, struct, sys
import numpy as np
D = os.path.dirname(os.path.abspath(__file__))
G = f'{D}/../../game/assets/cars'
REC = json.load(open(f'{D}/blink.json', encoding='utf8'))
# профиль шины: полуширина на данном радиусе (для радиуса .362, ширина 1), тот же, что в fit_check.py
PR = np.array([(.262, .100), (.286, .1375), (.300, .1395), (.318, .1415), (.334, .1400), (.346, .1335), (.3555, .1215), (.3600, .0920), (.3620, .0400), (.3621, 0)])


def load(p):
    b = open(p, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    J, B, o = json.loads(b[20:20 + n]), 28 + n, {}
    for q in J['nodes']:
        m = J['meshes'][q['mesh']]['primitives'][0]
        a = J['accessors'][m['attributes']['POSITION']]
        v = J['bufferViews'][a['bufferView']]
        P = np.frombuffer(b, '<i2', a['count'] * 4, B + v['byteOffset']).reshape(-1, 4)[:, :3] / 32767 * q['scale'][0] + q['translation']
        a = J['accessors'][m['indices']]
        v = J['bufferViews'][a['bufferView']]
        o[q['name']] = P, np.frombuffer(b, '<u4' if a['componentType'] == 5125 else '<u2', a['count'], B + v['byteOffset']).reshape(-1, 3).astype(int)
    return J['asset']['extras'], o


def dense(P, T, step=.02):
    """точки по граням, а не только вершины"""
    A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    ar = np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2
    o = [P[np.unique(T)]]
    for k in np.nonzero(ar > step * step)[0]:
        n = int(min(14, math.sqrt(ar[k]) / step + 1))
        u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, n + 1))
        m = u + v <= 1
        o.append(A[k] + u[m][:, None] * (B[k] - A[k]) + v[m][:, None] * (C[k] - A[k]))
    return np.concatenate(o)


def inside(P, h, R, W, a, up):
    """насколько точки глубже края шины, м"""
    d = P - [h[0], R + up, h[1]]
    c, s = math.cos(a), math.sin(a)
    X = np.abs(d[:, 0] * c - d[:, 2] * s)
    Z = d[:, 0] * s + d[:, 2] * c
    r = np.hypot(d[:, 1], Z) / (R / .362)
    return np.minimum(np.interp(r, PR[:, 0], PR[:, 1] * W, left=PR[0, 1] * W, right=-1) - X, (.362 - r) * R / .362)


def tries(i):
    """какие lift (строка) и tuck передних колёс (столбец) вернут машине полный угол руля: 24° и ход от 10 мм"""
    c, q = load(f'{G}/{i}.glb')
    A = np.concatenate([dense(P, T) for k, (P, T) in q.items() if k[:2] == 'L0' and '_paint' in k and '_Zk' not in k])
    T_ = (0, .015, .03, .045)
    print(i, 'lift / tuck', *(f'{t:>12}' for t in T_))
    for l in (0, .015, .03, .045):
        o = []
        for t in T_:
            H = [(h[0] - math.copysign(t if j < 2 else 0, h[0]), h[1]) for j, h in enumerate(c['hubs'])]
            N = [A[(np.abs(A[:, 2] - h[1]) < .55) & (A[:, 0] * h[0] > 0) & (A[:, 1] < 1)] + [0, l, 0] for h in H]
            st = .42
            while True:
                tr = .028
                while tr > .004 and any(len(N[j]) and inside(N[j], H[j], c['RA'][j > 1], c['W'][j > 1], a, tr).max() > .002 for j in range(4) for a in (np.linspace(-st, st, 7) if j < 2 else (0,))): tr -= .003
                if tr >= .010 or st <= .26: break
                st -= .03
            o.append(f"{math.degrees(st) if tr >= .010 else 9:.0f}° {max(tr, .004) * 1000:.0f} мм")
        print(f'{l:>15}', *(f'{x:>12}' for x in o))


if sys.argv[1:2] == ['lift']:
    for i in sys.argv[2:]: tries(i)
    sys.exit(0)
bad = 0
for i in sys.argv[1:] or [k for k in REC if os.path.exists(f'{G}/{k}.glb')]:
    c, q = load(f'{G}/{i}.glb')
    rep, low = {}, {}
    for k, (P, T) in q.items():
        z = k.split('_')[1]
        if k[:2] != 'L0' or z[1:3] in ('sp', 'ty', 'dc', 'cl') or z == 'Zy' or z == 'Zst': continue
        Q = dense(P, T)
        if Q[:, 1].min() < .05: low[k[3:]] = round(float(Q[:, 1].min()), 3)
        for j, h in enumerate(c['hubs']):
            S = Q[(np.abs(Q[:, 2] - h[1]) < .55) & (Q[:, 0] * h[0] > 0) & (Q[:, 1] < 1)]
            if not len(S): continue
            w = max(float(inside(S, h, c['RA'][j > 1], c['W'][j > 1], a, up).max()) for a in (np.linspace(-c['st'], c['st'], 9) if j < 2 else (0,)) for up in (0, c['tr']))
            if w > (.012 if k.endswith('_inner') or k.endswith('_gap') else .003): rep[k[3:]] = max(rep.get(k[3:], 0), round(w * 1000)) # подкрылок чёрный, сантиметр ему не виден
    bad += len(rep) + len(low)
    print(f"{i}: руль до {math.degrees(c['st']):.0f}°, ход {c['tr'] * 1000:.0f} мм | кузов в шине, мм: {rep or 'нет'} | ниже 5 см: {low or 'нет'}", flush=True)
sys.exit(1 if bad else 0)
