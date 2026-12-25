"""Правки снимка до проявки: с решётки Skyline убран чужой значок, на месте номера стоит табличка FIRELAP. Места в долях кадра"""
import numpy as np, cv2, glyph
AT = dict(wide=dict(badge=(3095 / 3840, 1279 / 2160, 34 / 3840), step=-74 / 3840, plate=((3036, 1333), (3206, 1330), (3214, 1420), (3045, 1422)), size=(3840, 2160)))
def plate():
    """белая табличка с фиолетовой полосой, буквы те же, что в знаке"""
    W, H = 1040, 540; p = np.zeros((H, W, 3), np.float32); v = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]; p[:] = np.array([.93, .90, 1.], np.float32) * (1 - v * .22); B = glyph.big(); word = 'FIRELAP'; wd = [B[c][0] for c in word]; gap = 13; tot = sum(wd) + gap * (len(word) - 1); k = W * .84 / tot; x = (W - tot * k) / 2; m = np.zeros((H, W), np.uint8)
    for c, w in zip(word, wd):
        for q, a in B[c][1]: cv2.fillPoly(m, [np.array([[(x + (px + (py - 50) * glyph.SL) * k) * 16, (H * .56 - (py - 50) * k) * 16] for px, py in q], np.int32)], 255 if a else 0, cv2.LINE_AA, 4)
        x += (w + gap) * k
    m = (m / 255.)[..., None].astype(np.float32); p = p * (1 - m) + np.array([.05, .01, .14], np.float32) * m; p[:, :26] = p[:, -26:] = (.35, .06, .95); p[:26] = p[-26:] = (.35, .06, .95); return p
def fix(a, F, k=.34):
    """a линейный кадр h x w x 3"""
    q = AT.get(F)
    if not q: return a
    h, w = a.shape[:2]; a = a.copy(); bx, by, br = q['badge']; cx, cy, r = bx * w, by * h, br * w; dx = round(q['step'] * w); y0, y1, x0, x1 = int(cy - r * 1.3), int(cy + r * 1.3), int(cx - r * 1.2), int(cx + r * 1.2); yy, xx = np.mgrid[y0:y1, x0:x1]; m = np.clip((1.12 - np.maximum(np.abs(xx - cx) / r, np.abs(yy - cy) / (r * .92))) / .18, 0, 1)[..., None].astype(np.float32); a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - m) + a[y0:y1, x0 + dx:x1 + dx] * m
    P = plate(); s = np.array([w / q['size'][0], h / q['size'][1]]); d = (np.array(q['plate']) * s).astype(np.float32); S = 4; M = cv2.getPerspectiveTransform(np.float32([[0, 0], [P.shape[1], 0], [P.shape[1], P.shape[0]], [0, P.shape[0]]]), (d - d.min(0) + 3) * S); bw, bh = [int(v) for v in np.ceil((d.max(0) - d.min(0) + 6))]
    al = cv2.warpPerspective(np.ones(P.shape[:2], np.float32), M, (bw * S, bh * S), flags=cv2.INTER_AREA); c = cv2.warpPerspective(cv2.GaussianBlur(P, (0, 0), 2.2), M, (bw * S, bh * S), flags=cv2.INTER_LINEAR); al = cv2.resize(al, (bw, bh), interpolation=cv2.INTER_AREA)[..., None]; c = cv2.resize(c, (bw, bh), interpolation=cv2.INTER_AREA); X, Y = [int(v) for v in d.min(0) - 3]; t = np.array([.82, .62, 1.1], np.float32); a[Y:Y + bh, X:X + bw] = a[Y:Y + bh, X:X + bw] * (1 - al) + c * k * t; return a
