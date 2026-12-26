// Комнаты для версии под Windows. Игра (net.js) просит window.claude.use('room'):
// в онлайн-версии это даёт Claude, а здесь то же самое сделано через PeerJS (WebRTC, напрямую между компьютерами).
// Первый, кто занял код, становится узлом: остальные соединяются с ним, он пересылает состояния.
(() => {
  const PREFIX = 'polnyy-krug-v1-';
  const cfg = window.__peerCfg || {}; // свой сервер связи: desktop/settings.json → peer
  const say = m => Object.assign(new Error(m), {});
  const NONET = 'Сервер связи не отвечает. Проверь интернет и попробуй ещё раз';
  const NOROOM = 'Такой комнаты нет. Проверь код и что друг не закрыл игру';
  const NOP2P = 'Комната найдена, но соединиться с другом не вышло. Включите оба Radmin VPN или другую сеть и попробуйте снова';

  // открыть «адрес» на сервере связи; id=null — случайный
  const openPeer = id =>
    new Promise((ok, no) => {
      const p = id ? new Peer(id, cfg) : new Peer(cfg);
      const t = setTimeout(() => { p.destroy(); no(say(NONET)); }, 12000);
      p.once('open', () => { clearTimeout(t); ok(p); });
      p.on('error', e => {
        if (p.__ok) return;
        clearTimeout(t);
        p.destroy();
        no(Object.assign(say(NONET), { type: e.type }));
      });
    }).then(p => { p.__ok = 1; return p; });

  // «я в комнате»: запись снимается при любом выходе. Осталась после загрузки игры: значит, игра вылетела посреди комнаты и туда надо вернуться (main.js)
  const mark = v => { try { v ? sessionStorage.setItem('pk_in', v) : sessionStorage.removeItem('pk_in'); } catch {} };

  class Room {
    constructor(peer, hub) {
      this.p = peer;
      this.hub = hub; // true: я узел
      this.L = new Map([[peer.id, { peer: peer.id, sameTab: true, kind: 'viewer', presence: {} }]]);
      this.C = new Map(); // соединения
      this.cbs = new Set();
      this.dead = false;
      // сервер связи нужен только для входа новых: если отвалился, подключаемся заново
      peer.on('disconnected', () => { if (!this.dead) setTimeout(() => { if (!this.dead && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500); });
    }
    peers() { return [...this.L.values()]; }
    onPeers(cb, drop) { const o = { cb, drop }; this.cbs.add(o); this.ping(); return () => this.cbs.delete(o); }
    ping() {
      if (this.pend) return;
      this.pend = true;
      queueMicrotask(() => { this.pend = false; for (const o of [...this.cbs]) o.cb?.(this.peers()); });
    }
    // новое состояние: каждый раз новый объект, по нему net.js замечает изменения
    merge(id, d) {
      const was = this.L.get(id) || { peer: id, sameTab: false, kind: 'viewer', presence: {} };
      this.L.set(id, { ...was, presence: { ...was.presence, ...d } });
      this.ping();
    }
    async presence(d) {
      if (this.dead) return;
      d = JSON.parse(JSON.stringify(d));
      this.merge(this.p.id, d);
      this.cast(this.p.id, d);
    }
    cast(id, d, except) { for (const [k, c] of this.C) if (k !== except) this.push(c, id, d); }
    // если канал не успевает, изменения копятся и уходят одним сообщением
    push(c, id, d) {
      c.q ||= {};
      c.q[id] = { ...c.q[id], ...d };
      this.flush(c);
    }
    flush(c) {
      if (!c.open || !c.q) return;
      if ((c.dataChannel?.bufferedAmount || 0) > 24000) { c.w ||= setTimeout(() => { c.w = 0; this.flush(c); }, 15); return; }
      const q = c.q; c.q = null;
      c.send({ q });
    }
    add(c) {
      let gone = 0;
      const bye = () => {
        if (gone++) return;
        this.C.delete(c.peer);
        if (this.dead) return;
        if (this.hub) { this.L.delete(c.peer); for (const k of this.C.values()) if (k.open) k.send({ x: c.peer }); this.ping(); c.close?.(); }
        else { this.leave(); for (const o of [...this.cbs]) o.drop?.(this.why || ''); }
      };
      this.C.set(c.peer, c);
      if (this.hub) {
        for (const o of this.peers()) if (o.peer !== c.peer) this.push(c, o.peer, o.presence);
        this.merge(c.peer, {});
      }
      c.on('data', m => {
        if (!m || typeof m !== 'object') return;
        if (m.q && typeof m.q === 'object')
          for (const [id, d] of Object.entries(m.q)) {
            if (!d || typeof d !== 'object') continue;
            const who = this.hub ? c.peer : id; // узел верит только самому соединению
            if (who === this.p.id) continue;
            this.merge(who, d);
            if (this.hub) this.cast(who, d, c.peer);
          }
        if (m.x && !this.hub) { this.L.delete(m.x); this.ping(); }
        if (m.bye) { this.why = this.hub ? '' : m.bye === 2 ? 'soon' : 'bye'; bye(); }
      });
      c.on('close', bye);
      c.on('error', bye);
      c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') bye(); });
    }
    // уходим сами: сначала говорим об этом друзьям, иначе у них выход не отличить от обрыва связи
    // now: страница закрывается, ждать отправки нельзя. 2: игра только перезапускается и сейчас вернётся
    async leave(now) {
      if (this.dead) return;
      this.dead = true;
      if (cur === this) mark('');
      for (const c of this.C.values()) try { if (c.open) c.send({ bye: now === 2 ? 2 : 1 }); } catch {}
      const p = this.p;
      if (this.C.size && !now) await new Promise(q => setTimeout(q, 60));
      p.destroy();
    }
  }

  let cur = null;
  // as: 'host' только хозяин (адрес занят: ошибка busy), 'guest' только гость (адреса нет: ошибка none), без слова кто первый, тот и узел.
  // Гость узлом быть не должен: он выйдет, и комната рассыплется у всех
  async function join(name, as) {
    const id = PREFIX + name;
    let p, hub = as !== 'guest';
    if (hub)
      try { p = await openPeer(id); }
      catch (e) {
        if (e.type !== 'unavailable-id') throw e;
        if (as === 'host') throw Object.assign(e, { busy: 1 });
        hub = false;
      }
    p ||= await openPeer(null);
    const R = new Room(p, hub);
    if (hub) p.on('connection', c => c.on('open', () => (R.C.size < 8 ? R.add(c) : c.close())));
    else {
      const c = p.connect(id, { reliable: true, serialization: 'json' });
      try {
        await new Promise((ok, no) => {
          const t = setTimeout(() => no(say(NOP2P)), 15000);
          c.once('open', () => { clearTimeout(t); ok(); });
          p.on('error', e => { clearTimeout(t); no(Object.assign(say(e.type === 'peer-unavailable' ? NOROOM : NOP2P), { none: e.type === 'peer-unavailable' })); });
        });
      } catch (e) { p.destroy(); throw e; }
      R.add(c);
    }
    cur = R;
    mark((hub ? 'h' : 'j') + name.slice(-4));
    return R;
  }
  addEventListener('pagehide', () => cur?.leave(window.__again ? 2 : 1));
  // «Подарить миллион» есть только у владельца онлайн-версии, здесь для него пустые заглушки
  // sure: кто вышел, тот вышел. Соединение прямое, ждать, что друг сам появится снова, незачем
  const room = { sure: true, join, peers: () => [], presence: async () => {}, on() {}, onPeers: () => () => {}, emit: async () => {} };
  window.claude = { use: async n => (n === 'room' ? room : null) };
  window.__room = room;
})();
