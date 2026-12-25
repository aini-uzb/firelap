"""Достаёт портреты машин из check/cards.txt: прежние в game/assets/cards.jpg, новые в game/assets/cars/<код>.jpg"""
import re, base64, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); t = open(f'{R}/check/cards.txt', encoding='utf8').read()
for k, b in re.findall(r'"(\w+)": ?"data:image/jpeg;base64,([A-Za-z0-9+/=]+)', t):
    p = f'{R}/game/assets/cards.jpg' if k == 'jpg' else f'{R}/game/assets/cars/{k}.jpg'; b = base64.b64decode(b); open(p, 'wb').write(b); print(os.path.basename(p), len(b) >> 10, 'КБ')
