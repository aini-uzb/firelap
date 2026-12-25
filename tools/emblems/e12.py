# 12 Комета: раскалённое ядро с длинным огненным хвостом
from lib import *
A, FPS, ELEV, BEST, ROT = '#ff5a14', 20, 6, 3, 8
def build():
    studio('#ff5a14', '#ff1a5a', key=5, rim=14, fill=2)
    N = empty(); N.rotation_euler = (0, math.radians(-132), 0); H = empty(N); hz = .62  # хвост вверх вправо: нос вниз влево
    rk = Mat(); p = rk.obj(); q = p + rk.vec(rk.noise(p, 4, 2), rk.noise(p + (4., 1, 2), 4, 2), rk.noise(p + (1., 7, 3), 4, 2)) * .25; d = rk.voro(q, 3.4, 'DISTANCE_TO_EDGE'); g = rk.val('g', 1)
    rk.pbr('#160602', .2, .55, 0., em=rk.ramp(d * 9., (0, '#fff0a0'), (.25, '#ffa010'), (.55, '#ff3a00'), (.85, '#2a0400')), ek=g * 3.2, normal=rk.bump(rk.step(0, .14, d), 1., .10), rim='#ff6a10', rimk=1., rimp=2.5)
    g_ = G((-.5, -.5, -.5), (.5, .5, .5), .014); r = np.random.default_rng(2); dd = g_.ball((0, 0, 0), .40)
    for _ in range(26): v = r.normal(size=3); v /= np.linalg.norm(v); dd = smax(dd, g_.plane(v * (.335 + .05 * r.random()), v), .02)
    hd = g_.mesh(dd, rk, smooth=1); hd.parent = H
    # ударная оболочка впереди и слои хвоста
    sh = Mat(); f = sh.face(); x, y, z = sh.xyz(sh.obj()); sh.fx(sh.mixc(f, '#ffb020', '#ff5a10'), 2.6, f ** 5. * sh.step(.02, .40, z) * 1.1); s = ball(.47, sh, sub=5); s.parent = N; s.location = (0, 0, hz + .02); s.visible_shadow = False
    T = [Fire(2.3, .48, k=52., den=3.2, core=1.15, parent=N, cyc=2, sp=1.1, turb=.8, rag=1.7, nose=.17, cols=('#b80c00', '#ff3800', '#ffa010', '#ffe070'))]; T[0].e.location = (0, .06, hz)
    Sp = Sparks(34, lambda i, u: ((.30 + .28 * u) * cos(i * 2.4) * (.5 + .5 * abs(sin(i * 1.3))), (.30 + .28 * u) * sin(i * 2.4), hz + .1 - 2.0 * u), '#ffc850', .020, 5, cyc=2, parent=N, seed=2)
    L = light((0, -.8, hz - .3), '#ff8020', 25, .2); L.parent = N
    glint((-.1, -.30, .32), .1, 1.4, ob=H); glint((.2, -.3, .1), .6, 1.1, ob=H)
    H.location = (0, 0, hz)
    def pose(t): H.rotation_euler = (.5 * sin(TAU * t), .3 * sin(TAU * t + 1), TAU * t); [f.pose(t) for f in T]; Sp.pose(t); rk.put(g=.9 + .25 * sin(TAU * 2 * t)); N.location = (.02 * sin(TAU * 2 * t), 0, .02 * cos(TAU * 2 * t))
    return pose
