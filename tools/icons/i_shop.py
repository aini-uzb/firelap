"""Двадцать разделов мастерской"""
from kit import *
from props import *
from kit import _ramp as _r

def rf():
    c = candy(0xff4a00, 0xff961a, .16); K = carbon(20)
    def S(u, v): h = .05 + .82 * (ss(-.02, .36, u) * (1 - .78 * ss(.60, 1.02, u))); a = np.pi * v; w = 1.02 - .10 * ss(.5, 1, u); s = np.sin(a); return np.c_[w * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .62 * (1 - .20 * s ** 2), h * np.clip(s, 0, 1) ** .60, 1.42 - 2.84 * u]
    g = mat('wind', 0x0c1240, .5, .03, 1, top=0x2a7ad8); put(sheet(S, 60, 60, .06, .02), c)
    put(patch(S, .05, .345, .15, .85, .008, .05, .15), ink(0x0c0a20)); put(patch(S, .065, .33, .17, .83, .024, .04, .15), g); put(patch(S, .72, .93, .20, .80, .02, .05, .15), g)
    for a, b in ((.045, .135), (.865, .955)): put(patch(S, .30, .48, a, b, .02, .05, .25), g); put(patch(S, .52, .72, a, b, .02, .05, .25), g)
    put(ext(rrect(2.36, 3.10, .5), .26, .10), c, (0, -.12, 0), rx(90)); put(ext(rrect(2.40, 3.14, .5), .08, .02), K, (0, -.27, 0), rx(90)); put(patch(S, .365, .70, .20, .80, .012, .04, .12), K)
    L = [(1.02, .40, .44), (.90, .47, .54), (.45, .46, .50), (-.10, .40, .34), (-.72, .24, .06)]; put(loft([np.c_[rrect(2 * w, h, min(.10, h * .4), (0, h / 2)), np.full(36, z)] + (0, .80, -.16) for z, w, h in L], sm=40), c); put(ext(rrect(.74, .34, .06, (0, .23)), .06, .01), ink(0x06040f), (0, .80, .85)); put(ext([rrect(.98, .56, .12, (0, .25)), rrect(.76, .36, .07, (0, .24))], .16, .05), K, (0, .78, .84))
    for i in range(3): put(ext(rrect(.72, .028, .01, (0, .14 + i * .095)), .05, .01), chrome(.12), (0, .80, .90))
def gls():
    S = lambda u, v: np.c_[(u - .5) * (2.75 - .85 * v), -.62 + v * 1.45, .35 - v * .70 - .55 * ((u - .5) * 2) ** 2]
    put(patch(S, -.03, 1.03, -.05, 1.05, -.05, .10, .04, 50), carbon(18)); put(patch(S, .012, .988, .015, .985, .0, .05, .04, 60), ink(0x07061a)); put(patch(S, .035, .965, .05, .95, .03, .03, .04, 60), ramp([(0, 0x021a4a), (.45, 0x0a7ad8), (.8, 0x35e0ff), (1, 0xc0ffff)], 1, .55, .04, .22)); k = .05 * osc()
    for a, w in ((.26, .11), (.42, .035)): put(sheet(lambda u, v: S(a + k + w * (u - .5) + .20 * v, .06 + .88 * v), 12, 30, .012, .02, .055), mat('glint', 0xffffff, 0, .1, 1, emit=0xd8f8ff, es=.5, alpha=.30))
    put(rope(S(np.linspace(.52, .84, 20), np.linspace(.0, .58, 20)) + (0, 0, .10), .022), ink(0x0c0a20)); put(rope(S(np.linspace(.60, .90, 12), np.linspace(.30, .72, 12)) + (0, 0, .09), .03), ink(0x0c0a20))
    with group((.66, -.80, .92), ry(12), 1.05):
        O = rc([(-.98, -.12), (.62, -.40), (.96, -.10), (.74, .36), (-.50, .20)], .05); put(ext(O, .42, .08), white(.16)); put(ext(rc(O * .88, .0), .10, .02), ink(0x0a0820), (0, 0, .19)); put(ext(ribbon(np.array([(-.76, -.06), (.50, -.27), (.74, -.08)]), .055), .04, .01), glow(0xdff4ff, 7 * (1 + .6 * osc(2))), (0, 0, .25))
        for x, r in ((-.16, .12), (.16, .145), (.50, .165)): put(rev([(0, 0), (r, 0), (r, .06), (0, .12)], 'z', f=.02), glow(0xcfeeff, 4.5 * (1 + .6 * osc(2))), (x, .04, .22)); put(torus(r + .02, .022), chrome(), (x, .04, .26))
def hood(m, bulge=True):
    def S(u, v): x = (u - .5) * 2; w = .92 + .36 * v; b = .13 * ss(.52, .40, np.abs(x)) * ss(0, .12, v) if bulge else 0; return np.c_[x * w, .34 * v + .22 * (1 - x ** 2) * (.6 + .4 * v) - .24 * (1 - v) ** 3 + b, 1.15 - 2.3 * v]
    put(patch(S, 0, 1, 0, 1, 0, .10, .04, 100), m); return S
def hd():
    with group(None, rx(26)):
        c = candy(0xe00014, 0xff3a2a, .14); S = hood(c); K = carbon(19)
        for a in (.05, .71):
            put(patch(S, a - .01, a + .25, .30, .84, .012, .10, .06, 24), ink(0x06040f))
            for i in range(5): v = .33 + i * .10; put(sheet(lambda u, w: S(a + .24 * u, v + .085 * w) + A(0, .03, 0) + np.c_[0 * w, .11 * (1 - w) * (1 + .55 * osc()), 0 * w], 20, 8, .035, .03), K)
        put(patch(S, .37, .63, .14, .27, .0, .15, .10, 24), ink(0x06040f)); put(patch(S, .345, .655, .24, .31, .05, .12, .10, 24), K)
        put(patch(S, .485, .515, .34, .96, .055, .02, .1, 30), glow(0xffd8c0, .5)) if 0 else None
        for a in (.09, .91): p = S(A(a), A(.10))[0]; put(rod(p, p + A(0, .10, .02), .05), chrome()); put(rod(p, p + A(0, .06, .01), .085), gold())
def col():
    with group((.42, -.25, 0), rz(-13)):
        put(rev([(0, -1.2), (.56, -1.2), (.56, .52), (0, .52)], f=.05), candy(0xf0006a, 0xff4ab0, .14)); put(rev([(0, -1.26), (.60, -1.26), (.60, -1.14), (0, -1.14)], f=.04), chrome(.13)); put(rev([(0, .48), (.60, .48), (.60, .56), (.50, .74), (.30, .86), (.22, .88), (0, .88)], f=.03), steel(.2)); put(rev([(0, .86), (.18, .86), (.18, 1.0), (.16, 1.20), (0, 1.20)], f=.03), white(.2)); put(rod((-.10, 1.09, 0), (-.23, 1.09, 0), .05), gold())
        put(rev([(0, -.86), (.568, -.86), (.568, .16), (0, .16)], f=.01), carbon(17)); put(rev([(0, -.92), (.574, -.92), (.574, -.86), (0, -.86)]), chrome(.12)); put(rev([(0, .16), (.574, .16), (.574, .22), (0, .22)]), chrome(.12))
        g = lambda u, v: (lambda a: np.c_[.60 * np.sin(a), -.72 + .74 * v, .60 * np.cos(a)])((u - .5) * 1.3 + .45); put(sheet(g, 30, 12, .02, .03), ramp([(0, 0x18b8ff), (.33, 0xa04aff), (.66, 0xff3aa0), (1, 0xffb01c)], 0, .3, .12, .35))
    o = A(-.06, .80, .05); r = np.random.default_rng(4); q = r.uniform(0, 1, 90); w = r.uniform(-1, 1, (90, 2)); m = mist(0xe8006a, 0xff7ac8, .85, .55, 2.6); m2 = mist(0xff3a00, 0xffc02a, .8, .55, 2.6)
    for i in range(34): t = ((i + .5) / 34 + T()) % 1; a = math.pi - .24 + w[i, 0] * .22 * (.4 + t); d = .10 + 1.55 * t; k = (.07 + .34 * t) * (1 - .75 * ss(.78, 1, t)); puff(o[0] + math.cos(a) * d, o[1] + math.sin(a) * d, o[2] + .30 * w[i, 1] * t, k, m if i % 3 else m2, False)
    for i in range(60): t = (q[i] + T()) % 1; d = .25 + 1.7 * t; a = math.pi - .24 + w[i, 0] * .40; put(ball((.014 + .034 * q[-i - 1]) * (1 - .6 * t), (o[0] + math.cos(a) * d, o[1] + math.sin(a) * d, o[2] + .4 * w[i, 1] * t + .15), n=12), candy((0xff1a86, 0xff4ab0, 0xff8a1a, 0xffc82a)[i % 4], None, .15, .4), fit=False)
    for y in (.62, 1.50): put(ball(.01, (-1.62, y, 0)), candy(0xff1a86))
def brushed(h=0xdfe3f6, top=None):
    """шлифованный металл: тонкие полосы вдоль x"""
    def f(N, L, b): o = N.new('ShaderNodeAttribute'); o.attribute_name = 'org'; m = N.new('ShaderNodeVectorMath'); m.operation = 'MULTIPLY'; m.inputs[1].default_value = (1.2, 90, 90); L(o.outputs['Vector'], m.inputs[0]); z = N.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 1.; z.inputs['Detail'].default_value = 2.; L(m.outputs[0], z.inputs['Vector']); r = _r(N, ((.30, 0x7f88b8), (.62, h))); L(z.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); g = N.new('ShaderNodeMapRange'); g.inputs['To Min'].default_value = .16; g.inputs['To Max'].default_value = .42; L(z.outputs[0], g.inputs['Value']); L(g.outputs[0], b.inputs['Roughness'])
    return mat(('brush', h), h, 1, .3, .2, build=f)
def xm():
    k = 3 * osc(); W = rrect(1.45, 1.95, .10); e = lambda c: put(ext([rrect(1.50, 2.0, .12), rrect(1.42, 1.92, .09)], .14, .03), c)
    with group((-.72, .06, -.42), rz(21 + k) @ rx(-4)): put(ext(W, .10, .03), carbon(15, 0x05050c, 0x6a70a0)); e(candy(0x006cff, 0x22b4ff, .14))
    with group((.0, .12, .0), rz(0)): put(ext(W, .10, .03), candy(0xe0006a, 0xff2ab0, .05)); e(candy(0xff4a90, 0xffa0d8, .14)); [put(ext(turn(rrect(w, h, .01), -28, p), .012, .003), mat('gl2', 0xffffff, 0, .1, 1, emit=0xffe0f4, es=.6, alpha=.40), (0, 0, .054)) for w, h, p in ((.16, 1.50, (-.30, .20)), (.05, 1.4, (-.10, .18)))]
    with group((.74, -.10, .44), rz(-21 - k)): put(ext(W, .10, .03), brushed()); e(gold(.12)); [put(ext(circ(.055, (x, y), 6), .05, .015), gold(.12), (0, 0, .05)) for x in (-.58, .58) for y in (-.83, .83)]
def rimpath(a, b=None, n=60): t = np.radians(np.linspace(a, b, n)); x, y = 1.12 * np.cos(t), 1.0 * np.sin(t); y = np.where(y < -.62, -.62 - (np.abs(y) - .62) * .28, y); return np.c_[x, y, 0 * t]
def tun():
    with group(None, rz(16 * osc()) @ rx(-6)):
        g = rubber(0x2a2456, .36); K = carbon(17); r = candy(0xff5a00, 0xff961a, .16)
        for a, b, m, w in ((-38, 62, g, .18), (62, 82, r, .17), (82, 98, white(.2), .18), (98, 118, r, .17), (118, 218, g, .18), (218, 322, r, .17)): put(rope(rimpath(a, b), w, 24), m)
        for a in (62, 118, -38, 218): q = rimpath(a - 1.2, a + 1.2, 3); put(rope(q, .19, 24, False), chrome(.1))
        for i in range(26):
            for a in (-36 + i * 3.8, 120 + i * 3.8): p = rimpath(a, a + .5, 2)[0] * .865; put(ball(.018, (p[0], p[1], .06), n=8), glow(0xff8a2a, 1.2))
        put(ext(rc([(-1.02, .22), (-.52, .36), (.52, .36), (1.02, .22), (1.0, -.10), (.56, -.24), (.26, -.66), (-.26, -.66), (-.56, -.24), (-1.0, -.10)], [.02, .05, .05, .02, .02, .1, .04, .04, .1, .02]), .16, .05), steel(.2), (0, 0, .0)); put(ext(rc([(-.62, .42), (.62, .42), (.70, .05), (.46, -.36), (-.46, -.36), (-.70, .05)], .06), .24, .06), K, (0, 0, .10)); put(ext(rrect(.72, .32, .03, (0, .10)), .04, .01), mat('lcd', 0x02101a, 0, .1, 1, emit=0x0a3a4a, es=.8), (0, 0, .23)); put(ext(rrect(.40 + .12 * osc(), .07, .01, (-.10, .18)), .02, .005), glow(0x3affd8, 4), (0, 0, .25)); put(ext(rrect(.22, .11, .02, (-.20, .04)), .02, .005), glow(0xffd23a, 3), (0, 0, .25)); put(ext(rrect(.22, .11, .02, (.14, .04)), .02, .005), glow(0xff3a4a, 3), (0, 0, .25))
        for i in range(7): put(ball(.032, (-.27 + i * .09, .335, .225), n=16), glow((0x35ff5a, 0x35ff5a, 0xffe02a, 0xffe02a, 0xff8a1a, 0xff2a2a, 0xff2a2a)[i], 5 if (not T()) or i / 7 < .5 + .5 * osc() else .4))
        for x, y, c in ((-.36, -.20, 0xff1a2a), (.36, -.20, 0x1a9aff), (-.80, .06, 0xffc21a), (.80, .06, 0x1ee06a), (0, -.20, 0xffc21a), (0, -.50, 0xff1a2a)): z = .21 if abs(x) < .5 and y > -.3 else .08; put(rev([(0, 0), (.10, 0), (.10, .04), (0, .04)], 'z', f=.01), chrome(.12), (x, y, z)); put(rev([(0, 0), (.07, 0), (.07, .08), (0, .08)], 'z', f=.03), candy(c, None, .15, .5), (x, y, z))
def rim():
    with group(None, ry(6)): wheel('spR', metal(0x4a8aff, .17, 0xd8ecff), w=1.12); [put(ext(arcband(.795, .835, a, a + 74, 40, 1), .03, .008), glow(0x35b8ff, 4), (0, 0, .452)) for a in (8, 98, 188, 278)]
def low():
    k = .10 * osc(1, .25); L = 1.95 + k; c0 = -.72; n = 5.5; t = np.linspace(0, 1, 230)
    with group(None, rz(-28)):
        put(rod((0, -1.28, 0), (0, .15, 0), .30), candy(0x5a10ff, 0xa04aff, .14)); put(rod((0, .1, 0), (0, c0 + L + .28, 0), .115), chrome(.06)); put(rev([(0, 0), (.62, 0), (.62, .10), (.34, .16), (0, .16)], f=.02), steel(.18), (0, c0 - .18, 0)); put(rev([(0, 0), (.34, 0), (.60, .08), (.60, .20), (.30, .30), (0, .30)], f=.02), steel(.18), (0, c0 + L, 0))
        put(rope(np.c_[.49 * np.cos(TAU * n * t), c0 + .11 + (L - .22) * (t * .92 + .04), .49 * np.sin(TAU * n * t)], .092, 16), candy(0xffa000, 0xffd81a, .14, .10))
        for i in range(12): put(ext(circ(.33, n=24), .035, .012), gold(.16), (0, -1.16 + i * .048, 0), rx(90)) if i < 8 else None
        for y in (-1.45, c0 + L + .46): put(torus(.17, .075, 'z'), chrome(.08), (0, y, 0)); put(rod((0, y, -.16), (0, y, .16), .10), ink()); put(rod((0, y, -.20), (0, y, .20), .055), gold())
        with group((.40, -1.12, 0)): put(rod((0, -.18, 0), (0, .44, 0), .13), candy(0x5a10ff, 0xa04aff, .14)); put(rod((0, .44, 0), (0, .56, 0), .10), gold()); put(rod((-.3, 0, 0), (0, 0, 0), .06), steel())
def neo():
    p = 1 + .30 * osc()
    with group(None, rx(-9) @ rz(3)):
        car('L', 0x5a08e8, 0xb03aff, (0, .50, 0), ry(12), rim=0xd8b8ff, cal=0x18e0ff)
        for s, c in ((1, 0xff2ae0), (-1, 0x18d8ff)): put(rope(np.array([(s * .86, .42, .78), (s * .88, .42, 0), (s * .86, .42, -.95)]), .05, 12), glow(c, 7 * p), None, ry(12))
    f = lambda k: (lambda u, v: np.c_[(u - .5) * 2.7 * k, 0 * u - .08, (v - .5) * 4.6 * k])
    for k, c, e, y in ((1, 0xff22d8, 3.2, 0), (.72, 0x5a7aff, 3.4, .02), (.4, 0xc8f0ff, 3, .04)): put(sheet(f(k), 20, 20, .01, .05), halo(c, e * p, 1.15), (0, y, 0), ry(12), fit=k == 1)
    return dict(gl=1.15)
def sl(): car('L', 0xffffff, None, crop=[((0, 0, 1), .70)], kit=('sl5',), kitm=candy(0x5cd800, 0xb4ff2a, .16, .30 + .25 * osc()), R=ry(4), cal=0x7af01a, pm=candy(0xe6e8fa, None, .16), steer=10 * osc())
def up():
    b = steel(.28); r = candy(0xe6000f, 0xff3a2a, .14); K = carbon(17)
    with group(None, ry(-14)):
        put(ext(rc([(-.62, -.95), (.62, -.95), (.72, -.45), (1.05, .20), (.55, .62), (-.55, .62), (-1.05, .20), (-.72, -.45)], .04), 1.9, .06), b); put(box((0, -1.02, 0), (1.0, .34, 1.6), .03, 2), ink(0x14102e))
        for s in (1, -1):
            with group((s * .82, .52, 0), rz(-s * 42)):
                put(box((0, .0, 0), (.62, .40, 1.96), .02, 2), b); put(ext(rrect(.60, .34, .08), 1.92, .08), r, (0, .30, 0))
                for z in (-.86, -.57, -.29, 0, .29, .57, .86): put(box((0, .47, z), (.40, .05, .05), .01, 1), r)
                for i in range(4): put(rod((0, .40, -.69 + i * .46), (0, .58, -.69 + i * .46), .105), gold()); put(rod((0, .56, -.69 + i * .46), (0, .62, -.69 + i * .46), .07), ink()); put(rod((s * .28, -.02, -.69 + i * .46), (s * .52, -.14, -.69 + i * .46), .10), chrome(.12))
            for z in (-.69, -.23, .23, .69): put(rope(bez((s * 1.18, .28, z), (s * 1.42, -.05, z), (s * 1.30, -.55, z * .8 + .1), (s * .95, -.85, .35), n=10), .095, 14), metal(0xff9a3a, .16, 0xffc86a))
        put(box((0, .72, 0), (.72, .24, 1.7), .03, 2), K)
        for i in range(4):
            for s in (1, -1): put(rev([(0, 0), (.10, 0), (.11, .30), (.20, .46), (.20, .50), (.14, .48), (.08, .34), (0, .30)], f=.01), chrome(.06), (s * .20, .82, -.66 + i * .44))
        for x, y, q, m in ((0, -.62, .34, steel(.14)), (-.44, .06, .22, gold()), (.44, .06, .22, gold()), (0, .42, .24, steel(.14))): put(rev([(0, 0), (q, 0), (q, .07), (q * .86, .10), (q * .86, .14), (q, .17), (q, .24), (0, .24)], 'z', f=.01), m, (x, y, .95)); put(ext(circ(q * .35, n=6), .1, .02), ink(), (x, y, 1.20)); [put(ext(circ(q * .16, (q * .62 * math.cos(g + TAU * T()), q * .62 * math.sin(g + TAU * T())), 16), .03, .005), ink(0x0a0820), (x, y, 1.18)) for g in np.arange(5) * TAU / 5]
        O = np.array([(0, -.99), (.32, -.76), (.67, .02), (.62, .24), (.16, .64), (-.16, .64), (-.62, .24), (-.67, .02), (-.32, -.76)]); put(ext([rc(O, .12), rc(O * .955 + (0, -.003), .10)], .10, .02), ink(0x0a0820), (0, 0, 1.07))
def foil(ch, th=.11, cam=.13, n=16): t = (1 - np.cos(np.linspace(0, math.pi, n))) / 2; y = 5 * th * (.2969 * np.sqrt(t) - .126 * t - .3516 * t ** 2 + .2843 * t ** 3 - .1015 * t ** 4) * ch; c = -cam * ch * np.sin(math.pi * t); return np.r_[np.c_[t * ch, c + y], np.c_[t * ch, c - y][1:-1][::-1]]
def sp():
    c = candy(0x006cff, 0x18b8ff, .14); K = carbon(17)
    with group(None, ry(-16)):
        def wing(W, ch, y, z, a, m, n=25): f = turn(foil(ch), a); put(loft([np.c_[np.full(len(f), x), y + f[:, 1], z - f[:, 0]] for x in np.linspace(-W, W, n)], sm=40), m)
        wing(1.52, .95, .42, .42, 10, c); wing(1.50, .40, .74, -.42, 30 + 16 * osc(1, .5), K)
        for s in (1, -1):
            E = rc([(-.52, -.18), (.62, .10), (1.02, .62), (.98, 1.12), (-.10, .92), (-.50, .55)], .03); put(xf(ext(E, .07, .04), ry(90)), c, (s * 1.56, 0, .12)); put(xf(ext(turn(rrect(.75, .05, .01), 16, (.2, .72)), .09, .01), ry(90)), glow(0xbff0ff, 2.5), (s * 1.56, 0, .12))
            for q in ((-.30, .20), (.70, .70)): put(xf(ext(circ(.04, q, 6), .11, .015), ry(90)), chrome(), (s * 1.56, 0, .12))
            put(xf(ext(ribbon(bez((.95, .62), (.52, .92), (.16, .50), (.10, -.10), (.02, -.86), n=10), np.linspace(.13, .34, 41)), .07, .03), ry(90)), steel(.16), (s * .60, 0, .1)); put(box((s * .60, -.91, .08), (.30, .06, .5), .012, 2), steel(.16))
        put(box((0, -.97, .06), (1.75, .08, .66), .02, 2), K)
def ar():
    with group(None, ry(2)):
        wheel('spP', steel(.12), w=1.15, cal=candy(0xffc21a)); c = candy(0xff4600, 0xff8f1a, .14)
        f = lambda u, v: (lambda g, r, z: np.c_[r * np.cos(g), r * np.sin(g), z])(np.radians(-14 + 208 * u), 1.12 + .52 * np.clip(v, 0, 9) ** 1.3, .62 - .62 * np.clip(v, 0, 9) ** 1.8)
        put(sheet(f, 80, 30, .07, .02), c); put(sheet(lambda u, v: f(u, -.04 + v * .16) + (0, 0, .025), 80, 8, .07, .2), carbon(17))
        for i in range(7): g = np.radians(-14 + 208 * (i + .5) / 7); p = f(A((i + .5) / 7), A(.56))[0]; d = A(math.cos(g) * .55, math.sin(g) * .55, .83); put(rod(p, p + d * .05, .085), steel(.2)); put(xf(ext(circ(.05, n=6), .08, .015), aim(d) @ rx(90), p + d * .07), chrome(.08))
def liv():
    O = rc([(-1.22, -.96), (.98, -.96), (1.34, -.52), (1.30, .22), (.62, 1.04), (-.72, 1.16), (-1.26, .30)], [.06, .08, .12, .06, .10, .12, .08]); W = rc([(-.98, .34), (1.00, .30), (.50, .86), (-.62, .96)], [.05, .04, .06, .06]); c = candy(0x0038e8, 0x1a80ff, .12)
    with group(None, ry(-4)):
        put(ext([O, W], .30, .09), c); put(ext(W * 1.02, .05, .01), mat('dglass', 0x0a1030, .4, .03, 1, top=0x2a5aa8)); put(ext([W * 1.03 + (-.0, -.02), W * .97 + (0, .018)], .33, .015), ink(0x08061a))
        for x, w, m in ((-.52, .42, white(.14)), (-.02, .13, candy(0xffa800, 0xffd22a, .14, .15)), (.30, .13, white(.14))): put(ext(rc([(x - .26, -.89), (x - .26 + w, -.89), (x + .25 + w, .15), (x + .25, .15)], .004), .312, .006), m)
        put(ext(ribbon(np.array([(-1.20, .20), (1.26, .12)]), .03), .312, .004), ink(0x04103a)); put(ext(rrect(.36, .10, .03, (-.86, .02)), .06, .02), chrome(.08), (0, 0, .17)); put(ext(rc([(-.22, -.10), (.18, -.13), (.24, .11), (-.12, .15)], .05), .40, .10), carbon(17), (1.02, .34, .32)); put(ext(ribbon_poly([(-1.16, -.90), (.96, -.90), (1.28, -.50)], .10), .34, .02), carbon(17)); [put(ext(np.array([(a, .40), (a + w, .40), (a + w - .02 - .13, .88), (a - .15 - .0, .88)])[[0, 1, 2, 3]], .055, .004), mat('gl3', 0xd8f4ff, 0, .1, 1, emit=0x8ad8ff, es=.5, alpha=.45)) for a, w in ((-.30, .22), (.04, .07))]
def plt():
    with group(None, rz(-5) @ rx(-4)):
        put(ext(rrect(3.0, 1.42, .12), .16, .05), carbon(16)); put(ext([rrect(3.04, 1.46, .13), rrect(2.84, 1.26, .08)], .22, .05), candy(0xff9a00, 0xffc92a, .12)); put(ext(rrect(2.80, 1.22, .07), .06, .01), white(.22), (0, 0, .08)); k = candy(0x120a4a, 0x2a1f90, .16)
        put(ext(rrect(.42, 1.20, .03, (-1.16, 0)), .08, .01), candy(0x0044e8, 0x1a80ff), (0, 0, .08)); put(star3(.17, .07, .05), gold(), (-1.16, .22, .13)); put(ext(rrect(.24, .06, .01, (-1.16, -.30)), .10, .01), white())
        B = lambda x, *h: put(ext([rc([(x - .18, -.38), (x + .18, -.38), (x + .18, .38), (x - .18, .38)], .07)] + [rrect(.13, q, .02, (x, y)) for q, y in h], .08, .03), k, (0, 0, .13))
        B(-.62, (.50, 0)); put(ext(rrect(.13, .76, .02, (-.24, 0)), .08, .03), k, (0, 0, .13)); B(.14, (.17, .17), (.17, -.17)); B(.60, (.50, 0)); put(ext(rrect(.13, .76, .02, (.98, 0)), .08, .03), k, (0, 0, .13))
        for x in (-1.36, 1.36):
            for y in (-.56, .56): put(ext(circ(.065, (x, y), 6), .06, .02), chrome(.08), (0, 0, .15))
def ex():
    with group(None, ry(30) @ rz(8)):
        for i, (y, z) in enumerate(((.40, -.52), (-.34, .52))):
            put(xf(ext([circ(.50, n=72), circ(.41, n=72)], 1.5, .05), ry(90)), chrome(.07), (.62, y, z)); put(xf(ext([circ(.505, n=72), circ(.405, n=72)], .34, .02), ry(90)), metal(0xff8a2a, .12, 0xffb85a), (.10, y, z)); put(xf(ext([circ(.507, n=72), circ(.403, n=72)], .16, .02), ry(90)), metal(0xa03ae0, .12, 0xc06aff), (-.04, y, z)); put(xf(ext([circ(.52, n=72), circ(.395, n=72)], .16, .07), ry(90)), metal(0x2a5aff, .12, 0x5ab0ff), (-.17, y, z)); put(xf(rev([(0, 0), (.42, 0), (.42, .05), (0, .05)]), rz(90)), glow(0x1a4aff, 3), (.35, y, z)); put(xf(ext([circ(.58, n=72), circ(.49, n=72)], .12, .03), ry(90)), carbon(17), (.80, y, z))
            for L, r, s, m, q in ((2.7, .40, 1, fire(0x5ac8ff, 0x1a6aff, 0x3a10ff, 4, .25), 1), (2.0, .29, 2, fire(0xc8f6ff, 0x4ac8ff, 0x1a80ff, 5, .3, 1, .8), 0), (1.15, .19, 3, fire(0xffffff, 0xf0ffff, 0x7ae8ff, 7, .4, 1, .4), 0)): put(flame(L, r, (.10, .0), .045, s + i * 2.1, fat=.09), m, (.02, y, z), rz(90), fit=bool(q))
        put(ext(rrect(1.9, 1.9, .16), .10, .03), carbon(16), (1.30, .03, 0), ry(90))
    return dict(gl=1.15)
def disc(hot=False, spin=0.):
    H = [circ(1.12, n=96), circ(.44, n=48)]
    for i in range(12):
        for j, r in enumerate((.62, .80, .98)): a = D(i * 30 + j * 9 + 150 * spin); H.append(circ(.052, (r * math.cos(a), r * math.sin(a)), 14))
    m = mat('hot', 0x5a0a00, .4, .4, .2, emit=0xff2600, es=.75) if hot else steel(.22); put(ext(H, .10, .02), m, (0, 0, .11)); put(ext(H, .10, .02), m, (0, 0, -.11)); put(rev([(0, -.1), (1.02, -.1), (1.02, .1), (0, .1)], 'z'), ink(0x0c0a20) if not hot else glow(0xffa01c, 4)); put(torus(1.12, .02, m=8), glow(0xffb02a, 5), (0, 0, .15)) if hot else None; put(rev([(0, 0), (.50, 0), (.50, .12), (.42, .30), (.22, .32), (.20, .24), (0, .24)], 'z', f=.02), gold(.16) if not hot else steel(.2), (0, 0, .06))
    for i in range(5): a = D(i * 72 + 18 + 144 * spin); put(ext(circ(.06, (.32 * math.cos(a), .32 * math.sin(a)), 6), .14, .02), chrome(.08), (0, 0, .40))
def caliper(c, t, a0=8, a1=88):
    put(ext(rc(np.r_[arcband(.66, 1.32, a0, a1, 24)], 0), .72, .14), candy(c, t, .14)); put(ext(arcband(.80, 1.16, a0 + 14, a1 - 14, 24), .78, .04), candy(c, t, .14))
    for a in (a0 + 7, a1 - 7): put(ext(circ(.10, (1.0 * math.cos(D(a)), 1.0 * math.sin(D(a))), 6), .10, .02), chrome(.08), (0, 0, .36))
    for a in (a0 + 27, a1 - 27): put(rev([(0, 0), (.13, 0), (.13, .03), (0, .03)], 'z', f=.01), steel(.2), (.98 * math.cos(D(a)), .98 * math.sin(D(a)), .39))
def cal():
    with group(None, ry(8)): disc(spin=T()); caliper(0xe60012, 0xff3434, -2, 82)
def df():
    car('L', 0x2a10d0, 0x5a3aff, R=ry(196), L=1, kit=('df3',), kitm=candy(0x5cd800, 0xb4ff2a, .16, .35 + .25 * osc()), crop=[((0, 0, -1), 1.02)], rim=0xc9cee8)
def smk():
    r = np.random.default_rng(9); m = mist(0x4a08ff, 0xff3ae0, .75, .45, 2.2); K = fire(0xfff0a0, 0xff9a1c, 0xff2a08, 4.5, .3)
    for i in range(60): t = i / 59; a = i * 2.4; R = (.80 + .15 * t) * (.35 + .65 * r.uniform()); u = r.uniform(); puff(.10 + .30 * t + math.cos(a) * R + .06 * osc(1, u), -.45 + 1.95 * t + .05 * osc(1, u + .3), math.sin(a) * R * .6 - .45, .34 + .18 * r.uniform(), m)
    for x, z, L, q, s, b in ((-.62, .22, 1.55, .34, 1, -.25), (.58, .22, 1.75, .38, 3, .25), (-.15, .10, 2.25, .46, 5, -.05), (.28, .16, 1.9, .40, 8, .12)): put(flame(L, q, (b, 0), .10, s, fat=.30), K, (x, -.92, z))
    for x, z, L, q, s, b in ((.62, .50, 1.05, .26, 2, .15), (-.70, .30, .95, .24, 6, -.15)): put(flame(L, q, (b, 0), .08, s, fat=.22), K, (x, -.98, z))
    with group((-.10, -.52, .42), ry(8), .74): wheel('spS', metal(0xff4ad0, .17, 0xffd0ff), w=1.1)
    return dict(gl=.9)
def sk():
    g = candy(0x00b844, 0x3affa0, .16, .30)
    with group(None, ry(74)):
        car('L', 0x2a10d0, 0x5a3aff, L=.90, H=1.06, kit=('sk3',), kitm=g, rim=0xdfe4ff, spin=T())
        put(sheet(lambda u, v: np.c_[-(.90 + .20 * v), .16 + .16 * (1 - v) ** 2, .66 - 1.62 * u], 40, 14, .05, .03), g); put(rope(np.array([(-1.115, .155, .64), (-1.115, .155, -.94)]), .022, 10), glow(0xa8ffd0, 5))
M = dict(rf=rf, gls=gls, hd=hd, col=col, xm=xm, tun=tun, rim=rim, low=low, neo=neo, sl=sl, up=up, sp=sp, ar=ar, liv=liv, plt=plt, ex=ex, cal=cal, df=df, smk=smk, sk=sk)
