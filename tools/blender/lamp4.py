"""Лампы и мелкий ремонт машин копии cars4: python tools/blender/lamp4.py "chal demon" | all [base=папка]
Берёт готовый файл из tools/blender/out/base4 (копия из игры до этих правок: git show 165ceae:game/assets/cars/<код>.glb), строит лампы заново (lampkit.py) и кладёт в game/assets/cars. Повторный запуск ничего не накапливает.
Рисунок огня внутри ламп: game/lamps4.js, места там те же |x| и y"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from lampkit import *
DR, DK = (.10, .006, .007), (.030, .004, .005) # тёмно-красная и почти чёрная изнанка фонаря
def ring(b, R, z, w, glass=1): # «беговая дорожка» Dodge: под стеклом выпуклый световод кольцом, внутри утопленная тёмная ниша
    I = inset(R, w); b.sheet('brake', R, z, .016, .011, hole=[I]); M = inset(R, w / 2); b.tube('brake', M, z, .016, w * .4, .009, closed=1, n=7); b.wall('gloss', R, z, 0, .017, DK)
    if glass: b.sheet('lensr', R, z, .0, .011, hole=[I], lods=(0, 1)); b.wall('gloss', I, z, 0, .017, DK, out=1)
    b.trace('pt', M, w * .27); return I
def chal(b):
    b.rear = 1; bx = (.18, .86, .78, .97); R = b.outline('_(lensr|brake)', bx); z = Surf(b, '_lensr', bx, 4); b.rm('brake|lensr', (.18, .86, .8, .95, -2.6, -2.35)); b.rm('trim', (.22, .80, .845, .9, -2.6, -2.35)); ring(b, R, z, .031)
    C = inset(R, .037); b.sheet('brake', C, z, .026, .012, sx=2); b.wall('gloss', C, z, .004, .026, DR); b.light('bs', .60, .873, .17, .011, .008, .55); b.light('br', .33, .873, .075, .012, .008) # в нише: стоп снаружи, задний ход внутри
    b.rear = 0; b.rm('head', (.5, .9, .6, .82, 2.3, 2.4)); b.rm('lens', (.5, .9, .6, .82, 2.3, 2.4))
    for x, on in ((.604, 0), (.786, 1)): b.eye(x, .718, .0755, 2.377, ring=.0705, w=.004, ball=.037, depth=.030, bowl=None, fire='l' if on else '', glass=0)
def demon(b):
    b.rear = 1; bx = (.18, .86, .84, 1.0); R = b.outline('_(lensr|brake)', bx); z = Surf(b, '_lensr', bx, 4); b.rm('brake|lensr', (.18, .86, .84, 1.0, -2.6, -2.35)); b.sheet('lensr', R, z, 0, .012, lods=(0, 1)); I = ring(b, R, z, .024, 0)
    b.sheet('brake', I, z, .034, .012, sx=1.5); b.wall('gloss', I, z, .016, .034, DR); y = .919
    for v in (y - .012, y + .012): b.tube('gloss', [(.25, v), (.785, v)], z, .034, .0016, .010, flat=1, col=DR, lods=(0,)) # рёбра отражателя
    b.light('bs', .62, y, .16, .018, .008, .5); b.light('br', .33, y, .075, .018, .008)
    b.rear = 0
    for x, low in ((.606, 0), (.788, 1)):
        b.clear(x, .720, .079, 2.16, 2.32); b.eye(x, .720, .0765, 2.302, ring=.069, w=.0045, rim=.007, ball=.047 if low else .044, depth=.05, bowl='gloss' if not low else 'chrome', fire='l' if low else '', glass=low, bulge=.3 if low else -.6)
def half(P): # правая половина замкнутого очертания во всю ширину: от середины сверху вокруг до середины снизу
    P = resample(P, .004); P = P if P[:, 0].min() > 0 else np.roll(P, -int(np.argmin(np.abs(P[:, 0]) - 10 * (P[:, 1] - P[:, 1].min()))), 0); Q = P[P[:, 0] >= 0]; k = int(np.argmax(np.linalg.norm(np.diff(np.concatenate([Q, Q[:1]]), axis=0), axis=1))); return np.roll(Q, -k - 1, 0)
def chal70(b):
    b.rm('lens', (.8, 1.1, .6, .85, -2.5, -1.7), to='lensr')
    b.center(-.0038); b.rear = 1; bx = (.1, .86, .70, .87); R = b.outline('_lensr', bx); z = Surf(b, '_lensr', bx, 4); b.rm('lensr', (.1, .86, .70, .87, -2.5, -2.3)); b.sheet('lensr', R, z, 0, .014, lods=(0, 1)); I = inset(R, .003)
    b.sheet('brake', I, z, lambda X: .024 + .005 * np.abs(np.sin(X[:, 0] * np.pi / .024)), .015, sx=.42); b.wall('gloss', I, z, .001, .03, DR)
    for x in (.383, .594): b.tube('gloss', [(x, .742), (x, .814)], z, .024, .0035, .014, flat=1, col=DR)
    for x, w in ((.280, .092), (.489, .092), (.690, .083)): b.light('bt', x, .778, w, .027, .008)
    b.light('br', 0, .78, .14, .024, .006, .8); b.opt['rs'] = 'lens'; b.opt['warm'] = 1
    b.rear = 0; b.rm('lensr', (.55, .85, .36, .47, 2.2, 2.5), to='lenso'); b.rm('lensr', (.85, 1.1, .4, .7, 1.4, 2.5), to='lenso')
    for x, zz, q in ((.619, 2.322, .0755), (.7965, 2.338, .077)): b.clear(x, .652, .0785, 2.2, 2.36); b.eye(x, .652, q, zz, ball=.017, depth=.055, bowl='head', flut=.02, dome=.014, bulge=.8, rim=.0045, fire='l', low=1.1, glow=.34)
def charger(b):
    b.tuck('u_(trim|gloss)', (0, .72, .68, .825, -2.78, -2.45), rear=1) # подкладка крышки вылезала рваной чертой справа
    b.wheel('demon', r=1.18, dx=.0); b.light_ao('t?_paint1', (.2, .62, .82, .96, -2.8, -2.55), side=-1); b.rm('sp0_rim', (0, 9, -9, 9, -9, 9)) if 0 else None
    for l in '012': b.P.pop(f'L{l}_Zsp0_rim', None)
    b.fit_rim('0'); b.fit_rim('1')
    b.center(.0010, .0037); b.clear_tyre(); b.rear = 1; b.mir = 0; bx = (-.95, .95, .86, 1.18); R = b.outline('[t_]?_?(lensr|brake)', bx); z = Surf(b, '[t_]?_?lensr', bx, 6, even=1, tol=.012); I = inset(R, .003)
    b.rm('[t]?_(brake|lensr)', (0, .95, .88, 1.16, -2.8, -2.35)); b.rm('trim', (0, .95, .88, 1.16, -2.8, -2.38), near=lambda c: inside(np.concatenate([I]), np.stack([c[:, 0], c[:, 1]], 1)))
    b.sheet('lensr', R, z, 0, .018, lods=(0, 1)); b.sheet('brake', I, z, .030, .018, sx=1.4); b.wall('gloss', I, z, .001, .031, DK, step=.014); M = inset(R, .014, .004); b.tube('brake', M, z, .012, .0075, .008, closed=1, n=5, step=.012)
    b.tube('gloss', M, z, .030, .0100, .018, closed=1, flat=1, col=DK, step=.014, lods=(0, 1)); b.trace('pt', half(M), .0078, closed=0, eps=.004); b.mir = 1
    for y0, y1 in ((.985, 1.045), (.945, 1.0)): b.tube('gloss', [(.655, y0), (.83, y0 - .004)], z, .029, .0014, .012, flat=1, col=DR, lods=(0,))
    b.light('bs', .735, 1.005, .080, .022, .010, .7); b.light('br', .52, .965, .055, .013, .008)
    b.rm('trim', (.25, .60, .85, .945, -2.70, -2.645), side=-1); b.rear = 0; zf = Surf(b, 'b_lens', (.5, .95, .73, .93), 3, rear=0); b.rm('b?_trim', (.5, .95, .74, .92, 1.9, 2.4), rgb=(1, .01, .01), tol=.1); b.rm('head', (.5, .95, .74, .92, 1.9, 2.4))
    D = resample([(.583, .884), (.70, .898), (.845, .911), (.872, .908), (.900, .885), (.915, .855), (.902, .828), (.875, .812), (.80, .795), (.68, .779), (.565, .766)], .012, 0); b.tube('head', D, zf, .016, .0055, .006, n=5); b.trace('pd', D, .0052, closed=0, eps=.003)
    b.rm('b?_trim', (.545, .93, .755, .915, 2.0, 2.32), to='gloss', col=(.022, .022, .024))
    for x, k in ((.643, .5), (.816, .75)):
        g = [float(zf([[x + u, .836]])[0]) for u in (-.04, .04)]; b.clear(x, .836, .052, 1.95, 2.35, mats='(trim|gloss|head|chrome)'); b.eye(x, .836, .051, Flat(min(g[1] + .012, sum(g) / 2) - .022, (g[1] - g[0]) / .08 * k, 0, (x, .836)), ball=.036, depth=.020, bowl='gloss', rim=.004, glass=0, fire='l')
def stang(b):
    b.rm('trim', (.86, .95, .46, .60, -2.15, -1.91), to='paint1'); b.rm('lens', (.88, .95, .42, .47, -2.15, -1.92), to='lensr')
    b.rear = 1; bars = [([(.692, .937), (.745, .935), (.775, .915), (.793, .885), (.797, .85), (.790, .82), (.775, .80), (.75, .779), (.687, .777), (.683, .781), (.70, .815), (.705, .86), (.703, .90)], [(.712, .922), (.752, .919), (.782, .875), (.778, .820), (.745, .791), (.702, .789)]),
        ([(.583, .946), (.625, .943), (.66, .93), (.688, .905), (.697, .88), (.697, .845), (.690, .815), (.67, .795), (.64, .778), (.579, .776), (.573, .782), (.59, .815), (.595, .86), (.595, .90)], [(.604, .931), (.650, .919), (.683, .875), (.677, .820), (.640, .791), (.592, .789)]),
        ([(.48, .954), (.522, .951), (.555, .93), (.583, .90), (.591, .88), (.589, .85), (.583, .81), (.565, .797), (.53, .778), (.474, .776), (.467, .782), (.485, .815), (.488, .85), (.490, .915)], [(.500, .939), (.545, .920), (.577, .875), (.570, .820), (.532, .791), (.486, .789)])]
    zs = [Surf(b, '_(lens|lensr)', (min(q[0] for q in O), max(q[0] for q in O), .775, .955), 3, poly=O, tol=.006) for O, _ in bars]; b.rm('lens|lensr|brake', (.45, .85, .76, .97, -2.5, -2.1)); b.rm('chrome', (.45, .85, .775, .955, -2.5, -2.19))
    for (O, D), z in zip(bars, zs):
        O = round_(O, .006, 4); I = inset(O, .003); z = (lambda f: lambda X: f(X) - .004)(z); b.sheet('lensr', O, z, -.001, .013, lods=(0, 1)); b.wall('lensr', O, z, -.001, .020, out=1, lods=(0,)); b.wall('gloss', O, z, .006, .055, DK, out=1); b.sheet('brake', I, z, lambda X: .017 + .004 * np.abs(np.sin(X[:, 1] * np.pi / .013)), .0125, sx=2, sy=.5); b.wall('gloss', I, z, .001, .022, DR)
        b.tube('brake', D, z, .012, .0052, .007, n=5); b.trace('pt', D, .0055, closed=0, eps=.003); x = D[2][0]; b.light('ls', x - .040, .902, x - .034, .862, .0125, .6); b.light('ls', x - .034, .862, x - .050, .815, .0125, .6)
    b.rm('u_lens', (0, .15, .31, .38, -2.6, -2.3), to='brake', pan='u'); b.light('br', 0, .348, .135, .019, .008)
    b.rear = 0; b.rm('head', (.5, .9, .6, .8, 2, 2.4)); b.eye(.768, .704, .044, Flat(2.140, -.45, -.3, (.768, .704)), ball=.036, depth=.018, bowl='gloss', rim=0, glass=0, fire='l'); zf = Surf(b, 'b?_lens', (.6, .73, .655, .735), 3, rear=0)
    for a, c in (((.612, .712), (.668, .662)), ((.640, .722), (.697, .667)), ((.668, .729), (.722, .674))): b.tube('head', [a, c], zf, -.001, .0045, .004, n=5); b.light('ld', *a, *c, .0045)
def hoon(b):
    b.rm('[a-z]?_(trim|gloss|metal)', (.36, .46, .70, .86, 1.98, 2.12), by='piece', side=-1) # лишняя табличка на капоте, только справа
    b.rm('_(glass|lens|carbon)', (.3, 1.3, .2, 1.3, -2.6, 2.6), by='piece', n=(1, 2), size=.045); b.rm('_trim', (.72, 1.1, .48, .84, 1.0, 2.0), by='piece', n=(1, 5)) # клочки картинок болтов и ремней
    b.nudge('_trim', (.70, .83, .785, .812, 1.3, 1.8), (0, -.022, 0)); b.nudge('_trim', (.87, .97, .555, .69, 1.72, 1.89), (-.035, 0, 0))
    for sd in (1, -1): b.patch_top('', (.70, .84, 1.36, 1.80), step=.004, sd=sd); b.close_side('_paint1', (1.78, 1.92, .53, .66), sd); b.close_side('_paint1', (1.90, 2.12, .52, .70), sd) # потерянные грани крыла: видно было чёрный подкрылок
    b.rm('_(gloss|inner|trim|chrome)', (.84, .94, .735, .83, -.72, -.49), by='piece') # смятая ручка двери: новая, штанга с кнопкой
    b.pipe('gloss', [(.860, .772, -.655), (.872, .772, -.655), (.874, .772, -.655)], [(.021, .021), (.021, .021), (.017, .017)], n=20); b.pipe('gloss', [(.870, .772, -.655), (.897, .773, -.655), (.899, .773, -.655)], [(.014, .014), (.0135, .0135), (.011, .011)], n=16); b.pipe('chrome', [(.897, .773, -.655), (.904, .773, -.655), (.9055, .773, -.655)], [(.009, .009), (.009, .009), (.007, .007)], n=14, lods=(0,)); b.pipe('gloss', [(.862, .772, -.497), (.872, .772, -.500), (.884, .773, -.512), (.892, .774, -.535), (.895, .775, -.570), (.895, .775, -.610), (.893, .774, -.655)], [(.011, .011), (.0105, .009), (.0095, .0065), (.009, .0055), (.0095, .0055), (.0105, .006), (.012, .007)], n=12)
    b.rear = 1; b.rm('glass', (.55, .8, .54, .72, -2.5, -2.38), to='lensr'); b.opt['warm'] = 1
    b.rear = 0; b.rm('head', (.6, .9, .5, .75, 1.9, 2.1)); b.rm('glass', (.6, .9, .5, .75, 1.9, 2.15), to='lens'); b.eye(.747, .638, .083, 2.052, ball=.020, depth=.06, bowl='head', flut=.02, bulge=.8, glass=0, fire='l', glow=.34)
def tail_round(b, x, y, R, z, core='t', col=DR): # круглый фонарь: выпуклое красное стекло, ступенчатый отражатель, лампа в середине
    zf = Flat(z); b.bowl('gloss', x, y, [R + .006, R + .006, R + .002, R - .001], [.02, -.004, -.006, .002], zf, (.014, .014, .016), n=48, lods=(0, 1)); b.bowl('brake', x, y, [R, R * .97, R * .70, R * .68, R * .42, R * .40], [.004, .014, .020, .013, .018, .008], zf, n=44, lods=(0, 1)); b.ball('brake', x, y, R * .40, zf, .008, .010, n=30, m=4, lods=(0, 1)); b.ball('lensr', x, y, R, zf, .002, .012, n=44, m=4, lods=(0, 1)); b.sheet('brake', circ(x, y, R, 14), zf, 0, lods=(2,), step=.02)
    b.light('rt', x, y, R * .69, R * .22); b.light('o' + core, x, y, R * .36)
def camaro(b):
    for l in b.lods: # вместо кусков капота слева и справа стояли плоские листы, торчащие вперёд над решёткой: убраны, дыры заделаны по форме капота
        n = f'L{l}_Zb_paint1'; q = b.P.get(n)
        if q is None: continue
        pc = cario.pieces(q, 1e-3); m = cario.mid(q); on = [u for u in range(pc.max() + 1) if .33 < abs(m[pc == u][:, 0].mean()) < .62 and m[pc == u][:, 1].min() > .60 and m[pc == u][:, 2].mean() > 1.8]; hit = np.isin(pc, on); good = hit & (m[:, 0] < 0)
        if hit.any(): g = cario.sub(q, good) if good.any() else None; cario.move(b.P, n, hit, None); b.log.append(f'полоса капота L{l}: кусков {len(on)}, граней {int(hit.sum())}')
    b.patch_top('h', (.38, .545, 1.86, 2.135)); b.patch_top('', (.392, .462, 2.150, 2.298)); b.patch_top('', (.495, .535, 2.195, 2.24))
    b.tuck('t_(gloss|trim)', (0, .85, .68, .88, -2.6, -1.9), rear=1)
    b.rear = 1; b.opt['warm'] = 1
    for x, y, c in ((.7115, .596, 't'), (.5055, .597, 'r')): b.clear(x, y, .0735, -2.42, -2.28, mats='(brake|lensr|chrome|gloss|metal|trim)'); tail_round(b, x, y, .069, -2.333, c)
    b.rear = 0; b.clear(.776, .571, .094, 2.15, 2.31); b.clear(.551, .540, .060, 2.15, 2.31); b.eye(.776, .571, .096, 2.262, ball=.021, depth=.06, bowl='head', flut=.015, bulge=.8, dome=.014, fire='l', glow=.34); b.eye(.551, .540, .063, 2.258, ball=.016, depth=.035, bowl='chrome', bulge=.8, dome=.010, fire='c', low=1.6)
def camls(b):
    b.rm('b_carbon', (.3, .8, .08, .27, 2.2, 2.6)); b.letters(); b.wheel('gt3', dx=-.03)
    b.rm('_(gloss|trim|glass|chrome|inner)', (.80, 1.10, .85, 1.15, .2, .65), by='piece'); b.graft('stang', 'mn', (-.010, -.035, .045), to={'paint1': 'gloss'}) # зеркала были смяты в клочья
    b.rm('_inner', (.66, .98, .455, .66, 1.98, 2.23), by='piece'); b.rm('b_trim', (.80, .90, .59, .75, 2.0, 2.15), by='piece') # тёмные лохмотья между крылышками бампера и у угла фары
    for sd in (1, -1): b.close_side('_gloss', (-1.62, -1.30, .757, .84), sd)
    b.smooth('_gloss', (.75, 1.3, .15, 1.06, -2.3, 2.3)); b.under_side('[a-z]?_(paint1|inner)', (0, 2, .15, 1.0, -2.3, 2.3), by='gloss')
    b.lathe('0', 'gloss', [(.1000, .0400), (.1110, .0385), (.1130, .034), (.1133, 0)], n=32); b.lathe('1', 'gloss', [(.1000, .0400), (.1110, .0385), (.1130, .034), (.1133, 0)], n=32)
    b.rear = 1; bx = (.25, .9, .84, 1.02); R = b.outline('_(lensr|brake)', bx); z = Surf(b, '_lensr', bx, 5); I = inset(R, .003); b.rm('brake|lensr', (.25, .9, .84, 1.02, -2.5, -2.1)); b.rm('trim|gloss', (.25, .9, .85, 1.01, -2.45, -2.1), near=lambda c: inside(I, np.abs(c[:, :2])))
    b.sheet('lensr', R, z, 0, .014, lods=(0, 1)); b.sheet('brake', I, z, .034, .014, sx=1.4); b.wall('gloss', I, z, .001, .035, DK, step=.012)
    for D in ([(.795, .962), (.770, .915), (.755, .905), (.61, .905)], [(.590, .958), (.565, .915), (.550, .905), (.362, .905)]): D = round_(D, [0, .02, .02, 0])[::1]; b.tube('brake', D, z, .018, .010, .011, n=6); b.tube('gloss', D, z, .034, .0125, .016, flat=1, col=DK); b.trace('pt', D, .0095, closed=0, eps=.002)
    for x, w in ((.70, .075), (.47, .085)): b.tube('gloss', [(x - w, .945), (x + w, .945)], z, .034, .0014, .012, flat=1, col=DR, lods=(0,))
    b.light('bs', .685, .945, .055, .012, .006, .6); b.light('br', .455, .940, .075, .012, .006)
    b.light('ol', .718, .705, .032); b.trace('pd', [(.842, .737), (.818, .680), (.795, .657), (.72, .640), (.655, .636), (.60, .652), (.535, .655)], .0095, closed=0)
def capri(b):
    b.rear = 1; x0, x1, y0, y1 = .307, .729, .505, .645; R = rr(x0, x1, y0, y1, .006); z = Flat(-2.117); b.rm('brake|signal|texe|tex|gloss|trim', (.29, .74, .49, .66, -2.14, -2.09)); h = (y1 - y0) / 3
    for e, xa, xb in (('brake', x0, .5935), ('signal', .5945, x1)): b.sheet(e, rr(xa, xb, y0, y1, .003), z, lambda X: -.0045 * np.abs(np.sin((X[:, 1] - y0) / h * np.pi)) ** .6 + .004, .012, sx=2.4, sy=.45) # поворотник отдельной деталью: на торможении не краснеет
    b.wall('gloss', R, z, -.004, .03, (.02, .02, .022), out=1); b.sheet('lens', R, z, -.007, .03, lods=(0,)); b.wall('lens', R, z, -.007, .004, out=1, lods=(0,)); b.opt['warm'] = 1
    for q in range(3): y = y0 + h * (q + .5); b.light('bt', .497, y, .092, h * .44, .006); b.light('br', .356, y, .044, h * .44, .006) if q else b.light('bt', .356, y, .044, h * .44, .006)
    b.rear = 0; b.clear(.684, .389, .0775, 2.18, 2.30, mats='(head|lens)'); b.eye(.684, .389, .0765, 2.262, ball=.018, depth=.05, bowl='head', flut=.015, bulge=.8, dome=.016, fire='l', glow=.34, rim=.004)
def gt3(b):
    b.rear = 1; bx = (.42, .92, .70, .84); R = b.outline('_lensr', bx); z = Surf(b, '_lensr', bx, 5); I = inset(R, .003); b.rm('brake|lensr|lens', (.42, .92, .70, .84, -2.4, -1.7)); b.rm('trim|chrome', (.42, .92, .70, .84, -2.4, -1.7), near=lambda c: inside(I, np.abs(c[:, :2])))
    b.sheet('lensr', R, z, 0, .013, lods=(0, 1)); b.sheet('brake', I, z, .032, .013, sx=1.4); b.wall('gloss', I, z, .001, .033, DK, step=.010)
    D = inset(R, .0125, .004); D = np.roll(D, -int(np.argmax(D[:, 0])), 0); b.tube('brake', D, z, .012, .0050, .006, closed=1, n=5, step=.010); b.tube('gloss', D, z, .031, .0068, .019, closed=1, flat=1, col=DK, step=.012); b.trace('pt', D, .0055, eps=.0035)
    for x, y in ((.532, .790), (.532, .7655), (.594, .788), (.594, .7635)): q = rr(x - .024, x + .024, y - .0095, y + .0095, .004); b.sheet('brake', q, z, .017, .010); b.wall('gloss', q, z, .017, .032, DK, out=1, lods=(0,)); b.light('bs', x, y, .023, .009, .004) # четыре точки стоп-сигнала
    b.light('ba', .800, .766, .028, .008, .004); b.light('br', .690, .772, .045, .010, .005)
    b.rear = 0; b.rm('head', (.4, .9, .4, .85, 1.8, 2.3)); b.eye(.732, .752, .047, Flat(1.836, -.3, -.6, (.732, .752)), ball=.040, depth=.014, bowl='gloss', rim=.004, glass=0, fire='l'); zf = Surf(b, 'b_lens', (.45, .87, .43, .55), 3, rear=0)
    D = [(.500, .4785), (.60, .4855), (.70, .4905), (.775, .4925)]; b.tube('head', D, zf, .007, .0055, .005, n=5); b.trace('pd', D, .0052, closed=0)
def rib(z, d, a, h, ax=1): return lambda X: d + a * np.abs(np.sin(X[:, ax] * np.pi / h)) # рёбра рассеивателя
def p930(b):
    b.wheel('gt3', r=.9, dx=-.03, keep=1)
    b.opt['warm'] = 1; b.rear = 1; bx = (0, .76, .505, .602); z = Surf(b, '_lensr', bx, 6, even=1, tol=.006); b.rm('lensr|brake|lens|chrome', (0, .757, .508, .600, -2.12, -1.70)); b.rm('trim', (.385, .475, .516, .594, -2.075, -1.99)); b.rm('trim', (.572, .625, .518, .592, -2.04, -1.96))
    y0, y1 = .5185, .5925; S = [('lenso', 'signal', .622, .742, .010), ('lens', 'brake', .575, .619, .003), ('lensr', 'brake', .490, .572, .004)] # поворот, задний ход, габарит и стоп
    for m, e, x0, x1, r in S:
        q = rr(x0, x1, y0, y1, [.003, r, r, .003]); b.sheet(m, q, z, 0, .012, lods=(0, 1)); b.wall(m, q, z, 0, .012, out=1, lods=(0,)); b.wall('gloss', q, z, .002, .030, DK, out=1); b.sheet(e, inset(q, .001), z, rib(z, .013, .004, .0105), .009, sx=2.6, sy=.45)
    q = rr(.390, .470, y0, y1, .004); b.sheet('lensr', q, z, 0, .012, lods=(0, 1)); b.sheet('brake', inset(q, .001), z, rib(z, .012, .004, .0105), .009, sx=2.6, sy=.45); b.wall('gloss', q, z, .000, .020, DK, out=1) # противотуманный
    b.mir = 0; q = rr(-.383, .383, y0, y1, .004); b.sheet('lensr', q, z, 0, .014, sx=2.2, lods=(0, 1)); b.sheet('gloss', inset(q, .001), z, rib(z, .008, .004, .0105), .010, sx=5, sy=.45, col=(.16, .010, .012)); b.wall('gloss', q, z, 0, .018, DK, out=1); b.mir = 1 # отражатель по всей ширине
    b.light('bt', .531, .5555, .037, .033, .006); b.light('br', .597, .5555, .018, .033, .005); b.light('bs', .430, .5555, .036, .033, .006, .75)
    b.rear = 0; b.rm('b_tex', (0, 1, .48, .51, 1.8, 2.4)); b.rm('head', (.5, .9, .55, .78, 1.8, 2.0)); b.eye(.668, .660, .088, 1.905, ball=.018, depth=.05, bowl='head', flut=.015, bulge=.8, glass=0, fire='l', glow=.34)
def rwb(b):
    b.fit_rim('0'); b.rm('_trim', (.75, .82, .79, .86, .27, .40), by='piece', side=-1); b.mirror_copy('m', 'n', ('_trim', (.75, .82, .79, .86, .3, .55))) # вместе с уплотнителем ножки
    b.rm('t_(trim|gloss)', (.23, .72, .60, .93, -2.12, -1.50), by='piece', size=.40); b.rm('t_(trim|gloss)', (.38, .75, .60, .885, -2.13, -1.50)) # подкладка под хвостом рваная: вместо неё ровная юбка
    b.tuck('t_(gloss|trim)', (0, .72, .74, .95, -2.4, -1.75), rear=1); b.skirt([(.470, -2.012), (.502, -1.990), (.528, -1.945), (.545, -1.85), (.545, -1.75), (.530, -1.66), (.500, -1.60), (.46, -1.56)], '_paint1', 't_paint1')
    b.rear = 1; b.opt['warm'] = 1; bx = (0, .775, .545, .650); R = b.outline('_(lens|lensr)', (.485, .775, .545, .650)); z = Surf(b, '_(lens|lensr)', bx, 6, even=1, tol=.006); b.rm('lensr|brake|lens|chrome', (0, .775, .545, .652, -2.2, -1.80))
    y0, y1 = .554, .6435; xm = float(R[:, 0].max()) - .002; A = np.array([p for p in resample(R, .004) if p[0] > .628]); A = A[np.argsort(np.arctan2(A[:, 1] - .6, A[:, 0] - .63))]; A = np.clip(A, [0, y0], [9, y1]); A = np.concatenate([[(.627, y0)], A, [(.627, y1)]])
    for m, e, q in (('lenso', 'signal', A), ('lensr', 'brake', rr(.487, .622, y0, y1, .004))):
        b.sheet(m, q, z, 0, .012, lods=(0, 1)); b.wall(m, q, z, 0, .010, out=1, lods=(0,)); b.wall('gloss', q, z, .002, .030, DK, out=1); b.sheet(e, inset(q, .002), z, rib(z, .013, .004, .0112), .009, sx=2.6, sy=.45)
    b.mir = 0; q = rr(-.480, .480, y0, y1, .004); W = rr(.352, .458, .576, .618, .004); H = [W, W * [-1, 1]]; b.sheet('lensr', q, z, 0, .014, sx=2.2, lods=(0, 1), hole=H); b.sheet('gloss', inset(q, .001), z, rib(z, .008, .004, .0112), .010, sx=5, sy=.45, col=(.16, .010, .012), hole=H); b.wall('gloss', q, z, 0, .018, DK, out=1); b.mir = 1
    b.sheet('lens', W, z, -.001, .012, lods=(0, 1)); b.wall('gloss', W, z, -.001, .016, DK); b.sheet('brake', W, z, rib(z, .012, .003, .010, 0), .010, sx=.5, sy=2)
    b.light('bt', .5545, .599, .062, .040, .006); b.light('br', .405, .597, .049, .019, .004)
    b.rear = 0; b.rm('head', (.4, .9, .5, .78, 1.7, 1.95)); b.eye(.609, .668, .042, Flat(1.805, 0, -.5, (.609, .668)), ball=.034, depth=.012, bowl='gloss', rim=.004, glass=0, fire='l')
def delor(b):
    b.opt['warm'] = 1; b.opt['rs'] = 'lens'; b.rear = 1
    for x, w in ((.560, .040), (.468, .045), (.369, .040)): b.light('bt', x, .770, w, .029, .006, .62); b.light('bt', x, .841, w, .032, .006, .62); b.light('bt', x, .902, w, .021, .006, .62)
    b.light('br', .290, .832, .036, .092, .006)
    b.rear = 0
    for x0, x1 in ((.383, .551), (.562, .735)): # прямоугольная фара-лампа: хромированная рамка, рифлёный отражатель, выпуклое место лампы
        q = rr(x0 + .003, x1 - .003, .653, .754, .008); I = inset(q, .006); cx, cy = (x0 + x1) / 2, .7035; zf = Flat(2.106 if x0 < .5 else 2.102)
        b.sheet('chrome', q, zf, -.001, .02, hole=[I], lods=(0, 1), col=(.5, .5, .52)); b.sheet('head', I, zf, lambda X, cx=cx, dd=(.0125 if x0 < .5 else .0072): dd - (dd - .002) * np.clip(((X[:, 0] - cx) / .085) ** 2 * .7 + ((X[:, 1] - cy) / .052) ** 2 * .7, 0, 1) + .0008 * np.sin(X[:, 0] * 2 * np.pi / .011), .009, sx=.42, sy=1.6)
        b.light('bl', cx, cy, .074, .042, .012, .30); b.light('ol', cx, cy, .019, .9)
    b.light('bc', .513, .5675, .061, .024, .003, 1.6)
def afsona(b):
    
    for w in '01':
        for l in '01': # бочка обода была смята и рвалась белыми клочками: точёная заново, спицы прежние
            n = f'L{l}_Zsp{w}_rim'; q = b.P.get(n)
            if q is not None: pc = cario.pieces(q); r = np.hypot(tris(q)[..., 1], tris(q)[..., 2]).min(1); bad = np.array([r[pc == u].min() > .27 for u in range(pc.max() + 1)]); cario.move(b.P, n, bad[pc], None)
        b.lathe(w, 'rim', [(.128, .3035), (.137, .3075), (.139, .3172)]); b.lathe(w, 'gloss', [(-.135, .3150), (.100, .3010), (.128, .3035)], (.02, .02, .022))
    b.rm('head', (0, .12, .2, .6, 1.5, 2.8), to='chrome')
    b.wheel('gt3', r=1.09, dx=-.07)
    b.rear = 0; O = [(.655, .5665), (.70, .5595), (.80, .582), (.875, .602), (.894, .609), (.9035, .652), (.898, .655), (.85, .640), (.75, .606), (.70, .590), (.67, .582)]; zf = Surf(b, '_(lens|head)', (.64, .91, .555, .66), 3, rear=0); q = round_(O, .004, 3)
    b.sheet('gloss', q, zf, lambda X: np.full(len(X), .034), .014, col=(.012, .012, .014), lods=(0, 1, 2)); b.wall('gloss', q, zf, .003, .036, (.02, .02, .022), lods=(0, 1, 2)) # корпус фары: раньше сквозь стекло было видно колесо
    for x, y in ((.772, .5955), (.737, .5855)): b.bowl('gloss', x, y, [.0125, .0125, .0105], [.034, .016, .018], zf, (.05, .05, .055), n=28, lods=(0,)); b.ball('head', x, y, .0105, zf, .020, .005, n=24, m=4, lods=(0, 1)); b.light('ol', x, y, .0102)
    b.trace('pd', [(.690, .5655), (.80, .590), (.868, .6085)], .0065, closed=0); b.light('bd', .8815, .6275, .0135, .020, .003, .8)
    b.rear = 1; b.trace('pt', [(0, .8605), (.735, .8605), (.808, .8545)], .0045, closed=0); b.light('lt', .776, .834, .752, .808, .011, .55); b.light('lt', .742, .791, .720, .772, .011, .55); b.light('ls', .776, .834, .752, .808, .012); b.light('ls', .742, .791, .720, .772, .012); b.light('bs', 0, .46, .006, .05, .003); b.light('br', 0, .695, .05, .006, .003)
DOOR = dict(chal=(-.84, .98), chal70=(-.84, .94), camls=(-.84, .98), delor=(-.72, .72), afsona=(-.62, .92, .22)) # где не было обивки двери: вдоль машины от и до
def marks(b, i): # чужие знаки марок на кузове: вместо них свои (FIRELAP или ничейный значок)
    if i in DOOR: b.door(*DOOR[i])
    if i == 'camls': [b.bits(f'L{l}_Zsp1_rim', .295, .2) for l in '012']; b.smooth('sp[01]_(rim|trim)', ang=42)
    if i == 'p930': [b.bits(f'L{l}_Zsp{w}_gloss', .215, .3) for l in '012' for w in '01']; b.lathe('0', 'rim', [(.088, .2225), (.0935, .2248), (.0955, .2268), (.1000, .2282)], n=72); b.lathe('1', 'rim', [(.094, .2225), (.0995, .2248), (.1015, .2264), (.1060, .2282)], n=72) # чёрные чёрточки по кромке обода
    if i == 'capri': b.lathe('1', 'rim', [(-.012, .1842), (.0685, .1842)], n=72) # внутренняя стенка заднего обода была через грань
    if i == 'camaro':
        b.smooth('_paint1', (.8, 1.1, .45, .9, .85, 1.95), 60)
        for l in '012':
            for k in ('sp0_chrome', 'sp0_trim', 'sp1_chrome', 'sp1_trim', 'dc0_disc', 'dc1_disc'): b.cap(f'L{l}_Z{k}', .040, .05 if '0' in k else .008)
        b.lathe('0', 'gloss', [(.0625, .036), (.066, .030), (.067, 0)], n=32); b.lathe('1', 'gloss', [(.0100, .0355), (.0140, .030), (.0150, 0)], n=32)
    if i == 'stang': b.rm('b_trim', (0, .18, .245, .265, 2.46, 2.53), by='piece', size=.1); b.rm('_gloss', (0, .28, .838, .89, -2.41, -2.34), by='piece', size=.2); b.rear = 1; b.sign('FIRELAP', 0, .864, .036, Surf(b, '_(gloss|paint1|paint2|trim)', (0, .30, .835, .895), 3, even=1), 'chrome', up=.005, gap=.34, w=1.15)
    if i == 'hoon': b.rm('h_gloss', (0, .11, .61, .69, 2.15, 2.19), by='piece'); b.rear = 0; b.badge(0, .652, .036, Flat(2.176), up=.006)
    if i == 'chal70':
        b.smooth('_paint1', (.9, 1.1, .5, .74, .7, 1.45))
        b.rm('t_(chrome|brake|trim)', (.46, .66, .900, .925, -2.44, -2.39), by='piece', side=-1, size=.09); z = Surf(b, '_trim', (0, .165, .535, .667), 1, even=1); b.rm('_trim', (0, .17, .53, .67, -2.50, -2.45), by='piece'); b.rear = 1; b.plate(0, .601, .318, .128, z, up=.0, back=.012)
        b.rm('h_chrome', (0, .18, .805, .835, 2.37, 2.43), by='piece'); b.rm('_chrome', (0, .11, .762, .797, -2.45, -2.42), by='piece'); b.rm('_(chrome|trim)', (.13, .46, .59, .68, 2.27, 2.30), by='piece', side=1, size=.12); b.rm('_(chrome|trim)', (.93, 1.0, .62, .785, .88, 1.10), by='piece', size=.08)
        b.rear = 0; b.sign('FIRELAP', 0, .819, .0125, Surf(b, 'h_paint1', (0, .24, .800, .835), 2, rear=0, even=1), 'chrome', up=.004, gap=1.9, slant=0, pan='h'); b.rear = 1; b.sign('FIRELAP', 0, .7805, .017, Surf(b, '_(lens|gloss)', (0, .12, .765, .797), 2, even=1), 'chrome', up=.003, gap=.7, slant=0)
    if i == 'charger':
        b.rm('_trim', (.95, 1.0, .83, .895, .90, 1.10), by='piece', size=.2); b.rm('_trim', (.27, .60, .81, .94, -2.66, -2.55), by='piece', size=.35, side=-1); b.rm('u_trim', (0, .20, .575, .76, -2.765, -2.70), by='piece', size=.30)
        b.rear = 1; b.plate(0, .665, .312, .156, Surf(b, 'u_paint1', (0, .17, .585, .745), 3, even=1), 'u')
    if i == 'rwb':
        b.rear = 1; b.inlay('t_paint1', 't_trim', (-.345, .345, .735, .845), pan='t'); b.rm('t_trim', (0, .32, .72, .86, -2.07, -1.995)); b.rm('h_(gloss|tex)', (0, .04, .62, .67, 1.82, 1.92), by='piece'); b.rm('_paint1', (0, .04, .62, .67, 1.82, 1.92), by='piece', size=.1)
        b.rear = 1; b.sign('FIRELAP', 0, .790, .070, Surf(b, 't_paint1', (0, .34, .745, .84), 4, even=1), 'trim', up=.002, gap=.26, col=(.02, .02, .02))
        b.rear = 0; b.badge(0, .646, .030, Surf(b, '[a-z]?_paint1', (0, .08, .61, .685), 3, rear=0, even=1), sq=.45)
    if i == 'gt3': b.rm('h_chrome', (0, .04, .66, .71, 2.04, 2.14), by='piece'); b.rear = 0; b.badge(0, .688, .029, Surf(b, 'h_paint1', (0, .08, .66, .72), 3, rear=0, even=1), pan='h', sq=.45)
    if i == 'p930':
        b.close_side('_paint1', (-.60, -.53, .645, .680), -1, end=1); b.rm('h_(tex|trim)', (0, .04, .54, .585, 1.95, 2.04), by='piece'); b.rear = 0; b.badge(0, .564, .027, Surf(b, 'h_paint1', (0, .08, .53, .60), 3, rear=0, even=1), pan='h', sq=.48)
        zf, zr = Surf(b, 'b_trim', (0, .235, .20, .325), 2, rear=0, even=1), Surf(b, 'u_trim', (0, .235, .36, .487), 2, even=1) # на рамках номера стояла марка, а сама пластина была рваная
        b.rm('b_(trim|tex)', (0, .25, .185, .34, 2.115, 2.18), by='piece', size=.5); b.rm('u_(trim|tex)', (0, .25, .345, .50, -2.17, -2.14), by='piece', size=.5); b.plate(0, .262, .488, .138, zf, 'b', up=.001, back=.045); b.rear = 1; b.plate(0, .423, .488, .138, zr, 'u', up=.001, back=.03)
    if i == 'delor': b.rm('_chrome', (0, .08, .685, .73, 2.13, 2.17), by='piece'); b.rear = 0; b.mir = 0; O = rr(-.088, .088, .690, .727, .004); b.sheet('gloss', O, Flat(2.150), 0, .02, (.012, .012, .014), lods=(0, 1)); b.wall('gloss', O, Flat(2.150), 0, .02, (.012, .012, .014), out=1); b.mir = 1; b.sign('FIRELAP', 0, .7085, .020, Flat(2.150), 'chrome', up=.003, gap=.25)
DO = {k: v for k, v in globals().items() if k in 'chal chal70 demon charger stang hoon camaro camls capri gt3 p930 rwb delor afsona'.split()}
if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if '=' not in x]; ids = list(DO) if a == ['all'] else ' '.join(a).split()
    for i in ids: b = Build(i); DO[i](b); marks(b, i); b.done()
