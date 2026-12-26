// Мелкие детали квартала одной сеткой: карнизы, балконы, вывески, крыши. Всё, что стоит в одном квадрате 130 м, рисуется одним вызовом.
// Две сетки на квадрат: крупное видно издалека, мелкое только вблизи. Точка занимает 24 байта: место, наклон, цвет с видом поверхности, место на картинке улицы.
import * as T from 'three';
import { U, fx, RICH } from './gfx.js';
import { LW, wallU } from './tex.js';
import { CLADR } from './facade.js';
import { BUMP } from './surf.js';
import { SM } from './street_map.js';
// вид поверхности, лежит в четвёртом байте цвета
export const K = {
  MAT: 0, // штукатурка, бетон, дерево
  MET: 1, // железо
  PNT: 2, // крашеное железо
  GLS: 3, // стекло
  LMP: 4, // лампа: светится ночью
  NEO: 5, // неон: светится всегда, ночью сильнее
  PIC: 6, // картинка улицы, ночью светится по своей маске
  TIL: 7, // черепица
  LEAF: 8, // листва
  CLO: 9, // ткань
  ROOF: 10, // кровля: рулон и гравий
  WIN: 11, // светящееся окно вдали
  PALM: 12, // лист пальмы
  LAN: 13, // бумажный фонарик
  ROCK: 14, // камень, сверху мох
  BUSH: 15, // плотная зелень: грядки, стриженые кусты
};
// из чего сделано то, что красится как MAT: дробная часть вида. Видна только у настоящих поверхностей (tex.js)
K.WOOD = 1 / 16; // доски
K.BRK = 2 / 16; // кирпич
K.CON = 3 / 16; // бетон с опалубкой
K.STN = 4 / 16; // тёсаный камень
K.SLT = 7 + 1 / 16; // сланцевая черепица, обычная TIL глиняная
// железо, сквозь которое видно: рисунок прутьев считает шейдер, поэтому решётка это одна плоскость. Только у настоящих поверхностей (RICH)
K.BAR = 1 + 1 / 16; // прутья стоймя
K.ORN = 1 + 2 / 16; // чугунное литьё: прутья, кольца, завитки
K.HOR = 1 + 3 / 16; // трубы вдоль
K.PERF = 1 + 4 / 16; // лист в дырочку
K.NET = 1 + 5 / 16; // сетка-рабица
K.GLC = 3 + 1 / 16; // стекло жилого окна: за ним тёмная комната и штора
K.XBR = 1 + 6 / 16; // косая решётка
K.INK = 6 + 1 / 16; // надпись краской по железу: картинка улицы, но доска ночью сама не светится
K.WIRE = 1 + 7 / 16; // провод: лента, которую шейдер поворачивает к камере и держит не тоньше точки кадра, вдали она тает, а не рябит
const S16 = 65535;
class Buf {
  constructor(road) {
    this.S = road ? new Uint16Array(512 * 4) : null; // место у дороги: метр, отступ, куда она идёт, высота над землёй (0: фонарей нет)
    this.n = 0;
    this.q = 0;
    this.c = 512;
    this.P = new Float32Array(this.c * 3);
    this.N = new Int8Array(this.c * 4);
    this.C = new Uint8Array(this.c * 4);
    this.V = new Uint16Array(this.c * 2);
    this.I = [];
  }
  need(k) {
    if (this.n + k <= this.c) return;
    while (this.c < this.n + k) this.c *= 2;
    for (const [f, w] of [
      ['P', 3],
      ['N', 4],
      ['C', 4],
      ['V', 2],
      ...(this.S ? [['S', 4]] : []),
    ]) {
      const a = new this[f].constructor(this.c * w);
      a.set(this[f]);
      this[f] = a;
    }
  }
}
const cols = new Map(),
  C0 = new T.Color();
const rgb = h => {
  let c = cols.get(h);
  if (!c) {
    C0.set(h);
    c = [C0.r, C0.g, C0.b].map(v => Math.round(Math.sqrt(v) * 255)); // корень из яркости: тёмные цвета не теряют оттенок
    cols.set(h, c);
  }
  return c;
};
// кусок картинки улицы по точкам: там, где готового имени нет
export const part = (x, y, w, h) => [x / 2048, 1 - (y + h) / 2048, (x + w) / 2048, 1 - y / 2048].map(v => Math.round(v * S16));
const uvs = new Map();
const pic = k => {
  let r = uvs.get(k);
  if (!r) {
    const [x, y, w, h] = SM[k],
      e = 1.5;
    r = [(x + e) / 2048, 1 - (y + h - e) / 2048, (x + w - e) / 2048, 1 - (y + e) / 2048].map(v => Math.round(v * S16));
    uvs.set(k, r);
  }
  return r;
};
export class Block {
  constructor(size = 130, onRoad = null) {
    this.size = size;
    this.onRoad = onRoad;
    this.M = new Map();
    this.set(0, 0, 0, 0);
    this.tris = 0;
  }
  // место: точка на земле и поворот; дальше всё в осях дома: x вдоль стены, y вверх, z наружу
  set(x, y, z, ry, key) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.s = Math.sin(ry);
    this.c = Math.cos(ry);
    this.k = key || Math.floor(x / this.size) + ',' + Math.floor(z / this.size);
    // где это место у дороги: по нему шейдер считает свет фонарей (LAMPB). onRoad даёт город в полном режиме
    if (this.onRoad) {
      const l = (x || z) && this.onRoad(x, z); // (0, 0): точки уже в мировых осях, у такой сетки своего места нет
      this.rd = l && Math.abs(l.d) < 70 ? [l.s, l.d, l.tx, l.tz, (Math.round((Math.atan2(l.tx, l.tz) / 6.283185 + 1) * 65535) % 65535)] : null;
    }
    this.lod(0);
    return this;
  }
  lod(l) {
    const k = this.k + ':' + l;
    this.b = this.M.get(k);
    if (!this.b) this.M.set(k, (this.b = new Buf(!!this.onRoad)));
    return this;
  }
  _v(b, x, y, z, nx, ny, nz, c, m, u, v) {
    const n = b.n++,
      { s, c: k } = this;
    b.P[n * 3] = this.x + k * x + s * z;
    b.P[n * 3 + 1] = this.y + y;
    b.P[n * 3 + 2] = this.z - s * x + k * z;
    b.N[n * 4] = (k * nx + s * nz) * 127;
    b.N[n * 4 + 1] = ny * 127;
    b.N[n * 4 + 2] = (-s * nx + k * nz) * 127;
    b.C[n * 4] = c[0];
    b.C[n * 4 + 1] = c[1];
    b.C[n * 4 + 2] = c[2];
    b.C[n * 4 + 3] = m * 16 + 8;
    b.V[n * 2] = u;
    b.V[n * 2 + 1] = v;
    const r = this.rd;
    if (b.S && r) {
      const X = k * x + s * z,
        Z = k * z - s * x;
      b.S[n * 4] = Math.max(0, r[0] + X * r[2] + Z * r[3]) * 4;
      b.S[n * 4 + 1] = Math.max(0, Math.min(160, r[1] + X * r[3] - Z * r[2] + 80)) * 400;
      b.S[n * 4 + 2] = r[4];
      b.S[n * 4 + 3] = 1 + Math.max(0, Math.min(600, y + 4)) * 100;
    }
  }
  // четырёхугольник против часовой стрелки: a, b, c, d по три числа; p: картинка
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, col, m = 0, p = null, flip = 0) {
    const b = this.b;
    b.need(4);
    const ux = bx - ax,
      uy = by - ay,
      uz = bz - az;
    let nx = uy * (dz - az) - uz * (dy - ay),
      ny = uz * (dx - ax) - ux * (dz - az),
      nz = ux * (dy - ay) - uy * (dx - ax);
    if (nx * nx + ny * ny + nz * nz < 1e-12) {
      // две соседние точки совпали (это треугольник): наклон берём по диагоналям, иначе он нулевой и грань горит белым
      const [px, py, pz, qx, qy, qz] = [cx - ax, cy - ay, cz - az, dx - bx, dy - by, dz - bz];
      nx = py * qz - pz * qy;
      ny = pz * qx - px * qz;
      nz = px * qy - py * qx;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const c = rgb(col),
      r = p ? (typeof p == 'string' ? pic(p) : p) : [0, 0, S16, S16],
      u0 = flip ? r[2] : r[0],
      u1 = flip ? r[0] : r[2],
      o = b.n;
    this._v(b, ax, ay, az, nx, ny, nz, c, m, u0, r[1]);
    this._v(b, bx, by, bz, nx, ny, nz, c, m, u1, r[1]);
    this._v(b, cx, cy, cz, nx, ny, nz, c, m, u1, r[3]);
    this._v(b, dx, dy, dz, nx, ny, nz, c, m, u0, r[3]);
    b.I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    return this;
  }
  // коробка по краям; f: какие стороны рисовать, 1 +x, 2 -x, 4 +y, 8 -y, 16 +z, 32 -z
  box(x0, x1, y0, y1, z0, z1, col, m = 0, f = 63) {
    if (f & 16) this.quad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, col, m);
    if (f & 32) this.quad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, col, m);
    if (f & 1) this.quad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, col, m);
    if (f & 2) this.quad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, col, m);
    if (f & 4) this.quad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, col, m);
    if (f & 8) this.quad(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, col, m);
    return this;
  }
  // стоячий круглый столб: снизу r0, сверху r1
  cyl(x, z, y0, y1, r0, r1, n, col, m = 0, cap = 1) {
    const b = this.b,
      c = rgb(col);
    b.need(n * 2 + 2 + (cap ? n + 1 : 0));
    const o = b.n,
      sl = (r0 - r1) / (y1 - y0 || 1),
      l = Math.hypot(1, sl);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.28318,
        q = Math.cos(a),
        w = Math.sin(a);
      this._v(b, x + q * r0, y0, z + w * r0, q / l, sl / l, w / l, c, m, 0, 0);
      this._v(b, x + q * r1, y1, z + w * r1, q / l, sl / l, w / l, c, m, 0, S16);
      if (i) {
        const j = o + i * 2;
        b.I.push(j - 2, j - 1, j, j, j - 1, j + 1);
      }
    }
    if (cap && r1 > 0.02) {
      const e = b.n;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28318;
        this._v(b, x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1, 0, 1, 0, c, m, 0, 0);
        if (i > 1) b.I.push(e, e + i, e + i - 1);
      }
    }
    return this;
  }
  // провод или тонкий прут от точки до точки, w толщина. Без полного режима обычный брус
  wire(x0, y0, z0, x1, y1, z1, w, col, m = 1) {
    if (!RICH) return this.bar(x0, y0, z0, x1, y1, z1, w, col, m);
    const b = this.b,
      c = rgb(col),
      l = Math.hypot(x1 - x0, y1 - y0, z1 - z0) || 1,
      n = [(x1 - x0) / l, (y1 - y0) / l, (z1 - z0) / l];
    b.need(4);
    const o = b.n,
      v = Math.round(w * S16);
    this._v(b, x0, y0, z0, ...n, c, K.WIRE, S16, v);
    this._v(b, x1, y1, z1, ...n, c, K.WIRE, S16, v);
    this._v(b, x1, y1, z1, ...n, c, K.WIRE, 0, v);
    this._v(b, x0, y0, z0, ...n, c, K.WIRE, 0, v);
    b.I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    return this;
  }
  // брус от точки до точки
  bar(x0, y0, z0, x1, y1, z1, w, col, m = 1, h = w) {
    let dx = x1 - x0,
      dy = y1 - y0,
      dz = z1 - z0;
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l;
    dy /= l;
    dz /= l;
    // поперёк: в сторону и вверх
    let ax = dz,
      ay = 0,
      az = -dx,
      q = Math.hypot(ax, az);
    if (q < 1e-3) {
      ax = 1;
      az = 0;
      q = 1;
    }
    ax /= q;
    az /= q;
    const bx = dy * az - dz * ay,
      by = dz * ax - dx * az,
      bz = dx * ay - dy * ax,
      a = w / 2,
      e = h / 2,
      p = [
        [-a, -e],
        [a, -e],
        [a, e],
        [-a, e],
      ].map(([i, j]) => [ax * i + bx * j, ay * i + by * j, az * i + bz * j]);
    for (let i = 0; i < 4; i++) {
      const A = p[i],
        B = p[(i + 1) % 4];
      this.quad(x0 + B[0], y0 + B[1], z0 + B[2], x1 + B[0], y1 + B[1], z1 + B[2], x1 + A[0], y1 + A[1], z1 + A[2], x0 + A[0], y0 + A[1], z0 + A[2], col, m);
    }
    return this;
  }
  // своя сетка: точки, тройки, цвет; наклон сглажен по соседям; abs: точки уже в мировых осях
  mesh(P, I, col, m = 0, abs = 0) {
    const b = this.b,
      c = rgb(col),
      N = P.map(() => [0, 0, 0]);
    b.need(P.length);
    for (let i = 0; i < I.length; i += 3) {
      const [A, B, C] = [P[I[i]], P[I[i + 1]], P[I[i + 2]]],
        ux = B[0] - A[0],
        uy = B[1] - A[1],
        uz = B[2] - A[2],
        vx = C[0] - A[0],
        vy = C[1] - A[1],
        vz = C[2] - A[2],
        n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) N[I[i + k]][q] += n[q];
    }
    const o = b.n;
    P.forEach((p, i) => {
      const n = N[i],
        l = Math.hypot(...n) || 1;
      this._v(b, p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, c, m, 0, 0);
    });
    for (const i of I) b.I.push(o + i);
    return this;
  }
  // лежачий цилиндр вдоль z
  cylZ(x, y, z0, z1, r, n, col, m = 0) {
    const b = this.b,
      c = rgb(col);
    b.need(n * 4 + 4);
    const o = b.n;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.28318,
        q = Math.cos(a),
        w = Math.sin(a);
      this._v(b, x + q * r, y + w * r, z0, q, w, 0, c, m, 0, 0);
      this._v(b, x + q * r, y + w * r, z1, q, w, 0, c, m, 0, S16);
      if (i) {
        const j = o + i * 2;
        b.I.push(j - 2, j, j - 1, j, j + 1, j - 1);
      }
    }
    for (const [z, s] of [
      [z0, -1],
      [z1, 1],
    ]) {
      const e = b.n;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28318;
        this._v(b, x + Math.cos(a) * r, y + Math.sin(a) * r, z, 0, 0, s, [30, 30, 32], m, 0, 0);
        if (i > 1) s > 0 ? b.I.push(e, e + i - 1, e + i) : b.I.push(e, e + i, e + i - 1);
      }
    }
    return this;
  }
  // кусок пальмового листа от p до e, полуширина в начале и в конце; v0, v1: доля длины. Рисуется с обеих сторон
  ribbon(p, e, ax, az, bx, bz, col, v0, v1) {
    const r = [0, Math.round(v0 * S16), S16, Math.round(v1 * S16)],
      dr = 0.12;
    this.quad(p[0] - ax, p[1] - dr, p[2] - az, p[0] + ax, p[1] - dr, p[2] + az, e[0] + bx, e[1] - dr, e[2] + bz, e[0] - bx, e[1] - dr, e[2] - bz, col, K.PALM, r);
    this.quad(p[0] + ax, p[1] - dr, p[2] + az, p[0] - ax, p[1] - dr, p[2] - az, e[0] - bx, e[1] - dr, e[2] - bz, e[0] + bx, e[1] - dr, e[2] + bz, col, K.PALM, r);
  }
  // куст или крона горшка: несколько скрещенных пластин с листвой
  leaf(x, y, z, r, h, col = 0x3f6b2c, n = 3, ph = 0) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI + ph,
        c = Math.cos(a) * r,
        s = Math.sin(a) * r;
      this.quad(x - c, y, z - s, x + c, y, z + s, x + c * 0.8, y + h, z + s * 0.8, x - c * 0.8, y + h, z - s * 0.8, col, K.LEAF);
      this.quad(x + c, y, z + s, x - c, y, z - s, x - c * 0.8, y + h, z - s * 0.8, x + c * 0.8, y + h, z + s * 0.8, col, K.LEAF);
    }
    return this;
  }
  // слои (lod): 0 крупное с тенью, 1 мелочь вблизи, 2 решётки без тени, 3 крыши и шпили дальнего города: видны всегда
  // cells: сюда попадает [кусок, x, z, дальность, 0]; город по ним прячет далёкое, меняя visible
  finish(add, cells, mat, far = [520, 140, 300, 1e5]) {
    const L = [[], [], [], []];
    for (const [k, b] of this.M) if (b.n) L[+k.slice(k.lastIndexOf(':') + 1)].push(b);
    this.M.clear();
    this.meshes = 0;
    L.forEach((P, l) => {
      if (!P.length) return;
      const one = (P, wide) => {
        // несколько кусков в одной сетке: номера точек сдвигаются
        const n = P.reduce((a, b) => a + b.n, 0),
          q = P.reduce((a, b) => a + b.I.length, 0),
          S = P[0].S && new Uint16Array(n * 4),
          A = [new Float32Array(n * 3), new Int8Array(n * 4), new Uint8Array(n * 4), new Uint16Array(n * 2)],
          I = wide || n > 65535 ? new Uint32Array(q) : new Uint16Array(q),
          R = [];
        let v = 0,
          i = 0;
        for (const b of P) {
          ['P', 'N', 'C', 'V'].forEach((f, k) => A[k].set(b[f].subarray(0, b.n * [3, 4, 4, 2][k]), v * [3, 4, 4, 2][k]));
          if (S) S.set(b.S.subarray(0, b.n * 4), v * 4);
          const s = i,
            J = b.I;
          for (let k = 0; k < J.length; k++) I[i++] = J[k] + v;
          const x = new T.Box3().setFromArray(b.P.subarray(0, b.n * 3)),
            c = new T.Sphere();
          x.getBoundingSphere(c);
          R.push({ visible: true, s: s * I.BYTES_PER_ELEMENT, c: J.length, b: c });
          v += b.n;
        }
        const g = new T.BufferGeometry();
        ['position', 'normal', 'color', 'uv'].forEach((k, j) => g.setAttribute(k, new T.BufferAttribute(A[j], [3, 4, 4, 2][j], j > 0)));
        if (S) g.setAttribute('aSd', new T.BufferAttribute(S, 4));
        g.setIndex(new T.BufferAttribute(I, 1));
        this.tris += q / 3;
        this.meshes++;
        const o = new T.Mesh(g, mat);
        if (P.length == 1) g.boundingSphere = R[0].b;
        else g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
        add(o, l == 0 || l == 3, 1);
        o.userData.lod = l; // какой это слой: для замеров check/envab.js
        o.layers.set(2);
        return [o, R];
      };
      const put = (o, b) => cells.push([o, b.center.x, b.center.z, far[l] + b.radius * 0.5, 0]);
      if (!many()) return P.forEach(b => (([o, R]) => put(o, R[0].b))(one([b])));
      // все кварталы одной сеткой: рисуются только куски, попавшие в кадр, и всё это один вызов
      const [o, R] = one(P, 1),
        M = (o.multi = { s: new Int32Array(R.length), c: new Int32Array(R.length), n: 0 }),
        pick = c => {
          FR.setFromProjectionMatrix(M0.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
          // далёкое прячет город раз в несколько кадров, поэтому и список ближнего собираем не каждый раз
          if (M.all || M.was || tick++ % 6 == 0) {
            near = R.filter(e => e.visible);
            M.was = M.all; // карту крыш снимали со всем городом: следующий кадр собирает свой список заново
          }
          let n = 0;
          for (const e of near)
            if (FR.intersectsSphere(e.b)) {
              M.s[n] = e.s;
              M.c[n++] = e.c;
            }
          M.n = n;
        };
      let near = R,
        tick = 0;
      o.frustumCulled = false;
      o.onBeforeRender = (r, s, c) => pick(c);
      o.onBeforeShadow = (r, o, c, sc) => pick(sc);
      for (const e of R) put(e, e.b);
    });
  }
}
const FR = new T.Frustum(),
  M0 = new T.Matrix4();
let multi = null;
// умеет ли видеокарта рисовать много кусков одним вызовом
function many() {
  if (multi == null) {
    const g = document.createElement('canvas').getContext('webgl2');
    multi = !!g?.getExtension('WEBGL_multi_draw');
    g?.getExtension('WEBGL_lose_context')?.loseContext?.();
  }
  return multi;
}
// настоящие поверхности накладных деталей: q метры по грани, sb дробная часть вида
const RICHB = `int sb=int(vColor.a*255.+.5)&15;if(k==0||k==1||k==2||k==7||k==10){vec2 t2=normalize(vec2(-vBn.z,vBn.x)+1e-4);bool fl=an.y>.6;vec2 p=k==7?vec2(dot(vB.xz,t2),vB.y/max(length(vBn.xz),.25)):q;vec2 x=dFdx(p),y=dFdy(p);int L=k==7?(sb==9?${LW.slat}:${LW.rtil}):k==10?${LW.btmn}:k>0?${LW.rust}:sb==9?${LW.wood}:sb==10?${LW.brkd}:sb==11&&vBn.y>-.5?${LW.clay}:sb==12&&vBn.y>-.5?${LW.ashl}:${LW.stuc};
         vec4 t=waC(L,p,x,y);if(k==0||k==7||k==10)c=tint(L,c,t.rgb,.8);else c=mix(c,tint(L,c,t.rgb,.8),k==1?.8:.45);if(D<60.){wNm=waN(L,p,x,y)*(k==7?1.3:k==1||k==2?.5:1.)*(1.-smoothstep(40.,60.,D));bT=fl&&k!=7?vec3(1.,0.,0.):vec3(t2.x,0.,t2.y);bB=fl&&k!=7?vec3(0.,0.,1.):normalize(cross(vBn,bT)*sign(cross(vBn,bT).y+1e-5));}
         if(k==0&&sb==12){// тёсаная кладка: ряды по 0,6 м, у каждого камня свой тон, швы тают вдали
          vec2 g=vec2(p.x/1.22,p.y/.6);g.x+=.5*mod(floor(g.y),2.)+.17*sin(floor(g.y)*2.7);vec2 f=fract(g),e=min(f,1.-f)*vec2(1.22,.6),w2=fwidth(p)+.012;float h=fract(sin(dot(floor(g),vec2(12.7,78.2)))*437.5),jn=min(smoothstep(.0,w2.x+.012,e.x),smoothstep(.0,w2.y+.012,e.y)),fa=1.-smoothstep(.12,.45,max(w2.x,w2.y));if(an.y<.6)c*=mix(1.,(.80+.36*h)*mix(.42,1.,jn),fa);c=mix(c,c.grb*vec3(.8,.92,.8),.28*smoothstep(.5,.7,n.b));bH=.02*jn*fa*step(an.y,.6);s.g=min(s.g,.56);}
         if(k==0){bR=sb==9?.72:.86;c*=.80+.26*n.g+.10*n.r;c*=1.-.26*smoothstep(.45,.75,s.g)*step(an.y,.6);if(vBn.y<-.5)c*=.6;}else if(k==1){bR=.36+.25*n.r;bM=.7;}else if(k==2){bR=.45;bM=.15;c*=.9+.16*n.g;}else{bR=.80;c*=.80+.35*n.g;}}
        else `;
// решётки: доля точки, закрытая прутом. С alphaToCoverage вдали остаётся ровная полупрозрачность, а не рябь
export const GRID = `float cvr(float f,float w,float p){return clamp((min(f+p*.5,w)-max(f-p*.5,-w))/p,0.,1.);}
float rep(float x,float s,float w,float p){return mix(cvr(abs(fract(x/s)-.5)*s,w,p),2.*w/s,smoothstep(.45,.9,p/s));}
float grille(int b,vec2 q,vec2 uv,vec2 p){float v=uv.y,pv=max(fwidth(v),1e-4),a=max(cvr(abs(v-.06),.022,pv),cvr(abs(v-.975),.025,pv));float d=max(p.x,p.y);
 if(b==9)a=max(a,rep(q.x,.115,.0085,p.x));
 else if(b==10){a=max(a,max(cvr(abs(v-.80),.018,pv),rep(q.x,.13,.0085,p.x)*step(v,.80)));vec2 c=vec2((fract(q.x/.13)-.5)*.13,(v-.885)*.95);a=max(a,cvr(abs(length(c)-.052),.010,d));c=vec2((fract(q.x/.52)-.5)*.52,(v-.43)*.95);float r=length(c);a=max(a,cvr(abs(r-.17),.012,d));a=max(a,cvr(abs(length(vec2(abs(c.x)-.075,c.y))-.07),.009,d));a=mix(a,.36,smoothstep(.05,.14,d));}
 else if(b==11)a=max(rep(v,.18,.022,pv),rep(q.x,1.2,.02,p.x));
 else if(b==12){vec2 c=fract(q/.045)-.5;a=mix(smoothstep(.24,.30,length(c)),.78,smoothstep(.008,.022,d));a=max(a,max(step(v,.05),step(.95,v)));}
 else if(b==13){vec2 c=vec2(q.x+q.y,q.x-q.y)*.7071;a=max(rep(c.x,.055,.0022,d),rep(c.y,.055,.0022,d))*1.0;a=mix(a,.17,smoothstep(.02,.05,d));a=max(a,max(cvr(abs(v-.985),.012,pv),cvr(abs(v-.02),.012,pv)));}
 else{vec2 c=vec2(q.x+q.y,q.x-q.y)*.7071;a=max(a,max(rep(c.x,.16,.008,d),rep(c.y,.16,.008,d)));}
 return a;}
`;
// свет фонарей на балконах, карнизах и козырьках: та же лампа, что на стене (facade.js, LAMPW). vSd: метр дороги, отступ, высота над землёй, vTg: куда идёт дорога
const LAMPB = `if(vTg.z>.5&&uNight>.05){float h=9.4-vSd.z,k=floor(vSd.x/40.+.5),s=0.;vec3 N=vec3(vBn.x*vTg.x+vBn.z*vTg.y,vBn.x*vTg.y-vBn.z*vTg.x,vBn.y);if(abs(vSd.y)<48.&&h>-3.)for(int i=-1;i<=1;i++){float q=k+float(i),d0=1.;for(int j=0;j<6;j++)d0*=step(.5,abs(q-uDl[j]));
        vec3 L=vec3(q*40.-vSd.x,(mod(q,2.)<.5?7.4:-7.4)-vSd.y,h);float r2=dot(L,L),ir=inversesqrt(r2);s+=d0*max(dot(N,L)*ir,0.)*smoothstep(-.04,.42,h*ir)/r2;}
        bE+=c*vec3(1.,.70,.40)*uNight*s*125.;wl=.42;}`;
// lamps: 1 в городе, где ночью низ освещён фонарями, 0 в лесу
export function blockMat(A, lamps = 1, rich = 0, uDl = null) {
  const m = fx(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }), {
    key: uDl ? 'blockS' : rich ? 'blockR' : 'block3',
    u: { ...(rich ? wallU({}) : {}), tN: U.noiseT, tSt: { value: A.street }, uNight: U.night, uLm: { value: lamps }, ...(uDl ? { uDl } : {}), ...(rich ? { uH: U.resH } : {}) },
    vp: (rich ? 'uniform float uH;' : '') + 'varying vec3 vB;varying vec2 vBu;varying vec3 vBn;' + (uDl ? 'attribute vec4 aSd;varying vec3 vSd;flat varying vec3 vTg;' : ''),
    v: [['#include <begin_vertex>', '#include <begin_vertex>\nvB=(modelMatrix*vec4(position,1.)).xyz;vBu=uv;vBn=normal;' + (rich ? 'if(abs(color.a*255.-31.)<.5){vec3 tc=cameraPosition-vB,sd=cross(normal,tc);float h=max(uv.y*.5,length(tc)*.75/(projectionMatrix[1][1]*uH));sd*=(uv.x*2.-1.)*h/max(length(sd),1e-4);transformed+=sd;vB+=sd;vBu.y=uv.y*.68/h;vNormal=normalize((viewMatrix*vec4(tc-normal*dot(tc,normal),0.)).xyz);}' : '') + (uDl ? 'vSd=vec3(aSd.x*.25,aSd.y*.0025-80.,(aSd.w-1.)*.01-4.);{float a_=aSd.z*9.58752e-5;vTg=vec3(sin(a_),cos(a_),aSd.w);}' : '')]],
    fp: 'uniform sampler2D tN,tSt;uniform float uNight,uLm;varying vec3 vB,vBn;varying vec2 vBu;vec3 bE=vec3(0.);float bR=.8,bM=0.,bH=0.;' + (uDl ? 'uniform float uDl[6];varying vec3 vSd;flat varying vec3 vTg;' : '') + BUMP + (rich ? CLADR + GRID + 'float bA=1.;vec3 bT=vec3(1.,0.,0.),bB=vec3(0.,1.,0.);' : ''),
    f: [
      [
        '#include <color_fragment>',
        `{vec3 c=vColor.rgb*vColor.rgb;int k=int(vColor.a*15.94);vec3 an=abs(vBn);float D=length(vViewPosition);
       ${rich ? `if(k==1&&(int(vColor.a*255.+.5)&15)==15){bA=min(1.,vBu.y);if(bA<.06)discard;bR=.6;bM=.3;}else if(k==1&&(int(vColor.a*255.+.5)&15)>8){vec2 q=vec2(dot(vB.xz,normalize(vec2(-vBn.z,vBn.x)+1e-4)),vB.y);bA=grille(int(vColor.a*255.+.5)&15,q,vBu,max(fwidth(q),1e-4));if(bA<.06)discard;c*=.8+.4*texture2D(tN,q*.21).g;bR=.5;bM=.35;}
       else ` : ''}if(k==6){vec4 t=texture2D(tSt,vBu);c=t.rgb*c;bE=t.rgb*t.rgb*t.a*t.a*(.10+3.4*uNight)*vec3(1.,.97,.92)+t.rgb*t.a*uNight*.35;bR=.45;${rich ? 'if((int(vColor.a*255.+.5)&15)<9)bE+=c*uNight*.75*vec3(1.,.90,.74);' : ''}}
       else if(k==4){bE=c*(.03+6.*uNight);c=mix(c,vec3(.42),.7);bR=.3;}
       else if(k==13){float fz=abs(dot(normalize(vNormal),normalize(vViewPosition)));bE=(c*(.42+.60*fz*fz)+vec3(.5,.2,.03)*pow(fz,5.)*.35)*(.08+1.35*uNight)*(1.-.22*pow(.5+.5*cos(vB.y*112.),4.)*(1.-smoothstep(14.,40.,D)));bR=.8;}
       else if(k==5){bE=c*(.9+4.6*uNight);bR=.4;}
       else if(k==11){vec3 w_=vec3(1.);if(D<170.&&vBu.x+vBu.y>1e-4){float cx=dot(vB.xz,normalize(vec2(-vBn.z,vBn.x)+1e-4)),v_=clamp(vBu.y,0.,1.),h1=fract(sin(floor(cx/3.1)*127.1)*437.58),h2=fract(sin(floor(cx/.74)*311.7)*437.58),f_=abs(fract(cx/.74)-.5),hh=h2>.82?(f_<.10?.60-5.*f_*f_:f_<.25?.48-4.*(f_-.10)*(f_-.10):0.):.07+.26*h2,aw=max(fwidth(v_),.015),e_=(.34+.62*smoothstep(.05,.95,v_))*(.62+.60*h1);e_*=mix(1.,.30,(1.-smoothstep(hh-aw,hh+aw,v_))*step(.22,h2));w_=mix(w_,e_*mix(vec3(1.,.92,.82),vec3(.96,1.,1.08),step(.7,h1)),1.-smoothstep(70.,170.,D));}bE=c*w_*uNight*1.1;c*=.25;bR=.2;}
       else if(k==3){bR=.07;bM=.35;${rich ? `{float cx=dot(vB.xz,normalize(vec2(-vBn.z,vBn.x)+1e-4));vec3 q=texture2D(tN,vec2(cx*.11,vB.y*.043)).rgb;c*=.35+.55*q.g;if((int(vColor.a*255.+.5)&15)==9){vec2 ce=vec2(floor(cx/1.3),floor(vB.y/2.9+q.r*.0));float h=fract(sin(dot(ce,vec2(127.1,311.7)))*43758.5453),f=fract(cx/1.3),aw=max(fwidth(cx)/1.3,.004),cu=(1.-smoothstep(h*1.3-.25-aw,h*1.3-.25+aw,h>.5?f:1.-f))*step(D,160.);c=mix(c,mix(vec3(.42,.38,.31),vec3(.30,.34,.38),step(.6,fract(h*7.)))*(.70+.30*sin(cx*34.)*(1.-smoothstep(15.,45.,D))),cu*.75);bR=mix(.07,.2,cu);bE=vec3(1.,.72,.42)*.55*uNight*step(.62,fract(h*13.7))*mix(.6,1.,cu);}}` : ''}}
       else if(k==12){float a_=abs(vBu.x-.5)*2.,r_=fract(vBu.y*17.-a_*1.3);if(D<120.&&a_>.10&&r_>.62)discard;c*=(.55+.6*a_)*(.75+.4*r_);bR=.6;bE=c*.0;}
       else{
        vec2 q=an.y>.6?vB.xz:vec2(dot(vB.xz,normalize(vec2(-vBn.z,vBn.x)+1e-4)),vB.y);vec3 n=vec3(.5),s=vec3(.5);if(D<150.){n=texture2D(tN,q*.09).rgb;if(k==0)s=texture2D(tN,vec2(q.x*.33,q.y*.05)).rgb;}
        ${rich ? RICHB : ''}if(k==0){c*=.78+.26*n.g+.14*n.r;c*=1.-.24*smoothstep(.45,.75,s.g)*step(an.y,.6);if(vBn.y<-.5)c*=.6;}
        else if(k==1){bR=.38+.2*n.r;bM=.75;c*=.85+.3*n.g;c=mix(c,vec3(.11,.05,.025),smoothstep(.66,.80,n.b)*.5);}
        else if(k==2){bR=.45;bM=.15;c*=.88+.2*n.g;}
        else if(k==7){float r=vB.y/max(length(vBn.xz),.25)*3.4,f=fract(r),x=q.x*3.6+.5*mod(floor(r),2.),g=fract(x);float lo=1.-smoothstep(.12,.5,fwidth(r));c*=mix(1.,(.62+.5*smoothstep(0.,.25,f))*(.75+.35*sqrt(max(0.,1.-pow(abs(g-.5)*2.,2.))))*(.82+.36*fract(sin(dot(floor(vec2(x,r)),vec2(12.7,78.2)))*437.5)),lo);bH=(.02*f+.02*sqrt(max(0.,1.-pow(abs(g-.5)*2.,2.))))*lo;c*=.8+.35*n.g;bR=.75;}
        else if(k==8){float v=vBu.y,h=texture2D(tN,vBu*vec2(1.6,1.6)+vB.xz*.37).g,e=1.-pow(abs(vBu.x-.5)*2.,2.);if(h*.75+e*.55*(1.15-v*v)-.62<.0&&D<140.)discard;c*=(.45+.85*v)*(.6+.9*h);bR=.9;}
        else if(k==9){c*=.80+.25*sin(vBu.x*60.)*.3+.15*n.g;bE=c*uNight*.25;bR=.95;}
        else if(k==15){vec3 w=pow(an,vec3(3.));w/=w.x+w.y+w.z;float g=texture2D(tN,vB.xz*1.7).g*w.y+texture2D(tN,vB.zy*1.7).g*w.x+texture2D(tN,vB.xy*1.7).g*w.z,g2=texture2D(tN,vB.xz*.33).r;c*=(.18+1.5*g*g*1.6)*(.7+.6*g2);bH=g*.09*(1.-smoothstep(14.,50.,D));bR=.95;}
        else if(k==14){vec3 w=pow(an,vec3(4.));w/=w.x+w.y+w.z;vec3 g=texture2D(tN,vB.zy*.17).rgb*w.x+texture2D(tN,vB.xz*.17).rgb*w.y+texture2D(tN,vB.xy*.17).rgb*w.z;vec3 g2=texture2D(tN,vB.zy*vec2(.5,.9)).rgb*w.x+texture2D(tN,vB.xz*.5).rgb*w.y+texture2D(tN,vB.xy*vec2(.5,.9)).rgb*w.z;g2=mix(vec3(.5),g2,1.-.7*smoothstep(20.,90.,D));c*=(.50+.62*g.g)*(.70+.5*g2.r);c*=mix(1.,.62,smoothstep(.52,.62,g2.b)*.8);{float ly=vB.y*1.15+g.r*1.6+(vB.x+vB.z)*.05,ls=fract(ly),fa=1.-smoothstep(25.,90.,D);c*=mix(.95,.80+.34*smoothstep(.0,.55,ls),fa);bH=.10*ls*(1.-w.y);}c=mix(c,vec3(.055,.085,.022)*(.6+g2.g),smoothstep(.45,.85,vBn.y+(g.r-.5)*.9)*.85);bH=(bH*.5+g.g*.05)*(1.-smoothstep(5.,26.,D));bR=.95;}
        else if(k==10){vec2 e=abs(fract(vB.xz/vec2(1.05,7.))-.5);c*=.72+.4*n.g+.25*texture2D(tN,vB.xz*.7).r-.15;c*=1.-.25*step(.485,e.x)*step(D,60.);c=mix(c,c*.62,smoothstep(.55,.75,texture2D(tN,vB.xz*.021).b));bR=.93;}
       }
       c*=1.-.25*uNight;${uDl ? 'float wl=1.;' + LAMPB : ''}bE+=c*vec3(1.,.70,.40)*uNight*uLm*${uDl ? 'wl*' : ''}.55*exp(-max(vB.y-3.,0.)/7.);diffuseColor.rgb=c;${rich ? 'diffuseColor.a=bA;' : ''}}`,
      ],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=bR;'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor=bM;'],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=bE;'],
      ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(bH!=0.)normal=bmp(normal,bH,1.,vViewPosition);' + (rich ? '\nif(dot(wNm,wNm)>1e-6)normal=normalize(normal+(viewMatrix*vec4(bT*wNm.x+bB*wNm.y,0.)).xyz);' : '')],
    ],
  });
  if (rich) m.alphaToCoverage = true;
  return m;
}
