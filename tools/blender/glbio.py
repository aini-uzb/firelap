"""Чтение и запись game/assets/cars.json (gzip+base64 внутри GLB) без штатного импорта Blender.
Деталь: dict(P, N, I, ao, col, uv) в координатах машины: x вправо, y вверх, z вперёд, метры.
Имя детали: L0_<часть>_<материал> (L0 вблизи, L1 вдали)."""
import json, struct, base64, gzip, re
import numpy as np
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
MX = {5120: 127., 5121: 255., 5122: 32767., 5123: 65535.}

def raw(path):
    d = json.load(open(path, encoding='utf8')); d = d[0] if isinstance(d, list) else d
    b = base64.b64decode(d['b64']); return gzip.decompress(b) if d.get('gz') else b

def load(path, want=None):
    """want(имя) -> bool: какие детали читать"""
    b = raw(path) if str(path).endswith('.json') else open(path, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); B = memoryview(b)[28 + n:]
    def acc(i, norm=True):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); c = NC[a['type']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or t.itemsize * c
        if st == t.itemsize * c: x = np.frombuffer(B, t, a['count'] * c, o).reshape(-1, c)
        else:
            q = np.frombuffer(B, 'u1', st * (a['count'] - 1) + t.itemsize * c, o); q = np.concatenate([q, np.zeros(st * a['count'] - len(q), 'u1')]).reshape(-1, st)
            x = q[:, :t.itemsize * c].copy().view(t).reshape(-1, c)
        return x.astype('f4') / MX[a['componentType']] if a.get('normalized') and norm else x
    out = {}
    for x in g['nodes']:
        if 'mesh' not in x or (want and not want(x['name'])): continue
        p = g['meshes'][x['mesh']]['primitives'][0]; a = p['attributes']; k = x['name']
        P = acc(a['POSITION']) * np.array(x.get('scale', [1, 1, 1]), 'f4') + np.array(x.get('translation', [0, 0, 0]), 'f4')
        N = acc(a['NORMAL']); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
        q = dict(P=P.astype('f4'), N=N.astype('f4'), I=acc(p['indices']).ravel().astype('i4').reshape(-1, 3))
        if '_AO' in a: q['ao'] = acc(a['_AO']).ravel()
        if 'COLOR_0' in a: q['col'] = acc(a['COLOR_0'])[:, :3]
        if 'TEXCOORD_0' in a: q['uv'] = acc(a['TEXCOORD_0']).astype('f4')
        out[k] = join(out[k], q) if k in out else q
    return out

def join(*L):
    """несколько кусков одной детали в один"""
    L = [q for q in L if q is not None and len(q['I'])]
    if len(L) < 2: return L[0] if L else None
    n = np.cumsum([0] + [len(q['P']) for q in L]); K = set.intersection(*(set(q) for q in L)) - {'I'}
    return {**{k: np.concatenate([q[k] for q in L]) for k in K}, 'I': np.concatenate([q['I'] + b for q, b in zip(L, n)]).astype('i4')}

def split(q, lim=65000):
    """режет деталь, если вершин больше, чем влезает в 16 бит"""
    if len(q['P']) <= lim: return [q]
    h = len(q['I']) // 2; r = []
    for I in (q['I'][:h], q['I'][h:]):
        u, i = np.unique(I, return_inverse=True); r += split({**{k: v[u] for k, v in q.items() if k != 'I'}, 'I': i.reshape(-1, 3).astype('i4')}, lim)
    return r

def dump(parts, path):
    """пишет GLB (.glb) или готовый cars.json"""
    J = dict(asset=dict(version='2.0', generator='polnyy krug'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], accessors=[], bufferViews=[], materials=[], meshes=[], nodes=[], scene=0, scenes=[dict(nodes=[])], buffers=[{}])
    bl = []; pos = 0; mats = {}
    def view(x, tgt, st=None):
        nonlocal pos
        x = x.tobytes(); x += b'\0' * (-len(x) % 4); J['bufferViews'].append({**dict(buffer=0, byteOffset=pos, byteLength=len(x), target=tgt), **({'byteStride': st} if st else {})}); bl.append(x); pos += len(x); return len(J['bufferViews']) - 1
    def acc(v, ct, ty, n, o=0, **k): J['accessors'].append(dict(bufferView=v, byteOffset=o, componentType=ct, type=ty, count=n, **k)); return len(J['accessors']) - 1
    for name, q0 in parts.items():
        for q in split(q0):
            if not len(q['I']): continue
            P = q['P'].astype('f8'); lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; s = float(max((hi - lo).max() / 2, 1e-5)); n = len(P)
            has = 'col' in q; st = 24 if has else 20; V = np.zeros((n, st), 'u1')
            V[:, 0] = np.round(np.clip(q.get('ao', np.ones(n)), 0, 1) * 255)
            ip = np.round((P - c) / s * 32767).clip(-32767, 32767).astype('<i2'); V[:, 4:10] = ip.view('u1').reshape(n, 6)
            nn = q['N'] / np.maximum(np.linalg.norm(q['N'], axis=1, keepdims=True), 1e-6); V[:, 12:18] = np.round(nn * 32767).astype('<i2').copy().view('u1').reshape(n, 6)
            if has: V[:, 20:23] = np.round(np.clip(q['col'], 0, 1) * 255)
            v = view(V, 34962, st)
            at = dict(_AO=acc(v, 5121, 'SCALAR', n, 0, normalized=True), POSITION=acc(v, 5122, 'VEC3', n, 4, normalized=True, min=ip.min(0).tolist(), max=ip.max(0).tolist()), NORMAL=acc(v, 5122, 'VEC3', n, 12, normalized=True))
            if has: at['COLOR_0'] = acc(v, 5121, 'VEC3', n, 20, normalized=True)
            if 'uv' in q: at['TEXCOORD_0'] = acc(view(q['uv'].astype('<f4'), 34962), 5126, 'VEC2', n)
            i = acc(view(q['I'].ravel().astype('<u2'), 34963), 5123, 'SCALAR', q['I'].size)
            mt = name.split('_')[-1]
            if mt not in mats: mats[mt] = len(J['materials']); J['materials'].append(dict(name=mt, pbrMetallicRoughness={}))
            J['meshes'].append(dict(name=name, primitives=[dict(attributes=at, indices=i, material=mats[mt], mode=4)]))
            J['scenes'][0]['nodes'].append(len(J['nodes'])); J['nodes'].append(dict(name=name, mesh=len(J['meshes']) - 1, translation=[float(x) for x in c], scale=[s, s, s]))
    J['buffers'][0]['byteLength'] = pos; h = json.dumps(J, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); bn = b''.join(bl)
    b = b'glTF' + struct.pack('<II', 2, 28 + len(h) + len(bn)) + struct.pack('<I', len(h)) + b'JSON' + h + struct.pack('<I', len(bn)) + b'BIN\0' + bn
    if str(path).endswith('.json'): json.dump([dict(gz=1, b64=base64.b64encode(gzip.compress(b, 9)).decode())], open(path, 'w'))
    else: open(path, 'wb').write(b)
    return len(b)

def save_npz(parts, path): np.savez_compressed(path, **{f'{k}|{a}': v for k, v in parts.items() for a, v in q_items(v)})
def q_items(q): return q.items()
def load_npz(path):
    z = np.load(path); o = {}
    for k in z.files: a, b = k.split('|'); o.setdefault(a, {})[b] = z[k]
    return o

def comps(q, eps=1e-4):
    """связные куски детали: номер куска для каждой вершины"""
    _, i = np.unique(np.round(q['P'] / eps).astype('i8'), axis=0, return_inverse=True); i = i.ravel(); T = i[q['I']]; l = np.arange(i.max() + 1)
    while True:
        m = l[T].min(1); n = l.copy(); np.minimum.at(n, T.ravel(), np.repeat(m, 3)); n = n[n]
        if (n == l).all(): break
        l = n
    u, r = np.unique(l[i], return_inverse=True); return r.ravel(), len(u)
