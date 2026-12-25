# 3 Аптечка: стеклянный крест, внутри плещется светящаяся зелёная жидкость
from lib import *
A, FPS, ELEV, BEST = '#25e07a', 16, 14, 5
def cross(a, w): return [(-w, -a), (w, -a), (w, -w), (a, -w), (a, w), (w, w), (w, a), (-w, a), (-w, w), (-a, w), (-a, -w), (-w, -w)]
def build():
    studio('#25e07a', '#19c8ff', key=9, rim=16, fill=2.5, front=1.5)
    # стекло: толстая скруглённая оболочка
    gl = Mat(); gl.pbr('#d8fff0', 0, .015, 1., trans=1., ior=1.22, rim='#9dffd8', rimk=1.6, rimp=3.2)
    o = extrude(cross(.90, .355), .60, gl, .085, 5); GO = o
    fr = Mat().pbr('#f2fff8', 1., .09); C = np.array(cross(.90, .345), float)
    def ring(y, r, m, k=1.):
        P = []; n = 12
        for i in range(n):
            a, b, c = C[i - 1], C[i], C[(i + 1) % n]; p, q = b + (a - b) / np.linalg.norm(a - b) * .11, b + (c - b) / np.linalg.norm(c - b) * .11
            for u in np.linspace(0, 1, 7): P.append((1 - u) ** 2 * p + 2 * u * (1 - u) * b + u * u * q)
        P = np.array(P); return tube(np.stack([P[:, 0] * k, np.full(len(P), y), P[:, 1] * k], -1), r, m, 10, True)
    hot = Mat(); hg = hot.val('g', 1); hot.fx('#8dffc0', hg * 2.6, 1.); ring(-.300, .012, hot)
    # стальные торцы с карбоном и винтами
    st = Mat().pbr('#dfe9ee', 1., .12); cb = Mat(); cb.pbr(cb.carbon(cb.obj(), 24.), .4, .2, 1.); CP = empty()
    for i in range(4):
        e = empty(CP); e.rotation_euler = (0, i * pi / 2, 0)
        for P, th, mm, bv in (([(-.40, .78), (.40, .78), (.43, .84), (.43, .97), (.36, 1.02), (-.36, 1.02), (-.43, .97), (-.43, .84)], .70, st, .022), ([(-.26, .83), (.26, .83), (.22, .97), (-.22, .97)], .725, cb, .006), ([(-.33, .775), (.33, .775), (.33, .795), (-.33, .795)], .715, hot, 0)): q = extrude(P, th, mm, bv, 2); q.parent = e
        for sx in (-1, 1): q = lathe([(0, .012), (.026, .012), (.032, 0), (.032, -.02)], st, 6, auto=20); q.parent = e; q.location = (sx * .335, -.355, .90); q.rotation_euler = (pi / 2, 0, 0)
    weld(CP)
    # жидкость: своя форма внутри, верх срезан волной
    lq = Mat(); p = lq.obj(); u = lq.val('u'); g = lq.val('g', 1); n = scroll(lq, p, u, -1.2, 2.4, 2., 1.2); f = lq.face()
    lq.pbr('#02c860', 0, .08, 1., em=lq.ramp((n - .5) * 1.5 + .42 + (1. - f) * .12 + lq.xyz(p)[2] * .20, (.22, '#003a20'), (.45, '#00a850'), (.68, '#1cff86'), (.95, '#e0ffb0')), ek=g * (.7 + n * 1.8))
    g_ = G((-.80, -.27, -.80), (.80, .27, .80), .022); d0 = smin(g_.box((0, 0, 0), (.275, .21, .77), None, .06), g_.box((0, 0, 0), (.77, .21, .275), None, .06), .06); LQ = {}
    sf = Mat(); sf.pbr('#30ff90', 0, .05, 1., em='#c8ffd8', ek=2.4)
    B = [(ball(.03 + .03 * (i % 3) / 2, Mat().pbr('#e8fff0', 0, .02, 1., em='#b8ffd0', ek=1.6, alpha=.75), sub=3), i) for i in range(9)]
    P0 = [(-.16, .1), (.12, .4), (.02, .8), (-.55, .3), (.55, .65), (-.05, .55), (.18, .15), (.45, .05), (-.4, .8)]
    glint((-.40, -.36, .98), .08, 1.4); glint((.98, -.36, .36), .55, 1.2); glint((-.98, -.36, -.36), .8, 1.); L = light((0, -1.2, .1), '#50ffa0', 14, .3)
    Sp = Sparks(12, lambda i, u: (cos(i * 2.4) * .95, sin(i * 2.4) * .6, -.7 + 1.5 * u + .15 * sin(i)), '#a0ffc8', .017, 5)
    st = {}
    def pose(t):
        lvl = g_.z - (.30 + .10 * np.sin(TAU * t) * g_.x / .8 + .035 * np.sin(5 * g_.x - TAU * 2 * t) + .02 * np.sin(6 * g_.y + TAU * t)); d = smax(d0, lvl, .05)
        if 'o' in st: q = st['o']; me = q.data; bpy.data.objects.remove(q); bpy.data.meshes.remove(me)
        st['o'] = g_.mesh(d, lq, smooth=3); lq.put(u=t, g=1. + .25 * sin(TAU * t)); hot.put(g=.8 + .5 * sin(TAU * t + 1)); Sp.pose(t)
        for b, i in B: x, ph = P0[i]; v = (t + ph) % 1; h = .27 if abs(x) > .25 else .78; b.location = (x + .03 * sin(TAU * v * 2), -.17, -h + (h + .24) * v); b.scale = (max(.001, sm(0, .1, v) * sm(1, .92, v)),) * 3
    return pose
