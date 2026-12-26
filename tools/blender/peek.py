"""Лист снимков готовых машин без видеокарты (рисует peek.mjs процессором).
python tools/blender/peek.py out.jpg "код[+обвес,обвес][@цвет] …" "виды|виды" [ширина высота колонок] [ключ=значение …]"""
import sys, os, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
VW = dict(R="2.6,4.6,1.5,-1.5,0.8,32", B="3.1416,4.2,1.35,-1.4,0.75,32", M="0.3,2.7,0.8,1.95,0.48,34", a='0.6,7.2,1.2,0,0.55,25', f='0,6.2,0.9,0.2,0.6,22', s='1.5708,8.6,0.85,0,0.6,26', q='2.5,7.2,1.35,0,0.6,25', r='3.1416,6.2,1.1,-0.2,0.6,22', w='2.5,4.6,1.7,-1.6,0.95', W='1.5708,4.4,1.2,-1.7,0.9', t='3.0,4.4,2.6,-1.6,0.9', n='0,3.4,0.75,1.8,0.52', N='0.5,3.1,0.85,1.7,0.52')
def one(a):
    s, vs, w, h, ex = a
    i, _, c = s.partition('@'); i, _, k = i.partition('+')
    f = tempfile.mktemp(suffix='.raw')
    v = '|'.join(VW.get(q, q) for q in vs.split('|'))
    subprocess.run(['node', f'{D}/peek.mjs', i, f, str(w), str(h), v, *([f'kit={k}'] if k else []), *([f'col={c}'] if c else []), *ex], check=True, creationflags=0x4000)
    b = open(f, 'rb').read(); os.remove(f); n = len(b) // (w * h * 3)
    L = [Image.frombytes('RGB', (w, h), b[j * w * h * 3:(j + 1) * w * h * 3]) for j in range(n)]
    ImageDraw.Draw(L[0]).text((6, 4), os.path.basename(i) + s[len(i):], fill=(255, 255, 0))
    return L
if __name__ == '__main__':
    A = [a for a in sys.argv[1:] if '=' not in a or ' ' in a or a.startswith('+')]; ex = [a for a in sys.argv[1:] if a not in A]
    out, ids, vs = A[:3]; w, h, c = (int(v) for v in (A[3:6] + ['640', '360', '0'][len(A[3:6]):]))
    with ThreadPoolExecutor(3) as p: R = [m for L in p.map(one, [(s, vs, w, h, ex) for s in ids.split()]) for m in L]
    c = c or len(vs.split('|')); O = Image.new('RGB', (w * c, h * -(-len(R) // c)))
    for j, m in enumerate(R): O.paste(m, (j % c * w, j // c * h))
    O.save(out, quality=88)
