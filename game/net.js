// Дуэль с другом: комната по коду, общие часы, машина друга по сети
import { Rival, frame, clamp } from './sim.js';
const now = () => performance.now(),
  num = (v, d = 0) => (typeof v == 'number' && isFinite(v) ? v : d),
  txt = v =>
    String(v ?? '')
      .replace(/[^\p{L}\p{N} _.-]/gu, '')
      .trim()
      .slice(0, 12);
export const MAXF = 3; // друзей в комнате кроме тебя
export class Net {
  constructor(cb) {
    this.cb = cb;
    this.room = null;
    this.R = null;
    this.code = '';
    this.host = false;
    this.F = [];
    this.hp = null;
    this.go = 0;
    this.on = false;
    this.rdy = 0;
    this.kn = 0;
    this.err = '';
    this.busy = false; // игрок входит или создаёт комнату: кнопки ждут
    this.auto = 0; // 1: сами возвращаемся после обрыва, кнопки живые; 2: игрок нажал другое, ожидание бросаем
    this.job = null;
    this.wipe();
  }
  // всё, что относится к одной комнате. Очереди тоже: иначе в новой комнате старые попадания, сломанное и просьбы повторились бы
  wipe() {
    this.R = null;
    this.F = [];
    this.hp = null;
    this.rdy = 0;
    this.go = 0;
    this.on = false;
    this.host = false;
    this.code = '';
    this.kq = this.aq = this.zq = this.cq = this.eq = this.xq = this.jq = this.mine = null;
    this.ss = null; // какие условия гонки уже видели
    this.sv = 0; // которые они по счёту
  }
  async open() {
    if (this.room) return true;
    const cl = window.claude;
    if (!cl?.use) return false;
    this.room = await Promise.race([cl.use('room'), new Promise(q => setTimeout(() => q(null), 20000))]).catch(() => null);
    return !!this.room;
  }
  async enter(code, as) {
    const R = await this.room.join('duel-' + code, as);
    this.R = R;
    this.code = code;
    this.off = R.onPeers(
      () => this.peers(),
      w => this.drop(w),
    );
    await R.presence({ v: 2, ...this.cb.me() });
    return R;
  }
  me() {
    return this.R?.peers().find(p => p.sameTab);
  }
  others() {
    return (this.R?.peers() || []).filter(p => !p.sameTab && p.kind == 'viewer' && p.presence.v == 2);
  }
  wait(ms) {
    return new Promise(q => setTimeout(q, ms));
  }
  // keep: код, который надо сохранить: комната переезжает на другую карту, друзья придут по нему же
  async create(keep) {
    return this.run(async () => {
      if (this.room.sure) {
        // хозяин сам держит адрес комнаты: выйдет любой гость, и комната останется. После смены карты прежний адрес освобождается не сразу
        for (let i = 0; i < (keep ? 12 : 6); i++) {
          const c = keep || String((1000 + Math.random() * 9000) | 0);
          try {
            await this.enter(c, 'host');
          } catch (e) {
            if (!e.busy) throw e;
            if (keep) await this.wait(1000);
            continue;
          }
          this.host = true;
          this.ss = this.same(this.cb.set());
          await this.R.presence({ h: 1, g: [], set: this.sets() });
          return;
        }
        if (!keep) throw { message: 'Не вышло создать комнату. Попробуй ещё раз' };
      }
      for (let i = 0; i < 6; i++) {
        const c = keep && i < 5 ? keep : String((1000 + Math.random() * 9000) | 0);
        await this.enter(c);
        await this.wait(1300);
        // код уже набирал кто-то раньше, и его пустая комната закрылась вместе с ним: заводим свою заново
        if (!this.R) {
          this.err = '';
          continue;
        }
        if (keep ? this.others().some(p => p.presence.h) : this.others().length) {
          await this.close();
          if (keep) await this.wait(1200);
          continue;
        }
        this.host = true;
        this.ss = this.same(this.cb.set());
        await this.R.presence({ h: 1, g: [], set: this.sets() });
        return;
      }
      throw { message: 'Не вышло создать комнату. Попробуй ещё раз' };
    });
  }
  // sec: сколько секунд ждать хозяина. После смены карты он может грузиться дольше
  // auto: входим сами, без нажатия. Это строка под кнопками, пока ждём, а кнопки остаются живыми
  async join(code, sec = 6, auto = '') {
    if (!/^\d{4}$/.test(code)) {
      this.err = 'Код состоит из четырёх цифр';
      this.cb.ui();
      return;
    }
    return this.run(async () => {
      const t0 = now();
      let h = null;
      for (const end = now() + sec * 1000; ; ) {
        if (this.auto > 1) throw {};
        if (!this.R)
          await this.enter(code, 'guest').catch(e => {
            if (sec < 7) throw e.none ? { message: 'Комнаты с кодом ' + code + ' нет. Проверь код и что друг не закрыл игру' } : e;
          });
        for (let i = 0; i < 30 && !h && this.R; i++) {
          await this.wait(200);
          h = this.others().find(p => p.presence.h);
        }
        if (h || now() > end) break;
        if (!this.R) await this.wait(800); // узел комнаты перезагружался: входим ещё раз
      }
      if (!h) {
        await this.close();
        throw { message: 'Комнаты с кодом ' + code + ' нет. Проверь код и что друг не закрыл игру' };
      }
      let ok = 0;
      // после обрыва хозяин ещё несколько секунд держит за тобой прежнее место: возвращаясь (sec больше 7), ждём, пока оно освободится
      for (let i = 0; (i < 20 || (sec > 7 && now() < t0 + sec * 1000)) && !ok && this.R; i++) {
        if (this.auto > 1) throw {};
        const g = this.others().find(p => p.peer == h.peer)?.presence.g;
        if (Array.isArray(g)) {
          if (g.includes(this.me()?.peer)) ok = 1;
          else if (g.length >= MAXF && sec < 7) break;
        }
        if (!ok) await this.wait(200);
      }
      if (!ok) {
        const n = this.R;
        await this.close();
        throw { message: n ? 'В этой комнате уже четверо' : 'Связь с комнатой пропала' };
      }
      this.host = false;
      this.hp = h.peer;
      this.peers();
      const m = h.presence.set?.map;
      if (m != null && m != this.cb.map() && !this.cb.racing()) this.cb.remap(m | 0, code);
    }, auto);
  }
  async run(f, auto = '') {
    if (this.busy || (this.job && auto)) return;
    this.busy = !auto;
    if (this.job) {
      this.auto = 2;
      this.err = '';
      this.cb.ui();
      await this.job;
    }
    this.auto = auto ? 1 : 0;
    this.job = this.work(f, auto);
    await this.job;
  }
  async work(f, note) {
    this.err = note;
    this.cb.ui();
    try {
      if (this.R) await this.close();
      if (!(await this.open())) throw { message: 'Связь недоступна. Проверь интернет' };
      await f();
      this.err = '';
    } catch (e) {
      const m = e?.message || '',
        c = e?.code;
      if (this.R) await this.close();
      this.err = c == 'not_granted' || c == 'not_permitted' ? 'Нет доступа к комнатам' : c ? 'Связь не ответила. Попробуй ещё раз' : m;
    }
    this.job = null;
    if (this.auto > 1) return; // ждать бросили: дальше экраном занят новый вход
    this.auto = 0;
    this.busy = false;
    this.cb.ui();
  }
  // игрок вышел сам: возвращаться после обрыва тоже больше не надо
  async quit() {
    if (this.job && this.auto) {
      this.auto = 2;
      await this.job;
    }
    await this.close();
  }
  async close() {
    const R = this.R,
      F = this.F;
    this.off?.();
    this.wipe();
    for (const f of F) this.cb.left(f, 'me');
    try {
      await R?.leave();
    } catch {}
  }
  // w: 'bye' хозяин закрыл комнату сам, 'soon' перезапускает игру, иначе соединение оборвалось. Во втором и третьем случае гость возвращается тем же кодом
  drop(w) {
    if (!this.R) return;
    const was = this.on,
      F = this.F,
      code = this.code,
      back = w != 'bye' && this.hp && !this.job && this.room.sure;
    this.err = w == 'bye' ? 'Хозяин закрыл комнату' : 'Связь с комнатой пропала';
    this.off?.();
    this.wipe();
    for (const f of F) {
      if (was) this.cb.gone(f);
      this.cb.left(f, back ? 'cut' : w);
    }
    this.cb.ui();
    if (back) {
      this.join(code, w == 'soon' ? 90 : 25, w == 'soon' ? 'Хозяин перезапускает игру, ждём его' : 'Связь пропала, возвращаю в комнату').then(() => {
        if (this.job) return;
        if (this.err) this.err = 'Связь с комнатой пропала';
        this.cb.ui();
      });
    }
  }
  // кто в комнате: список ведёт хозяин, остальные ему верят
  peers() {
    if (!this.R) return;
    const L = this.others(),
      me = this.me()?.peer;
    let ids;
    if (this.host) {
      ids = this.F.map(f => f.p);
      let ch = 0;
      for (const p of L)
        if (!ids.includes(p.peer) && ids.length < MAXF && !p.presence.h) {
          ids.push(p.peer);
          ch = 1;
        }
      if (ch) this.R.presence({ g: ids }).catch(() => {});
    } else {
      const h = L.find(p => p.peer == this.hp);
      if (!h && !this.hp) return;
      const g = h && Array.isArray(h.presence.g) ? h.presence.g : this.F.map(f => f.p);
      ids = [this.hp, ...g.filter(q => q != me && q != this.hp)].slice(0, MAXF);
    }
    for (const f of this.F.slice()) if (!ids.includes(f.p)) this.remove(f);
    for (const id of ids)
      if (!this.F.some(f => f.p == id)) {
        const p = L.find(q => q.peer == id);
        if (!p) continue;
        const used = this.F.map(f => f.slot);
        const f = {
          p: id,
          slot: [0, 1, 2].find(k => !used.includes(k)),
          fp: p.presence,
          dm: null,
          dw: [],
          ks: num(p.presence.k?.[0]),
          lost: 0,
          last: null,
        };
        this.F.push(f);
        this.cb.joined(f);
      }
    for (const f of this.F) {
      const p = L.find(q => q.peer == f.p);
      if (p) {
        f.lost = 0;
        if (p.presence !== f.last) {
          f.last = p.presence;
          this.take(f, p.presence);
        }
      } else if (!f.lost) f.lost = now();
    }
  }
  remove(f) {
    this.F = this.F.filter(q => q !== f);
    if (this.on) this.cb.gone(f);
    this.cb.left(f);
    if (this.host) this.R?.presence({ g: this.F.map(q => q.p) }).catch(() => {});
    this.check();
    this.cb.ui();
  }
  // часы: берём самую быструю доставку за последнее время
  take(f, p) {
    f.fp = p;
    // хозяин поставил то, о чём просили: дальше снова показываем, как у него
    if (this.mine && p.set && f.p == this.hp) for (const k in this.mine) if (p.set[k] === this.mine[k][0]) delete this.mine[k];
    // хозяин сменил карту: едем за ним, комната остаётся
    if (!this.host && f.p == this.hp && !this.job && !this.cb.racing() && p.set?.map != null && p.set.map != this.cb.map()) return this.cb.remap(p.set.map | 0, this.code);
    if (!this.host && f.p == this.hp && p.set) this.seen(p.set);
    this.cb.pay?.(f, p);
    {
      const m = p.m;
      if (Array.isArray(m) && num(m[0]) !== f.ms) {
        const was = f.ms;
        f.ms = num(m[0]);
        if (was != null || this.on) this.cb.said?.(f, clamp(num(m[1]) | 0, 0, 5));
      } else if (f.ms == null) f.ms = 0;
    }
    if (typeof p.t == 'number') {
      f.dw.push(now() - p.t);
      if (f.dw.length > 90) f.dw.shift();
      f.dm = Math.min(...f.dw);
    }
    {
      const A = p.a;
      if (Array.isArray(A)) {
        let m = f.as ?? -1;
        for (const e of A.slice(-4))
          if (Array.isArray(e) && num(e[0]) > m) {
            m = num(e[0]);
            const k = clamp(num(e[1]) | 0, 0, 15),
              z = (Array.isArray(e[3]) ? e[3] : []).slice(0, 12).map(v => num(v));
            if (f.as != null && this.on && k != 3) this.cb.armed?.(f, k, Math.max(0, Math.min(6, +e[2] || 0)), z, m);
          }
        f.as = m;
      } else if (f.as == null) f.as = 0;
    }
    if (p.kb !== undefined) f.kb = Array.isArray(p.kb) ? [String(p.kb[0]).slice(0, 80), clamp(num(p.kb[1], -1) | 0, -1, 15)] : 0;
    if (f.car && Array.isArray(p.s) && p.s.length > 16) f.car.snap(p.s, p.t);
    const k = p.k;
    if (Array.isArray(k) && num(k[0]) > f.ks) {
      f.ks = num(k[0]);
      if (this.on && k[1] === this.me()?.peer)
        this.cb.kicked(clamp(num(k[2]), -30, 30), clamp(num(k[3]), -30, 30), clamp(num(k[4]) | 0, 0, 3), f);
    }
    const Q = p.q;
    if (Array.isArray(Q)) {
      let m = f.qs ?? null;
      for (const e of Q.slice(-10))
        if (Array.isArray(e) && (m == null || num(e[0]) > m)) {
          const nw = m != null;
          m = num(e[0]);
          if (nw && this.on && e[1] === this.me()?.peer)
            this.cb.kicked(
              clamp(num(e[2]), -30, 30),
              clamp(num(e[3]), -30, 30),
              clamp(num(e[4]) | 0, 0, 3),
              f,
              clamp(num(e[5]) | 0, 0, 15),
              clamp(num(e[6], 1), 0, 2),
              typeof e[7] == 'string' ? e[7].slice(0, 80) : '',
            );
        }
      f.qs = m ?? 0;
    } else if (f.qs == null) f.qs = 0;
    // встречи снарядов: [номер, снаряд, преграда, сколько потеряли обе стороны, x, y, z]. Повтор отсекает и номер вести, и сама пара (AR.told)
    const C = p.cl;
    if (Array.isArray(C)) {
      let m = f.cls ?? null;
      const N = [];
      for (const e of C.slice(-12))
        if (Array.isArray(e) && (m == null || num(e[0]) > m)) {
          if (m != null && this.on && typeof e[1] == 'string' && typeof e[2] == 'string') N.push([e[1].slice(0, 80), e[2].slice(0, 80), clamp(num(e[3]) | 0, 0, 3), num(e[4]), num(e[5]), num(e[6])]);
          m = num(e[0]);
        }
      f.cls = m ?? 0;
      for (const e of N) this.cb.met?.(f, e);
    } else if (f.cls == null) f.cls = 0;
    // что сделал с моими снарядами друг: 1 потеряли цель, 2 съедены. 3: он за дымом, столько секунд в него не целиться. 4: въехал в мою мину или сетку
    const J = p.jm;
    if (Array.isArray(J)) {
      let m = f.js ?? null;
      for (const e of J.slice(-4))
        if (Array.isArray(e) && (m == null || num(e[0]) > m)) {
          const nw = m != null;
          m = num(e[0]);
          if (nw && this.on && Array.isArray(e[2])) this.cb.lost?.(f, clamp(num(e[1]) | 0, 1, 4), e[2].slice(0, 12).map(k => String(k).slice(0, 80)));
        }
      f.js = m ?? 0;
    } else if (f.js == null) f.js = 0;
    // что друг сломал по дороге: столбы, деревья, ограда. У нас это падает так же
    const Z = p.z;
    if (Array.isArray(Z)) {
      let m = f.zs ?? null;
      const N = [];
      for (const e of Z.slice(-16))
        if (Array.isArray(e) && (m == null || num(e[0]) > m)) {
          if (m != null && this.on) N.push([num(e[1]), num(e[2]), clamp(num(e[3]), -90, 90), clamp(num(e[4]), -90, 90)]);
          m = num(e[0]);
        }
      f.zs = m ?? 0;
      if (N.length) this.cb.broke?.(N);
    } else if (f.zs == null) f.zs = 0;
    // машины города, которые друг сбил
    const V = p.cv;
    if (Array.isArray(V)) {
      let m = f.cs ?? null;
      const N = [];
      for (const e of V.slice(-12))
        if (Array.isArray(e) && (m == null || num(e[0]) > m)) {
          if (m != null && this.on) N.push([num(e[1]) | 0, clamp(num(e[2]), -60, 60), clamp(num(e[3]), -20, 20), clamp(num(e[4]), -60, 60), clamp(num(e[5]), -12, 12)]);
          m = num(e[0]);
        }
      f.cs = m ?? 0;
      for (const e of N) this.cb.tossed?.(e);
    } else if (f.cs == null) f.cs = 0;
    // настройки гонки меняет любой: гость просит, хозяин ставит и рассылает всем
    const D = p.ed;
    if (Array.isArray(D)) {
      let m = f.es ?? null;
      const N = [];
      for (const e of D.slice(-6))
        if (Array.isArray(e) && (m == null || num(e[0]) > m)) {
          if (m != null && this.host) N.push([String(e[1]).slice(0, 8), num(e[2], -1)]);
          m = num(e[0]);
        }
      f.es = m ?? 0;
      for (const [k, v] of N) this.cb.edited?.(f, k, v);
    } else if (f.es == null) f.es = 0;
    // друг ушёл в меню посреди гонки: его машина не стоит столбом посреди дороги
    if (p.pl === 1) {
      f.pl = 1;
      // его компьютер долго готовил старт: машину уже убрали с дороги, а он всё-таки поехал
      if (f.no == 2 && this.on && this.cb.racing()) {
        f.no = 0;
        this.cb.back?.(f);
      }
    }
    else if (f.pl && this.on && this.cb.racing()) {
      f.pl = 0;
      f.no = 1;
      this.cb.gone(f);
    }
    const g = p.go;
    if (!this.host && f.p == this.hp && g && num(g.n) > this.go && f.dm != null) this.launch(num(g.n), num(g.at) + this.skew(f));
    this.check();
    this.cb.ui();
  }
  skew(f) {
    const o = num(f.fp?.dm?.[this.me()?.peer], null);
    return o == null ? f.dm : (f.dm - o) / 2;
  }
  name(f) {
    return txt(f?.fp?.nm) || 'Друг';
  }
  get friend() {
    return this.F[0]?.p || null;
  }
  // условия гонки с их порядковым номером. Кто и какая погода выпала, условий не меняет
  sets() {
    return { ...this.cb.set(), v: this.sv };
  }
  same(s) {
    const { by, wx, v, ...q } = s;
    return JSON.stringify(q);
  }
  // хозяин поменял условия: показываем всем, «Готов» каждый нажимает заново, иначе уехал бы не на то, на что соглашался
  share() {
    if (!this.host || !this.R) return;
    const k = this.same(this.cb.set());
    if (this.ss == k) return;
    const was = this.rdy;
    this.ss = k;
    this.sv++;
    this.rdy = 0;
    this.R.presence({ set: this.sets(), r: 0 }).catch(() => {});
    if (was) this.cb.changed?.(this.cb.set().by);
  }
  // гость увидел условия хозяина
  seen(s) {
    const k = this.same(s),
      was = this.ss;
    this.ss = k;
    this.sv = num(s.v);
    if (was == null || was == k || !this.rdy) return;
    this.rdy = 0;
    this.R?.presence({ r: 0 }).catch(() => {});
    this.cb.changed?.(txt(s.by));
  }
  ready(v = 1) {
    this.rdy = v;
    this.R?.presence({ r: v, rv: this.sv }).catch(() => {});
    this.check();
    this.cb.ui();
  }
  // согласен ли друг ехать на нынешних условиях. Прежняя версия игры номера не присылает
  fit(f) {
    return !!f.fp?.r && (f.fp.rv == null || f.fp.rv === this.sv);
  }
  check() {
    if (!this.host || !this.rdy || !this.F.length || this.F.some(f => !this.fit(f)) || (this.on && this.cb.racing())) return;
    const at = now() + 900,
      n = this.go + 1;
    this.R.presence({ go: { n, at }, set: this.sets() }).catch(() => {});
    this.launch(n, at);
  }
  launch(n, at) {
    this.go = n;
    if (!this.rdy && !this.host) return;
    this.rdy = 0;
    this.on = true;
    this.t0 = at + 6100;
    for (const f of this.F) {
      f.ks = num(f.fp?.k?.[0]);
      f.pl = 0; // в этой гонке его машины ещё не видели
      f.no = 0;
    }
    this.R.presence({ r: 0, fin: null }).catch(() => {});
    const h = this.F.find(f => f.p == this.hp);
    this.cb.start(this.host ? this.cb.set() : h?.fp.set || {});
  }
  // место на старте одинаковое у всех: хозяин первый, дальше по списку
  order() {
    const me = this.me()?.peer;
    if (this.host) return 0;
    const h = this.F.find(f => f.p == this.hp),
      g = h?.fp.g || [];
    return 1 + Math.max(0, g.indexOf(me));
  }
  orderOf(f) {
    if (f.p == this.hp) return 0;
    const g = this.host ? this.F.map(q => q.p) : this.F.find(q => q.p == this.hp)?.fp.g || [];
    return 1 + Math.max(0, g.indexOf(f.p));
  }
  // короткая фраза друзьям
  say(i) {
    this.sn = (this.sn || 0) + 1;
    this.R?.presence({ m: [this.sn, i] }).catch(() => {});
  }
  arm(k, b, z) {
    this.aq = (this.aq || []).slice(-3);
    this.aq.push([(this.an = (this.an || 0) + 1), k, +(+b || 0).toFixed(1), (z || []).map(v => +v.toFixed(1))]);
    this.R?.presence({ a: this.aq }).catch(() => {});
    return this.an; // номер выстрела: из него arms.js собирает имя каждого снаряда, одно у всех в комнате
  }
  // встреча снарядов
  clash(e) {
    this.xq = (this.xq || []).slice(-11);
    this.xq.push([(this.xn = (this.xn || 0) + 1), ...e.map(v => (typeof v == 'number' ? +v.toFixed(1) : v))]);
    this.R?.presence({ cl: this.xq }).catch(() => {});
  }
  // how 1: снаряды L потеряли меня из виду, 2: съедены
  lose(how, L) {
    this.jq = (this.jq || []).slice(-3);
    this.jq.push([(this.jn = (this.jn || 0) + 1), how, L]);
    this.R?.presence({ jm: this.jq }).catch(() => {});
  }
  // попадания идут очередью: несколько подряд не затирают друг друга
  // kk чем попал; удар кузовом это big 0 или 1 и kk 0
  kick(f, vx, vz, big, kk = 0, dm = 1, key = '') {
    this.kq = (this.kq || []).slice(-9);
    this.kq.push([++this.kn, f.p, +vx.toFixed(1), +vz.toFixed(1), big === true ? 1 : big | 0, kk | 0, +dm.toFixed(2), key]);
    this.R?.presence({ q: this.kq }).catch(() => {});
  }
  // сломанное тоже идёт очередью: последние шестнадцать вещей
  broke(L) {
    this.zq = [...(this.zq || []), ...L.map(e => [(this.zn = (this.zn || 0) + 1), ...e.map(v => +v.toFixed(1))])].slice(-16);
    this.R?.presence({ z: this.zq }).catch(() => {});
  }
  // сбитые машины города: номер, скорость и вращение
  toss(L) {
    this.cq = [...(this.cq || []), ...L.map(e => [(this.cn = (this.cn || 0) + 1), ...e.map(v => +v.toFixed(1))])].slice(-12);
    this.R?.presence({ cv: this.cq }).catch(() => {});
  }
  // просьба хозяину поменять настройку гонки. Пока он не ответил, показываем уже новую
  edit(k, v) {
    this.eq = (this.eq || []).slice(-5);
    this.eq.push([(this.en = (this.en || 0) + 1), k, v]);
    this.mine = { ...this.mine, [k]: [v, now() + 2500] };
    setTimeout(() => this.cb.ui?.(), 2600); // хозяин не ответил: возвращаем, как было
    this.R?.presence({ ed: this.eq }).catch(() => {});
  }
  want() {
    const o = {};
    for (const k in this.mine || {}) if (this.mine[k][1] > now()) o[k] = this.mine[k][0];
    return o;
  }
  tick(P, racing) {
    if (!this.R) return;
    const t = now(),
      o = {};
    for (const f of this.F.slice())
      if (f.lost && t - f.lost > (this.room?.sure ? 300 : 5000)) {
        if (!this.host && f.p == this.hp) {
          this.drop('bye');
          return;
        }
        this.remove(f);
      }
    if (racing && this.on) {
      // снял «Готов» в последний миг или завис: гонка идёт, а его машины на старте нет
      if (this.since() > 4)
        for (const f of this.F)
          if (!f.pl && !f.no) {
            f.no = 2;
            this.cb.gone(f);
          }
      const w = P.wr,
        a = v => +v.toFixed(3),
        b = v => +v.toFixed(2);
      o.s = [
        b(P.x),
        b(P.z),
        a(P.yaw + (P.sp360 || 0)),
        b(P.alt || 0),
        b(P.vx),
        b(P.vz),
        b(P.dist),
        b(P.d),
        a(P.steer),
        P.nosM | 0,
        b(P.brk),
        b(P.dmg),
        a(P.rl || 0),
        a(P.fp || 0),
        a(P.rp || 0),
        w ? (P.bigW ? 2 : 1) : 0,
        P.ghost > 0 ? b(P.ghost) : 0,
        a(P.r || 0),
        P.sh > 0 ? b(P.sh) : 0,
      ];
      o.kb = w ? P.kb || 0 : 0;
      o.fin = P.fin == null ? null : a(P.fin);
      o.pl = 1;
    } else {
      if (t - (this.lt || 0) < 400) return;
      o.pl = 0;
    }
    this.lt = t;
    o.t = Math.round(t * 10) / 10;
    o.dm = {};
    for (const f of this.F) if (f.dm != null) o.dm[f.p] = Math.round(f.dm * 10) / 10;
    this.R.presence(o).catch(() => {});
  }
  since() {
    return (now() - this.t0) / 1000;
  }
}
// машина друга: снимки приходят около 30 раз в секунду, между ними движение досчитывается
export class NetCar extends Rival {
  constructor(T, net) {
    super(T, 1, 3);
    this.net = net;
    /* net: запись друга */ this.isNet = 1;
    this.S = null;
    this.ex = this.ez = this.ea = 0;
    this.band = this.agg = this.block = 0;
  }
  push() {}
  snap(s, t) {
    if (!s.every(v => typeof v == 'number' && isFinite(v)) || typeof t != 'number') return;
    this.S = { s, t };
  }
  step(dt, go) {
    const S = this.S,
      n = this.net,
      F = n.fp?.fin;
    if (!S || n.dm == null) {
      return;
    }
    this.fin = typeof F == 'number' ? F : null; // черту можно пересечь и кубарем
    const s = S.s,
      age = clamp((now() - n.dm - S.t) / 1000 + 0.012, 0, 0.3),
      T = this.T;
    if (s[15] && !this.wr && !this.hidW) {
      this.hidW = 1;
      this.wreckNow = s[15] == 2 ? 2 : 1;
    }
    if (!s[15] && this.hidW) {
      this.hidW = 0;
      if (this.wr) {
        this.wr = null;
        this.fixed = true;
      }
      this.fresh = 1;
    }
    if (this.wr) {
      this.wr.step(dt);
      this.wrT += dt;
      this.x = this.wr.p[0];
      this.z = this.wr.p[2];
      this.vx = this.wr.v[0];
      this.vz = this.wr.v[2];
      this.speed = this.v = Math.hypot(this.vx, this.vz);
      this.dist = s[6];
      return;
    }
    const yr = clamp(s[17], -3, 3),
      yaw = s[2] + yr * age,
      c = Math.cos(yr * age * 0.5),
      q = Math.sin(yr * age * 0.5),
      vx = s[4] * c + s[5] * q,
      vz = s[5] * c - s[4] * q,
      X = s[0] + vx * age,
      Z = s[1] + vz * age;
    // новая поправка вливается плавно, без рывков
    const px = this.x + this.vx * dt,
      pz = this.z + this.vz * dt,
      far = Math.hypot(px - X, pz - Z);
    const k = this.fresh || far > 14 ? 1 : 1 - Math.exp(-dt * 11);
    this.fresh = 0;
    this.x = px + (X - px) * k;
    this.z = pz + (Z - pz) * k;
    let e = yaw - this.yaw;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    this.yaw += e * Math.min(1, k * 1.5);
    this.vx = vx;
    this.vz = vz;
    const v = vx * Math.sin(this.yaw) + vz * Math.cos(this.yaw);
    this.ax = 0;
    this.speed = this.v = v;
    this.alt = Math.max(0, this.alt + (s[3] - this.alt) * Math.min(1, k * 1.8));
    this.va = 0;
    this.air = this.alt > 0.12 ? 0.2 : 0;
    this.steer = s[8];
    this.nosM = s[9] | 0;
    this.nosOn = s[9] > 0;
    this.brk = s[10];
    this.dmg = clamp(s[11], 0, 1);
    this.rl = s[12];
    this.fp = s[13];
    this.rp = s[14];
    this.ghost = s[16];
    {
      const q = num(s[18]);
      if (q > 0 && !(this.sh > 0)) this.shT = 0;
      this.sh = q;
    }
    this.r = yr;
    this.dist = s[6] + v * age;
    const f = frame(T, this.dist, this.f);
    this.s = f.s;
    this.d = (this.x - f.x) * f.tz - (this.z - f.z) * f.tx;
    this.gear = clamp(1 + Math.floor(Math.abs(v) / 13), 1, 7);
    this.rpm = 3200 + ((Math.abs(v) % 13) / 13) * 4600;
  }
}
