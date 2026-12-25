// Стекло: гранёные осколки, которые преломляют улицу и блестят, трещины и дыры в витринах, окна машин.
// Полёт, отскок и падение плашмя считает видеокарта по месту и скорости рождения, поэтому тысяча осколков ничего не стоит процессору.
// Рисунок трещин на витрине в facade.js (SU.uBr, SU.uBt), на окнах машин в car.js (uCr)
import * as T from 'three';
import { U, LITE } from './gfx.js';
import { SU } from './surf.js';

const N = LITE ? 420 : 1500,
  rnd = Math.random,
  cl = (v, a, b) => (v < a ? a : v > b ? b : v);
export class Shards {
  // o: r, post, FXL, cam, calm, snd, gnd(x, z), vOf(c), yOf(c), P, riv, cars(), what(x, z), smash(w, x, z, y, h, P), camOn() своя ли машина в кадре
  constructor(o) {
    this.hk = o;
    this.i = this.q = 0;
    this.end = -9;
    this.piles = [];
    this.later = [];
    this.world();
  }
  // ---------- осколки
  world() {
    const g = new T.InstancedBufferGeometry(),
      P = [],
      I = [];
    // пластинка с пятью углами: у каждой свои углы и рёбра, их двигает шейдер
    for (const s of [1, -1]) for (let k = 0; k < 5; k++) P.push(k, s, 0);
    for (let k = 1; k < 4; k++) I.push(0, k, k + 1, 5, 5 + k + 1, 5 + k);
    for (let k = 0; k < 5; k++) {
      const n = (k + 1) % 5;
      I.push(k, 5 + k, n, n, 5 + k, 5 + n);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.instanceCount = 0;
    this.b = new T.InstancedInterleavedBuffer(new Float32Array(N * 16), 16);
    this.b.setUsage(T.DynamicDrawUsage);
    ['a', 'b', 'c', 'd'].forEach((k, i) => g.setAttribute(k, new T.InterleavedBufferAttribute(this.b, 4, i * 4)));
    const F = this.hk.FXL,
      m = F.mat(
        // a: место и время рождения; b: скорость и жизнь; c: размер, зерно, высота земли, скорость вращения; d: цвет и вид
        `attribute vec4 a,b,c,d;varying vec3 V;varying vec4 k;varying float ed;
vec2 ph(float T,float y0,float vy,float gy,out float tl){/* высота и когда ляжет: удар о землю, два отскока */float G=9.8,h=max(y0-gy,0.),t1=(vy+sqrt(max(vy*vy+2.*G*h,0.)))/G,v1=(G*t1-vy)*.30,t2=t1+2.*v1/G,v2=v1*.34,t3=t2+2.*v2/G;tl=t2;if(T<t1)return vec2(y0+vy*T-.5*G*T*T,0.);if(T<t2){T-=t1;return vec2(gy+v1*T-.5*G*T*T,1.);}if(T<t3){T-=t2;return vec2(gy+v2*T-.5*G*T*T,2.);}return vec2(gy,3.);}
void main(){gl_Position=vec4(2.,2.,2.,1.);V=vec3(0.);k=vec4(0.);ed=position.y;float T=t-a.w;if(T<0.||T>=b.w||b.w<=0.)return;
 float s=c.x,sd=c.y,tl;vec2 y=ph(T,a.y,b.y,c.z,tl);float K=.45,u=min(T,tl),e=(1.-exp(-K*u))/K,sl=T>tl?(1.-exp(-5.*(T-tl)))*.11:0.;vec3 p=vec3(a.x+b.x*(e+sl),y.x,a.z+b.z*(e+sl));
 float D0=-(viewMatrix*vec4(p,1.)).z;if(D0<.55+s||D0>140.)return;s*=smoothstep(.4,3.2,D0);
 float i=position.x,an=(i+.62*(h1(sd+i*3.1)-.5))*1.25664,r=s*(.42+.58*h1(sd*1.7+i*5.3));vec3 q=vec3(cos(an)*r*(.6+.8*h1(sd*2.3)),position.y*max(.0035,s*.035),sin(an)*r);
 // кувыркается, пока не ляжет плашмя
 float w=(T<tl?(T-tl)*c.w:0.),yw=sd*6.283+min(T,tl)*c.w*.21,cs=cos(w),sn=sin(w);q=vec3(q.x,q.y*cs-q.z*sn,q.y*sn+q.z*cs);cs=cos(yw);sn=sin(yw);q=vec3(q.x*cs+q.z*sn,q.y,q.z*cs-q.x*sn);p+=q;p.y+=.012+abs(sin(w))*r*.3*step(tl-.05,T);
 float z=min(1.,(b.w-T)*1.6);p=mix(p,vec3(a.x+b.x*(e+sl),c.z,a.z+b.z*(e+sl)),1.-z);
 V=p;vec4 v=viewMatrix*vec4(p,1.);k=vec4(d.rgb,-v.z);gl_Position=projectionMatrix*v;}`,
        `uniform sampler2D fogMap;uniform vec3 uSun,uTod;uniform float uNight;uniform vec4 fL[4];uniform vec3 fC[4];varying vec3 V;varying vec4 k;varying float ed;
vec2 eq(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}
void main(){vec2 p=gl_FragCoord.xy*rs;if(ez(p)<k.w-.03)discard;vec3 n=normalize(cross(dFdx(V),dFdy(V))),e=normalize(V-eye);if(dot(n,e)>0.)n=-n;vec3 nv=n*mat3(iV);
 vec3 s=textureLod(scn,clamp(p+nv.xy*.085*min(1.,5./k.w),.002,.998),0.).rgb;float F=.05+.95*pow(1.-clamp(-dot(n,e),0.,1.),4.),rim=1.-smoothstep(.90,.99,abs(ed));
 vec3 r=reflect(e,n);vec3 sky=min(textureLod(fogMap,eq(normalize(vec3(r.x,max(r.y,.02),r.z))),0.).rgb,vec3(3.));if(r.y<0.)sky*=.25;
 // блики: солнце, фонари над улицей, взрывы рядом
 float g=pow(max(dot(r,uSun),0.),90.)*7.*max(uTod.x,max(uTod.y,uTod.z))*(1.-uNight*.7)+uNight*(pow(max(dot(r,normalize(vec3(.35,1.,.2))),0.),26.)+pow(max(dot(r,normalize(vec3(-.5,.7,-.4))),0.),40.))*1.6;vec3 L=vec3(1.,.90,.74)*g;
 for(int i=0;i<4;i++){vec3 q=fL[i].xyz-V;float l=length(q)+.01;L+=fC[i]*(.5+9.*pow(max(dot(r,q/l),0.),24.))/(1.+l*l*7./(fL[i].w*fL[i].w));}
 vec3 o=mix(s*k.rgb*.97+vec3(.010,.016,.017)*(uTod+.15),sky,F*.85)+L+k.rgb*(sky*.30+.02)*rim;gl_FragColor=vec4(o,1.);}`,
        {},
        { fogMap: U.fogMap, uSun: U.sun, uTod: U.tod, uNight: U.night },
      );
    this.m = F.put(new T.Mesh(g, m), 17);
  }
  // один осколок. dl: через сколько появится
  add(x, y, z, vx, vy, vz, s, l, g, c, dl = 0) {
    const A = this.b.array,
      o = this.i * 16,
      t = U.time.value + dl;
    A[o] = x;
    A[o + 1] = y;
    A[o + 2] = z;
    A[o + 3] = t;
    A[o + 4] = vx;
    A[o + 5] = vy;
    A[o + 6] = vz;
    A[o + 7] = l;
    A[o + 8] = s;
    A[o + 9] = rnd();
    A[o + 10] = g;
    A[o + 11] = (4 + rnd() * 16) * (rnd() < 0.5 ? -1 : 1);
    A[o + 12] = c[0];
    A[o + 13] = c[1];
    A[o + 14] = c[2];
    A[o + 15] = 0;
    this.i = (this.i + 1) % N;
    this.q++;
    this.end = Math.max(this.end, t + l);
  }
  pile(x, z, r, y) {
    this.piles.push({ x, z, r, y, t: 9 });
    if (this.piles.length > 14) this.piles.shift();
  }
  play(k, v, x, z, o) {
    const s = this.hk.snd;
    if (!s?.play) return;
    if (!(s.rec ? s.rec(k) : s.b?.[k])) {
      // своих звуков стекла ещё нет: прежний звон
      if (k == 'shard') return;
      o = { ...o, n: 2 };
      k = 'glass';
    }
    s.play(k, v, { ...(x != null && s.near ? s.near({ x, z }) : 0), ...o });
  }
  // витрина: x y z место удара на стекле, nx nz наружу, R радиус дыры, vx vz скорость ударившего
  pane(x, y, z, nx, nz, R, vx, vz, g) {
    const n = Math.round((LITE ? 34 : 105) * Math.min(1.35, R / 2)),
      w = Math.hypot(vx, vz);
    this.play('crack', 0.7, x, z);
    this.play('glass1', 0.95, x, z, { t: 0.09 });
    this.play('glass2', 0.6, x, z, { t: 0.34 });
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283,
        r = R * Math.sqrt(rnd()),
        u = Math.cos(a) * r,
        h = Math.max(g + 0.12, y + Math.sin(a) * r * 1.05),
        big = rnd() < 0.42,
        s = big ? 0.08 + 0.17 * rnd() : 0.025 + 0.05 * rnd(),
        dl = 0.1 + r * 0.05 + (h > y ? rnd() * rnd() * 0.45 : 0), // верх держится дольше и осыпается последним
        k = dl < 0.3 ? 1 : 0.35,
        o = (1.2 + rnd() * 5) * k;
      this.add(x + nz * u + nx * 0.06, h, z - nx * u + nz * 0.06, nx * o + vx * 0.3 * k * rnd() + (rnd() - 0.5) * 2.4 * k, (rnd() * 3 - 0.4) * k, nz * o + vz * 0.3 * k * rnd() + (rnd() - 0.5) * 2.4 * k, s, 5 + rnd() * 4, g + 0.015, [0.80, 0.95, 0.93], dl);
    }
    if (!w) this.burst(x + nx * 0.25, g + 4, z + nz * 0.25, 0, 0, g, { n: 12, s: 0.05, w: 1.6, h: 0.4, sp: 1.4, up: 1, nx, nz, c: [1, 0.86, 0.62] }); // волна от взрыва бьёт и вывеску над витриной
    // стеклянная пыль на свету
    const F = this.hk.FXL;
    for (let i = 0; i < 26; i++) {
      const u = (rnd() - 0.5) * R * 1.7;
      F.spark(x + nz * u, y + (rnd() - 0.4) * R, z - nx * u, nx * (2 + rnd() * 7) + vx * 0.2, rnd() * 4, nz * (2 + rnd() * 7) + vz * 0.2, 0.35 + rnd() * 0.5, g, [0.55, 0.68, 0.72], 0.012, 0.3, 0.02);
    }
    this.pile(x + nx * 1.4, z + nz * 1.4, Math.min(2.6, R + 0.6), g);
    return w;
  }
  // облако осколков из места: окна машины, фары, остановка. o: n, s размер, sp разлёт, c цвет
  burst(x, y, z, vx, vz, g, o = {}) {
    const n = Math.round((o.n || 24) * (LITE ? 0.4 : 1)),
      sp = o.sp || 3;
    for (let i = 0; i < n; i++)
      this.add(
        x + (rnd() - 0.5) * (o.w || 0.6),
        y + (rnd() - 0.5) * (o.h || 0.3),
        z + (rnd() - 0.5) * (o.w || 0.6),
        vx * (0.45 + rnd() * 0.45) + (rnd() - 0.5) * sp * 2 + (o.nx || 0) * (1 + rnd() * 3),
        rnd() * (o.up || 3),
        vz * (0.45 + rnd() * 0.45) + (rnd() - 0.5) * sp * 2 + (o.nz || 0) * (1 + rnd() * 3),
        (o.s || 0.05) * (0.45 + rnd() * rnd() * 1.6),
        4 + rnd() * 4,
        g + 0.012,
        o.c || [0.82, 0.95, 0.92],
        rnd() * 0.05,
      );
  }
  // все окна машины разом
  windows(c) {
    const V = this.hk.vOf(c),
      g = V?.g;
    if (!g) return;
    const e = V.root.matrixWorld.elements,
      ey = g.eye || [0.3, 1, 0],
      p = c.wr ? c.wr.p : [c.x, this.hk.yOf(c), c.z],
      vx = c.wr ? c.wr.v[0] : c.vx,
      vz = c.wr ? c.wr.v[2] : c.vz,
      gy = this.hk.gnd(p[0], p[2]),
      H = g.H * 0.8,
      at = (x, y, z) => [e[12] + e[0] * x + e[4] * y + e[8] * z, e[13] + e[1] * x + e[5] * y + e[9] * z, e[14] + e[2] * x + e[6] * y + e[10] * z],
      go = (x, y, z, n, w, ox, oz) => {
        const q = at(x, y, z);
        this.burst(q[0], Math.max(q[1], gy + 0.2), q[2], vx, vz, gy, { n, w, h: 0.25, s: 0.045, sp: 2.4, up: 4, nx: e[0] * ox + e[8] * oz, nz: e[2] * ox + e[10] * oz, c: [0.62, 0.74, 0.74] });
      };
    go(0, H, ey[2] + 0.75, 46, 1.0, 0, 1);
    go(0, H, ey[2] - 1.1, 34, 0.9, 0, -1);
    go(0.78, H, ey[2], 18, 0.6, 1, 0);
    go(-0.78, H, ey[2], 18, 0.6, -1, 0);
    this.play('glass1', 0.85, p[0], p[2]);
    this.pile(p[0] + vx * 0.35, p[2] + vz * 0.35, 1.8, gy);
  }
  // фара или фонарь с той стороны, куда ударили
  lamp(c, front) {
    const V = this.hk.vOf(c);
    if (!V) return;
    const e = V.root.matrixWorld.elements,
      L = V.g.L[front ? 0 : 1] * 0.93,
      sd = rnd() < 0.5 ? 0.62 : -0.62,
      g = this.hk.gnd(c.x, c.z);
    this.burst(e[12] + e[0] * sd + e[8] * L, e[13] + 0.62, e[14] + e[2] * sd + e[10] * L, c.vx, c.vz, g, { n: 16, s: 0.035, w: 0.3, sp: 2, c: front ? [0.92, 0.97, 1] : [1, 0.16, 0.12] });
    this.play('glass1', 0.4, c.x, c.z, { r: 1.35 });
  }
  // остановка и другое стеклянное, что сбили
  box(q, vx, vz) {
    for (let i = 0; i < 4; i++) this.burst(q.x + (rnd() - 0.5) * q.a * 1.4 * q.c, q.y + 0.6 + rnd() * 1.5, q.z - (rnd() - 0.5) * q.a * 1.4 * q.n, vx, vz, q.y, { n: 26, s: 0.085, w: 1.1, h: 0.9, sp: 2.6, up: 4 });
    this.play('glass1', 0.9, q.x, q.z);
    this.pile(q.x, q.z, 2.4, q.y);
  }
  // взрыв рядом с витринами: волна выбивает их по очереди, ближние раньше
  wave(x, y, z, R, k) {
    const G = this.hk.G;
    if (!G || k < 0.45) return;
    const e = G.loc(x, z);
    if (e.a > 26) return;
    for (const sd of [1, -1])
      for (let u = -R; u <= R; u += 4.4) {
        const j = (((e.i + Math.round(u / G.ds)) % G.N) + G.N) % G.N,
          d = (G.wl[j] + 0.4) * sd,
          X = G.x[j] + G.tz[j] * d,
          Z = G.z[j] - G.tx[j] * d,
          D = Math.hypot(X - x, Z - z);
        if (D > R * 1.25) continue;
        const w = this.hk.what(X, Z);
        if (w.k != 'glass' || !w.face) continue;
        this.later.push({ t: 0.05 + D / 95 + rnd() * 0.05, w, x: X, z: Z, y: G.gy(X, Z), h: 7 + 14 * k * (1 - D / (R * 1.4)) });
      }
    this.later.sort((a, b) => a.t - b.t);
    if (this.later.length > 7) this.later.length = 7;
  }

  // трещины поверх экрана владелец попросил убрать совсем: стекло бьётся только в самом мире
  crack() {}
  over() {}
  brew() {
    return [];
  }
  warm() {}

  // ---------- шаг игры
  update(dt) {
    const h = this.hk,
      P = h.P,
      cam = h.cam.position,
      t = U.time.value;
    for (let i = 0; i < this.later.length; i++) {
      const e = this.later[i];
      if ((e.t -= dt) > 0) continue;
      this.later.splice(i--, 1);
      h.smash(e.w, e.x, e.z, e.y, e.h, { vx: 0, vz: 0 });
    }
    const wheels = [P, ...h.riv];
    for (const c of wheels) {
      const V = h.vOf(c),
        q = V?.cr;
      const near = Math.abs(c.x - cam.x) + Math.abs(c.z - cam.z) < 130;
      if (c.wr && !c.gw) {
        c.gw = 1;
        if (near && !c.hid) this.windows(c);
      } else if (!c.wr && c.gw) c.gw = 0;
      const d = c.dmg || 0,
        dd = d - (c.gd ?? d);
      if (dd > 0.09 && !c.wr && near) this.lamp(c, rnd() < 0.6);
      c.gd = d;
      if (q) {
        // целое, треснуло от ударов, вылетело при гибели
        const a = c.wr ? 1 : cl((d - 0.3) / 0.6, 0, 0.85);
        if (q.x !== a || q.w !== (c.wr ? 1 : 0)) q.set(a, q.y || rnd() + 0.01, q.z || rnd() + 0.01, c.wr ? 1 : 0);
      }
    }
    // крошка хрустит под колёсами и летит из-под них
    for (let i = 0; i < this.piles.length; i++) {
      const p = this.piles[i];
      if ((p.t -= dt) <= 0) {
        this.piles.splice(i--, 1);
        continue;
      }
      for (const c of wheels) {
        if (c.wr || c.hid || (c.alt || 0) > 0.2 || t - (c.gk ?? -9) < 0.11) continue;
        const v = Math.hypot(c.vx || 0, c.vz || 0);
        if (v < 2 || Math.hypot(c.x - p.x, c.z - p.z) > p.r + 1.1) continue;
        c.gk = t;
        this.play('shard', cl(0.34 + v * 0.008, 0, 0.75), c === P ? null : c.x, c.z, { r: 0.85 + rnd() * 0.4 });
        const s = Math.sin(c.yaw),
          k = Math.cos(c.yaw),
          sd = rnd() < 0.5 ? 0.8 : -0.8;
        this.burst(c.x - s * 1.3 + k * sd, p.y + 0.06, c.z - k * 1.3 - s * sd, c.vx * 0.5, c.vz * 0.5, p.y, { n: 5, s: 0.035, w: 0.25, h: 0.05, sp: 2, up: 3.4 });
      }
    }
  }
  draw() {
    const t = U.time.value,
      F = this.hk.FXL;
    if (this.q) {
      const n = Math.min(this.q, N),
        b = this.b,
        i0 = (this.i - n + N) % N;
      b.clearUpdateRanges();
      if (i0 + n <= N) b.addUpdateRange(i0 * 16, n * 16);
      else {
        b.addUpdateRange(i0 * 16, (N - i0) * 16);
        b.addUpdateRange(0, (i0 + n - N) * 16);
      }
      b.needsUpdate = true;
      this.q = 0;
    }
    const on = this.end > t;
    this.m.visible = on;
    this.m.geometry.instanceCount = N;
    if (on) F.need = true; // осколки преломляют то, что за ними: нужен снимок кадра
  }
  reset() {
    this.b.array.fill(0);
    this.b.clearUpdateRanges();
    this.b.needsUpdate = true;
    this.end = -9;
    this.piles.length = this.later.length = 0;
    for (const q of SU.uBt.value) q.set(-99, 0, 0, 0);
  }
}
