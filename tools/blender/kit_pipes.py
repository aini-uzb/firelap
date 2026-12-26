"""Обрезы штатных труб новых машин для насадок (kit_arch.py). Центры и примерный размер записаны руками, точный контур и глубина снимаются с карты глубины кормы.
python tools/blender/kit_pipes.py [снимок.jpg]  ->  tools/blender/pipes.json: a углы, p трубы {c центр, r радиус по углам, z глубина, zz разброс, k наклон среза вбок и вверх}. Обычный Python, Blender не нужен"""
import sys, os, re, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cario, numpy as np
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); N = 48; An = np.linspace(0, 2 * np.pi, N, endpoint=False); c, s = np.cos(An), np.sin(An); X0, Y0, d = -1., .05, .002
o = lambda x, y, a, b=None, p=2, *f: (x, y, a, b or a, p, *f)
def P_(*p):
    """рамка точками: контур берётся как есть"""
    q = np.array(p, float); return (*((q.min(0) + q.max(0)) / 2), *((q.max(0) - q.min(0)) / 2), q.tolist())
def poly(p, x, y):
    p = np.array(p, float); p = p * [-1, 1] if x < 0 else p; p = p - [x, y]; r = np.full(N, 9.)
    for a, b in zip(p, np.roll(p, -1, 0) - p):
        D = c * b[1] - s * b[0]; ok = np.abs(D) > 1e-9; D = np.where(ok, D, 1); t = np.where(ok, (a[0] * b[1] - a[1] * b[0]) / D, -1); q = np.where(ok, (a[0] * s - a[1] * c) / D, -1); k = (t > 0) & (q >= -1e-6) & (q <= 1 + 1e-6); r[k] = np.minimum(r[k], t[k])
    return r
# 'one' трубы не повторяются на другом борту; последняя единица: контур не уточнять
T = dict(a45=[P_((.436, .341), (.622, .339), (.636, .275), (.446, .273))], amggt=[P_((.453, .399), (.641, .396), (.679, .359), (.693, .334), (.687, .311), (.491, .309), (.455, .372))], agera=['one', P_((-.152, .425), (.152, .425), (.088, .258), (-.088, .258))],
         b1m=[o(.393, .356, .037), o(.486, .356, .037)], camls=[o(.603, .346, .059, .063, 5), o(.479, .346, .059, .063, 5)], cent=['one', o(-.144, .410, .054, None, 2, 1), o(0, .448, .050, None, 2, 1), o(.144, .410, .054, None, 2, 1)],
         chal=[o(.602, .294, .051, .041, 5), o(.494, .294, .051, .041, 5)], chal70=[o(.374, .486, .098, .032, 4, 1)], charger=[o(.558, .376, .0555, None, 2, 1)], delor=[o(.465, .360, .036)], delta=['one', o(.572, .326, .048)], demon=[o(.558, .320, .116, .042, 6)],
         e30=['one', o(.394, .284, .036), o(.480, .284, .036)], ek9=['one', o(-.416, .256, .048)], f348=[o(.460, .358, .037), o(.380, .358, .037)], f40=['one', o(-.080, .340, .034), o(.004, .340, .034), o(.092, .340, .034)], falcon=[o(.376, .570, .056)],
         gall=[o(.710, .352, .060), o(.580, .352, .060)], ghost=[P_((.445, .409), (.633, .409), (.648, .341), (.414, .341))], gt3=[o(.061, .304, .045)], gtr=[o(.740, .344, .061), o(.596, .344, .061)], kenmeri=['one', o(.498, .240, .060)],
         m4=[o(.406, .280, .054), o(.286, .280, .054)], m6=[o(.604, .310, .041), o(.502, .310, .041)], m8=[o(.632, .359, .037, None, 2, 1)], nsx=[o(.548, .278, .063, .040)], p1gtr=[o(.080, .566, .056)], p930=['one', o(.628, .260, .042)], pista=[o(.372, .368, .056)],
         r32=['one', o(.528, .320, .045)], r34=['one', o(.420, .352, .066)], r8=[P_((.556, .4755), (.782, .466), (.836, .383), (.590, .384))], rs5=[o(.624, .356, .088, .056)], rwb=[o(.566, .240, .048)], rx7=['one', o(-.600, .294, .042), o(-.496, .294, .042)],
         s14=[o(.432, .362, .089, .031, 6)], s15=[o(.085, .220, .040)], sl65=[o(.596, .204, .076, .056)], stang=[o(.656, .314, .048), o(.556, .314, .048)], sti=['one', o(.396, .316, .050)], urus=[o(.886, .354, .052), o(.770, .354, .052)],
         z240=['one', o(.400, .296, .043)], z300=[o(.540, .294, .036), o(.437, .294, .036)])
Zz = dict(m8=(-2.23, -2.245), p930=(-2.04, -2.07)) # глубина руками, где карта видит соседний бампер
# труб не видно или они смотрят вбок: место выбрано руками
circ = lambda r, b=None: [round(float(v), 4) for v in r * (b or r) / np.sqrt(((b or r) * c) ** 2 + (r * s) ** 2)]
HAND = dict(camaro=dict(p=[dict(c=[sg * .50, .236], r=circ(.030), z=-2.33, zz=[-2.33, -2.33]) for sg in (1, -1)], own=1), hoon=dict(p=[dict(c=[sg * .20, .335], r=circ(.038), z=-2.36, zz=[-2.36, -2.36]) for sg in (1, -1)], own=1),
            lbgtr=dict(p=[dict(c=[sg * .667, .4125], r=circ(.0525), z=-2.50, zz=[-2.42, -2.50]) for sg in (1, -1)], tilt=6), capri=dict(p=[dict(c=[sg, .105], x=1.040, r=circ(.088, .030), z=.050, zz=[.05, .05]) for sg in (1, -1)], yaw=90))
def one(i):
    P, I, _ = cario.load(i); K = [k for k in P if k.startswith('L0_Z') and '_Zk' not in k and not re.match(r'L0_Z(in|st|y|sp\d|ty\d?|dc\d|cl\d)_', k)]; Z = cario.raster(P, K, ax=(0, 1, 2), sg=-1, x0=-1., x1=1., y0=.05, y1=.72, d=d, near=-I['L'][1] - 1.2)[0]; H, W = Z.shape
    Q = T[i]; one_ = Q[0] == 'one'; Q = Q[1:] if one_ else [(sg * q[0], *q[1:]) for q in Q for sg in (1, -1)]; R = []
    for x, y, a, b, p, *fx in Q:
        base = poly(p, x, y) if isinstance(p, list) else 1 / (np.abs(c / a) ** p + np.abs(s / b) ** p) ** (1 / p); out = np.zeros(N); rz = np.zeros(N)
        for k in range(N):
            r = np.arange(base[k] * .72, base[k] + .018, .001); u = ((x + r * c[k] - X0) / d).astype(int); v = ((y + r * s[k] - Y0) / d).astype(int); w = np.where((u >= 0) & (u < W) & (v >= 0) & (v < H), Z[v.clip(0, H - 1), u.clip(0, W - 1)], -9)
            j = e = int(np.argmax(np.where(r < base[k] + .010, w, -9)))
            while e + 1 < len(r) and w[e + 1] > w[j] - .006 and r[e + 1] < base[k] + .012: e += 1
            out[k] = r[e]; rz[k] = w[j]
        q = out / base; t = np.r_[q[-3:], q, q[:3]]; md = np.array([np.median(t[k:k + 7]) for k in range(N)]); q = np.where(np.abs(q - md) > .06, md, q); t = np.r_[q[-2:], q, q[:2]]; q = np.array([t[k:k + 5].mean() for k in range(N)]).clip(.85, 1.22)
        if fx or isinstance(p, list): q = np.ones(N)
        # срез трубы повторяет изгиб бампера: наклон плоскости обреза вбок и вверх, остальное разброс
        A = np.c_[c * base, s * base, np.ones(N)]; ok = np.ones(N, bool); m = np.zeros(3)
        if i not in Zz:
            for _ in range(5): m = np.linalg.lstsq(A[ok], rz[ok], rcond=None)[0]; e = np.abs(A @ m - rz); ok = e <= max(.004, 1.8 * np.median(e))
            m[:2] = m[:2].clip(-.75, .75); m[2] = np.median((rz - A[:, :2] @ m[:2])[ok]); e = (rz - A @ m)[ok]; zz = [round(float(-m[2] - v), 4) for v in np.percentile(e, [5, 95])]
        else: zz = Zz[i]
        R.append(dict(c=[round(float(x), 4), round(float(y), 4)], r=[round(float(v), 4) for v in base * q], z=round(float((zz[0] + zz[1]) / 2), 4), zz=list(zz), k=[round(float(v), 3) for v in m[:2]]))
    return i, dict(p=R, **({'one': 1} if one_ else {}))
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as p: O = dict(p.map(one, T))
    O.update(HAND); json.dump(dict(sorted(O.items())), open(f'{HERE}/pipes.json', 'w', encoding='utf8', newline='\n'), separators=(',', ':')); print(len(O), 'машин')
    for i, q in sorted(O.items()): print(i, *(f"{v['c'][0]:.3f},{v['c'][1]:.3f} z{v['z']} {v['zz']} {v.get('k')}" for v in q['p'][:3]))
