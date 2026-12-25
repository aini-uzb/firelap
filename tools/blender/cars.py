"""Переделка машин. blender -b -P cars.py -- <машины, напр. MD> <папка для .npz> [папка снимков] [виды]"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from body import *; import studio
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'orig.npz')
HB = studio.hubs(ROOT)
lin = lambda y0, y1, z0=-1., z1=1.: (lambda z: y0 + (y1 - y0) * (np.asarray(z) - z0) / (z1 - z0))
def zone(i, pad=.06): hb, R, W = HB[i]; return hb[2][1] + R + pad, hb[0][1] - R - pad

TL = lambda n=2, bez='gloss', vert=False: (lambda s, F: tailround(s[1]) if s[0] == 'round' else tailpoly(s[1], n, bez, .010, vert=vert))
HL = lambda bez='chrome', drl='full', n=None, rb='chrome': (lambda s, F: headround(s[1], 1, rb) if s[0] == 'round' else headpoly(s[1], n, drl, bez=bez))

def M(c): # маслкар: хром, четыре круглые фары, тройные фонари
    z0, z1 = zone('M', .02)
    side(c, z0, z1, .27, lin(.86, .87), [(lin(.775, .735), .028, .040, .13, z0, z1), (lin(.50, .44), -.030, .13, .10, z0 + .05, z1 - .05), (lin(.335, .325), .016, .05, .04, z0, z1)])
    drop(c, 'M[bu]_chrome', lambda o, d: d[0] > 1.5); drop(c, 'Mb_trim', lambda o, d: o[2] > 2.2 and d[1] < .10 and d[0] > 1.6); drop(c, 'Mb_gap', lambda o, d: d[2] < .05)
    lamps(c, 'head', HL()); lamps(c, 'brake', TL(2, 'chrome'), tail=True, corners=4)
    opening(c, rect(0, .335, .98, .082), cell=.017, part='Mb', bez='chrome', bz=.004); fog(c, .66, .335, .044, part='Mb')
    bumper(c, .445, .088, .050, 1, 'Mb'); bumper(c, .570, .088, .050, -1, 'Mu'); lipr(c, .215, .060, 1, 'Mb', th=.014, src=.40)
    badge(c, 'BRUTT', .050, (0, .76, -2.6), (0, .1, -1), 'M'); badge(c, 'BRUTT', .026, (.30, .64, 2.6), (0, 0, 1), 'M')
    for s in (1, -1): badge(c, '440', .042, (s * 1.3, .665, 1.12), (s, .1, 0), 'M')
    wipers(c)
def D(c): # дрифт-кар: расширители на болтах, соты, интеркулер за решёткой
    z0, z1 = zone('D', .10)
    side(c, z0 - .04, z1 + .04, .25, lin(.84, .84), [(lin(.755, .715), .022, .035, .11, z0, z1), (lin(.47, .40), -.026, .12, .10, z0, z1), (lin(.31, .31), .014, .05, .04, z0, z1)])
    drop(c, 'Db_gap', lambda o, d: d[0] < .9 and d[1] < .02); drop(c, 'Db_gap', lambda o, d: 1 < d[0] < 1.2); drop(c, 'Db_carbon', lambda o, d: d[0] > 1.5)
    opening(c, [(-.50, .235), (.50, .235), (.45, .415), (-.45, .415)], cell=.020, part='Db', dep=.03, back=False, skip=('glass', 'lens', 'lensr', 'accent', 'pipe', 'head', 'brake', 'chrome'))
    for q in (lambda p: p, mir): opening(c, q([(.60, .25), (.78, .27), (.76, .40), (.56, .40)]), cell=.016, part='Db')
    lamps(c, 'head', HL('gloss', 'full', 3)); lamps(c, 'brake', TL(), tail=True)
    lipr(c, .17, .085, 1, 'Db', ends=.09, src=.43)
    for k in range(4): rivets(c, k, .47, 11, part='D')
    badge(c, 'KAITO', .044, (0, .72, -2.5), (0, 0, -1), 'D', space=1.25)
    for s in (1, -1): badge(c, 'D-86', .034, (s * 1.3, .665, .70), (s, .1, 0), 'D', 'gloss')
    wipers(c)
def R(c): # раллийная
    z0, z1 = zone('R', .10)
    side(c, z0 - .04, z1 + .04, .27, lin(.92, .90), [(lin(.80, .745), .022, .035, .12, z0, z1), (lin(.50, .42), -.026, .12, .10, z0, z1), (lin(.33, .33), .014, .05, .04, z0, z1)])
    drop(c, 'R_gloss', lambda o, d: o[2] > 1.7 and abs(o[0]) > .4 and d[1] > .1 and d[0] < .5)
    drop(c, 'Rb_trim', lambda o, d: d[1] < .04); drop(c, 'Rb_gap', lambda o, d: d[0] < 1.1); drop(c, 'Rb_carbon', lambda o, d: d[0] > 1.5)
    opening(c, [(-.46, .27), (.46, .27), (.52, .53), (-.52, .53)], cell=.024, part='Rb'); c.add('Rb_paint1', sweep(c, .405, rail(.022, .030, -.03), 1, .44, 0))
    for q in (lambda p: p, mir): opening(c, q([(.60, .29), (.73, .30), (.76, .50), (.62, .49)]), cell=.018, part='Rb')
    lamps(c, 'head', HL('gloss', 'low', 2)); lamps(c, 'brake', TL(3, 'gloss'), tail=True, corners=4)
    lipr(c, .185, .075, 1, 'Rb', ends=.08, src=.54, rods=.12)
    for k in range(4): rivets(c, k, .48, 11, part='R')
    flap(c, .82, 1.24 - .43, .09, .36, .26, 'R', 'accent'); flap(c, .85, -1.24 - .43, .09, .38, .26, 'R', 'accent')
    badge(c, 'NORDAL', .046, (0, .86, -2.4), (0, 0, -1), 'R', space=1.2); wipers(c)
def O(c): # классика: хром, решётка-ящик, плавники
    z0, z1 = zone('O', .02)
    side(c, z0, z1, .33, lin(.87, .87), [(lin(.79, .775), .024, .045, .12, z0, z1), (lin(.47, .45), -.020, .12, .10, z0, z1)])
    G_ = dict(mats=('paint1', 'gap', 'gloss')); bars = [sweep(c, y, rail(.018, .010, -.030, 3), 1, .46, 0, **G_) for y in np.linspace(.585, .735, 5)]; P, N = wrap(c, .66, 1, .46, **G_)
    drop(c, 'O[bu]_chrome', lambda o, d: d[0] > 1.5 or (abs(o[0]) > .4 and o[2] > 2.6 and d[2] > .2)); drop(c, 'Ob_chrome', lambda o, d: d[1] < .22 and .5 < o[1] and d[0] < 1.0 and abs(o[0]) < .5 and o[2] > 2.6); drop(c, 'Ob_gap', lambda o, d: o[2] > 2.65)
    for x in np.linspace(-.42, .42, 25): j = int(np.argmin(np.abs(P[:, 0] - x))); bars.append(box((x, .66, P[j][2] - .022), (.006, .17, .014), .0015, 1))
    lamps(c, 'head', HL()); opening(c, rect(0, .66, .92, .19), cell=0, part='Ob', bez='chrome', bz=.008, dep=.05); c.add('Ob_chrome', merge(bars))
    bumper(c, .455, .105, .070, 1, 'Ob', lift=.02); bumper(c, .485, .100, .065, -1, 'Ou', lift=.02)
    for s in (1, -1):
        for f, y, pt in ((1, .50, 'Ob'), (-1, .53, 'Ou')):
            P, N = wrap(c, .46, f, 1, 61); j = int(np.argmin(np.abs(P[:, 0] - s * .46) + (P[:, 2] * f < 0) * 9)); F = Frame(P[j] * [1, 0, 1] + [0, y, 0], N[j]); c.add(pt + '_chrome', F.put(zlathe([(.066, -.02), (.070, .06), (.064, .10), (.046, .135), (.020, .155), (.0005, .160)], 28, 50, False)))
    badge(c, 'REGENT', .040, (0, .70, -3.1), (0, 0, -1), 'O', space=1.35)
    for s in (1, -1): badge(c, 'Regent', .046, (s * 1.3, .70, 1.05), (s, 0, 0), 'O', shear=.3)
    fog(c, .30, .365, .048, part='Ob'); wipers(c)
def T(c): # внедорожник
    lamps(c, 'head', lambda s, F: headround(s[1]) if s[0] == 'round' else headpoly(s[1], 9 if np.ptp(s[1], 0)[0] > .6 else 2, None if np.ptp(s[1], 0)[0] > .6 else 'full', .035 if np.ptp(s[1], 0)[0] < .6 else .02)); lamps(c, 'brake', TL(4, 'gloss'), tail=True, corners=4)
    opening(c, rect(0, 1.03, .86, .185), cell=.030, part='T', dep=.05, bez='gloss', bz=.008, skip=('glass', 'lens', 'accent', 'pipe', 'head', 'brake', 'chrome'))
    for y, h in ((1.03, .062),): badge(c, 'KODAR', h, (0, y, 3.2), (0, 0, 1), 'T', space=1.3, shear=0, off=.012)
    badge(c, 'KODAR', .105, (0, 1.05, -3.2), (0, 0, -1), 'T', 'gloss', shear=0, space=1.5); fog(c, .50, .70, .055, part='Tb')
    flap(c, .92, 1.70 - .60, .22, .60, .30, 'T', 'trim'); flap(c, .95, -1.65 - .60, .22, .60, .30, 'T', 'trim'); wipers(c)
    for k in range(4): rivets(c, k, .60, 9, r=.009, part='T')
def K(c): # ретро-родстер
    z0, z1 = zone('K', .02)
    side(c, z0, z1, .27, lin(.76, .76), [(lin(.66, .62), .016, .05, .12, z0, z1), (lin(.45, .42), -.020, .12, .10, z0, z1)])
    drop(c, 'K[bu]_chrome', lambda o, d: d[0] > 1.4 and d[1] < .1); lamps(c, 'head', HL()); lamps(c, 'brake', TL(), tail=True)
    F = Frame((0, .49, 2.065), (0, 0, 1)); q = honey(.50, .18, .020, .003, .010, lambda x, y: (x / .255) ** 2 + (y / .092) ** 2 < 1); c.add('Kb_chrome', F.put(q))
    bumper(c, .375, .058, .055, 1, 'Kb', groove=0); bumper(c, .470, .058, .050, -1, 'Ku', groove=0)
    badge(c, 'LASTRA', .030, (0, .66, -2.6), (0, .2, -1), 'K', space=1.2); fog(c, .36, .30, .042, part='Kb')
    for s in (1, -1): louvres(c, (s * .80, .60, 1.02), (s, 0, 0), .15, .020, 4, .034, 'K', 'chrome', (0, 1, 0))
def H(c): # хот-род
    z0, z1 = -.80, .42
    lamps(c, 'head', lambda s, F: headround(s[1])); lamps(c, 'brake', TL(), tail=True); lamps(c, 'brake', lambda s, F: tailround(s[1], 'chrome', 0), pick=lambda o: o[2] > 0)
    badge(c, 'OUTLAW', .040, (0, .86, -2.6), (0, .3, -1), 'H'); wipers(c, ((.30, -.02),), .06)
    for s in (1, -1): louvres(c, (s * .69, .62, -.05), (s, .05, 0), .30, .024, 5, .040, 'H', 'paint1', (0, 1, 0))
def P(c): # тягач
    lamps(c, 'head', lambda s, F: headround(s[1]) if s[0] == 'round' else (headpoly(s[1], 3, 'full') if F.o[2] > 2.70 else None), pick=lambda o: True); lamps(c, 'brake', TL(4, 'gloss', True), tail=True, corners=4)
    drop(c, 'Pb_gap', lambda o, d: d[0] < 1.3 and d[2] < .1); opening(c, rect(0, .53, 1.04, .22), cell=.034, part='Pb', bez='chrome', bz=.007)
    badge(c, 'KODAR', .120, (0, 1.545, 3.4), (0, 0, 1), 'P', shear=0, space=1.5); fog(c, .84, .47, .062, part='Pb'); wipers(c, ((.80, .10), (-.02, -.72)), .16)
def F(c): # болид
    lamps(c, 'brake', TL(5, 'gloss'), tail=True, corners=4)
    for s in (1, -1): badge(c, 'NORDAL', .075, (s * 1.6, .40, -.35), (s, 0, 0), 'F', 'gloss')
def _hyper(c, name, sub=None):
    badge(c, name, .034, (0, .735, -3.0), (0, 0, -1), c.i, space=1.4)
    if sub:
        for s in (1, -1): badge(c, sub, .034, (s * 1.4, .52, .55), (s, 0, 0), c.i, 'gloss')
def C(c): _hyper(c, 'SEVERNA', 'R900')
def G(c): _hyper(c, 'SEVERNA', 'GT-31')
def L(c): _hyper(c, 'SEVERNA', 'LM24')
def A(c): _hyper(c, 'TAVRANO', 'V12')
def W(c): _hyper(c, 'MORVANE', 'W16')
def X(c): _hyper(c, 'HALDOR', '500')
def S(c): # патруль
    z0, z1 = zone('S', .02)
    side(c, z0, z1, .27, lin(.86, .85), [(lin(.775, .74), .022, .04, .12, z0, z1), (lin(.47, .43), -.024, .12, .10, z0, z1)])
    lamps(c, 'head', HL('gloss', 'low', 2)); lamps(c, 'brake', TL(2, 'gloss'), tail=True, corners=4); wipers(c)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; ids, out = a[:2]; shots = a[2] if len(a) > 2 else None; vs = a[3] if len(a) > 3 else 'abhl'; os.makedirs(out, exist_ok=True); sc = None
    for i in ids:
        t = time.time(); c = Car(i, SRC); c.hub, c.R, c.W = HB[i]; n0 = tris({k: v for k, v in c.p.items() if k[:2] == 'L0'}); (calm(c, i + '[bu]_paint1') if i in 'MDROTHPS' else None); globals()[i](c); t1 = time.time(); finish(c)
        glbio.save_npz(c.p, f'{out}/{i}.npz'); print(i, 'треугольников', n0, '->', tris({k: v for k, v in c.p.items() if k[:2] == 'L0'}), 'за', round(t1 - t), '+', round(time.time() - t1), 'с', flush=True)
        if shots:
            sc = studio.scene(False, 800, 14); P = {**c.p, **glbio.load_npz(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'wheels.npz'))}; studio.show(sc, P, i, HB); studio.shoot(sc, i, shots, vs)
