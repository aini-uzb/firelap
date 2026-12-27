"""Собирает ролики из планов, снятых check/film.js: check/film/<карта>_<план>.ivf → game/assets/film/map0..3, map10..13.webm и intro.webm.
  python tools/film/make.py путь_к_ffmpeg [map0,map1,map2,map3,intro | sound заново озвучить вступление]
Снять планы: rm check/film/*; потом film.js на каждой карте (setmap.js), окно 1920x1080:  "m0|film.js|city" "m1|film.js|les" "m2|film.js|sea" "m3|film.js|red" """
import os, subprocess, sys
# SPEED=4 в окружении: сжатие втрое быстрее, картинка чуть проще
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); S = os.path.join(R, 'check', 'film'); O = os.path.join(R, 'game', 'assets', 'film'); os.makedirs(O, exist_ok=True)
FF = sys.argv[1]; only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
# план: (карта, номер, с какой секунды, сколько секунд; 0 весь)
F = {
    'map0': [('city', q, 0, 0) for q in range(5)], 'map1': [('les', q, 0, 0) for q in range(5)], 'map2': [('sea', q, 0, 0) for q in range(6)], 'map3': [('red', q, 0, 0) for q in range(5)],
    **{f'map{m}': [(k, q, 0, 0) for q in range(5) if (k, q) != ('fan', 2)] for m, k in ((10, 'tash'), (11, 'fan'), (12, 'dry'), (13, 'salt'))},
    'intro': [('city', 1, 0.3, 1.5), ('sea', 0, 0.8, 1.7), ('red', 1, 0.4, 1.3), ('les', 2, 0.6, 1.7), ('city', 3, 0.4, 1.7), ('red', 0, 0.8, 1.8), ('sea', 3, 0.7, 1.5), ('les', 4, 0.6, 1.7), ('red', 3, 0.5, 1.5), ('sea', 1, 0.8, 1.6), ('city', 0, 0.8, 1.7), ('les', 3, 0.4, 1.5), ('red', 2, 0.8, 1.6), ('sea', 4, 0.6, 2.4)],
}
def sound(out, d):
    """дорожка вступления: оба слоя городской музыки и четыре фразы комментатора"""
    A = os.path.join(R, 'game', 'assets'); M = [os.path.join(A, 'music', f'city_D{l}.ogg') for l in 'ab']; W = [(os.path.join(A, 'voice', f'film_{i}.ogg'), t) for i, t in enumerate((1.3, 6.4, 12.2, d - 3.1))]
    t = out + '.tmp.webm'; c = [FF, '-y', '-v', 'error', '-i', out]
    for f in M + [w[0] for w in W]: c += ['-i', f]
    g = '[1:a][2:a]amix=2:normalize=0,aresample=48000,volume=0.62[m];' + ''.join(f'[{i + 3}:a]aresample=48000,volume=2.1,aformat=channel_layouts=stereo,adelay={int(w[1] * 1000)}:all=1[w{i}];' for i, w in enumerate(W))
    g += ''.join(f'[w{i}]' for i in range(len(W))) + f'amix={len(W)}:normalize=0,apad,asplit[v][k];[m][k]sidechaincompress=threshold=0.05:ratio=5:attack=20:release=350[n];[n][v]amix=2:normalize=0,atrim=0:{d:.2f},alimiter=limit=0.9,afade=in:d=0.1,afade=out:st={d - 1.1:.2f}:d=1.1[a]'
    subprocess.run(c + ['-filter_complex', g, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'libopus', '-b:a', '160k', t], check=True); os.replace(t, out)
if only == ['sound']: sound(os.path.join(O, 'intro.webm'), float(subprocess.run([FF.replace('ffmpeg.exe', 'ffprobe.exe'), '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(O, 'intro.webm')], capture_output=True, text=True).stdout))
for k, L in F.items():
    if only and k not in only: continue
    A = [FF, '-y', '-v', 'error']
    for m, q, a, t in L: A += ['-i', os.path.join(S, f'{m}_{q}.ivf')]
    g = ''.join(f'[{i}:v]' + (f'trim={a}:{a + t},' if t else '') + f'setpts=PTS-STARTPTS,fps=60,scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,setsar=1,format=yuv420p[v{i}];' for i, (m, q, a, t) in enumerate(L))
    g += ''.join(f'[v{i}]' for i in range(len(L))) + f'concat=n={len(L)}:v=1:a=0,fade=in:0:14[o]'
    tmp = os.path.join(S, k + '.mkv'); out = os.path.join(O, k + '.webm')
    subprocess.run(A + ['-filter_complex', g, '-map', '[o]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '10', tmp], check=True)
    d = float(subprocess.run([FF.replace('ffmpeg.exe', 'ffprobe.exe'), '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp], capture_output=True, text=True).stdout)
    V = ['-vf', f'fade=out:st={d - 0.5:.2f}:d=0.5' if k == 'intro' else 'null', '-c:v', 'libvpx-vp9', '-b:v', '7M', '-maxrate', '11M', '-bufsize', '14M', '-crf', '31', '-g', '120', '-row-mt', '1', '-tile-columns', '2', '-frame-parallel', '1', '-an']
    log = os.path.join(S, k)
    subprocess.run([FF, '-y', '-v', 'error', '-i', tmp, *V, '-pass:v', '1', '-passlogfile:v', log, '-speed', '4', '-f', 'null', '-'], check=True)
    subprocess.run([FF, '-y', '-v', 'error', '-i', tmp, *V, '-pass:v', '2', '-passlogfile:v', log, '-speed', os.environ.get('SPEED', '2'), out], check=True)
    if k == 'intro': sound(out, d)
    os.remove(tmp); print(k, f'{d:.1f} с, {os.path.getsize(out) / 1e6:.1f} МБ')
