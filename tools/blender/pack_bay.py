"""Складывает начинку шести машин (bay_<ID>.npz из bay.py) в game/assets/bay.json. python pack_bay.py [папка npz] [куда]
Числа разложены по байтам и записаны разницей с соседом: так gzip сжимает их вдвое лучше. Разбирает game/bay.js"""
import sys, os, re, json, gzip, base64
import numpy as np
D = os.path.dirname(os.path.abspath(__file__)); src = sys.argv[1] if len(sys.argv) > 1 else f'{D}/rout'; out = sys.argv[2] if len(sys.argv) > 2 else f'{D}/../../game/assets/bay.json'; Q = .00025 # шаг сетки точек, метров
t = open(f'{D}/bay.py', encoding='utf8').read(); PAL = eval('[' + re.search(r'^PAL = \[(.*?)\]\nPI', t, re.S | re.M)[1] + ']'); ACC = eval(re.search(r'^ACC = (dict\(.*?\))$', t, re.M)[1])
zz = lambda v: np.where(v < 0, -2 * v - 1, 2 * v).astype('u4')
def planes(v, n): return b''.join(((v >> (8 * k)) & 255).astype('u1').tobytes() for k in range(n))
def octa(N):
    n = N / np.maximum(np.abs(N).sum(1, keepdims=True), 1e-9); xy = n[:, :2].copy(); m = n[:, 2] < 0; sg = np.where(xy >= 0, 1, -1); xy[m] = ((1 - np.abs(n[:, 1::-1])) * sg)[m]; return np.round((xy * .5 + .5) * 255).astype('i4')
bin_ = []; pos = 0; cars = {}
for i in 'AGCWXL':
    f = f'{src}/bay_{i}.npz'
    if not os.path.exists(f): print('нет', f); continue
    z = np.load(f); I = z['I'].ravel(); u, first, inv = np.unique(I, return_index=True, return_inverse=True); o = np.argsort(first); rk = np.empty(len(u), 'i8'); rk[o] = np.arange(len(u)); J = rk[inv.ravel()]; V = u[o]
    P = np.round(z['P'][V] / Q).astype('i4'); d = zz(np.diff(P, axis=0, prepend=0 * P[:1])); N = octa(z['N'][V].astype('f8')); dn = (np.diff(N, axis=0, prepend=0 * N[:1]) & 255).astype('u4'); ao = (np.round((.20 + .80 * z['ao'][V].astype('f8') ** .8) * 63).clip(0, 63) * 4).astype('u4'); k = (np.round(z['k'][V] * 15) * 17).astype('u4'); hw = np.maximum.accumulate(J); prev = np.r_[-1, hw[:-1]]; c = (prev + 1 - J).astype('u4')
    b = b''.join(planes(d[:, a], 2) for a in range(3)) + planes(dn[:, 0], 1) + planes(dn[:, 1], 1) + planes((np.diff(ao.astype('i4'), prepend=0) & 255).astype('u4'), 1) + planes(z['m'][V].astype('u4'), 1) + planes(k, 1) + planes(z['b'][V].astype('u4'), 1) + planes(c, 3)
    cars[i] = dict(o=pos, n=len(V), i=len(J), acc=ACC[i], fans=[[round(float(x), 4) for x in q.ravel()] for q in z['fans']]); bin_.append(b); pos += len(b); print(i, 'точек', len(V), 'треугольников', len(J) // 3, 'сжато КБ', len(gzip.compress(b, 9)) >> 10)
b = gzip.compress(b''.join(bin_), 9); json.dump([dict(gz=1, b64=base64.b64encode(b).decode(), q=Q, pal=[[p[1], p[2], p[3], p[4], p[5]] for p in PAL], names=[p[0] for p in PAL], cars=cars)], open(out, 'w')); print('файл', round(os.path.getsize(out) / 1048576, 2), 'МБ')
