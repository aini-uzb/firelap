// Голова соперника: заранее посчитанная гоночная линия и скорость по всей трассе, прогноз соседей и выбор манёвра.
// Все варианты сравниваются в одних единицах: сколько секунд они стоят. Соперник видит то же, что видно с его места:
// где машины сейчас и как они движутся. Что игрок нажмёт дальше, он не знает.
import { HALF, MASS, DOWN, clamp, lerp, sstep } from './sim.js';

const G = 9.81,
  LN = 7; // постоянных полос в таблице скоростей
// по уровням: новичок, гонщик, профи, легенда
export const WIT = {
  line: [0.1, 0.55, 0.84, 1], // насколько его линия похожа на лучшую: новичок едет почти по середине, легенда по всей ширине
  brake: [0, 1, 2, 3], // какую таблицу торможения берёт: новичок тормозит рано
  tick: [6, 8, 10, 12], // решений в секунду
  far: [0.9, 1.4, 2, 2.6], // на сколько секунд вперёд прикидывает
  see: [0.45, 0.7, 1, 1], // как часто замечает баллон или заряд
  err: [30, 75, 0, 0], // раз в сколько секунд ошибается: проскакивает точку торможения
  lat: [3.4, 4.2, 4.9, 5.6], // как резко перестраивается, м/с
  bend: [0.86, 0.9, 0.935, 1], // честный темп: какую долю сцепления решается взять
  gas: [0.88, 0.92, 0.94, 1], // честный темп: насколько смело держит газ
  noise: [1.1, 0.6, 0.15, 0], // гуляет поперёк полосы, м
};
// характеры боссов: решения разные, машина та же
export const SOUL = {
  Fang: { dive: 1, ram: 1.6 }, // ныряет внутрь на торможении и толкается
  Scar: { gate: 1, cut: 1 }, // держит въезды на короткие пути
  Wolf: { ward: 1, guard: 1.5 }, // отвечает на каждый выстрел, бережёт щит и сетку
  Moose: { calm: 1, ram: 0.2, guard: 0.5 }, // ровный ритм: не дёргается, далеко обходит чужие стычки, рано чинится
  Shark: { exit: 1 }, // жертвует входом, зато раньше всех на газу и с нитро
  Viper: { save: 1, tow: 1.8 }, // копит нитро, сидит в мешке и выстреливает на длинной прямой
  Tiger: { aim: 0.5, tow: 1.3 }, // стрелок: ловит в прицел вдвое быстрее и бьёт чаще
  Eagle: { exit: 1, calm: 1 }, // горный: в драку не лезет, вход тише, выход раньше всех
  Rhino: { ram: 2.4, guard: 1.8 }, // хозяин порта: закрывает место и давит бортом
  Cobra: { save: 1, ward: 1, dive: 1 }, // последняя: бережёт нитро, отвечает на каждый выстрел, ныряет на торможении
  Tiger: { dive: 1, ram: 1.3, guard: 1.2 }, // ныряет на торможении, но бережётся
  Eagle: { calm: 1, cut: 1, exit: 1 }, // ровный, берёт короткие пути и рано на газу
  Rhino: { gate: 1, ram: 2 }, // закрывает въезды и таранит
  Cobra: { ward: 1, save: 1, tow: 1.5 }, // отвечает на выстрелы, копит нитро и бьёт с разгона
};
const PLAIN = {};

// ---------- карта трассы для соперников: считается один раз, 0,1 с
export function plan(T) {
  if (T.ai) return T.ai;
  for (const F of T.forks || []) F.ai = draft(forkView(T, F)); // у второй дороги развилки своя линия и свои скорости
  return (T.ai = draft(T));
}
// вторая дорога глазами линии: середина, кривизна и длина шага её, всё остальное кольцо как у главной
function forkView(T, F) {
  const { N } = T,
    x = new Float64Array(N),
    z = new Float64Array(N),
    k = Float32Array.from(T.k),
    st = new Float32Array(N).fill(T.ds);
  for (let i = 0; i < N; i++) {
    x[i] = T.x[i] + T.tz[i] * F.C[i];
    z[i] = T.z[i] - T.tx[i] * F.C[i];
  }
  for (let j = 0; j < F.M; j++) {
    const i = (F.I + j) % N;
    k[i] = F.lk[i] / 0.93;
    st[i] = F.pts[j + 1][2] - F.pts[j][2];
  }
  return { N, ds: T.ds, L: T.L, city: T.city, x, z, tx: T.tx, tz: T.tz, ty: T.ty, k, st, line: F.line, lim: Math.min(HALF, F.w) - 1.45 };
}
// сколько секунд от входа в развилку до выхода по этой дороге на скорости соперника
export function forkWins(T, F, c) {
  const A = plan(T),
    l = c.lv ?? 2,
    g = (c.crn || 1) * c.skill * c.edge,
    top = Math.max(c.v, 72);
  let t = 0;
  for (let j = 0; j < F.M; j++) {
    const i = (F.I + j) % T.N;
    t += T.ds / Math.min(top, A.V[l][i] * g) - (F.pts[j + 1][2] - F.pts[j][2]) / Math.min(top, F.ai.V[l][i] * g);
  }
  return t;
}
function draft(T) {
  const N = T.N,
    ds = T.ds,
    lim = T.lim ?? HALF - 1.45,
    W = (T.city ? 1.98 : 1.86) * G,
    q = ((T.city ? 1.98 : 1.86) * DOWN) / MASS;
  // лучшая линия: наименьшая кривизна внутри полотна. Широкий вход, вершина, широкий выход; от грубой сетки к мелкой
  let o = null;
  for (const st of [16, 8, 4, 2]) {
    const n = Math.floor(N / st),
      h2 = ((N * ds) / n) ** 2,
      k = new Float64Array(n),
      p = new Float64Array(n),
      r = st >> 1;
    for (let i = 0; i < n; i++) {
      let a = 0;
      const c = Math.round((i * N) / n);
      for (let j = -r; j <= r; j++) a += T.k[(c + j + N) % N];
      k[i] = a / (2 * r + 1);
      if (o) {
        const u = (i / n) * o.length,
          b = Math.floor(u);
        p[i] = lerp(o[b % o.length], o[(b + 1) % o.length], u - b);
      }
    }
    for (let it = 0; it < 170; it++)
      for (let i = 0; i < n; i++) {
        const a = (i - 2 + n) % n,
          b = (i - 1 + n) % n,
          c = (i + 1) % n,
          d = (i + 2) % n,
          rb = k[b] * (1 + k[b] * p[b]) + (p[a] - 2 * p[b] + p[i]) / h2,
          ri = k[i] * (1 + k[i] * p[i]) + (p[b] - 2 * p[i] + p[c]) / h2,
          rc = k[c] * (1 + k[c] * p[c]) + (p[i] - 2 * p[c] + p[d]) / h2,
          v = p[i] - 1.5 * ((rb - 2 * ri + rc) / h2 + ri * k[i] * k[i]) * ((h2 * h2) / 6);
        p[i] = v > lim ? lim : v < -lim ? -lim : v;
      }
    o = p;
  }
  const line = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = (i / N) * o.length,
      b = Math.floor(u);
    line[i] = lerp(o[b % o.length], o[(b + 1) % o.length], u - b);
  }
  // кривизна пути, у которого отступ от середины d(i)
  const bend = f => {
    const X = new Float64Array(N),
      Z = new Float64Array(N);
    let k = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      X[i] = T.x[i] + T.tz[i] * f[i];
      Z[i] = T.z[i] - T.tx[i] * f[i];
    }
    for (let i = 0; i < N; i++) {
      const a = (i - 4 + N) % N,
        b = (i + 4) % N,
        x1 = X[i] - X[a],
        z1 = Z[i] - Z[a],
        x2 = X[b] - X[i],
        z2 = Z[b] - Z[i];
      k[i] = (2 * (z1 * x2 - x1 * z2)) / (Math.hypot(x1, z1) * Math.hypot(x2, z2) * Math.hypot(x1 + x2, z1 + z2) || 1);
    }
    for (let r = 0; r < 2; r++) {
      const b = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let j = -4; j <= 4; j++) s += k[(i + j + N) % N];
        b[i] = s / 9;
      }
      k = b;
    }
    return k;
  };
  // скорость по кривизне и покрытию, потом обратный проход: с какой скоростью ещё успеешь затормозить. Боковое и продольное делят одно сцепление
  const pace = (k, dec) => {
    const v = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const c = Math.abs(k[i]) + 1e-5;
      v[i] = c > q * 1.02 ? Math.min(125, Math.sqrt(W / (c - q))) : 125;
    }
    for (let r = 0; r < 2; r++)
      for (let i = N - 1; i >= 0; i--) {
        const u = v[(i + 1) % N],
          al = u * u * Math.abs(k[i]),
          g = W + q * u * u,
          a = Math.min(dec, Math.sqrt(Math.max(0, g * g - al * al)) * 0.9) + (T.ty[i] || 0) * G;
        v[i] = Math.min(v[i], Math.sqrt(u * u + 2 * Math.max(1.5, a) * (T.st ? T.st[i] : ds)));
      }
    return v;
  };
  // линия уровня: от прежней натянутой нити к лучшей
  const L = WIT.line.map(w => {
    const f = new Float32Array(N);
    for (let i = 0; i < N; i++) f[i] = lerp(T.line[i] * 0.75, line[i], w);
    return f;
  });
  const K = L.map(bend),
    V = K.map((k, j) => pace(k, [8.5, 11.5, 14, 16.5][j])),
    S = []; // постоянные полосы: насколько медленнее дуга не по линии
  for (let j = 0; j < LN; j++) {
    const d = lerp(-lim, lim, j / (LN - 1)),
      k = new Float32Array(N);
    for (let i = 0; i < N; i++) k[i] = T.k[i] / (1 - clamp(T.k[i] * d, -0.6, 0.6));
    S.push(pace(k, 14));
  }
  // сколько секунд этому гонщику даёт короткий путь: дорога по его линии против проезда
  const gain = (D, c) => {
    const l = c.lv ?? 2,
      g = (c.crn || 1) * c.skill * c.edge,
      top = Math.max(c.v, 72);
    let t = 0;
    for (let s = D.s0; s < D.s1; s += ds) t += ds / Math.min(top, V[l][Math.floor((((s % T.L) + T.L) % T.L) / ds) % N] * g);
    return t - D.L / Math.min(74, 40 + 30 * c.skill);
  };
  return { line, L, K, V, S, lim, gain };
}
// какую скорость держит дорога в точке i на отступе d от середины
export function vAt(A, l, i, d) {
  const o = A.L[l][i],
    e = Math.abs(d - o),
    v = A.V[l][i];
  if (e < 0.7) return v;
  const u = clamp(((d + A.lim) / (2 * A.lim)) * (LN - 1), 0, LN - 1),
    b = Math.min(LN - 2, Math.floor(u)),
    c = lerp(A.S[b][i], A.S[b + 1][i], u - b);
  return c < v ? lerp(v, c, sstep(0.7, 4.2, e)) : v;
}

// ---------- выбор манёвра
const OB = [], // помехи рядом: [где по ходу, вбок, скорость вбок, скорость, полуширина, полудлина, цена удара, кто]
  CA = []; // варианты
const TT = [0.35, 0.8, 1.5, 2.4],
  WT = [0.55, 0.6, 0.8, 0.7];
let nob = 0;
const put = (g, d, dv, v, w, l, p, c) => {
  const a = OB[nob] || (OB[nob] = []);
  a[0] = g;
  a[1] = d;
  a[2] = dv;
  a[3] = v;
  a[4] = w;
  a[5] = l;
  a[6] = p;
  a[7] = c;
  nob++;
};
const cand = (n, kind, w, rel, bonus, keep, x) => {
  const a = CA[n] || (CA[n] = {});
  a.kind = kind;
  a.w = w; // метры: поперёк дороги или от линии
  a.rel = rel;
  a.bonus = bonus;
  a.keep = keep; // сколько секунд не передумывает
  a.x = x;
  return n + 1;
};
// c соперник, base(i): где бы он ехал один. Ответ кладёт в c.tac: { kind, w, rel, v (предел скорости), to, log }
export function decide(c, cars, o) {
  const T = c.T,
    A = plan(T),
    l = c.lv ?? 2,
    L = T.L,
    v = Math.max(c.v, 4),
    ch = c.soul || PLAIN,
    H = WIT.far[l],
    now = o.t,
    lim = A.lim + 0.2,
    i0 = Math.floor(c.s / T.ds),
    wr = g => (g > L / 2 ? g - L : g < -L / 2 ? g + L : g),
    tac = (c.tac ||= { kind: 'line', w: 0, rel: 1, t: 0, till: 0, v: 1e9, a: '', b: '' }),
    hw = c.hw || 1.02,
    hl = c.fL || 2.35,
    solo = o.solo;
  nob = 0;
  let back = null,
    bg = -40,
    side = 0;
  for (const e of cars) {
    if (e === c || e.ghost > 0 || (e.me && solo)) continue;
    const g = wr(e.s - c.s);
    if (g < -34 || g > 24 + v * H * 1.1 || Math.abs(e.d) > HALF + 4) continue;
    if (!e.wr && Math.abs((e.alt || 0) - c.alt) > 2.6) continue; // выше или ниже: другой этаж
    const on = !!e.onc,
      ev = on ? -Math.abs(e.v || 0) : e.wr ? 0 : (e.speed ?? e.v ?? 0),
      dv = e.me ? (e.lat || 0) * (e.speed || 0) : (e.dv || 0) + (e.bv || 0) * 0.3;
    if (Math.abs(g) < 5.4) side |= e.d > c.d ? 1 : 2;
    if (g < -3 && g > bg && !e.tr && ev > v - 2) ((bg = g), (back = e));
    put(g, e.d, clamp(dv, -7, 7), ev, hw + (e.ew || e.hw || 1.02) + (e.tr ? 0 : 0.12), hl + (e.hl || e.fL || 2.35) + (e.tr ? 0 : 0.2), e.tr ? 1.1 : 0.45, e); // кузов чуть с запасом: борт о борт, но не касаясь
  }
  const far = 14 + v * Math.min(2, H);
  if (T.hzS)
    for (const h of T.hzS) {
      if (h.st) continue;
      const g = wr(h.s - c.s);
      if (g > -1 && g < far) put(g, h.d, 0, 0, hw + h.r + 0.1, hl + 0.4, 0.5, null);
    }
  if (T.haz)
    for (const h of T.haz) {
      if (h.c === c || h.s == null) continue;
      const g = wr(h.s - c.s);
      if (g < -1 || g > far || h.h * 0.999 > (c.iq ?? 0.6)) continue;
      put(g, h.d, 0, 0, hw + h.r + 0.1, hl + 0.4, 1.8, null);
    }
  if (T.ramps && !o.hop)
    for (const r of T.ramps) {
      const g = wr(r.s + r.L / 2 - c.s);
      if (g > -6 && g < far && (r.t || o.turn < 1e9)) put(g, r.d, 0, 0, r.w + 1.1, r.L / 2 + 2, 0.7, null);
    }
  // ---------- варианты
  let n = 0;
  const line = o.base,
    dl = line(i0),
    st = 2.35;
  n = cand(n, 'line', 0, 1, 0, 0);
  n = cand(n, 'keep', clamp(c.d, -lim, lim), 0, 0, 0);
  for (const q of [-2, -1, 1, 2]) n = cand(n, 'side', q * st, 1, 0, 0);
  for (let q = -3; q <= 3; q++) n = cand(n, 'lane', (lim * q) / 3, 0, 0, 0);
  if (tac.kind != 'line' && tac.kind != 'keep' && now - tac.t < 4) n = cand(n, tac.kind, tac.w, tac.rel, 0.05, 0, tac.x);
  // добыча на дороге: стоит крюка, только если нужна и до неё достаёшь
  if (o.loot)
    for (const e of o.loot) {
      if (e.d == null || Math.abs(e.d) > lim + 0.3) continue;
      const g = wr(e.s - c.s);
      if (g < 5 || e.off > 0) continue;
      const tm = g / v - 0.12;
      if (Math.abs(e.d - c.d) > 1.4 + o.lat * tm * 0.82) continue;
      n = cand(n, e.kind, e.d, 0, e.val * (1.12 - 0.12 * Math.min(3, g / v)), 0.35, e.x); // сначала ближний
      CA[n - 1].g = g;
      if (n > 26) break;
    }
  // защита: место закрывает один раз, а не мотается перед носом
  if (back && !solo && o.guard > 0 && bg > -24 && c.air < 0.05) {
    const e = back,
      cl = (e.speed ?? e.v ?? 0) - v;
    if (cl > 0.6 && !(c.dfT > now && c.dfW !== e)) {
      if (c.dfW !== e || now > (c.dfT || 0)) {
        if (!(c.dfN > now)) n = cand(n, 'guard', clamp(e.d, -lim, lim), 0, 0.16 * o.guard, 1.3, e);
      }
    }
  }
  // мешок: за чужой кормой на прямой
  let lead = null,
    lg = 40;
  for (let j = 0; j < nob; j++) {
    const b = OB[j];
    if (b[7] && !b[7].tr && b[0] > 6 && b[0] < lg && b[3] > v - 7) ((lg = b[0]), (lead = b));
  }
  if (lead && v > 26 && o.clear > 1.3) n = cand(n, 'tow', clamp(lead[1], -lim, lim), 0, 0.1 * (ch.tow || 1) * (l > 0 ? 1 : 0.3), 0.35, lead[7]);
  // Старый Шрам держит въезд на короткий путь: встаёт перед тем, кто едет следом
  if (ch.gate && T.dia && back && bg > -60)
    for (const D of T.dia) {
      const g = wr(D.s0 - c.s);
      if (g > 12 && g < 50 + v * 2.2) n = cand(n, 'gate', clamp(D.d0 * 0.92, -lim, lim), 0, 0.5, 0.8, back);
    }
  // нырок внутрь на торможении
  if (ch.dive && lead && lg < 22 && o.brake) n = cand(n, 'dive', Math.sign(o.bendK) * lim * 0.92, 0, 0.3, 0.6, lead[7]);

  // ---------- цена каждого
  let b1 = 1e9,
    b2 = 1e9,
    w1 = -1,
    w2 = -1,
    cur = 1e9;
  const mv = Math.min(o.lat, v * 0.13 + 0.4),
    s0 = c.d + clamp((c.dv || 0) * 0.22, -2.4, 2.4); // откуда начнёт: машина уже идёт вбок и сразу не встанет
  for (let m = 0; m < n; m++) {
    const a = CA[m];
    let x = -a.bonus,
      hit = 0;
    const d0 = a.rel ? clamp(dl + a.w, -lim, lim) : a.w;
    // дорога: сколько теряет на этой полосе к каждому из моментов прогноза
    for (let j = 0; j < 4 && TT[j] <= H + 0.1; j++) {
      const i = (i0 + Math.round((v * TT[j]) / T.ds)) % T.N,
        o1 = line(i),
        raw = a.rel ? o1 + a.w : a.g != null && v * TT[j] > a.g + 6 ? o1 : a.w,
        dd = clamp(raw, -lim, lim),
        // за это время ещё не доехал поперёк
        at = s0 + clamp(dd - s0, -mv * TT[j], mv * TT[j]),
        vc = (a.rel ? A.V[l][i] : vAt(A, l, i, at)) * o.grip,
        vr = Math.min(v * 1.04, A.V[l][i] * o.grip);
      if (vc < vr) x += (vr / Math.max(vc, 8) - 1) * WT[j];
      x += -(at - o1) * T.k[i] * WT[j]; // внутри дуги путь короче, снаружи длиннее
      if (a.rel && raw !== dd) x += Math.abs(raw - dd) * 0.02;
      const wl = (dd > 0 ? T.wl[i] : T.wr[i]) - 1.3;
      if (Math.abs(dd) > wl) x += 0.5;
    }
    x += Math.abs(d0 - c.d) * 0.012; // лишнее движение
    // помехи
    for (let j = 0; j < nob; j++) {
      const b = OB[j],
        g = b[0],
        rel = v - b[3],
        w = b[4] + (ch.calm && b[7] && !b[7].tr ? 0.95 : 0.3), // Железный Лось чужие стычки обходит далеко
        near = Math.abs(g) < b[5] + 0.7;
      if (near) {
        // рядом стоит машина: сквозь неё не перестроиться
        const s = Math.sign(b[1] - c.d) || 1,
          room = Math.abs(b[1] + b[2] * 0.3 - c.d) - b[4] - 0.12;
        if ((d0 - c.d) * s > Math.max(0, room)) hit += Math.min(3, 0.6 + ((d0 - c.d) * s - Math.max(0, room)) * 0.9);
        continue;
      }
      if (g < 0) {
        // тот, кто сзади быстрее: не выскакивать ему под нос
        if (rel < -2) {
          const tt = (-g - b[5]) / -rel;
          if (tt < 1 && Math.abs(d0 - b[1]) < b[4] && a.kind != 'guard') x += 0.12 * (1 - tt);
        }
        continue;
      }
      if (rel < 0.4) {
        // едет не медленнее: мешает, только если вплотную
        if (g < b[5] + 2.5 && Math.abs(d0 - b[1]) < b[4]) x += 0.05;
        continue;
      }
      const tt = Math.max(0, (g - b[5]) / rel);
      if (tt > H) continue;
      const i = (i0 + Math.round((v * tt) / T.ds)) % T.N,
        dd = clamp(a.rel ? line(i) + a.w : a.g != null && v * tt > a.g + 6 ? line(i) : a.w, -lim, lim),
        // успеваю ли уйти к моменту встречи
        me = c.d + clamp(dd - c.d, -mv * tt, mv * tt),
        od = b[1] + b[2] * Math.min(tt, 0.7),
        gap = Math.abs(me - od) - w;
      if (gap < 0) {
        // упрётся: дальше только его скоростью
        const e = Math.min(1, -gap / 0.8);
        x += e * ((H - tt) * Math.min(0.9, rel / v) + b[6] * (1.15 - tt / H));
        if (tt < 0.45 && gap < -0.5) hit += b[6] * 1.5;
      } else if (gap < 0.5) x += 0.06 * (1 - gap / 0.5);
    }
    x += hit;
    a.x_ = x;
    a.hit = hit;
    if (a.kind == tac.kind && Math.abs(a.w - tac.w) < 0.01 && a.rel == tac.rel) cur = Math.min(cur, x);
    if (x < b1) ((b2 = b1), (w2 = w1), (b1 = x), (w1 = m));
    else if (x < b2) ((b2 = x), (w2 = m));
  }
  // держит выбранное 0,35 с; раньше бросает, только если впереди беда. Из-за мелочи полосу не меняет
  const a = CA[w1],
    same = a.kind == tac.kind && Math.abs(a.w - tac.w) < 0.6 && a.rel == tac.rel,
    danger = cur > 0.9 && b1 < cur - 0.5;
  if (!same && (danger || (now > tac.till && b1 < cur - (cur < 1e8 ? (ch.calm ? 0.11 : 0.045) : 0)))) {
    if (tac.kind == 'guard') c.dfN = now + 3.5;
    tac.b = tac.kind + ' ' + cur.toFixed(2);
    tac.kind = a.kind;
    tac.w = a.w;
    tac.rel = a.rel;
    tac.x = a.x;
    tac.t = now;
    tac.till = now + Math.max(ch.calm ? 0.8 : 0.35, a.keep);
    tac.why = danger ? 'угроза' : a.kind == 'line' ? 'свободно' : 'быстрее на ' + (cur - b1).toFixed(2) + ' с';
    tac.a = a.kind + ' ' + b1.toFixed(2);
    tac.n = (tac.n || 0) + 1;
    if (a.kind == 'guard') ((c.dfW = a.x), (c.dfT = now + 5));
    if (danger) c.dodge = 0.3;
    if (globalThis.__ailog) globalThis.__ailog(c, tac, w2 >= 0 ? CA[w2].kind + ' ' + b2.toFixed(2) : '');
  }
  // предел скорости: тормозной путь до того, кто на моей полосе
  let cap = 1e9;
  tac.gap = 1e9;
  for (let j = 0; j < nob; j++) {
    const b = OB[j];
    if (b[0] <= 0 || !b[7]) continue;
    const g = b[0] - b[5],
      dd = tac.rel ? clamp(line(i0) + tac.w, -lim, lim) : tac.w,
      tt = Math.max(0, g / Math.max(3, v - b[3])),
      me = c.d + clamp(dd - c.d, -mv * tt, mv * tt),
      od = b[1] + b[2] * Math.min(tt, 0.6);
    if (Math.abs(me - od) > b[4] + 0.12 && Math.abs(c.d - b[1]) > b[4] - (g > 3 ? 1.4 : 0.1)) continue;
    if (Math.abs(me - od) > b[4] + 0.12 && tt > 0.5) continue;
    const u = Math.max(0, b[3]) + (g > 0.7 ? Math.sqrt(2 * 13 * (g - 0.7)) * 0.95 : (g - 0.7) * 3);
    if (u < cap) ((cap = u), (tac.gap = g));
  }
  tac.v = Math.max(b1 > 3 ? 4 : 6, cap);
  tac.side = side;
  return tac;
}
export const soulOf = n => SOUL[n] || PLAIN;

