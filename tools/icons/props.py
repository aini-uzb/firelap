"""Предметы, которые нужны нескольким значкам: кубок, шлем, стрелки, молния, облако, монета, конус, колесо"""
from kit import *

def star3(R, r, h, n=5):
    """гранёная звезда: рёбра от середины к лучам, лицом к зрителю"""
    P = star(n, R, r); m = len(P); V = [(0, 0, h), (0, 0, -h)] + [(x, y, 0) for x, y in P]; return poly(V, [(0, 2 + i, 2 + (i + 1) % m) for i in range(m)] + [(1, 2 + (i + 1) % m, 2 + i) for i in range(m)], bev=R * .018, seg=1, ang=8, sm=6)
def inlay(c, d, m, g, b=.05, k=.0):
    """знак из металла с фаской, спереди вставка"""
    put(ext(c, d, b), m)
def cup(star_=True, base=0x6a2bff):
    """кубок высотой 1.7, стоит на y=0"""
    g = gold(.2); put(rev([(0, 0), (.44, 0), (.44, .17), (0, .17)], f=.05), candy(base, 0x9a5bff)); q = rev([(0, .17), (.33, .17), (.30, .26), (.12, .34), (.085, .44), (.085, .50), (.15, .56), (.15, .61), (.10, .66), (.22, .74), (.45, .92), (.55, 1.18), (.575, 1.56), (.64, 1.62), (.64, 1.69), (.57, 1.69), (.50, 1.56), (.46, 1.2), (.36, .98), (0, .84)], f=.03, n=128); P = q['P']; a = np.arctan2(P[:, 2], P[:, 0]); k = 1 - .055 * np.abs(np.sin(a * 9)) * ss(.70, .82, P[:, 1]) * ss(1.16, 1.04, P[:, 1]); P[:, 0] *= k; P[:, 2] *= k; put(smooth(P, q['I'], 32), g); put(rev([(.0, 1.60), (.655, 1.60), (.655, 1.66), (0, 1.66)], f=.02), chrome(.1)) if 0 else None
    for s in (1, -1): put(rope(bez((s * .53, 1.48, 0), (s * .80, 1.50, 0), (s * .90, 1.28, 0), (s * .74, 1.02, 0), (s * .44, .92, 0)), .062), g)
    if star_: put(star3(.27, .118, .10), white(.12), (0, 1.33, .545), rx(-6))

def hs(u, v):
    """поверхность шлема: u вокруг (0 спереди), v вверх (90 макушка), градусы"""
    a, e = np.radians(u), np.radians(v); c = np.cos(e); w = np.sign(c) * np.abs(c) ** np.where(e < 0, .5, 1.); x, y, z = np.sin(a) * w * .86, np.sin(e) * np.where(e < 0, .98, .95), np.cos(a) * w * 1.0; k = ss(-2, -42, v); f = np.clip(np.cos(a), 0, 1) ** 1.6; return np.c_[x * (1 - .05 * k), y, z + .17 * k * f]
def helmet(h, top, acc=0xffffff, vis=((0, 0x2a1cff), (.45, 0x16c8ff), (.8, 0xff5ad0), (1, 0xffb03a))):
    """гоночный шлем, лицом к зрителю, радиус около 1"""
    n, m = 96, 60; U = np.arange(n) * 360 / n - 180; V = np.linspace(-58, 90, m); uu, vv = [x.ravel() for x in np.meshgrid(U, V)]; P = hs(uu, vv); F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)] + [tuple(range(n))[::-1]]
    put(poly(P, F, sm=60), candy(h, top, .2)); R = hs(U, U * 0 - 58); put(tube(np.r_[R, R[:2]], .055, 10), ink()); I = ink(0x120f33)
    put(patch(hs, -92, 92, -21, 35, .0, .07, .55), I); put(patch(hs, -82, 82, -13, 28, .045, .05, .55, 64), ramp(list(vis), 0, .75, .07))
    for a, b, c in ((-13, 13, acc), (-24, -17, 0xffd23a), (17, 24, 0xffd23a)): put(patch(hs, a, b, 38, 128, .008, .035, .15, 60), candy(c))
    put(patch(hs, -17, 17, -46, -31, .012, .05, .4), I)
    for s in (1, -1): put(patch(hs, min(s * 30, s * 84), max(s * 30, s * 84), -47, -30, .008, .035, .5), candy(acc)); p = hs(A(s * 90), A(7))[0]; put(rod(p * .97, p * 1.07, .13), chrome(.15))
def arrow2(L=1, w=.34, hw=.8, hl=.5, f=.05):
    """прямая стрелка вправо, середина в нуле"""
    a = L / 2; return rc([(-a, -w / 2), (a - hl, -w / 2), (a - hl, -hw / 2), (a, 0), (a - hl, hw / 2), (a - hl, w / 2), (-a, w / 2)], [f, f * .4, f, f * 1.4, f, f * .4, f])
def arcarrow(R, w, a0, a1, hw=2.1, hl=1.5, f=.04):
    """дуга со стрелкой на конце a1 (градусы), контур"""
    s = 1 if a1 > a0 else -1; g = np.radians(np.linspace(a0, a1, 48)); c = lambda r, a: A(r * math.cos(a), r * math.sin(a)); e = g[-1]; d = s * w * hl / R
    return np.r_[[c(R + w / 2, x) for x in g], rc([c(R + w / 2, e), c(R + w * hw / 2, e), c(R, e + d * 1.0), c(R - w * hw / 2, e), c(R - w / 2, e)], [0, f, f, f, 0]), [c(R - w / 2, x) for x in g[::-1]]]
def bendarrow(P, w, hw, hl, f=.02):
    """стрелка вдоль гладкой кривой: ширина w, наконечник hw на hl"""
    P = np.array(P, 'f8'); n = len(P); R = ribbon(P, w); d = P[-1] - P[-2]; d /= np.linalg.norm(d); v = A(-d[1], d[0]); e = P[-1]; return np.r_[R[:n - 1], rc([e + v * w / 2, e + v * hw / 2, e + d * hl, e - v * hw / 2, e - v * w / 2], [0, f, f, f, 0]), R[n + 1:]]
def bolt(s=1): return rc(np.array([(.10, .95), (-.42, -.08), (-.06, -.08), (-.18, -.95), (.44, .16), (.06, .16), (.36, .95)]) * s, .045 * s)
def tick(s=1): return ribbon_corner([(-.62, .02), (-.18, -.44), (.66, .50)], .30, s)
def ribbon_corner(P, w, s=1):
    P = np.array(P, 'f8') * s; w = w * s / 2; d1, d2 = P[1] - P[0], P[2] - P[1]; d1 /= np.linalg.norm(d1); d2 /= np.linalg.norm(d2); n1, n2 = A(-d1[1], d1[0]), A(-d2[1], d2[0]); b = (n1 + n2) / (1 + n1 @ n2); return rc([P[0] - n1 * w, P[1] - b * w, P[2] - n2 * w, P[2] + n2 * w, P[1] + b * w, P[0] + n1 * w], w * .55)
def ribbon_poly(P, w):
    """полоса ширины w вдоль ломаной с острыми углами"""
    P = np.array(P, 'f8'); d = np.diff(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); n = np.c_[-d[:, 1], d[:, 0]]; B = [n[0]] + [(n[i] + n[i + 1]) / (1 + n[i] @ n[i + 1]) for i in range(len(n) - 1)] + [n[-1]]; B = np.array(B) * w / 2; return np.r_[P - B, (P + B)[::-1]]
def cloud(s=1, seed=0): r = np.random.default_rng(seed); return blob([(x * s, y * s, z * s, q * s) for x, y, z, q in ((-.62, -.05, 0, .34), (-.22, .20, .02, .46), (.28, .14, 0, .42), (.66, -.06, 0, .32), (0, -.12, .16, .36), (-.34, -.14, .1, .3), (.38, -.14, .1, .3))], .045 * s, 8)
def coin(R=.5, h=.13, sign=True, m=None):
    """монета лицом к зрителю"""
    g = m or gold(.2); q = [(ext([circ(R, n=72), circ(R * .80, n=72)], h, .03), g), (rev([(0, -h * .28), (R * .82, -h * .28), (R * .82, h * .28), (0, h * .28)], 'z', 64), metal(0xffa01a, .28, 0xffc84a))]
    if sign:
        k = R * .56; e = lambda c, z=h * .8: q.append((ext(c, z, .02 * R / .5), candy(0xfff0a0, 0xffffff, .2, .25))); w = .26 * k
        # знак рубля: стойка, петля и черта
        O = np.r_[[(-.55, .98)], np.c_[.10 + .55 * np.cos(np.linspace(math.pi / 2, -math.pi / 2, 20)), .43 + .55 * np.sin(np.linspace(math.pi / 2, -math.pi / 2, 20))], [(-.55, -.12)]] * k; I = np.r_[[(-.27, .72)], np.c_[.10 + .29 * np.cos(np.linspace(math.pi / 2, -math.pi / 2, 16)), .43 + .29 * np.sin(np.linspace(math.pi / 2, -math.pi / 2, 16))], [(-.27, .14)]] * k; e([O, I]); e(rrect(.28 * k, 1.98 * k, .06 * k, (-.41 * k, 0))); e(rrect(1.15 * k, .24 * k, .06 * k, (-.18 * k, -.42 * k)))
    return q
def cone(s=1, c=0xff5a10):
    """дорожный конус, стоит на y=0"""
    with group(None, None, s):
        put(ext(rrect(1.1, 1.1, .16), .12, .05), candy(c, 0xff8a2a), (0, .06, 0), rx(90)); f = lambda y: .40 - .285 * y
        for a, b, m in ((.10, .42, candy(c, 0xff8a2a)), (.42, .68, white()), (.68, .92, candy(c, 0xff8a2a)), (.92, 1.10, white()), (1.10, 1.28, candy(c, 0xff8a2a))): put(rev([(0, a), (f(a), a), (f(b), b), (0, b)], f=.012), m)
def spark(s=1, h=0xffffff, e=6): return ext(star(4, s, s * .17, f=0), s * .10, s * .03), glow(h, e)
def wheel(spk='spS', rim=None, tyre=None, cal=None, k=1., w=1., side=1, only=None):
    """настоящее колесо игры: ось вдоль z, лицом к зрителю, радиус 1"""
    W = {**npz('wheels.npz'), **npz('rout/rims.npz')}; R = rot('y', -math.pi / 2)
    for n, q in W.items():
        p, m = n.split('_')[1:]
        if n[:2] != 'L0' or p not in ('wheel', 'disc', 'caliper', spk): continue
        q = {a: q[a] for a in ('P', 'N', 'I')}; mt = {'tyre': tyre or rubber(), 'rim': rim, 'rimlip': rim, 'caliper': cal or candy(0xff2433)}.get(m) or carmat(m, 0, None, 0xf2f4ff, 0xff2433); spinR = np.eye(3) if p == 'caliper' else rot('x', TAU * T() * 2 / 5)
        put(q, mt, None, R @ spinR @ np.diag([w, 1, 1]), k / .362)
