// Строитель деревенских домов для открытых карт: дома, усадьба из камня, бревенчатые домики, амбар, церковь, мельница, маяк, лодки.
// Всё складывается в общую сетку Block: крупное видно издалека (lod 0), мелочь только вблизи (lod 1). Лицо постройки смотрит в сторону +z.
import { K } from './block.js';
const { MAT, MET, PNT, GLS, WIN, LMP, TIL, CLO, WOOD, BRK, CON, STN, SLT } = K,
  PI2 = Math.PI / 2,
  TAU = Math.PI * 2;
export const kit = (B, R) => {
  let X = 0,
    Yy = 0,
    Z = 0,
    A = 0,
    key = '',
    lv = 0;
  const pick = a => a[(R() * a.length) | 0],
    lod = l => (B.lod(l), (lv = l)),
    // встать на место: дальше всё в осях дома
    at = (x, y, z, ry) => {
      [X, Yy, Z, A, lv] = [x, y, z, ry, 0];
      B.set(x, y, z, ry);
      key = B.k;
    },
    // повернуться к стене номер i: 0 лицо, 1 правая, 2 зад, 3 левая. Плоскость стены: z = половина дома
    side = i => {
      B.set(X, Yy, Z, A + i * PI2, key);
      B.lod(lv);
    },
    rect = (x0, x1, y0, y1, z, c, m = MAT, p = null) => B.quad(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z, c, m, p),
    tri = (a, b, c, col, m) => B.quad(...a, ...b, ...c, ...c, col, m),
    // доска на стене от точки до точки
    plank = (x0, y0, x1, y1, z, w, c, m = WOOD) => {
      if (x1 < x0 || (x1 == x0 && y1 < y0)) [x0, y0, x1, y1] = [x1, y1, x0, y0];
      const l = Math.hypot(x1 - x0, y1 - y0) || 1,
        a = (-(y1 - y0) / l) * (w / 2),
        b = ((x1 - x0) / l) * (w / 2);
      B.quad(x0 - a, y0 - b, z, x1 - a, y1 - b, z, x1 + a, y1 + b, z, x0 + a, y0 + b, z, c, m);
    };
  const flowers = [0xc8283c, 0xe05a8a, 0xf2c12e, 0xf4f0ea, 0x8a4fc0];
  const petal = (a, b, d, r, c) => B.quad(a - r, b - r, d, a + r, b - r, d, a + r, b + r, d - 0.02, a - r, b + r, d - 0.02, c, CLO);
  // окно на стене z. o: { fr рама, sh ставни, box цветы }
  const pane = (x, y, w, h, z, o = {}) => {
    const fr = o.fr ?? 0xece7da,
      lit = R() < 0.55;
    lod(0);
    rect(x - w / 2 - 0.1, x + w / 2 + 0.1, y - 0.1, y + h + 0.1, z + 0.035, fr);
    rect(x - w / 2, x + w / 2, y, y + h, z + 0.07, lit ? 0xffd39a : 0x26343c, lit ? WIN : GLS);
    if (o.sh)
      for (const e of [-1, 1]) {
        const a = x + e * (w * 0.78 + 0.13);
        B.box(a - w * 0.25, a + w * 0.25, y - 0.05, y + h + 0.05, z, z + 0.07, o.sh, WOOD, 23);
      }
    lod(1);
    for (const e of [-1, 1]) B.box(x + e * (w / 2 + 0.05) - 0.05, x + e * (w / 2 + 0.05) + 0.05, y - 0.1, y + h + 0.1, z, z + 0.11, fr, MAT, 19);
    B.box(x - w / 2 - 0.1, x + w / 2 + 0.1, y + h, y + h + 0.1, z, z + 0.12, fr, MAT, 28);
    B.box(x - w / 2 - 0.16, x + w / 2 + 0.16, y - 0.15, y - 0.06, z, z + 0.2, o.sill ?? 0xb9b2a2, STN, 31);
    B.box(x - 0.025, x + 0.025, y, y + h, z + 0.07, z + 0.1, fr, MAT, 19);
    if (h > 1.05) B.box(x - w / 2, x + w / 2, y + h * 0.64, y + h * 0.64 + 0.05, z + 0.07, z + 0.1, fr, MAT, 28);
    if (o.box && R() < 0.8) {
      B.box(x - w / 2 - 0.05, x + w / 2 + 0.05, y - 0.38, y - 0.14, z + 0.04, z + 0.3, 0x6b4a30, WOOD, 31);
      B.leaf(x, y - 0.18, z + 0.18, w * 0.55, 0.36, 0x3f7030, 2, 0.1);
      const c = pick(flowers);
      for (let q = 0; q < 9; q++) petal(x + (R() - 0.5) * w, y - 0.08 + R() * 0.2, z + 0.12 + R() * 0.2, 0.06, c);
    }
  };
  const door = (x, z, o = {}) => {
    const h = o.h || 2.15,
      w = o.w || 1.05,
      c = o.c || pick([0x5b3a24, 0x2f4a3c, 0x7a2f28, 0x35506b]);
    lod(0);
    B.box(x - w / 2 - 0.13, x + w / 2 + 0.13, 0, h + 0.14, z, z + 0.06, o.fr ?? 0xe5dfd0, MAT, 23);
    rect(x - w / 2, x + w / 2, 0.02, h, z + 0.09, c, WOOD);
    if (o.roof !== 0) {
      B.quad(x - 1.05, h + 0.3, z + 1.05, x + 1.05, h + 0.3, z + 1.05, x + 1.05, h + 0.78, z, x - 1.05, h + 0.78, z, o.roof || 0x7a4232, TIL);
      B.quad(x + 1.05, h + 0.24, z + 1.05, x - 1.05, h + 0.24, z + 1.05, x - 1.05, h + 0.72, z, x + 1.05, h + 0.72, z, 0x4a3524, WOOD);
    }
    lod(1);
    if (o.roof !== 0) for (const e of [-0.9, 0.9]) B.bar(x + e, h - 0.35, z + 0.04, x + e, h + 0.34, z + 0.9, 0.08, 0x4a3524, WOOD);
    rect(x - w * 0.3, x + w * 0.3, h * 0.6, h * 0.88, z + 0.11, 0xffd39a, WIN);
    for (const e of [0.12, 0.38]) rect(x - w * 0.34, x + w * 0.34, h * e, h * (e + 0.2), z + 0.105, c, MAT);
    B.box(x + w * 0.36, x + w * 0.42, 0.95, 1.1, z + 0.09, z + 0.16, 0xc9a24a, MET);
    for (let q = 0; q < 3; q++) B.box(x - 0.9 - q * 0.12, x + 0.9 + q * 0.12, -0.18 * (q + 1), -0.18 * q, z, z + 0.45 + q * 0.32, 0xa39b8a, STN, 23);
    B.box(x + w / 2 + 0.28, x + w / 2 + 0.42, h - 0.35, h - 0.05, z + 0.04, z + 0.18, 0xffc078, LMP);
  };
  // двускатная крыша, конёк вдоль x: w вдоль конька, d поперёк, свес og у торцов и ov у стен
  const roof = (w, d, h, ph, c, m, o = {}) => {
    const ov = o.ov ?? 0.65,
      t = o.t ?? 0.2,
      ye = h - (ov * ph * 2) / d,
      x = w / 2 + (o.og ?? 0.5),
      z = d / 2 + ov,
      und = o.und ?? 0x4a3626,
      vb = o.vb ?? und;
    lod(0);
    for (const e of [-1, 1]) {
      B.quad(-e * x, ye + t, e * z, e * x, ye + t, e * z, e * x, h + ph + t, 0, -e * x, h + ph + t, 0, c, m);
      B.quad(e * x, ye, e * z, -e * x, ye, e * z, -e * x, h + ph, 0, e * x, h + ph, 0, und, WOOD);
      B.quad(-e * x, ye, e * z, e * x, ye, e * z, e * x, ye + t, e * z, -e * x, ye + t, e * z, vb, WOOD);
      // ветровые доски на торцах
      for (const q of [-1, 1]) {
        const P = [
          [q * x, ye, e * z],
          [q * x, ye + t, e * z],
          [q * x, h + ph + t, 0],
          [q * x, h + ph, 0],
        ];
        if (q * e > 0) P.reverse();
        B.quad(...P.flat(), vb, WOOD);
      }
      if (o.gut !== 0) {
        lod(1);
        B.bar(-x, ye + t * 0.5, e * (z + 0.07), x, ye + t * 0.5, e * (z + 0.07), 0.12, 0x6b6f72, MET, 0.1);
        for (const q of [-1, 1]) B.bar(q * (w / 2 - 0.1), ye, e * (d / 2 + 0.1), q * (w / 2 - 0.1), 0, e * (d / 2 + 0.1), 0.08, 0x6b6f72, MET);
        lod(0);
      }
    }
    B.box(-x, x, h + ph + t - 0.05, h + ph + t + 0.1, -0.16, 0.16, c, m, 55);
  };
  // треугольники над торцами
  const pedim = (w, d, h, ph, c, m) => {
    lod(0);
    for (const e of [-1, 1]) tri([(e * w) / 2, h, (e * d) / 2], [(e * w) / 2, h, (-e * d) / 2], [(e * w) / 2, h + ph, 0], c, m);
  };
  const chim = (x, z, y0, y1, c = 0x8d5a42, m = BRK) => {
    lod(0);
    B.box(x - 0.38, x + 0.38, y0, y1, z - 0.32, z + 0.32, c, m, 51);
    B.box(x - 0.47, x + 0.47, y1, y1 + 0.16, z - 0.41, z + 0.41, 0xa39b8a, CON);
    lod(1);
    for (const e of [-0.18, 0.18]) B.cyl(x + e, z, y1 + 0.16, y1 + 0.5, 0.12, 0.1, 8, 0x9a5a40, MAT);
  };
  // мансардное окно на переднем скате
  const dorm = (x, w, d, h, ph, wall, c, m, fr) => {
    const k = (ph * 2) / d,
      zf = d / 2 - 0.5,
      y0 = h + k * 0.5,
      hh = 1.35,
      zb = zf - (hh + 0.7) / k;
    lod(0);
    rect(x - w / 2, x + w / 2, y0, y0 + hh, zf, wall);
    tri([x - w / 2, y0 + hh, zf], [x + w / 2, y0 + hh, zf], [x, y0 + hh + 0.7, zf], wall, MAT);
    for (const e of [-1, 1]) {
      const a = [x + (e * w) / 2, y0, zf],
        b = [x + (e * w) / 2, y0 + hh, zf - hh / k],
        g = [x + (e * w) / 2, y0 + hh, zf];
      e > 0 ? tri(a, b, g, wall, MAT) : tri(b, a, g, wall, MAT);
      const u = x + e * (w / 2 + 0.25),
        y = y0 + hh - 0.2,
        Q = [
          [u, y, zf + 0.3],
          [u, y, zf - hh / k - 0.1],
          [x, y0 + hh + 0.75, zb],
          [x, y0 + hh + 0.75, zf + 0.3],
        ];
      if (e < 0) Q.reverse();
      B.quad(...Q.flat(), c, m);
      plank(u, y - 0.04, x, y0 + hh + 0.7, zf + 0.31, 0.16, fr);
    }
    pane(x, y0 + 0.28, w * 0.5, 0.95, zf);
  };
  // балкон во всю стену: доски, перила, цветы
  const balcony = (x0, x1, y, z, dep, c) => {
    lod(0);
    B.box(x0, x1, y - 0.16, y, z, z + dep, c, WOOD);
    B.box(x0, x1, y + 0.12, y + 0.86, z + dep - 0.07, z + dep, c, WOOD);
    B.box(x0 - 0.05, x1 + 0.05, y + 0.9, y + 1.0, z + dep - 0.12, z + dep + 0.06, c, WOOD);
    for (const x of [x0, x1]) B.box(x - 0.04, x + 0.04, y, y + 0.95, z, z + dep, c, WOOD);
    lod(1);
    for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1]) B.bar(x, y - 0.9, z, x, y - 0.14, z + dep - 0.1, 0.13, c, WOOD);
    for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.55) {
      B.leaf(x, y + 0.62, z + dep + 0.1, 0.36, 0.42, 0x3f7030, 1, 0.05);
      const f = pick(flowers.slice(0, 3));
      if (R() < 0.75) for (let q = 0; q < 4; q++) petal(x + (R() - 0.5) * 0.5, y + 0.76 + R() * 0.24, z + dep + 0.13, 0.07, f);
    }
  };
  // ---------- жилой дом. w по улице, d в глубину, n этажей, gb торцом к улице
  // st вид: half фахверк, plas штукатурка, stone камень, chal каменный низ и деревянный верх
  const house = (x, y, z, ry, o) => {
    const { st = 'plas', n = 2, gb = 0 } = o,
      fh = 2.75,
      H = n * fh + 0.35,
      w = gb ? o.d : o.w, // вдоль конька
      d = gb ? o.w : o.d,
      ph = (d / 2) * (o.pit || 0.85),
      wall = o.wall,
      tim = o.tim || 0x4a3524,
      rm = o.rm ?? TIL,
      ch = st == 'chal',
      wm = st == 'stone' ? STN : MAT,
      [uc, um] = ch ? [o.wood || 0x7b5636, WOOD] : [wall, wm],
      front = gb ? 1 : 0;
    at(x, y, z, gb ? ry - PI2 : ry);
    // цоколь уходит в склон
    B.box(-w / 2 - 0.12, w / 2 + 0.12, -(o.deep || 2.4), 0.45, -d / 2 - 0.12, d / 2 + 0.12, 0x9a9182, STN, 55);
    B.box(-w / 2, w / 2, 0.45, ch ? fh + 0.2 : H, -d / 2, d / 2, wall, wm, 51);
    if (ch) B.box(-w / 2 - 0.1, w / 2 + 0.1, fh + 0.2, H, -d / 2 - 0.1, d / 2 + 0.1, uc, um, 59);
    pedim(w + (ch ? 0.2 : 0), d, H, ph, uc, um);
    for (let i = 0; i < 4; i++) {
      const fw = i % 2 ? d : w,
        q = (i % 2 ? w : d) / 2,
        nc = Math.max(1, Math.floor((fw - 1.3) / 2.45)),
        xs = Array.from({ length: nc }, (_, j) => (j - (nc - 1) / 2) * Math.min(2.7, (fw - 1.2) / nc)),
        dj = i == front ? (nc > 2 ? 1 + ((R() * (nc - 2)) | 0) : 0) : -1,
        qu = q + (ch ? 0.1 : 0);
      side(i);
      for (let f = 0; f < n; f++)
        xs.forEach((c, j) => {
          if (f == 0 && j == dj) return door(c, q, { c: o.door, roof: st == 'stone' ? 0 : o.roof });
          if (i == ((front + 2) & 3) && R() < 0.35) return;
          pane(c, f * fh + 1.05, 0.95, 1.3, f ? qu : q, { sh: o.sh, box: i == front && f < 2 && o.box, fr: o.fr });
        });
      if (i % 2 && ph > 2.6) pane(0, H + ph * 0.16, 0.8, 1.05, qu, { sh: ph > 3.4 ? o.sh : 0, fr: o.fr });
      if (st == 'half') {
        lod(0);
        const y0 = fh + 0.15,
          k = (ph * 2) / d;
        for (const [a, b] of [
          [y0, 0.26],
          [H - 0.1, 0.24],
          [y0 + 0.75, 0.14],
          ...Array.from({ length: n - 2 }, (_, f) => [(f + 2) * fh + 0.15, 0.24]),
        ])
          plank(-fw / 2, a, fw / 2, a, q + 0.045, b, tim);
        for (const c of [-fw / 2 + 0.1, fw / 2 - 0.1, ...xs.flatMap(c => [c - 0.72, c + 0.72])]) if (Math.abs(c) < fw / 2) plank(c, y0, c, H, q + 0.04, 0.18, tim);
        for (const e of [-1, 1]) plank(e * (fw / 2 - 0.15), y0 + 0.1, e * (Math.abs(xs[0]) + 0.75), H - 0.2, q + 0.037, 0.17, tim);
        if (i % 2) {
          for (const e of [-1, 1]) {
            plank(e * (d / 2 - 0.1), H + 0.1, e * 0.05, H + ph - 0.1, q + 0.04, 0.2, tim);
            plank(e * d * 0.2, H + 0.1, e * d * 0.2, H + ph - d * 0.2 * k - 0.1, q + 0.043, 0.18, tim);
          }
          plank(-d * 0.26, H + ph * 0.46, d * 0.26, H + ph * 0.46, q + 0.045, 0.18, tim);
        }
      } else if (st == 'plas') {
        lod(1);
        for (const e of [-1, 1]) B.box(e * (fw / 2 - 0.2) - 0.22, e * (fw / 2 - 0.2) + 0.22, 0.45, H, q, q + 0.045, o.trim || 0xe9e2d2, MAT, 19);
        B.box(-fw / 2, fw / 2, fh + 0.1, fh + 0.28, q, q + 0.07, o.trim || 0xe9e2d2, MAT, 28);
      }
      if (i == front && o.bal && n > 1) balcony(-fw / 2 + 0.3, fw / 2 - 0.3, fh + 0.3, qu, 1.25, o.wood || 0x5e4028);
    }
    side(0);
    roof(w, d, H, ph, o.roof, rm, { og: ch || o.bal ? 1.5 : 0.45, ov: ch ? 1.1 : 0.6, vb: st == 'stone' ? 0x8f8674 : tim, und: tim });
    if (o.dorm && !gb) for (const e of w > 11 ? [-w * 0.25, w * 0.25] : [0]) dorm(e, 1.7, d, H, ph, uc, o.roof, rm, tim);
    const s = st == 'stone';
    chim((w * (R() < 0.5 ? -1 : 1)) / 3.6, -0.5, H + ph - 1.6, H + ph + 1, s ? 0xa79a80 : 0x8d5a42, s ? STN : BRK);
  };
  // ---------- бревенчатый домик с верандой и поленницей
  const cabin = (x, y, z, ry, o = {}) => {
    const w = o.w || 8,
      d = o.d || 6.4,
      h = 2.85,
      ph = 2.5,
      c = o.c || 0x7c5838,
      rc = o.roof || 0x4b5a4a,
      rm = o.rm ?? SLT,
      zv = d / 2 + 2.2;
    at(x, y, z, ry);
    B.box(-w / 2 - 0.1, w / 2 + 0.1, -(o.deep || 2), 0.25, -d / 2 - 0.1, d / 2 + 2.3, 0x8f8778, STN, 55);
    B.box(-w / 2, w / 2, 0.25, h, -d / 2, d / 2, c, WOOD, 51);
    pedim(w, d, h, ph, c, WOOD);
    // брёвна с выпусками на углах
    for (let i = 0; i < 4; i++) {
      side(i);
      lod(1);
      const fw = i % 2 ? d : w,
        q = (i % 2 ? w : d) / 2;
      for (let k = 0; k < 8; k++) B.bar(-fw / 2 - 0.3, 0.42 + k * 0.32, q, fw / 2 + 0.3, 0.42 + k * 0.32, q, 0.2, c, WOOD, 0.29);
      if (i == 2) continue;
      if (i) pane(0, 1.05, 1, 1.05, q + 0.1, { fr: 0xd9cdb4 });
      else {
        for (const e of [-1, 1]) pane(e * w * 0.27, 1.05, 1.15, 1.1, q + 0.1, { fr: 0xd9cdb4, sh: o.sh, box: 1 });
        B.y += 0.25;
        door(0, q + 0.1, { roof: 0, fr: 0x5a4028, h: 2 });
        B.y -= 0.25;
      }
    }
    side(0);
    roof(w, d, h, ph, rc, rm, { ov: 0.6, og: 0.8, und: 0x5a4028 });
    B.quad(-w / 2 - 0.4, h - 0.5, zv + 0.2, w / 2 + 0.4, h - 0.5, zv + 0.2, w / 2 + 0.4, h + 0.18, d / 2, -w / 2 - 0.4, h + 0.18, d / 2, rc, rm);
    B.quad(w / 2 + 0.4, h - 0.58, zv + 0.2, -w / 2 - 0.4, h - 0.58, zv + 0.2, -w / 2 - 0.4, h + 0.1, d / 2, w / 2 + 0.4, h + 0.1, d / 2, 0x5a4028, WOOD);
    for (const e of [-1, -0.36, 0.36, 1]) B.box((e * w) / 2 - 0.09, (e * w) / 2 + 0.09, 0.25, h - 0.45, zv - 0.09, zv + 0.09, 0x5a4028, WOOD, 51);
    lod(1);
    for (const [a, b] of [
      [-1, -0.36],
      [0.36, 1],
    ]) {
      for (const yy of [0.62, 1.1]) B.bar((a * w) / 2, yy, zv, (b * w) / 2, yy, zv, 0.09, 0x6a4c30, WOOD);
      for (let q = (a * w) / 2 + 0.3; q < (b * w) / 2; q += 0.34) B.box(q - 0.03, q + 0.03, 0.62, 1.1, zv - 0.02, zv + 0.02, 0x6a4c30, WOOD, 51);
    }
    chim(w * 0.3, -d * 0.2, h + ph * 0.2, h + ph + 0.9, 0x8f8778, STN);
    side(1);
    lod(1);
    for (let r = 0; r < 4; r++) for (let q = 0; q < 9 - (r % 2); q++) B.cylZ(-2.2 + q * 0.3 + (r % 2) * 0.15, 0.42 + r * 0.27, w / 2 + 0.25, w / 2 + 0.85, 0.14, 7, 0xb98d5a, WOOD);
    side(0);
  };
  // ---------- амбар: доски, белая обвязка, ворота с крестом, ломаная крыша, рядом силос. Конёк вдоль x, ворота в торцах
  const barn = (x, y, z, ry, o = {}) => {
    const w = o.w || 17,
      d = o.d || 11,
      h = 4.6,
      c = o.c || 0x8a2c22,
      t = 0xe6dfce,
      P = [
        [d / 2 + 0.5, h - 0.35],
        [d / 2 - 1.5, h + 2.7],
        [0, h + 4.3],
      ],
      G = [
        [d / 2, h],
        [d / 2 - 1.35, h + 2.6],
        [0, h + 4.15],
      ];
    at(x, y, z, ry);
    B.box(-w / 2 - 0.1, w / 2 + 0.1, -(o.deep || 2.2), 0.5, -d / 2 - 0.1, d / 2 + 0.1, 0x8f8778, STN, 55);
    B.box(-w / 2, w / 2, 0.5, h, -d / 2, d / 2, c, WOOD, 51);
    for (const e of [-1, 1]) {
      side(0);
      lod(0);
      const u = e * (w / 2 + 0.6),
        v = e * (w / 2);
      for (let q = 0; q < 2; q++) {
        const [a, b] = [P[q], P[q + 1]];
        B.quad(-u, a[1] + 0.12, e * a[0], u, a[1] + 0.12, e * a[0], u, b[1] + 0.12, e * b[0], -u, b[1] + 0.12, e * b[0], o.roof || 0x5f666b, MET);
        B.quad(u, a[1], e * a[0], -u, a[1], e * a[0], -u, b[1], e * b[0], u, b[1], e * b[0], 0x4a3626, WOOD);
      }
      B.quad(v, G[0][1], e * G[0][0], v, G[0][1], -e * G[0][0], v, G[1][1], -e * G[1][0], v, G[1][1], e * G[1][0], c, WOOD);
      tri([v, G[1][1], e * G[1][0]], [v, G[1][1], -e * G[1][0]], [v, G[2][1], 0], c, WOOD);
      side(e > 0 ? 1 : 3);
      const f = w / 2;
      for (const q of [-1, 1]) {
        plank(q * (d / 2 + 0.45), h - 0.3, q * (d / 2 - 1.5), h + 2.72, f + 0.62, 0.3, t);
        plank(q * (d / 2 - 1.5), h + 2.72, 0, h + 4.32, f + 0.62, 0.3, t);
        plank(q * (d / 2 - 0.12), 0.5, q * (d / 2 - 0.12), h, f + 0.04, 0.24, t);
      }
      plank(-d / 2, h, d / 2, h, f + 0.045, 0.24, t);
      const g = 1.9;
      rect(-g, g, 0.1, 3.7, f + 0.06, 0x6e2119, WOOD);
      for (const q of [-1, 0, 1]) plank(q * g, 0.1, q * g, 3.7, f + 0.1, 0.2, t);
      for (const q of [0.2, 3.62]) plank(-g, q, g, q, f + 0.105, 0.22, t);
      for (const q of [-1, 1]) (plank(0, 0.2, q * g, 3.6, f + 0.09, 0.16, t), plank(q * g, 0.2, 0, 3.6, f + 0.095, 0.16, t));
      rect(-0.8, 0.8, h + 0.9, h + 2.3, f + 0.05, 0x241812);
      for (const q of [-1, 1]) (plank(-0.9, h + 1.6 + q * 0.75, 0.9, h + 1.6 + q * 0.75, f + 0.08, 0.16, t), plank(q * 0.85, h + 0.85, q * 0.85, h + 2.35, f + 0.085, 0.16, t));
    }
    for (const i of [0, 2]) {
      side(i);
      for (const e of [-0.32, 0, 0.32]) pane(e * w, 1.6, 1.1, 1, d / 2, { fr: t });
    }
    side(0);
    if (o.silo === 0) return;
    const sx = w / 2 + 3.6;
    lod(0);
    B.cyl(sx, -1.5, -2, 11.5, 2.5, 2.5, 20, 0xc3c7c9, MET, 0);
    B.cyl(sx, -1.5, 11.5, 13.4, 2.6, 0.35, 20, 0x9aa0a4, MET);
    lod(1);
    for (let q = 0.4; q < 11.4; q += 1.1) B.cyl(sx, -1.5, q, q + 0.09, 2.55, 2.55, 20, 0x8a9094, MET, 0);
    for (const e of [-0.22, 0.22]) B.bar(sx + e, 0, 1.12, sx + e, 11.6, 1.12, 0.05, 0x6f777b, MET);
    for (let q = 0.4; q < 11.5; q += 0.42) B.bar(sx - 0.22, q, 1.12, sx + 0.22, q, 1.12, 0.035, 0x6f777b, MET);
  };
  // ---------- ветряная мельница
  const mill = (x, y, z, ry) => {
    at(x, y, z, ry);
    B.cyl(0, 0, -2, 1.2, 3.8, 3.7, 16, 0x9a9182, STN, 0);
    B.cyl(0, 0, 1.2, 10.4, 3.5, 2.3, 16, 0xe9e1cf, MAT, 0);
    B.cyl(0, 0, 10.4, 10.65, 2.75, 2.75, 16, 0x5a3f2c, WOOD);
    B.cyl(0, 0, 10.65, 13.1, 2.6, 0.15, 16, 0x5f4636, SLT);
    B.bar(0, 11.1, 1.4, 0, 11.1, 3.6, 0.36, 0x4a3a2c, WOOD);
    const a0 = R();
    for (let q = 0; q < 4; q++) {
      const a = q * PI2 + a0,
        c = Math.cos(a),
        s = Math.sin(a),
        p = (u, v, w) => [c * u - s * v, 11.1 + s * u + c * v, w];
      lod(0);
      B.bar(...p(0, 0, 3.5), ...p(8.6, 0, 3.5), 0.2, 0x4a3a2c, WOOD);
      B.quad(...p(1.7, 0.05, 3.54), ...p(8.5, 0.05, 3.54), ...p(8.5, 1.55, 3.6), ...p(1.7, 1.55, 3.6), 0xefe7d3, CLO);
      B.quad(...p(1.7, 1.55, 3.58), ...p(8.5, 1.55, 3.58), ...p(8.5, 0.05, 3.52), ...p(1.7, 0.05, 3.52), 0xd9cfb8, CLO);
      lod(1);
      for (let u = 1.7; u < 8.6; u += 0.85) B.bar(...p(u, 0, 3.62), ...p(u, 1.6, 3.66), 0.05, 0x5a4634, WOOD);
      for (const v of [0.8, 1.58]) B.bar(...p(1.7, v, 3.64), ...p(8.5, v, 3.64), 0.05, 0x5a4634, WOOD);
    }
    for (const yy of [3, 6]) pane(0, yy, 0.8, 1.15, 3.42 - (yy - 1.2) * 0.13);
    side(1);
    door(0, 3.5, { roof: 0 });
    side(0);
  };
  // ---------- церковь со шпилем: видна за километр
  const church = (x, y, z, ry, o = {}) => {
    const wl = o.wall || 0xefe8d8,
      rf = o.roof || 0x5b6266,
      sc = 0xb9ae98,
      w = 18,
      d = 10,
      h = 7.2,
      ph = 6.2;
    at(x, y, z, ry);
    side(1); // корабль вытянут вглубь
    B.box(-w / 2 - 0.15, w / 2 + 0.15, -(o.deep || 3.5), 0.7, -d / 2 - 0.15, d / 2 + 0.15, 0x9a9182, STN, 55);
    B.box(-w / 2, w / 2, 0.7, h, -d / 2, d / 2, wl, MAT, 51);
    pedim(w, d, h, ph, wl, MAT);
    roof(w, d, h, ph, rf, SLT, { ov: 0.5, og: 0.35, gut: 0 });
    for (const i of [1, 3]) {
      side(i);
      const f = d / 2;
      for (let q = -3; q <= 3; q += 2) {
        const c = q * 2.05;
        rect(c - 0.62, c + 0.62, 1.9, 5.1, f + 0.03, sc, STN);
        tri([c - 0.62, 5.1, f + 0.03], [c + 0.62, 5.1, f + 0.03], [c, 6.1, f + 0.03], sc, STN);
        rect(c - 0.42, c + 0.42, 2.1, 5, f + 0.07, 0xffc98a, WIN);
        tri([c - 0.42, 5, f + 0.07], [c + 0.42, 5, f + 0.07], [c, 5.75, f + 0.07], 0xffc98a, WIN);
        B.box(c + 1.75, c + 2.35, -1, 5.6, f, f + 0.9, sc, STN, 23);
      }
    }
    // башня у входа
    side(0);
    const t = 2.7,
      zt = w / 2 + t - 0.4,
      ht = 17.5,
      box = (r, y0, y1, c, m) => B.box(-r, r, y0, y1, zt - r, zt + r, c, m, 55);
    box(t + 0.15, -(o.deep || 3.5), 0.9, 0x9a9182, STN);
    box(t, 0.9, ht, wl, MAT);
    for (const yy of [6.4, 11.6, ht - 0.4]) box(t + 0.18, yy, yy + 0.4, sc, STN);
    for (const i of [-1, 1]) for (const j of [-1, 1]) B.box(i * t - 0.3, i * t + 0.3, 0.9, ht, zt + j * t - 0.3, zt + j * t + 0.3, sc, STN, 51);
    const s0 = t + 0.5,
      top = ht + 12.5,
      a = [
        [-s0, s0],
        [s0, s0],
        [s0, -s0],
        [-s0, -s0],
      ];
    for (let i = 0; i < 4; i++) {
      const p = a[i],
        q = a[(i + 1) % 4];
      tri([p[0], ht, zt + p[1]], [q[0], ht, zt + q[1]], [0, top, zt], rf, SLT);
    }
    B.bar(0, top - 0.3, zt, 0, top + 1.9, zt, 0.13, 0xd7b45a, MET);
    B.bar(-0.55, top + 1.2, zt, 0.55, top + 1.2, zt, 0.13, 0xd7b45a, MET);
    // звонница и часы: теперь середина в башне
    X += B.s * zt;
    Z += B.c * zt;
    for (let i = 0; i < 4; i++) {
      side(i);
      lod(0);
      for (const c of [-1.05, 1.05]) rect(c - 0.55, c + 0.55, 12.7, 15.7, t + 0.03, 0x1d1a18);
      const ring = (r, z, c, m) =>
        B.mesh(
          [[0, 9.4, z], ...Array.from({ length: 17 }, (_, q) => [Math.cos((q / 16) * TAU) * r, 9.4 + Math.sin((q / 16) * TAU) * r, z])],
          Array.from({ length: 16 }, (_, q) => [0, q + 1, q + 2]).flat(),
          c,
          m,
        );
      ring(1.15, t + 0.05, 0xc9a552, MET);
      ring(1.0, t + 0.09, 0xf2ecdc, MAT);
      lod(1);
      for (const c of [-1.05, 1.05]) for (let q = 0; q < 7; q++) B.quad(c - 0.55, 12.8 + q * 0.42, t + 0.14, c + 0.55, 12.8 + q * 0.42, t + 0.14, c + 0.55, 13.1 + q * 0.42, t + 0.04, c - 0.55, 13.1 + q * 0.42, t + 0.04, 0x6a5138, WOOD);
      plank(0, 9.4, 0.32, 10.05, t + 0.12, 0.09, 0x1b1b1b, MAT);
      plank(0, 9.4, -0.62, 9.1, t + 0.125, 0.07, 0x1b1b1b, MAT);
      for (let q = 0; q < 12; q++) {
        const c = Math.cos((q / 12) * TAU),
          s = Math.sin((q / 12) * TAU);
        plank(c * 0.78, 9.4 + s * 0.78, c * 0.93, 9.4 + s * 0.93, t + 0.115, 0.06, 0x1b1b1b, MAT);
      }
    }
    side(0);
    door(0, t, { w: 1.9, h: 3, c: 0x5b3a24, roof: 0, fr: sc });
    pane(0, 4.1, 0.9, 1.6, t, { fr: sc });
  };
  // ---------- маяк
  const beacon = (x, y, z, ry) => {
    at(x, y, z, ry);
    B.cyl(0, 0, -6, 1, 4.8, 4.2, 20, 0x8f8778, STN);
    for (let q = 0; q < 6; q++) B.cyl(0, 0, 1 + q * 3, 4 + q * 3, 3 - q * 0.2, 2.8 - q * 0.2, 20, q % 2 ? 0xb03226 : 0xefe9dc, MAT, 0);
    B.cyl(0, 0, 19, 19.3, 2.7, 2.7, 20, 0x3b3f42, MET);
    B.cyl(0, 0, 19.3, 21.8, 1.35, 1.35, 12, 0xffe2ae, LMP, 0);
    B.cyl(0, 0, 21.8, 23.2, 1.75, 0.15, 16, 0xb03226, PNT);
    B.bar(0, 23, 0, 0, 25, 0, 0.09, 0x3b3f42, MET);
    lod(1);
    for (let q = 0; q < 16; q++) {
      const a = (q / 16) * TAU,
        b = ((q + 1) / 16) * TAU,
        c = Math.cos(a),
        s = Math.sin(a);
      B.bar(c * 2.6, 19.3, s * 2.6, c * 2.6, 20.4, s * 2.6, 0.05, 0x3b3f42, MET);
      for (const h of [19.85, 20.4]) B.bar(c * 2.6, h, s * 2.6, Math.cos(b) * 2.6, h, Math.sin(b) * 2.6, 0.05, 0x3b3f42, MET);
      if (q % 2) B.bar(c * 1.4, 19.3, s * 1.4, c * 1.4, 21.8, s * 1.4, 0.07, 0x3b3f42, MET);
    }
    for (const h of [6, 11, 16]) pane(0, h, 0.6, 1.1, 2.97 - ((h - 1) / 18) * 1.15);
    B.y += 1;
    door(0, 2.96, { roof: 0 });
    B.y -= 1;
  };
  // ---------- лодка: борта по шпангоутам. k: 0 вёсельная, 1 парусная, 2 катер
  const boat = (x, y, z, ry, k = 0, c = 0xb3382a) => {
    at(x, y, z, ry);
    const L = [4.2, 8.4, 6.6][k],
      W = [0.75, 1.25, 1.15][k],
      H = [0.5, 0.95, 0.9][k],
      n = 9,
      P = [],
      I = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        w = W * Math.max(0.03, u < 0.4 ? 0.8 + 0.2 * Math.sin((u / 0.4) * PI2) : Math.pow(Math.cos(((u - 0.4) / 0.6) * PI2), 0.75)),
        t = H * (1 + 0.45 * u * u);
      for (const [a, b] of [
        [-1, t],
        [-0.93, 0.3 * t],
        [-0.55, -0.28 * H],
        [0, -0.5 * H],
        [0.55, -0.28 * H],
        [0.93, 0.3 * t],
        [1, t],
      ])
        P.push([a * w, b, (u - 0.45) * L]);
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 6; j++) {
        const o = i * 7 + j;
        I.push(o, o + 1, o + 7, o + 1, o + 8, o + 7);
      }
    B.mesh(P, I, c, PNT);
    B.mesh(P.slice(0, 7), [0, 6, 1, 1, 6, 5, 1, 5, 2, 2, 5, 4, 2, 4, 3], c, PNT);
    // внутренняя сторона или палуба
    const Q = P.map(p => [p[0] * 0.92, k ? Math.max(p[1], H * 0.72) : Math.max(p[1], 0.05), p[2] * 0.985]),
      J = [];
    for (let i = 0; i < I.length; i += 3) J.push(I[i], I[i + 2], I[i + 1]);
    B.mesh(Q, J, k ? 0xb98d5a : 0x8a6a46, WOOD);
    if (!k) for (const u of [-0.25, 0.08, 0.34]) B.box(-W * 0.82, W * 0.82, H * 0.72, H * 0.82, u * L - 0.13, u * L + 0.13, 0x9a7a54, WOOD);
    else {
      B.box(-W * 0.62, W * 0.62, H * 0.7, H + 0.55, -L * 0.12, L * 0.17, 0xf2efe8, PNT, 55);
      for (const e of [-1, 1]) B.box(e * W * 0.63 - 0.01, e * W * 0.63 + 0.01, H + 0.1, H + 0.42, -L * 0.09, L * 0.14, 0x182024, GLS, 3);
    }
    if (k == 1) {
      B.bar(0, H, L * 0.05, 0, H + 9.2, L * 0.05, 0.13, 0xd8d4c8, PNT);
      B.bar(0, H + 1.35, L * 0.05, 0, H + 1.3, -L * 0.42, 0.11, 0xd8d4c8, PNT);
      B.cylZ(0, H + 1.52, -L * 0.41, L * 0.03, 0.17, 8, 0x2f5b86, CLO);
      lod(1);
      B.bar(0, H + 9, L * 0.05, 0, H * 1.4, L * 0.53, 0.025, 0x777777, MET);
      B.bar(0, H + 9, L * 0.05, 0, H, -L * 0.44, 0.025, 0x777777, MET);
      for (const e of [-1, 1]) B.bar(0, H + 7, L * 0.05, e * W, H, L * 0.02, 0.025, 0x777777, MET);
    }
    if (k == 2) {
      B.quad(-W * 0.6, H + 0.55, L * 0.17, W * 0.6, H + 0.55, L * 0.17, W * 0.52, H + 1.05, L * 0.05, -W * 0.52, H + 1.05, L * 0.05, 0x182024, GLS);
      B.box(-0.22, 0.22, 0.1, H + 0.5, -L * 0.53, -L * 0.45, 0x1c1f22, PNT);
    }
  };
  // ---------- жилой прицеп с навесом
  const van = (x, y, z, ry, c = 0x3f8f8a) => {
    at(x, y, z, ry);
    const w = 0xefebe0,
      p = zz =>
        [
          [-2.6, 0.5],
          [-2.75, 1.4],
          [-2.4, 2.35],
          [-1.9, 2.62],
          [1.9, 2.62],
          [2.4, 2.35],
          [2.75, 1.4],
          [2.6, 0.5],
        ].map(q => [q[0], q[1], zz]),
      F = p(1.05),
      E = p(-1.05);
    B.mesh(F, [0, 7, 1, 1, 7, 6, 1, 6, 2, 2, 6, 5, 2, 5, 3, 3, 5, 4], w, PNT);
    B.mesh(E, [0, 1, 7, 1, 6, 7, 1, 2, 6, 2, 5, 6, 2, 3, 5, 3, 4, 5], w, PNT);
    for (let i = 0; i < 8; i++) B.quad(...F[i], ...F[(i + 1) % 8], ...E[(i + 1) % 8], ...E[i], w, PNT);
    for (const i of [0, 2]) {
      side(i);
      rect(-2.6, 2.6, 0.55, 1.25, 1.062, c, PNT);
      rect(-1.9, -0.7, 1.45, 2.1, 1.065, 0x1b252b, GLS);
      rect(1.2, 2.1, 1.45, 2.1, 1.065, 0xffd39a, WIN);
      if (!i) rect(-0.2, 0.6, 0.6, 2.35, 1.07, 0xd9d3c4, PNT);
    }
    side(0);
    for (const s of [-1, 1]) B.cylZ(0.1, 0.32, s - 0.1, s + 0.1, 0.32, 14, 0x1a1a1c, MAT);
    B.bar(2.6, 0.5, 0, 4, 0.45, 0, 0.1, 0x3b3f42, MET);
    B.quad(-2.4, 2.1, 3.3, 1.8, 2.1, 3.3, 1.8, 2.55, 1.06, -2.4, 2.55, 1.06, c, CLO);
    B.quad(1.8, 2.09, 3.3, -2.4, 2.09, 3.3, -2.4, 2.54, 1.06, 1.8, 2.54, 1.06, c, CLO);
    for (const e of [-2.35, 1.75]) B.bar(e, 0, 3.25, e, 2.1, 3.25, 0.05, 0x9aa0a4, MET);
  };
  const tent = (x, y, z, ry, c) => {
    at(x, y, z, ry);
    const P = [],
      I = [],
      n = 9,
      m = 6,
      cap = (o, f, c) =>
        B.mesh(
          P.slice(o, o + n + 1),
          Array.from({ length: n - 1 }, (_, i) => (f ? [0, i + 1, i + 2] : [0, i + 2, i + 1])).flat(),
          c,
          CLO,
        );
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * Math.PI,
          r = Math.pow(Math.sin(Math.PI * (0.13 + (0.74 * j) / m)), 0.7);
        P.push([Math.cos(u) * 1.45 * r, Math.pow(Math.max(0, Math.sin(u)), 0.8) * 1.45 * r, (j / m - 0.5) * 3.6]);
      }
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const o = j * (n + 1) + i;
        I.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1);
      }
    B.mesh(P, I, c, CLO);
    cap(m * (n + 1), 1, 0x2a2622);
    cap(0, 0, c);
  };
  // ---------- деревянная вышка и мачта с красным огнём
  const lattice = (h, n, r, bar, w0, w1) => {
    for (let q = 0; q < n; q++) {
      const a = q / n,
        b = (q + 1) / n;
      for (const i of [-1, 1]) {
        for (const j of [-1, 1]) bar(i * r(a), a * h, j * r(a), i * r(b), b * h, j * r(b), w0, q);
        for (const s of [-1, 1]) {
          bar(-r(a) * s, a * h, i * r(a), r(b) * s, b * h, i * r(b), w1, q);
          bar(i * r(a), a * h, -r(a) * s, i * r(b), b * h, r(b) * s, w1, q);
        }
      }
    }
  };
  const tower = (x, y, z, ry, h = 16) => {
    at(x, y, z, ry);
    const c = 0x7a5a3a;
    B.box(-2.9, 2.9, -2, 0.15, -2.9, 2.9, 0x8f8778, STN, 55);
    lattice(h, 4, u => 2.6 - 1.2 * u, (a, b, d, e, f, g, w) => B.bar(a, b, d, e, f, g, w, c, WOOD), 0.26, 0.13);
    B.box(-2.2, 2.2, h, h + 0.16, -2.2, 2.2, c, WOOD);
    for (const i of [-1, 1]) for (const j of [-1, 1]) B.bar(i * 2.1, h, j * 2.1, i * 2.1, h + 2.6, j * 2.1, 0.16, 0x6a4c30, WOOD);
    for (let i = 0; i < 4; i++) {
      side(i);
      for (const yy of [0.6, 1.1]) B.bar(-2.1, h + yy, 2.1, 2.1, h + yy, 2.1, 0.1, c, WOOD);
      tri([-2.8, h + 2.5, 2.8], [2.8, h + 2.5, 2.8], [0, h + 4.4, 0], 0x5f4636, SLT);
      tri([2.8, h + 2.46, 2.8], [-2.8, h + 2.46, 2.8], [0, h + 4.3, 0], 0x4a3626, WOOD);
    }
  };
  const mast = (x, y, z, ry, h = 46) => {
    at(x, y, z, ry);
    lattice(h, 9, u => 1.9 - 1.6 * u, (a, b, d, e, f, g, w, q) => B.bar(a, b, d, e, f, g, w, q % 2 ? 0xe9e5dc : 0xb52f24, PNT), 0.17, 0.08);
    B.bar(0, h, 0, 0, h + 7, 0, 0.13, 0xe9e5dc, PNT);
    for (const yy of [h * 0.5, h + 6.9]) B.box(-0.28, 0.28, yy, yy + 0.5, -0.28, 0.28, 0xff2a1a, K.NEO);
    for (const [a, yy] of [
      [0.4, h * 0.72],
      [2.4, h * 0.8],
      [4.4, h * 0.66],
    ])
      B.bar(Math.cos(a) * 0.8, yy, Math.sin(a) * 0.8, Math.cos(a) * 1.7, yy, Math.sin(a) * 1.7, 1.5, 0xe6e3da, PNT);
    B.box(-3, 3, -2.5, 2.6, 3.5, 7.5, 0xb8b2a4, CON, 55);
  };
  return { at, side, lod, rect, tri, plank, pane, door, roof, pedim, chim, house, cabin, barn, mill, church, beacon, boat, van, tent, tower, mast, pick };
};
