# Снимает эмблему: run.sh render.py номер [quick|full|big] папка. Кадры кладёт в папку линейным светом, дальше post.py
import bpy, sys, os, time, json, importlib, subprocess, ctypes, numpy as np, math
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import lib
from bpy_extras.object_utils import world_to_camera_view as w2c; import OpenImageIO as oiio; from mathutils import Vector
if os.name == 'nt': k32 = ctypes.windll.kernel32; k32.GetCurrentProcess.restype = ctypes.c_void_p; k32.SetPriorityClass(ctypes.c_void_p(k32.GetCurrentProcess()), 0x4000)
A = sys.argv[sys.argv.index('--') + 1:]; K = int(A[0]); MODE = A[1] if len(A) > 1 else 'quick'; OUT = A[2]; os.makedirs(OUT, exist_ok=True); FR = 24
def busy():
    'владелец играет или видеопамять занята другими: считаем процессором'
    try: s = subprocess.run(['powershell', '-NoProfile', '-Command', "Get-Process cs2,PolnyyKrug -ErrorAction SilentlyContinue | ForEach-Object { $_.Path }"], capture_output=True, text=True, errors='replace', timeout=30).stdout
    except Exception: return False
    if any('cs2' in l or 'Programs' in l for l in s.splitlines()): return True
    try: return int(subprocess.run(['nvidia-smi', '--query-gpu=memory.free', '--format=csv,noheader,nounits'], capture_output=True, text=True, timeout=30).stdout.split()[0]) < 450
    except Exception: return True
E = importlib.import_module(f'e{K:02d}'); g = lambda k, d: getattr(E, k, d)
res, spp, fr = dict(quick=(352, 28, [0, 6, 12, 18]), eight=(352, 32, list(range(0, 24, 3))), full=(352, 56, list(range(FR))), big=(1024, 160, [g('BEST', 3)]), one=(704, 90, [int(A[3]) if len(A) > 3 else g('BEST', 3)]))[MODE]
dev = 'CPU' if os.environ.get('CPU') or busy() else 'GPU'; t0 = time.time()
sc = lib.scene(res, spp, dev); cam = lib.camera(g('ELEV', 14)); pose = E.build(); ROT = math.radians(g('ROT', 18))
def frame(f):
    t = f / FR; lib.ROOT.rotation_euler = (0, 0, ROT * math.sin(math.tau * t)); lib.ROOT.location = (0, 0, g('BOB', .02) * math.sin(math.tau * t + 1)); pose(t); bpy.context.view_layer.update()
def shot():
    sc.render.filepath = OUT + f'/_{K:02d}.exr'; bpy.ops.render.render(write_still=True); return oiio.ImageBuf(sc.render.filepath).get_pixels(oiio.FLOAT)[..., :4]
# кадрирование: предмет во всех кадрах занимает g('FIT') клетки
tb = time.time(); c = cam.data; PX = 128; sc.render.resolution_x = sc.render.resolution_y = PX; sc.cycles.samples = 4; sc.cycles.use_denoising = False; c.lens *= g('WIDE', .72); lo, hi = np.array([9., 9.]), np.array([-9., -9.])
for f in g('SEE', (0, 6, 12, 18)):
    frame(f); I = shot(); m = (I[..., 3] > .35) & (I[..., :3].max(-1) > .02) | (I[..., :3].max(-1) > .16); y, x = np.nonzero(m)
    if len(x): lo = np.minimum(lo, (x.min() / PX, y.min() / PX)); hi = np.maximum(hi, ((x.max() + 1) / PX, (y.max() + 1) / PX))
s = g('FIT', .9) / max(hi - lo); m = (lo + hi) / 2; c.shift_x = s * (m[0] - .5 + c.shift_x); c.shift_y = s * (.5 - m[1] + c.shift_y); c.lens *= s; t1 = time.time()
sc.render.resolution_x = sc.render.resolution_y = res; sc.cycles.samples = spp; sc.cycles.use_denoising = True
IM, GL = [], []
for f in fr:
    frame(f); IM.append(shot().astype('f2')); q = []
    for p, t0_, size, w, col, ob in lib.GL:
        a = lib.pulse(f / FR, t0_, w)
        if a < .02: continue
        P = p(f / FR) if callable(p) else p; P = (ob or lib.ROOT).matrix_world @ Vector(P); u = w2c(sc, cam, P); q.append([u.x, 1 - u.y, a, size, *col])
    GL.append(q)
np.savez(f'{OUT}/{K:02d}_{MODE}.npz', im=np.stack(IM), fr=fr, gl=json.dumps(GL), bloom=g('BLOOM', 1.), expo=g('EXPO', 1.), halo=g('HALO', 1.), sat=g('SAT', 1.), tint=E.A); os.remove(OUT + f'/_{K:02d}.exr')
print(f'эмблема {K}: {len(fr)} кадров, {dev}, {time.time() - t0:.0f} с, сборка {tb - t0:.0f} с, кадр {(time.time() - t1) / len(fr):.1f} с, клетка {lo.round(2)} {hi.round(2)}')
