// Инструктаж: карточки с управлением и учебный заезд, где каждый шаг засчитывается действием
import { key, calm } from './glass.js';
import { KB } from './keys.js';
export function initTut(g) {
  const $ = i => document.getElementById(i),
    el = (t, c, x) => {
      const e = document.createElement(t);
      if (c) e.className = c;
      if (x != null) e.textContent = x;
      return e;
    };
  const T = () => g.touch,
    box = el('div');
  box.id = 'tut';
  box.hidden = true;
  document.body.append(box);
  const dlg = el('div');
  dlg.id = 'how';
  dlg.className = 'x-modal';
  dlg.hidden = true;
  document.body.append(dlg);
  // под открытым окном меню и приборы не просвечивают: стиль смотрит на этот класс (остальные окна отмечает fast.js, но этого ещё нет, когда он начинает)
  new MutationObserver(() => document.body.classList.toggle('w-how', !dlg.hidden)).observe(dlg, { attributes: true, attributeFilter: ['hidden'] });
  // подписи: [с клавиатуры, с телефона]
  const K = (a, b) => (T() ? b : a),
    N = KB.show; // клавиши подписаны так, как их назначил игрок
  let i = -1,
    A = null,
    done = 0,
    S = [];
  const steps = () => [
    { n: 'Газ', t: 'Разгонись до 90 км/ч', k: K([N('gas')], ['газ']), f: P => P.speed / 25 },
    {
      n: 'Руль',
      t: 'Поверни влево, потом вправо',
      k: K([N('lf'), N('rt')], ['◀', '▶']),
      f: (P, dt, m) => {
        const s = g.I.st;
        if (s > 0.3) m.a = Math.min(0.35, (m.a || 0) + dt);
        if (s < -0.3) m.b = Math.min(0.35, (m.b || 0) + dt);
        return ((m.a || 0) + (m.b || 0)) / 0.7;
      },
    },
    {
      n: 'Занос',
      t: K(`Набери скорость, зажми ${KB.say('hb')} и руль`, 'Набери скорость, зажми стоп и руль') + '. Занос копит нитро',
      k: K([N('hb'), N('lf')], ['стоп', '◀']),
      f: (P, dt, m) => {
        if (P.ds) m.a = (m.a || 0) + dt;
        return (m.a || 0) / 0.5;
      },
    },
    {
      n: 'Нитро',
      t: 'Держи кнопку, пока есть запас',
      k: K([N('nos')], ['N₂O']),
      s: P => {
        P.nos = 1;
      },
      f: (P, dt, m) => {
        if (P.nosOn) m.a = (m.a || 0) + dt;
        if (P.nos < 0.12) P.nos = 1;
        return (m.a || 0) / 0.8;
      },
    },
    {
      n: 'Двойное нитро',
      t: 'Нажми два раза быстро. С полным баком ещё и ударит волной',
      k: K([N('nos'), N('nos')], ['N₂O', 'N₂O']),
      s: P => {
        P.nos = 1;
      },
      f: (P, dt, m) => {
        if (P.nosM == 2) m.a = 1;
        if (!P.nosOn) P.nos = 1;
        return m.a || 0;
      },
    },
    {
      n: 'Выстрел',
      t: 'Способности лежат на дороге. Вот тебе таран, стреляй в машину впереди',
      k: K([N('fire')], ['огонь']),
      tg: 1,
      s: () => g.give(1),
      f: (P, dt, m, sh) => {
        if (sh) m.a = (m.a || 0) + dt;
        else g.give(1);
        return (m.a || 0) / 1.6;
      },
    },
    {
      n: 'Воронка',
      t: 'Затягивает всех вокруг себя, потом взрывается',
      k: K([N('fire')], ['огонь']),
      tg: 1,
      s: () => g.give(8),
      f: (P, dt, m, sh) => {
        if (sh) m.a = (m.a || 0) + dt;
        else g.give(8);
        return (m.a || 0) / 3.4;
      },
    },
    {
      n: 'Назад',
      t: 'Соперник за спиной. Зажми, посмотри назад и отпусти',
      k: K([N('back')], ['назад']),
      tg: -1,
      s: () => g.give(0),
      f: (P, dt, m, sh) => {
        if (sh && sh.b) m.a = (m.a || 0) + dt;
        else if (sh) {
          g.clear();
          g.give(0);
        } else g.give(0);
        return (m.a || 0) / 1.2;
      },
    },
    {
      n: 'Лишнее долой',
      t: K(`Убери способность из слота. ${N('swap')} меняет их местами`, 'Нажми крестик на значке'),
      k: K([N('drop')], ['×']),
      s: () => {
        g.give(5);
        g.give(4);
      },
      f: (P, dt, m, sh, dp) => (dp ? 1 : 0),
    },
    {
      n: 'Готово',
      t: 'Голубые рамы ведут на крыши, жёлтые сквозь дома: так короче. ' + K('Застрял? Жми ' + N('reset'), 'Застрял? Машину вернёт сама'),
      k: [],
      e: 4.5,
      f: (P, dt, m) => (m.a = (m.a || 0) + dt) / 4.5,
    },
  ];
  const caps = (L, p) => {
    for (const x of L) p.append(el('kbd', x.length > 6 ? 'long' : '', x));
  };
  function show() {
    const s = S[i];
    box.replaceChildren();
    const h = el('div', 'th');
    h.append(el('i', '', i + 1 + ' из ' + S.length), el('b', '', s.n));
    const k = el('div', 'tk_');
    caps(s.k, k);
    const p = el('p', '', s.t),
      b = el('u'),
      f = el('s');
    b.append(f);
    const r = el('div', 'tb'),
      n = el('button', '', 'Пропустить'),
      x = el('button', '', 'Выйти');
    n.onclick = () => next();
    x.onclick = () => stop();
    r.append(n, x);
    box.append(h, k, p, b, r);
    box.f = f;
    box.classList.remove('in');
    void box.offsetWidth;
    box.classList.add('in');
  }
  function next() {
    i++;
    A = {};
    g.shot = null;
    g.drop = 0;
    if (i >= S.length) {
      const first = g.reward();
      stop();
      g.hint(first ? 'Инструктаж пройден, +500 ₽' : 'Инструктаж пройден');
      return;
    }
    show();
    S[i].s?.(g.P);
  }
  function begin() {
    S = steps();
    i = -1;
    done = 0;
    box.hidden = false;
    next();
  }
  function stop() {
    box.hidden = true;
    i = -1;
    g.exit();
  }
  // соперник для стрельбы держится там, где нужно шагу
  function step(dt) {
    if (i < 0) return;
    const P = g.P,
      s = S[i],
      r = g.riv[0];
    P.dmg = 0;
    if (r && !r.wr) {
      r.arm = [];
      r.dmg = Math.min(r.dmg || 0, 0.9);
      const at = s.tg ? (s.tg > 0 ? 42 : -24) : 90;
      let d = r.dist - P.dist;
      if (Math.abs(d - at) > 150) {
        r.place(P.dist + at, P.d > 0 ? -3 : 3);
        r.v = Math.max(12, P.speed);
        r.ghost = 0;
        d = at;
      }
      r.v = Math.max(6, P.speed + Math.max(-14, Math.min(16, (at - d) * 0.7)));
    }
    if (g.wreck()) return;
    const v = done > 0 ? 1 : Math.max(0, Math.min(1, s.f(P, dt, A, g.shot, g.drop) || 0));
    if (box.f) box.f.style.transform = `scaleX(${v.toFixed(3)})`;
    if (v >= 1 && !done) {
      done = 0.55;
      box.classList.add('ok');
      g.snd();
    }
    if (done > 0 && (done -= dt) <= 0) {
      done = 0;
      box.classList.remove('ok');
      next();
    }
  }
  // карточки с управлением
  function open(first) {
    const Q = T()
      ? [
          ['Газ и тормоз', ['газ', 'стоп'], 'Стоп на месте включает задний ход'],
          ['Занос', ['стоп', '◀'], 'Тормоз вместе с рулём. Копит нитро'],
          ['Разворот 360°', ['стоп', 'стоп'], 'Два раза быстро: сбивает соседа, даёт нитро'],
          ['Нитро', ['N₂O'], 'Держи, сколько нужно'],
          ['Двойное нитро', ['N₂O', 'N₂O'], 'Два раза быстро: рвёт сильнее и жжёт весь запас'],
          ['Выстрел', ['огонь'], 'Первая способность в слоте'],
          ['Назад', ['назад'], 'Зажми и смотри, отпусти и выстрелишь'],
          ['Слоты', ['×'], 'Крестик убирает лишнее'],
          ['Вид и пауза', ['вид', 'II'], 'Вверху экрана'],
        ]
      : [
          ['Езда', [N('gas'), N('lf'), N('brk'), N('rt')], (/^Arrow/.test(KB.keys('gas')[1]) ? 'Или стрелки. ' : '') + N('brk') + ' на месте включает задний ход'],
          ['Занос', [N('hb'), N('lf')], 'Вместе с рулём. Копит нитро'],
          ['Разворот 360°', [N('brk'), N('brk')], 'Два раза быстро: сбивает соседа, даёт нитро'],
          ['Нитро', [N('nos')], 'Держи, сколько нужно'],
          ['Двойное нитро', [N('nos'), N('nos')], 'Два раза быстро: рвёт сильнее и жжёт весь запас'],
          ['Выстрел', [N('fire')], 'Первая способность в слоте'],
          ['Назад', [N('back')], `Зажми и смотри, отпусти и выстрелишь. ${N('look')} просто смотреть`],
          ['Слоты', [N('swap'), N('drop')], `${N('swap')} меняет, ${N('drop')} убирает лишнее`],
          ['Изюминка', [N('perk')], 'Своё умение у каждой машины: прыжок, рывок, щит. Какое, написано в гараже'],
          ['Ещё', [N('reset'), N('cam'), N('photo')], 'Вернуть машину, вид, фото. Любую клавишу можно сменить в настройках'],
        ];
    // карточки стоят двумя крыльями вокруг машины, как и всё меню
    const G = el('div', 'x-glass'),
      W = ['l', 'r'].map(c => el('div', 'x-wing ' + c)),
      half = Math.ceil(Q.length / 2);
    W[0].append(el('h2', 'x-name', 'Как играть'));
    Q.forEach(([n, k, t], i) => {
      const c = el('div', 'x-pane x-how' + (k.length > 3 ? ' wasd' : '')),
        kk = el('div', 'x-caps');
      caps(k, kk);
      c.append(kk, el('b', '', n), el('span', '', t));
      W[i < half ? 0 : 1].append(c);
    });
    const r = el('div', 'x-low'),
      go = key('Пройти обучение', () => {
        close();
        g.start();
      }, 'main mid'),
      no = key(first ? 'Сразу играть' : 'Закрыть', () => close(), 'mid');
    r.append(go, no);
    G.append(...W, r);
    dlg.replaceChildren(G);
    dlg.hidden = false;
    if (!calm) {
      const up = (e, x, i) => e.animate([{ translate: x, opacity: 0 }, {}], { duration: 220, delay: i * 30, easing: 'cubic-bezier(.2,.9,.2,1)', fill: 'backwards' });
      W.forEach((w, n) => [...w.children].forEach((e, i) => up(e, (n ? 4.5 : -4.5) + 'rem 0', i)));
      [no, go].forEach((e, i) => up(e, '0 3rem', 3 + i));
    }
    go.focus();
  }
  const close = () => {
    dlg.hidden = true;
  };
  addEventListener(
    'keydown',
    e => {
      if (!dlg.hidden && e.code == 'Escape') {
        close();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  return {
    begin,
    stop,
    step,
    open,
    close,
    get on() {
      return i >= 0;
    },
    isOpen: () => !dlg.hidden,
    hide() {
      box.hidden = true;
      i = -1;
    },
  };
}
