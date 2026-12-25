# 4 Мина: тёмный шар с шипами, раскалённые трещины, красный глаз мигает
from lib import *
A, FPS, ELEV, BEST = '#ff3b2e', 18, 14, 3
def build():
    world([((-.55, -.75, .8), .45, .26, '#fff4ee', 9), ((-1, .3, .15), .22, 1.1, '#ffb8a0', 11), ((1, .3, .1), .24, 1.2, '#ff3a5a', 13), ((.15, .75, .75), .9, .12, '#ffe0d8', 5), ((0, -.35, -1), .8, .5, '#ff3a1a', .9), ((.75, -.75, .1), .07, .6, '#ffffff', 6)])
    m = Mat(); p = m.obj(); g = m.val('g', 1); q = p + m.vec(m.noise(p, 3, 2), m.noise(p + (4., 1, 2), 3, 2), m.noise(p + (1., 7, 3), 3, 2)) * .22; d = m.voro(q, 2.1, 'DISTANCE_TO_EDGE'); c = m.step(.085, .012, d)
    m.pbr('#150b12', .8, .3, 1., em=m.ramp(d * 12., (0, '#ffd23a'), (.35, '#ff5a08'), (.9, '#ff1008')), ek=c * g * 3.2, normal=m.bump(m.step(0, .1, d), .9, .07), rim='#ff2a48', rimk=.22, rimp=3.5)
    ball(.66, m)
    ch = Mat().pbr('#dcdce6', 1., .15); dk = Mat().pbr('#1c1a22', .95, .24, 1.); hot = Mat(); hg = hot.val('g', 1); hot.fx('#ff3208', hg * 2.2, 1.)
    D = [(0, 0, 1), (0, 0, -1)] + [(cos(a) * .94, sin(a) * .94, .30) for a in [TAU * (i + .5) / 6 - pi / 2 for i in range(6)]] + [(cos(a) * .80, sin(a) * .80, -.60) for a in [TAU * (i + .5) / 5 - pi / 2 for i in range(5)]] + [(cos(a) * .66, sin(a) * .66, .75) for a in [TAU * (i + .5) / 4 + pi / 4 for i in range(4)]]
    for v in D:
        v = Vector(v).normalized(); R = v.to_track_quat('Z', 'Y'); r = torus(.135, .016, hot, 32, 8)
        for o in (lathe([(0, .60), (.17, .60), (.185, .64), (.17, .70), (.13, .715), (0, .715)], dk, 32), lathe([(.112, .70), (.095, .78), (.04, .99), (.014, 1.05), (0, 1.055)], ch, 24), r): o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = R
        r.location = v * .722
    eye = Vector((0, -1, .02)).normalized(); R = eye.to_track_quat('Z', 'Y'); em = Mat(); eg = em.val('g', 1); f = 1. - em.face(); em.pbr('#40000a', 0, .05, 1., em=em.ramp(f, (.25, '#c80008'), (.60, '#ff1a08'), (.84, '#ff7a14'), (1, '#ffe08a')), ek=eg * 2.8)
    for o in (lathe([(.30, .56), (.32, .66), (.295, .71), (.24, .715), (.215, .68), (.20, .60)], ch, 64), lathe([(.215, .60), (.21, .67), (.17, .72), (.09, .755), (0, .765)], em, 48)): o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = R
    L = light((0, -1.6, .1), '#ff3020', 60, .2)
    glint((-.42, -.42, 1.0), .12, 1.1); glint((.62, -.80, .28), .62, .9); glint((-.3, -.45, .42), .85, .8, col=(1, .85, .8))
    Sp = Sparks(14, lambda i, u: (lambda a, z, r: (cos(a) * r, sin(a) * r, z))(i * 2.4, -.5 + 1.5 * u + .2 * sin(i), .78 + .12 * sin(6 * u + i)), '#ffb050', .016, 5)
    def pose(t):
        b = max(pulse(t, .10, .07), pulse(t, .30, .07), pulse(t, .75, .05) * .5); m.put(g=.6 + .6 * b + .15 * sin(TAU * 2 * t)); hot.put(g=.3 + 1. * b); em.put(g=.3 + 1.3 * b); L.data.energy = 1.5 + 13 * b; Sp.pose(t)
    return pose
