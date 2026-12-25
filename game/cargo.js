// Новые машины из архива владельца: у каждой свой файл assets/cars/<код>.glb (собирает tools/blender/blink.py, размеры в carnew.js).
// Файл читается, только когда машина нужна: стоит в гараже, едет соперником или у друга в комнате. Лишние освобождают память
import * as T from 'three';

const KEEP0 = 5, // сколько машин гаража держать целиком: своя, соседние и недавние
  KEEP1 = 8; // сколько соперников
let W = null,
  n = 0;
const wait = new Map(),
  P = new Map(), // «код|ступень» → посылка
  ask = new Map(); // то же → обещание
const post = m =>
  new Promise((ok, no) => {
    if (!W) {
      W = new Worker(new URL('./carwork.js', import.meta.url), { type: 'module' });
      W.onmessage = ({ data }) => {
        const [a, b] = wait.get(data.id);
        wait.delete(data.id);
        data.e ? b(Error(data.e)) : a(data);
      };
      W.onerror = e => {
        for (const [, b] of wait.values()) b(Error('поток машин: ' + (e.message || '')));
        wait.clear();
      };
    }
    wait.set(++n, [ok, no]);
    W.postMessage({ ...m, id: n });
  });

const KEY = { POSITION: 'position', NORMAL: 'normal', _AO: '_ao', COLOR_0: 'color', TEXCOORD_0: 'uv' };
// посылка: list детали кузова [сетка, ступень, панель, материал], wheel[ступень][ось] детали колеса, tex лист картинок
function unpack(id, lod, { out, img }) {
  const list = [],
    wheel = [0, 1, 2].map(() => [[], []]),
    kit = new Map(); // обвес мастерской: «sl6» → [[материал, сетка]]
  for (const o of out) {
    const g = new T.BufferGeometry();
    for (const k in KEY) {
      const a = o.a[k];
      if (a) g.setAttribute(KEY[k], a.st && a.st != a.z ? new T.InterleavedBufferAttribute(new T.InterleavedBuffer(a.d, a.st), a.z, 0, a.u) : new T.BufferAttribute(a.d, a.z, a.u));
    }
    g.setIndex(new T.BufferAttribute(o.a.index.d, 1));
    const m = new T.Mesh(g);
    m.name = o.name;
    m.position.fromArray(o.p);
    m.scale.setScalar(o.s);
    const kt = /^L0_Zk([a-z]{2}\d+)_([a-z]+\d?)$/.exec(o.name);
    if (kt) {
      (kit.get(kt[1]) || kit.set(kt[1], []).get(kt[1])).push([kt[2], m]);
      continue;
    }
    const [, l, z, ax, c] = /^L(\d)_Z([a-z]*)(\d?)_([a-z]+\d?)$/.exec(o.name);
    if (ax) wheel[l][ax].push([m, z, c]);
    else list.push([m, +l, 'Z' + z, c]);
  }
  let tex = null;
  const b = img.sheet || img.small;
  if (b) {
    tex = new T.Texture(b);
    tex.flipY = false;
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
  }
  return { id, lod, list, wheel, kit, tex, use: 0, at: performance.now() };
}
export const Cargo = {
  // посылка, если она уже здесь. Полная годится и сопернику
  get: (id, lod = 0) => P.get(id + '|0') || (lod ? P.get(id + '|1') : null) || null,
  need(id, lod = 0) {
    const k = id + '|' + (lod ? 1 : 0),
      h = Cargo.get(id, lod);
    if (h) {
      h.at = performance.now();
      return Promise.resolve(h);
    }
    if (!ask.has(k))
      ask.set(
        k,
        post({ url: new URL('assets/cars/' + id + '.glb', document.baseURI).href, lod: lod ? 1 : 0 })
          .then(d => {
            const p = unpack(id, lod ? 1 : 0, d);
            P.set(k, p);
            return p;
          })
          .finally(() => ask.delete(k)),
      );
    return ask.get(k);
  },
  // вид машины взял посылку и вернул её: пока держит хоть один, из памяти её не выбросят
  hold: p => void (p.use++, (p.at = performance.now())),
  free: p => void (p.use = Math.max(0, p.use - 1)),
  // лишнее из памяти: сперва то, что дольше всех не нужно
  tidy() {
    for (const [z, max] of [[0, KEEP0], [1, KEEP1]]) {
      const L = [...P].filter(([, p]) => p.lod == z && !p.use).sort((a, b) => a[1].at - b[1].at);
      let n = [...P.values()].filter(p => p.lod == z).length;
      for (const [k, p] of L) {
        if (n-- <= max) break;
        P.delete(k);
        for (const m of [...p.list.map(q => q[0]), ...[...p.kit.values()].flat().map(q => q[1]), ...p.wheel.flat(2).map(q => q[0])]) m.geometry.dispose();
        if (p.tex) {
          p.tex.dispose();
          p.tex.image.close?.();
        }
      }
    }
  },
  all: P,
};
