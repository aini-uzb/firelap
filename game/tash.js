// Карта «Ташкент · Свет кольца»: эстакады над стартом, бульвар с чинарами, дома с решётками, канал в каменных берегах, стеклянный квартал, экраны с узором и светящееся кольцо.
// plan() решает, где что стоит, build() складывает в общие сетки. Вызывает hamlet.js.
import * as T from 'three';
import { K } from './block.js';
import { U, fx } from './gfx.js';
import { frame, clamp, lerp } from './sim.js';
const { MAT, MET, PNT, GLS, CLO, LMP, NEO, PIC, STN, CON, WIN, GLC, XBR, ORN, TIL, ROOF } = K,
  TAU = Math.PI * 2;
const CREAM = [0xe9dcc2, 0xf0e8d8, 0xdccbab, 0xe4d3b4, 0xd9cfbf, 0xf2ead9],
  TURQ = [0x2fa7a4, 0x2a8fa8, 0x3a9c8c, 0x1f7f9c],
  TINT = [0x6fd6cf, 0x8fb8c8, 0x7fc4d8, 0xc9b48a, 0x9fb0b8];
// расстояние до ломаной
const poly = (x, z, P) => {
  let m = 1e9;
  for (let i = 1; i < P.length; i++) {
    const [a, b] = P[i - 1],
      u = P[i][0] - a,
      v = P[i][1] - b,
      t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1),
      d = (x - a - u * t) ** 2 + (z - b - v * t) ** 2;
    if (d < m) m = d;
  }
  return Math.sqrt(m);
};
export function plan(c) {
  const { trk, hAt, dAt, farD, SEA, clear, K: GK, R, Z, P, fr, wd, spot, put, S, KW, KH, kx, kz } = c,
    L = trk.L,
    N = trk.N,
    ds = trk.ds,
    CAN = trk.land.canal,
    o = { over: [], trees: [], lamps: [], scr: [], quay: [], foot: [], far: [] },
    tree = (x, z, k, s, r = 3) => {
      if (S.some(e => Math.hypot(e.x - x, e.z - z) < e.r + 1.2) || hAt(x, z) < SEA + 1.4) return;
      o.trees.push({ x, z, k, s });
      clear.push([x, z, r]);
    },
    // занять место без постройки: сюда не встанет ни дом, ни дерево
    hold = (x, z, r) => {
      S.push({ t: '-', x, z, y: hAt(x, z), ry: 0, a: r * 0.7, b: r * 0.7, r, deep: 1, o: {} });
      clear.push([x, z, r + 1]);
    };
  // ---------- эстакады над стартовой прямой: концы спускаются к земле далеко за трибунами
  for (const [s, skew, up] of [
    [-86, 0.1, 9.4],
    [178, -0.24, 10.2],
  ]) {
    const f = fr((s + L) % L),
      a = Math.atan2(f.tx, f.tz) + Math.PI / 2 + skew,
      dx = Math.sin(a),
      dz = Math.cos(a);
    o.over.push({ x: f.x, z: f.z, y: f.y, dx, dz, up, half: 260, ry: a });
    for (let u = -260; u <= 260; u += 11) hold(f.x + dx * u, f.z + dz * u, 9);
  }
  // ---------- кольцо в конце первой прямой и стеклянный павильон под ним
  {
    const f = fr(trk.vs[0] - 210),
      x = f.x + f.tx * 338 - 30,
      z = f.z + f.tz * 338;
    o.ring = { x, z, y: hAt(x, z), ry: Math.atan2(-f.tx, -f.tz), r: 40 };
    for (let u = -60; u <= 60; u += 15) hold(x + u, z, 17);
  }
  // ---------- мощёная земля: улицы у домов и набережная; у бордюра полоса газона под чинарами
  const paved = { alley: 46, modern: 58, canal: 30 };
  for (let b = 0; b < KH; b++)
    for (let a = 0; a < KW; a++) {
      const x = kx(a),
        z = kz(b),
        d = farD(x, z);
      if (d > 150) continue;
      const n = trk.near(x, z),
        zn = n >= 0 && trk.zone(n * ds),
        w = zn && paved[zn.id];
      let k = poly(x, z, CAN) < 23 ? 1 : 0;
      if (w) {
        const lf = (x - trk.x[n]) * trk.tz[n] - (z - trk.z[n]) * trk.tx[n] > 0,
          e = d - (lf ? trk.wl[n] : trk.wr[n]);
        if (e < 5.2 || e > 10.4) k = Math.max(k, clamp((w - e) / 6, 0, 1));
      }
      if (k) GK[(b * KW + a) * 4 + 3] = Math.max(GK[(b * KW + a) * 4 + 3], 255 * k);
    }
  // ---------- дома
  const blok = (s, sd, off, h) => put('blok', spot(s, sd, off + h.d / 2), h.w / 2 + 0.6, h.d / 2 + 0.6, { m: 5, out: 4, gap: 1.5, h }),
    glas = (s, sd, off, h) => {
      const p = spot(s, sd, off + h.d / 2);
      if (Math.hypot(p.x - o.ring.x, p.z - o.ring.z) < 210) h.n = Math.min(h.n, 6); // кольцо не заслоняем
      return put('glas', p, h.w / 2 + 1.5, h.d / 2 + 1.5, { m: 6, out: 4, gap: 5, h });
    },
    hB = () => ({ w: 26 + R() * 18, d: 13 + R() * 2, n: 3 + ((R() * 3) | 0), c: P(CREAM), ac: P(TURQ), sg: (R() * 40) | 0, dome: R() < 0.3 }),
    hG = (a, b) => ({ w: 22 + R() * 10, d: 20 + R() * 8, n: a + ((R() * (b - a)) | 0), c: P(TINT), ac: P([0x35ffe0, 0xffb14a, 0x35ffe0]), v: (R() * 3) | 0 }),
    row = (s0, s1, sd, off, f, h, gap) => {
      for (let s = s0; s < s1; ) {
        const q = h(),
          e = s + q.w < s1 && f(s + q.w / 2, sd, off + R() * 2, q);
        s += e ? q.w + gap + R() * 5 : 6;
      }
    },
    end = z => z.s0 + z.len;
  if (Z.alley)
    for (const sd of [1, -1]) {
      row(Z.alley.s0 + 10, end(Z.alley) - 10, sd, 15.5, blok, hB, 5);
      row(Z.alley.s0 + 30, end(Z.alley) - 40, sd, 48, glas, () => hG(9, 16), 16);
    }
  if (Z.canal) {
    row(Z.canal.s0 + 10, end(Z.canal) - 20, 1, 15.5, blok, hB, 6);
    row(Z.canal.s0 + 30, end(Z.canal) - 40, 1, 48, glas, () => hG(8, 14), 18);
  }
  if (Z.modern)
    for (const sd of [1, -1]) {
      row(Z.modern.s0 + 40, end(Z.modern) - 10, sd, 14, glas, () => hG(9, 26), 12);
      row(Z.modern.s0 + 60, end(Z.modern) - 40, sd, 60, glas, () => hG(16, 34), 20);
    }
  if (Z.ring) for (const sd of [1, -1]) row(Z.ring.s0 + 40, end(Z.ring) - 60, sd, 30, blok, hB, 26);
  if (Z.start) {
    // у старта дома стоят за трибунами
    const q = Z.start.s0;
    for (const sd of [1, -1]) {
      row(q + 60, q + Z.start.len - 60, sd, 62, blok, hB, 12);
      row(q + 40, q + Z.start.len - 60, sd, 92, glas, () => hG(8, 18), 26);
    }
  }
  // ---------- набережная и дома дальнего берега лицом к воде
  {
    let acc = 0;
    for (let i = 1; i < CAN.length; i++) {
      const [x0, z0] = CAN[i - 1],
        [x1, z1] = CAN[i],
        l = Math.hypot(x1 - x0, z1 - z0),
        tx = (x1 - x0) / l,
        tz = (z1 - z0) / l;
      for (; acc < l; acc += 6) {
        const x = x0 + tx * acc,
          z = z0 + tz * acc,
          d = farD(x, z);
        if (d > 520) continue;
        const sg = farD(x + tz * 30, z - tx * 30) > farD(x - tz * 30, z + tx * 30) ? 1 : -1; // дальний берег
        o.quay.push({ x, z, tx, tz, sg, d });
        if (o.quay.length % 7 == 3) {
          const h = hB();
          put('blok', { x: x + tz * sg * (30 + h.d / 2), z: z - tx * sg * (30 + h.d / 2), y: 0, ry: Math.atan2(-tz * sg, tx * sg), d: 0 }, h.w / 2 + 0.6, h.d / 2 + 0.6, { free: 1, m: 5, out: 4, gap: 3, h });
        }
      }
      acc -= l;
    }
    let last = -1e9; // пешие мостики
    o.quay.forEach((q, i) => {
      const e = o.quay[i + 4] || q;
      if (i - last < 46 || i % 5 || q.d > 90 || Math.abs(e.tx - q.tx) > 0.02) return;
      last = i;
      o.foot.push({ x: q.x, z: q.z, a: Math.atan2(q.tx, q.tz) });
    });
  }
  // ---------- чинары вдоль улиц
  for (const [id, off, st, two] of [
    ['alley', 4.4, 12.5, 1],
    ['canal', 4.4, 14, 0],
    ['modern', 4.4, 17, 0],
    ['ring', 5, 16, 1],
    ['start', 9, 17, 1],
  ])
    if (Z[id])
      for (const sd of [1, -1])
        for (let s = Z[id].s0 + 9 + (sd > 0 ? 0 : st / 2), i = 0; s < end(Z[id]) - 6; s += st, i++) {
          const m = ((s % L) + L) % L;
          if (m < 215 || m > L - 175 || (id == 'canal' && sd < 0)) continue;
          const p = spot(s, sd, off + (two && i % 2 ? 4.6 : 0) + R() * 0.5);
          if (dAt(p.x, p.z) < Math.abs(p.d) - 3) continue;
          tree(p.x, p.z, id == 'modern' || i % 5 == 4 ? 2 : i % 2, 1.02 + R() * 0.3, 2.6);
        }
  // ---------- фонари: через один по сторонам; пятна света на асфальте считает landmat.js с тем же шагом
  for (let k = 0, st = trk.land.lamp[0]; (k + 0.5) * st < L; k++) {
    const s = (k + 0.5) * st;
    if (trk.solidAt(s) && s > 130 && s < L - 100) o.lamps.push([s, k % 2 ? -1 : 1]);
  }
  // ---------- экраны с узором: на внешней стороне поворотов, лицом к тем, кто подъезжает
  trk.vs.forEach((v, i) => {
    if (i == 4 || i == 5) return;
    const k = trk.k[Math.floor(v / ds) % N];
    if (Math.abs(k) < 0.003) return;
    const sd = k > 0 ? -1 : 1,
      f = fr(v - 6),
      back = fr(v - 170);
    for (const off of [11, 16, 22, 30]) {
      const d = sd * (wd(f, sd) + off),
        x = f.x + f.tz * d,
        z = f.z - f.tx * d;
      if (S.some(e => Math.hypot(e.x - x, e.z - z) < e.r + 8)) continue;
      o.scr.push({ x, z, y: hAt(x, z), ry: Math.atan2(back.x - x, back.z - z), w: 15, h: 9 });
      hold(x, z, 8);
      break;
    }
  });
  // ---------- город вокруг
  const [mx, mz] = trk.land.mid,
    [ex, ez] = trk.land.size.map(v => v / 2 - 120);
  for (let q = 0; q < 2600 && o.far.length < 210; q++) {
    const x = mx + (R() * 2 - 1) * ex,
      z = mz + (R() * 2 - 1) * ez,
      d = farD(x, z);
    if (d < 175 || d > 900 || R() > 1.15 - d / 900 || poly(x, z, CAN) < 60) continue;
    if (o.far.some(e => Math.hypot(e.x - x, e.z - z) < 46) || S.some(e => Math.hypot(e.x - x, e.z - z) < e.r + 26)) continue;
    const w = 18 + R() * 26,
      dd = 14 + R() * 12;
    o.far.push({ x, z, y: hAt(x, z), w, d: dd, h: R() < 0.24 ? 40 + R() * 60 : 12 + R() * 22, ry: ((R() * 4) | 0) * 1.5708 + 0.2, c: P([...CREAM, 0xb9c3c6, 0xa9b6ba]) });
    clear.push([x, z, Math.hypot(w, dd) / 2 + 5]);
  }
  return o;
}
// узор из восьмиконечных звёзд: рисуется один раз, экраны берут разные четверти картинки
function girih() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d'),
    star = (cx, cy, r, k = 0.76) => {
      x.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = ((i + 0.5) / 16) * TAU,
          q = i % 2 ? r * k : r;
        x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q);
      }
      x.closePath();
    };
  [
    ['#032b33', '#19e0d0', '#0c6f78', '#ffd27a'],
    ['#2b1602', '#ffae3a', '#8a4a08', '#fff0c8'],
    ['#050f33', '#3f8cff', '#12307c', '#8ff0ff'],
    ['#2c0512', '#ff5a6a', '#7c1330', '#ffd9a0'],
  ].forEach(([bg, a, b, d], q) => {
    const X = (q % 2) * 512,
      Y = (q >> 1) * 512,
      g = 128;
    x.save();
    x.beginPath();
    x.rect(X, Y, 512, 512);
    x.clip();
    x.fillStyle = bg;
    x.fillRect(X, Y, 512, 512);
    for (let i = 0; i <= 4; i++)
      for (let j = 0; j <= 4; j++) {
        const cx = X + i * g,
          cy = Y + j * g;
        star(cx, cy, 58);
        x.fillStyle = (i + j) % 2 ? b : bg;
        x.fill();
        x.strokeStyle = a;
        x.lineWidth = 6;
        x.stroke();
        star(cx, cy, 30, 0.62);
        x.fillStyle = (i + j) % 2 ? d : a;
        x.fill();
        x.strokeStyle = b;
        x.lineWidth = 8;
        for (const v of [1, -1]) {
          x.beginPath();
          x.moveTo(cx + 42, cy + v * 42);
          x.lineTo(cx + 86, cy + v * 86);
          x.stroke();
        }
        x.fillStyle = a;
        x.beginPath();
        x.moveTo(cx + 64, cy + 48);
        x.lineTo(cx + 80, cy + 64);
        x.lineTo(cx + 64, cy + 80);
        x.lineTo(cx + 48, cy + 64);
        x.fill();
      }
    x.restore();
  });
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// эстакада над дорогой: плита на парных опорах, снизу янтарные полосы, по краям светящаяся линия. q: середина x z y, вдоль dx dz, up высота, half полдлины
export function viaduct(B, q, hAt, solid, M4) {
  const key = (x, z) => Math.floor(x / 150) + ',' + Math.floor(z / 150),
    raw = (x, z) => B.set(0, 0, 0, 0, key(x, z)),
    edge = q.edge ?? 0x25f0dc;
  const W = 7.4,
    D = -1.25,
    n = Math.round((q.half * 2) / 10),
    hs = u => q.y + q.up * (1 - Math.pow(clamp((Math.abs(u) - 70) / (q.half - 70), 0, 1), 1.6)) + 0.4,
    pt = (u, e, y) => [q.x + q.dx * u + q.dz * e, y, q.z + q.dz * u - q.dx * e],
    Q = (a, b, c, d, col, m) => B.quad(...a, ...b, ...c, ...d, col, m);
  for (let i = 0; i < n; i++) {
    const u0 = -q.half + i * 10,
      u1 = u0 + 10,
      y0 = hs(u0),
      y1 = hs(u1),
      m = pt(u0 + 5, 0, 0);
    raw(m[0], m[2]);
    // верх, низ
    Q(pt(u0, W, y0), pt(u0, -W, y0), pt(u1, -W, y1), pt(u1, W, y1), 0x4a4b4d, CON);
    Q(pt(u0, -W * 0.7, y0 + D), pt(u0, W * 0.7, y0 + D), pt(u1, W * 0.7, y1 + D), pt(u1, -W * 0.7, y1 + D), 0xb4aea2, CON);
    for (const e of [-1, 1]) {
      const f = (a, b, c, d, col, mt) => (e < 0 ? Q(a, b, c, d, col, mt) : Q(b, a, d, c, col, mt));
      f(pt(u0, W * e, y0 - 0.5), pt(u0, W * 0.7 * e, y0 + D), pt(u1, W * 0.7 * e, y1 + D), pt(u1, W * e, y1 - 0.5), 0xa8a296, CON);
      f(pt(u1, W * e, y1 - 0.5), pt(u1, W * e, y1 + 0.95), pt(u0, W * e, y0 + 0.95), pt(u0, W * e, y0 - 0.5), 0xd6cfc0, CON);
      f(pt(u1, W * e, y1 + 0.95), pt(u1, (W - 0.3) * e, y1 + 0.95), pt(u0, (W - 0.3) * e, y0 + 0.95), pt(u0, W * e, y0 + 0.95), 0xe4ddce, CON);
      f(pt(u1, (W + 0.03) * e, y1 + 0.2), pt(u1, (W + 0.03) * e, y1 + 0.36), pt(u0, (W + 0.03) * e, y0 + 0.36), pt(u0, (W + 0.03) * e, y0 + 0.2), edge, NEO);
      // янтарные линии под плитой светят на старт
      if (Math.abs(u0 + 5) < 62) Q(pt(u0 + 0.6, e * 3.2 - 0.16, y0 + D - 0.03), pt(u0 + 0.6, e * 3.2 + 0.16, y0 + D - 0.03), pt(u1 - 0.6, e * 3.2 + 0.16, y1 + D - 0.03), pt(u1 - 0.6, e * 3.2 - 0.16, y1 + D - 0.03), 0xffb45a, NEO);
    }
    // опоры парами: мимо дороги, обочин и трибун
    if (i % 3 || Math.abs(u0) < 27) continue;
    const g = pt(u0, 0, 0),
      h0 = hAt(g[0], g[2]);
    if (y0 - h0 < 3.4 || (q.free && !q.free(g[0], g[2]))) continue; // free: опора не на дороге развилки
    B.set(g[0], 0, g[2], q.ry - Math.PI / 2, key(m[0], m[2]));
    B.box(-0.9, 0.9, y0 + D - 1.1, y0 + D, -4.9, 4.9, 0xb4aea2, CON);
    for (const e of [-3.4, 3.4]) {
      const w = pt(u0, e, 0);
      B.set(w[0], 0, w[2], 0, key(m[0], m[2]));
      B.cyl(0, 0, h0 - 1.5, y0 + D - 1, 0.85, 0.85, 14, 0xc4bdb0, CON, 0);
      B.cyl(0, 0, h0 + 1.5, h0 + 1.7, 0.9, 0.9, 14, 0xffb45a, NEO, 0);
      solid.push({ k: 'col', m: M4(w[0], h0, w[2], 0), a: 0.85, b: 0.85, h: 9 });
    }
  }
  // фонари на эстакаде
  for (let u = -q.half + 40; u < q.half - 30; u += 36) {
    const p = pt(u, W - 0.2, hs(u) + 0.9),
      r = pt(u, W - 2.6, hs(u) + 8.7);
    raw(p[0], p[2]);
    B.bar(...p, p[0], p[1] + 7.8, p[2], 0.16, 0x3b4146, PNT);
    B.bar(p[0], p[1] + 7.8, p[2], ...r, 0.12, 0x3b4146, PNT);
    B.bar(lerp(p[0], r[0], 0.6), lerp(p[1] + 7.8, r[1], 0.6) - 0.1, lerp(p[2], r[2], 0.6), r[0], r[1] - 0.1, r[2], 0.3, 0xffc27a, LMP, 0.12);
  }
}
export function build({ B, k, PL, X, form, list, M4, hAt, SEA, R, add, trk, solid }) {
  const { at, side, lod, rect, pick } = k,
    key = (x, z) => Math.floor(x / 150) + ',' + Math.floor(z / 150),
    raw = (x, z) => B.set(0, 0, 0, 0, key(x, z)); // координаты мира, но в сетке своей клетки
  // ---------- жилой дом: лавки внизу, выше рёбра и пояса, балконы с решётками, бирюзовый фриз
  const blok = e => {
    const { w, d, n, c, ac, sg, dome } = e.o.h,
      a = w / 2,
      b = d / 2,
      g = 4.4,
      fh = 3.1,
      H = g + n * fh,
      W0 = 0xf4eee0;
    at(e.x, e.y, e.z, e.ry);
    B.box(-a - 0.5, a + 0.5, -e.deep, 0.16, -b - 0.5, b + 2.6, 0xb9ad98, STN, 55);
    B.box(-a, a, 0.16, H + 1, -b, b, c, MAT, 51);
    B.quad(-a, H + 0.4, b, a, H + 0.4, b, a, H + 0.4, -b, -a, H + 0.4, -b, 0x8d8a84, ROOF);
    B.box(-a - 0.45, a + 0.45, H + 0.72, H + 1.05, -b - 0.45, b + 0.45, W0, MAT);
    for (let i = 0; i < 4; i++) {
      const W = i % 2 ? d : w,
        zf = i % 2 ? a : b,
        m = Math.max(2, Math.round(W / 3.3)),
        bw = W / m;
      side(i);
      for (let f = 0; f < n; f++) rect(-W / 2 + 0.3, W / 2 - 0.3, g + f * fh + 0.95, g + (f + 1) * fh - 0.34, zf + 0.05, 0x7d959c, GLC);
      for (let j = 0; j <= m; j++) {
        const x = -W / 2 + j * bw;
        B.box(x - 0.24, x + 0.24, i % 2 ? 0.16 : g - 0.2, H + 0.72, zf, zf + 0.36, W0, MAT, 19);
      }
      for (let f = 0; f <= n; f++) B.box(-W / 2, W / 2, g + f * fh - 0.2, g + f * fh + 0.16, zf, zf + 0.24, f % 2 ? c : W0, MAT, 28);
      rect(-W / 2, W / 2, H + 0.18, H + 0.7, zf + 0.06, ac, TIL);
      if (i % 2) continue;
      for (let j = 1; j < m - 1; j += 3)
        for (let f = 0; f < n; f++) {
          const x0 = -W / 2 + j * bw + 0.1,
            x1 = x0 + bw - 0.2,
            y = g + f * fh;
          B.box(x0, x1, y, y + 0.16, zf, zf + 1.35, 0xe8dfcc, CON, 63);
          rect(x0, x1, y + 0.16, y + 1.12, zf + 1.33, f % 2 ? 0xf0e8d8 : ac, XBR);
          lod(1);
          B.box(x0, x1, y + 1.1, y + 1.2, zf + 1.27, zf + 1.37, W0, PNT);
          for (const q of [x0, x1]) B.box(q - 0.04, q + 0.04, y + 0.16, y + 1.12, zf + 0.3, zf + 1.35, ac, PNT, 3);
          lod(0);
        }
    }
    // лавки: витрины, вывески, навесы
    side(0);
    rect(-a + 0.4, a - 0.4, 0.4, 3.25, b + 0.05, 0xffd7a0, R() < 0.75 ? WIN : GLS);
    const m = Math.max(2, Math.floor(w / 6.2)),
      q = w / m;
    for (let j = 0; j < m; j++) {
      const x = -a + (j + 0.5) * q;
      B.box(x - 2.4, x + 2.4, 3.3, 4.24, b + 0.05, b + 0.42, 0x23262a, PNT);
      rect(x - 2.3, x + 2.3, 3.36, 4.18, b + 0.44, 0xffffff, PIC, 's' + ((sg + j * 7) % 40));
      B.box(x - q / 2 - 0.2, x - q / 2 + 0.2, 0.16, 3.3, b, b + 0.5, W0, MAT, 19);
      lod(1);
      for (const u of [-1.2, 0, 1.2]) B.box(x + u - 0.035, x + u + 0.035, 0.4, 3.25, b + 0.05, b + 0.14, 0x2d3236, PNT, 19);
      B.box(x - 2.4, x + 2.4, 2.45, 2.52, b + 0.05, b + 0.14, 0x2d3236, PNT);
      lod(0);
      if ((sg + j) % 3 == 0) {
        const c2 = pick([0x2f8f8c, 0xb5562f, 0xe0a83a, 0x7a2f3a]);
        B.quad(x - 2.3, 2.6, b + 2.1, x + 2.3, 2.6, b + 2.1, x + 2.3, 3.28, b + 0.44, x - 2.3, 3.28, b + 0.44, c2, CLO);
        B.quad(x + 2.3, 2.59, b + 2.1, x - 2.3, 2.59, b + 2.1, x - 2.3, 3.27, b + 0.44, x + 2.3, 3.27, b + 0.44, c2, CLO);
      }
    }
    // на крыше: бирюзовый купол на барабане или надстройка с баком
    if (dome) {
      const r = Math.min(4.4, b - 1.4),
        V = [],
        I = [],
        nn = 18,
        y = H + 2.6;
      B.cyl(0, 0, H + 0.4, y, r * 0.98, r * 0.98, nn, W0, MAT, 0);
      B.cyl(0, 0, y - 1.5, y - 0.5, r * 1.0, r * 1.0, nn, 0xffc98a, WIN, 0);
      B.cyl(0, 0, y - 0.3, y, r * 1.08, r * 1.08, nn, W0, MAT);
      for (let j = 0; j <= 9; j++) {
        const t = j / 9,
          p = r * 1.04 * (t < 0.25 ? 1 + 0.06 * Math.sin((t / 0.25) * 3.14) : Math.pow(Math.max(0, Math.cos(((t - 0.25) / 0.75) * 1.5708)), 0.82));
        for (let i = 0; i <= nn; i++) V.push([Math.cos((i / nn) * TAU) * p, y + t * r * 1.35, Math.sin((i / nn) * TAU) * p]);
      }
      for (let j = 0; j < 9; j++)
        for (let i = 0; i < nn; i++) {
          const A = j * (nn + 1) + i,
            C = A + nn + 1;
          I.push(A, C, A + 1, A + 1, C, C + 1);
        }
      B.mesh(V, I, ac, TIL);
      B.cyl(0, 0, y + r * 1.33, y + r * 1.33 + 1.5, 0.09, 0.03, 6, 0xe0b85a, MET, 0);
    } else {
      B.box(-a * 0.5, -a * 0.5 + 4.4, H + 0.4, H + 3.1, -2.2, 2.2, c, MAT, 63);
      B.box(a * 0.35, a * 0.35 + 2.6, H + 0.4, H + 1.9, -1.4, 1.4, 0x9aa1a4, MET, 63);
    }
  };
  // ---------- стеклянная башня: три вида, у всех рёбра, пояса и светящаяся кромка
  const glas = e => {
    const { w, d, n, c, ac, v } = e.o.h,
      fh = 3.5,
      H = 5.4 + n * fh,
      step = v == 2 ? 0.62 : 1, // у ступенчатых башен верх уже
      y1 = lerp(5.5, H, step),
      fin = v == 1 ? 0.5 : 0.22,
      dep = v == 1 ? 0.7 : 0.32,
      col = [0xc6ccd0, 0xf0ece2, 0xc9a86a][v],
      fm = v == 1 ? MAT : MET;
    at(e.x, e.y, e.z, e.ry);
    B.box(-w / 2 - 2.2, w / 2 + 2.2, -e.deep, 0.18, -d / 2 - 2.2, d / 2 + 3.4, 0xb9b2a4, STN, 55);
    B.box(-w / 2 - 1, w / 2 + 1, 4.7, 5.5, -d / 2 - 1, d / 2 + 1, 0xe9e4d8, CON);
    for (let i = 0; i < 4; i++) {
      const W = i % 2 ? d : w,
        zf = (i % 2 ? w : d) / 2,
        m = Math.round(W / (v == 1 ? 4.6 : 2.9)),
        bw = W / m,
        cn = Math.round(W / 4);
      side(i);
      rect(-W / 2 + 0.6, W / 2 - 0.6, 0.18, 4.7, zf - 0.6, 0xffe0b0, i ? GLS : WIN);
      rect(-W / 2, W / 2, 5.5, y1, zf, c, GLC);
      for (let j = 0; j <= m; j++) {
        const x = -W / 2 + j * bw;
        B.box(x - fin / 2, x + fin / 2, 5.5, y1, zf - 0.05, zf + dep, col, fm, 19);
      }
      for (let f = v == 1 ? 1 : 4; 5.4 + f * fh < y1 - 1; f += v == 1 ? 1 : 4) B.box(-W / 2, W / 2, 5.4 + f * fh - 0.22, 5.4 + f * fh + 0.22, zf, zf + dep * 0.8, col, fm, 28);
      rect(-W / 2, W / 2, y1 + 0.15, y1 + 0.55, zf + dep + 0.02, ac, NEO);
      if (step < 1) {
        rect(-W / 2 + 3, W / 2 - 3, y1, H, zf - 3, c, GLC);
        const q = Math.max(2, m - 2);
        for (let j = 0; j <= q; j++) {
          const x = -W / 2 + 3 + (j * (W - 6)) / q;
          B.box(x - 0.1, x + 0.1, y1, H, zf - 3.05, zf - 2.7, col, MET, 19);
        }
      }
      lod(1);
      for (let j = 0; j <= cn; j++) B.box(-W / 2 + (j * W) / cn - 0.14, -W / 2 + (j * W) / cn + 0.14, 0.18, 4.7, zf - 0.7, zf - 0.3, 0xe9e4d8, CON, 51);
      lod(0);
    }
    side(0);
    if (v == 2) {
      B.box(-w / 2 - 0.3, w / 2 + 0.3, y1, y1 + 0.7, -d / 2 - 0.3, d / 2 + 0.3, 0xc9a86a, MET);
      B.box(-w / 2 + 2.8, w / 2 - 2.8, H, H + 0.8, -d / 2 + 2.8, d / 2 - 2.8, 0xc9a86a, MET);
      B.box(-w / 2 + 2.76, w / 2 - 2.76, H + 0.2, H + 0.5, -d / 2 + 2.76, d / 2 - 2.76, ac, NEO, 51);
      B.cyl(0, 0, H + 0.8, H + 15, 0.34, 0.08, 8, 0xd8dcde, MET, 0);
      B.box(-0.2, 0.2, H + 15, H + 15.4, -0.2, 0.2, 0xff2a1a, NEO);
    } else {
      B.box(-w / 2 - 0.3, w / 2 + 0.3, H, H + 1.2, -d / 2 - 0.3, d / 2 + 0.3, v ? 0xf0ece2 : 0xb9c0c4, fm);
      B.box(-w * 0.22, w * 0.2, H + 1.2, H + 4.4, -d * 0.2, d * 0.24, 0x8d969b, MET);
      if (n > 17) {
        B.cyl(w * 0.3, 0, H + 1.2, H + 9, 0.16, 0.05, 6, 0xd8dcde, MET, 0);
        B.box(w * 0.3 - 0.18, w * 0.3 + 0.18, H + 9, H + 9.35, -0.18, 0.18, 0xff2a1a, NEO);
      }
    }
  };
  for (const e of PL.S)
    if (e.t == 'blok') blok(e);
    else if (e.t == 'glas') glas(e);
  // ---------- дальние дома: коробка с окнами
  for (const e of X.far) {
    const g = e.h > 38;
    at(e.x, e.y, e.z, e.ry);
    for (let i = 0; i < 4; i++) {
      const W = i % 2 ? e.d : e.w,
        zf = (i % 2 ? e.w : e.d) / 2;
      side(i);
      rect(-W / 2, W / 2, -6, e.h, zf, g ? 0x9fc4cc : e.c, g ? GLC : MAT);
      if (!g) for (let y = 3; y < e.h - 2; y += 3.1) rect(-W / 2 + 0.8, W / 2 - 0.8, y + 0.9, y + 2.5, zf + 0.06, 0x6f868e, GLC);
    }
    side(0);
    B.box(-e.w / 2 - 0.3, e.w / 2 + 0.3, e.h, e.h + 0.9, -e.d / 2 - 0.3, e.d / 2 + 0.3, 0xd9d2c4, MAT, 55);
    if (g) B.box(-e.w / 2 - 0.34, e.w / 2 + 0.34, e.h + 0.25, e.h + 0.6, -e.d / 2 - 0.34, e.d / 2 + 0.34, 0xffb14a, NEO, 51);
  }
  for (const q of X.over) viaduct(B, q, hAt, solid, M4);
  // ---------- кольцо света: стальной обод, внутри бирюзовая и янтарная линии; под ним стеклянный павильон
  {
    const q = X.ring,
      cy = 13 + q.r,
      M = 72,
      z = 1.9,
      pt = (a, r, e) => [Math.cos(a) * r, cy + Math.sin(a) * r, e];
    at(q.x, q.y, q.z, q.ry);
    for (let i = 0; i < M; i++) {
      const a0 = (i / M) * TAU,
        a1 = ((i + 1) / M) * TAU,
        r0 = q.r - 2.1,
        r1 = q.r + 2.1;
      B.quad(...pt(a0, r0, z), ...pt(a0, r1, z), ...pt(a1, r1, z), ...pt(a1, r0, z), 0xdfe3e4, MET);
      B.quad(...pt(a0, r1, -z), ...pt(a0, r0, -z), ...pt(a1, r0, -z), ...pt(a1, r1, -z), 0xdfe3e4, MET);
      B.quad(...pt(a0, r1, z), ...pt(a0, r1, -z), ...pt(a1, r1, -z), ...pt(a1, r1, z), 0xc9ced0, MET);
      B.quad(...pt(a0, r0, -z), ...pt(a0, r0, z), ...pt(a1, r0, z), ...pt(a1, r0, -z), 0x25f0dc, NEO);
      for (const e of [1, -1]) {
        const line = (ra, rb, col) => {
          const w = e * (z + 0.05),
            [p, s] = e > 0 ? [ra, rb] : [rb, ra];
          B.quad(...pt(a0, p, w), ...pt(a0, s, w), ...pt(a1, s, w), ...pt(a1, p, w), col, NEO);
        };
        line(q.r - 1.5, q.r - 0.95, 0x25f0dc);
        line(q.r + 1.0, q.r + 1.45, 0xffa02e);
      }
      // внутри обода восьмиконечная звезда из балок
      if (i % 9 == 0) {
        const b1 = a0 + (3 * TAU) / 8;
        B.bar(...pt(a0, q.r - 2, 0), ...pt(b1, q.r - 2, 0), 0.34, 0xe8ecec, MET);
        B.bar(...pt(a0, q.r - 2, 0.24), ...pt(b1, q.r - 2, 0.24), 0.12, 0x9ffff2, NEO);
      }
    }
    for (const e of [-1, 1]) {
      B.bar(e * 15, 0, 0, e * 20, cy - q.r + 5.4, 0, 2.2, 0xdfe3e4, MET);
      B.bar(e * 27, 0, 0, e * 20, cy - q.r + 5.4, 0, 1.6, 0xdfe3e4, MET);
    }
    B.box(-62, 62, -3, 0.3, -15, 15, 0xc4bba8, STN, 55);
    for (const [x0, x1, h] of [
      [-58, -30, 11],
      [30, 58, 11],
      [-14, 14, 9],
    ]) {
      B.box(x0, x1, 0.3, h, -11, 11, 0x5fe0d6, GLC, 51);
      B.box(x0 - 1.5, x1 + 1.5, h, h + 0.9, -12.6, 12.6, 0xf4eee0, MAT);
      B.box(x0 - 1.55, x1 + 1.55, h + 0.3, h + 0.6, -12.65, 12.65, 0xffb45a, NEO, 51);
      for (let x = x0; x <= x1 + 0.1; x += 3.5) for (const y of [-11.2, 11.2]) B.box(x - 0.16, x + 0.16, 0.3, h, y - 0.3, y + 0.3, 0xf4eee0, MAT, 51);
    }
  }
  // ---------- набережная: каменные стенки, парапет, перила, янтарная нить над водой
  {
    const Y0 = SEA - 3,
      Y1 = SEA + 2.25,
      C = X.quay;
    for (let i = 0; i + 1 < C.length; i++) {
      const p = C[i],
        q = C[i + 1];
      if (Math.hypot(p.x - q.x, p.z - q.z) > 9) continue;
      raw(p.x, p.z);
      for (const e of [-1, 1]) {
        const a = (c, r, y) => [c.x + c.tz * r * e, y, c.z - c.tx * r * e],
          Q = (r0, y0, r1, y1, col, m, h0 = 0, h1 = 0) =>
            e > 0
              ? B.quad(...a(q, r0, y0 + h1), ...a(p, r0, y0 + h0), ...a(p, r1, y1 + h0), ...a(q, r1, y1 + h1), col, m)
              : B.quad(...a(p, r0, y0 + h0), ...a(q, r0, y0 + h1), ...a(q, r1, y1 + h1), ...a(p, r1, y1 + h0), col, m);
        Q(11.2, Y0, 11.6, Y1, 0xc9bda4, STN);
        Q(11.5, Y1, 11.5, Y1 + 0.34, 0xe4dac4, STN);
        Q(11.5, Y1 + 0.34, 12.2, Y1 + 0.34, 0xe9e0cc, STN);
        Q(12.2, Y1 + 0.34, 12.2, Y1 - 0.2, 0xd8cdb6, STN);
        Q(12.2, Y1, 14.6, Y1 - 0.02, 0xcfc4ae, STN);
        Q(11.42, Y1 - 0.42, 11.44, Y1 - 0.3, 0xffb45a, NEO);
        B.lod(2);
        Q(11.85, Y1 + 0.34, 11.85, Y1 + 1.2, 0x24504e, ORN);
        B.lod(0);
        // от террасы к улице подпорная стенка
        const g0 = a(p, 25.5, 0),
          g1 = a(q, 25.5, 0),
          h0 = hAt(g0[0], g0[2]) - Y1,
          h1 = hAt(g1[0], g1[2]) - Y1;
        if (h0 < 1 || h1 < 1) continue;
        const top = (r0, r1, d0, d1, col) =>
          e > 0
            ? B.quad(...a(q, r0, Y1 + (d0 < 0 ? -0.4 : h1 + d0)), ...a(p, r0, Y1 + (d0 < 0 ? -0.4 : h0 + d0)), ...a(p, r1, Y1 + h0 + d1), ...a(q, r1, Y1 + h1 + d1), col, STN)
            : B.quad(...a(p, r0, Y1 + (d0 < 0 ? -0.4 : h0 + d0)), ...a(q, r0, Y1 + (d0 < 0 ? -0.4 : h1 + d0)), ...a(q, r1, Y1 + h1 + d1), ...a(p, r1, Y1 + h0 + d1), col, STN);
        top(19.6, 19.9, -1, 0.25, 0xc4b79c);
        top(19.9, 23.8, 0.25, 0.1, 0xcfc4ae);
      }
    }
  }
  // ---------- мостики: пологая арка, перила, огоньки
  for (const q of X.foot) {
    const n = 12,
      r = 13.4,
      h = u => 3.1 * (1 - (u / r) ** 2);
    at(q.x, SEA + 2.3, q.z, q.a + Math.PI / 2);
    for (let i = 0; i < n; i++) {
      const u0 = -r + (i * 2 * r) / n,
        u1 = u0 + (2 * r) / n;
      B.quad(-1.7, h(u0), u0, -1.7, h(u1), u1, 1.7, h(u1), u1, 1.7, h(u0), u0, 0xcfc4ae, STN);
      B.quad(1.7, h(u0) - 0.5, u0, 1.7, h(u1) - 0.5, u1, -1.7, h(u1) - 0.5, u1, -1.7, h(u0) - 0.5, u0, 0xa89c86, STN);
      for (const e of [-1, 1]) {
        const x = e * 1.72,
          f = (y0, y1, x, col, m) => {
            const a = [x, h(u0) + y0, u0],
              b = [x, h(u1) + y0, u1],
              c = [x, h(u1) + y1, u1],
              d = [x, h(u0) + y1, u0];
            e > 0 ? B.quad(...b, ...a, ...d, ...c, col, m) : B.quad(...a, ...b, ...c, ...d, col, m);
          };
        f(-0.5, 0.12, x, 0xe4dac4, STN);
        f(-0.2, -0.1, x * 1.01, 0x25f0dc, NEO);
        B.bar(x, h(u0) + 1.1, u0, x, h(u1) + 1.1, u1, 0.08, 0x24504e, PNT);
        B.bar(x, h(u0), u0, x, h(u0) + 1.1, u0, 0.07, 0x24504e, PNT);
      }
    }
  }
  // ---------- уличный фонарь: высокая мачта, консоль над дорогой, узкий светильник
  const lamp = form(b => {
      const c = 0x2c3438;
      b.cyl(0, 0, -0.5, 0.7, 0.2, 0.17, 10, c, PNT);
      b.cyl(0, 0, 0.7, 8.6, 0.1, 0.075, 8, c, PNT, 0);
      b.cyl(0, 0, 2.6, 2.74, 0.16, 0.16, 10, 0x25f0dc, NEO, 0);
      b.bar(0, 8.5, 0, 0, 9.35, 1.1, 0.1, c, PNT);
      b.bar(0, 9.33, 1.05, 0, 9.5, 3.3, 0.09, c, PNT);
      b.box(-0.17, 0.17, 9.4, 9.54, 2, 3.5, c, PNT, 55);
      b.box(-0.14, 0.14, 9.34, 9.41, 2.05, 3.45, 0xffc27a, LMP, 63);
    }),
    LM = [];
  for (const [s, sd] of X.lamps) {
    const f = frame(trk, s, {}),
      d = sd * ((sd > 0 ? f.wl : f.wr) + 1.5),
      x = f.x + f.tz * d,
      z = f.z - f.tx * d,
      y = hAt(x, z);
    if (y < SEA + 1.4 || PL.hit(x, z, 0.4)) continue;
    LM.push(M4(x, y, z, Math.atan2(-sd * f.tz, sd * f.tx)));
  }
  list(lamp, LM, 'lamp', 900);
  // ---------- экраны с живым узором
  const sm = fx(new T.MeshStandardMaterial({ color: 0x111111, roughness: 0.35, metalness: 0.1, emissive: 0xffffff, emissiveMap: girih(), emissiveIntensity: 0.6 }));
  X.scr.forEach((q, i) => {
    const w = q.w / 2,
      y0 = 5.2,
      y1 = y0 + q.h,
      n = i & 3,
      sn = Math.sin(q.ry),
      cs = Math.cos(q.ry);
    at(q.x, q.y, q.z, q.ry);
    for (const e of [-1, 1]) {
      const x = e * w * 0.6;
      B.box(x - 0.45, x + 0.45, -2, y1 - 0.4, -1.1, -0.5, 0x3b4347, MET, 51);
      solid.push({ k: 'col', m: M4(q.x + cs * x - sn * 0.8, q.y, q.z - sn * x - cs * 0.8, q.ry), a: 0.45, b: 0.35, h: 12 });
    }
    B.box(-w - 0.35, w + 0.35, y0 - 0.35, y1 + 0.35, -0.5, 0.02, 0x23292c, PNT);
    B.box(-w - 0.42, w + 0.42, y0 - 0.44, y0 - 0.35, -0.5, 0.1, 0xffb45a, NEO);
    const g = new T.PlaneGeometry(q.w, q.h),
      u = g.attributes.uv;
    for (let j = 0; j < 4; j++) u.setXY(j, ((n & 1) + 0.02 + u.getX(j) * 0.96) / 2, 1 - ((n >> 1) + 0.8 - u.getY(j) * 0.58) / 2);
    add(new T.Mesh(g.translate(0, (y0 + y1) / 2, 0.05).applyMatrix4(M4(q.x, q.y, q.z, q.ry)), sm), 0, 0);
  });
  return () => {
    sm.emissiveIntensity = (0.55 + 1.5 * U.night.value) * (0.86 + 0.14 * Math.sin(performance.now() / 770));
  };
}
