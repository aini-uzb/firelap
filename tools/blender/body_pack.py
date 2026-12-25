"""Кладёт в game/assets/cars.json только кузова (детали L0_A…, L1_A…), обвес, колёса и водитель остаются байт в байт. Обратная пара к kit_pack.py.
python body_pack.py [папка с <ID>.npz, по умолчанию rout] [A G ...]"""
import glbio, json, gzip, base64, os, re, sys, tempfile
from kit_pack import join, parse, HERE, OUT
a = sys.argv[1:]; src = a[0] if a else f'{HERE}/rout'; ids = a[1:] or list('AGCWXL'); P = {}
for i in ids: P.update({k: v for k, v in glbio.load_npz(f'{src}/{i}.npz').items() if len(v['I'])})
R = re.compile(rf'^L[01]_[{"".join(ids)}](in|st|[buhtlrmnwyf])?_'); t = tempfile.mktemp('.glb'); glbio.dump(P, t); new = parse(open(t, 'rb').read()); old = parse(glbio.raw(OUT)); os.remove(t); was = {x['name'] for x in old[0]['nodes']}; drop = lambda n: bool(R.match(n))
b = join([old, new], drop); now = {x['name'] for x in parse(b)[0]['nodes']}; lost = {n for n in was if not drop(n)} - now; assert not lost, lost
tmp = OUT + '.new'; json.dump([dict(gz=1, b64=base64.b64encode(gzip.compress(b, 9)).decode())], open(tmp, 'w')); os.replace(tmp, OUT); print('кузова:', len(P), 'сеток, прежних убрано', sum(drop(n) for n in was), '| остальных', len(now) - len(P), '| файл', os.path.getsize(OUT) >> 20, 'МБ')
