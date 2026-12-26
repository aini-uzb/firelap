# Карта сверху из чисел dump.mjs: python tools/land/draw.py файл.bin картинка.png. Рельеф с тенями, вода, дорога по участкам, вершины, мосты (белым), тоннели (чёрным), трамплины, развилки, внизу профиль высот и крутизна
import sys, json, numpy as np
from PIL import Image, ImageDraw, ImageFont
f, out = sys.argv[1:3]; h = json.load(open(f + '.json', encoding='utf8')); W, H, N = h['W'], h['H'], h['N']; b = np.fromfile(f, dtype='<f4')
a = b[:W * H].reshape(H, W); o = 2 * W * H; X, Y, Z, K = (b[o + i * N:o + (i + 1) * N] for i in range(4)); L = N * h['ds']; sea = h.get('sea', 4)
gx, gz = np.gradient(a, axis=1), np.gradient(a, axis=0); q = h['size'][0] / W; sh = np.clip(.62 + (gx * .6 + gz * .5) / q * .9, .15, 1.25)[..., None]
t = np.clip((a - sea) / 160, 0, 1)[..., None]; c = (np.array([112, 130, 74]) * (1 - t) + np.array([214, 200, 180]) * t) * sh; wt = a < sea; c[wt] = [60, 105, 140]
im = Image.fromarray(np.clip(c, 0, 255).astype('u1')[:, ::-1]) # слева на картинке +x: так карта не зеркальная, если смотреть по ходу +z вниз
S = 1.0; P = 230; im2 = Image.new('RGB', (W, H + P), (18, 18, 22)); im2.paste(im, (0, 0)); d = ImageDraw.Draw(im2); F = ImageFont.truetype('arial.ttf', 15); G = ImageFont.truetype('arial.ttf', 12)
px = lambda x, z: (W - 1 - (x - h['mid'][0] + h['size'][0] / 2) / h['size'][0] * W, (z - h['mid'][1] + h['size'][1] / 2) / h['size'][1] * H)
pal = [(235, 90, 60), (250, 190, 60), (120, 200, 90), (90, 180, 230), (190, 120, 230), (240, 130, 180), (150, 230, 210), (230, 230, 120)]
zs = h.get('zones', []); zi = lambda s: next((i for i in range(len(zs) - 1, -1, -1) if s >= zs[i]['s0']), len(zs) - 1)
inn = lambda s, Q: any(((s - k['s0']) % L) < k['len'] for k in Q)
for i in range(0, N, 3):
    s = i * h['ds']; j = (i + 3) % N; col = pal[zi(s) % 8] if zs else (240, 90, 60)
    if inn(s, h['bridges']): col = (255, 255, 255)
    if inn(s, h['tunnels']): col = (0, 0, 0)
    d.line([px(X[i], Z[i]), px(X[j], Z[j])], fill=col, width=5)
for i, s in enumerate(h['vs']):
    k = int(s / h['ds']) % N; p = px(X[k], Z[k]); d.ellipse([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], fill=(255, 255, 255)); d.text((p[0] + 6, p[1] - 8), str(i), fill=(255, 255, 255), font=F, stroke_width=2, stroke_fill=(0, 0, 0))
for r in h['ramps']: p = px(X[r['i'] % N], Z[r['i'] % N]); d.rectangle([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], fill=[(255, 140, 0), (60, 140, 255), (200, 80, 255)][r['t']])
for q in h.get('forks', []):
    for A in q['pts']: d.line([px(*u) for u in A], fill=(255, 60, 255), width=3)
p = px(X[0], Z[0]); d.ellipse([p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7], outline=(255, 255, 0), width=3)
for i, z in enumerate(zs):
    k = int((z['s0'] + z['len'] / 2) % L / h['ds']) % N; p = px(X[k], Z[k]); d.text((p[0] + 8, p[1] + 8), z['id'], fill=pal[i % 8], font=F, stroke_width=2, stroke_fill=(0, 0, 0))
lo, hi = Y.min(), max(Y.max(), Y.min() + 20); at = lambda y: H + P - 20 - (y - lo) / (hi - lo) * (P - 50); d.line([(i / N * W, at(Y[i])) for i in range(0, N, 4)], fill=(250, 200, 80), width=2)
for i, s in enumerate(h['vs']): d.text((s / L * W, H + P - 16), str(i), fill=(200, 200, 200), font=G)
R = 1 / np.maximum(np.abs(K), 1e-4); d.line([(i / N * W, H + 6 + min(R[i], 600) / 600 * 60) for i in range(0, N, 4)], fill=(90, 180, 230), width=1)
g = np.abs(np.diff(Y)) / h['ds']; d.text((8, H + 4), f"{h.get('id', '')}: {L:.0f} м, высоты {lo:.0f}..{hi:.0f}, уклон до {g.max() * 100:.1f}%, радиус от {R.min():.0f} м, трамплинов {len(h['ramps'])}, участки: " + ' '.join(f"{z['id']} {z['len']:.0f}" for z in zs), fill=(255, 255, 255), font=G)
im2.save(out)
