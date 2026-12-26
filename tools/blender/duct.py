"""Стенки воздухозаборников чёрные, а край краски ровный: крашеная поверхность глубже кромки проёма режется по линии «t метров от кромки» и уходит в чёрный пластик.
Раньше решётка пересекала крашеную стенку, и по краю шли белые клочья.
python tools/blender/duct.py код [код…]   записи tools/blender/duct/<код>.json: [{"box":[x0,x1,y0,y1], "t":0.012, "r":0.09, "side":"f", "m":["paint1"], "to":"trim", "zmin":1.4, "lip":1}, …]
box по модулю x и по высоте; r половина самого широкого проёма; side f нос, r корма; zmin не глубже этого места по длине; poly: проём точнее рамки, точки (x, y); lip: t считается от передней кромки губы, а не от краёв проёма
{"drop":"f_inner","box":[x0,x1,y0,y1,z0,z1]} убрать грани с серединой в коробке (часть имени после Z; rmin только дальше этого радиуса от оси колеса); {"plate":[x0,x1,y0,y1,z],"side":"r","to":"inner"} чёрная стенка в глубине: закрывает просвет (bow выгиб по x², tilt наклон по высоте)
{"move":"_mirror","box":[x0,x1,y0,y1,z0,z1],"by":[x,y,z]} сдвинуть отдельные куски, целиком лежащие в коробке (x наружу), метры
{"arch":[z,R], "a":[0,180], "t":0.012, "w":0.06} загнутая внутрь крашеная кромка арки: всё, что глубже края крыла на t, чёрное (зубцы пропадают; k 6 для крупных граней); z, R ось и радиус колеса, a углы от носа через верх
{"mat":"b_gloss","box":[x0,x1,y0,y1,z0,z1],"to":"carbon"} другой материал граням с серединой в коробке; {"zone":"w","of":"_tex","box":[…]} куски граней в другую зону (w: снимаются вместе с заводским крылом); {"slide":"khd1","dz":0.1} деталь на капоте или крышке едет вдоль машины и садится по высоте краски; {"patch":"_paint1","box":[…]} заделать рваные дыры в ровной стенке, глядящей к середине машины: плоскость по её граням, заплатка на 1,5 мм за ней и не шире наружной краски; {"copy":["ksl1","ksl6"],"dz":0.07} деталь мастерской заново из соседней, вытянутая вперёд; {"raise":"_carbon","y":[0.15,0.2],"x":[0.35,0.6],"z":[1.6,2.4],"dy":0.02} нижняя плита поднята к бамперу (выше y[0] сдвиг сходит на нет, от x[0] к x[1] нарастает); {"ao":"b_paint1","box":[…],"min":0.9} запечённая тень не темнее этого (грязные пятна у нижней кромки); {"sink":"r"} чёрные заглушки (зона f) не торчат наружу: их точки уходят на 12 мм за поверхность кузова (r корма, f нос, 1 обе стороны); {"face":"_paint1|_glass","box":[…]} вывернутые грани, которые видно сбоку, развернуть лицом наружу (остальное чинит flip.py); {"fill":"_glass","box":[…],"poly":[[z,y],…],"bad":"_inner"} дыра сбоку закрывается той же поверхностью по высоте соседних граней (bad: только там, где видно этот материал; cut: старые рваные грани внутри poly сначала вырезать, fit: ровная поверхность по 3 или 6 членам, like: глубина по другой детали); {"lift":"_inner","box":[…],"y":0.24} точки в коробке не ниже этой высоты (подкрылок не торчит из-под бампера); {"flat":"u_inner"} плоские нормали: у гнутого листа пропадают ложные блики"""
import json, os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from cario import sub, pieces
from mend import add
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); d = .003

def rim(P, mats, sg, box, r, lip=0):
    """поверхность, натянутая по кромкам проёмов: замыкание карты глубины кругом радиуса r"""
    x0, x1, y0, y1 = box[0] - .15, box[1] + .15, box[2] - .15, box[3] + .15; ks = [k for k in P if re.match(r'L0_Z[a-z]?_(' + '|'.join(mats) + ')$', k)]; D = []
    for s in (1, -1):
        Q = {}
        for k in ks: # только грани у проёма: остальной кузов карте не нужен
            q = P[k]; V = q['P'] * np.array([s, 1, 1], 'f4'); t = V[q['I']]; m = (t[:, :, 0].max(1) > x0) & (t[:, :, 0].min(1) < x1) & (t[:, :, 1].max(1) > y0) & (t[:, :, 1].min(1) < y1) & ((t[:, :, 2] * sg).max(1) > .6)
            if m.any(): Q[k] = dict(P=V, I=q['I'][m])
        H = cario.raster(Q, list(Q), ax=(0, 1, 2), sg=sg, x0=x0, x1=x1, y0=y0, y1=y1, d=d, near=.6)[0]; D.append(np.where(H < -5, np.nan, H))
    H = np.fmax(*D); lo = np.nanmin(H) - .3; H = np.where(np.isnan(H), lo, H); H = nd.median_filter(H, 3)
    if lip: j0, j1 = int(.15 / d), int((box[3] - y0) / d); c = nd.gaussian_filter1d(nd.median_filter(H[j0:j1].max(0), 15), 4); return lambda X, Y: np.interp(X, x0 + (np.arange(len(c)) + .5) * d, c) # губа: глубина считается от её передней кромки
    n = int(round(r / d)); y, x = np.mgrid[-n:n + 1:3, -n:n + 1:3]; q = H[::3, ::3]; f = x * x + y * y <= n * n
    a = nd.grey_dilation(np.pad(q, n // 3 + 2, constant_values=lo), footprint=f); C = nd.grey_erosion(a, footprint=f)[n // 3 + 2:-(n // 3 + 2), n // 3 + 2:-(n // 3 + 2)]; C = np.maximum(C, q); C = nd.gaussian_filter(np.where(C < lo + .01, np.nanmedian(C[C > lo + .01]), C), 1.2)
    def at(X, Y): return nd.map_coordinates(C, [((Y - y0) / d - .5) / 3, ((X - x0) / d - .5) / 3], order=1, mode='nearest')
    return at

def cut(q, h):
    """делит детали по h = 0: (часть h<=0, часть h>0), новые точки на линии"""
    T = q['I']; s = h[T] > 0; n = s.sum(1); keep, move = T[n == 0], T[n == 3]; mix = np.nonzero((n == 1) | (n == 2))[0]; ex = {k: [v] for k, v in q.items() if k != 'I'}; N = len(q['P']); memo = {}; A = [keep]; B = [move]; src = []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in memo: a, b = k; w = h[a] / (h[a] - h[b]); memo[k] = N + len(src); src.append((a, b, w))
        return memo[k]
    ka, kb = [], []
    for f in mix:
        t = T[f]; o = s[f]; i = int(np.nonzero(o == (o.sum() == 1))[0][0]); a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; p, r = mid(a, b), mid(a, c); one, two = [(a, p, r)], [(p, b, c), (p, c, r)]
        (kb if o.sum() == 1 else ka).extend(one); (ka if o.sum() == 1 else kb).extend(two)
    if src:
        a, b, w = np.array([x[0] for x in src]), np.array([x[1] for x in src]), np.array([x[2] for x in src], 'f8')[:, None]
        for k in ex:
            v = q[k].astype('f8'); v = v if v.ndim > 1 else v[:, None]; m = v[a] * (1 - w) + v[b] * w
            if k == 'N': m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
            ex[k].append((m if q[k].ndim > 1 else m[:, 0]).astype(q[k].dtype))
    V = {k: np.concatenate(v) for k, v in ex.items()}; T1 = np.concatenate([keep, np.array(ka, 'i4').reshape(-1, 3)]); T2 = np.concatenate([move, np.array(kb, 'i4').reshape(-1, 3)])
    def pick(t):
        if not len(t): return None
        u, r = np.unique(t, return_inverse=True); return {**{k: v[u] for k, v in V.items()}, 'I': r.reshape(-1, 3).astype('i4')}
    return pick(T1), pick(T2)

BC = np.array([(i / 6, j / 6, 1 - (i + j) / 6) for i in range(7) for j in range(7 - i)])
def inside(X, Y, p):
    """расстояние до края многоугольника, внутри больше нуля"""
    p = np.array(p, 'f8'); D = np.full(X.shape, 9.); s = np.zeros(X.shape, bool)
    for a, c in zip(p, np.roll(p, -1, 0)):
        e = c - a; w = np.clip(((X - a[0]) * e[0] + (Y - a[1]) * e[1]) / max(e @ e, 1e-12), 0, 1); D = np.minimum(D, np.hypot(X - a[0] - e[0] * w, Y - a[1] - e[1] * w)); s ^= ((a[1] > Y) != (c[1] > Y)) & (X < (c[0] - a[0]) * (Y - a[1]) / (e[1] if e[1] else 1e-12) + a[0])
    return np.where(s, D, -D)

def fine(q, b, zm, sg, F, m=.035):
    """грани, через которые идёт линия реза, делятся пополам по длинной стороне: иначе линия проходит мимо их вершин"""
    for _ in range(12):
        T = q['I']; p = q['P'][T].astype('f8'); X = np.abs(p[:, :, 0]); on = (X.max(1) > b[0]) & (X.min(1) < b[1]) & (p[:, :, 1].max(1) > b[2]) & (p[:, :, 1].min(1) < b[3]) & ((p[:, :, 2] * sg).max(1) > zm)
        L = np.stack([np.linalg.norm(p[:, i] - p[:, (i + 1) % 3], axis=1) for i in range(3)], 1); k = L.argmax(1); on &= L.max(1) > m
        if not on.any(): break
        g = np.nonzero(on)[0]; w = np.einsum('ij,fjk->fik', BC, p[g]); h = F(w.reshape(-1, 3)).reshape(len(g), -1) > 0; on[g] = h.any(1) & ~h.all(1)
        if not on.any(): break
        f = np.nonzero(on)[0]; i = k[f]; a, c, e = T[f, i], T[f, (i + 1) % 3], T[f, (i + 2) % 3]; n = len(q['P']); w = n + np.arange(len(f)); o = {}
        for name, v in q.items():
            if name == 'I': continue
            x = (v[a].astype('f8') + v[c]) / 2
            if name == 'N': x /= np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-9)
            o[name] = np.concatenate([v, x.astype(v.dtype)])
        o['I'] = np.concatenate([T[~on], np.stack([a, w, e], 1), np.stack([w, c, e], 1)]).astype('i4'); q = o
    return q

def duct(P, L):
    log = []
    for o in L:
        if 'drop' in o:
            b = o['box']; n = 0
            for k in [k for k in P if re.match(r'L[012]_Z(' + o['drop'] + ')$', k)]:
                c = P[k]['P'][P[k]['I']].mean(1); c[:, 0] = np.abs(c[:, 0]); m = ((c > np.array(b[::2])) & (c < np.array(b[1::2]))).all(1) & (np.hypot(c[:, 1], c[:, 2]) > o.get('rmin', -1))
                if m.any():
                    n += int(m.sum()); r = sub(P[k], ~m)
                    if r is None: del P[k]
                    else: P[k] = r
            log.append(f'убрано {o["drop"]} {n} гр'); continue
        if 'mat' in o:
            b = o['box']; n = 0
            for k in [k for k in P if re.match(r'L[012]_Z(' + o['mat'] + ')$', k)]:
                c = P[k]['P'][P[k]['I']].mean(1); c[:, 0] = np.abs(c[:, 0]); m = ((c > np.array(b[::2])) & (c < np.array(b[1::2]))).all(1)
                if m.any(): n += int(m.sum()); r = sub(P[k], m); w = sub(P[k], ~m); add(P, re.sub('_[a-z0-9]+$', '_' + o['to'], k), r['P'], r['N'], r['I'], None if 'paint' in o['to'] else o.get('col', (.02, .02, .022))); P[k] = w
                if m.any() and P[k] is None: del P[k]
            log.append(f'{o["mat"]} -> {o["to"]} {n} гр'); continue
        if 'zone' in o:
            b = o['box']; n = 0
            for k in [k for k in P if re.match(r'L[012]_Z(' + o['of'] + ')$', k)]:
                c = P[k]['P'][P[k]['I']].mean(1); c[:, 0] = np.abs(c[:, 0]); m = ((c > np.array(b[::2])) & (c < np.array(b[1::2]))).all(1)
                if not m.any(): continue
                n += int(m.sum()); r = sub(P[k], m); w = sub(P[k], ~m); to = re.sub('_Z[a-z]*_', '_Z' + o['zone'] + '_', k); add(P, to, r['P'], r['N'], r['I'], o.get('col', (.02, .02, .022)))
                if 'col' in r: P[to]['col'][-len(r['P']):] = r['col']
                if w is None: del P[k]
                else: P[k] = w
            log.append(f'{o["of"]} в зону {o["zone"]} {n} гр'); continue
        if 'slide' in o:
            ks = [k for k in P if re.match(r'L[012]_Z(' + o['slide'] + ')_', k)]; V = np.concatenate([P[k]['P'] for k in ks]); e = .004; z0, x0 = V[:, 2].min() - .3, V[:, 0].min() - .1; H = cario.raster(P, [k for k in P if re.match(r'L0_Z[ht]?_paint', k)], ax=(0, 2, 1), sg=1, x0=x0, x1=V[:, 0].max() + .1, y0=z0, y1=V[:, 2].max() + .3, d=e, near=.2)[0]
            H = np.where(H < -5, np.median(H[H > -5]), H); H = nd.gaussian_filter(nd.grey_closing(nd.median_filter(H, 5), 55), 3); at = lambda x, z: nd.map_coordinates(H, [(z - z0) / e - .5, (x - x0) / e - .5], order=1, mode='nearest')
            for k in ks: v = P[k]['P'].copy(); h = at(v[:, 0], v[:, 2]); v[:, 2] += o['dz']; v[:, 1] += at(v[:, 0], v[:, 2]) - h; P[k] = {**P[k], 'P': v.astype('f4')}
            log.append(f'{o["slide"]} вдоль на {o["dz"]}'); continue
        if 'patch' in o:
            b = o['box']; n = 0; e = .005
            for s in (1, -1):
                q = P['L0_Z' + o['patch']]; v = q['P'][q['I']] * np.array([s, 1, 1]); f = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]) * s; A = np.linalg.norm(f, axis=1) + 1e-12; c = v.mean(1); m = ((c > np.array(b[::2])) & (c < np.array(b[1::2]))).all(1) & (f[:, 0] / A < -.8)
                C = np.concatenate([v[m].reshape(-1, 3)[:, 1:], np.ones((3 * m.sum(), 1))], 1); K = np.linalg.lstsq(C, v[m].reshape(-1, 3)[:, 0], rcond=None)[0]; Z = b[4], b[5]; H = cario.raster(P, ['L0_Z' + o['patch']], ax=(2, 1, 0), sg=s, x0=Z[0], x1=Z[1], y0=b[2], y1=b[3], d=e, near=b[0])[0]
                h, w = H.shape; y, z = np.mgrid[0:h + 1, 0:w + 1]; y = b[2] + y * e; z = Z[0] + z * e; X = K[0] * y + K[1] * z + K[2] + .0015; ok = H > (X[:-1, :-1] + .004); ok = nd.binary_erosion(ok, iterations=1, border_value=1); i, j = np.nonzero(ok); g = lambda a, c: a * (w + 1) + c
                T = np.concatenate([np.stack([g(i, j), g(i + 1, j), g(i, j + 1)], 1), np.stack([g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)], 1)]); V = np.stack([X * s, y, z], -1).reshape(-1, 3); u, r = np.unique(T, return_inverse=True); T = r.reshape(-1, 3); T = T if s > 0 else T[:, ::-1]; V = V[u]; N = np.array([-s, K[0] * s, K[1] * s]) / np.sqrt(1 + K[0] ** 2 + K[1] ** 2)
                f = np.cross(V[T[:1, 1]] - V[T[:1, 0]], V[T[:1, 2]] - V[T[:1, 0]])[0]; T = T if f @ N > 0 else T[:, ::-1]; n += add(P, 'L0_Z' + o['patch'], V, np.tile(N, (len(V), 1)), T, o.get('col'))
            log.append(f'заплатка {o["patch"]} {n} гр'); continue
        if 'copy' in o:
            a, b = o['copy']; y0, z0, z1 = o.get('dy', 0), *o.get('z', [1.7, 2.3])
            for k in [k for k in P if re.match(r'L\d_Z' + b + '_', k)]: del P[k]
            for k in [k for k in P if re.match(r'L\d_Z' + a + '_', k)]: q = {x: v.copy() for x, v in P[k].items()}; w = np.clip((q['P'][:, 2] - z0) / (z1 - z0), 0, 1); w = w * w * (3 - 2 * w); q['P'][:, 2] += o['dz'] * w; q['P'][:, 1] += y0; P[k.replace('_Z' + a + '_', '_Z' + b + '_')] = q
            log.append(f'{b} из {a}'); continue
        if 'raise' in o:
            n = 0; (y0, y1), (x0, x1), (z0, z1) = o['y'], o['x'], o['z']
            for k in [k for k in P if re.match(r'L[012]_Z(' + o['raise'] + ')$', k)]:
                v = P[k]['P'].copy(); w = np.clip((y1 - v[:, 1]) / (y1 - y0), 0, 1) * np.clip((np.abs(v[:, 0]) - x0) / (x1 - x0), 0, 1) * ((v[:, 2] > z0) & (v[:, 2] < z1)); v[:, 1] += o['dy'] * w; P[k] = {**P[k], 'P': v.astype('f4')}; n += int((w > 0).sum())
            log.append(f'поднято {o["raise"]} {n} точек'); continue
        if 'ao' in o:
            b = o['box']; n = 0
            for k in [k for k in P if re.match(r'L[012]_Z(' + o['ao'] + ')$', k) and 'ao' in P[k]]:
                v = np.abs(P[k]['P'] * [1, 0, 0]) + P[k]['P'] * [0, 1, 1]; m = ((v > np.array(b[::2])) & (v < np.array(b[1::2]))).all(1) & (P[k]['ao'] < o['min']) & (P[k]['N'][:, 1] > -.5); a = P[k]['ao'].copy(); a[m] = o['min']; P[k] = {**P[k], 'ao': a}; n += int(m.sum())
            log.append(f'пятна тени убраны {n} точек'); continue
        if 'sink' in o:
            n = 0; e = .005; b = o.get('box', [0, 1.2, 0, 1.2, -9, 9])
            for l in ('L0', 'L1', 'L2'):
                pk = [k for k in P if re.match(l + r'_Z[a-z]?_inner$', k) and k[4:5] == 'f']; bk = [k for k in P if re.match(l + r'_Z(?!k|sp|ty|dc|cl|in|f_)', k) and not re.search('_(glass|lens|lensr|lenso|inner)$', k)]
                if not pk or not bk: continue
                for sg in [-1] if o['sink'] == 'r' else [1] if o['sink'] == 'f' else [1, -1]:
                    H = cario.raster(P, bk, sg=sg, x0=-1.15, x1=1.15, y0=0., y1=1.3, d=e, near=.5)[0]; ok = H > -5; M = nd.minimum_filter(np.where(ok, H, 9.), 7); M = np.where(ok, M, 9.)
                    for k in pk:
                        v = P[k]['P'].copy(); i = np.clip(((v[:, 1]) / e).astype(int), 0, M.shape[0] - 1); j = np.clip(((v[:, 0] + 1.15) / e).astype(int), 0, M.shape[1] - 1); lim = M[i, j] - .012; z = v[:, 2] * sg; a = np.abs(v[:, 0]); m = (z > lim) & (z < lim + o.get('max', .35)) & (z > .9) & (a > b[0]) & (a < b[1]) & (v[:, 1] > b[2]) & (v[:, 1] < b[3]) & (v[:, 2] > b[4]) & (v[:, 2] < b[5])
                        if m.any(): v[m, 2] = (lim[m] * sg).astype('f4'); P[k] = {**P[k], 'P': v}; n += int(m.sum())
            log.append(f'заглушки спрятаны за кузов {n} точек'); continue
        if 'face' in o:
            b = o['box']; n = 0
            for l in o.get('lod', ['L0', 'L1']):
                for k in [k for k in P if re.match(l + r'_Z.*(' + o['face'] + ')$', k)]:
                    for s in (1, -1):
                        q = P[k]; t = q['P'][q['I']] * np.array([s, 1, 1]); c = t.mean(1); m = ((c > np.array(b[::2])) & (c < np.array(b[1::2]))).all(1)
                        if not m.any(): continue
                        F = cario.raster({k: dict(P=q['P'], I=q['I'][m])}, [k], ax=(2, 1, 0), sg=s, x0=b[4], x1=b[5], y0=b[2], y1=b[3], d=.002, near=b[0])[2]; g = np.nonzero(m)[0][np.unique(F[F >= 0])]; f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); g = g[f[g, 0] * s < -.05 * np.linalg.norm(f[g], axis=1)]
                        if not len(g): continue
                        z = np.zeros(len(t), bool); z[g] = 1; a = sub(q, z); w = sub(q, ~z); w = dict(w) if w is not None else None; a = dict(a); a['I'] = a['I'][:, ::-1].copy(); v = a['P']; f = np.zeros(v.shape); T = a['I']; r = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]]); np.add.at(f, T.reshape(-1), np.repeat(r, 3, 0)); a['N'] = np.where(((a['N'] * f).sum(1) < 0)[:, None], -a['N'], a['N']).astype(a['N'].dtype)
                        n += len(g); P[k] = a if w is None else {x: np.concatenate([w[x], a[x] + (len(w['P']) if x == 'I' else 0)]) for x in w}
            log.append(f'лицом наружу {o["face"]} {n} гр'); continue
        if 'fill' in o:
            b = o['box']; n = 0; e = o.get('e', .004); pl = o.get('poly') or [(b[4], b[2]), (b[5], b[2]), (b[5], b[3]), (b[4], b[3])]
            for l in o.get('lod', ['L0']):
                for s in (1, -1):
                    def dep(ks, all=0):
                        Q = {}
                        for k in ks:
                            t = P[k]['P'][P[k]['I']] * np.array([s, 1, 1]); m = ((t[:, :, 0].max(1) > b[0]) if all else (t[:, :, 0].min(1) > b[0]) & (t[:, :, 0].max(1) < b[1])) & (t[:, :, 1].max(1) > b[2]) & (t[:, :, 1].min(1) < b[3]) & (t[:, :, 2].max(1) > b[4]) & (t[:, :, 2].min(1) < b[5])
                            if m.any(): Q[k] = dict(P=P[k]['P'], I=P[k]['I'][m])
                        return cario.raster(Q, list(Q), ax=(2, 1, 0), sg=s, x0=b[4], x1=b[5], y0=b[2], y1=b[3], d=e, near=b[0]) + (list(Q),)
                    k = l + '_Z' + o['fill']
                    if k not in P: continue
                    if o.get('cut'):
                        v = P[k]['P'].astype('f8'); c = np.where((v[:, 0] * s > b[0]) & (v[:, 0] * s < b[1]), inside(v[:, 2], v[:, 1], pl), -9.); A, B = cut(P[k], c)
                        if A is not None and B is not None: P[k] = A
                    H = dep([l + '_Z' + o.get('like', o['fill'])])[0]; have = H > -5; h, w = H.shape; y, z = np.mgrid[0:h, 0:w]; reg = inside(b[4] + (z + .5) * e, b[2] + (y + .5) * e, pl) > 0
                    if 'bad' in o: D, W, _, nm = dep([k for k in P if k.startswith(l + '_Z') and not re.match(r'L._Z(k|sp|ty|dc|cl)', k)], 1); bad = np.array([bool(re.search(o['bad'], k)) for k in nm] + [True]); hole = nd.binary_dilation(bad[W] & reg, iterations=1)
                    else: hole = reg if o.get('cut') else nd.binary_dilation(~have & reg, iterations=1)
                    if not hole.any() or not have.any(): continue
                    Z = H[tuple(nd.distance_transform_edt(~have, return_distances=False, return_indices=True))]; S = Z
                    rp = np.clip(nd.distance_transform_edt(~have) * e / .04, 0, 1) if o.get('fit') else np.ones(H.shape)
                    if o.get('fit'): y, z = np.mgrid[0:h, 0:w] * e; F = np.stack([np.ones_like(y), y, z, y * z, z * z, y * y][:o['fit']], -1); K = np.linalg.lstsq(F[have], H[have], rcond=None)[0]; Z = S = F @ K; have = np.ones_like(have)
                    for _ in range(0 if o.get('fit') else 150): S = np.where(have, Z, nd.gaussian_filter(S, 2, mode='nearest'))
                    S = S - o.get('t', .0015) * rp
                    if 'bad' in o: S = np.where(bad[W] & (W >= 0), np.maximum(S, D + .004), S)
                    y, z = np.mgrid[0:h + 1, 0:w + 1]; X = nd.map_coordinates(nd.gaussian_filter(S, 1), [y - .5, z - .5], order=1, mode='nearest'); gy, gz = np.gradient(X, e); N = np.stack([np.ones_like(X) * s, -gy, -gz], -1); N /= np.linalg.norm(N, axis=2, keepdims=True); i, j = np.nonzero(hole); g = lambda a, c: a * (w + 1) + c
                    T = np.concatenate([np.stack([g(i, j), g(i + 1, j), g(i, j + 1)], 1), np.stack([g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)], 1)]); V = np.stack([X * s, b[2] + y * e, b[4] + z * e], -1).reshape(-1, 3); u, r = np.unique(T, return_inverse=True); T = r.reshape(-1, 3); V = V[u]; N = N.reshape(-1, 3)[u]
                    f = np.cross(V[T[:1, 1]] - V[T[:1, 0]], V[T[:1, 2]] - V[T[:1, 0]])[0]; T = T if f[0] * s > 0 else T[:, ::-1]; n += add(P, k, V, N, T, o.get('col'))
            log.append(f'закрыто {o["fill"]} {n} гр'); continue
        if 'lift' in o:
            b = o['box']; n = 0
            for k in [k for k in P if re.match(r'L[012]_Z(' + o['lift'] + ')$', k)]:
                V = P[k]['P'].copy(); c = np.abs(V * [1, 0, 0]) + V * [0, 1, 1]; m = ((c > np.array(b[::2])) & (c < np.array(b[1::2]))).all(1) & (V[:, 1] < o['y']); V[m, 1] = o['y']; n += int(m.sum()); P[k] = {**P[k], 'P': V}
            log.append(f'поднято {o["lift"]} {n} точек'); continue
        if 'flat' in o:
            for k in [k for k in P if re.match(r'L[012]_Z(' + o['flat'] + ')$', k)]:
                q = P[k]; T = q['I'].reshape(-1); v = q['P'][q['I']]; f = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]); f /= np.maximum(np.linalg.norm(f, axis=1, keepdims=True), 1e-9)
                P[k] = {**{a: c[T] for a, c in q.items() if a != 'I'}, 'N': np.repeat(f, 3, 0).astype(q['N'].dtype), 'I': np.arange(len(T)).reshape(-1, 3).astype(q['I'].dtype)}
            log.append('плоские ' + o['flat']); continue
        if 'move' in o:
            b = o['box']; n = 0; by = np.array(o['by'], 'f4')
            for k in [k for k in P if re.match(r'L[012]_Z(' + o['move'] + ')$', k)]:
                q = P[k]; pc = pieces(q); V = q['P'].copy()
                for i in np.unique(pc):
                    u = np.unique(q['I'][pc == i]); v = q['P'][u].copy(); s = 1 if v[:, 0].mean() > 0 else -1; v[:, 0] *= s
                    if (v.min(0) >= b[::2]).all() and (v.max(0) <= b[1::2]).all(): V[u] = q['P'][u] + by * [s, 1, 1]; n += len(u)
                P[k] = {**q, 'P': V.astype('f4')}
            log.append(f'сдвинуто {o["move"]} {n} точек'); continue
        if 'arch' in o:
            z0, R = o['arch']; t = o.get('t', .012); w = o.get('w', .06); a0, a1 = np.radians(o.get('a', [-15, 195])); ms = o.get('m', ['paint1', 'paint2']); to = o.get('to', 'trim'); n = 0; xm = o.get('xmin', .6); TH = np.linspace(-np.pi / 2, 1.5 * np.pi, 721); XO = {}
            for s in (1, -1):
                Q = {}
                for k in P:
                    if not re.match(r'L0_Z[a-z]?_(' + '|'.join(ms) + ')$', k): continue
                    p = P[k]['P'][P[k]['I']]; m = ((p[:, :, 0] * s).max(1) > xm) & (np.hypot(p[:, :, 2] - z0, p[:, :, 1] - R).min(1) < R + w + .06)
                    if m.any(): Q[k] = dict(P=P[k]['P'], I=P[k]['I'][m])
                e = .002; x0, y0 = z0 - .65, -.1; H = cario.raster(Q, list(Q), ax=(2, 1, 0), sg=s, x0=x0, x1=z0 + .65, y0=y0, y1=1.2, d=e, near=xm)[0]; rr = np.arange(R * .97, R + w + .03, .002)
                v = nd.map_coordinates(H, [((R + np.outer(np.sin(TH), rr)) - y0) / e - .5, ((z0 + np.outer(np.cos(TH), rr)) - x0) / e - .5], order=0, cval=-9.); v = np.where(v < -5, np.nan, v)
                with np.errstate(all='ignore'): import warnings; warnings.simplefilter('ignore'); q = np.nanmax(v, 1)
                ok = ~np.isnan(q); XO[s] = nd.gaussian_filter1d(nd.median_filter(np.interp(TH, TH[ok], q[ok]), 9), 4)
            for k in [k for k in P if re.match(r'L[012]_Z[a-z]?_(' + '|'.join(ms) + ')$', k)]:
                def F(v):
                    dz, dy, X = v[:, 2] - z0, v[:, 1] - R, np.abs(v[:, 0]); th = np.arctan2(dy, dz); th = np.where(th < -np.pi / 2, th + 2 * np.pi, th); r = np.hypot(dz, dy); xo = np.where(v[:, 0] > 0, np.interp(th, TH, XO[1]), np.interp(th, TH, XO[-1]))
                    return np.minimum(xo - X - t, o.get('k', .5) * np.minimum.reduce([R + w - r, (th - a0) * R, (a1 - th) * R, X - xm]))
                q = P[k]; T = q['I']; p = q['P'][T]; near = ((np.abs(p[:, :, 0])).max(1) > xm) & (np.hypot(p[:, :, 2] - z0, p[:, :, 1] - R).min(1) < R + w + .02)
                if not near.any(): continue
                A, B = cut(q, np.where(np.isin(np.arange(len(q['P'])), np.unique(T[near])), F(q['P'].astype('f8')), -1.))
                if B is None: continue
                n += len(B['I']); P[k] = A
                if A is None: del P[k]
                add(P, re.sub('_[a-z0-9]+$', '_' + to, k), B['P'], B['N'], B['I'], o.get('col', (.02, .02, .022)))
            log.append(f'арка {z0}: в {to} {n} гр'); continue
        if 'plate' in o:
            x0, x1, y0, y1, z = o['plate']; sg = -1 if o.get('side') == 'r' else 1; V = np.array([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], 'f8'); T = np.array([(0, 1, 2), (0, 2, 3)]) if sg > 0 else np.array([(0, 2, 1), (0, 3, 2)]); N = np.tile([0., 0, sg], (4, 1))
            if 'bow' in o: xs = np.linspace(x0, x1, 25); n = len(xs); g = lambda y: np.stack([xs, np.full(n, y), z + o['bow'] * xs * xs + o.get('tilt', 0) * (y - y0)], 1); V = np.concatenate([g(y0), g(y1)]); i = np.arange(n - 1); T = np.concatenate([np.stack([i, i + 1, i + n + 1], 1), np.stack([i, i + n + 1, i + n], 1)]); T = T if sg > 0 else T[:, ::-1]; N = np.tile([0., 0, sg], (2 * n, 1))
            for l in ('L0', 'L1'):
                for m in (1, -1) if x0 > 0 else (1,): add(P, f'{l}_Z_{o.get("to", "inner")}', V * [m, 1, 1], N, T if m > 0 else T[:, ::-1], (.01, .01, .012))
            log.append('стенка'); continue
        b, t, r, sg, ms, to = o['box'], o.get('t', .012), o.get('r', .09), -1 if o.get('side') == 'r' else 1, o.get('m', ['paint1']), o.get('to', 'trim'); at = rim(P, o.get('ref', ms), sg, b, r, o.get('lip', 0)); zm = o.get('zmin', 1.4); n = 0
        for k in [k for k in P if re.match(r'L[012]_Z[a-z]?_(' + '|'.join(ms) + ')$', k)]:
            def F(v): X = np.abs(v[:, 0]); return np.minimum(inside(X, v[:, 1], o['poly']) if 'poly' in o else 9., np.minimum(at(X, v[:, 1]) - v[:, 2] * sg - t, np.minimum.reduce([X - b[0] if b[0] > 0 else X + 1, b[1] - X, v[:, 1] - b[2], b[3] - v[:, 1], v[:, 2] * sg - zm]) * .5)) # вне рамки и далеко в кузове краску не трогаем
            q = fine(P[k], b, zm, sg, F); A, B = cut(q, F(q['P'].astype('f8')))
            if B is None: continue
            n += len(B['I']); P[k] = A
            if A is None: del P[k]
            add(P, re.sub('_[a-z0-9]+$', '_' + to, k), B['P'], B['N'], B['I'], o.get('col', (.02, .02, .022)))
        log.append(f'{o["box"]}: в {to} {n} гр')
    return '; '.join(log)
if __name__ == '__main__':
    for i in sys.argv[1:]:
        P, info, im = cario.load(i); s = duct(P, json.load(open(f'{HERE}/duct/{i}.json', encoding='utf8'))); f = cario.path(i)
        if len(i) > 1 and os.path.exists(f): os.remove(f)
        cario.save(i, P, info, im); print(i, s, flush=True)
