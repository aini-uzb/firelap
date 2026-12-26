"""Кладёт обвес из tools/blender/out/kit/<код>.npz (kit_new.py) в файл машины. Старые варианты с теми же номерами заменяются, вынутые из модели (губа 6, пороги 5, диффузор 5, капот 8) остаются.
python tools/blender/kit_put.py [e30 r8] [out=папка]"""
import sys, os, re, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cario, glbio, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); OWN = {'sl6', 'sk5', 'df5', 'hd8'}
CFG = json.load(open(f'{HERE}/kit_new.json', encoding='utf8'))['cars']
def lid(P):
    """крыло стоит на крышке (панель t): у неё под опорами спойлеров лежит именно она, а не крылья машины"""
    T = [q for k, q in P.items() if k.startswith('L0_Zt_')]; W = [q for k, q in P.items() if re.match(r'L0_Zksp\d+_', k)]
    if not T or not W: return 0
    F = {'t': T, 'o': [q for k, q in P.items() if re.match(r'L0_Z(u?|_|m|n|f)_', k) and not k.endswith(('_glass', '_inner'))]}; d = .008; z0 = min(q['P'][:, 2].min() for q in T) - .1; z1 = max(q['P'][:, 2].max() for q in T) + .3
    R = {k: cario.raster({str(j): q for j, q in enumerate(L)}, [str(j) for j in range(len(L))], ax=(0, 2, 1), sg=1, x0=-1.15, x1=1.15, y0=z0, y1=z1, d=d, near=-1)[0] for k, L in F.items() if L}; n = m = 0
    for q in W:
        v = q['P']; j = ((v[:, 0] + 1.15) / d).astype(int); i = ((v[:, 2] - z0) / d).astype(int); g = (i >= 0) & (i < R['t'].shape[0]) & (j >= 0) & (j < R['t'].shape[1]); v, i, j = v[g], i[g], j[g]; t = R['t'][i, j]; o = R['o'][i, j] if 'o' in R else t * 0 - 9
        near = np.abs(np.maximum(t, o) - v[:, 1]) < .006; n += int((near & (t > o)).sum()); m += int((near & (t <= o)).sum())
    return int(n > 1.5 * m)
def put(i, out=None, P=None, info=None, im=None):
    f = f'{HERE}/out/kit/{i}.npz'
    if P is None: P, info, im = cario.load(i)
    if os.path.exists(f):
        for k in [k for k in P if k.startswith('L0_Zk') and re.match(r'L0_Zk([a-z]+\d+)_', k)[1] not in OWN]: del P[k]
        for k, q in glbio.load_npz(f).items():
            q = dict(q); mat = k.split('_')[-1]
            if mat in ('gloss', 'metal', 'chrome', 'trim', 'gap'): q['col'] = np.tile(np.array(dict(metal=(.42, .43, .45), chrome=(.62, .62, .63), gap=(.008, .008, .009)).get(mat, (.018, .018, .020)), 'f4'), (len(q['P']), 1))
            P[k] = q
    kit = {}
    for k in P:
        m = re.match(r'L0_Zk([a-z]+)(\d+)_', k)
        if m: kit.setdefault(m[1], set()).add(int(m[2]))
    if any(k.startswith('L0_Zw_') for k in P): kit.setdefault('sp', set()).add(1) # заводское крыло можно снять
    info['kit'] = {k: sorted(v) for k, v in sorted(kit.items())}; s = CFG.get(i, {}).get('sig', {}).get('name')
    if s: info['kn'] = {'sp': s, **CFG[i].get('kn', {})}
    A = {f'{k}{n}': v['name'] for k in ('ar', 'ex') for n, v in CFG.get(i, {}).get(k, {}).items() if int(n) in kit.get(k, ())} # у арок и выхлопа своё имя у каждого варианта
    if A: info['kn'] = {**{k: v for k, v in info.get('kn', {}).items() if not re.match(r'(ar|ex)\d', k)}, **A}
    info['lid'] = lid(P)
    info['bs'] = CFG.get(i, {}).get('best', next((v for v in (5, 6, 12, 18, 3, 2) if v in kit.get('sp', ())), 0))
    cario.save(f'{out}/{i}.glb' if out else i, P, info, im)
    return i + ' ' + json.dumps(info['kit'])
if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if '=' not in x]; o = dict(x.split('=', 1) for x in sys.argv[1:] if '=' in x).get('out')
    for i in a or list(CFG): print(put(i, o))
