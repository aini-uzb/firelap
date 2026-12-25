# 2 Разряд: гранёная молния из синего кристалла, вокруг бегут дуги
from lib import *
A, FPS, ELEV, BEST, ROT = '#2f8bff', 20, 8, 4, 18
P = [(.34, 1.0), (-.56, -.12), (-.10, -.12), (-.36, -1.0), (.60, .24), (.14, .24), (.68, 1.0)]
def crystal(P, d, m, seed=3):
    'гранёный камень по контуру: поле высоты от расстояния до края, сколотое на крупные треугольники'
    import mathutils.geometry as mg; r = np.random.default_rng(seed); Q = np.array(P, float); n = len(Q); E = []; sd = lambda p: float(poly_sdf(np.array([p[0]], 'f'), np.array([p[1]], 'f'), Q)[0])
    for i in range(n):
        a, b = Q[i], Q[(i + 1) % n]; q = max(1, int(round(np.linalg.norm(b - a) / .42))); E += [a + (b - a) * u / q for u in range(q)]
    E = np.array(E); I = []
    for _ in range(4000):
        p = r.uniform(Q.min(0), Q.max(0))
        if sd(p) < -.10 and all(np.linalg.norm(p - o) > .23 for o in I): I.append(p)
    A_ = np.concatenate([E, I]); ne = len(E); hh = np.array([0 if i < ne else min(1, -sd(p) / .19) * r.uniform(.75, 1.1) for i, p in enumerate(A_)]) * d
    V2, _, F2, *_x = mg.delaunay_2d_cdt([Vector(p) for p in A_], [], [list(range(ne))], 1, 1e-6); nv = len(V2); V = [(v.x, -(hh[i] if i < len(hh) else 0) - .05, v.y) for i, v in enumerate(V2)] + [(v.x, (hh[i] if i < len(hh) else 0) + .05, v.y) for i, v in enumerate(V2)]
    F = [tuple(f) for f in F2] + [tuple(nv + j for j in f[::-1]) for f in F2] + [(i, (i + 1) % ne, nv + (i + 1) % ne, nv + i) for i in range(ne)]; o = mesh(V, F, m, smooth=False); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); at = o.data.attributes.new('shade', 'FLOAT', 'FACE'); at.data.foreach_set('value', r.random(len(o.data.polygons)).astype('f')); return o
def build():
    studio('#2f6bff', '#a03dff', key=4, rim=14, fill=1.2)
    m = Mat(); g = m.val('g', 1); l = m.lit((-.55, -.45, .7)); l2 = m.lit((.8, -.35, -.35)); n = m.noise(m.obj(), 2.2, 2); f = m.face(); sd = X(m, m.node('ShaderNodeAttribute', attribute_name='shade').outputs['Fac']); h = m.math('MAXIMUM', l, 0.) ** 1.3 * .42 + sd ** 1.6 * .62 + .02 + (n - .5) * .35
    m.pbr('#0a30d0', .0, .04, 1., em=m.mixc(m.step(.55, 1., l2) * .75, m.ramp(h, (.08, '#010836'), (.32, '#0428c0'), (.58, '#0a7cff'), (.80, '#58d8ff'), (1, '#f0fdff')), '#5a1dff'), ek=(.35 + h * h * 2.2) * g, coatr=.02)
    c = crystal(P, .26, m); mods(c, .010, 2)
    ed = Mat(); eg = ed.val('g', 1); ed.fx('#a8e8ff', eg * 2.6, 1.); Q = [(x, 0, z) for x, z in P]; k = 7; e = tube(sum([[tuple(np.array(Q[i]) * (1 - u) + np.array(Q[(i + 1) % k]) * u) for u in np.linspace(0, 1, 8, endpoint=False)] for i in range(k)], []), .016, ed, 8, closed=True)
    arcs = [Arc('#2f7bff', .022, 7, 34, .06, 12, seed=i) for i in range(3)]
    glint((.66, -.05, .98), .1, 1.6, col=(.85, .95, 1)); glint((-.54, -.05, -.12), .45, 1.2, col=(.85, .95, 1)); glint((-.35, -.05, -.97), .78, 1.3, col=(.85, .95, 1)); glint((.15, -.32, .45), .62, 1.1)
    Sp = Sparks(16, lambda i, u: (cos(i * 2.4) * (.45 + .5 * u), sin(i * 2.4) * .5, sin(i * 1.7) * .9 + .1 * u), '#bfe6ff', .016, 6, cyc=2)
    def pose(t):
        b = max(pulse(t, .08, .05), pulse(t, .2, .04) * .7, pulse(t, .6, .06)); m.put(g=.85 + .6 * b); ed.put(g=.7 + .7 * b); Sp.pose(t)
        for i, a in enumerate(arcs):
            u = (t + i / len(arcs)) % 1; zz = .95 - 1.9 * u; q = i * 2.4 + 2.2 * u; K = []
            for j in range(7): v = j / 6; w = q + v * 3.6; K.append((cos(w) * .62 + .16 * zz, sin(w) * .50, zz * .9 + .34 * (v - .5)))
            a.pose(t, K, 1., sin(pi * u) ** .5 * (1 if (int(t * 24) * 7 + i * 5) % 6 else .35))
    return pose
