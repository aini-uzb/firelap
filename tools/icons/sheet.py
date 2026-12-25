"""Лист значков на тёмно-синем: python sheet.py <папка со снимками> <куда.jpg> [ключи] : каждый 160 и 44 точки"""
import sys, os
from PIL import Image, ImageDraw
a = sys.argv[1:]; src = a[0]; ks = a[2].split() if len(a) > 2 else [f[:-4] for f in sorted(os.listdir(src)) if f.endswith('.png') and f[0] != '_']; bg = tuple(int((a[3] if len(a) > 3 else '0c0a24')[i:i + 2], 16) for i in (0, 2, 4)); C = min(8, len(ks)); W, H = 232, 188; S = Image.new('RGB', (C * W, -(-len(ks) // C) * H), bg); d = ImageDraw.Draw(S)
for i, k in enumerate(ks):
    x, y = i % C * W, i // C * H; m = Image.open(f'{src}/{k}.png').convert('RGBa')
    for s, p in ((160, (x + 6, y + 6)), (44, (x + 176, y + 60))): t = m.resize((s, s), Image.LANCZOS).convert('RGBA'); S.paste(t, p, t)
    d.text((x + 6, y + 170), k, fill=(150, 145, 220) if sum(bg) < 300 else (40, 40, 80))
S.save(a[1], quality=93); print(a[1], S.size)
