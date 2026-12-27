"""Вступление: режет кадры check/trail.js под музыку (140 ударов в минуту), ставит рывки, вспышки, слова, голос и звук → game/assets/film/intro.webm.
  python -X utf8 tools/film/trail.py путь_к_ffmpeg [sound только звук поверх готовой картинки | fast черновик 960x540 в check/film/draft.mp4]
До этого обязательно rm check/film/t_* check/film/s_* (съёмка дописывает в конец файла, иначе в ролик попадёт прежняя), потом снять:  "s0|filmsnd.js"  "t0@0|trail.js|city" "t1@1|trail.js|les" "t2@2|trail.js|sea" "t3@3|trail.js|red", окно 1920x1080.
Нужны numpy, scipy, opencv, Pillow, fontTools."""
import json, os, subprocess, sys
import cv2, numpy as np
from scipy import signal
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont

R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
S, A = os.path.join(R, 'check', 'film'), os.path.join(R, 'game', 'assets')
FF, how = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else '')
FAST = how == 'fast'
W, H = (960, 540) if FAST else (1920, 1080)
K = W / 1920
FPS, B, SR = 60, 60 / 140, 48000
END = 62.4  # всего долей

# кадр, с какой секунды записи, сколько долей, вход: c рез, l и r рывок вбок, z наезд, f вспышка
CUT = [
    ('city_wheel', 0.10, 2, 'k'), ('city_pipe', 0.10, 1.5, 'z'), ('city_eyes', 0.25, 2.5, 'z'), ('city_go', 0.20, 2, 'f'),
    ('city_word', 0.20, 2, 'f'), ('les_word', 0.20, 2, 'l'), ('sea_word', 0.20, 2, 'r'), ('red_word', 0.20, 2, 'l'),
    ('city_gt3', 0.10, 1, 'f'), ('les_f40', 0.10, 1, 'z'), ('city_W', 0.10, 1, 'r'), ('sea_agera', 0.10, 1, 'z'),
    ('city_r34', 0.10, 1, 'l'), ('les_gall', 0.10, 1, 'z'), ('red_cent', 0.10, 0.5, 'z'), ('sea_nsx', 0.10, 0.5, 'r'), ('red_p1gtr', 0.10, 0.5, 'l'), ('les_hoon', 0.10, 0.5, 'z'),
    ('sea_duel', 0.05, 2.5, 'f'), ('city_back', 0.10, 3, 'r'), ('city_hit', 0.086, 2.5, 'z'),
    ('les_pass', 0.35, 1, 'f'), ('city_nitro', 0.30, 1.5, 'l'), ('red_drg', 0.15, 2.5, 'z'), ('city_pass', 0.45, 1, 'r'), ('red_pass', 0.45, 1, 'l'), ('les_swarm', 0.50, 1, 'z'),
    ('sea_ram', 0.47, 3, 'f'), ('sea_comet', 0.15, 2, 'r'), ('city_jump', 0.35, 3.5, 'z'), ('les_fly', 0.45, 1.5, 'l'), ('red_net', 0.37, 2, 'f'),
    ('city_hero', 0.10, 4, 'k'),
]
LOGO = 56
# слова: (доля, сколько долей, текст, вид)
SAY = [(8, 2, 'ГОРОД', 'big'), (10, 2, 'ЛЕС', 'big'), (12, 2, 'МОРЕ', 'big'), (14, 2, 'КАНЬОН', 'big'), (16, 4, '55', 'num'), (40, 3, 'ПРАВИЛ НЕТ', 'mid'), (45, 3.5, 'ТОЛЬКО СКОРОСТЬ', 'mid')]
HITS = [(8, 1.0), (10, .55), (12, .55), (14, .55), (16, .8), (24, .7), (30, 1.0), (32, .8), (40.03, 1.0), (50, .6), (LOGO, 1.3)]  # удары: вспышка, дрожь, расхождение цветов
VO = [(0, 0.02), (1, None), (2, 16.05), (3, 24.2), (4, 29.35 - 0.6), (5, 40.4), (6, 44.6), (7, 52.6)]  # фраза, доля; вторая режется по словам и ложится на 8, 10, 12, 14
n_ = lambda b: int(round(b * B * FPS))
rng = np.random.default_rng(7)


def dec(q, a, n):
    p = subprocess.Popen([FF, '-v', 'error', '-i', os.path.join(S, f't_{q}.ivf'), '-vf', f'trim={a}:{a + n / FPS + 0.3},setpts=PTS-STARTPTS,scale={W}:{H}:flags=area', '-pix_fmt', 'bgr24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=W * H * 3)
    f = None
    for _ in range(n):
        b = p.stdout.read(W * H * 3)
        if len(b) == W * H * 3: f = np.frombuffer(b, np.uint8).reshape(H, W, 3)
        if f is None: raise SystemExit('нет картинки ' + q)
        yield f
    p.stdout.close(); p.kill()


TT = os.path.join(S, 'exo.ttf')
def font(px):
    if not os.path.exists(TT):
        f = TTFont(os.path.join(A, 'fonts', 'fire.woff2')); f.flavor = None; f.save(TT)
    f = ImageFont.truetype(TT, int(px * K)); f.set_variation_by_axes([900]); return f


def word(t, kind):
    """слово крупно: белое с сиреневым низом, под ним свечение; у big сверху и снизу бегут контуры того же слова. Возвращает слои [картинка с прозрачностью, сдвиг за секунду]"""
    px = {'big': 560, 'num': 760, 'mid': 330}[kind]; f = font(px); d = ImageDraw.Draw(Image.new('L', (8, 8))); x0, y0, x1, y1 = d.textbbox((0, 0), t, font=f)
    if x1 - x0 > W * 0.86: f = font(px * W * 0.86 / (x1 - x0)); x0, y0, x1, y1 = d.textbbox((0, 0), t, font=f)
    w, h = x1 - x0, y1 - y0; X, Y = (W - w) // 2 - x0, (H - h) // 2 - y0
    m = Image.new('L', (W, H)); ImageDraw.Draw(m).text((X, Y), t, font=f, fill=255); a = np.asarray(m, np.float32) / 255
    g1 = np.asarray(m.filter(ImageFilter.GaussianBlur(46 * K)), np.float32) / 255; g2 = np.asarray(m.filter(ImageFilter.GaussianBlur(12 * K)), np.float32) / 255
    yy = np.clip((np.arange(H)[:, None] - (H - h) / 2) / max(h, 1), 0, 1); top, bot = np.array([255, 255, 255.]), np.array([255, 178, 214.])  # bgr
    c = (top * (1 - yy[..., None]) + bot * yy[..., None]) * a[..., None]; gl = np.clip(g1 * 0.75 + g2 * 0.35, 0, 1) * (1 - a)
    rgb = c + gl[..., None] * np.array([255, 60, 176.]); al = np.clip(a + gl * 0.55, 0, 1); out = [[np.clip(rgb, 0, 255).astype(np.uint8), (255 - al * 255).astype(np.uint8), 0]]
    if kind == 'big':
        for k, s in ((-1, 1), (1, -1)):
            m = Image.new('L', (W, H)); ImageDraw.Draw(m).text((X + s * 0.12 * w, Y + k * h * 1.22), t, font=f, fill=0, stroke_width=max(1, int(3 * K)), stroke_fill=150); i = Image.new('L', (W, H)); ImageDraw.Draw(i).text((X + s * 0.12 * w, Y + k * h * 1.22), t, font=f, fill=255)
            a = np.clip(np.asarray(m, np.float32) - np.asarray(i, np.float32), 0, 255) / 255; out.append([(a[..., None] * 255).repeat(3, 2).astype(np.uint8), (255 - a * 255).astype(np.uint8), s * -160 * K])
    return out


def put(img, L, s=1, dx=0, dy=0, bl=0, al=1.0):
    rgb, inv = L[0], L[1]
    if s != 1 or dx or dy:
        M = np.float32([[s, 0, W / 2 * (1 - s) + dx], [0, s, H / 2 * (1 - s) + dy]]); rgb = cv2.warpAffine(rgb, M, (W, H), flags=cv2.INTER_LINEAR); inv = cv2.warpAffine(inv, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=255)
    if bl > 1: rgb = cv2.blur(rgb, (bl, 1)); inv = cv2.blur(inv, (bl, 1))
    if al < 1: rgb = cv2.convertScaleAbs(rgb, alpha=al); inv = cv2.convertScaleAbs(inv, alpha=al, beta=255 * (1 - al))
    return cv2.add(cv2.multiply(img, cv2.merge([inv] * 3), scale=1 / 255), rgb)


def look():
    """плёночный контраст и чуть больше цвета"""
    x = np.arange(256) / 255; y = np.clip(x + 0.16 * np.sin((x - 0.5) * 2 * np.pi) * -0.35 + (x - 0.5) * 0.06, 0, 1); lut = np.clip((0.55 * (x * x * (3 - 2 * x)) + 0.45 * y) * 255, 0, 255).astype(np.uint8)
    s = 1.12; l = np.array([0.114, 0.587, 0.299]); return lut, (np.eye(3) * s + (1 - s) * np.stack([l] * 3)).astype(np.float32)


def picture(to):
    lut, sat = look(); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); v = ((xx / W - 0.5) ** 2 * 1.1 + (yy / H - 0.5) ** 2 * 1.5); vig = cv2.merge([np.clip(255 * (1 - np.clip(v - 0.08, 0, 1) * 1.15), 0, 255).astype(np.uint8)] * 3)
    enc = subprocess.Popen([FF, '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20' if FAST else '9', '-pix_fmt', 'yuv420p', to], stdin=subprocess.PIPE)
    WD = [(b, n, t, k, word(t, k) if k != 'num' else {i: word(str(i), 'num') for i in (1, 7, 13, 21, 28, 35, 42, 48, 52, 55)}) for b, n, t, k in SAY]; mash = word('МАШИН', 'mid')
    beats = [0]
    for q in CUT: beats.append(beats[-1] + q[2])
    assert abs(beats[-1] - LOGO) < 1e-6, beats[-1]
    fr = 0; last = None

    def fx(img, i, tr, nxt, k, n):
        """i номер кадра фильма, k номер внутри куска, n всего в куске"""
        t = i / FPS; b = t / B; z, dx, dy, bl = 1.0, 0.0, 0.0, 0
        z += {'z': 0.16, 'f': 0.10, 'l': 0.03, 'r': 0.03, 'k': 0.0}[tr] * np.exp(-k / 5.5) + 0.012 * np.exp(-((b % 1) * B * FPS) / 6)
        if tr in 'lr' and k < 7: q = (1 - k / 7) ** 2.2; dx = (1 if tr == 'l' else -1) * W * 0.62 * q; bl = int(W * 0.22 * q) | 1
        if nxt in ('l', 'r') and n - k <= 4: q = (1 - (n - k) / 5) ** 1.6; dx -= (1 if nxt == 'l' else -1) * W * 0.4 * q; bl = max(bl, int(W * 0.16 * q) | 1)
        fl = rg = 0.0
        for hb, p in HITS:
            u = i - n_(hb)
            if 0 <= u < 40:
                e = np.exp(-u / 7) * p; dx += np.sin(u * 2.1) * 20 * K * e; dy += np.cos(u * 2.7) * 16 * K * e; fl += p * np.exp(-u / 2.6) * 0.85; rg += 14 * K * p * np.exp(-u / 4.5)
        if tr == 'f': fl += 0.35 * np.exp(-k / 2.2)
        z += abs(dy) / H * 2 + (abs(dx) / W * 2 if not bl else 0)
        if z != 1 or dx or dy: img = cv2.warpAffine(img, np.float32([[z, 0, W / 2 * (1 - z) + dx], [0, z, H / 2 * (1 - z) + dy]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        if bl > 1: img = cv2.blur(img, (bl, 1))
        img = cv2.multiply(cv2.LUT(cv2.transform(img, sat), lut), vig, scale=1 / 255)
        return img, fl, rg

    def over(img, i, fl, rg):
        b = i / FPS / B
        for wb, wn, t, kind, L in WD:
            if wb <= b < wb + wn:
                u = i - n_(wb); left = n_(wb + wn) - i; s = 1 + (0.9 if kind != 'mid' else 0.5) * np.exp(-u / 2.4) + u * 0.0007; bl = int(90 * K * np.exp(-u / 1.6)) | 1; al = min(1, (u + 1) / 3); ex = 0
                if left <= 4: ex = (5 - left) ** 2 * 14 * K; bl = int(ex * 1.6) | 1; al = left / 4.5
                if kind == 'num':
                    ks = sorted(L); j = ks[min(len(ks) - 1, int(u / 6))]; img = put(img, L[j][0], s * 0.82, ex, -110 * K, bl, al); img = put(img, mash[0], s * 0.92, -ex, 300 * K, bl, al)
                else:
                    for q in L[1:]: img = put(img, q, 1, q[2] * u / FPS * 2.2, 0, 1, al * 0.55)
                    img = put(img, L[0], s, ex, 0 if kind == 'big' else 315 * K, bl, al)  # короткие фразы внизу: машину не закрывают
        if rg > 0.7:
            r = int(round(rg)); img = img.copy(); img[:, r:, 2] = img[:, :-r, 2].copy(); img[:, :-r, 0] = img[:, r:, 0].copy()
        if fl > 0.02: img = cv2.addWeighted(img, 1, np.full_like(img, (255, 214, 240)), min(0.72, fl * 0.75), 0)
        # полосы кино: закрыты в начале и перед последним ударом, на ударе распахиваются
        h = 0.115 * H; o = h * (np.clip((8 - b) / 0.35, 0, 1) if b < 20 else np.clip((b - 52) / 0.8, 0, 1) if b < LOGO else np.clip(1 - (b - LOGO) / 0.35, 0, 1)); o = int(o)
        if o: img = img.copy(); img[:o] = 0; img[-o:] = 0
        if b < 1: img = cv2.convertScaleAbs(img, alpha=min(1, b / 0.8))
        return img

    for j, (q, a, nb, tr) in enumerate(CUT):
        i0, i1 = n_(beats[j]), n_(beats[j + 1]); nxt = CUT[j + 1][3] if j + 1 < len(CUT) else ''
        for k, f in enumerate(dec(q, a, i1 - i0)):
            img, fl, rg = fx(f, i0 + k, tr, nxt, k, i1 - i0); out = over(img, i0 + k, fl, rg); enc.stdin.write(out.tobytes()); last = img; fr += 1
        print(q, end=' ', flush=True)
    # знак: последний кадр уходит в темноту и в размытие, знак бьёт на 56-й доле, от него расходится кольцо и летят искры
    bg = cv2.GaussianBlur(cv2.resize(last, (W // 4, H // 4)), (0, 0), 9); bg = cv2.convertScaleAbs(cv2.resize(bg, (W, H), interpolation=cv2.INTER_CUBIC), alpha=0.32)
    lg = Image.open(os.path.join(A, 'logo_on.webp')).convert('RGBA'); lw = int(W * 0.86); lg = lg.resize((lw, int(lw * lg.height / lg.width)), Image.LANCZOS); C = Image.new('RGBA', (W, H)); C.paste(lg, ((W - lw) // 2 + int(20 * K), (H - lg.height) // 2 + int(18 * K))); q = np.asarray(C, np.float32); al = q[..., 3:] / 255
    L = [np.clip(q[..., 2::-1] * al, 0, 255).astype(np.uint8), (255 - q[..., 3]).astype(np.uint8), 0]; N = n_(END) - n_(LOGO); sp = [(rng.uniform(-np.pi, np.pi), rng.uniform(300, 1700) * K, rng.uniform(0.5, 1.6), rng.uniform(1, 3.2) * K) for _ in range(260)]
    for k in range(N):
        u = k / FPS; img, fl, rg = fx(bg, n_(LOGO) + k, 'k', '', k, N); lay = np.zeros_like(img)
        r = int(W * 0.75 * (1 - np.exp(-u * 5))); w = max(1, int(60 * K * np.exp(-u * 6)))
        if u < 0.9: cv2.ellipse(lay, (W // 2, H // 2), (r, int(r * 0.42)), -6, 0, 360, (255 * np.exp(-u * 4), 90 * np.exp(-u * 4), 200 * np.exp(-u * 4)), w, cv2.LINE_AA)
        for a, v, l, t in sp:
            e = u / l
            if e < 1: d = v * (1 - np.exp(-u * 3.2)); x, y = W / 2 + np.cos(a) * d, H / 2 + np.sin(a) * d * 0.55 + 260 * K * u * u; h = d * 0.06 * (1 - e) + 2; c = (1 - e) ** 1.5; cv2.line(lay, (int(x), int(y)), (int(x - np.cos(a) * h), int(y - np.sin(a) * h * 0.55)), (60 * c, 170 * c, 255 * c), max(1, int(t)), cv2.LINE_AA)
        img = cv2.add(img, cv2.add(lay, cv2.GaussianBlur(lay, (0, 0), 7 * K))); s = 1 + 1.6 * np.exp(-k / 2.6) + u * 0.012; img = put(img, L, s, 0, 0, int(120 * K * np.exp(-k / 1.8)) | 1, min(1, (k + 1) / 3)); img = over(img, n_(LOGO) + k, fl, rg)
        if N - k < 26: img = cv2.convertScaleAbs(img, alpha=(N - k) / 26)
        enc.stdin.write(img.tobytes()); fr += 1
    enc.stdin.close(); enc.wait(); print(f'\nкадров {fr}, {fr / FPS:.2f} с')


# ---------- звук
def rd(p): return np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
def filt(a, kind, f, o=2): return signal.sosfilt(signal.butter(o, f, kind, fs=SR, output='sos'), a, axis=0)
def env(n, L): return np.interp(np.arange(n) / SR, *zip(*L))[:, None]


def music(n):
    a, b = (rd(os.path.join(A, 'music', f'city_D{l}.ogg')) for l in 'ab'); full = a * 0.85 + b * 1.0; out = np.zeros((n, 2)); bt = lambda x: int(x * B * SR)
    # начало: та же музыка за стеной, фильтр открывается к удару
    q = a[bt(56):bt(64)].copy(); lo = filt(q, 'low', 160, 4); mi = filt(q, 'low', 900, 2); x = np.linspace(0, 1, len(q))[:, None]; out[:len(q)] += (lo * (1.5 - 0.5 * x) + mi * x ** 2) * (0.35 + 0.6 * x)
    # удар на восьмой доле и дальше полным составом
    m = full[:bt(LOGO - 8 + 0.2)].copy(); g = np.ones(len(m)); s, e = bt(44), min(len(m), bt(48.2)); st = bt(44.9)
    # на 52-й доле музыка останавливается как пластинка
    pos = np.concatenate([np.arange(st - s), np.cumsum(np.linspace(1, 0.05, bt(1.1)))[: max(0, e - st)] + st - s]); src = m[s:e].copy(); idx = np.clip(pos, 0, len(src) - 2).astype(int); w = src[idx]; m[s:s + len(w)] = w; g[st:] *= np.clip(1 - np.arange(len(g) - st) / bt(1.1), 0, 1)
    out[bt(8):bt(8) + len(m)] += m * g[:, None]
    f = full[:bt(6.4)].copy(); f *= env(len(f), [(0, 1), (1.2, 0.9), (2.7, 0)]); p = bt(LOGO); f = f[: n - p]; out[p:p + len(f)] += f
    return out * 0.7


def noise(n): return rng.standard_normal((n, 2))
def whoosh(t=0.42, f0=500, f1=5200, side=1):
    n = int(t * SR); x = noise(n); o = np.zeros_like(x); u = np.linspace(0, 1, n)
    for k in range(6): f = f0 * (f1 / f0) ** (k / 5); c = k / 5; w = np.exp(-((u - 0.18 - 0.6 * c) / 0.16) ** 2)[:, None]; o += filt(x, 'band', [f * 0.75, min(f * 1.35, 20000)]) * w
    p = np.clip(0.5 + side * (u - 0.5) * 0.9, 0, 1)[:, None]; return o * np.concatenate([np.sqrt(1 - p), np.sqrt(p)], 1) * 0.9
def riser(t):
    n = int(t * SR); u = np.linspace(0, 1, n); x = noise(n); o = np.zeros_like(x)
    for k in range(8): f = 300 * 2 ** (k * 0.72); o += filt(x, 'band', [f * 0.8, min(f * 1.25, 21000)]) * np.clip(u * 9 - k, 0, 1)[:, None]
    ph = np.cumsum(110 * 2 ** (u * 2.6)) / SR; o += (signal.sawtooth(2 * np.pi * ph) + signal.sawtooth(2 * np.pi * ph * 1.006))[:, None] * 0.16; return o * (u ** 2.2)[:, None] * 0.55
def sub(f0=92, f1=31, t=1.5): n = int(t * SR); u = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-u * 9); y = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 1.7) * np.exp(-u * 2.6); return np.stack([y, y], 1)
def braam(t=2.2):
    n = int(t * SR); u = np.arange(n) / SR; y = sum(signal.sawtooth(2 * np.pi * f * u * d + p) for f in (36.7, 55, 73.4, 110) for d, p in ((0.996, 0), (1.004, 2))) / 6; o = np.zeros(n)
    for f, k in ((220, 1.2), (900, 0.8), (2600, 0.35)): o += filt(y, 'low', f) * np.exp(-u * (0.9 + f / 900)) * k
    return np.stack([o, np.roll(o, 380)], 1) * np.minimum(1, u * 90)[:, None]


def sound(out):
    n = int(END * B * SR); bt = lambda x: int(x * B * SR); M = music(n); FX = np.zeros((n, 2)); V = np.zeros((n, 2)); g = lambda q: rd(os.path.join(S, f's_{q}.wav'))
    def add(T, x, b, k=1.0, cut=None):
        p = bt(b); x = x if cut is None else x[: bt(cut)].copy()
        if cut is not None: q = min(len(x), int(0.05 * SR)); x[-q:] *= np.linspace(1, 0, q)[:, None]
        if p < 0: x = x[-p:]; p = 0
        x = x[: n - p]; T[p:p + len(x)] += x * k
    add(FX, g('rev_v12'), 0, 1.0, 8.1); add(FX, riser(4 * B), 4, 0.7)
    for b, k in ((8, 1), (30, 1), (40.03, 1), (LOGO, 1.25)): add(FX, sub(), b, 0.75 * k); add(FX, g('boom'), b, 0.8 * k)
    for b in (8, LOGO): add(FX, braam(), b, 0.5)
    for b in (10, 12, 14, 16, 24, 32, 50): add(FX, sub(80, 38, 0.6), b, 0.42); add(FX, g('boom_far'), b, 0.35, 3)
    b = 0
    for j, (q, a, nb, tr) in enumerate(CUT):
        if j and tr in 'lrz' and b > 8: add(FX, whoosh(0.4, side=1 if tr == 'l' else -1), b - 0.42, 0.34 if tr != 'z' else 0.2)
        b += nb
    # моторы под каждой машиной: восемь машин, у каждой свой голос
    E = {k: g(k) for k in ('run_v12', 'run_w16', 'run_v8')}
    for i, (b, k, nb) in enumerate(((16, 'run_v8', 1), (17, 'run_v12', 1), (18, 'run_w16', 1), (19, 'run_v8', 1), (20, 'run_v12', 1), (21, 'run_w16', 1), (22, 'run_v12', .5), (22.5, 'run_v8', .5), (23, 'run_w16', .5), (23.5, 'run_v12', .5))): add(FX, E[k][int(0.35 * i * SR) % SR:], b, 0.62, nb + 0.12)
    for b, k, nb in ((24, 'run_v12', 5), (32, 'run_v8', 2.5), (37, 'run_w16', 3), (43, 'run_v12', 2.2), (45, 'run_v8', 1.6), (48.5, 'run_v8', 1.5)): add(FX, E[k], b, 0.4, nb)
    for b, k, v in ((26.6, 'fly_0', .8), (27.6, 'arm_swarm', .6), (29.4, 'fly_1', .9), (32, 'fly_0', .5), (34.5, 'arm_dragon', .9), (35, 'fly_15', .8), (37, 'fly_0', .6), (38, 'fly_0', .6), (39, 'arm_swarm', .7), (30.1, 'wall_glass', .7), (40.2, 'wall_metal', .8), (43, 'arm_comet', .8), (50.1, 'wall_glass', .6), (50.3, 'boom', .5)): add(FX, g(k), b, v)
    # медленный кадр перед концом: сердце, далёкие взрывы, нарастание до последнего удара
    for b in (52.2, 53.2, 54.2, 55.0): add(FX, sub(70, 40, 0.35), b, 0.55); add(FX, sub(64, 38, 0.3), b + 0.32, 0.4)
    for b in (52.9, 53.6, 54.6): add(FX, filt(g('boom'), 'low', 420), b, 0.35)
    add(FX, riser(3 * B), 52.9, 0.8); FX[bt(55.9):bt(LOGO)] *= np.linspace(1, 0, bt(LOGO) - bt(55.9))[:, None] ** 2
    # голос
    v = lambda i: rd(os.path.join(A, 'voice', f'film_{i}.ogg'))
    for i, b in VO:
        if b is not None: add(V, v(i), b, 1.25 if i in (3, 5) else 1); continue
        x = v(i); e = np.convolve(np.abs(x).max(1), np.ones(960) / 960, 'same'); on = e > e.max() * 0.06; q, s, L = 0, None, []
        for k in range(0, len(on), 240):
            if on[k]: s = k if s is None else s; q = k
            elif s is not None and k - q > 0.12 * SR: L.append((s, q)); s = None
        if s is not None: L.append((s, q))
        assert len(L) == 4, f'в перечислении карт слов {len(L)}'
        for (s, q), t in zip(L, (8, 10, 12, 14)): y = x[max(0, s - 700): q + 2600].copy(); y[-1500:] *= np.linspace(1, 0, 1500)[:, None]; add(V, y, t + 0.12, 1.08)
    V = filt(V, 'high', 85); V += filt(V, 'high', 3200, 1) * 0.35; e = signal.sosfiltfilt(signal.butter(1, 9, fs=SR, output='sos'), np.abs(V).max(1)); c = np.minimum(1, (0.16 / np.maximum(e, 1e-4)) ** 0.42); V *= c[:, None] * 1.75
    ir = noise(int(1.3 * SR)) * np.exp(-np.arange(int(1.3 * SR)) / SR * 4.6)[:, None]; ir = filt(filt(ir, 'high', 350), 'low', 6500); ir[: int(0.018 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0)); wet = np.stack([signal.fftconvolve(V[:, k], ir[:, k])[:n] for k in (0, 1)], 1)
    act = np.clip(signal.sosfiltfilt(signal.butter(1, 5, fs=SR, output='sos'), (np.abs(V).max(1) > 0.035).astype(float)), 0, 1)[:, None]
    bed = M + FX * 1.0; mid = filt(bed, 'band', [230, 4200], 1); bed = (bed - mid) * (1 - 0.36 * act) + mid * (1 - 0.74 * act)  # под голосом уходит середина, низ и верх остаются: удар не проваливается
    mix = bed * 0.92 + V * 1.12 + wet * 0.24; mix = np.tanh(mix * 0.8) / 0.92; mix[-int(0.9 * SR):] *= np.linspace(1, 0, int(0.9 * SR))[:, None] ** 1.5; raw = os.path.join(S, 'mix.f32'); mix.astype(np.float32).tofile(raw)
    subprocess.run([FF, '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1:LRA=11,aresample=48000', '-c:a', 'pcm_s16le', out], check=True); os.remove(raw)


def main():
    pic, wav = os.path.join(S, 'draft.x.mp4' if FAST else 'intro.mkv'), os.path.join(S, 'intro.wav'); out = os.path.join(A, 'film', 'intro.webm')
    sound(wav); print('звук готов')
    if how == 'sound':
        subprocess.run([FF, '-y', '-v', 'error', '-i', out, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'libopus', '-b:a', '192k', out + '.t.webm'], check=True); os.replace(out + '.t.webm', out); return
    picture(pic)
    if FAST: subprocess.run([FF, '-y', '-v', 'error', '-i', pic, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', os.path.join(S, 'draft.mp4')], check=True); os.remove(pic); return
    V = ['-c:v', 'libvpx-vp9', '-b:v', '9M', '-maxrate', '15M', '-bufsize', '18M', '-crf', '30', '-g', '120', '-row-mt', '1', '-tile-columns', '2', '-frame-parallel', '1']; lg = os.path.join(S, 'intro')
    subprocess.run([FF, '-y', '-v', 'error', '-i', pic, *V, '-an', '-pass', '1', '-passlogfile', lg, '-speed', '4', '-f', 'null', '-'], check=True)
    subprocess.run([FF, '-y', '-v', 'error', '-i', pic, '-i', wav, '-map', '0:v', '-map', '1:a', *V, '-pass:v', '2', '-passlogfile:v', lg, '-speed', '2', '-c:a', 'libopus', '-b:a', '192k', out], check=True)
    os.remove(pic); print(f'{os.path.getsize(out) / 1e6:.1f} МБ')


main()
