# 8 Воронка: чёрная дыра с раскрученным диском, пурпурная с белой кромкой
from lib import *
A, FPS, ELEV, BEST, ROT = '#d43bff', 20, 24, 2, 8
def build():
    studio('#d43bff', '#5a4bff', key=5, rim=14, fill=2)
    N = empty(); N.rotation_euler = (0, math.radians(-14), 0)
    # диск: воронка, рукава закручены; за петлю поворот на один рукав из четырёх
    k, n = 40, 192; r = np.linspace(.36, 1.12, k); a = np.arange(n) * TAU / n; Rr, Aa = np.meshgrid(r, a); z = -.20 * np.exp(-((Rr - .30) / .22)) + .03
    V = np.stack([Rr * np.cos(Aa), Rr * np.sin(Aa), z], -1).reshape(-1, 3); F = [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + j + 1, i * k + j + 1) for i in range(n) for j in range(k - 1)]
    m = Mat(); T = m.val('t'); x, y, zz = m.xyz(m.obj()); rr = m.math('SQRT', x * x + y * y); th = m.math('ARCTAN2', y, x); q = m.math('LOGARITHM', rr, 2.718) * 3.6
    s4 = m.math('SINE', th * 4. + q * 4. + T * TAU) * .5 + .5; s8 = m.math('SINE', th * 8. + q * 5.5 + T * TAU * 2 + 1.) * .5 + .5; s20 = m.math('SINE', th * 20. + q * 13. + T * TAU * 3) * .5 + .5
    b = s4 ** 1.6 * .55 + s8 * .25 + s20 * .2; rad = m.step(1.12, .42, rr); h = b * .65 + rad * .55
    m.fx(m.ramp(h, (.12, '#3a10c8'), (.40, '#a01cff'), (.66, '#ff4bf0'), (.92, '#ffffff')), .5 + h * h * 2.6, m.step(1.12, .90, rr + (1. - b) * .16) * m.step(.0, .35, h) * m.step(.36, .40, rr)); d = mesh(V, F, m, parent=False); d.parent = N; d.visible_shadow = False
    bk = Mat().pbr('#010003', 0, .6, 0, spec=0., rim='#c040ff', rimk=.9, rimp=5.); h_ = ball(.335, bk); h_.parent = N
    ph = Mat(); pg = ph.val('g', 1); ph.fx('#fff2ff', pg * 2.4, 1.); r1 = torus(.385, .021, ph, 128, 10); r1.parent = N
    # кольцо света, согнутое тяжестью: стоит лицом к камере
    e = Mat(); f = e.face(); e.fx(e.ramp(1. - f, (.1, '#8a20ff'), (.6, '#ff70ff'), (.95, '#ffffff')), 2.4, e.step(0, .7, 1. - f)); hal = torus(.43, .055, e, 128, 12, parent=False); hal.parent = N; hal.rotation_euler = (pi / 2 - math.radians(24), 0, 0); hal.visible_shadow = False
    # обломки падают по спирали
    rk = Mat().pbr('#5a2a8a', .6, .25, 1., rim='#ff80ff', rimk=1.5); RK = []; rg = np.random.default_rng(4)
    for i in range(7): o = ball(1, rk, sub=1); o.data.shade_flat(); o.parent = N; RK.append((o, rg.random() * TAU, i / 7, rg.random(3)))
    Sp = Sparks(30, lambda i, u: (lambda R, w: (cos(w) * R, sin(w) * R, .10 * sin(i) * (1 - u) + .03))(1.12 - .74 * u ** 1.4, i * 2.4 - 5. * u ** 1.6), '#ffd0ff', .017, 6, parent=N, seed=3)
    # струи из полюсов
    J = []
    for sgn in (1, -1): f_ = Fire(.62, .075, ('#3a08c0', '#9020ff', '#ff70ff', '#ffffff'), 30., 6., N, 2, sgn * .3, .7, .5, .8); f_.e.location = (0, 0, sgn * .27); f_.e.rotation_euler = (pi if sgn > 0 else 0, 0, 0); J.append(f_)
    glint((-.36, -.12, .06), .1, 1.4, ob=N); glint((.98, -.3, .03), .55, 1.2, ob=N); glint((-.8, .55, .03), .8, 1., ob=N)
    def pose(t):
        m.put(t=t); ph.put(g=.9 + .3 * sin(TAU * 2 * t)); Sp.pose(t); [j.pose(t) for j in J]
        for o, w, p, s in RK: u = (t + p) % 1; R = 1.10 - .66 * u ** 1.5; a = w - 3.6 * u ** 1.5; o.location = (cos(a) * R, sin(a) * R, .07 * (1 - u)); o.scale = tuple(.052 * (1 - .75 * u) * sm(0, .15, u) * (.7 + .6 * c) for c in s); o.rotation_euler = (4 * u + w, 5 * u, 0)
    return pose
