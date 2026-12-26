"""Настоящие линзы и отражатели вместо плоских дисков-заглушек в фарах и круглых фонарях. Запись на машину: tools/blender/bulb/<код>.json
python tools/blender/bulb.py код [код…]      (правит game/assets/cars/<код>.glb на месте; повторный запуск сначала убирает прежние лампы)
{"disc": 1,                      убрать плоские диски-заглушки (материал head, 60 граней)
 "cut": [["head", x0,x1,y0,y1,z0,z1], …],     убрать куски материала, целиком лежащие в коробке (правая сторона, левая так же)
 "put": [["proj", x, y, z, r, наклон вверх°, поворот наружу°], …]}   x y z середина передней кромки (z null: сама сядет на то, что видно за колпаком), r внешний радиус, метры
виды: proj линзовый модуль (рамка, кольцо, выпуклая линза); refl отражатель чашей с лампой; ring светящееся кольцо; glass круглое стекло поверх; tail круглый фонарь (красная чаша и лампа); far то же, но только у соперника и вдали; cup тёмное дно в середине кольца"""
import json, os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from cario import sub, pieces
from mend import add
HERE = os.path.dirname(os.path.abspath(__file__))
# профиль: материал, цвет, сглаживать ли, точки (радиус, вперёд) в долях r снаружи внутрь
K = {
    'proj': [('gloss', (.012, .012, .014), 0, [(1.02, -.45), (1.0, 0), (.93, .07), (.84, .05), (.80, -.10)]), ('chrome', (.6, .6, .62), 0, [(.82, -.06), (.79, .03), (.72, .03), (.69, -.06)]),
             ('head', None, 1, [(.70, -.06), (.66, .04), (.54, .16), (.36, .25), (.18, .29), (0, .305)])],
    'refl': [('gloss', (.012, .012, .014), 0, [(1.03, -.3), (1.03, .02), (.97, .05), (.94, 0)]), ('chrome', (.62, .62, .64), 1, [(.95, .01), (.88, -.12), (.72, -.32), (.50, -.48), (.26, -.57), (0, -.60)]),
             ('head', None, 1, [(.20, -.56), (.20, -.38), (.15, -.30), (0, -.27)])],
    'ring': [('head', None, 1, [(1.0, -.02), (.985, .05), (.94, .07), (.895, .05), (.88, -.02)])],
    'glass': [('lens', None, 1, [(1.0, 0), (.80, .09), (.52, .16), (.26, .19), (0, .20)])],
    'far': [('brake', None, 1, [(1.0, 0), (.70, .05), (.35, .075), (0, .08)])], # круглый фонарь соперника и дальней ступени: рисунок ложится сюда
    'cup': [('gloss', (.012, .012, .014), 1, [(1.0, 0), (.7, -.12), (.35, -.18), (0, -.2)])], # тёмное дно в середине кольца фонаря
    'tail': [('gloss', (.012, .012, .014), 0, [(1.03, -.3), (1.03, .02), (.97, .05), (.94, 0)]), ('brake', None, 1, [(.95, 0), (.80, -.10), (.55, -.17), (.28, -.20), (0, -.21)])],
}
SEG = {'L0': 30, 'L1': 12, 'L2': 8}

def lathe(pr, m, smooth):
    """тело вращения вокруг z, лицом в +z"""
    an = np.linspace(0, 2 * np.pi, m, endpoint=False); C = np.stack([np.cos(an), np.sin(an)], 1); V = []; N = []; T = []
    seg = [(pr[i], pr[i + 1]) for i in range(len(pr) - 1)]; nr = [np.array([(b[1] - a[1]), -(b[0] - a[0])]) for a, b in seg]; nr = [q / max(np.linalg.norm(q), 1e-9) for q in nr]
    nr = [q if q[1] > 0 or (abs(q[1]) < 1e-6 and q[0] > 0) else q for q in nr]
    for i, (a, b) in enumerate(seg):
        na = nr[i] if not smooth or i == 0 else nr[i] + nr[i - 1]; nb = nr[i] if not smooth or i == len(seg) - 1 else nr[i] + nr[i + 1]; o = len(V) * 1
        if smooth and b[0] == 0: nb = np.array([0., 1.])
        for p, n in ((a, na), (b, nb)):
            n = n / max(np.linalg.norm(n), 1e-9)
            for c in C: V.append((c[0] * p[0], c[1] * p[0], p[1])); N.append((c[0] * n[0], c[1] * n[0], n[1]))
        for j in range(m):
            k = (j + 1) % m
            if a[0] > 0: T.append((o + j, o + k, o + m + j))
            if b[0] > 0: T.append((o + k, o + m + k, o + m + j))
    V, N, T = np.array(V, 'f8'), np.array(N, 'f8'), np.array(T); f = V[T]; fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); bad = (fn * N[T].mean(1)).sum(1) < 0; T[bad] = T[bad][:, ::-1]
    return V, N, T

def parts(kind, l):
    if kind == 'far' and l == 'L0': return
    for mt, col, sm, pr in K[kind]:
        if l == 'L2' and mt in ('gloss', 'chrome', 'lens'): continue
        yield mt, col, sm, (pr if l == 'L0' or len(pr) < 4 else pr[::2] + ([pr[-1]] if len(pr) % 2 == 0 else []))

def turn(V, up, out):
    a, b = np.radians(up), np.radians(out); y = V[:, 1] * np.cos(a) + V[:, 2] * np.sin(a); z = V[:, 2] * np.cos(a) - V[:, 1] * np.sin(a); return np.stack([V[:, 0] * np.cos(b) + z * np.sin(b), y, z * np.cos(b) - V[:, 0] * np.sin(b)], 1)

def wipe(P, l, want, box):
    """убрать прежние лампы: отдельные куски ровно с тем же числом граней внутри цилиндра"""
    n = 0
    for k in [k for k in P if re.match(l + r'_Z[a-z]?_(head|chrome|gloss|lens|brake)$', k)]:
        q = P[k]; pc = pieces(q); on = np.zeros(len(pc), bool)
        for i in np.unique(pc):
            m = pc == i; v = q['P'][q['I'][m]].reshape(-1, 3).copy(); s = 1 if v[:, 0].mean() > 0 else -1; v[:, 0] *= s
            if box(k.split('_')[-1], int(m.sum()), v.min(0), v.max(0)): on |= m
        if on.any():
            n += int(on.sum()); r = sub(q, ~on)
            if r is None: del P[k]
            else: P[k] = r
    return n

def hit(P, x, y, skip, sg=1):
    """ближайшая к глазу поверхность в точке x, y (sg 1 смотрим спереди, -1 сзади), материалы skip не считаются"""
    b = -99.
    for k in P:
        m = re.match(r'L0_Z([a-z]?)_([a-z]+\d?)$', k)
        if not m or m[2] in skip or m[1] in 'yf' and m[1]: continue
        t = P[k]['P'][P[k]['I']]; p = t[:, :, :2] - np.array([x, y], 'f4'); e = np.stack([p[:, i, 0] * p[:, (i + 1) % 3, 1] - p[:, i, 1] * p[:, (i + 1) % 3, 0] for i in range(3)], 1); w = e.sum(1)
        on = ((e >= 0).all(1) | (e <= 0).all(1)) & (np.abs(w) > 1e-10) & (t[:, :, 2].mean(1) * sg > .8)
        if on.any(): z = (np.roll(e[on], 2, 1) / w[on][:, None] * t[on][:, :, 2]).sum(1) * sg; b = max(b, float(z.max()))
    return b

def seat(P, x, y, r, kind):
    """глубина посадки: лампа стоит на том, что видно за колпаком, и не касается колпака"""
    sg = -1 if kind[-1] == '-' else 1; Q = [(x + r * .55 * np.cos(a), y + r * .55 * np.sin(a)) for a in np.arange(0, 6.28, .785)] + [(x, y)]
    lens = ('lens', 'lensr', 'lenso'); a = [hit(P, *q, lens + ('head', 'brake'), sg) for q in Q]; b = [hit(P, *q, ('head', 'brake', 'trim', 'gloss', 'chrome', 'inner', 'tex', 'k', 'carbon', 'paint1', 'gap'), sg) for q in Q]
    a = [q for q in a if q > -9]; b = [q for q in b if q > -9]; z = float(np.median(a)) + .15 * r if a else (min(b) - .5 * r if b else 0.)
    return round(sg * (min(z, min(b) - .36 * r) if b else z), 4), a, b

def bulb(P, info, d):
    old = info.pop('bulb', None) or []; log = []; put = None
    for l in ('L0', 'L1', 'L2'):
        cnt = {(b[0], mt): len(lathe(pr, SEG[l], sm)[2]) for b in old for mt, _, sm, pr in parts(b[0], l)}
        def was(mt, n, lo, hi):
            for b in old:
                if cnt.get((b[0], mt)) == n and (np.abs((lo + hi)[:2] / 2 - np.array(b[1:3])) < b[4] * .35).all() and (hi - lo)[:2].max() < b[4] * 2.3: return True
            return False
        def drop(mt, n, lo, hi):
            if d.get('disc') and mt == 'head' and n <= 60 and abs((hi - lo)[0] - (hi - lo)[1]) < .006 and (hi - lo)[2] < .03 and (hi - lo)[0] > .05 and lo[2] > .8: return True
            return any(c[0] == mt and (lo >= np.array(c[1::2]) - 1e-4).all() and (hi <= np.array(c[2::2]) + 1e-4).all() for c in d.get('cut', []))
        a = wipe(P, l, 0, was) if old else 0; b = wipe(P, l, 0, drop); n = 0
        if put is None: put = [[k, x, y, z if z is not None else seat(P, x, y, r, k + ('-' if k in ('tail', 'far', 'cup') else ''))[0], r, *g] for k, x, y, z, r, *g in d.get('put', [])]
        for kind, x, y, z, r, *ang in put:
            up, ou = (ang + [0, 0])[:2]
            for mt, col, sm, pr in parts(kind, l):
                V, N, T = lathe(pr, SEG[l], sm); V = turn(V * r, up, ou); N = turn(N, up, ou)
                if kind in ('tail', 'far', 'cup') or z < 0: V = V * [1, 1, -1]; N = N * [1, 1, -1]; T = T[:, ::-1]
                V = V + [x, y, z]; m = np.array([-1, 1, 1])
                add(P, f'{l}_Z_{mt}', V, N, T, col); n += 2 * add(P, f'{l}_Z_{mt}', V * m, N * m, T[:, ::-1], col)
        log.append(f'{l}: прежних -{a}, заглушек -{b}, новых +{n}')
    info['bulb'] = [list(q[:5]) for q in put]
    return '; '.join(log) + '; глубина ' + ' '.join(str(q[3]) for q in put)
if __name__ == '__main__':
    for i in sys.argv[1:]:
        d = json.load(open(f'{HERE}/bulb/{i}.json', encoding='utf8')); P, info, im = cario.load(i); t = bulb(P, info, d); f = cario.path(i)
        if len(i) > 1 and os.path.exists(f): os.remove(f) # копия с жёсткой ссылкой не должна измениться у соседей
        cario.save(i, P, info, im); print(i, t, flush=True)
