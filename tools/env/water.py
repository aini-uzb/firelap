"""Рисунок брызг для дождя: game/assets/fx_water.webp, 1024x512. Всё считается здесь, чужих картинок нет.
Слева четыре листа воды по 256: красный канал вода сразу после удара (нити и пласты), зелёный она же через четверть секунды (капли), низ клетки это корень брызг.
Справа восемь кадров всплеска капли по 128 в двух видах: корона, выступ в середине, капли падают.
python tools/env/water.py"""
import numpy as np
from PIL import Image
R = np.random.default_rng(7)

def dab(A, x, y, r, k, dx=0., dy=0.):
    """капля с размытым следом: x, y точки, r радиус, k сила, dx dy длина следа"""
    H, W = A.shape; L = max(abs(dx), abs(dy)); m = int(np.ceil(r * 2.4 + L)) + 1
    x0, x1, y0, y1 = max(0, int(x) - m), min(W, int(x) + m + 1), max(0, int(y) - m), min(H, int(y) + m + 1)
    if x0 >= x1 or y0 >= y1: return
    Y, X = np.mgrid[y0:y1, x0:x1]; px, py = X - x, Y - y; l2 = dx * dx + dy * dy
    t = np.clip((px * dx + py * dy) / l2, -1, 1) if l2 > 1e-6 else 0
    d2 = (px - dx * t) ** 2 + (py - dy * t) ** 2
    A[y0:y1, x0:x1] = 1 - (1 - A[y0:y1, x0:x1]) * (1 - k * np.exp(-d2 / (r * r)))

def sheet(n, S=512):
    a, b = np.zeros((S, S)), np.zeros((S, S))
    base = S * .93
    jets = R.normal(0, .42, 46)
    for j in jets:  # струи веером из нижней середины
        w = R.uniform(.35, 1.) * (1 - .35 * abs(j)); ln = S * .80 * w
        ph, am = R.uniform(0, 6), R.uniform(.01, .05)
        x0 = S * .5 + R.normal(0, S * .06)
        steps = int(ln / 5)
        for i in range(steps):
            u = i / steps
            x = x0 + np.sin(j) * ln * u + np.sin(u * 9 + ph) * am * S * u; y = base - np.cos(j) * ln * u + .16 * S * u * u * abs(j)
            if R.random() < .25 + .55 * u: continue  # к концу струя рвётся
            r = R.uniform(1.2, 4.2) * (1.25 - u); dab(a, x, y, r, R.uniform(.35, .85) * (1 - .55 * u), np.sin(j) * 7, -np.cos(j) * 7)
    for _ in range(520):  # пыль и капли
        j = R.normal(0, .55); d = R.power(1.8) * S * .84; x = S * .5 + np.sin(j) * d; y = base - np.cos(j) * d + R.normal(0, 8)
        r = .8 + 2.8 * R.random() ** 4; dab(a, x, y, r, R.uniform(.3, .9), np.sin(j) * 5, -np.cos(j) * 5)
    for _ in range(900):
        j = R.normal(0, .62); d = R.power(2.2) * S * .90; x = S * .5 + np.sin(j) * d; y = base - np.cos(j) * d + R.normal(0, 16)
        r = .8 + 3.4 * R.random() ** 5; dab(b, x, y, r, R.uniform(.25, .95), np.sin(j) * 3, 3)
    # лёгкая дымка между каплями
    Y, X = np.mgrid[0:S, 0:S]; u, v = (X - S * .5) / (S * .36), (base - Y) / (S * .62)
    f = np.exp(-(u / (.35 + np.clip(v, 0, 2))) ** 2 * 1.2 - np.clip(v, 0, 9) * 1.7) * (v > -.05)
    g = np.asarray(Image.fromarray((R.random((18, 18)) * 255).astype('u1')).resize((S, S), Image.BICUBIC)) / 255.
    a = 1 - (1 - a) * (1 - .42 * f * (.4 + g)); b = 1 - (1 - b) * (1 - .22 * f * (.3 + g))
    e = np.minimum(np.minimum(X, S - 1 - X), np.minimum(Y, S - 1 - Y)) / (S * .05)
    return a * np.clip(e, 0, 1), b * np.clip(e, 0, 1)

def crown(v, F=8, S=256):
    out = []; n = 17
    an = np.linspace(0, 2 * np.pi, n, endpoint=False) + R.normal(0, .13, n); sp = R.uniform(.35, 1.15, n); lean = R.uniform(.5, 1., n)
    for f in range(F):
        A = np.zeros((S, S)); t = (f + .6) / F; g = S * .90; ax = S * .5
        R0 = S * (.10 + .30 * t ** .6)
        for i in range(n):  # зубцы короны
            h = S * 1.75 * sp[i] * t * (1 - t * 1.05); h = max(h, 0); rr = R0 + S * .10 * lean[i] * t
            x = ax + np.cos(an[i]) * rr; y0 = g + np.sin(an[i]) * rr * .26; back = np.sin(an[i]) < 0
            for q in np.linspace(0, 1, max(2, int(h / 6))):
                if t > .55 and R.random() < (t - .4): continue
                dab(A, x + np.cos(an[i]) * q * h * .30 * lean[i], y0 - q * h, (2.6 - 1.5 * q) * (1.15 - .5 * t), (.62 if back else .85) * (1 - .55 * t), 0, 3)
            if t > .2: dab(A, x + np.cos(an[i]) * (h * .34 + S * .10 * t), y0 - h * 1.06 - 3, 2.6 * (1.2 - .6 * t), .95 * (1 - .4 * t))
        for a_ in np.linspace(0, 2 * np.pi, 60):  # плёнка между зубцами
            i = int(a_ / (2 * np.pi) * n) % n; h = S * 1.0 * sp[i] * t * (1 - t * 1.05)
            for q in np.linspace(0, 1, 7): dab(A, ax + np.cos(a_) * R0 * (1 + .15 * q), g + np.sin(a_) * R0 * .26 - q * max(h, 0), 5., .20 * (1 - t) ** 1.3)
        for a_ in np.linspace(0, 2 * np.pi, 90):  # кольцо на воде
            dab(A, ax + np.cos(a_) * R0 * 1.12, g + np.sin(a_) * R0 * .28, 1.9, .34 * (1 - t))
        if .35 < t < .95:  # столбик в середине
            h = S * .34 * np.sin((t - .35) / .6 * np.pi)
            for q in np.linspace(0, 1, 16): dab(A, ax, g - q * h, 3.4 * (1.1 - .6 * q), .8)
            dab(A, ax, g - h - 6, 4.4, .95)
        out.append(A)
    return out

T = np.zeros((512, 1024, 3))
sm = lambda A, s: np.asarray(Image.fromarray((np.clip(A, 0, 1) * 255).astype('u1')).resize((s, s), Image.LANCZOS)) / 255.
for i in range(4):
    a, b = sheet(i); y, x = (i // 2) * 256, (i % 2) * 256; T[y:y + 256, x:x + 256, 0] = sm(a, 256); T[y:y + 256, x:x + 256, 1] = sm(b, 256)
for v in range(2):
    for f, A in enumerate(crown(v)):
        y, x = (v * 2 + f // 4) * 128, 512 + (f % 4) * 128; T[y:y + 128, x:x + 128, 0] = T[y:y + 128, x:x + 128, 1] = sm(A, 128)
Image.fromarray((np.clip(T, 0, 1) * 255).astype('u1')).save('game/assets/fx_water.webp', quality=90, method=6)
