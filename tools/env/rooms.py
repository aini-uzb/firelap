"""Комнаты и витрины за окнами города: 16 интерьеров и 16 передних слоёв (товар у стекла, шторы) рисует Blender.
Всё собрано здесь из простых фигур, чужих моделей и картинок нет.
Запуск: blender -b --factory-startup -P tools/env/rooms.py -- папка [что рисовать: r0,f3 или all] [проб]
Дальше: python tools/env/atlas.py папка  складывает game/assets/rooms.webp и front.webp
Камера стоит перед открытой стеной ровно в середине, проём занимает весь кадр: шейдер (game/facade.js) разворачивает картинку обратно в коробку."""
import bpy, sys, math, random, os
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
OUT, WHAT, SPP = a[0], (a[1] if len(a) > 1 else 'all'), int(a[2] if len(a) > 2 else 48)
R = random.Random(5)
M = {}


def srgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return tuple(x / 12.92 if x < .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def mat(h, rough=.7, metal=0., emit=0., alpha=1., bump=None, clear=0.):
    k = (h, rough, metal, emit, alpha, bump, clear)
    if k in M: return M[k]
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = (*srgb(h), 1)
    b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = emit
    if clear: b.inputs['Coat Weight'].default_value = clear
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    if bump:  # дерево, ткань, кирпич: простой узор без картинок
        N, L = m.node_tree.nodes, m.node_tree.links; tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); L.new(tc.outputs['Object'], mp.inputs['Vector'])
        if bump == 'wood' or bump == 'floor':
            mp.inputs['Scale'].default_value = (1, 9, 9) if bump == 'wood' else (6, .7, 1); t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 3; t.inputs['Detail'].default_value = 6; f = t.outputs['Fac']; k0, k1 = .55, 1.25
        elif bump == 'brick':
            mp.inputs['Rotation'].default_value = (math.pi / 2, 0, 0); t = N.new('ShaderNodeTexBrick'); t.inputs['Scale'].default_value = 5; t.inputs['Color1'].default_value = (.7, .7, .7, 1); t.inputs['Color2'].default_value = (1, 1, 1, 1); t.inputs['Mortar'].default_value = (.35, .35, .35, 1); t.inputs['Mortar Size'].default_value = .012; f = t.outputs['Color']; k0, k1 = 0, 1.2
        elif bump == 'tile':
            t = N.new('ShaderNodeTexBrick'); t.offset = 0; t.inputs['Scale'].default_value = 2.6; t.inputs['Row Height'].default_value = .5; t.inputs['Color1'].default_value = (.85, .85, .85, 1); t.inputs['Color2'].default_value = (1, 1, 1, 1); t.inputs['Mortar'].default_value = (.45, .45, .45, 1); t.inputs['Mortar Size'].default_value = .01; f = t.outputs['Color']; k0, k1 = 0, 1.1
        else:
            t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 7; f = t.outputs['Fac']; k0, k1 = .7, 1.2
        L.new(mp.outputs['Vector'], t.inputs['Vector']); mr = N.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = k0; mr.inputs['To Max'].default_value = k1; L.new(f, mr.inputs['Value'])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1; mx.inputs[6].default_value = c; L.new(mr.outputs['Result'], mx.inputs[7]); L.new(mx.outputs[2], b.inputs['Base Color'])
    M[k] = m
    return m


def mesh(V, F, m, smooth=False):
    me = bpy.data.meshes.new('o'); me.from_pydata([tuple(v) for v in V], [], F); me.materials.append(m if not isinstance(m, int) else mat(m))
    if smooth:
        for p in me.polygons: p.use_smooth = True
    me.validate(); me.update(); o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o)
    return o


def box(x0, x1, y0, y1, z0, z1, m, rz=0):
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; c, s = math.cos(rz), math.sin(rz)
    P = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    if rz: P = [(cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c, z) for x, y, z in P]
    return mesh(P, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], m)


def lathe(x, y, z, prof, m, n=16, ax=(0, 0, 1), sx=1, sy=1):
    V, F = [], []
    for r, h in prof:
        for k in range(n): t = k / n * math.tau; V.append(Vector((r * math.cos(t) * sx, r * math.sin(t) * sy, h)))
    q = Vector((0, 0, 1)).rotation_difference(Vector(ax)); V = [q @ v + Vector((x, y, z)) for v in V]
    for j in range(len(prof) - 1):
        for k in range(n): F.append((j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k))
    F += [tuple(range(n - 1, -1, -1)), tuple(range((len(prof) - 1) * n, len(prof) * n))]
    return mesh(V, F, m, True)


def cyl(x, y, z0, z1, r, m, n=16): return lathe(x, y, 0, [(r, z0), (r, z1)], m, n)


def rod(p, q, r, m, n=8):
    d = Vector(q) - Vector(p); return lathe(*p, [(r, 0), (r, d.length)], m, n, d.normalized())


def ball(x, y, z, r, m, sx=1, sy=1, sz=1, n=14):
    P = [(max(.001, r * math.sin(i / 9 * math.pi)), -r * sz * math.cos(i / 9 * math.pi)) for i in range(10)]
    return lathe(x, y, z, P, m, n, sx=sx, sy=sy)


def area(x, y, z, sx, sy, W, col=(1, .86, .68), rot=(0, 0, 0)):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.color = sx, sy, W, col; o = bpy.data.objects.new('l', l); o.location = (x, y, z); o.rotation_euler = rot; bpy.context.scene.collection.objects.link(o); o.visible_camera = False
    return o


def spot(x, y, z, W, col=(1, .84, .62), r=.05):
    l = bpy.data.lights.new('l', 'POINT'); l.energy, l.color, l.shadow_soft_size = W, col, r; o = bpy.data.objects.new('l', l); o.location = (x, y, z); bpy.context.scene.collection.objects.link(o)


# ---------- мебель и товар
WOOD, OAK, DARK, WHITE, STEEL, BLACK = 0x8a5a34, 0xb98a56, 0x3a2719, 0xe9e5dc, 0xb7bcc0, 0x1c1d20
BR = [0xb3261e, 0x1f5b99, 0x2f7a4b, 0xd99a1e, 0xe8e2d4, 0x5b2f6b, 0xd8622a, 0x23766f, 0xc7a27a, 0x2b2d33, 0xd06a86, 0x8fae3f]


def room(w, h, d, wall, floor, ceil=0xe6e1d6, back=None, fb='floor', wb=None, skirt=WHITE):
    t = .1
    box(-w / 2 - t, w / 2 + t, -.02, d + t, -t, 0, mat(floor, .45, bump=fb)); box(-w / 2 - t, w / 2 + t, -.02, d + t, h, h + t, mat(ceil, .9))
    for s in (-1, 1): box(*sorted((s * w / 2, s * (w / 2 + t))), -.02, d + t, 0, h, mat(wall, .85, bump=wb))
    box(-w / 2 - t, w / 2 + t, d, d + t, 0, h, mat(back or wall, .85, bump=wb))
    if skirt:
        box(-w / 2, w / 2, d - .02, d, 0, .1, mat(skirt))
        for s in (-1, 1): box(*sorted((s * w / 2, s * (w / 2 - .02))), 0, d, 0, .1, mat(skirt))


def bottle(x, y, z, k=1., c=None):
    c = c if c is not None else R.choice([0x23452c, 0x5a3515, 0x7a1f1a, 0xc9a23a, 0x2f5f7a, 0xd8d2c2]); lathe(x, y, z, [(.036 * k, 0), (.038 * k, .02), (.038 * k, .17 * k), (.013 * k, .23 * k), (.013 * k, .3 * k)], mat(c, .15, clear=.5), 9); box(x - .03 * k, x + .03 * k, y - .041 * k, y - .036 * k, z + .05 * k, z + .13 * k, mat(R.choice([0xe9e2cf, 0xd8b45a, 0x1d1d1d])))


def books(x0, x1, y, z, h, dep=.2, pal=None):
    x = x0
    while x < x1 - .03:
        t = R.uniform(.018, .05); k = R.uniform(.66, .95) * h
        if R.random() < .07: x += R.uniform(.05, .16); continue
        box(x, min(x + t, x1), y - dep * R.uniform(.82, 1), y, z, z + k, mat(R.choice(pal or BR), .6)); x += t + .002


def items(x0, x1, y, z, h, dep=.25, kind='mix'):
    x = x0; PL_ = R.sample([0xa8372c, 0x2c5a86, 0x3f7a52, 0xc9973a, 0xe4ddcc, 0x5a3a55, 0xb8653a, 0x3a6e6a, 0xb99a78, 0x33363c, 0x8a5a34, 0xd8d2c2], 4)
    while x < x1 - .08:
        c, w, n, k = R.choice(PL_), R.uniform(.07, .16), R.randint(2, 5), R.uniform(.55, .92) * h; b = R.random()
        for _ in range(n):
            if x + w > x1: break
            if kind == 'jar' or (kind == 'mix' and b < .3): lathe(x + w / 2, y - dep / 2, z, [(w * .42, 0), (w * .44, k * .7), (w * .3, k * .82), (w * .3, k * .9)], mat(c, .3, clear=.4), 10); box(x + w * .2, x + w * .8, y - dep / 2 - w * .47, y - dep / 2 - w * .44, z + k * .2, z + k * .5, mat(WHITE))
            elif kind == 'bottle': bottle(x + w / 2, y - dep / 2, z, k / .3)
            else: box(x, x + w * .94, y - dep, y - .02, z, z + k, mat(c, .5)); box(x + w * .12, x + w * .82, y - dep - .004, y - dep, z + k * .3, z + k * .62, mat(R.choice([WHITE, 0xf2d24a, BLACK])))
            x += w
        x += R.uniform(.01, .06)


def turn(S, side):
    T = Matrix(((0, side, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    for o in list(bpy.context.scene.collection.objects)[S:]: o.matrix_world = T @ o.matrix_world


def shelf(x0, x1, y, z0, z1, n, dep=.32, frame=OAK, fill='mix', side=None, pal=None):
    """стеллаж у задней стены; side: -1 или 1 — у боковой, тогда x0,x1 это глубина, y это x стены"""
    S = len(bpy.context.scene.collection.objects)
    f = mat(frame, .55, bump='wood'); hh = (z1 - z0) / n; box(x0, x1, y - .02, y, z0, z1, mat(frame, .8))
    for q in range(n + 1): box(x0, x1, y - dep, y, z0 + q * hh - .015, z0 + q * hh + .015, f)
    for q in range(max(2, round((x1 - x0) / 1.1) + 1)): xx = x0 + (x1 - x0) * q / (max(2, round((x1 - x0) / 1.1) + 1) - 1); box(xx - .015, xx + .015, y - dep, y, z0, z1, f)
    for q in range(n):
        z = z0 + q * hh + .016
        if fill == 'book': books(x0 + .03, x1 - .03, y - .03, z, hh - .06, dep * .8, pal)
        elif fill == 'cloth':
            x = x0 + .06
            while x < x1 - .3:
                c = R.choice(pal or BR)
                for j in range(R.randint(2, 5)): box(x, x + .28, y - dep + .02, y - .04, z + j * .045, z + j * .045 + .04, mat(c, .9))
                x += .34
        elif fill == 'shoe':
            x = x0 + .1
            while x < x1 - .25: shoe(x + .1, y - dep * .6, z, R.choice(pal or [0x1b1b1d, 0x7a4a28, 0xe8e4da, 0xb3261e, 0x23406b])); x += .3
        else: items(x0 + .03, x1 - .03, y - .03, z, hh - .06, dep * .85, fill)
    if side:
        turn(S, side)


def shoe(x, y, z, c):
    for s in (-.05, .05): ball(x + s, y, z + .035, .045, mat(c, .4, clear=.3), 1, 2.4, .8, 10); ball(x + s, y + .05, z + .07, .04, mat(c, .4), 1, 1.2, 1, 8)


def rail(x0, x1, y, h=1.55, pal=None, side=None):
    S = len(bpy.context.scene.collection.objects); m = mat(0x2a2b2e, .35, .8); rod((x0, y, h), (x1, y, h), .014, m)
    for x in (x0, x1): rod((x, y, 0), (x, y, h), .014, m); rod((x, y - .22, .02), (x, y + .22, .02), .014, m)
    x = x0 + .07
    while x < x1 - .06:
        c = R.choice(pal or BR); L = R.uniform(.62, 1.0)
        for _ in range(R.randint(2, 5)):
            if x > x1 - .06: break
            t = R.uniform(-.06, .06); V = [(x - .018, y - .2, h - .1), (x + .018, y - .2, h - .1), (x + .02, y + .2, h - .1), (x - .02, y + .2, h - .1), (x - .025, y - .23 + t, h - L), (x + .025, y - .23 + t, h - L), (x + .025, y + .23 + t, h - L), (x - .025, y + .23 + t, h - L), (x, y, h)]
            mesh(V, [(4, 5, 1, 0), (5, 6, 2, 1), (6, 7, 3, 2), (7, 4, 0, 3), (0, 1, 8), (1, 2, 8), (2, 3, 8), (3, 0, 8), (7, 6, 5, 4)], mat(c, .9)); x += R.uniform(.045, .07)
        x += .03
    if side:
        turn(S, side)


def lamp(x, y, z, h, c=0x1c1d20, r=.16, W=14):
    rod((x, y, z + .1), (x, y, h), .006, mat(BLACK)); lathe(x, y, z, [(r, 0), (r * .85, .07), (r * .25, .16), (.02, .2)], mat(c, .4), 18); ball(x, y, z - .005, .05, mat(0xffe0a8, emit=9)); spot(x, y, z - .08, W)


def table(x, y, r=.36, h=.74, c=OAK):
    cyl(x, y, h - .03, h, r, mat(c, .4, bump='wood'), 24); cyl(x, y, .02, h, .03, mat(BLACK, .4, .7)); cyl(x, y, 0, .025, r * .6, mat(BLACK, .4, .7), 20)


def chair(x, y, a, c=DARK, s=.42):
    V = []; m = mat(c, .5); S = len(bpy.context.scene.collection.objects); box(-s / 2, s / 2, -s / 2, s / 2, .43, .47, m)
    for i in (-1, 1):
        for j in (-1, 1): rod((i * s * .44, j * s * .44, 0), (i * s * .4, j * s * .4, .44), .014, mat(BLACK, .4))
    box(-s / 2, s / 2, s / 2 - .03, s / 2, .6, .88, m)
    for i in (-1, 1): rod((i * s * .4, s / 2 - .015, .45), (i * s * .4, s / 2 - .015, .88), .012, mat(BLACK, .4))
    T = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z')
    for o in list(bpy.context.scene.collection.objects)[S:]: o.matrix_world = T @ o.matrix_world


def cup(x, y, z): lathe(x, y, z, [(.02, 0), (.038, .02), (.042, .07), (.036, .07), (.03, .02)], mat(WHITE, .3), 12); cyl(x, y, z - .004, z, .06, mat(WHITE, .3))


def pic(x0, x1, y, z0, z1, c, fr=BLACK, side=0):
    f = .03
    if side:
        X = side * y; q = sorted((X, X - side * .03)); box(*q, x0 - f, x1 + f, z0 - f, z1 + f, mat(fr)); q = sorted((X - side * .03, X - side * .035)); box(*q, x0, x1, z0, z1, mat(WHITE)); k = .18 * (x1 - x0); box(*sorted((X - side * .035, X - side * .04)), x0 + k, x1 - k * 1.4, z0 + k * .8, z1 - k, mat(c)); return
    box(x0 - f, x1 + f, y - .03, y, z0 - f, z1 + f, mat(fr)); box(x0, x1, y - .035, y - .03, z0, z1, mat(WHITE)); k = .14 * (x1 - x0); box(x0 + k, x1 - k * 1.5, y - .04, y - .035, z0 + k, z1 - k * .8, mat(c)); ball((x0 + x1) / 2 + k, y - .036, (z0 + z1) / 2, (z1 - z0) * .17, mat(R.choice(BR)), 1, .05)


def plant(x, y, z, h=1.1, pot=0xc9bfae, r=.16):
    lathe(x, y, z, [(r * .7, 0), (r, r * 1.6), (r * .86, r * 1.6)], mat(pot, .6), 16)
    for q in range(int(26 * h) + 10):
        t, k, L = R.uniform(0, math.tau), R.uniform(.2, 1), R.uniform(.35, 1) * h; p = Vector((x, y, z + r * 1.5)); e = p + Vector((math.cos(t) * k * h * .42, math.sin(t) * k * h * .42, L)); s = Vector((-math.sin(t), math.cos(t), 0)) * h * .07; md = (p + e) / 2 + Vector((0, 0, h * .12)); mesh([p, md - s, e, md + s], [(0, 1, 2, 3)], mat(R.choice([0x2f5d2a, 0x3f7a34, 0x55913f, 0x24491f]), .6))


def flowers(x, y, z, c, n=9, h=.42, r=.11):
    lathe(x, y, z, [(r * .7, 0), (r, h * .55), (r * .9, h * .55)], mat(R.choice([0x9aa2a6, 0x5a6a72, 0x3b3f44]), .4, .5), 14)
    for q in range(n):
        t, k = R.uniform(0, math.tau), R.uniform(0, 1) ** .5 * r * 1.7; X, Y, Z = x + math.cos(t) * k, y + math.sin(t) * k, z + h + R.uniform(-.06, .1); rod((x + math.cos(t) * k * .4, y + math.sin(t) * k * .4, z + h * .5), (X, Y, Z), .006, mat(0x3f7a34)); ball(X, Y, Z, R.uniform(.032, .05), mat(c if R.random() < .8 else 0xf2e6d8, .7), n=8)
    for q in range(5): t = R.uniform(0, math.tau); p = Vector((x, y, z + h * .55)); e = p + Vector((math.cos(t) * r * 2, math.sin(t) * r * 2, h * .35)); s = Vector((-math.sin(t), math.cos(t), 0)) * .03; mesh([p, (p + e) / 2 - s, e, (p + e) / 2 + s], [(0, 1, 2, 3)], mat(0x3f7a34))


def body(x, y, z, c, c2, a=0, skin=0xd9d3c8, dress=False, coat=False, hat=None, pose=0):
    """манекен в одежде"""
    S = len(bpy.context.scene.collection.objects); s = mat(skin, .35, clear=.3); m, m2 = mat(c, .85), mat(c2, .85)
    lathe(0, 0, 0, [(.045, 1.40), (.05, 1.46), (.045, 1.52)], s, 12); ball(0, 0, 1.62, .1, s, .82, 1, 1.25)
    if hat is not None: lathe(0, 0, 0, [(.19, 1.68), (.2, 1.69), (.1, 1.7), (.095, 1.79), (.04, 1.81)], mat(hat, .8), 18)
    if dress: lathe(0, 0, 0, [(.27, .5), (.25, .62), (.16, .95), (.13, 1.05), (.165, 1.22), (.17, 1.36), (.06, 1.44)], m, 22, sy=.72)
    else: lathe(0, 0, 0, [(.18 if not coat else .24, .82 if not coat else .52), (.165 if not coat else .2, .95), (.15, 1.08), (.185, 1.25), (.19, 1.36), (.06, 1.45)], m, 20, sy=.66)
    for q in (-1, 1):
        if not dress: rod((q * .085, 0, .9), (q * .1, .02 * q * pose, .1), .068 if not coat else .06, m2, 12)
        else: rod((q * .07, 0, .56), (q * .08, 0, .1), .042, s, 10)
        ball(q * .1, -.04, .05, .055, mat(BLACK, .4), .9, 1.9, .8, 10); sh = Vector((q * .2, 0, 1.36)); el = sh + Vector((q * .08, .03, -.28)); hd = el + (Vector((-q * .02, -.12, -.24)) if not (pose and q > 0) else Vector((-.1, -.14, -.05))); rod(sh, el, .05, m if not dress else s, 10); rod(el, hd, .042, m if not dress else s, 10); ball(*hd, .042, s, n=8); ball(*sh, .055, m, n=10)
    cyl(0, 0, 0, .02, .17, mat(STEEL, .3, .8), 20); T = Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Z')
    for o in list(bpy.context.scene.collection.objects)[S:]: o.matrix_world = T @ o.matrix_world


def bike(x, y, z, c, a=0):
    S = len(bpy.context.scene.collection.objects); m, k = mat(c, .3, clear=.8), mat(BLACK, .5)
    for q in (-.52, .52):
        V, F = [], []
        for i in range(28):
            t = i / 28 * math.tau
            for j in range(6): u = j / 6 * math.tau; V.append((q + math.cos(t) * (.33 + .018 * math.cos(u)), .018 * math.sin(u), .34 + math.sin(t) * (.33 + .018 * math.cos(u))))
        for i in range(28):
            for j in range(6): F.append((i * 6 + j, ((i + 1) % 28) * 6 + j, ((i + 1) % 28) * 6 + (j + 1) % 6, i * 6 + (j + 1) % 6))
        mesh(V, F, k, True)
        for i in range(12): t = i / 12 * math.tau; rod((q, 0, .34), (q + math.cos(t) * .32, 0, .34 + math.sin(t) * .32), .0025, mat(STEEL, .3, .8), 4)
    A, B, D, E = (-.1, 0, .32), (-.2, 0, .78), (.36, 0, .8), (.52, 0, .34)
    for p, q in ((A, B), (B, D), (D, A), (A, (-.52, 0, .34)), (B, (-.52, 0, .34)), (D, E)): rod(p, q, .017, m, 8)
    rod(B, (-.23, 0, .9), .013, k); box(-.36, -.12, -.06, .06, .9, .94, k); rod(D, (.33, 0, .95), .013, k); rod((.33, -.24, .97), (.33, .24, .97), .012, k); T = Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Z')
    for o in list(bpy.context.scene.collection.objects)[S:]: o.matrix_world = T @ o.matrix_world


def screen(x0, x1, y, z0, z1, c, e=3.):
    box(x0, x1, y - .03, y, z0, z1, mat(BLACK, .3)); q = .02; box(x0 + q, x1 - q, y - .034, y - .03, z0 + q, z1 - q, mat(c, .3, emit=e)); w = x1 - x0; box(x0 + w * .15, x0 + w * .5, y - .036, y - .034, z0 + (z1 - z0) * .3, z0 + (z1 - z0) * .62, mat(0xf4f1e6, .3, emit=e)); box(x0 + w * .62, x0 + w * .86, y - .036, y - .034, z0 + (z1 - z0) * .2, z0 + (z1 - z0) * .74, mat(R.choice(BR), .3, emit=e))


def strips(w, d, h, n=3, W=95, col=(1, .9, .74), x=0):
    for k in range(n):
        y = d * (k + .5) / n
        for q in ((-w * .24, w * .24) if w > 4 else (0,)): box(q - .5, q + .5, y - .06, y + .06, h - .04, h - .005, mat(0xfff0d8, emit=7)); area(q + x, y, h - .06, 1, .2, W / n / (2 if w > 4 else 1), col)


def counter(x0, x1, y0, y1, h=1.05, c=OAK, top=0x4a4038): box(x0, x1, y0, y1, 0, h - .05, mat(c, .5, bump='wood')); box(x0 - .03, x1 + .03, y0 - .05, y1 + .03, h - .05, h, mat(top, .25))


def vitrine(x0, x1, y0, y1, h=1.25):
    box(x0, x1, y0, y1, 0, .35, mat(0x2b2d30, .5)); box(x0, x1, y1 - .03, y1, .35, h, mat(WHITE)); box(x0, x1, y0, y1, h - .02, h, mat(STEEL, .3, .7))
    for z in (.36, .68, .98):
        box(x0, x1, y0 + .03, y1, z - .012, z, mat(WHITE, .2)); x = x0 + .1
        while x < x1 - .1:
            k = R.random(); c = R.choice([0xc98a4a, 0xe0b06a, 0x8a4a28, 0xe8d8b8, 0xb8413a, 0x5a2f1c]); r = R.uniform(.05, .08)
            for yy in (y0 + .14, (y0 + y1) / 2 + .06): ball(x, yy, z + r * .5, r, mat(c, .6), 1.1, 1, .62, 10) if k < .55 else (cyl(x, yy, z, z + .07, r, mat(c, .6), 14), cyl(x, yy, z + .07, z + .085, r * .9, mat(R.choice([0xf3e6cf, 0xb8413a, 0x4a2414]), .5), 14))
            x += r * 2.5
    box(x0, x1, y0 + .02, y0 + .05, h - .04, h - .02, mat(0xfff0d8, emit=6)); area((x0 + x1) / 2, (y0 + y1) / 2, h - .05, x1 - x0, .3, 14)


# ---------- бутики: 5.2 x 3.1 x 6. Чёрный и белый мрамор, латунь, тёплый свет
SW_, SH_, SD_ = 5.2, 3.1, 6.
GOLD, NOIR, IVORY = 0xd8a24a, 0x17181b, 0xefe8da


def gold(r=.2): return mat(GOLD, r, 1.)


def marble(dark=True, k=1.):
    """камень с прожилками: шум изгибает полосы, от них остаётся тонкая линия"""
    key = ('marble', dark, k)
    if key in M: return M[key]
    m = bpy.data.materials.new('marble'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .1; b.inputs['Coat Weight'].default_value = .5
    tc = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.7 * k; n.inputs['Detail'].default_value = 9; n.inputs['Distortion'].default_value = 1.4; L.new(tc.outputs['Object'], n.inputs['Vector'])
    s = N.new('ShaderNodeMath'); s.operation = 'SUBTRACT'; s.inputs[1].default_value = .5; L.new(n.outputs['Fac'], s.inputs[0]); a_ = N.new('ShaderNodeMath'); a_.operation = 'ABSOLUTE'; L.new(s.outputs[0], a_.inputs[0])
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0; r.color_ramp.elements[1].position = .011; c0, c1 = ((.62, .5, .33, 1), (.012, .012, .014, 1)) if dark else ((.42, .38, .33, 1), (.82, .79, .73, 1)); r.color_ramp.elements[0].color = c0; r.color_ramp.elements[1].color = c1
    L.new(a_.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color']); M[key] = m
    return m


def lux(wall, floor='white', back=None, ceil=0x1c1a19, cove=1., d=None, w=None, h=None):
    """коробка бутика: мраморный пол, латунный плинтус, панели на стенах, световой карниз и точечные лампы"""
    w, h, d = w or SW_, h or SH_, d or SD_; t = .1
    box(-w / 2 - t, w / 2 + t, -.02, d + t, -t, 0, marble(floor == 'noir') if floor in ('noir', 'white') else mat(floor, .25, bump='floor', clear=.4)); box(-w / 2 - t, w / 2 + t, -.02, d + t, h, h + t, mat(ceil, .7))
    for s in (-1, 1):
        box(*sorted((s * w / 2, s * (w / 2 + t))), -.02, d + t, 0, h, mat(wall, .55)); box(*sorted((s * w / 2, s * (w / 2 - .02))), 0, d, 0, .09, gold()); box(*sorted((s * w / 2, s * (w / 2 - .07))), 0, d, h - .16, h - .13, gold(.3)); box(*sorted((s * w / 2, s * (w / 2 - .05))), 0, d, h - .12, h - .09, mat(0xffd9a0, emit=7 * cove))
        y = .35
        while y < d - .9: [box(*sorted((s * w / 2, s * (w / 2 - .012))), y + a_, y + b_, z0, z1, gold(.3)) for a_, b_, z0, z1 in ((0, .96, .3, .312), (0, .96, h - .42, h - .408), (0, .012, .3, h - .41), (.948, .96, .3, h - .41))]; y += 1.12
    B = back if not isinstance(back, int) else mat(back, .5); box(-w / 2 - t, w / 2 + t, d, d + t, 0, h, B or mat(wall, .55)); box(-w / 2, w / 2, d - .02, d, 0, .09, gold()); box(-w / 2, w / 2, d - .05, d, h - .12, h - .09, mat(0xffd9a0, emit=7 * cove))
    for y in [d * (k + .5) / 4 for k in range(4)]:
        for x in (-w * .3, 0, w * .3): cyl(x, y, h - .012, h - .002, .05, gold(.3), 14); cyl(x, y, h - .016, h - .012, .036, mat(0xfff0d0, emit=16), 12)
        area(0, y, h - .05, w * .8, .2, 62 * cove, (1, .88, .7))


def put(S, x, y, z, a):
    T = Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Z')
    for o in list(bpy.context.scene.collection.objects)[S:]: o.matrix_world = T @ o.matrix_world


def cnt(): return len(bpy.context.scene.collection.objects)


def sofa(x, y, a, c, w=1.5):
    S = cnt(); m = mat(c, .75)
    box(-w / 2, w / 2, -.38, .38, .16, .42, m); box(-w / 2, w / 2, .22, .42, .4, .82, m); [box(s * w / 2 - .09, s * w / 2 + .09, -.38, .42, .16, .6, m) for s in (-1, 1)]; [box(x0, x0 + w / 2 - .12, -.36, .2, .42, .52, m) for x0 in (-w / 2 + .1, .02)]; [cyl(sx * (w / 2 - .05), sy * .32, 0, .16, .014, gold()) for sx in (-1, 1) for sy in (-1, 1)]
    put(S, x, y, 0, a)


def globe(x, y, z, h=3.1, r=.1, W=16): rod((x, y, z + r), (x, y, h), .005, gold()); ball(x, y, z, r, mat(0xffe3b4, .3, emit=5)); spot(x, y, z - r - .04, W, (1, .82, .56), r)


def ring(x, y, z, r, h=3.1, W=60):
    """люстра-кольцо"""
    V, F, n = [], [], 48
    for i in range(n):
        t = i / n * math.tau; V += [(x + math.cos(t) * (r + dx), y + math.sin(t) * (r + dx), z + dz) for dx, dz in ((-.02, -.02), (.02, -.02), (.02, .02), (-.02, .02))]
    for i in range(n): F += [(i * 4 + j, ((i + 1) % n) * 4 + j, ((i + 1) % n) * 4 + (j + 1) % 4, i * 4 + (j + 1) % 4) for j in range(4)]
    mesh(V, F, gold(.25)); F = [(i * 4, ((i + 1) % n) * 4, ((i + 1) % n) * 4 + 1, i * 4 + 1) for i in range(n)]; mesh([(a_, b_, c_ - .004) for a_, b_, c_ in V], F, mat(0xffe6bc, emit=9)); [rod((x, y, h), (x + math.cos(t) * r, y + math.sin(t) * r, z), .003, gold()) for t in (0, 2.09, 4.19)]; spot(x, y, z - .1, W, (1, .85, .62), r * .5)


def plinth(x, y, s=.2, h=1.0, c=None): box(x - s, x + s, y - s, y + s, 0, h, c or marble(True)); box(x - s - .012, x + s + .012, y - s - .012, y + s + .012, h, h + .018, gold())


def case(x0, x1, y0, y1, h=1.0, top=.3, fill=None, c=None):
    """прилавок: мраморная тумба с латунным кантом, сверху стеклянный короб с подсветкой"""
    box(x0, x1, y0, y1, .05, h - .05, c or marble(True)); box(x0 - .01, x1 + .01, y0 - .01, y1 + .01, 0, .05, gold()); box(x0 - .012, x1 + .012, y0 - .012, y1 + .012, h - .05, h - .02, gold()); box(x0, x1, y0, y1, h - .02, h, mat(0xf2ead8, .7)); box(x0, x1, y0, y0 + .012, h + top - .012, h + top, gold()); box(x0, x1, y1 - .012, y1, h + top - .012, h + top, gold())
    for x in (x0, x1):
        for y in (y0, y1): rod((x, y, h), (x, y, h + top), .006, gold())
    box(x0 + .02, x1 - .02, y1 - .03, y1 - .015, h + top - .03, h + top - .015, mat(0xfff0d0, emit=10)); area((x0 + x1) / 2, (y0 + y1) / 2, h + top - .02, x1 - x0, y1 - y0, 5, (1, .92, .8)); fill and fill(x0, x1, (y0 + y1) / 2, h)


def bust(x, y, z, c=0x1b1b1e, k=1., stone=0x4fd0a8, rows=2):
    """подставка для ожерелья: шея и плечи в бархате, на ней золото и камни"""
    lathe(x, y, z, [(.05 * k, 0), (.06 * k, .02), (.13 * k, .1 * k), (.145 * k, .18 * k), (.12 * k, .27 * k), (.055 * k, .33 * k), (.05 * k, .43 * k), (.055 * k, .44 * k)], mat(c, .95), 24, sy=.62)
    for j in range(rows):
        for i in range(-6, 7): t = i / 6; X = x + t * (.072 + .008 * j) * k; Z = z + (.32 - (.07 + .05 * j) * (1 - t * t)) * k; ball(X, y - (.055 + .032 * (1 - abs(t))) * k - .014, Z, (.009 + .005 * (1 - abs(t))) * k, mat(stone if i % 2 == 0 and j else 0xf4f6ff, .05, .3, emit=.5) if j else gold(.12), n=8)
    ball(x, y - .1 * k, z + .165 * k, .02 * k, mat(stone, .04, .2, emit=.8), .8, .6, 1.3)


def rings(x0, x1, y, z):
    x = x0 + .1
    while x < x1 - .08:
        if R.random() < .45: box(x - .05, x + .05, y - .07, y + .07, z, z + .03, mat(0x1b1b1e, .95)); [ball(x + q, y - .02, z + .045, .013, mat(R.choice([0xf4f6ff, 0x2f6fe0, 0xd0203a, 0x20a070]), .05, .2, emit=.9), n=8) for q in (-.025, .025)]
        else: cyl(x, y, z, z + .09, .012, mat(0x1b1b1e, .9)); lathe(x, y, z + .09, [(.02, 0), (.024, .004), (.024, .012), (.02, .016)], gold(.1), 16); ball(x, y - .02, z + .1, .012, mat(0xf4f6ff, .03, .2, emit=1.2), n=8)
        x += R.uniform(.12, .2)


def ticker(x, y, z, k=1., face=0xf2ead8, strap=0x3a2016, case_=None):
    """наручные часы на стойке"""
    lathe(x, y, z, [(.05 * k, 0), (.05 * k, .012), (.018 * k, .02), (.018 * k, .08 * k)], mat(0x1b1b1e, .5), 18); m = case_ or gold(.14); Z = z + .16 * k
    box(x - .02 * k, x + .02 * k, y - .012, y + .012, z + .05 * k, z + .28 * k, mat(strap, .6)); lathe(x, y - .016, Z, [(.05 * k, 0), (.056 * k, .006), (.056 * k, .016), (.046 * k, .022)], m, 30, (0, -1, 0)); lathe(x, y - .037, Z, [(.045 * k, 0), (.045 * k, .002)], mat(face, .3), 30, (0, -1, 0))
    [rod((x, y - .042, Z), (x + math.sin(t) * L * k, y - .042, Z + math.cos(t) * L * k), .0022 * k, mat(0x17181b if face > 0x808080 else GOLD, .3)) for t, L in ((-.95, .024), (.95, .034))]; [ball(x + math.sin(t) * .038 * k, y - .04, Z + math.cos(t) * .038 * k, .0026 * k, gold(), n=6) for t in [q * math.tau / 12 for q in range(12)]]


def flacon(x, y, z, k=1., c=0xd8983a, kind=0):
    m = mat(c, .04, clear=1., emit=.35)
    if kind == 0: box(x - .045 * k, x + .045 * k, y - .022 * k, y + .022 * k, z, z + .11 * k, m); box(x - .03 * k, x + .03 * k, y - .024 * k, y - .022 * k, z + .035 * k, z + .075 * k, gold(.3)); cyl(x, y, z + .11 * k, z + .125 * k, .014 * k, gold(.15)); box(x - .02 * k, x + .02 * k, y - .02 * k, y + .02 * k, z + .125 * k, z + .165 * k, mat(NOIR, .08, clear=1))
    elif kind == 1: lathe(x, y, z, [(.03 * k, 0), (.055 * k, .03 * k), (.05 * k, .08 * k), (.016 * k, .115 * k), (.016 * k, .13 * k)], m, 20); ball(x, y, z + .155 * k, .026 * k, gold(.1))
    else: lathe(x, y, z, [(.034 * k, 0), (.034 * k, .16 * k), (.014 * k, .165 * k), (.014 * k, .18 * k)], m, 8); lathe(x, y, z + .18 * k, [(.02 * k, 0), (.02 * k, .05 * k)], gold(.12), 8)


def flacons(x0, x1, y, z, k=1.3, pal=(0xd8983a, 0xe6b9a8, 0x7a1f3a, 0x2a5a6a, 0xe9e2d0)):
    x = x0 + .08; c, t = R.choice(pal), R.randrange(3); i = 0
    while x < x1 - .07:
        flacon(x, y, z, k * (1 if i % 3 else 1.25), c, t); x += .14 * k; i += 1
        if i % 4 == 0: c, t = R.choice(pal), R.randrange(3)


def niche(x0, x1, y, z0, z1, n, fill, side=None, dep=.3, glow=0xffc887):
    """подсвеченная ниша с латунными полками"""
    S = cnt(); box(x0, x1, y - .02, y, z0, z1, mat(glow, .8, emit=.55)); hh = (z1 - z0) / n
    [box(x, x + .03, y - dep, y, z0, z1, gold(.3)) for x in (x0 - .015, x1 - .015)]; [box(x0, x1, y - dep, y, z0 + q * hh - .012, z0 + q * hh + .012, gold(.3) if q in (0, n) else mat(0x2a2320, .2, clear=.5)) for q in range(n + 1)]; [box(x0, x1, y - .05, y - .03, z0 + q * hh - .03, z0 + q * hh - .012, mat(0xffe0b0, emit=9)) for q in range(1, n + 1)]
    for q in range(n): fill(x0 + .04, x1 - .04, y - dep * .55, z0 + q * hh + .012)
    if side: turn(S, side)


def bags(x0, x1, y, z, pal=(0x7a1f1a, 0x1b1b1e, 0xc79a62, 0xe9e2d0, 0x23453a)):
    x = x0 + .16
    while x < x1 - .14:
        c = mat(R.choice(pal), .4, clear=.3); w, h = R.uniform(.12, .16), R.uniform(.16, .22); mesh([(x - w, y - .07, z), (x + w, y - .07, z), (x + w, y + .07, z), (x - w, y + .07, z), (x - w * .8, y - .03, z + h), (x + w * .8, y - .03, z + h), (x + w * .8, y + .03, z + h), (x - w * .8, y + .03, z + h)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], c); box(x - .025, x + .025, y - .062, y - .045, z + h * .55, z + h * .75, gold(.15))
        P = [(x + math.cos(t) * w * .55, y, z + h + math.sin(t) * .09) for t in [q / 8 * math.pi for q in range(9)]]; [rod(P[q], P[q + 1], .007, c, 6) for q in range(8)]; x += w * 2 + .1


def heels(x0, x1, y, z, pal=(0xb3121e, 0x1b1b1e, 0xd8a24a, 0xe9d8c8)):
    x = x0 + .12
    while x < x1 - .1:
        c = mat(R.choice(pal), .15, clear=1)
        for s in (-.045, .045): V = [(x + s - .028, y - .1, z), (x + s + .028, y - .1, z), (x + s + .024, y - .02, z + .02), (x + s - .024, y - .02, z + .02), (x + s - .026, y + .1, z + .1), (x + s + .026, y + .1, z + .1), (x + s + .026, y + .11, z + .16), (x + s - .026, y + .11, z + .16)]; mesh(V, [(0, 1, 2, 3), (3, 2, 5, 4), (4, 5, 6, 7), (0, 3, 4, 7), (1, 6, 5, 2)], c); ball(x + s, y - .075, z + .025, .03, c, .95, 1.6, .7, 8); rod((x + s, y + .1, z), (x + s, y + .1, z + .1), .005, c, 6)
        x += .24


def gown(x, y, z, c, a=0, skirt=.42, train=.25):
    """вечернее платье на манекене без головы: корсаж и юбка складками"""
    S = cnt(); s = mat(0x1b1b1e, .3, clear=.6); m = mat(c, .38, .15); n = 60
    lathe(0, 0, 0, [(.05, 1.4), (.045, 1.5), (.05, 1.53)], s, 14); ball(0, 0, 1.535, .03, gold(.1)); lathe(0, 0, 0, [(.15, 1.0), (.125, 1.1), (.165, 1.26), (.16, 1.33), (.08, 1.42)], m, 28, sy=.68); V, F = [], []
    for j in range(13):
        v = j / 12; r = .15 + (skirt - .15) * v ** 1.5; zz = 1.02 - v * .98
        for i in range(n): t = i / n * math.tau; q = r * (1 + .1 * v * math.sin(t * 11) + .05 * v * math.sin(t * 5 + 1)); V.append((q * math.cos(t), q * math.sin(t) * .8 + train * max(0, math.sin(t)) * v ** 3, zz))
    for j in range(12):
        for i in range(n): F.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    mesh(V, F, m, True); lathe(0, 0, 0, [(.153, .99), (.155, 1.02), (.14, 1.05)], gold(.2), 28, sy=.7); cyl(0, 0, 0, .02, .2, gold(), 24); put(S, x, y, z, a)


def suit(x, y, z, c, a=0, shirt=0xf2ede2):
    S = cnt(); body(0, 0, 0, c, c, 0, skin=0x1b1b1e); mesh([(-.05, -.135, 1.4), (.05, -.135, 1.4), (0, -.135, 1.12)], [(0, 1, 2)], mat(shirt, .8)); mesh([(-.014, -.14, 1.38), (.014, -.14, 1.38), (.02, -.14, 1.18), (0, -.14, 1.14), (-.02, -.14, 1.18)], [(0, 1, 2, 3, 4)], mat(0x7a1f1a, .5)); put(S, x, y, z, a)


def flute(x, y, z, k=1.): lathe(x, y, z, [(.032 * k, 0), (.032 * k, .003), (.004 * k, .008), (.004 * k, .09 * k), (.02 * k, .12 * k), (.024 * k, .2 * k)], mat(0xe9b85a, .04, clear=1, emit=.5), 14)


def bubbly(x, y, z, k=1.): lathe(x, y, z, [(.043 * k, 0), (.045 * k, .02), (.045 * k, .16 * k), (.016 * k, .25 * k), (.017 * k, .32 * k)], mat(0x10231a, .08, clear=1), 14); lathe(x, y, z + .235 * k, [(.02 * k, 0), (.018 * k, .085 * k), (.02 * k, .1 * k)], gold(.35), 12); box(x - .034 * k, x + .034 * k, y - .047 * k, y - .042 * k, z + .05 * k, z + .13 * k, mat(0xe9dfc4, .6))


def bubblies(x0, x1, y, z):
    x = x0 + .06
    while x < x1 - .05: bubbly(x, y, z, 1.05); x += R.choice([.11, .11, .16])


def armch(x, y, a, c):
    S = cnt(); m = mat(c, .8); lathe(0, 0, 0, [(.28, .2), (.31, .26), (.31, .42), (.27, .46)], m, 26); V, F, n = [], [], 18
    for i in range(n + 1):
        t = math.pi * (-.12 + 1.24 * i / n); V += [(math.cos(t) * r, math.sin(t) * r, z) for r, z in ((.3, .3), (.35, .3), (.36, .8 - .12 * abs(math.cos(t)) ** 2), (.29, .8 - .12 * abs(math.cos(t)) ** 2))]
    for i in range(n): F += [(i * 4 + j, i * 4 + 4 + j, i * 4 + 4 + (j + 1) % 4, i * 4 + (j + 1) % 4) for j in range(4)]
    mesh(V, F, m, True); [rod((math.cos(t) * .2, math.sin(t) * .2, .2), (math.cos(t) * .27, math.sin(t) * .27, 0), .012, gold()) for t in (.8, 2.36, 3.93, 5.5)]; put(S, x, y, 0, a)


def canvas_(x0, x1, y, z0, z1, pal, side=0):
    """картина: широкие мазки в тонкой раме"""
    S = cnt(); box(x0 - .03, x1 + .03, y - .05, y, z0 - .03, z1 + .03, gold(.3)); box(x0, x1, y - .055, y - .05, z0, z1, mat(pal[0], .8)); w, h = x1 - x0, z1 - z0
    for q in range(9):
        cx, cz, r = x0 + w * R.uniform(.2, .8), z0 + h * R.uniform(.2, .8), R.uniform(.12, .3) * min(w, h); t = R.uniform(0, 3); V = []
        for i in range(14): u = i / 14 * math.tau; k = 1 + .25 * math.sin(3 * u + q); V.append((min(x1, max(x0, cx + (math.cos(u) * r * 1.7 * math.cos(t) - math.sin(u) * r * .5 * math.sin(t)) * k)), y - .056 - q * .0006, min(z1, max(z0, cz + (math.cos(u) * r * 1.7 * math.sin(t) + math.sin(u) * r * .5 * math.cos(t)) * k))))
        mesh(V, [tuple(range(14))], mat(R.choice(pal[1:]), .7))
    area((x0 + x1) / 2, y - .5, z1 + .35, w, .1, 16, (1, .92, .8), (-.6, 0, 0))
    if side: turn(S, side)


def s_dine():
    lux(0x1f2a28, 'noir', 0x15211f); niche(-2.0, 2.0, 5.98, 1.15, 2.75, 4, bubblies); counter(-2.1, 2.1, 4.7, 5.2, 1.08, 0x2a1a12, 0x17181b); box(-2.12, 2.12, 4.68, 4.7, .1, .13, gold()); box(-2.12, 2.12, 4.68, 4.7, .9, .93, gold())
    for x in (-1.5, -.5, .5, 1.5): globe(x, 4.9, 2.15, r=.09, W=18); cyl(x, 4.35, 0, .02, .2, gold()); cyl(x, 4.35, .02, .72, .02, gold()); cyl(x, 4.35, .72, .8, .19, mat(0x7a2a22, .7))
    for x, y in ((-1.55, 1.3), (1.55, 1.3), (-1.6, 3.0), (1.6, 3.0), (0, 2.2)):
        cyl(x, y, .7, .735, .4, marble(False), 30); cyl(x, y, .02, .7, .03, gold()); cyl(x, y, 0, .02, .25, gold(), 24); armch(x - .72, y + .05, math.pi / 2, 0x7a2a22); armch(x + .72, y + .05, -math.pi / 2, 0x7a2a22); flute(x - .15, y, .735); flute(x + .17, y + .05, .735); ball(x, y, .78, .03, mat(0xffb860, emit=16)); spot(x, y, .95, 5, (1, .66, .32)); cyl(x - .16, y - .2, .735, .74, .11, mat(WHITE, .1), 24); cyl(x + .16, y - .2, .735, .74, .11, mat(WHITE, .1), 24)
    ring(0, 2.6, 2.5, .7)


def s_jewel():
    lux(0x211f24, 'white', marble(True), cove=1.15); ST = [0x4fd0a8, 0xd0203a, 0x3f7fe8, 0xf4f6ff]
    for q in (-1, 1): niche(1.0, 5.2, SW_ / 2, .9, 2.5, 3, lambda a_, b_, y, z: [bust(a_ + .25 + k * .46, y, z, 0x1b1b1e, .82, R.choice(ST), 2) for k in range(int((b_ - a_) / .46))], side=q, dep=.34)
    case(-1.25, 1.25, 2.1, 2.7, .95, .28, rings); case(-1.25, 1.25, 4.1, 4.7, .95, .28, rings); niche(-1.1, 1.1, 5.98, 1.0, 2.5, 1, lambda a_, b_, y, z: bust(0, y - .05, z, 0x1b1b1e, 1.9, 0x4fd0a8, 3), dep=.42); ring(0, 3.4, 2.45, .75, W=80); [armch(x, 1.4, math.pi, 0x5a4a3a) for x in (-.7, .7)]


def s_gallery():
    lux(0xf1ede4, 0xa88a66, 0xf4f0e8, 0xf4f1ea, .9); canvas_(-1.7, 1.7, 5.98, .85, 2.45, [0xe9dfc8, 0x14284a, 0xc99a3a, 0x8a1f1a, 0x1b1b1e, 0x2f6a6a])
    canvas_(.9, 2.3, SW_ / 2, .9, 2.3, [0x14181e, 0xd8a24a, 0xe9dfc8, 0xa83a24], 1); canvas_(3.2, 4.9, SW_ / 2, .9, 2.3, [0xc9482a, 0xf2e6cf, 0x1b1b1e, 0xe0a030], 1); canvas_(.9, 2.3, SW_ / 2, .9, 2.3, [0x204a52, 0xe9dfc8, 0xd8a24a, 0x7ab0a8], -1); canvas_(3.2, 4.9, SW_ / 2, .9, 2.3, [0xefe8da, 0x1b1b1e, 0x8a8478, 0xc99a3a], -1)
    plinth(0, 3.0, .28, .85, marble(True)); P = [(math.sin(t * 1.3) * .24, 3.0 + math.cos(t * 1.7) * .1, .87 + t * .15) for t in [k * .28 for k in range(28)]]; [rod(P[k], P[k + 1], .05 * (1 - k / 40), gold(.08), 14) for k in range(27)]
    box(-.8, .8, 1.35, 1.75, .38, .45, mat(0x2a1d14, .5)); [box(x - .03, x + .03, 1.4, 1.7, 0, .38, gold()) for x in (-.7, .7)]


def s_mode(pal=(0x14151a, 0xe9e2d0, 0x7a1f1a, 0xb08a5a, 0x3a3f4a)):
    lux(0xe2d6c2, 'white', 0xc9b594, 0xefe8da)
    for q in (-1, 1): rail(.9, 2.7, SW_ / 2 - .32, 1.75, pal, q); niche(3.1, 5.6, SW_ / 2, .35, 2.5, 4, bags if q > 0 else heels, side=q, glow=0xffe6c4)
    gown(-1.0, 4.2, .12, 0x7a1424, .2); gown(1.05, 4.3, .12, 0x1b2f4a, -.2); [cyl(x, y, 0, .12, .62, marble(True), 40) for x, y in ((-1.0, 4.2), (1.05, 4.3))]; box(-1.05, 1.05, 5.94, 5.98, .15, 2.6, mat(0xb8c4c8, .04, 1)); [box(x - .02, x + .02, 5.92, 5.98, .1, 2.65, gold()) for x in (-1.07, 1.07)]
    sofa(0, 2.3, math.pi, 0x8a6a4a, 1.5); ring(0, 2.8, 2.45, .65); box(-1.7, 1.7, 1.3, 3.2, 0, .012, mat(0xb8a488, .95))


def s_watch():
    lux(0x2a1f18, 0x5a3a24, 0x1b1512); FC, ST = [0xf2ead8, 0x14284a, 0x17181b, 0x1f4a3a], [0x3a2016, 0x17181b, 0x7a4a2a]
    for q in (-1, 1): niche(1.0, 5.4, SW_ / 2, .95, 2.5, 3, lambda a_, b_, y, z: [ticker(a_ + .18 + k * .3, y, z, 1.35, R.choice(FC), R.choice(ST), R.choice([None, mat(STEEL, .12, 1)])) for k in range(int((b_ - a_) / .3))], side=q)
    case(-1.3, 1.3, 3.9, 4.5, .95, .26, lambda a_, b_, y, z: [ticker(a_ + .2 + k * .27, y, z, 1.05) for k in range(9)], mat(0x3a2416, .3, bump='wood', clear=.4)); lathe(0, 5.95, 1.85, [(.62, 0), (.66, .03), (.66, .06), (.58, .08)], gold(.15), 60, (0, -1, 0)); lathe(0, 5.86, 1.85, [(.57, 0), (.57, .01)], mat(0xf2ead8, .4), 60, (0, -1, 0))
    [rod((math.sin(t) * .46, 5.84, 1.85 + math.cos(t) * .46), (math.sin(t) * .54, 5.84, 1.85 + math.cos(t) * .54), .012, mat(NOIR)) for t in [k * math.tau / 12 for k in range(12)]]; [rod((0, 5.83, 1.85), (math.sin(t) * L, 5.83, 1.85 + math.cos(t) * L), .012, mat(NOIR)) for t, L in ((-.95, .3), (.95, .42))]; area(0, 5.2, 2.8, 1.4, .2, 24, (1, .86, .62), (-.5, 0, 0))
    [armch(x, 2.0, a, 0x5a2c1c) for x, a in ((-.95, math.pi / 2), (.95, -math.pi / 2))]; cyl(0, 2.0, .42, .45, .3, marble(True), 30); cyl(0, 2.0, 0, .42, .025, gold()); ring(0, 2.6, 2.45, .6)


def s_parfum():
    lux(0xe9ddd2, 'white', 0xd8c0b0, 0xf2ece2)
    for q in (-1, 1): niche(.9, 5.4, SW_ / 2, .7, 2.55, 5, flacons, side=q, glow=0xffd9b8)
    niche(-1.6, 1.6, 5.98, .7, 2.55, 5, flacons, glow=0xffd9b8); case(-.9, .9, 2.4, 3.1, .92, .02, lambda a_, b_, y, z: [flacon(a_ + .18 + k * .24, y, z, 2.0 if k % 2 else 1.5, [0xd8983a, 0xe6b9a8, 0x7a1f3a][k % 3], k % 3) for k in range(7)], marble(False)); flowers(0, 4.5, .9, 0xf2e6d8, 16, .5, .13); plinth(0, 4.5, .22, .88, marble(False)); ring(0, 2.9, 2.4, .7)


def s_salon():
    lux(0xded2c0, 'white', 0x2a3a3a, 0xefe8da)
    for k in range(3):
        y = 1.2 + k * 1.6
        for s in (-1, 1): lathe(s * 2.57, y, 1.5, [(.5, 0), (.5, .02)], mat(0xc4d0d4, .03, 1), 44, (-s, 0, 0)); lathe(s * 2.585, y, 1.5, [(.54, 0), (.54, .02)], mat(0xffe2b4, emit=5), 44, (-s, 0, 0)); box(*sorted((s * 2.6, s * 2.25)), y - .5, y + .5, .74, .78, marble(True)); [flacon(s * 2.42, y - .32 + q * .16, .78, 1., R.choice([0xd8983a, 0xe9e2d0, 0x2a5a6a]), q % 3) for q in range(4)]; cyl(s * 1.55, y, 0, .04, .28, gold(), 26); cyl(s * 1.55, y, .04, .42, .04, gold()); armch(s * 1.55, y, s * math.pi / 2, 0x2f4a44)
    niche(-1.2, 1.2, 5.98, .9, 2.4, 3, flacons, glow=0xffe0b4); counter(-.9, .9, 4.8, 5.2, 1.0, 0x17181b, 0xe9e2d0); ring(0, 2.8, 2.45, .7)


def s_club():
    lux(0x221019, 'noir', 0x180c12, cove=.55); niche(-2.1, 2.1, 5.98, 1.1, 2.75, 4, bubblies, glow=0xff9a4a); counter(-2.2, 2.2, 4.6, 5.1, 1.1, 0x17181b, 0x17181b); [box(-2.2, 2.2, 4.585, 4.6, z, z + .02, gold()) for z in (.15, .55, .95)]; box(-2.2, 2.2, 4.57, 4.585, 1.0, 1.02, mat(0xffa040, emit=12))
    for x in (-1.6, -.55, .55, 1.6): cyl(x, 4.2, 0, .02, .19, gold()); cyl(x, 4.2, .02, .74, .02, gold()); cyl(x, 4.2, .74, .82, .19, mat(0x6a1428, .7)); globe(x, 4.8, 2.1, r=.08, W=14)
    for s in (-1, 1): sofa(s * 2.05, 2.0, -s * math.pi / 2, 0x6a1428, 2.4); cyl(s * 1.05, 2.0, .42, .45, .3, marble(True), 30); cyl(s * 1.05, 2.0, 0, .42, .03, gold()); lathe(s * 1.05, 2.0, .45, [(.09, 0), (.12, .2)], mat(STEEL, .1, 1), 22); bubbly(s * 1.03, 2.0, .5, 1.); [flute(s * 1.05 + a_, 2.0 + b_, .45) for a_, b_ in ((-.2, .1), (.2, .08), (.02, -.2))]; spot(s * 1.05, 2.0, 1.2, 9, (1, .55, .3))
    for k in range(40): t = k * 2.4; r = .5 * (k / 40) ** .5; ball(math.cos(t) * r, 2.4 + math.sin(t) * r, 2.35 + .25 * math.sin(k * 1.7), .028, mat(0xffd9a0, .1, emit=7), n=8); rod((math.cos(t) * r, 2.4 + math.sin(t) * r, 2.35), (math.cos(t) * r, 2.4 + math.sin(t) * r, 3.1), .0015, gold(), 4)
    spot(0, 2.4, 2.0, 50, (1, .7, .42), .4)


# ---------- комнаты и кабинеты: 3.1 x 2.8 x 4.2
RW, RH_, RD = 3.1, 2.8, 4.2


def window_wall(*_): pass


def r_living():
    room(RW, RH_, RD, 0xd9cbb2, 0x9a7044, back=0xc6a98a); box(-1.2, .8, 3.35, 4.1, .18, .45, mat(0x3f5f66, .9)); box(-1.2, .8, 3.9, 4.15, .4, .9, mat(0x3f5f66, .9)); [box(x - .1, x + .1, 3.35, 4.1, .18, .62, mat(0x35525a, .9)) for x in (-1.2, .8)]; [box(x - .2, x + .2, 3.7, 3.86, .47, .82, mat(c, .9), .1) for x, c in ((-.8, 0xd99a1e), (.35, 0xe8e2d4))]
    box(-.8, .5, 2.2, 2.8, .36, .4, mat(OAK, .4, bump='wood')); [box(x - .02, x + .02, y - .02, y + .02, 0, .36, mat(BLACK)) for x in (-.72, .42) for y in (2.27, 2.73)]; cup(-.2, 2.5, .4); box(-1.4, 1.2, 1.6, 3.2, .0, .012, mat(0x8a3a30, .95)); pic(-.9, -.1, RD, 1.35, 1.95, 0x23766f); pic(.1, .6, RD, 1.35, 1.95, 0xd8622a)
    cyl(1.2, 3.8, 0, .03, .15, mat(BLACK)); cyl(1.2, 3.8, 0, 1.5, .012, mat(BLACK)); lathe(1.2, 3.8, 1.45, [(.2, 0), (.13, .28)], mat(0xffdfa8, emit=3.5), 18); spot(1.2, 3.7, 1.35, 40); spot(1.2, 3.6, 1.9, 24); shelf(.6, 2.4, RW / 2, .1, 2.1, 5, .28, WHITE, 'book', side=1); plant(-1.25, 1.6, 0, 1.3); area(0, 2, 2.7, 2, 3, 34)


def r_kitchen():
    room(RW, RH_, RD, 0xe3ddcc, 0xb09a7c, back=0x9fb3a6, fb='tile'); box(-1.5, 1.5, 3.6, 4.2, 0, .86, mat(0x5a7a72, .5)); box(-1.5, 1.5, 3.57, 4.2, .86, .9, mat(0xd8cdb8, .25)); box(-1.5, .7, 3.85, 4.2, 1.5, 2.25, mat(0x5a7a72, .5)); [box(-1.5 + k * .55 + .02, -1.5 + k * .55 + .5, 3.84, 3.85, 1.52, 2.23, mat(0x67887f, .5)) for k in range(4)]
    box(.8, 1.4, 3.5, 4.15, .9, 1.02, mat(BLACK, .3)); box(.85, 1.35, 3.9, 4.15, 1.7, 2.8, mat(STEEL, .2, .8)); box(-1.5, .7, 3.88, 3.92, 1.47, 1.49, mat(0xfff0d0, emit=8)); area(-.4, 3.8, 1.46, 2, .1, 14); table(0, 1.9, .55, .74, OAK); [chair(math.cos(t) * .8, 1.9 + math.sin(t) * .8, t - math.pi / 2, 0xe8e2d4) for t in (0, math.pi, math.pi / 2)]
    lathe(0, 1.9, .74, [(.1, 0), (.17, .08)], mat(WHITE, .3)); [ball(q * .07, 1.9, .84, .045, mat(c)) for q, c in ((-1, 0xd8262a), (0, 0xf0a01e), (1, 0x6fae3a))]; lamp(0, 1.9, 1.75, RH_, 0xe0a030, .24, 60); [bottle(-1.3 + k * .14, 3.95, .9, .8) for k in range(4)]; box(-1.55, -1.0, .6, 1.3, 0, 1.9, mat(0xe8ebec, .3)); area(0, 2, 2.7, 2, 3, 34)


def r_bed():
    room(RW, RH_, RD, 0xb8c2c8, 0x8a6a48, back=0x4c6070); box(-.9, .7, 2.1, 4.1, .15, .42, mat(0xe8e2d4, .9)); box(-.92, .72, 2.1, 3.4, .4, .52, mat(0x8a4a3a, .95)); [box(x - .32, x + .32, 3.55, 3.95, .42, .6, mat(WHITE, .9)) for x in (-.5, .32)]; box(-1.0, .8, 4.1, 4.18, .1, 1.15, mat(WOOD, .5, bump='wood'))
    box(.85, 1.3, 3.75, 4.15, 0, .5, mat(WOOD, .5)); lathe(1.07, 3.95, .5, [(.05, 0), (.04, .2), (.13, .2), (.09, .42)], mat(0xffdca0, emit=4), 16); spot(1.07, 3.7, .95, 26); box(-1.55, -1.0, .6, 2.0, 0, 2.3, mat(0xe0d8c8, .6)); box(-1.0, -.99, 1.29, 1.31, .1, 2.2, mat(0x8a8272)); pic(-.5, .3, RD, 1.5, 2.1, 0xd06a86); box(-1.2, 1.2, 1.2, 2.6, 0, .012, mat(0xd8cdb8, .95)); area(0, 2, 2.7, 2, 3, 30)


def r_study():
    room(RW, RH_, RD, 0x7a4a3c, 0x6a4628, back=0x7a4a3c); shelf(-1.5, 1.5, RD - .02, .05, 2.4, 6, .3, DARK, 'book'); box(-.8, .8, 1.9, 2.6, .7, .75, mat(DARK, .4, bump='wood')); [box(x - .03, x + .03, 1.95, 2.55, 0, .7, mat(DARK)) for x in (-.74, .74)]; screen(-.3, .3, 2.15, .85, 1.2, 0x9fc4e0, 2); chair(0, 3.0, 0, 0x2a2b2e, .5); lathe(.6, 2.3, .75, [(.07, 0), (.02, .02), (.02, .3), (.14, .3), (.08, .42)], mat(0x2f6b4a, .3, emit=.6), 16); spot(.6, 2.2, 1.0, 26); lamp(0, 2.3, 2.1, RH_, 0xd8b46a, .24, 50); plant(1.2, 1.2, 0, 1.4); pic(1.2, 2.2, RW / 2, 1.3, 2.0, 0xd99a1e, side=-1); area(0, 2, 2.7, 2, 3, 26)


def office(seed, wall, back, fl, col):
    R.seed(seed); W, H, D = RW, RH_, RD; room(W, H, D, wall, fl, 0xeef0f0, back, fb='x', skirt=0x6a6e72)
    for y in (.9, 2.3, 3.5): box(-.6, .6, y - .3, y + .3, H - .012, H - .004, mat(0xf4f8ff, emit=5)); area(0, y, H - .03, 1.2, .6, 34, col)
    for x in (-1.55, -.93, .93): [None]
    for i in range(1, 6): box(-W / 2, W / 2, i * .7 - .006, i * .7 + .006, H - .006, H, mat(0xb8bcbe))
    for y, s in ((1.5, -1), (1.5, 1), (3.1, -1), (3.1, 1)):
        x = s * .85; box(x - .62, x + .62, y - .32, y + .32, .7, .74, mat(0xe2ddd2, .4)); [box(x + q * .58 - .02, x + q * .58 + .02, y - .28, y + .28, 0, .7, mat(0x9aa0a4)) for q in (-1, 1)]; screen(x - .3, x + .3, y + .12, .9, 1.25, R.choice([0x7fb4e8, 0xe8f0f4, 0x9fd0b0]), 1.8); box(x - .04, x + .04, y + .1, y + .14, .74, .92, mat(BLACK)); box(x - .22, x + .22, y - .2, y - .06, .74, .755, mat(BLACK)); chair(x, y - .6, math.pi, R.choice([0x2a2b2e, 0x2f5b86, 0x8a3a30]), .46); [box(x + .4, x + .55, y - .1, y + .1, .74, .74 + .02 * R.randint(1, 6), mat(WHITE)) for _ in range(1)]


def r_office1(): office(11, 0xd8dcdc, 0x3f6f86, 0x5a6268, (.9, .96, 1)); shelf(-1.4, .2, RD, .1, 1.5, 3, .3, 0xd8dadc, 'book', pal=[0x2f5b86, 0xe8e4da, 0x8a8d90, 0xb3261e]); plant(1.1, 3.8, 0, 1.2)


def r_lobby():
    """вестибюль отеля и банка: стойка из белого мрамора, латунная стена, люстра"""
    lux(0x2a2320, 'white', marble(True), d=RD, w=RW, h=RH_); [box(x - .015, x + .015, RD - .05, RD, .1, 2.6, gold(.25)) for x in [-1.45 + k * .29 for k in range(11)]]; box(-1.0, 1.0, 2.9, 3.4, .06, 1.0, marble(False)); box(-1.03, 1.03, 2.87, 3.43, 1.0, 1.04, gold()); box(-1.0, 1.0, 2.88, 2.9, .02, .06, mat(0xffd9a0, emit=8)); flowers(.65, 3.1, 1.04, 0xf2e6d8, 14, .5, .12); globe(-.7, 3.1, 1.32, 1.33, .1, 12); cyl(-.7, 3.1, 1.04, 1.24, .012, gold()); ring(0, 1.9, 2.2, .55, RH_, 45); armch(-1.0, 1.3, 2.6, 0x7a5a3a); armch(1.0, 1.3, -2.6, 0x7a5a3a)


def r_office3(): office(29, 0xe4e4e0, 0x6a8a5a, 0x8a8a84, (1, .97, .9)); pic(-1.0, .6, RD, 1.2, 2.0, 0xd8622a); box(.8, 1.5, 3.7, 4.2, 0, 2.0, mat(0x9aa0a4, .5))


def r_hall():
    room(RW, RH_, RD, 0xc9c0ac, 0x8a8478, back=0xb8ae98, fb='tile'); [box(-1.5, .2, 1.3 + k * .28, 1.6 + k * .28, 0 + k * .17, .17 + k * .17, mat(0x9a948a, .6)) for k in range(10)]; [rod((.18, 1.4 + k * .56, .17 + k * .34), (.18, 1.4 + k * .56, 1.05 + k * .34), .012, mat(BLACK)) for k in range(5)]; rod((.18, 1.35, 1.05), (.18, 3.9, 2.6), .025, mat(WOOD)); box(.5, 1.35, RD - .05, RD, 0, 2.05, mat(0x5a3a24, .4, bump='wood')); box(1.2, 1.25, RD - .1, RD - .05, .95, 1.1, mat(0xd8b46a, .2, .9)); ball(.6, 2.2, 2.6, .16, mat(0xffe8c0, emit=7)); spot(.6, 2.2, 2.35, 90); [box(1.5, 1.54, 1.0 + k * .32, 1.28 + k * .32, 1.0, 1.6, mat(0x4a6a86, .4)) for k in range(5)]


# ---------- передний слой бутика: то, что стоит у самого стекла (фон прозрачный), 5.2 x 3.1 x .9
def velvet(c, z1=.55):
    """подиум витрины: бархатные ступени с латунным кантом"""
    box(-2.6, 2.6, .1, .9, 0, z1 * .6, mat(c, .95)); box(-2.6, 2.6, .5, .9, z1 * .6, z1, mat(c, .95)); box(-2.6, 2.6, .09, .1, z1 * .6 - .03, z1 * .6, gold()); box(-2.6, 2.6, .49, .5, z1 - .03, z1, gold())


def f_dine():
    for x in (-1.7, 0, 1.7):
        cyl(x, .5, .72, .755, .42, marble(False), 36); cyl(x, .5, .02, .72, .03, gold()); cyl(x, .5, 0, .02, .26, gold(), 26); [flute(x + a_, .42 + b_, .755, 1.15) for a_, b_ in ((-.2, 0), (.2, .05))]; lathe(x, .55, .755, [(.08, 0), (.11, .19)], mat(STEEL, .1, 1), 24); bubbly(x, .55, .81, 1.1); [cyl(x + s * .26, .3, .755, .76, .1, mat(WHITE, .1), 24) for s in (-1, 1)]; globe(x, .5, 2.3, 3.1, .12, 16)


def f_jewel():
    velvet(0x1b1b1e, .7); ST = [0x4fd0a8, 0xd0203a, 0xf4f6ff, 0x3f7fe8, 0xe0a030, 0x4fd0a8]
    for i, x in enumerate((-2.0, -1.2, -.4, .4, 1.2, 2.0)): bust(x, .7, .7, 0x23232a if i % 2 else 0xe9e2d0, 2.3 if i in (2, 3) else 1.8, ST[i], 3)
    rings(-2.4, 2.4, .28, .42); [area(x, .1, 2.6, .5, .2, 10, (1, .93, .82), (.4, 0, 0)) for x in (-1.6, 0, 1.6)]


def f_gallery():
    plinth(-1.45, .5, .26, .8); plinth(1.5, .5, .3, .55, marble(False)); P = [(-1.45 + math.sin(t * 1.5) * .3, .5 + math.cos(t * 1.1) * .1, .82 + t * .16) for t in [k * .25 for k in range(30)]]; [rod(P[k], P[k + 1], .055 * (1 - k / 45), gold(.08), 14) for k in range(29)]
    lathe(1.5, .5, .57, [(.12, 0), (.16, .05), (.32, .35), (.34, .55), (.2, .85), (.12, 1.0), (.15, 1.05)], mat(0x1f3f6a, .06, clear=1.), 44); [lathe(1.5, .5, .57 + z, [(r, 0), (r, .015)], gold(.1), 44) for r, z in ((.335, .44), (.345, .54), (.155, 1.03))]


def f_mode():
    box(-2.6, 2.6, .05, .95, 0, .16, marble(True)); box(-2.6, 2.6, .04, .05, .13, .16, gold()); gown(-1.75, .55, .16, 0x7a1424, .2, .4); gown(-.55, .5, .16, 0xe9dcc4, -.15, .38); suit(.75, .5, .16, 0x1b1f2a, .1); gown(1.85, .55, .16, 0x14181e, -.2, .42); bags(.05, .45, .3, .16)


def f_watch():
    velvet(0x2a1a14, .62); FC, ST = [0xf2ead8, 0x14284a, 0x17181b, 0x1f4a3a], [0x3a2016, 0x17181b, 0x7a4a2a]
    for i in range(9): ticker(-2.2 + i * .55, .72, .62, 2.6 if i % 4 == 0 else 2.0, FC[i % 4], ST[i % 3], None if i % 3 else mat(STEEL, .1, 1))
    [ticker(-2.0 + k * .5, .3, .372, 1.4, R.choice(FC[:2]), 0x3a2016) for k in range(9)]; [area(x, .1, 2.6, .5, .2, 9, (1, .92, .8), (.4, 0, 0)) for x in (-1.6, 0, 1.6)]


def f_parfum():
    velvet(0xe0cdbf, .6); [flacon(x, .7, .6, k, c, t) for x, k, c, t in ((-2.1, 2.4, 0xd8983a, 0), (-1.45, 3.4, 0xe6b9a8, 1), (-.7, 2.6, 0x7a1f3a, 2), (0, 4.6, 0xd8983a, 0), (.75, 2.6, 0x2a5a6a, 2), (1.5, 3.4, 0xe9e2d0, 1), (2.1, 2.4, 0xe6b9a8, 0))]; flacons(-2.4, 2.4, .28, .36, 1.5)


def f_flower():
    box(-2.6, 2.6, .1, .9, 0, .3, marble(True)); box(-2.6, 2.6, .09, .1, .27, .3, gold())
    for i, x in enumerate((-2.0, -1.2, -.4, .45, 1.25, 2.05)):
        c = [0xf2e6d8, 0xd88a9a, 0xf6f0e4, 0xb8243a, 0xf2e6d8, 0xe0a8b0][i]; h = 1.0 if i % 2 else .55; z = .3
        if h > .6: plinth(x, .5, .13, .3 + h, marble(False)); z = .32 + h
        lathe(x, .5, z, [(.08, 0), (.15, .12), (.14, .26), (.1, .32)], mat(0x17181b, .08, clear=1) if i % 2 else gold(.12), 26)
        for q in range(46): t, p = R.uniform(0, math.tau), math.acos(R.uniform(-.2, 1)); r = .27; ball(x + math.cos(t) * math.sin(p) * r, .5 + math.sin(t) * math.sin(p) * r * .8, z + .42 + math.cos(p) * r * .85, R.uniform(.045, .065), mat(c if R.random() < .85 else 0xe9d2c0, .8), n=9)


def f_motor():
    """машина под шёлковым чехлом на подиуме"""
    cyl(0, .9, 0, .14, 2.5, marble(True), 80); lathe(0, .9, .0, [(2.52, .1), (2.52, .14)], gold(), 80); n, k = 84, 16; V, F = [], []
    prof = [(-2.25, .3), (-2.2, .62), (-1.9, .78), (-1.0, .9), (-.45, 1.26), (.25, 1.36), (.9, 1.24), (1.6, .98), (2.1, .92), (2.25, .55), (2.3, .3)]

    def top(x):
        for (a_, h0), (b_, h1) in zip(prof, prof[1:]):
            if x <= b_: q = max(0, (x - a_) / (b_ - a_)); q = q * q * (3 - 2 * q); return h0 + (h1 - h0) * q
        return .3
    for i in range(n + 1):
        x = -2.28 + 4.56 * i / n; h = top(x)
        for j in range(k + 1): v = j / k; y = .12 + .6 * min(1, v * 1.4) ** 1.2; z = .15 + (h - .15) * min(1, v * 1.7) ** .8; fo = (1 - min(1, v * 1.7)) * .05 * math.sin(x * 26 + math.sin(x * 7) * 2); V.append((x, y + fo - .06 * (1 - v), z + .012 * math.sin(x * 9 + v * 5)))
    for i in range(n):
        for j in range(k): o = i * (k + 1) + j; F.append((o, o + k + 1, o + k + 2, o + 1))
    mesh(V, F, mat(0x7a1424, .32, .25), True); [area(x, .0, 2.8, .8, .2, 18, (1, .92, .8), (.5, 0, 0)) for x in (-1.4, 0, 1.4)]


# ---------- шторы и подоконник: 3.1 x 2.8, тонкий слой у стекла; просвечивают
def drape(x0, x1, z0, z1, c, y=.1, folds=9, tr=True, pinch=0):
    n, k = 90, 14; V, F = [], []
    for j in range(k + 1):
        v = j / k; z = z1 + (z0 - z1) * v; p = 1 - pinch * math.sin(min(1, v * 1.5) * math.pi) ** 2 if pinch else 1
        for i in range(n + 1): u = i / n; V.append((x0 + (x1 - x0) * (u * p if pinch >= 0 else 1 - (1 - u) * p), y + .035 * math.sin(u * folds * math.tau) * (.6 + .4 * v), z))
    for j in range(k):
        for i in range(n): o = j * (n + 1) + i; F.append((o, o + 1, o + n + 2, o + n + 1))
    m = mat(c, .95).copy() if not isinstance(c, bpy.types.Material) else c; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; t = N.new('ShaderNodeBsdfTranslucent'); t.inputs['Color'].default_value = (*srgb(c), 1); mx = N.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .5; o_ = N['Material Output']; L.new(b.outputs[0], mx.inputs[1]); L.new(t.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o_.inputs['Surface']); return mesh(V, F, m, True)


def cur(x0, x1, z0, z1, c, side): return drape(x0, x1, z0, z1, c, folds=max(3, int(abs(x1 - x0) * 5)))


def c_both(): cur(-1.55, -.85, 0, 2.75, 0xd8c3a0, -1); cur(.85, 1.55, 0, 2.75, 0xd8c3a0, 1); rod((-1.6, .1, 2.72), (1.6, .1, 2.72), .018, mat(DARK))


def c_half(): cur(-1.55, .15, 0, 2.75, 0x9a4a3a, -1); cur(1.1, 1.55, 0, 2.75, 0x9a4a3a, 1)


def c_lace(): cur(-1.55, 1.55, 0, 2.8, 0xf2efe6, 1)


def c_blind():
    for k in range(26):
        z = 2.75 - k * .062
        if k < 22: mesh([(-1.5, .07, z - .02), (1.5, .07, z - .02), (1.5, .12, z + .018), (-1.5, .12, z + .018)], [(0, 1, 2, 3)], mat(0xe3ddd0, .6))
    [rod((x, .09, 1.35), (x, .09, 2.8), .004, mat(WHITE)) for x in (-1, 0, 1)]; box(-1.52, 1.52, .07, .12, 1.34, 1.37, mat(0xd0c8b8))


def c_roller(): box(-1.5, 1.5, .09, .1, 1.5, 2.8, mat(0xc9b58c, .9)); box(-1.5, 1.5, .08, .11, 1.47, 1.5, mat(0x8a7a5a)); rod((0, .08, 1.47), (0, .08, 1.3), .004, mat(WHITE)); ball(0, .08, 1.29, .015, mat(WHITE))


def c_plants(): box(-1.55, 1.55, .0, .3, .0, .05, mat(WHITE, .4)); [plant(x, .15, .05, h, p, .09) for x, h, p in ((-1.1, .6, 0xb8653a), (-.45, .4, 0xe8e2d4), (.6, .75, 0x3f6f86), (1.2, .5, 0xb8653a))]


def c_cat():
    box(-1.55, 1.55, .0, .3, .0, .05, mat(WHITE, .4)); cur(-1.55, -1.0, 0, 2.75, 0x4f6a78, -1); cur(1.0, 1.55, 0, 2.75, 0x4f6a78, 1); m = mat(0x2a2622, .8); ball(.3, .15, .2, .13, m, 1, .8, 1.15); ball(.34, .1, .42, .08, m); [lathe(.34 + s * .045, .1, .47, [(.03, 0), (.002, .06)], m, 6) for s in (-1, 1)]; rod((.42, .2, .1), (.62, .16, .08), .025, m); plant(-.6, .15, .05, .45, 0xb8653a, .09)


def c_vert(): [mesh([(x - .05, .08, .02), (x + .035, .13, .02), (x + .035, .13, 2.8), (x - .05, .08, 2.8)], [(0, 1, 2, 3)], mat(0xd8dcdc, .7)) for x in [-1.5 + k * .1 for k in range(17)]]


ROOMS = [s_dine, s_jewel, s_gallery, s_mode, s_watch, s_parfum, s_salon, s_club, r_living, r_kitchen, r_bed, r_study, r_office1, r_lobby, r_office3, r_hall]
FRONT = [f_dine, f_jewel, f_gallery, f_mode, f_watch, f_parfum, f_flower, f_motor, c_both, c_half, c_lace, c_blind, c_roller, c_plants, c_cat, c_vert]


def clean():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
    for l in list(bpy.data.lights): bpy.data.lights.remove(l)


sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.max_bounces = 5; cy.caustics_reflective = cy.caustics_refractive = False
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in p.devices]; cy.device = 'GPU'
except Exception as e: print('на процессоре', e)
sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.resolution_percentage = 100
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
CK = 1.15  # камера стоит в глубину комнаты * CK от проёма, это же число в шейдере


def shoot(name, W_, H_, D_, res):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); dist = D_ * CK; o.location = (0, -dist, H_ / 2); o.rotation_euler = (math.pi / 2, 0, 0); c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36 * dist / W_; c.clip_start = max(.01, dist - .015 if name[0] == 'r' else .05); c.clip_end = 100
    sc.camera = o; sc.render.resolution_x = res; sc.render.resolution_y = res; sc.render.pixel_aspect_x = 1; sc.render.pixel_aspect_y = 1
    # проём не квадратный, картинка квадратная: растягиваем точки по высоте
    k = (W_ / H_); (setattr(sc.render, 'pixel_aspect_x', max(1, k)), setattr(sc.render, 'pixel_aspect_y', 1)); sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True)


for kind, L in (('r', ROOMS), ('f', FRONT)):
    for i, f in enumerate(L):
        n = f'{kind}{i}'
        if WHAT != 'all' and n not in WHAT.split(','): continue
        clean(); R.seed(100 + i * 7 + (50 if kind == 'f' else 0)); f(); big = i < 8; W_, H_, D_ = (SW_, SH_, SD_) if big else (RW, RH_, RD); b = w.node_tree.nodes['Background']
        if kind == 'r': b.inputs[0].default_value = (.75, .85, 1, 1); b.inputs[1].default_value = .22; sc.render.film_transparent = False
        else:
            b.inputs[0].default_value = (1, .97, .92, 1); b.inputs[1].default_value = .55; sc.render.film_transparent = True; area(0, 1.2, H_ - .1, W_, .6, 60 if big else 26, rot=(-.5, 0, 0)); area(0, -1.5, H_ * .8, W_, 1, 40 if big else 14, (.9, .95, 1), rot=(1.2, 0, 0))
        shoot(n, W_, H_, D_, 640)
        print('готово', n, f.__name__, flush=True)
