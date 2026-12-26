// Сухой стенд комнаты: настоящие net.js и online.js, а вместо PeerJS сеть в памяти с задержкой. Окна и интернет не нужны.
// Запуск проверок: node --import ./tools/phys/reg.mjs tools/qa/net.mjs
import fs from 'node:fs';
globalThis.window ||= globalThis;
const { Net } = await import('../../game/net.js');
const SRC = fs.readFileSync(new URL('../../desktop/online.js', import.meta.url), 'utf8');
export const wait = ms => new Promise(q => setTimeout(q, ms));
export const till = async (f, s = 5) => {
  for (const e = performance.now() + s * 1000; performance.now() < e; await wait(10)) if (f()) return true;
  return false;
};

// сеть: кто какой адрес занял. lag: задержка в одну сторону, мс
export const WIRE = { lag: 20, jit: 0, ids: new Map(), down: 0, n: 0 };
class Em {
  constructor() {
    this.h = {};
  }
  on(k, f) {
    (this.h[k] ||= []).push(f);
    return this;
  }
  once(k, f) {
    const g = (...a) => (this.off(k, g), f(...a));
    return this.on(k, g);
  }
  off(k, f) {
    this.h[k] = (this.h[k] || []).filter(q => q !== f);
  }
  emit(k, ...a) {
    for (const f of [...(this.h[k] || [])]) f(...a);
  }
}
class Conn extends Em {
  constructor(peer) {
    super();
    this.peer = peer;
    this.open = false;
    this.dataChannel = { bufferedAmount: 0 };
    this.t = 0;
  }
  // порядок сообщений канал сохраняет, как настоящий надёжный
  send(o) {
    const s = JSON.stringify(o),
      B = this.other;
    if (!this.open || this.cut) return;
    this.t = Math.max(this.t, performance.now() + WIRE.lag + Math.random() * WIRE.jit);
    setTimeout(() => B.open && !B.cut && B.emit('data', JSON.parse(s)), this.t - performance.now());
  }
  close() {
    if (this.shut) return;
    this.shut = 1;
    this.open = false;
    this.emit('close');
    const B = this.other;
    if (this.cut) return; // связи нет: прощание до той стороны не дойдёт
    setTimeout(() => {
      if (B.shut) return;
      B.shut = 1;
      B.open = false;
      B.emit('close');
    }, WIRE.lag);
  }
}
class Peer extends Em {
  constructor(id) {
    super();
    if (id && typeof id == 'object') id = null;
    this.C = [];
    this.destroyed = this.disconnected = false;
    setTimeout(() => {
      if (this.destroyed) return;
      if (WIRE.down) return this.emit('error', { type: 'network' });
      id ||= 'peer' + ++WIRE.n;
      if (WIRE.ids.has(id)) return this.emit('error', { type: 'unavailable-id' });
      this.id = id;
      WIRE.ids.set(id, this);
      this.emit('open', id);
    }, WIRE.lag * 2);
  }
  connect(id) {
    const c = new Conn(id);
    this.C.push(c);
    setTimeout(() => {
      const B = WIRE.ids.get(id);
      if (!B) return this.emit('error', { type: 'peer-unavailable' });
      const d = new Conn(this.id);
      c.other = d;
      d.other = c;
      B.C.push(d);
      B.emit('connection', d);
      setTimeout(() => {
        if (this.destroyed || B.destroyed) return;
        c.open = d.open = true;
        d.emit('open');
        c.emit('open');
      }, WIRE.lag * 2);
    }, WIRE.lag);
    return c;
  }
  reconnect() {}
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (WIRE.ids.get(this.id) === this) WIRE.ids.delete(this.id);
    for (const c of this.C) if (c.other) c.close();
    this.emit('close');
  }
}

// одна «игра»: вместо main.js только то, что нужно комнате. log: что с ней происходило
export function player(name, o = {}) {
  const off = [],
    win = {},
    add = (k, f) => k == 'pagehide' && off.push(f);
  class Mine extends Peer {
    constructor(...a) {
      super(...a);
      G.peer = this;
      if (G.dead) this.destroy(); // окно уже закрыто: вход, который шёл, обрывается вместе с ним
    }
  }
  const G = { name, st: 'menu', map: o.map ?? 0, set: { laps: 1, tod: 3, wet: 0, arm: 1, pk: 1, dmg: 2, dn: 0, tr: 1, obs: 1 }, log: [], started: [], hits: [], arms: [], broke: [], tossed: [], edits: [], gone: [], left: [], joined: 0, remaps: [] };
  const S = (G.ses = new Map());
  new Function('window', 'Peer', 'addEventListener', 'sessionStorage', SRC)(win, Mine, add, { getItem: k => S.get(k) ?? null, setItem: (k, v) => S.set(k, v), removeItem: k => S.delete(k) });
  const N = (G.N = new Net({
    me: () => ({ nm: name, car: o.car ?? 1, col: 0xff0000, sty: null }),
    set: () => ({ map: G.map, ...G.set, wx: 0 }),
    map: () => G.map,
    racing: () => G.st == 'race' || G.st == 'grid',
    ui: () => {},
    pay: (f, p) => G.pay?.(f, p),
    joined: () => G.joined++,
    left: (f, w) => {
      G.left.push(f.p);
      G.away?.(f, w);
    },
    remap: (m, c) => G.remaps.push([m, c]),
    start: s => {
      G.started.push(s);
      G.st = 'race';
    },
    armed: (f, k) => G.arms.push(k),
    said: (f, i) => G.log.push(['said', N.name(f), i]),
    broke: L => G.broke.push(...L),
    tossed: e => G.tossed.push(e),
    edited(f, k, v) {
      G.edits.push([k, v]);
      G.nset(k, v);
    },
    kicked: (x, z, big, f, k) => G.hits.push([big, k]),
    gone: f => G.gone.push(N.name(f)),
    back: f => G.gone.splice(G.gone.indexOf(N.name(f)), 1),
    changed: by => G.log.push(['changed', by]),
  }));
  G.nset = (k, v) => {
    if (N.R && N.code && !N.host) return N.edit(k, v);
    G.set[k] = v;
    if (N.share) return N.share();
    N.host && N.R?.presence({ set: { map: G.map, ...G.set } });
  };
  N.room = win.__room;
  const P = { x: 0, z: 0, yaw: 0, alt: 0, vx: 0, vz: 0, dist: 0, d: 0, steer: 0, nosM: 0, brk: 0, dmg: 0, fin: null };
  G.P = P;
  const iv = setInterval(() => N.tick(P, G.st != 'menu'), 33);
  G.menu = () => {
    G.st = 'menu';
    N.on = false;
    for (const f of N.F) f.car = null;
  };
  // у игрока пропал интернет: каналы молчат, через ms браузер признаёт обрыв
  // late: через сколько после этого обрыв заметит другая сторона
  G.cut = async (ms = 300, late = 0) => {
    const L = [];
    for (const c of G.peer.C) if (c.other) L.push(c);
    for (const c of L) c.cut = c.other.cut = 1;
    await wait(ms);
    for (const c of L) c.emit('iceStateChanged', 'failed');
    if (late) await wait(late);
    for (const c of L) c.other.emit('iceStateChanged', 'failed');
  };
  // игра перезапускается и скоро вернётся: другая карта, другая графика
  G.again = () => {
    win.__again = 1;
    G.kill();
  };
  // игра вылетела: страница не успела ничего сказать друзьям
  G.crash = () => {
    off.length = 0;
    G.kill();
  };
  // закрыли окно игры
  G.kill = () => {
    clearInterval(iv);
    for (const f of off) f();
    N.R = null;
    G.dead = 1;
    if (G.peer && !G.peer.destroyed) G.peer.destroy();
  };
  G.stop = () => clearInterval(iv);
  return G;
}
// отчёт
export const T = { n: 0, bad: 0 };
export const is = (t, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  T.n++;
  if (!ok) T.bad++;
  console.log((ok ? 'верно  ' : 'ПЛОХО  ') + t + (ok ? '' : ': вышло ' + JSON.stringify(a) + ', нужно ' + JSON.stringify(b)));
  return ok;
};
export const end = () => {
  console.log(T.bad ? `ИТОГ: ПЛОХО ${T.bad} из ${T.n}` : `ИТОГ: ВСЁ ВЕРНО, ${T.n}`);
  process.exit(T.bad ? 1 : 0);
};
