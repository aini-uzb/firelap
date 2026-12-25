# 6 Волна: раскалённое ядро, острые кольца расходятся во все стороны
from lib import *
A, FPS, ELEV, BEST, ROT = '#ffd21a', 20, 48, 4, 10
def build():
    studio('#ffb400', '#ff5a1a', key=6, rim=16, fill=2)
    core = Mat(); u = core.val('u'); f = 1. - core.face(); n = scroll(core, core.obj(), u, 1.2, 4., 4., 1.); g = core.val('g', 1); core.fx(core.ramp(f * .85 + (n - .5) * .9, (.08, '#ff5a00'), (.32, '#ffb000'), (.60, '#ffe870'), (.90, '#ffffff')), g * (1.2 + f * f * 4.), 1.); cb = ball(.25, core)
    # стальная клетка: три острых когтя держат ядро
    st = Mat().pbr('#fff0d0', 1., .10); dk = Mat().pbr('#241808', .95, .22, 1.); hot = Mat(); hg = hot.val('g', 1); hot.fx('#ffd850', hg * 3., 1.); K = empty()
    base = [lathe([(.31, -.10), (.37, -.12), (.40, -.08), (.40, .0), (.37, .05), (.32, .04), (.31, -.10)], dk, 96), torus(.405, .012, hot, 96, 8), lathe([(.40, .012), (.425, .02), (.425, -.05), (.40, -.06)], st, 96)]
    for o in base: o.parent = K
    for i in range(6): q = extrude([(.36, -.07), (.45, -.09), (.56, .02), (.47, .06), (.36, .07)], .085, st, .014, 2); q.rotation_euler = (0, 0, TAU * i / 6); q.parent = K; q = extrude([(.40, .02), (.50, .02), (.47, .075), (.39, .085)], .03, hot, 0, 1); q.rotation_euler = (0, 0, TAU * i / 6); q.parent = K
    weld(K)
    # кольца: острый светящийся гребень и шлейф внутрь
    R = []
    for i in range(3):
        m = Mat(); a, h, T = m.val('a', 1), m.val('h', 0), m.val('t', 0); x, y, z = m.xyz(m.obj()); _, v, _ = m.uv(); th = m.math('ARCTAN2', y, x); s1 = m.math('SINE', th * 24. + T * TAU) * .5 + .5; s2 = m.math('SINE', th * 9. - T * TAU + 2.) * .5 + .5; st_ = s1 * .5 + s2 * .5; hh = v ** 7. * .95 + v ** 2.4 * st_ * .26
        m.fx(m.ramp(hh - h * .12, (.05, '#ff5a00'), (.30, '#ffa800'), (.62, '#ffe030'), (.92, '#fffbe0')), .7 + hh * 4.5, m.step(.04, .45, hh) * a); o = lathe([(.42 + .58 * w, .10 * w ** 6) for w in np.linspace(0, 1, 16)], m, 160, auto=None); o.visible_shadow = False; R.append((o, m, i / 3))
    dm = Mat(); da = dm.val('a', 1); f = dm.face(); n = dm.voro(dm.obj(), 5., 'DISTANCE_TO_EDGE', .6); e = dm.step(.05, .0, n); dm.fx(dm.mixc(f, '#ffb000', '#fff2a0'), 1.8, (f ** 5. * .9 + e * f * .5) * da); D = ball(1, dm, sub=5); D.visible_shadow = False
    glint((.05, -.12, .28), .06, 2.); glint((-.70, -.62, .1), .35, 1.2); glint((.92, -.30, .1), .7, 1.3)
    arcs = [Arc('#ffb400', .017, 7, 30, .05, 12, seed=i) for i in range(4)]
    Sp = Sparks(30, lambda i, u: (cos(i * 2.4) * (.35 + .75 * u), sin(i * 2.4) * (.35 + .75 * u), .10 * sin(i * 1.3) + .55 * u * (1 - u)), '#fff0a0', .016, 6)
    L = light((0, 0, .1), '#ffc030', 14, .2)
    def pose(t):
        b = pulse(t * 3 % 1, 0, .16); core.put(g=.85 + .6 * b, u=t); s = 1 + .08 * b; cb.scale = (s,) * 3; Sp.pose(t); K.rotation_euler = (0, 0, TAU / 6 * t); hot.put(g=.6 + .7 * b); L.data.energy = 10 + 14 * b
        for i, (o, m, p) in enumerate(R): u = (t + p) % 1; r = .50 + .60 * u ** .75; a = sm(0, .10, u) * sm(1, .60, u); o.scale = (r, r, r); m.put(a=a, h=u, t=t)
        u = t % 1; D.scale = (.40 + .66 * u ** .7,) * 3; dm.put(a=sm(0, .1, u) * sm(1, .35, u) * .8)
        for i, a in enumerate(arcs): w = TAU * (i / 4 + t / 4) + (int(t * 12) % 3) * .7; a.pose(t, [(cos(w + .5 * v) * (.30 + .62 * v), sin(w + .5 * v) * (.30 + .62 * v), .10 + .12 * sin(pi * v)) for v in np.linspace(0, 1, 5)])
    return pose
