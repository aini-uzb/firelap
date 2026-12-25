"""Обработка снимка: свечение от ярких частей, тон, прозрачность. На входе EXR, на выходе PNG"""
import numpy as np, OpenImageIO as oiio
def load(p):
    f = oiio.ImageInput.open(p); D = {}; i = 0
    while f.seek_subimage(i, 0):
        s = f.spec(); a = f.read_image(i, 0, 0, s.nchannels, 'float'); D.update({n.split('.', 1)[-1]: a[..., j] for j, n in enumerate(s.channelnames)}); i += 1
    f.close(); g = lambda k, c: np.stack([D[f'{k}.{x}'] for x in c], -1); return g('Combined', 'RGBA'), g('Emission', 'RGB')
def blur(a, s):
    n = a.shape[0]; f = np.fft.fftfreq(2 * n); k = np.exp(-2 * (np.pi * s) ** 2 * (f[:, None] ** 2 + f[None] ** 2))[..., None]; b = np.zeros((2 * n, 2 * n, a.shape[2])); b[:n, :n] = a; return np.real(np.fft.ifft2(np.fft.fft2(b, axes=(0, 1)) * k, axes=(0, 1)))[:n, :n]
def neutral(c):
    """Khronos PBR Neutral: цвета остаются сочными, пересветы почти не белеют"""
    x = c.min(-1, keepdims=True); o = np.where(x < .08, x - 6.25 * x * x, .04); c = c - o; p = c.max(-1, keepdims=True); s = .8 - .04; d = 1 - s; q = 1 - d * d / (p + d - s); g = 1 - 1 / (.02 * (p - q) + 1); return np.where(p < s, c, c * q / np.maximum(p, 1e-6) * (1 - g) + q * g)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - .055)
def finish(src, dst, ev=1., sat=1.30, gl=1.):
    c, e = load(src); n = c.shape[0]; a = np.clip(c[..., 3:4], 0, 1); rgb = np.maximum(c[..., :3], 0) / np.maximum(a, 1e-4) * ev; l = (rgb * (.2126, .7152, .0722)).sum(-1, keepdims=True); rgb = np.maximum(l + (rgb - l) * sat, 0); t = np.clip(neutral(1.06 * rgb ** 1.12), 0, 1)
    e = np.minimum(np.maximum(e, 0), 6); g = gl * (.16 * blur(e, n * .010) + .13 * blur(e, n * .028) + .12 * blur(e, n * .065)); y = np.linspace(0, 1, n); w = np.clip(np.minimum(y, 1 - y) / .07, 0, 1); w = w * w * (3 - 2 * w); g = np.maximum(g, 0) * (w[:, None] * w[None])[..., None]; g = 1 - np.exp(-g * 1.15)
    # свечение ложится в прозрачность своим чистым цветом, поэтому тёмной каймы нет ни на светлом, ни на тёмном
    m = g.max(-1, keepdims=True); Al = a + (1 - a) * m; pre = np.minimum(t * a + g * (1 - .55 * a * t.max(-1, keepdims=True)), 1); out = srgb(np.clip(pre / np.maximum(Al, 1e-4), 0, 1)); r = np.concatenate([out, np.clip(Al, 0, 1)], -1); r = (r * 255 + .5).astype('u1')
    o = oiio.ImageOutput.create(dst); s = oiio.ImageSpec(n, n, 4, 'uint8'); s.attribute('oiio:UnassociatedAlpha', 1); o.open(dst, s); o.write_image(r); o.close()
    k = a[..., 0] > .5; f = srgb(t)[k]; mx, mn = f.max(1), f.min(1); return dict(lum=float((f * (.2126, .7152, .0722)).sum(1).mean()), sat=float(((mx - mn) / np.maximum(mx, 1e-3)).mean()), area=float(k.mean()))
