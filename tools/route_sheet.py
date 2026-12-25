# Листы из кадров check/route.js: python -P tools/route_sheet.py приставка [кадров в ряд] [рядов]. Пишет check/shots/приставка_list_N.jpg
import glob, os, sys
from PIL import Image, ImageDraw
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'check', 'shots'); p = sys.argv[1]; c = int(sys.argv[2]) if len(sys.argv) > 2 else 4; r = int(sys.argv[3]) if len(sys.argv) > 3 else 5
F = sorted(f for f in glob.glob(f'{D}/{p}_*_[fb].jpg')); w = 640; h = 360
for k in range(0, len(F), c * r):
    P = F[k:k + c * r]; S = Image.new('RGB', (c * w, -(-len(P) // c) * h)); d = ImageDraw.Draw(S)
    for i, f in enumerate(P):
        x, y = i % c * w, i // c * h; S.paste(Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS), (x, y)); t = os.path.basename(f)[len(p) + 1:-4]; d.rectangle((x, y, x + 52, y + 14), fill=0); d.text((x + 3, y + 2), t, fill=(255, 255, 0))
    S.save(f'{D}/{p}_list_{k // (c * r)}.jpg', quality=88)
print(-(-len(F) // (c * r)), 'листов')
