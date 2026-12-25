"""Картинки карточек режимов, карьеры и карт из съёмки check/shots.js. python tools/shots.py имя [лист для просмотра.jpg]
Кадры берёт из check/имя.txt, правит цвет и свет и складывает в game/assets/shots.webp: 6 в ряд, порядок в списке KEYS (тот же в game/menu.js, SHOT)"""
import base64, os, re, sys
import numpy as np, cv2
from PIL import Image, ImageDraw
sys.stdout.reconfigure(encoding='utf8'); R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); N, C = 340, 6
KEYS = ['race', 'elim', 'smash', 'stunt', 'gates', 'duel', 'hunt', 'free', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'w10', 'w11', 'w12', 'w13', 'w14', 'city', 'wood']
EV = dict(race=1.25, duel=1.35, hunt=1.25, w6=1.5, w10=1.35, w14=1.4, w7=1.2, w4=1.2)  # тёмные кадры чуть светлее
G = {}
for n in sys.argv[1].split(','):
    for k, b in re.findall(r'"(\w+) data:image/jpeg;base64,([A-Za-z0-9+/=]+)', open(f'{R}/check/{n}.txt', encoding='utf8').read()): G[k] = cv2.imdecode(np.frombuffer(base64.b64decode(b), np.uint8), 1)[..., ::-1].astype(np.float32) / 255
def grade(x):
    """сочнее и глубже: тени в фиолетовый, света в огонь, светлое светится, низ темнее под подпись"""
    h, w = x.shape[:2]; l = x.mean(-1, keepdims=True); y = l + (x - l) * 1.28; g = np.maximum(y - .62, 0); g = sum(cv2.GaussianBlur(g, (0, 0), s * h) * k for s, k in ((.012, .5), (.04, .35))); y = y + g; l = np.clip(y.mean(-1, keepdims=True), 0, 1)
    y = y + (1 - l) ** 3 * np.array([.035, -.012, .085]) + l ** 2 * np.array([.05, .012, -.04]); y = np.clip(y, 0, 1); y = y + (y - .45) * .30 * (1 - np.abs(2 * y - 1)); yy, xx = np.mgrid[0:h, 0:w] / h; v = 1 - .42 * np.clip(np.hypot((xx - .5) * 1.15, yy - .46) - .34, 0, 1) ** 1.2 * 1.8
    y = y * np.clip(v, 0, 1)[..., None]; k = np.clip((yy - .60) / .40, 0, 1)[..., None] ** 1.3 * .80; y = y * (1 - k) + np.array([.085, .025, .20]) * k; return np.clip(y, 0, 1)
S = Image.new('RGB', (C * N, -(-len(KEYS) // C) * N), (21, 10, 46)); miss = []
for i, k in enumerate(KEYS):
    if k not in G: miss.append(k); continue
    x = grade(cv2.resize(np.clip(1 - (1 - G[k]) ** EV.get(k, 1), 0, 1).astype(np.float32), (N * 2, N * 2), interpolation=cv2.INTER_AREA)); x = cv2.resize(x.astype(np.float32), (N, N), interpolation=cv2.INTER_AREA); x = x + (x - cv2.GaussianBlur(x, (0, 0), 1.0)) * .5; S.paste(Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)), (i % C * N, i // C * N))
if len(sys.argv) > 2: q = S.copy(); d = ImageDraw.Draw(q); [d.text((i % C * N + 8, i // C * N + 6), k, fill=(255, 255, 0)) for i, k in enumerate(KEYS)]; q.save(sys.argv[2], quality=88)
f = f'{R}/game/assets/shots.webp'; S.save(f, quality=78, method=6); print('карточек', len(KEYS) - len(miss), 'нет', miss, S.size, os.path.getsize(f) // 1024, 'КБ')
