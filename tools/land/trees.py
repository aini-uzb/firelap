"""Деревья новых карт: пинии, кипарисы, оливы, пальмы для берега; юкки, кактусы, акации, сухие деревья для каньона.
  python -P tools/land/trees.py            сетки в game/assets/trees_<карта>.bin и .json, листья и кора рядом
  дальше картинки издалека: check/treeimp.js (--out=ti --args="sea") и python -P tools/land/trees.py imp sea
Всё считается формулами, чужих файлов не нужно (берутся только листья и кора, которые уже есть в игре)."""
import sys, os, json, base64, re
import numpy as np, cv2
from PIL import Image
sys.stdout.reconfigure(encoding='utf8')
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
AS = ROOT + '/game/assets/'
nz = lambda v: v / (np.linalg.norm(v) + 1e-9)
V = lambda *a: np.array(a, float)


class Mesh:
    def __init__(s):
        s.P, s.N, s.U, s.I, s.n = [], [], [], [], 0

    def add(s, P, N, U, I):
        s.P.append(np.asarray(P, float)); s.N.append(np.asarray(N, float)); s.U.append(np.asarray(U, float)); s.I.append(np.asarray(I, int) + s.n)
        s.n += len(P)

    def tube(s, pts, rad, k=8, uv=(1., .35), rib=0, cap=0):
        """труба по точкам; rib: рёбра кактуса"""
        pts = np.asarray(pts, float)
        P, N, U = [], [], []
        up = V(0, 0, 1) if abs(nz(pts[1] - pts[0])[2]) < .9 else V(1, 0, 0)
        L = 0
        for i, p in enumerate(pts):
            t = nz(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
            a = nz(np.cross(up, t)); b = np.cross(t, a); up = b
            if i: L += np.linalg.norm(p - pts[i - 1])
            for j in range(k + 1):
                an = j / k * 2 * np.pi
                d = a * np.cos(an) + b * np.sin(an)
                r = rad[i]
                if rib:
                    c = np.cos(an * rib)
                    r *= .88 + .12 * c
                    tg = -a * np.sin(an) + b * np.cos(an)
                    nn = nz(d + tg * .85 * np.sin(an * rib))
                else:
                    nn = d
                P.append(p + d * r); N.append(nn); U.append((j / k * uv[0], L * uv[1]))
        I = []
        m = k + 1
        for i in range(len(pts) - 1):
            for j in range(k):
                q = i * m + j
                I += [q, q + 1, q + m, q + 1, q + m + 1, q + m]
        if cap:
            c = len(P)
            t = nz(pts[-1] - pts[-2])
            P.append(pts[-1] + t * rad[-1] * .35); N.append(t); U.append((.5, L * uv[1]))
            for j in range(k):
                I += [(len(pts) - 1) * m + j, (len(pts) - 1) * m + j + 1, c]
        s.add(P, N, U, I)

    def card(s, c, d, side, l, w, bend=0.):
        """лист: от c вдоль d, ширина w; bend: насколько повисает конец"""
        d, side = nz(d), nz(side - d * np.dot(side, nz(d)))
        n = np.cross(side, d)
        m = c + d * l * .5
        e = c + d * l + V(0, -bend * l, 0)
        P = [c - side * w / 2, c + side * w / 2, m + side * w / 2, m - side * w / 2, e + side * w / 2, e - side * w / 2] if bend else [c - side * w / 2, c + side * w / 2, e + side * w / 2, e - side * w / 2]
        U = [(0, 0), (1, 0), (1, .5), (0, .5), (1, 1), (0, 1)] if bend else [(0, 0), (1, 0), (1, 1), (0, 1)]
        s.add(P, [n] * len(P), U, [0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5] if bend else [0, 1, 2, 0, 2, 3])

    def get(s):
        return np.concatenate(s.P), np.concatenate(s.N), np.concatenate(s.U), np.concatenate(s.I)


def curve(a, b, sag, n=6):
    """дуга от a к b, середина сдвинута на sag"""
    t = np.linspace(0, 1, n)[:, None]
    return a * (1 - t) + b * t + np.asarray(sag) * (4 * t * (1 - t))


def rdir(r, y0=-1., y1=1.):
    a, y = r.uniform(0, 2 * np.pi), r.uniform(y0, y1)
    q = np.sqrt(1 - y * y)
    return V(np.cos(a) * q, y, np.sin(a) * q)


def leafcard(L, r, c, out, l, up=.35, bend=0., asp=1.):
    d = nz(out + rdir(r) * .55 + V(0, up, 0))
    L.card(c - d * l * .25, d, rdir(r), l * r.uniform(.8, 1.2), l * asp * r.uniform(.85, 1.1), bend)


def pine(r, H, cr, th, lean, nb=9, cards=1500, ln=1.9, acacia=0):
    """пиния и акация: голый ствол, плоский зонт"""
    B, L = Mesh(), Mesh()
    top = V(lean, H * (.52 if not acacia else .36), lean * .4)
    tr = curve(V(0, -.6, 0), top, V(-lean * .5, 0, .3), 9)
    r0 = H * .024
    B.tube(tr, np.linspace(r0 * 1.25, r0 * .8, 9), 10)
    cen = V(top[0] * 1.15, H - th, top[2])
    ends = []
    for i in range(nb):
        a = i * 2.399 + r.uniform(-.2, .2)
        q = np.sqrt((i + .6) / nb) * .86
        e = cen + V(np.cos(a) * cr * q, th * (.50 - .55 * q * q), np.sin(a) * cr * q)
        s0 = tr[-1 - (i % 3)]
        c = curve(s0, e, V(0, -(.10 + .12 * q) * H * .35, 0), 6)
        B.tube(c, np.linspace(r0 * .52, r0 * .12, 6), 6)
        ends.append(c)
        for k in range(3):
            j = r.integers(3, 5)
            b = a + r.uniform(-.9, .9)
            f = c[j] + V(np.cos(b) * cr * .32, th * r.uniform(.15, .45), np.sin(b) * cr * .32)
            B.tube(curve(c[j], f, V(0, -.1, 0), 4), np.linspace(r0 * .2, r0 * .05, 4), 5)
    lump = [(r.uniform(0, 2 * np.pi), np.sqrt(r.uniform(0, 1)) * .82) for _ in range(26)]
    for i in range(cards):
        a, q = lump[r.integers(len(lump))]
        x = V(np.cos(a) * q, 0, np.sin(a) * q) + rdir(r) * V(.21, 0, .21) * r.uniform(.4, 1.1)
        q = min(1., np.hypot(x[0], x[2]))
        y = (1 - q ** 2.4) ** .5
        v = 1 - r.uniform(0, 1) ** 2 * .75
        p = cen + V(x[0] * cr, th * (y * v - .12 * (1 - v)), x[2] * cr)
        leafcard(L, r, p, V(x[0] * .7, .55, x[2] * .7), ln, .3)
    return B, L


def cypress(r, H, w):
    B, L = Mesh(), Mesh()
    B.tube([V(0, -.5, 0), V(0, 1, 0), V(.05, H * .5, 0), V(0, H * .94, 0)], [.24, .19, .12, .03], 8)
    for i in range(1500):
        t = r.uniform(.035, 1) ** .9
        rr = w * (np.sin(np.pi * min(1, t * 1.02 + .06) ** .62) ** .8 * .92 + .04) * (1 - .35 * t)
        a = r.uniform(0, 2 * np.pi)
        q = 1 - r.uniform(0, 1) ** 2 * .6
        p = V(np.cos(a) * rr * q, t * H * .93, np.sin(a) * rr * q)
        d = nz(V(np.cos(a) * .32, 1, np.sin(a) * .32) + rdir(r) * .22)
        l = (1.45 - .5 * t) * r.uniform(.8, 1.15)
        L.card(p - d * l * .3, d, rdir(r), l, l * .8)
    return B, L


def olive(r, H, cr):
    B, L = Mesh(), Mesh()
    fork = V(.15, H * .2, -.1)
    B.tube(curve(V(0, -.4, 0), fork, V(.18, 0, .12), 6), [.52, .40, .34, .33, .34, .30], 10)
    n = 5
    C = []
    for i in range(n):
        a = i * 2 * np.pi / n + r.uniform(-.3, .3)
        q = r.uniform(.42, .60) * cr
        e = V(np.cos(a) * q, H * r.uniform(.56, .72), np.sin(a) * q)
        B.tube(curve(fork, e, V(np.cos(a) * .3, -.2, np.sin(a) * .3), 7), np.linspace(.2, .05, 7), 7)
        C.append((e, cr * r.uniform(.46, .60)))
        for k in range(4):
            f = e + rdir(r, -.2, .9) * cr * .42
            B.tube(curve(e * .6 + fork * .4, f, V(0, -.1, 0), 4), np.linspace(.07, .02, 4), 5)
    C.append((V(0, H * .74, 0), cr * .55))
    for i in range(1700):
        c, q = C[r.integers(len(C))]
        d = rdir(r, -.75, 1)
        p = c + d * V(1, .8, 1) * q * (1 - r.uniform(0, 1) ** 2 * .55)
        leafcard(L, r, p, d, 1.05, .15)
    return B, L


def palm(r, H, fl, n, lean, skirt, r0=.24):
    B, L = Mesh(), Mesh()
    top = V(lean, H, lean * .5)
    tr = curve(V(0, -.5, 0), top, V(-lean * .35, 0, 0), 16)
    rad = np.linspace(r0, r0 * .74, 16)
    rad[0] *= 1.5; rad[1] *= 1.22
    rad[-2:] *= 1.35
    B.tube(tr, rad, 12, (1., .55), cap=1)
    for i in range(n + skirt):
        a = i * 2.39996
        dead = i >= n
        u = (i + .5) / n if not dead else 1.
        el = np.radians(82 - 104 * u ** .85) if not dead else np.radians(r.uniform(-78, -58))
        l = fl * (r.uniform(.88, 1.08) if not dead else r.uniform(.45, .6)) * (.72 + .28 * min(1, u * 2.2))
        h = V(np.cos(a), 0, np.sin(a))
        side = V(-np.sin(a), 0, np.cos(a))
        # лист гнётся под своим весом: каждый кусок ниже предыдущего
        k = 8
        p = top + V(0, r.uniform(-.25, .12), 0) + h * r0 * .5
        P, N, U, I = [], [], [], []
        w = fl * .21
        for q in range(k + 1):
            t = q / k
            e = el - (1.15 if not dead else .15) * t ** 1.4 * (1.1 - .35 * np.sin(max(0, el)))
            d = h * np.cos(e) + V(0, np.sin(e), 0)
            nn = nz(np.cross(side, d)) * (1 if np.dot(np.cross(side, d), V(0, 1, 0)) > 0 else -1)
            ww = w * (.55 + .45 * np.sin(np.pi * min(1, t * .8 + .22)))
            for s in (-1, 0, 1):
                P.append(p + side * s * ww + nn * (abs(s) * ww * .42 - .0))
                N.append(nz(nn - side * s * .35))
                U.append(((s + 1) / 2, t))
            p = p + d * l / k
        for q in range(k):
            for s in (0, 1):
                o = q * 3 + s
                I += [o, o + 1, o + 3, o + 1, o + 4, o + 3]
        L.add(P, N, U, I)
    return B, L


def joshua(r, H, lv, r0, quiver):
    """юкка и колчанное дерево: ветви делятся надвое, на концах пучки мечей"""
    B, L = Mesh(), Mesh()
    tips = []

    def grow(p, d, l, rr, k):
        e = p + d * l
        c = curve(p, e, rdir(r) * l * .06, 5)
        B.tube(c, np.linspace(rr, rr * .82, 5), 8 if k > 1 else 6, (1., .5), cap=1)
        if not quiver and k < lv:
            for i in range(int(l * 16)):  # старые листья висят шубой
                t = r.uniform(0, 1)
                o = nz(np.cross(d, rdir(r)))
                L.card(p + d * l * t + o * rr * .7, o * .75 - d * .8, np.cross(o, d), .42, .34)
        if k == 0:
            tips.append((e, nz(d + V(0, .5, 0))))
            return
        a0 = r.uniform(0, 6.28)
        n = 2 if quiver or r.uniform() < .55 else 3
        for i in range(n):
            a = a0 + i * 2 * np.pi / n + r.uniform(-.35, .35)
            u = nz(np.cross(d, V(np.cos(a), .01, np.sin(a))))
            q = nz(d * .72 + u * (.62 if quiver else .72) + V(0, .30, 0))
            grow(e, q, l * r.uniform(.62, .84), rr * (.70 if quiver else .78), k - 1)
    grow(V(0, -.4, 0), nz(V(.05, 1, .04)), H * (.42 if quiver else .32), r0, lv)
    for e, d in tips:
        for i in range(34 if quiver else 30):
            q = nz(rdir(r) + d * .75)
            l = (.62 if quiver else .72) * r.uniform(.8, 1.15)
            L.card(e + d * .05, q, rdir(r), l, l * .72)
    return B, L


def saguaro(r, H, r0, arms):
    B, L = Mesh(), Mesh()

    def col(pts, rr):
        m = len(pts)
        rad = np.full(m, rr); rad[0] *= .8
        # макушка куполом
        t = nz(pts[-1] - pts[-2])
        q = [pts[-1] + t * rr * 1.1 * np.sin(x) for x in (.5, 1., 1.35)]
        B.tube(np.vstack([pts, q]), np.r_[rad, [rr * np.cos(x) for x in (.5, 1., 1.35)]], 56, (14., .8), rib=14, cap=1)
        for i in range(9):
            a = i * .698
            L.card(pts[-1] + t * rr * .95 + V(np.cos(a), 0, np.sin(a)) * rr * .5, V(np.cos(a) * .8, 1, np.sin(a) * .8), rdir(r), .16, .16)
    col(curve(V(0, -.4, 0), V(.06, H, 0), V(.05, 0, .04), 12), r0)
    for i in range(arms):
        a = i * 2.2 + r.uniform(-.4, .4)
        h = V(np.cos(a), 0, np.sin(a))
        y = H * r.uniform(.30, .52)
        o = r.uniform(.75, 1.15)
        up = H * r.uniform(.22, .40)
        P = [V(0, y, 0) + h * r0 * .5, V(0, y + .02, 0) + h * (r0 + o * .45)]
        for t in np.linspace(.2, 1, 5):
            an = t * np.pi / 2
            P.append(V(0, y + .02 + .55 * (1 - np.cos(an)), 0) + h * (r0 + o * .45 + .55 * np.sin(an)))
        for t in np.linspace(.2, 1, 5):
            P.append(P[6] + V(0, up * t, 0))
        col(np.array(P), r0 * .70)
    return B, L


def dead(r, H, r0):
    B, L = Mesh(), Mesh()

    def grow(p, d, l, rr, k):
        e = p + d * l
        c = curve(p, e, rdir(r) * l * .10, 6)
        B.tube(c, np.linspace(rr, rr * .62, 6), 8 if k > 2 else 5, (1., .4))
        if k == 0:
            for _ in range(2):
                L.card(e, rdir(r), rdir(r), .34, .34)
            return
        for i in range(3 if k > 1 else 2):
            q = nz(d * .7 + rdir(r) * .78 + V(0, .18, 0))
            grow(c[r.integers(3, 6)], q, l * r.uniform(.52, .78), rr * .52, k - 1)
    grow(V(0, -.4, 0), nz(V(.12, 1, -.06)), H * .40, r0, 4)
    return B, L


def bush(r, H, cr, n, ln, stems=9, bend=0.):
    B, L = Mesh(), Mesh()
    for i in range(stems):
        a = i * 2.4
        e = V(np.cos(a) * cr * .55, H * r.uniform(.55, .85), np.sin(a) * cr * .55)
        B.tube(curve(V(0, -.1, 0), e, V(0, -.05, 0), 4), np.linspace(.035, .01, 4), 5)
    C = [(rdir(r, .2, .9) * V(cr, H, cr) * .55, r.uniform(.42, .62)) for _ in range(8)]
    for i in range(n):
        c, q = C[r.integers(len(C))]
        d = rdir(r, -.4, 1)
        p = c + d * V(cr, H, cr) * q * r.uniform(.6, 1)
        p[1] = np.clip(p[1], ln * .3, H - ln * .4)
        leafcard(L, r, p, d, ln, .35, bend)
    return B, L


R = lambda s: np.random.default_rng(s)
SETS = dict(
    sea=[
        dict(f=lambda: pine(R(3), 15.5, 6.6, 3.6, .7), R=8, lt='pine', bk='pine', tint=(.86, 1.02, .72), bt=(1, .92, .85)),
        dict(f=lambda: pine(R(8), 12, 5.6, 3.0, -1.2, 8, 1250, 1.75), R=6.8, lt='pine', bk='pine', tint=(.80, .98, .74), bt=(1, .9, .82)),
        dict(f=lambda: cypress(R(5), 14.4, 1.35), R=7.3, lt='pine', bk='oak', tint=(.46, .60, .48), bt=(.8, .75, .68)),
        dict(f=lambda: olive(R(6), 7.2, 3.9), R=4.6, lt='ash', bk='oak', tint=(1.05, 1.02, 1.55), bt=(.95, .92, .88)),
        dict(f=lambda: palm(R(1), 11.6, 3.7, 30, 1.1, 14), R=7.2, lt='palm', bk='palm', tint=(1, 1, 1), bt=(1, 1, 1)),
        dict(f=lambda: palm(R(2), 6.6, 4.4, 46, .2, 8, .40), R=5.6, lt='palm', bk='palm', tint=(.86, .95, .9), bt=(.92, .88, .82)),
        dict(f=lambda: bush(R(4), 2.1, 1.3, 420, .75), R=1.5, lt='ash', bk='oak', tint=(.95, 1.0, 1.0), bt=(.7, .65, .6)),
        dict(f=lambda: bush(R(9), 2.3, 1.45, 460, .75), R=1.6, lt='boug', bk='oak', tint=(1, 1, 1), bt=(.7, .65, .6)),
    ],
    red=[
        dict(f=lambda: joshua(R(12), 6.6, 3, .30, 0), R=4.3, lt='yucca', bk='oak', tint=(.95, 1, .92), bt=(.80, .66, .50)),
        dict(f=lambda: joshua(R(21), 7.4, 4, .42, 1), R=4.4, lt='yucca', bk='birch', tint=(1.0, 1.02, 1.1), bt=(.95, .76, .50)),
        dict(f=lambda: pine(R(14), 7.4, 4.6, 1.7, .5, 8, 1150, 1.15, 1), R=5.2, lt='ash', bk='oak', tint=(1.45, 1.10, .85), bt=(.9, .75, .6)),
        dict(f=lambda: dead(R(15), 7.6, .30), R=4.6, lt='oak', bk='oak', tint=(1.5, .75, .4), bt=(1.5, 1.3, 1.1)),
        dict(f=lambda: saguaro(R(16), 7.8, .34, 4), R=4.4, lt='yucca', bk='cact', tint=(1.5, 1.45, 1.2), bt=(1, 1, 1)),
        dict(f=lambda: saguaro(R(19), 5.4, .28, 2), R=3.1, lt='yucca', bk='cact', tint=(1.5, 1.45, 1.2), bt=(1.05, 1.02, .9)),
        dict(f=lambda: bush(R(17), 1.1, .85, 330, .5), R=.95, lt='ash', bk='oak', tint=(1.7, 1.25, 1.9), bt=(.8, .7, .6)),
        dict(f=lambda: bush(R(18), .95, .8, 300, .5), R=.9, lt='aspen', bk='oak', tint=(.80, .72, 1.6), bt=(.8, .7, .6)),
    ],
)


def pack(name):
    out, buf = [], bytearray()

    def put(a):
        while len(buf) % 4: buf.append(0)
        o = len(buf)
        buf.extend(a.tobytes())
        return [o, int(a.size)]
    for k, q in enumerate(SETS[name]):
        B, L = q['f']()
        M_ = np.concatenate([B.get()[0], L.get()[0]])
        q['R'] = round(float(max(np.hypot(M_[:, 0], M_[:, 2]).max(), M_[:, 1].max() / 2)) * 1.01, 3)
        e = dict(H=0, R=q['R'], tint=q['tint'], bt=q['bt'], lt=q['lt'], bk=q['bk'])
        mx = 0
        for nm, m in (('B', B), ('L', L)):
            P, N, U, I = m.get()
            mx = max(mx, P[:, 1].max(), 0)
            assert len(P) < 65536, len(P)
            ps, us = float(abs(P).max()), float(max(1, abs(U).max()))
            p4 = np.zeros((len(P), 4), np.int16); p4[:, :3] = np.round(P / ps * 32767)
            n4 = np.zeros((len(P), 4), np.int8); n4[:, :3] = np.round(N * 127)
            e[nm] = dict(ps=ps, us=us, p=put(p4), n=put(n4), u=put(np.round(U / us * 32767).astype(np.int16)), i=put(I.astype(np.uint16)))
            e['t' + nm] = len(I) // 3
        e['H'] = round(mx, 2)
        # для удара: радиус ствола у земли, высота, радиус кроны, где её середина; цвет листьев, которые летят
        Pb, Pl = B.get()[0], L.get()[0]
        lw = Pb[(Pb[:, 1] > .3) & (Pb[:, 1] < 1.1)]
        c0 = lw.mean(0) if len(lw) else np.zeros(3)
        rr = float(np.hypot(lw[:, 0] - c0[0], lw[:, 2] - c0[2]).mean()) if len(lw) else .1
        e['D'] = [round(v, 2) for v in (min(.6, max(.12 if q['bk'] != 'pine' else .22, rr)), mx, float(np.percentile(np.hypot(Pl[:, 0], Pl[:, 2]), 85)), float(Pl[:, 1].mean()))]
        im = np.asarray(Image.open(f"{AS}leaf_{q['lt']}.webp").convert('RGBA')).astype(float) / 255
        c = (im[..., :3] ** 2.2 * im[..., 3:]).sum((0, 1)) / im[..., 3].sum() * np.array(q['tint'])
        e['C'] = [int(sum(int(min(255, 255 * min(1, v * k) ** (1 / 2.2))) << s for v, s in zip(c, (16, 8, 0)))) for k in (1, 1.5, .65)]
        print(name, k, q['lt'], 'высота', e['H'], 'треугольников', e.pop('tB'), e.pop('tL'))
        out.append(e)
    open(f'{AS}trees_{name}.bin', 'wb').write(bytes(buf))
    json.dump(out, open(f'{AS}trees_{name}.json', 'w'), separators=(',', ':'))


# ---------- листья и кора
def dilate(c, a, n=24):
    """цвет под прозрачным краем тот же, что рядом: иначе вокруг листьев тёмная кайма"""
    w = (a > .3).astype(np.float32)
    o, k = c * w[..., None], w.copy()
    for s in (1, 2, 4, 8, 16, 32):
        b = cv2.GaussianBlur(o, (0, 0), s); q = cv2.GaussianBlur(k, (0, 0), s)
        f = (k < .5) & (q > 1e-3)
        o[f] = (b / np.maximum(q, 1e-4)[..., None])[f]; k[f] = 1
    return np.where((k > .5)[..., None], o, c[w > 0].mean(0))


def blade(C, A, a, b, w, col, r, curve_=0.):
    """узкий лист от a к b шириной w, со светлой жилкой"""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a; l = np.hypot(*d); n = np.array([-d[1], d[0]]) / l
    t = np.linspace(0, 1, 14)
    m = a + d * t[:, None] + n * (np.sin(t * np.pi) * curve_ * l)[:, None]
    ww = w * np.minimum(1, t * 5 + .35) * (1 - t ** 2.2)
    P = np.vstack([m + n * ww[:, None], (m - n * ww[:, None])[::-1]])
    k = r.uniform(.78, 1.2)
    c = np.array(col) * k * np.array([r.uniform(.9, 1.15), 1, r.uniform(.85, 1.1)])
    cv2.fillPoly(C, [np.round(P * 8).astype(np.int32)], tuple(map(float, c)), cv2.LINE_AA, 3)
    H = np.vstack([m + n * ww[:, None] * .12, (m - n * ww[:, None] * .9)[::-1]])
    cv2.fillPoly(C, [np.round(H * 8).astype(np.int32)], tuple(map(float, c * .74)), cv2.LINE_AA, 3)
    cv2.fillPoly(A, [np.round(P * 8).astype(np.int32)], 1., cv2.LINE_AA, 3)


def save(n, C, A):
    C = cv2.resize(dilate(C, A), (512, 512), interpolation=cv2.INTER_AREA)
    A = cv2.resize(A, (512, 512), interpolation=cv2.INTER_AREA)
    Image.fromarray(np.dstack([np.clip(C, 0, 1), np.clip(A * 1.15, 0, 1)[..., None]]).__mul__(255).round().astype(np.uint8), 'RGBA').save(f'{AS}leaf_{n}.webp', quality=90, exact=True, method=6)


def textures():
    S = 2048
    r = R(5)
    # пальмовый лист: черешок и сотня узких листиков под углом
    C, A = np.zeros((S, S, 3), np.float32), np.zeros((S, S), np.float32)
    for i in range(150):
        t = .04 + .95 * i / 150
        for s in (-1, 1):
            y = S * (1 - t)
            l = S * .47 * np.sin(np.pi * min(1, t * .86 + .16)) ** .7
            an = np.radians(28 + 34 * t + r.uniform(-4, 4))
            blade(C, A, (S / 2 + s * 6, y), (S / 2 + s * l * np.cos(an), y - l * np.sin(an) * .62), 15 * r.uniform(.8, 1.2), (.32, .43, .13), r, -s * .05)
    for i in range(40):
        y0, y1 = S * (1 - i / 40), S * (1 - (i + 1.2) / 40)
        w = int(15 * (1 - i / 44) + 3)
        cv2.line(C, (S // 2, int(y0)), (S // 2, int(y1)), (.50, .48, .22), w, cv2.LINE_AA)
        cv2.line(A, (S // 2, int(y0)), (S // 2, int(y1)), 1., w, cv2.LINE_AA)
    save('palm', C, A)
    # пучок мечей
    C, A = np.zeros((S, S, 3), np.float32), np.zeros((S, S), np.float32)
    for i in range(46):
        an = np.radians(np.linspace(-68, 68, 46)[(i * 17) % 46] + r.uniform(-3, 3))
        l = S * r.uniform(.72, .97) * (1 - .22 * abs(an))
        blade(C, A, (S / 2 + 60 * np.sin(an), S - 8), (np.clip(S / 2 + l * np.sin(an) * .60, 20, S - 20), S - l * np.cos(an)), 30 * r.uniform(.8, 1.15), (.37, .46, .27), r, r.uniform(-.05, .05))
    save('yucca', C, A)
    # бугенвиллея: те же листья осины, но цветут
    im = np.asarray(Image.open(AS + 'leaf_aspen.webp').convert('RGBA')).astype(np.float32) / 255
    c = im[..., :3]
    y = c @ np.float32([.3, .59, .11])
    m = np.clip((c[..., 0] - c[..., 2] - .18) * 5, 0, 1)[..., None]
    n = cv2.GaussianBlur(R(3).random((512, 512)).astype(np.float32), (0, 0), 14)
    n = np.clip((n - n.mean()) / n.std() * .5 + .62, 0, 1)[..., None]
    pk = np.stack([y * 1.35, y * .28, y * .92], -1)
    gr = np.stack([y * .46, y * .66, y * .24], -1)
    c = c * (1 - m) + (pk * n + gr * (1 - n)) * m
    Image.fromarray((np.dstack([np.clip(c, 0, 1), im[..., 3:]]) * 255).round().astype(np.uint8), 'RGBA').save(AS + 'leaf_boug.webp', quality=90, exact=True, method=6)
    # кора пальмы: кольца от старых листьев и волокна; повторяется по обеим сторонам
    N = 512
    yy, xx = np.mgrid[0:N, 0:N] / N
    per = lambda s, sd: (lambda q: (q - q.mean()) / q.std())(cv2.GaussianBlur(np.tile(R(sd).random((N, N)).astype(np.float32), (3, 3)), (0, 0), s[0], sigmaY=s[1])[N:2 * N, N:2 * N])
    f1, f2, f3 = per((2.2, 24), 1), per((30, 12), 2), per((1.2, 5), 3)
    ph = yy * 9 + .10 * np.sin(xx * 6.283 * 3) + .05 * f2
    g = ph % 1
    rg = np.exp(-((g - .5) / .09) ** 2)
    v = .56 + .10 * f1 + .05 * f3 + .07 * f2 - .24 * rg + .12 * np.exp(-((g - .66) / .08) ** 2)
    v = np.clip(v, .06, 1)[..., None]
    Image.fromarray((np.clip(v * np.array([.60, .52, .42]) * 1.35, 0, 1) * 255).astype(np.uint8)).save(AS + 'bark_palm.jpg', quality=90)
    # кактус: зелёная кожа, по гребню пучки светлых игл. u: одно ребро на картинку
    d = np.abs(xx - .5) * 2  # гребень ребра на краях картинки (cos=1 при u=0)
    cr = np.clip(1 - np.minimum(xx, 1 - xx) * 2 / .16, 0, 1)
    dot = np.exp(-(((yy * 14) % 1 - .5) / .17) ** 2) * cr
    ray = np.clip(per((1, 1), 9) * .5 + .5, 0, 1) * np.exp(-(((yy * 14) % 1 - .5) / .30) ** 2) * np.clip(1 - np.minimum(xx, 1 - xx) * 2 / .42, 0, 1)
    b = np.array([.33, .42, .20]) * (1 + .10 * per((18, 26), 4) + .05 * per((3, 3), 5))[..., None] * (.62 + .5 * (1 - np.minimum(xx, 1 - xx) * 2))[..., None]
    k = np.clip(dot * .9 + ray * .45, 0, 1)[..., None]
    b = b * (1 - k) + np.array([.86, .80, .62]) * k
    Image.fromarray((np.clip(b, 0, 1) * 255).astype(np.uint8)).save(AS + 'bark_cact.jpg', quality=90)


def imp(name, src):
    """картинки с четырёх сторон из снимка check/treeimp.js"""
    t = open(src, encoding='utf8').read()
    g = {}
    for k, b in re.findall(r'"([anm]\d) data:image/png;base64,([A-Za-z0-9+/=]+)', t):
        g[k] = cv2.imdecode(np.frombuffer(base64.b64decode(b), np.uint8), cv2.IMREAD_COLOR)
    rows_a, rows_n = [], []
    for k in range(8):
        a, n, w = (g[f'{c}{k}'].astype(np.float32) / 255 for c in 'anm')
        ca, cn = [], []
        for q in range(4):
            x, y, al = (z[:, q * 512:(q + 1) * 512] for z in (a, n, w[..., 0]))
            c = dilate(x / np.maximum(al, .02)[..., None], al)
            m = dilate(y / np.maximum(al, .02)[..., None], al)
            ca.append(np.dstack([c, al])); cn.append(m)
        rows_a.append(np.hstack(ca)); rows_n.append(np.hstack(cn))
    X, Y = np.clip(np.vstack(rows_a), 0, 1), np.clip(np.vstack(rows_n), 0, 1)
    Image.fromarray((X[..., [2, 1, 0, 3]] * 255).round().astype(np.uint8), 'RGBA').save(f'{AS}imp_a_{name}.webp', quality=88, exact=True, method=5)
    Image.fromarray((Y[..., [2, 1, 0]] * 255).round().astype(np.uint8)).save(f'{AS}imp_n_{name}.webp', quality=90, method=5)
    print(name, X.shape)


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'imp':
        imp(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else f'{ROOT}/check/ti_{sys.argv[2]}.txt')
    else:
        textures()
        for n in SETS: pack(n)
