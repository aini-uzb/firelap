"""Шрифты окон: заголовки Exo 2 Italic, текст Onest (обе лицензии OFL, github.com/google/fonts).
python tools/fonts.py папка_с_ttf    берёт exo2i.ttf (Exo2-Italic[wght]) и onest.ttf, кладёт game/assets/fonts/fire.woff2 и onest.woff2"""
import sys, os
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer

src = sys.argv[1]
out = os.path.join(os.path.dirname(__file__), '..', 'game', 'assets', 'fonts')
U = [*range(0x20, 0x7F), 0xA0, 0xAB, 0xBB, 0xB0, 0xB7, 0xD7, 0xF7, *range(0xC0, 0x100), *range(0x400, 0x460), 0x490, 0x491, 0x492, 0x493, 0x49A, 0x49B, 0x4B2, 0x4B3, 0x4B6, 0x4B7, 0x4E2, 0x4E3, 0x4EE, 0x4EF,
     0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2039, 0x203A, 0x2116, 0x2122, 0x2190, 0x2191, 0x2192, 0x2193, 0x2212, 0x20BD]
K = 0.78                                     # буквы Exo 2 шире прежних: уменьшены, чтобы вёрстка в rem осталась прежней


def cut(name, to, lo, hi, k=1):
    f = TTFont(os.path.join(src, name))
    f = instancer.instantiateVariableFont(f, {'wght': (lo, hi)})
    o = subset.Options()
    o.flavor = 'woff2'
    o.layout_features = ['kern', 'liga', 'tnum', 'lnum', 'mark', 'ccmp', 'locl']
    s = subset.Subsetter(o)
    s.populate(unicodes=U)
    s.subset(f)
    if k != 1:
        u = round(f['head'].unitsPerEm / k)
        cap = f['OS/2'].sCapHeight / u
        f['head'].unitsPerEm = u
        # середина заглавных на 0,0275 кегля выше середины строки, как у прежнего шрифта: отступы кнопок не меняются
        d = cap - 0.055
        a, b = round((1.2 + d) / 2 * u), round((1.2 - d) / 2 * u)
        h, w = f['hhea'], f['OS/2']
        h.ascent, h.descent, h.lineGap = a, -b, 0
        w.sTypoAscender, w.sTypoDescender, w.sTypoLineGap, w.usWinAscent, w.usWinDescent = a, -b, 0, a, b
        w.fsSelection |= 1 << 7
    f.flavor = 'woff2'
    f.save(os.path.join(out, to))
    print(to, os.path.getsize(os.path.join(out, to)))


cut('exo2i.ttf', 'fire.woff2', 600, 900, K)
if os.path.exists(os.path.join(src, 'onest.ttf')):
    cut('onest.ttf', 'onest.woff2', 400, 900)
