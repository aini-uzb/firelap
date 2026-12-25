# 10 Масло: густая чёрно-золотая капля над лужей, круги, радужный блеск
from lib import *
A, FPS, ELEV, BEST, ROT = '#ff9f2a', 16, 20, 5, 14
def build():
    world([((-.62, -.70, .42), .13, .75, '#fff2dc', 13, 1.), ((-1, .25, .15), .34, 1.1, '#ff9a20', 22), ((1, .3, .1), .28, 1.2, '#ff3aa0', 22), ((-.35, 1, .50), .45, .030, '#ffc860', 6, .8), ((.5, 1, .36), .25, .028, '#ff7ac0', 6, .8), ((-.2, 1, .24), .6, .018, '#ffb030', 5, .8), ((0, -.35, -1), .9, .8, '#ff9a20', 3), ((.75, -.75, .1), .07, .7, '#fff2dc', 9, 1.)])
    m = Mat(); p = m.obj(); th = m.noise(p, 1.5, 1.5, dist=.8) * 1100. + 60.; m.pbr('#0a0604', .35, .05, 1., film=th, film_ior=1.9, spec=1., rim='#ffa020', rimk=1.5, rimp=3.2)
    gd = Mat(); gd.pbr('#ffb02a', 1., .07, 1., rim='#ffd070', rimk=.7)
    # лужа с кругами
    k, n = 60, 128; r = np.linspace(0, 1, k); a = np.arange(n) * TAU / n; edge = .92 + .055 * np.sin(3 * a + .6) + .04 * np.sin(5 * a + 2) + .025 * np.sin(8 * a); Rr, Aa = np.meshgrid(r, a); X_ = Rr * edge[:, None] * np.cos(Aa); Y_ = Rr * edge[:, None] * np.sin(Aa)
    V = np.stack([X_, Y_, 0 * X_], -1).reshape(-1, 3); F = [(i * k + j, i * k + j + 1, ((i + 1) % n) * k + j + 1, ((i + 1) % n) * k + j) for i in range(n) for j in range(k - 1)]; w2 = Mat(); p = w2.obj(); w2.pbr('#070302', .5, .04, 1., film=w2.noise(p, 1.3, 1.) * 620. + 180., film_ior=2., spec=1., rim='#ff9010', rimk=.35, rimp=6.); pd = mesh(V, F, w2); Zb = -.78
    ed = np.stack([edge * np.cos(a), edge * np.sin(a), 0 * a + Zb - .015], -1); tube(ed, .040, gd, 12, True); 
    D = [ball(.0745 + .03 * (i % 2), m, p=(cos(w) * 1.06, sin(w) * 1.0, Zb)) for i, w in enumerate((-.5, -2.2, 2.6, .5))]
    for d in D: d.scale = (1.2, 1, .45)
    # капля: главная не исчезает, переливается и роняет маленькие
    k2, n2 = 64, 64; v = np.linspace(0, 1, k2); a2 = np.arange(n2) * TAU / n2
    P0 = smooth_line([(0, -.52), (.20, -.49), (.40, -.36), (.475, -.12), (.42, .12), (.28, .36), (.16, .58), (.075, .78), (.025, .94), (0, 1.0)], k2); dr = lathe([(max(1e-4, x), y) for x, y in P0], m, n2, auto=None)
    fl = Mat(); fl.pbr('#ffc040', 1., .06, 1., em='#ff9010', ek=.35); wr = tube(np.zeros((40, 3)) + np.linspace(0, 1, 40)[:, None], .02, fl, 8)
    sm_ = [lathe([(max(1e-4, x * .30), y * .30) for x, y in P0], m, 32, auto=None) for _ in range(1)]
    crown = [ball(.034, gd, sub=3) for _ in range(9)]
    glint((-.20, -.38, .12), .1, 1.7, col=(1, .95, .8)); glint((.70, -.55, Zb + .02), .5, 1.4, col=(1, .95, .8)); glint((.0, -.02, .98), .8, 1.1)
    L = light((0, -.8, -.3), '#ffb040', 12, .2)
    def pose(t):
        w = np.sin(TAU * t); z = P0[:, 1]; rr = P0[:, 0] * (1 + .035 * np.sin(TAU * t + 2.5 * z)); zz = z * (1 + .035 * np.sin(TAU * t + 2)) + .10; cx = .05 * np.sin(TAU * t + 1.5 * z) * np.clip(z + .3, 0, 2); move(dr, np.stack([np.outer(np.cos(a2), rr) + cx, np.outer(np.sin(a2), rr), np.tile(zz, (n2, 1))], -1).reshape(-1, 3))
        S = np.linspace(0, 1, 40); W = -2.5 + 4.6 * S; zz2 = -.40 + 1.05 * S; R_ = np.interp(zz2, P0[:, 1], P0[:, 0]) * (1 + .035 * np.sin(TAU * t + 2.5 * zz2)) + .004; mv = np.stack([np.cos(W) * R_ + .05 * np.sin(TAU * t + 1.5 * zz2) * np.clip(zz2 + .3, 0, 2), np.sin(W) * R_, zz2 * (1 + .035 * sin(TAU * t + 2)) + .10], -1); move(wr, tube_v(mv, .0 * S + 1e-4, 8))
        u = (t + .45) % 1; o = sm_[0]; fall = min(1, u / .42); o.location = (0, 0, -.36 - .44 * fall ** 2); o.scale = (1, 1, 1) if fall < 1 else (1e-3,) * 3
        h = np.zeros_like(Rr)
        for q in (0, .5): s = ((u - .42) % 1 + q) % 1 if q == 0 else ((u - .42) % 1) + 1; h += .055 * np.cos((Rr - .95 * s) * 26) * np.exp(-((Rr - .95 * s) / .13) ** 2) * np.exp(-1.3 * s) * (1 if q == 0 or s < 1.4 else 0)
        V[:, 2] = (Zb + h * np.clip((1 - Rr) / .12, 0, 1)).reshape(-1); move(pd, V)
        s = (u - .42) / .34
        for i, c in enumerate(crown): a = i * TAU / 9 + .2; ok = 0 < s < 1; c.location = (cos(a) * (.10 + .32 * s), sin(a) * (.10 + .32 * s), Zb + 1.15 * s * (1 - s) * (1 + .25 * (i % 3))) if ok else (0, 0, Zb - .1); c.scale = (1 if ok else 1e-3,) * 3
    return pose
