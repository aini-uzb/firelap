# 13 Луч: излучатель с линзой, бьёт бирюзовый луч
from lib import *
A, FPS, ELEV, BEST, ROT = '#1fe4ff', 20, 12, 2, 14
def build():
    world([((-.55, -.75, .8), .5, .28, '#ffffff', 9), ((-1, .25, .15), .26, 1.1, '#c8ecff', 16), ((1, .3, .1), .28, 1.2, '#6a5cff', 18), ((.15, .75, .75), .9, .14, '#e8f8ff', 7), ((0, -.35, -1), .8, .6, '#1fc8ff', 1.4), ((.75, -.75, .1), .09, .6, '#ffffff', 6), ((-.2, -1, -.42), .7, .06, '#5a5cff', 4)])
    N = empty(); N.rotation_euler = (math.radians(24), math.radians(52), 0); S = empty(N); S.location = (0, 0, -.55)
    st = Mat().pbr('#d4dae4', 1., .13); gm = Mat(); gm.pbr('#10131c', .9, .28, .8); cb = Mat(); u, v, _ = cb.uv(); c = cb.math('FLOOR', u * 40.) + cb.math('FLOOR', v * 9.); w = cb.step(.2, .8, cb.math('PINGPONG', c * .5, .5) * 2.); cb.pbr(cb.mixc(w, '#04060c', '#2a3348'), .5, cb.math('ADD', .22, w * .2), 1.); hot = Mat(); hg = hot.val('g', 1); hot.fx('#5ff0ff', hg * 3., 1.)
    for pr, m in (([(0, -.62), (.16, -.62), (.21, -.57), (.21, -.50)], gm), ([(.21, -.50), (.29, -.46), (.30, -.44), (.30, -.02), (.29, 0)], cb), ([(.29, 0), (.345, .01), (.36, .03), (.36, .10), (.345, .12), (.31, .125)], st), ([(.31, .125), (.27, .16), (.27, .22), (.31, .26)], hot), ([(.31, .26), (.37, .27), (.385, .29), (.385, .36), (.36, .40), (.30, .42), (.285, .40), (.275, .30)], st), ([(.275, .30), (.20, .29), (0, .29)], gm)): o = lathe(pr, m, 64); o.parent = S
    ln = Mat(); lg = ln.val('g', 1); f = 1. - ln.face(); ln.pbr('#0090c0', 0, .03, 1., em=ln.ramp(f, (.2, '#0090d0'), (.6, '#40f0ff'), (.95, '#ffffff')), ek=lg * 3.); o = lathe([(.275, .30), (.25, .37), (.17, .43), (.08, .455), (0, .46)], ln, 48, auto=None); o.parent = S
    K = empty(S)
    for i in range(3):
        e = empty(K); e.rotation_euler = (0, 0, TAU * i / 3)
        for P, th, m, b in (([(.34, .10), (.47, .16), (.53, .36), (.50, .62), (.33, .86), (.40, .60), (.42, .40), (.37, .28)], .12, st, .018), ([(.30, -.44), (.40, -.40), (.44, -.18), (.40, .06), (.30, .02)], .09, gm, .015), ([(.445, .24), (.475, .36), (.455, .56), (.435, .56), (.45, .37), (.425, .26)], .135, hot, 0)): q = extrude(P, th, m, b, 2); q.parent = e
    weld(K)
    # луч: раскалённая жила, оболочка, кольца
    BL = 1.75; bm = Mat(); u = bm.val('u'); a, v, _ = bm.uv(); f = 1. - bm.face(); n = scroll(bm, bm.obj() * (1., 1., .35), u, -1.6, 7., 3.); h = f ** 1.4 * 1.05 + (n - .5) * .8; v3 = v ** 3.; hc = h - v3 * .75; bm.fx(bm.ramp(hc, (.08, '#0050ff'), (.36, '#10c8ff'), (.70, '#b8ffff'), (.92, '#ffffff')), .9 + h * 2.6 * (1. - v3), bm.step(.05, .5, h - v3 * .4 + (n - .5) * v3) * bm.step(1., .72, v)); b1 = lathe([((.135 + .035 * x), x * BL) for x in np.linspace(0, 1, 30)], bm, 40, auto=None); b1.parent = N; b1.location = (0, 0, -.18); b1.visible_shadow = False
    co = Mat(); a, v, _ = co.uv(); co.fx(co.ramp(v, (.55, '#f4ffff'), (.92, '#20b8ff')), 5., co.step(1., .55, v)); b2 = tube(np.stack([0 * np.linspace(0, 1, 20), 0 * np.linspace(0, 1, 20), np.linspace(0, BL * .94, 20)], -1), np.array([.050, .050, .045, .030]), co, 12); b2.parent = N; b2.location = (0, 0, -.18); b2.visible_shadow = False; RG = []
    for i in range(3): m = Mat(); a = m.val('a', 1); m.fx('#7ff4ff', 2.8, a); o = torus(1, .055, m, 64, 8, parent=False); o.parent = N; o.visible_shadow = False; RG.append((o, m, i / 3))
    arcs = [Arc('#1fc8ff', .018, 7, 30, .06, 12, seed=i, parent=N) for i in range(2)]
    Sp = Sparks(24, lambda i, u: (cos(i * 2.4) * (.12 + .22 * u), sin(i * 2.4) * (.12 + .22 * u), .0 + 1.35 * u), '#d0ffff', .016, 6, cyc=2, parent=N)
    L = light((0, 0, .35), '#40e8ff', 9, .1); L.parent = N; glint((0, -.05, -.05), .05, 2., ob=N); glint((.40, -.1, .05), .45, 1.2, ob=N); glint((-.3, -.2, -.45), .75, 1., ob=N)
    def pose(t):
        b = .5 + .5 * sin(TAU * 3 * t); S.location = (0, 0, -.55 - .02 * b); K.rotation_euler = (0, 0, TAU / 3 * t); hot.put(g=.7 + .5 * b); ln.put(g=.8 + .4 * b); L.data.energy = 5 + 6 * b; bm.put(u=(2 * t) % 1); b1.scale = (1 + .10 * b, 1 + .10 * b, 1); Sp.pose(t)
        for o, m, p in RG: u = (t * 2 + p) % 1; r = .16 + .16 * u; o.scale = (r, r, r); o.location = (0, 0, -.05 + 1.35 * u); m.put(a=sm(0, .1, u) * sm(1, .55, u))
        for i, a in enumerate(arcs): a.pose(t, [(cos(w + i * pi + TAU * t) * .20, sin(w + i * pi + TAU * t) * .20, -.1 + 1.3 * v) for v in np.linspace(0, 1, 9) for w in (v * 9,)])
    return pose
