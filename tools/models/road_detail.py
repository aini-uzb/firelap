# Картинка дефектов дороги 24 x 24 м: красный трещины, зелёный заливка битумом, синий масло и потёртости.
# Вдоль дороги (по вертикали) картинка бесшовная. Всё рисуется здесь, чужих картинок нет. Запуск: python tools/models/road_detail.py
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
N, S = 2048, 2; W = N * S; M = W / 24.0  # точек на метр
R = np.random.default_rng(41)
crk, tar, oil = (Image.new('L', (W, W), 0) for _ in range(3))
dc, dt, do = map(ImageDraw.Draw, (crk, tar, oil))

def line(d, p, w, v):  # ломаная с меняющейся толщиной, повторяется через край
    for oy in (-W, 0, W):
        for (a, b, wa) in zip(p[:-1], p[1:], w):
            d.line([a[0], a[1] + oy, b[0], b[1] + oy], fill=int(v), width=max(1, int(wa)))
            r = wa / 2
            if r > 1.5: d.ellipse([b[0] - r, b[1] + oy - r, b[0] + r, b[1] + oy + r], fill=int(v))

def walk(x, y, a, L, wob=.35, step=.09):  # живая трещина: идёт по направлению, рвано виляет
    p, h, o = [(x * M, y * M)], a, 0
    for _ in range(int(L / step)):
        o = o * .86 + R.normal(0, wob * .5); h = a + o + R.normal(0, .28)
        x += np.cos(h) * step; y += np.sin(h) * step; p.append((x * M, y * M))
        if x < .3 or x > 23.7: break
    return p

def crack(x, y, a, L, w, br=.05, seal=False, dep=0):
    p = walk(x, y, a, L); n = len(p)
    ww = [max(1.2, w * M * (.45 + .8 * R.random()) * min(1, (n - i) / 14)) for i in range(n - 1)]
    line(dc, p, ww, 255)
    if seal: line(dt, p, [(.050 + .022 * np.sin(i * .21 + x) + .012 * R.random()) * M for i in range(n - 1)], 255)
    if dep < 2:
        for i in range(8, n - 6):
            if R.random() < br: q = p[i]; crack(q[0] / M, q[1] / M, a + R.choice([-1, 1]) * R.uniform(.5, 1.3), L * R.uniform(.08, .28), w * .7, br * .5, False, dep + 1)

# поперечные: через 5-9 м, часть залита битумом
y = 1.2
while y < 23:
    x0 = R.uniform(.4, 13); crack(x0, y, R.normal(0, .1), R.uniform(4, 11), .015, .045, R.random() < .45); y += R.uniform(3.0, 5.2)
# продольные по стыкам полос и по колее
for x in (3.1, 6.05, 11.9, 12.1, 17.9, 21.2):
    for _ in range(2): crack(x + R.normal(0, .12), R.uniform(0, 24), np.pi / 2 + R.normal(0, .02), R.uniform(3, 9), .013, .03, R.random() < .5)
# сетка трещин в колее: ячейки с палец
def alli(cx, cy, r):
    st = .115; nx, ny = int(r / st) + 2, int(r * 1.6 / st) + 2
    P = np.array([(cx + (i + R.uniform(-.55, .55)) * st, cy + (j + R.uniform(-.55, .55)) * st) for i in range(-nx, nx) for j in range(-ny, ny)])
    kx, ky = int(r * M / 2), int(r * 1.6 * M / 2); yy, xx = np.mgrid[-ky:ky, -kx:kx] * 2.0 / M; X = (xx + cx).ravel(); Y = (yy + cy).ravel()
    g = np.zeros(X.size, 'float32')
    for c in range(0, X.size, 40000):
        s_ = slice(c, c + 40000); D = np.hypot(X[s_, None] - P[None, :, 0], Y[s_, None] - P[None, :, 1]); o = np.argpartition(D, 2, 1)[:, :2]; D2 = np.take_along_axis(D, o, 1); q = P[o]
        g[s_] = np.clip(1.25 - np.abs(D2[:, 1] ** 2 - D2[:, 0] ** 2) / (2 * np.hypot(q[:, 0, 0] - q[:, 1, 0], q[:, 0, 1] - q[:, 1, 1])) / .0065, 0, 1)
    e = 1.25 - np.hypot((X - cx) / (r * .85), (Y - cy) / (r * 1.35)) + .35 * np.sin(X * 9 + cy) * np.sin(Y * 7 + cx); g = (g * np.clip(e * 2.2, 0, 1)).reshape(yy.shape)
    im = Image.fromarray((g * 150).astype('uint8')).resize((kx * 4, ky * 4), Image.BICUBIC); ox, oy = int(cx * M - kx * 2), int(cy * M - ky * 2)
    for o in (-W, 0, W): crk.paste(Image.new('L', im.size, 150), (ox, oy + o), im)
for cx, cy, r in ((4.2, 6.5, .75), (9.4, 17.5, .9), (15.2, 3.5, .7), (19.6, 12.5, .95), (7.2, 22.5, .6), (21.4, 20.0, .7)): alli(cx, cy, r)
# масло: капли по середине полос и редкие лужицы
for _ in range(420):
    ln = R.choice([3, 9, 15, 21]); x, y = ln + R.normal(0, .35), R.uniform(0, 24); r = R.uniform(.008, .05) * (3.4 if R.random() < .05 else 1); v = R.uniform(70, 210)
    for o in (-24, 0, 24): do.ellipse([(x - r) * M, (y + o - r * R.uniform(.8, 1.5)) * M, (x + r) * M, (y + o + r) * M], fill=int(v))
f = lambda im, b: np.asarray(im.filter(ImageFilter.GaussianBlur(b)).resize((N, N), Image.LANCZOS), dtype='float32') / 255
c, t, o = f(crk, 1.1), f(tar, 2.2), f(oil, 5)
c *= 1 - .82 * np.clip(t * 1.2, 0, 1)  # под заливкой трещины почти не видно
Image.fromarray((np.clip(np.stack([c, t, o], 2), 0, 1) * 255).astype('uint8')).save('game/assets/road_d.jpg', quality=88, subsampling=0)
