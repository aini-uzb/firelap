// Обычные машины после удара: тяжёлые твёрдые предметы со своим весом, размером и моментом. Их можно бить сколько угодно раз.
// Здесь только физика: кузов (Hull), столкновение двух тел (meet) и обёртки для машины игрока, соперника и кувыркающейся машины.
const G = 9.81,
  cl = (x, a, b) => (x < a ? a : x > b ? b : x);
// cy: высота веса, hb: высота капота (доля высоты), f, r: где начинается и кончается крыша (доли половины длины)
const FORM = {
  S: { cy: 0.5, hb: 0.66, f: 0.16, r: -0.58 },
  M: { cy: 0.5, hb: 0.66, f: 0.2, r: -0.88 },
  R: { cy: 0.5, hb: 0.67, f: 0.2, r: -0.86 },
  K: { cy: 0.48, hb: 0.68, f: 0.16, r: -0.52 },
  T: { cy: 0.62, hb: 0.68, f: 0.2, r: -0.88 },
  P: { cy: 0.66, hb: 0.68, f: 0.12, r: -0.36 },
  V: { cy: 0.84, hb: 0.56, f: 0.5, r: -0.98 },
  B: { cy: 1.05, hb: 0.7, f: 0.97, r: -0.97 },
};
const PTS = {};
// чем кузов касается мира: четыре колеса, низ, пояс и крыша
function points(k, d) {
  if (PTS[k]) return PTS[k];
  const F = { ...(FORM[k] || FORM.S), ...(d.form || {}) },
    y = v => v - F.cy,
    L = [];
  for (const z of [1, -1]) for (const x of [1, -1]) L.push([x * d.hw * 0.84, y(0), z * d.hl * 0.62]);
  for (const z of [1, -1]) for (const x of [1, -1]) L.push([x * d.hw * 0.94, y(0.24), z * d.hl]);
  for (const z of [1, -1]) for (const x of [1, -1]) L.push([x * d.hw, y(d.h * F.hb), z * d.hl * 0.97]);
  for (const z of [F.f, F.r]) for (const x of [1, -1]) L.push([x * d.hw * 0.76, y(d.h), z * d.hl]);
  const E = [8, 9, 10, 11, 12, 14]; // эти точки упираются в стены
  if (d.hl > 4) for (const z of [0.5, 0, -0.5]) for (const x of [1, -1]) (E.push(L.length), L.push([x * d.hw, y(d.h * 0.5), z * d.hl]));
  L.E = E;
  L.cy = F.cy;
  return (PTS[k] = L);
}
export const forget = () => { for (const k in PTS) delete PTS[k]; };

// выпуклая оболочка точек на земле: такой контур машину видит сверху, даже если она лежит на боку
const _o = [];
function outline(xs, zs, n, out) {
  _o.length = 0;
  for (let i = 0; i < n; i++) _o.push(i);
  _o.sort((a, b) => xs[a] - xs[b] || zs[a] - zs[b]);
  const H = [],
    up = (L, i) => {
      while (L.length > 1) {
        const a = L[L.length - 2],
          b = L[L.length - 1];
        if ((xs[b] - xs[a]) * (zs[i] - zs[a]) - (zs[b] - zs[a]) * (xs[i] - xs[a]) > 1e-9) break;
        L.pop();
      }
      L.push(i);
    };
  for (const i of _o) up(H, i);
  const lo = H.length - 1,
    U = [];
  for (let j = _o.length - 1; j >= 0; j--) up(U, _o[j]);
  out.length = 0;
  for (let i = 0; i < lo; i++) out.push(xs[H[i]], zs[H[i]]);
  for (let i = 0; i < U.length - 1; i++) out.push(xs[U[i]], zs[U[i]]);
  return out;
}
const XS = new Float64Array(32),
  ZS = new Float64Array(32);

// W: floor(x, z, над землёй) высота опоры; wall(x, z, r, над землёй) край [nx, nz, насколько зашёл, секция]; ceil(x, z); strike(…) удар в секцию ограды
export class Hull {
  constructor(W, c, D) {
    this.W = W;
    this.D = D;
    this.m = D.m;
    this.P = points(c.k, D);
    this.cy = this.P.cy;
    const X = 2 * D.hw,
      Y = D.h,
      Z = 2 * D.hl,
      h = c.yaw / 2;
    this.I = [12 / (Z * Z + Y * Y), 12 / (Z * Z + X * X), 12 / (X * X + Y * Y)];
    this.p = [c.x, (c.y || 0) + this.cy, c.z];
    this.v = [c.vx || 0, 0, c.vz || 0];
    this.w = [0, 0, 0];
    this.q = [0, Math.sin(h), 0, Math.cos(h)];
    this.R = new Float64Array(9);
    this.ev = [];
    this.g = c.y || 0;
    this.sx = this.sz = this.ox = this.oz = 0;
    this.z = 0; // спит
    this.s = 0;
    this.t = 0;
    this.on = 0; // сколько точек стоит на земле
    this.pin = 0; // прижата к стене
    this.poly = [];
    this.bk = 0.5; // насколько тормозят колёса: водитель жмёт на тормоз, смятое железо трёт шины
    this.rot();
    this.shape();
    this.ground();
  }
  rot() {
    const [x, y, z, w] = this.q,
      R = this.R;
    R[0] = 1 - 2 * (y * y + z * z);
    R[1] = 2 * (x * y - z * w);
    R[2] = 2 * (x * z + y * w);
    R[3] = 2 * (x * y + z * w);
    R[4] = 1 - 2 * (x * x + z * z);
    R[5] = 2 * (y * z - x * w);
    R[6] = 2 * (x * z - y * w);
    R[7] = 2 * (y * z + x * w);
    R[8] = 1 - 2 * (x * x + y * y);
  }
  get yaw() {
    return Math.atan2(this.R[2], this.R[8]);
  }
  // контур сверху и высота от низа до верха
  shape() {
    const { R, P, p } = this;
    let a = 1e9,
      b = -1e9,
      n = 0;
    for (let i = 4; i < P.length; i++) {
      const o = P[i],
        y = p[1] + R[3] * o[0] + R[4] * o[1] + R[5] * o[2];
      XS[n] = p[0] + R[0] * o[0] + R[1] * o[1] + R[2] * o[2];
      ZS[n++] = p[2] + R[6] * o[0] + R[7] * o[1] + R[8] * o[2];
      if (y < a) a = y;
      if (y > b) b = y;
    }
    this.lo = a - 0.2;
    this.hi = b;
    outline(XS, ZS, n, this.poly);
  }
  // земля под машиной: раз в кадр, между кадрами это плоскость
  ground() {
    const { W, p } = this,
      up = p[1] - this.g,
      f = (x, z) => W.floor(x, z, up),
      x = p[0],
      z = p[2],
      e = 1.1;
    this.ox = x;
    this.oz = z;
    this.g0 = this.g = f(x, z);
    this.sx = cl((f(x + e, z) - f(x - e, z)) / (2 * e), -0.6, 0.6);
    this.sz = cl((f(x, z + e) - f(x, z - e)) / (2 * e), -0.6, 0.6);
    this.nl = 1 / Math.hypot(this.sx, 1, this.sz);
  }
  wake() {
    if (this.z) {
      this.z = 0;
      this.ground();
    }
    this.s = 0;
    this.t = 0;
  }
  // во сколько раз точка r легче, чем вся машина, в сторону n
  ease(rx, ry, rz, nx, ny, nz) {
    const R = this.R,
      I = this.I,
      a = ry * nz - rz * ny,
      b = rz * nx - rx * nz,
      c = rx * ny - ry * nx,
      u = R[0] * a + R[3] * b + R[6] * c,
      v = R[1] * a + R[4] * b + R[7] * c,
      w = R[2] * a + R[5] * b + R[8] * c;
    return (1 + u * u * I[0] + v * v * I[1] + w * w * I[2]) / this.m;
  }
  // толчок J (вес на скорость) в точке r от середины веса
  imp(rx, ry, rz, x, y, z) {
    const R = this.R,
      I = this.I,
      m = 1 / this.m,
      v = this.v,
      w = this.w;
    v[0] += x * m;
    v[1] += y * m;
    v[2] += z * m;
    const a = (ry * z - rz * y) * m,
      b = (rz * x - rx * z) * m,
      c = (rx * y - ry * x) * m,
      u = (R[0] * a + R[3] * b + R[6] * c) * I[0],
      s = (R[1] * a + R[4] * b + R[7] * c) * I[1],
      t = (R[2] * a + R[5] * b + R[8] * c) * I[2];
    w[0] += R[0] * u + R[1] * s + R[2] * t;
    w[1] += R[3] * u + R[4] * s + R[5] * t;
    w[2] += R[6] * u + R[7] * s + R[8] * t;
  }
  vx(rz, ry) {
    return this.v[0] + this.w[1] * rz - this.w[2] * ry;
  }
  vz(rx, ry) {
    return this.v[2] + this.w[0] * ry - this.w[1] * rx;
  }
  shift(x, z) {
    this.p[0] += x;
    this.p[2] += z;
    const L = this.poly;
    for (let i = 0; i < L.length; i += 2) ((L[i] += x), (L[i + 1] += z));
  }
  // касание с неподвижным. wheel: колесо катится вперёд легче, чем едет боком
  touch(rx, ry, rz, nx, ny, nz, e, mu, wheel) {
    const v = this.v,
      w = this.w,
      m = this.m,
      ax = v[0] + w[1] * rz - w[2] * ry,
      ay = v[1] + w[2] * rx - w[0] * rz,
      az = v[2] + w[0] * ry - w[1] * rx,
      vn = ax * nx + ay * ny + az * nz;
    if (vn >= 0) return 0;
    const j = (-(vn < -1.6 ? 1 + e : 1) * vn) / this.ease(rx, ry, rz, nx, ny, nz);
    this.imp(rx, ry, rz, nx * j, ny * j, nz * j);
    let tx = ax - vn * nx,
      ty = ay - vn * ny,
      tz = az - vn * nz;
    if (wheel) {
      const R = this.R,
        q = R[2] * nx + R[5] * ny + R[8] * nz;
      let fx = R[2] - q * nx,
        fy = R[5] - q * ny,
        fz = R[8] - q * nz;
      const l = 1 / (Math.hypot(fx, fy, fz) || 1);
      fx *= l;
      fy *= l;
      fz *= l;
      const f = tx * fx + ty * fy + tz * fz,
        J = Math.min(Math.abs(f) / this.ease(rx, ry, rz, fx, fy, fz), this.bk * j) * -Math.sign(f);
      this.imp(rx, ry, rz, fx * J, fy * J, fz * J);
      tx -= f * fx;
      ty -= f * fy;
      tz -= f * fz;
    }
    const l = Math.hypot(tx, ty, tz);
    if (l > 1e-3) {
      tx /= l;
      ty /= l;
      tz /= l;
      const J = -Math.min(l / this.ease(rx, ry, rz, tx, ty, tz), mu * j);
      this.imp(rx, ry, rz, tx * J, ty * J, tz * J);
    }
    return -vn;
  }
  // один шаг, не длиннее 1/200 с
  step(dt, wall) {
    if (this.z) return;
    const { p, v, w, P, R } = this;
    this.t += dt;
    v[1] -= G * dt;
    p[0] += v[0] * dt;
    p[1] += v[1] * dt;
    p[2] += v[2] * dt;
    {
      const [x, y, z, c] = this.q,
        a = w[0] * dt * 0.5,
        b = w[1] * dt * 0.5,
        d = w[2] * dt * 0.5,
        X = x + a * c + b * z - d * y,
        Y = y + b * c + d * x - a * z,
        Z = z + d * c + a * y - b * x,
        W = c - a * x - b * y - d * z,
        l = 1 / Math.hypot(X, Y, Z, W),
        q = this.q;
      q[0] = X * l;
      q[1] = Y * l;
      q[2] = Z * l;
      q[3] = W * l;
    }
    this.rot();
    const g = (this.g = this.g0 + this.sx * (p[0] - this.ox) + this.sz * (p[2] - this.oz)),
      nx = -this.sx * this.nl,
      ny = this.nl,
      nz = -this.sz * this.nl,
      up = R[4];
    let on = 0,
      mp = 0;
    if (p[1] - g < this.D.hl + 1)
      for (let i = 0; i < P.length; i++) {
        const o = P[i],
          ry = R[3] * o[0] + R[4] * o[1] + R[5] * o[2],
          rx = R[0] * o[0] + R[1] * o[1] + R[2] * o[2],
          rz = R[6] * o[0] + R[7] * o[1] + R[8] * o[2],
          pen = g + this.sx * rx + this.sz * rz - p[1] - ry;
        if (pen <= 0) continue;
        on++;
        if (pen > mp) mp = pen;
        const h = i < 4 && up > 0.35 ? this.touch(rx, ry, rz, nx, ny, nz, 0.12, 0.85, 1) : this.touch(rx, ry, rz, nx, ny, nz, 0.2, 0.46, 0);
        if (h > 2.4 && this.ev.length < 3) this.ev.push([p[0] + rx, g + 0.05, p[2] + rz, h, 0]);
      }
    p[1] += Math.min(mp, 0.6) * 0.3;
    this.on = on;
    if (wall) this.walls(g);
    let k = 1 - dt * (on ? 1.4 : 0.06);
    w[0] *= k;
    w[1] *= k;
    w[2] *= k;
    if (on > 2) {
      k = 1 - dt * 0.35;
      v[0] *= k;
      v[2] *= k;
    }
    // на носу или корме машина не стоит столбом: тяжесть валит её дальше
    if (on) {
      const f = R[5],
        a = Math.abs(f);
      if (a > 0.72 && Math.hypot(w[0], w[1], w[2]) < 3.2) {
        const s = Math.sign(f),
          hx = -R[8] * s,
          hz = R[2] * s,
          l = Math.hypot(hx, hz),
          q = (dt * 9 * a) / (l || 1);
        if (l > 1e-3) {
          w[0] -= hx * q;
          w[2] -= hz * q;
        } else w[0] += dt * 9;
      }
    }
    const W = Math.hypot(w[0], w[1], w[2]);
    if (W > 9) {
      w[0] *= 9 / W;
      w[1] *= 9 / W;
      w[2] *= 9 / W;
    }
    if (this.pin > 0) this.pin -= dt;
    const E = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] + W * W * 1.4;
    this.s = on && E < 0.06 ? this.s + dt : Math.max(0, this.s - dt * 2);
    if (this.s > 0.4 || (this.t > 14 && on > 2 && E < 0.6)) {
      this.z = 1;
      v[0] = v[1] = v[2] = w[0] = w[1] = w[2] = 0;
      this.shape();
    }
  }
  walls(g) {
    const { p, P, R, W } = this;
    for (const i of P.E) {
      const o = P[i],
        rx = R[0] * o[0] + R[1] * o[1] + R[2] * o[2],
        ry = R[3] * o[0] + R[4] * o[1] + R[5] * o[2],
        rz = R[6] * o[0] + R[7] * o[1] + R[8] * o[2],
        e = W.wall(p[0] + rx, p[2] + rz, 0.05, Math.max(0, p[1] + ry - g));
      if (!e) continue;
      const k = Math.min(e[2], 1.2) * 0.6;
      p[0] += e[0] * k;
      p[2] += e[1] * k;
      this.pin = 0.15;
      const h = this.touch(rx, ry, rz, e[0], 0, e[1], 0.18, 0.32, 0);
      if (h > 2.4) {
        if (this.ev.length < 4) this.ev.push([p[0] + rx, p[1] + ry, p[2] + rz, h, 1]);
        if (h > 5 && e[3]) W.strike({ x: p[0] + rx, z: p[2] + rz, vx: this.v[0], vz: this.v[2] }, e[3], h * Math.min(1.3, Math.sqrt(this.m)), -e[0], -e[1]);
      }
    }
    const c = W.ceil?.(p[0], p[2]);
    if (c && p[1] - g > c + 0.6) {
      p[1] = g + c + 0.6;
      if (this.v[1] > 0) this.v[1] *= -0.3;
    }
  }
}

// ---------- прочие участники: у всех одинаковые ease, imp, vx, vz, shift, poly, lo, hi, m
const BOX = [
  [0.72, 2.3],
  [1, 1.95],
  [1, -2],
  [0.76, -2.26],
];
function boxPoly(L, x, z, yaw, w, f, r) {
  const s = Math.sin(yaw),
    k = Math.cos(yaw);
  L.length = 0;
  for (const [a, g] of [[1, 0], [-1, 1]])
    for (let i = 0; i < 4; i++) {
      const b = BOX[g ? 3 - i : i],
        u = a * b[0] * w,
        v = b[1] > 0 ? (b[1] / 2.3) * f : (b[1] / 2.26) * r;
      L.push(x + k * u + s * v, z - s * u + k * v);
    }
  // против часовой или по ней: проверка направлений общая, порядок не важен
  return L;
}
// машина игрока или соперника: едет по земле, крутится только вокруг себя
export class Flat {
  constructor() {
    this.poly = [];
    this.p = [0, 0, 0];
    this.sx = this.sz = 0;
  }
  // soft: насколько легко её закрутить ударом
  set(c, x, z, y, m, soft = 1) {
    this.c = c;
    this.m = m;
    this.p[0] = x;
    this.p[1] = y + 0.45;
    this.p[2] = z;
    this.lo = y;
    this.hi = y + 1.18;
    this.i = 0.48 * soft; // обратный момент на единицу веса
    this.ux = c.vx || 0;
    this.uz = c.vz || 0;
    this.ur = c.r || 0;
    this.r0 = this.ur;
    boxPoly(this.poly, x, z, c.yaw, Math.min(1.12, c.hw || 1.02), Math.abs(c.fL || 2.36), Math.abs(c.rL || 2.26));
    return this;
  }
  ease(rx, ry, rz, nx, ny, nz) {
    const t = rz * nx - rx * nz;
    return (1 + t * t * this.i) / this.m;
  }
  imp(rx, ry, rz, x, y, z) {
    this.ux += x / this.m;
    this.uz += z / this.m;
    this.ur = cl(this.ur + ((rz * x - rx * z) * this.i) / this.m, this.r0 - 1.5, this.r0 + 1.5);
  }
  vx(rz) {
    return this.ux + this.ur * rz;
  }
  vz(rx) {
    return this.uz - this.ur * rx;
  }
  shift(x, z) {
    this.p[0] += x;
    this.p[2] += z;
    this.sx += x;
    this.sz += z;
    const L = this.poly;
    for (let i = 0; i < L.length; i += 2) ((L[i] += x), (L[i + 1] += z));
  }
}
// кувыркающаяся машина гонщика (Tumble из sim.js)
export class Roll {
  constructor() {
    this.poly = [];
  }
  set(b, m) {
    this.b = b;
    this.m = m;
    this.p = b.p;
    const [x, y, z, w] = b.q,
      X = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
      Y = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
      Z = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
    let n = 0,
      a = 1e9,
      c = -1e9;
    for (const i of [-1, 1])
      for (const j of [-0.42, 0.55])
        for (const k of [-2.2, 2.2]) {
          const h = b.p[1] + X[1] * i + Y[1] * j + Z[1] * k;
          XS[n] = b.p[0] + X[0] * i + Y[0] * j + Z[0] * k;
          ZS[n++] = b.p[2] + X[2] * i + Y[2] * j + Z[2] * k;
          a = Math.min(a, h);
          c = Math.max(c, h);
        }
    this.lo = a;
    this.hi = c;
    outline(XS, ZS, n, this.poly);
    return this;
  }
  ease(rx, ry, rz, nx, ny, nz) {
    const n = [ry * nz - rz * ny, rz * nx - rx * nz, rx * ny - ry * nx],
      a = this.b.inv(n);
    return (1 + a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / this.m;
  }
  imp(rx, ry, rz, x, y, z) {
    const { v, w } = this.b,
      m = 1 / this.m;
    v[0] += x * m;
    v[1] += y * m;
    v[2] += z * m;
    const a = this.b.inv([(ry * z - rz * y) * m, (rz * x - rx * z) * m, (rx * y - ry * x) * m]);
    for (let i = 0; i < 3; i++) w[i] += a[i];
  }
  vx(rz, ry) {
    return this.b.v[0] + this.b.w[1] * rz - this.b.w[2] * ry;
  }
  vz(rx, ry) {
    return this.b.v[2] + this.b.w[0] * ry - this.b.w[1] * rx;
  }
  shift(x, z) {
    this.b.p[0] += x;
    this.b.p[2] += z;
  }
}

// два выпуклых контура: насколько зашли друг в друга и куда расталкивать. O.nx, O.nz смотрит от B к A
const O = { d: 0, nx: 0, nz: 0, x: 0, z: 0 };
function side(L, A, B, flip) {
  for (let i = 0, n = L.length; i < n; i += 2) {
    const j = (i + 2) % n,
      ex = L[j] - L[i],
      ez = L[j + 1] - L[i + 1],
      l = Math.hypot(ex, ez);
    if (l < 1e-3) continue;
    const nx = ez / l,
      nz = -ex / l;
    let a0 = 1e18,
      a1 = -1e18,
      b0 = 1e18,
      b1 = -1e18;
    for (let k = 0; k < A.length; k += 2) {
      const t = A[k] * nx + A[k + 1] * nz;
      if (t < a0) a0 = t;
      if (t > a1) a1 = t;
    }
    for (let k = 0; k < B.length; k += 2) {
      const t = B[k] * nx + B[k + 1] * nz;
      if (t < b0) b0 = t;
      if (t > b1) b1 = t;
    }
    const p = b1 - a0, // A стоит дальше по n
      q = a1 - b0;
    if (p <= 0 || q <= 0) return false;
    if (p < q ? p < O.d : q < O.d) {
      const s = p < q ? 1 : -1;
      O.d = Math.min(p, q);
      O.nx = nx * s;
      O.nz = nz * s;
    }
  }
  return true;
}
const inside = (L, x, z) => {
  let s = 0;
  for (let i = 0, n = L.length; i < n; i += 2) {
    const j = (i + 2) % n,
      c = (L[j] - L[i]) * (z - L[i + 1]) - (L[j + 1] - L[i + 1]) * (x - L[i]);
    if (Math.abs(c) < 1e-6) continue;
    if (!s) s = Math.sign(c);
    else if (Math.sign(c) != s) return false;
  }
  return true;
};
export function overlap(A, B) {
  O.d = 1e18;
  if (!side(A, A, B) || !side(B, A, B)) return null;
  let n = 0,
    x = 0,
    z = 0;
  for (let k = 0; k < A.length; k += 2) if (inside(B, A[k], A[k + 1])) ((x += A[k]), (z += A[k + 1]), n++);
  for (let k = 0; k < B.length; k += 2) if (inside(A, B[k], B[k + 1])) ((x += B[k]), (z += B[k + 1]), n++);
  if (!n) {
    // крест-накрест: берём середину между самыми дальними точками
    let a = 1e18,
      b = -1e18,
      i = 0,
      j = 0;
    for (let k = 0; k < A.length; k += 2) {
      const t = A[k] * O.nx + A[k + 1] * O.nz;
      if (t < a) ((a = t), (i = k));
    }
    for (let k = 0; k < B.length; k += 2) {
      const t = B[k] * O.nx + B[k + 1] * O.nz;
      if (t > b) ((b = t), (j = k));
    }
    x = A[i] + B[j];
    z = A[i + 1] + B[j + 1];
    n = 2;
  }
  O.x = x / n;
  O.z = z / n;
  return O;
}
// удар двух тел. share: какую долю расталкивания берёт на себя A. Возвращает скорость сближения или -1, если не касаются
export function meet(A, B, share, lift = 0) {
  if (A.lo > B.hi - 0.08 || B.lo > A.hi - 0.08) return -1;
  const o = overlap(A.poly, B.poly);
  if (!o) return -1;
  const { nx, nz, d } = o,
    y = (Math.max(A.lo, B.lo) + Math.min(A.hi, B.hi)) / 2,
    ax = o.x - A.p[0],
    ay = cl(y - A.p[1], -0.25, 0.3),
    az = o.z - A.p[2],
    bx = o.x - B.p[0],
    by = cl(y - B.p[1], -0.5, 0.5),
    bz = o.z - B.p[2],
    vx = A.vx(az, ay) - B.vx(bz, by),
    vz = A.vz(ax, ay) - B.vz(bx, by),
    rv = -(vx * nx + vz * nz),
    k = Math.min(d, 1.5) * 0.85;
  A.shift(nx * k * share, nz * k * share);
  B.shift(-nx * k * (1 - share), -nz * k * (1 - share));
  if (rv > 0) {
    const J = ((rv > 3 ? 1.14 : 1) * rv) / (A.ease(ax, ay, az, nx, 0, nz) + B.ease(bx, by, bz, nx, 0, nz)),
      tx = -nz,
      tz = nx,
      vt = vx * tx + vz * tz,
      Jt = cl(-vt / (A.ease(ax, ay, az, tx, 0, tz) + B.ease(bx, by, bz, tx, 0, tz)), -0.28 * J, 0.28 * J),
      up = J * cl((rv - 8) * 0.006, 0, lift);
    A.imp(ax, ay, az, nx * J + tx * Jt, 0, nz * J + tz * Jt);
    B.imp(bx, by - 0.12, bz, -nx * J - tx * Jt, up, -nz * J - tz * Jt);
  }
  O.rv = rv;
  O.y = y;
  return Math.max(0, rv);
}
export const contact = O;
