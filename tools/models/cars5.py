exec(open('lab.py').read())
def body(gn,mat,rows,K=20,cap=True,open_=None,ang=50):
  """обтекаемое тело: z, cx, cy, полуширина, полувысота, степень"""
  from scipy.interpolate import PchipInterpolator as PI
  a=np.array(rows,float)[::-1];zz=np.linspace(a[0,0],a[-1,0],46);C=[PI(a[:,0],a[:,k])(zz) for k in range(1,6)];V=[];Q=2*K
  for i,z in enumerate(zz):
    for j in range(Q):
      t=2*math.pi*j/Q;c,s=math.cos(t),math.sin(t);e=2/C[4][i];V.append((C[0][i]+C[2][i]*abs(c)**e*np.sign(c),C[1][i]+C[3][i]*abs(s)**e*np.sign(s),z))
  n=len(zz);F=[(i*Q+j,i*Q+(j+1)%Q,(i+1)*Q+(j+1)%Q,(i+1)*Q+j) for i in range(n-1) for j in range(Q)]
  if open_:F=[f for f in F if not open_(np.mean([V[k] for k in f],0))]
  if cap:F+=[tuple(range(Q))[::-1],tuple(range((n-1)*Q,n*Q))]
  return mk(gn,mat,V,F,0,ang=ang)
AF=[(0,0),(.015,.028),(.05,.056),(.13,.088),(.25,.104),(.40,.104),(.58,.086),(.78,.052),(.94,.018),(1,.002),(.94,.004),(.78,.020),(.58,.030),(.40,.030),(.25,.014),(.13,-.010),(.05,-.018),(.015,-.014)]
def wing(g,mat,rows,n=33,th=1.,cap=True,mir=False):
  """крыло с переменным профилем: x, y, z передней кромки, хорда, угол"""
  from scipy.interpolate import PchipInterpolator as PI
  a=np.array(rows,float);xs=np.linspace(a[0,0],a[-1,0],n);C=[PI(a[:,0],a[:,k])(xs) for k in range(1,5)];V=[];m=len(AF)
  for i,x in enumerate(xs):
    y,z,c,q=[C[k][i] for k in range(4)]
    for u,v in AF:V.append((x,y+v*c*th*math.cos(q)+u*c*math.sin(q),z-u*c*math.cos(q)+v*c*th*math.sin(q)))
  F=[(k*m+j,(k+1)*m+j,(k+1)*m+(j+1)%m,k*m+(j+1)%m) for k in range(n-1) for j in range(m)]
  if cap:F+=[tuple(range(m)),tuple(range(n*m-1,(n-1)*m-1,-1))]
  mk(g,mat,V,F,0,ang=40)
  if mir:mk(g,mat,np.array(V)*[-1,1,1],F,0,ang=40)
sym=lambda R:[(-x,y,z,c,q) for x,y,z,c,q in R[::-1] if x>0]+list(R)

def fins(g,xs,z0,z1,lo=.105,mat='carbon'):
  """рёбра диффузора: верх точно по днищу, низ ровный"""
  Z=np.linspace(z0,z1,9)
  for x in xs:
    t=[float(np.nan_to_num(cast([(x,-1,z)],(0,1,0))[0,1],nan=np.nan)) for z in Z];t=np.array(t);k=~np.isnan(t)
    if k.sum()<3:continue
    t=np.interp(Z,Z[k][::-1],t[k][::-1])+.02;ext(g,mat,[(z,y) for z,y in zip(Z,t)]+[(z1-.05,lo+.10),(z1-.02,lo+.02),(z0-.35*(z0-z1),lo)],x-.0055,x+.0055,'x',.0015)
def rim_(gn,hz,ra,mat='paint1',w=.06,o=.05,dy=0):flare(gn,mat,hz,R_+dy,ra,w,o,-.10,math.pi+.10)
def lampbar(gn,x0,x1,y0,y1,dz=.006,mat='head',nu=12,nv=4,zs=1,k=0):patch(gn,mat,lambda u,v:(L(x0,x1,u),L(y0,y1,v)+k*u,4*zs),nu,nv,(0,0,-zs),off=dz,thick=.012)

surfz=lambda x,y,sg=1:float(np.nan_to_num(cast([(x,y,5*sg)],(0,0,-sg))[0,2],nan=2.2*sg))
surfy=lambda x,z:float(np.nan_to_num(cast([(x,4,z)],(0,-1,0))[0,1],nan=.7))
def flatlouvre(g,x0,x1,z0,dz,n,th=.05):
  for k in range(n):patch(g,'gap',lambda u,v,k=k:(L(x0,x1,u),5,z0-k*dz-th*v),14,2,(0,-1,0),off=.004,thick=.006,mir=x0>0)
# ================= A: клин с двенадцатью цилиндрами
G='A';hf,hr,R_=1.42,-1.30,.35
rows=[(2.36,.22,.60,.66,.30,.40,.52,.01),(2.24,.13,.84,.92,.36,.46,.70,.02),(1.85,.11,.92,.99,.46,.68,.86,.02),(1.42,.11,.93,1.01,.54,.80,.91,.0),(1.0,.11,.92,.965,.55,.79,.86,.02),(.35,.11,.93,.95,.50,.79,.83,.03),(-.35,.11,.95,1.00,.54,.84,.86,.03),(-.85,.12,.95,1.045,.62,.89,.90,.03),(-1.30,.13,.95,1.06,.66,.905,.91,.03),(-1.80,.18,.93,1.04,.66,.885,.88,.02),(-2.16,.26,.90,1.0,.62,.84,.84,.01),(-2.26,.34,.86,.96,.60,.80,.80,.01)]
B=loft(G,rows,dict(w0=1.26,w1=.12,r1=-.62,r0=-1.60,yr=lambda z:1.135-.06*max(0,-z-.1),wr=.48,bp=[-.52],norw=1),hubs=[(.92,R_,hf,.395,.60),(.93,R_,hr,.415,.66)],crease=.92,edge=.85)
# нос: сплошная световая линия, под ней три прорези
patch(G,'head',lambda u,v:(L(-.70,.70,u),.452+.012*v+.03*abs(2*u-1),4),64,2,(0,0,-1),off=.034,thick=.012,mir=False)
for k in range(4):patch(G,'head',lambda u,v,k=k:(L(.50+k*.055,.53+k*.055,u),.40+.032*v+.012*k,4),2,3,(0,0,-1),off=.008,thick=.01)
patch('AF','gloss',lambda u,v:(L(-.80,.80,u),L(.17,.36,v),4),44,7,(0,0,-1),off=.004,thick=.02,mir=False)
both(lambda s:(patch('AF','gap',lambda u,v:(s*L(.36,.78,u)-s*.05*(1-v),L(.20,.34,v),4),16,6,(0,0,-1),off=.010,thick=.006,mir=False),[patch('AF','trim',lambda u,v,k=k:(s*L(.37,.77,u)-s*.03,.225+k*.036+.006*v,4),14,1,(0,0,-1),off=.018,thick=.004,mir=False) for k in range(3)],patch('AF','paint1',lambda u,v:(s*L(.28,.335,u)+s*.05*v,L(.15,.375,v),4),3,8,(0,0,-1),off=.030,thick=.04,mir=False)))
patch('AF','gap',lambda u,v:(L(-.24,.24,u),L(.20,.32,v),4),14,5,(0,0,-1),off=.010,thick=.006,mir=False)
ext('AF','carbon',[(2.50,.105),(2.52,.088),(1.95,.082),(1.95,.112)],-.95,.95,'x',.004);both(lambda s:(ext('AF','carbon',[(2.48,.10),(2.34,.27),(2.06,.30),(2.0,.09)],s*.945,s*.955,'x',.002),ext('AF','carbon',[(2.42,.10),(2.36,.20),(2.12,.20),(2.10,.09)],s*.46,s*.468,'x',.002)))
# капот: два канала и ребро
both(lambda s:patch(G,'gloss',lambda u,v:(s*L(.22+.10*v,.52+.06*v,u),5,L(1.72,1.30,v)),12,12,(0,-1,0),off=.003,thick=.012,mir=False));both(lambda s:[patch(G,'gap',lambda u,v,k=k:(s*L(.27+.018*k,.52,u),5,1.64-k*.08-.04*v),10,2,(0,-1,0),off=.007,thick=.005,mir=False) for k in range(4)])
# борта: лезвие и воздухозаборник за дверью
both(lambda s:(patch(G,'gap',lambda u,v:(s*5,L(.36,.70,v),L(-.56,-.84,u)-.12*v),10,10,(-s,0,0),off=.004,thick=.010,mir=False),[patch(G,'trim',lambda u,v,k=k:(s*5,.42+k*.075+.010*v,L(-.58,-.90,u)),10,1,(-s,0,0),off=.012,thick=.006,mir=False) for k in range(4)],ext(G,'carbon',[(-.30,.30),(-.52,.74),(-.60,.77),(-.86,.78),(-.80,.72),(-.62,.70),(-.42,.30)],s*1.012,s*1.030,'x',.003)))
patch(G,'carbon',lambda u,v:(5,L(.125,.26,v)+.05*max(0,.5-u),L(.92,-.80,u)),30,5,(-1,0,0),off=.012,thick=.02)
# корма: решётка во всю ширину, шестиугольные трубы по центру
patch(G,'gloss',lambda u,v:(L(-.90,.90,u),L(.50,.76,v),-5),48,8,(0,0,1),off=.002,thick=.03,mir=False);patch(G,'gap',lambda u,v:(L(-.84,.84,u),L(.52,.70,v),-5),44,6,(0,0,1),off=.008,thick=.006,mir=False)
for k in range(5):patch(G,'trim',lambda u,v,k=k:(L(-.83,.83,u),.535+k*.036+.007*v,-5),44,1,(0,0,1),off=.018,thick=.005,mir=False)
both(lambda s:[patch(G,'brake',lambda u,v,k=k:(s*(L(.50,.88,u)-.02*k),.720-k*.030+.013*v+.01*u,-5),16,1,(0,0,1),off=.022,thick=.006,mir=False) for k in range(3)])
zr=surfz(0,.46,-1);
def hexp(x,y,r):
  H=[(x+r*math.cos(q),y+r*math.sin(q)) for q in np.linspace(0,2*math.pi,7)[:-1]];H2=[(x+r*.86*math.cos(q),y+r*.86*math.sin(q)) for q in np.linspace(0,2*math.pi,7)[:-1]];V=[(a,b,zr+.10) for a,b in H]+[(a,b,zr-.09) for a,b in H]+[(a,b,zr-.09) for a,b in H2]+[(a,b,zr+.06) for a,b in H2];F=[(i+6*j,(i+1)%6+6*j,(i+1)%6+6*(j+1),i+6*(j+1)) for j in range(3) for i in range(6)];mk(G,'pipe',V,F,.004,2,ang=25);mk(G,'gap',[(a,b,zr+.05) for a,b in H2],[tuple(range(6))],0)
patch('AR','carbon',lambda u,v:(L(-.90,.90,u),L(.22,.48,v),-5),44,8,(0,0,1),off=.012,thick=.03,mir=False);both(lambda s:hexp(s*.085,.43,.074))
fins('AR',(-.74,-.50,-.26,.26,.50,.74),-1.80,-2.22,.10)
flatlouvre(G,-.34,.34,-.98,.115,6,.06)
wing('AR','carbon',sym([(0,1.10,-1.98,.30,.14),(.60,1.12,-1.98,.30,.14),(1.0,1.06,-2.02,.27,.20)]),n=37);both(lambda s:(ext('AR','carbon',[(-1.74,.86),(-1.90,1.06),(-2.12,1.15),(-2.18,1.13),(-2.06,1.00),(-1.92,.84)],s*.52,s*.534,'x',.003),ext('AR','paint1',[(-1.98,1.0),(-1.96,1.10),(-2.32,1.18),(-2.36,1.04)],s*.995,s*1.005,'x',.003)))
seam(G,[(5,.76,.92),(5,.46,.96),(5,.27,.80),(5,.27,-.30),(5,.46,-.46),(5,.80,-.42)],(-1,0,0));seam(G,[(-.44,5,2.02),(-.78,5,1.30),(.78,5,1.30),(.44,5,2.02)],(0,-1,0),mir=False);handle(G,-.22,.70,'gloss',.14);mirror_(G,.88,.86,.70,'carbon',.95)
cabin(G,.70,.24,(.34,-.34),.72,.76,roll=True)
CFG[G]=dict(hubs=[[.92,hf],[-.92,hf],[.93,hr],[-.93,hr]],R=R_,W=[1.0,1.34],pipes=[.085,-.085],py=.43,pz=zr-.10,pw=1.25,drv=[.34,.19,-.10],eye=[.34,.86,.10],H=1.14,L=[2.50,-2.44],wd=1.03,lie=1)
# ================= W: двухцветный гиперкар, шестнадцать цилиндров
G='W';hf,hr,R_=1.40,-1.32,.375
rows=[(2.30,.26,.62,.66,.44,.60,.56,.03),(2.20,.17,.84,.90,.46,.68,.72,.05),(1.85,.13,.92,.99,.50,.77,.82,.07),(1.40,.13,.94,1.02,.56,.875,.88,.05),(1.0,.13,.94,.985,.58,.87,.85,.06),(.3,.13,.94,.965,.58,.87,.84,.04),(-.4,.13,.95,.99,.60,.90,.85,.035),(-.95,.14,.95,1.035,.62,.935,.86,.05),(-1.32,.15,.95,1.045,.64,.945,.86,.06),(-1.85,.20,.92,1.01,.62,.90,.82,.06),(-2.18,.30,.84,.93,.58,.80,.74,.04),(-2.28,.36,.78,.86,.56,.74,.68,.02)]
B=loft(G,rows,dict(w0=1.10,w1=.22,r1=-.50,r0=-1.95,yr=lambda z:1.20-.09*max(0,-z-.2)**1.5,wr=.50,bp=[-.44],norw=1),hubs=[(.92,R_,hf,.42,.60),(.93,R_,hr,.43,.64)],crease=.45,edge=.5)
# нижняя половина второго цвета: волна вдоль борта
for sg in(1,-1):patch(G,'paint2',lambda u,v,sg=sg:(sg*5,L(.16,.40+.16*math.sin(u*math.pi)**2,v),L(.90,-.82,u)),44,12,(-sg,0,0),off=.006,thick=.012,mir=False)
patch(G,'chrome',lambda u,v:(5,.40+.16*math.sin(u*math.pi)**2+.014*v,L(.92,-.84,u)),44,1,(-1,0,0),off=.012,thick=.012)
patch('WF','gloss',lambda u,v:(L(-.62,.62,u)*(1-.16*(1-v)),L(.22,.50,v),4),40,10,(0,0,-1),off=.006,thick=.02,mir=False)
for k in range(21):patch('WF','chrome',lambda u,v,k=k:((-.56+k*.056)*(1-.16*(1-v))+.010*u,L(.235,.485,v),4),1,8,(0,0,-1),off=.018,thick=.010,mir=False)
P=[(-.52,.215),(.52,.215),(.63,.505),(-.63,.505)];pp=[(L(P[k][0],P[(k+1)%4][0],t),L(P[k][1],P[(k+1)%4][1],t)) for k in range(4) for t in np.linspace(0,1,12)[:-1]];tube('WF','chrome',[(x,y,surfz(x,y)+.014) for x,y in pp],.013,8,closed=True)
for k in range(3):
  def lam(s,k=k):
    x=.66+k*.105;y=.625+k*.018;z=surfz(s*x,y)-.03;lathe(G,'chrome',[(.050,z-.02),(.052,z+.022),(.044,z+.030),(.038,z+.022)],(s*x,y,0),'z',28);lathe(G,'head',[(.040,z+.016),(.022,z+.030),(.0005,z+.034)],(s*x,y,0),'z',22)
  both(lam)
both(lambda s:(patch('WF','gap',lambda u,v:(s*L(.72,.90,u),L(.24,.42,v),4),8,8,(0,0,-1),off=.008,thick=.006,mir=False),[patch('WF','trim',lambda u,v,k=k:(s*L(.725,.895,u),.265+k*.045+.007*v,4),8,1,(0,0,-1),off=.016,thick=.004,mir=False) for k in range(4)]))
ext('WF','carbon',[(2.42,.135),(2.44,.118),(1.9,.112),(1.9,.14)],-.92,.92,'x',.005)
both(lambda s:(patch(G,'gap',lambda u,v:(s*5,L(.50,.80,v),L(-.55,-.80,u)-.06*v),9,9,(-s,0,0),off=.004,thick=.010,mir=False),tube(G,'chrome',[(s*(float(np.nan_to_num(cast([(4,q,z)],(-1,0,0))[0,0],nan=.98))+.010),q,z) for q,z in((.49,-.53),(.62,-.56),(.81,-.60),(.81,-.86),(.62,-.82),(.49,-.78))],.009,8,closed=True)))
ext(G,'chrome',[(1.05,surfy(0,1.05)-.02),(1.6,surfy(0,1.6)+.010),(2.12,surfy(0,2.12)+.006),(2.12,surfy(0,2.12)-.02),(1.6,surfy(0,1.6)-.02)],-.008,.008,'x',.002)
ext(G,'chrome',[(-.52,surfy(0,-.52)-.02),(-.8,surfy(0,-.8)+.03),(-1.3,surfy(0,-1.3)+.05),(-2.0,surfy(0,-2.0)+.03),(-2.0,surfy(0,-2.0)-.03),(-1.2,surfy(0,-1.2)-.03)],-.009,.009,'x',.002)
both(lambda s:[patch(G,'gap',lambda u,v,k=k:(s*L(.10,.40-.02*k,u),5,-.80-k*.12-.055*v),12,2,(0,-1,0),off=.004,thick=.006,mir=False) for k in range(6)])
# корма: сплошное световое кольцо, шесть труб
P=[(.72*math.copysign(abs(math.cos(q))**.55,math.cos(q)),.60+.105*math.copysign(abs(math.sin(q))**.7,math.sin(q))) for q in np.linspace(0,2*math.pi,73)[:-1]];patch(G,'gloss',lambda u,v:(L(-.72,.72,u),L(.50,.70,v),-5),44,6,(0,0,1),off=.003,thick=.02,mir=False);tube(G,'brake',[(x,y,surfz(x,y,-1)-.022) for x,y in P],.015,8,closed=True)
zr=surfz(0,.44,-1);patch('WR','carbon',lambda u,v:(L(-.84,.84,u),L(.20,.44,v),-5),44,8,(0,0,1),off=.014,thick=.03,mir=False)
both(lambda s:[exhaust(G,s*(.075+k*.10),.355,zr-.10,.044,'chrome',.26) for k in range(3)])
fins('WR',(-.66,-.44,.44,.66),-1.84,-2.24,.12)
wing('WR','paint1',sym([(0,.995,-1.94,.28,.10),(.50,1.0,-1.94,.28,.10),(.86,.965,-1.96,.25,.14)]),n=33);both(lambda s:ext('WR','carbon',[(-1.92,.84),(-1.96,1.0),(-2.14,1.02),(-2.12,.80)],s*.42,s*.434,'x',.003))
seam(G,[(5,.88,.74),(5,.50,.78),(5,.22,.62),(5,.21,-.28),(5,.48,-.46),(5,.90,-.40)],(-1,0,0));seam(G,[(-.50,5,2.06),(-.72,5,1.14),(.72,5,1.14),(.50,5,2.06)],(0,-1,0),mir=False);handle(G,-.22,.74,'chrome',.17);mirror_(G,.90,.93,.64,'paint1',1.0)
cabin(G,.66,.28,(.34,-.34),.80,.76)
CFG[G]=dict(hubs=[[.92,hf],[-.92,hf],[.93,hr],[-.93,hr]],R=R_,W=[1.05,1.36],pipes=[.175,-.175],py=.355,pz=zr-.12,pw=1.2,drv=[.34,.22,-.14],eye=[.34,.92,.06],H=1.20,L=[2.42,-2.38],wd=1.04,lie=1)
# ================= X: длиннохвостый рекордсмен, задние колёса закрыты щитками
G='X';hf,hr,R_=1.46,-1.36,.345
rows=[(2.34,.20,.50,.56,.32,.44,.44,.02),(2.20,.13,.80,.88,.36,.54,.66,.05),(1.80,.10,.90,.97,.44,.73,.78,.04),(1.46,.10,.92,.985,.50,.80,.81,.02),(1.0,.10,.90,.94,.50,.79,.77,.05),(.3,.10,.88,.90,.50,.76,.76,.05),(-.4,.10,.90,.92,.50,.77,.76,.05),(-1.0,.11,.92,.965,.52,.80,.76,.07),(-1.36,.12,.92,.970,.54,.80,.74,.08),(-1.9,.16,.88,.92,.54,.77,.68,.08),(-2.5,.24,.76,.80,.52,.70,.58,.05),(-2.84,.32,.62,.66,.50,.63,.48,.02)]
B=loft(G,rows,dict(w0=1.30,w1=.42,r1=-.32,r0=-2.05,yr=lambda z:1.10-.10*max(0,-z-.2)**1.3,wr=.42,bp=[-.30],norw=1),hubs=[(.90,R_,hf,.395,.58),(.90,R_,hr,.41,.60)],crease=.35,edge=.4)
both(lambda s:(patch(G,'gloss',lambda u,v:(s*L(.40,.80,u),L(.40+.10*u,.50+.15*u,v),4),16,6,(0,0,-1),off=.004,thick=.02,mir=False),[patch(G,'head',lambda u,v,k=k:(s*(.44+k*.045+.020*u),.425+k*.013+L(0,.055+k*.004,v),4),1,3,(0,0,-1),off=.012,thick=.008,mir=False) for k in range(8)]))
patch('XF','gap',lambda u,v:(L(-.62,.62,u),L(.17,.30,v),4),40,5,(0,0,-1),off=.006,thick=.01,mir=False);both(lambda s:[ext('XF','carbon',[(2.36,.16),(2.30,.31),(2.10,.31),(2.08,.15)],s*(.18+k*.22)-.004,s*(.18+k*.22)+.004,'x',.001) for k in range(3)])
ext('XF','carbon',[(2.50,.10),(2.52,.085),(1.9,.08),(1.9,.105)],-.90,.90,'x',.004)
# щитки задних колёс и вентиляция над передними
def skirt(s):
  Y=np.linspace(.12,R_+.46,14);bx=np.nanmean([cast([(4,y,hr+q) for y in Y],(-1,0,0))[:,0] for q in(.46,-.46)],0);X=lambda y:float(np.interp(y,Y,bx))
  N_=44;V=[];F=[];rr_=(.0,.3,.6,.85,1.0)
  for i in range(N_+1):
    q=-.12+(math.pi+.24)*i/N_
    for rr in rr_:y=R_+.02+rr*.416*math.sin(q);V.append((s*(X(y)+.007),y,hr+rr*.416*math.cos(q)))
  for i in range(N_):
    for j in range(4):F.append((i*5+j,i*5+j+1,(i+1)*5+j+1,(i+1)*5+j))
  mk(G,'paint1',V,F,0,ang=60);tube(G,'gap',[(s*(X(R_+.02+.419*math.sin(q))+.004),R_+.02+.419*math.sin(q),hr+.419*math.cos(q)) for q in np.linspace(-.12,math.pi+.12,50)],.0045,6)
  for a in(.6,1.57,2.54):y=R_+.02+.36*math.sin(a);lathe(G,'chrome',[(.013,s*(X(y)+.005)),(.013,s*(X(y)+.012)),(.0005,s*(X(y)+.013))],(0,y,hr+.36*math.cos(a)),'x',14)
  for k in range(3):y=R_+.12+k*.055;box(G,'gap',(s*(X(y)+.008),y,hr+.02*k),(.006,.018,.30-.05*k),.002)
both(skirt);both(lambda s:[patch(G,'gap',lambda u,v,k=k:(s*L(.68,.86,u),5,1.60-k*.075-.036*v),7,2,(0,-1,0),off=.004,thick=.005,mir=False) for k in range(5)])
both(lambda s:patch(G,'gap',lambda u,v:(s*5,L(.40,.62,v)-.05*u,L(-.36,-.72,u)),12,7,(-s,0,0),off=.004,thick=.010,mir=False));patch(G,'carbon',lambda u,v:(5,L(.115,.22,v),L(.98,-.88,u)),30,4,(-1,0,0),off=.014,thick=.02)
# киль и хвост
zt_=[(z,surfy(0,z)) for z in(-.9,-1.4,-1.9,-2.4,-2.78)];ext(G,'paint1',[(z,y-.03) for z,y in zt_]+[(-2.90,.60),(-2.96,.98),(-2.72,.99),(-2.0,.96),(-1.4,.93)],-.009,.009,'x',.004)
patch(G,'gloss',lambda u,v:(L(-.58,.58,u),L(.40,.60,v),-5),36,6,(0,0,1),off=.004,thick=.02,mir=False);both(lambda s:[patch(G,'brake',lambda u,v,k=k:(s*(.20+k*.040+.022*u),L(.455,.565-.004*k,v),-5),1,4,(0,0,1),off=.014,thick=.006,mir=False) for k in range(9)])
zr=surfz(0,.50,-1);exhaust(G,0,.50,zr-.10,.090,'pipe',.30);patch('XR','carbon',lambda u,v:(L(-.60,.60,u),L(.22,.38,v),-5),34,5,(0,0,1),off=.012,thick=.03,mir=False)
fins('XR',(-.44,-.22,0,.22,.44),-2.1,-2.80,.12)
seam(G,[(5,.76,.98),(5,.44,1.0),(5,.20,.84),(5,.20,-.12),(5,.46,-.26),(5,.78,-.22)],(-1,0,0));handle(G,-.04,.66,'gloss',.14);mirror_(G,.80,.82,.86,'carbon',.8);flatlouvre(G,-.26,.26,-1.02,.11,7,.05)
cabin(G,.86,.22,(.30,-.30),.72,.68)
CFG[G]=dict(hubs=[[.90,hf],[-.90,hf],[.82,hr],[-.82,hr]],R=R_,W=[.96,1.05],pipes=[0],py=.50,pz=zr-.12,pw=1.7,drv=[.30,.17,.06],eye=[.30,.82,.26],H=1.10,L=[2.50,-2.96],wd=.98,lie=1)
# ================= O: купе с плавниками, конец пятидесятых
G='O';hf,hr,R_=1.72,-1.50,.36
rows=[(2.70,.34,.80,.84,.56,.80,.76,.01),(2.62,.28,.90,.95,.56,.86,.86,.02),(2.2,.25,.92,.97,.58,.90,.88,.035),(1.72,.25,.92,.98,.60,.91,.88,.04),(1.0,.25,.92,.97,.60,.92,.88,.045),(.4,.25,.92,.96,.60,.925,.87,.03),(-.5,.25,.92,.96,.60,.93,.87,.02),(-1.5,.26,.92,.98,.62,.94,.88,.02),(-2.2,.30,.90,.96,.62,.94,.86,.01),(-2.68,.36,.86,.92,.60,.92,.82,.0),(-2.76,.42,.82,.88,.58,.90,.78,.0)]
B=loft(G,rows,dict(w0=.92,w1=.40,r1=-.98,r0=-1.56,yr=1.29,wr=.605,bp=[-.24],groof=0),hubs=[(.86,R_,hf,.43,.62),(.86,R_,hr,.43,.62)],crease=.62,edge=.6)
# плавники, решётка, двойные фары, хром по борту
both(lambda s:(ext(G,'paint1',[(-1.10,.90),(-1.7,.99),(-2.3,1.12),(-2.82,1.27),(-2.88,1.24),(-2.80,.86),(-1.2,.86)],s*.80,s*.895,'x',.028),tube(G,'chrome',[(s*.848,.935,-1.10),(s*.848,1.022,-1.7),(s*.848,1.152,-2.3),(s*.848,1.268,-2.76)],.010,8),lathe(G,'brake',[(.0005,-3.02),(.035,-2.96),(.052,-2.88),(.048,-2.80)],(s*.848,1.07,0),'z',22),lathe(G,'chrome',[(.058,-2.885),(.066,-2.86),(.060,-2.80)],(s*.848,1.07,0),'z',26)))
for x in(.60,.79):
  def l2(s,x=x):
    z=surfz(s*x,.72);lathe(G,'chrome',[(.092,z-.06),(.098,z+.014),(.088,z+.026),(.078,z+.014)],(s*x,.72,0),'z',34);lathe(G,'head',[(.079,z+.004),(.05,z+.024),(.0005,z+.032)],(s*x,.72,0),'z',26)
  both(l2)
patch('OF','gap',lambda u,v:(L(-.46,.46,u),L(.56,.76,v),4),30,7,(0,0,-1),off=.004,thick=.02,mir=False)
for k in range(4):patch('OF','chrome',lambda u,v,k=k:(L(-.46,.46,u),.580+k*.048+.012*v,4),30,1,(0,0,-1),off=.016,thick=.010,mir=False)
for k in range(15):patch('OF','chrome',lambda u,v,k=k:(-.43+k*.0614+.008*u,L(.57,.75,v),4),1,5,(0,0,-1),off=.012,thick=.006,mir=False)
bz=[(x,.44,surfz(min(x,.80),.50)+.085-.10*(x/.96)**4) for x in np.linspace(0,.98,16)];both(lambda s:(tube('OF','chrome',[(s*p[0],p[1],p[2]) for p in bz]+[(s*1.00,.44,2.36)],.062,12,flat=.85),lathe('OF','chrome',[(.070,2.60),(.070,2.76),(.045,2.86),(.0005,2.90)],(s*.46,.50,0),'z',24)))
bz2=[(x,.48,surfz(min(x,.80),.50,-1)-.075+.10*(x/.94)**4) for x in np.linspace(0,.96,16)];both(lambda s:(tube('OR','chrome',[(s*p[0],p[1],p[2]) for p in bz2]+[(s*.98,.48,-2.40)],.060,12,flat=.85),exhaust(G,s*.52,.29,-2.70,.034,'chrome',.3)))
patch(G,'chrome',lambda u,v:(5,.690-.05*u+.016*v,L(2.50,-2.60,u)),70,1,(-1,0,0),off=.010,thick=.010);patch(G,'paint2',lambda u,v:(5,L(.50+.10*(1-u),.685-.05*u,v),L(.6,-2.55,u)),54,5,(-1,0,0),off=.005,thick=.008);patch(G,'chrome',lambda u,v:(5,.49+.10*(1-u)+.012*v,L(.62,-2.57,u)),54,1,(-1,0,0),off=.010,thick=.010)
patch(G,'chrome',lambda u,v:(5,L(.265,.315,v),L(1.22,-1.02,u)),34,2,(-1,0,0),off=.012,thick=.012)
ext(G,'chrome',[(2.46,surfy(0,2.46)-.01),(2.2,surfy(0,2.2)+.012),(1.0,surfy(0,1.0)+.008),(1.0,surfy(0,1.0)-.01)],-.007,.007,'x',.002);tube(G,'chrome',[(0,surfy(0,2.44)+.0,2.44),(0,surfy(0,2.44)+.06,2.40),(0,surfy(0,2.30)+.075,2.26),(0,surfy(0,2.2)+.01,2.18)],.012,8)
patch(G,'chrome',lambda u,v:(L(-.62,.62,u),L(.60,.615,v),-5),36,1,(0,0,1),off=.010,thick=.01,mir=False);patch(G,'gloss',lambda u,v:(L(-.66,.66,u),L(.63,.80,v),-5),36,6,(0,0,1),off=.003,thick=.01,mir=False)
seam(G,[(5,.91,.76),(5,.50,.80),(5,.33,.72),(5,.32,-.52),(5,.56,-.66),(5,.92,-.62)],(-1,0,0));seam(G,[(-.72,5,2.56),(-.72,5,1.02),(.72,5,1.02),(.72,5,2.56)],(0,-1,0),mir=False);seam(G,[(-.66,5,-1.66),(-.66,5,-2.70)],(0,-1,0));handle(G,-.36,.80,'chrome',.16);mirror_(G,.88,.97,.72,'chrome',.8)
cabin(G,.62,.37,(.38,-.38),.92,.80)
CFG[G]=dict(hubs=[[.90,hf],[-.90,hf],[.90,hr],[-.90,hr]],R=R_,W=[.98,1.06],pipes=[.52,-.52],py=.29,pz=-2.72,drv=[.38,.385,-.40],eye=[.38,1.07,-.18],H=1.33,L=[2.86,-2.92],wd=1.02)
exec(open('save.py').read().replace('OUT','cars_e'))
