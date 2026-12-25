"""Колёса: шина с протектором, шесть видов дисков, тормоза. blender -b -P wheels.py -- <куда.npz>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
R = .362
def tyre(hi):
    n = 132 if hi else 44
    half = [(.262, .100), (.268, .118), (.279, .129), (.286, .1375), (.292, .1395), (.300, .1385), (.318, .1415), (.334, .1400), (.346, .1335), (.3555, .1215), (.3590, .1080), (.3600, .0920), (.3555, .0900), (.3555, .0800), (.3608, .0780), (.3620, .0400), (.3565, .0380), (.3565, .0270), (.3620, .0250)] if hi else [(.262, .100), (.280, .130), (.292, .1395), (.318, .1415), (.340, .1370), (.3555, .1215), (.3600, .0920), (.3620, .0400)]
    p = half + [(r, -x) for r, x in half[::-1]]; q = lathe(p, n, ang=26 if hi else 40)
    if hi: # косые прорези на плечах протектора
        P = q['P']; r = np.hypot(P[:, 1], P[:, 2]); a = np.arctan2(P[:, 2], P[:, 1]); s = (np.abs(P[:, 0]) > .0795) & (r > .352); k = np.round((a / TAU + .5) * n + np.sign(P[:, 0]) * 1.5).astype(int) % 4 < 1; d = np.where(s & k, .0030, 0); f = (r - d) / r; P[:, 1] *= f; P[:, 2] *= f; q = smooth(P, q['I'], 26)
    return q
def lip(hi):
    p = [(.2700, .1350), (.2700, .1290), (.2620, .1230), (.2620, -.115), (.2700, -.121), (.2690, -.1265), (.2560, -.1250), (.2440, -.105), (.2380, -.030), (.2400, .040), (.2440, .0860), (.2475, .1060), (.2520, .1140), (.2560, .1165), (.2600, .1240), (.2640, .1340), (.2670, .1360)] if hi else [(.2700, .1350), (.2620, .1230), (.2620, -.118), (.2440, -.105), (.2380, -.030), (.2440, .0860), (.2560, .1165), (.2650, .1350)]
    q = [lathe(p, 96 if hi else 32, ang=24)]
    if hi: q.append(xf(cyl((.112, .2445, 0), (.132, .2415, 0), .0033, 8, .0026, .0008), rot('x', .35)))
    return merge(q)
def spoke(st, hi, sm=30):
    """сечения спицы: радиус, угол, полуширина, перед x, толщина, канавка"""
    S = []
    for r, a, w, x, d, g in st:
        b = min(.0032, w * .4)
        p = [(-w * .72, x - d), (-w, x - b), (-w + b, x), (-w * .42, x), (-w * .30, x - g), (w * .30, x - g), (w * .42, x), (w - b, x), (w, x - b), (w * .72, x - d)] if hi else [(-w * .8, x - d), (-w, x), (w, x), (w * .8, x - d)]
        c, s = math.cos(a), math.sin(a); S.append([(X, r * c - t * s, r * s + t * c) for t, X in p])
    return loft(S, sm=sm)
def curve(f, n): return [f(k / (n - 1)) for k in range(n)]
L = lambda a, b, t: a + (b - a) * t
E = lambda t: t * t * (3 - 2 * t)
def hub(r, x0, x1, hi, dish=.004): return lathe([(.004, x0), (r, x0), (r, x1 - .004), (r - .004, x1), (r * .62, x1 - .001), (r * .55, x1 - dish), (.004, x1 - dish)], 40 if hi else 16, ang=28)
def lug(r, x, n, hi, rr=.0068, h=.014): return merge([xf(cyl((x, r, 0), (x + h, r, 0), rr, 6, rr * .92, .0012 if hi else 0), rot('x', TAU * (k + .5) / n)) for k in range(n)])
def spA(hi): # девять Y-спиц, лёгкое раллийное
    n = 9; m = 7 if hi else 3
    a = spoke(curve(lambda t: (L(.030, .158, t), 0, L(.0125, .0100, t), L(.066, .094, E(t)), L(.030, .024, t), .0025), m), hi)
    b = [spoke(curve(lambda t: (L(.146, .2445, t), s * L(.012, .150, t ** .9), L(.0072, .0082, t), L(.0925, .110, t), .022, .0018), m), hi) for s in (1, -1)]
    return dict(rim=merge([ringN(merge([a, *b]), n), hub(.052, .014, .070, hi)]), nut=merge([lug(.036, .066, 5, hi), hub(.021, .06, .078, hi, .002)]), rim2=lathe([(.160, .028), (.166, .030), (.166, .040), (.160, .042)], 48 if hi else 20) if hi else None)
def spB(hi): # семь двойных спиц с сильным вылетом внутрь
    n = 7; m = 9 if hi else 3; f = lambda s: spoke(curve(lambda t: (L(.036, .2445, t), s * L(.215, .090, t ** .55), L(.0085, .0092, t), L(.040, .1115, t ** 1.55), L(.020, .026, t), .0028), m), hi)
    w = merge([spoke(curve(lambda t: (L(.200, .2445, t), 0, L(.010, .019, t), L(.080, .101, t), .012, 0), 3), hi)])
    return dict(rim=merge([ringN(merge([f(1), f(-1)]), n), hub(.050, .012, .044, hi)]), rim2=merge([ringN(w, n), lathe([(.050, .014), (.074, .012), (.074, .026), (.050, .034)], 40 if hi else 16)]), nut=merge([lug(.038, .040, 5, hi), ringN(cyl((.118, .2525, 0), (.1235, .2520, 0), .0028, 6), 28) if hi else None]), chrome=hub(.018, .036, .052, hi, .002) if hi else None)
def spC(hi): # турбина: изогнутые лопасти, центральная гайка
    n = 14; m = 11 if hi else 4
    a = spoke(curve(lambda t: (L(.044, .2450, t), .42 * t ** 1.35, L(.0068, .0125, t), L(.052, .1130, t ** 1.25), L(.022, .020, t), .0022), m), hi)
    b = spoke(curve(lambda t: (L(.150, .2440, t), .42 * L(.52, 1, t) ** 1.35 + .225, L(.0030, .0060, t), L(.070, .100, t), .014, 0), max(3, m - 5)), hi)
    c = lathe([(.012, .046), (.030, .046), (.033, .050), (.033, .074), (.029, .079), (.020, .079), (.018, .070), (.012, .070)], 6, ang=20) if hi else hub(.032, .046, .078, hi)
    g = ringN(box((.066, .0335, 0), (.016, .004, .0045), .0008, 1), 12) if hi else None
    return dict(rim=merge([ringN(a, n), hub(.055, .012, .054, hi, .003)]), rim2=ringN(b, n), nut=merge([c, g]))
def spM(hi): # пять широких спиц с окнами и болтами
    n = 5; m = 8 if hi else 3; f = lambda s: spoke(curve(lambda t: (L(.040, .2450, t), s * L(.30, .205, t ** .7), L(.0135, .0125, t), L(.066, .1090, t ** 1.3), .030, .0030), m), hi)
    w = spoke(curve(lambda t: (L(.060, .2440, t), 0, L(.012, .034, t), L(.050, .085, t), .012, 0), 4 if hi else 2), hi)
    return dict(rim=merge([ringN(merge([f(1), f(-1)]), n), hub(.060, .012, .070, hi)]), rim2=ringN(w, n), chrome=merge([lug(.043, .066, 5, hi, .0078, .018), hub(.024, .062, .084, hi, .003)]) if hi else None)
def spT(hi): # восемь толстых спиц и прижимное кольцо с болтами
    n = 8; m = 6 if hi else 3; a = spoke(curve(lambda t: (L(.050, .2420, t), 0, L(.017, .024, t), L(.060, .0990, E(t)), .034, .0050), m), hi, 28)
    k = 24 if hi else 12
    return dict(rim2=merge([ringN(a, n), hub(.070, .008, .062, hi)]), rim=merge([lathe([(.236, .108), (.262, .108), (.266, .112), (.266, .124), (.262, .128), (.240, .128), (.236, .124)], 72 if hi else 28), hub(.044, .050, .078, hi)]), chrome=merge([ringN(cyl((.126, .251, 0), (.1345, .251, 0), .0052, 6, .0048, .001 if hi else 0), k), lug(.058, .058, 6, hi, .0072, .016)]))
def spW(hi): # проволочные спицы и гайка с двумя лопастями
    o = []; n = 36 if hi else 18
    for k in range(n):
        a = TAU * k / n; s = 1 if k % 2 else -1
        for (r0, x0, r1, x1, d) in ((.030, .090, .2405, .030, .30), (.047, .018, .2410, .066, .36)) if hi else ((.032, .080, .2405, .05, .30),):
            p = lambda r, x, t: (x, r * math.cos(t), r * math.sin(t)); o.append(cyl(p(r0, x0, a), p(r1, x1, a + s * d * (1 - r0 / r1)), .0021 if hi else .0030, 5 if hi else 3, cap=False))
    e = both_z(poly([(x, y, z) for x in (.098, .106) for y, z in ((.010, -.010), (.010, .010), (.052, .013), (.060, .004), (.058, -.006))], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)], .0022 if hi else 0))
    return dict(rim=merge(o + [lathe([(.004, .010), (.050, .010), (.050, .024), (.034, .036), (.030, .086), (.034, .094), (.026, .102), (.004, .108)], 32 if hi else 12, ang=30)]), chrome=e)
def both_z(q): return merge([q, xf(q, rot('x', math.pi))])
def spV(hi): # пять широких лучей, каждый расходится вилкой: диск красного итальянца
    n = 5; m = 9 if hi else 3; f = lambda s: spoke(curve(lambda t: (L(.092, .2450, t), s * L(.060, .335, t ** .92), L(.0125, .0098, t), L(.074, .1130, t ** 1.2), L(.030, .022, t), .0030), m), hi)
    a = spoke(curve(lambda t: (L(.034, .118, t), 0, L(.0190, .0215, t), L(.060, .082, E(t)), .034, .0034), 5 if hi else 2), hi); w = spoke(curve(lambda t: (L(.205, .2440, t), 0, L(.006, .013, t), L(.088, .104, t), .012, 0), 4 if hi else 2), hi)
    return dict(rim=merge([ringN(merge([a, f(1), f(-1)]), n), hub(.056, .012, .062, hi)]), rim2=ringN(w, n), nut=merge([lug(.040, .058, 5, hi), hub(.019, .054, .072, hi, .002)]))
def disc(hi):
    n = 72 if hi else 24; f = [lathe([(.110, x0), (.2005, x0), (.2020, x0 + .0010), (.2020, x1 - .0010), (.2005, x1), (.110, x1)], n, ang=25) for x0, x1 in ((-.0115, -.003), (-.030, -.0215))]
    v = ringN(box((-.0165, .156, 0), (.0100, .088, .0026), 0), 40 if hi else 12)
    g = [lathe([(.060, .000), (.104, .000), (.108, -.003), (.108, -.010), (.100, -.012), (.060, -.012)], 40 if hi else 20, ang=25), lathe([(.020, .010), (.056, .010), (.062, .006), (.062, -.004), (.020, -.004)], 32 if hi else 14)]
    o = dict(disc=merge(f + [v]), gloss=merge(g))
    if hi:
        o['chrome'] = ringN(cyl((-.004, .1075, 0), (.0012, .1075, 0), .0052, 8, .0046), 10); H = []
        for k in range(16):
            for j, r in enumerate((.128, .146, .164, .184)):
                a = TAU * (k + j * .27) / 16; c = np.array((-.0024, r * math.cos(a), r * math.sin(a))); H.append(smooth(np.array([c] + [c + (0, .0036 * math.cos(t), .0036 * math.sin(t)) for t in np.linspace(0, TAU, 9)[:-1]]), np.array([(0, 1 + i, 1 + (i + 1) % 8) for i in range(8)])))
        o['gap'] = merge(H)
    return o
def caliper(hi):
    n = 14 if hi else 5; a0, a1 = math.pi - .50, math.pi + .50
    p = [(.1040, .0060), (.1080, .0300), (.1180, .0350), (.1900, .0350), (.2060, .0260), (.2115, .0140), (.2115, -.0440), (.2040, -.0510), (.1180, -.0510), (.1060, -.0460), (.1060, -.0340), (.2050, -.0335), (.2050, .0005), (.1060, .0010)]
    if not hi: p = [(.104, .006), (.112, .034), (.196, .034), (.2115, .014), (.2115, -.044), (.112, -.051), (.106, -.034), (.205, -.0335), (.205, .0005)]
    b = lathe(p, n, ang=28, a0=a0, a1=a1); o = [b]; c = []; g = []
    at = lambda x, r, a: (x, r * math.cos(a), r * math.sin(a))
    if hi:
        for a in (math.pi - .33, math.pi, math.pi + .33):
            o.append(cyl(at(.033, .160, a), at(.0395, .160, a), .0225, 24, .0205, .0018)); c.append(cyl(at(.0385, .160, a), at(.0408, .160, a), .0105, 6, .0100, .0006))
        for a in (a0 + .05, a1 - .05): c += [cyl(at(.034, r, a), at(.0405, r, a), .0048, 6, .0044, .0008) for r in (.122, .190)]
        o.append(tube([at(.028, .1995, a0 + .06), at(.036, .214, a0 + .20), at(.036, .216, math.pi), at(.036, .214, a1 - .20), at(.028, .1995, a1 - .06)], .0026, 8)); g.append(lathe([(.112, -.0315), (.196, -.0315), (.196, -.0010), (.112, -.0010)], 8, a0=a0 + .10, a1=a1 - .10)) if 0 else None
    r = dict(caliper=merge(o))
    if c: r['chrome'] = merge(c)
    return r
def build():
    o = {}
    for hi in (1, 0):
        T = 'L0' if hi else 'L1'; base = {'wheel_tyre': tyre(hi), 'wheel_rimlip': lip(hi), **{'disc_' + k: v for k, v in disc(hi).items()}, **{'caliper_' + k: v for k, v in caliper(hi).items()}}
        first = True
        for nm, f in dict(spB=spB, spA=spA, spC=spC, spM=spM, spT=spT, spW=spW, spV=spV).items():
            s = {f'{nm}_{k}': v for k, v in f(hi).items() if v is not None}; bv = cast_bvh([*base.values(), *s.values()])
            for k, v in ({**base, **s} if first else s).items(): o[f'{T}_{k}'] = ao(v, bv, 32 if hi else 20, .16, .92)
            first = False
    return o
if __name__ == '__main__':
    o = build(); glbio.save_npz(o, sys.argv[sys.argv.index('--') + 1])
    import collections; c = collections.Counter()
    for k, v in o.items(): c['_'.join(k.split('_')[:2])] += len(v['I'])
    print(dict(c))
