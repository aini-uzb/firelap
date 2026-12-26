// Страница «Клавиши» в настройках: слева действие, справа две его клавиши. Нажал на клавишу, нажал новую: готово
import { el, key, seg } from './glass.js';
import { KB, GROUPS, PAD } from './keys.js';

let pads = false, // показываем кнопки геймпада, а не клавиатуру
  note = '',
  bad = false,
  ear = null; // ждём новую клавишу: { id, n, b }

const pad1 = () => [...(navigator.getGamepads?.() || [])].find(x => x && x.connected);
const nm = c => (pads ? PAD[c] || 'Кнопка ' + (c + 1) : KB.name(c));

export const listening = () => !!ear;

export function keyPage(r, redraw) {
  const top = el('div', 'x-kbtop'),
    line = el('p', 'x-text' + (bad ? ' bad' : ''), note || (pads ? 'Выбери кнопку справа от действия и нажми новую на геймпаде' : 'Выбери клавишу справа от действия и нажми новую. Подойдёт и кнопка мыши'));
  line.setAttribute('role', 'status');
  top.append(
    seg([[false, 'Клавиатура и мышь'], [true, 'Геймпад']], pads, v => {
      pads = v;
      note = '';
      bad = false;
      redraw();
    }),
    line,
  );
  const G = el('div', 'x-kbg'),
    cols = [el('div'), el('div')];
  GROUPS.forEach(([t, L], i) => {
    if (pads && i == 3) return;
    const g = el('div', 'x-kbs');
    g.append(el('h3', '', t));
    for (const [id, n] of L) {
      const w = el('div', 'x-kbr'),
        have = pads ? KB.pads(id) : KB.keys(id);
      w.append(el('span', '', n));
      for (let k = 0; k < 2; k++) {
        const c = have[k],
          b = el('button', 'x-kb' + (c == null ? ' none' : '') + (c == null && !have.length && !k ? ' lost' : ''), c == null ? (k || have.length ? '+' : 'Нет') : nm(c));
        b.dataset.k = id + k;
        b.setAttribute('aria-label', n + ', ' + (c == null ? 'пусто' : nm(c)) + (k ? ', вторая клавиша' : ''));
        if (b.textContent.length > 8) b.classList.add('long');
        b.onclick = () => listen(id, k, b, line, redraw);
        w.append(b);
      }
      g.append(w);
    }
    cols[i == 1 || i == 3 ? 1 : 0].append(g);
  });
  G.append(...cols);
  const z = key('Вернуть обычные клавиши', () => {
    KB.reset();
    note = 'Все клавиши снова обычные';
    bad = false;
    redraw();
  }, 'sm x-reset');
  z.disabled = KB.same();
  r.append(top, G, z);
}

function listen(id, n, b, line, redraw) {
  stop();
  ear = { id, n, b, redraw, t: performance.now(), was: b.textContent };
  KB.wait = true;
  b.classList.add('on');
  b.textContent = 'Жми';
  line.classList.remove('bad');
  line.textContent = KB.title(id) + (pads ? (pad1() ? ': нажми кнопку на геймпаде. ' : ': подключи геймпад и нажми на нём кнопку. ') : ': нажми клавишу или кнопку мыши. ') + 'Esc оставит как было, Delete уберёт';
  if (pads) {
    let free = false;
    ear.tm = setInterval(() => {
      const p = pad1();
      if (!p) return;
      const i = p.buttons.findIndex(q => q.pressed || q.value > 0.6);
      if (i < 0) free = true;
      else if (free && ear) put(i);
    }, 30);
  }
}
// ничего не меняя, выйти из ожидания
export function stop() {
  if (!ear) return;
  clearInterval(ear.tm);
  const e = ear;
  ear = null;
  // кнопка геймпада ещё зажата: меню не должно принять её за нажатие
  const p = pad1();
  if (p?.buttons.some(q => q.pressed)) {
    const t = setInterval(() => {
      if (pad1()?.buttons.some(q => q.pressed)) return;
      clearInterval(t);
      if (!ear) KB.wait = false;
    }, 30);
  } else KB.wait = false;
  return e;
}
function put(c) {
  const e = ear;
  if (!e) return;
  const t = KB.title(e.id);
  if (c != null && !pads && !KB.can(e.id, c)) {
    note = /^Wheel/.test(c) ? `Колесо для «${t}» не подойдёт: его нельзя держать` : 'Эту клавишу занять нельзя, нажми другую';
    bad = true;
    stop();
    e.redraw(e.id + e.n);
    return;
  }
  const from = KB.set(e.id, e.n, c, pads);
  bad = false;
  if (c == null) note = `«${t}»: клавиша убрана`;
  else {
    note = `«${t}» теперь ${nm(c)}`;
    if (from) {
      const L = pads ? KB.pads(from) : KB.keys(from);
      note += L.length ? `. «${KB.title(from)}» теперь ${L.map(nm).join(' и ')}` : `. У «${KB.title(from)}» больше нет клавиши`;
      bad = !L.length;
    }
  }
  if (!(pads ? KB.pads(e.id) : KB.keys(e.id)).length) bad = true;
  stop();
  e.redraw(e.id + e.n);
}
const eat = e => {
  e.preventDefault();
  e.stopImmediatePropagation();
};
addEventListener(
  'keydown',
  e => {
    if (!ear) return;
    eat(e);
    if (e.repeat) return;
    if (e.code == 'Escape') {
      const q = stop();
      note = '';
      bad = false;
      return q.redraw(q.id + q.n);
    }
    if (e.code == 'Delete') return put(null);
    if (!pads) put(KB.code(e));
  },
  true,
);
addEventListener(
  'pointerdown',
  e => {
    if (!ear || performance.now() - ear.t < 60) return;
    const me = e.target === ear.b;
    if (pads || e.pointerType != 'mouse' || (!e.button && !me)) {
      const q = stop();
      note = '';
      bad = false;
      // нажал другую кнопку: она и сработает, а эта возвращает свою подпись
      if (me || !e.target.closest('button')) (eat(e), q.redraw(q.id + q.n));
      else ((q.b.textContent = q.was), q.b.classList.remove('on'));
      return;
    }
    eat(e);
    put('Mouse' + e.button);
  },
  true,
);
addEventListener('contextmenu', e => (ear || document.querySelector('.x-kb')) && e.preventDefault());
addEventListener(
  'wheel',
  e => {
    if (!ear || pads) return;
    eat(e);
    put(e.deltaY < 0 ? 'WheelUp' : 'WheelDown');
  },
  { capture: true, passive: false },
);
addEventListener('blur', () => {
  const q = stop();
  if (q) q.redraw();
});
