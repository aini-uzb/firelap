// Карта «Солёный горизонт»: ветряки, солнечная башня с зеркалами, выпарные пруды, соляные горы, технопарк. Вызывает hamlet.js
import * as T from 'three';
import { K } from './block.js';
import { U, fx } from './gfx.js';
import { frame, rng } from './sim.js';
const { MAT, MET, PNT, GLS, LMP, NEO, CON, WIN, HOR, ROOF, CLO, WOOD } = K,
  TAU = Math.PI * 2,
  WHT = 0xe6e8e6,
  TEAL = 0x27c4b8,
  POND = [0xc9707e, 0x5fa9a0, 0xd99a86, 0x3f8f94, 0xb8596c, 0x86b8a4];
export function plan(c) {
  const { trk, hAt, dAt, farD, clear, SEA, K: GK, R, Z, P, fr, spot, put, S, KW, KH, kx, kz } = c,
    L = trk.L,
    D = trk.land,
    o = { mill: [], pond: [], heap: [], helio: [], sun: null, lamps: [], trees: [], rock: [[], [], []], mark: [], pile: [], bird: [[], []], tent: [[], []], flag: [], van: [[], [], []], jet: [[], [], [], []], arch: [], belt: [], pump: [], hall: [], load: [] },
    end = z => z.s0 + z.len,
    hold = (x, z, r) => {
      S.push({ t: '-', x, z, y: hAt(x, z), ry: 0, a: r * 0.7, b: r * 0.7, r, deep: 1, o: {} });
      clear.push([x, z, r + 1]);
    },
    // не на дороге и не на второй дороге: за оградой с запасом
    off = (x, z, m) => {
      const n = trk.near(x, z);
      if (n < 0) return 1;
      const lf = (x - trk.x[n]) * trk.tz[n] - (z - trk.z[n]) * trk.tx[n] > 0;
      return dAt(x, z) > (lf ? trk.wl[n] : trk.wr[n]) + m;
    },
    free = (x, z, r) => !S.some(e => Math.hypot(e.x - x, e.z - z) < e.r + r),
    dry = (x, z, r) => [0, 1, 2, 3, 4, 5].every(i => D.brine(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r) > 14);
  // ---------- соль всюду, кроме гряд за краем; к воде её рисует берег
  for (let b = 0; b < KH; b++)
    for (let a = 0; a < KW; a++) {
      const x = kx(a),
        z = kz(b),
        e = Math.max(Math.abs(x - D.mid[0]), Math.abs(z - D.mid[1])) / 2300;
      if (e < 1.02) GK[(b * KW + a) * 4 + 3] = 255;
    }
  // ---------- солнечная башня за первой дугой, вокруг кольца зеркал. Видна со старта правее дороги, а дорога уходит влево
  {
    const x = -190,
      z = 1990;
    o.sun = { x, z, y: hAt(x, z) };
    hold(x, z, 22);
    for (let r = 58, k = 0; r < 330; r += 17 + r * 0.03, k++) {
      const n = Math.floor((TAU * r) / 15);
      for (let i = 0; i < n; i++) {
        const a = ((i + (k % 2) * 0.5) / n) * TAU,
          X = x + Math.cos(a) * r,
          Q = z + Math.sin(a) * r;
        if (farD(X, Q) < 46 || !dry(X, Q, 5) || (Math.abs(Math.sin(a)) < 0.06 && Math.cos(a) < 0)) continue;
        o.helio.push([X, hAt(X, Q), Q, Math.atan2(x - X, z - Q)]);
      }
    }
    for (let r = 60; r < 330; r += 40) for (let i = 0; i < Math.ceil(r / 7); i++) clear.push([x + Math.cos((i / Math.ceil(r / 7)) * TAU) * r, z + Math.sin((i / Math.ceil(r / 7)) * TAU) * r, 24]);
  }
  // ---------- выпарные пруды справа от старта, между ними валы
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 9; j++) {
      const x = -300 - i * 118,
        z = -480 + j * 170;
      if ([-1, 0, 1].some(u => [-1, 0, 1].some(v => farD(x + u * 52, z + v * 78) < 60 || !dry(x + u * 52, z + v * 78, 4)))) continue;
      o.pond.push([x, z, 52, 78, POND[(i * 3 + j * 2 + ((i * j) % 3)) % POND.length]]);
      for (const v of [-52, 0, 52]) hold(x, z + v, 50);
    }
  // ---------- цепочка ветряков: вдоль старта, по внешней стороне дуги, у горизонта
  const mill = (x, z) => {
    if (farD(x, z) < 38 || !dry(x, z, 8) || !free(x, z, 7)) return;
    o.mill.push([x, hAt(x, z), z, (R() * 6) | 0]);
    hold(x, z, 5);
  };
  for (let z = -640; z < 1260; z += 210) mill(-150, z);
  for (let s = 1000; s < 3300; s += 230) {
    const p = spot(s, -1, 74);
    mill(p.x, p.z);
  }
  for (let i = 0; i < 16; i++) {
    const a = -0.5 + i * 0.24;
    mill(D.mid[0] + Math.cos(a) * 1950, D.mid[1] + Math.sin(a) * 1950);
  }
  // ---------- технопарк: лаборатории длинной стороной к дороге, купола и солнечные панели за ними
  const lab = (s, sd, off, h) => put('lab', spot(s, sd, off + h.d / 2), h.w / 2 + 1, h.d / 2 + 1, { m: 5, out: 4, gap: 6, h });
  if (Z.tech)
    for (const sd of [1, -1]) {
      for (let s = Z.tech.s0 + 50; s < end(Z.tech) - 30; ) {
        const h = { w: 30 + R() * 22, d: 15 + R() * 6, n: 2 + ((R() * 3) | 0), k: (R() * 3) | 0 };
        s += lab(s + h.w / 2, sd, 15 + R() * 5, h) ? h.w + 14 + R() * 12 : 11;
      }
      for (let s = Z.tech.s0 + 90; s < end(Z.tech) - 60; s += 64) if (R() < 0.7) put('dome', spot(s, sd, 62 + R() * 18), 11, 11, { m: 5, out: 3, gap: 5, h: { r: 9 + R() * 4 } });
    }
  // ---------- соляной завод: белые горы, транспортёры, склады
  if (Z.works) {
    for (const sd of [1, -1])
      for (let s = Z.works.s0 + 60, i = 0; s < end(Z.works) - 60; s += 78, i++) {
        const r = 15 + R() * 9,
          p = spot(s, sd, 20 + r + (i % 2) * 6);
        if (dAt(p.x, p.z) < r + 14 || !free(p.x, p.z, r) || !dry(p.x, p.z, r)) continue;
        o.heap.push([p.x, hAt(p.x, p.z), p.z, r, r * (0.52 + R() * 0.08), p.ry, i % 2]);
        hold(p.x, p.z, r + 2);
      }
  }
  // ---------- ангары-своды и погрузчики между горами
  if (Z.works)
    for (const sd of [1, -1]) {
      for (let s = Z.works.s0 + 100; s < end(Z.works) - 80; s += 52) if (R() < 0.75 && put('hall', spot(s, sd, 70 + R() * 14), 22, 13, { m: 5, out: 3, gap: 5, h: { w: 42, r: 11 } })) s += 26;
      for (let s = Z.works.s0 + 40; s < end(Z.works) - 40; s += 34) {
        const p = spot(s, sd, 8 + R() * 6);
        if (R() < 0.6 && off(p.x, p.z, 5.5) && free(p.x, p.z, 4)) (o.load.push([p.x, hAt(p.x, p.z), p.z, p.ry + 1.5708 * (R() < 0.5 ? 1 : -1) + (R() - 0.5) * 0.5]), hold(p.x, p.z, 4));
      }
    }
  // галерея транспортёра над дорогой: опоры за оградой
  if (Z.works) {
    for (let q = 0; q < Z.works.len - 200; q += 6) {
      const s = Z.works.s0 + 120 + ((q + Z.works.len * 0.3) % (Z.works.len - 200)),
        feet = [1, -1].flatMap(sd => [3, 26].map(e => spot(s, sd, e)));
      if (Math.abs(fr(s).k) > 0.003 || trk.ramps?.some(r => Math.abs(r.s - s) < 80) || !feet.every(p => off(p.x, p.z, 1.6) && free(p.x, p.z, 2.4))) continue;
      o.belt.push(s);
      for (const p of feet) hold(p.x, p.z, 2.4);
      break;
    }
  }
  // ---------- праздник скорости на соли: арка над дорогой, шатры, прицепы с болидами, дома на колёсах, флаги
  if (Z.flat)
    for (const [u, sd, len] of [
      [0.1, -1, 190],
      [0.1, 1, 120],
      [0.52, 1, 200],
      [0.86, -1, 150],
    ]) {
      const s0 = Z.flat.s0 + Z.flat.len * u;
      for (let q = 0; q < len; q += 13) {
        const p = spot(s0 + q, sd, 15);
        if (off(p.x, p.z, 7) && dry(p.x, p.z, 7) && free(p.x, p.z, 5.8)) (o.tent[(q / 13) & 1].push([p.x, hAt(p.x, p.z), p.z, p.ry]), hold(p.x, p.z, 5.8));
      }
      for (let q = -6, n = 0; q < len + 8; q += 9, n++) {
        const p = spot(s0 + q, sd, 4.2);
        if (off(p.x, p.z, 2.4) && free(p.x, p.z, 0.8)) (o.flag.push([p.x, hAt(p.x, p.z), p.z, p.ry + 1.5708]), hold(p.x, p.z, 0.8));
      }
      for (const row of [33, 47])
        for (let q = 0; q < len; q += 8.5) {
          const p = spot(s0 + q, sd, row + R() * 2),
            e = R();
          if (e < 0.16 || !off(p.x, p.z, 9) || !dry(p.x, p.z, 7) || !free(p.x, p.z, 3.9)) continue;
          (row == 33 ? o.jet[(R() * 4) | 0] : o.van[(R() * 3) | 0]).push([p.x, hAt(p.x, p.z), p.z, p.ry + (R() - 0.5) * 0.2 + (R() < 0.5 ? Math.PI : 0)]);
          hold(p.x, p.z, 3.9);
        }
    }
  // судейские вышки у шатров
  if (Z.flat)
    for (const [u, sd] of [
      [0.085, 1],
      [0.33, -1],
      [0.505, 1],
      [0.7, 1],
      [0.845, -1],
    ])
      put('judge', spot(Z.flat.s0 + Z.flat.len * u, sd, 13), 5, 4, { m: 4, out: 3, gap: 2 });
  for (const [z, u] of [
    [Z.flat, 0.1],
    [Z.flat, 0.72],
  ]) {
    const s = z && z.s0 + z.len * u - 26;
    if (!z || trk.ramps?.some(r => Math.abs(r.s - s) < 90)) continue;
    o.arch.push(s);
    for (const sd of [1, -1]) {
      const p = spot(s, sd, 2.4);
      hold(p.x, p.z, 2);
    }
  }
  // ---------- старые сваи солеварен в мелкой воде у дамбы, между ними птицы; насосные с трубами на берегу
  {
    const wet = (x, z) => D.brine(x, z) < -6;
    for (let s = 0; s < L; s += 46)
      for (const sd of [1, -1])
        for (let row = 0; row < 3; row++) {
          const q = 10 + row * 15 + R() * 4;
          if (R() < 0.36) continue;
          for (let i = 0; i < 9; i++) {
            const p = spot(s + i * 2.6, sd, q + Math.sin(i * 1.3 + s) * 0.35);
            if (wet(p.x, p.z) && off(p.x, p.z, 5) && R() < 0.86) o.pile.push([p.x, D.sea - 1.2, p.z, R() * 6, 0.9 + R() * 0.75]);
          }
        }
    for (let s = 20; s < L; s += 58)
      for (const sd of [1, -1]) {
        const c0 = spot(s + R() * 40, sd, 16 + R() * 34);
        if (!wet(c0.x, c0.z) || R() < 0.2) continue;
        for (let i = 0, n = 5 + R() * 12; i < n; i++) {
          const x = c0.x + (R() - 0.5) * 22,
            z = c0.z + (R() - 0.5) * 22;
          if (wet(x, z) && off(x, z, 7)) o.bird[R() < 0.6 ? 0 : 1].push([x, Math.max(hAt(x, z), D.sea - 0.45), z, R() * 6.28, 0.85 + R() * 0.3]);
        }
      }
    for (let s = 100, last = -1e4; s < L; s += 24)
      for (const sd of [1, -1]) {
        const p = spot(s, sd, 17),
          a = D.brine(p.x, p.z);
        if (s - last < 420 || a < 8 || a > 26 || !off(p.x, p.z, 9)) continue;
        const e = put('pump', p, 7, 5, { m: 4, out: 3, gap: 3 });
        if (e) last = s;
      }
  }
  // ---------- вехи вдоль соляной прямой и глыбы соли: чем дальше от дороги, тем реже
  for (let s = 180; s < L - 120; s += 50)
    for (const sd of [1, -1]) {
      const z = trk.zone(s).id,
        p = spot(s, sd, 2.6);
      if ((z == 'flat' || z == 'start' || z == 'dam') && off(p.x, p.z, 1.2) && free(p.x, p.z, 0.9)) o.mark.push([p.x, hAt(p.x, p.z), p.z, p.ry]);
    }
  for (let q = 0; q < 1500; q++) {
    const s = R() * L,
      p = spot(s, R() < 0.5 ? 1 : -1, 5 + 110 * R() * R());
    if (trk.zone(s).id == 'tech' || !off(p.x, p.z, 3) || D.brine(p.x, p.z) < 5 || !free(p.x, p.z, 1.6)) continue;
    o.rock[(R() * 3) | 0].push([p.x, hAt(p.x, p.z) - 0.05, p.z, R() * 6.28, 0.5 + R() * R() * 1.9]);
  }
  // фонари у дороги
  for (let k = 0, st = D.lamp[0]; (k + 0.5) * st < L; k++) {
    const s = (k + 0.5) * st;
    if (s > 130 && s < L - 100) o.lamps.push([s, k % 2 ? -1 : 1]);
  }
  return o;
}
// полотна: название заезда, завод, лаборатория. Имена выдуманы
function sheet() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const x = c.getContext('2d'),
    put = (y, bg, fg, a, b, ac) => {
      x.fillStyle = bg;
      x.fillRect(0, y, 1024, 128);
      x.fillStyle = ac;
      for (let i = 0; i < 9; i++) (x.beginPath(), x.moveTo(i * 15 + 12, y + 128), x.lineTo(i * 15 + 42, y), x.lineTo(i * 15 + 49, y), x.lineTo(i * 15 + 19, y + 128), x.fill());
      x.fillStyle = fg;
      x.font = "italic 900 78px 'Arial Black', Arial, sans-serif";
      x.textBaseline = 'middle';
      x.fillText(a, 210, y + 56, 560);
      x.fillStyle = ac;
      x.font = '700 27px Arial, sans-serif';
      x.fillText(b, 214, y + 108, 560);
      x.fillStyle = fg;
      x.font = "italic 900 96px 'Arial Black', Arial, sans-serif";
      x.fillText('95', 830, y + 66, 170);
    };
  put(0, '#0d1f24', '#f4f2ec', 'SALT RUN', 'FLYING MILE  /  WHITE LAKE', '#27c4b8');
  put(128, '#f2efe6', '#123038', 'WHITE CREST', 'SEA SALT WORKS', '#d8a020');
  put(256, '#123a40', '#ffffff', 'HELIOS LAB', 'SOLAR RESEARCH PARK', '#ffb23e');
  put(384, '#d8481e', '#fff6e6', 'SALT RUN', 'TIMING  /  SCRUTINEERING  /  PADDOCK', '#ffd9a0');
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function build({ B, k, PL, X, form, list, M4, hAt, add, trk, mat, solid }) {
  const { at, side, lod, rect } = k,
    G = rng(41),
    tx = sheet(),
    sm = fx(new T.MeshStandardMaterial({ map: tx, roughness: 0.7, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.05 })),
    ads = [], // плоскости с надписями, одной сеткой
    ad = (m, w, h, n, x, y, z) => {
      const g = new T.PlaneGeometry(w, h).translate(x, y, z).applyMatrix4(m),
        uv = g.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setY(i, 1 - (n + 1 - uv.getY(i)) / 4);
      ads.push(g);
    };
  // ---------- ветряк: башня, гондола, винт крутится
  const H = 64,
    tower = form(b => {
      b.cyl(0, 0, -1, 0.5, 3.4, 3.2, 18, 0xb9b6ad, CON);
      b.cyl(0, 0, 0.5, H, 1.9, 1.05, 18, WHT, PNT, 0);
      b.cyl(0, 0, 8, 10.4, 1.9, 1.87, 18, TEAL, PNT, 0);
      b.box(-1.5, 1.5, H - 0.3, H + 2.9, -5.2, 2.6, WHT, PNT);
      b.box(-1.2, 1.2, H + 2.9, H + 3.2, -4.8, 1.4, 0xb9c0c4, PNT);
      b.box(-0.25, 0.25, H + 3.2, H + 3.8, -4, -3.5, 0xff2a1a, NEO);
      b.box(-0.6, 0.6, 0.5, 2.7, 1.82, 1.94, 0x5a6167, PNT);
    }),
    rotor = form(b => {
      b.box(-1, 1, -1, 1, -0.2, 1.7, WHT, PNT);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU,
          s = Math.sin(a),
          e = Math.cos(a),
          V = (u, v, z) => [u * e - v * s, u * s + v * e, z],
          q = (A, C, E, F) => b.quad(...A, ...C, ...E, ...F, WHT, PNT);
        for (const [v0, v1, w0, w1, t0, t1] of [
          [0.8, 7, 0.75, 1.45, 0.34, 0.26],
          [7, 29, 1.45, 0.34, 0.26, 0.05],
        ]) {
          const l0 = -0.45,
            z = 0.75,
            c0 = [V(l0, v0, z + t0), V(l0 + w0 * 1.6, v0, z - t0), V(l0, v0, z - t0)],
            c1 = [V(l0, v1, z + t1), V(l0 + w1 * 1.6, v1, z - t1), V(l0, v1, z - t1)];
          q(c0[0], c0[1], c1[1], c1[0]);
          q(c0[1], c0[2], c1[2], c1[1]);
          q(c0[2], c0[0], c1[0], c1[2]);
        }
      }
    }),
    // винты смотрят в одну сторону, на ветер
    RY = 0.6,
    MM = X.mill.map(q => M4(q[0], q[1], q[2], RY));
  list(tower, MM, null, 3200);
  for (const m of MM) solid.push({ k: 'col', m, a: 1.8, b: 1.8, h: 12 });
  const RT = new T.InstancedMesh(rotor, mat, Math.max(1, X.mill.length)),
    m0 = new T.Matrix4(),
    m1 = new T.Matrix4(),
    turn = t => {
      X.mill.forEach((q, i) => RT.setMatrixAt(i, m1.copy(MM[i]).multiply(m0.makeRotationZ(t * (0.95 + q[3] * 0.05) + q[3] * 1.7).setPosition(0, H + 1.3, 2.6))));
      RT.instanceMatrix.needsUpdate = true;
    };
  turn(0);
  RT.count = X.mill.length;
  RT.frustumCulled = false;
  add(RT, 1, 0);
  // ---------- солнечная башня: ствол из четырёх ног, приёмник светится
  list(form(b => {
    const h = 118;
    b.cyl(0, 0, -1, 3, 15, 14.5, 28, 0xb9b6ad, CON);
    b.cyl(0, 0, 3, 3.4, 14.7, 14.7, 28, TEAL, NEO, 0);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.5708 + 0.7854;
      b.bar(Math.cos(a) * 10, 2.6, Math.sin(a) * 10, Math.cos(a) * 3.4, h, Math.sin(a) * 3.4, 1.7, WHT, PNT);
    }
    for (let q = 20; q < h - 8; q += 19) {
      const r = 10 - (q / h) * 6.6 + 0.2;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.5708 + 0.7854;
        b.bar(Math.cos(a) * r, q, Math.sin(a) * r, Math.cos(a + 1.5708) * r, q, Math.sin(a + 1.5708) * r, 0.8, WHT, PNT);
      }
      b.cyl(0, 0, q - 0.3, q + 0.3, r * 0.62, r * 0.62, 16, 0xb9c0c4, MET);
    }
    b.cyl(0, 0, 3, h, 1.7, 1.7, 14, 0x9fb0b4, GLS, 0);
    b.cyl(0, 0, h, h + 2, 5.4, 6.2, 24, WHT, PNT);
    b.cyl(0, 0, h + 2, h + 14, 5, 5, 24, 0xffe2a8, LMP, 0);
    for (let i = 0; i < 12; i++) b.bar(Math.cos((i / 12) * TAU) * 5.2, h + 2, Math.sin((i / 12) * TAU) * 5.2, Math.cos((i / 12) * TAU) * 5.2, h + 14, Math.sin((i / 12) * TAU) * 5.2, 0.35, 0x5a6167, MET);
    b.cyl(0, 0, h + 14, h + 15.4, 6.2, 5.6, 24, WHT, PNT);
    b.cyl(0, 0, h + 15.4, h + 22, 0.4, 0.2, 8, 0xb9c0c4, MET);
    b.box(-0.4, 0.4, h + 22, h + 22.8, -0.4, 0.4, 0xff2a1a, NEO);
  }), [M4(X.sun.x, X.sun.y, X.sun.z, 0.4).scale(new T.Vector3(1.5, 1.5, 1.5))], null, 6000);
  // зеркало на стойке: наклон к башне
  list(
    form(b => {
      b.cyl(0, 0, -0.5, 2.9, 0.16, 0.13, 8, 0x8f979b, MET, 0);
      b.quad(-3.2, 1.5, 1.4, 3.2, 1.5, 1.4, 3.2, 4.8, -1.4, -3.2, 4.8, -1.4, 0x8fb4c8, GLS);
      b.quad(3.2, 1.42, 1.36, -3.2, 1.42, 1.36, -3.2, 4.72, -1.44, 3.2, 4.72, -1.44, 0x9aa1a4, PNT);
      b.bar(-3.2, 3.1, 0, 3.2, 3.1, 0, 0.14, 0x8f979b, MET);
    }),
    X.helio.map(q => M4(...q)),
    null,
    2200,
  );
  // ---------- пруды: цветной рассол в валах из соли
  for (const [x, z, a, b, c] of X.pond) {
    const y = Math.max(hAt(x - a, z - b), hAt(x + a, z - b), hAt(x - a, z + b), hAt(x + a, z + b), hAt(x, z));
    at(x, y, z, 0);
    B.quad(-a + 2, 0.32, b - 2, a - 2, 0.32, b - 2, a - 2, 0.32, -b + 2, -a + 2, 0.32, -b + 2, c, GLS);
    for (let i = 0; i < 4; i++) {
      const W = i % 2 ? b : a,
        q = i % 2 ? a : b;
      side(i);
      B.quad(-W - 1, -0.8, q + 2.2, W + 1, -0.8, q + 2.2, W - 1, 0.95, q - 0.6, -W + 1, 0.95, q - 0.6, 0xcfccc2, CON);
      B.quad(-W + 1, 0.95, q - 0.6, W - 1, 0.95, q - 0.6, W - 1.6, 0.95, q - 1.6, -W + 1.6, 0.95, q - 1.6, 0xd9d6cc, CON);
      B.quad(-W + 1.6, 0.95, q - 1.6, W - 1.6, 0.95, q - 1.6, W - 2.4, 0.2, q - 2.4, -W + 2.4, 0.2, q - 2.4, 0xdedbd2, CON);
    }
    side(0);
  }
  // ---------- гора соли: неровный конус, рядом наклонный транспортёр
  for (const [x, y, z, r, h, ry, cv] of X.heap) {
    at(x, y, z, ry);
    const n = 22,
      N = [
        [1, -0.5],
        [0.72, 0.27],
        [0.4, 0.62],
        [0.14, 0.93],
        [0, 1],
      ],
      J = N.map((_, j) => Array.from({ length: n }, () => (j && j < 4 ? 0.9 + G() * 0.2 : 1))),
      V = (j, i) => {
        const a = (i / n) * TAU,
          q = N[j][0] * r * J[j][i % n];
        return [Math.cos(a) * q, N[j][1] * h * (j == 3 ? J[j][i % n] * 0.97 + 0.02 : 1), Math.sin(a) * q];
      };
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) B.quad(...V(j, i + 1), ...V(j, i), ...V(j + 1, i), ...V(j + 1, i + 1), [0xd8d6d0, 0xdedcd6, 0xd2d1cc][(i + j) % 3], CON);
    if (cv) {
      const A = [-r - 7, 1.2, -4],
        E = [-1, h + 3.2, 0];
      B.bar(...A, ...E, 1.3, 0xd8a020, PNT);
      B.bar(A[0], A[1] + 0.9, A[2], E[0], E[1] + 0.9, E[2], 0.9, 0x3a3f43, MAT);
      for (const u of [0.35, 0.72]) {
        const p = A.map((v, i) => v + (E[i] - v) * u);
        for (const e of [-1.8, 1.8]) B.bar(p[0], p[1], p[2], p[0] - 0.6, u < 0.5 ? -0.4 : Math.max(-0.4, (1 - (Math.abs(p[0]) / r)) * h * 0.8), p[2] + e, 0.32, 0x9aa1a4, PNT);
      }
      B.box(A[0] - 2.4, A[0] + 1.6, -0.4, 2.2, A[2] - 1.8, A[2] + 1.8, 0xd8a020, PNT);
      B.box(E[0] - 0.9, E[0] + 0.9, E[1] - 0.6, E[1] + 1.6, -1, 1, 0x5a6167, PNT);
      B.box(E[0] - 0.25, E[0] + 0.25, E[1] + 1.6, E[1] + 1.9, -0.25, 0.25, 0xffc27a, LMP);
    }
  }
  // ---------- лаборатория: белые этажи с лентами окон, рёбра, бирюзовая нить под крышей
  for (const e of PL.S) {
    if (e.t == 'lab') {
      const { w, d, n, k: v } = e.o.h,
        a = w / 2,
        b = d / 2,
        FH = 3.9,
        top = 0.5 + n * FH;
      at(e.x, e.y, e.z, e.ry);
      B.box(-a - 0.5, a + 0.5, -e.deep, 0.5, -b - 0.5, b + 0.5, 0xb9b6ad, CON, 55);
      for (let i = 0; i < 4; i++) {
        const W = (i % 2 ? d : w) / 2,
          q = i % 2 ? a : b;
        side(i);
        for (let f = 0; f < n; f++) {
          const y = 0.5 + f * FH,
            lit = (f * 5 + i * 3 + v) % 4 == 0;
          rect(-W, W, y, y + 1, q, WHT, PNT);
          rect(-W + 0.4, W - 0.4, y + 1, y + 3.3, q - 0.18, lit ? 0xffe6bd : 0x7fa6b0, lit ? WIN : GLS);
          rect(-W, W, y + 3.3, y + FH, q, WHT, PNT);
          B.quad(-W, y + 1, q - 0.18, -W, y + 1, q, W, y + 1, q, W, y + 1, q - 0.18, WHT, PNT);
        }
        lod(1);
        for (let x = -W; x <= W + 0.01; x += (2 * W) / Math.max(2, Math.round((2 * W) / 3.2))) B.box(x - 0.09, x + 0.09, 0.5, top, q - 0.2, q + 0.45, v == 1 ? TEAL : 0xc9d0d0, PNT, 23);
        lod(0);
        B.box(-W - 0.5, W + 0.5, top, top + 0.7, q - 0.4, q + 0.6, WHT, PNT);
        B.box(-W - 0.5, W + 0.5, top - 0.12, top, q + 0.3, q + 0.5, TEAL, NEO, 9);
      }
      side(0);
      B.box(-a, a, top, top + 0.3, -b, b, 0x9aa1a4, ROOF, 4);
      for (let x = -a + 4; x < a - 3; x += 5.4) B.quad(x - 2.2, top + 0.6, b * 0.6, x + 2.2, top + 0.6, b * 0.6, x + 2.2, top + 2.1, -b * 0.5, x - 2.2, top + 2.1, -b * 0.5, 0x24405a, GLS);
      B.box(-3.4, 3.4, 3.5, 3.8, b, b + 3.4, WHT, PNT);
      rect(-2.2, 2.2, 0.5, 3.4, b + 0.06, 0xffe6bd, WIN);
      for (const u of [-3.1, 3.1]) B.box(u - 0.12, u + 0.12, 0, 3.5, b + 3, b + 3.24, 0xc9d0d0, PNT);
      // название на крыше, лицом к дороге
      if (v != 2) {
        for (let u = -6; u <= 6; u += 3) B.bar(u, top + 0.6, b - 1.6, u, top + 2.4, b - 0.7, 0.14, 0x5a6167, MET);
        B.box(-6.9, 6.9, top + 0.75, top + 2.65, b - 0.7, b - 0.56, 0x0d2a30, PNT);
        ad(M4(e.x, e.y, e.z, e.ry), 13.4, 1.68, 2, 0, top + 1.7, b - 0.54);
      }
    } else if (e.t == 'dome') {
      const r = e.o.h.r;
      at(e.x, e.y, e.z, e.ry);
      B.cyl(0, 0, -e.deep, 0.9, r + 0.4, r + 0.3, 24, 0xb9b6ad, CON);
      const Q = [0, 0.38, 0.76, 1.12, 1.45, 1.5708];
      for (let j = 0; j < 5; j++) B.cyl(0, 0, 0.9 + Math.sin(Q[j]) * r * 0.92, 0.9 + Math.sin(Q[j + 1]) * r * 0.92, Math.cos(Q[j]) * r, Math.max(0.02, Math.cos(Q[j + 1]) * r), 24, j % 2 ? 0x86b4b4 : 0x9cc4c0, GLS, 0);
      lod(1);
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 4; j++) {
          const p = (q, a) => [Math.cos(a) * Math.cos(q) * (r + 0.05), 0.9 + Math.sin(q) * r * 0.92, Math.sin(a) * Math.cos(q) * (r + 0.05)],
            a0 = ((i + j * 0.5) / 12) * TAU,
            a1 = ((i + j * 0.5 + 0.5) / 12) * TAU,
            a2 = ((i + j * 0.5 - 0.5) / 12) * TAU;
          B.bar(...p(Q[j], a0), ...p(Q[j + 1], a1), 0.14, WHT, PNT);
          B.bar(...p(Q[j], a0), ...p(Q[j + 1], a2), 0.14, WHT, PNT);
        }
      lod(0);
      B.cyl(0, 0, 0.9, 1.15, r + 0.2, r + 0.2, 24, TEAL, NEO, 0);
    }
  }
  // ---------- арка заезда: две фермы за оградой, полотно лицом к едущим
  for (const s of X.arch) {
    const f = frame(trk, s, {}),
      ry = Math.atan2(-f.tx, -f.tz),
      xl = -(f.wl + 2.4),
      xr = f.wr + 2.4,
      y = 7.2,
      m = M4(f.x, f.y, f.z, ry);
    at(f.x, f.y, f.z, ry);
    for (const x of [xl, xr]) {
      const wx = f.x + Math.cos(ry) * x,
        wz = f.z - Math.sin(ry) * x,
        g = Math.min(0, hAt(wx, wz) - f.y) - 1;
      B.box(x - 1.1, x + 1.1, g, 0.5, -1.1, 1.1, 0xb9b6ad, CON);
      for (const a of [-0.6, 0.6]) for (const b of [-0.6, 0.6]) B.box(x + a - 0.11, x + a + 0.11, 0.5, y + 3, b - 0.11, b + 0.11, WHT, PNT);
      for (let q = 0.6; q < y + 2; q += 1.3) for (const b of [-0.6, 0.6]) B.bar(x - 0.6, q, b, x + 0.6, q + 1.2, b, 0.09, 0xb9c0c4, MET);
      B.box(x - 0.16, x + 0.16, y + 3, y + 5.6, -0.16, 0.16, WHT, PNT);
      B.quad(x + 0.16, y + 4, 0, x + 2.3, y + 4.2, 0, x + 2.3, y + 5.3, 0, x + 0.16, y + 5.5, 0, 0xd8481e, CLO);
      B.quad(x + 2.3, y + 4.2, 0, x + 0.16, y + 4, 0, x + 0.16, y + 5.5, 0, x + 2.3, y + 5.3, 0, 0xd8481e, CLO);
      solid.push({ k: 'col', m: M4(wx, f.y, wz, ry), a: 0.75, b: 0.75, h: 9 });
    }
    for (const q of [y, y + 2.8]) B.box(xl, xr, q, q + 0.24, -0.72, 0.72, WHT, PNT);
    B.box(xl + 0.6, xr - 0.6, y + 0.24, y + 2.8, -0.3, 0.3, 0x0d1f24, PNT);
    B.box(xl, xr, y - 0.07, y, -0.2, 0.2, TEAL, NEO);
    ad(m, 20, 2.5, 0, (xl + xr) / 2, y + 1.52, 0.34);
  }
  // ---------- галерея транспортёра над дорогой: наклонный короб на опорах, лента, огни
  for (const s of X.belt) {
    const f = frame(trk, s, {}),
      ry = Math.atan2(-f.tx, -f.tz),
      xl = -(f.wl + 3),
      xr = f.wr + 3,
      m = M4(f.x, f.y, f.z, ry),
      h = x => 8.4 + (x - xl) * 0.055;
    at(f.x, f.y, f.z, ry);
    for (const x of [xl - 23, xl, xr, xr + 23]) {
      const wx = f.x + Math.cos(ry) * x,
        wz = f.z - Math.sin(ry) * x,
        g = Math.min(0, hAt(wx, wz) - f.y) - 1;
      for (const e of [-1, 1]) B.bar(x, g, e * 2.1, x, h(x), e * 1.1, 0.42, 0xd8a020, PNT);
      for (const u of [0.3, 0.62]) B.bar(x, h(x) * u, -2.1 + 1 * u, x, h(x) * u, 2.1 - 1 * u, 0.24, 0xd8a020, PNT);
      solid.push({ k: 'col', m: M4(wx, f.y, wz, ry), a: 0.5, b: 2.2, h: 8 });
    }
    const a = xl - 30,
      b = xr + 30,
      Q = (y0, y1, z, c, kd) => {
        const d = z > 0 ? 1 : -1;
        B.quad(d > 0 ? a : b, h(d > 0 ? a : b) + y0, z, d > 0 ? b : a, h(d > 0 ? b : a) + y0, z, d > 0 ? b : a, h(d > 0 ? b : a) + y1, z, d > 0 ? a : b, h(d > 0 ? a : b) + y1, z, c, kd);
      };
    for (const e of [-1, 1]) {
      Q(0, 1.1, e * 1.4, WHT, PNT);
      Q(1.1, 2.2, e * 1.36, 0x7fa6b0, GLS);
      Q(2.2, 3.1, e * 1.4, WHT, PNT);
      Q(0.02, 0.2, e * 1.44, TEAL, NEO);
    }
    B.quad(a, h(a) + 3.1, 1.6, b, h(b) + 3.1, 1.6, b, h(b) + 3.1, -1.6, a, h(a) + 3.1, -1.6, 0x9aa1a4, ROOF);
    B.quad(a, h(a), -1.4, b, h(b), -1.4, b, h(b), 1.4, a, h(a), 1.4, 0x9aa1a4, MET);
    for (const x of [a, b]) B.box(x - 1.6, x + 1.6, h(x) - 2.2, h(x) + 3.8, -1.9, 1.9, 0xd8a020, PNT);
    for (const e of [-1, 1]) {
      const M = m.clone().multiply(new T.Matrix4().makeRotationY(e > 0 ? 0 : Math.PI));
      ad(M, 13, 1.6, 1, (e * (xl + xr)) / 2, h((xl + xr) / 2) + 1.5, 1.52);
    }
  }
  // ---------- ангар-свод: рёбра, ворота, свет
  for (const e of PL.S) {
    if (e.t != 'hall') continue;
    const { w, r } = e.o.h,
      a = w / 2,
      n = 12,
      p = i => [Math.cos((i / n) * Math.PI) * r, Math.sin((i / n) * Math.PI) * r * 0.92 + 1.4];
    at(e.x, e.y, e.z, e.ry);
    B.box(-a, a, -e.deep, 1.4, -r - 0.2, r + 0.2, 0xb9b6ad, CON);
    for (let i = 0; i < n; i++) {
      const [z0, y0] = p(i),
        [z1, y1] = p(i + 1);
      B.quad(-a, y0, z0, a, y0, z0, a, y1, z1, -a, y1, z1, i > 3 && i < 8 && i % 2 ? 0xb8cdd0 : 0xdfe1de, PNT);
      B.quad(a, 1.4, 0, a, y1, z1, a, y0, z0, a, y0, z0, 0xcfd6d4, PNT);
      B.quad(-a, 1.4, 0, -a, y0, z0, -a, y1, z1, -a, y1, z1, 0xcfd6d4, PNT);
      lod(1);
      for (let x = -a + 3.5; x < a; x += 7) B.bar(x, y0 + 0.06, z0 * 1.006, x, y1 + 0.06, z1 * 1.006, 0.22, 0xb9c0c4, PNT);
      lod(0);
    }
    for (const d of [-1, 1]) {
      side(d > 0 ? 1 : 3);
      rect(-4, 4, 0.2, 6.2, a + 0.08, 0x5a6167, PNT);
      rect(-3.6, 3.6, 0.3, 5.8, a + 0.12, d > 0 ? 0xffe0b0 : 0x2f4c54, d > 0 ? WIN : PNT);
      B.box(-4.6, 4.6, 6.3, 6.6, a, a + 1.4, 0xd8a020, PNT);
    }
    side(0);
    B.box(-a + 3, a - 3, 1.7, 1.86, r + 0.2, r + 0.34, TEAL, NEO, 16);
    ad(M4(e.x, e.y, e.z, e.ry), 15, 1.9, 1, 0, 4.1, r * 0.98 + 0.12);
  }
  // ---------- судейская вышка: лестница, стеклянная кабина, часы
  for (const e of PL.S) {
    if (e.t != 'judge') continue;
    at(e.x, e.y, e.z, e.ry);
    for (const x of [-2.4, 2.4]) for (const z of [-1.7, 1.7]) (B.box(x - 0.13, x + 0.13, -e.deep, 5, z - 0.13, z + 0.13, WHT, PNT), B.bar(x, 0.4, z, x, 4.8, -z, 0.1, 0xb9c0c4, MET));
    for (const z of [-1.7, 1.7]) (B.bar(-2.4, 0.4, z, 2.4, 4.8, z, 0.1, 0xb9c0c4, MET), B.bar(2.4, 0.4, z, -2.4, 4.8, z, 0.1, 0xb9c0c4, MET));
    B.box(-4.2, 4.2, 5, 5.25, -2.6, 3, 0xb9c0c4, MET);
    B.box(-3.2, 3.2, 5.25, 6.1, -2.1, 2.1, WHT, PNT);
    for (let i = 0; i < 4; i++) {
      const W = i % 2 ? 2.1 : 3.2,
        q = i % 2 ? 3.2 : 2.1;
      side(i);
      rect(-W + 0.1, W - 0.1, 6.1, 7.5, q - 0.08, i ? 0x7fa6b0 : 0xffe6bd, i ? GLS : WIN);
    }
    side(0);
    B.box(-3.6, 3.6, 7.5, 7.75, -2.5, 2.6, 0xd8481e, PNT);
    for (const z of [2.95]) (B.quad(-4.2, 5.25, z, 4.2, 5.25, z, 4.2, 6.2, z, -4.2, 6.2, z, 0xb9c0c4, HOR), B.quad(4.2, 5.25, z, -4.2, 5.25, z, -4.2, 6.2, z, 4.2, 6.2, z, 0xb9c0c4, HOR));
    for (let q = 0; q < 9; q++) B.box(-5.6 + q * 0.2, -4.8 + q * 0.2, 0.5 + q * 0.55, 0.58 + q * 0.55, -0.6, 0.6, 0xb9c0c4, MET);
    B.bar(-5.6, 0, 0.6, -3.8, 5.2, 0.6, 0.12, 0x5a6167, MET);
    B.bar(-5.6, 0, -0.6, -3.8, 5.2, -0.6, 0.12, 0x5a6167, MET);
    B.box(-3.2, 3.2, 7.75, 8.75, 1.5, 1.7, 0xd8481e, PNT);
    ad(M4(e.x, e.y, e.z, e.ry), 6.4, 0.8, 3, 0, 8.25, 1.72);
    B.box(2.6, 2.75, 7.75, 11, -1.6, -1.45, 0xb9c0c4, MET);
    B.box(2.52, 2.83, 11, 11.3, -1.68, -1.37, 0xff2a1a, NEO);
  }
  // ---------- насосная: будка, баки, трубы в рассол
  for (const e of PL.S) {
    if (e.t != 'pump') continue;
    at(e.x, e.y, e.z, e.ry);
    B.box(-7, 7, -e.deep, 0.4, -5, 5, 0xb9b6ad, CON);
    B.box(-6, -0.4, 0.4, 4.2, -3.6, 2.6, WHT, PNT);
    B.box(-6.3, -0.1, 4.2, 4.5, -3.9, 2.9, TEAL, PNT);
    rect(-5.2, -3.4, 1.4, 3.2, 2.64, 0xffe0b0, WIN);
    rect(-2.6, -1.3, 0.4, 3, 2.64, 0x5a6167, PNT);
    for (const z of [-2.4, 1.6]) (B.cyl(3.2, z, 0.4, 5.4, 1.7, 1.7, 18, 0xdfe1de, PNT, 0), B.cyl(3.2, z, 5.4, 6, 1.7, 0.4, 18, 0xb9c0c4, MET), B.cyl(3.2, z, 3.6, 3.9, 1.73, 1.73, 18, TEAL, PNT, 0));
    for (const x of [1, 5.4]) {
      B.bar(x, 0.9, 3, x, 0.9, -7, 0.36, 0x2f8f8a, PNT);
      B.bar(x, 0.9, -7, x, -1.6, -16, 0.36, 0x2f8f8a, PNT);
    }
    B.box(-3.4, -3.1, 4.5, 8.5, 0, 0.3, 0xb9c0c4, MET);
    B.box(-3.45, -3.05, 8.5, 8.9, -0.05, 0.35, 0xff2a1a, NEO);
  }
  // ---------- шатёр: четыре стойки, острый верх, прилавок и свет внутри
  [0xf2efe6, 0x27a89e].forEach((c, i) =>
    list(
      form(b => {
        const w = 4.2;
        for (const x of [-w, w]) for (const z of [-w, w]) b.box(x - 0.08, x + 0.08, -0.4, 2.9, z - 0.08, z + 0.08, 0xb9c0c4, MET);
        const P = [
            [w + 0.25, w + 0.25],
            [w + 0.25, -w - 0.25],
            [-w - 0.25, -w - 0.25],
            [-w - 0.25, w + 0.25],
          ],
          I = P.map(([x, z]) => [x * 0.42, z * 0.42]);
        for (let q = 0; q < 4; q++) {
          const A = P[q],
            E = P[(q + 1) % 4],
            C = I[q],
            F = I[(q + 1) % 4];
          b.quad(A[0], 2.8, A[1], E[0], 2.8, E[1], F[0], 3.9, F[1], C[0], 3.9, C[1], c, CLO);
          b.quad(C[0], 3.9, C[1], F[0], 3.9, F[1], 0, 6, 0, 0, 6, 0, c, CLO);
          b.quad(A[0], 2.35, A[1], E[0], 2.35, E[1], E[0], 2.8, E[1], A[0], 2.8, A[1], i ? 0xf2efe6 : 0xd8481e, CLO);
          b.quad(E[0], 2.35, E[1], A[0], 2.35, A[1], A[0], 2.8, A[1], E[0], 2.8, E[1], i ? 0xf2efe6 : 0xd8481e, CLO);
          b.quad(E[0] * 0.98, 2.79, E[1] * 0.98, A[0] * 0.98, 2.79, A[1] * 0.98, C[0], 3.88, C[1], F[0], 3.88, F[1], 0xffe6c0, CLO);
        }
        b.box(-3.6, 3.6, 0, 1.05, 2.6, 3.3, 0xb08a5a, WOOD);
        b.box(-3.7, 3.7, 1.05, 1.12, 2.5, 3.45, 0xf2efe6, PNT);
        b.box(-3.9, 3.9, -0.1, 2.5, -4.15, -4.05, i ? 0x1f7f78 : 0xe6e2d6, CLO);
        for (const x of [-2.2, 0.2, 2.4]) b.box(x - 0.45, x + 0.45, 0, 0.9, -2.4, -1.5, x > 1 ? 0xd8481e : 0x2a5d8a, PNT);
        b.box(-0.5, 0.5, 2.9, 3, -0.5, 0.5, 0xffe0b0, LMP);
        b.quad(0, 5.9, 0, 1, 6.3, 0, 0, 6.7, 0, 0, 6.7, 0, 0xd8481e, CLO);
        b.quad(0, 6.7, 0, 0, 6.7, 0, 1, 6.3, 0, 0, 5.9, 0, 0xd8481e, CLO);
      }),
      X.tent[i].map(q => M4(...q)),
      null,
      900,
    ),
  );
  // парус-флаг
  list(
    form(b => {
      b.cyl(0, 0, -0.4, 4.9, 0.045, 0.03, 6, 0xb9c0c4, MET, 0);
      const E = [0.05, 0.62, 0.86, 0.92, 0.86, 0.55, 0.06];
      for (let i = 0; i < 6; i++) {
        const y0 = 1 + i * 0.66,
          y1 = y0 + 0.66,
          c = [0xd8481e, 0xf2efe6, 0x27a89e][(i >> 1) % 3];
        b.quad(0, y0, 0.01, E[i], y0, 0.01, E[i + 1], y1, 0.01, 0, y1, 0.01, c, CLO);
        b.quad(E[i], y0, -0.01, 0, y0, -0.01, 0, y1, -0.01, E[i + 1], y1, -0.01, c, CLO);
      }
      b.box(-0.35, 0.35, -0.1, 0.12, -0.35, 0.35, 0x5a6167, CON);
    }),
    X.flag.map(q => M4(...q)),
    null,
    500,
  );
  // ---------- болид для соли: сигара с килем на низком прицепе
  const tube = (b, P, c, kd, sx = 1) => {
    for (let j = 0; j < P.length - 1; j++)
      for (let i = 0; i < 12; i++) {
        const v = (q, e) => [Math.cos((e / 12) * TAU) * P[q][1] * sx, P[q][2] + Math.sin((e / 12) * TAU) * P[q][1] * 0.8, P[q][0]];
        b.quad(...v(j, i), ...v(j + 1, i), ...v(j + 1, i + 1), ...v(j, i + 1), c, kd);
      }
  };
  [0xd8481e, 0x1f6fb0, 0xf2efe6, 0xe0a81c].forEach((c, i) =>
    list(
      form(b => {
        tube(b, [[-4.4, 0.05, 1.45], [-3.4, 0.42, 1.4], [-1.6, 0.62, 1.38], [0.8, 0.62, 1.36], [2.6, 0.5, 1.3], [4, 0.26, 1.22], [4.8, 0.03, 1.16]], c, PNT);
        tube(b, [[-1.2, 0.05, 1.86], [-0.5, 0.3, 1.86], [0.4, 0.3, 1.84], [1.2, 0.04, 1.76]], 0x1c2428, GLS, 0.9);
        b.box(-0.05, 0.05, 1.6, 2.7, -4.3, -3.2, c, PNT);
        b.box(-0.64, 0.64, 1.3, 1.5, -1.5, 0.9, 0xf2efe6, PNT, 3);
        for (const z of [-2.6, 2.4]) for (const e of [-0.52, 0.52]) (b.box(e - 0.1, e + 0.1, 0.78, 1.3, z - 0.2, z + 0.2, 0x17191b, MAT), b.box(e - 0.09, e + 0.09, 0.86, 1.22, z - 0.27, z + 0.27, 0x17191b, MAT));
        // прицеп
        b.box(-1.15, 1.15, 0.6, 0.78, -4.4, 4.2, 0x5a6167, MET);
        b.box(-0.1, 0.1, 0.55, 0.7, 4.2, 6, 0x5a6167, MET);
        for (const z of [-1.7, -0.7]) for (const e of [-1.2, 1.2]) (b.box(e - 0.12, e + 0.12, 0, 0.62, z - 0.25, z + 0.25, 0x17191b, MAT), b.box(e - 0.11, e + 0.11, 0.1, 0.53, z - 0.34, z + 0.34, 0x17191b, MAT));
        for (const e of [-1, 1]) b.box(e - 0.12, e + 0.12, 0.6, 0.74, -4.46, -4.4, 0xff2a1a, NEO, 32);
        b.box(-0.12, 0.12, -0.1, 0.55, 5.6, 5.8, 0x5a6167, MET);
      }),
      X.jet[i].map(q => M4(...q)),
      null,
      600,
    ),
  );
  // дом на колёсах
  [0xf2efe6, 0xd6cdb8, 0xbfd2d2].forEach((c, i) => {
    const s = [0xd8481e, 0x27a89e, 0x1f4f6a][i];
    list(
      form(b => {
        b.box(-1.2, 1.2, 0.6, 3.2, -3.9, 2.4, c, PNT);
        b.box(-1.15, 1.15, 1.9, 3.1, 2.4, 3.6, c, PNT);
        b.box(-1.05, 1.05, 0.6, 1.5, 2.4, 4.3, c, PNT);
        b.quad(-1.02, 1.5, 4.2, 1.02, 1.5, 4.2, 1.02, 2.1, 3.62, -1.02, 2.1, 3.62, 0x12181b, GLS);
        b.box(-1.22, 1.22, 1.3, 1.62, -3.92, 2.42, s, PNT);
        for (const z of [-2.7, -0.6]) b.box(-1.23, 1.23, 1.9, 2.6, z - 0.5, z + 0.5, 0x1c2a30, GLS, 3);
        b.box(1.2, 1.24, 0.75, 2.6, 0.7, 1.5, 0xb9c0c4, PNT, 1);
        b.quad(1.22, 2.7, 1.9, 1.22, 2.7, -3, 3.4, 2.35, -3, 3.4, 2.35, 1.9, s, CLO);
        b.quad(1.22, 2.68, -3, 1.22, 2.68, 1.9, 3.4, 2.33, 1.9, 3.4, 2.33, -3, 0xe6dcc8, CLO);
        for (const z of [-2.9, 1.8]) b.box(3.3, 3.36, 0, 2.35, z - 0.03, z + 0.03, 0xb9c0c4, MET);
        b.box(-0.5, 0.5, 3.2, 3.45, -1.6, -0.8, 0xb9c0c4, PNT);
        for (const z of [-2.4, 3.3]) for (const e of [-1.02, 1.02]) (b.box(e - 0.15, e + 0.15, 0, 0.74, z - 0.28, z + 0.28, 0x17191b, MAT), b.box(e - 0.14, e + 0.14, 0.12, 0.62, z - 0.38, z + 0.38, 0x17191b, MAT));
        for (const e of [-0.8, 0.8]) (b.box(e - 0.2, e + 0.2, 0.95, 1.2, 4.3, 4.33, 0xfff2d8, LMP, 16), b.box(e - 0.12, e + 0.12, 0.9, 1.25, -3.94, -3.9, 0xff2a1a, NEO, 32));
      }),
      X.van[i].map(q => M4(...q)),
      null,
      600,
    );
  });
  // погрузчик на соляных горах
  list(
    form(b => {
      const c = 0xe0a01c;
      b.box(-1.2, 1.2, 1, 2.2, -3, 0.2, c, PNT);
      b.box(-0.85, 0.85, 2.2, 3.7, -1.5, 0, 0x1c2428, GLS);
      b.box(-0.95, 0.95, 3.7, 3.85, -1.6, 0.1, c, PNT);
      b.box(-0.9, 0.9, 0.9, 1.6, 0.2, 2.4, c, PNT);
      for (const e of [-0.8, 0.8]) b.bar(e, 1.7, 0.6, e, 0.8, 3.6, 0.24, c, PNT);
      b.box(-1.5, 1.5, 0.15, 0.3, 3.4, 4.7, 0x5a6167, MET);
      b.box(-1.5, 1.5, 0.15, 1.3, 3.3, 3.5, 0x5a6167, MET);
      b.quad(-1.4, 0.3, 4.6, 1.4, 0.3, 4.6, 1.4, 1.15, 3.5, -1.4, 1.15, 3.5, 0xdedcd6, CON);
      for (const z of [-2.1, 1.5]) for (const e of [-1.25, 1.25]) (b.box(e - 0.3, e + 0.3, 0, 1.4, z - 0.42, z + 0.42, 0x17191b, MAT), b.box(e - 0.28, e + 0.28, 0.24, 1.16, z - 0.7, z + 0.7, 0x17191b, MAT));
      b.box(-0.12, 0.12, 3.85, 4.1, -0.9, -0.66, 0xffa02e, NEO);
    }),
    X.load.map(q => M4(...q)),
    null,
    600,
  );
  // ---------- вода и соль: сваи, птицы, глыбы, вехи
  const sc = q => M4(q[0], q[1], q[2], q[3]).scale(new T.Vector3(q[4], q[4], q[4]));
  list(
    form(b => {
      b.cyl(0, 0, 0, 2.7, 0.15, 0.12, 7, 0x6e6152, WOOD);
      b.cyl(0, 0, 1.05, 1.42, 0.2, 0.17, 7, 0xd9d6cc, CON, 0);
    }),
    X.pile.map(sc),
    null,
    420,
  );
  X.bird.forEach((Q, i) =>
    list(
      form(b => {
        const c = 0xe0808c,
          d = 0xc95f70;
        for (const e of [-0.07, 0.07]) b.box(e - 0.018, e + 0.018, -0.1, 0.72, -0.02, 0.02, d, MAT);
        tube(b, [[-0.42, 0.02, 0.86], [-0.2, 0.15, 0.84], [0.1, 0.19, 0.85], [0.3, 0.06, 0.93]], c, MAT, 0.85);
        const N = i ? [[0.28, 0.94], [0.44, 0.7], [0.5, 0.4], [0.56, 0.2]] : [[0.28, 0.94], [0.42, 1.16], [0.34, 1.42], [0.4, 1.58], [0.52, 1.54]];
        for (let q = 0; q < N.length - 1; q++) b.bar(0, N[q][1], N[q][0], 0, N[q + 1][1], N[q + 1][0], 0.055, c, MAT);
        const [z, y] = N[N.length - 1];
        b.bar(0, y, z, 0, y - 0.11, z + 0.1, 0.05, 0x1c1c1a, MAT);
      }),
      Q.map(sc),
      null,
      260,
    ),
  );
  for (let v = 0; v < 3; v++)
    list(
      form(b => {
        const n = 7,
          J = (j, i) => {
            const a = (i / n) * TAU,
              w = [1, 0.82, 0.4][j] * (0.72 + (((i % n) * 37 + v * 11 + j * 5) % 10) / 22);
            return [Math.cos(a) * w, [-0.3, 0.42, 0.78][j] * (0.85 + (((i % n) * 13 + v * 7) % 7) / 16) * [1, 0.75, 1.15][v], Math.sin(a) * w * [1, 0.7, 1.2][v]];
          };
        for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) b.quad(...J(j, i + 1), ...J(j, i), ...J(j + 1, i), ...J(j + 1, i + 1), [0xd6d3cb, 0xdedbd4, 0xcfcbc2][(i + j) % 3], CON);
        for (let i = 0; i < n; i++) b.quad(...J(2, i + 1), ...J(2, i), 0, 0.85, 0, 0, 0.85, 0, 0xe0ded8, CON);
      }),
      X.rock[v].map(sc),
      null,
      420,
    );
  list(
    form(b => {
      b.quad(-0.45, -0.2, 0.26, 0.45, -0.2, 0.26, 0, 1.5, 0, 0, 1.5, 0, 0xd8481e, CLO);
      b.quad(0.45, -0.2, 0.26, 0, -0.2, -0.5, 0, 1.5, 0, 0, 1.5, 0, 0xc23a18, CLO);
      b.quad(0, -0.2, -0.5, -0.45, -0.2, 0.26, 0, 1.5, 0, 0, 1.5, 0, 0xb83616, CLO);
      b.box(-0.05, 0.05, 1.48, 1.66, -0.05, 0.05, 0xffb23e, NEO);
    }),
    X.mark.map(q => M4(...q)),
    null,
    700,
  );
  // ---------- фонарь у дороги: белая дуга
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
      b.cyl(0, 0, -1.6, 0.5, 0.2, 0.17, 10, 0xb9b6ad, CON);
      b.cyl(0, 0, 0.5, 8.2, 0.1, 0.08, 8, WHT, PNT, 0);
      b.bar(0, 8.15, 0, 0, 9.1, 1.4, 0.1, WHT, PNT);
      b.bar(0, 9.1, 1.4, 0, 9.4, 3.3, 0.1, WHT, PNT);
      b.box(-0.18, 0.18, 9.32, 9.46, 2.1, 3.4, WHT, PNT, 55);
      b.box(-0.14, 0.14, 9.26, 9.33, 2.15, 3.35, 0xffe0b0, LMP, 63);
    }),
    LM,
    'lamp',
    900,
  );
  for (const g of ads) add(new T.Mesh(g, sm), 0, 0);
  return () => {
    turn(U.time.value);
    sm.emissiveIntensity = 0.04 + 0.6 * U.night.value;
  };
}
