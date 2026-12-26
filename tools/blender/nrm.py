"""Нулевые и нечисловые нормали: в игре такая точка светится белым пятном с ореолом (у LaFerrari так «горел» выхлоп).
python tools/blender/nrm.py [код…]         проверка всех или названных машин
python tools/blender/nrm.py --fix код…     нормаль берётся у соседних граней"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
def bad(q): n = np.linalg.norm(q['N'], axis=1); return ~np.isfinite(n) | (n < .5)
def cure(q):
    m = bad(q); V = q['P'].astype('f8'); T = q['I']; f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); s = np.zeros_like(V)
    for j in range(3): np.add.at(s, T[:, j], f)
    l = np.linalg.norm(s, axis=1); s[l < 1e-12] = (0, 1, 0); s /= np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-12); N = q['N'].copy(); N[m] = s[m]; return {**q, 'N': N.astype('f4')}
if __name__ == '__main__':
    a = sys.argv[1:]; do = '--fix' in a; a = [v for v in a if v != '--fix'] or ['C', 'G', 'L', 'A', 'W', 'X'] + sorted(f[:-4] for f in os.listdir(os.path.dirname(cario.path('agera'))) if f.endswith('.glb')); t = 0
    for i in a:
        P, info, im = cario.load(i); b = {k: int(bad(q).sum()) for k, q in P.items() if len(q['P']) and bad(q).any()}; t += bool(b)
        if b: print(i, ' '.join(f'{k}:{n}' for k, n in b.items()), flush=True)
        if b and do:
            for k in b: P[k] = cure(P[k])
            f = cario.path(i)
            if len(i) > 1 and os.path.exists(f): os.remove(f)
            cario.save(i, P, info, im)
    print(f'машин с нулевыми нормалями: {t} из {len(a)}', 'исправлено' if do and t else '')
