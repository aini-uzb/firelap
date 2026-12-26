"""Собирает из готовых машин (game/assets/cars/*.glb) и записей blink.json список для игры: game/carnew.js, авторов в docs/credits.md и подпись в меню.
Запуск обычным Python: python tools/blender/blink_pack.py. Blender не нужен: после правки имени, цены или характеристик хватает этой команды."""
import json, os, re, struct
D = os.path.dirname(os.path.abspath(__file__))
G = f'{D}/../../game'
REC = json.load(open(f'{D}/blink.json', encoding='utf8'))
AUTH = 'D:/GameTools/blink/Авторы и лицензии.txt'


def head(p):
    b = open(p, 'rb')
    b.seek(12)
    n = struct.unpack('<I', b.read(4))[0]
    b.read(4)
    return json.loads(b.read(n))['asset']['extras']


def hx(c):
    """линейный цвет -> число как в игре"""
    f = lambda v: round(255 * (v * 12.92 if v <= .0031308 else 1.055 * v ** (1 / 2.4) - .055))
    return sum(max(0, min(255, f(v))) << s for v, s in zip(c, (16, 8, 0)))


def authors():
    """файл -> (название, автор, лицензия, ссылка) из списка владельца. Уже записанное в blink.json главнее: архива на другом компьютере нет"""
    o = {}
    if os.path.exists(AUTH):
        for l in open(AUTH, encoding='utf-8-sig'):
            m = re.match(r'(.+?)\.glb: «(.+)», автор (.+), (CC[^,]*|[^,]*), (https?://\S+)', l.strip())
            if m: o[m[1]] = [m[2], m[3], m[4], m[5]]
    return o


A = authors()
size, new, cred, ok = {}, [], [], True
WAS = open(f'{G}/carnew.js', encoding='utf8').read() # снятая с игры машина (файла нет) остаётся строкой в списке: номера машин лежат в сохранениях
was = lambda pat: (lambda m: json.loads(m[1]) if m else None)(re.search(pat, WAS, re.M))
for i, r in REC.items():
    p = f'{G}/assets/cars/{i}.glb'
    if r.get('off'): continue
    if not os.path.exists(p):
        a, b = was(rf'^  (\{{"id": "{i}".*\}}),$'), was(rf'^  {i}: (\{{.*\}}),$')
        if a and b: size[i] = b; new.append(a); cred.append((r['name'], *r['by'])); print(f'{i}: файла нет, строка в списке оставлена'); continue
        print(f'{i}: файла ещё нет, в игру не попадёт'); continue
    c = head(p)
    if 'hubs' not in c: print(f'{i}: старый файл без размеров, собери заново'); continue
    for k in ('name', 'brand', 'kind', 'sub', 'st', 'ph', 'snd', 'pr', 'pl'):
        if k not in r: print(f'{i}: в записи нет «{k}»'); ok = False
    if 'by' not in r and r['file'] in A: r['by'] = A[r['file']]
    if 'by' not in r: print(f'{i}: нет автора, без него машину в игру не ставим'); ok = False; continue
    s = {k: c[k] for k in ('hubs', 'R', 'RA', 'W', 'pipes', 'py', 'pz', 'lip', 'tl', 'hl', 'drv', 'eye', 'H', 'L', 'wd', 'lie', 'st', 'tr', 'own', 'up', 'plate', 'ps', 'pd', 'stc', 'sta', 'bd', 'rn', 'rt', 'kit', 'kn', 'bs', 'lid', 'pp', 'sc', 'pod', 'on') if c.get(k) is not None}
    s.update({k: r[k] for k in ('plate', 'ps', 'pd', 'rn', 'rt', 'up', 'tr', 'st_', 'eye', 'drv', 'scr', 'pp', 'tl') if k in r})
    if not s.get('own') and 'eye' not in r: s['eye'] = [s['eye'][0], s['eye'][1], round(s['eye'][2] - .06, 3)] # свой салон собран игрой: чуть дальше от руля, иначе руля не видно
    if 'pipes' in r: L = r['pipes']; s.update(pipes=[p[0] for p in L], py=round(sum(p[1] for p in L) / len(L), 3), pz=round(min(p[2] for p in L), 3)) # огонь нитро и дым, без новой сборки
    if 'pp' not in r and s.get('pp') is not None and (s.get('plate'), s.get('ps')) != (r.get('plate', c.get('plate')), r.get('ps', c.get('ps'))): s.pop('pp') # номер переставили после сборки: игра найдёт место сама
    s['colx'], s['rimx'], s['rimR'] = hx(c['col']), hx([max(v, .012) for v in c.get('rimc', [.4, .4, .42])]), c.get('rimR', .25)
    s['calx'] = hx(c.get('calc', [.5, .02, .02]))
    if r.get('livery'): s['pat'] = 1 # рисунок раскраски: светлое на нём красится в выбранный цвет
    size[i] = s
    new.append({'id': i, **{k: r[k] for k in ('name', 'brand', 'kind', 'sub', 'st', 'ph', 'snd', 'pr', 'pl', 'col', 'col2', 'rim', 'cal', 'cols') if k in r}, 'by': r['by'][1:4]})
    cred.append((r['name'], *r['by']))
J = lambda v: json.dumps(v, ensure_ascii=False, separators=(', ', ': '))
f = open(f'{G}/carnew.js', 'w', encoding='utf8', newline='\n')
f.write('// Новые машины: список и размеры. Файл пишет tools/blender/blink_pack.py из tools/blender/blink.json, руками не править\nexport const NEW = [\n' + ''.join(f'  {J(n)},\n' for n in new) + '];\nexport const SIZE = {\n' + ''.join(f'  {k}: {J(v)},\n' for k, v in size.items()) + '};\n')
f.close()
json.dump(REC, open(f'{D}/blink.json', 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1)
# авторы: таблица в docs/credits.md между отметками и строка в меню
t = open(f'{D}/../../docs/credits.md', encoding='utf8').read()
T = '<!-- новые машины: пишет blink_pack.py -->\n| В игре | Модель | Автор | Лицензия |\n|---|---|---|---|\n' + ''.join(f'| {n} | [{m}]({u}) | {a} | {l} |\n' for n, m, a, l, u in cred) + '<!-- конец новых машин -->'
if '<!-- новые машины' in t: t = re.sub(r'<!-- новые машины.*?<!-- конец новых машин -->', lambda m: T, t, flags=re.S)
else: t = t.replace('**Важно.** Названия и облик машин', 'Остальные машины сделаны из архива готовых моделей, который собрал владелец. Каждая упрощена, разложена на детали игры, получила ниши колёс, пол, изнанку крышек и свои ступени для дали (`tools/blender/blink.py`).\n\n' + T + '\n\n**Важно.** Названия и облик машин', 1)
open(f'{D}/../../docs/credits.md', 'w', encoding='utf8', newline='\n').write(t)
h = open(f'{G}/index.html', encoding='utf8').read()
seen, L = set(), []
for n, m, a, l, u in cred:
    if l.startswith('CC0') or a in seen: continue
    seen.add(a)
    L.append(f'<a href="{u}">{a}</a>')
if len(L) > 9: L = L[:8] + [f'ещё {len(L) - 8} авторов, у каждой машины имя стоит в «Машинах»']
h2 = re.sub(r'<span id="crnew">.*?</span>', lambda m: f'<span id="crnew">, {", ".join(L)}</span>' if L else '<span id="crnew"></span>', h, flags=re.S)
if '<span id="crnew">' not in h: print('в index.html нет места <span id="crnew"></span> для новых авторов'); ok = False
elif h2 != h: open(f'{G}/index.html', 'w', encoding='utf8', newline='').write(h2)
print(len(new), 'машин в списке:', ', '.join(n['name'] for n in new), '' if ok else '| есть замечания выше')
