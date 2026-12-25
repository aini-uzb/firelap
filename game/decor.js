// Отделка домов города для полного режима: выступы и эркеры, балконы разных видов, карнизы с желобами, входы, мансарды, башенки, оснастка крыш.
// Всё складывается в сетку квартала (block.js), выступы это ещё одна коробка стены в общем списке (houses.js). Новых вызовов отрисовки здесь нет.
// Лёгкий режим сюда не заходит: у него прежняя отделка dress() из houses.js
import * as T from 'three';
import { K } from './block.js';
const { MAT, MET, PNT, GLS, LMP, PIC, TIL, WOOD, STN, CON, SLT, GLC, BAR, ORN, HOR, PERF, NET } = K;
const mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t).getHex(),
  STONE = 0xd8cfbd,
  IRON = 0x22262a;
// ---------- план дома: где стена выступает вперёд. a, b: секции окон, f0, f1: этажи, p: насколько выступает
export function plan(a, name, nb, nf, R, zn, h) {
  const L = [],
    r = R(),
    mid = nb % 2 ? (nb >= 7 ? 3 : 1) : 2,
    c0 = (nb - mid) / 2,
    add = (x, y, p, f0 = 0, f1 = nf, k = 0) => L.push({ a: x, b: y, p, f0, f1, k });
  if (nf < 2 || nb < 3) return L;
  if (a.st == 1) {
    if (r < 0.26 && nb >= 5) add(c0, c0 + mid, 0.5);
    else if (r < 0.46 && nb >= 6) for (const x of [0, nb - (nb >= 9 ? 2 : 1)]) add(x, x + (nb >= 9 ? 2 : 1), 0.42);
    else if (r < 0.78 && nf >= 3) for (const x of nb >= 5 ? [1, nb - 2] : [nb >> 1]) add(x, x + 1, 0.85, nf > 3 ? 1 : 0, nf - 1, 1);
  } else if (a.st == 2) {
    if (r < 0.34 && nb >= 5) for (const x of [0, nb - 1]) add(x, x + 1, 1.15);
    else if (r < 0.58 && nb >= 6) add(c0, c0 + mid, 0.9);
    else if (r < 0.76 && nf >= 4) for (let x = 1; x < nb; x += 3) add(x, x + 1, 0.95, 1, nf - 1, 1);
  } else if (a.st == 3) {
    if (r < 0.34 && nb >= 6) add(c0, c0 + mid, 0.55);
    else if (r < 0.55 && nb >= 7) for (const x of [0, nb - 2]) add(x, x + 2, 0.7);
  } else if (a.st == 4) {
    if (r < 0.4 && nb >= 3) add((nb >> 1) - (nb >= 5 ? 1 : 0), (nb >> 1) + (nb >= 5 ? 2 : 1), 0.35);
  } else if (r < 0.42 && nb >= 8) {
    // стеклянный дом: пристроенный объём пониже сбоку
    const n = Math.round(nb * (0.3 + R() * 0.2)),
      x = R() < 0.5 ? 0 : nb - n;
    add(x, x + n, 1.1, 0, Math.max(2, Math.round(nf * (0.45 + R() * 0.35))), 2);
  }
  return L;
}
// ---------- отделка этажей. o: { side: 0 лицо, 1..3 бока и зад, w, d: ширина и глубина с этой стороны, y1: низ этажей, g: сетка окон, sp: выступы }
export function dress(B, l, R, a, name, o, col) {
  const { w, d, y1, g, sp = [], side = 0 } = o,
    zn = l.zn,
    F = d / 2,
    ww = a.w,
    hx = ((ww[2] - ww[0]) * g.bw) / 2,
    top = y1 + g.nf * g.fh,
    front = !side,
    lt = mix(col, 0xe9e2d4, 0.62),
    sx = q => -w / 2 + q * g.bw,
    cx = q => sx(q + (ww[0] + ww[2]) / 2),
    hash = (q, f) => {
      const v = Math.sin(q * 127.1 + f * 311.7 + l.seed * 17.3 + side * 7.7) * 43758.5453;
      return v - Math.floor(v);
    },
    pr = (q, f) => sp.reduce((m, s) => (q >= s.a && q < s.b && f >= s.f0 && f < s.f1 ? s.p : m), 0),
    // куски карниза: вся стена и выступы до самого верха
    seg = [[-w / 2, w / 2, 0], ...sp.filter(s => s.f1 >= g.nf).map(s => [sx(s.a), sx(s.b), s.p])],
    // полоса вдоль стены с загибом на углах: p вынос, y0..y1
    band = (y0, y2, p, c, m = MAT, ends = 1, S = seg) => {
      for (const [x0, x1, q] of S) B.box(x0 - (ends ? p : 0), x1 + (ends ? p : 0), y0, y2, F + q - 0.25, F + q + p, c, m, 31);
    };
  const clear = (X, e, f) => !(f < 3 && l.bl?.some(q => Math.abs(q - X) < e + 0.3)) && !(l.esc != null && Math.abs(X - l.esc) < e + 2.1);
  B.lod(0);
  if (a.st == 1 || a.st == 4) {
    // венчающий карниз: три ступени, под ним зубцы
    for (const [p, b, t] of [
      [0.12, -0.92, -0.6],
      [0.26, -0.6, -0.3],
      [0.5, -0.3, -0.04],
    ])
      band(top + b, top + t, p, lt, STN);
    if (g.nf > 2) band(y1 + g.fh * (g.nf - 1) - 0.13, y1 + g.fh * (g.nf - 1) + 0.09, 0.13, lt, STN);
    if (front) band(y1 + g.fh - 0.09, y1 + g.fh + 0.09, 0.09, lt, STN);
    if (!front) return;
    B.lod(1);
    for (const [x0, x1, q] of seg) for (let x = x0 + 0.12; x < x1 - 0.1; x += 0.62) if (seg.every(e => e[2] <= q || x + 0.24 < e[0] || x > e[1])) B.box(x, x + 0.24, top - 0.56, top - 0.31, F + q + 0.1, F + q + 0.38, lt, MAT, 27);
    // подоконники, сандрики, цветочные ящики
    for (let f = 0; f < Math.min(4, g.nf); f++)
      for (let q = 0; q < g.nb; q++) {
        const X = cx(q),
          Z = F + pr(q, f),
          yb = y1 + (f + ww[1]) * g.fh,
          yt = y1 + (f + ww[3]) * g.fh,
          h = hash(q, f);
        B.box(X - hx - 0.16, X + hx + 0.16, yb - 0.15, yb, Z, Z + 0.19, lt, STN, 31);
        if (!a.arc) {
          B.box(X - hx - 0.18, X + hx + 0.18, yt + 0.12, yt + 0.25, Z, Z + 0.22, lt, STN, 31);
          if (f == 1 && name == 'classic') {
            // треугольный сандрик второго этажа
            B.quad(X - hx - 0.26, yt + 0.25, Z + 0.22, X + hx + 0.26, yt + 0.25, Z + 0.22, X + 0.01, yt + 0.66, Z + 0.22, X - 0.01, yt + 0.66, Z + 0.22, lt, STN);
            for (const e of [-1, 1]) {
              const x0 = X + e * (hx + 0.3),
                A = [x0, yt + 0.25, Z + 0.28],
                C = [X, yt + 0.72, Z + 0.28];
              e < 0 ? B.quad(...A, ...C, C[0], C[1], Z, A[0], A[1], Z, lt, STN) : B.quad(A[0], A[1], Z, C[0], C[1], Z, ...C, ...A, lt, STN);
            }
          }
        } else if (name == 'stone' && f < 2) B.box(X - 0.14, X + 0.14, yt - 0.12, yt + 0.3, Z, Z + 0.16, lt, STN, 27); // замковый камень
        if (a.tr == 2 && h < 0.5) {
          B.box(X - hx, X + hx, yb, yb + 0.2, Z + 0.03, Z + 0.24, 0x7a4a30, WOOD, 31);
          B.leaf(X, yb + 0.14, Z + 0.14, hx * 0.95, 0.42, [0x4f7f36, 0x3f6b2c, 0x9a3a4a][(hash(f, q) * 3) | 0], 2, 0.1);
        }
      }
    // балконы: каменная плита на консолях и чугунная решётка
    if (a.st == 1 && zn != 'works') {
      const kind = R(),
        put = [];
      if (kind < 0.34 && g.nb >= 4 && g.nf > 2) for (const q of [1, g.nb - 2]) for (let f = 1; f < g.nf; f += 1 + ((l.seed * 3) & 1)) put.push([q, q, f]);
      else if (kind < 0.55 && g.nb >= 3) put.push([(g.nb >> 1) - (g.nb % 2 ? 1 : 1), g.nb >> 1 == g.nb / 2 ? g.nb >> 1 : (g.nb >> 1) + 1, 1]);
      else if (kind < 0.8 && g.nf > 1)
        for (let f = 1; f < Math.min(g.nf, 6); f++)
          for (let q = 0; q < g.nb; q++) {
            // французский балкон: решётка прямо перед окном
            const X = cx(q),
              Z = F + pr(q, f) + 0.2,
              yb = y1 + (f + ww[1]) * g.fh - 0.02;
            if (hash(q, 40) < 0.25 || !clear(X, hx + 0.1, f)) continue;
            rail(B, X - hx - 0.1, X + hx + 0.1, yb, yb + 0.82, Z, 0.2, ORN, IRON, f < 3);
          }
      for (const [q0, q1, f] of put) {
        const P = pr(q0, f);
        if (pr(q1, f) != P || !clear((cx(q0) + cx(q1)) / 2, (cx(q1) - cx(q0)) / 2 + hx + 0.35, f)) continue;
        stoneBalcony(B, cx(q0) - hx - 0.35, cx(q1) + hx + 0.35, y1 + f * g.fh + 0.02 + g.fh * 0.02, F + P, 0.95, lt, f < 4);
      }
    }
  } else if (a.st == 2) flatsDress(B, l, R, a, name, o, col, { F, hx, top, lt, cx, sx, hash, pr, band, zn, clear });
  else if (a.st == 3) {
    if (front && name == 'deco') for (let q = 0; q <= g.nb; q++) B.box(sx(q) - 0.17, sx(q) + 0.17, y1, top + 0.5, F - 0.05, F + 0.24 + Math.max(pr(q, 0), pr(q - 1, 0)), mix(col, lt, 0.35), CON, 23);
    band(top - 0.35, top + 0.08, 0.16, lt, name == 'slab' ? STN : MAT);
    if (front && name == 'slab') for (let f = 2; f < g.nf; f += 3) band(y1 + f * g.fh - 0.1, y1 + f * g.fh + 0.1, 0.09, lt, STN, 0);
    if (front && name == 'slats') for (let f = 1; f < g.nf; f++) band(y1 + f * g.fh - 0.14, y1 + f * g.fh + 0.1, 0.22, 0x3a3532, PNT, 0);
    if (front && name == 'metal') {
      // солнцезащитные ламели над окнами
      B.lod(1);
      for (let f = 0; f < Math.min(8, g.nf); f++) for (let k = 0; k < 3; k++) B.box(-w / 2 + 0.2, w / 2 - 0.2, y1 + (f + ww[3]) * g.fh + 0.05 + k * 0.16, y1 + (f + ww[3]) * g.fh + 0.08 + k * 0.16, F, F + 0.42, 0x9aa1a5, PNT, 30);
      B.lod(0);
    }
  } else if (front) {
    // стеклянный дом: рёбра, козырьки по этажам или крупная рама
    const t = (l.seed * 11) % 1;
    if (name == 'fins') for (let q = 0; q <= g.nb; q++) B.box(sx(q) - 0.05, sx(q) + 0.05, y1, top + 0.4, F, F + 0.32 + Math.max(pr(q, 0), pr(q - 1, 0)), 0xc4c8ca, PNT, 23);
    else if (name == 'curtain' && t < 0.5) for (let q = 0; q <= g.nb; q += 2) B.box(sx(q) - 0.045, sx(q) + 0.045, y1, top + 0.3, F, F + 0.2 + Math.max(pr(q, 0), pr(q - 1, 0)), t < 0.25 ? 0x2a2f34 : 0xb4babd, PNT, 23);
    else if (name == 'ribbon' && t < 0.6) for (let f = 1; f < Math.min(g.nf, 14); f++) B.box(-w / 2, w / 2, y1 + f * g.fh + 0.02, y1 + f * g.fh + 0.1, F, F + 0.55 + pr(0, f) * 0, 0xb9bfc2, PNT, 28);
    else if (name == 'grid') {
      for (let q = 0; q <= g.nb; q += 4) B.box(sx(q) - 0.14, sx(q) + 0.14, y1, top + 0.2, F, F + 0.36 + Math.max(pr(q, 0), pr(q - 1, 0)), 0x33383c, PNT, 23);
      for (let f = 0; f <= g.nf; f += 3) band(y1 + f * g.fh - 0.14, y1 + f * g.fh + 0.14, 0.36, 0x33383c, PNT, 0);
    }
  }
  // консоли под эркерами и крышки сверху
  for (const s of sp) {
    if (!s.k) continue;
    const x0 = sx(s.a),
      x1 = sx(s.b),
      y = y1 + s.f0 * g.fh,
      yt = y1 + s.f1 * g.fh,
      c = a.st == 0 ? 0x2f353a : lt,
      Z = F + s.p;
    B.lod(0);
    if (s.k == 1) {
      // снизу эркер лежит на консоли; над лавкой только плоская плита, чтобы не закрыть вывеску
      const k = s.f0 ? 0.66 : 0;
      B.box(x0 - 0.06, x1 + 0.06, y - 0.12, y + 0.06, F, Z + 0.06, c, a.st == 1 ? STN : MAT, 31);
      if (k) {
        B.quad(x0, y - k, F, x1, y - k, F, x1, y - 0.12, Z - 0.06, x0, y - 0.12, Z - 0.06, c, a.st == 1 ? STN : MAT);
        B.quad(x0, y - 0.12, F, x0, y - k, F, x0, y - k + 0.01, F + 0.01, x0, y - 0.12, Z - 0.06, c, MAT);
        B.quad(x1, y - k, F, x1, y - 0.12, F, x1, y - 0.12, Z - 0.06, x1, y - k + 0.01, F + 0.01, c, MAT);
      }
    }
    B.box(x0 - 0.14, x1 + 0.14, yt - 0.1, yt + 0.14, F, Z + 0.14, c, a.st == 1 ? STN : a.st ? MAT : PNT, 31);
    if (s.f1 < g.nf) rail(B, x0, x1, yt + 0.14, yt + 1.12, Z + 0.06, s.p + 0.06, a.st == 1 ? ORN : BAR, IRON, 1);
  }
  if (!front) return;
  gear(B, l, R, a, o, { F, cx, hx, hash, pr, top, ww, zn });
}
// ограда балкона: лицо и два бока, сверху поручень. y0..y1 низ и верх, Z лицо, dp глубина
export function rail(B, x0, x1, y0, y1, Z, dp, kind, c, two = 1, sides = 3) {
  B.lod(2);
  B.quad(x0, y0, Z, x1, y0, Z, x1, y1, Z, x0, y1, Z, c, kind);
  if (two) B.quad(x1, y0, Z - 0.01, x0, y0, Z - 0.01, x0, y1, Z - 0.01, x1, y1, Z - 0.01, c, kind);
  if (dp > 0.3) {
    if (sides & 1) B.quad(x1, y0, Z, x1, y0, Z - dp, x1, y1, Z - dp, x1, y1, Z, c, kind);
    if (sides & 2) B.quad(x0, y0, Z - dp, x0, y0, Z, x0, y1, Z, x0, y1, Z - dp, c, kind);
    if (two) {
      if (sides & 1) B.quad(x1 - 0.01, y0, Z - dp, x1 - 0.01, y0, Z, x1 - 0.01, y1, Z, x1 - 0.01, y1, Z - dp, c, kind);
      if (sides & 2) B.quad(x0 + 0.01, y0, Z, x0 + 0.01, y0, Z - dp, x0 + 0.01, y1, Z - dp, x0 + 0.01, y1, Z, c, kind);
    }
  }
  B.lod(0);
  B.box(x0 - 0.03, x1 + 0.03, y1, y1 + 0.05, Z - 0.05, Z + 0.03, c, PNT, 63);
  if (dp > 0.3) for (const e of [x0, x1]) B.box(e - 0.03, e + 0.03, y1, y1 + 0.05, Z - dp, Z - 0.05, c, PNT, 15);
}
function stoneBalcony(B, x0, x1, y, F, dp, c, near) {
  B.lod(0);
  B.box(x0, x1, y - 0.16, y, F, F + dp, c, STN, 31);
  B.box(x0 + 0.06, x1 - 0.06, y - 0.27, y - 0.16, F, F + dp - 0.08, c, STN, 27);
  if (near) {
    B.lod(1);
    for (let i = 0, n = Math.max(2, Math.round((x1 - x0) / 1.4) + 1); i < n; i++) {
      const X = x0 + 0.22 + ((x1 - x0 - 0.44) * i) / (n - 1);
      B.quad(X - 0.09, y - 0.8, F, X + 0.09, y - 0.8, F, X + 0.09, y - 0.27, F + dp * 0.8, X - 0.09, y - 0.27, F + dp * 0.8, c, STN);
      for (const e of [-1, 1]) {
        const x = X + e * 0.09;
        e > 0 ? B.quad(x, y - 0.8, F, x, y - 0.27, F, x, y - 0.27, F + dp * 0.8, x, y - 0.79, F + 0.01, c, STN) : B.quad(x, y - 0.27, F, x, y - 0.8, F, x, y - 0.79, F + 0.01, x, y - 0.27, F + dp * 0.8, c, STN);
      }
    }
  }
  rail(B, x0 + 0.05, x1 - 0.05, y, y + 0.96, F + dp - 0.05, dp - 0.05, ORN, IRON, near);
}
// ---------- жилые дома: балконы одного вида на дом, у части хозяев они застеклены
function flatsDress(B, l, R, a, name, o, col, q_) {
  const { F, hx, top, lt, cx, sx, hash, pr, band, zn, clear } = q_,
    { w, y1, g, side = 0 } = o,
    s = (l.seed * 7.31) % 1,
    // вид: 0 глухая плита, 1 прутья, 2 стекло, 3 дырчатый лист, 4 трубы вдоль
    K_ = name == 'panel' ? (s < 0.55 ? 0 : s < 0.8 ? 1 : 3) : zn == 'sea' ? (s < 0.55 ? 2 : s < 0.8 ? 1 : 4) : s < 0.16 ? 0 : s < 0.42 ? 1 : s < 0.7 ? 2 : s < 0.86 ? 3 : 4,
    clad = [0x8fb0b8, lt, 0xb8744a, mix(col, 0x5a3020, 0.5), 0x6f8f7a, 0xc9b27a][(l.seed * 13) % 6 | 0],
    metal = s * 9 % 1 < 0.6 ? 0x2b3035 : 0xd5d8d8,
    glz = name == 'panel' ? 0.55 : zn == 'sleep' || zn == 'mid2' ? 0.22 : 0.06, // доля застеклённых
    lay = (l.seed * 3.7) % 1,
    on = (q, f) => {
      if (pr(q, f)) return 0;
      if (side == 1 || side == 3) return q == (g.nb >> 1) && g.nb > 2;
      return lay < 0.4 ? (q + (l.seed | 0)) % 3 < 2 : lay < 0.62 ? (q + f) % 2 == 0 : lay < 0.82 ? q % 2 == 0 : 1;
    },
    dp = 1.18 + (s < 0.5 ? 0.12 : 0.3);
  for (let q = 0; q < g.nb; q++)
    for (let f = o.f0 || 0; f < Math.min(g.nf, 24); f++) {
      if (!on(q, f)) continue;
      const X = cx(q),
        y = y1 + f * g.fh + 0.02,
        b = lay >= 0.82 && (side || !l.bl?.length) ? g.bw / 2 - 0.05 : hx + 0.1,
        Z = F + dp,
        h = hash(q, f),
        near = f < 6 && !side;
      B.lod(0);
      B.box(X - b, X + b, y - 0.15, y, F, Z, 0xc4c0b6, CON, 31);
      if (h < glz) {
        // застеклённый балкон: низ зашит, сверху рамы
        const c = [0xd9d6cc, clad, 0xb9c4c8, 0xcbb994][(h * 97) & 3];
        B.box(X - b, X + b, y, y + 1.02, Z - 0.06, Z, c, name == 'panel' ? MAT : PNT, 16).box(X - b, X + b, y, y + 1.02, F, Z, c, MAT, 3);
        B.box(X - b + 0.02, X + b - 0.02, y + 1.02, y + g.fh - 0.2, F, Z - 0.03, 0x4f6670, GLC, 19);
        B.box(X - b - 0.02, X + b + 0.02, y + g.fh - 0.24, y + g.fh - 0.13, F, Z + 0.02, 0xe4e2dc, PNT, 27);
        if (f < 10) {
          B.lod(1);
          const n = Math.max(2, Math.round(b * 1.6));
          for (let k = 0; k <= n; k++) B.box(X - b + (2 * b * k) / n - 0.03, X - b + (2 * b * k) / n + 0.03, y + 1.02, y + g.fh - 0.2, Z - 0.04, Z + 0.015, 0xe8e6e0, PNT, 19);
          B.box(X - b, X + b, y + 1.0, y + 1.08, Z - 0.04, Z + 0.03, 0xe8e6e0, PNT, 28);
        }
        continue;
      }
      if (K_ == 0) {
        B.box(X - b, X + b, y, y + 0.96, Z - 0.09, Z, clad, name == 'panel' ? MAT : CON, 48).box(X - b, X + b, y, y + 0.96, F, Z, clad, MAT, 3);
        B.box(X - b - 0.02, X + b + 0.02, y + 0.96, y + 1.02, Z - 0.12, Z + 0.03, metal, PNT, 63);
      } else if (K_ == 2) {
        B.box(X - b, X + b, y + 0.06, y + 0.98, Z - 0.05, Z - 0.02, 0x7fa0a8, GLS, 48).box(X - b, X + b, y + 0.06, y + 0.98, F, Z - 0.03, 0x7fa0a8, GLS, 3);
        B.box(X - b - 0.02, X + b + 0.02, y + 0.98, y + 1.03, Z - 0.07, Z + 0.01, 0xc9ced0, MET, 63);
        if (near) {
          B.lod(1);
          for (const e of [-1, 0, 1]) B.box(X + e * (b - 0.03) - 0.025, X + e * (b - 0.03) + 0.025, y, y + 0.98, Z - 0.06, Z + 0.005, 0xc9ced0, MET, 19);
        }
      } else rail(B, X - b + 0.02, X + b - 0.02, y, y + 1.0, Z - 0.03, dp - 0.03, [0, BAR, 0, PERF, HOR][K_], K_ == 3 ? mix(clad, 0x888888, 0.25) : metal, near);
      if (!near) continue;
      // жизнь на балконах: цветы, кресло, наружный блок, бельё
      B.lod(1);
      const u = hash(q + 5, f + 3);
      if (u < 0.28) B.leaf(X + (u - 0.14) * 4, y + 0.55, Z - 0.28, 0.5, 0.75, 0x44702f, 2, h * 9);
      else if (u < 0.42) B.box(X - b + 0.1, X - b + 0.9, y, y + 0.65, F + 0.05, F + 0.4, 0xd8dad6, PNT, 23).quad(X - b + 0.1, y, F + 0.41, X - b + 0.9, y, F + 0.41, X - b + 0.9, y + 0.65, F + 0.41, X - b + 0.1, y + 0.65, F + 0.41, 0xffffff, PIC, 'g0');
      else if (u < 0.52) B.box(X + 0.1, X + 0.75, y + 0.38, y + 0.46, F + 0.3, F + 0.85, 0x8a5a34, WOOD, 63).box(X + 0.1, X + 0.75, y + 0.46, y + 0.95, F + 0.28, F + 0.34, 0x8a5a34, WOOD, 63);
    }
  B.lod(0);
  band(top - 0.3, top + 0.06, 0.14, lt);
  if (name == 'panel' && !side)
    // швы между блоками панелей залиты мастикой, над подъездом полоса окон лестницы
    for (let q = 4; q < g.nb; q += 4) B.box(sx(q) - 0.09, sx(q) + 0.09, y1, top, F - 0.02, F + 0.035, mix(col, 0x55524c, 0.55), MAT, 19);
}
// ---------- водостоки, наружные блоки, кабели
function gear(B, l, R, a, o, { F, cx, hx, hash, pr, top, ww, zn }) {
  const { w, y1, g } = o;
  B.lod(1);
  if (a.st && a.st != 3)
    for (const e of [-1, 1]) {
      const q = e < 0 ? 0 : g.nb - 1,
        P = pr(q, 0),
        X = e * (w / 2 - 0.2),
        Z = F + P + 0.13,
        c = 0x565c60,
        yt = top - 0.95;
      // воронка под карнизом, колено, труба до тротуара перед стыком лавок
      B.cyl(X, Z + 0.16, yt - 0.1, yt + 0.25, 0.07, 0.14, 7, c, PNT, 0);
      B.bar(X, yt - 0.08, Z + 0.16, X, yt - 0.5, Z, 0.11, c, PNT);
      B.cyl(X, Z, l.gh + 0.3, yt - 0.45, 0.058, 0.058, 7, c, PNT, 0);
      for (let y = l.gh + 1.4; y < yt - 0.8; y += 2.6) B.box(X - 0.09, X + 0.09, y, y + 0.06, F + P, Z + 0.07, 0x44494c, PNT, 31);
      if (l.gh) {
        const x = e * (w / 2 + 0.04),
          z = F + 0.28;
        B.bar(X, l.gh + 0.36, Z, x, l.gh - 0.24, Math.max(z, F + 0.44), 0.11, c, PNT);
        B.cyl(x, z, 0.12, l.gh - 0.2, 0.058, 0.058, 7, c, PNT, 0);
        B.bar(x, 0.16, z, x, 0.06, z + 0.16, 0.11, c, PNT);
      }
    }
  const ac = zn == 'neon' ? 0.36 : zn == 'sleep' || zn == 'mid' || zn == 'mid2' ? 0.18 : zn == 'old' || zn == 'uni' ? 0.08 : 0;
  if (a.st && ac && ww[1] > 0.1)
    for (let f = 0; f < Math.min(6, g.nf); f++)
      for (let q = 0; q < g.nb; q++) {
        if (hash(q + 9, f) > ac) continue;
        const X = cx(q) + 0.15,
          Z = F + pr(q, f),
          y = y1 + (f + ww[1]) * g.fh - 0.85;
        if (y < 2.4 || Math.abs(X - (l.esc ?? 99)) < 2.5 || l.bl?.some(e => Math.abs(e - X) < 0.6)) continue;
        B.box(X - 0.42, X + 0.42, y, y + 0.62, Z + 0.06, Z + 0.4, 0xd3d6d2, PNT, 15);
        B.quad(X - 0.42, y, Z + 0.4, X + 0.42, y, Z + 0.4, X + 0.42, y + 0.62, Z + 0.4, X - 0.42, y + 0.62, Z + 0.4, 0xffffff, PIC, 'g0');
        for (const e of [-0.3, 0.3]) B.box(X + e - 0.02, X + e + 0.02, y - 0.05, y, Z, Z + 0.42, 0x4a4f52, MET, 31);
        B.bar(X + 0.36, y + 0.1, Z + 0.03, X + 0.36, y - 1.6, Z + 0.03, 0.045, 0xd3d6d2, PNT); // трубка фреона
      }
  B.lod(0);
}
// ---------- дом во дворе без лавок: цоколь и подъезды
export function yard(B, l, R, a, w, d, col, tight) {
  const F = d / 2 + 0.08,
    n = Math.max(1, Math.round(w / 15));
  B.lod(0);
  for (let i = 0; i < n; i++) {
    const X = ((i + 0.5) / n - 0.5) * w;
    if (tight) {
      // дом у самой дороги: дверь в стене и узкий козырёк над головой
      B.quad(X - 0.7, 0, F + 0.02, X + 0.7, 0, F + 0.02, X + 0.7, 2.35, F + 0.02, X - 0.7, 2.35, F + 0.02, 0xffffff, PIC, a.st == 4 ? 'd2' : i % 2 ? 'd0' : 'd3');
      B.box(X - 0.86, X + 0.86, 2.35, 2.5, F - 0.1, F + 0.08, mix(col, 0xe9e2d4, 0.5), STN, 31);
      B.box(X - 1.1, X + 1.1, 2.72, 2.8, F - 0.1, F + 0.42, 0x3a3f43, PNT, 63);
      continue;
    }
    B.box(X - 1.5, X + 1.5, 0, 2.95, F, F + 0.9, mix(col, 0xe9e2d4, 0.4), MAT, 19);
    B.box(X - 1.9, X + 1.9, 2.95, 3.12, F, F + 1.7, 0x3a3f43, PNT, 31);
    B.quad(X - 0.75, 0.12, F + 0.915, X + 0.75, 0.12, F + 0.915, X + 0.75, 2.45, F + 0.915, X - 0.75, 2.45, F + 0.915, 0xffffff, PIC, i % 2 ? 'd0' : 'd3');
    B.box(X - 1.7, X + 1.7, -0.1, 0.12, F, F + 2.1, 0xa39e92, CON, 23);
    B.lod(1);
    B.box(X - 0.25, X + 0.25, 2.8, 2.9, F + 1.0, F + 1.3, 0xffdca8, LMP, 63);
    for (const e of [-1, 1]) rail(B, X + e * 1.66 - 0.01, X + e * 1.66 + 0.01, 0.12, 1.05, F + 2.05, 1.1, BAR, IRON, 0, e > 0 ? 1 : 2);
    B.lod(0);
  }
}
// ---------- бок первого этажа с лавками, если рядом нет соседа: цоколь, служебная дверь, окна с решётками, трубы, щиток, афиши. e: с какой стороны
export function flank(B, l, R, e, W, d, gh, col, near) {
  const lt = mix(col, 0xe9e2d4, 0.5),
    dk = mix(col, 0x5d574e, 0.7),
    X0 = W / 2 - 0.08,
    // коробка на боку: u вдоль стены, p вынос
    box = (u0, u1, y0, y1, p0, p1, c, m, f = 63) => B.box(...(e > 0 ? [X0 + p0, X0 + p1] : [-X0 - p1, -X0 - p0]), y0, y1, u0, u1, c, m, f),
    quad = (u0, u1, y0, y1, p, c, m, pic) => {
      const X = e * (X0 + p),
        a = e > 0 ? u1 : u0,
        b = e > 0 ? u0 : u1;
      B.quad(X, y0, a, X, y0, b, X, y1, b, X, y1, a, c, m, pic);
    };
  B.lod(0);
  box(-d / 2, d / 2, -0.2, 0.62, 0, 0.2, dk, STN, 63);
  box(-d / 2, d / 2, 0.62, 0.72, 0, 0.24, lt, STN, 63);
  const n = Math.max(1, Math.round((d - 1.6) / 3.1)),
    st = (d - 1.6) / n,
    door = (R() * n) | 0;
  for (let i = 0; i < n; i++) {
    const u = -d / 2 + 0.8 + (i + 0.5) * st,
      k = R();
    if (i == door) {
      box(u - 0.86, u + 0.86, 0, 2.66, 0, 0.19, lt, STN, 63);
      quad(u - 0.66, u + 0.66, 0.12, 2.44, 0.2, 0xffffff, PIC, 'd2');
      box(u - 0.95, u + 0.95, -0.1, 0.12, 0.1, 0.72, 0xa39e92, CON, 63);
      box(u - 1.05, u + 1.05, 2.78, 2.86, 0.1, 0.95, 0x3a3f43, PNT, 63);
      if (near) {
        B.lod(1);
        box(u - 0.13, u + 0.13, 2.5, 2.62, 0.19, 0.3, 0xffd9a0, LMP);
        for (const q of [-0.9, 0.9]) box(u + q - 0.03, u + q + 0.03, 2.3, 2.8, 0.18, 0.24, 0x3a3f43, PNT);
        B.lod(0);
      }
    } else if (k < 0.62) {
      // окно подсобки: рама, тёмное стекло, прутья
      const y0 = 1.35,
        y1 = Math.min(gh - 0.95, 2.95),
        h = Math.min(0.75, st / 2 - 0.35);
      box(u - h - 0.16, u + h + 0.16, y0 - 0.14, y1 + 0.16, 0, 0.15, lt, STN);
      quad(u - h, u + h, y0, y1, 0.16, 0x3c4a52, GLC);
      box(u - h - 0.22, u + h + 0.22, y0 - 0.24, y0 - 0.12, 0, 0.28, lt, STN);
      B.lod(2);
      quad(u - h - 0.02, u + h + 0.02, y0, y1, 0.24, IRON, BAR);
      B.lod(0);
    } else if (k < 0.8 && near) {
      B.lod(1);
      for (let c = 0; c < 2; c++) quad(u - 1.2 + c * 1.22, u - 0.06 + c * 1.22, 1.0, 2.82, 0.12, 0xe8e4dc, PIC, 'p' + ((R() * 8) | 0));
      B.lod(0);
    } else {
      // щитки и вытяжка с коробом до карниза
      box(u - 0.95, u - 0.25, 1.0, 2.1, 0.05, 0.36, 0x8b9294, PNT);
      box(u + 0.2, u + 0.62, 1.25, 1.85, 0.05, 0.3, 0x9aa09c, PNT);
      box(u - 0.62, u - 0.56, 2.1, gh - 0.12, 0.08, 0.16, 0x6d7378, PNT, 15);
      box(u + 0.36, u + 0.8, 2.1, gh - 0.2, 0.05, 0.42, 0xa9adb0, MET, 63);
    }
  }
  // водосточная труба по ближнему углу
  B.cyl(e * (X0 + 0.2), d / 2 - 0.32, 0.25, gh - 0.1, 0.065, 0.065, 8, 0x6a6f72, PNT, 0);
}
// ---------- мансарда: крутой нижний скат со слуховыми окнами, пологий верх, желоб по краю
export function mansard(B, l, R, y, w, d, col, g) {
  const o = 0.34,
    a = w / 2 + o,
    b = d / 2 + o,
    i = 0.95,
    h1 = 2.7 + R() * 0.5,
    h2 = 0.9 + R() * 0.5,
    sl = R() < 0.6,
    c = sl ? [0x4c525a, 0x565a5e, 0x444a52][(R() * 3) | 0] : [0x6e4a3e, 0x5f443a][(R() * 2) | 0],
    m = sl ? SLT : TIL,
    lt = mix(col, 0xf0eadc, 0.55),
    ring = (a0, b0, y0, a1, b1, y2, cc, mm) => {
      B.quad(-a0, y0, b0, a0, y0, b0, a1, y2, b1, -a1, y2, b1, cc, mm);
      B.quad(a0, y0, -b0, -a0, y0, -b0, -a1, y2, -b1, a1, y2, -b1, cc, mm);
      B.quad(a0, y0, b0, a0, y0, -b0, a1, y2, -b1, a1, y2, b1, cc, mm);
      B.quad(-a0, y0, -b0, -a0, y0, b0, -a1, y2, b1, -a1, y2, -b1, cc, mm);
    },
    ye = y + 0.12,
    yt = ye + h1;
  B.lod(0);
  B.box(-a, a, y - 0.05, ye, -b, b, lt, STN, 59);
  ring(a - 0.1, b - 0.1, ye, a - i, b - i, yt, c, m);
  ring(a - i + 0.12, b - i + 0.12, yt, a - i + 0.12, b - i + 0.12, yt + 0.16, 0x5f666a, PNT);
  B.box(-a + i - 0.12, a - i + 0.12, yt + 0.1, yt + 0.16, -b + i - 0.12, b - i + 0.12, 0x5f666a, PNT, 4);
  const rx = Math.max(0.2, a - i - b * 0.8),
    rz = Math.max(0.2, b - i - a * 0.8);
  ring(a - i, b - i, yt + 0.15, rx, rz, yt + h2 + 0.15, c, m);
  B.quad(-rx, yt + h2 + 0.15, rz, rx, yt + h2 + 0.15, rz, rx, yt + h2 + 0.15, -rz, -rx, yt + h2 + 0.15, -rz, c, m);
  // желоб
  for (const e of [-1, 1]) B.box(-a - 0.1, a + 0.1, y - 0.04, y + 0.1, e > 0 ? b : -b - 0.13, e > 0 ? b + 0.13 : -b, 0x565c60, PNT, 61);
  // слуховые окна по осям окон дома
  const st = g.nb > 7 ? 2 : 1;
  for (let q = st >> 1; q < g.nb; q += st)
    for (const e of [1, -1]) {
      const X = (-w / 2 + (q + 0.5) * g.bw) * 1;
      if (Math.abs(X) > a - 1.6) continue;
      const Z = v => e * v,
        zf = b - 0.24,
        y0 = ye + 0.55,
        y2 = ye + 2.15,
        zb = b - i - 0.1,
        hw = Math.min(0.72, g.bw * 0.27);
      if (e > 0) B.box(X - hw, X + hw, y0, y2, zb, zf, lt, MAT, 19);
      else B.box(X - hw, X + hw, y0, y2, -zf, -zb, lt, MAT, 35);
      const x0 = X - e * (hw - 0.14),
        x1 = X + e * (hw - 0.14);
      B.quad(x0, y0 + 0.14, Z(zf + 0.02), x1, y0 + 0.14, Z(zf + 0.02), x1, y2 - 0.14, Z(zf + 0.02), x0, y2 - 0.14, Z(zf + 0.02), 0x33444d, GLC);
      B.box(X - hw - 0.12, X + hw + 0.12, y2, y2 + 0.14, Math.min(Z(zb - 0.3), Z(zf + 0.12)), Math.max(Z(zb - 0.3), Z(zf + 0.12)), sl ? 0x4a5058 : c, PNT, 63);
      if (e > 0) {
        B.lod(1);
        B.box(X - 0.03, X + 0.03, y0 + 0.14, y2 - 0.14, zf + 0.01, zf + 0.05, 0xece8de, PNT, 19);
        B.box(X - hw + 0.1, X + hw - 0.1, y0 + 1.0, y0 + 1.05, zf + 0.01, zf + 0.05, 0xece8de, PNT, 28);
        B.lod(0);
      }
    }
  chimneys(B, R, yt - 0.4, w * 0.8, d * 0.5, 2.3);
  return h1 + h2;
}
// дымовые трубы: кирпич, шапка, горшки
export function chimneys(B, R, y, w, d, h, n = 1 + ((R() * 2.6) | 0)) {
  for (let i = 0; i < n; i++) {
    const X = (R() - 0.5) * w,
      Z = (R() - 0.5) * d,
      L = 0.45 + R() * 0.5;
    B.lod(0);
    B.box(X - L, X + L, y, y + h, Z - 0.35, Z + 0.35, 0x7d5344, K.BRK, 55);
    B.box(X - L - 0.09, X + L + 0.09, y + h, y + h + 0.16, Z - 0.44, Z + 0.44, 0xa09a8c, CON, 63);
    for (let q = -L + 0.22; q < L; q += 0.42) B.cyl(X + q, Z, y + h + 0.16, y + h + 0.58, 0.13, 0.1, 7, 0x96583c);
  }
}
// угловая башенка: круглая, на консоли, под островерхой крышей
export function turret(B, l, e, w, d, y1, g, y, col, R) {
  const r = 1.75,
    X = e * (w / 2 - 0.25),
    Z = d / 2 - 0.25,
    top = y + 1.6,
    lt = mix(col, 0xe9e2d4, 0.62),
    c = [0x454b53, 0x525a58, 0x5d4238][(R() * 3) | 0]; // сланец, старая медь, тёмная черепица
  B.lod(0);
  const cc = mix(col, 0xb9ab92, 0.35);
  B.cyl(X, Z, y1 - 1.5, y1, 0.25, r + 0.12, 14, lt, STN, 0);
  B.cyl(X, Z, y1, top, r, r, 20, cc, STN, 0);
  for (let f = 0; f <= g.nf; f++) B.cyl(X, Z, y1 + f * g.fh - 0.1, y1 + f * g.fh + 0.12, r + 0.12, r + 0.12, 14, lt, STN);
  for (let f = 0; f < g.nf; f++)
    for (let k = -2; k <= 2; k++) {
      // окна смотрят наружу от угла: каменная рама, в ней стекло
      const t = Math.PI / 2 - (e * Math.PI) / 4 + (k * Math.PI) / 4.4,
        cs = Math.cos(t),
        sn = Math.sin(t),
        y0 = y1 + f * g.fh + 0.75,
        y2 = y1 + f * g.fh + g.fh - 0.65;
      const qd = (q, hw, v0, v1, c_, m) => {
        const xa = X + cs * q - sn * hw,
          za = Z + sn * q + cs * hw,
          xb = X + cs * q + sn * hw,
          zb = Z + sn * q - cs * hw;
        B.quad(xa, v0, za, xb, v0, zb, xb, v1, zb, xa, v1, za, c_, m);
      };
      qd(r + 0.02, 0.44, y0 - 0.12, y2 + 0.12, lt, STN);
      qd(r + 0.035, 0.32, y0, y2, 0x3c4a52, GLC);
      qd(r + 0.05, 0.02, y0, y2, 0xe6e2d8, PNT);
      qd(r + 0.05, 0.32, y0 + (y2 - y0) * 0.66, y0 + (y2 - y0) * 0.66 + 0.05, 0xe6e2d8, PNT);
    }
  B.cyl(X, Z, top - 0.12, top + 0.14, r + 0.3, r + 0.34, 14, lt, STN);
  B.cyl(X, Z, top - 0.42, top - 0.12, r + 0.02, r + 0.2, 20, lt, STN, 0);
  B.cyl(X, Z, top + 0.14, top + 1.1, r + 0.36, r * 0.74, 20, c, SLT, 0);
  B.cyl(X, Z, top + 1.1, top + 4.4, r * 0.74, 0.12, 20, c, SLT, 0);
  B.cyl(X, Z, top + 4.36, top + 4.9, 0.2, 0.05, 8, 0x5f666a, PNT, 0);
  B.bar(X, top + 4.8, Z, X, top + 6, Z, 0.06, 0xb9974a, MET);
}
// ---------- чем заставлена плоская крыша кроме будки лифта: грибки, тарелки, фонари верхнего света, блоки с трубами, ограда
export function roofKit(B, l, R, a, y, w, d, put) {
  let p;
  const big = w * d > 260,
    n = big ? 3 + R() * 4 : 2 + R() * 2;
  B.lod(0);
  for (let i = 0; i < n; i++) {
    const k = R();
    if (k < 0.3 && (p = put(2.6, 1.5))) {
      // ряд наружных блоков на раме
      const [X, Z] = p;
      for (let q = -1; q <= 1; q++) {
        B.box(X + q * 0.86 - 0.38, X + q * 0.86 + 0.38, y + 0.3, y + 1.25, Z - 0.35, Z + 0.35, 0xc6cac8, PNT, 55);
        B.lod(1).quad(X + q * 0.86 - 0.36, y + 0.32, Z + 0.36, X + q * 0.86 + 0.36, y + 0.32, Z + 0.36, X + q * 0.86 + 0.36, y + 1.2, Z + 0.36, X + q * 0.86 - 0.36, y + 1.2, Z + 0.36, 0xffffff, PIC, 'g0').lod(0);
      }
      for (const e of [-0.28, 0.28]) B.box(X - 1.35, X + 1.35, y + 0.2, y + 0.3, Z + e - 0.05, Z + e + 0.05, 0x4a4f54, MET, 63);
    } else if (k < 0.5 && (p = put(2.4, 1.6))) {
      // фонарь верхнего света
      const [X, Z] = p;
      B.box(X - 1.1, X + 1.1, y, y + 0.45, Z - 0.7, Z + 0.7, 0x9a968c, CON, 51);
      B.quad(X - 1.1, y + 0.45, Z + 0.7, X + 1.1, y + 0.45, Z + 0.7, X + 1.1, y + 1.05, Z, X - 1.1, y + 1.05, Z, 0x5f7a86, GLS);
      B.quad(X + 1.1, y + 0.45, Z - 0.7, X - 1.1, y + 0.45, Z - 0.7, X - 1.1, y + 1.05, Z, X + 1.1, y + 1.05, Z, 0x5f7a86, GLS);
    } else if (k < 0.72 && (p = put(1.4, 1.4))) {
      // тарелка на треноге
      const [X, Z] = p,
        t = R() * 6;
      B.bar(X, y, Z, X, y + 1.1, Z, 0.09, 0x8a8e92, MET);
      const c = Math.cos(t),
        s = Math.sin(t);
      for (const [r0, z0, r1, z1] of [
        [0, 0.02, 0.38, 0.08],
        [0.38, 0.08, 0.66, 0.24],
      ])
        for (let q = 0; q < 8; q++) {
          const u = (q / 8) * 6.2832,
            v = ((q + 1) / 8) * 6.2832,
            P = (r, z, m) => [X + c * z - s * Math.cos(m) * r, y + 1.25 + Math.sin(m) * r * 0.9 + z * 0.5, Z + s * z + c * Math.cos(m) * r];
          B.quad(...P(r0, z0, u), ...P(r0, z0, v), ...P(r1, z1, v), ...P(r1, z1, u), 0xd9dbd8, PNT).quad(...P(r0, z0 - 0.02, v), ...P(r0, z0 - 0.02, u), ...P(r1, z1 - 0.02, u), ...P(r1, z1 - 0.02, v), 0xb9bcba, PNT);
        }
    } else if ((p = put(1, 1))) {
      const [X, Z] = p;
      B.cyl(X, Z, y, y + 0.7, 0.3, 0.3, 8, 0x9aa0a2, MET, 0);
      B.cyl(X, Z, y + 0.7, y + 0.95, 0.52, 0.44, 8, 0x8b9194, MET);
    }
  }
  if (big && (p = put(5, 2.4))) {
    // вентиляционная установка: корпус, раструб, трубы к будке
    const [X, Z] = p;
    B.box(X - 2.2, X + 1.2, y + 0.3, y + 2.0, Z - 1, Z + 1, 0xb4b9b9, PNT, 55);
    B.box(X + 1.2, X + 2.2, y + 0.7, y + 1.6, Z - 0.6, Z + 0.6, 0x8f9598, MET, 61);
    B.cyl(X - 1.2, Z, y + 2.0, y + 2.35, 0.62, 0.62, 10, 0x6a7073, MET);
    B.lod(1).quad(X - 2.0, y + 0.5, Z + 1.01, X + 1.0, y + 0.5, Z + 1.01, X + 1.0, y + 1.8, Z + 1.01, X - 2.0, y + 1.8, Z + 1.01, 0xffffff, PIC, 'g1').lod(0);
    B.bar(X + 2.2, y + 0.9, Z - 0.3, X + 2.6, y + 0.12, Z - 0.3, 0.16, 0x8f9598, MET);
  }
  if (a.st == 1 || (a.st == 4 && R() < 0.4)) chimneys(B, R, y, w * 0.8, d * 0.7, 1.5, 1 + ((R() * 2) | 0));
  // ограда по краю крыши
  if (R() < 0.55) {
    const x = w / 2 - 0.12,
      z = d / 2 - 0.12,
      c = 0x7f868a,
      m = R() < 0.6 ? HOR : BAR;
    B.lod(2);
    const y0 = y + 0.72,
      y2 = y + 1.5;
    B.quad(-x, y0, z, x, y0, z, x, y2, z, -x, y2, z, c, m).quad(x, y0, -z, -x, y0, -z, -x, y2, -z, x, y2, -z, c, m);
    B.quad(x, y0, z, x, y0, -z, x, y2, -z, x, y2, z, c, m).quad(-x, y0, -z, -x, y0, z, -x, y2, z, -x, y2, -z, c, m);
    B.lod(0);
  }
}
// верх высокого дома: этаж техники за экраном, шпиль или скошенный венец
export function crown(B, l, R, a, y, w, d, col) {
  const k = R(),
    c = a.st == 0 ? 0x3b4247 : mix(col, 0xd6cdb9, 0.4);
  B.lod(0);
  if (k < 0.45) {
    const x = w * 0.36,
      z = d * 0.36,
      h = 4.5 + R() * 3;
    B.box(-x, x, y, y + h, -z, z, c, a.st ? MAT : PNT, 55);
    for (let q = -x + 0.4; q < x; q += 0.9) for (const e of [-1, 1]) B.box(q - 0.07, q + 0.07, y, y + h + 0.5, e > 0 ? z : -z - 0.22, e > 0 ? z + 0.22 : -z, 0x9aa2a6, PNT, 55);
    if (k < 0.2) B.cyl(0, 0, y + h, y + h + 11 + R() * 9, 0.5, 0.08, 8, 0x9aa2a6, MET);
  } else if (k < 0.75) {
    // скошенный стеклянный венец
    const x = w / 2 - 0.2,
      z = d / 2 - 0.2,
      h = 5 + R() * 5,
      g = a.st == 0 ? GLS : MAT,
      cc = a.st == 0 ? 0x4a626e : c;
    B.quad(-x, y, z, x, y, z, x, y + h, z, -x, y + h * 0.45, z, cc, g).quad(x, y, -z, -x, y, -z, -x, y + h * 0.45, -z, x, y + h, -z, cc, g);
    B.quad(x, y, z, x, y, -z, x, y + h, -z, x, y + h, z, cc, g).quad(-x, y, -z, -x, y, z, -x, y + h * 0.45, z, -x, y + h * 0.45, -z, cc, g);
    B.quad(-x, y + h * 0.45, z, x, y + h, z, x, y + h, -z, -x, y + h * 0.45, -z, 0x3a4046, PNT);
  } else {
    let x = w * 0.42,
      z = d * 0.42,
      t = y;
    for (let q = 0; q < 3; q++) {
      const h = 2.4 + R() * 1.4;
      B.box(-x, x, t, t + h, -z, z, c, a.st ? STN : PNT, 55);
      t += h;
      x *= 0.72;
      z *= 0.72;
    }
    B.cyl(0, 0, t, t + 8 + R() * 10, 0.7, 0.06, 8, 0xa8adb0, MET);
  }
}
