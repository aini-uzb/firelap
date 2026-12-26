// Карта «Сухой порт»: ряды контейнеров, козловые краны над путями, поезда, склады с воротами, погрузочная площадка, развязка в два уровня. Вызывает hamlet.js
import * as T from 'three';
import { K } from './block.js';
import { U, fx } from './gfx.js';
import { frame, clamp } from './sim.js';
import { viaduct } from './tash.js';
const { MAT, MET, PNT, GLS, LMP, NEO, PIC, INK, CON, WIN, HOR, ROOF } = K;
const PAL = [0xa8321f, 0x2a5d8a, 0x3b7a4a, 0xd08a1c, 0x8f9497, 0x7a3b2c, 0xd8d4ca, 0x1f7f86],
  LC = 12.19, // контейнер: длина, ширина, высота
  WC = 2.44,
  HC = 2.6;
export function plan(c) {
  const { trk, hAt, dAt, farD, clear, K: GK, R, Z, P, fr, wd, spot, put, S, KW, KH, kx, kz } = c,
    L = trk.L,
    ds = trk.ds,
    o = { over: [], box: [], crane: [], rail: [], mast: [], truck: [], stak: [], port: [], spur: [], lamps: [], far: [], trees: [], semi: [], pal: [[], []], fork: [] },
    hold = (x, z, r) => {
      S.push({ t: '-', x, z, y: hAt(x, z), ry: 0, a: r * 0.7, b: r * 0.7, r, deep: 1, o: {} });
      clear.push([x, z, r + 1]);
    },
    // место не на дороге и не на развилке: за оградой с запасом
    off = (x, z, m) => {
      const n = trk.near(x, z);
      if (n < 0) return 1;
      const lf = (x - trk.x[n]) * trk.tz[n] - (z - trk.z[n]) * trk.tx[n] > 0;
      return dAt(x, z) > (lf ? trk.wl[n] : trk.wr[n]) + m;
    },
    free = (x, z, r) => !S.some(e => Math.hypot(e.x - x, e.z - z) < e.r + r),
    end = z => z.s0 + z.len;
  // ---------- эстакада над развязкой: опоры не стоят ни на одной из дорог
  {
    const F = trk.forks[0],
      f = fr(F.s0 + F.len * 0.56),
      a = Math.atan2(f.tx, f.tz) + Math.PI / 2 + 0.16,
      dx = Math.sin(a),
      dz = Math.cos(a);
    o.over.push({ x: f.x, z: f.z, y: f.y, dx, dz, up: 8.6, half: 270, ry: a, edge: 0xffa02e, free: (x, z) => off(x, z, 2) });
    for (let u = -270; u <= 270; u += 11) hold(f.x + dx * u, f.z + dz * u, 9);
  }
  // ---------- железная дорога: четыре пути справа от стартовой прямой, над ними козловые краны
  for (const x of [-76, -81.5, -92, -97.5]) o.rail.push({ x, z0: -1700, z1: 1650 });
  for (let z = -1700; z <= 1650; z += 14) hold(-87, z, 18);
  for (const z of [1120, 860, 420, -260, -640]) o.crane.push({ x: -87, z, y: hAt(-87, z), ry: 0, w: 20, h: 25 });
  // ---------- мощёная земля: площадки и ряды; у старта трава остаётся
  const paved = { box: 74, yard: 96, sheds: 80, hub: 10 };
  for (let b = 0; b < KH; b++)
    for (let a = 0; a < KW; a++) {
      const x = kx(a),
        z = kz(b),
        d = farD(x, z);
      let k = Math.abs(x + 87) < 26 && Math.abs(z + 25) < 1680 ? 1 : 0;
      if (d < 180) {
        const n = trk.near(x, z),
          zn = n >= 0 && trk.zone(n * ds),
          w = zn && paved[zn.id];
        if (w) {
          const lf = (x - trk.x[n]) * trk.tz[n] - (z - trk.z[n]) * trk.tx[n] > 0;
          k = Math.max(k, clamp((w - d + (lf ? trk.wl[n] : trk.wr[n])) / 6, 0, 1));
        }
      }
      if (k) GK[(b * KW + a) * 4 + 3] = Math.max(GK[(b * KW + a) * 4 + 3], 255 * k);
    }
  // ---------- рамка таможни над дорогой, боковые проезды закрыты блоками и шлагбаумом
  for (const s of [Z.box && Z.box.s0 + 90, Z.sheds && Z.sheds.s0 + 60, Z.yard && end(Z.yard) - 420]) {
    if (!s || Math.abs(trk.k[Math.floor(s / ds) % trk.N]) > 0.002) continue;
    o.port.push(s);
    for (const sd of [1, -1]) {
      const p = spot(s, sd, 2.2);
      hold(p.x, p.z, 2.6);
    }
  }
  for (const [id, u, sd] of [
    ['box', 0.36, 1],
    ['box', 0.68, -1],
    ['yard', 0.3, 1],
    ['yard', 0.72, -1],
    ['sheds', 0.42, -1],
  ]) {
    const z = Z[id];
    if (!z) continue;
    const s = z.s0 + z.len * u,
      p = spot(s, sd, 5);
    if (!free(p.x, p.z, 5)) continue;
    o.spur.push({ s, sd });
    for (let q = 4; q < 74; q += 7) {
      const e = spot(s, sd, q);
      hold(e.x, e.z, 5.5);
    }
  }
  // ---------- склады: длинной стороной к дороге
  const shed = (s, sd, off, h) => put('shed', spot(s, sd, off + h.d / 2), h.w / 2 + 1, h.d / 2 + 1, { m: 7, out: 5, gap: 4, h });
  if (Z.sheds)
    for (const sd of [1, -1])
      for (let s = Z.sheds.s0 + 40; s < end(Z.sheds) - 40; ) {
        const h = { w: 46 + R() * 22, d: 24 + R() * 8, H: 9 + R() * 3, c: P([0xd9d5ca, 0xb9c2c6, 0xe0d6c0, 0x9fb0b6]), ac: P([0xd0741c, 0x1f7f86, 0xa8321f, 0x2a5d8a]), n: (R() * 40) | 0 };
        s += shed(s + h.w / 2, sd, 17 + R() * 3, h) ? h.w + 9 + R() * 8 : 9;
      }
  if (Z.yard)
    for (let s = Z.yard.s0 + 60, i = 0; s < end(Z.yard) - 60; s += 150, i++)
      shed(s, i % 2 ? 1 : -1, 66, { w: 58, d: 28, H: 11, c: P([0xd9d5ca, 0xb9c2c6]), ac: P([0xd0741c, 0x2a5d8a]), n: (R() * 40) | 0 });
  // двор склада: полуприцепы задом к воротам, поддоны с грузом, вилочные погрузчики
  for (const e of S) {
    if (e.t != 'shed') continue;
    const { w, d } = e.o.h,
      m = Math.floor(w / 6.4),
      s = Math.sin(e.ry),
      q = Math.cos(e.ry),
      go = (x, z) => [e.x + q * x + s * z, e.z - s * x + q * z];
    for (let i = 0; i < m; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / m,
        [X, Q] = go(x, d / 2 + 7.4),
        [X1, Q1] = go(x, d / 2 + 14.6),
        r = R();
      if (r < 0.42 && off(X1, Q1, 1.2) && off(X, Q, 3) && !S.some(k => k !== e && Math.hypot(k.x - X, k.z - Q) < k.r + 8.5)) o.semi.push([X, hAt(X, Q), Q, e.ry + Math.PI, (R() * 4) | 0]);
      else if (r < 0.72)
        for (let j = 0; j < 3; j++) {
          const [a, b] = go(x - 1.6 + j * 1.6 + R() * 0.3, d / 2 + 2.2 + R() * 1.4);
          if (R() < 0.75 && off(a, b, 1.5)) o.pal[(R() * 2) | 0].push([a, hAt(a, b), b, e.ry + (R() - 0.5) * 0.3]);
        }
      else if (r < 0.84) {
        const [a, b] = go(x, d / 2 + 6 + R() * 3);
        if (off(a, b, 2)) o.fork.push([a, hAt(a, b), b, e.ry + R() * 6]);
      }
    }
  }
  for (const q of o.semi) hold(q[0], q[2], 7); // мачты, посты и ряды контейнеров встают в стороне от прицепов
  // ---------- контейнеры рядами вдоль дороги: три ряда, проезд, ещё три
  const pile = (x, z, ry, n, far) => {
      const y = hAt(x, z);
      for (let q = 0; q < n; q++) o.box.push([x, y + 0.06 + q * HC, z, ry + (R() - 0.5) * 0.012, (R() * PAL.length) | 0, far]);
    }, // far: дальний ряд, гофры на нём не видно
    // стопки не входят друг в друга: перекрытие повёрнутых прямоугольников с соседями по клеткам
    grid = new Map(),
    meet = (x, z, r) => {
      const a = Math.floor(x / 13),
        b = Math.floor(z / 13);
      for (let i = a - 1; i < a + 2; i++)
        for (let j = b - 1; j < b + 2; j++)
          for (const [p, q, e] of grid.get(i + ',' + j) || []) {
            const dx = p - x,
              dz = q - z,
              s = Math.abs(Math.sin(e - r)),
              c = Math.abs(Math.cos(e - r)),
              w = WC / 2 + (WC / 2) * c + (LC / 2) * s,
              l = LC / 2 + (LC / 2) * c + (WC / 2) * s,
              out = t => Math.abs(dx * Math.cos(t) - dz * Math.sin(t)) > w || Math.abs(dx * Math.sin(t) + dz * Math.cos(t)) > l;
            if (!out(r) && !out(e)) return 1;
          }
      const k = a + ',' + b;
      (grid.get(k) || grid.set(k, []).get(k)).push([x, z, r]);
      return 0;
    },
    // пятно под стопку: углы не заходят ни на дорогу, ни на соседей
    ok = (x, z, ry) => {
      const s = Math.sin(ry),
        q = Math.cos(ry);
      if (!free(x, z, 1.4)) return 0;
      for (const u of [-1, 0, 1]) for (const v of [-1, 1]) if (!off(x + s * u * 6.3 + q * v * 1.4, z + q * u * 6.3 - s * v * 1.4, 2.6)) return 0;
      return meet(x, z, ry) ? 0 : 1;
    },
    rows = (z, sd, a, b, base, hi) => {
      // ряды по три стоят вровень; на повороте шаг берётся по внутреннему ряду, чтобы углы соседних контейнеров не входили друг в друга
      for (const far of [0, 1]) {
        const G = base.filter(e => e - base[0] > 4 == far);
        let last = null;
        for (let s = z.s0 + a; G.length && s < end(z) - b; s += 0.5) {
          const f = fr(s),
            ry = Math.atan2(f.tx, f.tz),
            at = G.map(e => ((e = sd * (wd(f, sd) + e)), [f.x + f.tz * e, f.z - f.tx * e]));
          if (last && at.some(([x, q], i) => Math.hypot(x - last.at[i][0], q - last.at[i][1]) < LC + 0.45 + Math.abs(Math.sin(ry - last.ry)) * 1.5)) continue;
          last = { at, ry };
          const tall = 1 + ((R() * hi) | 0);
          for (const [x, q] of at) if (ok(x, q, ry)) pile(x, q, ry, clamp(tall + ((R() * 3) | 0) - 1, 1, hi), far);
        }
      }
    };
  if (Z.box) for (const sd of [1, -1]) rows(Z.box, sd, 30, 20, [9, 11.7, 14.4, 32, 34.7, 37.4], 5);
  if (Z.hub) for (const sd of [1, -1]) rows(Z.hub, sd, 40, 60, [22, 24.7, 27.4], 4);
  if (Z.yard) for (const sd of [1, -1]) rows(Z.yard, sd, 80, 80, [40, 42.7, 45.4], 3);
  if (Z.sheds) for (const sd of [1, -1]) rows(Z.sheds, sd, 30, 30, [66, 68.7, 71.4], 4);
  if (Z.rail) rows(Z.rail, 1, 40, 40, [18, 20.7], 3);
  // за путями у прямой
  for (let z = -1100; z < 1500; z += LC + 0.5) for (const x of [-112, -114.7, -117.4, -120.1]) if (R() < 0.9 && off(x, z, 6) && !meet(x, z, 0)) pile(x, z, 0, 1 + ((R() * 5) | 0), 1);
  // ---------- краны над рядами
  for (const [id, u, sd] of [
    ['box', 0.22, 1],
    ['box', 0.5, 1],
    ['box', 0.82, -1],
    ['yard', 0.14, 1],
    ['yard', 0.55, -1],
    ['yard', 0.86, 1],
  ]) {
    const z = Z[id];
    if (!z) continue;
    const f = fr(z.s0 + z.len * u),
      d = sd * (wd(f, sd) + (id == 'box' ? 22.8 : 42.7)),
      x = f.x + f.tz * d,
      q = f.z - f.tx * d;
    if (o.crane.some(e => Math.hypot(e.x - x, e.z - q) < 60) || [-1, 1].some(v => [-1, 1].some(w => !off(x + f.tz * v * 12.5 + f.tx * w * 6, q - f.tx * v * 12.5 + f.tz * w * 6, 1.6)))) continue;
    o.crane.push({ x, z: q, y: hAt(x, q), ry: Math.atan2(f.tx, f.tz), w: id == 'box' ? 15.8 : 8, h: 19 });
  }
  // ---------- тягачи и погрузчики на площадке, мачты света
  if (Z.yard)
    for (let s = Z.yard.s0 + 40; s < end(Z.yard) - 40; s += 11.5)
      for (const sd of [1, -1]) {
        if (R() < 0.42) continue;
        const p = spot(s, sd, 11 + ((R() * 3) | 0) * 9),
          ry = p.ry + (R() < 0.5 ? 1.5708 : 0) + (R() - 0.5) * 0.1,
          y = hAt(p.x, p.z);
        if (!free(p.x, p.z, 8.4) || !off(p.x, p.z, 9.5)) continue;
        hold(p.x, p.z, 8.4);
        o[R() < 0.72 ? 'truck' : 'stak'].push([p.x, y, p.z, ry, (R() * 4) | 0]);
      }
  for (let s = 260, n = 0; s < L - 200; s += 118, n++) {
    const p = spot(s, n % 2 ? 1 : -1, 6.2);
    if (!free(p.x, p.z, 1.6)) continue;
    o.mast.push([p.x, hAt(p.x, p.z), p.z, p.ry]);
    hold(p.x, p.z, 1.6);
  }
  for (let k = 0, st = trk.land.lamp[0]; (k + 0.5) * st < L; k++) {
    const s = (k + 0.5) * st;
    if (s > 130 && s < L - 100) o.lamps.push([s, k % 2 ? -1 : 1]);
  }
  // ---------- вокруг: дальние склады, силосы и трубы
  const [mx, mz] = trk.land.mid,
    [ex, ez] = trk.land.size.map(v => v / 2 - 120);
  for (let q = 0; q < 2200 && o.far.length < 120; q++) {
    const x = mx + (R() * 2 - 1) * ex,
      z = mz + (R() * 2 - 1) * ez,
      d = farD(x, z);
    if (d < 190 || d > 1100 || Math.abs(x + 100) < 90 || R() > 1.1 - d / 1100) continue;
    if (o.far.some(e => Math.hypot(e.x - x, e.z - z) < 90)) continue;
    const t = R() < 0.66 ? 0 : R() < 0.6 ? 1 : 2,
      e = { t, x, z, y: hAt(x, z), w: 44 + R() * 60, d: 24 + R() * 24, h: 8 + R() * 6, ry: ((R() * 2) | 0) * 1.5708 + 0.1, c: P([0xc9c5ba, 0xa9b2b6, 0xd0c6b0, 0x8fa0a6]) };
    o.far.push(e);
    clear.push([x, z, t ? 22 : Math.hypot(e.w, e.d) / 2 + 5]);
  }
  return o;
}
// светящиеся щиты рамок: стрелки, без слов
function arrows() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#0b0d0e';
  x.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 4; i++) {
    x.fillStyle = i % 3 ? '#2fff8a' : '#ffb02e';
    x.beginPath();
    for (const [a, b] of [
      [48, 10],
      [80, 10],
      [80, 30],
      [104, 30],
      [64, 56],
      [24, 30],
      [48, 30],
    ])
      x.lineTo(a + i * 128, b);
    x.fill();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function build({ B, k, PL, X, form, list, M4, hAt, add, trk, solid }) {
  const { at, side, lod, rect } = k,
    key = (x, z) => Math.floor(x / 150) + ',' + Math.floor(z / 150),
    TOP = 0xe9e4d8;
  // ---------- контейнер: гофра с длинных боков, двери с запорами
  const can = (b, c, y = 0, lab = 0, far = 0) => {
    b.box(-WC / 2 + 0.05, WC / 2 - 0.05, y, y + HC - 0.02, -LC / 2 + 0.05, LC / 2 - 0.05, c, PNT, 63);
    for (const e of [-1, 1]) {
      const x = e * (WC / 2 + 0.012),
        l = 2.6 * e;
      if (far) {
        b.quad(x, y + 0.7, l, x, y + 0.7, -l, x, y + 2.05, -l, x, y + 2.05, l, c, INK, 'c' + lab);
        continue;
      }
      for (let i = 0; i < 13; i++) {
        const z = -LC / 2 + 0.55 + i * 0.925;
        b.box(e > 0 ? WC / 2 - 0.05 : -WC / 2, e > 0 ? WC / 2 : -WC / 2 + 0.05, y + 0.16, y + HC - 0.18, z - 0.24, z + 0.24, c, PNT, e > 0 ? 49 : 50);
      }
      for (const z of [-LC / 2 + 0.1, LC / 2 - 0.1]) b.box((e * WC) / 2 - 0.1, (e * WC) / 2 + 0.02, y, y + HC, z - 0.1, z + 0.1, c, PNT, 63);
      b.box(-0.05 + e * 0.35, 0.05 + e * 0.35, y + 0.1, y + HC - 0.1, LC / 2 - 0.05, LC / 2 + 0.02, 0x9aa1a4, MET, 19);
      b.quad(x, y + 0.7, l, x, y + 0.7, -l, x, y + 2.05, -l, x, y + 2.05, l, c, INK, 'c' + lab);
    }
  };
  // форма белая, цвет у каждого контейнера свой; в клетке 130 м стоят две компании из четырёх: вместо шестнадцати списков на клетку не больше четырёх
  const TINT = PAL.map(h => new T.Color().setRGB(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255)),
    firm = ([x, , z, , c]) => (Math.abs(Math.floor(x / 130) * 7 + Math.floor(z / 130) * 3) + (c & 1)) % 4;
  for (let c = 0; c < 4; c++)
    for (const far of [0, 1]) {
      const Q = X.box.filter(q => firm(q) == c && q[5] == far);
      list(
        form(b => can(b, 0xffffff, 0, c, far)),
        Q.map(([x, y, z, ry]) => M4(x, y, z, ry)),
        null,
        760,
        Q.map(q => TINT[q[4]]),
      );
    }
  // ---------- железная дорога: рельсы, шпалы, составы с контейнерами
  for (const r of X.rail)
    for (let z = r.z0; z < r.z1; z += 25) {
      const y = hAt(r.x, z),
        y1 = hAt(r.x, z + 25);
      B.set(0, 0, 0, 0, key(r.x, z));
      for (const e of [-0.76, 0.76]) {
        const a = r.x + e - 0.04,
          b = r.x + e + 0.04;
        B.quad(a, y + 0.36, z, a, y1 + 0.36, z + 25, b, y1 + 0.36, z + 25, b, y + 0.36, z, 0xc9ccce, MET);
        B.quad(b, y1 + 0.1, z + 25, b, y + 0.1, z, b, y + 0.36, z, b, y1 + 0.36, z + 25, 0x6e5442, MET);
        B.quad(a, y + 0.1, z, a, y1 + 0.1, z + 25, a, y1 + 0.36, z + 25, a, y + 0.36, z, 0x6e5442, MET);
      }
      B.quad(r.x - 2, y + 0.12, z, r.x - 2, y1 + 0.12, z + 25, r.x + 2, y1 + 0.12, z + 25, r.x + 2, y + 0.12, z, 0x7d766a, ROOF);
      B.lod(1);
      for (let q = 0; q < 25; q += 0.75) B.box(r.x - 1.3, r.x + 1.3, y + 0.1, y + 0.2 + ((y1 - y) * q) / 25, z + q, z + q + 0.24, 0x9a948a, CON, 55);
      B.lod(0);
    }
  const wagon = () =>
      form(b => {
        b.box(-1.2, 1.2, 0.95, 1.2, -6.7, 6.7, 0x3a3f43, MET);
        b.box(-0.25, 0.25, 0.55, 0.95, -6.2, 6.2, 0x2f3336, MET);
        for (const z of [-4, 4]) b.box(-1.05, 1.05, 0.42, 0.78, z - 1.5, z + 1.5, 0x33302c, MET);
        for (const z of [-4.9, -3.1, 3.1, 4.9]) for (const e of [-0.78, 0.78]) (b.box(e - 0.07, e + 0.07, 0.02, 0.9, z - 0.3, z + 0.3, 0x2a2624, MET), b.box(e - 0.06, e + 0.06, 0.14, 0.78, z - 0.43, z + 0.43, 0x2a2624, MET));
        for (const e of [-1, 1]) b.box(-0.2, 0.2, 0.86, 1.08, e * 6.7 - 0.35, e * 6.7 + 0.35, 0x2a2624, MET);
      }),
    WG = Array.from({ length: PAL.length + 1 }, () => []),
    loco = form(b => {
      const c = 0xc9701c;
      b.box(-1.45, 1.45, 0.9, 1.5, -9, 9, 0x2f3336, MET);
      b.box(-1.1, 1.1, 1.5, 3.7, -8.4, 4.4, c, PNT);
      b.box(-1.45, 1.45, 1.5, 4.3, 4.4, 8, c, PNT);
      b.box(-1.5, 1.5, 4.3, 4.45, 4.2, 8.2, 0x2f3336, PNT);
      b.box(-1.47, 1.47, 2.9, 3.8, 4.8, 7.6, 0x1c2428, GLS, 3);
      b.box(-1.1, 1.1, 2.8, 3.85, 8, 8.03, 0x1c2428, GLS, 16);
      for (const e of [-0.9, 0.9]) b.box(e - 0.2, e + 0.2, 1.7, 1.95, 8.02, 8.08, 0xfff2d8, LMP, 16);
      for (let z = -7.6; z < 4; z += 0.9) b.box(-1.13, 1.13, 1.9, 3.3, z, z + 0.5, 0x8a4f16, PNT, 3);
      for (const z of [-6, -4, 4, 6]) for (const e of [-0.78, 0.78]) b.box(e - 0.07, e + 0.07, 0.02, 1, z - 0.45, z + 0.45, 0x2a2624, MET);
    }),
    LO = [];
  X.rail.forEach((r, i) => {
    const a = [-1500, -980, 180, -300][i],
      n = [98, 134, 98, 105][i],
      e = a + n * 14;
    LO.push(M4(r.x, hAt(r.x, e + 2) + 0.36, e + 2, 0));
    for (let q = 0, z = a; q < n; q++, z += 14) {
      const m = (q * 7 + i * 3 + ((q * q) % 5)) % 11;
      WG[Math.min(m, PAL.length)].push(M4(r.x, hAt(r.x, z) + 0.36, z, 0));
    }
  });
  // платформы одним списком, контейнеры на них белой формой со своим цветом
  list(wagon(), WG.flat(), null, 900);
  for (const lab of [0, 1]) {
    const Q = WG.slice(0, PAL.length).flatMap((M, c) => (c % 2 == lab ? M.map(m => [m, TINT[c]]) : []));
    list(
      form(b => can(b, 0xffffff, 1.2, lab ? 3 : 0, 1)),
      Q.map(q => q[0]),
      null,
      900,
      Q.map(q => q[1]),
    );
  }
  list(loco, LO, null, 900);
  // ---------- козловой кран: две рамы, мост из двух балок, кабина, спредер с контейнером
  for (const q of X.crane) {
    const { w, h } = q,
      c = 0xd9631e,
      s = Math.sin(q.ry),
      e0 = Math.cos(q.ry);
    at(q.x, q.y, q.z, q.ry);
    for (const e of [-1, 1]) {
      for (const z of [-5.2, 5.2]) {
        B.bar(e * w, 0.4, z, e * (w - 0.6), h, z * 0.62, 0.85, c, PNT);
        B.box(e * w - 0.8, e * w + 0.8, -0.6, 0.9, z - 1.5, z + 1.5, 0x3a3f43, MET);
        solid.push({ k: 'col', m: M4(q.x + e0 * e * w + s * z, q.y, q.z - s * e * w + e0 * z, q.ry), a: 0.8, b: 1.5, h: 10 });
      }
      B.bar(e * w, 1.6, -5.2, e * w, 1.6, 5.2, 0.6, c, PNT);
      B.bar(e * (w - 0.3), h * 0.55, -4.3, e * (w - 0.3), h * 0.55, 4.3, 0.45, c, PNT);
      B.bar(e * (w - 0.1), 1.6, -5, e * (w - 0.3), h * 0.55, 4.2, 0.22, c, PNT);
    }
    for (const z of [-3.1, 3.1]) {
      B.box(-w - 6, w + 6, h, h + 1.9, z - 0.55, z + 0.55, c, PNT);
      B.box(-w - 6, w + 6, h + 0.75, h + 1.05, z * 1.18 - 0.02, z * 1.18 + 0.02, TOP, PNT, z > 0 ? 16 : 32);
      B.quad(-w - 6, h + 1.9, z + 0.6, w + 6, h + 1.9, z + 0.6, w + 6, h + 2.9, z + 0.6, -w - 6, h + 2.9, z + 0.6, 0xd8b020, HOR);
      B.quad(w + 6, h + 1.9, z + 0.6, -w - 6, h + 1.9, z + 0.6, -w - 6, h + 2.9, z + 0.6, w + 6, h + 2.9, z + 0.6, 0xd8b020, HOR);
    }
    for (const x of [-w - 5.6, 0, w + 5.6]) B.box(x - 0.4, x + 0.4, h + 0.2, h + 1.4, -3, 3, c, PNT);
    // тележка, кабина, тросы, спредер с грузом
    const u = w * (((Math.abs(q.z) * 13.7) % 1) * 0.9 - 0.45),
      y = 16 + ((Math.abs(q.z) * 3.1) % 1.5) - (h < 22 ? 0.6 : 0);
    B.box(u - 2, u + 2, h + 1.9, h + 3.6, -3.4, 3.4, 0x8f9497, PNT);
    B.box(u + 2.2, u + 4.4, h - 2.6, h - 0.1, -1.2, 1.2, TOP, PNT);
    B.box(u + 2.15, u + 4.45, h - 2.2, h - 0.9, -1.25, 1.25, 0x1c2428, GLS, 51);
    for (const a of [-1, 1]) for (const z of [-2.2, 2.2]) B.bar(u + a, y + 0.4, z, u + a, h + 1.9, z, 0.05, 0x22262a, MET);
    B.box(u - 1.2, u + 1.2, y, y + 0.45, -6, 6, 0xd8b020, PNT);
    B.box(u - WC / 2, u + WC / 2, y - HC, y, -LC / 2, LC / 2, PAL[Math.abs(Math.round(q.z)) % PAL.length], PNT, 63);
    for (const a of [-1, 1]) {
      B.box(a * (w - 2) - 0.7, a * (w - 2) + 0.7, h - 0.2, h, -3.6, -2.6, 0xfff0d0, LMP, 63);
      B.box(a * (w + 5.8) - 0.2, a * (w + 5.8) + 0.2, h + 2.9, h + 3.3, -0.2, 0.2, 0xff2a1a, NEO);
      B.box(a * w - 0.5, a * w + 0.5, h * 0.55 + 0.24, h * 0.55 + 0.4, -3.6, 3.6, 0xffa02e, NEO, 51);
    }
  }
  // ---------- склад: профлист, ворота с доками и светом, козырёк, номер, фонари на крыше
  for (const e of PL.S) {
    if (e.t != 'shed') continue;
    const { w, d, H, c, ac, n } = e.o.h,
      a = w / 2,
      b = d / 2;
    at(e.x, e.y, e.z, e.ry);
    B.box(-a - 0.4, a + 0.4, -e.deep, 1.15, -b - 0.4, b + 0.4, 0xa8a499, CON, 51);
    for (let i = 0; i < 4; i++) {
      const W = i % 2 ? d : w,
        zf = i % 2 ? a : b;
      side(i);
      rect(-W / 2, W / 2, 1.15, H, zf, c, PNT);
      lod(1);
      for (let x = -W / 2 + 0.6; x < W / 2; x += 1.2) B.box(x - 0.13, x + 0.13, 1.15, H, zf, zf + 0.09, c, PNT, 19);
      lod(0);
      rect(-W / 2, W / 2, H - 1.5, H - 0.5, zf + 0.11, ac, PNT);
      B.box(-W / 2 - 0.1, W / 2 + 0.1, H - 0.1, H + 0.3, zf, zf + 0.3, 0x3a3f43, PNT);
    }
    side(0);
    B.quad(-a, H, b, a, H, b, a, H + 1.6, 0, -a, H + 1.6, 0, 0x9aa1a4, ROOF);
    B.quad(a, H, -b, -a, H, -b, -a, H + 1.6, 0, a, H + 1.6, 0, 0x9aa1a4, ROOF);
    B.quad(a, H, b, a, H, -b, a, H + 1.6, 0, a, H + 1.6, 0, c, PNT);
    B.quad(-a, H, -b, -a, H, b, -a, H + 1.6, 0, -a, H + 1.6, 0, c, PNT);
    for (let x = -a + 6; x < a - 4; x += 12) (B.cyl(x, 0, H + 1.4, H + 2.4, 0.6, 0.6, 12, 0xb9c0c4, MET, 0), B.cyl(x, 0, H + 2.4, H + 2.8, 0.9, 0.3, 12, 0xb9c0c4, MET));
    const m = Math.floor(w / 6.4),
      bw = w / m;
    B.box(-a, a, 5, 5.22, b, b + 2.6, 0x3a3f43, PNT);
    B.box(-a, a, 4.95, 5, b + 2.3, b + 2.5, 0xffc27a, LMP, 8);
    for (let i = 0; i < m; i++) {
      const x = -a + (i + 0.5) * bw,
        op = (n + i * 5) % 7 < 2;
      B.box(x - 1.75, x + 1.75, 1.15, 4.75, b, b + 0.24, 0x22262a, PNT);
      rect(x - 1.45, x + 1.45, 1.3, 4.5, b + 0.26, op ? 0xffd9a0 : ac, op ? WIN : PNT);
      if (!op) for (let y = 1.9; y < 4.4; y += 0.6) B.box(x - 1.45, x + 1.45, y, y + 0.05, b + 0.26, b + 0.3, 0x2b3034, PNT, 28);
      for (const q of [-1.6, 1.6]) B.box(x + q - 0.12, x + q + 0.12, 0.5, 1.2, b + 0.4, b + 0.7, 0x15181a, PNT);
    }
    rect(-6, 6, H - 3.6, H - 1.7, b + 0.14, 0xffffff, PIC, 's' + (n % 40));
  }
  // ---------- эстакада
  for (const q of X.over) viaduct(B, q, hAt, solid, M4);
  // ---------- рамка таможни: ноги за оградой, наверху щит со стрелками, лицом к едущим
  const sm = fx(new T.MeshStandardMaterial({ color: 0x101010, roughness: 0.4, emissive: 0xffffff, emissiveMap: arrows(), emissiveIntensity: 1 }));
  for (const s of X.port) {
    const f = frame(trk, s, {}),
      ry = Math.atan2(-f.tx, -f.tz),
      xl = -(f.wl + 2.2), // местная ось x смотрит на правую сторону дороги
      xr = f.wr + 2.2,
      y = 7.4;
    at(f.x, f.y, f.z, ry);
    for (const x of [xl, xr]) {
      const wx = f.x + Math.cos(ry) * x,
        wz = f.z - Math.sin(ry) * x,
        g = Math.min(0, hAt(wx, wz) - f.y) - 1;
      B.box(x - 0.55, x + 0.55, g, y + 2.5, -0.6, 0.6, 0xd0741c, PNT);
      B.box(x - 0.6, x + 0.6, 0.6, 1.5, -0.65, 0.65, 0x1c1c1a, PNT, 51);
      B.box(x - 0.57, x + 0.57, 3, 3.3, -0.62, 0.62, 0x2fff8a, NEO, 51);
      solid.push({ k: 'col', m: M4(wx, f.y, wz, ry), a: 0.55, b: 0.6, h: 9 });
    }
    B.box(xl, xr, y, y + 0.5, -0.7, 0.7, 0x3a3f43, MET);
    B.box(xl, xr, y + 2.1, y + 2.5, -0.7, 0.7, 0x3a3f43, MET);
    B.box(xl, xr, y + 0.5, y + 2.1, -0.4, 0.3, 0x23292c, PNT);
    B.box(xl, xr, y - 0.06, y, -0.2, 0.2, 0xffc27a, LMP, 8);
    add(new T.Mesh(new T.PlaneGeometry(13, 1.5).translate(0, y + 1.3, 0.33).applyMatrix4(M4(f.x, f.y, f.z, ry)), sm), 0, 0);
  }
  // ---------- закрытые проезды: блоки, шлагбаум с огнями
  for (const { s, sd } of X.spur) {
    const f = frame(trk, s, {}),
      d = sd * ((sd > 0 ? f.wl : f.wr) + 3.4),
      x = f.x + f.tz * d,
      z = f.z - f.tx * d;
    at(x, hAt(x, z), z, Math.atan2(-sd * f.tz, sd * f.tx));
    for (let i = -2; i <= 2; i++) (B.box(i * 2.1 - 0.95, i * 2.1 + 0.95, -0.5, 0.85, -0.35, 0.35, i % 2 ? 0xd8d4ca : 0xc23a22, CON, 63), B.box(i * 2.1 - 0.95, i * 2.1 + 0.95, 0.85, 1, -0.2, 0.2, i % 2 ? 0xd8d4ca : 0xc23a22, CON));
    B.box(-5.8, -5.3, -0.5, 1.2, -1.9, -1.4, 0xd8b020, PNT);
    B.box(-5.6, 5.4, 1.02, 1.16, -1.7, -1.6, 0xd8d4ca, PNT);
    for (let i = 0; i < 5; i++) B.box(-5 + i * 2.2, -3.9 + i * 2.2, 1.01, 1.17, -1.71, -1.59, 0xc23a22, PNT);
    for (const u of [-4, 0, 4]) B.box(u - 0.1, u + 0.1, 1.17, 1.35, -1.74, -1.56, 0xff3a1a, NEO);
  }
  // ---------- тягач с полуприцепом, погрузчик контейнеров
  const truck = (c, box) =>
      form(b => {
        b.box(-1.2, 1.2, 0.95, 3.5, 5.6, 7.7, c, PNT);
        b.box(-1.15, 1.15, 3.5, 3.9, 5.7, 7.1, c, PNT);
        b.box(-1.05, 1.05, 2.2, 3.2, 7.7, 7.74, 0x12181b, GLS, 16);
        b.box(-1.22, 1.22, 2.25, 3.1, 6.3, 7.4, 0x12181b, GLS, 3);
        b.box(-1.2, 1.2, 0.6, 1.15, 7.6, 7.95, 0x2b3034, PNT);
        for (const e of [-0.85, 0.85]) b.box(e - 0.22, e + 0.22, 1.2, 1.42, 7.7, 7.76, 0xfff2d8, LMP, 16);
        b.box(-0.45, 0.45, 0.7, 1.2, -7.6, 6, 0x2b3034, MET);
        for (const z of [6.9, 4.4, 3.2, -4.4, -5.6, -6.8]) for (const e of [-0.98, 0.98]) (b.box(e - 0.17, e + 0.17, 0.02, 1, z - 0.36, z + 0.36, 0x17191b, MAT), b.box(e - 0.16, e + 0.16, 0.16, 0.86, z - 0.49, z + 0.49, 0x17191b, MAT));
        can(
          { box: (x0, x1, y0, y1, z0, z1, ...q) => b.box(x0, x1, y0, y1, z0 - 0.9, z1 - 0.9, ...q), quad: (x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, ...q) => b.quad(x0, y0, z0 - 0.9, x1, y1, z1 - 0.9, x2, y2, z2 - 0.9, x3, y3, z3 - 0.9, ...q) },
          PAL[box],
          1.22,
          box % 4,
        );
      }),
    stak = form(b => {
      const c = 0xe0a01c;
      b.box(-1.7, 1.7, 0.9, 2.2, -4.4, 2.6, c, PNT);
      b.box(-0.8, 0.8, 2.2, 3.9, -2.4, -0.6, 0x1c2428, GLS);
      b.box(-0.9, 0.9, 3.9, 4.05, -2.5, -0.5, c, PNT);
      b.bar(0, 3.4, -3.9, 0, 8.4, 5.4, 0.7, c, PNT);
      b.bar(0, 2.1, 1.6, 0, 6, 1.2, 0.3, 0xb9c0c4, MET);
      b.box(-6, 6, 7.2, 7.65, 4.8, 5.7, 0xc23a22, PNT);
      for (const [z, r] of [
        [1.7, 0.85],
        [-3.4, 0.7],
      ])
        for (const e of [-1.5, 1.5]) (b.box(e - 0.35, e + 0.35, 0, r * 2, z - r * 0.6, z + r * 0.6, 0x17191b, MAT), b.box(e - 0.33, e + 0.33, r * 0.3, r * 1.7, z - r, z + r, 0x17191b, MAT));
      b.box(-0.15, 0.15, 4.05, 4.3, -1.6, -1.3, 0xffa02e, NEO);
    });
  [
    [0xd8d4ca, 1],
    [0xa8321f, 6],
    [0x2a5d8a, 3],
    [0x2b3034, 2],
  ].forEach(([c, b], i) =>
    list(
      truck(c, b),
      X.truck.filter(q => q[4] == i).map(q => M4(...q.slice(0, 4))),
      null,
      700,
    ),
  );
  // полуприцеп на опорах у ворот, поддоны, вилочный погрузчик
  for (let c = 0; c < 4; c++)
    list(
      form(b => {
        can(b, PAL[(c * 3 + 1) % 8], 1.22, c, 1);
        b.box(-0.45, 0.45, 0.75, 1.22, -6, 6, 0x2b3034, MET);
        for (const e of [-0.8, 0.8]) (b.box(e - 0.08, e + 0.08, 0, 1.22, 3.6, 3.76, 0x5a6167, MET), b.box(e - 0.2, e + 0.2, 0, 0.06, 3.5, 3.86, 0x5a6167, MET));
        for (const z of [-5.2, -4]) for (const e of [-0.98, 0.98]) (b.box(e - 0.17, e + 0.17, 0.02, 1, z - 0.36, z + 0.36, 0x17191b, MAT), b.box(e - 0.16, e + 0.16, 0.16, 0.86, z - 0.49, z + 0.49, 0x17191b, MAT));
      }),
      X.semi.filter(q => q[4] == c).map(q => M4(...q.slice(0, 4))),
      null,
      600,
    );
  for (const v of [0, 1])
    list(
      form(b => {
        const w = 0xa8824f;
        for (const y of v ? [0, 0.16, 0.32, 0.48, 0.64, 0.8, 0.96] : [0]) {
          for (const z of [-0.5, 0, 0.5]) b.box(-0.6, 0.6, y, y + 0.09, z - 0.06, z + 0.06, 0x8a6a40, MAT, 51);
          b.box(-0.6, 0.6, y + 0.09, y + 0.13, -0.55, 0.55, w, MAT);
        }
        if (!v) (b.box(-0.55, 0.55, 0.13, 1.25, -0.5, 0.5, 0xc9c0a8, PNT), b.box(-0.57, 0.57, 0.5, 0.62, -0.52, 0.52, 0x2a5d8a, PNT, 51), b.box(-0.3, 0.45, 1.25, 1.75, -0.4, 0.3, 0xb08a5a, MAT));
      }),
      X.pal[v].map(q => M4(...q)),
      null,
      320,
    );
  list(
    form(b => {
      const c = 0xd0741c;
      b.box(-0.55, 0.55, 0.3, 1.1, -1.3, 0.5, c, PNT);
      b.box(-0.5, 0.5, 1.1, 1.3, -1.3, -0.5, 0x2b3034, PNT);
      for (const e of [-0.5, 0.5]) (b.bar(e, 1.1, 0.45, e, 2.1, 0.2, 0.07, 0x2b3034, MET), b.bar(e, 1.3, -1.1, e, 2.1, -0.7, 0.07, 0x2b3034, MET), b.box(e * 0.8 - 0.05, e * 0.8 + 0.05, 0.1, 2.6, 0.62, 0.74, 0x5a6167, MET), b.box(e * 0.6 - 0.06, e * 0.6 + 0.06, 0.1, 0.16, 0.74, 1.8, 0x5a6167, MET));
      b.box(-0.56, 0.56, 2.1, 2.16, -0.8, 0.3, 0x2b3034, PNT);
      b.box(-0.08, 0.08, 2.16, 2.32, -0.3, -0.14, 0xffa02e, NEO);
      for (const z of [-0.95, 0.25]) for (const e of [-0.58, 0.58]) (b.box(e - 0.1, e + 0.1, 0, 0.5, z - 0.18, z + 0.18, 0x17191b, MAT), b.box(e - 0.09, e + 0.09, 0.09, 0.41, z - 0.25, z + 0.25, 0x17191b, MAT));
    }),
    X.fork.map(q => M4(...q)),
    null,
    320,
  );
  list(
    stak,
    X.stak.map(q => M4(...q.slice(0, 4))),
    null,
    700,
  );
  // ---------- высокая мачта с венцом прожекторов
  list(
    form(b => {
      b.cyl(0, 0, -0.6, 0.8, 0.7, 0.6, 12, 0x9a948a, CON);
      b.cyl(0, 0, 0.8, 26, 0.34, 0.16, 10, 0x9aa1a4, MET, 0);
      b.cyl(0, 0, 25.4, 25.7, 1.5, 1.5, 16, 0x5a6167, MET);
      for (let i = 0; i < 8; i++) {
        const x = Math.cos(i * 0.7854) * 1.7,
          z = Math.sin(i * 0.7854) * 1.7;
        b.box(x - 0.32, x + 0.32, 25, 25.4, z - 0.32, z + 0.32, 0xffe6bd, LMP, 63);
        b.box(x - 0.36, x + 0.36, 25.4, 25.55, z - 0.36, z + 0.36, 0x3a3f43, PNT);
      }
      b.box(-0.18, 0.18, 26, 26.35, -0.18, 0.18, 0xff2a1a, NEO);
    }),
    X.mast.map(q => M4(...q)),
    null,
    1100,
  );
  // ---------- фонарь у дороги
  const LM = [];
  for (const [s, sd] of X.lamps) {
    const f = frame(trk, s, {}),
      d = sd * ((sd > 0 ? f.wl : f.wr) + 1.5),
      x = f.x + f.tz * d,
      z = f.z - f.tx * d;
    if (!PL.hit(x, z, 0.4)) LM.push(M4(x, hAt(x, z), z, Math.atan2(-sd * f.tz, sd * f.tx)));
  }
  list(
    form(b => {
      const c = 0x5a6167;
      b.cyl(0, 0, -0.5, 0.6, 0.2, 0.17, 10, 0x9a948a, CON);
      b.cyl(0, 0, 0.6, 9.2, 0.1, 0.075, 8, c, MET, 0);
      b.bar(0, 9.15, 0, 0, 9.5, 3.2, 0.09, c, MET);
      b.box(-0.2, 0.2, 9.42, 9.56, 2.1, 3.4, c, PNT, 55);
      b.box(-0.16, 0.16, 9.36, 9.43, 2.15, 3.35, 0xffc27a, LMP, 63);
    }),
    LM,
    'lamp',
    900,
  );
  // ---------- вдали: склады, силосы, трубы
  for (const e of X.far) {
    at(e.x, e.y, e.z, e.ry);
    if (e.t == 0) {
      B.box(-e.w / 2, e.w / 2, -5, e.h, -e.d / 2, e.d / 2, e.c, PNT, 51);
      B.box(-e.w / 2 - 0.3, e.w / 2 + 0.3, e.h, e.h + 0.7, -e.d / 2 - 0.3, e.d / 2 + 0.3, 0x5a6167, ROOF);
      for (let i = 0; i < 4; i++) {
        const W = (i % 2 ? e.d : e.w) / 2 - 3;
        side(i);
        rect(-W, W, e.h - 3, e.h - 1.8, (i % 2 ? e.w : e.d) / 2 + 0.05, 0xffd9a0, WIN);
      }
      side(0);
    } else if (e.t == 1)
      for (let i = 0; i < 4; i++) {
        const x = -15 + i * 10;
        B.cyl(x, 0, -4, 24, 4.6, 4.6, 18, 0xd3d0c6, CON, 0);
        B.cyl(x, 0, 24, 26, 4.6, 1, 18, 0xb9b6ad, MET);
        B.box(x - 0.2, x + 0.2, 26, 26.4, -0.2, 0.2, 0xff2a1a, NEO);
      }
    else {
      B.cyl(0, 0, -4, 58, 3.2, 1.9, 16, 0xb0685a, MAT, 0);
      for (const y of [44, 51]) B.cyl(0, 0, y, y + 2.6, 2.3, 2.25, 16, 0xe9e4d8, MAT, 0);
      B.box(-0.3, 0.3, 58, 58.6, -0.3, 0.3, 0xff2a1a, NEO);
    }
  }
  return () => {
    sm.emissiveIntensity = 0.8 + 1.1 * U.night.value;
  };
}
