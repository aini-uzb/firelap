// Поле высот открытой карты: холмы из lands.js, врезанная в них дорога, насыпи и откосы, берега. Без графики, его же читает мастерская карт.
import { noise } from './noise.js';
import { within } from './lands.js';
const cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => ((x = cl((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x)),
  mix = (a, b, t) => a + (b - a) * t;
export const FS = 2.5; // метров в клетке
// вторая дорога развилки на своей высоте: земля под ней опускается ещё на острове, а поднимается уже под самой дорогой, чтобы не вылезать у стенки
const step = (T, i, d, lf) => {
  const F = T.forks[T.fk[i] - 1],
    h = F.H[i];
  if (!h || F.sg > 0 != lf) return 0;
  const b = F.C[i] * F.sg - F.w - 1.82;
  return h * (h < 0 ? ss(b - 3.4, b - 0.7, d) : ss(b + 0.4, b + 2.9, d));
};
// мягкий упор: рост до t, но не выше m
const lim = (t, m) => (m <= 0 ? 0 : (t * m) / Math.cbrt(t * t * t + m * m * m));
export function field(trk) {
  const D = trk.land,
    [CX, CZ] = D.mid,
    W = Math.round(D.size[0] / FS),
    Hh = Math.round(D.size[1] / FS),
    n = W * Hh,
    wx = a => (a - W / 2 + 0.5) * FS + CX,
    wz = b => (b - Hh / 2 + 0.5) * FS + CZ,
    H = new Float32Array(n),
    Dd = new Float32Array(n).fill(1e9),
    NI = new Int16Array(n); // ближайшая точка дороги + 1, справа со знаком минус; 0: дороги рядом нет
  // ---------- естественный рельеф: редкая сетка и плавная кривая между узлами
  {
    const S = 3,
      w = Math.ceil(W / S) + 4,
      h = Math.ceil(Hh / S) + 4,
      C = new Float32Array(w * h),
      cu = [[], [], []];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) C[j * w + i] = D.nat(wx((i - 1) * S), wz((j - 1) * S));
    for (let q = 0; q < S; q++) {
      const t = q / S;
      cu[q] = [0.5 * (-t + 2 * t * t - t * t * t), 0.5 * (2 - 5 * t * t + 3 * t * t * t), 0.5 * (t + 4 * t * t - 3 * t * t * t), 0.5 * (-t * t + t * t * t)];
    }
    const row = new Float32Array(w * 4);
    for (let b = 0; b < Hh; b++) {
      const j = (b / S) | 0,
        k = cu[b % S];
      for (let i = 0; i < w; i++) row[i] = C[j * w + i] * k[0] + C[(j + 1) * w + i] * k[1] + C[(j + 2) * w + i] * k[2] + C[(j + 3) * w + i] * k[3];
      for (let a = 0; a < W; a++) {
        const i = (a / S) | 0,
          e = cu[a % S];
        H[b * W + a] = row[i] * e[0] + row[i + 1] * e[1] + row[i + 2] * e[2] + row[i + 3] * e[3];
      }
    }
  }
  // ---------- дорога: расстояние, ближайшая точка и высота полотна рядом
  const Wg = new Float32Array(n),
    Yg = new Float32Array(n),
    REACH = 104,
    r = Math.ceil(REACH / FS),
    onG = new Uint8Array(trk.N); // мост и тоннель землю под собой не трогают
  for (let i = 0; i < trk.N; i++) onG[i] = trk.solidAt(i * trk.ds) ? 1 : 0;
  for (let i = 0; i < trk.N; i += 2) {
    const px = trk.x[i],
      pz = trk.z[i],
      gx = (px - CX) / FS + W / 2 - 0.5,
      gz = (pz - CZ) / FS + Hh / 2 - 0.5,
      tx = trk.tx[i],
      tz = trk.tz[i],
      y = trk.y[i],
      g = onG[i];
    for (let b = Math.max(0, Math.ceil(gz - r)); b < Math.min(Hh, gz + r); b++)
      for (let a = Math.max(0, Math.ceil(gx - r)); a < Math.min(W, gx + r); a++) {
        const dx = (a - gx) * FS,
          dz = (b - gz) * FS,
          d2 = dx * dx + dz * dz;
        if (d2 > REACH * REACH) continue;
        const o = b * W + a;
        if (g) {
          const w = 1 / ((d2 + 6) * (d2 + 6) * (d2 + 6));
          Wg[o] += w;
          Yg[o] += w * y;
        }
        if (d2 < Dd[o]) {
          Dd[o] = d2;
          NI[o] = dx * tz - dz * tx > 0 ? i + 1 : -i - 1;
        }
      }
  }
  for (let o = 0; o < n; o++) {
    if (!NI[o]) {
      Dd[o] = 999;
      continue;
    }
    const i = Math.abs(NI[o]) - 1,
      lf = NI[o] > 0,
      a = o % W,
      b = (o / W) | 0,
      x = wx(a),
      z = wz(b),
      // точнее, чем до ближайшей точки: расстояние поперёк дороги
      sd = Math.abs((x - trk.x[i]) * trk.tz[i] - (z - trk.z[i]) * trk.tx[i]),
      al = Math.abs((x - trk.x[i]) * trk.tx[i] + (z - trk.z[i]) * trk.tz[i]),
      d = (Dd[o] = al < 5 ? sd : Math.sqrt(Dd[o]));
    // над тоннелем земли не меньше, чем нужно своду
    if (!onG[i] && trk.tunnels.length && within(trk.L, trk.tunnels, i * trk.ds) > -2) {
      const w = (lf ? trk.wl[i] : trk.wr[i]) + 4;
      if (d < w + 26) H[o] = Math.max(H[o], trk.y[i] + mix(H[o] - trk.y[i], 11 + 2.5 * noise(x / 17, z / 17 + 3), ss(w + 26, w + 6, d)));
    }
    if (!onG[i] || !Wg[o]) continue;
    const w = lf ? trk.wl[i] : trk.wr[i],
      yr = Yg[o] / Wg[o] + trk.bank[i] * cl(lf ? d : -d, -9, 9) * ss(REACH, 20, d) + (trk.fk?.[i] ? step(trk, i, d, lf) : 0),
      e = d - w - 2.5 - (D.apron?.(i * trk.ds, trk.L, trk.zone(i * trk.ds), lf) || 0),
      t = H[o] - yr,
      [up, dn] = D.cut(trk.zone(i * trk.ds));
    // у самой дороги её высота, дальше откос не круче положенного, пока не встретит склон
    let y = yr;
    if (e > 0) {
      const k = 0.75 + 0.5 * noise(x / 19 + 7, z / 19);
      y = yr + (t > 0 ? lim(t, up * k * (e + 0.05 * e * e)) : -lim(-t, dn * k * (e + 0.03 * e * e)));
    }
    H[o] = mix(y, H[o], ss(REACH - 24, REACH - 4, d));
  }
  const samp = (F, x, z) => {
      const gx = cl((x - CX) / FS + W / 2 - 0.5, 0, W - 1.01),
        gz = cl((z - CZ) / FS + Hh / 2 - 0.5, 0, Hh - 1.01),
        a = gx | 0,
        b = gz | 0,
        u = gx - a,
        v = gz - b,
        o = b * W + a,
        p = F[o] + (F[o + 1] - F[o]) * u,
        q = F[o + W] + (F[o + W + 1] - F[o + W]) * u;
      return p + (q - p) * v;
    },
    inF = (x, z) => Math.abs(x - CX) < (W * FS) / 2 - 3 && Math.abs(z - CZ) < (Hh * FS) / 2 - 3,
    cell = (x, z) => ((((z - CZ) / FS + Hh / 2) | 0) * W + (((x - CX) / FS + W / 2) | 0)),
    near = (x, z) => (inF(x, z) ? NI[cell(x, z)] : 0); // ближайшая точка дороги со знаком стороны
  return { D, W, Hh, CX, CZ, H, Dd, NI, inF, cell, near, wx, wz, hAt: (x, z) => (inF(x, z) ? samp(H, x, z) : D.nat(x, z)), dAt: (x, z) => (inF(x, z) ? samp(Dd, x, z) : 999), samp };
}
