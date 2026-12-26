// Аккаунты на этом компьютере: логин и пароль, у каждого свой прогресс. Пароль нигде не хранится, только отпечаток (PBKDF2).
// Прогресс текущего игрока лежит в обычных ключах pk_*; при смене игрока он складывается в pk_acc, а на его место ложится чужой.
import { el, key, rub } from './glass.js';
// владелец игры: его отпечаток вшит, поэтому этот логин нельзя занять, а войти может только тот, кто знает пароль (tools/owner.mjs)
import { OWNER } from './owner.js';

export const RICH = 999999999;
const ITER = 310000,
  OWNKEY = 'pk_acc',
  ME = 'pk_me',
  // это общее для компьютера, а не для игрока
  SHARED = new Set([OWNKEY, ME, 'pk_load', 'pk_lt', 'pk_undo', 'pk_bad']),
  // в настройках pk_opt2 это прогресс, а не вкус: купленные машины и детали, внешний вид, ступень карьеры. Новому игроку не достаётся
  MINE = ['car', 'main', 'last', 'cols', 'sty', 'own', 'have', 'stage'],
  low = s => String(s || '').trim().toLowerCase().replace(/ё/g, 'е'),
  hexOf = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join(''),
  bytes = h => new Uint8Array(h.match(/../g).map(v => parseInt(v, 16))),
  read = (k, d) => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch {
      return d;
    }
  },
  write = (k, v) => {
    localStorage.setItem(k, JSON.stringify(v));
    window.__pkSaved?.();
  };
const derive = async (pw, salt) => {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return hexOf(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: ITER }, k, 256));
  },
  sha = async h => hexOf(await crypto.subtle.digest('SHA-256', bytes(h)));

export const Acc = {
  name: '',
  own: false,
  // кто вошёл в прошлый раз. Ключ владельца проверяется каждый запуск: подправить файл сохранения руками недостаточно
  async start() {
    const m = read(ME, null),
      a = m?.n && this.list()[low(m.n)];
    this.name = '';
    this.own = false;
    if (!a) return;
    this.name = a.n;
    this.own = low(a.n) === OWNER.n && !!m.k && (await sha(m.k).catch(() => '')) === (a.h || OWNER.h);
    if (low(a.n) === OWNER.n && !this.own) this.name = '';
  },
  list: () => read(OWNKEY, {}).L || {},
  // спрашивали ли уже, кто играет
  asked: () => read(ME, null) != null,
  bad(n, p) {
    if (!/^[A-Za-zА-Яа-яЁё0-9_-]{2,16}$/.test(n)) return 'Логин: от 2 до 16 букв, цифр, без пробелов';
    if (p.length < 4) return 'Пароль: хотя бы 4 знака';
    return '';
  },
  snap() {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith('pk_') && !SHARED.has(k)) o[k] = localStorage.getItem(k);
    }
    return o;
  },
  // сменить игрока: нынешний прогресс убрать в его ячейку, новый достать. data null: начать с нуля, но со своими настройками экрана и звука
  // Сначала старый прогресс надёжно лежит в своей ячейке и только потом меняются обычные ключи: погаснет свет посередине, ничего не пропадёт.
  // Для этого рядом лежит пометка mv: кого впускаем и что уже сделано (1 меняются обычные ключи, 2 они уже новые). Снимает её mend
  swap(to, data, keep) {
    const A = read(OWNKEY, {}),
      from = low(read(ME, null)?.n);
    A.L = A.L || {};
    A.mv = { to, p: 1 };
    const now = this.snap();
    if (!keep) {
      if (!data) {
        data = {};
        let o = {};
        try {
          o = JSON.parse(now.pk_opt2) || {};
        } catch {}
        for (const k of MINE) delete o[k];
        data.pk_opt2 = JSON.stringify(o);
        for (const k of ['pk_keys', 'pk_v9', 'pk_v10', 'pk_v11', 'pk_v12', 'pk_seen2', 'pk_tut1', 'pk_kh', 'pk_qs2']) if (now[k] != null) data[k] = now[k];
      }
      if (from && A.L[from]) A.L[from].data = now;
      else A.g = now;
      try {
        write(OWNKEY, A);
        for (const k in now) localStorage.removeItem(k);
        for (const k in data) localStorage.setItem(k, data[k]);
      } catch {
        this.mend();
        throw Error('Не хватило места на диске. Всё осталось как было');
      }
    } else {
      A.g = null;
      A.mv.k = 1;
    }
    if (to && A.L[to]) delete A.L[to].data;
    A.mv.p = 2;
    return A;
  },
  // последний шаг: кто теперь играет
  seat(A, me) {
    try {
      write(OWNKEY, A);
      write(ME, me);
    } catch {
      this.mend();
      throw Error('Не хватило места на диске. Всё осталось как было');
    }
    this.mend();
  },
  // смена игрока оборвалась посередине (погас свет, кончилось место): прежний игрок остаётся со всем своим, у нового его прогресс снова в ячейке
  mend() {
    const A = read(OWNKEY, {}),
      m = A?.mv;
    if (!m) return;
    A.L = A.L || {};
    const from = low(read(ME, null)?.n);
    if (from != m.to) {
      if (m.k) delete A.L[m.to];
      else {
        if (m.p > 1) {
          // обычные ключи уже нового игрока: убрать к нему
          const s = this.snap();
          if (!m.to) A.g = s;
          else if (A.L[m.to]) A.L[m.to].data = s;
          m.p = 1;
          write(OWNKEY, A);
        }
        const c = from && A.L[from],
          d = (c ? c.data : A.g) || {};
        for (const k in this.snap()) localStorage.removeItem(k);
        for (const k in d) localStorage.setItem(k, d[k]);
        if (c) delete c.data;
        else A.g = null;
      }
    }
    delete A.mv;
    write(OWNKEY, A);
  },
  // создать. Первый аккаунт забирает то, что накатал гость
  async make(n, p) {
    n = n.trim();
    const id = low(n),
      e = this.bad(n, p),
      L = this.list();
    if (e) throw Error(e);
    if (L[id] || id === OWNER.n) throw Error('Логин занят, придумай другой');
    const s = hexOf(crypto.getRandomValues(new Uint8Array(16))),
      h = await sha(await derive(p, s)),
      A = this.swap(id, null, !read(ME, null)?.n && !Object.keys(L).length);
    A.L[id] = { n, s, h, at: Date.now() };
    this.seat(A, { n });
    if (!localStorage.getItem('pk_nick')) localStorage.setItem('pk_nick', JSON.stringify(n.slice(0, 12)));
    window.__pkSaved?.();
  },
  async enter(n, p) {
    const id = low(n),
      L = this.list(),
      own = id === OWNER.n,
      a = L[id] || (own ? { n: OWNER.show, at: Date.now() } : null);
    // проверка идёт одинаково долго и для несуществующего логина
    const k = await derive(p || ' ', a?.s || OWNER.s),
      h = await sha(k);
    if (!a || h !== (a.h || OWNER.h)) throw Error('Логин или пароль не подходит');
    if (low(read(ME, null)?.n) === id) return write(ME, own ? { n: a.n, k } : { n: a.n });
    const first = own && !L[id] && !read(ME, null)?.n,
      A = this.swap(id, a.data || null, first);
    A.L[id] = { ...a, ...(A.L[id] || {}) };
    delete A.L[id].data;
    this.seat(A, own ? { n: a.n, k } : { n: a.n });
  },
  guest() {
    if (!read(ME, null)?.n) return write(ME, { g: 1 });
    const g = read(OWNKEY, {}).g || null,
      A = this.swap('', g);
    A.g = null;
    this.seat(A, { g: 1 });
  },
  async change(old, p) {
    const A = read(OWNKEY, {}),
      id = low(this.name),
      a = A.L?.[id];
    if (!a) return;
    if (p.length < 4) throw Error('Пароль: хотя бы 4 знака');
    if ((await sha(await derive(old || ' ', a.s || OWNER.s))) !== (a.h || OWNER.h)) throw Error('Нынешний пароль не подходит');
    a.s = hexOf(crypto.getRandomValues(new Uint8Array(16)));
    const k = await derive(p, a.s);
    a.h = await sha(k);
    write(OWNKEY, A);
    if (this.own) write(ME, { n: a.n, k });
  },
  // что лежит в сохранении игрока: деньги и ступень карьеры
  brief(a, cur) {
    const d = cur ? null : a.data || {},
      g = (k, z) => {
        try {
          return JSON.parse(cur ? localStorage.getItem(k) : d[k]) ?? z;
        } catch {
          return z;
        }
      };
    return low(a.n) === OWNER.n ? 'Денег сколько хочешь' : rub(g('pk_cash', 0)) + ', карьера ' + Object.keys(g('pk_career', {})).length;
  },
};

// окно: слева вход, справа кто уже играл на этом компьютере
export function initAccount(g) {
  const dlg = document.getElementById('acc');
  let mode = 'in',
    busy = 0,
    first = null,
    pick = '';
  const field = (t, type, v, ac) => {
    const w = el('label', 'x-fld'),
      i = el('input', 'x-in');
    i.type = type;
    i.value = v || '';
    i.autocomplete = ac;
    i.spellcheck = false;
    i.maxLength = type == 'password' ? 64 : 16;
    w.append(el('span', '', t), i);
    return [w, i];
  };
  // через addEventListener: если обработчик onkeydown вернёт false, браузер не напечатает букву
  const onEnter = (i, f) =>
    i.addEventListener('keydown', e => {
      if (/^(Enter|NumpadEnter)$/.test(e.code)) f();
    });
  // здесь уже лежит прогресс нового игрока: сохранять нечего, иначе машины и обвес прежнего легли бы поверх
  const go = () => {
    window.__frozen = 1;
    g.cover(() => location.reload());
  };
  const close = () => {
    if (first && !Acc.asked()) Acc.guest();
    dlg.hidden = true;
    const f = first;
    first = null;
    f?.();
  };
  function draw() {
    const G = el('div', 'x-glass'),
      l = el('div', 'x-wing l'),
      r = el('div', 'x-wing r'),
      p = el('div', 'x-pane x-login'),
      m = el('p', 'x-err'),
      say = t => {
        m.textContent = t || '';
        if (t) {
          g.no?.();
          if (!g.calm) p.animate([{ translate: 0 }, { translate: '-.7rem' }, { translate: '.6rem' }, { translate: '-.3rem' }, { translate: 0 }], { duration: 260 });
        }
      },
      run = (b, f) => async () => {
        if (busy) return;
        busy = 1;
        b.disabled = true;
        say('');
        try {
          await f();
        } catch (e) {
          say(e.message);
        }
        busy = 0;
        b.disabled = false;
      };
    m.setAttribute('role', 'alert');
    const L = Acc.list(),
      me = low(Acc.name);
    if (Acc.name && mode != 'new' && !pick) {
      l.append(el('h2', 'x-name', Acc.name));
      if (mode == 'pass') {
        const [a, ai] = field('Нынешний пароль', 'password', '', 'current-password'),
          [b, bi] = field('Новый пароль', 'password', '', 'new-password'),
          k = key('Сменить пароль', null, 'main');
        k.onclick = run(k, async () => {
          await Acc.change(ai.value, bi.value);
          mode = 'in';
          draw();
          g.hint('Пароль сменён');
        });
        for (const i of [ai, bi]) onEnter(i, () => k.click());
        p.append(a, b, m, k, key('Назад', () => ((mode = 'in'), draw())));
      } else {
        p.append(
          el('p', 'x-text', Acc.own ? 'Ты владелец игры: деньги не кончаются, все краски открыты' : 'Прогресс хранится в твоём аккаунте на этом компьютере'),
          el('p', 'x-text', Acc.brief({ n: Acc.name }, 1)),
          key('Сменить пароль', () => ((mode = 'pass'), draw())),
          key('Выйти из аккаунта', () => {
            g.save?.();
            try {
              Acc.guest();
            } catch (e) {
              return say(e.message);
            }
            go();
          }),
        );
      }
    } else {
      const nw = mode == 'new';
      l.append(el('h2', 'x-name', nw ? 'Новый аккаунт' : 'Вход'));
      const [a, ai] = field('Логин', 'text', pick, 'username'),
        [b, bi] = field('Пароль', 'password', '', nw ? 'new-password' : 'current-password'),
        k = key(nw ? 'Создать' : 'Войти', null, 'main');
      k.onclick = run(k, async () => {
        g.save?.();
        await (nw ? Acc.make(ai.value, bi.value) : Acc.enter(ai.value, bi.value));
        go();
      });
      onEnter(ai, () => bi.focus());
      onEnter(bi, () => k.click());
      p.append(a, b, m, k, key(nw ? 'У меня уже есть аккаунт' : 'Создать аккаунт', () => ((mode = nw ? 'in' : 'new'), (pick = ''), draw())));
      setTimeout(() => (pick ? bi : ai).focus(), 60);
    }
    l.append(p);
    const O = Object.entries(L).filter(([id]) => id != me);
    if (O.length) {
      r.append(el('h3', '', 'Кто играл здесь'));
      for (const [, a] of O.slice(0, 6)) {
        const b = key(a.n, () => ((mode = 'in'), (pick = a.n), draw()), 'r acc');
        b.append(el('span', 'x-d', Acc.brief(a)));
        r.append(b);
      }
    }
    r.append(key(Acc.name ? 'Готово' : 'Играть без аккаунта', () => close(), 'r x-done'));
    G.append(l, r);
    dlg.replaceChildren(G);
  }
  const api = {
    open(f) {
      first = f || null;
      mode = 'in';
      pick = '';
      dlg.hidden = false;
      draw();
    },
    close,
    isOpen: () => !dlg.hidden,
  };
  addEventListener(
    'keydown',
    e => {
      if (dlg.hidden || e.code != 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (mode != 'in' || pick) {
        mode = 'in';
        pick = '';
        draw();
      } else close();
    },
    true,
  );
  return api;
}
