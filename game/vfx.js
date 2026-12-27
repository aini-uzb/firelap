// Рецепты эффектов: как из кирпичиков слоя (fxl.js) складываются взрывы, выстрелы, полёт, попадания, нитро, занос.
// У каждой способности три такта: заряд (до 80 мс у носа машины), полёт со следом и своим светом на дороге, попадание.
// Правило яркости: белое только тонкое ядро, дальше чистый цвет оружия, ореол темнее. Большие залитые пятна цвета не делаем: они слепят и съедают форму.
import { ARMS } from './arms.js';
import { waveSee, netSee, WAVE0, DP, DLEN } from './bfx.js';
import { Nitro, NC } from './nitro.js';
const R = Math.random,
  TAU = 6.2832,
  mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k],
  mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
  cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  FIRE = [2.4, 0.82, 0.19], // свет огня
  HOT = [2.2, 1.0, 0.34], // раскалённая искра
  DUST = [0.36, 0.33, 0.29],
  SOOT = [0.075, 0.07, 0.066];
// цвет света от оружия: чуть сочнее самого знака
const LC = ARMS.map(a => {
  const m = Math.max(...a.c);
  return a.c.map(v => (v / m) ** 1.15 * 3.2);
});
const PC = ARMS.map(a => {
  const m = Math.max(...a.c);
  return a.c.map(v => (v / m) * 1.7);
});

export class Vfx {
  constructor(L, U, hk) {
    this.L = L;
    this.U = U;
    this.hk = hk;
    this.hp = Array.from({ length: 48 }, () => ({ l: 0 })); // обручи
    this.hi = 0;
    this.st = Array.from({ length: 140 }, () => ({ l: 0 })); // полосы
    this.sti = 0;
    this.ch = Array.from({ length: 30 }, () => ({ l: 0, tr: [] })); // горящие куски с дымным хвостом
    this.ci = 0;
    this.dr = []; // драконы: кривая тела, распад
    this.q = []; // отложенное
    this.t = 0;
    this.sl = 0;
    this.nf = new Nitro(L, U, hk); // огонь из труб, блеск на кузове и ленты
  }
  reset() {
    this.L.reset();
    for (const e of this.hp) e.l = 0;
    for (const e of this.st) e.l = 0;
    for (const e of this.ch) e.l = 0;
    this.q.length = this.dr.length = 0;
  }
  far(x, z) {
    const c = this.hk.cam.position;
    return Math.hypot(x - c.x, z - c.z);
  }
  // у самой камеры вспышка меньше: своя стрельба не должна закрывать дорогу
  near(x, z) {
    return cl((this.far(x, z) - 1.5) / 14, 0.42, 1);
  }
  later(t, f) {
    this.q.push([t, f]);
  }

  // ---------- простые слова
  // обруч поперёк хода: h направление, r0..r1 радиус
  hoop(x, y, z, h, r0, r1, c, l = 0.35, w = 0.07, o) {
    const e = this.hp[this.hi++ % this.hp.length];
    Object.assign(e, { x, y, z, h, r0, r1, c, l, L: l, w, vx: 0, vz: 0, vy: 0, fl: 0, sd: R(), dl: 0, a: 1 }, o);
    return e;
  }
  flash(x, y, z, s, c, l = 0.14, o) {
    const k = this.near(x, z);
    this.L.add(6, x, y, z, s * 0.62 * k, l, { c: mul(c, 0.8), m: 1, sf: 0.5, nr: 1.4, ...o });
    this.L.add(5, x, y, z, s * 0.9 * k, l * 1.35, { c: mul(c, 0.55), h: 0, sf: 0.8, nr: 1.4, ...o });
  }
  ring(x, y, z, s, c, l = 0.5, o) {
    this.L.ring(x, y, z, s, mul(c, 0.62), l, 0.35 + s * 0.045, o);
  }
  pool(x, y, z, s, c, l = 0.1) {
    if (l < 0.05) this.L.glow(x, y + 0.8, z, s, mul(c, 2.2));
    else this.L.lamp(x, y + 0.8, z, s, mul(c, 2.6), l);
  }
  swirl(x, y, z, s, c, l = 0.4, o) {
    for (let i = 0; i < 2; i++) this.hoop(x, y - 0.6 + i * 0.5, z, 0, s * 0.35, s * 0.62, c, l, 0.05, { fl: 1, vy: 1.6, dl: i * 0.05, ...o });
  }
  streak(x, y, z, dx, dy, dz, s, c, l = 0.25, o) {
    const e = this.st[this.sti++ % this.st.length];
    Object.assign(e, { x, y, z, dx, dy, dz, s, c, l, L: l, vx: 0, vy: 0, vz: 0, k: 2 }, o);
    return e;
  }
  // угольки: висят в воздухе и медленно гаснут
  embers(x, y, z, n, v, c, vx = 0, vz = 0) {
    n = Math.ceil(n * (this.hk.lo ? 0.5 : 0.8));
    for (let i = 0; i < n; i++) {
      const a = R() * TAU,
        q = v * (0.25 + R());
      this.L.add(11, x, y, z, 0.07 + R() * 0.11, 0.7 + R() * 1.3, {
        c: mul(c, 1.5),
        vx: Math.cos(a) * q + vx,
        vy: 1 + R() * v * 0.75,
        vz: Math.sin(a) * q + vz,
        dr: 2.1,
        gr: 1.4,
        h: 0.8,
        sf: 0.1,
        nr: 1,
      });
    }
  }
  burst(x, y, z, n, v, c, vx = 0, vz = 0) {
    this.sp(x, y, z, vx * 0.7, vz * 0.7, n, v * 0.8, c, y - 0.8);
  }
  // искры во все стороны
  sp(x, y, z, vx, vz, n, v, c, g, up = 0.8, l = 0.55, w = 0.018) {
    n = Math.ceil(n * (this.hk.lo ? 0.5 : 1));
    for (let i = 0; i < n; i++) {
      const a = R() * TAU,
        e = R() * 1.25 - 0.12,
        q = v * (0.25 + R() * R() * 1.1),
        k = Math.cos(e) * q;
      this.L.spark(x, y, z, vx + Math.cos(a) * k, Math.sin(e) * q * up + 0.6, vz + Math.sin(a) * k, l * (0.45 + R() * 1.1), g, c, w * (0.7 + R() * 0.7));
    }
  }
  // искры веером в сторону h
  cone(x, y, z, h, wd, vx, vz, n, v, c, g, up = 0.35, l = 0.45) {
    n = Math.ceil(n * (this.hk.lo ? 0.5 : 1));
    for (let i = 0; i < n; i++) {
      const a = h + (R() + R() - 1) * wd,
        q = v * (0.3 + R() * 0.9);
      this.L.spark(x, y, z, vx + Math.sin(a) * q, (R() * up + 0.04) * q, vz + Math.cos(a) * q, l * (0.45 + R() * 1.1), g, c, 0.012 + R() * 0.012);
    }
  }
  // клуб дыма: старое слово игры, размеры и цвета прежние
  puff(x, y, z, vx, vz, sz, al, c, life) {
    const D = (c[0] + c[1] + c[2]) / 3;
    return this.L.add(R() < 0.5 ? 0 : 1, x + (R() - 0.5) * 0.35, y, z + (R() - 0.5) * 0.35, sz * 0.95, life * 1.15, {
      c: D > 0.6 ? mul(c, 0.8) : c,
      a: Math.min(0.92, al * 1.75),
      vx: vx + (R() - 0.5) * 1.4,
      vy: 0.4 + R() * 0.8,
      vz: vz + (R() - 0.5) * 1.4,
      dr: 1.9,
      gs: (sz * 2.3) / Math.max(0.5, life),
      w: (R() - 0.5) * 0.9,
      nr: 3.2,
      sf: 0.5 + sz * 0.5,
    });
  }
  // точка на контуре машины c, раздвинутом на o метров: a угол (0 нос, по часовой). Отдаёт x, z и куда смотрит борт
  rim(x, z, yaw, a, o, car = 1) {
    const nx = Math.sin(a),
      nz = Math.cos(a),
      X = car * 0.5 * cl(nx * 3, -1, 1) + nx * o,
      Z = car * 1.8 * cl(nz * 3, -1, 1) + nz * o,
      s = Math.sin(yaw),
      k = Math.cos(yaw);
    return [x + k * X + s * Z, z - s * X + k * Z, k * nx + s * nz, -s * nx + k * nz];
  }
  // колечко дыма или пыли от земли вокруг точки
  dust(x, y, z, n, v, s, l, o = {}) {
    n = Math.ceil(n * (this.hk.lo ? 0.6 : 1));
    const a0 = R() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU + R() * 0.3,
        q = v * (0.75 + R() * 0.5);
      this.L.add(i & 1, x + Math.sin(a) * s, y + 0.3, z + Math.cos(a) * s, s * 0.8, l * (0.7 + R() * 0.6), {
        c: DUST,
        a: 0.45,
        dr: 2.6,
        gs: s * 3,
        nr: 5,
        sf: 0.8,
        ...o,
        vx: (o.vx || 0) + Math.sin(a) * q,
        vy: 0.5 + R() * 0.6,
        vz: (o.vz || 0) + Math.cos(a) * q,
      });
    }
  }
  // столб огня или света вверх: мина, бак
  jet(x, y, z, h, w, c, vx, vz, l = 0.6) {
    const L = this.L;
    // низ клубится, выше рвутся языки пламени: столб, а не стопка шаров
    for (let i = 0; i < 3; i++) L.add(i & 1 ? 3 : 2, x + (R() - 0.5) * w, y + 0.5 + i * w * 0.45, z + (R() - 0.5) * w, w * (0.95 - i * 0.12), l * (0.7 + R() * 0.3), { c, vx: vx * 0.8, vy: h * (0.35 + i * 0.3), vz: vz * 0.8, dr: 2.4, gs: w * 1.4, dl: i * 0.015, h: 1.02, sf: 0.8, nr: 7 });
    for (let i = 0; i < 7; i++) {
      const s = w * (0.75 + R() * 0.6);
      L.add(4, x + (R() - 0.5) * w * 1.3, y + s * 0.8, z + (R() - 0.5) * w * 1.3, s, l * (0.5 + R() * 0.5), { c, vx: vx * 0.8 + (R() - 0.5) * 3, vy: h * (0.5 + R() * 1.1), vz: vz * 0.8 + (R() - 0.5) * 3, dr: 1.6, gs: s * 0.8, dl: 0.02 + i * 0.018, r: (R() - 0.5) * 0.5, h: 1.15, sf: 0.5, nr: 5 });
    }
  }
  // ветвистые разряды по кузову: 12 точек на бортах, крыше и капоте
  web(c, n = 6, C = LC[2], l = 0.16, w = 0.05) {
    const V = this.hk.vOf(c),
      G = V?.g,
      m = V?.root?.matrixWorld?.elements;
    if (!G || !m) return;
    const pt = () => {
        const x = (R() * 2 - 1) * 0.98,
          z = G.L[1] + R() * (G.L[0] - G.L[1]),
          top = Math.abs(z) < 0.9 ? G.H : G.H * 0.72,
          y = Math.abs(x) > 0.75 ? 0.2 + R() * (top - 0.35) : top + 0.03;
        return [x, y, z];
      },
      w0 = p => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
    for (let i = 0; i < n; i++) {
      const a = pt(),
        b = pt(),
        gnd = R() < 0.3;
      if (gnd) {
        b[0] = a[0] * 1.9;
        b[1] = 0.02;
      }
      this.L.bolt(0, 0, 0, 0, 0, 0, C, w * (0.7 + R() * 0.6), l * (0.6 + R() * 0.8), 0.2, 0, () => [...w0(a), ...w0(b)]);
    }
  }
  // разряды вокруг точки
  arcs(x, y, z, vx, vz, n = 12) {
    for (let i = 0; i < Math.min(8, Math.ceil(n / 3)); i++) {
      const a = R() * TAU,
        d = 1 + R() * 1.8,
        b = this.L.bolt(x, y, z, x, y, z, LC[2], 0.05, 0.1 + R() * 0.12, 0.22, 0);
      b.p = [x + (R() - 0.5) * 1.4, y + 0.3, z + (R() - 0.5) * 2, x + Math.cos(a) * d, y - 0.4 + R() * 1.4, z + Math.sin(a) * d];
      const t0 = this.t,
        q = b.p;
      b.f = () => {
        const s = this.t - t0;
        return [q[0] + vx * s, q[1], q[2] + vz * s, q[3] + vx * s, q[4], q[5] + vz * s];
      };
    }
    this.sp(x, y, z, vx * 0.8, vz * 0.8, n * 0.5, 9, PC[2], y - 0.5, 1, 0.3, 0.014);
    this.L.lamp(x, y + 0.5, z, 8, mul(LC[2], 1.1), 0.16, { vx, vz });
  }
  // кузов трётся о железо: сноп назад и вбок, раскалённое пятно в точке касания
  scrape(x, y, z, vx, vz, g) {
    const L = this.L,
      v = Math.hypot(vx, vz) || 1,
      n = Math.min(9, 3 + v * 0.12);
    for (let i = 0; i < n; i++) {
      const q = 0.35 + R() * 0.5;
      L.spark(x, y, z, vx * q + (R() - 0.5) * 7, R() * 4.6, vz * q + (R() - 0.5) * 7, 0.3 + R() * 0.6, g + 0.02, HOT, 0.012 + R() * 0.012);
    }
    L.add(5, x, y, z, 0.34 + R() * 0.2, 0.05, { c: mul(HOT, 0.9), h: 1.2, m: 1, sf: 0.2, nr: 1, vx, vz });
    L.lamp(x, y + 0.2, z, 5, mul(FIRE, 0.9 + R() * 0.7), 0.09, { vx, vz });
  }
  // линия прицела на дороге: бегущие чёрточки от носа к цели
  aim(P, c) {
    const L = this.L,
      C = mul(c, 1 / Math.max(...c)),
      n = P.length - 1;
    L.begin(8, n * 2.6);
    P.forEach((q, i) => L.pt(q[0], q[1], q[2], 0.09 + 0.16 * (i / n), C, 0.8, i / n));
    L.end();
  }
  // горящий кусок: летит, прыгает, тянет за собой дым
  chunk(x, y, z, vx, vy, vz, g, l = 1.3, c = null, s = 0.3) {
    const e = this.ch[this.ci++ % this.ch.length];
    Object.assign(e, { x, y, z, vx, vy, vz, g, l, L: l, c, s, sd: R() });
    e.tr.length = 0;
  }

  // ---------- взрывы
  // k размер (1 машина), C цвет оружия или null (огонь); half: цветная только сердцевина, вокруг настоящий огонь
  boom(x, y, z, vx = 0, vz = 0, k = 1, C = null, half = 0) {
    if (C) {
      const m = Math.max(...C);
      C = C.map(v => (v / m) * 1.7);
    }
    const L = this.L,
      D = this.far(x, z),
      nr = cl((D - 3) / 14, 0.5, 1),
      lo = this.hk.lo ? 0.6 : 1,
      lc = C ? mix(mul(C, 1.4), FIRE, half ? 0.5 : 0.25) : FIRE,
      hy = y + 1.1 * k;
    // такт 1: ядро и рваная звезда, 60 мс. Вспышка освещает кузова и дорогу, а не заливает кадр
    L.add(5, x, hy + 0.4 * k, z, 4.6 * k * nr, 0.1, { c: mul(lc, 0.95), h: 1.2, m: 1, vx, vz });
    L.add(6, x, hy + 0.3 * k, z, 5.2 * k * nr, 0.11, { c: mul(lc, 1.15), m: 1, vx, vz, sf: 1.4 });
    L.lamp(x, y + 2.2 * k, z, 34 * k, mul(lc, C ? 2.1 : 2.7), 0.45, { vx, vz, k: 9, p: 2 });
    L.lamp(x, y + 1.6, z, 17 * k, mul(lc, 0.85), 1.4, { vx: vx * 0.7, vz: vz * 0.7, p: 1.3 });
    // такт 2: огненный шар из клубов разного размера; между ними тёмные прогалины копоти, поэтому виден объём
    const ball = (ty, X, Y, Z, s, l, dl, o) =>
      L.add(ty, X, Y, Z, s, l, { c: C ? mul(C, 1) : null, vx: vx * 0.82, vy: 1.1 * k, vz: vz * 0.82, dr: 1.1, gs: s * 0.55, dl, h: 1, r: R() * TAU, w: (R() - 0.5) * 0.25, sf: 1.6 * k, nr: 12, ...o });
    ball(2, x, y + 2.1 * k, z, 4.4 * k, 1.35, 0, { h: 1.02, vy: 2.4 * k });
    const a0 = R() * TAU;
    for (let i = 0; i < 6; i++) {
      const a = a0 + i * 1.05 + R() * 0.5,
        d = (0.9 + R() * 1.2) * k,
        s = (2.3 + R() * 1.5) * k,
        up = i & 1 ? 1 : 0;
      ball(i % 3 ? 3 : 2, x + Math.cos(a) * d, y + (0.9 + up * 1.4 + R() * 0.7) * k, z + Math.sin(a) * d, s, 0.85 + R() * 0.5, 0.015 + i * 0.022, {
        h: 0.92 + R() * 0.2,
        c: C && (!half || i == 0 || i == 3) ? C : null,
        vx: vx * 0.8 + Math.cos(a) * (2 + R() * 1.7) * k,
        vz: vz * 0.8 + Math.sin(a) * (2 + R() * 1.7) * k,
        vy: (1.6 + up * 2.6 + R() * 1.4) * k,
      });
    }
    for (let i = 0; i < 5; i++) {
      // копоть внутри шара: режет сплошное жёлтое пятно на языки
      const a = a0 + 0.5 + i * 1.26,
        d = (0.8 + R() * 1.3) * k;
      L.add(i & 1, x + Math.cos(a) * d, y + (1 + R() * 2.2) * k, z + Math.sin(a) * d, (0.9 + R() * 0.5) * k, 0.75 + R() * 0.3, { c: [0.035, 0.03, 0.028], a: 0.85, vx: vx * 0.8 + Math.cos(a) * 4 * k, vy: (2 + R() * 2) * k, vz: vz * 0.8 + Math.sin(a) * 4 * k, dr: 1.1, gs: 1.7 * k, dl: 0.05 + i * 0.02, nr: 12, sf: 1.2 });
    }
    // огненные пальцы: языки вылетают из шара и загибаются вниз
    for (let i = 0; i < 5; i++) {
      const a = a0 + i * 1.26 + R() * 0.6,
        v = (9 + R() * 6) * Math.sqrt(k);
      for (let j = 0; j < 4; j++) ball(3, x, y + 1.4 * k, z, (0.8 - j * 0.15) * k, 0.3 + R() * 0.14, j * 0.022, { h: 1.05, c: C && !half ? C : null, vx: vx * 0.85 + Math.cos(a) * v * (1 + j * 0.28), vy: 4.5 + R() * 3, vz: vz * 0.85 + Math.sin(a) * v * (1 + j * 0.28), dr: 1.5, gr: 9, gs: 1.1 * k, sf: 0.8, nr: 7 });
    }
    L.shock(x, y + 1.2 * k, z, 17 * k, 1, 0.44, vx * 0.5, vz * 0.5);
    L.ring(x, y, z, 16 * k, mul(lc, 0.85), 0.46, 0.9 * k, { vx: vx * 0.4, vz: vz * 0.4 });
    // пыль кольцом по земле, меньше чем через секунду её нет: дорога снова чистая
    const n = Math.round(14 * lo * Math.min(1, k + 0.2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 0.3,
        v = (12 + R() * 8) * Math.sqrt(k);
      L.add(i & 1, x + Math.cos(a) * 1.3 * k, y + 0.45, z + Math.sin(a) * 1.3 * k, 0.75 * k, 0.55 + R() * 0.35, {
        c: DUST,
        a: 0.5,
        vx: vx * 0.35 + Math.cos(a) * v,
        vy: 0.6 + R() * 0.8,
        vz: vz * 0.35 + Math.sin(a) * v,
        dr: 2.7,
        gs: 3.3 * k,
        nr: 9,
        sf: 1,
      });
    }
    // такт 3: искры, горящие куски с дымными хвостами, дым столбом вверх, огонь на земле
    this.sp(x, hy, z, vx * 0.55, vz * 0.55, 90 * k, 22 * Math.sqrt(k), C ? mix(C, HOT, 0.4) : HOT, y + 0.03, 1, 1, 0.026);
    if (D < 130)
      for (let i = 0; i < Math.round(7 * k * lo); i++) {
        const a = R() * TAU,
          v = 6 + R() * 11;
        this.chunk(x, hy, z, vx * 0.6 + Math.cos(a) * v, 7 + R() * 9, vz * 0.6 + Math.sin(a) * v, y + 0.08, 0.9 + R() * 0.8, C && i & 1 ? C : null, 0.18 + R() * 0.22);
      }
    for (let i = 0; i < Math.round(7 * k * lo) + 1; i++) {
      const a = R() * TAU;
      // дым рождается над машиной и сразу уходит вверх, под ним видно дорогу
      L.add(i & 1, x + Math.cos(a) * k, y + (2.6 + R() * 1.6) * k, z + Math.sin(a) * k, (1.3 + R() * 0.7) * k, 1.5 + R() * 1.1, {
        c: SOOT,
        a: 0.66,
        vx: vx * 0.42 + Math.cos(a) * 1.5,
        vy: 6 + R() * 3.4,
        vz: vz * 0.42 + Math.sin(a) * 1.5,
        dr: 0.8,
        gs: 1.9 * k,
        dl: 0.2 + i * 0.06,
        nr: 19,
        sf: 1.5,
        w: (R() - 0.5) * 0.5,
      });
    }
    for (let i = 0; i < Math.round(6 * k); i++) {
      const a = R() * TAU,
        d = (0.8 + R() * 2.6) * k,
        s = 0.5 + R() * 0.6 * k;
      L.add(4, x + Math.cos(a) * d, y + s * 0.86, z + Math.sin(a) * d, s, 0.9 + R() * 1.1, { c: C && i & 1 ? C : null, vx: vx * 0.04, vz: vz * 0.04, r: (R() - 0.5) * 0.2, dl: 0.18 + R() * 0.2, h: 1, sf: 0.3 });
    }
    this.embers(x, y + 1.2, z, 22 * k, 9 * k, C ? mul(C, 0.8) : [1.6, 0.6, 0.14], vx * 0.4, vz * 0.4);
  }
  // взрыв бака: столб огня вверх и кольцо, поменьше первого взрыва
  tank(x, y, z, vx, vz, k = 1, C = null) {
    this.boom(x, y, z, vx, vz, 0.55 * k);
    this.jet(x, y + 0.6, z, 8 * k, 1.5 * k, null, vx, vz, 0.75);
    if (C) {
      const c = mul(C, 1.7 / Math.max(...C));
      this.hoop(x, y + 1, z, 0, 0.8, 5.5 * k, c, 0.4, 0.1, { fl: 1, vx: vx * 0.6, vz: vz * 0.6 });
      this.sp(x, y + 1, z, vx * 0.6, vz * 0.6, 40, 17, c, y + 0.02, 1.2, 1, 0.024);
    }
  }
  // небольшая вспышка в цвете оружия: щит, снаряд о снаряд, конец полёта
  pop(x, y, z, k, n = 1) {
    const c = PC[k] || PC[0],
      D = this.far(x, z);
    if (D > 190) return;
    n = Math.min(2.4, n);
    this.flash(x, y, z, 2.4 * n, mul(c, 1.1), 0.13);
    this.L.lamp(x, y + 0.4, z, 5 + 5 * n, mul(LC[k] || LC[0], 1.5), 0.26);
    if (n > 0.45) this.sp(x, y, z, 0, 0, 9 * n, 9, mix(c, HOT, 0.25), y - 0.7, 0.8, 0.4);
    if (k == 2 || k == 7)
      for (let i = 0; i < 4; i++) {
        const a = R() * TAU,
          d = 1.2 + R() * 1.8 * n;
        this.L.bolt(x, y, z, x + Math.cos(a) * d, y + (R() - 0.35) * d, z + Math.sin(a) * d, LC[k], 0.045, 0.12, 0.25, 0);
      }
  }

  // Перехват: снаряд погашен сеткой, волной или другим снарядом. Короткая искра ровно в точке встречи, без огня и дыма: дорогу не закрывает.
  // У сетки вдобавок гаснет нить: ток бежит от места удара к кольям, потом нить темнеет (th рисует bfx.js)
  stop(e, k) {
    const { a, b, x, y, z } = e,
      L = this.L;
    if (b.tx != null) {
      const th = (b.th ||= [1, 1, 1]);
      for (let i = b.hp; i < Math.min(3, b.hp + Math.max(e.k, a.com > 0 ? 3 : 0)); i++) th[i] = 2.4;
      b.hx = cl(((x - b.x) * b.tz - (z - b.z) * b.tx) / b.w, -1, 1);
      b.ht = Math.max(b.ht || 0, 0.3);
    }
    if (e.land || this.far(x, z) > 190) return;
    const C = PC[k] || PC[0],
      Q = LC[k] || LC[0],
      ka = a.kd == 1 ? 15 : a.kd == 2 ? 4 : a.R != null ? 6 : a.wl != null ? 13 : (a.vk ?? a.k ?? 0),
      A = PC[ka] || C,
      hv = e.k > 1 || a.hp > 0 ? 1.35 : 1,
      gone = !(a.hp > 0);
    this.flash(x, y, z, 1.7 * hv, mul(C, 1.15), 0.1);
    L.lamp(x, y + 0.3, z, 6 * hv, mul(Q, 1.5), 0.22);
    // обруч поперёк полёта и искры цвета погашенного снаряда: видно, что именно погасло
    this.hoop(x, y, z, a.h ?? 0, 0.15, 1.15 * hv, C, 0.2, 0.06);
    if (gone || a.wl != null) this.sp(x, y, z, 0, 0, 14 * hv, 7, mix(A, HOT, 0.2), y - 0.7, 0.8, 0.35);
    if (b.tx != null) {
      // ток по гаснущей нити к обоим кольям
      const n = Math.min(3, Math.max(1, e.k)),
        s0 = b.hx * b.w;
      for (let i = 0; i < n; i++) {
        const h = b.y + 0.44 + 0.84 * Math.min(2, b.hp + i),
          at = s => [b.x + b.tz * s, h, b.z - b.tx * s];
        for (const s of [-1, 1]) {
          L.bolt(x, y, z, ...at(s0 + (s * b.w - s0) * 0.5), Q, 0.06, 0.12, 0.12, 0);
          L.bolt(...at(s0 + (s * b.w - s0) * 0.5), ...at(s * b.w), Q, 0.05, 0.2, 0.1, 0);
        }
      }
    } else if (b.R == null) L.bolt(x - 0.8, y - 0.4, z, x + 0.8, y + 0.5, z, mul(LC[ka] || Q, 0.8), 0.04, 0.09, 0.3, 1);
  }

  // ---------- такт 1: заряд и выстрел
  // c машина, k способность (-1 выстрел из очереди, -11 ракета роя), bk назад
  cast(c, k, bk = 0) {
    const L = this.L,
      hk = this.hk,
      D = this.far(c.x, c.z);
    if (D > 190 || k == null) return;
    const mini = k == -11,
      q = mini ? 11 : k < 0 ? 0 : k,
      C = PC[q],
      Q = LC[q],
      me = c === hk.P,
      y = hk.yOf(c),
      G = hk.vOf(c).g?.L || [2.3, -2.3],
      rear = !!bk,
      sg = rear ? -1 : 1,
      sy = Math.sin(c.yaw) * sg,
      cy = Math.cos(c.yaw) * sg,
      h = c.yaw + (rear ? Math.PI : 0),
      nose = rear ? -G[1] - 0.2 : G[0] + 0.25,
      F = (f, s = 0, u = 0.6) => [c.x + sy * f + cy * s, y + u, c.z + cy * f - sy * s],
      vx = c.vx || 0,
      vz = c.vz || 0,
      mv = { vx, vz },
      p = F(nose, 0, 0.7);
    // свет на капоте и дороге
    if (q != 6 && q != 9) L.lamp(p[0], p[1] + 0.3, p[2], q == 0 || q == 11 ? 6.5 : 10, mul(Q, me ? 0.85 : 1.5), q == 0 ? 0.12 : 0.26, mv);
    if (q == 0) {
      // два ствола у фар: звезда, конус искр, дымное колечко, обруч сжатого воздуха
      for (const s of [-0.7, 0.7]) {
        const a = F(nose, s, 0.52);
        L.add(6, ...a, 1.15, 0.085, { c: mul(C, 1.5), m: 1, sf: 0.2, nr: 1, ...mv });
        L.add(5, ...a, 1.3, 0.1, { c: mul(C, 0.8), h: 0.8, m: 1, sf: 0.3, nr: 1, ...mv });
        this.cone(a[0], a[1], a[2], h, 0.3, vx, vz, 7, 34, C, y + 0.02, 0.22, 0.24);
        this.streak(...a, sy * 2.6, 0.1, cy * 2.6, 0.13, C, 0.07, { vx: vx + sy * 20, vz: vz + cy * 20 });
        for (const e of [-1, 1]) L.add(0, ...a, 0.22, 0.45, { c: [0.42, 0.4, 0.37], a: 0.42, vx: vx * 0.75 + sy * 5 + cy * e * 3.4, vz: vz * 0.75 + cy * 5 - sy * e * 3.4, dr: 3, gs: 1.7, nr: 2 });
      }
      this.hoop(...F(nose + 0.4, 0, 0.62), h, 0.25, 1.05, C, 0.2, 0.05, { vx: vx + sy * 13, vz: vz + cy * 13 });
      if (k == 0 || k == -1) hk.shell?.(F(0.4, 0.95, 0.8), vx + cy * 4, vz - sy * 4, y);
    } else if (q == 1) {
      // воздух сжимается к носу, потом отдача назад: конус, обручи, пыль из-под колёс
      this.implode(p, 2.1, C, 22, vx, vz);
      this.web(c, 3, C, 0.16, 0.05);
      for (let i = 0; i < 4; i++) this.hoop(...F(nose + 0.5 + i * 1.3, 0, 0.75), h, 0.35, 1.2 + i * 0.55, C, 0.26 + i * 0.05, 0.1, { dl: i * 0.035, vx: vx * 1.05 + sy * 16, vz: vz * 1.05 + cy * 16 });
      L.shock(...F(nose + 1, 0, 0.8), 7.5, 1, 0.3, vx, vz);
      L.ring(c.x, y, c.z, 6.5, mul(C, 0.5), 0.34, 0.4, mv);
      for (let i = 0; i < 12; i++) {
        const s = i & 1 ? 1 : -1;
        L.add(i & 1, ...F(rear ? 0.6 : -2.1, s * (0.6 + R() * 0.4), 0.25), 0.42, 0.7 + R() * 0.4, { c: mix(DUST, C, 0.1), a: 0.5, vx: vx * 0.5 - sy * (3 + R() * 6) + cy * s * 5, vy: 0.8, vz: vz * 0.5 - cy * (3 + R() * 6) - sy * s * 5, dr: 2.4, gs: 2.4, nr: 3.5 });
      }
    } else if (q == 2) {
      // разряд бежит по кузову к носу и собирается в шар
      this.web(c, 11, Q, 0.2, 0.055);
      this.implode(p, 1.6, C, 12, vx, vz);
      for (let i = 0; i < 8; i++) {
        const a = F(nose - 0.4, (R() - 0.5) * 1.7, 0.3 + R() * 0.6);
        L.bolt(...a, ...F(nose + 1.8 + R() * 2.4, (R() - 0.5) * 3, 0.1 + R() * 1.7), Q, 0.075, 0.1 + R() * 0.08, 0.24, i < 3 ? 1 : 0);
      }
      for (const s of [-1, 1]) L.bolt(...F(1.2, s * 0.95, 0.4), ...F(1 + R() * 2, s * 2.6, 0.03), Q, 0.06, 0.15, 0.24, 0);
      L.add(9, ...p, 1.9, 0.18, { c: mul(C, 1.3), m: 1, sf: 0.3, nr: 1.5, ...mv });
      L.ring(c.x, y, c.z, 5.5, mul(C, 0.55), 0.32, 0.35, mv);
    } else if (q == 4) {
      // мину выплёвывает из носа вперёд или роняет из-под бампера назад
      const u = bk ? -1 : 1,
        a = F(bk ? nose : nose + 0.1, 0, bk ? 0.4 : 0.75);
      L.add(6, ...a, bk ? 0.9 : 1.4, 0.1, { c: C, m: 1, sf: 0.2, nr: 1, ...mv });
      L.add(5, ...a, bk ? 0.9 : 1.5, 0.13, { c: mul(C, 0.8), h: 0.5, m: 1, sf: 0.2, nr: 1, ...mv });
      if (!bk) this.hoop(...F(nose + 0.5, 0, 0.8), h, 0.2, 1, C, 0.24, 0.07, { vx: vx + sy * 15, vz: vz + cy * 15 });
      this.cone(...a, h, 0.7, vx * (bk ? 0.4 : 1), vz * (bk ? 0.4 : 1), 18, bk ? 7 : 20, C, y + 0.02, 0.4, 0.45);
      for (let i = 0; i < 7; i++) L.add(i & 1, ...a, 0.32, 0.6, { c: [0.25, 0.24, 0.23], a: 0.5, vx: vx * (bk ? 0.3 : 0.9) + sy * R() * 7 + R() * 3 - 1.5, vy: 0.6, vz: vz * (bk ? 0.3 : 0.9) + cy * R() * 7 + R() * 3 - 1.5, dr: 2, gs: 1.5, nr: 3 });
    } else if (q == 5) {
      // щит собирается из колец от кормы к носу, по дороге круг, искры у порогов
      for (let i = 0; i < 5; i++) this.hoop(...F((rear ? 1 : -1) * (2.3 - i * 1.15), 0, 0.75), c.yaw, 1.8, 1.3, C, 0.32, 0.05, { dl: i * 0.04, ...mv });
      L.ring(c.x, y, c.z, 4.2, mul(C, 0.5), 0.36, 0.3, mv);
      for (let i = 0; i < 22; i++) {
        const [x, z, nx, nz] = this.rim(c.x, c.z, c.yaw, R() * TAU, 0.6);
        L.add(11, x, y + 0.05 + R() * 0.3, z, 0.07 + R() * 0.08, 0.3 + R() * 0.3, { c: mul(C, 1.4), vx: vx - nx * 1.6, vy: 2 + R() * 2, vz: vz - nz * 1.6, dl: R() * 0.12, nr: 1 });
      }
    } else if (q == 6) {
      // воздух прижимается к бортам со всех сторон сразу, через 70 мс бьёт наружу. Дальше вал ведёт fields: он едет вместе с машиной
      const n = 34;
      for (let i = 0; i < n; i++) {
        const a = rear ? Math.PI + (i / n - 0.5) * 2.6 : (i / n) * TAU,
          d = 1.8 + R() * 1.6,
          [x, z, nx, nz] = this.rim(c.x, c.z, c.yaw, a, d),
          l = WAVE0 + R() * 0.02,
          Y = 0.15 + R() * 1.1;
        this.streak(x, y + Y, z, nx * 0.8, 0, nz * 0.8, 0.045, C, l, { vx: vx - (nx * d) / l, vz: vz - (nz * d) / l });
      }
      this.later(WAVE0, () => {
        if (c.wr) return;
        const Y = hk.yOf(c),
          VX = c.vx || 0,
          VZ = c.vz || 0;
        L.shock(c.x, Y + 0.8, c.z, rear ? 19 : 24, 1, 0.42, VX, VZ);
        for (let i = 0; i < 44; i++) {
          const a = rear ? Math.PI + (i / 44 - 0.5) * 2 : (i / 44) * TAU,
            [x, z, nx, nz] = this.rim(c.x, c.z, c.yaw, a, 0.3),
            v = 20 + R() * 26;
          L.spark(x, Y + 0.1 + R() * 0.7, z, VX + nx * v, 0.8 + R() * 4, VZ + nz * v, 0.35 + R() * 0.4, Y + 0.02, i % 3 ? C : HOT, 0.024);
        }
      });
    } else if (q == 7) {
      // заряд уходит в небо: столб молнии, обручи вверх, корни в асфальт
      const f = () => {
        const Y = hk.yOf(c);
        return [c.x, Y + 1.2, c.z, c.x + sy * 5, Y + 42, c.z + cy * 5];
      };
      L.bolt(...f(), Q, 0.2, 0.24, 0.07, 3, f);
      this.web(c, 9, Q, 0.24, 0.055);
      for (let i = 0; i < 4; i++) this.hoop(c.x, y + 0.5, c.z, 0, 2.1 - i * 0.35, 0.8, C, 0.4, 0.06, { fl: 1, vy: 10 + i * 4, dl: i * 0.045, ...mv });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + R() * 0.6,
          r = 2.4 + R() * 2;
        L.bolt(c.x + Math.cos(a) * r, y + 0.03, c.z + Math.sin(a) * r, c.x + Math.cos(a) * 0.7, y + 1.2, c.z + Math.sin(a) * 0.7, Q, 0.065, 0.16 + R() * 0.08, 0.2, 1);
      }
      L.ring(c.x, y, c.z, 6, mul(C, 0.6), 0.36, 0.4, mv);
    } else if (q == 8) {
      this.implode(p, 2.4, C, 26, vx, vz);
      for (let i = 0; i < 3; i++) this.hoop(...p, h, 1.6 - i * 0.2, 0.35, C, 0.22 + i * 0.05, 0.08, { dl: i * 0.04, vx: vx + sy * 8, vz: vz + cy * 8 });
      L.shock(...p, 5, -1, 0.28, vx, vz);
      for (let i = 0; i < 8; i++) L.add(i & 1, ...F(nose + 0.6, (R() - 0.5) * 2.4, 0.3 + R()), 0.5, 0.4, { c: [0.05, 0.02, 0.04], a: 0.7, vx: vx + sy * 6, vz: vz + cy * 6, dr: 1, gs: -0.6, nr: 2 });
    } else if (q == 9) {
      // развёртка: обручи проходят машину от носа до кормы и стирают её, борта осыпаются светом
      for (let i = 0; i < 5; i++) this.hoop(...F(2.4 * sg, 0, 0.72), c.yaw, 1.5, 1.32, C, 0.4, 0.055, { dl: i * 0.05, vx: vx - sy * sg * 13, vz: vz - cy * sg * 13 });
      L.lamp(c.x, y + 0.8, c.z, 8, mul(Q, 0.7), 0.4, mv);
      for (let i = 0; i < 40; i++) {
        const a = F((R() - 0.5) * 4.6, (R() - 0.5) * 2.1, 0.2 + R() * 1.1);
        L.add(11, ...a, 0.07 + R() * 0.09, 0.4 + R() * 0.6, { c: mul(C, 1.6), h: 1, vx: vx * 0.88, vy: 0.6 + R() * 2.6, vz: vz * 0.88, dr: 0.4, dl: R() * 0.2, sf: 0.1, nr: 1 });
      }
    } else if (q == 10) {
      // струя чёрного масла: вперёд бьёт фонтаном из носа, назад льётся из-под бампера
      const a = F(bk ? nose : nose - 0.1, 0, bk ? 0.35 : 0.8),
        f = bk ? 3 : 24,
        kv = bk ? 0.7 : 1;
      L.add(5, ...a, 1, 0.12, { c: mul(C, 0.7), h: 0.2, m: 1, sf: 0.2, nr: 1, ...mv });
      for (let i = 0; i < 22; i++) L.spark(...a, vx * kv + sy * f * (0.5 + R()) + (R() - 0.5) * 6, 1.5 + R() * 5, vz * kv + cy * f * (0.5 + R()) + (R() - 0.5) * 6, 0.5 + R() * 0.4, y + 0.02, mul(C, 0.42), 0.035, 0.1, 0.03);
      for (let i = 0; i < 12; i++) L.add(i & 1, ...a, 0.28 + R() * 0.2, 0.5 + R() * 0.3, { c: [0.022, 0.02, 0.024], a: 0.85, vx: vx * kv + sy * f * (0.35 + R() * 0.7) + (R() - 0.5) * 3.4, vy: 1 + R() * 2.6, vz: vz * kv + cy * f * (0.35 + R() * 0.7) + (R() - 0.5) * 3.4, dr: 1.4, gr: 9, gs: 1.2, nr: 2.4 });
    } else if (q == 11) {
      // ракета выходит с крыши: факел назад, дым клубом
      const s = R() < 0.5 ? -0.6 : 0.6,
        a = F(0.2, s, 1);
      L.add(6, ...a, 1, 0.09, { c: mul(C, 1.4), m: 1, sf: 0.2, nr: 1, ...mv });
      L.add(4, ...F(-0.3, s, 1.25), 0.45, 0.12, { c: C, r: 0, sf: 0.2, nr: 1.5, ...mv });
      this.cone(...a, h + Math.PI, 0.5, vx, vz, 7, 12, C, y + 0.02, 0.9, 0.28);
      for (let i = 0; i < 3; i++) L.add(i & 1, ...a, 0.2, 0.5, { c: [0.5, 0.53, 0.46], a: 0.4, vx: vx * 0.75 - sy * (3 + R() * 5), vy: 0.8 + R(), vz: vz * 0.75 - cy * (3 + R() * 5), dr: 2, gs: 1.8, nr: 2.5 });
    } else if (q == 12) {
      this.implode(F(1.6, 0, 0.7), 2.8, C, 26, vx, vz);
      this.hoop(...F(-2, 0, 0.7), c.yaw, 0.5, 1.9, C, 0.28, 0.08, { vx: vx * 0.72, vz: vz * 0.72 });
      this.hoop(...F(2.4, 0, 0.8), c.yaw, 0.4, 2.4, C, 0.34, 0.09, { dl: 0.05, vx: vx * 1.02, vz: vz * 1.02 });
      L.shock(c.x, y + 0.9, c.z, 10, 1, 0.36, vx, vz);
      L.ring(c.x, y, c.z, 7, mul(FIRE, 0.34), 0.36, 0.45, mv);
      for (let i = 0; i < 8; i++) {
        const a = F(-2 - R(), (R() - 0.5) * 1.9, 0.5);
        L.add(3, ...a, 0.9 + R() * 0.5, 0.5, { vx: vx * 0.72, vy: 0.8, vz: vz * 0.72, dr: 1.4, gs: 1.1, sf: 0.6, nr: 4 });
      }
    } else if (q == 13) {
      // линза у носа: свет стягивается, потом луч
      this.implode(p, 2, C, 26, vx, vz);
      for (let i = 0; i < 3; i++) this.hoop(...F(nose + i * 0.35, 0, 0.8), h, 1.3 - i * 0.25, 0.3, C, 0.18 + i * 0.04, 0.07, { dl: i * 0.02, ...mv });
      L.add(6, ...F(nose, 0, 0.9), 1.7, 0.16, { c: mul(C, 1.4), m: 1, sf: 0.3, nr: 1.2, ...mv });
      L.ring(c.x, y, c.z, 5, mul(C, 0.5), 0.3, 0.35, mv);
    } else if (q == 14) {
      // сеть вылетает комком: хлопок, обруч, разряды от машины к узлу
      const a = F(nose, 0, 0.6);
      L.add(6, ...a, 1.7, 0.12, { c: mul(C, 1.4), m: 1, sf: 0.3, nr: 1.2, ...mv });
      this.web(c, 5, Q, 0.18, 0.05);
      this.cone(...a, h, 0.8, vx, vz, 26, bk ? 14 : 30, C, y + 0.02, 0.4, 0.4);
      for (let i = 0; i < 2; i++) this.hoop(...F(nose + 0.3 + i * 0.7, 0, 0.7), h, 0.3, 1.5 + i * 0.5, C, 0.26, 0.09, { dl: i * 0.04, vx: vx + sy * 14, vz: vz + cy * 14 });
      for (let i = 0; i < 6; i++) L.add(i & 1, ...a, 0.3, 0.45, { c: [0.3, 0.33, 0.4], a: 0.4, vx: vx * 0.9 + sy * 5 + (R() - 0.5) * 7, vy: 0.5, vz: vz * 0.9 + cy * 5 + (R() - 0.5) * 7, dr: 2.4, gs: 1.9, nr: 2.6 });
      L.shock(...a, 5, 0.7, 0.24, vx, vz);
    } else if (q == 15) {
      // Дракон: перед машиной раскрывается круг, свет втягивается, рёв бьёт кольцами, из круга выходит голова
      this.implode(p, 3, C, 34, vx, vz);
      this.web(c, 6, Q, 0.22, 0.055);
      for (let i = 0; i < 3; i++) this.hoop(...F(nose + 0.9, 0, 0.95), h, 0.5, 1.7 + i * 0.16, C, 0.5 - i * 0.07, 0.13 - i * 0.03, { dl: i * 0.03, vx: vx * 1.02, vz: vz * 1.02 });
      for (let i = 0; i < 4; i++) this.hoop(...F(nose + 1.2, 0, 1), h, 0.8, 3.4 + i * 1.3, C, 0.36 + i * 0.05, 0.11, { dl: 0.08 + i * 0.05, vx: vx + sy * (14 + i * 7), vz: vz + cy * (14 + i * 7), a: 0.85 });
      L.add(6, ...F(nose + 0.7, 0, 1), 3 * (me ? 0.8 : 1), 0.2, { c: mul(C, 1.4), m: 1, sf: 0.5, nr: 2, ...mv });
      L.ring(c.x, y, c.z, 10, mul(C, 0.6), 0.5, 0.55, mv);
      L.lamp(...F(nose + 1, 0, 1.2), 17, mul(Q, me ? 0.8 : 1.4), 0.5, mv);
      L.shock(...F(nose + 1, 0, 0.9), 11, 1.1, 0.4, vx, vz);
      this.cone(...F(nose, 0, 0.9), h, 1, vx, vz, 40, 26, C, y + 0.02, 0.6, 0.6);
      for (let i = 0; i < 12; i++) L.add(i & 1, ...F(nose + R(), (R() - 0.5) * 2.2, 0.3 + R() * 1.1), 0.5, 0.6 + R() * 0.3, { c: [0.16, 0.05, 0.2], a: 0.6, vx: vx * 0.9 + sy * R() * 9 + (R() - 0.5) * 8, vy: 0.6 + R(), vz: vz * 0.9 + cy * R() * 9 + (R() - 0.5) * 8, dr: 2.2, gs: 2.2, nr: 4 });
    }
  }
  // дракон: по точкам пути строим кривую тела через равные метры и добавляем живую волну. Когда путь кончился, тело рассыпается от головы к хвосту
  dragons(A, dt) {
    const L = this.L,
      T = this.t,
      C = PC[15],
      Q = LC[15];
    if (!C) return;
    for (const d of A.drg || []) {
      let e = this.dr.find(e => e.d === d);
      if (d.end) continue;
      if (!e) {
        if (this.far(d.x, d.z) > 260) continue;
        this.dr.push((e = { d, p: Array.from({ length: DP }, () => [0, 0, 0]), len: DLEN, cut: 0, vis: 0, jaw: 0.5, ph: d.ph || 0 }));
      }
      const S = [[d.hx ?? d.x, d.y, d.hz ?? d.z], ...d.tr];
      let j = 0,
        a = S[0],
        w = 0;
      // длина пути: пока он короче тела, хвост ещё не вышел из круга
      let all = 0;
      for (let i = 1; i < S.length; i++) all += Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1], S[i][2] - S[i - 1][2]);
      e.vis = all >= DLEN ? 1 : all / DLEN;
      const bx = Math.sin(d.h),
        bz = Math.cos(d.h);
      for (let i = 0; i < DP; i++) {
        const need = (i / (DP - 1)) * DLEN;
        while (j < S.length - 1) {
          const b = S[j + 1],
            l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
          if (w + l >= need) break;
          w += l;
          a = b;
          j++;
        }
        const b = S[j + 1],
          l = b ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1 : 1,
          k = (need - w) / l,
          q = e.p[i];
        const x = b ? a[0] + (b[0] - a[0]) * k : a[0] - bx * (need - w),
          y = b ? a[1] + (b[1] - a[1]) * k : a[1],
          z = b ? a[2] + (b[2] - a[2]) * k : a[2] - bz * (need - w),
          u = i / (DP - 1),
          m = Math.min(1, u * 2.6) * (1 + u * 0.5) * Math.min(1, e.vis * 1.4),
          sw = Math.sin(u * 10.5 - T * 12 + e.ph) * 0.95 * m,
          up = Math.cos(u * 8.5 - T * 9.5 + e.ph) * 0.62 * m;
        q[0] = x + bz * sw;
        q[1] = Math.max(y + up, this.hk.gnd(x, z, y) + 0.75);
        q[2] = z - bx * sw;
      }
      // пасть: приоткрыта, у цели распахивается
      const g = d.tg ? Math.hypot(d.tg.x - d.x, d.tg.z - d.z) : 99;
      e.jaw += ((g < 26 ? 0.95 : 0.34 + 0.1 * Math.sin(T * 7)) - e.jaw) * Math.min(1, dt * 14);
      e.v = [bx * d.v, 0, bz * d.v];
      e.on = 1;
    }
    for (let n = this.dr.length - 1; n >= 0; n--) {
      const e = this.dr[n],
        P = e.p,
        live = (A.drg || []).includes(e.d) && !e.d.end;
      if (!live) {
        // распад: тело летит дальше по инерции и осыпается искрами
        if (!e.cut) {
          const h = P[0];
          L.add(6, h[0], h[1], h[2], 3, 0.16, { c: mul(C, 1.4), m: 1, sf: 0.6, nr: 3 });
          L.lamp(h[0], h[1], h[2], 14, mul(Q, 1.2), 0.4);
          L.shock(h[0], h[1], h[2], 9, 0.8, 0.34);
        }
        e.cut += dt * 1.9;
        const f = Math.max(0, 1 - e.cut);
        for (const q of P) {
          q[0] += e.v[0] * dt * 0.35 * f;
          q[2] += e.v[2] * dt * 0.35 * f;
          q[1] += dt * 0.8;
        }
        const i = Math.min(DP - 1, Math.floor(e.cut * (DP - 1)));
        for (let k = 0; k < 5; k++) {
          const q = P[i];
          L.add(11, q[0] + (R() - 0.5) * 1.2, q[1] + (R() - 0.5) * 1.1, q[2] + (R() - 0.5) * 1.2, 0.1 + R() * 0.16, 0.5 + R() * 0.7, { c: mul(C, 1.6), h: 1, vx: e.v[0] * 0.2 + (R() - 0.5) * 5, vy: R() * 3, vz: e.v[2] * 0.2 + (R() - 0.5) * 5, dr: 1.6, sf: 0.1, nr: 1 });
        }
        if (e.cut > 1.1) {
          this.dr.splice(n, 1);
          continue;
        }
      }
      const far = this.far(P[0][0], P[0][2]);
      if (far > 230) continue;
      const a = Math.max(0, 1 - e.cut * 1.6),
        h = P[0],
        d0 = [h[0] - P[1][0], h[1] - P[1][1], h[2] - P[1][2]],
        l0 = Math.hypot(...d0) || 1,
        f = d0.map(v => v / l0),
        sd = [f[2], 0, -f[0]],
        N = Math.max(3, Math.min(DP, Math.ceil(e.vis * DP)));
      // свет: под головой, серединой и хвостом
      for (const [i, r] of [[0, 11], [Math.floor(N * 0.45), 9], [N - 1, 7]]) {
        const q = P[i];
        L.glow(q[0], this.hk.gnd(q[0], q[2], q[1]) + 0.25, q[2], r, mul(Q, (i ? 0.5 : 0.7) * a)); // лампа у самой дороги: светит асфальт и машины, а не саму чешую
      }
      if (a > 0.05) {
        // грива и языки пламени вдоль хребта
        for (let s = -1; s <= 1; s++) {
          L.begin(1, e.ph + s);
          for (let i = 0; i < N; i++) {
            const u = i / (DP - 1),
              q = P[i],
              w = 0.42 + 0.35 * u;
            L.pt(q[0] + sd[0] * s * w + sd[0] * Math.sin(T * 15 + i * 0.9 + s) * 0.2, q[1] + 0.55 * (1 - u * 0.6) + (s ? 0 : 0.35) + Math.sin(T * 12 + i * 0.8) * 0.12, q[2] + sd[2] * s * w + sd[2] * Math.sin(T * 15 + i * 0.9 + s) * 0.2, (0.5 - 0.25 * u) * Math.min(1, 0.3 + i * 0.4), s ? C : [0.9, 0.3, 1.9], 0.34 * a, u);
          }
          L.end();
        }
        // усы: две тонкие плети от ноздрей
        for (const s of [-1, 1]) {
          L.begin(7, 0);
          for (let i = 0; i < 9; i++) {
            const u = i / 8,
              b = 1.75 - u * 4.6,
              o = 0.26 + Math.sin(u * 2.2) * 1.25;
            L.pt(h[0] + f[0] * b + sd[0] * s * o, h[1] + f[1] * b + 0.15 + Math.sin(u * 7 - T * 10 + s) * 0.42 * u, h[2] + f[2] * b + sd[2] * s * o, 0.075 * (1 - u * 0.7), [1.7, 0.9, 1.7], 1.25 * a, u);
          }
          L.end();
          // глаза горят: видно издалека
          L.add(5, h[0] + f[0] * 0.8 + sd[0] * s * 0.47, h[1] + f[1] * 0.8 + 0.4, h[2] + f[2] * 0.8 + sd[2] * s * 0.47, 0.42 * a, dt * 0.9, { c: [2.2, 1.35, 0.4], h: 1.1, m: 2, sf: 0.15, nr: 1 });
        }
        // жар в пасти и дыхание
        L.add(5, h[0] + f[0] * 1.25, h[1] + f[1] * 1.25 - 0.14, h[2] + f[2] * 1.25, (0.5 + e.jaw * 0.7) * a, dt * 0.9, { c: [1.7, 0.4, 0.8], h: 0.5, m: 2, sf: 0.2, nr: 1.5 });
        if (e.jaw > 0.6 && R() < dt * 50) L.add(3, h[0] + f[0] * 1.9, h[1] - 0.1, h[2] + f[2] * 1.9, 0.5, 0.3, { c: C, vx: e.v[0] * 0.95 + f[0] * 14 + (R() - 0.5) * 3, vy: 0.6, vz: e.v[2] * 0.95 + f[2] * 14 + (R() - 0.5) * 3, dr: 1, gs: 2.6, nr: 3, sf: 0.4 });
        for (let k = 0; k < 2; k++)
          if (R() < dt * 55) {
            const q = P[(R() * N) | 0];
            L.spark(q[0], q[1], q[2], e.v[0] * 0.45 + (R() - 0.5) * 7, 1 + R() * 4, e.v[2] * 0.45 + (R() - 0.5) * 7, 0.4 + R() * 0.5, q[1] - 2, k ? C : [1.8, 0.8, 2.2], 0.022);
          }
        if (R() < dt * 26) {
          const q = P[N - 1];
          L.add(11, q[0], q[1], q[2], 0.13 + R() * 0.13, 0.8, { c: mul(C, 1.4), h: 1, vx: e.v[0] * 0.2, vy: 0.5, vz: e.v[2] * 0.2, dr: 1.5, sf: 0.1, nr: 1 });
        }
        // пыль и вода из-под брюха
        if (live && R() < dt * 22) L.add(R() < 0.5 ? 0 : 1, h[0], this.hk.gnd(h[0], h[2], h[1]) + 0.3, h[2], 0.7, 0.5, { c: mix(DUST, C, 0.12), a: 0.35, vx: e.v[0] * 0.5 + (R() - 0.5) * 9, vy: 1, vz: e.v[2] * 0.5 + (R() - 0.5) * 9, dr: 2.2, gs: 2.6, nr: 5 });
      }
    }
    A.dsee = this.dr;
  }
  // частицы стягиваются в точку: заряд
  implode(p, r, C, n, vx = 0, vz = 0) {
    for (let i = 0; i < n; i++) {
      const a = R() * TAU,
        e = R() * 2 - 1,
        q = Math.sqrt(1 - e * e),
        l = 0.09 + R() * 0.05,
        d = r * (0.7 + R() * 0.6),
        x = Math.cos(a) * q * d,
        y = Math.abs(e) * d * 0.8,
        z = Math.sin(a) * q * d;
      this.streak(p[0] + x, p[1] + y, p[2] + z, x * 0.35, y * 0.35, z * 0.35, 0.035, C, l, { vx: vx - x / l, vy: -y / l, vz: vz - z / l });
    }
    this.L.add(5, p[0], p[1], p[2], r * 0.55, 0.14, { c: mul(C, 0.9), h: 1, m: 2, vx, vz, sf: 0.3, nr: 1.4 });
  }

  // ---------- такт 2: полёт
  shots(A, dt) {
    const L = this.L,
      T = this.t;
    for (const p of A.shots) {
      const kk = p.vk ?? p.k;
      if (this.far(p.x, p.z) > 170) continue;
      const C = PC[kk],
        Q = LC[kk],
        sx = Math.sin(p.h),
        sz = Math.cos(p.h),
        g = this.hk.gnd(p.x, p.z, p.y - 0.7),
        age = p.t0 || 0,
        gr = Math.min(1, 0.35 + age * 9), // снаряд надувается за 70 мс
        z = (p.sz || 1) * gr * (p.k == 1 ? 0.55 + 0.15 * p.hp : 1), // ослабленное ядро меньше
        up = p.c === this.hk.P && !p.back ? 0.85 * (1 - Math.exp(-age * 12)) * Math.exp(-age * 2.6) : 0,
        py = p.y + up, // свой снаряд сначала поднимается над крышей: из-за машины его видно сразу
        H = p.H || (p.H = [[p.x - sx * 0.6, py, p.z - sz * 0.6]]);
      // след хранит точки через равные метры: длина не зависит от частоты кадров
      const l = H[0];
      if (Math.hypot(p.x - l[0], p.z - l[2]) > 0.95) H.unshift([p.x, py, p.z]);
      const N = kk == 1 ? 13 : kk == 2 ? 11 : kk == 11 ? 16 : 11;
      while (H.length > N) H.pop();
      const S = [[p.x, py, p.z], ...H],
        n = S.length;
      if (kk == 0) {
        // снаряд очереди: раскалённая болванка, длинный трассер, вокруг него виток
        L.begin(2, 0);
        S.forEach((q, i) => L.pt(q[0], q[1], q[2], 0.3 * z * (1 - (i / n) * 0.6), C, 1.5, i / (n - 1)));
        L.end();
        L.begin(1, p.ph || 0);
        S.forEach((q, i) => {
          const a = T * 26 - i * 1.15,
            r = 0.3 * z * Math.min(1, i * 0.5);
          L.pt(q[0] + sz * Math.cos(a) * r, q[1] + Math.sin(a) * r, q[2] - sx * Math.cos(a) * r, 0.2 * z * (1 - (i / n) * 0.5), C, 0.8, i / (n - 1));
        });
        L.end();
        L.add(5, p.x, py, p.z, 1.15 * z, dt * 0.9, { c: mul(C, 1.1), h: 1.3, m: 2, sf: 0.2, nr: 1.2 });
        L.add(6, p.x, py, p.z, 0.55 * z * (0.8 + 0.4 * R()), dt * 0.9, { c: mul(C, 1.3), m: 2, sf: 0.2, nr: 1.2 });
        L.glow(p.x, g + 0.75, p.z, 7.5, mul(Q, 1.4), -sx * 4, 0, -sz * 4);
      } else if (kk == 1) {
        // Таран: тяжёлый шар плазмы, гнёт воздух, за ним вихрь и обручи
        L.add(8, p.x, py + 0.15, p.z, 1.5 * z, dt * 0.9, { c: mul(C, 1.1), m: 2, sf: 0.4, nr: 1.6, sd: p.ph });
        L.add(5, p.x, py + 0.15, p.z, 2.9 * z, dt * 0.9, { c: mul(C, 0.28), h: 0, m: 2, sf: 0.8, nr: 2 });
        L.warp(2, p.x, py + 0.15, p.z, 2.4 * z, 1);
        for (let s = 0; s < 2; s++) {
          L.begin(1, p.ph + s);
          S.forEach((q, i) => {
            const u = i / (n - 1),
              a = T * 17 + s * Math.PI - i * 0.62,
              r = (0.95 - 0.5 * u) * z * Math.min(1, i * 0.6);
            L.pt(q[0] + sz * Math.cos(a) * r, q[1] + 0.15 + Math.sin(a) * r * 0.85, q[2] - sx * Math.cos(a) * r, 0.44 * z * (1 - u * 0.6), C, 1.1, u);
          });
          L.end();
        }
        L.begin(1, p.ph + 5);
        S.forEach((q, i) => L.pt(q[0], q[1] + 0.1, q[2], (1.15 - (0.7 * i) / n) * z, C, 0.6, i / (n - 1)));
        L.end();
        L.glow(p.x, g + 0.95, p.z, 11 * z, mul(Q, 1.5), -sx * 3, 0, -sz * 3);
        p.hd = (p.hd || 0) + p.v * dt;
        if (p.hd > 6) {
          p.hd = 0;
          this.hoop(p.x - sx, py + 0.1, p.z - sz, p.h, 0.7 * z, 1.9 * z, C, 0.3, 0.05, { vx: sx * p.v * 0.25, vz: sz * p.v * 0.25 });
        }
        if (R() < dt * 40) {
          const s = R() < 0.5 ? 1 : -1;
          L.add(0, p.x + sz * s, g + 0.3, p.z - sx * s, 0.5, 0.7, { c: DUST, a: 0.32, vx: sz * s * 6 + sx * 8, vy: 0.7, vz: -sx * s * 6 + sz * 8, dr: 2.4, gs: 2.4, nr: 4 });
        }
      } else if (kk == 2) {
        // шаровая молния: ядро, ореол, ломаный хвост. Первые мгновения её держит разряд от машины
        L.add(9, p.x, py + 0.1, p.z, 1.75 * z, dt * 0.9, { c: mul(C, 1.25), m: 2, sf: 0.3, nr: 1.6, sd: p.ph });
        L.add(5, p.x, py + 0.1, p.z, 3 * z, dt * 0.9, { c: mul(C, 0.3), h: 0, m: 2, sf: 0.8, nr: 2.4 });
        const q = H[H.length - 1];
        if (H.length > 2) {
          L.zig(p.x, py + 0.1, p.z, q[0], q[1] + 0.1, q[2], Q, 0.13 * z, 1, 0.085, 1, p.ph + Math.floor(T * 26) * 3.1);
          L.zig(p.x, py + 0.1, p.z, q[0], q[1] + 0.1, q[2], C, 0.075 * z, 0.7, 0.13, 0, p.ph + 50 + Math.floor(T * 31) * 5.7);
          L.begin(1, p.ph);
          S.forEach((e, i) => L.pt(e[0], e[1] + 0.1, e[2], (0.7 - (0.45 * i) / n) * z, C, 0.55, i / (n - 1)));
          L.end();
        }
        if (age < 0.22 && p.c && !p.c.wr) {
          const e = p.back ? -2.2 : 2.3,
            Y = this.hk.yOf(p.c) + 0.75;
          for (let i = 0; i < 2; i++) L.zig(p.c.x + Math.sin(p.c.yaw) * e, Y, p.c.z + Math.cos(p.c.yaw) * e, p.x, py + 0.1, p.z, Q, 0.1, 1 - age * 4, 0.09, 1, p.ph + i * 9 + Math.floor(T * 30) * 2.3);
        }
        if (R() < dt * 34) {
          const a = R() * TAU,
            d = 0.8 + R() * 1.7;
          L.bolt(p.x, py, p.z, p.x + Math.cos(a) * d + sx * 2, g + 0.03, p.z + Math.sin(a) * d + sz * 2, Q, 0.05, 0.09, 0.2, 0);
          L.spark(p.x + Math.cos(a) * d, g + 0.05, p.z + Math.sin(a) * d, sx * p.v * 0.2, 2 + R() * 3, sz * p.v * 0.2, 0.3, g + 0.02, C, 0.014);
        }
        L.glow(p.x, g + 0.85, p.z, 10, mul(Q, 1.35 + 0.6 * R()), -sx * 3, 0, -sz * 3);
      } else {
        // Рой: ракета вьётся, за ней тонкая лента и дымок
        const w = i => Math.sin(T * 21 + p.ph + i * 0.8) * 0.17,
          u_ = i => Math.cos(T * 21 + p.ph + i * 0.8) * 0.13;
        L.begin(4, p.ph);
        S.forEach((q, i) => L.pt(q[0] + sz * w(-i), q[1] + u_(-i) + i * 0.02, q[2] - sx * w(-i), 0.12 + 0.34 * (i / n), [0.62, 0.68, 0.55], 1.1, i / (n - 1)));
        L.end();
        L.begin(2, 0);
        S.slice(0, 9).forEach((q, i) => L.pt(q[0] + sz * w(-i), q[1] + u_(-i), q[2] - sx * w(-i), 0.27 * z * (1 - (i / 9) * 0.5), C, 1.7, i / Math.min(8, n - 1)));
        L.end();
        L.add(5, p.x + sz * w(0), py + u_(0), p.z - sx * w(0), 0.95 * z, dt * 0.9, { c: mul(C, 1.3), h: 1.4, m: 2, sf: 0.2, nr: 1.2 });
        L.add(6, p.x + sz * w(0) - sx * 0.4, py + u_(0), p.z - sx * w(0) - sz * 0.4, 0.5 * z * (0.7 + 0.6 * R()), dt * 0.9, { c: mul(C, 1.4), m: 2, sf: 0.2, nr: 1.2 });
        L.glow(p.x, g + 0.75, p.z, 6, mul(Q, 1.1), -sx * 3, 0, -sz * 3);
      }
    }
    // воронка летит к месту: тёмный шар в розовом кольце
    for (const z of A.holes) {
      if (z.on || this.far(z.x, z.z) > 170) continue;
      const C = PC[8],
        H = z.H || (z.H = []);
      if (!H.length || Math.hypot(z.x - H[0][0], z.z - H[0][2]) > 1) H.unshift([z.x, z.y + 1, z.z]);
      if (H.length > 9) H.pop();
      L.add(8, z.x, z.y + 1, z.z, 0.95, dt * 0.9, { c: C, m: 2, sf: 0.3, nr: 1.5, sd: z.h });
      L.add(5, z.x, z.y + 1, z.z, 2.3, dt * 0.9, { c: mul(C, 0.3), h: 0, m: 2, sf: 0.8, nr: 2 });
      L.warp(2, z.x, z.y + 1, z.z, 2.3, 1);
      for (let s = 0; s < 2; s++) {
        L.begin(1, z.h + s);
        H.forEach((q, i) => {
          const u = i / Math.max(1, H.length - 1),
            a = T * 15 + s * Math.PI - i * 0.8;
          L.pt(q[0] + Math.cos(a) * 0.95 * (1 - u * 0.4), q[1] + Math.sin(a) * 0.95 * (1 - u * 0.4), q[2], 0.4 * (1 - u * 0.5), C, 1.2, u);
        });
        L.end();
      }
      L.glow(z.x, z.y + 0.9, z.z, 9, mul(LC[8], 1.3));
    }
  }
  // лучи, заслоны, кометы, фантомы, мины, зоны: то, что живёт несколько секунд
  fields(A, dt) {
    const L = this.L,
      hk = this.hk,
      T = this.t;
    // значки подсвечивают асфальт под собой
    for (const e of A.items) if (!(e.off > 0) && this.far(e.x, e.z) < 75) L.glow(e.x + e.ox, e.y - 0.75, e.z + e.oz, 3.1, mul(LC[e.t], 0.42));
    for (const b of A.beams) {
      if (b.x == null || this.far(b.x, b.z) > 170) continue;
      const C = PC[13],
        Q = LC[13],
        u = Math.min(1, b.t * 10, (b.L - b.t) * 6),
        sx = Math.sin(b.h),
        sz = Math.cos(b.h),
        n = b.len,
        ya = b.y + (b.c === hk.P && !b.back ? 0.5 : 0), // свой луч выходит над капотом
        E = [b.x + sx * n, b.y + 0.1 + (b.sl || 0) * n, b.z + sz * n],
        g = hk.gnd(E[0], E[2], E[1] - 0.8);
      const line = (k, w, a, sd) => {
        L.begin(k, sd);
        for (let i = 0; i <= 10; i++) {
          const q = (i / 10) ** 1.4;
          L.pt(b.x + sx * n * q, ya + (E[1] - ya) * q, b.z + sz * n * q, w * (0.75 + 0.25 * Math.min(1, q * 8)), C, a, q);
        }
        L.end();
      };
      if (b.t < 0) {
        // накаляется: тонкая нить уже держит цель, у машины собирается шар света
        const q = cl(1 + b.t / 0.42, 0, 1);
        line(3, 0.05 + 0.06 * q, (0.35 + 0.65 * q) * (0.7 + 0.3 * Math.sin(T * 90)), 0.3);
        L.add(5, b.x, ya, b.z, 0.5 + 1.4 * q, dt * 0.9, { c: C, h: 0.6 + q, m: 2, sf: 0.2, nr: 1.2 });
        L.glow(b.x + sx, hk.gnd(b.x, b.z, b.y - 0.7) + 0.7, b.z + sz, 3 + 3 * q, mul(Q, 0.9 * q));
        continue;
      }
      const pulse = 0.88 + 0.12 * Math.sin(T * 60) + 0.08 * R();
      line(3, 0.46 * u * pulse, 1.3 * u, n * 0.09);
      line(1, 1.25 * u, 0.6 * u, 0.3);
      // кольца сжатого света бегут по лучу к цели
      if ((b.hq = (b.hq || 0) - dt) <= 0) {
        b.hq = 0.05;
        this.hoop(b.x + sx * 1.2, ya, b.z + sz * 1.2, b.h, 0.35, 1.25, C, 0.34, 0.055, { vx: (b.c.vx || 0) + sx * 85, vz: (b.c.vz || 0) + sz * 85, a: 0.9 });
      }
      L.add(6, b.x, ya, b.z, 1.25 * u * (0.8 + 0.4 * R()), dt * 0.9, { c: mul(C, 1.1), m: 2, sf: 0.3, nr: 1.2 });
      for (let s = 0; s < 2; s++) L.zig(b.x, ya, b.z, ...E, Q, 0.05, 0.75 * u, 0.012 + 0.3 / n, 0, Math.floor(T * 28) * 7 + s * 31);
      L.add(5, b.x, ya, b.z, 1.5 * u, dt * 0.9, { c: C, h: 1.4, m: 2, sf: 0.2, nr: 1.2 });
      L.add(5, ...E, 2.4 * u, dt * 0.9, { c: mul(C, 1.1), h: 1.6, m: 2, sf: 0.5, nr: 2 });
      L.glow(b.x + sx * 2, hk.gnd(b.x, b.z, b.y - 0.7) + 0.7, b.z + sz * 2, 6.5, mul(Q, 1.35 * u * pulse), sx * (n - 2), 0, sz * (n - 2));
      L.glow(E[0], E[1] + 0.4, E[2], 10, mul(Q, 1.6 * u));
      if (R() < dt * 55) this.cone(E[0] - sx * 0.3, E[1], E[2] - sz * 0.3, b.h + Math.PI, 1.3, 0, 0, 3, 15, mix(C, HOT, 0.35), g + 0.02, 0.7, 0.5);
      if (R() < dt * 16) L.add(1, ...E, 0.4, 0.8, { c: [0.3, 0.32, 0.34], a: 0.4, vx: -sx * 3, vy: 1.6, vz: -sz * 3, dr: 1.8, gs: 1.6, nr: 3 });
    }
    for (const w of A.walls) {
      if (this.far(w.x0 ?? w.x, w.z0 ?? w.z) > 170 && this.far(w.x, w.z) > 170) continue;
      const Q = LC[14],
        C = PC[14],
        e = netSee(w),
        o = w.w * e.pw,
        px = s => e.x + w.tz * o * s,
        pz = s => e.z - w.tx * o * s;
      if (w.ht > 0) w.ht -= dt;
      {
        // нити: горит столько, сколько сетка ещё удержит; погасшая вспыхивает и темнеет
        const th = (w.th ||= [1, 1, 1]);
        for (let i = 0; i < 3; i++) th[i] = i < w.hp ? 1 : th[i] * Math.exp(-dt * 17); // ракеты роя идут через 0,08 с: каждая нить успевает погаснуть до следующей
      }
      if (w.t < 0) {
        // полёт: узел светит дорогу, за кольями тянутся ленты, внутри трещат разряды
        const g = this.hk.gnd(e.x, e.z, e.y),
          H = w.H || (w.H = [[], []]);
        L.glow(e.x, g + 1, e.z, 8, mul(Q, 1.3));
        for (const s of [-1, 1]) {
          const h = H[s > 0 ? 1 : 0],
            q = [px(s), e.y + 1.4 * e.h, pz(s)];
          h.unshift(q);
          if (h.length > 9) h.pop();
          L.add(5, ...q, 0.75, dt * 0.9, { c: mul(C, 1.1), h: 1.2, m: 2, sf: 0.2, nr: 1.2 });
          if (h.length > 2) {
            L.begin(1, s + 2);
            h.forEach((v, i) => L.pt(v[0], v[1], v[2], 0.34 * (1 - i / 11), C, 1, i / (h.length - 1)));
            L.end();
          }
        }
        if (R() < dt * 60) L.bolt(px(-1), e.y + R() * 2 * e.h, pz(-1), px(1), e.y + R() * 2 * e.h, pz(1), Q, 0.055, 0.08, 0.16, 1);
        continue;
      }
      if (!w.fx) {
        // колья бьют в дорогу: искры, пыль, круг тока, по сети проходит вспышка
        w.fx = 1;
        w.gy = [-1, 1].map(s => cl(this.hk.gnd(px(s), pz(s), w.y + 0.5) - w.y, -1.2, 1.2));
        for (const s of [-1, 1]) {
          const X = px(s),
            Z = pz(s);
          this.sp(X, w.y + 0.08, Z, 0, 0, 26, 9, mix(C, HOT, 0.35), w.y + 0.02, 1.3, 0.6, 0.022);
          this.dust(X, w.y, Z, 7, 5, 0.5, 0.7);
          L.ring(X, w.y, Z, 4.2, mul(C, 0.9), 0.42, 0.35);
          L.lamp(X, w.y + 1, Z, 10, mul(Q, 1.5), 0.3);
          L.add(6, X, w.y + 0.3, Z, 1.6, 0.12, { c: mul(C, 1.4), m: 1, sf: 0.4 });
          for (let i = 0; i < 4; i++) {
            const a = R() * TAU,
              r = 1 + R() * 1.8;
            L.bolt(X, w.y + 0.12, Z, X + Math.cos(a) * r, w.y + 0.04, Z + Math.sin(a) * r, Q, 0.06, 0.16 + R() * 0.12, 0.22, 1);
          }
        }
        L.shock(w.x, w.y + 1.2, w.z, 9, 0.7, 0.3);
      }
      const u = Math.min(1, (w.L - w.t) * 3) * (0.55 + 0.15 * w.hp); // потраченная сетка светит слабее
      if (u <= 0) continue;
      // сила в кольях: горячая головка, жила вдоль стержня, свет полосой по дороге
      L.glow(w.x - w.tz * w.w, w.y + 0.9, w.z + w.tx * w.w, 6.5, mul(Q, (0.75 + 0.25 * R()) * u), w.tz * w.w * 2, 0, -w.tx * w.w * 2);
      for (const s of [-1, 1]) {
        const X = px(s),
          Z = pz(s);
        L.begin(3, 1.5);
        for (let i = 0; i <= 3; i++) L.pt(X, w.y + e.py + (w.gy?.[s < 0 ? 0 : 1] || 0) + 0.15 + (i / 3) * 2.5, Z, 0.13, C, 0.85 * u, i / 3);
        L.end();
        L.add(5, X, w.y + e.py + (w.gy?.[s < 0 ? 0 : 1] || 0) + 2.72, Z, 0.85 + 0.2 * Math.sin(T * 23 + s), dt * 0.9, { c: mul(C, u), h: 1.1 * u, m: 2, sf: 0.2, nr: 1.2 });
      }
      if (R() < dt * 13 * u) {
        const a = (R() * 2 - 1) * w.w,
          b = cl(a + (R() < 0.5 ? -1 : 1) * (2 + R() * 4), -w.w, w.w);
        L.bolt(w.x + w.tz * a, w.y + 0.2 + R() * 2.2, w.z - w.tx * a, w.x + w.tz * b, w.y + 0.2 + R() * 2.2, w.z - w.tx * b, Q, 0.065, 0.14, 0.18, 1);
      }
      if (R() < dt * 7 * u) {
        // с нижней верёвки сыплются искры
        const a = (R() * 2 - 1) * w.w;
        this.sp(w.x + w.tz * a, w.y + 0.15, w.z - w.tx * a, 0, 0, 3, 3.5, C, w.y + 0.02, 1.2, 0.35, 0.014);
      }
    }
    for (const w of A.waves) {
      if (this.far(w.x, w.z) > 170) continue;
      const big = w.R > 10,
        C = PC[big ? 6 : 5],
        Q = LC[big ? 6 : 5],
        c = w.c,
        s = waveSee(w),
        y = w.y,
        yaw = c.yaw,
        car = s.car,
        run = w.t > 0 && w.t < 0.44,
        at = a => this.rim(s.x, s.z, yaw, a, s.o, car);
      w.sd ??= R();
      // кольцо света по дороге, машинам и стенам: тот же контур, что у вала, и второе, послабее, следом
      L.wave(s.x, y, s.z, s.o, w.R + 9, big ? 0.75 : 0.45, mul(C, 0.8 * s.k), w.sd, yaw, car ? 0.55 : -0.55);
      if (big && w.t > 0.05) L.wave(s.x, y, s.z, Math.max(0.2, s.o * 0.72 - 0.8), w.R + 9, 0.4, mul(C, 0.3 * s.k), w.sd + 0.4, yaw, car ? 0.9 : -0.9);
      if (w.t < 0) {
        L.glow(s.x, y + 0.5, s.z, 5, mul(Q, 0.5 * s.k));
        continue;
      }
      if (big)
        for (const a of w.bk ? [Math.PI, 2.2, -2.2] : [0, 1.3, -1.3]) {
          // фронт сам светит под собой: спереди и по бокам
          const [x, z] = at(a);
          L.glow(x, y + 0.8, z, 4.5 + s.o * 0.16, mul(Q, 0.4 * s.k));
        }
      if (!run) continue;
      // из-под подошвы летят пыль и крошка, с гребня срываются искры
      const v = ((w.R * 2.4) / 0.42) * (1 - w.t / 0.42) ** 1.4,
        n = Math.ceil((big ? 9 : 4) * Math.min(2, dt * 60) * (this.hk.lo ? 0.5 : 1)),
        kv = car ? 0.85 : 0.5,
        vx = c.vx || 0,
        vz = c.vz || 0;
      for (let i = 0; i < n; i++) {
        const a = w.bk ? Math.PI + (R() - 0.5) * 3.4 : (i / n + R() * 0.12) * TAU + w.t * 9,
          [x, z, nx, nz] = at(a);
        L.add(i & 1, x, y + 0.25 + R() * 0.3, z, 0.45 + s.o * 0.03, 0.5 + R() * 0.4, { c: mix(DUST, C, 0.1), a: 0.5, vx: vx * kv + nx * v * 0.3, vy: 1.4 + R() * 1.6, vz: vz * kv + nz * v * 0.3, dr: 2.4, gs: 2.6, nr: 5.5, sf: 0.8 });
        const [x2, z2, mx, mz] = at(a + 0.2);
        L.spark(x2, y + R() * s.hh, z2, vx + mx * v * (0.35 + R() * 0.4), 1.5 + R() * 6, vz + mz * v * (0.35 + R() * 0.4), 0.25 + R() * 0.35, y + 0.02, i & 1 ? C : HOT, 0.02);
      }
    }
    for (const z of A.zones) {
      if (this.far(z.x, z.z) > 170) continue;
      const Q = LC[7],
        live = z.t >= 0;
      if (!z.sk) {
        // над местом удара сгущается туча
        z.sk = 1;
        const l = z.L - z.t + 0.7;
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU,
            d = i ? 5 + R() * 3 : 0;
          L.add(i & 1, z.x + Math.cos(a) * d, z.y + 23 + R() * 3, z.z + Math.sin(a) * d, 5, l, { c: [0.1, 0.085, 0.17], a: 0.95, vx: -Math.cos(a) * 0.6, vz: -Math.sin(a) * 0.6, dr: 0.3, gs: 3.4, w: 0.1, nr: 14, sf: 4 });
        }
      }
      if (!live) {
        L.glow(z.x, z.y + 1, z.z, z.r + 2, mul(Q, 0.35 + 0.3 * Math.sin(z.t * 40)));
        // перед ударом с неба тянутся тонкие лидеры
        if (R() < dt * 26) {
          const a = R() * TAU;
          L.bolt(z.x + Math.cos(a) * 3, z.y + 26 + R() * 10, z.z + Math.sin(a) * 3, z.x + Math.cos(a + 1) * z.r * 0.6, z.y + 5 + R() * 9, z.z + Math.sin(a + 1) * z.r * 0.6, Q, 0.045, 0.07, 0.12, 0);
        }
        continue;
      }
      const f = Math.min(1, (z.L - z.t) / 0.6);
      L.glow(z.x, z.y + 1.1, z.z, z.r + 4, mul(Q, (0.55 + 0.45 * R()) * f));
      if (R() < dt * 15 * f) {
        const a = R() * TAU,
          b = a + 1 + R() * 3.4,
          r = z.r * (0.55 + R() * 0.42),
          x = z.x + Math.cos(a) * r,
          q = z.z + Math.sin(a) * r;
        L.bolt(x, z.y + 0.04, q, z.x + Math.cos(b) * z.r * R(), z.y + 0.1 + R() * 2.4, z.z + Math.sin(b) * z.r * R(), Q, 0.055, 0.13, 0.22, 1);
        this.sp(x, z.y + 0.1, q, 0, 0, 3, 5, PC[7], z.y + 0.02, 1, 0.3);
      }
      z.n = (z.n || 0) + dt;
      if (z.n > 0.85 && z.t < z.L - 0.8) {
        // повторные удары с неба, тише первого
        z.n = R() * 0.3;
        const a = R() * TAU,
          r = R() * z.r * 0.7;
        this.sky(z.x + Math.cos(a) * r, z.y, z.z + Math.sin(a) * r, 0.5);
      }
    }
    for (const z of A.holes) {
      if (!z.on || this.far(z.x, z.z) > 170) continue;
      const C = PC[8],
        y = z.y + 1.7,
        g = z.g;
      L.warp(3, z.x, y, z.z, 8.2 * g, g, 0.9);
      L.glow(z.x, z.y + 1.5, z.z, 11, mul(LC[8], (0.42 + 0.12 * Math.sin(T * 23)) * g));
      // рукава втягиваются по спирали
      for (let s = 0; s < 5; s++) {
        const u0 = (T * 0.85 + s * 0.2 + z.h) % 1,
          a0 = s * 1.257 + z.h * 6;
        L.begin(1, s + z.h);
        for (let i = 0; i < 10; i++) {
          const u = cl(u0 - i * 0.032, 0, 1),
            r = (1 - u) ** 1.3 * 7.6 + 1.2,
            a = a0 + (z.sw || 1) * (u * 5.2 + 1.6 / (0.35 + 1 - u));
          L.pt(z.x + Math.cos(a) * r, y - 1.25 * (1 - u) + Math.sin(a * 1.3 + s) * 0.25, z.z + Math.sin(a) * r, (0.2 + 0.2 * (1 - u)) * Math.min(1, 0.12 + i * 0.32), s & 1 ? C : [1.9, 0.8, 0.45], 0.85 * g * Math.min(1, u0 * 6) * Math.min(1, (1 - u0) * 5 + 0.25), i / 9);
        }
        L.end();
      }
    }
    for (const m of A.mines) {
      if (this.far(m.x, m.z) > 130) continue;
      const C = PC[4],
        w = (T * 1.7 + m.r * 0.04) % 1,
        b = (1 - w) ** 3;
      if (m.fl) {
        // летит, кувыркаясь: красная лента и искры запала
        const H = m.H || (m.H = []);
        if (!H.length || Math.hypot(m.x - H[0][0], m.z - H[0][2]) > 0.8) H.unshift([m.x, m.y + 0.2, m.z]);
        if (H.length > 11) H.pop();
        const S = [[m.x, m.y + 0.2, m.z], ...H];
        if (S.length > 2) {
          L.begin(2, 0);
          S.forEach((q, i) => L.pt(q[0], q[1], q[2], 0.34 * (1 - (i / S.length) * 0.6), C, 1.5, i / (S.length - 1)));
          L.end();
          L.begin(4, m.r);
          S.forEach((q, i) => L.pt(q[0], q[1] + i * 0.03, q[2], 0.16 + 0.3 * (i / S.length), [0.3, 0.28, 0.27], 0.9, i / (S.length - 1)));
          L.end();
        }
        L.add(5, m.x, m.y + 0.25, m.z, 1.1, dt * 0.9, { c: mul(C, 1.2), h: 1.1, m: 2, sf: 0.2, nr: 1.2 });
        L.glow(m.x, hk.gnd(m.x, m.z, m.y) + 0.6, m.z, 6, mul(LC[4], 1));
        m.ld = 0;
        continue;
      }
      if (m.ld === 0) {
        // упала: удар, круг, искры, взвелась
        m.ld = 1;
        this.sp(m.x, m.y, m.z, 0, 0, 20, 7, mix(C, HOT, 0.4), m.y - 0.28, 1, 0.45);
        this.dust(m.x, m.y - 0.3, m.z, 8, 5.5, 0.45, 0.6);
        L.ring(m.x, m.y - 0.3, m.z, 4.4, mul(C, 0.9), 0.4, 0.35);
        L.add(6, m.x, m.y + 0.2, m.z, 1.2, 0.1, { c: C, m: 1, sf: 0.3, nr: 1.2 });
      }
      L.add(5, m.x, m.y + 0.24, m.z, 0.5 + 0.75 * b, dt * 0.9, { c: mul(C, 0.6 + b), h: 1.1 * b, m: 2, sf: 0.15, nr: 1 });
      L.glow(m.x, m.y + 0.5, m.z, 4.2, mul(LC[4], 0.35 + 1.1 * b));
      L.wave(m.x, m.y - 0.25, m.z, 0.5 + w * 2.8, 3.6, 0.18, mul(C, 0.9 * (1 - w)), m.h || 0);
      // тонкий столб: опасное место видно издалека
      L.begin(7, 0);
      for (let i = 0; i < 4; i++) L.pt(m.x, m.y + 0.3 + i * 1.1, m.z, 0.075, C, (0.28 + 0.5 * b) * (1 - i / 3.2), i / 3);
      L.end();
    }
    for (const z of A.ice) {
      if (z.fly && z.t < z.fly && z.p0) {
        // ком масла в полёте: чёрная капля в янтарном огне, за ней горящая струя
        const u = z.t / z.fly,
          at = k => [z.p0[0] + (z.x - z.p0[0]) * k, z.p0[1] + (z.y - z.p0[1]) * k + z.up * 4 * k * (1 - k), z.p0[2] + (z.z - z.p0[2]) * k],
          C = PC[10],
          q = at(u);
        L.begin(2, 0);
        for (let i = 0; i < 9; i++) {
          const v = at(Math.max(0, u - i * 0.05));
          L.pt(v[0], v[1], v[2], 0.42 * (1 - i / 11), C, 1.4, i / 8);
        }
        L.end();
        L.add(5, ...q, 1.7, dt * 0.9, { c: mul(C, 0.9), h: 0.2, m: 2, sf: 0.3, nr: 1.5 });
        L.add(8, ...q, 0.62, dt * 0.9, { c: mul(C, 0.55), m: 2, sf: 0.2, nr: 1.2, sd: z.h });
        L.glow(q[0], hk.gnd(q[0], q[2], q[1]) + 0.6, q[2], 6, mul(LC[10], 0.9));
      }
      if (z.see || this.far(z.x, z.z) > 150) continue;
      z.see = 1;
      // лужа далеко от хозяина значит брошена: чёрный ком летит туда по дуге и разбивается
      const c = z.c,
        D = c ? Math.hypot(z.x - c.x, z.z - c.z) : 0,
        y = z.y;
      const splat = () => {
        this.sp(z.x, y + 0.1, z.z, 0, 0, 14, 7, mul(PC[10], 0.5), y + 0.02, 1.2, 0.5, 0.03);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + R() * 0.5,
            v = 4 + R() * 5;
          L.add(i & 1, z.x, y + 0.25, z.z, 0.3, 0.5 + R() * 0.25, { c: [0.022, 0.02, 0.024], a: 0.9, vx: Math.cos(a) * v, vy: 2.5 + R() * 3, vz: Math.sin(a) * v, dr: 1.4, gr: 13, gs: 0.9, nr: 2.4 });
        }
        L.ring(z.x, y, z.z, 4.6, mul(PC[10], 0.45), 0.4, 0.3);
      };
      if (D > 11 && c && !c.wr && z.t < 0.1) {
        z.fly = 0.32;
        const l = z.fly;
        z.p0 = [c.x + Math.sin(c.yaw) * 2.3, this.hk.yOf(c) + 0.85, c.z + Math.cos(c.yaw) * 2.3];
        z.up = 1.6 + R() * 1.4;
        this.later(l, splat);
      } else splat();
    }
    for (const c of hk.cars()) {
      if (c.wr || c.hid || this.far(c.x, c.z) > 150) continue;
      const s = Math.sin(c.yaw),
        k = Math.cos(c.yaw),
        y = hk.yOf(c),
        G = hk.vOf(c).g;
      if (c.com > 0) this.comet(c, dt, s, k, y, G);
      else if (c.cH) c.cH = null;
      if (c.emp > 0) {
        if (R() < dt * 26) this.web(c, 1, LC[2], 0.13, 0.04);
        L.glow(c.x, y + 0.8, c.z, 5, mul(LC[2], 0.25 + 0.55 * R()));
        if (R() < dt * 9) this.sp(c.x + s * G.L[0] * 0.7, y + 0.7, c.z + k * G.L[0] * 0.7, (c.vx || 0) * 0.8, (c.vz || 0) * 0.8, 3, 4, PC[2], y + 0.02, 1, 0.35);
      }
      if (c.ntd) {
        // запуталась: разряды скачут по верёвкам, из-под сети сыплет искрами
        if (R() < dt * 30) this.web(c, 1, LC[14], 0.12, 0.05);
        L.glow(c.x, y + 0.7, c.z, 5.5, mul(LC[14], 0.5 + 0.5 * R()));
        if (R() < dt * 16) this.sp(c.x + (R() - 0.5) * 1.8, y + 0.5, c.z + (R() - 0.5) * 3, (c.vx || 0) * 0.8, (c.vz || 0) * 0.8, 4, 5, PC[14], y + 0.02, 1, 0.4);
      }
      if (c.fan > 0) {
        L.glow(c.x, y + 0.7, c.z, 5, mul(LC[9], 0.32 * Math.min(1, c.fan)));
        if (R() < dt * 22) L.add(11, c.x + s * (R() * 4 - 2) + k * (R() * 1.8 - 0.9), y + 0.2 + R(), c.z + k * (R() * 4 - 2) - s * (R() * 1.8 - 0.9), 0.06 + R() * 0.07, 0.6, { c: mul(PC[9], 1.4), h: 1, vx: (c.vx || 0) * 0.55, vy: 0.5 + R(), vz: (c.vz || 0) * 0.55, dr: 1, sf: 0.1, nr: 1 });
      }
      if (c.sh > 0) L.glow(c.x, y + 0.6, c.z, 5, mul(LC[5], 0.16 + 0.9 * (c.shH || 0)));
    }
  }
  // комета: огненный клин впереди, четыре длинных языка от углов кузова, жар и угли
  comet(c, dt, s, k, y, G) {
    const L = this.L,
      a = Math.min(1, c.com * 2.5),
      H = c.cH || (c.cH = []),
      vx = c.vx || 0,
      vz = c.vz || 0,
      me = c === this.hk.P,
      q = [c.x, y, c.z, s, k];
    if (!H.length || Math.hypot(q[0] - H[0][0], q[2] - H[0][2]) > 1.1) H.unshift(q);
    while (H.length > (me ? 4 : 11)) H.pop();
    const S = [q, ...H],
      n = S.length;
    for (const [x, h, w, z0, sd] of [
      [0.92, 0.45, 0.5, G.L[0] - 0.5, 0.1],
      [-0.92, 0.45, 0.5, G.L[0] - 0.5, 0.6],
      [0.72, G.H * 0.8, 0.42, 0.2, 0.3],
      [-0.72, G.H * 0.8, 0.42, 0.2, 0.8],
      [0, 0.5, 0.9, G.L[1], 0.45],
    ]) {
      if (me && !x) continue; // за своей машиной хвост у бампера закрывал бы дорогу

      L.begin(5, sd);
      S.forEach((p, i) => {
        const u = i / (n - 1),
          f = z0 * (1 - Math.min(1, i * 0.12)),
          X = x * (1 + u * 0.35) + Math.sin(this.t * 13 + i * 0.9 + sd * 9) * 0.12 * u;
        L.pt(p[0] + p[3] * f + p[4] * X, p[1] + h + u * 0.35, p[2] + p[4] * f - p[3] * X, (me ? 0.62 : 1) * w * (0.55 + 0.75 * Math.sin(Math.min(1, u * 2.2) * 1.57)) * (1 - 0.35 * u), [1, 1, 1], (me ? 0.42 : 1) * a, u);
      });
      L.end();
    }
    const F = G.L[0];
    // светит дорогу перед носом и за кормой, а не сам кузов: иначе краска выцветает
    L.glow(c.x + s * (F + 1), y + 0.6, c.z + k * (F + 1), 10, mul(FIRE, (0.62 + 0.25 * R()) * a));
    L.glow(c.x - s * 3.4, y + 0.35, c.z - k * 3.4, 4.5, mul(FIRE, (0.4 + 0.2 * R()) * a), -s * 3, 0, -k * 3);
    me ? L.warp(1, c.x + s * (G.L[1] - 0.2), y + 0.8, c.z + k * (G.L[1] - 0.2), 1.25, 0.8 * a) : L.warp(1, c.x - s * 3.4, y + 0.9, c.z - k * 3.4, 2, a, c.vi || 0);
    if (R() < dt * 46) {
      const e = (R() < 0.5 ? -1 : 1) * (0.7 + R() * 0.4);
      L.spark(c.x + s * F * 0.6 + k * e, y + 0.3 + R() * 0.8, c.z + k * F * 0.6 - s * e, vx * 0.55 + k * e * 4, 1 + R() * 3, vz * 0.55 - s * e * 4, 0.5 + R() * 0.5, y + 0.02, HOT, 0.014, 0.42, 0.014);
    }
    if (R() < dt * 20) L.add(4, c.x - s * (1.7 + R()) + k * (R() - 0.5), y + 0.75, c.z - k * (1.7 + R()) - s * (R() - 0.5), 0.55 + R() * 0.4, 0.34, { vx: vx * 0.72, vy: 0.9, vz: vz * 0.72, r: (R() - 0.5) * 0.4, sf: 0.3, nr: 2.4 });
    if (R() < dt * 9) L.add(1, c.x - s * 3, y + 1, c.z - k * 3, 0.6, 1.1, { c: SOOT, a: 0.32, vx: vx * 0.35, vy: 1.4, vz: vz * 0.35, dr: 1, gs: 1.5, nr: 5 });
  }

  // ---------- такт 3: попадание. kk способность, p место удара, h откуда летело
  hit(c, kk, p) {
    const L = this.L,
      hk = this.hk,
      C = PC[kk],
      Q = LC[kk],
      y = hk.yOf(c),
      vx = c.vx || 0,
      vz = c.vz || 0,
      mv = { vx, vz },
      X = p.x,
      Y = p.y + 0.15,
      Z = p.z,
      h = p.h ?? c.yaw,
      me = c === hk.P;
    if (this.far(c.x, c.z) > 190) return;
    const S = me ? 0.55 : 1;
    if (kk == 1) {
      // Таран: шар лопается о корму, воздух бьёт кольцами, из-под машины вырывает пыль и крошку
      L.add(5, X, Y, Z, 3.8 * S, 0.11, { c: mul(C, 0.9), h: 1.2, m: 1, nr: 4, ...mv });
      L.add(6, X, Y, Z, 4.4 * S, 0.14, { c: mul(C, 1.4), m: 1, sf: 1, ...mv });
      L.add(8, X, Y, Z, 1.3, 0.18, { c: mul(C, 0.8), m: 1, gs: me ? 5 : 10, sf: 1, nr: 6, ...mv });
      L.lamp(X, Y + 0.8, Z, me ? 13 : 24, mul(Q, me ? 0.8 : 1.6), 0.4, { ...mv, p: 1.8 });
      L.shock(X, Y, Z, me ? 9 : 14, me ? 0.6 : 1.25, 0.4, vx, vz);
      L.ring(X, y, Z, 13, mul(C, me ? 0.4 : 0.7), 0.5, 0.7, mv);
      for (let i = 0; i < 4; i++) this.hoop(X, Y, Z, h, 0.6, 2.4 + i * 1.3, C, 0.3 + i * 0.07, 0.12, { vx: vx + Math.sin(h) * (12 - i * 12), vz: vz + Math.cos(h) * (12 - i * 12), a: me ? 0.6 : 1 });
      this.sp(X, Y, Z, vx * 0.8, vz * 0.8, 50, 18, C, y + 0.02, 1, 0.8, 0.026);
      this.cone(X, Y, Z, h + Math.PI, 1.2, vx * 0.7, vz * 0.7, 30, 21, HOT, y + 0.02, 0.6, 0.7);
      this.dust(X, y, Z, 12, 10, 0.7, 0.9, { c: mix(DUST, C, 0.12), vx: vx * 0.6, vz: vz * 0.6 });
      this.embers(X, Y, Z, 18, 8, C, vx * 0.7, vz * 0.7);
    } else if (kk == 6) {
      // Волна: вал бьёт в борт, над машиной вспыхивает дуга, стёкла и пыль летят прочь
      L.add(6, X, Y, Z, 3 * S, 0.13, { c: mul(C, 1.3), m: 1, sf: 1, ...mv });
      L.lamp(X, Y + 0.8, Z, 15, mul(Q, me ? 0.6 : 1.1), 0.3, mv);
      for (let i = 0; i < 3; i++) this.hoop(X, Y, Z, h, 0.8, 2.6 + i * 0.9, C, 0.26 + i * 0.06, 0.12, { vx: vx + Math.sin(h) * (6 + i * 7), vz: vz + Math.cos(h) * (6 + i * 7), a: me ? 0.6 : 1 });
      this.cone(X, Y, Z, h, 0.9, vx, vz, 40, 24, C, y + 0.02, 0.5, 0.6);
      this.cone(X, Y - 0.3, Z, h, 1.1, vx, vz, 16, 14, HOT, y + 0.02, 0.4, 0.5);
      L.shock(X, Y, Z, 8, 0.8, 0.3, vx, vz);
      for (let i = 0; i < 10; i++) L.add(i & 1, X, y + 0.3, Z, 0.6, 0.6 + R() * 0.4, { c: DUST, a: 0.5, vx: vx * 0.7 + Math.sin(h) * (6 + R() * 12) + (R() - 0.5) * 8, vy: 0.8 + R(), vz: vz * 0.7 + Math.cos(h) * (6 + R() * 12) + (R() - 0.5) * 8, dr: 2.4, gs: 2.8, nr: 4 });
    } else if (kk == 8) {
      // Воронка: рвёт вверх и крутит. Розовая спираль вокруг кузова
      L.add(8, X, Y, Z, 1.4, 0.2, { c: C, m: 1, gs: 7, sf: 1, nr: 5, ...mv });
      L.lamp(X, Y + 0.8, Z, 18, mul(Q, me ? 0.7 : 1.4), 0.4, mv);
      for (let i = 0; i < 4; i++) this.hoop(X, y + 0.3 + i * 0.35, Z, 0, 2.6 - i * 0.3, 1.1, C, 0.4, 0.1, { fl: 1, vy: 3 + i * 1.5, dl: i * 0.04, ...mv });
      this.sp(X, Y, Z, vx * 0.7, vz * 0.7, 50, 14, C, y + 0.02, 1.4, 0.8, 0.024);
      this.embers(X, Y, Z, 24, 7, C, vx * 0.6, vz * 0.6);
      this.dust(X, y, Z, 10, 7, 0.7, 0.8, { vx: vx * 0.5, vz: vz * 0.5 });
    } else if (kk == 2 || kk == 7) {
      if (kk == 7) this.sky(X, y, Z, 0.85);
      L.add(9, X, Y, Z, 3 * S, 0.3, { c: mul(C, 1.35), m: 1, sf: 0.8, nr: 2, ...mv });
      L.add(6, X, Y, Z, 2.8 * S, 0.11, { c: mul(C, 1.35), m: 1, sf: 0.6, ...mv });
      this.web(c, 15, Q, 0.32, 0.075);
      for (let i = 0; i < 8; i++) this.later(0.06 + i * 0.075, () => !c.hid && this.web(c, i < 5 ? 6 : 3, Q, 0.15, 0.06));
      // ток уходит с колёс в дорогу
      for (let i = 0; i < 6; i++) {
        const a = R() * TAU,
          r = 2 + R() * 2.6;
        L.bolt(X, y + 0.25, Z, X + Math.cos(a) * r, y + 0.04, Z + Math.sin(a) * r, Q, 0.07, 0.14 + R() * 0.12, 0.22, 1);
      }
      L.lamp(X, Y + 0.6, Z, 18, mul(Q, 2.6), 0.2, mv);
      L.lamp(X, Y + 0.6, Z, 13, mul(Q, 1.5), 0.6, mv);
      L.ring(X, y, Z, 7.5, mul(C, 0.9), 0.42, 0.5, mv);
      this.sp(X, Y, Z, vx * 0.8, vz * 0.8, 40, 13, C, y + 0.02, 1, 0.6, 0.02);
      for (let i = 0; i < 4; i++) L.add(i & 1, X, Y + 0.4, Z, 0.5, 0.9, { c: [0.16, 0.17, 0.2], a: 0.5, vx: vx * 0.8, vy: 1.6 + R(), vz: vz * 0.8, dr: 1.2, gs: 1.6, dl: 0.1 + i * 0.08, nr: 3.5 });
      L.shock(X, Y, Z, 6, 0.7, 0.26, vx, vz);
    } else if (kk == 4) {
      // Мина: столб огня из-под днища, комья асфальта вверх
      L.add(6, X, y + 0.6, Z, 4 * S, 0.12, { c: [3, 1.1, 0.35], m: 1, sf: 1, ...mv });
      this.jet(X, y, Z, me ? 4 : 7, me ? 1 : 1.6, null, vx, vz, 0.6);
      for (let i = 0; i < 26; i++) L.spark(X, y + 0.2, Z, vx * 0.7 + (R() - 0.5) * 9, 9 + R() * 12, vz * 0.7 + (R() - 0.5) * 9, 0.7 + R() * 0.7, y + 0.02, i & 1 ? HOT : C, 0.028);
      L.ring(X, y, Z, 11, mul(C, 1.05), 0.48, 0.75, mv);
      L.lamp(X, y + 1.4, Z, 24, mul(FIRE, me ? 1 : 1.8), 0.42, mv);
      this.dust(X, y, Z, 12, 9, 0.7, 0.8, { vx: vx * 0.5, vz: vz * 0.5 });
    } else if (kk == 12) {
      // Комета: сносит огненным ядром, машина вылетает из облака
      L.add(6, X, Y, Z, 4.4 * S, 0.14, { c: [3, 1.5, 0.4], m: 1, sf: 1, ...mv });
      for (let i = 0; i < 6; i++) L.add(i ? 3 : 2, X + (R() - 0.5) * 1.6, Y + 0.3 + R() * 0.8, Z + (R() - 0.5) * 1.6, (1.6 + R()) * S, 0.7 + R() * 0.3, { vx: vx * 0.7 - Math.sin(h) * (2 + R() * 7) + (R() - 0.5) * 6, vy: 1.8, vz: vz * 0.7 - Math.cos(h) * (2 + R() * 7) + (R() - 0.5) * 6, dr: 1.2, gs: 1.8, dl: i * 0.02, sf: 1, nr: 5 });
      L.lamp(X, Y + 0.8, Z, 24, mul(FIRE, me ? 0.9 : 1.7), 0.45, mv);
      L.shock(X, Y, Z, 12, 1.1, 0.4, vx, vz);
      L.ring(X, y, Z, 12, mul(C, 1), 0.46, 0.8, mv);
      for (let i = 0; i < 2; i++) this.hoop(X, Y, Z, h, 0.6, 3 + i * 1.4, C, 0.34, 0.13, { vx: vx + Math.sin(h) * 14, vz: vz + Math.cos(h) * 14, dl: i * 0.05 });
      this.sp(X, Y, Z, vx * 0.8, vz * 0.8, 70, 20, HOT, y + 0.02, 1, 0.9, 0.026);
      this.dust(X, y, Z, 10, 11, 0.8, 0.8, { vx: vx * 0.6, vz: vz * 0.6 });
    } else if (kk == 14) {
      // Сетка: обхватила кузов, прогнулась, ударила током
      const w = (this.hk.walls?.() || []).reduce((a, b) => (!a || Math.hypot(b.x - c.x, b.z - c.z) < Math.hypot(a.x - c.x, a.z - c.z) ? b : a), null);
      if (w && w.t >= 0) {
        w.hx = cl(((c.x - w.x) * w.tz - (c.z - w.z) * w.tx) / w.w, -1, 1);
        w.ht = 0.55;
      }
      c.ntd = { t: 0, l: 1.75 };
      L.add(6, X, Y, Z, 3 * S, 0.13, { c: mul(C, 1.4), m: 1, sf: 0.6, ...mv });
      this.web(c, 13, Q, 0.3, 0.075);
      for (let i = 0; i < 6; i++) this.later(0.08 + i * 0.09, () => !c.hid && this.web(c, 5, Q, 0.16, 0.06));
      for (let i = 0; i < 7; i++) {
        const a = R() * TAU,
          r = 2 + R() * 3;
        L.bolt(X, Y, Z, X + Math.cos(a) * r, y + 0.04, Z + Math.sin(a) * r, Q, 0.075, 0.16 + R() * 0.14, 0.22, 1);
      }
      L.lamp(X, Y + 0.5, Z, 17, mul(Q, me ? 1.4 : 2.4), 0.4, mv);
      L.ring(X, y, Z, 7.5, mul(C, 0.9), 0.42, 0.5, mv);
      this.cone(X, Y, Z, h + Math.PI, 1, vx, vz, 46, 17, C, y + 0.02, 0.8, 0.65);
      L.shock(X, Y, Z, 7, 0.8, 0.3, vx, vz);
    } else if (kk == 15) {
      // Дракон: три рваных следа когтей поперёк кузова, розовый вихрь, сиреневый дым
      L.add(6, X, Y, Z, 4.6 * S, 0.15, { c: mul(C, 1.4), m: 1, sf: 1, ...mv });
      L.add(5, X, Y, Z, 3.6 * S, 0.12, { c: mul(C, 0.9), h: 1.2, m: 1, nr: 4, ...mv });
      const s1 = Math.cos(h),
        c1 = -Math.sin(h);
      for (let i = -1; i <= 1; i++)
        for (let j = 0; j < 7; j++) {
          // каждый след: дуга из коротких горячих штрихов
          const a = -1.1 + (j / 6) * 2.2,
            r = 2.1 + i * 0.12,
            b = a + 0.38;
          this.streak(X + s1 * Math.sin(a) * r + Math.sin(h) * i * 0.55, Y + 0.2 + Math.cos(a) * r * 0.8 - 0.6 + i * 0.35, Z + c1 * Math.sin(a) * r + Math.cos(h) * i * 0.55, s1 * (Math.sin(b) - Math.sin(a)) * r, (Math.cos(b) - Math.cos(a)) * r * 0.8, c1 * (Math.sin(b) - Math.sin(a)) * r, 0.16 * (1 - Math.abs(a) * 0.55), [1.7, 0.75, 1.6], 0.3, { vx, vz, dl: j * 0.012 + (i + 1) * 0.025 });
        }
      for (let i = 0; i < 4; i++) this.hoop(X, Y, Z, h + (i - 1.5) * 0.35, 0.7, 2.8 + i * 1.1, C, 0.3 + i * 0.06, 0.13, { vx: vx + Math.sin(h) * (10 - i * 5), vz: vz + Math.cos(h) * (10 - i * 5), a: me ? 0.6 : 1 });
      L.shock(X, Y, Z, me ? 9 : 15, me ? 0.6 : 1.3, 0.42, vx, vz);
      L.ring(X, y, Z, 14, mul(C, me ? 0.45 : 0.8), 0.52, 0.8, mv);
      L.lamp(X, Y + 0.8, Z, me ? 13 : 24, mul(Q, me ? 0.8 : 1.7), 0.45, mv);
      this.sp(X, Y, Z, vx * 0.8, vz * 0.8, 70, 20, C, y + 0.02, 1, 0.9, 0.028);
      this.cone(X, Y, Z, h, 1, vx, vz, 30, 24, [2, 1, 2.4], y + 0.02, 0.7, 0.6);
      this.embers(X, Y, Z, 30, 9, C, vx * 0.6, vz * 0.6);
      for (let i = 0; i < 8; i++) L.add(i & 1, X, Y, Z, 0.7, 0.7 + R() * 0.4, { c: [0.14, 0.04, 0.17], a: 0.7, vx: vx * 0.7 + (R() - 0.5) * 12, vy: 1.4 + R() * 3, vz: vz * 0.7 + (R() - 0.5) * 12, dr: 2, gs: 2.6, dl: i * 0.015, nr: 5 });
    } else if (kk == 13) {
      // Луч: краска плавится, раскалённые капли стекают и падают на дорогу
      L.add(6, X, Y, Z, 1.8, 0.1, { c: mul(C, 1.4), m: 1, sf: 0.4, ...mv });
      this.cone(X, Y, Z, h + Math.PI, 1.2, vx, vz, 18, 15, mix(C, HOT, 0.45), y + 0.02, 0.8, 0.6);
      for (let i = 0; i < 12; i++) L.spark(X + (R() - 0.5) * 1.5, Y + (R() - 0.2) * 0.5, Z + (R() - 0.5) * 1.5, vx * 0.95 + (R() - 0.5) * 4, 1 + R() * 3, vz * 0.95 + (R() - 0.5) * 4, 0.7 + R() * 0.6, y + 0.02, [2.6, 0.75, 0.12], 0.04, 0.12, 0.02);
      L.add(5, X, Y, Z, 1.2, 0.35, { c: [1.6, 0.6, 0.14], h: 0.7, m: 0, sf: 0.3, ...mv });
      for (let i = 0; i < 2; i++) L.add(i, X, Y + 0.2, Z, 0.35, 0.7, { c: [0.16, 0.16, 0.17], a: 0.55, vx: vx * 0.8, vy: 1.5, vz: vz * 0.8, dr: 1.4, gs: 1.5, nr: 3 });
      L.lamp(X, Y + 0.4, Z, 10, mul(Q, 1.8), 0.2, mv);
    } else {
      // Очередь и Рой: короткий резкий удар, веер искр назад, осколки панели, дырка дымит
      const a = kk == 11 ? 1.2 : 1;
      L.add(6, X, Y, Z, 2.2 * a * (me ? 0.7 : 1), 0.1, { c: mul(C, 1.4), m: 1, sf: 0.4, nr: 1.4, ...mv });
      L.add(5, X, Y, Z, 2.4 * a, 0.14, { c: mul(C, 0.7), h: 0.7, m: 1, sf: 0.6, ...mv });
      L.lamp(X, Y + 0.4, Z, 10, mul(Q, 2), 0.22, mv);
      this.hoop(X, Y, Z, h, 0.25, 1.5 * a, C, 0.2, 0.07, mv);
      this.cone(X, Y, Z, h + Math.PI, 0.85, vx, vz, 26, 20, mix(C, HOT, 0.3), y + 0.02, 0.6, 0.55);
      this.cone(X, Y, Z, h, 0.5, vx, vz, 8, 12, HOT, y + 0.02, 0.5, 0.4);
      if (kk == 11) {
        for (let i = 0; i < 2; i++) L.add(3, X, Y + 0.2, Z, 0.9, 0.45, { c: i ? null : C, vx: vx * 0.85, vy: 1.2, vz: vz * 0.85, dr: 1.4, gs: 1.6, dl: i * 0.02, sf: 0.6, nr: 3 });
        this.embers(X, Y, Z, 9, 5, C, vx * 0.8, vz * 0.8);
      }
      for (let i = 0; i < 4; i++) this.later(i * 0.07, () => !c.wr && !c.hid && L.add(i & 1, c.x + (R() - 0.5) * 0.6 - Math.sin(c.yaw) * 1.6, hk.yOf(c) + 0.7, c.z - Math.cos(c.yaw) * 1.6 + (R() - 0.5) * 0.6, 0.26, 0.55, { c: [0.2, 0.19, 0.18], a: 0.5, vx: (c.vx || 0) * 0.8, vy: 1.1, vz: (c.vz || 0) * 0.8, dr: 1.4, gs: 1.5, nr: 3 }));
    }
  }
  // удар молнии с неба: лидер, вспышка, обратный удар
  sky(x, y, z, k = 1) {
    const L = this.L,
      Q = LC[7],
      ox = (R() - 0.5) * 14,
      oz = (R() - 0.5) * 14,
      top = [x + ox, y + 48, z + oz];
    if (this.far(x, z) > 220) return;
    L.bolt(...top, x, y, z, Q, 0.3 * k, 0.2, 0.075, 3);
    this.later(0.075, () => L.bolt(...top, x, y, z, Q, 0.22 * k, 0.17, 0.075, 2));
    L.lamp(x, y + 3, z, 34 * (0.4 + 0.6 * k), mul(Q, 3.6 * k), 0.16, { p: 1 });
    this.later(0.075, () => L.lamp(x, y + 2.4, z, 26 * (0.4 + 0.6 * k), mul(Q, 2.6 * k), 0.3));
    L.add(5, x, y + 0.7, z, 3.2 * k, 0.16, { c: mul(PC[7], 1.2), h: 1.4, m: 1, sf: 1 });
    L.add(9, x, y + 0.5, z, 2.6 * k, 0.22, { c: mul(PC[7], 1.2), m: 1, sf: 0.8, nr: 2 });
    this.sp(x, y + 0.1, z, 0, 0, 26 * k, 13, PC[7], y + 0.02, 1.2, 0.7, 0.02);
    for (let i = 0; i < 6 * k; i++) {
      const a = R() * TAU,
        r = 2 + R() * 4 * k;
      L.bolt(x, y + 0.15, z, x + Math.cos(a) * r, y + 0.05, z + Math.sin(a) * r, Q, 0.06, 0.13 + R() * 0.1, 0.2, 1);
    }
  }
  strike(z) {
    if (this.far(z.x, z.z) > 220) return;
    this.sky(z.x, z.y, z.z, 1);
    this.L.ring(z.x, z.y, z.z, z.r * 1.5, mul(PC[7], 1.1), 0.5, 0.7);
    this.L.shock(z.x, z.y + 1, z.z, 11, 0.9, 0.36);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      this.L.add(i & 1, z.x + Math.cos(a), z.y + 0.4, z.z + Math.sin(a), 0.6, 1, { c: DUST, a: 0.4, vx: Math.cos(a) * 11, vy: 0.7, vz: Math.sin(a) * 11, dr: 2.6, gs: 2.6, nr: 4 });
    }
  }
  mine(m) {
    const y = m.y - 0.3;
    if (this.far(m.x, m.z) > 190) return;
    this.boom(m.x, y, m.z, 0, 0, 0.6);
    this.L.ring(m.x, y, m.z, 12, mul(PC[4], 1), 0.5, 0.8);
  }
  holeOn(z) {
    const L = this.L,
      C = PC[8];
    L.shock(z.x, z.y + 1.5, z.z, 13, -1, 0.4);
    L.ring(z.x, z.y, z.z, 10, mul(C, 0.45), 0.45, 0.5);
    L.lamp(z.x, z.y + 1.6, z.z, 16, mul(LC[8], 0.8), 0.35);
    this.implode([z.x, z.y + 1.7, z.z], 6, C, 26);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      L.add(i & 1, z.x + Math.sin(a) * 8.5, z.y + 0.4, z.z + Math.cos(a) * 8.5, 0.9, 1.1, { c: DUST, a: 0.42, vx: -Math.sin(a) * 7 + Math.cos(a) * 6, vy: 0.8, vz: -Math.cos(a) * 7 - Math.sin(a) * 6, dr: 0.8, gs: 0.6, nr: 4 });
    }
  }
  holeEnd(z) {
    const L = this.L,
      C = PC[8],
      y = z.y + 1.6;
    L.add(6, z.x, y, z.z, 5.4, 0.15, { c: mul(C, 1.5), m: 1, sf: 1.4 });
    L.add(5, z.x, y, z.z, 6.5, 0.16, { c: mul(C, 1.2), h: 1.5, m: 1, sf: 1.4 });
    L.shock(z.x, y, z.z, 21, 1.35, 0.5);
    this.boom(z.x, z.y, z.z, 0, 0, 0.72, C);
    L.ring(z.x, z.y, z.z, 18, mul(C, 1.2), 0.62, 1);
    L.lamp(z.x, y, z.z, 30, mul(LC[8], 1.6), 0.45);
    this.hoop(z.x, y, z.z, 0, 1, 9, C, 0.46, 0.12, { fl: 1 });
  }
  // машина погибла от способности: цвет оружия во взрыве
  death(x, y, z, vx, vz, C, k) {
    const c = C.map(v => (v / Math.max(...C)) * 1.7),
      q = mul(c, 1.9),
      L = this.L;
    if (this.far(x, z) > 180) return;
    L.ring(x, y - 0.5, z, 17, mul(c, 0.7), 0.6, 0.8, { vx: vx * 0.3, vz: vz * 0.3 });
    L.lamp(x, y + 1, z, 26, mul(q, 0.7), 0.5, { vx, vz });
    L.add(6, x, y + 0.6, z, 4.4 * this.near(x, z), 0.14, { c: mul(c, 1.4), m: 1, sf: 1.2, vx, vz });
    this.sp(x, y + 0.4, z, vx * 0.55, vz * 0.55, 60, 19, c, y - 0.5, 1, 1.2, 0.021);
    this.embers(x, y + 0.6, z, 34, 11, c, vx * 0.45, vz * 0.45);
    this.hoop(x, y + 0.2, z, 0, 0.8, 6.5, c, 0.44, 0.09, { fl: 1, vx: vx * 0.6, vz: vz * 0.6, vy: 1 });
    for (let i = 0; i < 6; i++) {
      const a = R() * TAU,
        v = 7 + R() * 8;
      this.chunk(x, y + 0.6, z, vx * 0.6 + Math.cos(a) * v, 6 + R() * 6, vz * 0.6 + Math.sin(a) * v, y - 0.45, 0.8 + R() * 0.6, c, 0.24);
    }
    if (k == 2 || k == 7)
      for (let i = 0; i < 9; i++) {
        const a = R() * TAU,
          r = 2 + R() * 4;
        this.later(i * 0.05, () => L.bolt(x + vx * i * 0.05, y + 0.5, z + vz * i * 0.05, x + vx * i * 0.05 + Math.cos(a) * r, y - 0.4, z + vz * i * 0.05 + Math.sin(a) * r, q, 0.08, 0.16, 0.2, 1));
      }
  }
  // машина собирается из света цвета C: сияние проходит от кормы к носу вместе с кузовом, свет стекается с дороги
  born(c, C) {
    const L = this.L,
      hk = this.hk,
      m = Math.max(...C, 0.05),
      Q = C.map(v => ((v / m) * 0.82 + 0.18) * 1.7),
      y = hk.yOf(c),
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      vx = c.vx || 0,
      vz = c.vz || 0,
      G = hk.vOf(c).g.L;
    if (this.far(c.x, c.z) > 160) return;
    L.ring(c.x, y, c.z, 6.5, mul(Q, 0.7), 0.6, 0.4, { vx, vz });
    L.lamp(c.x, y + 1, c.z, 11, mul(Q, 1.1), 0.75, { vx, vz, p: 1.2 });
    // обручи идут вместе с кромкой кузова: 0,6 с от кормы до носа
    const v = (G[0] - G[1] + 0.6) / 0.55;
    for (let i = 0; i < 3; i++) this.hoop(c.x + s * (G[1] - 0.2 - i * 0.12), y + 0.68, c.z + k * (G[1] - 0.2 - i * 0.12), c.yaw, 1.7 + i * 0.12, 1.3, Q, 0.62, 0.075 - i * 0.012, { vx: vx + s * v, vz: vz + k * v, dl: i * 0.03 });
    const n = hk.lo ? 34 : 64;
    for (let i = 0; i < n; i++) {
      const [x, z, nx, nz] = this.rim(c.x, c.z, c.yaw, R() * TAU, 0.5 + R() * 1.9),
        l = 0.3 + R() * 0.35,
        d = R() * 0.28,
        f = 0.8 + R();
      L.add(11, x, y + 0.05 + R() * 0.2, z, 0.08 + R() * 0.09, l, { c: mul(Q, 1.5), h: 1, vx: vx - nx * f * 3, vy: 1.2 + R() * 2.4, vz: vz - nz * f * 3, dl: d, sf: 0.1, nr: 1 });
    }
    this.later(0.5, () => {
      if (c.wr) return;
      const Y = hk.yOf(c),
        X = c.x + Math.sin(c.yaw) * G[0],
        Z = c.z + Math.cos(c.yaw) * G[0];
      this.L.add(6, X, Y + 0.6, Z, 1.5 * this.near(X, Z), 0.14, { c: mul(Q, 1.1), m: 1, sf: 0.4, vx: c.vx || 0, vz: c.vz || 0 });
      this.sp(X, Y + 0.5, Z, (c.vx || 0) * 0.9, (c.vz || 0) * 0.9, 22, 8, Q, Y + 0.02, 1, 0.5, 0.018);
    });
  }
  // значок забран: рамка рассыпается, частицы спиралью входят в машину
  pick(c, k) {
    const L = this.L,
      C = PC[k],
      y = this.hk.yOf(c),
      s = Math.sin(c.yaw),
      q = Math.cos(c.yaw),
      vx = c.vx || 0,
      vz = c.vz || 0;
    if (k == 3) L.ring(c.x, y, c.z, 4.6, mul(C, 0.6), 0.45, 0.3, { vx, vz });
    L.lamp(c.x, y + 1, c.z, 6.5, mul(LC[k], 0.6), 0.3, { vx, vz });
    for (let i = 0; i < 2; i++) this.hoop(c.x + s * (1.9 - i * 0.7), y + 0.72, c.z + q * (1.9 - i * 0.7), c.yaw, 1.5, 1.15, C, 0.34, 0.045, { dl: i * 0.05, vx: vx - s * 9, vz: vz - q * 9 });
    for (let i = 0; i < 24; i++) {
      const u = i / 24,
        a = u * 12.57,
        X = Math.cos(a) * 1.45,
        zz = 2.2 - u * 4.2;
      L.add(11, c.x + q * X + s * zz, y + 0.7 + Math.sin(a) * 0.7, c.z - s * X + q * zz, 0.07 + R() * 0.07, 0.28 + u * 0.35, {
        c: mul(C, 1.5),
        h: 1,
        vx: vx - q * X * 2.2 - s * 2,
        vy: -Math.sin(a) * 1.4 + 0.5,
        vz: vz + s * X * 2.2 - q * 2,
        sf: 0.1,
        nr: 1,
      });
    }
    if (k == 3)
      for (let i = 0; i < 9; i++) {
        // лечение: зелёные кресты вверх
        const X = (i & 1 ? 1 : -1) * (0.75 + R() * 0.45),
          zz = -0.6 + R() * 2.6,
          x = c.x + q * X + s * zz,
          z = c.z - s * X + q * zz;
        const o = { vx, vy: 1.6 + R() * 1.2, vz, dl: i * 0.03, k: 7 };
        this.streak(x, y + 0.7, z, 0, 0.36, 0, 0.06, C, 0.6, o);
        this.streak(x - q * 0.18, y + 0.88, z + s * 0.18, q * 0.36, 0, -s * 0.36, 0.06, C, 0.6, o);
      }
  }
  // значок лопнул на месте
  shatter(x, y, z, k) {
    const C = PC[k];
    if (this.far(x, z) > 130) return;
    this.L.add(6, x, y, z, 1.5 * this.near(x, z), 0.12, { c: C, m: 1, sf: 0.4 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU,
        X = Math.cos(a) * 0.9,
        Y = Math.sin(a) * 0.9;
      this.L.spark(x + X * 0.6, y + Y, z - X * 0.6, X * 5, Y * 5 + 2, -X * 5, 0.45, y - 1.3, C, 0.035, 0.3, 0.05);
    }
  }

  // ---------- нитро: сам огонь, блеск на кузове и ленты живут в nitro.js, здесь хлопок, искры, жар и свет
  // место среза трубы i в мире
  pipe(c, i) {
    const V = this.hk.vOf(c),
      G = V.tip(),
      m = V.body.matrixWorld.elements,
      x = G.pipes[i % G.pipes.length],
      z = G.pz - 0.03;
    return [m[0] * x + m[4] * G.py + m[8] * z + m[12], m[1] * x + m[5] * G.py + m[9] * z + m[13], m[2] * x + m[6] * G.py + m[10] * z + m[14]];
  }
  nitroOn(c, m) {
    const L = this.L,
      two = m == 2,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      y = this.hk.yOf(c),
      n = this.hk.vOf(c).tip().pipes.length,
      [Q, W] = NC[two ? 2 : 1],
      C = mul(Q, 0.9),
      [X, Y, Z] = [0, 1, 2].map(j => (this.pipe(c, 0)[j] + this.pipe(c, n > 2 ? n / 2 : n - 1)[j]) / 2),
      mv = { vx: c.vx, vz: c.vz };
    // хлопок: вспышка на срезе и чёткое кольцо из каждой стороны
    const E = n > 1 ? [this.pipe(c, 0), this.pipe(c, n > 2 ? n / 2 : 1)] : [this.pipe(c, 0)],
      wide = Math.hypot(E[0][0] - X, E[0][2] - Z) > 0.4;
    for (const [px, py, pz] of wide ? E : [[X, Y, Z]]) {
      this.hoop(px - s * 0.25, py, pz - k * 0.25, c.yaw, 0.1, two ? 0.95 : 0.6, W, two ? 0.24 : 0.2, 0.05, { vx: c.vx - s * 7, vz: c.vz - k * 7 });
      L.add(6, px - s * 0.12, py, pz - k * 0.12, two ? 0.85 : 0.6, 0.11, { c: mul(W, 0.9), m: 1, sf: 0.2, nr: 1.2, ...mv });
    }
    L.shock(X, y + 0.6, Z, two ? 9 : 4.5, two ? 1 : 0.45, two ? 0.4 : 0.3, c.vx, c.vz);
    L.lamp(X, y + 0.7, Z, two ? 8 : 6, mul(C, 1.2), 0.24, mv);
    // искры веером назад из труб
    for (let i = 0; i < (two ? 26 : 14); i++) {
      const [px, py, pz] = this.pipe(c, i),
        v = 9 + R() * (two ? 26 : 16),
        e = (R() - 0.5) * 0.7;
      L.spark(px, py, pz, c.vx - s * v + k * e * v, 0.3 + R() * 3.2, c.vz - k * v - s * e * v, 0.22 + R() * 0.4, y + 0.02, i % 3 ? W : HOT, 0.012 + R() * 0.012, 0.42, 0.02);
    }
    if (two) {
      // длинные иглы света от кузова назад
      for (let i = 0; i < 18; i++) {
        const a = R() * TAU,
          r = 0.9 + R() * 0.9,
          px = X + k * Math.cos(a) * r * 1.25,
          pz = Z - s * Math.cos(a) * r * 1.25,
          l = 1.2 + R() * 2.6;
        this.streak(px, y + 0.7 + Math.sin(a) * r * 0.62, pz, -s * l, 0, -k * l, 0.014 + R() * 0.012, i & 1 ? Q : W, 0.16 + R() * 0.16, { vx: c.vx - s * (6 + R() * 16), vz: c.vz - k * (6 + R() * 16), k: 2, dl: R() * 0.05 });
      }
    }
    // закись выходит из-под порогов двумя тонкими веерами
    for (let i = 0; i < (two ? 10 : 6); i++) {
      const e = i & 1 ? 1 : -1,
        a = 2 + R() * 4,
        f = 0.6 + R() * 2.4;
      L.add(i & 1, X + s * f + k * e * 0.85, y + 0.2 + R() * 0.2, Z + k * f - s * e * 0.85, 0.12, 0.3 + R() * 0.25, { c: [0.7, 0.75, 0.82], a: 0.12, vx: c.vx * 0.6 + k * e * a, vy: 0.5 + R(), vz: c.vz * 0.7 - s * e * a, dr: 2.2, gs: 1.8, nr: 3 });
    }
  }
  // двойное нитро: машина пробивает тонкое светящееся кольцо, волна уходит по дороге. С полным баком волна большая
  nova(c, big) {
    const L = this.L,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      y = this.hk.yOf(c),
      G = this.hk.vOf(c).g,
      [Q, W] = NC[2],
      mv = v => ({ vx: c.vx - s * v, vz: c.vz - k * v });
    for (let i = 0; i < 2; i++) this.hoop(c.x + s * (G.L[0] - i * 0.5), y + 0.72, c.z + k * (G.L[0] - i * 0.5), c.yaw, 1.25, big ? 2.5 - i * 0.5 : 1.9 - i * 0.4, i ? W : Q, 0.4, 0.045 - i * 0.012, { dl: i * 0.045, ...mv(15) });
    if (!big) return;
    L.shock(c.x, y + 0.7, c.z, 13, 0.75, 0.46, c.vx, c.vz);
    L.ring(c.x, y, c.z, 15, mul(Q, 0.3), 0.5, 0.16, mv(0));
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * TAU + R() * 0.15,
        v = 13 + R() * 9;
      L.spark(c.x + Math.sin(a) * 2, y + 0.25, c.z + Math.cos(a) * 2, c.vx + Math.sin(a) * v, 0.6 + R() * 2.4, c.vz + Math.cos(a) * v, 0.3 + R() * 0.3, y + 0.02, i & 1 ? Q : W, 0.014 + R() * 0.012, 0.42, 0.03);
    }
  }
  // нитро кончилось: обратный выстрел, рыжие огоньки и облачко копоти
  nitroOff(c) {
    const L = this.L,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      y = this.hk.yOf(c),
      me = c === this.hk.P;
    c.pop = Math.max(c.pop || 0, 1.15);
    for (let i = 0; i < (me ? 18 : 8); i++) {
      const [px, py, pz] = this.pipe(c, i),
        v = 3 + R() * 13,
        e = (R() - 0.5) * 0.9;
      L.spark(px, py, pz, c.vx - s * v + k * e * v, 0.4 + R() * 2.6, c.vz - k * v - s * e * v, 0.25 + R() * 0.5, y + 0.02, HOT, 0.012 + R() * 0.012);
    }
    const [px, py, pz] = this.pipe(c, 0);
    L.lamp(px, py + 0.2, pz, 4.5, mul(FIRE, 0.9), 0.2, { vx: c.vx, vz: c.vz });
    if (me) for (let i = 0; i < 3; i++) this.later(0.09 + i * 0.09 + R() * 0.05, () => !c.nosOn && !c.wr && (c.popq = 0.55 + R() * 0.3));
  }
  // выстрел из труб на переключении и сбросе газа: свет на дороге и пара искр, сам язык огня в nitro.js
  bang(c, p) {
    const L = this.L,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      y = this.hk.yOf(c),
      [px, py, pz] = this.pipe(c, 0);
    L.lamp(px - s * 0.3, py + 0.1, pz - k * 0.3, 2.6 + p, mul(FIRE, 0.55 * p), 0.14, { vx: c.vx || 0, vz: c.vz || 0 });
    for (let i = 0; i < 2 + p * 4; i++) {
      const [a, b, d] = this.pipe(c, (R() * 8) | 0),
        v = 2 + R() * 7,
        e = (R() - 0.5) * 0.8;
      L.spark(a, b, d, (c.vx || 0) - s * v + k * e * v, 0.2 + R() * 1.6, (c.vz || 0) - k * v - s * e * v, 0.15 + R() * 0.3, y + 0.02, HOT, 0.009 + R() * 0.008);
    }
  }
  nitro(c, dt) {
    const L = this.L,
      V = this.hk.vOf(c),
      b = V.g.L[1],
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      y = this.hk.yOf(c),
      m2 = c.nosM == 2,
      me = c === this.hk.P,
      [Q, W] = NC[m2 ? 2 : 1],
      fl = 0.86 + 0.28 * R(),
      D = this.far(c.x, c.z);
    // дрожащий воздух над струёй, а не поверх неё: огонь остаётся чётким
    if (D < 60) L.warp(1, c.x + s * (b - 1.5), y + 1.0, c.z + k * (b - 1.5), m2 ? 1.25 : 1, m2 ? 0.8 : 0.6, c.vi || 0);
    // свет: вдоль струи на дорогу и отдельно на бампер и номер
    const l = m2 ? 3 : 2;
    L.glow(c.x + s * (b - 0.5), y + 0.34, c.z + k * (b - 0.5), m2 ? 3.1 : 2.6, mul(Q, (m2 ? 0.17 : 0.22) * fl), -s * l, 0, -k * l);
    if (D < 50) L.glow(c.x + s * (b - 0.28), y + V.g.py, c.z + k * (b - 0.28), 1.05, mul(W, 0.2 * fl));
    if (R() < dt * (me ? 46 : 14)) {
      const [px, py, pz] = this.pipe(c, (R() * 8) | 0),
        v = 8 + R() * 14,
        e = (R() - 0.5) * 0.3;
      L.spark(px, py, pz, c.vx - s * v + k * e * v, 0.2 + R() * 1.8, c.vz - k * v - s * e * v, 0.2 + R() * 0.3, y + 0.02, R() < 0.4 ? HOT : W, 0.01);
    }
  }
  // обруч у машины: место z вдоль кузова
  car(c, z, s, col, vk = 1, l = 0.4) {
    const a = Math.sin(c.yaw),
      b = Math.cos(c.yaw);
    this.hoop(c.x + a * z, this.hk.yOf(c) + 0.66, c.z + b * z, c.yaw, s * 0.7, s * 1.45, mul(col, 0.7), l, 0.05, { vx: (c.vx || 0) * vk, vz: (c.vz || 0) * vk });
  }

  // ---------- каждый шаг
  update(dt, A) {
    const L = this.L;
    this.t += dt;
    L.clear();
    L.step(dt);
    for (let i = this.q.length - 1; i >= 0; i--) {
      const e = this.q[i];
      if ((e[0] -= dt) <= 0) {
        this.q.splice(i, 1);
        e[1]();
      }
    }
    if (A?.on) {
      this.shots(A, dt);
      this.fields(A, dt);
      this.dragons(A, dt);
    }
    for (const c of this.hk.cars()) {
      const q = c.ntd;
      if (!q) continue;
      q.t += dt;
      q.l -= dt;
      if (!(c.emp > 0) && !c.wr) q.l = Math.min(q.l, 0.35);
      if (q.l <= 0 || c.hid) c.ntd = null;
    }
    for (const c of this.hk.cars()) if (c.nosOn && !c.wr && !c.hid && this.far(c.x, c.z) < 120) this.nitro(c, dt);
    // обручи
    for (const e of this.hp) {
      if (e.l <= 0) continue;
      if (e.dl > 0) {
        e.dl -= dt;
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        continue;
      }
      e.l -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.z += e.vz * dt;
      if (e.l <= 0 || this.far(e.x, e.z) > 150) continue;
      const u = 1 - e.l / e.L,
        r = e.r0 + (e.r1 - e.r0) * (1 - (1 - u) ** 2.4),
        a = (1 - u) ** 1.4 * e.a,
        n = Math.max(24, Math.min(56, (16 + r * 12) | 0)),
        X = e.fl ? 1 : Math.cos(e.h),
        Z = e.fl ? 0 : -Math.sin(e.h);
      L.begin(6, e.sd);
      for (let i = 0; i <= n; i++) {
        const q = (i / n) * TAU,
          p = Math.cos(q) * r,
          o = Math.sin(q) * r;
        e.fl ? L.pt(e.x + p, e.y, e.z + o, e.w * (1.5 - u), e.c, a, i / n) : L.pt(e.x + X * p, e.y + o, e.z + Z * p, e.w * (1.5 - u), e.c, a, i / n);
      }
      L.end();
    }
    // полосы
    for (const e of this.st) {
      if (e.l <= 0) continue;
      if (e.dl > 0) {
        e.dl -= dt;
        e.x += e.vx * dt; // ждёт, но не отстаёт от машины
        e.z += e.vz * dt;
        continue;
      }
      e.l -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.z += e.vz * dt;
      if (e.l <= 0) continue;
      const a = Math.min(1, (e.l / e.L) * 1.6);
      L.begin(e.k, 0);
      L.pt(e.x, e.y, e.z, e.s, e.c, a, 0);
      L.pt(e.x + e.dx * 0.5, e.y + e.dy * 0.5, e.z + e.dz * 0.5, e.s, e.c, a, 0.5);
      L.pt(e.x + e.dx, e.y + e.dy, e.z + e.dz, e.s, e.c, a, 1);
      L.end();
    }
    // горящие куски
    for (const e of this.ch) {
      if (e.l <= 0) continue;
      e.l -= dt;
      e.vy -= 11 * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.z += e.vz * dt;
      if (e.y < e.g) {
        e.y = e.g;
        if (e.vy < -3) this.sp(e.x, e.g, e.z, e.vx * 0.5, e.vz * 0.5, 4, 4, e.c || HOT, e.g, 1, 0.4);
        e.vy *= -0.36;
        e.vx *= 0.66;
        e.vz *= 0.66;
      }
      if (e.l <= 0) continue;
      const T = e.tr;
      if (!T.length || Math.hypot(e.x - T[0][0], e.y - T[0][1], e.z - T[0][2]) > 0.45) T.unshift([e.x, e.y, e.z]);
      if (T.length > 13) T.pop();
      const n = T.length,
        a = Math.min(1, e.l * 2.4);
      L.add(5, e.x, e.y + 0.05, e.z, e.s * 1.1, dt * 0.9, { c: mul(e.c || FIRE, 0.6 * a), h: 0.5, m: 2, sf: 0.15, nr: 1.4 });
      if (n > 2) {
        L.begin(4, e.sd);
        T.forEach((p, i) => L.pt(p[0], p[1] + i * 0.03, p[2], e.s * (0.7 + 2 * (i / n)), SOOT, 1.1 * a, i / (n - 1)));
        L.end();
        L.begin(2, e.sd);
        T.slice(0, 5).forEach((p, i) => L.pt(p[0], p[1], p[2], e.s * 0.42 * (1 - i / 7), e.c || [1.5, 0.42, 0.07], 0.8 * a, i / Math.min(4, n - 1)));
        L.end();
      }
    }
    L.drawBolts();
  }
}

// Как удар двигает кузов: физика едет по-своему, а корпус поверх неё встаёт на нос, на два колеса, дёргается от тока.
// Наклон это качели: подбросило, упало на колёса, отскочило слабее. Нижние колёса остаются на дороге, кузов в асфальт не входит
export class Jolt {
  constructor(vx, hk) {
    this.vx = vx;
    this.hk = hk;
  }
  // c машина, k чем попали, nx nz куда толкнуло, pw сила
  kick(c, k, nx, nz, pw = 1) {
    if (c.wr || c.fan > 0) return;
    const s = Math.sin(c.yaw),
      q = Math.cos(c.yaw),
      f = nx * s + nz * q, // толкнуло вперёд
      l = nx * q - nz * s, // толкнуло вбок
      sd = Math.abs(l) > 0.15 ? Math.sign(l) : R() < 0.5 ? 1 : -1,
      J = c.jt_ || (c.jt_ = { p: 0, vp: 0, ps: 1, gp: 9, r: 0, vr: 0, rs: 1, gr: 8, h: 0, vh: 0, z: 0, za: 0, t: 0 });
    const P = (d, v, g = 9) => {
        if (J.p < 0.05) J.ps = d;
        J.vp = Math.max(J.vp, v * pw);
        J.gp = g;
      },
      Z = (d, v, g = 8) => {
        if (J.r < 0.05) J.rs = d;
        J.vr = Math.max(J.vr, v * pw);
        J.gr = g;
      },
      zap = (t, a) => {
        J.z = Math.max(J.z, t);
        J.za = a;
      };
    J.on = 1;
    if (k == 1) {
      // Таран: корму подбрасывает, нос клюёт
      P(f > -0.3 ? 1 : -1, 2.9, 9);
      Z(-sd, 0.9);
      J.vh += -sd * 1.6;
    } else if (k == 6) Z(-sd, Math.abs(l) > 0.45 ? 3 : 1.9, 6.6), P(f > 0 ? 1 : -1, Math.abs(f) > 0.6 ? 1.9 : 0.6), (J.vh += sd * 0.9); // Волна: на два колеса
    else if (k == 4) P(-1, 2.3, 8), Z(-sd, 1.7); // Мина: вверх носом
    else if (k == 8) Z(sd, 2.4, 7), (J.vh += sd * 5), P(-1, 1); // Воронка: крутит
    else if (k == 12) Z(-sd, 2.9, 7), P(1, 1.5), (J.vh += -sd * 3); // Комета: сносит боком
    else if (k == 15) Z(-sd, 2.7, 7), P(1, 2, 8), (J.vh += sd * 4); // Дракон: рвёт и крутит
    else if (k == 2 || k == 7) P(1, k == 7 ? 1.5 : 1.1), zap(k == 7 ? 0.75 : 0.6, k == 7 ? 0.05 : 0.038); // ток: дёргает и сажает на нос
    else if (k == 14) P(1, 1.9, 8), zap(1.1, 0.034), Z(sd, 0.8); // Сетка: останавливает рывком
    else if (k == 13) zap(0.16, 0.016), Z(-sd, 0.25);
    else Z(R() < 0.5 ? 1 : -1, 0.8, 10), P(f > 0 ? 1 : -1, 0.55, 10), (J.vh += (R() - 0.5) * 1.2); // Очередь и Рой: короткие тычки
  }
  // после CarView.sync: V вид машины, w сколько от полного наклона показывать (в салоне меньше)
  pose(c, V, dt, w = 1) {
    const J = c.jt_;
    if (!J?.on) return;
    if (c.wr || c.fan > 0 || c.hid || c.rf) {
      J.on = J.p = J.r = J.vp = J.vr = J.h = J.vh = J.z = 0;
      return;
    }
    dt = Math.min(dt, 0.033);
    J.t += dt;
    for (const [a, v, g] of [
      ['p', 'vp', 'gp'],
      ['r', 'vr', 'gr'],
    ]) {
      if (!J[a] && !J[v]) continue;
      J[v] -= J[g] * dt;
      J[a] += J[v] * dt;
      if (J[a] > 0.72) {
        J[a] = 0.72;
        J[v] = Math.min(0, J[v]);
      }
      if (J[a] <= 0) {
        J[a] = 0;
        const hit = -J[v];
        J[v] = hit > 0.7 ? hit * 0.3 : 0;
        if (hit > 1) this.hk.thud?.(c, a, a == 'p' ? J.ps : J.rs, hit);
      }
    }
    J.vh += (-J.h * 46 - J.vh * 7) * dt;
    J.h += J.vh * dt;
    J.z = Math.max(0, J.z - dt);
    if (!J.p && !J.r && !J.vp && !J.vr && !J.z && Math.abs(J.h) + Math.abs(J.vh) * 0.1 < 0.004) {
      J.on = J.h = J.vh = 0;
      return;
    }
    const O = V.root,
      G = V.g,
      a = J.z > 0 ? J.za * Math.min(1, J.z * 5) : 0,
      p = (J.p * J.ps + a * Math.sin(J.t * 83)) * w,
      r = (J.r * J.rs + a * Math.sin(J.t * 97 + 1)) * w,
      sp = Math.abs(Math.sin(p)),
      sr = Math.abs(Math.sin(r));
    O.position.y += Math.max(sp * 1.42, sp * (p > 0 ? G.L[0] : -G.L[1]) - 0.17) + Math.max(sr * 0.88, sr * 1.02 - 0.1);
    O.rotateY(J.h * w);
    O.rotateX(p);
    O.rotateZ(r);
    V.body.updateWorldMatrix(true, false);
    V.uB.value.copy(V.body.matrixWorld).invert();
    if (!V.lod)
      V.wheels.forEach((e, i) => {
        if (e.gone) return;
        e.cam.updateWorldMatrix(true, false);
        V.uWh.value[i].copy(e.cam.matrixWorld).invert();
      });
  }
}
