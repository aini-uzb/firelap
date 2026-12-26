"""Чертёж детали с линейкой: вид по оси, 1 точка = 2,5 мм, сетка через 10 см. По нему снимаются рамки для polish.json.
python tools/blender/ortho.py out.jpg "код:вид[:u0,u1,v0,v1] …" колонок     вид f спереди, r сзади, l слева, p справа, t сверху
python tools/blender/ortho.py pick код:вид u,v [u,v …]                    что стоит в этой точке: деталь, кусок, рамка куска, цвет"""
import sys, os, re
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, D)
import cario, polish
C = dict(paint1=(.55, .12, .12), paint2=(.12, .3, .55), chrome=(.62, .68, .75), mirror=(.5, .55, .6), metal=(.45, .45, .5), inner=(.05, .05, .06), gap=(.16, .05, .16), carbon=(.1, .13, .1), glass=(.2, .35, .4), lens=(.8, .8, .5), tex=(.2, .6, .5), texe=(.2, .6, .5), head=(1, 1, .7), brake=(.9, .1, .1), signal=(.9, .5, .1), lensr=(.8, .15, .2), lenso=(.8, .5, .2))


def view(i, side, wide=0):
    P, info, _ = cario.load(i)
    V = polish.View.__new__(polish.View)
    V.P, V.side, V.d = P, side, .0025
    hd = os.environ.get('HIDE') # панели, которые не показывать: HIDE=w
    V.N = [k for k in P if k.startswith('L0_Z') and not (hd and re.match(f'L0_Z({hd})_', k)) and not k.startswith('L0_Zk') and not re.match(r'L0_Z(y|sp\d|ty\d?|dc\d|cl\d)_', k) and not k.endswith('_glass')]
    if side == 't':
        V.ax, V.sg, V.u0, V.u1 = (0, 2, 1), 1, -1.15, 1.15
        V.v0, V.v1 = info['L'][1] - .05, info['L'][0] + .05
        V.Z, V.A, V.F = cario.raster(P, V.N, ax=V.ax, sg=1, x0=-1.15, x1=1.15, y0=V.v0, y1=V.v1, d=V.d)
        return P, info, V
    V.ax = (0, 1, 2) if side in 'fr' else (2, 1, 0); V.sg = 1 if side in 'fl' else -1; V.v0, V.v1 = 0, 1.45
    V.u0, V.u1 = (-1.15, 1.15) if side in 'fr' else (info['L'][1] - .05, info['L'][0] + .05)
    V.Z, V.A, V.F = cario.raster(P, V.N, ax=V.ax, sg=V.sg, x0=V.u0, x1=V.u1, y0=0, y1=1.45, d=V.d)
    return P, info, V


def draw(i, side, box=None):
    P, info, V = view(i, side)
    im = np.zeros(V.Z.shape + (3,)) + .75
    L = np.array([.35, .55, .75]) if side != 't' else np.array([.35, .75, .55]); L = L / np.linalg.norm(L)
    for n in np.unique(V.A):
        if n < 0: continue
        k = V.N[n]; m = V.A == n; f = V.F[m]; q = P[k]
        t = cario.tris(q).astype('f8'); g = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-12)
        g = g[:, list(V.ax)] * np.array([1, 1, V.sg])
        s = np.abs(g @ (L if side != 't' else np.array([.35, .3, .85]))) * .8 + .25
        c = np.array(C.get(k.split('_')[-1], (.4, .4, .4)))[None].repeat(len(t), 0)
        if 'col' in q: c = np.sqrt(np.clip(q['col'][q['I']].mean(1), 0, 1)) * .9 + .05
        im[m] = np.sqrt(np.clip((c ** 2 if 'col' in q else c) * s[:, None], 0, 1))[f] if 'col' not in q else np.clip(c * np.sqrt(s)[:, None], 0, 1)[f]
    im = im[::-1]
    p = Image.fromarray((im * 255).astype('u1'))
    b = box or [V.u0, V.u1, V.v0, V.v1]
    H = V.Z.shape[0]; z = 1 if not box else max(1, int(800 / ((b[1] - b[0]) / V.d)))
    p = p.crop((int((b[0] - V.u0) / V.d), H - int((b[3] - V.v0) / V.d), int((b[1] - V.u0) / V.d), H - int((b[2] - V.v0) / V.d)))
    p = p.resize((p.width * z, p.height * z), 0)
    g = ImageDraw.Draw(p, 'RGBA'); st = .1 if not box or b[1] - b[0] > .9 else .05
    for u in np.arange(np.ceil(b[0] / st) * st, b[1], st):
        x = (u - b[0]) / V.d * z; g.line([(x, 0), (x, p.height)], (255, 255, 0, 150 if abs(u) < .01 else 60)); g.text((x + 2, 0), f'{u:.2f}'.replace('0.', '.'), (255, 255, 0))
    for v in np.arange(np.ceil(b[2] / st) * st, b[3], st):
        y = p.height - (v - b[2]) / V.d * z; g.line([(0, y), (p.width, y)], (255, 255, 0, 60)); g.text((0, y - 11), f'{v:.2f}'.replace('0.', '.'), (255, 255, 0))
    g.text((40, 14), f'{i}:{side}', (0, 255, 0))
    return p


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'pick':
        i, s = a[1].rsplit(':', 1)
        P, info, V = view(i, s); pc = {}
        for q in a[2:]:
            u, v = map(float, q.split(','))
            y, x = int((v - V.v0) / V.d), int((u - V.u0) / V.d)
            n = V.A[y, x]
            if n < 0: print(q, 'пусто'); continue
            k = V.N[n]; c = pc.setdefault(k, cario.pieces(P[k])); f = c == c[V.F[y, x]]
            t = cario.tris(P[k])[f].reshape(-1, 3)
            col = np.round(P[k]['col'][P[k]['I'][V.F[y, x]]].mean(0), 3).tolist() if 'col' in P[k] else ''
            print(q, k, f'глубина {V.Z[y, x]:.3f} кусок {c[V.F[y, x]]} граней {f.sum()} x {t[:, 0].min():.3f}…{t[:, 0].max():.3f} y {t[:, 1].min():.3f}…{t[:, 1].max():.3f} z {t[:, 2].min():.3f}…{t[:, 2].max():.3f}', col)
    else:
        L = []
        for q in a[1].split():
            r = q.split(':'); r = [r[0] + ':' + r[1]] + r[2:] if len(r[0]) == 1 and r[1].startswith('/') else r
            L.append(draw(r[0], r[1], [float(x) for x in r[2].split(',')] if len(r) > 2 else None))
        n = int(a[2]) if len(a) > 2 else 2
        w, h = max(p.width for p in L), max(p.height for p in L)
        S = Image.new('RGB', (w * n, h * -(-len(L) // n)))
        for j, p in enumerate(L): S.paste(p, (j % n * w, j // n * h))
        S.save(a[0], quality=90); print(S.size)
