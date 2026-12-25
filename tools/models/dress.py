
# общая доводка каждой машины: колёса вровень с аркой, кромки, уплотнители, пороги, стыки, подвеска, трансмиссия, выхлоп
def _tube(g,mat,pts,r,n=6):
  P=[np.array(p,float) for p in pts];Q=[P[0]]
  for p in P[1:]:
    if np.linalg.norm(p-Q[-1])>1e-4:Q.append(p)
  if len(Q)>1:tube(g,mat,[tuple(p) for p in Q],r,n)
for G in list(CFG):
  if G not in BODY:continue
  B=BODY[G];c=CFG[G];R_=c['R'];hb=HUBS[G]
  # колёса
  for a in range(2):
    hx,hz=c['hubs'][a*2];W=c['W'][a];h=[q for q in hb if abs(q[2]-hz)<.05]
    if not h:continue
    ra=h[0][3];hy=h[0][1];X=[]
    for g,mat,m in objs:
      if g[0]!=G:continue
      P=np.zeros(len(m.vertices)*3);m.vertices.foreach_get('co',P);P=P.reshape(-1,3);x,y,z=P[:,0],P[:,2],-P[:,1];d=np.hypot(y-hy,z-hz);k=(d>ra-.012)&(d<ra+.05)&(y>hy+.12)&(x>.4)&(np.abs(z-hz)<.32)
      if k.any():X.append(np.percentile(x[k],85))
    if not X:continue
    out=max(X);t=out-.022-.1432*W-(.085 if G=='X' and a==1 else 0);print(G,'ось',a,'ступица',hx,'край арки %.3f'%out,'внешний край шины %.3f'%(hx+.1432*W),'->%.3f'%t);c['hubs'][a*2][0]=round(t,3);c['hubs'][a*2+1][0]=-round(t,3)
    # кромка арки: идёт по самой наружной детали, поверх расширителей
    if G in 'DT':continue_lip=False
    else:continue_lip=True
    A=np.linspace(-.15,math.pi+.15,46);H=cast([(3,hy+(ra+.007)*math.sin(q),hz+(ra+.007)*math.cos(q)) for q in A],(-1,0,0));seg=[]
    for p in H:
      if np.isnan(p[0]) or p[0]<.35:
        if len(seg)>3 and continue_lip:both(lambda s:_tube(G,'trim',[(s*q[0],q[1],q[2]) for q in seg],.0085,8))
        seg=[]
      else:seg.append(p)
    if len(seg)>3 and continue_lip:both(lambda s:_tube(G,'trim',[(s*q[0],q[1],q[2]) for q in seg],.0085,8))
    # подвеска: рычаг, пружина с амортизатором, привод
    hx=t;ix=hx-.1432*W-.03
    if G not in 'P':
      both(lambda s:(_tube(G,'trim',[(s*.26,R_-.07,hz+.10),(s*ix,R_-.09,hz),(s*.26,R_-.07,hz-.10)],.014,8),_tube(G,'chrome',[(s*(ix-.02),R_-.05,hz+.05),(s*(ix-.10),R_+.30,hz+.05)],.013,8),_tube(G,'brake' and 'accent',[(s*(ix-.035-.065*k/60+.036*math.cos(k*.75)),R_+.02+.26*k/60,hz+.05+.036*math.sin(k*.75)) for k in range(61)],.0065,6)))
      if a==1:both(lambda s:_tube(G,'trim',[(s*.10,R_-.02,hz),(s*ix,R_,hz)],.020,10))
  # уплотнители стёкол
  for ch in SEALS.get(G,[]):
    P=np.array(ch);
    for _ in range(2):P[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4
    L_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    if L_[-1]<.10:continue
    n=max(4,int(L_[-1]/.035));T_=np.linspace(0,L_[-1],n);P=np.c_[[np.interp(T_,L_,P[:,k]) for k in range(3)]].T;_tube(G,'gloss',P,.0075,6)
  # пороги и нижние кромки
  hf_,hr_=c['hubs'][0][1],c['hubs'][2][1];ra0=hb[0][3] if hb else .42
  zs=np.linspace(hf_-ra0-.05,hr_+ra0+.05,18);yb=cast([(.55,-1,z) for z in zs],(0,1,0))[:,1]
  if hb and 'pz' in c and not np.isnan(yb).any() and G not in 'PL':
    y0=float(np.max(yb));patch(G,'trim' if G in 'TKE' else 'carbon',lambda u,v:(4,L(y0+.012,y0+.065,v),L(zs[0],zs[-1],u)),30,3,(-1,0,0),off=.016,thick=.03)
    # днище: труба, коробка, глушитель, усилители
    yf=float(np.min(yb));pz=c['pz'];px=c['pipes'][0];_tube(G,'pipe',[(.06,yf-.012,hf_-.55),(.06,yf-.018,0),(.10,yf-.015,hr_+.45),(px*.8,yf+.03,hr_-.32),(px,min(c['py'],yf+.12),pz+.3)],.028,10)
    box(G,'trim',(-.02,yf-.004,hf_-.55),(.30,.05,.42),.02);box(G,'chrome',(px*.55,yf+.035,hr_-.42),(.46,.11,.20),.04);lathe(G,'trim',[(.0005,-.11),(.09,-.10),(.10,0),(.09,.10),(.0005,.11)],(0,R_-.02,hr_),'x',20)
    both(lambda s:box(G,'trim',(s*.52,yf-.002,(hf_+hr_)/2),(.05,.03,abs(hf_-hr_)*.62),.008))
  # стыки бамперов, крючки, крепёж капота, лючок
  if G in 'MREDGS':
    for z,sg in((hf_+ra0+.07,1),(hr_-ra0-.07,-1)):
      y=[p for p in (.36,.46,.56,.64,.70)];h=cast([(4,q,z) for q in y],(-1,0,0));
      if not np.isnan(h).any():both(lambda s:_tube(G,'gap',[(s*(p[0]+.0005),p[1],p[2]) for p in h],.0035,6))
  if G in 'MRGDSEK':
    for z in(hf_+.52,):
      p=cast([(.46,4,z)],(0,-1,0))[0]
      if not np.isnan(p[0]):both(lambda s:(lathe(G,'chrome',[(.024,-.002),(.024,.006),(.016,.009),(.010,.022),(.0005,.023)],(0,0,0),'x',18) if False else box(G,'chrome',(s*.46,p[1]+.006,z),(.05,.008,.022),.003),box(G,'gap',(s*.46,p[1]+.009,z),(.030,.006,.008),.001)))
  p=cast([(.52,.30,5)],(0,0,-1))[0]
  if not np.isnan(p[0]) and G in 'MGDSE':_tube(G,'accent',[(.52,.30,p[2]-.03),(.52,.30,p[2]+.035),(.52,.262,p[2]+.05),(.52,.245,p[2]+.03),(.52,.262,p[2]+.012)],.0085,8)
