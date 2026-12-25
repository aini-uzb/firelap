"""Окна меню и общие кнопки"""
from kit import *
from props import *

def way():
    for i, h in enumerate((.34, .66, .98)):
        x = -.98 + i * .72; put(box((x, h / 2 - 1.3, 0), (.70, h, .95), .018, 2), candy(0x3408c0, 0x7a34ff, .16)); put(box((x, h - 1.285, 0), (.72, .05, .99), .012, 2), gold(.14)); put(box((x, h - 1.40, .478), (.60, .045, .02), .006, 1), glow(0xffa01c, 5)); put(box((x + .352, h - 1.40, 0), (.02, .045, .82), .006, 1), glow(0xffa01c, 5))
    with group((.40, -.34, .02), ry(12), 1.22): cup(base=0x14102e)
    for x, y, r, p in ((-.22, 1.40, .24, .1), (.98, .98, .15, .6)): q, m = spark(r * (1 + .35 * osc(1, p)), 0xfff0b8, 5); put(q, m, (x, y, .62), ry(28), fit=False)
def flagcloth(w, h, amp=.14, ph=0): return lambda u, v: np.c_[u * w, (v - .5) * h + .10 * np.sin(u * 5.2 + ph) * u, amp * np.sin(u * 7.2 + ph + v * .7) * (u * .85 + .15)]
def mode():
    with group(None, rz(-10)):
        put(rod((-1.0, -1.45, 0), (-1.0, 1.18, 0), .062), carbon(22)); put(rev([(0, 0), (.10, 0), (.12, .05), (.07, .12), (.13, .24), (0, .42)], f=.02), gold(.14), (-1.0, 1.16, 0)); put(rod((-1.0, -1.5, 0), (-1.0, -1.0, 0), .085), gold(.2)); put(sheet(flagcloth(2.25, 1.55, .20, -TAU * T()), 90, 44, .035, .015), checker(0xf00a22, 0xf4f4ff, 6, 4, .42), (-.95, .34, 0))
        for y in (.98, -.28): put(rod((-1.0, y - .07, 0), (-1.0, y + .07, 0), .085), chrome())
def net():
    with group((-.72, .16, -.42), ry(-6 + 5 * osc(1, .25)), .86): helmet(0x0a7dff, 0x35d0ff)
    with group((.68, -.22, .50), ry(4 - 5 * osc(1, .25)), .92): helmet(0xff2a8c, 0xff6fc0, vis=((0, 0x7a1cff), (.45, 0x3a8cff), (.8, 0x35f0ff), (1, 0xffffff)))
def car_():
    car('L', 0xff7a00, 0xffb410, R=ry(9), spin=T(), steer=-14, cal=0xff2a3a, rim=0xc9cee8)
def spanner(L=2.7, h=.30, R=.46, d=.24):
    """рожково-накидной ключ вдоль y: сверху рожок, снизу кольцо"""
    a = L / 2; J = turn(rc([(-.19, .9), (-.19, .02), (-.10, -.12), (.10, -.12), (.19, .02), (.19, .9)], .03), 15, (0, a)); hd = circ(R, (0, a), 64); hd = hd # головка
    from mathutils.geometry import intersect_line_line_2d
    th = np.radians(np.linspace(90 + 15 + 24.5, 90 + 15 + 360 - 24.5, 60)); O = np.c_[R * np.cos(th), R * np.sin(th) + a]; I = turn([(.19, .37), (.19, .04), (.10, -.10), (-.10, -.10), (-.19, .04), (-.19, .37)], 15, (0, a)); jaw = rc(np.r_[O, I], [.0] * 1 + [0] * 58 + [0] + [.03, .02, .02, .02, .02, .03])
    put(ext(jaw, d, .05), chrome(.13)); put(ext([circ(R * .82, (0, -a), 56), turn(circ(R * .44, (0, 0), 6), 0, (0, -a))], d, .05), chrome(.13)); hb = rrect(h, L - R * 1.55, .06, (0, .02)); put(ext([hb, rrect(h * .42, L - R * 3.4, h * .2, (0, .02))], d * .74, .04), chrome(.13)); put(ext(rrect(h * .5, L - R * 3.3, h * .2, (0, .02)), d * .3, .02), candy(0xff8a10))
def gun():
    """пневмогайковёрт: ствол вправо, рукоять вниз"""
    v = candy(0x7a14ff, 0xb45aff, .14); put(rev([(0, -.86), (.30, -.86), (.42, -.70), (.44, .10), (.36, .34), (.30, .42), (0, .42)], 'x', f=.05), v); put(rev([(0, -.98), (.24, -.98), (.31, -.90), (.31, -.80), (0, -.80)], 'x', f=.04), candy(0xffb01c)); put(rev([(0, .38), (.27, .38), (.21, .74), (0, .74)], 'x', f=.03), chrome(.14))
    with group((0, 0, 0), rot('x', TAU * T())): put(rev([(0, .70), (.12, .70), (.12, .86), (.19, .88), (.19, 1.22), (.12, 1.22), (.12, 1.08), (0, 1.08)], 'x', f=.02), chrome(.1)); put(ext(circ(.20, n=6), .16, .02), chrome(.1), (.80, 0, 0), ry(90))
    G = rc([(-.42, .0), (.06, .0), (-.02, -.62), (.02, -1.14), (-.50, -1.14), (-.54, -.6)], .10); put(ext(G, .42, .14, 6), rubber(0x2a2458, .38)); put(ext(rrect(.60, .16, .06, (-.25, -1.18)), .46, .06), v); put(ext(rc([(.03, -.10), (.17, -.12), (.10, -.44), (0, -.46)], .05), .2, .06), candy(0xffb01c)); put(rod((-.25, -1.24, 0), (-.25, -1.50, 0), .09), chrome())
    for x in (-.55, -.35, -.15): put(ext(rrect(.09, .30, .04, (x, .08)), .92, .02), ink(0x2a0f70))
def shop():
    with group((-.05, .0, -.62), rz(40 + 5 * osc()), 1.06): spanner(2.75)
    with group((.02, .30, .12), rz(8), 1.12): gun()
def task():
    put(ext(rrect(1.80, 2.36, .16), .20, .06), carbon(17)); put(ext([rrect(1.84, 2.40, .18), rrect(1.62, 2.18, .10)], .24, .05), steel(.2)); put(patch(lambda u, v: np.c_[(u - .5) * 1.62, (v - .5) * 2.18, 0 * u + .10], 0, 1, 0, 1, 0, .02, .08), mat('scr', 0x04140a, 0, .30, .25, emit=0x0a3a10, es=.8, top=0x0a4a1c))
    for i, y in enumerate((.72, .34, -.04)): put(ext(rrect(.20, .20, .04, (-.56, y)), .03, .01), glow(0xa4f02a, 3.2), (0, 0, .13)); put(ext(rrect((.92, .74, .84)[i], .075, .02, (.12 + ((.92, .74, .84)[i] - .92) / 2, y)), .03, .01), glow(0x9be86a, 1.3), (0, 0, .13))
    for x in (-.84, .84):
        for y in (-1.12, 1.12): put(ext(circ(.055, (x, y), 6), .06, .02), gold(), (0, 0, .13))
    k = 1 + .05 * osc(); c = tick(1.22 * k); put(ext(c, .30, .10), candy(0x5ed400, 0xc4ff3a, .16, .30), (.30, -.42, .46)); put(ext(ribbon_corner([(-.62, .02), (-.18, -.44), (.66, .50)], .05, 1.10 * k), .03, .01), glow(0xf0ffb8, 3), (.31, -.42, .615))
def set_():
    with group((-.12, .16, -.16), rz(-360 / 10 * T())):
        H = [circ(.13, (.66 * math.cos(D(a)), .66 * math.sin(D(a))), 24) for a in range(18, 378, 72)]; put(ext([gear(10, 1.20, .94, .56, .32, .015), circ(.40)] + H, .40, .07), candy(0x00a89c, 0x20f0dc, .14)); put(ext([circ(.86, n=80), circ(.78, n=80)], .44, .03), chrome(.12)); put(ext([circ(.50, n=64), circ(.40, n=64)], .56, .05), chrome(.1)); put(torus(.40, .035), glow(0x6affee, 5), (0, 0, .25))
        for a in range(54, 414, 72): put(ext(circ(.075, (.66 * math.cos(D(a)), .66 * math.sin(D(a))), 6), .50, .03), chrome(.1))
    for i, (y, p) in enumerate(((-.44, .30), (-.96, -.34))):
        x = p + .28 * osc(1, i * .5); put(ext(rrect(2.10, .24, .06, (.19, y)), .16, .04), candy(0x2408a0, 0x5a2aff, .2), (0, 0, .60)); put(ext(rrect(x + .74, .075, .03, ((x - .74) / 2, y)), .05, .01), glow(0x35ffe6, 3.5), (0, 0, .70)); put(ext(rrect(.30, .50, .05, (x, y)), .34, .07), steel(.16), (0, 0, .74)); put(ext(rrect(.055, .34, .02, (x, y)), .05, .01), glow(0xffb01c, 4), (0, 0, .92))
def how():
    c = candy(0xffa000, 0xffdc2a, .14, .22); P = [(.60 * math.cos(a), .62 + .58 * math.sin(a)) for a in np.radians(np.linspace(178, -42, 40))]; P = np.r_[P, bez((.44, .23), (.20, .02), (.03, -.20), (.0, -.56), n=8)[1:]]; put(ext(ribbon(P, .48), .46, .12), c); put(ext(ribbon(P[2:-2], .10), .04, .012), glow(0xfff6c8, 5), (0, 0, .235)); put(ext(rrect(.52, .50, .06, (0, -1.10)), .46, .12), c); put(ext(rrect(.20, .19, .02, (0, -1.10)), .04, .012), glow(0xfff6c8, 5), (0, 0, .235))
    put(ext(ribbon(P, .56), .30, .02), carbon(17), (0, 0, -.12)); put(ext(rrect(.60, .58, .08, (0, -1.10)), .30, .02), carbon(17), (0, 0, -.12))
def book():
    c = candy(0x0a34e0, 0x2f7dff, .2)
    with group((0, -.45, 0), rx(34)):
        for s in (1, -1):
            pg = lambda u, v, y=0: np.c_[s * (.05 + u * 1.26), .10 + .24 * np.sin(np.clip(u, 0, 1) * math.pi * .85) * (1 - .35 * u) + y, (v - .5) * -1.66 * s]
            put(sheet(lambda u, v: np.c_[s * (u * 1.40), -.02 + .05 * np.sin(u * math.pi), (v - .5) * -1.90 * s], 30, 20, .08, .02), c)
            for k in range(7): put(sheet(lambda u, v: pg(u, v, -.022 * k), 30, 20, .012, .01, .02), mat(('page', k == 0), 0xfff8ea if k == 0 else 0xc9cfe8, 0, .6, 0, emit=0x7ab8ff, es=.28 if k == 0 else 0))
            for z in (-.88, .88): put(ext(rc([(0, 0), (.34, 0), (0, .34)], .02), .13, .02), gold(.14), (s * 1.42, .0, z), rx(90) @ (np.eye(3) if z < 0 else rx(180)) @ (rz(90) if s > 0 else np.eye(3)))
            for i in range(5): put(sheet(lambda u, v: pg(.16 + u * (.70, .62, .70, .55, .66)[i], .20 + i * .145 + .035 * v, .012), 16, 4, .006, .1, .02), mat('txt', 0x5a6ab0, 0, .6, 0))
        put(rod((0, -.02, -.95), (0, -.02, .95), .07), gold())
        for a, h in ((-26, 1.5), (0, 1.9), (26, 1.5)): put(sheet(lambda u, v: np.c_[(v - .5) * (.5 + u * 1.0) + math.sin(D(a)) * u * h, .30 + u * h * math.cos(D(a)), 0 * u - .1], 16, 16, .01, .05), beam(0x4fa8ff, 1.6, .5 + .12 * osc(1, a / 90)), fit=False)
    put(ext(bolt(1.0), .28, .08), candy(0xffa800, 0xffe03a, .14, .7), (.0, .78 + .05 * osc(), .20), rz(-4)); put(ext(bolt(.55), .02, .005), glow(0xfff8d0, 4), (.0, .78 + .05 * osc(), .35), rz(-4))
def pho():
    c = candy(0xf0182c, 0xff6a50, .16); K = rubber(0x1d1840, .5)
    put(ext(rc([(-1.25, -.78), (1.25, -.78), (1.25, .60), (1.08, .78), (-1.08, .78), (-1.25, .60)], .05), .70, .14), c); put(ext(rc([(-.66, .70), (.42, .70), (.24, 1.12), (-.48, 1.12)], .03), .56, .10), c); put(ext(rrect(2.53, .92, .03, (0, -.16)), .72, .02), K); put(ext(rrect(2.56, .05, .01, (0, .33)), .74, .01), chrome(.1)); put(ext(rc([(-1.30, -.74), (-.86, -.74), (-.80, .28), (-1.30, .28)], .06), .92, .12), K, (0, 0, .10))
    x, y = .02, -.10; put(rev([(0, 0), (.80, 0), (.80, .16), (.74, .20), (.74, .30), (.78, .32), (.78, .52), (.70, .56), (0, .56)], 'z', f=.02, n=90), ink(0x15102f), (x, y, .33))
    for i in range(40): a = TAU * i / 40; put(box((x + .775 * math.cos(a), y + .775 * math.sin(a), .755), (.05, .045, .17), .008, 1, rot('z', a)), rubber(0x2a2456))
    put(torus(.755, .028), glow(0xff4a4a, 4), (x, y, .56)); put(ext([circ(.70, n=80), circ(.56, n=80)], .10, .04), steel(.12), (x, y, .90)); put(ball(.57, (x, y, .66), (1, 1, .52)), mat('lens1', 0x1a0a5a, .6, .04, 1, top=0x8a2aff)); put(ball(.36, (x, y, .86), (1, 1, .34)), mat('lens2', 0x0aa0ff, .4, .03, 1, emit=0x18a8ff, es=.45)); put(ball(.06, (x - .17, y + .21, .985)), glow(0xffffff, 5)); put(ball(.03, (x + .20, y - .20, .96)), glow(0xffa0ff, 4))
    fl = 2.4 + 8 * max(0, osc(1, .0)) ** 6; put(ext(rrect(.56, .22, .03, (-.12, .92)), .06, .015), glow(0xfff2d8, fl), (0, 0, .28)); put(rev([(0, .74), (.17, .74), (.17, .94), (0, .94)], f=.03), chrome(.1), (-.95, 0, 0)); put(rev([(0, .92), (.11, .92), (.11, 1.0), (0, 1.0)], f=.03), candy(0xffa000, 0xffd02a), (-.95, 0, 0)); put(rev([(0, .74), (.21, .74), (.21, .90), (0, .90)], f=.02), steel(.16), (.84, 0, 0)); put(ext(circ(.05, (1.05, .55), 20), .74, .01), glow(0xff2a2a, 6))
def exit_():
    f = candy(0xd8102a, 0xff4a56); put(ext([rrect(1.62, 2.56, .16), rrect(1.18, 2.40, .05, (0, -.14))], .42, .07), f, (-.42, 0, 0)); put(ext(rrect(1.2, 2.4, .05), .04, .01), mat('door_in', 0xffa040, 0, .6, 0, emit=0xff9a2c, es=1.6), (-.42, -.10, -.16))
    with group((-1.0, -.10, .24), ry(-36 + 8 * osc())): put(ext(rrect(1.10, 2.32, .06, (.55, 0)), .13, .04), candy(0xff2a3c, 0xff6a5c)); put(ext(rrect(.74, .78, .06, (.55, .56)), .17, .03), candy(0xb80a24)); put(ext(rrect(.74, .78, .06, (.55, -.56)), .17, .03), candy(0xb80a24)); put(ball(.10, (.96, 0, .12)), gold())
    put(ext(arrow2(1.62, .40, 1.02, .66, .06), .30, .10, 5), candy(0xffffff, None, .22, .35), (.62 + .10 * osc(), -.06, .62))
def user():
    with group(None, ry(-4)): helmet(0xff5a00, 0xffa21a)
def home():
    G = [(-1.15, -1.0), (1.15, -1.0), (1.15, .28), (0, 1.02), (-1.15, .28)]; I = [(-.94, -1.1), (.94, -1.1), (.94, .16), (0, .76), (-.94, .16)]
    put(ext([rc(G, .02), rc([(-.94, -.96), (.94, -.96), (.94, .16), (0, .76), (-.94, .16)], .02)], 1.5, .03), steel(.3)); put(ext(rc(G, .02), .06, .01), carbon(15), (0, 0, -.72)); put(ext(ribbon_corner([(-1.38, .14), (0, 1.05), (1.38, .14)], .17), 1.72, .05), candy(0xff4a00, 0xff8a1c, .16)); put(ext(ribbon_corner([(-1.22, .10), (0, .90), (1.22, .10)], .05), 1.60, .01), glow(0xffb03a, 4)); put(box((0, -1.03, .12), (2.36, .08, 1.8), .02, 2), ink(0x2a2358)); put(ext(rc([(-.92, -.95), (.92, -.95), (.92, .15), (0, .74), (-.92, .15)], .02), .02, .004), mat('in', 0xff9a3a, 0, .6, 0, emit=0xff8a2a, es=1.1), (0, 0, -.66))
    car('L', 0x0a6cff, 0x35b4ff, (0, -.99, .02), None, .80, L=.55, H=1.0, spin=0, wheels=1)
def again():
    with group(None, rz(60)): put(ext(arcarrow(.98, .46, 36, 330, 2.3, 1.7, .03), .36, .11), candy(0x0a7cff, 0x2fd8ff, .14, .10)); put(ext(arcband(.945, 1.015, 42, 326, 60), .03, .01), glow(0xd8faff, 4.5), (0, 0, .185)); put(ext(arcarrow(.98, .56, 32, 330, 2.15, 1.75, .03), .20, .02), carbon(17), (0, 0, -.12))
def next_():
    for i, x in enumerate((-.52, .52)): P = [(x - .42, .98), (x + .42, 0), (x - .42, -.98)]; put(ext(ribbon_corner(P, .50), .42, .12), candy(0xff5a00, 0xff9a10, .14, .08) if i == 0 else candy(0xffa000, 0xffdc2a, .14, .2)); put(ext(ribbon_corner([(x - .36, .91), (x + .42, 0), (x - .36, -.91)], .07), .03, .01), glow(0xfff2c0, 2 + 3 * i), (0, 0, .215)); put(ext(ribbon_corner(P, .60), .24, .02), carbon(17), (0, 0, -.13))
def play():
    O = np.array([(-.80, -1.08), (1.12, 0), (-.80, 1.08)]); put(ext(rc(O, .10), .46, .15), candy(0x08b030, 0x4aff5a, .14, .12)); c = O.mean(0); q = c + (O - c) * .66; put(ext([rc(q, .06), rc(c + (O - c) * .56, .05)], .03, .01), glow(0xd8ffc8, 4.5), (0, 0, .235)); put(ext(rc(c + (O - c) * 1.10, .12), .26, .02), carbon(17), (0, 0, -.14))
def lock():
    put(ext(rrect(1.8, 1.42, .14), .70, .10), gold(.2), (0, -.46, 0)); put(ext([rrect(1.84, .16, .04)], .76, .04), chrome(.12), (0, .16, 0)); put(ext([rrect(1.84, .16, .04)], .76, .04), chrome(.12), (0, -1.08, 0)); put(rope(np.array([(-.52, .1, 0), (-.52, .60, 0)] + [(.52 * math.cos(a), .72 + .52 * math.sin(a), 0) for a in np.linspace(math.pi, 0, 24)] + [(.52, .60, 0), (.52, .1, 0)]), .15, 28), chrome(.08)); put(rev([(0, 0), (.36, 0), (.36, .07), (.30, .10), (0, .10)], 'z', f=.02), ink(0x1c1440), (0, -.46, .33)); put(torus(.36, .028), glow(0xffb01c, 4), (0, -.46, .40)); put(ext(rc([(-.075, .05), (-.14, -.22), (.14, -.22), (.075, .05)], .01), .05, .01), glow(0xffd23a, 4), (0, -.48, .42)); put(ext(circ(.13, (0, -.38), 32), .05, .01), glow(0xffd23a, 4), (0, 0, .42))
    for x in (-.76, .76):
        for y in (-.86, -.06): put(ext(circ(.05, (x, y), 6), .05, .015), steel(), (0, 0, .36))
def main(): put(star3(1.22, .52, .34), gold(.12)); put(ext(star(5, 1.42, .60), .14, .04), carbon(17), (0, 0, -.12)); put(ext([star(5, 1.42, .60), star(5, 1.33, .562)], .18, .03), chrome(.1), (0, 0, -.10))
def cash():
    def stack(x, z, n, s=0):
        for i in range(n):
            g = ext(np.c_[(lambda a, r: (r * np.cos(a), r * np.sin(a)))(np.arange(240) * TAU / 240, .62 - .018 * (np.arange(240) % 4 < 2))], .17, .05); o = (x + .035 * math.sin(i * 2.1 + s), -1.02 + i * .182, z + .03 * math.cos(i * 1.7 + s)); put(g, gold(.14), o, rx(-90)); put(rev([(0, 0), (.50, 0), (.50, .01), (0, .01)]), metal(0xffa01a, .3, 0xffc84a), (o[0], o[1] + .08, o[2]))
    stack(-.52, -.35, 7); stack(.72, -.50, 4, 2)
    with group((.24, -.24, .62), rx(-10) @ ry(14 + 12 * osc())):
        for q, m in coin(.88, .18): put(q, m)
M = dict(way=way, mode=mode, net=net, car=car_, shop=shop, task=task, set=set_, how=how, book=book, pho=pho, exit=exit_, user=user, home=home, again=again, next=next_, play=play, lock=lock, main=main, cash=cash)
