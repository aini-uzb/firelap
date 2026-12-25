"""Чтение чужих GLB без загрузчика Blender и запись файла машины game/assets/cars/<id>.glb.
Всё в числах numpy. Координаты glTF совпадают с координатами игры: x влево от водителя, y вверх, z вперёд."""
import json, struct, os, math
import numpy as np
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
MX = {5120: 127., 5121: 255., 5122: 32767., 5123: 65535.}


class Glb:
    """исходник: треугольники россыпью (P, N, U по три угла), у каждого номер материала и предмета"""

    def __init__(s, path):
        b = open(path, 'rb').read()
        n = struct.unpack('<I', b[12:16])[0]
        s.j = json.loads(b[20:20 + n])
        s.b = memoryview(b)[28 + n:]
        s.mats = [s.mat(m) for m in s.j.get('materials', [])] or [s.mat({})]
        s.world()
        s.soup()

    def acc(s, i):
        a = s.j['accessors'][i]
        c = NC[a['type']]
        t = np.dtype(CT[a['componentType']])
        if 'bufferView' not in a:
            x = np.zeros((a['count'], c), t)
        else:
            v = s.j['bufferViews'][a['bufferView']]
            o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
            st = v.get('byteStride') or t.itemsize * c
            if st == t.itemsize * c:
                x = np.frombuffer(s.b, t, a['count'] * c, o).reshape(-1, c)
            else:
                q = np.frombuffer(s.b, 'u1', st * (a['count'] - 1) + t.itemsize * c, o)
                q = np.concatenate([q, np.zeros(st * a['count'] - len(q), 'u1')]).reshape(-1, st)
                x = q[:, :t.itemsize * c].copy().view(t).reshape(-1, c)
        if 'sparse' in a:
            z = a['sparse']
            x = x.copy()
            g = lambda d, ty, k: np.frombuffer(s.b, ty, z['count'] * k, s.j['bufferViews'][d['bufferView']].get('byteOffset', 0) + d.get('byteOffset', 0))
            x[g(z['indices'], CT[z['indices']['componentType']], 1)] = g(z['values'], t, c).reshape(-1, c)
        return x.astype('f4') / MX[a['componentType']] if a.get('normalized') else x

    def mat(s, m):
        """всё важное о материале одним словарём, цвет линейный"""
        p = m.get('pbrMetallicRoughness', {})
        x = m.get('extensions', {})
        sg = x.get('KHR_materials_pbrSpecularGlossiness')
        tex = lambda d, k: (lambda t: None if t is None else (s.src(t['index']), t.get('texCoord', 0), t.get('extensions', {}).get('KHR_texture_transform')))(d.get(k))
        o = dict(name=m.get('name', 'без имени'), col=list(p.get('baseColorFactor', [1, 1, 1, 1])), metal=p.get('metallicFactor', 1.), rough=p.get('roughnessFactor', 1.), base=tex(p, 'baseColorTexture'), mr=tex(p, 'metallicRoughnessTexture'),
                 em=max(m.get('emissiveFactor', [0])), emc=m.get('emissiveFactor', [0, 0, 0]), emt=tex(m, 'emissiveTexture'), alpha=m.get('alphaMode', 'OPAQUE'), cut=m.get('alphaCutoff', .5), two=m.get('doubleSided', False), trans=x.get('KHR_materials_transmission', {}).get('transmissionFactor', 0), coat=x.get('KHR_materials_clearcoat', {}).get('clearcoatFactor', 0))
        if sg:
            sp = max(sg.get('specularFactor', [1, 1, 1]))
            o.update(col=list(sg.get('diffuseFactor', [1, 1, 1, 1])), metal=float(sp > .5), rough=1 - sg.get('glossinessFactor', 1), base=tex(sg, 'diffuseTexture'))
            if sp > .5 and max(o['col'][:3]) < .1:
                o['col'][:3] = sg.get('specularFactor', [1, 1, 1])
        return o

    def src(s, t):
        t = s.j['textures'][t]
        return t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))

    def image(s, i, folder):
        """картинка отдельным файлом: дальше её открывает Blender"""
        m = s.j['images'][i]
        v = s.j['bufferViews'][m['bufferView']]
        f = f"{folder}/{i}.{m['mimeType'].split('/')[1]}"
        o = v.get('byteOffset', 0)
        os.makedirs(folder, exist_ok=True)
        open(f, 'wb').write(s.b[o:o + v['byteLength']])
        return f

    def world(s):
        N = s.j['nodes']
        L = []
        for n in N:
            if 'matrix' in n:
                m = np.array(n['matrix'], 'f8').reshape(4, 4).T
            else:
                x, y, z, w = n.get('rotation', [0, 0, 0, 1])
                R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
                m = np.eye(4)
                m[:3, :3] = R * np.array(n.get('scale', [1, 1, 1]))
                m[:3, 3] = n.get('translation', [0, 0, 0])
            L.append(m)
        s.W = [None] * len(N)
        s.path = [''] * len(N)
        roots = s.j['scenes'][s.j.get('scene', 0)]['nodes'] if s.j.get('scenes') else [i for i in range(len(N))]
        st = [(i, np.eye(4), '') for i in roots]
        while st:
            i, m, p = st.pop()
            s.W[i] = m @ L[i]
            s.path[i] = p + '/' + str(N[i].get('name', i))
            st += [(c, s.W[i], s.path[i]) for c in N[i].get('children', [])]

    def soup(s):
        P, N, U, M, O = [], [], [], [], []
        s.obj = []
        for i, n in enumerate(s.j['nodes']):
            if 'mesh' not in n or s.W[i] is None:
                continue
            for k, p in enumerate(s.j['meshes'][n['mesh']]['primitives']):
                if p.get('mode', 4) != 4 or 'POSITION' not in p['attributes']:
                    print('  пропущен кусок не из треугольников:', n.get('name'))
                    continue
                a = p['attributes']
                V = s.acc(a['POSITION']).astype('f8')
                I = s.acc(p['indices']).ravel().astype('i8') if 'indices' in p else np.arange(len(V))
                I = I[:len(I) // 3 * 3]
                W = s.W[i]
                nr = s.acc(a['NORMAL']).astype('f8') if 'NORMAL' in a else None
                if 'skin' in n and 'JOINTS_0' in a: # машина на костях: ставим в позу, в которой её сохранили
                    sk = s.j['skins'][n['skin']]
                    B = s.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
                    J = np.array([s.W[q] @ B[e] for e, q in enumerate(sk['joints'])])
                    w = s.acc(a['WEIGHTS_0']).astype('f8')
                    w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
                    T = np.einsum('vk,vkij->vij', w, J[s.acc(a['JOINTS_0']).astype(int)])
                    V = np.einsum('vij,vj->vi', T[:, :3, :3], V) + T[:, :3, 3]
                    if nr is not None:
                        nr = np.einsum('vij,vj->vi', T[:, :3, :3], nr)
                    flip = np.linalg.det(J[0][:3, :3]) < 0
                else:
                    A = W[:3, :3]
                    V = V @ A.T + W[:3, 3]
                    if nr is not None:
                        nr = nr @ np.linalg.pinv(A)
                    flip = np.linalg.det(A) < 0
                T = I.reshape(-1, 3)
                T = T[:, ::-1] if flip else T
                f = V[T]
                g = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0])
                l = np.linalg.norm(g, axis=1)
                ok = l > 1e-14
                T, f, g = T[ok], f[ok], g[ok] / l[ok, None]
                if not len(T):
                    continue
                if nr is None:
                    q = np.repeat(g[:, None], 3, 1)
                else:
                    q = nr[T]
                    q /= np.maximum(np.linalg.norm(q, axis=2, keepdims=True), 1e-12)
                    bad = np.abs(q).sum(2) < .5
                    q[bad] = np.repeat(g[:, None], 3, 1)[bad]
                mt = p.get('material', 0) if s.j.get('materials') else 0
                bt = s.mats[mt]['base'] or s.mats[mt]['emt']
                tk = f"TEXCOORD_{bt[1] if bt else 0}"
                uv = s.acc(a[tk])[:, :2].astype('f8') if tk in a else np.zeros((len(V), 2))
                x = bt[2] if bt else None
                if x:
                    r = x.get('rotation', 0)
                    uv = uv * x.get('scale', [1, 1])
                    uv = uv @ np.array([[math.cos(r), -math.sin(r)], [math.sin(r), math.cos(r)]]).T + x.get('offset', [0, 0])
                P.append(f.astype('f4')); N.append(q.astype('f4')); U.append(uv[T].astype('f4'))
                M.append(np.full(len(T), mt, 'i4')); O.append(np.full(len(T), len(s.obj), 'i4'))
                s.obj.append(s.path[i])
        s.P, s.N, s.U, s.M, s.O = (np.concatenate(v) for v in (P, N, U, M, O))


def weld(P, eps):
    """одинаковые точки одним номером: P (n, 3) -> номер точки"""
    k = np.round(P / eps).astype('i8')
    k -= k.min(0)
    m = k.max(0) + 1
    return np.unique((k[:, 0] * m[1] + k[:, 1]) * m[2] + k[:, 2], return_inverse=True)[1].ravel()


def pieces(P, tag, eps):
    """связные куски россыпи: P (n, 3, 3), tag номер предмета. Возвращает номер куска для каждого треугольника"""
    v = weld(P.reshape(-1, 3), eps)
    v = np.unique(v.astype('i8') * (int(tag.max()) + 1) + np.repeat(tag, 3), return_inverse=True)[1].ravel()
    T = v.reshape(-1, 3)
    l = np.arange(v.max() + 1)
    a, b = np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]]
    while len(a): # корни соседей сцепляем, цепочки сжимаем: десяток проходов даже на миллионе граней
        a, b = l[a], l[b]
        m = a != b
        a, b = a[m], b[m]
        if not len(a): break
        np.minimum.at(l, np.maximum(a, b), np.minimum(a, b))
        while True:
            q = l[l]
            if (q == l).all(): break
            l = q
    return np.unique(l[T[:, 0]], return_inverse=True)[1].ravel()


def index(P, N, U=None, K=None):
    """россыпь -> точки и номера: P (n, 3, 3). K: чем ещё различать точки"""
    p, n = P.reshape(-1, 3), N.reshape(-1, 3)
    k = [np.round(p * 2e4), np.round(n * 90)]
    if U is not None:
        k.append(np.round(U.reshape(-1, 2) * 8192))
    k = np.concatenate(k, 1).astype('i8')
    _, u, r = np.unique(k, axis=0, return_index=True, return_inverse=True)
    I = r.ravel().reshape(-1, 3)
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    o = dict(P=p[u].astype('f4'), N=n[u].astype('f4'), I=I.astype('i4'))
    if U is not None:
        o['uv'] = U.reshape(-1, 2)[u].astype('f4')
    return o


def save(parts, path, info, images=()):
    """parts: имя -> dict(P, N, I, ao, col, uv). Числа сжаты: место 16 бит, нормаль 8, цвет 16, развёртка 16. images: [(имя, байты webp)]"""
    J = dict(asset=dict(version='2.0', generator='polnyy krug blink.py', extras=info), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], accessors=[], bufferViews=[], materials=[], meshes=[], nodes=[], scene=0, scenes=[dict(nodes=[])], buffers=[{}])
    bl, pos, mats = [], 0, {}

    def view(x, **k):
        nonlocal pos
        x = x if isinstance(x, bytes) else x.tobytes()
        J['bufferViews'].append(dict(buffer=0, byteOffset=pos, byteLength=len(x), **k))
        x += b'\0' * (-len(x) % 4)
        bl.append(x)
        pos += len(x)
        return len(J['bufferViews']) - 1

    def acc(v, ct, ty, n, **k):
        J['accessors'].append(dict(bufferView=v, componentType=ct, type=ty, count=n, **k))
        return len(J['accessors']) - 1

    for name, q in parts.items():
        P = q['P'].astype('f8')
        n = len(P)
        lo, hi = P.min(0), P.max(0)
        c, s = (lo + hi) / 2, float(max((hi - lo).max() / 2, 1e-5))
        p = np.zeros((n, 4), '<i2')
        p[:, :3] = np.round((P - c) / s * 32767).clip(-32767, 32767)
        nr = np.zeros((n, 4), 'i1')
        nr[:, :3] = np.round(q['N'] / np.maximum(np.linalg.norm(q['N'], axis=1, keepdims=True), 1e-6) * 127)
        at = dict(POSITION=acc(view(p, target=34962, byteStride=8), 5122, 'VEC3', n, normalized=True, min=p[:, :3].min(0).tolist(), max=p[:, :3].max(0).tolist()), NORMAL=acc(view(nr, target=34962, byteStride=4), 5120, 'VEC3', n, normalized=True))
        ao = np.zeros((n, 4), 'u1')
        ao[:, 0] = np.round(np.clip(q.get('ao', np.ones(n)), 0, 1) * 255)
        at['_AO'] = acc(view(ao, target=34962, byteStride=4), 5121, 'SCALAR', n, normalized=True)
        if 'col' in q:
            cl = np.zeros((n, 4), '<u2')
            cl[:, :3] = np.round(np.clip(q['col'], 0, 1) * 65535)
            at['COLOR_0'] = acc(view(cl, target=34962, byteStride=8), 5123, 'VEC3', n, normalized=True)
        if 'uv' in q:
            at['TEXCOORD_0'] = acc(view(np.round(np.clip(q['uv'], 0, 1) * 65535).astype('<u2'), target=34962), 5123, 'VEC2', n, normalized=True)
        big = n > 65535
        i = acc(view(q['I'].ravel().astype('<u4' if big else '<u2'), target=34963), 5125 if big else 5123, 'SCALAR', q['I'].size)
        mt = name.split('_')[-1]
        if mt not in mats:
            mats[mt] = len(J['materials'])
            J['materials'].append(dict(name=mt, pbrMetallicRoughness={}))
        J['meshes'].append(dict(name=name, primitives=[dict(attributes=at, indices=i, material=mats[mt], mode=4)]))
        J['scenes'][0]['nodes'].append(len(J['nodes']))
        J['nodes'].append(dict(name=name, mesh=len(J['meshes']) - 1, translation=[float(x) for x in c], scale=[s, s, s]))
    if images:
        J['images'] = [dict(name=k, mimeType='image/webp', bufferView=view(b)) for k, b in images]
    J['buffers'][0]['byteLength'] = pos
    h = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode()
    h += b' ' * (-len(h) % 4)
    bn = b''.join(bl)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(h) + len(bn)) + struct.pack('<I', len(h)) + b'JSON' + h + struct.pack('<I', len(bn)) + b'BIN\0' + bn)
    return 28 + len(h) + len(bn)
