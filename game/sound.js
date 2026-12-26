// Звук: моторы собираются из вспышек в цилиндрах, удары записаны слоями в мастерской, поверхности и борта считает foley.js
import { FOLEY, make, VAR, space } from './foley.js';
import { makeUIS } from './uis.js';
// n цилиндры, k длина труб (меньше: ниже голос), r неровность, p высота, tb турбины, sc компрессор, el электромотор, h резкость, off неровный порядок вспышек
const ENG = {
  C: { n: 8, k: 0.8, r: 0.12, p: 0.86, off: [0, 0.075, 0, -0.085, 0, 0.1, 0, -0.065] }, // атмосферный V8: низкий, с клёкотом
  F: { n: 10, k: 1.42, r: 0.04, p: 1.55, off: null },
  M: { n: 8, k: 0.8, r: 0.13, p: 0.86, sc: 1, off: [0, 0.09, 0, -0.1, 0, 0.12, 0, -0.08] },
  R: { n: 4, k: 1.02, r: 0.09, p: 1.04, tb: 1.5, off: [0, 0.04, 0, -0.03] },
  T: { n: 8, k: 0.7, r: 0.15, p: 0.74, off: [0, 0.06, 0, -0.05, 0, 0.07, 0, -0.06] },
  K: { n: 6, k: 0.95, r: 0.07, p: 1.0, off: null },
  S: { n: 4, k: 0.86, r: 0.07, p: 0.95, off: null },
  A: { n: 12, k: 1.14, r: 0.085, p: 1.24, h: 1.5, off: null }, // V12: резкий, злой
  W: { n: 16, k: 0.74, r: 0.075, p: 0.92, h: 0.85, tb: 2.2, off: null }, // W16: густой, четыре турбины
  X: { n: 8, k: 1.04, r: 0.06, p: 1.14, tb: 1.1, el: 1, off: null }, // V8 и электромоторы
  O: { n: 8, k: 0.66, r: 0.12, p: 0.62, off: [0, 0.06, 0, -0.05, 0, 0.07, 0, -0.06] },
  G: { n: 8, k: 0.96, r: 0.07, p: 1.04, h: 1.1, tb: 1.6, off: null }, // V8 с турбинами
  D: { n: 6, k: 1, r: 0.08, p: 1.02, tb: 1.6, off: null },
  L: { n: 12, k: 1.3, r: 0.045, p: 1.44, h: 1.15, off: null }, // V12: высокий, поёт
  E: { n: 4, k: 1.3, r: 0.06, p: 1, off: null },
  H: { n: 8, k: 0.74, r: 0.15, p: 0.8, sc: 1, off: [0, 0.09, 0, -0.1, 0, 0.12, 0, -0.08] },
  P: { n: 6, k: 0.55, r: 0.1, p: 0.5, tb: 2, off: null },
  B: { n: 6, k: 0.5, r: 0.09, p: 0.5, off: null },
  // голоса новых машин по виду мотора: один на многих, в blink.json это поле snd
  i4: { n: 4, k: 1.18, r: 0.06, p: 1.14, h: 1.25, off: null }, // атмосферная четвёрка, звонкая на верхах
  i4t: { n: 4, k: 1.04, r: 0.08, p: 1.04, tb: 1.6, off: [0, 0.03, 0, -0.03] }, // четвёрка с турбиной
  b4t: { n: 4, k: 0.9, r: 0.1, p: 0.92, tb: 1.6, off: [0, 0.2, 0, -0.2] }, // оппозитная четвёрка: бубнит
  i6: { n: 6, k: 1.12, r: 0.055, p: 1.12, h: 1.1, off: null },
  i6t: { n: 6, k: 1.04, r: 0.065, p: 1.08, h: 1.05, tb: 1.9, off: null }, // рядная шестёрка с двумя турбинами
  v6t: { n: 6, k: 0.98, r: 0.08, p: 1.0, tb: 1.8, off: [0, 0.03, 0, -0.03, 0, 0.02] },
  f6: { n: 6, k: 1.2, r: 0.085, p: 1.18, h: 1.3, off: [0, 0.02, 0, -0.02, 0, 0.02] }, // оппозитная шестёрка
  f6t: { n: 6, k: 1.06, r: 0.085, p: 1.04, h: 1.1, tb: 1.8, off: [0, 0.03, 0, -0.03, 0, 0.03] },
  rot: { n: 6, k: 1.34, r: 0.05, p: 1.36, h: 1.4, tb: 1.4, off: null }, // роторный: ровный визг
  v8t: { n: 8, k: 1.1, r: 0.075, p: 1.2, h: 1.3, tb: 2.1, off: null }, // плоский вал и две турбины, как у Ferrari
  v8c: { n: 8, k: 0.74, r: 0.14, p: 0.8, off: [0, 0.09, 0, -0.1, 0, 0.12, 0, -0.08] }, // старый американский, с лопотом
  v8s: { n: 8, k: 0.8, r: 0.13, p: 0.86, sc: 1, off: [0, 0.09, 0, -0.1, 0, 0.12, 0, -0.08] }, // то же с компрессором
  v10: { n: 10, k: 1.24, r: 0.06, p: 1.32, h: 1.4, off: [0, 0.02, 0, -0.02, 0, 0.02, 0, -0.02, 0, 0] },
  v12: { n: 12, k: 1.2, r: 0.06, p: 1.3, h: 1.35, off: null },
  ev: { n: 16, k: 1.9, r: 0.015, p: 1.5, h: 0.5, el: 2, off: null }, // электромотор
};
export function engineLoops(E, sr, anch) {
  let s0 = 77;
  const R = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const N0 = E.n,
    cyl = Array.from({ length: N0 }, () => 1 + R() * 0.1),
    jt = Array.from({ length: N0 }, (_, j) => (E.off ? E.off[j % E.off.length] : 0) + R() * 0.012),
    lc = Array.from({ length: N0 }, (_, j) => (0.46 + (0.13 * ((j * 5) % N0)) / N0) / E.k);
  const mk = (rpm, on) => {
    const per = (120 / rpm) * sr,
      cyc = Math.max(6, Math.round((1.05 * sr) / per)),
      N = Math.round(per * cyc),
      out = [new Float32Array(N), new Float32Array(N)],
      bank = [new Float32Array(N), new Float32Array(N)];
    // каждый цилиндр: выхлоп и его первые отражения в своей трубе
    const t1 = Math.max(sr * 0.00035, (per / N0) * 0.1),
      t2 = Math.max(sr * 0.0016, (per / N0) * (on ? 0.52 : 0.75));
    for (let k = 0; k < cyc; k++)
      for (let j = 0; j < N0; j++) {
        const at = (k + (j + jt[j] + R() * (on ? 0.006 : 0.02)) / N0) * per,
          A = cyl[j] * (1 + R() * (on ? E.r * 0.7 : 0.35)) * (on ? 1 : 0.42 * (R() > 0.55 ? 1.7 : 0.8)),
          b = bank[N0 > 4 ? j & 1 : 0],
          D = ((2 * lc[j]) / 520) * sr;
        let g = A;
        for (let e = 0; e < 4; e++) {
          const st = at + e * D,
            n = (t2 * 5) | 0,
            q0 = Math.floor(st),
            fr = st - q0;
          for (let i = 1; i < n; i++) {
            const t = i - fr,
              v = g * (Math.exp(-t / t2) - Math.exp(-t / t1));
            let q = (q0 + i) % N;
            if (q < 0) q += N;
            b[q] += v * (1 + R() * (on ? 0.34 : 0.55));
          }
          g *= -0.52;
        }
      }
    // общий выпуск: длинная труба с потерями на верхах, банки ряда чуть разной длины
    for (let h = 0; h < 2; h++) {
      const src = N0 > 4 ? bank[h].map((v, i) => v * 0.62 + bank[1 - h][i] * 0.46) : bank[0],
        L2 = (1.75 + 0.22 * h) / E.k,
        D = Math.round(((2 * L2) / 500) * sr),
        y = new Float32Array(N + D + 1),
        dl = new Float32Array(D);
      let p = 0,
        lp = 0,
        di = 0,
        px = 0,
        m1 = 0,
        m2 = 0,
        hp = 0,
        hx = 0;
      const kl = on ? 0.42 : 0.24,
        o = out[h];
      for (let pass = 0; pass < 3; pass++)
        for (let i = 0; i < N; i++) {
          lp += (dl[di] - lp) * kl;
          const x = src[i] - 0.58 * lp;
          dl[di] = x;
          if (++di >= D) di = 0;
          const d = x - px;
          px = x;
          let v = x * 0.34 + d * (on ? 2.6 * (E.h || 1) : 1.2) * (sr / 48000);
          m1 += (v - m1) * (on ? 0.34 : 0.2);
          m2 += (m1 - m2) * (on ? 0.46 : 0.3);
          hp = 0.996 * (hp + m2 - hx);
          hx = m2;
          if (pass == 2) o[i] = hp;
        }
    }
    // впуск: шум через дроссель пульсирует с вспышками
    if (on) {
      let a = 0,
        b = 0;
      const f = 2 * Math.sin(Math.PI * Math.min(0.12, (330 * E.k) / sr));
      for (let p = 0; p < 2; p++)
        for (let i = 0; i < N; i++) {
          const ph = ((i / per) * N0) % 1,
            x = R() * (0.35 + 0.65 * Math.exp(-ph * 4));
          a += f * (x - b * 1 - a * 0.35);
          b += f * a;
          if (p) {
            out[0][i] += a * 0.1 * E.p;
            out[1][i] += a * 0.1 * E.p;
          }
        }
    }
    let m = 0;
    for (let i = 0; i < N; i++) m += out[0][i] ** 2 + out[1][i] ** 2;
    m = Math.sqrt(m / N / 2) || 1;
    for (const o of out) for (let i = 0; i < N; i++) o[i] = Math.tanh((o[i] / m) * (on ? 0.62 : 0.5)) * 0.72;
    if (N0 > 4)
      for (let i = 0; i < N; i++) {
        const a = out[0][i],
          b = out[1][i];
        out[0][i] = a * 0.72 + b * 0.42;
        out[1][i] = b * 0.72 + a * 0.42;
      }
    return out;
  };
  return { on: anch.map(r => mk(r, 1)), off: anch.map(r => mk(r, 0)) };
}
// петля полёта у каждого снаряда своя; у способностей без снаряда её нет
const FLY = { 0: 'fl0', 1: 'fl1', 2: 'fl2', 11: 'fl11', 15: 'fl15' },
  LOUD = { 0: 0.36, 1: 0.6, 2: 0.52, 11: 0.34, 15: 0.5 },
  // попадание способности, у которой нет своего удара
  HIT = { 3: 'h6', 5: 'blk', 7: 'h2', 8: 'h8', 9: 'h6' },
  cl = (x, a, b) => (x < a ? a : x > b ? b : x);
export class Sound {
  constructor() {
    this.on = true;
    this.ready = false;
    this.b = {};
    this.eb = {};
    this.kind = 'C';
    this.UIS = makeUIS(this);
    this.vn = {}; // сколько разных записей у звука: boom_0, boom_1
    this.vl = {}; // какая играла последней
    this.V = new Map(); // звуки, которые длятся: снаряды в полёте, луч, щит, дождь
    this.tick = 0;
    this.now = 0; // сколько голосов звучит
  }
  start(ctx) {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const c = (this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)());
    this.master = c.createGain();
    this.master.gain.value = 0;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -11;
    lim.ratio.value = 7;
    lim.attack.value = 0.004;
    lim.release.value = 0.18;
    // мир: моторы и дорога (duck) вместе с ударами (bus) идут через заслонку mf: гибель, пауза и показ глушат всё разом.
    // Окна и приборы (uib) и музыка (mus) мимо неё
    this.bus = c.createGain();
    this.duck = c.createGain();
    this.duck.connect(this.bus);
    this.mf = c.createBiquadFilter();
    this.mf.type = 'lowpass';
    this.mf.frequency.value = 20000;
    this.mf.Q.value = 0.5;
    this.mg = c.createGain();
    this.bus.connect(this.mf);
    this.mf.connect(this.mg);
    this.mg.connect(this.master);
    // удары и оружие складываются через своё сжатие: один взрыв слышен целиком, а десять разом не заваливают моторы и музыку
    this.fx = c.createGain();
    const fc = c.createDynamicsCompressor(),
      fg = c.createGain();
    fc.threshold.value = -11;
    fc.knee.value = 8;
    fc.ratio.value = 3.5;
    fc.attack.value = 0.006;
    fc.release.value = 0.2;
    fg.gain.value = 0.76; // браузер сам добавляет после сжатия несколько децибел, возвращаем их назад
    this.fx.connect(fc);
    fc.connect(fg);
    fg.connect(this.bus);
    this.uib = c.createGain();
    this.uib.connect(this.master);
    this.mus = c.createGain();
    this.mus.gain.value = this.vm ?? 0.8;
    this.mus.connect(this.master);
    // после сжатия мягкий потолок: щелчок сильного удара не хрипит в колонках
    const top = c.createWaveShaper(),
      cu = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) {
      const x = (i / 1024 - 1) * 2,
        a = Math.abs(x);
      cu[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.24 * Math.tanh((a - 0.7) / 0.24));
    }
    top.curve = cu;
    top.oversample = '2x';
    const half = c.createGain();
    half.gain.value = 0.44;
    this.master.connect(lim);
    lim.connect(half);
    half.connect(top);
    top.connect(c.destination);
    this.out = top; // то, что уходит в колонки
    const sr = c.sampleRate;
    let s0 = 9;
    const R = (this.R = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647) * 2 - 1);
    // отзвук: улица отвечает от домов хлопками, тоннель гудит долго
    const room = k => {
      const cv = c.createConvolver(),
        g = c.createGain(),
        o = space(sr, k),
        b = c.createBuffer(2, o[0].length, sr);
      b.copyToChannel(o[0], 0);
      b.copyToChannel(o[1], 1);
      cv.buffer = b;
      g.gain.value = 0;
      this.bus.connect(g);
      g.connect(cv);
      cv.connect(this.mf);
      return g;
    };
    this.wet = room('tun');
    this.str = room('str');
    this.anch = [1100, 1900, 2900, 4100, 5500, 7300];
    const nb = c.createBuffer(1, sr * 3, sr),
      nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = R();
    this.nb = nb;
    this.eg = c.createGain();
    this.eg.connect(this.duck);
    this.me = this.eng(0.55, this.kind);
    this.oth = [this.eng(0, 'M'), this.eng(0, 'R'), this.eng(0, 'K'), this.eng(0, 'S')];
    const nz = (type, f, q, to = this.duck) => {
      const s = c.createBufferSource(),
        g = c.createGain(),
        b = c.createBiquadFilter();
      s.buffer = nb;
      s.loop = true;
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      g.gain.value = 0;
      s.connect(b);
      b.connect(g);
      g.connect(to);
      s.start(0, Math.random() * 2);
      return { s, g, b };
    };
    this.wind = nz('lowpass', 500, 0.3);
    this.nosN = nz('highpass', 1500, 0.6);
    this.nosL = nz('bandpass', 240, 1.2);
    this.whis = nz('bandpass', 1350, 2.2);
    const osc = t => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = t;
      o.frequency.value = 900;
      g.gain.value = 0;
      o.connect(g);
      g.connect(this.duck);
      o.start();
      return { o, g };
    };
    this.tur = osc('sine');
    this.sup = osc('triangle');
    this.el1 = osc('triangle');
    this.el2 = osc('sine');
    this.master.gain.linearRampToValueAtTime(this.on ? 0.95 * (this.vol ?? 1) : 0, c.currentTime + 0.5);
    if (!ctx) setTimeout(() => this.tune(), 700);
    this.eg.gain.value = this.ve ?? 1;
    this.ready = true;
    this.lp = {};
    if (this.pack) {
      const { _len, ...P } = this.pack;
      this.ln = _len || {}; // длина петель в секундах без запаса по краям
      const one = k => {
          const a = Uint8Array.fromBase64 ? Uint8Array.fromBase64(P[k]) : Uint8Array.from(atob(P[k]), c => c.charCodeAt(0));
          c.decodeAudioData(
            a.buffer,
            b => {
              this.b[k] = b;
              this.lp?.[k]?.();
            },
            () => {},
          );
        },
        // сначала звуки окон, остальное горстями уже за меню: загрузку не держим
        K = Object.keys(P).sort((a, b) => b.startsWith('u_') - a.startsWith('u_')),
        few = () => {
          K.splice(0, ctx ? 1e3 : 14).forEach(one);
          if (K.length) setTimeout(few, 45);
        };
      for (const k of K) {
        const m = /^(.*)_(\d)$/.exec(k);
        if (m) this.vn[m[1]] = Math.max(this.vn[m[1]] || 0, +m[2] + 1);
      }
      few();
      this.pack = null;
    }
    this.L = {};
    this.foley(!!ctx);
    for (const k of ['scrM', 'scrC', 'siren', 'city'])
      this.lp[k] = () => {
        const s = c.createBufferSource(),
          g = c.createGain(),
          p = c.createStereoPanner();
        s.buffer = this.b[k];
        s.loop = true;
        s.loopStart = 0.03;
        s.loopEnd = this.b[k].duration - 0.05;
        g.gain.value = 0;
        s.connect(g);
        g.connect(p);
        p.connect(this.bus);
        s.start();
        this.L[k] = { s, g, p };
      };
  }
  // музыка читается, когда меню уже на экране: загрузку она не держит
  tune() {
    if (this.mz || this.mzT) return;
    this.mzT = import('./music.js').then(m => (this.mz = new m.Music(this))).catch(() => {});
  }
  // звуки поверхностей и ударов считает отдельный поток; если его не дали, считаем сами по одному
  foley(now) {
    const sr = this.ctx.sampleRate,
      Q = [],
      own = () => {
        for (const k in FOLEY) for (let v = 0; v < (VAR[k] || 1); v++) Q.push([k, v]);
        const next = () => {
          const q = Q.shift();
          if (!q) return;
          this.addF(q[0], q[1], make(q[0], sr, q[1]));
          now || setTimeout(next, 30);
          return 1;
        };
        if (now) while (next());
        else next();
      };
    if (now) return own();
    try {
      const w = new Worker(new URL('./foley.js', import.meta.url), { type: 'module' });
      let n = 0;
      w.onmessage = e => {
        n++;
        this.addF(...e.data);
      };
      w.onerror = () => n || (w.terminate(), own());
      w.postMessage(sr);
    } catch {
      own();
    }
  }
  addF(k, v, o) {
    const c = this.ctx,
      b = c.createBuffer(1, o.length, c.sampleRate);
    b.copyToChannel(o, 0);
    if (k[0] != 'L' || k[1] != '_') {
      this.b['f_' + k + v] = b;
      return;
    }
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      p = c.createStereoPanner();
    s.buffer = b;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 9000;
    g.gain.value = 0;
    s.connect(f);
    f.connect(g);
    g.connect(p);
    p.connect(this.duck);
    s.start(0, Math.random() * b.duration);
    this.L[k] = { s, f, g, p };
  }
  // мотор считается как труба: хлопок каждого цилиндра бежит по своему коллектору, отражается, смешивается в выпуске и вылетает наружу
  bufs(kind) {
    if (this.eb[kind]) return this.eb[kind];
    const c = this.ctx,
      E = ENG[kind] || ENG.C,
      o = engineLoops(E, c.sampleRate, this.anch),
      B = a => {
        const b = c.createBuffer(2, a[0].length, c.sampleRate);
        b.copyToChannel(a[0], 0);
        b.copyToChannel(a[1], 1);
        return b;
      };
    return (this.eb[kind] = { on: o.on.map(B), off: o.off.map(B), E });
  }
  eng(lvl, kind) {
    const c = this.ctx,
      B = this.bufs(kind),
      o = c.createGain();
    o.gain.value = lvl;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6000;
    const pan = c.createStereoPanner();
    lp.connect(pan);
    pan.connect(o);
    o.connect(this.eg);
    const loop = b => {
      const s = c.createBufferSource(),
        g = c.createGain();
      s.buffer = b;
      s.loop = true;
      g.gain.value = 0;
      s.connect(g);
      g.connect(lp);
      s.start(0, Math.random() * 0.2);
      return { s, g };
    };
    return { o, lp, pan, E: B.E, on: B.on.map(loop), off: B.off.map(loop) };
  }
  setCar(k) {
    this.kind = k;
    if (!this.ready || this.mk === k) return;
    this.mk = k;
    const e = this.me;
    this.me = this.eng(0, k);
    setTimeout(() => {
      e.o.disconnect();
      for (const l of [...e.on, ...e.off]) l.s.stop();
    }, 60);
  }
  set(p, v, t = 0.03) {
    p.setTargetAtTime(v, this.ctx.currentTime, t);
  }
  mute(b) {
    this.on = !b;
    if (this.ctx) this.set(this.master.gain, b ? 0 : 0.95 * (this.vol ?? 1), 0.05);
  }
  // громкости из настроек: общая, моторы, удары, музыка (0 выключена)
  levels(a, b, c, m = 0.8) {
    this.vol = a;
    this.ve = b;
    this.vs = c;
    this.vm = m;
    if (!this.ctx) return;
    this.set(this.mus.gain, m, 0.08);
    this.set(this.master.gain, this.on ? 0.95 * a : 0, 0.05);
    this.set(this.eg.gain, b, 0.05);
  }
  // какая запись стоит за именем: точная, одна из вариантов (не та же, что в прошлый раз) или звук окна
  rec(k, n = 0) {
    if (n) {
      const b = this.b[k + ((Math.random() * n) | 0)];
      if (b) return b;
    } else if (this.b[k]) return this.b[k];
    const m = this.vn[k];
    if (m) {
      let i = (Math.random() * m) | 0;
      if (i === this.vl[k]) i = (i + 1) % m;
      this.vl[k] = i;
      return this.b[k + '_' + i];
    }
    return this.b['u_' + k];
  }
  // один звук. o: n вариантов (старые записи), r высота, j её разброс, d метров до него, p сторона −1…1, bh позади ли (0…1), f верх (1 весь), t через сколько секунд, off с какого места, to куда
  play(k, v = 1, o = {}) {
    if (!this.ready) return;
    if (k == 'rain') return void (this.rn = v); // дождь это петля: её ведёт weather()
    if (k == 'glass' && o.n) k = 'shv';
    if (k == 'boom0') k = 'boom';
    const b = this.rec(k, o.n),
      d = o.d || 0,
      g0 = (1.25 * (this.vs ?? 1) * v) / (1 + d * 0.05 + d * d * 0.0007);
    if (!b || g0 < 0.004 || (this.now > 46 && g0 < 0.12)) return; // в свалке тихое всё равно не слышно
    const c = this.ctx,
      s = c.createBufferSource(),
      g = c.createGain(),
      p = c.createStereoPanner(),
      f = c.createBiquadFilter();
    s.buffer = b;
    s.playbackRate.value = (o.r || 1) * (1 + (Math.random() - 0.5) * (o.j ?? 0.14));
    g.gain.value = g0;
    f.type = 'lowpass';
    f.Q.value = 0.5;
    // воздух съедает верх с расстоянием, а то, что позади, глуше
    f.frequency.value = Math.max(260, (20000 / (1 + d * 0.05)) * (o.f || 1) * (1 - 0.45 * (o.bh || 0)));
    p.pan.value = cl(o.p || 0, -1, 1);
    s.connect(f);
    f.connect(g);
    g.connect(p);
    p.connect(o.to || this.fx);
    this.now++;
    s.onended = () => {
      this.now--;
      p.disconnect();
    };
    s.start(c.currentTime + (o.t || 0), o.off || 0);
    return p.pan;
  }
  // звук окна по имени из uis.js: мимо приглушения мира и эха улицы
  ui(k, v = 1, o = {}) {
    if (this.b['u_' + k]) this.play('u_' + k, v * 0.62, { j: 0.05, ...o, to: this.uib });
  }
  // то, что длится. Зовётся каждый кадр, пока звучит; перестали звать, сам плавно уходит
  hum(id, k, v, o = {}) {
    if (!this.ready) return;
    let e = this.V.get(id);
    if (!e || e.k != k) {
      const b = this.b[k];
      if (!b || v < 0.004) return;
      if (e) this.end(id, e);
      const c = this.ctx,
        s = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain(),
        p = c.createStereoPanner(),
        L = this.ln?.[k];
      s.buffer = b;
      s.loop = true;
      if (L) {
        s.loopStart = 0.05;
        s.loopEnd = 0.05 + L;
      }
      s.playbackRate.value = o.r || 1;
      f.type = 'lowpass';
      f.Q.value = 0.5;
      f.frequency.value = o.f || 20000;
      g.gain.value = 0;
      p.pan.value = cl(o.p || 0, -1, 1);
      s.connect(f);
      f.connect(g);
      g.connect(p);
      p.connect(o.to || this.fx);
      s.start(0, 0.05 + Math.random() * (L || b.duration) * 0.95);
      this.V.set(id, (e = { k, s, f, g, p }));
    }
    e.at = this.tick;
    const t = o.a ?? 0.04;
    this.set(e.g.gain, 1.25 * (this.vs ?? 1) * v, t);
    this.set(e.s.playbackRate, o.r || 1, 0.03);
    this.set(e.f.frequency, o.f || 20000, 0.05);
    this.set(e.p.pan, cl(o.p || 0, -1, 1), 0.04);
  }
  end(id, e, t = 0.07) {
    this.set(e.g.gain, 0, t);
    e.s.stop(this.ctx.currentTime + t * 6);
    e.s.onended = () => e.p.disconnect();
    this.V.delete(id);
  }
  engine(e, rpm, thr, lvl, dop = 1) {
    const A = this.anch;
    for (let i = 0; i < A.length; i++) {
      let w = 0;
      if (rpm <= A[0]) w = i ? 0 : 1;
      else if (rpm >= A[A.length - 1]) w = i == A.length - 1 ? 1 : 0;
      else {
        if (i && rpm > A[i - 1] && rpm <= A[i]) w = (rpm - A[i - 1]) / (A[i] - A[i - 1]);
        else if (i < A.length - 1 && rpm > A[i] && rpm < A[i + 1]) w = 1 - (rpm - A[i]) / (A[i + 1] - A[i]);
      }
      w = Math.sqrt(w);
      const pr = (rpm / A[i]) * dop * e.E.p;
      this.set(e.on[i].s.playbackRate, pr, 0.02);
      this.set(e.off[i].s.playbackRate, pr, 0.02);
      this.set(e.on[i].g.gain, w * (0.12 + 0.88 * thr), 0.035);
      this.set(e.off[i].g.gain, w * (1 - thr) * 0.55, 0.05);
    }
    this.set(e.lp.frequency, 900 + rpm * 0.6 + thr * 5600, 0.05);
    this.set(e.o.gain, lvl, 0.04);
  }
  update(P, riv, cam, inCar, active, X = {}) {
    if (!this.ready || !this.ctx) return;
    // ручек сто двадцать, и все плавные (30 мс и дольше): шестидесяти раз в секунду хватает, на быстром мониторе лишние вызовы ни к чему
    {
      const t = this.ctx.currentTime;
      if (t >= this.uT && t - this.uT < 0.0135) return;
      this.uT = t;
    }
    const sp = Math.abs(P.speed);
    const k = active ? 1 : 0;
    const th = P.shiftT > 0 ? 0.1 : P.gear < 0 ? P.brk : P.thr,
      E = this.me.E;
    this.engine(this.me, P.rpm, th, k * (inCar ? 0.46 : 0.37) * (0.55 + (0.45 * P.rpm) / 8300));
    // в тоннеле долгий гул, между высокими домами отзвук от фасадов, в поле тихо
    const tall = /^(down|biz|mid|mid2|old|neon|shop|tech|stad|sleep)$/.test(X.zone || ''),
      close = Math.max(0, Math.min(1, 1 - ((X.wall ?? 9) - 1.2) / 4.5));
    this.set(this.wet.gain, X.tun ? 0.42 : 0, 0.15);
    this.set(this.str.gain, X.tun ? 0 : tall ? 0.2 + 0.1 * close : 0.03 + 0.09 * close * (X.mat != 'hedge' ? 1 : 0), 0.25);
    const bo = (this.bo || 0) + ((th > 0.6 && P.rpm > 3200 ? 1 : 0) - (this.bo || 0)) * (th > 0.6 ? 0.035 : 0.2);
    if (E.tb && this.bo > 0.55 && th < 0.2 && !this.bv) {
      this.bv = 1;
      this.play('bov', 0.34 * E.tb * k, { r: 1 });
    }
    if (th > 0.5) this.bv = 0;
    this.bo = bo;
    this.set(this.tur.o.frequency, 3200 + bo * 5200 + P.rpm * 0.35, 0.05);
    this.set(this.tur.g.gain, k * (E.tb || 0) * bo * 0.012, 0.06);
    this.set(this.sup.o.frequency, P.rpm * 0.19 + 140, 0.03);
    this.set(this.sup.g.gain, k * (E.sc || 0) * (0.01 + 0.05 * th) * Math.min(1, P.rpm / 6000), 0.05);
    const n = riv
      .map(r => ({ r, d: Math.hypot(r.x - cam.x, r.z - cam.z) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    for (let i = n.length; i < 4; i++) this.set(this.oth[i].o.gain, 0, 0.05);
    n.forEach(({ r, d }, i) => {
      const dx = r.x - cam.x,
        dz = r.z - cam.z;
      const vr = ((r.vx - P.vx) * dx + (r.vz - P.vz) * dz) / Math.max(d, 1);
      const e = this.oth[i];
      this.engine(
        e,
        r.rpm || 1200,
        r.ax > -1 ? 0.85 : 0.1,
        r.wr || r.hid ? 0 : (k * (r.tr ? 0.42 : 0.75)) / (1 + d * d * 0.02 + d * 0.1),
        Math.max(0.75, Math.min(1.25, 1 - vr / 340)),
      );
      this.set(e.pan.pan, Math.max(-0.8, Math.min(0.8, (dx * cam.rx + dz * cam.rz) / Math.max(d, 2))), 0.05);
    });
    // ветер порывами, на большой скорости присвист в щелях, рядом со стеной плотнее
    const tm = this.ctx.currentTime,
      gu = 0.82 + 0.18 * Math.sin(tm * 1.7) * Math.sin(tm * 0.63 + 1) + 0.1 * Math.sin(tm * 5.1);
    this.set(this.wind.g.gain, k * Math.min(0.55, sp * sp * 0.000085) * gu * (P.air > 0.1 ? 1.7 : 1) * (inCar ? 0.6 : 1) * (1 + 0.35 * close), 0.1);
    this.set(this.wind.b.frequency, 240 + sp * 14 + (P.air > 0.1 ? 260 : 0), 0.1);
    this.set(this.whis.g.gain, k * Math.max(0, Math.min(0.11, (sp - 38) * 0.0026)) * gu * (P.air > 0.1 ? 1.5 : 1), 0.12);
    this.set(this.whis.b.frequency, 780 + sp * 11 * gu, 0.15);
    // электромоторы: тон растёт вместе со скоростью, слышны на газу и на торможении
    const el = E.el ? k * Math.min(1, sp / 6) * (0.25 + 0.75 * Math.max(th, P.brk * 0.8)) : 0;
    this.set(this.el1.o.frequency, 190 + sp * 41, 0.03);
    this.set(this.el1.g.gain, el * 0.034, 0.05);
    this.set(this.el2.o.frequency, 505 + sp * 109, 0.03);
    this.set(this.el2.g.gain, el * 0.011, 0.05);
    this.set(this.nosN.g.gain, k * (P.nosOn ? (P.nosM == 2 ? 0.28 : 0.15) : 0), 0.1);
    this.set(this.nosL.g.gain, k * (P.nosOn ? (P.nosM == 2 ? 1.5 : 0.95) : 0), 0.1);
    if (k && P.nosOn && !this.no) this.play('non', 0.75, { j: 0.05 });
    if (k && !P.nosOn && this.no && !P.wr) this.play('noff', 0.6);
    this.mz?.tick(P, X, active);
    this.no = P.nosOn;
    this.tick++;
    this.flying(P, X, k);
    this.weather(P, X, k, inCar);
    for (const [id, e] of this.V) if (e.at != this.tick) this.end(id, e);
    this.ground(P, sp, k, X, close, tm);
    // скрежет о борт: громкость от прижатия, высота от скорости, голос от материала
    const sc = X.scr > 3 ? Math.min(1, X.scr / 38) : 0,
      Lp = this.L,
      mt = X.mat || 'conc',
      iron = /metal|steel|sheet|noise/.test(mt),
      pitch = { sheet: 0.74, noise: 0.68, steel: 1.12, wood: 1.3, brick: 1.08, glass: 1.5 }[mt] || 1;
    for (const q of ['scrM', 'scrC'])
      if (Lp[q]) {
        const main = (q == 'scrM') == iron;
        this.set(Lp[q].g.gain, k * (mt == 'hedge' ? 0 : main ? 0.32 * Math.sqrt(sc) * (mt == 'wood' ? 0.7 : 1) : (iron ? 0.1 : 0.05) * sc * sc), sc ? 0.02 : 0.07);
        this.set(Lp[q].s.playbackRate, (0.6 + sc * 0.75) * pitch * (1 + 0.05 * Math.sin(tm * 23) + 0.04 * Math.sin(tm * 41)), 0.03);
        this.set(Lp[q].p.pan, (X.side || 0) * 0.45, 0.05);
      }
    if (Lp.L_leaf) {
      this.set(Lp.L_leaf.g.gain, k * (mt == 'hedge' ? 0.52 * Math.sqrt(sc) : 0), sc ? 0.02 : 0.08);
      this.set(Lp.L_leaf.s.playbackRate, 0.75 + sc * 0.6, 0.05);
      this.set(Lp.L_leaf.p.pan, (X.side || 0) * 0.5, 0.05);
    }
    if (Lp.siren) {
      const s = X.siren;
      this.set(Lp.siren.g.gain, k * (s ? 0.5 / (1 + s.d * 0.035 + s.d * s.d * 0.0009) : 0), 0.08);
      if (s) {
        this.set(Lp.siren.p.pan, s.p, 0.06);
        this.set(Lp.siren.s.playbackRate, s.r, 0.06);
      }
    }
    if (Lp.city) this.set(Lp.city.g.gain, k * (X.city && !X.tun ? 0.2 : 0), 0.3);
  }
  // что под колёсами: у каждой поверхности свой голос, стыки и бордюр слышны осями по очереди
  ground(P, sp, k, X, close, tm) {
    const L = this.L,
      on = P.air > 0.05 ? 0 : k,
      su = Math.max(P.surf[0], P.surf[1]),
      gr = su == 3 ? 'grav' : su == 2 || X.surf == 'grass' ? 'grass' : X.surf == 'brick' ? 'brick' : 'asph',
      half = P.surf[0] > 1 != P.surf[1] > 1 ? 0.6 : 1,
      go = (q, v, r, f, pan = 0) => {
        const e = L['L_' + q];
        if (!e) return;
        this.set(e.g.gain, v, 0.05);
        this.set(e.s.playbackRate, r, 0.05);
        this.set(e.f.frequency, f, 0.06);
        this.set(e.p.pan, pan, 0.1);
      };
    const hard = gr == 'asph' ? 1 : gr == 'brick' ? 0.4 : 0.22;
    go('asph', on * hard * Math.min(0.52, 0.012 * sp ** 0.92) * (1 + 0.3 * close), 0.66 + sp / 105, 700 + sp * (62 + 34 * close), (X.side || 0) * 0.3 * close);
    go('grass', on * (gr == 'grass' ? Math.min(0.62, sp * 0.023) * half : 0), 0.62 + sp / 58, 1500 + sp * 160);
    go('grav', on * (gr == 'grav' ? Math.min(0.66, sp * 0.025) * half : 0), 0.6 + sp / 50, 2200 + sp * 170);
    go('brick', on * (gr == 'brick' ? Math.min(0.62, sp * 0.02) : 0), Math.max(0.25, Math.min(2.9, sp / 21)), 1400 + sp * 60);
    // мокрая дорога шипит от скорости; X.wet насколько мокро, без него судим по дождю
    const wet = gr == 'grass' || gr == 'grav' ? 0 : cl(X.wet ?? this.rnS ?? 0, 0, 1);
    go('wet', on * Math.sqrt(wet) * Math.min(0.46, 0.01 * sp ** 0.95) * (1 + 0.25 * close), 0.78 + sp / 150, 1800 + sp * (95 + 40 * close), (X.side || 0) * 0.25 * close);
    // шина: сначала шорох скольжения, потом визг; тон зависит от скорости и угла, передок и корма звучат по-разному
    const soft = gr == 'grass' || gr == 'grav',
      sl_ = Math.max(P.slipR, P.slipF * 0.92),
      v = Math.min(1, sp / 9),
      s1 = soft ? 0 : Math.max(0, Math.min(1, (sl_ - 0.062) * 9)) * v * (1 - 0.35 * wet),
      s2 = soft ? 0 : Math.max(0, Math.min(1, (sl_ - 0.112) * 5.6 + (P.lock ? 0.55 : 0) + (P.spin > 0.15 ? 0.32 : 0))) * v * (1 - 0.6 * wet), // на воде шина не визжит
      fr = P.slipF > P.slipR ? 0.9 : 1;
    go('scrub', on * 0.5 * s1 * (1 - 0.55 * s2), 0.8 + sp / 130, 5200);
    go('sq', on * 0.46 * s2 ** 1.25 * (X.surf == 'brick' ? 0.5 : 1), (0.8 + sp * 0.0026 + s2 * 0.13 + (P.lock ? -0.07 : 0)) * fr * (1 + 0.012 * Math.sin(tm * 9.3)), 3200 + s2 * 5200);
    if (!on || sp < 3) {
      this.sf = null;
      return;
    }
    const jt = (g, t = 0, r = 1) => this.play('f_joint', g, { n: 3, r, t, j: 0.1 });
    // бордюр и край газона
    const a = P.surf[0],
      b = P.surf[1];
    if (this.sf) {
      const h = Math.min(0.85, 0.2 + sp * 0.018);
      if (a !== this.sf[0] && Math.min(a, this.sf[0]) < 2 && tm - (this.jf || 0) > 0.07) {
        this.jf = tm;
        jt(h, 0, 0.8);
      }
      if (b !== this.sf[1] && Math.min(b, this.sf[1]) < 2 && tm - (this.jr || 0) > 0.07) {
        this.jr = tm;
        jt(h, 0, 0.72);
      }
    }
    this.sf = [a, b];
    // швы моста и бетонных плит через шесть метров: передняя ось, потом задняя
    if (X.surf == 'deck' || X.surf == 'slab') {
      const n = Math.floor(P.s / 6);
      if (n !== this.jn && tm - (this.jt || 0) > 0.05) {
        this.jt = tm;
        const h = Math.min(X.surf == 'deck' ? 0.4 : 0.26, 0.07 + sp * 0.006);
        jt(h, 0, 1);
        jt(h * 0.85, 2.97 / sp, 0.93);
      }
      this.jn = n;
    }
  }
  // где это относительно камеры: сколько метров, с какой стороны, позади ли
  near(c) {
    const cam = this.cam;
    if (!cam) return {};
    const dx = c.x - cam.x,
      dz = c.z - cam.z,
      d = Math.hypot(dx, dz),
      q = Math.max(d, 2),
      fw = (dx * cam.rz - dz * cam.rx) / q;
    return { d: Math.max(0, d - 7), p: cl((dx * cam.rx + dz * cam.rz) / q, -0.85, 0.85), bh: cl(-fw, 0, 1) * cl(d / 12, 0, 1) };
  }
  // моторы и дорога приседают под удар, музыка тоже, но мягче
  dip(v, t = 0.5) {
    if (!this.ready) return;
    const g = this.duck.gain,
      c = this.ctx.currentTime;
    g.cancelScheduledValues(c);
    g.setTargetAtTime(v, c, 0.012);
    g.setTargetAtTime(1, c + t, 0.35);
    this.mz?.dip(0.35 + 0.65 * v, t);
  }
  // мир проваливается под воду: гибель, показ сбитого. hz докуда, h сколько держать, up как долго возвращается
  sink(hz = 320, h = 0.35, up = 0.45, g = 0.6) {
    if (!this.ready) return;
    const t = this.ctx.currentTime,
      f = this.mf.frequency,
      q = this.mg.gain;
    for (const a of [f, q]) a.cancelScheduledValues(t);
    f.setTargetAtTime(hz, t, 0.018);
    f.setTargetAtTime(20000, t + h, up);
    q.setTargetAtTime(g, t, 0.02);
    q.setTargetAtTime(1, t + h, up * 0.7);
  }
  // борт: f скорость удара поперёк борта, м/с; w из чего он; broke разбилась витрина
  wall(f, w = 'conc', side = 0, broke = 0) {
    const o = { p: side * 0.42 },
      iron = /metal|steel|sheet|noise/.test(w),
      q = /sheet|noise/.test(w) ? 'sheet' : iron ? 'metal' : w == 'wood' ? 'wood' : w == 'hedge' ? 'hedge' : 'conc',
      v = Math.min(1, 0.12 + f * 0.062),
      r = 1.14 - Math.min(0.3, f * 0.016);
    this.play('f_' + q, v, { n: VAR[q], r, f: Math.min(1, 0.3 + f * 0.075), ...o });
    if (w == 'noise') this.play('f_conc', v * 0.7, { n: 3, r, ...o });
    if (broke) {
      this.play('f_shat', Math.min(1, 0.55 + f * 0.03), { n: 2, j: 0.08, ...o });
      this.play('glass', 0.5, { n: 2, t: 0.02, r: 0.85, ...o });
    }
    if (w == 'hedge') {
      if (f > 7) this.play('car', 0.2 + f * 0.02, { n: 4, r: 0.8, f: 0.5, ...o });
      return;
    }
    if (f < 4) return;
    this.play(iron ? 'railH' : 'conc', (iron ? 0.3 : 0.4) + f * 0.025, { n: 3, r: iron ? 1 : 0.95, ...o });
    this.play('car', 0.2 + Math.min(0.4, f * 0.03), { n: 4, ...o });
    if (f >= 9) {
      this.play('crash', Math.min(0.9, 0.34 + f * 0.028), { n: 3, ...o });
      this.play('glass', Math.min(0.45, f * 0.022), { n: 2, t: 0.03, ...o });
      this.dip(0.5, 0.25);
    }
  }
  car(f, c) {
    const o = c ? this.near(c) : {};
    if (f < 3.5) {
      this.play('car', 0.16 + f * 0.08, { n: 4, r: 1.3, f: 0.6, ...o });
      return;
    }
    this.play('car', Math.min(1, 0.4 + f * 0.05), { n: 4, ...o });
    if (f > 9) {
      this.play('crash', Math.min(0.9, f * 0.04), { n: 3, r: 1.08, ...o });
      this.play('glass', Math.min(0.5, f * 0.025), { n: 2, t: 0.04, ...o });
    }
  }
  hit(f) {
    this.car(f);
  }
  // посадка: f скорость вниз, soft в траву, air сколько летели
  land(f, soft = 0, air = 0) {
    const v = Math.min(1, 0.26 + f * 0.085 + air * 0.05);
    this.play(soft ? 'f_dirt' : 'f_drop', v, { n: soft ? 2 : 3, r: 1.1 - Math.min(0.3, f * 0.026), f: Math.min(1, 0.35 + f * 0.09), j: 0.05 });
    this.play('land', v * 0.55, { n: 2, r: 1.05 - Math.min(0.25, f * 0.02) });
    if (!soft && f > 3) this.play('f_chirp', Math.min(0.42, f * 0.045), { n: 2, t: 0.012 });
    if (f > 6.5) {
      this.play('car', Math.min(0.55, f * 0.045), { n: 4, r: 0.72, t: 0.04 });
      this.dip(0.55, 0.22);
    }
  }
  crash(v, c) {
    const o = c ? this.near(c) : {};
    this.play('crash', v, { n: 3, ...o });
    this.play('glass', v * 0.6, { n: 2, t: 0.05, ...o });
    if (v > 0.6 && !(o.d > 30)) this.dip(0.45, 0.4);
  }
  // машина взорвалась. Далёкий взрыв приходит с опозданием и одним раскатом
  boom(v, c) {
    const o = c ? this.near(c) : {},
      d = o.d || 0,
      t = d > 25 ? d / 343 : 0;
    if (d > 85) return void this.play('far', v * 1.5, { ...o, t, d: d * 0.35 });
    this.play('boom', Math.min(1, v), { ...o, t, d: d * 0.6, j: 0.1 });
    this.play('crash', v * 0.34, { n: 3, ...o, t: t + 0.02 });
    if (d < 40) this.dip(0.25, 0.7);
  }
  // второй взрыв: бак или соседняя машина
  tank(v, c) {
    const o = c ? this.near(c) : {},
      d = o.d || 0,
      t = d > 25 ? d / 343 : 0;
    if (d > 95) return void this.play('far', v * 1.2, { ...o, t, d: d * 0.35, r: 1.15 });
    this.play('tank', Math.min(1, v) * 0.85, { ...o, t, d: d * 0.6, j: 0.16 });
    if (d < 30) this.dip(0.35, 0.5);
  }
  // тебя разбили: удар, мир на долю секунды уходит под воду
  die() {
    this.sink(300, 0.42, 0.4, 0.5);
    this.play('dead', 0.75, { j: 0.04, to: this.uib });
    this.mz?.sink(0.5, 1.1);
  }
  // вернулся на дорогу
  back() {
    this.play('spawn', 0.62, { j: 0.03, to: this.uib });
  }
  prop(t, sp, c) {
    const o = this.near(c),
      v = Math.min(0.8, 0.2 + sp * 0.016);
    const k = [0, 1, 2, 1, 1, 0, 2, 1][t];
    const b = this.b['prop' + k];
    if (b) this.play('prop' + k, v, { r: [1, 1.5, 0.95, 1.15, 1.05, 0.85, 1.1, 1.3][t], ...o });
    if (t == 2 || t == 5) this.play('glass', v * 0.5, { n: 2, t: 0.03, ...o });
  }
  // хлопок в выхлопе: короткий удар и треск догорающего топлива
  pop(v, far = 0) {
    if (!this.ready) return;
    const c = this.ctx,
      t0 = c.currentTime,
      n = v > 0.9 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * (0.045 + Math.random() * 0.035),
        s = c.createBufferSource(),
        b = c.createBiquadFilter(),
        b2 = c.createBiquadFilter(),
        g = c.createGain(),
        a = v * (i ? 0.45 : 1) * (1.1 / (1 + far * far * 0.012));
      s.buffer = this.nb;
      b.type = 'bandpass';
      b.frequency.value = 210 + Math.random() * 120;
      b.Q.value = 0.9;
      b2.type = 'highshelf';
      b2.frequency.value = 1500;
      b2.gain.value = 6;
      g.gain.setValueAtTime(a * 1.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09 + Math.random() * 0.05);
      s.connect(b);
      b.connect(b2);
      b2.connect(g);
      g.connect(this.duck);
      s.start(t, Math.random() * 2.5, 0.2);
    }
  }
  shift(k) {
    if (!this.ready) return;
    const c = this.ctx,
      s = c.createBufferSource(),
      g = c.createGain(),
      b = c.createBiquadFilter(),
      t = c.currentTime;
    s.buffer = this.nb;
    b.type = 'bandpass';
    b.frequency.value = k > 0 ? 420 : 700;
    b.Q.value = 1.4;
    g.gain.setValueAtTime(k > 0 ? 0.55 : 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    s.connect(b);
    b.connect(g);
    g.connect(this.duck);
    s.start(t, Math.random() * 2, 0.12);
  }
  // у каждой способности свой голос: w выстрел, h попадание, pk подбор, ar заряд в слоте. bk выстрел назад: ниже и глуше
  arm(k, v = 1, c, bk = 0) {
    const o = { j: 0.05, r: bk ? 0.92 : 1, ...(c ? this.near(c) : {}) };
    if (k <= -11) return void this.play('w11s', v * 0.6, o);
    if (k < 0) k = 0; // очередь соперника: второй и третий выстрел
    this.play('w' + k, v * (k == 0 ? 0.8 : /^(1|6|12|15)$/.test(k) ? 0.62 : 0.76), o);
    if (!c && /^(1|6|7|8|12|15)$/.test(k)) this.dip(0.5, 0.3);
  }
  // подобрал
  got(k) {
    if (k == 3) this.play('w3', 0.7, { j: 0.03 });
    else this.play('pk' + k, 0.88, { j: 0.04 });
  }
  // способность встала первой в слотах и тихо взвелась
  arm0(k) {
    this.play('ar' + k, 0.6, { j: 0.03, t: 0.05, to: this.uib });
  }
  hitS(k, v = 1, c) {
    const o = { j: 0.08, ...(c ? this.near(c) : {}) };
    this.play(this.b['h' + k] || this.vn['h' + k] ? 'h' + k : HIT[k] || 'h0', v * (k == 1 || k > 11 ? 0.62 : 0.75), k == 7 ? { ...o, r: 1.12 } : o);
  }
  // гроза ударила в дорогу
  bolt(c) {
    const o = this.near(c),
      t = o.d > 25 ? o.d / 343 : 0;
    this.play('h7', 0.9, { ...o, d: o.d * 0.6, t, j: 0.12 });
    if (o.d < 40) this.dip(0.4, 0.35);
  }
  // мина сработала
  mine(c) {
    const o = this.near(c);
    this.play('h4', 0.85, { ...o, d: o.d * 0.7, t: o.d > 25 ? o.d / 343 : 0 });
    if (o.d < 25) this.dip(0.4, 0.35);
  }
  // щит принял удар: стекло поёт, сам удар слышен глухо, будто снаружи
  block(k, c) {
    const o = { j: 0.05, ...(c ? this.near(c) : {}) };
    this.play('blk', 0.72, o);
    this.play(this.b['h' + k] || this.vn['h' + k] ? 'h' + k : HIT[k] || 'h0', 0.4, { ...o, f: 0.03 });
  }
  // снаряд погашен: коротко и звонко, без взрыва. k чем: 14 сетка, 6 волна, 0 встречным снарядом
  stop(k, c) {
    const o = { ...this.near(c), n: 3 };
    if (k == 14) this.play('h2', 0.42, { ...o, r: 1.35, j: 0.08 });
    else if (k != 6) this.play('blk', 0.4, { ...o, r: 1.25, j: 0.08 });
  }
  // в тебя летит: w насколько близко (0…1), p сторона. Удары чаще, выше и громче, под ними растёт гул
  warn(w, p = 0) {
    if (!this.ready) return;
    w = cl(w, 0, 1);
    const t = this.ctx.currentTime,
      gap = 0.46 - 0.37 * Math.pow(w, 0.8);
    this.wrn = [w, p, t];
    if (t - (this.wT || 0) < gap) return;
    if (t - (this.wT || 0) > 1.3) this.UIS.locked();
    this.wT = t;
    this.play('warn', 0.32 + 0.5 * w, { r: 1 + 0.5 * w * w, p: p * 0.7, j: 0, to: this.uib });
    if (w > 0.55) this.mz?.dip(0.6, 0.25);
  }
  // всё, что летит и длится. Берёт положения прямо из оружия, поэтому пауза и замедление слышны сами
  flying(P, X, k) {
    const A = X.AR,
      cam = this.cam,
      sl = X.sl ?? 1;
    if (!cam || !k) return;
    const at = (id, n, c, v, o = {}) => {
      const q = this.near(c),
        g = v / (1 + Math.pow(q.d / (o.R || 11), 1.5));
      if (g > 0.006) this.hum(id, n, g, { p: q.p, f: Math.max(500, (20000 / (1 + q.d * 0.05)) * (1 - 0.5 * q.bh)) * (o.f || 1), r: (o.r || 1) * (0.6 + 0.4 * sl), a: o.a });
      return q;
    };
    if (A?.on) {
      const L = [];
      for (const p of A.drg?.length ? [...A.shots, ...A.drg] : A.shots) {
        const n = p.k == null ? 15 : (p.vk ?? p.k), // у дракона своего номера нет
          dx = p.x - cam.x,
          dz = p.z - cam.z,
          d = Math.hypot(dx, dz);
        if (!FLY[n] || d > 130 || p.end) continue;
        L.push([d, p, n, dx, dz]);
      }
      L.sort((a, b) => a[0] - b[0]);
      L.forEach(([d, p, n, dx, dz], i) => {
        p.sid ||= ++this.sid || (this.sid = 1);
        const vx = Math.sin(p.h) * p.v - P.vx,
          vz = Math.cos(p.h) * p.v - P.vz,
          q = Math.max(d, 1),
          vr = (vx * dx + vz * dz) / q, // плюс: удаляется
          mine = p.c === P;
        // тон: приближается выше, удаляется ниже
        if (i < 6) at('s' + p.sid, FLY[n], p, LOUD[n] * (mine ? 0.55 : 1), { r: cl(343 / (343 + vr), 0.62, 1.7), R: n == 1 || n == 15 ? 16 : 10 });
        // проносится мимо уха: ставим пик записи ровно на миг, когда он ближе всего
        if (mine || p.by) return;
        const v2 = vx * vx + vz * vz,
          tc = v2 > 1 ? -(dx * vx + dz * vz) / v2 : -1;
        if (tc < 0 || tc > 0.35) return;
        const mx = dx + vx * tc,
          mz = dz + vz * tc,
          md = Math.hypot(mx, mz);
        if (md > 13 || (p.tg === P && d < 5)) return;
        p.by = 1;
        const tp = { 0: 0.17, 1: 0.27, 2: 0.2, 11: 0.18, 15: 0.4 }[n],
          pan = this.play('by' + n, (n == 1 ? 0.5 : n == 15 ? 0.42 : 0.52) / (1 + md * 0.09), { r: 1, j: 0.06, t: Math.max(0, tc - tp), off: Math.max(0, tp - tc), p: cl((dx * cam.rx + dz * cam.rz) / q, -0.9, 0.9) });
        if (pan) {
          const t0 = this.ctx.currentTime;
          for (let j = 1; j < 7; j++) {
            const u = (tc * 2.2 * j) / 6,
              X_ = dx + vx * u,
              Z_ = dz + vz * u;
            pan.linearRampToValueAtTime(cl((X_ * cam.rx + Z_ * cam.rz) / Math.max(Math.hypot(X_, Z_), 2.5), -0.9, 0.9), t0 + u + 0.005);
          }
        }
      });
      A.beams.forEach((b, i) => at('b' + i, 'l13', b.c, b.t < 0 ? 0.14 : 0.44, { R: 16, a: 0.02, r: 1 + 0.06 * b.t }));
      A.holes.forEach((z, i) => {
        // воронка раскручивается: выше и громче к самому схлопыванию
        const u = z.on ? cl(z.t / z.L, 0, 1) : 0;
        at('h' + i, 'l8', z, z.on ? 0.32 + 0.36 * u * u : 0.15, { R: 22, r: 0.8 + 0.75 * u * u });
      });
      A.near8({ x: P.x, z: P.z }).forEach((w, i) => {
        if (w.t < 0) return;
        if (!w.sn) {
          w.sn = 1;
          this.play('o14', 0.75, { ...this.near(w), j: 0.05 });
        }
        at('w' + i, 'l14', w, 0.3 * cl((w.L - w.t) * 2, 0, 1), { R: 12 });
      });
      A.zones.forEach((z, i) => z.t > 0 && at('z' + (i % 3), 'l14', z, 0.22, { R: 12, r: 0.85 }));
      for (const c of X.cars || []) {
        if (c.wr) continue;
        const me = c === P,
          i = me ? 'me' : (c.sid ||= ++this.sid || (this.sid = 1));
        if (c.com > 0) at('c' + i, 'l12', c, me ? 0.36 : 0.5, { R: 16, r: 1 + 0.1 * Math.min(1, Math.abs(c.speed || 0) / 100) });
        if (c.sh > 0) at('g' + i, 'l5', c, (me ? 0.3 : 0.22) * (c.sh < 1.2 ? 0.5 + 0.5 * Math.sin(c.sh * 40) : 1), { R: 8, r: 1 + 0.25 * (c.shH || 0) });
        if (me) {
          if (c.fan > 0) at('fme', 'l9', c, 0.34);
          else if (this.fan > 0) this.play('e9', 0.6);
          this.fan = c.fan;
        }
      }
    }
    const w = this.wrn;
    if (w && this.ctx.currentTime - w[2] < 0.12 && w[0] > 0.4) this.hum('warn', 'l_warn', 0.42 * Math.pow((w[0] - 0.4) / 0.6, 1.4), { p: w[1] * 0.5, r: 0.8 + 0.7 * w[0], to: this.uib });
  }
  // дождь: общий шум, капли по крыше. X.rain сила 0…1 (под мостом её уменьшает сама погода), в тоннеле слышен только вход
  weather(P, X, k, inCar) {
    const r = typeof X.rain == 'number' ? X.rain : +this.rn || 0;
    this.rnS = (this.rnS || 0) + (r - (this.rnS || 0)) * 0.08;
    const v = this.rnS;
    // прибой: тот же шум, но глухой, накатывает волнами. X.sea насколько близко вода, 0..1
    if (X.sea > 0.01 && !X.tun) {
      const t = this.ctx.currentTime,
        w = Math.max(0, Math.sin(t * 0.83)) ** 2 + 0.6 * Math.max(0, Math.sin(t * 0.61 + 2)) ** 3;
      this.hum('surf', 'rain', X.sea * (0.1 + 0.3 * w) * (k ? 1 : 0.6) * (inCar ? 0.5 : 1), { f: 340 + 900 * w, a: 0.35, to: this.bus });
    }
    if (v < 0.01) return;
    const cov = X.tun ? 0.5 : 1;
    this.hum('rain', 'rain', 0.5 * Math.sqrt(v) * cov * (k ? 1 : 0.6) * (inCar ? 0.75 : 1), { f: X.tun ? 700 : inCar ? 2600 : v < 0.2 ? 1500 : 5000 + 14000 * v, a: 0.25, to: this.bus });
    if (k && !X.tun) this.hum('rainr', 'rainr', (inCar ? 0.6 : 0.2) * v, { a: 0.25, to: this.bus });
  }
  beep(f, d = 0.16, v = 0.22) {
    if (!this.ready) return;
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime;
    const h = c.createOscillator(),
      hg = c.createGain(),
      lp = c.createBiquadFilter(),
      e = Math.max(0.09, d) + 0.1;
    o.type = 'triangle';
    h.type = 'sine';
    o.frequency.value = f * 0.5;
    h.frequency.value = f * 1.004;
    hg.gain.value = 0.35;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(9000, f * 5), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 0.8), t + e);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v * 1.1, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, t + e);
    o.connect(lp);
    h.connect(hg);
    hg.connect(lp);
    lp.connect(g);
    g.connect(this.bus);
    o.start(t);
    h.start(t);
    o.stop(t + e + 0.02);
    h.stop(t + e + 0.02);
  }
}
