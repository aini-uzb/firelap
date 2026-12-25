// Начинка машин: мотор, багажник, радиаторы, подвеска, выпуск и днище (assets/bay.json, собирают tools/blender/bay.py и pack_bay.py).
// Одна сетка на вид машины, один вызов, материал общий с кузовом (uber из skin.js), поэтому новых программ видеокарте не нужно.
// Рисуется, только когда её видно: панель сорвана или болтается, колеса нет, машина над камерой или вверх дном, меню и мастерская.
// Пока видна начинка, закладки кузова (детали ?f_ в cars.json: чёрный пол и перегородки) спрятаны
import * as T from 'three';
import { uber } from './skin.js';

const GEO = new Map(),
  _v = new T.Vector3(),
  _m = new T.Matrix4(),
  _q = new T.Quaternion(),
  Z = new T.Vector3(0, 0, 1),
  sq = x => Math.round(Math.sqrt(Math.max(0, Math.min(1, x))) * 255),
  rnd = (a, b) => a + Math.random() * (b - a);

export class Bay {
  // h описание, buf числа, keep сцена, где лежат модели: пока сетка там, её не выбросят вместе с собранной заново машиной
  static load([h, buf], keep) {
    const B = new Uint8Array(buf);
    for (const id in h.cars) {
      const c = h.cars[id],
        n = c.n,
        P = new Float32Array(n * 3),
        N = new Int8Array(n * 4),
        O = new Uint8Array(n),
        aB = new Uint8Array(n * 4),
        aP = new Uint8Array(n * 4),
        aQ = new Uint8Array(n * 4),
        bP = new Uint8Array(n * 4),
        bQ = new Uint8Array(n * 4),
        I = new Uint32Array(c.i);
      let o = c.o;
      for (let a = 0; a < 3; a++, o += 2 * n)
        for (let i = 0, v = 0; i < n; i++) {
          const d = B[o + i] | (B[o + n + i] << 8);
          v += d & 1 ? -((d + 1) >> 1) : d >> 1;
          P[i * 3 + a] = v * h.q;
        }
      const oN = o,
        oA = o + 2 * n,
        oM = o + 3 * n,
        oK = o + 4 * n,
        oB = o + 5 * n;
      o += 6 * n;
      // цвета: вид поверхности, поверх него грязь или побежалость; второй набор для сгоревшей машины
      const pal = h.pal.map(([hex, r, m, cc, em], k) => {
        const q = new T.Color().setHex(h.names[k] == 'acc' ? c.acc : hex);
        return { q, r, m, cc, em, hot: /^(hot|gold)$/.test(h.names[k]), sky: m > 0.5 || cc > 0.5 ? 1 : 0 };
      });
      let x = 0,
        y = 0,
        ao = 0;
      for (let i = 0; i < n; i++) {
        x = (x + B[oN + i]) & 255;
        y = (y + B[oN + n + i]) & 255;
        ao = (ao + B[oA + i]) & 255;
        let nx = x / 127.5 - 1,
          ny = y / 127.5 - 1;
        const nz = 1 - Math.abs(nx) - Math.abs(ny);
        if (nz < 0) [nx, ny] = [(1 - Math.abs(ny)) * (nx < 0 ? -1 : 1), (1 - Math.abs(nx)) * (ny < 0 ? -1 : 1)];
        const l = 127 / (Math.hypot(nx, ny, nz) || 1),
          j = i * 4,
          p = pal[B[oM + i]],
          k = B[oK + i] / 255,
          [r2, g2, b2] = p.hot ? [0.1, 0.13, 0.3] : [0.052, 0.043, 0.034],
          w = k * (p.hot ? 0.75 : 0.8);
        N[j] = nx * l;
        N[j + 1] = ny * l;
        N[j + 2] = nz * l;
        O[i] = ao || 4;
        aB[j] = B[oB + i];
        aB[j + 1] = p.em;
        aB[j + 2] = p.sky;
        aP[j] = sq(p.q.r * (1 - w) + r2 * w);
        aP[j + 1] = sq(p.q.g * (1 - w) + g2 * w);
        aP[j + 2] = sq(p.q.b * (1 - w) + b2 * w);
        aP[j + 3] = (p.r * (1 - k * 0.5) + k * 0.45) * 255;
        aQ[j] = p.m * (1 - k * (p.hot ? 0.1 : 0.6)) * 255;
        aQ[j + 1] = p.cc * (1 - k) * 255;
        aQ[j + 2] = 26;
        // сажа ложится пятнами: на открытых местах до белёсого пепла, в щелях чёрная; голый металл рыжеет
        const X = P[i * 3],
          Y = P[i * 3 + 1],
          Zz = P[i * 3 + 2],
          s = 0.5 + 0.5 * Math.sin(X * 23 + Zz * 9 + Math.sin(Y * 31 + Zz * 17) * 1.7),
          e = 0.012 + 0.03 * s * (ao / 255),
          rust = p.m > 0.5 ? 0.35 * s : 0;
        bP[j] = sq(e + rust * 0.16 + p.q.r * 0.05);
        bP[j + 1] = sq(e * 0.95 + rust * 0.062 + p.q.g * 0.05);
        bP[j + 2] = sq(e * 0.9 + rust * 0.025 + p.q.b * 0.05);
        bP[j + 3] = 215 + 30 * s;
        bQ[j] = p.m * 70;
      }
      for (let i = 0, hw = 0; i < c.i; i++) {
        const d = B[o + i] | (B[o + c.i + i] << 8) | (B[o + 2 * c.i + i] << 16);
        I[i] = hw - d;
        if (!d) hw++;
      }
      const g = new T.BufferGeometry(),
        b = new T.BufferGeometry(),
        at = (k, d, s, u) => {
          const a = new T.BufferAttribute(d, s, u);
          g.setAttribute(k, a);
          b.setAttribute(k, a);
        };
      at('position', P, 3);
      at('normal', N, 4, true);
      at('_ao', O, 1, true);
      at('aB', aB, 4, true);
      at('aP', aP, 4, true);
      at('aQ', aQ, 4, true);
      b.setAttribute('aP', new T.BufferAttribute(bP, 4, true));
      b.setAttribute('aQ', new T.BufferAttribute(bQ, 4, true));
      g.setIndex(new T.BufferAttribute(I, 1));
      b.setIndex(g.index);
      g.boundingSphere = b.boundingSphere = new T.Sphere(new T.Vector3(0, 0.5, 0), 2.7);
      GEO.set(id, { g, b, fans: c.fans.map(f => ({ c: new T.Vector3(f[0], f[1], f[2]), d: new T.Vector3(f[3], f[4], f[5]) })) });
      for (const q of [g, b]) {
        const m = new T.Mesh(q);
        m.name = 'bay';
        m.visible = false;
        keep?.add(m);
      }
    }
  }
  // прогрев на загрузке, по одной машине за раз: и целый вид, и сгоревший. В миг отрыва капота или взрыва видеокарте ничего не отправляется
  static warm(V) {
    return V.filter(v => v?.guts).map(v => {
      const m = new T.Mesh(v.guts.G.b, v.guts.m.material);
      m.layers.set(1);
      m.receiveShadow = true;
      return [v.guts.m, m];
    });
  }
  static of(v) {
    return GEO.has(v.mid) ? new Bay(v) : null;
  }
  constructor(v) {
    const G = (this.G = GEO.get(v.mid));
    this.v = v;
    this.bn = Array.from({ length: 28 }, () => new T.Matrix4());
    this.em = Array.from({ length: 8 }, () => new T.Vector3());
    const m = (this.m = new T.Mesh(G.g, uber({ uBn: { value: this.bn }, uEm: { value: this.em }, uWh: v.uWh, uWs: v.uWs, lod: v.lod })));
    m.receiveShadow = true;
    m.visible = false;
    m.name = 'bay';
    m.layers.set(1);
    v.body.add(m);
    this.on = false;
    this.a = 0; // угол вентиляторов
    this.w = 0;
    this.heat = 0;
    this.t = Math.random();
  }
  // включить или спрятать, вместе с закладками кузова
  show(on) {
    if (on === this.on) return;
    this.on = on;
    this.m.visible = on;
    const L = this.v.fil || [];
    for (const o of L) o.visible = !on;
    this.v.skin?.hide(L, on);
  }
  // раз в кадр перед отрисовкой: видно ли её с этого места. D расстояние до камеры, op панель открыта, far машину рисует дальняя модель
  see(D, op, far, race, cam) {
    const v = this.v;
    let on = false;
    if (!far) {
      on = !race || (op && D < 36); // дальше в проёме видны тёмные закладки кузова, этого хватает
      if (!on && D < 46) {
        const e = v.body.matrixWorld.elements,
          up = (cam.x - e[12]) * e[4] + (cam.y - e[13]) * e[5] + (cam.z - e[14]) * e[6]; // камера в местных осях: ниже ли она днища
        on = up < 0.22 || v.wheels.some(w => w.gone);
      }
    }
    this.show(on);
    if (!on) return;
    const g = v.burn.value > 0.5 ? this.G.b : this.G.g;
    if (this.m.geometry !== g) this.m.geometry = g;
    this.G.fans.forEach((f, i) => {
      _q.setFromAxisAngle(f.d, this.a * (i ? -1.07 : 1));
      this.bn[1 + i].makeRotationFromQuaternion(_q).setPosition(_v.copy(f.c).applyQuaternion(_q).negate().add(f.c));
    });
  }
  // жизнь под капотом. c машина, h слова слоя эффектов: puff, sp, lamp, arc
  step(c, dt, h) {
    const v = this.v,
      d = c.dmg || 0,
      wr = !!c.wr,
      bu = v.burn.value > 0.5,
      off = k => v.pn[k]?.st === 2,
      open = off('h') || off('t');
    // вентиляторы: чем больнее машине, тем быстрее; у разбитой останавливаются
    const w = wr ? 0 : 14 + 16 * d;
    this.w += (w - this.w) * Math.min(1, dt * (wr ? 0.8 : 3));
    this.a = (this.a + this.w * dt) % 6.2832;
    // раскалённый выпуск: под нитро и при сильных повреждениях, после взрыва остывает
    const k = bu ? 0.5 * Math.exp(-(c.wrT || 0) * 0.5) : Math.max(c.nosOn ? 0.55 : 0, Math.min(1, Math.max(0, d - 0.55) * 2.4));
    this.heat += (k - this.heat) * Math.min(1, dt * (k > this.heat ? 2.2 : 0.7));
    const q = this.heat * this.heat * (0.82 + 0.18 * Math.sin((this.t += dt) * 23) * Math.sin(this.t * 7.3));
    this.em[1].set(2.6 * q, 0.42 * q, 0.05 * q);
    if (!this.on || (!open && !wr)) return;
    const e = v.body.matrixWorld,
      eng = v.mid === 'C',
      at = (x, y, z) => _v.set(x, y, z).applyMatrix4(e),
      vx = wr ? c.wr.v[0] : c.vx || 0,
      vz = wr ? c.wr.v[2] : c.vz || 0;
    if (wr) return;
    // пар из радиатора и дымок с мотора: лёгкие, назад по ходу, дорогу не закрывают
    if (off('h') && Math.random() < dt * (3 + 9 * d)) {
      const p = at(rnd(-0.3, 0.3), 0.62, 1.7);
      h.puff(p.x, p.y, p.z, vx * 0.72, vz * 0.72, 0.16 + 0.12 * d, 0.1 + 0.08 * d, [0.72, 0.74, 0.78], 0.8 + 0.5 * d, 1.1);
    }
    if ((eng ? off('h') : off('t')) && Math.random() < dt * (2 + 12 * d)) {
      const s = d > 0.75 ? 0.16 : 0.42,
        p = at(rnd(-0.25, 0.25), 0.8, eng ? 1.05 : -1.3);
      h.puff(p.x, p.y, p.z, vx * 0.66, vz * 0.66, 0.2 + 0.18 * d, 0.1 + 0.12 * d, [s, s, s * 1.02], 0.9 + 0.6 * d, 1.3);
    }
    // искрит проводка
    if (d > 0.62 && (this.sp = (this.sp ?? rnd(0.2, 1)) - dt) < 0) {
      this.sp = rnd(0.25, 1.5) * (1.6 - d);
      const f = off('h') && (!off('t') || Math.random() < 0.5),
        p = at(rnd(-0.38, 0.38), 0.68, f ? rnd(1.35, 1.6) : rnd(-1.6, -1));
      h.spark(p.x, p.y, p.z, vx, vz);
    }
  }
}
