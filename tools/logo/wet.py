"""Дождь и капли на объективе для экрана загрузки. python tools/logo/wet.py [куда, по умолчанию game/assets]
load_rain плитка со струями, load_drops капли по краям кадра, load_drop одна капля, которая стекает. В каплях отражается load_bg.webp"""
import numpy as np, cv2, sys, os, math
from PIL import Image
sys.stdout.reconfigure(encoding='utf8'); HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'game', 'assets')
B = lambda x, s: cv2.GaussianBlur(x, (0, 0), s); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); full = np.asarray(Image.open(f'{OUT}/load_bg.webp').convert('RGB'), np.float32) / 255
def save(n, c, a, w=None, q=76, aq=80):
    im = Image.fromarray((np.clip(np.dstack([np.where(a[..., None] > .003, c, 0), a]), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA'); f = f'{OUT}/{n}.webp'; im.save(f, quality=q, alpha_quality=aq, method=6); print(n, im.size, os.path.getsize(f) // 1024, 'КБ')
# дождь: плитка со струями, повторяется без шва
def rain(n, S, cnt, l, wd, seed, br):
    g = np.random.default_rng(seed); im = np.zeros((S * 3, S * 3), np.float32); sl = 0
    for _ in range(cnt):
        x, y, ll, b = g.random() * S, g.random() * S, l * (.5 + g.random()), br * (.35 + .65 * g.random())
        for ox in (0, S, 2 * S):
            for oy in (0, S, 2 * S):
                for t in np.linspace(0, 1, 14): cv2.line(im, (int((x + ox - sl * ll * t) * 8), int((y + oy + ll * t) * 8)), (int((x + ox - sl * ll * (t + .08)) * 8), int((y + oy + ll * (t + .08)) * 8)), float(max(im[min(S * 3 - 1, int(y + oy + ll * t)), min(S * 3 - 1, max(0, int(x + ox - sl * ll * t)))], b * t ** 1.4)), wd, cv2.LINE_AA, 3)
    im = B(im, .7)[S:2 * S, S:2 * S]; save(n, np.ones((S, S, 3), np.float32) * np.array([.82, .86, 1.]), im, None, 50, 74)
rain('load_rain', 512, 74, 84, 1, 3, .8)
# капли на объективе: в каждой перевёрнутая улица, тёмный край и блик. Середина чистая, там знак и машина
def drops(w, h, L, bg):
    im = np.zeros((h, w, 4), np.float32); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); bh, bw = bg.shape[:2]
    for x, y, r, st, sd in L:
        x0, x1, y0, y1 = max(0, int(x - r * 1.5)), min(w, int(x + r * 1.5) + 1), max(0, int(y - r * 2.2)), min(h, int(y + r * 2.2) + 1); X, Y = (xx[y0:y1, x0:x1] - x) / r, (yy[y0:y1, x0:x1] - y) / r
        an = np.arctan2(Y, X); e = np.hypot(X * (1 + .10 * (Y < 0) * -Y), Y / st) * (1 + .05 * np.sin(an * 2 + sd) + .035 * np.sin(an * 3 + sd * 2.3)); a = sm(1.0, 1 - 2.2 / r, e); z = np.sqrt(np.clip(1 - e * e, 0, 1))
        u = np.clip(x / w - X * (1.6 - z) * .16, 0, .999) * bw; v = np.clip(.56 + (y / h - .5) * .35 - Y * (1.6 - z) * .30, 0, .999) * bh; c = cv2.remap(bg, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR)
        c = np.clip(c * 1.5 + .05, 0, 1) * (.25 + .75 * sm(0, .55, z))[..., None]; hl = np.exp(-(((X + .34) / .17) ** 2 + ((Y + .42 * st) / .13) ** 2)) + .35 * sm(.62, .9, e) * sm(1.0, .92, e) * np.clip(Y, 0, 1); c = c * (1 - np.clip(hl, 0, 1))[..., None] + np.clip(hl, 0, 1)[..., None]
        A = a[..., None] * .94; q = im[y0:y1, x0:x1]; na = A + q[..., 3:] * (1 - A); q[..., :3] = np.where(na > 1e-4, (c * A + q[..., :3] * q[..., 3:] * (1 - A)) / np.maximum(na, 1e-4), 0); q[..., 3:] = na
    return im
g = np.random.default_rng(12); bg = cv2.GaussianBlur(cv2.resize(full, (960, 540), interpolation=cv2.INTER_AREA), (0, 0), 1.2); L = []
while len(L) < 84:
    x, y = g.random() * 1600, g.random() * 900; m = max(abs(x / 1600 - .5) * 2, abs(y / 900 - .45) * 1.7)
    if y > 730 or m < .74 or g.random() > (m - .62) * 2.4: continue
    r = 3 + 21 * g.random() ** 3.2
    if all(np.hypot(x - a, y - b) > (r + c) * 1.15 for a, b, c, *_ in L): L.append((x, y, r, 1 + .22 * g.random(), g.random() * 6))
d = drops(1600, 900, L, bg); save('load_drops', d[..., :3], d[..., 3], None, 74, 74)
d = drops(120, 150, [(60, 95, 27, 1.28, 1.3), (57, 40, 6, 1.2, 2), (62, 20, 3.6, 1.1, 4)], bg); save('load_drop', d[..., :3], d[..., 3], None, 80, 80)
