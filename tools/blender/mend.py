"""Мелкий ремонт готовых машин: задние фонари с глубиной, дырки в кузове, рябь. После lite.py и до kit_put.py:
python tools/blender/mend.py коды|all [src=папка]   (по умолчанию берёт tools/blender/out/lite и кладёт в game/assets/cars)"""
import json, os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from cario import sub, tris, mid, area, pieces
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); REC = json.load(open(f'{HERE}/blink.json', encoding='utf8'))

def add(P, k, V, N, T, col=None):
    """новые грани в деталь k, поля точек подбираются по тому, что там уже есть"""
    n = len(V)
    if not n or not len(T): return 0
    q = dict(P=np.asarray(V, 'f4'), N=np.asarray(N, 'f4'), I=np.asarray(T, 'i4'), ao=np.full(n, .9, 'f4'))
    if col is not None: q['col'] = np.tile(np.array(col, 'f4'), (n, 1))
    t = P.get(k)
    if t is not None:
        for e in {*t, *q} - {'P', 'N', 'I'}:
            for c, o in ((t, q), (q, t)):
                if e not in c: c[e] = np.full((len(c['P']),) + o[e].shape[1:], {'ao': .9, 'col': .02}.get(e, 0), 'f4')
        q = {**{e: np.concatenate([t[e], q[e]]) for e in t if e != 'I'}, 'I': np.concatenate([t['I'], q['I'] + len(t['P'])]).astype('i4')}
    P[k] = q
    return len(T)

def clip(V, N, T, box):
    """куски граней внутри прямоугольника по x и y, края ровные"""
    x0, x1, y0, y1 = box; oV, oN, oT = [], [], []; t = V[T]
    for f in np.nonzero((t[:, :, 0].max(1) > x0) & (t[:, :, 0].min(1) < x1) & (t[:, :, 1].max(1) > y0) & (t[:, :, 1].min(1) < y1))[0]:
        p = np.concatenate([V[T[f]], N[T[f]]], 1)
        for a, s, c in ((0, 1, x0), (0, -1, -x1), (1, 1, y0), (1, -1, -y1)):
            d = p[:, a] * s - c; o = []
            for i in range(len(p)):
                j = (i + 1) % len(p)
                if d[i] >= 0: o.append(p[i])
                if (d[i] >= 0) != (d[j] >= 0): o.append(p[i] + (p[j] - p[i]) * d[i] / (d[i] - d[j]))
            p = np.array(o)
            if len(p) < 3: break
        if len(p) < 3: continue
        b = len(oV); oV += list(p[:, :3]); oN += list(p[:, 3:]); oT += [(b, b + i, b + i + 1) for i in range(1, len(p) - 1)]
    return np.array(oV).reshape(-1, 3), np.array(oN).reshape(-1, 3), np.array(oT, 'i4').reshape(-1, 3)

def weld(q):
    _, u, r = np.unique(np.round(q['P'] / 2e-4).astype('i8'), axis=0, return_index=True, return_inverse=True); return u, r.ravel()

def lamp(P, l, cells, deep=.03, big=.02):
    """плоская красная плашка превращается в фонарь: снаружи красное стекло, внутри светящиеся ячейки, за ними тёмный корпус со стенками"""
    k = l + '_Z_brake'; q = P[k]; pc = pieces(q); A = area(q); n = np.bincount(pc, A); on = n[pc] > big; S = sub(q, on); rest = [m for m in np.unique(pc) if n[m] <= big]
    P.pop(k)
    if l == 'L0' and rest and 0: P[k] = sub(q, ~on)
    u, r = weld(S); V = S['P'][u].astype('f8'); T = r[S['I']]; f = V[T]; fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); N = np.zeros_like(V)
    for a in range(3): np.add.at(N, T[:, a], fn)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    # внутрь идём почти строго вперёд по машине, чтобы на загнутом углу стенки не вылезали из борта
    N = np.where(((N * np.stack([np.sign(V[:, 0]) * .6, 0 * V[:, 0], 0 * V[:, 0] - 1], 1)).sum(1) < 0)[:, None], -N, N) # часть плашки вывернута наизнанку
    D = N * .5 + np.array([0, 0, -.5]); D /= np.linalg.norm(D, axis=1, keepdims=True); s = np.sign(V[:, 0]); lens = add(P, l + '_Z_lensr', V, N, T)
    B = V - D * deep; add(P, l + '_Z_gloss', B, N, T, (.030, .004, .005))
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); w, c = np.unique(e, axis=0, return_counts=True); w = w[c == 1]; j = len(w)
    if j: a, b = w.T; add(P, l + '_Z_gloss', np.concatenate([V[a], V[b], B[b], B[a]]), np.concatenate([N[a], N[b], N[b], N[a]]), np.concatenate([np.stack([np.arange(j), np.arange(j) + j, np.arange(j) + 2 * j], 1), np.stack([np.arange(j), np.arange(j) + 2 * j, np.arange(j) + 3 * j], 1), np.stack([np.arange(j) + 2 * j, np.arange(j) + j, np.arange(j)], 1), np.stack([np.arange(j) + 3 * j, np.arange(j) + 2 * j, np.arange(j)], 1)]), (.05, .006, .007))
    m = 0
    for x0, x1, y0, y1, d, mat in cells:
        for sg in ((1, -1) if x1 > 0 and x0 >= 0 else (0,)):
            v, nn, t = clip(V - D * d, N, T, (x0, x1, y0, y1) if sg >= 0 else (-x1, -x0, y0, y1))
            if len(t): m += add(P, f'{l}_Z_{mat}', v, nn, t, {'gloss': (.20, .012, .014), 'chrome': (.5, .5, .5)}.get(mat))
    return f'{l} фонарь: стекло {lens} гр, ячейки {m} гр'
def rows(x0, x1, w, Y, d, mat='brake', gap=.006):
    n = max(1, int(round((x1 - x0) / w))); s = (x1 - x0) / n
    return [(x0 + i * s + gap / 2, x0 + (i + 1) * s - gap / 2, y0, y1, d, mat) for i in range(n) for y0, y1 in Y]
def lamps(P, i):
    out = []
    for l in ('L0', 'L1'):
        f = l == 'L0'
        if i == 'nsx': # во всю корму: по бокам два ряда ячеек, в середине отражатель в мелкую планку
            c = rows(.27, .76, .098 if f else .49, [(.722, .792), (.800, .868), (.876, .944)] if f else [(.722, .79), (.80, .944)], .016) + (rows(0, .26, .13, [(y, y + .010) for y in np.arange(.738, .86, .0165)], .020, 'gloss', .004) if f else [(0, .26, .74, .85, .02, 'gloss')]) + [(0, .255, .792, .803, .012, 'brake')]
        elif i == 'b1m': # три светящиеся полосы, между ними тёмное, у внутреннего края светлый отражатель
            c = rows(.47, .79, .32, [(.872, .893), (.908, .929), (.944, .965)], .015)
        else: # ряд узких наклонных ячеек и сплошная нижняя линия
            c = rows(.34, .85, .030 if f else .17, [(.852, .925)], .015, gap=.010) + [(.34, .85, .826, .842, .012, 'brake')]
        out.append(lamp(P, l, c, {'nsx': .032, 'b1m': .028, 'rs5': .021}[i]))
    return '; '.join(out)

def plug(P, part, x, box, size=.05, d=.0025, step=.006):
    """дырки в борту закрываются куском краски на 4 мм глубже поверхности. x сторона, box: z0 z1 y0 y1"""
    ks = [k for k in P if k.startswith('L0_Z') and '_Zk' not in k and re.search('paint|gloss|carbon', k)]; Z = cario.raster(P, ks, ax=(2, 1, 0), sg=x, x0=box[0], x1=box[1], y0=box[2], y1=box[3], d=d, near=.3)[0]
    c = nd.grey_closing(np.where(Z < 0, 0, Z), size=(int(size / d) | 1,) * 2); hole = (c - Z > .012) & (c > .5); hole = nd.binary_opening(hole, iterations=1); m = nd.distance_transform_edt(~hole) * d < .010; m &= c > .5
    n = int(step / d) or 1; c = nd.gaussian_filter(c, 2); H, W = m.shape; I = {}; V, T = [], []
    for i in range(0, H - n, n):
        for j in range(0, W - n, n):
            if not m[i:i + n, j:j + n].any(): continue
            a = [];
            for p, q in ((i, j), (i, j + n), (i + n, j + n), (i + n, j)):
                if (p, q) not in I: I[p, q] = len(V); V.append((x * (c[p, q] - .004), box[2] + (p + .5) * d, box[0] + (q + .5) * d))
                a.append(I[p, q])
            T += [(a[0], a[2], a[1]), (a[0], a[3], a[2])] if x > 0 else [(a[0], a[1], a[2]), (a[0], a[2], a[3])]
    if not T: return 'дырок нет'
    gy, gz = np.gradient(c, d); N = np.array([(x, -gy[p], -gz[p]) for p in I]); N /= np.linalg.norm(N, axis=1, keepdims=True)
    add(P, part, V, N, T); return f'закрыто дырок {hole.sum() * d * d * 1e4:.1f}см2, {len(T)} гр'

def calm(P, box, n=40, l='L0'):
    """рябь на пороге: точки сглаживаются только вбок, края области стоят на месте"""
    out = 0
    for k in [k for k in P if re.match(l + r'_Z[a-z]?_paint1$', k)]:
        q = P[k]; u, r = weld(q); V = q['P'][u].astype('f8'); m = (np.abs(V[:, 0]) > box[0]) & (V[:, 1] > box[1]) & (V[:, 1] < box[2]) & (V[:, 2] > box[3]) & (V[:, 2] < box[4])
        if m.sum() < 20: continue
        T = r[q['I']]; e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = e[m[e].any(1)]; ed = np.sort(e, 1); w, c = np.unique(ed, axis=0, return_counts=True); fix = np.zeros(len(V), bool); fix[w[c == 1].ravel()] = 1
        a, b = np.concatenate([w, w[:, ::-1]]).T; g = np.minimum.reduce([(V[:, 1] - box[1]) / .02, (box[2] - V[:, 1]) / .02, (V[:, 2] - box[3]) / .06, (box[4] - V[:, 2]) / .06]).clip(0, 1) * m * ~fix; W = 1 / np.maximum(np.linalg.norm(V[a] - V[b], axis=1), .002); den = np.bincount(a, W, len(V)); X = V[:, 0].copy()
        for i in range(n):
            for s in (.6, -.61): s0 = np.bincount(a, W * X[b], len(V)) / np.maximum(den, 1e-9); X = X + g * s * np.where(den > 0, s0 - X, 0)
        out = max(out, np.abs(X - V[:, 0]).max()); V[:, 0] = X; q['P'] = V[r].astype('f4'); f = V[T]; fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); N = np.zeros_like(V)
        for j in range(3): np.add.at(N, T[:, j], fn)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); t = g[r][:, None]; o = q['N'] * (1 - t) + N[r] * t; keep = (q['N'] * N[r]).sum(1) > .2; q['N'] = np.where(keep[:, None], o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9), q['N']).astype('f4')
    return f'рябь снята, сдвиг до {out * 1000:.1f} мм'

# подъёмные фары: углы крышки в плане [зад у середины, зад у края, перед у края, перед у середины] (x, z), угол подъёма, высота передней стенки, фары в долях ширины (от, до), круглые
POD = {
    'nsx': ([(.516, 1.660), (.780, 1.642), (.747, 1.968), (.500, 2.010)], 27, .150, [(.08, .92)], 0),
    'f348': ([(.430, 1.808), (.727, 1.786), (.709, 2.026), (.424, 2.092)], 31, .150, [(.05, .485), (.515, .95)], 0),
}
def pods(P, info, i):
    """крышка с фарами, которая ночью поднимается вокруг заднего края: Zp крышка, стенки и фары (в игре вращаются), Zq тёмная ниша под ней (видна, пока крышка открыта). Кузов не режется"""
    C, deg, hh, U, rnd = POD[i]; C = np.array(C); th = np.radians(deg); d = .002; x0, x1, z0, z1 = C[:, 0].min() - .03, C[:, 0].max() + .03, C[:, 1].min() - .03, C[:, 1].max() + .03
    H = cario.raster(P, [k for k in P if re.match('L0_Z[a-z]?_paint', k)], ax=(0, 2, 1), sg=1, x0=x0, x1=x1, y0=z0, y1=z1, d=d, near=-9)[0]; H = np.where(H < -1, np.nan, H); H = np.where(np.isnan(H), np.nanmedian(H), H)
    H = nd.gaussian_filter(nd.median_filter(nd.grey_closing(H, size=(13, 13)), 15), 5)
    def at(x, z): return nd.map_coordinates(H, [(np.asarray(z) - z0) / d - .5, (np.asarray(x) - x0) / d - .5], order=1, mode='nearest')
    def plan(u, v): return ((C[0] * (1 - u)[..., None] + C[1] * u[..., None]) * (1 - v)[..., None] + (C[3] * (1 - u)[..., None] + C[2] * u[..., None]) * v[..., None])
    zp = C[:2, 1].mean(); yp = float(at([C[:2, 0].mean()], [zp])[0]) - .004; cs, sn = np.cos(th), np.sin(th)
    up = lambda V: np.stack([V[:, 0], yp + (V[:, 1] - yp) * cs + (V[:, 2] - zp) * sn, zp + (V[:, 2] - zp) * cs - (V[:, 1] - yp) * sn], 1)
    dn = lambda V: np.stack([V[:, 0], yp + (V[:, 1] - yp) * cs - (V[:, 2] - zp) * sn, zp + (V[:, 2] - zp) * cs + (V[:, 1] - yp) * sn], 1)
    def put(k, V, T, col=None): # грани по две стороны машины; нормали плоские, у сетки с общими точками сглаженные
        V = np.asarray(V, 'f8').reshape(-1, 3); T = np.asarray(T).reshape(-1, 3); f = V[T]; fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); N = np.zeros_like(V)
        for a in range(3): np.add.at(N, T[:, a], fn)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); m = np.array([-1, 1, 1]); add(P, k, V, N, T, col); add(P, k, V * m, N * m, T[:, ::-1], col)
    def grid(a, b): return np.array([t for r in range(a - 1) for c in range(b - 1) for p in [r * b + c] for t in ((p, p + b + 1, p + 1), (p, p + b, p + b + 1))]) # строки назад-вперёд, столбцы от середины к краю
    n = 0
    for l, a, b in (('L0', 14, 14), ('L1', 6, 6)):
        v, u = np.meshgrid(np.linspace(0, 1, a), np.linspace(0, 1, b), indexing='ij'); X = plan(u, v); Y = at(X[..., 0], X[..., 1]); lid = np.stack([X[..., 0], Y + .0015, X[..., 1]], -1); g = grid(a, b); q = lid.copy(); q[..., 1] += .002 if l == 'L0' else .008
        put(l + '_Zq_gap', q.reshape(-1, 3), g); put(l + '_Zp_paint1', lid.reshape(-1, 3), g); O = up(lid.reshape(-1, 3)).reshape(a, b, 3) # дальше всё строится в поднятом виде и опускается обратно
        def wall(k, R, col=None, flip=0): R = np.array(R); s = R.shape; T = grid(s[0], s[1]); put(k, dn(R.reshape(-1, 3)), T[:, ::-1] if flip else T, col)
        E = O[-1]; down = lambda L, h: L + np.array([0, -h, 0.])
        dark = (.012, .012, .013); wall(l + '_Zp_paint1', [E, down(E, .014)]) # отбортовка крышки
        for j, fl in ((0, 0), (-1, 1)): S = O[:, j].copy(); wall(l + '_Zp_paint1', [S, down(S, .014)], None, fl); I = S + np.array([.008 if j == 0 else -.008, -.012, 0]); wall(l + '_Zp_gloss', [I, I - np.stack([0 * v[:, 0], .02 + (hh - .02) * v[:, 0], 0 * v[:, 0]], 1)], dark, fl)
        # передняя стенка: рамка, в ней утопленные фары
        def F(s, t, dz=0): s = np.asarray(s, 'f8'); p = np.stack([np.interp(s, np.linspace(0, 1, b), E[:, c]) for c in range(3)], -1); p[..., 1] -= .012 + np.asarray(t) * (hh - .012); p[..., 2] += dz - .012; return p
        W = np.linalg.norm(E[-1] - E[0]); h = hh - .012; T0, T1 = .05, .72; wall(l + '_Zp_gloss', [F(np.linspace(0, 1, b), 0 * np.linspace(0, 1, b), -.034), F(np.linspace(0, 1, b), 0 * np.linspace(0, 1, b) + 1, -.034)], dark)
        wall(l + '_Zp_gloss', [F(np.linspace(0, 1, b), 0 * np.linspace(0, 1, b) + T1, 0), F(np.linspace(0, 1, b), 0 * np.linspace(0, 1, b) + 1, 0)], dark)
        m = 28 if l == 'L0' else 12; an = np.linspace(0, 2 * np.pi, m + 1)
        for s0, s1 in U:
            c0, c1 = (s0 + s1) / 2, (T0 + T1) / 2; ew, eh = (s1 - s0) / 2, (T1 - T0) / 2; p = 2.0 if rnd else 7.0; k = (np.abs(np.cos(an)) ** p + np.abs(np.sin(an)) ** p) ** (-1 / p); r = lambda e, dz: F(c0 + ew * e * k * np.cos(an), c1 - eh * e * k * np.sin(an), dz)
            o, i1 = r(1, .002), r(.90, -.004); wall(l + '_Zp_gloss', [o, i1], (.02, .02, .022)); wall(l + '_Zp_chrome', [i1, r(.70, -.026)], (.62, .62, .64)); wall(l + '_Zp_chrome', [r(.70, -.026), r(.44, -.030)], (.62, .62, .64))
            for name, e, dz in (('head', .44, -.024), ('lens', .92, 0)):
                R = r(e, dz); V = np.concatenate([R[:-1], R[:-1].mean(0)[None]]); put(f'{l}_Zp_{name}', dn(V), [(j, (j + 1) % m, m) for j in range(m)])
        n = sum(len(q['I']) for k, q in P.items() if re.match(l + '_Z[pq]_', k)) if l == 'L0' else n
    e = F(.5, (T0 + T1) / 2, .02); info['pod'] = [round(float(x), 4) for x in (yp, zp, th, e[0], e[1], e[2])]
    return f'подъёмные фары {n} гр, ось y {yp:.3f} z {zp:.3f}, открыты на {deg}°, свет {info["pod"][3:]}'

def wheel(P, info, k, box, tilt=(0, .34, -.94), up=(0, 0, 0), black=0):
    """руль, слитый с салоном, становится отдельной деталью и крутится: куски детали k целиком внутри box (x0 x1 y0 y1 z0 z1)"""
    q = P[k]; pc = pieces(q); on = np.zeros(len(pc), bool)
    for n in np.unique(pc): v = q['P'][q['I'][pc == n]].reshape(-1, 3); on |= (pc == n) & bool((v.min(0) > box[::2]).all() and (v.max(0) < box[1::2]).all())
    w = sub(q, on); P[k] = sub(q, ~on); w = {**w, 'P': (w['P'] + np.array(up)).astype('f4')}
    if black: w['col'] = np.tile(np.array((.014, .014, .016), 'f4'), (len(w['P']), 1)) # руль одного цвета с панелью из салона не виден
    P['L0_Zst_' + ('gloss' if black else k.split('_')[-1])] = w; c = (w['P'].min(0) + w['P'].max(0)) / 2; info['stc'] = [round(float(x), 3) for x in c]; info['sta'] = list(tilt); return f'руль отделён: {len(w["I"])} гр, место {info["stc"]}'
def lend(P, info, frm, c):
    """руль с другой машины на место c (у модели своего нет); надписи с чужой картинки становятся чёрными"""
    Q, o, _ = cario.load(f'{HERE}/out/lite/{frm}.glb'); d = np.array(c) - np.array(o['stc']); n = 0
    for k, q in Q.items():
        if not k.startswith('L0_Zst_'): continue
        q = dict(q); q['P'] = (q['P'] + d).astype('f4')
        if k.endswith('_tex'): k = 'L0_Zst_gloss'; q.pop('uv', None); q['col'] = np.tile(np.array((.016, .016, .018), 'f4'), (len(q['P']), 1))
        P[k] = q; n += len(q['I'])
    info['stc'] = [round(float(x), 3) for x in c]; info['sta'] = o['sta']; return f'руль от {frm}: {n} гр'

def mount(P, info, i):
    """на какой панели стоят номер и трубы: оторвался бампер, вместе с ним уходят номер и огонь выхлопа. Пишется двумя буквами: панель номера, панель труб (_ кузов)"""
    r = {**info, **REC.get(i, {})}; ks = [k for k in P if re.match('L0_Z[a-z]?_', k) and '_Zk' not in k and not re.search('_Z[yf]_|glass|lens', k)]; let = np.array([(lambda m: m[1] or '_')(re.match('L0_Z([a-z]?)_', k)) for k in ks])
    def who(x0, x1, y0, y1, near, z=None, dz=.1):
        d = .005; D, W, _ = cario.raster(P, ks, ax=(0, 1, 2), sg=-1, x0=x0, x1=x1, y0=y0, y1=y1, d=d, near=near); m = (W >= 0) & (D > -5)
        if z is not None: m &= np.abs(-D - z) < dz
        if not m.any(): return '_'
        u, c = np.unique(let[W[m]], return_counts=True); return str(u[c.argmax()])
    py, ps = r.get('plate'), r.get('ps') or 1; a = who(-.25 * ps, .25 * ps, py - .055 * ps, py + .055 * ps, 0) if py else '_'
    pp = REC.get(i, {}).get('pipes') or [[x, info['py'], info['pz']] for x in info.get('pipes', [])]; b = [who(x - .07, x + .07, y - .07, y + .07, 0, z, .12) for x, y, z in pp]
    info['on'] = a + (max(set(b), key=b.count) if b else '_'); return 'номер и трубы: ' + info['on']

DO = {
    'nsx': [lambda P: lamps(P, 'nsx')], 'b1m': [lambda P: lamps(P, 'b1m'), lambda P, info: lend(P, info, 'm4', (.42, .922, .415))], 'p1gtr': [lambda P, info: wheel(P, info, 'L0_Z_accent', (.25, .53, .57, .745, .54, .635), up=(0, .05, -.03), black=1)], 'rs5': [lambda P: lamps(P, 'rs5')],
    'r34': [lambda P: plug(P, 'L0_Zu_paint1', 1, (-2.35, -1.80, .14, .46)), lambda P: plug(P, 'L0_Zu_paint1', -1, (-2.35, -1.80, .14, .46))],
    'm6': [lambda P: calm(P, (.70, .16, .43, -.98, 1.12)), lambda P: calm(P, (.70, .16, .43, -.98, 1.12), l='L1')],
}
def mend(i, src):
    P, info, im = cario.load(f'{src}/{i}.glb'); log = [f(P, info) if f.__code__.co_argcount > 1 else f(P) for f in DO.get(i, [])] + ([pods(P, info, i)] if i in POD else []) + [mount(P, info, i)]; p = cario.path(i)
    if os.path.exists(p): os.remove(p) # копия с жёсткой ссылкой не должна измениться у соседей
    cario.save(i, P, info, im); return '; '.join(log) or 'без правок'
if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if '=' not in x]; src = next((x[4:] for x in sys.argv if x.startswith('src=')), f'{HERE}/out/lite'); ids = [f[:-4] for f in sorted(os.listdir(src)) if f.endswith('.glb')] if a == ['all'] else a
    for i in ids: print(i, mend(i, src), flush=True)
