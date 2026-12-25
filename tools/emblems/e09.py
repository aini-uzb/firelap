# 9 Фантом: призрачный череп в бирюзовом огне, глаза горят, низ тает в туман. Череп: Ruslan Gadzhiev, CC BY (docs/credits.md)
from lib import *
import os
A, FPS, ELEV, BEST, ROT = '#19f0c0', 15, 4, 3, 18
def build():
    studio('#19f0c0', '#3a6bff', key=3.5, rim=26, fill=1.5)
    z = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', 'skull.npz')); N = empty(); N.rotation_euler = (math.radians(-3), 0, 0); m = Mat(); p = m.obj(); u = m.val('u'); X_, Y_, Z_ = m.xyz(p); f = m.face(); n = scroll(m, p * (1., 1., .5), u, 1.2, 3., 4., .8); l = m.lit((-.5, -.6, .7)) * .5 + .5; ao = m.step(.18, .80, m.occ()); h = (l * l * .46 + f ** 2. * .46 + (n - .5) * .30 + .06) * (ao * .92 + .08)
    o = m.pbr(m.mixc(ao, '#000202', '#06403a'), 0., .20, ao * .7, em=m.ramp(h, (.05, '#000e14'), (.30, '#00584f'), (.60, '#12e0b4'), (.95, '#eafffa')), ek=(.40 + h * 1.6) * ao, spec=ao * .5, link=False); a = m.step(-.98, -.42, Z_ + (n - .5) * .9); q = m.node('ShaderNodeBsdfTransparent'); x = m.node('ShaderNodeMixShader'); m.set(x.inputs[0], a * (1. - ao * (.26 - f * .24))); m.t.links.new(q.outputs[0], x.inputs[1]); m.t.links.new(o, x.inputs[2]); m.sh(x.outputs[0]); sk = part(z, 'a', m); sk.parent = N; V = np.empty(len(sk.data.vertices) * 3, 'f'); sk.data.vertices.foreach_get('co', V); V = V.reshape(-1, 3); q = np.maximum(V[:, 2] - .28, 0); V[:, 2] -= q * .24; V[:, 0] *= 1 + .10 * np.clip((.15 - V[:, 2]) * 2, 0, 1) * np.clip((V[:, 2] + .7) * 3, 0, 1); move(sk, V)
    CO = ('#003a60', '#00a098', '#20ffc8', '#e8fff8'); up = lambda e, l, d=(0, .25, 1): (setattr(e, 'location', l), setattr(e, 'rotation_mode', 'QUATERNION'), setattr(e, 'rotation_quaternion', Vector(d).to_track_quat('-Z', 'Y')))
    F = [Fire(2.35, .66, CO, 26., 1.8, N, 2, 0., 1.30, .8, 2.0, core=1.), Fire(1.25, .15, CO, 60., 5., N, 2, .3, 1.4, .8, 1.5), Fire(1.25, .15, CO, 60., 5., N, 2, .8, 1.4, .8, 1.5)]; up(F[0].e, (0, .30, -.80), (0, .30, 1)); up(F[1].e, (.24, -.42, .05), (.35, .15, 1)); up(F[2].e, (-.24, -.42, .05), (-.35, .15, 1))
    ey = Mat(); eg = ey.val('g', 1); q = 1. - ey.face(); ey.fx(ey.ramp(q, (.1, '#00d8a0'), (.6, '#a0ffe0'), (.95, '#ffffff')), eg * 5., 1.); EY = [ball(.075, ey, p=(s * .235, -.50, .06), sub=3) for s in (1, -1)]
    for e, a in zip(EY, (24, -24)): e.parent = N; e.rotation_euler = (0, math.radians(-a), 0); e.scale = (1.25, .6, .50); e.visible_diffuse = e.visible_glossy = False
    L = [light((s * .235, -.56, .06), '#40ffd0', .5, .04) for s in (1, -1)]
    for l_ in L: l_.parent = N
    Sp = Sparks(28, lambda i, u: (cos(i * 2.4 + 1.2 * u) * (.55 + .3 * abs(sin(i * 1.7))), sin(i * 2.4) * .5, -.95 + 2.1 * u), '#b0ffec', .015, 6, seed=5)
    glint((.235, -.60, .07), .1, 1.8, col=(.8, 1, .95), ob=N); glint((-.235, -.60, .07), .14, 1.6, col=(.8, 1, .95), ob=N); glint((-.25, -.55, .75), .6, 1.1, ob=N)
    def pose(t):
        b = pulse(t, .12, .10); ey.put(g=.7 + .7 * b); m.put(u=t); Sp.pose(t); [f.pose(t, 1 + .5 * b) for f in F]; N.location = (0, 0, .03 * sin(TAU * t))
        for l_ in L: l_.data.energy = .35 + .6 * b
    return pose
