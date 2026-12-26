"""лампы машины прямо сзади или спереди с сеткой в метрах: по ней ставятся фигуры в game/lamps*.js. Игру не запускает
python tools/blender/lamp.py out.jpg код [код…] [side=r|f] [box=x0,x1,y0,y1] [skip=lens,lensr убрать колпаки] [shapes=0]
по горизонтали расстояние от середины машины, по вертикали высота от земли; фигуры из lamps*.js обведены: жёлтым габарит, красным стоп, белым задний ход, голубым фары"""
import sys, os, json, subprocess, math, tempfile
from PIL import Image, ImageDraw
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H))
A = [a for a in sys.argv[1:] if '=' not in a]; O = dict(a.split('=', 1) for a in sys.argv[1:] if '=' in a); out, ids = A[0], A[1:]; sd = O.get('side', 'r')
JS = "import {LAMP} from './game/lamps.js';import fs from 'fs';const id=process.argv[1],sd=process.argv[2];let b=null;const old=/^[A-Z]$/.test(id);let J,B,C,buf;if(old){const z=await import('zlib');buf=z.gunzipSync(Buffer.from(JSON.parse(fs.readFileSync('game/assets/cars.json')).at(0).b64,'base64'))}else buf=fs.readFileSync(`game/assets/cars/${id}.glb`);const n=buf.readUInt32LE(12);J=JSON.parse(buf.subarray(20,20+n).toString());const re=old?new RegExp(`^L0_${id}[a-z]?_${sd=='r'?'brake':'head'}`):new RegExp(`^L0_Z[a-z]?_${sd=='r'?'brake':'head'}`);for(const nd of J.nodes){if(!re.test(nd.name))continue;const a=J.accessors[J.meshes[nd.mesh].primitives[0].attributes.POSITION],q=a.normalized?{5122:32767,5120:127}[a.componentType]||1:1,s=nd.scale||[1,1,1],t=nd.translation||[0,0,0],lo=a.min.map((v,i)=>v/q*s[i]+t[i]),hi=a.max.map((v,i)=>v/q*s[i]+t[i]);b=b?[Math.max(b[0],hi[0]),Math.min(b[1],lo[1]),Math.max(b[2],hi[1])]:[hi[0],lo[1],hi[1]]}console.log(JSON.stringify({b,L:LAMP[id]||{}}))"
ims = []
for i in ids:
    r = json.loads(subprocess.run(['node', '--import', './tools/phys/reg.mjs', '--input-type=module', '-e', JS, i, sd], cwd=ROOT, capture_output=True, text=True, encoding='utf8').stdout); b = r['b'] or [.95, .4, 1.]
    if 'box' in O: x0, x1, y0, y1 = map(float, O['box'].split(','))
    else: x0, x1, y0, y1 = -.05, b[0] + .06, max(0, b[1] - .06), min(b[2] + .06, b[1] + .75)
    W = 1300; k = W / (x1 - x0); Ht = int((y1 - y0) * k); R = 60; fov = math.degrees(2 * math.atan((y1 - y0) / 2 / R)); cx = (x0 + x1) / 2; cy = (y0 + y1) / 2
    v = f'3.14159,{R},{cy},0,{cy},{fov},{cx}' if sd == 'r' else f'0,{R},{cy},0,{cy},{fov},{cx}'
    raw = tempfile.mktemp('.raw'); subprocess.run(['node', os.path.join(H, 'peek.mjs'), i, raw, str(W), str(Ht), v] + [f'{q}={O[q]}' for q in ('hide', 'col', 'lod', 'kit', 'pod', 'only', 'skip') if q in O], cwd=ROOT, check=True)
    I = Image.frombytes('RGB', (W, Ht), open(raw, 'rb').read()[:W * Ht * 3]); os.remove(raw)
    if sd == 'r': I = I.transpose(Image.FLIP_LEFT_RIGHT) # середина машины всегда слева
    D = ImageDraw.Draw(I, 'RGBA'); X = lambda x: (x - x0) * k; Y = lambda y: (y1 - y) * k
    for q in range(int(x0 * 20) - 1, int(x1 * 20) + 2): D.line([X(q / 20), 0, X(q / 20), Ht], (255, 255, 255, 70 if q % 2 else 130)); D.text((X(q / 20) + 2, Ht - 14), f'{q / 20:.2f}', (255, 255, 0))
    for q in range(int(y0 * 20) - 1, int(y1 * 20) + 2): D.line([0, Y(q / 20), W, Y(q / 20)], (255, 255, 255, 70 if q % 2 else 130)); D.text((3, Y(q / 20) + 1), f'{q / 20:.2f}', (255, 255, 0))
    if O.get('shapes') != '0':
        for s in r['L'].get(sd, []):
            t, *p = s; c = {'t': (255, 220, 0), 's': (255, 60, 60), 'r': (255, 255, 255), 'a': (255, 150, 0), 'l': (90, 220, 255), 'd': (60, 255, 160), 'c': (255, 150, 0)}[t[1]]
            if t[0] == 'o': D.ellipse([X(p[0] - p[2]), Y(p[1] + p[2]), X(p[0] + p[2]), Y(p[1] - p[2])], outline=c, width=2)
            elif t[0] == 'r':
                for q in (p[2] - p[3], p[2] + p[3]): D.ellipse([X(p[0] - q), Y(p[1] + q), X(p[0] + q), Y(p[1] - q)], outline=c, width=2)
            elif t[0] == 'b': D.rectangle([X(p[0] - p[2]), Y(p[1] + p[3]), X(p[0] + p[2]), Y(p[1] - p[3])], outline=c, width=2)
            else:
                Q, w = ([p[0:2], p[2:4]], p[4]) if t[0] == 'l' else ([p[j:j + 2] for j in range(1, len(p) - 1, 2)], p[0])
                D.line([(X(a), Y(e)) for a, e in Q], (*c, 130), max(1, int(2 * w * k))); D.line([(X(a), Y(e)) for a, e in Q], c, 1)
    D.text((8, 6), f'{i} {"rear" if sd == "r" else "front"}', (255, 255, 0)); ims.append(I)
G = Image.new('RGB', (W, sum(q.height for q in ims) + 6 * len(ims))); y = 0
for q in ims: G.paste(q, (0, y)); y += q.height + 6
G.save(out, quality=88); print(out, G.size)
