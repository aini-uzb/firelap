// Оружие: семь способностей, до трёх зарядов в запасе. Подобрал значок на дороге, навёл, выстрелил вперёд или назад
import * as T from 'three';
import { frame, locate, groundY, HALF } from './sim.js';
import { along, midAt, hidden, cover, rock, lane, forkAt } from './forks.js';
import { glyphs } from './tile.js';
import { Warn } from './warn.js';
import { balls, hull, ballNet, ballRing, rayNet, posAt } from './contact.js';
export const ARMS = [
  { n: 'Очередь', t: 'три выстрела вперёд, X бьёт веером назад', c: [2.6, 0.95, 0.1], h: '#ff9a1a' },
  { n: 'Таран', t: 'сносит машину, X катит широкое ядро назад', c: [2.9, 0.2, 0.85], h: '#ff2e7e' },
  { n: 'Разряд', t: 'догоняет на любом расстоянии, X бьёт двоих сзади', c: [0.14, 0.75, 2.9], h: '#2f8bff' },
  { n: 'Аптечка', t: '+45 здоровья', c: [0.15, 2.2, 0.6], h: '#25e07a' },
  { n: 'Мина', t: 'летит под колёса тому, кто впереди, X роняет сзади', c: [2.8, 0.2, 0.08], h: '#ff3b2e' },
  { n: 'Щит', t: 'держит любой удар, X ещё и толкает задних', c: [0.75, 1.7, 2.4], h: '#7fd8ff' },
  { n: 'Волна', t: 'отбрасывает всех вокруг, X бьёт далеко назад', c: [2.3, 1.65, 0.1], h: '#ffd21a' },
  { n: 'Гроза', t: 'молнии перед лидером, X бьёт прямо за тобой', c: [0.75, 0.45, 2.8], h: '#8a6bff' },
  { n: 'Воронка', t: 'засасывает всех и взрывается, X бросает назад', c: [1.9, 0.28, 2.7], h: '#d43bff' },
  { n: 'Фантом', t: 'четыре секунды сквозь всё', c: [0.12, 2.2, 1.6], h: '#19f0c0' },
  { n: 'Масло', t: 'лужи под колёса передним, X льёт за собой', c: [2.2, 1.25, 0.3], h: '#ffb84a' },
  { n: 'Рой', t: 'шесть малых ракет, сами разбирают цели', c: [0.95, 2.4, 0.15], h: '#9cf01f' },
  { n: 'Комета', t: 'четыре секунды летишь огнём и сносишь всех', c: [3.0, 0.85, 0.1], h: '#ff5a14' },
  { n: 'Луч', t: 'жжёт всё впереди, X бьёт назад', c: [0.15, 1.9, 2.6], h: '#1fe4ff' },
  { n: 'Сетка', t: 'электросетка поперёк дороги впереди, X ставит сзади', c: [0.35, 0.7, 3.0], h: '#4f7dff' },
  { n: 'Дракон', t: 'летит вдоль дороги и сбивает по очереди до четырёх машин, X назад', c: [3.0, 0.22, 2.2], h: '#ff2ad0' },
];
// что чаще лежит на дороге
const POOL = [15, 0, 0, 0, 1, 1, 2, 2, 4, 4, 5, 5, 6, 6, 7, 8, 8, 9, 9, 10, 10, 11, 11, 11, 12, 12, 13, 13, 14, 14];
const DODGE = [0.14, 0.48, 0.76, 0.93];
// Знаки способностей рисует tile.js: лента из шестнадцати, вверх значит вперёд по ходу машины
export const icons = glyphs;
const V = new T.Vector3(),
  F = {},
  cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const DM = [
  // sp скорость, life сколько летит, h как резко доворачивает, r на каком расстоянии от машины считается попаданием
  { sp: 146, life: 2.8, h: 3, r: 3.1 },
  { sp: 90, life: 6.2, h: 4.2, r: 4.1 },
  { sp: 108, life: 5.2, h: 5.8, r: 3.7 },
];
// соперники по уровням (новички, гонщики, профи, легенды): как резко их снаряд доворачивает на тебя, как часто выстрел точный, во сколько раз дальше видят
const AIM = [0.8, 0.9, 1.35, 1.9],
  THINK = [2.4, 1.7, 0.5, 0.18], // сколько секунд думает, прежде чем применить взятое
  HOLD = [0.9, 0.65, 0.2, 0.08], // и сколько держит цель на прицеле перед выстрелом
  SURE = [0.45, 0.66, 0.84, 0.92], // какая доля выстрелов идёт точно (замер: tools/phys/metko.mjs); у тебя 0,94–0,98
  SEE = [1.2, 1.5, 1.9, 2.3],
  // мина и сетка лежат, пока в них не попадут; чтобы трасса не превратилась в свалку, у каждого лежит не больше стольких, старая пропадает первой
  KEEP = { mine: 8, wall: 3 },
  FOREVER = 1e9;
// своё не вредит: мина, лужа и сеть всегда помнят хозяина и пропускают его
const OWN = 1e9;
// Прочность: при встрече двух чужих предметов обе стороны теряют меньшее из двух чисел (clash). Урон уцелевшего прежний.
// Лёгкая ракета, разряд, ракета Роя и мина в полёте 1; ядро Тарана и голова Дракона 3; у Сетки три нити; Волна снимает 2 один раз.
// Те же числа показывает справочник (book.js)
export const HP = { shot: 1, core: 3, drg: 3, mine: 1, wall: 3, wave: 2 };
// виды летящего: 0 снаряд, 1 дракон, 2 мина. R и V круг встречи по дороге и по высоте, N насколько широк для сетки, W запас у фронта волны
const KD = [
    { R: 1.5, V: 0.8, N: 0.35, W: 1 },
    { R: 2.25, V: 1.2, N: 1.1, W: 1.2 },
    { R: 0.75, V: 0.6, N: 0.3, W: 0 },
  ],
  TICK = 0.2, // луч жжёт раз в столько секунд, и у него и у сетки один счёт
  NETON = 0.25; // машину сетка ловит чуть позже, чем раскрылась; снаряд сразу
let CID = 0;
export class Arms {
  // hk: что оружие просит у игры. Для встреч: stop(e) показать перехват, civAt и civ машины города, poke тяжёлый снаряд толкает вещи у дороги;
  // для комнаты: room() мы в комнате, peer(c) чья машина, who и whom номер гонщика и обратно, sent вернёт номер выстрела, clash весть о встрече
  constructor(scene, trk, U, hk) {
    this.T = trk;
    trk.ak = () => (this.on ? this.road : []); // соперники целятся только в то, что лежит на самой дороге
    this.hk = hk;
    this.items = [];
    this.shots = [];
    this.wn = new Warn(this);
    this.threats = []; // что сейчас летит в тебя и точно попадёт: считает warn.js, показывают hud.js и main.js
    this.mines = [];
    this.waves = [];
    this.zones = [];
    this.ice = [];
    this.holes = [];
    this.beams = [];
    this.walls = [];
    this.fly = [];
    this.drg = [];
    this.nid = 0; // постоянные номера снарядов, мин, сеток и волн: при равном времени первым считается меньший
    this.ct = null; // выстрел, из которого сейчас всё вылетает
    this.en = 0;
    this.evs = []; // последние встречи: { n, a, b, k, x, y, z }
    this.done = new Map(); // какие встречи уже посчитаны (своя или весть друга): вторая такая же ничего не снимает
    this.owe = new Map(); // весть пришла раньше самого снаряда: сколько с него снять, когда он появится
    this.gone = new Set(); // номера погашенного: удар такого снаряда, пришедший по сети, не считается
    trk.haz = [];
    this.on = true;
    this.R = Math.random;
    this.t = 0;
    this.last = -9;
    // ряды значков поперёк дороги, аптечки лежат отдельно, рядом с нитро
    const L = trk.L,
      far = (s, p = 26) =>
        !trk.ramps.some(r => {
          const g = s - r.s;
          return g > -p && g < r.L + p + 34;
        });
    let n = 0;
    for (let s = 230; s < L - 130; s += 250) {
      let q = s;
      for (let i = 0; i < 14 && !far(q); i++) q += 8;
      if (q > L - 120) break;
      const f = frame(trk, q, {}),
        w = HALF * 0.56;
      n++;
      const row = n % 3 == 0 ? [-1] : n % 3 == 1 ? [-1, -1, -1] : [-1, -1];
      row.forEach((k, i) => {
        const d = row.length == 1 ? (n % 2 ? 1 : -1) * w * 0.8 : row.length == 2 ? (i ? 1 : -1) * w * 0.7 : (i - 1) * w;
        this.items.push({
          x: f.x + f.tz * d,
          z: f.z - f.tx * d,
          y: groundY(f, d) + 1.35,
          s: q,
          d,
          k,
          t: k < 0 ? 0 : k,
          off: 0,
          p: n * 1.7 + i,
          g: n,
          ox: 0,
          oz: 0,
        });
      });
    }
    this.road = this.items.slice();
    // короткие пути: по два ряда на каждом, на крышах тоже. h это высота настила, с нижнего этажа такую плитку не взять
    for (const D of trk.dia || []) {
      const b = D.b,
        u0 = b.roof ? b.r1 + 12 : b.ua + 14,
        u1 = b.roof ? b.r2 - 34 : b.ub - 22,
        far_ = u1 - u0 > 90;
      for (const u of far_ ? [u0 + (u1 - u0) * 0.22, u0 + (u1 - u0) * 0.8] : [(u0 + u1) / 2]) {
        const i = Math.max(1, Math.min(b.pts.length - 2, Math.round(u / b.st))),
          p = b.pts[i],
          h = b.h(p[2]);
        n++;
        for (const e of [-1, 1]) {
          const x = p[0] + p.t[1] * e * 2.7,
            z = p[1] - p.t[0] * e * 2.7;
          this.items.push({ x, z, y: trk.gy(x, z) + h + 1.35, h, s: (D.s0 + (D.s1 - D.s0) * (p[2] / b.L)) % L, d: D.d0, br: b, k: -1, t: 0, off: 0, p: n * 1.7 + e, g: n, ox: 0, oz: 0 });
        }
      }
    }
    // вторая дорога развилки: тоже два ряда
    for (const F of trk.forks || [])
      for (const u of [0.32, 0.68]) {
        const q = (F.s0 + F.len * u) % L,
          f = frame(trk, q, {}),
          c = midAt(trk, F, q);
        n++;
        for (const e of [-1, 1]) {
          const d = c + e * 2.4;
          this.items.push({ x: f.x + f.tz * d, z: f.z - f.tx * d, y: groundY(f, d) + 1.35, s: q, d, k: -1, t: 0, off: 0, p: n * 1.7 + e, g: n, ox: 0, oz: 0 });
        }
      }
    const NI = 48,
      g = new T.InstancedBufferGeometry(),
      b = new T.PlaneGeometry(1, 1);
    g.index = b.index;
    g.attributes.position = b.attributes.position;
    g.attributes.uv = b.attributes.uv;
    this.ia = new T.InstancedBufferAttribute(new Float32Array(NI * 4), 4);
    this.ib = new T.InstancedBufferAttribute(new Float32Array(NI * 4), 4);
    g.setAttribute('a', this.ia);
    g.setAttribute('b', this.ib);
    g.instanceCount = 0;
    this.NI = NI;
    // Значок: светящаяся плитка из цветного стекла, как заряды у бампера, внутри живая эмблема из той же ленты, что и в приборах (hudgl.js).
    // Плитка покачивается, видно её толщину; под ней пятно и тонкий столб света, поэтому её видно издалека
    this.im = new T.Mesh(
      g,
      hk.fx.mat(
        `attribute vec4 a,b;varying vec2 e;flat varying vec4 O;flat varying vec4 k;varying float vz;void main(){e=position.xy*2.*vec2(1.5,2.3)+vec2(0.,.75);k=b;O=a;vec4 p=viewMatrix*vec4(a.xyz,1.);p.xy+=e*a.w;vz=-p.z;gl_Position=projectionMatrix*p;}`,
        `uniform sampler2D m;uniform vec4 gd;varying vec2 e;flat varying vec4 O;flat varying vec4 k;varying float vz;
float rb(vec2 q,float b,float r){q=abs(q)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float LD;vec4 em(float row,float f,vec2 uv){if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return vec4(0.);float a0=floor(f),b0=mod(a0+1.,gd.x);uv.y=1.-uv.y;vec2 h=vec2(.006);uv=clamp(uv,h,1.-h);vec4 c=mix(textureLod(m,(vec2(mod(a0,gd.x),row)+uv)/gd.xy,LD),textureLod(m,(vec2(b0,row)+uv)/gd.xy,LD),fract(f));return vec4(pow(c.rgb,vec3(2.2)),c.a);}
void main(){if(ez(gl_FragCoord.xy*rs)<vz-O.w*.4)discard;float id=floor(k.w+.02),ds=clamp((k.w-id)*1.02,0.,1.),ph=O.x*.31+O.z*.17;vec3 C=k.rgb/max(k.r,max(k.g,k.b));
 LD=clamp(log2(200.*vz/(1.9*O.w*pxk)),0.,4.);float yw=.62*sin(t*1.25+ph),cy=cos(yw),sy=sin(yw);vec2 q=vec2(e.x/cy,e.y);float d=rb(q,.92,.25);float aa=2.4/max(O.w*pxk/vz,1.);float in_=smoothstep(aa,-aa,d);
 /* торец: та же форма, сдвинутая вглубь */ float d2=rb(vec2((e.x+sy*.2)/cy,e.y),.92,.25);float sd=smoothstep(aa,-aa,d2)*(1.-in_);
 vec3 o=vec3(0.);float A=0.;
 float n=textureLod(nse,q*.16+vec2(t*.03,-t*.05)+ph,0.).r;vec3 g=C*(.03+.16*smoothstep(1.,-1.,q.y))+C*exp(-dot(q+vec2(0.,1.2),q+vec2(0.,1.2))*1.7)*.75+C*smoothstep(.45,.9,n)*.16;
 float sh=smoothstep(.16,.0,abs(fract(t*.33+ph*.1)*3.6-1.8-(q.x*.7-q.y*.6)));g+=(C*.5+.5)*sh*.45;float ln=smoothstep(.075+aa,.045-aa,abs(d+.04));g=mix(g,mix(C,vec3(1.),.55)*1.7,ln);g+=C*exp(-abs(d)*12.)*.9;
 o=g*in_;A=in_*mix(.72,1.,ln);o+=mix(C*.55,vec3(1.),.12)*sd*.9;A=max(A,sd*.9);
 /* эмблема чуть впереди стекла */ vec2 uv=vec2((e.x-sy*.16)/mix(cy,1.,.35),e.y)/2.06+.5;float f=mod(t*16.+ph*7.,gd.x);vec4 c=vec4(0.);
 if(id<.5){for(int i=0;i<3;i++){vec4 z=em(0.,mod(f+float(i)*5.,gd.x),(uv-.5-vec2(float(i-1)*.27,float(i-1)*.16))*1.55+.5);c=z+c*(1.-z.a);}}else c=em(id,f,uv);
 o=o*(1.-c.a)+c.rgb*1.45;A=max(A,c.a);
 if(ds>0.){float w=textureLod(nse,q*.42+ph,0.).r;float cut=ds*1.05;float hot=smoothstep(.14,.0,abs(w-cut))*in_;float on=step(cut,w);o*=on;A*=on;o+=mix(C,vec3(1.),.4)*hot*1.6;}
 float gl=exp(-max(d,0.)*3.2)*(1.-in_)*smoothstep(1.49,.98,abs(e.x))*smoothstep(-1.54,-.98,e.y);/* к краю полотна свет гаснет, иначе видно прямоугольник */o+=C*gl*.42*(1.-ds);
 float bm=exp(-e.x*e.x*26.)*smoothstep(3.0,.9,e.y)*smoothstep(-1.2,-.5,e.y)*(1.-A)*(1.-ds);o+=C*bm*.20*(.75+.25*sin(e.y*18.-t*5.));
 float al=smoothstep(2.6,6.5,vz);/* у самой камеры плитка тает, чтобы не вставала во весь экран */if(max(A,max(o.r,max(o.g,o.b)))<.004)discard;gl_FragColor=vec4(o*al*mix(1.35,1.,A)*ek,A*al);}`,
        {},
        { m: { value: null }, gd: { value: new T.Vector4(1, 16, 0, 0) } },
      ),
    );
    this.im.frustumCulled = false;
    this.im.renderOrder = 19;
    hk.fx.scene.add(this.im);
  }
  reset(on) {
    this.on = on;
    this.shots.length =
      this.mines.length =
      this.waves.length =
      this.zones.length =
      this.ice.length =
      this.holes.length =
      this.beams.length =
      this.walls.length =
      this.fly.length =
      this.drg.length =
        0;
    this.evs.length = 0;
    this.ct = null;
    this.done.clear();
    this.owe.clear();
    this.gone.clear();
    this.T.haz.length = 0;
    this.wn.reset();
    this.threats = [];
    for (const e of this.items) {
      e.off = 0;
      e.on = 9;
      if (e.k < 0) e.t = POOL[(this.R() * POOL.length) | 0];
    }
    for (const c of this.hk.cars()) {
      c.arm = [];
      c.fcd = (6 + this.R() * 6) * [1, 1, 0.5, 0.25][this.hk.lvl?.() ?? 1];
      c.rwT = c.mag = c.sct = c.emp = c.sh = c.shH = c.fan = c.icy = c.ics = c.ev = c.com = 0;
    }
    this.im.visible = on;
    this.lock = null;
    this.last = -9;
    this.q = [];
  }
  give(c, k) {
    if (k == 3) {
      if (!(c.dmg > 0.02) && c.me) return false;
      c.dmg = Math.max(0, (c.dmg || 0) - 0.45);
      return true;
    }
    if (c.arm.length >= 3) return false;
    c.arm.push(k);
    if (!c.me) c.fcd = Math.max(c.fcd || 0, THINK[this.hk.lvl?.() ?? 1] * (0.6 + 1.1 * this.R())); // сначала подумает
    return true;
  }
  // цель: ближе к прицелу важнее, чем ближе по расстоянию
  aim(c, back = 0, maxD = 190, cone = 0.42) {
    let best = null,
      bs = 1e9;
    const h = c.yaw + (back ? Math.PI : 0),
      sx = Math.sin(h),
      sz = Math.cos(h);
    for (const o of this.hk.cars()) {
      if (o === c || o.wr || o.out || o.hid || o.ghost > 0 || o.smk > 0 || hidden(this.T, c, o)) continue;
      const dx = o.x - c.x,
        dz = o.z - c.z,
        D = Math.hypot(dx, dz);
      if (D > maxD || D < 3) continue;
      const a = Math.acos(cl((dx * sx + dz * sz) / D, -1, 1));
      if (a > cone + 6 / D) continue;
      const s = D * (1 + a * 5);
      if (s < bs) {
        bs = s;
        best = o;
      }
    }
    return best;
  }
  // сколько метров по трассе до машины o, вперёд это плюс
  gapTo(c, o) {
    const L = this.T.L;
    let g = (o.s || 0) - (c.s || 0);
    if (g > L / 2) g -= L;
    if (g < -L / 2) g += L;
    return g;
  }
  drop(c, j = 0) {
    if (!c.arm?.length || j >= c.arm.length) return -1;
    const k = c.arm.splice(j, 1)[0];
    if (!c.arm.includes(0)) c.mag = 0;
    return k;
  }
  // цель под конкретный заряд: Очередь и Таран берут далеко, Разряд ищет ближайшего по трассе хоть за километр
  tgt(c, k, back) {
    const o = this.aim(c, back, [430, 520, 600][k], [0.46, 0.46, 0.55][k]);
    if (o) return o;
    const lim = [320, 650, 1e9][k];
    let b = null,
      bg = 1e9;
    for (const q of this.hk.cars()) {
      if (q === c || q.wr || q.out || q.hid || q.hunt || q.ghost > 0 || !isFinite(q.dist) || cover(this.T, c, q)) continue;
      const g = (q.dist - c.dist) * (back ? -1 : 1);
      if (g > 3 && g < bg && g < lim) {
        bg = g;
        b = q;
      }
    }
    return b;
  }
  fire(c, back = 0, tg, j = 0) {
    if (!this.on || !c.arm?.length || c.wr) return false;
    if (c.me && c.arm[j] === 0 && c.sct > this.t) return false;
    let k = c.arm[j];
    if (c.me && k === 0) {
      c.sct = this.t + 0.15;
      c.mag = (c.mag || 3) - 1;
      if (!c.mag) c.arm.splice(j, 1);
    } else c.arm.splice(j, 1);
    if (k < 3) tg = tg === undefined ? this.tgt(c, k, back) : tg;
    let z = null;
    // стреляет в тебя в упор: ствол сначала загорается, и только через четверть секунды вылет. Иначе предупредить не успеть
    const me = this.hk.cars()[0],
      soon = k < 3 && !c.me && this.inWay(c, me, tg) ? cl(0.26 - (Math.hypot(me.x - c.x, me.z - c.z) - 48) * 0.006, 0, 0.26) : 0; // полсекунды на ответ есть всегда
    const ct = this.cast(c, () => {
      if (k == 0 && !c.me) for (let i = 0; i < 3; i++) this.wait({ t: soon + i * 0.13, c, k, tg, back, soon });
      else if (soon) this.wait({ t: soon, c, k, tg, back, soon, vol: 1 });
      else if (k < 3) this.volley(c, k, tg, back);
      else if (k == 7) z = this.storm(c, back);
      else this.use(c, k, back, tg);
    });
    this.hk.shot(c, k, tg, back);
    this.say(ct, k, back, z);
    return k + 1;
  }
  // один выстрел: всё, что из него вылетит, помнит его номер. По нему друзья в комнате узнают один и тот же снаряд
  cast(c, f, n = 0, L = null) {
    const was = this.ct,
      ct = (this.ct = { c, n, i: 0, L });
    f();
    this.ct = was;
    return ct;
  }
  // рассказать друзьям о выстреле: чем, куда и в кого. Ответ сети это номер выстрела
  say(ct, k, back, z) {
    const w = this.hk.who;
    ct.n = this.hk.sent?.(ct.c, k, back, z || (w && ct.L?.length ? ct.L.map(o => w(o)) : null)) || 0;
  }
  tag(o, kd) {
    const c = this.ct;
    o.id = ++this.nid;
    if (kd != null) o.kd = kd;
    if (c) {
      o.ct = c;
      o.ci = c.i++;
    }
    return o;
  }
  // вылетит чуть позже, а номер получает сразу: порядок не зависит от частоты кадров
  wait(q) {
    if (this.icp) q.ic = this.icp;
    if (q.soon) this.err(q.c); // точный ли выстрел, решено до вспышки у ствола: о промахе датчик не кричит
    this.q.push(this.tag(q));
  }
  key(o) {
    const c = o.ct;
    return c?.n ? this.hk.peer?.(c.c) + '.' + c.n + '.' + o.ci : '';
  }
  // этот снаряд у нас уже погашен (сеткой, волной, встречным): удар от него не считается
  spent(k) {
    return this.gone.has(k);
  }
  // то, что не летит в цель
  use(c, k, back, tg, vis = 0) {
    if (k == 11) {
      // рой: разлетаются веером и делят цели
      const h = c.yaw + (back ? Math.PI : 0),
        L = this.hk
          .cars()
          .filter(o => o !== c && !o.wr && !o.out && !o.hid && !(o.ghost > 0))
          .map(o => {
            const dx = o.x - c.x,
              dz = o.z - c.z,
              D = Math.hypot(dx, dz) || 1;
            return [o, D, (dx * Math.sin(h) + dz * Math.cos(h)) / D];
          })
          .filter(q => q[1] < 520 && q[2] > 0.15)
          .sort((a, b) => a[1] * (a[0] === tg ? 0 : a[0].me ? 0.6 : 1) - b[1] * (b[0] === tg ? 0 : b[0].me ? 0.6 : 1))
          .slice(0, 3)
          .map(q => q[0]);
      if (this.ct) {
        // в комнате цели выбирает тот, кто стрелял: у всех рой летит в одних и тех же
        if (this.ct.L) L.splice(0, 9, ...this.ct.L.filter(Boolean));
        else this.ct.L = L;
      }
      // в упор предупреждает и ракета, что летит в другого, если ты у неё на пути
      const me = this.hk.cars()[0],
        way = o => o === me || this.inWay(c, me, o),
        m = !c.me && !vis && me?.me && L.some(way) ? me : null,
        soon = m ? cl(0.3 - (Math.hypot(m.x - c.x, m.z - c.z) - 60) * 0.006, 0, 0.3) : 0; // в упор: сначала предупреждение, как у очереди
      for (let i = 0; i < 6; i++)
        this.wait({
          t: soon + i * 0.07,
          c,
          k: 0,
          tg: L.length ? L[i % L.length] : null,
          back,
          vis,
          soon: m && way(L[i % L.length]) ? soon : 0,
          o: {
            vk: 11,
            hm: 1.7,
            dm: 0.62,
            sz: 0.95,
            l: 4.2,
            up: 0.5 + Math.random() * 1.6,
            dh: (i % 2 ? 1 : -1) * (0.22 + (i >> 1) * 0.22),
          },
        });
      return;
    }
    if (k == 15) {
      // дракон: вылетает из машины и идёт вдоль дороги от одного соперника к другому
      const h = c.yaw + (back ? Math.PI : 0),
        v0 = Math.max(0, c.vx * Math.sin(h) + c.vz * Math.cos(h)),
        l = locate(this.T, c.x, c.z, c.s);
      if (this.drg.length > 2) this.drg.shift();
      this.drg.push(this.tag({
        c,
        er: vis ? 0 : this.err(c),
        hp: HP.drg,
        back,
        vis,
        x: c.x + Math.sin(h) * 2.6,
        z: c.z + Math.cos(h) * 2.6,
        y: this.hk.y(c) + 1.1,
        h,
        s: l.s,
        ld: l.d,
        bq: null,
        v: v0 + 30,
        vt: v0 * 0.35 + (back ? 62 : 104),
        t: 0,
        L: back ? 3.4 : 6,
        tg: null,
        did: new Set(),
        tr: [],
        ph: this.R() * 6,
        n: 0,
      }, 1));
      return;
    }
    if (k == 12) {
      c.com = c.me ? 4 : 3.4;
      c.comW = this.t + (c.me || c.isNet ? 0 : 0.35); // разгорается: тебя соперник сносит не раньше
      c.comT = null;
      if (c.me) {
        const v = Math.sin(c.yaw) * c.vx + Math.cos(c.yaw) * c.vz,
          u = Math.max(0, Math.min(9, 104 - v));
        c.vx += Math.sin(c.yaw) * u;
        c.vz += Math.cos(c.yaw) * u;
      }
      c.comE = vis ? 0 : this.err(c);
      c.comV = vis;
      c.comD = new Set();
      c.rx = null; // кто из соперников уже решал, закрываться ли от этой кометы
      c.fcd = Math.max(c.fcd || 0, 2);
      return;
    }
    if (k == 13) {
      this.beams.push(this.tag({ c, er: vis ? 0 : this.err(c), t: (c.me || vis) && !this.hk.room?.() ? 0 : -0.42, L: 1.15, back, vis, tk: 0, tn: 0, len: 80 })); // соперник, а в комнате каждый, сначала накаляет излучатель: его видно, и датчик успевает предупредить
      return;
    }
    if (k == 14) {
      // сеть летит из машины и раскрывается поперёк дороги: вперёд под нос тому, кого догоняешь, назад сразу за кормой
      const T_ = this.T,
        v = Math.max(0, c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw)),
        t0 = back ? 0.14 : 0.36;
      tg = back ? null : tg || this.aim(c, 0, 170, 0.4);
      const g = tg ? this.gapTo(c, tg) : 0,
        far = back ? -7 : tg && g > 4 ? cl(g + (tg.speed || 0) * (t0 + 0.45) + 5, 34, 260) : v * 0.6 + 52,
        s = (((c.s + far) % T_.L) + T_.L) % T_.L,
        f = frame(T_, s, {}),
        cut = this.place(c, tg, t0 + 0.45, back ? -7 : tg ? 5 : v * 0.5 + 34, 0, 9);
      let d = along(T_, (tg || c).s, tg ? this.lead(c, tg, t0 + 0.45) : c.d || 0, s, 5),
        w = this.tag({ c, vis, bk: back, t: -t0, t0, L: FOREVER, s, d, w: 6.8, hp: HP.wall, own: OWN, did: new Set(), x: f.x + f.tz * d, z: f.z - f.tx * d, tx: f.tx, tz: f.tz });
      if (cut) Object.assign(w, { x: cut.x, z: cut.z, tx: cut.tx, tz: cut.tz, s: cut.b ? null : cut.s, d: cut.b ? d : cut.d });
      w.y = T_.gy ? T_.gy(w.x, w.z) + (T_.plat ? T_.plat(w.x, w.z) : 0) : groundY(f, d);
      // земля под краями полотна: на вираже и на бровке край выше или ниже середины
      w.g = [-1, 1].map(e => {
        const x = w.x + w.tz * w.w * e,
          z = w.z - w.tx * w.w * e;
        return cl((T_.gy ? T_.gy(x, z) + (T_.plat ? T_.plat(x, z) : 0) : groundY(f, d + w.w * e)) - w.y, -1.2, 1.2);
      });
      // откуда летит: нос или корма машины (по этим точкам рисуется полёт)
      w.x0 = c.x + Math.sin(c.yaw) * (back ? -2.2 : 2.2);
      w.z0 = c.z + Math.cos(c.yaw) * (back ? -2.2 : 2.2);
      w.y0 = this.hk.y(c) + 0.6;
      this.walls.push(w);
      this.trim(this.walls, KEEP.wall, 20);
      return;
    }
    if (k == 8) {
      const T_ = this.T,
        v0 = Math.max(0, c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw)),
        t0 = back ? 0.35 : 0.75;
      tg = tg || this.aim(c, back, 240, 0.5);
      let rng = back ? -26 : v0 * t0 + 58;
      if (tg && tg !== c) {
        let g = tg.s - c.s;
        if (g > T_.L / 2) g -= T_.L;
        if (g < -T_.L / 2) g += T_.L;
        rng = back ? Math.max(-60, g + (tg.speed || 0) * (t0 + 0.5) - 6) : cl(g + (tg.speed || 0) * (t0 + 0.35), 34, 270);
      }
      if (this.holes.length > 2) this.holes.shift();
      this.holes.push({
        c,
        to: this.place(c, tg !== c && tg, t0 + (back ? 0.5 : 0.35), tg && tg !== c ? (back ? -6 : 0) : back ? -26 : v0 * t0 + 40, this.err(c) * 0.5, 2), // короткий путь: летит прямо туда
        x0: c.x,
        z0: c.z,
        y0: this.hk.y(c),
        s0: c.s,
        s: c.s,
        d0: c.d,
        d1: tg && tg !== c ? along(T_, tg.s, this.lead(c, tg, t0 + 0.35), tg.s, 4) : along(T_, c.s, c.d, (((c.s + rng) % T_.L) + T_.L) % T_.L, 4),
        d: c.d,
        rng,
        t0,
        x: c.x,
        y: this.hk.y(c),
        z: c.z,
        t: 0,
        L: 2.7,
        R: 31,
        g: 0,
        on: 0,
        sw: this.R() < 0.5 ? -1 : 1,
        did: new Set(),
        h: this.R(),
      });
      return;
    }
    if (k == 9) {
      const t = back > 1 ? back - 1 : 4.5; // больше единицы: изюминка друга, длительность пришла по сети
      c.fan = t;
      c.ghost = Math.max(c.ghost || 0, t);
      return;
    }
    if (k == 10) {
      if (back) {
        c.ics = 5;
        c.icT = 0;
        return;
      }
      const T_ = this.T,
        v = Math.max(0, c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw));
      tg = tg || this.aim(c, 0, 130, 0.35);
      const g = tg ? this.gapTo(c, tg) : 0,
        far = g > 4 ? cl(g + (tg.speed || 0) * 0.4 + 4, 20, 190) : v * 0.55 + 20,
        d0 = g > 4 ? this.lead(c, tg, 0.4) : c.d || 0;
      for (let i = 0; i < 4; i++) {
        const p = this.place(c, tg, 0.4, (tg ? 4 : v * 0.55 + 20) + i * 11, (i % 2 ? 1.6 : -1.6) + this.err(c) * 0.5, 1.6);
        if (p) {
          this.ice.push({ c, x: p.x, z: p.z, y: p.y, s: p.s, d: p.b ? 0 : p.d, r: 4.3, t: 0, L: 9, own: OWN, did: new Set(), a: this.R() * 6.3, h: this.R() });
          continue;
        }
        const s = (((c.s + far + i * 11) % T_.L) + T_.L) % T_.L,
          f = frame(T_, s, {}),
          d = g > 4 ? along(T_, tg.s, d0, s, 3, 0, 1 - i * 0.2, i % 2 ? 1.6 : -1.6) : along(T_, c.s, d0, s, 3, 0, 1 - i * 0.2, i % 2 ? 1.6 : -1.6);
        this.ice.push({
          c,
          x: f.x + f.tz * d,
          z: f.z - f.tx * d,
          y: groundY(f, d),
          s: f.s,
          d,
          r: 4.3,
          t: 0,
          L: 9,
          own: OWN,
          did: new Set(),
          a: this.R() * 6.3,
          h: this.R(),
        });
      }
      while (this.ice.length > 20) this.ice.shift();
      return;
    }
    const sx = Math.sin(c.yaw),
      sz = Math.cos(c.yaw),
      y = this.hk.y(c);
    if (k == 5) {
      c.sh = back > 1 ? back - 1 : back ? 4.5 : 6;
      c.shT = 0;
      c.shH = 0;
      if (back === 1) this.waves.push(this.tag({ c, bk: 1, t: 0, L: 0.55, R: 8, x: c.x, z: c.z, y, did: new Set([c]) }));
    } else if (k == 6)
      // соперник рядом с тобой (и ты рядом с другом в комнате) сначала накачивает вал: иначе предупредить не успеть. Волна против летящего снаряда почти без разгона
      this.waves.push(this.tag({ c, bk: back ? 1 : 0, t: ((c.me || vis || c.net) && !this.hk.room?.()) || !this.nearMe(c, 34) || this.shots.some(p => p.tg === c && p.c !== c && Math.hypot(p.x - c.x, p.z - c.z) < 45) ? (c.me || !this.nearMe(c, 34) ? 0 : -0.14) : -0.26, L: back ? 0.75 : 0.62, R: back ? 21 : 23, x: c.x, z: c.z, y, did: new Set([c]) }));
    else if (k == 4) {
      const f = back ? -1 : 1,
        v0 = Math.max(0, c.vx * sx + c.vz * sz);
      let ly = null, // высота, на которую она ляжет: крыша короткого пути
        v = back ? v0 * 0.12 : v0 + 34,
        ux = sx,
        uz = sz;
      // вперёд мина летит 0,9 с и падает под нос тому, кто впереди
      tg = back ? null : tg || this.aim(c, 0, 130, 0.3);
      if (tg) {
        // место встречи считаем по дороге: на повороте соперник едет не прямо
        const tv = tg.speed || 0,
          TL = this.T.L,
          cu = this.place(c, tg, 0.92, 7, this.err(c) * 0.6, 1),
          q = frame(this.T, (((tg.s + tv * 0.92 + 7) % TL) + TL) % TL, {}),
          qe = this.lead(c, tg, 0.92),
          qd = this.T.forks ? along(this.T, tg.s, qe, q.s, 0.5) : cl(qe, -HALF + 0.5, HALF - 0.5), // на второй дороге развилки остаётся на ней
          px = (cu ? cu.x : q.x + q.tz * qd) - c.x,
          pz = (cu ? cu.z : q.z - q.tx * qd) - c.z,
          D = Math.hypot(px, pz) || 1;
        ly = cu?.y;
        if (tv >= 0) {
          ux = px / D;
          uz = pz / D;
          v = cl(D / 0.9, v0 + 12, v0 + 130);
        }
      }
      let vy = 1.2;
      if (!back) {
        // на спуске и подъёме бросок такой же длины: высота земли там, где мина ляжет через 0,9 с
        const T_ = this.T,
          x = c.x + sx * 3 + ux * v * 0.9,
          z = c.z + sz * 3 + uz * v * 0.9,
          l = locate(T_, x, z, c.s + v * 0.9),
          g = ly ?? (T_.gy ? T_.gy(x, z) : groundY(frame(T_, l.s, {}), l.d));
        vy = cl((g + 0.32 - y - 0.7) / 0.9 + 4.95, -9, 13);
      }
      this.mines.push(this.tag({
        c,
        hp: HP.mine,
        x: c.x + sx * 3 * f,
        z: c.z + sz * 3 * f,
        y: y + 0.7,
        s: c.s,
        vx: ux * v,
        vz: uz * v,
        vy,
        l: FOREVER,
        a: back ? 0.3 : 0.12,
        own: OWN,
        r: this.R() * 6,
        fl: 1,
      }, 2));
      this.trim(this.mines, KEEP.mine, 60);
    }
  }
  // три столба молний: E перед лидером (если первый ты сам, то перед тобой: догоняющие въедут), X прямо за тобой
  storm(c, back = 0) {
    const L =
        this.hk
          .cars()
          .filter(o => !o.out && !o.hid && !o.hunt)
          .sort((a, b) => b.dist - a.dist)[0] || c,
      T_ = this.T,
      self = back,
      L0 = back ? c : L,
      Ld = locate(T_, L.x, L.z, L.s).d,
      sg = this.R() < 0.5 ? 1 : -1,
      z = [];
    for (let i = 0; i < 3; i++) {
      const s = self ? L0.s - 20 - i * 20 : L.s + Math.max(38, (L.speed || 0) * 1.5) + i * (16 + (L.speed || 0) * 0.34),
        f = frame(T_, ((s % T_.L) + T_.L) % T_.L, {}),
        d = along(T_, L0.s, self ? (T_.forks ? L0.d || 0 : 0) : Ld, f.s, 3, 0, self ? 0 : [1, 0.7, 0.4][i], [0, 1, -1][i] * sg * 5.6 + (this.R() - 0.5) * 2);
      const p = this.place(self ? c : L, null, 0, self ? -20 - i * 20 : Math.max(38, (L.speed || 0) * 1.5) + i * (16 + (L.speed || 0) * 0.34), [0, 1, -1][i] * sg * 2.4, 2);
      if (p) z.push(p.x, p.z, p.s, p.b ? 99 : p.d); // 99: на коротком пути, высоту даёт сама крыша или проулок
      else z.push(f.x + f.tz * d, f.z - f.tx * d, f.s, d);
    }
    this.addZones(c, z);
    return z;
  }
  addZones(c, z) {
    for (let i = 0; i + 3 < z.length; i += 4) {
      const f = frame(this.T, z[i + 2], {});
      this.zones.push({
        c,
        x: z[i],
        z: z[i + 1],
        y: z[i + 3] > 98 ? this.gnd(z[i], z[i + 1]) : groundY(f, z[i + 3]),
        s: f.s,
        d: z[i + 3] > 98 ? 0 : z[i + 3],
        r: 6.4,
        t: -0.55 - i * 0.05,
        L: 6.5,
        did: new Set(),
        p: this.R() * 9,
      });
    }
    if (this.zones.length > 9) this.zones.splice(0, this.zones.length - 9);
  }
  // чужой выстрел в комнате: рисуем полёт, а попадание считает тот, кто стрелял; мины, волны и молнии каждый проверяет на себе
  // n номер этого выстрела у друга, z цели (номера гонщиков в комнате) или места молний
  remote(c, k, back, z, n = 0) {
    if (!this.on) return;
    const L = (k < 3 || k == 11) && z?.length && this.hk.whom ? z.map(i => this.hk.whom(i)) : null;
    this.cast(
      c,
      () => {
        if (k < 3) this.volley(c, k, L ? L[0] : this.tgt(c, k, back), back, 1);
        else if (k == 7) this.addZones(c, z);
        else if (k != 3 && k < ARMS.length) this.use(c, k, back, null, 1);
      },
      n,
      L,
    );
    this.hk.shot(c, k, null, back > 1 ? 0 : back);
  }
  blockd(c, k, x, y, z) {
    c.shH = 1;
    c.shP = [x, y, z]; // куда пришёлся удар: оттуда по щиту бежит круг
    c.sh = Math.max(0.25, c.sh - 1.1);
    this.boomFx(x, y, z, 5, 1);
    this.hk.block(c, k);
  }
  // вперёд бьём точно, назад каждый снаряд ведёт себя по-своему: веер, широкое ядро, два разряда
  volley(c, k, tg, back, vis = 0) {
    const ct = this.ct,
      far = ct?.L; // в комнате: цели, которые выбрал сам стрелок
    if (ct && !far) ct.L = [tg];
    if (!back) {
      this.launch(c, k, tg, 0, vis);
      return;
    }
    if (k == 0) {
      for (const q of [-1, 0, 1]) {
        const p = this.launch(c, 0, q ? null : tg, back, vis);
        p.h += q * 0.075;
        p.l = 1.25;
        p.dm = 0.55;
        p.sz = 0.8;
      }
      return;
    }
    if (k == 1) {
      const p = this.launch(c, 1, tg, back, vis);
      p.v *= 0.78;
      p.rr = 3.5;
      p.sz = 1.45;
      return;
    }
    const p = this.launch(c, 2, tg, back, vis);
    p.dm = 0.7;
    let b = null,
      bg = 1e9;
    for (const o of this.hk.cars()) {
      if (o === c || o === tg || o.wr || o.out || o.hid || o.ghost > 0) continue;
      const dx = o.x - c.x,
        dz = o.z - c.z,
        D = Math.hypot(dx, dz);
      if (D < bg && D < 240 && dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw) < 0) {
        bg = D;
        b = o;
      }
    }
    if (far) b = far[1] || null;
    else if (ct) ct.L = [tg, b];
    const q = this.launch(c, 2, b, back, vis);
    q.dm = 0.7;
    q.h += b ? 0 : 0.12;
    q.sz = p.sz = 0.85;
  }
  // точка впереди снаряда на той дороге, по которой он летит: главная или короткий путь
  onCut(x, z) {
    const G = this.T.gr;
    if (!G) return null;
    const q = G.locB(x, z);
    if (!q.b || q.a > q.b.w + 0.5) return null;
    const r = { b: q.b, k: q.k, e: q.e };
    return G.loc(x, z).a > HALF + 0.5 ? r : null;
  }
  path(P, back, n = 9) {
    const t = this.lock;
    if (!t) return [];
    const h = P.yaw + (back ? Math.PI : 0),
      l = locate(this.T, P.x, P.z, P.s),
      p = { x: P.x + Math.sin(h) * 3, z: P.z + Math.cos(h) * 3, s: l.s, ld: l.d, h, bq: this.onCut(P.x, P.z)?.b || null },
      o = [];
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d < 9) break;
      const see = !this.T.gr?.see || this.T.gr.see(p.x, p.z, t.x, t.z, 0) >= 1,
        w = see && d < 90 ? [t.x, t.z] : this.way(p, 22, t, F),
        a = Math.atan2(w[0] - p.x, w[1] - p.z),
        st = Math.min(9, d);
      p.h = a;
      p.x += Math.sin(a) * st;
      p.z += Math.cos(a) * st;
      const q = locate(this.T, p.x, p.z, p.s);
      p.s = q.s;
      p.ld = q.d;
      o.push([p.x, p.z]);
    }
    return o;
  }
  // Цель на коротком пути: снаряд сворачивает туда же у въезда. Въезд уже позади или стрелял тот, кто сам на срезке: идёт напрямую поверх домов (p.ov)
  chase(p, tg) {
    const G = this.T.gr,
      L = this.T.L,
      was = p.ov;
    p.ov = 0;
    p.to = null;
    if (!G || !tg) return;
    // уже летит поверх домов: опускается только над дорогой, иначе врежется в стену
    if (was) {
      const q = G.locB(p.x, p.z),
        road = G.loc(p.x, p.z).a < HALF - 2 || (q.b && q.a < q.b.w - 1); // locB отдаёт один общий объект: ответ берём сразу
      if (!road || this.onCut(tg.x, tg.z)) {
        p.ov = 1;
        return;
      }
    }
    const t = this.onCut(tg.x, tg.z),
      b = t?.b;
    if (!b) {
      // сам на срезке, а цель рядом на главной дороге: ждать конца срезки нельзя, пролетит мимо
      if (p.bq) {
        const u = (((tg.s - p.bq.s0) % L) + L) % L;
        if (u < p.bq.len) p.ov = 1;
      }
      return;
    }
    if (p.bq === b) {
      // оба на одной срезке: назад по ней не разворачивается
      return;
    }
    if (p.bq) {
      p.ov = 1;
      return;
    }
    const f = frame(this.T, p.s, F),
      dir = f.tx * Math.sin(p.h) + f.tz * Math.cos(p.h) >= 0 ? 1 : -1,
      e = dir > 0 ? b.s0 : b.s0 + b.len;
    let g = (((e - p.s) * dir) % L) + 0;
    if (g > L / 2) g -= L;
    if (g < -L / 2) g += L;
    const q = G.locB(p.x, p.z);
    if (q.b === b && q.k > 2 && q.a < b.w + 2.5) {
      p.bq = b; // свернул
      return;
    }
    if (g < -26) p.ov = 1;
    else {
      p.to = b;
      p.tg_ = g;
      p.td = dir;
    }
  }
  way(p, look, tg, f0) {
    const G = this.T.gr;
    if (p.ov && tg) return [tg.x, tg.z];
    // въезд близко: целимся в сам съезд
    if (p.to && !p.bq && p.tg_ < look + 34) {
      const b = p.to,
        n = Math.round((Math.max(8, look - p.tg_)) / b.st),
        q = b.pts[p.td > 0 ? Math.min(b.n, n) : Math.max(0, b.n - n)];
      return [q[0], q[1]];
    }
    const dx = Math.sin(p.h),
      dz = Math.cos(p.h);
    if (G) {
      const q = G.locB(p.x, p.z),
        b = q.b,
        ins = b && q.a < b.w + 1.5,
        k = q.k,
        e = q.e;
      if (p.bq && (!ins || p.bq !== b || k < 2 || k > b.n - 2)) p.bq = null;
      if (!p.bq && ins) {
        if (G.loc(p.x, p.z).a > HALF + 0.5) p.bq = b;
        else if (tg) {
          const t = this.onCut(tg.x, tg.z);
          if (t && t.b === b) p.bq = b;
        }
      }
      if (p.bq) {
        const t = b.pts[k].t,
          s = t[0] * dx + t[1] * dz >= 0 ? 1 : -1,
          g = b.pts[Math.max(0, Math.min(b.n, k + s * Math.round((look * 0.7) / b.st)))],
          E = cl(e, -b.w + 2, b.w - 2) * 0.5;
        return [g[0] + g.t[1] * E, g[1] - g.t[0] * E];
      }
    }
    const f = frame(this.T, p.s, f0),
      s = f.tx * dx + f.tz * dz >= 0 ? 1 : -1,
      o = frame(this.T, (((p.s + s * look) % this.T.L) + this.T.L) % this.T.L, f0),
      d = p.to ? 6 * (p.to.sg || 0) : this.T.forks ? along(this.T, p.s, p.ld, o.s, 2, tg) : cl(p.ld * 0.7 + (tg ? tg.d || 0 : p.ld) * 0.3, -HALF + 2, HALF - 2);
    return [o.x + o.tz * d, o.z - o.tx * d];
  }
  launch(c, k, tg, back, vis = 0) {
    const p = this.shell(c, k, tg, back, vis);
    if (this.qj) {
      p.qj = this.qj;
      this.qj = null;
    }
    if (this.icp) p.ic = this.icp;
    this.shots.push(this.tag(p, 0));
    return p;
  }
  // снаряд у ствола. er0 задан: это примерка датчика, выстрела ещё нет, промах уже известен
  shell(c, k, tg, back, vis, er0) {
    let h = c.yaw + (back ? Math.PI : 0);
    if (c.me && tg) {
      const D_ = DM[k],
        dx = tg.x - c.x,
        dz = tg.z - c.z,
        d = Math.hypot(dx, dz),
        t = Math.min(0.8, d / (D_.sp + 20));
      if (d < 230) h += cl(wrap(Math.atan2(dx + ((tg.vx || 0) - c.vx) * t, dz + ((tg.vz || 0) - c.vz) * t) - h), -0.42, 0.42);
    }
    const lv = this.hk.lvl?.() ?? 1;
    // профи тоже бьют с упреждением: туда, где цель окажется
    if (!c.me && !vis && tg && lv > 0) {
      const dx = tg.x - c.x,
        dz = tg.z - c.z,
        d = Math.hypot(dx, dz),
        t = Math.min(0.8, d / (DM[k].sp + 20));
      if (d < 230) h += cl(wrap(Math.atan2(dx + ((tg.vx || 0) - c.vx) * t, dz + ((tg.vz || 0) - c.vz) * t) - h), -0.4, 0.4);
    }
    // промах виден сразу: ствол смотрит мимо
    const er = er0 ?? (vis ? 0 : this.err(c)),
      rnd = er0 == null ? () => this.R() : () => 0.5;
    if (er && tg) h += cl(er / Math.max(10, Math.hypot(tg.x - c.x, tg.z - c.z)), -0.5, 0.5);
    // профи и легенды пускают в тебя снаряд, который сам идёт по дороге: дальше решает SURE, щит и рывок в занос
    const ace = !c.me && !vis && lv > 1 && tg?.me;
    const sx = Math.sin(h),
      sz = Math.cos(h),
      D = DM[k],
      v0 = Math.max(0, c.vx * sx + c.vz * sz);
    const b0 = back ? 0.3 : 2.9,
      p_ = {
        c,
        k,
        tg,
        x: c.x + sx * b0,
        z: c.z + sz * b0,
        y: this.hk.y(c) + (back ? 1 : 0.62),
        h,
        v: v0 + D.sp * 1.12,
        s: c.s,
        l: c.me || vis || ace || (lv > 0 && k == 2 && tg) ? (k == 2 && tg ? 30 : D.life * 1.75) : D.life * (lv > 0 ? 1.4 : 1),
        fr: ace || (k == 2 && tg && (c.me || vis || lv > 0)) ? 1 : 0,
        back,
        // в комнате промах по жребию друг увидел бы попаданием: там решают только руль и защита
        win: c.me ? this.hk.room?.() || rnd() < (Math.hypot(tg ? tg.x - c.x : 0, tg ? tg.z - c.z : 0) < 55 ? 0.98 : 0.94) : vis ? true : !er,
        mz: er ? Math.sign(er) : rnd() < 0.5 ? -1 : 1,
        er,
        tr: [],
        ph: rnd() * 9,
        vis,
        hp: k == 1 ? HP.core : HP.shot,
        rx: new Map(),
      };
    if (c.dmK) p_.dm = c.dmK; // у полиции очереди слабее: её много
    return p_;
  }
  // цель соперника: профи видят дальше и охотнее бьют по тебе, если ты едешь впереди. back: смотрит назад
  pick(c, k, back, maxD, cone, lv) {
    const t = this.aim(c, back, maxD * SEE[lv], cone);
    if (lv < 1) return t;
    const m = this.hk.cars()[0];
    if (!m.me || t === m || m.wr || m.out || m.hid || m.ghost > 0 || m.smk > 0 || cover(this.T, c, m)) return t;
    const g = (m.dist - c.dist) * (back ? -1 : 1),
      far = [260, 420, 1100][k] ?? maxD * SEE[lv];
    if (!(g > 5) || g > far) return t;
    if (lv > 1 && !c.foc && !c.hunt && t) return t; // в тебя сейчас целятся другие
    // по прямой видно не всегда: Таран и Разряд сами идут по дороге, Очереди нужен прямой выстрел
    if (k == 0 && Math.abs(wrap(Math.atan2(m.x - c.x, m.z - c.z) - c.yaw - (back ? Math.PI : 0))) > 0.3 + 8 / Math.max(g, 8)) return t;
    if (!t) return m;
    return g * [1, 0.55, 0.3, 0.12][lv] < Math.hypot(t.x - c.x, t.z - c.z) ? m : t;
  }
  // c стреляет в o и заденет m: это он сам или он на линии выстрела, перед целью или сразу за ней
  inWay(c, m, o) {
    if (!m?.me || m.wr || !o) return false;
    if (o === m) return true;
    const t = Math.min(0.6, Math.hypot(o.x - c.x, o.z - c.z) / 160), // снаряд ведёт с упреждением
      x = o.x - c.x + ((o.vx || 0) - c.vx) * t,
      z = o.z - c.z + ((o.vz || 0) - c.vz) * t,
      D = Math.hypot(x, z) || 1,
      a = m.x - c.x,
      b = m.z - c.z,
      f = (a * x + b * z) / D;
    return f > -4 && f < 60 && Math.abs(a * z - b * x) / D < 6; // борт о борт тоже: ракета рождается почти у тебя
  }
  // ты ближе стольких метров
  nearMe(c, D) {
    const L = this.hk.cars(),
      ok = m => m && m !== c && !m.wr && !m.out && !m.hid && Math.hypot(m.x - c.x, m.z - c.z) < D;
    return c.me ? L.some(m => m.isNet && ok(m)) : L[0]?.me && ok(L[0]); // сам в комнате: рядом ли друг
  }
  // где вбок окажется цель через t секунд, если едет как едет. Твоя ловушка знает это всегда, у соперников умение растёт с уровнем
  lead(c, o, t) {
    const T_ = this.T,
      f = o.f,
      d = o.d || 0;
    if (!f || o.vx == null) return d;
    let w = o.vx * f.tz - o.vz * f.tx;
    if (T_.forks && lane(T_, o.s, d)) {
      const F = forkAt(T_, o.s);
      w -= ((midAt(T_, F, o.s + 3) - midAt(T_, F, o.s - 3)) / 6) * (o.vx * f.tx + o.vz * f.tz);
    }
    return d + ((w * (1 - Math.exp(-2 * t))) / 2) * (c.me || c.isNet ? 1 : [0, 0.4, 0.8, 1][this.hk.lvl?.() ?? 1]) + this.err(c) * 0.75;
  }
  // место для ловушки на коротком пути (проулок, крыша): где цель tg будет через t секунд и ещё m метров по ходу, e метров вбок, W отступ от края.
  // Без цели отсчёт от самого c. Путь кончился: дальше большая дорога. Тот, от кого считаем, не на коротком пути: null
  place(c, tg, t, m, e = 0, W = 2) {
    const T_ = this.T,
      o = tg || c,
      cut = this.onCut(o.x, o.z);
    if (!cut) return null;
    const q = cut.b,
      t0 = q.pts[cut.k].t,
      sg = t0[0] * Math.sin(o.yaw) + t0[1] * Math.cos(o.yaw) >= 0 ? 1 : -1,
      k = cut.k + (sg * ((tg ? (tg.speed || 0) * t : 0) + m)) / q.st;
    if (k >= 0 && k <= q.n) {
      const g = q.pts[Math.round(k)],
        l = cl(cut.e + e, -Math.max(0, q.w - W), Math.max(0, q.w - W)),
        x = g[0] + g.t[1] * l,
        z = g[1] - g.t[0] * l;
      return { x, z, y: this.gnd(x, z), tx: g.t[0], tz: g.t[1], s: (((q.s0 + (q.len * k) / q.n) % T_.L) + T_.L) % T_.L, d: l, b: q };
    }
    const over = (sg > 0 ? k - q.n : -k) * q.st,
      f = frame(T_, (((sg > 0 ? q.s0 + q.len + over : q.s0 - over) % T_.L) + T_.L) % T_.L, {}),
      d = cl(cut.e + e, -HALF + W + 1, HALF - W - 1);
    return { x: f.x + f.tz * d, z: f.z - f.tx * d, y: groundY(f, d), tx: f.tx, tz: f.tz, s: f.s, d };
  }
  // меткость соперника решается один раз на весь выстрел: 0 точный, иначе на столько метров вбок он промахнётся. SURE по уровням
  err(c) {
    const q = this.ct;
    if (c.me || c.isNet || !q) return 0;
    if (q.er == null) q.er = this.R() < SURE[this.hk.lvl?.() ?? 1] ? 0 : (this.R() < 0.5 ? -1 : 1) * (5.4 + this.R() * 1.4);
    return q.er;
  }
  // на сколько метров o левее или правее c на своей дороге; на разных дорогах развилки друг друга не видно
  side(c, o) {
    const T_ = this.T;
    if (!T_.forks) return (o.d || 0) - (c.d || 0);
    const a = lane(T_, c.s, c.d || 0),
      b = lane(T_, o.s, o.d || 0);
    return !a != !b ? 99 : (o.d || 0) - b - (c.d || 0) + a;
  }
  // лишнее старое убираем: не больше n на хозяина и lim всего
  trim(L, n, lim) {
    const c = L.at(-1)?.c;
    let q = 0;
    for (let i = L.length - 1; i >= 0; i--) if (L[i].c === c && ++q > n) L.splice(i, 1);
    while (L.length > lim) L.shift();
  }
  // самые близкие к камере: рисуем и озвучиваем только их
  near8(cam) {
    if (this.walls.length < 9) return this.walls;
    const d = w => (w.x - cam.x) ** 2 + (w.z - cam.z) ** 2;
    return [...this.walls].sort((a, b) => d(a) - d(b)).slice(0, 8);
  }
  // тесное место: тоннель, мост, вторая дорога развилки, перед трамплином или съездом. Ловушку здесь не объехать
  tight(c) {
    const T_ = this.T,
      by = (s, a, b) => {
        let g = s - c.s;
        if (g > T_.L / 2) g -= T_.L;
        if (g < -T_.L / 2) g += T_.L;
        return g > a && g < b;
      };
    return (!T_.city && T_.solidAt && !T_.solidAt(c.s)) || !!T_.inTun?.(c.s) || !!lane(T_, c.s, c.d || 0) || !!T_.dia?.some(D => by(D.s0, -6, 34)) || !!T_.ramps?.some(r => by(r.s, 6, 46) && Math.abs(r.d - c.d) < 3);
  }
  // соперник: защищается от летящего, бережёт щит, минирует под нос, цепляет лидера
  think(c, dt) {
    const hk = this.hk,
      A = c.arm,
      has = k => A.indexOf(k),
      lv = hk.lvl?.() ?? 1,
      iq = [0.35, 0.6, 0.82, 1][lv],
      T_ = this.T,
      cars = hk.cars();
    let j;
    const gp = o => {
        let g = o.s - c.s;
        if (g > T_.L / 2) g -= T_.L;
        if (g < -T_.L / 2) g += T_.L;
        return g;
      },
      ok_ = o => o !== c && !o.wr && !o.out && !o.hid && !(o.ghost > 0) && !(o.smk > 0) && !cover(T_, c, o),
      next0 = () => {
        c.fcd = Math.max(c.fcd || 0, 0.35);
      };
    // защита: сетка или встречный выстрел издалека (чем погасить, считает canStop), щит, фантом и волна вблизи, иначе рывок в сторону
    const far = [42, 42, 60, 80][lv],
      busy = this.t - (c.ctT ?? -9) < 1.2, // уже ответил: второй раз на тот же залп не тратится
      calm = c.sh > 0 || c.ghost > 0;
    let own = 0, // нити своей сетки, только что брошенной назад: столько снарядов она остановит сама
      n = 0;
    if (this.t - (c.ntT ?? -9) < 1.4) for (const w of this.walls) if (w.c === c && w.hp > 0) own = Math.max(own, w.hp);
    for (const p of calm ? [] : this.drg.length ? [...this.shots, ...this.drg] : this.shots) {
      if (p.tg !== c || p.c === c || p.hp <= 0) continue;
      const D = Math.hypot(p.x - c.x, p.z - c.z);
      if (D > far) continue;
      if (!(p.rx ||= new Map()).has(c)) p.rx.set(c, this.R() < DODGE[lv]);
      if (D < 42) c.hot_ = 1.6; // под огнём: за аптечкой не сворачивает
      if (!p.rx.get(c) && !(c.soul?.ward && lv > 0)) continue; // Седой Волк отвечает на каждый выстрел
      const an = wrap(Math.atan2(p.x - c.x, p.z - c.z) - c.yaw);
      if (Math.abs(an) > 1.6 && (n += p.hp) <= own) continue; // догоняет сзади, а там сетка
      if (lv > 0 && !busy && !(c.emp > 0)) {
        const S = this.canStop(c, p).filter(q => q.now && (q.k < 3 || q.k == 14));
        // тяжёлое ядро и дракона гасят по частям: легенда считает, хватит ли всего вместе, и начинает с малого
        const q = S[0]?.left ? (lv > 2 && S.reduce((a, q) => a + p.hp - q.left, 0) >= p.hp ? S.at(-1) : null) : S[0];
        if (q && this.canStop(c, p).t > 0.3) {
          c.ctT = this.t - (q.left ? 1 : 0);
          if (q.k == 14 && q.back) c.ntT = this.t;
          if (!q.left) p.rx.set(c, false);
          this.icp = q.k < 3 ? p : null; // встречный целит в сам снаряд, а потом летит в стрелка
          this.fire(c, q.back, q.k < 3 && p.c && !p.c.wr ? p.c : null, q.j);
          this.icp = null;
          return next0();
        }
      }
      j = D < 30 ? has(5) : -1;
      if (j < 0 && D < 26) j = has(9);
      if (j < 0 && D < (this.nearMe(c, 34) ? 36 : 15)) j = has(6); // рядом с тобой валу нужен миг на разгон
      if (j >= 0) {
        p.rx.set(c, false);
        this.fire(c, 0, null, j);
        return;
      }
      if (!(c.ev > 0) && has(5) < 0 && has(9) < 0 && has(6) < 0) {
        c.ev = 0.75;
        c.evs = c.d > 0 ? -1 : 1;
        if (D < 24) p.rx.set(c, false);
      }
    }
    // Луч и чужую комету держат щит и фантом
    if (lv > 0 && !calm && (has(5) >= 0 || has(9) >= 0)) {
      const b = this.beams.find(b => b.c !== c && b.t > 0.12 && b.x != null && this.onRay(b, c) > 0) || cars.find(o => o !== c && o.com > 0 && o.comT === c && !o.wr && Math.hypot(o.x - c.x, o.z - c.z) < 20);
      if (b) {
        const m = (b.rx ||= new Map());
        if (!m.has(c)) m.set(c, this.R() < DODGE[lv]);
        if (m.get(c)) {
          m.set(c, false);
          this.fire(c, 0, null, has(5) >= 0 ? has(5) : has(9));
          return;
        }
      }
    }
    if (c.fcd > 0 || c.emp > 0) return;
    c.fcd = 0.22;
    const ok = t => {
        if (!t) return false;
        // прицелился в другого: снова ведёт его, и только потом стреляет
        if (c.tgL !== t || this.t - (c.tgU || 0) > 0.7) {
          c.tgL = t;
          c.tgT = this.t;
        }
        c.tgU = this.t;
        if (this.t - c.tgT < HOLD[lv] * (c.soul?.aim || 1)) return false;
        if (t.me) {
          if (this.t - this.last < hk.gap()) return false;
          this.last = this.t;
        }
        return true;
      },
      next = () => {
        c.fcd = hk.cool() * (0.55 + this.R() * 0.6) * (c.soul?.aim || 1);
      },
      L = cars.filter(o => !o.out && !o.hid).sort((a, b) => b.dist - a.dist),
      place = L.indexOf(c);
    // кто прямо за спиной, рядом и впереди
    let tail = null,
      side = 0;
    for (const o of cars) {
      if (!ok_(o)) continue;
      const g = gp(o);
      // на хвосте: профи замечает и дальше, и чуть сбоку, а тебя предпочитает остальным
      if (g < -6 && g > (lv > 0 ? -62 : -38) && Math.abs(this.side(c, o)) < (lv > 0 ? 5.5 : 3.4) && (!tail || (lv > 0 && o.me) || (g > gp(tail) && !(lv > 0 && tail.me)))) tail = o;
      if (Math.hypot(o.x - c.x, o.z - c.z) < 9) side++;
    }
    // профи и легенды охотятся на тебя: сразу берут подходящий заряд, сами решают, вперёд он летит или назад, и не тратят его на других, пока ты рядом
    // но не всей решёткой разом: в тебя целятся трое (легенды вчетвером), остальные воюют между собой и меняются каждые несколько секунд
    const me = lv > 1 && !c.hunt ? cars.find(o => o.me) : null;
    if (me && !(this.t < c.foT)) {
      c.foT = this.t + 3 + 3 * this.R();
      c.foc = cars.filter(o => o !== c && !o.me && !o.hunt && o.foc && !o.wr && !o.out && this.t < o.foT && Math.abs(o.dist - me.dist) < 330).length < lv + 1 ? 1 : 0; // кто далеко, места не занимает
    }
    if (me && c.foc && ok_(me)) {
      const g = this.gapTo(c, me),
        D = Math.abs(g),
        bk = g < 0 ? 1 : 0,
        far = lv > 2 ? 1.25 : 1,
        open = !(me.sh > 0) || this.R() < 0.02; // в щит не стреляют, ждут, пока погаснет
      if (open)
        for (j = 0; j < A.length; j++) {
          const k = A[j];
          let b = bk,
            t = me;
          if (k == 0) t = D < (bk ? 110 : 190) * far ? me : null;
          else if (k == 1) t = D < (bk ? 180 : 330) * far ? me : null;
          else if (k == 2) t = D < 700 * far ? me : null;
          else if (k == 11) t = D < (bk ? 150 : 240) ? me : null;
          else if (k == 15) t = D < (bk ? 60 : 230) ? me : null;
          else if (k == 13) t = this.aim(c, bk, 76, 0.17) === me ? me : null;
          else if (k == 4 || k == 10 || k == 14) t = bk ? (D < 62 && Math.abs(this.side(c, me)) < 6 ? me : null) : D > 14 && D < 95 ? me : null;
          else if (k == 6) t = D < 20 || (bk && D < 30) ? me : null;
          else if (k == 12) t = !bk && D > 8 && D < 62 && Math.abs(this.side(c, me)) < 9 ? me : null;
          else if (k == 7) t = L[0] === me || (bk && D < 90) ? me : null;
          else if (k == 8) t = bk ? (D < 55 ? me : null) : D > 20 && D < 130 ? me : null;
          else t = null;
          if (k == 7 && L[0] === me) b = 0;
          if (t && ok(t)) {
            this.fire(c, b, k == 6 || k == 7 ? null : t, j);
            return next();
          }
        }
      if (D < 340 && A.length < 3 && c.dmg < 0.7) return;
    }
    for (j = 0; j < A.length; j++) {
      const k = A[j];
      // бьёт того, кто ближе: впереди или сзади; Разрядом достаёт далеко
      if (k < 3) {
        const f = this.pick(c, k, 0, [150, 175, 420][k], [0.4, 0.36, 0.6][k], lv),
          b = this.pick(c, k, 1, [72, 80, 95][k], 0.36, lv),
          D = o => Math.hypot(o.x - c.x, o.z - c.z);
        let t = f,
          bk = 0;
        if (b && (!f || D(b) < D(f) * (b.me ? 0.85 : 0.6))) {
          t = b;
          bk = 1;
        }
        if (t && t.sh > 0 && this.R() < iq) {
          t = t === f ? b : f;
          bk = t && t === b ? 1 : 0;
        }
        if (t && t.sh > 0 && this.R() < iq) t = null;
        if (ok(t)) {
          this.fire(c, bk, t, j);
          return next();
        }
      } else if (k == 11) {
        const f = this.pick(c, 11, 0, 220, 0.6, lv),
          b = f ? null : this.pick(c, 11, 1, 150, 0.6, lv),
          t = f || b;
        if (ok(t)) {
          this.fire(c, f ? 0 : 1, t, j);
          return next();
        }
      } else if (k == 15) {
        const f = this.pick(c, 15, 0, 250 / SEE[lv], 0.6, lv), // дальше ему не хватит полёта
          b = f ? null : this.pick(c, 15, 1, 60, 0.5, lv),
          t = f || b;
        if (ok(t)) {
          this.fire(c, f ? 0 : 1, t, j);
          return next();
        }
      } else if (k == 12) {
        // зажигается на прямой, когда есть кого снести: впереди, на своей дороге и не дальше, чем догонит. Новичок жмёт и в повороте.
        // Без цели только разгон: когда за ним гонятся, а впереди длинная прямая
        const go = !lv || (c.clr ?? 9) > 1.5,
          t0 = place > 0 && go ? this.aim(c, 0, lv > 0 ? 62 : 90, 0.32) : null,
          t = t0 && !(t0.sh > 0) && Math.abs(this.side(c, t0)) < 9 ? t0 : null;
        if ((t && this.R() < 0.2 + 0.4 * iq) || (place > 0 && lv && (c.clr ?? 0) > 3.2 && c.hot_ > 0 && this.R() < 0.12 + 0.2 * iq)) {
          this.fire(c, 0, t, j);
          return next();
        }
      } else if (k == 13) {
        const f = this.aim(c, 0, lv > 0 ? 76 : 62, lv > 0 ? 0.17 : 0.12),
          b = f ? null : this.aim(c, 1, 50, 0.12),
          t = f || b;
        if (t && !(t.sh > 0) && ok(t)) {
          this.fire(c, f ? 0 : 1, t, j);
          return next();
        }
      } else if (k == 4 || k == 10 || k == 14) {
        // Старый Шрам бережёт ловушку для въезда на короткий путь
        if (c.soul?.gate && T_.dia?.length && A.length < 3) {
          const D = T_.dia.some(D => Math.abs(D.s0 - c.s) < 34);
          if (!D) continue;
          this.fire(c, 1, null, j);
          return next();
        }
        // профи и легенда ждут тесного места, если за спиной ещё не вплотную и карман не полон
        const w8 = lv > 1 && A.length < 3 && tail && gp(tail) < -24 && !this.tight(c) ? 0.12 : 1;
        if (tail && this.R() < (0.45 + 0.5 * iq + (tail.me ? 0.15 : 0)) * w8) {
          this.fire(c, 1, null, j);
          return next();
        }
        // некому подложить сзади: бросает под нос тому, кто впереди
        const t = tail ? null : this.aim(c, 0, 90, 0.2);
        if (t && !(t.sh > 0) && this.R() < 0.12 + 0.2 * iq && ok(t)) {
          this.fire(c, 0, t, j);
          return next();
        }
      } else if (k == 6) {
        if (side > (iq > 0.7 && L.length > 4 ? 1 : 0) || (side && this.R() < 0.3)) {
          this.fire(c, 0, null, j);
          return next();
        }
        if (tail && gp(tail) > -26 && this.R() < 0.35 * iq) {
          this.fire(c, 1, null, j);
          return next();
        }
      } else if (k == 7) {
        if ((place > 0 || this.R() < 0.05) && this.R() < 0.16 + 0.2 * iq + (lv > 0 && L[0]?.me ? 0.08 : 0)) {
          this.fire(c, 0, null, j);
          return next();
        }
      } else if (k == 8) {
        const t = this.pick(c, 8, 0, 115, 0.22, lv);
        if (t && !(t.sh > 0) && gp(t) > 20 && ok(t)) {
          this.fire(c, 0, t, j);
          return next();
        }
        if (!t && tail && this.R() < 0.3 * iq && ok(tail)) {
          this.fire(c, 1, tail, j);
          return next();
        }
      } else if (k == 9) {
        if ((c.dmg > 0.6 && this.R() < 0.1) || (side > 2 && this.R() < 0.1)) {
          this.fire(c, 0, null, j);
          return next();
        }
      } else if (k == 5 && c.dmg > 0.6 && this.R() < 0.08) {
        this.fire(c, 0, null, j);
        return next();
      }
    }
    if (A.length >= 3 && this.R() < 0.025) {
      // карманы полны: ловушку роняет назад, только если за ним едут; остальное тратит, только если впереди есть в кого
      const f = this.aim(c, 0, 170, 0.3),
        q = A.findIndex(k => ((tail || !lv) && (k == 4 || k == 10 || k == 14)) || k == 7 || (f && k != 4 && k != 5 && k != 6 && k != 8 && k != 9 && k != 10 && k != 14 && (k != 12 || !lv || (c.clr ?? 9) > 1.5)));
      if (q >= 0) {
        this.fire(c, A[q] == 4 || A[q] == 10 || A[q] == 14 ? 1 : 0, null, q);
        next();
      }
    }
  }
  // мины, волны и молнии
  rest(dt, cars) {
    const T_ = this.T,
      hk = this.hk,
      free = c => !c.wr && !c.out && !c.hid && !(c.ghost > 0);
    // комета: тяга вперёд и снос каждого, кого задел
    for (const c of cars) {
      if (!(c.com > 0)) continue;
      c.com -= dt;
      if (c.wr) {
        c.com = 0;
        continue;
      }
      const sx = Math.sin(c.yaw),
        sz = Math.cos(c.yaw);
      if (c.me) {
        const v = c.vx * sx + c.vz * sz,
          tg = this.aim(c, 0, 110, 0.5);
        c.comT = tg;
        const A_ = tg && !c.comD.has(tg) ? cl(((tg.vx || 0) * sx + (tg.vz || 0) * sz + 30 - v) * 5, 24, 62) : 24;
        if (v < 112 && (c.alt || 0) < 1.5) {
          c.vx += sx * A_ * dt;
          c.vz += sz * A_ * dt;
        }
        if (tg && !c.comD.has(tg) && (c.alt || 0) < 1.5) {
          const dx = tg.x - c.x,
            dz = tg.z - c.z,
            al = dx * sx + dz * sz,
            la = dx * sz - dz * sx,
            vl = c.vx * sz - c.vz * sx,
            tv = (tg.vx || 0) * sz - (tg.vz || 0) * sx,
            T = Math.max(0.35, al / Math.max(12, v - ((tg.vx || 0) * sx + (tg.vz || 0) * sz))),
            w = cl(cl(la / T, -15, 15) + tv - vl, -34 * dt, 34 * dt);
          c.vx += sz * w;
          c.vz -= sx * w;
        }
      } else if (!c.isNet) {
        c.v = Math.min(108, (c.v || 0) + 15 * dt);
        // соперник тоже правит в того, кого догоняет: новичок лениво, легенда так же цепко, как ты
        const o = c.comV ? null : (c.comT = this.aim(c, 0, 80, 0.5));
        if (o && !c.comE && !c.comD.has(o) && !(c.alt > 1.5)) {
          const lv = hk.lvl?.() ?? 1,
            T = cl(Math.hypot(o.x - c.x, o.z - c.z) / 30, 0.4, 1.5),
            e = this.side(c, o) + this.lead(c, o, T) - (o.d || 0);
          if (Math.abs(e) < 30) c.bv += cl(cl(e / T, -13, 13) - (c.dv || 0) - c.bv, -[10, 18, 28, 34][lv] * dt, [10, 18, 28, 34][lv] * dt);
        }
      }
      if (c.comV) continue;
      hk.civBeam?.(c.x + sx * 2.6, c.z + sz * 2.6, 2.4, c);
      for (const o of cars) {
        if (o === c || !free(o) || c.comD.has(o)) continue;
        const dx = o.x - c.x,
          dz = o.z - c.z,
          D = Math.hypot(dx, dz);
        if (D < 5.8 && Math.abs(hk.y(o) - hk.y(c)) < 2 && !(o.me && this.t < c.comW)) {
          c.comD.add(o);
          if (o.sh > 0) {
            this.blockd(o, 12, o.x, hk.y(o) + 0.7, o.z);
            continue;
          }
          hk.hit(o, 1, c, { x: (o.x + c.x) / 2, y: hk.y(o) + 0.6, z: (o.z + c.z) / 2, h: Math.atan2(dx, dz), k: 1, vk: 12 });
        }
      }
    }
    // луч: короткая прожигающая линия, стены её останавливают
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i],
        c = b.c;
      b.t += dt;
      if (b.t > b.L || c.wr) {
        this.beams.splice(i, 1);
        continue;
      }
      let h = c.yaw + (b.back ? Math.PI : 0);
      const t = this.aim(c, b.back, 140, 0.26);
      if (t) h += cl(wrap(Math.atan2(t.x - c.x, t.z - c.z) + (b.er || 0) / Math.max(10, Math.hypot(t.x - c.x, t.z - c.z)) - h), -0.26, 0.26);
      b.h = b.h == null ? h : b.h + wrap(h - b.h) * Math.min(1, dt * 14);
      const sx = Math.sin(b.h),
        sz = Math.cos(b.h),
        x0 = c.x + sx * (b.back ? 0.3 : 2.4),
        z0 = c.z + sz * (b.back ? 0.3 : 2.4);
      let L = 6;
      for (; L < 136; L += 3) if (T_.push ? T_.push(x0 + sx * L, z0 + sz * L, 0.1, 0) : T_.forks && rock(T_, x0 + sx * L, z0 + sz * L, b.y ?? hk.y(c) + 0.7, c.s + sx * L * c.f.tx + sz * L * c.f.tz)) break;
      b.x = x0;
      b.z = z0;
      b.y = hk.y(c) + (b.back ? 1 : 0.7);
      b.wl = L;
      {
        // луч идёт вдоль подъёма и спуска, а не по горизонтали: иначе на склоне он уходит в небо или в асфальт
        const D = Math.min(L, 60),
          x = x0 + sx * D,
          z = z0 + sz * D,
          a = T_.gy ? null : locate(T_, x, z, c.s + D * (Math.cos(b.h - Math.atan2(c.f?.tx || 0, c.f?.tz ?? 1)) > 0 ? 1 : -1)),
          sl = cl((this.gnd(x, z, a?.s, a?.d) - this.gnd(c.x, c.z, c.s, c.d)) / D, -0.12, 0.12);
        b.sl = b.sl == null ? sl : b.sl + (sl - b.sl) * Math.min(1, dt * 10);
      }
      // такты идут по часам луча, а не по кадрам: 0, 0,2, 0,4… Сами такты вместе с остальными встречами считает meet
      b.tk = b.tn * TICK - b.t;
      // чужая сетка на пути держит луч до следующего такта, даже если этот такт порвал последнюю нить
      const [w, f] = this.net1(b, L, b.t);
      if (w) L = f;
      else if (b.hold && b.hold[1] > b.t) L = Math.min(L, b.hold[0]);
      b.len = L;
      for (const o of cars) {
        const f = o !== c && free(o) ? this.onRay(b, o) : -1;
        if (f >= 0 && f < b.len) b.len = f;
      }
    }
    // дракон: ищет ближайшего по ходу, бьёт, летит к следующему
    for (let i = this.drg.length - 1; i >= 0; i--) {
      const d = this.drg[i];
      d.t += dt;
      if (d.t > d.L || d.did.size >= 4 || d.hp <= 0) {
        // распадается с хвоста: рисунок доигрывает, пока точки не кончатся
        d.end = 1;
        for (let q = 0; q < 2; q++) d.tr.pop();
        if (!d.tr.length) this.drg.splice(i, 1);
        continue;
      }
      d.o = [d.x, d.y, d.z];
      const { b, bg } = this.drg1(d, dt, cars);
      // голова виляет, тело повторяет её путь: точки хвоста через каждые 0,55 м
      const sw = Math.sin(d.t * 8.5 + d.ph) * 1.15 * Math.min(1, d.t * 2) * (b && bg < 14 ? 0.25 : 1),
        hx = d.x + Math.cos(d.h) * sw,
        hz = d.z - Math.sin(d.h) * sw,
        p0 = d.tr[0];
      d.hx = hx;
      d.hz = hz;
      if (!p0) d.tr.push([hx, d.y, hz]);
      else {
        const L = Math.hypot(hx - p0[0], d.y - p0[1], hz - p0[2]),
          n = Math.min(12, Math.floor(L / 0.55));
        for (let q = 1; q <= n; q++) d.tr.unshift([p0[0] + ((hx - p0[0]) * q) / n, p0[1] + ((d.y - p0[1]) * q) / n, p0[2] + ((hz - p0[2]) * q) / n]);
        if (d.tr.length > 34) d.tr.length = 34;
      }
      if (!d.vis) hk.civBeam?.(d.x, d.z, 2, d.c);
    }
    // заслон стоит, пока цел. Кто проехал сквозь и что в него попало, считает meet
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      w.t += dt;
      w.own -= dt;
      if (w.t > w.L) this.walls.splice(i, 1);
    }
    for (const c of cars) {
      if (c.fan > 0 && (c.fan -= dt) <= 0) c.fan = 0;
      if (c.ics > 0 && !c.wr && (c.icT -= dt) <= 0) {
        c.ics--;
        c.icT = 0.13;
        const b = -3.4;
        this.ice.push({
          c,
          x: c.x + Math.sin(c.yaw) * b,
          z: c.z + Math.cos(c.yaw) * b,
          y: hk.y(c),
          s: (((c.s + b) % T_.L) + T_.L) % T_.L,
          d: c.d,
          r: 4.3,
          t: 0,
          L: 11,
          own: OWN,
          did: new Set(),
          a: this.R() * 6.3,
          h: this.R(),
        });
        if (this.ice.length > 20) this.ice.shift();
      }
    }
    for (let i = this.ice.length - 1; i >= 0; i--) {
      const z = this.ice[i];
      z.t += dt;
      z.own -= dt;
      if (z.t > z.L) {
        this.ice.splice(i, 1);
        continue;
      }
      if (z.t < 0.15) continue;
      hk.civIce?.(z);
      for (const c of cars) {
        if (!free(c) || (c === z.c && z.own > 0) || c.sh > 0 || Math.hypot(c.x - z.x, c.z - z.z) > z.r || Math.abs(hk.y(c) - z.y) > 1.2)
          continue;
        if (c.icy > 0.25 && c.me) c.icy = 1;
        if (z.did.has(c) || c.icq > this.t) continue;
        z.did.add(c);
        c.icq = this.t + 1.6;
        hk.ice(c, z.c, z);
      }
    }
    // воронка: летит вдоль дороги, раскрывается, тянет к себе и схлопывается взрывом
    for (let i = this.holes.length - 1; i >= 0; i--) {
      const z = this.holes[i];
      z.t += dt;
      if (!z.on) {
        const u = Math.min(1, z.t / z.t0),
          f = frame(T_, (((z.s0 + z.rng * u) % T_.L) + T_.L) % T_.L, {});
        z.d = z.d0 + (z.d1 - z.d0) * u;
        z.s = f.s;
        z.x = f.x + f.tz * z.d;
        z.z = f.z - f.tx * z.d;
        z.y = groundY(f, z.d) + Math.sin(u * Math.PI) * 3.2;
        const p = z.to;
        if (p) {
          z.s = p.s;
          z.d = p.b ? 0 : p.d;
          z.x = z.x0 + (p.x - z.x0) * u;
          z.z = z.z0 + (p.z - z.z0) * u;
          z.y = z.y0 + (p.y - z.y0) * u + Math.sin(u * Math.PI) * 3.2;
        }
        if (u >= 1) {
          z.on = 1;
          z.t = 0;
          z.y = p ? p.y : groundY(f, z.d);
          hk.holeOn(z);
        }
        continue;
      }
      z.g = Math.min(1, z.t / 0.28) * (z.t > z.L - 0.16 ? Math.max(0, (z.L - z.t) / 0.16) : 1);
      if (z.t > z.L) {
        this.holes.splice(i, 1);
        hk.holeEnd(z);
        continue;
      }
      hk.holeCars(z, dt);
      for (const c of cars) {
        if (c === z.c || !free(c) || c.sh > 0) continue;
        const dx = z.x - c.x,
          dz = z.z - c.z,
          D = Math.hypot(dx, dz) || 1;
        if (D > z.R || Math.abs(hk.y(c) - z.y) > 5) continue;
        hk.holePull(c, z, dt, dx / D, dz / D, D);
        // за кадр машина проезжает метры: берём самое близкое место внутри шага, а не последнее
        const u = cl((dx * c.vx + dz * c.vz) / Math.max(1e-6, c.vx * c.vx + c.vz * c.vz), -dt, 0) || 0,
          Dm = Math.hypot(dx - (c.vx || 0) * u, dz - (c.vz || 0) * u);
        if (Math.min(D, Dm) < 3.4 && !z.did.has(c)) {
          z.did.add(c);
          hk.holeHit(c, z);
        }
      }
    }
    {
      const H = T_.haz;
      H.length = 0;
      for (const m of this.mines) {
        if (m.h == null) m.h = this.R();
        if (!m.fl) {
          if (m.d == null) m.d = locate(T_, m.x, m.z, m.s).d;
          H.push({ s: m.s, d: m.d, r: 0.9, c: m.own > 0 ? m.c : null, h: m.h });
        }
      }
      for (const z of this.zones) {
        if (z.h == null) z.h = this.R() * 0.8;
        H.push({ s: z.s, d: z.d, r: z.r, c: z.c, h: z.h });
      }
      for (const w of this.walls)
        if (w.s != null) H.push({ s: w.s, d: w.d, r: w.w, c: w.own > 0 ? w.c : null, h: w.h_ ?? (w.h_ = this.R()) });
      for (const z of this.holes) if (z.on) H.push({ s: z.s, d: z.d, r: 6, c: z.c, h: z.h * 0.9 });
      for (const z of this.ice) H.push({ s: z.s, d: z.d, r: z.r, c: z.own > 0 ? z.c : null, h: z.h });
    }
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.l -= dt;
      m.a -= dt;
      m.own -= dt;
      m.r += dt * 2.4;
      m.o = [m.x, m.y, m.z];
      m.f0 = m.fl; // в начале шага ещё летела: встречается как снаряд
      if (m.fl) {
        m.x += m.vx * dt;
        m.z += m.vz * dt;
        m.vy -= 11 * dt;
        m.y += m.vy * dt;
        const l = locate(T_, m.x, m.z, m.s);
        m.s = l.s;
        const g =
          (T_.gy
            ? T_.gy(m.x, m.z) + (T_.plat ? T_.plat(m.x, m.z, Math.max(0, m.y - T_.gy(m.x, m.z))) : 0)
            : groundY(frame(T_, l.s, F), l.d)) + 0.32;
        if (m.y < g) {
          m.y = g;
          m.fl = 0;
        }
        if (T_.push && T_.push(m.x, m.z, 0.4, 0)) {
          m.vx = m.vz = 0;
        }
      }
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.r0 = Math.max(0, w.r || 0);
      w.ox = w.x;
      w.oz = w.z;
      w.t += dt;
      const r = w.R * Math.min(1, 1 - Math.pow(1 - Math.min(1, w.t / 0.42), 2.4));
      if (!w.c.wr) {
        /* назад: кольцо упирается в твою машину и растёт за ней */ const o = w.bk ? r : 0;
        w.x = w.c.x - Math.sin(w.c.yaw) * o;
        w.z = w.c.z - Math.cos(w.c.yaw) * o;
        w.y = hk.y(w.c);
      }
      w.r = r;
      if (w.t > w.L) {
        this.waves.splice(i, 1);
        continue;
      }
      if (!w.bl) {
        w.bl = 1;
        hk.gust?.(w);
      }
      if (w.t > 0.44) continue;
      for (const c of cars) {
        if (w.did.has(c) || !free(c)) continue;
        const dx = c.x - w.x,
          dz = c.z - w.z,
          D = Math.hypot(dx, dz) || 1;
        if (D < r && Math.abs(hk.y(c) - w.y) < 3.5 && !cover(T_, w.c, c)) {
          w.did.add(c);
          let ux = dx / D,
            uz = dz / D;
          if (w.bk) {
            const ex = c.x - w.c.x,
              ez = c.z - w.c.z,
              E = Math.hypot(ex, ez) || 1;
            ux = ex / E;
            uz = ez / E;
          }
          if (c.sh > 0) this.blockd(c, 6, c.x - ux * 1.6, hk.y(c) + 0.7, c.z - uz * 1.6);
          else hk.wave(c, w.c, ux, uz, 1 - (D / w.R) * 0.6);
        }
      }
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i],
        was = z.t;
      z.t += dt;
      if (was < 0 && z.t >= 0) hk.strike(z);
      if (z.t > z.L) {
        this.zones.splice(i, 1);
        continue;
      }
      if (z.t < 0 || z.t > z.L - 0.4) continue;
      hk.civZone?.(z);
      for (const c of cars) {
        if (c === z.c || z.did.has(c) || !free(c)) continue;
        if (Math.hypot(c.x - z.x, c.z - z.z) < z.r && Math.abs(hk.y(c) - z.y) < 4.5) {
          z.did.add(c); // на крыше над кругом молния не достаёт
          if (c.sh > 0) this.blockd(c, 7, c.x, hk.y(c) + 1, c.z);
          else hk.hit(c, 7, z.c, { x: c.x, y: hk.y(c) + 0.7, z: c.z, h: c.yaw, k: 7 });
        }
      }
    }
  }
  // сколько метров по лучу b до машины o, мимо: -1
  onRay(b, o) {
    const dx = o.x - b.x,
      dz = o.z - b.z,
      sx = Math.sin(b.h),
      sz = Math.cos(b.h),
      f = dx * sx + dz * sz;
    return f < 0 || f > b.wl + 1 || Math.abs(dx * sz - dz * sx) > 2.3 || Math.abs(this.hk.y(o) + 0.7 - b.y - (b.sl || 0) * f) > 2.6 ? -1 : f;
  }
  // первая целая чужая сетка на луче и расстояние до неё. lag: насколько раньше конца шага смотрим
  net1(b, L, lag = 0) {
    let w = null,
      f = 1e9;
    const sx = Math.sin(b.h),
      sz = Math.cos(b.h);
    for (const q of this.walls) {
      if (q.c === b.c || !(q.hp > 0) || q.t - lag < 0) continue;
      const d = rayNet(b.x, b.y, b.z, sx, sz, L, q, b.sl);
      if (d < 0 || d > f + 1e-6 || (w && Math.abs(d - f) <= 1e-6 && q.id > w.id)) continue;
      w = q;
      f = d;
    }
    return [w, f];
  }
  // один такт луча: сетка принимает его на себя, иначе обжигает всех на линии
  burn(b, u, dt, cars) {
    const hk = this.hk,
      c = b.c,
      sx = Math.sin(b.h),
      sz = Math.cos(b.h),
      n = b.tn++;
    b.tk = b.tn * TICK - b.t;
    if (c.wr) return;
    const [w, f] = this.net1(b, b.wl, dt * (1 - u));
    let L = b.wl + 1;
    const y = d => b.y + (b.sl || 0) * d;
    if (w && this.clash(b, w, u, 1, '#' + n, [b.x + sx * f, b.y + (b.sl || 0) * f, b.z + sz * f])) {
      L = f;
      b.hold = [f, b.tn * TICK];
      b.len = Math.min(b.len, f);
    }
    for (let q = 4; q < L - 1; q += 5) hk.civBeam?.(b.x + sx * q, b.z + sz * q, 1.4, c);
    for (const o of cars) {
      if (o === c || o.wr || o.out || o.hid || o.ghost > 0) continue;
      const d = this.onRay(b, o);
      if (d < 0 || d > L) continue;
      if (o.sh > 0) this.blockd(o, 13, b.x + sx * d, y(d), b.z + sz * d);
      else hk.hit(o, 0, c, { x: b.x + sx * (d - 1), y: y(d - 1), z: b.z + sz * (d - 1), h: b.h, k: 0, vk: 13, dm: 0.95 });
    }
  }
  // ---------- встречи. Обе стороны теряют меньшую из двух прочностей; пара считается один раз, сколько бы шагов они ни были вместе
  // a снаряд, луч; b сетка, волна, другой снаряд, мина. n сколько снять, s различает такты луча, q где
  clash(a, b, u, n = Math.min(a.hp, b.hp), s = '', q = null) {
    if (a.dead || b.dead || a.hp <= 0 || b.hp <= 0 || a.met?.has(b.id + s)) return 0;
    (a.met ||= new Set()).add(b.id + s);
    (b.met ||= new Set()).add(a.id + s);
    q ||= posAt(a, u);
    if (b.kd != null) {
      const w = posAt(b, u);
      q = q.map((v, i) => (v + w[i]) / 2);
    }
    let ka = this.key(a),
      kb = this.key(b);
    if (ka && kb && this.hk.room?.()) {
      if (b.kd != null && ka > kb) [ka, kb] = [kb, ka];
      this.once(ka + '|' + kb + s);
      this.hk.clash?.([ka, kb + s, n, ...q]);
    }
    const e = this.note(a, b, n, q);
    this.pay(a, n, u);
    this.pay(b, n, u);
    this.hk.stop?.(e);
    return n;
  }
  note(a, b, k, q) {
    const e = { n: ++this.en, t: this.t, a, b, k, x: q[0], y: q[1], z: q[2], land: (a.kd == 2 && !a.f0) || (b?.kd == 2 && !b.f0) };
    this.evs.push(e);
    if (this.evs.length > 64) this.evs.shift();
    return e;
  }
  once(id) {
    if (this.done.has(id)) return false;
    this.done.set(id, 1);
    if (this.done.size > 400) this.done.delete(this.done.keys().next().value);
    return true;
  }
  pay(o, n, u) {
    if (o.hp == null) return; // волна и луч прочности не теряют
    o.hp = Math.max(0, o.hp - n);
    if (!o.hp) this.off(o, u);
  }
  // прочность кончилась: гаснет без взрыва и урона. Только мина, которая уже лежит, подрывается
  off(o, u) {
    const k = this.key(o);
    if (k) this.gone.add(k);
    if (o.kd == null) {
      o.L = Math.min(o.L, o.t + 0.55); // сетка обвисает и пропадает
      return;
    }
    [o.x, o.y, o.z] = posAt(o, u);
    if (o.kd == 1) {
      o.t = Math.max(o.t, o.L + 1e-3); // дракон рассыпается от головы
      return;
    }
    o.dead = 1;
    if (o.kd == 2 && !o.f0) {
      this.boomFx(o.x, o.y + 0.4, o.z, 4, 1);
      this.hk.mine(o);
    }
  }
  // снаряд потерял цель (1) или съеден (2). Снова сам никого не найдёт
  drop1(p, how) {
    p.tg = null;
    p.fr = 0;
    p.win = null;
    if (p.x == null) return;
    if (how == 2) {
      const k = this.key(p);
      if (k) this.gone.add(k);
      p.hp = 0;
      p.dead = 1;
      this.shots.splice(this.shots.indexOf(p), 1);
      return;
    }
    p.l = Math.min(p.l, 0.7);
    // в сторону уводит номер снаряда, а не случай: у всех в комнате одинаково
    const i = p.ct?.n ? p.ct.n * 3 + p.ci : p.id;
    p.h += (i & 1 ? 1 : -1) * (0.5 + ((i * 7) % 10) * 0.06);
  }
  // то же по вести друга
  lose(L, how) {
    for (const p of [...this.shots, ...this.q]) if (L.includes(this.key(p))) this.drop1(p, how);
  }
  // весть друга: у него снаряд ka встретил kb и обе стороны потеряли n. Если мы это уже посчитали сами или весть пришла дважды, ничего не меняется
  told(ka, kb, n, x, y, z) {
    if (!this.on || !ka || !kb || !this.once(ka + '|' + kb)) return false;
    const kw = kb.split('#')[0], // такты луча по одной сетке: номер такта в конце
      L = [...this.shots, ...this.drg, ...this.mines, ...this.walls, ...this.waves, ...this.beams],
      by = k => L.find(o => this.key(o) === k),
      a = by(ka),
      b = by(kw),
      s = kb.slice(kw.length);
    if (a && b) {
      (a.met ||= new Set()).add(b.id + s);
      (b.met ||= new Set()).add(a.id + s);
    }
    for (const [o, k] of [
      [a, ka],
      [b, kw],
    ]) {
      if (o) {
        if (!o.dead && !(o.hp <= 0)) this.pay(o, n, 1);
      } else this.owe.set(k, (this.owe.get(k) || 0) + n);
    }
    if (a && b) this.hk.stop?.(this.note(a, b, n, [x, y, z]));
    return true;
  }
  // снаряд долетел: до машины o или до стены
  land(p, o) {
    const hk = this.hk;
    if (p.dead || (o && (o.wr || o.out || o.hid || o.ghost > 0))) return; // машину в этом же шаге уже сбил другой: летит дальше
    p.dead = 1;
    if (o) {
      // удар приходится в кузов, а не в воздух перед ним
      const s = Math.sin(o.yaw),
        c = Math.cos(o.yaw),
        dx = p.x - o.x,
        dz = p.z - o.z,
        a = cl(dx * s + dz * c, -2.15, 2.15),
        b = cl(dx * c - dz * s, -0.9, 0.9),
        y = hk.y(o);
      p.x = o.x + s * a + c * b;
      p.z = o.z + c * a - s * b;
      p.y = cl(p.y, y + 0.35, y + 1.05);
    }
    this.boomFx(p.x, p.y, p.z, p.vk ?? p.k, o ? 1 : 0.5);
    if (!o) return void hk.miss(p);
    if (o.sh > 0) this.blockd(o, p.vk ?? p.k, p.x, p.y, p.z);
    else if (!p.vis) hk.hit(o, p.k, p.c, p);
  }
  // дракон догнал машину
  bite(d, o) {
    const hk = this.hk;
    if (d.hp <= 0 || d.did.has(o) || d.did.size >= 4 || o.wr || o.out || o.hid || o.ghost > 0) return;
    d.did.add(o);
    if (o.sh > 0) {
      this.blockd(o, 15, d.x, d.y, d.z);
      d.hp = 0;
      d.t = Math.max(d.t, d.L);
      return;
    }
    hk.hit(o, 1, d.c, { x: o.x - Math.sin(d.h) * 1.6, y: hk.y(o) + 0.7, z: o.z - Math.cos(d.h) * 1.6, h: d.h, k: 1, vk: 15, dm: 0.62 });
  }
  // машина наехала на мину или поймала её на лету
  step4(m, c, far) {
    const hk = this.hk;
    if (m.dead || (!far && (c.wr || c.out || c.hid || c.ghost > 0))) return;
    m.dead = 1;
    if (c.me) hk.sprung?.(this.key(m));
    this.boomFx(m.x, m.y + 0.4, m.z, 4, 1.3);
    hk.mine(m);
    if (c.sh > 0) this.blockd(c, 4, m.x, m.y + 0.5, m.z);
    else hk.hit(c, 4, m.c, { x: m.x, y: m.y + 0.2, z: m.z, h: c.yaw, k: 4 });
  }
  // весть друга: он въехал в мину или сетку с этим именем. Сами за него не решаем: у нас он виден с опозданием на долю секунды,
  // и ловушка то пропадала бы зря, то оставалась висеть только на одном экране
  sprung(k, c) {
    if (!this.on || !k || !c) return;
    const f = o => this.key(o) === k,
      m = this.mines.find(f),
      w = this.walls.find(f);
    if (m) this.step4(m, c, 1);
    else if (w) this.trap(w, c, 1);
  }
  // машина в сетке: одна ловушка на любое число оставшихся нитей
  trap(w, o, far) {
    const hk = this.hk;
    if (!(w.hp > 0) || w.did.has(o) || (!far && (o.wr || o.out || o.hid || o.ghost > 0))) return;
    if (o.me) hk.sprung?.(this.key(w));
    w.did.add(o);
    w.hp = 0;
    w.L = w.t + 0.55; // поймала: обвисает и пропадает
    if (o.com > 0) return void hk.stop?.(this.note(o, w, 0, [o.x, w.y + 0.8, o.z])); // комета рвёт полотно и летит дальше
    if (w.vis ? !o.me : o.isNet) return; // чужую машину в комнате считает её хозяин, а сеть исчезает у всех
    if (o.sh > 0) return void this.blockd(o, 14, o.x, w.y + 0.8, o.z);
    hk.hit(o, 2, w.c, { x: o.x, y: w.y + 0.8, z: o.z, h: o.yaw + Math.PI, k: 2, vk: 14, dm: 0.65 });
    if (o.me) {
      o.vx *= 0.5;
      o.vz *= 0.5;
    } else o.v = (o.v || 0) * 0.55;
  }
  // Все встречи одного шага. Сначала собираем, кто кого и в какой миг касается, потом разбираем по времени: раньше коснулся, раньше посчитан.
  // В один и тот же миг порядок такой: стена, сетка, волна, снаряд о снаряд, щит, кузов; внутри него меньший номер. Порядок в списках ничего не меняет
  meet(dt, cars) {
    if (!(dt > 0)) return;
    const hk = this.hk,
      G = this.T.gr,
      room = hk.room?.(),
      E = [],
      free = c => !c.wr && !c.out && !c.hid,
      ok = (a, b) => a.c !== b.c && (!room || a.c?.me || b.c?.me), // свои не встречаются; чужих друг другу в комнате считают их хозяева
      ev = (u, o, a, b, f) => E.push({ t: Math.round(u * dt * 1e6), o, a, b, f });
    if (this.owe.size)
      for (const L of [this.shots, this.drg, this.mines, this.walls])
        for (const o of L) {
          const k = this.key(o),
            n = this.owe.get(k);
          if (!n) continue;
          this.owe.delete(k);
          this.pay(o, n, 0);
        }
    const B = [];
    for (const p of this.shots) if (!p.dead) B.push(p);
    for (const d of this.drg) if (d.hp > 0 && !d.end) B.push(d);
    for (const m of this.mines) if (m.f0 && !m.dead) B.push(m);
    for (const p of B) {
      p.lo = Math.min(p.o[0], p.x);
      p.hi = Math.max(p.o[0], p.x);
    }
    for (const p of this.shots) {
      if (p.dead) continue;
      // машины города, которых задел по пути
      if (p.cl) {
        for (const [c, x, y, z, u] of p.cl)
          ev(u, 0, p.id, 0, () => {
            if (p.dead) return;
            const q = [p.x, p.y, p.z];
            [p.x, p.y, p.z] = [x, y, z];
            hk.civ?.(p, c);
            [p.x, p.y, p.z] = q;
          });
        p.cl = null;
      }
      const r = p.hx;
      if (r === 1 || r === 'wall') ev(p.ce, 0, p.id, 0, () => this.land(p, null));
      else if (r) ev(p.ce, r.sh > 0 ? 5 : 6, p.id, r.cid, () => this.land(p, r));
    }
    for (const d of this.drg) {
      if (d.vis || d.end || !(d.hp > 0)) continue;
      for (const o of cars) {
        if (o === d.c || !free(o) || o.ghost > 0 || d.did.has(o)) continue;
        const u = hull(d, o.x, hk.y(o) + 0.9, o.z, 3.6, 3);
        if (u >= 0) ev(u, o.sh > 0 ? 5 : 6, d.id, o.cid, () => this.bite(d, o));
      }
    }
    // сетки: против снарядов и против машин
    for (const w of this.walls) {
      if (!(w.hp > 0)) continue;
      const a = (dt - w.t) / dt, // раскрылась посреди шага
        b = (w.L - w.t + dt) / dt;
      if (w.t >= 0)
        for (const p of B) {
          const K = KD[p.kd],
            r = p.kd ? K.N : K.N * (p.k == 1 ? 2 : 1),
            m = w.w + r + 3;
          if (!ok(p, w) || p.lo > w.x + m || p.hi < w.x - m || p.met?.has(w.id)) continue;
          const u = ballNet(p, w, r, a, b);
          if (u >= 0) ev(u, 1, p.id, w.id, () => this.clash(p, w, u));
        }
      if (w.t < NETON) continue;
      for (const o of cars) {
        if ((room && o.isNet) || (o === w.c && w.own > 0) || !free(o) || o.ghost > 0 || w.did.has(o) || w.L < FOREVER || Math.abs(hk.y(o) - w.y) > 2.6) continue;
        // откуда приехала за шаг. Прыжок сквозь пространство (возврат на трассу, рывок во времени) не путь
        const q = o.was,
          far = q && Math.hypot(o.x - q[0], o.z - q[1]) > (Math.abs(o.speed || 0) + 30) * dt + 1.5,
          go = q && !far ? { o: [q[0], w.y + 1, q[1]], x: o.x, y: w.y + 1, z: o.z } : { x: o.x, y: w.y + 1, z: o.z },
          u = ballNet(go, w, 0.7, (dt - w.t + NETON) / dt, b, 0.6);
        if (u >= 0) ev(u, 6, w.id, o.cid, () => this.trap(w, o));
      }
    }
    for (const w of this.waves) {
      if (w.t < 0) continue;
      const a = (dt - w.t) / dt,
        b = (0.44 - w.t + dt) / dt;
      if (b < 0) continue;
      for (const p of B) {
        if (!ok(p, w) || p.met?.has(w.id)) continue;
        const u = ballRing(p, w, KD[p.kd].W, 2.4, a, b);
        if (u < 0) continue;
        const q = posAt(p, u);
        if (G?.see && G.see(w.c.x, w.c.z, q[0], q[2], 0) < 1) continue; // за углом дома волна не достаёт
        ev(u, 2, p.id, w.id, () => this.clash(p, w, u, Math.min(p.hp, HP.wave)));
      }
      for (const m of this.mines) {
        if (m.f0 || m.dead || !ok(m, w) || m.met?.has(w.id)) continue;
        const u = ballRing({ x: m.x, y: m.y, z: m.z }, w, 0, 3, a, b);
        if (u >= 0) ev(u, 2, m.id, w.id, () => this.clash(m, w, u, HP.mine));
      }
    }
    // снаряд о снаряд: по порядку вдоль x, далёких отсекаем сразу
    B.sort((p, q) => p.lo - q.lo || p.id - q.id);
    for (let i = 0; i < B.length; i++) {
      const p = B[i];
      for (let j = i + 1; j < B.length && B[j].lo <= p.hi + 5; j++) {
        const q = B[j],
          A = KD[p.kd],
          C = KD[q.kd];
        if (!ok(p, q) || p.met?.has(q.id)) continue;
        const u = balls(p, q, A.R + C.R, A.V + C.V);
        if (u < 0) continue;
        const [x, y] = p.id < q.id ? [p, q] : [q, p];
        ev(u, 3, x.id, y.id, () => this.clash(x, y, u));
      }
      // чужая мина на дороге: снаряд её подрывает
      if (p.kd) continue;
      for (const m of this.mines) {
        if (m.f0 || m.dead || !ok(p, m) || Math.abs(m.x - p.x) > 40) continue;
        const u = balls(p, m, 2.236, 2);
        if (u >= 0) ev(u, 3, p.id, m.id, () => this.clash(p, m, u));
      }
    }
    for (const m of this.mines) {
      if (m.a > 0 || m.dead) continue;
      let who = null,
        hd = 4.4,
        at = 2;
      const n = m.f0 ? Math.max(1, Math.ceil(Math.hypot(m.x - m.o[0], m.z - m.o[2]) / 1.5)) : 1;
      for (let i = 1; i <= n && !who; i++) {
        const [x, y, z] = i == n ? [m.x, m.y, m.z] : posAt(m, i / n);
        for (const c of cars) {
          if ((room && c.isNet) || !free(c) || c.ghost > 0 || (c === m.c && m.own > 0)) continue;
          const dx = c.x - x,
            dz = c.z - z,
            fx = Math.sin(c.yaw),
            fz = Math.cos(c.yaw),
            q = cl(dx * fx + dz * fz, -1.9, 1.9),
            e = (dx - fx * q) ** 2 + (dz - fz * q) ** 2;
          if (e < hd - 1e-9 && Math.abs(hk.y(c) + 0.3 - y) < 1.5) {
            who = c;
            hd = e;
            at = i / n;
          }
        }
      }
      if (who) ev(at, who.sh > 0 ? 5 : 6, m.id, who.cid, () => this.step4(m, who));
    }
    // такты луча: по часам самого луча
    for (const b of this.beams) {
      if (b.vis || b.t < 0 || b.x == null) continue;
      for (let i = b.tn; i * TICK <= b.t + 1e-9 && i * TICK <= b.L; i++) {
        const u = cl((i * TICK - b.t + dt) / dt, 0, 1);
        ev(u, 1, b.id, i, () => this.burn(b, u, dt, cars));
      }
    }
    if (E.length) {
      E.sort((p, q) => p.t - q.t || p.o - q.o || p.a - q.a || p.b - q.b);
      for (const e of E) e.f();
    }
    for (const L of [this.shots, this.mines]) {
      let j = 0;
      for (const o of L) if (!o.dead) L[j++] = o;
      L.length = j;
    }
    for (const c of cars) {
      const q = (c.was ||= [0, 0]);
      q[0] = c.x;
      q[1] = c.z;
    }
  }
  // Можно ли перехватить: чем машина c погасит летящий в неё снаряд p (снаряд, дракон или мина в полёте). Считает по тем же числам, что и настоящая встреча.
  // Ответ: список { j место в запасе, k способность, back 1 назад, left сколько прочности у снаряда останется, by 'сетка'|'волна'|'выстрел'|'щит'|'фантом', now уже пора },
  // лучшее первым. Пустой список: перехватить нечем. t: сколько секунд до удара
  canStop(c, p) {
    const out = [];
    if (!this.on || !c.arm?.length || !(p.hp > 0) || p.c === c || p.dead) return Object.assign(out, { t: 9 });
    const dx = p.x - c.x,
      dz = p.z - c.z,
      D = Math.hypot(dx, dz) || 1,
      v = Math.max(1, (((p.kd == 2 ? 0 : p.v * Math.sin(p.h)) - (c.vx || 0)) * -dx + ((p.kd == 2 ? 0 : p.v * Math.cos(p.h)) - (c.vz || 0)) * -dz) / D),
      t = D / v,
      f = (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / D, // 1 летит спереди, -1 сзади
      back = f < 0 ? 1 : 0,
      // Сетка вперёд ляжет на far метров и раскроется через 0,36 с: успеет, только если снаряд ещё за ней, а впереди нет машины, под нос которой она уйдёт
      far = Math.max(0, (c.vx || 0) * Math.sin(c.yaw) + (c.vz || 0) * Math.cos(c.yaw)) * 0.6 + 55,
      w0 = p.kd == 2 ? 0 : p.v || 0,
      see = this.T.gr?.see ? this.T.gr.see(c.x, c.z, p.x, p.z, 0) >= 1 : !cover(this.T, c, { s: p.s, d: p.ld }),
      add = (j, k, n, by, now, w) => out.push({ j, k, back: by == 'волна' || by == 'щит' || by == 'фантом' ? 0 : back, left: Math.max(0, p.hp - n), by, now, w });
    c.arm.forEach((k, j) => {
      if (k == 14 && (back ? t > 0.2 && D > 9 : f > 0.9 && D - w0 * 0.42 > far && !this.aim(c, 0, 170, 0.4))) add(j, k, HP.wall, 'сетка', t < 1.2, 1);
      else if (k == 6 && t > 0.1) add(j, k, HP.wave, 'волна', D < 20 || t < 0.35, 2);
      else if (k < 3 && Math.abs(f) > 0.92 && see && D > 14) add(j, k, k == 1 ? HP.core : k == 0 && !c.me ? cl(Math.floor((t - 0.35) / 0.13) + 1, 1, 3) * HP.shot : HP.shot, 'выстрел', t < 1.1, 0); // соперник пускает три ракеты подряд
      else if (k == 15 && Math.abs(f) > 0.8 && D > 20) add(j, k, HP.drg, 'выстрел', t < 1.1, 5);
      else if (k == 5) add(j, k, 9, 'щит', t < 0.5, 3);
      else if (k == 9) add(j, k, 9, 'фантом', t < 0.4, 4);
    });
    out.sort((a, b) => a.left - b.left || a.w - b.w || a.j - b.j);
    out.t = t;
    return out;
  }
  // шаг полёта дракона: ищет ближайшего по ходу и доворачивает. Тоже общий с предупреждением
  drg1(d, dt, cars) {
    const T_ = this.T,
      hk = this.hk;
    const l = locate(T_, d.x, d.z, d.s);
    d.s = l.s;
    d.ld = l.d;
    const sx = Math.sin(d.h),
      sz = Math.cos(d.h);
    let b = null,
      bg = 150;
    for (const o of cars) {
      if (o === d.c || d.did.has(o) || o.wr || o.out || o.hid || o.ghost > 0) continue;
      const dx = o.x - d.x,
        dz = o.z - d.z,
        D = Math.hypot(dx, dz) || 1;
      if (D < bg && (dx * sx + dz * sz) / D > 0.25) {
        bg = D;
        b = o;
      }
    }
    d.tg = b;
    this.chase(d, b);
    const see = b && bg < 60 && !(T_.gr?.see && T_.gr.see(d.x, d.z, b.x, b.z, 0) < 1) && !cover(T_, { s: d.s, d: d.ld }, b),
      // упреждение по скорости сближения: встречного иначе пролетает мимо
      ld = b ? bg / Math.max(55, d.v - (b.vx || 0) * sx - (b.vz || 0) * sz) : 0,
      eb = see && d.er ? (d.er * 1.3) / Math.max(1, bg) : 0, // неточный дракон проходит рядом
      w = see ? [b.x + (b.vx || 0) * ld + (b.z - d.z) * eb, b.z + (b.vz || 0) * ld - (b.x - d.x) * eb] : this.way(d, 24, b, F),
      e = wrap(Math.atan2(w[0] - d.x, w[1] - d.z) - d.h);
    if (eb && bg < 13) d.did.add(b); // промахнулся: к этой машине уже не возвращается, укус потрачен
    const tr = (see && bg < 45 ? 7.5 : 5.2) * dt;
    d.h += cl(e, -tr, tr);
    d.v += ((b ? Math.max(d.vt, (b.speed || 0) + 58) : d.vt) - d.v) * Math.min(1, dt * 3.2);
    d.x += Math.sin(d.h) * d.v * dt;
    d.z += Math.cos(d.h) * d.v * dt;
    const g = this.gnd(d.x, d.z, d.s, d.ld),
      yt = b && bg < 26 ? hk.y(b) + 0.9 : g + 2.1 + Math.sin(d.t * 5 + d.ph) * 0.7;
    if (d.g0 != null && Math.abs(g - d.g0) < d.v * dt * 0.3 + 0.05) d.y += g - d.g0;
    d.g0 = g;
    d.y += (yt - d.y) * (1 - Math.exp(-7.4 * dt));
    return { b, bg };
  }
  // земля или настил крыши под точкой; s и d её место на трассе (в лесу высоту знает только дорога)
  gnd(x, z, s, d) {
    const T_ = this.T;
    return T_.gy ? T_.gy(x, z) + (T_.plat ? T_.plat(x, z) : 0) : groundY(frame(T_, s, F), d);
  }
  // промах состоялся: снаряд прошёл рядом с машиной c и догорает
  lost(p, c) {
    p.tg = null;
    p.l = Math.min(p.l, 0.55);
    p.gs = new Set(p.gs).add(c.cid);
  }
  boomFx(x, y, z, k, n = 1, c = null) {
    this.hk.pop?.(x, y, z, k, n, c);
  }
  // Один шаг полёта. Возвращает 0, пока летит, потом 'wall', машину, в которую попал, или 1, если просто кончился.
  // Предупреждение (warn.js) гоняет через эту же функцию копию снаряда и копии машин, поэтому оно не врёт. sim: сколько снаряд уже летит
  fly1(p, dt, cars, sim) {
    const T_ = this.T,
      hk = this.hk;
    const D = DM[p.k];
    p.l -= dt;
    p.t0 = (p.t0 || 0) + dt;
    let hx = null;
    const tg = p.tg && !p.tg.wr && !p.tg.out && !(p.tg.ghost > 0) ? p.tg : null;
    let ax, az;
    const l = locate(T_, p.x, p.z, p.s);
    p.s = l.s;
    p.ld = l.d;
    if (p.g0 == null) p.g0 = this.gnd(p.x, p.z, p.s, l.d);
    let rail = 0;
    this.chase(p, tg);
    const dT = tg ? Math.hypot(tg.x - p.x, tg.z - p.z) : 1e9,
      cov = tg && cover(T_, { s: l.s, d: l.d }, tg), // цель за скалой на другой дороге развилки: летит по своей дороге
      blk = cov || (tg && dT > 22 && T_.gr?.see && T_.gr.see(p.x, p.z, tg.x, tg.z, 0) < 1),
      wy_ = !tg || dT > 70 || blk || p.bq || p.to || p.ov ? this.way(p, blk ? 18 : 26, tg, F) : null;
    if (cov) {
      // поравнялся с ней: из-за скалы уже не достать
      const g = ((((tg.s - l.s) * (p.back ? -1 : 1)) % T_.L) + T_.L * 1.5) % T_.L - T_.L / 2;
      if (g < 4) {
        p.fr = 0;
        p.l = Math.min(p.l, 0.8);
        if (!sim) p.tg = null;
      }
    }
    // встречный выстрел соперника: пока не разминулись, правит прямо в летящий снаряд. Датчик этого не считает: разница в пару метров
    let ic = sim ? null : p.ic;
    if (ic) {
      const sx = Math.sin(p.h),
        sz = Math.cos(p.h),
        dx = ic.x - p.x,
        dz = ic.z - p.z;
      if (ic.dead || !(ic.hp > 0) || dx * sx + dz * sz < 0) ic = p.ic = null;
      else {
        const d = Math.hypot(dx, dz),
          t = d / Math.max(60, p.v + (ic.v || 0)),
          h = Math.atan2(dx + Math.sin(ic.h) * (ic.v || 0) * t, dz + Math.cos(ic.h) * (ic.v || 0) * t);
        p.h += cl(wrap(h - p.h), -9 * dt, 9 * dt);
      }
    }
    if (p.fr && !tg) {
      p.fr = 0;
      p.l = Math.min(p.l, 0.8);
    }
    if (p.fr && tg && !ic) {
      const dx = tg.x - p.x,
        dz = tg.z - p.z,
        d = Math.hypot(dx, dz);
      let g = ((((tg.s - p.s) * (p.back ? -1 : 1)) % T_.L) + T_.L) % T_.L;
      p.v += (Math.abs(tg.speed || 0) + 95 + Math.min(420, d * 0.3) - p.v) * Math.min(1, dt * 3);
      if (d > 62 && g > 20 && !p.bq && !p.ov && !(p.to && p.tg_ < 70)) {
        rail = 1;
        const f = frame(T_, (((p.s + p.v * dt * (p.back ? -1 : 1)) % T_.L) + T_.L) % T_.L, {}),
          q = T_.forks ? along(T_, l.s, l.d, f.s, 1.5, tg) : cl(l.d + ((tg.d || 0) - l.d) * Math.min(1, dt * 2), -HALF + 1.5, HALF - 1.5);
        p.x = f.x + f.tz * q;
        p.z = f.z - f.tx * q;
        p.s = f.s;
        p.h = Math.atan2(f.tx, f.tz) + (p.back ? Math.PI : 0);
      } else if (!p.win && d < 13 && !cov && (!p.er || (tg.x - p.x) * Math.sin(p.h) + (tg.z - p.z) * Math.cos(p.h) < 3)) {
        p.fr = 0;
        if (p.er) this.lost(p, tg);
        else {
          p.tg = null;
          p.l = 0.55;
        }
      }
    }
    if (ic) {
    } else if (p.fr && !rail && tg) {
      let dx = tg.x - p.x,
        dz = tg.z - p.z;
      if (cov ? wy_ : (p.bq || p.to) && !p.ov && wy_ && dx * dx + dz * dz > 1600) {
        dx = wy_[0] - p.x;
        dz = wy_[1] - p.z;
      }
      const d = Math.hypot(dx, dz) || 1,
        o = p.win ? 0 : p.er || 5.6 * p.mz,
        h = Math.atan2(dx + (dz / d) * o, dz - (dx / d) * o);
      p.h += cl(wrap(h - p.h), -9 * dt, 9 * dt);
    } else if (rail) {
    } else if (tg) {
      const dx = tg.x - p.x,
        dz = tg.z - p.z,
        d = Math.hypot(dx, dz),
        tt = Math.min(0.6, d / Math.max(p.v, 1));
      ax = tg.x + (tg.vx || 0) * tt;
      az = tg.z + (tg.vz || 0) * tt;
      if (p.er) {
        // промах соперника: ведёт мимо борта, поравнялся и потерял. В эту машину он уже не попадёт
        const s = Math.sin(p.h),
          k = Math.cos(p.h);
        ax += (d < 15 ? k : dz / d) * p.er;
        az -= (d < 15 ? s : dx / d) * p.er;
        if (d < 15 && dx * s + dz * k < 2) this.lost(p, tg);
      }
      if (!p.ov && (d > 70 || blk || ((p.bq || p.to) && d > 40))) {
        const w = wy_ || this.way(p, 26, tg, F);
        ax = w[0];
        az = w[1];
      }
    } else if (wy_ && (p.k || p.t0 > 0.25)) {
      ax = wy_[0];
      az = wy_[1];
    }
    if (ax != null) {
      const e = wrap(Math.atan2(ax - p.x, az - p.z) - p.h),
        w =
          D.h *
          (p.hm || 1) *
          (tg && tg.ds ? 0.7 : 1) * // в заносе увернуться легче
          (tg && tg.me && !p.c?.me ? (p.c?.isNet ? 0.85 : AIM[hk.lvl?.() ?? 1]) : 1) *
          Math.min(1, 0.35 + (p.t0 || 0) * (p.hm ? 2.2 : 4)) *
          (p.bq || p.to || p.ov ? 1.9 : 1);
      p.h += cl(e, -w * dt, w * dt);
    }
    const n = Math.max(1, Math.ceil((p.v * dt) / 2.2));
    let dead = p.l <= 0;
    p.ce = dead ? 0 : 1; // доля шага, на которой путь кончился
    for (let q = 0; q < n && !dead && !rail; q++) {
      p.x += (Math.sin(p.h) * p.v * dt) / n;
      p.z += (Math.cos(p.h) * p.v * dt) / n;
      let hd = 1e9;
      for (const c of cars) {
        if (c === p.c || c.wr || c.out || c.hid || p.gs?.has(c.cid)) continue;
        if (p.fr && p.win && p.tg?.me && !p.c?.me && !c.me) continue; // точный выстрел по тебе обходит чужие машины
        const dx = c.x - p.x,
          dz = c.z - p.z,
          a = Math.abs(this.hk.y(c) + 0.55 - p.y),
          d2 = dx * dx + dz * dz;
        if (!(d2 < (p.rr || D.r) ** 2 && a < 2.3)) continue;
        if (c.ghost > 0 || (c.hopT > 0 && (c.alt || 0) > 0.55)) {
          // прошёл сквозь призрака или под подпрыгнувшей машиной: эту машину он больше не тронет
          if (!sim) (p.gs ||= new Set()).add(c.cid);
          continue;
        }
        // задел сразу двоих: берёт ближнего, порядок машин в списке ничего не решает
        if (d2 < hd - 1e-9 || (Math.abs(d2 - hd) <= 1e-9 && c.cid < hx.cid)) {
          hd = d2;
          hx = c;
          dead = true;
        }
      }
      if (!sim && p.k == 1) hk.poke?.(p);
      if (!dead && !p.ov && !(p.fr && p.win)) {
        if (sim) {
          if (!p.k && p.t0 - sim < 0.3 && hk.civAt?.(p.x, p.z, 0.7, p.y)) {
            dead = true;
            hx = 'wall';
          }
        } else {
          // машина города: лёгкий снаряд кончается, тяжёлый летит дальше. Сам удар считает meet: вдруг снаряд погасили раньше
          const c = hk.civAt?.(p.x, p.z, 0.7, p.y);
          if (c && !p.cv?.has(c)) {
            (p.cv ||= new Set()).add(c);
            (p.cl ||= []).push([c, p.x, p.y, p.z, (q + 1) / n]);
            if (!p.k) {
              dead = true;
              hx = 'wall';
            }
          }
        }
      }
      if (!dead && !p.ov && !(p.bq && tg) && !(p.fr && p.win) && T_.push && T_.push(p.x, p.z, 0.25, 0)) {
        dead = true;
        hx = 'wall';
      }
      if (!dead && T_.forks && rock(T_, p.x, p.z, p.y, p.s)) {
        dead = true;
        hx = 'wall';
      }
      if (dead) p.ce = (q + 1) / n;
    }
    const g0 = this.gnd(p.x, p.z, p.s, l.d),
      gy = g0 + (T_.gy ? p.up || 0 : 0) + 0.72,
      dY = tg ? Math.hypot(tg.x - p.x, tg.z - p.z) : 1e9,
      ty = dY < 34 && !cov ? hk.y(tg) + 0.6 : p.ov ? gy + Math.min(24, (dY - 34) * 0.5) : gy; // напрямую: взлетает над домами и падает на цель
    // подъём и спуск повторяет сразу, иначе на склоне быстрый снаряд идёт на метр выше или ниже дороги. Край крыши не склон
    if (Math.abs(g0 - p.g0) < p.v * dt * 0.3 + 0.05) p.y += g0 - p.g0;
    p.g0 = g0;
    p.y += (ty - p.y) * (1 - Math.exp(-9.5 * dt));
    return dead ? hx || 1 : 0;
  }
  update(dt, P, go) {
    if (!this.on) return;
    this.t += dt;
    const T_ = this.T,
      hk = this.hk,
      cars = hk.cars();
    for (const c of cars) c.cid ||= ++CID;
    for (let i = this.q.length - 1; i >= 0; i--) {
      const q = this.q[i];
      if ((q.t -= dt) <= 0) {
        this.q.splice(i, 1);
        if (!q.c.wr) {
          this.qj = q.soon ? q : null; // тревога о выстреле и о самом снаряде одна и та же
          this.ct = q.ct || null;
          this.icp = q.ic || null;
          const p = q.vol ? this.volley(q.c, q.k, q.tg, q.back) : this.launch(q.c, q.k, q.tg, q.back, q.vis);
          this.ct = this.qj = this.icp = null;
          if (p) {
            p.id = q.id;
            p.ci = q.ci;
          }
          if (q.o) {
            const { dh, ...o } = q.o;
            Object.assign(p, o);
            p.h += dh;
            p.y += 0.4;
          }
          hk.shot(q.c, q.o ? -11 : -1, null, q.back);
        }
      }
    }
    // ближний к твоей линии значок чуть подаётся навстречу, остальные в ряду стоят
    {
      const go_ = go && !P.wr && !P.out && P.arm && P.arm.length < 3,
        sx = Math.sin(P.yaw),
        sz = Math.cos(P.yaw);
      let b = null,
        bl = P.pkM > 0 ? 16 : 6.4;
      if (go_)
        for (const e of this.items) {
          const up = (P.alt || 0) - (e.h || 0);
          if (e.off > 0 || (P.rw === e.g && P.rwT > this.t) || up < -3 || up > (P.air > 0.05 ? 7.5 : 3)) continue; // в прыжке достаёт и снизу
          const dx = e.x - P.x,
            dz = e.z - P.z;
          if (Math.abs(dx) > 34 || Math.abs(dz) > 34) continue;
          const ah = dx * sx + dz * sz,
            la = Math.abs(dx * sz - dz * sx);
          if (ah > -2.5 && ah < 30 && la < bl) {
            bl = la;
            b = e;
          }
        }
      for (const e of this.items) {
        if (e !== b) {
          if (e.ox || e.oz || e.oy) {
            const k = Math.max(0, 1 - dt * 5);
            e.ox *= k;
            e.oz *= k;
            e.oy = (e.oy || 0) * k;
            if (Math.abs(e.ox) + Math.abs(e.oz) + Math.abs(e.oy) < 0.02) e.ox = e.oz = e.oy = 0;
          }
          continue;
        }
        const la = (e.x - P.x) * sz - (e.z - P.z) * sx,
          Mx = P.pkM > 0 ? 15 : 4.6, // магнит тянет со всей дороги
          m = Math.max(-Mx, Math.min(Mx, -la * 0.92)),
          k = Math.min(1, dt * 9);
        // взлетел над ним: поднимается навстречу
        e.oy = (e.oy || 0) + (Math.max(0, Math.min(6.5, (P.alt || 0) - (e.h || 0))) - (e.oy || 0)) * Math.min(1, dt * 11);
        e.ox += (sz * m - e.ox) * k;
        e.oz += (-sx * m - e.oz) * k;
      }
    }
    // значков на трассе сотни, машин восемь: заранее берём только тех, кто может взять, и дальних отсекаем одним сравнением
    const may = go ? cars.filter(c => !(c.wr || c.out || c.hid || c.hunt || !c.arm)) : null;
    if (go)
      for (const e of this.items) {
        if (e.off > 0) {
          if ((e.off -= dt) <= 0) {
            e.on = 0;
            if (e.k < 0) e.t = POOL[(this.R() * POOL.length) | 0];
          }
          continue;
        }
        for (let i = 0; i < may.length; i++) {
          const c = may[i],
            rx = e.x - c.x;
          if (rx > 8 || rx < -8) continue; // значок сдвигается к игроку не дальше 4,6 м, берут его с трёх
          if (c.wr || (c.rw === e.g && c.rwT > this.t)) continue;
          const dx = e.x + (c.me ? e.ox : 0) - c.x,
            dz = e.z + (c.me ? e.oz : 0) - c.z;
          if (dx * dx + dz * dz < (c.me ? 8.4 : 7) && Math.abs((c.alt || 0) - (e.h || 0) - (c.me ? e.oy || 0 : 0)) < 2.4) {
            if (this.give(c, e.t)) {
              /* из одного ряда берётся только один */ c.rw = e.g;
              c.rwT = this.t + 4;
              e.off = (e.t == 3 ? 9 : 6) / (this.dn || 1);
              this.fly.push({ x: e.x + e.ox, y: e.y + (e.oy || 0), z: e.z + e.oz, c, k: e.t, l: 0.24 });
              this.hk.shatter?.(e.x + e.ox, e.y, e.z + e.oz, e.t);
              hk.took(c, e.t, e);
            } else if (c.me) hk.full?.(e.t);
            break;
          }
        }
      }
    // соперники стреляют: чем выше уровень, тем чаще
    if (go)
      for (const c of cars) {
        if (c.me || c.isNet || c.wr || c.out || c.hunt || !c.arm) continue;
        if (!c.arm.length) continue; // заряды только с дороги, как у тебя: из воздуха ничего не появляется
        c.fcd -= dt;
        this.think(c, dt);
      }
    for (const c of cars) {
      if (c.sh > 0) {
        c.sh -= dt;
        c.shT = (c.shT || 0) + dt;
      }
      c.shH = Math.max(0, (c.shH || 0) - dt * 2.6);
    }
    // всё движется, потом разбираются встречи этого шага
    this.rest(dt, cars);
    for (const p of this.shots) {
      const o = (p.o ||= [0, 0, 0]);
      o[0] = p.x;
      o[1] = p.y;
      o[2] = p.z;
      p.hx = this.fly1(p, dt, cars);
      p.tr.unshift([p.x, p.y, p.z]);
      if (p.tr.length > (p.k ? 12 : 7)) p.tr.pop();
    }
    this.meet(dt, cars);
    this.threats = this.wn.step(dt, P, cars, go && !P.wr && !P.out);
    for (const e of this.items) if (e.on < 1) e.on += dt;
    for (let i = this.fly.length - 1; i >= 0; i--) if ((this.fly[i].l -= dt) <= 0) this.fly.splice(i, 1);
    this.lock = P.wr
      ? null
      : P.arm?.length && (P.arm[0] < 3 || P.arm[0] == 11 || P.arm[0] == 13 || P.arm[0] == 15)
        ? this.tgt(P, P.arm[0] < 3 ? P.arm[0] : 0, hk.back())
        : P.arm?.[0] === 12
          ? this.aim(P, 0, 110, 0.5)
          : P.arm?.[0] === 8
            ? this.aim(P, hk.back(), 240, 0.5)
            : !hk.back() && (P.arm?.[0] === 14 || P.arm?.[0] === 4 || P.arm?.[0] === 10)
              ? this.aim(P, 0, P.arm[0] === 14 ? 170 : 130, 0.35)
              : null;
  }
  // лента эмблем общая с приборами: её ставит main.js, как только она прочитана
  art(tex, cols, rows) {
    const u = this.im.material.uniforms;
    u.m.value = tex;
    u.gd.value.set(cols, rows, 0, 0);
  }
  draw(cam) {
    if (!this.on || !this.im.material.uniforms.m.value) return;
    const A = this.ia.array,
      B = this.ib.array;
    let n = 0;
    const cx = cam.position.x,
      cz = cam.position.z,
      near = this.hk.show?.() ? 34 : 0; // на показе сбитого и своей гибели плиток рядом с камерой нет
    for (const e of this.items) {
      if (e.off > 0 || n >= this.NI) continue;
      const D = Math.abs(e.x - cx) + Math.abs(e.z - cz);
      if (D > 330 || D < near) continue;
      const c = ARMS[e.t].c,
        k = Math.min(1, (330 - D) / 60);
      const o = Math.min(1, e.on / 0.45) - 1,
        po = e.on < 0.45 ? 1 + 2.7 * o * o * o + 1.7 * o * o : 1;
      A.set([e.x + e.ox, e.y + (e.oy || 0) + 0.1 * Math.sin(this.t * 2.4 + e.p), e.z + e.oz, 1.04 * k * Math.max(0.01, po)], n * 4);
      B.set([c[0], c[1], c[2], e.t], n * 4);
      n++;
    }
    // забранный значок сжимается к машине и рассыпается
    for (const q of this.fly) {
      if (n >= this.NI) break;
      const u = 1 - q.l / 0.24,
        w = u * u,
        c = ARMS[q.k].c;
      A.set([q.x + (q.c.x - q.x) * w, q.y + (this.hk.y(q.c) + 0.9 - q.y) * w, q.z + (q.c.z - q.z) * w, 1.04 * (1 - 0.55 * w)], n * 4);
      B.set([c[0], c[1], c[2], q.k + 0.02 + 0.95 * u], n * 4);
      n++;
    }
    this.im.geometry.instanceCount = n;
    this.im.visible = n > 0;
    if (n) {
      this.ia.needsUpdate = this.ib.needsUpdate = true;
    }
  }
}
