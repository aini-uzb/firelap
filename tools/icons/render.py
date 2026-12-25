"""Снимает значки: run.sh render.py -- <папка> [ключи через пробел или all] [px] [spp] [кадров в петле]
Одиночный снимок ложится в <ключ>.png, петля в <ключ>_00.png ... : поворот туда-обратно на 16 градусов и своё движение."""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, post, time, traceback
from items import ITEMS
a = sys.argv[sys.argv.index('--') + 1:]; out = a[0]; ks = list(ITEMS) if len(a) < 2 or a[1] == 'all' else a[1].split(); px, spp, fr = [int(a[i]) if len(a) > i else d for i, d in ((2, 512), (3, 96), (4, 0))]
os.makedirs(out, exist_ok=True); sc = kit.setup(px, spp); bad = []; YAW = 16
for k in ks:
    t = time.time(); F = None
    try:
        for j in range(max(fr, 1)):
            kit.clear(); kit.Live.t = j / fr if fr else 0; o = ITEMS[k]() or {}
            if fr and F is None: F = kit.frame(YAW)
            g_ = time.time() - t; fr and kit.twinkle(F); n = kit.shoot(sc, f'{out}/_t.exr', F, YAW * kit.osc() if fr else 0, o.get('fill')); r = post.finish(f'{out}/_t.exr', f'{out}/{k}_{j:02}.png' if fr else f'{out}/{k}.png', **{q: o[q] for q in ('ev', 'sat', 'gl') if q in o})
        print(f"{k:7} {n:8} треуг  свет {r['lum']:.2f} цвет {r['sat']:.2f} площадь {r['area']:.2f}  {time.time() - t:.1f} с, лепка {g_:.1f}", flush=True)
    except Exception: print(k, traceback.format_exc()[-420:]); bad.append(k)
if bad: print('НЕ ВЫШЛИ:', *bad); sys.exit(3)
