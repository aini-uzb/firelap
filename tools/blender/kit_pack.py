"""Кладёт в game/assets/cars.json только обвес (детали L0_k*), всё остальное в файле остаётся байт в байт. python kit_pack.py [папка с kit_*.npz, по умолчанию rout] [A G ...]"""
import glbio, json, struct, gzip, base64, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = f'{HERE}/../../game/assets/cars.json'
def parse(b): n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), memoryview(b)[28 + n:]
def join(files, drop):
    """складывает несколько GLB в один: точки и индексы копируются как есть"""
    J = dict(asset=None, accessors=[], bufferViews=[], materials=[], meshes=[], nodes=[], scene=0, scenes=[dict(nodes=[])], buffers=[{}]); bl = []; pos = 0; mats = {}
    for k, (g, B) in enumerate(files):
        J['asset'] = J['asset'] or g['asset']
        for f in ('extensionsUsed', 'extensionsRequired'): J.setdefault(f, g.get(f, []))
        va = {}; aa = {}
        def view(i):
            nonlocal pos
            if i not in va: v = dict(g['bufferViews'][i]); x = bytes(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]); x += b'\0' * (-len(x) % 4); v.update(byteOffset=pos, buffer=0); va[i] = len(J['bufferViews']); J['bufferViews'].append(v); bl.append(x); pos += len(x)
            return va[i]
        def acc(i):
            if i not in aa: a = dict(g['accessors'][i]); a['bufferView'] = view(a['bufferView']); aa[i] = len(J['accessors']); J['accessors'].append(a)
            return aa[i]
        for x in g['nodes']:
            if 'mesh' not in x or (k == 0 and drop(x['name'])): continue
            m = json.loads(json.dumps(g['meshes'][x['mesh']]))
            for p in m['primitives']:
                p['attributes'] = {a: acc(i) for a, i in p['attributes'].items()}; p['indices'] = acc(p['indices']); mt = g['materials'][p['material']]; n = mt['name']
                if n not in mats: mats[n] = len(J['materials']); J['materials'].append(mt)
                p['material'] = mats[n]
            J['scenes'][0]['nodes'].append(len(J['nodes'])); J['nodes'].append({**x, 'mesh': len(J['meshes'])}); J['meshes'].append(m)
    J['buffers'][0]['byteLength'] = pos; h = json.dumps(J, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); bn = b''.join(bl); return b'glTF' + struct.pack('<II', 2, 28 + len(h) + len(bn)) + struct.pack('<I', len(h)) + b'JSON' + h + struct.pack('<I', len(bn)) + b'BIN\0' + bn
if __name__ == '__main__':
    a = sys.argv[1:]; src = a[0] if a else f'{HERE}/rout'; ids = a[1:] or list('AGCWXL'); P = {}
    for i in ids: P.update(glbio.load_npz(f'{src}/kit_{i}.npz'))
    t = tempfile.mktemp('.glb'); glbio.dump(P, t); new = parse(open(t, 'rb').read()); old = parse(glbio.raw(OUT)); os.remove(t); was = {x['name'] for x in old[0]['nodes']}; drop = lambda n: any(n.startswith(f'L0_k{i}_') for i in ids)
    b = join([old, new], drop); g = parse(b)[0]; now = {x['name'] for x in g['nodes']}; lost = {n for n in was if not drop(n)} - now; assert not lost, lost
    tmp = OUT + '.new'; json.dump([dict(gz=1, b64=base64.b64encode(gzip.compress(b, 9)).decode())], open(tmp, 'w')); os.replace(tmp, OUT)
    print('обвес:', len(P), 'сеток, прежних убрано', sum(drop(n) for n in was), '| остальных', len(now) - len(P), '| файл', os.path.getsize(OUT) >> 20, 'МБ')
