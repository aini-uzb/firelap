"""Свои правки готовых машин под каждый кузов: e30 b1m m4 m6 m8 rs5 r8 etron a45 amggt sl65 ghost delta.
Фары и фонари строит lampkit2.py: стекло по поверхности кузова, корпус, светящиеся планки, линзы. Те же фигуры уходят в game/lamps2.js, поэтому свет совпадает с деталью.
python tools/blender/own2.py коды|all   берёт tools/blender/out/base2/<код>.glb (машина до этих правок, при первом запуске копируется из игры) и пишет game/assets/cars/<код>.glb"""
import json, os, re, shutil, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cario
from cario import sub, tris, mid, move, pieces
from lampkit2 import *
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = f'{HERE}/../../game'
IDS = 'e30 b1m m4 m6 m8 rs5 r8 etron a45 amggt sl65 ghost delta'.split()
RED = (.030, .004, .005); RED2 = (.09, .010, .012); BLK = (.012, .012, .014); GREY = (.10, .10, .105)


class Side:
    """простая сторона машины без развёртки: круглые фары и всё, что ставится по точкам"""
    U = np.array([1., 0, 0])
    def __init__(o, P, s, end, lod='L0'): o.P, o.s, o.end, o.lod = P, s, end, lod
    def fwd(o, V): return np.asarray(V, 'f8') * [o.s, 1, o.end]
    back = fwd
    add = Lamp.add


def pick(P, end, box, mat, lod='L0', z=(-9, 9), by='piece', n=(0, 1e9), part=None, side=0):
    """[(деталь, грани)] в рамке box (x0 x1 y0 y1 по модулю x). by: piece кусок целиком, face каждая грань"""
    out = []
    for k in list(P):
        if not re.match(lod + r'_Z(?!k)', k) or not re.search(mat, k) or (part is not None and not re.match(lod + f'_Z{part}_', k)): continue
        q = P[k]; t = tris(q)
        if by == 'piece':
            p = pieces(q); m = np.zeros(len(t), bool); c = np.bincount(p); lo = np.full((len(c), 3), 9.); hi = -lo; a = t.copy(); np.minimum.at(lo, p, a.min(1)); np.maximum.at(hi, p, a.max(1))
            X0 = np.where(lo[:, 0] * hi[:, 0] < 0, 0, np.minimum(abs(lo[:, 0]), abs(hi[:, 0]))); X1 = np.maximum(abs(lo[:, 0]), abs(hi[:, 0])); s = (lo[:, 0] + hi[:, 0]) * side >= 0
            m = ((X0 >= box[0]) & (X1 <= box[1]) & (lo[:, 1] >= box[2]) & (hi[:, 1] <= box[3]) & (lo[:, 2] >= z[0]) & (hi[:, 2] <= z[1]) & ((lo[:, 2] + hi[:, 2]) * end > 0) & (c >= n[0]) & (c <= n[1]) & s)[p]
        else:
            c = t.mean(1); m = (abs(c[:, 0]) >= box[0]) & (abs(c[:, 0]) <= box[1]) & (c[:, 1] >= box[2]) & (c[:, 1] <= box[3]) & (c[:, 2] >= z[0]) & (c[:, 2] <= z[1]) & (c[:, 2] * end > 0) & (c[:, 0] * side >= 0)
        if m.any(): out.append((k, m))
    return out


def to(P, end, box, mat, new, col=None, **k):
    """перекрасить или убрать (new=None) куски в рамке; new: материал или панель+материал ('t_paint1')"""
    n = 0
    for a, m in pick(P, end, box, mat, **k):
        b = None if new is None else (re.sub(r'_[a-z0-9]+$', '_' + new, a) if '_' not in new else a[:2] + '_Z' + new)
        n += move(P, a, m, b, col)
    return n


def rear(P, i, box, bars, yaw=35, deep=.034, col=RED, parts=(), glass='lensr', inner=None, dead=(), on=None, see=LAMPS, clear=.075, g=.025, lod1=True, face=-.0025, keep=None, z=None, fill=.012, mask=None, end=-1, sheet='brake', hide=None, area=None, punch=None, near=True, smooth=4):
    """фонарь на обе стороны. bars [(фигуры, глубина)] светится, dead [(фигуры, глубина, материал, цвет)] не светится, parts [(фигуры, стекло)]"""
    out = []
    for s in (1, -1):
        o = Lamp(P, s, end, box, yaw, on=on, see=see, z=z, fill=fill, mask=mask, hide=hide, area=area, smooth=smooth); n0 = n = n1 = 0
        if near:
            n0 = o.clear(clear, keep=keep)
            if punch: o.punch(punch)
            n += o.body(deep, col, glass=glass, parts=parts, g=g)
            for L, d in bars: n += o.bar(L, d, deep, sheet)
            for L, d, m, c in dead: n += o.bar(L, d, deep, m, col=c)
            if inner: n += inner(o) or 0
        if lod1: # соперник: та же лампа крупнее; издалека один лист, рисунок на нём чертит шейдер
            o.lod = 'L1'; o.clear(.09, .03, grow=.008); S = o.sheet(edge=.002, g=.06, h=.02, tol=.0015); o.D += .001
            if end < 0: n1 += o.top(sheet, S, face); n1 += o.wall('gloss', S, face, .02, -1, col=BLK)
            else: n1 += o.body(deep, col, glass=glass, g=.05); n1 += sum(o.bar(L, d, deep, sheet, h=.012, g=.05) for L, d in bars); n1 += (inner(o) or 0) if inner else 0
            o.lod = 'L2'; o.clear(.12, .05, grow=.012); S = o.sheet(edge=.002, g=.16, h=.04, tol=.004); n1 += o.top(sheet, S, face * 1.6)
        out.append(f'{o.area * 1e4:.0f}см2 -{n0} +{n}/{n1}')
    return ' | '.join(out)


def round_lamp(P, x, y, r, z, lod='L0', depth=.05, warm=1, bulb=.24, rim='chrome', n=32, ring=.0):
    """круглая фара: отражатель чашей (он и горит), колпачок лампы, ободок"""
    m = 0; n = n if lod == 'L0' else 14 if lod == 'L1' else 8
    for s in (1, -1):
        o = Side(P, s, 1, lod); c = (x, y, z); a = np.linspace(.12, 1, 6 if lod == 'L0' else 3); prof = [(r * t, -depth * (1 - t * t)) for t in a]
        m += lathe(o, 'head', c, prof, n)
        if lod != 'L2':
            m += disc(o, 'head', (x, y, z - depth * .985), r * .13, n, 0, 1)
            m += disc(o, 'chrome', (x, y, z - depth * .5), r * bulb, n // 2, r * .08, 2, col=(.55, .55, .56)); m += lathe(o, rim, c, [(r, 0), (r * 1.03, .006), (r * 1.10, .005), (r * 1.13, -.012)], n, col=None if rim == 'chrome' else BLK)
    return m


# ------------------------------------------------------------------ машины
CAR, LIGHT = {}, {}
def car(f): CAR[f.__name__] = f; return f
def flat(L): return [q for a in L for q in (a[0] if isinstance(a[0], list) else [a]) if not callable(q)]



REFL = (.26, .008, .010) # красный катафот: сам не горит, только отражает


def lens2(o, x, y, r, z, bez='chrome', back=.03, n=24, dome=.4, col=None):
    """линза прожектора по точке: купол, кольцо, труба назад"""
    c = (x, y, z); m = disc(o, 'head', c, r, n, r * dome, 3 if n > 16 else 1); m += lathe(o, bez, c, [(r * .97, 0), (r * 1.05, .005), (r * 1.18, .003), (r * 1.22, -.006)], n, col=col)
    return m + lathe(o, 'gloss', c, [(r * 1.22, -.006), (r * 1.25, -back)], n, col=(.03, .03, .033), ao=.7)


def rings(P, L, dome=.4, lods=('L0', 'L1', 'L2')):
    """линзы и кольца по точкам на обе стороны: L [(x, y, z линзы, радиус линзы, радиус кольца или 0, ширина кольца, z кольца)]"""
    n = 0
    for lod in lods:
        for s in (1, -1):
            o = Side(P, s, 1, lod)
            for x, y, z, r, R, w, zr in L:
                m = {'L0': 28, 'L1': 12, 'L2': 6}[lod]; n += lens2(o, x, y, r, z, n=m, dome=dome) if lod != 'L2' else disc(o, 'head', (x, y, z), r, m)
                if R and lod != 'L2': n += lathe(o, 'head', (x, y, zr), [(R - w, -.004), (R - w * .5, .001), (R + w * .5, .001), (R + w, -.004)], 40 if lod == 'L0' else 16)
    return n


def wipe(P, end, box, mats=r'_(head|brake)$', z=(-9, 9), lods=('L0', 'L1', 'L2'), by='face'): return sum(to(P, end, box, mats, None, lod=l, z=z, by=by) for l in lods)


@car
def m4(P):
    B = ['pt', .0115, .37, .868, .47, .852, .62, .840, .80, .830, .826, .845, .834, .905]
    LIGHT['m4'] = dict(r=[B], f=[['pd', .009, .538, .608, .562, .595, .655, .600, .688, .640, .678, .684], ['pd', .009, .705, .624, .742, .608, .800, .613, .838, .625, .860, .665, .848, .706], ['bl', .605, .627, .036, .012, .004], ['bl', .788, .642, .024, .011, .004]])
    out = [rear(P, 'm4', (.25, .92, .78, .96), [([B], .012)], fill=.003)]
    to(P, -1, (.75, .95, .30, .70), '_brake$', 'gloss', REFL); wipe(P, 1, (.4, .95, .5, .8))
    to(P, 1, (.52, .90, .58, .73), '_tex$', 'head', z=(1.99, 2.32)); to(P, 1, (.535, .70, .58, .69), '_trim$', 'head', z=(2.19, 2.30), n=(15, 40)); to(P, 1, (.70, .87, .60, .715), '_trim$', 'head', z=(2.07, 2.21), n=(15, 40))
    return out


@car
def e30(P):
    # свои отражатели в пять ячеек уже есть: горят они сами. Снаружи внутрь: поворотник, два габарита, стоп, задний ход
    LIGHT['e30'] = dict(warm=1, r=[['ba', .688, .70, .028, .070, .01], ['bt', .617, .70, .030, .070, .012], ['bt', .530, .70, .048, .070, .014], ['bs', .428, .70, .048, .070, .014], ['br', .343, .70, .026, .070, .010]], f=[['ol', .397, .642, .072], ['ol', .571, .642, .072]])
    n = to(P, -1, (.30, .74, .60, .80), '_chrome$', 'brake', z=(-2.2, -2.0))
    wipe(P, 1, (.30, .68, .54, .74), r'_(head|chrome)$', z=(1.9, 2.1)); to(P, 1, (.30, .67, .54, .74), '_trim$', None, z=(2.0, 2.075), n=(30, 45))
    for l in ('L0', 'L1', 'L2'): round_lamp(P, .397, .642, .072, 2.060, l); round_lamp(P, .571, .642, .072, 2.020, l)
    r = rear(P, 'e30', (.30, .74, .60, .80), [], near=False, yaw=25)
    return [n, r]


@car
def b1m(P):
    A = ['pt', .0085, .505, .958, .735, .958, .765, .945, .768, .888]; C = ['pt', .0085, .525, .921, .700, .921, .722, .908, .724, .880]
    LIGHT['b1m'] = dict(r=[A, C, ['bs', .620, .888, .055, .009, .004], ['br', .530, .888, .022, .009, .004]], f=[['rd', .521, .736, .043, .0055], ['rd', .652, .729, .056, .006], ['ol', .521, .736, .027], ['ol', .652, .729, .037]])
    # чёткий край фонаря: трапеция E82, внутренний край по крышке багажника
    ar = poly([(.462, .864), (.470, .858), (.735, .862), (.752, .872), (.762, .905), (.795, .926), (.790, .965), (.765, .985), (.715, .992), (.522, .990)])
    out = [rear(P, 'b1m', (.42, .84, .84, 1.01), [([A, C], .012), ([['bs', .620, .888, .055, .009, .004], ['br', .530, .888, .022, .009, .004]], .018)], yaw=30, area=ar, punch=r'_(paint1|gloss|trim|chrome|inner)$', on=r'_(lensr|paint1)$', smooth=6, parts=[([['b.', .530, .888, .030, .014, .005]], 'lens')])]
    wipe(P, 1, (.40, .86, .62, .85)); to(P, 1, (.46, .58, .68, .79), '_chrome$', 'head', z=(1.985, 2.015), n=(50, 65)); to(P, 1, (.57, .73, .66, .81), '_chrome$', 'head', z=(1.89, 1.965), n=(90, 100))
    rings(P, [(.521, .736, 1.985, .027, 0, 0, 0), (.652, .729, 1.93, .037, 0, 0, 0)]); return out


@car
def m6(P):
    # три дуги повторяют край фонаря, внизу у крышки задний ход
    a = ['pt', .0075, .585, .772, .790, .772, .812, .795, .806, .845, .775, .888]; b = ['pt', .0075, .640, .803, .755, .803, .775, .818, .770, .850, .744, .885]; c = ['pt', .007, .690, .833, .730, .833, .740, .845, .728, .872]
    LIGHT['m6'] = dict(r=[a, b, c, ['br', .575, .800, .026, .008, .004]], f=[['rd', .617, .636, .039, .005], ['rd', .747, .623, .049, .0055], ['ol', .617, .636, .025], ['ol', .747, .623, .032]])
    out = [rear(P, 'm6', (.47, .90, .72, .95), [([a, b], .012), ([c], .012)], yaw=35, parts=[], fill=.02)]
    wipe(P, 1, (.5, .92, .5, .74)); rings(P, [(.617, .636, 2.185, .025, .039, .005, 2.205), (.747, .623, 2.085, .032, .049, .0055, 2.105)]); return out


@car
def m8(P):
    a = ['pt', .0125, .350, .890, .420, .864, .560, .858, .790, .862, .838, .880, .858, .915, .845, .965]
    LIGHT['m8'] = dict(r=[a, ['bs', .47, .905, .10, .005, .003], ['ba', .73, .925, .05, .006, .003], ['br', .565, .912, .04, .006, .003]], f=[['pd', .007, .582, .667, .612, .650, .705, .660, .728, .695, .735, .738], ['pd', .007, .745, .688, .770, .668, .872, .685, .902, .738, .890, .770], ['bl', .660, .684, .036, .010, .004], ['bl', .815, .710, .036, .010, .004], ['bl', .663, .713, .027, .011, .004], ['bl', .818, .740, .027, .011, .004]])
    out = [rear(P, 'm8', (.28, .95, .82, 1.02), [([a], .012), (LIGHT['m8']['r'][1:], .020)], yaw=38, fill=.003, see=r'_(lens|lensr|brake|texe|trim|gloss|chrome)$', on=r'_(brake|texe|trim)$', area=None, mask=poly([(.300, .892), (.318, .872), (.392, .8385), (.80, .8395), (.875, .848), (.905, .88), (.905, .965), (.885, 1.005), (.83, 1.005), (.800, .985), (.788, .9635), (.40, .945), (.335, .925)]))]
    to(P, -1, (.45, .85, .60, .72), '_(brake|texe)$', 'gloss', REFL); wipe(P, 1, (.5, .94, .6, .82))
    for l in ('L0', 'L1'): to(P, 1, (.57, .92, .63, .79), '_chrome$', 'head', z=(1.95, 2.26), n=(20, 125), lod=l, part='')
    return out


@car
def rs5(P):
    S = [['bt', round(.350 + i * .0373, 4), .889, .0118, .036, .003] for i in range(14)]; a = ['pt', .0065, .470, .848, .590, .8335, .845, .8335]
    LIGHT['rs5'] = dict(r=[*S, a], f=[['pd', .0055, .490, .690, .552, .652, .600, .643, .842, .664, .846, .742], ['bl', .640, .686, .036, .020, .006], ['bl', .765, .710, .036, .020, .006]])
    ar = poly([(.302, .913), (.345, .934), (.480, .943), (.700, .947), (.800, .938), (.845, .925), (.866, .880), (.866, .824), (.855, .818), (.590, .822), (.455, .846), (.395, .853), (.352, .868)])
    return [rear(P, 'rs5', (.28, .90, .78, .97), [(S, .013), ([a], .010)], yaw=30, area=ar, see=r'_(lens|lensr|brake|gloss|trim|chrome)$', on='_lensr$', smooth=6), wipe(P, 1, (.45, .9, .6, .82)),
        to(P, 1, (.59, .69, .65, .72), '_chrome$', 'head', z=(2.13, 2.15), n=(25, 35)), to(P, 1, (.72, .81, .68, .74), '_chrome$', 'head', z=(2.01, 2.04), n=(20, 32))]


@car
def sl65(P):
    # верх красный, посередине светлая полоса с задним ходом и поворотником, внизу два ряда диодов
    lo = [['bt', .625, .602, .150, .0075, .003], ['bt', .632, .578, .165, .0075, .003]]; up = [['pt', .008, .660, .722, .735, .722, .742, .748]]; md = [['br', .625, .664, .055, .010, .004], ['ba', .758, .664, .030, .010, .004]]
    LIGHT['sl65'] = dict(r=lo + up + [['bs', .700, .7425, .020, .006, .003]] + md, f=[['ol', .637, .506, .032], ['ol', .777, .525, .030], ['rd', .777, .525, .037, .003]])
    out = [rear(P, 'sl65', (.36, .90, .52, .82), [(lo, .012), (up + [['bs', .700, .7425, .020, .006, .003]], .012), (md, .022)], yaw=35, parts=[([['b.', .66, .664, .30, .021, .002]], 'lens')], see=r'_(lens|lensr|brake|tex)$', on='_lensr$')]
    wipe(P, 1, (.5, .92, .42, .74)); to(P, 1, (.55, .70, .44, .57), '_tex$', None, z=(1.98, 2.08), n=(40, 60)); to(P, 1, (.73, .82, .48, .57), '_tex$', None, z=(1.99, 2.01), n=(14, 18))
    for l in ('L0', 'L1', 'L2'): round_lamp(P, .637, .506, .036, 2.055, l, depth=.03)
    rings(P, [(.777, .525, 2.004, .028, .037, .003, 2.008)]); return out


@car
def delta(P):
    a = [['ba', .690, .850, .044, .025, .008]]; b = [['bt', .682, .760, .066, .036, .010]]; c = [['bs', .722, .655, .040, .040, .010]]; d = [['br', .633, .655, .030, .040, .010]]
    LIGHT['delta'] = dict(warm=1, r=a + b + c + d, f=[['ol', .478, .690, .057], ['ol', .620, .690, .057], ['ol', .096, .733, .060], ['ol', .278, .733, .060]])
    out = [rear(P, 'delta', (.56, .80, .59, .90), [(a, .016), (b, .016), (c + d, .016)], yaw=18, deep=.030, parts=[([['b.', .69, .86, .2, .047, .001]], 'lenso'), ([['b.', .590, .655, .0745, .051, .001]], 'lens')])]
    wipe(P, 1, (0, .72, .60, .85)); to(P, 1, (0, .70, .62, .82), '_trim$', None, z=(1.88, 2.065), n=(270, 360)); to(P, 1, (0, .70, .62, .82), '_tex$', None, z=(2.05, 2.07), n=(1, 3)); to(P, 1, (.40, .70, .62, .76), '_chrome$', None, z=(1.85, 1.91))
    to(P, 1, (.46, .60, .30, .40), '_trim$', 'chrome', (.62, .62, .63), z=(1.92, 1.98), n=(50, 70))
    for l in ('L0', 'L1', 'L2'):
        for x, y, r, z in ((.478, .690, .057, 1.898), (.620, .690, .057, 1.896), (.096, .733, .060, 2.050), (.278, .733, .060, 2.050)): round_lamp(P, x, y, r, z, l, depth=.04, n=28)
    return out


def main(ids):
    for i in ids:
        src = f'{HERE}/out/base2/{i}.glb'; dst = cario.path(i); os.makedirs(os.path.dirname(src), exist_ok=True)
        if not os.path.exists(src): shutil.copyfile(dst, src)
        P, info, im = cario.load(src); n0 = {l: sum(len(q['I']) for k, q in P.items() if k.startswith(l) and '_Zk' not in k) for l in ('L0', 'L1', 'L2')}; r = CAR[i](P); r = r if isinstance(r, list) else [r]
        if os.path.exists(dst): os.remove(dst)
        cario.save(i, P, info, im); n1 = {l: sum(len(q['I']) for k, q in P.items() if k.startswith(l) and '_Zk' not in k) for l in ('L0', 'L1', 'L2')}
        print(i, ' '.join(f'{l} {n0[l]}->{n1[l]}' for l in n0), f'{os.path.getsize(src) >> 10}->{os.path.getsize(dst) >> 10} КБ;', '; '.join(str(x) for x in r if x), flush=True)
    write()


def write():
    """фигуры ламп в игру"""
    f = f'{GAME}/lamps2.js'
    if not os.path.exists(f) and not LIGHT: return
    old = json.load(open(f'{HERE}/own2_light.json', encoding='utf8')) if os.path.exists(f'{HERE}/own2_light.json') else {}
    old.update(LIGHT); json.dump(old, open(f'{HERE}/own2_light.json', 'w', encoding='utf8'), separators=(',', ':'))
    R = lambda v: '[' + ', '.join(repr(q) if isinstance(q, str) else f'{q:.4g}' for q in v) + ']'
    L = ['// Огни машин e30…delta: пишет tools/blender/own2.py вместе с сеткой ламп, руками не править. Формат в lamps.js', 'export const L2 = {']
    for i in IDS:
        if i in old: d = old[i]; L.append(f"  {i}: {{ " + ', '.join([f"{k}: {json.dumps(v)}" for k, v in d.items() if k not in 'rf'] + [f"{k}: [{', '.join(R(q) for q in d[k])}]" for k in 'rf' if k in d]) + ' },')
    open(f, 'w', encoding='utf8', newline='\n').write('\n'.join(L + ['};', '']))


if __name__ == '__main__': main(IDS if sys.argv[1:] in ([], ['all']) else sys.argv[1:])
