// Окрестности трассы: набережная с пляжем, мачты порта, путепроводы, переходы между домами, фонарики рынка, тоннель изнутри.
// Всё складывается в те же сетки кварталов (block.js), новых вызовов отрисовки почти нет. Стоит за ограждением или выше машин, поэтому не твёрдое.
import { rng } from './sim.js';
import { K } from './block.js';
import { SEA, SEAX } from './grid.js';
import { RICH } from './gfx.js';
const { MAT, MET, PNT, GLS, LMP, NEO, PIC, TIL, CLO, LAN, CON, STN, HOR } = K;
const TAU = 6.28318;
// где в старом городе встаёт собор: место нужно знать заранее, чтобы не застроить его кварталами
export function domeAt({ G, WI, ds, pt, yw }) {
  const a = G.zs0('old'),
    b = G.zs1('old');
  for (let q = 0; q < 60; q++) {
    const s = a + (b - a) * ((0.35 + q * 0.618) % 1),
      d = (q % 2 ? 1 : -1) * (52 + (q % 7) * 8),
      i = WI(Math.round(s / ds)),
      p = pt(i, d);
    if (G.loc(p[0], p[1]).a > G.wl[i] + 1 && G.locB(p[0], p[1]).a > 23 && G.free_(G.cor(p[0], p[1], 22, 30, yw(i)), 3)) return [s, d, p[0], p[1], i];
  }
  return null;
}
export function around({ B, trk, G, Q, LITE, WI, pt, yw, zn, dome, tower }) {
  const R = rng(2207),
    ds = trk.ds,
    L = trk.L,
    small = !Q.lo && !LITE,
    I = s => WI(Math.round(s / ds)),
    // встать у дороги: s по длине, d вбок; оси: x вдоль дороги, z от дороги наружу (с правой и левой стороны одинаково)
    go = (s, d, y = null, turn = 0) => {
      const i = I(s),
        p = pt(i, d);
      B.set(p[0], y == null ? G.terr(p[0], p[1]) : y, p[1], yw(i) + (d > 0 ? Math.PI / 2 : -Math.PI / 2) + turn);
      return p;
    },
    over = (s, y) => {
      // поперёк дороги: x вбок, z по ходу
      const i = I(s),
        p = pt(i, 0);
      B.set(p[0], G.y[i] + y, p[1], yw(i));
    },
    clearUp = (s, a = 40, b = 90) => !trk.ramps.some(r => s > r.s - a && s < r.s + b) && !G.inGal(s, 30) && Math.abs(trk.k[I(s)]) < 1 / 260 && !G.BR.some(q => Math.min(Math.abs(s - q.s0), Math.abs(s - q.s1)) < 60),
    ok = (s, d, w, dd, pad = 2) => {
      const i = I(s),
        p = pt(i, d);
      return G.loc(p[0], p[1]).a > G.wl[i] + 1 && G.locB(p[0], p[1]).a > 12 + w / 2 && G.free_(G.cor(p[0], p[1], w, dd, yw(i)), pad);
    };
  // ---------- пальма: гнутый ствол и листья из согнутых лент
  function palm(h, k = 1) {
    const a = R() * TAU,
      l = 0.5 + R() * 1.1,
      X = t => Math.cos(a) * l * t * t,
      Z = t => Math.sin(a) * l * t * t,
      n = 5;
    B.lod(0);
    for (let i = 0; i < n; i++) B.bar(X(i / n), (h * i) / n, Z(i / n), X((i + 1) / n), (h * (i + 1)) / n, Z((i + 1) / n), (0.34 - i * 0.035) * k, i % 2 ? 0x7c6a54 : 0x6c5c48, MAT);
    const x = X(1),
      z = Z(1);
    for (let q = 0; q < 13; q++) {
      const t = (q / 13) * TAU * 2.4 + R(),
        r = (1.9 + R() * 0.7) * k,
        up = q < 5 ? 0.9 : q < 9 ? 0.35 : -0.25,
        c = Math.cos(t),
        s = Math.sin(t),
        w = 0.42 * k;
      let p = [x, h, z],
        v0 = 0;
      const g = [0x4f7a34, 0x3f6a2c, 0x5f8a3c][q % 3];
      for (let j = 1; j <= 3; j++) {
        const u = j / 3,
          e = [x + c * r * u * 1.15, h + (up * u - 1.05 * u * u) * r * 0.75, z + s * r * u * 1.15],
          wa = w * (j == 1 ? 0.55 : j == 2 ? 1 : 0.95),
          wb = w * (j == 1 ? 1 : j == 2 ? 0.95 : 0.25);
        B.ribbon(p, e, s * wa, -c * wa, s * wb, -c * wb, g, v0, u);
        p = e;
        v0 = u;
      }
    }
  }
  const umb = (x, z, c, c2, h = 2.3, r = 1.45) => {
      B.bar(x, 0, z, x, h, z, 0.06, 0xe9e4d8, PNT);
      for (let q = 0; q < 8; q++) {
        const a = (q / 8) * TAU,
          b = ((q + 1) / 8) * TAU;
        B.quad(x + Math.cos(b) * r, h - 0.42, z + Math.sin(b) * r, x + Math.cos(a) * r, h - 0.42, z + Math.sin(a) * r, x, h + 0.08, z, x, h + 0.08, z, q % 2 ? c : c2, CLO);
        B.quad(x + Math.cos(a) * r, h - 0.44, z + Math.sin(a) * r, x + Math.cos(b) * r, h - 0.44, z + Math.sin(b) * r, x, h + 0.04, z, x, h + 0.04, z, 0x8a8478, CLO);
      }
    },
    bench = (x, z) => {
      B.box(x - 0.95, x + 0.95, 0.42, 0.5, z - 0.22, z + 0.22, 0x8a5a34, MAT, 63);
      B.box(x - 0.95, x + 0.95, 0.6, 0.95, z - 0.26, z - 0.2, 0x8a5a34, MAT, 63);
      for (const e of [-0.75, 0.75]) B.box(x + e - 0.04, x + e + 0.04, 0, 0.45, z - 0.2, z + 0.2, 0x2a2d30, PNT, 51);
    };
  // ---------- набережная: плитка, пальмы, киоски, пляж с зонтами, пирсы и лодки
  {
    const a = G.zs0('sea'),
      b = G.zs1('sea');
    let n = 0;
    for (let s = a + 24; s < b - 30; s += 6) {
      const i = I(s),
        w = G.wl[i],
        e = pt(i, w + 60);
      if (G.locB(...pt(i, w + 6)).a < 20 || G.water(...pt(i, w + 70)) < -60) continue;
      const lvl = G.base(...pt(i, 14)) + 0.05,
        sea = (() => {
          for (let d = w + 8; d < w + 140; d += 3) if (G.water(...pt(i, d)) > -5) return d;
          return 999;
        })();
      // мощёная дорожка вдоль парапета на подпорной стене
      go(s, w + 5.4, lvl);
      B.lod(0);
      B.box(-3.05, 3.05, SEA - 3 - lvl, 0, -4.7, 4.6, n % 2 ? 0xc9b798 : 0xd3c3a6, MAT, 20);
      B.box(-3.05, 3.05, 0, 0.42, 4.25, 4.6, 0xe6dcc6, MAT, 52);
      if (n % 2 == 0) {
        go(s, w + 2.4, lvl);
        palm(5.6 + R() * 2.4);
        B.box(-0.7, 0.7, 0, 0.32, -0.7, 0.7, 0xb8a888, MAT, 55);
      } else if (n % 4 == 1) {
        go(s, w + 8.6, lvl);
        bench(0, 0);
      }
      if (n % 10 == 5) {
        // киоск
        go(s, w + 6.6, lvl);
        const k = (n / 10) | 0,
          c = [0x1f8a94, 0xc8402c, 0x2f568c][k % 3];
        B.box(-1.9, 1.9, 0, 2.7, -1.1, 1.1, 0xf0eade, PNT, 55);
        B.box(-2.2, 2.2, 2.7, 2.86, -1.7, 1.4, c, PNT, 63);
        B.quad(1.5, 2.86, -1.35, -1.5, 2.86, -1.35, -1.5, 3.75, -1.35, 1.5, 3.75, -1.35, 0xffffff, PIC, 'k' + (k % 3));
        B.box(-1.5, 1.5, 2.86, 3.75, -1.34, -1.2, c, PNT, 39);
        B.box(-1.5, 1.5, 1.0, 1.1, -1.5, -1.1, 0xb98a56, MAT, 63);
        B.quad(1.5, 1.15, -1.105, -1.5, 1.15, -1.105, -1.5, 2.35, -1.105, 1.5, 2.35, -1.105, 0xffd9a0, K.WIN);
        for (let q = 0; q < 8; q++) B.quad(1.9 - q * 0.475 - 0.475 + 0.475, 2.3, -2.2, 1.9 - q * 0.475 - 0.475, 2.3, -2.2, 1.9 - q * 0.475 - 0.475, 2.7, -1.2, 1.9 - q * 0.475, 2.7, -1.2, q % 2 ? 0xf0eade : c, CLO);
        umb(-4.2, 0.4, c, 0xf0eade);
        umb(4.2, -0.2, 0xf0eade, c);
      }
      // фонарная гирлянда вдоль дорожки
      if (n % 4 == 0) {
        go(s, w + 9.6, lvl);
        B.bar(0, 0, 0, 0, 4.4, 0, 0.09, 0x2a2d30, PNT);
        if (small)
          for (let q = 1; q < 12; q++) {
            const u = q / 12,
              y = 4.3 - 0.9 * 4 * u * (1 - u);
            B.lod(1).box(u * 24 - 0.07, u * 24 + 0.07, y - 0.07, y + 0.07, -0.07, 0.07, 0xffcf87, LMP, 63);
          }
      }
      // пляж
      if (sea < 200 && sea - w > 20)
        for (let d = w + 16; d < sea - 5; d += 7.5) {
          if (R() < 0.42) continue;
          const p = go(s + (R() - 0.5) * 4, d);
          if (G.water(...p) > -5) continue;
          const c = [0xd8402c, 0x1f7a8a, 0xe0a020, 0x2f568c, 0xd86a8a][(R() * 5) | 0];
          B.lod(d < w + 40 ? 0 : 1);
          umb(0, 0, c, 0xf4efe4, 2.2, 1.4);
          for (const e of [-1, 1]) {
            B.box(e * 0.95 - 0.33, e * 0.95 + 0.33, 0.24, 0.32, -0.3, 1.5, 0xf0ece0, PNT, 63);
            B.quad(e * 0.95 - 0.33, 0.3, -0.3, e * 0.95 + 0.33, 0.3, -0.3, e * 0.95 + 0.33, 0.85, -0.85, e * 0.95 - 0.33, 0.85, -0.85, c, CLO);
          }
        }
      if (n % 34 == 17 && sea < 300) {
        // деревянный пирс с лодками
        go(s, sea - 6, SEA + 1.5);
        B.lod(0);
        B.box(-1.6, 1.6, -0.2, 0, 0, 62, 0x8a6a4a, MAT, 63);
        for (let q = 2; q < 62; q += 5) for (const e of [-1, 1]) B.box(e * 1.5 - 0.14, e * 1.5 + 0.14, -5, 0.8, q - 0.14, q + 0.14, 0x5f4a34, MAT, 55);
        B.box(-4, 4, -0.2, 0, 62, 70, 0x8a6a4a, MAT, 63);
        for (const [x, z, c] of [
          [-4.2, 20, 0xf2efe8],
          [4.2, 32, 0x2b4a66],
          [-4.2, 46, 0xb3382a],
          [4.4, 12, 0xf2efe8],
        ]) {
          B.box(x - 1.2, x + 1.2, -1.5, -0.4, z - 3.2, z + 2.4, c, PNT, 55);
          B.quad(x - 1.2, -1.5, z + 2.4, x + 1.2, -1.5, z + 2.4, x, -0.3, z + 4.6, x - 1.2, -0.4, z + 2.4, c, PNT);
          B.quad(x + 1.2, -1.5, z + 2.4, x + 1.2, -0.4, z + 2.4, x, -0.3, z + 4.6, x, -0.4, z + 4.4, c, PNT);
          B.box(x - 0.8, x + 0.8, -0.4, 0.7, z - 1.6, z + 0.8, 0xe9e6de, PNT, 55);
          B.box(x - 0.82, x + 0.82, 0.05, 0.5, z - 1.4, z + 0.82, 0x24343c, GLS, 51);
          B.bar(x, 0.6, z - 0.4, x, 6.5, z - 0.4, 0.07, 0xd8d4ca, PNT);
        }
        // вышка спасателей, только где есть пляж
        if (sea > w + 30) {
          go(s + 14, sea - 14);
          for (const i of [-1, 1]) for (const j of [-1, 1]) B.bar(i * 1.3, 0, j * 1.3, i * 0.9, 2.4, j * 0.9, 0.14, 0xe9e4d8, PNT);
          B.box(-1.3, 1.3, 2.4, 2.55, -1.3, 1.3, 0xe9e4d8, PNT, 63);
          B.box(-0.95, 0.95, 2.55, 4.4, -0.95, 0.95, 0xc8402c, PNT, 51);
          B.box(-1.3, 1.3, 4.4, 4.55, -1.4, 1.4, 0xf4efe4, PNT, 63);
        }
      }
      n++;
    }
  }
  // ---------- переходы между домами и путепроводы над дорогой
  const spans = [];
  const sky = (s, y, kind) => {
    const i = I(s),
      w = G.wl[i] + 0.6;
    over(s, 0);
    spans.push(s);
    if (kind == 'glass') {
      B.box(-w - 1, w + 1, y - 0.5, y, -2, 2, 0x3a4046, PNT, 63);
      B.box(-w - 1, w + 1, y + 2.9, y + 3.3, -2.15, 2.15, 0x2f353a, PNT, 63);
      for (const e of [-1, 1]) {
        B.box(-w - 1, w + 1, y, y + 2.9, e * 1.9 - 0.04, e * 1.9 + 0.04, 0x5f7f8a, GLS, 48);
        for (let q = -Math.floor(w / 2.4); q <= w / 2.4; q++) B.bar(q * 2.4, y, e * 1.95, q * 2.4 + (q % 2 ? 2.4 : -2.4) * 0, y + 2.9, e * 1.95, 0.1, 0xb9bec2, PNT);
        B.box(-w, w, y - 0.62, y - 0.52, e * 1.95 - 0.05, e * 1.95 + 0.05, 0x3ad0ff, NEO, 63);
      }
      B.box(-w, w, y + 2.8, y + 2.88, -0.3, 0.3, 0xffe2b8, LMP, 8);
    } else {
      // бетонный путепровод с перилами, опоры за ограждением
      const W = w + 16;
      B.box(-W, W, y, y + 1.5, -4.6, 4.6, 0xa39e93, MAT, 63);
      for (const e of [-1, 1]) {
        B.box(-W, W, y + 1.5, y + 2.4, e * 4.45 - 0.14, e * 4.45 + 0.14, 0xb9b4a8, MAT, 63);
        B.box(-W, W, y + 2.9, y + 3.0, e * 4.45 - 0.05, e * 4.45 + 0.05, 0x5a6167, MET, 63);
        for (let q = -W; q < W; q += 2.6) B.box(q - 0.04, q + 0.04, y + 2.4, y + 2.95, e * 4.45 - 0.04, e * 4.45 + 0.04, 0x5a6167, MET, 51);
        for (let q = 0; q < 4; q++) B.box(-W, W, y - 0.55, y, q * 2.6 - 4.3, q * 2.6 - 3.5, 0x8f8a80, MAT, 59);
        B.box(e * (w + 1.6) - 0.8, e * (w + 1.6) + 0.8, -3, y - 0.5, -3.6, 3.6, 0x98938a, MAT, 51);
        B.box(e * (w + 1.6) - 1.1, e * (w + 1.6) + 1.1, y - 1.1, y - 0.5, -4.2, 4.2, 0xa8a398, MAT, 63);
        for (let q = -3; q <= 3; q++) B.box(q * 3.4 - 0.5, q * 3.4 + 0.5, y - 0.57, y - 0.55, -0.12, 0.12, 0xffd9a0, LMP, 8);
      }
    }
  };
  const seat = (k, f, y, kind) => {
    const a = G.zs0(k),
      b0 = G.zs1(k),
      b = b0 < a ? b0 + L : b0;
    for (let q = 0; q < 40; q++) {
      const s = (a + 30 + (b - a - 60) * ((f + q * 0.137) % 1)) % L;
      if (s < 220 || s > L - 160 || !clearUp(s) || spans.some(e => Math.abs(e - s) < 160)) continue;
      if (kind == 'glass') {
        // по обе стороны должны стоять дома нужной высоты
        const i = I(s),
          h = [1, -1].map(e => G.lots.find(l => !l.inner && l.sd == e && s > l.s + 3 && s < l.s + l.w - 3 && l.h > y + 5 && l.zn == zn(i)));
        if (!h[0] || !h[1]) continue;
      }
      sky(s, y, kind);
      return;
    }
  };
  for (const f of [0.2, 0.7]) seat('down', f, 11, 'glass');
  seat('biz', 0.4, 11.5, 'glass');
  seat('shop', 0.7, 10.5, 'glass');
  seat('neon', 0.35, 11, 'glass');
  for (const f of [0.15, 0.6]) seat('hwy', f, 8.4, 'beton');
  seat('air', 0.75, 8.4, 'beton');
  seat('works', 0.75, 8.2, 'beton');
  // ---------- ночной рынок: ряды фонариков и ворота с вывеской
  {
    const a = G.zs0('neon'),
      b = G.zs1('neon');
    for (let s = a + 16; s < b - 10; s += 21) {
      if (!clearUp(s, 12, 70)) continue;
      const w = G.wl[I(s)] - 0.3;
      over(s, 0);
      for (let q = 0; q <= 14; q++) {
        const u = q / 14,
          x = -w + 2 * w * u,
          y = 9.2 - 1.5 * 4 * u * (1 - u);
        if (q) {
          const v = (q - 1) / 14;
          B.bar(-w + 2 * w * v, 9.2 - 6 * v * (1 - v), 0, x, y, 0, 0.03, 0x15171a, PNT);
        }
        if (q && q < 14 && q % 2) {
          const c = [0xe8321c, 0xffa030, 0xe8321c][(q >> 1) % 3];
          if (small) {
            const r = [0.15, 0.25, 0.305, 0.305, 0.25, 0.15];
            for (let k = 0; k < 5; k++) B.cyl(x, 0, y - 0.68 + k * 0.112, y - 0.68 + (k + 1) * 0.112, r[k], r[k + 1], 14, c, LAN, 0);
            B.cyl(x, 0, y - 0.74, y - 0.68, 0.13, 0.15, 10, 0x8a6420, PNT, 0);
            B.cyl(x, 0, y - 0.12, y - 0.05, 0.15, 0.11, 10, 0x8a6420, PNT);
            B.bar(x, y - 0.74, 0, x, y - 1.02, 0, 0.035, 0xb5281a, PNT);
          } else {
            B.cyl(x, 0, y - 0.62, y - 0.36, 0.13, 0.27, 8, c, LAN, 0);
            B.cyl(x, 0, y - 0.36, y - 0.1, 0.27, 0.13, 8, c, LAN);
          }
        }
      }
    }
  }
  // ---------- дворы за домами: гаражи, трансформаторы, бельё на верёвках
  if (small)
    for (let s = 30; s < L - 30; s += 17)
      for (const sd of [1, -1]) {
        const k = zn(I(s));
        if (!/^(down|biz|mid|mid2|old|neon|shop|stad|sleep|uni|tech|sea)$/.test(k) || R() < 0.35 || (k == 'sea' && sd > 0)) continue;
        const d = sd * (G.wl[I(s)] + 25 + R() * 22),
          i = I(s),
          p = pt(i, d);
        if (!G.free_(G.cor(p[0], p[1], 9, 7, yw(i)), 7) || G.locB(p[0], p[1]).a < 16) continue;
        go(s, d, null, Math.PI);
        B.lod(0);
        const n = 1 + ((R() * 3) | 0),
          c = [0xa39a8a, 0x8a5a44, 0x9aa2a4][(R() * 3) | 0];
        for (let q = 0; q < n; q++) {
          const x = (q - (n - 1) / 2) * 3.3;
          B.box(x - 1.6, x + 1.6, -0.6, 2.6, -2.8, 2.8, c, MAT, 55);
          B.quad(x - 1.3, 0, 2.82, x + 1.3, 0, 2.82, x + 1.3, 2.2, 2.82, x - 1.3, 2.2, 2.82, 0xffffff, PIC, ['r1', 'r0', 'r1'][q]);
          B.box(x - 1.7, x + 1.7, 2.6, 2.72, -2.95, 3.0, 0x4a4f54, PNT, 63);
        }
      }
  // ---------- порт: осветительные мачты; шоссе: опоры с проводами; посёлок: столбы
  const mast = h => {
    B.bar(0, 0, 0, 0, h, 0, 0.42, 0x8d9296, MET);
    for (const y of [h, h - 1.6]) B.box(-2.4, 2.4, y, y + 0.2, -0.2, 0.2, 0x5a6167, MET, 63);
    for (let q = 0; q < 6; q++) {
      const x = -2 + q * 0.8;
      B.box(x - 0.3, x + 0.3, h - 1.3 + (q % 2) * 1.5, h - 0.8 + (q % 2) * 1.5, -0.55, -0.3, 0x2a2d30, PNT, 63);
      B.box(x - 0.25, x + 0.25, h - 1.27 + (q % 2) * 1.5, h - 0.83 + (q % 2) * 1.5, -0.58, -0.56, 0xfff0d0, LMP, 32);
    }
  };
  for (const [k, step, d0] of [
    ['port', 62, 14],
    ['air', 90, 20],
    ['works', 95, 12],
  ]) {
    const a = G.zs0(k),
      b = G.zs1(k);
    let e = 1;
    for (let s = a + 30; s < b - 20; s += step, e = -e) {
      const d = e * (G.wl[I(s)] + d0);
      if (!ok(s, d, 3, 3, 0.5)) continue;
      go(s, d);
      mast(20 + R() * 6);
    }
  }
  {
    // линия электропередачи вдоль шоссе
    const a = G.zs0('hwy'),
      b = G.zs1('hwy');
    let p = null;
    for (let s = a + 30; s < b - 30; s += 72) {
      const d = 44 + 8 * Math.sin(s / 90);
      if (!ok(s, d, 5, 5, 0)) {
        p = null;
        continue;
      }
      const q = go(s, d),
        y = B.y,
        H = 26;
      for (const i of [-1, 1]) for (const j of [-1, 1]) B.bar(i * 2.1, 0, j * 2.1, i * 0.35, H, j * 0.35, 0.16, 0x8f969a, MET);
      for (let t = 0; t < 6; t++) {
        const u = t / 6,
          v = (t + 1) / 6,
          r0 = 2.1 - 1.75 * u,
          r1 = 2.1 - 1.75 * v,
          f = t % 2 ? 1 : -1;
        B.wire(-r0 * f, H * u, -r0, r1 * f, H * v, -r1, 0.08, 0x8f969a, MET);
        B.wire(-r0 * f, H * u, r0, r1 * f, H * v, r1, 0.08, 0x8f969a, MET);
        B.wire(-r0, H * u, -r0 * f, -r1, H * v, r1 * f, 0.08, 0x8f969a, MET);
      }
      for (const [yy, w] of [
        [H - 8, 4.6],
        [H - 4.4, 3.6],
        [H - 1, 2.6],
      ])
        B.box(-0.18, 0.18, yy, yy + 0.25, -w, w, 0x8f969a, MET, 63);
      if (p)
        for (const [yy, w] of [
          [H - 8.8, 4.4],
          [H - 8.8, -4.4],
          [H - 5.2, 3.4],
          [H - 5.2, -3.4],
        ]) {
          const i0 = I(s - 72),
            i1 = I(s),
            A = pt(i0, p[2] + w),
            C = pt(i1, d + w);
          B.set(0, 0, 0, 0, Math.floor(q[0] / 130) + ',' + Math.floor(q[1] / 130));
          let l = null;
          for (let t = 0; t <= 6; t++) {
            const u = t / 6,
              n = [A[0] + (C[0] - A[0]) * u, p[3] + (y - p[3]) * u + yy - 4 * 2.6 * u * (1 - u), A[1] + (C[1] - A[1]) * u];
            if (l) B.wire(...l, ...n, 0.05, 0x22262a, PNT);
            l = n;
          }
        }
      p = [q[0], q[1], d, y];
    }
  }
  // ---------- мосты: огни вдоль тросов ночью, лестницы на башнях
  {
    const a = G.zs0('bridge'),
      b = G.zs1('bridge'),
      T1 = a + (b - a) * 0.24,
      T2 = a + (b - a) * 0.76,
      h = s => (s < T1 ? 2 + 42 * Math.pow(Math.max(0, s - a) / (T1 - a), 1.5) : s > T2 ? 2 + 42 * Math.pow(Math.max(0, b - s) / (b - T2), 1.5) : 5 + 39 * ((s - (T1 + T2) / 2) / ((T2 - T1) / 2)) ** 2);
    for (let s = a + 3; s < b - 3; s += 5)
      for (const e of [-1, 1]) {
        over(s, 0);
        B.box(e * 15.4 - 0.08, e * 15.4 + 0.08, h(s) + 0.3, h(s) + 0.46, -0.08, 0.08, 0xffd9a0, LMP, 63);
      }
    const a2 = G.zs0('bridge2'),
      b2 = G.zs1('bridge2');
    for (let s = a2 + 3; s < b2 - 3; s += 5)
      for (const e of [-1, 1]) {
        over(s, 0);
        const y = 15 * Math.sin(((s - a2) / (b2 - a2)) * Math.PI);
        if (y > 2.4) B.box(e * 15 - 0.62, e * 15 - 0.56, y - 0.2, y + 0.2, -0.5, 0.5, 0x7fd8ff, NEO, 63).box(e * 15 + 0.56, e * 15 + 0.62, y - 0.2, y + 0.2, -0.5, 0.5, 0x7fd8ff, NEO, 63);
      }
  }
  // порталы: бетон между сводом и рамой, чтобы в углах не просвечивало небо
  for (const [s, o] of [
    [G.TA, -1],
    [G.TB, 1],
  ]) {
    over(s + o * 0.2, 0);
    const pr = [
      [14, -0.3],
      [14, 3.6],
      [12.4, 5.6],
      [8.6, 7],
      [3.5, 7.6],
      [-3.5, 7.6],
      [-8.6, 7],
      [-12.4, 5.6],
      [-14, 3.6],
      [-14, -0.3],
    ];
    for (let j = 0; j < 9; j++) {
      const [x0, y0] = pr[j],
        [x1, y1] = pr[j + 1],
        out = (x, y) => (Math.abs(x) > 13.9 ? [Math.sign(x) * 15.4, y] : [x * 1.18, 9]),
        A = out(x0, y0),
        C = out(x1, y1);
      for (const e of [0, 1]) e ? B.quad(x0, y0, 0, x1, y1, 0, C[0], C[1], 0, A[0], A[1], 0, 0x9a9488, MAT) : B.quad(x1, y1, 0, x0, y0, 0, A[0], A[1], 0, C[0], C[1], 0, 0x9a9488, MAT);
    }
  }
  // полный режим: портал из тёсаного камня, бетонные крылья с швами, карниз и перила поверху
  if (RICH)
    for (const [s, o] of [
      [G.TA, -1],
      [G.TB, 1],
    ]) {
      over(s + o * 0.6, -0.15);
      const st = 0xaeaca6,
        cn = 0x98989a;
      for (const e of [-1, 1]) {
        const X = (a, b) => (e > 0 ? [a, b] : [-b, -a]);
        B.box(...X(14.1, 50.1), -1.5, 17.5, -0.8, 0.8, cn, CON, 55);
        B.box(...X(14.1, 15.5), -1.4, 18.6, -1.2, 1.2, st, STN, 55);
        B.box(...X(13.9, 15.7), 18.6, 19.1, -1.4, 1.4, st, STN, 63);
        B.box(...X(15.5, 50.1), -1.5, 1.1, -1.05, 1.05, 0x857f73, STN, 63);
        for (let q = 21.5; q < 50; q += 6.4) B.box(...X(q, q + 0.7), 1.1, 17.3, -1, 1, st, CON, 51);
      }
      B.box(-14.1, 14.1, 7.9, 17.5, -0.8, 0.8, cn, CON, 59);
      B.box(-14.1, 14.1, 7.6, 8.6, -1.1, 1.1, st, STN, 60);
      for (let q = -13.2; q < 14; q += 2.4) B.box(q, q + 0.24, 7.7, 8.72, -1.16, 1.16, 0xbcb9b1, STN, 60);
      B.box(-51, 51, 17.3, 17.75, -1.05, 1.05, st, STN, 63);
      B.box(-51, 51, 17.75, 18.4, -1.3, 1.3, 0xbcb9b1, STN, 63);
      B.box(-1.5, 1.5, 7.62, 9.9, -1.35, 1.35, 0xbcb9b1, STN, 63); // замковый камень
    }
  // вышка аэропорта: гранёный ствол со швами, лестничные окна, галерея, стеклянная рубка, антенны
  if (tower) {
    B.set(tower[0], tower[1], tower[2], tower[3]);
    const cn = 0xc9c4b8,
      dk = 0x4a5056,
      n = 12,
      ring = (y0, y1, r0, r1, c, m) => B.cyl(0, 0, y0, y1, r0, r1, 24, c, m);
    ring(-1, 4.2, 5.2, 5.2, 0xb1aa9c, STN);
    ring(4.2, 4.6, 5.5, 5.5, dk, PNT);
    B.box(-1.1, 1.1, 0, 2.9, 5.0, 5.5, dk, PNT, 63);
    B.quad(-0.8, 0.05, 5.52, 0.8, 0.05, 5.52, 0.8, 2.6, 5.52, -0.8, 2.6, 5.52, 0xffffff, PIC, 'd2');
    B.cyl(0, 0, 4.6, 33.4, 3.1, 2.2, n, cn, CON, 0);
    for (let k = 0; k < n; k++) {
      // рёбра по граням ствола
      const a = (k / n) * TAU,
        c = Math.cos(a),
        q = Math.sin(a);
      B.bar(c * 3.12, 4.6, q * 3.12, c * 2.22, 33.4, q * 2.22, 0.3, 0xcfcabe, PNT);
    }
    for (let y = 9.4; y < 33; y += 4.8) ring(y, y + 0.22, 3.2 - (y - 4.6) * 0.031, 3.2 - (y - 4.6) * 0.031, 0xcfcabe, PNT);
    for (let k = 0; k < 6; k++)
      for (const j of [1, 4, 7, 10]) {
        const a = ((j + 0.5) / n) * TAU,
          y = 6.2 + k * 4.8,
          r = 3.04 - (y - 4.6) * 0.031,
          c = Math.cos(a),
          q = Math.sin(a);
        for (const [k_, h, m, col] of [[0.5, 0.14, PNT, 0x7c7a74], [0.34, 0, GLS, 0x24343c]]) {
          const R0 = r + (h ? 0 : 0.03);
          B.quad(c * R0 - q * k_, y - h, q * R0 + c * k_, c * R0 + q * k_, y - h, q * R0 - c * k_, c * (R0 - 0.06) + q * k_, y + 1.9 + h, q * (R0 - 0.06) - c * k_, c * (R0 - 0.06) - q * k_, y + 1.9 + h, q * (R0 - 0.06) + c * k_, col, m);
        }
      }
    ring(33.4, 36, 2.3, 5.4, 0xb9b4a8, CON);
    ring(36, 37.1, 5.4, 5.4, 0xdad5c9, PNT);
    ring(37.1, 37.35, 6.9, 6.9, dk, PNT);
    B.cyl(0, 0, 37.35, 41.2, 4.7, 5.9, 16, 0x1f3a48, GLS, 0);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU,
        b = ((k + 1) / 16) * TAU,
        c = Math.cos(a),
        q = Math.sin(a);
      B.bar(c * 4.74, 37.35, q * 4.74, c * 5.94, 41.2, q * 5.94, 0.13, 0xe2dfd6, PNT);
      B.bar(c * 6.8, 37.35, q * 6.8, c * 6.8, 38.4, q * 6.8, 0.06, 0xb9bdc0, MET);
      for (const y of [37.85, 38.4]) B.bar(c * 6.8, y, q * 6.8, Math.cos(b) * 6.8, y, Math.sin(b) * 6.8, 0.06, 0xb9bdc0, MET);
    }
    ring(41.2, 41.5, 6.5, 6.7, 0xdad5c9, PNT);
    ring(41.5, 42.2, 6.7, 5.6, dk, PNT);
    B.box(-1.7, 1.7, 42.2, 43.8, -1.4, 1.4, 0xb9b4a8, PNT, 63);
    B.cyl(0, 0, 43.8, 44.6, 0.35, 0.35, 10, dk, MET);
    B.box(-2.6, 2.6, 44.6, 45.3, -0.2, 0.2, 0xb3261e, PNT, 63); // локатор
    for (const [x, z, h] of [[3.4, 2, 6], [-3.6, 1.2, 4.4], [0, -3.6, 9.6]]) B.bar(x, 42, z, x, 42.2 + h, z, 0.12, h > 9 ? 0xb3261e : 0x8a8e92, MET);
  }
  // ---------- тоннель: вентиляторы, лотки, указатели выхода, стрелки полос
  for (let s = G.TA + 24; s < G.TB - 10; s += 34) {
    over(s, 0);
    for (const e of [-1, 1]) {
      B.cylZ(e * 4.3, 6.35, -1.6, 1.6, 0.52, 12, 0xc4c2ba, PNT);
      B.bar(e * 4.3, 6.8, -1, e * 4.3, 7.4, -1, 0.08, 0x4a4f54, MET);
      B.bar(e * 4.3, 6.8, 1, e * 4.3, 7.4, 1, 0.08, 0x4a4f54, MET);
      B.box(e * 12.9 - 0.25, e * 12.9 + 0.25, 4.35, 4.5, -17, 17, 0x5a6167, MET, 63);
    }
    B.box(-5.2, 5.2, 6.6, 6.75, 7.9, 8.1, 0x2a2d30, PNT, 63);
    for (const x of [-4, 0, 4]) {
      B.box(x - 0.42, x + 0.42, 5.85, 6.6, 7.9, 8.05, 0x101214, PNT, 63);
      B.bar(x, 6.45, 7.88, x, 6.05, 7.88, 0.09, 0x2dff7a, NEO);
      B.bar(x - 0.22, 6.24, 7.88, x, 6.02, 7.88, 0.08, 0x2dff7a, NEO);
      B.bar(x + 0.22, 6.24, 7.88, x, 6.02, 7.88, 0.08, 0x2dff7a, NEO);
    }
  }
  // ---------- старый город: собор с куполом виден над крышами
  {
    if (dome) {
      go(dome[0], dome[1]);
      const st = 0xe3d6bc,
        cu = 0x5f8f80;
      B.box(-10, 10, -2, 15, -15, 15, st, MAT, 55);
      for (const e of [-1, 1]) {
        B.quad(-10.6, 15, e * 15.6, e > 0 ? 10.6 : -10.6, 15, e * 15.6, 0, 22, e * 15.6, 0, 22, e * 15.6, st, MAT);
        B.quad(e * 10.8, 14.8, e * 15.8, e * 10.8, 14.8, -e * 15.8, 0, 22.2, -e * 15.8, 0, 22.2, e * 15.8, 0x8a4632, TIL);
        for (let k = -2; k <= 2; k++) B.box(...(e > 0 ? [10, 10.05] : [-10.05, -10]), 4, 11, k * 5.4 - 0.9, k * 5.4 + 0.9, 0x24343c, GLS, 3);
      }
      B.cyl(0, 2, 20, 29, 6, 6, 16, st, MAT, 0);
      for (let k = 0; k < 12; k++) B.box(Math.cos((k / 12) * TAU) * 6 - 0.3, Math.cos((k / 12) * TAU) * 6 + 0.3, 21, 28, 2 + Math.sin((k / 12) * TAU) * 6 - 0.3, 2 + Math.sin((k / 12) * TAU) * 6 + 0.3, 0xf0e6d0, MAT, 51);
      B.cyl(0, 2, 29, 29.7, 6.7, 6.7, 16, 0xf0e6d0, MAT);
      let r0 = 6.1;
      for (let k = 1; k <= 7; k++) {
        const t = (k / 7) * 1.45,
          r = 6.1 * Math.cos(t);
        B.cyl(0, 2, 29.7 + 7 * Math.sin(((k - 1) / 7) * 1.45), 29.7 + 7 * Math.sin(t), r0, r, 16, cu, PNT, 0);
        r0 = r;
      }
      B.cyl(0, 2, 36.4, 39, 1.1, 1, 8, st, MAT);
      B.cyl(0, 2, 39, 42.5, 1.2, 0.05, 8, cu, PNT, 0);
      B.bar(0, 42, 2, 0, 45, 2, 0.14, 0xe0b040, MET);
      for (const e of [-1, 1]) {
        B.box(e * 7.6 - 2.4, e * 7.6 + 2.4, -2, 26, -17.5, -12.7, st, MAT, 55);
        B.box(e * 7.6 - 2.7, e * 7.6 + 2.7, 26, 26.6, -17.8, -12.4, 0xf0e6d0, MAT, 63);
        B.cyl(e * 7.6, -15.1, 26.6, 34, 2.4, 0.05, 8, cu, PNT, 0);
        B.box(e * 7.6 - 0.7, e * 7.6 + 0.7, 19.5, 24, -17.55, -17.5, 0x1a1c20, GLS, 32);
      }
    }
  }
  return spans; // где над дорогой путепровод: его опоры стоят сразу за оградой
}
