"""Достаёт снимки из check/<имя>.txt, где они лежат как "имя": "data:image/jpeg…": python tools/pics.py имя… → check/shots/<имя>.jpg"""
import re, base64, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
for n in sys.argv[1:]:
    f = f'{R}/check/{n}.txt'; t = open(f, encoding='utf8').read()
    for k, b in re.findall(r'"(\w+)": ?"data:image/jpeg;base64,([A-Za-z0-9+/=]+)', t): open(f'{R}/check/shots/{k}.jpg', 'wb').write(base64.b64decode(b)); print(k, end=' ')
    open(f, 'w', encoding='utf8').write(re.sub(r'data:image/jpeg;base64,[A-Za-z0-9+/=]+', 'снимок', t)); print()
