"""Складывает снимки комнат из tools/env/rooms.py в две картинки по 4 на 4: game/assets/rooms.webp (комнаты) и front.webp (товар у стекла и шторы, с прозрачностью).
Каких снимков в папке нет, те клетки остаются прежними.
python tools/env/atlas.py папка_со_снимками"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
D = sys.argv[1]; A = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'game', 'assets')); N = 512
S = Image.open(f'{A}/rooms.webp').convert('RGB'); F = Image.open(f'{A}/front.webp').convert('RGBA')
for i in range(16):
    if os.path.exists(f'{D}/r{i}.png'): S.paste(Image.open(f'{D}/r{i}.png').convert('RGB').resize((N, N), Image.LANCZOS), (i % 4 * N, i // 4 * N))
    if not os.path.exists(f'{D}/f{i}.png'): continue
    m = Image.open(f'{D}/f{i}.png').convert('RGBA'); a = np.asarray(m, np.float32) / 255; al = a[..., 3:]
    # под прозрачным лежит цвет ближайшего предмета, иначе по краю мелких копий идёт чёрная кайма
    p = Image.fromarray((np.concatenate([a[..., :3] * al, al], 2) * 255).astype(np.uint8), 'RGBA'); c, w = np.zeros_like(a[..., :3]), np.zeros_like(al)
    for r in (0, 2, 6, 18, 50):
        q = np.asarray(p.filter(ImageFilter.GaussianBlur(r)) if r else p, np.float32) / 255; k = (1 - w) * np.minimum(1, q[..., 3:] * 40); c += k * q[..., :3] / np.maximum(q[..., 3:], 1e-3); w += k
    m = Image.fromarray((np.clip(np.concatenate([np.where(w > 0, c / np.maximum(w, 1e-3), .3), al], 2), 0, 1) * 255).astype(np.uint8), 'RGBA').resize((N, N), Image.LANCZOS); F.paste(m, (i % 4 * N, i // 4 * N))
S.save(f'{A}/rooms.webp', quality=86, method=6); F.save(f'{A}/front.webp', quality=84, alpha_quality=80, method=6, exact=True)
for f in ('rooms', 'front'): print(f, os.path.getsize(f'{A}/{f}.webp') // 1024, 'KB')
