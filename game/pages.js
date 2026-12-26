// Окна меню вокруг гонщика и заезда: «Гонщик», «Рекорды», «Трасса», «Испытания дня», «Арсенал». Счёт в driver.js, вид в fire.css
import { el, key, seg, flip, cells, rub, many, calm, group, Pick } from './glass.js';
import { TASKS, CAREER, MODES } from './modes.js';
import { armBook } from './book.js';
import { dial } from './glow.js';

import { TRACKS, trackOf, km, drawTrack } from './tracks.js';
export const MAPS = TRACKS; // прежнее имя каталога
const n0 = v => Math.round(v || 0).toLocaleString('ru'),
  tm = v => {
    const m = Math.floor(v / 60),
      s = (v - m * 60).toFixed(2).padStart(5, '0').replace('.', ',');
    return m + ':' + s;
  },
  clock = s => {
    const h = Math.floor(s / 3600),
      m = Math.floor((s % 3600) / 60);
    return h ? h + ' ч ' + m + ' мин' : m + ' мин';
  };

// g игра, K из меню: page, shot, facts, main, open, note
export function initPages(g, K) {
  const { OPT } = g,
    A = {},
    grid = t => K.page(t).appendChild(el('div', 'x-grid'));

  // ---------- гонщик: уровень слева, числа справа
  const G = grid('me'),
    who = el('div', 'x-cell who');
  const cell = (v, t, c = '', u = '') => {
    const d = el('div', 'x-cell ' + c),
      b = el('b', '', v);
    if (u) b.append(el('small', '', u));
    d.append(b, el('span', '', t));
    return d;
  };
  const link = (t, d, to, k) => {
    const b = key(t, () => K.open(to), 'go2');
    b.append(el('span', 'x-d', d));
    b.prepend(K.shot(k));
    return b;
  };
  A.me = () => {
    const s = g.stat(),
      L = g.drv.level(),
      gau = el('div', 'x-gau'),
      cv = el('canvas'),
      st = Object.values(g.career()).reduce((a, b) => a + (+b || 0), 0),
      cars = g.LIVE.filter(c => g.has(g.CARS.indexOf(c))).length;
    // уровень на шкале, как скорость в гонке: полный круг, и уровень вырос
    gau.append(cv, el('b', '', L.l), el('span', '', L.name));
    dial(cv, L.a / L.b, 11.6);
    who.replaceChildren(
      gau,
      el('h2', 'x-name', g.acc() || g.myName() || 'Гонщик'),
      el('p', 'x-text', 'До уровня ' + (L.l + 1) + ' осталось ' + n0(L.b - L.a) + ' ' + many(L.b - L.a, 'очко', 'очка', 'очков') + ' опыта'),
      K.facts([
        ['Карьера', Object.keys(g.career()).length + ' из ' + CAREER.length],
        ['Звёзды карьеры', st + ' из ' + CAREER.length * 3],
        ['Задания', g.done().length + ' из ' + TASKS.length],
        ['Машины', cars + ' из ' + g.LIVE.length],
      ]),
      key(g.acc() ? 'Сменить аккаунт' : 'Войти в аккаунт', () => g.account(), ''),
    );
    G.replaceChildren(
      who,
      cell(n0(s.win), many(s.win || 0, 'победа', 'победы', 'побед') + ' в гонках', 'hot'),
      cell(n0(s.kill), 'соперников выбито'),
      cell(n0(s.arm), 'попаданий оружием'),
      cell(n0(s.top), 'самая большая скорость', '', 'км/ч'),
      cell(n0(s.jump), many(s.jump || 0, 'прыжок', 'прыжка', 'прыжков') + ' с трамплина'),
      cell((s.air || 0).toFixed(1).replace('.', ','), 'самый долгий полёт', '', 'с'),
      cell(n0((s.barrel || 0) + (s.flip || 0)), 'бочек и сальто'),
      cell(n0(s.drift), 'лучший занос за заезд', '', 'м'),
      cell(n0(s.near), 'обгонов вплотную'),
      cell(n0(s.tram), 'машин сбито из потока'),
      cell(n0(s.prop), 'предметов разбито'),
      cell(n0(s.blk), 'ударов отбито'),
      link('Задания', g.done().length + ' из ' + TASKS.length + ', за них дают краски', 'task', 13),
      link('Рекорды', 'Лучшее время и очки на каждой карте', 'rec', 5),
    );
  };

  // ---------- рекорды
  const R = grid('rec'),
    tab2 = el('div', 'x-tab2'),
    side = el('div', 'x-pane');
  R.append(tab2, side);
  let recM = OPT.map | 0;
  A.rec = () => {
    const m = g.drv.recs(recM),
      row = (n, t, q, v) => {
        const d = el('div', q ? '' : 'no');
        d.append(el('b', '', n), el('span', '', t), el('em', '', q ? v(q) : 'пусто'), el('span', '', q?.c || ''));
        return d;
      },
      head = el('div', 'h');
    head.append(el('span', '', 'Заезд'), el('span', '', 'За что'), el('span', '', 'Рекорд'), el('span', '', 'Машина'));
    const L = [head, row('Быстрый круг', 'Лучшее время круга без срезов', m.lap, q => tm(q.v))];
    for (const id of ['race', 'duel']) {
      const N = Object.keys(m).filter(k => k.startsWith(id)).map(k => +k.slice(id.length)).sort((a, b) => a - b),
        name = MODES.find(q => q.id == id).n;
      for (const n of N.length ? N : [1]) L.push(row(name, 'Время, ' + n + ' ' + many(n, 'круг', 'круга', 'кругов'), m[id + n], q => tm(q.v)));
    }
    L.push(
      row('На вылет', 'Лучшее место', m.elim, q => q.v + '-е'),
      row('Погром', 'Очки за две минуты', m.smash, q => n0(q.v)),
      row('Трюки', 'Очки за две минуты', m.stunt, q => n0(q.v)),
      row('Ворота', 'Сколько ворот пройдено', m.gates, q => n0(q.v)),
      row('Погоня', 'Сколько попыток сберёг из трёх', m.hunt, q => n0(q.v)),
    );
    tab2.replaceChildren(...L);
    const s = K.shot(trackOf(recM).k, 'x-place'),
      s2 = g.stat();
    s.append(el('b', '', trackOf(recM).n));
    side.replaceChildren(
      s,
      (MAPS.length > 6 ? flip : seg)(MAPS.map(q => [q.id, q.n]), recM, v => {
        const fw = document.activeElement?.nextElementSibling; // у стрелок фокус остаётся на той же стрелке
        recM = v;
        A.rec();
        side.querySelector(MAPS.length > 6 ? (fw ? '.mp button' : '.mp button:last-child') : '[aria-pressed=true]')?.focus({ preventScroll: true });
      }, MAPS.length > 6 ? 'Трасса' : 'two'),
      K.facts([
        ['Скорость', n0(s2.top) + ' км/ч'],
        ['Полёт', (s2.air || 0).toFixed(1).replace('.', ',') + ' с'],
        ['Занос за заезд', n0(s2.drift) + ' м'],
        ['Выбито за заезд', n0(s2.rkill)],
      ]),
    );
    side.querySelector('.x-seg').style.margin = '1.4rem 0 1rem';
  };

  // ---------- трасса: слева карты, справа условия заезда. Карточка только выбирает: сцена сменится вместе со стартом
  const W = grid('map'),
    set = el('div', 'x-pane x-set x-cond'),
    lef = el('div', 'x-mleft'),
    wrap = el('div', 'x-maps'),
    bar = el('div', 'x-mbar'),
    about = el('p', 'x-mnote'); // когда трасс много, карточки малы: рассказ о выбранной стоит рядом с фильтром
  let sel = trackOf(OPT.dmap).id,
    flt = 'all',
    list = [];
  lef.append(bar, wrap);
  W.append(lef, set);
  const Dmap = new Pick(wrap, {
    grid: 1,
    on: i => {
      sel = list[i].id;
      OPT.dmap = sel;
      g.save();
      info();
    },
  });
  const card = m => {
    const b = el('button', 'x-mapc'),
      t = el('div', 'x-mt'),
      c = el('canvas', 'x-map'),
      lap = g.drv.recs(m.id).lap;
    t.append(el('b', '', TRACKS.length > 4 && m.n.length > 11 ? m.sn : m.n), el('span', '', m.s), el('span', 'x-mk', km(m) + (lap ? ', лучший круг ' + tm(lap.v) : '')));
    c.width = c.height = 340;
    drawTrack(c, m);
    b.append(K.shot(m.k), t, c);
    b.dataset.id = m.id;
    return b;
  };
  const lay = () => {
    const kinds = new Set(TRACKS.map(m => m.kind)),
      many4 = TRACKS.length > 4;
    list = TRACKS.filter(m => flt == 'all' || m.kind == flt);
    wrap.classList.toggle('many', list.length > 4);
    Dmap.set(list.map(card), Math.max(0, list.findIndex(m => m.id == sel)));
    // пока карт четыре, выбирать нечем: видно все сразу
    bar.hidden = !many4;
    if (many4)
      bar.replaceChildren(
        ...(kinds.size > 1
          ? [
              seg([['all', 'Все'], ['full', 'Полные'], ['short', 'Короткие']], flt, v => {
                flt = v;
                lay();
                info();
                bar.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
              }),
            ]
          : []),
        key('Случайная', () => {
          const L = list.filter(m => m.id != sel),
            m = L[Math.floor(Math.random() * L.length)];
          if (m) Dmap.go(list.indexOf(m));
        }, 'sm'),
        about,
      );
  };
  // выбранная карта оживает: на её карточке крутится ролик этой карты
  let vid = null;
  const live = on => {
    const m = trackOf(sel),
      b = on ? wrap.querySelector(`[data-id="${sel}"] .x-shot`) : null;
    if (vid && vid.parentNode === b) return;
    if (vid) {
      const v = vid;
      vid = null;
      v.pause();
      v.removeAttribute('src');
      v.load();
      v.remove();
    }
    if (!b || calm || !m.film) return;
    const v = (vid = el('video', 'x-live'));
    Object.assign(v, { muted: true, loop: true, playsInline: true, src: 'assets/film/map' + m.id + '.webm' });
    v.onplaying = () => v.classList.add('on');
    v.onerror = () => v.remove();
    b.append(v);
    v.play().catch(() => {});
  };
  const row = (t, k, L) =>
    group(
      t,
      seg(L, OPT[k], v => {
        OPT[k] = v;
        g.save();
        g.apply(k);
        const i = [...set.querySelectorAll('button')].indexOf(document.activeElement);
        info();
        if (i >= 0) set.querySelectorAll('button')[i]?.focus({ preventScroll: true });
      }),
    ),
    YN = [[1, 'Есть'], [0, 'Нет']];
  const info = () => {
    live(1);
    const now = trackOf(sel),
      best = g.drv.recs(now.id).lap;
    about.textContent = (now.n.length > 11 ? now.n + '. ' : '') + now.s + (best ? '. Лучший круг ' + tm(best.v) : '');
    set.replaceChildren(
      el('h3', '', 'Соперники'),
      row('Сколько их', 'rv', [[1, '1'], [3, '3'], [5, '5'], [7, '7']]),
      row('Как они ездят', 'lvl', [[0, 'Новички'], [1, 'Гонщики'], [2, 'Профи'], [3, 'Легенды']]),
      ...('fair' in OPT ? [row('Темп', 'fair', [[0, 'Как в аркаде'], [1, 'Честный']])] : []), // честный: без прибавок скорости и догоняния
      el('h3', '', 'Дорога'),
      row('Круги', 'laps', [[1, '1'], [2, '2'], [3, '3'], [5, '5']]),
      row('Гражданские машины', 'tr', [[0, 'Нет'], [1, 'Мало'], [2, 'Средне'], [3, 'Много']]),
      row('Заграждения', 'obs', YN),
      row('Оружие', 'arm', YN),
      row('Нитро на дороге', 'pk', [[0, 'Нет'], [1, 'Обычно'], [2, 'Много']]),
      row('Время суток', 'tod', [[0, 'День'], [1, 'Закат'], [3, 'Сумерки'], [2, 'Ночь']]),
      row('Погода', 'wet', [[3, 'Любая'], [0, 'Сухо'], [1, 'Дождь'], [2, 'Ливень']]),
      el('h3', '', 'Картинка'),
      row('Детализация', 'q', [[0, 'Низкая'], [1, 'Средняя'], [2, 'Высокая'], [3, 'Ультра']]),
    );
    K.start(trackOf(sel).id == OPT.map ? '' : 'Поехали: ' + trackOf(sel).n);
  };
  A.map = () => {
    if (sel != OPT.dmap || !list.length) (sel = trackOf(OPT.dmap).id), (flt = 'all'), lay();
    info();
  };
  A.mapBack = () => live(0);
  lay();

  // ---------- испытания дня
  const Y = grid('day'),
    left = el('p', 'x-text');
  const take = i => {
    const n = g.drv.claim(i);
    if (!n) return;
    g.SC.UIS.buy('car');
    g.upUI();
    K.note('Получено ' + rub(n));
    A.day();
    if (!calm) Y.children[i].animate([{ scale: 0.94 }, { scale: 1.03, offset: 0.5 }, {}], { duration: 320, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    Y.children[i + 1]?.querySelector('button')?.focus({ preventScroll: true });
  };
  A.day = () => {
    const T = g.drv.today(),
      q7 = g.drv.row();
    Y.replaceChildren(
      ...T.map(t => {
        const d = el('div', 'x-day' + (t.got ? ' ok' : '')),
          e = el('em'),
          c = cells(60);
        c.put(t.v / t.n);
        e.append(el('span', '', t.got ? 'Награда получена' : t.ok ? 'Готово' : n0(t.v) + ' из ' + t.n), el('span', '', rub(t.pay)));
        const b = t.got ? null : t.ok ? key('Забрать ' + rub(t.pay), () => take(t.i), 'main mid') : key(t.mn, () => (g.goMode(t.mode), 0), 'mid');
        d.append(K.shot(t.shot), el('b', '', t.t), el('span', '', t.s), e, c, ...(b ? [b] : []));
        return d;
      }),
    );
    const p = el('div', 'x-pane'),
      r = el('div', 'x-row7'),
      pay = g.drv.ROW[Math.min(6, q7.today ? q7.n - 1 : q7.n)];
    for (let i = 0; i < 7; i++) r.append(el('i', i < q7.n ? 'y' : i == q7.n && !q7.today ? 'n' : '', i + 1));
    left.textContent = 'Новые испытания через ' + clock(g.drv.left());
    p.append(
      el('h3', '', 'Дни подряд'),
      el('p', 'x-text', q7.today ? 'Сегодня всё сделано. Приходи завтра, премия растёт' : 'Сделай все три и забери награды: сверху дадут ' + rub(pay)),
      r,
      K.facts(g.drv.ROW.map((v, i) => ['День ' + (i + 1), rub(v)])),
      left,
    );
    left.style.marginTop = '1.2rem';
    Y.append(p);
  };
  setInterval(() => K.tab() == 'day' && (left.textContent = 'Новые испытания через ' + clock(g.drv.left())), 2e4);

  // ---------- арсенал: то же, что справочник на паузе, только окном меню
  let book = null;
  A.arms = () => {
    if (!book) {
      book = armBook(calm, () => K.tab() == 'arms' && g.SC.UIS.page?.(0));
      const p = K.page('arms');
      p.querySelector('.x-wing.l').append(book.grid);
      p.querySelector('.x-wing.r').append(book.pane);
    }
    book.pick(book.cur, 1);
  };
  A.Dmap = Dmap;
  return A;
}
