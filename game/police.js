// Погоня: полиция в городе и охотники на открытых картах. Один общий план на всех, а не каждый сам за себя.
// Один обгоняет и перегораживает дорогу, двое зажимают с боков, последний стреляет сзади. Впереди наряды раскатывают поперёк дороги цепь с шипами.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { frame, groundY, HALF } from './sim.js';
import { forkAt, hidden, lane, midAt } from './forks.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  F = {},
  M4 = new T.Matrix4(),
  Q = new T.Quaternion(),
  UP = new T.Vector3(0, 1, 0),
  V = new T.Vector3(),
  ONE = new T.Vector3(1, 1, 1),
  C = new T.Color(),
  SEG = 0.56, // длина звена цепи
  MAX = 200, // звеньев на все цепи сразу
  LAMPS = 80;
// по уровням: новичок, гонщик, профи, легенда
export const HUNT = {
  n: [3, 3, 4, 4], // сколько экипажей, если ступень не просит своё
  edge: [1.02, 1.08, 1.14, 1.2], // во сколько раз сильнее полностью прокачанной машины игрока
  bust: [3.2, 2.8, 2.3, 1.9], // за сколько секунд задерживают стоящего
  bite: [0.025, 0.035, 0.05, 0.065], // сколько прочности снимает один удар бортом
};
const SHOT = [9, 6.2, 4.4, 3.2], // раз в сколько секунд стреляют все вместе
  GUNS = [[0], [0, 0, 2], [0, 0, 1, 2], [0, 1, 2, 11]], // очередь, разряд, таран, рой
  POW = [0.4, 0.5, 0.62, 0.75], // доля обычного урона снаряда
  DROP = [20, 14, 10, 8], // раз в сколько секунд передний сбрасывает что-нибудь под колёса
  BELT = [27, 21, 17, 14], // раз в сколько секунд впереди цепь с шипами
  GAP = [6.2, 5.4, 4.7, 4.3], // ширина проезда в цепи, м
  WALL = [25, 20, 17, 14], // и заслон из машин
  SLAM = [3.2, 2.3, 1.7, 1.25], // раз в сколько секунд боковой бьёт бортом
  HURT = [0.06, 0.09, 0.12, 0.15], // сколько прочности снимают шипы
  FLAT = [2.6, 3.4, 4, 4.6], // и сколько секунд ехать на пробитых
  // места в строю: метров впереди тебя, вбок, за сколько секунд экипаж обязан туда доехать. Не успел: отдаёт место другому
  SPOT = { F: [25, 0, 9], B: [-13, 0, 6], L: [0.9, 2.75, 5], R: [0.9, -2.75, 5], X: [-24, 0, 8] };

export class Police {
  // hk: P, riv, AR, PL, trk, lvl(), city, feed, msg, sparks, snd, appear, on(c, k)
  constructor(scene, hk) {
    this.hk = hk;
    this.T = hk.trk;
    this.R = Math.random;
    this.belts = [];
    // звено: стальная пластина, четыре шипа и кольцо цепи
    const col = (g, r, gg, b) => {
        g = g.index ? g.toNonIndexed() : g;
        g.deleteAttribute('uv');
        const n = g.attributes.position.count,
          a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) a.set([r, gg, b], i * 3);
        g.setAttribute('color', new T.BufferAttribute(a, 3));
        return g;
      },
      L = [col(new T.BoxGeometry(SEG * 0.84, 0.05, 0.5).translate(0, 0.025, 0), 0.035, 0.035, 0.04)];
    for (const [x, z] of [
      [-0.13, -0.11],
      [0.13, -0.11],
      [-0.13, 0.11],
      [0.13, 0.11],
    ])
      L.push(col(new T.ConeGeometry(0.05, 0.26, 6).translate(x, 0.17, z), 0.86, 0.88, 0.92));
    for (const z of [-0.2, 0.2]) L.push(col(new T.TorusGeometry(0.085, 0.026, 5, 10).rotateX(Math.PI / 2).translate(SEG * 0.5, 0.06, z), 0.5, 0.52, 0.56));
    this.im = new T.InstancedMesh(mergeGeometries(L), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.55 }), MAX);
    this.im.frustumCulled = false;
    this.im.castShadow = false;
    this.im.receiveShadow = true;
    this.im.count = 0;
    scene.add(this.im);
    // светящаяся кромка со стороны водителя: цепь видно издалека и ночью
    this.gl = new T.InstancedMesh(new T.BoxGeometry(SEG * 0.72, 0.05, 0.05).translate(0, 0.05, -0.28), new T.MeshBasicMaterial({ color: new T.Color().setRGB(4.2, 0.62, 0.05) }), MAX);
    this.gl.frustumCulled = false;
    this.gl.count = 0;
    this.gl.layers.set(2);
    scene.add(this.gl);
    // маячки по всей цепи наряда
    this.lm = new T.InstancedMesh(new T.BoxGeometry(0.17, 0.3, 0.17), new T.MeshBasicMaterial(), LAMPS);
    this.lm.setColorAt(0, C.set(0));
    this.lm.frustumCulled = false;
    this.lm.count = 0;
    this.lm.layers.set(2);
    scene.add(this.lm);
    this.reset(0);
  }
  reset(on) {
    this.on = !!on;
    this.t = 0;
    this.belts.length = 0;
    this.shT = 5;
    this.drT = 9;
    this.dz = 0;
    this.beT = 11;
    this.waT = 19;
    this.roT = 0;
    this.gate = null; // проезд в заслоне впереди: [где, вбок, ширина]
    this.bw = this.bwT = 0; // ты развернулся и едешь против хода трассы: строй гонит в ту же сторону
    this.box = 0; // сколько секунд уже держат в коробке
    this.boR = 5; // пауза до следующей коробки
    this.sl = 0;
    this.pit = 5;
    this.dirty = 1;
    this.im.count = this.lm.count = this.gl.count = 0;
    this.hits = this.past = this.shots = this.boxes = this.drops = 0;
  }
  wrap(g) {
    const L = this.T.L;
    return g > L / 2 ? g - L : g < -L / 2 ? g + L : g;
  }
  rel(c) {
    return this.wrap(c.s - this.hk.P.s); // плюс: впереди тебя
  }
  // развилка: все места в строю меряются от середины той дороги, по которой едешь ты
  way() {
    const { P } = this.hk,
      T_ = this.T;
    this.c0 = lane(T_, P.s, P.d); // 0: главная
    this.F2 = T_.forks ? forkAt(T_, P.s) : null;
    this.hw = this.c0 ? this.F2.w : HALF;
    this.pd = P.d - this.c0;
    return this.pd;
  }
  mid(s) {
    return this.c0 && forkAt(this.T, s) == this.F2 ? midAt(this.T, this.F2, s) : 0;
  }
  // дороги в этом месте уже разошлись
  far(F, s) {
    return Math.abs(midAt(this.T, F, s)) > F.w + HALF + 4;
  }
  // кто что делает: места раздают так, чтобы весь строй собрался быстрее всего. Своё место держат, пока другой не успеет туда заметно раньше
  roles(A) {
    const pd = this.way(),
      n = A.length;
    if (!n) return;
    const one = A.find(c => c.role == 'L' || c.role == 'R')?.role,
      sd = one == 'L' && pd < this.hw - 4 ? 'L' : one == 'R' && pd > 4 - this.hw ? 'R' : pd < 0 ? 'L' : 'R', // с той стороны, где есть место
      W = n > 3 ? ['F', 'B', 'L', 'R'] : n == 3 ? ['F', 'B', sd] : n == 2 ? ['F', sd] : [sd],
      cost = (c, r) => {
        const [g, d] = SPOT[r],
          e = g - (c.rl_ ?? this.rel(c));
        return (e > 0 ? e / 15 : -e / 24) + (c.oth_ ? 3 : Math.abs(pd + d - (c.dr ?? c.d)) / 5) - (c.role == r ? 1.6 : 0) + (c.bad == r && this.t < c.badT ? 8 : 0) + (r == 'F' && e > 21 ? 1 : 0);
      };
    while (W.length < n) W.push('X'); // лишние едут вторым рядом
    for (let k = 0, ch = 1; ch && k < 6; k++) {
      ch = 0;
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++)
          if (cost(A[i], W[j]) + cost(A[j], W[i]) < cost(A[i], W[i]) + cost(A[j], W[j]) - 0.01) {
            [W[i], W[j]] = [W[j], W[i]];
            ch = 1;
          }
    }
    A.forEach((c, i) => {
      if (c.role != W[i]) c.roT_ = this.t;
      c.role = W[i];
    });
  }
  // где поставить экипаж впереди: далеко и за поворотом или домами, а не у тебя перед капотом
  ahead() {
    const { P } = this.hk,
      T_ = this.T,
      G = T_.gr;
    let at = 0;
    for (let g = 200 + Math.max(0, P.speed) * 1.1; g < 430; g += 15) {
      const f = frame(T_, P.s + g, F),
        a = Math.atan2(f.x - P.x, f.z - P.z) - P.yaw;
      if (T_.ramps?.some(r => Math.abs(this.wrap(r.s - f.s)) < 30)) continue;
      const K = T_.forks && forkAt(T_, f.s);
      if (K && K != forkAt(T_, P.s) && this.far(K, f.s)) continue; // ещё не знает, на какую дорогу ты свернёшь
      at = P.dist + g;
      if (G?.see ? G.see(P.x, P.z, f.x, f.z, 0) < 1 : Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.42) break;
    }
    return at;
  }
  shoot(c, k, back, tg) {
    const A = this.hk.AR;
    if (!A?.on || c.wr) return false;
    c.arm = [k];
    c.dmK = POW[cl(this.hk.lvl() | 0, 0, 3)] * [1, k ? 0.5 : 0.4, k ? 0.36 : 0.26][this.hk.soft?.() | 0]; // очередь это две трети всего урона в погоне
    const ok = A.fire(c, back, tg, 0);
    c.arm = [];
    return ok;
  }
  sees(c, P) {
    const G = this.T.gr;
    if (hidden(this.T, c, P)) return false;
    return !G?.see || G.see(c.x, c.z, P.x, P.z, 0) >= 1;
  }
  step(dt) {
    if (!this.on) return;
    const { P, riv, trk: T_, AR } = this.hk,
      lv = cl(this.hk.lvl() | 0, 0, 3),
      R = this.R,
      A = riv.filter(c => c.hunt && !c.wr && !c.out);
    this.t += dt;
    const pd = this.way();
    // куда едет игрок: места в строю считаются по его ходу, а не по ходу трассы
    {
      const f = frame(T_, P.s, F),
        va = P.vx * f.tx + P.vz * f.tz, // ход вдоль трассы
        nose = Math.sin(P.yaw) * f.tx + Math.cos(P.yaw) * f.tz,
        back = this.bw ? !(va > 5 || (va > -3 && nose > 0.3)) : va < -8;
      this.bwT = P.wr ? 0 : cl((this.bwT || 0) + (back ? dt : -dt), 0, 0.7);
      this.bw = P.wr ? 0 : this.bw ? +(this.bwT > 0) : +(this.bwT >= 0.7);
      this.bv = this.bw ? Math.max(0.01, -va) : 0;
    }
    const sg = this.bw ? -1 : 1;
    for (const c of A) {
      c.tn = this.bv;
      c.rl_ = this.rel(c) * sg;
      const l = lane(T_, c.s, c.d);
      c.dr = c.d - l;
      c.oth_ = !!this.F2 && !!l != !!this.c0 && forkAt(T_, c.s) == this.F2 && this.far(this.F2, c.s); // едет по другой дороге развилки
      // не доехал до места в срок или застрял: меняется с тем, кому ближе
      const o = c.ord;
      if (o && o.g != null && Math.abs(c.rl_ - o.g) < 8 && Math.abs(c.d - o.d) < 3) c.roT_ = this.t;
      if (c.swap || this.t - (c.roT_ ??= this.t) > (SPOT[c.role] || SPOT.X)[2]) {
        c.swap = 0;
        c.bad = c.role;
        c.badT = this.t + 6;
        c.roT_ = this.t;
        this.roT = 0;
        this.late = (this.late || 0) + 1;
      }
    }
    if ((this.roT -= dt) < 0 || A.length != this.nA) {
      this.roT = 0.6;
      this.nA = A.length;
      this.roles(A);
    }
    const calm = !!P.wr || P.ghost > 0 || P.fan > 0; // разбит, только вернулся или призрак: дают уехать
    const cut = !!P.br || Math.abs(pd) > this.hw + 1.5; // на коротком пути: ждут у выезда
    let fr = null,
      side = 0;
    for (const c of A) {
      if (c.oth_) continue;
      if (c.role == 'F') fr = c;
      if (/[LR]/.test(c.role) && Math.abs(c.rl_) < 5.5 && Math.abs(c.d - P.d) < 4.4) side++;
    }
    // коробка: передний уже впереди, боковые рядом. Передний тормозит, боковые держат
    this.boR -= dt;
    // впереди заслон или цепь: в проезд не суются и в коробку не берут, дорога к нему свободна
    if (this.gate && (this.bw || this.wrap(this.gate[0] - P.s) < -12)) this.gate = null;
    const gg = this.gate ? this.wrap(this.gate[0] - P.s) : 1e9,
      gt = gg < 50 + Math.max(0, P.speed) * 1.2 ? this.gate : null;
    if (this.box > 0) {
      this.box -= dt;
      if (this.box <= 0 || gt || calm || !fr || fr.rl_ < 1 || fr.rl_ > 45) {
        this.box = 0;
        this.boR = [12, 6.5, 4.5, 3.5][lv];
      }
    } else if (lv > 0 && fr && side && fr.rl_ > 5 && fr.rl_ < 38 && this.boR < 0 && !calm && !cut && !gt && P.speed > 14) {
      this.door = pd > 0 ? -1 : 1; // с этой стороны коробка открыта: там больше дороги
      this.box = [0, 3.6, 4.6, 5.4][lv];
      this.boV = P.speed;
      this.boxes++;
      this.hk.feed('Берут в коробку', 'r');
    }
    this.sl -= dt;
    this.pit -= dt;
    // ты встал: берут в кольцо, одна сторона открыта, уехать ещё можно
    if (P.speed < 6 && !calm && !gt) this.held = Math.min(1.5, (this.held || 0) + dt);
    else this.held = Math.max(0, (this.held || 0) - dt * 3);
    const hold = this.held > 0.6;
    if (hold && !(this.box > 0)) this.door = pd > 0 ? -1 : 1;
    const slam = this.sl < 0 && !calm && !hold;
    for (const c of A) {
      const o = (c.ord ||= {}),
        g = c.rl_;
      o.v = null;
      o.ram = 0;
      if (calm) {
        // дают прийти в себя: держатся сзади полукругом
        o.g = -22 - 6 * (c.vi % 3);
        o.d = ((c.vi % 3) - 1) * 3 + (c.oth_ ? c.d - c.dr : this.mid(c.s));
        continue;
      }
      if (c.role == 'F') {
        o.d = pd * 0.94;
        o.g = 25;
        if (this.box > 0) {
          this.boV = Math.max(this.boV - dt * [0, 5, 7, 9][lv], 8);
          o.g = 5.6;
          if (g < 13) o.v = this.boV;
        }
        if (this.box > 0) o.d = pd - this.door * 0.7;
        // перед ловушкой заметно уходит вперёд: видно, что сейчас бросит, и есть больше секунды, чтобы объехать
        if (this.dz > 0 && !gt && !this.box) o.g = Math.max(27, P.speed * 1.65 + 12);
        if (gt) {
          // проскакивает проезд заранее и дальше держится в стороне от него
          const u = this.wrap(gt[0] - c.s);
          o.g = 55;
          o.d = u > -14 ? gt[1] : gt[1] + (gt[1] > 0 ? -1 : 1) * (gt[2] / 2 + 2.2);
        }
        // обойти не может: едет мимо, а не тебе в корму
        if (g < 4) o.d = pd + (c.dr >= pd ? 3.1 : -3.1);
      } else if (c.role == 'B') {
        o.g = this.pit < 0 && lv > 0 ? -3.7 : -13 - 4 * Math.sin(this.t * 0.7);
        o.d = pd + (this.pit < 0 && lv > 0 ? (c.dr >= pd ? 1.35 : -1.35) : 1.6 * Math.sin(this.t * 0.9 + c.vi));
        // разворот: бьёт в заднее крыло и толкает корму вбок
        if (this.pit < 0 && lv > 0 && g > -5.6 && g < -2.2) {
          o.ram = 1;
          if (this.pit < -1.6) this.pit = [99, 9, 6.5, 5][lv] * (0.7 + 0.6 * R());
        }
        if (this.pit < -7) this.pit = 4;
        if (gt) {
          o.g = -20;
          o.ram = 0; // у самого проезда не толкают: шипы и таран вместе не обойти
        }
      } else if (c.role == 'X') {
        o.g = -24 - 5 * (c.vi % 2);
        o.d = pd * 0.5 + (c.vi % 2 ? 2 : -2);
      } else {
        const s = c.role == 'L' ? 1 : -1;
        o.g = 0.9;
        o.d = pd + s * 2.75;
        // у самой обочины места нет: пристраивается с другой стороны, но сзади
        if (Math.abs(o.d) > this.hw - 0.9) {
          o.g = -7;
          o.d = pd - s * 1.2;
        }
        // открытая сторона коробки: боковой держится у заднего крыла, вырваться можно
        if (this.box > 0 && s == this.door) {
          o.g = -6.4;
          o.d = pd + s * 3.4;
        }
        if (gt) {
          o.g = s > 0 ? -9 : -14;
          o.d = pd + s * 2;
        }
        if (slam && !gt && Math.abs(g) < 4 && Math.abs(c.d - P.d) < 4) {
          o.ram = 1;
          this.sl_ = 1;
        }
      }
      if (hold) {
        o.ram = 0;
        o.v = null;
        o.g = { F: 6.4, B: -6.2, L: 0.6, R: 0.6 }[c.role] ?? -13;
        if (c.role == 'F' || c.role == 'B') o.d = pd;
        else if (c.role != 'X') {
          const s = c.role == 'L' ? 1 : -1;
          o.d = pd + s * 2.9;
          if (s == this.door || Math.abs(o.d) > this.hw - 0.9) o.g = -13;
        }
      }
      if (c.oth_) {
        // остров между вами: едет по своей и ждёт там, где дороги сойдутся
        o.d = c.d - c.dr;
        o.ram = 0;
        o.v = null;
      } else o.d += this.mid(c.s);
    }
    if (this.sl_ && this.sl < -0.55) {
      this.sl_ = 0;
      this.sl = SLAM[lv] * (0.75 + 0.5 * R()) * [1, 1.4, 1.8][this.hk.soft?.() | 0];
    } else if (this.sl < -3) this.sl = 0.5;
    // стрельба: бьёт тот, у кого есть линия
    if ((this.shT -= dt) < 0 && !calm && !gt && AR?.on) {
      const c = A.filter(c => +(c.uT > 0.9) == this.bw && c.rl_ < -8 && c.rl_ > -150 && !(c.emp > 0) && this.sees(c, P)).sort((a, b) => b.rl_ - a.rl_)[0],
        f = A.find(c => +(c.uT > 0.9) == this.bw && c.rl_ > 9 && c.rl_ < 70 && this.sees(c, P)),
        k = GUNS[lv][(R() * GUNS[lv].length) | 0],
        bk = f && (!c || R() < 0.3) ? 1 : 0,
        s = bk ? f : c;
      if (s && !(P.sh > 0 && R() < 0.8) && this.shoot(s, bk ? 0 : k, bk, P)) {
        this.shots++;
        this.shT = SHOT[lv] * (0.7 + 0.6 * R()) * [1, 1.6, 2.1][this.hk.soft?.() | 0];
      } else this.shT = 0.35;
    }
    // передний сбрасывает под колёса: сеть, масло, мина или своя короткая цепь
    const far1 = Math.max(28, P.speed * 1.45); // столько метров до ловушки, чтобы заметить её и перестроиться
    if ((this.drT -= dt) < 0 && !calm && !gt && !cut && !this.box && fr && fr.rl_ > 6 && !this.bw && !(this.dz > 0)) {
      this.dz = 5.5; // готовится: 5,5 секунды, чтобы оторваться
      this.hk.feed('Перехватчик готовит ловушку', 'r');
    }
    if (this.dz > 0) {
      this.dz -= dt;
      if (calm || gt || cut || !fr || this.box > 0 || this.bw || this.dz <= 0) {
        this.dz = 0;
        this.drT = 3;
      } else if (fr.rl_ > far1 && fr.rl_ < far1 + 70 && gg - fr.rl_ > 40 + P.speed * 2.2 && this.clear(fr.s, 40 + P.speed * 2.2) && this.easy(this.T.lk, this.T.v, Math.floor((((fr.s % this.T.L) + this.T.L) % this.T.L) / this.T.ds) % this.T.N, 60, 17)) {
        const q = R();
        if (AR?.on && q < 0.55 ? this.shoot(fr, [14, 10, 4][(R() * (lv > 0 ? 3 : 2)) | 0], 1, null) : this.lay(fr.s - 4, cl(pd, -this.hw + 2.4, this.hw - 2.4) - 2.5, cl(pd, -this.hw + 2.4, this.hw - 2.4) + 2.5, 0.3, 0, this.mid(fr.s - 4))) {
          this.drops++;
          this.dz = 0;
          this.drT = DROP[lv] * (0.75 + 0.5 * R());
        }
      }
    } else if (this.drT < 0) this.drT = 0.3;
    // наряд впереди раскатывает цепь через всю дорогу, проезд один
    if ((this.beT -= dt) < 0 && !calm && !this.bw) this.beT = this.line(P, lv) ? BELT[lv] * (0.8 + 0.4 * R()) : 1.2;
    if (this.hk.city && (this.waT -= dt) < 0 && !calm && !this.bw) {
      const ok = this.clear(P.s + 325, Math.max(95, P.speed * 1.9)) && !(gg < 420) && this.hk.PL.block(P, i => this.easy(this.T.lk, this.T.v, i, 110, 14));
      if (ok?.length) this.gate = ok;
      this.waT = ok ? WALL[lv] * (0.8 + 0.4 * R()) : 1.5;
      if (ok) this.hk.feed('Впереди заслон', 'r');
    }
    this.cross(dt, P, lv);
  }
  // нет ли поблизости другой цепи
  clear(s, r) {
    return !this.belts.some(b => Math.abs(this.wrap(b.s - s)) < r);
  }
  // перед цепью len метров, где машина не прижата поворотом: у неё остаётся сцепление, чтобы перестроиться в проезд
  easy(lk, v, i, len, g) {
    const { N, ds } = this.T;
    for (let q = -2; q < len / ds; q++) {
      const j = (i - q + N) % N;
      if (Math.abs(lk[j]) * v[j] ** 2 > g) return false;
    }
    return true;
  }
  line(P, lv) {
    const T_ = this.T;
    for (let g = 165 + Math.max(0, P.speed) * 1.1; g < 420; g += 12) {
      const s = (((P.s + g) % T_.L) + T_.L) % T_.L,
        i = Math.floor(s / T_.ds) % T_.N,
        K = T_.forks && forkAt(T_, s),
        c0 = this.mid(s),
        lk = c0 ? K.lk : T_.lk,
        hw = c0 ? K.w : HALF;
      // на развилке ставят только на ту дорогу, которую ты уже выбрал: перед самым выбором это было бы нечестно
      if (K && (K != this.F2 || !this.far(K, P.s) || !this.far(K, s))) continue;
      if (Math.abs(lk[i]) > 0.004 || !this.easy(lk, c0 ? K.v : T_.v, i, 110, 14) || T_.inTun?.(s) || s < 40 || s > T_.L - 40) continue;
      if (T_.ramps?.some(r => Math.abs(this.wrap(r.s - s)) < 55) || !this.clear(s, Math.max(120, 40 + P.speed * 2.2))) continue;
      if (this.hk.PL?.cars.some(c => c.pol && Math.abs(this.wrap(c.s - s)) < 60)) continue;
      const w = GAP[lv],
        k = hw - w / 2 - 0.2,
        d = [k, -k, 0][(this.R() * 3) | 0];
      if (d - w / 2 > -hw + 0.6) this.lay(s, -hw + 0.1, d - w / 2, 0, 1, c0);
      if (d + w / 2 < hw - 0.6) this.lay(s, d + w / 2, hw - 0.1, 0, 1, c0);
      // экипаж за цепью, на закрытой стороне: маячки видно издалека
      if (this.hk.city && this.hk.PL?.civ1) {
        const c = this.hk.PL.civ1('S', (s + 7) % T_.L, d > 1 ? -HALF + 1.6 : d < -1 ? HALF - 1.6 : HALF - 1.3, 0xe8e8ea);
        c.pol = 1;
        c.yaw += d < -1 || !d ? -0.5 : 0.5;
      }
      this.gate = [s, d, w];
      this.hk.feed('Впереди шипы, проезд ' + (d > 1 ? 'слева' : d < -1 ? 'справа' : 'посередине'), 'r');
      return true;
    }
    return false;
  }
  // цепь от d0 до d1 (плюс это левая сторона) от середины дороги mid; t0 за сколько секунд раскатывается
  lay(s, d0, d1, t0 = 0, crew = 0, mid = 0) {
    const T_ = this.T,
      hw = mid ? this.hw : HALF;
    s = ((s % T_.L) + T_.L) % T_.L;
    if (T_.ramps?.some(r => Math.abs(this.wrap(r.s - s)) < 14)) return false;
    const f = frame(T_, s, {});
    d0 = Math.max(d0, -hw + 0.05) + mid;
    d1 = Math.min(d1, hw - 0.05) + mid;
    if (d1 - d0 < 1) return false;
    const n = Math.max(1, Math.floor((d1 - d0) / SEG)),
      b = { s: f.s, d0, d1, mid, hw, n, t: 0, t0, crew, L: crew ? 60 : 22, seg: [], g: this.wrap(f.s - this.hk.P.s), ty: f.ty };
    for (let i = 0; i < n; i++) {
      const d = d0 + (i + 0.5) * ((d1 - d0) / n),
        x = f.x + f.tz * d,
        z = f.z - f.tx * d;
      b.seg.push([x, (T_.gy ? T_.gy(x, z) + (T_.plat ? T_.plat(x, z) : 0) : groundY(f, d)) + 0.012, z]);
    }
    b.q = new T.Quaternion().setFromAxisAngle(UP, Math.atan2(f.tx, f.tz));
    this.belts.push(b);
    let sum = 0;
    for (let i = this.belts.length - 1; i >= 0; i--) if ((sum += this.belts[i].n) > MAX) this.belts.splice(i, 1);
    this.dirty = 1;
    return true;
  }
  cross(dt, P, lv) {
    for (let i = this.belts.length - 1; i >= 0; i--) {
      const b = this.belts[i],
        g = this.wrap(b.s - P.s),
        was = b.g;
      b.g = g;
      b.t += dt;
      if (b.t < b.t0 + 0.05) this.dirty = 1;
      if (b.t > b.L || g < -90) {
        this.belts.splice(i, 1);
        this.dirty = 1;
        continue;
      }
      if (b.hit || !(was > 0 && g <= 1.4 && was - g < 25) || P.wr) continue;
      if (g > 1.4) continue;
      b.hit = 1;
      if (P.fan > 0 || P.ghost > 0) continue;
      const w = 0.75,
        in_ = P.d > b.d0 - w && P.d < b.d1 + w;
      if (in_ && (P.alt || 0) < 0.5 && !P.br) {
        this.hits++;
        this.hk.pierce(b, HURT[lv], FLAT[lv]);
      } else if (b.crew && !P.br && Math.abs(P.d - b.mid) < b.hw + 1 && !this.belts.some(q => q !== b && Math.abs(this.wrap(q.s - b.s)) < 1 && P.d > q.d0 - w && P.d < q.d1 + w)) {
        this.past++;
        for (const q of this.belts) if (Math.abs(this.wrap(q.s - b.s)) < 1) q.hit = 1;
        this.hk.missed(in_);
      }
    }
  }
  draw(t) {
    if (!this.belts.length && !this.dirty) return;
    if (this.dirty) {
      this.dirty = 0;
      let n = 0;
      for (const b of this.belts) {
        const k = b.t0 ? cl(b.t / b.t0, 0.05, 1) : 1,
          m = Math.max(1, Math.round(b.n * k)),
          o = (b.n - m) >> 1; // раскатывается от середины к краям
        for (let i = o; i < o + m && n < MAX; i++) {
          M4.compose(V.set(...b.seg[i]), b.q, ONE);
          this.gl.setMatrixAt(n, M4);
          this.im.setMatrixAt(n++, M4);
        }
      }
      this.im.count = this.gl.count = n;
      this.im.instanceMatrix.needsUpdate = this.gl.instanceMatrix.needsUpdate = true;
    }
    let k = 0;
    const on = Math.sin(t * 14) > 0;
    for (const b of this.belts) {
      if (!b.crew || k > LAMPS - 2) continue;
      for (let e = 0, j = 0; e < b.n && k < LAMPS; e = e == b.n - 1 ? b.n : Math.min(b.n - 1, e + 5), j++) {
        const p = b.seg[e];
        this.lm.setMatrixAt(k, M4.compose(V.set(p[0], p[1] + 0.24, p[2]), b.q, ONE));
        this.lm.setColorAt(k++, j % 2 == 0 == on ? C.setRGB(8, 0.3, 0.1) : C.setRGB(0.15, 0.5, 8));
      }
    }
    this.lm.count = k;
    if (k) this.lm.instanceMatrix.needsUpdate = this.lm.instanceColor.needsUpdate = true;
  }
}
