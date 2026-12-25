// Музыка. Каждая дорожка лежит кусками по 8 или 16 тактов (assets/music, делает tools/sound/music.mjs), хвост куска звенит поверх следующего.
// Поэтому стыков не слышно, порядок кусков можно менять, а в памяти только то, что играет, и следующий кусок.
// Гонка идёт двумя слоями: a спокойный всегда, b плотный входит ровно с такта, когда рядом бой, погоня или последний круг
const T = {
  menu: { bpm: 92, bars: 8, lay: 'a', order: 'ABCBDC', g: 0.8 },
  shop: { bpm: 108, bars: 8, lay: 'a', order: 'ABACDB', g: 0.78 },
  end: { bpm: 100, bars: 8, lay: 'a', order: 'AB', g: 0.8 },
  city: { bpm: 140, bars: 16, lay: 'ab', order: 'ABDCADBC', g: 0.68 },
  wild: { bpm: 172, bars: 16, lay: 'ab', order: 'ADBCADCB', g: 0.68 },
};
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export class Music {
  constructor(snd) {
    this.s = snd;
    const c = (this.c = snd.ctx);
    this.lp = c.createBiquadFilter(); // пауза и гибель: музыка уходит за стену
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 20000;
    this.lp.Q.value = 0.4;
    this.dg = c.createGain(); // приседает под взрывы и тревогу
    this.pg = c.createGain(); // пауза
    this.lp.connect(this.dg);
    this.dg.connect(this.pg);
    this.pg.connect(snd.mus);
    this.B = new Map(); // раскрытые куски
    this.at = {}; // на каком куске остановились в каждой дорожке
    this.want = 'menu';
    this.heat = 0;
    this.hotT = 0;
    setInterval(() => this.step(), 120);
  }
  file(n) {
    let q = this.B.get(n);
    if (!q) {
      q = { b: null, p: null };
      q.p = fetch('./assets/music/' + n + '.ogg')
        .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then(a => this.c.decodeAudioData(a))
        .then(b => (q.b = b))
        .catch(() => (q.bad = 1));
      this.B.set(n, q);
    }
    return q;
  }
  names(k, i) {
    const t = T[k],
      s = t.order[i % t.order.length];
    return [...t.lay].map(l => `${k}_${s}${l}`);
  }
  has(k, i) {
    const L = this.names(k, i).map(n => this.file(n));
    return L.every(q => q.b) ? L.map(q => q.b) : L.some(q => q.bad) ? null : 0;
  }
  // лишнее из памяти вон: остаются играющий кусок и следующий
  trim(keep) {
    for (const n of this.B.keys()) if (!keep.includes(n)) this.B.delete(n);
  }
  // начать дорожку k во время t
  begin(k, t, fade) {
    const c = this.c,
      d = T[k],
      g = c.createGain(),
      L = [...d.lay].map((_, i) => {
        const q = c.createGain();
        q.gain.value = i ? 0 : 1;
        q.connect(g);
        return q;
      });
    g.gain.setValueAtTime(fade ? 0 : d.g, t);
    if (fade) g.gain.linearRampToValueAtTime(d.g, t + fade);
    g.connect(this.lp);
    this.now = { k, g, L, i: this.at[k] || 0, t0: t, next: t, src: [], hot: 0, bar: 240 / d.bpm };
    this.heat = 0;
    this.push();
  }
  // поставить следующий кусок ровно встык
  push() {
    const n = this.now,
      b = this.has(n.k, n.i);
    if (!b) return b;
    if (n.next < this.c.currentTime + 0.02) n.next = this.c.currentTime + 0.06; // кусок не успел раскрыться: продолжаем чуть позже, а не с середины
    n.t0 = n.next;
    b.forEach((q, i) => {
      const s = this.c.createBufferSource();
      s.buffer = q;
      s.connect(n.L[i]);
      s.start(n.next);
      s.onended = () => s.disconnect();
      n.src.push(s);
    });
    n.src = n.src.slice(-4);
    n.next += n.bar * T[n.k].bars;
    n.i++;
    this.at[n.k] = n.i % T[n.k].order.length;
    this.trim([...this.names(n.k, n.i - 1), ...this.names(n.k, n.i)]);
    this.has(n.k, n.i); // следующий готовим заранее
    return 1;
  }
  stop(t, fade) {
    const n = this.now;
    if (!n) return;
    n.g.gain.cancelScheduledValues(t);
    n.g.gain.setTargetAtTime(0, t, fade / 3);
    for (const s of n.src)
      try {
        s.stop(t + fade * 2);
      } catch {}
    setTimeout(() => n.g.disconnect(), (t - this.c.currentTime + fade * 2 + 0.3) * 1000);
    this.now = null;
  }
  // ближайшая граница: через сколько тактов считать (0.25 это доля)
  edge(q = 1) {
    const n = this.now,
      t = this.c.currentTime + 0.05,
      w = n.bar * q;
    return n.t0 + Math.ceil((t - n.t0) / w) * w;
  }
  step() {
    const c = this.c,
      off = !this.s.on || !(this.s.vm > 0) || !(this.s.vol > 0);
    if (c.state != 'running') return;
    if (off) {
      if (this.now) this.stop(c.currentTime, 0.2), this.trim([]);
      return;
    }
    const w = this.want,
      n = this.now;
    if (!w) return void (n && this.stop(this.edge(0.25), 0.7));
    if (!n || n.k != w) {
      const b = this.has(w, this.at[w] || 0),
        go = b && !(this.hold > c.currentTime);
      if (n && (go || b === null || !/menu|shop/.test(n.k) || !/menu|shop/.test(w))) this.stop(this.edge(0.25), /city|wild/.test(w) ? 0.45 : 0.9);
      if (go) this.begin(w, c.currentTime + (n ? 0.3 : 0.08), /city|wild/.test(w) ? 0 : 0.9);
      return;
    }
    if (n.next - c.currentTime < 0.6) this.push();
    // плотный слой
    if (n.L[1]) {
      const h = this.heat,
        on = n.hot ? h > 0.3 : h > 0.55;
      if (on != !!n.hot && !(n.sw > c.currentTime)) {
        const t = this.edge(on ? 1 : 2),
          g = n.L[1].gain;
        n.hot = on;
        n.sw = t + n.bar * (on ? 4 : 1); // раз вошёл, играет хотя бы четыре такта
        g.cancelScheduledValues(t - 0.01);
        g.setTargetAtTime(on ? 1 : 0, t - 0.004, on ? 0.004 : n.bar * 0.35);
        if (on) this.s.play('m_in', 0.5, { t: Math.max(0, t - c.currentTime - 0.6), j: 0, to: this.lp });
      }
    }
  }
  // раз в кадр: что происходит в игре
  tick(P, X, active) {
    const t = this.c.currentTime,
      st = X.st;
    if (!st) return;
    const dt = cl(t - (this.tt || t), 0, 0.1);
    this.tt = t;
    if (st != this.st) {
      if (st == 'finish') {
        this.hold = t + (X.fin == 'win' ? 1.6 : 1.3); // сначала звучит сам финиш
        this.at.end = X.fin == 'win' ? 1 : 0;
      } else if (st == 'grid' || (st == 'race' && this.st == 'menu')) {
        this.at[X.map] = this.st0 ? (this.at[X.map] || 0) : 0;
        this.st0 = 1;
        this.hotT = 0;
      } else if (st == 'race') this.hotT = t + 11; // огни погасли: первые секунды во весь голос
      this.st = st;
    }
    this.want = st == 'menu' ? (X.tab == 'shop' ? 'shop' : 'menu') : st == 'finish' ? 'end' : X.map;
    // пауза: музыка за стеной
    const pz = !!X.paused && st != 'menu';
    if (pz != this.pz) {
      this.pz = pz;
      this.pg.gain.setTargetAtTime(pz ? 0.6 : 1, t, 0.08);
      this.lp.frequency.cancelScheduledValues(t);
      this.lp.frequency.setTargetAtTime(pz ? 480 : 20000, t, pz ? 0.06 : 0.2);
    }
    if (st != 'race' || !active) return;
    // накал: соперники рядом, снаряды, свежие взрывы, побитый кузов, полиция, последний круг
    let h = 0;
    for (const c of X.cars || []) if (c !== P && !c.wr && !c.out && !c.hid && Math.hypot(c.x - P.x, c.z - P.z) < 42) h += 0.2;
    h = Math.min(0.5, h);
    if (X.AR?.on && X.AR.shots.some(p => p.tg === P)) this.hotT = Math.max(this.hotT, t + 5);
    if (this.hotT > t) h += 0.45;
    if (P.dmg > 0.65) h += 0.2;
    if (P.nosOn) h += 0.12;
    if (X.siren && X.siren.d < 70) h += 0.4;
    if (X.last) h = 1.2;
    this.heat += (h - this.heat) * (1 - Math.exp(-dt / (h > this.heat ? 1.3 : 7)));
    // новый круг, последний громче
    if (P.lapN > (this.lap || 1) && X.laps > 1) this.s.UIS.lap();
    this.lap = P.lapN;
  }
  // взрыв, тревога: музыка приседает и возвращается
  dip(v, t = 0.4) {
    const g = this.dg.gain,
      n = this.c.currentTime;
    if (v < 0.75) this.hotT = Math.max(this.hotT, n + 4);
    if (this.dT > n && v >= this.dV) return; // уже глубже
    this.dT = n + t;
    this.dV = v;
    g.cancelScheduledValues(n);
    g.setTargetAtTime(v, n, 0.02);
    g.setTargetAtTime(1, n + t, 0.32);
  }
  // гибель и показ сбитого: за стену и обратно
  sink(v, t) {
    const f = this.lp.frequency,
      n = this.c.currentTime;
    if (!this.pz) {
      f.cancelScheduledValues(n);
      f.setTargetAtTime(420, n, 0.03);
      f.setTargetAtTime(20000, n + t, 0.3);
    }
    this.dT = 0;
    this.dip(v, t);
  }
}
