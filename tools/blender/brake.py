"""Новые тормозные диски вместо смятых: сверлёный диск с вентиляцией на торце, тёмный колокол и болты. После упрощения сеток дырчатые диски превращались в ком граней.
python tools/blender/brake.py код [код…]     правит game/assets/cars/<код>.glb на месте; повторный запуск ставит то же самое
Радиус и место берутся у прежнего диска (зона dc0 спереди, dc1 сзади, материал disc). Поправки: tools/blender/brake.json {"код": {"R": [перед, зад], "x": [перед, зад]}} (метры в местах колеса радиусом 0.362, x наружу)
"cal": [материал, rmin, xmax]  суппорт, попавший в крутящуюся зону спиц: куски глубже спиц переезжают в неподвижную зону cl (материал caliper, цвет calx в game/carnew.js)
"scrap": 1  убрать обломки надписей с боковины шины (куски до 6 граней)      "cl": 1  убрать обломки суппорта по другую сторону колеса, крышку ступицы вернуть спицам      "keep": 1  диск не менять"""
import json, os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from mend import add
from cario import sub, pieces
from bulb import lathe
HERE = os.path.dirname(os.path.abspath(__file__)); DK = (.03, .03, .032)
def turn(a): return np.stack([a[:, 2], a[:, 1], -a[:, 0]], 1) # ось вращения z → наружу x
def ring(P, k, pr, m, x, sm=0, col=None): V, N, T = lathe(pr, m, sm); add(P, k, turn(V) + [x, 0, 0], turn(N), T, col)
def disc(P, l, a, R, x):
    h, m = .0135, {'L0': 48, 'L1': 20, 'L2': 12}[l]; Ri = .61 * R; z = f'{l}_Zdc{a}_'; n0 = sum(len(P[k]['I']) for k in P if k.startswith(z))
    if l == 'L2': ring(P, z + 'disc', [(R, h), (Ri, h)], m, x); ring(P, z + 'trim', [(Ri, h), (.0, h + .012)], m, x, 0, DK); return sum(len(P[k]['I']) for k in P if k.startswith(z)) - n0
    ring(P, z + 'disc', [(R, .006), (R, h - .001), (R - .0012, h), (Ri, h), (Ri - .001, .004)], m, x)
    ring(P, z + 'trim', [(R - .004, -.006), (R - .004, .006)], m, x, 0, (.012, .012, .013)); ring(P, z + 'disc', [(R, -h), (R, -.006)], m, x) # щель вентиляции на торце
    ring(P, z + 'trim', [(Ri - .001, .004), (.50 * R, .005), (.46 * R, .030), (.43 * R, .033), (.0, .034)], m if l == 'L0' else 14, x, 0, DK)
    if l == 'L0':
        V, N, T = lathe([(.0052, .0), (.0052, .0045), (.0042, .0055), (0, .0055)], 6, 0)
        for i in range(10): t = i * np.pi / 5; o = np.array([x + .0045, np.sin(t) * .555 * R, np.cos(t) * .555 * R]); add(P, z + 'metal', turn(V) + o, turn(N), T, (.55, .55, .57))
        H, c = [], np.linspace(0, 2 * np.pi, 7)[:-1] # отверстия: тёмные кружки по спирали
        for i in range(16):
            for j in range(4): r = Ri + (R - Ri) * (.17 + .22 * j); t = i * np.pi / 8 + j * .13; H.append((np.sin(t) * r, np.cos(t) * r))
        q = np.array([[(x + h + .0007, y + np.sin(b) * .0042, w + np.cos(b) * .0042) for b in c[::-1]] for y, w in H]).reshape(-1, 3); T = np.concatenate([np.array([(0, i, i + 1) for i in range(1, 5)]) + 6 * n for n in range(len(H))]); f = np.cross(q[T[0, 1]] - q[T[0, 0]], q[T[0, 2]] - q[T[0, 0]])
        add(P, z + 'trim', q, np.tile([1., 0, 0], (len(q), 1)), T if f[0] > 0 else T[:, ::-1], (.008, .008, .009))
    return sum(len(P[k]['I']) for k in P if k.startswith(z)) - n0
def split(P, k, test):
    """делит сетку по кускам: test(граней, точки, радиусы, углы) → True в выбранную часть"""
    q = P[k]; pc = pieces(q); on = np.zeros(len(pc), bool)
    for j in np.unique(pc): m = pc == j; v = q['P'][q['I'][m]].reshape(-1, 3); on |= m & bool(test(int(m.sum()), v, np.hypot(v[:, 1], v[:, 2])))
    a, b = (sub(q, on) if on.any() else None), (sub(q, ~on) if (~on).any() else None)
    if b is None: del P[k]
    else: P[k] = b
    return a
def tidy(P, o):
    log = []
    for k in [k for k in P if re.match(r'L[012]_Zsp[01]_', k)]:
        if 'cal' in o and k.endswith('_' + o['cal'][0]):
            a = split(P, k, lambda n, v, r: r.min() > o['cal'][1] and v[:, 0].max() < o['cal'][2])
            if a is not None: add(P, k.replace('_Zsp', '_Zcl').rsplit('_', 1)[0] + '_caliper', a['P'], a['N'], a['I'], None); log.append(f'{k}: суппорт {len(a["I"])} гр')
        if o.get('scrap') and k in P:
            a = split(P, k, lambda n, v, r: n <= 6 and r.min() > .28 and v[:, 0].min() > .12)
            if a is not None: log.append(f'{k}: обломков {len(a["I"])} гр')
    for k in [k for k in P if o.get('cl') and re.match(r'L[012]_Zcl[01]_', k)]:
        a = split(P, k, lambda n, v, r: r.max() < .06)
        if a is not None: add(P, k.replace('_Zcl', '_Zsp').rsplit('_', 1)[0] + '_trim', a['P'], a['N'], a['I'], DK); log.append(f'{k}: ступица {len(a["I"])} гр')
        if k not in P: continue
        q = P[k]; pc = pieces(q); j = np.bincount(pc).argmax(); c = q['P'][q['I'][pc == j]].reshape(-1, 3).mean(0); c = c[1:] / max(np.linalg.norm(c[1:]), 1e-6)
        a = split(P, k, lambda n, v, r: (v[:, 1:].mean(0) / max(np.linalg.norm(v[:, 1:].mean(0)), 1e-6)) @ c < .3)
        if a is not None: log.append(f'{k}: обломков {len(a["I"])} гр')
    return log
if __name__ == '__main__':
    J = json.load(open(HERE + '/brake.json', encoding='utf8')) if os.path.exists(HERE + '/brake.json') else {}
    for i in sys.argv[1:]:
        P, info, im = cario.load(i); o = J.get(i, {}); log = tidy(P, o); was = info.get('brake') or {}
        for a in (0, 1) if not o.get('keep') else ():
            k = f'L0_Zdc{a}_disc'; w = was.get(str(a))
            if w: R, x = w
            else:
                v = P[k]['P'][P[k]['I']].reshape(-1, 3) if k in P else np.array([[.01, .21, 0]]); r = np.hypot(v[:, 1], v[:, 2]); R = float(r.max()); e = v[r > .93 * R][:, 0]; x = float((e.min() + e.max()) / 2)
                if f'L0_Zcl{a}_caliper' in P: c = P[f'L0_Zcl{a}_caliper']['P']; R = min(R, float(np.hypot(c[:, 1], c[:, 2]).max()) - .006)
            R = o['R'][a] if 'R' in o else R; x = o['x'][a] if 'x' in o else x; was[str(a)] = [round(R, 4), round(x, 4)]; n = 0
            for l in ('L0', 'L1', 'L2'):
                for q in [q for q in P if re.match(rf'{l}_Zdc{a}_(disc|trim|metal)$', q)]: n -= len(P[q]['I']); del P[q]
                if any(q.startswith(f'{l}_Zsp{a}') for q in P): n += disc(P, l, a, R, x)
            log.append(f'ось {a}: R {R:.3f} x {x:.3f} граней {n:+d}')
        info['brake'] = was; f = cario.path(i)
        if len(i) > 1 and os.path.exists(f): os.remove(f)
        cario.save(i, P, info, im); print(i, '; '.join(log), flush=True)
