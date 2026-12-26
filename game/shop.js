// Мастерская: машина целиком на виду, разделы одной строкой внизу, от выбранного линия к настоящему месту на машине, над строкой лента вариантов.
// Вариант сразу примеряется, но в сохранение попадает только после «Поставить» или «Купить». Что есть и сколько стоит: parts.js
import * as T from 'three';
import { el, key, label, group, seg, colors, range, cells, cl, rub, pc, calm, slim, Deck } from './glass.js';
import { best, PARTS, listOf, priceOf, owned, addOwn, anchor, refit } from './parts.js';
import { icon } from './icons.js';
import { Shots, setRim } from './shot.js';
import { DEF, KDF, COL, NEO, FIN, RIMS, LIV, LET, FLM, XM, TINT, LAMP } from './ui2.js';
import { PERK } from './perk.js';
import { fxOf, sayFx } from './partfx.js';
import { KNOB, can, WHY } from './livery.js';
import { UPM, upCost } from './modes.js';

// разделы: ключ, название, группа, место на машине, короткое имя под значком
const SEC = [
  ['up', 'Мотор и ход', 'Ход', 'engine', 'Мотор'],
  ['tun', 'Настройка езды', 'Ход', 'susp', 'Настройка'],
  ['sp', 'Спойлер', 'Кузов', 'tail'],
  ['hd', 'Капот', 'Кузов', 'hood'],
  ['rf', 'Крыша', 'Кузов', 'roof'],
  ['sl', 'Передняя губа', 'Кузов', 'nose', 'Губа'],
  ['sk', 'Пороги', 'Кузов', 'sill'],
  ['df', 'Диффузор', 'Кузов', 'diff'],
  ['ar', 'Расширители', 'Кузов', 'arch', 'Арки'],
  ['ex', 'Выхлоп', 'Кузов', 'pipe'],
  ['rim', 'Диски', 'Колёса', 'wheel'],
  ['cal', 'Суппорты и буквы', 'Колёса', 'brake', 'Суппорты'],
  ['low', 'Посадка', 'Колёса', 'gap'],
  ['col', 'Краска', 'Цвет', 'door'],
  ['liv', 'Рисунок', 'Цвет', 'body'],
  ['xm', 'Материал деталей', 'Цвет', 'mirror', 'Материал'],
  ['gls', 'Стёкла и свет', 'Цвет', 'glass', 'Стёкла'],
  ['plt', 'Номер', 'Цвет', 'plate'],
  ['neo', 'Неон', 'Эффекты', 'neon'],
  ['smk', 'Дым и пламя', 'Эффекты', 'smoke', 'Дым'],
];
// куда подъезжает камера: угол, даль, высота, вдоль машины, куда смотрит по высоте
const VIEW = {
  all: [0.62, 9.6, 1.7, 0, 0.6, 0.1],
  engine: [2.35, 6.3, 2.2, -0.5, 0.7],
  motor: [0.5, 5.6, 2.0, 0.7, 0.6], // у Corvette мотор спереди
  susp: [1.05, 6.4, 0.8, 0.2, 0.55],
  door: [0.78, 6.8, 1.2, 0, 0.62],
  body: [0.74, 7.1, 2.9, 0, 0.55], // сверху и спереди: видно и капот с крышей, и борт
  wheel: [1.22, 3.9, 0.62, 1.35, 0.36],
  brake: [1.78, 3.1, 0.5, -1.3, 0.34],
  nose: [0.34, 4.7, 0.62, 1.5, 0.34],
  sill: [1.12, 5.6, 0.6, 0, 0.36],
  gap: [1.42, 6.6, 0.5, 0, 0.5],
  mirror: [0.72, 6.4, 1.2, 0.2, 0.6],
  hood: [0.4, 5.0, 2.1, 0.9, 0.6],
  glass: [0.42, 5.2, 1.3, 0.8, 0.75],
  roof: [0.7, 6.4, 2.9, 0, 0.8],
  tail: [2.55, 5.5, 1.8, -1.3, 0.8],
  arch: [1.95, 4.7, 1.0, -1.1, 0.5],
  pipe: [2.88, 3.9, 0.6, -1.9, 0.42],
  diff: [2.96, 4.1, 0.45, -1.8, 0.36],
  smoke: [2.45, 5.4, 0.8, -1.2, 0.45],
  neon: [1.05, 6.8, 0.6, 0, 0.45],
  plate: [2.98, 3.8, 0.8, -1.8, 0.5],
  box: [2.2, 5.2, 0.7, -1.0, 0.45],
};
// какое место показывает каждое улучшение
const UPAT = { e: 'engine', w: 'tail', t: 'wheel', d: 'susp', n: 'pipe', a: 'door', h: 'wheel', b: 'brake', k: 'box', m: 'roof' };
// точки, которых нет в договоре о деталях; третьим числом сторона, с которой место видно
const EXTRA = g => {
  const h = g.hubs,
    x = Math.abs(h[0][0]),
    [f, r] = g.L;
  return {
    engine: [0.25, g.H * 0.74, h[2][1] * 0.72],
    motor: [0.3, g.H * 0.66, h[0][1] * 0.7],
    susp: [x + 0.04, g.R * 1.72, h[0][1]],
    door: [x, g.H * 0.52, h[0][1] * 0.3],
    brake: [x + 0.1, g.R * 1.08, h[2][1]],
    gap: [x + 0.08, 0.16, h[0][1] - g.R - 0.18],
    mirror: [x, g.H * 0.68, h[0][1] * 0.42],
    smoke: [x + 0.06, 0.06, h[2][1] - g.R],
    box: [0.2, 0.3, h[2][1] * 0.6],
  };
};
const NORM = { nose: [0, 0, 1], lamp: [0, 0.3, 1], tail: [0, 0.6, -1], diff: [0, 0, -1], pipe: [0, 0, -1], plate: [0, 0, -1], hood: [0, 1, 0.3], roof: [0, 1, 0], engine: [0, 1, -0.4], motor: [0, 1, 0.3], glass: [0, 0.8, 0.8], smoke: [0.6, 0, -0.8], box: [0.5, -0.2, -0.5] };
// что меняется в езде. Третье: 1 больше лучше, −1 меньше лучше
const RIDE = [
  ['kgT', 'Масса', -1],
  ['power', 'Разгон', 1],
  ['drag', 'Сопротивление', -1],
  ['aero', 'Прижим', 1],
  ['gripK', 'Держак', 1],
  ['turnK', 'Поворот', 1],
  ['sens', 'Острота руля', 1],
  ['brkK', 'Тормоза', 1],
  ['driftK', 'Ход в заносе', 1],
  ['driftA', 'Угол заноса', 1],
  ['nosP', 'Тяга нитро', 1],
  ['nosK', 'Расход нитро', -1],
  ['shK', 'Время передачи', -1],
  ['tough', 'Получаемый урон', -1],
  ['off', 'Держак на траве', 1],
  ['stf', 'Крен кузова', -1],
];
const TUNE = [
    ['ts', 'Руль', 'мягче', 'острее'],
    ['td', 'Характер', 'держак', 'занос'],
    ['tg', 'Передачи', 'разгон', 'скорость'],
    ['tk', 'Подвеска', 'мягче', 'жёстче'],
  ],
  READY = [
    ['Ровная', 0, 0, 0, 0],
    ['Цепкая', 0, -2, -1, 1],
    ['Дрифт', 1, 2, -1, 0],
    ['Прямая', -1, -1, 2, 1],
  ],
  GLASS = [0x2a2f36, 0x0a2a5a, 0x7a2a08, 0x0a3a1a, 0x3a0a4a];

// диски: заводские, «Ралли» и «Спорт» открыты, остальные покупаются. Настоящие диски других машин дороже
const RIMP = { spC: 800, spM: 700, spT: 600, spW: 900, spD: 900, spE: 1100, spF: 1000, spG: 1200, spH: 1000, spI: 1400, spJ: 900, spK: 1300, spN: 1300, spO: 500, spS: 3000, spR: 3600, spP: 4200, spV: 4600, spQ: 4800, spU: 5200 };
const cost = (c, k, i) => (k == 'rim' ? RIMP[i] || 0 : priceOf(c, k, i));

// цены появились позже деталей: всё, что уже стояло на машинах, остаётся у игрока
export function keepOwn(OPT, CARS) {
  if (OPT.own) return false;
  OPT.own = {};
  for (const c of CARS) {
    const s = { ...KDF[c.id], ...OPT.sty?.[c.id] };
    for (const p of PARTS) if (s[p.key] > 0 && priceOf(c.id, p.key, s[p.key])) addOwn(OPT.own, c.id, p.key, s[p.key]);
    if (cost(c.id, 'rim', s.rim)) addOwn(OPT.own, c.id, 'rim', s.rim);
  }
  return true;
}

// машину сняли с игры: за неё саму деньги вернул main.js, а здесь улучшения и детали к ней. Второй раз возвращать нечего, записей больше нет
export function sellOff(OPT, ups, CARS) {
  let back = 0;
  for (const { id, off, pr } of CARS) {
    if (!off) continue;
    for (const k in ups[id]) for (let l = 0; l < Math.min(ups[id][k], UPM); l++) back += upCost(l);
    if (pr) for (const k in OPT.own?.[id]) for (const i of OPT.own[id][k]) back += cost(id, k, i);
    delete ups[id];
    if (OPT.own) delete OPT.own[id];
  }
  return back;
}

export function initShop(g, MENU) {
  const $ = i => document.getElementById(i),
    { OPT, CARS, UPS, snd, cc, SC } = g,
    UIS = SC.UIS,
    lines = $('xlines'),
    con = $('xcon'),
    nums = $('xnums'),
    side = $('xside'),
    floor = $('xshopf'),
    NS = 'http://www.w3.org/2000/svg';
  let on = false,
    sec = null,
    items = [],
    over = null, // что сейчас только примеряется: { ключ: номер }
    late = 0,
    lateFn = null,
    cid = ''; // для какой машины собраны списки
  const car = () => CARS[OPT.car],
    id = () => car().id,
    S = () => g.sty(1),
    part = k => PARTS.find(p => p.key == k),
    sold = k => k == 'rim' || !!part(k), // в этом разделе есть платное
    has = (k, i) => (k == 'rim' ? !cost(id(), k, i) || !!OPT.own[id()]?.rim?.includes(i) : owned(OPT.own, id(), k, i) || (KDF[id()]?.[k] ?? 0) === i);
  if (keepOwn(OPT, CARS)) g.save();
  // рисунки, выбранные до 26.12.2026, лежали под именем liv: машина их не видела
  for (const k in OPT.sty) {
    const s = OPT.sty[k];
    if (s?.liv == null) continue;
    if (!(s.lk >= 0)) s.lk = s.liv;
    delete s.liv;
  }
  // деталь ушла из продажи: на машине штатная, уплаченное возвращается один раз
  const gone = refit(OPT);
  if (gone) {
    g.save();
    if (gone.back) g.refund(gone.back);
  }

  // ---------- примерка
  const SH = new Shots(g);
  const wearNow = k => {
    if (k == 'num' || (k == 'rim' && !setRim(g.pv, g.gl, g.sty().rim))) g.rebuild();
    else if (k != 'rim') g.restyle();
  };
  const later = (k, ms) => {
    clearTimeout(late);
    lateFn = () => {
      lateFn = null;
      wearNow(k);
    };
    late = setTimeout(() => lateFn?.(), ms);
  };
  const flush = () => {
    if (!lateFn) return;
    clearTimeout(late);
    lateFn();
  };
  const tryOn = (k, v) => {
    const was = over;
    over = v === S()[k] ? null : { [k]: v };
    g.over(over);
    if (was || over) later(k, 60);
  };
  // ушли без покупки: на машине снова то, что стояло
  const drop = () => {
    if (!over) return;
    const k = Object.keys(over)[0];
    over = null;
    g.over(null);
    clearTimeout(late);
    lateFn = null;
    wearNow(k);
  };
  const put = (o, k) => {
    OPT.sty[id()] = { ...(OPT.sty[id()] || {}), ...o };
    g.save();
    if (k) wearNow(k);
  };
  const live = o => {
    Object.assign(OPT.sty[id()] || (OPT.sty[id()] = {}), o);
    g.restyle();
  };

  // ---------- разделы по бокам и линии от них
  const L = SEC.map(([k, n, s, slot, t], i) => ({ k, n, s, slot, i, t: t || n }));
  // деталь, которой ещё нет в списке разделов, встаёт в конец кузова
  for (const p of PARTS) if (!L.some(l => l.k == p.key)) L.push({ k: p.key, n: p.title, t: p.title, s: 'Кузов', slot: p.slot, i: L.length });
  for (const l of L) {
    const b = (l.b = key(l.t, null, 'sec'));
    b.dataset.k = l.k;
    b.setAttribute('aria-label', l.n);
    b.prepend(icon(l.k));
    b.onclick = e => {
      if (sec == l.k && e.detail === 0) return enter();
      pick(l.k);
    };
    b.onpointerenter = () => (l.hov = 1);
    b.onpointerleave = () => (l.hov = 0);
    b.onfocus = () => (l.foc = 1);
    b.onblur = () => (l.foc = 0);
    const q = (l.g = document.createElementNS(NS, 'g')),
      mk = t => q.appendChild(document.createElementNS(NS, t));
    l.p = mk('path');
    l.c = mk('circle');
    l.r = mk('circle');
    l.c.setAttribute('r', 3);
    l.r.setAttribute('r', 11);
    l.r.classList.add('ring');
    q.dataset.k = l.k;
    lines.append(q);
    l.o = 0;
  }
  const GR = [...new Set(L.map(l => l.s))],
    tiles = () =>
      $('xsl').replaceChildren(
        ...GR.map(t => {
          const M = L.filter(l => l.s == t),
            d = el('div', 's-gr'),
            n = M.filter(l => !l.b.hidden).length;
          d.style.setProperty('--n', n);
          d.hidden = !n;
          d.append(el('span', 'x-cap', t), ...M.map(l => l.b));
          return d;
        }),
      );
  // пять полосок машины справа вверху: сразу видно, что даёт деталь или улучшение
  const ST = ['Скорость', 'Разгон', 'Поворот', 'Занос', 'Прочность'].map(n => {
      const d = el('div', 'x-stat'),
        c = cells(24),
        v = el('b'),
        i = el('i');
      d.append(el('span', '', n), i, v, c);
      return { d, c, v, i };
    }),
    stBox = el('div', 'x-stats s-st');
  stBox.append(...ST.map(q => q.d));
  $('xsr').replaceChildren(stBox);
  const statUI = (up, st) => {
    const a = MENU.stBars(car(), undefined, g.fxNow(car(), S())),
      b = up || st ? MENU.stBars(car(), up || undefined, g.fxNow(car(), st || S())) : a;
    ST.forEach((q, i) => {
      const d = b[i] - a[i];
      q.v.textContent = Math.round(b[i]);
      q.i.textContent = Math.abs(d) < 0.05 ? '' : (d > 0 ? '+' : '−') + Math.abs(d).toFixed(1).replace('.', ',');
      q.i.className = d > 0 ? 'y' : 'n';
      q.c.put(b[i] / 100);
    });
  };
  // под каким именем выбор раздела лежит в стиле машины: рисунок это lk (раньше писали liv, и машина его не видела)
  const FLD = { liv: 'lk' },
    fld = k => FLD[k] || k,
    nowOf = s => s[fld(sec)] ?? (sec == 'rim' ? null : sec == 'liv' ? -1 : 0);
  // раздел отмечен, если на машине стоит не заводское
  const KEYS = { liv: ['lk', 'lw'], rim: ['rim', 'rc'], cal: ['cal', 'lt'], low: ['low'], xm: ['xm'], gls: ['tint', 'tc', 'lamp'], smk: ['fl', 'smc'], tun: ['ts', 'td', 'tg', 'tk'] };
  const changed = (k, s) => {
    const z = { ...DEF, ...KDF[id()] };
    if (k == 'up') return UPS.some(u => u[0] != 'g' && g.upOf(u[0]));
    if (k == 'col') return s.col != null || s.fin >= 0 || !!OPT.cols[id()];
    if (k == 'neo') return s.own;
    if (k == 'plt') return !!s.plate || s.num != null;
    return (KEYS[k] || [k]).some(q => (s[q] ?? 0) !== (z[q] ?? 0));
  };
  const marks = () => {
    const s = S();
    for (const l of L) {
      if (part(l.k)) l.b.hidden = listOf(id(), l.k).length < 2;
      if (l.k == 'ex') label(l.b, (l.n = car().snd == 'ev' ? 'Корма' : 'Выхлоп')); // у электромобиля труб нет
      if (l.k == 'xm') l.b.hidden = !!car().ext && !g.pv?.g.kit; // обвеса нет, материал выбирать не для чего
      l.b.classList.toggle('mod', !!changed(l.k, s));
      l.b.setAttribute('aria-pressed', sec == l.k);
    }
  };

  // ---------- дуга вариантов
  const D = new Deck($('xvars'), {
    w: 15,
    gap: 0.6,
    side: 29.8, // слева числа, справа цвет и материал
    on: i => {
      UIS.pick(sec);
      show(i);
    },
    act: () => commit(),
  });
  const DECKS = { up: 1, liv: 1, rim: 1 },
    isDeck = k => !!(DECKS[k] || part(k));
  const listFor = k => {
    const s = S();
    if (k == 'up') return UPS.filter(u => u[0] != 'g').map(u => ({ id: u[0], name: u[1], text: u[2] }));
    if (k == 'liv') return [{ id: -1, name: pat() ? 'Заводская раскраска' : 'Заводской' }, ...LIV.map((n, i) => ({ id: i, name: n }))];
    if (k == 'rim') return [{ id: null, name: 'Заводские' }, ...RIMS.filter(r => r[0] != car().sp || r[0] == s.rim).map(r => ({ id: r[0], name: r[1] }))];
    const A = listOf(id(), k).map(i => ({ ...i }));
    // стоит то, чего в продаже больше нет: показываем, чтобы не потерять
    if (!A.some(i => i.id == (s[k] ?? 0))) A.unshift({ ...part(k).items[s[k]] });
    return A;
  };
  const stateOf = it => {
    if (sec == 'up') {
      const l = g.upOf(it.id);
      return l >= UPM ? ['max', 'Максимум'] : ['buy', rub(upCost(l))];
    }
    if (it.id === nowOf(S())) return ['on', 'Установлено'];
    if (!sold(sec)) return ['free', 'Бесплатно'];
    const p = cost(id(), sec, it.id);
    return !p ? ['free', 'Бесплатно'] : has(sec, it.id) ? ['own', 'Куплено'] : ['buy', rub(p)];
  };
  // снимок варианта на этой машине. Ключ: всё, что видно на фото
  const photo = (it, s) => {
    const c = car(),
      k = sec,
      look = [c.id, s.col, OPT.cols[c.id], s.fin, k, it.id, OPT.tod].join();
    if (k == 'rim') return SH.ask([look, s.rc, s.cal, s.lt].join(), [1.3, 1.5, 0.46, g.pv.g.hubs[0][1] / (g.pv.g.L[0] / 2.4), g.pv.g.R, g.pv.g.hubs[0][0]], SH.rim(it.id || c.sp));
    if (k == 'liv') {
      const l = it.id < 0 ? c.liv || [0, 0] : [it.id, s.lc];
      return SH.ask([look, l[1], s.lw, s.num, KNOB.map(q => s[q[0]]), s.lm].join(), [0.62, 6.5, 2.9, 0, 0.55], SH.livery(...l, s, it.id > 0 || (it.id == 0 && s.lw)));
    }
    const v = VIEW[part(k).slot] || VIEW.all;
    return SH.ask([look, s.xm, s.xc, PARTS.map(p => (p.key == k ? '' : s[p.key]))].join(), [v[0], v[1] * 0.76, v[2], v[3], v[4]], SH.part({ ...s, [k]: it.id }));
  };
  const cards = () => {
    items = listFor(sec);
    SH.clear();
    const s = S(),
      cur = sec == 'up' ? 0 : items.findIndex(i => i.id === nowOf(s));
    D.set(
      items.map(it => {
        const b = el('button', 'x-var');
        if (sec != 'up') {
          b.classList.add('pic');
          b.append(photo(it, s));
          if (part(sec) && best(id(), sec, it.id)) b.append(el('i', 'x-fit', 'Для этой машины'));
        }
        if (sec == 'up') b.append(icon(it.id));
        if (sec == 'up' && PERK[id()]?.u == it.id) b.append(el('i', 'x-fit', 'Конёк: сильнее в 1,5 раза'));
        b.append(el('b', '', it.name));
        const say = (part(sec) || sec == 'rim') && it.id && sayFx(sec, it.id, KDF[id()]?.[sec] || 0);
        if (say) b.append(el('em', '', say));
        if (sec == 'up') b.lv = b.appendChild(cells(UPM));
        b.append(el('span'));
        return b;
      }),
      Math.max(0, cur),
    );
    // сначала снимаем то, что на виду
    const n = items.length,
      far = c => {
        const d = Math.abs([...$('xvars').children].findIndex(b => b.contains(c)) - D.cur);
        return Math.min(d, n - d);
      };
    SH.q.sort((a, b) => far(a.c) - far(b.c));
    states();
  };
  const states = () =>
    items.forEach((it, i) => {
      const b = $('xvars').children[i],
        [c, t] = stateOf(it);
      b.dataset.s = c;
      b.querySelector(':scope > span:not(.x-ic)').textContent = t;
      b.lv?.put(g.upOf(it.id) / UPM, c == 'max' ? 0 : 1 / UPM);
    });
  // карточка в середине: примерить на машину и сказать, что можно сделать
  const show = i => {
    const it = items[i];
    if (!it) return;
    if (sec == 'up') {
      spot(UPAT[it.id] || 'engine');
      ride(it.id);
    } else {
      tryOn(fld(sec), it.id);
      ride();
      if (sec == 'liv') aside(); // у каждого рисунка свои регуляторы
    }
    button();
  };
  const button = () => {
    const it = items[D.cur];
    if (!isDeck(sec) || !it) return;
    const [c, t] = stateOf(it),
      p = sec == 'up' ? upCost(g.upOf(it.id)) : sold(sec) ? cost(id(), sec, it.id) : 0;
    const about = it.text ? it.text[0].toUpperCase() + it.text.slice(1) : '';
    if (c == 'on' || c == 'max') MENU.main(t, false, about);
    else if (c != 'buy') MENU.main('Поставить', true, '', () => commit());
    else if (g.cash() < p) MENU.main('Не хватает ' + rub(p - g.cash()), true, 'Деньги дают за заезды, трюки и карьеру', () => commit());
    else MENU.main('Купить за ' + rub(p), true, about, () => commit());
    $('xgo').classList.toggle('poor', c == 'buy' && g.cash() < p);
  };
  const commit = sure => {
    const it = items[D.cur];
    if (!it) return;
    const [c] = stateOf(it);
    if (c == 'on' || c == 'max') return;
    const p = sec == 'up' ? upCost(g.upOf(it.id)) : c == 'buy' ? cost(id(), sec, it.id) : 0;
    if (g.cash() < p) {
      MENU.poor();
      MENU.note('Не хватает ' + rub(p - g.cash()) + '. Деньги дают за заезды, трюки и карьеру');
      if (!calm) $('xgo').animate([{ translate: '0' }, { translate: '-.7rem' }, { translate: '.5rem' }, { translate: '0' }], { duration: 200 });
      return;
    }
    // деньги уходят только после согласия
    if (p && sure !== 1) return MENU.buyAsk(it.name + (sec == 'up' ? ', ступень ' + (g.upOf(it.id) + 1) : ''), p, () => commit(1));
    if (sec == 'up') {
      g.buyUp(it.id, p);
      ride(it.id);
    } else {
      if (p) {
        g.spend(p);
        addOwn(OPT.own, id(), sec, it.id);
      }
      const k = fld(sec);
      over = null;
      g.over(null);
      const wait = lateFn; // примерка ещё не легла на машину: кладём сейчас
      clearTimeout(late);
      lateFn = null;
      put({ [k]: it.id }, wait ? k : null);
      g.tell();
      aside();
    }
    // деталь встала: машина приседает, фары мигают, по карточке пробегает свет
    (p ? UIS.buy : UIS.put)(sec);
    SC.kick(p ? -0.34 : -0.2, p ? 0.16 : 0.08);
    SC.flash(p ? 0.3 : 0.14);
    if (sec == 'up' && it.id != 'a') SC.rev(0.24, 6800, 1.6);
    if (!calm) {
      const c = D.card,
        w = el('i', 'x-shine');
      c.append(w);
      w.animate([{ transform: 'translateX(-130%) skewX(-16deg)' }, { transform: 'translateX(330%) skewX(-16deg)' }], { duration: 420, easing: 'cubic-bezier(.3,.1,.3,1)' }).onfinish = () => w.remove();
      $('xgo').animate([{ filter: 'brightness(1.7)' }, { filter: 'none' }], { duration: 260 });
    }
    states();
    marks();
    button();
    MENU.cash();
  };

  // ---------- что изменится в езде, числами
  const rideRow = (n, v, d, good) => {
    const r = el('div');
    r.append(el('span', '', n), el('b', '', v));
    if (d) r.append(el('i', good ? 'y' : 'n', d));
    return r;
  };
  const say1 = (r, v, z) => (r[0] == 'kgT' ? Math.round(v).toLocaleString('ru') + ' кг' : pc(v / z)),
    dif1 = (r, d, z) => (Math.abs(r[0] == 'kgT' ? d : d / z) < (r[0] == 'kgT' ? 0.5 : 5e-4) ? '' : (d > 0 ? '+' : '−') + (r[0] == 'kgT' ? Math.round(Math.abs(d)) : pc(Math.abs(d / z))));
  const ride = up => {
    const s = S(),
      q = k => s[k] || 0,
      fx = g.fxNow(car(), s),
      R = (a, b, x = fx) => g.ride(a, b, undefined, undefined, x),
      base = R(() => 0, () => 0, null),
      now = R(g.upOf, q);
    statUI();
    let rows = [],
      cap = '';
    if (sec == 'up') {
      const mx = g.upOf(up) >= UPM,
        nx = mx ? now : R(k => g.upOf(k) + (k == up ? 1 : 0), q),
        z = mx ? R(k => (k == up ? 0 : g.upOf(k)), q) : now; // на максимуме показываем, на что влияет эта деталь
      if (!mx) statUI(k => g.upOf(k) + (k == up ? 1 : 0));
      cap = mx ? 'Сейчас' : 'После покупки';
      rows = RIDE.filter(r => r[0] != 'kgT' && Math.abs(nx[r[0]] - z[r[0]]) > 1e-4).map(r => {
        const a = now[r[0]] / base[r[0]],
          b = nx[r[0]] / base[r[0]],
          d = b - a;
        return rideRow(r[1], pc(b), d ? (d > 0 ? '+' : '−') + pc(Math.abs(d)) : '', d * r[2] > 0);
      });
    } else if (sec == 'tun') {
      const z = R(g.upOf, () => 0);
      cap = 'Против ровной настройки';
      const ch = r => Math.abs(now[r[0]] / z[r[0]] - 1);
      // места хватает на шесть строк: показываем то, что меняется сильнее всего
      const best = RIDE.filter(r => r[0] != 'kgT' && ch(r) > 1e-4).sort((a, b) => ch(b) - ch(a)).slice(0, 6);
      rows = RIDE.filter(r => best.includes(r)).map(r => {
        const d = now[r[0]] / z[r[0]] - 1;
        return rideRow(r[1], pc(now[r[0]] / base[r[0]]), (d > 0 ? '+' : '−') + pc(Math.abs(d)), d * r[2] > 0);
      });
      if (!rows.length) rows = [el('p', 'x-text', 'Настройка ровная, всё как с завода')];
    } else if (part(sec) || sec == 'rim') {
      // деталь меняет езду чуть-чуть: прижим, воздух, массу
      const it = items[D.cur],
        st = { ...s, [fld(sec)]: it?.id },
        same = it?.id === nowOf(s),
        nx = same ? now : R(g.upOf, q, g.fxNow(car(), st)),
        z = same ? R(g.upOf, q, g.fxNow(car(), { ...s, [fld(sec)]: KDF[id()]?.[sec] ?? (sec == 'rim' ? null : 0) })) : now;
      if (!same) statUI(null, st);
      cap = same ? 'Что даёт' : 'Если поставить';
      const best = RIDE.filter(r => dif1(r, nx[r[0]] - z[r[0]], base[r[0]])).sort((a, b) => Math.abs(nx[b[0]] / z[b[0]] - 1) - Math.abs(nx[a[0]] / z[a[0]] - 1)).slice(0, 5);
      rows = RIDE.filter(r => best.includes(r)).map(r => {
        const d = nx[r[0]] - z[r[0]];
        return rideRow(r[1], say1(r, nx[r[0]], base[r[0]]), dif1(r, d, base[r[0]]), d * r[2] > 0);
      });
      if (!rows.length) rows = [el('p', 'x-text', it?.id ? 'Меняет только вид машины' : 'Заводская деталь')];
    } else if (sec == 'liv') rows = [el('p', 'x-text', 'Меняет только вид машины')];
    nums.replaceChildren(...(cap ? [el('span', 'x-cap', cap)] : []), ...rows);
    nums.hidden = !rows.length;
  };

  // ---------- пульт с настройками для разделов без дуги
  const redraw = () => {
    // после выбора пульт собирается заново, поэтому возвращаем и выделение
    const f = [...con.querySelectorAll('button,input')].indexOf(document.activeElement),
      q = [...side.querySelectorAll('button,input')].indexOf(document.activeElement);
    panel();
    if (f >= 0) con.querySelectorAll('button,input')[f]?.focus({ preventScroll: true });
    if (q >= 0) side.querySelectorAll('button,input')[q]?.focus({ preventScroll: true });
  };
  const set = (o, k) => {
    UIS.pick(sec);
    put(o, k || 'any');
    g.tell();
    redraw();
    marks();
  };
  const wire = {
    tun(s) {
      const go = o => {
        put(o);
        g.retune();
        ride();
        marks();
      };
      return [
        group(
          'Готовые',
          seg(
            READY.map((p, i) => [i, p[0]]),
            READY.findIndex(p => TUNE.every((t, i) => s[t[0]] == p[i + 1])),
            i => {
              go(Object.fromEntries(TUNE.map((t, q) => [t[0], READY[i][q + 1]])));
              redraw();
            },
            'two',
          ),
        ),
        ...TUNE.map(([k, n, a, b]) => group(n, range(s[k], -2, 2, 1, v => go({ [k]: v }), v => (v ? (v < 0 ? a : b) + ' на ' + Math.abs(v) : 'ровно'), n))),
      ];
    },
    col: s => [
      ...paint(s),
      group('Краски гаража', MENU.paints()),
      group('Любой цвет', colors(COL, s.col, v => set({ col: v }), { live: v => live({ col: v }) })),
      group('Покрытие', seg([[-1, 'Как у краски'], ...FIN.map((f, i) => [i, f[0]])], s.fin, v => set({ fin: v }))),
    ],
    cal: s => [
      group('Цвет суппортов', colors([0xd81a1f, 0xe0b010, 0x1450b8, 0x8ad000, 0xff1470, 0x1b1d20], s.cal, v => set({ cal: v }), { none: 'Заводской', live: v => live({ cal: v }) })),
      (!car().ext || (s.rim && s.rim != car().sp)) && group('Буквы на шинах', seg(LET.map((q, i) => [i, q[0]]), s.lt, v => set({ lt: v }))),
    ],
    low: s => [group('Ниже заводской: крепче держит, хуже по траве', range(s.low, 0, 1, 0.05, v => (live({ low: v }), statUI()), v => (v ? 'на ' + (v * (g.pv.real ? 2.2 : 4.5)).toFixed(1).replace('.', ',') + ' см' : 'нет'), 'Посадка'))],
    xm: s => [
      group('Из чего обвес', seg(XM, s.xm, v => set({ xm: v }))),
      s.xm == 3 && group('Цвет деталей', colors(COL, s.xc, v => set({ xc: v }), { live: v => live({ xc: v }) })),
    ],
    gls: s => [
      group('Тонировка', seg(TINT.map((q, i) => [i, q[0]]), s.tint, v => set({ tint: v }))),
      group('Оттенок стекла', colors(GLASS, GLASS[s.tc], v => set({ tc: GLASS.indexOf(v) }), { pick: 0 })),
      group('Свет фар', seg(LAMP.map((q, i) => [i, q[0]]), s.lamp, v => set({ lamp: v }))),
    ],
    smk: s => [
      group('Пламя из выхлопа', seg(FLM.map((q, i) => [i, q[0]]), s.fl, v => {
        set({ fl: v });
        g.pop();
      })),
      group('Дым из-под колёс', colors([0xff1470, 0x2a8cff, 0x5aff3a, 0xffd23a, 0xc43bff, 0x111111], s.smc, v => set({ smc: v }), { none: 'Обычный', live: v => live({ smc: v }) })),
    ],
    neo: s =>
      s.own
        ? [
            group('Цвет сзади', colors(NEO, s.nc, v => set({ nc: v }), { live: v => live({ nc: v }) })),
            group('Цвет спереди', colors(NEO, s.nd, v => set({ nd: v, nm: v == null ? 0 : s.nm }), { none: 'Один цвет', live: v => live({ nd: v }) })),
            group('Режим', seg([[0, 'Ровный'], [1, 'Бегущая волна'], [2, 'Дыхание']], s.nm, v => set({ nm: v, nd: v && s.nd == null ? 0xff1470 : s.nd }))),
            group('Яркость', range(s.nb, 0.18, 1.8, 0.018, v => live({ nb: v }), v => Math.round(v / 0.018) + '%', 'Яркость неона')),
          ]
        : [],
    plt(s) {
      const i = el('input', 'x-in'),
        n = el('input', 'x-in');
      i.maxLength = 9;
      i.value = s.plate;
      i.placeholder = 'до 9 знаков';
      i.setAttribute('aria-label', 'Надпись на номере');
      i.oninput = () => live({ plate: i.value });
      i.onchange = () => {
        g.save();
        marks();
      };
      n.maxLength = 3;
      n.inputMode = 'numeric';
      n.value = s.num ?? '';
      n.placeholder = '0–999';
      n.setAttribute('aria-label', 'Гоночный номер');
      n.oninput = () => (n.value = n.value.replace(/\D/g, ''));
      n.onchange = () => {
        put({ num: n.value.slice(0, 3) || null }, 'num');
        g.tell();
        marks();
      };
      return [group('Надпись на номере', i), group('Гоночный номер на бортах', n)];
    },
  };
  const panel = () => {
    const W = wire[sec];
    const A = W ? W(S()).filter(Boolean) : [];
    if (A.length) A.unshift(el('h3', 's-t', L.find(l => l.k == sec).n));
    con.hidden = !A.length;
    con.dataset.k = sec;
    con.replaceChildren(...A);
    con.querySelectorAll('input[type=range]').forEach(i => i.addEventListener('change', g.save));
    if (sec == 'neo' && !S().own) {
      const p = g.neonPrice;
      MENU.main(g.cash() < p ? 'Не хватает ' + rub(p - g.cash()) : 'Купить за ' + rub(p), true, 'Свет под днищем: любые цвета, волна и дыхание', () => {
        if (g.cash() < p) return MENU.poor();
        MENU.buyAsk('Неон', p, () => {
          if (!g.buyNeon()) return MENU.poor();
          UIS.buy('neo');
          SC.flash(0.3);
          MENU.main('', true);
          pick('neo', 1);
        });
      });
    }
  };
  // кузов, раскрашенный с завода картинкой: игрок может оставить её или красить машину сам
  const pat = () => !!g.pv?.g.pat,
    paint = s =>
      pat()
        ? [group('Раскраска', seg([[0, 'Заводская'], [1, 'Своя окраска']], s.lw || s.lk > 0 ? 1 : 0, v => (v ? set({ lw: 1 }) : set({ lw: 0, lk: -1 }), sec == 'liv' && (drop(), cards(), show(D.cur))), 'two'))]
        : [];
  // регуляторы того рисунка, который сейчас на машине. Чего у рисунка нет, про то одна строка почему
  const cm = (v, a, b) => (Math.abs(v) < 0.005 ? 'как есть' : (v < 0 ? a : b) + ' ' + Math.round(Math.abs(v) * 100) + ' см'),
    SAY = { ls: v => Math.round(v * 100) + '%', lz: v => cm(v, 'назад', 'вперёд'), ly: v => cm(v, 'ниже', 'выше'), la: v => (v ? Math.round(v) + '°' : 'ровно') };
  const knobs = s => {
    const it = items[D.cur],
      k = !it ? 0 : it.id < 0 ? car().liv?.[0] || 0 : it.id;
    if (!(k > 0)) return [];
    const A = it.id > 0 ? [group('Второй цвет', colors(COL, s.lc, v => soft({ lc: v }), { live: v => live({ lc: v }) }))] : [];
    for (const [f, n, a, b, st] of KNOB)
      A.push(can(k, f) ? group(n, range(s[f], a, b, st, v => live({ [f]: v }), SAY[f], n)) : group(n, el('p', 'x-text', WHY[f])));
    A.push(can(k, 'lm') ? group('Борта', seg([[1, 'Одинаковые'], [0, 'Разные']], s.lm ? 1 : 0, v => soft({ lm: v }), 'two')) : group('Борта', el('p', 'x-text', WHY.lm)));
    if (KNOB.some(q => s[q[0]] !== q[5]) || !s.lm) A.push(key('Сбросить рисунок', () => soft({ ...Object.fromEntries(KNOB.map(q => [q[0], q[5]])), lm: 1 }), 'sm r'));
    return A;
  };
  // то, что рядом с дугой: цвет дисков, второй цвет рисунка, материал детали, сброс
  const aside = () => {
    const s = S(),
      A = [];
    if (sec == 'rim')
      A.push(
        group('Цвет дисков', colors([0xe6e7e8, 0x9aa0a6, 0x1a1c1f, 0xd9b04a, 0xb8742a, 0xb30b10, 0x0b2f86, 0xff1470, 0x8ad000], s.rc, v => soft({ rc: v }), { none: 'Заводской', live: v => live({ rc: v }) })),
      );
    if (sec == 'liv') A.push(...paint(s), ...knobs(s));
    if (part(sec) && sec != 'ex')
      A.push(group('Материал деталей', seg(XM.slice(0, 3), s.xm, v => soft({ xm: v }), 'two')));
    if (sec == null) {
      const b = key('Вернуть заводской вид', () => {
        const q = S();
        OPT.sty[id()] = { ts: q.ts, td: q.td, tg: q.tg, tk: q.tk };
        OPT.cols[id()] = 0; // и краска гаража тоже заводская
        g.save();
        g.rebuild();
        g.tell();
        MENU.note('Машина снова заводская. Купленное осталось в мастерской');
        marks();
      }, 'sm r');
      A.push(b);
    }
    side.replaceChildren(...A);
    side.querySelectorAll('input[type=range]').forEach(i => (i.onchange = () => soft({})));
    side.hidden = !A.length;
  };
  // мелочь рядом с дугой сохраняется сразу, примеряемая деталь при этом остаётся на машине
  const soft = o => {
    UIS.pick(sec);
    put(o);
    lateFn = null;
    clearTimeout(late);
    g.restyle();
    g.tell();
    const q = [...side.querySelectorAll('button,input')].indexOf(document.activeElement);
    aside();
    if (q >= 0) side.querySelectorAll('button,input')[q]?.focus({ preventScroll: true });
    marks();
  };

  // ---------- выбор раздела
  let slot = 'all';
  const place = s => (s == 'engine' && id() == 'C' ? 'motor' : s);
  const spot = s => {
    slot = s = place(s);
    const v = (VIEW[s] || VIEW.all).slice();
    if (s != 'all') {
      v[1] *= 1.2; // машина меньше: видно её всю, ближе подводит колесо мыши
      v[5] = isDeck(sec) ? 0.17 : 0.15;
    }
    cc.shop = v;
  };
  const pick = (k, quiet) => {
    if (k !== sec) drop();
    const ch = k !== sec;
    sec = k;
    // цвет полос по умолчанию спорит с краской: на тёмной машине белый, на светлой чёрный, иначе рисунок не разглядеть
    if (k == 'liv' && OPT.sty[id()]?.lc == null && g.pv) {
      const c = g.pv.p1.color;
      OPT.sty[id()] = { ...(OPT.sty[id()] || {}), lc: c.r * 0.3 + c.g * 0.6 + c.b * 0.1 > 0.16 ? 0x0a0a0b : 0xd9d8d2 };
    }
    if (ch) g.face();
    if (ch && k != null && !quiet) UIS.sect();
    $('menu').classList.toggle('picked', k != null);
    const l = L.find(q => q.k == k),
      deck = k != null && isDeck(k);
    spot(l ? l.slot : 'all');
    floor.classList.toggle('deck', deck);
    $('xvars').hidden = !deck;
    $('xhelp').hidden = k != null;
    $('xhd').hidden = !deck;
    $('xhd').textContent = l?.n || '';
    MENU.main('', true);
    $('xgo').classList.remove('poor');
    $('xgo').hidden = !(deck || (k == 'neo' && !S().own));
    $('xgo').parentNode.classList.toggle('low', !deck); // карточек нет: кнопка опускается на их место
    nums.hidden = true;
    nums.replaceChildren();
    if (deck) {
      con.hidden = true;
      cards();
      show(D.cur);
    } else panel();
    if (k == 'tun') ride();
    else if (!deck) statUI();
    aside();
    marks();
    if (ch && !quiet && !calm) (deck ? $('xvars') : con).animate([{ translate: '0 2.4rem', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.2,.9,.2,1)' });
  };
  const enter = () => {
    if (sec == null) return;
    if (isDeck(sec) || !$('xgo').hidden) $('xgo').click();
    else con.querySelector('button,input')?.focus();
  };

  // ---------- линии-выноски: каждый кадр от кнопки к месту на машине
  const lc = new T.Vector3(),
    pt = new T.Vector3(),
    nv = new T.Vector3();
  const spotOf = (G, s) => EXTRA(G)[s] || anchor(G, s);
  const lineStep = dt => {
    const v = g.pv;
    if (!v) return;
    const W = innerWidth,
      H = innerHeight,
      rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
      k = calm ? 1 : Math.min(1, dt * 11);
    v.root.worldToLocal(lc.copy(g.cam.position));
    // линий двадцать: пока ни одна не выбрана, они еле видны, а под мышью горит только своя
    const any = L.some(l => l.hov),
      hb = con.hidden ? ($('xhd').hidden ? ($('xgo').hidden ? null : $('xgo')) : $('xhd')) : con, // раздел открыт: линия идёт от его заголовка, а не сквозь карточки
      head = hb?.getBoundingClientRect();
    for (const l of L) {
      if (l.b.hidden) {
        l.g.style.opacity = 0;
        continue;
      }
      const at = l.k == sec ? slot : place(l.slot),
        a = spotOf(v.g, at);
      if (!a) continue;
      // место показываем с той стороны машины, которая повёрнута к нам; переход плавный, без скачка
      const sg = !a[0] ? 0 : Math.abs(lc.x) < 0.5 && l.sg ? l.sg : lc.x > 0 ? 1 : -1;
      l.sg = sg;
      l.x = l.x == null ? a[0] * sg : l.x + (a[0] * sg - l.x) * k;
      l.y = l.y == null ? a[1] : l.y + (a[1] - l.y) * k;
      l.z = l.z == null ? a[2] : l.z + (a[2] - l.z) * k;
      const n = NORM[at] || [1, 0, 0];
      nv.set(n[0] * (sg || 1), n[1], n[2]).normalize();
      pt.set(l.x, l.y, l.z);
      const face = nv.dot(pt.sub(lc).negate().normalize()) > -0.05;
      v.root.localToWorld(pt.set(l.x, l.y, l.z)).project(g.cam);
      const X = (pt.x * 0.5 + 0.5) * W,
        Y = (-pt.y * 0.5 + 0.5) * H,
        r = l.k == sec && head ? head : l.b.getBoundingClientRect(),
        x0 = r.left + r.width / 2,
        y0 = r.top - rem * 0.3,
        y1 = y0 - rem * 1.6,
        hot = l.k == sec || l.hov || (l.foc && document.documentElement.dataset.nav),
        o = (hot ? 1 : sec == null && !any ? 0.5 : 0) * (face ? 1 : hot ? 0.8 : 0.3);
      l.o += (o - l.o) * k;
      if (l.lo == null || Math.abs(l.lo - l.o) > 0.005) l.g.style.opacity = (l.lo = l.o).toFixed(3);
      const m = `M${x0.toFixed(1)} ${y0.toFixed(1)}V${y1.toFixed(1)}L${X.toFixed(1)} ${Y.toFixed(1)}`;
      if (m !== l.m) {
        l.m = m;
        l.p.setAttribute('d', m);
        l.c.setAttribute('cx', X.toFixed(1));
        l.c.setAttribute('cy', Y.toFixed(1));
        l.r.setAttribute('cx', X.toFixed(1));
        l.r.setAttribute('cy', Y.toFixed(1));
      }
      if (l.hot !== !!hot || l.fc !== face) {
        l.hot = !!hot;
        l.fc = face;
        l.g.setAttribute('class', (hot ? 'hot ' : '') + (face ? '' : 'back'));
      }
    }
  };

  // ---------- открыть, закрыть, сменить машину
  const api = {
    open() {
      on = true;
      cid = id();
      lines.style.display = '';
      for (const l of L) l.x = l.y = l.z = null, (l.o = 0);
      marks();
      tiles();
      pick(null, 1);
    },
    close() {
      if (!on) return;
      drop();
      SH.clear();
      on = false;
      sec = null;
      cc.shop = null;
      $('xgo').classList.remove('poor');
      $('menu').classList.remove('picked');
    },
    drop,
    // машину сменили: те же разделы, но списки и цены другие
    car() {
      if (!on) return;
      marks();
      // машина та же (купили улучшение, сменили краску): список не собираем заново, иначе он прыгает на первую карточку
      if (cid === id()) return void (sec == 'up' && (states(), button()));
      cid = id();
      tiles();
      const k = sec != null && L.find(l => l.k == sec)?.b.hidden ? null : sec;
      sec = undefined;
      pick(k, 1);
    },
    paint() {
      if (on && sec == 'col') redraw();
      if (on) marks();
    },
    tick(dt) {
      if (!on) return;
      lineStep(dt);
      SH.step();
    },
    // стрелки: вверх и вниз по разделам, влево и вправо по вариантам
    nav(dx, dy) {
      const a = document.activeElement;
      if (con.contains(a) || side.contains(a)) {
        const box = con.contains(a) ? con : side,
          E = [...box.querySelectorAll('button,input')],
          q = a.getBoundingClientRect();
        // из верхней строки пульта вверх: обратно к разделам
        if (dy < 0 && !E.some(e => e.getBoundingClientRect().bottom < q.top + 4)) {
          L.find(l => l.k == sec)?.b.focus({ preventScroll: true });
          return true;
        }
        return false;
      }
      const V = L.filter(l => !l.b.hidden),
        fi = V.findIndex(l => l.b === a),
        i = fi >= 0 ? fi : V.findIndex(l => l.k == sec),
        up = D.e.contains(a) || a === $('xgo');
      if (up) {
        if (dx) D.step(dx);
        else if (dy > 0 && a !== $('xgo')) V[Math.max(0, i)]?.b.focus({ preventScroll: true });
        else if (dy > 0) D.card?.focus({ preventScroll: true });
        else $('xgo').focus({ preventScroll: true });
        return true;
      }
      if (dx) {
        const n = V[i < 0 ? 0 : (i + dx + V.length) % V.length];
        if (n.k != sec) pick(n.k);
        n.b.focus({ preventScroll: true });
        return true;
      }
      if (sec == null) return dy > 0 ? (V[0].b.focus({ preventScroll: true }), true) : false;
      if (dy < 0) (isDeck(sec) ? D.card : con.querySelector('button,input'))?.focus({ preventScroll: true });
      return true;
    },
    back() {
      if (con.contains(document.activeElement) || side.contains(document.activeElement)) {
        L.find(l => l.k == sec)?.b.focus({ preventScroll: true });
        return true;
      }
      if (sec == null) return false;
      UIS.back();
      pick(null);
      return true;
    },
    // для проверок
    pick,
    commit,
    deck: D,
    flush,
    get sec() {
      return sec;
    },
    get items() {
      return items;
    },
    get over() {
      return over;
    },
    lines: L,
    shots: SH,
    state: () => items[D.cur] && stateOf(items[D.cur]),
  };
  addEventListener('resize', () => on && D.lay());
  return api;
}
