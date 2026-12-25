"""Числа кольца для game/logo.css после новой съёмки знака: плоскость (.lg .rg i), путь блика (l-path), места искр (.lg s).
python tools/logo/css.py папка   (в папке cam.json от sign.py). Печатает строки, их вставить в logo.css"""
import json, sys, math, random, numpy as np
sys.stdout.reconfigure(encoding='utf8')
J = json.load(open(sys.argv[1] + '/cam.json')); H=.5*100
M=np.array(J['m']); f=J['f']*100; D0=-M[2,3]; s=f/D0; F=np.diag([1,-1,1,1.]); R=F@M@F; tr=R[:3,3]*s; tr[2]+=f; V=5.4; mid=(J['RO']+J['RI'])/2
q=[R[0,0],R[1,0],R[2,0],0,R[0,1],R[1,1],R[2,1],0,R[0,2],R[1,2],R[2,2],0,0,0,0,1]
def P(a,r=mid): p=M@np.array([r*math.cos(a),r*math.sin(a),0,1]); return 50+f*p[0]/-p[2],H/2-f*p[1]/-p[2],D0/-p[2]
n=48; path=' '.join('{:g}% {{ transform: translate({:.2f}em, {:.2f}em) scale({:.2f}); }}'.format(round(i*100/n,3),*P(-2*math.pi*i/n)[:2],P(-2*math.pi*i/n)[2]**2.4*.8) for i in range(n+1))
random.seed(11); S=[]
FR=[.04,.11,.17,.21,.24,.27,.3,.34,.38,.43,.5,.62,.93]
for i,fr in enumerate(FR):
    a=-2*math.pi*fr; x,y,z=P(a); x2,y2,_=P(a-.03); t=math.atan2(y2-y,x2-x); d=t+math.pi+random.uniform(-.9,.9) if i%3 else t+random.uniform(-.6,.6); l=random.uniform(7,17)*z**2
    u,v=math.cos(d)*l,math.sin(d)*l-random.uniform(1,5)*z; S.append(f'.lg s:nth-of-type({i+1}) {{ --x: {x:.1f}em; --y: {y:.1f}em; --u: {u:.1f}em; --v: {v:.1f}em; --a: {math.degrees(math.atan2(v,u)):.0f}deg; --k: {random.uniform(.6,1.15)*z**2:.2f}; animation-delay: calc(var(--t) * {fr}); }}')
print(f'.lg .rg {{ perspective: {f:.2f}em; }}  .lg .rg i {{ left/top: calc(50% - {V*s:.2f}em); width/height: {2*V*s:.2f}em; transform: translate3d({tr[0]:.3f}em, {tr[1]:.3f}em, {tr[2]:.3f}em) matrix3d({", ".join(f"{v:.5f}" for v in q)}); }}')
print('@keyframes l-path { '+path+' }'); print('\n'.join(S))
a, b = P(math.pi, J['RO']), P(0, J['RO']); print('линия, где кольцо уходит за буквы (clip-path у .rg.b и .rg.f):', [round(float(v), 2) for v in a[:2]], [round(float(v), 2) for v in b[:2]])
