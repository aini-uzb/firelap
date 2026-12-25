"""Собирает game/assets/cars.json: исходные детали + новые колёса + готовые машины из out/. python pack.py"""
import glbio, glob, os, collections
D = os.path.dirname(os.path.abspath(__file__)); P = glbio.load_npz(f'{D}/orig.npz'); n0 = len(P)
w = glbio.load_npz(f'{D}/wheels.npz'); new = {k.split('_')[1] for k in w}
for k in [k for k in P if k.split('_')[1] in new]: del P[k]
P.update(w)
import re
for f in sorted(glob.glob(f'{D}/out/?.npz')):
    i = os.path.basename(f)[0]; pat = re.compile(r'L[01]_' + i + r'k?(in|st|[buhtlrmnwy])?_\w+')
    for k in [k for k in P if pat.fullmatch(k)]: del P[k]
    P.update(glbio.load_npz(f))
out = f'{D}/../../game/assets/cars.json'; n = glbio.dump(P, out); c = collections.Counter()
for k, q in P.items(): c[k[:2] + k.split('_')[1][0]] += len(q['I'])
print(n0, '->', len(P), 'деталей,', n >> 20, 'МБ, файл', os.path.getsize(out) >> 20, 'МБ'); print({k: v for k, v in c.items() if k[2].isupper()})
