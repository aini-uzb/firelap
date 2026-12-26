"""Нет ли в мастерской пустых деталей: каждая деталь обвеса из carnew.js должна иметь сетку в файле машины, и наоборот. python tools/blender/kit_check.py"""
import json, os, re, struct, sys
D = os.path.dirname(os.path.abspath(__file__)); G = f'{D}/../../game'; t = open(f'{G}/carnew.js', encoding='utf8').read(); bad = 0; n = 0
for i, s in re.findall(r'^  (\w+): (\{.*\}),$', t, re.M):
    p = f'{G}/assets/cars/{i}.glb'
    if not os.path.exists(p): continue
    b = open(p, 'rb'); b.seek(12); k = struct.unpack('<I', b.read(4))[0]; b.read(4); J = json.loads(b.read(k)); have = {}
    for nd in J['nodes']:
        m = re.match(r'L0_Zk([a-z]+)(\d+)_', nd['name'])
        if m: have[m[1], int(m[2])] = have.get((m[1], int(m[2])), 0) + sum(J['accessors'][q['indices']]['count'] // 3 for q in J['meshes'][nd['mesh']]['primitives'])
    sell = {(a, v) for a, L in json.loads(s).get('kit', {}).items() for v in L}; n += len(sell); wing = any(nd['name'].startswith('L0_Zw_') for nd in J['nodes'])
    e = [f'{a}{v}' for a, v in sorted(sell) if have.get((a, v), 0) < 12 and not (a == 'sp' and v == 1 and wing)]; u = [f'{a}{v}' for a, v in sorted(set(have) - sell)]
    if e: bad += 1
    print(i, len(sell), 'деталей', 'ПУСТЫЕ: ' + ' '.join(e) if e else 'ok', '| есть в файле, но не продаётся: ' + ' '.join(u) if u else '')
print(f'всего {n} деталей у машин из архива, пустых у {bad} машин'); sys.exit(bool(bad))
