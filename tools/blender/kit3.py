"""Посадка обвеса и мелочи у 13 машин копии cars3 прямо в готовом файле: python tools/blender/kit3.py код [код…]
Запускать после fix3.py (он собирает машину из основы со старым обвесом). Повторный запуск ничего не портит. Проверка: kit_air.py и tools/view."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fix3 import *
from scipy.spatial import cKDTree
OUT = f'{ROOT}/game/assets/cars' if 'ROOT' in globals() else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game', 'assets', 'cars')
def kp(P, s): return [k for k in P if re.match(rf'L\d_Zk{s}_', k)]
def pull(P, ss, x0, x1):
    """края детали шире кузова: всё дальше x0 от середины ужато так, чтобы край встал на x1"""
    n = 0
    for s in ss:
        ks = kp(P, s); m = max(np.abs(P[k]['P'][:, 0]).max() for k in ks)
        if m < x1 + .002: continue
        for k in ks: v = P[k]['P'] = P[k]['P'].copy(); a = np.abs(v[:, 0]); f = a > x0; v[f, 0] = np.sign(v[f, 0]) * (x0 + (a[f] - x0) * (x1 - x0) / (m - x0))
        n += 1
    return n
def move(P, s, d):
    for k in kp(P, s): P[k]['P'] = (P[k]['P'] + np.array(d, 'f4')).astype('f4')
def plates(P, s, over=.004):
    """щитки по краям губы висели рядом с ней: прижаты вбок до касания"""
    n = 0
    for k in kp(P, s):
        q = P[k]; c, lo, hi = bb(q); big = np.argmax([(c == j).sum() for j in range(len(lo))]); t = tris(q).astype('f8'); T = t[c == big]; g = np.concatenate([T.reshape(-1, 3)] + [T[:, a] * w + T[:, b] * (1 - w) for a, b in ((0, 1), (1, 2), (2, 0)) for w in (.25, .5, .75)]); v = q['P'] = q['P'].copy()
        for j in range(len(lo)):
            if j == big or lo[j][0] * hi[j][0] < 0: continue
            i = np.unique(q['I'][c == j]); sg = np.sign(v[i, 0].mean()); near = g[(g[:, 2] > lo[j][2] - .02) & (g[:, 2] < hi[j][2] + .02) & (g[:, 0] * sg > 0)]
            if not len(near): near = g[np.argsort(np.abs(g[:, 2] - (lo[j][2] + hi[j][2]) / 2))[:40]]; near = near[near[:, 0] * sg > 0]
            e = (near[:, 0] * sg).max(); a = (v[i, 0] * sg).min(); y = near[:, 1].max()
            if a > e - over + .0005: v[i, 0] -= sg * (a - e + over); n += 1
            if v[i, 1].min() > y - .003: v[i, 1] -= v[i, 1].min() - y + .006
    return n
def rx7(P, info): return f'диффузоры уже {pull(P, ("df1", "df2", "df3", "df6"), .40, .505)}, df5 {df5(P)}'
def df5(P):
    if min(P[k]['P'][:, 1].min() for k in kp(P, 'df5')) < .32: return 'на месте'
    move(P, 'df5', DF5); return 'выдвинут'
DF5 = (0, -.075, -.035)
def lbgtr(P, info): return f'диффузоры уже {pull(P, ("df1", "df3", "df6"), .36, .455)}'
def bits(P, s, small):
    """обрывки мельче small граней, висящие отдельно, убраны"""
    n = 0
    for k in kp(P, s):
        c, lo, hi = bb(P[k]); m = np.bincount(c, minlength=len(lo)); f = m[c] < small
        if f.any() and not f.all(): n += int(cut(P, k, f))
    return n
def z300(P, info): return f'обрывки {bits(P, "sl6", 12)}, щитки {plates(P, "sl6")}, губы уже {pull(P, ("sl3", "sl5"), .88, .935)}'
def nsx(P, info): return f'щитки {plates(P, "sl6")}, губы уже {pull(P, ("sl1", "sl3", "sl5"), .855, .912)}'
def r32(P, info): return f'щитки {plates(P, "sl6")}'
def sti(P, info): return f'щитки {plates(P, "sl6")}'
def s15(P, info):
    n = 0
    for k in kp(P, 'rf11'):
        if k.endswith('_k') and P[k]['P'][:, 2].min() < -.96: v = P[k]['P'] = P[k]['P'].copy(); v[:, 2] = -.8745 + (v[:, 2] + .907) * .92; n += 1
    return f'крыло на крыше над стойками {n}, губа уже {pull(P, ("sl7",), 1.10, 1.155)}'
def gtr(P, info):
    hx, hz = info['hubs'][0]; R = info['RA'][0]; n = 0
    for k in parts(P, '[a-z]*_paint1', '012'): c = mid(P[k]); r = np.hypot(R - c[:, 1], hz - c[:, 2]); n += cut(P, k, (r > R * .95) & (r < R * 1.36) & (np.abs(c[:, 0]) < abs(hx) + .055) & (c[:, 1] < .80) & (c[:, 2] < hz), 'trim', LIN)
    # полка родного крыла перед широкой накладкой просвечивала сквозь чёрный подкрылок
    for k in parts(P, '[a-z]*_paint1', '012'): t = tris(P[k]); c = t.mean(1); r = np.hypot(R - c[:, 1], hz - c[:, 2]); n += cut(P, k, (np.abs(t[:, :, 0]).max(1) < .985) & (np.abs(c[:, 0]) > .88) & (r > R) & (r < .53) & (c[:, 1] > .28) & (c[:, 1] < .80) & (c[:, 2] < hz), 'trim', LIN)
    return f'белые сколы в передней арке {n}, губы уже {pull(P, ("sl2", "sl3", "sl7"), .935, .995)}'
def kenmeri(P, info):
    # трубы «бамбук» стояли перед фонарём: наклонены ниже и короче
    n = 0; pv = np.array([.255, -2.235]); a = np.radians(27); ca, sa = np.cos(a), np.sin(a)
    if max(P[k]['P'][:, 1].max() for k in kp(P, 'ex6')) > .7:
        for k in kp(P, 'ex6'):
            q = P[k]; c, lo, hi = bb(q); v = q['P'] = q['P'].copy(); q['N'] = q['N'].copy()
            for j in range(len(lo)):
                if hi[j][1] < .4: continue
                i = np.unique(q['I'][c == j]); y, z = v[i, 1] - pv[0], v[i, 2] - pv[1]; y, z = y * ca + z * sa, -y * sa + z * ca; u = np.array([.27, -.963]); s = y * u[0] + z * u[1]; w = np.where(s > .05, .05 + (s - .05) * .62, s) - s
                v[i, 1], v[i, 2] = y + w * u[0] + pv[0], z + w * u[1] + pv[1]; ny, nz = q['N'][i, 1].copy(), q['N'][i, 2].copy(); q['N'][i, 1], q['N'][i, 2] = ny * ca + nz * sa, -ny * sa + nz * ca; n += 1
    return f'трубы ex6 опущены {n}, губы уже {pull(P, ("sl3", "sl5", "sl7"), .81, .858)}'
def r34(P, info):
    """значок в решётке: от него оставались буквы G и T. Собран целиком: GT над красной R"""
    t = take(P, '_chrome', (0, .05, .55, .70, 2.30, 2.40)) + take(P, '_gloss', (0, .17, .55, .69, 2.30, 2.38), lod='12', size=(0, .2)) + take(P, '_gloss', (0, .05, .55, .70, 2.33, 2.40), lod='0', size=(0, .1))
    zf = lambda y: 2.351 + (.645 - y) * .28; sl = lambda x, y: x + (y - .625) * .16
    def put(l, m, Q, h, dep, col, gr=0.):
        key = f'L{l}_Z_{m}'; V, N, I = [], [], []
        for p in Q:
            p = np.array(p, 'f8'); c = p.mean(0); p = c + (p - c) + np.sign(p - c) * gr; F = [np.array([sl(x, y), y, zf(y) + h]) for x, y in p]; B = [f - np.array([0, 0, dep]) for f in F]; w = len(F)
            for fc in [F] + ([] if l == '2' else [[F[(a + 1) % w], F[a], B[a], B[(a + 1) % w]] for a in range(w)]):
                n = np.cross(fc[1] - fc[0], fc[2] - fc[0]); n /= np.linalg.norm(n); b = len(V); V += fc; N += [n] * len(fc); I += [(b, b + a, b + a + 1) for a in range(1, len(fc) - 1)]
        g = dict(P=np.array(V, 'f4'), N=np.array(N, 'f4'), I=np.array(I, 'i4'), ao=np.full(len(V), .97, 'f4')); po.put(P, key, po.dress(g, key, col)); return len(I)
    b = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    G = [b(-.034, -.027, .636, .662), b(-.031, -.003, .660, .667), b(-.031, -.003, .631, .638), b(-.010, -.003, .636, .649), b(-.018, -.003, .646, .651)]
    T_ = [b(.001, .034, .660, .667), b(.0140, .0215, .631, .661)]
    R_ = [b(-.022, -.010, .583, .624), b(-.030, -.003, .577, .584), b(-.028, .020, .617, .625), b(-.012, .020, .598, .605), b(.014, .026, .602, .620), [(-.002, .600), (.020, .578), (.034, .578), (.012, .600)]]; n = 0
    for l in '012':
        n += put(l, 'chrome', G + T_, .004, .010, (.62, .62, .63)); n += put(l, 'chrome', R_, .0015, .008, (.62, .62, .63), .0018) if l != '2' else 0; n += put(l, 'gloss', R_, .0045, .006, (.42, .008, .010))
    return f'значок GT-R целиком: старых кусков {t}, граней {n}'
if __name__ == '__main__':
    for i in sys.argv[1:]:
        P, info, im = cario.load(i); a = count(P); print(i, globals()[i](P, info), a, count(P), flush=True); f = f'{OUT}/{i}.glb'; os.remove(f); cario.save(i, P, info, im)
