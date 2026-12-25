// Комментатор: короткие фразы по ходу гонки. Сами записи делает tools/voice/make.py (assets/voice), сколько их у каждой фразы, лежит в voicemap.js.
// Смотрит на гонку сам, раз в кадр: tick(dt, c). Извне зовут только dead(). Одна фраза за раз; важная (число выше) обрывает неважную, болтовня молчит, пока недавно говорили
import MAP from './voicemap.js';
const PR = { win: 9, photo: 9, p2: 9, p3: 9, lose: 9, out: 9, rec: 5, go: 7, last: 7, boss: 6, dead: 6, crash: 4, lead: 5, near1: 5, near: 5, kill: 4, kill2: 5, kill3: 6, lost: 4, top3: 3, tail: 2, dragon: 4, fly: 3, low: 3, rain: 2, back: 2, aim: 2, nitro: 2, idle: 1 },
  // сколько секунд та же фраза не повторяется
  REST = { kill: 9, kill2: 12, kill3: 12, lead: 22, lost: 20, top3: 60, tail: 70, dead: 14, crash: 24, dragon: 40, fly: 22, low: 45, back: 45, aim: 40, nitro: 60, idle: 30, near: 999, near1: 999, last: 999, rain: 999 };
export class Voice {
  constructor(snd) {
    this.s = snd;
    this.B = new Map(); // имя записи → готовый звук
    this.lv = {}; // какой вариант звучал последним
    this.at = {}; // когда звучала фраза
    this.vol = 1;
    this.log = null; // проверка складывает сюда, что и когда сказано
    this.reset();
  }
  reset() {
    this.t = 0;
    this.free = -99; // до какого времени идёт текущая фраза
    this.pr = 0;
    this.at = {};
    this.pl = 0;
    this.hold = 0;
    this.held = 0;
    this.kn = 0;
    this.kt = -99;
    this.k0 = 0;
    this.bt = this.at_ = this.nt = this.tt = 0;
    this.dr = 0;
    this.fl = 0;
    this.pt = 0;
    this.intro = 0;
    this.stop();
  }
  stop() {
    const n = this.n;
    this.n = null;
    this.free = Math.min(this.free, this.t);
    if (!n || !this.s.ctx) return;
    n.g.gain.setTargetAtTime(0, this.s.ctx.currentTime, 0.04);
    try {
      n.b.stop(this.s.ctx.currentTime + 0.25);
    } catch {}
  }
  load(n) {
    let q = this.B.get(n);
    if (q) {
      this.B.delete(n);
      this.B.set(n, q); // недавние в конце
      return q;
    }
    q = fetch('assets/voice/' + n + '.ogg')
      .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then(b => this.s.ctx.decodeAudioData(b))
      .catch(() => null);
    this.B.set(n, q);
    if (this.B.size > 30) this.B.delete(this.B.keys().next().value);
    return q;
  }
  // сказать фразу k; вернёт true, если дошла очередь
  say(k) {
    const N = MAP[k],
      p = PR[k] || 3,
      s = this.s;
    if (!N || !(this.vol > 0)) return false;
    if (this.at[k] != null && this.t - this.at[k] < (REST[k] ?? 5)) return false;
    const busy = this.t < this.free;
    if (busy && p <= this.pr) return false;
    // после прошлой фразы тишина: болтовне длинная, важному короткая
    if (!busy && this.t - this.free < (p >= 5 ? 0.25 : p >= 3 ? 2.2 : 9)) return false;
    let i = (Math.random() * N) | 0;
    if (i === this.lv[k] && N > 1) i = (i + 1) % N;
    this.lv[k] = i;
    this.at[k] = this.t;
    this.pr = p;
    this.free = this.t + 2.4; // уточнится, когда запись прочитана
    this.log?.push([+this.t.toFixed(1), k + '_' + i]);
    if (!s.ctx || !s.ready) return true;
    if (busy) {
      const f = this.free;
      this.stop();
      this.free = f;
    }
    const id = (this.id = (this.id || 0) + 1);
    this.load(k + '_' + i).then(b => {
      if (!b || id !== this.id) return;
      const c = s.ctx,
        q = c.createBufferSource(),
        g = c.createGain();
      q.buffer = b;
      g.gain.value = 0.95 * this.vol;
      q.connect(g);
      g.connect(s.uib);
      q.onended = () => g.disconnect();
      q.start();
      this.n = { b: q, g };
      this.free = this.t + b.duration;
      s.dip?.(0.55, Math.max(0.6, b.duration - 0.4)); // моторы и музыка чуть приседают, чтобы слова было слышно
    });
    return true;
  }
  // игрока разбили: hit — оружием или соперником, иначе сам
  dead(hit) {
    this.say(hit ? 'dead' : 'crash');
  }
  // c: { st, P, riv, run, L длина круга, laps, mode, boss, map, wet, fin, busy: идёт камера гибели или пауза }
  tick(dt, c) {
    this.t += dt;
    const { P, st } = c;
    if (st != this.st) {
      const was = this.st;
      this.st = st;
      if (st == 'menu') this.stop();
      if (st == 'grid') {
        this.reset();
        for (const k of ['go', 'kill', 'dead', 'lead', 'lost']) for (let i = 0; i < Math.min(2, MAP[k]); i++) this.s.ctx && this.load(k + '_' + i);
      }
      if (st == 'race' && was == 'grid') {
        this.stop();
        this.t0 = this.t;
        this.say('go');
        this.pl = 0;
      }
      if (st == 'finish') this.end(c);
    }
    if (st == 'grid' && !this.intro && this.t > 0.7) {
      this.intro = 1;
      if (c.boss) this.say('boss');
      else if (/elim|smash|stunt|gates|hunt|duel/.test(c.mode) && Math.random() < 0.6) this.say(c.mode);
      else this.say('m' + c.map);
    }
    if (st != 'race' || c.busy) return;
    const R = c.run,
      T = this.t - this.t0,
      race = /race|elim|duel/.test(c.mode);
    // сбил: второй и третий подряд звучат иначе
    if (R.kill > this.k0) {
      this.kn = this.t - this.kt < 9 ? this.kn + R.kill - this.k0 : 1;
      this.kt = this.t;
      this.k0 = R.kill;
      this.say(this.kn > 2 ? 'kill3' : this.kn == 2 ? 'kill2' : 'kill');
    }
    this.k0 = R.kill || 0;
    if (P.wr) {
      this.pt = 0;
      return;
    }
    // прыжок
    if ((P.airT || 0) > 1.25) {
      if (!this.fl) this.say('fly');
      this.fl = 1;
    } else if (!(P.airT > 0)) this.fl = 0;
    // дракон в запасе
    const dr = P.arm?.includes?.(15) ? 1 : 0;
    if (dr && !this.dr) this.say('dragon');
    this.dr = dr;
    this.pt += dt;
    if (this.pt < 0.2) return;
    const d = this.pt;
    this.pt = 0;
    let n = 1,
      all = 1,
      back = 99,
      fwd = 99;
    for (const o of c.riv) {
      if (o.out) continue;
      all++;
      const e = (o.fin ? 1e9 : o.dist) - P.dist;
      if (e > 0) n++;
      if (o.wr || o.fin) continue;
      if (e > 0) fwd = Math.min(fwd, e);
      else back = Math.min(back, -e);
    }
    this.place = n;
    if (race) {
      if (n != this.held) {
        this.held = n;
        this.hold = 0;
      } else this.hold += d;
      if (this.hold > 1.1 && n != this.pl) {
        const w = this.pl;
        // место засчитываем, только когда про него сказано или говорить нечего
        if (w && T > 7) {
          if (n == 1) this.say('lead');
          else if (w == 1) this.say('lost');
          else if (w > 3 && n <= 3 && all > 4) this.say('top3');
        }
        this.pl = n;
      }
      const left = c.laps * c.L - P.dist;
      if (c.mode != 'elim' && c.laps) {
        if (c.laps > 1 && P.lapN == c.laps && left < c.L - 40 && left > c.L * 0.6) this.say('last');
        if (left < 620 && left > 150 && T > 20) this.say(n == 1 ? 'near1' : fwd < 160 ? 'near' : '');
      }
      this.tt = n == all && all > 3 ? this.tt + d : 0;
      if (this.tt > 14 && T > 20) this.say('tail');
      this.bt = back < 13 ? this.bt + d : 0;
      if (this.bt > 2.5 && T > 12) this.say('back');
      this.at_ = fwd < 45 && P.arm?.length ? this.at_ + d : 0;
      if (this.at_ > 5) this.say('aim');
    }
    if (P.dmg > 0.78) this.say('low');
    this.nt = P.nos > 0.985 ? this.nt + d : 0;
    if (this.nt > 9) this.say('nitro');
    if (c.wet && T > 9 && T < 40) this.say('rain');
    if (T > 25 && this.t - this.free > 32) this.say('idle');
  }
  end(c) {
    const f = c.fin || {},
      n = /^(\d+)-е место$/.exec(f.t || '');
    this.at = {};
    if (f.kind == 'win') {
      const o = c.riv.filter(q => !q.out).reduce((a, q) => Math.max(a, q.dist), 0);
      this.say(/race|duel/.test(c.mode) && c.P.dist - o < 9 && c.riv.length ? 'photo' : 'win');
    } else if (n) this.say(+n[1] == 2 ? 'p2' : +n[1] == 3 ? 'p3' : 'lose');
    else this.say(f.s > 0 ? 'win' : c.mode == 'elim' || c.mode == 'hunt' ? 'out' : 'lose');
  }
}
