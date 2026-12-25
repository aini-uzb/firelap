# 7 Гроза: объёмная туча, внутри вспышки, вниз бьют молнии
from lib import *
import openvdb, tempfile, os
A, FPS, ELEV, BEST, ROT = '#8a6bff', 16, 4, 1, 12
def vnoise(n, k, seed):
    'гладкий шум на сетке'
    r = np.random.default_rng(seed).random([int(np.ceil(a / k)) + 3 for a in n]).astype('f')
    for ax in range(3): p = np.arange(n[ax]) / k; i = p.astype(int); u = (p - i); u = (u * u * (3 - 2 * u)).astype('f').reshape([-1 if j == ax else 1 for j in range(3)]); r = np.take(r, i, ax) * (1 - u) + np.take(r, i + 1, ax) * u
    return r
def build():
    world([((-.5, -.5, 1), .7, .4, '#f0e8ff', 11), ((-1, .3, .3), .4, 1., '#9a5bff', 16), ((1, .3, .3), .4, 1., '#3f8bff', 18), ((.1, .7, 1), .9, .4, '#e8e0ff', 20), ((0, -.5, -1), .8, .6, '#5a1fff', 1.2)])
    g = G((-1.12, -.62, -.22), (1.12, .62, .88), .016); B = [(-.62, 0, .12, .34), (-.28, .05, .34, .40), (.14, 0, .44, .44), (.52, .03, .24, .36), (.80, 0, .06, .25), (-.88, 0, .02, .20), (0, -.16, .10, .36), (.36, -.20, .06, .30), (-.40, -.18, .04, .30), (-.05, .1, .60, .25)]; d = None
    for a, b, c, r in B: q = g.ball((a, b * 1.2, c), r); d = q if d is None else smin(d, q, .06)
    d = smax(d, -(g.z + .13), .10); n = g.n; N = vnoise(n, 13, 1) * .55 + vnoise(n, 6, 2) * .28 + vnoise(n, 3, 3) * .17; d = d + (N - .5) * .42; D = np.clip(-d / .025, 0, 1).astype('f')
    v = openvdb.FloatGrid(); v.copyFromArray(D); v.transform = openvdb.createLinearTransform([[g.h, 0, 0, 0], [0, g.h, 0, 0], [0, 0, g.h, 0], [*map(float, g.lo), 1]]); v.name = 'density'; f = os.path.join(tempfile.gettempdir(), 'pk_cloud.vdb'); openvdb.write(f, grids=[v])
    vo = bpy.data.volumes.new('cloud'); vo.filepath = f; o = add(bpy.data.objects.new('cloud', vo)); m = Mat(); p = m.node('ShaderNodeVolumePrincipled'); p.inputs['Color'].default_value = (*rgb('#c4b6ff'), 1); p.inputs['Density'].default_value = 24; p.inputs['Anisotropy'].default_value = .25; m.t.links.new(p.outputs[0], m.out.inputs[1]); vo.materials.append(m.mat)
    sc = bpy.context.scene.cycles; sc.volume_bounces = 1; sc.volume_biased = True; sc.volume_step_rate = 3.; sc.volume_max_steps = 128
    F = [light(q, c, 0, .06) for q, c in (((-.45, -.22, .12), '#9a7bff'), ((.10, -.25, .34), '#c0a8ff'), ((.55, -.22, .14), '#5f8bff'))]
    # молнии: ломаные гранёные клинья, а не нитки
    def bolt(P, w, m):
        P = np.array(P, float); T = np.gradient(P, axis=0); N = np.stack([T[:, 1], -T[:, 0]], -1); N /= np.linalg.norm(N, axis=1)[:, None]; W = w * np.array([1, .95, .8, .62, .4, .04][:len(P)])[:, None]; L, R = P + N * W, P - N * W; k = len(P); V = [(a, 0, b) for a, b in L] + [(a, 0, b) for a, b in R] + [(a, -.07 * s, b) for (a, b), s in zip(P, W[:, 0] / w)] + [(a, .07 * s, b) for (a, b), s in zip(P, W[:, 0] / w)]
        F_ = sum([[(i, i + 1, 2 * k + i + 1, 2 * k + i), (2 * k + i, 2 * k + i + 1, k + i + 1, k + i), (i + 1, i, 3 * k + i, 3 * k + i + 1), (3 * k + i + 1, 3 * k + i, k + i, k + i + 1)] for i in range(k - 1)], []); q = mesh(V, F_, m, smooth=False); q.visible_shadow = False; return q
    S = [([(.06, .10), (-.10, -.18), (.08, -.26), (-.10, -.58), (.03, -.64), (-.12, -1.10)], .110, -.12), ([(-.46, .02), (-.56, -.20), (-.42, -.27), (-.54, -.50), (-.47, -.55), (-.60, -.86)], .080, -.04), ([(.50, .02), (.44, -.18), (.58, -.26), (.48, -.50), (.57, -.55), (.46, -.88)], .085, -.06)]; BO = []
    for P, w, y in S: bm = Mat(); bg = bm.val('g', 1); bl_ = bm.lit((-.6, -.6, .5)); bm.fx(bm.ramp(bl_ * .5 + .5, (.1, '#5a2cff'), (.55, '#a08aff'), (.95, '#ffffff')), .4 + bg * 3.2, bm.math('MINIMUM', .25 + bg * 1.5, 1.)); o = bolt(P, w, bm); o.location = (0, y, 0); BO.append((o, bm))
    arcs = [Arc('#7f6bff', .014, 7, 30, .035, 12, seed=i) for i in range(3)]
    glint((.08, -.18, -.26), .06, 1.3); glint((-.12, -.14, -1.08), .1, 1.5, col=(.9, .88, 1)); glint((.46, -.18, -.86), .62, 1.2, col=(.9, .88, 1))
    Sp = Sparks(14, lambda i, u: (-.8 + 1.6 * ((i * .618) % 1), -.3 + .2 * sin(i), -.25 - .75 * u), '#c8c0ff', .014, 5, cyc=2)
    def pose(t):
        a, b, c = max(pulse(t, .06, .06), pulse(t, .17, .035) * .8), max(pulse(t, .40, .05), pulse(t, .50, .03) * .7), max(pulse(t, .66, .06), pulse(t, .78, .035) * .8)
        F[1].data.energy = 1.5 + 90 * a; F[0].data.energy = 1.5 + 70 * b; F[2].data.energy = 1.5 + 75 * c; [q.put(g=max(k, h)) for (o, q), k, h in zip(BO, (a, b, c), (.5, .30, .30))]; Sp.pose(t)
        for i, (q, w) in enumerate(zip(arcs, (a, b, c))): P, _, y = S[i]; q.pose(t, [(x + .10 * sin(3 * j + i), y - .05, z) for j, (x, z) in enumerate(P)], 1., .3 + .7 * w)
    return pose
