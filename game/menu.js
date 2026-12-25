// Меню вокруг машины: главное окно, карьера, режимы, машины, задания, комната. Мастерская в shop.js, общие детали в glass.js, вид в neo.css
import { el, key, label, group, seg, colors, cells, stars, tier, hex, cl, rub, many, calm, slim, Deck } from './glass.js';
import { icon, TASKIC } from './icons.js';

const TITLE = { way: 'Карьера', mode: 'Режимы', net: 'С друзьями', car: 'Машины', shop: 'Мастерская', task: 'Задания' },
  TOD = ['день', 'закат', 'ночь', 'сумерки'],
  LVL = ['новички', 'гонщики', 'профи', 'легенды'],
  BARS = ['Скорость', 'Разгон', 'Поворот', 'Занос', 'Прочность'];

const quests = n => n + ' ' + many(n, 'задание', 'задания', 'заданий');

export function initMenu(g) {
  const $ = i => document.getElementById(i),
    { OPT, CARS, LIVE, MODES, CAREER, TASKS, EXTRA, PAINT, BASE, UPS, UPM, snd, NET, SC } = g,
    UIS = SC.UIS,
    root = $('menu');
  let tab = 'home',
    SHOP = null;
  const M = {},
    page = t => root.querySelector(`.x-page[data-p="${t}"]`),
    fill = (t, side, ...L) => page(t).querySelector('.x-wing.' + side)?.replaceChildren(...L.filter(Boolean));
  // щелчок при ходьбе по кнопкам; нажатие мышью озвучено ниже, одним местом для всех кнопок

  // ---------- переходы: старое окно уходит к краям, новое раскрывается следом. Любой переход можно оборвать следующим
  let MV = [],
    bye = null;
  const play = (e, k, ms, delay = 0, o = {}) => {
      const a = e.animate(k, { duration: ms, delay, easing: 'cubic-bezier(.2,.9,.2,1)', fill: 'backwards', ...o });
      MV.push(a);
      return a;
    },
    parts = p => [...p.querySelectorAll('.x-wing')].flatMap(w => [...w.children].filter(c => !c.hidden).map((c, i, L) => [c, w.classList.contains('r') ? 1 : -1, i, L.length])),
    low = p => [...p.querySelectorAll('.x-floor > *, .x-corner > *')].flatMap(c => (c.classList.contains('x-deck') ? [...c.children].filter(q => +q.style.opacity) : [c])),
    stop = () => {
      for (const a of MV) a.cancel();
      MV = [];
      bye?.classList.remove('bye');
      bye = null;
    };
  // уход начинается с того места, где застали: смена окон посреди перехода не дёргается
  const away = (p, keep) => {
    const A = parts(p),
      B = low(p),
      W = [...A.map(q => q[0]), ...B].map(c => {
        const s = getComputedStyle(c);
        return { opacity: s.opacity, translate: s.translate == 'none' ? '0 0' : s.translate };
      });
    stop();
    bye = p;
    p.classList.add('bye');
    const o = { easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'both' };
    const L = [
      ...A.map(([c, d, i], n) => play(c, [W[n], { opacity: 0, translate: d * 3.4 + 'rem 0' }], 120, Math.min(i, 4) * 9, o)),
      ...B.map((c, n) => play(c, [W[A.length + n], { opacity: 0, translate: '0 3rem' }], 110, 0, o)),
      play(p, [{ opacity: 1 }, { opacity: 1 }], 160),
    ];
    if (!keep)
      L.at(-1).onfinish = () => {
        if (bye !== p) return;
        for (const a of L) a.cancel();
        p.classList.remove('bye');
        bye = null;
      };
  };
  const come = (p, delay = 0) => {
    for (const [c, d, i, n] of parts(p)) play(c, [{ opacity: 0, translate: d * 7 + 'rem 0', scale: 0.86 }, { opacity: 1, offset: 0.5 }, {}], 340, delay + i * Math.min(34, 190 / n), { easing: 'cubic-bezier(.22,1.35,.4,1)' });
    low(p).forEach((c, i) => play(c, [{ opacity: 0, translate: '0 5rem', scale: 0.86 }, { opacity: 1, offset: 0.5 }, {}], 320, delay + 40 + Math.min(i, 6) * 20, { easing: 'cubic-bezier(.22,1.35,.4,1)' }));
  };
  // показать окно после заставки, убрать всё перед отъездом на старт, вернуть как было
  M.enter = () => {
    stop();
    if (calm) return;
    come(page(tab), 120);
    [...root.querySelectorAll('.x-top > *, .x-act > *, .x-credit')].forEach((c, i) => c.id != 'xlogo' && play(c, [{ opacity: 0 }, {}], 220, 200 + i * 25));
  };
  M.leave = () => {
    root.classList.add('off');
    away(page(tab), 1);
    for (const [q, y] of [['.x-top > *', -3], ['.x-act > *', 3], ['.x-credit', 0], ['#xlines', 0]])
      for (const c of root.querySelectorAll(q)) play(c, [{ opacity: getComputedStyle(c).opacity, translate: '0 0' }, { opacity: 0, translate: `0 ${y}rem` }], 160, 0, { easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'both' });
  };
  M.reset = () => {
    root.classList.remove('off');
    stop();
  };

  // ---------- отклик кнопок: наведение, нажатие, выбор. Одно место на все окна
  const NAMED = '.x-key,.x-opt,.x-card,.x-sw';
  let ovr = null,
    tkT = 0;
  addEventListener('pointerover', e => {
    const b = e.target.closest?.(NAMED);
    if (b === ovr) return;
    ovr = b;
    if (!b || b.disabled || e.pointerType == 'touch' || performance.now() - tkT < 45) return;
    tkT = performance.now();
    UIS.tick();
  });
  addEventListener(
    'click',
    e => {
      const b = e.target.closest?.(NAMED);
      if (!b || b.disabled || b.id == 'xgo') return;
      if (b.id == 'xbk' || b.classList.contains('x-done')) UIS.back();
      else if (b.classList.contains('x-key')) UIS.press();
      else UIS.step();
    },
    true,
  );

  // ---------- верхняя строка
  let cashV = null,
    cashTo = null;
  // пришли или ушли деньги: разница коротко видна под счётом
  const cashFx = d => {
    if (calm || root.hidden) return;
    const e = el('i', 'x-diff ' + (d > 0 ? 'y' : 'n'), (d > 0 ? '+' : '−') + rub(Math.abs(d)));
    $('xcash').append(e);
    e.animate([{ opacity: 0, translate: '0 -1rem' }, { opacity: 1, translate: '0 0', offset: 0.14 }, { opacity: 1, translate: '0 0', offset: 0.75 }, { opacity: 0, translate: d > 0 ? '0 -1.6rem' : '0 1.6rem' }], { duration: 1300, easing: 'ease-out' }).onfinish = () => e.remove();
  };
  // не хватило: счёт краснеет и вздрагивает
  M.poor = () => {
    UIS.poor();
    if (calm) return;
    $('xcash').animate([{ color: '#ff3b2b', translate: '0' }, { color: '#ff3b2b', translate: '-.6rem' }, { color: '#ff3b2b', translate: '.5rem' }, { color: '#ff3b2b', translate: '-.2rem' }, { color: '#ff3b2b', translate: '0', offset: 0.6 }, {}], { duration: 520 });
  };
  M.cash = () => {
    // цифры сбегают к новой сумме, а не прыгают
    const to = g.cash(),
      e = $('xcash');
    if (cashV == null || calm || root.hidden) {
      cashV = cashTo = to;
      e.textContent = rub(to);
    }
  };
  const cashStep = dt => {
    const to = g.cash();
    if (cashV == null) return;
    if (to !== cashTo) {
      cashFx(to - cashTo);
      cashTo = to;
    }
    if (cashV === to) return;
    cashV += (to - cashV) * Math.min(1, dt * 9);
    if (Math.abs(to - cashV) < 1) cashV = to;
    $('xcash').firstChild.data = rub(cashV);
  };
  let noteT;
  M.note = t => {
    const e = $('xnote');
    e.textContent = t;
    e.hidden = false;
    if (!calm) e.animate([{ translate: '0 -1.4rem', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.2,.9,.2,1)' });
    clearTimeout(noteT);
    noteT = setTimeout(() => (e.hidden = true), 3400);
  };

  // ---------- главное окно
  const plank = (t, c) => {
    const b = el('button', 'x-key big ' + c);
    b.dataset.to = t;
    b.append(icon(t, 'xl tw' + (t == 'way' || t == 'shop' ? ' on' : '')), el('span', 'x-t', TITLE[t]), el('span', 'x-d'));
    b.onclick = () => M.open(t);
    return b;
  };
  fill('home', 'l', ...['way', 'mode', 'net', 'car', 'shop', 'task'].map(t => plank(t, '')));
  M.hub = () => {
    label($('xacc'), g.acc() || 'Аккаунт');
    const k = Object.keys(g.career()).length,
      up = UPS.reduce((a, u) => a + (u[0] == 'g' ? 0 : g.upOf(u[0])), 0),
      s = {
        way: [k >= CAREER.length ? 'Пройдена целиком' : 'Ступень ' + (k + 1) + ' из ' + CAREER.length, k / CAREER.length],
        mode: [(MODES[OPT.mode] || MODES[0]).n, 0],
        net: ['До четырёх машин', 0],
        car: [CARS[OPT.car].name, 0],
        shop: [up ? 'Улучшений ' + up + ' из ' + (UPS.length - 1) * UPM : 'Мотор, краска, обвес', up / ((UPS.length - 1) * UPM)],
        task: [g.done().length + ' из ' + TASKS.length, g.done().length / TASKS.length],
      };
    for (const b of root.querySelectorAll('.x-key[data-to]')) {
      b.querySelector('.x-d').textContent = s[b.dataset.to][0];
      b.style.setProperty('--p', s[b.dataset.to][1].toFixed(3));
    }
  };

  // ---------- машины
  const bars = BARS.map(n => {
      const d = el('div', 'x-stat'),
        c = cells(24),
        v = el('b');
      d.append(el('span', '', n), v, c);
      return { d, c, v };
    }),
    carN = el('h2', 'x-name'),
    carK = el('p', 'x-kind'),
    carS = el('p', 'x-text'),
    carBy = el('p', 'x-by'), // кто сделал модель: этого требует её лицензия
    barB = el('div', 'x-stats');
  barB.append(...bars.map(b => b.d));
  {
    const p = el('div', 'x-pane');
    p.append(carN, carK, carS, barB, carBy);
    fill('car', 'l', p);
  }
  const carPaint = el('div'),
    carMain = key('Сделать основной', () => {
      g.setMain();
      M.cars();
    }, 'r'),
    carShop = key('В мастерскую', () => M.open('shop'), 'r'),
    carUps = el('p', 'x-text');
  {
    const p = el('div', 'x-pane');
    p.append(carPaint, carUps);
    fill('car', 'r', p, carShop, carMain);
  }
  // карточка: портрет приходит, когда до карточки доходит очередь быть на виду
  const cardOf = c => {
    const b = el('button', 'x-photo');
    b.append(el('canvas'), el('b', '', c.name), el('span', '', c.kind));
    b.dataset.id = c.id;
    if (c.ext) b.append(el('i', 'x-pr'));
    return b;
  };
  let VIS = LIVE; // что в ленте: все или отобранные
  const cards = new Map(LIVE.map(c => [c, cardOf(c)]));
  const Dcar = new Deck($('xcars'), {
    w: 21,
    on: i => g.pick(CARS.indexOf(VIS[i])),
    act: () => $('xgo').click(),
    see: b => faceOf(b),
  });
  // портреты прежних машин лежат одной лентой assets/cards.jpg, у новых свой файл рядом с машиной
  const OLD = LIVE.filter(c => !c.ext),
    ribbon = new Promise(ok => {
      const I = new Image();
      I.onload = () => ok(I);
      I.src = 'assets/cards.jpg';
    });
  const faceOf = b => {
    if (b.face) return;
    b.face = 1;
    const c = b.querySelector('canvas'),
      i = OLD.findIndex(q => q.id == b.dataset.id),
      put = (I, y, h) => {
        c.width = I.width;
        c.height = h;
        c.getContext('2d').drawImage(I, 0, -y);
      };
    if (i >= 0) return void ribbon.then(I => put(I, (i * I.height) / OLD.length, I.height / OLD.length));
    const I = new Image();
    I.onload = () => put(I, 0, I.height);
    I.src = 'assets/cars/' + b.dataset.id + '.jpg';
  };

  // ---------- поиск: слово, марка или класс. Нужен, когда машин больше, чем видно в ленте
  const find = { q: '', by: 'brand', v: '' },
    low1 = s => String(s).toLowerCase().replaceAll('ё', 'е'),
    // печатают и по-русски: «бмв», «феррари»
    RU = { BMW: 'бмв', Ferrari: 'феррари', Nissan: 'ниссан', Lamborghini: 'ламборгини ламба', Porsche: 'порше', Mercedes: 'мерседес', Audi: 'ауди', Ford: 'форд', Honda: 'хонда', Toyota: 'тойота', Mazda: 'мазда', Mitsubishi: 'мицубиси митсубиси', Subaru: 'субару', Dodge: 'додж', Chevrolet: 'шевроле', McLaren: 'макларен', Bugatti: 'бугатти', Koenigsegg: 'кенигсегг', Tesla: 'тесла', 'Land Rover': 'ленд ровер', 'Rolls-Royce': 'роллс ройс', Lancia: 'лянча', DeLorean: 'делореан' },
    fits = c => (!find.v || c[find.by] == find.v) && low1([c.name, c.brand, c.kind, RU[c.brand]].join(' ')).includes(low1(find.q.trim())),
    fbox = el('div', 'x-find'),
    fin = el('input', 'x-in'),
    fby = el('div'),
    fch = el('div', 'x-chips');
  fin.placeholder = 'Марка или модель';
  fin.type = 'search';
  fin.spellcheck = false;
  fin.setAttribute('aria-label', 'Поиск машины');
  const refind = quiet => {
    let L = LIVE.filter(fits);
    fbox.classList.toggle('none', !L.length);
    if (!L.length) return; // ничего не подошло: лента остаётся прежней, поле краснеет
    VIS = L;
    const c = CARS[g.want()],
      i = VIS.indexOf(c);
    Dcar.set(
      VIS.map(q => cards.get(q)),
      Math.max(0, i),
    );
    if (i < 0 && !quiet) g.pick(CARS.indexOf(VIS[0]));
    else M.cars();
  };
  const chips = () => {
    const N = new Map();
    for (const c of LIVE) N.set(c[find.by], (N.get(c[find.by]) || 0) + 1);
    const L = [...N].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    fch.replaceChildren(
      ...[['', LIVE.length], ...L].map(([v, n]) => {
        const b = el('button', 'x-opt', v || 'Все');
        b.append(el('i', '', n));
        b.setAttribute('aria-pressed', find.v == v);
        b.onclick = () => {
          find.v = v;
          chips();
          refind();
          fch.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
        };
        return b;
      }),
    );
    fby.replaceChildren(
      seg([['brand', 'Марка'], ['kind', 'Класс']], find.by, v => {
        find.by = v;
        find.v = '';
        chips();
        refind();
      }),
    );
  };
  if (LIVE.length > 7) {
    fbox.append(fin, fby, fch);
    page('car').append(fbox);
    fin.addEventListener('input', () => {
      find.q = fin.value;
      if (find.v) (find.v = ''), chips(); // слово ищет по всем машинам
      refind();
    });
    // Enter в поле: выбор сделан, фокус уходит на машину. Esc: поле пустеет, со второго раза закрывается окно
    fin.addEventListener('keydown', e => {
      if (e.code == 'Escape' && fin.value) {
        e.stopPropagation();
        fin.value = find.q = '';
        refind();
      }
      if (e.code == 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        Dcar.card?.focus({ preventScroll: true });
      }
    });
    fch.addEventListener(
      'wheel',
      e => {
        fch.scrollLeft += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        e.preventDefault();
      },
      { passive: false },
    );
    chips();
  }
  Dcar.set(
    VIS.map(c => cards.get(c)),
    Math.max(0, LIVE.indexOf(CARS[OPT.car])),
  );
  // кто стоит рядом в ленте: их машины готовим заранее
  M.around = () => {
    const i = VIS.indexOf(CARS[g.want()]),
      n = VIS.length;
    return i < 0 ? [] : [1, -1, 2].filter(d => Math.abs(d) < n).map(d => CARS.indexOf(VIS[(i + d + n) % n]));
  };
  // главная кнопка в «Машинах»: своя едет в гонку, чужую сначала покупают
  const buyKey = () => {
    const i = g.want(),
      c = CARS[i],
      m = MODES[OPT.mode] || MODES[0];
    $('xgo').classList.remove('poor');
    if (g.has(i)) return main(m.id == 'race' ? 'Гонка' : m.n, true);
    const p = c.pr - g.cash();
    main(p > 0 ? 'Не хватает ' + rub(p) : 'Купить за ' + rub(c.pr), true, p > 0 ? 'Цена ' + rub(c.pr) + '. Деньги дают за заезды, трюки и карьеру' : 'Останется у тебя навсегда', () => {
      if (!g.buyCar(i)) return M.poor(), M.note('Не хватает ' + rub(c.pr - g.cash()));
      UIS.buy('car');
      SC.flash(0.45);
      SC.kick?.(-0.34, 0.16);
      SC.rev(0.4, 7000, 2);
      M.cash();
      M.cars();
      M.note(c.name + ' теперь твоя');
    });
    $('xgo').classList.toggle('poor', p > 0);
  };
  M.stBars = c => {
    // пять характеристик: заводские числа и купленные улучшения
    const u = g.upOf;
    return [
      u('w') * 1.6 + u('e') * 0.8,
      (u('e') + u('k') * 0.6 + u('m') * 0.6) * 1.7,
      (u('t') + u('h')) * 2.2,
      u('d') * 3.4,
      u('a') * 3.6,
    ].map((v, i) => Math.min(100, c.st[i] + v));
  };
  M.cars = () => {
    const c = CARS[g.want()],
      i = VIS.indexOf(c),
      mine = g.has(g.want());
    root.classList.toggle('coming', g.want() != OPT.car); // машина ещё едет к витрине
    carN.textContent = c.name;
    carK.textContent = c.kind;
    carS.textContent = c.sub;
    carBy.replaceChildren();
    carBy.hidden = !c.by;
    if (c.by) {
      const a = el('a', '', c.by[0]);
      a.href = c.by[2];
      a.target = '_blank';
      carBy.append('Модель: ', a, ', ' + c.by[1]);
    }
    $('xcarn').textContent = c.name;
    M.stBars(c).forEach((v, i) => {
      bars[i].c.put(v / 100);
      bars[i].v.textContent = Math.round(v);
    });
    if (i >= 0 && Dcar.cur != i) Dcar.go(i, 1, 1);
    const on = g.mainId() == c.id;
    label(carMain, on ? 'Основная машина' : 'Сделать основной');
    carMain.disabled = on || !mine;
    carShop.disabled = !mine;
    for (const [q, b] of cards) {
      b.classList.toggle('mn', g.mainId() == q.id);
      if (q.ext) {
        const h = g.has(CARS.indexOf(q));
        b.classList.toggle('buy', !h);
        b.lastChild.textContent = h ? '' : rub(q.pr);
      }
    }
    if (tab == 'car') buyKey();
    const up = UPS.reduce((a, x) => a + (x[0] == 'g' ? 0 : g.upOf(x[0])), 0);
    carUps.textContent = up ? 'Улучшений стоит: ' + up + ' из ' + (UPS.length - 1) * UPM : 'Мотор пока заводской';
    carPaint.replaceChildren(c.g.livery ? group('Раскраска', el('p', 'x-text', 'Гоночная, с завода. Краска ей не нужна')) : group('Краска', paints()));
    M.hub();
    SHOP?.car();
  };
  // краски гаража: восемь обычных и восемь за задания. Общие для «Машин» и мастерской
  const paints = () => {
    const c = CARS[g.want()],
      d = g.own() ? 1e9 : g.done().length;
    return colors(
      PAINT.map(p => p[1] ?? c.col),
      null,
      (_, i) => {
        if (i >= BASE && d < PAINT[i][2]) return M.note('Краска «' + PAINT[i][0] + '» откроется за ' + quests(PAINT[i][2]) + '. Сейчас ' + d);
        g.paint(i);
        SC.flash(0.12);
      },
      {
        pick: 0,
        at: g.sty().col == null ? OPT.cols[c.id] || 0 : -1,
        names: PAINT.map((p, i) => (i >= BASE && d < p[2] ? p[0] + ', за ' + quests(p[2]) : p[0])),
        lock: i => i >= BASE && d < PAINT[i][2],
      },
    );
  };
  M.paints = paints;

  // ---------- карьера и режимы: слева о чём заезд, справа награда и трасса, внизу дуга
  const goals = (L, n) => {
    const d = el('div', 'x-goals');
    L.forEach((t, i) => {
      const r = el('div', i < n ? 'y' : '');
      r.append(tier(i + 1, i < n), el('span', '', t));
      d.append(r);
    });
    if (!L.length) d.append(el('p', 'x-text', 'Катайся, прыгай, выполняй задания'));
    return d;
  };
  const facts = L => {
    const d = el('dl', 'x-facts');
    for (const [a, b] of L) d.append(el('dt', '', a), el('dd', '', b));
    return d;
  };
  // снимок на карточке: k место на листе shots.webp, 0-7 режимы, 8-21 ступени карьеры, 22 город, 23 лес (tools/shots.py, pics.css)
  const shot = (k, c = 'x-shot') => {
    const s = el('span', c);
    s.append(el('i'));
    s.style.setProperty('--sx', k % 6);
    s.style.setProperty('--sy', (k / 6) | 0);
    s.setAttribute('aria-hidden', 'true');
    return s;
  };
  root.querySelector('.x-key.big[data-to="way"]')?.prepend(shot(15));
  const maps = {},
    track = t => {
      const p = el('div', 'x-pane'),
        c = maps[t] || (maps[t] = el('canvas', 'x-map'));
      if (!c.done) {
        c.width = c.height = 420;
        c.done = 1;
        g.map(c);
      }
      // место, где пройдёт заезд: снимок, на нём имя карты
      const s = shot(OPT.map ? 23 : 22, 'x-place');
      s.append(el('b', '', OPT.map ? 'Лес' : 'Город'), c);
      p.append(s, facts(g.track()));
      return p;
    };
  const card2 = (a, n, t, x, k) => {
    const b = el('button', 'x-info');
    if (k != null) b.classList.add('pic'), b.append(shot(k));
    b.append(a, el('b', '', n), el('span', '', t));
    if (x) b.append(x);
    return b;
  };
  const Dway = new Deck($('xways'), {
      w: 14.6,
      loop: 0, // карьера это путь от первой ступени к последней
      on: i => {
        if (!g.wayOpen(i)) return wayPick(i);
        OPT.stage = i;
        g.save();
        g.head();
      },
      act: () => $('xgo').click(),
    }),
    Dmode = new Deck($('xmodes'), {
      w: 14.6,
      on: i => {
        OPT.mode = i;
        g.save();
        g.head();
      },
      act: () => $('xgo').click(),
    });
  let wayI = OPT.stage;
  const wayPick = i => {
    wayI = i;
    const s = CAREER[i],
      op = g.wayOpen(i),
      m = MODES[s.mode],
      n = g.career()[i] || 0,
      p = el('div', 'x-pane');
    p.append(
      el('h2', 'x-name', s.n),
      el('p', 'x-kind' + (s.boss ? ' stop' : ''), 'Ступень ' + (i + 1)),
      el('p', 'x-text', s.t),
      facts([
        ['Заезд', m.n],
        ['Время', TOD[s.tod]],
        ['Соперники', LVL[s.lvl]],
        ...(s.laps && m.laps ? [['Круги', s.laps]] : []),
      ]),
      goals(m.goal, n),
    );
    fill('way', 'l', p);
    const w = el('div', 'x-pane x-pay');
    w.append(el('span', 'x-cap', n ? 'За повтор' : 'Награда'), el('b', '', rub(n ? s.pay * 0.15 : s.pay)));
    fill('way', 'r', w, track('way'));
    main(op ? 'На старт' : 'Закрыто', op, op ? '' : 'Сначала пройди «' + CAREER[i - 1].n + '»');
  };
  M.way = () => {
    Dway.set(
      CAREER.map((s, i) => {
        const op = g.wayOpen(i),
          a = el('em', '', i + 1),
          b = card2(a, s.n, op ? MODES[s.mode].n : 'Закрыто', op ? stars(g.career()[i] || 0) : icon('lock', 'lk'), 8 + i);
        if (!op) b.classList.add('no');
        if (s.boss) b.classList.add('boss');
        return b;
      }),
      OPT.stage,
    );
  };
  Dmode.set(MODES.map((q, i) => card2(icon(q.id), q.n, '', stars(0), i)), OPT.mode);
  const modePick = () => {
    const m = MODES[OPT.mode] || MODES[0],
      p = el('div', 'x-pane');
    p.append(el('h2', 'x-name', m.n), el('p', 'x-text', m.sub), goals(m.goal, g.stars()[m.id] || 0));
    fill('mode', 'l', p);
    fill('mode', 'r', track('mode'));
    [...$('xmodes').children].forEach((b, i) => {
      const s = b.querySelector('.x-stars');
      s.hidden = !MODES[i].goal.length;
      s.replaceWith(Object.assign(stars(g.stars()[MODES[i].id] || 0), { hidden: s.hidden }));
    });
    if (Dmode.cur != OPT.mode) Dmode.go(OPT.mode, 1, 1);
  };

  // ---------- главная кнопка: одна на экран
  const go = $('xgo'),
    sub = $('xsub');
  let act = null;
  const main = (t, on = true, s = '', fn = null) => {
    label(go, t);
    go.disabled = !on;
    sub.textContent = s;
    act = fn;
  };
  M.main = main;
  go.onclick = () => {
    if (act) return act();
    if (tab == 'shop') return;
    g.launch();
  };

  // ---------- задания
  M.tasks = () => {
    const D = g.done(),
      S = g.stat(),
      box = el('div', 'x-list');
    box.id = 'xtasks';
    TASKS.map((t, i) => [t, i, D.includes(i)])
      .sort((a, b) => a[2] - b[2])
      .forEach(([t, , ok]) => {
        const d = el('div', 'x-task' + (ok ? ' ok' : '')),
          v = Math.min(S[t[2]] || 0, t[3]),
          c = cells(20);
        c.put(ok ? 1 : v / t[3]);
        d.append(icon(TASKIC[t[2]] || 'task'), el('b', '', t[0]), el('em', '', ok ? 'Готово' : g.fmt(t[2], v) + ' из ' + g.fmt(t[2], t[3])), el('span', '', t[1]), c);
        box.append(d);
      });
    const h = el('h2', 'x-name');
    h.append(D.length + '', el('small', '', 'из ' + TASKS.length));
    fill('task', 'l', h, box);
    const p = el('div', 'x-pane x-prize'),
      nx = EXTRA.find(x => x[2] > D.length);
    p.append(el('p', 'x-kind', 'Краски за задания'), el('p', 'x-text', nx ? 'Ещё ' + (nx[2] - D.length) + ' до краски «' + nx[0] + '»' : 'Все краски открыты'));
    for (const x of EXTRA) {
      const r = el('div', D.length >= x[2] ? 'y' : ''),
        i = el('i');
      i.style.setProperty('--c', hex(x[1]));
      r.append(i, el('b', '', x[0]), el('span', '', D.length >= x[2] ? 'Открыта' : x[2] + ''));
      p.append(r);
    }
    fill('task', 'r', p);
    M.way();
    M.cash();
    M.cars();
  };

  // ---------- комната
  let netK = '';
  const btn = (x, fn, c) =>
    key(x, () => {
      snd.start();
      fn();
    }, c);
  M.net = () => {
    g.payDraw();
    if (root.hidden || tab != 'net') return;
    const N = NET,
      L = N.R && N.code && !N.busy,
      F = L ? N.F : [],
      h = F.find(f => f.p == N.hp),
      sg = [L ? 1 : 0, N.busy, N.err, N.code, F.map(f => N.name(f) + (f.fp.r | 0) + (f.fp.car | 0) + (f.fp.pl | 0)).join(), JSON.stringify(h?.fp.set || 0), N.rdy, N.host, JSON.stringify(g.nset()), OPT.car].join('|');
    if (sg == netK && page('net').querySelector('.x-wing.l').firstChild) return;
    netK = sg;
    root.classList.toggle('inroom', !!L);
    if (!L) {
      const a = el('div', 'x-pane'),
        b = el('div', 'x-pane'),
        nm = el('input', 'x-in'),
        cd = el('input', 'x-in x-code'),
        jn = () => NET.join(cd.value),
        en = btn(N.busy ? 'Подключаюсь' : 'Войти', jn, 'r');
      nm.placeholder = 'Твоё имя';
      nm.maxLength = 12;
      nm.value = g.myName();
      nm.setAttribute('aria-label', 'Твоё имя');
      nm.oninput = () => g.setName(nm.value.trim());
      cd.placeholder = '0000';
      cd.maxLength = 4;
      cd.inputMode = 'numeric';
      cd.setAttribute('aria-label', 'Код комнаты');
      en.disabled = true;
      cd.oninput = () => {
        cd.value = cd.value.replace(/\D/g, '');
        en.disabled = N.busy || cd.value.length < 4;
      };
      cd.onkeydown = q => {
        if (q.key == 'Enter') jn();
      };
      a.append(el('h3', '', 'Позвать друзей'), el('p', 'x-text', 'Создай комнату, игра даст код из четырёх цифр. Скажи его друзьям.'), nm);
      b.append(el('h3', '', 'Есть код'), el('p', 'x-text', 'Введи четыре цифры, которые сказал друг.'), cd, en);
      fill('net', 'l', a);
      fill('net', 'r', b);
      main(
        N.busy ? 'Подключаюсь' : 'Создать комнату',
        !N.busy,
        N.err || 'До четырёх машин. У каждого должна быть эта же игра для Windows',
        () => {
          snd.start();
          NET.create();
        },
      );
      sub.classList.toggle('stop', !!N.err);
      return;
    }
    const o = N.host ? g.nset() : { laps: 2, tod: 3, wet: 3, arm: 1, pk: 1, dmg: 2, dn: 0, ...(h?.fp.set || {}) },
      a = el('div', 'x-pane x-room'),
      li = el('div', 'x-crew');
    a.append(el('span', 'x-cap', 'Код комнаты'), el('b', 'x-big', N.code));
    const row = (n, k, r, pl) => {
      const d = el('div', r ? 'r' : '');
      d.append(el('b', '', n), el('span', '', (CARS[k | 0]?.off ? LIVE[0] : CARS[k | 0] || LIVE[0]).name), el('i', '', pl ? 'едет' : r ? 'готов' : 'думает'));
      li.append(d);
    };
    row(g.myName() || 'Ты', OPT.car, N.rdy, 0);
    for (const f of F) row(N.name(f), f.fp.car, f.fp.r, f.fp.pl);
    for (let k = F.length; k < 3; k++) {
      const d = el('div', 'em');
      d.append(el('b', '', 'Свободно'));
      li.append(d);
    }
    a.append(li);
    fill('net', 'l', a, btn('Выйти из комнаты', async () => {
      await NET.quit();
      M.net();
    }, 'sm'));
    const rs = el('div', 'x-pane x-rules');
    rs.append(el('h3', '', 'Настройки гонки'));
    if (!N.host) rs.append(el('p', 'x-text', 'Меняет ' + (h ? N.name(h) : 'хозяин')));
    const rw = (n, k, L) => {
      const d = el('div', 'x-row');
      d.append(el('span', '', n));
      if (N.host)
        d.append(
          seg(L, o[k], v => {
            g.nsetTo(k, v);
          }),
        );
      else d.append(el('b', '', L.find(x => x[0] == o[k])?.[1] ?? ''));
      rs.append(d);
    };
    {
      const n = cl(o.laps | 0 || 2, 1, 10),
        d = el('div', 'x-row'),
        s = el('div', 'x-seg step');
      if (N.host) {
        const mk = (t, q, l) => {
          const b = el('button', 'x-opt', t);
          b.setAttribute('aria-label', l);
          b.disabled = n + q < 1 || n + q > 10;
          b.onclick = () => {
            g.nsetTo('laps', n + q);
          };
          return b;
        };
        s.append(mk('−', -1, 'Меньше кругов'), el('b', '', n), mk('+', 1, 'Больше кругов'));
      } else s.append(el('b', '', n));
      d.append(el('span', '', 'Круги'), s);
      rs.append(d);
    }
    rw('Время', 'tod', [[0, 'День'], [1, 'Закат'], [3, 'Сумерки'], [2, 'Ночь']]);
    rw('Погода', 'wet', [[3, 'Любая'], [0, 'Сухо'], [1, 'Дождь'], [2, 'Ливень']]);
    rw('Оружие', 'arm', [[1, 'Есть'], [0, 'Нет']]);
    rw('Значки', 'dn', [[0, 'Обычно'], [1, 'Много']]);
    rw('Нитро', 'pk', [[0, 'Нет'], [1, 'Обычно'], [2, 'Много']]);
    rw('Урон', 'dmg', [[1, 'Слабый'], [2, 'Обычный'], [3, 'Жёсткий']]);
    fill('net', 'r', rs, $('xpay'), $('xgft'));
    main(
      N.rdy ? 'Ждём остальных' : 'Готов',
      !!F.length,
      N.err || (F.length ? 'Гонка начнётся, когда все нажмут «Готов»' : 'Жду друзей, не закрывай игру'),
      () => {
        snd.start();
        if (!N.rdy) {
          SC.rev(0.34, 6600, 2.2);
          SC.flash(0.3);
        }
        NET.ready(N.rdy ? 0 : 1);
      },
    );
    sub.classList.toggle('stop', !!N.err);
  };

  // ---------- какое окно открыто
  M.open = t => g.tabTo(t);
  M.show = t => {
    const ch = t != tab || !page(t).classList.contains('on'),
      was = ch && !root.hidden && !calm ? page(tab) : null,
      go0 = go.hidden ? '' : go.textContent;
    root.classList.remove('off');
    if (was && was !== page(t) && was.classList.contains('on')) away(was);
    else if (ch) stop();
    tab = t;
    root.dataset.w = t;
    root.classList.remove('inroom');
    for (const p of root.querySelectorAll('.x-page')) p.classList.toggle('on', p.dataset.p == t);
    $('xwt').textContent = TITLE[t] || '';
    $('xbk').hidden = t == 'home';
    $('xlogo').hidden = t != 'home';
    $('xcar').hidden = t != 'shop' && t != 'net';
    go.hidden = t == 'task';
    sub.classList.remove('stop');
    main('', true);
    netK = '';
    if (ch) g.face();
    if (t == 'car') M.cars(), window.ready && g.near();
    else if (window.ready) g.backCar(); // ушёл, не купив: на витрину возвращается своя
    if (t != 'shop') SHOP?.close();
    g.head();
    if (t == 'net') M.net();
    if (t == 'shop') SHOP?.open();
    if (was) {
      come(page(t), 70);
      if (!go.hidden && go.textContent != go0) play(go, [{ opacity: 0, scale: 0.94 }, {}], 200, 90);
    }
  };
  M.head = () => {
    const c = CARS[OPT.car],
      m = MODES[OPT.mode] || MODES[0],
      n = m.id == 'race' ? 'Гонка' : m.n;
    M.hub();
    $('xhn').textContent = $('xcarn').textContent = c.name;
    if (tab == 'home') main(n, true, m.sub);
    if (tab == 'car') buyKey();
    if (tab == 'mode') {
      main('На старт', true);
      modePick();
    }
    if (tab == 'way') {
      if (Dway.cur != OPT.stage && g.wayOpen(Dway.cur)) Dway.go(OPT.stage, 1, 1);
      wayPick(OPT.stage);
    }
  };
  $('xbk').onclick = () => M.open('home');
  // вне «Машин» листаются только свои
  const cars = d => {
    const L = LIVE.map(c => CARS.indexOf(c)).filter(i => g.has(i)),
      i = L.indexOf(g.want());
    g.pick(L[(i + d + L.length) % L.length]);
  };
  // мотор откликается, когда рука уже на кнопке старта
  {
    let rvT = -9e3;
    const near = on => () => {
      if (go.disabled || tab == 'shop' || tab == 'net') return (SC.m.ltT = 0.55);
      SC.m.ltT = on ? 1.1 : 0.55;
      if (!on || SC.on || performance.now() - rvT < 2600) return;
      rvT = performance.now();
      SC.rev(0.2, 4200, 1.7);
    };
    go.addEventListener('pointerenter', near(1));
    go.addEventListener('pointerleave', near(0));
    go.addEventListener('focus', () => document.documentElement.dataset.nav && near(1)());
    go.addEventListener('blur', near(0));
  }
  for (const [b, k] of [['xacc', 'user'], ['xbook', 'book'], ['xset', 'set'], ['xhow', 'how'], ['xpho', 'pho'], ['xexit', 'exit']]) $(b).prepend(icon(k));
  // ---------- короткий вопрос поверх всего. Сначала выделен спокойный ответ
  const ask = $('ask');
  let askFrom = null;
  M.ask = (t, yes, no, fn) => {
    if (!ask.hidden) return;
    askFrom = document.activeElement;
    $('askt').textContent = t;
    const n = key(no, () => M.askClose(), 'main mid'),
      y = key(yes, () => {
        M.askClose();
        fn();
      }, 'mid');
    ask.querySelector('.x-askb').replaceChildren(n, y);
    ask.hidden = false;
    if (!calm) ask.firstElementChild.animate([{ opacity: 0, translate: '0 -2.4rem' }, {}], { duration: 190, easing: 'cubic-bezier(.2,.9,.2,1)' });
    n.focus();
  };
  M.askClose = () => {
    ask.hidden = true;
    askFrom?.isConnected && askFrom.focus?.({ preventScroll: true });
    askFrom = null;
  };
  addEventListener(
    'keydown',
    e => {
      if (e.code != 'Escape' || ask.hidden) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      UIS.back();
      M.askClose();
    },
    true,
  );
  ask.addEventListener('pointerdown', e => e.target === ask && M.askClose());
  // выход есть только в версии для Windows: вкладку браузера страница закрыть не может
  M.app = /Electron/.test(navigator.userAgent);
  $('xexit').hidden = !M.app;
  M.quit = () => M.app && M.ask('Выйти из игры?', 'Выйти', 'Остаться', () => {
    g.save();
    window.__quit = 1;
    if (!/check/.test(location.search)) SC.cover(() => window.close(), '', '', 9e3); // в проверке окно не закрываем
  });
  $('xexit').onclick = M.quit;
  $('xcp').onclick = () => cars(-1);
  $('xcn').onclick = () => cars(1);
  $('xset').onclick = () => g.openSets();
  $('xacc').onclick = () => g.account();
  $('xbook').onclick = () => g.book();
  $('xpho').onclick = () => g.photo();
  $('xhow').onclick = () => g.how();
  // луч света через весь экран: идёт на видеокарте, поэтому не дёргается, даже если новая машина ещё собирается
  M.sweep = () => {
    if (calm || root.hidden) return;
    const e = $('xsweep');
    e.getAnimations().forEach(a => a.cancel());
    e.animate([{ transform: 'translateX(-60vw) skewX(-18deg)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.7 }, { transform: 'translateX(130vw) skewX(-18deg)', opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.3,.1,.3,1)' });
  };
  M.bind = s => (SHOP = s);

  // ---------- мышь: крутить машину, приближать, стекло чуть поворачивается за указателем
  let drag = null;
  const cc = g.cc;
  root.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('button,a,input,label,textarea,.x-pane,.x-list,.x-deck,.x-con,.x-find')) return;
    drag = [e.clientX, e.clientY];
    root.classList.add('grab');
  });
  addEventListener('pointermove', e => {
    if (drag) {
      cc.spinT = (cc.spinT || 0) - (e.clientX - drag[0]) * 0.0068;
      cc.tiltT = cl((cc.tiltT || 0) + (e.clientY - drag[1]) * 0.0042, -0.25, 1.15);
      drag = [e.clientX, e.clientY];
    }
    mx = (e.clientX / innerWidth) * 2 - 1;
    my = (e.clientY / innerHeight) * 2 - 1;
  });
  const drop = () => {
    drag = null;
    root.classList.remove('grab');
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  root.addEventListener(
    'wheel',
    e => {
      if (e.target.closest('.x-pane,.x-list,.x-deck,.x-con,.x-find')) return;
      cc.zmT = cl((cc.zmT || 1) * Math.exp(Math.sign(e.deltaY) * 0.07), 0.62, 1.5);
    },
    { passive: true },
  );
  let mx = 0,
    my = 0,
    px = 0,
    py = 0,
    sx = 9,
    sy = 9;
  M.tick = dt => {
    if (root.hidden) return;
    cashStep(dt);
    if (!calm && !slim()) {
      const k = Math.min(1, dt * 5);
      px += (mx - px) * k;
      py += (my - py) * k;
      if (Math.abs(px - sx) + Math.abs(py - sy) > 0.004) {
        sx = px;
        sy = py;
        root.style.setProperty('--px', px.toFixed(3));
        root.style.setProperty('--py', py.toFixed(3));
      }
    }
    if (tab == 'shop') SHOP?.tick(dt);
  };

  // ---------- стрелки, крестовина, Enter, Esc. Выбирается ближайшее в эту сторону
  const top = () => ['ask', 'acc', 'book', 'how', 'sets', 'over'].map($).find(e => e && !e.hidden) || root,
    list = r =>
      [...r.querySelectorAll('button,input,select,textarea')].filter(
        e => !e.disabled && e.tabIndex >= 0 && e.offsetParent && !e.closest('.bye') && e.getClientRects().length && getComputedStyle(e).visibility != 'hidden',
      ),
    DECK = { car: Dcar, way: Dway, mode: Dmode };
  const nav = (dx, dy) => {
    const r = top();
    document.documentElement.dataset.nav = '1';
    if (r == root && tab == 'shop' && SHOP?.nav(dx, dy)) return;
    let a = r.contains(document.activeElement) && document.activeElement != r ? document.activeElement : null;
    const D = r == root ? DECK[tab] : null;
    if (D && dx && (!a || D.e.contains(a))) {
      if (D.step(dx)) UIS.flip(dx);
      D.card?.focus({ preventScroll: true });
      return;
    }
    const L = list(r);
    if (!a) {
      (D?.card || (r == root && !go.hidden && !go.disabled ? go : L.find(e => e.classList.contains('main')) || L[0]))?.focus();
      return;
    }
    const A = a.getBoundingClientRect(),
      ax = A.left + A.width / 2,
      ay = A.top + A.height / 2;
    let b = null,
      bs = 1e9;
    for (const e of L) {
      if (e == a) continue;
      const q = e.getBoundingClientRect(),
        X = cl(ax, q.left, q.right) - ax || 0,
        Y = cl(ay, q.top, q.bottom) - ay || 0,
        cx = q.left + q.width / 2 - ax,
        cy = q.top + q.height / 2 - ay,
        f = dx ? cx * dx : cy * dy;
      if (f < 8) continue;
      const s = (dx ? Math.abs(X) + Math.abs(Y) * 3.2 : Math.abs(Y) + Math.abs(X) * 2.2) + f * 0.02;
      if (s < bs) {
        bs = s;
        b = e;
      }
    }
    if (b) {
      b.focus({ preventScroll: true });
      b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calm ? 'auto' : 'smooth' });
      UIS.tick();
    } else if (dy && tab == 'task' && r == root) {
      const t = $('xtasks');
      t?.scrollBy({ top: dy * t.clientHeight * 0.4, behavior: calm ? 'auto' : 'smooth' });
    }
  };
  // пока идёт заставка или машина уезжает на старт, меню клавиш не слушает
  const busy = () => /^(boot|go|cut)$/.test(SC.on);
  const enter = () => {
      const a = document.activeElement;
      if (a && a.tagName == 'BUTTON' && top().contains(a)) a.click();
      else if (top() != root) nav(0, 1);
      else if (!go.hidden && !go.disabled) go.click();
    },
    back = () => {
      const r = top();
      if (r == ask) M.askClose();
      else if (r.id == 'acc') g.accClose();
      else if (r.id == 'book') g.bookClose();
      else if (r.id == 'how') g.howClose();
      else if (r.id == 'sets') g.closeSets();
      else if (r.id == 'over') ($('res') || $('tomenu'))?.click(); // пауза: снова в гонку, итоги: в меню
      else if (r == root && tab == 'shop' && SHOP?.back()) return;
      else if (r == root && tab != 'home') $('xbk').click();
      else if (r == root) M.quit();
    };
  addEventListener('pointerdown', () => delete document.documentElement.dataset.nav, true);
  addEventListener('keydown', e => {
    if ((!g.inMenu() && $('over').hidden) || e.ctrlKey || e.altKey || e.metaKey || busy()) return;
    const tx = /TEXTAREA/.test(e.target.tagName) || (e.target.tagName == 'INPUT' && !/range|color/.test(e.target.type)),
      dx = e.code == 'ArrowLeft' ? -1 : e.code == 'ArrowRight' ? 1 : 0,
      dy = e.code == 'ArrowUp' ? -1 : e.code == 'ArrowDown' ? 1 : 0;
    if (e.code == 'Tab') document.documentElement.dataset.nav = '1';
    if (e.code == 'Escape') {
      if (g.inMenu() ? !document.querySelector('#acc:not([hidden]),#book:not([hidden]),#sets:not([hidden]),#how:not([hidden]),#photo:not([hidden])') : top().id == 'over' && !$('res')) back();
      return;
    }
    if (tx && !dy) return;
    if (e.target.type == 'range' && dx) return;
    if (dx || dy) {
      e.preventDefault();
      nav(dx, dy);
      return;
    }
    if (e.code == 'Enter' && document.activeElement?.tagName != 'BUTTON' && !tx && g.inMenu() && top() == root) enter();
    // в мастерской и гараже машины меняются и буквами
    if (g.inMenu() && top() == root && !tx && (tab == 'shop' || tab == 'net') && (e.code == 'KeyQ' || e.code == 'KeyE')) cars(e.code == 'KeyQ' ? -1 : 1);
  });
  {
    const Z = { a: 1, b: 1, l: 1, r: 1, u: 1, d: 1, L: 1, R: 1, S: 1 };
    let pb = Z,
      rp = 0;
    setInterval(() => {
      const pho = !$('photo').hidden;
      if ((!g.inMenu() && $('over').hidden && !pho) || busy()) {
        pb = Z;
        rp = performance.now() + 400;
        return;
      }
      const p = [...(navigator.getGamepads?.() || [])].find(x => x && x.connected);
      if (!p) return;
      const B = i => !!p.buttons[i]?.pressed,
        X = p.axes[0] || 0,
        Y = p.axes[1] || 0,
        s = { l: B(14) || X < -0.6, r: B(15) || X > 0.6, u: B(12) || Y < -0.6, d: B(13) || Y > 0.6, a: B(0), b: B(1), L: B(4), R: B(5), S: B(9) },
        now = performance.now(),
        hit = k => s[k] && (!pb[k] || (/[lrud]/.test(k) && now > rp));
      if (pho) {
        if (hit('b') || hit('S')) g.photo(0);
        pb = s;
        return;
      }
      // правая ручка крутит машину
      if (g.inMenu() && Math.hypot(p.axes[2] || 0, p.axes[3] || 0) > 0.2) {
        cc.spinT = (cc.spinT || 0) + (p.axes[2] || 0) * 0.13;
        cc.tiltT = cl((cc.tiltT || 0) + (p.axes[3] || 0) * 0.05, -0.25, 1.15);
      }
      let mv = 0;
      for (const [k, x, y] of [['l', -1, 0], ['r', 1, 0], ['u', 0, -1], ['d', 0, 1]])
        if (hit(k)) {
          nav(x, y);
          mv = pb[k] ? 130 : 380;
        }
      if (mv) rp = now + mv;
      if (g.inMenu() && top() == root && /car|shop|net/.test(tab)) {
        if (hit('L')) cars(-1);
        if (hit('R')) cars(1);
      }
      if (hit('a')) enter();
      if (hit('b') || (hit('S') && top().id == 'over' && $('res'))) back();
      pb = s;
    }, 50);
  }
  addEventListener('resize', () => [Dcar, Dway, Dmode].forEach(d => d.lay()));
  M.nav = nav;
  M.list = list;
  M.cash();
  return M;
}
