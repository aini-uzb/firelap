# Кузница эмблем: сцена, свет, материалы и формы для Blender. Общие правила: камера смотрит от -Y, вверх Z, предмет около единицы в радиусе
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix, Euler
TAU = math.tau; sin, cos, pi = math.sin, math.cos, math.pi

def rgb(h, k=1.):
    'цвет #rrggbb в линейный свет'
    if not isinstance(h, str): return tuple(c * k for c in h[:3])
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) * k for x in c)
def mix3(a, b, t): return tuple(x + (y - x) * t for x, y in zip(a, b))
def sm(a, b, x): x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x)
def pulse(t, c, w): 'вспышка вокруг момента c, круговая'; d = abs((t - c + .5) % 1 - .5); return math.exp(-(d / w) ** 2)

# ---------------------------------------------------------------- сцена
ROOT = None; GL = []
def scene(res, spp, dev):
    global ROOT
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles
    cy.samples = spp; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
    cy.max_bounces = 10; cy.transmission_bounces = 8; cy.transparent_max_bounces = 32; cy.glossy_bounces = 5; cy.diffuse_bounces = 2; cy.volume_bounces = 0; cy.volume_biased = True; cy.volume_step_rate = .3; cy.volume_max_steps = 72
    cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 8; cy.sample_clamp_direct = 6; cy.film_transparent_glass = False; cy.blur_glossy = .6
    if dev != 'CPU':
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = d.type == 'OPTIX'
        cy.device = 'GPU'
        try: cy.denoising_use_gpu = True
        except Exception: pass
    sc.render.threads_mode = 'FIXED'; sc.render.threads = 6; sc.render.use_persistent_data = True
    sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'Raw'; s = sc.render.image_settings; s.file_format = 'OPEN_EXR'; s.color_mode = 'RGBA'; s.color_depth = '16'; s.exr_codec = 'NONE'
    ROOT = bpy.data.objects.new('root', None); sc.collection.objects.link(ROOT); GL.clear()
    return sc
def camera(elev=15, dist=9, lens=85):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('cam', c); e = math.radians(elev)
    o.location = (0, -dist * cos(e), dist * sin(e)); o.rotation_euler = (pi / 2 - e, 0, 0); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o
    return o
def world(boxes, amb=(.012, .008, .035), W=768):
    'окружение: тёмная синева и цветные софтбоксы. box = (направление, полуширина, полувысота, цвет, сила[, мягкость])'
    H = W // 2; u = (np.arange(W) + .5) / W; v = (np.arange(H) + .5) / H; U, V = np.meshgrid(u, v); a = -(U - .5) * TAU; e = (V - .5) * pi
    D = np.stack([np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e)], -1); I = np.zeros((H, W, 3)); I[:] = amb
    I *= (1 + 1.5 * np.clip(D[..., 2:3], -1, 1) ** 2)
    for b in boxes:
        d, hw, hh, col, k = b[:5]; s = b[5] if len(b) > 5 else .35; c = np.array(d, float); c /= np.linalg.norm(c); r = np.cross(c, (0, 0, 1) if abs(c[2]) < .95 else (0, 1, 0)); r /= np.linalg.norm(r); w = np.cross(r, c)
        z = D @ c; q = np.where(z > .05, 1, 0); z = np.maximum(z, .05); x = np.abs(D @ r / z) / hw; y = np.abs(D @ w / z) / hh
        f = q * np.clip((1 - x) / s, 0, 1) ** 1 * np.clip((1 - y) / s, 0, 1) ** 1; I += f[..., None] * np.array(rgb(col)) * k
    im = bpy.data.images.new('env', W, H, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Linear Rec.709'
    im.pixels.foreach_set(np.concatenate([I, np.ones((H, W, 1))], -1).astype('f').ravel()); im.update()
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; n = t.nodes.new('ShaderNodeTexEnvironment'); n.image = im
    bg = next(x for x in t.nodes if x.type == 'BACKGROUND'); t.links.new(n.outputs[0], bg.inputs[0]); w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 512
def studio(A, B, key=7, rim=16, top=5, fill=1.6, white='#fff6ec', front=1.):
    'свет эмблемы: белый ключ сверху слева, контровые A слева и B справа, подсветка своим цветом снизу'
    world([((-.55, -.75, .8), .55, .34, white, key), ((-1, .25, .15), .34, 1.1, A, rim), ((1, .3, .1), .30, 1.2, B, rim), ((.15, .75, .75), .9, .2, mix3(rgb(A), (1, 1, 1), .5), top),
           ((0, -.35, -1), .9, .8, A, fill), ((.75, -.75, .1), .10, .6, white, 3.2 * front), ((-.2, -1, -.42), .7, .10, B, 2.2 * front)])
def add(o, parent=True):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent = ROOT
    return o
def light(p, col, W, r=.1, parent=True):
    l = bpy.data.lights.new('l', 'POINT'); l.energy = W; l.color = rgb(col); l.shadow_soft_size = r; o = bpy.data.objects.new('l', l); o.location = p; o.visible_camera = o.visible_glossy = o.visible_transmission = False; return add(o, parent)
def empty(parent=None): o = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(o); o.parent = parent or ROOT; return o
def glint(p, t0, size=1., w=.07, col=(1, 1, 1), ob=None): 'блёстка: точка на предмете (или функция от t), момент, размер'; GL.append((p, t0, size, w, col, ob))

# ---------------------------------------------------------------- шейдеры выражениями
class X:
    def __init__(s, m, o): s.m, s.o = m, o
    def __add__(a, b): return a.m.math('ADD', a, b)
    __radd__ = __add__
    def __mul__(a, b): return a.m.math('MULTIPLY', a, b)
    __rmul__ = __mul__
    def __sub__(a, b): return a.m.math('SUBTRACT', a, b)
    def __rsub__(a, b): return a.m.math('SUBTRACT', b, a)
    def __truediv__(a, b): return a.m.math('DIVIDE', a, b)
    def __rtruediv__(a, b): return a.m.math('DIVIDE', b, a)
    def __pow__(a, b): return a.m.math('POWER', a, b)
    def __neg__(a): return a * -1
    def __mod__(a, b): return a.m.math('FLOORED_MODULO', a, b)
class V3(X):
    def __add__(a, b): return a.m.vmath('ADD', a, b)
    def __sub__(a, b): return a.m.vmath('SUBTRACT', a, b)
    def __mul__(a, b): return a.m.vmath('MULTIPLY', a, b if isinstance(b, (tuple, V3)) else (b,) * 3) if not isinstance(b, X) or isinstance(b, V3) else a.m.vmath('SCALE', a, scale=b)
class Mat:
    def __init__(s, name='m'):
        s.mat = bpy.data.materials.new(name); s.mat.use_nodes = True; s.t = s.mat.node_tree; s.t.nodes.clear(); s.out = s.t.nodes.new('ShaderNodeOutputMaterial'); s.vals = {}
    def set(s, i, v):
        if v is None: return
        if isinstance(v, X): s.t.links.new(v.o, i)
        elif isinstance(v, str): i.default_value = (*rgb(v), 1)
        elif isinstance(v, tuple): i.default_value = (*v, 1) if len(i.default_value) == 4 and len(v) == 3 else v
        else: i.default_value = v
    def node(s, ty, **k):
        n = s.t.nodes.new(ty)
        for a, b in k.items(): setattr(n, a, b)
        return n
    def math(s, op, *a, clamp=False):
        n = s.node('ShaderNodeMath', operation=op, use_clamp=clamp); [s.set(n.inputs[i], v) for i, v in enumerate(a)]; return X(s, n.outputs[0])
    def vmath(s, op, *a, scale=None):
        n = s.node('ShaderNodeVectorMath', operation=op); [s.set(n.inputs[i], v) for i, v in enumerate(a)]
        if scale is not None: s.set(n.inputs['Scale'], scale)
        return X(s, n.outputs['Value']) if op in ('LENGTH', 'DOT_PRODUCT', 'DISTANCE') else V3(s, n.outputs[0])
    def val(s, k, v=0.): n = s.node('ShaderNodeValue'); n.outputs[0].default_value = v; s.vals[k] = n.outputs[0]; return X(s, n.outputs[0])
    def put(s, **k): [setattr(s.vals[a], 'default_value', b) for a, b in k.items()]
    def obj(s): return V3(s, s.node('ShaderNodeTexCoord').outputs['Object'])
    def uv(s): return s.xyz(V3(s, s.node('ShaderNodeTexCoord').outputs['UV']))
    def xyz(s, v): n = s.node('ShaderNodeSeparateXYZ'); s.set(n.inputs[0], v); return [X(s, o) for o in n.outputs]
    def vec(s, x, y, z): n = s.node('ShaderNodeCombineXYZ'); [s.set(n.inputs[i], v) for i, v in enumerate((x, y, z))]; return V3(s, n.outputs[0])
    def noise(s, v, scale=3., det=2., w=None, dist=0., rough=.5):
        n = s.node('ShaderNodeTexNoise', noise_dimensions='4D' if w is not None else '3D'); s.set(n.inputs['Vector'], v); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = det; n.inputs['Distortion'].default_value = dist; n.inputs['Roughness'].default_value = rough
        if w is not None: s.set(n.inputs['W'], w)
        return X(s, n.outputs[0])
    def voro(s, v, scale=3., feat='F1', rnd=1., out='Distance', w=None):
        n = s.node('ShaderNodeTexVoronoi', feature=feat, voronoi_dimensions='4D' if w is not None else '3D'); s.set(n.inputs['Vector'], v); s.set(n.inputs['Scale'], scale); s.set(n.inputs['Randomness'], rnd)
        if w is not None: s.set(n.inputs['W'], w)
        return X(s, n.outputs[out])
    def face(s, n=None): 'насколько смотрит в сторону: 0 прямо, 1 край'; q = s.node('ShaderNodeLayerWeight'); q.inputs[0].default_value = .5; s.set(q.inputs['Normal'], n) if n is not None else 0; return X(s, q.outputs['Facing'])
    def step(s, a, b, x): n = s.node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); s.set(n.inputs[0], x); s.set(n.inputs[1], a); s.set(n.inputs[2], b); return X(s, n.outputs[0])
    def ramp(s, x, *st):
        n = s.node('ShaderNodeValToRGB'); r = n.color_ramp
        while len(r.elements) < len(st): r.elements.new(.5)
        for e, (p, c) in zip(r.elements, st): e.position = p; e.color = (*rgb(c), 1)
        s.set(n.inputs[0], x); return X(s, n.outputs[0])
    def mixc(s, f, a, b):
        n = s.node('ShaderNodeMix', data_type='RGBA'); s.set(n.inputs[0], f); s.set(n.inputs[6], a); s.set(n.inputs[7], b); return X(s, n.outputs[2])
    def bump(s, h, k=.3, dist=.05): n = s.node('ShaderNodeBump'); n.inputs['Strength'].default_value = k; n.inputs['Distance'].default_value = dist; s.set(n.inputs['Height'], h); return V3(s, n.outputs[0])
    def sh(s, x): s.t.links.new(x, s.out.inputs[0]); return s
    # готовые поверхности
    def lit(s, d, ob=False): 'насколько грань смотрит в сторону d: -1..1, для рисованного света на гранях'; n = V3(s, s.node('ShaderNodeTexCoord').outputs['Normal'] if ob else s.node('ShaderNodeNewGeometry').outputs['Normal']); v = Vector(d).normalized(); return s.vmath('DOT_PRODUCT', n, tuple(v))
    def occ(s): return X(s, s.node('ShaderNodeAttribute', attribute_name='occ').outputs['Fac'])
    def carbon(s, p, k=16., a='#05060a', b='#3a3f52'):
        'карбон: плетение саржей, отдаёт цвет и шероховатость'
        x, y, z = s.xyz(p); u, v = (x + z * .0) * k, z * k; c = s.math('FLOOR', u) + s.math('FLOOR', v); w = s.step(.35, .65, s.math('PINGPONG', c * .5, 1.)); st = s.math('SINE', u * TAU) * w + s.math('SINE', v * TAU) * (1. - w); return s.mixc(w * .7 + st * .15 + .1, a, b)
    def pbr(s, col, metal=0., rough=.25, coat=0., em=None, ek=1., alpha=None, trans=0., ior=1.45, normal=None, sss=0., film=0., film_ior=1.4, coatr=.03, spec=None, rim=None, rimk=2., rimp=3., link=True):
        n = s.node('ShaderNodeBsdfPrincipled'); I = n.inputs
        for k, v in (('Base Color', col), ('Metallic', metal), ('Roughness', rough), ('Coat Weight', coat), ('Coat Roughness', coatr), ('Transmission Weight', trans), ('IOR', ior), ('Alpha', alpha), ('Normal', normal), ('Subsurface Weight', sss), ('Thin Film Thickness', film), ('Thin Film IOR', film_ior), ('Specular IOR Level', spec)): s.set(I[k], v)
        if sss: I['Subsurface Radius'].default_value = (.3, .3, .3)
        if em is not None: s.set(I['Emission Color'], em); s.set(I['Emission Strength'], ek)
        o = n.outputs[0]
        if rim is not None:
            e = s.node('ShaderNodeEmission'); s.set(e.inputs[0], rim); s.set(e.inputs[1], s.face(normal) ** rimp * rimk); a = s.node('ShaderNodeAddShader'); s.t.links.new(o, a.inputs[0]); s.t.links.new(e.outputs[0], a.inputs[1]); o = a.outputs[0]
        return s.sh(o) if link else o
    def fx(s, col, k, a):
        'свечение: цвет, сила, непрозрачность'
        e = s.node('ShaderNodeEmission'); s.set(e.inputs[0], col); s.set(e.inputs[1], k); q = s.node('ShaderNodeBsdfTransparent'); x = s.node('ShaderNodeMixShader'); s.set(x.inputs[0], a); s.t.links.new(q.outputs[0], x.inputs[1]); s.t.links.new(e.outputs[0], x.inputs[2]); return s.sh(x.outputs[0])
def chrome(tint='#e8ecff', rough=.12, rim=None, rimk=1.): return Mat('chrome').pbr(tint, 1., rough, rim=rim, rimk=rimk)
def glow(col, k=8.): return Mat('glow').fx(col, k, 1.)

# ---------------------------------------------------------------- формы
def mesh(V, F, m, smooth=True, parent=True, uv=None, auto=None):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F]); me.update()
    if uv is not None:
        l = me.uv_layers.new(name='uv'); idx = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', idx); l.data.foreach_set('uv', np.asarray(uv, 'f')[idx].ravel())
    if smooth: me.shade_smooth()
    if auto: me.set_sharp_from_angle(angle=math.radians(auto))
    o = bpy.data.objects.new('o', me); me.materials.append(m.mat if isinstance(m, Mat) else m); return add(o, parent)
def move(o, V): o.data.vertices.foreach_set('co', np.asarray(V, 'f').ravel()); o.data.update()
def weld(e, keep=()):
    'сварить неподвижные части под одной пустышкой в одну сетку: кадр считается в разы быстрее'
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); V, F, M, S_, mats, n = [], [], [], [], [], 0; I = e.matrix_world.inverted(); L = [o for o in e.children_recursive if o.type == 'MESH' and o not in keep and not any(m and m.name.startswith(('flame', 'fire', 'arc')) for m in o.data.materials)]
    for o in L:
        q = o.evaluated_get(dg); me = q.to_mesh(); T = I @ o.matrix_world; fl = T.determinant() < 0; k = len(me.vertices); a = np.empty(k * 3, 'f'); me.vertices.foreach_get('co', a); T = np.array(T); V.append(a.reshape(-1, 3) @ T[:3, :3].T + T[:3, 3]); mt = o.data.materials[0]
        if mt not in mats: mats.append(mt)
        uv = me.uv_layers.active.data if me.uv_layers else None; sh = me.attributes.get('sharp_face')
        for p in me.polygons: v = list(p.vertices); F.append([n + i for i in (v[::-1] if fl else v)]); M.append(mats.index(mt)); S_.append(p.use_smooth); 
        n += k; q.to_mesh_clear()
    U = []
    for o in L:
        q = o.evaluated_get(dg); me = q.to_mesh(); T = I @ o.matrix_world; fl = T.determinant() < 0; ul = me.uv_layers.active.data if me.uv_layers else None
        for p in me.polygons: r = [tuple(ul[i].uv) if ul else (0, 0) for i in p.loop_indices]; U += r[::-1] if fl else r
        q.to_mesh_clear()
    me = bpy.data.meshes.new('w'); me.from_pydata(np.concatenate(V).tolist(), [], F); [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index', M); me.polygons.foreach_set('use_smooth', S_); l = me.uv_layers.new(name='uv')
    if len(l.data) == len(U): l.data.foreach_set('uv', np.array(U, 'f').ravel())
    me.update(); me.set_sharp_from_angle(angle=math.radians(35)); w = bpy.data.objects.new('w', me); add(w); w.parent = e; [bpy.data.objects.remove(o) for o in L]; return w
def mods(o, bevel=0., seg=3, sub=0, solid=0.):
    if solid: q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = solid; q.offset = 0
    if bevel: q = o.modifiers.new('b', 'BEVEL'); q.width = bevel; q.segments = seg; q.limit_method = 'ANGLE'; q.angle_limit = math.radians(28); q.harden_normals = True
    if sub: q = o.modifiers.new('u', 'SUBSURF'); q.levels = q.render_levels = sub
    return o
def lathe(prof, m, n=64, parent=True, auto=40, a0=0., a1=TAU):
    'тело вращения вокруг Z: профиль [(радиус, высота)]'
    P = np.array(prof, float); k = len(P); full = abs(a1 - a0 - TAU) < 1e-6; q = n if full else n + 1; a = a0 + (a1 - a0) * np.arange(q) / n
    V = np.stack([np.outer(np.cos(a), P[:, 0]), np.outer(np.sin(a), P[:, 0]), np.tile(P[:, 1], (q, 1))], -1).reshape(-1, 3)
    F = [(i * k + j, ((i + 1) % q) * k + j, ((i + 1) % q) * k + j + 1, i * k + j + 1) for i in range(n) for j in range(k - 1)]
    uv = np.stack([np.repeat(np.arange(q) / n, k), np.tile(np.linspace(0, 1, k), q)], -1); return mesh(V, F, m, parent=parent, uv=uv, auto=auto)
def smooth_line(P, n=64, closed=False):
    'сплайн Катмулла по точкам'
    P = np.array(P, float); k = len(P); T = np.linspace(0, k if closed else k - 1, n, endpoint=not closed); i = np.minimum(np.floor(T).astype(int), k - 1 if closed else k - 2); u = (T - i)[:, None]
    g = (lambda j: P[j % k]) if closed else (lambda j: np.where((j < 0)[:, None], 2 * P[0] - P[1], np.where((j >= k)[:, None], 2 * P[-1] - P[-2], P[np.clip(j, 0, k - 1)])))
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2); return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)
def tube_v(P, R, n=10, closed=False):
    P = np.asarray(P, float); k = len(P); R = np.atleast_1d(np.asarray(R, float)); R = np.interp(np.linspace(0, 1, k), np.linspace(0, 1, len(R)), R) if len(R) != k else R; T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    N = np.zeros_like(P); q = np.cross(T[0], (0, 0, 1) if abs(T[0][2]) < .9 else (1, 0, 0)); N[0] = q / np.linalg.norm(q)
    for i in range(1, k): q = N[i - 1] - T[i] * (N[i - 1] @ T[i]); N[i] = q / (np.linalg.norm(q) + 1e-9)
    B = np.cross(T, N); a = np.arange(n) * TAU / n; return (P[:, None] + R[:, None, None] * (np.cos(a)[None, :, None] * N[:, None] + np.sin(a)[None, :, None] * B[:, None])).reshape(-1, 3)
def tube(P, R, m, n=10, closed=False, parent=True, caps=True):
    k = len(P); V = tube_v(P, R, n, closed); F = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % k) * n + (j + 1) % n, ((i + 1) % k) * n + j) for i in range(k if closed else k - 1) for j in range(n)]
    if caps and not closed: F += [tuple(range(n))[::-1], tuple((k - 1) * n + j for j in range(n))]
    uv = np.stack([np.tile(np.arange(n) / n, k), np.repeat(np.linspace(0, 1, k), n)], -1); return mesh(V, F, m, parent=parent, uv=uv)
def torus(R, r, m, n=96, k=16, parent=True): a = np.arange(n) * TAU / n; return tube(np.stack([R * np.cos(a), R * np.sin(a), 0 * a], -1), r, m, k, True, parent)
def ball(r, m, parent=True, p=(0, 0, 0), sub=5):
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=r); me = bpy.data.meshes.new('b'); b.to_mesh(me); b.free(); me.shade_smooth(); me.materials.append(m.mat); o = bpy.data.objects.new('b', me); o.location = p; return add(o, parent)
def extrude(P, d, m, bevel=.05, seg=4, parent=True, smooth=True):
    'контур в плоскости XZ, толщина по Y'
    n = len(P); V = [(x, -d / 2, z) for x, z in P] + [(x, d / 2, z) for x, z in P]; F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    o = mesh(V, F, m, smooth=smooth, parent=parent); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return mods(o, bevel, seg)

# ---------------------------------------------------------------- лепка полем расстояний
class G:
    'сетка для лепки: G(lo, hi, шаг). Функции возвращают расстояние, отрицательное внутри'
    def __init__(s, lo, hi, h=.02):
        s.lo, s.h = np.array(lo, float), h; s.n = [int((b - a) / h) + 2 for a, b in zip(lo, hi)]; ax = [np.arange(n, dtype='f') * h + a for n, a in zip(s.n, lo)]; s.x, s.y, s.z = np.meshgrid(*ax, indexing='ij')
    def at(s, p, rot=None, mir=False):
        x = (np.abs(s.x) if mir else s.x) - p[0]; y, z = s.y - p[1], s.z - p[2]
        if rot is not None: M = np.array(Euler([math.radians(a) for a in rot]).to_matrix().transposed(), 'f'); x, y, z = [M[i, 0] * x + M[i, 1] * y + M[i, 2] * z for i in range(3)]
        return x, y, z
    def ell(s, p, r, rot=None, mir=False):
        x, y, z = s.at(p, rot, mir); a = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); b = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2); return a * (a - 1) / np.maximum(b, 1e-6)
    def ball(s, p, r, mir=False): x, y, z = s.at(p, None, mir); return np.sqrt(x * x + y * y + z * z) - r
    def cone(s, a, b, ra, rb, mir=False):
        'круглая палка с разной толщиной концов'
        x, y, z = s.at(a, None, mir); d = [b[i] - a[i] for i in range(3)]; L = sum(q * q for q in d); u = np.clip((x * d[0] + y * d[1] + z * d[2]) / L, 0, 1); return np.sqrt((x - d[0] * u) ** 2 + (y - d[1] * u) ** 2 + (z - d[2] * u) ** 2) - (ra + (rb - ra) * u)
    def chain(s, P, R, k=.03, mir=False):
        d = None
        for i in range(len(P) - 1): q = s.cone(P[i], P[i + 1], R[i], R[i + 1], mir); d = q if d is None else smin(d, q, k)
        return d
    def box(s, p, r, rot=None, rd=.02, mir=False):
        x, y, z = s.at(p, rot, mir); q = [np.abs(a) - b + rd for a, b in zip((x, y, z), r)]; return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - rd
    def plane(s, p, n, mir=False): x, y, z = s.at(p, None, mir); n = np.array(n, float); n /= np.linalg.norm(n); return x * n[0] + y * n[1] + z * n[2]
    def mesh(s, d, m, iso=0., parent=True, smooth=2):
        import openvdb; g = openvdb.FloatGrid(1e3); g.copyFromArray(np.ascontiguousarray(d.astype('f'))); P, Q = g.convertToQuads(iso); V = P * s.h + s.lo; o = mesh(V, Q, m, parent=parent)
        if smooth: q = o.modifiers.new('s', 'SMOOTH'); q.factor = .5; q.iterations = smooth
        return o
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)

# ---------------------------------------------------------------- пламя и мелочь
def scroll(m, p, u, s, scale=3., det=2., dist=0.):
    'шум, который течёт вдоль Z и замыкается сам на себя: u от 0 до 1 за петлю'
    x, y, z = m.xyz(p); a = m.noise(m.vec(x, y, z + u * s), scale, det, dist=dist); b = m.noise(m.vec(x, y, z + (u - 1.) * s), scale, det, dist=dist); return a * (1. - u) + b * u
class Flame:
    'язык пламени вниз по -Z от нуля: L длина, R радиус; cols от края к раскалённой середине'
    def __init__(s, L, R, cols=('#ff1c00', '#ff6a00', '#ffc21a', '#fff6cc'), k=3.2, parent=None, n=40, cyc=2, wob=.10, seed=0., heat=1., soft=.30, rag=.8, a=1.):
        s.L, s.R, s.cyc, s.wob, s.seed = L, R, cyc, wob, seed; s.n, s.k = n, 48; s.e = empty(parent); m = s.m = Mat('flame'); u = m.val('u'); uu, v, _ = m.uv(); f = 1. - m.face(); q = scroll(m, m.obj(), u, 1.5 * L, 2.3 / R ** .6, 3., .6) - .5
        h = (f ** 1.3 * (1.12 - v * .85) + q * rag * (.35 + v)) * heat; m.fx(m.ramp(h, (.10, cols[0]), (.34, cols[1]), (.60, cols[2]), (.88, cols[3])), .9 + h * k, m.step(.03, soft, h) * m.step(1., .82, v) * a)
        s.o = lathe([(1, -j / (s.k - 1)) for j in range(s.k)], m, n, auto=None); s.o.parent = s.e; s.o.visible_shadow = False; s.v = np.linspace(0, 1, s.k)
    def pose(s, t, k=1.):
        a = np.arange(s.n) * TAU / s.n; v = s.v; L = s.L * k * (1 + .08 * sin(TAU * (s.cyc * t + s.seed)))
        r = np.sqrt(np.clip(np.sin(np.clip(v ** .60, 0, 1) * pi), 0, 1)) * (1 - v * .45) * 1.25; r = np.maximum(r, np.interp(v, [0, .12, 1], [.78, 0, 0])); r[-1] = .002
        w = s.wob * v[None] * (np.sin(TAU * (v[None] * 2.2 - s.cyc * t + s.seed)) + .6 * np.sin(TAU * (v[None] * 3.7 - 2 * s.cyc * t + s.seed * 3) + 2 * a[:, None])); o = s.wob * v * np.sin(TAU * (v * 1.4 - s.cyc * t + s.seed + .3)) * s.R * 1.4
        rr = s.R * r[None] * (1 + w); V = np.stack([rr * np.cos(a)[:, None] + o, rr * np.sin(a)[:, None] + .6 * np.roll(o, 5), np.tile(-v * L, (s.n, 1))], -1).reshape(-1, 3); move(s.o, V); s.m.put(u=(s.cyc * t + s.seed) % 1)
class Fire:
    'настоящий огонь: светящийся объём вниз по -Z от нуля. L длина, R радиус у сопла, sp насколько шире посередине; cols от холодного края к середине'
    def __init__(s, L, R, cols=('#c01000', '#ff3c00', '#ff9a10', '#ffe9a0'), k=26., den=9., parent=None, cyc=2, seed=0., sp=1.15, turb=.55, rag=1., scale=1., nose=.0, core=1.):
        s.cyc, s.seed = cyc, seed; s.e = empty(parent); m = s.m = Mat('fire'); u = m.val('u'); s.w = m.val('w', 1.); p = m.obj(); x, y, z = m.xyz(p); v = z * (-1. / L); q = scroll(m, p * (1., 1., .42), u, L * .9, 1.7 * scale / R ** .75, 4., .4); q2 = scroll(m, p * (1., 1., .42) + (7., 3., 0.), u, L * .9, 1.7 * scale / R ** .75, 2.)
        dx, dy = (q - .5) * turb * R * 3.2, (q2 - .5) * turb * R * 3.2; v0 = m.math('MAXIMUM', v, 0.); X1, Y1 = x + dx * v0, y + dy * v0; r = m.math('SQRT', X1 * X1 + Y1 * Y1) / R
        pr = m.step(-nose - .02, .10, v) * (1. - m.step(.04, .42, v) * (1. - sp)) * m.math('POWER', m.math('MAXIMUM', 1.02 - v, 0.), .75); f = 1. - r / m.math('MAXIMUM', pr, .02); f = f + (q - .5) * rag * (.25 + v0 * 1.6); d = m.step(.02, .55, f) * m.step(1.02, .86, v) * m.step(-nose - .02, -nose + .02, v)
        h = m.math('MINIMUM', f * (1.25 - v * .85) * core * (.42 + m.step(.28, .68, q2) * .85), 1.); n = m.node('ShaderNodeEmission'); m.set(n.inputs[0], m.ramp(h, (.08, cols[0]), (.30, cols[1]), (.55, cols[2]), (.85, cols[3]))); m.set(n.inputs[1], d * (.12 + h * h * 1.5) * k * s.w)
        a = m.node('ShaderNodeVolumeAbsorption'); a.inputs[0].default_value = (0, 0, 0, 1); m.set(a.inputs[1], d * den); g = m.node('ShaderNodeAddShader'); m.t.links.new(n.outputs[0], g.inputs[0]); m.t.links.new(a.outputs[0], g.inputs[1]); m.t.links.new(g.outputs[0], m.out.inputs[1])
        w = R * max(1, sp) * 1.9; s.o = lathe([(0, nose * L + .02), (w * .75, nose * L + .02), (w, -.25 * L), (w, -.8 * L), (w * .5, -1.05 * L), (0, -1.05 * L)], m, 24, auto=None); b = bmesh.new(); b.from_mesh(s.o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(s.o.data); b.free(); s.o.parent = s.e; s.o.visible_shadow = False
    def pose(s, t, k=1.): s.m.put(u=(s.cyc * t + s.seed) % 1, w=k * (1 + .12 * sin(TAU * (s.cyc * t + s.seed))))
class Sparks:
    'искры: каждая летит по своей дороге и гаснет, петля замкнута. path(i, u) -> точка, u от 0 до 1'
    def __init__(s, n, path, col, r=.016, k=14., cyc=1, parent=None, seed=1, env=None):
        s.R = np.random.default_rng(seed); s.p, s.cyc, s.env = path, cyc, env or (lambda u: sin(pi * u) ** .6); s.ph = s.R.random(n); s.r = r * (.6 + .9 * s.R.random(n)); m = glow(col, k); s.o = [ball(1, m, p=(0, 0, 0), sub=2) for _ in range(n)]
        for o in s.o: o.parent = parent or ROOT; o.visible_shadow = False
    def pose(s, t):
        for i, o in enumerate(s.o): u = (s.cyc * t + s.ph[i]) % 1; o.location = s.p(i, u); o.scale = (max(1e-4, s.r[i] * s.env(u)),) * 3
class Arc:
    'электрическая дуга между точками: steps изломов за петлю, тонкая раскалённая нить, цветная оболочка и две ветки'
    def __init__(s, col, r=.02, k=7., n=30, jit=.09, steps=8, seed=0, parent=None, core='#f4fbff', br=2):
        s.r, s.n, s.jit, s.steps, s.br = r, n, jit, steps, br; g = np.random.default_rng(seed); q = np.linspace(0, 1, n)
        def fr(m, a=1.): return sum(w * np.stack([np.interp(q, np.linspace(0, 1, c), g.normal(size=c)) for _ in range(3)], -1) for c, w in ((5, 1.), (10, .62), (19, .42), (n, .20))) * a
        s.J = np.array([[fr(0) for _ in range(1 + br)] for _ in range(steps)]); s.B = g.random((steps, 1 + br, 4)); s.o = []
        for c, kk, w, al in ((col, k * .5, 2.6, .55), (core, k, .62, 1.)):
            m = Mat('arc'); m.fx(c, kk, 1. if al == 1 else (1. - m.face()) ** 2.5 * al)
            for j in range(1 + br):
                o = tube(np.stack([q] * 3, -1), .01, m, 6); o.visible_shadow = False; s.o.append((o, w, j))
                if parent: o.parent = parent
    def pose(s, t, P, amp=1., on=1.):
        i = int(t * s.steps + 1e-6) % s.steps; P = smooth_line(P, s.n) if len(P) != s.n else np.array(P, float); u = np.linspace(0, 1, s.n); W = np.minimum(1, np.minimum(u, 1 - u) * 6)[:, None]; L = np.linalg.norm(P[-1] - P[0]) + .3; Q = []
        Q.append((P + s.J[i, 0] * s.jit * amp * W, s.r * (.55 + .45 * np.sin(pi * u)) * on * (.75 + .5 * s.B[i, 0, 0])))
        for j in range(1, 1 + s.br): b = s.B[i, j]; k = int((.15 + .6 * b[0]) * (s.n - 1)); a = Q[0][0][k]; d = P[min(s.n - 1, k + 6)] - P[max(0, k - 2)]; d = d / (np.linalg.norm(d) + 1e-6) + s.J[i, j, 9] * .45; e = a + d * L * (.16 + .22 * b[1]); Q.append((a + (e - a) * u[:, None] + s.J[i, j] * s.jit * amp * .5 * u[:, None], s.r * .62 * (1 - u) * on))
        for o, w, j in s.o: move(o, tube_v(Q[j][0], np.maximum(Q[j][1] * w, 1e-4), 6))
def poly_sdf(x, z, P):
    'расстояние до многоугольника на плоскости'
    P = np.array(P, 'f'); d = np.full_like(x, 1e9); s = np.ones_like(x)
    for i in range(len(P)):
        a, b = P[i], P[i - 1]; ex, ez = b - a; wx, wz = x - a[0], z - a[1]; u = np.clip((wx * ex + wz * ez) / (ex * ex + ez * ez), 0, 1); d = np.minimum(d, (wx - ex * u) ** 2 + (wz - ez * u) ** 2)
        c1, c2, c3 = z >= a[1], z < b[1], ex * wz > ez * wx; s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)
def part(z, k, m, off=(0, 0, 0), auto=None):
    'деталь из src/*.npz вместе с затенением щелей (в материале m.occ())'
    o = mesh(z['v' + k].astype('f') - np.array(off, 'f'), z['f' + k], m, auto=auto); a = o.data.attributes.new('occ', 'FLOAT', 'POINT'); a.data.foreach_set('value', z['o' + k].astype('f') / 255); return o
def bare(o): 'своя деталь с материалом из part(): щелей нет'; a = o.data.attributes.new('occ', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.ones(len(o.data.vertices), 'f')); return o
def glb(path):
    'чужая модель одной сеткой: точки и треугольники, без чужих материалов'
    S = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); N = [o for o in bpy.data.objects if o not in S]; R = []
    for o in N:
        if o.type != 'MESH': continue
        me = o.data; me.calc_loop_triangles(); V = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); M = np.array(o.matrix_world); T = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get('vertices', T); R.append((o.name, V @ M[:3, :3].T + M[:3, 3], T.reshape(-1, 3), [x.name for x in me.materials if x]))
    for o in N: bpy.data.objects.remove(o)
    return R
