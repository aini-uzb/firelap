# Сжатие картинок в форматы видеокарты: BC7 (цвет и четвёртый канал) и BC5 (наклон поверхности). Чистый numpy, чужих программ не нужно.
# BC7 пишем одним видом блока (шестой: две краски RGBA и шестнадцать ступеней между ними), этого хватает для камня, кирпича и асфальта
import numpy as np

W4 = np.array([0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64], np.float32)


def blocks(a):
    h, w = a.shape[:2]
    H, W = max(4, h), max(4, w)  # самые мелкие копии меньше блока: повторяем край
    if (H, W) != (h, w):
        a = np.pad(a, ((0, H - h), (0, W - w)) + ((0, 0),) * (a.ndim - 2), mode='edge')
    c = a.shape[2]
    return a.reshape(H // 4, 4, W // 4, 4, c).transpose(0, 2, 1, 3, 4).reshape(-1, 16, c)


def _fit7(x, wt):
    # x: блоки (n, 16, 4) от 0 до 255, wt: насколько важен каждый канал
    n = len(x)
    m = x.mean(1, keepdims=True)
    d = (x - m) * wt
    cov = np.einsum('nki,nkj->nij', d, d)
    v = cov[np.arange(n), np.argmax(np.einsum('nii->ni', cov), 1)] + 1e-3
    for _ in range(6):
        v = np.einsum('nij,nj->ni', cov, v)
        v /= np.abs(v).max(1, keepdims=True) + 1e-9
    v /= np.sqrt((v * v).sum(1, keepdims=True)) + 1e-9
    t = np.einsum('nki,ni->nk', d, v)
    e0 = m[:, 0] + t.min(1, keepdims=True) * v / wt
    e1 = m[:, 0] + t.max(1, keepdims=True) * v / wt
    best = None
    for it in range(3):
        E, Q, P = [], [], []
        for e in (e0, e1):
            e = np.clip(e, 0, 255)
            q0 = np.clip(np.rint(e / 2), 0, 127)
            q1 = np.clip(np.rint((e - 1) / 2), 0, 127)
            r0 = (((q0 * 2 - e) * wt) ** 2).sum(1)
            r1 = (((q1 * 2 + 1 - e) * wt) ** 2).sum(1)
            p = (r1 < r0).astype(np.float32)
            q = np.where(p[:, None] > 0, q1, q0)
            Q.append(q)
            P.append(p)
            E.append(q * 2 + p[:, None])
        a, b = E
        s = (b - a) * wt
        l = (s * s).sum(1) + 1e-6
        u = np.einsum('nki,ni->nk', (x - a[:, None]) * wt, s) / l[:, None]
        i = np.clip(np.rint(u * 15), 0, 15).astype(np.int32)
        w = W4[i] / 64
        r = a[:, None] * (1 - w[..., None]) + b[:, None] * w[..., None]
        er = (((r - x) * wt) ** 2).sum((1, 2))
        if best is None:
            best = [er, Q[0], Q[1], P[0], P[1], i]
        else:
            k = er < best[0]
            for j, nv in enumerate([er, Q[0], Q[1], P[0], P[1], i]):
                best[j] = np.where(k.reshape((-1,) + (1,) * (nv.ndim - 1)), nv, best[j])
        if it == 2:
            break
        # края подгоняем под выбранные ступени
        A = ((1 - w) ** 2).sum(1)
        B = ((1 - w) * w).sum(1)
        C = (w * w).sum(1)
        X = np.einsum('nk,nki->ni', 1 - w, x)
        Y = np.einsum('nk,nki->ni', w, x)
        D = A * C - B * B
        ok = D > 1e-4
        D = np.where(ok, D, 1)[:, None]
        e0 = np.where(ok[:, None], (C[:, None] * X - B[:, None] * Y) / D, a)
        e1 = np.where(ok[:, None], (A[:, None] * Y - B[:, None] * X) / D, b)
    return best


def bc7(a, wt=(1, 1.35, 0.8, 0.6), chunk=32768):
    """a: (h, w, 4) uint8 → байты BC7"""
    B = blocks(a)
    wt = np.array(wt, np.float32)
    out = np.empty((len(B), 2), np.uint64)
    for s in range(0, len(B), chunk):
        x = B[s:s + chunk].astype(np.float32)
        _, q0, q1, p0, p1, i = _fit7(x, wt)
        # старший бит первой ступени в блоке не хранится: если он единица, меняем края местами
        f = i[:, 0] > 7
        i = np.where(f[:, None], 15 - i, i).astype(np.uint64)
        a0 = np.where(f[:, None], q1, q0).astype(np.uint64)
        a1 = np.where(f[:, None], q0, q1).astype(np.uint64)
        b0 = np.where(f, p1, p0).astype(np.uint64)
        b1 = np.where(f, p0, p1).astype(np.uint64)
        lo = np.full(len(x), 64, np.uint64)
        sh = 7
        for c in range(4):
            lo |= a0[:, c] << np.uint64(sh)
            lo |= a1[:, c] << np.uint64(sh + 7)
            sh += 14
        lo |= b0 << np.uint64(63)
        hi = b1 | (i[:, 0] << np.uint64(1))
        for k in range(1, 16):
            hi |= i[:, k] << np.uint64(4 * k)
        out[s:s + chunk, 0] = lo
        out[s:s + chunk, 1] = hi
    return out.tobytes()


def _bc4(x):
    # x: (n, 16) от 0 до 255. Восемь ступеней между краями; края подгоняем один раз
    lo = x.min(1)
    hi = x.max(1)
    best = None
    for it in range(2):
        a = np.clip(np.rint(hi), 0, 255)
        b = np.clip(np.rint(lo), 0, 255)
        eq = a <= b
        a = np.where(eq, np.minimum(b + 1, 255), a)
        b = np.where(eq & (a == b), b - 1, b)
        t = np.clip(np.rint((a[:, None] - x) / (a - b)[:, None] * 7), 0, 7)
        w = t / 7
        r = a[:, None] * (1 - w) + b[:, None] * w
        er = ((r - x) ** 2).sum(1)
        if best is None:
            best = [er, a, b, t]
        else:
            k = er < best[0]
            best = [np.where(k if n.ndim == 1 else k[:, None], n, o) for n, o in zip([er, a, b, t], best)]
        if it:
            break
        A = ((1 - w) ** 2).sum(1)
        B = ((1 - w) * w).sum(1)
        C = (w * w).sum(1)
        X = ((1 - w) * x).sum(1)
        Y = (w * x).sum(1)
        D = A * C - B * B
        ok = D > 1e-4
        D = np.where(ok, D, 1)
        hi = np.where(ok, (C * X - B * Y) / D, hi)
        lo = np.where(ok, (A * Y - B * X) / D, lo)
    _, a, b, t = best
    t = t.astype(np.uint64)
    c = np.where(t == 0, 0, np.where(t == 7, 1, t + 1)).astype(np.uint64)
    v = a.astype(np.uint64) | (b.astype(np.uint64) << np.uint64(8))
    for k in range(16):
        v |= c[:, k] << np.uint64(16 + 3 * k)
    return v


def bc5(a, chunk=65536):
    """a: (h, w, 2) float 0..255 → байты BC5"""
    B = blocks(a)
    out = np.empty((len(B), 2), np.uint64)
    for s in range(0, len(B), chunk):
        x = B[s:s + chunk].astype(np.float32)
        out[s:s + chunk, 0] = _bc4(x[..., 0])
        out[s:s + chunk, 1] = _bc4(x[..., 1])
    return out.tobytes()


# ---------- обратно, только для проверки качества
def un7(b, h, w):
    v = np.frombuffer(b, np.uint64).reshape(-1, 2)
    lo, hi = v[:, 0], v[:, 1]
    assert ((lo & np.uint64(127)) == 64).all()
    e = np.zeros((len(v), 2, 4), np.float32)
    sh = 7
    p = [(lo >> np.uint64(63)) & np.uint64(1), hi & np.uint64(1)]
    for c in range(4):
        for k in range(2):
            e[:, k, c] = ((lo >> np.uint64(sh)) & np.uint64(127)) * 2 + p[k]
            sh += 7
    i = np.stack([(hi >> np.uint64(1)) & np.uint64(7)] + [(hi >> np.uint64(4 * k)) & np.uint64(15) for k in range(1, 16)], 1).astype(int)
    g = W4[i][..., None]
    r = np.floor((e[:, 0][:, None] * (64 - g) + e[:, 1][:, None] * g + 32) / 64)
    return r.reshape(h // 4, w // 4, 4, 4, 4).transpose(0, 2, 1, 3, 4).reshape(h, w, 4)


def un5(b, h, w):
    v = np.frombuffer(b, np.uint64).reshape(-1, 2)
    R = []
    for q in (v[:, 0], v[:, 1]):
        a = (q & np.uint64(255)).astype(np.float32)
        c = ((q >> np.uint64(8)) & np.uint64(255)).astype(np.float32)
        i = np.stack([(q >> np.uint64(16 + 3 * k)) & np.uint64(7) for k in range(16)], 1).astype(int)
        w_ = np.where(i == 0, 0, np.where(i == 1, 7, i - 1)) / 7
        R.append(a[:, None] * (1 - w_) + c[:, None] * w_)
    return np.stack(R, -1).reshape(h // 4, w // 4, 4, 4, 2).transpose(0, 2, 1, 3, 4).reshape(h, w, 2)


if __name__ == '__main__':
    import sys, time
    from PIL import Image
    p = sys.argv[1]
    a = np.asarray(Image.open(p + '/Diffuse.jpg').convert('RGB').crop((0, 0, 1024, 1024)))
    h = np.asarray(Image.open(p + '/Displacement.jpg').convert('L').crop((0, 0, 1024, 1024)))
    n = np.asarray(Image.open(p + '/nor_gl.jpg').convert('RGB').crop((0, 0, 1024, 1024)))[..., :2]
    x = np.dstack([a, h])
    t = time.time()
    b = bc7(x)
    t1 = time.time()
    c = bc5(n)
    t2 = time.time()
    ps = lambda u, v: 10 * np.log10(255 ** 2 / ((u.astype(np.float32) - v) ** 2).mean((0, 1)))
    print('BC7', ps(x, un7(b, 1024, 1024)), f'{t1 - t:.1f} с на 1К', 'BC5', ps(n, un5(c, 1024, 1024)), f'{t2 - t1:.1f} с')
