"""Листы обхода карты из ответа check/oko.js: python tools/oko.py имя_карта папка"""
import base64, re, sys
t = open(f'check/{sys.argv[1]}.txt', encoding='utf8').read()
for k, b in re.findall(r'"(oko\w+) data:image/jpeg;base64,([A-Za-z0-9+/=]+)', t):
    p = f'{sys.argv[2]}/{sys.argv[1]}_{k}.jpg'
    open(p, 'wb').write(base64.b64decode(b)); print(p)
