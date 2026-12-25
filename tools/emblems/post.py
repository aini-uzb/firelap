# Из кадров Blender: свечение, яркость, прозрачность, уменьшение.
# python post.py pack папка: ленты в game/assets, game/arm_map.js, лист check/shots/emblems.jpg. python post.py sheet папка режим лист.jpg номера: черновик
import sys, os, json, numpy as np, cv2; from PIL import Image, ImageDraw
SZ, FR = 176, 24; HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
hexl = lambda h: np.array([(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))], 'f')
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
def tone(c):
    'кривая: сочные цвета целы, в белое уходит только самое яркое (Khronos PBR Neutral)'
    x = c.min(-1, keepdims=True); off = np.where(x < .08, x - 6.25 * x * x, .04); c = c - off; pk = c.max(-1, keepdims=True); a = .72; d = 1 - a; n = 1 - d * d / (pk + d - a); q = c * n / np.maximum(pk, 1e-6); g = 1 - 1 / (.05 * (pk - n) + 1); return np.where(pk < a, c, q * (1 - g) + n * g)
def blur(q, s):
    'размытие; широкое считаем на уменьшенной картинке'
    if s < 5: return cv2.GaussianBlur(q, (0, 0), s, borderType=cv2.BORDER_CONSTANT)
    h, w = q.shape[:2]; return cv2.resize(cv2.GaussianBlur(cv2.resize(q, (w // 4, h // 4), interpolation=cv2.INTER_AREA), (0, 0), s / 4, borderType=cv2.BORDER_CONSTANT), (w, h), interpolation=cv2.INTER_CUBIC).clip(0)
def star(H, W, u, v, a, size, col):
    'блёстка с четырьмя лучами'
    y, x = np.ogrid[0:H, 0:W]; x = ((x + .5) / W - u).astype('f'); y = ((y + .5) / H - v).astype('f'); s = .055 * size * (.5 + .5 * a); d = np.sqrt(x * x + y * y); r = lambda p, q: np.exp(-np.abs(p) / (s * .10)) * np.exp(-(q / s) ** 2 * 1.2)
    return (a * (r(x, y / 1.35) + r(y, x) + .9 * np.exp(-(d / (s * .22)) ** 2) + .16 * np.exp(-(d / (s * .8)) ** 2)))[..., None] * np.array(col, 'f')
def grade(I, gl, z, out=SZ):
    I = np.nan_to_num(I.astype('f'), posinf=100); H, W = I.shape[:2]; a = np.clip(I[..., 3:], 0, 1); C = I[..., :3] * float(z['expo']); T = hexl(str(z['tint'])); T = T / T.max(); L = (C * (.25, .6, .15)).sum(-1, keepdims=True); C = np.maximum(L + (C - L) * 1.10 * float(z['sat']), 0)
    # огонь и свет прибавляются к фону, поэтому яркость считаем вместе с прозрачностью и поднимаем её там, где светло
    P = np.clip(enc(tone(C)), 0, 1); a = np.maximum(a, P.max(-1, keepdims=True))
    m = C.max(-1, keepdims=True); B = C * np.clip((m - .9) / np.maximum(m, 1e-4), 0, 1); B = B / (1 + B.max(-1, keepdims=True) * .05); bl = lambda q, s: blur(q, s * W)
    G = (bl(B, .007) * .26 + bl(B, .024) * .26 + bl(B, .065) * .34) * float(z['bloom']); g1 = G.max(-1, keepdims=True); G = G * .5 + g1 * T * .5
    al = a if a.ndim == 3 else a[..., None]; ha = bl(al[..., 0], .045)[..., None] * .34 + bl(al[..., 0], .016)[..., None] * .16; G = G + ha * T * .55 * float(z['halo'])
    g = G / (1 + .55 * G.max(-1, keepdims=True)); g = np.clip(enc(g), 0, 1) * np.clip(G.max(-1, keepdims=True) * 6, 0, 1); lum = g.max(-1, keepdims=True); ga = np.clip(lum, 0, 1) ** 1.25; g = np.where(lum > 1e-4, g / np.maximum(lum, 1e-4), 0) * ga
    e = np.minimum(np.minimum(np.arange(W) + .5, W - np.arange(W) - .5), 1e9) / W; e = np.clip(e / .055, 0, 1); e = e * e * (3 - 2 * e); w = (e[None] * e[:, None])[..., None]; g, ga = g * w, ga * w; e = np.clip(np.minimum(np.arange(W) + .5, W - np.arange(W) - .5) / W / .02, 0, 1); e = (e[None] * e[:, None])[..., None]; P, a = P * e, a * e
    inside = .28; P = P + g * (1 - P) * (1 - a * (1 - inside)); A = 1 - (1 - a) * (1 - ga)
    for u, v, k, s, *c in gl: q = np.clip(star(H, W, u, v, k, s, c), 0, 1) * w; P = P + q * (1 - P); A = 1 - (1 - A) * (1 - q.max(-1, keepdims=True))
    Q = np.concatenate([P, A], -1).astype('f')
    if out != W: Q = cv2.resize(Q, (out, out), interpolation=cv2.INTER_AREA); s = cv2.GaussianBlur(Q, (0, 0), .8); Q[..., :3] = Q[..., :3] + (Q[..., :3] - s[..., :3]) * .35; Q[..., :3] = np.clip(Q[..., :3], 0, Q[..., 3:])
    return np.concatenate([np.clip(Q[..., :3] / np.maximum(Q[..., 3:], 1e-3), 0, 1), np.clip(Q[..., 3:], 0, 1)], -1)
img = lambda q: Image.fromarray((q * 255 + .5).astype('u1'), 'RGBA')
def load(d, k, mode, out=SZ): z = np.load(f'{d}/{k:02d}_{mode}.npz'); G = json.loads(str(z['gl'])); return [grade(i, g, z, out) for i, g in zip(z['im'], G)], list(z['fr'])
def cell(q, s, bg):
    im = img(q).resize((s, s), Image.LANCZOS) if q.shape[0] != s else img(q)
    b = bg.resize((s, s)) if isinstance(bg, Image.Image) else Image.new('RGB', (s, s), bg); b.paste(im, (0, 0), im); return b
INK = '#0c0a24'
def asphalt(w, h):
    r = np.random.default_rng(3); n = r.normal(size=(h, w)); n = cv2.GaussianBlur(n, (0, 0), .8) * 26 + cv2.GaussianBlur(n, (0, 0), 14) * 120; g = np.clip(98 + n, 0, 255); return Image.fromarray(np.stack([g, g, g * 1.03], -1).clip(0, 255).astype('u1'))
def sheet(d, ks, mode, path):
    'черновой лист: крупно на синеве, белом и чёрном, потом 60 px'
    R = []
    for k in ks:
        if not os.path.exists(f'{d}/{k:02d}_{mode}.npz'): continue
        F, fr = load(d, k, mode, 352 if mode != 'big' else 512); n = min(4, len(F)); row = Image.new('RGB', (n * 300 + 150 * 2 + 70, 300), INK)
        for i in range(n): row.paste(cell(F[i * len(F) // n], 300, INK), (i * 300, 0))
        for j, bg in enumerate(('#ffffff', asphalt(150, 150))): row.paste(cell(F[0], 150, bg), (n * 300 + 150 * j, 0)); row.paste(cell(F[len(F) // 2], 150, ('#000000', asphalt(150, 150))[j]), (n * 300 + 150 * j, 150))
        for j, bg in enumerate((INK, asphalt(60, 60), INK, asphalt(60, 60))): row.paste(cell(F[j % len(F)], 60, bg), (n * 300 + 305, 5 + 72 * j))
        R.append(row)
    S = Image.new('RGB', (max(r.width for r in R), 300 * len(R)))
    for i, r in enumerate(R): S.paste(r, (0, 300 * i))
    S.save(path, quality=90)
def ready(d, k, m, out):
    'обработанные кадры лентой в PNG рядом со съёмкой: второй раз не считаем'
    z, p = f'{d}/{k:02d}_{m}.npz', f'{d}/{k:02d}_{m}_{out}.png'
    if not os.path.exists(p) or os.path.getmtime(p) < max(os.path.getmtime(z), os.path.getmtime(__file__)):
        F, fr = load(d, k, m, out); S = Image.new('RGBA', (out * len(F), out)); [S.paste(img(q), (i * out, 0)) for i, q in enumerate(F)]; S.save(p, compress_level=1); json.dump([int(x) for x in fr], open(p + '.json', 'w'))
    A = np.asarray(Image.open(p)).astype('f') / 255; return [A[:, i * out:(i + 1) * out] for i in range(A.shape[1] // out)], json.load(open(p + '.json'))
def frames(d, k):
    'лучшее, что снято: 24 кадра, или 8 и 4, растянутые до 24'
    for m in ('full', 'eight', 'quick'):
        if os.path.exists(f'{d}/{k:02d}_{m}.npz'): F, fr = ready(d, k, m, SZ); return [F[max(i for i, x in enumerate(fr) if x <= f)] for f in range(FR)], m
    return [np.zeros((SZ, SZ, 4), 'f')] * FR, 'нет'
def webp(im, path, limit, qs, **k):
    for q in qs:
        im.save(path, 'WEBP', quality=q, alpha_quality=min(100, q + 8), method=4, **k)
        if os.path.getsize(path) <= limit: break
    print(os.path.relpath(path, ROOT), im.size, f'{os.path.getsize(path) / 1024:.0f} КБ, качество {q}')
def attr(k, n, d):
    import re; s = open(f'{HERE}/e{k:02d}.py', encoding='utf8').read(); m = re.search(r'^([A-Z, ]+) = (.+)$', s, re.M); N = [x.strip() for x in m[1].split(',')]; V = eval(m[2]); return V[N.index(n)] if n in N else d
def pack(d):
    'ленты игры, карта и лист для просмотра'
    no = [k for k in range(16) if not any(os.path.exists(f'{d}/{k:02d}_{m}.npz') for m in ('full', 'eight', 'quick'))]
    if no: sys.exit(f'Нет съёмок эмблем {no} в {d}: ленты не тронуты. Снимите их: bash tools/emblems/run.sh ' + ' '.join(map(str, no)))
    S = Image.new('RGBA', (SZ * FR, SZ * 16)); B = Image.new('RGBA', (2048, 2048)); T, P, ALL = [], [], []
    for k in range(16):
        F, m = frames(d, k); ALL.append(F); T.append(attr(k, 'A', '#ffffff')); P.append(attr(k, 'FPS', 16)); b = attr(k, 'BEST', 3); [S.paste(img(q), (i * SZ, k * SZ)) for i, q in enumerate(F)]
        if os.path.exists(f'{d}/{k:02d}_big.npz'): q = ready(d, k, 'big', 512)[0][0]; mb = 'big'
        else: z = next((x for x in ('full', 'eight', 'quick') if os.path.exists(f'{d}/{k:02d}_{x}.npz')), None); mb = z; L, fr = ready(d, k, z, 352) if z else ([np.zeros((352, 352, 4), 'f')], [0]); q = np.clip(cv2.resize(L[int(np.argmin([abs(x - b) for x in fr]))], (512, 512), interpolation=cv2.INTER_CUBIC), 0, 1)
        B.paste(img(q), (k % 4 * 512, k // 4 * 512)); print(k, m, mb)
    webp(S, f'{ROOT}/game/assets/arms.webp', 4e6, (92, 88, 84, 80, 75, 70, 65)); webp(B, f'{ROOT}/game/assets/arms_big.webp', 9e5, (92, 88, 84, 80, 75, 70, 64))
    open(f'{ROOT}/game/arm_map.js', 'w', encoding='utf8', newline='\n').write(f"""// Объёмные эмблемы способностей. Пишет tools/emblems/post.py, руками не править.
// assets/arms.webp: строка это номер способности, в ней FR кадров по SZ точек, последний кадр стыкуется с первым. assets/arms_big.webp: по одной 512 точек, сетка 4 на 4.
export const FR = {FR},
  SZ = {SZ},
  // главный цвет: свет на плитке и на асфальте
  TINT = [{', '.join(f"'{x}'" for x in T)}],
  // кадров в секунду
  FPS = [{', '.join(map(str, P))}];
""")
    # лист: 60, 110, 176 на синеве и на асфальте, потом шесть кадров петли. Берём уже сжатую ленту: видно то же, что в игре
    A = np.asarray(Image.open(f'{ROOT}/game/assets/arms.webp').convert('RGBA')).astype('f') / 255; W = 2 * (60 + 110 + 176 + 40) + 6 * 150 + 20; Z = Image.new('RGB', (W, 16 * 190 + 10), INK); As = asphalt(386, 190)
    for k in range(16):
        x = 0; b = attr(k, 'BEST', 3); q = A[k * SZ:(k + 1) * SZ, b * SZ:(b + 1) * SZ]; y0 = 5 + k * 190; Z.paste(As, (386, y0))
        for bg in range(2):
            x = 386 * bg + 8
            for s in (60, 110, 176): im = img(q).resize((s, s), Image.LANCZOS) if s != SZ else img(q); Z.paste(im, (x, y0 + (190 - s) // 2), im); x += s + 12
        for i in range(6): im = img(A[k * SZ:(k + 1) * SZ, i * 4 * SZ:(i * 4 + 1) * SZ]).resize((146, 146), Image.LANCZOS); Z.paste(im, (786 + i * 150, y0 + 22), im)
    os.makedirs(f'{ROOT}/check/shots', exist_ok=True); Z.save(f'{ROOT}/check/shots/emblems.jpg', quality=90)
if __name__ == '__main__':
    c, d = sys.argv[1:3]
    if c == 'sheet': sheet(d, [int(x) for x in sys.argv[5:]], sys.argv[3], sys.argv[4])
    if c == 'pack': pack(d)
    if c == 'ready': k = int(sys.argv[3]); frames(d, k); os.path.exists(f'{d}/{k:02d}_big.npz') and ready(d, k, 'big', 512)
