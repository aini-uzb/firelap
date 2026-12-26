// Встреча снарядов, сеток и волн: когда и где внутри шага они касаются. Только счёт, без картинки и без игры.
// Правила прочности живут в arms.js (HP, meet), здесь геометрия. Время везде доля шага: 0 начало, 1 конец.
// У летящего есть o = [x, y, z] в начале шага, x y z в конце и ce: доля шага, на которой его путь кончился (врезался), иначе 1
export const NET = { h: 2.55, t: 0.3 }; // высота полотна и половина толщины, как на картинке (bfx.js)

// где предмет в миг u
export const posAt = (p, u) => {
  const e = Math.min(1, u / Math.max(p.ce ?? 1, 1e-6)),
    o = p.o;
  return o ? [o[0] + (p.x - o[0]) * e, o[1] + (p.y - o[1]) * e, o[2] + (p.z - o[2]) * e] : [p.x, p.y, p.z];
};
// путь за шаг: начало и скорость на долю шага
const path = p => {
  const k = 1 / Math.max(p.ce ?? 1, 1e-6),
    o = p.o;
  return o && (p.ce ?? 1) > 0 ? [o[0], o[1], o[2], (p.x - o[0]) * k, (p.y - o[1]) * k, (p.z - o[2]) * k] : [p.x, p.y, p.z, 0, 0, 0];
};
// когда |d + v u| становится меньше R на отрезке [a, b], иначе -1. Уже внутри: a
const inR = (dx, dy, dz, vx, vy, vz, R, a, b) => {
  dx += vx * a;
  dy += vy * a;
  dz += vz * a;
  const c = dx * dx + dy * dy + dz * dz - R * R;
  if (c <= 0) return a;
  const B = dx * vx + dy * vy + dz * vz,
    A = vx * vx + vy * vy + vz * vz;
  if (B >= 0 || A < 1e-12) return -1;
  const D = B * B - A * c;
  if (D < 0) return -1;
  const u = a + (-B - Math.sqrt(D)) / A;
  return u <= b ? u : -1;
};
// два летящих шара. R вплотную по дороге, V по высоте: на мосту и под мостом не встретятся
export function balls(p, q, R, V) {
  const a = path(p),
    b = path(q),
    k = R / V;
  return inR(a[0] - b[0], (a[1] - b[1]) * k, a[2] - b[2], a[3] - b[3], (a[4] - b[4]) * k, a[5] - b[5], R, 0, Math.min(p.ce ?? 1, q.ce ?? 1));
}
// шар и машина (стоит в конце шага): круг по дороге и запас по высоте
export function hull(p, x, y, z, R, V) {
  const a = path(p),
    e = p.ce ?? 1,
    u = inR(a[0] - x, 0, a[2] - z, a[3], 0, a[5], R, 0, e);
  if (u < 0) return -1;
  for (const w of [u, (u + e) / 2, e]) if (Math.abs(a[1] + a[4] * w - y) < V && (a[0] + a[3] * w - x) ** 2 + (a[2] + a[5] * w - z) ** 2 <= R * R + 1e-6) return w;
  return -1;
}
// прямоугольник полотна: по нормали tx tz толщина, вдоль ширина w.w, вверх высота от земли под этим местом
const low = (w, l) => w.y + (w.g ? w.g[0] + (w.g[1] - w.g[0]) * Math.min(1, Math.max(0, l / w.w / 2 + 0.5)) : 0);
// шар радиуса r и сетка w, раскрытая на отрезке [a, b] шага. pad: насколько толще полотно
export function ballNet(p, w, r, a = 0, b = 1, pad = 0) {
  const q = path(p),
    dx = q[0] - w.x,
    dz = q[2] - w.z,
    n0 = dx * w.tx + dz * w.tz,
    l0 = dx * w.tz - dz * w.tx,
    vn = q[3] * w.tx + q[5] * w.tz,
    vl = q[3] * w.tz - q[5] * w.tx,
    T = NET.t + pad + r;
  let u0 = Math.max(0, a),
    u1 = Math.min(b, p.ce ?? 1);
  if (u0 > u1) return -1;
  const cut = (d, v, m) => {
    if (Math.abs(v) < 1e-9) return Math.abs(d) <= m;
    const s = (-m - d) / v,
      e = (m - d) / v;
    u0 = Math.max(u0, Math.min(s, e));
    u1 = Math.min(u1, Math.max(s, e));
    return u0 <= u1;
  };
  if (!cut(n0, vn, T) || !cut(l0, vl, w.w + r)) return -1;
  // высота: земля под сеткой по дороге почти ровная, берём место касания
  const y0 = low(w, l0 + vl * u0),
    H = (NET.h + 2 * r) / 2;
  if (!cut(q[1] - (y0 - r + H), q[4], H)) return -1;
  // раскрылась, когда снаряд уже за полотном: задним числом не ловит
  if (a > 0 && u0 <= a + 1e-9 && (n0 + vn * u0) * vn > 0) return -1;
  return u0;
}
// шар и фронт волны: круг растёт от r0 до r1, середина едет из (ox, oz) в (x, z), живёт на отрезке [a, b]
export function ballRing(p, w, pad, V, a = 0, b = 1) {
  const q = path(p),
    dx = q[0] - w.ox,
    dz = q[2] - w.oz,
    vx = q[3] - (w.x - w.ox),
    vz = q[5] - (w.z - w.oz),
    r0 = w.r0 + pad,
    vr = w.r - w.r0;
  let u0 = Math.max(0, a),
    u1 = Math.min(b, p.ce ?? 1);
  if (u0 > u1) return -1;
  const f = u => (dx + vx * u) ** 2 + (dz + vz * u) ** 2 - (r0 + vr * u) ** 2;
  let u = -1;
  if (f(u0) <= 0) u = u0;
  else {
    const A = vx * vx + vz * vz - vr * vr,
      B = dx * vx + dz * vz - r0 * vr,
      C = dx * dx + dz * dz - r0 * r0,
      D = B * B - A * C,
      S = Math.abs(A) < 1e-12 ? (B ? [-C / (2 * B)] : []) : D < 0 ? [] : [(-B - Math.sqrt(D)) / A, (-B + Math.sqrt(D)) / A];
    for (const s of S.sort((m, n) => m - n))
      if (s >= u0 && s <= u1) {
        u = s;
        break;
      }
  }
  if (u < 0) return -1;
  return Math.abs(q[1] + q[4] * u - w.y - 0.8) < V ? u : -1;
}
// луч из (x, y, z) вдоль (sx, sz) длиной L с уклоном sl: через сколько метров упрётся в сетку, иначе -1
export function rayNet(x, y, z, sx, sz, L, w, sl = 0) {
  const u = ballNet({ o: [x, y, z], x: x + sx * L, y: y + sl * L, z: z + sz * L }, w, 0.05);
  return u < 0 ? -1 : u * L;
}
