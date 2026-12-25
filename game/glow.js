// Свет в окнах меню: тот же почерк, что у карты и шкалы скорости в гонке (hud.js). Светящаяся линия с белым ядром, шкала с засечками, искры.
// Искры и звёздочки летят на одном холсте поверх окон, картинки для них нарисованы заранее, поэтому кадру это почти ничего не стоит
import { calm } from './glass.js';

const TAU = Math.PI * 2,
  VIO = [160, 70, 255],
  PNK = [255, 70, 240],
  HOT = [255, 150, 70],
  rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`,
  rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

// светящаяся линия: широкий слабый свет, свет поуже и белое ядро. path рисует саму линию, u точек в 1rem, k толщина
export function glowLine(x, path, u, k = 1, col = VIO, core = '#f3e6ff') {
  x.lineCap = x.lineJoin = 'round';
  for (const [w, c] of [[2.6, rgba(col, 0.16)], [1.5, rgba(col, 0.26)], [0.8, rgba(col, 0.75)], [0.34, core]]) {
    x.strokeStyle = c;
    x.lineWidth = w * u * k;
    x.beginPath();
    path(x);
    x.stroke();
  }
}

// шкала как у спидометра: дуга 270 градусов, засечки, набранное горит, стрелка. v от 0 до 1, R радиус в rem
export function dial(cv, v, R) {
  const u = rem(),
    k = devicePixelRatio || 1,
    S = (R * 2 + 3) * u,
    x = cv.getContext('2d'),
    c = S / 2,
    r = R * u,
    a0 = Math.PI * 0.75,
    A = Math.PI * 1.5,
    e = a0 + A * v,
    q = R / 10.8,
    at = (a, p, z) => {
      x.moveTo(c + Math.cos(a) * p, c + Math.sin(a) * p);
      x.lineTo(c + Math.cos(a) * z, c + Math.sin(a) * z);
    };
  cv.width = cv.height = Math.round(S * k);
  cv.style.width = cv.style.height = S / u + 'rem';
  x.scale(k, k);
  x.strokeStyle = 'rgba(255,255,255,.4)';
  x.lineWidth = 0.11 * u;
  x.beginPath();
  x.arc(c, c, r, a0, a0 + A);
  for (let i = 0; i <= 50; i++) if (i % 5) at(a0 + (A * i) / 50, r - 0.55 * u * q, r);
  x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.95)';
  x.lineWidth = 0.2 * u;
  x.beginPath();
  for (let i = 0; i <= 10; i++) at(a0 + (A * i) / 10, r - 1.25 * u * q, r);
  x.stroke();
  const g = x.createConicGradient(Math.PI * 0.72, c, c);
  for (const [p, h] of [[0, '#5a1cff'], [0.4, '#a035ff'], [0.72, '#ff3cf0'], [0.78, '#ff3cf0'], [1, '#5a1cff']]) g.addColorStop(p, h);
  x.strokeStyle = 'rgba(255,255,255,.1)';
  x.lineWidth = 0.5 * u * q;
  x.beginPath();
  x.arc(c, c, r - 1.95 * u * q, a0, a0 + A);
  x.stroke();
  x.strokeStyle = g;
  x.lineCap = 'round';
  if (v > 0.002)
    for (const [w, al] of [[2.1, 0.16], [1.25, 0.28], [0.5, 1]]) {
      x.globalAlpha = al;
      x.lineWidth = w * u * q;
      x.beginPath();
      x.arc(c, c, r - 1.95 * u * q, a0, e);
      x.stroke();
    }
  x.globalAlpha = 1;
  // где кончилась горящая часть: отсюда летят искры
  return [(c + Math.cos(e) * (r - 1.95 * u * q)) / u, (c + Math.sin(e) * (r - 1.95 * u * q)) / u];
}

// маленькая шкала вокруг номера ступени: n из трёх частей горят. Рисуется в самой кнопке
export const ring = (n, boss) => {
  const P = TAU * 41 * 0.75,
    c = (r, w, s, d = '', o = '') => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${s}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ''} transform="rotate(135 50 50)"${o}/>`,
    T = TAU * 47 * 0.75,
    lit = n ? `${((P * n) / 3).toFixed(1)} 999` : '';
  let s = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="dk" cx="50" cy="50" r="38"/>`;
  s += c(47, 5, 'currentColor', Array.from({ length: 31 }, () => '.9 ' + (T / 30 - 0.9).toFixed(2)).join(' ') + ' 0 999', ' class="tk"');
  s += c(41, 2, 'currentColor', P.toFixed(1) + ' 999', ' class="bg"');
  if (lit) s += c(41, 11, 'url(#xgl)', lit, ' opacity=".2"') + c(41, 6.5, 'url(#xgl)', lit, ' opacity=".35"') + c(41, 3, boss ? '#ff9ab0' : '#f0dcff', lit);
  s += c(41, 9, 'url(#xgl)', P.toFixed(1) + ' 999', ' class="sl"') + c(41, 3, '#fff', P.toFixed(1) + ' 999', ' class="sl z"');
  return s + '</svg>';
};

// ---------- искры
const star = (c, k = 64) => {
  // четырёхлучевая звёздочка: два тонких луча и мягкий свет
  const e = document.createElement('canvas'),
    x = e.getContext('2d'),
    h = k / 2;
  e.width = e.height = k;
  const g = x.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.1, rgba(c, 0.85));
  g.addColorStop(0.34, rgba(c, 0.2));
  g.addColorStop(1, rgba(c, 0));
  x.globalCompositeOperation = 'lighter';
  x.fillStyle = g;
  x.fillRect(0, 0, k, k);
  for (const [w, t] of [[k, k * 0.045], [k * 0.045, k]]) {
    const q = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    q.addColorStop(0, 'rgba(255,255,255,1)');
    q.addColorStop(0.4, rgba(c.map(v => (v + 255) / 2), 0.55));
    q.addColorStop(1, rgba(c, 0));
    x.save();
    x.translate(h, h);
    x.scale(w / 2, t / 2);
    x.fillStyle = q;
    x.fillRect(-1, -1, 2, 2);
    x.restore();
  }
  return e;
};
const dash = c => {
  // летящая искра: штрих, яркий спереди
  const e = document.createElement('canvas'),
    x = e.getContext('2d');
  e.width = 64;
  e.height = 12;
  const g = x.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, rgba(c, 0));
  g.addColorStop(0.7, rgba(c, 0.9));
  g.addColorStop(1, 'rgba(255,255,255,1)');
  x.fillStyle = g;
  x.beginPath();
  x.ellipse(32, 6, 32, 2.2, 0, 0, TAU);
  x.fill();
  return e;
};

export class Fx {
  constructor() {
    const e = (this.e = document.createElement('canvas'));
    e.id = 'xfx';
    e.setAttribute('aria-hidden', 'true');
    document.body.append(e);
    this.x = e.getContext('2d');
    this.P = [];
    this.S = new Map(); // откуда летят: имя → функция(dt, u)
    this.t = 0;
    this.C = [VIO, PNK, HOT];
    this.last = 0;
    this.clean = true;
    if (calm) return;
    this.st = this.C.map(c => star(c));
    this.da = this.C.map(c => dash(c));
    const go = n => {
      requestAnimationFrame(go);
      const dt = Math.min(0.05, (n - this.last) / 1000);
      this.last = n;
      if (document.visibilityState == 'visible') this.tick(dt);
    };
    requestAnimationFrame(go);
  }
  // звёздочка: вспыхнула и погасла на месте
  star(x, y, c = 0, s = 1) {
    if (this.P.length < 90) this.P.push({ k: 0, x, y, vx: 0, vy: 0, t: 0, L: 0.35 + Math.random() * 0.5, s: s * (0.7 + Math.random() * 0.9), c, r: Math.random() * 0.5 });
  }
  // искра: летит и падает
  spark(x, y, vx, vy, c = 0, s = 1, L = 0.5) {
    if (this.P.length < 90) this.P.push({ k: 1, x, y, vx, vy, t: 0, L: L * (0.6 + Math.random() * 0.6), s, c, r: 0 });
  }
  burst(x, y, n = 8, v = 22, c = 1) {
    if (calm) return;
    const u = rem();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        q = v * u * (0.3 + Math.random() * 0.7);
      this.spark(x, y, Math.cos(a) * q, Math.sin(a) * q - 5 * u, i % 3 ? c : 0, 0.9, 0.45);
    }
    this.star(x, y, c, 1.8);
  }
  tick(dt) {
    const u = (this.u = this.t % 0.5 < dt || !this.u ? rem() : this.u);
    this.t += dt;
    for (const f of this.S.values()) f(dt, u);
    const P = this.P,
      e = this.e,
      x = this.x,
      k = Math.min(1.5, devicePixelRatio || 1);
    if (!P.length) {
      if (!this.clean) x.setTransform(1, 0, 0, 1, 0, 0), x.clearRect(0, 0, e.width, e.height), (this.clean = true), (e.style.display = 'none');
      return;
    }
    const W = Math.round(innerWidth * k),
      H = Math.round(innerHeight * k);
    if (e.width != W || e.height != H) (e.width = W), (e.height = H);
    if (this.clean) e.style.display = 'block';
    this.clean = false;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, H);
    x.globalCompositeOperation = 'lighter';
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      if ((p.t += dt) >= p.L) {
        P[i] = P[P.length - 1];
        P.pop();
        continue;
      }
      const f = p.t / p.L;
      if (p.k) {
        p.vx *= 1 - 1.7 * dt;
        p.vy += 30 * u * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const v = Math.hypot(p.vx, p.vy),
          a = Math.atan2(p.vy, p.vx),
          w = (0.5 + Math.min(2.2, v / (13 * u))) * u * p.s * k,
          h = 0.32 * u * p.s * k;
        x.globalAlpha = Math.min(1, (1 - f) * 1.8);
        x.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), p.x * k, p.y * k);
        x.drawImage(this.da[p.c], -w / 2, -h / 2, w, h);
      } else {
        const g = Math.sin(f * Math.PI),
          s = 2.1 * u * p.s * (0.45 + 0.55 * g) * k,
          a = p.r + p.t * 0.9;
        x.globalAlpha = g;
        x.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), p.x * k, p.y * k);
        x.drawImage(this.st[p.c], -s / 2, -s / 2, s, s);
      }
    }
    x.globalAlpha = 1;
  }
}
