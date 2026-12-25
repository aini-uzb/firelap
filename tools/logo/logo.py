"""Собирает знак FIRELAP RACING из съёмки sign.py в картинки игры. python tools/logo/logo.py папка [куда, по умолчанию game/assets]
logo_on буквы горят, logo_z жар поверх слова FIRE (дышит, как пламя), logo_off погасшие буквы, logo_ring кольцо, logo_run огонь, который бежит по кольцу
(в плоскости кольца, поворачивает его CSS), logo_ref отражение в мокром асфальте, logo_m малый знак для угла меню. Числа кольца для game/logo.css печатает css.py"""
import numpy as np, cv2, json, sys, os
from PIL import Image
sys.stdout.reconfigure(encoding='utf8')
D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', '..', 'game', 'assets')
J = json.load(open(f'{D}/cam.json')); L = lambda n: np.load(f'{D}/{n}.npy').astype(np.float32); V = 5.6  # половина стороны плоскости кольца
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def tone(x, e=1.25):
    """сжать яркое, не теряя цвет"""
    m = x.max(-1, keepdims=True) + 1e-6; t = 1 - np.exp(-m * e); w = np.clip((m - 1.5) / 6, 0, 1) ** .7; return x / m * t * (1 - w) + t * w
def glow(x, H, K):
    p = int(H * .25); y = cv2.copyMakeBorder(x, p, p, p, p, cv2.BORDER_CONSTANT); return sum(cv2.GaussianBlur(y, (0, 0), s * H) * k for s, k in K)[p:-p, p:-p]
def punch(a, k=.34):
    """контраст и цвет букв, как на обложке"""
    c = a[..., :3]; l = c.mean(-1, keepdims=True); c = np.clip(l + (c - l) * 1.12, 0, 1); c = c + (c - .46) * k * (1 - np.abs(2 * c - 1)); return np.dstack([np.clip(c, 0, 1), a[..., 3:]])
def rgba(c, al):
    """свет поверх любого фона: непрозрачность не меньше яркости, цвет тогда точен на тёмном"""
    d = srgb(tone(c)); a = np.maximum(al, d.max(-1, keepdims=True)); return np.dstack([np.where(a > 1e-4, d / np.maximum(a, 1e-4), 0), a])
def edge(a, k=.05):
    h, w = a.shape[:2]; f = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / (k * n), 0, 1); m = f(h)[:, None] * f(w)[None]; m = m * m * (3 - 2 * m); a = a.copy(); a[..., 3] *= m; return a
def save(n, a, q=82, aq=88, w=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA'); im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS) if w and w != im.width else im; f = f'{OUT}/{n}.webp'; im.save(f, quality=q, alpha_quality=aq, method=6); print(n, im.size, round(os.path.getsize(f) / 1024), 'КБ')
on, off, fire, ring = map(L, ('on', 'off', 'fire', 'ring')); H, W = on.shape[:2]; bx = J['box']; xs = (bx[0][0] + bx[1][0]) / 2
K1 = ((.008, .30), (.022, .20), (.06, .13), (.15, .06)); lit = on[..., :3] + fire[..., :3] * .30; al = on[..., 3:]; e = np.minimum(np.maximum(lit - .32, 0), 4) * al
if __name__ == '__main__':
    WD = 1500
    save('logo_off', rgba(off[..., :3] * 1.5, off[..., 3:]), 80, w=WD); save('logo_on', edge(punch(rgba(lit * 1.12 + glow(e, H, K1) * .55, al))), 84, w=WD)
    # жар слова FIRE: только он ярче и шире светит
    gx = np.arange(W)[None, :, None] / W; hot = np.clip((on[..., :1] - on[..., 2:3]) * 1.6, 0, 1); h = lit * hot * np.array([1., .92, .55]); z = h * .75 + glow(np.minimum(h, 4), H, ((.012, .5), (.04, .36), (.11, .24))); x1 = int(W * .66); a = edge(rgba(z, 0), .06); a[..., 3] *= np.clip((x1 - np.arange(W)) / (W * .10), 0, 1)[None] ** 1.5 * (1 - al[..., 0] * (1 - cv2.dilate(np.clip(hot[..., 0] * 3, 0, 1).astype(np.float32), np.ones((9, 9))))); save('logo_z', a[:, :x1], 76, 78, 760)
    save('logo_m', edge(punch(rgba(lit * 1.2 + glow(e, H, ((.014, .4), (.05, .2))) * .5, al))), 86, 86, 640)
    r = ring[..., :3]; save('logo_ring', edge(rgba(r + glow(np.maximum(r - .25, 0), H, K1) * .5, ring[..., 3:]), .02), 80, 84, WD)
    # огонь в своей плоскости: голова смотрит на 0 градусов, хвост позади
    N = 1000; yy, xx = np.mgrid[0:N, 0:N]; X = (xx + .5) / N * 2 * V - V; Y = V - (yy + .5) / N * 2 * V; rr = np.hypot(X, Y); th = np.arctan2(Y, X); mid = (J['RO'] + J['RI']) / 2; hw = (J['RO'] - J['RI']) / 2; d = (th % (2 * np.pi)) / (2 * np.pi); dl = d * 2 * np.pi * mid
    A, B, C = np.array([1., .86, .5]), np.array([1., .36, .02]), np.array([1., .05, .30]); t = d[..., None]; col = np.where(t < .16, A + (B - A) * t / .16, B + (C - B) * np.clip((t - .16) / .5, 0, 1)); k = np.clip(1 - d / .92, 0, 1) ** 1.7; nose = np.clip(dl / .9, 0, 1) ** .5; wd = hw * (.06 + .94 * nose)
    body = np.exp(-(np.abs(rr - mid) / (wd * .92 + 1e-4)) ** 5) * k * np.clip(dl / .12, 0, 1); line = np.exp(-((rr - mid) / .055) ** 2) * k; T = (body[..., None] * col * 1.5 + line[..., None] * col * (np.exp(-d * 7) * 7 + .8)[..., None]).astype(np.float32); sp = 2 * V / N; T += sum(cv2.GaussianBlur(np.minimum(T, 5), (0, 0), s / sp) * q for s, q in ((.07, .35), (.2, .22), (.45, .12))); save('logo_run', edge(rgba(T, 0), .03), 80, 82, 720)
    m = (lit * al).astype(np.float32); m = cv2.resize(m, (400, 160), interpolation=cv2.INTER_AREA)[::-1]; m = cv2.resize(m, (400, 380)); m = cv2.GaussianBlur(cv2.copyMakeBorder(m, 40, 40, 40, 40, cv2.BORDER_CONSTANT), (0, 0), sigmaX=6, sigmaY=20); save('logo_ref', edge(rgba(m * 1.5, 0), .12), 70, 70)
