"""Что стоит в зоне фар и фонарей: куски по материалам с пределами. python tools/blender/lampls.py код [r|f] [lod] [мин. площадь см2]"""
import sys, os, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from cario import tris, area, pieces
i, w = sys.argv[1], (sys.argv + ['r'])[2]; l = int((sys.argv + [0, 0, '0'])[3] or 0) if len(sys.argv) > 3 else 0; mn = float(sys.argv[4]) if len(sys.argv) > 4 else 1.5
P, info, im = cario.load(i); print(i, 'L', info['L'], 'tl', info.get('tl'), 'hl', info.get('hl'), 'pod', info.get('pod'))
for k in sorted(P):
    m = re.match(rf'L{l}_Z([a-z]*\d*)_([a-z]+\d?)$', k)
    if not m or re.match(r'k[a-z]{2}\d', m[1]): continue
    c = m[2]
    if not re.match('brake|signal|lens|head|chrome|mirror' + ('|gloss|trim|accent' if len(sys.argv) > 5 else ''), c): continue
    q = P[k]; t = tris(q); z = t[:, :, 2].mean(1); y = t[:, :, 1].mean(1); zl = info['L']
    on = (z < zl[1] + .75) & (y > .45) & (y < 1.05) if w == 'r' else (z > zl[0] - .95) & (y > .25) & (y < 1.0)
    if not on.any(): continue
    q = cario.sub(q, on); t = tris(q); a = area(q); pc = pieces(q); n = np.unique(pc); print(f'{k}: граней {len(t)} кусков {len(n)} площадь {a.sum()*1e4:.0f} см2')
    R = []
    for p in n:
        s = pc == p; v = t[s].reshape(-1, 3); ar = a[s].sum() * 1e4
        if ar < mn: continue
        f = np.cross(t[s][:, 1] - t[s][:, 0], t[s][:, 2] - t[s][:, 0]).sum(0); f = f / max(np.linalg.norm(f), 1e-9)
        if v[:, 0].mean() < -.02: continue
        R.append((-ar, f'   {ar:7.1f} см2 гр {s.sum():5d}  x {v[:,0].min():.3f}..{v[:,0].max():.3f}  y {v[:,1].min():.3f}..{v[:,1].max():.3f}  z {v[:,2].min():.3f}..{v[:,2].max():.3f}  н {f[0]:.2f} {f[1]:.2f} {f[2]:.2f}' + (f'  цв {q["col"][q["I"][s]].reshape(-1,3).mean(0).round(3)}' if 'col' in q else '')))
    for _, s in sorted(R)[:14]: print(s)
