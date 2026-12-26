"""Губы Corvette заново: прежние висели под бампером и не доходили до арок. Плита идёт ровно по нижней кромке бампера от арки до арки.
python tools/blender/lip_c.py    пишет Zksl1…Zksl5 машины C в cars.json; клыки у sl4 остаются прежние"""
import os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from cario import pieces
X = np.array([0, .16, .32, .36, .40, .44, .48, .52, .56, .60, .64, .68, .72, .76, .80, .84, .88, .92, .934])
Z = np.array([2.345, 2.343, 2.337, 2.325, 2.309, 2.291, 2.268, 2.243, 2.217, 2.190, 2.161, 2.130, 2.097, 2.060, 2.018, 1.968, 1.908, 1.828, 1.792]) # передний край бампера, вид сверху
Y = np.array([.260, .260, .259, .258, .256, .255, .253, .249, .247, .245, .242, .240, .237, .236, .233, .231, .228, .225, .225]) # низ бампера
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); lerp = lambda a, b, t: a + (b - a) * t

def path(n):
    p = np.c_[np.r_[-X[:0:-1], X], np.r_[Z[:0:-1], Z], np.r_[Y[:0:-1], Y]]; l = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; t = np.linspace(0, l[-1], 401); q = np.stack([np.interp(t, l, p[:, i]) for i in range(3)], 1)
    for _ in range(60): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    q = q[np.linspace(0, 400, n).round().astype(int)]; d = np.gradient(q[:, :2], axis=0); N = np.c_[-d[:, 1], d[:, 0]]; N /= np.linalg.norm(N, axis=1, keepdims=True); return q[:, :2], N * np.sign(N[:, 1:2]), q[:, 2], np.abs(np.linspace(-1, 1, n))

def shade(V, T, deg=32):
    """нормали с разрезом по острым рёбрам"""
    V = np.asarray(V, 'f8'); T = np.asarray(T, 'i4'); _, w = np.unique(np.round(V / 2e-5).astype('i8'), axis=0, return_inverse=True); w = w.reshape(-1)[T]; T = T[(w[:, 0] != w[:, 1]) & (w[:, 1] != w[:, 2]) & (w[:, 0] != w[:, 2])]; _, w = np.unique(np.round(V / 2e-5).astype('i8'), axis=0, return_inverse=True); w = w.reshape(-1)[T]
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); a = np.linalg.norm(f, axis=1); u = f / np.maximum(a, 1e-14)[:, None]; C = np.cos(np.radians(deg)); at = {}
    for i, t in enumerate(w):
        for v in t: at.setdefault(v, []).append(i)
    P, N, I, m = [], [], [], {}
    for i, t in enumerate(T):
        r = []
        for c in range(3):
            g = [j for j in at[w[i, c]] if u[j] @ u[i] > C]; n = f[g].sum(0); n /= max(np.linalg.norm(n), 1e-14); k = (w[i, c], *np.round(n, 2))
            if k not in m: m[k] = len(P); P.append(V[t[c]]); N.append(n)
            r.append(m[k])
        I.append(r)
    return np.array(P), np.array(N), np.array(I)
def solid(S):
    """замкнутый брус из сечений S[k][j]"""
    S = np.asarray(S, 'f8'); n, m, _ = S.shape; T = []
    for i in range(n - 1):
        for j in range(m): a, b, c, d = i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j; T += [(a, b, c), (a, c, d)]
    V = np.concatenate([*S, S[0].mean(0)[None], S[-1].mean(0)[None]]); e = n * m
    for j in range(m): T += [(e, (j + 1) % m, j), (e + 1, (n - 1) * m + j, (n - 1) * m + (j + 1) % m)]
    T = np.array(T); v = V[T]; vol = np.einsum('ij,ij->i', v[:, 0], np.cross(v[:, 1], v[:, 2])).sum(); return V, T if vol > 0 else T[:, ::-1]
def rod(a, b, r, n=10):
    a, b = np.array(a, 'f8'), np.array(b, 'f8'); d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, [1, 0, 0] if abs(d[0]) < .8 else [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); t = np.arange(n) * 2 * np.pi / n; c = np.outer(np.cos(t), u) * r + np.outer(np.sin(t), w) * r; return solid([a + c, b + c])

def build(n):
    q, N, yt, u = path(n); lat = 1 - np.abs(N[:, 1]); o = {}; at = lambda k, d, y: np.array([q[k, 0] + N[k, 0] * d, y, q[k, 1] + N[k, 1] * d])
    def plate(cen, sid, curl=0., th=.013):
        O = lerp(cen, sid, ss(.12, .6, lat)) * (.45 + .55 * (1 - ss(.95, 1., u))); S = []
        for k in range(n): # плита заходит под бампер на 6 см, сзади у неё стенка вверх: щели над плитой не видно
            y = yt[k] - .0005; c = curl * ss(.5, .92, u[k]); w = O[k]; S.append([at(k, d, h) for d, h in ((-.060, y - th), (w * .8, y - th + c * .45), (w - .001, y - th * .72 + c), (w, y - th * .40 + c), (w - .0015, y - .0010 + c), (w - .006, y + c * .9), (.004, y), (-.012, y), (-.014, y + .012), (-.022, y + .014), (-.060, y + .002))])
        return solid(S), O
    def fence(O, u0, u1, h, t=.007):
        g = []
        for s in (1, -1):
            S = []
            for v in np.linspace(u0, u1, 13):
                f = (s * v + 1) / 2 * (n - 1); k = int(min(f, n - 2)); f -= k; r = (v - u0) / (u1 - u0); hh = h * r ** 1.3 + .003; I = lambda A: A[k] * (1 - f) + A[k + 1] * f; p, e, y, w = I(q), I(N), I(yt), I(O); S.append([(p[0] + e[0] * d, y - .007 + b, p[1] + e[1] * d) for d, b in ((w - .006, 0), (w + t - .006, 0), (w + t + .001, hh), (w + .001, hh))])
            g.append(solid(S))
        return g
    A, O = plate(.030, .018); o['sl1'] = dict(k=[A])
    A, O = plate(.050, .030, .010); o['sl2'] = dict(k=[A, *fence(O, .66, .955, .060)])
    A, O = plate(.078, .034); rd, fx = [], []
    for x in (.14, .40, -.14, -.40): # тяги держатся за губу бампера прямо над плитой
        k = int(np.argmin(np.abs(q[:, 0] - x))); a = at(k, O[k] * .62, yt[k] + .001); b = at(k, -.004, .312); d = (b - a) / np.linalg.norm(b - a); rd.append(rod(a, b, .0036)); fx += [rod(a - (0, .001, 0), a + (0, .008, 0), .0095, 12), rod(b - d * .012, b, .0068, 10)]
    o['sl3'] = dict(k=[A, *fence(O, .68, .955, .070)], chrome=rd, gloss=fx)
    A, O = plate(.042, .024, .006); o['sl4'] = dict(k=[A])
    A, O = plate(.086, .036); g = []; U = []; h = .034
    for k in range(n): # второй ярус стоит на рёбрах над первым
        if u[k] > .80: continue
        w = lerp(.008, O[k] * .72, 1 - ss(.62, .80, u[k])); y = yt[k] + h; U.append([at(k, d, y + b) for d, b in ((.002, 0), (w, 0), (w + .002, .004), (w - .001, .008), (.002, .008))])
    for v in (.10, .32, .56):
        for s in (1, -1):
            k = int(round((s * v + 1) / 2 * (n - 1))); e = np.array([N[k, 0], 0, N[k, 1]]); t = np.array([e[2], 0, -e[0]]) * .0035; w = O[k] * .72; R = [at(k, .004, yt[k] - .003), at(k, w + .012, yt[k] - .003), at(k, w - .004, yt[k] + h + .003), at(k, .004, yt[k] + h + .003)]; g.append(solid([[p - t for p in R], [p + t for p in R]]))
    o['sl5'] = dict(k=[A, solid(U)], gloss=g); return o

def join(L):
    P, N, I, b = [], [], [], 0
    for V, T in L: p, m, i = shade(V, T); P.append(p); N.append(m); I.append(i + b); b += len(p)
    return np.concatenate(P), np.concatenate(N), np.concatenate(I)
if __name__ == '__main__':
    P, info, im = cario.load('C'); lod = sorted({k[:2] for k in P if '_Zksl' in k}); keep = {}
    for l in lod:
        k = f'{l}_Zksl4_k'
        if k in P: # клыки прежние: куски выше 28 см и только по бокам
            f = P[k]; pc = pieces(f); m = np.zeros(len(f['I']), bool)
            for i in np.unique(pc):
                v = f['P'][f['I'][pc == i]].reshape(-1, 3)
                if v[:, 1].max() > .29 and np.ptp(v[:, 0]) < .4: m |= pc == i
            if m.any(): keep[l] = (f['P'][f['I'][m]].reshape(-1, 3), f['N'][f['I'][m]].reshape(-1, 3))
    for l in lod:
        for s, g in build(61 if l == 'L0' else 27).items():
            for k in [k for k in P if k.startswith(f'{l}_Z{"k" + s}_')]: old = P.pop(k)
            for m, L in g.items():
                p, nn, i = join(L)
                if s == 'sl4' and l in keep: a, b = keep[l]; i = np.concatenate([i, np.arange(len(a)).reshape(-1, 3) + len(p)]); p = np.concatenate([p, a]); nn = np.concatenate([nn, b])
                P[f'{l}_Zk{s}_{m}'] = dict(P=p.astype('f4'), N=nn.astype('f4'), I=i.astype('i4'), ao=np.full(len(p), .9, 'f4')); print(l, s, m, len(i))
    cario.save('C', P, info, im)
