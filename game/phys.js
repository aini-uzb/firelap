// Тела: движение и показ всего, что сбито. Кто, когда и отчего сломался, решает solid.js, здесь только вес, падение, отскок и сон.
// Пока вещь летит, её рисует маленькая запасная сетка, а место в общей сетке города пустое. Легла и уснула: возвращается в общую сетку уже лежачей, и больше ничего не стоит
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fx, LOW } from './gfx.js';
const G = 9.81,
  ZERO = new T.Matrix4().makeScale(0, 0, 0),
  _m = new T.Matrix4(),
  _r = new T.Matrix4(),
  _q = new T.Quaternion(),
  _a = new T.Vector3(),
  _c = new T.Color(),
  rnd = Math.random;

// раскрасить форму одним цветом
const paint = (g, c) => {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  const n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  _c.set(c);
  for (let i = 0; i < n; i++) _c.toArray(a, i * 3);
  g.setAttribute('color', new T.BufferAttribute(a, 3));
  return g;
};
// пень: кора, светлый слом и щепки торчком. Высота 1, радиус 1
function stumpGeo() {
  const L = [paint(new T.CylinderGeometry(0.98, 1.3, 1, 11, 1, true).translate(0, 0.5, 0), 0x5b4733), paint(new T.CircleGeometry(0.97, 11).rotateX(-Math.PI / 2).translate(0, 0.98, 0), 0xc4a06c)];
  for (let i = 0; i < 9; i++) {
    const a = i * 0.72,
      h = 0.25 + 0.6 * Math.abs(Math.sin(i * 7.3)),
      r = 0.35 + 0.5 * Math.abs(Math.sin(i * 3.1));
    L.push(paint(new T.ConeGeometry(0.17, h, 4).rotateZ(Math.sin(i * 5.1) * 0.25).translate(Math.cos(a) * r, 0.96 + h / 2, Math.sin(a) * r), i % 3 ? 0xb98f58 : 0xd9b984));
  }
  return mergeGeometries(L);
}
// обломок столба: рваная труба и болты. Высота 1, радиус 1
function pipeGeo() {
  const g = new T.CylinderGeometry(0.95, 1.12, 1, 12, 1, true).translate(0, 0.5, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.9) p.setY(i, 0.72 + 0.28 * Math.abs(Math.sin(i * 2.7)));
  const back = g.clone();
  back.index.array.reverse();
  for (let i = 0; i < p.count; i++) back.attributes.normal.setXYZ(i, -g.attributes.normal.getX(i), 0, -g.attributes.normal.getZ(i));
  return mergeGeometries([paint(g, 0x34393d), paint(back, 0x16181a), ...[0, 1, 2, 3].map(i => paint(new T.CylinderGeometry(0.16, 0.16, 0.16, 6).translate(Math.cos(i * 1.571 + 0.8) * 1.5, 0.08, Math.sin(i * 1.571 + 0.8) * 1.5), 0x6a7177))]);
}
// кусок бетона или кирпича с неровными гранями, размер 1
function lumpGeo() {
  const g = new T.BoxGeometry(1, 1, 1, 2, 2, 2).toNonIndexed(),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = 1 + 0.16 * Math.sin(x * 9.1 + y * 6.7 + z * 11.3) - 0.14 * Math.abs(x * y * z) * 8;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return paint(g, 0xffffff);
}
// постоянные мелочи: пни, обломки столбов, куски стен
class Bag {
  constructor(root, g, m, cap) {
    const o = (this.o = new T.InstancedMesh(g, m, cap));
    o.setColorAt(0, _c.set(0xffffff));
    o.count = 0;
    o.visible = false;
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    o.castShadow = o.receiveShadow = true;
    o.layers.set(2);
    root.add(o);
    this.cap = cap;
    this.n = 0;
  }
  put(M, c = 0xffffff) {
    const i = this.n++ % this.cap,
      o = this.o;
    o.setMatrixAt(i, M);
    o.setColorAt(i, _c.set(c));
    o.count = Math.min(this.n, this.cap);
    o.visible = true;
    o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true;
    return i;
  }
  set(i, M) {
    this.o.setMatrixAt(i, M);
    this.o.instanceMatrix.needsUpdate = true;
  }
  clear() {
    this.n = this.o.count = 0;
    this.o.visible = false;
  }
}
// запасная сетка: такая же форма и краска, как у стоящей вещи, но всего на несколько штук
const POOL = LOW ? 14 : 24,
  KEEP = LOW ? 90 : 170; // столько сбитого лежит и ждёт нового удара
class Spare {
  constructor(root) {
    this.root = root;
    this.M = new Map();
  }
  of(o) {
    const k = o.isInstancedMesh ? o.geometry.id + '|' + o.material.id : 'm' + o.id;
    let p = this.M.get(k);
    if (p) return p;
    const m = o.isInstancedMesh ? new T.InstancedMesh(o.geometry, o.material, POOL) : new T.Mesh(o.geometry, o.material);
    if (o.instanceColor || o.tint) m.setColorAt(0, _c.set(0xffffff));
    if (o.customDepthMaterial) m.customDepthMaterial = o.customDepthMaterial;
    m.castShadow = o.castShadow || !!o.sh;
    m.receiveShadow = o.receiveShadow;
    m.layers.set(2);
    m.renderOrder = o.renderOrder;
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.visible = false;
    if (m.isInstancedMesh) m.count = 0;
    this.root.add(m);
    this.M.set(k, (p = { m, n: 0, one: !m.isInstancedMesh, sh: m.castShadow, by: false }));
    return p;
  }
}

export class Bodies {
  // H: gnd(x, z) высота земли; wall(x, z, r) стена или null, иначе [nx, nz, насколько зашёл]
  constructor(scene, H) {
    this.H = H;
    this.L = [];
    this.n = 0;
    this.max = LOW ? 32 : 64;
    const root = (this.root = new T.Group());
    root.matrixAutoUpdate = false;
    scene.add(root);
    this.sp = new Spare(root);
    const mt = (this.mt = fx(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), { key: 'std' }));
    this.stump = new Bag(root, stumpGeo(), mt, 40);
    this.pipe = new Bag(root, pipeGeo(), mt, 40);
    this.lump = new Bag(root, lumpGeo(), mt, 90);
    this.slab = new Bag(root, paint(new T.BoxGeometry(1, 1, 1), 0xffffff), mt, 80);
    this.dirty = false;
  }
  // всё, что может понадобиться в бою, показываем видеокарте на загрузке. L: вещи, которые умеют ломаться
  warm(L) {
    for (const o of L) this.sp.of(o);
    return [this.stump.o, this.pipe.o, this.lump.o, this.slab.o, ...[...this.sp.M.values()].map(p => p.m)];
  }
  // новое тело. M: где стояло; a, b: половина ширины и глубины; h: высота; o: остальное
  //  com: где середина веса по высоте 0..1, cx: насколько она сбоку (плечо фонаря); m: вес (машина это 1); refs: чем нарисовано [сетка, номер]; put: или нарисовать самим
  //  pts: чем касается земли, по умолчанию восемь углов; hg: сначала падает, стоя на основании; hold: качается, местом управляет solid.js
  add(o) {
    const M0 = o.M,
      e = M0.elements,
      c = o.com ?? 0.5,
      P0 = new T.Vector3(o.cx || 0, (o.y0 || 0) + o.h * c, 0).applyMatrix4(M0),
      R0 = _r.extractRotation(M0),
      b = {
        ...o,
        p: P0,
        q: new T.Quaternion().setFromRotationMatrix(R0),
        v: new T.Vector3(),
        w: new T.Vector3(),
        t: 0,
        l: o.l ?? 7,
        z: 0,
        s: 0,
        sq: 1,
        bk: 0,
        A: R0.clone().transpose().multiply(_m.makeTranslation(-P0.x, -P0.y, -P0.z)).multiply(M0),
        O: new T.Matrix4().copy(M0),
      },
      kx = Math.hypot(e[0], e[1], e[2]),
      ky = Math.hypot(e[4], e[5], e[6]),
      kz = Math.hypot(e[8], e[9], e[10]),
      sx = kx * o.a,
      sy = ky * o.h,
      sz = kz * o.b;
    // во сколько раз труднее крутить, чем толкать: как у бруска того же размера
    const I = (u, v) => 1 / Math.max(0.03, (u * u + v * v) / 12);
    b.I = [I(sy, sz * 2), I(sx * 2, sz * 2), I(sx * 2, sy)];
    b.R = Math.hypot(sx, sy * Math.max(c, 1 - c), sz);
    b.th = o.th ?? Math.min(sx, sz, sy / 2); // толщина лежачего
    b.len = o.len ?? 0.2; // длина вдоль оси ax0
    const lo = -sy * c,
      hi = sy * (1 - c);
    b.P = (o.pts ? o.pts.map(p => [(p[0] - (o.cx || 0)) * kx, (p[1] - (o.y0 || 0) - o.h * c) * ky, p[2] * kz]) : [-1, 1].flatMap(i => [-1, 1].flatMap(j => [lo, hi].map(y => [i * sx, y, j * sz])))).map(p => new T.Vector3(...p));
    b.long = b.R > 1.6;
    b.ax = sy >= Math.max(sx, sz) * 2 ? 1 : sx >= sz ? 0 : 2; // вдоль какой оси оно длинное
    // чем его задевает машина: отрезок вдоль длинной стороны и толщина. У столба, ствола и рамы свои размеры (len, th)
    if (o.len == null) {
      const r = (b.cr = b.ax == 1 ? (sx + sz) / 2 : ((b.ax ? sx : sz) + sy / 2) / 2),
        [l0, l1] = b.ax == 1 ? [-sy * c, sy * (1 - c)] : b.ax ? [-sz, sz] : [-sx, sx],
        m = (l0 + l1) / 2;
      b.c0 = Math.min(l0 + r * 0.6, m);
      b.c1 = Math.max(l1 - r * 0.6, m);
    }
    b.vw = o.refs ? this.take(o.refs, M0) : null;
    if (this.n >= this.max) this.calm();
    if (this.L.length > KEEP) this.shed(P0.x, P0.z);
    this.L.push(b);
    this.n++;
    return b;
  }
  // забрать вещь из общей сетки в запасную
  take(refs, M0) {
    const L = [];
    for (const [o, j, c, Mi] of refs) {
      const p = this.sp.of(o),
        w = { p, o, j, c: c || null, X: null };
      if (o.instanceColor && j >= 0) o.getColorAt(j, (w.c = new T.Color()));
      if (Mi) w.X = new T.Matrix4().copy(M0).invert().multiply(Mi);
      if (p.one) {
        w.X = new T.Matrix4().copy(M0).invert();
        o.visible = false;
      } else if (j >= 0) {
        o.setMatrixAt(j, ZERO);
        o.instanceMatrix.needsUpdate = true;
      }
      L.push(w);
    }
    this.dirty = true;
    return L;
  }
  // толчок скоростью J в точке r от середины веса
  kick(b, r, x, y, z) {
    b.v.x += x;
    b.v.y += y;
    b.v.z += z;
    this.turn(b, r.y * z - r.z * y, r.z * x - r.x * z, r.x * y - r.y * x);
  }
  turn(b, x, y, z) {
    _q.copy(b.q).conjugate();
    _a.set(x, y, z).applyQuaternion(_q);
    _a.set(_a.x * b.I[0], _a.y * b.I[1], _a.z * b.I[2]).applyQuaternion(b.q);
    b.w.add(_a);
  }
  wake(b, soft = 0) {
    if (!b.z || (soft && this.n >= this.max)) return;
    b.z = 0;
    b.s = 0;
    b.l = Math.max(b.l, 3);
    this.n++;
    if (b.bk) {
      b.bk = 0;
      b.vw = this.take(b.refs, b.O);
    }
  }
  // лежачего слишком много: самое дальнее из мелкого остаётся лежать картинкой, но больше не толкается
  shed(x, z) {
    let w = -1,
      d = 400;
    for (let i = 0; i < this.L.length; i++) {
      const b = this.L[i];
      if (!b.z || b.big) continue;
      const q = (b.p.x - x) ** 2 + (b.p.z - z) ** 2;
      if (q > d) ((d = q), (w = i));
    }
    if (w >= 0) this.L.splice(w, 1);
  }
  // лишние тела засыпают: сначала самые старые из мелких
  calm() {
    let q = null;
    for (const b of this.L) if (!b.z && !b.hold && (!q || b.t * (b.big ? 0.4 : 1) > q.t * (q.big ? 0.4 : 1))) q = b;
    if (!q) return;
    if (q.hg) this.off(q);
    this.land(q);
    this.rest(q);
  }
  // уснуло: лежит, где лежит
  rest(b) {
    if (b.z) return;
    b.z = 1;
    this.n--;
    b.v.set(0, 0, 0);
    b.w.set(0, 0, 0);
    if (b.vw && !b.keep && b.sq === 1) {
      const M = this.mat(b, _m);
      for (const w of b.vw)
        if (!w.p.one && w.j >= 0) {
          w.o.setMatrixAt(w.j, w.X ? _r.multiplyMatrices(M, w.X) : M);
          w.o.instanceMatrix.needsUpdate = true;
        } else b.stay = 1;
      if (!b.stay) {
        b.bk = 1;
        b.vw = null;
      }
    }
    b.done?.(b);
    this.dirty = true;
  }
  drop(b) {
    if (!b.z) {
      b.z = 1;
      this.n--;
    }
    const i = this.L.indexOf(b);
    if (i >= 0) this.L.splice(i, 1);
    this.dirty = true;
  }
  mat(b, M) {
    _r.makeRotationFromQuaternion(b.q);
    M.multiplyMatrices(_r, b.A);
    const e = M.elements;
    if (b.sq !== 1) for (let i = 1; i < 16; i += 4) e[i] *= b.sq; // крону приплюснуло к земле
    e[12] += b.p.x;
    e[13] += b.p.y;
    e[14] += b.p.z;
    return M;
  }
  update(dt, x = 0, z = 0) {
    const L = this.L;
    if (!this.n) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const b = L[i];
      if (b.z) continue; // лежит и ждёт удара
      b.t += dt;
      if (b.hold) continue;
      b.l -= dt;
      b.hg ? this.hinge(b, dt) : this.free(b, dt);
      if (!(b.p.x === b.p.x && b.p.y === b.p.y)) this.drop(b);
      // далёкое не считаем: оно всё равно не видно
      else if ((b.p.x - x) ** 2 + (b.p.z - z) ** 2 > 57600 && b.t > 1) (this.land(b), this.rest(b));
    }
    this.dirty = true;
  }
  // положить сразу на землю, как бы оно ни летело
  land(b) {
    let m = 1e9;
    for (const p of b.P) {
      _a.copy(p).applyQuaternion(b.q);
      m = Math.min(m, b.p.y + _a.y * b.sq - this.H.gnd(b.p.x + _a.x, b.p.z + _a.z));
    }
    if (m < 1e8) b.p.y -= m;
  }
  // падает, держась за основание: дерево, столб, щит. ax ось, wa скорость, a наклон
  hinge(b, dt) {
    const h = b.hg;
    h.wa += (1.5 * G * Math.sin(Math.max(h.a, 0.02)) * (h.k || 1)) / h.H * dt;
    h.wa *= 1 - dt * (h.a < 0.25 ? h.dr ?? 0.9 : 0.12);
    const da = h.wa * dt;
    h.a += da;
    _q.setFromAxisAngle(h.ax, da);
    b.q.premultiply(_q);
    b.p.sub(h.b).applyQuaternion(_q).add(h.b);
    if (h.a > h.end || (h.a > 0.5 && b.p.y < this.H.gnd(b.p.x, b.p.z) + b.th)) this.off(b);
  }
  // оторвалось от основания и дальше падает само
  off(b, keep = 0.94) {
    const h = b.hg;
    if (!h) return;
    b.hg = null;
    b.w.copy(h.ax).multiplyScalar(h.wa * keep);
    b.v.copy(b.w).cross(_a.copy(b.p).sub(h.b));
    h.off?.(b);
  }
  free(b, dt) {
    const H = this.H,
      P = b.P,
      { p, v, w, q } = b,
      I = b.I,
      gc = H.gnd(p.x, p.z);
    // земля под концами длинного: три точки вдоль него, между ними прямая
    let ux = 0,
      uz = 0,
      g1 = gc,
      g2 = gc;
    const lw = p.y - gc < b.R + 1.2;
    if (b.long && lw) {
      const m = _a.set(b.ax === 0 ? 1 : 0, b.ax === 1 ? 1 : 0, b.ax === 2 ? 1 : 0).applyQuaternion(q),
        l = Math.hypot(m.x, m.z);
      if (l > 0.2) {
        ux = m.x / l;
        uz = m.z / l;
        const r = b.R * l;
        g1 = (H.gnd(p.x + ux * r, p.z + uz * r) - gc) / r;
        g2 = (gc - H.gnd(p.x - ux * r, p.z - uz * r)) / r;
      } else g1 = g2 = 0;
    } else g1 = g2 = 0;
    const n = lw ? (b.long ? 3 : 2) : 1,
      h = dt / n,
      mu = b.mu ?? 0.6,
      re = b.re ?? 0.26,
      sq = b.sq;
    let hit = 0,
      on = 0;
    for (let k = 0; k < n; k++) {
      v.y -= G * h;
      p.x += v.x * h;
      p.y += v.y * h;
      p.z += v.z * h;
      {
        const ax = w.x * h * 0.5,
          ay = w.y * h * 0.5,
          az = w.z * h * 0.5,
          { x, y, z, w: c } = q,
          X = x + ax * c + ay * z - az * y,
          Y = y + ay * c + az * x - ax * z,
          Z = z + az * c + ax * y - ay * x,
          W = c - ax * x - ay * y - az * z,
          l = 1 / Math.sqrt(X * X + Y * Y + Z * Z + W * W);
        q.set(X * l, Y * l, Z * l, W * l);
      }
      if (!lw) continue;
      // поворот матрицей: так каждая точка стоит девять умножений
      const { x: qx, y: qy, z: qz, w: qw } = q,
        a = 1 - 2 * (qy * qy + qz * qz),
        b1 = 2 * (qx * qy - qz * qw),
        c1 = 2 * (qx * qz + qy * qw),
        d = 2 * (qx * qy + qz * qw),
        e = 1 - 2 * (qx * qx + qz * qz),
        f1 = 2 * (qy * qz - qx * qw),
        g = 2 * (qx * qz - qy * qw),
        h1 = 2 * (qy * qz + qx * qw),
        i1 = 1 - 2 * (qx * qx + qy * qy);
      let pen = 0;
      for (let i = 0; i < P.length; i++) {
        const o = P[i],
          ry = (d * o.x + e * o.y + f1 * o.z) * sq;
        if (p.y + ry > gc + 1.5) continue;
        const rx = a * o.x + b1 * o.y + c1 * o.z,
          rz = g * o.x + h1 * o.y + i1 * o.z,
          t = rx * ux + rz * uz,
          D = gc + t * (t > 0 ? g1 : g2) - (p.y + ry);
        if (D <= 0) continue;
        on = 1;
        if (D > pen) pen = D;
        const vx = v.x + w.y * rz - w.z * ry,
          vy = v.y + w.z * rx - w.x * rz,
          vz = v.z + w.x * ry - w.y * rx;
        if (vy >= 0) continue;
        // сколько в этой точке весит тело: конец палки легче середины. u это плечо силы в осях тела
        const u0 = -rz * a + rx * g,
          u1 = -rz * b1 + rx * h1,
          u2 = -rz * c1 + rx * i1,
          K = 1 + u0 * u0 * I[0] + u1 * u1 * I[1] + u2 * u2 * I[2],
          j = (-(vy < -1.4 ? 1 + re : 1) * vy) / K,
          f = Math.sqrt(vx * vx + vz * vz),
          tf = f > 1e-4 ? Math.min((mu * j) / f, 0.7 / K) : 0,
          jx = -vx * tf,
          jz = -vz * tf;
        if (-vy > hit) hit = -vy;
        v.x += jx;
        v.y += j;
        v.z += jz;
        // момент: плечо на толчок, через оси тела и обратно
        const mx = ry * jz - rz * j,
          my = rz * jx - rx * jz,
          mz = rx * j - ry * jx,
          l0 = (mx * a + my * d + mz * g) * I[0],
          l1 = (mx * b1 + my * e + mz * h1) * I[1],
          l2 = (mx * c1 + my * f1 + mz * i1) * I[2];
        w.x += a * l0 + b1 * l1 + c1 * l2;
        w.y += d * l0 + e * l1 + f1 * l2;
        w.z += g * l0 + h1 * l1 + i1 * l2;
      }
      if (pen > 0) p.y += Math.min(pen, 0.5) * 0.55;
    }
    const D = on ? 1 - dt * 2.4 : 1 - dt * 0.16;
    w.multiplyScalar(D);
    if (on) {
      const r = 1 - dt * (b.rl ?? 1.3 + Math.min(2.4, b.m * 6)); // тяжёлое останавливается раньше
      v.x *= r;
      v.z *= r;
    }
    const wm = 26 / (1 + b.R * 0.8),
      wl = w.length();
    if (wl > wm) w.multiplyScalar(wm / wl);
    if (b.sq0) b.sq = Math.max(b.sq0, b.sq - (on ? dt * 1.3 : 0));
    if (!b.nw) {
      const o = H.wall(p.x, p.z, 0.3, p.y);
      if (o) {
        const s = v.x * o[0] + v.z * o[1];
        p.x += o[0] * o[2];
        p.z += o[1] * o[2];
        if (s < 0) {
          v.x -= 1.4 * s * o[0];
          v.z -= 1.4 * s * o[1];
          w.multiplyScalar(0.7);
        }
      }
    }
    if (hit > 1.6) b.hit?.(b, hit);
    // спит, когда почти не движется; если срок вышел, а оно всё дрожит, тоже спит
    const E = v.lengthSq() + w.lengthSq() * Math.min(4, b.R * b.R * 0.3);
    if (on && E < 0.16) b.s += dt;
    else b.s = 0;
    if (b.s > 0.25 || (b.l < 0 && on) || b.l < -4) this.rest(b);
  }
  // расставить запасные сетки: зовётся раз в кадр перед отрисовкой
  draw(cam) {
    if (!this.dirty) return;
    this.dirty = this.n > 0;
    const S = this.sp.M;
    for (const p of S.values()) {
      p.n = 0;
      p.by = false;
    }
    let tr = 0;
    // с конца: свежему место в запасной сетке достаётся первым
    for (let i = this.L.length - 1; i >= 0; i--) {
      const b = this.L[i];
      if (b.put) {
        if (!b.z || !b.pz) b.put(this.mat(b, _m));
        b.pz = b.z;
        continue;
      }
      if (!b.vw) continue;
      const d = (b.p.x - cam.x) ** 2 + (b.p.z - cam.z) ** 2;
      // упавших деревьев рисуем не больше шести и не дальше ста метров: у каждого двенадцать тысяч треугольников листвы
      if (d > (b.sq0 ? 10000 : 48400) || (b.sq0 && !b.hold && ++tr > 6)) {
        this.dirty = true; // вернёмся ближе, покажем снова
        continue;
      }
      const M = this.mat(b, _m);
      // mat пользуется _r, поэтому сначала место тела, потом его частей
      for (const w of b.vw) {
        const p = w.p;
        if (d < 2500) p.by = true;
        if (p.one) {
          p.m.matrix.multiplyMatrices(M, w.X);
          p.m.matrixWorld.copy(p.m.matrix);
          p.n = 1;
        } else if (p.n < POOL) {
          p.m.setMatrixAt(p.n, w.X ? _r.multiplyMatrices(M, w.X) : M);
          if (w.c && p.m.instanceColor) p.m.setColorAt(p.n, w.c);
          p.n++;
        }
      }
    }
    for (const p of S.values()) {
      const v = p.n > 0;
      if (p.m.visible !== v) p.m.visible = v;
      if (p.sh) p.m.castShadow = p.by; // тень только у близкого
      if (p.one || !v) continue;
      p.m.count = p.n;
      p.m.instanceMatrix.needsUpdate = true;
      if (p.m.instanceColor) p.m.instanceColor.needsUpdate = true;
    }
  }
  clear() {
    this.L.length = this.n = 0;
    for (const b of [this.stump, this.pipe, this.lump, this.slab]) b.clear();
    for (const p of this.sp.M.values()) p.m.visible = false;
    this.dirty = false;
  }
}
