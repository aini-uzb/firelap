exec(open('dress.py').read())
gr=collections.defaultdict(lambda:[[],[]])
yz=lambda a:np.c_[a[:,0],a[:,2],-a[:,1]]
for g,mat,m in objs:
  m.calc_loop_triangles();nl=len(m.loops);li=np.zeros(nl,int);m.loops.foreach_get('vertex_index',li);N=np.zeros(nl*3);m.corner_normals.foreach_get('vector',N);N=N.reshape(-1,3);P=np.zeros(len(m.vertices)*3);m.vertices.foreach_get('co',P);P=P.reshape(-1,3)
  L_=np.array([t.loops[:] for t in m.loop_triangles]);mi=np.array([t.material_index for t in m.loop_triangles])
  for k in (np.unique(mi) if mat is None else [None]):
    q=(L_ if k is None else L_[mi==k]).ravel();key=g+'_'+(mat or MATS[k]);gr[key][0].append(yz(P[li[q]]));gr[key][1].append(yz(N[q]))
    if mat is None and MATS[k] not in('glass','gap'): # внутренняя сторона кузова, чтобы сквозь стёкла не было видно землю
      Q=q.reshape(-1,3)[:,::-1].ravel();gr[g+'_inner'][0].append(yz(P[li[Q]]-N[Q]*.012));gr[g+'_inner'][1].append(-yz(N[Q]))
out={}
for k,(p,n) in gr.items():
  a=np.round(np.hstack([np.vstack(p),np.vstack(n)]),4);u,i=np.unique(a,axis=0,return_inverse=True);out[k]=dict(p=u[:,:3].ravel().tolist(),n=u[:,3:].ravel().tolist(),i=i.ravel().tolist())
tot=collections.Counter()
for k,v in out.items():tot[k.split('_')[0]]+=len(v['i'])//3
print(dict(tot));json.dump(dict(parts=out,cfg=CFG),open('OUT.json','w'))
