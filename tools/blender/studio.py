"""Студия для просмотра машин в Blender. Запуск:
blender -b -P studio.py -- <cars.json|файл.npz> <папка> <машины, напр. MD> [zebra|look] [ширина] [виды]"""
import bpy, sys, os, math, re
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glbio
SP = dict(C='spC', F='spB', M='spM', R='spA', T='spT', K='spW', G='spC', D='spB', L='spC', H='spW', A='spB', W='spM', X='spC', O='spW', P='spT', S='spA')
PAINT = dict(C=0xb30b10, F=0x0b2f86, M=0xd98d06, R=0x1450b8, T=0x3a4a28, K=0x0a4a2c, G=0xd9480f, D=0xe9e6dc, L=0x0b5fa8, H=0x5a0f7a, A=0x7fae12, W=0x12305c, X=0xd4d8dc, O=0x8c1420, P=0xc4161c, S=0xe6e6e8)
RIM = dict(C=0x8b9097, F=0x1c1e21, M=0xb9bcc0, R=0xe8e4da, T=0x8d9094, K=0xd5d8db, G=0x1a1c1f, D=0xd9b04a, L=0x24272b, H=0xd5d8db, A=0x23262a, W=0xc9ccd0, X=0x2b2e33, O=0xe2e4e6, P=0xc9ccd0, S=0x3a3d40)
CAL = dict(C=0xd81a1f, M=0xb00f14, G=0xe0b010, L=0xc4161c, A=0xe0b010, W=0x1450b8, X=0xc4161c)
VIEWS = dict(a=(38, 1.15, 6.3, 0), b=(144, 1.45, 6.3, 0), s=(90, .85, 7.0, 0), f=(4, .8, 5.8, 0), r=(176, 1.0, 5.8, 0), t=(60, 4.6, 5.2, 0), h=(24, .95, 3.0, 1.9), l=(156, 1.0, 3.0, -1.9), w=(80, .5, 2.4, 1.4), d=(84, .62, 2.6, .05), e=(18, .35, 2.7, 1.7), j=(0, .22, 3.2, 1.9), q=(62, .55, 1.9, 1.3), k=(118, .55, 1.9, -1.45), g=(58, .75, 1.5, .1))
def lin(h): return tuple(((h >> s & 255) / 255) ** 2.2 for s in (16, 8, 0))
def hubs(root):
    """колёса из car.js/carcfg.js через node не читаем: берём из текста"""
    t = open(os.path.join(root, 'carcfg.js'), encoding='utf8').read(); o = {}
    for m in re.finditer(r"\n  ([A-Z]): \{\s*hubs: \[(.*?)\],\n    R: ([\d.]+),\s*W: \[([\d., ]+)\]", t, re.S):
        v = [float(x) for x in re.findall(r'-?[\d.]+', m[2])]; o[m[1]] = ([v[i:i + 2] for i in range(0, 8, 2)], float(m[3]), [float(x) for x in m[4].split(',')])
    for k in 'CGAWXL': o[k] = ([[.945, 1.575], [-.945, 1.575], [.93, -1.4], [-.93, -1.4]], .362, [1, 1.13])
    for k, r in dict(M=.375, R=.362, D=.352, O=.376, K=.344).items(): o[k] = (o[k][0], r, o[k][2])
    return o
def tomesh(name, q):
    P = q['P']; me = bpy.data.meshes.new(name); n = len(P); I = q['I']; f = len(I)
    me.vertices.add(n); me.vertices.foreach_set('co', np.c_[P[:, 0], -P[:, 2], P[:, 1]].astype('f4').ravel())
    me.loops.add(f * 3); me.loops.foreach_set('vertex_index', I.ravel().astype('i4')); me.polygons.add(f); me.polygons.foreach_set('loop_start', np.arange(0, f * 3, 3, 'i4'))
    me.polygons.foreach_set('use_smooth', np.ones(f, '?')); me.update()
    N = q['N']; me.normals_split_custom_set_from_vertices(np.c_[N[:, 0], -N[:, 2], N[:, 1]].tolist())
    if 'ao' in q: me.attributes.new('ao', 'FLOAT', 'POINT').data.foreach_set('value', q['ao'].astype('f4'))
    if 'col' in q: me.attributes.new('vc', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', q['col'].astype('f4').ravel())
    return me
def material(n, i, zebra):
    m = bpy.data.materials.new(n); m.use_nodes = True; T = m.node_tree; b = T.nodes['Principled BSDF']; g = lambda k, v: b.inputs[k].__setattr__('default_value', v)
    S = dict(paint1=(lin(PAINT[i]), .55, .28, 1), paint2=((.012, .013, .015) if i in 'CGALXW' else (.75, .72, .66), .2, .35, 1), trim=((.018, .019, .02), .1, .55, 0), accent=(lin(0x3a1713), 0, .7, 0), gap=((.004,) * 3, 0, .85, 0), inner=((.008,) * 3, 0, .9, 0), gloss=((.004,) * 3, .1, .12, 1), mirror=((.9,) * 3, 1, .02, 0), chrome=((.62,) * 3, 1, .1, 0), pipe=(lin(0x9c8672), 1, .24, 0), disc=((.42,) * 3, 1, .3, 0), rim=(lin(RIM[i]), .95, .25, .5), rimlip=(lin(RIM[i]), .95, .2, .5), rim2=((.012,) * 3, .7, .35, 0), nut=(lin(0xb3161b), .9, .3, 0), tyre=((.012,) * 3, 0, .82, 0), caliper=(lin(CAL.get(i, 0x303236)), 0, .35, 1), carbon=((.012,) * 3, .2, .4, 1), glass=((.01, .014, .016), 0, .02, 1), head=((.6, .65, .7), .5, .1, 1), brake=((.25, .003, .003), 0, .1, 1), signal=((.5, .1, 0), 0, .25, 0), lens=((.9, .95, 1), 0, .02, 1), lensr=((.35, .004, .004), 0, .03, 1), suit=(lin(0xb5121a), 0, .85, 0), helmet=((.02,) * 3, 0, .25, 1), dash=((.01,) * 3, 0, .4, 0)).get(n, ((.03,) * 3, 0, .5, 0))
    c, me, r, cc = S
    if zebra and n in ('paint1', 'paint2'): c, me, r, cc = (1, 1, 1), 1, .02, 0
    g('Base Color', (*c, 1)); g('Metallic', me); g('Roughness', r); g('Coat Weight', cc); g('Coat Roughness', .03)
    if n == 'glass': g('Alpha', .72)
    if n in ('lens', 'lensr'): g('Alpha', .14 if n == 'lens' else .42)
    if n in ('head', 'brake'): g('Emission Color', (.85, .92, 1, 1) if n == 'head' else (1, .02, .01, 1)); g('Emission Strength', 2.2 if n == 'head' else 1.6)
    if not zebra:
        a = T.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'ao'; mx = T.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = .85; mx.inputs[6].default_value = (*c, 1); T.links.new(a.outputs['Fac'], mx.inputs[7]); T.links.new(mx.outputs[2], b.inputs['Base Color'])
    return m
def light(sc, zebra):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; T = w.node_tree; bg = T.nodes['Background']
    if zebra:
        tc = T.nodes.new('ShaderNodeTexCoord'); wv = T.nodes.new('ShaderNodeTexWave'); wv.bands_direction = 'Z'; wv.inputs['Scale'].default_value = 3.; cr = T.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .46; cr.color_ramp.elements[1].position = .54
        T.links.new(tc.outputs['Generated'], wv.inputs['Vector']); T.links.new(wv.outputs[len(wv.outputs) - 1], cr.inputs[0]); T.links.new(cr.outputs[0], bg.inputs[0]); return
    bg.inputs['Color'].default_value = (.05, .055, .07, 1); bg.inputs['Strength'].default_value = .8
    def area(loc, to, sx, sy, e, col=(1, 1, 1)):
        l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = e; l.color = col; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    area((0, 0, 4.2), (0, 0, 0), 1.4, 6, 420); area((4.5, -2.5, 2.2), (0, 0, .5), 5, .7, 260); area((-4.5, 1.5, 2.2), (0, 0, .5), 5, .7, 200, (.75, .85, 1)); area((0, -6, 1.6), (0, 0, .5), 4, .5, 170); area((0, 6, 1.8), (0, 0, .5), 4, .5, 170, (1, .8, .7))
    bpy.ops.mesh.primitive_plane_add(size=60); f = bpy.context.object; m = bpy.data.materials.new('fl'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.02, .021, .024, 1); b.inputs['Roughness'].default_value = .22; f.data.materials.append(m)
def scene(zebra=False, w=720, spp=24):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = not zebra; sc.cycles.max_bounces = 5; sc.render.engine = 'CYCLES' if zebra or os.environ.get('CPU') else 'BLENDER_EEVEE'; sc.eevee.use_raytracing = True; sc.eevee.taa_render_samples = 24; sc.render.threads_mode = 'FIXED'; sc.render.threads = 4
    sc.render.resolution_x = w; sc.render.resolution_y = int(w * .5); sc.view_settings.view_transform = 'Standard' if zebra else 'AgX'; sc.render.image_settings.file_format = 'JPEG'; light(sc, zebra)
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(c); sc.camera = c; c.data.lens = 50; return sc
def show(sc, parts, i, H, zebra=False, wheels=True):
    """ставит машину i на площадку, возвращает объекты"""
    ob = []; mt = {}
    def add(n, q, M=None):
        k = n.split('_')[-1]; me = bpy.data.meshes.get(n) or tomesh(n, q)
        if k not in mt: mt[k] = material(k, i, zebra)
        if not me.materials: me.materials.append(mt[k])
        o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); ob.append(o)
        if M is not None: o.location, o.scale, o.rotation_euler = M
    for n, q in parts.items():
        L, p, k = n.split('_')
        if L == 'L0' and (re.fullmatch(i + r'k?(in|st|[buhtlrmnw])?', p) or (i in 'CGAWXL' and p == 'Cin')): add(n, q)
    if wheels:
        hb, R, W = H[i]
        for j, (x, z) in enumerate(hb):
            s = R / .362
            for n, q in parts.items():
                p = n.split('_')[1]
                if n[:2] == 'L0' and p in ('wheel', 'disc', 'caliper', SP[i]): add(n, q, ((x, -z, R), (W[j > 1], s, s), (0, 0, math.pi if x < 0 else 0)))
    return ob
def shoot(sc, i, out, views, tag=''):
    c = sc.camera
    for v in views:
        an, h, d, dz = VIEWS[v]; an = math.radians(an); t = Vector((0, -dz, .55)); c.location = (t.x + math.sin(an) * d, t.y - math.cos(an) * d, h); c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{out}/{i}{v}{tag}.jpg'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; src, out, ids = a[:3]; zb = (a[3:4] or ['look'])[0] == 'zebra'; w = int((a[4:5] or [720])[0]); vs = (a[5:6] or ['ab'])[0]
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game'); H = hubs(root); sc = scene(zb, w, 10 if zb else 24)
    P = glbio.load_npz(src) if src.endswith('.npz') else glbio.load(src, lambda n: n[:2] == 'L0'); os.makedirs(out, exist_ok=True)
    for i in ids:
        ob = show(sc, P, i, H, zb); shoot(sc, i, out, vs, '_z' if zb else '')
        for o in ob: bpy.data.objects.remove(o)
        for m in list(bpy.data.meshes):
            if m.users == 0: bpy.data.meshes.remove(m)
