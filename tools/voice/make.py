"""Голос комментатора. Читает lines.json, говорит Piper'ом (голос denis, CC0, github.com/OHF-Voice/voice-datasets),
обрабатывает ffmpeg и кладёт game/assets/voice/<имя>.ogg и game/voicemap.js.
  python -m venv v; v/Scripts/python -m pip install piper-tts; голос: huggingface.co/rhasspy/piper-voices, ru/ru_RU/denis/medium
  v/Scripts/python -X utf8 make.py папка_с_голосом путь_к_ffmpeg [имя голоса]"""
import json, os, re, subprocess, sys, wave
from piper import PiperVoice, SynthesisConfig
H = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(H, '..', '..', 'game'); D = sys.argv[1]; FF = sys.argv[2]; V = sys.argv[3] if len(sys.argv) > 3 else 'denis'
only = sys.argv[4].split(',') if len(sys.argv) > 4 else None
L = json.load(open(os.path.join(H, 'lines.json'), encoding='utf-8'))
out = os.path.join(G, 'assets', 'voice'); os.makedirs(out, exist_ok=True); tmp = os.path.join(D, 'tmp'); os.makedirs(tmp, exist_ok=True)
v = PiperVoice.load(os.path.join(D, f'ru_RU-{V}-medium.onnx'))
# бодро: чуть быстрее обычного, больше живого разброса; потом плотный голос из динамиков трассы
AF = ("silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
      "asetrate=22050*0.965,aresample=48000,atempo=1.05,highpass=f=130,equalizer=f=220:t=q:w=1:g=2,equalizer=f=2900:t=q:w=1.1:g=4.5,lowpass=f=9500,"
      "acompressor=threshold=-22dB:ratio=5:attack=4:release=90:makeup=5,asoftclip=type=tanh:threshold=0.9,apad=pad_dur=0.32,aecho=0.9:0.55:42|87:0.16|0.09,"
      "loudnorm=I=-15:TP=-1.5:LRA=7,aresample=48000,afade=t=in:d=0.006")
M, tot = {}, 0
for k, T in L.items():
    M[k] = len(T)
    for i, t in enumerate(T):
        n = f'{k}_{i}'
        if only and k not in only: continue
        w = os.path.join(tmp, n + '.wav')
        with wave.open(w, 'wb') as f: v.synthesize_wav(t, f, syn_config=SynthesisConfig(length_scale=0.9, noise_scale=0.66, noise_w_scale=0.55))
        o = os.path.join(out, n + '.ogg')
        subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-af', AF, '-ac', '1', '-c:a', 'libvorbis', '-q:a', '3', o], check=True)
        tot += os.path.getsize(o)
        print(n, os.path.getsize(o) // 1024, 'КБ', t)
open(os.path.join(G, 'voicemap.js'), 'w', encoding='utf-8', newline='\n').write('// Пишет tools/voice/make.py: сколько вариантов у каждой фразы\nexport default ' + json.dumps(M, ensure_ascii=False) + ';\n')
print('всего', tot // 1024, 'КБ,', sum(M.values()), 'фраз')
