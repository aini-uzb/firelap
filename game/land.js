// Открытая карта: холмы, озёра и дорога из lands.js, собранные в мир. Рельеф считает ground.js, краски в landmat.js, ограда в rails.js, обустройство трассы в stage.js, постройки и участки в hamlet.js.
// Земля это пять сеток на всю карту: плитки по 160 м, чем дальше от камеры, тем реже, высоту берёт шейдер из картинки. Дорога, обочина и поребрик режутся на куски по длине, рисуются только видимые
import * as T from 'three';
import { U, fx, LITE, RICH, ULTRA } from './gfx.js';
import { field, FS } from './ground.js';
import { landMats } from './landmat.js';
import { rails, OFF, SOUND, LEN } from './rails.js';
import { stage } from './stage.js';
import { hamlet } from './hamlet.js';
import { within } from './lands.js';
import { scatter, scatLoad } from './scat.js';
import { forest } from './world.js';
import { forkRoad, forkGrass, forkTrees } from './forkroad.js';
import { adit, forkSide } from './forks.js';
import { HALF, frame, locate, groundY, noise, rng, clamp, lerp, sstep, kerbAt, outside } from './sim.js';
const pause = () => new Promise(q => setTimeout(q, 0)),
  FR = new T.Frustum(),
  PM = new T.Matrix4(),
  hf = T.DataUtils.toHalfFloat;
// длинная сетка, у которой рисуются только куски, попавшие в кадр: L список { s, c, b } начало и число номеров, шар вокруг
export function chunks(o, L, far = 1e9) {
  const M = (o.multi = { s: new Int32Array(L.length), c: new Int32Array(L.length), n: 0 }),
    pick = c => {
      FR.setFromProjectionMatrix(PM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
      const e = U.cam.value;
      let n = 0;
      for (const q of L)
        if (FR.intersectsSphere(q.b) && Math.hypot(q.b.center.x - e.x, q.b.center.z - e.z) < far + q.b.radius) {
          M.s[n] = q.s * 4;
          M.c[n++] = q.c;
        }
      M.n = n;
    };
  o.frustumCulled = false;
  o.onBeforeRender = (r, s, c) => pick(c);
  o.onBeforeShadow = (r, o, c, sc) => pick(sc);
  return o;
}
export async function buildLand(trk, A, Q) {
  const D = trk.land,
    SEA = D.sea,
    S = new T.Group(),
    R = rng(4242),
    { N, ds, L } = trk,
    Y = new T.Vector3(0, 1, 0),
    V = (x, y, z) => new T.Vector3(x, y, z),
    WI = i => ((i % N) + N) % N,
    TUN = trk.tunnels,
    GAL = (trk.gals = (D.galleries || []).map(([a, p, b, q]) => ({ s0: trk.vs[a] + p, len: trk.vs[b] + q - trk.vs[a] - p }))), // скальные галереи: свет ламп на дороге тот же, что в тоннеле
    cells = []; // [сетка, x, z, с какого расстояния не видна]
  const add = (m, c, r) => {
    if (c) m.castShadow = true;
    if (r) m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    S.add(m);
    return m;
  };
  scatLoad(); // камни читаются, пока считается рельеф
  // ---------- рельеф
  const G = field(trk),
    { W: FW, Hh: FH, H, Dd, NI, CX, CZ, hAt, dAt } = G,
    sx = FW * FS,
    sz = FH * FS;
  await pause();
  // ближайшая точка дороги для любой клетки карты: от дороги расходится волной по сетке 5 м
  const KW = FW >> 1,
    KH = FH >> 1,
    KS = FS * 2,
    kx = a => (a + 0.5 - KW / 2) * KS + CX,
    kz = b => (b + 0.5 - KH / 2) * KS + CZ,
    NF = new Int16Array(KW * KH).fill(-1),
    DF = new Float32Array(KW * KH).fill(1e9);
  {
    for (let b = 0; b < KH; b++)
      for (let a = 0; a < KW; a++) {
        const n = NI[b * 2 * FW + a * 2];
        if (n) ((NF[b * KW + a] = Math.abs(n) - 1), (DF[b * KW + a] = Dd[b * 2 * FW + a * 2]));
      }
    const see = (o, x, z, q) => {
      const n = NF[q];
      if (n < 0) return;
      const d = Math.hypot(x - trk.x[n], z - trk.z[n]);
      if (d < DF[o]) ((DF[o] = d), (NF[o] = n));
    };
    for (let r = 0; r < 2; r++) {
      for (let b = 0; b < KH; b++)
        for (let a = 0; a < KW; a++) {
          const o = b * KW + a;
          if (DF[o] < 99) continue;
          const x = kx(a),
            z = kz(b);
          if (a) see(o, x, z, o - 1);
          if (b) (see(o, x, z, o - KW), a && see(o, x, z, o - KW - 1), a < KW - 1 && see(o, x, z, o - KW + 1));
        }
      for (let b = KH - 1; b >= 0; b--)
        for (let a = KW - 1; a >= 0; a--) {
          const o = b * KW + a;
          if (DF[o] < 99) continue;
          const x = kx(a),
            z = kz(b);
          if (a < KW - 1) see(o, x, z, o + 1);
          if (b < KH - 1) (see(o, x, z, o + KW), a && see(o, x, z, o + KW - 1), a < KW - 1 && see(o, x, z, o + KW + 1));
        }
    }
  }
  const kc = (x, z) => clamp(((z - CZ) / KS + KH / 2) | 0, 0, KH - 1) * KW + clamp(((x - CX) / KS + KW / 2) | 0, 0, KW - 1),
    farD = (x, z) => DF[kc(x, z)];
  trk.near = (x, z) => NF[kc(x, z)];
  // высота, на которой едут: в тоннеле это дорога, а не гора над ней
  const gAt = !TUN.length
    ? hAt
    : (x, z) => {
        const d = dAt(x, z);
        if (d < 24) {
          const n = G.near(x, z),
            i = Math.abs(n) - 1;
          if (n && within(L, TUN, i * ds) > -5 && d < (n > 0 ? trk.wl[i] : trk.wr[i]) + 2.2) return trk.y[i];
        }
        return hAt(x, z);
      };
  await pause();
  const F = [];
  for (let i = 0; i < N; i++) F.push(frame(trk, i * ds, {}));
  const straight = i => {
    const s = WI(i) * ds;
    return s < 190 || s > L - 150;
  };
  // наклон и вода в точке
  const upAt = (x, z) => {
    const e = 3,
      a = hAt(x - e, z) - hAt(x + e, z),
      b = hAt(x, z - e) - hAt(x, z + e);
    return (2 * e) / Math.hypot(a, 2 * e, b);
  };
  // ---------- участки: что посеяно и что растёт. K: хвоя, пшеница, лаванда, голая земля
  const K = new Uint8Array(KW * KH * 4),
    vine = new Uint8Array(KW * KH), // виноградники: ряды кустов ставит coast.js
    // у каких участков поля: до какого числа лаванда, пшеница, виноград
    CROP = { farm: [0, 0.62, 0], lavender: [0.78, 0.9, 0], field: [0.34, 0.8, 0], vine: [0, 0.12, 0.92], grove: [0, 0.2, 0.42], plain: [0, 0, 0] };
  {
    const h1 = q => {
      const v = Math.sin(q * 127.1 + 3.7) * 43758.5453;
      return v - Math.floor(v);
    };
    for (let b = 0; b < KH; b++)
      for (let a = 0; a < KW; a++) {
        const o = b * KW + a,
          n = NF[o],
          x = kx(a),
          z = kz(b),
          d = DF[o],
          p = o * 4;
        const zn = n >= 0 ? trk.zone(n * ds) : null,
          pine = noise(x / 260 + 50, z / 260) + 0.18 * noise(x / 40, z / 40 + 9);
        K[p] = 255 * (d < 150 && zn ? (zn.t.filter(t => t > 3).length / zn.t.length > 0.5 ? 1 : 0) : pine > 0.02 ? 1 : 0);
        if (!zn || d > 260) continue;
        const lf = (x - trk.x[n]) * trk.tz[n] - (z - trk.z[n]) * trk.tx[n] > 0,
          w = lf ? trk.wl[n] : trk.wr[n],
          h = H[b * 2 * FW + a * 2];
        if (CROP[zn.id]) {
          // поле: кусок дороги метров в двести, межа между соседними, свой край
          const s = n * ds,
            c = Math.floor(s / 210),
            u = s / 210 - c,
            q = h1(c * 2 + (lf ? 1 : 0) + (zn.id == 'farm' ? 40 : 0)),
            [lv, wh, vn] = CROP[zn.id],
            edge = Math.min(u, 1 - u) * 210 - 4,
            dep = 70 + 130 * h1(q * 91),
            k = clamp(edge / 3, 0, 1) * clamp((d - w - 6) / 3, 0, 1) * clamp((dep - d) / 4, 0, 1) * (h > SEA + 1.5 ? 1 : 0);
          const t = q < lv ? 2 : q < wh ? 1 : q < vn ? 3 : 0;
          if (t) K[p + t] = (t == 3 ? 150 : 255) * k;
          if (t == 3 && k > 0.9) vine[o] = 1;
          // просёлок по меже
          if (d < dep + 6 && d > w + 3 && t != 3) K[p + 3] = 200 * clamp((2.5 - Math.abs(Math.min(u, 1 - u) * 210)) / 1.5, 0, 1);
        }
      }
  }
  await pause();
  // ---------- деревья: густота по участку у дороги, дальше леса и поляны
  const trees = [],
    lake = (x, z) => hAt(x, z) < SEA + 0.9,
    clear = []; // круги, где деревьев не надо: дома, виды на воду. [x, z, r]
  const plan = hamlet.plan?.({ D, trk, F, hAt, dAt, farD, upAt, L, ds, N, SEA, clear, K, kc, vine, KW, KH, kx, kz, zone: trk.zone, R: rng(911) });
  const shut = new Map(),
    CK = 60;
  for (const c of clear)
    for (let a = Math.floor((c[0] - c[2]) / CK); a <= (c[0] + c[2]) / CK; a++)
      for (let b = Math.floor((c[1] - c[2]) / CK); b <= (c[1] + c[2]) / CK; b++) {
        const k = a * 4096 + b;
        (shut.get(k) || shut.set(k, []).get(k)).push(c);
      }
  const busy = (x, z) => (shut.get(Math.floor(x / CK) * 4096 + Math.floor(z / CK)) || []).some(c => (x - c[0]) ** 2 + (z - c[1]) ** 2 < c[2] * c[2]);
  {
    const st = Q.lo ? 13 : 8.4,
      nx = Math.floor(sx / st),
      nz = Math.floor(sz / st);
    for (let b = 0; b < nz; b++)
      for (let a = 0; a < nx; a++) {
        const x = CX - sx / 2 + (a + R()) * st,
          z = CZ - sz / 2 + (b + R()) * st,
          r = R(),
          c = kc(x, z),
          d = DF[c] < 100 ? dAt(x, z) : DF[c];
        // вдали лес реже: издалека видна только сплошная зелень
        let den = 0,
          k = 0,
          s = 0;
        const fo = noise(x / 210 + 3, z / 210) + 0.45 * noise(x / 70, z / 70 + 5);
        if (d < 130) {
          const n = NF[c],
            zn = trk.zone(n * ds),
            lf = (x - trk.x[n]) * trk.tz[n] - (z - trk.z[n]) * trk.tx[n] > 0,
            w = lf ? trk.wl[n] : trk.wr[n];
          if (d < w + 5.2 || (straight(n) && d < 58)) continue;
          den = zn.den * (0.62 + 0.9 * clamp(fo + 0.35, 0, 1)) * (d < w + 9 ? 0.7 : 1) * (zn.den > 0.9 && d > w + 22 ? 0.5 : 1); // глубину чащи с дороги не видно
          if (D.shore && lf && zn.like != 'mount' && d > w + 7 && D.steep(z) < 0.5 && D.shore(x, z) < 190) den *= 0.13; // к морю вид открыт
          k = zn.t[(R() * zn.t.length) | 0];
          s = 0.62 + R() * 0.62 + (zn.den > 1 ? 0.1 : 0);
        }
        const m = d < 130 ? sstep(85, 130, d) : 1;
        if (R() < m) {
          den = sstep(-0.12, 0.3, fo) * (d < 420 ? 0.62 : d < 900 ? 0.4 : 0.24);
          const con = K[c * 4] > 127,
            q = R();
          k = con ? (q < 0.7 ? 4 + ((R() * 2) | 0) : q < 0.88 ? 3 : (R() * 3) | 0) : q < 0.72 ? (R() * 3) | 0 : q < 0.9 ? 3 : 4;
          s = 0.74 + R() * 0.52 + (d > 420 ? 0.22 : 0);
        }
        if (r > den || K[c * 4 + 1] + K[c * 4 + 2] + K[c * 4 + 3] > 40 || lake(x, z) || upAt(x, z) < 0.8 || busy(x, z)) continue;
        trees.push({ x, z, k, s, r: R() * 6.28, t: R() });
      }
    // посаженные нарочно: пальмы набережной, деревья на площади
    for (const t of plan?.trees || []) trees.push({ ...t, r: R() * 6.28, t: R() });
    for (const t of forkTrees(trk, hAt)) trees.push({ ...t, r: R() * 6.28, t: R() }); // остров развилки
    // кусты у ограды
    for (let i = 0; i < (Q.lo ? 1600 : 5200) * (D.bush ?? 1); i++) {
      const f = frame(trk, R() * L, {}),
        sd = R() < 0.5 ? 1 : -1,
        d = ((sd > 0 ? f.wl : f.wr) + 2.6 + R() * R() * 26) * sd,
        x = f.x + f.tz * d,
        z = f.z - f.tx * d;
      if (straight(f.i) || !trk.solidAt(f.s) || dAt(x, z) < Math.abs(d) - 3 || lake(x, z) || upAt(x, z) < 0.76 || K[kc(x, z) * 4 + 1] + K[kc(x, z) * 4 + 2] > 40 || busy(x, z)) continue;
      trees.push({ x, z, k: R() < 0.62 ? 6 : 7, s: 0.7 + R() * 0.9, r: R() * 6.28, t: R() });
    }
    for (const t of trees) t.y = hAt(t.x, t.z) - 0.14;
  }
  await pause();
  // ---------- картинки рельефа: uF высота двумя числами, трава, кроны; uM наклон; uK участки
  const tex = (d, w, h, f, t, mip) => {
      const x = new T.DataTexture(d, w, h, f, t);
      x.magFilter = T.LinearFilter;
      x.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter;
      x.generateMipmaps = !!mip;
      if (mip) x.anisotropy = 4;
      x.needsUpdate = true;
      return x;
    },
    uF = { value: null },
    uM = { value: null },
    uK = { value: tex(K, KW, KH, T.RGBAFormat, T.UnsignedByteType) };
  {
    const cv = new Float32Array(FW * FH);
    for (const t of trees) {
      if (t.k > 5) continue;
      const r = (A.trees[t.k].R * t.s * 0.66) / FS,
        gx = (t.x - CX) / FS + FW / 2 - 0.5,
        gz = (t.z - CZ) / FS + FH / 2 - 0.5;
      for (let b = Math.max(0, Math.ceil(gz - r)); b <= Math.min(FH - 1, gz + r); b++)
        for (let a = Math.max(0, Math.ceil(gx - r)); a <= Math.min(FW - 1, gx + r); a++) {
          const q = 1 - ((a - gx) ** 2 + (b - gz) ** 2) / (r * r);
          if (q > 0) cv[b * FW + a] = 1 - (1 - cv[b * FW + a]) * (1 - q * 0.85);
        }
    }
    await pause();
    const f = new Uint16Array(FW * FH * 4),
      m = new Uint8Array(FW * FH * 2),
      one = hf(1),
      half = hf(0.34);
    // половинки: 0..1 с шагом 1/64, чтобы не считать девятнадцать миллионов раз
    const h64 = Array.from({ length: 65 }, (_, i) => hf(i / 64)),
      steps = new Map();
    for (let b = 0; b < FH; b++)
      for (let a = 0; a < FW; a++) {
        const o = b * FW + a,
          p = o * 4,
          h = H[o],
          c = Math.round(h / 8) * 8,
          n = NI[o],
          d = Dd[o];
        let hc = steps.get(c);
        if (hc === undefined) steps.set(c, (hc = hf(c)));
        f[p] = hc;
        f[p + 1] = hf(h - c);
        const nx = (H[o - (a ? 1 : 0)] - H[o + (a < FW - 1 ? 1 : 0)]) / (2 * FS),
          nz = (H[o - (b ? FW : 0)] - H[o + (b < FH - 1 ? FW : 0)]) / (2 * FS),
          l = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
        m[o * 2] = 127.5 + 127.5 * nx * l;
        m[o * 2 + 1] = 127.5 + 127.5 * nz * l;
        let g = l < 0.74 || h < SEA + 0.5 ? 0 : 1,
          cn = cv[o];
        if (n) {
          const i = Math.abs(n) - 1,
            w = n > 0 ? trk.wl[i] : trk.wr[i];
          if (trk.solidAt(i * ds)) {
            if (d < HALF + 1.6 || (w > HALF + 10.5 && d < w - 0.5)) g = 0;
            else if (d < w + 0.5) g = Math.min(g, 0.34);
            if (straight(i) && d < 46) g = d < w ? g : 0;
            g = forkGrass(trk, i, d, n > 0) ?? g; // остров и вторая дорога развилки
            // под дорогой и обочиной земля чуть ниже: их рисует своя сетка
            if (d < w + 6) cn = -1;
          }
        }
        // вход в тоннель: в склоне дыра, её закрывает портал
        if (n && TUN.length && d < 24) {
          const i = Math.abs(n) - 1,
            t = within(L, TUN, i * ds);
          if (t > -11 && t < 9 && d < (n > 0 ? trk.wl[i] : trk.wr[i]) + 2.2) ((cn = -2), (g = 0));
        }
        if (D.tuft && g) {
          const i = n ? Math.abs(n) - 1 : -1;
          g *= d < 110 ? D.tuft(a * FS, b * FS, i < 0 ? 99 : d - (n > 0 ? trk.wl : trk.wr)[i], i < 0 ? '' : trk.zone(i * ds).id, K[kc((a - FW / 2 + 0.5) * FS + CX, (b - FH / 2 + 0.5) * FS + CZ) * 4 + 3] / 255) : 0; // где трава не растёт: место, метров за оградой, участок, сколько здесь плитки
        }
        if (g == 1) g = 1 - 0.8 * Math.min(1, cn * 1.25);
        f[p + 2] = g === 1 ? one : g === 0 ? 0 : h64[(g * 64) | 0] || half;
        f[p + 3] = cn < -1.5 ? 0xc000 : cn < 0 ? 0xbc00 : h64[(cn * 64) | 0];
      }
    uF.value = tex(f, FW, FH, T.RGBAFormat, T.HalfFloatType);
    uM.value = tex(m, FW, FH, T.RGFormat, T.UnsignedByteType, 1);
  }
  await pause();
  const mouths = TUN.flatMap(q =>
      [q.s0 - 1, q.s0 + q.len + 1].map((s, i) => {
        // середина входа, направление дороги, полуширины, уклон, поперечный наклон, внутрь или наружу
        const f = frame(trk, s, {}),
          y = o => frame(trk, s + o, {}).y;
        return [f.x, f.y, f.z, f.tx, f.tz, f.wl + 0.45, f.wr + 0.45, (y(12) - y(-12)) / 24, f.bank, i ? 1 : -1];
      }),
    ),
    MT = landMats(A, D, { uF, uM, uK, CX, CZ, sx, sz, FS, mouths }, L, [...TUN, ...GAL]);
  // ---------- земля плитками. Соседние плитки разной густоты сходятся без щелей: к краю своего круга лишние точки сползают на места редкой сетки
  const TL = 160,
    CE = Q.lo ? [32, 16, 8, 4] : [64, 32, 16, 8, 4],
    RL = Q.lo ? [180, 560, 1100, 1e6] : [180, 560, 1060, 1800, 1e6],
    TX = Math.round(sx / TL),
    TZ = Math.round(sz / TL),
    mT = MT.ground('T'),
    tiles = CE.map((n, l) => {
      const P = [],
        I = [];
      for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) P.push(a, 0, b);
      for (let b = 0; b < n; b++)
        for (let a = 0; a < n; a++) {
          const o = b * (n + 1) + a;
          I.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2);
        }
      const g = new T.InstancedBufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      const it = new T.InstancedBufferAttribute(new Float32Array(TX * TZ * 4), 4);
      it.setUsage(T.DynamicDrawUsage);
      g.setAttribute('iT', it);
      g.instanceCount = 0;
      const o = new T.Mesh(g, mT);
      o.frustumCulled = false;
      o.customDepthMaterial = MT.depth;
      add(o, !Q.lo, 1);
      return { g, it, n, o };
    });
  let tx0 = 1e9,
    tz0 = 1e9;
  const tileUp = c => {
    if (Math.abs(c.x - tx0) + Math.abs(c.z - tz0) < 12) return;
    tx0 = c.x;
    tz0 = c.z;
    const n = CE.map(() => 0),
      x0 = CX - sx / 2 + FS / 2,
      z0 = CZ - sz / 2 + FS / 2;
    for (let b = 0; b < TZ; b++)
      for (let a = 0; a < TX; a++) {
        const x = x0 + a * TL,
          z = z0 + b * TL,
          dx = Math.max(x - c.x, c.x - x - TL, 0),
          dz = Math.max(z - c.z, c.z - z - TL, 0),
          d = Math.hypot(dx, dz) - 14; // запас: список собирается не каждый кадр
        let l = 0;
        while (d > RL[l]) l++;
        tiles[l].it.array.set([x, z, TL / CE[l], RL[l]], n[l]++ * 4);
      }
    tiles.forEach((t, l) => {
      t.g.instanceCount = n[l];
      t.it.clearUpdateRanges();
      t.it.addUpdateRange(0, n[l] * 4);
      t.it.needsUpdate = true;
    });
  };
  // ---------- за краем карты: предгорья и хребты
  {
    const RN = Q.lo ? 18 : 34, // линий за краем: у края чаще, вдали реже
      RK = (5800 - 34 * RN) / Math.pow(RN, 2.3),
      line = (c, s) => {
        const o = [],
          st = Q.lo ? 80 : 40,
          k = Math.round(s / st);
        for (let i = RN; i > 0; i--) o.push(c - s / 2 - 34 * i - Math.pow(i, 2.3) * RK);
        for (let i = 0; i <= k; i++) o.push(c - s / 2 + (i * s) / k);
        for (let i = 1; i <= RN; i++) o.push(c + s / 2 + 34 * i + Math.pow(i, 2.3) * RK);
        return o;
      },
      X = line(CX, sx),
      Z = line(CZ, sz),
      P = [],
      Nn = [],
      AR = [],
      I = [],
      st = X[RN + 1] - X[RN],
      inn = (x, z, e) => Math.abs(x - CX) < sx / 2 - e && Math.abs(z - CZ) < sz / 2 - e;
    for (const z of Z)
      for (const x of X) {
        const skip = inn(x, z, st * 1.5);
        if (skip) {
          P.push(x, -50, z);
          Nn.push(0, 1, 0);
        } else {
          const e = Math.max(4, (Math.max(Math.abs(x - CX) - sx / 2, Math.abs(z - CZ) - sz / 2, 0) / 1000) * 24),
            y = D.nat(x, z),
            nx = D.nat(x - e, z) - D.nat(x + e, z),
            nz = D.nat(x, z - e) - D.nat(x, z + e),
            l = Math.hypot(nx, 2 * e, nz);
          P.push(x, y - (inn(x, z, 1) ? 2.5 : 0.12), z);
          Nn.push(nx / l, (2 * e) / l, nz / l);
        }
        AR.push(99, 0, 0, 0);
      }
    for (let b = 0; b < Z.length - 1; b++)
      for (let a = 0; a < X.length - 1; a++) {
        if (inn(X[a], Z[b], st * 0.6) && inn(X[a + 1], Z[b + 1], st * 0.6)) continue;
        const o = b * X.length + a;
        I.push(o, o + X.length, o + 1, o + 1, o + X.length, o + X.length + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3));
    g.setAttribute('aR', new T.Float32BufferAttribute(AR, 4));
    g.setIndex(I);
    const o = add(new T.Mesh(g, MT.ground('R')), 0, 0);
    o.frustumCulled = false;
  }
  await pause();
  // ---------- ленты вдоль дороги, кусками по CH шагов
  const CH = 60;
  const strip = (offs, yf, attr, keep, m, cast, far) => {
    const k = offs(F[0], 0).length,
      P = new Float32Array((N + 1) * k * 3),
      AR = new Float32Array((N + 1) * k * 4),
      I = [],
      Lc = [],
      box = new T.Box3();
    for (let q = 0; q <= N; q++) {
      const i = q % N,
        f = F[i],
        o = offs(f, i);
      for (let j = 0; j < k; j++) {
        const d = o[j],
          x = f.x + f.tz * d,
          z = f.z - f.tx * d,
          p = q * k + j;
        P.set([x, yf(f, d, j, x, z, i), z], p * 3);
        AR.set(attr(f, d, q * ds, i, j), p * 4);
      }
    }
    const up = offs(F[0], 0)[1] > offs(F[0], 0)[0];
    for (let q0 = 0; q0 < N; q0 += CH) {
      const s = I.length;
      box.makeEmpty();
      for (let q = q0; q < Math.min(N, q0 + CH); q++) {
        if (keep && !keep(q)) continue;
        for (let j = 0; j < k - 1; j++) {
          const a = q * k + j,
            b = a + k;
          up ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b);
        }
        for (const p of [q * k, q * k + k - 1, q * k + k, q * k + 2 * k - 1]) box.expandByPoint(V(P[p * 3], P[p * 3 + 1], P[p * 3 + 2]));
      }
      if (I.length > s) Lc.push({ s, c: I.length - s, b: box.getBoundingSphere(new T.Sphere()) });
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('aR', new T.BufferAttribute(AR, 4));
    g.setIndex(new T.BufferAttribute(new Uint32Array(I), 1));
    g.computeVertexNormals();
    const nn = g.attributes.normal.array;
    for (let j = 0; j < k; j++) {
      const e = (N * k + j) * 3,
        v = [0, 1, 2].map(c => nn[j * 3 + c] + nn[e + c]),
        l = Math.hypot(...v) || 1;
      for (let c = 0; c < 3; c++) nn[j * 3 + c] = nn[e + c] = v[c] / l;
    }
    return chunks(add(new T.Mesh(g, m), cast, 1), Lc, far);
  };
  const mB = MT.ground('B'),
    dry = q => trk.solidAt(q * ds) || trk.solidAt((q + 1) * ds);
  for (const sd of [1, -1])
    strip(
      f => {
        const W = sd > 0 ? f.wl : f.wr;
        // у развилки в два уровня на острове излом: точки до и после стенки
        if (f.fH && f.fg == sd) return [HALF - 0.12, HALF + 0.6, HALF + 2, Math.max(f.fb, HALF + 2.02), Math.max(f.fb, HALF + 2.02) + 0.02, W, W + 3, W + 6, W + 9, W + 11.5].map(d => d * sd);
        return [HALF - 0.12, HALF + 0.6, HALF + 2, lerp(HALF + 2, W, 0.4), lerp(HALF + 2, W, 0.8), W, W + 3, W + 6, W + 9, W + 11.5].map(d => d * sd);
      },
      (f, d, j, x, z, i) => {
        const a = Math.abs(d),
          W = sd > 0 ? f.wl : f.wr;
        let y = lerp(f.y + f.bank * clamp(d, -9, 9) + (f.fH && f.fg == sd && a > f.fb + 0.01 ? f.fH : 0), hAt(x, z), sstep(W, W + 7, a));
        if (j == 0) y -= 0.05;
        else if (j == 1) y -= 0.015;
        if (j == 9) y -= 0.85;
        if (forkSide(trk, i, sd)) return j > 1 && j < 6 ? y - 0.06 : y; // сверху лежит вторая дорога развилки
        return y + (j > 1 && j < 8 ? noise(x * 0.35, z * 0.35) * 0.05 : 0);
      },
      (f, d, s, i) => [d, s, forkSide(trk, i, sd) ? Math.min(16.9, sd > 0 ? f.wl : f.wr) : sd > 0 ? f.wl : f.wr, 1],
      dry,
      mB,
      0,
      1400,
    );
  {
    const brake = new Float32Array(N);
    for (let i = 0; i < N; i++) brake[i] = clamp((trk.v[i] - trk.v[(i + 6) % N]) / 6, 0, 1);
    const w = HALF + 0.25;
    strip(
      () => [-w, -w * 0.8, -w * 0.55, -w * 0.27, 0, w * 0.27, w * 0.55, w * 0.8, w],
      (f, d) => f.y + f.bank * d + 0.012,
      (f, d, s, i) => [d, s, trk.line[i], brake[i]],
      null,
      MT.road,
      0,
      2600,
    );
  }
  for (const sd of [1, -1])
    strip(
      () => [-0.05, 0.05, 0.35, 0.75, 1.1, 1.22].map(d => (HALF + d) * sd),
      (f, d, j) => f.y + f.bank * clamp(d, -9, 9) + [-0.03, 0.02, 0.055, 0.08, 0.085, -0.04][j],
      (f, d, s) => [d, s, 0, 0],
      i => kerbAt(trk, i % N, sd) && trk.solidAt(i * ds),
      MT.kerb,
      0,
      700,
    );
  // ---------- вода
  {
    const wide = D.kin == 'sea' ? 4 : 2, // у моря до самого горизонта
      g = new T.PlaneGeometry(sx * wide, sz * wide, 24, 24).rotateX(-Math.PI / 2).translate(CX, SEA, CZ),
      o = add(new T.Mesh(g, MT.water), 0, 1);
    o.frustumCulled = false;
  }
  await pause();
  // ---------- ограда секциями по четыре метра
  const solid = [],
    split = (g, m, ms, far = 380, cs = 1, cols = null) => {
      const refs = [],
        B = new Map();
      ms.forEach((x, i) => {
        const e = x.elements,
          k = Math.floor(e[12] / 130) + ',' + Math.floor(e[14] / 130);
        (B.get(k) || B.set(k, []).get(k)).push(i);
      });
      for (const Li of B.values()) {
        const o = new T.InstancedMesh(g, m, Li.length);
        let X = 0,
          Z = 0;
        Li.forEach((i, j) => {
          refs[i] = [o, j];
          o.setMatrixAt(j, ms[i]);
          if (cols) o.setColorAt(j, new T.Color(cols[i]));
          X += ms[i].elements[12];
          Z += ms[i].elements[14];
        });
        o.computeBoundingSphere();
        add(o, cs, 1);
        o.layers.set(2);
        cells.push([o, X / Li.length, Z / Li.length, far]);
      }
      return refs;
    };
  const SEC = [[], []],
    room = [new Float32Array(N), new Float32Array(N)],
    onB = i => !trk.solidAt(WI(i) * ds),
    inT = i => TUN.length > 0 && within(L, TUN, WI(i) * ds) > -4,
    // под сводом штольни стены вместо ограды
    AD = (trk.forks || []).filter(q => q.adit).map(q => [q.sg, ...adit(trk, q)]),
    bare = (i, sd) => AD.some(([sg, p, q]) => sg == sd && (WI(i) * ds - p + L) % L < q - p);
  for (const sd of [1, -1]) {
    const q = sd > 0 ? 0 : 1,
      Wd = i => (sd > 0 ? trk.wl : trk.wr)[WI(i)];
    // сколько свободного места за оградой: к воде, на крутой откос и на мост не пускаем
    for (let i = 0; i < N; i++) {
      const f = F[i];
      if (straight(i) || onB(i)) continue;
      let r = 7.2;
      for (let e = 1.5; e < r + 1; e += 1.5) {
        const x = f.x + f.tz * (Wd(i) + e) * sd,
          z = f.z - f.tx * (Wd(i) + e) * sd,
          h = hAt(x, z);
        if (Math.abs(h - groundY(f, Wd(i) * sd)) > 0.5 + e * 0.26 || h < SEA + 0.3 || plan?.hit(x, z)) r = Math.max(0, e - 1.5);
      }
      room[q][i] = r;
    }
    for (let i = 0; i < N; i += 2) {
      const z = trk.zone(i * ds);
      let k = straight(i) || inT(i) || inT(i + 2) ? 'conc' : onB(i) || onB(i + 2) ? 'steel' : (sd > 0 && z.fl) || z.f;
      // обрыв и вода: там всегда железо
      if (k == 'wood' || k == 'stone') if (room[q][i] < 3 || room[q][WI(i + 2)] < 3 || room[q][WI(i - 2)] < 3) k = 'guard';
      const d = i => (Wd(i) + OFF[k]) * sd,
        P = i => {
          const f = F[WI(i)],
            e = d(i);
          return V(f.x + f.tz * e, f.y + f.bank * clamp(e, -9, 9) + (f.fH && f.fg == sd ? f.fH : 0), f.z - f.tx * e);
        },
        a = P(i),
        b = P(i + 2),
        c = V().addVectors(a, b).multiplyScalar(0.5),
        t = V().subVectors(b, a),
        l = t.length();
      t.normalize();
      const x = V().crossVectors(Y, t).normalize(),
        u = V().crossVectors(t, x),
        M = new T.Matrix4().makeBasis(x.multiplyScalar(sd), u, t.multiplyScalar((sd * l) / 4)).setPosition(c);
      SEC[q][i >> 1] = bare(i, sd) ? { k: 'conc', i, m: M, lk: [], no: 1 } : { k, i, m: M, lk: [] };
    }
  }
  // ---------- арка, трибуны, баннеры, трамплины
  const one = V(1, 1, 1),
    at = (i, d, dy = 0, ry = 0, sc = one) => {
      const f = F[WI(i)];
      return new T.Matrix4()
        .compose(V(f.x + f.tz * d, groundY(f, d) + dy, f.z - f.tx * d), new T.Quaternion().setFromAxisAngle(Y, Math.atan2(f.tx, f.tz)), one)
        .multiply(new T.Matrix4().set(1, 0, 0, 0, 0, 1, f.ty, 0, 0, 0, 1, 0, 0, 0, 0, 1))
        .multiply(new T.Matrix4().compose(V(0, 0, 0), new T.Quaternion().setFromAxisAngle(Y, ry), sc));
    },
    inst = (g, m, ms, cs = 1, rs = 1) => {
      const o = new T.InstancedMesh(g, m, ms.length);
      ms.forEach((x, i) => o.setMatrixAt(i, x));
      o.computeBoundingSphere();
      return add(o, cs, rs);
    };
  rails([...SEC, trk.forks ? forkRoad({ trk, F, strip, MT, add, at }) : []], split);
  outside(gAt);
  const BR = [0.075, 0.235, 0.43, 0.66, 0.79, 0.9].map(u => {
    // ближайшее ровное место
    for (let q = 0; q < 300; q++)
      for (const e of [1, -1]) {
        const i = WI(Math.round((u * L) / ds) + e * q);
        if (Math.abs(trk.k[i]) < 0.0008 && trk.solidAt(i * ds) && !(TUN.length && within(L, TUN, i * ds) > -60) && trk.wl[i] < HALF + 6 && trk.wr[i] < HALF + 6 && !trk.ramps.some(r => Math.abs(r.i - i) < 40)) return i * ds;
      }
    return u * L;
  });
  const conc = fx(new T.MeshStandardMaterial({ color: 0x8f8c86, roughness: 0.95 }), { key: 'std' });
  const st = stage({ A, S, add, inst, trk, F, at, SEC, solid, straight, conc, R, BR });
  await pause();
  const upd = forest(trees, {
    A,
    Q,
    add,
    S,
    lamps: ULTRA && !!D.lamp,
    // у моря хвоя тёмная, а не салатовая; в каньоне листва сухая
    leaf: { sea: { k: 'Sea', c: '.68,.60,.70', t: '.048,.052,.016' }, red: { k: 'Red', c: '.92,.90,.86', t: '.090,.092,.026' } }[D.kin],
  });
  await pause();
  const hm = hamlet({ S, add, inst, split, cells, trk, F, G, A, Q, D, MT, at, solid, hAt, dAt, farD, upAt, BR, plan, zone: trk.zone, K, kc, conc, adQ: st.adQ, adM: st.adM });
  await pause();
  const sc = await scatter({ S, D, trk, hAt, dAt, upAt, kc, K, farD, busy, uF, FW, FH, FS, CX, CZ, solid, L, straight });
  await pause();
  // ---------- трава
  const gu = [];
  if (Q.grass) {
    // куст: травинки по три треугольника, корни рядом, верхушки в стороны
    const tuft = (n, w, sp, seed) => {
      const r = rng(seed),
        P = [],
        I = [];
      for (let q = 0; q < n; q++) {
        const a = r() * 6.283,
          c = Math.cos(a),
          s = Math.sin(a),
          x = (r() - 0.5) * sp,
          z = (r() - 0.5) * sp,
          h = 0.62 + r() * 0.38,
          b = 0.1 + r() * 0.26,
          o = P.length / 3;
        for (const [y, k] of [
          [0, 1],
          [0.5, 0.78],
        ]) {
          const e = b * y * y;
          P.push(x - s * w * k + c * e, y * h, z + c * w * k + s * e, x + s * w * k + c * e, y * h, z - c * w * k + s * e);
        }
        P.push(x + c * b, h, z + s * b);
        I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
      }
      return [P, I];
    };
    for (const [n, RR, bl, w, sp, wide] of LITE
      ? [[Q.grass, 40, 5, 0.018, 0.5, 0]]
      : [
          [Q.grass * 1.7, 34, 9, 0.011, 0.55, 0],
          [Q.grass * 1.7, 92, 5, 0.03, 0.9, 1],
        ]) {
      const [P, I] = tuft(bl, w, sp, 5 + wide),
        g = new T.InstancedBufferGeometry(),
        a = new Float32Array((n | 0) * 4);
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(P.length).map((_, i) => (i % 3 == 1 ? 1 : 0)), 3));
      g.setIndex(I);
      for (let i = 0; i < a.length; i++) a[i] = R();
      g.setAttribute('iG', new T.InstancedBufferAttribute(a, 4));
      g.instanceCount = n | 0;
      const o = new T.Mesh(g, MT.grass(RR, wide));
      o.frustumCulled = false;
      add(o, 0, 1);
      o.layers.set(2);
      gu.push(o);
    }
  }
  const wallAt = (x, z) => {
    const { i, d } = locate(trk, x, z),
      s = SEC[d > 0 ? 0 : 1][i >> 1];
    return { k: SOUND[s?.id || s?.k] || 'metal', gap: 0.07 };
  };
  // «Ультра»: восемь ближайших горящих фонарей светятся в воздухе (Post.air), сбитый гаснет
  const LP =
    ULTRA && trk.land.lamp
      ? solid
          .filter(q => q.k == 'lamp')
          .map(q => {
            const o = { p: new T.Vector3(0, 9.3, 2.75).applyMatrix4(q.m), off: 0, r: 0 },
              was = q.cb;
            q.cb = v => ((o.off = v), was?.(v));
            return o;
          })
      : [];
  U.lK = LP.length ? 1 : 0;
  const glow = cam => {
    for (const o of LP) o.r = o.off ? 1e9 : (o.p.x - cam.x) ** 2 + (o.p.z - cam.z) ** 2;
    LP.sort((a, b) => a.r - b.r);
  };
  let tk = 0;
  const update = (cam, dx, dz) => {
    if (LP.length > 7) {
      if (tk % 12 == 0) glow(cam);
      for (let i = 0; i < 8; i++) {
        const o = LP[i];
        U.lA.value[i].set(o.p.x - cam.x, o.p.y - cam.y, o.p.z - cam.z, o.off || o.r > 9e4 ? 0 : 1);
      }
    }
    tileUp(cam);
    upd(cam, dx, dz);
    if (tk++ % 10 == 0) for (const c of cells) c[0].visible = Math.hypot(c[1] - cam.x, c[2] - cam.z) < c[3] * W.k + 100;
    hm?.(cam);
    sc?.(cam, dx, dz);
  };
  tileUp({ x: trk.x[0], z: trk.z[0] });
  // между главной и второй дорогой развилки людей нет
  const onSide = (x, z) => {
    const i = Math.max(0, trk.near(x, z)),
      d = (x - trk.x[i]) * trk.tz[i] - (z - trk.z[i]) * trk.tx[i];
    return forkSide(trk, i, Math.sign(d)) && Math.abs(d) < (d > 0 ? trk.wl : trk.wr)[i] + 1;
  };
  const CROWD = new Set(['village', 'camp', 'town', 'port', 'beach', 'ghost', 'motel', 'alley', 'canal', 'modern']);
  const W = {
    // где ходят люди: у домов и на пляже, не в воде, не сквозь стены и не по склону
    walk: (x, z, s) => CROWD.has(trk.zone(s).id) && trk.solidAt(s) && hAt(x, z) > SEA + 0.35 && dAt(x, z) > HALF + 5 && upAt(x, z) > 0.93 && !plan?.hit(x, z, 0.5) && !(trk.forks && onSide(x, z)) && (dAt(x, z) < HALF + 12 || !busy(x, z)),
    k: 1, // лёгкий режим: до какой доли обычной дальности видна мелочь
    group: S,
    trees,
    lights: st.lights,
    update: Object.assign(update, upd),
    hAt: gAt,
    F,
    wallAt,
    wat: (x, z) => (hAt(x, z) < SEA - 0.1 ? SEA : null),
    ease: (q, k = 1) => (W.k = k),
    bare: on => tiles.forEach(t => (t.o.castShadow = !on && !Q.lo)), // земля сама от дождя не закрывает
    solid,
    fence: { sec: SEC, room },
    spare: [],
    treeHide: upd.hide,
    treeRefs: upd.refs,
    land: { G, cells, tiles, grass: gu, sc },
  };
  return W;
}
