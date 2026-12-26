"""Лампы крупно без видеокарты, той же формулой, что в игре (game/lamps.js).
python tools/blender/lamppeek.py out.jpg "коды" "ячейки" [ширина высота] [ключ=значение…]
ячейка: вид[:ключ=значение,ключ=значение], через «|». Готовые виды: z фонарь 3/4, t корма прямо, y фара 3/4, x нос прямо; место берётся из данных машины (tl, hl)
пример: lamppeek.py o.jpg "r34 r32" "z:night=0|z|z:br=1|t|t:rv=1|y:night=0|y|x" 640 400"""
import sys, os, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, D)
import json, struct
def info(i):
    b = open(i if i.endswith('.glb') else f'{D}/../../game/assets/cars/{i}.glb', 'rb').read(200000 * 8); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n])['asset']['extras']
def view(q, e):
    tl = e.get('tl') or [.6, .8, e['L'][1]]; hl = e.get('hl') or [.6, .65, e['L'][0]]; zr, zf = e['L'][1], e['L'][0]
    return {'z': (f'2.8,2.0,{tl[1]+.22},{zr+.25},{tl[1]-.02},27,{tl[0]*.8}', f'{zr-1},{zr+1.6}'), 'Z': (f'2.95,1.15,{tl[1]+.10},{zr+.2},{tl[1]},27,{tl[0]}', f'{zr-1},{zr+1.2}'), 't': (f'3.1416,3.4,{tl[1]+.05},{zr},{tl[1]-.1},33,0', f'{zr-1},{zr+1.4}'),
            'y': (f'0.4,2.0,{hl[1]+.22},{zf-.35},{hl[1]-.02},27,{hl[0]*.8}', f'{zf-1.7},{zf+1}'), 'Y': (f'0.25,1.2,{hl[1]+.1},{zf-.25},{hl[1]},27,{hl[0]}', f'{zf-1.3},{zf+1}'), 'x': (f'0,3.6,{hl[1]+.15},{zf},{hl[1]-.05},34,0', f'{zf-1.6},{zf+1}')}.get(q, (q, None))
def one(a):
    i, cells, w, h, ex = a; e = info(i); L = []
    for c in cells.split('|'):
        v, _, o = c.partition(':'); v, z = view(v, e); f = tempfile.mktemp(suffix='.raw'); o = [q.replace('+', ',') for q in o.split(',') if q]
        subprocess.run(['node', f'{D}/lamppeek.mjs', i, f, str(w), str(h), v, *([f'z={z}'] if z else []), *o, *ex], check=True); L.append(Image.frombytes('RGB', (w, h), open(f, 'rb').read())); os.remove(f)
    ImageDraw.Draw(L[0]).text((6, 4), os.path.basename(i), fill=(255, 255, 0)); return L
if __name__ == '__main__':
    A = [a for a in sys.argv[1:] if '=' not in a or '|' in a or ':' in a]; ex = [a for a in sys.argv[1:] if a not in A]; out, ids, cells = A[:3]; w, h = (int(v) for v in (A[3:5] or (640, 400)))
    with ThreadPoolExecutor(4) as p: R = list(p.map(one, [(i, cells, w, h, ex) for i in ids.split()]))
    n = len(R[0]); O = Image.new('RGB', (w * n, h * len(R)))
    for y, L in enumerate(R):
        for x, m in enumerate(L): O.paste(m, (x * w, y * h))
    O.save(out, quality=88)
