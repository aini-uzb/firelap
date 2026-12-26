"""Карта лампы прямо спереди или сзади с сеткой по 5 см: по ней ставят фигуры в game/lamps*.js.
python tools/blender/lampmap.py out.jpg "коды" r|f x0 x1 y0 y1 [шаг мм] [lod]"""
import sys, os, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario, subprocess
_r = subprocess.run; subprocess.run = lambda *a, **k: (k.pop('creationflags', 0), _r(*a, **k))[1] # ночью компьютер занят: с низшей очередью ждать минуты
from PIL import Image, ImageDraw
out, ids, w = sys.argv[1:4]; x0, x1, y0, y1 = map(float, sys.argv[4:8]); d = float((sys.argv + ['1'])[8] if len(sys.argv) > 8 else 1) / 1000; lod = sys.argv[9] if len(sys.argv) > 9 else '0'
C = dict(paint=(70, 90, 150), brake=(200, 20, 20), signal=(240, 140, 20), chrome=(200, 205, 210), head=(250, 250, 160), gloss=(40, 40, 60), trim=(80, 80, 80), inner=(20, 40, 20), glass=(60, 110, 110), accent=(150, 60, 150), carbon=(50, 50, 50), metal=(140, 130, 120), mirror=(170, 220, 230), tex=(90, 160, 90), gap=(10, 10, 10))
O = []
for i in ids.split():
    P, info, _ = cario.load(i); ks = [k for k in P if re.match(rf'L{lod}_Z[a-z]*_', k) and '_Zk' not in k and not re.search('_Z(ty|sp|dc|cl|st|in|y)|_lens|_Zp_|_Zq_', k)]; sg = -1 if w == 'r' else 1
    Z, W, F = cario.raster(P, ks, ax=(0, 1, 2), sg=sg, x0=x0, x1=x1, y0=y0, y1=y1, d=d, near=1.2); H, Wd = Z.shape; im = np.zeros((H, Wd, 3))
    for n, k in enumerate(ks):
        m = W == n
        if not m.any(): continue
        q = P[k]; f = q['P'][q['I']]; nn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12); c = next((v for a, v in C.items() if k.split('_')[-1].startswith(a)), (255, 0, 255)); s = .45 + .55 * np.clip(nn[F[m]] @ np.array([.4, .5, sg * .77]), 0, 1); im[m] = np.array(c) * s[:, None]
    im = Image.fromarray(im[::-1].astype('u1')); g = ImageDraw.Draw(im)
    for v in np.arange(np.ceil(x0 / .05) * .05, x1, .05): X = (v - x0) / d; g.line((X, 0, X, H), fill=(0, 255, 0) if round(v * 20) % 2 == 0 else (0, 110, 0)); g.text((X + 1, 1), f'{v:.2f}', fill=(255, 255, 0))
    for v in np.arange(np.ceil(y0 / .05) * .05, y1, .05): Y = H - (v - y0) / d; g.line((0, Y, Wd, Y), fill=(0, 255, 0) if round(v * 20) % 2 == 0 else (0, 110, 0)); g.text((1, Y - 10), f'{v:.2f}', fill=(255, 255, 0))
    g.text((Wd - 60, H - 14), i, fill=(255, 0, 255)); O.append(im)
n = int(np.ceil(np.sqrt(len(O)))) if len(O) > 2 else len(O); S = Image.new('RGB', (n * O[0].width, -(-len(O) // n) * O[0].height))
for j, m in enumerate(O): S.paste(m, (j % n * m.width, j // n * m.height))
S.save(out, quality=90)
