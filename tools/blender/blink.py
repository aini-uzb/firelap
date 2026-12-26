"""Готовая модель машины (GLB из архива владельца) -> один файл игры game/assets/cars/<код>.glb. Описание: docs/cars-howto.md
bash run.sh blink.py -- look  e30 f40    что внутри: таблица материалов, найденные колёса, направление, снимки по материалам
bash run.sh blink.py -- lumps rs5 "Car_Body#1"   куски материала списком: где лежит каждый
bash run.sh blink.py -- zoom  rs5 f,0,.6,2,.8    снимок по материалам крупно: вид, точка, размер
bash run.sh blink.py -- build e30 f40    собрать файл машины и размеры, снимки готовой
Всё, что угадано неверно, поправляется записью в blink.json, код при этом не меняется."""
import sys, os, re, json, time, fnmatch, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import real, blinkio

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = 'D:/GameTools/blink/1 В игре'
WORK = 'D:/GameTools/blinkwork' # промежуточное: картинки, снимки, размеры
OUT = f'{HERE}/../../game/assets/cars'
SC = 1.05 # машины чуть крупнее жизни, как и прежние шесть
R0, W0 = .362, .1432 # общее колесо игры: радиус и полуширина, к ним приводятся все диски
REC = json.load(open(f'{HERE}/blink.json', encoding='utf8'))
CLEAR = ('glass', 'lens', 'lensr', 'lenso')
# сколько треугольников у своей машины и у соперника (кузов без колёс)
BUD0, BUD1 = 86000, 20000
# чему доставать больше: доля важности материала
SHARE = dict(paint1=3.2, paint2=2.4, glass=1., chrome=1.2, gloss=1., trim=1., carbon=1., gap=.5, inner=.4, accent=.8, head=1.2, brake=1., lens=.8, lensr=.8, lenso=.6, signal=.6, mirror=.6, pipe=1.)
FAR_OFF = ('accent', 'lens', 'mirror', 'lenso') # чего у соперника нет: издали не видно


def lum(c): return .3 * c[0] + .6 * c[1] + .1 * c[2]
def lin(v): return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
def srgb(v): return np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055)
def like(n, pat): return n == pat or fnmatch.fnmatchcase(n, pat)


class Src:
    """исходник: россыпь треугольников с подматериалами. Подматериал это материал, а у раскрашенных картинкой ещё и цвет: «Main#2»"""

    def __init__(s, i):
        s.i, s.r = i, REC[i]
        s.t0 = time.time()
        s.g = g = blinkio.Glb(f"{SRC}/{s.r['file']}.glb")
        s.P, s.N, s.U, s.O = g.P, g.N, g.U, g.O
        s.img = {}
        s.colors()
        s.stay()

    def say(s, *a): print(f'{s.i} [{time.time() - s.t0:.0f} с]', *a, flush=True)

    def pic(s, k):
        """картинка числами 0…255, строка 0 сверху, как в glTF"""
        if k not in s.img:
            f = s.g.image(k, f'{WORK}/tex_{s.i}')
            m = bpy.data.images.load(f)
            w, h = m.size
            a = np.empty(w * h * 4, 'f4')
            m.pixels.foreach_get(a)
            bpy.data.images.remove(m)
            s.img[k] = np.round(a.reshape(h, w, 4)[::-1] * 255).astype('u1')
        return s.img[k]

    def pick(s, k, uv):
        a = s.pic(k)
        h, w = a.shape[:2]
        return a[np.floor((uv[..., 1] % 1) * h).astype(int) % h, np.floor((uv[..., 0] % 1) * w).astype(int) % w]

    def colors(s):
        """подматериалы: у каждого цвет, прозрачность, металл, шероховатость. tx: грань с настоящим рисунком, её цвет одним числом не передать"""
        g = s.g
        n = len(s.P)
        s.sub = np.zeros(n, 'i4')
        s.tx = np.zeros(n, bool)
        s.S = []
        B = np.array([[.34, .33, .33], [.8, .1, .1], [.1, .8, .1], [.1, .1, .8], [.5, .45, .05], [.05, .5, .45], [.45, .05, .5]])
        for k, m in enumerate(g.mats):
            f = np.nonzero(g.M == k)[0]
            if not len(f):
                continue
            ref = m['base'] or (m['emt'] if m['em'] else None)
            if not ref:
                s.sub[f] = len(s.S)
                s.S.append(dict(name=m['name'], c=np.array(m['col'][:3]), a=m['col'][3] * (1 - .8 * m['trans']) if m['alpha'] == 'BLEND' or m['trans'] else 1., metal=m['metal'], rough=m['rough'], em=m['em'], emc=m['emc'], two=m['two'], img=None))
                continue
            uv = np.einsum('sk,fkd->fsd', B, s.U[f].astype('f8'))
            q = s.pick(ref[0], uv).astype('f4') / 255
            d = np.abs(q[:, :, :3] - q[:, :1, :3]).max((1, 2))
            mean = q.mean(1)
            t = d > .15
            ta = np.array([.05 < x for x in np.ptp(q[:, :, 3], axis=1)]) & (m['alpha'] != 'OPAQUE')
            c = np.c_[lin(mean[:, :3]) * m['col'][:3], mean[:, 3] * m['col'][3]]
            mr = np.tile([1., m['rough'], m['metal']], (len(f), 1))
            if m['mr']:
                e = s.pick(m['mr'][0], uv[:, 0]).astype('f4') / 255
                mr[:, 1] *= e[:, 1]
                mr[:, 2] *= e[:, 2]
            key = np.c_[np.round(srgb(c[:, :3]) * 4), np.clip(np.floor(c[:, 3] * 2.2), 0, 2) if m['alpha'] != 'OPAQUE' else np.full(len(f), 2), mr[:, 2] > .5, np.clip(mr[:, 1] * 3, 0, 2).astype(int)].astype(int)
            u, r = np.unique(key, axis=0, return_inverse=True)
            r = r.ravel()
            ar = np.linalg.norm(np.cross(s.P[f, 1] - s.P[f, 0], s.P[f, 2] - s.P[f, 0]), axis=1)
            A = np.bincount(r, ar)
            big = np.argsort(-A)[:14]
            big = big[A[big] > A.sum() * .002]
            C = np.array([(np.r_[srgb(c[r == b, :3]), c[r == b, 3:], mr[r == b, 1:]] if False else np.r_[srgb(np.average(c[r == b, :3], axis=0, weights=ar[r == b])), np.average(c[r == b, 3], weights=ar[r == b]), np.average(mr[r == b, 1:], axis=0, weights=ar[r == b])]) for b in big])
            to = {b: j for j, b in enumerate(big)}
            near = np.array([to[j] if j in to else int(np.argmin((np.abs(C - np.r_[srgb(c[r == j, :3]).mean(0), c[r == j, 3].mean(), mr[r == j, 1:].mean(0)]) * [1, 1, 1, 1.5, .5, .5]).sum(1))) for j in range(len(u))])
            j0 = len(s.S)
            s.sub[f] = j0 + near[r]
            s.tx[f] = t | ta
            for j, b in enumerate(big):
                s.S.append(dict(name=f"{m['name']}#{j}", c=lin(C[j, :3]), a=C[j, 3] if m['alpha'] == 'BLEND' else (1. if C[j, 3] > .4 else .2), metal=C[j, 5], rough=C[j, 4], em=m['em'], emc=m['emc'], two=m['two'], img=ref[0], emt=m['emt'][0] if m['emt'] else None))
        for p, c in s.r.get('tint', {}).items(): # цвет, которого в модели нет: белая заглушка вместо картинки
            for x in s.S:
                if like(x['name'], p): x['c'] = lin(np.array([int(c[j:j + 2], 16) / 255 for j in (0, 2, 4)]))
        s.say(f'{n} треугольников, материалов {len(g.mats)}, с оттенками {len(s.S)}, предметов {len(g.obj)}')

    # ---------- куски и колёса
    def boxes(s, c, P=None):
        P = s.P if P is None else P
        n = c.max() + 1
        o = np.argsort(c, kind='stable')
        st = np.searchsorted(c[o], np.arange(n))
        a = P[o]
        return np.minimum.reduceat(a.min(1), st), np.maximum.reduceat(a.max(1), st), np.bincount(c, minlength=n)

    def stay(s):
        """ищет четыре шины, ставит машину на колёса носом вперёд и в настоящий размер"""
        P = s.P
        z = np.ptp(P.reshape(-1, 3)[::7], axis=0).max()
        s.c = c = blinkio.pieces(P, s.O * 0 if s.r.get('join') else s.O, z * 2e-6) # join: шина порезана на предметы, соединяем по точкам
        lo, hi, cnt = s.boxes(c)
        e = hi - lo
        m = (lo + hi) / 2
        D = e[:, 1]
        h1, h2 = np.maximum(e[:, 0], e[:, 2]), np.minimum(e[:, 0], e[:, 2])
        k = np.nonzero((cnt >= 24) & (D > z * .004) & (np.abs(h1 / np.maximum(D, 1e-9) - 1) < .18) & (h2 < .97 * D) & (h2 > .08 * D))[0]
        by = np.argsort(c, kind='stable')
        st = np.searchsorted(c[by], np.arange(c.max() + 2))
        ring = []
        for j in k: # круглое: ни одна точка не дальше половины высоты от оси
            q = P[by[st[j]:st[j + 1]]].reshape(-1, 3) - m[j]
            ax = 2 if e[j, 2] > e[j, 0] else 0
            r = np.hypot(q[:, 1], q[:, ax])
            if r.max() < .56 * D[j] and np.median(r) > .27 * D[j]:
                ring.append(j)
        ring = np.array(ring, int)
        s.hub = None
        for d in sorted(set(np.round(D[ring], 6)), reverse=True):
            q = ring[(D[ring] <= d * 1.0001) & (D[ring] > .84 * d)]
            G = []
            for j in q[np.argsort(-D[q])]: # одинаковые места одним
                if not any(np.linalg.norm(m[j] - m[x]) < .4 * d for x in G): G.append(j)
            if not 4 <= len(G) <= 9: continue
            best = None
            for a in __import__('itertools').combinations(G, 4):
                p = m[list(a)]
                _, sv, vt = np.linalg.svd(p - p.mean(0)) # машина бывает и наклонена: колёса лежат в своей плоскости
                if sv[2] > .10 * d or abs(vt[2][1]) < .88: continue
                w = (p - p.mean(0)) @ vt[:2].T
                L = np.linalg.norm(w, axis=1)
                if L.max() / max(L.min(), 1e-9) > 1.12: continue
                o = np.argsort(np.arctan2(w[:, 1], w[:, 0]))
                w = w[o]
                x, y = np.linalg.norm(w[0] - w[1]), np.linalg.norm(w[1] - w[2])
                b, t = max(x, y), min(x, y)
                if not (3 < b / d < 6.2 and 1.6 < t / d < 3.6): continue
                sc = L.std() / L.mean() + abs(b / d - 4.1) * .02
                if best is None or sc < best[0]: best = (sc, [a[v] for v in o], x > y)
            if best:
                s.hub = best
                break
        if s.hub is None:
            raise SystemExit(f'{s.i}: четыре колеса не нашлись')
        _, a, lng = s.hub
        p = m[a]
        A, B = (p[[0, 3]], p[[1, 2]]) if lng else (p[[0, 1]], p[[2, 3]]) # две оси
        up = np.linalg.svd(p - p.mean(0))[2][2]
        up = up * np.sign(up[1])
        if up[1] > .9995: up = np.array([0, 1., 0])
        else: s.say(f'модель стояла с наклоном {math.degrees(math.acos(min(1, up[1]))):.1f}°, выровнена')
        f = A.mean(0) - B.mean(0)
        f -= up * (f @ up)
        wb = np.linalg.norm(f)
        f /= wb
        mid = p.mean(0)
        f = f * s.nose(f, mid, wb)
        k = s.r['wb'] * SC / wb
        M = np.array([np.cross(up, f), up, f])
        y0 = min(float((P[by[st[j]:st[j + 1]]].reshape(-1, 3) @ up).min()) for j in a)
        s.P = (((P.astype('f8') - mid) @ M.T - [0, y0 - mid @ up, 0]) * k).astype('f4')
        s.N = (s.N.astype('f8') @ M.T).astype('f4')
        # всё чужое рядом: пол, подставка, вторая машина, надписи
        lo, hi, cnt = s.boxes(c)
        m, e = (lo + hi) / 2, hi - lo
        far = (np.abs(m[:, 0]) > 1.45) | (np.abs(m[:, 2]) > 3.4) | (e[:, 0] > 2.7) | (e[:, 2] > 6.8) | (hi[:, 1] < .035) | (lo[:, 1] > 2.6)
        s.live = ~far[c]
        for pat in s.r.get('drop', []):
            s.live &= ~np.array([like(o.split('/')[-1], pat) or like(o, pat) for o in s.g.obj])[s.O]
        if far.any():
            z = collections.Counter()
            for j in np.nonzero(far)[0]: z[s.g.obj[s.O[by[st[j]]]].split('/')[-1]] += int(cnt[j])
            s.say('лишнее вокруг машины убрано:', dict(z.most_common(6)))
        A = s.P[s.live].reshape(-1, 3)[:, 2]
        a_, b_ = np.percentile(A, .02), np.percentile(A, 99.98)
        s.P[:, :, 2] -= (a_ + b_) / 2
        # кузов ровно между колёсами: ось модели и середина колёс расходятся на сантиметры
        # и точно вдоль дороги: у повёрнутых колёс ось уходит на градус-другой. Середины сечений кузова дают прямую
        A = s.P[s.live].reshape(-1, 3)
        A = A[(A[:, 1] > .3) & (A[:, 1] < .75)]
        L = []
        for z_ in np.arange(-1.9, 1.95, .1):
            q = A[np.abs(A[:, 2] - z_) < .05][:, 0]
            if len(q) > 20: L.append((z_, (q.min() + q.max()) / 2))
        L = np.array(L)
        sl = np.array([(b_[1] - a_[1]) / (b_[0] - a_[0]) for i_, a_ in enumerate(L) for b_ in L[i_ + 1:] if b_[0] - a_[0] > .8])
        yaw = float(np.median(sl)) if len(sl) else 0.
        dx = float(np.median(L[:, 1] - yaw * L[:, 0])) if len(L) else 0.
        if .0015 < abs(yaw) < .08:
            t = math.atan(yaw)
            M = np.array([[math.cos(t), 0, -math.sin(t)], [0, 1, 0], [math.sin(t), 0, math.cos(t)]])
            s.P = (s.P.astype('f8') @ M.T).astype('f4')
            s.N = (s.N.astype('f8') @ M.T).astype('f4')
            s.say(f'кузов выпрямлен на {math.degrees(t):.2f}°')
        s.lo, s.hi, s.cnt = s.boxes(c)
        s.wheels(a)
        if .004 < abs(dx) < .12:
            s.P[s.wh < 0, :, 0] -= dx
            s.lo, s.hi, s.cnt = s.boxes(c)
            s.say(f'кузов сдвинут на середину: {dx * 100:.1f} см')
        if s.r.get('lift'): # машина в модели «на пузе», шина стоит в крыле: приподнимаем кузов над колёсами
            s.P[s.wh < 0, :, 1] += s.r['lift']
            s.lo, s.hi, s.cnt = s.boxes(c)

    def nose(s, f, mid, wb):
        """куда смотрит нос: по именам деталей, цвету фонарей и прозрачным фарам, а не по оси файла"""
        if 'flip' in s.r:
            return s.r['flip'] * (1 if f[2] > 0 or (abs(f[2]) < 1e-6 and f[0] > 0) else -1)
        z = (s.P.mean(1) - mid) @ f / wb # -0,8…0,8
        ar = np.linalg.norm(np.cross(s.P[:, 1] - s.P[:, 0], s.P[:, 2] - s.P[:, 0]), axis=1)
        v = 0
        why = []
        F = re.compile(r'front|head_?l|bonnet|hood|grill|windshield|capo|_f[lr]?(_|\.|$)', re.I)
        B = re.compile(r'rear|back|tail|trunk|boot|exhaust|brake_?light|stop|spoiler|diff|_r[lr](_|\.|$)', re.I)
        nm = [o.split('/')[-1] for o in s.g.obj]
        a = np.array([bool(F.search(n)) - bool(B.search(n)) for n in nm])[s.O] + np.array([bool(F.search(x['name'])) - bool(B.search(x['name'])) for x in s.S])[s.sub]
        w = ar * (np.abs(z) < 1.2)
        if (w * (a > 0)).sum() > 0 and (w * (a < 0)).sum() > 0:
            q = np.average(z, weights=w * (a > 0) + 1e-12) - np.average(z, weights=w * (a < 0) + 1e-12)
            v += np.clip(q * 3, -1.5, 1.5)
            why.append(f'имена {q:+.2f}')
        tot = np.bincount(s.sub, ar, minlength=len(s.S))
        red = np.array([x['c'][0] > .06 and max(x['c'][1:]) < .3 * x['c'][0] or (x['em'] > 0 and x['emc'][0] > .2 and max(x['emc'][1:]) < .3 * x['emc'][0]) for x in s.S]) & (tot < .2 * tot.sum())
        end = (np.abs(z) > .62) & (np.abs(z) < 1.1) & red[s.sub]
        if end.any():
            q = np.average(np.sign(z[end]), weights=ar[end])
            v -= q
            why.append(f'красное {q:+.2f}')
        g = np.array([x['a'] < .9 for x in s.S])[s.sub] & (np.abs(z) < 1.1)
        if g.any(): # стёкла: прозрачное у самых краёв чаще фары
            e = g & (np.abs(z) > .62)
            if e.any():
                q = np.average(np.sign(z[e]), weights=ar[e])
                v += .4 * q
                why.append(f'прозрачное {q:+.2f}')
        v += .3 * (1 if f[2] > .5 else -1 if f[2] < -.5 else 0)
        s.say('нос:', ', '.join(why) or 'признаков нет', '-> уверенность %.1f' % abs(v))
        return 1 if v >= 0 else -1

    def wheels(s, a):
        """по углам: ось, радиус, ширина. Куски, целиком лежащие внутри шины, это колесо"""
        P, c = s.P, s.c
        s.H = []
        s.wh = np.full(len(P), -1, 'i1')
        for j in a:
            q = P[c == j].reshape(-1, 3).astype('f8')
            m = (q.min(0) + q.max(0)) / 2
            w, v = np.linalg.eigh(np.cov((q - m).T))
            ax = v[:, 0] * np.sign(v[0, 0])
            if abs(ax[0]) < .75: ax = np.array([1., 0, 0]) # до 40 градусов это вывернутое колесо, дальше ось найдена неверно
            t = (q - m) @ np.cross(ax, [0, 1., 0]) # шина бывает сплющена у земли: радиус берём вдоль машины
            r = max(np.ptp(q[:, 1]), np.ptp(t)) / 2
            m[1] = q[:, 1].max() - r
            s.H.append(dict(m=m, R=r, ax=ax, side=1 if m[0] > 0 else -1, front=bool(m[2] > 0)))
        s.H.sort(key=lambda h: (-h['front'], -h['side']))
        def inside(k, h, r_, w_):
            """у каких кусков все точки внутри цилиндра вокруг оси: доля радиуса r_, полуширина w_"""
            f = np.nonzero((np.abs(P.mean(1) - h['m']) < [.36, h['R'] * 1.25, h['R'] * 1.25]).all(1))[0]
            d = P[f].astype('f8') - h['m']
            x = d @ h['ax']
            r = np.linalg.norm(d - x[..., None] * h['ax'], axis=2)
            n = c.max() + 1
            R_, X_, N_ = np.zeros(n), np.zeros(n), np.bincount(c[f], minlength=n)
            np.maximum.at(R_, c[f], r.max(1)); np.maximum.at(X_, c[f], np.abs(x).max(1))
            ok = (N_ == s.cnt) & (R_ < h['R'] * r_) & (X_ < w_)
            return f[ok[c[f]]]
        for k, h in enumerate(s.H): s.wh[inside(k, h, 1.04, .30)] = k
        # материал, который живёт только в колёсах, весь колёсный: протектор и буквы бывают чуть больше самой шины
        g = np.zeros(len(P), 'i1') - 1
        for k, h in enumerate(s.H): g[inside(k, h, 1.24, .34)] = k
        n = len(s.S)
        A = np.bincount(s.sub[s.live], minlength=n)
        q = np.bincount(s.sub[s.live & (g >= 0)], minlength=n) > .97 * np.maximum(A, 1)
        f = q[s.sub] & (g >= 0)
        s.wh[f] = g[f]
        for k, h in enumerate(s.H): # точная середина и радиус по всему колесу
            d = P[s.wh == k].reshape(-1, 3).astype('f8') - h['m']
            t = np.cross(h['ax'], [0, 1., 0])
            u, y = d @ t, d[:, 1]
            r = (np.percentile(u, 99.9) - np.percentile(u, .1)) / 2
            h['m'] = h['m'] + t * (np.percentile(u, 99.9) + np.percentile(u, .1)) / 2 + [0, np.percentile(y, 99.9) - r, 0]
            h['R'] = float(r)
        for a_, b_ in ((0, 1), (2, 3)): # левое и правое одинаковы
            r = max(s.H[a_]['R'], s.H[b_]['R'])
            x = (s.H[a_]['m'][0] - s.H[b_]['m'][0]) / 2
            z = (s.H[a_]['m'][2] + s.H[b_]['m'][2]) / 2
            for j, sg in ((a_, 1), (b_, -1)): s.H[j].update(R=r, x=float(sg * x), z=float(z))
        s.live &= s.wh < 0
        s.say('колёса:', [(round(h['x'], 3), round(h['z'], 3), 'R', round(h['R'], 3), 'поворот', round(math.degrees(math.atan2(-h['ax'][2], h['ax'][0])), 1)) for h in s.H], 'граней', np.bincount(s.wh[s.wh >= 0], minlength=4).tolist())


# ---------- чем что считать
def names(x, *w): return re.search('|'.join(w), x, re.I)
def guess(x, st):
    """вид поверхности по имени, цвету и месту. st: центр, доля площади, насколько высоко"""
    n, c, a, me, ro = x['name'], x['c'], x['a'], x['metal'], x['rough']
    L = lum(c)
    z, y, H = st['z'], st['y'], st['H']
    red = c[0] > .05 and max(c[1:]) < .15 * c[0]
    org = c[0] > .15 and .15 <= c[1] / c[0] < .75 and c[2] < .3 * c[0]
    er = x['em'] > 0 and x['emc'][0] > .3 and max(x['emc'][1:]) < .4 * x['emc'][0]
    if names(n, 'plate', 'номер', 'licen') and not names(n, 'light'): return 'plate'
    if a < .93 or names(n, 'glass', 'window', 'windshield', 'стекл', 'vidro', 'vitre'):
        if y > .55 * H and abs(z) < 1.75 or (names(n, 'window', 'windshield') and y > .5 * H): return 'glass'
        if red or names(n, 'red'): return 'lensr'
        if org or names(n, 'orange', 'amber'): return 'lenso'
        return 'lens' if y < .7 * H else 'glass'
    if names(n, 'orange.*(light|glass)', 'signal', 'blinker', 'indicator'): return 'signal'
    if (er or (red and names(n, 'light', 'lamp', 'tail', 'stop', 'brake'))) and z < 0: return 'brake'
    if x['em'] > 0 and lum(x['emc']) > .1: return 'head' if z > 1 else 'signal' if org else 'brake' if z < -1 and red else 'head' if z > .8 else 'trim'
    if abs(z) > 1.4 and ro < .4 and (red and z < 0 or org): return 'brake' if red else 'signal'
    if names(n, 'light.?inner', 'reflector', 'headl', 'head_l', 'lamp'): return 'chrome'
    if names(n, 'carbon', 'карбон'): return 'carbon'
    if names(n, 'mirror') and me > .5 and ro < .1: return 'mirror'
    if names(n, 'exhaust', 'muffler', 'pipe', 'выхл'): return 'pipe'
    if names(n, 'interior', 'leather', 'fabric', 'seat', 'dash', 'carpet', 'салон', 'cloth', 'alcantara'): return 'accent'
    if names(n, 'chrome') or (me > .7 and ro < .3 and L > .3) or (me > .5 and ro < .15 and L > .4): return 'chrome'
    if st.get('blind') and L < .05 and ro < .2 and y > .6 * H and abs(z) < 1.6: return 'glass' # окна без прозрачности
    if L < .06: return 'gloss' if ro < .25 else 'trim'
    return 'trim'


def guess_wheel(x, st):
    """st: края по радиусу r0…r1 в долях шины, off насколько центр сбит с оси, w толщина, xo наружный край"""
    n, L = x['name'], lum(x['c'])
    if names(n, 'calip', 'суппорт'): return 'caliper'
    if st['r1'] > .93 and L < .08 and (x['rough'] > .45 or names(n, 'tyre', 'tire', 'rubber', 'шина')): return 'tyre'
    if names(n, 'disc', 'disk', 'rotor') and st['r1'] < .8: return 'disc'
    if .3 < st['r1'] < .82 and st['off'] > .16: return 'caliper' # стоит с одной стороны оси и не крутится
    if .4 < st['r1'] < .74 and st['w'] < .36: return 'disc'
    if names(n, 'bolt', 'nut', 'lug') or (x['metal'] > .7 and x['rough'] < .15 and L > .3): return 'chrome'
    if L < .06 and x['metal'] < .3 and st['r1'] < .9: return 'trim'
    return 'rim'


def same(x, m):
    """тот же материал краски, только с потёртостью: оттенок близкий"""
    if x['name'].split('#')[0] != m['name'].split('#')[0]: return False
    a, b = srgb(x['c']), srgb(m['c'])
    return np.abs(a - b).max() < .16 or np.abs(a / max(a.max(), .02) - b / max(b.max(), .02)).max() < .3


def rule(s, x, z):
    """запись из blink.json: точное имя или шаблон. «a/b» значит спереди a, сзади b"""
    for p, t in s.r.get('mat', {}).items():
        if like(x['name'], p):
            return t.split('/')[0 if z > 0 else 1] if '/' in t else t
    return None


def sort(s):
    """материал игры для каждой грани. Возвращает список видов и номер вида у грани"""
    P = s.P
    ar = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2
    ce = P.mean(1)
    s.ar, s.ce = ar, ce
    H = s.size()
    rows, cat = [], np.full(len(P), 'x', 'U8')
    s.blind = not any(x['a'] < .93 and ar[s.live & (s.sub == k) & (ce[:, 1] > .6 * H)].sum() > .5 for k, x in enumerate(s.S))
    n = len(s.S)
    body = s.live
    # краска: самая большая непрозрачная нечёрная поверхность снаружи
    A = np.bincount(s.sub[body], ar[body], minlength=n)
    up = np.bincount(s.sub[body], (ar * (np.abs(ce[:, 0]) > .55))[body], minlength=n) + np.bincount(s.sub[body], (ar * (ce[:, 1] > .75))[body], minlength=n)
    sc = [A[k] + up[k] if x['a'] > .93 and not names(x['name'], 'interior', 'leather', 'fabric', 'plastic', 'under', 'glass', 'chrome', 'seat', 'rubber', 'tire', 'tyre', 'black') else 0 for k, x in enumerate(s.S)]
    for k, x in enumerate(s.S):
        if names(x['name'], 'paint', 'body', 'kaross', 'lack', 'краск'): sc[k] *= 2.5
        if lum(x['c']) < .02: sc[k] *= .5
    main = int(np.argmax(sc))
    s.main = s.S[main]
    for k, x in enumerate(s.S):
        f = np.nonzero(body & (s.sub == k))[0]
        if len(f):
            w = ar[f] + 1e-12
            for part, g in (('', f),) if not any('/' in t and like(x['name'], p) for p, t in s.r.get('mat', {}).items()) else ((' перед', f[ce[f, 2] > 0]), (' зад', f[ce[f, 2] <= 0])):
                if not len(g): continue
                w = ar[g] + 1e-12
                st = dict(z=float(np.average(ce[g, 2], weights=w)), y=float(np.average(ce[g, 1], weights=w)), H=H)
                t = rule(s, x, 1 if part != ' зад' else -1)
                own = t is not None
                if t is None:
                    if k == main or same(x, s.main): t = 'paint1'
                    elif names(x['name'], 'paint', 'body') and x['a'] > .93 and lum(x['c']) > .02: t = 'paint2'
                    else: # фары и фонари судим по кускам: спереди и сзади один материал значит разное
                        t = None
                        q = ((s.lo + s.hi) / 2)[s.c[g]] # середина куска, а не грани: одна деталь не распадается
                        zone = np.where(np.abs(q[:, 2]) < 1.55, 0, np.sign(q[:, 2])).astype(int) * 2 + (q[:, 1] > .6 * H)
                        for zz in np.unique(zone):
                            h = g[zone == zz]
                            sz = dict(z=float(np.average(ce[h, 2], weights=ar[h] + 1e-12)), y=float(np.average(ce[h, 1], weights=ar[h] + 1e-12)), H=H, blind=s.blind)
                            tt = guess(x, sz)
                            cat[h] = tt
                            t = tt if t is None else t if t == tt else t + ',' + tt
                        rows.append((A[k], x, part, t, own, st, len(g), s.tx[g].mean()))
                        continue
                cat[g] = t
                rows.append((A[k], x, part, t, own, st, len(g), s.tx[g].mean()))
    # колёса: свои правила, место считаем от оси
    wr = []
    for k, x in enumerate(s.S):
        f = np.nonzero((s.wh >= 0) & (s.sub == k))[0]
        if not len(f): continue
        g, h = f[s.wh[f] == 0], s.H[0]
        if not len(g): g, h = f[s.wh[f] == 2], s.H[2]
        if not len(g): g, h = f, s.H[s.wh[f[0]]]
        d = P[g].astype('f8') - h['m']
        x_ = d @ h['ax'] * h['side']
        d = d - (d @ h['ax'])[..., None] * h['ax']
        r = np.linalg.norm(d, axis=2) / h['R']
        off = float(np.linalg.norm(np.average(d.mean(1), axis=0, weights=ar[g] + 1e-12)) / h['R'])
        st = dict(r0=float(r.min()), r1=float(r.max()), off=off, w=float(np.ptp(x_) / h['R']), xo=float(x_.max() / h['R']), back=float(np.average(x_.mean(1), weights=ar[g] + 1e-12)) < .12 * h['R'])
        t = next((t for p, t in s.r.get('wheel', {}).items() if like(x['name'], p)), None)
        own = t is not None
        t = t or guess_wheel(x, st)
        cat[f] = t
        wr.append((len(f), x, t, own, st))
    # точечные правила: предмет, материал, место
    for q in s.r.get('fix', []):
        f = s.wh >= 0 if q.get('w') else s.live.copy()
        if 'm' in q: f &= np.array([like(x['name'], q['m']) for x in s.S])[s.sub]
        if 'o' in q: f &= np.array([like(o.split('/')[-1], q['o']) for o in s.g.obj])[s.O]
        if 'box' in q: # центр куска внутри: x по модулю
            m = (s.lo + s.hi) / 2
            b = q['box']
            f &= ((np.abs(m[:, 0]) >= b[0]) & (np.abs(m[:, 0]) <= b[1]) & (m[:, 1] >= b[2]) & (m[:, 1] <= b[3]) & (m[:, 2] >= b[4]) & (m[:, 2] <= b[5]))[s.c]
        if 'face' in q: # то же по каждой грани
            b = q['face']
            f &= (np.abs(ce[:, 0]) >= b[0]) & (np.abs(ce[:, 0]) <= b[1]) & (ce[:, 1] >= b[2]) & (ce[:, 1] <= b[3]) & (ce[:, 2] >= b[4]) & (ce[:, 2] <= b[5])
        if 'r' in q: # у колеса: докуда от оси достаёт кусок, в долях радиуса
            d = np.zeros(len(s.cnt))
            for k_, h in enumerate(s.H):
                g = np.nonzero(s.wh == k_)[0]
                v = P[g].astype('f8') - h['m']
                np.maximum.at(d, s.c[g], np.linalg.norm(v - (v @ h['ax'])[..., None] * h['ax'], axis=2).max(1) / h['R'])
            f &= ((d >= q['r'][0]) & (d <= q['r'][1]))[s.c]
        if 'c' in q: f &= cat == q['c']
        if q.get('to'): cat[f] = q['to']
        if 'pan' in q: s.pin.append((f, q['pan']))
    s.live &= cat != 'x'
    s.wh[(s.wh >= 0) & (cat == 'x')] = -1
    s.cat = cat
    s.rows, s.wrows = rows, wr
    return cat


def size(s):
    """высота крыши и концы кузова без зеркал и антенны"""
    q = s.P[s.live].reshape(-1, 3)
    s.L = [float(np.percentile(q[:, 2], 99.97)), float(np.percentile(q[:, 2], .03))]
    r = q[(np.abs(q[:, 0]) < .55) & (np.abs(q[:, 2]) < 1.2)]
    h = np.histogram(r[:, 1], 200, (0, 2.6))
    k = np.nonzero(h[0] > len(r) * .0015)[0]
    s.Ht = float(h[1][k[-1] + 1]) if len(k) else float(q[:, 1].max())
    return s.Ht
Src.size = size


def short(n, w=34): return n if len(n) <= w else n[:7] + '…' + n[8 - w:] # у длинных имён важен конец


def table(s):
    print(f"{'материал':34s} {'в игре':16s} {'м2':>6s} {'граней':>7s} {'цвет':14s} проз мет шер  рис  место z, y")
    for a, x, part, t, own, st, n, tx in sorted(s.rows, key=lambda r: -r[0]):
        print(f"{short(x['name'] + part):34s} {('=' if own else ' ') + t:16s} {a:6.2f} {n:7d} {' '.join('%.2f' % v for v in x['c']):14s} {x['a']:.2f} {x['metal']:.1f} {x['rough']:.2f} {tx:4.0%} {st['z']:+.2f} {st['y']:.2f}{' светит' if x['em'] else ''}")
    print('колёса:')
    for n, x, t, own, w in sorted(s.wrows, key=lambda r: -r[0]):
        print(f"{short(x['name']):34s} {('=' if own else ' ') + t:16s} {n:14d} {' '.join('%.2f' % v for v in x['c']):14s} {x['metal']:.1f} {x['rough']:.2f} радиус {w['r0']:.2f}…{w['r1']:.2f} сбит {w['off']:.2f} толщина {w['w']:.2f} наружу {w['xo']:.2f}")


# ---------- снимок без видеокарты: лучи по сетке
VIEW = dict(a=(38, 14), b=(142, 16), s=(90, 5), t=(60, 55), f=(4, 8), r=(176, 8), u=(50, -28), w=(75, 6), c=(180, 6))
SHOW = dict(paint1=(.75, .05, .04), paint2=(.1, .2, .8), glass=(.05, .1, .13), trim=(.05, .05, .055), gloss=(.02, .02, .03), gap=(.01, .01, .01), inner=(.02, .02, .02), chrome=(.6, .62, .65), mirror=(.8, .8, .9), carbon=(.08, .08, .09), accent=(.35, .18, .08), head=(1, 1, .8), brake=(1, .05, .02), signal=(1, .45, 0),
            lens=(.5, .7, .9), lensr=(.6, .1, .1), lenso=(.9, .5, .1), pipe=(.6, .4, .2), tex=(.9, .2, .9), texe=(.9, .5, .9), plate=(1, 1, .3), tyre=(.03, .03, .03), rim=(.45, .46, .5), disc=(.4, .4, .42), caliper=(.9, .7, 0), nut=(.7, .1, .1), x=(0, 1, 0))
def peek(P, T, C, path, views, w=560, zoom=None, clear=None, col=None):
    """P точки, T грани, C цвет грани"""
    b = BVHTree.FromPolygons(P.tolist(), T.tolist(), epsilon=0)
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    rows = []
    h = int(w * .5)
    for v in views:
        an, el = (math.radians(q) for q in VIEW[v])
        d = np.array([math.sin(an) * math.cos(el), math.sin(el), math.cos(an) * math.cos(el)])
        t = np.array([0, .58, 0]) if not zoom else np.array(zoom[:3])
        R = 5.4 / 2 if not zoom else zoom[3]
        x = np.cross([0, 1, 0], d); x /= np.linalg.norm(x)
        y = np.cross(d, x)
        I = np.zeros((h, w, 3), 'f4')
        I[:] = (.32, .35, .4)
        dv = Vector(-d)
        L = np.array([.35, .8, .45]); L /= np.linalg.norm(L)
        for r in range(h):
            for q in range(w):
                o = t + d * 8 + x * ((q + .5) / w - .5) * 2 * R + y * (.5 - (r + .5) / h) * R
                a = b.ray_cast(Vector(o), dv, 20)
                tr = 1.
                cl = np.zeros(3)
                for _ in range(4):
                    if a[0] is None: cl += tr * I[0, 0]; tr = 0; break
                    k = a[2]
                    n = fn[k]
                    sh = .25 + .75 * max(0, abs(n @ L)) if n @ d > 0 else .12
                    s_ = max(0, (2 * (n @ L) * n - L) @ d) ** 24 * .5
                    if clear is not None and clear[k]:
                        cl += tr * .55 * (C[k] * sh + s_); tr *= .45
                        a = b.ray_cast(a[0] + dv * 1e-3, dv, 20)
                        continue
                    cl += tr * (C[k] * sh + s_ * .6); tr = 0
                    break
                I[r, q] = cl + tr * C[k] * .3 if tr else cl
        rows.append(I)
    k = 2 if len(rows) > 1 else 1
    while len(rows) % k: rows.append(np.zeros_like(rows[0]))
    I = np.concatenate([np.concatenate(rows[q:q + k], 1) for q in range(0, len(rows), k)], 0)
    H_, W_ = I.shape[:2]
    m = bpy.data.images.new('p', W_, H_)
    a = np.ones((H_, W_, 4), 'f4')
    a[:, :, :3] = srgb(np.clip(I, 0, 1))
    m.pixels.foreach_set(a[::-1].ravel())
    m.filepath_raw = path
    m.file_format = 'JPEG' if path.endswith('jpg') else 'PNG'
    m.save()
    bpy.data.images.remove(m)


def look(i, views='abfr'):
    s = Src(i)
    s.pin = []
    sort(s)
    table(s)
    print('высота', round(s.Ht, 3), 'длина', round(s.L[0] - s.L[1], 3), 'в жизни', round((s.L[0] - s.L[1]) / SC, 3), 'предметы:', ', '.join(sorted({o.split('/')[-1] for o in s.g.obj}))[:1500])
    f = np.nonzero((s.live | (s.wh >= 0)) & (s.cat != 'x'))[0]
    if len(f) > 900000: f = f[(s.wh[f] < 0) | (np.arange(len(f)) % 4 == 0)]
    C = np.array([SHOW.get(t, (0, 1, 0)) for t in s.cat[f]])
    peek(s.P[f].reshape(-1, 3), np.arange(len(f) * 3).reshape(-1, 3), C, f'{WORK}/look_{i}.jpg', views, clear=np.isin(s.cat[f], CLEAR))
    s.say('снимок', f'{WORK}/look_{i}.jpg')


def lumps(i, pat, *more):
    """куски одного материала или предмета списком: где лежит каждый. Отсюда берут пределы box для записи fix"""
    s = Src(i)
    s.pin = []
    sort(s)
    for p in (pat, *more):
        f = np.nonzero((s.live | (s.wh >= 0)) & (np.array([like(x['name'], p) for x in s.S])[s.sub] | np.array([like(o.split('/')[-1], p) for o in s.g.obj])[s.O]))[0]
        L = []
        for j in np.unique(s.c[f]):
            g = f[s.c[f] == j]
            q = s.P[g].reshape(-1, 3)
            L.append((float(s.ar[g].sum()), len(g), (s.lo[j] + s.hi[j]) / 2, q.min(0), q.max(0), s.cat[g[0]], s.S[s.sub[g[0]]]['name'], s.g.obj[s.O[g[0]]].split('/')[-1]))
        print(f'{p}: кусков {len(L)}')
        for a, n, c, l, h, t, m, o in sorted(L, key=lambda q: -q[0])[:45]:
            print(f"  {a:6.3f} м2 {n:6d} граней {t:7s} середина {' '.join('%+.2f' % v for v in c)}  x {l[0]:+.2f}…{h[0]:+.2f} y {l[1]:.2f}…{h[1]:.2f} z {l[2]:+.2f}…{h[2]:+.2f}  {short(m, 26)} | {short(o, 30)}")


def zoom(i, *v):
    """снимок по материалам крупно: zoom код вид,x,y,z,размер … виды в VIEW"""
    s = Src(i)
    s.pin = []
    sort(s)
    f = np.nonzero((s.live | (s.wh >= 0)) & (s.cat != 'x'))[0]
    C = np.array([SHOW.get(t, (0, 1, 0)) for t in s.cat[f]])
    for k, q in enumerate(v):
        w, *z = q.split(',')
        peek(s.P[f].reshape(-1, 3), np.arange(len(f) * 3).reshape(-1, 3), C, f'{WORK}/zoom_{i}_{k}.jpg', w, w=900, zoom=[float(e) for e in z], clear=np.isin(s.cat[f], CLEAR))
        s.say('снимок', f'{WORK}/zoom_{i}_{k}.jpg')


def scan(pat='*'):
    """беглый смотр архива: найдутся ли колёса, уверен ли нос, где раскраска картинкой. Строка на модель"""
    import glob
    for p in sorted(glob.glob(f'{SRC}/{pat}.glb')):
        n = os.path.basename(p)[:-4]
        REC['_scan'] = dict(file=n, wb=2.6)
        w = []
        try:
            say, Src.say = Src.say, lambda s, *a: w.append(' '.join(map(str, a)))
            try: s = Src('_scan')
            finally: Src.say = say
            s.pin = []
            sort(s)
            c = collections.Counter()
            for f, k in zip(s.ar[s.live], s.cat[s.live]): c[k] += float(f)
            k = s.live & (s.cat == 'paint1')
            liv = float((s.ar * (s.tx & k)).sum() / max((s.ar * k).sum(), 1e-9))
            red = [str(x['name']) for x in s.S][:0]
            nose = next((x for x in w if x.startswith('нос')), '')
            print(f"{n:32s} {len(s.P) // 1000:5d}к пред {len(s.g.obj):4d} | {nose[-60:]:60s} | краска {c['paint1']:5.1f} м2 рисунком {liv:4.0%} | стекло {c['glass']:4.1f} фары {c['head'] + c['lens']:.2f} стопы {c['brake'] + c['lensr']:.2f} | высота {s.Ht:.2f} длина {s.L[0] - s.L[1]:.2f} шина R {s.H[0]['R']:.3f} | убрано {sum('убрано' in x for x in w)}", flush=True)
        except (SystemExit, Exception) as e: print(f'{n:32s} НЕ ВЫШЛО: {str(e)[:150]}', flush=True)


if __name__ == '__main__':
    import faulthandler
    if os.environ.get('SLOW'): faulthandler.dump_traceback_later(float(os.environ['SLOW']), repeat=True) # где застряло: SLOW=30 bash run.sh …
    a = sys.argv[sys.argv.index('--') + 1:]
    if a[0] == 'look':
        for i in a[1:]: look(i)
    if a[0] == 'lumps': lumps(*a[1:])
    if a[0] == 'zoom': zoom(*a[1:])
    if a[0] == 'scan': scan(*a[1:])
    if a[0] == 'build':
        sys.modules["blink"] = sys.modules["__main__"]
        import blinkbuild
        for i in a[1:]: blinkbuild.build(i)
