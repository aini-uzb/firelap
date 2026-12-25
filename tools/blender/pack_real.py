"""Собирает game/assets/cars.json из шести настоящих машин (rout/), дисков, шины и водителя, и пишет game/carreal.js с размерами. python pack_real.py"""
import glbio, os, collections, re, json
import numpy as np
D = os.path.dirname(os.path.abspath(__file__)); M = 'D:/GameTools/models'; O = glbio.load_npz(f'{D}/orig.npz'); P = {k: q for k, q in O.items() if re.match(r'L[01]_(drv|hlm|arm|stw)_', k)}
P.update(glbio.load_npz(f'{D}/wheels.npz')); P.update(glbio.load_npz(f'{D}/rout/rims.npz'))
# то, чего нет в самой модели: трубы (x, высота, z), место водителя, глаза, номер (высота), есть ли свой салон
X = json.load(open(f'{D}/real_extra.json', encoding='utf8')); J = {}
def lamp(q, i, m):
    """середина левого фонаря или фары: площадью взвешенный центр светящихся граней"""
    L = [v for k, v in q.items() if k.startswith(f'L0_{i}') and k.endswith('_' + m)]; C = []; A = []
    for v in L: P, T = v['P'], v['I']; c = P[T].mean(1); a = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1); k = c[:, 0] > .34; C.append(c[k]); A.append(a[k])
    C, A = np.concatenate(C), np.concatenate(A); return [round(float(x), 3) for x in (C * A[:, None]).sum(0) / A.sum()] if A.sum() > 0 else None
for i in 'CGLAWX':
    q = glbio.load_npz(f'{D}/rout/{i}.npz'); P.update({k: v for k, v in q.items() if len(v['I'])}); P.update(glbio.load_npz(f'{D}/rout/kit_{i}.npz') if os.path.exists(f'{D}/rout/kit_{i}.npz') else {}); c = json.load(open(f'{M}/cfg_{i}.json')); e = X[i]; W = max(h[0] for h in c['hubs']) + .143 * max(c['W'])
    J[i] = dict(hubs=c['hubs'], R=round(sum(c['RA']) / 2, 3), RA=c['RA'], W=c['W'], pipes=e['pipes'], py=e['py'], pz=e.get('pz', c['L'][1] + .03), pw=e.get('pw', 1), tl=lamp(q, i, 'brake'), hl=lamp(q, i, 'head'), drv=e['drv'], eye=e['eye'], H=c['H'], L=c['L'], wd=round(W / 1.02, 3), lie=1, st=c.get('st', .30), tr=c.get('tr', .02), own=e.get('own', 0), up=e.get('up', 0), plate=e.get('plate'), **{k: e[k] for k in ('ps', 'pd') if k in e}, **{k: c[k] for k in ('stc', 'sta') if k in c})
open(f'{D}/../../game/carreal.js', 'w', encoding='utf8', newline='\n').write('// Размеры настоящих машин. Файл пишет tools/blender/pack_real.py, руками не править\nexport const REAL = ' + json.dumps(J, ensure_ascii=False, indent=1) + ';\n')
out = f'{D}/../../game/assets/cars.json'; n = glbio.dump(P, out); c = collections.Counter()
for k, q in P.items(): m = k.split('_')[1]; c[k[:2] + (m[0] if m[0].isupper() else m)] += len(q['I'])
print(len(P), 'деталей,', n >> 20, 'МБ, файл', os.path.getsize(out) >> 20, 'МБ'); print(dict(c))
