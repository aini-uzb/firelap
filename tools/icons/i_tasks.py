"""Задания"""
from kit import *
from props import *
import i_modes as mo, i_menu as me

def kill():
    f = fire(0xfff0a0, 0xff9a1c, 0xff2208, 4.2, .35)
    for x, L, r, s, b in ((-.62, 1.5, .42, 1, -.12), (.62, 1.6, .42, 3, .14), (0, 2.1, .58, 5, 0), (-.32, 1.8, .40, 7, -.05), (.34, 1.75, .40, 9, .06)): put(flame(L, r, (b, 0), .10, s, fat=.36), f, (x, -.95, -.35))
    c = candy(0xe60012, 0xff4a2a, .14); put(ext([circ(1.05, n=90), circ(.84, n=90)], .20, .06), c); put(ext([circ(.975, n=90), circ(.925, n=90)], .22, .01), glow(0xffd8c0, 4))
    for i in range(4): put(ext(turn(rc([(.56, -.075), (1.36, -.11), (1.36, .11), (.56, .075)], .01), i * 90), .24, .06), steel(.14)); put(ext(turn(rrect(.34, .035, .01, (.80, 0)), i * 90), .26, .005), glow(0xff3a2a, 5))
    put(ext([circ(.20, n=40), circ(.13, n=40)], .14, .03), c, (0, 0, .05)); put(ball(.075, (0, 0, .08)), glow(0xffffff, 6))
def stomp():
    k = .10 * abs(osc(.5)); car('L', 0x0048e8, 0x2a90ff, (0, 0, 0), ry(8), L=.84, H=.94, rim=0xc9cee8); car('L', 0xff4a00, 0xffa010, (.02, 1.04 + k, .10), ry(8) @ rx(-13) @ rz(-6), L=.84, rim=0xe8ecff, spin=T())
    for x, z, a in ((-.95, .5, 150), (1.05, .75, 35), (-.6, 1.2, 200), (.7, 1.5, -20)): 
        for i in range(5): g = D(a - 40 + i * 20); d = A(math.cos(g), math.sin(g) * .8 + .1, .3); p = A(x, 1.02, z); put(rod(p, p + d * (.34 + .16 * (i % 2)), .022, .004, 0, 8), glow(0xffd86a, 6), fit=False)
def air():
    y = .08 * osc()
    with group((0, y, 0), rz(-7) @ rx(-17)): car('L', 0x0078ff, 0x35c8ff, (0, .55, 0), ry(24), rim=0xe8ecff, spin=T() * 2, L=.88)
    for x, z, L in ((-.72, -1.7, 1.5), (.55, -2.1, 1.7), (.0, -2.0, 1.2)): put(sheet(lambda u, v: np.c_[x + 0 * v + (v - .5) * .16, .35 - .75 * u ** 1.4 * 1.0, z + 1.2 - L * u], 24, 6, .02, .1), beam(0x9ae8ff, 3.5, .85), None, ry(24), fit=True)
    for i in range(3): a = .95 + i * .40; q = ext(arcband(a, a + .09, 214, 326, 40, 0), .05, .02); put(q, glow((0xffffff, 0x7ae0ff, 0x2a9aff)[i], (3.5, 2.8, 2)[i]), (0, .30 + .10, .1), ry(24) @ rx(76) if 0 else None) if 0 else None
    put(sheet(lambda u, v: np.c_[(u - .5) * 2.6, -.95 + 0 * u, (v - .5) * 2.2], 40, 40, .01, .02), halo(0x2a8aff, 1.6, 1.4), None, ry(24), fit=False); put(ext([circ(.92, n=80), circ(.84, n=80)], .02, .005), glow(0x5ad0ff, 3), (0, -.94, 0), rx(90) @ np.diag([1, 1, 1]))
def barrel():
    with group(None, rz(-28 - 0 * 360 * T() + 10 * osc())): car('L', 0xff7a00, 0xffc01a, (0, -.55, 0), None, L=.80, rim=0xe8ecff)
    a = arcarrow(1.55, .28, 112, -192, 2.4, 1.9, .02); put(ext(a, .24, .08), candy(0x0090ff, 0x30e0ff, .14, .30), (0, .02, .62)); put(ext(arcband(1.53, 1.57, -186, 108, 60), .03, .01), glow(0xe0fbff, 4), (0, .02, .755))
def flip():
    with group((-.16, -.30, 0), rz(0)): 
        with group(None, rx(60 + 7 * osc())): car('L', 0x00a848, 0x4aff8a, (0, -.55, 0), ry(0), L=.86, rim=0xe8ecff)
    a = arcarrow(1.60, .28, 200, 20, 2.3, 1.8, .02); put(xf(ext(a, .24, .08), ry(-90)), candy(0xff9a00, 0xffdc2a, .14, .35), (-1.05, .10, .25)); put(xf(ext(arcband(1.58, 1.62, 26, 196, 60), .03, .01), ry(-90)), glow(0xfff6c8, 4), (-1.185, .10, .25))
def drift():
    f = lambda o, w: (lambda u, v: (lambda t, x: np.c_[x + (v - .5) * w * (1.25 - .55 * u) + o * (1.1 - .45 * u), -.62 + .30 * u, 1.35 - 2.6 * u])(u, .62 * np.sin(u * 4.6 + .4) - .25))
    put(sheet(f(0, 1.75), 60, 10, .10, .01), mat('asph', 0x1a1440, 0, .7, 0))
    for o in (-.38, .38): put(sheet(f(o, .34), 80, 8, .05, .02, -.055), rubber(0x05040c, .3)); [put(sheet(lambda u, v: f(o + q * .145, .075)(u, v), 80, 4, .02, .1, -.090), glow(0xff6a10, 3.2)) for q in (-1, 1)]
    r = np.random.default_rng(3); m = mist(0x8a5aff, 0xffffff, .9, .24, 2.2)
    for i in range(38): t = i / 37; u, w = r.uniform(0, 1, 2); puff(.42 + (u - .5) * (1.1 + .5 * t) + .05 * osc(1, u), -.05 + 1.15 * t + .04 * osc(1, w), -1.0 - .25 * w, .24 + .14 * w, m)
def top():
    with group(None, ry(-6)):
        put(rev([(0, -.30), (1.16, -.30), (1.26, -.10), (1.26, .10), (1.12, .16), (0, .16)], 'z', f=.02, n=96), carbon(16)); put(ext([circ(1.28, n=96), circ(1.12, n=96)], .22, .06), steel(.12), (0, 0, .10)); put(ext(circ(1.12, n=96), .02, .004), mat('dial', 0x07051a, .2, .25, .6), (0, 0, .165)); a0, a1 = 222, -42
        for i in range(48): g = a0 + (a1 - a0) * i / 47; r = i / 47; c = (0x18c8ff, 0x2affb0, 0xffd21a, 0xff1a2a)[0 if r < .3 else 1 if r < .55 else 2 if r < .74 else 3]; put(ext(turn(rc([(.86, -.024), (1.05, -.030), (1.05, .030), (.86, .024)], 0), g), .03, .005), glow(c, 4), (0, 0, .185))
        for i in range(9): g = a0 + (a1 - a0) * i / 8; put(ext(turn(rrect(.14, .035, .005, (.74, 0)), g), .02, .004), white(.3), (0, 0, .185))
        g = a0 + (a1 - a0) * (.88 + .05 * osc(2)); put(ext(turn(rc([(-.22, -.06), (.92, -.012), (.92, .012), (-.22, .06)], 0), g), .05, .02), glow(0xff3a1a, 5), (0, 0, .25)); put(rev([(0, 0), (.17, 0), (.15, .10), (0, .10)], 'z', f=.02), steel(.12), (0, 0, .22)); put(ext(rrect(.62, .24, .04, (0, -.62)), .03, .01), mat('lcd2', 0x200408, 0, .2, 1, emit=0x7a0a14, es=1.2), (0, 0, .185)); [put(ext(rrect(.12, .15, .02, (-.18 + i * .18, -.62)), .02, .004), glow(0xffd0c0, 2.5), (0, 0, .205)) for i in range(3)]
def near():
    x = .03 * osc(); car('L', 0xff5a00, 0xffa81a, (1.02 + x, 0, .55), ry(2), L=.86, rim=0xe8ecff, spin=T()); car('L', 0x0058f0, 0x2aa8ff, (-1.02 - x, 0, -.55), ry(2), L=.86, rim=0xe8ecff, spin=T()); r = np.random.default_rng(5); q = r.uniform(0, 1, (60, 3))
    for i in range(34): t = (q[i, 0] + T()) % 1; p = A(0, .55 + .1 * q[i, 1], .95 - 1.2 * q[i, 2]); d = A((q[i, 1] - .5) * 1.1, .55 + .8 * q[i, 2], .75 * (q[i, 0] - .3)); d /= np.linalg.norm(d); put(rod(p + d * t * .9, p + d * (t * .9 + .22), .024 * (1.2 - t), .004, 0, 8), glow((0xffe08a, 0xffffff, 0xffa02a)[i % 3], 7), fit=False)
def clean():
    car('L', 0x00a8c8, 0x5af0ff, R=ry(9), rim=0xffffff, spin=0); put(ext(tick(1.15), .28, .10), candy(0x5ed400, 0xc4ff3a, .14, .35), (.75, 1.45, .6), ry(20)); put(ext(ribbon_corner([(-.62, .02), (-.18, -.44), (.66, .50)], .05, 1.04), .03, .01), glow(0xf4ffc8, 4), A(.75, 1.45, .6) + ry(20) @ A(0, 0, .15), ry(20))
    for x, y, z, s, p in ((-.75, 1.05, 1.2, .46, 0), (.95, .75, 1.6, .34, .35), (-1.05, .55, -.2, .30, .7)): q, m = spark(s * (1 + .3 * osc(1, p)), 0xffffff, 7); put(q, m, (x, y, z), ry(28), fit=False)
def win():
    with group(None, ry(10 + 0 * osc())): cup(base=0x14102e)
    r = np.random.default_rng(1)
    for i in range(20): a = r.uniform(0, TAU); R = r.uniform(.75, 1.15); y = .55 + (r.uniform(0, 1.35) - 1.35 * T()) % 1.35; put(ext(rrect(.12, .07, .005), .012, .003), candy((0xff1a4a, 0x1a9aff, 0xffc21a, 0x2ee67a, 0xa03aff)[i % 5], None, .15, .5), (R * math.cos(a), y, R * math.sin(a) * .8), ry(r.uniform(0, 360) + 360 * T()) @ rx(r.uniform(0, 360)), fit=False)
def prop():
    with group((.10, -.30, 0), rz(-52 + 6 * osc()) @ rx(14)): cone(1.5, 0xff4200)
    for x, y, a, s in ((-.95, .62, 30, .22), (1.45, .92, 80, .16), (-.62, 1.15, 10, .13)): put(ext(rc([(-.6, -.4), (.8, -.2), (-.1, .7)], .02), .2, .05), candy(0xff4200, 0xff8a1a, .14), (x, y, .3), rz(a + 20 * osc()) @ ry(30), s * 1.2)
    for i in range(3): put(ext(arcband(1.05 + i * .24, 1.12 + i * .24, 150, 196, 30, 0), .05, .015), glow((0xffffff, 0xffd08a, 0xff8a3a)[i], (4, 3, 2.4)[i]), (.35, .05, .1))
def pass_():
    x = .10 * osc(); g = 0x3a2ad8; car('A', 0xc00018, 0xff3a3a, (1.42, 0, -.55), None, L=.70, H=1.1, rim=0xc9cee8); car('A', 0xc00018, 0xff3a3a, (-1.42, 0, -.55), None, L=.70, H=1.1, rim=0xc9cee8); car('L', 0xffa000, 0xffdc1a, (0, 0, 1.0 + x), None, L=.78, H=1.1, rim=0xffffff, spin=T())
    for s in (.78, -.78): put(sheet(lambda u, v: np.c_[s + (v - .5) * .14, .10 + 0 * u, 1.4 - 3.4 * u], 30, 6, .02, .1), beam(0xffe07a, 5, 1.), fit=False)
def roofn():
    W = ((-.80, 1.10, 0x3a22d0, 0x6a4aff), (.80, .80, 0x3a22d0, 0x6a4aff))
    for x, h, a, b in W:
        put(box((x, h / 2 - 1.2, 0), (.92, h, 1.0), .02, 2), candy(a, b, .16)); put(ext([rrect(.98, 1.06, .02), rrect(.86, .94, .01)], .14, .02), steel(.2), (x, h - 1.17, 0), rx(90)); put(box((x + .15, h - 1.10, -.18), (.34, .20, .30), .02, 1), steel(.24))
        for i in range(3):
            for j in range(int(h / .28)): put(box((x - .28 + i * .28, h - 1.42 - j * .26, .502), (.17, .15, .02), .004, 1), glow((0xffc84a, 0xff9a2a, 0xffe08a)[(i * 2 + j) % 3], 2.6 if (i + j) % 4 else .5)); put(box((x + .462, h - 1.42 - j * .26, -.28 + i * .28), (.02, .15, .17), .004, 1), glow(0xffb03a, 2.2 if (i + j) % 3 else .5))
    P = bez((-.80, .02, 0), (-.50, .55, 0), (.05, .80, 0), (.55, .50, 0), (.78, -.12, 0), n=14); 
    for i in range(0, len(P) - 3, 6): put(rope(P[i:i + 4], .035, 10), glow(0x5affd8, 4.5), (0, 0, .30))
    j = .5 + .10 * osc(); q = P[int(j * (len(P) - 1))]
    with group((q[0], q[1] + .06, .30), rz(6), .40): car('L', 0xff5a00, 0xffb01a, (0, 0, 0), ry(64), L=.9, rim=0xffffff)
def night():
    with group((.12, .50, -.55), rz(18)): c, q = A(.46, .10), .84; F = circ(1.0, n=240, a0=D(12)); F = F[np.linalg.norm(F - c, axis=1) > q + .05]; I = circ(q, c, 240, D(12)); I = I[np.linalg.norm(I, axis=1) < .95]; O = np.r_[F, I[np.argsort(np.unwrap(np.arctan2(I[:, 1] - c[1], I[:, 0] - c[0]) % TAU))][::-1]]; put(ext(O, .26, .10), candy(0xffb81a, 0xffec8a, .2, .85))
    r = np.random.default_rng(6)
    for i, (x, h, w, z) in enumerate(((-1.10, .80, .40, .1), (-.66, 1.35, .44, -.05), (-.20, .95, .42, .25), (.26, 1.62, .46, -.10), (.72, 1.10, .42, .15), (1.12, .72, .36, .05))):
        put(box((x, h / 2 - 1.2, z), (w, h, .5), .015, 1), candy(0x1c0f8a, 0x4a2ad8, .16)); put(box((x, h - 1.18, z), (w + .03, .04, .53), .01, 1), glow(0x9a5aff, 2.5))
        for a in range(3):
            for b in range(int(h / .17) - 1): put(box((x + (a - 1) * w * .30, -1.08 + b * .17, z + .252), (w * .19, .09, .01), .002, 1), glow((0xffd86a, 0xffa83a, 0x6ae0ff)[r.integers(3)], 3.4 if r.uniform() > .28 else .3))
    for x, y, s, p in ((-.95, 1.10, .15, 0), (.98, 1.25, .12, .4), (-.45, .72, .10, .7)): q, m = spark(s * (1 + .4 * osc(1, p)), 0xffffff, 5); put(q, m, (x, y, -.3), ry(28), fit=False)
def mine():
    e = 1 + .5 * osc(); put(ball(.86, n=72), metal(0x6a78c8, .26, 0xc8d4ff)); put(rev([(0, -.10), (.90, -.10), (.93, -.05), (.93, .05), (.90, .10), (0, .10)], n=96), carbon(16)); put(torus(.935, .03, 'y', m=10), glow(0xff1a2a, 6 * e))
    from itertools import product
    for d in [(0, 1, 0)] + [(math.cos(D(a)) * .82, .57, math.sin(D(a)) * .82) for a in range(20, 380, 72)] + [(math.cos(D(a)) * .82, -.57, math.sin(D(a)) * .82) for a in range(56, 416, 72)]: v = A(*d) / np.linalg.norm(d); put(rod(v * .82, v * .98, .15, .13, .01), steel(.16)); put(rod(v * .96, v * 1.20, .075, .055, .01), candy(0xe60012, 0xff3a2a, .14)); put(ball(.062, tuple(v * 1.22), n=20), glow(0xff3a2a, 6 * e))
    for a in range(0, 360, 45): v = A(math.cos(D(a)), 0, math.sin(D(a))); put(ext(circ(.05, n=6), .08, .02), gold(), v * .91 + A(0, 0, 0), aim(v) @ rx(90))
    f = ry(28) @ rx(-24); put(ext([circ(.32, n=48), circ(.25, n=48)], .06, .02), chrome(), f @ A(0, 0, .85), f); put(rev([(0, 0), (.25, 0), (.18, .07), (0, .09)], 'z', f=.02), glow(0xff1a1a, 4 * e), f @ A(0, 0, .82), f)
M = dict(kill=kill, stomp=stomp, air=air, barrel=barrel, flip=flip, drift=drift, top=top, near=near, clean=clean, win=win, prop=prop, roofn=roofn, night=night, mine=mine); M = {k: (pass_ if k == 'pass' else M[k]) for k in 'kill stomp air barrel flip drift top near clean win prop pass roofn night mine'.split()}
