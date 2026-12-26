import * as T from 'three';
import { fx, U, STREET, LOW } from './gfx.js';
import CFG from './carcfg.js';
import { hidden } from './fast.js';
import { Skin, rd } from './skin.js';
import { REAL } from './carreal.js';
import { Bay } from './bay.js';
import { Nitro } from './nitro.js';
import { Cargo } from './cargo.js';
import { NEW, SIZE } from './carnew.js';
import { REAL as PASS, phOf, stOf } from './real.js';
import { LIVFN, LIVGL, livU, livNum, livSet } from './livery.js';
import { LAMPFN, lampU, lampData, lampGlow } from './lamps.js';
const TAU = Math.PI * 2;
// затенение в стыках и щелях запечено в вершинах; накладки чуть ближе к камере, чем кузов; всё, что попало в объём шины, срезается точно
const AOV = 'attribute float _ao;varying float vAo;',
  AOF = 'varying float vAo;',
  WHV = 'uniform mat4 uWh[4];varying vec3 vW0,vW1,vW2,vW3;',
  WHF = 'uniform vec4 uWs;varying vec3 vW0,vW1,vW2,vW3;bool inT(vec3 p,float w,float R){return abs(p.x)<w&&dot(p.yz,p.yz)<R*R;}';
// вид из салона: глаз привыкает к полутьме, поэтому запечённая тень внутри светлее
export const CKP = { value: 0 };
// Одна программа на все детали: срез под шину, насколько деталь ближе к глазу и вид отражения приходят числами.
// Раньше каждое сочетание собиралось отдельно, и первая загрузка ждала полсотни лишних шейдеров
const WH0 = { value: [0, 1, 2, 3].map(() => new T.Matrix4().makeScale(0, 0, 0)) },
  WS0 = { value: new T.Vector4() };
export function carFx(m, o = {}) {
  const [f, key] = m._raw || (m._raw = [m.onBeforeCompile, m.customProgramCacheKey]),
    k = key.call(m);
  m.userData.cut = o.wh ? 1 : 0;
  m.userData.bias = o.bias || 0;
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r);
    s.uniforms.uCk = CKP;
    s.uniforms.uWh = o.wh || WH0;
    s.uniforms.uWs = (o.wh && o.ws) || WS0;
    s.uniforms.uBi = { value: o.bias || 0 };
    if (s.known) return;
    s.vertexShader =
      AOV +
      WHV +
      'uniform float uBi;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vAo=_ao>.001?_ao:1.;
{vec4 wp_=modelMatrix*vec4(transformed,1.);vW0=(uWh[0]*wp_).xyz;vW1=(uWh[1]*wp_).xyz;vW2=(uWh[2]*wp_).xyz;vW3=(uWh[3]*wp_).xyz;}
if(uBi>0.){float L_=length(mvPosition.xyz);vec4 q_=projectionMatrix*vec4(mvPosition.xyz*(1.-uBi*(1.+L_*.06)/L_),1.);gl_Position.z=q_.z/q_.w*gl_Position.w;}`,
      );
    s.fragmentShader =
      'uniform float uCk;' +
      AOF +
      WHF +
      '\n' +
      s.fragmentShader
        .replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif(uWs.x>0.&&(inT(vW0,uWs.x,uWs.z)||inT(vW1,uWs.x,uWs.z)||inT(vW2,uWs.y,uWs.w)||inT(vW3,uWs.y,uWs.w)))discard;',
        )
        .replace(
          '#include <aomap_fragment>',
          '#include <aomap_fragment>\n{float a_=max(mix(1.,vAo,.92),uCk*(.30+.25*vAo));reflectedLight.indirectDiffuse*=a_*(1.+uCk*1.6);reflectedLight.directDiffuse*=mix(1.,a_,.40);reflectedLight.indirectSpecular*=mix(1.,a_,.9);reflectedLight.directSpecular*=smoothstep(.0,.45,a_);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=mix(1.,smoothstep(.05,.8,a_),.92);clearcoatSpecularDirect*=smoothstep(.0,.45,a_);\n#endif\n}',
        );
  };
  m.customProgramCacheKey = () => k + '|ao3';
  return m;
}
const FLUSH = /^(head|brake|gap|gloss|chrome|carbon|accent|signal|trim|paint2|mirror)$/;
// ---------- автопарк
// шесть настоящих машин: колёса, радиусы и габариты сняты с самих моделей (tools/blender/real.py)
Object.assign(CFG, REAL, SIZE);
CFG.S = CFG.C; // полиция ездит на той же машине, что и первая в гараже
const RL = /[CGAWXLS]/;
// Эти машины убраны из игры. Коды и порядок остаются: они записаны в сохранениях и в комнате
const GONE = /[FMRTKDHOP]/;
// сняты владельцем 26.12.2026: из CARS не убирать, номера машин лежат в сохранениях; купившему деньги возвращает main.js
const OUT = ['defender', 'cyber', 'tesla'];
// st: скорость, разгон, поворот, занос, прочность
export const CARS = [
  {
    id: 'C',
    name: 'Corvette Stingray',
    brand: 'Chevrolet',
    kind: 'Спорткар',
    sub: 'Большой мотор спереди, ровная и послушная',
    sp: 'spS',
    rim: 0x14161a,
    cal: 0xc8141a,
    rimR: 0.24,
    col: 0xb8090c,
    st: [88, 84, 62, 58, 50],
    ph: { power: 1.22, aero: 1.3, drag: 0.84, gripK: 1, off: 0.9, turnK: 0.62 },
    col2: 0x0c0d0f,
  },
  {
    id: 'F',
    name: 'Nordal F-26',
    kind: 'Болид',
    sub: 'Режет повороты без заноса, но хрупкий как стекло',
    sp: 'spB',
    rim: 0x1c1e21,
    cal: 0x222222,
    rimR: 0.35,
    col: 0x0b2f86,
    st: [90, 92, 94, 30, 16],
    ph: { power: 1.42, aero: 2, drag: 1.02, gripK: 1.1, off: 0.72, turnK: 0.86, driftK: 0.86, driftA: 0.7, tough: 1.8 },
  },
  {
    id: 'M',
    name: 'Brutt 440',
    kind: 'Маслкар',
    sub: 'Море мощности, в поворот только боком',
    sp: 'spM',
    rim: 0xb9bcc0,
    cal: 0xb00f14,
    rimR: 0.2,
    col: 0xd98d06,
    liv: [1, 0x0c0c0d],
    st: [80, 88, 38, 78, 60],
    ph: { power: 1.26, aero: 0.8, drag: 1.06, gripK: 0.94, off: 0.95, turnK: 0.5, driftK: 1.1, driftA: 1.15, tough: 0.85 },
  },
  {
    id: 'R',
    name: 'Nordal Rally S',
    kind: 'Раллийная',
    sub: 'Цепкая и лёгкая, любит прыжки и дворы',
    sp: 'spA',
    rim: 0xe8e4da,
    cal: 0x1b1d20,
    rimR: 0.4,
    col: 0x1450b8,
    liv: [2, 0xe9e6de],
    st: [62, 72, 70, 74, 58],
    ph: { power: 0.9, aero: 1.15, drag: 1.18, gripK: 1.04, off: 1.4, turnK: 0.68, driftK: 1.12, tough: 0.9 },
  },
  {
    id: 'T',
    name: 'Kodar 4×4',
    kind: 'Внедорожник',
    sub: 'Сносит с дороги почти всё',
    sp: 'spT',
    rim: 0x8d9094,
    cal: 0x222222,
    rimR: 0.35,
    col: 0x3a4a28,
    st: [52, 64, 40, 46, 88],
    ph: { power: 0.8, aero: 0.6, drag: 1.7, gripK: 0.92, off: 1.6, turnK: 0.5, driftK: 0.94, tough: 0.45, ram: 1.8 },
  },
  {
    id: 'K',
    name: 'Lastra 63',
    kind: 'Ретро',
    sub: 'Лёгкая и открытая, скользит как по маслу',
    sp: 'spW',
    rim: 0xd5d8db,
    cal: 0x222222,
    rimR: 0.12,
    col: 0x0a4a2c,
    st: [70, 58, 56, 72, 30],
    ph: { power: 0.8, aero: 0.6, drag: 0.98, gripK: 0.98, off: 1, turnK: 0.6, driftK: 1.1, tough: 1.35, ram: 0.8 },
  },
  {
    id: 'G',
    name: 'McLaren 570S',
    brand: 'McLaren',
    kind: 'Суперкар',
    sub: 'Лёгкий карбон, вцепляется в поворот',
    sp: 'spR',
    rim: 0xb9bcc0,
    cal: 0xe05a10,
    rimR: 0.2,
    col: 0xe04a06,
    st: [86, 86, 76, 50, 48],
    ph: { power: 1.22, aero: 1.6, drag: 0.92, gripK: 1.06, off: 0.85, turnK: 0.72, driftK: 0.98, driftA: 0.9, tough: 1.05 },
    col2: 0x0c0d0f,
  },
  {
    id: 'D',
    name: 'Kaito D-86',
    kind: 'Дрифт-кар',
    sub: 'Пробел и руль: дальше он едет боком сам',
    sp: 'spB',
    rim: 0xd9b04a,
    cal: 0x222222,
    rimR: 0.22,
    col: 0xe9e6dc,
    st: [72, 78, 46, 100, 52],
    ph: { power: 0.98, aero: 0.9, drag: 1.12, gripK: 0.97, off: 0.95, turnK: 0.54, driftK: 1.32, driftA: 1.28, tough: 0.95 },
  },
  {
    id: 'L',
    name: 'Ferrari LaFerrari',
    brand: 'Ferrari',
    kind: 'Гиперкар',
    sub: 'Самая быстрая на круге. Ошибок не прощает',
    sp: 'spV',
    rim: 0x8f9499,
    cal: 0xc8141a,
    rimR: 0.2,
    col: 0xf4b400,
    st: [100, 96, 82, 34, 24],
    ph: { power: 1.55, aero: 2.2, drag: 0.7, gripK: 1.1, off: 0.6, turnK: 0.78, driftK: 0.88, driftA: 0.72, tough: 1.55 },
    col2: 0x0c0d0f,
  },
  {
    id: 'H',
    name: 'Brutt Outlaw',
    kind: 'Хот-род',
    sub: 'Голый мотор и бешеный разгон',
    sp: 'spW',
    rim: 0xd5d8db,
    cal: 0x222222,
    rimR: 0.1,
    col: 0x5a0f7a,
    st: [68, 100, 28, 86, 46],
    ph: { power: 1.62, aero: 0.4, drag: 1.7, gripK: 0.9, off: 0.9, turnK: 0.44, driftK: 1.14, driftA: 1.3, tough: 1.1 },
  },
  {
    id: 'A',
    name: 'Lamborghini Countach',
    brand: 'Lamborghini',
    kind: 'Суперкар',
    sub: 'Клин на двенадцать цилиндров. Орёт на весь город',
    sp: 'spP',
    rim: 0x1b1d21,
    cal: 0xd01218,
    rimR: 0.22,
    col: 0xe4e4e0,
    st: [92, 90, 72, 60, 44],
    ph: { power: 1.36, aero: 1.5, drag: 0.86, gripK: 1.05, off: 0.8, turnK: 0.7, driftK: 1.06, driftA: 1.05, tough: 1.1 },
    col2: 0x0c0d0f,
  },
  {
    id: 'W',
    name: 'Bugatti Veyron',
    brand: 'Bugatti',
    kind: 'Гиперкар',
    sub: 'Полторы тысячи сил в костюме и галстуке',
    sp: 'spQ',
    rim: 0xc9ccd0,
    cal: 0x1450b8,
    rimR: 0.12,
    col: 0x0d2f7a,
    st: [97, 94, 58, 50, 66],
    ph: { power: 1.62, aero: 1.2, drag: 0.8, gripK: 1.02, off: 0.85, turnK: 0.6, driftK: 0.98, tough: 0.8, ram: 1.3 },
    col2: 0x08090b,
  },
  {
    id: 'X',
    name: 'Koenigsegg Regera',
    brand: 'Koenigsegg',
    kind: 'Гиперкар',
    sub: 'Одна передача и полторы тысячи сил на прямой',
    sp: 'spU',
    rim: 0x17191c,
    cal: 0xc4161c,
    rimR: 0.25,
    col: 0xb9c0c6,
    st: [100, 90, 50, 46, 36],
    ph: { power: 1.58, aero: 1.0, drag: 0.58, gripK: 1.0, off: 0.7, turnK: 0.58, driftK: 0.96, tough: 1.25 },
    col2: 0x0c0d0f,
  },
  {
    id: 'O',
    name: 'Brutt Regent 59',
    kind: 'Классика',
    sub: 'Плавники, хром и мягкий ход',
    sp: 'spW',
    rim: 0xe2e4e6,
    cal: 0x222222,
    rimR: 0.08,
    col: 0x8c1420,
    st: [60, 50, 34, 82, 72],
    ph: { power: 0.86, aero: 0.5, drag: 1.1, gripK: 0.92, off: 1, turnK: 0.48, driftK: 1.16, driftA: 1.2, tough: 0.6, ram: 1.4 },
  },
  {
    id: 'P',
    name: 'Kodar 5000',
    kind: 'Гоночный тягач',
    sub: 'Пять тонн. Соперники разлетаются сами',
    sp: 'spT',
    rim: 0xc9ccd0,
    cal: 0x222222,
    rimR: 0.2,
    col: 0xc4161c,
    st: [44, 48, 30, 42, 100],
    ph: { power: 0.62, aero: 0.4, drag: 2.1, gripK: 0.9, off: 1.1, turnK: 0.45, driftK: 0.92, tough: 0.28, ram: 3.2 },
  },
];
for (const c of CARS) c.off = GONE.test(c.id);
// машины из архива владельца (tools/blender/blink.json): ext значит «своим файлом», грузит их cargo.js. Новые только в конец: номер машины лежит в сохранениях
for (const c of NEW) CARS.push({ ...c, off: OUT.includes(c.id), ext: 1, sp: 'own', rimR: SIZE[c.id].rimR ?? 0.25, rim: c.rim ?? SIZE[c.id].rimx, cal: c.cal ?? SIZE[c.id].calx, col: c.col ?? SIZE[c.id].colx, col2: c.col2 ?? 0x0c0d0f });
// езда и полоски гаража считаются из паспорта машины (real.js)
for (const c of CARS)
  if (PASS[c.id]) {
    c.rl = PASS[c.id];
    c.ph = phOf(c.id, c.ph);
    c.st = stOf(c.id, c.ph);
  }
export const LIVE = CARS.filter(c => !c.off);
// соседняя машина в гараже
export const nextCar = (i, d) => {
  do i = (i + d + CARS.length) % CARS.length;
  while (CARS[i].off);
  return i;
};
// полицейский седан: в гараже его нет, ездит только погоня
export const KINDS = [
  ...CARS,
  { id: 'S', name: 'Патруль', kind: 'Полиция', sp: 'spS', rim: 0x17191c, cal: 0x222222, rimR: 0.4, col: 0xe6e6e8, col2: 0x0c0d0f, st: [], ph: {} },
];
for (const [k, r] of [
  ['M', 0.375],
  ['R', 0.362],
  ['D', 0.352],
  ['O', 0.376],
  ['K', 0.344],
])
  CFG[k].R = r; // колёса заполняют арки
for (const c of KINDS) c.g = CFG[c.id];
// ---------- наклейки: левый борт, правый борт и вид сверху на одном листе
const FNT = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
const RNUM = { C: [-0.12, 0.63, 128], G: [0.16, 0.4, 104], L: [0.42, 0.56, 104], A: [0.42, 0.42, 112], W: [0.2, 0.62, 128], X: [0.36, 0.63, 112], p1gtr: [-0.93, 0.68, 68] },
  // у машин с чёрной или стеклянной крышей номер лежит на капоте, у Mustang сбоку от чёрной полосы
  RTOP = { C: [0, -0.42, 104], G: [0, -0.22, 104], L: [0.36, 1.63, 58], A: [0, 1.74, 92], W: [0, -0.1, 104], X: [0, 0.18, 96], m4: [0, 1.7, 76], m6: [0, 1.55, 88], rs5: [0, 1.6, 88], chal70: [0, 1.6, 96], rwb: [0, 1.45, 84], stang: [0.5, 1.35, 56], z300: [0, 1.5, 88], a45: [0, 1.5, 84], amggt: [0, 1.35, 92], etron: [0, 1.7, 84], afsona: [0, 1.5, 76], agera: [0, 1.55, 76], charger: [0, 1.62, 72] };
function decal(id, num, ink, k = 1, ac = '#ff2a1f', G = {}, inkT = ink) {
  const c = document.createElement('canvas');
  c.width = 2048 * k;
  c.height = 1024 * k;
  const x = c.getContext('2d');
  x.scale(k, k);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const PX = 320,
    not = c => (c == '#0c0d0f' ? '#f2f0ea' : '#0c0d0f'),
    inv = not(ink);
  // у цифр обводка другого тона: номер читается на любой краске и поверх любого рисунка
  const rim = (t, X, Y, h, w, c = ink) => {
    if (t !== num || id == 'S') return;
    x.strokeStyle = not(c);
    x.lineWidth = h * 0.1;
    x.lineJoin = 'round';
    x.strokeText(t, X, Y, w);
  };
  const T_ = (t, X, Y, h, col = ink, st = 'italic 900', w) => {
    if (id != 'S' && (num === '' || t !== num)) return;
    x.fillStyle = col;
    x.font = st + ' ' + h + 'px ' + FNT;
    rim(t, X, Y, h, w);
    x.fillText(t, X, Y, w);
  };
  for (const sd of [1, -1]) {
    const row = sd > 0 ? 0 : 400,
      X = z => 800 - sd * z * PX,
      Y = y => row + 400 - y * PX;
    x.save();
    x.beginPath();
    x.rect(0, row, 1600, 400);
    x.clip();
    const rect = (z0, z1, y0, y1, col) => {
        x.fillStyle = col;
        x.fillRect(Math.min(X(z0), X(z1)), Y(y1), Math.abs(z1 - z0) * PX, (y1 - y0) * PX);
      },
      disc = (z, y, r, col) => {
        x.fillStyle = col;
        x.beginPath();
        x.arc(X(z), Y(y), r * PX, 0, 7);
        x.fill();
      };
    // гоночный номер на двери: место подобрано под каждый настоящий кузов [вдоль, высота, размер]
    const RN = RNUM[id] || G.rn;
    if (RN && num) {
      T_(num, X(RN[0]), Y(RN[1]), RN[2]);
    } else if (id == 'C') {
      T_(num, X(0.03), Y(0.64), 80);
      T_('SEVERNA', X(0.62), Y(0.6), 30, ink, 'italic 800');
    }
    if (id == 'M' && num) {
      disc(-0.05, 0.62, 0.215, ink);
      T_(num, X(-0.05), Y(0.615), 112, inv);
      T_('BRUTT 440', X(-1.62), Y(0.86), 46, ink);
      T_('НОРДАЛ  ТРАКТ 95', X(-0.02), Y(0.31), 32, ink, 'italic 800');
    }
    if (id == 'R' && num) {
      rect(0.36, -0.44, 0.44, 0.81, ink);
      x.strokeStyle = ac;
      x.lineWidth = 6;
      x.strokeRect(Math.min(X(0.36), X(-0.44)) + 7, Y(0.81) + 7, 0.8 * PX - 14, 0.37 * PX - 14);
      T_(num, X(-0.04), Y(0.625), 108, inv);
      T_('Вольтега', X(1.22), Y(0.86), 32, ink, '700');
      T_('SEVERNA', X(-1.32), Y(0.82), 40, ink, 'italic 800');
      T_('АПЕКС', X(-0.65), Y(0.34), 40, ink, '800');
      T_('НОРДАЛ', X(0.55), Y(0.34), 38, ink, 'italic 800');
    }
    if (id == 'T' && num) {
      T_('KODAR', X(-0.42), Y(0.98), 52, ink);
      T_(num, X(0.5), Y(0.96), 110, ink);
      x.globalAlpha = 0.55;
      for (let q = 0; q < 5; q++) {
        x.strokeStyle = ink;
        x.lineWidth = 3;
        x.beginPath();
        for (let a = 0; a <= 30; a++) {
          const z = -2 + a * 0.09,
            y = 0.7 + q * 0.018 + 0.03 * Math.sin(a * 0.6 + q);
          a ? x.lineTo(X(z), Y(y)) : x.moveTo(X(z), Y(y));
        }
        x.stroke();
      }
      x.globalAlpha = 1;
    }
    if (id == 'F') {
      T_('SEVERNA', X(-0.35), Y(0.42), 60, ink, 'italic 800');
      T_('Вольтега', X(0.98), Y(0.44), 40, ink, '700');
      T_(num, X(-1.05), Y(0.72), 92, ink);
    }
    if (id == 'K') {
      T_(num, X(-0.02), Y(0.555), 86, '#0c0d0f');
      T_('LASTRA', X(1.02), Y(0.62), 30, ink, 'italic 800');
    }
    {
      const q = {
        G: [0.03, 0.64, 80, 'SEVERNA', 0.62, 0.6, 30],
        D: [-0.02, 0.62, 104, 'SEVERNA', -0.02, 0.34, 40],
        L: [0.03, 0.64, 80, 'Вольтега', 0.62, 0.6, 30],
        H: [-0.16, 0.8, 70, '', 0, 0, 0],
        P: [1.62, 1.12, 120, 'ТРАКТ 95', 0, 0, 0],
        A: [0, 0, 0, 'TAVRANO', 0.4, 0.62, 38],
        W: [0, 0, 0, 'MORVANE', 0.4, 0.66, 32],
        X: [0.03, 0.64, 80, 'HALDOR', 0.62, 0.6, 30],
        O: [0, 0, 0, '', 0, 0, 0],
      }[id];
      if (q && !RN) {
        if (q[2]) T_(num, X(q[0]), Y(q[1]), q[2]);
        if (q[6]) T_(q[3], X(q[4]), Y(q[5]), q[6], ink, 'italic 800');
      }
    }
    if (id == 'S') {
      rect(0.92, -1.14, 0.46, 0.7, '#123f9e');
      T_('ПОЛИЦИЯ', X(-0.1), Y(0.575), 64, '#fff', '800');
      T_('02', X(-1.55), Y(0.62), 46, '#123f9e');
      rect(2.2, -2.3, 0.4, 0.425, '#123f9e');
    }
    x.restore();
  }
  // сверху: читается с камеры за машиной
  const X = v => 1820 - v * 200,
    Y = z => 500 - z * 200;
  const top = (t, xx, z, h, col = inkT) => {
    if (id != 'S' && (num === '' || t !== num)) return;
    x.fillStyle = col;
    x.font = 'italic 900 ' + h + 'px ' + FNT;
    rim(t, X(xx), Y(z), h, 380, col);
    x.fillText(t, X(xx), Y(z), 380);
  };
  // на крыше, чтобы номер было видно камере за машиной; у LaFerrari крыша чёрная, поэтому на крышке мотора
  const RT = RTOP[id] || G.rt;
  if (RT && num) top(num, ...RT);
  if (id == 'M') {
    top('BRUTT', 0, -1.98, 48);
  }
  if (id == 'R') {
    top(num, 0, -0.62, 130);
    top('SEVERNA', 0, 1.02, 44);
  }
  if (id == 'T') {
    top(num, 0, -0.35, 120);
  }
  if (id == 'F') {
    top(num, 0, 1.72, 56);
    top('S', 0, 0.95, 30);
  }
  if (id == 'S') {
    top('02', 0, -0.45, 150, '#123f9e');
    x.fillStyle = '#123f9e';
    x.fillRect(X(0.8), Y(2.2), 320, 16);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  t.premultiplyAlpha = false;
  return t;
}
const DEC = `{vec3 nb=normalize(vNb);float sg=vB.x>0.?1.:-1.;vec2 us=vec2((800.-sg*vB.z*320.)/2048.,1.-((sg>0.?400.:800.)-vB.y*320.)/1024.),ut=vec2((1820.-vB.x*200.)/2048.,1.-(500.-vB.z*200.)/1024.);vec4 ds=texture2D(tD,us),dt=texture2D(tD,ut);float ks=smoothstep(.5,.66,abs(nb.x))*step(vB.y,1.245)*step(abs(vB.z),2.48),kt=smoothstep(.55,.72,nb.y)*step(abs(vB.x),.98)*step(abs(vB.z),2.48)*(1.-ks);diffuseColor.rgb=mix(diffuseColor.rgb,ds.rgb,ds.a*ks);diffuseColor.rgb=mix(diffuseColor.rgb,dt.rgb,dt.a*kt);}`;
const DV = [
  ['#include <common>', '#include <common>\nvarying vec3 vB;varying vec3 vNb;'],
  [
    '#include <project_vertex>',
    '#include <project_vertex>\nvB=(uB*modelMatrix*vec4(transformed,1.)).xyz;vNb=mat3(uB)*mat3(modelMatrix)*objectNormal;',
  ],
];
let shared;
function mats(A) {
  if (shared) return shared;
  const S = (o, k = { dyn: 1 }) => carFx(fx(new T.MeshPhysicalMaterial(o), k));
  const dash = document.createElement('canvas');
  dash.width = 512;
  dash.height = 256;
  const dt = new T.CanvasTexture(dash);
  dt.flipY = false;
  dt.colorSpace = T.SRGBColorSpace;
  const carbon = fx(
    new T.MeshPhysicalMaterial({ color: 0x131416, roughness: 0.42, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, side: 2 }),
    {
      dyn: 1,
      key: 'carbon',
      v: [
        ['#include <common>', '#include <common>\nvarying vec3 vO;'],
        [
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvO=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));',
        ],
      ],
      f: [
        ['#include <common>', '#include <common>\nvarying vec3 vO;'],
        [
          '#include <color_fragment>',
          '{vec2 p=vec2(vO.x+vO.y*.7,vO.z+vO.y*.7)*110.;vec2 c=floor(p);float t=mod(c.x+floor(c.y*.5)*2.+mod(c.y,2.),4.)<2.?1.:0.;float fd=length(vViewPosition);diffuseColor.rgb*=mix(1.,.55+.9*t,1.-smoothstep(3.,9.,fd));}',
        ],
      ],
    },
  );
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  {
    const x = c.getContext('2d');
    x.translate(512, 512);
    x.fillStyle = 'rgba(232,229,220,.92)';
    x.font = '800 78px "Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (const [k, t] of [
      [0, 'SEVERNA'],
      [Math.PI, 'GT SLICK'],
    ]) {
      [...t].forEach((ch, i) => {
        x.save();
        x.rotate(k + (i - (t.length - 1) / 2) * 0.115);
        x.translate(0, -447);
        x.fillText(ch, 0, 0);
        x.restore();
      });
    }
    x.strokeStyle = 'rgba(200,18,24,.9)';
    x.lineWidth = 9;
    for (const k of [0, Math.PI]) {
      x.beginPath();
      x.arc(0, 0, 447, k - 0.42, k + 0.42);
      x.stroke();
    }
  }
  const lt = new T.CanvasTexture(c);
  lt.colorSpace = T.SRGBColorSpace;
  lt.anisotropy = 8;
  const b = document.createElement('canvas');
  b.width = b.height = 256;
  {
    const x = b.getContext('2d');
    const g = x.createRadialGradient(128, 128, 8, 128, 128, 127);
    for (const [p, a] of [
      [0, 0.95],
      [0.28, 0.9],
      [0.36, 0.62],
      [0.62, 0.46],
      [0.86, 0.52],
      [0.95, 0.85],
      [1, 0.9],
    ])
      g.addColorStop(p, `rgba(255,255,255,${a})`);
    x.fillStyle = g;
    x.beginPath();
    x.arc(128, 128, 127, 0, 7);
    x.fill();
  }
  return (shared = {
    dash,
    dt,
    carbon,
    bt: new T.CanvasTexture(b),
    glass: glassMat(S),
    trim: S({ color: 0x222426, roughness: 0.55, metalness: 0.15 }),
    trimv: S({ roughness: 0.55, metalness: 0.15, vertexColors: true }),
    glossv: S({ roughness: 0.14, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, vertexColors: true }),
    chromev: S({ roughness: 0.1, metalness: 1, vertexColors: true }),
    metalv: S({ roughness: 0.34, metalness: 1, vertexColors: true }),
    accentv: S({ color: 0x4a2a26, roughness: 0.72, metalness: 0, vertexColors: true }),
    accent: S({ color: 0x3a1713, roughness: 0.7 }),
    gap: S({ color: 0x020202, roughness: 0.85 }, { dyn: 0 }),
    inner: S({ color: 0x08090a, roughness: 0.9 }, { dyn: 0 }),
    gloss: S({ color: 0x050607, roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02 }),
    mirror: S({ color: 0xffffff, roughness: 0.02, metalness: 1 }),
    chrome: S({ color: 0xa9abae, roughness: 0.1, metalness: 1 }),
    pipe: S({ color: 0x9c8672, roughness: 0.24, metalness: 1 }),
    paint2: S({ color: 0xe4e1d8, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }),
    p2c: S({ color: 0x0b0c0d, metalness: 0.35, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.08 }),
    disc: S({ color: 0x86888b, roughness: 0.3, metalness: 1 }),
    nut: S({ color: 0xb3161b, roughness: 0.3, metalness: 0.9 }),
    rim2: S({ color: 0x15171a, roughness: 0.35, metalness: 0.7 }),
    tyre: S({ color: 0x111112, roughness: 0.82, metalness: 0 }, { dyn: 0 }),
    letter: fx(
      new T.MeshStandardMaterial({
        map: lt,
        transparent: true,
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      { key: 'std' },
    ),
    dashm: fx(new T.MeshStandardMaterial({ color: 0x020202, emissive: 0xffffff, emissiveMap: dt, emissiveIntensity: 1.6, roughness: 0.4 })),
    glove: S({ color: 0x0d0d0e, roughness: 0.7 }, { dyn: 0 }),
    belt: S({ color: 0x0c0c0d, roughness: 0.8 }, { dyn: 0 }),
    carbonx: S({ color: 0x0e0f10, roughness: 0.4 }),
    visor: S({ color: 0x050505, roughness: 0.03, metalness: 0.9 }),
    // прозрачные колпаки фар и красные стёкла фонарей: под ними настоящая оптика
    lens: S({ color: 0xffffff, roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.13, depthWrite: false }),
    lensr: S({ color: 0x5c0507, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.46, depthWrite: false }),
    lenso: S({ color: 0xa04400, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.5, depthWrite: false }),
    signal: S({ color: 0x7a2a04, emissive: 0xff5a00, emissiveIntensity: 0.03, roughness: 0.18 }),
  });
}
// развернуть сжатую геометрию в координаты кузова
const flatC = new WeakMap(), // ключ сама сетка: выгрузили машину, ушла и заготовка
  DW = { hit: new Uint8Array(0), acc: new Float32Array(0) };
function flat(m) {
  const g0 = m.geometry;
  if (flatC.has(g0)) return flatC.get(g0);
  const a = g0.attributes.position,
    b = g0.attributes.normal,
    // берём только точки этой детали, в том же порядке, что и общая сетка (skin.js): буфер в файле общий на весь кузов, и удар считал его целиком
    ix = g0.index.array,
    L = g0.index.count,
    mp = new Int32Array(a.count).fill(-1),
    src = new Uint32Array(Math.min(a.count, L)),
    I = new Uint32Array(L);
  let n = 0;
  for (let i = 0; i < L; i++) {
    const q = ix[i];
    if (mp[q] < 0) {
      src[n] = q;
      mp[q] = n++;
    }
    I[i] = mp[q];
  }
  const g = new T.BufferGeometry(),
    P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    v = new T.Vector3();
  m.updateMatrix();
  const q = m.quaternion,
    raw = t => (t.isInterleavedBufferAttribute ? [t.data.array, t.data.stride, t.offset] : [t.array, t.itemSize, 0]),
    div = t => (!t.normalized ? 1 : t.array instanceof Int16Array ? 1 / 32767 : t.array instanceof Int8Array ? 1 / 127 : 0);
  if (!q.x && !q.y && !q.z && div(a) && div(b)) {
    // детали лежат без поворота: считаем прямо по числам, в десятки раз быстрее
    const [A, sa, oa] = raw(a),
      [B, sb, ob] = raw(b),
      ka = div(a),
      kb = div(b),
      { x: tx, y: ty, z: tz } = m.position,
      kx = m.scale.x * ka,
      ky = m.scale.y * ka,
      kz = m.scale.z * ka;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const p = src[i] * sa + oa,
        r = src[i] * sb + ob;
      P[j] = A[p] * kx + tx;
      P[j + 1] = A[p + 1] * ky + ty;
      P[j + 2] = A[p + 2] * kz + tz;
      N[j] = B[r] * kb;
      N[j + 1] = B[r + 1] * kb;
      N[j + 2] = B[r + 2] * kb;
    }
  } else
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(a, src[i]).applyMatrix4(m.matrix);
      v.toArray(P, i * 3);
      v.fromBufferAttribute(b, src[i]).applyQuaternion(m.quaternion).normalize();
      v.toArray(N, i * 3);
    }
  for (const q in g0.attributes)
    if (q != 'position' && q != 'normal') {
      const t = g0.attributes[q],
        [A, st, o] = raw(t),
        z = t.itemSize,
        D = new A.constructor(n * z);
      for (let i = 0; i < n; i++) for (let c = 0; c < z; c++) D[i * z + c] = A[src[i] * st + o + c];
      g.setAttribute(q, new T.BufferAttribute(D, z, t.normalized));
    }
  g.setAttribute('position', new T.BufferAttribute(P, 3));
  g.setAttribute('normal', new T.BufferAttribute(N, 3));
  g.setIndex(new T.BufferAttribute(n > 65535 ? I : Uint16Array.from(I), 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  flatC.set(g0, g);
  return g;
}
// форма гиперкара: те же формулы, по которым вымерены его детали
const ss = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
function shape(x, y, z, o) {
  const t = ss(0.72, 0.86, y);
  let X = x * (1 - 0.17 * t * ss(-0.1, -1.5, z));
  X =
    X *
    (1 + 0.045 * Math.exp(-(((z + 1.45) / 0.55) ** 2)) * ss(0.35, 0.6, y) * (1 - t)) *
    (1 - 0.055 * Math.exp(-(((z + 0.15) / 0.62) ** 2)) * (1 - ss(0.62, 0.8, y)) * ss(0.12, 0.3, y));
  let Y = y > 0.78 ? 0.78 + (y - 0.78) * 0.8 : y;
  Y -= Math.max(0, y - 0.28) * 0.17 * ss(1.35, 2.4, z);
  o[0] = X;
  o[1] = Y;
  o[2] = z - 0.34 * ss(1.8, 2.12, -z) + 0.17 * ss(1.95, 2.42, z) * (1 - 0.25 * Math.abs(x));
  return o;
}
const strC = new Map();
function stretch(m) {
  const k = m.userData.k;
  let g = strC.get(k);
  if (!g) {
    const f = flat(m);
    g = new T.BufferGeometry();
    const P = f.attributes.position.array.slice(),
      N = f.attributes.normal.array.slice(),
      a = [],
      b = [],
      c = [],
      d = [],
      e = 2e-3;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i],
        y = P[i + 1],
        z = P[i + 2];
      shape(x, y, z, a);
      shape(x + e, y, z, b);
      shape(x, y + e, z, c);
      shape(x, y, z + e, d);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const nx = N[i],
        ny = N[i + 1],
        nz = N[i + 2];
      const X = (v[1] * w[2] - v[2] * w[1]) * nx + (w[1] * u[2] - w[2] * u[1]) * ny + (u[1] * v[2] - u[2] * v[1]) * nz,
        Y = (v[2] * w[0] - v[0] * w[2]) * nx + (w[2] * u[0] - w[0] * u[2]) * ny + (u[2] * v[0] - u[0] * v[2]) * nz,
        Z = (v[0] * w[1] - v[1] * w[0]) * nx + (w[0] * u[1] - w[1] * u[0]) * ny + (u[0] * v[1] - u[1] * v[0]) * nz,
        l = Math.hypot(X, Y, Z) || 1;
      P[i] = a[0];
      P[i + 1] = a[1];
      P[i + 2] = a[2];
      N[i] = X / l;
      N[i + 1] = Y / l;
      N[i + 2] = Z / l;
    }
    for (const q in f.attributes) if (q != 'position' && q != 'normal') g.setAttribute(q, f.attributes[q]);
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
    g.setIndex(f.index);
    strC.set(k, g);
  }
  m.geometry = g;
  m.userData.flat = g;
  m.position.set(0, 0, 0);
  m.quaternion.identity();
  m.scale.set(1, 1, 1);
}
const UPV = new T.Vector3(0, 1, 0),
  ST = [0, 0.551, 1.233],
  AXC = new T.Vector3(0, 0.369, -0.929).normalize(),
  AXN = new T.Vector3(0, 0.34, -0.94).normalize();
const PHP = { b: 0.62, u: 0.62, h: 0.8, t: 0.84, l: 0.9, r: 0.9, m: 0.26, n: 0.26, w: 0.66 };
const FLP = new T.Vector3(0, 1.1, -2.16);
const PY = {};
// стекло: тонировка пропускает свет, а отражения ложатся поверх в полную силу; по краю чёрная кромка с точками, сверху солнечная полоса
function glassMat(S) {
  const m = S(
    {
      color: 0x05090b,
      roughness: 0.018,
      metalness: 0,
      transparent: true,
      opacity: 0.4,
      specularIntensity: 1,
      ior: 1.9,
      depthWrite: false,
      side: T.FrontSide,
    },
    {
      dyn: 1,
      key: 'glassD4',
      u: { uWet: U.cw, uCr: { value: new T.Vector4() }, uTe: { value: 1 }, uT: U.time, uRdP: U.rdP, uRdT: U.rdT, uNight: U.night },
      vp: 'attribute float aD,aE;varying float vD,vE;varying vec3 vG,vGn;',
      v: [['#include <begin_vertex>', '#include <begin_vertex>\nvD=aD;vE=aE;vG=position;vGn=objectNormal;']],
      fp:
        STREET +
        `varying float vD,vE;varying vec3 vG,vGn;uniform float uWet,uT,uTe;uniform vec4 uCr;float gFr=0.,gCk=0.;vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
   float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+vec2(1,1)).x,f.x),f.y);}`,
      f: [
        [
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
   {// настоящее стекло чуть волнистое, поэтому отражение живое; в дождь на нём капли
    vec2 q=abs(vGn.x)>.62?vG.zy:vG.xz+vec2(0.,vG.y);vec3 dn=vec3(n2(q*3.1)-.5,0.,n2(q*3.1+7.)-.5)*.022;
    float pq=max(fwidth(q.x),fwidth(q.y));if(uWet>.02){for(int k=0;k<2;k++){float f=k==0?24.:44.,vs=1.-smoothstep(.12,.36,pq*f);if(vs<=0.)continue;vec2 p=q*f;p.y+=k==0?0.:uT*.35;vec2 c=floor(p),r=h2(c+float(k)*17.);vec2 d=fract(p)-.5-(r-.5)*.5;float R=(.16+.2*r.y)*step(.42,fract(r.x*7.3)),l=length(d);if(l<R){float z=sqrt(max(0.,1.-l*l/(R*R)));dn+=vec3(d.x,0.,d.y)/R*(1.-z*.4)*.75*uWet*vs;}}
     {float x=q.x*17.,i=floor(x),vs=1.-smoothstep(.10,.32,pq*17.);vec2 h=h2(vec2(i,5.));if(h.x>.4&&vs>0.){float y=q.y*2.6+uT*(.2+.9*h.y)+h.x*17.,g=fract(y),e=x-i-.5-sin(q.y*15.+h.y*30.)*.16;if(length(vec2(e,(g-.14)*8.))<.2)dn+=vec3(e*4.,0.,(g-.14)*8.)*vs*uWet*.8;else if(g>.14&&abs(e)<.08*(1.-g))dn+=vec3(e*7.,0.,0.)*vs*uWet*.7;}}}
    if(gCk>0.)dn+=(vec3(h2(vec2(gCk,3.)),h2(vec2(gCk,7.)).x).xzy-.5)*.16*uCr.x; // треснувшие куски стоят чуть вразнобой
    normal=normalize(normal+mat3(viewMatrix)*dn);}`,
        ],
        [
          '#include <color_fragment>',
          `{float w=vGn.z*step(0.,vG.z+.35);float strip=smoothstep(.055,.20,vE)*0.;float up=smoothstep(.30,.75,vGn.y);
     float tint=mix(.80,.56,smoothstep(.15,.55,w));/* тонировка из мастерской: opacity .36 заводское, .96 глухое */diffuseColor.a=mix(tint,.992,clamp((opacity-.40)/.56,0.,1.));
     float hs=0.;if(uCr.x>.01){// трещины от двух мест удара: лучи и кольца, с ростом урона сетка расползается; w: стекло вылетело, по краю остаются зубья
      vec2 q=abs(vGn.x)>.62?vG.zy+vec2(3.,0.):vec2(vG.x,vG.z+vG.y*.6);float pw=max(fwidth(q.x),fwidth(q.y));for(int k=0;k<2;k++){vec2 h=h2(uCr.yz+float(k)*3.7+floor(q.y*.62)*1.3),o=vec2((h.x-.5)*1.1,floor(q.y*.62)/.62+.4+h.y*.8),d=q-o;float L=length(d),R=uCr.x*(k==0?1.7:.9*step(.45,uCr.x));if(L>R)continue;float a=atan(d.y,d.x)*2.4+h.x*9.,i=floor(a),f=a-i,rr=pow(L,.6)*5.+h2(vec2(i,k)).x*.8;float w=max(pw*.9,.0022),e=1.-smoothstep(w*.5,w*1.6,min(abs(f-.5-.12*sin(L*9.+i*3.))*L*.42,abs(fract(rr)-.5)*L*.22+.0015));e*=smoothstep(R,R*.55,L);gCk=1.+i+floor(rr)*13.+float(k)*50.;hs=max(hs,e);diffuseColor.a=mix(diffuseColor.a,.90,e*.85);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.56,.58),e*.9);diffuseColor.a+=.10*smoothstep(R,0.,L)*uCr.x;}
      if(uCr.w>.5&&(vE<=0.||.30-vE>.035+.10*h2(floor(q*13.)+uCr.yz).x))discard;}
     float ed=.30-vE;if(vE>.0){float aw=max(fwidth(ed),.0006);float band=1.-smoothstep(-aw,aw,ed-mix(.013,.024,smoothstep(.12,.3,vGn.z)));vec2 q=(abs(vGn.x)>.62?vG.zy:vec2(vG.x,vG.z+vG.y*.6))*92.;float R=.46*smoothstep(.055,.026,ed)*smoothstep(.12,.3,vGn.z);float dt=1.-smoothstep(R-.12-aw*60.,R+.04+aw*60.,length(fract(q)-.5));dt=mix(dt,smoothstep(.055,.026,ed)*.5*smoothstep(.12,.3,vGn.z),smoothstep(.004,.012,aw));gFr=max(band,dt*step(ed,.062));
       diffuseColor.a=mix(diffuseColor.a,.985,gFr);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006),gFr);diffuseColor.rgb+=uTe*vec3(.01,.05,.035)*(1.-smoothstep(.0,.05,abs(ed-.07)))*(1.-gFr);}}
    if(vD>.02){float e=0.;for(int k=0;k<2;k++){vec2 p=vG.xz*(k==0?6.5:17.)+vG.y*(k==0?3.5:9.);vec2 g=floor(p);float a=9.,b=9.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 c=g+vec2(i,j);float d=distance(p,c+h2(c));if(d<a){b=a;a=d;}else if(d<b)b=d;}float w=max(fwidth(b-a),.012);e=max(e,(1.-smoothstep(w,w*2.2,b-a))*(k==0?.75:.5*smoothstep(.25,.6,vD)));}e*=smoothstep(.02,.2,vD);diffuseColor=mix(diffuseColor,vec4(.55,.60,.62,.9),e);diffuseColor.a=min(.95,diffuseColor.a+vD*.18);}`,
        ],
        [
          '#include <opaque_fragment>',
          `{vec3 sp=totalSpecular*(1.-gFr*.72);if(uNight>.05){vec3 vd=normalize(vViewPosition),rv=reflect(-vd,normal);vec3 wr=(vec4(rv,0.)*viewMatrix).xyz,wp=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;sp+=street(wp,wr,.02)*(.045+.80*pow(1.-clamp(dot(normal,vd),0.,1.),4.))*(1.-gFr*.6);}float F=dot(sp,vec3(.3,.6,.1));outgoingLight=totalDiffuse*diffuseColor.a+sp*1.25+totalEmissiveRadiance;diffuseColor.a=min(.99,diffuseColor.a+(1.-diffuseColor.a)*clamp(F*.35,0.,.5));}
    #include <opaque_fragment>`,
        ],
      ],
    },
  );
  m.blending = T.CustomBlending;
  m.blendSrc = T.OneFactor;
  m.blendDst = T.OneMinusSrcAlphaFactor;
  return m;
}
// таблица «большое число → место»: у встроенной Map такие ключи втрое дольше, а сварка точек идёт сотнями тысяч
export class Hash {
  constructor(n) {
    let z = 64;
    while (z < n * 2) z *= 2;
    this.m = z - 1;
    this.K = new Float64Array(z).fill(-1);
    this.V = new Int32Array(z).fill(-9);
  }
  at(k) {
    const K = this.K,
      m = this.m;
    let i = Math.imul((k % 4294967296) ^ Math.imul((k / 4294967296) | 0, 0x9e3779b1), 0x85ebca6b);
    i = (i ^ (i >>> 15)) & m;
    while (K[i] !== k) {
      if (K[i] < 0) {
        K[i] = k;
        break;
      }
      i = (i + 1) & m;
    }
    return i;
  }
  // кто пришёл с этим ключом первым
  first(k, v) {
    const i = this.at(k);
    return this.V[i] === -9 ? (this.V[i] = v) : this.V[i];
  }
}
// расстояние до края стекла в каждой вершине: по нему рисуется кромка
function glassEdge(g) {
  if (g.attributes.aE) return;
  if (g.attributes.position.count < 300) {
    g.setAttribute('aE', new T.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    return;
  }
  const p = g.attributes.position,
    n = p.count,
    I = p.isInterleavedBufferAttribute,
    A = I ? p.data.array : p.array,
    st = I ? p.data.stride : p.itemSize,
    of = I ? p.offset : 0,
    k0 = !p.normalized ? 1 : A instanceof Int16Array ? 1 / 32767 : A instanceof Int8Array ? 1 / 127 : A instanceof Uint16Array ? 1 / 65535 : 1 / 255,
    ix = g.index?.array || Uint32Array.from({ length: n }, (_, i) => i),
    W = new Hash(ix.length),
    id = new Int32Array(n).fill(-1),
    P = new Float32Array(n * 3),
    L = [];
  // только точки, которые входят в эту деталь: у крупных кусков буфер общий на весь кузов
  for (let t = 0; t < ix.length; t++) {
    const i = ix[t];
    if (id[i] >= 0) continue;
    const q = i * st + of,
      x = (P[i * 3] = A[q] * k0),
      y = (P[i * 3 + 1] = A[q + 1] * k0),
      z = (P[i * 3 + 2] = A[q + 2] * k0),
      k = ((Math.round(x * 2e3) + 65536) * 131072 + Math.round(y * 2e3) + 65536) * 131072 + Math.round(z * 2e3) + 65536;
    id[i] = W.first(k, i);
    L.push(i);
  }
  // ребро края: у него один треугольник или два под заметным углом
  const E = new Hash(ix.length),
    N = new Float32Array(ix.length),
    S = [];
  for (let t = 0; t < ix.length; t += 3) {
    const a = id[ix[t]],
      b = id[ix[t + 1]],
      c = id[ix[t + 2]];
    if (a == b || b == c || a == c) continue;
    const x = P[a * 3],
      y = P[a * 3 + 1],
      z = P[a * 3 + 2],
      ux = P[b * 3] - x,
      uy = P[b * 3 + 1] - y,
      uz = P[b * 3 + 2] - z,
      vx = P[c * 3] - x,
      vy = P[c * 3 + 1] - y,
      vz = P[c * 3 + 2] - z,
      nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx,
      l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    N[t] = nx / l;
    N[t + 1] = ny / l;
    N[t + 2] = nz / l;
    for (let q = 0; q < 3; q++) {
      const d = q == 0 ? a : q == 1 ? b : c,
        f = q == 0 ? b : q == 1 ? c : a,
        q0 = E.at(d < f ? d * n + f : f * n + d),
        e = E.V[q0];
      if (e === -9) E.V[q0] = t;
      else if (e >= 0) E.V[q0] = N[e] * N[t] + N[e + 1] * N[t + 1] + N[e + 2] * N[t + 2] < 0.72 ? -2 : -1;
    }
  }
  for (let q = 0; q < E.K.length; q++)
    if (E.K[q] >= 0 && E.V[q] !== -1) {
      const k = E.K[q],
        a = Math.floor(k / n) * 3,
        b = (k % n) * 3;
      S.push(P[a], P[a + 1], P[a + 2], P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]);
    }
  const o = new Float32Array(n),
    // край важен только ближе 0.3 м: отрезки разложены по клеткам, у точки смотрим только свою
    H = new Map(),
    R = 0.3,
    kl = v => Math.floor(v / R),
    key = (a, b, c) => (a + 99) * 40000 + (b + 99) * 200 + c + 99,
    lo = (a, d) => kl(Math.min(a, a + d) - R),
    hi = (a, d) => kl(Math.max(a, a + d) + R);
  for (let q = 0; q < S.length; q += 6)
    for (let a = lo(S[q], S[q + 3]); a <= hi(S[q], S[q + 3]); a++)
      for (let b = lo(S[q + 1], S[q + 4]); b <= hi(S[q + 1], S[q + 4]); b++)
        for (let c = lo(S[q + 2], S[q + 5]); c <= hi(S[q + 2], S[q + 5]); c++) {
          const k = key(a, b, c),
            l = H.get(k);
          l ? l.push(q) : H.set(k, [q]);
        }
  const F = Float64Array.from(S);
  for (const i of L) {
    const x = P[i * 3],
      y = P[i * 3 + 1],
      z = P[i * 3 + 2],
      l = H.get(key(kl(x), kl(y), kl(z)));
    let m = 0.09;
    if (l)
      for (let c = 0; c < l.length; c++) {
        const q = l[c],
          X = F[q + 3],
          Y = F[q + 4],
          Z = F[q + 5],
          px = x - F[q],
          py = y - F[q + 1],
          pz = z - F[q + 2],
          d = px * X + py * Y + pz * Z,
          e = X * X + Y * Y + Z * Z,
          u = d <= 0 || !e ? 0 : d >= e ? 1 : d / e,
          ex = px - X * u,
          ey = py - Y * u,
          ez = pz - Z * u,
          v = ex * ex + ey * ey + ez * ez;
        if (v < m) m = v;
      }
    o[i] = 0.3 - Math.sqrt(m);
  }
  g.setAttribute('aE', new T.BufferAttribute(o, 1));
  return S.length;
}
const clp = (v, a, b) => (v < a ? a : v > b ? b : v);
// луч по сеткам кузова прямо по сырым числам: в десятки раз быстрее общего поиска движка, а лучей на машину два десятка
const rO = new T.Vector3(),
  rI = new T.Matrix4(),
  rR = new T.Ray();
function rayHit(L, o, d) {
  let best = Infinity,
    hit = null;
  // сначала сетки, в которые луч входит раньше: дальние потом не нужны совсем
  const O = [];
  for (const m of L) {
    const g = m.geometry;
    g.boundingBox || g.computeBoundingBox();
    rR.origin.copy(o).applyMatrix4(rI.copy(m.matrixWorld).invert());
    rR.direction.copy(d).transformDirection(rI);
    const q = rR.intersectBox(g.boundingBox, rO);
    if (q) O.push([q.applyMatrix4(m.matrixWorld).sub(o).dot(d), m]);
  }
  O.sort((a, b) => a[0] - b[0]);
  for (const [near, m] of O) {
    if (near > best) break;
    const g = m.geometry,
      a = g.attributes.position,
      I = g.index.array,
      A = a.isInterleavedBufferAttribute ? a.data.array : a.array,
      S = a.isInterleavedBufferAttribute ? a.data.stride : a.itemSize,
      Q = a.isInterleavedBufferAttribute ? a.offset : 0,
      k = !a.normalized ? 1 : A instanceof Int16Array ? 32767 : A instanceof Int8Array ? 127 : A instanceof Uint16Array ? 65535 : 255;
    rI.copy(m.matrixWorld).invert();
    rO.copy(o).applyMatrix4(rI).multiplyScalar(k);
    // направление без нормировки: t общий для всех сеток
    const e = rI.elements,
      dx = (e[0] * d.x + e[4] * d.y + e[8] * d.z) * k,
      dy = (e[1] * d.x + e[5] * d.y + e[9] * d.z) * k,
      dz = (e[2] * d.x + e[6] * d.y + e[10] * d.z) * k,
      ox = rO.x,
      oy = rO.y,
      oz = rO.z,
      two = m.material.side === 2;
    for (let i = 0; i < I.length; i += 3) {
      const p = I[i] * S + Q,
        q = I[i + 1] * S + Q,
        r = I[i + 2] * S + Q,
        x = A[p],
        y = A[p + 1],
        z = A[p + 2],
        ax = A[q] - x,
        ay = A[q + 1] - y,
        az = A[q + 2] - z,
        bx = A[r] - x,
        by = A[r + 1] - y,
        bz = A[r + 2] - z,
        hx = dy * bz - dz * by,
        hy = dz * bx - dx * bz,
        hz = dx * by - dy * bx,
        D = ax * hx + ay * hy + az * hz;
      if (two ? D === 0 : D <= 0) continue;
      const f = 1 / D,
        sx = ox - x,
        sy = oy - y,
        sz = oz - z,
        u = f * (sx * hx + sy * hy + sz * hz);
      if (u < 0 || u > 1) continue;
      const cx = sy * az - sz * ay,
        cy = sz * ax - sx * az,
        cz = sx * ay - sy * ax,
        v = f * (dx * cx + dy * cy + dz * cz);
      if (v < 0 || u + v > 1) continue;
      const t = f * (bx * cx + by * cy + bz * cz);
      if (t < 0 || t >= best) continue;
      best = t;
      hit = { distance: t, object: m, i };
    }
  }
  if (!hit) return null;
  hit.point = new T.Vector3().copy(o).addScaledVector(d, best);
  const g = hit.object.geometry,
    V = [0, 1, 2].map(j => new T.Vector3().fromBufferAttribute(g.attributes.position, g.index.array[hit.i + j]));
  hit.face = { normal: V[1].sub(V[0]).cross(V[2].sub(V[0])).normalize() };
  return hit;
}
// рисунки мастерской для краски кузова: шум и сами полосы. Один текст на краску и на второй цвет двухцветных машин
export class CarView {
  constructor(gltf, A, lod, paint, kind = 0, liv = null, suit = 0x262b31, num = null, sp = null) {
    const M = mats(A),
      K = KINDS[kind],
      G = K.g,
      isC = false,
      X = K.ext ? Cargo.get(K.id, lod) : null, // посылка новой машины: её детали лежат в своём файле под буквой Z
      real = RL.test(K.id) || !!X,
      ID = X ? 'Z' : K.id == 'S' ? 'C' : K.id,
      RA = G.RA || [G.R, G.R];
    if (K.ext && !X) throw Error('машина ' + K.id + ' ещё не загружена');
    if ((this.X = X)) Cargo.hold(X);
    this.real = real;
    this.RA = RA;
    this.kind = kind;
    this.g = G;
    this.root = new T.Group();
    hidden(this.root);
    this.body = new T.Group();
    this.root.add(this.body);
    this.wheels = [];
    this.shell = [];
    this.own = new Map();
    this.lod = lod;
    this.cfg = K;
    this.isC = isC;
    this.S = G.R / 0.362;
    this.lv = { value: new T.Vector4(0, 0, 0, 0) };
    this.lv2 = X || K.id == 'W' ? this.lv : { value: new T.Vector4(0, 0, 0, 0) }; // у двухцветных капот второго цвета: полосы идут и по нему
    this.lc = { value: new T.Color(0xffffff) };
    this.burn = { value: 0 };
    this.mz = { value: 9 };
    const lum = new T.Color(paint);
    const ink = K.id == 'K' || K.id == 'S' ? '#f2f0ea' : lum.r * 0.3 + lum.g * 0.6 + lum.b * 0.1 > 0.18 ? '#0c0d0f' : '#f2f0ea';
    this.ink = this.inkT = ink;
    this.num = num ?? (K.id == 'K' ? '63' : '');
    this.tD = { value: decal(K.id, this.num, ink, lod ? 0.5 : 1, undefined, X ? G : undefined) };
    this.lvU = livU(K.id, G, this.num); // посадка рисунка по этому кузову
    livNum(this.lvU, this.num, RNUM[K.id] || G.rn, RTOP[K.id] || G.rt);
    this.p1 = fx(new T.MeshPhysicalMaterial({ color: paint, metalness: 0.62, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02 }), {
      dyn: 1,
      key: 'paint9',
      fp: STREET,
      u: { uRdP: U.rdP, uRdT: U.rdT, uNight: U.night, lv: this.lv, lc: this.lc, ...this.lvU, burn: this.burn, mz: this.mz, tD: this.tD },
      v: [
        ['#include <common>', '#include <common>\nvarying vec3 vB;varying vec3 vNb;'],
        [
          '#include <project_vertex>',
          '#include <project_vertex>\nvB=(uB*modelMatrix*vec4(transformed,1.)).xyz;vNb=normalize(mat3(uB)*mat3(modelMatrix)*objectNormal);vD=aD;',
        ],
      ],
      vp: 'uniform mat4 uB;attribute float aD;varying float vD;',
      f: [
        [
          '#include <common>',
          '#include <common>\nvarying vec3 vB;varying vec3 vNb;uniform sampler2D tD;varying float vD;uniform vec4 lv;uniform vec3 lc;uniform float burn,mz;float scr=0.;' +
            LIVFN,
        ],
        [
          '#include <color_fragment>',
          '#include <color_fragment>\n{' + // закрывается в конце строки ниже
            LIVGL +
            DEC +
            'float fd=length(vViewPosition);float fk=hh(floor(vB*620.)),fw=max(length(dFdx(vB)),length(dFdy(vB)))*620.;diffuseColor.rgb*=1.+(fk-.5)*.2*(1.-smoothstep(.45,1.1,fw));if(vD>.01){float n=vn(vB*vec3(9.,38.,5.))*.6+vn(vB*31.)*.4;scr=smoothstep(.93-vD*.62,1.0-vD*.62,n);float dirt=vD*.45*vn(vB*6.);diffuseColor.rgb=mix(diffuseColor.rgb*(1.-dirt),vec3(.085,.085,.09)*(.7+.6*vn(vB*vec3(12.,50.,7.))),scr);}if(burn>0.){float b=clamp(burn*(.72+.6*vn(vB*4.)),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.016,.014,.013)*(.6+.9*vn(vB*18.)),b);scr=max(scr,b);}if(mz<1.3){float g=-2.95+mz*5.4,w=g-vB.z+(vn(vB*6.)-.5)*.5+(vn(vB*22.)-.5)*.12;if(w<0.)discard;float gl=exp(-w*5.);float gr=smoothstep(.06,.0,min(abs(fract(vB.z*7.)-.5),abs(fract(vB.y*7.)-.5)))*exp(-w*1.5);vec3 mc=diffuseColor.rgb;totalEmissiveRadiance+=(mc/max(max(mc.r,mc.g),max(mc.b,.05))*2.4+.35)*(gl*gl*1.5+gr*.8);}}',
        ],
        [
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n{float nv=clamp(dot(normalize(vViewPosition),normal),0.,1.);diffuseColor.rgb*=mix(.50,1.22,nv*nv*(1.5-.5*nv));if(uNight>.05){vec3 vd=normalize(vViewPosition),nn=normalize(clearcoatNormal),rv=reflect(-vd,nn);vec3 wr=(vec4(rv,0.)*viewMatrix).xyz,wp=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;float cf=clamp(clearcoat,0.,1.),fr=.045+.955*pow(1.-clamp(dot(nn,vd),0.,1.),4.2);vec3 st=street(wp,wr,.03+roughness*.12);totalEmissiveRadiance+=st*(fr*cf+diffuseColor.rgb*(.10+.42*metalness))*(1.-min(scr,1.)*.8);}}',
        ],
        // мягкий предел: под лампой светлая краска не выгорает в белое пятно
        [
          '#include <opaque_fragment>',
          '{float mL=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));if(mL>.7)outgoingLight*=(.7+1.3*(1.-exp((.7-mL)/1.3)))/mL;}\n#include <opaque_fragment>',
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.8,max(scr,min(vD,1.)*.4));'],
        ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-max(scr,min(vD,1.)*.55);'],
      ],
    });
    this.uB = { value: new T.Matrix4() };
    this.p2 = fx(new T.MeshPhysicalMaterial({ color: K.col2 ?? 0xe4e1d8, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }), {
      dyn: 1,
      key: 'paint2h',
      fp: STREET,
      u: { uRdP: U.rdP, uRdT: U.rdT, uNight: U.night, tD: this.tD, uB: this.uB, lv: this.lv2, lc: this.lc, ...this.lvU },
      v: DV,
      vp: 'uniform mat4 uB;',
      f: [
        ['#include <common>', '#include <common>\nvarying vec3 vB;varying vec3 vNb;uniform sampler2D tD;uniform vec4 lv;uniform vec3 lc;' + LIVFN],
        // мягкий предел: под лампой светлая краска не выгорает в белое пятно
        [
          '#include <opaque_fragment>',
          '{float mL=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));if(mL>.7)outgoingLight*=(.7+1.3*(1.-exp((.7-mL)/1.3)))/mL;}\n#include <opaque_fragment>',
        ],
        ['#include <color_fragment>', '#include <color_fragment>\n' + LIVGL + DEC],
        [
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n{float nv=clamp(dot(normalize(vViewPosition),normal),0.,1.);diffuseColor.rgb*=mix(.50,1.22,nv*nv*(1.5-.5*nv));if(uNight>.05){vec3 vd=normalize(vViewPosition),nn=normalize(clearcoatNormal),rv=reflect(-vd,nn);vec3 wr=(vec4(rv,0.)*viewMatrix).xyz,wp=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;float cf=clamp(clearcoat,0.,1.),fr=.045+.955*pow(1.-clamp(dot(nn,vd),0.,1.),4.2);vec3 st=street(wp,wr,.05);totalEmissiveRadiance+=st*(fr*cf+diffuseColor.rgb*(.10+.42*metalness))*(1.-min(0.,1.)*.8);}}',
        ],
      ],
    });
    {
      const f = this.p1.onBeforeCompile;
      this.p1.onBeforeCompile = s => {
        s.uniforms.uB = this.uB;
        f(s);
      };
    }
    const E = o => fx(new T.MeshStandardMaterial(o)),
      D = o => carFx(fx(new T.MeshPhysicalMaterial(o), { dyn: 1 }));
    // фары и фонари: горит сама поверхность, рисунок внутри берётся из lamps.js
    const lw = new T.Color(0xdfeaff);
    this.lpU = lampU(K.id, G, lw); // lw цвет света фар: его меняет мастерская («Свет фар»)
    this.lpD = lampData(K.id).d;
    // fr 1 спереди, 0 сзади; own 1 сама лампа: без рисунка горит целиком, 0 чужая поверхность (колпак, белая секция): светится только рисунок
    const lens = (o, fr, own = 1, key = fr) =>
      fx(new T.MeshPhysicalMaterial(o), {
        dyn: 1,
        key: 'lamp' + key,
        u: { uB: this.uB, ...this.lpU },
        vp: 'uniform mat4 uB;varying vec3 vLP;',
        v: [['#include <project_vertex>', '#include <project_vertex>\nvLP=(uB*modelMatrix*vec4(transformed,1.)).xyz;']],
        fp: 'varying vec3 vLP;' + LAMPFN,
        f: [
          [
            '#include <emissivemap_fragment>',
            `{float nv=clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),px=length(vViewPosition)*.0011;vec3 dc=diffuseColor.rgb;totalEmissiveRadiance=lampE(vLP,nv,${fr},px,diffuseColor.a,${own}.,dc)*(emissive.r+emissive.g+emissive.b)*.3333;diffuseColor.rgb=dc;}`,
          ],
        ],
      });
    this.head = lens({ color: 0x8d949a, emissive: 0xffffff, roughness: 0.08, metalness: 0.7, clearcoat: 1, clearcoatRoughness: 0.02 }, '1.', 1, 1);
    this.brk = lens({ color: 0x4a0505, emissive: 0xffffff, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02 }, '0.', 1, 0);
    // rs и fs: материалы, по которым рисунок света идёт сзади и спереди (прозрачный колпак, красное стекло, белая секция). Нужны там,
    // где самой лампы внутри нет или она меньше настоящей
    this.lpX = {};
    {
      const r = (this.lpD.rs || '').split(' ').filter(Boolean),
        f = (this.lpD.fs || '').split(' ').filter(Boolean);
      for (const n of new Set([...r, ...f])) {
        const m = M[n];
        if (!m) continue;
        const { map, roughness, metalness, clearcoat = 0, clearcoatRoughness = 0, transparent, opacity, depthWrite } = m;
        this.lpX[n] = lens(
          { color: m.color, ...(map ? { map } : {}), roughness, metalness, clearcoat, clearcoatRoughness, transparent, opacity, depthWrite, emissive: 0xffffff },
          f.includes(n) ? (r.includes(n) ? 'step(0.,vLP.z)' : '(vLP.z>0.?1.:2.)') : '(vLP.z>0.?2.:0.)',
          0,
          'x' + (r.includes(n) ? 1 : 0) + (f.includes(n) ? 1 : 0),
        );
        this.lpX[n].userData.lx = (r.includes(n) ? 1 : 0) + (f.includes(n) ? 2 : 0);
      }
    }
    this.dsc = lod ? null : D({ color: 0x86888b, roughness: 0.3, metalness: 1, emissive: 0xff3a08, emissiveIntensity: 0 });
    this.rim = D({ color: K.rim, metalness: 0.82, roughness: K.rimR, clearcoat: 0.5, clearcoatRoughness: 0.1 });
    this.calM = D({ color: K.cal, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 });
    this.blurM = fx(
      new T.MeshStandardMaterial({
        map: M.bt,
        color: new T.Color(K.rim).multiplyScalar(0.62),
        transparent: true,
        opacity: 0,
        roughness: 0.45,
        metalness: 0.55,
        depthWrite: false,
      }),
      { key: 'std' },
    );
    // стекло у каждой машины своё, программа общая: трещины у каждой свои, их меняет shard.js
    this.cr = new T.Vector4();
    this.glM = M.glass.clone();
    {
      const [f, k] = M.glass._raw || [M.glass.onBeforeCompile, M.glass.customProgramCacheKey],
        u = { value: this.cr },
        te = { value: X ? 0.2 : 1 }; // зелень у кромки: сквозь стекло новых машин виден салон, там она лишняя
      this.glM.onBeforeCompile = (s, r) => {
        f.call(this.glM, s, r);
        s.uniforms.uCr = u;
        s.uniforms.uTe = te;
      };
      this.glM.customProgramCacheKey = k;
    }
    this.suitM = fx(new T.MeshPhysicalMaterial({ color: suit, roughness: 0.85 }), { dyn: 0 });
    this.helM = D({ color: 0x15171b, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
    this.strM = D({ color: suit, roughness: 0.25, clearcoat: 1 });
    if (!lod) this.pipM = D({ color: 0x9c8672, roughness: 0.24, metalness: 1, emissive: 0xff4a10, emissiveIntensity: 0 });
    // лист картинок новой машины: значки, приборы, надписи. Рисунок раскраски умножается на выбранную краску: светлое красится, полосы остаются тёмными
    if (X?.tex && G.pat) this.p1.map = X.tex;
    const own = {
      ...(X?.tex && !lod ? { tex: D({ map: X.tex, roughness: 0.42, metalness: 0.05, clearcoat: 0.4 }), texe: D({ color: 0x050505, emissive: 0xffffff, emissiveMap: X.tex, emissiveIntensity: 1.1, roughness: 0.4 }) } : {}),
      glass: this.glM,
      ...(this.dsc ? { disc: this.dsc } : {}),
      ...(this.pipM ? { pipe: this.pipM } : {}),
      ...(isC && K.id != 'W' ? {} : { paint2: this.p2 }),
      paint1: this.p1,
      head: this.head,
      brake: this.brk,
      rim: this.rim,
      rimlip: this.rim,
      caliper: this.calM,
      suit: this.suitM,
      helmet: this.helM,
      stripe: this.strM,
      dash: M.dashm,
    };
    this.uWh = { value: [0, 1, 2, 3].map(() => new T.Matrix4().makeScale(0, 0, 0)) };
    this.uWs = { value: new T.Vector4(0.1432 * G.W[0] + (real ? 0.002 : 0.01), 0.1432 * G.W[1] + (real ? 0.002 : 0.01), RA[0] + (real ? 0.003 : 0.012), RA[1] + (real ? 0.003 : 0.012)) };
    const bs = c => (!FLUSH.test(c) || c == 'trim' ? 0 : real ? (lod ? 0.005 : 0) : lod ? 0.022 : 0.007);
    const mine_ = new Map(),
      done = new Set(),
      part = /^(wheel|sp[A-Z]|disc|caliper|drv|hlm|arm|stw)$/;
    const mt = (c, n, g) => {
      const own_ = this.lpX[c] || (own[c] === M.dashm ? null : own[c]),
        b = own_ || own[c] || (c == 'paint2' && isC ? M.p2c : g.attributes.color && M[c + 'v']) || M[c] || M.trim,
        bd = !part.test(n),
        key = c + (b === M.p2c ? 'c' : g.attributes.color ? 'v' : '') + (bd ? 'b' : '') + (real ? 'r' : '');
      if (own_) {
        if (!done.has(own_)) {
          done.add(own_);
          carFx(
            own_,
            bd ? { wh: lod ? null : this.uWh, ws: this.uWs, bias: bs(c) } : {},
          );
        }
        return own_;
      }
      let m = mine_.get(key) || (lod && M.sh?.get(key));
      if (!m) {
        m = b.clone();
        [m.onBeforeCompile, m.customProgramCacheKey] = b._raw || [b.onBeforeCompile, b.customProgramCacheKey];
        carFx(m, bd ? { wh: lod ? null : this.uWh, ws: this.uWs, bias: bs(c) } : {});
        if (lod) (M.sh || (M.sh = new Map())).set(key, m);
        else mine_.set(key, m);
      }
      return m;
    };
    this.mats = mine_;
    this.mtl = mt;
    this.mid = ID;
    // детали мастерской под каждую машину: ключ «A_sp4» → [материал, сетка]
    if (!CarView.kits) {
      CarView.kits = new Map();
      gltf.scene.traverse(o => {
        const q = o.isMesh && /^L0_k([A-Z])_([a-z]+\d+)_([a-z]+\d?)(?:_\d+)?$/.exec(o.name);
        if (!q) return;
        const k = q[1] + '_' + q[2];
        (CarView.kits.get(k) || CarView.kits.set(k, []).get(k)).push([q[3], o]);
      });
    }
    const roll = [],
      still = [],
      spk = [];
    this.steer = new T.Group();
    this.body.add(this.steer);
    this.inner = [];
    this.drv = new T.Group();
    this.hlm = new T.Group();
    this.pn = {};
    this.body.add(this.drv, this.hlm);
    // имена деталей разбираем один раз на все машины
    if (!CarView.list) {
      CarView.list = [];
      gltf.scene.traverse(o => {
        // крупная деталь лежит в файле двумя кусками, второму загрузчик дописывает номер
        const m = o.isMesh && /^L(\d)_([a-zA-Z]+)_([a-z]+\d?)(?:_\d+)?$/.exec(o.name);
        if (m) CarView.list.push([o, +m[1], m[2], m[3]]);
      });
    }
    const far = [], // дальняя ступень новой машины готова заранее
      alien = X && sp && sp != 'own'; // чужие диски стоят на общей шине
    this.ownW = X && !alien;
    (X ? [...X.list, ...CarView.list] : CarView.list).forEach(([o, ld, n, c]) => {
      if (X && ld == 2 && n[0] == 'Z' && lod) far.push([o, c]);
      if (ld !== lod) return;
      const wl = /^(wheel|sp[A-Z]|disc|caliper)$/.test(n),
        dr = n == 'drv' || n == 'hlm' || n == 'stw' || n == 'arm',
        mine = n[0] == ID && /^[A-Z]k?(in|st|[buhtlrmnwyfpq])?$/.test(n);
      if (!wl && !dr && !mine) return;
      if (wl && X) return; // колёса новой машины собирает dressWheel
      if (/^sp/.test(n) && n != (sp || K.sp)) return;
      if ((n == 'stw' && G.own && G.stc) || (n == 'arm' && !lod)) return;
      if (isC && n == 'C' && c == 'paint2' && 0) return;
      const mesh = new T.Mesh(o.geometry, mt(c, n, o.geometry));
      mesh.position.copy(o.position);
      mesh.quaternion.copy(o.quaternion);
      mesh.scale.copy(o.scale);
      mesh.castShadow =
        !/rimlip|glass|lens|gap|inner|visor|nut|caliper|belt|glove|stripe|suit|carbonx/.test(c) && !/in$|st$|disc|stw|caliper|nut/.test(n);
      mesh.receiveShadow = true;
      mesh.layers.set(1);
      if (c == 'glass') {
        mesh.renderOrder = 5;
        glassEdge(o.geometry);
      }
      if (/^lens/.test(c)) mesh.renderOrder = 4;
      mesh.userData.k = o.name;
      if (c == 'tex' && K.id == 'p1gtr' && /^.b?$/.test(n)) (this.stk ||= []).push(mesh); // наклейки McLaren и чужой номер 51: вместе с заводской раскраской
      if (n == 'wheel' || n == 'disc') roll.push(mesh);
      else if (/^sp/.test(n)) {
        roll.push(mesh);
        if (c != 'nut') spk.push(mesh);
      } else if (n == 'caliper') still.push(mesh);
      else if (n == 'drv' || n == 'arm') this.drv.add(mesh);
      else if (n == 'hlm') this.hlm.add(mesh);
      else if (n == 'stw') this.steer.add(mesh);
      else if (n == ID + 'st') {
        mesh.position.sub(new T.Vector3(...G.stc));
        this.steer.add(mesh);
      } else if (n[1] == 'p' || n[1] == 'q') {
        // подъёмные фары: крышка с фарами крутится вокруг заднего края, под ней тёмная ниша. Днём всё это спрятано, видна обычная крышка кузова
        if (!this.podR) {
          this.podR = new T.Group();
          this.podR.add((this.podG = new T.Group()));
          this.podG.position.set(0, G.pod[0], G.pod[1]);
          this.podR.visible = false;
          this.podK = 0;
          this.body.add(this.podR);
        }
        if (n[1] == 'p') mesh.position.y -= G.pod[0], (mesh.position.z -= G.pod[1]);
        else mesh.castShadow = false;
        (n[1] == 'p' ? this.podG : this.podR).add(mesh);
      } else {
        {
          const q = /^[A-Z]k?([buhtlrmnw])$/.exec(n);
          (q ? this.pan(q[1]) : this.body).add(mesh);
        }
        if (!/in$|[yf]$/.test(n) && !/^(inner|gap|accent|glass|lens|lensr|head|brake)$/.test(c)) this.shell.push(mesh);
        if (n[1] == 'y' && (lod || c != 'gap')) (this.bay || (this.bay = [])).push(mesh);
        if (X && n[1] == 'y') mesh.visible = mesh.castShadow = false;
        if (n[1] == 'f') (this.fil || (this.fil = [])).push(mesh); // закладка: видна, пока не показана начинка (bay.js)
        if (lod) {
          if (!/^(paint1|paint2|trim|glass)$/.test(c)) mesh.castShadow = false;
          if (!/^(paint1|paint2|trim|glass|head|brake|gloss)$/.test(c) || /[mn]$/.test(n)) (this.sm || (this.sm = [])).push(mesh);
        }
        if (c == 'glass') (this.glassA || (this.glassA = [])).push(mesh);
      }
    });
    if (far.length) this.fst = this.ready(far, X, G, mt);
    this.hinge();
    this.F = this.pn.b?.g || new T.Group();
    this.Rr = this.pn.u?.g || new T.Group();
    // водитель и руль
    const [dx, dy, dz] = G.drv;
    this.drv.position.set(dx, dy, dz);
    this.hlm.position.set(dx, dy, dz);
    if (G.lie) {
      const k = isC ? 0.8 : 0.84;
      for (const g of [this.drv, this.hlm]) {
        g.scale.setScalar(k);
        g.rotation.x = isC ? -0.24 : -0.14;
      }
    }
    if (G.stc) this.steer.position.set(...G.stc);
    else {
      const k = G.lie ? 0.84 : 1;
      let y = dy + 0.365 * k,
        z = dz + 0.44;
      // из салона верх руля виден градусов на шестнадцать ниже глаз: и руль в кадре, и дорогу не закрывает
      if (G.lie && G.eye) y = Math.min(y + 0.1, Math.max(y, G.eye[1] - 0.15 - 0.29 * ((z = dz + 0.5) - G.eye[2])));
      this.steer.position.set(dx, y, z);
      this.steer.rotation.x = -0.34;
    }
    if (!lod && !isC) {
      const pg = new T.PlaneGeometry(0.17, 0.085),
        u = pg.attributes.uv;
      for (let i = 0; i < 4; i++) u.setY(i, 1 - u.getY(i));
      const p = new T.Mesh(pg, M.dashm);
      p.rotation.set(-0.25, Math.PI, 0, 'YXZ');
      p.position.set(dx, dy + (G.lie ? 0.46 : 0.56), dz + (G.lie ? 0.52 : 0.7));
      p.layers.set(1);
      this.body.add(p);
      if (!G.own) this.cockpit(p, M);
      else {
        // у машины со своим салоном экран приборов стоит за её собственным рулём
        const c = G.stc || [dx, dy + 0.46, dz + 0.4];
        p.position.set(...(G.scr || [c[0], c[1] + 0.045, c[2] + 0.17]));
        p.scale.setScalar(1.05);
        this.scr = p;
      }
    }
    if (!lod) {
      const A3 =
        CarView.ag ||
        (CarView.ag = (() => {
          const t = (a, b) => new T.CylinderGeometry(b, a, 1, 14, 1).translate(0, 0.5, 0),
            q = (x, y, z, s) => new T.SphereGeometry(s, 14, 10).scale(x, y, z);
          return { u: t(0.06, 0.05), f: t(0.05, 0.036), e: q(1, 1, 1, 0.051), h: q(0.9, 1.15, 0.8, 0.046) };
        })());
      const mk = (g, m) => {
        const o = new T.Mesh(g, m);
        o.receiveShadow = true;
        o.layers.set(1);
        this.armG.add(o);
        return o;
      };
      this.armG = new T.Group();
      this.body.add(this.armG);
      this.arms = [1, -1].map(s => ({
        s,
        u: mk(A3.u, this.suitM),
        f: mk(A3.f, this.suitM),
        e: mk(A3.e, this.suitM),
        h: mk(A3.h, M.glove),
      }));
    }
    if (!lod) this.trimUp(K, G);
    const ring =
      CarView.ring ||
      (CarView.ring = (() => {
        const r = new T.RingGeometry(0.288, 0.34, 72).rotateY(Math.PI / 2),
          p = r.attributes.position,
          u = r.attributes.uv;
        for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 - p.getZ(i) / 0.72, 0.5 + p.getY(i) / 0.72);
        return r;
      })());
    const disc =
      CarView.dsk ||
      (CarView.dsk = (() => {
        const r = new T.CircleGeometry(0.244, 40).rotateY(Math.PI / 2),
          p = r.attributes.position,
          u = r.attributes.uv;
        for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 - p.getZ(i) / 0.488, 0.5 + p.getY(i) / 0.488);
        return r;
      })());
    G.hubs.forEach(([x, z], i) => {
      const g = new T.Group(),
        s = new T.Group(),
        cam = new T.Group();
      const Ri = RA[i < 2 ? 0 : 1];
      g.position.set(x, Ri, z);
      g.add(s);
      s.add(cam);
      const side = new T.Group();
      if (x < 0) side.rotation.y = Math.PI;
      cam.add(side);
      const sp = new T.Group();
      side.add(sp);
      side.scale.set(G.W[i < 2 ? 0 : 1], Ri / 0.362, Ri / 0.362);
      const sk = [];
      if (X) {
        const b = new T.Mesh(disc, this.blurM),
          w = { g, s, cam, sp, sk, b, x, z, sg: x < 0 ? -1 : 1, r: 0, R: Ri, gone: false };
        b.layers.set(1);
        b.renderOrder = 2;
        b.receiveShadow = true;
        side.add(b);
        this.root.add(g);
        this.wheels.push(w);
        this.dressWheel(w, i, alien ? sp : null, ring);
        return;
      }
      roll.forEach(m => {
        const q = m.clone();
        sp.add(q);
        if (spk.includes(m)) sk.push(q);
      });
      still.forEach(m => side.add(m.clone()));
      if (!lod) {
        const l = new T.Mesh(ring, M.letter);
        l.position.x = 0.1432;
        l.layers.set(1);
        l.receiveShadow = true;
        sp.add(l);
      }
      const b = new T.Mesh(disc, this.blurM);
      b.position.x = 0.088;
      b.layers.set(1);
      b.renderOrder = 2;
      b.receiveShadow = true;
      side.add(b);
      this.root.add(g);
      this.wheels.push({ g, s, cam, sp, sk, b, x, z, sg: x < 0 ? -1 : 1, r: 0, R: Ri, gone: false });
    });
    if (!CarView.sh) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 256;
      const x = c.getContext('2d');
      x.filter = 'blur(15px)';
      x.fillStyle = 'rgba(0,0,0,.95)';
      x.fillRect(27, 30, 74, 196);
      const t = new T.CanvasTexture(c);
      CarView.sh = fx(
        new T.MeshBasicMaterial({
          map: t,
          color: 0,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
          opacity: 0.62,
        }),
        { key: 'blob' },
      );
    }
    const bl = (this.blob = new T.Mesh(new T.PlaneGeometry(3.3 * G.wd, (G.L[0] - G.L[1]) * 1.24).rotateX(-Math.PI / 2), CarView.sh));
    bl.position.set(0, 0.022, (G.L[0] + G.L[1]) / 2);
    bl.layers.set(1);
    bl.renderOrder = 1;
    this.root.add(bl);
    // огонь из труб рисует слой эффектов (nitro.js), здесь только сила, цвет и видимость
    this.fm = { uniforms: { tc: { value: new T.Vector4(0, 0, 0, 0) } } };
    this.flame = { visible: false };
    this.nf = Nitro.state();
    this.fp = 0;
    if (!CarView.gt) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d'),
        g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.35, '#777');
      g.addColorStop(1, '#000');
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
      CarView.gt = new T.CanvasTexture(c);
    }
    if (K.id == 'S') this.lightbar();
    this.xm = D({ color: 0x111214, metalness: 0.4, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.04 });
    this.let = M.letter.clone();
    this.let.onBeforeCompile = M.letter.onBeforeCompile;
    this.let.customProgramCacheKey = M.letter.customProgramCacheKey;
    for (const w of this.wheels)
      w.sp.traverse(o => {
        if (o.material === M.letter) o.material = this.let;
      });
    this.gl = new T.Mesh(
      new T.PlaneGeometry(2.4, 2.6).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        map: CarView.gt,
        color: 0xff6a1c,
        transparent: true,
        opacity: 0,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    );
    this.gl.position.set(0, 0.03, G.pz - 0.5);
    this.gl.layers.set(1);
    this.gl.visible = false;
    this.root.add(this.gl);
    {
      const x1 = Math.max(...G.hubs.map(h => h[0])) + 0.143 * G.W[1],
        hw = x1 - 0.1,
        z0 = (G.L[0] + G.L[1]) / 2,
        hl = (G.L[0] - G.L[1]) / 2 - 0.25,
        pw = hw + 1.15,
        pl = hl + 1.15;
      this.nm = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        uniforms: {
          c0: { value: new T.Color(0) },
          c1: { value: new T.Color(0) },
          k: { value: 0 },
          t: U.time,
          md: { value: 0 },
          sz: { value: new T.Vector2(hw, hl) },
          wh: { value: G.hubs.map(h => new T.Vector3(h[0], h[1] - z0, 0)) },
          ws: { value: new T.Vector2(0.143 * Math.max(...G.W), G.R) },
        },
        vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 p;uniform vec3 c0,c1,wh[4];uniform float k,t,md;uniform vec2 sz,ws;float bx(vec2 q,vec2 b){vec2 d=abs(q)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}void main(){float d=bx(p,sz-.10)-.10;float g=exp(-max(d,0.)*3.4)*smoothstep(1.05,.55,d);float in_=mix(.42,1.,smoothstep(-.55,0.,d));float a=g*in_;float m=md<.5?.5+.5*p.y/sz.y:md<1.5?.5+.5*sin(p.y*1.6-t*3.):.5+.5*sin(t*2.2);vec3 c=mix(c0,c1,clamp(m,0.,1.));float s=1.;for(int i=0;i<4;i++){vec2 q=p-wh[i].xy;s=min(s,smoothstep(-.01,.10,bx(q,vec2(ws.x+.015,ws.y*.46))));}gl_FragColor=vec4(c*a*s*k,1.);}',
      });
      const g = new T.PlaneGeometry(pw * 2, pl * 2).rotateX(-Math.PI / 2);
      this.nl = new T.Mesh(g, this.nm);
      this.nl.position.set(0, 0.022, z0);
      this.nl.layers.set(2);
      this.nl.renderOrder = 1;
      this.nl.visible = false;
      this.root.add(this.nl);
      this.nt = new T.Group();
      if (!lod) {
        this.ntm = new T.MeshBasicMaterial();
        const y = Math.max(0.075, G.R * 0.3),
          zf = G.hubs[0][1] - G.R - 0.16,
          zr = G.hubs[2][1] + G.R + 0.16,
          L_ = zf - zr,
          xs = Math.min(...G.hubs.map(h => Math.abs(h[0]))) - 0.1;
        for (const e of [-1, 1]) {
          const o = new T.Mesh(new T.CapsuleGeometry(0.014, L_, 3, 8).rotateX(Math.PI / 2), this.ntm);
          o.position.set(e * xs, y, (zf + zr) / 2);
          o.layers.set(1);
          this.nt.add(o);
        }
      }
      this.nt.visible = false;
      this.body.add(this.nt);
    }
    if (liv || K.liv) this.livery(...(liv || K.liv));
    this.fire = 0;
    this.nb = this.nv = 0;
    this.prev = new T.Matrix4();
    this.m = new T.Matrix4();
    this.guts = Bay.of(this); // мотор, багажник и днище
  }
  static get M() {
    const M = shared;
    if (M && !M.ti) {
      const D = o => carFx(fx(new T.MeshPhysicalMaterial(o), { dyn: 1 }));
      M.ti = D({
        color: 0x7a86b0,
        roughness: 0.18,
        metalness: 1,
        iridescence: 1,
        iridescenceIOR: 1.9,
        iridescenceThicknessRange: [160, 420],
      });
      M.cu = D({ color: 0xb8703a, roughness: 0.2, metalness: 1 });
    }
    return M;
  }
  // колесо новой машины: свои диски из её файла (name пусто) или диски мастерской на общей шине
  dressWheel(w, i, name, ring = CarView.ring) {
    const { X, lod, mtl: mt } = this,
      ax = i < 2 ? 0 : 1,
      side = w.sp.parent,
      own = !name || name == 'own',
      W = X.wheel[lod],
      L = own
        ? (W[ax].length ? W[ax] : W[1 - ax]).map(([o, z, c]) => [o, z == 'cl', z == 'sp', c, z])
        : CarView.list.filter(([, l, n]) => l === lod && (n == name || /^(wheel|disc|caliper)$/.test(n))).map(([o, , n, c]) => [o, n == 'caliper', n == name && c != 'nut', c, n]),
      bd = own ? this.g.bd[ax] : [0.088, 0.244];
    w.sp.clear();
    for (const o of side.children.filter(o => o !== w.sp && o !== w.b)) side.remove(o);
    w.sk = [];
    for (const [o, still, spoke, c, n] of L) {
      const m = new T.Mesh(o.geometry, mt(c, 'wheel', o.geometry));
      m.position.copy(o.position);
      m.scale.copy(o.scale);
      m.quaternion.copy(o.quaternion);
      m.userData.k = o.name;
      m.castShadow = !/rimlip|nut|caliper|gap/.test(c) && !/^(disc|dc|cl)/.test(n);
      m.receiveShadow = true;
      m.layers.set(1);
      (still ? side : w.sp).add(m);
      if (spoke) w.sk.push(m);
    }
    if (!own && !lod) {
      const l = new T.Mesh(ring, this.let || shared.letter);
      l.position.x = 0.1432;
      l.layers.set(1);
      l.receiveShadow = true;
      w.sp.add(l);
    }
    w.b.position.x = bd[0];
    w.b.scale.set(1, bd[1] / 0.244, bd[1] / 0.244);
    this.ownW = own;
  }
  rims(name) {
    this.wheels.forEach((w, i) => this.dressWheel(w, i, name));
    this.stale = 1;
  }
  // дальняя ступень новой машины лежит в файле готовой: здесь её сетки получают материалы и места
  ready(L, X, G, mt) {
    const put = (q, c, m4) => {
        const m = new T.Mesh(q.geometry, mt(c, 'Z', q.geometry)),
          a = new T.Matrix4().compose(q.position, q.quaternion, q.scale);
        m.userData = { k: q.name, m4: m4 ? a.premultiply(m4) : a };
        if (c == 'glass') m.renderOrder = 5;
        return m;
      },
      O = L.map(([q, c]) => put(q, c));
    G.hubs.forEach(([x, z], i) => {
      const a = i < 2 ? 0 : 1,
        R = this.RA[a],
        m4 = new T.Matrix4().makeTranslation(x, R, z).multiply(new T.Matrix4().makeScale(x < 0 ? -G.W[a] : G.W[a], R / 0.362, x < 0 ? -R / 0.362 : R / 0.362));
      for (const [q, , c] of X.wheel[2][a].length ? X.wheel[2][a] : X.wheel[2][1 - a]) O.push(put(q, c, m4));
    });
    return O;
  }
  // виды поверхностей, которых нет у прежних машин: их шейдеры собираются на загрузке вместе со всеми, иначе первая новая машина ждала бы полсекунды
  static seeds() {
    const M = shared,
      g = new T.BoxGeometry(0.01, 0.01, 0.01),
      G = new T.Group(),
      x = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1),
      D = o => carFx(fx(new T.MeshPhysicalMaterial(o), { dyn: 1 }));
    g.setAttribute('_ao', new T.BufferAttribute(new Uint8Array(24).fill(255), 1, true));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(72).fill(1), 3));
    x.colorSpace = T.SRGBColorSpace;
    x.needsUpdate = true;
    for (const m of [M.trimv, M.glossv, M.chromev, M.metalv, M.accentv, M.lenso, D({ map: x, clearcoat: 0.4 }), D({ emissive: 0xffffff, emissiveMap: x })]) {
      const o = new T.Mesh(g, m);
      o.receiveShadow = true;
      o.layers.set(1);
      G.add(o);
    }
    G.visible = false;
    return G;
  }
  // машину убрали: своё освобождаем, общий файл отдаём, если он больше никому не нужен
  dispose() {
    this.skin?.free();
    this.skin = null;
    this.unprep();
    for (const o of this.own.values()) o.g.dispose();
    this.own.clear();
    // мелочь, слепленная прямо здесь: приборы, номер, трубки неона, тень. Из общих файлов у неё ничего нет
    const Z = new Set(),
      E = new Set();
    for (const r of [this.root, this.ck])
      r?.traverse(o => {
        if (o.geometry && o.geometry.type != 'BufferGeometry') Z.add(o.geometry);
        if (r === this.ck && o.material?.emissiveMap) E.add(o.material);
      });
    for (const q of Z) q.dispose();
    this.root.removeFromParent();
    const S = new Set([...E, this.p1, this.p2, this.head, this.brk, ...Object.values(this.lpX), this.dsc, this.rim, this.calM, this.blurM, this.glM, this.suitM, this.helM, this.strM, this.pipM, this.xm, this.nm, this.ntm, this.let, this.gl?.material]);
    if (this.mats) for (const m of this.mats.values()) S.add(m);
    for (const m of S) m?.dispose();
    this.tD?.value?.dispose();
    this.plate?.[3]?.dispose();
    if (this.X) Cargo.free(this.X);
    this.X = null;
  }
  // панель: у каждой своя ось, вокруг неё она болтается, прежде чем оторваться
  pan(k) {
    const e = this.pn[k];
    if (e) return e.in;
    const g = new T.Group(),
      i = new T.Group();
    g.add(i);
    this.body.add(g);
    this.pn[k] = { k, g, in: i, hp: PHP[k], st: 0, a: 0, v: 0, t: 0 };
    return i;
  }
  hinge() {
    const b = new T.Box3(),
      v = new T.Vector3();
    for (const k in this.pn) {
      const e = this.pn[k];
      if (e.st) continue;
      b.makeEmpty();
      for (const m of e.in.children) {
        if (k == 't' && m.userData.kit) continue;
        const g = m.geometry;
        g.boundingBox || g.computeBoundingBox();
        const c = g.boundingBox.clone();
        m.updateMatrix();
        b.union(c.applyMatrix4(m.matrix));
      }
      e.bb = b.clone();
      b.getCenter(v);
      const o =
        k == 'h'
          ? [0, b.max.y - 0.03, b.min.z]
          : k == 't'
            ? [0, b.max.y - 0.03, b.max.z]
            : k == 'l'
              ? [b.max.x - 0.06, v.y, b.max.z]
              : k == 'r'
                ? [b.min.x + 0.06, v.y, b.max.z]
                : k == 'b'
                  ? [b.max.x - 0.1, b.max.y - 0.1, b.min.z]
                  : k == 'u'
                    ? [b.min.x + 0.1, b.max.y - 0.1, b.max.z]
                    : k == 'w'
                      ? [0, b.min.y, v.z]
                      : [k == 'm' ? b.min.x : b.max.x, v.y, v.z];
      e.g.position.set(...o);
      e.o = e.g.position.clone();
      e.in.position.set(-o[0], -o[1], -o[2]);
    }
  }
  // целая и помятая машина рисуется общей сеткой (skin.js) вместо сотни деталей; в мастерской и у голограммы работают сами детали
  merge() {
    this.guts?.show(false);
    this.skin?.free();
    this.skin = new Skin(this);
    this.stale = 0;
  }
  unskin() {
    this.skin?.show(false);
  }
  // ---------- дальняя машина одним куском и тень одной фигурой: вместо сотни вызовов видеокарты четыре
  bake(list, inv, mode, gr = 0) {
    // только точки, на которые ссылаются треугольники: буферы в файле общие на весь кузов
    let nv = 0,
      ni = 0;
    const U_ = list.map(o => {
      const q = o.geometry,
        c = q.attributes.position.count,
        ix = q.index?.array,
        n = ix ? q.index.count : c,
        mp = new Int32Array(c).fill(-1),
        src = new Uint32Array(Math.min(c, n)),
        I = new Uint32Array(n);
      let k = 0;
      for (let i = 0; i < n; i++) {
        const j = ix ? ix[i] : i;
        if (mp[j] < 0) {
          src[k] = j;
          mp[j] = k++;
        }
        I[i] = nv + mp[j];
      }
      nv += k;
      ni += n;
      return { o, src, k, I };
    });
    const P = new Float32Array(nv * 3),
      I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni),
      N = mode ? new Int8Array(nv * 4) : null,
      O = mode ? new Uint8Array(nv).fill(255) : null,
      C = mode == 2 ? new Uint8Array(nv * 4) : null,
      S = mode == 2 ? new Uint8Array(nv * 4) : null,
      Q = mode == 1 ? new Float32Array(nv * 2) : null,
      M4 = new T.Matrix4(),
      n3 = new T.Matrix3(),
      sq = x => Math.min(1, Math.sqrt(x)) * 255,
      xl = new Map(Object.values(this.lpX || {}).map(m => [m, m.userData.lx]));
    let b = 0,
      i = 0;
    for (const { o, src, k: n, I: ix } of U_) {
      const a = o.geometry.attributes,
        m = o.material,
        p = rd(a.position),
        nr = mode ? rd(a.normal) : null,
        ao = mode && a._ao ? rd(a._ao) : null,
        uv = Q && a.uv ? rd(a.uv) : null,
        cl = C && a.color ? rd(a.color) : null,
        c = m.color || new T.Color(0x222222);
      M4.multiplyMatrices(inv, o.matrixWorld);
      n3.getNormalMatrix(M4);
      const E = M4.elements,
        F = n3.elements,
        // метка лампы: 100 фара, 200 фонарь (без рисунка горят целиком), 130 и 230 соседняя поверхность, где светится только рисунок
        kd = m === this.head ? 100 : m === this.brk ? 200 : 0,
        kx = xl.get(m);
      for (let j = 0; j < n; j++) {
        const d = b + j;
        let q = src[j] * p.s + p.o,
          x = p.A[q] * p.k,
          y = p.A[q + 1] * p.k,
          z = p.A[q + 2] * p.k;
        P[d * 3] = E[0] * x + E[4] * y + E[8] * z + E[12];
        P[d * 3 + 1] = E[1] * x + E[5] * y + E[9] * z + E[13];
        P[d * 3 + 2] = E[2] * x + E[6] * y + E[10] * z + E[14];
        if (!mode) continue;
        q = src[j] * nr.s + nr.o;
        x = nr.A[q];
        y = nr.A[q + 1];
        z = nr.A[q + 2];
        const X = F[0] * x + F[3] * y + F[6] * z,
          Y = F[1] * x + F[4] * y + F[7] * z,
          Z = F[2] * x + F[5] * y + F[8] * z,
          l = 127 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
        N[d * 4] = X * l;
        N[d * 4 + 1] = Y * l;
        N[d * 4 + 2] = Z * l;
        if (ao) O[d] = ao.A[src[j] * ao.s + ao.o] * ao.k * 255;
        if (uv) {
          q = src[j] * uv.s + uv.o;
          Q[d * 2] = uv.A[q] * uv.k;
          Q[d * 2 + 1] = uv.A[q + 1] * uv.k;
        }
        if (C) {
          q = cl ? src[j] * cl.s + cl.o : 0;
          C[d * 4] = sq(c.r * (cl ? cl.A[q] * cl.k : 1));
          C[d * 4 + 1] = sq(c.g * (cl ? cl.A[q + 1] * cl.k : 1));
          C[d * 4 + 2] = sq(c.b * (cl ? cl.A[q + 2] * cl.k : 1));
          S[d * 4] = (m.roughness ?? 0.6) * 255;
          S[d * 4 + 1] = (m.metalness ?? 0) * 255;
          S[d * 4 + 2] = kx ? (P[d * 3 + 2] > 0 ? (kx & 2 ? 130 : 0) : kx & 1 ? 230 : 0) : kd;
        }
      }
      I.set(ix, i);
      i += ix.length;
      b += n;
    }
    // издали мелкие грани не видны: точки ближе пары сантиметров сливаем, треугольников становится в разы меньше
    let IX = I,
      keep = A => A;
    if (gr) {
      const H = new Hash(nv),
        mp = new Uint32Array(nv),
        k = 1 / gr;
      for (let j = 0; j < nv; j++) {
        const X = Math.round(P[j * 3] * k) + 400,
          Y_ = Math.round(P[j * 3 + 1] * k) + 400,
          Z = Math.round(P[j * 3 + 2] * k) + 800;
        let h = X * 2097152 + Y_ * 2048 + Z;
        if (mode) {
          const nx = N[j * 4],
            ny = N[j * 4 + 1],
            nz = N[j * 4 + 2],
            ax = Math.abs(nx),
            ay = Math.abs(ny),
            az = Math.abs(nz),
            f = ax > ay && ax > az ? (nx > 0 ? 0 : 1) : ay > az ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5;
          h = h * 8 + f;
          if (C) h = h * 8 + (((C[j * 4] >> 5) ^ (C[j * 4 + 1] >> 6) ^ (S[j * 4 + 2] >> 5)) % 8);
        }
        mp[j] = H.first(h, j);
      }
      let n = 0;
      for (let t = 0; t < ni; t += 3) {
        const a = mp[I[t]],
          b_ = mp[I[t + 1]],
          c_ = mp[I[t + 2]];
        if (a === b_ || b_ === c_ || a === c_) continue;
        I[n++] = a;
        I[n++] = b_;
        I[n++] = c_;
      }
      // после сварки большая часть точек лишняя: оставляем нужные, в видеопамять уходит в несколько раз меньше
      const to = new Int32Array(nv).fill(-1),
        from = new Uint32Array(nv);
      let k_ = 0;
      for (let t = 0; t < n; t++) {
        const a = I[t];
        if (to[a] < 0) {
          from[k_] = a;
          to[a] = k_++;
        }
        I[t] = to[a];
      }
      IX = k_ > 65535 ? I.slice(0, n) : Uint16Array.from(I.subarray(0, n));
      keep = (A, z) => {
        const B = new A.constructor(k_ * z);
        for (let j = 0; j < k_; j++) for (let c = 0; c < z; c++) B[j * z + c] = A[from[j] * z + c];
        return B;
      };
    }
    const g = new T.BufferGeometry(),
      put = (q, A, z, u) => A && g.setAttribute(q, new T.BufferAttribute(keep(A, z), z, u));
    put('position', P, 3);
    put('normal', N, 4, true);
    put('_ao', O, 1, true);
    put('uv', Q, 2);
    put('aC', C, 4, true);
    put('aS', S, 4, true);
    g.setIndex(new T.BufferAttribute(IX, 1));
    g.computeBoundingSphere();
    return g;
  }
  parts() {
    const L = [];
    const go = (o, h) => {
      if (h && !o.visible) return;
      for (const q of o.children) {
        if (!q.visible || q === this.skin?.g || q === this.skin?.sh || q === this.fr || q === this.sp || q === this.podR) continue;
        if (
          q.isMesh &&
          !q.isInstancedMesh &&
          q.geometry.attributes.normal &&
          !q.material.isShaderMaterial &&
          !q.material.isMeshBasicMaterial
        )
          L.push(q);
        go(q, 1);
      }
    };
    go(this.root, 0);
    return L;
  }
  prep() {
    if (this.sp) return;
    this.guts?.show(false);
    this.root.updateMatrixWorld(true);
    const ri = new T.Matrix4().copy(this.root.matrixWorld).invert(),
      bi = new T.Matrix4().copy(this.body.matrixWorld).invert(),
      A = this.parts(),
      cs = A.filter(o => o.castShadow);
    // низ кузова спереди и сзади: ниже асфальта он не опустится
    {
      const wh = new Set();
      for (const w of this.wheels) w.g.traverse(q => wh.add(q));
      const G = this.g,
        lo = [9, 0, 9, 0];
      const v = new T.Vector3(),
        m = new T.Matrix4();
      for (const o of A) {
        if (wh.has(o)) continue;
        m.multiplyMatrices(bi, o.matrixWorld);
        const g = o.geometry,
          { A: a, s, o: f, k } = rd(g.attributes.position),
          e = m.elements,
          ix = g.index?.array,
          n = ix ? g.index.count : g.attributes.position.count;
        for (let j = 0; j < n; j++) {
          const q = (ix ? ix[j] : j) * s + f,
            x = a[q] * k,
            y = a[q + 1] * k,
            z = a[q + 2] * k,
            Y = e[1] * x + e[5] * y + e[9] * z + e[13],
            Z = e[2] * x + e[6] * y + e[10] * z + e[14];
          if (Z > 0.3 && Y - Z * 0.02 < lo[0] - lo[1] * 0.02) {
            lo[0] = Y;
            lo[1] = Z;
          }
          if (Z < -0.3 && Y + Z * 0.02 < lo[2] + lo[3] * 0.02) {
            lo[2] = Y;
            lo[3] = Z;
          }
        }
      }
      this.lo = lo[0] < 9 && lo[2] < 9 ? lo : null;
    }
    if (cs.length) {
      this.sp = new T.Mesh(this.bake(cs, ri, 0, LOW ? 0.09 : 0.045), CarView.spm || (CarView.spm = new T.MeshBasicMaterial()));
      this.sp.castShadow = true;
      this.sp.visible = false;
      this.sp.layers.set(1);
      this.sp.frustumCulled = false;
      this.root.add(this.sp);
      this.csL = cs;
      for (const o of cs) o.castShadow = false;
    }
    if (this.lod) {
      const by = new Map(),
        rest = [];
      const gr = this.fst ? 0 : 1; // у новой машины дальняя ступень уже упрощена в её файле
      if (this.fst) for (const o of this.fst) o.matrixWorld.multiplyMatrices(this.body.matrixWorld, o.userData.m4);
      for (const o of this.fst || A) {
        const m = o.material;
        if (LOW) {
          // лёгкий режим: вся машина одной сеткой, стекло тёмное и непрозрачное, прозрачных колпаков фар нет
          if ((!m.transparent || (m.opacity > 0.3 && o.userData.k)) && !/^L\d_(drv|hlm|stw|arm|disc|caliper|[A-Z]k?(in|st|y))_/.test(o.userData.k || '')) rest.push(o);
        } else if (m === this.p1 || m === this.p2 || (m.transparent && m.opacity > 0)) {
          if (m.transparent && !o.userData.k) continue;
          (by.get(m) || by.set(m, []).get(m)).push(o);
        } else rest.push(o);
      }
      const g = (this.fr = new T.Group()),
        add = (q, m, o) => {
          const e = new T.Mesh(q, m);
          e.receiveShadow = true;
          e.layers.set(1);
          if (o) e.renderOrder = o.renderOrder;
          g.add(e);
        };
      for (const [m, L] of by) add(this.bake(L, bi, 1, 0.02 * gr), m, L[0]);
      const fm =
        this.fmt ||
        (this.fmt = fx(new T.MeshStandardMaterial(), {
          dyn: 1,
          key: 'farcar',
          u: { ...this.lpU },
          vp: 'attribute vec4 aC,aS;attribute float _ao;varying vec3 vC;varying vec3 vS;varying vec3 vLP;',
          v: [['#include <begin_vertex>', '#include <begin_vertex>\nvC=aC.rgb*aC.rgb*(.35+.65*_ao);vS=aS.xyz;vLP=position;']],
          fp: 'varying vec3 vC;varying vec3 vS;varying vec3 vLP;' + LAMPFN,
          f: [
            ['#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=vC;'],
            ['#include <roughnessmap_fragment>', 'float roughnessFactor=vS.x;'],
            ['#include <metalnessmap_fragment>', 'float metalnessFactor=vS.y;'],
            [
              '#include <emissivemap_fragment>',
              'if(vS.z>.3){float nv=clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);vec3 dc=diffuseColor.rgb;totalEmissiveRadiance+=lampE(vLP,nv,vS.z>.6?0.:1.,length(vViewPosition)*.0011,1.,(vS.z>.45&&vS.z<.6)||vS.z>.85?0.:1.,dc);diffuseColor.rgb=dc;}',
            ],
          ],
        }));
      add(this.bake(rest, bi, 2, LOW ? 0.04 : 0.022 * gr), fm);
      if (LOW) add(this.bake(rest, bi, 2, 0.1), fm); // ещё грубее для тех, кто дальше трёх десятков метров: там машина уже в полсотни точек
      g.visible = false;
      this.body.add(g);
      const hs = new Set(A);
      for (const w of this.wheels)
        w.g.traverse(q => {
          if (q.isMesh) hs.add(q);
        });
      this.frL = [...hs];
      this.fOn = false;
    }
  }
  unprep() {
    this.setFar(false);
    this.stale = 1;
    if (this.sp) {
      this.root.remove(this.sp);
      this.sp.geometry.dispose();
      this.sp = null;
      for (const o of this.csL) o.castShadow = true;
    }
    if (this.fr) {
      for (const m of this.fr.children) m.geometry.dispose();
      this.body.remove(this.fr);
      this.fr = null;
    }
  }
  setFar(on) {
    if (!this.fr || on === this.fOn) return;
    this.fOn = on;
    this.fr.visible = on;
    for (const o of this.frL) {
      if (on) {
        if (o.layers.mask) {
          o.userData.lm = o.layers.mask;
          o.layers.mask = 0;
        }
      } else if (o.userData.lm) o.layers.mask = o.userData.lm;
    }
  }
  detail(D) {
    D /= CarView.ld || 1;
    if (!this.sp && !CarView.mq) {
      CarView.mq = 1;
      this.prep();
    }
    let op = 0;
    for (const k in this.pn) if (this.pn[k].st) op = this.X && (k == 'h' || k == 't') ? 100 : op || 1;
    const on = !CarView.raw && (this.lod > 0 || !!CarView.race); // raw: для проверки, рисовать деталями
    if (on && (!this.skin || this.stale) && !CarView.mq) {
      CarView.mq = 1;
      this.merge();
    }
    let f = false;
    if (this.fr) {
      const ok = !this.own.size && !op;
      f = D > (ok ? (this.fOn ? 15 : 18) : this.fOn ? 23 : 27) && !(this.mz.value < 1.6);
      this.setFar(f);
      if (LOW && f) {
        const [a, b] = this.fr.children;
        b.visible = !(a.visible = D * CarView.ld < (b.visible ? 28 : 32));
      }
    }
    if (this.skin) {
      this.skin.show(on && !this.stale, f);
      if (on && !f) this.skin.tick();
    }
    this.guts?.see(D, op, f, !!CarView.race, CarView.cp || this.root.position);
    // мотор виден, только когда крышки нет
    if (!f && (op !== this.op || this.far !== D > 70)) {
      this.op = op;
      this.far = D > 70;
      for (const m of this.sm || []) m.visible = !this.far;
      const lid = this.X ? op >= 100 : op; // у новых машин мотор нужен, только когда сорвана крышка
      for (const m of this.bay || []) m.visible = !!lid && !this.far;
      // пока видно мотор, тёмные перегородки под крышкой спрятаны
      if (this.X && this.bay && this.fil) {
        const on = !!lid && !this.far;
        for (const o of this.fil) o.visible = !on;
        this.skin?.hide(this.fil, on);
      }
    }
  }
  // расшатанные панели хлопают на ходу
  flap(c, dt) {
    const v = Math.abs(c.speed || 0);
    for (const k in this.pn) {
      const e = this.pn[k];
      if (e.st != 1) continue;
      e.t += dt;
      const n = Math.sin(e.t * 23) * 0.6 + Math.sin(e.t * 37 + 1) * 0.4,
        q = Math.min(1, v / 45),
        R = e.g.rotation,
        S = Math.min(1, dt * 7);
      let a;
      if (k == 'h') {
        a = 0.07 + q * (0.13 + 0.07 * n) + (v > 58 ? 0.22 : 0) + Math.min(1.05, (e.wt || 0) * 0.62);
        e.a += (a - e.a) * S;
        R.x = -e.a;
      } else if (k == 't') {
        a = 0.06 + q * (0.1 + 0.06 * n);
        e.a += (a - e.a) * S;
        R.x = e.a;
      } else if (k == 'l' || k == 'r') {
        a = 0.1 + q * 0.05 * n + Math.max(0, (k == 'l' ? 1 : -1) * (c.ay || 0) * 0.03);
        e.a += (a - e.a) * S;
        R.y = k == 'l' ? -e.a : e.a;
      } else if (k == 'b' || k == 'u') {
        a = 0.085 + q * 0.028 * n;
        e.a += (a - e.a) * S;
        R.z = k == 'b' ? e.a : -e.a;
      } else {
        e.a += (0.1 + q * 0.07 * n - e.a) * S;
        R.z = k == 'm' ? -e.a : e.a;
      }
    }
  }
  // пятна света одной стороны (для ореола): [x (0 у полосы во всю ширину), y, z, полуширина, полувысота], крупное первым. r 1 сзади, 0 спереди
  lampGlow(r) {
    const k = r ? '_lr' : '_lf';
    if (this.g[k]) return this.g[k];
    let mt = [r ? this.brk : this.head];
    const X = Object.values(this.lpX).filter(m => m.userData.lx & (r ? 1 : 2)), // своей лампы в сетке нет: глубину берём у колпака
     
      T3 = [],
      p = new T.Vector3(),
      inv = new T.Matrix4(),
      a = new T.Matrix4();
    this.body.updateMatrixWorld(true);
    inv.copy(this.body.matrixWorld).invert();
    const go = o => {
      if (!o.isMesh || !o.material || !mt.includes(o.material) || o.isInstancedMesh || (this.podG && o.parent === this.podG)) return;
      const q = o.geometry.attributes.position,
        I = o.geometry.index;
      a.multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0, n = I ? I.count : q.count; i < n; i++) {
        p.fromBufferAttribute(q, I ? I.getX(i) : i).applyMatrix4(a);
        T3.push(p.x, p.y, p.z);
      }
    };
    this.body.traverse(go);
    if (!T3.length && X.length) (mt = X), this.body.traverse(go);
    return (this.g[k] = lampGlow(this.cfg.id, r, T3, this.g));
  }
  lampBox(r) {
    return this.lampGlow(r)[0];
  }
  // подъёмные фары: to 1 открыть, 0 закрыть. У разбитой машины они остаются как были, без капота прячутся
  pods(to, dt) {
    const k = (this.podK += Math.max(-dt * 1.6, Math.min(dt * 1.6, to - this.podK)));
    this.podR.visible = k > 0.002 && !this.far && !(this.pn.h?.st > 0);
    if (this.podR.visible) this.podG.rotation.x = -this.g.pod[2] * k * k * (3 - 2 * k);
  }
  // k рисунок, c его цвет, s регуляторы из стиля машины (ls, lz, ly, la, lm)
  livery(k, c, s) {
    this.lv.value.x = k;
    this.lc.value.setHex(c);
    livSet(this.lvU, k, (this.lvS = s));
    this.setNum(this.num);
  }
  // номер на бортах меняется на готовой машине; цвет цифр выбирается по тому, что под ними: краска или второй цвет рисунка
  setNum(n) {
    const c = this.p1.color,
      id = this.cfg.id,
      q = String(n ?? (id == 'K' ? '63' : '')),
      lum = c => c.r * 0.3 + c.g * 0.6 + c.b * 0.1,
      k = this.lv.value.x,
      a = lum(c),
      b = lum(this.lc.value),
      of = v => (id == 'K' || id == 'S' ? '#f2f0ea' : v > 0.18 ? '#0c0d0f' : '#f2f0ea'),
      ink = of(k == 9 ? (a + b) / 2 : a),
      inkT = of(k == 9 ? (a + b) / 2 : k == 3 || k == 14 ? b : a);
    if (q === this.num && ((ink === this.ink && inkT === this.inkT) || !q)) return;
    this.num = q;
    this.ink = ink;
    this.inkT = inkT;
    const t = this.tD.value;
    this.tD.value = decal(id, q, ink, this.lod ? 0.5 : 1, undefined, this.X ? this.g : undefined, inkT);
    t.dispose();
    livNum(this.lvU, q, RNUM[id] || this.g.rn, RTOP[id] || this.g.rt);
  }
  // раскраска, нарисованная на кузове с завода: её видно, пока игрок не выбрал «Своя окраска»
  bare(on) {
    if (!this.X?.tex || !this.g.pat || !this.p1.map === !!on) return;
    for (const m of this.stk || []) m.visible = !on;
    this.p1.map = on ? null : this.X.tex;
    this.p1.needsUpdate = true;
  }
  // живой полёт: кузов отрывается от подвески, колёса повисают, машина кренится за рулём и оседает на пружины при посадке
  flight(c, dt) {
    const F =
      this.fl_ || (this.fl_ = { A: 0, y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, w: [0, 0, 0, 0], t: 0, air: 0, va: 0, ph: Math.random() * 9 });
    dt = Math.min(dt, 0.04);
    if (c.wr || (dt <= 0 && !F.t)) {
      F.A = F.y = F.p = F.r = F.vy = F.vp = F.vr = 0;
      F.w.fill(0);
      F.air = 0;
      return F;
    }
    const up = (c.air || 0) > 0.04,
      tr = c.rl || c.fp,
      sp = Math.min(1, Math.abs(c.speed || 0) / 40);
    F.t += dt;
    if (up && !F.air) {
      F.vy += 0.55 * sp;
      F.vp -= 0.55 * sp;
      F.vr += (c.ay || 0) * 0.012 + (Math.random() - 0.5) * 0.35 * sp;
      F.ds = 0;
    }
    if (!up && F.air > 0.1) {
      const k = Math.min(1, Math.abs(F.va) / 11) * Math.min(1, F.air * 2.4);
      F.vy -= 0.35 + 1.5 * k;
      F.vp += (0.35 + 1.5 * k) * (c.rp > 0 ? 1 : -1) * 0.8 + F.p * 2;
      F.vr += F.r * 5 + (Math.random() - 0.5) * 0.8 * k;
      F.w[0] = F.w[1] = 0.05 * k;
      F.w[2] = F.w[3] = 0.03 * k;
    }
    F.air = up ? F.air + dt : 0;
    if (up) F.va = c.va || 0;
    F.A += ((up ? 1 : 0) - F.A) * Math.min(1, dt * (up ? 9 : 11));
    const T_ = F.t + F.ph,
      g = up && !tr ? 1 : 0,
      tp = g * ((c.brk || 0) * 0.13 - (c.thr || 0) * 0.045 + Math.sin(T_ * 2.3) * 0.022 * sp),
      tr_ = g * Math.max(-0.24, Math.min(0.24, -(c.steer || 0) * 0.75 - (c.r || 0) * 0.05 + Math.sin(T_ * 1.7 + 1) * 0.028 * sp));
    const K = up ? 26 : 120,
      C = up ? 5.2 : 7.4,
      Kr = up ? 15 : 95,
      n = dt > 0.02 ? 2 : 1,
      h = dt / n;
    for (let i = 0; i < n; i++) {
      F.vy += ((up ? 0.045 : 0) - F.y) * K * h - F.vy * C * h;
      F.y += F.vy * h;
      F.vp += (tp - F.p) * Kr * h - F.vp * C * 0.9 * h;
      F.p += F.vp * h;
      F.vr += (tr_ - F.r) * Kr * h - F.vr * C * 0.9 * h;
      F.r += F.vr * h;
    }
    F.y = Math.max(-0.075, Math.min(0.1, F.y));
    F.p = Math.max(-0.2, Math.min(0.2, F.p));
    F.r = Math.max(-0.26, Math.min(0.26, F.r));
    for (let i = 0; i < 4; i++) {
      const q = up ? -0.115 - 0.022 * Math.sin(T_ * 9 + i * 2) : 0;
      F.w[i] += (q - F.w[i]) * Math.min(1, dt * (up ? 10 + (i % 2) * 3 : 20));
    }
    return F;
  }
  sync(c, y, f, first, dt = 1 / 60) {
    const h = c.yaw + (c.sp360 || 0), // sp360: разворот на 360 градусов, сама машина при этом едет прямо
      Fl = this.flight(c, first ? 0 : dt),
      X = Math.sin(h),
      Z = Math.cos(h),
      al = c.alt || 0,
      fl = al > 0.3 ? Math.max(0.15, 1 - al * 0.5) : 1,
      sl = f.ty * fl,
      bk = f.bank * fl,
      G = this.g;
    const lx = f.tz,
      lz = -f.tx;
    const up = CarView.u.set(-(f.tx * sl + lx * bk), 1, -(f.tz * sl + lz * bk)).normalize();
    const fw = CarView.f
      .set(X, 0, Z)
      .addScaledVector(up, -(X * up.x + Z * up.z))
      .normalize();
    const lf = CarView.l.crossVectors(up, fw);
    this.prev.copy(this.root.matrixWorld);
    this.m.makeBasis(lf, up, fw);
    this.root.quaternion.setFromRotationMatrix(this.m);
    if (c.rp) this.root.rotateX(c.rp);
    this.root.position.set(c.x, y, c.z);
    const fR = Fl.r * Fl.A,
      fP = Fl.p * Fl.A;
    if (c.rl || c.fp || Math.abs(fR) + Math.abs(fP) > 0.0005) {
      const q = CarView.q || (CarView.q = new T.Vector3());
      q.set(0, 0.6, 0).applyQuaternion(this.root.quaternion);
      this.root.position.add(q);
      if (c.rl || fR) this.root.rotateZ((c.rl || 0) + fR);
      if (c.fp || fP) this.root.rotateX(-(c.fp || 0) + fP);
      q.set(0, 0.6, 0).applyQuaternion(this.root.quaternion);
      this.root.position.sub(q);
    }
    this.le = 0;
    if (!c.wr && !c.rl && !c.fp) {
      const e = Math.abs(Math.sin((c.rpe || 0) + fP)) * 1.5 + Math.abs(Math.sin(fR)) * 0.9 - Math.max(0, c.cl || 0);
      if (e > 0) {
        this.root.position.y += e;
        this.le = e;
      }
    }
    if (c.wr) {
      const q = c.wr.q,
        p = c.wr.p;
      this.root.quaternion.set(q[0], q[1], q[2], q[3]);
      CarView.u.set(0, 0.52, 0).applyQuaternion(this.root.quaternion);
      this.root.position.set(p[0] - CarView.u.x, p[1] - CarView.u.y, p[2] - CarView.u.z);
    }
    // под каждым колесом своя высота: бордюр, перелом, настил. Машина ложится на дорогу всеми четырьмя
    const near_ =
      CarView.gv &&
      !c.wr &&
      !c.rl &&
      !c.fp &&
      (this === CarView.me || (CarView.cp && CarView.cp.distanceToSquared(this.root.position) < 6400));
    if (near_ && (c.cl || 0) < 0.5) {
      const E = this.cf || (this.cf = { y: 0, p: 0, r: 0, h: [0, 0, 0, 0] }),
        k = 1 - Math.min(1, (c.cl || 0) * 2),
        R0 = this.root,
        Y0 = R0.position.y,
        U_ = CarView.uu || (CarView.uu = new T.Vector3()),
        w4 = this.wheels,
        h = E.h;
      for (let i = 0; i < 4; i++) {
        U_.set(w4[i].x, 0, w4[i].z).applyQuaternion(R0.quaternion);
        const g = CarView.gv(c.x + U_.x, c.z + U_.z, Y0 + U_.y);
        h[i] = Math.max(-0.45, Math.min(0.55, g - (Y0 + U_.y)));
      }
      const f = (h[0] + h[1]) / 2,
        b = (h[2] + h[3]) / 2,
        wb = w4[0].z - w4[2].z,
        L_ = (h[0] * (w4[0].x > 0) + h[1] * (w4[1].x > 0) + h[2] * (w4[2].x > 0) + h[3] * (w4[3].x > 0)) / 2,
        R_ = (h[0] + h[1] + h[2] + h[3]) / 2 - L_,
        tw = w4[0].x * (w4[0].x > 0 ? 1 : -1) * 2,
        zc = (w4[0].z * b - w4[2].z * f) / wb,
        q = first ? 1 : Math.min(1, dt * 22);
      E.y += (zc * k - E.y) * q;
      E.p += (Math.max(-0.3, Math.min(0.3, (b - f) / wb)) * k - E.p) * q;
      E.r += (Math.max(-0.2, Math.min(0.2, (L_ - R_) / tw)) * k - E.r) * q;
      R0.position.y += E.y;
      R0.rotateX(E.p);
      R0.rotateZ(E.r);
    } else if (this.cf) this.cf.y = this.cf.p = this.cf.r = 0;
    this.blob.visible = !c.wr && al < 0.5;
    this.nm.uniforms.k.value = (c.wr || al > 1.4 ? 0 : 1 - al * 0.6) * (this.nK ?? 1);
    if (this.nl.visible && this.nm.uniforms.md.value > 0 && this.ntm) {
      const u = this.nm.uniforms,
        m = 0.5 + 0.5 * Math.sin(U.time.value * 2.2);
      this.ntm.color.copy(u.c0.value).lerp(u.c1.value, m).multiplyScalar(2.2);
    }
    const u0 = (G.up || 0) - (this.low || 0);
    if (c.wr) {
      this.body.rotation.set(0, 0, 0);
      this.body.position.y = u0;
    } else {
      this.body.rotation.set(c.pitch * (G.R > 0.4 ? 1.5 : 1), 0, c.roll * (G.R > 0.4 ? 1.7 : 1));
      this.body.position.y = c.heave + u0 + Fl.y;
      this.body.rotation.x += Fl.p * (1 - Fl.A) * 0.6;
      this.body.rotation.z += Fl.r * (1 - Fl.A) * 0.45;
    }
    if (!c.wr) {
      // крыло: на торможении встаёт стеной, под нитро ложится плашмя
      const v = Math.abs(c.speed || 0),
        wa = c.brk > 0.2 && v > 14 ? -0.62 * Math.min(1, v / 40) : c.nosOn ? 0.15 : v > 30 ? -0.1 : 0;
      this.wa = (this.wa || 0) + (wa - (this.wa || 0)) * Math.min(1, dt * 9);
      if (!this.real && this.cfg.id == 'C' && this.pn.w && !this.pn.w.st) {
        const g = this.pn.w.g;
        g.rotation.x = -this.wa;
        g.position.y = this.pn.w.o.y + Math.max(0, -this.wa) * 0.07;
      }
      // рывок: машина приседает на корму при включении нитро и клюёт, когда оно кончилось
      if (!!c.nosOn != !!this.nw) {
        this.nw = c.nosOn;
        this.sv = (this.sv || 0) + (c.nosOn ? (c.nosM == 2 ? -1.25 : -0.8) : 0.45);
        if (c.nosOn) this.fire = c.nosM == 2 ? 2.2 : 1.7;
      }
      this.sv = (this.sv || 0) + (-(this.sq || 0) * 170 - (this.sv || 0) * 11) * Math.min(dt, 0.03);
      this.sq = (this.sq || 0) + this.sv * Math.min(dt, 0.03);
      this.body.rotation.x += this.sq;
      this.body.position.y += this.sq * 0.35;
      if (this.hop > 0) {
        this.hop -= dt;
        const q = 1.1 - this.hop;
        this.body.position.y -= 0.07 * Math.exp(-4.2 * q) * Math.sin(q * 15);
        this.body.rotation.x += 0.018 * Math.exp(-4 * q) * Math.sin(q * 13);
      }
    }
    // кузов не садится на шины: над каждым колесом остаётся не меньше, чем позволяет арка
    if (this.real && !c.wr) {
      const b = this.body,
        sx = Math.sin(b.rotation.x),
        sz = Math.sin(b.rotation.z);
      let m = 9;
      for (const w of this.wheels) m = Math.min(m, b.position.y + w.x * sz - w.z * sx - Math.max(0, w.g.position.y - w.R));
      const lim = (this.g.up || 0) - (this.g.tr ?? 0.028);
      if (m < lim) b.position.y += lim - m;
    }
    if (!c.wr && this.lo) {
      const L = this.lo,
        rx = this.body.rotation.x,
        by = this.body.position.y,
        s = Math.sin(rx + (c.rl || c.fp ? 0 : (c.rpe || 0) + fP)),
        a =
          Math.min(L[0] - L[1] * s, L[2] - L[3] * s) +
          by +
          this.le +
          Math.max(0, c.cl || 0) -
          Math.abs(Math.sin(this.body.rotation.z + fR)) * 0.8,
        m = clp(Math.min(L[0], L[2]) + u0, 0.012, 0.03);
      this.scrp = 0;
      if (a < m) {
        const q = m - a;
        this.body.position.y += q;
        if ((c.cl || 0) < 0.05) this.scrp = q;
      }
    }
    if (this.mz.value < 2) this.mz.value += dt * (this.mzv || 1.4);
    if (this.pipM) {
      this.ph2 = Math.max(0, Math.min(1, (this.ph2 || 0) + dt * (c.nosOn ? 0.9 : c.thr > 0.8 ? -0.12 : -0.4)));
      this.pipM.emissiveIntensity = this.ph2 * this.ph2 * 1.6;
    }
    const wy = c.wy,
      k = c.steer,
      gvw = near_ && (c.cl || 0) < 0.12 && this.cf;
    this.wheels.forEach((w, i) => {
      const fr = i < 2,
        wb = w.z;
      let a = 0;
      if (fr && Math.abs(k) > 0.001) {
        const R = 2.975 / Math.tan(k);
        a = Math.atan(2.975 / (R - w.x));
      }
      // у настоящей машины свой предельный угол: дальше шина задела бы крыло
      if (G.st) a = clp(a, -G.st, G.st);
      w.s.rotation.y = a;
      const om = ((c.om ? c.om[i] : c.speed / 0.362) * 0.362) / w.R;
      w.r = (w.r + om * dt) % TAU;
      w.sp.rotation.x = w.r * w.sg;
      w.g.position.y = w.R + Math.max((c.cl || 0) > 0.05 ? -0.2 : -0.012, (wy ? wy[i] : 0) + Fl.w[i]);
      if (gvw) {
        const U_ = CarView.uu.set(w.x, 0, w.z).applyQuaternion(this.root.quaternion),
          e =
            CarView.gv(this.root.position.x + U_.x, this.root.position.z + U_.z, this.root.position.y + U_.y) -
            (this.root.position.y + U_.y);
        w.g.position.y = w.R + Math.max(w.g.position.y - w.R, Math.min(0.17, e) - 0.012);
      }
      w.cam.rotation.z = (fr ? -0.028 : -0.02) * -w.sg + c.roll * 0.55;
      const v = Math.min(1, Math.max(0, (Math.abs(om) - 34) / 38));
      w.b.visible = v > 0.02;
      for (const s of w.sk) s.visible = v < 0.98;
      if (!i || i == 2) this.bv = v;
    });
    this.blurM.opacity = this.bv;
    // у машины со своим салоном руль крутится вокруг своей колонки
    if (G.sta) this.steer.quaternion.setFromAxisAngle(this.sta || (this.sta = new T.Vector3(...G.sta).normalize()), k * 4);
    else {
      this.steer.quaternion.setFromAxisAngle(this.isC ? AXC : AXN, k * (this.isC ? 5.2 : 4));
      if (!this.isC) this.steer.rotateX(-0.34);
    }
    if (this.arms) this.hold(k);
    if (this.hlm.visible) this.hlm.rotation.z = Math.max(-0.2, Math.min(0.2, (c.ay || 0) * -0.006));
    if (this.dsc) {
      this.heat = Math.max(0, Math.min(1, (this.heat || 0) + dt * (c.brk * Math.abs(c.speed || 0) * 0.022 - 0.28)));
      this.dsc.emissiveIntensity = this.heat * this.heat * 3.2;
    }
    if (this.lb) {
      const q = (U.time.value * 3.2 + this.ph) % 1;
      this.lb[0].color.setRGB(...(q < 0.5 && (q * 8) % 1 < 0.6 ? [9, 0.12, 0.1] : [0.25, 0.01, 0.01]));
      this.lb[1].color.setRGB(...(q >= 0.5 && (q * 8) % 1 < 0.6 ? [0.12, 0.5, 11] : [0.01, 0.02, 0.3]));
      this.lg.color.setRGB(q < 0.5 ? 0.42 : 0.02, 0.02, q >= 0.5 ? 0.55 : 0.02);
    }
    if (this.podR) this.pods(c.wr || this.burn.value > 0.5 ? this.podK : U.night.value > 0.3 ? 1 : 0, dt);
    {
      // габарит, тормоз, задний ход, фары
      const m = this.lpU.lpM.value,
        dead = this.burn.value > 0.5,
        rv = c.gear < 0,
        bk = (rv ? c.thr : c.brk) > 0.08 ? 1 : 0,
        q = Math.min(1, dt * 22);
      const nt = Math.min(1, U.night.value * 1.6);
      m.x = dead ? 0 : 0.1 + 1.2 * nt; // днём габариты почти погашены: видно стекло и его глубину
      this.lpU.lpK.value.z = nt; // днём ближний свет слабее, дневные полосы как были
      m.y = dead ? 0 : m.y + (bk - m.y) * q;
      m.z = dead || !rv ? 0 : 1;
      this.head.emissiveIntensity = 1; // заставка гаража приглушает фары именно этим числом
      m.w = c.wr || dead ? 0 : c.dmg > 0.55 ? (Math.random() < 0.12 ? 0.2 : 0.8) : 1;
    }
    if (c.pop > 0) {
      this.fire = Math.max(this.fire, c.pop);
      c.pop = 0;
    }
    this.fire = Math.max(0, this.fire - dt * (this.fire > 0.5 ? 4.2 : 3));
    this.nb += ((c.nosOn ? 1 : 0) - this.nb) * Math.min(1, dt * 10);
    this.nv += ((c.nosOn && c.nosM == 2 ? 1 : 0) - this.nv) * Math.min(1, dt * 10);
    if (c.nosOn) this.fire = Math.max(this.fire, c.nosM == 2 ? 1.2 : 0.92);
    const p = (this.fp = this.fire * (0.86 + 0.07 * Math.sin(U.time.value * 43) + 0.05 * Math.sin(U.time.value * 97)));
    this.gl.material.color.setRGB(
      1 - 0.8 * this.nb + 0.55 * this.nv,
      0.42 + 0.1 * this.nb - 0.42 * this.nv,
      0.11 + 1.1 * this.nb + 0.3 * this.nv,
    );
    this.flame.visible = p > 0.01 && !(this.pn[this.worn?.ex ? 'u' : G.on?.[1]]?.st == 2); // трубы улетели вместе с бампером: огню выходить неоткуда
    this.gl.visible = p > 0.01 && al < 1 && !CarView.race; // в гонке дорогу освещает слой эффектов
    this.gl.material.opacity = p * 0.75;
    this.flap(c, dt);
    // остальные детали встанут на место перед самой отрисовкой, здесь нужны только кузов и колёса игрока
    this.body.updateWorldMatrix(true, false);
    if (!this.lod)
      this.wheels.forEach((w, i) => {
        if (w.gone || c.wr) this.uWh.value[i].makeScale(0, 0, 0).setPosition(9, 9, 9);
        else {
          w.cam.updateWorldMatrix(true, false);
          this.uWh.value[i].copy(w.cam.matrixWorld).invert();
        }
      });
    this.uB.value.copy(this.body.matrixWorld).invert();
    if (first) this.prev.copy(this.root.matrixWorld);
  }
  // неон: два цвета, режим (0 ровный, 1 волна, 2 дыхание), яркость
  neon(a, b = a, md = 0, k = 1) {
    const on = a != null && a !== 0 && a !== false;
    this.nl.visible = this.nt.visible = on;
    if (!on) return;
    const u = this.nm.uniforms;
    for (const [q, h] of [
      [u.c0, a],
      [u.c1, b ?? a],
    ]) {
      q.value.setHex(h);
      const m = Math.max(q.value.r, q.value.g, q.value.b, 0.001);
      q.value.multiplyScalar(1.5 / m);
    }
    u.md.value = md;
    this.nK = k;
    this.ntm?.color.copy(u.c0.value).multiplyScalar(2.2);
  }
  // своя надпись на номере
  setPlate(t) {
    if (!this.plate || !this.plate[3]) return;
    const [c, x, d, tx] = this.plate,
      s =
        String(t || '')
          .trim()
          .toUpperCase()
          .slice(0, 9) || d;
    x.fillStyle = '#eceae2';
    x.fillRect(16, 16, 370, 80);
    x.fillStyle = '#111';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = '800 92px ' + FNT;
    x.fillText(s, 202, 60, 350);
    tx.needsUpdate = true;
  }
  // мелочи, которые ставятся точно на кузов лучом: номерной знак, дворники, антенна, замки капота
  // приборная панель: козырёк, круглые приборы, дефлекторы, экран с картой
  cockpit(p, M) {
    const S =
      CarView.ckT ||
      (CarView.ckT = (() => {
        const mk = (w, h, f) => {
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          f(c.getContext('2d'));
          const t = new T.CanvasTexture(c);
          t.colorSpace = T.SRGBColorSpace;
          t.anisotropy = 8;
          return t;
        };
        const dial = (v, t, col) =>
          mk(256, 256, x => {
            const g = x.createRadialGradient(128, 128, 10, 128, 128, 126);
            g.addColorStop(0, '#15181c');
            g.addColorStop(1, '#050607');
            x.fillStyle = g;
            x.beginPath();
            x.arc(128, 128, 126, 0, 7);
            x.fill();
            for (let i = 0; i <= 20; i++) {
              const a = 2.35 + (i / 20) * 4.71,
                b = i % 5 == 0;
              x.strokeStyle = i > 16 ? '#ff3a2a' : '#e9e6dc';
              x.lineWidth = b ? 6 : 3;
              x.beginPath();
              x.moveTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
              x.lineTo(128 + Math.cos(a) * (b ? 88 : 98), 128 + Math.sin(a) * (b ? 88 : 98));
              x.stroke();
            }
            x.fillStyle = '#b9b6ac';
            x.font = '700 24px sans-serif';
            x.textAlign = 'center';
            x.fillText(t, 128, 186);
            const a = 2.35 + v * 4.71;
            x.strokeStyle = col;
            x.lineWidth = 7;
            x.beginPath();
            x.moveTo(128 - Math.cos(a) * 18, 128 - Math.sin(a) * 18);
            x.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
            x.stroke();
            x.fillStyle = '#24282d';
            x.beginPath();
            x.arc(128, 128, 15, 0, 7);
            x.fill();
          });
        const nav = mk(512, 300, x => {
          x.fillStyle = '#0b1016';
          x.fillRect(0, 0, 512, 300);
          x.strokeStyle = '#1d2833';
          x.lineWidth = 9;
          for (let i = 0; i < 9; i++) {
            x.beginPath();
            x.moveTo(i * 70 - 40, 0);
            x.lineTo(i * 70 + 30, 300);
            x.stroke();
            x.beginPath();
            x.moveTo(0, i * 48 - 20);
            x.lineTo(512, i * 48 + 14);
            x.stroke();
          }
          x.strokeStyle = '#2aa8ff';
          x.lineWidth = 11;
          x.lineJoin = 'round';
          x.beginPath();
          x.moveTo(250, 300);
          x.lineTo(238, 190);
          x.lineTo(330, 160);
          x.lineTo(310, 60);
          x.lineTo(420, 0);
          x.stroke();
          x.fillStyle = '#fff';
          x.beginPath();
          x.moveTo(250, 214);
          x.lineTo(268, 258);
          x.lineTo(250, 248);
          x.lineTo(232, 258);
          x.fill();
          x.fillStyle = 'rgba(8,11,15,.86)';
          x.fillRect(0, 0, 150, 300);
          x.fillStyle = '#e9e6dc';
          x.font = '800 42px sans-serif';
          x.fillText('17 км', 18, 62);
          x.font = '600 22px sans-serif';
          x.fillStyle = '#8a949e';
          x.fillText('FIRELAP', 18, 96);
          x.fillStyle = '#3fe07a';
          x.fillRect(18, 250, 96, 8);
        });
        return { a: dial(0.42, '°C', '#ff5a2e'), b: dial(0.66, 'БАР', '#ff5a2e'), nav };
      })());
    const em = t =>
        fx(new T.MeshStandardMaterial({ color: 0x020202, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.95, roughness: 0.25 }), {
          key: 'std',
        }),
      G = new T.Group(),
      add = (g, m, x, y, z) => {
        const o = new T.Mesh(g, m);
        o.position.set(x, y, z);
        o.layers.set(1);
        o.receiveShadow = true;
        G.add(o);
        return o;
      };
    this.ck = G;
    G.position.copy(p.position);
    G.rotation.copy(p.rotation);
    this.body.add(G);
    const soft = M.trim,
      chr = M.chrome;
    const hood = new T.CylinderGeometry(0.185, 0.2, 0.15, 28, 1, false, -1.45, 2.9).rotateX(-Math.PI / 2).scale(1.12, 0.31, 1);
    add(hood, soft, 0, 0.03, -0.05);
    add(new T.BoxGeometry(0.4, 0.12, 0.03), soft, 0, 0.0, -0.035);
    {
      const w = add(new T.PlaneGeometry(1.5, 0.62), M.inner, -p.position.x * -1 * 0, -0.42, -0.1);
      w.position.x = p.position.x;
      w.rotation.x = 0.25;
    }
    for (const [e, t] of [
      [-1, S.a],
      [1, S.b],
    ]) {
      add(new T.CircleGeometry(0.036, 28), em(t), e * 0.13, -0.006, 0.004);
      add(new T.TorusGeometry(0.038, 0.0042, 8, 32), chr, e * 0.13, -0.006, 0.005);
    }
    const sd = p.position.x > 0 ? 1 : -1;
    const cx = sd * (Math.abs(p.position.x) + 0.075);
    if (Math.abs(p.position.x) > 0.2) {
      const s = new T.Group();
      s.position.set(cx, -0.035, 0.0);
      s.rotation.y = -sd * 0.16;
      G.add(s);
      const pl = (g, m, z) => {
        const o = new T.Mesh(g, m);
        o.position.z = z;
        o.layers.set(1);
        s.add(o);
      };
      pl(new T.BoxGeometry(0.255, 0.158, 0.018), soft, -0.006);
      pl(new T.PlaneGeometry(0.238, 0.14), em(S.nav), 0.0045);
    }
    for (const x of [-0.245, 0.245]) {
      const r = add(new T.TorusGeometry(0.034, 0.006, 8, 26), chr, x, -0.055, -0.004);
      add(new T.CircleGeometry(0.033, 20), M.gap, x, -0.055, -0.006);
      for (let q = -2; q <= 2; q++)
        add(new T.BoxGeometry(0.06 * Math.sqrt(1 - q * q * 0.18), 0.0028, 0.01), soft, x, -0.055 + q * 0.012, 0.0);
    }
  }
  trimUp(K, G) {
    this.root.updateMatrixWorld(true);
    const L = [];
    this.body.traverse(o => {
      if (o.isMesh && o.geometry.index && !/drv|hlm|arm|stw/.test(o.userData.k || '')) L.push(o);
    });
    const V = (x, y, z) => new T.Vector3(x, y, z),
      hit = (a, d, re) => {
        const h = rayHit(L, V(...a), V(...d));
        return h && (!re || re.test(h.object.userData.k || '')) ? h : null;
      };
    // экран приборов ложится на само торпедо: луч из-за руля вперёд
    if (this.scr && !G.scr) {
      const c = G.stc || G.drv,
        o = V(c[0], c[1] + 0.07, c[2] + 0.02),
        d = V(0, -0.12, 1).normalize();
      const h = G.sc != null ? { distance: G.sc } : rayHit(
        L.filter(q => !/^L\d_.?st_/.test(q.userData.k || '')),
        o,
        d,
      );
      const far = Math.min(h ? h.distance - 0.012 : 0.2, 0.26);
      this.scr.position.copy(o).addScaledVector(d, far);
    }
    const M = shared,
      B = (w, h, d, m, p, q) => {
        const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
        o.position.copy(p);
        if (q) o.quaternion.copy(q);
        o.layers.set(1);
        o.castShadow = true;
        this.body.add(o);
        return o;
      },
      rod = (a, b, r, m) => {
        const d = b.clone().sub(a),
          o = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 7), m);
        o.position.copy(a).addScaledVector(d, 0.5);
        o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
        o.layers.set(1);
        o.castShadow = true;
        this.body.add(o);
      };
    let py = 0;
    const PT = {
        [K.id]: K.pl || 'К 000 РУ',
        C: 'В 007 ХХ',
        M: 'Г 808 РМ',
        R: 'И 043 РС',
        T: 'М 444 ДВ',
        K: 'Л 063 ЧК',
        S: 'П 0202',
        G: 'С 031 ТЛ',
        D: 'Д 086 РФ',
        L: 'К 024 ЛМ',
        H: 'Б 666 НД',
        P: 'Т 500 ЯГ',
        A: 'А 012 ВР',
        W: 'Т 016 ТН',
        X: 'П 001 РК',
        O: 'К 070 МД',
      };
    py = {
        C: 0.335,
        G: 0.335,
        A: 0.335,
        W: 0.335,
        X: 0.335,
        L: 0.335,
        M: 0.46,
        R: 0.52,
        T: 0.8,
        K: 0.44,
        S: 0.47,
        D: 0.42,
        O: 0.71,
        H: 0.6,
        P: 0.66,
      }[K.id];
    if (this.real) py = G.plate;
    if (py) {
      // у новых машин место номера и экрана найдено при сборке файла: лучи по сотне тысяч граней были бы рывком в гараже
      const h = G.pp != null ? { point: V(0, py, G.pp) } : hit([0, py, -6], [0, 0, 1]);
      if (h && this.real && G.pp == null) {
        // номер стоит перед всем, что есть в его прямоугольнике: шильдики и рёбра его не протыкают
        const k = G.ps || 1;
        for (const x of [-0.24, -0.12, 0.12, 0.24])
          for (const y of [-0.045, 0, 0.045]) {
            const q = hit([x * k, py + y * k, -6], [0, 0, 1]);
            if (q && q.point.z < h.point.z && h.point.z - q.point.z < (G.pd || 0.12)) h.point.z = q.point.z;
          }
      }
      if (h) {
        const c = document.createElement('canvas');
        c.width = 520;
        c.height = 112;
        const x = c.getContext('2d');
        x.fillStyle = '#0b0c0d';
        x.fillRect(0, 0, 520, 112);
        x.fillStyle = '#eceae2';
        x.beginPath();
        x.roundRect(5, 5, 510, 102, 12);
        x.fill();
        x.strokeStyle = '#111';
        x.lineWidth = 4;
        x.beginPath();
        x.roundRect(10, 10, 500, 92, 9);
        x.stroke();
        x.beginPath();
        x.moveTo(392, 12);
        x.lineTo(392, 100);
        x.stroke();
        x.fillStyle = '#111';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.font = '800 92px ' + FNT;
        this.plate = [c, x, PT[K.id]];
        x.fillText(PT[K.id], 202, 60, 350);
        x.font = '800 58px ' + FNT;
        x.fillText('95', 452, 48);
        x.font = '700 24px ' + FNT;
        x.fillText('CITY', 452, 86);
        const t = new T.CanvasTexture(c);
        t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = 8;
        this.plate.push(t);
        const o = new T.Mesh(
          new T.PlaneGeometry(0.5, 0.108).scale(G.ps || 1, G.ps || 1, 1),
          fx(new T.MeshPhysicalMaterial({ map: t, roughness: 0.35, clearcoat: 0.6 }), { key: 'std' }),
        );
        o.position.copy(h.point).add(V(0, 0, -0.016));
        o.rotation.y = Math.PI;
        o.layers.set(1);
        this.body.add(o);
        const set = [o, B(0.53 * (G.ps || 1), 0.135 * (G.ps || 1), 0.012, M.trim, h.point.clone().add(V(0, 0, -0.006)))];
        if (!G.ps) for (const s of [-0.17, 0.17]) set.push(B(0.05, 0.022, 0.03, M.chrome, h.point.clone().add(V(s, 0.082, -0.018))));
        // номер держится на своей панели: оторвался бампер или крышка, номер улетает вместе с ними
        const e = this.pn[G.on?.[0]];
        if (e) e.in.add(...set);
      }
    }
    if ('MRTSDO'.includes(K.id)) {
      const yb = G.H * ({ G: 0.8, E: 0.7, A: 0.8, W: 0.8, X: 0.8 }[K.id] || 0.735);
      for (const x0 of [-0.12, 0.42]) {
        const a = hit([x0, yb, 5], [0, 0, -1], /glass/),
          b = hit([x0 - 0.44, yb + 0.055, 5], [0, 0, -1], /glass/);
        if (a && b) {
          const A1 = a.point.add(V(0, 0.0, 0.022)),
            B1 = b.point.add(V(0, 0.0, 0.022));
          rod(A1, B1, 0.0075, M.trim);
          rod(A1, A1.clone().add(V(0.03, -0.07, 0.02)), 0.01, M.trim);
        }
      }
    }
    if ('MRS'.includes(K.id)) {
      const h = hit([K.id == 'S' ? 0 : 0.3, 4, K.id == 'M' ? -2.0 : -1.2], [0, -1, 0]);
      if (h) rod(h.point, h.point.clone().add(V(0, 0.34, -0.16)), 0.004, M.trim);
    }
    if ('MRK'.includes(K.id))
      for (const s of [-1, 1]) {
        const h = hit([s * 0.52, 4, K.id == 'R' ? 1.52 : 1.86], [0, -1, 0]);
        if (h) {
          const o = new T.Mesh(new T.CylinderGeometry(0.026, 0.03, 0.012, 16), M.chrome);
          o.position.copy(h.point);
          o.quaternion.setFromUnitVectors(V(0, 1, 0), h.face.normal.clone().transformDirection(h.object.matrixWorld));
          o.layers.set(1);
          this.body.add(o);
          rod(h.point.clone().add(V(-0.028, 0.012, 0)), h.point.clone().add(V(0.028, 0.012, 0)), 0.005, M.chrome);
        }
      }
    if ('KS'.includes(K.id)) {
      const h = hit([4, K.id == 'K' ? 0.7 : 0.84, -1.62], [-1, 0, 0]);
      if (h) {
        const o = new T.Mesh(new T.CylinderGeometry(0.075, 0.078, 0.012, 24), K.id == 'R' || K.id == 'S' ? this.p1 : M.chrome);
        o.position.copy(h.point);
        o.quaternion.setFromUnitVectors(V(0, 1, 0), h.face.normal.clone().transformDirection(h.object.matrixWorld));
        o.layers.set(1);
        this.body.add(o);
      }
    }
    if ('RFT'.includes(K.id)) {
      const h = hit([K.id == 'F' ? 0 : 0.42, K.id == 'F' ? 0.24 : K.id == 'T' ? 0.62 : 0.33, 6], [0, 0, -1]);
      if (h) {
        const o = new T.Mesh(new T.TorusGeometry(0.038, 0.011, 8, 20), M.nut);
        o.position.copy(h.point).add(V(0, -0.01, 0.035));
        o.rotation.y = 0.9;
        o.layers.set(1);
        this.body.add(o);
      }
    }
  }
  lightbar() {
    const g = new T.Group(),
      bx = (w, x, m) => {
        const o = new T.Mesh(new T.BoxGeometry(w, 0.105, 0.24), m);
        o.position.set(x, this.g.H + 0.045, -0.28);
        o.layers.set(1);
        g.add(o);
      };
    this.lb = [new T.MeshBasicMaterial(), new T.MeshBasicMaterial()];
    bx(0.42, 0.32, this.lb[0]);
    bx(0.42, -0.32, this.lb[1]);
    bx(0.2, 0, shared.trim);
    const b = new T.Mesh(new T.BoxGeometry(1.16, 0.03, 0.28), shared.trim);
    b.position.set(0, this.g.H - 0.012, -0.28);
    b.layers.set(1);
    g.add(b);
    this.body.add(g);
    this.ph = Math.random();
    this.lg = new T.MeshBasicMaterial({
      map: CarView.gt,
      color: 0,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const p = new T.Mesh(new T.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), this.lg);
    p.position.y = 0.05;
    p.layers.set(2);
    this.root.add(p);
  }
  // плечо, локоть, кисть: кисть лежит на ободе и поворачивается вместе с рулём
  hold(k) {
    const isC = this.isC,
      ax = this.sta || (isC ? AXC : AXN),
      sc = this.drv.scale.x,
      a = Math.max(-1.15, Math.min(1.15, k * (isC ? 5.2 : 4)));
    this.drv.updateMatrix();
    for (const q of this.arms) {
      const S = q.S || (q.S = new T.Vector3()),
        H = q.H || (q.H = new T.Vector3()),
        E = q.E || (q.E = new T.Vector3()),
        D = q.D || (q.D = new T.Vector3()),
        U_ = q.U || (q.U = new T.Vector3());
      S.set(q.s * 0.205, 0.465, -0.045).applyMatrix4(this.drv.matrix);
      H.set(q.s * (isC ? 0.15 : 0.158 * (this.g.lie ? 0.84 : 1)), 0.012, -0.012)
        .applyAxisAngle(ax, a)
        .add(this.steer.position);
      if (isC) H.addScaledVector(AXC, 0.2);
      D.subVectors(H, S);
      const L = D.length();
      D.divideScalar(L);
      let l1 = 0.3 * sc,
        l2 = 0.285 * sc;
      const m = (L * 1.012) / (l1 + l2);
      if (m > 1) {
        l1 *= m;
        l2 *= m;
      }
      const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L),
        h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      U_.set(q.s * 0.75, -1, 0)
        .addScaledVector(D, -(q.s * 0.75 * D.x - D.y))
        .normalize();
      E.copy(S).addScaledVector(D, x).addScaledVector(U_, h);
      const put = (o, p, r, l) => {
        o.position.copy(p);
        D.subVectors(r, p).normalize();
        o.quaternion.setFromUnitVectors(UPV, D);
        o.scale.set(sc, l, sc);
      };
      put(q.u, S, E, l1);
      put(q.f, E, H, l2);
      q.e.position.copy(E);
      q.e.scale.setScalar(sc);
      q.h.position.copy(H);
      q.h.scale.setScalar(sc);
    }
  }
  // вмятина: точка и направление в координатах кузова
  // вмятины считаются понемногу, по паре миллисекунд на кадр: удар не дёргает картинку
  dent(px, py, pz, nx, ny, nz, depth, R = 0.85) {
    const q = this.dq || (this.dq = []);
    for (const m of this.shell) {
      depth *= 0.62;
      if (depth < 0.003) break;
      q.push([m, px, py, pz, nx, ny, nz, depth, R]);
    }
    if (q.length > 90) q.splice(0, q.length - 90);
  }
  // сетка детали в координатах кузова: заготовка для вмятин, одна на все машины этой модели
  plain(m) {
    if (m.geometry.index && m.userData.k) flat(m);
  }
  static work(V, ms = 2.2) {
    const t = performance.now();
    // пока ударов нет, готовим по одной детали за кадр: первый удар потом ничего не ждёт
    for (const v of V)
      if (v && !v.warm && v.shell && !(v.dq && v.dq.length)) {
        const m = v.shell[(v.wi = v.wi || 0)];
        if (m) {
          const f = m.userData.flat || flat(m);
          if (!f.boundingSphere) f.computeBoundingSphere();
          v.wi++;
        } else v.warm = true;
        break;
      }
    for (let k = 0; k < 400; k++) {
      let any = 0;
      for (const v of V)
        if (v && v.dq && v.dq.length) {
          any = 1;
          const j = v.dq.shift();
          v.dent1(...j);
          if (performance.now() - t > ms) return;
        }
      if (!any) return;
    }
  }
  dent1(m, px, py, pz, nx, ny, nz, depth, R) {
    {
      if (!this.own.has(m)) {
        const src = m.userData.flat || flat(m);
        // удар далеко от этой детали: копию не заводим
        if (!src.boundingSphere) src.computeBoundingSphere();
        const c = src.boundingSphere.center;
        if (Math.hypot(c.x - px, c.y - py, c.z - pz) > src.boundingSphere.radius + R) return;
        const p0 = src.attributes.position.array;
        let near = false;
        for (let i = 0; i < p0.length && !near; i += 3) {
          const x = p0[i] - px,
            y = (p0[i + 1] - py) * 1.15,
            z = p0[i + 2] - pz;
          near = x * x + y * y + z * z < R * R;
        }
        if (!near) return;
        const g = new T.BufferGeometry();
        for (const k in src.attributes) if (k != 'position' && k != 'normal') g.setAttribute(k, src.attributes[k]);
        g.setAttribute('position', src.attributes.position.clone());
        g.setAttribute('normal', src.attributes.normal.clone());
        g.setAttribute('aD', new T.BufferAttribute(new Float32Array(src.attributes.position.count), 1));
        g.setIndex(src.index);
        g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.6, 0), 3.6);
        g.boundingBox = src.boundingBox.clone().expandByScalar(0.1);
        this.own.set(m, {
          b0: g.attributes.position.array.slice(),
          geo: m.geometry,
          pos: m.position.clone(),
          q: m.quaternion.clone(),
          sc: m.scale.clone(),
          g,
        });
      }
      const o = this.own.get(m);
      if (m.geometry !== o.g) {
        m.geometry = o.g;
        m.position.set(0, 0, 0);
        m.quaternion.identity();
        m.scale.set(1, 1, 1);
      }
      const B0 = o.b0,
        LM = this.dlim || 0.085;
      const g = o.g,
        P = g.attributes.position.array,
        A = g.attributes.aD.array,
        N = g.attributes.normal.array,
        n = A.length;
      let any = 0;
      // рабочие массивы одни на все удары: раньше каждый заводил свои на сотни килобайт
      const hit = DW.hit.length < n ? (DW.hit = new Uint8Array(n)) : DW.hit;
      hit.fill(0, 0, n);
      for (let i = 0; i < n; i++) {
        const x = P[i * 3] - px,
          y = (P[i * 3 + 1] - py) * 1.15,
          z = P[i * 3 + 2] - pz,
          d2 = x * x + y * y + z * z;
        if (d2 > R * R) continue;
        const f = 1 - Math.sqrt(d2) / R,
          w = f * f * (3 - 2 * f),
          X = P[i * 3],
          Y = P[i * 3 + 1],
          Z = P[i * 3 + 2];
        const c = Math.sin(X * 3.1 + Z * 2.3 + Y * 4) * 0.6 + Math.sin(Z * 5.7 - X * 4.1) * 0.4,
          k = depth * w * (1 + c * 0.16);
        let ex = X + nx * k - B0[i * 3],
          ey = Y + ny * k - B0[i * 3 + 1],
          ez = Z + nz * k - B0[i * 3 + 2];
        const el = Math.hypot(ex, ey, ez);
        if (el > LM) {
          const q = LM / el;
          ex *= q;
          ey *= q;
          ez *= q;
        }
        P[i * 3] = B0[i * 3] + ex;
        P[i * 3 + 1] = B0[i * 3 + 1] + ey;
        P[i * 3 + 2] = B0[i * 3 + 2] + ez;
        A[i] = Math.min(0.8, A[i] + w * depth * 4.6);
        hit[i] = 1;
        any = 1;
      }
      if (!any) return;
      const I = g.index.array;
      const acc = DW.acc.length < n * 3 ? (DW.acc = new Float32Array(n * 3)) : DW.acc;
      acc.fill(0, 0, n * 3);
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t],
          b = I[t + 1],
          c = I[t + 2];
        if (!(hit[a] | hit[b] | hit[c])) continue;
        const ax = P[b * 3] - P[a * 3],
          ay = P[b * 3 + 1] - P[a * 3 + 1],
          az = P[b * 3 + 2] - P[a * 3 + 2],
          bx = P[c * 3] - P[a * 3],
          by = P[c * 3 + 1] - P[a * 3 + 1],
          bz = P[c * 3 + 2] - P[a * 3 + 2],
          X = ay * bz - az * by,
          Y = az * bx - ax * bz,
          Z = ax * by - ay * bx;
        for (let q = 0; q < 3; q++) {
          const v = (q == 0 ? a : q == 1 ? b : c) * 3;
          acc[v] += X;
          acc[v + 1] += Y;
          acc[v + 2] += Z;
        }
      }
      for (let i = 0; i < n; i++)
        if (hit[i]) {
          const l = Math.hypot(acc[i * 3], acc[i * 3 + 1], acc[i * 3 + 2]);
          if (l > 1e-12) {
            N[i * 3] = acc[i * 3] / l;
            N[i * 3 + 1] = acc[i * 3 + 1] / l;
            N[i * 3 + 2] = acc[i * 3 + 2] / l;
          }
        }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.aD.needsUpdate = true;
      if (this.skin && !this.stale) this.skin.dent(m, hit, n);
    }
  }
  repair() {
    this.dlim = 0.085;
    if (this.dq) this.dq.length = 0;
    for (const [m, o] of this.own) {
      m.geometry = o.geo;
      m.position.copy(o.pos);
      m.quaternion.copy(o.q);
      m.scale.copy(o.sc);
      o.g.dispose();
    }
    this.own.clear();
    if (this.skin?.dirty) this.stale = 1; // сетку складывали уже с помятых деталей: после починки сложим заново
    else if (this.skin && !this.stale) this.skin.heal();
    for (const w of this.wheels) {
      w.gone = false;
      w.g.visible = true;
    }
    this.burn.value = 0;
    for (const k in this.pn) {
      const e = this.pn[k];
      e.wt = 0;
      e.st = 0;
      e.a = e.v = 0;
      e.hp = PHP[k];
      e.g.visible = true;
      e.g.rotation.set(0, 0, 0);
      e.g.position.copy(e.o);
    }
    this.hlm.visible = this.drv.visible = true;
    this.hOff = false;
    if (this.armG) this.armG.visible = true;
  }
  static dash(kmh, g, rpm) {
    const { dash, dt } = shared,
      x = dash.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.font = '800 130px "Sofia Sans Extra Condensed",sans-serif';
    x.fillText(g, 256, 135);
    x.font = '700 62px "Sofia Sans Extra Condensed",sans-serif';
    x.fillText(kmh, 256, 215);
    const n = Math.round((rpm / 8300) * 16);
    for (let i = 0; i < n; i++) {
      x.fillStyle = i > 13 ? '#ff2a1a' : i > 10 ? '#ffb000' : '#e8e8e8';
      x.fillRect(36 + i * 28, 18, 22, 16);
    }
    dt.needsUpdate = true;
  }
}
CarView.u = new T.Vector3();
CarView.f = new T.Vector3();
CarView.l = new T.Vector3();
CarView.st = new T.Vector3(...ST);
