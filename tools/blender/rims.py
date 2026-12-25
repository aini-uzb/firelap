"""Настоящие диски шести машин под общую шину: run.sh rims.py -- rout/rims.npz [снимок]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from real import *
# материал исходника -> материал игры; что лежит глубже спиц (бочка) не берём: обод общий
RM = dict(A={'Material.011': 'rim', 'Material.003': 'chrome'}, W={'Metal_Aluminum': 'rim', 'Metal_Steel': 'chrome'}, G={'Metal-gray-smaller.001': 'rim', 'metal-dark-gray': 'rim2', 'MetalStainlessSteelBrushedElongated005_2K': 'chrome'}, X={'carbon': 'rim', 'black_m': 'rim2'}, L={'Material': 'rim', 'czarny_mat': 'rim2'}, C={'RoughMirror': 'rim', 'Mirror': 'chrome', 'material_14': 'rim2'})
def make(i):
    z = np.load(f'{M_}/rim_{i}.npz'); k, xo = float(z['k']), float(z['xo']); D = {}
    for f in z.files:
        if '|' in f: m, a = f.split('|'); D.setdefault(m, {})[a] = z[f]
    o = collections.defaultdict(list)
    for m, q in D.items():
        g = RM[i].get(re.sub(r'\.\d+$', '', m), RM[i].get(m))
        if not g: continue
        q = dict(P=q['P'].astype('f8'), N=q['N'].astype('f8'), I=q['I']); q['P'] = q['P'] * k; q['P'][:, 0] += .121 - xo * k
        for p in pieces(q):
            r = np.hypot(p['P'][:, 1], p['P'][:, 2]); 
            if p['P'][:, 0].max() < .012: continue # тормоза и бочка
            c = p['P'][p['I']].mean(1); rc = np.hypot(c[:, 1], c[:, 2]); n = np.cross(p['P'][p['I'][:, 1]] - p['P'][p['I'][:, 0]], p['P'][p['I'][:, 2]] - p['P'][p['I'][:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
            keep = ~((rc > .2425) & (c[:, 0] < .088)) & (rc < .2600) & (c[:, 0] > -.02); p = {**p, 'I': p['I'][keep]}
            if len(p['I']): o[g].append(p)
    return {g: merge(v) for g, v in o.items()}
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; R = {}; W8 = glbio.load_npz(os.path.join(HERE, 'wheels.npz'))
    for i in 'AWGXC': # у LaFerrari диск свой, из wheels.py
        if not os.path.exists(f'{M_}/rim_{i}.npz'): continue
        nm = RIMS[i][0]; q = make(i); t = sum(len(v['I']) for v in q.values()); print(i, nm, {g: len(v['I']) for g, v in q.items()}, 'x', round(min(v['P'][:, 0].min() for v in q.values()), 3), round(max(v['P'][:, 0].max() for v in q.values()), 3), 'r', round(max(np.hypot(v['P'][:, 1], v['P'][:, 2]).max() for v in q.values()), 3))
        for lod, lim in (('L0', 7500), ('L1', 900)):
            S = {f'{lod}_{nm}_{g}': reduce(v, max(40, int(lim * len(v['I']) / t))) for g, v in q.items()}; base = [v for k, v in W8.items() if k.startswith(lod) and k.split('_')[1] in ('wheel', 'disc', 'caliper')]; b = cast_bvh(base + list(S.values()))
            for k, v in S.items(): R[k] = ao(v, b, 26 if lod == 'L0' else 14, .16, .92)
    glbio.save_npz(R, a[0])
    if len(a) > 1:
        sc = studio.scene(False, 1500, 24); sc.render.resolution_y = 520; j = 0
        for i in 'AWGXLC':
            nm = RIMS[i][0]
            if f'L0_{nm}_rim' not in R and i != 'L': continue
            for n, q in {**W8, **R}.items():
                if n[:2] == 'L0' and n.split('_')[1] in ('wheel', 'disc', 'caliper', nm):
                    me = studio.tomesh(n + i, q); k = n.split('_')[-1]; me.materials.append(studio.material(k, i, False)); ob = bpy.data.objects.new(n + i, me); sc.collection.objects.link(ob); ob.location = (0, 0, .362); ob.rotation_euler = (0, 0, -math.pi / 2 - .35); ob.location.x = -2.1 + j * .84
            j += 1
        c = sc.camera; c.location = (0, -5.2, .75); c.data.lens = 62; c.rotation_euler = (Vector((0, 0, .36)) - c.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = a[1]; bpy.ops.render.render(write_still=True)
