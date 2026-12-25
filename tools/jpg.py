"""Достаёт снимки-листы из check/<имя>.txt в check/shots/<имя>.jpg (если листов несколько: имя_1.jpg, имя_2.jpg). python tools/jpg.py имя имя"""
import re, base64, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
for n in sys.argv[1:]:
    t = open(f'{R}/check/{n}.txt', encoding='utf8').read(); m = re.findall(r'data:image/jpeg;base64,([A-Za-z0-9+/=]+)', t)
    if not m: print(n, 'нет снимка')
    for k, b in enumerate(m): f = f'{R}/check/shots/{n}{"" if len(m) == 1 else f"_{k + 1}"}.jpg'; print(os.path.basename(f), open(f, 'wb').write(base64.b64decode(b)))
