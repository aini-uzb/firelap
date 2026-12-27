// Датчик «в тебя летит». Не гадает по расстоянию, а заранее проживает полёт: берёт копию снаряда и копии машин и гонит их
// вперёд той же функцией, по которой снаряд летит на самом деле (arms.js, fly1 и drg1). Попадёт в тебя: предупреждает и знает,
// через сколько секунд. Пролетит мимо, врежется в стену или в другого, упрётся в щит или в сетку: молчит. Сетка держит не всех:
// нити раздаются тем, кто долетит до неё первым, об остальных датчик предупреждает как обычно.
import { frame, groundY, HALF } from './sim.js';
import { lane, forkAt, midAt, cover } from './forks.js';
import { ballNet } from './contact.js';

const RR = [3.1, 4.1, 3.7], // радиус попадания ракеты, ядра и разряда (DM.r в arms.js)
  H = 1 / 30, // шаг предсказания, с
  N = 66, // на сколько шагов вперёд смотрим: 2,2 секунды
  NEAR = 0.7, // то, что лежит на дороге, тревожит за столько секунд: раньше не угадать, руль ещё уведёт
  LIM = 4, // не больше стольких полётов за кадр, остальные в следующем
  cl = (x, a, b) => (x < a ? a : x > b ? b : x);
const wrap = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
export const LOOK = N * H;

export class Warn {
  constructor(ar) {
    this.A = ar;
    this.list = []; // { x, z, k, t }: где сейчас, чем бьёт, через сколько секунд ударит
    this.W = new Map(); // угроза → что о ней известно
    this.G = new Map(); // машина → её путь на две секунды вперёд
    this.at = 0;
    this.v = 0;
    this.acc = 0;
  }
  reset() {
    this.W.clear();
    this.G.clear();
    this.list.length = 0;
    this.cr = null;
  }
  // двойник машины: всё как у неё, но место берётся из предсказания
  ghost(c) {
    let o = this.G.get(c);
    if (!o) {
      o = { c: Object.create(c), L: Array.from({ length: N + 1 }, () => ({ x: 0, z: 0, s: 0, d: 0, vx: 0, vz: 0, f: {} })), at: -1 };
      this.G.set(c, o);
    }
    if (o.at !== this.at) {
      o.at = this.at;
      this.road(c, o.L);
      this.fly(c, o.L);
    }
    return o;
  }
  put(o, i, half) {
    const g = o.c,
      q = o.L[i],
      w = half ? o.L[i - 1] : q; // посередине между двумя точками пути
    g.x = (q.x + w.x) / 2;
    g.z = (q.z + w.z) / 2;
    g.s = q.s;
    g.d = q.d;
    g.f = q.f;
    g.vx = q.vx;
    g.vz = q.vz;
    g.alt = q.a;
    if (g.hopT > 0 || g.c0) {
      // прыжок кончится посреди полёта снаряда
      const c = (g.c0 ||= Object.getPrototypeOf(g));
      g.hopT = Math.max(0, (c.hopT || 0) - i * H);
    }
  }
  // машина в прыжке: снаряд встретит её не на той высоте, где она сейчас
  fly(c, L) {
    const T = this.A.T,
      a0 = c.alt || 0,
      up = c.air > 0.05 || c.va > 0.6,
      va = c.va || 0;
    let a = a0;
    for (let i = 0; i <= N; i++) {
      if (up && i) {
        const t = i * H,
          y = a0 + va * t - 5.5 * t * t,
          g = T.plat ? T.plat(L[i].x, L[i].z, Math.max(a, 0.1)) || 0 : 0;
        a = Math.max(y, Math.min(g, a), 0);
      }
      L[i].a = a;
    }
  }
  // куда приедет машина, если поедет как едет: по дороге, по срезке или прямо
  road(c, L) {
    const T = this.A.T,
      f0 = frame(T, c.s, {}),
      vx = c.vx || 0,
      vz = c.vz || 0,
      va = vx * f0.tx + vz * f0.tz,
      vd = vx * f0.tz - vz * f0.tx,
      fire = c !== this.P && c.com > 0, // комета тянет всё время, пока горит
      ac = c === this.P ? this.acc : fire ? this.pull(c, va) : 0,
      sp = Math.hypot(vx, vz),
      cut = this.A.onCut(c.x, c.z),
      m2 = lane(T, c.s, c.d || 0), // едет по второй дороге развилки: дальше её середина уходит вбок и возвращается
      free = !cut && !m2 && Math.abs(c.d) > HALF + 3;
    let sF = c.s;
    for (let i = 0; i <= N; i++) {
      const t = i * H,
        q = L[i],
        u = Math.min(t, fire ? 1.5 : Math.max(0.6, c.emp || 0)), // мотор заглох: тормозит, пока молчит
        go = va * t + ac * u * (t - u / 2); // разгон держится недолго
      if (cut) {
        const b = cut.b,
          p0 = b.pts[Math.min(b.n, Math.max(0, cut.k))],
          s = vx * p0.t[0] + vz * p0.t[1] >= 0 ? 1 : -1,
          k = cut.k + (s * sp * t) / b.st;
        if (k >= 0 && k <= b.n) {
          const j = Math.min(b.n - 1, Math.floor(k)),
            m = k - j,
            a = b.pts[j],
            z = b.pts[j + 1];
          q.x = a[0] + (z[0] - a[0]) * m + a.t[1] * cut.e;
          q.z = a[1] + (z[1] - a[1]) * m - a.t[0] * cut.e;
          q.s = (((b.s0 + (b.len * k) / b.n) % T.L) + T.L) % T.L;
          frame(T, q.s, q.f);
          q.d = (q.x - q.f.x) * q.f.tz - (q.z - q.f.z) * q.f.tx;
          q.vx = a.t[0] * s * sp;
          q.vz = a.t[1] * s * sp;
          continue;
        }
        // срезка кончилась: дальше по большой дороге
        const over = (s > 0 ? k - b.n : -k) * b.st;
        q.s = (((s > 0 ? b.s0 + b.len + over : b.s0 - over) % T.L) + T.L) % T.L;
        q.d = 0;
        frame(T, q.s, q.f);
        q.vx = q.f.tx * s * sp;
        q.vz = q.f.tz * s * sp;
      } else if (free) {
        q.x = c.x + vx * t;
        q.z = c.z + vz * t;
        q.s = (((c.s + va * t) % T.L) + T.L) % T.L;
        frame(T, q.s, q.f);
        q.d = (q.x - q.f.x) * q.f.tz - (q.z - q.f.z) * q.f.tx;
        q.vx = vx;
        q.vz = vz;
        continue;
      } else {
        const e = (vd * (1 - Math.exp(-2 * t))) / 2; // вбок машина уходит недолго: водитель выравнивает
        if (m2) {
          // внутри поворота путь короче, наискосок длиннее: метры главной дороги идут не с той скоростью, что машина
          const A = forkAt(T, sF),
            o = A ? midAt(T, A, sF) : 0;
          if (i) {
            const n = A ? (midAt(T, A, sF + 3) - o) / 3 : 0;
            sF += (Math.hypot(va, vd) + ac * u) * H * Math.sign(va || 1) / (Math.max(0.35, 1 - L[i - 1].f.k * o) * Math.sqrt(1 + n * n));
          }
          q.s = ((sF % T.L) + T.L) % T.L;
          const B = forkAt(T, q.s),
            W = B ? B.w : HALF;
          q.d = (B ? midAt(T, B, q.s) : 0) + cl(c.d - m2, -W, W);
        } else {
          q.s = (((c.s + go) % T.L) + T.L) % T.L;
          q.d = cl(c.d + e, -HALF - 3, HALF + 3);
        }
        frame(T, q.s, q.f);
        const v = va + ac * u,
          w = vd * Math.exp(-2 * t);
        q.vx = q.f.tx * v + q.f.tz * w;
        q.vz = q.f.tz * v - q.f.tx * w;
      }
      q.x = q.f.x + q.f.tz * q.d;
      q.z = q.f.z - q.f.tx * q.d;
    }
  }
  // на сколько метров над своей дорогой: на подъёме и спуске сравнивать высоты двух далёких точек нельзя
  up(o) {
    const T = this.A.T;
    if (T.gy) return o.y - T.gy(o.x, o.z);
    const f = frame(T, o.s, (this.f_ ||= {}));
    return o.y - groundY(f, (o.x - f.x) * f.tz - (o.z - f.z) * f.tx);
  }
  // разные этажи: крыша и улица, либо дороги развилки, между которыми скала или стенка
  apart(a, b, h) {
    return Math.abs((a.alt || 0) - (b.alt || 0)) > h || cover(this.A.T, a, b);
  }
  // с какой силой комету тянет вперёд прямо сейчас: по тому, как растёт её скорость
  pull(c, v) {
    const o = this.G.get(c);
    if (!o) return 0;
    if (o.pt != null && this.A.t > o.pt && this.A.t - o.pt < 0.2) o.pa = (o.pa ?? 12) + (cl((v - o.pv) / (this.A.t - o.pt), -10, 30) - (o.pa ?? 12)) * 0.25;
    o.pt = this.A.t;
    o.pv = v;
    return o.pa ?? 12;
  }
  // полёт снаряда вперёд: через сколько секунд ударит в тебя, или 0
  shot(p, cars, n = N, i0 = 0) {
    const A = this.A,
      me = this.ghost(this.P),
      own = p.c && this.ghost(p.c),
      // точный выстрел обходит чужие машины, остальным они могут помешать
      all = p.fr && p.win && p.tg === this.P,
      L = all ? [me] : cars.filter(c => !c.wr && !c.out && !c.hid).map(c => this.ghost(c)),
      C = L.map(o => o.c),
      q = { ...p, c: own?.c || p.c, tg: p.tg ? this.ghost(p.tg).c : null, tr: null, cv: null, o: [0, 0, 0] },
      T_ = p.tg ? this.ghost(p.tg) : null,
      t0 = (p.t0 || 0) + 1e-6,
      nets = this.nets(p);
    // летит не в тебя: тревога, только если заденет наверняка, а не краем
    const r0 = (p.rr || RR[p.k]) * (p.er && !this.hold && p.tg === this.P ? 0.75 : 1), // решённый промах идёт мимо борта: край не в счёт
      mine = p.tg === this.P,
      // точный снаряд профи и легенды идёт по дороге сам, ему верим сразу. Остальные (новичок, гонщик, чужие) летят без рельса
      sharp = (p.fr && p.win && mine) || this.hold ? 0 : mine ? (p.er ? 0.9 : 0.8) : 0.95;
    this.cr = null;
    this.ph = p.hp;
    for (let i = 1 + i0; i <= n; i++) {
      if (nets) (q.o[0] = q.x), (q.o[1] = q.y), (q.o[2] = q.z);
      // чем дальше миг встречи, тем меньше верим краю: вдали тревожит только то, что идёт в середину машины
      q.rr = r0 * (1 - sharp * cl((i * H - (mine ? 0.05 : 0.25)) / 0.4, 0, 1));
      // первые две трети секунды шаг вдвое мельче: вблизи снаряд доворачивает резко, и грубый счёт путает попадание с промахом
      for (let m = i - i0 <= 20 ? 1 : 0; m >= 0; m--) {
        for (const o of L) this.put(o, i, m);
        if (T_) this.put(T_, i, m);
        const r = A.fly1(q, i - i0 <= 20 ? H / 2 : H, C, t0);
        if (!r) continue;
        if (nets) this.cross(q, nets, i, p.k == 1 ? 0.7 : 0.35);
        if (r !== me.c) return 0;
        return sharp && i * H > 0.2 && Math.abs(A.hk.y(me.c) + 0.55 - q.y) > 1.6 ? 0 : i * H; // впритирку по высоте: пройдёт над крышей или под прыжком
      }
      if (nets) this.cross(q, nets, i, p.k == 1 ? 0.7 : 0.35);
      // по дороге впритирку чужая машина: скорее всего она и примет удар, пока молчим
      if (sharp && (i - i0) * H > 0.05) for (const o of C) if (o !== me.c && o !== q.c && (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < (r0 + 1.5) ** 2 && Math.abs(A.hk.y(o) + 0.55 - q.y) < 2.5) return 0;
    }
    return 0;
  }
  // ствол горит, снаряд вылетит через q.t секунд: примеряем этот выстрел
  soon(q, cars) {
    const i = Math.max(0, Math.round(q.t / H)),
      o = this.ghost(q.c),
      m = q.tg && this.ghost(q.tg);
    this.put(o, i);
    if (m) this.put(m, i);
    // к вылету машина повернёт вместе с дорогой, и ствол вместе с ней
    if (i) {
      const a = o.L[0],
        b = o.L[i];
      if (a.vx * a.vx + a.vz * a.vz > 9) o.c.yaw = q.c.yaw + wrap(Math.atan2(b.vx, b.vz) - Math.atan2(a.vx, a.vz));
    }
    const p = this.A.shell(o.c, q.k, m?.c, q.back, 0, q.ct?.er || 0);
    if (q.o) {
      Object.assign(p, q.o);
      p.h += q.o.dh;
      p.y += 0.4;
    }
    delete o.c.yaw;
    p.c = q.c;
    p.tg = q.tg;
    return this.shot(p, cars, N, i);
  }
  // чужие для снаряда p целые сетки, до которых он может долететь
  nets(p) {
    let L = null;
    for (const w of this.A.walls) if (w.c !== p.c && w.hp > 0 && !p.met?.has(w.id) && (w.x - p.x) ** 2 + (w.z - p.z) ** 2 < 640000) (L ||= []).push(w);
    return L;
  }
  // запоминаем, какую сетку и когда он пересечёт
  cross(q, L, i, r) {
    for (const w of L) {
      if (this.cr?.some(c => c[0] === w)) continue;
      const u = ballNet(q, w, r, (-w.t - (i - 1) * H) / H, 1);
      if (u >= 0) (this.cr ||= []).push([w, (i - 1 + u) * H]);
    }
  }
  // кого из летящих сетки погасят: нити достаются тем, кто пересечёт полотно раньше
  shield(out) {
    const E = [],
      cap = new Map();
    for (const [j, w] of this.W) if (w.cr && w.see === this.at) for (const [n, t] of w.cr) E.push([t, j.id || 0, w, n]);
    if (!E.length) return;
    E.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const hp = new Map();
    for (const [, , w, n] of E) {
      const c = cap.get(n) ?? n.hp,
        h = hp.get(w) ?? w.hp,
        k = Math.min(c, h);
      cap.set(n, c - k);
      hp.set(w, h - k);
    }
    for (let i = out.length - 1; i >= 0; i--) if (hp.get(this.W.get(out[i].j)) === 0) out.splice(i, 1);
  }
  dragon(d, cars) {
    const me = this.ghost(this.P),
      L = cars.filter(c => !c.wr && !c.out && !c.hid).map(c => this.ghost(c)),
      C = L.map(o => o.c),
      q = { ...d, c: d.c && this.ghost(d.c).c, did: new Set([...d.did].map(c => this.ghost(c).c)), tr: null, o: [0, 0, 0], ce: 1 },
      nets = this.nets(d);
    this.cr = null;
    this.ph = d.hp;
    for (let i = 1; i <= N; i++) {
      q.t += H;
      if (q.t > q.L || q.did.size >= 4) return 0;
      for (const o of L) this.put(o, i);
      if (nets) (q.o[0] = q.x), (q.o[1] = q.y), (q.o[2] = q.z);
      this.A.drg1(q, H, C);
      if (nets) this.cross(q, nets, i, 1.1);
      for (const o of C) {
        if (o === q.c || q.did.has(o) || o.ghost > 0) continue;
        if ((o.x - q.x) ** 2 + (o.z - q.z) ** 2 > 13 || Math.abs(this.A.hk.y(o) + 0.9 - q.y) > 3) continue;
        if (o === me.c) return i * H;
        if (o.sh > 0) return 0;
        q.did.add(o);
      }
    }
    return 0;
  }
  // соперник-комета: догонит ли, пока горит
  comet(c) {
    const P = this.P,
      a = this.ghost(P).L,
      b = this.ghost(c).L,
      // выбрала тебя: правит вбок, пока не поравняется (так же, как в arms.js)
      on = c.comT === P && !c.comE && !(c.alt > 1.5),
      T0 = cl(Math.hypot(P.x - c.x, P.z - c.z) / 30, 0.4, 1.5),
      // горит впереди: тревожит, только если вот-вот врежешься сам; сзади видно раньше
      fr = (c.x - P.x) * Math.sin(P.yaw) + (c.z - P.z) * Math.cos(P.yaw) > 0,
      n = Math.min(fr ? 24 : on ? 27 : 18, Math.floor(c.com / H));
    if (cover(this.A.T, c, P)) return 0;
    for (let i = 1; i <= n; i++) {
      const t = i * H,
        f = a[i].f,
        dx = a[i].x - b[i].x,
        dz = a[i].z - b[i].z,
        al = dx * f.tx + dz * f.tz,
        la = Math.abs(dx * f.tz - dz * f.tx),
        e = on ? Math.max(0, la - Math.min(13, la / T0) * Math.max(0, t - 0.12)) : la;
      if (Math.abs(a[i].a - b[i].a) < 2 && al * al + e * e < (5.7 - (this.hold ? 0 : 3 * cl(t - 0.2, 0, 1))) ** 2) return Math.max(t, (c.comW || 0) - this.A.t);
    }
    return 0;
  }
  wave(w) {
    const a = this.ghost(this.P).L,
      b = this.ghost(w.c).L,
      s = Math.sin(w.c.yaw),
      k = Math.cos(w.c.yaw);
    if (this.apart(w.c, this.P, 3.5)) return 0;
    for (let i = 1; i < 18; i++) {
      const t = w.t + i * H;
      if (t > 0.44) return 0;
      const r = t < 0 ? 0 : w.R * Math.min(1, 1 - Math.pow(1 - Math.min(1, t / 0.42), 2.4)),
        o = w.bk ? r : 0;
      if (Math.hypot(a[i].x - b[i].x + s * o, a[i].z - b[i].z + k * o) < r) return i * H;
    }
    return 0;
  }
  // луч ведёт цель только в узком секторе и жжёт тактами: ищем первый такт, на котором ты окажешься на линии. Сетка между вами
  // примет столько тактов, сколько в ней нитей
  ray(b) {
    const A = this.A,
      P = this.P,
      a = this.ghost(P).L,
      o = this.ghost(b.c).L,
      hd = f => Math.atan2(f.tx, f.tz),
      y0 = b.c.yaw + (b.back ? Math.PI : 0) - hd(o[0].f),
      tg = A.aim(b.c, b.back, 140, 0.26),
      T_ = tg && tg !== P ? this.ghost(tg).L : null, // ведёт другого: луч пойдёт за ним
      off = tg ? null : wrap(b.h - y0 - hd(o[0].f)),
      f0 = (P.x - b.x) * Math.sin(b.h) + (P.z - b.z) * Math.cos(b.h);
    if (Math.abs(A.hk.y(P) + 0.7 - b.y - (b.sl || 0) * f0) > 2.8) return 0;
    let net = A.net1(b, Math.max(1, f0), 0)[0]?.hp || 0;
    for (let t = Math.max(0.02, -b.t, b.tk || 0); t < 1.5 && b.t + t < b.L; t += 0.2) {
      const i = Math.min(N, Math.round(t / H)),
        x = a[i].x - o[i].x,
        z = a[i].z - o[i].z,
        D = Math.hypot(x, z),
        g = Math.atan2(x, z),
        y = y0 + hd(o[i].f),
        gt = T_ ? Math.atan2(T_[i].x - o[i].x, T_[i].z - o[i].z) : g,
        h = y + (off ?? cl(wrap(gt + (b.er || 0) / Math.max(10, D) - y), -0.26, 0.26)),
        f = D * Math.cos(g - h) - (b.back ? 0.3 : 2.4);
      if (f < 0 || f > b.wl + 1 || Math.abs(D * Math.sin(g - h)) > 2.3) continue;
      if (net-- > 0) continue;
      return t;
    }
    return 0;
  }
  // то, что лежит на дороге, заметно раньше тебя заденет другая машина: до тебя оно не доживёт. on(точка пути): задевает ли
  taken(m, t, on) {
    const n = Math.floor(t / H) - 4;
    if (n > 0)
      for (const c of this.cars) {
        if (c === this.P || c.wr || c.out || c.hid || (c === m.c && m.own > 0) || m.did?.has(c) || (c.x - m.x) ** 2 + (c.z - m.z) ** 2 > (12 + 100 * t) ** 2) continue;
        const L = this.ghost(c).L;
        for (let i = 0; i <= n; i++) if (L[i].a < 1 && on(L[i])) return 0;
      }
    return t;
  }
  // то, что лежит или вот-вот упадёт на дорогу: f(точка пути, время) отвечает, заденет ли
  spot(f, lim = NEAR) {
    const a = this.ghost(this.P).L,
      n = Math.min(N, Math.round(lim / H));
    for (let i = 1; i <= n; i++) if (f(a[i], i * H)) return i * H;
    return 0;
  }
  step(dt, P, cars, on) {
    const A = this.A,
      W = this.W,
      out = this.list,
      hk = A.hk;
    out.length = 0;
    this.P = P;
    this.cars = cars;
    this.at++;
    // разгон и торможение твоей машины: от них зависит, где встретит снаряд
    const v = Math.hypot(P.vx, P.vz);
    if (dt > 0) this.acc += (cl((v - this.v) / dt, -30, 30) - this.acc) * Math.min(1, dt * 8);
    this.v = v;
    if (!on) {
      if (W.size) W.clear();
      return out;
    }
    let left = LIM;
    // j угроза, как считать, номер способности. Ответ живёт до следующей проверки, время до удара тикает
    const see = (j, k, x, z, f, now, sure = 1, firm = 1, snap = sure > 1 ? 0.25 : 0.4) => {
      let w = W.get(j);
      if (!w) W.set(j, (w = { t: 0, n: 0, m: 0, on: 0, a: 9 }));
      w.see = this.at;
      w.a += dt;
      if (w.t) w.t = Math.max(0.001, w.t - dt);
      if (now || (left > 0 && w.a > (w.t && w.t < 0.8 ? 0.04 : 0.05))) {
        if (!now) left--;
        w.a = 0;
        this.cr = null;
        this.hold = w.on;
        const t = f();
        w.cr = this.cr?.map(([n, u]) => [n, A.t + u]);
        w.hp = this.cr ? this.ph : 1;
        // щит или фантом переживут удар: бояться нечего
        const r = t && !((P.sh || 0) > t + 0.03) && !((P.ghost || 0) > t) ? t : 0;
        if (r) {
          w.t = r;
          w.m = 0;
          w.n++;
          if (w.n > sure + (firm ? 0 : Math.floor(Math.max(0, r - 0.4) / 0.1)) || r < snap) w.on = 1; // два ответа подряд: точно в тебя, а издалека нужно больше
        } else {
          w.n = 0;
          w.m++;
          if (w.m > 1 || !w.on) w.on = w.t = 0;
        }
      }
      if (w.on) out.push({ x, z, k, t: w.t, j });
    };
    const reach = (x, z, u) => (x - P.x) ** 2 + (z - P.z) ** 2 < u * u;
    for (const p of A.shots) {
      if (p.c === P || !reach(p.x, p.z, (Math.max(p.v, p.fr ? 520 : 0) + v) * N * H)) continue;
      // не по тебе и летит прочь: не заденет
      if (p.tg !== P && (P.x - p.x) * Math.sin(p.h) + (P.z - p.z) * Math.cos(p.h) < -4 && !p.fr) continue;
      see(p.qj || p, p.vk ?? p.k, p.x, p.z, () => this.shot(p, cars, p.tg === P ? N : 22), 0, p.tg === P ? 1 : 2, p.fr && p.win && p.tg === P, p.tg === P ? 0.4 : 0.22); // летит в другого и заденет тебя по дороге: дальше секунды не угадать
    }
    // ствол уже горит, снаряд вылетит через миг
    for (const q of A.q)
      if (q.soon && !q.c.wr) see(q, q.o?.vk ?? q.k, q.c.x, q.c.z, () => (q.c.emp > 0 || cover(A.T, q.c, P) ? 0 : this.soon(q, cars)), 0, 1, 0, q.tg === P ? 0.4 : 0.22);
    for (const d of A.drg) if (d.c !== P && d.hp > 0 && !d.end && !d.did.has(P) && reach(d.x, d.z, 420)) see(d, 15, d.x, d.z, () => this.dragon(d, cars));
    for (const c of cars) if (c !== P && c.com > 0 && !c.wr && !c.out && !c.hid && !c.comD?.has(P) && reach(c.x, c.z, 200)) see(c, 12, c.x, c.z, () => this.comet(c), 1);
    this.shield(out); // сетка за спиной погасит первых: о них молчим
    // луч: пока накаляется, уже держит на прицеле. Сетка между вами примет столько тактов, сколько в ней нитей
    for (const b of A.beams)
      if (b.c !== P && !b.c.wr && b.x != null && reach(b.c.x, b.c.z, 150))
        see(b, 13, b.c.x, b.c.z, () => this.ray(b), 1);
    for (const w of A.waves) if (w.c !== P && !w.did.has(P) && !w.c.wr && w.t < 0.44) see(w, 6, w.c.x, w.c.z, () => this.wave(w), 1);
    // высоту сравниваем в миг встречи: в прыжке над кругом молнии или миной тревоги нет
    const y = P.alt || 0,
      lay = t => (this.hold ? 0 : cl((t - 0.2) / 0.5, 0, 1)), // издалека край не в счёт: руль ещё уведёт
      h0 = Math.atan2(P.vx, P.vz),
      yaw = q => P.yaw + (v > 5 ? wrap(Math.atan2(q.vx, q.vz) - h0) : 0), // куда смотрит кузов: в заносе он идёт боком
      R = 30 + v * NEAR;
    for (const m of A.mines) {
      if ((m.c === P && m.own > 0) || !reach(m.x, m.z, R + 30) || (m.fl && Math.abs(y + 0.3 - this.up(m)) > 8)) continue;
      // мина в полёте упрётся в чужую для неё сетку
      const net = m.fl && this.nets(m)?.some(w => w.t >= 0 && ballNet({ o: [m.x, m.y, m.z], x: m.x + m.vx * 0.6, y: m.y, z: m.z + m.vz * 0.6 }, w, 0.3) >= 0);
      const h = this.up(m);
      see(m, 4, m.x, m.z, () =>
        this.taken(m, this.spot((q, t) => {
          if ((!m.fl && Math.abs(q.a + 0.3 - h) > 1.5) || m.a > t || (m.fl && t > 0.7) || (net && t > 0.1)) return false;
          const f = m.fl ? t : 0,
            dx = q.x - m.x - (m.vx || 0) * f,
            dz = q.z - m.z - (m.vz || 0) * f,
            w = yaw(q),
            fx = Math.sin(w),
            fz = Math.cos(w),
            a = cl(dx * fx + dz * fz, -1.9, 1.9);
          return (dx - fx * a) ** 2 + (dz - fz * a) ** 2 < (2.1 - lay(t) * 1.45) ** 2;
        }), q => (q.x - m.x) ** 2 + (q.z - m.z) ** 2 < 6), 1, 1, 0.12);
    }
    for (const z of A.zones)
      if (z.c !== P && !z.did.has(P) && reach(z.x, z.z, R + 60)) see(z, 7, z.x, z.z, () => this.spot((q, t) => Math.abs(q.a - (z.up_ ??= this.up(z))) < 4.5 && z.t + t > 0 && z.t + t < z.L - 0.4 && Math.hypot(q.x - z.x, q.z - z.z) < z.r - lay(t) * 1.8, z.t < 0 ? 1.2 : NEAR), 1);
    for (const w of A.walls)
      if (!(w.c === P && w.own > 0) && !w.did.has(P) && w.hp > 0 && w.L >= 1e9 && reach(w.x, w.z, R))
        see(w, 14, w.x, w.z, () => this.taken(w, this.spot((q, t) => Math.abs(q.a - (w.up_ ??= this.up(w))) < 2.6 && w.t + t > 0.25 && Math.abs((q.x - w.x) * w.tx + (q.z - w.z) * w.tz) < 2.4 && Math.abs((q.x - w.x) * w.tz - (q.z - w.z) * w.tx) < w.w + 0.7 - lay(t) && !(P.com > t)), q => Math.abs((q.x - w.x) * w.tx + (q.z - w.z) * w.tz) < 2.4 && Math.abs((q.x - w.x) * w.tz - (q.z - w.z) * w.tx) < w.w), 1, 1, 0.12);
    for (const z of A.holes) {
      if (z.c === P) continue;
      const end = z.on ? z.L - z.t : 9; // схлопнется и ударит всех в двенадцати метрах
      // ещё летит: известно, где и когда раскроется
      let g = z,
        t0 = 0;
      if (!z.on) {
        const s = (((z.s0 + z.rng) % A.T.L) + A.T.L) % A.T.L,
          f = frame(A.T, s, {});
        g = z.to || { x: f.x + f.tz * z.d1, z: f.z - f.tx * z.d1, s, y: groundY(f, z.d1) };
        t0 = z.t0 - z.t;
      }
      const h = this.up(g);
      if (reach(g.x, g.z, R + 20)) see(z, 8, z.x, z.z, () => this.spot((q, t) => (Math.abs(end - t) < H * 0.75 && Math.hypot(q.x - z.x, q.z - z.z) < 11.8 - lay(t) * 3.6) || (!z.did.has(P) && Math.abs(q.a - h) < 5 && t > t0 && t < end && Math.hypot(q.x - g.x, q.z - g.z) < 3.5 - lay(t) * 1.8), NEAR), 1);
    }
    for (const b of hk.belts?.() || []) {
      if (b.hit || P.br || (P.alt || 0) > 0.5) continue;
      const T = A.T,
        g = ((((b.s - P.s) % T.L) + T.L * 1.5) % T.L) - T.L / 2;
      if (g < 0 || g > R) continue;
      const f = frame(T, b.s, (b.f_ ||= {})),
        d = cl(P.d, b.d0, b.d1);
      see(b, 4, f.x + f.tz * d, f.z - f.tx * d, () => this.spot(q => q.d > b.d0 - 0.75 && q.d < b.d1 + 0.75 && Math.abs(((((b.s - q.s) % T.L) + T.L * 1.5) % T.L) - T.L / 2) < 2.5), 1);
    }
    for (const [j, w] of W) if (w.see !== this.at) W.delete(j);
    if (this.G.size > 24) this.G.clear(); // соперники сменились: старых двойников не держим
    out.sort((a, b) => a.t - b.t);
    return out;
  }
}
