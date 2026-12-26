// Клавиши: что какая кнопка делает. Любое действие можно повесить на любую клавишу, кнопку мыши, колесо или кнопку геймпада.
// Хранится в pk_keys только то, что игрок поменял. Коды действий (id) не переименовывать: они в сохранениях
export const GROUPS = [
  [
    'Езда',
    [
      ['gas', 'Газ', ['KeyW', 'ArrowUp'], [7]],
      ['brk', 'Тормоз и задний ход', ['KeyS', 'ArrowDown'], [6]],
      ['lf', 'Влево', ['KeyA', 'ArrowLeft'], [14]],
      ['rt', 'Вправо', ['KeyD', 'ArrowRight'], [15]],
      ['hb', 'Занос', ['Space'], [0]],
      ['nos', 'Нитро', ['Shift', 'KeyN'], [5, 1]],
    ],
  ],
  [
    'Бой',
    [
      ['fire', 'Выстрел вперёд', ['KeyE', 'ControlRight'], [2]],
      ['back', 'Выстрел назад', ['KeyX'], [4]],
      ['swap', 'Поменять слоты', ['KeyQ'], [12]],
      ['drop', 'Убрать способность', ['KeyZ'], [13]],
      ['perk', 'Изюминка машины', ['KeyV'], [10]],
      ['look', 'Посмотреть назад', ['KeyB'], [11]],
    ],
  ],
  [
    'Остальное',
    [
      ['cam', 'Сменить вид', ['KeyC'], [3]],
      ['reset', 'Вернуть на трассу', ['KeyR'], [8]],
      ['pause', 'Пауза', ['KeyP'], [9]],
      ['photo', 'Фото', ['KeyF'], []],
      ['mute', 'Звук вкл и выкл', ['KeyM'], []],
    ],
  ],
  ['Фразы в комнате', ['Догоняй!', 'Красиво едешь', 'Ха, снёс!', 'Давай ещё раз', 'Подожди меня', 'Я первый!'].map((t, i) => ['s' + (i + 1), t, ['Digit' + (i + 1)], []])],
];
const ALL = GROUPS.flatMap(g => g[1]),
  HOLD = /^(gas|brk|lf|rt|hb|nos|look|back)$/; // это держат, поэтому колесо сюда не годится
const NM = {
  Space: 'Пробел', Shift: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl справа', AltLeft: 'Alt', AltRight: 'Alt справа', Tab: 'Tab', Enter: 'Enter', Backspace: 'Backspace',
  CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'",
  Backquote: '~', Backslash: '\\', IntlBackslash: '\\', Comma: ',', Period: '.', Slash: '/', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
  NumpadEnter: 'Num Enter', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
  Mouse0: 'Мышь левая', Mouse1: 'Мышь колесо', Mouse2: 'Мышь правая', Mouse3: 'Мышь назад', Mouse4: 'Мышь вперёд', WheelUp: 'Колесо вверх', WheelDown: 'Колесо вниз',
};
export const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', '↑', '↓', '←', '→', 'Home'];
// эти клавиши заняты самим компьютером или окном игры
const NO = /^(Escape|Meta.*|OS.*|F5|F11|F12|PrintScreen|ContextMenu|Unidentified|)$/;

let key = {},
  pad = {},
  by = {};
const subs = [];
const index = () => {
  by = {};
  for (const [id] of ALL) for (const c of key[id]) if (c) by[c] = id;
};
const save = () => {
  const o = { k: {}, p: {} };
  for (const [id, , k, p] of ALL) {
    if (String(key[id]) != String(k)) o.k[id] = key[id];
    if (String(pad[id]) != String(p)) o.p[id] = pad[id];
  }
  try {
    if (!window.__frozen) localStorage.setItem('pk_keys', JSON.stringify(o));
    window.__pkSaved?.();
  } catch {}
  index();
  for (const f of subs) f();
};
const load = () => {
  let o = null;
  try {
    o = JSON.parse(localStorage.getItem('pk_keys'));
  } catch {}
  const S = v => Array.isArray(v) && v.length < 3 && v.every(c => typeof c == 'string' && c.length < 24),
    N = v => Array.isArray(v) && v.length < 3 && v.every(c => Number.isInteger(c) && c >= 0 && c < 32);
  for (const [id, , k, p] of ALL) {
    key[id] = S(o?.k?.[id]) ? [...o.k[id]] : [...k];
    pad[id] = N(o?.p?.[id]) ? [...o.p[id]] : [...p];
  }
  // одна клавиша делает одно дело: то, что поставил игрок, главнее обычного
  for (const [m, src] of [[key, o?.k], [pad, o?.p]])
    for (const id in src || {})
      for (const c of m[id] || []) for (const [q] of ALL) if (q != id && !(src[q] && ALL.findIndex(a => a[0] == q) < ALL.findIndex(a => a[0] == id))) m[q] = m[q].filter(x => x !== c);
  index();
};
load();

// каким геймпадом играют: виртуальные джойстики и пустые приставки часто стоят в списке первыми. Нажал на другом, он и главный
let gp = -1;
const live = x => x.buttons.some(b => b.pressed) || Math.abs(x.axes[0] || 0) > 0.5 || Math.abs(x.axes[1] || 0) > 0.5;

export const KB = {
  gamepad() {
    const L = [...(navigator.getGamepads?.() || [])].filter(x => x && x.connected);
    let g = L.find(x => x.index === gp);
    if (!g || !live(g)) g = L.find(live) || g || L.find(x => x.mapping == 'standard') || L[0];
    gp = g ? g.index : -1;
    return g;
  },
  wait: false, // открыто ожидание новой клавиши: меню и игра в это время нажатия не слушают
  code: e => (/^Shift/.test(e.code) ? 'Shift' : e.code),
  act: c => by[c],
  keys: id => key[id],
  pads: id => pad[id],
  // нажато ли действие: h — зажатые сейчас клавиши
  held: (id, h) => key[id].some(c => h[c]),
  padv: (id, g) => pad[id].reduce((a, i) => Math.max(a, g.buttons[i]?.value || (g.buttons[i]?.pressed ? 1 : 0)), 0),
  name: c => NM[c] || String(c).replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '),
  // как подписать действие в тексте: первая его клавиша
  show: id => (key[id][0] ? KB.name(key[id][0]) : key[id][1] ? KB.name(key[id][1]) : 'нет клавиши'),
  say: id => (KB.show(id) == 'Пробел' ? 'пробел' : KB.show(id)),
  title: id => ALL.find(a => a[0] == id)?.[1],
  can: (id, c) => !NO.test(c) && !(HOLD.test(id) && /^Wheel/.test(c)),
  // поставить клавишу c в ячейку n действия id. Если она была занята, прежнее дело получает взамен ту, что стояла здесь
  set(id, n, c, isPad) {
    const m = isPad ? pad : key,
      a = [m[id][0], m[id][1]],
      old = a[n];
    if (old === c) return null;
    let from = null;
    if (c != null && c !== '') {
      const same = a.indexOf(c);
      if (same >= 0) a[same] = old; // просто поменялись местами внутри строки
      else
        for (const [q] of ALL) {
          const i = q == id ? -1 : m[q].indexOf(c);
          if (i < 0) continue;
          from = q;
          const b = [...m[q]];
          if (old != null && KB.can(q, old)) b[i] = old;
          else b.splice(i, 1);
          m[q] = b;
        }
      a[n] = c;
    } else a[n] = undefined;
    m[id] = a.filter(x => x != null);
    save();
    return from;
  },
  clear: (id, n, isPad) => KB.set(id, n, null, isPad),
  reset() {
    key = {};
    pad = {};
    try {
      if (!window.__frozen) localStorage.removeItem('pk_keys');
    } catch {}
    load();
    save();
  },
  same: () => ALL.every(([id, , k, p]) => String(key[id]) == String(k) && String(pad[id]) == String(p)),
  on: f => subs.push(f),
  ALL,
};
