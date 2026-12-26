"""Снимки для карточек режимов, карьеры и карт из съёмки check/shots.js. python tools/shots.py имя[,имя] [лист для просмотра.jpg]
Кадры берёт из check/имя.txt, чуть правит свет и кладёт каждый своим файлом в game/assets/tiles/ключ.webp (порядок ключей в game/menu.js, SHOTS)"""
import base64, os, re, sys
import numpy as np, cv2
from PIL import Image, ImageDraw
sys.stdout.reconfigure(encoding='utf8')
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
N = 960
EV = dict(race=1.2, duel=1.3, hunt=1.25, w6=1.5, w10=1.35, w14=1.4, w7=1.2, w4=1.2)  # тёмные кадры чуть светлее
G = {}
for n in sys.argv[1].split(','):
    for k, b in re.findall(r'"(\w+) data:image/jpeg;base64,([A-Za-z0-9+/=]+)', open(f'{R}/check/{n}.txt', encoding='utf8').read()):
        if not k.startswith('oko'): G[k] = cv2.imdecode(np.frombuffer(base64.b64decode(b), np.uint8), 1)[..., ::-1].astype(np.float32) / 255


def grade(x):
    """свет как в игре: немного контраста, пережжённое жёлтое становится тёплым белым, края чуть темнее"""
    h, w = x.shape[:2]
    y = x + (x - .45) * .16 * (1 - np.abs(2 * x - 1))
    # чистый жёлтый (синего нет, красный и зелёный упёрлись) это срез яркости, а не цвет огня
    hot = np.clip((np.minimum(y[..., 0], y[..., 1]) - .72) / .28, 0, 1) * np.clip((y[..., 0] - y[..., 2] - .25) / .5, 0, 1)
    hot = cv2.GaussianBlur(hot, (0, 0), h * .004)[..., None]
    y = y * (1 - hot) + hot * np.stack([y[..., 0], y[..., 1] * .82 + .02, np.maximum(y[..., 2], y[..., 1] * .46)], -1)
    g = np.maximum(y - .7, 0)
    y = y + cv2.GaussianBlur(g, (0, 0), h * .02) * .35
    yy, xx = np.mgrid[0:h, 0:w] / h
    v = 1 - .3 * np.clip(np.hypot((xx - .5) * 1.1, yy - .48) - .4, 0, 1) ** 1.2 * 1.6
    return np.clip(y * v[..., None], 0, 1)


D = f'{R}/game/assets/tiles'
os.makedirs(D, exist_ok=True)
sheet, kb = [], 0
for k, x in G.items():
    h, w = x.shape[:2]
    s = min(h, w)
    x = x[(h - s) // 2:(h + s) // 2, (w - s) // 2:(w + s) // 2]
    x = np.clip(1 - (1 - x) ** EV.get(k, 1), 0, 1).astype(np.float32)
    x = grade(cv2.resize(x, (N, N), interpolation=cv2.INTER_AREA)).astype(np.float32)
    x = x + (x - cv2.GaussianBlur(x, (0, 0), .9)) * .35
    im = Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8))
    im.save(f'{D}/{k}.webp', quality=82, method=6)
    kb += os.path.getsize(f'{D}/{k}.webp') // 1024
    sheet.append((k, im.resize((340, 340), Image.LANCZOS)))
print('снимков', len(G), 'весят', kb, 'КБ')
if len(sys.argv) > 2:
    q = Image.new('RGB', (6 * 340, -(-len(sheet) // 6) * 340))
    d = ImageDraw.Draw(q)
    for i, (k, im) in enumerate(sheet):
        q.paste(im, (i % 6 * 340, i // 6 * 340))
        d.text((i % 6 * 340 + 8, i // 6 * 340 + 6), k, fill=(255, 255, 0))
    q.save(sys.argv[2], quality=90)
