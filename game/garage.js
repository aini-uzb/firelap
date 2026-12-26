// Гараж новых машин: привозит машину к витрине без рывка, подбирает новых соперников на заезд и убирает лишнее из памяти.
// Порядок всегда один: файл (cargo.js) → сборка вида → шейдеры → видеопамять по кусочку за кадр. Только потом машину видно
import { CARS, LIVE } from './car.js';
import { Cargo } from './cargo.js';
import { voice } from './ready.js';
import { LOW } from './gfx.js';

const HOLD = LOW ? 2 : 4, // собранных новых машин в гараже: своя, две соседние и прошлая
  RIVALS = LOW ? 2 : 4, // мест на решётке, которые занимают новые машины
  LINE = LOW ? 3 : 7; // собранных соперников держим между заездами
const frame = () => new Promise(q => setTimeout(q, 8));
export class Garage {
  // g: слова main.js: pvs, views, RV, RC, RCs, make(i), rival(i, цвет), BR, cam, scene, rt, snd, menu()
  constructor(g) {
    this.g = g;
    this.seen = new Map(); // номер машины → когда нужна была в последний раз
    this.jobs = new Map();
    this.rv = new Map(); // код → вид соперника
    this.base = g.views.slice(1, 8); // места прежних соперников
    this.next = null;
    this.wait = null; // решётка ещё собирается
  }
  here(i) {
    return !CARS[i]?.ext || !!this.g.pvs[i];
  }
  // машина целиком для гаража. Второй такой же запрос ждёт первого
  bring(i) {
    this.seen.set(i, performance.now());
    if (this.here(i)) return Promise.resolve(true);
    if (!this.jobs.has(i))
      this.jobs.set(
        i,
        (async () => {
          const c = CARS[i],
            // файл держим с той же минуты, как он пришёл: пока готовится голос мотора, быстрое листание гаража выбрасывало его из памяти, и машина не появлялась
            got = Cargo.need(c.id, 0).then(p => (Cargo.hold(p), p));
          try {
            await Promise.all([got, window.__test || !this.g.snd.ready ? 0 : voice(this.g.snd, c.snd || c.id)]);
            if (!this.g.pvs[i]) {
              const v = this.g.make(i);
              v.root.visible = false;
              await this.warm(v);
            }
          } finally {
            got.then(Cargo.free, () => {});
          }
          return true;
        })()
          .catch(e => (console.error('машина ' + CARS[i].id + ': ' + (e.stack || e)), false))
          .finally(() => this.jobs.delete(i)),
      );
    return this.jobs.get(i);
  }
  // шейдеры и видеопамять до первого показа: кадр при этом не ждёт
  async warm(v) {
    const { BR, cam, scene, rt } = this.g;
    if (!BR) return;
    const P = BR.world(v.root, cam, scene, rt());
    if (P.length) await BR.wait(P);
    const L = [];
    v.root.traverse(o => o.isMesh && o.geometry && !o.isInstancedMesh && L.push(o));
    let A = [],
      n = 0;
    const seen = new Set();
    for (const o of L) {
      for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) {
        const k = a?.isInterleavedBufferAttribute ? a.data : a;
        if (k && !seen.has(k)) seen.add(k), (n += k.array.byteLength);
      }
      if (o.material.map && !seen.has(o.material.map)) seen.add(o.material.map), (n += 4e6);
      A.push(o);
      if (n < 9e5) continue;
      BR.show(A, cam, scene);
      A = [];
      n = 0;
      await frame();
    }
    if (A.length) BR.show(A, cam, scene);
  }
  // пока игрок смотрит на машину, готовим соседние
  near(L) {
    clearTimeout(this.t);
    this.t = setTimeout(async () => {
      for (const i of L) {
        if (!this.g.menu()) return;
        if (i != null && !this.here(i)) await this.bring(i);
      }
    }, 260);
  }
  // убрать давно не нужные. cur на витрине
  tidy(cur) {
    const p = this.g.pvs,
      L = Object.keys(p)
        .map(Number)
        .filter(i => CARS[i].ext && i !== cur && p[i])
        .sort((a, b) => (this.seen.get(b) || 0) - (this.seen.get(a) || 0));
    for (const i of L.slice(HOLD)) {
      p[i].dispose();
      delete p[i];
    }
    Cargo.tidy();
  }

  // ---------- соперники
  // кто выедет: L [[место 0…6, номер машины, цвет]], пусто это прежний состав. Собирается заранее, на решётку встаёт в apply
  line(L) {
    const job = (async () => {
      const out = [];
      for (const [s, i, col] of L) {
        const c = CARS[i];
        try {
          await Cargo.need(c.id, 1);
          let v = this.rv.get(c.id);
          if (!v) {
            v = this.g.rival(i, col);
            v.root.visible = false;
            this.rv.set(c.id, v);
            v.merge();
            v.prep();
            await this.warm(v);
          }
          v.at_ = performance.now();
          out.push([s, i, col ?? c.col, v]);
        } catch (e) {
          console.error('соперник ' + c.id + ': ' + (e.stack || e)); // место останется за прежней машиной
        }
        await frame();
      }
      this.next = out;
    })();
    const w = (this.wait = job.finally(() => {
      if (this.wait === w) this.wait = null;
    }));
    return w;
  }
  // случайный состав для свободного заезда: до RIVALS новых машин, своей среди них нет
  pick(me, n = 7) {
    const L = LIVE.filter(c => c.ext && CARS.indexOf(c) !== me),
      S = Array.from({ length: n }, (_, i) => i),
      out = [];
    while (L.length && S.length && out.length < Math.min(RIVALS, Math.ceil(n * 0.6))) {
      const c = L.splice((Math.random() * L.length) | 0, 1)[0],
        s = S.splice((Math.random() * S.length) | 0, 1)[0];
      out.push([s, CARS.indexOf(c), c.cols?.length && Math.random() < 0.6 ? c.cols[(Math.random() * c.cols.length) | 0] : c.col]);
    }
    return out;
  }
  apply() {
    if (!this.next) return;
    const { views, RV, RC, RCs, hex, RV0 } = this.g,
      N = this.next;
    this.next = null;
    for (let s = 0; s < this.base.length; s++) {
      const e = N.find(q => q[0] === s),
        v = e ? e[3] : this.base[s];
      if (views[s + 1] !== v) views[s + 1].root.visible = false;
      views[s + 1] = v;
      RV[s] = e ? [e[1], e[2], null, RV0[s][3]] : [...RV0[s]];
      RC[s] = RV[s][1];
      RCs[s] = hex(RC[s]);
      v.p1.color.setHex(RC[s]);
    }
    const L = [...this.rv].filter(([, v]) => !views.includes(v)).sort((a, b) => b[1].at_ - a[1].at_);
    for (const [k, v] of L.slice(Math.max(0, LINE - (this.rv.size - L.length)))) {
      this.rv.delete(k);
      v.dispose();
    }
    Cargo.tidy();
  }
}
