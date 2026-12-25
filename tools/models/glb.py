import json,struct,sys
b=open(sys.argv[1],'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n])
par={}
for i,x in enumerate(g['nodes']):
  for c in x.get('children',[]):par[c]=i
for i,x in enumerate(g['nodes']):
  m=x.get('mesh');mm=''
  if m is not None:
    p=g['meshes'][m]['primitives'];mm=[(g['materials'][q['material']].get('name',q['material']),g['accessors'][q['indices']]['count']//3) for q in p];a=g['accessors'][p[0]['attributes']['POSITION']];mm=str(mm)+str([round(v,2) for v in a['min']+a['max']])
  print(i,x.get('name'),'<',g['nodes'][par[i]].get('name') if i in par else '',[round(v,2) for v in x.get('translation',[])],mm)
print([v['name'] for v in g['extensions']['KHR_materials_variants']['variants']])
for m in g['materials']:print(json.dumps(m)[:330])
print([(i.get('name'),i['mimeType'],g['bufferViews'][i['bufferView']]['byteLength']) for i in g['images']])
