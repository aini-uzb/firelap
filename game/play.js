// Улица живая: поток машин, ломающиеся предметы, бонусы, заслоны
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { man } from './man.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { U, fx, LOW, RICH } from './gfx.js';
import { props, bitMat } from './bits.js';
import { RH, walk } from './grid.js';
import { HALF, frame, groundY, clamp, rng, locate } from './sim.js';
import { Hull, Flat, Roll, meet, overlap, contact } from './civphys.js';
import { Civ, wound, EMPTY, PT } from './civ.js';
const V3 = (x, y, z) => new T.Vector3(x, y, z),
  Y = V3(0, 1, 0),
  M = new T.Matrix4(),
  q = new T.Quaternion(),
  p = V3(),
  s1 = V3(1, 1, 1),
  C = new T.Color(),
  F = {},
  M4b = new T.Matrix4(),
  M4c = new T.Matrix4(),
  FR = new T.Frustum(),
  ball = new T.Sphere(),
  EU = new T.Euler(),
  MW = new T.Matrix4(),
  put_ = (CV, c, M, d) => CV.put(c.k, M, c.col, d, c.ph || 0, c.wr ? 0 : c.bk || 0, (c.dm?.b || 0) + (c.tax ? 2 ** PT.sign : 0) + (c.still || c.from ? EMPTY : 0), (c.pl ??= (Math.random() * 31) | 0), c.dm?.D);
// обычные машины: половина ширины и длины, вес (седан это 1), высота
export const KD = {
  S: { hw: 0.92, hl: 2.42, m: 1, h: 1.44 }, // седан
  R: { hw: 0.92, hl: 2.19, m: 0.9, h: 1.5 }, // хэтчбек
  M: { hw: 0.94, hl: 2.47, m: 1.1, h: 1.47 }, // универсал
  T: { hw: 0.94, hl: 2.22, m: 1.35, h: 1.7 }, // внедорожник
  P: { hw: 0.98, hl: 2.68, m: 1.5, h: 1.86 }, // пикап
  V: { hw: 1.0, hl: 2.96, m: 1.9, h: 2.58 }, // фургон
  K: { hw: 0.95, hl: 2.95, m: 1.5, h: 1.43 }, // лимузин
  B: { hw: 1.25, hl: 5.95, m: 6, h: 2.95 }, // автобус
};
const kind = u => (u < 0.25 ? 'S' : u < 0.42 ? 'R' : u < 0.57 ? 'M' : u < 0.73 ? 'T' : u < 0.83 ? 'P' : u < 0.93 ? 'V' : 'K');
// случайное число от 0 до 1, которое у всех в комнате одно и то же: зависит только от номеров
const mix_ = (a, b) => {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
  h ^= h >>> 13;
  return ((Math.imul(h, 0x27d4eb2f) ^ (h >>> 16)) >>> 0) / 4294967296;
};
const COL = [0xaab2b8, 0xe9e8e4, 0x121417, 0x8f1219, 0x17386f, 0x1c4a38, 0xb9ab8c, 0x9a4a1c, 0x39424d, 0x5b6670, 0x2f6f8c, 0x4f1a2c];
const q2 = new T.Quaternion(),
  Zx = new T.Vector3(0, 0, 1);
let atl;
// одна картинка на все призы: этикетка баллона, манометр, монета, крышка ремонтного кейса, образцы металлов
function atlas_() {
  if (atl) return atl;
  const F = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif',
    mk = v => {
      const cs = [0, 1, 2].map(() => {
          const c = document.createElement('canvas');
          c.width = c.height = 1024;
          return c;
        }),
        [x, m, e] = cs.map(c => c.getContext('2d')),
        mr = (r, k) => `rgb(0,${(r * 255) | 0},${(k * 255) | 0})`,
        R = (X, Y, w, h, c, r, k) => {
          x.fillStyle = c;
          x.fillRect(X, Y, w, h);
          if (r != null) {
            m.fillStyle = mr(r, k);
            m.fillRect(X, Y, w, h);
          }
        };
      e.fillStyle = '#000';
      e.fillRect(0, 0, 1024, 1024);
      const P = v ? ['#4a14a0', '#8a3df0', '#b98cff'] : ['#0b3f9e', '#1f7bea', '#7fd4ff'];
      const g = x.createLinearGradient(0, 0, 0, 466);
      g.addColorStop(0, P[1]);
      g.addColorStop(0.5, P[0]);
      g.addColorStop(1, P[1]);
      R(0, 0, 1024, 466, g, 0.26, 0.62);
      for (let i = 0; i < 2; i++) {
        const o = i * 512;
        x.save();
        x.beginPath();
        x.rect(o, 0, 512, 466);
        x.clip();
        x.save();
        x.transform(1, 0, -0.22, 1, 0, 0);
        R(o + 110, 108, 372, 196, '#f3f1ea');
        x.fillStyle = P[1];
        x.fillRect(o + 110, 312, 372, 12);
        x.fillStyle = '#0c0d10';
        x.fillRect(o + 110, 332, 372, 46);
        x.restore();
        m.fillStyle = mr(0.42, 0);
        m.fillRect(o + 60, 108, 400, 270);
        x.textAlign = 'left';
        x.textBaseline = 'alphabetic';
        x.fillStyle = '#0c0d10';
        x.font = 'italic 800 150px ' + F;
        x.fillText('NITRO', o + 84, 240, 310);
        x.font = 'italic 700 38px ' + F;
        x.fillStyle = P[0];
        x.fillText(v ? 'DOUBLE CHARGE' : 'NITROUS OXIDE N₂O', o + 76, 288, 300);
        x.fillStyle = '#f3f1ea';
        x.font = '700 30px ' + F;
        x.fillText('60 bar   4.5 kg   lot 95', o + 56, 366, 320);
        x.save();
        x.translate(o + 72, 66);
        x.rotate(Math.PI / 4);
        x.fillStyle = '#f2c21a';
        x.fillRect(-26, -26, 52, 52);
        x.strokeStyle = '#111';
        x.lineWidth = 4;
        x.strokeRect(-21, -21, 42, 42);
        x.restore();
        x.fillStyle = '#111';
        x.font = '800 40px ' + F;
        x.textAlign = 'center';
        x.fillText('!', o + 72, 80);
        x.fillStyle = '#fff';
        x.textAlign = 'left';
        x.font = '700 26px ' + F;
        x.fillText('Keep away from fire. Racing use only', o + 114, 74, 300);
        // смотровое стекло со светящейся жидкостью
        const X = o + 446,
          Y = 56,
          H = 350;
        R(X - 8, Y - 8, 50, H + 16, '#b9bcc1', 0.18, 1);
        R(X, Y, 34, H, '#04070c', 0.05, 0);
        const q = e.createLinearGradient(0, Y, 0, Y + H);
        q.addColorStop(0, '#000');
        q.addColorStop(0.16, '#000');
        q.addColorStop(0.18, P[2]);
        q.addColorStop(0.3, P[1]);
        q.addColorStop(1, P[2]);
        e.fillStyle = q;
        e.fillRect(X + 4, Y, 26, H);
        e.fillStyle = '#fff';
        for (let j = 0; j < 16; j++) {
          e.beginPath();
          e.arc(X + 8 + ((j * 37) % 18), Y + 80 + ((j * 83) % 260), 1.5 + (j % 3), 0, 7);
          e.fill();
        }
        x.fillStyle = '#e9e9e9';
        for (let j = 0; j < 8; j++) x.fillRect(X - 22, Y + 20 + j * 44, j % 2 ? 8 : 14, 3);
        x.restore();
        for (let k = -1; k < 24; k++) {
          x.fillStyle = k % 2 ? '#f2c21a' : '#111';
          x.beginPath();
          const a = o + k * 24;
          x.moveTo(a, 466);
          x.lineTo(a + 24, 466);
          x.lineTo(a + 44, 428);
          x.lineTo(a + 20, 428);
          x.fill();
        }
      }
      m.fillStyle = mr(0.45, 0);
      m.fillRect(0, 428, 1024, 38);
      x.globalAlpha = 0.16;
      for (let i = 0; i < 70; i++) {
        x.strokeStyle = i % 2 ? '#fff' : '#000';
        x.lineWidth = 1 + (i % 2);
        x.beginPath();
        const a = (i * 211) % 1024,
          b = (i * 97) % 460;
        x.moveTo(a, b);
        x.lineTo(a + 10 + (i % 23), b - 6 + (i % 13));
        x.stroke();
      }
      x.globalAlpha = 1;
      // манометр
      x.save();
      x.translate(128, 608);
      R(-128, -128, 256, 256, '#f5f4ee', 0.3, 0);
      m.save();
      m.translate(128, 608);
      m.fillStyle = mr(0.12, 0);
      m.fillRect(-128, -128, 256, 256);
      m.restore();
      x.lineWidth = 16;
      for (const [a, b, c] of [
        [2.36, 5.2, '#2a7de1'],
        [5.2, 6.4, '#f2b01a'],
        [6.4, 7.07, '#e0261c'],
      ]) {
        x.strokeStyle = c;
        x.beginPath();
        x.arc(0, 0, 104, a, b);
        x.stroke();
      }
      x.fillStyle = '#111';
      for (let i = 0; i <= 20; i++) {
        x.save();
        x.rotate(2.36 + i * 0.2355);
        x.fillRect(i % 5 ? 82 : 72, -2, i % 5 ? 12 : 22, 4);
        x.restore();
      }
      x.font = '800 34px ' + F;
      x.textAlign = 'center';
      x.fillText('bar', 0, 66);
      x.font = '700 26px ' + F;
      [0, 20, 40, 60, 80].forEach((n, i) => {
        const a = 2.36 + i * 1.1775;
        x.fillText(n, Math.cos(a) * 56, Math.sin(a) * 56 + 9);
      });
      x.save();
      x.rotate(5.75);
      x.fillStyle = '#d11a12';
      x.beginPath();
      x.moveTo(-22, -6);
      x.lineTo(92, -1.5);
      x.lineTo(92, 1.5);
      x.lineTo(-22, 6);
      x.fill();
      x.restore();
      x.fillStyle = '#222';
      x.beginPath();
      x.arc(0, 0, 12, 0, 7);
      x.fill();
      x.restore();
      // монета
      x.save();
      x.translate(388, 608);
      R(-128, -128, 256, 256, '#d99a1c');
      m.fillStyle = mr(0.24, 1);
      m.fillRect(260, 480, 256, 256);
      const cg = x.createRadialGradient(-30, -40, 10, 0, 0, 130);
      cg.addColorStop(0, '#ffd873');
      cg.addColorStop(0.6, '#e0a024');
      cg.addColorStop(1, '#a86c0c');
      x.fillStyle = cg;
      x.fillRect(-128, -128, 256, 256);
      for (let i = 0; i < 60; i++) {
        x.save();
        x.rotate(i * 0.10472);
        x.fillStyle = i % 2 ? '#8a5608' : '#ffe08a';
        x.beginPath();
        x.arc(112, 0, 3.5, 0, 7);
        x.fill();
        x.restore();
      }
      x.font = '800 190px ' + F;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#7a4a05';
      x.fillText('F', 5, 13); // монета FIRELAP
      x.fillStyle = '#fff0b4';
      x.fillText('F', -3, 5);
      x.fillStyle = '#e8ae33';
      x.fillText('F', 0, 8);
      x.restore();
      e.fillStyle = '#2a1a02';
      e.fillRect(260, 480, 256, 256);
      // крышка кейса: ключ и надпись
      R(530, 480, 480, 320, '#0f8a45', 0.34, 0.1);
      x.strokeStyle = '#eafff2';
      x.lineWidth = 8;
      x.beginPath();
      x.roundRect(546, 496, 448, 288, 26);
      x.stroke();
      x.save();
      x.translate(640, 628);
      x.rotate(-0.78);
      x.fillStyle = '#f4fff8';
      x.fillRect(-74, -15, 148, 30);
      for (const s of [-1, 1]) {
        x.beginPath();
        x.arc(s * 78, 0, 36, 0, 7);
        x.fill();
      }
      x.fillStyle = '#0f8a45';
      x.fillRect(82, -14, 40, 28);
      x.beginPath();
      x.arc(-78, 0, 16, 0, 7);
      x.fill();
      x.restore();
      x.fillStyle = '#f4fff8';
      x.textAlign = 'left';
      x.textBaseline = 'alphabetic';
      x.font = 'italic 800 84px ' + F;
      x.fillText('REPAIR', 748, 640, 226);
      x.font = '700 34px ' + F;
      x.fillText('body and suspension', 750, 690, 220);
      e.fillStyle = '#04210f';
      e.fillRect(530, 480, 480, 320);
      [
        [P[1], 0.24, 0.65],
        ['#c79236', 0.22, 1],
        ['#d9dce0', 0.12, 1],
        ['#121417', 0.45, 0.2],
        ['#c21d14', 0.3, 0.1],
        ['#0f8a45', 0.32, 0.15],
        ['#e3a52a', 0.22, 1],
      ].forEach((q, i) => R(i * 64, 900, 64, 60, ...q));
      const t = cs.map((c, i) => {
        const t = new T.CanvasTexture(c);
        if (i != 1) t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = 8;
        return t;
      });
      return { c: t[0], m: t[1], e: t[2] };
    };
  return (atl = [mk(0), mk(1)]);
}
export class Play {
  constructor(scene, trk, W, civ, buf) {
    this.T = trk;
    this.W = W;
    this.cars = [];
    this.R = rng(77);
    this.on = true;
    this.O = { obs: 1, pk: 1, ped: 1 };
    this.max = 10;
    this.t = 0;
    this.blocks = [];
    this.CV = new Civ(scene, civ[0], buf);
    this.parked = (W.parked || []).map(e => {
      const k = kind(Math.min(0.94, this.R())),
        y = trk.free ? trk.gy(e.x, e.z) : 0;
      return {
        k,
        mx: new T.Matrix4().compose(V3(e.x, y, e.z), new T.Quaternion().setFromAxisAngle(Y, e.yaw || 0), s1),
        x: e.x,
        y,
        z: e.z,
        yaw: e.yaw || 0,
        c: COL[(this.R() * COL.length) | 0],
        pl: (this.R() * 31) | 0,
        ...KD[k],
      };
    });
    // маячки и шашечки
    const bar = new T.InstancedMesh(new T.BoxGeometry(0.5, 0.13, 0.2), new T.MeshBasicMaterial(), 24);
    bar.setColorAt(0, C.set(0));
    bar.frustumCulled = false;
    bar.count = 0;
    bar.layers.set(2);
    scene.add(bar);
    this.bar = bar;
    this.eP = new Flat();
    this.eR = new Flat();
    this.eT = new Roll();
    this.nr = [];
    this.wk = [];
    this.initProps(scene);
    this.initPick(scene);
    this.ev = [];
  }
  // ---------- предметы на тротуаре
  initProps(scene) {
    const col = (g, c) => {
        if (g.index) g = g.toNonIndexed();
        g.deleteAttribute('uv');
        const n = g.attributes.position.count,
          a = new Float32Array(n * 3);
        C.set(c);
        for (let i = 0; i < n; i++) C.toArray(a, i * 3);
        g.setAttribute('color', new T.BufferAttribute(a, 3));
        return g;
      },
      B = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z),
      cy = (a, b, h, n, x, y, z) => new T.CylinderGeometry(a, b, h, n).translate(x, y, z),
      mm = mergeGeometries;
    const legs = (w, d, h, c) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => col(B(0.04, h, 0.04, a * w, h / 2, b * d), c));
    const real = RICH && this.T.free; // настоящие поверхности есть только в городе
    const G = real ? props() : [
      mm([
        col(cy(0.3, 0.26, 0.95, 16, 0, 0.48, 0), 0x2c5a3a),
        col(cy(0.32, 0.32, 0.07, 16, 0, 0.98, 0), 0x1d2023),
        col(B(0.34, 0.1, 0.02, 0, 0.8, 0.29), 0x0c0d0e),
      ]),
      mm([
        col(cy(0.035, 0.19, 0.66, 16, 0, 0.36, 0), 0xd9480f),
        col(cy(0.085, 0.115, 0.12, 16, 0, 0.42, 0), 0xe9e6dc),
        col(B(0.42, 0.05, 0.42, 0, 0.025, 0), 0x1a1b1c),
      ]),
      mm([
        col(cy(0.42, 0.42, 0.04, 18, 0, 0.74, 0), 0xcfc9ba),
        col(cy(0.03, 0.03, 0.74, 8, 0, 0.37, 0), 0x2b2f33),
        col(cy(0.24, 0.26, 0.03, 14, 0, 0.02, 0), 0x2b2f33),
        col(cy(0.025, 0.025, 1.7, 8, 0, 1.55, 0), 0x2b2f33),
        col(new T.ConeGeometry(1.15, 0.42, 10).translate(0, 2.45, 0), 0xa8261f),
        ...[-0.75, 0.75].flatMap(x => [
          col(B(0.42, 0.04, 0.42, x, 0.44, 0), 0x7a5230),
          col(B(0.05, 0.46, 0.42, x * 1.27, 0.68, 0), 0x7a5230),
          ...legs(0.17, 0.17, 0.44, 0x2b2f33).map(g => g.translate(x, 0, 0)),
        ]),
      ]),
      mm([
        col(B(0.62, 0.52, 0.52, 0, 0.27, 0), 0x9a6a3a),
        col(B(0.56, 0.46, 0.5, 0.05, 0.76, 0.02), 0xb07c46),
        col(B(0.64, 0.05, 0.54, 0, 0.27, 0), 0x6e4a26),
      ]),
      mm([
        col(B(1.5, 0.34, 0.34, 0, 0.22, 0), 0xd23a12),
        col(B(1.44, 0.4, 0.22, 0, 0.56, 0), 0xe9e6dc),
        col(B(0.5, 0.41, 0.225, 0, 0.56, 0), 0xd23a12),
      ]),
      mm([
        col(B(0.56, 0.95, 0.46, 0, 0.66, 0), 0x1f5fa8),
        col(B(0.46, 0.42, 0.02, 0, 0.86, 0.235), 0xd8e4ea),
        col(B(0.07, 0.2, 0.4, -0.2, 0.1, 0), 0x1a1b1c),
        col(B(0.07, 0.2, 0.4, 0.2, 0.1, 0), 0x1a1b1c),
      ]),
      mm([
        col(cy(0.13, 0.15, 0.62, 14, 0, 0.31, 0), 0xb3261e),
        col(new T.SphereGeometry(0.14, 14, 8).translate(0, 0.62, 0), 0xb3261e),
        col(
          cy(0.07, 0.07, 0.44, 10, 0, 0, 0)
            .rotateZ(Math.PI / 2)
            .translate(0, 0.44, 0),
          0xd9a01c,
        ),
        col(cy(0.19, 0.19, 0.05, 14, 0, 0.03, 0), 0x8c1d17),
      ]),
      mm([
        col(B(0.62, 0.92, 0.04, 0, 0.62, 0.12), 0x1b1d20),
        col(B(0.54, 0.78, 0.045, 0, 0.64, 0.12), 0xe9e6dc),
        col(B(0.62, 0.92, 0.04, 0, 0.62, -0.12), 0x1b1d20),
      ]),
    ];
    this.PR = [
      [0.45, 0.4],
      [0.35, 0.15],
      [0.95, 0.5],
      [0.5, 0.3],
      [0.8, 0.45],
      [0.45, 0.6],
      [0.3, 1.2],
      [0.45, 0.35],
    ];
    const T_ = this.T,
      L = G.map(() => []);
    if (T_.free) this.freeProps(L);
    else if (T_.city) {
      for (let s = 8; s < T_.L - 8; s += 3.1) {
        if (T_.inTun(s) || this.R() < 0.3) continue;
        const f = frame(T_, s, F),
          i = f.i;
        if (T_.lift[i] > 0.3 && this.R() < 0.75) continue;
        for (const sd of [1, -1]) {
          if (this.R() < 0.45) continue;
          const w = sd > 0 ? f.wl : f.wr,
            cl = this.R();
          if (w < 11) continue;
          const run = this.R() < 0.55 ? [0, 3, 5, 7][(this.R() * 4) | 0] : 2;
          const t = T_.lift[i] > 0.3 ? 4 : cl < 0.1 ? 6 : cl < 0.2 ? 4 : cl < 0.3 ? 1 : run;
          const d = (HALF + 0.75 + this.R() * Math.max(0.1, w - HALF - 1.9)) * sd;
          L[t].push({
            s,
            d,
            x: f.x + f.tz * d,
            z: f.z - f.tx * d,
            y: groundY(f, d),
            a: Math.atan2(f.tx, f.tz) + (sd > 0 ? -1.57 : 1.57) + (this.R() - 0.5) * 0.5,
          });
        }
      }
      for (const m of this.W.cones || []) {
        p.setFromMatrixPosition(m);
        const l = locate(T_, p.x, p.z);
        L[1].push({ s: l.s, d: l.d, x: p.x, y: p.y, z: p.z, a: 0 });
      }
    }
    const mat = real ? bitMat() : fx(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), { key: 'std' });
    this.bk = new Map();
    this.pm = [];
    L.forEach((l, t) => {
      const o = new T.InstancedMesh(G[t], mat, Math.min(130, Math.max(1, l.length)));
      o.count = 0;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      o.layers.set(2);
      scene.add(o);
      this.pm.push(o);
      l.forEach((e, i) => {
        e.t = t;
        e.i = i;
        e.x0 = e.x;
        e.y0 = e.y;
        e.z0 = e.z;
        e.a0 = e.a;
        const b = this.key(e);
        (this.bk.get(b) || this.bk.set(b, []).get(b)).push(e);
        this.put(e);
      });
    });
    this.PL = L;
    this.fly = [];
    this.moved = [];
  }
  key(e) {
    return this.T.free ? Math.floor(e.x / 12) * 4096 + Math.floor(e.z / 12) : Math.floor(e.s / 12);
  }
  put(e) {
    (e.m || (e.m = new T.Matrix4())).compose(p.set(e.x, e.y, e.z), q.setFromEuler(new T.Euler(e.rx || 0, e.a, e.rz || 0)), s1);
  }
  // ---------- бонусы
  initPick(scene) {
    const T_ = this.T,
      L = [];
    let n = 0;
    if (T_.free) this.freePick(L);
    else
      for (let s = 170; s < T_.L - 60; s += n % 2 ? 118 : 92) {
        n++;
        const r = T_.ramps.find(r => Math.abs(r.s - s) < 40);
        if (r || (T_.inTun?.(s) && n % 2)) continue;
        const i = Math.floor(s / T_.ds),
          d = clamp(((n % 3) - 1) * 4.2 + T_.line[i % T_.N] * 0.3, -HALF + 1.4, HALF - 1.4);
        L.push({ s, d, y: 0.85, t: n % 5 == 0 ? 1 : 0 });
      }
    for (const r of T_.ramps)
      for (let k = 0; k < 6; k++) {
        const u = k / 5,
          s = r.s + r.L + 10 + u * 52;
        L.push({ s, d: r.d * (1 - u * 0.35), y: 1.6 + 4.1 * 4 * (u * 0.86 + 0.1) * (1 - (u * 0.86 + 0.1)), t: 2 });
      }
    // баллон как настоящий: крашеный цилиндр, белая полоса, латунный вентиль с манометром
    const AT = atlas_(),
      uvR = (g, x, y, w, h) => {
        g = g.index ? g.toNonIndexed() : g;
        const u = g.attributes.uv;
        for (let i = 0; i < u.count; i++) u.setXY(i, (x + u.getX(i) * w) / 1024, 1 - (y + (1 - u.getY(i)) * h) / 1024);
        return g;
      },
      sw = (g, n) => uvR(g, 30 + n * 64, 930, 1, 1),
      cy = (a, b, h, n, y, o) => new T.CylinderGeometry(a, b, h, n, 1, !!o).translate(0, y, 0);
    const bot = () =>
      mergeGeometries([
        sw(
          new T.LatheGeometry(
            [
              [0, -0.52],
              [0.15, -0.52],
              [0.17, -0.5],
              [0.205, -0.485],
              [0.222, -0.45],
              [0.225, -0.42],
              [0.225, 0.22],
              [0.218, 0.27],
              [0.198, 0.325],
              [0.16, 0.375],
              [0.11, 0.41],
              [0.078, 0.43],
              [0.074, 0.47],
              [0, 0.47],
            ].map(q => new T.Vector2(...q)),
            40,
          ),
          0,
        ),
        uvR(cy(0.2268, 0.2268, 0.64, 40, -0.1, 1), 0, 0, 1024, 466),
        sw(cy(0.24, 0.24, 0.045, 40, 0.205), 3),
        sw(cy(0.24, 0.24, 0.045, 40, -0.405), 3),
        ...[0, 1, 2, 3].map(i =>
          sw(
            new T.CylinderGeometry(0.016, 0.016, 0.05, 6)
              .rotateZ(Math.PI / 2)
              .translate(0.24, i % 2 ? 0.205 : -0.405, 0)
              .rotateY((i >> 1) * Math.PI + 0.5),
            2,
          ),
        ),
        sw(cy(0.066, 0.08, 0.05, 6, 0.485), 1),
        sw(cy(0.05, 0.05, 0.1, 20, 0.55), 1),
        sw(cy(0.06, 0.06, 0.022, 20, 0.565), 2),
        sw(new T.CylinderGeometry(0.026, 0.03, 0.17, 14).rotateZ(Math.PI / 2).translate(0.11, 0.55, 0), 1),
        sw(new T.CylinderGeometry(0.04, 0.04, 0.045, 6).rotateZ(Math.PI / 2).translate(0.2, 0.55, 0), 2),
        sw(new T.CylinderGeometry(0.018, 0.018, 0.1, 10).rotateX(Math.PI / 2).translate(0, 0.555, 0.07), 1),
        sw(new T.CylinderGeometry(0.098, 0.098, 0.05, 30).rotateX(Math.PI / 2).translate(0, 0.575, 0.135), 2),
        uvR(new T.CircleGeometry(0.088, 30).translate(0, 0.575, 0.1615), 0, 480, 256, 256),
        sw(cy(0.014, 0.014, 0.09, 8, 0.635), 2),
        sw(new T.TorusGeometry(0.082, 0.017, 10, 30).rotateX(Math.PI / 2).translate(0, 0.675, 0), 4),
        ...[0, 1, 2].map(i => sw(new T.BoxGeometry(0.155, 0.012, 0.02).rotateY((i * Math.PI) / 3).translate(0, 0.675, 0), 4)),
        sw(cy(0.024, 0.024, 0.026, 12, 0.677), 2),
      ]);
    const two = () => {
      const a = bot().scale(0.9, 0.9, 0.9).translate(-0.235, 0, 0),
        b = bot().scale(0.9, 0.9, 0.9).translate(0.235, 0, 0);
      return mergeGeometries([
        a,
        b,
        ...[-0.32, 0.16].map(y => sw(new T.BoxGeometry(0.5, 0.05, 0.2).translate(0, y, 0), 3)),
        sw(new T.TorusGeometry(0.17, 0.018, 8, 20, Math.PI).translate(0, 0.5, -0.02), 2),
      ]);
    };
    const caseG = () =>
      mergeGeometries([
        sw(new RoundedBoxGeometry(0.8, 0.54, 0.26, 4, 0.06), 5),
        ...[1, -1].map(z =>
          uvR(new T.PlaneGeometry(0.68, 0.42).rotateY(z > 0 ? 0 : Math.PI).translate(0, -0.005, z * 0.1325), 530, 480, 480, 320),
        ),
        sw(new T.BoxGeometry(0.812, 0.022, 0.272).translate(0, 0.13, 0), 3),
        sw(new T.TorusGeometry(0.13, 0.022, 8, 20, Math.PI).translate(0, 0.27, 0), 3),
        ...[-0.24, 0.24].map(x => sw(new T.BoxGeometry(0.085, 0.1, 0.29).translate(x, 0.13, 0), 2)),
      ]);
    const coinG = () => {
      const r = [],
        K = LOW ? 16 : 48; // монет в кадре десятки: в лёгком режиме каждая втрое проще
      if (!LOW) for (let i = 0; i < 48; i++) r.push(sw(new T.BoxGeometry(0.012, 0.011, 0.056).translate(0.305, 0, 0).rotateZ((i / 48) * 6.2832), 6));
      return mergeGeometries([
        sw(new T.CylinderGeometry(0.302, 0.302, 0.05, K).rotateX(Math.PI / 2), 6),
        ...r,
        ...[1, -1].map(z => sw(new T.TorusGeometry(0.278, 0.02, LOW ? 4 : 8, K).translate(0, 0, z * 0.024), 6)),
        ...[1, -1].map(z =>
          uvR(new T.CircleGeometry(0.268, K).rotateY(z > 0 ? 0 : Math.PI).translate(0, 0, z * 0.0262), 260, 480, 256, 256),
        ),
      ]);
    };
    const mb = (g, n, k, cap = 1) => {
      const A = AT[k],
        o = new T.InstancedMesh(
          g,
          fx(
            new T.MeshPhysicalMaterial({
              map: A.c,
              roughnessMap: A.m,
              metalnessMap: A.m,
              emissiveMap: A.e,
              roughness: 1,
              metalness: 1,
              clearcoat: cap,
              clearcoatRoughness: 0.05,
              emissive: 0xffffff,
              emissiveIntensity: 1.5,
            }),
            { key: 'std', dyn: 0 },
          ),
          n,
        );
      o.cap = n;
      o.count = 0;
      o.frustumCulled = false;
      o.layers.set(2);
      scene.add(o);
      return o;
    };
    const hm = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { t: U.time, uN: U.night },
      vertexShader:
        'attribute vec3 c3;varying vec2 v;varying vec3 k;varying float s0;void main(){v=uv*2.-1.;k=c3;s0=instanceMatrix[3].x*.37;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[0].xyz);p.xy+=v*1.25*s;gl_Position=projectionMatrix*p;}',
      fragmentShader: `uniform float t,uN;varying vec2 v;varying vec3 k;varying float s0;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float r=length(v),e=1.-smoothstep(.75,1.,r);float g=exp(-r*r*4.5)*.26;vec2 q=vec2(v.x*3.2+s0,v.y*2.2+t*.9);float w=n(q)*.6+n(q*2.3+vec2(0.,t*.7))*.4;float m=smoothstep(.52,.86,w)*smoothstep(.62,.18,abs(v.x))*smoothstep(-.98,-.5,v.y)*smoothstep(.45,-.25,v.y);
      float a=atan(v.y,v.x),ar=smoothstep(.022,.0,abs(r-.80))*smoothstep(.15,1.,fract(a/3.14159+t*.45))+.5*smoothstep(.014,.0,abs(r-.88))*step(.55,fract(a*3.8197-t*.5));
      gl_FragColor=vec4((k*(g+ar*.75)+vec3(.62,.74,.9)*m*.34)*e*(.65+.5*uN),1.);}`,
    });
    {
      let n = 0;
      for (let i = L.length - 1; i >= 0; i--) if (L[i].t == 1 && L[i].s != null) L.splice(i, 1);
      for (let s = 480; s < T_.L - 90; s += T_.L > 9000 ? 560 : 430) {
        let q = s;
        while (T_.ramps.some(r => q - r.s > -30 && q - r.s < r.L + 70)) q += 20;
        n++;
        L.push({ s: q, d: [-6.4, 5.2, 0, 6.6, -4.6][n % 5], y: 0.85, t: 1 });
      }
    }
    for (const e of L) if (e.t == 3) e.t = 0;
    const c = [0, 0, 0, 0];
    for (const e of L) {
      e.i = c[e.t]++;
      e.off = 0;
      if (e.x != null) continue;
      const f = frame(T_, e.s, F);
      e.x = f.x + f.tz * e.d;
      e.z = f.z - f.tx * e.d;
      e.Y = groundY(f, e.d) + e.y;
      e.a = Math.atan2(f.tx, f.tz);
    }
    this.pk = L;
    this.pi = [mb(bot(), 48, 0), mb(caseG(), 24, 0), mb(coinG(), 64, 0, 0.3), mb(two(), 16, 1)];
    {
      const N = 70,
        g = new T.PlaneGeometry(1, 1),
        a = new Float32Array(N * 3);
      this.halo = new T.InstancedMesh(g, hm, N);
      g.setAttribute('c3', new T.InstancedBufferAttribute(a, 3));
      this.halo.frustumCulled = false;
      this.halo.layers.set(2);
      this.halo.renderOrder = 6;
      scene.add(this.halo);
    }
    T_.pk = L.filter(e => e.t == 0 && e.s != null && !e.jp);
    T_.med = L.filter(e => e.t == 1 && e.s != null && !e.jp); // аптечки: битый соперник тоже едет чиниться
    for (const e of L) {
      e.hx = e.x;
      e.hy = e.Y;
      e.hz = e.z;
    }
  }
  reset(n) {
    this.max = n;
    this.flow = null;
    this.cars.length = 0;
    this.blocks.length = 0;
    this.fly.length = 0;
    this.CV.clear();
    for (const e of this.moved) {
      e.x = e.x0;
      e.y = e.y0;
      e.z = e.z0;
      e.a = e.a0;
      e.rx = e.rz = 0;
      e.st = 0;
      this.put(e);
    }
    this.moved.length = 0;
    this.W.glaze?.();
    for (const e of this.parked) ((e.off = 0), (e.car = null));
    for (const w of this.ped || []) w.on = 0;
    for (const e of this.pk) {
      e.off = (e.t == 0 || e.t == 3) && (!this.O.pk || (e.hd && this.O.pk < 2)) ? 1e9 : 0;
      e.x = e.hx;
      e.Y = e.hy;
      e.z = e.hz;
    }
    this.next = 0;
  }
  spawn(P, near) {
    if (this.T.free) return this.freeSpawn(P, near);
    const T_ = this.T,
      R = this.R,
      onc = R() < 0.42,
      lane = R() < 0.5 ? HALF - 1.5 : HALF - 4.5,
      d = (onc ? 1 : -1) * lane;
    let g = near ? 40 + R() * 320 : onc ? 230 + R() * 170 : 170 + R() * 200;
    const s = (((P.dist + g) % T_.L) + T_.L) % T_.L,
      i = Math.floor(s / T_.ds) % T_.N;
    for (const c of this.cars) {
      let e = Math.abs(c.s - s);
      e = Math.min(e, T_.L - e);
      if (e < 20 && Math.abs(c.d - d) < 3) return;
    }
    if (T_.ramps.some(r => s > r.s - 16 && s < r.s + r.L + 6 && Math.abs(r.d - d) < r.w + 2)) return;
    const u = R(),
      k = T_.land ? kind(u) : u < 0.7 ? 'S' : u < 0.93 ? 'V' : 'B',
      tax = !T_.land && k == 'S' && R() < 0.24,
      fast = T_.land ? 1.7 : 1; // за городом едут быстрее
    const c = {
      tr: 1,
      k,
      onc,
      s,
      d,
      ln: d,
      v: (onc ? -(12 + R() * 4) : 11 + R() * 5) * fast,
      fast: fast * (0.88 + R() * 0.24),
      col: tax ? 0xe9a90c : k == 'B' ? [0xc98a10, 0x2a6d8a, 0xb3261e][(R() * 3) | 0] : COL[(R() * COL.length) | 0],
      tax,
      ...KD[k],
      ghost: 0,
      alt: 0,
      yaw: 0,
      pas: 0,
    };
    this.pose(c);
    this.cars.push(c);
  }
  // заслон: две машины поперёк и проезд сбоку
  block(P, easy) {
    const T_ = this.T;
    for (let g = 230; g < 420; g += 10) {
      const s = (((P.dist + g) % T_.L) + T_.L) % T_.L,
        i = Math.floor(s / T_.ds) % T_.N;
      if (Math.abs(T_.k[i]) > 0.003 || (easy && !easy(i)) || T_.inTun(s) || T_.ramps.some(r => Math.abs(r.s - s) < 40)) continue;
      const gap = this.R() < 0.5 ? 1 : -1;
      this.cars = this.cars.filter(c => {
        let e = Math.abs(c.s - s);
        return Math.min(e, T_.L - e) > 30;
      });
      for (let n = 0; n < 3; n++) {
        const d = gap * (-6.6 + n * 4.9);
        const c = {
          tr: 1,
          k: 'S',
          pol: 1,
          onc: false,
          s,
          d,
          ln: d,
          v: 0,
          col: 0xe8e8ea,
          ...KD.S,
          hl: 1,
          hw: 2.35,
          ghost: 0,
          alt: 0,
          still: 1,
          ya: 1.57,
          pas: 0,
        };
        this.pose(c);
        this.cars.push(c);
      }
      return [s, (gap * (5.55 + HALF)) / 2, HALF - 5.55]; // где свободный проезд
    }
    return false;
  }
  pose(c) {
    const f = frame(this.T, c.s, F);
    c.x = f.x + f.tz * c.d;
    c.z = f.z - f.tx * c.d;
    c.y = groundY(f, c.d);
    c.yaw = Math.atan2(f.tx, f.tz) + (c.onc ? Math.PI : 0) + (c.ya || 0) + (c.sw || 0);
    c.vx = f.tx * c.v;
    c.vz = f.tz * c.v;
    c.speed = c.v;
    c.ty = f.ty * (c.onc ? -1 : 1);
  }
  // ---------- тела. Пока машину не тронули, она едет по полосе; после удара это твёрдый предмет со своим весом (civphys.js)
  get env() {
    const T_ = this.T;
    return (this.env_ ||= {
      floor: (x, z, up) => (T_.free ? T_.gy(x, z) + T_.plat(x, z, up) : this.SO ? this.SO.gnd(x, z) : 0),
      wall: (x, z, r, h) => this.SO?.bord(x, z, r, h) || null,
      ceil: T_.gr?.ceil ? (x, z) => T_.gr.ceil(x, z) : null,
      strike: (c, s, v, x, z) => this.SO?.strike(c, s, v, x, z),
    });
  }
  // тело машины, которая ещё едет или стоит: каждый раз берём её место и скорость
  body(c) {
    if (c.wr) return c.b;
    const b = (c.b ||= new Hull(this.env, c, KD[c.k])),
      h = (c.yaw + 0) / 2;
    b.p[0] = c.x;
    b.p[1] = (c.y || 0) + b.cy;
    b.p[2] = c.z;
    b.v[0] = c.vx || 0;
    b.v[1] = 0;
    b.v[2] = c.vz || 0;
    b.w.fill(0);
    b.q[0] = b.q[2] = 0;
    b.q[1] = Math.sin(h);
    b.q[3] = Math.cos(h);
    b.g = c.y || 0;
    b.rot();
    b.shape();
    return b;
  }
  // с этого мгновения машина сбита
  wreck(c) {
    if (c.wr) return c.b.wake(), c.b;
    const b = this.body(c);
    c.wr = 1;
    c.dead = 1;
    c.still = 0;
    c.onc = false;
    c.wt = 0;
    b.z = 1;
    b.wake();
    return b;
  }
  // стоящая у обочины становится обычной машиной, чтобы её можно было ударить
  park(e) {
    return (e.car ||= { tr: 1, k: e.k, x: e.x, y: e.y, z: e.z, yaw: e.yaw, vx: 0, vz: 0, v: 0, speed: 0, s: 0, d: 99, col: e.c, pl: e.pl, ...KD[e.k], still: 1, ghost: 0, alt: 0, ph: 0, bk: 0, pas: 1, from: e });
  }
  unpark(c) {
    if (!c.from || c.from.off) return;
    c.from.off = 1;
    this.cars.push(c);
  }
  // закрутило на льду или масле
  spin(c, w) {
    const b = this.wreck(c);
    b.bk = 0.05;
    b.w[1] += w;
  }
  // взрывная волна: q сила у машины от 0 до 1, k мощность
  fling(c, dx, dz, q, k) {
    const R = this.R,
      was = c.wr,
      b = this.wreck(c),
      m = Math.sqrt(c.m || 1),
      f = (k * (5 + 15 * q)) / m,
      a = ((2.5 + 6.5 * q) * k) / m,
      s = () => (R() < 0.5 ? -1 : 1);
    this.unpark(c);
    b.v[0] = b.v[0] * 0.9 + dx * f * (was ? 0.8 : 1);
    b.v[2] = b.v[2] * 0.9 + dz * f * (was ? 0.8 : 1);
    if (q < 0.2) {
      b.v[1] += (k * 0.8) / m;
      b.w[1] += (s() * (0.8 + R() * 1.6)) / m;
      return;
    }
    b.v[1] = Math.max(b.v[1], 0) + Math.min(9.5, (k * (2.4 + 7 * q)) / m);
    b.p[1] += 0.03;
    b.w[0] += dz * a + (R() - 0.5) * 2;
    b.w[1] += (s() * (1 + R() * 3)) / m;
    b.w[2] -= dx * a - (R() - 0.5) * 2;
  }
  // видит ли её камера. Дальше 330 м машины не рисуются совсем
  seen(c) {
    const D = Math.hypot(c.x - this.cx, c.z - this.cz);
    if (D > 330) return false;
    ball.center.set(c.x, (c.wr ? c.b.p[1] : c.y || 0) + 0.3, c.z);
    ball.radius = c.hl > 4 ? 7 : 3.6;
    return FR.intersectsSphere(ball);
  }
  // удар о машину города: rv скорость сближения. Звук, искры, вмятины и очки разбирает main.js
  bang(c, rv, ev) {
    if (c.wr) this.hurt(c, contact.x, contact.y, contact.z, rv, contact.nx, contact.nz);
    if (rv > 3.5 && !(c.ht > this.t)) {
      ev.push(['hit', c, rv, contact.nx, contact.nz, c.tk || 0]);
      c.tk = 1;
      c.ht = this.t + 0.25;
      c.rt = this.t + 0.3;
    } else if (rv > 0.7 && !(c.rt > this.t)) {
      c.rt = this.t + 0.2;
      ev.push(['rub', c, rv, contact.nx, contact.nz]);
    }
  }
  far(c, o, rv, ev) {
    if (rv < 3 || c.ft > this.t) return;
    c.ft = this.t + 0.3;
    ev.push(['far', c, o]);
  }
  // ---------- шаг всех сбитых машин и их столкновения с игроком, соперниками, потоком и друг с другом
  crash(dt, P, riv, ev, go, cam) {
    const T_ = this.T,
      SO = this.SO,
      C = this.cars;
    M4b.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    FR.setFromProjectionMatrix(M4b);
    this.cx = cam.position.x;
    this.cz = cam.position.z;
    if (!SO) return;
    const n = clamp(Math.ceil(dt * 240 - 0.01), 1, 14),
      h = dt / n,
      live = go && !P.wr && !(P.ghost > 0) && !(P.fan > 0) && !P.hid,
      A = this.eP,
      N = this.nr,
      sp = Math.hypot(P.vx, P.vz);
    N.length = 0;
    if (live) {
      const r = 8.5 + sp * dt;
      for (const c of C) if (Math.abs(c.x - P.x) < r && Math.abs(c.z - P.z) < r) N.push(c);
      for (const e of this.parked) if (!e.off && Math.abs(e.x - P.x) < r && Math.abs(e.z - P.z) < r) N.push(this.park(e));
    }
    const W = this.wk;
    W.length = 0;
    for (const c of C) if (c.wr && !c.b.z) W.push(c);
    if (N.length || W.length) {
      if (N.length) {
        const pw = P.nosOn && sp > 38; // на нитро машина расшвыривает поток
        A.set(P, P.x - P.vx * dt, P.z - P.vz * dt, SO.floor(P), 1.9 * Math.sqrt(P.ram || 1) * (pw ? 2.3 : 1), 0.5);
        for (const c of N) if (!c.wr) this.body(c);
      }
      let hit = 0;
      for (let k = 0; k < n; k++) {
        if (N.length) {
          A.shift(A.ux * h, A.uz * h);
          for (const c of N) {
            const b = c.b;
            if (!c.wr) b.shift(b.v[0] * h, b.v[2] * h);
            else if (!b.z) b.shape();
            const dx = b.p[0] - A.p[0],
              dz = b.p[2] - A.p[2],
              r = 3.4 + c.hl;
            if (dx * dx + dz * dz > r * r) continue;
            // сел сверху: подбросило, крыша смялась
            if (P.alt > 0.3 && P.va <= 0 && A.lo > b.lo + (b.hi - b.lo) * 0.42 && A.lo < b.hi + 0.1 && overlap(A.poly, b.poly)) {
              const first = !c.stp;
              c.stp = 1;
              this.unpark(c);
              this.wreck(c);
              const v = Math.min(9, -P.va);
              P.va = first ? 4.2 : 2.6;
              P.alt += 0.02;
              b.imp(A.p[0] - b.p[0], 0.4, A.p[2] - b.p[2], A.ux * 0.12, -1.2 - v * 0.5, A.uz * 0.12);
              this.hurt(c, A.p[0], b.hi, A.p[2], 9);
              if (first) ev.push(['stomp', c, 8, 0, 1]);
              else this.bang(c, 3, ev);
              continue;
            }
            const m = A.m / (A.m + b.m);
            if (c.wr) {
              const z = b.z,
                rv = meet(A, b, b.pin > 0 ? 0.95 : 1 - m, 0.17);
              if (rv < 0) continue;
              hit = 1;
              if (z) {
                if (rv > 0.35 || contact.d > 0.02) (b.wake(), W.push(c));
                else b.v.fill(0), b.w.fill(0);
              } else b.wake();
              this.bang(c, rv, ev);
            } else {
              const ux = A.ux,
                uz = A.uz,
                ur = A.ur,
                q = b.v[0],
                w = b.v[2],
                rv = meet(A, b, 1, 0.17);
              if (rv < 0) continue;
              hit = 1;
              if (rv > (c.still ? 0.5 : 1.6)) {
                // удар считаем уже по телу: у едущей машины скорость и так своя
                this.unpark(c);
                c.wr = 1;
                c.dead = 1;
                c.still = 0;
                c.onc = false;
                c.wt = 0;
                b.z = 1;
                b.wake();
                W.push(c);
              } else {
                // чиркнули бортами: едет дальше, чуть отворачивает
                b.v[0] = q;
                b.v[2] = w;
                b.w.fill(0);
                A.ux = ux + (A.ux - ux) * 0.7;
                A.uz = uz + (A.uz - uz) * 0.7;
                A.ur = ur;
                const l = contact.nx * Math.cos(c.yaw) - contact.nz * Math.sin(c.yaw);
                if (c.lo != null) c.lo = clamp(c.off - Math.sign(l) * 0.8, -8.3, 8.3);
                else c.sd = (c.sd || 0) - l * 0.1;
              }
              this.bang(c, rv, ev);
            }
          }
        }
        for (const c of W) c.b.step(h, k & 1);
      }
      if (hit) {
        P.x = A.p[0];
        P.z = A.p[2];
        P.vx = A.ux;
        P.vz = A.uz;
        P.r = A.ur;
      }
    }
    // друг с другом, с потоком и со стоящими у обочины
    for (const c of W) c.b.shape();
    for (let i = 0; i < W.length; i++) {
      const c = W[i],
        a = c.b;
      if (a.z) continue;
      const near = (o, r) => Math.abs(o.x - a.p[0]) < r && Math.abs(o.z - a.p[2]) < r;
      for (const o of C) {
        if (o === c || !near(o, 3 + c.hl + o.hl) || (o.wr && !o.b.z && W.indexOf(o) < i)) continue;
        this.pair(c, o, ev);
      }
      for (const e of this.parked) if (!e.off && near(e, 6 + c.hl)) this.pair(c, this.park(e), ev);
      if (!a.z) SO.civ(a, dt);
    }
    // едущая машина налетела на лежащую
    for (const c of C)
      if (!c.wr && c.v > 2)
        for (const o of C) if (o.wr && o.b.z && Math.abs(o.x - c.x) < 6 + o.hl && Math.abs(o.z - c.z) < 6 + o.hl) this.pair(o, c, ev);
    if (go) for (const o of riv) this.rival(o, dt, ev);
    if (P.wr || riv.some(o => o.wr)) for (const o of [P, ...riv]) if (o.wr?.v && !o.hid) this.tumbler(o, ev);
    // место, скорость и событие каждой сбитой; исчезает только та, которую не видно
    let dead = 0;
    for (let i = C.length - 1; i >= 0; i--) {
      const c = C[i];
      if (!c.wr) continue;
      const b = c.b;
      c.wt += dt;
      if (!(b.p[0] === b.p[0] && b.p[1] === b.p[1] && b.v[0] === b.v[0])) {
        C.splice(i, 1);
        continue;
      }
      if (!b.z) c.lay = 0;
      if (!c.lay) {
        c.lay = b.z; // уснула: место запомнили, дальше считать нечего
        c.x = b.p[0];
        c.z = b.p[2];
        c.y = b.g;
        c.vx = b.v[0];
        c.vz = b.v[2];
        c.yaw = b.yaw;
        const L = Math.abs(c.d) < 30 && c.s != null ? locate(T_, c.x, c.z, c.s) : locate(T_, c.x, c.z),
          f = L.i ?? 0;
        c.s = L.s;
        c.d = Math.abs(L.d) > 30 || Math.hypot(c.x - T_.x[f], c.z - T_.z[f]) > 30 ? 99 : L.d;
        c.speed = c.v = c.vx * T_.tx[f] + c.vz * T_.tz[f];
        // сколько места занимает поперёк дороги: соперники объезжают
        let e = 0;
        for (let k = 0; k < b.poly.length; k += 2) e = Math.max(e, Math.abs((b.poly[k] - c.x) * T_.tz[f] - (b.poly[k + 1] - c.z) * T_.tx[f]));
        c.ew = e;
        if (b.ev.length) {
          for (const e of b.ev) {
            if (e[3] > 3 && !(c.tt > this.t)) ((c.tt = this.t + 0.09), ev.push(['tick', c, e]));
            this.hurt(c, e[0], e[1], e[2], e[3] * (e[4] ? 1 : 0.8));
          }
          b.ev.length = 0;
        }
      } else {
        c.vx = c.vz = c.v = c.speed = 0;
      }
      const D = Math.hypot(c.x - P.x, c.z - P.z);
      if (D > 330 || (D > 130 && c.wt > 3 && !this.seen(c))) C.splice(i, 1);
      else dead++;
    }
    // слишком много: уходят самые дальние из невидимых
    if (dead > (LOW ? 12 : 22)) {
      let w = null,
        bd = 26;
      for (const c of C) {
        if (!c.wr) continue;
        const D = Math.hypot(c.x - P.x, c.z - P.z);
        if (D > bd && !this.seen(c)) ((bd = D), (w = c));
      }
      if (w) C.splice(C.indexOf(w), 1);
    }
  }
  // сбитая c и любая другая o
  pair(c, o, ev) {
    const a = c.b,
      b = this.body(o),
      R = c.hl + o.hl + 1,
      dx = a.p[0] - b.p[0],
      dz = a.p[2] - b.p[2];
    if (dx * dx + dz * dz > R * R) return;
    const z = o.wr && b.z,
      za = a.z,
      rv = meet(a, b, a.pin > 0 ? 0.1 : z || !o.wr ? 0.7 : b.m / (a.m + b.m), 0.05);
    if (rv < 0) return;
    if (za) (rv > 0.5 || contact.d > 0.05) ? a.wake() : (a.v.fill(0), a.w.fill(0));
    if (o.wr) {
      if (z) rv > 0.5 || contact.d > 0.05 ? b.wake() : (b.v.fill(0), b.w.fill(0));
    } else if (rv > 1) {
      this.unpark(o);
      o.wr = 1;
      o.dead = 1;
      o.still = 0;
      o.onc = false;
      o.wt = 0;
      b.z = 1;
      b.wake();
    }
    if (c.wr) this.hurt(c, contact.x, contact.y, contact.z, rv * 0.9, -contact.nx, -contact.nz);
    if (o.wr) this.hurt(o, contact.x, contact.y, contact.z, rv * 0.9, contact.nx, contact.nz);
    this.far(rv > 4 ? c : o, o, rv, ev);
  }
  // соперник едет по рельсам: удар стоит ему скорости, а сбитое он расталкивает и не застревает
  rival(o, dt, ev) {
    if (o.wr || o.out || o.hid || o.ghost > 0 || o.fan > 0) return;
    let E = null;
    for (const c of this.cars) {
      const r = c.hl + 3.6;
      if (Math.abs(c.x - o.x) > r || Math.abs(c.z - o.z) > r || c.thru > this.t) continue;
      if (!E) E = this.eR.set(o, o.x, o.z, this.SO.floor(o), 2.2 * Math.sqrt(o.rd?.ram || 1), 0.4);
      const b = this.body(c),
        x0 = E.ux,
        z0 = E.uz,
        rv = meet(E, b, 0, 0.12);
      if (rv < 0) continue;
      if (c.wr) b.wake();
      else if (rv > 1.2) this.wreck(c), c.b.imp(0, 0, 0, -contact.nx * rv * 1.2, 0.3, -contact.nz * rv * 1.2);
      else continue;
      const s = Math.sin(o.yaw),
        k = Math.cos(o.yaw),
        ax = E.ux - x0,
        az = E.uz - z0;
      if (!o.isNet) {
        o.push(Math.max(ax * s + az * k, -0.45 * Math.max(0, o.v)) * 0.6, clamp((ax * k - az * s) * 0.35, -3, 3), clamp((E.ur - E.r0) * 0.25, -0.5, 0.5));
        // упёрся: сбитую отжимает вбок, потом соперник её просто не замечает
        if (o.v < 9) {
          c.stk = (c.stk || 0) + dt;
          const u = (b.p[0] - o.x) * k - (b.p[2] - o.z) * s,
            g = Math.abs(o.d) > 3 ? -Math.sign(o.d) : u < 0 ? -1 : 1,
            f = 26 * dt;
          b.v[0] += k * g * f;
          b.v[2] -= s * g * f;
          if (c.stk > 1.1) {
            c.stk = 0;
            c.thru = this.t + 2.2;
          }
        } else c.stk = 0;
      }
      if (c.wr) this.hurt(c, contact.x, contact.y, contact.z, rv, contact.nx, contact.nz);
      this.far(c, o, Math.max(rv, 3), ev);
    }
  }
  // кувыркающаяся машина гонщика
  tumbler(o, ev) {
    const L = [];
    for (const c of this.cars) if (Math.abs(c.x - o.x) < c.hl + 4 && Math.abs(c.z - o.z) < c.hl + 4) L.push(c);
    for (const e of this.parked) if (!e.off && Math.abs(e.x - o.x) < 7 && Math.abs(e.z - o.z) < 7) L.push(this.park(e));
    if (!L.length) return;
    const A = this.eT.set(o.wr, 1.9);
    for (const c of L) {
      const b = this.body(c),
        rv = meet(A, b, 0.5, 0.05);
      if (rv < 0) continue;
      if (c.wr) b.wake();
      else if (rv > 1.2) this.unpark(c), this.keep(c, b);
      if (c.wr) this.hurt(c, contact.x, contact.y, contact.z, rv, contact.nx, contact.nz);
      this.far(c, o, rv, ev);
    }
  }
  // тело уже получило удар: осталось признать машину сбитой
  keep(c, b) {
    c.wr = c.dead = 1;
    c.still = c.wt = 0;
    c.onc = false;
    b.z = 1;
    b.wake();
  }
  blast(x, y, z, R, k = 1, P) {
    const T_ = this.T,
      W = this.W,
      pd = this.pend || (this.pend = []),
      out = [];
    for (const e of this.parked || [])
      if (!e.off && Math.abs(e.x - x) < R && Math.abs(e.z - z) < R && Math.hypot(e.x - x, e.z - z) < R * 0.8) this.unpark(this.park(e));
    for (const c of this.cars) {
      const dx = c.x - x,
        dz = c.z - z,
        d = Math.hypot(dx, dz) || 1;
      if (d > R + c.hl * 0.6 || Math.abs((c.wr ? c.b.p[1] : c.y || 0) - y) > 7) continue;
      const q = clamp(1 - (d - 2) / R, 0, 1);
      this.fling(c, dx / d, dz / d, q, k);
      this.hurt(c, c.b.p[0] - (dx / d) * c.hl * 0.9, c.b.p[1], c.b.p[2] - (dz / d) * c.hl * 0.9, 26 * q * k, -dx / d, -dz / d);
      out.push([c, q]);
      if (out.length < 4) pd.push(['far', c, c]);
    }
    // предметы, столбы, деревья и ограду валит solid.js
    let n = 0;
    for (const p of W.panes || []) {
      if (p.off || n > 2) continue;
      const dx = p.x - x,
        dz = p.z - z,
        d = Math.hypot(dx, dz) || 1;
      if (d < R * 0.9) {
        n++;
        W.crack(p);
        pd.push(['glass', p, 14, false, { vx: (dx / d) * 9, vz: (dz / d) * 9 }]);
      }
    }
    for (const w of this.ped || []) if (w.on && Math.hypot(w.x - x, w.z - z) < R + 26) w.hid = Math.max(w.hid || 0, 4);
    return out;
  }
  // есть ли машина города в этой точке
  at(x, z, r, y) {
    for (const c of this.cars) {
      const dx = x - c.x,
        dz = z - c.z,
        e = c.hl + r;
      if (Math.abs(dx) > e || Math.abs(dz) > e || (y != null && (c.wr ? y > c.b.p[1] + 1.6 || y < c.b.p[1] - 1.9 : Math.abs(y - (c.y || 0)) > 3))) continue;
      const s = Math.sin(c.yaw),
        k = Math.cos(c.yaw);
      if (Math.abs(dx * s + dz * k) < e && Math.abs(dx * k - dz * s) < c.hw + r) return c;
    }
    return null;
  }
  update(dt, P, riv, cam, go, api) {
    const T_ = this.T,
      ev = this.ev;
    ev.length = 0;
    if (this.pend?.length) {
      ev.push(...this.pend);
      this.pend.length = 0;
    }
    this.t += dt;
    if (this.flow) this.flowStep(dt, P);
    if (T_.free) {
      this.freeUpd(dt, P, riv, ev, go, cam);
      this.props(dt, P, riv, ev, go);
      this.pick(dt, P, ev, go, riv);
      this.draw(cam);
      return;
    }
    if (this.max > 0 && go) {
      this.next -= dt;
      if (this.cars.filter(c => !c.wr && !c.still).length < this.max && this.next < 0) {
        this.spawn(P, this.t < 0.5);
        this.next = 0.12;
      }
    }
    for (let n = this.cars.length - 1; n >= 0; n--) {
      const c = this.cars[n];
      if (c.wr) continue; // сбитые считает crash()
      if (!c.still && c.ni == null) {
        let tgt = (c.onc ? -14 : 13) * (c.fast || 1),
          gp = 1e9;
        for (const o of this.cars)
          if (o !== c && Math.abs(o.d - c.d) < 1.8) {
            let e = (o.s - c.s) * (c.onc ? -1 : 1);
            if (e > T_.L / 2) e -= T_.L;
            if (e < -T_.L / 2) e += T_.L;
            if (e > 0 && e < 18 + c.hl) gp = Math.min(gp, e);
          }
        if (gp < 18 + c.hl) tgt *= 0.3;
        const lk = Math.abs(T_.k[Math.floor(c.s / T_.ds) % T_.N]);
        if (lk > 0.01) tgt *= 0.72;
        c.v += clamp(tgt - c.v, -6 * dt, 3 * dt);
        // водитель шарахается от летящей на него машины
        let g = P.s - c.s;
        if (g > T_.L / 2) g -= T_.L;
        if (g < -T_.L / 2) g += T_.L;
        const cl = c.onc ? g < 0 && g > -55 : g < 0 && g > -26;
        if (cl && Math.abs(P.d - c.d) < 2.4 && P.speed > 18 && !c.scared) {
          c.scared = 1;
          c.sd = (c.d > P.d ? 1 : -1) * (this.R() < 0.72 ? 1.5 : -0.9);
          if (this.R() < 0.75) ev.push(['horn', c]);
        }
        const td = c.ln + (c.sd || 0);
        const dd = clamp((td - c.d) * 2.2, -4, 4) * dt;
        c.d = clamp(c.d + dd, -HALF - 1.6, HALF + 1.6);
        c.sw = clamp((dd / dt) * 0.05, -0.2, 0.2) * (c.onc ? -1 : 1);
        c.s = (((c.s + c.v * dt) % T_.L) + T_.L) % T_.L;
        this.pose(c);
      }
      let g = c.s - P.s;
      if (g > T_.L / 2) g -= T_.L;
      if (g < -T_.L / 2) g += T_.L;
      if (c.ni == null && (g < -90 || g > 460)) {
        this.cars.splice(n, 1);
        continue;
      }
      if (!go) continue;
      if (P.wr || P.ghost > 0 || (P.alt || 0) >= c.h || Math.abs(g) >= 9) {
        if (g < -3) c.pas = 1;
      } else if (!c.pas && g < 0) {
        c.pas = 1;
        if (Math.abs(c.d - P.d) < c.hw + 2.1 && Math.abs(P.speed - c.v) > 14) ev.push(['near', c]);
      }
    }
    this.crash(dt, P, riv, ev, go, cam);
    if (T_.land && this.O.ped && this.W.walk) this.walkers(dt, P, riv, cam);
    this.props(dt, P, riv, ev, go);
    this.pick(dt, P, ev, go);
    this.draw(cam);
  }
  // в городе и в лесу предметы сбивает solid.js, здесь остаётся старая прямая улица без него
  props(dt, P, riv, ev, go) {
    if (!this.bk.size || this.T.box) return;
    const T_ = this.T;
    for (const o of [P, ...riv]) {
      const fr = T_.free;
      if ((o.wr && o !== P) || o.hid || o.out || o.fan > 0 || (fr ? false : Math.abs(o.d) < HALF - 1.2) || (o.alt || 0) > 1.1) continue;
      const b = this.key(o);
      for (let k = fr ? -4 : -1; k <= (fr ? 4 : 1); k++)
        for (const e of this.bk.get(fr ? b + (((k + 4) / 3) | 0) * 4096 - 4096 + ((k + 4) % 3) - 1 : b + k) || []) {
          if (e.st || (e.ob && !this.O.obs)) continue;
          const dx = e.x - o.x,
            dz = e.z - o.z,
            sy = Math.sin(o.yaw),
            cz = Math.cos(o.yaw),
            lz = dx * sy + dz * cz,
            lx = dx * cz - dz * sy,
            [r] = this.PR[e.t];
          if (Math.abs(lx) < 1.0 + r && Math.abs(lz) < 2.4 + r) {
            const sp = Math.hypot(o.vx, o.vz);
            if (sp < 1.5) continue;
            e.st = 1;
            const kk = 0.55 + this.R() * 0.55,
              sd = lx >= 0 ? 1 : -1;
            e.vx = o.vx * kk + cz * sd * (1 + this.R() * 3);
            e.vz = o.vz * kk - sy * sd * (1 + this.R() * 3);
            e.vy = 1.5 + Math.min(6.5, sp * 0.11) * (0.5 + this.R() * 0.7);
            e.wx = (this.R() - 0.5) * 16;
            e.wz = (this.R() - 0.5) * 16;
            e.l = 5;
            this.fly.push(e);
            this.moved.push(e);
            ev.push(['prop', e, sp, o === P]);
          }
        }
    }
    for (let n = this.fly.length - 1; n >= 0; n--) {
      const e = this.fly[n];
      e.l -= dt;
      e.vy -= 9.8 * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.z += e.vz * dt;
      e.rx = (e.rx || 0) + e.wx * dt;
      e.rz = (e.rz || 0) + e.wz * dt;
      if (T_.free) {
        const y = T_.gy(e.x, e.z) + this.PR[e.t][0] * 0.32,
          q0 = T_.push(e.x, e.z, 0.3, 0);
        if (q0) {
          const vn = e.vx * q0[0] + e.vz * q0[1];
          e.x += q0[0] * q0[2];
          e.z += q0[1] * q0[2];
          if (vn < 0) {
            e.vx -= 1.4 * vn * q0[0];
            e.vz -= 1.4 * vn * q0[1];
          }
        }
        if (e.y < y) {
          e.y = y;
          e.vy = Math.abs(e.vy) > 1.2 ? -e.vy * 0.36 : 0;
          e.vx *= 0.72;
          e.vz *= 0.72;
          e.wx *= 0.6;
          e.wz *= 0.6;
        }
        this.put(e);
        if (e.l < 0 || (Math.hypot(e.vx, e.vz) < 0.3 && e.vy == 0)) this.fly.splice(n, 1);
        continue;
      }
      const l = locate(T_, e.x, e.z, e.s);
      e.s = l.s;
      const f = frame(T_, l.s, F),
        y = groundY(f, l.d) + this.PR[e.t][0] * 0.32,
        w = (l.d > 0 ? f.wl : f.wr) - 0.3;
      if (Math.abs(l.d) > w && e.y < y + 0.9) {
        const sg = Math.sign(l.d),
          nx = -f.tz * sg,
          nz = f.tx * sg,
          vn = e.vx * nx + e.vz * nz;
        if (vn < 0) {
          e.vx -= 1.4 * vn * nx;
          e.vz -= 1.4 * vn * nz;
        }
      }
      if (e.y < y) {
        e.y = y;
        e.vy = Math.abs(e.vy) > 1.2 ? -e.vy * 0.36 : 0;
        e.vx *= 0.72;
        e.vz *= 0.72;
        e.wx *= 0.6;
        e.wz *= 0.6;
      }
      this.put(e);
      if (e.l < 0 || (Math.hypot(e.vx, e.vz) < 0.3 && e.vy == 0)) {
        this.fly.splice(n, 1);
      }
    }
  }
  pick(dt, P, ev, go, riv) {
    const t = this.t,
      cn = [0, 0, 0, 0, 0];
    let hn = 0;
    const pg = this.T.free ? this.T.gy(P.x, P.z) : 0,
      py = pg + (P.alt || 0) + 0.7,
      R = P.pkM > 0 ? 26 : P.air > 0.08 ? 8 : 3.4,
      MG = P.pkM > 0 ? 9 : 3; // магнит: изюминка машины
    for (const e of this.pk) {
      // баллон сам летит к машине: в прыжке издалека, на дороге вблизи
      if (go && this.T.free && !P.wr && !(e.off > 0)) {
        const dx = P.x - e.x,
          dy = py - e.Y,
          dz = P.z - e.z,
          d = Math.hypot(dx, dy, dz),
          far = Math.hypot(e.x - e.hx, e.z - e.hz);
        if (d < (e.pl ? R * 1.5 : R) && (e.t != 1 || P.dmg > 0.02)) {
          e.pl = 1;
          const v = Math.min(1, dt * (6 + (P.air > 0.08 ? 7 : 3) * (1 - d / 28)));
          e.x += dx * v + P.vx * dt * 0.9;
          e.Y += dy * v;
          e.z += dz * v + P.vz * dt * 0.9;
          if (d < 2.5) {
            e.off = e.t == 2 ? 25 : 14;
            e.pl = 0;
            e.x = e.hx;
            e.Y = e.hy;
            e.z = e.hz;
            ev.push(['pick', e, P.air > 0.08]);
          }
        } else if (e.pl || far > 0.1) {
          e.pl = 0;
          const v = Math.min(1, dt * 4);
          e.x += (e.hx - e.x) * v;
          e.Y += (e.hy - e.Y) * v;
          e.z += (e.hz - e.z) * v;
        }
      }
      if (e.off > 0) {
        e.off -= dt;
      } else if (go && riv && (e.t == 0 || e.t == 3 || e.t == 1) && this.rtake(e, riv, ev)) {
      } else if (
        go &&
        !this.T.free &&
        !P.wr &&
        Math.abs(e.x - P.x) < MG &&
        Math.abs(e.z - P.z) < MG &&
        Math.abs(e.y - 0.85 - (P.alt || 0)) < 1.9 &&
        Math.hypot(e.x - P.x, e.z - P.z) < (MG > 3 ? MG : e.t == 2 ? 2.6 : 2.2) &&
        (e.t != 1 || P.dmg > 0.02)
      ) {
        e.off = e.t == 2 ? 25 : 14;
        ev.push(['pick', e]);
      }
      const D_ = (e.x - P.x) ** 2 + (e.z - P.z) ** 2;
      if (e.off > 0 || D_ > 72900) {
        e.gr = 0;
        continue;
      }
      const k = 1,
        n_ = cn[e.t]++;
      if (n_ >= this.pi[e.t].cap) continue;
      e.gr = k ? Math.min(1, (e.gr ?? 1) + dt * 2.2) : 0;
      e.sp = (e.sp || 0) + dt * (e.pl ? 15 : e.t == 2 ? 2.8 : 1.35);
      const g1 = e.gr - 1,
        sc = k * (1 + 2.7 * g1 * g1 * g1 + 1.7 * g1 * g1) * (e.t == 0 ? 1.25 : e.t == 3 ? 1.2 : 1.05) * (e.pl ? 0.8 : 1);
      q.setFromAxisAngle(Y, e.a + e.sp + e.i);
      if (e.t != 2) q.multiply(q2.setFromAxisAngle(Zx, e.pl ? 0.9 : 0.2));
      this.pi[e.t].setMatrixAt(
        n_,
        M.compose(p.set(e.x, e.Y + Math.sin(t * 2.2 + e.i) * 0.09, e.z), q, s1.set(sc, sc * (e.pl ? 1.15 : 1), sc)),
      );
      s1.set(1, 1, 1);
      if ((e.t == 0 || e.t == 3 || e.t == 1) && hn < 70) {
        const c3 = this.halo.geometry.attributes.c3;
        c3.array.set(e.t == 1 ? [0.15, 1.25, 0.42] : e.t ? [0.75, 0.35, 1.5] : [0.2, 0.62, 1.5], hn * 3);
        this.halo.setMatrixAt(hn++, M);
      }
    }
    this.pi.forEach((o, i) => {
      o.count = Math.min(cn[i], o.cap);
      o.visible = o.count > 0;
      o.instanceMatrix.needsUpdate = true;
    });
    this.halo.count = hn;
    this.halo.instanceMatrix.needsUpdate = true;
    this.halo.geometry.attributes.c3.needsUpdate = true;
  }
  // ---------- вольный город
  freeProps(L) {
    const G = this.T.gr,
      R = this.R,
      urb = /^(down|biz|mid|mid2|old|neon|shop|stad|sleep|uni|tech|air|sea|port|works)$/;
    for (let s = 20; s < this.T.L - 30; s += 4.6)
      for (const sd of [1, -1]) {
        if (R() < 0.68) continue;
        const f = frame(this.T, s + R() * 2, F),
          k = G.zAt(f.i);
        if (!urb.test(k) || Math.abs(s < 200 ? s : s - this.T.L) < 90) continue;
        const cl = R(),
          run = k == 'port' || k == 'works' ? [3, 3, 4, 1][(R() * 4) | 0] : [0, 3, 5, 7, 2, 2][(R() * 6) | 0],
          t = cl < 0.1 ? 6 : cl < 0.17 ? 4 : cl < 0.24 ? 1 : run,
          d = sd * (HALF + (t == 6 || t == 1 ? 1.1 : 2.0 + R() * Math.max(0.1, f.wl - HALF - 3.2))),
          x = f.x + f.tz * d,
          z = f.z - f.tx * d;
        if (G.push(x, z, 0.6, 0) || !this.ok(x, z)) continue;
        L[t].push({ x, z, y: G.gy(x, z), a: Math.atan2(f.tx, f.tz) + (sd > 0 ? -1.57 : 1.57) + (R() - 0.5) * 0.5 });
      }
    for (const b of G.BR)
      if (!b.roof)
        for (let q = 0; q < 9; q++) {
          const u = b.r1 - 26 + R() * (b.r2 - b.r1 + 52),
            e = (R() < 0.5 ? -1 : 1) * (4.4 + R() * 1.6),
            p = b.pts[Math.round(u / b.st)];
          if (p) {
            const x = p[0] + p.t[1] * e,
              z = p[1] - p.t[0] * e;
            L[[3, 3, 0, 7, 4][q % 5]].push({ x, z, y: G.gy(x, z), a: R() * 6 });
          }
        }
    {
      let n = 0;
      const T_ = this.T;
      for (let s = 430; s < T_.L - 160; s += 8) {
        const i = Math.floor(s / T_.ds) % T_.N;
        let bad =
          T_.inTun(s) ||
          T_.ramps.some(r => {
            const g = s - r.s;
            return g > -60 && g < 240;
          });
        for (let q = -10; q <= 26; q += 4) if (Math.abs(T_.k[(i + q + T_.N) % T_.N]) > 0.0045) bad = 1;
        if (T_.inB(s, 70)) bad = 1;
        if (bad) continue;
        const sd = n % 2 ? 1 : -1,
          kd = n % 3,
          put = (t, ds, d, a = 0) => {
            const f = frame(T_, s + ds, F),
              x = f.x + f.tz * d,
              z = f.z - f.tx * d;
            L[t].push({
              x,
              z,
              y: G.gy(x, z),
              a: Math.atan2(f.tx, f.tz) + a,
              ob: 1,
              s: (((s + ds) % T_.L) + T_.L) % T_.L,
              d,
              r: t == 4 ? 0.9 : 0.5,
            });
          };
        // одна сторона улицы всегда свободна, всё ломается
        if (kd == 0) {
          for (let q = 0; q < 3; q++) put(1, -12 + q * 5, sd * (9.4 - q * 1.4));
          for (let q = 0; q < 2; q++) put(4, 6, sd * (5.0 + q * 2.2));
        } else if (kd == 1) {
          for (let q = 0; q < 3; q++) put(3, 2 + (q % 2) * 0.7, sd * (6 + q * 1.1), q * 0.4);
          put(1, -9, sd * 7.4);
          put(1, -4, sd * 6);
        } else {
          for (let q = 0; q < 2; q++) put(4, 0, sd * (8.6 - q * 2.1));
          put(1, -8, sd * 8.6);
          put(1, -4, sd * 7);
        }
        n++;
        s += 900;
      }
    }
    (this.W.cones || []).forEach((m, i) => {
      if (i % 2) return;
      p.setFromMatrixPosition(m);
      L[1].push({ x: p.x, y: p.y, z: p.z, a: 0 });
    });
  }
  ok(x, z) {
    const q = this.T.gr.locB(x, z);
    return !(q.b && q.a < q.b.w + 1.4);
  }
  // баллоны редкие: примерно один на полкилометра, над трамплинами монеты
  freePick(L) {
    const T_ = this.T,
      G = T_.gr;
    let n = 0;
    for (let s = 330; s < T_.L - 120; s += n % 2 ? 430 : 300) {
      if (T_.ramps.some(r => Math.abs(r.s - s) < 40)) continue;
      n++;
      const i = Math.floor(s / T_.ds),
        d = clamp(((n % 3) - 1) * 4.2 + T_.line[i % T_.N] * 0.3, -HALF + 1.6, HALF - 1.6);
      if (n % 2) {
        L.push({ s, d, y: 0.85, t: 0 });
        L.push({ s: s + 150, d: -d * 0.8, y: 0.85, t: 0, hd: 1 });
      } else if (n % 4 == 0) L.push({ s, d, y: 0.85, t: 1 });
      else for (let q = 0; q < 5; q++) L.push({ s: s + q * 7, d, y: 0.85, t: 2 });
    }
    T_.ramps.forEach((r, q) => {
      for (let k = 0; k < 3; k++) {
        const u = [0.22, 0.5, 0.78][k];
        L.push({
          s: r.s + r.L + 8 + u * 50,
          d: r.d * (1 - u * 0.3),
          y: 2.0 + 4.0 * 4 * u * (1 - u),
          t: k == 1 && q % 4 == 1 ? 0 : 2,
          jp: 1,
        });
      }
    });
    const at = (b, u, e, h, t) => {
      const p = b.pts[Math.max(0, Math.min(b.n, Math.round(u / b.st)))],
        x = p[0] + p.t[1] * e,
        z = p[1] - p.t[0] * e;
      L.push({ x, z, y: h + 0.85, Y: p.y + h + 0.85, a: 0, t });
    };
    G.BR.forEach((b, q) => {
      if (b.roof) {
        for (let u = b.r1 + 20; u < b.r2 - 20; u += 26) at(b, u, Math.sin(u * 0.05) * 3.5, RH, 2);
        for (let k = 0; k < 5; k++) at(b, b.r2 + 6 + k * 7, 0, RH + 0.8 - RH * (k / 5.2) ** 2, k == 2 ? 3 : 2);
      } else {
        at(b, (b.r1 + b.r2) / 2, 0, 0, q % 2 ? 0 : 1);
        for (let k = -2; k < 3; k++) if (k) at(b, (b.r1 + b.r2) / 2 + k * 22, 0, 0, 2);
      }
    });
  }
  rtake(e, riv, ev) {
    for (const o of riv) {
      if (o.wr || o.out || o.hid || (o.isNet ? 0 : o.hunt)) continue;
      if (Math.abs(e.x - o.x) < 2.5 && Math.abs(e.z - o.z) < 2.5 && Math.abs(e.y - 0.85 - (o.alt || 0)) < 1.6) {
        if (e.t == 1) {
          if (!(o.dmg > 0.2) || o.isNet) continue;
          o.dmg = Math.max(0, o.dmg - 0.5);
          e.off = 14;
          return true;
        }
        e.off = 14;
        o.cg = (o.cg || 0) + (e.t == 3 ? 2 : 1);
        if (o.nosC > 1.2) o.nosC = 0.5 + this.R();
        ev.push(['rpick', e, o]);
        return true;
      }
    }
    return false;
  }
  along(c) {
    const f = frame(this.T, c.s, F);
    c.x = f.x + f.tz * c.off;
    c.z = f.z - f.tx * c.off;
    c.d = c.off;
    c.yaw = Math.atan2(f.tx, f.tz) + (c.sw || 0);
    c.vx = f.tx * c.v;
    c.vz = f.tz * c.v;
    c.speed = c.v;
    c.ty = f.ty;
  }
  onRamp(c) {
    return this.T.ramps.some(r => c.s > r.s - 14 && c.s < r.s + r.L + 6 && Math.abs(r.d - c.off) < r.w + 1.4);
  }
  // весь поток едет в одну сторону с гонкой
  freeSpawn(P, near) {
    const T_ = this.T,
      R = this.R,
      s = (((P.s + (near ? 60 + R() * 250 : R() < 0.85 ? 190 + R() * 150 : -80 - R() * 20)) % T_.L) + T_.L) % T_.L,
      k = kind(R()),
      tax = (k == 'S' || k == 'M') && R() < 0.24;
    const c = {
      tr: 1,
      k,
      onc: false,
      s,
      off: [-7.4, -2.5, 2.5, 7.4][(R() * 4) | 0],
      v: 14 + R() * 6,
      tv: 15 + R() * 8,
      lc: 3 + R() * 7,
      col: tax ? 0xf2b20c : k == 'B' ? [0xe08a10, 0x2a7fa8, 0xc4262a][(R() * 3) | 0] : COL[(R() * COL.length) | 0],
      tax,
      ...KD[k],
      ghost: 0,
      alt: 0,
      yaw: 0,
      pas: 0,
      ph: 0,
      bk: 0,
    };
    c.lo = c.off;
    this.along(c);
    for (const o of this.cars) if (Math.hypot(o.x - c.x, o.z - c.z) < 15 + o.hl + c.hl) return;
    if (this.onRamp(c) || s > T_.L - 90 || s < 30) return;
    this.cars.push(c);
  }
  // ---------- поток в комнате друзей. Место каждой машины это точная функция общих часов заезда, поэтому у всех в комнате
  // она в одном и том же месте, и слать её по сети не нужно. По сети идёт только «эту сбили». n: густота 1..3, now: секунд от старта
  flowOn(n, now) {
    const T_ = this.T,
      two = !T_.free, // за городом поток встречный и попутный, в городе весь попутный
      N = Math.max(4, Math.floor(T_.L / ([0, 150, 78, 47][n] * (two ? 2 : 1))));
    this.flow = { now, N, st: T_.L / N, v: T_.land ? 25 : 16, gone: new Map(), on: new Map(), out: [], ways: two ? [-1, 1] : [1] };
  }
  // место машины i встречного (w = -1) или попутного потока в секунду t: [s, вбок, скорость, скорость вбок]
  flowAt(w, i, t, o) {
    const Q = this.flow,
      T_ = this.T,
      L = T_.L,
      k = i * 2 + (w > 0 ? 0 : 1),
      a = mix_(k, 2) * 6.283,
      LN = T_.free ? [-7.4, -2.5, 2.5, 7.4] : w > 0 ? [1.5 - HALF, 4.5 - HALF] : [HALF - 1.5, HALF - 4.5],
      s0 = i * Q.st + (mix_(k, 1) - 0.5) * Q.st * 0.35 + w * Q.v * t + 5 * Math.sin(t * 0.13 + a),
      s = ((s0 % L) + L) % L,
      side = q => {
        // время от времени перестраивается: в какую полосу, решает тоже номер машины
        const P_ = 11 + mix_(k, 3) * 8,
          u = (q + 900) / P_ + mix_(k, 4),
          n = Math.floor(u),
          l0 = LN[(mix_(k, n + 9) * LN.length) | 0],
          l1 = LN[(mix_(k, n + 10) * LN.length) | 0],
          m = clamp(((u - n) * P_) / 2.8, 0, 1);
        let d = l0 + (l1 - l0) * m * m * (3 - 2 * m);
        const at = s + w * Q.v * (q - t);
        // трамплин впереди: объезжает заранее и возвращается после
        for (const r of T_.ramps) {
          let g = (((r.s + r.L / 2 - at) % L) + L * 1.5) % L - L / 2;
          g = Math.abs(g) - r.L / 2;
          if (g > 70) continue;
          const alt = LN.reduce((b, x) => (Math.abs(x - r.d) > Math.abs(b - r.d) ? x : b), LN[0]),
            e = clamp((70 - g) / 40, 0, 1),
            c = clamp((r.w + 2.6 - Math.abs(d - r.d)) / 1.4, 0, 1);
          d += (alt - d) * e * e * (3 - 2 * e) * c;
        }
        return d;
      };
    const d = side(t);
    o[0] = s;
    o[1] = d;
    o[2] = w * Q.v + 0.65 * Math.cos(t * 0.13 + a);
    o[3] = (side(t + 0.1) - d) * 10;
    return o;
  }
  flowStep(dt, P) {
    const Q = this.flow,
      T_ = this.T,
      L = T_.L,
      t = Q.now(),
      o = this.fo || (this.fo = [0, 0, 0, 0]);
    this.flowTick = (this.flowTick || 0) + 1;
    for (const w of Q.ways) {
      const u = w * Q.v * t,
        i0 = Math.ceil((P.s - 105 - u) / Q.st),
        i1 = Math.floor((P.s + 340 - u) / Q.st);
      for (let q = i0; q <= i1; q++) {
        const i = ((q % Q.N) + Q.N) % Q.N,
          id = i * 2 + (w > 0 ? 0 : 1),
          s0 = i * Q.st;
        // на решётке и сразу за ней на старте пусто
        if (s0 < 150 || s0 > L - 60) continue;
        let c = Q.on.get(id);
        if (c?.wr) {
          Q.on.delete(id);
          Q.gone.set(id, t);
          if (!c.rx) Q.out.push([id, ...c.b.v, c.b.w[1]]); // сбили у нас: у друзей она тоже отлетит
          continue;
        }
        const g = Q.gone.get(id);
        if (g != null && t - g < 45) continue;
        this.flowAt(w, i, t, o);
        if (!c) {
          // сбитая возвращается в поток только там, где её появления не видно
          const e = (((o[0] - P.s) % L) + L * 1.5) % L - L / 2;
          if (g != null && Math.abs(e) < 260) continue;
          Q.gone.delete(id);
          const r = mix_(id, 5),
            k = T_.free || T_.land ? kind(r) : r < 0.7 ? 'S' : r < 0.93 ? 'V' : 'B',
            tax = !T_.land && k == 'S' && mix_(id, 6) < 0.24,
            B = [0xc98a10, 0x2a6d8a, 0xb3261e];
          c = { tr: 1, k, onc: w < 0, ni: id, s: 0, d: 0, ln: 0, off: 0, lo: 0, v: 0, tv: 0, lc: 99, fast: 1, col: tax ? 0xf2b20c : k == 'B' ? B[(mix_(id, 7) * 3) | 0] : COL[(mix_(id, 7) * COL.length) | 0], tax, ...KD[k], ghost: 0, alt: 0, yaw: 0, pas: 0, ph: 0, bk: 0 };
          Q.on.set(id, c);
          this.cars.push(c);
        }
        c.see = this.flowTick;
        c.s = o[0];
        c.off = c.lo = c.d = c.ln = o[1];
        c.v = o[2];
        c.ax = 0;
        c.ph = (c.ph + (Math.abs(c.v) * dt) / 0.34) % 6.2832;
        c.rpm = 1150 + (Math.abs(c.v) % 7.5) * 210 + Math.abs(c.v) * 45;
        const e = Math.atan2(o[3], Math.abs(c.v));
        if (T_.free) {
          c.sw = e;
          this.along(c);
          c.y = T_.gy(c.x, c.z);
        } else {
          c.sw = e * w;
          this.pose(c);
        }
      }
    }
    for (let n = this.cars.length - 1; n >= 0; n--) {
      const c = this.cars[n];
      if (c.ni == null || c.wr || c.see === this.flowTick) continue;
      Q.on.delete(c.ni);
      this.cars.splice(n, 1);
    }
  }
  // друг сбил машину потока: у нас она отлетает так же
  flowHit([id, vx, vy, vz, wy]) {
    const Q = this.flow;
    if (!Q || Q.gone.has(id)) return;
    const c = Q.on.get(id);
    Q.gone.set(id, Q.now());
    if (!c || c.wr) return;
    Q.on.delete(id);
    c.rx = 1;
    const b = this.wreck(c),
      v = Math.hypot(vx, vz) || 1;
    b.v[0] = vx;
    b.v[1] = vy;
    b.v[2] = vz;
    b.w[1] = wy;
    b.p[1] += 0.03;
    this.hurt(c, c.x - (vx / v) * c.hl * 0.9, b.p[1], c.z - (vz / v) * c.hl * 0.9, Math.min(24, v), vx / v, vz / v);
    (this.pend || (this.pend = [])).push(['far', c, c]);
  }
  // поставить одну машину в нужное место: для проверок и снимков
  civ1(k, s, d = 0, col = COL[0]) {
    const c = { tr: 1, k, onc: false, s, off: d, lo: d, d, ln: d, v: 0, tv: 0, lc: 99, fast: 1, col, tax: false, ...KD[k], ghost: 0, alt: 0, yaw: 0, pas: 0, ph: 0, bk: 0, still: 1 };
    if (this.T.free) (this.along(c), (c.y = this.T.gy(c.x, c.z)));
    else this.pose(c);
    this.cars.push(c);
    return c;
  }
  drive(c, dt, P, riv) {
    const T_ = this.T;
    let tgt = c.tv,
      stop = 1e9;
    const fx_ = Math.sin(c.yaw),
      fz = Math.cos(c.yaw);
    for (const o of [P, ...riv, ...this.cars]) {
      if (o === c || o.hid) continue;
      const dx = o.x - c.x,
        dz = o.z - c.z,
        a = dx * fx_ + dz * fz,
        l = dx * fz - dz * fx_;
      if (a > 0 && a < 34 && Math.abs(l) < (o.hw || 1) + c.hw + 0.25) {
        const v = (o.vx || 0) * fx_ + (o.vz || 0) * fz;
        if (v < c.v + 1) stop = Math.min(stop, a - c.hl - (o.hl || 2.3) - 1.8);
      }
    }
    if (stop < 1e8) tgt = Math.min(tgt, Math.sqrt(Math.max(0, stop) * 9));
    const a = clamp((tgt - c.v) * 2.4, -8.5, 2.6);
    c.v = Math.max(0, c.v + a * dt);
    c.bk += ((a < -1.2 || c.v < 0.4 ? 1 : 0) - c.bk) * Math.min(1, dt * 9);
    c.ph = (c.ph + (c.v * dt) / 0.34) % 6.2832;
    c.rpm = 1150 + (c.v % 7.5) * 210 + c.v * 45;
    c.ax = a;
    c.s = (c.s + c.v * dt) % T_.L;
    c.lc -= dt;
    if (c.lc < 0 || (stop < 14 && c.lc < 4)) {
      c.lc = 5 + this.R() * 9;
      const n = c.lo + (this.R() < 0.5 ? -4.95 : 4.95);
      if (Math.abs(n) < 8 && !this.cars.some(o => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 15)) c.lo = n;
    }
    // трамплин впереди: объезжает
    for (const r of T_.ramps) {
      const q = r.s - c.s;
      if (q > 0 && q < 60 && Math.abs(r.d - c.lo) < r.w + 1.5) {
        c.lo =
          [-7.4, -2.5, 2.5, 7.4].filter(d => Math.abs(d - r.d) > r.w + 1.4).sort((a, b) => Math.abs(a - c.off) - Math.abs(b - c.off))[0] ??
          c.lo;
        break;
      }
    }
    {
      const dx = P.x - c.x,
        dz = P.z - c.z,
        b = -(dx * fx_ + dz * fz),
        l = dx * fz - dz * fx_;
      if (b > 4 && b < 34 && Math.abs(l) < 2.4 && P.speed > c.v + 12 && !c.scared && !P.wr) {
        c.scared = 1;
        c.lo = clamp(c.off + (l > 0 ? -1.7 : 1.7), -8.3, 8.3);
        if (this.R() < 0.6) this.ev.push(['horn', c]);
      }
    }
    const e = clamp((c.lo - c.off) * 1.4, -2.4, 2.4) * Math.min(1, c.v / 6);
    c.off += e * dt;
    c.sw = (c.sw || 0) + (clamp(Math.atan2(e, Math.max(c.v, 4)), -0.25, 0.25) - (c.sw || 0)) * Math.min(1, dt * 6);
    this.along(c);
  }
  freeUpd(dt, P, riv, ev, go, cam) {
    const T_ = this.T,
      W = this.W;
    if (this.max > 0 && go) {
      this.next -= dt;
      if (this.cars.filter(c => !c.wr && !c.still && !c.dead).length < this.max && this.next < 0) {
        for (let k = 0; k < (this.t < 0.6 ? 6 : 2); k++) this.spawn(P, this.t < 1);
        this.next = 0.15;
      }
    }
    const fx_ = Math.sin(P.yaw),
      fz = Math.cos(P.yaw);
    for (let n = this.cars.length - 1; n >= 0; n--) {
      const c = this.cars[n];
      if (c.wr) continue; // сбитые считает crash()
      if (!c.still && c.ni == null) {
        this.drive(c, dt, P, riv);
        c.y = T_.gy(c.x, c.z);
      }
      const dx = c.x - P.x,
        dz = c.z - P.z,
        D = Math.hypot(dx, dz),
        a = dx * fx_ + dz * fz;
      if (c.ni == null && (D > 345 || a < -115 || (c.gone && D > 70))) {
        this.cars.splice(n, 1);
        continue;
      }
      {
        const m = Math.abs(c.d) > 24;
        if (!m || (c.lk = (c.lk || 0) - dt) < 0) {
          c.lk = 0.4;
          const l = m ? locate(T_, c.x, c.z) : locate(T_, c.x, c.z, c.s);
          c.s = l.s;
          c.d = Math.abs(l.d) > 30 || Math.hypot(c.x - T_.x[l.i], c.z - T_.z[l.i]) > 30 ? 99 : l.d;
        }
      }
      if (!go) continue;
      const l = Math.abs(dx * fz - dz * fx_);
      if (!c.dead && !c.still && !P.wr) {
        if (c.pa > 0 && a <= 0 && l < c.hw + 2.1 && P.speed - (c.vx * fx_ + c.vz * fz) > 12 && (P.alt || 0) < 1) ev.push(['near', c]);
        c.pa = a;
      }
    }
    this.crash(dt, P, riv, ev, go, cam);
    if (go && !P.wr) {
      for (const p of W.panes || [])
        if (!p.off)
          for (const o of [P, ...riv]) {
            const dx = p.x - o.x,
              dz = p.z - o.z;
            if (Math.abs(dx) > 6 || Math.abs(dz) > 6 || o.wr || o.hid || o.fan > 0) continue;
            const a = dx * p.nx + dz * p.nz,
              l = dx * p.nz - dz * p.nx;
            if (Math.abs(a) < 2.3 && Math.abs(l) < p.w + 0.8 && (o.alt || 0) < 3) {
              W.crack(p);
              ev.push(['glass', p, Math.hypot(o.vx, o.vz), o === P, o]);
            }
          }
    }
  }
  // прохожие идут по тротуару и заранее отскакивают в подъезд, когда рядом летит машина
  walkers(dt, P, riv, cam) {
    const G = this.T.gr,
      R = this.R;
    if (!this.ped) {
      this.ped = Array.from({ length: 30 }, () => ({ on: 0, t: R() * 6 }));
      const mt = k => fx(new T.MeshStandardMaterial({ roughness: 0.85, vertexColors: true }), { key: 'std' }),
        mk = (g, n) => {
          const o = new T.InstancedMesh(g, mt(), n);
          o.setColorAt(0, C.set(0));
          o.frustumCulled = false;
          o.castShadow = true;
          o.layers.set(2);
          o.count = 0;
          this.W.group.parent?.add(o);
          return o;
        };
      const { torso, head, leg, arm, hand } = man();
      this.pm3 = [mk(torso, 30), mk(head, 30), mk(leg, 60), mk(arm, 60), mk(hand, 60)];
    }
    const cx = cam.position.x,
      cz = cam.position.z,
      D_ = cam.matrixWorld.elements,
      dx0 = -D_[8],
      dz0 = -D_[10];
    let n = 0;
    const COLS = [0x8c2f2f, 0x2b4470, 0xb08a3c, 0x3f6350, 0xcfc8ba, 0x23262b, 0xa35f36, 0x54466b, 0x54565a],
      SK = [0x8a5f48, 0x9b7159, 0xc99b7c, 0x5a3b2a];
    const T_ = this.T,
      pos = w => {
        const f = frame(T_, w.s, F),
          d = w.sd * w.o;
        w.x = f.x + f.tz * d;
        w.z = f.z - f.tx * d;
        w.y0 = Math.atan2(f.tx, f.tz);
        w.nx = f.tz * w.sd;
        w.nz = -f.tx * w.sd;
        w.zi = f.i;
      },
      LD = this.W.walk, // открытая карта: ходят вдоль домов за оградой и по пляжу
      okp = w =>
        LD ? w.s > 60 && w.s < T_.L - 90 && LD(w.x, w.z, w.s) :
        /^(down|biz|mid|mid2|old|neon|shop|stad|sleep|uni|tech|sea)$/.test(G.zAt(w.zi)) && this.ok(w.x, w.z) && w.s > 60 && w.s < T_.L - 90;
    for (const w of this.ped) {
      if (!w.on) {
        if (R() < 0.25) continue;
        w.s = (((P.s - 20 + R() * 170) % T_.L) + T_.L) % T_.L;
        w.sd = R() < 0.5 ? 1 : -1;
        const wi = Math.floor(w.s / T_.ds) % T_.N;
        w.o = LD ? (w.sd > 0 ? T_.wl : T_.wr)[wi] + 1.6 + R() * 1.6 + (R() < 0.3 ? R() * 46 : 0) : G.wl[wi] - 0.75;
        pos(w);
        if (!okp(w) || Math.hypot(w.x - cx, w.z - cz) < (this.t < 1 ? 8 : 34)) continue;
        w.on = 1;
        w.dr = R() < 0.5 ? 1 : -1;
        w.sp = 1.1 + R() * 0.6;
        w.c = COLS[(R() * 9) | 0];
        w.c2 = [0x1c2230, 0x3a3f48, 0x5a4a3a, 0x20304a][(R() * 4) | 0];
        w.sk = SK[(R() * 4) | 0];
        w.h = 0;
        w.hid = 0;
        w.S = 0.93 + R() * 0.14;
      }
      w.t += dt;
      let run = 0;
      if (!w.hid)
        for (const o of [P, ...riv, ...this.cars]) {
          if (o.hid || o.out) continue;
          const dx = w.x - o.x,
            dz = w.z - o.z,
            d = Math.hypot(dx, dz),
            v = Math.hypot(o.vx || 0, o.vz || 0);
          if (v > 5 && d < 7 + v * 0.85 && dx * o.vx + dz * o.vz > -v * 2 && (LD ? d < 5 || Math.abs(o.d || 0) > w.o - 4 : walk(o.x + o.vx * 0.55, o.z + o.vz * 0.55) > -2.2)) {
            run = 1;
            break;
          }
        }
      if (run) w.hid = 3 + R() * 2;
      if (w.hid > 0) {
        w.hid -= dt;
        w.h = w.hid > 0.35 ? Math.min(2.6, w.h + dt * 8.5) : Math.max(0, w.h - dt * 7.5);
        if (w.hid <= 0) {
          w.hid = 0;
          w.h = 0;
        }
      } else {
        const s = w.sp * w.dr * dt;
        w.s += s;
        pos(w);
        if (!okp(w)) {
          w.s -= s * 2;
          pos(w);
          w.dr *= -1;
        }
      }
      const X = w.x + w.nx * w.h,
        Z = w.z + w.nz * w.h,
        dx = X - cx,
        dz = Z - cz,
        d = Math.hypot(dx, dz);
      if (d > 150) {
        w.on = 0;
        continue;
      }
      if ((w.h >= 2.3 && !LD) || dx * dx0 + dz * dz0 < -3) continue;
      const ry = w.hid ? Math.atan2(w.nx, w.nz) : w.y0 + (w.dr > 0 ? 0 : Math.PI),
        y = LD ? this.W.hAt(X, Z) : G.gy(w.x, w.z),
        k = w.hid ? 13 : w.sp * 4.6,
        sw = Math.sin(w.t * k) * (w.hid ? 0.9 : 0.5);
      q.setFromAxisAngle(Y, ry);
      M.compose(p.set(X, y + Math.abs(Math.sin(w.t * k)) * 0.03, Z), q, s1.set(w.S, w.S, w.S));
      s1.set(1, 1, 1);
      const [A, B, L, H, K] = this.pm3;
      A.setMatrixAt(n, M);
      A.setColorAt(n, C.set(w.c));
      B.setMatrixAt(n, M);
      B.setColorAt(n, C.set(w.sk));
      for (const s of [0, 1]) {
        const sg = s ? 1 : -1;
        L.setMatrixAt(n * 2 + s, M4b.copy(M).multiply(M4c.makeRotationX(sw * sg).setPosition(sg * 0.085, 0.86, 0)));
        L.setColorAt(n * 2 + s, C.set(w.c2));
        H.setMatrixAt(n * 2 + s, M4b.copy(M).multiply(M4c.makeRotationX(-sw * sg * 0.8).setPosition(sg * 0.2, 1.385, 0)));
        H.setColorAt(n * 2 + s, C.set(w.c));
        K.setMatrixAt(n * 2 + s, M4b);
        K.setColorAt(n * 2 + s, C.set(w.sk));
      }
      n++;
    }
    this.pm3.forEach((o, i) => {
      o.count = i > 1 ? n * 2 : n;
      o.visible = n > 0;
      if (n) {
        o.instanceMatrix.needsUpdate = true;
        o.instanceColor.needsUpdate = true;
      }
    });
  }
  // где стоит машина: сбитая берёт место у своего тела
  at4(c, M) {
    if (c.wr) {
      const Q = c.b.q,
        P = c.b.p;
      q.set(Q[0], Q[1], Q[2], Q[3]);
      p.set(0, c.b.cy, 0).applyQuaternion(q);
      return M.compose(p.set(P[0] - p.x, P[1] - p.y, P[2] - p.z), q, s1);
    }
    q.setFromEuler(EU.set(-Math.atan((c.ty || 0) * Math.cos(c.ya || 0)), c.yaw, 0, 'YXZ'));
    return M.compose(p.set(c.x, c.y || 0, c.z), q, s1);
  }
  // удар по обычной машине: вмятина, фары, стёкла, оторванные детали. x y z место удара, v скорость
  hurt(c, x, y, z, v, nx = 0, nz = 0) {
    if (v < 2.5 || (c.wnt > this.t && v < c.wnv * 1.25)) return;
    c.wnt = this.t + 0.16;
    c.wnv = v;
    const L = wound(c, this.at4(c, MW), x, y, z, v),
      b = c.b,
      R = this.R,
      pd = this.pend || (this.pend = []);
    for (const [t, k] of L) {
      if (t == 'p' && this.SO?.B) {
        const s = 0.5 + v * 0.05;
        this.CV?.tear(this.SO.B, c, k, MW, [b.v[0] - nx * v * 0.2 + (R() - 0.5) * 2, Math.max(0, b.v[1]) + (k == PT.hood ? 3.2 : 1.4) * s, b.v[2] - nz * v * 0.2 + (R() - 0.5) * 2], [(R() - 0.5) * 7 * s + b.w[0], (R() - 0.5) * 6 * s + b.w[1], (R() - 0.5) * 7 * s + b.w[2]]);
      }
      pd.push(['civ', c, t, k, x, y, z, v]);
    }
  }
  draw(cam) {
    {
      const cx = cam.position.x,
        cz = cam.position.z,
        X = -cam.matrixWorld.elements[8],
        Z = -cam.matrixWorld.elements[10];
      this.PL.forEach((l, t) => {
        const o = this.pm[t],
          N = o.instanceMatrix.count;
        let k = 0;
        for (const e of l) {
          if (e.ob && !this.O.obs && !e.st) continue;
          const dx = e.x - cx,
            dz = e.z - cz;
          if (Math.abs(dx) > 170 || Math.abs(dz) > 170 || dx * X + dz * Z < -10) continue;
          if (k >= N) break;
          o.setMatrixAt(k++, e.m);
        }
        o.count = k;
        o.visible = k > 0;
        if (k) o.instanceMatrix.needsUpdate = true;
      });
    }
    const CV = this.CV,
      fx_ = -cam.matrixWorld.elements[8],
      fz = -cam.matrixWorld.elements[10],
      cx = cam.position.x,
      cz = cam.position.z;
    let nb = 0;
    const pol = 0.5 + 0.5 * Math.sin(this.t * 22) > 0.5;
    CV.begin(Math.min(0.1, Math.max(0, this.t - (this.td || 0))));
    this.td = this.t;
    for (const c of this.cars) {
      const dx = c.x - cx,
        dz = c.z - cz,
        d = Math.hypot(dx, dz);
      if (d > 330 || dx * fx_ + dz * fz < -14) continue;
      this.at4(c, M);
      put_(CV, c, M, d);
      if (c.pol && nb < 22)
        for (const s of [-1, 1]) {
          this.bar.setMatrixAt(nb, M.clone().multiply(new T.Matrix4().makeTranslation(s * 0.27, c.h + 0.06, -0.25)));
          this.bar.setColorAt(nb++, s > 0 == pol ? C.setRGB(6, 0.1, 0.1) : C.setRGB(0.1, 0.35, 7));
        }
    }
    for (const c of this.parked) {
      if (c.off) continue;
      const dx = c.x - cx,
        dz = c.z - cz;
      if (Math.abs(dx) > 150 || Math.abs(dz) > 150) continue;
      const d = Math.hypot(dx, dz);
      if (d > 150 || dx * fx_ + dz * fz < -14) continue;
      CV.put(c.k, c.mx, c.c, d, 0, 0, EMPTY, c.pl);
    }
    CV.end();
    this.bar.count = nb;
    if (nb) {
      this.bar.instanceMatrix.needsUpdate = this.bar.instanceColor.needsUpdate = true;
    }
  }
}
