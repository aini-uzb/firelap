"""Голос комментатора. Читает lines.json, говорит Piper'ом (голос denis, CC0, github.com/OHF-Voice/voice-datasets),
обрабатывает ffmpeg и кладёт game/assets/voice/<имя>.ogg и game/voicemap.js.
  python -m venv v; v/Scripts/python -m pip install piper-tts; голос: huggingface.co/rhasspy/piper-voices, ru/ru_RU/denis/medium
  v/Scripts/python -X utf8 make.py папка_с_голосом путь_к_ffmpeg [имя голоса]"""
import json, os, re, shutil, subprocess, sys, wave
from piper import PiperVoice, SynthesisConfig
H = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(H, '..', '..', 'game'); D = sys.argv[1]; FF = sys.argv[2]; V = sys.argv[3] if len(sys.argv) > 3 else 'denis'
only = sys.argv[4].split(',') if len(sys.argv) > 4 else None
L = json.load(open(os.path.join(H, 'lines.json'), encoding='utf-8'))
out = os.path.join(G, 'assets', 'voice'); os.makedirs(out, exist_ok=True); tmp = os.path.join(D, 'tmp'); os.makedirs(tmp, exist_ok=True)
v = PiperVoice.load(os.path.join(D, f'ru_RU-{V}-medium.onnx'))
# голос чуть ниже и плотнее, согласные выделены: иначе на фоне мотора слова не разобрать
AF = ("silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
      "asetrate=22050*0.98,aresample=48000,atempo=1.02,highpass=f=100,equalizer=f=3200:t=q:w=0.9:g=4,equalizer=f=6000:t=q:w=1:g=3,"
      "acompressor=threshold=-20dB:ratio=3:attack=12:release=120:makeup=3,apad=pad_dur=0.25,aecho=0.95:0.5:38|79:0.09|0.05,"
      "loudnorm=I=-15:TP=-1.5:LRA=9,aresample=48000,afade=t=in:d=0.004")
# несколько дублей каждой фразы: берём тот, который распознавание речи поняло лучше всех (нет faster-whisper: первый)
try:
    os.environ.setdefault('HF_HOME', os.path.join(D, 'hf'))
    from faster_whisper import WhisperModel
    W = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=3)
except ImportError: W = None
words = lambda s: re.sub(r'[^а-я ]', ' ', s.lower().replace('ё', 'е')).split()
def miss(a, b):  # сколько букв расходится
    a, b = ''.join(a), ''.join(b); d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))
M, tot = {}, 0
for k, T in L.items():
    M[k] = len(T)
    for i, t in enumerate(T):
        n = f'{k}_{i}'
        if only and k not in only: continue
        o, best = os.path.join(out, n + '.ogg'), None
        for take in range(6 if W else 1):
            w, c = os.path.join(tmp, f'{n}_{take}.wav'), os.path.join(tmp, f'{n}_{take}.ogg')
            with wave.open(w, 'wb') as f: v.synthesize_wav(t, f, syn_config=SynthesisConfig(length_scale=[0.94, 0.98, 1.02][take % 3], noise_scale=0.5, noise_w_scale=0.4))
            subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-af', AF, '-ac', '1', '-c:a', 'libvorbis', '-q:a', '4', c], check=True)
            e, r = (miss(words(t), words(r := ' '.join(q.text for q in W.transcribe(c, language='ru', beam_size=4)[0]))), r) if W else (0, '')
            if best is None or e < best[0]: best = (e, c, r)
            if e < 0.04: break
        if best[0] > 0.2: print('НЕРАЗБОРЧИВО', n, f'{best[0]:.0%}', '|', t, '|', best[2])
        shutil.copyfile(best[1], o)
        tot += os.path.getsize(o)
        print(n, os.path.getsize(o) // 1024, 'КБ', f'{best[0]:.0%}', t, flush=True)
open(os.path.join(G, 'voicemap.js'), 'w', encoding='utf-8', newline='\n').write('// Пишет tools/voice/make.py: сколько вариантов у каждой фразы\nexport default ' + json.dumps(M, ensure_ascii=False) + ';\n')
print('всего', tot // 1024, 'КБ,', sum(M.values()), 'фраз')
