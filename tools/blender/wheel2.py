"""Тормоза и край диска для own2.py: ровный тормозной диск с отверстиями, суппорт по радиусу диска, круглый борт обода.
Колесо лежит вокруг нуля: x наружу, y вверх, z вперёд. Радиусы и вылет берутся с родных деталей, поэтому ничего не задевает спицы."""
import re
import numpy as np
from cario import tris, join


def mesh(P, k, V, N, T, ao=1., col=None):
    if not len(T): return 0
    V, N, T = np.array(V, 'f8'), np.array(N, 'f8'), np.array(T, 'i4'); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
    g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); f = (g * N[T].mean(1)).sum(1) < 0; T[f] = T[f][:, [0, 2, 1]]
    q = dict(P=V.astype('f4'), N=N.astype('f4'), I=T, ao=np.full(len(V), ao, 'f4'))
    if col is not None: q['col'] = np.tile(np.array(col, 'f4'), (len(V), 1))
    if k in P:
        if ('col' in P[k]) != ('col' in q): q.pop('col', None) if 'col' in q else q.update(col=np.tile(P[k]['col'][:1], (len(V), 1)))
        P[k] = join(P[k], q)
    else: P[k] = q
    return len(T)


def turn(P, k, prof, n, ao=1., col=None):
    """тело вращения вокруг оси колеса: prof [(радиус, вылет)], лицом наружу, от оси к краю"""
    a = np.arange(n) / n * 2 * np.pi; c, s = np.cos(a), np.sin(a); V, N, T = [], [], []; e = np.arange(n); f = (e + 1) % n
    for (r0, x0), (r1, x1) in zip(prof, prof[1:]):
        b = len(V); l = np.hypot(r1 - r0, x1 - x0) or 1; nx, nr = (r1 - r0) / l, -(x1 - x0) / l
        for r, x in ((r0, x0), (r1, x1)): V += [(x, r * j, r * i) for i, j in zip(c, s)]; N += [(nx, nr * j, nr * i) for i, j in zip(c, s)]
        T += [t for i, j in zip(e, f) for t in ((b + i, b + n + i, b + n + j), (b + i, b + n + j, b + j))]
    T = [t for t in T if len({tuple(np.round(V[i], 6)) for i in t}) == 3]
    return mesh(P, k, V, N, T, ao, col)


def back(P, ax, r0, r1, lod='L0'):
    """насколько близко к диску подходят спицы между радиусами r0 и r1: самый внутренний вылет лицевых деталей"""
    x = [9.]
    for k, q in P.items():
        if not re.match(f'{lod}_Zsp{ax}_', k): continue
        t = tris(q); c = t.reshape(-1, 3); r = np.hypot(c[:, 1], c[:, 2]); m = (r > r0) & (r < r1) & (c[:, 0] > -.03)
        if m.any(): x.append(c[m, 0].min())
    return min(x)


def size(P, ax, lod='L0'):
    """радиус и вылет рабочей поверхности родного тормозного диска"""
    q = P[f'{lod}_Zdc{ax}_disc']; t = tris(q); c = t.mean(1); g = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); A = np.linalg.norm(g, axis=1); r = np.hypot(c[:, 1], c[:, 2]); R = np.percentile(np.hypot(q['P'][:, 1], q['P'][:, 2]), 97)
    m = (r > .55 * R) & (r < .97 * R) & (abs(g[:, 0]) > .8 * A); o = np.argsort(c[m, 0]); w = np.cumsum(A[m][o]); return float(R), float(c[m, 0][o][np.searchsorted(w, w[-1] * .7)]) if m.any() else 0.


def brake(P, ax, R=None, x=None, holes=1, hat=.012, cal=None, deg=34, out=None, gap=.004):
    """новый тормозной диск вместо родного на обеих ближних ступенях; cal: угол суппорта (0 спереди, 180 сзади) или None (родной остаётся)"""
    R0, x0 = size(P, ax); R = R or R0; x = x0 if x is None else x; n = 0; S = back(P, ax, .02, .5 * R); h = min(x + hat, S - .002); S1 = back(P, ax, .55 * R, R); x = min(x, S1 - .006) if S1 < 9 else x; h = max(h, x + .002)
    for lod, m in (('L0', 48), ('L1', 18)):
        P.pop(f'{lod}_Zdc{ax}_disc', None); k = f'{lod}_Zdc{ax}_disc'; G = f'{lod}_Zdc{ax}_gap'
        if lod == 'L0': n += turn(P, k, [(.012, h), (.44 * R, h), (.50 * R, h - .003), (.52 * R, x - .001), (.55 * R, x - .001), (.56 * R, x), (.985 * R, x), (R, x - .0015), (R, x - .010)], m, .95); n += turn(P, k, [(R, x - .020), (R, x - .030)], m, .8); n += turn(P, G, [(.985 * R, x - .0098), (.985 * R, x - .0202)], m, .5)
        else: n += turn(P, k, [(.012, h), (.50 * R, h), (.53 * R, x), (R, x), (R, x - .03)], m, .9)
        if holes and lod == 'L0':
            V, N, T = [], [], []
            for i in range(14):
                for j, f in enumerate((.65, .77, .89)):
                    a = (i + j * .28) / 14 * 2 * np.pi; b = len(V); c = (x + .0012, f * R * np.sin(a), f * R * np.cos(a)); V += [(c[0], c[1] + .0042 * np.sin(u), c[2] + .0042 * np.cos(u)) for u in np.arange(6) * np.pi / 3]; T += [(b, b + u, b + u + 1) for u in range(1, 5)]
            n += mesh(P, G, V, [(1, 0, 0)] * len(V), T, .5)
        if cal is not None: P.pop(f'{lod}_Zcl{ax}_caliper', None); n += caliper(P, ax, R, x, cal, deg, lod, out, gap)
    return f'{"зп"[ax]} R{R:.3f} x{x:.3f} ступица {h:.3f} спицы {S:.3f}/{S1:.3f} +{n}'


def caliper(P, ax, R, x, ang, deg, lod, out=None, gap=.004):
    """суппорт дугой по диску: скруглённая спина, фаски по торцам, поршни"""
    S = back(P, ax, .62 * R, 1.10 * R); o = min(x + .032, S - gap) if out is None else out; o = max(o, x + .006); d = o - x; k = f'{lod}_Zcl{ax}_caliper'
    F = [(.60, x + .002), (.625, o - .30 * d), (.67, o - .08 * d), (.74, o), (.98, o), (1.06, o - .012), (1.10, o - .026), (1.10, x - .045)] if lod == 'L0' else [(.60, x + .002), (.68, o), (1.0, o), (1.10, o - .02), (1.10, x - .04)]
    m = 14 if lod == 'L0' else 4; A = np.linspace(-1, 1, m + 1) * deg; e = .085; a0 = np.radians(ang); V, N, T = [], [], []; n = 0
    A = np.concatenate([[-deg - 2.2], A, [deg + 2.2]]) if lod == 'L0' else A
    def pt(a, i, end):
        f, u = F[i]; f = .84 + (f - .84) * (.93 if end else 1); u = u - (.007 if end and u > x + .004 else 0); t = a0 + np.radians(a); return np.array([u, f * R * np.sin(t), f * R * np.cos(t)])
    E = lambda j: lod == 'L0' and j in (0, len(A) - 1); W = np.array([[pt(a, i, E(j)) for i in range(len(F))] for j, a in enumerate(A)]) # угол, точка профиля
    for i in range(len(F) - 1):
        g = []
        for j in range(len(A) - 1): c = np.cross(W[j + 1, i] - W[j, i], W[j, i + 1] - W[j, i]); c = c / (np.linalg.norm(c) or 1); mid = W[j:j + 2, i:i + 2].mean((0, 1)); g.append(c)
        g = np.array(g); r = W[1:-1, i:i + 2].mean((0, 1)) * [0, 1, 1]; r = r / np.linalg.norm(r); w = np.array([1., 0, 0]) if i < len(F) - 2 else r
        if i == 0: w = w - .3 * r
        if (g @ w).mean() < 0: g = -g
        for j in range(len(A) - 1):
            b = len(V); q0 = g[j] if j == 0 or (lod == 'L0' and j == 1) else g[j] + g[j - 1]; q1 = g[j] if j == len(A) - 2 or (lod == 'L0' and j == len(A) - 3) else g[j] + g[j + 1]
            V += [W[j, i], W[j, i + 1], W[j + 1, i], W[j + 1, i + 1]]; N += [q0, q0, q1, q1]; T += [(b, b + 1, b + 3), (b, b + 3, b + 2)]
    for j, sg in ((0, -1), (len(A) - 1, 1)): # торцы
        b = len(V); t = a0 + np.radians(A[j]); nn = np.array([0, np.cos(t), -np.sin(t)]) * sg; V += list(W[j]) + [np.array([x - .045, *(W[j, 0, 1:])])]; N += [nn] * (len(F) + 1); T += [(b, b + i, b + i + 1) for i in range(1, len(F))]
    n += mesh(P, k, V, N, T, .95)
    if lod == 'L0':
        for s in ((-.55, .55) if deg < 30 else (-.62, 0, .62)): # крышки поршней
            t = a0 + np.radians(s * deg); c = np.array([o, .86 * R * np.sin(t), .86 * R * np.cos(t)]); u = np.arange(16) / 16 * 2 * np.pi; V, N, T = [], [], []; h = min(.0035, max(gap - .001, .001))
            for (r0, x0), (r1, x1) in zip([(.0, h), (.0145, h), (.017, 0)], [(.0145, h), (.017, 0)]):
                b = len(V); l = np.hypot(r1 - r0, x1 - x0); nx, nr = (r1 - r0) / l, -(x1 - x0) / l
                for r_, x_ in ((r0, x0), (r1, x1)): V += [c + [x_, r_ * np.sin(w), r_ * np.cos(w)] for w in u]; N += [(nx, nr * np.sin(w), nr * np.cos(w)) for w in u]
                T += [q for i in range(16) for q in (((b + i, b + 16 + i, b + 16 + (i + 1) % 16),) if r0 == 0 else ((b + i, b + 16 + i, b + 16 + (i + 1) % 16), (b + i, b + 16 + (i + 1) % 16, b + (i + 1) % 16)))]
            n += mesh(P, k, V, N, T, 1.)
    return n


def lip(P, ax, rr, mat='rim', n=56, w=.006, col=None, dx=.0):
    """круглый борт обода поверх гранёного края. rr: радиус посадки шины"""
    p = np.concatenate([q['P'] for k, q in P.items() if re.match(f'L0_Zsp{ax}_', k)]); r = np.hypot(p[:, 1], p[:, 2]); m = (r > .955 * rr) & (r < 1.03 * rr); x = float(np.percentile(p[m, 0], 99)) + dx
    a = turn(P, f'L0_Zsp{ax}_{mat}', [(rr - w, x - .004), (rr - w * .7, x + .001), (rr - w * .1, x + .0022), (rr + w * .5, x + .0008), (rr + w * .8, x - .003), (rr + w * .8, x - .018)], n, 1., col)
    return f'борт x{x:.3f} +{a}'


def shade(t, deg=38):
    """нормали россыпи граней [n,3,3]: острые рёбра остаются острыми, остальное гладко"""
    v = np.round(t.reshape(-1, 3) / 5e-5).astype('i8'); _, r = np.unique(v, axis=0, return_inverse=True); r = r.ravel(); f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); l = np.maximum(np.linalg.norm(f, axis=1), 1e-12); u = f / l[:, None]; o = np.argsort(r, kind='stable'); s = np.flatnonzero(np.r_[True, np.diff(r[o]) > 0, True]); N = np.repeat(u, 3, 0); c = np.cos(np.radians(deg))
    for a, b in zip(s, s[1:]):
        if b - a > 1: i = o[a:b]; k = i // 3; m = (u[k] @ u[k].T) > c; n = (m[:, :, None] * f[k][None]).sum(1); N[i] = n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
    return N


def spokes(P, ax, file, n=5, dx=0., keep=(.235, .06)):
    """спицы из подробного исходника: одна доля упрощена аккуратно и повёрнута n раз, поэтому все лучи одинаковые. Полка обода остаётся прежней"""
    import os; z = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), file)); g = 0
    for m in ('trim', 'chrome'):
        k = f'L0_Zsp{ax}_{m}'; q = P[k]; t = tris(q); c = t.mean(1); r = np.hypot(c[:, 1], c[:, 2]); old = np.percentile(r[c[:, 0] > .06], 99.5); s = np.concatenate([z[x] for x in z.files if x.startswith('s_' + m)]).astype('f8'); T = []
        for j in range(n): a = 2 * np.pi * j / n; T.append(s @ np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]))
        T = np.concatenate(T + [z['w_' + m].astype('f8')]); e = np.hypot(T.mean(1)[:, 1], T.mean(1)[:, 2]); K = old / np.percentile(e, 99.5) if m == 'trim' else K; T = T * [1, K, K] + [dx, 0, 0]
        from cario import sub
        b = sub(q, (r > keep[0]) & (c[:, 0] < keep[1])); col = np.median(q['col'], 0) if 'col' in q else None; P.pop(k)
        if b is not None: P[k] = b
        V, N = T.reshape(-1, 3), shade(T).reshape(-1, 3); _, i, j = np.unique(np.concatenate([np.round(V / 2e-5), np.round(N * 60)], 1).astype('i8'), axis=0, return_index=True, return_inverse=True); g += mesh(P, k, V[i], N[i], j.reshape(-1, 3), 1., col)
    return 'спицы %d оси: %d граней, масштаб %.3f' % (ax, g, K)


def cap(P, ax, src, dx, k=1., rmax=.05, cut=.05):
    """круглая заглушка ступицы с соседней марки (src: детали другой машины): прежний обломок убирается"""
    n = 0
    for lod in ('L0', 'L1'):
        q = f'{lod}_Zsp{ax}_metal'
        if q in P and len(P[q]['I']) < 9: P.pop(q)
        for m in ('metal', 'trim'):
            a = f'{lod}_Zsp0_{m}'
            if a not in src: continue
            t = tris(src[a]); f = np.hypot(t[:, :, 1], t[:, :, 2]).max(1) < rmax; I = src[a]['I'][f]; b = f'{lod}_Zsp{ax}_{m}'; g = {c: v[I.ravel()] for c, v in src[a].items() if c != 'I'}; p = g['P'].astype('f8'); g['P'] = np.stack([p[:, 0] + dx, p[:, 1] * k, p[:, 2] * k], 1).astype('f4'); g['I'] = np.arange(len(I) * 3).reshape(-1, 3).astype('i4'); P[b] = join(P[b], g) if b in P else g; n += len(I)
    return 'заглушка %d оси: %d граней' % (ax, n)


def resmooth(P, k, deg=40, sel=None):
    """нормали детали заново: у исходника они были рваные"""
    q = P[k]; t = tris(q); V, N = t.reshape(-1, 3), shade(t.astype('f8'), deg).reshape(-1, 3); e = {c: v[q['I'].ravel()] for c, v in q.items() if c not in 'PNI'}; _, i, j = np.unique(np.concatenate([np.round(V / 2e-5), np.round(N * 60)] + [np.round(np.asarray(v).reshape(len(V), -1) * 200) for v in e.values()], 1).astype('i8'), axis=0, return_index=True, return_inverse=True)
    P[k] = dict(P=V[i].astype('f4'), N=N[i].astype('f4'), I=j.reshape(-1, 3).astype('i4'), **{c: v[i] for c, v in e.items()})


def hub_rr(P, ax):
    """ступица Ghost: гладкий конус вместо зубчатого и чёрная заглушка с двумя буквами R"""
    from cario import sub
    x1 = 0
    for m in ('rim', 'metal'):
        k = f'L0_Zsp{ax}_{m}'; q = P[k]; t = tris(q); r = np.hypot(t[:, :, 1], t[:, :, 2]); f = (r.max(1) < .1055) & (t[:, :, 0].min(1) > .105); x1 = max(x1, t[f][:, :, 0].max()) if f.any() else x1; b = sub(q, ~f); P.pop(k)
        if b is not None: P[k] = b
        if k in P: resmooth(P, k, 42)
    d = x1 - .1421; k = f'L0_Zsp{ax}_rim'; pr = [(.0385, .1335), (.0425, .1335), (.0445, .1315), (.050, .1245), (.056, .1165), (.062, .1130), (.074, .1127), (.079, .1160), (.084, .1235), (.088, .1275), (.093, .1296), (.104, .1301), (.1055, .120)]
    n = turn(P, k, [(r, x + d) for r, x in pr], 48); n += turn(P, f'L0_Zsp{ax}_trim', [(0, .1385 + d), (.018, .1382 + d), (.030, .1365 + d), (.0385, .1335 + d)], 40, 1., (.012, .013, .013)); V, T = [], []
    R = [(0, 0, 0, 1), (0, 1, .62, 1), (.62, 1, .62, .52), (.62, .52, 0, .52), (.22, .52, .66, 0)]
    for ox, oy in ((-.0145, -.0045), (-.0035, -.0135)):
        for a, b, a1, b1 in R:
            p, q = np.array([ox + a * .018, oy + b * .018]), np.array([ox + a1 * .018, oy + b1 * .018]); e = q - p; e /= np.linalg.norm(e); w = np.array([-e[1], e[0]]) * .0012; p, q = p - e * .0012, q + e * .0012; j = len(V)
            for c in (p - w, q - w, q + w, p + w): V.append((np.interp(np.hypot(*c), (0, .018, .030, .0385), (.1385, .1382, .1365, .1335)) + d + .0007, c[1], -c[0]))
            T += [(j, j + 1, j + 2), (j, j + 2, j + 3)]
    n += mesh(P, f'L0_Zsp{ax}_chrome', V, [(1, 0, 0)] * len(V), T, 1.); return 'ступица %d оси +%d' % (ax, n)
