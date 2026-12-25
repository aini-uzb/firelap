"""Готовый обвес из архива деталей (D:/GameTools/blink_parts, папка 4) на машину конвейера: карбоновая губа, пороги, диффузор, воздухозаборник.
Детали сделаны по тем же моделям, но в своих мерах: место каждой находим по самому кузову лучами.
Номера вариантов общие с game/parts.js: губа sl6, пороги sk5, диффузор df5, капот hd8."""
import blink, blinkio, real, os, math, re
from lib import *
from real import in_wheel, faces_in
P4 = 'D:/GameTools/blink_parts/4 Сделано мной'
NUM = dict(sl=6, sk=5, df=5, hd=8)
SCALE = 1.03 # детали сделаны по машине в натуральную величину, наши на 5 % крупнее


def body(res):
    """наружный кузов ближней ступени одной сеткой для лучей"""
    return cast_bvh([q for k, q in res.items() if k.startswith('L0_Z') and k.split('_')[-1] in ('paint1', 'paint2', 'trim', 'gloss', 'carbon') and k.split('_')[1][1:] not in ('st', 'in', 'y', 'f') and not re.match(r'Z(sp|ty|dc|cl)', k.split('_')[1])])


def ray(b, o, d, far=6):
    h = b.ray_cast(Vector([float(v) for v in o]), Vector(d), far)
    return None if h[0] is None else np.array(h[0])


def med(L): return float(np.median(L)) if len(L) else 0.


def outward(P, N):
    """грани лицом наружу: у части деталей обход вершин вывернут"""
    c = blinkio.pieces(P.astype('f4'), np.zeros(len(P), 'i8'), 2e-4)
    P, N = P.copy(), N.copy()
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    for j in np.unique(c):
        f = c == j
        m = P[f].mean(1)
        if ((m - m.mean(0)) * n[f]).sum() < 0: P[f] = P[f][:, ::-1]; N[f] = N[f][:, ::-1]; n[f] *= -1
    bad = (N.mean(1) * n).sum(1) < 0
    N[bad] *= -1
    return P, N


def seat(key, P, b, A, H4):
    """ставит деталь на место по самому кузову: губа чуть впереди бампера, порог под дверью между колёсами, диффузор под кормой.
    P россыпь, b лучи по кузову, A точки кузова"""
    V = P.reshape(-1, 3).copy()
    lo, hi = V.min(0), V.max(0)
    zf, zr, RF, RB = H4[0][1], H4[2][1], H4[0][2], H4[2][2]
    if key == 'sk': # обе стороны сразу, зеркально
        z0, z1 = zr + RB + .075, zf - RF - .075
        V[:, 2] = z0 + (V[:, 2] - lo[2]) * (z1 - z0) / (hi[2] - lo[2])
        q = A[(np.abs(A[:, 0]) > .55) & (A[:, 2] > z0) & (A[:, 2] < z1)]
        ys = float(np.percentile(q[:, 1], 1))
        V[:, 1] += ys + .045 - np.percentile(V[:, 1], 60)
        sb = cast_bvh([dict(P=V, I=np.arange(len(V)).reshape(-1, 3))])
        d = []
        for z in np.linspace(z0 + .1, z1 - .25, 12):
            for sg in (-1, 1):
                x = ray(b, (sg * 2, ys + .045, z), (-sg, 0, 0))
                m = [ray(sb, (sg * 2, y, z), (-sg, 0, 0)) for y in np.linspace(ys - .06, ys + .05, 7)]
                m = [abs(v[0]) for v in m if v is not None]
                if x is not None and m: d.append(abs(x[0]) - max(m))
        V[:, 0] += np.sign(V[:, 0]) * (med(d) + .024)
        return V.reshape(-1, 3, 3)
    fr = key == 'sl'
    q = A[(A[:, 2] > zf + RF + .05) if fr else (A[:, 2] < zr - RB - .12)]
    mid = q[np.abs(q[:, 0]) < .45]
    yb = float(np.percentile(mid[:, 1], 1.5))
    low = q[(q[:, 1] < yb + .10)]
    if fr:
        w = float(np.percentile(np.abs(low[:, 0]), 99.5)) + .012
        V[:, 0] *= w / max(abs(lo[0]), hi[0])
    V[:, 1] += yb + (.020 if fr else .030) - np.percentile(V[:, 1], 75 if fr else 90)
    sb = cast_bvh([dict(P=V, I=np.arange(len(V)).reshape(-1, 3))])
    sg = 1 if fr else -1
    d = []
    for x in np.linspace(-.62, .62, 15) if fr else np.linspace(-.2, .2, 7):
        z = ray(b, (x, yb + .035, sg * 4), (0, 0, -sg))
        m = [ray(sb, (x, y, sg * 4), (0, 0, -sg)) for y in np.linspace(yb - .07, yb + .02, 7)]
        m = [v[2] * sg for v in m if v is not None]
        if z is not None and m: d.append(z[2] * sg - max(m))
    V[:, 2] += sg * (med(d) + (.030 if fr else -.012))
    return V.reshape(-1, 3, 3)


def kit(s, res, H4, cfg):
    o, have = {}, {}
    n = s.r['file']
    b = body(res)
    A = np.concatenate([q['P'][np.unique(q['I'])] for k, q in res.items() if k.startswith('L0_Z') and k.split('_')[1] in ('Z', 'Zb', 'Zu', 'Zh') and k.split('_')[-1] in ('paint1', 'paint2', 'trim', 'gloss', 'carbon')])
    f1, f2 = f'{P4}/Карбоновый обвес/{n}.glb', f'{P4}/Воздухозаборник на капот/{n}.glb'
    skip = s.r.get('nokit', [])
    if os.path.exists(f1):
        g = blinkio.Glb(f1)
        c = blinkio.pieces(g.P, np.zeros(len(g.P), 'i8'), 2e-4)
        part = {}
        for j in np.unique(c):
            f = np.nonzero(c == j)[0]
            q = g.P[f].reshape(-1, 3)
            m = (q.min(0) + q.max(0)) / 2
            key = 'df' if m[2] < -1.2 else 'sk' if abs(m[0]) > .45 and abs(m[2]) < 1.05 else 'sl' if m[2] > .9 else None
            if key and key not in skip: part.setdefault(key, []).append(f)
        for key, L in part.items():
            f = np.concatenate(L)
            P = seat(key, g.P[f].astype('f8') * (1 if key == 'sk' else SCALE), b, A, H4)
            mt = 'trim' if blink.lum(g.mats[int(g.M[f][0])]['col']) < .05 else 'k'
            P, N = outward(P, g.N[f])
            e = blinkio.index(P.astype('f4'), N)
            y = float(e['P'][:, 1].min())
            if y < .062: e['P'][:, 1] += .062 - y if y > .03 else 0; e['P'][:, 1] = np.maximum(e['P'][:, 1], .062) # ниже дороги обвеса нет
            t = faces_in(e, lambda p: np.any([in_wheel(p, (h[0], h[1], h[2] + .004, h[3]), i_ < 2, h[3] + .006) for i_, h in enumerate(H4)], 0)) # что задело бы колесо, убираем
            e = {**e, 'I': e['I'][~t]}
            if len(e['I']):
                o[f'L0_Zk{key}{NUM[key]}_{mt}'] = e
                have[key] = [NUM[key]]
    if os.path.exists(f2) and 'hd' not in skip:
        g = blinkio.Glb(f2)
        V = (g.P.astype('f8') * SCALE).reshape(-1, 3)
        hood = b
        top = lambda x, z: (lambda h: h[1] if h is not None else np.nan)(ray(hood, (x, 3, z), (0, -1, 0)))
        lo, hi = V.min(0), V.max(0)
        # край в плане: самые низкие точки по контуру. По ним находим высоту и наклон капота
        E = []
        for a_ in np.linspace(0, math.tau, 40, endpoint=False):
            d = np.array([math.cos(a_), math.sin(a_)])
            q = V[:, [0, 2]] - [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2]
            far = q @ d
            m = np.nonzero(far > far.max() - .02)[0]
            E.append(m[np.argmin(V[m, 1])])
        E = V[np.unique(E)]
        y = np.array([top(x, z) for x, z in E[:, [0, 2]]])
        ok = ~np.isnan(y)
        if ok.sum() >= 5:
            zc = float(E[ok, 2].mean())
            M = np.c_[np.ones(ok.sum()), E[ok, 2] - zc]
            k = np.linalg.lstsq(M, y[ok] - E[ok, 1], rcond=None)[0]
            V[:, 1] += k[0] + k[1] * (V[:, 2] - zc) - .004
            # самый низ повторяет выпуклость капота, верх остаётся ровным
            yh = np.array([top(x, z) for x, z in V[:, [0, 2]].tolist()])
            base = V[:, 1] - yh
            t = np.clip(1 - np.nan_to_num(base, nan=1) / .035, 0, 1) * (np.nan_to_num(base, nan=1) > -.05)
            V[:, 1] += np.where(np.isnan(yh), 0, (-.004 - base) * t)
            s.say('воздухозаборник на капоте: по высоте %.1f см, наклон %.1f°' % (k[0] * 100, math.degrees(math.atan(k[1]))))
            P, N = outward(V.reshape(-1, 3, 3).astype('f4'), g.N)
            for j, m in enumerate(g.mats):
                f = g.M == j
                if not f.any(): continue
                nm = m['name'].lower()
                mt = 'paint1' if 'окра' in nm or j == int(np.argmax(np.bincount(g.M))) else 'gap' if 'решёт' in nm or 'сет' in nm else 'gloss'
                e = blinkbuild_fit(blinkio.index(P[f], N[f]), 3600 if mt == 'paint1' else 600)
                k_ = f'L0_Zkhd{NUM["hd"]}_{mt}'
                o[k_] = merge([o.get(k_), e])
            have['hd'] = [NUM['hd']]
    # затенение: деталь на своём месте среди кузова
    if o:
        bb = cast_bvh([q for k, q in res.items() if k.startswith('L0_Z') and k.split('_')[-1] not in blink.CLEAR and '_Zy_' not in k and not re.match(r'Z(sp|ty|dc|cl)', k.split('_')[1])] + list(o.values()))
        import blinkbuild
        for k, q in o.items():
            blinkbuild.ao(q, bb, 18, .3, .95)
            if k.endswith('_trim'): q['col'] = np.tile([.014, .014, .015], (len(q['P']), 1)).astype('f4')
        cfg['kit'] = have
        s.say('детали мастерской:', {k: len(q['I']) for k, q in o.items()})
    return o


def blinkbuild_fit(q, n):
    import blinkbuild
    return blinkbuild.fit(q, n, 1e-6)
