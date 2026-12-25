"""Буквы знака FIRELAP RACING: свой рисунок, тяжёлые, со срезами вперёд. Выход: letters.json (контуры в общих координатах, y вверх, 0 низ слова FIRELAP).
python tools/logo/glyph.py папка"""
import math, json, sys, os
import numpy as np, cv2
P = 10; SL = math.tan(math.radians(13))
def soft(m, ro, ri):
    q = int(20 * P); b = cv2.copyMakeBorder((m > 127).astype(np.uint8), q, q, q, q, cv2.BORDER_CONSTANT); D = lambda z: cv2.distanceTransform(z, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    e = (D(b) > ro * P).astype(np.uint8); b = (D(1 - e) <= ro * P).astype(np.uint8); d = (D(1 - b) > ri * P).astype(np.uint8); b = (D(1 - d) > ri * P).astype(np.uint8); return cv2.GaussianBlur(b[q:-q, q:-q] * 255, (0, 0), 6)
# каждая буква: ширина, список фигур (точки, 1 добавить / 0 вырезать). S толщина стойки, B толщина перекладины, c срез конца вперёд
def big(S=31, B=25, c=9):
    G = {}
    G['F'] = (80, [([(0, 0), (S, 0), (S, 100), (0, 100)], 1), ([(0, 100 - B), (80 - c, 100 - B), (80, 100), (0, 100)], 1), ([(0, 38), (66 - c, 38), (66, 38 + B - 1), (0, 38 + B - 1)], 1)])
    G['I'] = (S, [([(0, 0), (S, 0), (S, 100), (0, 100)], 1)])
    bowl = lambda w, y0, k=15: [(0, y0), (w - k - 6, y0), (w, y0 + k + 4), (w, 100 - k), (w - k, 100), (0, 100)]
    G['R'] = (90, [(bowl(88, 32), 1), ([(0, 0), (S, 0), (S, 100), (0, 100)], 1), ([(S, 32 + B - 3), (88 - S - 3, 32 + B - 3), (88 - S + 3, 32 + B + 3), (88 - S + 3, 100 - B - 5), (88 - S - 2, 100 - B), (S, 100 - B)], 0), ([(36, 36), (66, 36), (93, 0), (57, 0)], 1)])
    G['E'] = (80, [([(0, 0), (S, 0), (S, 100), (0, 100)], 1), ([(0, 100 - B), (80 - c, 100 - B), (80, 100), (0, 100)], 1), ([(0, 38), (70 - c, 38), (70, 38 + B - 1), (0, 38 + B - 1)], 1), ([(0, 0), (76 - c, 0), (76, B), (0, B)], 1)])
    G['L'] = (74, [([(0, 0), (S, 0), (S, 100), (0, 100)], 1), ([(0, 0), (60, 0), (68, B), (0, B)], 1)])
    G['A'] = (104, [([(-6, 0), (S - 4, 0), (45, 62), (47, 62), (70, 0), (107, 0), (72, 100), (26, 100)], 1), ([(20, 17), (84, 17), (78, 37), (28, 37)], 1)])
    G['P'] = (88, [(bowl(86, 30), 1), ([(0, 0), (S, 0), (S, 100), (0, 100)], 1), ([(S, 30 + B - 2), (86 - S - 4, 30 + B - 2), (86 - S + 3, 30 + B + 5), (86 - S + 3, 100 - B - 5), (86 - S - 2, 100 - B), (S, 100 - B)], 0)])
    return G
def small(S=28, B=25, c=6):
    G = {}; g = big(S, B, c); G['R'], G['A'], G['I'] = g['R'], g['A'], g['I']
    G['R'] = (84, [([(0, 32), (62, 32), (82, 50), (82, 86), (68, 100), (0, 100)], 1), ([(0, 0), (S, 0), (S, 100), (0, 100)], 1), ([(S, 54), (52, 54), (56, 58), (56, 72), (52, 76), (S, 76)], 0), ([(32, 36), (59, 36), (86, 0), (56, 0)], 1)])
    G['A'] = (92, [([(-4, 0), (24, 0), (41, 62), (43, 62), (64, 0), (94, 0), (62, 100), (24, 100)], 1), ([(18, 16), (74, 16), (69, 34), (24, 34)], 1)])
    G['C'] = (82, [([(16, 0), (68, 0), (82, 14), (82, 34), (56, 34), (56, 24), (S, 24), (S, 76), (56, 76), (56, 66), (82, 66), (82, 86), (68, 100), (14, 100), (0, 86), (0, 16)], 1)])
    G['N'] = (88, [([(0, 0), (S, 0), (S, 100), (0, 100)], 1), ([(62, 0), (90, 0), (90, 100), (62, 100)], 1), ([(0, 100), (30, 100), (90, 0), (60, 0)], 1)])
    G['G'] = (84, [([(16, 0), (84, 0), (84, 54), (42, 54), (42, 35), (58, 35), (58, 24), (S, 24), (S, 76), (58, 76), (58, 68), (84, 68), (84, 86), (70, 100), (14, 100), (0, 86), (0, 16)], 1)])
    return G
def outline(fig, w, ro, ri):
    ox, oy = 20, 20; sh = (int(140 * P), int((w + 44) * P)); m = np.zeros(sh, np.uint8); f = lambda q: np.array([[(x + ox) * P * 8, (sh[0] / P - (y + oy)) * P * 8] for x, y in q], np.int32)
    for q, k in fig: cv2.fillPoly(m, [f(q)], 255 if k else 0, cv2.LINE_AA, 3)
    m = soft(m, ro, ri); cs, hi = cv2.findContours((m > 127).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); C = []
    for c, h in zip(cs, hi[0]):
        if cv2.contourArea(c) < 60 * P: continue
        q = c[:, 0].astype(float); k = 6; q = np.stack([np.convolve(np.r_[q[-k:, j], q[:, j], q[:k, j]], np.ones(2 * k + 1) / (2 * k + 1), 'valid') for j in (0, 1)], 1); e = cv2.approxPolyDP(q.astype(np.float32)[:, None], .3, True)[:, 0]; C.append((np.stack([e[:, 0] / P - ox, (sh[0] - e[:, 1]) / P - oy], 1), int(h[3] >= 0)))
    return C
KERN = {'LA': -8, 'AP': 3, 'RE': -4, 'FI': 1, 'EL': 2, 'RA': -4, 'AC': -6}
def row(text, G, s, x0, y0, gap, ro, ri, tag):
    x = 0; out = []
    for i, ch in enumerate(text):
        w, fig = G[ch]; tr = lambda q: [(round(float(x0 + (a + x) * s + (b * s + y0) * SL), 3), round(float(b * s + y0), 3)) for a, b in q]
        out.append(dict(ch=ch, tag=tag(i), s=s, poly=[(tr(e), h) for e, h in outline(fig, w, ro, ri)])); x += w + gap + KERN.get(text[i:i + 2], 0)
    return out, (x - gap) * s
def build():
    A, w = row('FIRELAP', big(), 1, 0, 0, 7, 2.0, .8, lambda i: 'fire' if i < 4 else 'lap')
    r = .375; B, w2 = row('RACING', small(), r, 66, -53, 36, 2.4, 1.0, lambda i: 'race')
    return A + B, w
if __name__ == '__main__':
    L, w = build(); D = sys.argv[1] if len(sys.argv) > 1 else '.'; json.dump(dict(letters=L, w=w), open(f'{D}/letters.json', 'w')); k = 2.4; im = np.zeros((int(210 * k), int((w + 90) * k), 3), np.uint8); im[:] = (60, 20, 24); f = lambda q: np.array([[(a + 40) * k * 8, (150 - b) * k * 8] for a, b in q], np.int32)
    for l in L: cv2.fillPoly(im, [f(q) for q, _ in l['poly']], dict(fire=(40, 120, 255), lap=(255, 245, 240), race=(255, 200, 220))[l['tag']], cv2.LINE_AA, 3)
    cv2.imwrite(f'{D}/g.png', im); print('ширина', w)
