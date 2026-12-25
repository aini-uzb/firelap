# 14 Сетка: электросеть куполом, грузы по углам, по нитям бегут искры
from lib import *
A, FPS, ELEV, BEST, ROT = '#4f7dff', 18, 30, 3, 14
def build():
    studio('#4f7dff', '#19e0ff', key=8, rim=18, fill=2, front=1.4)
    n = 6; c = np.linspace(-1, 1, n)
    def S(a, b, t): r2 = a * a + b * b; k = .80 - .06 * (a * a * b * b); return np.stack([a * k * (1 + .05 * np.abs(b) ** 2), b * k * (1 + .05 * np.abs(a) ** 2), .40 - .30 * r2 - .10 * (a * a * b * b) + .030 * np.sin(3 * a + 2 * b + TAU * t) * (.4 + r2)], -1)
    wr = Mat(); t_ = wr.val('t'); s_ = wr.val('g', 1); u, v, _ = wr.uv(); q = wr.math('SINE', (v * 3. - t_ * 2.) * TAU) * .5 + .5; q2 = q ** 10.; f = 1. - wr.face(); wr.fx(wr.mixc(wr.math('MINIMUM', q2 + f * .45, 1.), '#1d4dff', '#dff4ff'), (.9 + q2 * 4.5 + f * .8) * s_, 1.)
    m = 40; W = np.linspace(-1, 1, m); T = []
    for i, k in enumerate(c):
        for d in (0, 1): r = .032 if i in (0, n - 1) else .024; o = tube(np.stack([W, W * 0, W * 0], -1), r, wr, 8); T.append((o, k, d, r))
    kn = Mat().pbr('#dfe8ff', 1., .1, em='#3f7dff', ek=.5); KN = [(ball(.046, kn, sub=2), a, b) for a in c for b in c if not (abs(a) == 1 and abs(b) == 1)]
    # грузы: гранёные стальные клинья с огоньком
    st = Mat().pbr('#e6ecfa', 1., .12); dk = Mat().pbr('#141a30', .95, .22, 1.); hot = Mat(); hg = hot.val('g', 1); hot.fx('#6fd0ff', hg * 4., 1.); WT = []
    for a in (-1, 1):
        for b in (-1, 1):
            e = empty()
            for pr, mm, k in (([(0, .16), (.05, .15), (.075, .09), (.075, .06)], st, 8), ([(.075, .06), (.135, .035), (.15, 0), (.15, -.045)], dk, 8), ([(.15, -.045), (.142, -.06), (.142, -.085), (.15, -.10)], hot, 8), ([(.15, -.10), (.15, -.125), (.10, -.21), (.03, -.31), (0, -.32)], st, 8)): o = lathe(pr, mm, k, auto=20); o.parent = e
            weld(e); WT.append((e, a, b))
    arcs = [Arc('#3f8bff', .018, 7, 30, .04, 12, seed=i) for i in range(2)]; rg = np.random.default_rng(3); Q = [[(rg.uniform(-1, 1), rg.uniform(-1, 1)) for _ in range(12)] for _ in arcs]
    Sp = Sparks(26, lambda i, u: tuple(S(np.array(((i * .618) % 1) * 2 - 1.), np.array(((i * .382 + .1) % 1) * 2 - 1.), 0.) + np.array((0, 0, .05 + .30 * u))), '#cfe8ff', .015, 6)
    glint((0, 0, .42), .08, 1.4, col=(.85, .93, 1)); glint((-.80, -.80, -.42), .4, 1.2, col=(.85, .93, 1)); glint((.80, -.80, -.42), .72, 1.2, col=(.85, .93, 1))
    def pose(t):
        wr.put(t=t, g=.9 + .3 * sin(TAU * 3 * t)); hot.put(g=.6 + .6 * pulse(t * 2 % 1, .2, .2)); Sp.pose(t)
        for o, k, d, r in T: K = np.full(m, k); move(o, tube_v(S(W, K, t) if d else S(K, W, t), r, 8))
        for o, a, b in KN: o.location = tuple(S(np.array(a), np.array(b), t))
        for e, a, b in WT: p = S(np.array(float(a)), np.array(float(b)), t); e.location = (p[0], p[1], p[2] - .10); e.rotation_euler = (.12 * b + .08 * sin(TAU * t + a), -.12 * a + .08 * sin(TAU * t + b), 0)
        i = int(t * 12 + 1e-6) % 12
        for a, q in zip(arcs, Q): x, y = q[i]; x2, y2 = q[(i + 5) % 12]; L = [S(np.array(x + (x2 - x) * v), np.array(y + (y2 - y) * v), t) + (0, 0, .03 + .12 * sin(pi * v)) for v in np.linspace(0, 1, 6)]; a.pose(t, L)
    return pose
