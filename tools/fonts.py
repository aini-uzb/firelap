"""Шрифты окон: заголовки Sofia Sans Extra Condensed, текст Onest (обе лицензии OFL, github.com/google/fonts).
python tools/fonts.py папка_с_ttf    кладёт game/assets/fonts/fire.woff2, fire-rub.woff2 (знак рубля, его в шрифте нет) и onest.woff2"""
import sys, os
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.boundsPen import BoundsPen

src = sys.argv[1]
out = os.path.join(os.path.dirname(__file__), '..', 'game', 'assets', 'fonts')
U = [*range(0x20, 0x7F), 0xA0, 0xAB, 0xBB, 0xB0, 0xB7, 0xD7, 0xF7, *range(0xC0, 0x100), *range(0x400, 0x460), 0x490, 0x491, 0x492, 0x493, 0x49A, 0x49B, 0x4B2, 0x4B3, 0x4B6, 0x4B7, 0x4E2, 0x4E3, 0x4EE, 0x4EF,
     0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2039, 0x203A, 0x2116, 0x2122, 0x2190, 0x2191, 0x2192, 0x2193, 0x2212, 0x20BD]


def cut(name, to, lo, hi):
    f = TTFont(os.path.join(src, name))
    f = instancer.instantiateVariableFont(f, {'wght': (lo, hi)})
    o = subset.Options()
    o.flavor = 'woff2'
    o.layout_features = ['kern', 'liga', 'tnum', 'lnum', 'mark', 'ccmp', 'locl']
    s = subset.Subsetter(o)
    s.populate(unicodes=U)
    s.subset(f)
    f.flavor = 'woff2'
    f.save(os.path.join(out, to))
    print(to, os.path.getsize(os.path.join(out, to)))


cut('ssec.ttf', 'fire.woff2', 600, 1000)
cut('onest.ttf', 'onest.woff2', 400, 900)

# рубль: буква «Р» того же шрифта, чуть поднятая ножка и перекладина
f = instancer.instantiateVariableFont(TTFont(os.path.join(src, 'ssec.ttf')), {'wght': 900})
gs, cm = f.getGlyphSet(), f.getBestCmap()
P = cm[ord('Р')]
b = BoundsPen(gs)
gs[P].draw(b)
x0, y0, x1, y1 = b.bounds
H = y1 - y0
w = H * 0.115
pen = TTGlyphPen(None)
rec = DecomposingRecordingPen(gs)
gs[P].draw(rec)
dx = 46
for op, a in rec.value:
    getattr(pen, op)(*[(p[0] + dx, p[1]) if p else p for p in a])
yb = y0 + H * 0.17
for (l, r, y) in [(x0 + dx - 62, x0 + dx + (x1 - x0) * 0.80, yb)]:
    pen.moveTo((l, y)); pen.lineTo((l, y + w)); pen.lineTo((r, y + w)); pen.lineTo((r, y)); pen.closePath()
g = pen.glyph()
f['glyf'][P] = g
f['hmtx'][P] = (int(f['hmtx'][P][0] + dx), int(min(x0 + dx - 62, x0 + dx)))
for t in f['cmap'].tables:
    t.cmap = {0x20BD: P}
o = subset.Options(); o.flavor = 'woff2'; o.layout_features = []
s = subset.Subsetter(o); s.populate(unicodes=[0x20BD]); s.subset(f)
f.flavor = 'woff2'
f.save(os.path.join(out, 'fire-rub.woff2'))
print('fire-rub', os.path.getsize(os.path.join(out, 'fire-rub.woff2')))
