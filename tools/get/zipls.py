# Недокачанный zip: идём по заголовкам файлов подряд, без оглавления. zipls.py архив [папка куда вынуть]
import sys,struct,zlib,os
sys.stdout.reconfigure(encoding='utf-8'); f=open(sys.argv[1],'rb'); N=os.path.getsize(sys.argv[1]); out=sys.argv[2] if len(sys.argv)>2 else None; p=0; k=0; T=0
while p+30<=N:
    f.seek(p); h=f.read(30)
    if h[:4]!=b'PK\x03\x04': print('дальше не файл, место',p); break
    _,v,fl,m,t,d,crc,cs,us,nl,xl=struct.unpack('<IHHHHHIIIHH',h); name=f.read(nl).decode('utf-8' if fl&0x800 else 'cp866'); x=f.read(xl); s=p+30+nl+xl; whole=s+cs<=N; k+=1; T+=us
    print(f'{"ЦЕЛ   " if whole else "ОБРЕЗАН"} {us/2**20:8.1f} МБ  m{m} f{fl:x} {name}')
    if fl&8 and cs==0: print('размер записан после файла, так не прочитать'); break
    if out and whole and us:
        parts=[q for q in name.replace('\\','/').split('/') if q not in('','.')]
        if '..' in parts or ':' in name: print('  пропуск: плохой путь'); p=s+cs; continue
        q=os.path.join(out,*parts); os.makedirs(os.path.dirname(q),exist_ok=True); z=zlib.decompressobj(-15) if m==8 else None; c=0; left=cs
        with open(q,'wb') as o:
            while left>0:
                b=f.read(min(1<<20,left)); left-=len(b); b=z.decompress(b) if z else b; c=zlib.crc32(b,c); o.write(b)
            if z: b=z.flush(); c=zlib.crc32(b,c); o.write(b)
        if c!=crc: print('  СУММА НЕ СОШЛАСЬ',name)
    if not whole: break
    p=s+cs
print('файлов',k,'распакованный объём',T//2**20,'МБ, прочитано',p//2**20,'из',N//2**20,'МБ')
