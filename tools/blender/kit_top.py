"""Карты высот машин сверху (4 мм) для kit_new.py: A всё без съёмного крыла, G стекло, Q краска, W крыло, R капот и крыша с любой глухой отделкой. Обычный Python.
python tools/blender/kit_top.py [e30 r8]  ->  tools/blender/out/top/<код>.npz. Запускать после polish.py, перед kit_new.py"""
import sys, os, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cario, numpy as np
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); d = .004
def one(i):
    P, I, _ = cario.load(i); hw = [k for k in P if k.startswith('L0_Z') and not re.match(r'L0_Z(k|y|w|st|in|sp\d|ty\d?|dc\d|cl\d)', k)]; z0, z1 = I['L'][1] - .06, I['L'][0] + .06
    c = lambda N: cario.raster(P, N, ax=(0, 2, 1), sg=1, x0=-1.15, x1=1.15, y0=z0, y1=z1, d=d, near=-1)[0].astype('f4') if N else None
    A = c(hw); f = lambda a: a if a is not None else A * 0 - 9
    np.savez_compressed(f'{HERE}/out/top/{i}.npz', A=A, G=f(c([k for k in hw if k.endswith('_glass')])), Q=f(c([k for k in hw if '_paint' in k or k.endswith('_carbon')])), W=f(c([k for k in P if re.match('L0_Zw_', k)])), R=f(c([k for k in hw if re.search('_paint|_(carbon|gloss|trim|tex)$', k) and re.match('L0_Z(h?)_', k)])), z0=z0, d=d, x0=-1.15)
    return i
if __name__ == '__main__':
    os.makedirs(f'{HERE}/out/top', exist_ok=True)
    with ProcessPoolExecutor(4) as p: print(*p.map(one, sys.argv[1:] or [x[:-4] for x in sorted(os.listdir(f'{cario.G}/assets/cars')) if x.endswith('.glb')]))
