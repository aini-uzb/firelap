# Камни, скалы и подлесок открытых карт, вторая половина: картинки в сжатый набор, сетки в один файл. Первая половина scat_geo.py.
#   python -P tools/land/scat.py E:/GameTools/polyhaven/models E:/GameTools/scat
# Пишет game/assets/tex/scat.bc (16 слоёв по 1024 точки: цвет и затенение щелей либо вырез, потом наклоны) и game/assets/scat.bin (сетки, в git)
import json, os, sys, time
import concurrent.futures as cf
import cv2, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT + '/tools/tex')
sys.path.insert(0, ROOT + '/tools/land')
import bc
from scat_list import ITEMS
N = 1024
# модель: к какому среднему цвету подтянуть (яркость прямая), насколько, сколько своей насыщенности оставить
ROCK, WARM = (.205, .188, .162), (.235, .205, .165)
TONE = dict(boulder_01=(ROCK, .7, .6), namaqualand_boulder_02=(ROCK, .8, .5), namaqualand_boulder_05=(ROCK, .8, .5), rock_moss_set_01=((.120, .122, .075), .35, .95), rock_moss_set_02=((.120, .122, .075), .35, .95),
            coast_rocks_05=((.150, .142, .128), .7, .6), namaqualand_cliff_01=(WARM, .8, .55), namaqualand_cliff_02=(WARM, .8, .55), coastal_cliff_02=(WARM, .8, .55), rock_face_01=(WARM, .8, .55), mountainside=(WARM, .8, .55),
            tree_stump_01=(None, 0, .9), dead_tree_trunk_02=(None, 0, .85), fern_02=((.052, .088, .022), .75, 1), shrub_02=((.050, .078, .022), .7, 1), stone_fire_pit=(ROCK, .5, .6))
LAYERS = list(TONE)
SKIP = {'netl', 'pier'}
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
srgb = lambda a: np.where(np.clip(a, 0, 1) <= .0031308, np.clip(a, 0, 1) * 12.92, 1.055 * np.power(np.clip(a, 1e-9, 1), 1 / 2.4) - .055) * 255
rd = lambda p, f=cv2.IMREAD_COLOR: cv2.imdecode(np.fromfile(p, np.uint8), f)


def layer(a):
    src, m = a
    cv2.setNumThreads(2)
    d = f'{src}/{m}/textures/{m}_'
    c = lin(rd(d + 'diff_2k.jpg')[..., ::-1].astype(np.float32) / 255).astype(np.float32)
    n = rd(d + 'nor_gl_2k.jpg')[..., ::-1].astype(np.float32) / 127.5 - 1
    ao = rd(d + 'arm_2k.jpg')[..., 2].astype(np.float32) / 255 if os.path.exists(d + 'arm_2k.jpg') else np.ones(c.shape[:2], np.float32)
    al = None
    if os.path.exists(d + 'alpha_2k.png'):
        al = rd(d + 'alpha_2k.png', cv2.IMREAD_UNCHANGED).astype(np.float32)
        al = (al[..., 0] if al.ndim == 3 else al) / (65535 if al.max() > 255 else 255)
        # цвет листа растекается под вырез: без тёмной каймы на мелких ступенях
        w, q = al[..., None] + 1e-4, c * (al[..., None] + 1e-4)
        for s in (3, 12, 48):
            b = cv2.GaussianBlur(q, (0, 0), s) / np.maximum(cv2.GaussianBlur(w[..., 0], (0, 0), s), 1e-5)[..., None]
            k = np.clip(cv2.GaussianBlur(al, (0, 0), s)[..., None] * 8, 0, 1)
            c = np.where(al[..., None] > .5, c, b * k + c * (1 - k))
        cov = float((al > .5).mean())
    g = c @ np.float32([.2126, .7152, .0722])
    to, k, sat = TONE[m]
    c = g[..., None] * (1 - sat) + c * sat
    if to:
        mk = al > .5 if al is not None else g > .02
        c = c * (1 - k + k * np.float32(to) / np.maximum(c[mk].mean(0), 1e-3))
    if al is None:
        c = c * (.35 + .65 * ao[..., None])
    half = lambda x: x.reshape(x.shape[0] // 2, 2, x.shape[1] // 2, 2, -1).mean((1, 3))
    c, n, a4 = half(c), half(n[..., :2]), half((ao if al is None else al)[..., None])
    c, n, a4 = c[::-1], n[::-1], a4[::-1]  # первая строка в видеокарте нижняя
    C, Q = b'', b''
    while True:
        a = a4
        if al is not None:  # дальняя ступень не должна редеть: порог подбираем так, чтобы листвы осталось столько же
            t = np.quantile(a, 1 - cov) if a.size > 16 else .5
            a = np.clip(a * .5 / max(t, .05), 0, 1)
        C += bc.bc7(np.dstack([srgb(c), a * 255]).round().astype(np.uint8), (1, 1.35, .8, 1.2 if al is not None else .5))
        Q += bc.bc5(n * 127.5 + 127.5)
        if c.shape[0] == 1:
            break
        c, n, a4 = half(c), half(n), half(a4)
    return m, C, Q


if __name__ == '__main__':
    src, tmp = sys.argv[1:3]
    t0 = time.time()
    with cf.ProcessPoolExecutor(4) as P:
        R = {m: (c, n) for m, c, n in P.map(layer, [(src, m) for m in LAYERS])}
    os.makedirs(f'{ROOT}/game/assets/tex', exist_ok=True)
    with open(f'{ROOT}/game/assets/tex/scat.bc', 'wb') as f:
        for i in (0, 1):
            for m in LAYERS:
                f.write(R[m][i])
    print('картинки', os.path.getsize(f'{ROOT}/game/assets/tex/scat.bc') >> 20, 'МБ,', round(time.time() - t0), 'с', flush=True)
    Z = np.load(tmp + '/geo.npz')
    meta = json.load(open(tmp + '/geo.json', encoding='utf8'))
    mod = {i['id']: i['m'] for i in ITEMS}
    H, B, at = [], [], 0
    def put(a):
        global at
        b = a.tobytes()
        b += b'\0' * (-len(b) % 4)
        B.append(b)
        at += len(b)
        return at - len(b)
    for q in meta:
        if q['id'] in SKIP:
            continue
        L = []
        for k in range(3):
            g = {f: Z[f"{q['id']}|{q['v']}|{k}|{f}"] for f in 'pnui'}
            v, t = len(g['p']), len(g['i'])
            assert v < 65536 and g['u'].min() > -.01 and g['u'].max() < 1.01, q['id']
            n = np.zeros((v, 4), np.int8)
            n[:, :3] = np.clip(np.round(g['n'] * 127), -127, 127)
            L.append([v, t, put(g['p'].astype(np.float32)), put(n), put(np.round(np.clip(g['u'], 0, 1) * 65535).astype(np.uint16)), put(g['i'].astype(np.uint16))])
        H.append(dict(id=q['id'], v=q['v'], k=q['k'], l=LAYERS.index(mod[q['id']]), s=q['size'], L=L))
    h = json.dumps(dict(n=N, layers=len(LAYERS), V=H), separators=(',', ':')).encode()
    h += b' ' * (-len(h) % 4)
    with open(f'{ROOT}/game/assets/scat.bin', 'wb') as f:
        f.write(np.uint32([len(h)]).tobytes() + h + b''.join(B))
    print('сетки', os.path.getsize(f'{ROOT}/game/assets/scat.bin') >> 10, 'КБ, видов', len(H))
