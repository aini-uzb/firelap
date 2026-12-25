# 1 Таран: бычья голова в броне, горящие глаза, пар из ноздрей
from lib import *
A, FPS, ELEV, BEST, ROT = '#ff2e7e', 15, 10, 1, 16
def build():
    studio('#ff2e7e', '#ff7a2a', key=9, rim=20, fill=1.4, front=1.6)
    g = G((-.02, -1.0, -1.02), (.80, .62, .72), .0125); x, y, z = g.x, g.y, g.z; M = dict(mir=True)
    # голова
    d = g.ell((0, .06, .20), (.44, .48, .42), None, True); d = smin(d, g.cone((0, -.18, .16), (0, -.52, -.46), .30, .205, True), .16); d = smin(d, g.cone((.08, -.34, .30), (.40, -.10, .36), .10, .12, True), .10)
    d = smin(d, g.ell((.10, -.56, -.50), (.19, .20, .17), None, True), .10); d = smin(d, g.cone((.0, -.10, -.42), (0, -.44, -.70), .22, .13, True), .10); d = smin(d, g.ell((.33, -.06, -.12), (.17, .30, .26), (0, 12, 0), True), .12)
    eye = g.ell((.245, -.42, .11), (.125, .10, .055), (0, -24, 14), True); d = smax(d, -g.ell((.25, -.47, .105), (.150, .13, .075), (0, -24, 14), True), .03); nos = g.ell((.135, -.755, -.47), (.062, .12, .046), (0, 34, 0), True); d = smax(d, -nos, .02)
    d = smax(d, -(np.abs(z + .635 + .10 * x) + 0 * x - .008 + np.maximum(0, -(y + .42)) * 0 + np.maximum(0, y + .40)), .015)
    # пластины брони: оболочка головы, вырезанная по выкройке спереди
    R = [[(-.2, .66), (.11, .66), (.30, .50), (.385, .33), (.13, .255), (.085, .02), (.105, -.20), (.0, -.30), (-.2, -.30)], [(.415, .36), (.62, .30), (.60, -.06), (.44, -.38), (.27, -.42), (.20, -.20), (.24, -.01), (.40, .06)], [(-.2, -.335), (.0, -.335), (.135, -.245), (.255, -.36), (.23, -.42), (.09, -.415), (.05, -.60), (-.2, -.60)]]
    plate = None; under = None
    for i, P in enumerate(R):
        r = poly_sdf(x, z, P); r = np.maximum(r, y - (.10 if i != 1 else .22)); th = .050 + (.050 * np.maximum(0, 1 - x / .07) if i != 1 else .035 * np.maximum(0, 1 - np.abs(z + .02 - .4 * (x - .4)) / .10)); q = np.maximum(d - th, r); q = np.maximum(q, -(d - .0)); plate = q if plate is None else np.minimum(plate, q); w = np.maximum(d - .020, r - .020); under = w if under is None else np.minimum(under, w)
    def pair(f, m, **k): a = g.mesh(f, m, **k); b = a.copy(); b.scale = (-1, 1, 1); add(b); return a
    sk = Mat(); p = sk.obj(); sk.pbr('#1a0a14', .75, .30, .6, normal=sk.bump(sk.noise(p, 26, 3), .25, .02), rim='#ff2e7e', rimk=1.1, rimp=3.)
    ar = Mat(); p = ar.obj(); sc = ar.noise(p * (3., 3., 40.), 6, 3); ar.pbr('#d8dcee', 1., ar.math('ADD', .13, sc * .12), .4, normal=ar.bump(sc, .06, .01)); rd = Mat().pbr('#c4004e', .9, .16, 1.); hot = Mat(); hg = hot.val('g', 1); hot.fx('#ff2468', hg * 2.6, 1.)
    pair(d, sk, smooth=1); pair(plate, ar, smooth=1); pair(under, hot, smooth=0)
    em = Mat(); eg = em.val('g', 1); f = 1. - em.face(); em.fx(em.ramp(f, (.15, '#ff0030'), (.5, '#ff5020'), (.85, '#ffe070'), (1, '#ffffff')), eg * 4.5, 1.); pair(eye + .012, em, smooth=1)
    # рога: кованая сталь, концы раскалены
    hn = Mat(); x_, y_, z_ = hn.xyz(hn.obj()); u, v, _ = hn.uv(); rg_ = hn.math('SINE', v * 90.) * hn.step(.62, .1, v); hn.pbr(hn.mixc(hn.step(.5, .95, v), '#eceff8', '#ff5a8a'), 1., .14, .5, normal=hn.bump(rg_, .5, .02), em=hn.mixc(hn.step(.7, 1., v), '#ff1a50', '#ffd0c0'), ek=hn.step(.58, 1., v) * 2.6)
    H = smooth_line([(.30, .06, .40), (.52, .02, .50), (.78, -.06, .52), (.95, -.18, .66), (.965, -.30, .90), (.88, -.38, 1.10)], 48); rr = np.interp(np.linspace(0, 1, 48), [0, .12, .5, 1], [.135, .145, .098, .006]); cu = Mat().pbr('#3a1020', .95, .2, 1.)
    for s in (1, -1): h = tube(H * (s, 1, 1), rr, hn, 20); c = tube(smooth_line([(.27 * s, .07, .385), (.35 * s, .05, .425), (.43 * s, .035, .465)], 6), [.165, .178, .165], rd, 28); q = tube(smooth_line([(.425 * s, .037, .462), (.455 * s, .03, .475)], 4), [.172, .172, .172, .172], hot, 28)
    # уши-шипы и кольцо
    for s in (1, -1): e = lathe([(0, 0), (.085, .03), (.10, .12), (.06, .30), (0, .46)], sk, 20); e.scale = (1, .45, 1); e.location = (.40 * s, .10, .22); e.rotation_euler = (math.radians(-10), math.radians(112 * s), 0)
    ch = Mat().pbr('#fff0f4', 1., .07); rn = torus(.115, .024, ch, 48, 12); rn.location = (0, -.74, -.585); rn.rotation_euler = (math.radians(80), 0, 0)
    # пар: горячие струи из ноздрей
    pf = []
    for q in (1, -1): f_ = Fire(.66, .075, ('#a01858', '#ff4a8c', '#ffb0cc', '#ffffff'), 17., 2.2, None, 2, .25 + .1 * q, 2.2, 1.3, 1.9, 1.); f_.e.location = (.13 * q, -.80, -.49); f_.e.rotation_mode = 'QUATERNION'; f_.e.rotation_quaternion = Vector((.72 * q, -.42, -.62)).to_track_quat('-Z', 'Y'); pf.append(f_)
    L = light((0, -1.3, -.1), '#ff3a80', 10, .2)
    glint((.96, -.30, .92), .08, 1.4); glint((-.90, -.34, 1.02), .5, 1.2); glint((.02, -.50, .40), .75, 1.2)
    Sp = Sparks(14, lambda i, u: ((1 if i % 2 else -1) * (.5 + .5 * abs(sin(i * 2.4))), -.4 + .3 * sin(i), -.6 + 1.5 * u), '#ff90a8', .015, 5)
    def pose(t):
        b = pulse(t, .22, .16); em.put(g=.75 + .8 * b); hot.put(g=.55 + .8 * b); Sp.pose(t); rn.rotation_euler = (math.radians(80 + 14 * sin(TAU * t)), 0, 0)
        [f_.pose(t, .75 + .5 * b) for f_ in pf]
    return pose
