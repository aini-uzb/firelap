"""Губы, пороги, диффузоры, капоты и крыши новых машин: обычные варианты берутся из kit_real.py, фирменные собираются здесь.
Фирменная деталь описана в kit_new.json: low: { sl: {…}, sk: {…}, df: {…}, hd: [[…]], rf: [[…]] }, имена в kn. Вызывает kit_new.py"""
import kit_real as K
from kit_real import *
red = lambda q, c=(.42, .012, .010): {**q, 'col': np.tile(np.array(c, 'f4'), (len(q['P']), 1))}
SG = (1, -1)

def conf(B):
    """где у машины что стоит: свес, диффузор, ровные места на капоте, крыша"""
    c = B.c; o = B.o; (xf_, zf), _, (xr, zr), _ = B.hub; rf, rr = B.RA; za = zf + rf + .06; ov = B.z1 - za
    c['rods'] = tuple(o.get('rods', (.15, .37))); c['can'] = o.get('can', [((za + ov * .62, .30), (za + ov * .12, .345), .070), ((za + ov * .50, .40), (za + ov * .12, .45), .056)])
    if 'dw' in o or True:
        soft = [v for k, v in B.P.items() if not re.search('_(chrome|metal|inner|gap|glass|tex)$', k) and not k.startswith('L0_Zf_')]; B.nb = cast_bvh(soft); un = lambda x, z: (lambda h: None if h[0] is None else h[0][1])(B.nb.ray_cast(Vector((float(x), B.lo, float(z))), Vector((0, 1, 0)), 2))
    B.lo = -.5; zs = np.arange(B.z0 - .02, zr - rr * .6, .01); XS = np.arange(-.50, .51, .05); q = []
    for z in zs: v = [un(x, z) for x in XS]; v = [y for y in v if y is not None and y < .62]; q.append(np.percentile(v, 30) if len(v) > 12 else 9)
    q = np.array(q); lo = o.get('dlow', min(.47, q[:26].min() + .10)); k = int(np.argmax(q < lo)); zb = o.get('dz', float(zs[k]) + .012); w = o.get('dw', min(.60, abs(xr) - .145 * B.W - .045)); yb = float(q[k:k + 3].min()); B.dh = (zs, np.where(q > 8, np.nan, q)); B.un = un
    P_ = [v['P'] for k_, v in B.P.items() if re.search('_(chrome|metal|gloss|tex)$', k_)]; P_ = np.concatenate(P_) if P_ else np.zeros((0, 3)); m = (P_[:, 2] < zb + .22) & (P_[:, 1] < yb + .015) & (P_[:, 1] > .05) & (np.abs(P_[:, 0]) < w + .04); B.pipe = None
    if m.sum() > 12: # труба висит ниже кромки: диффузор встаёт между трубами
        x_ = np.abs(P_[m, 0]).min(); B.pipe = round(float(x_), 3); w = min(w, x_ - .030) if x_ > .27 else w
    c['diff'] = dict(w=w, z=(min(zb + .40, zr - .06), zb), fins=(w * .28, w * .62, w * .93), lamp=.0)
class Low:
    """кузов для диффузора: вместо облака точек ровная линия низа, трубы не в счёт"""
    def __init__(s, B): s.B = B; s.c = B.c; s.i = B.i; s.cfg = dict(floor=.30); z, y = B.dh; m = ~np.isnan(y); zz = np.linspace(z[0], z[-1], 160); s.A = np.c_[zz * 0, np.interp(zz, z[m], K.smo(y[m], 3)), zz]
    def pts(s): return s.A
    def under(s, x, z): return s.B.un(x, z)
    def spread(s, xs, y0, y1, w): return spread(s.B, xs, y0, y1, w)
    def notch(s, X, prof, za, zb, w): return notch(s.B, X, prof, za, zb, w)
def tips(B, dy=0.):
    """где по ширине стоят насадки выхлопа всех вариантов: нижняя и верхняя точка на каждые 4 мм. Берутся из уже собранного файла, поэтому ex собирают раньше df"""
    X = np.arange(-1.1, 1.1, .004); lo = np.full(len(X), 9.); hi = np.full(len(X), -9.); zf = np.full(len(X), -9.); f = f'{HERE}/out/kit/{B.i}.npz'; B.tip = (X, lo, hi, zf)
    if not os.path.exists(f): return
    for k, q in glbio.load_npz(f).items():
        if not re.match(r'L0_Zkex[1-6]_', k): continue
        T = q['P'][q['I'].astype(int)]; a, b = T[:, :, 0].min(1), T[:, :, 0].max(1); z1 = T[:, :, 2].max(1); y0, y1 = T[:, :, 1].min(1) - dy, T[:, :, 1].max(1) - dy; i0 = np.clip(((a + 1.1) / .004).astype(int), 0, len(X) - 1); i1 = np.clip(((b + 1.1) / .004).astype(int) + 1, 0, len(X) - 1)
        for u, v, s, t, z in zip(i0, i1, y0, y1, z1): lo[u:v + 1] = np.minimum(lo[u:v + 1], s); hi[u:v + 1] = np.maximum(hi[u:v + 1], t); zf[u:v + 1] = np.maximum(zf[u:v + 1], z)
def busy(B, x, y0, y1, r=.013):
    X, lo, hi, _ = B.tip; m = np.abs(X - x) < r; return bool(((lo[m] < y1) & (hi[m] > y0)).any())
def notch(B, L_, prof, za, zb, w, r=.010):
    """вырезы в кромке поддона под насадки: столбцы (x, где кончается поддон)"""
    if getattr(B, 'tip', None) is None: return L_
    X, lo, hi, zf = B.tip; C = []
    for x, l, h, f in zip(X, lo, hi, zf):
        if h < 0 or f < zb: C.append(False); continue
        v = [prof(z) for z in np.linspace(zb - .03, min(f, za), 6)]; C.append(l < max(v) + .006 and h > min(v) - .016)
    C = np.array(C); B.cuts = o = []; k = 0
    if not C.any(): return L_
    C = np.convolve(C, np.ones(2 * int(r / .004) + 1), 'same') > 0
    while k < len(C):
        if not C[k]: k += 1; continue
        v = k
        while v < len(C) - 1 and C[v + 1]: v += 1
        a, b, f = X[k], X[v], zf[k:v + 1].max(); k = v + 1
        if a < w - .012 and b > -w + .012: o.append((max(a, -w), min(b, w), float(min(f + .012, za - .10, B.hub[2][1] + 9))))
    R = [q for q in L_ if not any(a - .004 < q[0] < b + .004 for a, b, _ in o)]
    for a, b, f in o:
        if a > -w + .001: R.append((a - .0015, zb))
        R += [(x, f) for x in np.linspace(a, b, max(2, int((b - a) / .02) + 1))]
        if b < w - .001: R.append((b + .0015, zb))
    return sorted(R)
def spread(B, xs, y0, y1, w, gap=.042):
    """рёбра диффузора не заходят на трубы: ребро отъезжает до свободного места, а если рядом уже есть ребро, убирается"""
    if getattr(B, 'tip', None) is None: return xs
    o = [x for x in xs if not busy(B, x, y0, y1)]
    for x in xs:
        if x in o: continue
        for d in np.arange(.004, .20, .004):
            q = [v for v in (x - np.sign(x or 1) * d, x + np.sign(x or 1) * d) if abs(v) <= w - .006 and not busy(B, v, y0, y1) and all(abs(v - u) > gap for u in o)]
            if q: o.append(q[0]); break
    return o
def diffs(B, want): return K.diffs(Low(B), want)

def fence(q, N, O_, yt, u0, u1, h, t=.0075, lean=0.):
    g = []; n = len(q)
    for sg in SG:
        S = []
        for v in np.linspace(u0, u1, 15):
            k = (sg * v + 1) / 2 * (n - 1); a = int(min(k, n - 2)); f = k - a; I = lambda A: A[a] * (1 - f) + A[a + 1] * f; p, e, y, w = I(q), I(N), I(yt), I(O_); e = e / np.linalg.norm(e); r = (v - u0) / (u1 - u0); hh = h * r ** 1.25 + .003
            S.append([(p[0] + e[0] * d, y - .006 + b, p[1] + e[1] * d) for d, b in ((w - .003, 0), (w + t - .003, 0), (w + t + .004 + lean * hh, hh), (w + .004 + lean * hh, hh))])
        g.append(loft(S, sm=28))
    return g
def lip(B, s):
    """фирменная губа: c вылет по центру, s по бокам, up загиб краёв, fe торцы, teeth зубцы сверху, tier второй ярус, mid выступ посередине, pin цветная кромка, light полоса света, can клыки, notch вырез в центре"""
    q, N, yl, yt, x_, u = K.front(B); n = len(q); lat = 1 - np.abs(N[:, 1]); fade = .10 + .90 * (1 - ss(.93, 1., u)); O = L(s.get('c', .05), s.get('s', .028), ss(.25, .85, lat)) * fade; g = []; gl = []; o = {}
    if s.get('mid'): O = O + s['mid'] * (1 - ss(.10, .26, u)) * fade
    if s.get('notch'): O = np.maximum(O - s['notch'] * (1 - ss(.12, .24, u)), .012)
    if s.get('side'): O = O + s['side'] * ss(.38, .58, u) * (1 - ss(.80, .93, u)) # крылья по углам
    if s.get('saw'): O = O + s['saw'] * (.5 + .5 * np.cos(u * s.get('sn', 7) * TAU)) * (1 - ss(.6, .75, u)) * fade
    curl = s.get('up', 0.) * ss(.45, .9, u) if s.get('up') else None; g.append(K.ledge(B, q, N, yt, O, s.get('th', .012), curl=curl, band=None if not s.get('band') else s['band'] * (1 - .55 * ss(.3, .7, u)) * (1 - ss(.80, .97, u)) + .012))
    if s.get('fe'): g += fence(q, N, O, yt, *s['fe'])
    for v in np.linspace(s.get('t0', .10), s.get('t1', .70), s.get('teeth', 0)):
        for sg in SG: k = int(round((sg * v + 1) / 2 * (n - 1))); p, e = q[k], N[k]; w = max(O[k], .02); h = s.get('thh', .030); gl.append(xf(slab(rounded([(.004, -.003), (w - .004, -.003), (w - .010, h * .45), (.004, h)], .004, 2), 0, .006, .0015), rot('y', math.atan2(e[0], e[1])), (p[0], yt[k], p[1])))
    if s.get('tier'):
        h2 = s['tier']; O2 = O * .72; U = []
        for k in range(n):
            if u[k] > .80: continue
            p, e = q[k], N[k]; f = float(1 - ss(.66, .80, u[k])); y = yt[k] + h2; F = [((h - (p[0], 0, p[1]))[[0, 2]] @ e) for h in (B.ray((p[0] + e[0] * .4, y + v, p[1] + e[1] * .4), (-e[0], 0, -e[1]), None, .5)[0] for v in (-.004, .004, .013)) if h is not None]; i0 = max([.018] + [v + .002 for v in F]); a = np.array([i0, L(i0 + .001, max(O2[k], i0 + .004), f), L(i0 + .0015, max(O2[k] + .002, i0 + .006), f), L(i0 + .001, max(O2[k] - .003, i0 + .003), f), i0]); U.append([(p[0] + e[0] * d, y + b, p[1] + e[1] * d) for d, b in zip(a, (0, 0, .004, .0085, .0085))])
        g.append(loft(U, sm=30))
        for v in (.12, .36, .60):
            for sg in SG: k = int(round((sg * v + 1) / 2 * (n - 1))); p, e = q[k], N[k]; gl.append(xf(slab(rounded([(.024, -.002), (O2[k] - .010, -.002), (O2[k] - .016, h2 + .004), (.024, h2 + .004)], .004, 2), 0, .007, .0015), rot('y', math.atan2(e[0], e[1])), (p[0], yt[k], p[1])))
    if s.get('can'):
        for v in B.c['can'][:s['can']]: g += [y for y in (canard(B, sg, *v) for sg in SG) if y is not None]
    def rib(h0, h1, d0, d1, lim): # тонкая полоса по самой кромке
        J = [k for k in range(n) if u[k] < lim]; cu = curl if curl is not None else np.zeros(n); th = s.get('th', .012)
        return loft([[(q[k][0] + N[k][0] * (O[k] + d), yt[k] - th * .5 + cu[k] + h, q[k][1] + N[k][1] * (O[k] + d)) for d, h in ((d0, h0), (d1, h0), (d1, h1), (d0, h1))] for k in J], sm=30)
    if s.get('pin'): o['accent'] = red(rib(-.0035, .0035, -.004, .0022, .90), s['pin'] if isinstance(s['pin'], list) else (.42, .012, .010))
    if s.get('light'): o['head'] = rib(-.0025, .0025, -.004, .0022, s['light'])
    o[s.get('mat', 'k')] = merge(g)
    if gl: o['gloss'] = merge(gl)
    return o
def canard(B, sg, a, b, w):
    S = []; m = 17; R = []
    for t in np.linspace(0, 1, m):
        z = L(a[0], b[0], t); y = L(a[1], b[1], t ** 1.25); h, nn, mt = B.hit((sg * 2.2, y, z + .55 * (1 - t)), (-sg * 1.6, 0, -.55 * (1 - t) * .9)); R.append(None if h is None or not re.match('paint|gloss|trim|carbon', mt) else (h, nn))
    if any(r is None for r in R): return None
    H = np.array([r[0] for r in R]); NN = np.array([r[1] for r in R])
    if np.abs(np.diff(H[:, 0], 2)).max() > .02: return None
    for k in range(m):
        t = k / (m - 1); h = H[k]; e = np.array([NN[k][0], 0, NN[k][2]]); e = e / max(np.linalg.norm(e), 1e-6); up = np.array([0, 1, 0]); ww = w * (math.sin(math.pi * min(1, .06 + t * .72)) ** .8); tl = .0030; c = .50 * ww
        S.append([h - e * .0006 - up * tl, h + e * ww * .6 - up * tl * .9 + up * c * .35, h + e * ww + up * (c - tl * .5), h + e * ww + up * (c + tl * .3), h + e * ww * .6 + up * (tl * .9 + c * .35), h - e * .0006 + up * tl])
    return loft(S, sm=30)

def skirt(B, s):
    """фирменный порог: o вылет, up загиб, rear шире к заднему колесу, band накладка на борт, fins плавники (число, высота, наклон), tail крыло перед задним колесом, pin кромка, step уступ, light"""
    Z, X, wide, yt = K.sill(B); n = len(Z); t = np.linspace(0, 1, n); a, b = Z[0], Z[-1]; g = []; gl = []; o = {}
    out = (np.maximum(s.get('o', .04), np.minimum(wide, .13) * .80 + s.get('o', .04) * .55) + s.get('rear', 0) * (1 - ss(0, .45, t)) + s.get('step', 0) * ((t > .36) * 1.)) * (.12 + .88 * ss(0, .06, t) * (1 - ss(.90, 1, t)))
    if s.get('wave'): out = out + s['wave'] * np.sin(t * math.pi) ** 2
    curl = s['up'] * ss(0, .2, t) * (1 - ss(.75, 1, t)) if s.get('up') else None; bd = s['band'] * (.45 + .55 * ss(0, .08, t) * (1 - ss(.92, 1, t))) if s.get('band') else None
    for sg in SG:
        g.append(K.ledge(B, [(sg * x, z) for x, z in zip(X, Z)], [(sg, 0)] * n, yt, out, .011, .05, curl, bd)); f = lambda z: (np.interp(z, Z, X), np.interp(z, Z, out), np.interp(z, Z, yt) + (0 if curl is None else np.interp(z, Z, curl) * .5))
        if s.get('fins'):
            m, h, ln = s['fins']
            for v in np.linspace(.12, .88, int(m)): zc = L(a, b, v); x, w, y = f(zc); q = slab(rounded([(ln, -.004), (ln * .55, h * .4), (-ln * .75, h), (-ln, h * .85), (-ln, -.004)], .006, 3), 0, .0065, .0015); gl.append(xf(q, rot('y', sg * .14), (sg * (x + w * .62), y, zc)))
        if s.get('tail'): # высокий плавник перед задним колесом
            S = []; h0, l0 = s['tail']
            for z in np.linspace(a + .070, a + .070 + l0, 13): r = (z - a - .070) / l0; x, w, y = f(z); x += w - .010; h = h0 * (1 - r) ** 1.5 + .002; S.append([(sg * (x - .004), y - .004, z), (sg * (x + .005), y - .004, z), (sg * (x + .005 + h * .10), y + h, z - h * .45), (sg * (x - .003 + h * .10), y + h, z - h * .45)])
            g.append(loft(S, sm=28))
        J = [k for k in range(n) if .05 < t[k] < .95]; cu = np.zeros(n) if curl is None else curl; edge = lambda h0, h1: loft([[(sg * (X[k] + out[k] + d), yt[k] - .0055 + cu[k] + h, Z[k]) for d, h in ((-.004, h0), (.0022, h0), (.0022, h1), (-.004, h1))] for k in J], sm=30)
        if s.get('pin'): o.setdefault('accent', []).append(red(edge(-.0035, .0035), s['pin'] if isinstance(s['pin'], list) else (.42, .012, .010)))
        if s.get('chrome'): o.setdefault('chrome', []).append(edge(-.004, .004))
    o = {k: merge(v) for k, v in o.items()}; o[s.get('mat', 'k')] = merge(g)
    if gl: o['gloss'] = merge(gl)
    return o

def diff(B, s):
    """фирменный диффузор: fins доли ширины, dep глубина рёбер, out вылет, th толщина, end торцы, mid блок посередине (lamp фонарь, boat клин, twin две трубы), wings крылышки между рёбрами, pin"""
    c = dict(B.c['diff']); o = {}; w = c['w']; keep = B.c['diff']; F = [v * w for v in s.get('fins', (0, .35, .7))]; nm = 'df2' if len(F) > 2 else 'df1'; c['fins'] = tuple(F[-3:]) if len(F) >= 3 else tuple((F * 3)[:3]); B.c['diff'] = c; r = diffs(B, lambda k: k == ('df4' if s.get('mid') == 'lamp' else 'df3' if s.get('race') else 'df2')); B.c['diff'] = keep
    d = next(iter(r.values())) if r else None
    if d is None: return None
    if B.pipe and B.pipe < .27 and B.pipe > .06: return None
    P = np.concatenate([q['P'] for q in d.values()]); zb = c['z'][1]; y = P[np.abs(P[:, 2] - zb) < .02]; ye = float(np.median(y[:, 1])) if len(y) else .2; low = float(P[:, 1].min()); g = []; gl = []
    if s.get('end'): # широкие торцы по краям поддона
        for sg in SG:
            if getattr(B, 'tip', None) is None or not busy(B, sg * (w + .004), max(.085, low) - .006, ye + .016): g.append(slab(rounded([(zb + .30, ye - .010), (zb - .01, ye + .012), (zb - s['end'], ye + .012), (zb - s['end'] - .015, max(.085, low)), (zb + .16, max(.085, low))], .012, 3), sg * (w + .004), .009, .002))
    if s.get('boat') and not (getattr(B, 'tip', None) and any(busy(B, x, ye - .070, ye) for x in (-.08, -.04, 0, .04, .08))): g.append(loft([[(-x, ye - .004, z), (x, ye - .004, z), (x * .7, ye - h, z), (-x * .7, ye - h, z)] for z, x, h in ((zb + .30, .05, .012), (zb + .10, .10, .045), (zb - .055, .085, .055), (zb - .06, .080, .050))], sm=25))
    if s.get('wing') and not (getattr(B, 'tip', None) and any(busy(B, x, ye - .075, ye - .030) for x in np.linspace(-w * .9, w * .9, 60))): # крылышко под бампером между рёбрами
        W_ = w * .90; f = lambda x: (ye - .052, zb + .035, .085, .28, .09, .10); g.append(K.wing(-W_, W_, f, 21))
    o = {k: v for k, v in d.items()}; o['k'] = merge([o['k'], *g]) if 'k' in o else merge(g)
    if s.get('pin'): # цветная черта по кромке
        g_ = []; U = [-w * .96, *[v for a, b_, _ in getattr(B, 'cuts', []) for v in (a - .006, b_ + .006)], w * .96]
        for a, b_ in zip(U[::2], U[1::2]):
            if b_ - a > .05: g_.append(loft([[(x, ye - .0015 + h, zb + z) for z, h in ((.003, -.003), (.003, .0035), (-.0022, .0035), (-.0022, -.003))] for x in np.linspace(a, b_, max(4, int((b_ - a) / .04)))], sm=30))
        if g_: o['accent'] = red(merge(g_), s['pin'] if isinstance(s['pin'], list) else (.42, .012, .010))
    return o

# ---------- капот и крыша: места ищутся по карте высот, деталь ложится только на ровную краску
def flat_at(B, cx, cz, w, l, key='h', step=.012):
    """насколько ровно под рамкой: наибольшее отклонение от гладкой поверхности; None, если под ней не краска"""
    X, Z = np.meshgrid(np.arange(cx - w, cx + w + .001, step), np.arange(cz - l, cz + l + .001, step)); a, q = B.m(X, Z), B.m(X, Z, 'R')
    if (a - q > .0015).mean() > .004 or (q < 0).any() or (B.m(X, Z, 'G') > a - .003).any(): return None
    if key and not all((lambda h: h[0] is not None)(B.pan[key].ray_cast(Vector((x, 3, z)), Vector((0, -1, 0)), 5)) and abs(B.pan[key].ray_cast(Vector((x, 3, z)), Vector((0, -1, 0)), 5)[0][1] - float(B.m(x, z))) < .004 for x in (cx - w, cx, cx + w) for z in (cz - l, cz, cz + l)): return None
    x, z = (X - cx).ravel(), (Z - cz).ravel(); A = np.stack([x * 0 + 1, x, z, x * x, z * z, x * z], 1); c = np.linalg.lstsq(A, q.ravel(), rcond=None)[0]; return float(np.abs(A @ c - q.ravel()).max())
def place(B, w, l, x0, x1, tz, key='h', tol=.007, both=1):
    """ближайшее к желаемому ровное место: x от x0 до x1, z около tz"""
    best = None
    for cx in ([0.] if x1 == 0 else np.arange(x0, x1 + .001, .02)):
        for dz in np.arange(-.30, .301, .03):
            f = [flat_at(B, sg * cx, tz + dz, w, l, key) for sg in (SG if cx else (1,))]
            if any(v is None or v > tol for v in f): continue
            sc = abs(dz) + max(f) * 12 + abs(cx - (x0 + x1) / 2) * .5
            if best is None or sc < best[0]: best = (sc, float(cx), float(tz + dz))
    return best and best[1:]
def louvre(B, cx, z, w, l=.050, h=.013):
    Y = lambda x, z: B.Y(x, z, .6); n = 13; a = []; b = []
    for u in np.linspace(-1, 1, n): x = cx + u * w; e = max(0., 1 - u ** 6); a.append([(x, Y(x, z + l * .5) - .0008, z + l * .5), (x, Y(x, z) + h * .75 * e + .0004, z), (x, Y(x, z - l * .42) + h * e + .0004, z - l * .42), (x, Y(x, z - l * .42) + (h - .004) * e, z - l * .42), (x, Y(x, z) + (h * .75 - .004) * e, z), (x, Y(x, z + l * .5) - .0020, z + l * .5)]); b.append([(x, Y(x, z - l * .42) + .0015, z - l * .40), (x, Y(x, z - l * .42) + (h - .0035) * e, z - l * .40)])
    return loft(a, sm=30), K.grid(np.array(b), 30, (0, 0, -1))
class Back:
    """кузов, развёрнутый задом наперёд: ковш получается открытым назад"""
    def __init__(s, B): s.B = B; s.c = B.c; s.i = B.i
    def Y(s, x, z, d=None): return s.B.Y(-x, -z, d)
def turn(q): return {**q, 'P': q['P'] * np.array([-1, 1, -1], 'f4'), 'N': q['N'] * np.array([-1, 1, -1], 'f4')}
def parts(B, L_, key='h'):
    """набор из таблицы: [вид, …]. scoop ковш, twin два, cowl открыт к стеклу, vent щели, slot одна широкая, pins замки, rib гребни, fin плавник, naca"""
    o = collections.defaultdict(list); P = [q for k, q in B.P.items() if k.startswith(f'L0_Z{key}_') and not re.search('_(glass|inner|gap|chrome)$', k)] if key == 'h' else []
    hood = key == 'h'
    if key == 'h' and 'hz' in B.o: z0, z1, hx = B.o['hz']; B.pan = {}; key = None # капот не выделен в панель или сложный: зона дана руками, ровная краска ищется в ней
    elif key == 'h':
        if not P: return None
        V = np.concatenate([q['P'] for q in P]); z0, z1, hx = float(V[:, 2].min()), float(V[:, 2].max()), float(np.abs(V[:, 0]).max()); B.pan = {'h': cast_bvh(P)}
    else: z1, z0, hx = B.roof; B.pan = {}; key = None
    at = lambda f: z0 + (z1 - z0) * f; miss = []; full = lambda q: q
    for r in L_:
        k, p = r[0], (r[1] if len(r) > 1 else {}); n0 = sum(map(len, o.values()))
        if k in ('scoop', 'cowl'):
            w, l, h = p.get('w', .16), p.get('l', .46), p.get('h', .055)
            for q in (1., .85, .70, .55):
                s_ = place(B, w * q * 1.2, l * q * .52, 0, 0, at(p.get('z', .45)), key, p.get('tol', .012))
                if s_: break
            if s_:
                w, l, h = w * q, l * q, h * (q ** .5); z = s_[1] + l / 2
                if k == 'scoop': a, b = K.scoop(B, 0, z, w, l, h, p.get('tap', .30))
                else: a, b = (turn(v) for v in K.scoop(Back(B), 0, -(s_[1] - l / 2), w, l, h, p.get('tap', .12)))
                o[p.get('mat', 'k')].append(a); o['gap'].append(b)
                if p.get('split'): y = B.Y(0, z - .012, 0); o['gloss'].append(slab([(z + .006, y), (z + .002, y + h * .98), (z - .06, y + h * .98), (z - .06, y)], 0, .008, .002))
        elif k in ('twin', 'twincowl'):
            w, l, h = p.get('w', .085), p.get('l', .34), p.get('h', .036)
            for q in (1., .8, .65):
                s_ = place(B, w * q * 1.2, l * q * .52, p.get('x0', .20), p.get('x1', .52), at(p.get('z', .5)), key, p.get('tol', .010))
                if s_: break
            if s_:
                w, l, h = w * q, l * q, h * (q ** .5)
                for sg in SG: a, b = K.scoop(B, sg * s_[0], s_[1] + l / 2, w, l, h) if k == 'twin' else (turn(v) for v in K.scoop(Back(B), -sg * s_[0], -(s_[1] - l / 2), w, l, h, .12)); o[p.get('mat', 'k')].append(a); o['gap'].append(b)
        elif k == 'vent': # ряды щелей по бокам
            w, m, st, l, h = p.get('w', .10), p.get('n', 4), p.get('st', .058), p.get('l', .044), p.get('h', .011)
            for q in (1., .8, .6):
                m_ = max(2, int(round(m * q))); s_ = place(B, w * q + .012, m_ * st / 2, p.get('x0', .24), p.get('x1', .50), at(p.get('z', .55)), key, .008)
                if s_: break
            if s_:
                for sg in SG:
                    for j in range(m_): a, b = louvre(B, sg * (s_[0] + p.get('fan', .004) * j), s_[1] + ((m_ - 1) / 2 - j) * st, w * q * (1 - p.get('tap', .03) * j), l, h); o['k'].append(a); o['gap'].append(b)
        elif k == 'slot': # широкие щели посередине
            w, m, st, l, h = p.get('w', .26), p.get('n', 3), p.get('st', .075), p.get('l', .060), p.get('h', .016)
            for q in (1., .8, .6):
                s_ = place(B, w * q + .012, m * st / 2, 0, 0, at(p.get('z', .6)), key, .012)
                if s_: break
            if s_:
                for j in range(m): a, b = louvre(B, 0, s_[1] + ((m - 1) / 2 - j) * st, w * q * (1 - p.get('tap', .08) * j), l, h); o['k'].append(a); o['gap'].append(b)
        elif k == 'pins':
            s_ = None
            for z in np.arange(.86, .60, -.02):
                for x in np.arange(p.get('x', .48), .25, -.03):
                    f = [flat_at(B, sg * x, at(z), .022, .022, key) for sg in SG]
                    if all(v is not None and v < .004 for v in f): s_ = (x, at(z)); break
                if s_: break
            if s_:
                for sg in SG: x, z = sg * s_[0], s_[1]; y = B.Y(x, z, 0); o['metal'] += [pad_(B, x, z, .019, .019, .0035), cyl((x, y, z), (x, y + .015, z), .0055, 14, .0048, .001)]; o['gloss'].append(box((x, y + .0085, z), (.030, .0028, .0050), .001, 1))
        elif k == 'rib': # продольные гребни
            mt = p.get('mat') or ('k' if not hood else (lambda t: t if t in ('paint1', 'paint2') else 'k')(B.hit((p.get('x0', .12) + .001, 3, at(.5)), (0, -1, 0))[2])); m, x0, x1, h, a, b = p.get('n', 2), p.get('x0', .12), p.get('x1', .30), p.get('h', .012), p.get('a', .20), p.get('b', .85)
            for x in np.linspace(x0, x1, m):
                for sg in (SG if x else (1,)):
                    zz = np.linspace(at(a), at(b), 31); y = np.array([B.Y(sg * (x + p.get('fan', 0) * (z - zz[0])), z, -1) for z in zz]); X = [sg * (x + p.get('fan', 0) * (z - zz[0])) for z in zz]
                    if (y < 0).any() or np.abs(np.diff(y, 2)).max() > .008: continue
                    e = np.sin(np.linspace(0, math.pi, 31)) ** .6; W_ = p.get('w', .011 if mt == 'k' else .024); o[mt].append(loft([[(X[j] - W_, B.Y(X[j] - W_, z, y[j]) - .0006, z), (X[j] - W_ * .62, y[j] + h * e[j] * .52 + .0004, z), (X[j] - W_ * .22, y[j] + h * e[j] + .0006, z), (X[j] + W_ * .22, y[j] + h * e[j] + .0006, z), (X[j] + W_ * .62, y[j] + h * e[j] * .52 + .0004, z), (X[j] + W_, B.Y(X[j] + W_, z, y[j]) - .0006, z)] for j, z in enumerate(zz)], sm=50))
        elif k == 'fins': # плавники на крыше
            m, x, h, l = p.get('n', 1), p.get('x', 0), p.get('h', .06), p.get('l', .5); zz = np.linspace(min(z1, z0 + l), z0 + .02, 25); t = np.linspace(0, 1, 25)
            for X in ([0.] if m == 1 else [sg * x for sg in SG]): y = np.array([B.Y(X, z, -9) for z in zz]); hh = h * np.sin(math.pi * np.minimum(1, t * .62)) ** 1.15 * (1 - .10 * ss(.8, 1, t)); o[p.get('mat', 'k')].append(slab([*zip(zz, y - .0008), *list(zip(zz - hh * .30, y + np.maximum(hh, .002)))[::-1]], X, .010, .0028))
        elif k == 'vort':
            m, x1, h = p.get('n', 7), p.get('x1', min(.46, hx - .08)), p.get('h', .024); z = z0 + p.get('dz', .055)
            for x in np.linspace(-x1, x1, m):
                zc = z + p.get('arc', .03) * (abs(x) / x1) ** 2; f = lambda d: B.Y(x, zc + d, -9); w = .0032; a_ = p.get('yaw', .18) * np.sign(x); Q = [(x - w, f(.034) - .0008, .034), (x + w, f(.034) - .0008, .034), (x + w * 1.5, f(-.034) - .0008, -.034), (x - w * 1.5, f(-.034) - .0008, -.034), (x - .0016, f(-.03) + h, -.032), (x + .0016, f(-.03) + h, -.032)]
                if min(v[1] for v in Q) < 0: continue
                o['k'] += [xf(poly([(v[0] - x, v[1], v[2]) for v in Q], [(0, 3, 2, 1), (3, 4, 5, 2), (0, 4, 3), (1, 2, 5), (0, 1, 5, 4)], .0008, 1), rot('y', a_), (x, 0, zc)), pad_(B, x, zc, .014, .046, .0022)]
        elif k == 'bar': # балка с фарами над лобовым стеклом
            m, w = p.get('n', 6), min(p.get('w', .46), hx - .05); z = z1 - p.get('dz', .05); y0 = [B.Y(x, z, 0) for x in np.linspace(-w, w, 9)]; y = max(y0) + .045; o['gloss'] += [box((0, y, z), (2 * w + .03, .050, .040), .010, 3)]
            for x in np.linspace(-w, w, m * 2 + 1)[1::2]: o['head'].append(box((x, y, z + .0205), (2 * w / m * .74, .034, .004), .0015, 1))
            for sg in SG: yb = B.Y(sg * w * .84, z, 0); o['gloss'] += [box((sg * w * .84, (yb + y) / 2 - .008, z), (.018, y - yb + .010, .026), .003, 2), pad_(B, sg * w * .84, z, .022, .028, .005)]
        elif k == 'rack': # экспедиционный багажник
            w = min(p.get('w', .56), hx - .05); a, b = z1 - .12, z0 + .10; h = .075; Yt = max(B.Y(x, z, 0) for x in (-w, 0, w) for z in np.linspace(a, b, 7)) + h
            for sg in SG: o['gloss'].append(tube([(sg * w, Yt, a), (sg * w, Yt, b)], .011, 12)); [o['gloss'].extend([cyl((sg * w, B.Y(sg * w, z, Yt - h) + .002, z), (sg * w, Yt, z), .008, 10), pad_(B, sg * w, z, .022, .034, .006)]) for z in np.linspace(a - .10, b + .10, 3)]
            for z in np.linspace(a, b, p.get('n', 9)): o['gloss'].append(box((0, Yt, z), (2 * w, .010, .030), .003, 2))
            o['gloss'].append(tube([(-w, Yt + .045, a), (w, Yt + .045, a)], .010, 12)); [o['gloss'].append(cyl((sg * w, Yt, a), (sg * w, Yt + .045, a), .009, 10)) for sg in SG]
        elif k == 'edge': # крылышко на заднем краю крыши
            w = min(p.get('w', .44), hx - .06); ch, h = p.get('ch', .12), p.get('h', .045); f = lambda x: (max(B.Y(x * v, z0 + d, 0) for v in (.96, 1.) for d in (.02, .05)) + h, z0 + .075, ch, .16, .10, .08); fc = lambda x: (f(w)[0] * (abs(x) / w) ** 2 + f(0)[0] * (1 - (abs(x) / w) ** 2), z0 + .075, ch, .16, .10, .08); o['k'].append(K.wing(-w, w, fc, 25))
            for X in (-w * .62, w * .62): y, z, c_, a_, _, _ = fc(X); o['gloss'].append(slab([(z - .008, B.Y(X, z - .008, 0) - .001), (z - .012, y + .002), (z - .055, y + .010), (z - .052, B.Y(X, z - .052, 0) - .001)], X, .008, .002))
        elif k == 'slats':
            w, m = p.get('w', .40), p.get('n', 7); a, b = p['z']; B.c['slats'] = (w, a, b, m); q = K.roofs(B, lambda v: v == 'rf10'); o['k'].append(q['rf10']['k'])
        if sum(map(len, o.values())) == n0: miss.append(k)
    B.miss = miss
    return {k: merge(v) for k, v in o.items()} if o else None
def pad_(B, cx, cz, w, l, h):
    keep = B.__dict__.get('Yr'); return K.pad(B, cx, cz, w, l, h)

def roof(B):
    """крыша: где начинается, где кончается и какой ширины. У открытых машин None"""
    zs = np.arange(B.z0 + .3, B.z1 - .6, .01); y = B.m(zs * 0, zs); g = B.m(zs * 0, zs, 'G') > y - .004; H = B.o.get('ry', B.H); ok = (y > H - .075) & (y < H + .02) & ~g
    if ok.sum() < 18: # стеклянная крыша
        ok = (y > H - .05) & (y < H + .02)
        if ok.sum() < 18: return None
    k = int(np.argmax(y * ok)); a = b = k
    while a > 0 and ok[a - 1]: a -= 1
    while b < len(zs) - 1 and ok[b + 1]: b += 1
    if b - a < 14: return None
    zc = (zs[a] + zs[b]) / 2; xs = np.arange(0, 1, .01); yx = B.m(xs, xs * 0 + zc); w = xs[np.argmax(yx < y[(a + b) // 2] - .055)]; return float(zs[b]), float(zs[a]), float(w)
