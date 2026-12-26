// Подарки: владелец игры видит, кто её сейчас открыл, и дарит миллион любому.
// Сообщение «gift» платформа разрешает отправлять только владельцу и редакторам, поэтому подделать его нельзя
const SUM = 1e6,
  rub = v => v.toLocaleString('ru') + ' ₽';
export async function initGift(g) {
  // g: store, add(n), name(), hint(t)
  const use = async n => {
    try {
      return (await window.claude?.use?.(n)) || null;
    } catch {
      return null;
    }
  };
  const U = await use('user');
  let own = false;
  try {
    own = (await U?.isOwner()) === true;
  } catch {}
  if (own && !g.store.get('gift2', 0)) {
    g.store.set('gift2', 1);
    g.add(Math.max(0, 999999999 - g.cash()));
    g.hint('На счету ' + rub(g.cash()));
  }
  const R = await use('room');
  if (!R) return;
  const me = () => R.peers().find(p => p.sameTab)?.peer;
  const nick = () => R.presence({ nm: String(g.name() || '').slice(0, 12) }).catch(() => {});
  nick();
  R.on(
    'gift',
    m => {
      const d = m.data;
      if (!d || typeof d.id != 'string' || !me() || d.to !== me()) return;
      const L = g.store.get('gifts', []);
      if (!L.includes(d.id)) {
        L.push(d.id);
        g.store.set('gifts', L.slice(-40));
        g.add(SUM);
        g.hint('Тебе подарили ' + rub(SUM));
      }
      R.presence({ got: d.id }).catch(() => {});
    },
    () => {},
  );
  if (!own) return;
  const box = document.getElementById('xgft'),
    wait = new Map(),
    NM = {};
  let key = '';
  const draw = async () => {
    const L = R.peers().filter(p => p.kind == 'viewer');
    const ids = [...new Set(L.map(p => p.by).filter(Boolean))].filter(i => !NM[i]);
    if (ids.length && U.profiles)
      try {
        const q = await U.profiles(ids);
        for (const i of ids) NM[i] = q?.[i]?.name || '';
      } catch {}
    const V = L.map(p => {
        const w = wait.get(p.peer),
          ok = w && p.presence.got === w.id;
        return {
          p,
          n: (p.by && NM[p.by]) || (typeof p.presence.nm == 'string' && p.presence.nm.slice(0, 12)) || 'Игрок без имени',
          ok,
          w: !!w && !ok,
        };
      }),
      k = JSON.stringify(V.map(v => [v.p.peer, v.n, v.ok, v.w]));
    if (k == key) return;
    key = k;
    const h = document.createElement('h3');
    h.textContent = 'Подарить миллион';
    box.replaceChildren(
      h,
      ...V.map(v => {
        const r = document.createElement('div'),
          s = document.createElement('span'),
          b = document.createElement('button');
        s.textContent = v.n + (v.p.sameTab ? ' (ты)' : '');
        b.className = 'x-opt';
        b.textContent = v.ok ? 'Дошло, ещё раз' : v.w ? 'Отправляю' : 'Подарить';
        b.disabled = v.w;
        b.onclick = () => {
          const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
          wait.set(v.p.peer, { id });
          draw();
          R.emit('gift', { to: v.p.peer, id }).catch(e => {
            wait.delete(v.p.peer);
            draw();
            g.hint(e?.code == 'not_permitted' ? 'Дарить может только владелец' : 'Не отправилось, попробуй ещё раз');
          });
          setTimeout(() => {
            const w = wait.get(v.p.peer);
            if (w?.id == id && R.peers().find(q => q.peer == v.p.peer)?.presence.got !== id) {
              wait.delete(v.p.peer);
              draw();
              g.hint(v.n + ': не дошло. Пусть обновит страницу');
            }
          }, 6000);
        };
        r.append(s, b);
        return r;
      }),
    );
    if (L.length < 2) {
      const p = document.createElement('p');
      p.textContent = 'Друг появится здесь, когда откроет игру';
      box.append(p);
    }
    box.hidden = false;
  };
  R.onPeers(
    () => draw(),
    () => {
      box.hidden = true;
    },
  );
  draw();
}

// Перевод из своего кошелька друзьям в комнате. Деньги списываются сразу, а если друг не подтвердил, возвращаются.
// Канал сохраняет порядок: подтверждение всегда приходит раньше прощания, поэтому друг, ушедший молча, денег не получил,
// а если ушёл отправитель, его перевод дошёл раньше прощания
export function initPay(g) {
  // g: store, add(n), cash(), hint(t), NET
  const N = g.NET,
    box = document.getElementById('xpay');
  let to = null,
    sum = 10000,
    wait = null,
    key = '';
  const el = (t, c, x) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (x != null) e.textContent = x;
    return e;
  };
  // late: возвращённые переводы. Вдруг друг деньги взял, а его ответ потерялся: при встрече он назовёт номера, и мы сочтёмся
  const S = g.store,
    list = k => [S.get(k, [])].flat(),
    back = w => {
      S.set('sent', null);
      S.set('late', (late = [...late.slice(-9), { id: w.id, v: w.v, n: w.n }]));
      g.add(w.v);
    };
  let late = list('late');
  const done = ok => {
    const w = wait;
    if (!w) return;
    wait = null;
    clearTimeout(w.t);
    N.R?.presence({ pay: null }).catch(() => {});
    if (ok) {
      S.set('sent', null);
      g.hint(w.n + ' получил ' + rub(w.v));
    } else {
      back(w);
      g.hint(w.n + ' не ответил, деньги вернулись');
    }
    draw();
  };
  // игру закрыли, пока перевод был в пути: деньги снова на счету
  {
    const w = S.get('sent', null);
    if (w?.id && w.v > 0) back(w);
  }
  const send = () => {
    const f = N.F.find(q => q.p == to),
      v = Math.floor(sum);
    if (!f || wait || !N.R) return;
    if (!(v >= 1)) {
      g.hint('Впиши сумму');
      return;
    }
    if (v > g.cash()) {
      g.hint('У тебя столько нет');
      return;
    }
    const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    S.set('sent', { id, v, n: N.name(f) });
    g.add(-v);
    wait = { id, v, n: N.name(f), p: f.p, R: N.R, at: performance.now() };
    wait.t = setTimeout(() => done(false), 9000);
    N.R.presence({ pay: [f.p, v, id] }).catch(() => done(false));
    draw();
  };
  function draw() {
    const F = N.R && N.code && !N.busy ? N.F : [];
    box.hidden = !F.length;
    if (!F.length) {
      key = '';
      return;
    }
    if (!F.some(f => f.p == to)) to = F[0].p;
    const k = [F.map(f => f.p + N.name(f)), to, !!wait].join('|');
    if (k == key) return;
    key = k;
    const w = el('div', 'x-seg'),
      s = el('div', 'x-seg'),
      i = el('input', 'x-in'),
      b = el('button', 'x-opt', wait ? 'Отправляю' : 'Отправить');
    F.forEach(f => {
      const q = el('button', 'x-opt', N.name(f));
      q.setAttribute('aria-pressed', f.p == to);
      q.onclick = () => {
        to = f.p;
        draw();
      };
      w.append(q);
    });
    i.inputMode = 'numeric';
    i.setAttribute('aria-label', 'Сумма перевода');
    const show = () => {
      i.value = sum ? sum.toLocaleString('ru') : '';
    };
    show();
    i.oninput = () => {
      sum = Math.min(999999999, +i.value.replace(/\D/g, '') || 0);
      show();
    };
    i.onkeydown = e => {
      e.stopPropagation();
      if (e.key == 'Enter') send();
    };
    for (const v of [1000, 10000, 100000, 1000000]) {
      const q = el('button', 'x-opt', v < 1e6 ? v / 1000 + ' тыс.' : '1 млн');
      q.onclick = () => {
        sum = v;
        show();
      };
      s.append(q);
    }
    b.disabled = !!wait;
    b.onclick = send;
    const r = el('div', 'x-send');
    r.append(i, b);
    box.replaceChildren(el('h3', '', 'Дать денег'), w, s, r);
  }
  return {
    draw,
    // номера взятых переводов: называем их при каждом входе в комнату
    got: () => list('gifts').slice(-6),
    // друг пропал из комнаты. w: 'me' вышел я сам, 'cut' связь оборвалась и комната сейчас ищется снова, иначе ушёл он
    left(f, w) {
      if (!wait || f.p != wait.p) return;
      if (w == 'me') done(performance.now() - wait.at < 1000); // только что отправил и вышел: дошло раньше прощания. А если ответа нет давно, связь уже мертва и деньги никуда не ушли
      else if (w == 'cut') {
        clearTimeout(wait.t);
        wait.t = setTimeout(() => done(false), 25000);
      } else done(false);
    },
    seen(f, p) {
      // пришло новое состояние друга: перевод мне или подтверждение моего
      const a = p.pay,
        me = N.me()?.peer;
      if (
        Array.isArray(a) &&
        me &&
        a[0] === me &&
        typeof a[2] == 'string' &&
        a[2].length < 40 &&
        Number.isInteger(a[1]) &&
        a[1] > 0 &&
        a[1] < 1e9
      ) {
        const L = S.get('gifts', []);
        if (!L.includes(a[2])) {
          L.push(a[2]);
          S.set('gifts', L.slice(-40));
          g.add(a[1]);
          g.hint(N.name(f) + ' дал тебе ' + rub(a[1]));
          N.R?.presence({ pgot: a[2], pgs: L.slice(-6) }).catch(() => {});
        }
      }
      // после обрыва у друга новый адрес, поэтому узнаём по номеру перевода
      const has = id => p.pgot === id || (Array.isArray(p.pgs) && p.pgs.includes(id));
      if (wait && has(wait.id)) done(true);
      else if (wait && f.p == wait.p) {
        if (N.R && wait.R !== N.R) {
          // вернулись в комнату после обрыва, подтверждения нет: просим ещё раз. Номер тот же, дважды друг не возьмёт
          wait.R = N.R;
          N.R.presence({ pay: [wait.p, wait.v, wait.id] }).catch(() => {});
        }
      }
      const w = late.find(q => has(q?.id));
      if (w) {
        S.set('late', (late = late.filter(q => q !== w)));
        g.add(-Math.min(w.v, g.cash()));
        g.hint(w.n + ' всё-таки получил ' + rub(w.v));
      }
    },
  };
}
