"""Расширители арок и насадки выхлопа новых машин. Зовёт kit_new.py (разделы ar и ex), записи лежат в kit_new.json: cars.<код>.ar и .ex, номер варианта -> запись.
Арка меряется лучами: край крыла и сколько ровного места над ним; деталь лежит на кузове в каждой точке и не заходит внутрь арки, поэтому колесо поворачивает как раньше.
Обрезы штатных труб сняты один раз картой глубины и лежат в pipes.json (kit_pipes.py): насадка садится на трубу и закрывает её целиком."""
from kit_real import *
import kit_real as K
PIPE = json.load(open(f'{HERE}/pipes.json', encoding='utf8'))
def red(q, c=(.42, .012, .010)): return {**q, 'col': np.tile(np.array(c, 'f4'), (len(q['P']), 1))}

# ---------- арки
OK = re.compile('paint|gloss|carbon|trim|tex|plastic')
def rmed(v, n): return np.array([np.median(v[max(0, k - n):k + n + 1]) for k in range(len(v))])
def measure(B, na=57):
    """обвод каждой арки, каким его видно сбоку: углы, радиус края, вылет края вбок, ширина ровного места над краем"""
    AN = np.linspace(-.20, math.pi + .20, na); o = []
    for j, (x, z) in enumerate(B.hub):
        sg = np.sign(x); R = B.RA[j > 1]; rr = np.arange(R * .62, R + .24, .004); r0 = np.full(na, np.nan); xo = r0.copy(); wm = np.zeros(na)
        def look(r, a): return B.hit((sg * 3, R + r * math.sin(a), z + r * math.cos(a)), (-sg, 0, 0), 3.)
        for k, a in enumerate(AN):
            X = np.array([(lambda h: -9. if h is None else abs(h[0]))(look(r, a)[0]) for r in rr]); lim = X[rr < R + .17].max() - .085; ok = X > lim; n = len(rr)
            i = next((i for i in range(n - 5) if ok[i] and ok[i:i + 6].sum() >= 5), None)
            if i is None or i == 0 or rr[i] > R + .19: continue
            lo, hi = rr[i - 1], rr[i]
            for _ in range(4): m = (lo + hi) / 2; h = look(m, a)[0]; lo, hi = (lo, m) if h is not None and abs(h[0]) > lim else (m, hi)
            r0[k] = hi; xo[k] = X[i:i + 5].max()
        ok = ~np.isnan(r0)
        if ok.sum() < 12: raise ValueError(f'арка {j} не нашлась')
        md = np.array([np.nanmedian(r0[max(0, k - 4):k + 5]) if np.isfinite(r0[max(0, k - 4):k + 5]).any() else np.nan for k in range(na)]); bad = np.abs(r0 - md) > .022; r0[bad] = np.nan; xo[bad] = np.nan; r0, xo = fillnan(r0), fillnan(xo); x_ = np.r_[xo[0], xo, xo[-1], xo[-1]]; cut = np.abs(x_[3:] - x_[:-3]) > .065; xo = np.minimum(xo, rmed(xo, 7) + .006)
        ex = lambda v, f: f([np.r_[v[k:], np.full(k, v[-1])] if k >= 0 else np.r_[np.full(-k, v[0]), v[:k]] for k in range(-2, 3)], axis=0); e1 = smo(r0, 14); r0 = smo(np.clip(e1, r0 - .020, r0 + .0025), 2); xo = smo(smo(ex(xo, np.max), 6, 'max'), 8)
        lamp = np.zeros(na, bool)
        def good(r, a, px, v, k):
            h, nn, m = look(r, a)
            if h is None or not OK.search(m) or (v > .013 and abs(nn[0]) < .24) or (px is not None and abs(abs(h[0]) - px[0]) > (.020 if v < .032 else .008) + 2.2 * (r - px[1])): return None
            q = B.ray((sg * 3, R + r * math.sin(a), z + r * math.cos(a)), (-sg, 0, 0), B.lb)[0] if B.lamps else None
            if q is not None and abs(q[0]) > abs(h[0]) - .012: lamp[k] = 1; return None # фонарь снаружи, а не за крылом
            return abs(h[0]), r
        for k, a in enumerate(AN):
            px = None; g = 0.; V = np.arange(.006, .125, .006); miss = 0
            for v in V:
                q = good(r0[k] + v, a, px, v, k)
                if q is not None and xo[k] - q[0] > .030 + 1.5 * v: q = None
                if q is None:
                    miss += 1
                    if miss > ((9 if bad[k] else 4) if px is None else 1): break # щель между панелями или болт
                    continue
                px = q; g = v; miss = 0
            wm[k] = g if ok[k] else 0.
        one = np.array([max(min(wm[max(0, k - n)], wm[min(na - 1, k + n)]) for n in (1, 2, 3, 4)) for k in range(na)]); wm = np.where((wm < one * .6) & ~lamp, one * .92, wm); wm[cut] = 0. # стык панелей, щель или болт не режут арку, а уступ кузова режет
        wm = np.minimum.reduce([wm, np.r_[wm[1:], wm[-1]], np.r_[wm[0], wm[:-1]]]); o.append((sg, R, z, r0, xo, wm))
    for j in (0, 2): # левый и правый борт одинаковы, если кузов сам не разный
        A, C = o[j], o[j + 1]; w = np.minimum(A[5], C[5]); d = np.abs(A[3] - C[3]) < .008; r = np.where(d, np.minimum(A[3], C[3]), np.nan)
        o[j], o[j + 1] = (*A[:3], np.where(d, r, A[3]), A[4], w), (*C[:3], np.where(d, r, C[3]), C[4], w)
    return AN, o
measure = K.cached(measure)
E1 = lambda f: (lambda t: float(f(np.float64(t))))
PROF = dict(soft=E1(lambda t: (1 - t) ** 1.5),                                   # плавно сходит на крыло
            dish=E1(lambda t: (1 - t) ** 2.6),                                   # вогнутый, край отогнут наружу
            bulge=E1(lambda t: (1 - t ** 2.6)),                                  # пухлый, как у Rocket Bunny
            ledge=E1(lambda t: 1 - ss(0, .46, t)),                               # полка под болты
            box=E1(lambda t: 1 - .84 * ss(.52, .76, t) - .16 * ss(.88, 1, t)),   # ящик, как у машин DTM
            chop=E1(lambda t: 1. if t < .45 else (1 - t) / .55),                 # рубленый
            step=E1(lambda t: 1 - .48 * ss(.26, .36, t) - .52 * ss(.60, .72, t)),# две ступени
            bead=E1(lambda t: math.sqrt(max(0., 1 - t * t))),                    # накладка-валик
            clad=E1(lambda t: 1 - ss(.86, 1, t)),                                # внедорожная накладка
            blade=E1(lambda t: 1 - t))                                           # прямой скос
TS = (0, .10, .20, .30, .40, .50, .60, .70, .80, .91, 1.)
def arch(B, s):
    """одна пара арок на обе оси. off вылет, wd ширина, rk во сколько раз задняя шире, prof форма, bolt шаг болтов (bt где по ширине, bm материал), facet длина прямого отрезка, seg число кусков, pin цвет или материал кромки, slats жабры сверху, mat материал, only f или r, fa углы передней арки, cap насколько деталь может подняться над кузовом вслед за выступом"""
    AN, R_ = measure(B); g = collections.defaultdict(list); pf = PROF[s.get('prof', 'soft')]; mat = s.get('mat', 'k'); th = s.get('th', .0055 if s.get('bolt') else .0035); info = []; ymin = K.sill(B)[3].min() + s.get('y', .105)
    for j, (sg, R, z, r0, xo, wm) in enumerate(R_):
        rear = j > 1; q = {**s, **(s.get('rear', {}) if rear else {})}
        if s.get('only') and s['only'] != 'fr'[rear]: continue
        off = q.get('off', .02) * (s.get('rk', 1.) if rear else 1.); wd = q.get('wd', .06); mn = q.get('mn', .0065)
        W_ = np.minimum(wm - .004, wd); y = R + r0 * np.sin(AN); G = (W_ > mn) & (y > ymin); a = b = 0; u = 0
        if s.get('fa') and not rear: G &= (AN > math.radians(s['fa'][0])) & (AN < math.radians(s['fa'][1])) # спереди арка только в этих углах (0 вперёд, 90 вверх)
        while u < len(G): # самый длинный сплошной кусок
            if not G[u]: u += 1; continue
            v = u
            while v < len(G) - 1 and G[v + 1]: v += 1
            if v - u > b - a: a, b = u, v
            u = v + 1
        ks = np.arange(a, b + 1)
        if len(ks) < 12: continue
        wv = smo(W_[ks], 8, 'min'); wv = np.minimum(smo(wv, 14), W_[ks] + .003); arc = np.r_[0, np.cumsum(np.hypot(*np.diff(np.c_[r0[ks] * np.sin(AN[ks]), r0[ks] * np.cos(AN[ks])], axis=0).T))]; ln = arc[-1]; info.append(round(math.degrees(AN[b] - AN[a])))
        tl = s.get('tail', .12); tp = ss(0, tl, arc) * (1 - ss(ln - tl, ln, arc)); wv = wv * (.35 + .65 * tp)
        if s.get('facet'):
            bp = np.linspace(0, len(ks) - 1, max(5, int(ln / s['facet'])) + 1).round().astype(int); Q = np.c_[(r0[ks] + wv) * np.cos(AN[ks]), (r0[ks] + wv) * np.sin(AN[ks])]
            for u, v in zip(bp, bp[1:]):
                n0 = Q[v] - Q[u]; n0 = np.array([n0[1], -n0[0]]) / np.linalg.norm(n0); c0 = n0 @ Q[u]
                for m_ in range(u, v + 1): e_ = np.array([math.cos(AN[ks[m_]]), math.sin(AN[ks[m_]])]); wv[m_] = np.clip(c0 / (n0 @ e_) - r0[ks[m_]], min(.018, wv[m_]), wv[m_])
        S = []; edge = []; BS = np.array([[(lambda g_: (max(g_) if t < .97 else float(np.median(g_))) if g_ else np.nan)([abs(h[0]) for u, v in ((0, 0), (0, .004), (0, -.004), (.004, 0), (-.004, 0)) for h in (B.side(R + (r0[k] + wv[n_] * t + u) * math.sin(AN[k]) + v * math.cos(AN[k]), z + (r0[k] + wv[n_] * t + u) * math.cos(AN[k]) - v * math.sin(AN[k]), sg)[0],) if h is not None]) for t in TS] for n_, k in enumerate(ks)])
        lo_ = np.array([[xo[k] - .012 - 1.5 * t * wv[n_] - .06 * float(ss(.55, .9, t)) for t in TS] for n_, k in enumerate(ks)]); BS = np.fmax(BS, lo_); BR = BS.copy(); BS = np.minimum(BS, np.stack([rmed(BS[:, c_], 6) for c_ in range(len(TS))], 1) + s.get('cap', .018)) # антикрыло бампера проходит сквозь арку, а не вспучивает её
        for c_ in range(len(TS) - 1): BS[:, c_] = np.maximum(smo(smo(BS[:, c_], 4, 'max'), 8), BS[:, c_] - .0012) # планки и стыки под накладкой не лезут наружу
        for n_, k in enumerate(ks):
            a_ = AN[k]; c, s_ = math.cos(a_), math.sin(a_); f = off * (.10 + .90 * tp[n_]); r = r0[k]; X = xo[k]; w = wv[n_]; pt = lambda rr, xx: (sg * xx, R + rr * s_, z + rr * c)
            row = [pt(r - .0024, X - .004), pt(r - .0024, X + f - .004), pt(r + .001, X + f)]; back = []; ox = [X + f]
            for m_, t in enumerate(TS[1:], 1):
                rr = r + w * t; b_ = BS[n_, m_]; lift = f * pf(t) + th * (1 if t < .96 else 0); base = b_ + lift
                xx = max(base, L(X + f, base, float(ss(0, .5, t)))) if t < .5 else base - (.0008 if t == 1 else 0); ox.append(xx); row.append(pt(rr, xx))
                if m_ in (3, 6, 9): back.append(pt(rr, BR[n_, m_] - .0005))
            S.append(row + back[::-1] + [pt(r - .0012, BR[n_, 1] - .0006), pt(r - .0012, X - .004)]); edge.append((r, X, f, w, ox, c, s_, tp[n_]))
        sm = 24 if s.get('facet') else s.get('sm', 46); N = len(ks); cut = [0, N - 1]
        if s.get('seg'): cut = [int(np.searchsorted(arc, ln * v)) for v in np.linspace(0, 1, s['seg'] + 1)]; cut[-1] = N - 1
        for u, v in zip(cut, cut[1:]):
            e = v if v == N - 1 else v - 1
            if e - u >= 2: g[mat if not (s.get('mat2') and rear) else s['mat2']].append(loft(S[u:e + 1], sm=sm))
        if s.get('seg'): # под стыками тёмная подложка
            for v in cut[1:-1]: g['gap'].append(loft([[(p[0] - sg * .0022, p[1], p[2]) for p in S[q_]] for q_ in range(v - 1, v + 1)], sm=30))
        P3 = lambda i, t, up=0.: (lambda q_: (sg * (np.interp(t, TS, q_[4]) + up), R + (q_[0] + q_[3] * t) * q_[6], z + (q_[0] + q_[3] * t) * q_[5]))(edge[i])
        if s.get('bolt'):
            bt = s.get('bt', .72); bl = []; last = -9
            for i in range(N):
                if tp[i] > .93 and arc[i] - last >= s['bolt'] - 1e-6 and min(abs(i - v) for v in cut[1:-1] or [-9]) > 0 and edge[i][3] > .030: last = arc[i]; bl.append((P3(i, bt), (sg, 0, 0)))
            if bl: g[s.get('bm', 'chrome')].append(bolts(bl, s.get('br', .0066), .0058))
        if s.get('pin'):
            I_ = [i for i in range(N) if tp[i] > .25]; rows = []
            for i in I_: r, X, f, w, ox, c, s_, _ = edge[i]; e = ox[0]; p = lambda rr, xx: (sg * xx, R + rr * s_, z + rr * c); x1 = float(np.interp(s.get('pw', .0075) / max(w, .01), TS, ox)); rows.append([p(r - .0032, e - .0065), p(r - .0032, e + .0008), p(r + .0005, e + .0016), p(r + s.get('pw', .0075), x1 + .0014), p(r + s.get('pw', .0075), x1 - .0030)])
            t = loft(rows, sm=36); g['accent' if isinstance(s['pin'], list) else s['pin']].append(red(t, s['pin']) if isinstance(s['pin'], list) else t)
        if s.get('slats') and (rear or s.get('sf', 1)):
            m_ = s['slats']; c0 = int(np.argmin(np.abs(AN[ks] - math.radians(s.get('sa', 88))))); dn = max(1, round(s.get('sp', .030) / (ln / N)))
            for v in range(m_):
                i = c0 + (v - m_ // 2) * dn
                if 1 <= i < N - 1 and tp[i] > .8 and edge[i][3] > .030:
                    t0, t1 = s.get('st', (.14, .52)); A = [P3(i, t, 0) for t in np.linspace(t0, t1, 5)]; tg = np.array([0, edge[i][5], -edge[i][6]]) * .0042; g['gloss'].append(loft([[np.array(p) + tg - (sg * .001, 0, 0), np.array(p) + tg * .7 + (sg * .0035, 0, 0), np.array(p) - tg * .7 + (sg * .0022, 0, 0), np.array(p) - tg - (sg * .001, 0, 0)] for p in A], sm=30))
    B.info.setdefault('ar', []).append(info)
    return {k: merge(v) for k, v in g.items()} if g else None

# ---------- выхлоп
def sec(s, An):
    """сечение: радиус по углам. ['o', a, b] овал, ['q', a, b, степень] скруглённый прямоугольник, ['n', r, углов, поворот] многоугольник, ['t', полуширина верха, низа, полувысота] трапеция"""
    c, n = np.cos(An), np.sin(An); k = s[0]
    if k == 'o': a, b = s[1], s[2] if len(s) > 2 else s[1]; return a * b / np.sqrt((b * c) ** 2 + (a * n) ** 2)
    if k == 'q': a, b, p = s[1], s[2], s[3] if len(s) > 3 else 6; return 1 / (np.abs(c / a) ** p + np.abs(n / b) ** p) ** (1 / p)
    if k == 'n': m = s[2]; t = (An - math.radians(s[3] if len(s) > 3 else 0)) % (TAU / m) - math.pi / m; return smo3(s[1] / np.cos(t) * math.cos(math.pi / m))
    P = np.array([(-s[1], s[3]), (s[1], s[3]), (s[2], -s[3]), (-s[2], -s[3])], 'f8'); r = np.full(len(An), 9.)
    for a, b in zip(P, np.roll(P, -1, 0) - P):
        D = c * b[1] - n * b[0]; ok = np.abs(D) > 1e-9; D = np.where(ok, D, 1); t = np.where(ok, (a[0] * b[1] - a[1] * b[0]) / D, -1); q = np.where(ok, (a[0] * n - a[1] * c) / D, -1); m = (t > 0) & (q >= -1e-6) & (q <= 1 + 1e-6); r[m] = np.minimum(r[m], t[m])
    return smo3(r)
def smo3(r): return (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
def skin(P, n, sm=34):
    """замкнутая поверхность из колец"""
    a = len(P); return poly(np.concatenate(P), [(i * n + j, i * n + (j + 1) % n, (i + 1) % a * n + (j + 1) % n, (i + 1) % a * n + j) for i in range(a) for j in range(n)], sm=sm)
class Tip:
    """насадка в своих осях: u вбок, v вверх, w назад от обреза штатной трубы"""
    def __init__(s, An, g): s.An, s.g, s.c, s.s, s.T = An, g, np.cos(An), np.sin(An), None
    def ring(s, r, w, du=0., dv=0.): return np.c_[du + s.c * r, dv + s.s * r, np.broadcast_to(w, len(s.An))]
    def put(s, m, q): s.g[m].append(s.T(q))
    def disc(s, r, w, du=0., dv=0., dome=0.):
        e = s.ring(r, w, du, dv); n = len(e); V = np.r_[e, [(du, dv, float(np.mean(w)) + dome)]]; q = smooth(V, np.array([(j, (j + 1) % n, n) for j in range(n)]), 60); return q
    def tube(s, R0, R1, ln, m='chrome', off=.004, back=.03, wall=.0045, lip=0., cut=0., flare=0., cap=.004, dw=None, pin=None, liner=None, bar=None, bolt=0, du=0., dv=0., ramp=.7, slot=0, **_):
        """труба: R0 обрез штатной, R1 срез новой. cut скос (плюс: верх короче), lip завальцованный край, dw внутренняя труба, liner вставка из другого материала, bar перегородка, pin цветное кольцо"""
        n = len(s.An); E = ln - (cut * (s.s * R1 / R1.max() + 1) / 2 if cut >= 0 else -cut * (1 - s.s * R1 / R1.max()) / 2); mo = lambda t: L(R0, R1, float(ss(0, ramp, t))) + off + flare * t; ts = (0, .25, .5, .75, 1.); w = lambda t: L(np.full(n, -back + .004), E - .006, t); D = dict(du=du, dv=dv); o = mo(1.)
        P = [s.ring(R0 - .001, -back, **D), s.ring(R0 + off * .7, -back, **D)] + [s.ring(mo(t), w(t), **D) for t in ts]
        P += [s.ring(o + lip * .8, E - .0055, **D), s.ring(o + lip, E - .0025, **D), s.ring(o + lip * .8, E + .0002, **D), s.ring(o, E + .0012, **D)] if lip else [s.ring(o - .0004, E - .0022, **D), s.ring(o - .0016, E, **D)]
        ri = o - wall; k_ = max(cap + .002, 0); P += [s.ring(ri + .0008, E - .0002, **D), s.ring(ri, E - .003, **D), s.ring(L(R0 + off - wall, ri, .35), np.minimum(k_, E - .006), **D), s.ring(np.minimum(R0, R0 + off - wall) - .0015, np.minimum(k_ - .003, E - .008), **D)]
        s.put(m, skin(P, n)); s.put('gap', s.disc(L(R0 + off - wall, ri, .35) + .0006, np.minimum(k_ + .0012, E - .0055), **D))
        if dw: r2 = ri - dw.get('gap', .006); t2 = .0022; e2 = E - dw.get('in', .010); s.put(dw.get('m', m), skin([s.ring(r2, k_, **D), s.ring(r2, e2 - .002, **D), s.ring(r2 - t2 / 2, e2, **D), s.ring(r2 - t2, e2 - .002, **D), s.ring(r2 - t2, k_, **D)], n))
        if liner: r2 = ri + .0006; e2 = E + liner.get('out', .010); wl = liner.get('wall', .0034); s.put(liner.get('m', 'ti'), skin([s.ring(r2, k_ + .002, **D), s.ring(r2, e2 - .003, **D), s.ring(r2 + .0012, e2 - .0008, **D), s.ring(r2 - wl * .5, e2, **D), s.ring(r2 - wl, e2 - .002, **D), s.ring(r2 - wl, k_ + .002, **D)], n))
        if pin: b0 = pin.get('at', .014); bw = pin.get('w', .006); f = lambda ww: L(mo(.75), o, np.clip((ww - w(.75)) / np.maximum(w(1.) - w(.75), 1e-4), 0, 1)); w0, w1 = E - b0 - bw, E - b0; c_ = pin.get('c'); q = skin([s.ring(f(w0) - .001, w0, **D), s.ring(f(w0) + .0012, w0 + .0006, **D), s.ring(f(w1) + .0012, w1 - .0006, **D), s.ring(f(w1) - .001, w1, **D)], n); s.put('accent' if c_ else pin.get('m', 'gloss'), red(q, c_) if c_ else q)
        if bar: # перегородка внутри среза: углы направления и смещения
            for a_, d_ in bar:
                c, n_ = math.cos(math.radians(a_)), math.sin(math.radians(a_)); hw = .0028; e = float(E.min()) - .008; q = []
                for sd in (1, -1):
                    ln_ = 9.
                    for t in np.arange(.004, .20, .001):
                        u, v = -n_ * d_ + c * t * sd, c * d_ + n_ * t * sd; aa = math.atan2(v, u) % TAU
                        if math.hypot(u, v) > np.interp(aa, np.r_[s.An, TAU], np.r_[ri, ri[0]]) - .0004: ln_ = t; break
                    q.append((-n_ * d_ + c * ln_ * sd, c * d_ + n_ * ln_ * sd))
                (u1, v1), (u0, v0) = q; s.put(m, xf(loft([[(u0 - n_ * hw, v0 + c * hw, z_), (u0 + n_ * hw, v0 - c * hw, z_), (u1 + n_ * hw, v1 - c * hw, z_), (u1 - n_ * hw, v1 + c * hw, z_)] for z_ in (k_ + .002, e)], sm=30), None, (du, dv, 0)))
        if bolt: r = mo(.45); w_ = w(.45); L_ = [((du + s.c[j] * r[j], dv + s.s[j] * r[j], w_[j]), (s.c[j], s.s[j], 0)) for j in range(0, n, n // bolt)]; s.put('chrome', bolts(L_, .0040, .0030))
        if slot: # прорези вдоль насадки
            for j in range(n // slot // 2, n, n // slot): r = [mo(t)[j] for t in (.40, .70)]; w_ = [w(t)[j] for t in (.40, .70)]; tg = np.array([-s.s[j], s.c[j], 0]) * .0028; nr = np.array([s.c[j], s.s[j], 0]); s.put('gap', loft([[np.array([du, dv, ww]) + nr * (rr - .001) + tg, np.array([du, dv, ww]) + nr * (rr + .0007) + tg * .8, np.array([du, dv, ww]) + nr * (rr + .0007) - tg * .8, np.array([du, dv, ww]) + nr * (rr - .001) - tg] for rr, ww in zip(r, w_)], sm=30))
    def plate(s, R, m='gloss', back=.03, th=.006, du=0., dv=0.):
        """накладка во весь штатный обрез, из неё выходят новые трубы"""
        n = len(s.An); D = dict(du=du, dv=dv); P = [s.ring(R, -back, **D), s.ring(R, th - .002, **D), s.ring(R - .002, th, **D), s.ring(R * .5, th, **D), s.ring(R * .5, -back, **D)]; s.put(m, skin(P, n)); s.put(m, s.disc(R * .5 + .0004, th, **D))
    def can(s, r, w0, w1, r2, m='ti', du=0., dv=0., em=None, weld=0):
        """банка глушителя: бочка r от w0 до w1, в торце отверстие r2"""
        n = len(s.An); D = dict(du=du, dv=dv); o = np.full(n, 1.); P = [s.ring(o * r * .55, w0, **D), s.ring(o * r * .93, w0 + .012, **D), s.ring(o * r, w0 + .024, **D), s.ring(o * r, (w0 + w1) / 2, **D), s.ring(o * r, w1 - .010, **D), s.ring(o * r * 1.03, w1 - .008, **D), s.ring(o * r * 1.03, w1 - .002, **D), s.ring(o * r * .985, w1, **D), s.ring(o * r * .93, w1 - .004, **D), s.ring(o * r2, w1 - .006, **D), s.ring(o * r2, w1 - .03, **D)]; s.put(m, skin(P, n)); 
        if em: s.put(em, skin([s.ring(o * r + .0010, w0 + .05, **D), s.ring(o * r + .0024, w0 + .052, **D), s.ring(o * r + .0024, w0 + .064, **D), s.ring(o * r + .0010, w0 + .066, **D)], n))
def join(Q, An):
    """общий обрез двух соседних труб: овал вокруг обеих. Отдаёт (центр, радиусы)"""
    P = np.concatenate([np.c_[q['c'][0] + np.cos(An) * q['r'], q['c'][1] + np.sin(An) * q['r']] for q in Q]); c = (P.min(0) + P.max(0)) / 2; h = (P.max(0) - P.min(0)) / 2; R = sec(['q', h[0], h[1], 3.4], An); d = P - c; a = np.arctan2(d[:, 1], d[:, 0]) % TAU; r = np.hypot(d[:, 0], d[:, 1]); k = float((r / np.interp(a, np.r_[An, TAU], np.r_[R, R[0]])).max()); return c, R * k
def exhaust(B, s):
    """s: do каждая труба своя / 'pair' одна на две соседние, 'all' одна на все; mid правки для трубы посередине; plate накладка и tubes [[u, v, сечение], …]; to сечение среза; остальное как у Tip.tube. at: подправить место, z: глубина обреза, tilt и yaw градусы"""
    P0 = PIPE.get(B.i); g = collections.defaultdict(list); An = np.array(P0['a']) if 'a' in P0 else np.linspace(0, TAU, 48, endpoint=False); Q = [dict(c=q['c'], r=np.array(q['r'], 'f8'), z=q['z'], zz=q.get('zz', [q['z'], q['z']]), k=np.array(q.get('k', (0, 0)), 'f8'), x=q.get('x', 0)) for q in P0['p']]; yaw, tilt = P0.get('yaw', 0), P0.get('tilt', 0)
    if s.get('do'):
        o = []
        for sg in (1, -1):
            q = [v for v in Q if v['c'][0] * sg > 0] if not P0.get('one') and s['do'] == 'pair' else (Q if sg > 0 else [])
            if q: c, r = join(q, An); k = np.mean([v['k'] for v in q], 0); f = lambda v, z: z - k @ (c - np.array(v['c'])); o.append(dict(c=c, r=r, k=k, zz=[max(f(v, v['zz'][0]) for v in q), min(f(v, v['zz'][1]) for v in q)]))
        Q = o
    s0 = s
    for q in Q:
        s = {**s0, **s0['mid']} if 'mid' in s0 and abs(q['c'][0]) < .02 else s0; a = {k: v for k, v in s.items() if k not in ('name', 'do', 'to', 'plate', 'tubes', 'can', 'grow', 'dz', 'mid', 'path')}
        c = q['c']; sg = 1 if c[0] >= 0 else -1; t = Tip(An, g); z0 = q['zz'][1] - s.get('dz', 0.); a_ = {'back': min(.12, abs(q['zz'][0] - q['zz'][1]) + .022), **a}
        if yaw: # вбок: u вдоль машины вперёд, w наружу
            M = np.array([[0, 0, sg], [0, 1, 0], [1, 0, 0]], 'f8'); t.T = lambda v, M=M, sg=sg, q=q: xf(v, M, (sg * q['x'], q['c'][1], q['z']))
        else:
            kx, ky = q['k'] * s.get('sl', 1.); M = np.array([[1, 0, 0], [0, 1, 0], [-kx, -ky, -1]], 'f8'); M = (rot('x', math.radians(tilt)) @ M) if tilt else M; t.T = lambda v, M=M, c=c, z0=z0: xf(v, M, (c[0], c[1], z0))
        R0 = q['r'] * s.get('grow', 1.)
        flip = lambda S: S if sg > 0 or S[0] != 't' else S
        if 'plate' in s:
            t.plate(R0 + s.get('off', .004), s['plate'], a_['back'], s.get('pth', .006))
            for u, v, S, *ex in s['tubes']: R1 = sec(S, An); k = {**a_, **(ex[0] if ex else {}), 'back': -.001, 'off': 0.}; t.tube(R1, R1 if 'end' not in k else sec(k['end'], An), **{x: y for x, y in k.items() if x != 'end'}, du=sg * u, dv=v)
            continue
        if 'can' in s: t.can(*s['can'][:4], *s['can'][4:5], em=s.get('em')); R0 = np.full(len(An), s['can'][3] + .001); a_ = {**a_, 'back': -(s['can'][2] - .016), 'cap': s['can'][2] - .012}
        R1 = sec(s['to'], An) if 'to' in s else R0 * s.get('end', 1.)
        t.tube(R0, R1, **{k: v for k, v in a_.items() if k not in ('end', 'em', 'pth')})
        if 'path' in s: # высокие дудки: точки (вверх, назад) от среза, x смещения, alt соседняя короче
            pp = s['path']
            for j, u in enumerate(pp['x']):
                L_ = [(sg * u, v, w) for v, w in pp['p']]; e = np.array(L_[-1]) - np.array(L_[-2]); L_[-1] = tuple(np.array(L_[-1]) - e * (pp.get('alt', 0) * j / np.linalg.norm(e))); k = np.linspace(0, 1, 26); c_ = np.array(L_); d_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c_, axis=0), axis=1))]; d_ /= d_[-1]
                C_ = np.stack([smo(np.interp(k, d_, c_[:, x]), 3) for x in range(3)], 1); T_ = np.gradient(C_, axis=0); T_ /= np.linalg.norm(T_, axis=1, keepdims=True); U_ = np.array([1., 0, 0]); r = pp['r']; A_ = np.linspace(0, TAU, 20, endpoint=False); P = []
                for i, (p, h) in enumerate(zip(C_, T_)): V_ = np.cross(h, U_); cut = np.sin(A_) * r * 1.3 if i == len(C_) - 1 else A_ * 0; P.append(p + np.outer(np.cos(A_) * r, U_) + np.outer(np.sin(A_) * r, V_) + np.outer(cut, h))
                h = T_[-1]; V_ = np.cross(h, U_); en = P[-1]; m_ = en.mean(0); P += [m_ + (en - m_) * .86 - h * .002, m_ + (en - m_) * .84 - h * .050, C_[0] + (P[0] - C_[0]) * .8]; n = 20; a__ = len(P); g_ = poly(np.concatenate(P), [(i * n + j, i * n + (j + 1) % n, (i + 1) % a__ * n + (j + 1) % n, (i + 1) % a__ * n + j) for i in range(a__) for j in range(n)], sm=40); t.put(s['m'], g_)
                e_ = m_ + (en - m_) * .85 - h * .030; q_ = smooth(np.r_[e_, [e_.mean(0)]], np.array([(i, (i + 1) % n, n) for i in range(n)]), 60); q_ = q_ if (q_['N'].mean(0) @ h) > 0 else {**q_, 'I': q_['I'][:, ::-1], 'N': -q_['N']}; t.put('gap', q_)
    return {k: merge(v) for k, v in g.items()} if g else None

# ---------- электромобили: свет в корме вместо труб
def glow(B, s):
    """светящиеся полосы по поверхности кормы. lines: [[(x, y), …], …] половина рисунка, вторая зеркально; h полувысота, up насколько выступает; bed тёмная подложка"""
    g = collections.defaultdict(list); h = s.get('h', .006); up = s.get('up', .004)
    def zat(x, y): v = [B.ray((x + a, y + b, B.z0 - .4), (0, 0, 1))[0] for a, b in ((0, 0), (.004, 0), (-.004, 0), (0, .004), (0, -.004))]; v = [p[2] for p in v if p is not None]; return float(np.median(v)) if v else None
    for L_ in s['lines']:
        P = np.array(L_, 'f8'); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; n = max(3, int(d[-1] / .014) + 1); t = np.linspace(0, d[-1], n); X = np.interp(t, d, P[:, 0]); Y = np.interp(t, d, P[:, 1])
        for sg in ((1, -1) if np.abs(X).max() > .01 and not (X.min() < 0 < X.max()) else (1,)):
            D = np.gradient(np.c_[X, Y], axis=0); D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-9); N = np.c_[-D[:, 1], D[:, 0]]
            for m, hh, u in (('gap', h + .0035, up * .45), (s.get('mat', 'brake'), h, up)):
                S = []
                for x, y, (nx, ny), tt in zip(X, Y, N, t):
                    e = hh * (1 if s.get('blunt') else .25 + .75 * float(ss(0, .05, min(tt, d[-1] - tt)))); r = []
                    for k in (1, .55, -.55, -1):
                        px, py = x + nx * e * k, y + ny * e * k; zz = zat(sg * px, py)
                        if zz is None: break
                        r.append((sg * px, py, zz - (u if abs(k) < .9 else u * .35)))
                    if len(r) < 4: S = S if len(S) > 2 else []; break
                    zc = max(p[2] for p in r); S.append(r + [(sg * (x - nx * e), y - ny * e, zc + .004), (sg * (x + nx * e), y + ny * e, zc + .004)])
                if len(S) > 2: g[m].append(loft(S, sm=34))
    return {k: merge(v) for k, v in g.items()} if g.get(s.get('mat', 'brake')) else None

def make(B, key, R, o, log):
    """раздел ar или ex целиком"""
    B.lb = B.__dict__.get('lb') or (cast_bvh(list(B.lamps.values())) if B.lamps else None)
    for n, s in R.get(key, {}).items():
        try:
            r = (arch if key == 'ar' else glow if 'lines' in s else exhaust)(B, {k: v for k, v in s.items() if k != 'name'})
            if r: o[f'{key}{n}'] = {k: v for k, v in r.items() if v is not None}
            else: log.append(f'{key}{n}: нет места')
        except Exception as e: import traceback; log.append(f'{key}{n}: {type(e).__name__} {e} ' + traceback.format_exc().strip().split('\n')[-3].strip()[-120:])
