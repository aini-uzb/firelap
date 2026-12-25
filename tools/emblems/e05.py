# 5 Щит: гранёный энергетический щит в хромовой раме, по нему бежит волна
from lib import *
from e02 import crystal
A, FPS, ELEV, BEST = '#7fd8ff', 16, 8, 14
def outline(k=1., n=14):
    R = [(0, .98), (.30, .84), (.62, .76), (.80, .74)]; T = [(.80, .74), (.80, .28), (.70, -.22), (.42, -.68), (0, -1.0)]
    a = smooth_line(R, n); b = smooth_line(T, n * 2); Q = np.concatenate([a[:-1], b]); Q = Q[:, :2]; L = Q[1:-1][::-1] * (-1, 1); return np.concatenate([Q, L]) * k
def bend(x, z): return .34 * x * x + .10 * z * z
def build():
    studio('#4fc0ff', '#6a4cff', key=7, rim=20, fill=1.4, front=1.6)
    O = outline(); n = len(O); ch = Mat().pbr('#dfeaf8', 1., .10); dk = Mat().pbr('#182a5a', .9, .2, 1.)
    fr = lambda k, y: [(x * k, bend(x * k, z * k) + y, z * k) for x, z in O]
    # рама: толстый скошенный профиль вдоль контура
    pr = [(1.02, .06), (1.03, -.05), (.985, -.135), (.945, -.15), (.90, -.115), (.875, -.03), (.875, .06)]; V, F = [], []; k = len(pr)
    for x, z in O:
        for s, y in pr: V.append((x * s, bend(x * s, z * s) + y, z * s))
    F = [(i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j) for i in range(n) for j in range(k)]; o = mesh(V, F, ch, auto=35); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
    cb = Mat(); p = cb.obj(); cb.pbr(cb.carbon(p, 26.), .4, .22, 1.); V = [(x_ * s_, bend(x_ * s_, z_ * s_) + y_, z_ * s_) for x_, z_ in O for s_, y_ in ((.97, -.146), (.915, -.132))]; mesh(V, [(i * 2, i * 2 + 1, ((i + 1) % n) * 2 + 1, ((i + 1) % n) * 2) for i in range(n)], cb)
    ln = Mat(); lg = ln.val('g', 1); ln.fx('#8fe8ff', lg * 3., 1.); tube(fr(.885, -.105), .020, ln, 8, True)
    # гранёное стекло: веер граней от вершины-камня
    m = Mat(); g = m.val('w', 0.); x, y, z = m.xyz(m.obj()); f = m.face(); d = z - g + m.math('ABSOLUTE', x) * .35; w = m.step(.50, .0, m.math('ABSOLUTE', d)); w2 = m.step(.09, .0, m.math('ABSOLUTE', d)); l = m.lit((-.55, -.35, .75)) * .5 + .5
    # соты: шестиугольная сетка светится там, где идёт волна
    q = 7.; hx, hz = x * q, z * q; r3 = 3 ** .5
    def hexd(ox, oz): a_ = m.math('ABSOLUTE', m.math('FLOORED_MODULO', hx + ox, 1.) - .5); b_ = m.math('ABSOLUTE', m.math('FLOORED_MODULO', hz + oz, r3) - r3 / 2); return m.math('MAXIMUM', a_, a_ * .5 + b_ * (r3 / 2))
    e = m.step(.42, .485, m.math('MINIMUM', hexd(0., 0.), hexd(.5, r3 / 2))); h = l * l * .62 + w * .22 + e * (.10 + w * .55) + w2 * .5
    m.pbr('#06184a', .55, .07, 1., em=m.ramp(h, (.06, '#02104a'), (.34, '#0a48d0'), (.62, '#28b0ff'), (.95, '#e8fdff')), ek=.30 + h * h * 2.2, rim='#6fdcff', rimk=.8, rimp=3.)
    ks = [(.88, -.02), (.66, -.13), (.30, -.20)]; idx = np.linspace(0, n, 14, endpoint=False).astype(int); V = [[(O[i][0] * s, bend(O[i][0] * s, O[i][1] * s) + y, O[i][1] * s) for i in idx] for s, y in ks]; N = len(idx); P = sum(V, []) + [(0, -.235, 0)]
    F = [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(2) for i in range(N)] + [(2 * N + i, 2 * N + (i + 1) % N, 3 * N) for i in range(N)]
    o = mesh(P, F, m, smooth=False); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.triangulate(b, faces=b.faces); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); mods(o, .008, 2)
    lathe([(0, 0)] and [(x, y) for x, y in [(1.0, 0), (.88, 0)]], dk) if 0 else None
    # камень в середине
    gm = Mat(); gg = gm.val('g', 1); sd = X(gm, gm.node('ShaderNodeAttribute', attribute_name='shade').outputs['Fac']); gm.pbr('#1060e0', 0, .03, 1., em=gm.ramp(sd, (.1, '#0a60ff'), (.5, '#30c0ff'), (.9, '#f0ffff')), ek=gg * (.8 + sd * 1.6)); s = [(0, .30), (.20, .07), (.13, -.20), (0, -.32), (-.13, -.20), (-.20, .07)]; q = crystal(s[::-1], .10, gm, 5); q.location = (0, -.215, .02); q2 = extrude([(a * 1.32, c * 1.26) for a, c in s], .10, ch, .03, 3); q2.location = (0, -.205, .02)
    glint((-.76, -.05, .72), .10, 1.5); glint((.74, 0, .70), .42, 1.2); glint((0, -.12, -.98), .72, 1.1); glint((.05, -.36, .2), .9, 1.)
    Sp = Sparks(14, lambda i, u: (cos(i * 2.4) * (.85 + .1 * u), .1 + .3 * sin(i), sin(i * 2.4) * .8 + .25 * u), '#bff4ff', .015, 5)
    def pose(t): w = -1.5 + 3.0 * ((t * 1.0) % 1); m.put(w=w); ln.put(g=.8 + .5 * sin(TAU * t)); gm.put(g=.7 + 1.0 * pulse(t, .5, .12)); Sp.pose(t)
    return pose
