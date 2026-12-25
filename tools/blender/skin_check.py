"""Сравнивает собранную машину с исходной моделью лучами со всех сторон: что торчит наружу и где дыры.
run.sh skin_check.py -- "A G" папка_карт"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import glbio, collections, re, json
from real import src, SRC, M_
a = sys.argv[sys.argv.index('--') + 1:]; HERE = os.path.dirname(os.path.abspath(__file__)); W_, H_ = 190, 80
def tree(L):
    V = []; T = []; t = []; b = 0
    for k, P, I in L: V.append(P); T.append(I + b); t += [k] * len(I); b += len(P)
    return BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(T).tolist(), epsilon=0), t
for i in a[0].split():
    o, hub = src(i); c = json.load(open(f'{M_}/cfg_{i}.json')); d = glbio.load_npz(f'{HERE}/rout/{i}.npz')
    S, st = tree([(f'{n}|{m}', q['P'].astype('f8'), q['I']) for (n, m), q in o.items()]); R, rt = tree([(k[3:], q['P'].astype('f8'), q['I']) for k, q in d.items() if k[:2] == 'L0' and not re.match(r'L0_.(y|in|st)_', k)])
    wh = [(h[0], h[1], c['RA'][j > 1]) for j, h in enumerate(c['hubs'])]
    def wheel(p): return any(p[0] * x > 0 and abs(p[0]) > abs(x) - .32 and math.hypot(p[1] - r, p[2] - z) < r + .075 for x, z, r in wh)
    out = collections.Counter(); hole = collections.Counter(); po = collections.defaultdict(list); ph = collections.defaultdict(list); tot = 0
    for el in (4, 18, 40, 70):
        for az in range(0, 360, 36 if el < 70 else 90):
            e, z = math.radians(el), math.radians(az + el); f = np.array([math.cos(e) * math.sin(z), math.sin(e), math.cos(e) * math.cos(z)]); r = np.cross((0, 1, 0), f); r /= np.linalg.norm(r); u = np.cross(f, r); C = np.array([0, .55, 0]) + f * 6; D = Vector((-f).tolist())
            for y in np.linspace(-.95, .95, H_):
                for x in np.linspace(-2.7, 2.7, W_):
                    O = Vector((C + r * x + u * y).tolist()); s = S.ray_cast(O, D, 12); q = R.ray_cast(O, D, 12)
                    if s[0] is None and q[0] is None: continue
                    tot += 1; ds, dq = s[3] if s[0] is not None else 12, q[3] if q[0] is not None else 12
                    if ds - dq > .010:
                        p = q[0]
                        if p[1] > .10 and not wheel(p): k = rt[q[2]]; out[k] += 1; po[k].append(tuple(p))
                    elif dq - ds > .030:
                        p = s[0]
                        if p[1] > .10 and not wheel(p): k = st[s[2]]; hole[k] += 1; ph[k].append(tuple(p))
    rng_ = lambda P: ' '.join(f'{n}{np.percentile(np.array(P)[:, j], 5):.2f}..{np.percentile(np.array(P)[:, j], 95):.2f}' for j, n in enumerate('xyz'))
    print(i, 'лучей', tot, '| торчит', round(sum(out.values()) / tot * 100, 2), '% | дыры', round(sum(hole.values()) / tot * 100, 2), '%')
    for n, K, P in (('торчит', out, po), ('дыра', hole, ph)):
        for k, v in K.most_common(9):
            if v > tot * .0002: print('   ', n, k, v, rng_(P[k]))
