"""Лист кадров из съёмки check/anim.js. python check/sheet.py папка/приставка_часть [столбцов] [ширина кадра]"""
import glob, os, re, sys
from PIL import Image, ImageDraw
p, c, w = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 4, int(sys.argv[3]) if len(sys.argv) > 3 else 480
F = sorted(f for f in glob.glob(p + '_*.png') if re.search(re.escape(os.path.basename(p)) + r'_\d+\.png$', f))
if not F: sys.exit('нет кадров ' + p)
h = round(w * Image.open(F[0]).height / Image.open(F[0]).width)
S = Image.new('RGB', (c * w, -(-len(F) // c) * h))
for i, f in enumerate(F):
    m = Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS); d = ImageDraw.Draw(m); t = str(int(re.search(r'_(\d+)\.png$', f)[1])) + ' мс'
    d.rectangle((0, 0, 58, 15), fill=(0, 0, 0)); d.text((4, 2), t.replace(' мс', ' ms'), fill=(255, 190, 40)); S.paste(m, (i % c * w, i // c * h))
S.save(p + '.jpg', quality=88); print(p + '.jpg', len(F), 'кадров')
