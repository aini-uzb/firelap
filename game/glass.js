// Общие детали меню и мастерской: плита-кнопка, лента карточек, дорога ступеней, сетка афиш, выбор, цвета, ползунок, шкала. Вид в fire.css, правила в docs/ui-fire.md
import { icon } from './icons.js';
export const el = (t, c, x) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (x != null) e.textContent = x;
  return e;
};
export const hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0'),
  num = s => parseInt(s.slice(1), 16),
  cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  rub = v => Math.round(v).toLocaleString('ru') + ' ₽',
  // слово при числе: many(3, 'очко', 'очка', 'очков')
  many = (n, a, b, c) => ((n = Math.abs(Math.round(n)) % 100), n > 10 && n < 20 ? c : (n %= 10) == 1 ? a : n > 1 && n < 5 ? b : c),
  pc = v => (Math.round(v * 1000) / 10).toLocaleString('ru') + '%';
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
// простая раскладка для узкого окна
export const slim = () => innerWidth <= 860 || innerHeight <= 520;
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
// Крупное имя, которое не помещается в свою плиту, само становится меньше. Работает во всех окнах: смотрим, что окно открылось или в нём появилось новое
const BIG = '.x-mt > b, .x-post > b, .x-photo b, .x-task b, .x-place b, .x-pin em, .x-var b, .x-how b, .x-name, .x-pane h3, .x-modal h3, .x-crew b, .x-me b, .x-code, .x-sum, .x-pay b, .x-carsw b, .x-key .x-t',
  roots = new Set();
let soon = 0;
export function fitNow() {
  soon = 0;
  const L = [];
  for (const r of roots) if (r.isConnected && r.offsetWidth) for (const e of r.querySelectorAll(BIG)) if (e.offsetWidth) L.push(e);
  for (const e of L) if (e.style.getPropertyValue('--fz')) (e.style.removeProperty('--fz'), e.style.removeProperty('font-size'));
  // сначала читаем всё, потом пишем: раскладка считается два раза, а не на каждом слове
  const Z = L.map(e => {
    const s = getComputedStyle(e),
      room = e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight),
      need = e.scrollWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    return s.display != 'inline' && need > room + 1 && room > 8 ? parseFloat(s.fontSize) * Math.max(0.5, (room / need) * 0.985) : 0;
  });
  // названия карт стоят в ряд: меньше становятся все сразу, иначе одно выглядит случайным
  const M = L.map((e, i) => (e.parentNode.className == 'x-mt' ? i : -1)).filter(i => i >= 0),
    lo = Math.min(...M.map(i => Z[i] || 1e9));
  if (lo < 1e9) M.forEach(i => (Z[i] = lo));
  Z.forEach((z, i) => z && (L[i].style.setProperty('--fz', 1), (L[i].style.fontSize = z.toFixed(2) + 'px')));
}
const later = () => (soon ||= requestAnimationFrame(fitNow));
const eye = new MutationObserver(M => M.some(m => (m.type == 'attributes' ? roots.has(m.target) || m.target.classList.contains('x-page') : [...m.addedNodes].some(n => n.nodeType == 1))) && later());
const fits = r => roots.has(r) || (roots.add(r), eye.observe(r, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] }), later());
export const fitAll = () => {
  const L = () => document.querySelectorAll('body > :is(#menu, .x-modal, #over, #how, #sets, #acc, #book)').forEach(fits);
  L();
  new MutationObserver(L).observe(document.body, { childList: true });
};
addEventListener('resize', later);
document.fonts?.ready.then(later);

// плита: текст, действие, вид (main главная, sm маленькая, mid текст посередине), значок
export function key(text, fn, c = '', ic) {
  const b = el('button', 'x-key ' + c);
  if (ic) b.append(icon(ic));
  b.append(el('span', 'x-t', text));
  if (fn) b.onclick = fn;
  return b;
}
export const label = (b, t) => {
  const e = b.querySelector('.x-t') || b;
  if (e.textContent !== t) e.textContent = t;
};
// подпись и то, что под ней
export function group(t, ...e) {
  const d = el('div', 'x-grp');
  d.append(el('span', 'x-cap', t), ...e);
  return d;
}
// выбор одного из нескольких
export function seg(L, cur, fn, c = '') {
  const d = el('div', 'x-seg ' + c);
  for (const [v, t] of L) {
    const b = el('button', 'x-opt', t);
    b.setAttribute('aria-pressed', v === cur);
    b.onclick = () => fn(v);
    d.append(b);
  }
  return d;
}
// длинный список: ‹ название ›, листается по кругу. L как у seg, name что листаем (для чтения с экрана)
export function flip(L, cur, fn, name = '') {
  const i = Math.max(0, L.findIndex(q => q[0] == cur)),
    d = el('div', 'x-seg step mp'),
    mk = (t, q, l) => {
      const b = el('button', 'x-opt', t);
      b.setAttribute('aria-label', name + ': ' + l);
      b.onclick = () => fn(L[(i + q + L.length) % L.length][0]);
      return b;
    };
  d.append(mk('‹', -1, 'назад'), el('b', '', L[i][1]), mk('›', 1, 'дальше'));
  return d;
}
// образцы цвета. none: кнопка «без своего цвета», live: цвет меняется, пока тянешь в палитре, lock: чем открывается
export function colors(L, cur, fn, o = {}) {
  const d = el('div', 'x-cols');
  if (o.none) {
    const b = el('button', 'x-opt', o.none);
    b.setAttribute('aria-pressed', cur == null);
    b.onclick = () => fn(null);
    d.append(b);
  }
  L.forEach((c, i) => {
    const b = el('button', 'x-sw');
    b.style.setProperty('--c', hex(c));
    const on = o.at != null ? i === o.at : c === cur;
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', o.names?.[i] || 'Цвет ' + hex(c));
    if (o.names) b.title = o.names[i];
    if (o.lock?.(i)) b.classList.add('lock');
    b.onclick = () => fn(c, i);
    d.append(b);
  });
  if (o.pick !== 0) {
    const w = el('label', 'x-pick' + (cur != null && !L.includes(cur) ? ' on' : '')),
      i = el('input');
    i.type = 'color';
    i.value = hex(cur ?? L[0]);
    i.setAttribute('aria-label', 'Свой цвет');
    let t = 0;
    i.oninput = () => {
      if (performance.now() - t < 40) return;
      t = performance.now();
      o.live?.(num(i.value));
    };
    i.onchange = () => fn(num(i.value));
    w.append(i, el('b', '', 'Свой'));
    d.append(w);
  }
  return d;
}
export function range(v, a, b, st, fn, fmt, name) {
  const w = el('div', 'x-rng'),
    i = el('input'),
    o = el('b', '', fmt(v)),
    f = () => i.style.setProperty('--f', (i.value - a) / (b - a));
  i.type = 'range';
  i.min = a;
  i.max = b;
  i.step = st;
  i.value = v;
  if (name) i.setAttribute('aria-label', name);
  f();
  i.oninput = () => {
    o.textContent = fmt(+i.value);
    f();
    fn(+i.value);
  };
  w.append(i, o);
  return w;
}
// деления: v от 0 до 1, n штук; add сколько прибавится (мигает)
export function cells(n, c = '') {
  const e = el('i', 'x-cells ' + c),
    a = el('u'),
    b = el('u', 'add');
  e.style.setProperty('--n', n);
  e.append(b, a);
  e.put = (v, add = 0) => {
    const k = Math.round(cl(v, 0, 1) * n),
      q = Math.round(cl(v + add, 0, 1) * n);
    a.style.width = (k / n) * 100 + '%';
    b.style.width = (q / n) * 100 + '%';
  };
  return e;
}
export const stars = (n, of = 3) => {
  const p = el('span', 'x-stars');
  for (let i = 1; i <= of; i++) p.append(el('i', i <= n ? 'y' : ''));
  p.setAttribute('role', 'img');
  p.setAttribute('aria-label', n + ' из 3 звёзд');
  return p;
};
// ряд звёзд за цель: сколько их дадут
export const tier = (n, got) => stars(got ? n : 0, n);

// Лента карточек: ровный ряд. Поместились все: стоят на месте, едет только выбор. Не поместились: едет лента. Мышь (потянуть или нажать), колесо, стрелки, геймпад.
// w ширина карточки, gap промежуток, side сколько rem занято по бокам
export class Deck {
  constructor(root, o = {}) {
    this.e = root;
    this.o = o;
    this.cur = 0;
    this.pos = 0;
    this.n = 0;
    root.classList.add('x-deck');
    this.tick = el('div', 'x-ticks');
    root.after(this.tick);
    let x0 = null,
      p0 = 0,
      mv = 0,
      v = 0,
      lx = 0,
      lt = 0;
    const px = () => this.step1 * rem();
    root.addEventListener('pointerdown', e => {
      if (e.button || slim() || this.fix) return;
      x0 = lx = e.clientX;
      p0 = this.pos;
      mv = v = 0;
      lt = performance.now();
    });
    addEventListener('pointermove', e => {
      if (x0 == null) return;
      const d = e.clientX - x0;
      if (!mv && Math.abs(d) < 7) return;
      if (!mv) {
        mv = 1;
        root.classList.add('drag');
      }
      const t = performance.now();
      v = v * 0.6 + ((e.clientX - lx) / Math.max(1, t - lt)) * 0.4;
      lx = e.clientX;
      lt = t;
      this.pos = this.loop ? p0 - d / px() : cl(p0 - d / px(), -0.35, this.n - 0.65);
      this.lay();
    });
    const up = () => {
      if (x0 == null) return;
      x0 = null;
      if (!mv) return;
      root.classList.remove('drag');
      this.skip = performance.now() + 60;
      const q = Math.round(this.pos - (v * 130) / px());
      this.go(this.loop ? ((q % this.n) + this.n) % this.n : cl(q, 0, this.n - 1), 1);
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    let acc = 0,
      at = 0;
    root.addEventListener(
      'wheel',
      e => {
        const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        if (slim()) {
          root.scrollLeft += d;
          e.preventDefault();
          return;
        }
        e.preventDefault();
        const t = performance.now();
        if (t - at > 260) acc = 0;
        acc += d;
        if (Math.abs(acc) < 30 || t - at < 95) return;
        at = t;
        this.step(Math.sign(acc));
        acc = 0;
      },
      { passive: false },
    );
    root.addEventListener('focusin', e => {
      const i = [...root.children].indexOf(e.target.closest('.x-card'));
      if (i >= 0 && i != this.cur && !mv && x0 == null) this.go(i);
    });
  }
  // карточки уже собраны, cur какая в середине
  set(L, cur = 0) {
    this.n = L.length;
    this.size();
    this.cur = this.pos = cl(cur, 0, Math.max(0, L.length - 1));
    L.forEach((b, i) => {
      b.classList.add('x-card');
      b.onclick = () => {
        if (this.skip > performance.now()) return;
        if (i == this.cur) this.o.act?.(i);
        else this.go(i);
      };
    });
    this.e.classList.add('drag');
    this.e.replaceChildren(...L);
    this.long = L.length > 16; // длинная лента: вместо чёрточек счёт
    this.tick.classList.toggle('many', this.long);
    this.tick.replaceChildren(...(this.long ? [el('b')] : L.map(() => el('i'))));
    this.tick.style.setProperty('--n', L.length);
    this.lay();
    void this.e.offsetWidth;
    this.e.classList.remove('drag');
  }
  get card() {
    return this.e.children[this.cur];
  }
  // quiet: только положение, без события
  go(i, force, quiet) {
    i = cl(i, 0, this.n - 1);
    const ch = i != this.cur;
    this.cur = this.pos = i;
    if (ch || force) this.lay();
    if (ch && this.e.contains(document.activeElement)) this.card?.focus({ preventScroll: true });
    if (ch && !quiet) this.o.on?.(i);
  }
  step(d) {
    const i = this.loop ? (this.cur + d + this.n) % this.n : this.cur + d;
    if (i < 0 || i >= this.n) {
      // упёрлись в край: карточка коротко поддаётся
      const c = this.card;
      if (c && !calm) c.animate([{ translate: '0' }, { translate: -d * 0.9 + 'rem' }, { translate: '0' }], { duration: 180, easing: 'ease-out' });
      return false;
    }
    this.go(i);
    return true;
  }
  // помещается ли весь ряд; длинный замкнут в кольцо
  size() {
    const room = innerWidth / rem() - 2 * (this.o.side ?? 3.8);
    this.step1 = (this.o.w || 17.5) + (this.o.gap ?? 0.9);
    this.fix = !slim() && this.n * this.step1 <= room + 1;
    this.loop = this.o.loop !== 0 && !this.fix && this.n >= 5 && !slim();
    this.half = room / 2 / this.step1;
  }
  lay() {
    this.size();
    const w = this.step1,
      flat = slim(),
      n = this.n,
      mid = this.loop ? ((Math.round(this.pos) % n) + n) % n : cl(Math.round(this.pos), 0, Math.max(0, n - 1)),
      far = this.fix ? n : this.loop ? Math.min(this.half + 0.5, n / 2) : this.half + 0.5; // дальше этого карточка уже не видна
    [...this.e.children].forEach((c, i) => {
      let d = i - (this.fix ? (n - 1) / 2 : this.pos);
      if (this.loop) d = ((((d + n / 2) % n) + n) % n) - n / 2;
      // карточка была за краем и там осталась: трогать её незачем
      if (!flat && c._hid && Math.abs(d) > far + 0.02 && i != this.cur) {
        c._d = d;
        return;
      }
      if (!flat && this.loop && c._d != null && Math.abs(d - c._d) > n / 2 && !this.e.classList.contains('drag')) {
        // карточка перешла с одного края кольца на другой: ставим её туда без пролёта через весь экран
        c.style.transition = 'none';
        this.place(c, d + Math.sign(d) * 0.9, far, w);
        void c.offsetWidth;
        c.style.transition = '';
      }
      c._d = d;
      c.setAttribute('aria-pressed', i == mid);
      c.tabIndex = i == this.cur ? 0 : -1;
      if (flat) {
        c.style.cssText = '';
        return;
      }
      this.place(c, d, far, w);
    });
    if (this.long) this.tick.firstChild.textContent = mid + 1 + ' из ' + n;
    else [...this.tick.children].forEach((c, i) => c.classList.toggle('y', i == mid));
    if (flat) this.card?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }
  place(c, d, far, w) {
    const a = Math.abs(d);
    c.style.transform = `translate3d(calc(-50% + ${(d * w).toFixed(2)}rem),0,0)`;
    const o = this.fix ? 1 : cl((far - a) / 0.5, 0, 1);
    c.style.opacity = o.toFixed(2);
    c.style.pointerEvents = o < 0.5 ? 'none' : '';
    c._hid = !o;
    c.style.visibility = o ? '' : 'hidden';
    if (o || a < far + 1) this.o.see?.(c); // вот-вот покажется
  }
}

// Выбор одной карточки из стоящих на своих местах: дорога карьеры (road) или сетка афиш (grid: стрелки ходят во все стороны).
// Снаружи то же, что у ленты: set, go, step, card, lay
export class Pick {
  constructor(root, o = {}) {
    this.e = root;
    this.o = o;
    this.grid = o.grid;
    this.cur = this.n = 0;
    root.addEventListener('focusin', e => {
      const i = [...root.children].indexOf(e.target.closest('.x-card'));
      if (i >= 0 && i != this.cur) this.go(i);
    });
  }
  set(L, cur = 0) {
    this.n = L.length;
    this.cur = cl(cur, 0, Math.max(0, L.length - 1));
    L.forEach((b, i) => {
      b.classList.add('x-card');
      // нажатие только выбирает, сколько бы раз его ни повторили: дальше ведёт главная кнопка экрана
      b.onclick = () => this.go(i);
    });
    this.e.replaceChildren(...L);
    this.lay();
  }
  get card() {
    return this.e.children[this.cur];
  }
  go(i, force, quiet) {
    i = cl(i, 0, this.n - 1);
    const ch = i != this.cur;
    this.cur = i;
    if (ch || force) this.lay();
    if (ch && this.e.contains(document.activeElement)) this.card?.focus({ preventScroll: true });
    if (ch && !quiet) this.o.on?.(i);
  }
  step(d) {
    const i = this.cur + d;
    if (i < 0 || i >= this.n) return false;
    this.go(i);
    return true;
  }
  lay() {
    [...this.e.children].forEach((c, i) => {
      c.setAttribute('aria-pressed', i == this.cur);
      c.tabIndex = this.grid || i == this.cur ? 0 : -1;
    });
    if (slim()) this.card?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }
}
