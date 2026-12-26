# Обычные машины города из свободных моделей (CC BY, авторы в docs/credits.md): sh tools/blender/run.sh tools/blender/civ.py шаг ВИДЫ...
# шаги: raw (разложить по материалам, выкинуть значки), build (детали, салон, колёса, ступени подробности, затенение), view (снимок студии), pack (assets/civ.json)
# Оси как в игре: x вбок, y вверх, z вперёд, земля y=0, середина между колёсами.
import bpy,sys,os,math,json,gzip,base64
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
D='E:/GameTools/civsrc/'
# материалы: номер в шейдере play.js
M=dict(paint=0,glass=1,blk=2,chrome=3,head=4,tail=5,plate=6,tire=7,rim=8,gloss=9,cab=10,cab2=11,disc=12,turn=13,refl=14,under=15,drl=16,sign=17,paint2=18,engine=19,lens=20,redlens=21,mir=22,white=23,cal=24,seat=25)
# части: что отлетает и что крутится
PT=dict(body=0,hood=1,fbump=2,rbump=3,trunk=4,mirl=5,mirr=6,wf=7,wr=8,gf=9,gr=10,gl=11,gR=12,lfl=13,lfr=14,lrl=15,lrr=16,cabin=17,eng=18)
def T(s):
    r={}
    for p in s.split(';'):
        c,n=p.split(':'); [r.__setitem__(x.strip(),c.strip()) for x in n.split(',')]
    return r
C={
 'S':dict(id='a50e64',f='-y',L=4.85,t=T('tire:gum.003,gum.001;blk:Color_B05,Material.010,Material.011;paint:Color_A08;rim:Color_B06_3.002,Color_B06_3,Color_A08_5.002,Color_A08_5;refl:Color_A08_1;chrome:FrontColor,Color_A08_4,Color_E07,Material.007,Material.008,Material.004,Material.006;cal:Color_B05.002;lens:Color_B06_1;redlens:Color_C01;glass:Color_B06;gloss:Material.003;head:Color_A08_2,Color_B04;drl:Color_A08_3,Color_A03;turn:Color_A07;disc:Color_B08.002,Color_B08;mesh:Color_E03'),
   drop=[('Color_A08_4',lambda c:c[2]<.2)]),
 'R':dict(id='9a4b08',f='+y',L=4.38,t=T('paint:body1,Material.009,Material.010;cab:M_0135_DarkGray,bump_plastic1,bump_leather1,reflector2,plastic2,gauge_emissive1,digital_gauge1,gauge_needle1,glass2,Material.003,Material.002,Material,Material.004,Material.001,mirrorMiddle1,mottled1;rim:rim1,inner_rim1;disc:M_0132_LightGray,M_0136_Charcoal,0135_DarkGray_2,0135_DarkGray_1,M_0133_Gray;chrome:chrome1,chrome1.001,LightGray,metal1;blk:plastic1,Charcoal,solid1,rubber1,matte_colors1,weatherstrip1,rubber_trim1;tire:tire1;seat:leather1,Material.015,Material.016,Material.017,bump_stitching1,cloth1;cab2:headliner1;under:frame1;refl:textured_reflect1,chrome_1,Material.013,Material.014;redlens:detail_glass_red1;cal:Color_C11;drl:misc1;gloss:Material.012,Material.011,black_glass1,Material.005,Material.006;glass:window1;lens:glass1;tail:tail_light1,reflector1;white:detail_glass_cle1,reverse_light1;mir:Material.008,Material.007'),
   re=[('misc1',lambda c:abs(c[0])<.62,'blk')]),
 'T':dict(id='e239ad',f='-x',L=4.45,t=T('tire:gum.001,gum.005,gum.004;paint:Body_Color,Material.008,Material.015;blk:M_0136_Charcoal,M_0137_Black;cab:Interior_1,Matte__FF000000_1,Interior_3,Material.005,Material.013,Material.014,M_0132_LightGray.002,Material.021,Material.017,Material.007,M_0136_Charcoal.002,Material.020,Material.018,Material.022,Material.019,Material.004,LCD_Screen,Material.006,Carpet;seat:Leather_2,Leather_1;rim:M_0131_Silver,M_0131_Silver.004,M_0131_Silver.005,Chrome_02.003,Chrome_02.002;chrome:Chrome_02;cab2:Interior_2;refl:M_0129_WhiteSmoke,Turn_Signal_Reflector,Chrome,Matte__FF1,Matte__FF999999_1,Matte__FF6E6E6E_1;disc:M_0132_LightGray,M_0133_Gray,M_0133_Gray.003,M_0133_Gray.002,M_0132_LightGray.004,M_0132_LightGray.003;redlens:Taillight_Glass;gloss:Tinted_Glass;glass:Translucent_Glass_Gray,Material.003;lens:Material.009,Material.010,Material.012,Material.011;turn:Turn_Signals;head:Headlights_1;mir:M_0093_AliceBlue;white:M_0130_Gainsboro;tail:Material.001,Material.002')),
 'V':dict(id='152f62',f='-y',L=5.9,t=T('paint:Color_A01_1;blk:Color_A10,Color_B01;rim:Color_A25;refl:material,Color_007,Color_000;lens:Translucent_Glass_Gray;tire:Color_B02;tail:Color_A23,Color_C12;under:FrontColor;seat:Color_A18;chrome:Color_A11;glass:Translucent_Glass_Gray_1,Material,Material.003,Material.001,Material.002,Material.004;cab:Color_A13;redlens:Translucent_Glass_Gray_2;turn:Color_004,Color_F19;white:Color_A01,Color_002;mir:Color_B04')),
 'M':dict(id='da7dc2',f='-y',L=4.94,t=T('mesh:GRILL;tire:tire;gloss:CARBON__PLASTIC,Black_Roof,DARKEN_TAIL_LIGHT;rim:RIM.003,RIM.001;disc:Material;paint:CAR_PAINT;chrome:SIDE_CHROME,knalpot;cal:TIREEES;refl:glass_lamp,Material.004;lens:KACA_LAMPU;drl:FRONT_DRL_LIGHTS;tail:REAR_TAIL_LIGHT;under:UNDER_CAR;white:reverse_lgiht;mir:Material.001;glass:CAR_Window'),
   drop=[('CARBON__PLASTIC',lambda c:abs(c[0])>.82 and .72<c[1]<.95 and .8<c[2]<1.4),('CARBON__PLASTIC',lambda c:c[2]<-2.2 and .80<c[1]<1.05 and abs(c[0])<.8)],
   re=[('KACA_LAMPU',lambda c:c[2]<0,'redlens')]),
 'K':dict(id='bf29ac',f='+y',L=5.35,long=.55,lz=(-.75,-.05),t=T('chrome:Chrome;paint:Paint;gloss:GlossBlack;tire:Tire;rim:BlackWheel,SilverWheel;head:material;blk:MatteBlack,Mesh;tail:RearLED,RearLightInner;lens:LightGlass;turn:IndicatorLED;disc:BrakeDisc;plate:NumberPlateF,NumberPlateR;glass:Glass;cal:Caliper'),
   re=[('LightGlass',lambda c:c[2]<0,'redlens')]),
 'P':dict(id='501c2f',f='-x',L=5.3,sx=.88,t=T('paint:blinn2SG;tire:lambert23SG;rim:blinn4SG;under:blinn3SG;cab:lambert30SG,lambert29SG,lambert31SG;refl:lambert18SG;seat:lambert28SG;engine:blinn8SG;blk:lambert27SG,lambert24SG,lambert22SG,lambert26SG;redlens:blinn5SG;turn:blinn6SG;lens:blinn7SG;drl:lambert25SG;glass:lambert21SG;mir:blinn9SG')),
 'B':dict(id='14fe03',f='+x',L=11.9,t=T('tire:material_4,material;seat:seat;blk:rezina,standard1,black,material_7,metall;paint:standard,standard11111;chrome:chrome;cab2:light,wood;tail:standard1111;glass:glass;paint2:standard21,standard2;turn:standard111')),
}
def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o,do_unlink=True)
    for q in (bpy.data.meshes,bpy.data.materials,bpy.data.images,bpy.data.lights,bpy.data.cameras):
        for m in list(q): q.remove(m)
def tris():
    r={}
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.type!='MESH': continue
        me=o.data; n=len(me.vertices)
        if not n: continue
        V=np.empty(n*3); me.vertices.foreach_get('co',V); V=V.reshape(-1,3); m=np.array(o.matrix_world); V=V@m[:3,:3].T+m[:3,3]
        me.calc_loop_triangles(); k=len(me.loop_triangles); F=np.empty(k*3,'i4'); me.loop_triangles.foreach_get('vertices',F); F=F.reshape(-1,3); mi=np.empty(k,'i4'); me.loop_triangles.foreach_get('material_index',mi)
        if np.linalg.det(m[:3,:3])<0: F=F[:,::-1]
        for i,q in enumerate(me.materials):
            f=F[mi==i]
            if len(f): r.setdefault(q.name if q else '-',[]).append(V[f])
    return {k:np.concatenate(v) for k,v in r.items()}
def raw(K):
    c=C[K]; clear(); bpy.ops.import_scene.gltf(filepath=f'{D}m_{c["id"]}/{c["id"]}.glb'); R=tris(); t=c['t']
    un={k:len(v) for k,v in R.items() if k not in t}; R={k:v for k,v in R.items() if k in t}; print(K,'выкинуто:',un)
    f=c['f']; w=lambda V:{'-y':V,'+y':V*[-1,-1,1],'-x':np.stack([-V[...,1],V[...,0],V[...,2]],-1),'+x':np.stack([V[...,1],-V[...,0],V[...,2]],-1)}[f]
    R={k:(lambda V:np.stack([V[...,0],V[...,2],-V[...,1]],-1))(w(v)) for k,v in R.items()}
    P=np.concatenate([v.reshape(-1,3) for k,v in R.items() if t[k]=='paint']); lo,hi=P.min(0),P.max(0); s=c['L']/(hi[2]-lo[2])
    W=np.concatenate([v.reshape(-1,3) for k,v in R.items() if t[k]=='tire']); g=W[:,1].min(); cx=(W[:,0].min()+W[:,0].max())/2
    zm=(W[:,2].min()+W[:,2].max())/2; wf=W[W[:,2]>zm]; wr=W[W[:,2]<zm]; zc=(wf[:,2].min()+wf[:,2].max()+wr[:,2].min()+wr[:,2].max())/4
    R={k:(v-[cx,g,zc])*s for k,v in R.items()}; W=(W-[cx,g,zc])*s
    if c.get('long'):
        e=c['long']; a,b=c['lz']; R={k:np.concatenate([v[...,:2],(v[...,2:]+e/2-e*np.clip((b-v[...,2:])/(b-a),0,1))],-1) for k,v in R.items()}; W=np.concatenate([v.reshape(-1,3) for k,v in R.items() if t[k]=='tire'])
    B=np.concatenate([v.reshape(-1,3) for k,v in R.items() if t[k] in('paint','blk')]); B=B[(np.abs(B[:,2])<c['L']*.6)&(np.abs(B[:,0])<1.6)]; z0=(B[:,2].min()+B[:,2].max())/2; sx=c.get('sx',1); R={k:(v-[0,0,z0])*[sx,1,1] for k,v in R.items()}; W=(W-[0,0,z0])*[sx,1,1]
    out={}; I=dict(L=c['L']+c.get('long',0),wz=[float(W[W[:,2]>0][:,2].mean()),0])
    for nm,q in (('f',W[W[:,2]>0]),('r',W[W[:,2]<0])):
        a=q[q[:,0]>0]; I['z'+nm]=float((q[:,2].min()+q[:,2].max())/2); I['R'+nm]=float(q[:,1].max()/2); I['x'+nm]=(float(a[:,0].min()),float(a[:,0].max()))
    B=np.concatenate([v.reshape(-1,3) for k,v in R.items() if t[k] in('paint','blk','gloss')]); B=B[np.abs(B[:,2])<c['L']]; I['bb']=[B.min(0).tolist(),B.max(0).tolist()]
    for k,v in R.items():
        ct=v.mean(1)
        ok=(np.abs(ct[:,2])<I["L"]*.62)&(np.abs(ct[:,0])<I['bb'][1][0]*1.3); v=v[ok]
        for n,fn in c.get('drop',[]):
            if n==k: v=v[~np.array([fn(q) for q in v.mean(1)],bool)]
        L=[(t[k],v)]
        for n,fn,z in c.get('re',[]):
            if n==k: m=np.array([fn(q) for q in v.mean(1)],bool); L=[(t[k],v[~m]),(z,v[m])]
        for z,q in L:
            if len(q): out.setdefault(z,[]).append(q)
    out={k:np.concatenate(v) for k,v in out.items()}; np.savez(f'{D}c_{K}.npz',**out); json.dump(I,open(f'{D}c_{K}.json','w')); print(K,json.dumps(I),{k:len(v) for k,v in out.items()},flush=True)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'civ_view.py'),encoding='utf8').read())
if __name__=='__main__':
    a=sys.argv[sys.argv.index('--')+1:]; fn={'raw':raw,'rawview':rawview}
    if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)),'civ_build.py')):
        exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'civ_build.py'),encoding='utf8').read()); fn.update(build=build,view=view,pack=pack)
    if a[0]=='pack': pack(a[1:])
    else:
        for q in a[0].split(','): [fn[q](k) for k in a[1:]]
