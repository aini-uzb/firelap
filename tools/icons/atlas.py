"""Собирает атласы и карту из снимков: python atlas.py <папка со снимками> [live]
game/assets/icons.webp (192), icons_big.webp (384), icons_live.webp (224, строка это значок), game/icon_map.js, лист check/shots/icons3d.jpg.
Порядок ключей здесь и есть порядок клеток: новое только в конец."""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(HERE, '..', '..'); R = sys.argv[1]
KEYS = '''way mode net car shop task set how book pho exit user home again next play lock main cash
race elim smash stunt gates duel hunt free
rf gls hd col xm tun rim low neo sl up sp ar liv plt ex cal df smk sk
e w t d n a h b k m
kill stomp air barrel flip drift top near clean win prop pass roofn night mine
city scr snd mute sav rain'''.split()
BIG = 'way mode net car shop task rf gls hd col xm tun rim low neo sl up sp ar liv plt ex cal df smk sk'.split()
HUE = dict(way='#ffb21e', mode='#ff2f45', net='#2fc4ff', car='#ff8a12', shop='#a45bff', task='#a4f02a', set='#18e0c8', how='#ffc81c', book='#4f7dff', pho='#ff5a5c', exit='#ff3d4a', user='#ff7a1a', home='#ff7a1a', again='#2fc4ff', next='#ffa01c', play='#2ee65a', lock='#ffb81c', main='#ffc21c', cash='#ffb21e',
    race='#ff3d4a', elim='#ff8a1c', smash='#ff5a1c', stunt='#ff8a12', gates='#24f0a8', duel='#ffc81c', hunt='#4f7dff', free='#b45aff',
    rf='#ff7a1a', gls='#2fd0ff', hd='#ff3d4a', col='#ff3f9e', xm='#b45aff', tun='#ff8a1c', rim='#4f8dff', low='#ffc21c', neo='#e83fff', sl='#a4f02a', up='#ff3d4a', sp='#2fa8ff', ar='#ff7a1a', liv='#3f7dff', plt='#ffb81c', ex='#3f9dff', cal='#ff3d4a', df='#a4f02a', smk='#c04aff', sk='#2ee67a',
    e='#ff4a3a', w='#2fa8ff', t='#ffc21c', d='#ff8a1c', n='#2f9dff', a='#2fb4ff', h='#a45bff', b='#ff7a1a', k='#ff3d4a', m='#b45aff',
    kill='#ff4a2a', stomp='#ff8a1c', air='#2fb4ff', barrel='#ff9a1c', flip='#2ee67a', drift='#b48aff', top='#ff4a4a', near='#ff8a1c', clean='#18e0c8', win='#ffb81c', prop='#ff6a1a', roofn='#2fe0c8', night='#ffc83a', mine='#ff3d4a',
    city='#4f7dff', scr='#ff4fa8', snd='#18e0c8', mute='#ff3d4a', sav='#2f9dff', rain='#5f9dff'); HUE['pass'] = '#ffb81c'
LV = BIG + 'race elim smash stunt gates duel hunt free'.split() # у кого бывает петля; строка в ленте это место среди готовых
LFR, CELL, BC, LC = 12, 192, 384, 224; COLS, BCOLS = 10, 6
have = lambda k: os.path.exists(f'{R}/{k}.png')
def cell(p, n):
    """клетка n точек; последние 3 % у края тают, чтобы искра или свет не обрывались чертой и соседи не подмешивались"""
    a = np.asarray(Image.open(p).convert('RGBa').resize((n, n), Image.LANCZOS)).astype('f4'); t = (np.arange(n) + .5) / n; w = np.clip(np.minimum(t, 1 - t) / .03, 0, 1); w = w * w * (3 - 2 * w); return Image.fromarray((a * (w[:, None] * w[None])[..., None] + .5).astype('u1'), 'RGBa')
def grid(ks, n, c): S = Image.new('RGBa', (c * n, -(-len(ks) // c) * n)); [S.paste(cell(f'{R}/{k}.png', n), (i % c * n, i // c * n)) for i, k in enumerate(ks) if have(k)]; return S.convert('RGBA')
def save(S, name, lim, q=92):
    p = f'{G}/game/assets/{name}'
    while True:
        S.save(p, 'WEBP', quality=q, method=6, alpha_quality=90, exact=False)
        if os.path.getsize(p) <= lim * 1024 or q < 40: break
        q -= 2
    print(name, S.size, 'качество', q, os.path.getsize(p) >> 10, 'КБ')
miss = [k for k in KEYS if not have(k)]; print('нет снимков:', *miss) if miss else None
save(grid(KEYS, CELL, COLS), 'icons.webp', 700); save(grid(BIG, BC, BCOLS), 'icons_big.webp', 900); L = [k for k in LV if all(os.path.exists(f'{R}/live/{k}_{j:02}.png') for j in range(LFR))]
if L:
    S = Image.new('RGBa', (LFR * LC, len(L) * LC)); [S.paste(cell(f'{R}/live/{k}_{j:02}.png', LC), (j * LC, i * LC)) for i, k in enumerate(L) for j in range(LFR)]; save(S.convert('RGBA'), 'icons_live.webp', 4096, 90)
J = lambda d: '{ ' + ', '.join(f'{k}: {v!r}' if isinstance(v, str) else f'{k}: {v}' for k, v in d.items()) + ' }'
open(f'{G}/game/icon_map.js', 'w', encoding='utf8', newline='\n').write(f'''// Объёмные значки: где какой лежит. Файл пишет tools/icons/atlas.py, руками не править.
// icons.webp: клетка CELL, в строке COLS штук; icons_big.webp: клетка BIGCELL, в строке BIGCOLS; icons_live.webp: строка это значок, LFR кадров петли по LCELL
export const CELL = {CELL}, COLS = {COLS}, BIGCELL = {BC}, BIGCOLS = {BCOLS}, LCELL = {LC}, LFR = {LFR};
export const MAP = {J({k: i for i, k in enumerate(KEYS)})};
export const BIG = {J({k: i for i, k in enumerate(BIG)})};
export const LIVE = {J({k: i for i, k in enumerate(L)})};
// главный сочный цвет предмета: по нему красится плитка
export const HUE = {J({k: HUE[k] for k in KEYS})};
''')
ks = [k for k in KEYS if have(k)]; C, W, H = 10, 232, 186; S = Image.new('RGB', (C * W, -(-len(ks) // C) * H), (12, 10, 36)); d = ImageDraw.Draw(S)
for i, k in enumerate(ks):
    x, y = i % C * W, i // C * H; m = Image.open(f'{R}/{k}.png').convert('RGBa')
    for s, p in ((160, (x + 6, y + 6)), (44, (x + 176, y + 60))): t = m.resize((s, s), Image.LANCZOS).convert('RGBA'); S.paste(t, p, t)
    d.text((x + 6, y + 168), k, fill=(150, 145, 220))
os.makedirs(f'{G}/check/shots', exist_ok=True); S.save(f'{G}/check/shots/icons3d.jpg', quality=92); print('лист', S.size, len(ks), 'значков')
