"""Голос диктора. Читает lines.json, говорит голосом Gemini (gemini-3.8-flash-tts, голос Laomedeia: девушка, рекламная подача),
обрабатывает ffmpeg и кладёт game/assets/voice/<имя>.ogg и game/voicemap.js.
  python -X utf8 tools/voice/make.py файл_с_ключом путь_к_ffmpeg [имена через запятую]
Ключ Gemini лежит вне проекта, в игру он не попадает: игра читает готовые записи. Прежний голос (Piper) есть в истории git."""
import base64, concurrent.futures as C, json, os, re, subprocess, sys, time, urllib.error, urllib.request
H = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(H, '..', '..', 'game'); KEY = open(sys.argv[1]).read().strip(); FF = sys.argv[2]
only = sys.argv[3].split(',') if len(sys.argv) > 3 and sys.argv[3] else None
L = json.load(open(os.path.join(H, 'lines.json'), encoding='utf-8')); out = os.path.join(G, 'assets', 'voice'); os.makedirs(out, exist_ok=True)
tmp = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'raw'); os.makedirs(tmp, exist_ok=True)
VOICE = 'Laomedeia'; TTS = 'gemini-3.8-flash-tts'; EAR = 'gemini-3.8-flash'
BASE = 'Charismatic velvety young woman, premium racing game commercial voice-over in native Russian, daring, smiling, crisp diction, close to the microphone; '
STYLE = {  # как сказать: движение гонки, радость, досада, шёпот перед стартом
    'calm': BASE + 'intriguing, seductive and confident, medium pace', 'hot': BASE + 'fast, excited, high energy, shouting over a roaring engine', 'joy': BASE + 'thrilled and proud, laughing with joy, high energy',
    'ouch': BASE + 'playful wince and sympathy, quick', 'warn': BASE + 'urgent and tense, quick'}
MOOD = {**dict.fromkeys('m0 m1 m2 m3 boss elim smash stunt gates hunt duel'.split(), 'calm'), **dict.fromkeys('go kill kill2 kill3 dragon fly last near near1 nitro aim lead'.split(), 'hot'),
        **dict.fromkeys('win photo rec p3 top3'.split(), 'joy'), **dict.fromkeys('dead crash lose out p2 tail'.split(), 'ouch'), **dict.fromkeys('lost back low rain'.split(), 'warn'), 'idle': 'calm', 'film': 'calm'}
FILM = {0: 'low intimate whisper-like, mysterious, slow', 1: 'each word is a punch, building up', 2: 'proud, playful', 3: 'dangerous, calm, a threat with a smile', 4: 'powerful, explosive', 5: 'cold and sharp', 6: 'rising, breathtaking', 7: 'teasing, seductive, a smile in the voice'}
AF = ('silenceremove=start_periods=1:start_threshold=-46dB,areverse,silenceremove=start_periods=1:start_threshold=-46dB,areverse,aresample=48000,highpass=f=85,'
      'equalizer=f=190:t=q:w=1:g=1.5,equalizer=f=3400:t=q:w=1:g=2.5,equalizer=f=9500:t=q:w=0.8:g=2,acompressor=threshold=-21dB:ratio=3.2:attack=8:release=110:makeup=3,'
      'apad=pad_dur=0.12,loudnorm=I=-14:TP=-1.2:LRA=8,aresample=48000,afade=t=in:d=0.004')
def call(model, body):
    for t in range(7):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': KEY}), timeout=90))
        except urllib.error.HTTPError as e:
            m = e.read().decode(errors='replace')
            if e.code not in (429, 500, 503) or t == 6: raise RuntimeError(f'{e.code} {m[:300]}')
            w = re.search(r'"retryDelay":\s*"(\d+)', m); time.sleep(min(60, int(w[1]) + 1 if w else 4 * (t + 1)))
        except OSError:
            if t == 6: raise
            time.sleep(3)
def tts(text, style, path):
    r = call(TTS, {'contents': [{'role': 'user', 'parts': [{'text': text, 'speech_metadata': {'style': style}}]}], 'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': VOICE}}}}})
    d = base64.b64decode(r['candidates'][0]['content']['parts'][0]['inlineData']['data'])
    if d[:4] != b'RIFF': d = b'RIFF' + (36 + len(d)).to_bytes(4, 'little') + b'WAVEfmt ' + (16).to_bytes(4, 'little') + (1).to_bytes(2, 'little') * 2 + (24000).to_bytes(4, 'little') + (48000).to_bytes(4, 'little') + (2).to_bytes(2, 'little') + (16).to_bytes(2, 'little') + b'data' + len(d).to_bytes(4, 'little') + d
    open(path, 'wb').write(d)
words = lambda s: re.sub(r'[^а-я ]', ' ', s.lower().replace('ё', 'е')).split()
def miss(a, b):  # сколько букв расходится
    a, b = ''.join(a), ''.join(b); d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))
def dur(f): return float(subprocess.run([FF.replace('ffmpeg.exe', 'ffprobe.exe'), '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)
def one(q):
    k, i, t = q; n = f'{k}_{i}'; o = os.path.join(out, n + '.ogg'); st = BASE + FILM[i] if k == 'film' else STYLE[MOOD.get(k, 'hot')]; best = None
    for take in range(4):  # берём дубль, который понят дословно и не растянут
        w, c = os.path.join(tmp, f'{n}_{take}.wav'), os.path.join(tmp, f'{n}_{take}.ogg'); tts(t, st, w)
        subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-af', AF, '-ac', '1', '-c:a', 'libvorbis', '-q:a', '5', c], check=True)
        r = call(EAR, {'contents': [{'parts': [{'inlineData': {'mimeType': 'audio/wav', 'data': base64.b64encode(open(w, 'rb').read()).decode()}}, {'text': 'Запиши дословно по-русски, что сказано. Только слова, без пояснений. Числа словами.'}]}]})
        h = ''.join(p.get('text', '') for p in r['candidates'][0]['content']['parts']); s = dur(c); lim = 1.1 + 0.105 * len(t) * (1.35 if k == 'film' else 1); e = miss(words(t), words(h)) + max(0, s - lim) * 0.4
        if best is None or e < best[0]: best = (e, c, h.strip(), s)
        if e < 0.05: break
    open(o, 'wb').write(open(best[1], 'rb').read()); return n, best, t
if __name__ == '__main__':
    J = [(k, i, t) for k, T in L.items() for i, t in enumerate(T) if not only or k in only]
    with C.ThreadPoolExecutor(5) as P:
        for n, (e, c, h, s), t in P.map(one, J): print(('НЕРАЗБОРЧИВО ' if e > 0.15 else '') + f'{n} {s:.1f} с {e:.0%} {t}' + (f' | {h}' if e > 0.05 else ''), flush=True)
    have = {f'{k}_{i}.ogg' for k, T in L.items() for i in range(len(T))}
    for f in os.listdir(out):
        if f.endswith('.ogg') and f not in have: os.remove(os.path.join(out, f))
    M = {k: len(T) for k, T in L.items() if k != 'film'} | {'film': len(L['film'])}
    open(os.path.join(G, 'voicemap.js'), 'w', encoding='utf-8', newline='\n').write('// Пишет tools/voice/make.py: сколько вариантов у каждой фразы\nexport default ' + json.dumps(M, ensure_ascii=False) + ';\n')
    print('всего', sum(M.values()), 'фраз')
