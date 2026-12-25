"""Собирает новый logo.css и кусок #load в index.html из нынешних файлов игры и чисел съёмки. python web.py папка_игры_game папка_вывода"""
import re,sys,json,math,random,numpy as np
G,O=sys.argv[1],sys.argv[2]; rd=lambda f:open(f,encoding='utf8',newline='').read()
J=json.load(open('sg2/cam.json')); P_=json.load(open('pts_wide.json')); PL=dict(re.findall(r'^\s+(load_\w+): (.*)$',open('load.txt',encoding='utf8').read(),re.M)); PL={k:v.replace('left ','left: ').replace(' top ','; top: ').replace(' width ','; width: ').replace(' height ','; height: ').strip() for k,v in PL.items()}
A=J['H']/J['W']; HH=A*100; M=np.array(J['m']); f=J['f']*100; D0=-M[2,3]; s=f/D0; F=np.diag([1,-1,1,1.]); R=F@M@F; tr=R[:3,3]*s; tr[2]+=f; V=5.6; mid=(J['RO']+J['RI'])/2; q=[R[0,0],R[1,0],R[2,0],0,R[0,1],R[1,1],R[2,1],0,R[0,2],R[1,2],R[2,2],0,0,0,0,1]
def P(a,r=mid): p=M@np.array([r*math.cos(a),r*math.sin(a),0,1]); return 50+f*p[0]/-p[2],HH/2-f*p[1]/-p[2],D0/-p[2]
n=48; path=' '.join('{:g}% {{ transform: translate({:.2f}em, {:.2f}em) scale({:.2f}); }}'.format(round(i*100/n,3),*P(-2*math.pi*i/n)[:2],P(-2*math.pi*i/n)[2]**2.4*.72) for i in range(n+1))
random.seed(5); S=[]
for i,fr in enumerate((.05,.13,.19,.24,.28,.33,.39,.46,.95)):
    a=-2*math.pi*fr; x,y,z=P(a); x2,y2,_=P(a-.03); t=math.atan2(y2-y,x2-x); d=t+math.pi+random.uniform(-.9,.9) if i%3 else t+random.uniform(-.6,.6); l=random.uniform(6,14)*z**2; u,v=math.cos(d)*l,math.sin(d)*l-random.uniform(1,4)*z; S.append(f'.lg s:nth-of-type({i+1}) {{ --x: {x:.1f}em; --y: {y:.1f}em; --u: {u:.1f}em; --v: {v:.1f}em; --a: {math.degrees(math.atan2(v,u)):.0f}deg; --k: {random.uniform(.55,1.0)*z**2:.2f}; animation-delay: calc(var(--t) * {fr}); }}')
a,b=P(math.pi,J['RO']),P(0,J['RO']); yl,yr=round(a[1]+.3,1),round(b[1]+.1,1); print('левый край кольца',a[:2],'правый',b[:2],'делим',yl,yr)
c=rd(G+'/logo.css')
i=c.index('/* ---------- знак. Размер'); j=c.index('.lg .rg u {'); hs=V*s
c=c[:i]+f'''/* ---------- знак FIRELAP RACING. Размер задаёт --w, внутри 1em это 1 % его ширины, высота {HH:g}em */
.lg {{ --w: 74rem; --t: 3.6s; position: relative; display: block; flex: none; width: var(--w); height: calc(var(--w) * {A:g}); font-size: calc(var(--w) / 100); line-height: 0; pointer-events: none; }}
.lg i, .lg u, .lg s {{ position: absolute; display: block; text-decoration: none; }}
.lg > i {{ inset: 0; background: center / 100% 100% no-repeat; }}
/* кольцо одно, но дальняя сторона лежит под буквами, а ближняя над ними. Поэтому оно показано через четыре окна: r1 r2 под буквами, r3 r4 поверх.
   Прямые окна видеокарте ничего не стоят, а косой обрез (clip-path, mask) рисовался бы лишним проходом на каждый кадр загрузки */
.lg .rg {{ inset: auto; left: calc(var(--x) * 1em); top: calc(var(--y) * 1em); width: 60em; height: calc(var(--h) * 1em); overflow: hidden; background: url(assets/logo_ring.webp) calc(var(--x) * -1em) calc(var(--y) * -1em) / 100em {HH:g}em no-repeat; perspective: {f:.2f}em; perspective-origin: calc((50 - var(--x)) * 1em) calc(({HH/2:g} - var(--y)) * 1em); }}
.lg .r1 {{ --x: -10; --y: -10; --h: {yl+10:g}; }}
.lg .r2 {{ --x: 50; --y: -10; --h: {yr+10:g}; }}
.lg .r3 {{ --x: -10; --y: {yl:g}; --h: 26; }}
.lg .r4 {{ --x: 50; --y: {yr:g}; --h: 36; }}
.lg .rg i {{ left: calc((50 - var(--x)) * 1em - {hs:.2f}em); top: calc(({HH/2:g} - var(--y)) * 1em - {hs:.2f}em); width: {2*hs:.2f}em; height: {2*hs:.2f}em; transform: translate3d({tr[0]:.3f}em, {tr[1]:.3f}em, {tr[2]:.3f}em) matrix3d({", ".join(f"{v:.5f}" for v in q)}); }}
'''+c[j:]
i=c.index('/* последняя буква подмигивает'); j=c.index('/* блик на голове огня */')
c=c[:i]+'''/* слово FIRE горит: поверх него дышит жар, неровно, как пламя */
.lg .on.z { inset: 0 auto auto 0; width: 66em; height: '''+f'{HH:g}'+'''em; background-image: url(assets/logo_z.webp); animation: l-heat 2.9s linear infinite; }
@keyframes l-hum { 0%, 100% { opacity: 1; } 18% { opacity: 0.95; } 31% { opacity: 1; } 60% { opacity: 1; } 61% { opacity: 0.9; } 62% { opacity: 1; } 83% { opacity: 0.96; } }
@keyframes l-heat { 0%, 100% { opacity: 0.35; } 9% { opacity: 0.8; } 15% { opacity: 0.55; } 26% { opacity: 1; } 34% { opacity: 0.5; } 41% { opacity: 0.72; } 52% { opacity: 0.28; } 63% { opacity: 0.9; } 70% { opacity: 0.6; } 82% { opacity: 0.95; } 91% { opacity: 0.45; } }
'''+c[j:]
c=re.sub(r'@keyframes l-path \{[^\n]*\n','@keyframes l-path { '+path.replace('\\','')+' }\n',c)
c=re.sub(r'(\.lg s:nth-of-type\(\d+\)[^\n]*\n)+','\n'.join(S)+'\n',c); c=c.replace('.lg.m :is(.of, s) { display: none; }','.lg.m :is(.of, .z, s) { display: none; }')
# ---------- экран загрузки
i=c.index('/* ---------- экран загрузки: улица'); j=c.index('/* дождь: две глубины'); cx,cy=P_['ringc'][0]*100,P_['ringc'][1]*100; rx=(P_['ring'][0][0]-P_['ring'][24][0])*50; ry=(P_['ringc'][1]-P_['ring'][12][1])*100; gr=P_['ground']*100; k=mid/V; sx,sy=rx/k,ry/k; kx,ky=P_['core'][0]*100,P_['core'][1]*100
c=c[:i]+f'''/* ---------- экран загрузки: обложка игры, разложенная на слои (tools/logo/load.py). Машины несутся на зрителя, позади горит круг, между ними бьётся заряд */
#load {{ position: fixed; inset: 0; z-index: 50; overflow: hidden; display: block; padding: 0; background: #150a2e; color: #fff; transition: opacity 0.4s; contain: strict; }}
#load i, #load b, #load u {{ position: absolute; display: block; }}
#load .sc {{ --u: max(1vw, 1.7778vh); position: absolute; left: 50%; bottom: 0; width: calc(var(--u) * 100); height: calc(var(--u) * 56.25); margin-left: calc(var(--u) * -50); animation: l-in 0.5s 0.1s ease-out backwards; }}
@keyframes l-in {{ from {{ opacity: 0; }} to {{ opacity: 1; }} }}
#load .sc > i {{ inset: 0; background-size: 100% 100%; transform-origin: {cx:.1f}% {cy+6:.1f}%; will-change: transform; }}
#load .bg {{ background-image: url(assets/load_bg.webp); animation: l-bg 26s ease-in-out infinite alternate; }}
@keyframes l-bg {{ from {{ transform: scale(1); }} to {{ transform: scale(1.07); }} }}
/* огонь кольца: три кадра пламени сменяют друг друга и чуть растут, ниже дороги его не видно */
#load .fr b {{ {PL['load_fa']}; background: center / 100% 100% no-repeat; opacity: 0; animation: l-fr 0.78s linear infinite; will-change: transform, opacity; transform-origin: 50% 0; }}
#load .fr b:nth-child(1) {{ background-image: url(assets/load_fa.webp); }}
#load .fr b:nth-child(2) {{ background-image: url(assets/load_fb.webp); animation-delay: -0.26s; }}
#load .fr b:nth-child(3) {{ background-image: url(assets/load_fc.webp); animation-delay: -0.52s; }}
@keyframes l-fr {{ 0% {{ opacity: 0.08; transform: scale(1); }} 33% {{ opacity: 0.95; }} 66% {{ opacity: 0.4; }} 100% {{ opacity: 0.08; transform: scale(1.03); }} }}
/* по кольцу бежит голова огня: круг за кругом */
#load .cm {{ inset: 0 0 auto; height: {gr:.2f}%; overflow: hidden; }}
#load .cm u {{ left: {cx-sx:.2f}%; top: {(cy-sy)/gr*100:.2f}%; width: {2*sx:.2f}%; height: {2*sy/gr*100:.2f}%; background: url(assets/logo_run.webp) center / 100% 100% no-repeat; opacity: 0.85; animation: l-run 2.2s linear infinite reverse; will-change: transform; }}
/* огни улицы летят мимо */
#load .fly b {{ left: {cx:.1f}%; top: {cy+8:.1f}%; width: 34%; height: 0.5%; margin-top: -0.2%; border-radius: 9rem; background: linear-gradient(90deg, transparent, var(--c) 60%, #fff); transform-origin: 0 50%; opacity: 0; animation: l-fly 1.05s cubic-bezier(0.6, 0, 1, 1) var(--d) infinite; will-change: transform, opacity; }}
@keyframes l-fly {{ 0% {{ opacity: 0; transform: rotate(var(--a)) translateX(26%) scaleX(0.05); }} 40% {{ opacity: 0.75; }} 100% {{ opacity: 0; transform: rotate(var(--a)) translateX(150%) scaleX(1.5) scaleY(3); }} }}
/* машины: каждая держит свою линию и чуть рвётся вперёд */
#load .ml {{ animation: l-ml 5.2s ease-in-out infinite alternate; }}
#load .mr {{ animation: l-mr 6.1s ease-in-out infinite alternate; }}
#load .ml > b:first-child {{ {PL['load_l']}; background: url(assets/load_l.webp) center / 100% 100%; }}
#load .mr > b:first-child {{ {PL['load_r']}; background: url(assets/load_r.webp) center / 100% 100%; }}
@keyframes l-ml {{ from {{ transform: scale(1) translate(0.5%, 0); }} 45% {{ transform: scale(1.022) translate(-0.1%, 0.1%); }} to {{ transform: scale(1.045) translate(-0.7%, 0.3%); }} }}
@keyframes l-mr {{ from {{ transform: scale(1.035) translate(0.4%, 0.2%); }} 55% {{ transform: scale(1.01) translate(0, 0); }} to {{ transform: scale(1.03) translate(-0.5%, 0.1%); }} }}
/* фары */
#load .lf {{ width: 22%; height: 39%; margin: -19.5% -11%; margin-top: -11%; background: radial-gradient(closest-side, #fff 0, rgba(214, 226, 255, 0.85) 5%, rgba(170, 190, 255, 0.3) 16%, rgba(130, 140, 255, 0.1) 45%, transparent), radial-gradient(50% 1.3% at 50% 50%, rgba(235, 240, 255, 0.95), rgba(150, 170, 255, 0.35) 45%, transparent), radial-gradient(0.9% 34% at 50% 50%, rgba(235, 240, 255, 0.7), transparent); animation: l-lf 2.4s ease-in-out infinite; will-change: opacity; }}
@keyframes l-lf {{ 0%, 100% {{ opacity: 0.7; }} 40% {{ opacity: 1; }} 62% {{ opacity: 0.82; }} }}
/* заряд: хвост дышит, молнии бьют рвано */
#load .tl {{ {PL['load_tail']}; background: url(assets/load_tail.webp) center / 100% 100% no-repeat; animation: l-tl 0.9s ease-in-out infinite; will-change: transform, opacity; }}
@keyframes l-tl {{ 0%, 100% {{ opacity: 0.8; transform: scale(1); }} 50% {{ opacity: 1; transform: scale(1.05); }} }}
#load .zp {{ {PL['load_zap']}; background: url(assets/load_zap.webp) center / 100% 100% no-repeat; transform-origin: {{ZO}}; animation: l-zp 1.7s steps(1) infinite; will-change: transform, opacity; }}
#load .zp.b {{ animation: l-zq 1.7s steps(1) infinite; }}
@keyframes l-zp {{ 0%, 100% {{ opacity: 1; }} 9% {{ opacity: 0.35; }} 12% {{ opacity: 1; }} 31% {{ opacity: 0; }} 47% {{ opacity: 0.9; }} 52% {{ opacity: 0.4; }} 56% {{ opacity: 1; }} 71% {{ opacity: 0; }} 86% {{ opacity: 0.8; }} }}
@keyframes l-zq {{ 0%, 100% {{ opacity: 0; transform: scale(-0.92, 1.05) rotate(14deg); }} 9% {{ opacity: 0.8; }} 12% {{ opacity: 0; }} 31% {{ opacity: 1; transform: scale(-0.92, 1.05) rotate(14deg); }} 47% {{ opacity: 0.3; }} 56% {{ opacity: 0; }} 71% {{ opacity: 1; transform: scale(1.06, -0.9) rotate(-8deg); }} 86% {{ opacity: 0.2; transform: scale(1.06, -0.9) rotate(-8deg); }} }}
'''+c[j:]
z=[float(v) for v in re.findall(r'([\d.]+)%',PL['load_zap'])]; c=c.replace('{ZO}',f'{(kx-z[0])/z[2]*100:.1f}% {(ky-z[1])/z[3]*100:.1f}%')
c=re.sub(r'#load \.rn\.a u \{[^\n]*\n','',c); c=c.replace('--s: 44rem; --v: 0.86s; opacity: 0.62;','--s: 38rem; --v: 0.7s; opacity: 0.55;')
c=re.sub(r'(#load \.vg \{ inset: 0; background: url\(assets/load_drops\.webp\) center / cover no-repeat,)[^\n]*',r'\1 linear-gradient(0deg, rgba(21, 10, 46, 0.95) 0, rgba(21, 10, 46, 0.6) 9rem, transparent 21rem), radial-gradient(130% 130% at 50% 55%, transparent 55%, rgba(21, 8, 56, 0.7)); }',c)
c=c.replace('#load .lg { position: absolute; left: 50%; top: 2.4rem;','#load .lg { position: absolute; left: 50%; top: 0.6rem;').replace('#ttl .lg { position: absolute; left: 50%; top: 2.4rem;','#ttl .lg { position: absolute; left: 50%; top: 0.6rem;')
c=re.sub(r'#load \.lg::before \{[^\n]*',"#load .lg::before { content: ''; position: absolute; inset: -8% -4% -4%; background: radial-gradient(closest-side, rgba(26, 8, 70, 0.86), rgba(26, 8, 70, 0.5) 55%, transparent); }",c)
c=c.replace('#cut .lg { --w: 52rem;','#cut .lg { --w: 62rem;').replace('#xlogo.x-logo { display: block; width: 18rem; height: 5rem; }','#xlogo.x-logo { display: block; width: 24rem; height: 5rem; }').replace('#xlogo .lg { --w: 20rem; --t: 5.2s; position: absolute; left: -1.6rem; top: -2.6rem; }','#xlogo .lg { --w: 25rem; --t: 5.2s; position: absolute; left: -2.6rem; top: -2.6rem; }')
c=c.replace("  .lg .rg u { transform: rotate(62deg); }","  .lg .rg u { transform: rotate(62deg); }\n  #load .fr b:nth-child(1), #load .zp.a { opacity: 1; }").replace(".rn, .rd, .fx, .fg, .n0, .hd s)",".rn, .rd, .fly, .cm, .zp.b, .fr b:nth-child(n + 2), .hd s)").replace("#load :is(.tl, .ng) { opacity: 0.7; }","")
c=re.sub(r'  \.lg \.fl\.f \{ transform: translate\([^\n]*','  .lg .fl.f { transform: translate(%.2fem, %.2fem) scale(1.1); }'%P(-math.radians(62))[:2],c)
c=c.replace('Знак «Полный круг», экран','Знак FIRELAP RACING, экран')
open(O+'/logo.css','w',encoding='utf8',newline='').write(c)
h=rd(G+'/index.html'); i=h.index('<div id="load"'); j=h.index('<script>(()=>{const $=i=>',i); lp=lambda p:f'left:{p[0]*100:.2f}%;top:{p[1]*100:.2f}%'
FL=[(12,.0,'#ff2ad0'),(-14,-.35,'#19d3ff'),(168,-.6,'#ff8a1a'),(196,-.15,'#ff2ad0'),(28,-.8,'#8a3cff'),(-172,-.95,'#ffb02a'),(-34,-.5,'#ff5a1a')]
h=h[:i]+'<div id="load"><div class="sc"><i class="bg"></i><i class="fr"><b></b><b></b><b></b></i><i class="cm"><u></u></i><i class="fly">'+''.join(f'<b style="--a:{a}deg;--d:{d}s;--c:{c_}"></b>' for a,d,c_ in FL)+'</i><i class="mr"><b></b>'+''.join(f'<b class="lf" style="{lp(p)};animation-delay:{d}s"></b>' for p,d in zip(P_['lampsB'],(0,-.3)))+'</i><b class="tl"></b><b class="zp a"></b><b class="zp b"></b><i class="ml"><b></b>'+''.join(f'<b class="lf" style="{lp(p)};animation-delay:{d}s"></b>' for p,d in zip(P_['lampsA'],(-1.1,-1.4)))+'</i></div>\n<div class="rn b"><u></u></div><b class="rd" style="--x:9%;--k:1;--v:9s;--d:.6s"></b><b class="rd" style="--x:95%;--k:1.1;--v:14s;--d:4.4s"></b><i class="vg"></i><div class="lg"></div>'+h[h.index('<p id="tip">',i):j]+h[j:]
i=h.index('window.__lg='); j=h.index('\n',i); h=h[:i]+re.sub(r'"<s></s>"\.repeat\(\d+\)','"<s></s>".repeat(9)',h[i:j])+h[j:]
i=h.find('/* огни и пламя:'); j=h.index('q(".hd").innerHTML',i); h=h[:i]+h[j:]
h=h.replace('href="assets/load_city.webp"','href="assets/load_bg.webp"').replace('<title>Полный круг</title>','<title>FIRELAP RACING</title>').replace('aria-label="Полный круг"','aria-label="FIRELAP RACING"')
open(O+'/index.html','w',encoding='utf8',newline='').write(h); print('готово')
