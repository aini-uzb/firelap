"""Картинки окна установщика из обложки. python installer/art.py обложка_2x3.png
side.bmp слева на первой странице (вырез из вертикальной обложки), small.bmp в углу остальных (сначала installer/icon.py). Обложка: docs/cover, как снимать: tools/cover"""
import os, sys
from PIL import Image, ImageFilter
D = os.path.dirname(os.path.abspath(__file__)); W, H = 492, 942
im = Image.open(sys.argv[1] if len(sys.argv) > 1 else f'{D}/../docs/cover/firelap_tall.jpg').convert('RGB'); w, h = im.size
# окно уже обложки: знак сохраняем целиком, поэтому верх со знаком и низ с машинами уменьшаются по-разному. Знак стоит в верхней пятой, ниже него только небо
k = round(h * .235); top = im.crop((0, 0, w, k)); top = top.resize((W, round(k * W / w)), Image.LANCZOS); lo = im.crop((0, k, w, h)); n = H - top.height; s = n / lo.height; lo = lo.resize((round(w * s), n), Image.LANCZOS); x = (lo.width - W) // 2; lo = lo.crop((x, 0, x + W, n))
S = Image.new('RGB', (W, H)); S.paste(top, (0, 0)); S.paste(lo, (0, top.height)); b = 26; band = S.crop((0, top.height - b, W, top.height + b)).filter(ImageFilter.GaussianBlur(11)); m = Image.new('L', band.size, 0); [m.paste(round(255 * (1 - abs(y - b) / b)), (0, y, W, y + 1)) for y in range(2 * b)]; S.paste(band, (0, top.height - b), m)
S.filter(ImageFilter.UnsharpMask(1.2, 60, 2)).save(f'{D}/side.bmp')
ic = Image.open(f'{D}/icon.png').convert('RGBA').resize((157, 157), Image.LANCZOS); s = Image.new('RGB', (165, 165), (255, 255, 255)); s.paste(ic, (4, 4), ic); s.save(f'{D}/small.bmp'); print('готово')
