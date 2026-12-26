"""Записи машин для fix3.py: что поправлено у каждой и почему"""
import fix3
from fix3 import *
from fix3 import FIX, fix, run

def bulb(P, x, y, r, z=None, lods='01', up=.0, cap=1):
    """лампочка посреди отражателя: светящаяся капля и колпачок перед ней"""
    if z is None: z = depth(P, x, y)
    z += up
    for l in lods: lathe(P, f'L{l}_Z_head', [(r * a, r * 1.1 * np.sqrt(max(0, 1 - a * a))) for a in ((1, .85, .6, .3, 0) if l == '0' else (1, .6, 0))], (x, y, z), seg=20 if l == '0' else 8)
def bowl(P, x, y, r, z=None, lods='012', dep=.6, n=(0, 0, 1), bez=CH, mat='head', side=1, pan='', up=0):
    """чаша отражателя с ободком"""
    if z is None: z = depth(P, x, y, side=side)
    z += up; N = np.array(n, 'f8') * [1, 1, side]
    for l in lods:
        s = {'0': 36, '1': 14, '2': 8}[l]; lathe(P, f'L{l}_Z{pan}_{mat}', [(r * a, -r * dep * (1 - a ** 2)) for a in ((1, .85, .66, .45, .22, 0) if l == '0' else (1, .55, 0))], (x, y, z), N, s, face=-1)
        if l == '0' and bez is not None: lathe(P, f'L0_Z{pan}_chrome', [(r * 1.10, -.006), (r * 1.09, .003), (r * 1.04, .005), (r * .99, -.001)], (x, y, z), N, s, col=bez)
FRONT = (0, 1, .2, 1.0)
def refl(P, x0, x1, y0, y1, z0, z1, m=r'[a-z]*_chrome', to='head', by='mid'): return take(P, m, (x0, x1, y0, y1, z0, z1), to, by)

@fix
def r34(P, info, log):
    log.append(f'лампы наугад убраны: {undome(P)}')
    proj(P, .740, .652, .040, 2.012); bowl(P, .491, .641, .043, 2.175); bulb(P, .491, .641, .015, 2.152); proj(P, .628, .647, .024, 2.085)
@fix
def r32(P, info, log):
    log.append(f'лампы наугад убраны: {undome(P)}, отражатели светятся: {refl(P, .3, .712, .55, .72, 2.0, 2.3)}')
    proj(P, .567, .641, .034, 2.155); bulb(P, .432, .641, .017, 2.205)
@fix
def kenmeri(P, info, log):
    log.append(f'лампы наугад убраны: {undome(P)}, отражатели светятся: {refl(P, .44, .77, .55, .70, 2.13, 2.225)}')
    for x in (.5155, .692): bulb(P, x, .6255, .018, 2.165)
@fix
def gtr(P, info, log):
    log.append(f'лампы наугад убраны: {undome(P)}, старые плоские линзы: {take(P, "[a-z]*_head", (.62, .82, .62, .752, 2.07, 2.2))}')
    proj(P, .677, .683, .043, 2.135); proj(P, .774, .710, .036, 2.092)
@fix
def lbgtr(P, info, log):
    log.append(f'лампы наугад убраны: {undome(P)}, краска кузова внутри фары: {take(P, "[a-z]*_paint1", (.66, .84, .63, .79, 1.7, 2.15), size=(0, .09))}, отражатели: {refl(P, .59, .89, .58, .84, 1.58, 2.23)}')
    proj(P, .678, .647, .032, 2.115); proj(P, .748, .668, .027, 2.075); proj(P, .806, .686, .027, 2.03)
@fix
def s14(P, info, log):
    take(P, '_head', (.5, .65, .57, .70, 2.1, 2.2)); log.append(f'лампы наугад убраны: {undome(P)}, отражатели: {refl(P, .27, .80, .575, .70, 1.95, 2.3, r"_trim")}')
    proj(P, .569, .634, .036, 2.150); bulb(P, .418, .621, .016)
@fix
def s15(P, info, log):
    log.append(f'лампы наугад убраны: {take(P, "_head", (.5, .75, .48, .62, 2.0, 2.3))}')
@fix
def z240(P, info, log):
    log.append(f'лампы наугад убраны: {undome(P)}')
    bowl(P, .6595, .610, .068, 1.728, bez=None, dep=.5); bulb(P, .6595, .610, .017, 1.700)
@fix
def z300(P, info, log):
    log.append(f'лампы наугад убраны: {undome(P)}, отражатели: {refl(P, .32, .68, .565, .68, 1.75, 1.92)}')
    proj(P, .622, .626, .033, 1.852); bulb(P, .443, .622, .020, 1.856)
@fix
def nsx(P, info, log): pass
@fix
def ek9(P, info, log):
    log.append(f'лампы наугад убраны: {undome(P)}, отражатели: {refl(P, .40, .83, .52, .72, 1.6, 2.03)}')
    bulb(P, .550, .617, .022, 1.83); bulb(P, .702, .622, .017, 1.80)
@fix
def rx7(P, info, log):
    log.append(f'лампы наугад убраны: {undome(P)}')
    proj(P, .6045, .5565, .0335, 2.092); proj(P, .709, .5645, .0335, 2.036)
@fix
def sti(P, info, log):
    log.append(f'лампы наугад убраны: {undome(P)}, отражатели: {refl(P, .44, .82, .57, .80, 1.7, 2.13)} + {refl(P, .59, .74, .32, .47, 1.95, 2.02)}')
    proj(P, .690, .681, .036, 1.925); bulb(P, .535, .666, .020, 1.962)
