"""Доводка машин копии cars3 до ума: лампы на своих местах, стёкла, зеркала, щели. Берёт готовый файл из tools/blender/out/c3base
(если его нет, снимает с последнего коммита до этой работы, BASE), правит по записи машины и кладёт в game/assets/cars. Blender не нужен.
python tools/blender/fix3.py "r34 rx7" | all"""
import json, os, re, subprocess, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
_r = subprocess.run; subprocess.run = lambda *a, **k: (k.pop('creationflags', 0), _r(*a, **k))[1]
import cario, polish as po
from cario import sub, tris, mid, area, pieces
HERE = os.path.dirname(os.path.abspath(__file__)); B = f'{HERE}/out/c3base'; BASE = '165ceae'
CARS = 'r34 r32 kenmeri gtr lbgtr s14 s15 z240 z300 nsx ek9 rx7 sti'.split()

def bb(q, by=None):
    """куски детали: номер куска у каждой грани, низ, верх, середина"""
    c = pieces(q) if by is None else by; lo, hi = np.full((c.max() + 1, 3), 9.), np.full((c.max() + 1, 3), -9.); v = tris(q).reshape(-1, 3); cc = np.repeat(c, 3)
    for a in range(3): np.minimum.at(lo[:, a], cc, v[:, a]); np.maximum.at(hi[:, a], cc, v[:, a])
    return c, lo, hi
def parts(P, m, lod='012'): return [k for k in list(P) if k[1] in lod and '_Zk' not in k and re.fullmatch(m, k[4:])]
def cut(P, k, f, to=None, col=None, pan=None):
    """грани f детали k убрать или отдать другому материалу"""
    n = int(f.sum())
    if not n: return 0
    q = P[k]; w, r = sub(q, f), sub(q, ~f)
    if r is None: del P[k]
    else: P[k] = r
    if to is not None or pan is not None: b = f'{k[:4]}{pan if pan is not None else re.match("[a-z]*", k[4:])[0]}_{to or k.split("_")[-1]}'; po.put(P, b, po.dress(w, b, col))
    return n
def take(P, m, box, to=None, by='piece', col=None, pan=None, lod='012', both=1, size=None, test=None):
    """куски (или грани, by='mid') материала m в рамке x0 x1 y0 y1 z0 z1 (x по модулю): в материал to или убрать"""
    n = 0
    for k in parts(P, m, lod):
        q = P[k]
        if by == 'piece': c, lo, hi = bb(q); p = (lo + hi) / 2; e = hi - lo
        else: p = mid(q); c = np.arange(len(p)); e = None
        f = (np.abs(p[:, 0]) >= box[0]) & (np.abs(p[:, 0]) <= box[1]) & (p[:, 1] >= box[2]) & (p[:, 1] <= box[3]) & (p[:, 2] >= box[4]) & (p[:, 2] <= box[5])
        if size is not None and e is not None: f &= (e.max(1) >= size[0]) & (e.max(1) <= size[1])
        if test is not None: f &= test(q, c, p)
        n += cut(P, k, f[c], to, col, pan)
    return n
def undome(P):
    """лампы, которые сборка когда-то поставила наугад: плоские кружки head"""
    n = 0
    for k in parts(P, r'[a-z]*_head'):
        q = P[k]; c, lo, hi = bb(q); e = hi - lo; cnt = np.bincount(c); f = (e[:, 2] < .013) & (np.abs(e[:, 0] - e[:, 1]) < .006) & (e[:, 0] > .02) & (cnt >= (30 if k[1] == '0' else 6)) & (hi[:, 2] > 1); n += cut(P, k, f[c])
    return n
def depth(P, x, y, r=.004, m=r'[a-z]*_(?!lens|glass|head).*', side=1, lod='0', near=1.):
    """глубина кузова в точке (без стекла): сколько до передней поверхности. Отдаёт z"""
    ks = [k for k in parts(P, m, lod) if not re.match(r'L\d_Z(ty|sp|dc|cl|in|st|y|p|q)', k)]; Z = cario.raster(P, ks, ax=(0, 1, 2), sg=side, x0=x - r, x1=x + r, y0=y - r, y1=y + r, d=.002, near=near)[0]; Z = Z[Z > -5]
    return side * float(np.median(Z)) if len(Z) else None
def lathe(P, key, prof, at, n=(0, 0, 1), seg=32, col=None, face=1, mir=1, squash=1., ao=.9):
    """тело вращения: prof [(радиус, вперёд)], at место, n куда смотрит. face 1: грани видны спереди, -1: изнутри чаши"""
    N = np.array(n, 'f8'); N /= np.linalg.norm(N); u = np.cross([0, 1, 0], N); u /= np.linalg.norm(u); v = np.cross(N, u); a = np.arange(seg) / seg * 2 * np.pi; pr = np.array(prof, 'f8'); V, I = [], []
    ring = [(np.array(at) + N * h)[None] if rr < 1e-6 else np.array(at) + N * h + rr * (np.cos(a)[:, None] * u + squash * np.sin(a)[:, None] * v) for rr, h in pr]; o = np.cumsum([0] + [len(q) for q in ring]); V = np.concatenate(ring)
    for i in range(len(ring) - 1):
        for j in range(seg):
            A = [o[i] + (j if len(ring[i]) > 1 else 0), o[i] + ((j + 1) % seg if len(ring[i]) > 1 else 0), o[i + 1] + ((j + 1) % seg if len(ring[i + 1]) > 1 else 0), o[i + 1] + (j if len(ring[i + 1]) > 1 else 0)]
            for t in ((A[0], A[1], A[2]), (A[0], A[2], A[3])):
                if len(set(t)) == 3: I.append(t)
    I = np.array(I, 'i4'); f = V[I]; fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); c = f.mean(1) - np.array(at); ax = c - (c @ N)[:, None] * N; s = fn @ N; w = np.where(np.abs(s) > .12 * np.linalg.norm(fn, axis=1), s, face * (fn * ax).sum(1)); I[w < 0] = I[w < 0][:, ::-1]
    # гладкие нормали внутри одного колена, острые на изломе больше 40 градусов: каждое колено своими точками
    out = None
    f = V[I]; fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); vn = np.zeros_like(V)
    for q in range(3): np.add.at(vn, I[:, q], fn)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12); g = dict(P=V.astype('f4'), N=vn.astype('f4'), I=I, ao=np.full(len(V), ao, 'f4'))
    if re.search('_(trim|gloss|chrome|accent|metal)$', key): g['col'] = np.tile(np.array(col if col is not None else (.02, .02, .022), 'f4'), (len(V), 1))
    po.put(P, key, dict(g))
    if mir and abs(at[0]) > .01:
        h = {**g, 'P': g['P'] * np.array([-1, 1, 1], 'f4'), 'N': g['N'] * np.array([-1, 1, 1], 'f4'), 'I': g['I'][:, ::-1].copy()}; po.put(P, key, h)
    return len(I)
CH = (.62, .62, .64)
def proj(P, x, y, r, z=None, n=(0, 0, 1), up=.0, pan='', bez=CH, side=1, lods='012', deep=.02, dome=.38, mat='head', cup=0):
    """линза фары: ободок, выпуклое стекло, за ним тёмный стакан. z: место линзы, иначе по отражателю под ней"""
    if z is None: z = depth(P, x, y, side=side)
    N = np.array(n, 'f8') * [1, 1, side]; c = (x, y, z + side * up); t = 0
    for l in lods:
        seg = {'0': 36, '1': 16, '2': 8}[l]; key = f'L{l}_Z{pan}_'
        t += lathe(P, key + mat, [(r * a, r * dome * (1 - a * a)) for a in ((1, .8, .55, .28, 0) if l == '0' else (1, .6, 0) if l == '1' else (1, 0))], c, N, seg)
        if l == '0':
            if bez is not None: lathe(P, key + 'chrome', [(r * 1.16, -.004), (r * 1.15, .004), (r * 1.07, .0065), (r * .995, .002)], c, N, seg, col=bez)
            lathe(P, key + 'gloss', [(r * 1.155, -deep), (r * 1.155, .0)], c, N, seg, col=(.012, .012, .013))
    return t

def count(P): return [sum(len(q['I']) for k, q in P.items() if k[1] == l and '_Zk' not in k) for l in '012']
FIX = {}
def fix(f): FIX[f.__name__] = f; return f

def run(i):
    os.makedirs(B, exist_ok=True); s = f'{B}/{i}.glb'
    if not os.path.exists(s): open(s, 'wb').write(_r(['git', 'show', f'{BASE}:game/assets/cars/{i}.glb'], capture_output=True, cwd=HERE, check=True).stdout)
    P, info, im = cario.load(s); a = count(P); log = []; FIX[i](P, info, log); p = cario.path(i)
    if os.path.exists(p): os.remove(p)
    cario.save(i, P, info, im); b = count(P); return f'{i}: граней {a} -> {b}, файл {os.path.getsize(s) / 1e6:.2f} -> {os.path.getsize(p) / 1e6:.2f} МБ' + ''.join('\n   ' + str(l) for l in log)
if __name__ == '__main__':
    import fix3_cars # записи машин
    a = sys.argv[1:] or ['all']; ids = CARS if a == ['all'] else ' '.join(a).split()
    for i in ids:
        if i in fix3_cars.FIX: print(run_ := fix3_cars.run(i), flush=True)
        else: print(i, 'без записи')
