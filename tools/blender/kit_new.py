"""Обвес новых машин: крылья, губы, пороги, диффузоры, капоты и крыши строятся по поверхности готового файла каждой машины.
bash tools/blender/run.sh tools/blender/kit_new.py "e30 r8" [sp,sl,…,ar,ex]  ->  tools/blender/out/kit/<код>.npz, детали L0_Zk<ключ><номер>_<материал>
Потом python tools/blender/kit_put.py e30 r8 кладёт их в файл машины, blink_pack.py дописывает список в carnew.js.
Что у кого и какая у машины своя, «фирменная» деталь: таблица kit_new.json. Кирпичики (профиль крыла, подошва, губа) общие с kit_real.py."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit_real as K
from kit_real import *
import cario, kit_low as Lo, kit_arch as Ar
OUT = f'{HERE}/out/kit'; TOP = f'{HERE}/out/top'
CFG = json.load(open(f'{HERE}/kit_new.json', encoding='utf8'))
WHEEL = r'L0_Z(k|w|y|st|in|sp\d|ty\d?|dc\d|cl\d)'

class NB(K.Body):
    """кузов готовой машины без крыла, колёс и салона"""
    def __init__(s, i):
        P, I, _ = cario.load(i); o = CFG['cars'].get(i, {}); s.i = i; s.o = o; hw = {k: q for k, q in P.items() if k.startswith('L0_Z') and not re.match(WHEEL, k)}
        s.lamps = {k: q for k, q in hw.items() if re.search(r'_(lens|lensr|lenso|head|brake|signal)$', k)}; s.P = {k: q for k, q in hw.items() if not re.search(r'_(lens|lensr|lenso)$', k)}
        s.build(); s.z1, s.z0 = I['L']; s.H = I['H']; s.hub = I['hubs']; s.RA = I['RA']; s.W = I['W'][0]; s.Wa = I['W']; s.cfg = dict(floor=o.get('floor', .16)); s.cloud = None
        M = np.load(f'{TOP}/{i}.npz'); s.M = {k: M[k] for k in M.files}
    def build(s, dy=0.):
        sh = lambda q: {**q, 'P': (q['P'] - np.array([0, dy, 0], 'f4'))} if dy else q
        P = {k: sh(q) for k, q in s.P.items()}; hard = {k: v for k, v in P.items() if not re.search(r'_(inner|gap|glass)$', k)}; s.K = list(hard); V = []; T = []; N = []; F = []; b = 0
        for n, k in enumerate(s.K): q = hard[k]; V.append(q['P']); N.append(q['N']); T.append(q['I'] + b); F.append(np.full(len(q['I']), n)); b += len(q['P'])
        s.V, s.N, s.T, s.F = (np.concatenate(v) for v in (V, N, T, F)); s.V = s.V.astype('f8'); s.b = BVHTree.FromPolygons(s.V.tolist(), s.T.tolist(), epsilon=0); s.all = cast_bvh(list(P.values())); s.bp = cast_bvh([v for k, v in P.items() if '_paint' in k]); s.cloud = None; s.__dict__.pop('_c', None)
    def m(s, x, z, k='A'):
        """высота по готовой карте сверху: A всё, G стекло, Q краска"""
        a = s.M[k]; j = np.clip(((np.asarray(x) - float(s.M['x0'])) / float(s.M['d'])).astype(int), 0, a.shape[1] - 1); r = np.clip(((np.asarray(z) - float(s.M['z0'])) / float(s.M['d'])).astype(int), 0, a.shape[0] - 1); return a[r, j]
    def top(s, x, z, b=None): return s.ray((x, 3, z), (0, -1, 0), b or s.all)
    def rim(s, half, n=61):
        """кромка, за которой крышка обрывается: гладкая и симметричная линия x, y, z. У хэтчбеков это задний край крыши"""
        o = s.o; xs = np.linspace(-half, half, n)
        if 'ed' in o: z = o['ed'][0] + (o['ed'][1] - o['ed'][0]) * (xs / o.get('edge', .62)) ** 2; return np.array([(x, s.Yr(x, v + .004, s.H * .7), v) for x, v in zip(xs, z)])
        d = float(s.M['d']); zA = o.get('ez', s.z0 - .02); zs = np.arange(zA, zA + .9, d); H0 = o.get('ey', s.H * .55); Z = np.full(n, np.nan); w = int(.05 / d)
        for k, x in enumerate(xs):
            Y = np.max([s.m(np.full(len(zs), x + v), zs) for v in (-.006, 0, .006)], 0); Y = np.maximum(Y, np.r_[Y[2:], Y[-2:]] * (Y < 0))
            for j in range(len(zs) - 2 * w):
                if Y[j] < H0: continue
                if Y[j:j + 2 * w].min() > Y[j] - .022 and (Y[j + w] - Y[j]) / .05 < o.get('sl', .5) and np.diff(Y[j:j + w]).max() < .02: Z[k] = zs[j]; break
        if np.isnan(Z).all(): raise ValueError('кромка не нашлась')
        u = np.abs(xs) / half; Z = np.nanmean([Z, Z[::-1]], axis=0); ok = ~np.isnan(Z); A = np.stack([u ** 0, u ** 2, u ** 4], 1)
        for _ in range(4): c = np.linalg.lstsq(A[ok], Z[ok], rcond=None)[0]; r = np.abs(A @ c - Z); ok = ~np.isnan(Z) & (r < max(.012, 2 * np.nanmedian(r)))
        Rw = np.where(np.isnan(Z), -9, Z); Z = smo(np.maximum(A @ c, np.minimum(Rw + .003, A @ c + .03)), 3, 'max'); return np.array([(x, s.Yr(x, z + .004, s.H * .7), z) for x, z in zip(xs, Z)])
NB.edge = cached(NB.rim)

def flat(B, xr, zr, w, l, want='Q', step=.012):
    """самое ровное место под подошву w на l: только краска, без щелей и рёбер. Отдаёт (x, z, неровность)"""
    best = None; U, V_ = np.meshgrid(np.linspace(-w, w, 7), np.linspace(-l, l, 9)); A = np.c_[np.ones(U.size), U.ravel(), V_.ravel(), (U * U).ravel(), (V_ * V_).ravel(), (U * V_).ravel()]; Ai = np.linalg.pinv(A)
    for x in np.arange(xr[0], xr[1] + 1e-6, step):
        for z in np.arange(zr[0], zr[1] + 1e-6, step):
            r = 0.
            for sg in ((1, -1) if xr[0] > 0 else (1,)):
                Y = B.m(sg * x + U.ravel(), z + V_.ravel()); Q = B.m(sg * x + U.ravel(), z + V_.ravel(), want); r = max(r, np.abs(A @ (Ai @ Y) - Y).max() + .02 * np.mean(Q < Y - .003) + (9 if Y.min() < .2 else 0))
            c = r + (.010 * abs(x - xr[2]) if len(xr) > 2 else 0) + (.010 * abs(z - zr[2]) if len(zr) > 2 else 0)
            if best is None or c < best[0]: best = (c, x, z, r)
    return best[1], best[2], best[3]

# ---------- крылья
def endplate(kind, x, z, y, ch, a, h0, h1, t=.009):
    """торец: z, y носок крыла, h0 вниз, h1 вверх. Своя форма у каждого вида"""
    zb = z - ch * math.cos(a); yb = y + ch * math.sin(a); g = lambda u, v: (z + (zb - z) * u, L(y, yb, u) + v)
    P = dict(std=[g(-.06, -h0 * .3), g(-.03, h1 * .35), g(.35, h1 * .85), g(1.06, h1), g(1.06, -h0 * .25), g(.62, -h0), g(.12, -h0 * .9)],
             rect=[g(-.08, -h0), g(-.08, h1), g(1.10, h1), g(1.10, -h0)],
             tall=[g(-.05, -h0 * .4), g(.02, h1 * .5), g(.30, h1), g(1.12, h1), g(1.12, -h0 * .55), g(.80, -h0), g(.10, -h0)],
             shark=[g(-.10, -h0 * .2), g(.10, h1 * .3), g(.70, h1 * .55), g(1.22, h1 * 1.35), g(1.16, h1 * .2), g(1.02, -h0 * .5), g(.55, -h0), g(.05, -h0 * .8)],
             drop=[g(-.05, 0), g(.05, h1), g(1.04, h1 * .8), g(1.12, -h0 * .4), g(.95, -h0), g(.60, -h0 * .92), g(.35, -h0 * .35)],
             round=[g(.5 + .60 * math.cos(q), (h1 - h0) / 2 + (h1 + h0) / 2 * math.sin(q)) for q in np.linspace(0, TAU, 20, endpoint=False)][::-1],
             step=[g(-.06, -h0), g(-.06, h1 * .25), g(.34, h1 * .25), g(.44, h1), g(1.08, h1), g(1.08, -h0 * .35), g(.80, -h0 * .35), g(.70, -h0)],
             slash=[g(-.12, -h0 * .5), g(.24, h1), g(1.20, h1), g(.96, -h0), g(.10, -h0)],
             low=[g(-.04, -.012), g(.02, h1 * .6), g(.40, h1), g(1.05, h1), g(1.05, -.012)])[kind]
    return slab(P if kind == 'round' else rounded(P, .018), x, t, .0025)
def shape(kind, w, h, ch, a, y0, Z, bow=.045):
    """форма плоскости: x -> носок (y, z), хорда, угол, толщина, изгиб"""
    u = lambda x: min(1, abs(x) / w); q = lambda x, a_, b_: float(ss(a_, b_, u(x)))
    return dict(flat=lambda x: (y0 + h, Z + ch, ch, a, .095, .09),
                std=lambda x: (y0 + h + .012 * u(x) ** 2, Z + ch - bow * u(x) ** 2, ch * (1 - .12 * u(x) ** 3), a * (1 - .35 * u(x) ** 2), .10, .10),
                arch=lambda x: (y0 + h - .060 * u(x) ** 2.4, Z + ch - bow * u(x) ** 2, ch * (1 - .16 * u(x) ** 2), a, .10, .09),
                gull=lambda x: (y0 + h + .075 * u(x) ** 2.2, Z + ch - 2 * bow * u(x) ** 2, ch * (1 - .40 * u(x) ** 2), a, .10, .09),
                rise=lambda x: (y0 + h - .034 * q(x, .34, .50), Z + ch - .3 * bow * u(x) ** 2, ch * (1 - .14 * q(x, .34, .50)), a * (1 - .55 * q(x, .34, .50)), .10, .10),
                dip=lambda x: (y0 + h + .038 * q(x, .30, .48), Z + ch - .3 * bow * u(x) ** 2, ch * (.86 + .14 * q(x, .30, .48)), a * (.5 + .5 * q(x, .30, .48)), .10, .10),
                arrow=lambda x: (y0 + h + .02 * u(x), Z + ch + .07 - .20 * u(x), ch * (1 - .10 * u(x)), a, .085, .05),
                wave=lambda x: (y0 + h + .020 * math.cos(3 * math.pi * u(x)) * (1 - u(x) * .3), Z + ch - bow * u(x) ** 2, ch * (1 - .10 * u(x) ** 2), a, .10, .10),
                hook=lambda x: (y0 + h - .11 * q(x, .80, 1.) ** 1.6, Z + ch - bow * u(x) ** 2, ch * (1 - .20 * q(x, .75, 1.)), a * (1 - .4 * u(x)), .10, .10),
                lift=lambda x: (y0 + h + .10 * q(x, .78, 1.) ** 1.5, Z + ch - bow * u(x) ** 2, ch * (1 - .30 * q(x, .75, 1.)), a, .10, .09))[kind]
def aero(B, h=.23, ch=.25, a=.13, w=None, kind='std', bow=.045, dz=0., posts='slab', px=None, pz=None, st=(.18, .62), th=.016, sweep=-.015, end='std', e=(.07, .055), flap=None, gurney=0, fin=0, light=0, mid=0, strakes=0, winglets=0, mat='k', pm='gloss', em='k', bolts_=1, plates=0, tk=0):
    """одно крыло целиком: плоскость, стойки, торцы и своя черта. tk: толщина плоскости в долях хорды, если нужна планка потолще"""
    c = B.c; w = min(c['hw'], w or c['hw']); E = B.edge(c['edge']); me = len(E) // 2; xp, zp = c['post']; xp = px or xp; l_ = dict(wide=.14, side=.115, swan=.05).get(posts, .10); zp = pz or max(zp, float(np.interp(min(xp, c['edge']), E[me:, 0], E[me:, 2])) + l_ + .012); y0 = max(E[:, 1].max(), B.Y(xp, zp)); Z = E[me][2] - .02 + dz; f = shape(kind, w, h, ch, a, y0, Z, bow); g = collections.defaultdict(list); bl = []
    if tk: f0 = f; f = lambda x: (*f0(x)[:4], tk, f0(x)[5])
    if mid: xm = w * mid; g['k'] += [wing(-w, -xm, f, 13), wing(xm, w, f, 13)]; g['paint1'].append(wing(-xm, xm, f, 17))
    else: g[mat].append(wing(-w, w, f))
    md = lambda p, q, s_: ((p[0] + q[0]) / 2 + s_, (p[1] + q[1]) / 2)
    def slab_post(x, t0, t1, zb, l0, t, sw):
        yt0, zt0 = under_wing(f, x, t0); yt1, zt1 = under_wing(f, x, t1); bot = [(z, max(B.Yr(x + d, z) for d in (-t / 2, 0, t / 2)) + .0032) for z in np.linspace(zb - l0 / 2, zb + l0 / 2, 5)]
        return slab(rounded([*bot, md(bot[-1], (zt0, yt0), sw), (zt0, yt0), (zt1, yt1), md(bot[0], (zt1, yt1), sw)], .010, 3), x, t, .0035)
    for s in (1, -1):
        x = s * xp; zb = zp
        if posts == 'slab': g[pm] += [slab_post(x, *st, zb, .15, th, sweep), pad(B, x, zb, th * 1.6 + .012, .095)]
        if posts == 'truss': # две раскосины с окном между ними
            yb = [(zb + d, B.Yr(x, zb + d) + .003) for d in (.066, .040, -.036, -.066)]; T0, T1, T2, T3 = (under_wing(f, x, v)[::-1] for v in (.16, .30, .56, .70))
            g[pm] += [slab([yb[1], yb[0], T0, T1], x, th, .003), slab([yb[3], yb[2], T2, T3], x, th, .003), slab([yb[2], (yb[2][0] + .016, yb[2][1] + .002), (T1[0] + .002, T1[1]), (T1[0] - .016, T1[1] - .002)], x, th * .8, .003), pad(B, x, zb, th * 1.6 + .012, .095)]
        if posts == 'tube':
            for z_, t in ((zb + .060, .22), (zb - .060, .60)): yb = B.Yr(x, z_) + .012; yt, zt = under_wing(f, x, t); g['chrome'].append(tube([(x, yb, z_), (x, (yb + yt) / 2, (z_ + zt) / 2 + .003), (x, yt, zt)], .0105, 12)); g[pm].append(pad(B, x, z_, .026, .026, .012, 2.2))
        if posts == 'vee':
            yt, zt = under_wing(f, x, .42)
            for d in (.09, -.09): X = x + d * s; yb = B.Yr(X, zb) + .010; g['chrome'].append(tube([(X, yb, zb), ((X + x) / 2, (yb + yt) / 2, (zb + zt) / 2), (x, yt, zt)], .0095, 12)); g[pm].append(pad(B, X, zb, .024, .024, .010, 2.2))
        if posts == 'swan':
            y, z, c_, a_, _, _ = f(x); zf = max(zb + .02, z + .075); q0 = B.Yr(x, zf) + .003
            g[pm] += [slab(rounded([(zf + .062, B.Yr(x, zf + .062) + .003), (zf + .045, q0 + (y - q0) * .55), (z + .052, y + .030), (z - .01, y + .056), (z - c_ * .42, y + .052 + c_ * .42 * a_), (z - c_ * .52, y + .030 + c_ * .5 * a_), (z - c_ * .50, y + .002 + c_ * .5 * a_ - .012), (z - c_ * .20, y - .012), (z + .004, y + .026), (z + .012, y + .012), (zf - .022, q0 + (y - q0) * .42), (zf - .055, B.Yr(x, zf - .055) + .003), (zf, q0)], .010, 3), x, th * .8, .003), pad(B, x, zf + .003, th + .012, .080)]
        if posts == 'wide': g[pm] += [slab_post(x, .06, .94, zb, .24, .030, 0), pad(B, x, zb, .036, .135)]
        if posts == 'side': # боковины растут из крышки под самыми торцами
            X = s * min(w * .97, px or c['edge'] * .93); zs = np.linspace(zb + .10, zb - .10, 7); yt0, zt0 = under_wing(f, X, .04); yt1, zt1 = under_wing(f, X, .96); g[em].append(slab([*[(z, B.Yr(X, z) - .0004) for z in zs], (zt1, yt1), (zt0, yt0)], X, .020, .003))
        y, z, c_, a_, _, _ = f(s * w)
        if end: g[em].append(endplate(end, s * w, z, y, c_, a_, *e)); bl += [((s * (w + .0035), y + c_ * t * math.sin(a_) + .004, z - c_ * t * math.cos(a_)), (s, 0, 0)) for t in (.30, .72)]
        for q in range(winglets): fy = y - e[0] * .55 + q * .034; g['k'].append(wing(*sorted((s * (w - .002), s * (w + .055))), lambda x, fy=fy, z=z, c_=c_: (fy, z - c_ * .20, c_ * .62, .30, .08, .06), 5)) # крылышки наружу от торцов
    if posts == 'pylon': g[pm] += [slab_post(0, .10, .80, zp, .20, .026, 0), pad(B, 0, zp, .040, .12)]
    if flap: # второй ряд над задней кромкой: доля размаха, подъём, хорда, угол
        k_, up, fc, fa = flap; F2 = lambda x: (f(x)[0] + f(x)[2] * math.sin(f(x)[3]) + up, f(x)[1] - f(x)[2] * .86, fc, fa, .10, .10); g[mat].append(wing(-w * k_, w * k_, F2, 25))
        for x in ([] if k_ > .97 else [w * k_, -w * k_]): y, z, c_, a_, _, _ = F2(x); g[em].append(slab(rounded([(z + .02, y - up * 1.2 - .02), (z + .012, y + .022), (z - c_ * .95, y + c_ * a_ + .022), (z - c_ * .80, y - up - .01)], .008, 3), x, .008, .002))
        for x in (w * k_ * .5, -w * k_ * .5): y, z, c_, a_, _, _ = F2(x); q = f(x); g[pm].append(slab([(z + .030, q[0] + q[2] * .74 * q[3] - .004), (z + .004, y + .004), (z - c_ * .4, y + c_ * .4 * a_ - .004), (z - .004, q[0] + q[2] * .86 * q[3] - .004)], x, .006, .0015))
    if gurney: g['k'].append(wing(-w * .985, w * .985, lambda x: (f(x)[0] + f(x)[2] * .985 * math.sin(f(x)[3]) + .001, f(x)[1] - f(x)[2] * .965 * math.cos(f(x)[3]), gurney, 1.1, .10, 0), 25))
    if strakes:
        for v in np.linspace(-.62, .62, strakes): x = v * w; y, z, c_, a_, _, _ = f(x); g['gloss'].append(slab(rounded([(z - c_ * .12, y - .004), (z - c_ * .88, y + c_ * .84 * a_ - .002), (z - c_ * .95, y - .048), (z - c_ * .45, y - .040)], .006, 3), x, .005, .0012))
    if light: # полоска стоп-сигнала вдоль задней кромки
        wl = w * light; te = lambda x: (f(x)[0] + f(x)[2] * math.sin(f(x)[3]) - .003, f(x)[1] - f(x)[2] * math.cos(f(x)[3]) + .002)
        g['brake'].append(loft([[(x, te(x)[0] + v, te(x)[1] + q) for v, q in ((-.0045, .004), (.0045, .004), (.0035, -.004), (-.0035, -.004))] for x in np.linspace(-wl, wl, 21)], sm=30))
    if fin: # плавник от стекла к крылу
        zz = np.linspace(min(zp + .55, Z + ch + .62), Z + ch * .45, 23); yb = np.array([B.Yr(0, z) for z in zz]); y1 = f(0)[0] + .002; t = np.linspace(0, 1, 23); yt = np.maximum(yb + .010, L(yb[0] + .010, y1, ss(0, .82, t))); g['k'].append(slab([*zip(zz, yb - .0008), *list(zip(zz, yt))[::-1]], 0, .011, .002))
    if plates: g['k'].append(strip(B, -c['edge'], c['edge'], plates, .07, .010)[0]) # губа на крышке под крылом
    if bolts_ and end: g['chrome'].append(bolts(bl, .0065, .004))
    return {k: merge(v) for k, v in g.items() if v}
def strip(B, x0, x1, hgt, ln, over=.02, ends=.8, pw=1.7, flatk=0.):
    """губа на кусочке кромки x0…x1: растёт из крышки, торец на кромке. flatk поднимает края: у губы ровный верх"""
    E0 = B.edge(B.c['edge'], 97); n = max(9, int((x1 - x0) / .018)); xs = np.linspace(x0, x1, n); E = np.array([(x, np.interp(x, E0[:, 0], E0[:, 1]), np.interp(x, E0[:, 0], E0[:, 2])) for x in xs]); S = []; ein = B.c['ein']; U = (0, .03, .12, .25, .40, .55, .70, .84, .94, 1.)
    c = (x0 + x1) / 2; hf = (x1 - x0) / 2; dx = (x1 - x0) / (n - 1); ymx = E[:, 1].max()
    for x, ye, ze in E:
        ze += ein; t = abs(x - c) / hf; k = float(1 - ss(ends, 1., t)); lk = ln * (.45 + .55 * k); hh = (hgt + flatk * (ymx - ye)) * (.10 + .90 * k); r = []
        for u in U: z = ze + lk * (1 - u); y = B.Yr(x, z, ye); y = y if u == 0 else max(y, B.Yr(x + dx, z, -1), B.Yr(x - dx, z, -1)); r.append([y + (-.0006 if u == 0 else .0025 + hh * u ** pw), z])
        y0 = max(B.Yr(x + v, ze + .004, -1) for v in (0, dx, -dx)); r += [[r[-1][0] + .002, ze - over * k], [r[-1][0] - .007, ze - over * k - .001], [y0 + hh * .45 + .001, ze - .001 * k], [y0 - .0006, ze + .004]]; S.append(r)
    S = np.array(S)
    for j in range(2, S.shape[1] - 1): S[:, j, 0] = np.maximum(smo(smo(S[:, j, 0], 8, 'max'), 3), S[:, j, 0]) if j < 10 else smo(S[:, j, 0], 2)
    low = [[(min(max(B.Yr(E[k][0] + d, z_) for d in (0, dx, -dx)) - .0006, np.interp(z_, S[k, :10, 1][::-1], S[k, :10, 0][::-1]) - .0008), z_) for z_ in (S[k, 0, 1] + (S[k, -1, 1] - S[k, 0, 1]) * np.linspace(.97, .03, 11))] for k in range(n)]
    return loft([[(E[k][0], y, z) for y, z in [*S[k], *low[k]]] for k in range(n)], sm=44), E, S
def tray(B, half, up, ln, over, lip=.022, dn=0., ends=.78, thick=.020, bow=0., crown=0.):
    """полка: «китовый хвост» и козырёк на крышу. Поднимается с крышки, идёт за кромку на over, край загнут вверх на lip"""
    n = 49; E = B.edge(half, n); S = []; dx = 2 * half / (n - 1)
    for x, ye, ze in E:
        t = abs(x) / half; k = float(1 - ss(ends, 1., t)); ov = over * (.35 + .65 * k) - bow * t * t; zz = ze + ln * (.55 + .45 * k); yA = B.Yr(x, zz, ye); yT = ye + up * (.25 + .75 * k) + crown * (1 - t * t); T = []
        for u in (0, .03, .15, .30, .5, .7, .86, 1.): z = L(zz, ze - ov, u); yb = max(B.Yr(x, z, -9), B.Yr(x + dx, z, -9), B.Yr(x - dx, z, -9)) if z > ze + .004 else -9; y = L(yA, yT + dn * u, float(ss(0, .45, u))); T.append((yA - .0006 if u == 0 else max(y, yb + .0028), z))
        yl = T[-1][0]; e_ = ze - ov; T += [(yl + lip * .75, e_ - .010), (yl + lip, e_ - .014), (yl + lip - .001, e_ - .019), (yl - thick * .5, e_ - .012), (yl - thick, e_ + .004)]
        yb = B.Yr(x, ze + .004, ye); T += [(min(yb + up * .10, yl - thick) if ov > .02 else yb, ze - .004), (yb - .0006, ze + .004)]; m = [(min(max(B.Yr(x + d, z_) for d in (0, dx, -dx)) - .0006, np.interp(z_, [q[1] for q in T[:8]][::-1], [q[0] for q in T[:8]][::-1]) - .0008), z_) for z_ in np.linspace(ze + .010, zz - .004, 9)]; S.append([(x, y, z) for y, z in [*T, *m]])
    A = np.array(S)
    for j in range(2, 13): A[:, j, 1] = np.maximum(smo(A[:, j, 1], 4, 'max') if j < 8 else smo(A[:, j, 1], 2), A[:, j, 1] if j < 8 else -9)
    return loft(A, sm=40), A
def sig(B, s):
    """фирменное крыло машины: набор из таблицы"""
    k = s.get('base', 'wing'); a = {q: v for q, v in s.items() if q not in ('base', 'name')}; c = B.c; ed = c['edge']; o = collections.defaultdict(list); add = lambda d: [o[q].append(v) for q, v in d.items() if v is not None]; mt = a.get('mat', 'k')
    if k == 'wing': return aero(B, **a)
    if k == 'three': # три отдельных куска с зазорами
        h = a.get('h', .055); g = a.get('gap', .40); ln = a.get('ln', .15); add({mt: strip(B, -ed * g + .006, ed * g - .006, h, ln, .026, .93, 1.9)[0]})
        for x0, x1 in ((ed * g + .006, ed), (-ed, -ed * g - .006)): add({mt: strip(B, x0, x1, h * .62, ln * .8, .020, .80, 1.9)[0]})
    if k == 'duck': # утиный хвост: ребро, полоска света, рёбра жёсткости, второй ярус
        S0, E, S = strip(B, -ed, ed, a.get('h', .06), a.get('ln', .2), a.get('over', .03), a.get('ends', .84), a.get('pw', 2.1), a.get('flatk', 0)); add({mt: S0}); xs = E[:, 0]; yT = S[:, 9, 0]; zT = S[:, 10, 1]; I_ = lambda v: np.nonzero(np.abs(xs) < ed * v)[0]
        if a.get('light'): add(dict(brake=loft([[(xs[q], yT[q] - .0060 + v, zT[q] - .0008 + z) for v, z in ((-.0035, .003), (.0035, .003), (.0028, -.0035), (-.0028, -.0035))] for q in I_(a['light'])], sm=30)))
        for v in np.linspace(-.72, .72, a.get('ribs', 0)): q = int(np.argmin(np.abs(xs - v * ed))); r = S[q]; add(dict(gloss=slab([*[(z, y - .001) for y, z in r[2:10]], (r[9][1] + .002, r[9][0] + .016), (r[5][1], r[5][0] + .010)], xs[q], .007, .0015)))
        if a.get('gurney'): add(dict(gloss=loft([[(xs[q], yT[q] + v, zT[q] + z) for v, z in ((-.004, .010), (a['gurney'], .002), (a['gurney'], -.002), (-.004, -.002))] for q in I_(.93)], sm=30)))
        if a.get('chrome'): add(dict(chrome=loft([[(xs[q], yT[q] - .001 + v, zT[q] + .004 + z) for v, z in ((-.003, .006), (.0022, .004), (.0022, -.004), (-.003, -.0062))] for q in I_(.95)], sm=30)))
        if a.get('blades'): # боковые пластины на концах
            for s_ in (1, -1): q = int(np.argmin(np.abs(xs - s_ * ed * .90))); r = S[q]; add(dict(gloss=slab(rounded([(r[0][1], r[0][0]), (r[9][1] + .02, r[9][0] + .045), (r[10][1] - .012, r[9][0] + .050), (r[10][1] - .012, r[12][0]), (r[13][1], r[13][0])], .008, 3), xs[q], .008, .002)))
    if k == 'tray':
        w = a.get('w', 1); S0, A = tray(B, ed * w, a.get('up', .05), a.get('ln', .25), a.get('over', .10), a.get('lip', .022), a.get('dn', 0), a.get('ends', .78), a.get('thick', .020), a.get('bow', 0), a.get('crown', 0)); add({mt: S0}); xs = A[:, 0, 0]; near = lambda v: int(np.argmin(np.abs(xs - v))); Yt = lambda T, z: np.interp(z, T[:8, 2][::-1], T[:8, 1][::-1])
        if a.get('rubber'): add(dict(gloss=loft([[A[q, 8] + (0, -.003, .004), A[q, 9] + (0, .006, 0), A[q, 10] + (0, .005, -.004), A[q, 11] + (0, .006, -.004)] for q in range(2, len(xs) - 2)], sm=40)))
        if a.get('slats'): # щели на полке
            J = [q for q in range(len(xs)) if abs(xs[q]) < ed * .52]; pt = lambda q, t: np.array([np.interp(t, np.linspace(0, 1, 8), A[q, :8, d]) for d in range(3)])
            for v in np.linspace(.34, .80, a['slats']): add(dict(gloss=loft([[pt(q, v - .022) + (0, .001, 0), pt(q, v - .015) + (0, .005, 0), pt(q, v + .015) + (0, .005, 0), pt(q, v + .022) + (0, .001, 0), pt(q, v) - (0, .004, 0)] for q in J], sm=30)))
        if a.get('light'): J = [q for q in range(len(xs)) if abs(xs[q]) < ed * a['light']]; add(dict(brake=loft([[A[q, 10] * .4 + A[q, 11] * .6 + v for v in ((0, .004, -.005), (0, .004, .003), (0, -.004, .005), (0, -.004, -.003))] for q in J], sm=30)))
        for v in np.linspace(-.7, .7, a.get('fins', 0)): q = near(v * ed); T = A[q]; add(dict(gloss=slab([*[(T[j][2], T[j][1] - .001) for j in range(3, 8)], (T[9][2], T[9][1] + .006), (T[6][2], T[6][1] + .020), (T[4][2], T[4][1] + .012)], xs[q], .006, .0015)))
        if a.get('flap'): # крылышко над полкой
            h, ch = a['flap']; W_ = ed * w * .86; f = lambda x: (np.interp(x, xs, A[:, 7, 1]) + h, np.interp(x, xs, A[:, 7, 2]) + ch * .55, ch, .22, .10, .08); add(dict(k=wing(-W_, W_, f, 25)))
            for s_ in (1, -1):
                y, z, c_, a_, _, _ = f(s_ * W_); T = A[near(s_ * W_)]; add(dict(gloss=slab(rounded([(z + .02, Yt(T, z + .02) - .002), (z + .012, y + .02), (z - c_, y + c_ * a_ + .02), (T[7][2], T[7][1] - .002)], .006, 3), s_ * W_, .008, .002)))
                X = s_ * .33 * W_; y, z, c_, a_, _, _ = f(X); T = A[near(X)]; add(dict(gloss=slab([(z, Yt(T, z) - .002), (z - c_ * .2, y + .002), (z - c_ * .6, y + .010), (z - c_ * .55, Yt(T, z - c_ * .55) - .002)], X, .008, .002)))
    if 'wing' in a: add(aero(B, **a['wing']))
    return {q: merge(v) for q, v in o.items() if v}
STD = { # обычные варианты; что подходит машине, решает таблица
    2: lambda B: dict(k=strip(B, -B.c['edge'], B.c['edge'], .022, .085, .012)[0]),
    3: lambda B: dict(k=strip(B, -B.c['edge'], B.c['edge'], .055, min(.19, B.c['deck'] * .8), .028, .84, 2.1)[0]),
    4: lambda B: aero(B, .085, .18, .08, min(B.c['hw'] * .92, B.c['edge'] + .06), 'arch', posts='slab', st=(.22, .62), th=.014, end='low', e=(.012, .028), bolts_=0),
    5: lambda B: aero(B, .235, .255, .13) if not B.o.get('roof') else aero(B, .135, .215, .12, end='tall', e=(.05, .05)), # на крыше хэтчбека крыло ниже
    6: lambda B: aero(B, .265, .265, .13, posts='swan', end='tall', e=(.075, .05)),
    7: lambda B: aero(B, .200, .225, .10, end='tall', e=(.055, .13), flap=(1., .055, .13, .38)),
    12: lambda B: aero(B, .080, .20, .10, min(B.c['hw'] * .95, B.c['edge'] + .10), 'gull', posts='slab', px=B.c['post'][0] * .85, st=(.25, .65), th=.014, end=None),
    13: lambda B: aero(B, .285, .30, .20, kind='flat', posts='tube', end='rect', e=(.075, .075)),
    16: lambda B: aero(B, .345, .30, .15, kind='rise', posts='truss', end='tall', e=(.13, .07), gurney=.018),
    17: lambda B: sig(B, dict(base='tray', up=.055, ln=.26, over=.115, lip=.026, rubber=1, slats=4)),
    18: lambda B: sig(B, dict(base='tray', up=.012, ln=.10, over=.13, lip=.010, dn=.0, thick=.016))}

def conf(B):
    """где у машины кромка, какой ширины корма и где ровное место под стойки"""
    o = B.o; e = o.get('edge', .62); B.c = c = dict(edge=e, ein=o.get('ein', .004)); E = B.edge(e); me = len(E) // 2; ze = E[me][2]; X_ = np.arange(.5, 1.12, .004); Z_ = np.arange(ze + .02, ze + .5, .02); side = [max([x for x in X_ if B.m(x, z) > E[me][1] - .45] or [.6]) for z in Z_]; c['hw'] = o.get('hw', min(float(np.median(side)) - .025, .95))
    zs = np.arange(ze + .02, ze + 1.2, .004); G = B.m(np.zeros(len(zs)), zs, 'G') > B.m(np.zeros(len(zs)), zs) - .004; c['deck'] = o.get('deck', float(zs[np.argmax(G)] - ze) if G.any() else 1.2); r = 0
    if 'post' in o: c['post'] = tuple(o['post'])
    else: d = min(max(c['deck'] - .10, .10), .34); x, z, r = flat(B, (.30, min(.56, e - .06), .43), (ze + .095, ze + max(.10, d), ze + .14), .030, .085); c['post'] = (float(x), float(z))
    B.info = dict(hw=round(c['hw'], 3), edge=[[round(float(v), 3) for v in p] for p in E[me::10]], deck=round(c['deck'], 3), post=[round(v, 3) for v in c['post']], bump=round(float(r) * 1000, 1)); return c
def check(B, o, tops=('sp', 'hd', 'rf')):
    """входит ли деталь в кузов глубже 6 мм и висит ли в воздухе"""
    log = []
    for n, d in o.items():
        if n[:2] not in tops: continue
        V = np.concatenate([q['P'][np.unique(q['I'])] for q in d.values()]); Y = B.m(V[:, 0], V[:, 2]); dep = Y - V[:, 1]; bad = (dep > .006) & (dep < .30) & (Y > .3); c = dep[bad].max() if bad.any() else 0; near = np.abs(dep) < .004
        if bad.sum() > 25 or c > .02: log.append(f'{n} в кузове {bad.sum()} точек до {c * 1000:.0f} мм')
        if near.sum() < 6: log.append(f'{n} висит')
    return log
def slim(q, r=.55):
    return decimate(q, r, 32) if len(q['I']) > 2500 and 'col' not in q else q
def low(B, R, want, o, log):
    """губа, пороги, диффузор, капот, крыша: обычные варианты и фирменный. Высокая машина на время опускается на dy"""
    F = R.get('low', {}); dy = R.get('dy', 0); no = set(R.get('no', []))
    if dy: B.build(dy)
    Lo.tips(B, dy); Lo.conf(B); t = lambda f: (lambda k: k == f)
    def go(n, f):
        if n in no: return
        try:
            r = f(); r = r.get(n) if r and n in r else r
            if r and dy and n[:2] in ('sl', 'sk', 'df'): r = {k: {**q, 'P': (q['P'] + np.array([0, dy, 0], 'f4')).astype('f4')} for k, q in r.items() if q is not None}
            if r: o[n] = {k: slim(q) if n[:2] == 'df' or n == 'sk4' else q for k, q in r.items() if q is not None}
            else: log.append(n + ': нет места')
        except Exception as e: import traceback; log.append(f'{n}: {type(e).__name__} {e} ' + traceback.format_exc().strip().split('\n')[-3].strip()[-90:])
    for key, f, sg_, n9 in (('sl', K.lips, Lo.lip, 7), ('sk', K.skirts, Lo.skirt, 6), ('df', Lo.diffs, Lo.diff, 6)):
        if not want(key): continue
        for n in R.get('n' + key, dict(sl=[1, 2, 3, 5], sk=[1, 2, 4], df=[1, 2, 3])[key]): go(f'{key}{n}', lambda: f(B, t(f'{key}{n}')))
        if key in F: go(f'{key}{n9}', lambda: sg_(B, F[key]))
    if want('df'): B.info['dif'] = [round(v, 3) for v in (B.c['diff']['w'], *B.c['diff']['z'])] + [B.pipe]
    if dy: B.build(0)
    if want('hd'):
        for n, L_ in ((1, [['vent', dict(n=3, w=.115, st=.072, l=.05, h=.013)]]), (6, [['vent', dict(n=6, w=.085, st=.052, l=.040, h=.010, z=.5)]]), *(((2, [['scoop', {}]]),) if 2 in R.get('nhd', []) else ()), *(((3, [['twin', {}]]),) if 3 in R.get('nhd', []) else ())): go(f'hd{n}', lambda: Lo.parts(B, L_))
        if 'hd' in F: go('hd9', lambda: Lo.parts(B, F['hd'])); log += ['hd9 не поместилось: ' + ' '.join(B.miss)] if getattr(B, 'miss', None) else []
    if want('rf'):
        B.roof = Lo.roof(B); B.miss = []
        if B.roof:
            for n, L_ in ((6, [['fins', dict(n=1, h=.055, l=.46)]]), (7, [['vort', dict(n=7)]])): go(f'rf{n}', lambda: Lo.parts(B, L_, 'r'))
            z = B.roof[1] + .11; B.c['ant'] = (0, z); go('rf9', lambda: K.roofs(B, t('rf9')))
        if 'rf' in F and (B.roof or F['rf'][0][0] == 'slats'): go('rf11', lambda: Lo.parts(B, F['rf'], 'r')); log += ['rf11 не поместилось: ' + ' '.join(B.miss)] if getattr(B, 'miss', None) else []
def make(i, want):
    B = NB(i); conf(B); o = {}; R = B.o; log = []
    if want('sp'):
        for n in R.get('sp', CFG['sp']):
            if n == 1: continue
            try: o[f'sp{n}'] = STD[n](B)
            except Exception as e: log.append(f'sp{n}: {type(e).__name__} {e}')
        if 'sig' in R:
            try: o['sp19'] = sig(B, R['sig'])
            except Exception: import traceback; log.append(f'sp19: {traceback.format_exc()[-300:]}')
    if any(want(k) for k in ('sl', 'sk', 'df', 'hd', 'rf')): low(B, R, want, o, log)
    for k in ('ar', 'ex'):
        if want(k): Ar.make(B, k, R, o, log)
    o = {k: {a: b for a, b in v.items() if b is not None} for k, v in o.items() if v}; log += check(B, o); os.makedirs(OUT, exist_ok=True); f = f'{OUT}/{i}.npz'
    old = {} if not os.path.exists(f) else glbio.load_npz(f); keep = {k: q for k, q in old.items() if not want(re.match(r'L0_Zk([a-z]+)', k)[1])}
    glbio.save_npz({**keep, **{f'L0_Zk{n}_{m}': q for n, d in o.items() for m, q in d.items()}}, f)
    t = {n: sum(len(q['I']) for q in d.values()) for n, d in o.items()}; print(f'{i}: {json.dumps(B.info, default=float)} граней {t}' + ''.join('\n   ! ' + l for l in log), flush=True)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; ids = list(CFG['cars']) if a[0] == 'all' else a[0].split(); w = set(a[1].split(',')) if len(a) > 1 else None
    for i in ids: make(i, lambda k: w is None or k in w)
