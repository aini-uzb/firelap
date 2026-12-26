"""Лист снимков машин без видеокарты, лампы горят по рисунку game/lamps*.js: python tools/blender/look4.py out.jpg колонки ширина высота "код;вид;ключи" …
Виды коротко: f r a q s (целиком), hl tl (фара и фонарь крупно), nose tail; или числами, см. look4.mjs. Одно задание на несколько машин: "chal demon;tl;n" """
import json, os, struct, subprocess, sys, tempfile
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); VW = dict(f='0,6.2,0.9,0.2,0.62,20', r='3.1416,6.2,1.1,-0.2,0.62,20', a='0.6,7.2,1.2,0,0.55,24', q='2.5,7.2,1.35,0,0.6,24', s='1.5708,8.6,0.85,0,0.6,24', nose='0,3.2,0.95,2.0,.55,36', tail='3.1416,3.2,1.1,-2.0,.66,36')
def ex(i): b = open(f'{D}/../../game/assets/cars/{i}.glb', 'rb'); h = b.read(20); return json.loads(b.read(struct.unpack('<I', h[12:16])[0]))['asset']['extras']
def view(i, v):
    if v in ('hl', 'tl'):
        x, y, z = ex(i)[v] if not i.endswith('.glb') else (.65, .75, 2.2 if v == 'hl' else -2.3); return f'0.3,1.7,{y + .1},{z},{y},24,{x}' if v == 'hl' else f'2.9,1.7,{y + .12},{z},{y},24,{x}'
    return VW.get(v, v)
def sheet(out, cols, w, h, jobs):
    J = [(i, v, k) for a in jobs for ids, v, k in [(a.split(';') + ['', ''])[:3]] for i in ids.split()]; f = tempfile.mktemp('.raw')
    subprocess.run(['node', f'{D}/look4.mjs', f, str(w), str(h), *(f'{i};{view(i, v)};{k}' for i, v, k in J)], check=True, creationflags=0); b = open(f, 'rb').read(); os.remove(f); n = w * h * 3; O = Image.new('RGB', (w * cols, h * -(-len(J) // cols)))
    for j, (i, v, k) in enumerate(J): m = Image.frombytes('RGB', (w, h), b[j * n:j * n + n]); ImageDraw.Draw(m).text((5, 3), f'{os.path.basename(i)} {v if len(v) < 6 else ""} {k}', fill=(255, 210, 0)); O.paste(m, (j % cols * w, j // cols * h))
    O.save(out, quality=90)
if __name__ == '__main__': sheet(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5:])
