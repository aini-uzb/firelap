"""Раскладывает обложку на живые слои экрана загрузки. python tools/logo/load.py папка_обложки [куда, по умолчанию game/assets]
load_bg улица, load_l и load_r машины с тенью и отсветом на асфальте, load_fa load_fb load_fc огонь кольца (три кадра сменяют друг друга), load_zap молнии и искры между машинами,
load_tail хвост заряда. load_rain, load_drops, load_drop остаются прежними: python tools/logo/wet.py. Печатает места слоёв в процентах кадра 16:9"""
import numpy as np, cv2, sys, os, json, subprocess
from PIL import Image
sys.stdout.reconfigure(encoding='utf8'); D = os.path.abspath(sys.argv[1]); HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', '..', 'game', 'assets')); os.chdir(D); sys.path.insert(0, D)
from dev import srgb, tone, blur
tot = 0; W, H = 1920, 1080; J = json.load(open('pts_wide.json')); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); B = lambda x, s: cv2.GaussianBlur(x, (0, 0), s)
def save(n, c, a=None, w=None, q=78, aq=80):
    global tot
    x = c if a is None else np.dstack([np.where(a[..., None] > .003, c, 0), a]); im = Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8), 'RGB' if a is None else 'RGBA'); im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS) if w and w != im.width else im
    f = f'{OUT}/{n}.webp'; im.save(f, quality=q, alpha_quality=aq, method=6); k = os.path.getsize(f); tot += k; print(f'{n} {im.size} {k // 1024} КБ')
def look(base, parts, out):
    subprocess.run([sys.executable, 'finish.py', 'wide', out, 'nologo'], env={**os.environ, 'BASE': base, 'PARTS': parts, 'PYTHONIOENCODING': 'utf8'}, check=True, stdout=subprocess.DEVNULL); return cv2.resize(cv2.imread(out)[..., ::-1], (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
def place(n, x0, y0, x1, y1): print(f'   {n}: left {x0 / W * 100:.2f}% top {y0 / H * 100:.2f}% width {(x1 - x0) / W * 100:.2f}% height {(y1 - y0) / H * 100:.2f}%')
load = lambda n: cv2.resize(np.load(n).astype(np.float32), (W, H), interpolation=cv2.INTER_AREA)
bg = look('street', 'haze,tone', 'l_bg.png'); cars = look('nofx', 'wheels,haze,tone', 'l_cars.png'); mt = load('matte_wide.npy'); save('load_bg', bg, q=80)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
for n, m in (('load_l', mt[..., 0]), ('load_r', mt[..., 1])):
    m = np.clip(m, 0, 1); ys, xs = np.where(m > .5); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max(); K = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 41)); m = np.maximum(m, cv2.morphologyEx((m > .5).astype(np.float32), cv2.MORPH_CLOSE, np.ones((9, 9))))
    sh = B(np.roll(cv2.dilate((m > .5).astype(np.float32), K), 40, 0), 16); low = sm(y1 - (y1 - y0) * .34, y1 - (y1 - y0) * .10, yy); a = np.maximum(m, sm(.10, .85, sh) * low); X0, X1, Y0, Y1 = max(0, x0 - 70), min(W, x1 + 70), y0 - 16, min(H, y1 + 110)
    e = np.minimum(np.minimum((xx - X0) / 40 if X0 else 1., (X1 - xx) / 40 if X1 < W else 1.), np.minimum((yy - Y0) / 8, (Y1 - yy) / 50)); a = a * sm(0, 1, np.clip(e, 0, 1)); save(n, cars[Y0:Y1, X0:X1], a[Y0:Y1, X0:X1], None, 82, 80); place(n, X0, Y0, X1, Y1)
def light(x, n, box, q, w=None, k=1., soft=60):
    d = srgb(tone(x * k, 1.15)); a = np.clip(d.max(-1), 0, 1); c = d / np.maximum(a, 1e-3)[..., None]; x0, y0, x1, y1 = box; e = np.minimum(np.minimum(xx - x0, x1 - xx), np.minimum(yy - y0 if y0 else 9e9, y1 - yy)) / soft; a = a * sm(0, 1, np.clip(e, 0, 1)); save(n, c[y0:y1, x0:x1], a[y0:y1, x0:x1], w, q, 72); place(n, *box)
gv = J['ground'] * H; up = 1 - sm(gv - 3, gv + 3, yy)[..., None]; cx, cy = J['ringc'][0] * W, J['ringc'][1] * H
for n, f in (('load_fa', 'fire_ring_wide.npy'), ('load_fb', 'fire_ring31_wide.npy'), ('load_fc', 'fire_ring28_wide.npy')):
    fr = load(f) * up; q = fr.copy()
    for i in range(1, 15): z = 1 + .012 * i; q = np.maximum(q, cv2.warpAffine(fr, np.float32([[z, 0, cx * (1 - z)], [0, z, cy * (1 - z) - i * 1.7]]), (W, H)) * (1 - i / 15) ** 1.6)
    x = (fr * .62 + q * .6) * np.array([1., 1.15, .8], np.float32) * up; x += sum(blur(np.minimum(x, 6), s * H) * k for s, k in ((.006, .22), (.02, .16), (.06, .12))); light(x, n, (int(cx - 820), 0, int(cx + 820), int(gv + 60)), 62, 860, soft=230)
d = np.maximum(load('full_wide.npy') - load('nofx_wide.npy'), 0); d = d * sm(.7, 2.2, d.max(-1))[..., None]; kx, ky = J['core'][0] * W, J['core'][1] * H; ta = np.arctan2(.235 * H - ky, .765 * W - kx); rr = np.hypot(xx - kx, yy - ky); da = np.abs(np.angle(np.exp(1j * (np.arctan2(yy - ky, xx - kx) - ta)))); d *= (1 - (1 - sm(.20, .34, da)) * sm(26, 80, rr))[..., None]; d += sum(blur(np.minimum(d, 14), s * H) * k for s, k in ((.003, .3), (.010, .2), (.035, .14), (.10, .08))); light(d, 'load_zap', (int(kx - 470), int(ky - 330), int(kx + 470), int(ky + 420)), 70, 1000)
A_ = look('nofx', 'wheels,haze,tone,comet', 'l_tail.png'); d = np.clip((A_ - cars) / np.maximum(1 - cars, .06), 0, 1); d = np.where(d < .02, 0, d); a = d.max(-1); c = d / np.maximum(a, 1e-3)[..., None]; bx = (int(kx - 430), int(ky - 400), int(kx + 640), int(ky + 260)); e = np.minimum(np.minimum(xx - bx[0], bx[2] - xx), np.minimum(yy - bx[1], bx[3] - yy)) / 60; a = a * sm(0, 1, np.clip(e, 0, 1)); save('load_tail', c[bx[1]:bx[3], bx[0]:bx[2]], a[bx[1]:bx[3], bx[0]:bx[2]], 860, 70, 72); place('load_tail', *bx)
print('всего', tot // 1024, 'КБ', 'заряд', J['core'], 'фары', J['lampsA'], J['lampsB'], 'кольцо', J['ringc'][:2], J['ring'][0][:2], J['ring'][12][:2])
