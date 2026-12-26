# Новый набор земли из уже готовых слоёв: исходники и сжатие не нужны, мелкие ступени берутся кусками из общих файлов других наборов.
#   python tools/tex/mix.py urb=g:asph,g:asp2,g:lawn,les:mead,les:leaf,sea:crok,les:grav,les:pebb,les:farr,g:slab,g:pave      пишет <имя>_lo.bc, <имя>_c.webp, <имя>_n.webp и строку в game/texmap.js
#   python tools/tex/mix.py urb      то же: рецепт набора берётся из SETS в build.py
import os, re, sys, json
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
TEX, MAP = os.path.join(ROOT, 'game', 'assets', 'tex'), os.path.join(ROOT, 'game', 'texmap.js')
txt = open(MAP, encoding='utf8').read()
i = txt.index('TEXMAP'); i = txt.index('{', i); j = txt.rindex('}') + 1
M = json.loads(txt[i:j])
def chunk(lo):
    s, q = 0, lo
    while q >= 1: s += max(1, q >> 2) ** 2 * 16; q >>= 1
    return s
def fresh(p):  # файлы текстур связаны между копиями: старый удаляем, новый создаём
    if os.path.exists(p): os.remove(p)
    return p
def recipe(name):  # состав набора из build.py: каждый слой берём из первого готового набора, где он есть
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build.py'), encoding='utf8').read()
    s = src[src.index('SETS = dict('):]; s = s[:s.index('\n)\n') + 2]
    G, N, W = ([(k,) for k in re.findall(r"^    \('(\w+)'", src[src.index(f'\n{q} = ['):src.index('\n]\n', src.index(f'\n{q} = ['))], re.M)] for q in 'GNW')
    v = {'G': G, 'N': N, 'W': W}; exec(s, v)
    return [(next(n for n in ('g', 'les', 'sea', 'red') if (k == 'g' or n != 'g') and any(e['k'] == q for e in M[n]['L'])), q) for k, q in v['SETS'][name]]
for a in sys.argv[1:]:
    name, _, L = a.partition('='); L = [q.split(':') for q in L.split(',')] if L else recipe(name)
    lo = M[L[0][0]]['lo']; z = chunk(lo); out = [b'', b'']; src = {}
    for s, k in L:
        m = M[s]; n = len(m['L']); l = [q['k'] for q in m['L']].index(k); assert m['lo'] == lo and m['size'] == M[L[0][0]]['size']
        b = src.setdefault(s, open(os.path.join(TEX, s + '_lo.bc'), 'rb').read()); assert len(b) == z * n * 2, (s, len(b), z * n * 2)
        for e in (0, 1): out[e] += b[z * (n * e + l):z * (n * e + l + 1)]
    open(fresh(os.path.join(TEX, name + '_lo.bc')), 'wb').write(out[0] + out[1])
    for q in 'cn':
        ims = {}; R = None
        for t, (s, k) in enumerate(L):
            im = ims.setdefault(s, Image.open(os.path.join(TEX, f'{s}_{q}.webp'))); w = im.width // 4; l = [e['k'] for e in M[s]['L']].index(k)
            if R is None: R = Image.new(im.mode, (w * 4, w * ((len(L) + 3) // 4)))
            R.paste(im.crop((l % 4 * w, l // 4 * w, l % 4 * w + w, l // 4 * w + w)).convert(R.mode), (t % 4 * w, t // 4 * w))
        R.save(fresh(os.path.join(TEX, f'{name}_{q}.webp')), quality=88 if q == 'c' else 90, method=4)
    M[name] = {**{k: v for k, v in M[L[0][0]].items() if k != 'L'}, 'L': [next(e for e in M[s]['L'] if e['k'] == k) for s, k in L]}
    print(name, [k for _, k in L], len(out[0]) * 2)
open(MAP, 'w', encoding='utf8', newline='\n').write(txt[:i] + json.dumps(M, ensure_ascii=False, separators=(',', ':')) + txt[j:])
