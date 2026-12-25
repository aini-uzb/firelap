// Город одним куском: предметы одного материала собираются в общие сетки, а рисуются только те куски, что попали в кадр.
// Настоящие предметы остаются на своих местах и ничего о сетках не знают: их прячут, двигают и роняют как раньше, здесь это видно по visible и по номеру версии
import * as T from 'three';
const _f = new T.Frustum(),
  _m = new T.Matrix4(),
  _s = new T.Sphere(),
  _n = new T.Matrix3(),
  _v = new T.Vector3();
const frus = c => _f.setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
// в лёгком режиме в одну сетку идёт весь материал: чем меньше вызовов, тем легче слабому процессору
let easy = 0;
const sign = o => easy && !o.isInstancedMesh ? o.material.uuid + '|' + o.renderOrder + !!o.customDepthMaterial : [o.material.uuid, o.castShadow, o.receiveShadow, o.layers.mask, o.renderOrder, !!o.customDepthMaterial].join();
const sphere = (o, s) => {
  if (o.isInstancedMesh) {
    if (!o.boundingSphere) o.computeBoundingSphere();
    s.copy(o.boundingSphere);
  } else {
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    s.copy(o.geometry.boundingSphere);
  }
  return s.applyMatrix4(o.matrixWorld);
};

// неподвижные сетки: дорога, тротуар, постройки. Один вызов на все куски сразу
class Flat {
  constructor(L) {
    const names = new Map();
    let nv = 0,
      ni = 0;
    for (const o of L) {
      const g = o.geometry,
        n = g.attributes.position.count;
      for (const k in g.attributes) names.set(k, g.attributes[k]);
      nv += n;
      ni += g.index ? g.index.count : n;
    }
    const g = new T.BufferGeometry(),
      I = new Uint32Array(ni),
      A = {};
    for (const [k, a] of names) A[k] = k == 'normal' ? new Int8Array(nv * 4) : new Float32Array(nv * a.itemSize);
    let v = 0,
      i = 0;
    this.L = L.map(o => {
      const q = o.geometry,
        n = q.attributes.position.count,
        mv = o.matrixWorld.elements,
        mn = _n.getNormalMatrix(o.matrixWorld);
      for (const [k, a] of names) {
        const s = q.attributes[k]?.array,
          D = A[k],
          z = a.itemSize;
        if (!s) continue; // у части дороги нет этого признака: там он и раньше читался нулём
        if (k == 'position')
          for (let j = 0, p = v * 3; j < n * 3; j += 3, p += 3) {
            const x = s[j],
              y = s[j + 1],
              w = s[j + 2];
            D[p] = mv[0] * x + mv[4] * y + mv[8] * w + mv[12];
            D[p + 1] = mv[1] * x + mv[5] * y + mv[9] * w + mv[13];
            D[p + 2] = mv[2] * x + mv[6] * y + mv[10] * w + mv[14];
          }
        else if (k == 'normal')
          for (let j = 0, p = v * 4; j < n * 3; j += 3, p += 4) {
            _v.set(s[j], s[j + 1], s[j + 2]).applyMatrix3(mn).normalize();
            D[p] = Math.round(_v.x * 127);
            D[p + 1] = Math.round(_v.y * 127);
            D[p + 2] = Math.round(_v.z * 127);
          }
        else D.set(s, v * z);
      }
      const e = { o, c: q.index ? q.index.count : n, s: i * 4, b: sphere(o, new T.Sphere()) };
      if (q.index) for (let j = 0, x = q.index.array; j < e.c; j++) I[i++] = x[j] + v;
      else for (let j = 0; j < n; j++) I[i++] = j + v;
      v += n;
      o._sk = true;
      return e;
    });
    for (const [k, a] of names) g.setAttribute(k, new T.BufferAttribute(A[k], k == 'normal' ? 4 : a.itemSize, k == 'normal'));
    g.setIndex(new T.BufferAttribute(I, 1));
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
    const m = (this.m = new T.Mesh(g, L[0].material)),
      M = (m.multi = { s: new Int32Array(L.length), c: new Int32Array(L.length), n: 0 }),
      pick = c => {
        const f = frus(c);
        let n = 0;
        for (const e of this.L)
          if (e.o.visible && f.intersectsSphere(e.b)) {
            M.s[n] = e.s;
            M.c[n++] = e.c;
          }
        M.n = n;
      };
    m.onBeforeRender = (r, s, c) => pick(c);
    m.onBeforeShadow = (r, o, c, sc) => pick(sc);
  }
}
// повторяющиеся предметы: в одном списке только то, что видно сейчас или стоит у самой машины и бросает на неё тень
class Many {
  constructor(L) {
    this.L = L.map(o => ({ o, b: sphere(o, new T.Sphere()), v: -1 }));
    const n = L.reduce((a, o) => a + o.count, 0),
      mk = () => {
        const m = new T.InstancedMesh(L[0].geometry, L[0].material, n);
        if (L[0].instanceColor) m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        if (L[0].customDepthMaterial) m.customDepthMaterial = L[0].customDepthMaterial;
        m.count = 0;
        m.visible = false;
        return m;
      };
    this.m = mk(); // для кадра
    this.w = L[0].castShadow ? mk() : null; // для больших карт теней: они берут всё вокруг, а не только видимое
    if (this.w) this.w._sk = true;
    this.at = [];
    for (const o of L) o._sk = true;
  }
  fill(m, P) {
    const A = m.instanceMatrix.array,
      C = m.instanceColor?.array;
    let n = 0;
    for (const e of P) {
      const k = e.o.count;
      A.set(k * 16 === e.o.instanceMatrix.array.length ? e.o.instanceMatrix.array : e.o.instanceMatrix.array.subarray(0, k * 16), n * 16);
      if (C) C.set(e.o.instanceColor.array.subarray(0, k * 3), n * 3);
      n += k;
    }
    m.count = n;
    m.visible = n > 0;
    for (const [a, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3]])
      if (a && n) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * s);
        a.needsUpdate = true;
      }
  }
  view(f, c, R) {
    const P = this.at;
    let n = 0,
      ch = false;
    for (const e of this.L) {
      if (!e.o.visible) continue;
      const b = e.b;
      if (!f.intersectsSphere(b) && Math.hypot(b.center.x - c.x, b.center.z - c.z) > R + b.radius) continue;
      const v = e.o.instanceMatrix.version;
      if (P[n] !== e || e.v !== v) {
        P[n] = e;
        e.v = v;
        ch = true;
      }
      n++;
    }
    if (P.length !== n) {
      P.length = n;
      ch = true;
    }
    if (ch) this.fill(this.m, P);
  }
  // весь список сразу: так он целиком попадает в видеопамять во время загрузки
  prime() {
    const m = this.w || this.m;
    this.fill(m, this.L);
    this.at = [null]; // следующий кадр соберёт свой список заново
    return m;
  }
  wide(x, z, R) {
    this.fill(this.w, this.L.filter(e => e.o.visible && Math.hypot(e.b.center.x - x, e.b.center.z - z) < R + e.b.radius));
  }
}
// ---------- лёгкий режим: большие сетки, которые раньше рисовались целиком, режутся на квадраты, и рисуются только попавшие в кадр
const CELL = 90, // для списков: видимое складывается в один вызов, квадрат можно мелкий
  WIDE = 170; // для сеток: каждый квадрат это отдельный вызов внутри видеокарты
// отбойник, поребрик и столбики дальше четырёхсот метров тоньше точки кадра
const reach = o => (/^(fence|kerb)/.test(o.material.customProgramCacheKey?.() || '') ? 400 : 0);
// одна большая неподвижная сетка (земля, дорога, отбойник): точки те же, треугольники переложены по квадратам
class Cut {
  constructor(o) {
    const g = o.geometry,
      P = g.attributes.position,
      n = (g.index ? g.index.count : P.count) / 3,
      ix = g.index?.array,
      e = o.matrixWorld.elements,
      Q = new Map();
    for (let t = 0; t < n; t++) {
      const a = ix ? ix[t * 3] : t * 3,
        x = P.getX(a),
        y = P.getY(a),
        z = P.getZ(a),
        k = Math.floor((e[0] * x + e[4] * y + e[8] * z + e[12]) / WIDE) * 65536 + Math.floor((e[2] * x + e[6] * y + e[10] * z + e[14]) / WIDE);
      (Q.get(k) || Q.set(k, []).get(k)).push(t);
    }
    const I = P.count > 65535 ? new Uint32Array(n * 3) : new Uint16Array(n * 3),
      v = new T.Vector3();
    let i = 0;
    this.o = o;
    this.L = [...Q.values()].map(L => {
      const s = i,
        b = new T.Box3();
      for (const t of L)
        for (let k = 0; k < 3; k++) {
          const a = ix ? ix[t * 3 + k] : t * 3 + k;
          I[i++] = a;
          b.expandByPoint(v.fromBufferAttribute(P, a));
        }
      return { s: s * I.BYTES_PER_ELEMENT, c: i - s, b: b.applyMatrix4(o.matrixWorld).getBoundingSphere(new T.Sphere()) };
    });
    g.setIndex(new T.BufferAttribute(I, 1));
    const M = (o.multi = { s: new Int32Array(this.L.length), c: new Int32Array(this.L.length), n: 0 }),
      far = reach(o),
      pick = (c, sh) => {
        const f = frus(c),
          x = c.matrixWorld.elements[12],
          z = c.matrixWorld.elements[14];
        let n = 0,
          end = -1;
        for (const e of this.L)
          if (f.intersectsSphere(e.b) && (sh || !far || Math.hypot(e.b.center.x - x, e.b.center.z - z) < far + e.b.radius)) {
            // соседние куски сливаем в один
            if (e.s === end) M.c[n - 1] += e.c;
            else {
              M.s[n] = e.s;
              M.c[n++] = e.c;
            }
            end = e.s + e.c * I.BYTES_PER_ELEMENT;
          }
        M.n = n;
      };
    o.frustumCulled = false;
    const was = o.onBeforeRender;
    o.onBeforeRender = function (r, s, c, ...q) {
      pick(c);
      was.call(this, r, s, c, ...q);
    };
    o.onBeforeShadow = (r, o, c, sc) => pick(sc, 1);
  }
}
// один длинный список повторяющихся предметов (стены домов, карнизы, столбики, лампочки): в кадр идут только видимые квадраты.
// Список собирается заново, когда в кадр вошёл новый квадрат или что-то сдвинулось; для теней и отражений остаётся полный
class CutI {
  constructor(o) {
    this.o = o;
    const n = o.count,
      Q = new Map(),
      A = o.instanceMatrix.array;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const s0 = o.geometry.boundingSphere,
      s = new T.Sphere();
    for (let i = 0; i < n; i++) {
      const k = Math.floor(A[i * 16 + 12] / CELL) * 65536 + Math.floor(A[i * 16 + 14] / CELL);
      (Q.get(k) || Q.set(k, []).get(k)).push(i);
    }
    this.L = [...Q.values()].map(I => {
      const b = new T.Box3();
      for (const i of I) {
        s.copy(s0).applyMatrix4(_m.fromArray(A, i * 16)).applyMatrix4(o.matrixWorld);
        b.expandByPoint(_v.copy(s.center).addScalar(-s.radius)).expandByPoint(_v.copy(s.center).addScalar(s.radius));
      }
      return { I, b: b.getBoundingSphere(new T.Sphere()), on: false };
    });
    // общие точки те же, а признаки каждого предмета свои
    const g = new T.InstancedBufferGeometry();
    this.A = [];
    for (const [k, a] of Object.entries(o.geometry.attributes))
      if (a.isInstancedBufferAttribute) {
        const q = new T.InstancedBufferAttribute(new Float32Array(n * a.itemSize), a.itemSize);
        g.setAttribute(k, q);
        this.A.push([a, q]);
      } else g.setAttribute(k, a);
    g.setIndex(o.geometry.index);
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
    const plain = !this.A.length,
      m = (this.m = new T.InstancedMesh(plain ? o.geometry : g, o.material, n));
    if (o.instanceColor) m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.A.push([o.instanceMatrix, m.instanceMatrix]);
    if (o.instanceColor) this.A.push([o.instanceColor, m.instanceColor]);
    m.count = 0;
    this.ver = -1;
    this.t = 0;
    this.far = reach(o);
  }
  view(f, x, z) {
    const far = this.far,
      see = e => f.intersectsSphere(e.b) && (!far || Math.hypot(e.b.center.x - x, e.b.center.z - z) < far + e.b.radius);
    let ch = this.o.instanceMatrix.version !== this.ver;
    this.ver = this.o.instanceMatrix.version;
    this.t++;
    for (const e of this.L) {
      const r = e.b.radius;
      if (!e.on) {
        if (see(e)) {
          e.on = true;
          ch = true;
        }
      } else if (this.t % 16 == 0) {
        // уходит из списка с запасом и не сразу, чтобы список не собирался каждый кадр
        e.b.radius = r + 30;
        if (!see(e)) e.on = false;
        e.b.radius = r;
      }
    }
    if (!ch) return;
    let n = 0;
    // новый квадрат обычно виден сразу с запасом: добавляем и тех соседей, что вот-вот войдут
    for (const e of this.L) {
      if (!e.on) {
        const r = e.b.radius;
        e.b.radius = r + 25;
        e.on = see(e);
        e.b.radius = r;
      }
      if (!e.on) continue;
      for (const i of e.I) {
        for (const [a, q] of this.A) {
          const z = a.itemSize,
            S = a.array,
            D = q.array;
          for (let k = 0, x = i * z, y = n * z; k < z; k++) D[y++] = S[x++];
        }
        n++;
      }
    }
    this.m.count = n;
    for (const [a, q] of this.A) {
      q.clearUpdateRanges();
      q.addUpdateRange(0, n * a.itemSize);
      q.needsUpdate = true;
    }
  }
}
export class Pack {
  constructor(root, r, low = 0) {
    this.F = [];
    this.M = [];
    this.C = []; // лёгкий режим: списки, из которых в кадр идёт только видимое
    this.X = []; // и предметы, которые видны только картам теней (щиты деревьев): в кадр их не посылаем
    if (!r.extensions.has('WEBGL_multi_draw')) return;
    root.updateMatrixWorld(true);
    easy = low;
    const S = new Map(),
      I = new Map(),
      put = (m, k, o) => (m.get(k) || m.set(k, []).get(k)).push(o);
    const big = o => {
      const g = o.geometry,
        P = g?.attributes.position;
      return o.isMesh && !o._sk && !o.multi && !o.matrixAutoUpdate && !o.children.length && !Array.isArray(o.material) && !o.customDepthMaterial?.isShaderMaterial && P && !P.isInterleavedBufferAttribute && g.drawRange.count === Infinity;
    };
    if (low) for (const o of root.children) if (big(o) && !o.isInstancedMesh && !o.geometry.isInstancedBufferGeometry && !o.material.isShaderMaterial && (o.geometry.index || o.geometry.attributes.position).count > 9000) new Cut(o);
    for (const o of root.children) {
      if (o.multi) continue;
      if (!o.isMesh || o.matrixAutoUpdate || o.children.length || Array.isArray(o.material) || !o.frustumCulled) continue;
      const A = Object.values(o.geometry.attributes);
      if (A.some(a => a.isInterleavedBufferAttribute || !(a.array instanceof Float32Array)) || o.geometry.groups.length) continue;
      if (o.isInstancedMesh) put(I, sign(o) + o.geometry.id, o);
      else if (o.material.isMeshStandardMaterial && !A.some(a => a.isInstancedBufferAttribute)) put(S, sign(o), o);
    }
    const add = (m, o) => {
      m.castShadow = o.castShadow;
      m.receiveShadow = o.receiveShadow;
      m.layers.mask = o.layers.mask;
      m.renderOrder = o.renderOrder;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      root.add(m);
    };
    for (const L of S.values())
      if (L.length > (low ? 1 : 2)) {
        const f = new Flat(L);
        add(f.m, L.find(o => o.castShadow) || L[0]);
        if (L.some(o => o.layers.mask & 1)) f.m.layers.enable(0);
        if (L.some(o => o.receiveShadow)) f.m.receiveShadow = true;
        this.F.push(f);
      }
    for (const L of I.values())
      if (L.length > 2) {
        const q = new Many(L);
        add(q.m, L[0]);
        if (q.w) add(q.w, L[0]);
        this.M.push(q);
      }
    if (low)
      for (const o of [...root.children]) {
        if (!big(o) || !o.isInstancedMesh || o.count < 100 || Object.values(o.geometry.attributes).some(a => a.isInterleavedBufferAttribute)) continue;
        const c = new CutI(o);
        if (c.L.length < 4) continue;
        add(c.m, o);
        if (o.customDepthMaterial) c.m.customDepthMaterial = o.customDepthMaterial;
        o._sk = true;
        this.C.push(c);
      }
    if (low) {
      for (const o of root.children)
        if (o.customDepthMaterial && o.material.isShaderMaterial && o.castShadow && !o._sk) {
          o._sk = true;
          this.X.push(o);
        }
      // предметы, которые теперь рисуют общие сетки, складываем в один ящик: движок обходит его одним шагом, а не тысячью
      const box = new T.Group(),
        keep = new Set([...this.C.map(c => c.o), ...this.X]);
      box._sk = true;
      box.matrixAutoUpdate = false;
      const go = root.children.filter(o => o._sk && !keep.has(o) && !this.M.some(q => q.w === o));
      const s = new Set(go);
      for (const o of go) o.parent = box;
      box.children = go;
      root.children = root.children.filter(o => !s.has(o));
      root.add(box);
    }
  }
  // тени и отражения смотрят не туда, куда камера: им полные списки
  full(on) {
    for (const c of this.C) {
      c.o._sk = !on;
      c.m._sk = on;
    }
    for (const o of this.X) o._sk = !on;
  }
  // раз в кадр: что видит камера c и что стоит ближе R к точке p, откуда падает тень на машину
  view(c, p, R) {
    if (!this.M.length && !this.C.length) return;
    const f = frus(c);
    for (const q of this.C) {
      q.m.visible = q.o.visible;
      if (q.o.visible) q.view(f, c.matrixWorld.elements[12], c.matrixWorld.elements[14]);
    }
    for (const q of this.M) q.view(f, p, R);
  }
  // большая карта теней вокруг точки x z: рисует draw со своим списком
  wide(x, z, R, draw) {
    for (const q of this.M) {
      if (q.w) {
        q.wide(x, z, R);
        q.w._sk = false;
      }
      q.m._sk = true;
    }
    this.full(true);
    draw();
    this.full(false);
    for (const q of this.M) {
      if (q.w) q.w._sk = true;
      q.m._sk = false;
    }
  }
}
