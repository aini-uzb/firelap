// Меню вокруг машины: главное окно, карьера, режимы, гараж, задания, комната. Мастерская в shop.js, гонщик, рекорды, трасса, испытания и арсенал в pages.js,
// общие детали в glass.js, вид в fire.css, правила в docs/ui-fire.md
import { el, key, label, group, seg, flip, colors, cells, stars, tier, hex, cl, rub, many, calm, slim, fitAll, Deck, Pick } from './glass.js';
import { icon, TASKIC } from './icons.js';
import { DRIVE } from './real.js';
import { PERK, ICON, kindOf } from './perk.js';
import { initPages, MAPS } from './pages.js';
import { initFlow } from './flow.js';
import { trackOf, km, drawTrack } from './tracks.js';
import { Fx, glowLine, ring } from './glow.js';
import { KB } from './keys.js';

const TITLE = { home: 'Играть', way: 'Карьера', mode: 'Режимы', net: 'Друзья', car: 'Гараж', shop: 'Мастерская', task: 'Задания', arms: 'Арсенал', me: 'Гонщик', rec: 'Рекорды', map: 'Трасса и условия', day: 'Испытания дня' },
  // вкладки верхней строки; «Гонщик» открывается плиткой справа, остальные окна живут внутри других
  TABS = ['home', 'way', 'car', 'shop', 'arms', 'net'],
  RING = [...TABS, 'me'],
  INNER = { mode: 'home', map: 'home', day: 'home', task: 'me', rec: 'me' },
  TOD = ['день', 'закат', 'ночь', 'сумерки'],
  LVL = ['новички', 'гонщики', 'профи', 'легенды'],
  BARS = ['Скорость', 'Разгон', 'Поворот', 'Занос', 'Прочность'];

const cap = t => t[0].toUpperCase() + t.slice(1);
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

  // снимок на карточке: кадр игры assets/tiles/имя.webp. 0-7 режимы, 8-21 ступени карьеры в городе, 22 город, 23 лес, 24 побережье, 25 каньон, дальше ступени на открытых картах
  const SHOTS = ['race', 'elim', 'smash', 'stunt', 'gates', 'duel', 'hunt', 'free', ...CAREER.slice(0, 14).map((_, i) => 'w' + (i + 1)), 'city', 'wood', 'sea', 'canyon', ...CAREER.slice(14).map((_, i) => 'w' + (i + 15))],
    tile = k => `url(assets/tiles/${typeof k == 'string' ? k : SHOTS[k]}.webp)`, // у новых трасс вместо номера имя картинки
    wayShot = i => (i < 14 ? 8 + i : i < 29 ? 12 + i : trackOf(CAREER[i].map).k),
    shot = (k, c = 'x-shot') => {
      const s = el('span', c),
        i = el('i');
      i.style.backgroundImage = tile(k);
      s.append(i);
      s.setAttribute('aria-hidden', 'true');
      return s;
    };

  // ---------- переходы: старое окно уходит к краям, новое раскрывается следом. Любой переход можно оборвать следующим
  let MV = [],
    bye = null;
  const play = (e, k, ms, delay = 0, o = {}) => {
      const a = e.animate(k, { duration: ms, delay, easing: 'cubic-bezier(.2,.9,.2,1)', fill: 'backwards', ...o });
      MV.push(a);
      return a;
    },
    parts = p => [...p.querySelectorAll('.x-wing')].flatMap(w => [...w.children].filter(c => !c.hidden).map((c, i, L) => [c, w.classList.contains('r') ? 1 : -1, i, L.length])),
    low = p => [...p.querySelectorAll('.x-floor > *, #xways, #xroad, .x-corner > *, .x-who > *, .x-grid > *, .x-find')].flatMap(c => (c.classList.contains('x-deck') ? [...c.children].filter(q => +q.style.opacity) : /^(xways|xmodes)$/.test(c.id) ? [...c.children] : [c])),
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
    for (const [c, d, i, n] of parts(p)) play(c, [{ opacity: 0, translate: d * 9 + 'rem 0' }, { opacity: 1, offset: 0.45 }, {}], 360, delay + i * Math.min(34, 190 / n), { easing: 'cubic-bezier(.16,1,.3,1)' });
    low(p).forEach((c, i) => play(c, [{ opacity: 0, translate: '0 6rem' }, { opacity: 1, offset: 0.45 }, {}], 340, delay + 40 + Math.min(i, 14) * 18, { easing: 'cubic-bezier(.16,1,.3,1)' }));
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
  const NAMED = '.x-key,.x-opt,.x-card,.x-sw,.x-tab,.x-me';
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
      if (!b || b.disabled || b.id == 'xgo' || b.matches('.x-tab,.x-me')) return; // вкладка звучит сама, когда откроется окно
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
    for (const o of $('xcash').querySelectorAll('.x-diff')) o.remove(); // прошлую разницу новая сменяет, а не ложится сверху
    $('xcash').append(e);
    e.animate([{ opacity: 0, translate: '0 -1rem' }, { opacity: 1, translate: '0 0', offset: 0.14 }, { opacity: 1, translate: '0 0', offset: 0.75 }, { opacity: 0, translate: d > 0 ? '0 -1.6rem' : '0 1.6rem' }], { duration: 1300, easing: 'ease-out' }).onfinish = () => e.remove();
  };
  // не хватило: счёт краснеет и вздрагивает
  M.poor = () => {
    UIS.poor();
    if (calm) return;
    const c = '#ff4358';
    $('xcash').animate([{ color: c, translate: '0' }, { color: c, translate: '-.6rem' }, { color: c, translate: '.5rem' }, { color: c, translate: '-.2rem' }, { color: c, translate: '0', offset: 0.6 }, {}], { duration: 520 });
  };
  M.cash = () => {
    // цифры сбегают к новой сумме, а не прыгают
    const to = g.cash(),
      e = $('xcash');
    if (cashV == null || calm || root.hidden) {
      cashV = cashTo = to;
      e.textContent = rub(to);
    }
    e.parentNode.classList.toggle('rich', to >= 1e6); // длинный счёт: вкладки чуть плотнее, имя гонщика целиком
  };
  const cashStep = dt => {
    const to = g.cash();
    if (cashV == null) return;
    if (to !== cashTo) {
      cashFx(to - cashTo);
      cashTo = to;
      $('xcash').parentNode.classList.toggle('rich', to >= 1e6);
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
    e.style.top = $('gift')?.children.length ? '25rem' : ''; // наверху карточка награды: подпись ниже неё
    if (!calm) e.animate([{ translate: '0 -1.4rem', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.2,.9,.2,1)' });
    clearTimeout(noteT);
    noteT = setTimeout(() => (e.hidden = true), 3400);
  };

  // ---------- верхняя строка: вкладки и плитка гонщика
  const tabs = {},
    me = $('xme'),
    tline = el('u', 'x-tline');
  {
    $('xtabs').append(
      ...TABS.map(t => {
        const b = (tabs[t] = el('button', 'x-tab', TITLE[t]));
        b.dataset.tab = t;
        b.onclick = () => M.open(t);
        return b;
      }),
      tline,
    );
    me.append(el('i'), el('span'));
    me.lastChild.append(el('b'), el('em'));
    me.setAttribute('aria-label', TITLE.me);
    me.onclick = () => M.open('me');
  }
  // светящаяся линия переезжает под открытую вкладку
  const slide = () => {
    const b = tabs[from];
    tline.style.opacity = b ? 1 : 0;
    if (b) tline.style.transform = `translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth / 100})`;
  };
  const meUI = () => {
    const L = g.drv.level();
    me.firstChild.textContent = L.l;
    me.querySelector('b').textContent = g.acc() || g.myName() || TITLE.me;
    me.querySelector('em').textContent = L.name;
    me.style.setProperty('--p', (L.a / L.b).toFixed(3));
  };

  // ---------- главное окно: плитки со снимками справа, слева внизу машина и старт
  const plank = (t, k) => {
    const b = el('button', 'x-key big');
    b.dataset.to = t;
    b.append(shot(k), el('span', 'x-t', t == 'day' ? 'Испытания' : t == 'map' ? 'Трасса' : TITLE[t]), el('span', 'x-d'));
    b.onclick = () => M.open(t);
    return b;
  };
  M.hub = () => {
    label($('xacc'), g.acc() || 'Аккаунт');
    meUI();
    const k = Object.keys(g.career()).length,
      next = CAREER.findIndex((_, i) => !g.career()[i]), // первая непройденная
      D = g.drv.today(),
      dn = D.filter(q => q.got).length,
      rd = g.drv.ready(),
      lap = g.drv.recs(OPT.map | 0).lap,
      s = {
        way: [next < 0 ? 'Пройдена целиком' : 'Пройдено ' + k + ' из ' + CAREER.length + ', дальше «' + CAREER[next].n + '»', k / CAREER.length],
        mode: [(MODES[OPT.mode] || MODES[0]).n, 0],
        day: [rd ? 'Забери награду' : dn == 3 ? 'На сегодня всё' : 'Сделано ' + dn + ' из 3', dn / 3],
        map: [trackOf(OPT.dmap).n + (trackOf(OPT.dmap).n.length > 12 ? '' : ', ' + TOD[OPT.tod]), 0], // длинное имя стоит одно, иначе строка не помещается
        rec: [lap ? 'Быстрый круг ' + g.time(lap.v) : 'Пока пусто', 0],
      };
    for (const b of root.querySelectorAll('.x-key.big[data-to]')) {
      const [t, p] = s[b.dataset.to];
      b.querySelector('.x-d').textContent = t;
      b.style.setProperty('--p', p.toFixed(3));
      b.querySelector('.dot')?.remove();
      if (b.dataset.to == 'day' && rd) b.append(el('i', 'dot', rd));
      if (b.dataset.to == 'map') b.querySelector('.x-shot i').style.backgroundImage = tile(trackOf(OPT.dmap).k);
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
    carP = el('div', 'x-perk'), // изюминка машины и её конёк
    carBy = el('p', 'x-by'), // кто сделал модель: этого требует её лицензия
    barB = el('div', 'x-stats'),
    carF = el('div', 'g-real'), // паспорт машины: силы, масса, разгон, максимум, привод
    carUps = el('p', 'x-text'),
    carPaint = el('div', 'g-paint');
  barB.append(...bars.map(b => b.d));
  // слева имя и изюминка, справа паспорт и краска, под машиной полоски и кнопки. Плит нет: видно всю машину
  {
    const p = el('div', 'g-id');
    p.append(carN, carK, carS, carP, carBy);
    fill('car', 'l', p);
    fill('car', 'r', carF, carPaint);
  }
  const carMain = key('Сделать основной', () => {
      g.setMain();
      M.cars();
    }, 'mid'),
    carShop = key('Улучшить', () => M.open('shop'), 'mid'),
    carBuy = key('Купить', () => buyCar(), 'main mid'),
    carBand = el('div', 'g-band'),
    carAct = el('div', 'g-act');
  carAct.append(carBuy, carShop, carMain);
  carBand.append(barB, carAct);
  page('car').append(carBand);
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
    w: 17,
    gap: 0.7,
    side: 16.2, // слева от карточек кнопка гонки
    on: i => g.pick(CARS.indexOf(VIS[i])),
    // второе нажатие только подтверждает выбор. Гонка и покупка бывают лишь по своей кнопке
    act: () => {
      const i = g.want(),
        c = CARS[i];
      if (!g.has(i)) return M.note('«' + c.name + '» ещё не куплена: кнопка с ценой под машиной');
      SC.flash(0.12);
      M.note(c.name + ': выбрана');
    },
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
          const on = fch.querySelector('[aria-pressed=true]');
          on?.focus({ preventScroll: true });
          // выбранная марка уходит в середину ряда: за краем видно следующие
          on && fch.scrollTo({ left: on.offsetLeft - fch.offsetLeft - (fch.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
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
  // главная кнопка в гараже: только гонка. Покупка и улучшение: свои кнопки под машиной
  const buyKey = () => {
    const i = g.want(),
      c = CARS[i],
      has = g.has(i),
      p = c.pr - g.cash();
    start('', has);
    carBuy.hidden = has;
    carShop.hidden = carMain.hidden = !has;
    if (!has) label(carBuy, p > 0 ? 'Не хватает ' + rub(p) : 'Купить за ' + rub(c.pr));
    carBuy.classList.toggle('poor', !has && p > 0);
  };
  const buyCar = () => {
    const i = g.want(),
      c = CARS[i],
      p = c.pr - g.cash();
    if (p > 0) return M.poor(), M.note('Не хватает ' + rub(p) + '. Деньги дают за заезды, трюки и карьеру');
    M.buyAsk(c.name, c.pr, () => {
      if (!g.buyCar(i)) return M.poor(), M.note('Не хватает ' + rub(c.pr - g.cash()));
      UIS.buy('car');
      SC.flash(0.45);
      SC.kick?.(-0.34, 0.16);
      SC.rev(0.4, 7000, 2);
      M.cash();
      M.cars();
      M.note(c.name + ' теперь твоя');
    });
  };
  const STFAV = { w: 0, e: 1, k: 1, m: 1, n: 1, t: 2, h: 2, b: 2, d: 3, a: 4 }; // какой полоске помогает улучшение
  M.stBars = (c, up = g.upsOf(c.id), fx = g.fxNow(c)) => {
    // пять характеристик: заводские числа и купленные улучшения. До сотни дорастает только конёк машины,
    // остальное упирается в её характер: на полной прокачке машины остаются разными
    const f = PERK[c.id]?.u,
      u = k => up(k) / UPM,
      top = STFAV[f];
    return [
      u('w') * 0.65 + u('e') * 0.35,
      u('e') * 0.45 + u('k') * 0.3 + u('m') * 0.25,
      u('t') * 0.5 + u('h') * 0.3 + u('b') * 0.2,
      u('d'),
      u('a'),
    ].map((v, i) => cl(c.st[i] + ((i == top ? 100 : c.st[i] + (97 - c.st[i]) * 0.5) - c.st[i]) * v + fxBar(fx)[i], 1, 100));
  };
  // детали мастерской двигают полоски на одно-три деления
  const fxBar = o => (o ? [o.power * 0.4 - o.drag * 0.7, o.power * 0.9 - o.kg * 0.06, o.aero * 0.14 + o.grip * 1.2 - o.kg * 0.04, o.drift * 1.2 + o.power * 0.2, o.kg * 0.05 - o.tough] : [0, 0, 0, 0, 0]);
  const passport = () => {
    const R = g.real(g.want()),
      row = (v, t) => {
        const d = el('div');
        d.append(el('b', '', v), el('span', '', t));
        return d;
      };
    carF.hidden = !R;
    if (R) carF.replaceChildren(row(Math.round(R.hp).toLocaleString('ru'), 'л.с.'), row(R.s.toFixed(1).replace('.', ','), 'с до сотни'), row(Math.round(R.v), 'км/ч'), row(Math.round(R.kg).toLocaleString('ru'), 'кг'), row(DRIVE[R.dr], 'привод'));
  };
  KB.on(() => carP.querySelector('kbd')?.replaceChildren(KB.show('perk')));
  M.cars = () => {
    const c = CARS[g.want()],
      i = VIS.indexOf(c),
      mine = g.has(g.want());
    root.classList.toggle('coming', g.want() != OPT.car); // машина ещё едет к витрине
    carN.textContent = c.name;
    carK.textContent = c.kind;
    carS.textContent = c.sub;
    {
      const k = PERK[c.id];
      carP.hidden = !k;
      if (k) {
        carP.innerHTML = `<svg viewBox="0 0 24 24"><path d="${ICON[kindOf(k)]}"/></svg>`;
        carP.append(el('b', '', k.n), el('kbd', '', KB.show('perk')), el('span', '', k.t[0].toUpperCase() + k.t.slice(1)));
        carS.hidden = true;
      }
    }
    carBy.replaceChildren();
    carBy.hidden = !c.by;
    if (c.by) {
      const a = el('a', '', c.by[0]);
      a.href = c.by[2];
      a.target = '_blank';
      carBy.append('Модель: ', a, ', ' + c.by[1]);
    }
    $('xcarn').textContent = c.name;
    passport();
    const fav = STFAV[PERK[c.id]?.u];
    M.stBars(c).forEach((v, i) => {
      bars[i].d.classList.toggle('fav', i == fav); // конёк машины: растёт до сотни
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
        b.classList.toggle('sale', !h);
        b.lastChild.textContent = h ? '' : rub(q.pr);
      }
    }
    if (tab == 'car') buyKey();
    const up = UPS.reduce((a, x) => a + (x[0] == 'g' ? 0 : g.upOf(x[0])), 0);
    carUps.textContent = up ? 'Улучшений ' + up + ' из ' + (UPS.length - 1) * UPM : '';
    carPaint.replaceChildren(c.g.livery ? group('Раскраска', el('p', 'x-text', 'Гоночная, с завода. Краска ей не нужна')) : group('Краска', paints()), carUps);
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
      r.append(tier(i + 1, i < n), el('span', '', t.replace(/(\d) (?=\S{1,4}($| ))/g, '$1\u00a0')));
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
  fill('home', 'r', plank('way', 15), plank('mode', 3), plank('day', 9), plank('map', 22 + OPT.map), plank('rec', 5));
  const track = () => {
    // место, где пройдёт заезд: снимок, на нём имя карты и схема трассы
    const p = el('div', 'x-pane'),
      m = trackOf(CAREER[wayI].map | 0),
      s = shot(wayShot(wayI), 'x-place'),
      c = el('canvas', 'x-map');
    c.width = c.height = 420;
    drawTrack(c, m);
    s.append(el('b', '', m.n), c);
    p.append(s, facts([['Длина', km(m)], ['Высоты', m.lo + '–' + m.hi + ' м'], ['Трамплины', m.ramps]]));
    return p;
  };
  // дорога карьеры: светящаяся линия, как карта в гонке. Впереди она тонкая, с засечками шкалы, пройденное горит
  // Глав столько же, сколько карт, у каждой своя дорога: chap открытая глава, CH[chap] номера её ступеней
  const CM = MAPS.filter(m => CAREER.some(s => (s.map | 0) == m.id)), // карты, на которых есть глава: у коротких трасс её нет
    CH = CM.map(m => CAREER.map((_, i) => i).filter(i => (CAREER[i].map | 0) == m.id)),
    chapOf = i => CH.findIndex(L => L.includes(i)),
    ROAD = { p: [], at: [] };
  let chap = Math.max(0, chapOf(OPT.stage)),
    AT = [];
  const layRoad = () => {
    const n = CH[chap].length,
      a = n > 9 ? 0.058 : 0.17;
    AT = CH[chap].map((_, k) => {
      const u = k / (n - 1);
      return [a + u * (1 - 2 * a), 0.5 + 0.25 * Math.sin(u * (n > 9 ? 9.4 : 5.6) + 0.5 + chap * 1.9) + 0.07 * Math.sin(u * 23 + chap)];
    });
  };
  layRoad();
  const roadUI = () => {
    const v = $('xroad'),
      n = CH[chap].filter(i => g.career()[i]).length,
      u = parseFloat(getComputedStyle(document.documentElement).fontSize),
      W = v.clientWidth,
      H = v.clientHeight,
      k = devicePixelRatio || 1,
      x = v.getContext('2d');
    if (!W || slim()) return;
    v.width = W * k;
    v.height = H * k;
    x.scale(k, k);
    // плавная кривая через все ступени, разбитая на равные шаги
    const Q = [[-0.06, 0.62], ...AT, [1.06, 0.42]].map(([a, b]) => [a * W, b * H]),
      P = (ROAD.p = []);
    ROAD.at = [];
    for (let i = 0; i < Q.length - 1; i++) {
      const a = Q[i - 1] || Q[i],
        b = Q[i],
        c = Q[i + 1],
        d = Q[i + 2] || c;
      if (i) ROAD.at.push(P.length);
      for (let t = 0; t < 1; t += 1 / 40) {
        const f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
        P.push([f(0), f(1)]);
      }
    }
    const end = n >= CH[chap].length ? P.length - 1 : ROAD.at[n],
      run = (a, b) => x => {
        for (let i = a; i <= b; i++) x[i > a ? 'lineTo' : 'moveTo'](P[i][0], P[i][1]);
      };
    ROAD.end = end;
    // тот же почерк, что у карты в гонке: широкий слабый свет, свет поуже, белое ядро. Впереди линия спит, пройденное горит в полную силу
    x.lineJoin = x.lineCap = 'round';
    for (const [w, c] of [[3.1, 'rgba(128,60,255,.16)'], [1.7, 'rgba(150,80,255,.34)'], [0.62, 'rgba(206,170,255,.85)'], [0.2, '#fff']]) {
      x.strokeStyle = c;
      x.lineWidth = w * u;
      x.beginPath();
      run(end, P.length - 1)(x);
      x.stroke();
    }
    if (end > 0) {
      const q = x.createLinearGradient(P[0][0], 0, P[end][0], 0);
      q.addColorStop(0, '#7a2cff');
      q.addColorStop(0.55, '#b63dff');
      q.addColorStop(1, '#ff3cf0');
      for (const [w, c, a] of [[4.4, q, 0.2], [2.6, q, 0.34], [1.35, q, 0.95], [0.5, '#fff', 1]]) {
        x.globalAlpha = a;
        x.strokeStyle = c;
        x.lineWidth = w * u;
        x.beginPath();
        run(0, end)(x);
        x.stroke();
      }
      x.globalAlpha = 1;
    }
  };
  const Dway = new Pick($('xways'), {
      on: k => {
        const i = CH[chap][k];
        if (!g.wayOpen(i)) return wayPick(i);
        OPT.stage = i;
        g.save();
        g.head();
      },
      }),
    pickMode = i => {
      OPT.mode = i;
      g.save();
      g.head();
    },
    Dmode = new Pick($('xmodes'), { grid: 1, on: pickMode });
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
      el('p', 'x-kind' + (s.boss ? ' stop' : ''), CM[chap].n + ', ступень ' + (CH[chap].indexOf(i) + 1)),
      el('p', 'x-text', s.t),
      facts([
        ['Заезд', m.n],
        ['Время', cap(TOD[s.tod])],
        ['Соперники', cap(LVL[s.lvl])],
        ...(s.laps && m.laps ? [['Круги', s.laps]] : []),
        ...(s.tight ? [['После 8 ворот', 'Времени меньше']] : []),
      ]),
      goals(m.goal, n),
    );
    fill('way', 'l', p);
    const w = el('div', 'x-pane x-pay');
    w.append(el('span', 'x-cap', n ? 'За повтор' : 'Награда'), el('b', '', rub(n ? s.pay * 0.15 : s.pay)));
    const tr = track();
    if (CM[chap].film) tr.firstChild.append(key('Ролик', () => g.FILM.chapter(chap, CM[chap]), 'sm')); // на снимке трассы: под колонкой уже дорога карьеры
    fill('way', 'r', w, tr);
    main(op ? 'На старт' : 'Закрыто', op, op ? FL.why() : 'Сначала пройди «' + CAREER[i - 1].n + '»', FL.go);
  };
  const chapBar = $('xchap');
  M.way = () => {
    const now = chapOf(OPT.stage);
    if (now >= 0 && now != chap) ((chap = now), layRoad());
    chapBar.replaceChildren(
      seg(
        CH.map((L, k) => [k, CM.length > 5 ? CM[k].sn : CM[k].n]),
        chap,
        k => {
          // новая глава: выбрана первая непройденная открытая ступень
          const L = CH[k],
            i = L.find(i => !g.career()[i] && g.wayOpen(i)) ?? L[0];
          OPT.stage = i;
          g.save();
          M.way();
          g.head();
          chapBar.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
          if (CM[k].film) g.FILM.chapter(k, CM[k], 1);
        },
      ),
    );
    // под названием главы сколько пройдено, полоска снизу показывает то же самое
    [...chapBar.querySelectorAll('.x-opt')].forEach((b, k) => {
      const n = CH[k].filter(i => g.career()[i]).length;
      b.append(el('i', '', n + ' из ' + CH[k].length));
      b.style.setProperty('--done', n / CH[k].length);
    });
    Dway.set(
      CH[chap].map((i, k) => {
        const s = CAREER[i],
          op = g.wayOpen(i),
          got = g.career()[i] || 0,
          b = el('button', 'x-pin');
        b.style.setProperty('--x', AT[k][0].toFixed(4));
        b.style.setProperty('--y', AT[k][1].toFixed(4));
        b.innerHTML = ring(got, !!s.boss);
        b.append(el('em', '', k + 1), el('b', '', s.n));
        if (got) b.classList.add('y');
        if (!op) b.classList.add('no'), b.setAttribute('aria-label', s.n + ', закрыто');
        if (s.boss) b.classList.add('boss');
        return b;
      }),
      Math.max(0, CH[chap].indexOf(OPT.stage)),
    );
    roadUI();
  };
  Dmode.set(
    MODES.map((q, i) => {
      const b = el('button', 'x-post');
      b.append(shot(i), el('b', '', q.n), stars(0));
      return b;
    }),
    OPT.mode,
  );
  // условия свободного заезда собраны в окне «Трасса»
  const condKey = key('Трасса и условия', () => M.open('map'), 'sm');
  const modePick = () => {
    const m = MODES[OPT.mode] || MODES[0],
      p = el('div', 'x-pane');
    p.append(
      el('h2', 'x-name', m.n),
      el('p', 'x-text', m.sub),
      goals(m.goal, g.stars()[m.id] || 0),
      facts([
        ['Сколько длится', m.id == 'elim' ? 'До последнего' : m.id == 'gates' ? 'Пока есть время' : m.time ? '2 минуты' : m.id == 'free' ? 'Сколько хочешь' : m.id == 'duel' ? '1 круг' : 'По кругам'],
        ['Соперники', m.id == 'race' ? OPT.rv : m.id == 'hunt' ? 'Полиция' : m.n7 || 'Нет'],
        ['Оружие', /stunt|gates/.test(m.id) ? 'Нет' : 'Есть'],
      ]),
    );
    fill('mode', 'l', p, condKey);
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
  let act = null,
    from = 'home'; // из какой вкладки открыто внутреннее окно
  const main = (t, on = true, s = '', fn = null) => {
    label(go, t);
    go.disabled = !on;
    sub.textContent = s;
    act = fn;
  };
  M.main = main;
  // Нажатие засчитывается, только если кнопку нажали и отпустили на этом же экране: второй щелчок по прошлому экрану дальше не проходит.
  // Своего «по умолчанию» у кнопки нет: не назначено действие, не случится ничего
  let scr = 0, // номер показанного экрана
    down = -1;
  go.addEventListener('pointerdown', () => (down = scr));
  go.onclick = e => {
    if (e.detail > 1 || (e.detail && e.isTrusted && down != scr)) return;
    down = -1;
    act?.();
  };
  // зажатая клавиша не нажимает кнопки снова и снова
  addEventListener(
    'keydown',
    e => {
      if (!e.repeat || !/^(Enter|NumpadEnter|Space)$/.test(e.code) || /TEXTAREA|INPUT/.test(e.target.tagName) || (!g.inMenu() && $('over').hidden)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );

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
      sg = [L ? 1 : 0, N.busy, N.err, N.code, F.map(f => N.name(f) + (f.fp.r | 0) + (f.fp.car | 0) + (f.fp.pl | 0)).join(), JSON.stringify(h?.fp.set || 0), N.rdy, N.host, JSON.stringify(g.nset()), JSON.stringify(N.want()), OPT.car].join('|');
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
    const o = N.host ? g.nset() : { laps: 2, tod: 3, wet: 3, arm: 1, pk: 1, dmg: 2, dn: 0, tr: 0, obs: 1, ...(h?.fp.set || {}), ...N.want() },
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
    {
      const by = N.host ? g.nby() : h?.fp.set?.by;
      rs.append(el('p', 'x-text', 'Меняет каждый' + (by ? '. Последним менял ' + String(by).slice(0, 12) : ', кто в комнате')));
    }
    const rw = (n, k, L) => {
      const d = el('div', 'x-row');
      d.append(el('span', '', n));
      d.append(seg(L, o[k], v => g.nsetTo(k, v)));
      rs.append(d);
    };
    {
      const n = cl(o.laps | 0 || 2, 1, 10),
        d = el('div', 'x-row'),
        s = el('div', 'x-seg step');
      {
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
      }
      d.append(el('span', '', 'Круги'), s);
      rs.append(d);
    }
    o.map ??= OPT.map;
    if (N.host) o.map = OPT.map;
    {
      const L = MAPS.filter(m => m.net !== 0).map(m => [m.id, m.sn || m.n]);
      if (L.length < 5) rw('Карта', 'map', L);
      else {
        // карт много: листаются стрелками, в строку они не помещаются
        const d = el('div', 'x-row');
        d.append(el('span', '', 'Карта'), flip(L, o.map, v => g.nsetTo('map', v), 'Карта'));
        rs.append(d);
      }
    }
    rw('Время', 'tod', [[0, 'День'], [1, 'Закат'], [3, 'Сумерки'], [2, 'Ночь']]);
    rw('Погода', 'wet', [[3, 'Любая'], [0, 'Сухо'], [1, 'Дождь'], [2, 'Ливень']]);
    rw('Машины города', 'tr', [[0, 'Нет'], [1, 'Мало'], [2, 'Средне'], [3, 'Много']]);
    rw('Заграждения', 'obs', [[1, 'Есть'], [0, 'Нет']]);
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

  // ---------- окна из pages.js
  // старт того, что выбрано: имя режима на кнопке и, если игре надо перезапуститься, честная строка об этом
  const start = (t = '', on = true, s = '') => {
    const m = MODES[OPT.mode] || MODES[0];
    main(t || (m.id == 'race' ? 'Гонка' : m.n), on, FL.why() || s, FL.go);
  };
  M.start = start;
  const FL = (M.flow = initFlow(g, { page, shot, wayShot, goals, main, note: M.note, open: t => M.open(t), tab: () => tab }));
  const PG = initPages(g, { page, shot, facts, main, note: M.note, open: t => M.open(t), tab: () => tab, start });

  // ---------- искры: где горит край, оттуда они и летят. Места берём из окна раз в треть секунды, а не каждый кадр
  const FX = new Fx(),
    HOT = '#xgo, .x-tline, .x-card[aria-pressed=true], .x-key[aria-pressed=true], .x-key.big, .x-page.on .x-cells > u:not(.add), .x-modal .x-key.main, .x-modal .x-cells > u:not(.add)';
  let hot = [],
    hotT = 0;
  const lit = () => (hotT = 0);
  FX.S.set('ui', (dt, u) => {
    const over = ['acc', 'book', 'how', 'sets', 'over'].map($).find(e => e && !e.hidden),
      host = over || (root.hidden || root.classList.contains('off') || root.classList.contains('veil') ? null : root);
    if (!host) return;
    if ((hotT -= dt) <= 0) {
      hotT = 0.33;
      hot = [];
      for (const e of host.querySelectorAll(HOT)) {
        if (e.closest('.x-page:not(.on)') || e.disabled) continue;
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight || getComputedStyle(e).visibility == 'hidden' || (e == tline && !tabs[from])) continue;
        const k = e.matches('.main') ? 0 : e.matches('.x-tline') ? 1 : e.matches('.x-cells > u') ? 2 : e.matches('.x-pin') ? 3 : e.matches('.big') ? (e.matches(':hover, :focus') ? 4 : 5) : 4;
        if (k < 5) hot.push([k, r, e.matches('.main:hover, .main:focus')]);
      }
    }
    for (const [k, r, h] of hot) {
      const R = Math.random();
      if (k == 0) {
        // старт: как полоса нитро, с правого края срываются искры
        if (R < dt * (h ? 34 : 9)) FX.spark(r.right - 0.6 * u, r.top + Math.random() * r.height, (8 + Math.random() * (h ? 30 : 16)) * u, (Math.random() - 0.7) * 14 * u, Math.random() < 0.3 ? 2 : 1, 0.9, 0.5);
        if (Math.random() < dt * (h ? 9 : 3)) FX.star(r.left + Math.random() * r.width, Math.random() < 0.5 ? r.top : r.bottom, 1, 0.9);
      } else if (k == 1) {
        if (R < dt * 2.4) FX.star(r.left + r.width * (0.1 + Math.random() * 0.9), r.top + r.height / 2, Math.random() < 0.5 ? 0 : 1, 0.8);
      } else if (k == 2) {
        if (R < dt * 0.7) FX.star(r.right, r.top + r.height / 2, 1, 0.85);
      } else if (k == 3) {
        const a = Math.PI * (0.75 + 1.5 * Math.random()),
          q = r.width * 0.41;
        if (R < dt * 7) FX.star(r.left + r.width / 2 + Math.cos(a) * q, r.top + r.height / 2 + Math.sin(a) * q, Math.random() < 0.6 ? 1 : 0, 0.9);
      } else if (R < dt * 3) {
        const v = Math.random() < 0.5;
        FX.star(v ? r.left + Math.random() * r.width : Math.random() < 0.5 ? r.left : r.right, v ? (Math.random() < 0.5 ? r.top : r.bottom) : r.top + Math.random() * r.height, Math.random() < 0.5 ? 0 : 1, 0.85);
      }
    }
    // по дороге бежит огонёк: по пройденной горячий и с искрами, дальше тише
    if (host == root && tab == 'way' && ROAD.p.length) {
      const v = $('xroad').getBoundingClientRect(),
        at = i => ROAD.p[Math.max(0, Math.min(ROAD.p.length - 1, i | 0))],
        end = ROAD.end,
        all = ROAD.p.length;
      ROAD.h = (ROAD.h ?? 0) + dt * 105;
      if (ROAD.h > all + 40) ROAD.h = 0;
      const lit = ROAD.h <= end,
        [a, b] = at(ROAD.h),
        [c, d] = at(ROAD.h - 6),
        // на самих ступенях искр нет, номер должен читаться
        free = (a, b) => a > 0.03 * v.width && a < 0.97 * v.width && !AT.some(([p, q], k) => Math.hypot(p * v.width - a, q * v.height - b) < (CAREER[CH[chap][k]].boss ? 4.4 : CH[chap][k] == wayI ? 4.6 : 3.6) * u);
      if (ROAD.h < all && free(a, b)) {
        if (Math.random() < dt * (lit ? 80 : 46)) FX.star(v.left + a, v.top + b, lit ? 1 : 0, lit ? 1.1 : 0.75);
        if (Math.random() < dt * (lit ? 34 : 12)) FX.spark(v.left + a, v.top + b, (a - c) * 3 + (Math.random() - 0.5) * 9 * u, (b - d) * 3 - Math.random() * 10 * u, lit ? 1 : 0, 0.8, 0.5);
      }
      for (const [i, n] of [[Math.random() * end, end ? 9 : 0], [end + Math.random() * (all - end), 5]])
        if (Math.random() < dt * n) {
          const [a, b] = at(i);
          if (free(a, b)) FX.star(v.left + a, v.top + b + (Math.random() - 0.5) * 0.8 * u, n == 9 ? 1 : 0, n == 9 ? 1 : 0.7);
        }
    }
  });
  // нажатие отзывается горстью искр
  addEventListener('pointerdown', e => {
    const b = e.target.closest?.(NAMED);
    if (b && !b.disabled && !e.button && e.pointerType != 'touch') FX.burst(e.clientX, e.clientY, b.matches('.main') ? 14 : 5, b.matches('.main') ? 26 : 15);
  });
  M.fx = FX;

  // ---------- какое окно открыто
  M.open = t => g.tabTo(t);
  M.show = t => {
    const was0 = tab,
      ch = t != tab || !page(t).classList.contains('on'),
      was = ch && !root.hidden && !calm ? page(tab) : null,
      go0 = go.hidden ? '' : go.textContent;
    root.classList.remove('off');
    if (was && was !== page(t) && was.classList.contains('on')) away(was);
    else if (ch) stop();
    tab = t;
    scr++;
    root.dataset.w = t;
    root.classList.remove('inroom');
    for (const p of root.querySelectorAll('.x-page')) p.classList.toggle('on', p.dataset.p == t);
    $('xwt').textContent = TITLE[t] || '';
    $('xbk').hidden = !INNER[t];
    // внутреннее окно подсвечивает ту вкладку, из которой его открыли, и возвращает в неё
    if (!INNER[t]) from = t;
    else if (from != 'home' && from != 'me') from = INNER[t];
    for (const k in tabs) tabs[k].classList.toggle('on', k == from);
    me.classList.toggle('on', from == 'me');
    slide();
    $('xcar').hidden = t != 'shop' && t != 'net';
    go.hidden = /^(task|arms|me|rec|day)$/.test(t);
    if (was0 == 'map' && t != 'map') PG.mapBack();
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
    PG[t]?.();
    if (t == 'way') roadUI();
    lit();
    if (ch && !root.hidden) first(t);
    if (was) {
      come(page(t), 70);
      if (!go.hidden && go.textContent != go0) play(go, [{ opacity: 0, scale: 0.94 }, {}], 200, 90);
    }
  };
  // машины города и детализация переключаются прямо на главной, рядом с кнопкой гонки
  const quick = el('div', 'x-quick'),
    quickUI = () => {
      const at = [...quick.querySelectorAll('button')].indexOf(document.activeElement);
      quick.replaceChildren(
        ...[
          ['Гражданские машины', 'tr', ['Нет', 'Мало', 'Средне', 'Много']],
          ['Детализация', 'q', ['Низкая', 'Средняя', 'Высокая', 'Ультра']],
        ].map(([t, k, L]) =>
          group(
            t,
            seg(L.map((n, i) => [i, n]), OPT[k], v => {
              OPT[k] = v;
              g.save();
              g.apply(k);
              M.head();
            }),
          ),
        ),
      );
      if (at >= 0) quick.querySelectorAll('button')[at]?.focus({ preventScroll: true });
    };
  page('home').append(quick);
  M.head = () => {
    const c = CARS[OPT.car],
      m = MODES[OPT.mode] || MODES[0];
    M.hub();
    $('xcarn').textContent = c.name;
    heroUI(c);
    if (tab == 'home') start('', true, m.sub), quickUI();
    if (tab == 'car') buyKey();
    if (tab == 'mode') {
      start('На старт');
      modePick();
    }
    if (tab == 'way') {
      if (chapOf(OPT.stage) >= 0 && chapOf(OPT.stage) != chap) M.way(); // ступень сменили не здесь: дорога той главы
      const k = CH[chap].indexOf(OPT.stage);
      if (k >= 0 && Dway.cur != k && g.wayOpen(CH[chap][Dway.cur])) Dway.go(k, 1, 1);
      wayPick(OPT.stage);
    }
  };
  // имя машины крупно: марка строкой выше, буквы такие, чтобы самое длинное слово поместилось
  const heroUI = c => {
    const n = c.brand && c.name.startsWith(c.brand + ' ') ? c.name.slice(c.brand.length + 1) : c.name,
      long = Math.max(...n.split(/\s+/).map(w => w.length)),
      e = $('xhn');
    $('xhk').textContent = c.brand && n != c.name ? c.brand + ', ' + c.kind.toLowerCase() : c.kind;
    e.textContent = n;
    e.style.setProperty('--fs', Math.min(10.2, 82 / long, n.length > 20 ? 7.6 : 10.2).toFixed(2) + 'rem');
    $('xhs').textContent = c.sub || '';
  };
  $('xbk').onclick = () => M.open(INNER[tab] ? from : 'home');
  // после смены окна клавиатура не остаётся на кнопке прошлого: с клавиш встаём на выбранную карточку, мышью ни на что
  const first = t => {
    const a = document.activeElement;
    if (a && a !== document.body && !page(t).contains(a) && !a.closest('.x-tabs')) a.blur();
    if (document.documentElement.dataset.nav) DECK[t]?.card?.focus({ preventScroll: true });
  };
  // соседняя вкладка: LB и RB на геймпаде
  const turn = d => {
    const i = RING.indexOf(INNER[tab] ? from : tab);
    M.open(RING[(i + d + RING.length) % RING.length]);
  };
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
  for (const [b, k] of [['xacc', 'user'], ['xset', 'set'], ['xhow', 'how'], ['xpho', 'pho'], ['xexit', 'exit']]) $(b).prepend(icon(k));
  // ---------- короткий вопрос поверх всего. Сначала выделен спокойный ответ
  const ask = $('ask');
  let askFrom = null;
  // перед любой покупкой: что, за сколько и согласие
  M.buyAsk = (n, p, fn) => M.ask('«' + n + '» за ' + rub(p) + '. Купить?', 'Купить', 'Отмена', fn, 1);
  M.ask = (t, yes, no, fn, go) => {
    if (!ask.hidden) return;
    askFrom = document.activeElement;
    $('askt').textContent = t;
    const n = key(no, () => M.askClose(), go ? 'mid' : 'main mid'),
      y = key(yes, () => {
        M.askClose();
        fn();
      }, go ? 'main mid' : 'mid');
    ask.querySelector('.x-askb').replaceChildren(...(go ? [y, n] : [n, y]));
    ask.hidden = false;
    if (!calm) ask.firstElementChild.animate([{ opacity: 0, translate: '0 -2.4rem' }, {}], { duration: 190, easing: 'cubic-bezier(.2,.9,.2,1)' });
    n.focus(); // сначала выделен спокойный ответ: лишний Enter ничего не купит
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
    if (e.button || e.target.closest('button,a,input,label,textarea,.x-pane,.x-list,.x-deck,.x-con,.x-find,.x-grid')) return;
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
      if (e.target.closest('.x-pane,.x-list,.x-deck,.x-con,.x-find,.x-grid,#xmodes,#xways')) return;
      cc.zmT = cl((cc.zmT || 1) * Math.exp(Math.sign(e.deltaY) * 0.09), 0.42, 1.6);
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
    DECK = { car: Dcar, way: Dway, mode: Dmode, map: PG.Dmap };
  const nav = (dx, dy) => {
    const r = top();
    document.documentElement.dataset.nav = '1';
    if (r == root && tab == 'shop' && SHOP?.nav(dx, dy)) return;
    let a = r.contains(document.activeElement) && document.activeElement != r ? document.activeElement : null;
    const D = r == root ? DECK[tab] : null;
    if (D && !D.grid && dx && (!a || D.e.contains(a))) {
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
      else nav(0, 1); // ничего не выбрано: сначала показать, где стоим, а нажимать нечего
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
    if ((!g.inMenu() && $('over').hidden) || e.ctrlKey || e.altKey || e.metaKey || busy() || KB.wait) return;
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
    if (e.code == 'Enter' && document.activeElement?.tagName != 'BUTTON' && !tx && g.inMenu() && top() == root) (e.preventDefault(), enter()); // без отмены браузер тут же нажал бы кнопку, на которую мы только встали
    // скобки меняют машину там, где вверху стоит её имя
    if (g.inMenu() && top() == root && !tx && (tab == 'shop' || tab == 'net') && /^Bracket/.test(e.code)) cars(e.code == 'BracketLeft' ? -1 : 1);
  });
  {
    const Z = { a: 1, b: 1, l: 1, r: 1, u: 1, d: 1, L: 1, R: 1, S: 1, x: 1, y: 1 };
    let pb = Z,
      rp = 0;
    setInterval(() => {
      const pho = !$('photo').hidden;
      if ((!g.inMenu() && $('over').hidden && !pho) || busy() || KB.wait) {
        pb = Z;
        rp = performance.now() + 400;
        return;
      }
      const p = KB.gamepad(); // тот, на котором нажимают: пустышки в списке пропускает
      if (!p) return void (pb = Z); // геймпад вернулся: зажатые на нём кнопки не считаются новыми
      const B = i => !!p.buttons[i]?.pressed,
        X = p.axes[0] || 0,
        Y = p.axes[1] || 0,
        s = { l: B(14) || X < -0.6, r: B(15) || X > 0.6, u: B(12) || Y < -0.6, d: B(13) || Y > 0.6, a: B(0), b: B(1), L: B(4), R: B(5), S: B(9), x: B(6), y: B(7) },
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
      if (g.inMenu() && top() == root) {
        if (hit('L')) turn(-1);
        if (hit('R')) turn(1);
        // курки меняют машину в гараже, мастерской и комнате
        if (/^(car|shop|net)$/.test(tab)) {
          if (hit('x')) cars(-1);
          if (hit('y')) cars(1);
        }
      }
      if (hit('a')) enter();
      if (hit('b') || (hit('S') && top().id == 'over' && $('res'))) back();
      pb = s;
    }, 50);
  }
  addEventListener('resize', () => {
    [Dcar, Dway, Dmode].forEach(d => d.lay());
    slide();
    if (tab == 'way') roadUI();
    lit();
  });
  document.fonts?.ready.then(slide);
  fitAll();
  M.turn = turn;
  M.nav = nav;
  M.list = list;
  M.cash();
  return M;
}
