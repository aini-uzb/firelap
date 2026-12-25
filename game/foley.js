// Звуки поверхностей и ударов. Всё считается здесь формулами, записей нет: качение, железо, бетон, дерево, стекло, посадка
const TAU = Math.PI * 2;
function kit(sr, seed) {
  let s = seed;
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1,
    U = () => (R() + 1) / 2,
    N = t => new Float32Array(Math.max(1, Math.round(sr * t)));
  // полосовой фильтр второго порядка по месту
  const bp = (x, f, q, g = 1, out = null) => {
    const w = (TAU * Math.min(f, sr * 0.45)) / sr,
      a = Math.sin(w) / (2 * q),
      c = Math.cos(w),
      n = 1 + a,
      o = out || new Float32Array(x.length);
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const y = (a * (x[i] - x2) + 2 * c * y1 - (1 - a) * y2) / n;
      x2 = x1;
      x1 = x[i];
      y2 = y1;
      y1 = y;
      o[i] += y * g;
    }
    return o;
  };
  const lp = (x, f) => {
    const k = 1 - Math.exp((-TAU * f) / sr);
    let y = 0,
      z = 0;
    for (let i = 0; i < x.length; i++) {
      y += (x[i] - y) * k;
      z += (y - z) * k;
      x[i] = z;
    }
    return x;
  };
  const hp = (x, f) => {
    const k = Math.exp((-TAU * f) / sr);
    let y = 0,
      p = 0;
    for (let i = 0; i < x.length; i++) {
      y = k * (y + x[i] - p);
      p = x[i];
      x[i] = y;
    }
    return x;
  };
  const noise = t => {
    const o = N(t);
    for (let i = 0; i < o.length; i++) o[i] = R();
    return o;
  };
  // звон детали: набор собственных частот, каждая гаснет по-своему
  const modes = (o, t0, L, amp) => {
    const i0 = (t0 * sr) | 0;
    for (const [f, d, g] of L) {
      if (f > sr * 0.45) continue;
      const w = (TAU * f) / sr,
        k = Math.exp(-1 / (sr * d)),
        n = Math.min(o.length - i0, (sr * d * 7) | 0);
      let e = g * amp,
        ph = U() * 0.6;
      for (let i = 0; i < n; i++) {
        o[i0 + i] += Math.sin(ph) * e * (i < 24 ? i / 24 : 1);
        ph += w;
        e *= k;
      }
    }
  };
  // короткий шумовой удар
  const burst = (o, t0, d, f, q, amp) => {
    const n = Math.min(o.length - ((t0 * sr) | 0), (sr * d * 6) | 0);
    if (n < 2) return;
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = R() * Math.exp(-i / (sr * d));
    const y = bp(x, f, q),
      i0 = (t0 * sr) | 0;
    for (let i = 0; i < n; i++) o[i0 + i] += y[i] * amp;
  };
  // низкий толчок: частота сползает вниз, как у тяжёлого тела
  const thump = (o, t0, f0, f1, d, amp) => {
    const i0 = (t0 * sr) | 0,
      n = Math.min(o.length - i0, (sr * d * 6) | 0);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const u = i / sr;
      ph += (TAU * (f1 + (f0 - f1) * Math.exp(-u / (d * 0.35)))) / sr;
      o[i0 + i] += Math.sin(ph) * Math.exp(-u / d) * amp * Math.min(1, i / 40);
    }
  };
  const norm = (o, pk = 0.9, drive = 0) => {
    let m = 1e-6;
    for (const v of o) m = Math.max(m, Math.abs(v));
    for (let i = 0; i < o.length; i++) {
      let v = o[i] / m;
      if (drive) v = Math.tanh(v * drive) / Math.tanh(drive);
      o[i] = v * pk;
    }
    return o;
  };
  const rms = (o, r = 0.2) => {
    let m = 0;
    for (const v of o) m += v * v;
    m = Math.sqrt(m / o.length) || 1;
    for (let i = 0; i < o.length; i++) o[i] = Math.tanh((o[i] / m) * r * 1.1) / 1.1;
    return o;
  };
  // конец плавно переходит в начало, щелчка на стыке нет
  const loop = (o, x = 0.25) => {
    const k = (sr * x) | 0,
      n = o.length - k,
      q = o.slice(0, n);
    for (let i = 0; i < k; i++) {
      const u = i / k;
      q[i] = o[i] * Math.sin((u * Math.PI) / 2) + o[n + i] * Math.cos((u * Math.PI) / 2);
    }
    return q;
  };
  const fade = (o, t) => {
    const n = Math.min(o.length, (sr * t) | 0);
    for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n;
    return o;
  };
  return { R, U, N, bp, lp, hp, noise, modes, burst, thump, norm, rms, loop, fade, sr };
}
// имя: [вид, как сделать]. Петли крутятся всё время, остальное играется один раз
export const FOLEY = {
  // асфальт: глухой гул шины и шипение крошки
  L_asph: k => {
    const x = k.noise(3.4),
      o = k.N(3.4);
    k.bp(x, 95, 0.8, 1.5, o);
    k.bp(x, 210, 1.1, 1.1, o);
    k.bp(x, 480, 0.8, 0.42, o);
    k.bp(x, 1150, 0.7, 0.24, o);
    k.bp(x, 2900, 0.6, 0.12, o);
    return k.loop(k.rms(o, 0.24));
  },
  // брусчатка: частая дробь, камни чуть разные
  L_brick: k => {
    const o = k.N(2.25),
      n = 58;
    for (let i = 0; i < n; i++) {
      const t = (i + k.R() * 0.16) * (2.2 / n),
        a = 0.6 + 0.4 * k.U();
      if (t < 0) continue;
      k.thump(o, t, 120 + 30 * k.R(), 74, 0.014, 0.9 * a);
      k.burst(o, t, 0.006, 520 + 200 * k.R(), 0.9, 1.5 * a);
      k.burst(o, t + 0.002, 0.003, 1900, 0.8, 0.5 * a);
    }
    k.bp(k.noise(2.25), 170, 0.7, 0.35, o);
    return k.loop(k.rms(o, 0.22), 0.05);
  },
  // трава: шелест стеблей по днищу, мягкий гул и комья по аркам
  L_grass: k => {
    const T = 3.6,
      o = k.N(T),
      x = k.noise(T);
    let a = 0.5;
    const e = k.N(T);
    for (let i = 0; i < e.length; i++) {
      if (i % 220 == 0) a = 0.25 + 0.9 * k.U() * k.U();
      e[i] = a;
    }
    k.lp(e, 26);
    for (let i = 0; i < x.length; i++) x[i] *= e[i];
    k.bp(x, 3300, 0.55, 0.95, o);
    k.bp(x, 1400, 0.7, 0.4, o);
    k.bp(k.noise(T), 78, 0.8, 1.6, o);
    for (let i = 0; i < 46; i++) {
      const t = k.U() * (T - 0.1);
      k.thump(o, t, 160 + 80 * k.R(), 90, 0.012, 0.35 * k.U());
      k.burst(o, t, 0.005, 700, 1, 0.8 * k.U());
    }
    return k.loop(k.rms(o, 0.22));
  },
  // гравий: россыпь щелчков
  L_grav: k => {
    const T = 3.2,
      o = k.N(T);
    for (let i = 0; i < 1500; i++) {
      const t = k.U() * (T - 0.03),
        g = k.U() ** 3;
      k.burst(o, t, 0.0012 + 0.002 * k.U(), 900 + 4200 * k.U(), 1.6, 0.25 + 1.3 * g);
    }
    k.bp(k.noise(T), 120, 0.7, 0.5, o);
    return k.loop(k.rms(o, 0.2));
  },
  // мокрая дорога: вода рвётся из-под протектора, шипит ровно и сочно, капли бьют по арке
  L_wet: k => {
    const T = 3.8,
      o = k.N(T),
      x = k.noise(T);
    k.bp(x, 5200, 0.5, 0.75, o);
    k.bp(x, 2600, 0.7, 0.6, o);
    k.bp(x, 1250, 0.8, 0.32, o);
    k.bp(k.noise(T), 260, 0.8, 0.3, o);
    for (let i = 0; i < 420; i++) k.burst(o, k.U() * (T - 0.03), 0.0012 + 0.003 * k.U(), 700 + 2400 * k.U(), 1.3, 0.22 + 0.75 * k.U() ** 2);
    return k.loop(k.rms(o, 0.2), 0.5);
  },
  // визг шины: срывы резины 700-1100 раз в секунду, тон дрожит, внутри шорох
  L_sq: k => {
    const T = 2.8,
      n = k.N(T).length,
      o = k.N(T),
      nz = k.noise(T);
    for (const [f0, g, w] of [
      [835, 1, 0.9],
      [1108, 0.62, 1.35],
      [1490, 0.26, 2.1],
    ]) {
      let ph = 0,
        j = 0,
        jj = 0;
      for (let i = 0; i < n; i++) {
        j += (k.R() * 0.09 - j) * 0.004;
        jj += (k.R() - jj) * 0.0007;
        const f = f0 * (1 + j * w + jj * 2.6 + 0.012 * Math.sin((TAU * 5.3 * i) / k.sr + w * 3));
        ph += f / k.sr;
        const s = ph - Math.floor(ph);
        // пила с мягким углом: слышно, как резина цепляется и срывается
        o[i] += (Math.tanh(3 * Math.sin(TAU * s)) * 0.45 + (1 - 2 * s) * 0.4) * g * (0.66 + 0.75 * nz[i]);
      }
    }
    const y = k.N(T);
    k.bp(o, 950, 1.3, 1, y);
    k.bp(o, 1900, 1.6, 0.5, y);
    k.bp(nz, 2400, 0.8, 0.28, y);
    return k.loop(k.rms(y, 0.2), 0.2);
  },
  // шорох скользящей шины на небольшом сносе: ещё не визг
  L_scrub: k => {
    const T = 2.6,
      o = k.N(T),
      x = k.noise(T);
    for (let i = 0; i < x.length; i++) x[i] *= 0.6 + 0.4 * Math.sin((TAU * 61 * i) / k.sr + 2 * Math.sin((TAU * 7 * i) / k.sr));
    k.bp(x, 420, 1.2, 1, o);
    k.bp(x, 880, 1.4, 0.7, o);
    k.bp(x, 1700, 1.1, 0.3, o);
    return k.loop(k.rms(o, 0.2));
  },
  // ветки изгороди по борту
  L_leaf: k => {
    const T = 2.6,
      o = k.N(T);
    for (let i = 0; i < 620; i++) k.burst(o, k.U() * (T - 0.04), 0.002 + 0.006 * k.U(), 1500 + 5200 * k.U(), 0.9, 0.3 + k.U());
    k.bp(k.noise(T), 4200, 0.5, 0.25, o);
    return k.loop(k.rms(o, 0.18));
  },
  // отбойник: звонкая волна, дребезг столбов, глухое тело машины
  metal: (k, v) => {
    const o = k.N(1.25),
      m = 1 + v * 0.07;
    k.thump(o, 0, 118, 62, 0.07, 1.1);
    k.burst(o, 0, 0.012, 1700, 0.6, 2.2);
    k.modes(o, 0.001, [[187, 0.22, 0.5], [341, 0.3, 0.42], [562, 0.34, 0.34], [823, 0.26, 0.3], [1187, 0.21, 0.24], [1689, 0.15, 0.2], [2377, 0.1, 0.16], [3310, 0.06, 0.12]].map(([f, d, g]) => [f * m * (1 + 0.02 * k.R()), d, g]), 0.8);
    for (let i = 0; i < 5; i++) {
      const t = 0.03 + i * 0.034 + 0.02 * k.U();
      k.burst(o, t, 0.006, 1400 + 900 * k.U(), 1.2, 0.9 * Math.exp(-i * 0.5));
      k.modes(o, t, [[512 * m, 0.06, 0.2], [1377 * m, 0.04, 0.16]], Math.exp(-i * 0.45));
    }
    return k.fade(k.norm(o, 0.92, 1.3), 0.2);
  },
  // щит из листа: низкий хлопок, лист долго колышется
  sheet: (k, v) => {
    const o = k.N(1.3),
      m = 1 - v * 0.06;
    k.thump(o, 0, 92, 48, 0.1, 1.3);
    k.burst(o, 0, 0.02, 620, 0.6, 2.4);
    k.burst(o, 0.004, 0.03, 2300, 0.7, 0.8);
    k.modes(o, 0, [[73, 0.3, 0.6], [118, 0.32, 0.5], [171, 0.3, 0.42], [246, 0.24, 0.34], [377, 0.17, 0.24], [598, 0.1, 0.16], [941, 0.06, 0.1]].map(([f, d, g]) => [f * m * (1 + 0.03 * k.R()), d, g]), 0.9);
    for (let i = 0; i < 7; i++) k.burst(o, 0.05 + i * 0.045 * (1 + 0.3 * k.R()), 0.008, 900 + 500 * k.R(), 1, 0.8 * Math.exp(-i * 0.38));
    return k.fade(k.norm(o, 0.92, 1.4), 0.25);
  },
  // бетон: тупой удар без звона, хруст крошки
  conc: k => {
    const o = k.N(0.8);
    k.thump(o, 0, 96, 44, 0.075, 1.7);
    k.burst(o, 0, 0.014, 330, 0.7, 2.6);
    k.burst(o, 0.001, 0.005, 2100, 0.6, 1.5);
    for (let i = 0; i < 34; i++) k.burst(o, 0.02 + 0.42 * k.U() ** 1.7, 0.0025, 1500 + 3600 * k.U(), 1.4, 0.55 * k.U());
    return k.fade(k.norm(o, 0.92, 1.5), 0.15);
  },
  // дерево: треск и короткая сухая доска
  wood: k => {
    const o = k.N(0.7);
    k.thump(o, 0, 150, 84, 0.04, 1);
    k.modes(o, 0, [[214, 0.045, 0.7], [397, 0.04, 0.6], [655, 0.03, 0.5], [1012, 0.02, 0.36], [1630, 0.012, 0.24]].map(([f, d, g]) => [f * (1 + 0.05 * k.R()), d, g]), 1);
    for (let i = 0; i < 16; i++) k.burst(o, 0.004 + 0.26 * k.U() ** 2, 0.0018, 1300 + 2600 * k.U(), 1.1, 1.6 * k.U());
    return k.fade(k.norm(o, 0.92, 1.5), 0.12);
  },
  // ствол ломается: первый хлопок, волокна рвутся всё чаще, в конце сухой щелчок
  timber: (k, v) => {
    const o = k.N(1.9);
    k.thump(o, 0, 128, 58, 0.06, 1.2);
    k.burst(o, 0, 0.006, 1900, 0.7, 1.8);
    let t = 0.05;
    for (let i = 0; t < 1.05 && i < 90; i++) {
      const u = t / 1.05,
        a = 0.35 + 0.9 * u * u;
      k.burst(o, t, 0.0014 + 0.002 * k.U(), 900 + 2600 * k.U(), 1.6, a * (0.5 + k.U()));
      if (i % 3 == 0) k.modes(o, t, [[240 + 160 * k.U(), 0.018, 0.5], [560 + 260 * k.U(), 0.014, 0.4], [1240 * (1 + 0.1 * k.R()), 0.008, 0.25]], a);
      t += (0.075 - 0.058 * u) * (0.35 + 1.3 * k.U());
    }
    k.burst(o, 1.08, 0.009, 1300, 0.6, 3);
    k.burst(o, 1.09, 0.02, 420, 0.7, 2);
    k.modes(o, 1.08, [[196, 0.05, 0.9], [410, 0.04, 0.7], [830, 0.03, 0.5]], 1);
    for (let i = 0; i < 26; i++) k.burst(o, 1.1 + 0.6 * k.U() ** 2, 0.002, 1200 + 3000 * k.U(), 1.1, 0.8 * k.U());
    return k.fade(k.norm(o, 0.92, 1.5 + v * 0.1), 0.2);
  },
  hedge: k => {
    const o = k.N(0.7);
    k.thump(o, 0, 84, 52, 0.05, 0.6);
    for (let i = 0; i < 230; i++) {
      const t = 0.5 * k.U() ** 1.5;
      k.burst(o, t, 0.003 + 0.004 * k.U(), 1700 + 4600 * k.U(), 0.8, (0.3 + k.U()) * Math.exp(-t * 4));
    }
    return k.fade(k.norm(o, 0.85), 0.15);
  },
  // витрина: щелчок, обвал, потом звон осколков по плитке
  shat: k => {
    const o = k.N(2.1);
    k.burst(o, 0, 0.004, 3800, 0.5, 2.6);
    k.thump(o, 0, 210, 110, 0.02, 0.5);
    for (let i = 0; i < 150; i++) {
      const t = i < 60 ? 0.09 * k.U() ** 1.4 : 0.06 + 1.55 * k.U() ** 1.6,
        f = 2100 + 7600 * k.U() ** 1.3,
        g = (i < 60 ? 0.5 : 0.62 * Math.exp(-t * 1.6)) * (0.3 + 0.8 * k.U());
      k.modes(o, t, [[f, 0.012 + 0.05 * k.U(), 1], [f * 1.53, 0.012 + 0.02 * k.U(), 0.5], [f * 2.31, 0.01, 0.25]], g * 0.5);
      if (i % 3 == 0) k.burst(o, t, 0.002, f, 0.8, g);
    }
    return k.fade(k.norm(o, 0.88, 1.2), 0.4);
  },
  // посадка: вес машины в асфальт, пробой пружин, дребезг кузова, хлопок шин
  drop: (k, v) => {
    const o = k.N(1);
    k.thump(o, 0, 88 - v * 6, 36, 0.13, 2.1);
    k.thump(o, 0.028, 120, 52, 0.07, 0.9);
    k.burst(o, 0, 0.018, 240, 0.7, 2.4);
    k.burst(o, 0.002, 0.007, 1250, 0.7, 1.2);
    k.burst(o, 0.045, 0.01, 460, 1, 1.4);
    k.modes(o, 0.03, [[143, 0.09, 0.4], [268, 0.07, 0.3], [471, 0.05, 0.22], [935, 0.03, 0.14]], 0.9);
    for (let i = 0; i < 9; i++) k.burst(o, 0.07 + 0.3 * k.U(), 0.004, 900 + 2100 * k.U(), 1.5, 0.5 * k.U());
    return k.fade(k.norm(o, 0.95, 1.7), 0.2);
  },
  // мягкая посадка в землю: глухо, комья
  dirt: k => {
    const o = k.N(0.8);
    k.thump(o, 0, 74, 34, 0.12, 2);
    k.burst(o, 0, 0.03, 190, 0.7, 2.2);
    for (let i = 0; i < 40; i++) k.burst(o, 0.02 + 0.45 * k.U(), 0.004, 500 + 1500 * k.U(), 0.9, 0.7 * k.U());
    return k.fade(k.norm(o, 0.92, 1.4), 0.2);
  },
  // стык моста или бордюр под колесом
  joint: k => {
    const o = k.N(0.22);
    k.thump(o, 0, 142, 78, 0.022, 1.3);
    k.burst(o, 0, 0.006, 560, 0.9, 1.9);
    k.burst(o, 0, 0.002, 2400, 0.8, 0.5);
    return k.fade(k.norm(o, 0.9, 1.3), 0.05);
  },
  // визг шин при касании земли после прыжка
  chirp: k => {
    const T = 0.34,
      o = k.N(T);
    let ph = 0;
    for (let i = 0; i < o.length; i++) {
      const u = i / k.sr,
        f = 1450 * Math.exp(-u * 3.2) + 420;
      ph += (f * (1 + 0.05 * k.R())) / k.sr;
      o[i] = (Math.tanh(3 * Math.sin(TAU * ph)) * 0.5 + 0.5 * k.R()) * Math.min(1, u * 90) * Math.exp(-u * 11);
    }
    return k.fade(k.norm(k.bp(o, 1150, 1.1), 0.8), 0.05);
  },
};
// сколько разных вариантов каждого удара
export const VAR = { metal: 3, sheet: 3, conc: 3, wood: 3, timber: 2, hedge: 2, shat: 2, drop: 3, dirt: 2, joint: 3, chirp: 2 };
export function make(name, sr, v = 0) {
  let h = 131 + v * 977;
  for (const c of name) h = (h * 33 + c.charCodeAt(0)) % 2147483000;
  return FOLEY[name](kit(sr, h || 7), v);
}
// в отдельном потоке, чтобы меню и гонка не дёргались, пока звуки считаются
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope)
  self.onmessage = ({ data: sr }) => {
    for (const k in FOLEY)
      for (let v = 0; v < (VAR[k] || 1); v++) {
        const o = make(k, sr, v);
        self.postMessage([k, v, o], [o.buffer]);
      }
    self.close();
  };
// отзвук: улица отвечает от домов короткими хлопками, тоннель гудит долго
export function space(sr, kind) {
  const k = kit(sr, kind == 'tun' ? 4001 : 903),
    T = kind == 'tun' ? 3 : 1.1,
    out = [k.N(T), k.N(T)];
  for (let c = 0; c < 2; c++) {
    const o = out[c];
    let y = 0;
    for (let i = 0; i < o.length; i++) {
      const u = i / sr;
      y += (k.R() - y) * (kind == 'tun' ? 0.3 * Math.exp(-u * 0.7) + 0.05 : 0.34);
      o[i] = u < 0.012 ? 0 : y * (kind == 'tun' ? Math.exp(-u / 0.85) : 0.28 * Math.exp(-u / 0.2));
    }
    // первые отражения: фасады слева и справа, в тоннеле частая гребёнка от свода
    const L = kind == 'tun' ? Array.from({ length: 14 }, (_, i) => [0.017 * (i + 1) * (1 + 0.07 * k.R()), 0.75 / (1 + i * 0.35)]) : [[0.047, 0.95], [0.083, 0.7], [0.128, 0.55], [0.186, 0.36], [0.262, 0.22]];
    L.forEach(([t, g], i) => {
      const q = Math.round((t + (c ? 0.0061 : 0) * (i % 2 ? 1 : -0.4)) * sr);
      for (let j = 0; j < 90; j++) if (o[q + j] != null) o[q + j] += g * (j < 2 ? 1 : k.R() * 0.5 * Math.exp(-j / 22)) * (i % 2 == c ? 1 : 0.55);
    });
  }
  return out;
}
