# 15 Дракон: стальная голова с неоном внутри, грива из света, раскрывает пасть. Голова: Wawann, CC BY (docs/credits.md)
from lib import *
import os
A, FPS, ELEV, BEST, ROT = '#ff2ad0', 15, 8, 13, 14
def build():
    studio('#ff2ad0', '#5a4bff', key=9, rim=20, fill=1.2, front=1.8)
    z = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', 'dragon.npz')); N = empty(); N.rotation_euler = (math.radians(4), 0, math.radians(58)); N.location = (.10, 0, .16); H = empty(N); J = empty(H); PV = Vector((0, .34, -.10)); J.location = PV
    st = Mat(); p = st.obj(); n = st.noise(p, 5., 3); l = st.lit((0, -.3, 1)); oc = st.math('MAXIMUM', st.step(.05, .55, st.occ()), .0); st.pbr(st.mixc(oc, '#050008', st.mixc(n, '#b03cb4', '#3c125a')), 1., st.math('ADD', .20, n * .16), .5, rim='#ff50e0', rimk=oc * .7, rimp=3.5)
    gl = Mat(); g = gl.val('g', 1); f = 1. - gl.face(); gl.fx(gl.ramp(f, (.1, '#ff10b0'), (.6, '#ff60e0'), (1, '#fff0ff')), g * 3.2, 1.)
    hd = part(z, 'head', st, auto=40); hd.parent = H; hg = mesh(z['vhglow'], z['fhglow'], gl); hg.parent = H
    jw = part(z, 'jaw', st, PV, 40); jw.parent = J; jg = mesh(z['vjglow'] - np.array(PV), z['fjglow'], gl); jg.parent = J
    # шея: стальные кольца с шипами, между ними свет
    C = smooth_line([(0, .42, -.06), (0, .74, -.16), (0, .92, -.44), (0, .88, -.78), (0, .70, -1.06)], 60); core = tube(C, np.interp(np.linspace(0, 1, 60), [0, 1], [.24, .20]), gl, 20); core.parent = N; T = np.gradient(C, axis=0)
    for i in range(8):
        k = int(4 + i * 7.2); e = empty(N); e.location = C[k]; e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = Vector(-T[k]).to_track_quat('Z', 'X'); s = 1 - .035 * i; e.scale = (s, s, s); q = lathe([(.20, .10), (.27, .085), (.325, -.02), (.355, -.115), (.33, -.105), (.27, -.03), (.20, 0)], st, 9, auto=20); q.parent = e
        for a in np.arange(5) * TAU / 9 + pi / 2 - 2 * TAU / 9: c = lathe([(.055, 0), (.045, .06), (0, .27)], st, 5, auto=20); c.parent = e; c.location = (cos(a) * .30, sin(a) * .30, -.03); c.rotation_mode = 'QUATERNION'; c.rotation_quaternion = Vector((cos(a), sin(a), -.9)).to_track_quat('Z', 'X')
        for o in e.children: bare(o)
    # грива: живое пламя назад и вверх
    M = [Fire(1.65, .34, ('#6a10d0', '#e018f0', '#ff48c8', '#ffe4fa'), 44., 5., N, 2, .0, 1.3, .9, 1.4), Fire(1.35, .26, ('#6a10d0', '#e018f0', '#ff48c8', '#ffe4fa'), 44., 5., N, 2, .4, 1.2, .9, 1.4), Fire(1.15, .22, ('#6a10d0', '#e018f0', '#ff48c8', '#ffe4fa'), 44., 5., N, 2, .7, 1.2, .9, 1.4)]
    for m, l, d in zip(M, [(0, .30, .20), (0, .62, -.02), (0, .86, -.36)], [(0, 1, .62), (0, 1, .30), (0, 1, .05)]): m.e.location = l; m.e.rotation_mode = 'QUATERNION'; m.e.rotation_quaternion = Vector(d).to_track_quat('-Z', 'Y')
    br = Fire(.80, .12, ('#b010ff', '#ff20c0', '#ff80e0', '#fff0ff'), 60., 6., H, 3, .2, 1.5, .7, 1.); br.e.location = (0, -.30, -.12); br.e.rotation_mode = 'QUATERNION'; br.e.rotation_quaternion = Vector((0, -1, -.12)).to_track_quat('-Z', 'Y')
    L = light((0, -.20, -.10), '#ff40d0', 6, .1); L.parent = H; Sp = Sparks(20, lambda i, u: (.30 * sin(i * 2.4), .2 + 1.2 * u, .35 * cos(i * 2.4) + .55 * u), '#ffb0f0', .016, 6, parent=N, seed=4)
    glint((0, -.95, .50), .10, 1.4, ob=H); glint((-.36, .22, .25), .52, 1.8, .10, col=(1, .8, 1), ob=H); glint((.25, -.5, .1), .8, 1., ob=H)
    def pose(t):
        o = .5 - .5 * cos(TAU * t); o = o * o * (3 - 2 * o); J.rotation_euler = (math.radians(6 + 28 * o), 0, 0); H.rotation_euler = (math.radians(-9 * o + 3), 0, math.radians(3 * sin(TAU * t))); gl_ = .7 + .7 * o; gl.put(g=gl_); br.pose(t, .02 + 1.1 * sm(.35, .95, o)); L.data.energy = 3 + 16 * o; Sp.pose(t); [m.pose(t) for m in M]
    return pose
