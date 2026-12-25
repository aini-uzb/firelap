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


# ---------- магазины: 5.2 x 3.1 x 6
SW_, SH_, SD_ = 5.2, 3.1, 6.


def s_cafe():
    room(SW_, SH_, SD_, 0x8c4a35, 0x7a5532, 0x2b2622, 0x33574c, wb='brick'); counter(-2.2, 1.1, 4.3, 4.9); vitrine(-2.0, -.7, 4.15, 4.7, 1.3)
    shelf(-2.3, 2.3, 5.98, 1.35, 2.75, 3, .26, DARK, 'jar'); box(.2, .8, 4.45, 4.85, 1.05, 1.45, mat(STEEL, .2, .9)); box(.25, .75, 4.42, 4.45, 1.1, 1.2, mat(BLACK))
    for x in (-1.5, -.2, 1.1): lamp(x, 4.5, 2.15, SH_, 0xc98a2a, .15, 26)
    for x, y in ((-1.7, 1.4), (1.5, 1.2), (-1.6, 2.9), (1.7, 2.7), (.0, 2.2)):
        table(x, y); chair(x - .5, y + .1, math.pi / 2, DARK); chair(x + .5, y - .1, -math.pi / 2, DARK); cup(x + .1, y, .75); cup(x - .12, y + .1, .75); lamp(x, y, 1.95, SH_, BLACK, .13, 20)
    pic(1.6, 3.0, SW_ / 2, 1.3, 2.1, 0xd99a1e, side=1); pic(3.3, 4.1, SW_ / 2, 1.3, 2.3, 0x23766f, side=1); pic(1.2, 2.2, SW_ / 2, 1.4, 2.4, 0xb3261e, side=-1); plant(2.3, 5.4, 0, 1.6); area(0, 3, 3.0, 4, 5, 50)


def s_bakery():
    room(SW_, SH_, SD_, 0xe9dcc3, 0xb9a890, 0xf0ebdf, 0xd9b98a, fb='tile'); vitrine(-2.3, 1.2, 3.4, 4.1); counter(1.3, 2.3, 3.4, 4.1)
    for z in (1.0, 1.5, 2.0):
        box(-2.4, 2.4, 5.55, 6, z - .03, z, mat(OAK, .5, bump='wood')); x = -2.2
        while x < 2.2:
            r = R.uniform(.09, .15); L = R.random()
            if L < .5: ball(x, 5.75, z + r * .5, r, mat(R.choice([0xb87534, 0xd09a54, 0x8f5528]), .7), 1.5, 1, .7)
            else: rod((x, 5.62, z + .02), (x + R.uniform(-.04, .04), 5.9, z + .42), .035, mat(0xc98a48, .7))
            x += r * 2.4
    for x in (-1.6, 0, 1.6): lamp(x, 3.6, 2.2, SH_, 0xd8a84a, .2, 30)
    box(-1.3, 1.3, 5.96, 5.99, 2.35, 2.95, mat(0x2a221c)); [box(-1.1, -.2 + R.uniform(0, .3), 5.94, 5.96, 2.45 + q * .11, 2.48 + q * .11, mat(0xe9e2cf)) for q in range(4)]
    for q in (-1, 1): shelf(.8, 3.0, SW_ / 2, .1, 2.2, 4, .3, OAK, 'mix', side=q)
    strips(SW_, SD_, SH_, 2, 90)


def s_books():
    room(SW_, SH_, SD_, 0x4c5a4a, 0x8a6238, 0xd8d0c0, 0x3d4a3f)
    for q in (-1, 1): shelf(.3, 5.9, SW_ / 2, .05, 2.6, 7, .28, WOOD, 'book', side=q)
    shelf(-2.2, 2.2, 5.98, .05, 2.6, 7, .28, WOOD, 'book')
    for y in (1.7, 3.6):
        box(-1.0, 1.0, y - .4, y + .4, .7, .75, mat(OAK, .5, bump='wood')); [box(sx * .9 - .03, sx * .9 + .03, y + sy * .34 - .03, y + sy * .34 + .03, 0, .7, mat(DARK)) for sx in (-1, 1) for sy in (-1, 1)]
        for i in range(6):
            for j in range(2): X, Y = -.8 + i * .32, y - .18 + j * .36; [box(X - .1, X + .1, Y - .14, Y + .14, .75 + q * .035, .783 + q * .035, mat(R.choice(BR), .5), R.uniform(-.08, .08)) for q in range(R.randint(1, 6))]
        lamp(-.5, y, 2.1, SH_, 0x2f5d48, .2, 30); lamp(.5, y, 2.1, SH_, 0x2f5d48, .2, 30)
    strips(SW_, SD_, SH_, 2, 60)


def s_cloth(pal=None, wall=0xe4e0d8, back=0x6a5a4e, fl=0xa98a64):
    room(SW_, SH_, SD_, wall, fl, 0xf2efe8, back); P = pal or [0x23406b, 0xe8e2d4, 0x7a2f2a, 0x1c1d20, 0xc7a27a, 0x5c6b4a, 0x8a8d90]
    rail(1.0, 3.0, SW_ / 2 - .3, 1.6, P, 1); rail(1.0, 3.0, SW_ / 2 - .3, 1.6, P, -1); shelf(3.4, 5.7, SW_ / 2, .3, 2.3, 5, .34, 0xd8d0c0, 'cloth', side=1, pal=P); shelf(3.4, 5.7, SW_ / 2, .3, 2.3, 5, .34, 0xd8d0c0, 'cloth', side=-1, pal=P)
    rail(-2.0, -.4, 5.6, 1.65, P); rail(.4, 2.0, 5.6, 1.65, P); box(-.75, .75, 2.4, 3.2, 0, .8, mat(0xd9d2c4)); [box(-.6 + q * .33, -.33 + q * .33, 2.5, 2.8, .8, .8 + .045 * R.randint(2, 5), mat(R.choice(P), .9)) for q in range(4)]
    body(-1.0, 4.4, .0, P[0], P[3], .2, coat=True); body(1.1, 4.3, 0, P[2], P[1], -.3, dress=True); box(-.5, .5, 5.95, 5.99, 1.95, 2.35, mat(0xfff0d8, emit=3)); strips(SW_, SD_, SH_, 3, 120, (1, .94, .86))


def s_tech():
    room(SW_, SH_, SD_, 0xdfe3e6, 0x8b9094, 0xf1f3f4, 0x24303a, fb='tile')
    for i in range(3):
        for j in range(2): screen(-2.3 + i * 1.55, -.95 + i * 1.55, 5.98, 1.15 + j * .85, 1.93 + j * .85, [0x1f6fd0, 0xd8622a, 0x23a07a, 0xc02a5a, 0xe0b020, 0x5b3fb0][i + j * 3], 2.6)
    for y in (1.5, 3.2):
        for q in (-1, 1): box(q * 1.45 - .55, q * 1.45 + .55, y - .35, y + .35, .84, .9, mat(OAK, .4, bump='wood')); [box(q * 1.45 + sx * .45 - .03, q * 1.45 + sx * .45 + .03, y - .3, y + .3, 0, .84, mat(0xd8dadc)) for sx in (-1, 1)]; [(box(q * 1.45 - .4 + k * .4 - .13, q * 1.45 - .4 + k * .4 + .13, y - .1, y + .1, .9, .915, mat(BLACK, .2)), box(q * 1.45 - .4 + k * .4 - .13, q * 1.45 - .4 + k * .4 + .13, y + .1, y + .11, .91, 1.09, mat([0x3f8fe0, 0xe0e8f0, 0x40c090][k], .3, emit=2.2))) for k in range(3)]
    for q in (-1, 1): shelf(.6, 4.6, SW_ / 2, .5, 2.4, 4, .3, 0xd8dadc, 'mix', side=q)
    box(-2.6, 2.6, 5.7, 5.98, .3, .36, mat(0x9fd8ff, emit=2)); strips(SW_, SD_, SH_, 3, 130, (.86, .94, 1))


def s_grocer():
    room(SW_, SH_, SD_, 0xe6e8df, 0xb8b4a6, 0xf2f2ee, 0x3c7a52, fb='tile')
    for q in (-1, 1): shelf(.2, 5.8, SW_ / 2, .1, 2.3, 5, .36, 0xe0e2e2, 'mix', side=q)
    shelf(-2.2, 2.2, 5.98, .1, 2.3, 5, .3, 0xe0e2e2, 'bottle')
    for y in (1.2, 3.0):
        for i in range(4):
            x = -1.05 + i * .7; c = [0xd8262a, 0xf0a01e, 0x6fae3a, 0xf2d23a, 0x7a2f6b, 0xe06a2a, 0x4f8f3a, 0xc8482a][i + (4 if y > 2 else 0)]; box(x - .33, x + .33, y - .4, y + .4, 0, .62, mat(OAK, .6, bump='wood'))
            for a in range(4):
                for b in range(5): ball(x - .22 + a * .145, y - .3 + b * .15, .66 + R.uniform(0, .05), .072, mat(c, .4), n=8)
    for x in (-1.2, 0, 1.2): box(x - .5, x + .5, 2.0, 2.02, 2.45, 2.8, mat([0xb3261e, 0xe0a020, 0x2f7a4b][int(x + 1.5) % 3])); box(x - .36, x + .3, 1.985, 2.0, 2.55, 2.68, mat(WHITE))
    strips(SW_, SD_, SH_, 3, 140, (.95, 1, .95))


def s_barber():
    room(SW_, SH_, SD_, 0xe8e6e0, 0x2a2b2d, 0xe8e4da, 0x2c4a5e, fb='tile')
    for i in range(3):
        y = 1.2 + i * 1.6; box(-2.6, -2.57, y - .5, y + .5, .95, 2.15, mat(0xb8c8d0, .05, 1)); box(-2.6, -2.3, y - .55, y + .55, .82, .88, mat(WOOD, .4)); [bottle(-2.45, y - .4 + k * .13, .88, .7) for k in range(6)]; box(-2.59, -2.56, y - .55, y - .5, .95, 2.15, mat(0xffe8c0, emit=6)); box(-2.59, -2.56, y + .5, y + .55, .95, 2.15, mat(0xffe8c0, emit=6)); spot(-2.2, y, 1.7, 22)
        cyl(-1.5, y, 0, .06, .3, mat(STEEL, .2, .9), 20); cyl(-1.5, y, .06, .5, .06, mat(STEEL, .2, .9)); box(-1.78, -1.22, y - .28, y + .28, .5, .64, mat(0x7a1f1a, .35, clear=.4)); box(-1.3, -1.18, y - .27, y + .27, .6, 1.25, mat(0x7a1f1a, .35, clear=.4)); [box(-1.75, -1.25, y + s * .3 - .03, y + s * .3 + .03, .72, .78, mat(BLACK, .3)) for s in (-1, 1)]
    box(1.9, 2.55, 1.2, 4.2, .0, .42, mat(0x3a2719)); box(1.9, 2.5, 1.25, 4.15, .42, .55, mat(0x4a5a3f, .8)); box(2.4, 2.58, 1.2, 4.2, .55, 1.0, mat(0x4a5a3f, .8)); [pic(1.4 + k * .9, 2.0 + k * .9, SW_ / 2, 1.45, 2.2, BR[k], side=1) for k in range(3)]
    lathe(.9, 5.6, 0, [(.1, .6), (.12, .62), (.12, 1.9), (.1, 1.92)], mat(WHITE, .3)); [box(.79, 1.01, 5.47, 5.49, .7 + k * .2, .8 + k * .2, mat([0xb3261e, 0x1f5b99][k % 2])) for k in range(6)]; shelf(-1.4, .4, 5.98, .9, 2.2, 3, .24, WOOD, 'bottle'); strips(SW_, SD_, SH_, 3, 100, (1, .93, .82))


def s_bar():
    room(SW_, SH_, SD_, 0x3a2a30, 0x3c2a1c, 0x17161a, 0x2a1c18, wb='brick'); counter(-2.2, 1.5, 3.9, 4.5, 1.1, 0x4a2c18, 0x1c1a18); shelf(-2.2, 1.7, 5.98, .95, 2.6, 4, .26, 0x2a1a12, 'bottle')
    box(-2.2, 1.7, 5.9, 5.96, .97, .99, mat(0xff9a3a, emit=14)); box(-2.2, 1.7, 5.9, 5.96, 1.79, 1.81, mat(0xff9a3a, emit=14)); area(-.2, 5.6, 1.4, 3.6, .3, 26, (1, .62, .28), (math.pi / 2, 0, 0))
    for i in range(5): x = -1.9 + i * .8; cyl(x, 3.5, 0, .03, .2, mat(STEEL, .2, .9)); cyl(x, 3.5, .03, .72, .025, mat(STEEL, .2, .9)); cyl(x, 3.5, .72, .8, .18, mat(0x7a1f1a, .4))
    for x in (-1.6, -.4, .8): lamp(x, 4.1, 2.0, SH_, 0xb8792a, .14, 26)
    for x, y in ((-1.7, 1.3), (1.6, 1.4), (.0, 2.0), (1.8, 2.9)): table(x, y, .32, .74, 0x5a3a22); chair(x - .5, y, math.pi / 2, 0x2a1a14); chair(x + .5, y, -math.pi / 2, 0x2a1a14); ball(x, y, .8, .03, mat(0xffb04a, emit=20)); spot(x, y, .95, 5, (1, .6, .25)); bottle(x + .12, y + .05, .74)
    T = [(1.9, 2.4), (2.3, 2.7), (2.5, 2.2)]; rod((2.55, 2.0, 1.5), (2.55, 3.6, 1.5), .02, mat(0xff2a5a, emit=16)); rod((2.55, 2.0, 1.9), (2.55, 3.6, 1.9), .02, mat(0x2ad0ff, emit=14)); rod((2.55, 2.0, 1.5), (2.55, 2.0, 1.9), .02, mat(0xff2a5a, emit=16)); rod((2.55, 3.6, 1.5), (2.55, 3.6, 1.9), .02, mat(0x2ad0ff, emit=14)); spot(2.2, 2.8, 1.7, 14, (1, .25, .5)); pic(1.2, 2.3, SW_ / 2, 1.3, 2.2, 0xd99a1e, side=-1); area(0, 2.4, 3, 4, 4, 22, (1, .7, .45))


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


def r_office2():
    R.seed(3); room(RW, RH_, RD, 0xd2cabb, 0x8a7a64, 0xf0eee8, 0xb05a34, skirt=0x6a6e72); box(-1.0, 1.0, 1.5, 3.3, .7, .75, mat(WOOD, .3, bump='wood')); [box(q * .6 - .2, q * .6 + .2, 2.2, 2.6, 0, .7, mat(BLACK)) for q in (-1, 1)]; [chair(s * 1.15, 1.8 + k * .65, -s * math.pi / 2, 0x2a2b2e, .46) for s in (-1, 1) for k in range(3)]; screen(-.75, .75, RD - .02, 1.2, 2.05, 0x2f86c8, 2.6); lamp(-.5, 2.4, 1.95, RH_, BLACK, .2, 46); lamp(.5, 2.4, 1.95, RH_, BLACK, .2, 46); [box(-.8 + k * .4, -.6 + k * .4, 2.0, 2.3, .75, .757, mat(WHITE)) for k in range(5)]; plant(-1.25, 3.8, 0, 1.4); area(0, 2, 2.7, 2.4, 3.4, 70, (1, .93, .85)); pic(1.2, 2.6, RW / 2, 1.2, 2.0, 0x23766f, side=1); pic(1.2, 2.6, RW / 2, 1.2, 2.0, 0xd99a1e, side=-1)


def r_office3(): office(29, 0xe4e4e0, 0x6a8a5a, 0x8a8a84, (1, .97, .9)); pic(-1.0, .6, RD, 1.2, 2.0, 0xd8622a); box(.8, 1.5, 3.7, 4.2, 0, 2.0, mat(0x9aa0a4, .5))


def r_hall():
    room(RW, RH_, RD, 0xc9c0ac, 0x8a8478, back=0xb8ae98, fb='tile'); [box(-1.5, .2, 1.3 + k * .28, 1.6 + k * .28, 0 + k * .17, .17 + k * .17, mat(0x9a948a, .6)) for k in range(10)]; [rod((.18, 1.4 + k * .56, .17 + k * .34), (.18, 1.4 + k * .56, 1.05 + k * .34), .012, mat(BLACK)) for k in range(5)]; rod((.18, 1.35, 1.05), (.18, 3.9, 2.6), .025, mat(WOOD)); box(.5, 1.35, RD - .05, RD, 0, 2.05, mat(0x5a3a24, .4, bump='wood')); box(1.2, 1.25, RD - .1, RD - .05, .95, 1.1, mat(0xd8b46a, .2, .9)); ball(.6, 2.2, 2.6, .16, mat(0xffe8c0, emit=7)); spot(.6, 2.2, 2.35, 90); [box(1.5, 1.54, 1.0 + k * .32, 1.28 + k * .32, 1.0, 1.6, mat(0x4a6a86, .4)) for k in range(5)]


# ---------- передний слой магазина: то, что стоит у самого стекла (фон прозрачный), 5.2 x 3.1 x .9
def f_cafe():
    box(-2.6, 2.6, .55, .8, .98, 1.03, mat(OAK, .4, bump='wood')); [(cyl(x, .1, .0, .03, .18, mat(BLACK)), cyl(x, .1, .03, .7, .02, mat(BLACK)), cyl(x, .1, .7, .76, .17, mat(DARK))) for x in (-1.9, -1.0, .9, 1.8)]; cup(-1.6, .65, 1.03); cup(1.2, .65, 1.03); plant(-2.3, .5, 1.03, .7, 0xd8d0c0, .1); plant(2.3, .5, 1.03, .7, 0xb8653a, .1)
    for x in (-1.5, 0, 1.5): lamp(x, .5, 2.25, 3.1, 0xc98a2a, .17, 16)


def f_bakery():
    box(-2.5, 2.5, .15, .85, 0, .72, mat(0xe3d3b3, .7)); box(-2.5, 2.5, .3, .85, .72, 1.0, mat(0xe3d3b3, .7))
    for x in (-1.9, -1.0, -.1, .8, 1.7):
        c = R.choice([0xb87534, 0xd09a54, 0x8f5528]); [ball(x + R.uniform(-.28, .28), .25 + R.uniform(0, .1), .78 + j * .06, .1, mat(c, .7), 1.4, 1, .7, 10) for j in range(4)]; cyl(x + .3, .6, 1.0, 1.12, .02, mat(WHITE)); cyl(x + .3, .6, 1.12, 1.14, .2, mat(WHITE), 22); cyl(x + .3, .6, 1.14, 1.28, .15, mat(R.choice([0xf0d8c0, 0x5a2f1c, 0xd06a86, 0xf3ead8]), .5), 22); [ball(x + .3 + math.cos(t) * .11, .6 + math.sin(t) * .11, 1.3, .025, mat(0xb3261e, .3), n=8) for t in (0, 1.05, 2.1, 3.14, 4.2, 5.2)]
    [rod((-2.2 + k * .09, .7, .95), (-2.25 + k * .1, .8, 1.6), .035, mat(0xc98a48, .7)) for k in range(6)]


def f_books():
    box(-2.5, 2.5, .1, .85, 0, .62, mat(0x5a3a24, .6, bump='wood')); box(-2.5, 2.5, .45, .85, .62, .95, mat(0x5a3a24, .6, bump='wood'))
    for z, y in ((.62, .28), (.95, .65)):
        x = -2.3
        while x < 2.3:
            w, h = R.uniform(.16, .26), R.uniform(.24, .36); c = R.choice(BR); mesh([(x, y, z), (x + w, y, z), (x + w, y + .1, z + h), (x, y + .1, z + h)], [(0, 1, 2, 3)], mat(c, .5)); q = .18; mesh([(x + w * q, y - .003 + .1 * .55, z + h * .55), (x + w * (1 - q), y - .003 + .1 * .55, z + h * .55), (x + w * (1 - q), y - .003 + .1 * .8, z + h * .8), (x + w * q, y - .003 + .1 * .8, z + h * .8)], [(0, 1, 2, 3)], mat(R.choice([WHITE, 0xf2d24a, BLACK]))); x += w + R.uniform(.03, .14)
    [books(x, x + .5, .8, .95, .3, .2) for x in (-2.4, 1.8)]; plant(0, .65, .95, .5, 0x3b3f44, .09)


def f_cloth(P=(0x23406b, 0x1c1d20, 0xb3261e, 0xe8e2d4, 0xc7a27a, 0x5c6b4a), k=0):
    box(-2.55, 2.55, .1, .9, 0, .18, mat(0xd9d2c4)); body(-1.75, .5, .18, P[0], P[1], .25, coat=True, pose=1); body(-.65, .55, .18, P[2], P[3], -.1, dress=True, hat=P[4]); body(.7, .5, .18, P[4], P[1], .1, pose=1); body(1.8, .55, .18, P[5], P[4], -.3, dress=k == 1, coat=k == 0); box(.0, .3, .35, .65, .18, .62, mat(WHITE)); box(.05, .27, .4, .56, .62, .8, mat(P[2], .4))


def f_tech():
    box(-2.5, 2.5, .2, .85, 0, .7, mat(0xf0f2f3, .4)); screen(-2.2, -.7, .8, .95, 1.8, 0x2f7fe0, 3); screen(.7, 2.2, .8, .95, 1.8, 0xe0602a, 3); [box(x - .01, x + .01, .7, .72, .7, .96, mat(BLACK)) for x in (-1.45, 1.45)]
    for x in (-.45, -.15, .15, .45): box(x - .05, x + .05, .35, .42, .7, .92, mat(BLACK, .2)); box(x - .043, x + .043, .345, .35, .71, .91, mat(R.choice([0x40c090, 0xe0b020, 0xc02a5a, 0x5b8fe0]), .2, emit=2.4))
    [(cyl(x, .5, .7, .95, .09, mat(BLACK, .4)), cyl(x, .41, .8, .8, .05, mat(STEEL))) for x in (-2.35, 2.35)]


def f_grocer():
    for i in range(7):
        x = -2.2 + i * .73; c = [0xd8262a, 0x6fae3a, 0xf0a01e, 0x7a2f6b, 0xf2d23a, 0xe06a2a, 0x4f8f3a][i]; box(x - .34, x + .34, .1, .9, .0, .55, mat(OAK, .6, bump='wood'))
        for a in range(4):
            for b in range(4): ball(x - .23 + a * .15, .2 + b * .17, .6 + b * .06, .078, mat(c, .4), n=8)
    [rod((x, .7, 1.2), (x + .05, .75, 3.1), .006, mat(DARK)) for x in (-1.5, 0, 1.5)]


def f_flower():
    for x in [-2.3 + k * .42 for k in range(12)]:
        c = R.choice([0xd8262a, 0xf0a01e, 0xe06a9a, 0xf2e6d8, 0x8a4ab0, 0xf2d23a]); flowers(x, .25 + R.uniform(-.05, .05), 0, c, 12, .5, .13); flowers(x + .2, .62, .5, R.choice([0xd8262a, 0xf0a01e, 0xe06a9a, 0xf2e6d8, 0x8a4ab0]), 12, .5, .13)
    box(-2.5, 2.5, .45, .85, .0, .5, mat(0x6a5040, .7, bump='wood')); plant(-2.2, .7, .5, 1.6); plant(2.2, .7, .5, 1.5)


def f_bike():
    box(-2.55, 2.55, .1, .9, 0, .12, mat(0x3a3d40)); bike(-1.45, .45, .12, 0xb3261e, .12); bike(.2, .55, .12, 0x1f7a8a, -.1); bike(1.75, .45, .12, 0xe0a020, .08); [box(x - .2, x + .2, .7, .73, 1.7, 2.2, mat(c)) for x, c in ((-.7, 0x23406b), (1.0, 0xd8622a))]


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


ROOMS = [s_cafe, s_bakery, s_books, s_cloth, s_tech, s_grocer, s_barber, s_bar, r_living, r_kitchen, r_bed, r_study, r_office1, r_office2, r_office3, r_hall]
FRONT = [f_cafe, f_bakery, f_books, f_cloth, f_tech, f_grocer, f_flower, f_bike, c_both, c_half, c_lace, c_blind, c_roller, c_plants, c_cat, c_vert]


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
