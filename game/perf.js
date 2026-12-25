// Следит за скоростью: понимает, что тормозит (видеокарта, процессор или сам браузер), и облегчает только это
export const LV = [
  { s: 1, m: 4, ao: 1, sr: 1, k: 1 },
  { s: 1, m: 2, ao: 1, sr: 1, k: 0.8 },
  { s: 1, m: 0, ao: 1, sr: 1, k: 0.6 },
  { s: 0.9, m: 0, ao: 1, sr: 1, k: 0.5 },
  { s: 0.82, m: 0, ao: 0, sr: 1, k: 0.41 },
  { s: 0.76, m: 0, ao: 0, sr: 1, k: 0.35 },
  { s: 0.68, m: 0, ao: 0, sr: 0, k: 0.27 },
  { s: 0.56, m: 0, ao: 0, sr: 0, k: 0.2 }, // спасательная ступень для встроенной графики в офисных ноутбуках
];
// запас мощности есть: рисуем крупнее экрана и сжимаем, края и мелкие детали чище
LV[-1] = { s: 1.25, m: 4, ao: 1, sr: 1, k: 1.5 };
// Лёгкий режим (LOW в gfx.js): встроенная графика офисных ноутбуков и ручное качество «Низкая». Здесь считаем не долю экрана, а точки: px миллионов точек в кадре мира, приборы всегда в полном разрешении.
// far: до какой доли обычной дальности рисуется уличная мелочь, sh: тень от машин раз в столько кадров, cf: кусочек отражения на кузове раз в столько кадров, fx: доля дыма, sr: отражения на мокрой дороге
export const LVL = [
  { px: 1.45, m: 0, ao: 0, sr: 1, k: 1, far: 0.7, sh: 1, cf: 6, fx: 0.8 },
  { px: 1.1, m: 0, ao: 0, sr: 1, k: 0.82, far: 0.6, sh: 1, cf: 6, fx: 0.7 },
  { px: 0.92, m: 0, ao: 0, sr: 1, k: 0.7, far: 0.55, sh: 1, cf: 8, fx: 0.6 },
  { px: 0.7, m: 0, ao: 0, sr: 1, k: 0.58, far: 0.5, sh: 1, cf: 8, fx: 0.5 },
  { px: 0.54, m: 0, ao: 0, sr: 0, k: 0.49, far: 0.42, sh: 1, cf: 10, fx: 0.4 },
  { px: 0.42, m: 0, ao: 0, sr: 0, k: 0.42, far: 0.36, sh: 1, cf: 12, fx: 0.35 },
  { px: 0.32, m: 0, ao: 0, sr: 0, k: 0.36, far: 0.3, sh: 1, cf: 16, fx: 0.3 },
];
export const gpuKind = n =>
  /swiftshader|llvmpipe|softpipe|basic render|software/i.test(n)
    ? 'soft'
    : (/intel.*(hd|uhd|iris|graphics)|\bvega\b|radeon.*graphics|mali|adreno|powervr/i.test(n) && !/\barc\b/i.test(n)) || /geforce (mx ?\d|8\d0m|9[1-4]0m|gt )|radeon.* (r[2-7] (m\d|\()|hd |5[2-4]0)/i.test(n)
      ? 'weak'
      : 'ok';
// с какой лёгкой ступени начать первый запуск: по имени видеокарты, чтобы не было минуты тормозов. Дальше ступень сама идёт вверх или вниз
export const gpuStart = n => (/iris.*xe|radeon.*(6[68]0m|7[468]0m|8[0-9]0m)|geforce mx ?([3-5]\d0|250)/i.test(n) ? 2 : /vega|radeon.*graphics|iris|geforce/i.test(n) ? 3 : 5);
export function gpuName(gl) {
  try {
    // проверка притворяется ноутбуком: имя видеокарты лежит в сохранении этой части проверки (check/setmap.js)
    const f = /check/.test(location.search) && localStorage.getItem('pk_gpu');
    if (f) return f;
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    let n = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    const m = /^ANGLE \((.*)\)$/.exec(n);
    if (m) {
      const p = m[1].split(', ');
      n = p[1] || p[0];
    }
    return n
      .replace(/ANGLE Metal Renderer: /, '')
      .replace(/ (Direct3D|OpenGL|D3D|vs_|\(0x|\/PCIe).*$/i, '')
      .trim();
  } catch {
    return '';
  }
}
export class Perf {
  constructor(o) {
    Object.assign(this, o);
    this.q = 0;
    this.c = 0;
    this.kind = o.kind || 'ok';
    this.gq = null;
    this.L = o.low ? LVL : LV; // своя лесенка ступеней у лёгкого режима
    this.min = o.low ? 0 : -1;
    this.max = this.L.length - 1;
    // лёгкому режиму хватает 45 кадров: ниже ступень хуже видно, чем слышно; и решает он быстрее, чтобы первая же гонка шла ровно
    this.low = o.low ? 1 : 0;
    this.reset();
    this.lock = 0;
    this.upT = -1e9;
    this.why = '';
    this.ext = 0;
  }
  reset() {
    this.n = 0;
    this.t = 0;
    this.cp = 0;
    this.g = 0;
    this.gn = 0;
    this.bad = 0;
    this.good = 0;
    this.skip = this.low ? 1 : 2;
  }
  start(q, c) {
    this.q = Math.max(this.min, Math.min(this.max, q | 0));
    this.c = Math.min(2, c | 0);
    this.apply(this.q, this.c);
  }
  step(q, c) {
    q = Math.max(this.min, Math.min(this.max, q));
    c = Math.max(0, Math.min(2, c));
    if (q == this.q && c == this.c) return;
    this.q = q;
    this.c = c;
    this.reset();
    this.apply(q, c);
  }
  gpu(ms) {
    this.g += ms;
    this.gn++;
  }
  // raw: сколько прошло между кадрами, cpu: сколько мс занял код кадра, t: часы
  frame(raw, cpu, t) {
    if (raw > 0.5) {
      this.reset();
      return;
    }
    this.t += raw;
    this.cp += cpu;
    this.n++;
    if ((this.n < (this.low ? 30 : 45) && this.t < (this.low ? 0.9 : 1.6)) || this.n < 6) return;
    const a = (this.t / this.n) * 1000,
      c = this.cp / this.n,
      g = this.gn > 2 ? this.g / this.gn : null;
    this.a = a;
    this.cm = c;
    this.gq = g;
    this.n = this.t = this.cp = this.g = this.gn = 0;
    if (this.skip > 0) {
      this.skip--;
      return;
    }
    const L = this.L,
      slow = a > (this.low ? 22 : 19.6),
      full = this.low ? 15 : 12.5;
    if (!slow) {
      this.bad = 0;
      this.ext = 0;
      this.good++;
      if (this.q > 0 && !this.lock) {
        const need = g == null ? 14 : 6,
          k = g == null ? 1 : L[this.q - 1].k / L[this.q].k;
        if (this.good >= need && (g == null ? a < 17.6 : g * k < (this.low ? 12.5 : 11.5))) {
          this.upT = t;
          this.step(this.q - 1, this.c);
          return;
        }
      }
      // крупнее экрана рисуем, только если и после этого останется больше ста двадцати кадров: ровный ход важнее чистоты краёв
      if (this.q == 0 && this.min < 0 && g != null && !this.lock && this.good >= 8 && g * 1.5 < 5.8 && c < 7) {
        this.upT = t;
        this.step(-1, this.c);
        return;
      }
      if (this.q < 0 && g != null && g > 7.5 && a > 9) {
        this.lock = 1;
        this.step(0, this.c);
        return;
      }
      if (this.c > 0 && this.good >= 20 && c < 6 && !this.cl) {
        this.cT = t;
        this.step(this.q, this.c - 1);
      }
      return;
    }
    this.good = 0;
    if (++this.bad < 2 && a < 30) return;
    if (this.c < 2 && this.cT && t - this.cT < 25000) this.cl = 1;
    if (c > 11.5 && this.c < 2) {
      this.why = 'cpu';
      this.step(this.q, this.c + 1);
      return;
    }
    if (g != null) {
      if (g > full && this.q < this.max) {
        if (t - this.upT < 25000) this.lock = 1;
        let q = this.q + 1;
        while (q < this.max && (g * L[q].k) / L[this.q].k > full - 0.5) q++;
        this.why = 'gpu';
        this.step(q, this.c);
        return;
      }
      if (g <= full && c <= 11.5 && ++this.ext == 4) {
        this.why = a > 30 ? 'limit' : 'other';
        this.tell?.(this.why, a);
      }
      return;
    }
    // видеокарта не сообщает своё время: пробуем облегчить и смотрим, помогло ли
    if (this.dead) return;
    if (this.pr == null) {
      this.pr = { q: this.q, a };
    }
    if (this.q < this.max) {
      if (t - this.upT < 25000) this.lock = 1;
      if (this.q - this.pr.q >= 4 && a > this.pr.a * 0.93) {
        const q = this.pr.q;
        this.dead = 1;
        this.why = a > 30 ? 'limit' : 'other';
        this.step(q, Math.max(1, this.c));
        this.tell?.(this.why, a);
        return;
      }
      this.why = 'gpu';
      this.step(this.q + 1, this.c);
    }
  }
}
// время видеокарты на кадр, если браузер умеет его измерять
export class GpuClock {
  constructor(gl, cb) {
    this.gl = gl;
    this.cb = cb;
    this.e = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.w = [];
    this.k = 0;
    this.odd = 0;
    this.on = null;
  }
  begin() {
    if (!this.e || this.on || this.w.length > 5 || ++this.k & 3) return;
    const q = this.gl.createQuery();
    if (!q) return;
    this.gl.beginQuery(this.e.TIME_ELAPSED_EXT, q);
    this.on = q;
  }
  end() {
    const gl = this.gl,
      e = this.e;
    if (!e) return;
    if (this.on) {
      gl.endQuery(e.TIME_ELAPSED_EXT);
      this.w.push(this.on);
      this.on = null;
    }
    if (this.w.length) {
      const q = this.w[0];
      if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
        this.w.shift();
        // спрашивать, не сбились ли часы, нельзя: на этом вопросе страница ждёт видеокарту, до 18 мс. Сбой виден и так, число в разы больше обычного
        const n = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(q);
        const bad = this.av && n > 30 && n > this.av * 5 && ++this.odd < 4;
        if (!bad && n > 0.05 && n < 900) {
          this.odd = 0;
          this.av = this.av ? this.av + (n - this.av) * 0.1 : n;
          this.cb(n);
        }
      }
    }
  }
}
