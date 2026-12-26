"""Готовые машины как наборы деталей: прочитать, поправить, записать. Обычный Python, Blender не нужен.
Прежние шесть (одна буква) лежат в game/assets/cars.json, новые в game/assets/cars/<код>.glb.
Деталь: P точки, N нормали, I грани, ao затенение, col свой цвет, uv место на картинке. x влево от водителя, y вверх, z вперёд, метры"""
import json, os, re, struct
import numpy as np
import glbio, blinkio
D = os.path.dirname(os.path.abspath(__file__))
G = f'{D}/../../game'
join = glbio.join


def path(i): return f'{os.environ.get("CARDIR") or G + "/assets/cars"}/{i}.glb'


def load(i, base=None):
    """(детали с именами новых машин L0_Zb_paint1, сведения, картинки). base: другой cars.json для прежних машин"""
    if len(i) == 1:
        t = open(f'{G}/carreal.js', encoding='utf8').read()
        P = glbio.load(base or f'{G}/assets/cars.json', lambda k: re.match(rf'L\d_(k{i}_|{i}[a-z]*_)', k))
        return {re.sub(rf'^(L\d)_k{i}_', r'\1_Zk', k) if f'_k{i}_' in k else re.sub(rf'^(L\d)_{i}', r'\1_Z', k): q for k, q in P.items()}, json.loads(t[t.index('{'):t.rindex('}') + 1])[i], []
    b = open(i if i.endswith('.glb') else path(i), 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    g = json.loads(b[20:20 + n])
    im = []
    for m in g.get('images', []):
        v = g['bufferViews'][m['bufferView']]
        im.append((m['name'], b[28 + n + v['byteOffset']:28 + n + v['byteOffset'] + v['byteLength']]))
    return glbio.load(i if i.endswith('.glb') else path(i)), g['asset']['extras'], im


def save(i, P, info=None, im=()):
    P = {k: q for k, q in P.items() if q is not None and len(q['I'])}
    if len(i) > 1: return blinkio.save(P, i if i.endswith('.glb') else path(i), info, im)
    f = f'{G}/assets/cars.json'
    A = {k: q for k, q in glbio.load(f).items() if not re.match(rf'L\d_(k{i}_|{i}[a-z]*_)', k)}
    for k, q in P.items():
        m = re.match(r'(L\d)_Zk([a-z]{2}\d+)_(.+)', k)
        A[f'{m[1]}_k{i}_{m[2]}_{m[3]}' if m else re.sub(r'^(L\d)_Z', rf'\1_{i}', k)] = q
    return glbio.dump(A, f)


def sub(q, m):
    """часть граней m"""
    if m.all(): return q
    if not m.any(): return None
    u, r = np.unique(q['I'][m], return_inverse=True)
    return {**{k: v[u] for k, v in q.items() if k != 'I'}, 'I': r.reshape(-1, 3).astype('i4')}


def move(P, a, m, b, col=None):
    """грани m детали a уходят в деталь b (другой материал или панель)"""
    if a not in P or not m.any(): return 0
    w = sub(P[a], m); r = sub(P[a], ~m)
    if r is None: del P[a]
    else: P[a] = r
    if b is None: return int(m.sum())
    cold = re.search(r'_(trim|gloss|chrome|accent|metal)$', b)
    if cold: w['col'] = w['col'] if 'col' in w and col is None else np.tile(np.array(col if col is not None else (.02, .02, .022), 'f4'), (len(w['P']), 1))
    else: w.pop('col', None)
    if not re.search(r'_texe?$', b): w.pop('uv', None)
    t = P.get(b)
    if t is not None and 'col' in t and 'col' not in w: w['col'] = np.zeros((len(w['P']), 3), 'f4') + .02
    if t is not None and 'col' in w and 'col' not in t: t['col'] = np.zeros((len(t['P']), 3), 'f4') + .02
    P[b] = join(t, w) if t is not None else w
    return int(m.sum())


def tris(q): return q['P'][q['I']]
def mid(q): return tris(q).mean(1)
def area(q): f = tris(q).astype('f8'); return np.linalg.norm(np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]), axis=1) / 2
def pieces(q, eps=2e-4): return blinkio.pieces(tris(q), np.zeros(len(q['I']), 'i8'), eps)


def raster(P, names, ax=(0, 1, 2), sg=1, x0=-1.15, x1=1.15, y0=0., y1=1.3, d=.002, near=-99):
    """карта глубины: ax какие оси идут вправо, вверх и к глазу, sg знак глубины. Отдаёт (глубина, номер детали, номер грани)"""
    import subprocess, tempfile
    W, H = int(round((x1 - x0) / d)), int(round((y1 - y0) / d))
    L, N, I = [], [], []
    for n, k in enumerate(names):
        t = tris(P[k])[:, :, list(ax)].astype('f4')
        g = np.nonzero(t[:, :, 2].max(1) * sg > near)[0] if sg > 0 else np.nonzero(-t[:, :, 2].min(1) > near)[0]
        t = t[g]; t[:, :, 0] = (t[:, :, 0] - x0) / d - .5; t[:, :, 1] = (t[:, :, 1] - y0) / d - .5; t[:, :, 2] *= sg
        L.append(t.reshape(-1, 9)); N.append(np.full(len(g), n, 'i4')); I.append(g.astype('i4'))
    a = tempfile.mktemp('.tri'); b = a + '.out'
    L = np.concatenate(L)
    with open(a, 'wb') as f: f.write(struct.pack('<I', len(L)) + L.tobytes() + np.concatenate(N).tobytes() + np.concatenate(I).tobytes())
    subprocess.run(['node', f'{D}/raster.mjs', a, b, str(W), str(H)], check=True, creationflags=0x4000 if os.name == 'nt' and not os.environ.get('FAST') else 0)
    q = open(b, 'rb').read(); os.remove(a); os.remove(b)
    m = W * H * 4
    return np.frombuffer(q[:m], '<f4').reshape(H, W).astype('f8'), np.frombuffer(q[m:2 * m], '<i4').reshape(H, W), np.frombuffer(q[2 * m:], '<i4').reshape(H, W)
