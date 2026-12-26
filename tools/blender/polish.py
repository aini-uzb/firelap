"""Доводка готовых машин после сборки: решётки, краска, лишнее. Обычный Python, Blender не нужен.
python tools/blender/polish.py <код…|all> [out=папка]   записи в polish.json, исходная сборка хранится в out/raw/<код>.glb (кладёт blink.py build)
Что делается само у всех: за каждой решёткой ставится чёрная подложка по её форме, всё, что светилось сквозь ячейки, становится чёрным,
а блестящая проволока сетки матовой: хром толщиной в полпикселя при повороте машины мерцал."""
import sys, os, re, json, shutil
import numpy as np
from scipy import ndimage as nd
D = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, D)
import cario
from cario import load, save, sub, move, raster, join, tris, mid, area, pieces
RAW = f'{D}/out/raw'
CFG = json.load(open(f'{D}/polish.json', encoding='utf8')) if os.path.exists(f'{D}/polish.json') else {}
d = .0025
Y1 = 1.45
SIDE = dict(t='сверху', f='спереди', r='сзади', l='слева', p='справа')
LMP = re.compile(r'_(lens|lensr|lenso|head|brake|signal)$')


def outer(P, l=0): return [k for k in P if k.startswith(f'L{l}_Z') and not k.startswith(f'L{l}_Zk') and not re.match(r'L\d_Z(in|st|y|sp\d|ty\d?|dc\d|cl\d)_', k) and not k.endswith(('_glass', '_lens'))]


class View:
    """вид на машину по оси: f спереди, r сзади, l слева (x больше), p справа. u вправо по картинке, v вверх, глубина w растёт к глазу"""
    def __init__(s, P, info, side='f', d=d, l=0):
        s.P, s.side, s.N, s.d = P, side, outer(P, l), d
        s.ax = (0, 2, 1) if side == 't' else (0, 1, 2) if side in 'fr' else (2, 1, 0)
        s.sg = 1 if side in 'flt' else -1
        s.u0, s.u1 = (-1.15, 1.15) if side in 'frt' else (info['L'][1] - .05, info['L'][0] + .05)
        s.v0, s.v1 = (info['L'][1] - .05, info['L'][0] + .05) if side == 't' else (0, Y1)
        s.L = {'f': info['L'][0], 'r': -info['L'][1], 't': info['H']}.get(side) or max(P[k]['P'][:, 0].max() for k in s.N if '_paint1' in k)
        s.back = 1.2 if side == 't' else .75 if side in 'fr' else .4
        s.hub = info['hubs'][0][1], info['hubs'][2][1]
        s.Z, s.A, s.F = s.cast(s.N)
        q = [k for k in P if k.startswith('L0_Z') and LMP.search(k)]
        s.lamp = s.cast(q)[0] if q else s.Z * 0 - 9
        s.pc, s.gone, s.wires, s.mv, s.add = {}, {}, {}, [], []
    def cast(s, N): return raster(s.P, N, ax=s.ax, sg=s.sg, x0=s.u0, x1=s.u1, y0=s.v0, y1=s.v1, d=s.d, near=s.L - s.back - .45)
    def px(s, p):
        """точки машины -> строка, столбец, глубина"""
        return ((p[..., s.ax[1]] - s.v0) / s.d).astype(int).clip(0, s.Z.shape[0] - 1), ((p[..., s.ax[0]] - s.u0) / s.d).astype(int).clip(0, s.Z.shape[1] - 1), p[..., s.ax[2]] * s.sg
    def pt(s, u, v, w):
        p = np.zeros(np.broadcast(u, v, w).shape + (3,)); p[..., s.ax[0]] = u; p[..., s.ax[1]] = v; p[..., s.ax[2]] = w * s.sg
        return p
    @property
    def flip(s): return (s.sg < 0) ^ (s.side in 'lpt')


def big(v, r): return int(round(v / d)) | 1
def disk(r): n = int(round(r / d)); y, x = np.mgrid[-n:n + 1, -n:n + 1]; return x * x + y * y <= n * n + 1
def grow(m, r): return nd.distance_transform_edt(~m) * d <= r if m.any() else m
def shrink(m, r): return nd.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1] * d > r


def lattices(V, cell=.05, deep=.010):
    """где проволока и планки стоят перед провалом: [(область, дырки, передняя поверхность сетки)]"""
    c = nd.grey_closing(V.Z, size=(big(cell, 0),) * 2)
    lamp = grow((V.lamp > c - .06) & (V.lamp > -5), .012)
    if V.side in 'lp': # сбоку интересны только воздухозаборники между колёсами и за задним
        j = V.u0 + (np.arange(c.shape[1]) + .5) * V.d; lamp = lamp | (np.abs(j - V.hub[0]) < .42)[None] | (np.abs(j - V.hub[1]) < .42)[None] | (j > V.hub[0])[None]
    h = (c - V.Z > deep) & (c > V.L - V.back) & ~lamp
    r = shrink(grow(h, .018), .018)
    r = grow(shrink(r, .018), .018) & ~lamp
    l, n = nd.label(r)
    out = []
    for i, s in enumerate(nd.find_objects(l), 1):
        m = l[s] == i
        a = m.sum() * d * d
        f = (m & h[s]).sum() / m.sum()
        if a < .004 or f < .25 or f > .93: continue
        m = l == i
        t, q = nd.label(m[s] & h[s])
        if (np.bincount(t.ravel())[1:] * d * d > 2e-5).sum() < 5: continue # ячеек меньше пяти: щель, труба или номер
        out.append((m, m & h, c))
    return out


def smooth_in(Z, m, s):
    """размытие глубины только внутри области: края не тянет к соседям"""
    w = nd.gaussian_filter(m.astype('f8'), s / d)
    return nd.gaussian_filter(np.where(m, Z, 0), s / d) / np.maximum(w, 1e-6)


def sheet(V, m, Zs, step=.01, ao=.12):
    """лист по области m на глубине Zs, лицом к глазу"""
    k = int(round(step / d))
    ii, jj = np.arange(0, m.shape[0], k), np.arange(0, m.shape[1], k)
    M = m[np.ix_(ii, jj)]
    n = np.full(M.shape, -1)
    n[M] = np.arange(M.sum())
    y, x = np.nonzero(M)
    p = V.pt(V.u0 + (jj[x] + .5) * d, V.v0 + (ii[y] + .5) * d, Zs[ii[y], jj[x]])
    a, b, c, e = n[:-1, :-1], n[:-1, 1:], n[1:, 1:], n[1:, :-1]
    T = []
    for u in ((a, b, c), (a, c, e), (a, b, e), (b, c, e)):
        ok = (u[0] >= 0) & (u[1] >= 0) & (u[2] >= 0)
        if u[0] is a and u[1] is b and u[2] is e: ok &= c < 0
        if u[0] is b: ok &= a < 0
        T.append(np.stack([v[ok] for v in u], 1))
    T = np.concatenate(T)
    if not len(T): return None
    if V.flip: T = T[:, ::-1]
    u, r = np.unique(T, return_inverse=True)
    N = np.zeros((len(u), 3), 'f4'); N[:, V.ax[2]] = V.sg
    return dict(P=p[u].astype('f4'), N=N, I=r.reshape(-1, 3).astype('i4'), ao=np.full(len(u), ao, 'f4'))


def pan(k): return re.match(r'L\d_Z([a-z]*)_', k)[1]
def col(P, k, f):
    q = P[k]
    return q['col'][q['I'][f]].mean(1) if 'col' in q else np.zeros((len(f), 3)) + .03


def grilles(P, info, V, o, log):
    """подложка, чернота за ячейками и матовая проволока"""
    R = lattices(V, o.get('cell', .05), o.get('deep', .010))
    for m, h, c in R:
        # проволока: куски, которые видны на перемычках
        w = m & ~h & (c - V.Z < .006)
        th = [.012]
        wires = {}
        for n in np.unique(V.A[w]):
            if n < 0: continue
            k = V.N[n]; q = P[k]
            c_ = V.pc.setdefault(k, pieces(q))
            f, cnt = np.unique(V.F[w & (V.A == n)], return_counts=True)
            pc, r = np.unique(c_[f], return_inverse=True)
            px = np.bincount(r.ravel(), cnt)
            for j, g in zip(pc, px):
                if g < 12: continue
                fm = c_ == j
                v = q['P'][np.unique(q['I'][fm])]
                iy, ix, vz = V.px(v)
                ins = m[iy, ix]
                if ins.mean() < .55: continue # это кузов или рамка, а не сетка
                wires[(k, j)] = fm
                dz = c[iy, ix][ins] - vz[ins]
                th.append(float(np.percentile(dz, 92)))
        nf = sum(int(q.sum()) for q in wires.values())
        if nf < 60: continue # одна канавка, а не решётка
        # подложка живёт только возле самой сетки: соседние канавки её не касаются
        wp = np.zeros(m.shape, bool)
        for n in np.unique(V.A[w]):
            k = V.N[n]
            js = [j for a, j in wires if a == k]
            if js: g = w & (V.A == n); wp[g] = np.isin(V.pc[k][V.F[g]], js)
        m = nd.binary_fill_holes(m & grow(wp, o.get('cell', .05) * .6)); h = h & m
        t = float(np.clip(max(th), .012, o.get('thick', .05)))
        zs = smooth_in(c, m, .02) - t - .006
        big_ = grow(m, .012) & (V.Z > -5)
        zs = np.where(m, zs, smooth_in(c, m, .02) - t - .006)
        ok = big_ & (m | (nd.minimum_filter(V.Z, 9) > zs + .004))
        nm = np.bincount(np.maximum(V.A[w], 0)).argmax() if w.any() else 0
        p = pan(V.N[nm]) if w.any() else ''
        # то, что видно в ячейках ближе подложки, гасим
        dark = 0
        see = h & (V.Z > zs)
        for n in np.unique(V.A[see]):
            k = V.N[n]
            if n < 0 or k.endswith(('_inner', '_gap')) or LMP.search(k): continue
            f, cnt = np.unique(V.F[see & (V.A == n)], return_counts=True)
            tot = np.bincount(V.F[V.A == n], minlength=len(P[k]['I']))
            f = f[cnt > .9 * tot[f]]
            v = P[k]['P'][P[k]['I'][f]]
            iy, ix, _ = V.px(v)
            f = f[m[iy, ix].all(1)]
            c_ = V.pc.setdefault(k, pieces(P[k]))
            f = np.array([x for x in f if (k, c_[x]) not in wires], int)
            if '_paint' in k and len(f): # окрашенная стенка проёма: гасится только кусок, который весь за сеткой
                C = tris(P[k]).astype('f8').mean(1)[:, None]; iy, ix, _ = V.px(C); I = np.bincount(c_, m[iy, ix].ravel()) / np.bincount(c_); f = f[I[c_[f]] > .9]
            if len(f): V.gone.setdefault(k, []).append(f); dark += len(f)
        V.wires.update(wires)
        s = sheet(V, ok, zs)
        if s is None: continue
        V.add.append((f'L0_Z{p}_inner', s))
        V.add.append((f'L1_Z{p}_inner', sheet(V, ok, zs, .025)))
        y, x = np.nonzero(m)
        log.append(f'  решётка {SIDE[V.side]} {"xz"[V.side in "lp"]} {V.u0 + x.min() * d:.2f}…{V.u0 + x.max() * d:.2f} y {y.min() * d:.2f}…{y.max() * d:.2f}: проволоки {sum(int(f.sum()) for f in wires.values())} граней в {len(wires)} кусках, толщина {t * 100:.1f} см, погашено {dark}')


def satin(P, V, o):
    """проволока сеток: без зеркального блеска"""
    by = {}
    for (k, j), f in V.wires.items(): by[k] = by.get(k, np.zeros(len(f), bool)) | f
    n = 0
    for k, f in by.items():
        t = k.split('_')[-1]
        w = o.get('wire')
        if t in ('chrome', 'mirror', 'metal'):
            if w is None: continue # хромовые планки, кольца и звёзды остаются хромом
            V.mv.append((k, f, re.sub(r'_[a-z0-9]+$', '_' + o.get('wiremat', 'trim'), k), np.array(w))); n += f.sum()
        elif t in ('gloss', 'carbon', 'trim', 'accent'):
            c = col(P, k, np.arange(len(P[k]['I'])))[f].mean(0)
            if w is None and (t == 'accent' or c.max() - c.min() > .05 or c.max() > .3): continue # цветной значок
            V.mv.append((k, f, re.sub(r'_[a-z0-9]+$', '_trim', k), np.array(w) if w is not None else np.clip(c, .022, .07))); n += f.sum()
    return int(n)


def apply(P, V):
    """все перестановки граней разом: номера граней считались до них"""
    D_, new = {}, list(V.add)
    for k, L in V.gone.items():
        f = np.zeros(len(P[k]['I']), bool); f[np.concatenate(L)] = 1
        D_.setdefault(k, []).append((f, re.sub(r'_[a-z0-9]+$', '_inner', k), None))
    for k, f, b, c in V.mv: D_.setdefault(k, []).append((f, b, c))
    for k, L in D_.items():
        q = P[k]; left = np.ones(len(q['I']), bool)
        for f, b, c in L:
            f = f & left; left &= ~f
            if f.any(): new.append((b, dress(sub(q, f), b, c)))
        P[k] = sub(q, left)
        if P[k] is None: del P[k]
    for k, s in new: put(P, k, s)


def dress(w, b, c=None):
    """кусок в другом материале: свой цвет остаётся только у пластика, лака, хрома и металла"""
    w = dict(w)
    if re.search(r'_(trim|gloss|chrome|accent|metal)$', b):
        if c is not None or 'col' not in w: w['col'] = np.tile(np.array(c if c is not None else (.02, .02, .022), 'f4'), (len(w['P']), 1))
    else: w.pop('col', None)
    if not re.search(r'_texe?$', b): w.pop('uv', None)
    return w


def put(P, k, s):
    if s is None: return
    s = dress(s, k)
    if k in P:
        for u, v in ((P[k], s), (s, P[k])):
            if 'col' in u and 'col' not in v: v['col'] = np.full((len(v['P']), 3), .02, 'f4')
            if 'uv' in u and 'uv' not in v: v['uv'] = np.full((len(v['P']), 2), .001, 'f4') # белый угол картинки: чистая краска
        P[k] = join(P[k], s)
    else: P[k] = s


def polish(i, src=None, dst=None):
    log = [i]
    f = f'{RAW}/{i}.glb'
    if len(i) > 1 and not src:
        os.makedirs(RAW, exist_ok=True)
        if not os.path.exists(f): shutil.copyfile(cario.path(i), f)
        src = f
    if len(i) == 1 and not src:
        src = i; f = f'{RAW}/cars.json'
        os.makedirs(RAW, exist_ok=True)
        if not os.path.exists(f): shutil.copyfile(f'{cario.G}/assets/cars.json', f)
    P, info, im = load(src, f if len(i) == 1 else None)
    o = CFG.get(i, {})
    unflip(P, info, log)
    for op in o.get('do', []): OPS[op[0]](P, info, log, **op[1])
    for sd in 'frlp':
        if sd in o.get('nogr', ''): continue
        V = View(P, info, sd)
        grilles(P, info, V, o, log)
        n = satin(P, V, o)
        apply(P, V)
        if n: log.append(f'  матовая проволока: {n} граней')
    if len(i) > 1: liner(P, info, o.get('sill', 0))
    for op in o.get('after', []): OPS[op[0]](P, info, log, **op[1])
    if len(i) > 1: patchy(P, info, log); shards(P, info, log); bury(P, info, log)
    if 'skin' in o: im = skin(P, info, im, o['skin'], log)
    save(dst or i, P, info, im)
    t = lambda l: sum(len(q['I']) for k, q in P.items() if k.startswith(f'L{l}_') and '_Zk' not in k)
    log.append(f'  граней {t(0)} / {t(1)} / {t(2)}')
    return '\n'.join(log)


def liner(P, info, sill=0):
    """подкрылки и чёрные заслонки не торчат ниже кузова: раньше их острые углы висели шипами у колёс. Снаружи равняются по кромке порога и бампера, внутри по днищу"""
    h1, h0 = info['hubs'][0][1], info['hubs'][2][1]; z0, z1 = info['L'][1] - .1, info['L'][0] + .1
    n = int((z1 - z0) / .05) + 1; z = z0 + (np.arange(n) + .5) * .05; ok0 = np.ones(n, bool); M = []; xo = min(abs(info['hubs'][0][0]), abs(info['hubs'][2][0])) - .16
    for h, r in ((h1, info['RA'][0]), (h0, info['RA'][1])): ok0 &= np.abs(z - h) > r + .03
    for lo in (0, xo):
        m = np.full(n, 9.)
        for k, q in P.items():
            if k.startswith('L0_Z') and not re.match(r'L0_Z(f|k|y|w|st|in|sp\d|ty\d?|dc\d|cl\d)', k) and not re.search('_(glass|inner)$', k):
                v = q['P'][np.unique(q['I'])]; v = v[np.abs(v[:, 0]) >= lo]; np.minimum.at(m, ((v[:, 2] - z0) / .05).astype(int).clip(0, n - 1), v[:, 1])
        ok = ok0 & (m < 1.0); M.append(np.maximum(np.interp(z, z[ok], m[ok]) + (.012 if lo else .006), sill))
    for k in P:
        f = re.match(r'L\d_Zf_', k)
        if f or re.match(r'L\d_Z[a-hj-vx-z]?_inner$', k):
            q = P[k]['P']; j = ((q[:, 2] - z0) / .05).astype(int).clip(0, n - 1); w = np.abs(q[:, 0]) >= xo - .2; y = np.where(w, np.maximum(M[1][j], M[0][j]), M[0][j])
            if not f: y = np.where(w & np.any([np.abs(q[:, 2] - h) < r + .22 for h, r in ((h1, info['RA'][0]), (h0, info['RA'][1]))], 0), y, -9)
            Y = np.maximum(q[:, 1], y); Z = q[:, 2].astype('f8'); up = Y > q[:, 1] + 1e-5
            for h, r in ((h1, info['RA'][0]), (h0, info['RA'][1])): # поднятый угол скользит по дуге арки, а не въезжает в шину
                g = up & (np.abs(Z - h) < r + .3); r0 = np.maximum(np.hypot(q[g, 1] - r, Z[g] - h), r + .085); Z[g] = h + np.sign(Z[g] - h) * np.maximum(np.abs(Z[g] - h), np.sqrt(np.maximum(r0 ** 2 - (Y[g] - r) ** 2, 0)))
            P[k] = {**P[k], 'P': np.stack([q[:, 0], Y, Z], 1).astype('f4')}


def patchy(P, info, log):
    """чёрные заплатки посреди краски: наружная грань лежит вровень с кузовом, но при сборке попала в изнанку. Возвращаем ей краску и гладкий свет соседей"""
    from scipy.spatial import cKDTree
    tot = 0
    for l in (0, 1):
        for sd in 'tlp':
            W = {k: P.pop(k) for k in list(P) if re.search('_Zw_|_Zin_|_Zk', k)}; V = View(P, info, sd, l=l); P.update(W); N = V.N
            inn = [j for j, k in enumerate(N) if k.endswith('_inner')]; pa = [j for j, k in enumerate(N) if k.endswith('_paint1')]; gl = [j for j, k in enumerate(N) if k.endswith('_glass')]
            B, M = np.isin(V.A, inn), np.isin(V.A, pa); L, n = nd.label(B)
            if not n or not pa: continue
            G = V.cast([k for k in P if k.startswith(f'L{l}_Z') and k.endswith('_glass') and '_Zk' not in k])[0] > V.Z if l == 0 else np.zeros_like(M); ok = np.zeros(n + 1, bool)
            for q, (sl, sz) in enumerate(zip(nd.find_objects(L), np.bincount(L.ravel(), minlength=n + 1)[1:]), 1):
                if sz < 3 or sz > 2400: continue
                t = tuple(slice(max(a.start - 8, 0), a.stop + 8) for a in sl); m = L[t] == q; r = nd.binary_dilation(m, iterations=2) & ~m; a = (M[t] & r).sum() / r.sum(); g = (G[t] & r & ~M[t]).sum() / r.sum()
                if a < .75 and not (a > .4 and a + g > .85): continue
                i = nd.distance_transform_edt(~M[t], return_distances=False, return_indices=True); ok[q] = np.median(np.abs(V.Z[t] - V.Z[t][i[0], i[1]])[m]) < .0035
            ok = ok[L]
            if not ok.any(): continue
            T = cKDTree(np.concatenate([P[N[j]]['P'] for j in pa])); Nn = np.concatenate([P[N[j]]['N'] for j in pa])
            for j in inn:
                m = V.A == j; k = N[j]; q = P[k]; f = np.bincount(V.F[m & ok], minlength=len(q['I'])) > .5 * np.maximum(np.bincount(V.F[m], minlength=len(q['I'])), 1)
                if not f.any(): continue
                w = sub(q, f); r = sub(q, ~f); e, i = T.query(w['P'], k=4); nn = (Nn[i] / np.maximum(e, 1e-4)[..., None]).sum(1); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); w['N'] = nn.astype('f4')
                I = w['I']; c = np.cross(w['P'][I[:, 1]] - w['P'][I[:, 0]], w['P'][I[:, 2]] - w['P'][I[:, 0]]); w['I'] = np.where((c * nn[I].mean(1)).sum(1)[:, None] < 0, I[:, ::-1], I)
                if 'ao' in w: w['ao'] = np.maximum(w['ao'], .95)
                if r is None: del P[k]
                else: P[k] = r
                put(P, re.sub('_inner$', '_paint1', k), w); tot += int(f.sum()) if l == 0 else 0
    if tot: log.append(f'  чёрные заплатки в краске: {tot} граней снова крашеные')


def bury(P, info, log):
    """чёрная изнанка не просвечивает рваными клочьями: где она лежит вровень с краской, её грани уходят на сантиметр внутрь"""
    tot = 0
    for sd in 'tlprf':
        N = [k for k in outer(P) if '_Zw_' not in k]; inn = [k for k in N if re.search(r'_(inner|gap)$', k)]
        if not inn: return
        W = {k: P.pop(k) for k in list(P) if '_Zw_' in k}; V = View(P, info, sd); P.update(W)
        k_ = {k: j for j, k in enumerate(V.N)}; Z2 = V.cast([k for k in V.N if k not in inn])[0]; B = np.isin(V.A, [k_[k] for k in inn]); g = V.Z - Z2; thin = B & (g > -.001) & (g < .014)
        for k in inn:
            m = V.A == k_[k]
            if not m.any(): continue
            q = P[k]; a = np.bincount(V.F[m & thin], minlength=len(q['I'])); b = np.bincount(V.F[m], minlength=len(q['I'])); f = (a > .5 * b) & (a > 0)
            if not f.any(): continue
            u = np.unique(q['I'][f]); X = q['P'].copy(); X[u, V.ax[2]] -= V.sg * .012; P[k] = {**q, 'P': X}; tot += int(f.sum())
    if tot: log.append(f'  изнанка вровень с краской: {tot} граней убрано внутрь')


def shards(P, info, log):
    """обрывки чёрной изнанки бампера (одна-восемь граней), торчащие поверх краски, уходят"""
    tot = 0; C, gone = {}, {}
    for k in list(P):
        q = P[k]
        if not re.match(r'L0_Z[a-z]?_trim$', k) or 'col' not in q: continue
        c = pieces(q); n = np.bincount(c); f = (np.abs(q['col'][q['I']].mean(1) - np.array([.02, .021, .022])).max(1) < .002) & (n[c] <= 8)
        if f.any(): C[k] = (c, f)
    if not C: return
    for sd in 'frlpt':
        W = {k: P.pop(k) for k in list(P) if '_Zw_' in k}; V = View(P, info, sd); D = {k: q for k, q in P.items()}
        for k, (c, f) in C.items():
            if k in D:
                r = sub(P[k], ~f)
                if r is None: D.pop(k)
                else: D[k] = r
        V2 = View(D, info, sd); P.update(W); paint = np.array([k.endswith(('_paint1', '_paint2')) for k in V2.N] + [False])[V2.A]
        for k, (c, f) in C.items():
            if k not in V.N or k not in P: continue
            m = (V.A == V.N.index(k)) & (V.F >= 0); m &= f[np.where(m, V.F, 0)]
            if not m.any(): continue
            n = c.max() + 1; al = np.bincount(c[V.F[m]], minlength=n); ov = np.bincount(c[V.F[m & paint & (V.Z - V2.Z < .06)]], minlength=n); g = ((ov > .6 * al) & (al > 0))[c] & f
            if g.any(): tot += int(g.sum()); C[k] = (c, f & ~g); gone.setdefault(k, []).append(g)
    for k, L in gone.items():
        g = np.any(L, 0); r = sub(P[k], ~g)
        if r is None: del P[k]
        else: P[k] = r
    if tot: log.append(f'  обрывки изнанки поверх краски: {tot} граней убрано')


def unflip(P, info, log):
    """грани, вывернутые изнанкой наружу: лежат вровень с соседями, а смотрят внутрь. В игре их не видно, и на кузове дырки. Поворачиваются лицом"""
    tot = [0, 0.]
    for l in (0, 1):
        VS = [View(P, info, sd, l=l) for sd in 'frlpt']
        for k in outer(P, l):
            if not re.search('_(paint1|paint2|trim|gloss|carbon|chrome)$', k): continue
            q = P[k]; v = q['P'][q['I']].astype('f8'); n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]); a = np.linalg.norm(n, axis=1); n /= np.maximum(a, 1e-12)[:, None]; N = len(n); bad, good = np.zeros(N), np.zeros(N)
            for V in VS:
                c = np.bincount(V.F[V.A == V.N.index(k)], minlength=N); D = n[:, V.ax[2]] * V.sg; bad += c * (D < -.15); good += c * (D > .15)
            X, G = bad > good, good > 0
            if not X.any(): continue
            u, w = np.unique(np.round(q['P'] * 2000).astype('i8'), axis=0, return_inverse=True); f = w.reshape(-1)[q['I']]; f3 = np.sort(f, 1); _, w3, c3 = np.unique(f3, axis=0, return_inverse=True, return_counts=True); X &= c3[w3.reshape(-1)] == 1 # двойной лист: лицевая сторона там уже есть
            E = np.sort(np.stack([f, np.roll(f, -1, 1)], 2).reshape(-1, 2), 1); t = np.repeat(np.arange(N), 3); key = E[:, 0] * len(u) + E[:, 1]; o = np.argsort(key, kind='stable'); key, t = key[o], t[o]
            s = np.nonzero(key[1:] == key[:-1])[0]; A, B = t[s], t[s + 1]; g = (A != B) & (a[A] > 1e-9) & (a[B] > 1e-9); A, B = A[g], B[g]; dt = (n[A] * n[B]).sum(1); m = np.zeros(N, bool)
            for x, y in ((A, B), (B, A)): m[x[(dt < -.9) & X[x] & G[y] & ~X[y]]] = 1
            for _ in range(12):
                for x, y in ((A, B), (B, A)): m[x[(dt > .8) & X[x] & m[y]]] = 1
            if not m.any(): continue
            w = sub(q, m); w = {**w, 'I': w['I'][:, ::-1].copy(), 'N': -w['N']}; r = sub(q, ~m); P[k] = w if r is None else join(r, w)
            if l == 0: tot[0] += int(m.sum()); tot[1] += float(a[m].sum() / 2 * 1e4)
    if tot[0]: log.append(f'  вывернутые грани: {tot[0]}, {tot[1]:.0f} см2, повёрнуты лицом')


def skin(P, info, im, how, log):
    """раскраска картинкой становится рисунком для краски: цвет кузова на ней делается белым, полосы тёмными, надписи чужих марок уходят. Игра умножает рисунок на выбранный цвет"""
    import io
    from PIL import Image, ImageDraw
    M = Image.open(io.BytesIO(dict(im)['sheet'])).convert('RGB'); W = M.width
    k = Image.new('L', M.size); g = ImageDraw.Draw(k)
    for n, q in P.items():
        if n.startswith('L0') and n.endswith('_paint1') and 'uv' in q:
            for t in q['uv'][q['I']] * W: g.polygon([tuple(p) for p in t], fill=255)
    on = nd.binary_dilation(np.array(k) > 0, iterations=7)
    a = np.array(M).astype('f8') / 255; r, gr, b = (nd.gaussian_filter(a[..., j], 1.2) for j in range(3)); v = np.ones((W, W)); lum = a.mean(2)
    st = lambda x, lo, hi: np.clip((x - lo) / (hi - lo), 0, 1)
    if how == 'p1': v = 1 - st(gr - r, -.02, .06) * .94 # зелёная полоса темнеет, жёлтое поле и надписи на нём становятся краской
    if how == 'agera': v = np.maximum(st(r, .3, .75), st(lum, .5, .8)) * .97 + .03
    if how == 'hoon': v = .55 + .45 * st(nd.median_filter(lum, 5), .07, .13)
    if how == 'capri':
        c = np.stack([a.reshape(-1, 3)[:, j].reshape(W, W) for j in range(3)], 2)
        T_ = np.array([[.58, .67, .70], [.76, .46, .18], [.05, .05, .06]]) # голубой, оранжевый, чёрный
        i = ((c[:, :, None] - T_) ** 2).sum(3).argmin(2)
        for x0, y0, x1, y1, up in SKIN_CAPRI: # надписи: столбцы рисунка тянутся с соседней строки
            j = up; x0, y0, x1, y1, up = (int(t * W / 1000) for t in (x0, y0, x1, y1, up)); i[y0:y1, x0:x1] = i[up, x0:x1][None] if j > 0 else (2 if j == -1 else 0)
        i = np.stack([nd.uniform_filter((nd.median_filter((i == j).astype('u1'), 9)).astype('f8'), 3) for j in range(3)], 2); i /= np.maximum(i.sum(2, keepdims=True), 1e-6)
        v = i @ np.array([1., .3, .045])
    o = np.array(M); o[on] = (np.sqrt(np.clip(v, 0, 1)) if how == 'x' else np.clip(v, 0, 1))[on][:, None] * 255
    for y in (0, W - 12): o[y:y + 12, :12] = 255
    Z = Image.fromarray(o); R = []
    for n, d_ in im:
        s = Image.open(io.BytesIO(d_)).size; f = io.BytesIO(); (Z if s == Z.size else Z.resize(s, Image.LANCZOS)).save(f, 'WEBP', quality=88, method=6); R.append((n, f.getvalue()))
    log.append(f'  раскраска -> рисунок для краски ({how})')
    return R


SKIN_CAPRI = [(228, 40, 275, 72, 37), (44, 86, 76, 106, 84), (412, 86, 450, 106, 84), (8, 176, 75, 200, 170), (420, 176, 478, 200, 170), (30, 214, 110, 282, 210), (396, 214, 470, 282, 210), (2, 235, 18, 262, -1), (48, 300, 92, 342, 298),
    (410, 300, 452, 342, 298), (160, 277, 345, 297, -1), (196, 350, 306, 417, 348), (130, 330, 150, 408, -2), (350, 330, 370, 408, -2), (212, 440, 326, 466, -2), (98, 450, 136, 482, -1), (362, 450, 402, 482, -1), (96, 503, 130, 532, -1),
    (352, 503, 388, 532, -1), (178, 524, 324, 542, -1), (15, 546, 138, 578, -1), (145, 556, 335, 586, -1)] # x0 y0 x1 y1 в тысячных и строка-образец; -1 чёрное поле, -2 голубое


# ---------- точечные правки из polish.json
def inbox(p, b): return (np.abs(p[:, 0]) >= b[0]) & (np.abs(p[:, 0]) <= b[1]) & (p[:, 1] >= b[2]) & (p[:, 1] <= b[3]) & (p[:, 2] >= b[4]) & (p[:, 2] <= b[5])


def op_to(P, info, log, m='*', box=None, to=None, col=None, rgb=None, tol=.08, by='mid', lod=(0, 1, 2), pan=None, n=None):
    """грани материала m (шаблон с панелью: "b_trim", "*_gloss") в рамке box и близкие к цвету rgb уходят в to; to None: убрать. by: mid каждая грань, piece кусок целиком"""
    import fnmatch
    s = 0
    for k in list(P):
        if '_Zk' in k or int(k[1]) not in lod or not fnmatch.fnmatch(k[4:], m): continue
        q = P[k]; f = np.ones(len(q['I']), bool)
        if by == 'piece':
            c = pieces(q); lo, hi = np.full((c.max() + 1, 3), 9.), np.full((c.max() + 1, 3), -9.)
            v = q['P'][q['I']].reshape(-1, 3); cc = np.repeat(c, 3)
            for a in range(3): np.minimum.at(lo[:, a], cc, v[:, a]); np.maximum.at(hi[:, a], cc, v[:, a])
            if box: f &= inbox((lo + hi)[c] / 2, box)
            if n: f &= (np.bincount(c)[c] >= n[0]) & (np.bincount(c)[c] <= n[1])
        elif box: f &= inbox(mid(q), box)
        if rgb is not None:
            if 'col' not in q: continue
            f &= np.abs(q['col'][q['I']].mean(1) - np.array(rgb)).max(1) < tol
        if not f.any(): continue
        s += int(f.sum())
        w = sub(q, f); r = sub(q, ~f)
        if r is None: del P[k]
        else: P[k] = r
        if to or col is not None or pan is not None:
            b = f'{k[:4]}{pan if pan is not None else re.match("[a-z]*", k[4:])[0]}_{to or k.split("_")[-1]}'
            put(P, b, dress(w, b, col))
    log.append(f'  {m} -> {to or ("цвет" if col is not None else pan if pan is not None else "убрано")}: {s} граней')


def pattern(kind, u0, u1, v0, v1, p, k=1.):
    """отрезки рисунка решётки. p шаг, k вытянутость ячейки вширь"""
    S = []
    if kind == 'hex':
        a = p / np.sqrt(3); h = a * 1.5
        for r in range(-1, int((v1 - v0) / h) + 2):
            for c in range(-1, int((u1 - u0) / p / k) + 2):
                x, y = u0 + (c + .5 * (r % 2)) * p * k, v0 + r * h
                P_ = [(x, y + a), (x + p / 2 * k, y + a / 2), (x + p / 2 * k, y - a / 2), (x, y - a)]
                S += [(P_[0], P_[1]), (P_[1], P_[2]), (P_[2], P_[3])]
    elif kind in ('grid', 'bars', 'slats'):
        n = int((u1 - u0) / .03) + 1; m = int((v1 - v0) / .03) + 1
        if kind != 'slats':
            for y in np.arange(v0, v1 + p, p): x = np.linspace(u0, u1, n + 1); S += [((a, y), (b, y)) for a, b in zip(x[:-1], x[1:])]
        if kind != 'bars':
            for x in np.arange(u0, u1 + p * k, p * k): y = np.linspace(v0, v1, m + 1); S += [((x, a), (x, b)) for a, b in zip(y[:-1], y[1:])]
    elif kind == 'dia':
        for r in range(-1, int((v1 - v0) / p) + 2):
            for c in range(-1, int((u1 - u0) / p / k) + 2):
                x, y = u0 + c * p * k, v0 + r * p
                S += [((x, y), (x + p * k / 2, y + p / 2)), ((x + p * k / 2, y + p / 2), (x + p * k, y)), ((x, y), (x + p * k / 2, y - p / 2)), ((x + p * k / 2, y - p / 2), (x + p * k, y))]
    return np.array(sorted({(tuple(np.round(a, 5)), tuple(np.round(b, 5))) for a, b in S}))


def ribs(V, S, m, Zs, w, h, tilt=0):
    """отрезки -> скруглённые рёбра на поверхности Zs: ширина w, глубина h. tilt наклон планки, как у жалюзи"""
    d = V.d
    at = lambda q: Zs[(q[:, 1] / d).astype(int).clip(0, m.shape[0] - 1), ((q[:, 0] - V.u0) / d).astype(int).clip(0, m.shape[1] - 1)]
    on = lambda q: m[(q[:, 1] / d).astype(int).clip(0, m.shape[0] - 1), ((q[:, 0] - V.u0) / d).astype(int).clip(0, m.shape[1] - 1)]
    a, b = S[:, 0], S[:, 1]
    ok = on(a) & on(b) & on((a + b) / 2) # крайние отрезки режутся пополам: усы не лежат на бампере
    c = (a + b)[~ok] / 2; a_, b_ = np.concatenate([a[~ok], c]), np.concatenate([c, b[~ok]])
    hk = on(a_) & on(b_) & on((a_ + b_) / 2)
    a, b = np.concatenate([a[ok], a_[hk]]), np.concatenate([b[ok], b_[hk]])
    if not len(a): return None
    t = b - a; t /= np.linalg.norm(t, axis=1, keepdims=True)
    e = np.stack([-t[:, 1], t[:, 0]], 1)
    a, b = a - t * w * .3, b + t * w * .3
    za, zb = at(a), at(b)
    ring = [(-.5, -1., -1, .0), (-.5, -.18, -.8, .6), (-.2, 0, -.35, 1.), (.2, 0, .35, 1.), (.5, -.18, .8, .6), (.5, -1., 1, .0)]
    A_, N_, O_ = [], [], []
    for x, z, nx, nz in ring:
        for q, zz in ((a, za), (b, zb)):
            p = q + e * (x * w)
            A_.append(V.pt(p[:, 0], p[:, 1], zz + z * h + tilt * x * w))
            nn = np.hypot(nx, nz)
            N_.append(V.pt(e[:, 0] * nx / nn, e[:, 1] * nx / nn, np.full(len(a), nz / nn)))
            O_.append(np.full(len(a), .75 if z > -.5 else .12))
    n = len(a); T = []
    for j in range(len(ring) - 1):
        i0, i1, i2, i3 = (np.arange(n) + n * (2 * j + s) for s in (0, 1, 3, 2))
        T += [np.stack([i0, i1, i2], 1), np.stack([i0, i2, i3], 1)]
    T = np.concatenate(T)
    P_, Nn = np.concatenate(A_), np.concatenate(N_)
    g = np.cross(P_[T[:, 1]] - P_[T[:, 0]], P_[T[:, 2]] - P_[T[:, 0]])
    bad = (g * Nn[T].sum(1)).sum(1) < 0
    T[bad] = T[bad][:, ::-1]
    return dict(P=P_.astype('f4'), N=Nn.astype('f4'), I=T.astype('i4'), ao=np.concatenate(O_).astype('f4'))


def op_mesh(P, info, log, box=None, kind='hex', p=.024, w=.0035, h=.008, ins=.02, k=1., col=(.03, .03, .032), mat='trim', side='f', mir=1, hull=.3, clean=.05, keep=(), pan='b', gap=.03, tilt=0, poly=None, flat=0, on=None, at=None, wall=0):
    """новая решётка в проём: рисунок ложится на поверхность, натянутую по краям проёма и утопленную на ins. box: рамка u0 u1 v0 v1 (вид спереди, u это x; сбоку z).
    on: шаблон деталей, которые и есть проём (глухая заслонка "b_trim|f_inner"): сетка ложится точно по их видимой форме.
    clean: старое в рамке не глубже этого убирается, keep: рамки, которые не трогать. wall: проём с окрашенными стенками"""
    V = View(P, info, side); d = V.d; tot = 0
    B = [box] + ([[-box[1], -box[0], box[2], box[3]]] if mir and side in 'fr' and box[0] > 0 else [])
    if side == 'l' and mir: op_mesh(P, info, log, box, kind, p, w, h, ins, k, col, mat, 'p', 0, hull, clean, keep, pan, gap, tilt, poly, flat, on, at, wall)
    for b in B:
        u0, u1, v0, v1 = b
        j0, j1, i0, i1 = int((u0 - V.u0) / d), int((u1 - V.u0) / d), int(v0 / d), int(v1 / d)
        R = np.zeros(V.Z.shape, bool); R[i0:i1, j0:j1] = 1
        if poly:
            from PIL import Image, ImageDraw
            g = Image.new('1', V.Z.shape[::-1]); s_ = -1 if b is not box else 1
            ImageDraw.Draw(g).polygon([((s_ * x - V.u0) / d, y / d) for x, y in poly], fill=1); R &= np.array(g)
        H = nd.grey_closing(np.where(V.Z > V.L - V.back * 1.2, V.Z, V.L - V.back * 1.2), size=(big(hull * .7, 0), big(hull, 0)))
        if flat: # проём шире, чем замыкает рамка: ровная плоскость по краям
            H = np.where(R, np.percentile(H[R], flat), H)
        Zs = smooth_in(H, grow(R, .03), .03) - ins if at is None else H * 0 + at # at: готовая глубина плоскости
        # старое: куски, которые целиком в рамке и у самой поверхности
        for kk in list(P):
            if '_Zk' in kk or kk[4:6] in ('in', 'st', 'sp', 'ty', 'dc', 'cl') or LMP.search(kk) or not clean or kk.endswith(('_paint1', '_tex')) or kk[1] == '2': continue
            q = P[kk]; c = pieces(q) if kk[1] == '0' else np.arange(len(q['I'])); n = c.max() + 1
            iy, ix, z = V.px(tris(q).astype('f8'))
            inn = (R[iy, ix] & (z > Zs[iy, ix] - clean) & (z < Zs[iy, ix] + ins + .02)).all(1)
            f = np.bincount(c, inn, n) / np.bincount(c, minlength=n) > .97
            f = f[c]
            for x in keep: f &= ~inbox(mid(q), x)
            if f.any():
                tot += int(f.sum()); r = sub(q, ~f)
                if r is None: del P[kk]
                else: P[kk] = r
        V2 = V if not clean else View(P, info, side)
        lamp = grow((V2.lamp > Zs - .06) & (V2.lamp > -5), .006)
        hole = R & (V2.Z < Zs - .002) & ~lamp
        if on:
            hit = np.array([bool(re.fullmatch(on, x[4:])) for x in V2.N] + [False])
            hole |= R & hit[V2.A] & (V2.Z < Zs + ins + .004) & ~lamp
            fl = R & hit[V2.A] & (V2.Z > Zs - h - .02) # заслонка мелкая: сетка выходит чуть вперёд неё
            Zs = np.where(fl, np.maximum(Zs, V2.Z + .003), Zs) if fl.any() else Zs
        solid = np.array([bool(re.search('_(paint1|paint2|chrome)$', x)) and not (on and re.fullmatch(on, x[4:])) for x in V2.N] + [False])
        hole = shrink(grow(hole & ~(solid[V2.A] & (V2.Z > Zs - .002) if wall else solid[V2.A]), .008), .008) & R # wall: сетка доходит до окрашенных стенок проёма и режется о них
        m = (hole | (grow(hole, gap) & (V2.Z > Zs))) & (V2.Z > -5) & ~lamp # за край сетка уходит только под кромку
        S = pattern(kind, u0, u1, v0, v1, p, k)
        if kind != 'hex' or True: # рисунок симметричен относительно середины машины
            c0 = (u0 + u1) / 2 if b[0] * b[1] > 0 else 0.
            if b[0] * b[1] <= 0: S = S - np.array([S[:, :, 0].min() + round((c0 - S[:, :, 0].min()) / (p * k)) * p * k - c0, 0])
        g = ribs(V, S, m, Zs, w, h, tilt)
        if g is None: log.append('  ПЛОХО: в рамке нет проёма'); continue
        g['col'] = np.tile(np.array(col, 'f4'), (len(g['P']), 1))
        put(P, f'L0_Z{pan}_{mat}', g)
        put(P, f'L0_Z{pan}_inner', sheet(V, m, Zs - h - .012))
        put(P, f'L1_Z{pan}_inner', sheet(V, m, Zs - h - .012, .025))
        log.append(f'  новая решётка {SIDE[side]} {u0:.2f}…{u1:.2f}: {len(g["I"])} граней, старых убрано {tot}')


def op_patch(P, info, log, box, side='f', mir=0, mat='paint1', pan='b', clean=.03, up=.05, ring=.035, eps=.004, step=.0125, hold=None, poly=None, span=0, skip=None):
    """заплата: поверхность в рамке натягивается по кольцу вокруг неё, а выступы (табличка, её рамка) и ямы под ней уходят.
    clean, up: убрать то, что лежит не глубже clean и не выше up от новой поверхности. hold: шаблон деталей, которые остаются.
    skip: рамка, по которой не равняться. span: вырез в кромке: поверхность тянется поперёк, от левого края рамки к правому, строка в строку"""
    from scipy.interpolate import RBFInterpolator
    if side == 't' and any('_Zw_' in k for k in P): # крыло закрывает крышку сверху: на время заплаты его нет
        W = {k: P.pop(k) for k in list(P) if '_Zw_' in k}; op_patch(P, info, log, box, side, mir, mat, pan, clean, up, ring, eps, step, hold, poly, span, skip); P.update(W); return
    if mir: op_patch(P, info, log, [-box[1], -box[0], box[2], box[3]], side, 0, mat, pan, clean, up, ring, eps, step, hold, poly, span, skip and [-skip[1], -skip[0], *skip[2:]])
    V = View(P, info, side); d = V.d; u0, u1, v0, v1 = box
    ix = lambda u: int(round((u - V.u0) / d))
    R = np.zeros(V.Z.shape, bool); R[int((v0 - V.v0) / d):int((v1 - V.v0) / d), ix(u0):ix(u1)] = 1
    if poly:
        from PIL import Image, ImageDraw
        g = Image.new('1', V.Z.shape[::-1]); ImageDraw.Draw(g).polygon([((x - V.u0) / d, (y - V.v0) / d) for x, y in poly], fill=1); R &= np.array(g)
    paint = np.array([bool(re.fullmatch('.*_' + mat, k)) for k in V.N] + [False])
    r = grow(R, ring) & ~R & paint[V.A]
    if skip: r[int((skip[2] - V.v0) / d):int((skip[3] - V.v0) / d), ix(skip[0]):ix(skip[1])] = 0 # этот кусок кольца не образец (дно ниши под кромкой)
    if r.sum() < 40: log.append('  ПЛОХО: вокруг заплаты нет краски'); return
    y, x = np.nonzero(r); z = V.Z[y, x]; md = np.median(z); g = np.abs(z - md) < .12
    y, x, z = y[g], x[g], z[g]
    s = np.random.default_rng(1).permutation(len(y))[:700]
    f = RBFInterpolator(np.stack([x, y], 1)[s] * d, z[s], smoothing=1e-7, kernel='thin_plate_spline')
    B = grow(R, .012); yy, xx = np.nonzero(B)
    Zs = np.full(V.Z.shape, -9.); Zs[yy, xx] = f(np.stack([xx, yy], 1) * d)
    if span:
        j0, j1 = ix(u0), ix(u1); t = (np.arange(j0, j1 + 1) - j0) / (j1 - j0); Zs[:] = -9.
        for i in range(int((v0 - V.v0) / d), int((v1 - V.v0) / d) + 1):
            if paint[V.A[i, j0]] and paint[V.A[i, j1]] and abs(V.Z[i, j0] - V.Z[i, j1]) < .05: Zs[i, j0:j1 + 1] = V.Z[i, j0] * (1 - t) + V.Z[i, j1] * t
        B &= Zs > -8; R &= B
    n = 0
    for k in list(P):
        if '_Zk' in k or k[4:6] in ('in', 'st', 'sp', 'ty', 'dc', 'cl') or LMP.search(k) or k[1] == '2' or (hold and re.fullmatch(hold, k[4:])): continue
        q = P[k]; iy, jx, w = V.px(tris(q).astype('f8'))
        f_ = (R[iy, jx] & (w > Zs[iy, jx] - clean) & (w < Zs[iy, jx] + up)).all(1)
        if f_.any():
            n += int(f_.sum()); q = sub(q, ~f_)
            if q is None: del P[k]
            else: P[k] = q
    V = View(P, info, side)
    M = B & (V.Z < Zs - eps); M = shrink(grow(M & R, .012), .004) & B
    if not M.any(): log.append(f'  заплата: ямы нет, убрано {n} граней'); return
    gy, gx = np.gradient(np.where(B, Zs, np.nan)); gy, gx = np.nan_to_num(gy) / d, np.nan_to_num(gx) / d
    for l, st in ((0, step), (1, .03)):
        s = sheet(V, M, Zs - .0007, st, .95)
        if s is None: continue
        iy, jx, _ = V.px(s['P'].astype('f8'))
        a = np.zeros((len(iy), 3)); a[:, V.ax[0]] = -gx[iy, jx]; a[:, V.ax[1]] = -gy[iy, jx]; a[:, V.ax[2]] = V.sg
        s['N'] = (a / np.linalg.norm(a, axis=1, keepdims=True)).astype('f4')
        put(P, f'L{l}_Z{pan}_{mat}', s)
    log.append(f'  заплата {SIDE[side]} {u0:.2f}…{u1:.2f} y {v0:.2f}…{v1:.2f}: убрано {n}')


def op_disc(P, info, log, x, y, r, z=None, dome=.015, mat='lens', pan='b', side='f', col=None, mir=1, rm=None, lift=0, n=28):
    """круглое стекло, рефлектор или заглушка. z готовая глубина или по поверхности; dome выпуклость (минус: чаша); rm: материалы, куски которых целиком внутри круга убрать"""
    V = View(P, info, side) if z is None else None
    for s in ([1, -1] if mir and abs(x) > .01 else [1]):
        X = x * s
        if rm:
            for k in list(P):
                if '_Zk' in k or not re.fullmatch(rm, k[4:]) or k[1] == '2': continue
                q = P[k]; c = pieces(q); v = tris(q); o = (np.hypot(v[..., 0] - X, v[..., 1] - y) < r * 1.12).all(1)
                if z is not None: o &= (np.abs(v[..., 2] * (1 if side == 'f' else -1) - z) < .09).all(1)
                f = (np.bincount(c, o, c.max() + 1) / np.bincount(c) > .98)[c]
                if f.any():
                    P[k] = sub(q, ~f)
                    if P[k] is None: del P[k]
        z0 = z if z is not None else float(np.median(V.Z[int(y / V.d) - 3:int(y / V.d) + 3, int((X - V.u0) / V.d) - 3:int((X - V.u0) / V.d) + 3]))
        a = np.arange(n) / n * 2 * np.pi; R = np.array([.35, .7, .9, 1.]) * r; h = dome * (1 - (R / r) ** 2)
        p = [[X, y, z0 + lift + dome]] + [[X + q * np.cos(t), y + q * np.sin(t), z0 + lift + hh] for q, hh in zip(R, h) for t in a]
        m = [[0, 0, 1]] + [[2 * dome * q / r / r * np.cos(t), 2 * dome * q / r / r * np.sin(t), 1] for q in R for t in a]
        T = [[0, 1 + j, 1 + (j + 1) % n] for j in range(n)] + [t for k in range(3) for j in range(n) for t in ([1 + k * n + j, 1 + (k + 1) * n + j, 1 + (k + 1) * n + (j + 1) % n], [1 + k * n + j, 1 + (k + 1) * n + (j + 1) % n, 1 + k * n + (j + 1) % n])]
        p, m, T = np.array(p, 'f4'), np.array(m, 'f4'), np.array(T, 'i4')
        if side == 'r': p[:, 2] *= -1; m[:, 2] *= -1; T = T[:, ::-1]
        g = dict(P=p, N=m / np.linalg.norm(m, axis=1, keepdims=True), I=T, ao=np.full(len(p), .9, 'f4'))
        if col is not None: g['col'] = np.tile(np.array(col, 'f4'), (len(p), 1))
        for l in (0, 1): put(P, f'L{l}_Z{pan}_{mat}', dict(g))
    log.append(f'  круг {mat} x {x:.2f} y {y:.2f} r {r}')


def op_tube(P, info, log, pts, r=.006, side='f', mat='gloss', col=(.02, .02, .022), pan='b', closed=1, lift=0, mir=0, sq=1., hull=.3, soft=.0, zs=None, n=8):
    """рамка: трубка по ломаной на поверхности. lift над поверхностью, sq сплющить по глубине, soft скругление углов"""
    V = View(P, info, side); d = V.d
    H = nd.grey_closing(np.where(V.Z > V.L - V.back, V.Z, V.L - V.back), size=(big(hull * .7, 0), big(hull, 0)))
    H = nd.gaussian_filter(H, 4)
    for s in ([1, -1] if mir else [1]):
        q = np.array(pts, 'f8') * [s, 1]
        if closed: q = np.concatenate([q, q[:1]])
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        t = np.linspace(0, L[-1], max(int(L[-1] / .012), 8) + 1)
        c = np.stack([np.interp(t, L, q[:, j]) for j in (0, 1)], 1)
        if closed: c = c[:-1]
        if soft: c = nd.gaussian_filter1d(c, soft / .012, axis=0, mode='wrap' if closed else 'nearest')
        z = H[(c[:, 1] / d).astype(int).clip(0, H.shape[0] - 1), ((c[:, 0] - V.u0) / d).astype(int).clip(0, H.shape[1] - 1)] + lift if zs is None else np.full(len(c), zs)
        z = nd.gaussian_filter1d(z, 1.5, mode='wrap' if closed else 'nearest')
        p = V.pt(c[:, 0], c[:, 1], z)
        T_ = (np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else np.gradient(p, axis=0)
        T_ /= np.linalg.norm(T_, axis=1, keepdims=True)
        w = np.zeros(3); w[V.ax[2]] = V.sg
        e = np.cross(T_, w); e /= np.linalg.norm(e, axis=1, keepdims=True); u = np.cross(e, T_)
        a = np.arange(n) / n * 2 * np.pi
        nn = e[:, None] * np.cos(a)[None, :, None] + u[:, None] * np.sin(a)[None, :, None] / sq
        pp = p[:, None] + r * (e[:, None] * np.cos(a)[None, :, None] + u[:, None] * np.sin(a)[None, :, None] * sq)
        m = len(c); I = []
        for i in range(m if closed else m - 1):
            for j in range(n):
                a0, a1, b0, b1 = i * n + j, i * n + (j + 1) % n, (i + 1) % m * n + j, (i + 1) % m * n + (j + 1) % n
                I += [[a0, b0, b1], [a0, b1, a1]]
        g = dict(P=pp.reshape(-1, 3).astype('f4'), N=(nn / np.linalg.norm(nn, axis=2, keepdims=True)).reshape(-1, 3).astype('f4'), I=np.array(I, 'i4'), ao=np.full(m * n, .9, 'f4'))
        v = g['P'][g['I']]; f = (np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]) * g['N'][g['I']].sum(1)).sum(1) < 0; g['I'][f] = g['I'][f][:, ::-1]
        if re.search('trim|gloss|chrome|metal', mat): g['col'] = np.tile(np.array(col, 'f4'), (len(g['P']), 1))
        put(P, f'L0_Z{pan}_{mat}', g)
    log.append(f'  рамка {mat}: {len(pts)} точек')


def op_graft(P, info, log, src, box, m='*_chrome', to=None, at=None, scale=1, pan='b', col=None, side='f', lay=1, mir=0):
    """деталь с другой машины: куски материала m с серединой в рамке. at: куда поставить середину (x, y), глубина по поверхности; lay: прижать каждую точку к кузову"""
    import fnmatch
    Q, _, _ = load(f'{RAW}/{src}.glb' if os.path.exists(f'{RAW}/{src}.glb') else src)
    V = View(P, info, side)
    for k, q in Q.items():
        if not k.startswith('L0_Z') or '_Zk' in k or not fnmatch.fnmatch(k[4:], m): continue
        c = pieces(q); g = np.zeros(len(q['I']), bool)
        for j in np.unique(c[inbox(mid(q), box)]):
            v = tris(q)[c == j].reshape(-1, 3)
            if inbox((v.min(0) + v.max(0))[None] / 2, box)[0]: g |= c == j
        if not g.any(): continue
        w = dict(sub(q, g)); p = w['P'].astype('f8'); o = (p.min(0) + p.max(0)) / 2
        back = p[:, 2].min()
        p = (p - o) * scale
        if at is not None:
            p[:, 0] += at[0]; p[:, 1] += at[1]
            iy, ix, _ = V.px(p); s = nd.gaussian_filter(V.Z, 3)[iy, ix]
            if not lay: s = np.full(len(p), np.median(s))
            p[:, 2] = s + (w['P'][:, 2] - back) * scale * .8 - .002 if not lay else s + .001 + (p[:, 2] - p[:, 2].min()) * .35
        w['P'] = p.astype('f4')
        t = to or k.split('_')[-1]
        for l in (0, 1): put(P, f'L{l}_Z{pan}_{t}', dress(w, 'x_' + t, col))
        log.append(f'  с {src}: {int(g.sum())} граней {k}')


def op_copy(P, info, log, src, box, m='*', to=(0, 0, 0), scale=1., pan=''):
    """деталь с другой машины на то же место: куски с серединой в рамке (|x|, y, z), сдвиг to (наружу, вверх, вперёд). Оба борта"""
    import fnmatch
    Q, _, _ = load(f'{RAW}/{src}.glb' if os.path.exists(f'{RAW}/{src}.glb') else src); n = 0
    for k, q in Q.items():
        if not re.match('L[01]_Z', k) or '_Zk' in k or not fnmatch.fnmatch(k[4:], m): continue
        c = pieces(q); v = q['P'][q['I']].reshape(-1, 3); cc = np.repeat(c, 3); lo, hi = np.full((c.max() + 1, 3), 9.), np.full((c.max() + 1, 3), -9.)
        for a in range(3): np.minimum.at(lo[:, a], cc, v[:, a]); np.maximum.at(hi[:, a], cc, v[:, a])
        g = inbox((lo + hi)[c] / 2, box)
        if not g.any(): continue
        w = dict(sub(q, g)); p = w['P'].astype('f8'); sg = np.sign(p[:, :1]); w['P'] = (p * [1, 1, 1] + np.c_[sg * to[0], sg * 0 + to[1], sg * 0 + to[2]]).astype('f4'); n += int(g.sum())
        b = f'{k[:4]}{pan}_{k.split("_")[-1]}'; put(P, b, dress(w, b))
    log.append(f'  с {src}: {n} граней')


def op_plate(P, info, log, box, mat='chrome', lift=.002, side='f', mir=0, pan='b', col=(.6, .6, .62), r=.01, step=.02, soft=4, z=None):
    """накладка по форме кузова: стекло, рефлектор, планка. lift над поверхностью"""
    for b in [box] + ([[-box[1], -box[0], box[2], box[3]]] if mir else []):
        V = View(P, info, side); d = V.d
        nx, ny = max(int((b[1] - b[0]) / step), 2) + 1, max(int((b[3] - b[2]) / step), 2) + 1
        u, v = np.meshgrid(np.linspace(b[0], b[1], nx), np.linspace(b[2], b[3], ny))
        cx, cy = (b[0] + b[1]) / 2, (b[2] + b[3]) / 2; hx, hy = (b[1] - b[0]) / 2, (b[3] - b[2]) / 2
        ox, oy = np.maximum(abs(u - cx) - hx + r, 0), np.maximum(abs(v - cy) - hy + r, 0); k = np.maximum(np.hypot(ox, oy) / r, 1)
        u = np.where((ox > 0) & (oy > 0), cx + np.sign(u - cx) * (hx - r + ox / k), u); v = np.where((ox > 0) & (oy > 0), cy + np.sign(v - cy) * (hy - r + oy / k), v)
        H = nd.gaussian_filter(nd.median_filter(np.maximum(V.Z, V.Z.max() - 1.2), 9), soft)
        w = H[(v / d).astype(int), ((u - V.u0) / d).astype(int)] + lift if z is None else np.full(u.shape, z)
        p = V.pt(u, v, w); n = np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0)); n /= np.linalg.norm(n, axis=2, keepdims=True)
        if V.sg < 0: n = -n
        i = np.arange(nx * ny).reshape(ny, nx); a, b_, c, e = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
        T = np.concatenate([np.stack([a, b_, c], 1), np.stack([a, c, e], 1)]); T = T[:, ::-1] if V.flip else T
        g = dict(P=p.reshape(-1, 3).astype('f4'), N=n.reshape(-1, 3).astype('f4'), I=T.astype('i4'), ao=np.full(nx * ny, .95, 'f4'))
        g['N'] *= np.where((g['N'][:, V.ax[2]] * V.sg) < 0, -1, 1)[:, None]
        if re.search('trim|gloss|chrome|metal', mat): g['col'] = np.tile(np.array(col, 'f4'), (len(g['P']), 1))
        for l in (0, 1): put(P, f'L{l}_Z{pan}_{mat}', dict(g))
    log.append(f'  накладка {mat}')


def op_flat(P, info, log, m='*_trim', tol=.007, box=None, area_=.05):
    """наклейки: грани материала m, лежащие прямо на краске, уходят (сама краска под ними целая)"""
    import fnmatch
    pn = [k for k in P if k.startswith('L0_Z') and '_Zk' not in k and k.endswith('_paint1')]; L = info['L']; s = 0
    K_ = [k for k in P if k[1] in '01' and '_Zk' not in k and not k[4:6] in ('in', 'st', 'sp', 'ty', 'dc', 'cl') and fnmatch.fnmatch(k[4:], m)]
    G = {k: np.zeros(len(P[k]['I']), bool) for k in K_}
    for ax, sg in (((0, 1, 2), 1), ((0, 1, 2), -1), ((2, 1, 0), 1), ((2, 1, 0), -1), ((0, 2, 1), 1)):
        x0, x1 = (-1.2, 1.2) if ax[0] == 0 else (L[1] - .1, L[0] + .1); y0, y1 = (0, 1.6) if ax[1] == 1 else (L[1] - .1, L[0] + .1)
        Z, _, _ = raster(P, pn, ax=ax, sg=sg, x0=x0, x1=x1, y0=y0, y1=y1, d=.005, near=-9)
        for k in K_:
            t = tris(P[k]).astype('f8'); t = np.concatenate([t, t.mean(1, keepdims=True)], 1)
            z = Z[((t[..., ax[1]] - y0) / .005).astype(int).clip(0, Z.shape[0] - 1), ((t[..., ax[0]] - x0) / .005).astype(int).clip(0, Z.shape[1] - 1)]
            G[k] |= (np.abs(t[..., ax[2]] * sg - z) < tol).all(1)
    for k, g in G.items():
        if box: g &= inbox(mid(P[k]), box)
        if g.any():
            s += int(g.sum()); r = sub(P[k], ~g)
            if r is None: del P[k]
            else: P[k] = r
    log.append(f'  наклейки {m}: убрано {s}')


def op_ao(P, info, log, box, v=.97, m='*_paint1'):
    """запечённая тень от снятой детали (номер, скоба) убирается: в рамке box (|x|, y, z) не темнее v"""
    import fnmatch
    for k, q in P.items():
        if '_Zk' in k or 'ao' not in q or not fnmatch.fnmatch(k[4:], m): continue
        f = inbox(q['P'], box); q['ao'] = q['ao'].copy(); q['ao'][f] = np.maximum(q['ao'][f], v)


def op_bridge(P, info, log, u, z0, z1, mat='gloss', a='_paint1', b='_glass', pan='', col=(.018, .018, .020), n=49):
    """полоса между крышей и лобовым стеклом, которой в модели нет: от края краски (сзади) до верха стекла (спереди), |x| до u, z0…z1 где искать"""
    N = [k for k in P if k.startswith('L0_Z') and (k.endswith(a) or k.endswith(b)) and not k.startswith('L0_Zk')]; d = .0025; Z, A, F = cario.raster(P, N, ax=(0, 2, 1), sg=1, x0=-1.1, x1=1.1, y0=z0, y1=z1, d=d, near=.5); is_ = lambda e: np.array([k.endswith(e) for k in N] + [False]); R = []
    for x in np.linspace(-u, u, n):
        j = int((x + 1.1) / d); m = A[:, j]; h = Z[:, j]; g = np.nonzero(is_(b)[m] & (m >= 0))[0]; r = np.nonzero(is_(a)[m] & (m >= 0))[0]
        if not len(g) or not len(r): R.append(None); continue
        g = g[g > r[0]][0] if (g > r[0]).any() else g[0]; r = r[r < g][-1]; R.append((z0 + (r - .5) * d, h[r - 2], (h[r - 2] - h[r - 14]) / (12 * d), z0 + (g + 2.5) * d, h[g + 3], (h[g + 15] - h[g + 3]) / (12 * d)))
    k = [i for i, v in enumerate(R) if v]; xs = np.linspace(-u, u, n)[k]; R = np.array([R[i] for i in k]); R = (R + R[::-1]) / 2 # борта одинаковы
    for c in range(6): R[:, c] = np.convolve(np.pad(R[:, c], 2, 'edge'), [.1, .2, .4, .2, .1], 'valid')
    t = np.linspace(0, 1, 9)[None]; q0, y0, s0, q1, y1, s1 = (R[:, c:c + 1] for c in range(6)); w = q1 - q0; H = (2 * t ** 3 - 3 * t ** 2 + 1) * y0 + (t ** 3 - 2 * t ** 2 + t) * s0 * w + (-2 * t ** 3 + 3 * t ** 2) * y1 + (t ** 3 - t ** 2) * s1 * w; ZZ = q0 + w * t
    p = np.stack([np.repeat(xs[:, None], 9, 1), H, ZZ], 2); gx = np.gradient(p, axis=0); gz = np.gradient(p, axis=1); nn = np.cross(gz, gx); nn /= np.linalg.norm(nn, axis=2, keepdims=True); nn *= np.sign(nn[..., 1:2]); I = []
    for i in range(len(xs) - 1):
        for j in range(8): v = i * 9 + j; I += [(v, v + 1, v + 10), (v, v + 10, v + 9)]
    f = dict(P=p.reshape(-1, 3).astype('f4'), N=nn.reshape(-1, 3).astype('f4'), I=np.array(I, 'i4'), ao=np.full(p.size // 3, .95, 'f4')); f['col'] = np.tile(np.array(col, 'f4'), (len(f['P']), 1)); T_ = f['P'][f['I']]
    if np.cross(T_[:, 1] - T_[:, 0], T_[:, 2] - T_[:, 0])[:, 1].mean() < 0: f['I'] = f['I'][:, ::-1]
    for l in (0, 1): put(P, f'L{l}_Z{pan}_{mat}', dict(f))
    log.append(f'  полоса над стеклом: {len(I)} граней')


def op_cut(P, info, log, box, n, d, pan='w', to='t', mir=0, cap=1, m='*', mat='paint1'):
    """отрезать плоскостью n·p > d то, что внутри рамки (|x|, y, z), и отдать съёмной панели: стойки и боковины, слитые с кузовом. Срез на кузове закрывается"""
    n = np.array(n, 'f8'); n /= np.linalg.norm(n); seg = []; c = 0
    for k in [k for k in outer(P) if pan_(k) != pan and (m == '*' or re.fullmatch(m, k[4:]))]:
        q = P[k]; t = q['P'][q['I']].astype('f8'); h = t @ n - d; A = {a: v for a, v in q.items() if a != 'I'}; up = (h > 1e-6).any(1)
        if not up.any(): continue
        hi, cut = [], []; V = [{a: v[i] for a, v in A.items()} for i in ()]; new = {a: [] for a in A}; b = len(q['P']); drop = np.zeros(len(t), bool); lo = []
        for j in np.nonzero(up)[0]:
            I = q['I'][j]; H = h[j]
            if (H > -1e-6).all():
                if inbox(t[j].mean(0)[None], box)[0]: hi.append(tuple(I)); drop[j] = 1
                continue
            e = []; L_, U_ = [], []
            for a_ in range(3):
                i0, i1, h0, h1 = I[a_], I[(a_ + 1) % 3], H[a_], H[(a_ + 1) % 3]; (U_ if h0 > 0 else L_).append(i0)
                if (h0 > 0) != (h1 > 0):
                    f = h0 / (h0 - h1)
                    for a in A: new[a].append(A[a][i0] * (1 - f) + A[a][i1] * f)
                    e.append(b); U_.append(b); L_.append(b); b += 1
            pts = lambda S: np.array([q['P'][i] if i < len(q['P']) else new['P'][i - len(q['P'])] for i in S], 'f8')
            if not inbox(pts(U_).mean(0)[None], box)[0]:
                for a in A: del new[a][-2:]
                b -= 2; continue
            drop[j] = 1; hi += [(U_[0], U_[v], U_[v + 1]) for v in range(1, len(U_) - 1)]; lo += [(L_[0], L_[v], L_[v + 1]) for v in range(1, len(L_) - 1)]
            if re.search(r'_(paint\d|trim|gloss|carbon)$', k): seg.append(pts(e))
        if not drop.any(): continue
        Q = {a: np.concatenate([v, np.array(new[a], v.dtype).reshape((-1,) + v.shape[1:])]) for a, v in A.items()}; c += len(hi); w = {**Q, 'I': np.array(hi, 'i4').reshape(-1, 3)}; u, r = np.unique(w['I'], return_inverse=True); w = {**{a: v[u] for a, v in Q.items()}, 'I': r.reshape(-1, 3).astype('i4')}
        z = {**Q, 'I': np.concatenate([q['I'][~drop], np.array(lo, 'i4').reshape(-1, 3)])}
        if len(z['I']): P[k] = z
        else: del P[k]
        put(P, f'L0_Z{pan}_{k.split("_")[-1]}', w)
    if cap and seg: # крышка среза: контуры собираются в кольца и затягиваются
        S = np.array(seg); K_ = np.round(S / 4e-4).astype(int); ids = {}; E = [[ids.setdefault(tuple(p), len(ids)) for p in s_] for s_ in K_]; par = list(range(len(ids)))
        def root(x):
            while par[x] != x: x = par[x]
            return x
        for a, b_ in E: par[root(a)] = root(b_)
        G = {}
        for j, (a, b_) in enumerate(E): G.setdefault(root(a), []).append(j)
        u = np.cross(n, (1, 0, 0) if abs(n[0]) < .7 else (0, 1, 0)); u /= np.linalg.norm(u); v = np.cross(n, u); o = 0
        for g in G.values():
            q = S[g].reshape(-1, 3)
            if np.ptp(q, 0).max() < .03: continue
            from scipy.spatial import ConvexHull
            xy = np.stack([q @ u, q @ v], 1); H = q[ConvexHull(xy).vertices]; T = np.array([(0, i, i + 1) for i in range(1, len(H) - 1)]); f = np.cross(H[T[0, 1]] - H[0], H[T[0, 2]] - H[0]) @ n; T = T if f > 0 else T[:, ::-1]; o += 1
            put(P, f'L0_Z{to}_{mat}', dict(P=(H - n * .0004).astype('f4'), N=np.tile(n, (len(H), 1)).astype('f4'), I=T.astype('i4'), ao=np.ones(len(H), 'f4')))
        log.append(f'  срез: {c} граней снято, крышек {o}')
    else: log.append(f'  срез: {c} граней снято')


pan_ = lambda k: re.match(r'L\d_Z([a-z]*)_', k)[1]
OPS = dict(copy=op_copy, ao=op_ao, bridge=op_bridge, cut=op_cut, flat=op_flat, plate=op_plate, to=op_to, mesh=op_mesh, patch=op_patch, disc=op_disc, tube=op_tube, graft=op_graft)
if __name__ == '__main__':
    A = [a for a in sys.argv[1:] if '=' not in a]; K = dict(a.split('=', 1) for a in sys.argv[1:] if '=' in a)
    if A == ['all']: A = sorted(x[:-4] for x in os.listdir(f'{cario.G}/assets/cars') if x.endswith('.glb'))
    from concurrent.futures import ProcessPoolExecutor
    if K.get('out'): os.makedirs(K['out'], exist_ok=True)
    for a in [a for a in A if len(a) == 1]: print(polish(a, None, f'{K["out"]}/{a}.glb' if K.get('out') else None), flush=True) # прежние лежат в одном cars.json: только по очереди
    A = [a for a in A if len(a) > 1]
    with ProcessPoolExecutor(int(K.get('n', 3))) as p:
        for r in [p.submit(polish, a, None, f'{K["out"]}/{a}.glb' if K.get('out') else None) for a in A]: print(r.result(), flush=True)
