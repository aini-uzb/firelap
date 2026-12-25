# Сколько мс на кадр занят каждый поток браузера. python check/trace_sum.py имя   (файл check/имя.trace.json пишет perf.js с ключом trace)
import json, sys, collections
E_ = json.load(open(f'check/{sys.argv[1]}.trace.json', encoding='utf-8'))['traceEvents']
nm = {(e['pid'], e['tid']): e['args']['name'] for e in E_ if e.get('name') == 'thread_name'}
pn = {e['pid']: e['args']['name'] for e in E_ if e.get('name') == 'process_name'}
B = collections.defaultdict(list)
for e in E_:
    if e.get('ph') == 'X' and e.get('dur', 0) > 0 and 'RunTask' in e.get('name', ''): B[e['pid'], e['tid']].append((e['ts'], e['dur'], e.get('tdur', 0)))
fr = sum(1 for e in E_ if e.get('name') == 'FireAnimationFrame' and e.get('ph') in 'XB') or 1
for k, v in sorted(B.items(), key=lambda q: -sum(x[1] for x in q[1]))[:8]:
    # вложенные задачи не считаем дважды
    v.sort(); t = c = 0; end = -1
    for a, d, q in v:
        if a >= end: t += d; c += q; end = a + d
    print(f"{pn.get(k[0], '?')} / {nm.get(k, '?')}: {t/1000/fr:.2f} мс на кадр, процессор {c/1000/fr:.2f}")
print('кадров', fr)
