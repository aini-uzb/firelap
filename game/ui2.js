// Вид машины (что надето и покрашено), настройки и фоторежим. Мастерская в shop.js
import * as T from 'three';
import { dress, RIM2 } from './kit.js';
import { CarView, CARS } from './car.js';
import { el as D, key, seg, flip, range, group, cl, rub } from './glass.js';
import { BY } from './civ.js';
import { PARTS } from './parts.js';
import { TRACKS } from './tracks.js';
import { keyPage, stop as keyStop, listening } from './keyui.js';
export const DEF = {
  col: null,
  fin: -1,
  lk: -1,
  lc: 0x0c0c0d,
  rim: null,
  rc: null,
  cal: null,
  nc: 0x2a8cff,
  nd: null,
  nm: 0,
  nb: 1,
  tint: 0,
  tc: 0,
  plate: '',
  low: 0.6,
  lamp: 0,
  sp: 0,
  sl: 0,
  sk: 0,
  df: 0,
  hd: 0,
  rf: 0,
  ar: 0,
  ex: 0,
  xm: 0,
  xc: 0x111214,
  lt: 0,
  fl: 0,
  smc: null,
  num: null,
  ts: 0,
  td: 0,
  tg: 0,
  tk: 0,
  // рисунок: масштаб, сдвиг вдоль, высота, поворот, одинаков ли с обеих сторон; lw: вместо заводской раскраски своя
  ls: 1,
  lz: 0,
  ly: 0,
  la: 0,
  lm: 1,
  lw: 0,
};
export const COL = [
  0xb30b10, 0xff3b1f, 0xd9480f, 0xd98d06, 0xf2c200, 0x8ad000, 0x0c4a2c, 0x00a89a, 0x1e9be0, 0x0b2f86, 0x12305c, 0x4a0fb0, 0xff1470,
  0x5a1020, 0x6b4a2a, 0xd9d8d2, 0x9aa0a6, 0x4a4f55, 0x26292d, 0x0a0a0b,
];
export const NEO = [0x2a8cff, 0x00e5ff, 0x00ff9a, 0x7dff00, 0xffe100, 0xff7a00, 0xff1e1e, 0xff1470, 0xc43bff, 0x6a3bff, 0xffffff];
export const FIN = [
  ['Металлик', 0.5, 0.36, 1],
  ['Глянец', 0.0, 0.22, 1],
  ['Сатин', 0.65, 0.46, 0.25],
  ['Мат', 0.2, 0.68, 0.001],
  ['Хром', 1, 0.05, 1],
  ['Перламутр', 0.35, 0.28, 1],
];
export const RIMS = [
  ['spA', 'Ралли'],
  ['spB', 'Спорт'],
  ['spC', 'Турбина'],
  ['spM', 'Пять лучей'],
  ['spT', 'Бездорожье'],
  ['spW', 'Спицы'],
  ...RIM2,
  // настоящие диски шести машин: свой стоит с завода, чужой можно купить
  ['spP', 'Контач'],
  ['spQ', 'Вейрон'],
  ['spR', 'Пять семьдесят'],
  ['spU', 'Регера'],
  ['spV', 'ЛаФеррари'],
  ['spS', 'Стингрей'],
];
export const LIV = [
    'Без полос',
    'Две по центру',
    'По бортам',
    'Одна широкая',
    'Две половины',
    'Шашечки',
    'Пламя',
    'Молния',
    'Камуфляж',
    'Переход цвета',
    'Соты',
    'Брызги',
    'Тонкие линии',
    'Цифровой камуфляж',
    'Капот и крыша',
    'Лучи',
  ],
  LET = [
    ['Белые', 0xffffff],
    ['Красные', 0xff3a2a],
    ['Жёлтые', 0xffd23a],
    ['Синие', 0x4aa8ff],
    ['Зелёные', 0x5aff7a],
    ['Нет', null],
  ],
  FLM = [
    ['Обычное', null],
    ['Синее', 0x2a6bff],
    ['Зелёное', 0x2aff5a],
    ['Фиолетовое', 0xb03aff],
    ['Розовое', 0xff3a9a],
    ['Бирюзовое', 0x20ffe0],
    ['Белое', 0xffffff],
  ],
  XM = [
    [0, 'Карбон'],
    [1, 'В цвет кузова'],
    [2, 'Чёрный глянец'],
    [3, 'Свой цвет'],
  ];
export const TINT = [
    ['Заводская', 0.36],
    ['Лёгкая', 0.58],
    ['Тёмная', 0.8],
    ['Глухая', 0.96],
  ],
  TCOL = [0x04070a, 0x0a2a5a, 0x5a1a04, 0x0a3a1a, 0x3a0a4a];
export const LAMP = [
  ['Белый', 0xdfeaff],
  ['Тёплый', 0xffd9a0],
  ['Жёлтый', 0xffc21a],
  ['Синий', 0x7ab8ff],
  ['Красный', 0xff4030],
];
export const packSty = s => [
  s.col ?? -1,
  s.fin,
  s.lk,
  s.lc,
  RIMS.findIndex(r => r[0] == s.rim),
  s.rc ?? -1,
  s.cal ?? -1,
  s.own ? s.nc : -1,
  s.nd ?? -1,
  s.nm,
  s.tint,
  s.tc,
  s.lamp,
  s.low,
  s.sp,
  s.sl,
  s.sk,
  s.df,
  s.hd,
  s.rf,
  s.ar,
  s.ex,
  s.xm,
  s.xc,
  s.lt,
  s.fl,
  s.smc ?? -1,
  +(s.num || -1),
  // с 26.12.2026; прежняя игра лишние числа не читает
  s.ls,
  s.lz,
  s.ly,
  s.la,
  s.lm,
  s.lw,
];
// уличный вид по умолчанию: без гоночных антикрыльев
export const KDF = {
  // настоящие машины по умолчанию как с завода: своя посадка, без накладок и надписей на шинах
  C: { low: 0, lt: 5 },
  G: { low: 0, lt: 5 },
  L: { low: 0, lt: 5 },
  A: { low: 0, lt: 5 },
  W: { low: 0, lt: 5 },
  X: { low: 0, lt: 5 },
};
for (const c of CARS) if (c.ext) KDF[c.id] = { low: 0, lt: 5 };
export function unpackSty(a) {
  if (!Array.isArray(a) || a.length < 14 || !a.every(v => typeof v == 'number' && isFinite(v))) return null;
  const c = v => (v < 0 ? null : cl(v | 0, 0, 0xffffff)),
    p = (i, k) => cl(a[i] | 0, 0, PARTS.find(q => q.key == k).items.length - 1); // столько вариантов, сколько есть в мастерской
  return {
    ...DEF,
    col: c(a[0]),
    fin: cl(a[1] | 0, -1, 5),
    lk: cl(a[2] | 0, -1, 15),
    lc: c(a[3]) ?? 0,
    rim: RIMS[a[4] | 0]?.[0] ?? null,
    rc: c(a[5]),
    cal: c(a[6]),
    own: a[7] >= 0,
    nc: c(a[7]) ?? 0,
    nd: c(a[8]),
    nm: cl(a[9] | 0, 0, 2),
    nb: 1,
    tint: cl(a[10] | 0, 0, 3),
    tc: cl(a[11] | 0, 0, 4),
    lamp: cl(a[12] | 0, 0, 4),
    low: cl(a[13], 0, 1),
    ...(a.length > 27
      ? {
          sp: p(14, 'sp'),
          sl: p(15, 'sl'),
          sk: p(16, 'sk'),
          df: p(17, 'df'),
          hd: p(18, 'hd'),
          rf: p(19, 'rf'),
          ar: p(20, 'ar'),
          ex: p(21, 'ex'),
          xm: cl(a[22] | 0, 0, 3),
          xc: c(a[23]) ?? 0,
          lt: cl(a[24] | 0, 0, 5),
          fl: cl(a[25] | 0, 0, 6),
          smc: c(a[26]),
        }
      : {}),
    num: a[27] >= 0 ? String(cl(a[27] | 0, 0, 999)) : null,
    // друг со старой игрой этих чисел не пришлёт: рисунок как с завода
    ...(a.length > 33 ? { ls: cl(a[28], 0.5, 2), lz: cl(a[29], -0.8, 0.8), ly: cl(a[30], -0.2, 0.2), la: cl(a[31], -45, 45), lm: a[32] ? 1 : 0, lw: a[33] ? 1 : 0 } : {}),
  };
}
// Запекание тени занимает полсекунды. В меню оно не нужно: пока wait() отвечает «да», машина бросает тень по частям, и смена машин не дёргается
export const bake = { wait: () => false };
const bare = v => {
  if (Object.hasOwn(v, 'prep')) return;
  v.prep = function (now) {
    if (this.sp || (!now && bake.wait())) return;
    const X = (this.xt || []).filter(o => o.castShadow);
    for (const o of X) o.castShadow = false;
    CarView.prototype.prep.call(this);
    for (const o of X) o.castShadow = true;
    this.fresh = this.kk;
  };
};
// перед заездом: если навесное с прошлого раза сменилось, тень и нижние точки кузова считаются заново
export const settle = v => {
  if (!v || v.lod) return;
  if (v.sp && v.fresh !== v.kk) v.unprep();
  if (!v.sp) v.prep(true);
  if (!v.skin || v.stale) v.merge(); // и общая сетка кузова: в гонке машина рисуется ею
};
// всё, что выбрано в мастерской, ложится на машину
export function wear(v, k, s) {
  // у своей машины тень кузова запечена один раз, навесное бросает тень само: перекраска и примерка деталей ничего не пересобирают
  if (v.lod) v.unprep?.();
  else bare(v);
  v.stale = 1;
  v.worn = s;
  if (s.col != null) v.p1.color.setHex(s.col);
  const m = v.p1;
  if (s.fin >= 0) {
    const f = FIN[s.fin];
    m.metalness = f[1];
    m.roughness = f[2];
    m.clearcoat = f[3];
    const ir = s.fin == 5 ? 1 : 0;
    if (m.iridescence > 0 != !!ir) {
      m.iridescence = ir;
      m.iridescenceIOR = 1.7;
      m.iridescenceThicknessRange = [180, 520];
      m.needsUpdate = true;
    }
  }
  v.bare(s.lw || s.lk > 0); // рисунок игрока ложится на чистую краску, а не поверх заводской раскраски
  if (s.num !== undefined) v.setNum(s.num);
  if (s.lk >= 0) v.livery(s.lk, s.lc, s);
  else {
    const l = k.liv || [0, 0];
    v.livery(l[0], l[1], s);
  }
  const rc = s.rc ?? k.rim;
  v.rim.color.setHex(rc);
  v.blurM.color.setHex(rc).multiplyScalar(0.62);
  v.calM.color.setHex(s.cal ?? k.cal);
  v.head.emissive.setHex(LAMP[s.lamp][1]);
  v.lpU?.lpW.value.copy(v.head.emissive); // этим же цветом светят дальние виды
  v.low = s.low * (v.real ? 0.022 : 0.045); // у настоящих машин арки тесные: ниже двух сантиметров шина встала бы в крыло
  // стекло у машины одно на весь кузов (glM), шейдер берёт плотность из opacity
  if (v.glM) {
    v.glM.opacity = TINT[s.tint][1];
    v.glM.color.setHex(s.tint || s.tc ? TCOL[s.tc] : 0x05090b);
  }
  v.xm.color.setHex(s.xc);
  {
    const l = LET[s.lt][1];
    v.let.visible = l != null;
    if (l != null) v.let.color.setHex(l);
    const f = FLM[s.fl][1],
      t = v.fm.uniforms.tc.value;
    if (f == null) t.w = 0;
    else {
      const q = new T.Color(f);
      t.set(q.r * 1.5, q.g * 1.5, q.b * 1.5, 1);
    }
  }
  if (!v.lod) {
    const kk = [s.sp, s.sl, s.sk, s.df, s.hd, s.rf, s.ar, s.ex, s.xm].join();
    if (v.kk !== kk) {
      const was = v.kk;
      v.kk = kk;
      if (was || /[1-9]/.test(kk)) dress(v, s, CarView.M);
    }
  }
  v.neon(s.own ? s.nc : null, s.nd ?? s.nc, s.nm, s.nb);
  v.setPlate?.(s.plate);
}

export function initUI2(g) {
  const $ = i => document.getElementById(i),
    { OPT, CARS, save } = g;
  OPT.sty || (OPT.sty = {});
  const smoke = () => {
    const c = OPT.sty[CARS[OPT.car].id]?.smc,
      q = c == null ? null : new T.Color(c);
    [0.62, 0.6, 0.58].forEach((v, i) => (g.SMP[i] = q ? [q.r, q.g, q.b][i] : v));
  };
  g.smoke = smoke;
  // over: деталь, которую мастерская только примеряет. На машине её видно, в сохранение и друзьям она не уходит
  let over = null;
  // ---------- настройки
  const SETS = [
    [
      'Гонка',
      [
        [
          'lvl',
          'Соперники',
          [
            [0, 'Новичок'],
            [1, 'Гонщик'],
            [2, 'Профи'],
            [3, 'Легенда'],
          ],
        ],
        [
          'rv',
          'Сколько соперников',
          [
            [1, '1'],
            [3, '3'],
            [5, '5'],
            [7, '7'],
          ],
        ],
        [
          'laps',
          'Круги',
          [
            [1, '1'],
            [2, '2'],
            [3, '3'],
            [5, '5'],
          ],
        ],
        [
          'tod',
          'Время суток',
          [
            [0, 'День'],
            [1, 'Закат'],
            [3, 'Сумерки'],
            [2, 'Ночь'],
          ],
        ],
        [
          'wet',
          'Погода',
          [
            [3, 'Как повезёт'],
            [0, 'Сухо'],
            [1, 'Дождь'],
            [2, 'Ливень'],
          ],
        ],
        [
          'dmap',
          'Трасса',
          TRACKS.map(t => [t.id, t.n]),
        ],
      ],
    ],
    [
      'На трассе',
      [
        [
          'tr',
          'Гражданские машины',
          [
            [0, 'Нет'],
            [1, 'Мало'],
            [2, 'Средне'],
            [3, 'Много'],
          ],
        ],
        [
          'obs',
          'Заграждения на дороге',
          [
            [1, 'Есть'],
            [0, 'Нет'],
          ],
        ],
        [
          'arm',
          'Оружие и значки',
          [
            [1, 'Есть'],
            [0, 'Нет'],
          ],
        ],
        [
          'kc',
          'Показ взрыва соперника',
          [
            [1, 'Есть'],
            [0, 'Нет'],
          ],
        ],
        [
          'pk',
          'Нитро на дороге',
          [
            [0, 'Нет'],
            [1, 'Обычно'],
            [2, 'Много'],
          ],
        ],
        [
          'dmg',
          'Повреждения',
          [
            [0, 'Выкл'],
            [1, 'Слабые'],
            [2, 'Обычные'],
            [3, 'Жёсткие'],
          ],
        ],
      ],
    ],
    [
      'Управление',
      [
        [
          'sens',
          'Руль',
          [
            [0, 'Мягкий'],
            [1, 'Обычный'],
            [2, 'Острый'],
          ],
        ],
        [
          'tc',
          'Помощь в поворотах',
          [
            [0, 'Нет'],
            [1, 'Чуть-чуть'],
            [2, 'Полная'],
          ],
        ],
        [
          'line',
          'Линия на дороге',
          [
            [1, 'Вкл'],
            [0, 'Выкл'],
          ],
        ],
        [
          'vib',
          'Вибрация',
          [
            [1, 'Вкл'],
            [0, 'Выкл'],
          ],
        ],
      ],
    ],
    [
      'Камера и картинка',
      [
        ['cd', 'Отдаление камеры', [0.75, 1.6, 0.05, v => Math.round(v * 100) + '%']],
        ['cf', 'Угол обзора', [-10, 18, 1, v => (v > 0 ? '+' : '') + v + '°']],
        ['shk', 'Тряска камеры', [0, 1.5, 0.1, v => Math.round(v * 100) + '%']],
        ['mbl', 'Размытие в движении', [0, 1.5, 0.1, v => Math.round(v * 100) + '%']],
        ['blm', 'Свечение', [0, 2, 0.1, v => Math.round(v * 100) + '%']],
        ['bri', 'Яркость', [0.6, 1.5, 0.05, v => Math.round(v * 100) + '%']],
        [
          'q',
          'Графика',
          [
            [0, 'Низкая'],
            [1, 'Средняя'],
            [2, 'Высокая'],
            [3, 'Ультра'],
          ],
          1,
        ],
        [
          'fps',
          'Счётчик кадров',
          [
            [0, 'Выкл'],
            [1, 'Вкл'],
          ],
        ],
        ['_pf', 'Что с компьютером'],
      ],
    ],
    [
      'Звук',
      [
        ['vol', 'Общая громкость', [0, 1.2, 0.05, v => Math.round(v * 100) + '%']],
        ['ve', 'Моторы', [0, 1.6, 0.05, v => Math.round(v * 100) + '%']],
        ['vs', 'Удары и эффекты', [0, 1.6, 0.05, v => Math.round(v * 100) + '%']],
        [
          'vq',
          'Голос диктора',
          [
            [1, 'Вкл'],
            [0, 'Выкл'],
          ],
        ],
        ['vc', 'Громкость диктора', [0, 1.6, 0.05, v => (v ? Math.round(v * 100) + '%' : 'Молчит')]],
        [
          'mus',
          'Музыка',
          [
            [1, 'Вкл'],
            [0, 'Выкл'],
          ],
        ],
        ['vm', 'Громкость музыки', [0, 1.6, 0.05, v => Math.round(v * 100) + '%']],
        ['_in', 'Вступление'],
      ],
    ],
    ['Сохранение', []],
    ['Клавиши', []],
  ];
  const ORD = [0, 1, 2, 4, 5, 6, 3]; // где раздел стоит в списке: «Клавиши» сразу под «Управлением»
  // весь прогресс одной строкой: деньги, машины, обвес, задания, карьера, рекорды, настройки
  const pack = () => {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith('pk_') && !/^pk_(acc|me)$/.test(k)) o[k] = localStorage.getItem(k);
    }
    return JSON.stringify({ game: 'polny-krug', v: 1, at: Date.now(), data: o });
  };
  const unpack = t => {
    let j;
    try {
      j = JSON.parse(t);
    } catch {
      throw Error('Это не сохранение: файл или код повреждён');
    }
    if (j?.game != 'polny-krug' || !j.data || typeof j.data != 'object') throw Error('Это не сохранение от этой игры');
    const L = Object.entries(j.data).filter(([k, v]) => /^pk_[A-Za-z0-9_]{1,24}$/.test(k) && !/^pk_(acc|me)$/.test(k) && typeof v == 'string' && v.length < 4e5);
    for (const [, v] of L)
      try {
        JSON.parse(v);
      } catch {
        throw Error('Сохранение повреждено');
      }
    if (!L.length) throw Error('Сохранение пустое');
    for (const [k, v] of L) localStorage.setItem(k, v);
    window.__pkSaved?.();
  };
  function savUI(r) {
    save();
    const t = D('textarea', 'x-in x-code2'),
      b = D('div', 'x-keys'),
      f = D('input'),
      m = D('p', 'x-text', '');
    t.value = pack();
    t.setAttribute('aria-label', 'Код сохранения');
    f.type = 'file';
    f.accept = '.json,application/json';
    f.hidden = true;
    const B = (n, fn, c = '') => b.append(key(n, fn, 'sm ' + c)),
      load = x => {
        try {
          unpack(x);
          g.hint('Прогресс загружен');
          setTimeout(() => location.reload(), 500);
        } catch (e) {
          m.textContent = e.message;
        }
      };
    B('Скачать файл', () => {
      const u = URL.createObjectURL(new Blob([pack()], { type: 'application/json' })),
        a = D('a');
      a.href = u;
      a.download = 'polny-krug-save.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 4000);
      m.textContent = 'Файл polny-krug-save.json в загрузках. Если его нет, скопируй код';
    });
    B('Скопировать код', async () => {
      t.value = pack();
      t.select();
      let ok = 0;
      try {
        await navigator.clipboard.writeText(t.value);
        ok = 1;
      } catch {
        try {
          ok = document.execCommand('copy');
        } catch {}
      }
      m.textContent = ok ? 'Код скопирован' : 'Код выделен, нажми Ctrl+C';
    });
    B('Загрузить файл', () => f.click());
    B('Загрузить код из поля', () => load(t.value.trim()));
    f.onchange = async () => {
      if (f.files[0]) load(await f.files[0].text());
    };
    // что внутри, словами; сам код нужен только для переноса, поэтому он в одну строку
    const q = D('dl', 'x-facts x-mem');
    for (const [n, v] of [
      ['Деньги', rub(g.cash())],
      ['Карьера', Object.keys(g.career()).length + ' из ' + g.CAREER.length],
      ['Задания', g.done().length + ' из ' + g.TASKS.length],
      ['Звёзды в режимах', Object.values(g.stars()).reduce((a, n) => a + (+n || 0), 0)],
    ])
      q.append(D('dt', '', n), D('dd', '', String(v)));
    r.append(D('p', 'x-text', 'Здесь весь твой прогресс. Скачай файл или скопируй код, чтобы перенести его в другую версию игры'), q, D('span', 'x-cap', 'Код сохранения'), t, b, m, f);
  }

  // настройки стоят двумя крыльями: слева разделы, справа строки, машина или гонка между ними
  const dlg = $('sets');
  let sec = 0;
  function openSets() {
    dlg.hidden = false;
    g.snd.UIS.open();
    dset(1);
    dlg.querySelector('.x-key[aria-pressed=true]')?.focus();
  }
  function closeSets() {
    keyStop();
    if (!dlg.hidden) g.snd.UIS.close();
    dlg.hidden = true;
    save();
  }
  function dset(first) {
    // раздел собирается заново, поэтому помним, что было выделено
    const old = [...dlg.querySelectorAll('button,input')].indexOf(document.activeElement),
      y = dlg.querySelector('.x-rows')?.scrollTop || 0,
      G = D('div', 'x-glass'),
      l = D('div', 'x-wing l'),
      w = D('div', 'x-wing r'),
      r = D('div', 'x-pane x-rows');
    l.append(D('h2', 'x-name', 'Настройки'));
    SETS.forEach(([n], i) => {
      const q = key(n, () => {
        sec = i;
        dlg.querySelector('.x-rows').scrollTop = 0;
        dset(2);
      }, '', ['race', 'city', 'h', 'scr', 'snd', 'sav', 'keys'][i]);
      q.setAttribute('aria-pressed', i == sec);
      q.style.order = ORD[i];
      l.append(q);
    });
    l.append(key('Готово', closeSets, 'main x-done'));
    l.lastChild.style.order = 9;
    for (const [k, n, o, re] of SETS[sec][1]) {
      const w = D('div', 'x-row');
      if (k == '_in') {
        if (!g.FILM || !g.inMenu()) continue; // посреди гонки фильм ни к чему
        w.append(D('span', '', n), key('Смотреть', () => (closeSets(), g.FILM.play('intro', { snd: 1 })), 'sm'));
        r.append(w);
        continue;
      }
      if (k == '_pf') {
        const x = D('p', 'x-text');
        const up = () => {
          if (!w.isConnected && up.on) return;
          up.on = 1;
          const [a, kd, f, gm, cm, q, c, wh, low] = g.perf();
          x.textContent =
            (kd == 'soft' ? 'Видеокарта не используется. Обнови её драйвер и перезагрузи компьютер' : 'Видеокарта: ' + a) +
            (f
              ? `. ${f} кадров в секунду` +
                (gm != null ? `, видеокарте на кадр нужно ${gm.toFixed(0)} мс` : '') +
                `, процессору ${cm.toFixed(0)} мс`
              : '') +
            `. Картинка ${wh}` +
            (low
              ? `, лёгкий режим для ноутбуков, ступень ${q + 1} из 7` + (kd == 'weak' && OPT.q != 0 ? '. Полная картинка: графика «Ультра»' : '')
              : q > 0 || c
                ? ', игра сама облегчила графику: ступень ' + (q || c) + ' из ' + (q > 0 ? 7 : 2)
                : '');
          setTimeout(up, 1000);
        };
        w.classList.add('wide');
        w.append(D('span', '', n), x);
        r.append(w);
        up();
        continue;
      }
      const s = D('span', '', n);
      if (re) s.append(D('small', '', 'игра перезагрузится'));
      w.append(
        s,
        typeof o[0] == 'number'
          ? range(OPT[k], o[0], o[1], o[2], v => {
              OPT[k] = v;
              g.apply(k);
            }, o[3], n)
          : (o.length > 6 ? flip : seg)(
              o.map(([v, t]) => [v, t]),
              o.find(([v]) => v == OPT[k])?.[0],
              v => {
                if (OPT[k] == v) return;
                OPT[k] = v;
                save();
                if (re) {
                  location.reload();
                  return;
                }
                g.apply(k);
                dset();
              },
              o.length > 6 ? n : '',
            ),
      );
      r.append(w);
    }
    if (SETS[sec][0] == 'Сохранение') savUI(r);
    else if (SETS[sec][0] == 'Клавиши')
      keyPage(r, k => {
        if (dlg.hidden) return;
        dset();
        if (k) dlg.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true });
      });
    else
      r.append(
        key('Сбросить эту страницу', () => {
          for (const [k, , , re] of SETS[sec][1])
            if (!re && k[0] != '_') {
              OPT[k] = g.DEFS[k];
              g.apply(k);
            }
          save();
          dset();
        }, 'sm x-reset'),
      );
    if (sec == 3) {
      // авторы кузовов обычных машин: так велит лицензия
      const p = D('p', 'x-by', 'Модели обычных машин на дороге: ');
      BY.forEach(([n, u], i) => {
        const a = D('a', '', n);
        a.href = 'https://sketchfab.com/3d-models/none-' + u;
        p.append(i ? ', ' : '', a);
      });
      p.append('. CC BY 4.0');
      r.append(p);
    }
    w.append(r);
    G.append(l, w);
    dlg.replaceChildren(G);
    r.scrollTop = y;
    if (old >= 0) dlg.querySelectorAll('button,input')[old]?.focus({ preventScroll: true });
    if (first && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      // окно раскрывается планками, смена раздела только строками справа
      const go = (e, x, i, ms) => e.animate([{ translate: x + 'rem 0', opacity: 0 }, {}], { duration: ms, delay: i, easing: 'cubic-bezier(.2,.9,.2,1)', fill: 'backwards' });
      if (first !== 2) [...l.children].forEach((e, i) => go(e, -4.5, i * 24, 210)), go(r, 5, 40, 230);
      else [...r.children].forEach((e, i) => go(e, 2.6, Math.min(i, 8) * 18, 170));
    }
  }
  dlg.addEventListener('pointerdown', e => {
    if (e.target === dlg || e.target.classList.contains('x-glass')) closeSets();
  });
  addEventListener(
    'keydown',
    e => {
      if (e.code != 'Escape' || listening()) return;
      if (!dlg.hidden) {
        e.stopImmediatePropagation();
        closeSets();
      } else if (ph.on) {
        e.stopImmediatePropagation();
        photo(0);
      }
    },
    true,
  );
  // ---------- фото
  const pb = $('photo'),
    ph = { on: 0, a: 0, e: 0.12, R: 6, f: 45, x: 0, y: 0 };
  let was = null;
  function photo(on) {
    if (on == ph.on) return;
    ph.on = on;
    pb.hidden = !on;
    document.body.classList.toggle('ph', !!on);
    if (on) {
      was = g.pausedNow();
      g.setPaused(true);
      if (!g.inMenu()) $('over').hidden = true;
      const P = g.P,
        c = g.cam.position;
      ph.a = Math.atan2(c.x - P.x, c.z - P.z);
      ph.R = cl(Math.hypot(c.x - P.x, c.z - P.z), 2.4, 14);
      ph.e = 0.12;
      ph.x = ph.y = 0;
      ph.f = 45;
      g.cam.clearViewOffset();
      g.blur(0);
    } else {
      g.setPaused(was && !g.inMenu()); // пока смотрели фото, игра могла уйти в меню: там паузы нет
      if (was && !g.inMenu()) $('over').hidden = false; // пришли с паузы, туда и возвращаемся
      g.cc.init = 0;
      g.blur(1);
    }
  }
  {
    const d = D('div', 'x-pane x-shotbar'),
      shot = key('Снимок', () => {
        g.frame();
        g.r.domElement.toBlob(b => {
          if (!b) return;
          const a = D('a');
          a.href = URL.createObjectURL(b);
          a.download = 'polny-krug-' + Date.now().toString(36) + '.png';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          g.hint('Снимок сохранён');
        }, 'image/png');
      }, 'main');
    d.append(
      D('p', 'x-text', 'Тяни мышкой или пальцем, колесо приближает'),
      group('Объектив', range(45, 14, 90, 1, v => (ph.f = v), v => v + '°', 'Объектив')),
      shot,
      key('Закрыть', () => photo(0)),
    );
    pb.append(d);
  }
  let dr = null;
  addEventListener('pointerdown', e => {
    if (ph.on && !e.target.closest('.x-shotbar')) dr = [e.clientX, e.clientY, e.button || e.shiftKey];
  });
  addEventListener('pointermove', e => {
    if (!ph.on || !dr) return;
    const dx = e.clientX - dr[0],
      dy = e.clientY - dr[1];
    if (dr[2]) {
      ph.x -= dx * 0.006 * ph.R * 0.3;
      ph.y += dy * 0.006 * ph.R * 0.3;
    } else {
      ph.a -= dx * 0.006;
      ph.e = cl(ph.e + dy * 0.004, -0.08, 1.35);
    }
    dr[0] = e.clientX;
    dr[1] = e.clientY;
  });
  addEventListener('pointerup', () => (dr = null));
  addEventListener(
    'wheel',
    e => {
      if (ph.on) ph.R = cl(ph.R * (1 + Math.sign(e.deltaY) * 0.08), 1.6, 30);
    },
    { passive: true },
  );
  const vv = new T.Vector3();
  ph.cam = () => {
    const P = g.P,
      c = g.cam,
      y = g.y(P),
      ce = Math.cos(ph.e),
      rx = Math.cos(ph.a),
      rz = -Math.sin(ph.a),
      tx = P.x + rx * ph.x,
      tz = P.z + rz * ph.x,
      ty = y + 0.55 + ph.y;
    vv.set(tx + Math.sin(ph.a) * ph.R * ce, ty + Math.sin(ph.e) * ph.R, tz + Math.cos(ph.a) * ph.R * ce);
    vv.y = Math.max(vv.y, g.floor(vv.x, vv.z) + 0.12);
    c.position.copy(vv);
    c.up.set(0, 1, 0);
    c.fov = ph.f;
    c.lookAt(tx, ty, tz);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  };
  return {
    smoke,
    openSets,
    closeSets,
    photo,
    ph,
    over: o => (over = o),
    styleOf: (c, real) => ({
      ...DEF,
      ...KDF[c.id],
      ...(OPT.sty[c.id] || {}),
      ...(!real && over && c === CARS[OPT.car] ? over : {}),
      own: g.neonOwned(c.id),
    }),
    setsOpen: () => !dlg.hidden,
  };
}
