"""Режимы заезда"""
from kit import *
from props import *

def race():
    r = candy(0xe00014, 0xff3a2a, .14); K = carbon(17)
    for s in (1, -1):
        for x in (-.15, .15):
            for z in (-.15, .15): put(rod((s * 1.22 + x, -1.25, z), (s * 1.22 + x, .55, z), .045), chrome(.12))
        for i in range(6): y = -1.12 + i * .30; put(rod((s * 1.22 - .15, y, .15), (s * 1.22 + .15, y + .28, .15), .028), chrome(.12)); put(rod((s * 1.22 + .15, y, .15), (s * 1.22 + .15, y + .28, -.15), .028), chrome(.12)); put(rod((s * 1.22 + .15, y + .28, .15), (s * 1.22 - .15, y + .28, .15), .028), chrome(.12))
        put(box((s * 1.22, -1.26, 0), (.66, .16, .76), .02, 2), r)
    put(sheet(lambda u, v: np.c_[(u - .5) * 2.96, .92 + (v - .5) * .84, 0 * u + .0], 40, 20, .42, .02), checker(0xf4f4ff, 0x0c0a22, 8, 2, .25)); put(box((0, 1.40, 0), (3.02, .12, .50), .02, 2), r); put(box((0, .45, 0), (3.02, .10, .50), .02, 2), r); put(box((0, 1.40, .262), (2.9, .045, .02), .005, 1), glow(0xff3a4a, 5)); put(box((0, .45, .262), (2.9, .035, .02), .005, 1), glow(0xff3a4a, 5))
    for i in range(6): x = -1.15 + i * .46; put(rod((x, 1.50, -.05), (x, 1.58, .16), .10), ink()); put(rod((x, 1.575, .15), (x, 1.59, .19), .088), glow(0xfff0c8, 7))
    put(sheet(lambda u, v: np.c_[(u - .5) * 2.1, -1.30 + 0 * u, (v - .5) * 1.7 + .15], 30, 30, .06, .01), checker(0xf4f4ff, 0x15123a, 8, 6, .3))
def elim():
    g = gold(.2)
    for s in (1, -1): put(rev([(0, -.13), (.92, -.13), (.92, .13), (0, .13)], f=.05), candy(0x4a08d8, 0x8a3aff, .16), (0, s * 1.08, 0)); put(rev([(0, -.045), (.95, -.045), (.95, .045), (0, .045)], f=.02), g, (0, s * 1.08, 0))
    for a in (30, 150, 270): x, z = .76 * math.cos(D(a)), .76 * math.sin(D(a)); put(rod((x, -1.0, z), (x, 1.0, z), .075), gold(.2))
    prof = [(.66, .95), (.66, .72), (.52, .42), (.10, .06), (.10, -.06), (.52, -.42), (.66, -.72), (.66, -.95)]; put(rev([(0, .95)] + prof + [(0, -.95)], f=.14), mat('hg', 0x8fdcff, 0, .02, 1, alpha=.22)); s = mat('sand', 0xff4a10, 0, .5, .3, emit=0xff5a10, es=.55, top=0xffa01c)
    k = .07 * osc(); put(rev([(0, .50 + k), (.52, .56 + k), (.47, .40), (.07, .05), (0, .0)], f=.03), s); put(rev([(0, -.36), (.16, -.42), (.60, -.78), (.60, -.93), (0, -.93)], f=.05), s); put(rod((0, .1, 0), (0, -.45, 0), .035), s)
def smash():
    k = 1 + .05 * osc(); r = np.random.default_rng(3)
    for i in range(22): a = TAU * i / 22 + r.uniform(-.09, .09); L = r.uniform(1.05, 1.62) * k; z = r.uniform(-.2, .3); d = A(math.cos(a), math.sin(a), z); put(rod(d * .3, d * L, .11, .004, 0, 8), glow((0xff5a10, 0xffa01c, 0xffe07a)[i % 3], (2.4, 3, 3.5)[i % 3]), (0, .1, -.35), fit=i % 2 == 0)
    B = [(math.cos(a) * .42, math.sin(a) * .42 + .1, r.uniform(-.2, .1) - .35, r.uniform(.34, .5)) for a in np.arange(7) * TAU / 7] + [(0, .1, -.3, .55)]; put(billow(blob(B, .045, 2), .24, 2.6, 4), boom())
    with group((.20, -.12, .72), ry(-22) @ rx(-24), .80): wheel('spS', steel(.12), k=1.0)
    for x, y, z, a, s, m in ((-1.05, .78, .5, 20, .30, 0), (.95, 1.0, .4, 70, .26, 1), (-1.0, -.80, .6, 130, .28, 1), (1.22, -.72, .5, 200, .24, 0), (-.30, 1.28, .3, 250, .20, 0)): put(ext(rc([(-.7, -.4), (.8, -.3), (.3, .2), (-.1, .8)], .02), .10, .05), candy(0x0a4cff, 0x3aa4ff, .14) if m else chrome(.1), (x, y, z), rz(a + 25 * osc()) @ ry(30) @ rx(24), s * 1.3)
def stunt():
    c = candy(0xff5000, 0xff9a10, .14); g = lambda x: -1.0 + 1.34 * np.clip((x + 1.35) / 2.4, 0, 1) ** 1.9; X = np.linspace(-1.35, 1.05, 24)
    for z in (-.70, .70): put(ext([[(-1.35, -1.06), (1.05, -1.06)] + [(x, g(x)) for x in X[::-1]], rc([(.05, -.92), (.90, -.92), (.90, -.10), (.30, -.62)], .03)], .10, .03), steel(.2), (0, 0, z))
    for x, y in ((.98, -.98), (.98, .10), (-.1, -.98)): put(rod((x, y, -.70), (x, y, .70), .05), chrome(.1))
    f = lambda u, v, o=0: np.c_[-1.35 + 2.42 * u, g(-1.35 + 2.42 * u) + .04 + o, (v - .5) * 1.56]; put(sheet(lambda u, v: f(u, v), 50, 20, .08, .01), carbon(15))
    for i in range(4): put(sheet(lambda a, b: f(.06 + i * .235 + a * .10 + .16 * (.5 - np.abs(b - .5)), .04 + .92 * b, .03), 8, 30, .05, .05), c if i % 2 == 0 else white(.2))
    for z in (-.78, .78): put(sheet(lambda u, v: f(u, .5 + 0 * u) + np.c_[0 * u, .05 + 0 * u, z + (v - .5) * .05], 50, 4, .03, .2), glow(0xffa01c, 5))
    y = .08 * osc(); P = bez((-.72, -.10 + y), (.02, .36 + y), (.46, .98 + y), n=16); C = bendarrow(P, .34, .92, .76); put(ext(C, .26, .10), candy(0x0090ff, 0x2fe0ff, .14, .35), (-.10, .34, .30)); put(ext(ribbon(P[2:], .05), .03, .01), glow(0xe0fbff, 5), (-.10, .34, .44))
def gates():
    g = glow(0x24ffb0, 6 + 2 * osc()); O = rc([(-1.25, -1.2), (-1.25, .55), (-.60, 1.25), (.60, 1.25), (1.25, .55), (1.25, -1.2)], .03); I = rc([(-.90, -1.2), (-.90, .42), (-.44, .90), (.44, .90), (.90, .42), (.90, -1.2)], .03); put(ext(np.r_[O, I[::-1]], .50, .09), candy(0x00805a, 0x10d898, .14))
    m = lambda k: np.array([(-1.25 + k, -1.2), (-1.25 + k, .55 - k * .4), (-.60 + k * .42, 1.25 - k), (.60 - k * .42, 1.25 - k), (1.25 - k, .55 - k * .4), (1.25 - k, -1.2)]); put(ext(ribbon_poly(m(.175), .075), .05, .015), g, (0, 0, .26)); put(ext(ribbon_poly(m(.36), .03), .52, .005), g)
    for s in (1, -1): put(box((s * 1.075, -1.20, 0), (.62, .20, .78), .02, 2), carbon(17)); put(box((s * 1.075, -.55, .0), (.42, .06, .56), .01, 1), chrome()); put(box((s * 1.075, .1, .0), (.42, .06, .56), .01, 1), chrome())
    with group((.02, -.20, .30 + .22 * osc()), rx(-58)):
        for i in range(2): P = [(-.54, -.34 + i * .56), (0, .10 + i * .56), (.54, -.34 + i * .56)]; put(ext(ribbon_corner(P, .30), .16, .06), candy(0xff9a00, 0xffd82a, .14, .5), (0, -.25, 0)); put(ext(ribbon_corner(P, .05), .03, .01), glow(0xfff4c0, 5), (0, -.25, .095))
def duel():
    with group((-.95, -.10, -.25), ry(66 + 4 * osc()), .88): helmet(0x1450ff, 0x3fb0ff)
    with group((.95, -.10, .25), ry(-52 - 4 * osc()), .88): helmet(0xff1a2a, 0xff6a4a, vis=((0, 0xff3a1a), (.4, 0xffb02a), (.75, 0xfff0a0), (1, 0xff5ad0)))
    put(ext(bolt(1.35), .30, .10, 5), candy(0xffc400, 0xfff06a, .2, 1.0), (.0, .30, .55), ry(14) @ rz(-6))
def hunt():
    a, b = max(0, osc(1, .12)), max(0, osc(1, .62)); f = T() > 0; r, l = (.12 + 1.2 * a, .12 + 1.2 * b) if f else (.45, .45)
    put(ext(rrect(2.9, .30, .12), 1.0, .10), chrome(.16), (0, -.62, 0)); put(ext(rrect(3.05, .16, .07), 1.12, .06), ink(0x2a1d6a), (0, -.80, 0)); put(ext(rrect(.52, .74, .10), .86, .10), candy(0xffffff), (0, -.14, 0))
    for s, c, t, e in ((-1, 0xff0f22, 0xff5a5a, r), (1, 0x0a4dff, 0x4aa8ff, l)):
        q = rev([(0, -.46), (.60, -.46), (.60, .12), (.52, .34), (.30, .46), (0, .48)], f=.10); put(q, mat(('dome', c), c, 0, .06, 1, top=t, emit=c, es=e, alpha=.80), (s * .84, .02, 0), None, (.98, 1, .80)); put(rod((s * .84, -.4, 0), (s * .84, .14, 0), .17), glow(0xff5a4a if s < 0 else 0x4a9aff, 1.5 + 9 * e))
        for g, h in ((-34, .56), (0, .70), (34, .56)): put(sheet(lambda u, v: np.c_[s * .84 + math.sin(D(g)) * (.62 + u * h) + (v - .5) * .16 * math.cos(D(g)), .06 + math.cos(D(g)) * (.62 + u * h) - (v - .5) * .16 * math.sin(D(g)), 0 * u], 12, 12, .10, .3), glow(0xff2a3a if s < 0 else 0x2a7aff, 1.2 + 4 * e), fit=True)
def free():
    from mathutils import noise
    put(ext(circ(.80, n=90), .06, .02), mat('sun', 0xff5a10, 0, .5, 0, emit=0xff6a18, es=1.6, top=0xffd23a), (.10, .56, -1.35))
    def mt(cx, z, W, H, sd, m0, m1): # гранёная гора со снегом
        n = 11; P = []; 
        for j in range(n):
            for i in range(n): u, v = i / (n - 1) * 2 - 1, j / (n - 1) * 2 - 1; d = max(abs(u), abs(v)); h = max(0, 1 - d) ** .9 * (1 + .55 * noise.noise(Vector((u * 2.3 + sd, v * 2.3, sd)))) ; P.append((cx + u * W, -.62 + h * H, z + v * W * .7))
        P = np.array(P); F = [t for j in range(n - 1) for i in range(n - 1) for t in ((j * n + i, j * n + i + 1, (j + 1) * n + i + 1), (j * n + i, (j + 1) * n + i + 1, (j + 1) * n + i))]; q = poly(P, F, sm=8, fix=True); c = q['P'][q['I']].mean(1)[:, 1]
        for m, k in ((m0, c < -.62 + H * .52), (m1, c >= -.62 + H * .52)): I = q['I'][k]; put({**q, 'I': I}, m)
    r = mat('rock', 0x4a1fb8, .1, .6, .2, top=0xb04aff); s = mat('snow', 0xfff0ff, 0, .5, .3)
    mt(-.95, -.70, .85, 1.55, 1.3, r, s); mt(1.05, -.85, .95, 1.75, 4.1, r, s)
    c = lambda t: .60 * math.sin(t * 5.4 - .35) * (1 - t * .55) + .02; w = lambda t: 1.02 - .62 * t
    def rd(u, v, o=0, k=1.): return np.c_[np.array([c(x) for x in u]) + (v - .5) * w(u) * k, -.66 + .42 * u ** 2 + o + 0 * v, 1.30 - 2.45 * u]
    put(sheet(lambda u, v: rd(u, v, 0, 1.16), 70, 16, .12, .01), carbon(15)); put(sheet(lambda u, v: rd(u, v, .045), 70, 16, .10, .01), mat('asph', 0x1f1a40, 0, .6, .1))
    for g in (.05, .95): put(sheet(lambda u, v: rd(u, v * .035 + g - .0175, .10), 70, 4, .03, .1), glow(0xff8a1c, 4.5))
    for i in range(6): t = (i + T()) / 6; t0, t1 = 1 - t - .085, 1 - t; put(sheet(lambda u, v: rd(np.clip(t0 + (t1 - t0) * u, 0, 1), v * .08 + .46, .10), 10, 6, .02, .1), glow(0xffffff, 2))
M = dict(race=race, elim=elim, smash=smash, stunt=stunt, gates=gates, duel=duel, hunt=hunt, free=free)
