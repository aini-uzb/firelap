// Развилки открытых карт: рядом с главной дорогой ответвляется вторая, между ними остров с оградой, дальше они снова сходятся.
// Вторая дорога живёт в той же системе «метры вдоль, метры вбок», что и главная: её середина в каждой точке это c метров от середины главной. Поэтому прогресс круга на ней не прыгает,
// а внутри поворота она честно короче. Числа и формулы без графики, рисует forkroad.js.
// Запись в карте: forks: [{ a: [вершина, метры], b: [вершина, метры], c: на сколько метров уходит (плюс влево), w: полуширина, i: метров на выезд, o: метров на возврат, n: имя }]
import { forkWins } from './brain.js';
const cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => ((x = cl((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x));
export const E1 = 1.9, // от края главной дороги до ограды острова
  E2 = 1.2, // от края второй дороги до ограды острова и до внешней
  NOSE = 1.2; // остров начинается, когда между дорогами столько места
// место на развилке: q запись, u метров от её начала, c середина второй дороги, e1 e2 края острова (есть, если e2 - e1 > NOSE), всё в сторону sg
const at = (F, s, L) => {
  const u = (((s - F.s0) % L) + L) % L;
  return u < F.len ? u : -1;
};
export const forkAt = (T, s) => {
  for (const F of T.forks || []) if (at(F, s, T.L) >= 0) return F;
  return null;
};
// середина второй дороги в метре s, со знаком
export const midAt = (T, F, s) => {
  const f = (((s % T.L) + T.L) % T.L) / T.ds,
    i = Math.floor(f) % T.N,
    j = (i + 1) % T.N;
  return F.C[i] + (F.C[j] - F.C[i]) * (f - Math.floor(f));
};
// по какой дороге едет тот, кто в точке s, d: 0 главная, иначе середина второй
export function lane(T, s, d) {
  if (!T.forks) return 0;
  const F = forkAt(T, s);
  if (!F) return 0;
  const c = midAt(T, F, s),
    a = d * F.sg,
    k = c * F.sg;
  if (a < T.half - 0.5 || k < F.w) return 0;
  const e1 = T.half + E1,
    e2 = k - F.w - E2;
  return a > (e2 - e1 > NOSE ? (e1 + e2) / 2 : T.half - 0.5) ? c : 0;
}
// горло развилки: асфальт второй дороги примыкает к главной с этой стороны (side 0: с любой)
export function mouth(T, i, side = 0) {
  const q = T.fk[i];
  if (!q) return false;
  const F = T.forks[q - 1],
    k = F.C[i] * F.sg;
  return (!side || side == F.sg) && k + F.w > T.half - 0.4 && k - F.w < T.half + E1 + E2 + NOSE;
}
// высота второй дороги в рамке: fH насколько выше главной, дальше fb метров в сторону fg. Стенка между ними стоит на острове сразу за оградой второй
export function level(T, f, i, j, t) {
  const q = T.fk[i];
  if (!q || !T.forks[q - 1].h) return (f.fH = 0);
  const F = T.forks[q - 1];
  f.fH = F.H[i] + (F.H[j] - F.H[i]) * t;
  f.fg = F.sg;
  f.fT = (F.H[(i + 2) % T.N] - F.H[(i - 2 + T.N) % T.N]) / (4 * T.ds);
  f.fb = (F.C[i] + (F.C[j] - F.C[i]) * t) * F.sg - F.w - E2 - BACK;
}
export const BACK = 0.62;
// насколько круче или положе дорога под машиной, чем главная
export const forkTy = (f, d) => (f.fH && d * f.fg > f.fb ? f.fT : 0);
// цель на другой дороге развилки, и между вами стенка: прицел её не берёт. С верхней дороги вниз видно, снизу вверх и под край нижней нет
export function hidden(T, a, b) {
  if (!T.forks) return false;
  const h = c => {
    const F = c.s != null && forkAt(T, c.s);
    return F && F.h && lane(T, c.s, c.d || 0) ? F.H[Math.floor(c.s / T.ds) % T.N] : 0;
  };
  const A = h(a),
    B = h(b);
  if (Math.abs(A - B) > 2.6 && !(A > 0 && A > B)) return true;
  const F = a.s != null && b.s != null && forkAt(T, a.s);
  if (!F || !F.adit || forkAt(T, b.s) != F || !!lane(T, a.s, a.d || 0) == !!lane(T, b.s, b.d || 0)) return false;
  // между вами скала, если хоть один уже под сводом или вы по разные стороны от него
  const [p, q] = (F.ad ||= adit(T, F)),
    g = s => (((s - p) % T.L) + T.L * 1.5) % T.L - T.L / 2,
    z = s => (g(s) < 0 ? -1 : g(s) > q - p ? 1 : 0);
  return !z(a.s) || !z(b.s) || z(a.s) != z(b.s);
}
// снаряду до цели не долететь напрямую: они на разных дорогах одной развилки, а между ними скала или стенка
export const cover = (T, a, b) => !!T.forks && split(T, a, b) && hidden(T, a, b);
// точка x z на высоте y внутри скалы штольни или подпорной стенки? s: метр дороги рядом с ней
export function rock(T, x, z, y, s) {
  let i = Math.floor((((s % T.L) + T.L) % T.L) / T.ds) % T.N;
  if (!T.fk[i]) return false;
  i = (((i + Math.round(((x - T.x[i]) * T.tx[i] + (z - T.z[i]) * T.tz[i]) / T.ds)) % T.N) + T.N) % T.N;
  const q = T.fk[i];
  if (!q) return false;
  const F = T.forks[q - 1],
    a = ((x - T.x[i]) * T.tz[i] - (z - T.z[i]) * T.tx[i]) * F.sg,
    e1 = T.half + E1,
    e2 = F.C[i] * F.sg - F.w - E2;
  if (e2 - e1 < 3.2 || a <= e1) return false;
  if (F.adit) return a < e2;
  const h = F.H[i];
  if (h > 1) return a > e2 - 1.3 && a < e2 + 1.5 && y < T.y[i] + h - 0.5;
  return h < -1 && a < e2 - BACK && y < T.y[i] + 0.1;
}
// асфальт ли здесь: на второй дороге тоже
export const onFork = (T, i, d) => {
  const q = T.fk[i];
  if (!q) return false;
  const F = T.forks[q - 1];
  return Math.abs(d - F.C[i]) < F.w + 0.15;
};
// остров держит с обеих сторон: a метров вбок в сторону развилки, r радиус. Сколько зашли (плюс: к главной, минус: ко второй) или 0
export function isle(T, i, d, r) {
  const q = T.fk[i];
  if (!q) return 0;
  const F = T.forks[q - 1],
    a = d * F.sg,
    e1 = T.half + E1,
    e2 = F.C[i] * F.sg - F.w - E2;
  if (e2 - e1 < NOSE || a + r <= e1 || a - r >= e2) return 0;
  const p1 = a + r - e1,
    p2 = e2 - (a - r);
  return p1 < p2 ? p1 : -p2;
}
// машина игрока у острова: три круга и четыре угла, как у внешней ограды. Держит на любой высоте
export function forkWall(c) {
  const T = c.T,
    f = c.f;
  if (!T.fk[f.i] && !T.fk[(f.i + 5) % T.N] && !T.fk[(f.i - 5 + T.N) % T.N]) return;
  const s = Math.sin(c.yaw),
    k = Math.cos(c.yaw);
  for (const [a, o, r] of c.hull()) {
    const X = c.x + s * o + k * a,
      Z = c.z + k * o - s * a,
      i = (((f.i + Math.round(((X - f.x) * f.tx + (Z - f.z) * f.tz) / T.ds)) % T.N) + T.N) % T.N,
      p = isle(T, i, (X - T.x[i]) * T.tz[i] - (Z - T.z[i]) * T.tx[i], r);
    if (!p) continue;
    const g = (p > 0 ? -1 : 1) * T.forks[T.fk[i] - 1].sg,
      q = Math.abs(p);
    c.hitWall(T.tz[i] * g, -T.tx[i] * g, q > 0.55 ? 0.1 : q);
    c.wall = 1;
  }
}
// занята ли сторона sd второй дорогой или островом: щиты и знаки главной дороги туда не ставят
export const forkSide = (T, i, sd) => !!T.fk && T.fk[i] > 0 && T.forks[T.fk[i] - 1].sg == sd;
// k и e: насколько сжать место поперёк и сдвинуть. Перенести место вбок вперёд или назад по своей дороге: был в s0, d0, нужен метр s1. m отступ от края. Цель на той же развилке решает, куда свернуть у въезда
export function along(T, s0, d0, s1, m, tg, k = 1, e = 0) {
  const H = T.half ?? 7.5;
  if (T.forks) {
    let c = lane(T, s0, d0),
      F = forkAt(T, s1);
    const open = F && Math.abs(midAt(T, F, s0)) < F.w + H + 2; // у въезда и выезда дороги ещё не разделены
    if (F && tg && open) c = lane(T, tg.s, tg.d || 0) && forkAt(T, tg.s) == F ? midAt(T, F, s0) || F.sg : 0;
    if (F && c) return midAt(T, F, s1) + cl((open ? 0 : d0 - c) * k + e, -F.w + Math.min(m, 4), F.w - Math.min(m, 4));
    if (c) d0 -= c;
  }
  return cl(d0 * k + e, -H + m, H - m);
}
// метры второй дороги под сводом: остров там уже шире стенки
export function adit(trk, F) {
  let a = 0,
    b = 0;
  for (let k = F.i0; k <= F.i1; k++)
    if (Math.abs(F.C[(F.I + k) % trk.N]) - F.w - E2 - trk.half - 1.9 > 3.2) {
      a ||= k;
      b = k;
    }
  return [(F.I + a) * trk.ds, (F.I + b) * trk.ds];
}
// вернуть машину на дорогу (сброс, после аварии, подмога полиции): кто был на второй дороге, на ней и остаётся. d где была, o место на главной
export function put(c, s, d, o) {
  const T = c.T,
    k = lane(T, s, d),
    F = k && forkAt(T, s);
  c.place(s, k ? k + F.line[Math.floor((((s % T.L) + T.L) % T.L) / T.ds) % T.N] : o);
  if (!k) return;
  c.yaw += Math.atan((midAt(T, F, s + 3) - midAt(T, F, s - 3)) / 6);
  c.fk = { F, on: true };
}
// середина той же второй дороги, по которой едет p, в метре s. Или 0
export const beside = (T, p, s) => {
  const F = T.forks && forkAt(T, p.s);
  return F && lane(T, p.s, p.d) && forkAt(T, s) == F ? midAt(T, F, s) : 0;
};
// едут по разным дорогам одной развилки
export function split(T, a, b) {
  const F = forkAt(T, a.s);
  return !!F && forkAt(T, b.s) == F && !!lane(T, a.s, a.d) != !!lane(T, b.s, b.d);
}
// собрать развилки карты. vmax(кривизна) даёт скорость поворота, как у главной дороги
export function makeForks(D, T, wl, wr) {
  if (!D.forks?.length) return;
  const { N, ds, L, vs, x, z, tx, tz } = T,
    half = D.half;
  T.half = half;
  T.fk = new Uint8Array(N);
  T.forks = D.forks.map((q, n) => {
    const g = ([v, o]) => (((vs[v] + o) % L) + L) % L,
      s0 = g(q.a),
      s1 = g(q.b),
      len = (s1 - s0 + L) % L,
      sg = Math.sign(q.c),
      F = { ...q, n: 0, nm: q.n, s0, s1, len, sg, w: q.w ?? 6.8, C: new Float32Array(N), H: new Float32Array(N), pts: [], st: 0, id: n, i0: 0, i1: 0 };
    const I = Math.round(s0 / ds),
      M = Math.round(len / ds);
    let u = 0,
      px = 0,
      pz = 0;
    for (let k = 0; k <= M; k++) {
      const i = (I + k) % N,
        w = k * ds,
        c = q.c * ss(0, q.i ?? 150, w) * ss(0, q.o ?? 150, len - w) * (q.f ? q.f(w / len) : 1);
      F.C[i] = c;
      T.fk[i] = n + 1;
      const X = x[i] + tz[i] * c,
        Z = z[i] - tx[i] * c;
      if (k) u += Math.hypot(X - px, Z - pz);
      px = X;
      pz = Z;
      F.pts.push([X, Z, u]);
      // места по бокам: внешняя ограда за второй дорогой
      const W = c * sg + F.w + E2;
      if (sg > 0) wl[i] = Math.max(wl[i], W);
      else wr[i] = Math.max(wr[i], W);
      if (c * sg - F.w - E2 - half - E1 > NOSE) {
        F.i0 ||= k;
        F.i1 = k;
      }
    }
    F.I = I;
    F.M = M;
    // спуск и подъём второй дороги: только там, где остров уже разделил их, и не круче семи процентов
    if (F.h) {
      const R = (Math.abs(F.h) * 1.5) / 0.07,
        a = F.i0 * ds + 14,
        b = F.i1 * ds - 14;
      for (let k = F.i0; k <= F.i1; k++) F.H[(I + k) % N] = F.h * ss(a, a + R, k * ds) * ss(b, b - R, k * ds);
    }
    F.n = M;
    F.st = u / M;
    F.L = u;
    F.pts.forEach((p, k) => {
      const a = F.pts[Math.max(0, k - 1)],
        b = F.pts[Math.min(M, k + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      p.t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    });
    F.draw = () => [F.pts.filter((_, k) => k % 6 == 0).map(p => [p[0], p[1]])];
    return F;
  });
}
// после того как посчитаны скорости главной дороги: линия, кривизна и скорости второй. Всё длиной N, вне развилки те же числа, что у главной
export function forkSpeeds(T, MASS, DOWN) {
  const { N, ds } = T;
  for (const F of T.forks || []) {
    const { I, M, pts } = F,
      lk = T.lk.slice(),
      line = T.line.slice(),
      wl = T.wl.slice(),
      wr = T.wr.slice(),
      v = T.v.slice(),
      vb = T.vb.slice(),
      K = new Float32Array(M + 1);
    for (let k = 0; k <= M; k++) {
      const a = pts[Math.max(0, k - 6)],
        b = pts[k],
        c = pts[Math.min(M, k + 6)],
        x1 = b[0] - a[0],
        z1 = b[1] - a[1],
        x2 = c[0] - b[0],
        z2 = c[1] - b[1],
        q = Math.hypot(x1, z1) * Math.hypot(x2, z2) * Math.hypot(x1 + x2, z1 + z2);
      K[k] = q > 1 ? (2 * (z1 * x2 - x1 * z2)) / q : T.lk[(I + k) % N];
    }
    // линия второй дороги: чуть к внутренней стороне поворота, концы совпадают с линией главной
    for (let k = 0; k <= M; k++) {
      const i = (I + k) % N,
        e = ss(0, 90, k * ds) * ss(0, 90, (M - k) * ds);
      line[i] = T.line[i] * (1 - e) + e * cl(K[k] * 260, -F.w + 2.4, F.w - 2.4);
      lk[i] = K[k] * 0.93;
      wl[i] = wr[i] = F.w + E2;
      const c = Math.abs(lk[i]) + 1e-5,
        q = (1.86 * DOWN) / MASS,
        m = c > q * 1.02 ? Math.sqrt((1.86 * 9.81) / (c - q)) : 1e3;
      v[i] = Math.min(88, m);
      vb[i] = Math.min(125, m);
    }
    for (const a of [v, vb])
      for (let r = 0; r < 2; r++)
        for (let q = 0; q < N; q++) {
          const i = (((I + M + 400 - q) % N) + N) % N,
            u = a[(i + 1) % N],
            al = u * u * Math.abs(lk[i]),
            g = 1.65 * (9.81 + (DOWN / MASS) * u * u);
          a[i] = Math.min(a[i], Math.sqrt(u * u + 2 * Math.sqrt(Math.max(0, g * g - al * al)) * 0.86 * ds));
        }
    Object.assign(F, { lk, line, wl, wr, v, vb, ramps: [] });
    // сколько секунд экономит вторая дорога: для таблицы и проверки
    let t0 = 0,
      t1 = 0;
    for (let k = 0; k < M; k++) {
      const i = (I + k) % N;
      t0 += ds / T.vb[i];
      t1 += (pts[k + 1][2] - pts[k][2]) / vb[i];
    }
    F.gain = t0 - t1;
  }
}
// ---------- соперник на второй дороге: на время шага всё вокруг него считается от её середины, поэтому обгоны, ограда и линия работают как на главной
const KEY = ['line', 'lk', 'v', 'vb', 'wl', 'wr', 'ramps', 'ai'],
  sv = {},
  od = [];
export function forkStep(c, dt, go, cars, t, frame) {
  const T = c.T,
    L = T.L;
  let q = c.fk;
  const inn = () => {
    c.fkIn = 1;
    try {
      c.step(dt, go, cars, t);
    } finally {
      c.fkIn = 0;
    }
  };
  if (c.wr || c.rf) {
    c.fk = null;
    return inn();
  }
  const rel = F => {
    const g = (((c.s - F.s0) % L) + L) % L;
    return g > L / 2 ? g - L : g;
  };
  // решает один раз, метров за сто
  if (!q && (c.hunt || go > c.react))
    for (const F of T.forks) {
      const g = -rel(F);
      if (g > 0 && g < 60 + c.v * 2) {
        q = c.fk = { F, on: c.fair && c.lv > 1 ? forkWins(T, F, c) > 0.1 : c.R() < c.cutP }; // в честном темпе считает, где быстрее
        break;
      }
    }
  // погоня идёт против хода трассы: на развилку заезжает с дальнего конца, на ту дорогу, где ты
  if (!q && c.tn > 0)
    for (const F of T.forks) {
      const g = rel(F),
        o = midAt(T, F, c.s);
      if (g > 0 && g < F.len && Math.abs(c.d - o) < F.w) {
        const m = cars.find(e => e.me);
        q = c.fk = { F, on: Math.abs(o) > F.w + T.half || (!!m && forkAt(T, m.s) == F && !!lane(T, m.s, m.d)) };
        break;
      }
    }
  if (q) {
    const g = rel(q.F);
    if (g >= q.F.len || g < -500) q = c.fk = null;
    else if (c.hunt && (g < 0 || Math.abs(midAt(T, q.F, c.s)) < q.F.w)) {
      // полиция сворачивает туда же, куда ты
      const m = cars.find(e => e.me),
        in_ = q.on || g < 0 || Math.abs(c.d - midAt(T, q.F, c.s)) < q.F.w; // сам ещё не на её полотне: ограда второй дороги не должна переставить вбок
      q.on = in_ && !!m && forkAt(T, m.s) == q.F && !!lane(T, m.s, m.d);
    } else if (q.on && g > 0) {
      const o = midAt(T, q.F, c.s);
      // вытолкнули на главную, пока остров не начался: остаётся на ней
      if (o * q.F.sg > q.F.w + T.half && Math.abs(c.d - o) > q.F.w + E2 + 1) q.on = false;
    }
  }
  if (!q?.on || rel(q.F) < 0) {
    // ты на второй дороге, экипаж на главной: своё место в строю держит у её края, а не за оградой острова
    const w = c.hunt && c.ord?.d,
      G = w && forkAt(T, c.s);
    if (G && Math.abs(midAt(T, G, c.s)) > G.w) c.ord.d = cl(w, 1.4 - T.half, T.half - 1.4);
    inn();
    // на главной дороге рядом с островом: толкнули боком, дальше ограды не уедет
    const F = forkAt(T, c.s);
    if (F && !c.wr) {
      const k = midAt(T, F, c.s) * F.sg - F.w - E2 - T.half - E1 > NOSE ? T.half + E1 - 1.15 : T.half + 1;
      if (c.d * F.sg > k) {
        c.d = F.sg * k;
        c.bv *= -0.3;
        c.dv = 0;
        c.pose();
      }
    }
    return;
  }
  const F = q.F,
    s0 = c.s,
    o0 = midAt(T, F, s0),
    sft = (e, k) => {
      if (e.s == null) return;
      if (at(F, ((e.s % L) + L) % L, L) >= 0) {
        od.push(e, e.d);
        e.d -= k ?? midAt(T, F, e.s);
      }
    };
  for (const k of KEY) sv[k] = T[k];
  for (const k of KEY) T[k] = F[k];
  od.length = 0;
  sft(c, o0);
  const od_ = c.ord?.d;
  if (od_ != null) c.ord.d = cl(od_ - o0, 1.4 - F.w, F.w - 1.4);
  for (const e of cars) if (e !== c) sft(e);
  for (const e of T.haz || []) sft(e);
  for (const e of T.hzS || []) sft(e);
  frame(T, s0, c.f);
  T.mid = s => midAt(T, F, s); // что лежит на дороге, он тоже меряет от середины своей
  const dist0 = c.dist;
  try {
    inn();
  } finally {
    T.mid = null;
    for (const k of KEY) T[k] = sv[k];
    for (let i = 2; i < od.length; i += 2) od[i].d = od[i + 1];
    if (od_ != null) c.ord.d = od_;
  }
  if (c.wr) {
    c.d += o0;
    return;
  }
  // сколько прошёл вдоль главной дороги: внутри поворота путь короче
  const go_ = c.dist - dist0,
    kq0 = 1 / (1 - cl(c.f.k * c.d, -0.5, 0.5)),
    o1 = midAt(T, F, c.s),
    sl = go_ > 1e-4 ? (o1 - o0) / go_ : 0,
    dg = c.d + o1,
    k1 = 1 / (Math.max(0.35, 1 - c.f.k * dg) * Math.sqrt(1 + sl * sl)),
    fix = go_ * (k1 / kq0 - 1);
  c.dist += fix;
  frame(T, c.s + fix, c.f);
  c.s = c.f.s;
  c.d += at(F, c.s, L) >= 0 ? midAt(T, F, c.s) : 0;
  const a = Math.atan(sl);
  c.yaw += a;
  c.pose();
  const n = Math.sin(a),
    m = Math.cos(a),
    X = c.vx * m + c.vz * n;
  c.vz = c.vz * m - c.vx * n;
  c.vx = X;
  c.forkN = (c.forkN || 0) + (c.fkL === F.id + Math.floor(c.dist / L) * 10 ? 0 : 1);
  c.fkL = F.id + Math.floor(c.dist / L) * 10;
}
