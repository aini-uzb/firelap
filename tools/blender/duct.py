"""Стенки воздухозаборников чёрные, а край краски ровный: крашеная поверхность глубже кромки проёма режется по линии «t метров от кромки» и уходит в чёрный пластик.
Раньше решётка пересекала крашеную стенку, и по краю шли белые клочья.
python tools/blender/duct.py код [код…]   записи tools/blender/duct/<код>.json: [{"box":[x0,x1,y0,y1], "t":0.012, "r":0.09, "side":"f", "m":["paint1"], "to":"trim", "zmin":1.4, "lip":1}, …]
box по модулю x и по высоте; r половина самого широкого проёма; side f нос, r корма; zmin не глубже этого места по длине; poly: проём точнее рамки, точки (x, y); lip: t считается от передней кромки губы, а не от краёв проёма
{"drop":"f_inner","box":[x0,x1,y0,y1,z0,z1]} убрать грани с серединой в коробке (часть имени после Z; rmin только дальше этого радиуса от оси колеса); {"plate":[x0,x1,y0,y1,z],"side":"r","to":"inner"} чёрная стенка в глубине: закрывает просвет
{"move":"_mirror","box":[x0,x1,y0,y1,z0,z1],"by":[x,y,z]} сдвинуть отдельные куски, целиком лежащие в коробке (x наружу), метры
{"arch":[z,R], "a":[0,180], "t":0.012, "w":0.06} загнутая внутрь крашеная кромка арки: всё, что глубже края крыла на t, чёрное (зубцы пропадают); z, R ось и радиус колеса, a углы от носа через верх
{"mat":"b_gloss","box":[x0,x1,y0,y1,z0,z1],"to":"carbon"} другой материал граням с серединой в коробке; {"flat":"u_inner"} плоские нормали: у гнутого листа пропадают ложные блики"""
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
                if m.any(): n += int(m.sum()); r = sub(P[k], m); w = sub(P[k], ~m); add(P, re.sub('_[a-z0-9]+$', '_' + o['to'], k), r['P'], r['N'], r['I'], o.get('col', (.02, .02, .022))); P[k] = w
                if m.any() and P[k] is None: del P[k]
            log.append(f'{o["mat"]} -> {o["to"]} {n} гр'); continue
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
                    return np.minimum(xo - X - t, .5 * np.minimum.reduce([R + w - r, (th - a0) * R, (a1 - th) * R, X - xm]))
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
