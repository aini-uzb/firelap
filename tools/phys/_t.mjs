import { table, N } from './boj.mjs';
const B = table('serpan'), { P, S, AR } = B; B.fl=B.flat();
for (const [k,b,i] of [[4,0,0],[4,0,1],[4,0,2],[8,0,0],[8,0,1],[12,0,3]]) {
const riv = B.start({seed:i+1}), s = B.fl + i * 9, c = riv[0]; const G={4:45,8:60,12:30};
B.at(B.P, s, (i % 3 - 1) * 2, 50); B.far(riv.slice(1)); B.at(c, s - G[k], (i % 4 - 1.5) * 2, 56); B.step(); c.arm=[k]; c.armed=1; c.fcd=99; AR.fire(c,b,P); c.armed=0;
let best=[99];
for(let i=0;i<240;i++){ B.step(); for (const m of [...AR.mines,...AR.holes.filter(h=>h.on)]) { if(m.fl) continue; const D=Math.hypot(m.x-P.x,m.z-P.z); if(D<best[0]) best=[D.toFixed(1),'t',B.R.t.toFixed(2),'d мины',(m.d??B.S.locate(B.T,m.x,m.z,m.s).d).toFixed(1),'d я',P.d.toFixed(1),'v',P.speed.toFixed(0)]; } if(k==12){const D=Math.hypot(c.x-P.x,c.z-P.z); if(D<best[0]) best=[D.toFixed(1),B.R.t.toFixed(2),c.v,P.speed];} }
console.log(N[k],i,'ближе всего',best.join(' '), JSON.stringify(B.log)); }
