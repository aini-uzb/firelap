"""Значок FIRELAP: ночная плитка, огненный круг и буква F из знака. python installer/icon.py
Кладёт installer/icon.ico, installer/icon.png, desktop/icon.png. Буква из tools/logo/glyph.py. Мелкие размеры рисуются отдельно: проще и толще"""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, cv2, math, os, io, struct, sys
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, f'{D}/../tools/logo'); import glyph
N = 1024; B = lambda a, s: cv2.GaussianBlur(a, (0, 0), s); yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); u, v = (xx + .5) / N, (yy + .5) / N; sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
def over(bg, c, a): a = a[..., None] if a.ndim == 2 else a; return bg * (1 - a) + c * a
def screen(a, b): return 1 - (1 - np.clip(a, 0, 1)) * (1 - np.clip(b, 0, 1))
def tile(pad=.03, r=.22): m = Image.new('L', (N * 2, N * 2), 0); ImageDraw.Draw(m).rounded_rectangle((N * 2 * pad, N * 2 * pad, N * 2 * (1 - pad), N * 2 * (1 - pad)), N * 2 * r, fill=255); return np.asarray(m.resize((N, N), Image.LANCZOS), np.float32) / 255
def noise(fx, fy, s, o=4):
    g = np.random.default_rng(s); q = np.zeros((N, N), np.float32); a = 1.
    for i in range(o): t = g.random((256, 256)).astype(np.float32); t = cv2.GaussianBlur(t, (0, 0), 1.); t = (t - t.mean()) / t.std(); q += cv2.remap(t, (fx * 2 ** i % 255).astype(np.float32), (fy * 2 ** i % 255).astype(np.float32), cv2.INTER_LINEAR) * a; a *= .55
    return q / 1.6
def ring(cx, cy, R, w, head, wild):
    """кольцо огня: w толщина, wild насколько рвутся языки, head где голова"""
    X, Y = u - cx, v - cy; r = np.hypot(X, Y); th = np.arctan2(Y, X); t = ((th - math.radians(head)) % (2 * math.pi)) / (2 * math.pi); fx = np.cos(th) * 11 + 60; fy = np.sin(th) * 11 + 60; n = noise(fx + (r - R) * 26, fy + (r - R) * 26, 3); d = r - R; tong = np.where(d > 0, w * (1 + wild * (1.0 + n)), w * (1 + wild * .25 * (1 + n))); e = np.clip(1 - np.abs(d) / np.maximum(tong, 1e-4), 0, 1); core = np.exp(-(d / (w * .55)) ** 2); k = (.62 + .38 * t ** 1.2)
    heat = np.clip(e ** 1.1 * .85 + core * .55, 0, 1.3) * k; st = [(0, '#1a0030'), (.16, '#c8106a'), (.40, '#ff3a10'), (.70, '#ff9a18'), (1.0, '#fff2b8'), (1.3, '#ffffff')]; c = np.zeros((N, N, 3), np.float32)
    for (a, ca), (b, cb) in zip(st, st[1:]): m = (heat >= a) & (heat < b if b < 1.3 else heat < 9); z = np.clip((heat - a) / (b - a), 0, 1)[..., None]; c = np.where(m[..., None], hx(ca) * (1 - z) + hx(cb) * z, c)
    return c, np.clip(heat * 2.6, 0, 1)
def letter(cx, cy, h, thick=0.):
    """буква F: маска, фаска и бок. h высота в долях"""
    w, fig = glyph.big()['F']; m = np.zeros((N * 2, N * 2), np.uint8); k = h * 2 * N / 100; f = lambda q: np.array([[(cx * 2 * N + (x - w / 2 + (y - 50) * glyph.SL) * k) * 16, (cy * 2 * N - (y - 50) * k) * 16] for x, y in q], np.int32)
    for q, a in fig: cv2.fillPoly(m, [f(q)], 255 if a else 0, cv2.LINE_AA, 4)
    if thick: m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(thick * 2 * N) | 1,) * 2))
    m = cv2.resize(m, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; return m
def base(m): c = hx('#8a35ff') * (1 - v[..., None]) + hx('#1c0a56') * v[..., None]; c = screen(c, np.exp(-(np.hypot(u - .5, (v - .5)) / .36) ** 2)[..., None] * hx('#ff2a90') * .55); return c * (.55 + .45 * np.clip(1.25 - v * 1.1, 0, 1))[..., None]
def finish(c, m):
    e = np.clip(m - np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(19)), np.float32) / 255, 0, 1); c = over(c, hx('#ffffff') * (1 - v[..., None]) + hx('#b48aff') * v[..., None], B(e, 1.4) * .8); hl = np.clip((.27 + .10 * (u - .5) ** 2 * 4 - v) * 40, 0, 1) * m; c = screen(c, (hl * (.05 + .12 * np.clip(1 - v / .33, 0, 1)))[..., None]); return np.dstack([np.clip(c, 0, 1), m])
def put(c, L, h, side, rim):
    """буква с боком и светом"""
    for i in range(side, 0, -1): s = np.roll(np.roll(L, i, 0), int(i * .45), 1); c = over(c, hx('#5a0a4a') * (.55 + .45 * i / side), s)
    c = c * (1 - (B(np.roll(L, side + 14, 0), 18) * (1 - L) * .55)[..., None]); d = cv2.distanceTransform((L > .5).astype(np.uint8), cv2.DIST_L2, 5); bev = np.clip(d / rim, 0, 1); gy, gx = np.gradient(B(np.minimum(d, rim), 1.5)); lt = np.clip(gx * .45 + gy * .9, -1, 1)
    y = np.clip((v - (.5 - h / 2)) / h, 0, 1)[..., None]; f = np.where(y < .4, hx('#ffffff') * (1 - y / .4) + hx('#fff0c8') * y / .4, np.where(y < .72, hx('#fff0c8') * (1 - (y - .4) / .32) + hx('#ffc94a') * (y - .4) / .32, hx('#ffc94a') * (1 - (y - .72) / .28) + hx('#ff8a2a') * (y - .72) / .28)); f = f * (.93 + .07 * bev[..., None]); z = np.clip(lt * .5 + .5, 0, 1)[..., None]; f = np.where((bev < 1)[..., None], np.clip(f * z + hx('#ff5a1a') * (1 - z) + z ** 3 * .25, 0, 1), f); return over(c, f, L)
def big():
    m = tile(); c = base(m); F, a = ring(.5, .505, .335, .046, 160, .85); g = F * a[..., None]; c = screen(c, sum(B(g, s * N) * k for s, k in ((.02, .5), (.06, .45), (.14, .4)))); c = over(c, F, a); L = letter(.505, .50, .43); return finish(put(c, L, .43, 26, 13), m)
def small(w, h, th):
    m = tile(.01, .21); c = base(m) * .82; F, a = ring(.5, .5, .372, w, 160, .12); g = F * a[..., None]; c = screen(c, B(g, .05 * N) * .7); c = over(c, F, a); L = letter(.515, .5, h, th); return finish(put(c, L, h, 14, 8), m)
if __name__ == '__main__':
    img = lambda a: Image.fromarray((a * 255 + .5).astype(np.uint8), 'RGBA'); B1, S1, S2 = img(big()), img(small(.056, .48, .012)), img(small(.066, .54, .035)); B1.save(f'{D}/icon.png'); B1.resize((512, 512), Image.LANCZOS).save(f'{D}/../desktop/icon.png', optimize=True); P = []
    for s in (16, 20, 24, 32, 40, 48, 64, 96, 128, 256): b = io.BytesIO(); (B1 if s >= 64 else S1 if s >= 32 else S2).resize((s, s), Image.LANCZOS).save(b, 'PNG'); P.append((s, b.getvalue()))
    o = 6 + 16 * len(P); H = struct.pack('<HHH', 0, 1, len(P)); T = b''
    for s, b in P: H += struct.pack('<BBBBHHII', s % 256, s % 256, 0, 0, 1, 32, len(b), o + len(T)); T += b
    open(f'{D}/icon.ico', 'wb').write(H + T); print('icon.ico', (len(H) + len(T)) // 1024, 'KB')
    if os.environ.get('SHOW'):
        S = Image.new('RGB', (1500, 700), (30, 34, 42)); t = B1.resize((640, 640), Image.LANCZOS); S.paste(t, (20, 30), t); x = 690
        for s, b in P[::-1][1:]: t = Image.open(io.BytesIO(b)).convert('RGBA'); S.paste(t, (x, 40), t); x += s + 14
        x = 690
        for s, b in P[:6]: t = Image.open(io.BytesIO(b)).convert('RGBA').resize((120, 120), Image.NEAREST); S.paste(t, (x, 260), t); x += 130
        ImageDraw.Draw(S).rectangle((680, 440, 1500, 640), fill=(238, 240, 245)); x = 700
        for s, b in P[::-1][1:]: t = Image.open(io.BytesIO(b)).convert('RGBA'); S.paste(t, (x, 480), t); x += s + 14
        S.save(os.environ['SHOW'])
