# Качает исходники 4К для tools/tex/build.py: Poly Haven и ambientCG, всё CC0. Уже скачанное не трогает, суммы сверяет.
#   python -P tools/tex/get.py        папка из TEX_SRC, по умолчанию D:/GameTools/texsrc
import os, io, json, hashlib, zipfile, urllib.request, concurrent.futures as cf, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import KINDS, SRC, BASE

UA = {'User-Agent': 'asset-fetch/1.0'}
rd = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=300).read()


def one(n):
    if n.startswith('acg:'):
        n = n[4:]
        d = BASE + n + '/'
        if os.path.exists(f'{d}{n}_4K-JPG_Color.jpg'):
            return n, 0
        b = rd(f'https://ambientcg.com/get?file={n}_4K-JPG.zip')
        os.makedirs(d, exist_ok=True)
        z = zipfile.ZipFile(io.BytesIO(b))
        for i in z.infolist():
            if i.filename.endswith('.jpg') and '/' not in i.filename and '\\' not in i.filename:
                open(d + i.filename, 'wb').write(z.read(i))
        return n, len(b)
    if any(os.path.exists(f'{s}{n}/{k}.jpg') for s in SRC for k in ('Displacement',)):
        return n, 0
    f = json.loads(rd('https://api.polyhaven.com/files/' + n))
    os.makedirs(BASE + n, exist_ok=True)
    t = 0
    for k in ('Diffuse', 'nor_gl', 'arm', 'Displacement'):
        q = f[k]['4k']['jpg']
        assert q['url'].startswith('https://dl.polyhaven.org/'), q['url']
        b = rd(q['url'])
        assert hashlib.md5(b).hexdigest() == q['md5'], n + ' ' + k
        open(f'{BASE}{n}/{k}.jpg', 'wb').write(b)
        t += len(b)
    return n, t


if __name__ == '__main__':
    with cf.ThreadPoolExecutor(4) as e:
        for n, t in e.map(one, dict.fromkeys(q[1] for T in KINDS.values() for q in T)):
            print(n, f'{t / 1e6:.0f} МБ' if t else 'уже есть', flush=True)
