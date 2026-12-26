"""Посадка рисунков: где у каждой машины порог, нижняя кромка окон, капот, крыша и багажник. Пишет game/livfit.js, оттуда числа берёт краска (car.js).
python tools/blender/liv_fit.py [коды]   (без кодов все машины гаража)"""
import os, re, sys, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = f'{R}/game/livfit.js'; D = .01
BODY = re.compile('_(paint1|paint2|gloss|carbon|trim|accent|chrome|metal|gap|tex)$')
def fit(i, hubs):
    P, _, _ = cario.load(i); Q = {k: q for k, q in P.items() if k.startswith('L0_') and '_Zk' not in k and not re.search('_Zst|_Zin|_Zf_|_Zy_|_inner$|_Zsp|_Zdc|_Zcl|_Zty|_Zw_', k)}; ks = list(Q); mat = np.array([k.split('_')[-1] for k in ks] + ['-'])
    zf, zr = hubs[0][1], hubs[2][1]; r = lambda ax, sg, b: cario.raster(Q, ks, ax=ax, sg=sg, x0=b[0], x1=b[1], y0=b[2], y1=b[3], d=D, near=-9)[:2]
    # сбоку: порог и нижняя кромка боковых окон между осями
    b = (-2.9, 2.9, 0, 2.); X, w = r((2, 1, 0), 1, b); m = mat[w]; zs = b[0] + (np.arange(X.shape[1]) + .5) * D; ys = (np.arange(X.shape[0]) + .5) * D; glass = (m == 'glass') & (X > .3); paint = np.isin(m, ['paint1', 'paint2']) & (X > .45)
    door = np.nonzero((zs > zr + .5) & (zs < zf - .45))[0]; low = [ys[np.nonzero(glass[:, j])[0][0]] for j in door if glass[:, j].sum() * D > .1]; belt = float(np.median(low)) if len(low) > 8 else None
    sill = [ys[np.nonzero(paint[:, j])[0][0]] for j in door if paint[:, j].sum() * D > .12]; sill = float(np.median(sill)) if sill else .28
    if belt is None or belt < sill + .15: belt = sill + .5
    # полоса краски на двери: где она шире всего, туда рисунок и сядет
    zd = (zf + zr) / 2; full = paint[:, door].mean(1) if len(door) else np.zeros(len(ys)); on = ys[full > .55]; lo, hi = (float(on.min()), float(min(on.max(), belt))) if len(on) > 10 else (sill, belt)
    # сверху по середине машины: капот, лобовое, крыша, заднее стекло, багажник
    b = (-1.2, 1.2, -2.9, 2.9); Y, w = r((0, 2, 1), 1, b); m = mat[w]; c = slice(X.shape[1] and 100, 140); zt = b[2] + (np.arange(Y.shape[0]) + .5) * D; h = np.array([np.median(Y[j, 100:140]) for j in range(len(zt))]); gl = np.array([(m[j, 100:140] == 'glass').mean() > .5 for j in range(len(zt))]); solid = h > 0
    nose, tail = float(zt[solid].max()), float(zt[solid].min()); top = float(h.max()); zt_ = zt[np.argmax(np.where(h > top - .004, 1, 0))]
    hi_ = zt[h > top - .10]; roof = [float(hi_.max()), float(hi_.min())]; f = zt[gl & (zt > (zf + zr) / 2)]; ws = float(f.max()) if len(f) else zf - .5
    # стекло прозрачное: конец капота там, где высота по середине пошла круто вверх
    j = np.nonzero((zt < nose - .5) & (zt > roof[0]))[0]
    if len(j) and not len(f): g = np.gradient(h, D); ws = float(max([zt[q] for q in j if g[q] < -.3] or [zf - .5]))
    g = zt[gl & (zt < (zf + zr) / 2)]; dk = float(g.min()) if len(g) else roof[1] - .45
    if roof[0] > ws: roof[0] = ws - .5
    half = lambda z, dy: (lambda q: float(max(np.abs(b[0] + (q + .5) * D))) if len(q) else .6)((lambda j: np.nonzero(Y[j] > h[j] - dy)[0])(int((z - b[2]) / D)))
    zh = min((nose + ws) / 2, zf); hw = half(zh, .14); rw = half((roof[0] + roof[1]) / 2, .08)
    return [round(float(v), 3) for v in (zf, zr, lo, hi, belt, nose, tail, ws, roof[0], roof[1], dk, hw, rw, top)]
if __name__ == '__main__':
    t = open(f'{R}/game/carnew.js', encoding='utf8').read(); S = {m[1]: json.loads(m[2]) for m in re.finditer(r'^  (\w+): (\{"hubs".*\}),?$', t, re.M)}; c = open(f'{R}/game/car.js', encoding='utf8').read()
    old = json.load(open(f'{R}/tools/blender/liv_old.json')) if os.path.exists(f'{R}/tools/blender/liv_old.json') else {}
    was = {m[1]: json.loads(m[2]) for m in re.finditer(r'^  (\w+): (\[.*\]),$', open(OUT, encoding='utf8').read(), re.M)} if os.path.exists(OUT) else {}
    H = {**old, **{k: v['hubs'] for k, v in S.items()}}; ids = sys.argv[1:] or list(H)
    for i in ids:
        try: was[i] = fit(i, H[i]); print(i, was[i], flush=True)
        except Exception as e: print(i, 'НЕ ВЫШЛО', repr(e)[:160], flush=True)
    open(OUT, 'w', encoding='utf8', newline='\n').write('// Посадка рисунков по кузову. Файл пишет tools/blender/liv_fit.py, руками не править\n// ось спереди, ось сзади, низ и верх краски на двери, кромка окон, нос, корма, конец капота, крыша от и до, начало багажника, полуширина капота и крыши, верх\nexport const FIT = {\n' + ''.join(f'  {k}: {json.dumps(v)},\n' for k, v in was.items()) + '};\n')
