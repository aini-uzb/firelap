// Обломки на развилках: 120 бросков на каждой, кузов обязан остаться на своей дороге и лежать на земле. node --import ./tools/phys/reg.mjs tools/land/tumble.mjs
import { buildTrack, Tumble, Car, Rival, frame, groundY } from '../../game/sim.js';
import { lane, midAt } from '../../game/forks.js';
let seed=1; Math.random=()=>((seed=(seed*16807)%2147483647)/2147483647);
for (const m of ['marina','arch','ozero','pereval','serpan','motel','tash','fan','dry','salt']) {
  const T = buildTrack(m); if (!T.forks) continue;
  for (const F of T.forks) {
    let bad=0,n=0,yy=0,far=0;
    for (let k=0;k<60;k++) for (const on of [0,1]) {
      const s=F.s0+F.len*(0.3+0.4*Math.random()), c=new Car(T);
      const mid=midAt(T,F,s); c.place(s,on?mid:0);
      const v=30+30*Math.random(), a=c.yaw+(Math.random()-0.5)*1.2;
      c.vx=Math.sin(a)*v;c.vz=Math.cos(a)*v; c.alt=0;
      const l0=!!lane(T,c.s,c.d); if(l0!=!!on) continue;
      const t=new Tumble(T,c,2+3*Math.random(),[(Math.random()<.5?1:-1)*(2+v*.075),(Math.random()-.5)*3,(Math.random()-.5)*4]);
      let u0=c.s;
      for(let i=0;i<190;i++){ t.step(1/60); }
      const f=t.f, d=(t.p[0]-f.x)*f.tz-(t.p[2]-f.z)*f.tx; n++;
      const inside=((f.s-F.s0+T.L)%T.L)<F.len*0.92;
      if(inside && !!lane(T,f.s,d)!=!!on) bad++;
      if(inside){ yy=Math.max(yy,Math.abs(t.p[1]-groundY(f,d)-0.6)); }
      far=Math.max(far,Math.hypot(t.v[0],t.v[2]));
    }
    console.log(m,F.nm,'бросков',n,'не на своей дороге',bad,'высота от земли до',yy.toFixed(2),'скорость в конце до',far.toFixed(1),'спуск',F.h||0);
  }
}
