# Скачивает отобранное на Poly Haven (CC0) в D:/GameTools/polyhaven (другую папку вместо D:/GameTools задаёт GT_ROOT): поверхности 4К jpg, модели gltf 2К, небеса 8К hdr. Сверяет md5, докачивает с места.
import json,os,sys,hashlib,urllib.request as u,concurrent.futures as cf
from urllib.parse import urlparse
sys.stdout.reconfigure(encoding='utf-8'); H={'User-Agent':'texture-browser/1.0'}; R=os.environ.get('GT_ROOT','D:/GameTools').replace('\\','/').rstrip('/')+'/polyhaven/'; P=json.load(open(sys.argv[1],encoding='utf-8'))
g=lambda p:json.load(u.urlopen(u.Request('https://api.polyhaven.com/'+p,headers=H),timeout=60)); J=[]
def tex(i):
    f=g('files/'+i)
    for k,v in f.items():
        if k in('Diffuse','nor_gl','arm','AO','Rough','Displacement') and 'jpg' in v.get('4k',{}):
            if k in('AO','Rough') and 'arm' in f: continue
            q=v['4k']['jpg']; J.append((q['url'],f'{R}tex/{i}/{k}.jpg',q.get('md5'),q['size']))
def mod(i):
    F=g('files/'+i); f=F['gltf']; r='2k' if '2k' in f else sorted(f)[0]; q=f[r]['gltf']; J.append((q['url'],f'{R}models/{i}/{i}.gltf',q.get('md5'),q['size']))
    for n,x in q.get('include',{}).items():
        if '..' in n or n.startswith('/'): raise SystemExit('плохой путь '+n)
        J.append((x['url'],f'{R}models/{i}/{n}',x.get('md5'),x['size']))
    # вырез листьев у травы и кустов лежит отдельно от модели
    if '2k' in F.get('Alpha',{}):
        x=F['Alpha']['2k']; x=x.get('png') or x['jpg']; J.append((x['url'],f'{R}models/{i}/textures/{i}_alpha_2k.'+x['url'].rsplit('.',1)[1],x.get('md5'),x['size']))
def sky(i):
    f=g('files/'+i)['hdri']; r='8k' if '8k' in f else '4k'; q=f[r].get('hdr') or f[r]['exr']; J.append((q['url'],f'{R}hdri/{i}.'+q['url'].rsplit('.',1)[1],q.get('md5'),q['size']))
def get(j):
    url,p,m,s=j
    if not urlparse(url).hostname.endswith('polyhaven.org') and not urlparse(url).hostname.endswith('polyhaven.com'): return 'чужой адрес '+url
    if os.path.exists(p) and os.path.getsize(p)==s: return None
    os.makedirs(os.path.dirname(p),exist_ok=True)
    for a in range(4):
        try:
            h=hashlib.md5()
            with u.urlopen(u.Request(url,headers=H),timeout=90) as r,open(p+'.part','wb') as o:
                while b:=r.read(1<<20): o.write(b); h.update(b)
            if m and h.hexdigest()!=m: raise OSError('сумма не сошлась')
            os.replace(p+'.part',p); return None
        except Exception as e: err=e
    return f'{p}: {err}'
with cf.ThreadPoolExecutor(8) as E:
    list(E.map(tex,[x[0] for x in P['t']])); list(E.map(mod,[x[0] for x in P['m']])); list(E.map(sky,[x[0] for x in P['h']]))
    T=sum(j[3] for j in J); print(f'файлов {len(J)}, {T/1e9:.2f} ГБ',flush=True); n=d=0; bad=[]
    for j,e in zip(J,E.map(get,J)):
        n+=1; d+=j[3]
        if e: bad.append(e); print('ОШИБКА',e,flush=True)
        if n%60==0: print(f'{n}/{len(J)}, {d/1e9:.2f} ГБ',flush=True)
print('ГОТОВО, ошибок',len(bad))
