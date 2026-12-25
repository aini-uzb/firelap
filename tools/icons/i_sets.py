"""Настройки"""
from kit import *
from props import *

def city():
    r = np.random.default_rng(3); L = ((-.92, 1.35, .56, .20, 0), (-.30, 2.25, .60, -.20, 1), (.36, 1.75, .58, .28, 2), (.96, 2.05, .50, -.25, 1), (.95, .95, .50, .42, 0))
    for x, h, w, z, t in L:
        put(box((x, h / 2 - 1.2, z), (w, h, w), .012, 1), candy(0x1408a0, 0x2a6aff, .10)); put(box((x, h - 1.18, z), (w + .03, .05, w + .03), .008, 1), glow((0x18e0ff, 0xff3ad0, 0xffb01c)[t], 4)); n = int(h / .15)
        for j in range(1, n):
            for i in range(4):
                for s in (0, 1):
                    if r.uniform() < .30: continue
                    c = (0xffd86a, 0xffb03a, 0x7ae8ff, 0xff7ad8)[r.integers(4)]; o = (i - 1.5) * w * .235; p, q = ((x + o, -1.2 + j * .15, z + w / 2), (w * .16, .085, .012)) if s == 0 else ((x + w / 2, -1.2 + j * .15, z + o), (.012, .085, w * .16)); put(box(p, q, .002, 1), glow(c, 3))
        if t == 1: put(rod((x, h - 1.2, z), (x, h - .80, z), .025, .008), chrome()); put(ball(.045, (x, h - .80, z)), glow(0xff2a3a, 8))
    put(box((.02, -1.24, .05), (2.75, .08, 1.7), .02, 2), carbon(16))
def scr():
    with group(None, ry(-4)):
        put(ext(rrect(2.9, 1.78, .08), .16, .05), steel(.18), (0, .28, 0)); S = lambda u, v: np.c_[(u - .5) * 2.72, .28 + (v - .5) * 1.60, .092 + 0 * u]; put(patch(S, 0, 1, 0, 1, 0, .012, .04), ramp([(0, 0x3a08c8), (.40, 0xff2a9a), (.62, 0xff8a1c), (.72, 0xffe07a), (1, 0x2a7aff)], 1, 0, .1, 1.1))
        put(ext(circ(.34, (.30, .34), 48), .012, .003), glow(0xfff0b0, 3), (0, 0, .102)); f = lambda u, v: np.c_[(u - .5) * 2.72 * (v * .02 + .98), -.52 + (.78 + .16 * np.sin(u * 9) + .10 * np.sin(u * 23 + 1)) * v * .72, .108 + 0 * u]; put(sheet(f, 60, 6, .008, .01), candy(0x1a0a6a, 0x3a1ab8, .3)); w = lambda t: .10 + 1.5 * t ** 1.4
        put(ext(np.array([(-1.0, -.51), (.95, -.51), (.36, .02), (.24, .02)]), .008, .001), mat('rd', 0x1a1238, 0, .4, .5), (0, 0, .120)); [put(ext(np.array([(-.03 * k + .28 - q[0] * .30 - k * .035, q[1]) for q, k in (((0.95, -.47), 1.6), ((.55, -.47), 1.6))] + [(.27, -.2), (.255, -.2)]), .006, .001), glow(0xffffff, 2.5), (0, 0, .128)) for _ in (0,)]
        put(ext(rc([(-.16, -.62), (.16, -.62), (.24, -1.12), (-.24, -1.12)], .03), .12, .04), steel(.18), (0, 0, -.06)); put(ext(rrect(1.3, .74, .10), .07, .025), steel(.18), (0, -1.14, .05), rx(90)); put(ext(rrect(.9, .04, .01, (0, -1.115)), .02, .005), glow(0x2ae0ff, 4), (0, 0, .43)); put(ball(.025, (1.32, -.565, .09)), glow(0x2aff8a, 6))
def spk(m=True):
    c = candy(0x009a8c, 0x1cf0d4, .14)
    with group((-.38, 0, 0), ry(-24)):
        put(ext(rrect(1.5, 2.2, .10), .85, .08), carbon(16), (0, 0, -.42)); put(ext([rrect(1.54, 2.24, .11), rrect(1.38, 2.08, .07)], .12, .04), c); p = 1 + .05 * osc(2) if m else 1
        for y, r in ((-.36, .60), (.66, .34)): put(ext([circ(r, (0, y), 72), circ(r * .84, (0, y), 72)], .16, .05), chrome(.10), (0, 0, .04)); put(rev([(r * .86, .06), (r * .74, .10), (r * .62, .02), (r * .30, -.16), (0, -.16)], 'z', n=72), rubber(0x201b48, .4), (0, y, 0)); put(ball(r * .34, (0, y, -.10 * p), (1, 1, .75)), c); put(torus(r * .72, .016, m=8), glow(0x2affe0, 4), (0, y, .10))
def snd():
    spk()
    for i in range(3): k = .5 + .5 * osc(1, -.18 * i) if T() else 1; put(ext(arcband(.60 + i * .36, .74 + i * .36, -40, 40, 40, 0), .12, .04), candy(0x00b8a4, 0x4affe8, .14, .4 + 2.2 * k), (.46, .02, .30), ry(-6))
def mute():
    spk(False)
    for a in (45, -45): put(ext(turn(rrect(1.25, .28, .03), a), .26, .09), candy(0xe60012, 0xff3a2a, .14, .25), (1.12, .02, .42)); put(ext(turn(rrect(1.05, .045, .01), a), .03, .01), glow(0xffd0c8, 3), (1.12, .02, .56))
def sav():
    c = candy(0x0050f0, 0x22a0ff, .14); O = rc([(-1.1, -1.12), (1.1, -1.12), (1.1, .82), (.80, 1.12), (-1.1, 1.12)], .04); put(ext(O, .26, .07), c); put(ext(rrect(1.62, .98, .04, (0, -.56)), .28, .03), white(.2)); put(ext(rrect(1.10, .72, .03, (-.05, .74)), .29, .03), steel(.12)); put(ext(rrect(.24, .46, .02, (.24, .74)), .30, .01), ink(0x08061a)); [put(ext(rrect(1.2, .06, .01, (0, -.36 - i * .20)), .29, .004), mat('ln', 0x7a8ad8, 0, .5, 0)) for i in range(3)]
    y = -.05 + .10 * osc(); a = arrow2(1.45, .40, 1.05, .66, .02); put(ext(a, .28, .10), candy(0x3cc400, 0xa8ff2a, .14, .3), (.42, y - .10, .48), rz(-90)); put(ext(rrect(1.05, .05, .01, (-.10, 0)), .03, .01), glow(0xf0ffc0, 4), (.42, y - .10, .632), rz(-90))
def rain():
    P = [(-.72, .10, 0, .42), (-.28, .42, .02, .56), (.34, .36, 0, .52), (.80, .06, 0, .40), (0, 0, .20, .46), (-.42, -.02, .16, .38), (.46, -.02, .16, .40), (0, .30, -.3, .5)]; r = np.random.default_rng(5); m = mist(0x3a4ad8, 0xffffff, .95, .16, 1.6, .10)
    for x, y, z, q in P:
        for i in range(8): d = r.normal(size=3); d *= .32 * q / np.linalg.norm(d); puff(x + d[0] + .03 * osc(1, r.uniform()), y + .36 + d[1], z + d[2], q * .84, m)
    r = np.random.default_rng(8)
    for i in range(17): x = -.92 + (i % 6) * .37 + r.uniform(-.06, .06); z = (-.25, .05, .35)[i // 6]; y = -.10 - ((i * .377 + T()) % 1) * 1.05; L = .26; put(rev([(0, 0), (.065, .05), (.075, .10), (.035, .24), (0, .42)], n=20, sm=60), mat('drop', 0x18a8ff, .1, .04, 1, emit=0x18a0ff, es=.9), (x - y * .16, y, z), rz(-9), fit=False)
    put(ball(.02, (-.8, -1.10, 0)), glow(0x2ab4ff, 1)); put(ball(.02, (.9, -1.10, 0)), glow(0x2ab4ff, 1)); f = max(0, osc(1, .1)) ** 3 if T() else .6; put(ext(rc([(.10, .10), (-.22, -.52), (.02, -.52), (-.12, -1.10), (.36, -.32), (.10, -.32), (.34, .10)], .01), .14, .05), candy(0xffb000, 0xffec5a, .14, .6 + 2 * f), (.05, .05, .42))
M = dict(city=city, scr=scr, snd=snd, mute=mute, sav=sav, rain=rain)
