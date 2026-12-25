"""Знак FIRELAP RACING в Blender: тяжёлые литые буквы, FIRE раскалённые, LAP белые, вокруг кольцо огня.
bash tools/blender/run.sh tools/logo/sign.py папка ширина проб [слои]. В папке letters.json (glyph.py)
Слои: on буквы горят, off погашены, fire свет кольца на буквах, ring кольцо. И cam.json: как плоскость кольца легла на картинку"""
import bpy, sys, json, math
import numpy as np
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
A = sys.argv[sys.argv.index('--') + 1:]; D, W, SPP = A[0], int(A[1]), int(A[2]); LAY = (A[3] if len(A) > 3 else 'on,off,fire,ring').split(',')
J = json.load(open(f'{D}/letters.json')); C0 = (J['w'] / 2 + 8, 36); U = .0112
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def coll(n): c = bpy.data.collections.new(n); S.collection.children.link(c); return c
LET, RING, LGT = coll('let'), coll('ring'), coll('lgt')
hexl = lambda h: tuple(((c / 255) / 12.92 if c / 255 <= .04045 else ((c / 255 + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) for i in (1, 3, 5)))
def mat(n, **k):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return m, b
def ramp(m, stops, z0, z1, *socks):
    """цвет по высоте букв, снизу вверх"""
    t = m.node_tree; b = t.nodes['Principled BSDF']; g = t.nodes.new('ShaderNodeNewGeometry'); s = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeMapRange'); c = t.nodes.new('ShaderNodeValToRGB'); r.inputs[1].default_value, r.inputs[2].default_value = z0, z1; t.links.new(g.outputs['Position'], s.inputs[0]); t.links.new(s.outputs['Z'], r.inputs[0]); t.links.new(r.outputs[0], c.inputs[0]); E = c.color_ramp.elements
    E[0].position, E[0].color = stops[0][0], (*hexl(stops[0][1]), 1); E[1].position, E[1].color = stops[-1][0], (*hexl(stops[-1][1]), 1)
    for p, h in stops[1:-1]: e = E.new(p); e.color = (*hexl(h), 1)
    for q in socks: t.links.new(c.outputs[0], b.inputs[q])
Z = lambda v: (v - C0[1]) * U
FACE = {}
m, b = mat('огонь', Roughness=.22, Metallic=.0, Coat_Weight=1.0, Coat_Roughness=.03); ramp(m, [(0, '#ff0a6a'), (.26, '#ff2410'), (.60, '#ff7a00'), (1, '#ffd020')], Z(0), Z(100), 'Emission Color'); b.inputs['Base Color'].default_value = (*hexl('#5a1408'), 1); FACE['fire'] = (m, b, 1.35)
m, b = mat('белый', Roughness=.2, Metallic=.0, Coat_Weight=1.0, Coat_Roughness=.03); ramp(m, [(0, '#8a5cff'), (.34, '#d9c8ff'), (.6, '#ffffff'), (1, '#ffffff')], Z(0), Z(100), 'Emission Color'); b.inputs['Base Color'].default_value = (*hexl('#4a3a80'), 1); FACE['lap'] = (m, b, 1.25)
m, b = mat('подпись', Roughness=.2, Metallic=.0, Coat_Weight=1.0, Coat_Roughness=.03); ramp(m, [(0, '#d9c8ff'), (1, '#ffffff')], Z(-50), Z(-16), 'Emission Color'); b.inputs['Base Color'].default_value = (*hexl('#4a3a80'), 1); FACE['race'] = (m, b, 1.3)
SIDE = dict(fire=mat('бок огня', Base_Color=(*hexl('#8a0a3c'), 1), Roughness=.2, Metallic=.65, Coat_Weight=1.)[0], lap=mat('бок', Base_Color=(*hexl('#4a18c8'), 1), Roughness=.2, Metallic=.65, Coat_Weight=1.)[0])
SIDE['race'] = SIDE['lap']; EDGE = {k: mat('кант ' + k, Base_Color=(*hexl(h), 1), Roughness=.12, Metallic=1.0)[0] for k, h in (('fire', '#ffe0a0'), ('lap', '#e6dcff'), ('race', '#e6dcff'))}
UP = Matrix.Rotation(math.pi / 2, 4, 'X'); F = lambda q: [((a - C0[0]) * U, (b - C0[1]) * U) for a, b in q]
def curve(n, polys, m, ex, bv, off=0, res=4, fill='BOTH'):
    c = bpy.data.curves.new(n, 'CURVE'); c.dimensions = '2D'; c.fill_mode = fill; c.extrude = ex; c.bevel_depth = bv; c.bevel_resolution = res; c.offset = off
    for q in polys: s = c.splines.new('POLY'); s.points.add(len(q) - 1); s.use_cyclic_u = True; [setattr(p, 'co', (*v, 0, 1)) for p, v in zip(s.points, q)]
    o = bpy.data.objects.new(n, c); c.materials.append(m); LET.objects.link(o); return o
for i, l in enumerate(J['letters']):
    P = [F(q) for q, _ in l['poly']]; t = l['tag']; k = l['s']; dp = .24 * k ** .6; bv = .040 * k ** .7
    o = curve(f'тело{i}', P, SIDE[t], dp, bv * .4, -bv * .4); o.matrix_world = Matrix.Translation((0, dp, 0)) @ UP
    o = curve(f'кант{i}', P, EDGE[t], .012, bv, -bv, 3); o.matrix_world = Matrix.Translation((0, -.035, 0)) @ UP
    o = curve(f'лицо{i}', P, FACE[t][0], .010, .012, -bv * 1.35 - .012, 3); o.matrix_world = Matrix.Translation((0, -.035 - bv * 1.02, 0)) @ UP
# ---------- кольцо: плоская лента, по ней бежит огонь
RO, RI = 4.20, 3.84; tilt, roll = 18.5, 8.5; RC = Vector((.0, .12, .06)); RM = Matrix.Translation(RC) @ Matrix.Rotation(math.radians(-roll), 4, 'Y') @ Matrix.Rotation(math.radians(tilt), 4, 'X')
band = mat('лента', Base_Color=(*hexl('#2a0a30'), 1), Roughness=.2, Specular_IOR_Level=.4, Coat_Weight=.5, Coat_Roughness=.06)[0]; gold = mat('кромка', Base_Color=(*hexl('#ffb060'), 1), Roughness=.16, Metallic=1.0)[0]
def annulus(r0, r1, z0, z1, m, n=360):
    v, f = [], []
    for i in range(n): a = 2 * math.pi * i / n; c, s = math.cos(a), math.sin(a); v += [(r0 * c, r0 * s, z0), (r1 * c, r1 * s, z0), (r1 * c, r1 * s, z1), (r0 * c, r0 * s, z1)]
    for i in range(n): j = (i + 1) % n; f += [(i * 4 + k, j * 4 + k, j * 4 + (k + 1) % 4, i * 4 + (k + 1) % 4) for k in range(4)]
    me = bpy.data.meshes.new('к'); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('к', me); me.materials.append(m); RING.objects.link(o); o.matrix_world = RM; return o
annulus(RI, RO, -.03, .03, band); [annulus(r - .012, r + .012, -.042, .042, gold) for r in (RI, RO)]
fire, fb = mat('жар', Base_Color=(0, 0, 0, 1)); fb.inputs['Emission Color'].default_value = (*hexl('#ff7a14'), 1); FR = annulus((RI + RO) / 2 - .018, (RI + RO) / 2 + .018, -.036, .036, fire)
# ---------- камера
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam; S.render.resolution_x = W; S.render.resolution_y = round(W * .4); S.render.resolution_percentage = 100; cam.data.lens = 70; cam.data.sensor_width = 36
pos = Vector((-1.5, -19.2, -2.3)); tgt = Vector((.0, 0, .0)); cam.location = pos; cam.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update()
CI = cam.matrix_world.inverted() @ RM; px = lambda v: (lambda q: [q.x * W, (1 - q.y) * S.render.resolution_y])(world_to_camera_view(S, cam, v))
json.dump(dict(f=cam.data.lens / 36, m=[list(r) for r in CI], W=W, H=S.render.resolution_y, RO=RO, RI=RI, box=[px(Vector(((x - C0[0]) * U, 0, (y - C0[1]) * U))) for x, y in ((0, 100), (J['w'], 0), (J['w'], -50))]), open(f'{D}/cam.json', 'w'))
# ---------- свет
def soft(p, size, col, e, tgt=(0, 0, 0)): l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.color = col; l.energy = e; o = bpy.data.objects.new('l', l); LGT.objects.link(o); o.location = p; o.rotation_euler = (Vector(tgt) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); return o
soft((-1, -6, 7), (12, 1.4), hexl('#ffffff'), 300); soft((-9, -3, 1.5), (1.2, 6), hexl('#ff4fc8'), 300); soft((9, -4, 1), (1.2, 6), hexl('#4a8cff'), 320); soft((0, -5, -7), (10, 1), hexl('#ff7a1a'), 260); soft((0, 5, 5), (10, 2), hexl('#8f6bff'), 260)
wl = bpy.data.worlds.new('w'); S.world = wl; wl.use_nodes = True; bg = wl.node_tree.nodes['Background']; bg.inputs[0].default_value = (*hexl('#3a2490'), 1)
S.render.engine = 'CYCLES'; cy = S.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_denoising = True; cy.max_bounces = 7; cy.sample_clamp_indirect = 6; S.render.film_transparent = True; S.view_settings.view_transform = 'Raw'; im = S.render.image_settings; im.file_format = 'OPEN_EXR'; im.color_depth = '16'; im.color_mode = 'RGBA'; S.render.threads_mode = 'FIXED'; S.render.threads = 8
def vis(c, cam_=True, hide=False):
    for o in c.objects: o.visible_camera = cam_; o.hide_render = hide
def shot(n):
    S.render.filepath = f'{D}/{n}.exr'; bpy.ops.render.render(write_still=True); q = bpy.data.images.load(S.render.filepath); a = np.empty(W * S.render.resolution_y * 4, np.float32); q.pixels.foreach_get(a); np.save(f'{D}/{n}.npy', a.reshape(S.render.resolution_y, W, 4)[::-1].astype(np.float16)); print('готов', n)
f_ = fb.inputs['Emission Strength']
def state(face, lamp, fire_):
    for m, b, e in FACE.values(): b.inputs['Emission Strength'].default_value = e * face
    for o in LGT.objects: o.hide_render = lamp <= 0
    for l in {o.data for o in LGT.objects}: l['e'] = l.get('e', l.energy); l.energy = l['e'] * max(lamp, .001)
    bg.inputs[1].default_value = .3 * lamp; f_.default_value = fire_
if 'on' in LAY: state(1, 1, 0); vis(RING, hide=True); shot('on')
if 'off' in LAY: state(0, .16, 0); vis(RING, hide=True); shot('off')
if 'fire' in LAY: state(0, 0, 80); vis(RING, cam_=False); shot('fire')
if 'ring' in LAY: state(0, .10, 1.1); vis(RING); vis(LET, hide=True); shot('ring')
