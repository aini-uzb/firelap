// Плитки: светящееся цветное стекло с белым знаком, как заряды у бампера в Blur. Правила: docs/ui-fire.md
// Рисуются один раз в картинку, поэтому свечение в кадре ничего не стоит. Знаки способностей те же и на дороге, и в приборах, и в справочнике.
const TAU = Math.PI * 2,
  Q = Math.PI / 2;
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)),
  css = (c, a = 1) => `rgba(${c.map(v => Math.round(Math.max(0, Math.min(255, v)))).join()},${a})`,
  mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const WHITE = [255, 255, 255],
  INK = [12, 10, 36];

// ---------- знаки: поле от -100 до 100, вверх значит вперёд. Крупная сплошная форма, скруглённые углы, просветы не тоньше 12
const kit = x => {
  x.lineJoin = x.lineCap = 'round';
  x.fillStyle = x.strokeStyle = '#fff';
  const K = {
    // многоугольник со скруглёнными углами: обводка той же краской
    P(r, ...p) {
      x.beginPath();
      for (let i = 0; i < p.length; i += 2) i ? x.lineTo(p[i], p[i + 1]) : x.moveTo(p[i], p[i + 1]);
      x.closePath();
      x.fill();
      if (r) {
        x.lineWidth = r * 2;
        x.stroke();
      }
    },
    L(w, ...p) {
      x.lineWidth = w;
      x.beginPath();
      for (let i = 0; i < p.length; i += 2) i ? x.lineTo(p[i], p[i + 1]) : x.moveTo(p[i], p[i + 1]);
      x.stroke();
    },
    D(X, Y, r) {
      x.beginPath();
      x.arc(X, Y, r, 0, TAU);
      x.fill();
    },
    A(r, a, b, w, X = 0, Y = 0) {
      x.lineWidth = w;
      x.beginPath();
      x.arc(X, Y, r, a, b);
      x.stroke();
    },
    cut(f) {
      x.save();
      x.globalCompositeOperation = 'destination-out';
      f();
      x.restore();
    },
    at(X, Y, r, s, f) {
      x.save();
      x.translate(X, Y);
      x.rotate(r);
      x.scale(s, s);
      f();
      x.restore();
    },
    path(f, w) {
      x.beginPath();
      f(x);
      if (w) {
        x.lineWidth = w;
        x.stroke();
      } else x.fill();
    },
  };
  return K;
};
// снаряд очереди: острый нос, хвост отдельно
const bolt_ = K => {
  K.P(6, 0, -58, 17, -26, 17, 22, -17, 22, -17, -26);
  K.P(4, -13, 40, 13, 40, 0, 66);
};
export const GLYPH = [
  // 0 очередь: столько снарядов, сколько осталось
  (K, n = 3) => {
    const L = n == 1 ? [[0, 0, 1.35]] : n == 2 ? [[-36, 8, 1.15], [36, -8, 1.15]] : [[-62, 20, 1], [0, -4, 1], [62, -28, 1]];
    for (const [a, b, s] of L) K.at(a, b, 0, s, () => bolt_(K));
  },
  // 1 таран: бычья голова
  K => {
    for (const s of [1, -1])
      K.path(x => {
        x.moveTo(s * 24, -30);
        x.bezierCurveTo(s * 76, -24, s * 102, -54, s * 86, -100);
        x.bezierCurveTo(s * 76, -72, s * 56, -64, s * 20, -66);
        x.closePath();
      });
    K.P(8, -30, -54, 30, -54, 44, -14, 28, 34, 16, 82, -16, 82, -28, 34, -44, -14);
    for (const s of [1, -1]) K.P(3, s * 46, -28, s * 70, -14, s * 44, 0);
    K.cut(() => {
      for (const s of [1, -1]) {
        K.P(2, s * 12, 2, s * 32, -10, s * 28, 6);
        K.D(s * 9, 66, 6);
      }
      K.L(8, 0, -44, 0, -18);
    });
  },
  // 2 разряд
  K => {
    K.P(6, 22, -92, -46, 12, -8, 12, -24, 92, 50, -22, 10, -22);
    for (const s of [1, -1]) {
      K.A(84, s > 0 ? -0.62 : Math.PI - 0.18, s > 0 ? 0.18 : Math.PI + 0.62, 13);
    }
  },
  // 3 аптечка
  K => {
    K.P(12, -20, -74, 20, -74, 20, -20, 74, -20, 74, 20, 20, 20, 20, 74, -20, 74, -20, 20, -74, 20, -74, -20, -20, -20);
  },
  // 4 мина
  K => {
    for (let i = 0; i < 8; i++) K.at(0, 0, (i * TAU) / 8, 1, () => K.P(5, -9, -52, -3, -90, 3, -90, 9, -52));
    K.D(0, 0, 60);
    K.cut(() => {
      K.A(36, 0, TAU, 12);
    });
    K.D(0, 0, 13);
  },
  // 5 щит: контур и заряженная половина
  K => {
    const s = (x, k) => {
      x.moveTo(0, -92 * k);
      x.bezierCurveTo(26 * k, -74 * k, 50 * k, -66 * k, 74 * k, -66 * k);
      x.bezierCurveTo(78 * k, 10 * k, 50 * k, 62 * k, 0, 94 * k);
      x.bezierCurveTo(-50 * k, 62 * k, -78 * k, 10 * k, -74 * k, -66 * k);
      x.bezierCurveTo(-50 * k, -66 * k, -26 * k, -74 * k, 0, -92 * k);
      x.closePath();
    };
    K.path(x => s(x, 0.96), 15);
    K.path(x => {
      x.moveTo(0, -58);
      x.bezierCurveTo(16, -48, 32, -43, 46, -42);
      x.bezierCurveTo(46, 6, 30, 38, 0, 60);
      x.closePath();
    });
  },
  // 6 волна: полный круг во все стороны
  K => {
    K.D(0, 0, 22);
    K.A(50, 0, TAU, 15);
    for (let i = 0; i < 4; i++) K.A(85, i * Q + 0.2, i * Q + Q - 0.2, 15);
  },
  // 7 гроза
  K => {
    K.D(-44, -30, 34);
    K.D(2, -50, 42);
    K.D(50, -28, 32);
    K.P(6, -48, -26, 52, -26, 52, -4, -48, -4);
    K.cut(() => K.P(9, 28, -30, -26, 44, 4, 44, -10, 104, 54, 16, 22, 16, 38, -30));
    K.P(4, 20, -16, -14, 38, 12, 38, 0, 88, 42, 22, 14, 22, 28, -16);
  },
  // 8 воронка
  K => {
    for (let q = 0; q < 3; q++)
      K.at(0, 0, (q * TAU) / 3, 1, () =>
        K.path(x => {
          for (let i = 0; i <= 30; i++) {
            const u = i / 30,
              b = u * 2.35,
              r = 30 + u * 64;
            x.lineTo(Math.cos(b) * r, Math.sin(b) * r);
          }
          for (let i = 30; i >= 0; i--) {
            const u = i / 30,
              b = u * 2.35 + 0.1,
              r = 30 + u * 64 - 38 * Math.pow(1 - u, 0.5) * (0.4 + u);
            x.lineTo(Math.cos(b) * r, Math.sin(b) * r);
          }
          x.closePath();
        }),
      );
    K.D(0, 0, 14);
  },
  // 9 фантом
  K => {
    K.path(x => {
      x.moveTo(-66, 82);
      x.lineTo(-66, -14);
      x.bezierCurveTo(-66, -62, -38, -92, 0, -92);
      x.bezierCurveTo(38, -92, 66, -62, 66, -14);
      x.lineTo(66, 82);
      x.bezierCurveTo(56, 56, 42, 56, 33, 74);
      x.bezierCurveTo(24, 92, 10, 92, 0, 74);
      x.bezierCurveTo(-10, 56, -24, 56, -33, 74);
      x.bezierCurveTo(-42, 92, -56, 92, -66, 82);
      x.closePath();
    });
    K.cut(() => {
      for (const s of [1, -1])
        K.path(x => x.ellipse(s * 25, -22, 13, 19, s * 0.12, 0, TAU));
    });
  },
  // 10 масло
  K => {
    K.path(x => {
      x.moveTo(0, -96);
      x.bezierCurveTo(14, -58, 46, -34, 46, 4);
      x.arc(0, 4, 46, 0, Math.PI);
      x.bezierCurveTo(-46, -34, -14, -58, 0, -96);
      x.closePath();
    });
    K.cut(() => K.A(26, 1.8, 3.0, 12, 0, 4));
    K.path(x => x.ellipse(0, 80, 84, 13, 0, 0, TAU));
  },
  // 11 рой: шесть ракет веером
  K => {
    for (const [X, Y, r] of [
      [0, -54, 0],
      [-46, -22, -0.35],
      [46, -22, 0.35],
      [0, 26, 0],
      [-62, 48, -0.5],
      [62, 48, 0.5],
    ])
      K.at(X, Y, r, 1, () => K.P(6, 0, -30, 19, 26, 0, 13, -19, 26));
  },
  // 12 комета
  K => {
    K.at(0, 0, 0.7, 1, () => {
      K.D(0, -46, 42);
      K.cut(() => K.A(22, 3.3, 5.0, 12, 0, -46));
      K.P(5, -40, -18, -24, 6, -28, 62, -42, 26);
      K.P(5, -10, 12, 10, 12, 8, 88, 0, 102, -8, 88);
      K.P(5, 40, -18, 24, 6, 28, 62, 42, 26);
    });
  },
  // 13 луч
  K => {
    K.P(5, -11, 34, 11, 34, 30, -92, -30, -92);
    K.cut(() => K.L(9, 0, 22, 0, -70));
    K.A(40, 0.25, Math.PI - 0.25, 15, 0, 38);
    K.D(0, 60, 15);
    for (const s of [1, -1]) {
      K.L(13, s * 42, 14, s * 54, -20);
      K.L(13, s * 62, -46, s * 68, -66);
    }
  },
  // 14 сетка: ячейки, грузы по углам
  K => {
    const q = (a, b, c, d, e, f) => K.path(x => (x.moveTo(a, b), x.quadraticCurveTo(c, d, e, f)), 12);
    for (const t of [-1, -0.34, 0.34, 1]) {
      const v = t * 70,
        o = t * 40;
      q(v, -70, o, 0, v, 70);
      q(-70, v, 0, o, 70, v);
    }
    for (const X of [-74, 74]) for (const Y of [-74, 74]) K.D(X, Y, 18);
  },
  // 15 дракон: тело змеёй, голова с рогами
  K => {
    const B = u => {
      const p = [[-58, 88], [96, 70], [-104, 6], [14, -44]],
        v = 1 - u;
      return [0, 1].map(i => v * v * v * p[0][i] + 3 * v * v * u * p[1][i] + 3 * v * u * u * p[2][i] + u * u * u * p[3][i]);
    };
    for (let i = 0; i <= 60; i++) {
      const u = i / 60,
        [X, Y] = B(u);
      K.D(X, Y, 5 + 15 * Math.min(1, u * 1.5));
    }
    for (const u of [0.3, 0.46, 0.62, 0.77]) {
      const [X, Y] = B(u),
        [a, b] = B(u + 0.02),
        h = Math.atan2(b - Y, a - X);
      K.at(X, Y, h - Q, 1, () => K.P(3, -10, 14, 12, 14, -6, 36));
    }
    K.at(20, -52, 0.5, 1, () => {
      K.P(5, -26, 14, -24, -14, -4, -34, 40, -22, 66, -4, 62, 8, 30, 6, 20, 14);
      K.P(4, 18, 20, 52, 20, 40, 32, 10, 28);
      K.P(3, -18, -20, -46, -50, -4, -34);
      K.P(3, -2, -30, -10, -62, 16, -32);
      K.cut(() => K.D(20, -10, 7));
    });
  },
];
// лента знаков 16 × 256: её же читает шейдер значков на дороге (нужна только прозрачность)
let sheet;
export const glyphs = () => {
  if (sheet) return sheet;
  sheet = document.createElement('canvas');
  sheet.width = 4096;
  sheet.height = 256;
  const x = sheet.getContext('2d');
  GLYPH.forEach((f, k) => {
    x.save();
    x.beginPath();
    x.rect(k * 256, 0, 256, 256);
    x.clip();
    x.translate(k * 256 + 128, 128);
    x.scale(1.06, 1.06);
    f(kit(x));
    x.restore();
  });
  return sheet;
};
// один знак белым на прозрачном
const one = (draw, S, k = 1) => {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.translate(S / 2, S / 2);
  x.scale((S / 256) * k, (S / 256) * k);
  draw(kit(x));
  return c;
};
const tint = (c, f) => {
  const o = document.createElement('canvas');
  o.width = o.height = c.width;
  const x = o.getContext('2d');
  x.drawImage(c, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = f(x);
  x.fillRect(0, 0, o.width, o.width);
  return o;
};
// скруглённый квадрат
const box = (x, a, b, w, h, r) => {
  x.beginPath();
  x.roundRect(a, b, w, h, r);
};
// знак с ореолом: белая середина, свет своего цвета вокруг
function lit(x, g, C, S, pow = 1) {
  const col = tint(g, () => css(mix(C, WHITE, 0.25))),
    top = tint(g, x => {
      const q = x.createLinearGradient(0, S * 0.1, 0, S * 0.9);
      q.addColorStop(0, '#fff');
      q.addColorStop(0.6, '#fff');
      q.addColorStop(1, css(mix(C, WHITE, 0.72)));
      return q;
    });
  x.save();
  x.shadowColor = css(mix(C, WHITE, 0.2), 1);
  for (const [b, a] of [[S * 0.13, 0.9 * pow], [S * 0.06, 0.9 * pow], [S * 0.024, 0.8]]) {
    x.shadowBlur = b;
    x.globalAlpha = a;
    x.drawImage(col, 0, 0);
  }
  x.restore();
  x.drawImage(top, 0, 0);
}
/* Плитка. draw рисует знак (или null: пустое стекло), hex цвет, o.S размер картинки, o.on насколько горит (0..1), o.pad поле под свечение.
   Плитка занимает середину картинки, поле вокруг одинаковое: 14 % стороны */
export const PAD = 0.14;
export function tile(draw, hex, { S = 224, on = 1, ks = 0.74 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d'),
    C = rgb(hex),
    p = S * PAD,
    w = S - p * 2,
    r = w * 0.26,
    hi = mix(C, WHITE, 0.45);
  // ореол наружу
  x.save();
  x.shadowColor = css(C, 0.55 + 0.45 * on);
  for (const b of on > 0.5 ? [p * 0.95, p * 0.5] : [p * 0.6]) {
    x.shadowBlur = b;
    x.fillStyle = css(C, 0.9);
    box(x, p, p, w, w, r);
    x.fill();
  }
  x.globalCompositeOperation = 'destination-out';
  x.shadowBlur = 0;
  x.fillStyle = '#000';
  box(x, p, p, w, w, r);
  x.fill();
  x.restore();
  // стекло
  x.save();
  box(x, p, p, w, w, r);
  x.clip();
  let q = x.createLinearGradient(0, p, 0, p + w);
  q.addColorStop(0, css(mix(C, INK, 0.5), 0.6));
  q.addColorStop(0.55, css(mix(C, INK, 0.34), 0.66));
  q.addColorStop(1, css(mix(C, INK, 0.08), 0.84));
  x.fillStyle = q;
  x.fillRect(p, p, w, w);
  q = x.createRadialGradient(S / 2, p + w * 1.04, 0, S / 2, p + w * 1.04, w * 0.78);
  q.addColorStop(0, css(hi, 0.5 + 0.35 * on));
  q.addColorStop(0.5, css(C, 0.34 * (0.5 + 0.5 * on)));
  q.addColorStop(1, css(C, 0));
  x.fillStyle = q;
  x.fillRect(p, p, w, w);
  // блик сверху: дуга, как на выпуклом стекле
  q = x.createLinearGradient(0, p, 0, p + w * 0.42);
  q.addColorStop(0, 'rgba(255,255,255,.42)');
  q.addColorStop(1, 'rgba(255,255,255,.03)');
  x.fillStyle = q;
  x.beginPath();
  x.moveTo(p, p);
  x.lineTo(p + w, p);
  x.lineTo(p + w, p + w * 0.2);
  x.quadraticCurveTo(S / 2, p + w * 0.44, p, p + w * 0.36);
  x.fill();
  // свет от края внутрь
  x.shadowColor = css(hi, 1);
  x.shadowBlur = w * 0.09;
  x.strokeStyle = css(hi, 0.85);
  x.lineWidth = w * 0.05;
  box(x, p, p, w, w, r);
  x.stroke();
  x.restore();
  // край
  q = x.createLinearGradient(p, p, p + w * 0.5, p + w);
  q.addColorStop(0, css(mix(C, WHITE, 0.85), 1));
  q.addColorStop(0.45, css(mix(C, WHITE, 0.35), 1));
  q.addColorStop(1, css(mix(C, WHITE, 0.62), 1));
  x.strokeStyle = q;
  x.lineWidth = Math.max(1.5, w * 0.022);
  box(x, p, p, w, w, r);
  x.stroke();
  if (draw) lit(x, one(draw, S, (1 - PAD * 2) * ks * 1.28), C, S, 0.6 + 0.4 * on);
  return c;
}
// знак без плитки
export function mark(draw, hex, S = 160) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  lit(c.getContext('2d'), one(draw, S, 0.92), rgb(hex), S, 0.9);
  return c;
}
// url: по одному неподвижному кадру на способность для ленты сообщений и карточек, готовит hud.js
export const ART = { on: true, url: [] };
const memo = new Map(),
  url = (k, f) => memo.get(k) || (memo.set(k, f().toDataURL()), memo.get(k));
// k номер способности, n сколько снарядов
export const tileURL = (k, hex, n = 3, on = 1) => url(`t${k}${hex}${n}${on}`, () => tile(k == null ? null : K => GLYPH[k](K, n), hex, { on })),
  markURL = (k, hex, n = 3) => ART.url[k] || url(`m${k}${hex}${n}`, () => mark(K => GLYPH[k](K, n), hex));

// Живая эмблема для окон: строка в ленте arms.webp, кадры листает CSS (.x-arm). Пока ленты нет, стоит простой знак
export const armArt = (k, hex) => {
  const e = document.createElement('i');
  e.className = 'x-arm';
  e.style.setProperty('--k', k);
  e.style.setProperty('--c', hex);
  if (!ART.on) e.style.backgroundImage = `url(${markURL(k, hex)})`;
  else e.classList.add('live');
  return e;
};
