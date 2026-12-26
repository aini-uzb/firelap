# Поверхности для игры: из наборов Poly Haven и ambientCG (всё CC0) собирает большие куски без заметного повторения и сжимает для видеокарты.
#   python -P tools/tex/build.py            все слои, потом общий файл мелких копий и game/texmap.js
#   python -P tools/tex/build.py asph,slab  только эти слои (общий файл пересоберётся)
# Сначала исходники: python -P tools/tex/get.py. Листы готовых слоёв для глаз ложатся в папку _tmp/look рядом с исходниками.
# Одновременно собираются MAXP слоёв (по умолчанию 3), каждому нужно около 2,5 ГБ памяти
# Из картинки в метр-два складывается кусок в три-четыре метра: блоки берутся из случайных мест, стык идёт там, где разницы не видно (Efros, Freeman, «Image Quilting», 2001; запись своя)
import os, sys, json, subprocess, time
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bc

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'game', 'assets', 'tex')
# где лежат исходники 4К (их качает get.py) и куда складывать промежуточное: общую папку задаёт GT_ROOT, отдельные TEX_SRC и TEX_TMP
GT = os.environ.get('GT_ROOT', 'D:/GameTools').replace('\\', '/').rstrip('/') + '/'
BASE = os.environ.get('TEX_SRC', GT + 'texsrc').replace('\\', '/').rstrip('/') + '/'
SRC = [BASE, GT + 'polyhaven/tex/']
TMP = os.environ.get('TEX_TMP', BASE + '_tmp').rstrip('/') + '/'
LOOK = TMP + 'look/'
# имя: папка набора, сколько метров на картинке, сколько метров в готовом куске, что с ней сделать.
#   k: блоков по стороне при складывании (0 не складывать), flat: насколько убрать крупные пятна, sat: сколько оставить цвета, ao: сила затенения в щелях
#   box: брать только эту часть (доли x0, y0, x1, y1), n: сила наклонов, rot: повернуть на четверть
G = [  # земля, 4096 точек: четвёртый канал высота
    ('asph', 'asphalt_02', 3.0, 4.0, dict(k=6, flat=.9, sat=.25, box=(.17, 0, .50, 1), ao=.7)),
    ('asp2', 'asphalt_01', 2.08, 4.0, dict(k=5, flat=.9, sat=.2, ao=.8, n=.8)),
    ('slab', 'concrete_pavement', 1.8, 3.6, dict(k=4, flat=.35, sat=.75, ao=1)),
    ('gran', 'granite_tile_04', 2.0, 4.0, dict(k=4, flat=.3, sat=.7, ao=1)),
    ('pave', 'pavement_03', 2.0, 4.0, dict(k=4, flat=.3, sat=.8, ao=1)),
    ('cobl', 'patterned_cobblestone', 2.5, 2.5, dict(k=0, flat=.5, sat=.9, ao=1)),
    ('lawn', 'acg:Grass004', 1.4, 4.2, dict(k=6, flat=.9, sat=1, ao=.8)),
    ('soil', 'forest_ground_04', 3.15, 3.15, dict(k=0, flat=.7, sat=.8, ao=1)),
    ('conc', 'concrete_floor_worn_001', 3.0, 6.0, dict(k=4, flat=.5, sat=.5, ao=1)),
]
N = [  # земля открытых карт, 4096 точек: четвёртый канал высота
    ('mead', 'forrest_ground_01', 2.0, 4.0, dict(k=4, flat=.6, sat=1, ao=1)),
    ('need', 'forest_leaves_04', 1.5, 3.0, dict(k=4, flat=.6, sat=1, ao=1)),
    ('leaf', 'leaves_forest_ground', 1.3, 3.9, dict(k=5, flat=.6, sat=1, ao=1)),
    ('mrok', 'mossy_rock', 3.0, 6.0, dict(k=4, flat=.4, sat=.9, ao=1)),
    ('grav', 'gravel_floor', 2.2, 4.4, dict(k=5, flat=.8, sat=.6, ao=1)),
    ('pebb', 'ganges_river_pebbles', 2.2, 4.4, dict(k=4, flat=.7, sat=.8, ao=1)),
    ('farr', 'aerial_grass_rock', 15.0, 15.0, dict(k=0, flat=.35, sat=.8, ao=1)),
    ('sand', 'coast_sand_04', 3.94, 7.88, dict(k=4, flat=.7, sat=.8, ao=1)),
    ('crok', 'marble_cliff_03', 5.75, 5.75, dict(k=0, flat=.4, sat=.8, ao=1)),
    ('rrok', 'cliff_side', 1.83, 5.49, dict(k=5, flat=.4, sat=1, ao=1)),
    ('rsol', 'red_laterite_soil_stones', 2.0, 4.0, dict(k=4, flat=.6, sat=1, ao=1)),
    ('dsrt', 'dry_ground_rocks', 4.0, 8.0, dict(k=4, flat=.6, sat=1, ao=1)),
]
W = [  # стены и крыши, 2048 точек: четвёртый канал шероховатость
    ('stuc', 'plastered_wall', 2.0, 4.0, dict(k=5, flat=.9, sat=.6, ao=1, n=1.4)),
    ('plas', 'painted_plaster_wall', 2.0, 4.0, dict(k=4, flat=.35, sat=.7, ao=1)),
    ('brkd', 'red_brick_03', 1.0, 4.0, dict(k=6, flat=.5, sat=1, ao=1)),
    ('brko', 'red_brick', 1.4, 4.2, dict(k=5, flat=.4, sat=1, ao=1)),
    ('brkp', 'painted_brick', 1.8, 3.6, dict(k=4, flat=.4, sat=.8, ao=1)),
    ('ashl', 'sandstone_blocks_08', 3.0, 6.0, dict(k=3, flat=.25, sat=.8, ao=1, n=1.3)),
    ('clay', 'concrete_layers_02', 2.0, 4.0, dict(k=4, flat=.4, sat=.7, ao=1)),
    ('cpan', 'concrete_wall_008', 2.71, 2.71, dict(k=0, flat=.5, sat=.6, ao=1)),
    ('tile', 'long_white_tiles', 1.27, 3.81, dict(k=5, flat=.6, sat=.8, ao=1)),
    ('prof', 'factory_wall', 3.0, 3.0, dict(k=0, flat=.2, sat=.8, ao=1)),
    ('wood', 'wood_planks', 1.5, 4.5, dict(k=5, flat=.2, sat=1, ao=1)),
    ('peel', 'cracked_concrete_wall', 1.0, 3.0, dict(k=5, flat=.3, sat=.8, ao=1)),
    ('rust', 'green_metal_rust', 1.0, 3.0, dict(k=5, flat=.3, sat=1, ao=1)),
    ('rtil', 'clay_roof_tiles_02', 2.5, 2.5, dict(k=0, flat=.3, sat=1, ao=1)),
    ('slat', 'roof_slates_03', 3.0, 3.0, dict(k=0, flat=.4, sat=1, ao=1)),
    ('btmn', 'bitumen', 20.0, 20.0, dict(k=0, flat=.3, sat=.6, ao=1)),
]
SIZE = {'g': 4096, 'n': 4096, 'w': 2048}
KINDS = dict(g=G, n=N, w=W)
# что лежит в каждом наборе игры: город берёт землю и стены, открытая карта свой список слоёв из земли города и природы
SETS = dict(
    g=[('g', q[0]) for q in G],
    w=[('w', q[0]) for q in W],
    les=[('g', 'asph'), ('g', 'asp2'), ('g', 'lawn'), ('g', 'soil')] + [('n', q) for q in 'mead need leaf mrok grav pebb farr'.split()],
    sea=[('g', 'asph'), ('g', 'asp2'), ('g', 'lawn'), ('g', 'soil')] + [('n', q) for q in 'mead need crok grav pebb farr sand'.split()],
    red=[('g', 'asph'), ('g', 'asp2')] + [('n', q) for q in 'rsol dsrt rrok grav pebb farr sand'.split()],
    # мощёная карта («Ташкент», «Сухой порт»): город и природа вместе. Быстро, без исходников, из готовых наборов её же собирает mix.py
    urb=[('g', 'asph'), ('g', 'asp2'), ('g', 'lawn')] + [('n', q) for q in 'mead leaf crok grav pebb farr'.split()] + [('g', 'slab'), ('g', 'pave')],
)
LO = 512  # с этой ступени и мельче всё лежит в общем файле и грузится сразу


def lin(a):
    a = a.astype(np.float32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)


def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * np.power(a, 1 / 2.4) - .055) * 255


def rd(p, gray=0):
    a = cv2.imdecode(np.fromfile(p, np.uint8), cv2.IMREAD_GRAYSCALE if gray else cv2.IMREAD_COLOR)
    return a if gray else a[..., ::-1]


def load(name):
    if name.startswith('acg:'):
        n = name[4:]
        d = f'{BASE}{n}/{n}_4K-JPG_'
        return rd(d + 'Color.jpg'), rd(d + 'NormalGL.jpg'), rd(d + 'AmbientOcclusion.jpg', 1), rd(d + 'Roughness.jpg', 1), rd(d + 'Displacement.jpg', 1)
    d = next(q + name for q in SRC if os.path.isdir(q + name))
    m = rd(d + '/arm.jpg')
    return rd(d + '/Diffuse.jpg'), rd(d + '/nor_gl.jpg'), m[..., 0], m[..., 1], rd(d + '/Displacement.jpg', 1)


def wblur(a, s):
    p = int(s * 3) + 1
    b = cv2.copyMakeBorder(a, p, p, p, p, cv2.BORDER_WRAP)
    return cv2.GaussianBlur(b, (0, 0), s)[p:-p, p:-p]


def prep(name, mt, dens, o, kind):
    """цвет (линейный), наклоны, четвёртый канал в нужной плотности точек"""
    c, n, ao, ro, h = load(name)
    H, Wd = c.shape[:2]
    t = int(round(mt * dens)), max(8, int(round(mt * dens * H / Wd)))
    rs = lambda a: cv2.resize(a, t, interpolation=cv2.INTER_AREA) if t[0] < Wd else cv2.resize(a, t, interpolation=cv2.INTER_CUBIC)
    c = rs(lin(c))
    n = rs(n.astype(np.float32) / 127.5 - 1)
    ao, ro, h = rs(ao.astype(np.float32) / 255), rs(ro.astype(np.float32) / 255), rs(h.astype(np.float32) / 255)
    c = np.clip(c, 1e-4, 1)
    c *= (1 - o.get('ao', 1) * .75 + o.get('ao', 1) * .75 * ao)[..., None]
    f = o.get('flat', 0)
    if f:  # крупные пятна убираем: они и выдают повторение. Их вернёт шейдер своим шумом
        sm = max(1, .22 * dens)
        d = 4
        b = cv2.resize(wblur(cv2.resize(c, None, fx=1 / d, fy=1 / d, interpolation=cv2.INTER_AREA), sm / d), t, interpolation=cv2.INTER_LINEAR)
        c = c * (c.mean((0, 1)) / np.maximum(b, 1e-3)) ** f
    g = c @ np.float32([.2126, .7152, .0722])
    s = o.get('sat', 1)
    c = g[..., None] * (1 - s) + c * s
    n[..., :2] *= o.get('n', 1)
    lo, hi = np.percentile(h[::7, ::7], [1, 99])
    h = np.clip((h - lo) / (hi - lo + 1e-6), 0, 1)
    a = ro if kind == 'w' else h
    X = np.dstack([np.sqrt(np.clip(c, 0, 1)), n[..., :2] * .5 + .5, a, h]).astype(np.float32)
    if 'box' in o:
        q = o['box']
        X = X[int(q[1] * t[1]):int(q[3] * t[1]), int(q[0] * t[0]):int(q[2] * t[0])]
    return X


def cut(e):
    """путь сверху вниз по самой незаметной разнице, e: (длина, ширина)"""
    L, w = e.shape
    D = e.copy()
    for y in range(1, L):
        p = D[y - 1]
        m = np.minimum(p, np.minimum(np.r_[p[1:], 1e9], np.r_[1e9, p[:-1]]))
        D[y] += m
    x = int(np.argmin(D[-1]))
    P = np.empty(L, int)
    for y in range(L - 1, -1, -1):
        P[y] = x
        if y:
            a, b = max(0, x - 1), min(w, x + 2)
            x = a + int(np.argmin(D[y - 1, a:b]))
    return np.arange(w)[None] >= P[:, None]


def quilt(X, N, k, wrap, seed):
    rnd = np.random.default_rng(seed)
    H, Wd, C = X.shape
    S = N // k
    O = S // 5
    B = S + O
    if B > min(H, Wd) and not wrap:
        raise SystemExit('источник меньше блока')
    f = 4
    wt = np.float32([1.4, 1.4, 1.4, .9, .9, .5, .8])
    A = np.pad(X, ((0, B), (0, B), (0, 0)), mode='wrap') if wrap else X
    Fs = lambda a: cv2.resize(a, None, fx=1 / f, fy=1 / f, interpolation=cv2.INTER_AREA)
    sd = X.reshape(-1, C)[::97].std(0) + .02
    ft = lambda a: (a / sd * wt)[..., [0, 1, 3, 4, 6]]  # по чему сравниваем: цвет, наклон, высота
    As = ft(Fs(A)).astype(np.float32)
    R = np.zeros((N, N, C), np.float32)
    M = np.zeros((N, N), np.float32)
    off = {}
    for j in range(k):
        for i in range(k):
            y0, x0 = j * S, i * S
            yy, xx = np.arange(y0, y0 + B) % N, np.arange(x0, x0 + B) % N
            T, m = R[np.ix_(yy, xx)], M[np.ix_(yy, xx)]
            ms = (cv2.resize(m, None, fx=1 / f, fy=1 / f, interpolation=cv2.INTER_AREA) > .99).astype(np.float32)
            Ts = ft(Fs(T)).astype(np.float32)
            if m.max() < .5:
                sy, sx = rnd.integers(0, A.shape[0] - B + 1), rnd.integers(0, A.shape[1] - B + 1)
            else:
                E = sum(cv2.matchTemplate(As[..., c], Ts[..., c], cv2.TM_SQDIFF, mask=ms) for c in range(As.shape[2]))
                E = np.nan_to_num(E, nan=1e9, posinf=1e9)
                # не брать то же продолжение, что у соседей: иначе узор снова повторится
                for q in ((j, (i - 1) % k), ((j - 1) % k, i), (j, (i + 1) % k), ((j + 1) % k, i), (j, (i - 2) % k), ((j - 2) % k, i)):
                    if q in off:
                        ex, ey = (x0 + off[q][0]) % Wd, (y0 + off[q][1]) % H
                        gy, gx = np.ogrid[:E.shape[0], :E.shape[1]]
                        dx = np.abs(gx * f - ex) % Wd
                        dy = np.abs(gy * f - ey) % H
                        E = np.where((np.minimum(dx, Wd - dx) < Wd * .12) & (np.minimum(dy, H - dy) < H * .12), 1e9, E)
                L = np.argwhere(E <= E.min() * 1.08 + 1e-3)
                cy, cx = L[rnd.integers(len(L))] * f
                best = None  # подгонка до точки
                T1, m1 = ft(T[::2, ::2]), m[::2, ::2, None]
                for ay in range(max(0, cy - f), min(A.shape[0] - B, cy + f) + 1):
                    for ax in range(max(0, cx - f), min(A.shape[1] - B, cx + f) + 1):
                        e = (((ft(A[ay:ay + B:2, ax:ax + B:2]) - T1) * m1) ** 2).sum()
                        if best is None or e < best[0]:
                            best = (e, ay, ax)
                sy, sx = best[1:]
            off[j, i] = (int(sx - x0) % Wd, int(sy - y0) % H)
            P = A[sy:sy + B, sx:sx + B]
            e = (((P - T) / sd * wt) ** 2).sum(2)
            e = cv2.GaussianBlur(e, (0, 0), 1.2)
            K = np.ones((B, B), np.float32)
            if m[B // 2, 2] > .5:
                K[:, :O] = np.minimum(K[:, :O], cut(e[:, :O]))
            if m[2, B // 2] > .5:
                K[:O] = np.minimum(K[:O], cut(e[:O].T).T)
            if m[B // 2, B - 3] > .5:
                K[:, S:] = np.minimum(K[:, S:], cut(e[:, S:][:, ::-1])[:, ::-1])
            if m[B - 3, B // 2] > .5:
                K[S:] = np.minimum(K[S:], cut(e[S:][::-1].T).T[::-1])
            K = np.where(m > .5, np.clip(cv2.GaussianBlur(K, (0, 0), 1.6), 0, 1), 1)[..., None]
            R[np.ix_(yy, xx)] = T * (1 - K) + P * K
            M[np.ix_(yy, xx)] = 1
    return R


def mips(X):
    """X: корень цвета, наклоны, четвёртый канал. Каждая следующая ступень вдвое мельче, цвет складываем по яркости"""
    c = X[..., :3] ** 2
    n = X[..., 3:5]
    a = X[..., 5:6]
    L = []
    while True:
        L.append((np.dstack([srgb(c), np.clip(a, 0, 1) * 255]).round().astype(np.uint8), n * 255))
        if c.shape[0] == 1:
            return L
        h = c.shape[0] // 2
        dn = lambda q: q.reshape(h, 2, h, 2, -1).mean((1, 3))
        c, n, a = dn(c), dn(n), dn(a)


def layer(kind, idx):
    T = KINDS[kind]
    nm, src, mt, cov, o = T[idx]
    t0 = time.time()
    N = SIZE[kind]
    X = prep(src, mt, N / cov, o, kind)
    if o.get('k'):
        X = quilt(X, N, o['k'], 'box' not in o, 11 + idx * 7)
    elif X.shape[:2] != (N, N):
        X = cv2.resize(X, (N, N), interpolation=cv2.INTER_AREA)
    X = X[::-1]  # первая строка в видеокарте нижняя
    m = (X[..., :3] ** 2).mean((0, 1))
    L = mips(X)
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(TMP, exist_ok=True)
    os.makedirs(LOOK, exist_ok=True)
    wt = (1, 1.35, .8, .6)
    big, lo = {}, [b'', b'']
    for s, (c, n) in enumerate(L):
        q = N >> s
        d = bc.bc7(c, wt), bc.bc5(n)
        if q > LO:
            big[q] = d
        else:
            lo[0] += d[0]
            lo[1] += d[1]
    # самая чёткая ступень отдельным файлом, средние вместе: их дочитываем уже в меню
    for q, tag in ((4096, '4k'),):
        if q in big:
            open(f'{OUT}/{nm}_{tag}.bc', 'wb').write(big[q][0] + big[q][1])
    open(f'{OUT}/{nm}_2k.bc', 'wb').write(b''.join(big[q][0] + big[q][1] for q in sorted(big, reverse=True) if q <= 2048))
    np.savez(f'{TMP}{kind}_{nm}.npz', c=np.frombuffer(lo[0], np.uint8), n=np.frombuffer(lo[1], np.uint8))
    e = L[N.bit_length() - 1 - 10]  # ступень 1024: для запасного пути без сжатия
    cv2.imwrite(f'{TMP}{kind}_{nm}_c.png', e[0][..., [2, 1, 0, 3]])
    cv2.imwrite(f'{TMP}{kind}_{nm}_n.png', np.dstack([np.zeros_like(e[1][..., 0]), e[1][..., 1], e[1][..., 0]]).round().astype(np.uint8))
    rough = float(L[-1][0][0, 0, 3]) / 255
    json.dump(dict(i=idx, m=[round(float(v), 4) for v in m], s=cov, a=round(rough, 3)), open(f'{TMP}{kind}_{nm}.json', 'w'))
    z = L[1 if N == 4096 else 0]
    sh = np.dstack([z[1], np.sqrt(np.clip(1 - ((z[1] / 127.5 - 1) ** 2).sum(2), 0, 1)) * 127.5 + 127.5])
    cv2.imwrite(f'{LOOK}{kind}_{nm}.jpg', np.hstack([z[0][..., 2::-1], sh[..., ::-1].astype(np.uint8)])[::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(f'{kind} {nm}: {time.time() - t0:.0f} с, средний цвет {np.round(m, 3)}', flush=True)


def pack():
    M = {}
    for kind, S in SETS.items():
        if not all(os.path.exists(f'{TMP}{k}_{nm}.json') for k, nm in S):
            print('набор', kind, 'ждёт слоёв')
            continue
        C, Nn = [], []
        for k, nm in S:
            z = np.load(f'{TMP}{k}_{nm}.npz')
            C.append(z['c'].tobytes())
            Nn.append(z['n'].tobytes())
        open(f'{OUT}/{kind}_lo.bc', 'wb').write(b''.join(C) + b''.join(Nn))
        M[kind] = dict(size=SIZE[S[0][0]], lo=LO, L=[dict(json.load(open(f'{TMP}{k}_{nm}.json')), k=nm, i=i) for i, (k, nm) in enumerate(S)])
        # запасной путь для видеокарт без сжатия: листы по четыре картинки 1024 в ряд
        from PIL import Image
        for q in 'cn':
            I = [cv2.imread(f'{TMP}{k}_{nm}_{q}.png', cv2.IMREAD_UNCHANGED)[..., [2, 1, 0, 3] if q == 'c' else [2, 1, 0]] for k, nm in S]
            I += [np.zeros_like(I[0])] * (-len(I) % 4)
            Image.fromarray(np.vstack([np.hstack(I[k:k + 4]) for k in range(0, len(I), 4)])).save(f'{OUT}/{kind}_{q}.webp', quality=86 if q == 'c' else 90, method=5, exact=True)
    open(f'{ROOT}/game/texmap.js', 'w', encoding='utf8', newline='\n').write(
        '// Поверхности в сжатом виде: порядок слоёв, средний цвет, сколько метров на картинке. Пишет tools/tex/build.py, руками не править\nexport const TEXMAP = ' + json.dumps(M, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    A = sys.argv[1:]
    if A and A[0] == '--one':
        cv2.setNumThreads(2)
        layer(A[1], int(A[2]))
    else:
        want = A[0].split(',') if A and not A[0].startswith('-') else None
        J = [(k, i) for k, T in KINDS.items() for i, q in enumerate(T) if not want or q[0] in want]
        run, mx = [], int(os.environ.get('MAXP', 3))
        for k, i in J:
            while sum(p.poll() is None for p in run) >= mx:
                time.sleep(.3)
            run.append(subprocess.Popen([sys.executable, '-P', os.path.abspath(__file__), '--one', k, str(i)]))
        assert not any(p.wait() for p in run), 'слой не собрался'
        pack()
