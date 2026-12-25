# 11 Рой: шесть маленьких лаймовых ракет строем, у каждой огонёк
from lib import *
from e00 import missile, missile_mats
A, FPS, ELEV, BEST, ROT = '#9cf01f', 20, 8, 2, 14
def build():
    studio('#9cf01f', '#19e0a0', key=9, rim=18, fill=2, front=1.4)
    N = empty(); N.rotation_euler = (0, math.radians(26), 0); M = []; mt = missile_mats('#8cf000', '#2a8a00', '#e8ff70')
    for i, (x, z, y) in enumerate([(0, .72, -.1), (-.46, .16, 0), (.46, .16, 0), (-.92, -.40, .05), (0, -.36, -.2), (.92, -.40, .05)]):
        o = empty(N); s = empty(o); s.scale = (.54, .54, .50); missile(s, *mt[:4]); f = Flame(.38, .095, ('#2a9a00', '#7af000', '#d8ff50', '#ffffff'), 2.6, o, 20, 3, .08, i * .37); f.e.location = (0, 0, -.30); M.append((o, s, f, x, y, z, i))
    Sp = Sparks(24, lambda i, u: ([-.8, -.4, 0, 0, .4, .8][i % 6] + .06 * sin(i * 2.4), 0, [-.8, -.34, .12, -.76, -.34, -.8][i % 6] - .30 * u), '#d8ff80', .013, 6, cyc=2, parent=N)
    glint((0, -.1, 1.08), .08, 1.3, ob=N); glint((-.80, 0, .15), .4, 1.1, ob=N); glint((.42, 0, .55), .7, 1.2, ob=N)
    def pose(t):
        for o, s, f, x, y, z, i in M: w = TAU * t + i * 1.1; o.location = (x + .025 * sin(w), y, z + .045 * sin(w + 1.3)); s.rotation_euler = (0, 0, TAU / 4 * t + i); f.pose(t)
        mt[4].put(g=.8 + .4 * sin(TAU * 3 * t)); Sp.pose(t)
    return pose

