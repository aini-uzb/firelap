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
def depth(P, x, y, r=.004, m=r'[a-z]*_(?!lens|glass|head).*', side=1, lod='0', near=1., what=0):
    """глубина кузова в точке (без стекла): сколько до передней поверхности. Отдаёт z, с what=1 и имя детали"""
    ks = [k for k in parts(P, m, lod) if not re.match(r'L\d_Z(ty|sp|dc|cl|in|st|y|p|q)', k)]; Q = {}
    for k in ks:
        t = P[k]['P'][P[k]['I']]; f = (t[:, :, 0].min(1) < x + r) & (t[:, :, 0].max(1) > x - r) & (t[:, :, 1].min(1) < y + r) & (t[:, :, 1].max(1) > y - r) & (side * t[:, :, 2].max(1) > near if side > 0 else -t[:, :, 2].min(1) > near)
        if f.any(): Q[k] = sub(P[k], f)
    if not Q: return None
    ks = list(Q); Z, W, _ = cario.raster(Q, ks, ax=(0, 1, 2), sg=side, x0=x - r, x1=x + r, y0=y - r, y1=y + r, d=.002, near=near); f = Z > -5
    if not f.any(): return None
    z = side * float(np.median(Z[f])); return (z, ks[np.bincount(W[f]).argmax()][4:]) if what else z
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
        seg = sgn(r, l); key = f'L{l}_Z{pan}_'
        t += lathe(P, key + mat, [(r * a, r * dome * (1 - a * a)) for a in ((1, .8, .55, .28, 0) if l == '0' else (1, .6, 0) if l == '1' else (1, 0))], c, N, seg)
        if l == '0':
            if bez is not None: lathe(P, key + 'chrome', [(r * 1.16, -.004), (r * 1.15, .004), (r * 1.07, .0065), (r * .995, .002)], c, N, seg, col=bez)
            lathe(P, key + 'gloss', [(r * 1.155, -deep), (r * 1.155, .0)], c, N, seg, col=(.012, .012, .013))
    return t

def frame(n):
    N = np.array(n, 'f8'); N /= np.linalg.norm(N); u = np.cross([0, 1, 0], N); u /= np.linalg.norm(u); return N, u, np.cross(N, u)
def hole(P, c, n, R, h0, h1, m=r'[a-z]*_(paint\d|trim|gloss|gap|inner|chrome|brake|signal|tex|carbon)', lods='01', mir=1, squash=1., seg=40, poly=None, not_=None):
    """ровная дыра в деталях m: цилиндр радиусом R (или форма poly [(u, v)] по часовой против) вокруг оси n от h0 до h1; край режется точно, рваного нет"""
    t = 0
    for sx in ((1, -1) if mir and abs(c[0]) > .01 else (1,)):
        S3 = np.array([sx, 1, 1.]); N, u, v = (q * S3 for q in frame(n)); C = np.array(c, 'f8') * S3
        for l in lods:
            sg = seg if l == '0' else max(12, seg // 2); a = np.arange(sg) / sg * 2 * np.pi; W = np.array(poly, 'f8') if poly is not None else np.stack([R * np.cos(a), R * squash * np.sin(a)], 1)
            if ((W[:, 0] * np.roll(W[:, 1], -1) - np.roll(W[:, 0], -1) * W[:, 1]).sum()) < 0: W = W[::-1]
            e = np.roll(W, -1, 0) - W; nn = np.stack([e[:, 1], -e[:, 0]], 1); nn /= np.linalg.norm(nn, axis=1, keepdims=True); d = (nn * W).sum(1)
            PL = [(nn[i, 0] * u + nn[i, 1] * v, d[i]) for i in range(len(W))] + [(N, h1), (-N, -h0)]; rr = np.abs(W).max() * 1.5
            for k in parts(P, m, l):
                if not_ and re.fullmatch(not_, k[4:]): continue
                q = P[k]; A = [x for x in q if x != 'I']; X = q['P'].astype('f8') - C; T = X[q['I']]; box = np.stack([T @ u, T @ v, T @ N], -1); lo, hi = box.min(1), box.max(1)
                near = (lo[:, 0] < rr) & (hi[:, 0] > -rr) & (lo[:, 1] < rr) & (hi[:, 1] > -rr) & (lo[:, 2] < h1) & (hi[:, 2] > h0); new, nI, base, drop = [], [], len(q['P']), []
                for f in np.flatnonzero(near):
                    ix = q['I'][f]; att = np.concatenate([q[x][ix].reshape(3, -1).astype('f8') for x in A], 1); pi = A.index('P'); o = sum(q[x].reshape(len(q[x]), -1).shape[1] for x in A[:pi]); poly_ = att; outp = []
                    for pn, pd in PL:
                        s = (poly_[:, o:o + 3] - C) @ pn - pd
                        if (s <= 1e-7).all(): continue
                        I_, O_ = [], []
                        for i in range(len(poly_)):
                            j = (i + 1) % len(poly_); (O_ if s[i] > 0 else I_).append(poly_[i])
                            if (s[i] > 0) != (s[j] > 0): x = poly_[i] + (poly_[j] - poly_[i]) * (s[i] / (s[i] - s[j])); I_.append(x); O_.append(x)
                        if len(O_) > 2: outp.append(np.array(O_))
                        poly_ = np.array(I_)
                        if len(poly_) < 3: break
                    if len(poly_) < 3: continue # внутрь формы грань не попала: остаётся как была
                    drop.append(f); t += 1
                    for O_ in outp: nI += [(base + 0, base + i, base + i + 1) for i in range(1, len(O_) - 1)]; new.append(O_); base += len(O_)
                if not drop: continue
                keep = np.ones(len(q['I']), bool); keep[drop] = False; Q = {}; o = 0; B_ = np.concatenate(new) if new else None
                for x in A:
                    w = q[x].reshape(len(q[x]), -1).shape[1]; Q[x] = np.concatenate([q[x], B_[:, o:o + w].reshape((-1,) + q[x].shape[1:]).astype(q[x].dtype)]) if new else q[x]; o += w
                Q['I'] = np.concatenate([q['I'][keep], np.array(nI, 'i4').reshape(-1, 3)]).astype('i4')
                if new: I = Q['I']; f = Q['P'][I]; ok = np.linalg.norm(np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]), axis=1) > 1e-9; Q = sub(Q, ok) if ok.any() else None
                elif len(Q['I']): Q = sub(Q, np.ones(len(Q['I']), bool))
                else: Q = None
                if Q is None or not len(Q['I']): del P[k]
                else: P[k] = Q
    return t
BLK = (.012, .012, .013)
def sgn(r, l): return int(np.clip(14 + r * 240, 18, 40)) if l == '0' else int(np.clip(6 + r * 90, 9, 14)) if l == '1' else 8
def rtail(P, c, n, R, ring=None, mid=None, d=.05, pan='', cup='gloss', ccol=BLK, squash=1., lods='01', cone=None, ribs=0, top=-.012, rim=None):
    """круглый фонарь под своим стеклом: тёмный стакан, светящаяся труба-кольцо, конус к середине, линза в середине.
    ring (радиус, полуширина), mid (радиус, материал), top: на сколько ниже стекла лежит кольцо"""
    N, _, _ = frame(n); at = np.array(c, 'f8')
    for l in lods:
        s = sgn(R, l); K = f'L{l}_Z{pan}_'; r, w = ring if ring else (R * .5, 0); rm = mid[0] if mid else 0
        lathe(P, K + cup, [(R, .001), (R * .985, -.004), (r + w, top - w * .9)] if ring else [(R, .001), (R * .985, -.004), (R * .97, top)], at, N, s, col=ccol, face=-1, squash=squash)
        if ring:
            a = np.linspace(0, np.pi, 7 if l == '0' else 3); lathe(P, K + 'brake', [(r + w * np.cos(q), top - w * .9 + w * .9 * np.sin(q)) for q in a], at, N, s, squash=squash)
        r1 = r - w if ring else R * .97; h1 = top - w * .9 if ring else top
        if mid:
            z = -d * .55; lathe(P, K + (cone or cup), [(r1, h1), (rm * 1.12, z)], at, N, s, col=ccol, face=-1, squash=squash)
            if l == '0' and rim is not None: lathe(P, K + 'chrome', [(rm * 1.16, z - .001), (rm * 1.14, z + .004), (rm * 1.05, z + .0045), (rm, z + .001)], at, N, s, col=rim, squash=squash)
            lathe(P, K + mid[1], [(rm * 1.12, z)] + [(rm * q, z + rm * .30 * (1 - q * q)) for q in ((1, .8, .55, .28, 0) if l == '0' else (1, .6, 0))], at, N, s, squash=squash, col=ccol)
        else: lathe(P, K + (cone or cup), [(r1, h1), (r1 * .55, -d * .8), (0, -d)], at, N, s, col=ccol, face=-1, squash=squash)

def pane(P, key, xs, ys, zf, side=-1, mir=1, col=None, ao=.9, mask=None):
    """стекло или секция сеткой: точки xs на ys, глубину даёт zf(x, y); грани смотрят назад (side -1) или вперёд. mask(x, y): какие клетки ставить"""
    X, Y = np.meshgrid(xs, ys); Zz = np.array([[zf(x, y) for x in xs] for y in ys]); V = np.stack([X, Y, Zz], -1).reshape(-1, 3); w = len(xs); I = []
    for j in range(len(ys) - 1):
        for i in range(w - 1):
            if mask and not mask((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2): continue
            a = j * w + i; I += [(a, a + 1, a + w + 1), (a, a + w + 1, a + w)] if side > 0 else [(a, a + w + 1, a + 1), (a, a + w, a + w + 1)]
    I = np.array(I, 'i4'); f = V[I]; fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); vn = np.zeros_like(V)
    for q in range(3): np.add.at(vn, I[:, q], fn)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12); g = dict(P=V.astype('f4'), N=vn.astype('f4'), I=I, ao=np.full(len(V), ao, 'f4'))
    if re.search('_(trim|gloss|chrome|accent|metal)$', key): g['col'] = np.tile(np.array(col if col is not None else BLK, 'f4'), (len(V), 1))
    g = sub(g, np.ones(len(I), bool)); po.put(P, key, dict(g))
    if mir: h = {**g, 'P': g['P'] * np.array([-1, 1, 1], 'f4'), 'N': g['N'] * np.array([-1, 1, 1], 'f4'), 'I': g['I'][:, ::-1].copy()}; po.put(P, key, h)
    return len(I)
def rrect(x0, x1, y0, y1, r, k=5):
    """точки скруглённого прямоугольника по кругу и куда внутрь"""
    o = []
    for cx, cy, a0 in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        for q in np.linspace(a0, a0 + 90, k): c, s = np.cos(np.radians(q)), np.sin(np.radians(q)); o.append((cx + r * c, cy + r * s, -c, -s))
    return np.array(o)
def frame_rr(P, key, box, r, prof, zf, side=-1, mir=1, col=None, ao=.9, k=5):
    """рамка по скруглённому прямоугольнику: prof [(внутрь, наружу)], zf глубина основания"""
    W = rrect(*box, r, k); n = len(W); V, I = [], []
    for ins, h in prof: V += [(x + a * ins, y + b * ins, zf(x + a * ins, y + b * ins) + side * h) for x, y, a, b in W]
    for i in range(len(prof) - 1):
        for j in range(n): a, b, c, d = i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j; I += [(a, b, c), (a, c, d)]
    V = np.array(V); I = np.array(I, 'i4'); f = V[I]; fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0])
    if (fn[:, 2] * side).sum() < 0: I = I[:, ::-1]; fn = -fn
    vn = np.zeros_like(V)
    for q in range(3): np.add.at(vn, I[:, q], fn)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12); g = dict(P=V.astype('f4'), N=vn.astype('f4'), I=I.astype('i4'), ao=np.full(len(V), ao, 'f4'))
    if re.search('_(trim|gloss|chrome|accent|metal)$', key): g['col'] = np.tile(np.array(col if col is not None else BLK, 'f4'), (len(V), 1))
    po.put(P, key, dict(g))
    if mir: h = {**g, 'P': g['P'] * np.array([-1, 1, 1], 'f4'), 'N': g['N'] * np.array([-1, 1, 1], 'f4'), 'I': g['I'][:, ::-1].copy()}; po.put(P, key, h)
def pillow(P, key, box, zf, b, side=-1, k=(12, 6), p=5, **kw):
    """выпуклая секция фонаря: по краям глубина zf, в середине на b выпуклее"""
    x0, x1, y0, y1 = box; e = lambda a, c, n: a + (c - a) * (.5 - .5 * np.sign(np.linspace(1, -1, n + 1)) * np.abs(np.linspace(1, -1, n + 1)) ** .55); xs, ys = e(x0, x1, k[0]), e(y0, y1, k[1])
    return pane(P, key, xs, ys, lambda x, y: zf(x, y) + side * b * (1 - abs(2 * (x - x0) / (x1 - x0) - 1) ** (p * (x1 - x0) / (y1 - y0) if x1 - x0 > y1 - y0 else p)) * (1 - abs(2 * (y - y0) / (y1 - y0) - 1) ** p), side=side, **kw)
LIN = np.array((.020, .021, .022))
def liner(P, d=.012):
    """изнанка панелей (чёрная, её видно, только если панель оторвалась) большими гранями протыкала изогнутую краску чёрными чертами: уводим её внутрь на d"""
    n = 0
    for k in parts(P, r'[a-z]*_trim', '012'):
        q = P[k]
        if 'col' not in q: continue
        f = np.abs(q['col'] - LIN).max(1) < .0016; q['P'] = q['P'].copy(); q['P'][f] += (q['N'][f] / np.maximum(np.linalg.norm(q['N'][f], axis=1, keepdims=True), 1e-9) * d).astype('f4'); n += int(f.sum())
    return n
def renorm(P, m, ang=35, box=None, lod='0', keep=.0):
    """гладкие нормали заново: средние по граням, сходящимся в точке (в пределах своей панели, чтобы щели капота и дверей остались чёткими), острее ang градусов ребро остаётся. Убирает зубья бликов вдоль кромок"""
    ks = parts(P, m, lod); VP, FN, off, PN = [], [], [], []; o = 0; t = 0
    for k in ks: q = P[k]; PN.append(np.full(len(q['I']) * 3, len({x.rsplit('_', 1)[0] for x in ks[:ks.index(k) + 1]}))); f = tris(q).astype('f8'); c = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); VP.append(f.reshape(-1, 3)); FN.append(np.repeat(c, 3, 0)); off.append(o); o += len(f) * 3
    if not ks: return 0
    V = np.concatenate(VP); F = np.concatenate(FN); key = np.c_[np.round(V / .0004).astype('i8'), np.concatenate(PN)]; _, g = np.unique(key, axis=0, return_inverse=True); g = g.ravel(); od = np.argsort(g, kind='stable'); gs = g[od]; st = np.flatnonzero(np.r_[True, gs[1:] != gs[:-1]]); en = np.r_[st[1:], len(gs)]
    U = F / np.maximum(np.linalg.norm(F, axis=1, keepdims=True), 1e-14); out = np.zeros_like(F); co = np.cos(np.radians(ang))
    for a, b in zip(st, en):
        ix = od[a:b]; w = (U[ix] @ U[ix].T) > co; out[ix] = w @ F[ix]
    L = np.linalg.norm(out, axis=1, keepdims=True); out = np.where(L > 1e-12, out / np.maximum(L, 1e-14), U)
    for k, o in zip(ks, off):
        q = P[k]; I = q['I']; nf = len(I); W = out[o:o + nf * 3]; ix = I.reshape(-1)
        if box is not None: p = np.repeat(mid(q), 3, 0); on = (np.abs(p[:, 0]) >= box[0]) & (np.abs(p[:, 0]) <= box[1]) & (p[:, 1] >= box[2]) & (p[:, 1] <= box[3]) & (p[:, 2] >= box[4]) & (p[:, 2] <= box[5]); W = np.where(on[:, None], W, q['N'][ix])
        if not len(ix): continue
        z = np.concatenate([ix[:, None].astype('i8'), np.round(W * 60).astype('i8')], 1); _, first, inv = np.unique(z, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); Q = {x: q[x][ix[first]] for x in q if x != 'I'}
        nn = np.zeros((len(first), 3)); np.add.at(nn, inv, W); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12); Q['N'] = nn.astype('f4'); Q['I'] = inv.reshape(-1, 3).astype('i4'); P[k] = Q; t += nf
    return t
def count(P): return [sum(len(q['I']) for k, q in P.items() if k[1] == l and '_Zk' not in k) for l in '012']
FIX = {}
def fix(f): FIX[f.__name__] = f; return f

def run(i):
    os.makedirs(B, exist_ok=True); s = f'{B}/{i}.glb'
    if not os.path.exists(s): open(s, 'wb').write(_r(['git', 'show', f'{BASE}:game/assets/cars/{i}.glb'], capture_output=True, cwd=HERE, check=True).stdout)
    P, info, im = cario.load(s); a = count(P); log = []; FIX[i](P, info, log); log.append(f'изнанка уведена от краски: {liner(P)} точек, нормали краски и дисков сглажены: {renorm(P, "[a-z]*_paint[12]") + renorm(P, "sp._rim", 30)}'); p = cario.path(i)
    if os.path.exists(p): os.remove(p)
    cario.save(i, P, info, im); b = count(P); return f'{i}: граней {a} -> {b}, файл {os.path.getsize(s) / 1e6:.2f} -> {os.path.getsize(p) / 1e6:.2f} МБ' + ''.join('\n   ' + str(l) for l in log)
if __name__ == '__main__':
    import fix3_cars # записи машин
    a = sys.argv[1:] or ['all']; ids = CARS if a == ['all'] else ' '.join(a).split()
    for i in ids:
        if i in fix3_cars.FIX: print(run_ := fix3_cars.run(i), flush=True)
        else: print(i, 'без записи')
