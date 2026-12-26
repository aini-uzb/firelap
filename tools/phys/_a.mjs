import { table, N, shoot, GAP } from './boj.mjs';
const B = table(0), { P, S, AR, T } = B; B.fl = B.flat(); const k=15,b=0,i=0;
const riv = B.start({ seed: i + 1 }), s = B.fl + i * 9, c = riv[0];
B.at(P, s, (i % 3 - 1) * 2, 50); B.far(riv.slice(1)); B.at(c, s - GAP[k][b], (i % 4 - 1.5) * 2, b ? 52 : 56); B.step();
P.alt = 0.6; P.va = 8; P.air = 0.1;
const W=AR.wn||AR.warn; console.log(Object.keys(AR).filter(q=>AR[q]?.dragon));
const y=o=>AR.hk.y(o);
c.arm=[k];c.armed=1;c.fcd=99;AR.fire(c,b,P);c.armed=0;
for(let q=0;q<64;q++){ B.step(); const d=AR.drg[0]; if(!d) break;
 if(q%6==0){ const w=Object.values(AR).find(x=>x?.dragon); let r=w.dragon(d,[P,...S.riv]);
  let t=''; const me=w.ghost(P); 
  console.log(q,'дракон',d.x.toFixed(1),d.y.toFixed(1),d.z.toFixed(1),'t',d.t.toFixed(2),'я',P.x.toFixed(1),y(P).toFixed(1),P.z.toFixed(1),'alt',P.alt.toFixed(2),'va',P.va.toFixed(1),'ответ',r, 'гор',Math.hypot(d.x-P.x,d.z-P.z).toFixed(1),'предск',me.L.filter((_,j)=>j%6==0).map(l=>l.a.toFixed(1)).join(' ')); } }
console.log(JSON.stringify(B.log));
