import { world } from './world.mjs';
const S = world(0), { trk, SO } = S, G=trk.gr, seen=new Set(), H={};
const t=(q,n)=>{ if(seen.has(q))return; seen.add(q); const e={...G.loc(q.x,q.z)}, b=G.locB(q.x,q.z); let w=null; if(b.b&&b.a<b.b.w-.2&&!(e.a<G.wl[e.i])) w='путь '+G.BR.indexOf(b.b)+' на '+b.u.toFixed(0)+' м, от середины '+b.a.toFixed(1)+' из '+b.b.w; else if(e.a<9&&e.a<G.wl[e.i]-5) w='дорога '; if(w){ const k=n+' '+(w[0]=='д'?'дорога':w); (H[k]||(H[k]=[])).push(Math.round(e.i*trk.ds)+':'+e.a.toFixed(1)); } };
for (const L of SO.H.values()) for (const q of L) t(q, (q.k.id||Object.entries(SO.KIND).find(([a,b])=>b==q.k)?.[0]||q.k.how)+(q.t?' дерево':'')+(q.e?' мелочь':''));
for (const k in H) console.log(k, H[k].length, H[k].slice(0,6).join(' '));
