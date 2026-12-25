// Настоящие поверхности города: асфальт, плитка, кирпич, штукатурка, кровля. Два набора слоёв: земля и стены, в каждом картинка цвета и картинка наклонов.
// Файлы assets/tex/*.bc уже сжаты для видеокарты (BC7 и BC5) и разложены по ступеням чёткости, собирает их tools/tex/build.py.
// На загрузке читаются только мелкие ступени (один файл на набор), чёткие досылаются в меню и на ходу полосами по кусочку за кадр: рывка нет.
// Сжатие недоступно: берутся обычные картинки по 1024 точки. Лёгкий режим сюда не заходит, у него прежние простые материалы
import * as T from 'three';
import { TEXMAP as M } from './texmap.js';
const DIR = 'assets/tex/',
  STRIP = 1 << 20; // сколько байт уходит в видеокарту за один вызов
// номера слоёв в наборе: g земля города, w стены, les и другие: земля открытых карт
// alias: какой слой набора встаёт вместо отсутствующего (у берега вместо мшистой скалы известняк)
export const layers = (k, alias = {}) => {
  const o = Object.fromEntries((M[k] || M.g).L.map((q, i) => [q.k, i]));
  for (const a in alias) o[a] = o[alias[a]];
  return o;
};
export const LG = layers('g'),
  LW = layers('w');
const f = v => (+v).toFixed(4),
  arr = (t, n, L) => `const ${t} ${n}[${L.length}]=${t}[${L.length}](${L.join()});`,
  lum = m => m[0] * 0.2126 + m[1] * 0.7152 + m[2] * 0.0722;
export const HAVE = { bc: false }; // умеет ли видеокарта сжатые картинки: узнаём при первом наборе
const holder = () => {
  const t = new T.Texture();
  t.isDataArrayTexture = true;
  return t;
};
export const TX = { gc: { value: holder() }, gn: { value: holder() }, wc: { value: holder() }, wn: { value: holder() } };
export const groundU = u => ((u.tGc = TX.gc), (u.tGn = TX.gn), u),
  wallU = u => ((u.tWc = TX.wc), (u.tWn = TX.wn), u);
// слово шейдера: цвет слоя относительно его среднего (умножается на краску дома), наклон в метрах вдоль и поперёк
export const groundWords = k => {
  const L = (M[k] || M.g).L;
  return `uniform sampler2DArray tGc,tGn;${arr('vec3', 'GM', L.map(q => `vec3(${q.m.map(v => f(1 / v)).join()})`))}${arr('float', 'GI', L.map(q => f(1 / lum(q.m))))}${arr('float', 'GZ', L.map(q => f(1 / q.s)))}
vec4 grC(int l,vec2 p,vec2 dx,vec2 dy){float s=GZ[l];return textureGrad(tGc,vec3(p*s,float(l)),dx*s,dy*s);}
vec2 grN(int l,vec2 p,vec2 dx,vec2 dy){float s=GZ[l];return textureGrad(tGn,vec3(p*s,float(l)),dx*s,dy*s).rg*2.-1.;}
`;
};
export const GROUND = groundWords('g');
export const WALL = `uniform sampler2DArray tWc,tWn;${arr('vec3', 'WM', M.w.L.map(q => `vec3(${q.m.map(v => f(1 / v)).join()})`))}${arr('float', 'WI', M.w.L.map(q => f(1 / lum(q.m))))}${arr('float', 'WZ', M.w.L.map(q => f(1 / q.s)))}
vec4 waC(int l,vec2 p,vec2 dx,vec2 dy){float s=WZ[l];return textureGrad(tWc,vec3(p*s,float(l)),dx*s,dy*s);}
vec2 waN(int l,vec2 p,vec2 dx,vec2 dy){float s=WZ[l];return textureGrad(tWn,vec3(p*s,float(l)),dx*s,dy*s).rg*2.-1.;}
`;
const read = async p => {
  const q = await fetch(DIR + p);
  if (!q.ok) throw Error(p + ' ' + q.status);
  return q;
};
// чтение больших файлов в своём потоке: сборка тридцати мегабайт в одну память останавливала бы кадр
const WORK = `onmessage=async({data:{id,u}})=>{try{const q=await fetch(u);if(!q.ok)throw Error(q.status);const b=await q.arrayBuffer();postMessage({id,b},[b]);}catch(e){postMessage({id,e:String(e)});}}`;

export class Surfaces {
  // sets: набор земли и набор стен, у каждой карты свои
  constructor(r, sets = ['g', 'w']) {
    const gl = (this.gl = r.getContext());
    this.r = r;
    this.Q = []; // полосы, которые ждут отправки
    this.L = []; // файлы, которые ещё не прочитаны
    this.busy = 0;
    this.sent = this.all = 0;
    const b7 = gl.getExtension('EXT_texture_compression_bptc'),
      b5 = gl.getExtension('EXT_texture_compression_rgtc');
    this.bc = HAVE.bc = !!(b7 && b5) && !window.__nobc;
    const an = gl.getExtension('EXT_texture_filter_anisotropic'),
      mx = an ? gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
    const mk = (N, n, fmt, a) => {
      const t = gl.createTexture();
      r.state.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(N) + 1, fmt, N, N, n);
      const p = (k, v) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
      p(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      p(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      p(gl.TEXTURE_WRAP_S, gl.REPEAT);
      p(gl.TEXTURE_WRAP_T, gl.REPEAT);
      if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(a, mx));
      return t;
    };
    this.K = sets.map((k, j) => {
      const m = M[k],
        at = j ? 'w' : 'g', // место в шейдере
        N = this.bc ? m.size : 1024,
        n = m.L.length,
        an = j ? 8 : 12,
        F = this.bc ? [b7.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT, b5.COMPRESSED_RED_GREEN_RGTC2_EXT] : [gl.SRGB8_ALPHA8, gl.RGBA8],
        e = { k, m, N, n, F, t: F.map(q => mk(N, n, q, an)), top: 0, need: {} };
      ['c', 'n'].forEach((q, i) => (r.properties.get(TX[at + q].value).__webglTexture = e.t[i]));
      return e;
    });
    r.state.unbindTexture();
  }
  // одна ступень одного слоя целиком или полосой: y и h в точках
  put(e, i, lv, l, y, h, d) {
    const { gl, r } = this,
      w = Math.max(1, e.N >> lv);
    r.state.bindTexture(gl.TEXTURE_2D_ARRAY, e.t[i]);
    gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, lv, 0, y, l, w, h, 1, e.F[i], d);
  }
  base(e, lv) {
    const { gl, r } = this;
    e.top = lv;
    for (const t of e.t) {
      r.state.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_BASE_LEVEL, lv);
    }
  }
  // мелкие ступени: без них город рисовать нельзя
  async start() {
    if (!this.bc) return this.plain();
    const t0 = performance.now();
    await Promise.all(
      this.K.map(async e => {
        const b = new Uint8Array(await (await read(e.k + '_lo.bc')).arrayBuffer()),
          s = Math.log2(e.N / e.m.lo);
        let o = 0;
        for (let i = 0; i < 2; i++)
          for (let l = 0; l < e.n; l++)
            for (let q = e.m.lo, lv = s; q >= 1; q >>= 1, lv++) {
              const z = Math.max(1, q >> 2) ** 2 * 16;
              this.put(e, i, lv, l, 0, q, b.subarray(o, o + z));
              o += z;
            }
        this.base(e, s);
      }),
    );
    this.r.state.unbindTexture();
    // чёткие ступени по очереди: сначала средние у всех слоёв, потом самые мелкие зёрна дороги
    for (const top of [2048, 4096])
      for (const e of this.K) {
        if (top > e.N) continue;
        const lv0 = Math.log2(e.N / top),
          sizes = top == 4096 ? [4096] : [2048, 1024];
        e.need[lv0] = e.n;
        e.m.L.forEach((q, l) => this.L.push({ e, l, lv0, sizes, p: `${q.k}_${top == 4096 ? '4k' : '2k'}.bc` }));
        this.all += e.n * sizes.reduce((a, s) => a + (s >> 2) ** 2 * 32, 0);
      }
    const url = URL.createObjectURL(new Blob([WORK], { type: 'text/javascript' }));
    this.w = new Worker(url);
    this.w.onmessage = ({ data: { id, b, e } }) => {
      this.busy--;
      const q = this.wait.get(id);
      this.wait.delete(id);
      if (e) return console.warn('поверхность не прочиталась: ' + q.p + ' ' + e); // останется помягче, игра идёт дальше
      const d = new Uint8Array(b);
      let o = 0;
      for (const s of q.sizes)
        for (let i = 0; i < 2; i++) {
          const row = (s >> 2) * 16,
            n = Math.max(1, Math.floor(STRIP / row));
          for (let y = 0; y < s >> 2; y += n) {
            const h = Math.min(n, (s >> 2) - y);
            this.Q.push([q, i, Math.log2(q.e.N / s), y * 4, h * 4, d.subarray(o + y * row, o + (y + h) * row)]);
          }
          o += row * (s >> 2);
        }
      this.Q.at(-1).end = q;
    };
    this.wait = new Map();
    this.id = 0;
    this.ms = performance.now() - t0; // для замеров загрузки
  }
  // раз в кадр: сколько байт отправить сейчас
  tick(bytes = 2 << 20) {
    if (this.done || !this.w) return;
    while (this.L.length && this.busy < 2 && this.Q.length < 64) {
      const q = this.L.shift(),
        id = ++this.id;
      this.wait.set(id, q);
      this.busy++;
      this.w.postMessage({ id, u: new URL(DIR + q.p, location.href).href });
    }
    let n = 0;
    while (this.Q.length && n < bytes) {
      const q = this.Q.shift(),
        [{ e, l, lv0 }, i, lv, y, h, d] = q;
      this.put(e, i, lv, l, y, h, d);
      n += d.length;
      if (q.end && !--e.need[lv0]) this.base(e, lv0);
    }
    if (n) {
      this.sent += n;
      this.r.state.unbindTexture();
    }
    if (!this.Q.length && !this.L.length && !this.busy) {
      this.done = true;
      this.w.terminate();
    }
  }
  // всё сразу: для проверок, где снимок делают на первой секунде
  async full() {
    while (!this.done && this.w) {
      this.tick(64 << 20);
      await new Promise(q => setTimeout(q, 1));
    }
  }
  // без сжатия: листы по четыре картинки в ряд
  async plain() {
    const { gl, r } = this;
    await Promise.all(
      this.K.flatMap(e =>
        ['c', 'n'].map(async (q, i) => {
          const b = await (await read(`${e.k}_${q}.webp`)).blob();
          for (let l = 0; l < e.n; l++) {
            const m = await createImageBitmap(b, (l % 4) * 1024, (l >> 2) * 1024, 1024, 1024, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
            r.state.bindTexture(gl.TEXTURE_2D_ARRAY, e.t[i]);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
            gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, 1024, 1024, 1, gl.RGBA, gl.UNSIGNED_BYTE, m);
            m.close();
          }
          r.state.bindTexture(gl.TEXTURE_2D_ARRAY, e.t[i]);
          gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        }),
      ),
    );
    r.state.unbindTexture();
    this.done = true;
  }
}
