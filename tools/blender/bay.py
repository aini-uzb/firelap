"""Начинка шести машин: мотор, багажник, радиаторы, подвеска, выпуск и днище. Всё строится формулами под каждый кузов.
run.sh bay.py -- "A C" папка_кузовов папка_куда [виды]      ->  <куда>/bay_<ID>.npz
Кузов берётся из rout/ (real.py). В bay.json складывает pack_bay.py. Координаты игры: x влево, y вверх, z вперёд, метры."""
import sys, os, json, re, collections; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
M_ = 'D:/GameTools/models'; HERE = os.path.dirname(os.path.abspath(__file__)); UP = np.array([0, 1., 0])
# ---------- виды поверхности: цвет, шероховатость, металл, лак, лампа (1 раскалённый выпуск, 2 проводка)
PAL = [('blk', 0x202225, .50, .05, 0, 0), ('rub', 0x0d0d0e, .85, 0, 0, 0), ('alu', 0x9b9da0, .42, 1, 0, 0), ('mach', 0xc9cbce, .20, 1, 0, 0), ('steel', 0x6d6f72, .34, 1, 0, 0), ('crk', 0x26282b, .60, .35, 0, 0), ('cf', 0x101113, .30, .25, 1, 0),
       ('gold', 0xd8a33c, .27, 1, 0, 0), ('foil', 0xc4c6c8, .30, 1, 0, 0), ('hot', 0x8f7f70, .30, 1, 0, 1), ('iron', 0x54443a, .62, .7, 0, 1), ('acc', 0xff0000, .38, .1, .6, 0), ('org', 0xff6a00, .45, 0, 0, 2), ('wht', 0xd6d4ca, .36, 0, 0, 0),
       ('yel', 0xe8c200, .45, 0, 0, 0), ('blu', 0x1450b8, .4, .1, 0, 0), ('red', 0xc01616, .42, .1, .4, 0), ('carpet', 0x2b2c31, .96, 0, 0, 0), ('body', 0xffffff, .34, .4, .6, 0), ('und', 0x1d1f22, .46, .25, 0, 0), ('frm', 0xa6aaae, .40, .9, 0, 0), ('cu', 0xb8703a, .25, 1, 0, 0),
       ('core', 0x3a3d42, .55, .7, 0, 0), ('seal', 0x101011, .75, 0, 0, 0), ('gal', 0x85888b, .48, .85, 0, 0), ('brass', 0xb59a55, .32, 1, 0, 0)]
PI = {p[0]: k for k, p in enumerate(PAL)}
RO = lambda a, k='z': rot(k, a)
def fr(d, up=(0, 1, 0)):
    """матрица: местная ось y вдоль d"""
    d = np.array(d, 'f8'); d /= np.linalg.norm(d); u = np.array(up, 'f8'); u = u if abs(u @ d) < .95 else np.array([1., 0, 0]); x = np.cross(d, u); x /= np.linalg.norm(x); return np.c_[x, d, np.cross(x, d)]
def arc(pts, n=10):
    """гладкая кривая через точки"""
    p = np.array(pts, 'f8'); p = np.r_[[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]; o = []
    for k in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False): a, b, c, d = p[k - 1:k + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(o + [p[-2]])
def rbox(c, s, r=.012, R=None, sm=40):
    """коробка со скруглёнными стойками по y и мягким верхом"""
    s = np.array(s, 'f8') / 2; r = min(r, s[0] * .9, s[2] * .9); a = []
    for q, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for t in (0, .5, 1): g = (q + t) * math.pi / 2; a.append((sx * (s[0] - r) + r * math.cos(g), sz * (s[2] - r) + r * math.sin(g)))
    a = np.array(a); e = min(r * .5, s[1] * .4); S = [[(x * k, y, z * j) for x, z in a] for y, k, j in ((-s[1], 1, 1), (s[1] - e, 1, 1), (s[1], 1 - e / s[0], 1 - e / s[2]))]; q = loft(S, sm=sm); return xf(q, R, c)
def hexb(p, d=(0, 1, 0), r=.007, h=.006, n=6, r2=None):
    """головка болта: стенка и шляпка, без задней стороны"""
    p, d = np.array(p, 'f8'), np.array(d, 'f8') / np.linalg.norm(d); M = fr(d); a = np.arange(n) / n * TAU; u = np.c_[np.cos(a), np.zeros(n), np.sin(a)] @ M.T; r2 = r if r2 is None else r2; A, C = p - d * .001 + u * r, p + d * h + u * r2; j = (np.arange(n) + 1) % n; k = np.arange(n); I = np.r_[np.c_[k, n + k, n + j], np.c_[k, n + j, j], np.c_[np.full(n - 2, 2 * n), 2 * n + k[2:], 2 * n + k[1:-1]]]; P = np.r_[A, C, C]; N = np.r_[u, u, np.tile(d, (n, 1))]
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); w = (f * N[I[:, 0]]).sum(1) < 0; I[w] = I[w][:, ::-1]; return dict(P=P.astype('f4'), N=N.astype('f4'), I=I.astype('i4'))
def ribbon(pts, w, t, up=(0, 1, 0)):
    p = np.array(pts, 'f8'); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); S = []
    for q, e in zip(p, d): s = np.cross(e, up); s /= max(np.linalg.norm(s), 1e-9); u = np.cross(s, e); S.append([q + s * w / 2 - u * t / 2, q + s * w / 2 + u * t / 2, q - s * w / 2 + u * t / 2, q - s * w / 2 - u * t / 2])
    return loft(S, sm=35)
def text(s, h, c, R=None, d=.002, fit=None):
    """выпуклая надпись: буквы лежат в плоскости xz, верх к -z по умолчанию повёрнут R"""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = h * 1.4; cu.resolution_u = 2; cu.extrude = d; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); m.calc_loop_triangles(); P = np.array([v.co[:] for v in m.vertices]); T = np.array([t.vertices[:] for t in m.loop_triangles]); e.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.curves.remove(cu)
    if fit: P *= [min(1, fit / np.ptp(P[:, 0])), 1, 1]
    q = smooth(np.c_[P[:, 0], P[:, 2], -P[:, 1]], T, 30); return xf(q, R, c) # читается сверху, если низ букв к +z
def helix(a, b, r, w, n, seg=9, k=5):
    a, b = np.array(a, 'f8'), np.array(b, 'f8'); M = fr(b - a); L = np.linalg.norm(b - a); t = np.linspace(0, 1, n * seg + 1); g = t * n * TAU; return tube(a + (np.c_[r * np.cos(g), t * L, r * np.sin(g)]) @ M.T, w, k)
class Bay:
    def __init__(s, i, src):
        s.i = i; P = glbio.load_npz(f'{src}/{i}.npz'); s.P = {k: q for k, q in P.items() if k[:2] == 'L0'}; s.cfg = json.load(open(f'{src}/../cfg/cfg_{i}.json' if os.path.exists(f'{src}/../cfg/cfg_{i}.json') else f'{M_}/cfg_{i}.json')); s.hub = s.cfg['hubs']; s.tr = json.load(open(f'{M_}/cfg_{i}.json')).get('tr', .028); s.RA = s.cfg['RA']; s.W = s.cfg['W']; s.z1, s.z0 = s.cfg['L']; s.yf = s.cfg['floor']; s.Q = []; s.fans = []; s.shell = 0; s.gid = 0; s.dep = 0; s.glim = {}; s.dirt = lambda P: .10 + .55 * np.clip(np.sin(P[:, 0] * 9.1 + P[:, 2] * 4.3) * np.sin(P[:, 2] * 7.7 - P[:, 0] * 3.1), 0, 1) ** 1.5 + .30 * np.clip(np.abs(P[:, 0]) * 1.6 - .75, 0, 1)
        g = lambda f: [q for k, q in s.P.items() if f(k.split('_')[1][1:], k.split('_')[2])]
        s.roofb = cast_bvh(g(lambda p, m: p not in ('f', 'in', 'st', 'm', 'n') and m not in ('inner', 'accent', 'lens', 'lensr'))); s.body = cast_bvh(g(lambda p, m: p not in ('f', 'st', 'm', 'n', 'h', 't') and m not in ('lens', 'lensr', 'glass'))); s.solid = cast_bvh(g(lambda p, m: p not in ('f', 'st'))); s.hood = cast_bvh(g(lambda p, m: p == 'h')); s.lid = cast_bvh(g(lambda p, m: p == 't'))
        s.xf = abs(s.hub[0][0]) - .143 * s.W[0] - .185; s.xr = abs(s.hub[2][0]) - .143 * s.W[1] - .045; s.zf, s.zr = s.hub[0][1], s.hub[2][1]; s.tag = 'F'
    def a(s, m, *L, k=0, bone=0, tag=None):
        """кладёт сетки: m вид поверхности, k грязь или побежалость 0..1 (число или функция точки), bone номер вентилятора"""
        for q in L:
            if q is None: continue
            if isinstance(q, (list, tuple)): s.a(m, *q, k=k, bone=bone, tag=tag); continue
            n = len(q['P']); q = {a: q[a] for a in 'PNI'}; q['m'] = np.full(n, PI[m], 'u1'); q['k'] = np.clip(np.full(n, k, 'f4') if not callable(k) else k(q['P']), 0, 1).astype('f4'); q['b'] = np.full(n, bone, 'u1'); q['t'] = tag or s.tag; q['s'] = s.shell; q['g'] = s.gid if s.dep else 0; s.Q.append(q)
    def mark(s): return len(s.Q)
    def move(s, n0, M=None, t=None, sc=None):
        for j in range(n0, len(s.Q)): s.Q[j] = {**s.Q[j], **{k: v for k, v in xf(s.Q[j], M, t, sc).items() if k in 'PNI'}}
    def roof(s, x, z, y=.3, b=None, d=2.):
        h = (b or s.roofb).ray_cast(Vector((float(x), float(y), float(z))), Vector((0, 1, 0)), d); return h[0][1] if h[0] is not None else None
    def hit(s, c, j, tol=.015):
        """какие точки попадают в шину при каком-нибудь повороте руля и ходе подвески"""
        x, z = s.hub[j]; R = s.RA[j > 1]; w = .143 * s.W[j > 1]; o = np.zeros(len(c), bool)
        for a in (np.linspace(-.4, .4, 9) if j < 2 else (0,)):
            for up in (0, s.tr): d = c - [x, R + up, z]; q, e = math.cos(a), math.sin(a); o |= (np.abs(d[:, 0] * q - d[:, 2] * e) < w - tol) & (np.hypot(d[:, 1], d[:, 0] * e + d[:, 2] * q) < R - tol)
        return o
    def ray(s, o, d, b=None, dist=3.): h = (b or s.solid).ray_cast(Vector([float(v) for v in o]), Vector([float(v) for v in d]).normalized(), dist); return (h[3], np.array(h[0])) if h[0] is not None else (None, None)
# ---------- детали. Каждая кладётся в точку c, размеры в метрах
def bolts(B, pts, d=(0, 1, 0), r=.007, m='steel', k=0): B.a(m, [hexb(p, d, r) for p in pts], k=k)
def hose(B, pts, r=.013, m='rub', n=8, seg=7, clamp=True, k=0):
    p = arc(pts, seg); B.a(m, tube(p, r, n), k=k)
    if clamp:
        for a, b in ((p[0], p[1]), (p[-1], p[-2])): d = (b - a) / np.linalg.norm(b - a); c = a + d * .014; B.a('mach', cyl(c, c + d * .010, r * 1.10, n))
def loom(B, pts, r=.008, m='blk', n=6, seg=6, clip=.16):
    """жгут: гофра с хомутами"""
    p = arc(pts, seg); B.a(m, tube(p, r, n)); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    for t in np.arange(clip / 2, l[-1], clip): j = min(int(np.searchsorted(l, t)), len(p) - 1); d = p[j] - p[j - 1]; d /= max(np.linalg.norm(d), 1e-9); B.a('blk', cyl(p[j] - d * .005, p[j] + d * .005, r * 1.35, 6))
def fan(B, c, R, bone, d=(0, 0, 1), blades=9, th=.03):
    """вентилятор: кольцо и мотор стоят, лопасти на своей кости"""
    M = np.c_[np.cross(UP, d), UP, d]; c = np.array(c, 'f8'); ring = lathe([(R + .004, -th / 2), (R + .012, -th / 2), (R + .012, th / 2), (R + .004, th / 2)], 28, ax='x'); B.a('blk', xf(ring, M @ rot('y', math.pi / 2), c)); L = []
    for k in range(blades):
        a = TAU * k / blades; S = []
        for r_, w, tw in ((R * .28, .34, .62), (R * .65, .30, .44), (R * .985, .26, .30)):
            g = [(r_ * math.cos(a + u * w + (r_ / R) * .25), r_ * math.sin(a + u * w + (r_ / R) * .25), -u * w * r_ * math.tan(tw)) for u in (-1, 0, 1)]; S.append([(x, y, z + .0014) for x, y, z in g] + [(x, y, z - .0014) for x, y, z in g[::-1]])
        L.append(loft(S, sm=40))
    L.append(xf(cyl((0, 0, -.016), (0, 0, .018), R * .30, 16, bev=.004)));
    for q in L: B.a('blk', xf(q, M, c), bone=bone)
    B.a('mach', xf(cyl((0, 0, .018), (0, 0, .022), R * .12, 10), M, c), bone=bone); o = -np.array(d) * (th * .9)
    B.a('crk', [xf(cyl((0, 0, -.035), (0, 0, -.019), R * .26, 14, bev=.003), M, c)] + [cyl(c + o + M @ np.array([math.cos(g), math.sin(g), 0]) * R * .2, c + o + M @ np.array([math.cos(g), math.sin(g), 0]) * (R + .006), .006, 5) for g in (.4, 1.45, 2.5, 3.54, 4.6, 5.6)]); B.fans.append((tuple(c), tuple(np.array(d, 'f8'))))
def radiator(B, c, w, h, t=.045, R=None, fans=1, m='core', rows=None, tank='blk'):
    """радиатор: соты, боковые бачки, рамка, вентиляторы за ним (в сторону -z местной оси)"""
    n0 = B.mark(); B.a(m, box((0, 0, 0), (w, h, t), .003, 1)); rows = rows or max(8, int(h / .022))
    B.a('alu', [box((0, y, 0), (w - .004, .0035, t + .006), 0) for y in np.linspace(-h / 2 + .012, h / 2 - .012, rows)]); B.a('gal', [box((x, 0, t / 2 + .001), (.003, h - .01, .002), 0) for x in np.linspace(-w / 2 + .02, w / 2 - .02, max(6, int(w / .05)))])
    B.a(tank, [rbox((e * (w / 2 + .022), 0, 0), (.046, h + .01, t + .022), .012) for e in (-1, 1)]); B.a('alu', [box((0, e * (h / 2 + .008), 0), (w + .02, .014, t + .012), .003, 1) for e in (-1, 1)])
    bolts(B, [(e * (w / 2 + .022), y, t / 2 + .010) for e in (-1, 1) for y in np.linspace(-h / 2 + .03, h / 2 - .03, 4)], (0, 0, 1), .005, 'mach')
    if fans:
        r = min(h * .44, w / fans * .42); B.a('blk', box((0, 0, -t / 2 - .016), (w * .96, h * .94, .012), .003, 1))
        for k in range(fans): x = (k - (fans - 1) / 2) * w / fans; fan(B, (x, 0, -t / 2 - .038), r, min(2, len(B.fans) + 1), (0, 0, -1))
        for k in range(-fans, 0): c_, d_ = B.fans[k]; B.fans[k] = (tuple((np.eye(3) if R is None else R) @ np.array(c_) + np.array(c)), tuple((np.eye(3) if R is None else R) @ np.array(d_)))
    B.move(n0, R, c)
def bottle(B, c, s, m='wht', cap='blu', yaw=0, neck=(0, 0), r=.022):
    R = rot('y', yaw); c = np.array(c, 'f8'); B.a(m, rbox(c, s, .022, R)); p = c + R @ np.array([neck[0], s[1] / 2, neck[1]]); B.a(m, cyl(p - [0, .004, 0], p + [0, .022, 0], r * .8, 12)); B.a(cap, cyl(p + [0, .016, 0], p + [0, .036, 0], r, 12, bev=.003)); B.a(cap, box(p + [0, .040, 0], (r * 1.3, .010, .008), .002, 1, R)); B.a(m, [rbox(c + [0, k * s[1], 0], (s[0] + .003, .006, s[2] + .003), .022, R) for k in (-.18, .16)])
def battery(B, c, s=(.24, .17, .17), yaw=0):
    n0 = B.mark(); w, h, d = s; B.a('blk', box((0, 0, 0), s, .006, 1), box((0, h / 2 + .006, 0), (w - .01, .014, d - .01), .003, 1)); B.a('acc', box((0, .01, d / 2 + .0008), (w * .72, h * .42, .002), 0)); B.a('wht', box((0, .02, d / 2 + .0022), (w * .45, h * .10, .001), 0), box((0, -.018, d / 2 + .0022), (w * .56, h * .05, .001), 0)); B.a('steel', box((0, h / 2 + .017, 0), (w + .02, .006, .028), .002, 1), [cyl((e * (w / 2 + .008), -h / 2, 0), (e * (w / 2 + .008), h / 2 + .03, 0), .0035, 6) for e in (-1, 1)])
    for e, m in ((-1, 'red'), (1, 'blk')): x = e * w * .36; B.a(m, rbox((x, h / 2 + .026, d * .22), (.05, .026, .042), .006)); B.a('brass', cyl((x, h / 2 + .036, d * .22), (x, h / 2 + .044, d * .22), .008, 8))
    B.move(n0, rot('y', yaw), c)
def ecu(B, c, s=(.17, .035, .13), R=None, n=9, m='alu'):
    n0 = B.mark(); w, h, d = s; B.a(m, box((0, 0, 0), s, .004, 1), [box((x, h / 2 + .005, 0), (.004, .012, d * .86), .001, 1) for x in np.linspace(-w * .42, w * .42, n)]); B.a('blk', [rbox((x, 0, d / 2 + .012), (w * .32, h * .7, .028), .006) for x in (-w * .24, w * .24)]); bolts(B, [(x, -h * .1, z) for x in (-w / 2 - .008, w / 2 + .008) for z in (-d * .4, d * .4)], r=.006); B.move(n0, R, c)
def booster(B, c, R=.11):
    """вакуумный усилитель тормозов с главным цилиндром и бачком, ось вперёд"""
    n0 = B.mark(); B.a('crk', lathe([(.02, -.05), (R * .7, -.05), (R, -.022), (R, -.004), (R * 1.04, -.004), (R * 1.04, .006), (R, .006), (R * .9, .03), (R * .35, .045), (.02, .045)], 28, 25, ax='z')); B.a('alu', cyl((0, 0, .04), (0, 0, .19), .024, 12, bev=.004), box((0, 0, .055), (.10, .03, .012), .004, 1)); B.a('steel', [cyl((e * .04, 0, .06), (e * .04, 0, .075), .008, 6) for e in (-1, 1)])
    bottle(B, (0, .062, .115), (.07, .055, .12), 'wht', 'blk', r=.026);
    for k in range(3): z = .08 + .035 * k; B.a('cu', tube(arc([(-.024, 0, z), (-.05, .0, z), (-.06, -.03, z + .01), (-.065, -.10, z + .01)], 4), .0032, 5))
    B.move(n0, None, c)
def label(B, c, w, h, R=None, m='yel'):
    n0 = B.mark(); B.a(m, box((0, 0, 0), (w, .0012, h), 0)); B.a('blk', [box((-w * .08, .001, z), (w * .7, .0008, h * .09), 0) for z in (-h * .22, 0, h * .22)]); B.move(n0, R, c)
def coilover(B, a, b, r=.052, col='acc', n=6):
    """амортизатор с пружиной: a низ, b верх"""
    a, b = np.array(a, 'f8'), np.array(b, 'f8'); d = (b - a) / np.linalg.norm(b - a); L = np.linalg.norm(b - a); q = lambda t: a + d * L * t; B.a('mach', cyl(q(0), q(.98), r * .20, 8)); B.a('alu', cyl(q(.04), q(.55), r * .52, 14, bev=.004), cyl(q(.16), q(.19), r * 1.1, 16), cyl(q(.90), q(.94), r * 1.1, 16)); B.a('blk', cyl(q(.56), q(.66), r * .40, 10)); B.a(col, helix(q(.20), q(.90), r * .92, r * .115, n)); B.a('steel', [xf(cyl((0, 0, -.022), (0, 0, .022), .017, 10), fr(d) if abs(d[2]) < .9 else None, q(t)) for t in (0, 1)])
def wish(B, hub, y, xi, dz, sg, r=.013, m='steel', out=.0, plate=True):
    """рычаг треугольником: две тяги от рамы к шаровой у колеса"""
    x, z = hub; p = np.array([sg * (abs(x) - .165 - out), y[1], z]); A = [np.array([sg * xi, y[0], z + dz[0]]), np.array([sg * xi, y[0], z + dz[1]])]; B.a(m, [cyl(a, p, r, 8, r * .8) for a in A]); B.a('rub', [cyl(a - [0, 0, .022], a + [0, 0, .022], r * 1.7, 10) for a in A]); B.a('mach', [cyl(a - [0, 0, .028], a + [0, 0, .028], r * .7, 6) for a in A]); B.a('blk', cyl(p - [0, .020, 0], p + [0, .022, 0], r * 1.5, 10, r * 1.1)); B.a('steel', hexb(p + [0, .022, 0], r=.008, h=.010))
    if plate: q = [p + (a - p) * .30 for a in A]; B.a(m, poly(np.array([p + [0, .003, 0], q[0] + [0, .003, 0], q[1] + [0, .003, 0], p - [0, .003, 0], q[0] - [0, .003, 0], q[1] - [0, .003, 0]]), [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], sm=20))
def corner(B, j, col='acc', arm='steel', top=None, drive=False, xi=None, push=False):
    """подвеска одного колеса: рычаги, стойка, поворотный кулак, стабилизатор, привод"""
    x, z = B.hub[j]; f = j < 2; sg = 1 if x > 0 else -1; R = B.RA[0 if f else 1]; xi = xi or ((B.xf if f else B.xr) - .05); ax = abs(x); lo, hi = R - .135, R + .115
    wish(B, (x, z), (lo + .015, lo), xi, (.17, -.15), sg, .015, arm); wish(B, (x, z), (hi - .02, hi - .012), xi + .01, (.11, -.11), sg, .011, arm, .02, plate=False)
    c = np.array([sg * (ax - .172), R, z]); B.a('alu', loft([[c + [sg * a, yy, zz] for a, zz in ((-.014, -w), (.012, -w), (.012, w), (-.014, w))] for yy, w in ((-.135, .022), (-.07, .045), (0, .062), (.06, .040), (.112, .020))], sm=30)); B.a('steel', cyl(c - [sg * .02, 0, 0], c + [sg * .055, 0, 0], .046, 16, bev=.004))
    B.a('steel', cyl(np.array([sg * (xi + .01), R - .02, z + (.13 if f else -.13)]), np.array([sg * (ax - .19), R - .02, z + (.10 if f else -.10)]), .009, 7)); B.a('rub', cyl(np.array([sg * (xi + .01), R - .02, z + (.13 if f else -.13)]), np.array([sg * (xi + .075), R - .02, z + (.125 if f else -.125)]), .019, 9, .012)) # тяга рулевая или развал
    if drive:
        a, b = np.array([sg * (xi - .10), R - .005, z]), np.array([sg * (ax - .19), R, z]); d = (b - a) / np.linalg.norm(b - a); B.a('steel', cyl(a, b, .015, 8))
        for q, e in ((a, 1), (b, -1)): B.a('rub', xf(lathe([(.044, 0), (.047, .012), (.036, .018), (.043, .028), (.032, .034), (.038, .044), (.026, .050), (.019, .078), (.012, .078), (.012, 0)], 14, 30, ax='x'), np.c_[d * e, UP - d * d[1], np.cross(d * e, UP)], q)); B.a('steel', cyl(q - d * e * .03, q, .050, 14, bev=.004))
    return sg, xi, lo, hi, R, x, z
def turbo(B, c, s=1., flip=1, yaw=0, hotc='iron'):
    """турбина: горячая и холодная улитки, корпус вала, клапан. Ось вдоль x"""
    n0 = B.mark()
    def snail(x0, R, r0, m, sg):
        t = np.linspace(-.35, TAU * .97, 22); rr = r0 * (.42 + .58 * (t - t[0]) / (t[-1] - t[0])); p = np.c_[np.full(len(t), x0), (R + rr * .55) * np.cos(t), (R + rr * .55) * np.sin(t)]; e = p[-1] + np.array([[0, 0, .05 * u] for u in (.6, 1.2, 1.8)]); B.a(m, tube(np.r_[p, e], np.r_[rr, [r0] * 3], 9, 60), k=.3 if m == 'iron' else 0)
        B.a(m, xf(lathe([(.012, -r0 * .5), (R * 1.05, -r0 * .5), (R * 1.05, r0 * .5), (R * .62, r0 * .85), (R * .62, r0 * 1.9), (R * .50, r0 * 1.9), (R * .46, r0 * .6), (.012, r0 * .4)], 18, 30), None, (x0, 0, 0), (sg, 1, 1)))
    snail(-.052, .040, .026, hotc, -1); snail(.055, .044, .027, 'alu', 1); B.a('iron', cyl((-.04, 0, 0), (.04, 0, 0), .030, 14)); B.a('mach', cyl((.018, 0, 0), (.026, 0, 0), .058, 18), cyl((-.030, 0, 0), (-.022, 0, 0), .055, 18)); B.a('brass', cyl((0, .028, 0), (0, .05, 0), .011, 8), cyl((0, -.05, 0), (0, -.028, 0), .012, 8))
    B.a('gold', cyl((.03, -.085, .06), (.09, -.085, .06), .030, 14, bev=.006)); B.a('steel', cyl((-.04, -.085, .06), (.03, -.085, .06), .004, 5)); B.move(n0, rot('y', yaw), c, (s * flip, s, s))
def muffler(B, c, s, m='steel', R=None, seam='mach', k=0):
    """глушитель: овальная бочка с завальцовкой"""
    n0 = B.mark(); w, h, d = s; t = np.arange(20) / 20 * TAU; e = lambda x, q: [(x, h / 2 * q * np.sign(math.sin(a)) * abs(math.sin(a)) ** .75, d / 2 * q * np.sign(math.cos(a)) * abs(math.cos(a)) ** .75) for a in t]; B.a(m, loft([e(-w / 2 - .006, .72), e(-w / 2, .90), e(-w / 2, 1.0), e(w / 2, 1.0), e(w / 2, .90), e(w / 2 + .006, .72)], sm=35), k=k); B.a(seam, [loft([e(x - .005, 1.015), e(x + .005, 1.015)], sm=35) for x in (-w / 2 + .006, w / 2 - .006, 0)]); B.move(n0, R, c)
def pipe(B, pts, r=.03, m='hot', n=12, seg=8, flange=(), k=None):
    p = arc(pts, seg); l = np.linspace(0, 1, len(p)); B.a(m, tube(p, r, n), k=k if k is not None else .15)
    for t in flange:
        j = min(int(t * (len(p) - 1)), len(p) - 2); d = p[j + 1] - p[j]; d /= np.linalg.norm(d); B.a('mach', cyl(p[j] - d * .005, p[j] + d * .005, r * 1.34, n)); M = fr(d); bolts(B, [p[j] + M @ np.array([math.cos(g), 0, math.sin(g)]) * r * 1.28 + d * .005 for g in (.5, 2.6, 4.7)], d, .006)
def shield(B, c, s, R=None, m='gold', n=(7, 6), amp=.007, seed=1):
    """мятая фольга теплозащиты"""
    g = np.random.default_rng(seed); a, b = n; X, Z = np.meshgrid(np.linspace(-.5, .5, a), np.linspace(-.5, .5, b), indexing='ij'); Y = g.uniform(-1, 1, X.shape) * amp + np.cos(X * math.pi) * s[1] - s[1]; X = X + g.uniform(-.25, .25, X.shape) / a * (np.abs(X) < .49); Z = Z + g.uniform(-.25, .25, X.shape) / b * (np.abs(Z) < .49); V = np.c_[X.ravel() * s[0], Y.ravel(), Z.ravel() * s[2]]; F = []
    for i in range(a - 1):
        for j in range(b - 1): k = i * b + j; q = (k, k + 1, k + b + 1, k + b); F += [(q[0], q[1], q[2]), (q[0], q[2], q[3])] if (i + j) % 2 else [(q[0], q[1], q[3]), (q[1], q[2], q[3])]
    T = np.array(F); nn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if nn[:, 1].sum() > 0 else T[:, ::-1]; q = smooth(V, T, 22); q2 = {**q, 'P': q['P'] - np.array([0, .0015, 0], 'f4'), 'N': -q['N'], 'I': q['I'][:, ::-1]}; B.a(m, xf(q, R, c), xf(q2, R, c))
def frame_tube(B, pts, r=.018, m='frm', n=8, plates=True):
    p = np.array(pts, 'f8')
    for a, b in zip(p[:-1], p[1:]): B.a(m, cyl(a, b, r, n))
    if plates: B.a(m, [cyl(q - [0, r * 1.0, 0], q + [0, r * 1.0, 0], r * 1.28, n) for q in p])
def beam(B, a, b, s, m='frm', holes=0, k=0):
    """короб рамы от a до b, сечение s=(ширина, высота)"""
    a, b = np.array(a, 'f8'), np.array(b, 'f8'); M = fr(b - a); L = np.linalg.norm(b - a); n0 = B.mark(); B.a(m, box((0, L / 2, 0), (s[0], L, s[1]), .005, 1), k=k)
    for t in np.linspace(.12, .88, holes): B.a('seal', cyl((s[0] / 2 - .001, L * t, 0), (s[0] / 2 + .0012, L * t, 0), s[1] * .28, 10), cyl((-s[0] / 2 - .0012, L * t, 0), (-s[0] / 2 + .001, L * t, 0), s[1] * .28, 10))
    B.move(n0, M, a)
# ---------- мотор. Начало в середине коленвала, z вперёд
def vee(B, n=4, bs=.112, ang=90, H=.225, cov='crk', headm='alu', blk='alu', coils=True, bank=.17, rib=5, txt=None, txm='mach', cap='yel', ends=True):
    """блок, головки и крышки. n цилиндров в ряду, bs шаг, ang развал. Возвращает размеры"""
    L = n * bs + .05; h = math.radians(ang / 2); w = bank / 2; P = {}
    d, p = np.array([math.sin(h), math.cos(h)]), np.array([math.cos(h), -math.sin(h)]); o, i = d * H + p * w * .92, d * H - p * w * .92; half = [(.10, -.105), (.135, -.03), (.150, .035), tuple(o - d * .11), tuple(o), tuple(i), (max(i[0] * .35, .01), max(i[1] * .72, .06))]; prof = half + [(-x, y) for x, y in half[::-1]]; B.a(blk, loft([[(x, y, z) for x, y in prof] for z in (-L / 2, L / 2)], sm=25, bev=.004))
    for e in (-1, 1):
        R = rot('z', -e * h); q = lambda c, s, **k: xf(box(c, s, **k), R); y0 = H
        B.a('seal', q((0, y0 + .001, 0), (bank * .95, .004, L), bev=0)); B.a(headm, q((0, y0 + .036, 0), (bank, .066, L - .01), bev=.005, seg=1)); B.a(headm, [q((e * (w + .004), y0 + .032, z), (.014, .046, .012), bev=.003, seg=1) for z in np.linspace(-L * .44, L * .44, n + 1)])
        B.a(cov, xf(rbox((0, y0 + .069 + .030, 0), (bank * .92, .060, L - .03), .022), R)); yt = y0 + .069 + .060; bolts(B, [R @ np.array([a * bank * .485, y0 + .076, z]) for a in (-1, 1) for z in np.linspace(-L / 2 + .035, L / 2 - .035, n + 1)], R @ UP, .006, 'mach')
        if rib: B.a(cov, [q((x, yt, 0), (.006, .010, L - .09), bev=.002, seg=1) for x in np.linspace(-bank * .34, bank * .34, rib)])
        if coils:
            for z in (np.arange(n) - (n - 1) / 2) * bs: B.a('blk', xf(rbox((e * bank * .10, yt + .009, z), (.052, .024, .036), .008), R), xf(cyl((e * bank * .10, yt + .018, z), (e * bank * .10, yt + .030, z), .010, 8), R)); B.a('steel', xf(hexb((e * bank * .10 + .020, yt + .020, z), r=.004), R))
            loom(B, [R @ np.array([e * bank * .10 - e * .035, yt + .016, z]) for z in np.linspace(-L * .46, L * .46, 5)], .007, clip=bs)
        if txt: B.a(txm, text(txt, .030, R @ np.array([-e * bank * .16, yt + .006, 0]), R @ rot('y', -math.pi / 2 if e > 0 else math.pi / 2), .0022, L * .8))
        if cap and e > 0: a, b = R @ np.array([-bank * .22, yt - .004, L * .40]), R @ np.array([-bank * .22, yt + .022, L * .40]); B.a(cap, cyl(a, b, .024, 12, bev=.004))
    if ends:
        zf = L / 2; B.a(blk, loft([[(x * k, y * k + (1 - k) * .05, z) for x, y in prof] for z, k in ((zf, 1), (zf + .035, .97))], sm=25)); B.a('alu', loft([[(r * math.cos(t), r * math.sin(t), z) for t in np.arange(20) / 20 * TAU] for z, r in ((-L / 2, .155), (-L / 2 - .02, .165), (-L / 2 - .09, .15), (-L / 2 - .15, .11))], sm=35)); bolts(B, [(.158 * math.cos(t), .158 * math.sin(t), -L / 2 - .02) for t in np.arange(10) / 10 * TAU], (0, 0, -1), .007)
    return dict(L=L, h=h, H=H, d=d, p=p, w=w, bs=bs, n=n, bank=bank, out=lambda e, z, y=.03, u=0: np.array([e * (d[0] * (H + y) + p[0] * (w + .012 + u)), d[1] * (H + y) + p[1] * (w + .012 + u), z]), inn=lambda e, z, y=.04, u=0: np.array([e * (d[0] * (H + y) - p[0] * (w + u)), d[1] * (H + y) - p[1] * (w + u), z]))
def sump(B, E, m='alu', dep=.075):
    L = E['L']; S = [[(x, y, z) for x, y in ((-.12, -.10), (-.105, -.10 - d_), (.105, -.10 - d_), (.12, -.10))] for z, d_ in ((-L / 2 + .01, dep * .75), (-L * .1, dep), (L / 2 - .01, dep))]; B.a(m, loft(S, sm=25, bev=.005), k=.18); B.a(m, [box((x, -.10 - dep - .003, 0), (.005, .010, L * .8), .001, 1) for x in np.linspace(-.085, .085, 7)], k=.22); bolts(B, [(e * .124, -.108, z) for e in (-1, 1) for z in np.linspace(-L * .45, L * .45, 7)], (0, -1, 0), .006); B.a('brass', hexb((.05, -.10 - dep - .001, -L * .28), (0, -1, 0), .011, .010)); B.a('acc', cyl((-.11, -.08, L * .30), (-.20, -.115, L * .30), .036, 14, bev=.006))
def pulleys(B, E, m='mach', acc=True):
    """ремень, шкивы и навесное на переднем торце"""
    z = E['L'] / 2 + .052; C = [(0, 0, .075), (-.135, .10, .045), (.02, .165, .055), (.155, .115, .040), (.13, -.03, .034)]
    for x, y, r in C: B.a('crk', xf(lathe([(.008, -.012), (r, -.012), (r, -.008), (r * .94, -.004), (r * .94, .004), (r, .008), (r, .012), (r * .72, .012), (r * .66, .002), (.012, .004)], 24, 30, ax='z'), None, (x, y, z))); B.a(m, cyl((x, y, z), (x, y, z + .016), r * .28, 10), cyl((x, y, z + .010), (x, y, z + .022), .009, 6))
    # ремень: выпуклая оболочка окружностей
    P = np.concatenate([[(x + r * math.cos(a), y + r * math.sin(a)) for a in np.linspace(0, TAU, 24, endpoint=False)] for x, y, r in C]); P = P[np.lexsort((P[:, 1], P[:, 0]))]; h = []
    for S in (P, P[::-1]):
        k = []
        for q in S:
            while len(k) > 1 and (k[-1][0] - k[-2][0]) * (q[1] - k[-2][1]) - (k[-1][1] - k[-2][1]) * (q[0] - k[-2][0]) <= 0: k.pop()
            k.append(q)
        h += k[:-1]
    h = np.array(h); m_ = len(h); c = h.mean(0); o = h + (h - c) / np.linalg.norm(h - c, axis=1, keepdims=True) * .004; V = [(x, y, z + dz) for dz in (-.010, .010) for x, y in h] + [(x, y, z + dz) for dz in (-.010, .010) for x, y in o]; F = []
    for k in range(m_): j = (k + 1) % m_; F += [(k, j, m_ + j, m_ + k), (2 * m_ + k, 3 * m_ + k, 3 * m_ + j, 2 * m_ + j), (k, 2 * m_ + k, 2 * m_ + j, j), (m_ + k, m_ + j, 3 * m_ + j, 3 * m_ + k)]
    B.a('rub', poly(V, F, sm=35))
    if acc: # генератор и компрессор
        for (x, y, r), R_ in ((C[1], .058), (C[3], .052)): B.a('alu', cyl((x, y, z - .02), (x, y, z - .15), R_, 18, bev=.006)); B.a('blk', [box((x + (R_ + .001) * math.cos(a), y + (R_ + .001) * math.sin(a), z - .085), (.005, .005, .09), 0, R=rot('z', a)) for a in np.arange(12) / 12 * TAU]); B.a('cu', cyl((x, y, z - .055), (x, y, z - .07), R_ * 1.01, 18))
        B.a('alu', rbox((.02, .165, z - .05), (.12, .11, .07), .02))
def headers(B, E, e, to, m='hot', r=.017, drop=.10, wrap=None, coll=.032, sweep=0., side=.07):
    """выпускной коллектор ряда e: от каждого окна труба к сборнику to"""
    to = np.array(to, 'f8'); Z = (np.arange(E['n']) - (E['n'] - 1) / 2) * E['bs']; n = len(Z)
    for k, z in enumerate(Z):
        a = E['out'](e, z, .030); f = np.array([e * E['p'][0], E['p'][1], 0]); g = TAU * k / n + .4; q = to + np.array([math.cos(g) * coll * .52, math.sin(g) * coll * .52, .05]); mid = a + f * side; mid2 = np.array([a[0] + e * side * .95, a[1] - drop * (1 + .12 * k), a[2] * .72 + to[2] * .28]); p = arc([a, a + f * side * .6, mid * .5 + mid2 * .5 + [e * .012, 0, 0], mid2, q * .8 + mid2 * .2, q], 5); B.a(wrap or m, tube(p, r, 8), k=lambda P, a=a: np.clip(1.1 - np.linalg.norm(P - a, axis=1) * 6, .12, 1)); B.a('steel', xf(box((0, 0, 0), (.058, .010, .050), .003, 1), np.c_[np.cross(f, (0, 0, 1)), f, (0, 0, 1)], a)); bolts(B, [a + np.cross(f, (0, 0, 1)) * s_ * .023 + f * .005 for s_ in (-1, 1)], f, .0055)
    B.a(m, loft([[to + [math.cos(t) * R_, math.sin(t) * R_, z_] for t in np.arange(12) / 12 * TAU] for z_, R_ in ((.055, coll * 1.12), (.02, coll * 1.08), (-.03, coll * .72), (-.05, coll * .72))], sm=40), k=.4)
def runners(B, E, y1, x1, m='alu', r=.022, box_=None):
    """впускные каналы: от головок к общему коллектору"""
    for e in (-1, 1):
        for k in range(E['n']): z = (k - (E['n'] - 1) / 2) * E['bs']; a = E['inn'](e, z); f = np.array([-e * E['p'][0], -E['p'][1], 0]); B.a(m, tube(arc([a, a + f * .035, np.array([e * x1 * 1.35, (a[1] + y1) / 2 + .02, z]), np.array([e * x1, y1, z])], 5), r, 9)); B.a('blk', cyl(a + f * .018, a + f * .028, r * 1.22, 9)); B.a('mach', cyl(a + f * .02 + [0, .028, 0], a + f * .03 + [0, .06, 0], .008, 7)) # форсунка
def gearbox(B, z0, z1, y, m='alu', w=(.15, .13), hub=None, k=.12, legs=True):
    """коробка с дифференциалом: сужается назад, рёбра, поддон, фланцы приводов"""
    S = []; Z = np.linspace(z0, z1, 6); R0, R1 = w
    for j, z in enumerate(Z): t = j / 5; r = R0 + (R1 - R0) * t; S.append([(r * (1 + .12 * (abs(math.sin(2 * a)))) * math.cos(a), y + r * 1.02 * math.sin(a), z) for a in np.arange(16) / 16 * TAU])
    B.a(m, loft(S, sm=35), k=k); B.a(m, [box((0, y, z), (2.12 * (R0 + (R1 - R0) * (z - z0) / (z1 - z0)), .010, .010), .002, 1) for z in np.linspace(z0, z1, 7)[1:-1]], k=k); B.a(m, [loft([[(r_ * math.cos(a), y + r_ * math.sin(a), z + dz) for a in np.arange(18) / 18 * TAU] for dz in (-.006, .006)], sm=35) for z, r_ in [(z, (R0 + (R1 - R0) * (z - z0) / (z1 - z0)) * 1.13) for z in np.linspace(z0, z1, 5)[1:]]], k=k)
    if hub is not None: B.a(m, cyl((-.20, y, hub), (.20, y, hub), .088, 18, bev=.01), k=k); B.a('steel', cyl((-.215, y, hub), (.215, y, hub), .052, 16, bev=.004)); bolts(B, [(e * .20, y + .075 * math.cos(a), hub + .075 * math.sin(a)) for e in (-1, 1) for a in np.arange(8) / 8 * TAU], (1, 0, 0), .006)
    B.a(m, box((0, y - R0 * .98, (z0 + z1) / 2), (R0 * 1.3, .03, abs(z1 - z0) * .55), .006, 1), k=.2); bolts(B, [(e * R0 * .6, y - R0 * .98 - .015, z) for e in (-1, 1) for z in np.linspace(z0 * .75 + z1 * .25, z0 * .25 + z1 * .75, 5)], (0, -1, 0), .006)
# ---------- корыто: стенки отсека, купола над колёсами, резинка по краю
def archY(B, x, z, side, up=.079):
    """верх подкрылка над этой точкой, 0 где колеса нет"""
    ax = (B.xf if side == 'F' else B.xr) - .012; hz = B.zf if side == 'F' else B.zr; R = B.RA[0 if side == 'F' else 1]; d = abs(z - hz); return R + math.sqrt((R + up) ** 2 - d * d) if abs(x) > ax and d < R + up else 0
def under_(B, x, z):
    """верх нижней обшивки кузова: ниже него стенку не опускаем"""
    h = B.body.ray_cast(Vector((float(x), -.2, float(z))), Vector((0, 1, 0)), .75); return max(B.yf + .008, h[0][1] + .015 if h[0] is not None and h[0][1] < .5 else 0)
def well(B, foot, zz, floor, side='F', m='blk', step=.030, closed=(), ends=(0, 0), seal=True):
    """стенки отсека по контуру: от кромки проёма вниз до днища или до подкрылка. closed: участки z, где дно глухое"""
    P = foot.P; Q = np.r_[P, P[:1]]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; n = int(l[-1] / step); t = np.linspace(0, l[-1], n, endpoint=False); C = np.c_[np.interp(t, l, Q[:, 0]), np.interp(t, l, Q[:, 1])]; c = C.mean(0)
    for _ in range(2): C = (np.roll(C, 1, 0) + 2 * C + np.roll(C, -1, 0)) / 4
    d = np.roll(C, -1, 0) - np.roll(C, 1, 0); N = np.c_[-d[:, 1], d[:, 0]]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); N *= np.sign(((c - C) * N).sum(1)).mean(); I0 = C + N * .006; I1 = C + N * .016
    ar = np.array([archY(B, x, z, side) for x, z in I1]); lo = np.array([a + .004 if a else (floor if floor is not None else under_(B, x, z)) for a, (x, z) in zip(ar, I1)]); tp = []
    for (x, z), y0 in zip(I0, np.maximum(lo, .45)):
        h = None
        for y in (y0 + .01, .55, .65, .75):
            if y < y0: continue
            h = B.roof(x, z, y)
            if h is not None: break
        tp.append(h if h is not None else np.nan)
    tp = np.array(tp); k = np.isnan(tp); tp[k] = np.interp(np.nonzero(k)[0], np.nonzero(~k)[0], tp[~k]) if (~k).any() else .7; w = lambda v, f: f([np.roll(v, j) for j in (-2, -1, 0, 1, 2)], axis=0); tp = w(w(tp, np.median), np.min) - .012; lo = np.min([np.roll(lo, 1), lo, np.roll(lo, -1)], 0); bad = (ar > 0) & (tp < ar + .012); bad |= np.roll(bad, 1) | np.roll(bad, -1); lo = np.minimum(lo, tp - .02); V = []; m_ = 5
    for j in range(m_): f = j / (m_ - 1); A = I0 * (1 - min(f * 4, 1)) + I1 * min(f * 4, 1); V.append(np.c_[A[:, 0], tp * (1 - f) + lo * f, A[:, 1]])
    V = np.concatenate(V); F = []
    for i in range(n):
        j = (i + 1) % n; zc = (C[i, 1] + C[j, 1]) / 2
        if (ends[0] and zc < ends[0]) or (ends[1] and zc > ends[1]) or bad[i] or bad[j]: continue
        F += [(a * n + i, a * n + j, (a + 1) * n + j, (a + 1) * n + i) for a in range(m_ - 1)]
    T = tri(F); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); g = np.c_[N, N][T[:, 0] % n]; T = T if (f[:, 0] * g[:, 0] + f[:, 2] * g[:, 1]).sum() > 0 else T[:, ::-1]; B.shell = 1; B.a(m, smooth(V, T, 40))
    if seal: # резинка по краю, кусками там, где есть стенка
        ok = np.array([not (bad[i] or (ends[0] and C[i, 1] < ends[0]) or (ends[1] and C[i, 1] > ends[1])) for i in range(n)]); p = np.c_[I0[:, 0], tp - .008, I0[:, 1]]
        if ok.all(): B.a('seal', tube(np.r_[p, p[:1]], .0065, 5))
        else:
            st = int(np.argmin(ok)); run = []
            for k in range(n + 1):
                i = (st + k) % n
                if ok[i] and k < n: run.append(i)
                else:
                    if len(run) > 3: B.a('seal', tube(p[run], .0065, 5))
                    run = []
    for a_, b_ in closed: # глухое дно: лист, обрезанный по контуру
        X, Z = np.meshgrid(np.linspace(C[:, 0].min(), C[:, 0].max(), 24), np.linspace(a_, b_, max(3, int((b_ - a_) / .05) + 1)), indexing='ij'); ok = (foot(X, Z) < -.004) & np.array([[archY(B, x, z, side) == 0 for x, z in zip(q, r)] for q, r in zip(X, Z)]); Y = np.array([[under_(B, x, z) for x, z in zip(q, r)] for q, r in zip(X, Z)]); nz = X.shape[1]; F = [(i * nz + j, i * nz + j + 1, (i + 1) * nz + j + 1, (i + 1) * nz + j) for i in range(X.shape[0] - 1) for j in range(nz - 1) if ok[i:i + 2, j:j + 2].sum() >= 2]
        if F: V = np.c_[X.ravel(), Y.ravel(), Z.ravel()]; T = tri(F); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T[f[:, 1] < 0] = T[f[:, 1] < 0][:, ::-1]; B.a('und', smooth(V, T, 40), k=.35)
    B.shell = 0
class Rect:
    """след из прямоугольника или контура, как Foot"""
    def __init__(s, P): s.P = np.array(P, 'f8')
    def __call__(s, x, z):
        p = s.P; Q = np.c_[np.ravel(x), np.ravel(z)].astype('f8'); d = np.full(len(Q), 9.); r = np.zeros(len(Q), bool)
        for u, v in zip(p, np.roll(p, -1, 0)):
            w = v - u; t = np.clip(((Q - u) @ w) / max(w @ w, 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(Q - u - t[:, None] * w, axis=1))
            if u[1] != v[1]: r ^= ((u[1] > Q[:, 1]) != (v[1] > Q[:, 1])) & (Q[:, 0] < (v[0] - u[0]) * (Q[:, 1] - u[1]) / (v[1] - u[1]) + u[0])
        return np.where(r, -d, d).reshape(np.shape(x))
def hall(B, z0, z1, xm, x0=.34):
    """зал под мотор: ширина в каждом месте по самому кузову, чтобы стенки ни во что не входили"""
    b = cast_bvh([q for k, q in B.P.items() if not re.match(r'L0_.(f|st|m|n)_', k) and not re.search(r'_(inner|lens|lensr)$', k)]); Z = np.linspace(z0, z1, 26); R = B.RA[1] + .078; H = []
    for z in Z:
        d = abs(z - B.zr); ya = B.RA[1] + math.sqrt(max(R * R - d * d, 0)) if d < R else 0; L = [xm]
        for y in np.arange(.24, .90, .06):
            if y < ya + .02: continue
            for e in (-1, 1):
                h = b.ray_cast(Vector((e * x0, y, z)), Vector((e, 0, 0)), 1.2)
                if h[0] is not None: L.append(abs(h[0][0]) - .014)
        H.append(max(min(L), B.xr + .02 if d < R else .45))
    H = np.array(H); H = np.minimum(H, np.minimum(np.r_[H[1:], H[-1]], np.r_[H[0], H[:-1]])); return Rect([(h, z) for h, z in zip(H, Z)] + [(-h, z) for h, z in zip(H[::-1], Z[::-1])]), H
def opening(B, k, S=.012):
    """контур проёма под крышкой k по лучам: точки по кругу"""
    b = B.hood if k == 'h' else B.lid; q = [v for n, v in B.P.items() if n.split('_')[1][1:] == k]; A = np.concatenate([v['P'] for v in q]); l, h = A.min(0), A.max(0); cx, cz = 0, (l[2] + h[2]) / 2; P = []
    hit = lambda x, z: b.ray_cast(Vector((x, 0, z)), Vector((0, 1, 0)), 3)[0] is not None
    for a in np.linspace(0, TAU, 72, endpoint=False):
        d = np.array([math.sin(a), math.cos(a)]); r = 1.6
        while r > .05 and not hit(cx + d[0] * r, cz + d[1] * r): r -= S
        P.append((cx + d[0] * r, cz + d[1] * r))
    P = np.array(P); M = np.c_[-P[::-1, 0], P[::-1, 1]]; M = np.roll(M, 1, 0); return Rect((P + M) / 2)
# ---------- днище
def slab(B, P, y, t=.008, m='und', bolt=.13, k=.35, inset=.016, ribs=(), dirt=True):
    """плоская панель по контуру P (x, z) с болтами по краю; низ на высоте y"""
    P = np.array(P, 'f8'); n = len(P); c = P.mean(0); d = B.dirt if dirt else k; B.a(m, poly(np.r_[np.c_[P[:, 0], np.full(n, y), P[:, 1]], np.c_[P[:, 0], np.full(n, y + t), P[:, 1]]], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(k_, (k_ + 1) % n, n + (k_ + 1) % n, n + k_) for k_ in range(n)], .003, 1, sm=30), k=d); q = []
    for a, b in zip(P, np.roll(P, -1, 0)):
        L = np.linalg.norm(b - a); e = (b - a) / max(L, 1e-9); s = np.array([-e[1], e[0]]); s = s if s @ (c - a) > 0 else -s
        for u in np.linspace(.03, L - .03, max(2, int(L / bolt) + 1)): v = a + e * u + s * inset; q.append((v[0], y, v[1]))
    B.a('gal', [hexb((x, y_, z), (0, -1, 0), .010, .004, 7, .007) for x, y_, z in q], k=.35); B.a(m, [box((x, y - .003, z), (w, .010, l), .003, 1) for x, z, w, l in ribs], k=d)
def louvre(B, x, z, w, l, y, n=6, m='und', a=.55):
    """жабры: наклонные пластины, выступающие вниз на сантиметр"""
    B.a('seal', box((x, y - .0005, z), (w, .002, l), 0)); B.a(m, [box((x, y - .005, z + (k - (n - 1) / 2) * l / n), (w - .012, .003, l / n * .95), .001, 1, rot('x', a)) for k in range(n)], k=B.dirt); B.a(m, [box((x + e * w / 2, y - .005, z), (.008, .012, l + .01), .002, 1) for e in (-1, 1)] + [box((x, y - .005, z + e * l / 2), (w, .012, .008), .002, 1) for e in (-1, 1)], k=B.dirt)
def naca(B, x, z, s, y, m='und', d=1):
    """заборник NACA: клин, углублённый вверх, нарисован тёмной нишей и бортиками"""
    t = np.linspace(0, 1, 7); w = s * .32 * (.12 + .88 * t ** 1.6); L = [(x - a, z + d * s * (.5 - b)) for a, b in zip(w, t)]; R = [(x + a, z + d * s * (.5 - b)) for a, b in zip(w, t)]; P = L + R[::-1]; B.a('seal', poly(np.array([(a, y - .0006, b) for a, b in P] + [(a, y + .0006, b) for a, b in P]), [tuple(range(len(P))), tuple(range(2 * len(P) - 1, len(P) - 1, -1))], sm=20)); B.a(m, [tube(np.array([(a, y - .001, b) for a, b in q]), .004, 5) for q in (L, R)], k=B.dirt); B.a('alu', box((x, y - .004, z - d * s * .5), (w[-1] * 2 + .01, .008, .010), .002, 1))
def jack(B, x, z, y): B.a('rub', rbox((x, y - .008, z), (.07, .018, .07), .012), k=.3); B.a('gal', cyl((x, y - .016, z), (x, y - .019, z), .018, 10))
# ---------- узлы целиком
NAME = dict(A='LAMBORGHINI', G='McLAREN', C='CORVETTE', W='BUGATTI', X='KOENIGSEGG', L='LAFERRARI')
ACC = dict(A=0xe0b41a, G=0xff5a0a, C=0xc4101a, W=0x1450b8, X=0xd07c12, L=0xc81018)
def tub(B, P, top, bot, m='carpet', rimm='blk', t=.012, seam=True):
    """багажник: борт с отворотом, обивка внутри, жёсткое дно снаружи. P контур (x, z)"""
    P = np.array(P, 'f8'); n = len(P); c = P.mean(0); k = lambda f: c + (P - c) * f; o = []
    # скругление углов: по 3 точки на угол
    def rnd(Q, r):
        o = []
        for a, b, d in zip(np.roll(Q, 1, 0), Q, np.roll(Q, -1, 0)): u = (a - b) / np.linalg.norm(a - b); v = (d - b) / np.linalg.norm(d - b); p0, p2 = b + u * r, b + v * r; o += [p0 * (1 - t_) ** 2 + 2 * b * t_ * (1 - t_) + p2 * t_ ** 2 for t_ in (0, .33, .67, 1)]
        return np.array(o)
    r = .05; L = lambda f, y, r_=r: [(x, y, z) for x, z in rnd(k(f), r_)]; w = lambda f: 1 + f / np.abs(P - c).max(0).mean()
    ins = loft([L(w(.0), top), L(w(-.012), top - .012), L(w(-.030), bot + .03), L(w(-.055), bot + .004), L(.02, bot, .001)], cap=False, sm=40); T = ins['I']; V = ins['P']; f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); cc = V[T].mean(1) - [c[0], (top + bot) / 2, c[1]]
    if (f * cc).sum() > 0: ins = {**ins, 'N': -ins['N'], 'I': T[:, ::-1]}
    B.a(m, ins); out = loft([L(w(.022), top), L(w(.0), bot + .02), L(w(-.03), bot - t), L(.02, bot - t, .001)], cap=False, sm=40); T = out['I']; V = out['P']; f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (f * (V[T].mean(1) - [c[0], (top + bot) / 2, c[1]])).sum() < 0: out = {**out, 'N': -out['N'], 'I': T[:, ::-1]}
    B.a('und', out, k=.25); B.a(rimm, tube(np.array(L(w(.010), top) + L(w(.010), top)[:1]), .011, 6))
    if seam: q = np.array(L(w(-.022), (top + bot) / 2)); B.a('acc', tube(np.r_[q, q[:1]], .0022, 4))
    B.a('seal', tube(np.array(L(w(.028), top + .006) + L(w(.028), top + .006)[:1]), .008, 6)); q = rnd(k(w(.036)), r); return c
def strap(B, a, b, m='acc', w=.028, sag=.012): a, b = np.array(a, 'f8'), np.array(b, 'f8'); B.a(m, ribbon(arc([a, (a + b) / 2 + [0, sag, 0], b], 6), w, .003)); B.a('mach', box((a + b) / 2 + [0, sag + .003, 0], (.034, .006, .040), .002, 1))
def bag(B, c, s, yaw=0, m='blk'):
    """сумка под этот багажник"""
    n0 = B.mark(); B.a(m, rbox((0, 0, 0), s, .035)); B.a('acc', [ribbon(np.array([(x, -s[1] * .45, s[2] / 2 + .002), (x, s[1] / 2 - .01, s[2] / 2 + .003), (x, s[1] / 2 + .002, s[2] / 2 - .02), (x, s[1] / 2 + .002, -s[2] / 2 + .02), (x, s[1] / 2 - .01, -s[2] / 2 - .003), (x, -s[1] * .45, -s[2] / 2 - .002)]), .020, .003, (1, 0, 0)) for x in (-s[0] * .28, s[0] * .28)]); B.a('blk', tube(arc([(-s[0] * .28, s[1] / 2, 0), (-s[0] * .18, s[1] / 2 + .035, 0), (s[0] * .18, s[1] / 2 + .035, 0), (s[0] * .28, s[1] / 2, 0)], 4), .008, 6)); B.a('mach', box((0, s[1] / 2 + .001, s[2] * .3), (s[0] * .8, .002, .005), 0)); B.move(n0, rot('y', yaw), c)
def spare(B, c, R=.29, w=.11, tilt=0, col='wht'):
    """узкая запаска с наклейкой и прижимом"""
    n0 = B.mark(); r = R * .66; B.a('rub', lathe([(r, -w / 2), (R * .90, -w / 2), (R * .975, -w * .36), (R, -w * .2), (R, w * .2), (R * .975, w * .36), (R * .90, w / 2), (r, w / 2)], 40, 30, ax='y'), k=.05); B.a('rub', [xf(box((R - .001, 0, 0), (.006, w * .55, .012), 0), rot('y', a)) for a in np.arange(26) / 26 * TAU]); B.a('acc', lathe([(r * 1.02, -w * .42), (r * 1.02, w * .44), (r * .90, w * .44), (r * .86, w * .10), (r * .30, w * .16), (.02, w * .16), (.02, w * .08), (r * .84, w * .02), (r * .88, -w * .42)], 32, 30, ax='y')); B.a('seal', [cyl((r * .58 * math.cos(a), w * .10, r * .58 * math.sin(a)), (r * .58 * math.cos(a), w * .145, r * .58 * math.sin(a)), .030, 10) for a in np.arange(8) / 8 * TAU]); B.a('mach', cyl((0, w * .1, 0), (0, w * .45, 0), .045, 6, bev=.004)); B.a('blk', cyl((0, w * .45, 0), (0, w * .62, 0), .028, 10, bev=.004)); label(B, (r * .55, w * .17, r * .1), .09, .05, rot('y', .3)); B.move(n0, rot('x', tilt), c)
def tower(B, x, y, z, m='alu'): B.a(m, cyl((x, y - .012, z), (x, y, z), .092, 22, bev=.003), cyl((x, y, z), (x, y + .012, z), .046, 18, bev=.003)); bolts(B, [(x + .068 * math.cos(a), y, z + .068 * math.sin(a)) for a in (.5, 2.6, 4.7)], r=.009, m='mach'); B.a('acc', cyl((x, y + .012, z), (x, y + .024, z), .017, 10)); B.a('rub', cyl((x, y + .001, z), (x, y + .016, z), .052, 18, .048))
def crossmember(B, z, y, w, s=(.05, .07), m='frm'): beam(B, (-w, y, z), (w, y, z), s, m, 7, k=.2)
def rack(B, z, y, xi, xo): B.a('alu', cyl((-xi * .62, y, z), (xi * .62, y, z), .026, 12, bev=.004), cyl((.05, y + .01, z), (.05, y + .07, z - .05), .022, 10), k=.15); B.a('rub', [xf(lathe([(.030 - .008 * (k_ % 2) - .0012 * k_, k_ * .012) for k_ in range(9)] + [(.010, .1), (.010, 0)], 12, 25), None, (e * xi * .62, y, z), (e, 1, 1)) for e in (-1, 1)]); B.a('steel', [cyl((e * (xi * .62 + .09), y, z), (e * xo, y + .01, z - .02 * 0), .009, 8) for e in (-1, 1)]); B.a('gal', [box((e * xi * .4, y, z), (.03, .075, .065), .004, 1) for e in (-1, 1)])
def swaybar(B, z, y, xi, dz, sg_=1, r=.011): B.a('acc', tube(arc([(-xi, y, z + dz), (-xi + .03, y, z + .03 * sg_), (-xi + .10, y, z), (xi - .10, y, z), (xi - .03, y, z + .03 * sg_), (xi, y, z + dz)], 5), r, 8)); B.a('rub', [box((e * xi * .6, y, z), (.03, .034, .034), .004, 1) for e in (-1, 1)])
def subframe(B, z0, z1, y, x, m='gal'): 
    for e in (-1, 1): beam(B, (e * x, y, z0), (e * x, y, z1), (.045, .055), m, 5, k=.3)
    beam(B, (-x, y, z0), (x, y, z0), (.045, .05), m, 5, k=.3); beam(B, (-x, y, z1), (x, y, z1), (.045, .05), m, 5, k=.3)
def crash(B, z, y, w, bow=.10, m='frm', sg=1, s=(.055, .10), post=.22):
    """балка бампера на двух опорах"""
    p = np.array([(x, y, z - sg * bow * (x / w) ** 2) for x in np.linspace(-w, w, 11)]); S = [[(q[0], q[1] + a, q[2] + b) for a, b in ((-s[1] / 2, -s[0] / 2), (s[1] / 2, -s[0] / 2), (s[1] / 2, s[0] / 2), (s[1] * .15, s[0] / 2), (s[1] * .12, s[0] * .3), (-s[1] * .12, s[0] * .3), (-s[1] * .15, s[0] / 2), (-s[1] / 2, s[0] / 2))] for q in p]; B.a(m, loft(S, sm=25)); 
    for e in (-1, 1): zc = z - sg * bow * .36; beam(B, (e * w * .6, y, zc - sg * .02), (e * w * .6, y, zc - sg * post), (.07, .085), m, 3); B.a('seal', [box((e * w * .6, y, zc - sg * (.05 + .04 * k)), (.074, .089, .006), 0) for k in range(3)])
def filt(B, c, d, r=.075, l=.16, m='red'):
    """конусный фильтр"""
    n0 = B.mark(); a = np.arange(36) / 36 * TAU; q = lambda R, y, w=1: [(R * (1 - .06 * w * (k % 2)) * math.cos(t), y, R * (1 - .06 * w * (k % 2)) * math.sin(t)) for k, t in enumerate(a)]; B.a(m, loft([q(r, .02), q(r * .72, l)], sm=15)); B.a('mach', loft([q(r * .74, l, 0), q(r * .74, l + .008, 0), q(r * .3, l + .016, 0)], sm=30)); B.a('rub', loft([q(r * 1.05, 0, 0), q(r * 1.05, .024, 0)], sm=30), cyl((0, -.05, 0), (0, .0, 0), r * .72, 14)); B.move(n0, fr(d), c)
def tank(B, c, r, h, m='alu', cap='yel', d=(0, 1, 0)):
    n0 = B.mark(); B.a(m, lathe([(.01, -h / 2), (r * .8, -h / 2), (r, -h / 2 + .02), (r, h / 2 - .02), (r * .8, h / 2), (.01, h / 2)], 22, 30, ax='y')); B.a('mach', [lathe([(r + .0005, y - .008), (r + .003, y - .008), (r + .003, y + .008), (r + .0005, y + .008)], 22, 30, ax='y') for y in (-h * .22, h * .22)]); B.a(cap, cyl((0, h / 2, 0), (0, h / 2 + .022, 0), r * .5, 14, bev=.003)); B.a('steel', cyl((r * .6, h * .3, 0), (r * 1.25, h * .3, 0), .009, 7), cyl((-r * 1.25, -h * .3, 0), (-r * .6, -h * .3, 0), .012, 7)); B.move(n0, fr(d), c)
def inv(B, c, s, R=None, txt='HV'):
    """силовая электроника гибрида: корпус с рёбрами, оранжевые разъёмы, жёлтый знак"""
    n0 = B.mark(); w, h, d = s; B.a('alu', box((0, 0, 0), s, .007, 1), [box((x, h / 2 + .006, -d * .08), (.005, .014, d * .66), .001, 1) for x in np.linspace(-w * .44, w * .44, 11)]); bolts(B, [(a * (w / 2 - .012), h / 2, b * (d / 2 - .010)) for a in (-1, 1) for b in (-1, 1)], r=.006); B.a('org', [cyl((x, 0, d / 2), (x, 0, d / 2 + .032), .016, 10, bev=.003) for x in np.linspace(-w * .32, w * .32, 3)]); label(B, (0, h / 2 + .0008, d * .38), .06, .03); B.move(n0, R, c)
def cable(B, pts, r=.011, k=0): p = arc(pts, 7); B.a('org', tube(p, r, 7)); [B.a('blk', cyl(p[j] - (p[j] - p[j - 1]), p[j], r * 1.25, 7)) for j in range(6, len(p) - 1, 9)]
def xbrace(B, P, m='cf', r=.020, hubp=None):
    """распорка крестом из труб P=[(x,y,z)...4] с узлом посередине"""
    P = np.array(P, 'f8'); c = P.mean(0) if hubp is None else np.array(hubp, 'f8')
    for p in P: B.a(m, cyl(p, c, r, 12)); d = (c - p) / np.linalg.norm(c - p); B.a('mach', cyl(p, p + d * .035, r * 1.25, 12, bev=.003)); B.a('steel', hexb(p + [0, r * 1.1, 0], r=.009))
    B.a('mach', cyl(c - [0, r * 1.2, 0], c + [0, r * 1.2, 0], .042, 18, bev=.004)); bolts(B, [c + [.026 * math.cos(a), r * 1.2, .026 * math.sin(a)] for a in np.arange(6) / 6 * TAU], r=.005)
def tips(B, X, y, z, zi, r=.038, m='mach', src=None, pm='hot'):
    """трубы до самых патрубков кузова"""
    for x in X: a = np.array([x, y, z]); b = np.array([x * .96, y, zi]); B.a(pm, cyl(b, a, r * .86, 12), k=.3)
# ---------- кормовой отсек с мотором
def rear(B, S):
    """S: описание мотора. Мотор, коробка, выпуск, рама, баки, стенки"""
    i = B.i; z0 = S['fw']; xi = B.xr; hz = B.zr; R = B.RA[1]; xw = S.get('xw', xi + .17); ze = S['ze']; y0 = S['y']; zb = S['zb']; B.tag = 'R'
    foot, B.wide = hall(B, S.get('ze2', B.z0 + .20), z0, xw); well(B, foot, (S.get('ze2', B.z0 + .20) - .03, z0 + .03), None, 'R', ends=(S.get('ze2', B.z0 + .20) + .05, 0))
    # мотор
    n0 = B.mark(); E = vee(B, **S['vee']); S['top'](B, E); sump(B, E, S.get('sumpm', 'alu')); S.get('pul', 1) and pulleys(B, E); B.move(n0, None, (0, y0, ze)); L = E['L']; zr = ze - L / 2
    n1 = B.mark(); tg = S['coll'] # куда сходится выпуск: x, y, z в координатах мотора
    for e in (-1, 1): headers(B, E, e, (e * tg[0], tg[1], tg[2]), wrap=S.get('wrap'), r=S.get('hr', .017), side=S.get('side', .06), drop=S.get('drop', .10))
    B.move(n1, None, (0, y0, ze)); gearbox(B, zr - .15, S['gz'], R - .02, w=S.get('gw', (.15, .12)), hub=hz) if S.get('gw', 1) else B.a('alu', cyl((-.20, R - .02, hz), (.20, R - .02, hz), .080, 18, bev=.01), cyl((-.215, R - .02, hz), (.215, R - .02, hz), .052, 16))
    c = np.array([tg[0], tg[1] + y0, tg[2] + ze]); mz, my, mw, mh, md = S['muf']; tx = S['tips']; py = S['py']
    for e in (-1, 1):
        q = c * [e, 1, 1]
        if S.get('turbo'): t = np.array(S['turbo']) * [e, 1, 1]; turbo(B, t, S.get('ts', 1.15), -e, 0); pipe(B, [q + [0, 0, -.04], q * .5 + t * .5 + [0, -.02, 0], t + [-e * -.06 * 0 + e * -.055, -.03, .06]], .026, seg=5); a = t + [-e * .11, 0, -.01]; pipe(B, [a, a + [-e * .05, -.02, -.10], (e * mw * .30, my, mz + md * .5 + .03)], .032, flange=(.55,), k=.5)
        else: pipe(B, [q + [0, 0, -.04], q + [e * .02, -.02, -.16], (e * mw * .32, my, mz + md * .5 + .02)], .036, flange=(.45,), k=.5)
    if S.get('cat', 1):
        for e in (-1, 1): p = c * [e, 1, 1] * .45 + np.array([e * mw * .32, my, mz + md * .5]) * .55; muffler(B, p, (.17, .105, .105), 'steel', rot('y', math.pi / 2 - e * .15), k=.3)
    muffler(B, (0, my, mz), (mw, mh, md), S.get('mufm', 'steel')); shield(B, (0, my + mh / 2 + .020, mz), (mw * .98, .008, md * 1.12), None, S.get('shm', 'gold'), (11, 5), .005, 3)
    for x in tx:
        a, b = np.array([x, py, S['pz']]), np.array([np.clip(x, -mw * .42, mw * .42), my, mz - md * .45]); m_ = [b, b * .6 + a * .4 + [0, 0, .01], a * .8 + b * .2, a] if abs(a[0] - b[0]) > .02 or abs(a[1] - b[1]) > .02 else [b, (a + b) / 2, a]; pipe(B, m_, S.get('tr', .036), 'hot', 12, 5, k=.35)
    # подвеска и привод
    for j in (2, 3):
        sg, xa, lo, hi, _, hx, _ = corner(B, j, S.get('spr', 'acc'), S.get('arm', 'steel'), drive=True); B.a('steel', cyl((sg * .20, R - .01, hz), (sg * (xa - .10), R - .005, hz), .024, 12)); st = S['strut']; top = np.array([sg * st[0], st[1], hz + st[2]])
        if S.get('triplex'): pass
        else: strut(B, (sg * (xa - .025), lo + .06, hz + st[2] * .4), top, .046, S.get('spr', 'acc'))
    swaybar(B, hz + S.get('swz', -.20), R + .14, xa - .05, .08, 1); fz = S.get('frz', (z0 - .02, zb + .06)); ry = S['railY']; rx = S.get('railX', xa - .02); m = S.get('frm', 'frm')
    # рама: верхние лонжероны, нижние, поперечины
    for e in (-1, 1):
        frame_tube(B, [(e * rx, ry[0], fz[0]), (e * rx, ry[1], hz + .12), (e * rx * .96, ry[2], fz[1])], .021, m); frame_tube(B, [(e * rx * .8, R - .19, fz[0]), (e * rx * .8, R - .19, S.get('frl', fz[1] + .02))], .021, m); 
        for z, a in ((hz + .20, .6), (hz - .22, .5)): B.a(m, cyl((e * rx, ry[1] - .02, z), (e * rx * .8, R - .19, z - .1 * (1 if a > .5 else -1)), .015, 8))
    B.a(m, cyl((-rx * .8, R - .19, hz + .23), (rx * .8, R - .19, hz + .23), .020, 10), *([cyl((-rx * .96, ry[2], fz[1]), (rx * .96, ry[2], fz[1]), .021, 10)] if S.get('endx', 1) else [])); crossmember(B, hz - .25, R - .19, rx * .78, (.05, .045), m)
    # перегородка салона: фольга, жгуты, разъёмы
    zz = z0 - .012; fs = S.get('fs', 1); B.a('foil', [box((x * fs, .46, zz), (.27 * fs, .42, .004), .002, 1) for x in (-.42, -.14, .14, .42)]); bolts(B, [(x * fs, y, zz - .002) for x in (-.54, -.28, 0, .28, .54) for y in (.28, .46, .64)], (0, 0, -1), .008, 'mach'); loom(B, [(-xa + .06, .70, zz - .03), (-.25, .73, zz - .035), (.05, .70, zz - .03), (.30, .74, zz - .035), (xa - .06, .68, zz - .03)], .013); loom(B, [(.30, .74, zz - .035), (.34, .68, zz - .12), (.26, .62, ze + L * .3)], .010); loom(B, [(-.25, .73, zz - .035), (-.32, .66, zz - .14), (-.26, .60, ze + L * .3)], .010)
    crash(B, S.get('cz', B.z0 + .20), S.get('cy', .50), S.get('cw', .62), .06, m, -1, post=S.get('cp', .10)) if S.get('crash', 1) else None
    return E
def belly_rear(B, S):
    """низ под мотором: поперечина крестом, поддон открыт, сзади лист с жабрами"""
def suspension_front(B, S):
    xi = B.xf - .05; hz = B.zf; R = B.RA[0]
    for j in (0, 1):
        sg, xa, lo, hi, _, hx, _ = corner(B, j, S.get('spr', 'acc'), S.get('arm', 'steel'), drive=S.get('awd', 0)); st = S['fstrut']; top = np.array([sg * st[0], st[1], hz + st[2]])
        strut(B, (sg * (xa - .02), lo + .06, hz + st[2] * .3), top, .044, S.get('spr', 'acc'))
    rack(B, hz + S.get('rk', .13), R - .08, xi, abs(B.hub[0][0]) - .19); swaybar(B, hz + S.get('sw', .24), R - .125, xi, -.10, -1); subframe(B, hz - .30, hz + S.get('sf', .30), R - .175, xi * .78, S.get('frm', 'gal'))
    if S.get('awd'): B.a('alu', cyl((-.13, R - .02, hz), (.13, R - .02, hz), .085, 16, bev=.01), cyl((0, R - .02, hz), (0, R - .04, hz - .28), .035, 10), k=.2); B.a('steel', [cyl((e * .13, R - .01, hz), (e * (xi - .10), R - .005, hz), .022, 10) for e in (-1, 1)])
def belly(B, S):
    """днище: листы на болтах, открытые места под мотором и подвеской, жабры, заборники, рёбра, домкратные места"""
    B.tag = 'U'; y = B.yf - S.get('yd', .022); zb, zf = S['bel']; hf, hr = B.zf, B.zr; RF, RR = B.RA; xi = min(abs(B.hub[0][0]), abs(B.hub[2][0])) - .275; xs = min(abs(B.hub[0][0]), abs(B.hub[2][0])) + .012 + S.get('xsa', 0); m = S.get('bm', 'und'); za, zc = hf - RF - .118, hr + RR + .118; t = .008; g = .004
    zo = S['open'] # (от, до, полуширина) окна под мотором; fo: окно под передней подвеской
    # средняя часть: два листа вдоль тоннеля, поперечные стыки
    xt = S.get('tun', 0); cuts = np.linspace(zc, za, 3)
    for a, b in zip(cuts[:-1], cuts[1:]):
        for e in (-1, 1):
            x0 = xt if xt else .0; P = [(e * (x0 + g), a + g), (e * (xs), a + g), (e * (xs), b - g), (e * (x0 + g), b - g)]; w = xs - x0; slab(B, P if e > 0 else P[::-1], y, t, m, .16, ribs=[(e * (x0 + w * f), (a + b) / 2, .022, (b - a) * .72) for f in ((.30, .52, .74) if not xt else (.45, .72))])
    for e in (-1, 1): [jack(B, e * (xs - .09), z, y) for z in (za - .10, zc + .10)]; naca(B, e * (xi * .62), za - .22, .17, y - .003, m, 1); beam(B, (e * (xs - .03), y + .001, zc + .02), (e * (xs - .03), y + .001, za - .02), (.040, .016), 'gal', 9, k=.3)
    if not xt:
        beam(B, (0, y - .004, zc + .03), (0, y - .004, za - .03), (.085, .010), 'gal', 0, k=.4); bolts(B, [(e * .032, y - .008, z) for e in (-1, 1) for z in np.arange(zc + .08, za - .05, .16)], (0, -1, 0), .007, 'steel', .3)
        for e in (-1, 1): z = (za + zc) / 2 + e * .30; x = e * xs * .48; P = [(x - .15, z - .10), (x + .15, z - .10), (x + .15, z + .10), (x - .15, z + .10)]; slab(B, P, y - .007, .007, 'gal', .10, inset=.013)
    B.a('frm', text(NAME[B.i], .085, (0, y - .0005 - (.010 if not xt else 0), (za + zc) / 2 - .0), rot('x', math.pi) @ rot('y', math.pi / 2), .0012, .80)) if not xt else None
    # перед: окно подвески, лист под носом
    fa, fb = S['fo']; xj = xi; xi = B.xf - .008 # спереди ниши колёс шире: под поворот руля
    slab(B, [(-xi, fb + g), (xi, fb + g), (xi, zf), (-xi, zf)], y, t, m, .13, ribs=[(x, (fb + zf) / 2, .02, (zf - fb) * .7) for x in (-xi * .75, xi * .75)]); louvre(B, 0, (fb + zf) / 2, xi * 1.1, min(.26, (zf - fb) * .72), y, 6, m)
    slab(B, [(-xi, za - g), (xi, za - g), (xi, fa - g), (-xi, fa - g)], y, t, m, .13)
    for e in (-1, 1): slab(B, [(e * xi * .74, fa), (e * xi, fa), (e * xi, fb), (e * xi * .74, fb)][::e], y, t, m, .12)
    xi = xj # под мотором: рамка, крест, дальше лист с жабрами
    a, b, w = zo; 
    for e in (-1, 1): slab(B, [(e * w, a), (e * xi, a), (e * xi, b), (e * w, b)][::e], y, t, m, .13)
    if zc - g > b: slab(B, [(-xi, b + g), (xi, b + g), (xi, zc - g), (-xi, zc - g)], y, t, m, .13)
    if a - g > zb: slab(B, [(-xi, zb), (xi, zb), (xi, a - g), (-xi, a - g)], y, t, m, .12); louvre(B, 0, (zb + a) / 2, xi * 1.0, max(.10, (a - zb) * .55), y, 5, m)
    c = np.array([0, y + .012, (a + b) / 2])
    for e in (-1, 1):
        for q in (a + .03, b - .03): d = np.array([e * (w - .01), y + .012, q]); beam(B, c, d, (.045, .012), S.get('frm', 'gal'), k=.35); bolts(B, [d + [-e * .02, -.006, 0]], (0, -1, 0), .010, 'mach')
    B.a(S.get('frm', 'gal'), cyl(c - [0, .008, 0], c + [0, .008, 0], .055, 14, bev=.003)); bolts(B, [c + [.032 * math.cos(q), -.008, .032 * math.sin(q)] for q in np.arange(6) / 6 * TAU], (0, -1, 0), .007, 'mach')
# ---------- изнанка подкрылков: без неё сквозь отсек видно колесо
def liners(B):
    B.shell = 1
    for tg, k in (('F', 0), ('R', 2)):
        B.tag = tg; L = [q for n, q in B.P.items() if n.split('_')[1] == B.i and n.split('_')[2] == 'inner']
        for q in L:
            P, I = q['P'], q['I']; c = P[I].mean(1)
            for j in (k, k + 1):
                x, z = B.hub[j]; R = B.RA[j > 1]; r = np.hypot(c[:, 1] - R, c[:, 2] - z); t = (c[:, 0] * x > 0) & (r < R + .075) & (np.abs(c[:, 0]) > .3) & ~B.hit(P, j)[I].any(1)
                if t.any(): T = I[t][:, ::-1]; u, v = np.unique(T, return_inverse=True); B.a('blk', dict(P=P[u] - q['N'][u] * .001, N=-q['N'][u], I=v.reshape(-1, 3).astype('i4')))
    B.shell = 0
# ---------- подгонка: деталь, которая задела кузов или крышку, сдвигается к середине отсека, пока не станет чисто
def nos(B, c, r=.062, h=.46):
    x, y, z = c; tank.__wrapped__(B, c, r, h, 'blu', 'brass', (0, 0, 1)); B.a('mach', text('NOS', .055, (x, y + r + .0005, z), rot('y', math.pi / 2), .001)); B.a('blk', [box((x, y - .035, z + d), (.16, .05, .03), .004, 1) for d in (-.13, .13)])
    hose(B, [(x, y, z - h / 2 - .02), (x, y + .01, z - h / 2 - .07), (x + .05, y - .02, z - h / 2 - .12), (x + .10, y - .05, z - h / 2 - .14)], .007, 'steel')
def strut(B, a, b, r, col, tw=True):
    coilover(B, a, b, r, col)
    if tw: tower(B, *(np.array(b) + [0, .018, 0]))
def grouped(f, lim, solo):
    def g(B, *a, **k):
        if not B.dep: B.ng = getattr(B, 'ng', 0) + 1; B.gid = B.ng; B.glim[B.gid] = (f.__name__, lim, solo)
        B.dep += 1
        try: return f(B, *a, **k)
        finally: B.dep -= 1
    g.__wrapped__ = f; return g
for n_, l_, s_ in (('bottle', .22, 1), ('battery', .24, 1), ('booster', .24, 1), ('ecu', .2, 1), ('tank', .2, 1), ('nos', .12, 0), ('bag', .06, 0), ('inv', .2, 1), ('filt', .12, 0), ('strut', .14, 0), ('radiator', .10, 0), ('turbo', .08, 0), ('muffler', .10, 0), ('shield', .10, 0), ('hose', .08, 0), ('loom', .08, 0), ('cable', .08, 0), ('pipe', .05, 0), ('spare', .06, 0), ('xbrace', .08, 0), ('beam', .06, 0), ('frame_tube', .06, 0), ('rack', .05, 0), ('swaybar', .05, 0), ('crossmember', .06, 0), ('tub', .05, 0)): globals()[n_] = grouped(globals()[n_], l_, s_)
def settle(B):
    body = cast_bvh([q for k, q in B.P.items() if not re.match(r'L0_.(f|st|m|n)_', k) and not re.search(r'_(lens|lensr)$', k)]); lids = [q for k, q in B.P.items() if re.match(r'L0_.[ht]_', k)]; lids = cast_bvh(lids) if lids else None; G = collections.defaultdict(list); soft = ('loom', 'hose', 'cable')
    for j, q in enumerate(B.Q):
        if q['g'] and not q['s'] and q['t'] != 'U': G[q['g']].append(j)
    D = [np.array(v, 'f8') for v in ((1, 0, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (1, -1, 0), (1, 0, 1), (1, 0, -1), (0, -1, 1), (0, -1, -1), (1, -1, 1), (1, -1, -1), (0, 1, 0), (1, 1, 0), (-1, 0, 0), (-1, -1, 0))]; mv = []; left = []
    for g, L in G.items():
        nm, lim, solo = B.glim[g]; P = np.concatenate([B.Q[j]['P'] for j in L]).astype('f8'); o = np.cumsum([0] + [len(B.Q[j]['P']) for j in L]); I = np.concatenate([B.Q[j]['I'] + a for j, a in zip(L, o)]).tolist(); sx = -np.sign(P[:, 0].mean()) if abs(P[:, 0].mean()) > .06 else 0
        oth = None
        if solo: O = [B.Q[j] for j in range(len(B.Q)) if j not in L and not B.Q[j]['s'] and B.Q[j]['t'] != 'U' and B.glim.get(B.Q[j]['g'], ('',))[0] not in soft]; oth = cast_bvh(O) if O else None
        def bad(d, strict=True):
            b = BVHTree.FromPolygons((P + d).tolist(), I, epsilon=0); n = len(b.overlap(body))
            if n: return n
            if lids is not None: n = len(BVHTree.FromPolygons((P + d + [0, .012, 0]).tolist(), I, epsilon=0).overlap(lids))
            if n: return n
            return len(b.overlap(oth)) if strict and oth is not None else 0
        z = np.zeros(3); b0 = bad(z)
        if not b0: continue
        best = None
        for strict in ((True, False) if oth is not None else (False,)):
            if not strict and not bad(z, False): best = z; break
            for r in np.arange(.01, lim + .001, .01):
                for v in D:
                    if v[0] and not sx: continue
                    d = v * [sx or 1, 1, 1] * r / np.linalg.norm(v)
                    if not bad(d, strict): best = d; break
                if best is not None: break
            if best is not None: break
        if best is None: left.append((nm, np.round(P.mean(0), 2).tolist(), b0)); continue
        for j in L: B.Q[j]['P'] = (B.Q[j]['P'] + best).astype('f4')
        if len(L) and any(B.Q[j]['b'].any() for j in L): c = P.mean(0); B.fans = [((tuple(np.array(a) + best)) if np.linalg.norm(np.array(a) - c) < .25 else a, d) for a, d in B.fans]
        if np.linalg.norm(best) > .001: mv.append((nm, np.round(P.mean(0), 2).tolist(), np.round(best, 2).tolist()))
    print('  сдвинуто', len(mv), mv[:14]); print('  НЕ ВЛЕЗЛО', left)
# ---------- верх мотора у каждой марки
def cone_in(B, E, y, r=.075, dz=.10, xo=.0, m='red'):
    """два дросселя спереди с фильтрами"""
    for e in (-1, 1): z = E['L'] / 2 - .02; B.a('alu', cyl((e * .07, y, z - .05), (e * .07, y, z + .03), .036, 14, bev=.004)); filt(B, (e * (.09 + xo), y + .012, z + .06), (e * .35, .05, 1), r * .8, .12, m)
def top_A(B, E): # V12 Lamborghini: чёрный шероховатый ресивер в два ряда, серебряные рёбра, таблица порядка зажигания
    runners(B, E, .395, .070, 'alu', .020); L = E['L']
    for e in (-1, 1): B.a('crk', rbox((e * .072, .425, -.01), (.118, .088, L * .93), .03)); B.a('mach', [box((e * .072, .471, z), (.10, .006, .010), .002, 1) for z in np.linspace(-L * .40, L * .40, 13)]); B.a('alu', cyl((e * .072, .425, L * .46), (e * .072, .425, L * .46 + .05), .038, 16, bev=.004)); hose(B, [(e * .072, .425, L * .46 + .045), (e * .12, .43, L * .46 + .10), (e * .24, .42, L * .46 + .09)], .038, 'rub', 12, 5)
    B.a('acc', box((0, .474, 0), (.052, .008, .30), .002, 1)); B.a('blk', text('LAMBORGHINI', .024, (0, .479, 0), rot('y', math.pi / 2), .002, .27)); B.a('mach', text('1-12-4-9-2-11-6-7-3-10-5-8', .013, (0, .470, -.245), rot('y', math.pi / 2), .0015, .15)); loom(B, [(0, .455, -L * .44), (0, .462, -L * .33), (0, .455, -L * .20)], .009); hose(B, [(.05, .40, -L * .46), (.15, .39, -L * .52), (.26, .30, -L * .50)], .016)
def top_L(B, E): # V12 Ferrari: красные крышки, алюминиевые трубы, красный ресивер
    L = E['L']; runners(B, E, .385, .085, 'mach', .021); B.a('acc', rbox((0, .412, -.01), (.215, .082, L * .90), .045)); B.a('acc', [box((x, .456, -.01), (.007, .010, L * .80), .002, 1) for x in (-.075, -.055, .055, .075)]); B.a('mach', text('Ferrari', .058, (0, .455, .02), rot('y', math.pi / 2), .003, .26)); 
    for e in (-1, 1): B.a('alu', cyl((e * .055, .415, L * .43), (e * .055, .415, L * .43 + .06), .040, 16, bev=.004)); hose(B, [(e * .055, .415, L * .43 + .05), (e * .10, .42, L * .43 + .11), (e * .22, .40, L * .43 + .09)], .040, 'cf', 12, 5)
    bolts(B, [(e * .098, .447, z) for e in (-1, 1) for z in np.linspace(-L * .38, L * .38, 7)], r=.006, m='mach')
def top_C(B, E): # LT1: широкий чёрный ресивер, красные кожухи рампы с надписью
    L = E['L']; runners(B, E, .33, .10, 'blk', .026); B.a('crk', rbox((0, .385, -.01), (.25, .10, L * .92), .05)); B.a('crk', [rbox((e * .092, .392, z), (.075, .100, .075), .02) for e in (-1, 1) for z in (np.arange(4) - 1.5) * E['bs']]); B.a('mach', box((0, .438, -.02), (.15, .006, .078), .002, 1)); B.a('blk', text('LT1 V8', .040, (0, .442, -.02), None, .002, .125)); 
    B.a('alu', cyl((0, .375, L * .45), (0, .375, L * .45 + .07), .050, 18, bev=.005)); B.a('mach', cyl((0, .375, L * .45 + .066), (0, .375, L * .45 + .078), .058, 18)); 
    for e in (-1, 1): R = rot('z', -e * math.pi / 4); B.a('acc', xf(rbox((-e * E['bank'] * .22, E['H'] + .152, 0), (E['bank'] * .56, .044, L * .86), .014), R)); B.a('mach', xf(text('CORVETTE', .034, (0, .002, 0), rot('y', -math.pi / 2 if e > 0 else math.pi / 2), .002, L * .62), R, R @ np.array([-e * E['bank'] * .22, E['H'] + .174, 0])))
    B.a('steel', tube(arc([(.13, .32, -L * .40), (.14, .35, 0), (.13, .33, L * .42), (.05, .32, L * .5)], 6), .007, 6))
def top_G(B, E): # M838T: чёрный литой коллектор с серебряной вставкой
    L = E['L']; runners(B, E, .315, .085, 'crk', .024); B.a('crk', rbox((0, .36, -.01), (.23, .10, L * .96), .05)); B.a('crk', [box((e * .085, .398, z), (.075, .022, .016), .004, 1) for e in (-1, 1) for z in np.linspace(-L * .40, L * .40, 9)]); B.a('mach', rbox((0, .412, -.01), (.095, .012, L * .74), .012)); B.a('acc', box((0, .4195, L * .28), (.085, .003, .012), 0), box((0, .4195, -L * .30), (.085, .003, .012), 0)); B.a('blk', text('McLaren', .046, (0, .420, 0), rot('y', math.pi / 2), .002, .22))
    for e in (-1, 1): pipe(B, [(e * .06, .37, L * .46), (e * .10, .375, L * .56), (e * .26, .33, L * .50), (e * .37, .22, L * .20)], .033, 'mach', 12, 6, k=0); hose(B, [(e * .34, .25, L * .30), (e * .37, .22, L * .20), (e * .385, .18, L * .08)], .037, 'rub', 12, 4)
def top_X(B, E): # Regera: карбоновый ресивер и крышки, золотые буквы, инвертор с оранжевыми кабелями
    L = E['L']; runners(B, E, .32, .085, 'mach', .024); B.a('cf', rbox((0, .365, -.01), (.25, .096, L * .95), .055)); B.a('gold', text('KOENIGSEGG', .036, (0, .4155, 0), rot('y', math.pi / 2), .002, L * .74)); B.a('gold', [box((e * .070, .4135, 0), (.004, .004, L * .78), 0) for e in (-1, 1)])
    for e in (-1, 1): pipe(B, [(e * .06, .37, L * .46), (e * .11, .38, L * .58), (e * .27, .34, L * .52), (e * .38, .22, L * .22)], .034, 'cf', 12, 6, k=0); hose(B, [(e * .35, .26, L * .34), (e * .38, .22, L * .22), (e * .39, .17, L * .10)], .038, 'blu', 12, 4)
def top_W(B, E): # W16: сверху уже есть детали самой модели, здесь кожухи, трубы охладителя наддува и рампы
    L = E['L']
    for e in (-1, 1): B.a('mach', rbox((e * .12, .345, 0), (.17, .07, L * .90), .03)); B.a('mach', [box((e * .12 + x, .384, 0), (.006, .010, L * .82), .002, 1) for x in np.linspace(-.065, .065, 6)]); pipe(B, [(e * .12, .35, -L * .44), (e * .20, .35, -L * .56), (e * .34, .28, -L * .50), (e * .40, .16, -L * .38)], .036, 'mach', 12, 6, k=0); pipe(B, [(e * .12, .35, L * .44), (e * .20, .36, L * .52), (e * .34, .30, L * .46), (e * .40, .18, L * .30)], .036, 'mach', 12, 6, k=0)
    B.a('blk', [text('16.4', .050, (e * .12, .388, 0), rot('y', math.pi / 2), .003, .16) for e in (-1, 1)]); loom(B, [(0, .33, -L * .45), (0, .34, 0), (0, .33, L * .45)], .013)
# ---------- шесть машин
def car_A(B):
    S = dict(fw=-.745, ze=-1.195, y=.335, zb=-2.10, vee=dict(n=6, bs=.098, ang=60, H=.225, cov='crk', bank=.150, txt='LAMBORGHINI', txm='acc', cap='yel'), top=top_A, coll=(.285, .10, -.33), hr=.016, side=.05, drop=.13, gz=-1.93, gw=(.145, .115), muf=(-2.13, .47, .92, .17, .19), tips=(.136, .265, -.136, -.265), py=.398, pz=-2.25, tr=.040, strut=(.56, .80, .02), railY=(.86, .80, .66), railX=.55, spr='acc', shm='gold', crash=0, bel=(-1.58, 1.62), open=(-1.56, -1.10, .36), fo=(1.02, 1.50), fstrut=(.44, .635, .15), arm='steel', rk=.04, yd=.036)
    E = rear(B, S); y0 = S['y']; ze = S['ze']
    xbrace(B, [(-.58, .905, -.80), (.58, .905, -.80), (.58, .845, -1.62), (-.58, .845, -1.62)], 'cf', .020, (0, .905, -1.22)); 
    for e in (-1, 1): B.a('crk', rbox((e * .42, .80, -.90), (.24, .13, .22), .04)); hose(B, [(e * .24, .755, -.79), (e * .32, .77, -.83), (e * .36, .79, -.86)], .038, 'rub', 12, 4); B.a('acc', box((e * .42, .868, -.90), (.14, .004, .10), .001, 1)); bolts(B, [(e * .42 + a, .865, -.90 + b) for a in (-.10, .10) for b in (-.09, .09)])
    tank(B, (.46, .63, -1.98), .070, .20, 'alu', 'yel'); tank(B, (-.46, .63, -1.98), .070, .20, 'blk', 'blu'); hose(B, [(.40, .57, -1.98), (.30, .56, -1.86), (.26, .60, -1.60), (.22, .62, -1.50)], .016); hose(B, [(-.37, .57, -1.98), (-.28, .58, -1.86), (-.25, .62, -1.62), (-.20, .60, -1.50)], .014)
    ecu(B, (0, .74, -1.78), (.26, .035, .15)); loom(B, [(-.08, .74, -1.69), (-.08, .76, -1.62), (-.04, .76, -1.52)], .010); loom(B, [(.08, .74, -1.69), (.10, .75, -1.62), (.05, .76, -1.52)], .010); B.a('gal', box((0, .715, -1.78), (.34, .006, .20), .002, 1), [cyl((e * .16, .60, -1.80), (e * .16, .715, -1.80), .010, 8) for e in (-1, 1)])
    # перед: запаска, бачки, аккумулятор, два радиатора с вентиляторами
    B.tag = 'F'; op = opening(B, 'h'); well(B, op, (1.30, 2.46), None, 'F', closed=[(1.62, 2.34)]); suspension_front(B, S); spare(B, (-.03, .43, 1.70), .275, .105, .20); B.a('gal', box((-.03, .335, 1.70), (.12, .03, .50), .004, 1), box((-.03, .335, 1.70), (.94, .025, .08), .004, 1)); booster(B, (.34, .52, 1.42), .080); battery(B, (-.33, .46, 1.46), (.20, .16, .15), .0); bottle(B, (.44, .40, 1.84), (.13, .16, .17), 'wht', 'blu'); bottle(B, (-.45, .39, 1.86), (.12, .14, .15), 'wht', 'yel'); ecu(B, (.02, .655, 1.46), (.22, .03, .10)); loom(B, [(-.36, .57, 1.42), (-.10, .64, 1.405), (.10, .64, 1.405), (.30, .60, 1.41)], .011); loom(B, [(.50, .50, 1.55), (.52, .44, 1.75), (.50, .40, 1.98), (.40, .36, 2.12)], .009); loom(B, [(-.50, .48, 1.62), (-.525, .42, 1.78), (-.50, .38, 1.98), (-.40, .35, 2.12)], .009)
    for e in (-1, 1): radiator(B, (e * .265, .398, 2.13), .40, .125, .035, rot('y', e * .10) @ rot('x', -.20), 2, rows=7); hose(B, [(e * .48, .37, 2.08), (e * .50, .33, 1.97), (e * .47, .24, 1.78), (e * .40, .20, 1.60)], .015)
    beam(B, (-.54, .235, 2.02), (.54, .235, 2.02), (.05, .05), 'gal', 7); return S
def car_G(B):
    S = dict(fw=-.905, ze=-1.255, y=.345, zb=-2.10, vee=dict(n=4, bs=.112, ang=90, H=.215, cov='crk', bank=.155, txt='McLaren', txm='mach', cap='blk'), top=top_G, coll=(.315, .02, -.24), hr=.016, side=.045, drop=.10, gz=-1.98, gw=(.15, .115), turbo=(.33, .43, -1.68), muf=(-2.06, .55, .60, .17, .20), tips=(), py=.34, pz=-2.0, tr=.040, strut=(.50, .78, .03), railY=(.80, .74, .53), railX=.565, spr='acc', shm='gold', crash=0, bel=(-1.83, 1.90), open=(-1.79, -1.15, .34), fo=(1.00, 1.52), fstrut=(.44, .72, .10), arm='alu', frz=(-.925, -1.72), swz=-.10, endx=0)
    rear(B, S)
    for e in (-1, 1): shield(B, (e * .34, .56, -1.68), (.22, .05, .24), rot('z', -e * .35), 'gold', (6, 6), .006, 5 + e); tank(B, (e * .47, .68, -1.10), .062, .17, 'alu' if e > 0 else 'blk', 'yel' if e > 0 else 'blu'); B.a('mach', tube(arc([(e * .34, .60, -1.52), (e * .44, .56, -1.40), (e * .52, .50, -1.22), (e * .53, .42, -1.02)], 6), .030, 12))
    ecu(B, (0, .735, -1.80), (.24, .035, .14)); B.a('gal', box((0, .712, -1.80), (.40, .006, .18), .002, 1)); loom(B, [(0, .735, -1.71), (.02, .75, -1.62), (.04, .74, -1.52)], .011); beam(B, (-.55, .84, -.96), (.55, .84, -.96), (.05, .04), 'cf'); xbrace(B, [(-.54, .83, -1.00), (.54, .83, -1.00), (.52, .80, -1.66), (-.52, .80, -1.66)], 'alu', .014, (0, .805, -1.38))
    B.tag = 'F'; op = opening(B, 'h'); well(B, op, (1.10, 2.28), None, 'F', closed=[(1.90, 2.22)]); suspension_front(B, S); tub(B, [(-.36, 1.52), (.36, 1.52), (.30, 1.97), (-.30, 1.97)], .60, .28); bag(B, (0, .40, 1.72), (.46, .20, .28)); booster(B, (.32, .66, 1.32), .080); battery(B, (-.30, .60, 1.38), (.21, .16, .15)); bottle(B, (.56, .56, 1.78), (.12, .16, .16), 'wht', 'blu'); bottle(B, (-.56, .56, 1.78), (.11, .14, .15), 'wht', 'blk'); ecu(B, (0, .69, 1.415), (.20, .03, .09)); loom(B, [(-.44, .66, 1.47), (-.28, .70, 1.47), (0, .71, 1.49), (.28, .70, 1.47), (.44, .66, 1.47)], .011); loom(B, [(.44, .64, 1.50), (.42, .60, 1.72), (.36, .52, 1.98), (.18, .44, 2.06)], .009); loom(B, [(-.44, .64, 1.50), (-.42, .60, 1.72), (-.36, .52, 1.98), (-.18, .44, 2.06)], .009)
    for e in (-1, 1): radiator(B, (e * .235, .34, 2.075), .36, .22, .04, rot('y', e * .22) @ rot('x', -.30), 1)
    return S
def car_C(B):
    S = dict(bel=(-1.90, 1.96), open=(-1.84, -1.12, .36), fo=(.98, 1.62), fstrut=(.425, .735, -.02), arm='alu', spr='yel', tun=.17, rk=.17, sw=.27, sf=.34, strut=(.52, .70, .02)); B.tag = 'F'; y0, z0 = .358, 1.105; op = opening(B, 'h'); well(B, op, (.62, 2.06), None, 'F', closed=[(1.96, 2.04)])
    n0 = B.mark(); E = vee(B, 4, .112, 90, .215, 'crk', 'alu', 'alu', False, .165, 0, None, cap='yel'); top_C(B, E); sump(B, E, 'alu', .070); pulleys(B, E); 
    for e in (-1, 1): headers(B, E, e, (e * .30, -.10, -.20), 'hot', .018, side=.045, drop=.14)
    B.move(n0, None, (0, y0, z0)); suspension_front(B, S); L = E['L']
    radiator(B, (0, .475, 1.86), .80, .36, .055, rot('x', -.42), 2); hose(B, [(.30, .62, 1.76), (.24, .66, 1.62), (.14, .62, 1.46), (.05, .56, 1.38)], .020); hose(B, [(-.36, .36, 1.82), (-.34, .34, 1.66), (-.22, .38, 1.50), (-.13, .46, 1.40)], .020)
    B.a('blk', rbox((0, .735, 1.60), (.40, .085, .22), .035)); filt(B, (.10, .745, 1.50), (0, .0, -1), .001, .001) if 0 else None; B.a('blk', loft([[(a * w, .745 + b * h, z) for a, b in ((-1, -1), (1, -1), (1, .6), (.8, 1), (-.8, 1), (-1, .6))] for z, w, h in ((1.50, .10, .038), (1.42, .068, .040), (1.36, .052, .045))], sm=40)); B.a('acc', box((0, .7795, 1.60), (.20, .003, .09), 0)); B.a('mach', text('STINGRAY', .026, (0, .782, 1.60), None, .001, .18))
    for e in (-1, 1): filt(B, (e * .20, .735, 1.62), (e, 0, .25), .055, .10, 'red')
    bottle(B, (.42, .72, 1.66), (.13, .14, .15), 'wht', 'yel'); bottle(B, (-.44, .66, 1.70), (.12, .16, .14), 'wht', 'blu'); battery(B, (-.46, .70, .92), (.18, .17, .22)); booster(B, (.40, .745, .80), .105); B.a('blk', rbox((.40, .70, .98), (.12, .11, .16), .02)); B.a('yel', box((.40, .756, .98), (.08, .002, .05), 0)); ecu(B, (-.62, .77, 1.08) if 0 else (-.50, .66, 1.12), (.14, .032, .12)); loom(B, [(-.44, .80, .78), (-.20, .81, .71), (.10, .81, .71), (.36, .84, .72)], .013); loom(B, [(.50, .77, 1.12), (.40, .80, 1.20), (.30, .72, 1.28), (.20, .70, 1.30)], .010); loom(B, [(-.48, .80, .98), (-.40, .80, 1.10), (-.30, .72, 1.22), (-.22, .70, 1.28)], .010); loom(B, [(.50, .77, .98), (.62, .80, 1.10), (.60, .82, 1.45), (.46, .70, 1.75), (.36, .62, 1.94)], .010); hose(B, [(.40, .78, 1.60), (.30, .74, 1.42), (.18, .70, 1.32)], .010)
    # распорка между чашками и поперечина над радиатором
    B.a('acc', tube(arc([(-.53, .838, 1.39), (-.40, .868, 1.33), (0, .868, 1.32), (.40, .868, 1.33), (.53, .838, 1.39)], 5), .015, 10)) if 0 else None
    beam(B, (-.62, .665, 1.965), (.62, .665, 1.965), (.05, .028), 'gal', 9); B.a('steel', box((0, .655, 1.955), (.06, .05, .03), .004, 1)); crash(B, 2.13, .46, .66, .16, 'frm', 1, (.05, .11), .16); 
    for e in (-1, 1): beam(B, (e * .40, .30, .70), (e * .40, .30, 1.92), (.065, .085), 'frm', 8, k=.15)
    # корма: багажник с обивкой, баллон закиси, коробка с дифференциалом внизу
    B.tag = 'R'; op = opening(B, 't'); xw = .80; foot, H_ = hall(B, -2.12, -.88, xw); well(B, foot, (-2.15, -.85), None, 'R', 'carpet', ends=(-2.05, 0)); tub(B, [(-.46, -2.06), (.46, -2.06), (.46, -.92), (-.46, -.92)], .64, .46, 'carpet'); B.a('carpet', [box((e * .53, .645, -1.49), (.15, .012, 1.22), .003, 1) for e in (-1, 1)], box((0, .645, -2.10), (1.2, .012, .07), .003, 1)); nos(B, (.27, .545, -1.24)); bag(B, (-.16, .56, -1.45), (.40, .20, .50)); B.a('acc', cyl((.10, .50, -1.88), (.40, .50, -1.88), .045, 14, bev=.012)); B.a('blk', cyl((.40, .50, -1.88), (.43, .50, -1.88), .022, 10)); B.a('blk', rbox((-.25, .50, -1.92), (.30, .07, .20), .015)); B.a('mach', box((-.25, .537, -1.92), (.10, .003, .03), 0))
    R = B.RA[1]; hz = B.zr; gearbox(B, -1.02, -1.70, .335, w=(.115, .12), hub=hz)
    for j in (2, 3): sg, xa, lo, hi, _, hx, _ = corner(B, j, 'yel', 'alu', drive=True); B.a('steel', cyl((sg * .20, R - .01, hz), (sg * (xa - .10), R - .005, hz), .024, 12)); strut(B, (sg * (xa - .02), lo + .06, hz + .02), (sg * .535, .60, hz + .02), .036, 'yel', False)
    B.a('gal', [box((0, .215, hz + dz), (.86, .025, .06), .006, 1) for dz in (-.20, .22)]); muffler(B, (0, .33, -1.885), (.80, .16, .17), 'steel'); shield(B, (0, .428, -1.885), (.82, .02, .22), None, 'foil', (11, 4), .005, 2); [pipe(B, [(np.sign(x) * .12 * (1 if abs(x) < .1 else 1.7), .33, -1.96), (x * 1.05, .345, -2.03), (x, .361, -2.095)], .036, 'hot', 12, 4, k=.3) for x in (.062, .184, -.062, -.184)]
    # выпуск идёт под полом от мотора до глушителя: две трубы, катализаторы, перемычка
    B.tag = 'U'; yp = .155
    for e in (-1, 1): pipe(B, [(e * .30, .275, .82), (e * .28, .165, .72), (e * .10, yp, .50), (e * .085, yp, 0), (e * .085, yp, -.84), (e * .16, .17, -1.12), (e * .26, .215, -1.40), (e * .27, .25, -1.70), (e * .25, .30, -1.80)], .031, 'steel', 12, 6, (.30, .70), k=.35); B.a('steel', cyl((e * .30, .28, .82), (e * .30, .275, .79), .034, 12))
    for z in (.30, -.55): muffler(B, (.085, yp, z), (.26, .076, .095), 'steel', rot('y', math.pi / 2), k=.35); muffler(B, (-.085, yp, z), (.26, .076, .095), 'steel', rot('y', math.pi / 2), k=.35)
    B.a('steel', cyl((-.06, yp, -.12), (.06, yp, -.12), .022, 10)); B.a('foil', box((0, .191, -.05), (.33, .004, 1.55), 0)); B.a('gal', [box((0, .108, z), (.40, .006, .05), .002, 1) for z in (.50, -.28, -.84)]); return S
def car_W(B):
    S = dict(fw=-.87, ze=-1.187, y=.335, zb=-2.08, vee=dict(n=8, bs=.070, ang=90, H=.205, cov='mach', bank=.165, txt='BUGATTI', txm='acc', cap='blk', coils=False, rib=6), top=top_W, coll=(.315, .03, -.29), hr=.013, side=.04, drop=.09, gz=0, gw=0, turbo=(.42, .46, -1.72), ts=1.1, muf=(-1.93, .56, .74, .15, .16), mufm='steel', tips=(), py=.4, pz=-2.2, strut=(.50, .76, .03), railY=(.80, .74, .60), railX=.55, spr='acc', shm='gold', crash=0, bel=(-1.70, 1.86), open=(-1.66, -1.12, .35), fo=(1.08, 1.64), fstrut=(.41, .745, .06), arm='alu', awd=1, cat=0, pul=0, frl=-1.56, frz=(-.89, -1.96))
    E = rear(B, S); ze, y0 = S['ze'], S['y']
    for e in (-1, 1): turbo(B, (e * .435, .44, -1.02), 1.1, -e); pipe(B, [(e * .33, .40, -1.10), (e * .36, .36, -1.06), (e * .375, .41, -.96)], .026, 'iron', 10, 4); shield(B, (e * .44, .55, -1.74), (.20, .04, .24), rot('z', -e * .3), 'gold', (6, 6), .006, 7 + e); shield(B, (e * .45, .53, -1.02), (.18, .04, .18), rot('z', -e * .3), 'gold', (6, 5), .006, 9 + e); tank(B, (e * .46, .66, -1.36), .058, .16, 'alu', 'blu')
    B.tag = 'F'; op = opening(B, 'h'); well(B, op, (1.14, 2.22), None, 'F', closed=[(2.05, 2.22)]); suspension_front(B, S); tub(B, [(-.37, 1.55), (.37, 1.55), (.31, 1.96), (-.31, 1.96)], .62, .29, 'carpet'); bag(B, (0, .42, 1.74), (.48, .22, .26)); booster(B, (.30, .72, 1.34), .085); battery(B, (-.30, .57, 1.43), (.21, .16, .15)); bottle(B, (.52, .58, 1.84), (.11, .15, .15), 'wht', 'blu'); bottle(B, (-.52, .58, 1.84), (.11, .15, .15), 'wht', 'yel'); ecu(B, (0, .75, 1.38), (.22, .032, .11)); loom(B, [(-.50, .72, 1.44), (-.25, .78, 1.33), (.02, .79, 1.31), (.20, .78, 1.30)], .012); loom(B, [(.44, .66, 1.52), (.44, .63, 1.75), (.37, .56, 2.0), (.2, .46, 2.10)], .010); loom(B, [(-.44, .66, 1.52), (-.44, .63, 1.75), (-.37, .56, 2.0), (-.2, .46, 2.10)], .010); tank(B, (.0, .69, 1.49), .035, .20, 'acc', 'blk', (1, 0, 0))
    radiator(B, (0, .39, 2.105), .30, .30, .045, rot('x', -.10), 1)
    for e in (-1, 1): radiator(B, (e * .42, .33, 2.02), .34, .20, .04, rot('y', e * .20) @ rot('x', -.2), 0); hose(B, [(e * .20, .30, 2.08), (e * .24, .26, 1.98), (e * .40, .24, 1.80), (e * .42, .22, 1.60)], .018)
    return S
def car_X(B):
    S = dict(fw=-.965, ze=-1.285, y=.33, zb=-1.83, vee=dict(n=4, bs=.110, ang=90, H=.205, cov='cf', bank=.150, txt='REGERA', txm='gold', cap='blk', coils=False, rib=0), top=top_X, coll=(.30, .03, -.22), hr=.016, side=.04, drop=.10, gz=-1.80, gw=(.16, .14), turbo=(.41, .42, -1.62), muf=(-1.76, .55, .46, .12, .13), mufm='gold', tips=(), py=.29, pz=-2.2, strut=(.46, .70, .02), railY=(.76, .68, .56), railX=.56, spr='gold', shm='gold', crash=0, bel=(-1.84, 1.975), open=(-1.80, -1.12, .35), fo=(1.06, 1.62), fstrut=(.50, .70, .02), arm='cf', cat=0, triplex=1, bm='cf', fs=.78)
    rear(B, S); R = B.RA[1]; hz = B.zr
    # поперечный третий амортизатор, как у всех Koenigsegg
    for e in (-1, 1): coilover(B, (e * (B.xr - .02), R + .02, hz + .02), (e * .28, .655, hz + .03), .042, 'gold'); inv(B, (e * .45, .745, -1.10), (.18, .09, .22), rot('z', -e * .12)); cable(B, [(e * .40, .74, -1.235), (e * .37, .66, -1.33), (e * .30, .40, -1.42), (e * .20, .34, -1.47)], .012); cable(B, [(e * .49, .74, -1.235), (e * .51, .62, -1.34), (e * .47, .42, -1.42), (e * .36, .36, -1.45)], .012); shield(B, (e * .42, .535, -1.63), (.20, .04, .22), rot('z', -e * .3), 'gold', (6, 6), .006, 11 + e); B.a('alu', cyl((e * .205, R - .01, hz), (e * .36, R - .005, hz), .105, 20, bev=.01)); B.a('alu', [box((e * .285, R + .108 * math.cos(a), hz + .108 * math.sin(a)), (.13, .012, .006), .002, 1, rot('x', a)) for a in np.arange(12) / 12 * TAU])
    cable(B, [(.36, .60, -.985), (.15, .66, -.975), (-.15, .66, -.975), (-.36, .60, -.985)], .013)
    B.tag = 'F'; op = opening(B, 'h'); well(B, op, (1.30, 2.20), None, 'F', closed=[(1.97, 2.20)]); suspension_front(B, S); tub(B, [(-.38, 1.51), (.38, 1.51), (.34, 1.80), (-.34, 1.80)], .565, .27, 'carpet', 'cf'); bag(B, (0, .37, 1.65), (.46, .17, .19)); coilover(B, (-.26, .66, 1.455), (.26, .66, 1.455), .036, 'gold', 7); booster(B, (.41, .56, 1.42), .070) if 0 else None; battery(B, (-.42, .50, 1.55) if 0 else (-.40, .47, 2.0) if 0 else (.0, .53, 1.40), (.24, .12, .10)); bottle(B, (.50, .43, 1.90), (.13, .13, .14), 'wht', 'blu'); bottle(B, (-.50, .43, 1.90), (.13, .13, .14), 'wht', 'yel'); cable(B, [(-.30, .28, 2.0), (-.50, .34, 1.88), (-.46, .44, 1.66), (-.40, .50, 1.44)], .010); loom(B, [(.42, .60, 1.50), (.44, .56, 1.70), (.40, .46, 1.98), (.20, .36, 2.05)], .010); loom(B, [(-.42, .60, 1.50), (-.45, .56, 1.68), (-.41, .46, 1.98), (-.25, .40, 2.04)], .010)
    for e in (-1, 1): radiator(B, (e * .29, .31, 1.905), .42, .19, .04, rot('y', e * .12) @ rot('x', -.30), 1)
    return S
def car_L(B):
    S = dict(fw=-.855, ze=-1.285, y=.345, zb=-2.10, vee=dict(n=6, bs=.094, ang=65, H=.215, cov='acc', bank=.145, txt='Ferrari', txm='mach', cap='blk'), top=top_L, coll=(.285, .06, -.32), hr=.016, side=.045, drop=.11, wrap='gold', gz=-1.98, gw=(.145, .12), muf=(-2.10, .50, .80, .16, .17), tips=(.40, .54, -.40, -.54), py=.40, pz=-2.17, tr=.034, strut=(.50, .72, .03), railY=(.78, .70, .60), railX=.57, spr='yel', shm='gold', crash=0, bel=(-1.98, 1.99), open=(-1.72, -1.14, .35), fo=(.95, 1.46), fstrut=(.485, .665, .04), arm='alu', bm='und', xsa=.065)
    E = rear(B, S)
    # гибрид HY-KERS: мотор на коробке, инвертор, оранжевые кабели
    B.a('alu', cyl((0, .345, -1.90), (0, .345, -2.02), .120, 22, bev=.008)); B.a('alu', [box((.124 * math.cos(a), .345 + .124 * math.sin(a), -1.955), (.012, .006, .09), .002, 1, rot('z', a)) for a in np.arange(16) / 16 * TAU]); inv(B, (0, .665, -1.84), (.30, .07, .20)); cable(B, [(-.09, .665, -1.72), (-.16, .66, -1.66), (-.30, .58, -1.70), (-.28, .44, -1.86), (-.10, .40, -1.93)], .013); cable(B, [(.09, .665, -1.72), (.16, .66, -1.66), (.30, .58, -1.70), (.28, .44, -1.86), (.10, .40, -1.93)], .013); cable(B, [(0, .665, -1.72), (.05, .69, -1.64), (.36, .66, -1.45), (.47, .62, -1.10), (.45, .58, -.89)], .012)
    for e in (-1, 1): tank(B, (e * .44, .64, -1.06), .058, .16, 'alu', 'blk' if e > 0 else 'blu')
    B.tag = 'F'; op = opening(B, 'h'); well(B, op, (1.10, 2.20), None, 'F', closed=[(1.98, 2.20)]); suspension_front(B, S); tub(B, [(-.28, 1.33), (.28, 1.33), (.27, 1.68), (-.27, 1.68)], .585, .28, 'carpet', 'cf'); bag(B, (0, .39, 1.50), (.36, .18, .22), 0, 'acc'); battery(B, (-.36, .53, 1.26), (.17, .15, .13)); booster(B, (.33, .59, 1.19), .070); bottle(B, (.42, .47, 1.68), (.12, .14, .15), 'wht', 'blu'); bottle(B, (-.42, .47, 1.68), (.12, .14, .15), 'wht', 'yel'); loom(B, [(-.46, .60, 1.30), (-.20, .66, 1.24), (.10, .67, 1.23), (.40, .64, 1.28)], .011); loom(B, [(.36, .60, 1.36), (.37, .56, 1.55), (.38, .44, 1.80), (.30, .40, 1.93)], .009); loom(B, [(-.36, .60, 1.36), (-.37, .56, 1.55), (-.38, .44, 1.80), (-.30, .40, 1.93)], .009)
    for e in (-1, 1): radiator(B, (e * .25, .315, 1.795), .40, .20, .035, rot('x', -.55), 1)
    return S
CAR = dict(A=car_A, G=car_G, C=car_C, W=car_W, X=car_X, L=car_L)
# ---------- сборка: затенение, проверка, запись
def pack(B, rays=20):
    o = {}; Q = B.Q; r = dict(P=np.concatenate([q['P'] for q in Q]), N=np.concatenate([q['N'] for q in Q]), m=np.concatenate([q['m'] for q in Q]), k=np.concatenate([q['k'] for q in Q]), b=np.concatenate([q['b'] for q in Q])); I = []; b = 0; t = []; own = []
    for j, q in enumerate(Q): I.append(q['I'] + b); b += len(q['P']); t += [q['t']] * len(q['I']); own += [j] * len(q['I'])
    r['I'] = np.concatenate(I).astype('i4'); r['t'] = np.array(t); r['own'] = np.array(own); f = np.cross(r['P'][r['I'][:, 1]] - r['P'][r['I'][:, 0]], r['P'][r['I'][:, 2]] - r['P'][r['I'][:, 0]]); ok = np.linalg.norm(f, axis=1) > 1e-9; r['I'], r['t'], r['own'] = r['I'][ok], r['t'][ok], r['own'][ok]; return r
def check(B, r, S):
    """начинка против кузова, крышек, колёс и дороги"""
    P, I = r['P'].astype('f8'), r['I']; name = [p[0] for p in PAL]; bad = {}; b = BVHTree.FromPolygons(P.tolist(), I.tolist(), epsilon=0); g = {k: q for k, q in B.P.items() if not re.match(r'L0_.(f|st|m|n)_', k) and not re.search(r'_(lens|lensr)$', k)}
    B.arms = 0; B.walls = 0
    for k, q in g.items():
        c = BVHTree.FromPolygons(q['P'].tolist(), q['I'].tolist(), epsilon=0); h = {a for a, _ in b.overlap(c)}; own = collections.Counter(); ex = {}
        for a in h:
            j = r['own'][a]; p = P[I[a]].mean(0)
            if B.Q[j]['s']: B.walls += 1; continue
            if any(abs(p[2] - z) < .27 and abs(p[1] - B.RA[n > 1]) < .24 and x * p[0] > 0 and abs(p[0]) > .29 for n, (x, z) in enumerate(B.hub)) and (k.endswith('_inner') or k.endswith('_trim') or k.endswith('_gap') or 'paint' in k or 'carbon' in k): B.arms += 1; continue
            own[j] += 1; ex[j] = np.round(p, 2).tolist()
        if own: bad[k[3:]] = (sum(own.values()), [(name[B.Q[j]['m'][0]], n, 'в точке', ex[j], 'деталь', np.round(B.Q[j]['P'].mean(0), 2).tolist()) for j, n in own.most_common(6)])
    # запас до крышек: точки ближе сантиметра к изнанке
    near = {}
    for k in 'ht':
        L = [q for n, q in B.P.items() if n.split('_')[1][1:] == k]
        if not L: continue
        c = cast_bvh(L); sh = np.array([B.Q[j]['s'] for j in r['own']]); v = np.unique(I[sh == 0]); far = []
        for a in v:
            h = c.find_nearest(Vector(P[a]), .010)
            if h[0] is not None: far.append(a)
        near[k] = [(name[m_], n_) for m_, n_ in collections.Counter(r['m'][a] for a in far).most_common(4)] + [np.round(P[far[0]], 2).tolist()] if far else 0
    sys.path.insert(0, HERE); w = 0; ww = []
    PR = np.array([(.262, .100), (.286, .1375), (.300, .1395), (.318, .1415), (.334, .1400), (.346, .1335), (.3555, .1215), (.3600, .0920), (.3620, .0400), (.3621, 0)])
    for j, h in enumerate(B.hub):
        x, z = h; R = B.RA[j > 1]; st = B.cfg.get('st', .4) if j < 2 else 0
        for a in np.linspace(-st, st, 9) if st else (0,):
            for up in (-.10, 0, B.tr):
                d = P - [x, R + up, z]; c_, s_ = math.cos(a), math.sin(a); X = np.abs(d[:, 0] * c_ - d[:, 2] * s_); Z = d[:, 0] * s_ + d[:, 2] * c_; rr = np.hypot(d[:, 1], Z) / (R / .362); wd = np.interp(rr, PR[:, 0], PR[:, 1] * B.W[j > 1], left=PR[0, 1] * B.W[j > 1], right=-1); q = np.where((rr < .3621) & (rr > .262), np.minimum(wd - X, np.minimum((.362 - rr), rr - .262) * R / .362), -1); 
                if q.max() > w: w = q.max(); a_ = int(q.argmax()); ww = [name[r['m'][a_]], np.round(P[a_], 2).tolist(), round(math.degrees(a)), up]
    return bad, near, (round(w * 1000), ww), round(float(P[:, 1].min()), 3)
def shade(B, r, rays=22):
    body = [q for k, q in B.P.items() if not re.match(r'L0_.(f|st|h|t|m|n)_', k) and not re.search(r'_(lens|lensr|glass)$', k)]; b = cast_bvh([dict(P=r['P'], I=r['I']), *body]); return ao(r, b, rays, .30, .95)
def build(i, src, out, views=None):
    import time; t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); B = Bay(i, src); PAL[PI['acc']] = ('acc', ACC[i], .38, .1, .6, 0); S = CAR[i](B); settle(B); liners(B); belly(B, S); r = pack(B); t = collections.Counter(r['t']); m = collections.Counter(); [m.update({(q['t'], PAL[q['m'][0]][0]): len(q['I'])}) for q in B.Q]
    print(i, 'треугольников', len(r['I']), dict(t), 'точек', len(r['P']), round(time.time() - t0), 'с', flush=True); print('  по видам', [(k, v) for k, v in m.most_common(10)]); bad, near, wh, low = check(B, r, S)
    print('  пересечения с кузовом:', {k: v[0] for k, v in bad.items()}, '| стенки вплотную', B.walls, 'рычаги сквозь подкрылок', B.arms); [print('     ', k, v[1]) for k, v in sorted(bad.items(), key=lambda q: -q[1][0])[:12]]; print('  ближе 1 см к крышкам:', near, '| в шине, мм:', wh, '| низ:', low, flush=True)
    if os.environ.get('FAST'): r['ao'] = np.ones(len(r['P']), 'f4')
    else: shade(B, r)
    np.savez_compressed(f'{out}/bay_{i}.npz', **{k: v for k, v in r.items() if k != 'own'}, fans=np.array(B.fans, 'f4') if B.fans else np.zeros((0, 2, 3), 'f4')); print('  готово', round(time.time() - t0), 'с', flush=True); return B, r
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    for i in a[0].replace(' ', ''): build(i, a[1], a[2])
