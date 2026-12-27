import * as T from 'three';
import { Solids } from './solid.js';
import { Crash, treeKinds } from './crash.js';
import { FxLayer } from './fxl.js';
import { Vfx, Jolt } from './vfx.js';
import { Signs } from './signs.js';
import { RampLight } from './ramplight.js';
import { Perf, GpuClock, LV, LVL, gpuKind, gpuName, gpuStart } from './perf.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { U, fx, Post, LITE, LOW, RICH as REAL, SHD, shadowRT } from './gfx.js';
import { Surfaces } from './tex.js';
import { Sky, todOf } from './sky.js';
import { buildTrack, Car, Rival, pilot, collide, shove, frame, groundY, ramp, clamp, lerp, sstep, noise, REDLINE } from './sim.js';
import { locate } from './sim.js';
import { WIT, soulOf } from './brain.js'; // голова соперников: линия, манёвры, характеры боссов
import { beside, forkAt, forkTy, lane, midAt, onFork, put, split } from './forks.js';
import { LANDN, LANDS } from './lands.js';
import { TRACKS, trackOf } from './tracks.js';
import { Arms, ARMS } from './arms.js';
import { Police, HUNT } from './police.js'; // погоня: общий план экипажей, шипы, коробка
import { markURL } from './tile.js';
import { BFX, WAVE0 } from './bfx.js';
import { Air } from './air.js';
import { initGift, initPay } from './gift.js';
import { initTut } from './tut.js';
import { rims, dress } from './kit.js';
import { fits, BEST } from './parts.js';
import { initUI2, wear, settle, bake, packSty, unpackSty, KDF } from './ui2.js';
import { initMenu } from './menu.js';
import { makeDriver, ROW } from './driver.js';
import { glowLine } from './glow.js';
import { initShop, sellOff } from './shop.js';
import { el as node_, key as plank, tier, rub, many } from './glass.js';
import { MODES, TASKS, EXTRA, starsOf, ruleOf, CAREER, UPS, upCost, UPM } from './modes.js';
import { Perks, PERK, FAVK, ICON, kindOf } from './perk.js'; // изюминка каждой машины
import { fxOf, wearFx } from './partfx.js'; // что детали мастерской дают в езде
import { buildLand } from './land.js';
import { buildCity } from './city.js';
import * as FAST from './fast.js';
import { Brew, Later } from './brew.js';
import { Pack } from './pack.js';
import { CarView, CARS, LIVE, nextCar, CKP } from './car.js';
import { Bay } from './bay.js';
import { Cargo } from './cargo.js'; // файлы новых машин
import { Garage } from './garage.js';
import { Play } from './play.js';
import { Surf } from './surf.js';
import { Rain, GRIP, PACE } from './rain.js';
import { Shards } from './shard.js';
import { Net, NetCar } from './net.js';
import { Sound } from './sound.js';
import { Voice } from './voice.js';
import { initFilm } from './film.js';
import { carTone, toneOf } from './tone.js';
import { Hud } from './hud.js';
import { voices } from './ready.js';
import { initScene } from './scene.js';
import { TASKIC, icon } from './icons.js';
import { Acc, initAccount, RICH } from './account.js';
import { initBook } from './book.js';
import { Faces } from './faces.js';
import { KB as KY } from './keys.js';
import { nicks } from './names.js';
import { heal } from './saves.js'; // починка испорченного сохранения
const $ = i => document.getElementById(i),
  fmt = t => (t == null || !isFinite(t) ? '--' : ((t = Math.round(t * 1e3) / 1e3), ((t / 60) | 0) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60).toFixed(3).replace('.', ',')));
heal(); // до первого чтения: битая запись не должна мешать игре открыться
try {
  Acc.mend(); // смена игрока оборвалась посередине
} catch {}
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem('pk_' + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    if (window.__frozen) return; // игрок сменился, страница перезагружается: старый прогресс поверх нового не пишем
    try {
      localStorage.setItem('pk_' + k, JSON.stringify(v));
      window.__pkSaved?.();
    } catch {}
  },
};
FAST.windows();
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
  touch = matchMedia('(pointer:coarse)').matches;
const DEFS = {
  lvl: 1,
  rv: 7,
  laps: 1,
  tod: 0,
  wet: 3,
  tr: 1,
  obs: 1,
  ped: 1,
  pk: 1,
  dmg: 2,
  arm: 1,
  kc: 1,
  sens: 1,
  tc: 1,
  line: 1,
  vib: 1,
  fps: 0,
  cd: 1,
  cf: 0,
  shk: 1,
  mbl: 0.4,
  blm: 1,
  bri: 1,
  vol: 1,
  ve: 1,
  vs: 1,
  mus: 1,
  vm: 0.8,
  vc: 1, // громкость диктора
  vq: 1, // и включён ли он
  fair: 0, // соперники: 0 аркадная погоня, 1 честный темп (те же мотор, бак и шины, что у тебя)
};
const OPT = Object.assign(
  { ...DEFS, map: 0, mode: 0, tod: 0, tr: 1, stage: 0, laps: 1, sens: 1, line: 1, lvl: 1, tc: 1, car: 0, q: touch ? 0 : 2, cols: {} },
  store.get('opt2', { q: store.get('opt', {}).q ?? (touch ? 0 : 2) }),
);
if (!store.get('v11', 0)) {
  OPT.mbl = 0.4;
  OPT.arm = 1;
  if (OPT.lvl < 1) OPT.lvl = 1;
  OPT.car = 0;
  store.set('v11', 1);
}
if (!CARS[OPT.car] || CARS[OPT.car].off) OPT.car = 0;
if (CARS.find(c => c.id == OPT.main)?.off) OPT.main = null;
{
  // купленная машина, которую потом сняли с игры: деньги назад
  const B = CARS.filter(c => c.off && c.pr && OPT.have?.includes(c.id));
  if (B.length) {
    OPT.have = OPT.have.filter(k => !B.some(c => c.id == k));
    store.set('opt2', OPT);
    store.set('cash', store.get('cash', 0) + B.reduce((a, c) => a + c.pr, 0));
  }
}
if (!store.get('v9', 0)) {
  OPT.laps = 1;
  store.set('v9', 1);
}
// неон раньше продавался пятью ступенями: лишнее возвращаем деньгами
if (!store.get('v10', 0)) {
  const U = store.get('ups', {});
  let b = 0;
  for (const k in U)
    if (U[k].g > 1) {
      for (let l = 1; l < U[k].g; l++) b += upCost(l);
      U[k].g = 1;
    }
  if (b) {
    store.set('ups', U);
    store.set('cash', store.get('cash', 0) + b);
  }
  if (OPT.tr > 1) OPT.tr = 1;
  store.set('v10', 1);
}
{
  const q = /check.*[?&]map=(\d+)/.exec(location.search); // проверка сама говорит, на какой карте идёт (ключ --map)
  if (q && !sessionStorage.getItem('pk_go')) OPT.map = +q[1];
}
if (!(OPT.map == 0 || LANDN[OPT.map])) OPT.map = 0;
const CITY = OPT.map == 0,
  LAND = LANDN[OPT.map], // имя открытой карты из lands.js
  KIN = LAND && LANDS[LAND].kin, // чьи у неё деревья и поверхности: у короткого кольца и новой карты взяты у готовой
  KB = CITY ? 'bestG' : LAND == 'les' ? 'best3' : 'best_' + LAND, // best2 и ghost2 остались от прежней короткой лесной трассы
  KG = CITY ? 'ghostG' : LAND == 'les' ? 'ghost3' : 'ghost_' + LAND;
if (!store.get('v12', 0)) {
  OPT.tod = 3;
  store.set('v12', 1);
}
if (!(OPT.tod < 4)) OPT.tod = 3;
const KZ = 0;
const PAINT = [
  ['Заводской', null],
  ['Красный', 0xb30b10],
  ['Синий', 0x0b2f86],
  ['Жёлтый', 0xd98d06],
  ['Серебро', 0x9aa0a6],
  ['Зелёный', 0x0c4a2c],
  ['Белый', 0xd9d8d2],
  ['Графит', 0x26292d],
].concat(EXTRA);
const BASE = 8;
let SO = null,
  CSH = null, // звук, искры и щепки сломанного: crash.js
  VX = null,
  SG = null,
  FXL = null,
  JT = null,
  AR = null,
  BX = null,
  SF = null,
  RN = null, // погода: rain.js
  GS = null, // осколки: shard.js
  AIR = null,
  TXR = null, // настоящие поверхности города: tex.js
  KC = null,
  DC = null,
  kcAt = -99,
  qi = 0;
// деньги владельца игры не кончаются
const pay = n => {
  CASH = Acc.own ? RICH : Math.max(0, Math.min(RICH, CASH - n));
  store.set('cash', CASH);
};
let ACC = null,
  BOOK = null,
  CASH = store.get('cash', 0),
  UPG = store.get('ups', {}),
  CAR_ = store.get('career', {}),
  CUR = null,
  PL;
const CF = k => (CUR && CUR[k] != null ? CUR[k] : OPT[k]),
  upOf = k => (UPG[CARS[OPT.car].id] || {})[k] || 0;
// сколько соперников выбрано в настройках, столько и написано в режиме «Гонка»
const raceSub = () => (MODES[0].sub = ({ 1: 'Один соперник', 3: 'Три соперника', 5: 'Пять соперников' }[OPT.rv] || 'Семь соперников') + ' и флаг. Приди первым');
raceSub();
let M = MODES[OPT.mode] || MODES[0],
  STAT = store.get('stat', {}),
  DONE = store.get('done', []),
  STARS = store.get('stars', {}),
  RUN = {};
// уровень, рекорды и испытания дня: driver.js
const DRV = makeDriver({ store, stat: () => STAT, done: () => DONE, stars: () => STARS, career: () => CAR_, map: () => OPT.map | 0, car: () => CARS[OPT.car].name, pay: n => pay(-n) });
DRV.ROW = ROW;
// машин стало шесть: в счёт «Коллекционера» идут только они, иначе старое сохранение останавливалось на снятых
const rode = () => Object.keys(STAT.cs || {}).filter(i => CARS[i] && !CARS[i].off).length;
if (STAT.cs) STAT.cars = rode();
// цель задания могла стать ближе, пока игрок не играл: достигнутое засчитываем сразу
TASKS.forEach((t, i) => STAT[t[2]] >= t[3] && !DONE.includes(i) && DONE.push(i));
const NUM = ['17', '99', '22', '51', '5', '12', '77', '', '', '', ''];
// ники соперников: каждую гонку новые
let NAMES = nicks(7);
const RV = [
    [10, 0x0b5fa8, null, 0x141414],
    [11, 0xd8d6cf, null, 0x1450b8],
    [6, 0xd9480f, null, 0xe9e6de],
    [12, 0x5a0f7a, null, 0x222222],
    [0, 0xe9e6dc, null, 0xb30b10],
    [8, 0x0a5a44, null, 0x0a5a44],
    [10, 0x17191c, null, 0xc9a227],
    ...(CITY ? [0, 1, 2, 3].map(() => [CARS.length, 0xe6e6e8, null, 0x1a2540]) : []),
  ],
  RC = RV.map(v => v[1]),
  RV0 = RV.map(v => [...v]); // прежний состав: на его места в свободном заезде встают новые машины (garage.js)
let PKS = null, // изюминки машин: perk.js
  PO = null, // погоня: police.js
  GAR = null,
  WANT = null, // какую машину везём к витрине
  BRW = null; // сборщик шейдеров: нужен и после загрузки, когда привозят новую машину
// новые машины покупаются, прежние шесть открыты сразу
const hasCar = i => !CARS[i]?.pr || Acc.own || !!OPT.have?.includes(CARS[i].id);
const myCol = () => OPT.sty?.[CARS[OPT.car].id]?.col ?? PAINT[OPT.cols[CARS[OPT.car].id] || 0][1] ?? CARS[OPT.car].col;
const Q0 = OPT.q, // с какой графикой игра запущена
  Q =
  LOW
    ? { lo: 1, grass: 0, sh: 1024, sm: 2048, sb: 2048, msaa: 0, pr: 1.5 } // sm: карта теней домов и деревьев вокруг, рисуется раз в три десятка метров
  : OPT.q == 0
    ? { lo: 1, grass: 0, sh: 1024, sb: 1024, msaa: 0, pr: 1 }
    : OPT.q == 1
      ? { lo: 0, grass: 9000, sh: 2048, sb: OPT.map ? 2048 : 3072, msaa: 2, pr: 1 }
      : OPT.q == 3
        ? { lo: 0, grass: 30000, sh: 4096, sb: 8192, msaa: 4, pr: 2 }
        : LITE
          ? { lo: 0, grass: 12000, sh: 2048, sb: 4096, msaa: 2, pr: 1.25 }
          : { lo: 0, grass: 20000, sh: 3072, sb: 4096, msaa: 4, pr: 1.5 };

const cv = $('gl');
let r;
try {
  r = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false });
} catch (e) {
  $('lt').textContent = 'Видеокарта не дала доступ к 3D. Обнови её драйвер и перезагрузи компьютер.';
  throw e;
}
r.autoClear = true;
if (LOW) r.capabilities.getMaxAnisotropy = () => 2; // резкость картинок вкось: на встроенной графике каждая ступень стоит памяти
// в прозрачности кадра записано, как блестит дорога. Свечения её не трогают, иначе вокруг фонарей и взрывов отражения пропадают квадратами
{
  const gl = r.getContext(),
    f = gl.blendFuncSeparate.bind(gl);
  gl.blendFuncSeparate = (a, b, c, d) => (b === gl.ONE ? f(a, b, gl.ZERO, gl.ONE) : f(a, b, c, d));
}
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFSoftShadowMap;
r.shadowMap.autoUpdate = false;
r.toneMapping = T.NoToneMapping;
r.setClearColor(0x8899aa, 1);
r.info.autoReset = false;
FAST.order(r);
// ждать отчёт о каждом шейдере нужно только при проверке: в игре это заметные рывки
r.debug.checkShaderErrors = /check/.test(location.search) && !/lazy/.test(location.search);
// тень каждой машины рисует одна упрощённая фигура, видимая только в этом проходе
{
  const sr = r.shadowMap.render;
  CarView.spm = new T.MeshBasicMaterial(); // тень кузова рисуем с обеих сторон, иначе под машиной остаётся светлая дыра
  CarView.spm.shadowSide = T.DoubleSide;
  r.shadowMap.render = function (...a) {
    const near = lowS && sA && sB && !sB.shadow.needsUpdate; // лёгкий режим: в ближней карте только машины и обломки
    for (const v of views)
      if (v?.sp && v.root.visible) {
        if (near && Math.hypot(v.root.position.x - sA.target.position.x, v.root.position.z - sA.target.position.z) > SHD.near.half * 1.42 + 3) continue;
        v.sp.visible = true;
        v.sp.matrixWorld.copy(v.root.matrixWorld); // спрятанное не пересчитывается (fast.js), без этого тень оставалась на старте
        const h = v.skin?.on && v.skin.sh; // тень обвеса, детали которого рисует общая сетка
        if (h) {
          h.visible = true;
          h.matrixWorld.copy(v.body.matrixWorld);
        }
      }
    if (near) {
      W.group._sk = true; // город в этой карте не нужен, даже не обходим его
      sr.call(this, a[0], a[1], dynCam);
      W.group._sk = false;
    } else sr.apply(this, a);
    for (const v of views)
      if (v?.sp) {
        v.sp.visible = false;
        if (v.skin?.sh) v.skin.sh.visible = false;
      }
    const all = a[1].children.includes(W.group); // пробный кадр загрузки без мира: по нему карты на всю трассу не снимаем
    if (RN?.due && all) (W.bare?.(1), RN.roof(l => ((this.needsUpdate = true), sr.call(this, [l], a[1], midCam)), PK), W.bare?.(0)); // что закрыто сверху от дождя: один раз за загрузку
    if (sM && all && a[0].includes(sA)) midShadow(l => ((this.needsUpdate = true), sr.call(this, [l], a[1], midCam)));
  };
}
// средняя карта теней едет перед камерой: дома и деревья до 230 м, без машин (их слой этой камере не виден)
let lowS = 0;
const none = [];
const dynCam = new T.Camera(); // видит только слой машин
dynCam.layers.set(1);
const midCam = new T.Camera(),
  midP = new T.Vector3(1e9, 0, 0),
  midX = new T.Vector3(),
  midY = new T.Vector3(),
  midT = new T.Vector3();
midCam.layers.enable(2);
function midShadow(render) {
  const D = U.sun.value,
    hn = SHD.near.half,
    hm = SHD.mid.half,
    sz = Q.sm || Q.sh,
    x = cam.position.x + d3.x * 100,
    z = cam.position.z + d3.z * 100;
  if (midP.y !== D.y || Math.hypot(x - midP.x, z - midP.z) > (LOW ? 32 : 24)) {
    midP.set(x, D.y, z);
    const q = ((hm * 2) / sz) * 8;
    sM.target.position.set(Math.round(x / q) * q, 0, Math.round(z / q) * q);
    sM.position.copy(sM.target.position).addScaledVector(D, 340);
    sM.target.updateMatrixWorld();
    sM.updateMatrixWorld();
    PK.wide(sM.target.position.x, sM.target.position.z, hm * 1.42, () => render(sM));
  }
  // карты смотрят в одну сторону, поэтому место во второй получается из первой сдвигом и сжатием
  midX.set(0, 1, 0).cross(D).normalize();
  midY.copy(D).cross(midX);
  midT.copy(sA.position).sub(sM.position);
  const f = SHD.mid.far - 1,
    k = hn / hm;
  U.mS.value.set(k, k, (SHD.near.far - 1) / f, sz);
  U.mO.value.set(0.5 - 0.5 * k + midT.dot(midX) / (2 * hm), 0.5 - 0.5 * k + midT.dot(midY) / (2 * hm), -midT.dot(D) / f);
}
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(56, 1, 0.12, 3200);
cam.layers.enable(1);
cam.layers.enable(2);
scene.fog = new T.FogExp2(0xffffff, 0.00072);
const post = new Post(r);
post.fin.uniforms.exp0.value = 1.32;
if (calm || LOW) post.fin.uniforms.mb.value = 0;
let scale = LOW ? 0.7 : 1;
const CAP = LOW ? 2.2e6 : [1.3e6, 2.1e6, 3.0e6, 8e6][OPT.q] || 3e6;
let msNow = Q.msaa;
function size() {
  const w = innerWidth || 800,
    h = innerHeight || 600;
  const full = Math.min(devicePixelRatio || 1, Q.pr, Math.sqrt(CAP / (w * h)));
  let p = LOW ? Math.min(full, Math.sqrt((scale * 1e6) / (w * h))) : full * scale; // в лёгком режиме scale это миллионы точек
  /* больше восьми миллионов точек не рисуем */ if (w * h * p * p > 8.4e6) p = Math.sqrt(8.4e6 / (w * h));
  // мир может рисоваться мельче экрана, а холст всегда полный: приборы и прицел остаются чёткими
  r.setPixelRatio(Math.max(p, full));
  r.setSize(w, h, false);
  post.size(Math.max(2, Math.round(w * p)), Math.max(2, Math.round(h * p)), Math.min(Q.msaa, msNow));
  post.fin.uniforms.shp.value = p < full * 0.95 ? 0.3 + (1 - p / full) * 0.9 : 0.3;
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
addEventListener('resize', size);
// видеокарта перезапустилась (сон компьютера, обновление драйвера): всё, что лежало на ней, пропало, картинка осталась бы чёрной.
// Прогресс уже записан, игра открывается заново и возвращается в свою комнату. Второй раз за минуту сами не перезапускаемся
r.domElement.addEventListener('webglcontextlost', e => {
  if (window.__noctx) return e.preventDefault();
  try {
    const t = +sessionStorage.getItem('pk_gl') || 0;
    sessionStorage.setItem('pk_gl', Date.now());
    if (Date.now() - t < 6e4) return;
    store.set('stat', STAT);
  } catch {}
  setTimeout(() => (again(), location.reload()), 400);
});
// игра перезапускается, а комната остаётся: после загрузки каждый возвращается в неё сам, и друзьям уходит не «закрыл комнату», а «сейчас вернётся»
function again() {
  if (!NET.code || window.__frozen) return;
  try {
    if (sessionStorage.getItem('pk_go')) return; // едем в свой заезд на другую карту
    sessionStorage.setItem(NET.host ? 'pk_host' : 'pk_join', NET.code);
    window.__again = 1;
  } catch {}
}
// другая графика и загруженное сохранение перезапускают игру из настроек
window.navigation?.addEventListener('navigate', e => e.navigationType == 'reload' && window.ready && again());

// ---------- загрузка с честным прогрессом
const TOTAL = 56e6;
let got = 0;
const seen = {};
const prog = () => {
  got = Object.values(seen).reduce((a, b) => a + b, 0);
  window.__ld?.part(got / TOTAL);
};
// файлы читают и разбирают отдельные потоки (filework.js): большие модели в своём, остальное в другом
const files = [0, 1].map(() => {
  const w = new Worker(new URL('./filework.js', import.meta.url), { type: 'module' });
  w.onmessage = ({ data: { id, v, e, p, n } }) => {
    if (p) {
      seen[p] = n;
      return prog();
    }
    const [ok, no] = wait.get(id);
    wait.delete(id);
    e ? no(Error(e)) : ok(v);
  };
  w.onerror = e => wait.forEach(q => q[1](Error('поток чтения: ' + (e.message || ''))));
  return w;
});
const wait = new Map();
let fid = 0;
const file = (p, how, big) =>
  new Promise((ok, no) => {
    wait.set(++fid, [ok, no]);
    files[big ? 1 : 0].postMessage({ id: fid, p, how });
  });
// рисунок отдаём сразу пустым, чтобы город строился не дожидаясь: содержимое придёт до первого кадра
const tex = (p, o = {}) => {
  const t = new T.Texture();
  t.flipY = false;
  t.colorSpace = o.lin ? T.NoColorSpace : T.SRGBColorSpace;
  if (!o.clamp) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = o.an ?? 8;
  if (o.nomip) {
    t.generateMipmaps = false;
    t.minFilter = T.LinearFilter;
  }
  t.come = file(p, 'img').then(b => {
    t.image = b;
    t.needsUpdate = true;
  });
  return t;
};
let gl,
  GLT,
  A = {},
  trk,
  W,
  snd = new Sound(),
  VO = new Voice(snd),
  FILM = null, // ролики поверх игры
  P,
  riv = [],
  views = [],
  pv,
  pvs = [],
  sky,
  sA,
  sB,
  sM,
  PK, // город общими сетками: pack.js
  BG = new Later(), // что досчитывается за меню: brew.js
  SK,
  cube,
  cubeRT;
// дерево из сжатых чисел. Отдельной функцией: внутри асинхронной загрузки длинный цикл браузер не ускоряет
function treeGeo(o, buf) {
  const g = new T.BufferGeometry(),
    p16 = new Int16Array(buf, ...o.p),
    n = p16.length / 4,
    p = new Float32Array(n * 3),
    u16 = new Int16Array(buf, ...o.u),
    u = new Float32Array(n * 2),
    n8 = new Int8Array(buf, ...o.n),
    nn = new Float32Array(n * 3),
    ps = o.ps / 32767,
    us = o.us / 32767;
  for (let i = 0; i < n; i++) {
    const a = i * 3,
      b = i * 4;
    p[a] = p16[b] * ps;
    p[a + 1] = p16[b + 1] * ps;
    p[a + 2] = p16[b + 2] * ps;
    nn[a] = n8[b] / 127;
    nn[a + 1] = n8[b + 1] / 127;
    nn[a + 2] = n8[b + 2] / 127;
    u[i * 2] = u16[i * 2] * us;
    u[i * 2 + 1] = u16[i * 2 + 1] * us;
  }
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setAttribute('normal', new T.BufferAttribute(nn, 3));
  g.setAttribute('uv', new T.BufferAttribute(u, 2));
  g.setIndex(new T.BufferAttribute(new Uint16Array(buf, ...o.i), 1));
  return g;
}
async function boot() {
  const T0 = performance.now(),
    LD = k => window.__ld?.step(k),
    test = /check/.test(location.search) && !/lazy/.test(location.search),
    V = test ? null : voices(snd, (c => c.snd || c.id)(CARS.find(c => c.id == OPT.main) || CARS[OPT.car]));
  LD('net');
  await Acc.start().catch(() => {});
  if (Acc.own) pay(0);
  // шейдеры неба и сборки кадра собираются, пока читаются файлы
  const BR = (BRW = new Brew(r)),
    BT = (window.__boot = {}),
    bt = k => (BT[k] = [Math.round(performance.now() - T0), r.info.programs.length, Math.round(BR.part() * 100)]);
  size();
  SK = new Sky(r, CITY);
  SK.brew(BR);
  BR.pass(post.quad, post.cam, [post.down, post.up, post.ex, post.ao, post.aob, post.sha, ...(LITE ? [] : [post.vol, post.air, post.vlb]), post.ssr, post.srb, post.fin], post.ldr);
  BR.pass(post.quad, post.cam, [post.aa], null);
  bt('небо и обработка');
  const first = [...r.info.programs]; // без них нет ни неба, ни кадра
  const TREES = KIN && KIN != 'les' ? '_' + KIN : ''; // у каждой карты свои породы деревьев (tools/land/trees.py)
  const L = {
    grass: ['grass.jpg'],
    gravel: ['gravel.jpg'],
    asphalt: ['asphalt.jpg'],
    asphaltN: ['asphalt_n.jpg', { lin: 1 }],
    roadD: ['road_d.jpg', { lin: 1 }],
    noise: ['noise.png', { lin: 1, an: 4 }],
    impA: [`imp_a${TREES}.webp`, { clamp: 1, an: 4 }],
    impN: [`imp_n${TREES}.webp`, { lin: 1, clamp: 1, an: 2 }],
    tuft: ['tuft.png', { clamp: 1, an: 2 }],
    street: ['street.webp', { clamp: 1 }],
    ...(CITY && { rooms: ['rooms.webp', { clamp: 1, an: 4 }], front: ['front.webp', { clamp: 1, an: 4 }] }),
    ...(CITY ? { adsA: ['ads_a.webp', { clamp: 1 }], adsB: ['ads_b.webp', { clamp: 1 }], adsF: ['ads_f.webp', { clamp: 1 }], adsG: ['ads_g.webp', { clamp: 1 }] } : { adsS: ['ads_s.webp', { clamp: 1 }] }),
    fxSmoke: ['fx_smoke.webp', { clamp: 1, lin: 1, an: 1 }],
    fxFire: ['fx_fire.webp', { clamp: 1, lin: 1, an: 1 }],
    fxFireV: ['fx_fire_v.webp', { clamp: 1, lin: 1, nomip: 1, an: 1 }],
    fxFire2: ['fx_fire2.webp', { clamp: 1, lin: 1, an: 1 }],
    fxFire2V: ['fx_fire2_v.webp', { clamp: 1, lin: 1, nomip: 1, an: 1 }],
    flame: ['flame.webp', { clamp: 1, lin: 1, nomip: 1, an: 1 }],
    fxWater: ['fx_water.webp', { clamp: 1, lin: 1, an: 1 }],
    leaf_oak: ['leaf_oak.webp', { clamp: 1 }],
    leaf_ash: ['leaf_ash.webp', { clamp: 1 }],
    leaf_aspen: ['leaf_aspen.webp', { clamp: 1 }],
    leaf_pine: ['leaf_pine.webp', { clamp: 1 }],
    bark_oak: ['bark_oak.jpg'],
    bark_birch: ['bark_birch.jpg'],
    bark_pine: ['bark_pine.jpg'],
    ...(KIN == 'sea' && { leaf_palm: ['leaf_palm.webp', { clamp: 1 }], leaf_boug: ['leaf_boug.webp', { clamp: 1 }], bark_palm: ['bark_palm.jpg'] }),
    ...(KIN == 'red' && { leaf_yucca: ['leaf_yucca.webp', { clamp: 1 }], bark_cact: ['bark_cact.jpg'] }),
  };
  {
    const c = CARS.find(c => c.id == OPT.main) || CARS[OPT.car];
    if (c.ext) Cargo.need(c.id).catch(() => {}); // своя машина из новых: её файл читается вместе с остальными
  }
  const bayF = file('bay.json', 'bin').catch(() => null), // начинка машин: bay.js
    carF = file('cars.json', 'bin', 1),
    treeF = TREES ? file(`trees${TREES}.bin`, 'raw') : file('treegeo.json', 'bin'),
    metaF = file(`trees${TREES}.json`, 'json');
  for (const k in L) A[k] = tex(...L[k]);
  // настоящие поверхности города: мелкие ступени сейчас, чёткие по кусочку в меню (tex.js)
  if (REAL) TXR = new Surfaces(r, [CITY ? 'g' : (LANDS[LAND].set ?? KIN), 'w']);
  const txr = TXR?.start();
  txr?.catch(() => {});
  const rest = Promise.all([carF, file('civ.json', 'bin'), file('sfx.json', 'json'), ...Object.values(A).map(t => t.come)]);
  rest.catch(() => {}); // ошибку покажет ожидание ниже
  await tick();
  trk = buildTrack(CITY ? 1 : LAND);
  bt('трасса');
  const [[, treeB], meta] = await Promise.all([treeF, metaF, ...['900 40px Sofia', 'italic 900 40px Sofia', '700 40px Sofia'].map(f => document.fonts?.load(f, 'Кругfg95').catch(() => {}))]);
  U.noiseT.value = A.noise;
  A.trees = meta.map(m => {
    for (const k of 'BL') m[k] = treeGeo(m[k], treeB);
    return m;
  });
  if (TREES) treeKinds(A.trees); // какой толщины ствол и какого цвета листья летят при ударе
  bt('деревья');
  LD('city');
  await tick();
  // небо
  sky = SK.mesh;
  scene.add(sky);
  const t1 = performance.now();
  W = await (CITY ? buildCity : buildLand)(trk, A, Q);
  if (!CITY) ((cam.far = 9000), cam.updateProjectionMatrix()); // горы на горизонте далеко
  window.__tw = performance.now() - t1;
  scene.add(W.group);
  FAST.split(W.group);
  FAST.still(W.group);
  PK = new Pack(W.group, r, LOW);
  // лёгкий режим: на кузове отражаются только дома, дорога, земля и небо
  if (LOW) {
    sky.layers.enable(3);
    for (const o of W.group.children) if (o.isMesh && !PK.C.some(c => c.m === o) && /^(cfac|croad|cground|ground|road|sea|mount|imp)/.test([].concat(o.material)[0].customProgramCacheKey?.() || '')) o.layers.enable(3);
  }
  bt('город');
  LD('cars');
  await tick();
  // солнце: ближняя и дальняя карты теней
  const mk = (sz, ex, c, near, far) => {
    const l = new T.DirectionalLight(0xffdcae, 5.4);
    l.castShadow = true;
    l.shadow.mapSize.set(sz, sz);
    l.shadow.map = shadowRT(sz);
    r.setRenderTarget(l.shadow.map); // пустая карта сразу отдаётся видеокарте, иначе первый кадр читает ничто
    r.clear();
    r.setRenderTarget(null);
    const k = l.shadow.camera;
    k.left = -ex;
    k.right = ex;
    k.top = ex;
    k.bottom = -ex;
    k.near = near;
    k.far = far;
    k.updateProjectionMatrix();
    l.layers.enableAll();
    return l;
  };
  sA = mk(Q.sh, SHD.near.half, 0, 1, SHD.near.far);
  sA.shadow.normalBias = 0.012;
  // дальние тени города: одна карта на всю трассу, снимается один раз. Раньше она закрывала только середину, и на окраинах дальше 130 м теней не было
  sB = mk(Q.sb, CITY ? W.ex : 1180, 0, 1, SHD.far.far);
  sB.shadow.normalBias = 0.12;
  sB.shadow.autoUpdate = false;
  scene.add(sA, sA.target, sB, sB.target);
  // средняя карта: дома и деревья до 230 м впереди. В сцену не входит, рисуется сама раз в несколько кадров
  if (!LITE || LOW) {
    sM = mk(Q.sm || Q.sh, SHD.mid.half, 0, 1, SHD.mid.far);
    U.mS.value.w = Q.sm || Q.sh;
    U.sM.value = sM.shadow.map.depthTexture;
  }
  U.sA.value = sA.shadow.map.depthTexture;
  U.sB.value = sB.shadow.map.depthTexture;
  U.smA.value = sA.shadow.matrix;
  U.smB.value = sB.shadow.matrix;
  // отражения окружения на кузове
  cubeRT = new T.WebGLCubeRenderTarget(Q.lo ? 128 : LITE ? 256 : 384, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  cube = new T.CubeCamera(0.4, 2700, cubeRT);
  cube.coordinateSystem = r.coordinateSystem;
  cube.updateCoordinateSystem();
  cube.children.forEach(c => c.layers.set(LOW ? 3 : 0));
  scene.add(cube);
  U.dyn.value = cubeRT.texture;
  BR.world(scene, cam, scene, post.rt); // программы города собираются, пока процессор складывает машины
  bt('город просим');
  await tick();
  const [[, carB], [civM, civB], sfx] = await rest;
  await txr;
  snd.pack = sfx[0];
  files.forEach(w => w.terminate());
  bt('файлы');
  gl = await new GLTFLoader().parseAsync(carB, '');
  rims(gl.scene);
  const bayB = await bayF;
  if (bayB) Bay.load(bayB, gl.scene);
  bt('модели');
  // машины
  P = new Car(trk);
  GLT = gl;
  views = [null];
  {
    const i = CARS.findIndex(c => c.id == OPT.main);
    if (i >= 0) OPT.car = i;
    if (!hasCar(OPT.car)) OPT.car = hasCar(OPT.last ?? 0) && CARS[OPT.last ?? 0] ? (OPT.last ?? 0) : 0; // смотрел чужую и вышел из игры
    // файл не открылся: начинаем с первой машины, игра не стоит
    if (CARS[OPT.car].ext) await Cargo.need(CARS[OPT.car].id).catch(e => (console.error(e), (OPT.car = 0)));
  }
  pickCar(OPT.car);
  BR.world(pv.root, cam, scene, post.rt); // своя машина нужна в меню: просим раньше соперников
  bt('своя машина');
  if (Q.lo) post.fin.uniforms.aoK.value = 0;
  for (let i = 0; i < RV.length; i++) {
    const v = new CarView(gl, A, 1, RC[i], RV[i][0], RV[i][2], RV[i][3], null);
    scene.add(v.root);
    v.merge();
    views.push(v);
  }
  PL = new Play(scene, trk, W, [civM], civB);
  // слой эффектов: рисуется после мира и видит глубину кадра
  ARH.fx = FXL = new FxLayer(r, U, post, A);
  FXL.calm = calm;
  RN = new Rain({
    r,
    post,
    FXL,
    trk,
    city: CITY,
    cam,
    calm,
    noise: A.noise,
    water: A.fxWater,
    area: CITY ? [...W.c, W.ex] : [...trk.land.mid, Math.max(...trk.land.size) / 2],
    snd,
    vOf,
    yOf,
    gnd: (x, z) => (trk.gy ? trk.gy(x, z) : W.hAt(x, z)),
    foc: () => (KC ? KC.c : null),
    // уровень воды, если под точкой море, река или озеро
    wat: (x, z) => (CITY ? (trk.gr.water(x, z) > 2 ? -3.2 : null) : W.wat(x, z)),
    loose: () => loose,
    get P() {
      return P;
    },
    get riv() {
      return riv;
    },
  });
  GS = new Shards({
    r,
    post,
    FXL,
    cam,
    calm,
    snd,
    vOf,
    yOf,
    G: trk.gr && { ...trk.gr, ds: trk.ds, N: trk.N },
    gnd: (x, z) => (trk.gy ? trk.gy(x, z) : W.hAt(x, z)),
    what: (x, z) => SF.what(x, z),
    smash: (...a) => SF.smash(...a),
    camOn: () => !KC && st == 'race',
    get P() {
      return P;
    },
    get riv() {
      return riv;
    },
  });
  post.over = () => {
    RN.over();
  };
  AR = new Arms(scene, trk, U, ARH);
  PKS = new Perks(PKH);
  PO = new Police(scene, POH);
  if (trk.free) {
    const G_ = trk.gr;
    CarView.gv = (x, z, y) => {
      const q = G_.locB(x, z);
      if (q.b && q.a < q.b.w + 2) {
        const h = W.deck(x, z, y + 0.75);
        if (h != null) return h;
      }
      const w = G_.walk(x, z);
      return G_.base(x, z) + (w > -0.04 && w < 40 ? 0.15 : 0) + (y > 3 ? G_.plat(x, z) : 0);
    };
  }
  SO = new Solids(W, PL, trk, OPT, { scene, props: e => PL.moved.push(e), nick: nickOf });
  PL.SO = SO;
  U.spare = () => SO.warm();
  CSH = new Crash({
    get P() {
      return P;
    },
    lo: Q.lo,
    snd,
    sparks,
    debris,
    puff,
    street,
    nick,
    rumble,
    far: camD,
    yOf: () => yOf(P),
    bit: (...a) => SF.bits.add(...a),
    warp: (x, z, nx, nz, y, dp, l) => SF.dent(x, z, nx, nz, y, dp, l),
    leaf: (...a) => AIR?.leaf(...a),
    glow: (x, y, z, r, c) => FXL.lamp(x, y, z, r, c, 0.09),
    glass: (q, vx, vz) => GS.box(q, vx, vz),
    shake: v => (shake = Math.min(1, shake + v)),
    bang: (f, k) => (rumble(f * 0.05, f * 0.04, 120), f > 8 && snd.dip(0.6, 0.2), k.w > 0.15 && snd.play('car', Math.min(0.8, f * 0.04), { n: 4, r: 0.85 })),
    dent: (x, y, z, nx, nz, d) => dentAt(pv, x, y, z, nx, nz, d * (P.tough || 1)),
    got(q) {
      if (st != 'race') return;
      RUN.props++;
      stat('prop', 1);
      if (q.k.w > 0.08) cash(5);
    },
  });
  if (trk.free) trk.hzA = (PL.PL || []).flat().filter(e => e.ob);
  BX = new BFX(scene, U, { AR: () => AR }, FXL);
  // голографические стрелки: место занято, если там стена, остановка, фонарь или дерево
  SG = new Signs(scene, trk, U, {
    trees: W.trees || [],
    roof: trk.gr?.ceil && ((x, z) => (trk.gr.ceil(x, z) > 15 ? 1e9 : trk.gr.ceil(x, z))),
    busy: (x, z, r) => (trk.gr ? !!trk.gr.push(x, z, r, 0) : false) || !!SO?.at(x, z, r, 1.7),
  });
  new RampLight(scene, trk);
  VX = new Vfx(FXL, U, {
    get P() {
      return P;
    },
    cars: () => [P, ...riv],
    cam,
    lo: Q.lo,
    vOf,
    yOf,
    gnd: (x, z, y) => (trk.gy ? trk.gy(x, z) + (trk.plat ? trk.plat(x, z, Math.max(0, y - trk.gy(x, z))) : 0) : y),
    // гильза в сторону от кузова
    shell: (q, vx, vz, y) => debris(q[0], q[1], q[2], vx, vz, 1, 0xb8862b, y),
    walls: () => AR?.walls,
  });
  JT = new Jolt(VX, { thud });
  // поверхности: вмятины бортов, стёкла витрин, трава, след шин, пятно под машиной
  SF = new Surf(scene, {
    get P() {
      return P;
    },
    get riv() {
      return riv;
    },
    get pv() {
      return pv;
    },
    get menu() {
      return st == 'menu';
    },
    W,
    trk,
    cam,
    lo: Q.lo,
    vOf,
    yOf,
    conc,
    puff,
    sparks,
    gnd: gndAt,
    col: myCol,
    traffic: () => PL.cars,
    leaf: (...a) => AIR?.leaf(...a),
    low: v => (pa[(pi + NP - 1) % NP].vy = v),
    glass: (...a) => GS.pane(...a),
    wave(...a) {
      GS.wave(...a);
      RN.blast(...a);
    },
  });
  AIR = new Air(scene, U, {
    get P() {
      return P;
    },
    get riv() {
      return riv;
    },
    trk,
    cars: () => PL.cars,
    y: c => yOf(c),
    pv: () => pv,
    inn: () => inn_,
    night: () => U.tod.value.x < 0.35,
    zone: s => (trk.gr ? trk.gr.zAt(Math.floor(((((s || 0) % trk.L) + trk.L) % trk.L) / trk.ds) % trk.N) || '' : 'forest'),
    steam(x, y, z) {
      puff(x, y, z, 0.5, 0.25, 0.32, 0.05, [0.5, 0.52, 0.56], 2.2);
      pa[(pi - 1) % NP].vy = 1.5 + Math.random() * 0.8;
    },
  });
  fxInit();
  fx2Init();
  nitroInit();
  size();
  spot = new T.SpotLight(0xe6eeff, 470, 220, 0.6, 0.95, 0.88);
  spot.layers.enableAll();
  scene.add(spot, spot.target);
  const poolOn = v => {
    const p = new T.Mesh(
      new T.PlaneGeometry(6, 17, 1, 5).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        map: CarView.gt,
        // свет умножает сам асфальт: видно зерно и разметку, а не белёсую плёнку поверх дороги
        color: new T.Color(2.8, 2.95, 3.2),
        transparent: true,
        premultipliedAlpha: true,
        blending: T.CustomBlending,
        blendSrc: T.DstColorFactor,
        blendDst: T.OneFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
        depthWrite: false,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    );
    p.position.set(0, 0.02, 10.5);
    p.layers.set(2);
    p.visible = false;
    v.root.add(p);
    v.pool = p;
  };
  views.slice(1).forEach(poolOn);
  GAR = new Garage({
    pvs,
    views,
    RV,
    RV0,
    RC,
    RCs,
    hex: c => new T.Color(c).getHexString(),
    BR,
    cam,
    scene,
    snd,
    rt: () => post.rt,
    menu: () => st == 'menu',
    make: carOf,
    rival(i, col) {
      const v = new CarView(gl, A, 1, col ?? CARS[i].col, i, null, 0x1b1d22, null);
      scene.add(v.root);
      poolOn(v);
      return v;
    },
  });
  bt('машины');
  ui();
  if (!test) FILM.ready('intro');
  // остальные машины гаража собираем здесь: в меню они уже готовы, и смена идёт без заминки
  for (const c of LIVE) {
    if (c.ext && c !== CARS[OPT.car]) continue; // новые машины привозит garage.js, когда до них доходит очередь
    carOf(CARS.indexOf(c)).root.visible = c === CARS[OPT.car];
    await tick();
  }
  bt('гараж');
  for (const v of views) v?.prep?.(); // дальние модели и тени: у них тоже своя программа
  bt('тени машин');
  pv.merge(); // общая сетка своей машины: её программы собираются вместе со всеми
  if (LIVE.some(c => c.ext)) scene.add(CarView.seeds()); // и виды поверхностей новых машин
  BR.world(scene, cam, scene, post.rt);
  BR.add(FXL.scene, cam, null, post.rt);
  BR.add(FXL.ls, cam, null, post.rt);
  RN.brew(BR);
  GS.brew(BR);
  bt('всё просим');
  LD('gpu');
  // меню открываем, как только готово то, что в нём видно: остальное досчитывается за заставкой и меню (BG)
  for (const v of views.slice(1)) v.root.visible = false; // соперников в меню нет
  await BR.wait(test ? BR.t : [...BR.seen(scene), ...first]);
  bt('шейдеры');
  T0d = CF('tod'); // отражения снимем один раз ниже
  toMenu();
  todSet();
  bt('небо');
  camUpdate(0, 1);
  syncAll(1);
  sB.shadow.needsUpdate = true;
  await tick();
  for (let i = 0; i < 6; i++) cubeFace(i);
  bt('отражения');
  {
    // тени обломков и отлетевших деталей: свои маленькие шейдеры, движок собирает их только при первой тени
    const b = new T.Mesh(new T.BoxGeometry(0.01, 0.01, 0.01), sco[0].material);
    b.castShadow = true;
    b.layers.set(1);
    BR.show([deb, b, ...(U.spare?.() || [])], cam, scene, true);
  }
  midP.set(1e9, 0, 0);
  const WARM = () => FXL.warm(cam, scene, [deb, sco[0], AIR.vx, ...BX.main, ...views.slice(0, 2).flatMap(v => [v.flame, v.gl]).filter(o => o?.isMesh)]);
  // остальное: программы гонки, значки, а потом весь город и все машины по кусочку в видеопамять, чтобы на полном ходу ничего не подгружалось
  {
    const mesh = [],
      seen = new Set(),
      put = o => o.isMesh && o.geometry && !(o.isInstancedMesh && !o.count) && !o.isSkinnedMesh && mesh.push(o);
    for (const v of [...views, ...pvs]) v?.root.traverse(o => o.parent !== v.sp && put(o));
    W.group.traverse(o => !o._sk && put(o));
    BG.add(() => (BG.k = BR.part()) === 1);
    for (const L of Bay.warm([...views, ...pvs])) BG.add(() => BR.show(L, cam, scene));
    for (let k = 0; k < ARMS.length; k++) BG.add(() => void markURL(k, ARMS[k].h)); // значки способностей рисуем заранее, а не при первом подборе
    BG.add(() => {
      WARM();
      RN.warm();
      GS.warm(RN.small);
      midP.set(1e9, 0, 0); // в этой картинке города не было: среднюю карту теней рисуем заново
    });
    const up = [];
    let L = [],
      sz = 0;
    const flush = () => {
      if (!L.length) return;
      const q = L;
      const f = () => BR.show(q, cam, scene);
      f.nm = q;
      up.push([sz, f]);
      L = [];
      sz = 0;
    };
    for (const o of mesh) {
      let b = 0;
      for (const a of [...Object.values(o.geometry.attributes), o.geometry.index, o.instanceMatrix]) {
        const k = a?.isInterleavedBufferAttribute ? a.data : a;
        if (k && !seen.has(k)) {
          seen.add(k);
          b += k.array.byteLength;
        }
      }
      for (const m of [].concat(o.material)) {
        if (seen.has(m)) continue;
        seen.add(m);
        for (const k in m) if (m[k]?.isTexture && !seen.has(m[k])) seen.add(m[k]), (b += 8e5);
      }
      if (!b) continue;
      if (sz && sz + b > 8e5) flush();
      L.push(o);
      sz += b;
    }
    flush();
    // самые тяжёлые первыми: в начале заставки экран ещё тёмный
    BG.add(...up.sort((a, b) => b[0] - a[0]).map(e => e[1]));
    for (const v of [...views, ...pvs]) if (v?.shell) for (const m of v.shell) BG.add(() => v.plain(m)); // заготовки для вмятин
    for (const q of PK.M) BG.add(() => BR.show([q.prime()], cam, scene));
    {
      // пустые списки (обычные машины, обломки) в лёгком режиме не доходят до видеокарты совсем: один раз показываем их здесь
      const E0 = [];
      scene.traverse(o => o.isInstancedMesh && !PK.C.some(c => c.m === o) && !o._sk && E0.push(o));
      if (LOW) none.push(...E0);
      for (let i = 0; i < E0.length; i += 4)
        BG.add(() => {
          const L = E0.slice(i, i + 4).filter(o => !o.count);
          if (!L.length) return;
          for (const o of L) o.count = 1;
          BR.show(L, cam, scene, true);
          for (const o of L) o.count = 0;
          midP.set(1e9, 0, 0);
        });
      // линия по дороге и портреты машин первый раз нужны на старте: собираем заранее, иначе отсчёт дёргается
      guide(1);
      BR.world(gl_, cam, scene, post.rt);
      FCS.warm(BR);
      BG.add(() => BR.show([gl_], cam, scene));
    }
    BG.end = () => bt('всё готово');
    bt('список');
    if (test) {
      BG.now();
      await TXR?.full(); // снимки и замеры сразу с чёткими поверхностями
    }
  }
  bt('прогрев');
  carUI();
  draw();
  bt('кадр');
  await HU?.warm();
  bt('приборы');
  if (V) {
    bt('к окнам');
    // каждое окно меню один раз открываем под экраном загрузки: первая раскладка заметно дольше следующих
    const t0 = tab;
    for (const t of ['way', 'mode', 'car', 'task', 'shop', t0]) {
      tabTo(t);
      await Promise.race([new Promise(q => requestAnimationFrame(() => setTimeout(q, 0))), new Promise(q => setTimeout(q, 90))]);
    }
    // звук заводим под экраном загрузки: первый запуск занимает заметное время
    bt('окна');
    await Promise.race([V.need, new Promise(q => setTimeout(q, 4000))]);
    bt('голоса');
    snd.start();
    bt('звук');
  }
  window.__ld?.done();
  if (!window.__test) {
    last = performance.now();
    requestAnimationFrame(loop);
  }
  // заставка, за ней меню; в проверках её нет. Первый раз после неё открывается «Как играть»
  const hello = () => {
    if (st == 'menu' && !test && !window.__test && !Acc.asked()) return ACC.open(hello);
    if (store.get('tut1', 0) || (window.__test && !window.__tut)) return;
    if (st != 'menu') return; // уже уехал: окно откроется в следующий раз
    store.set('tut1', 1);
    TUT.open(1);
  };
  // приехали за заездом на другую карту. Записка одноразовая: старая, чужая или непонятная гонку не заводит, игра просто открывает меню
  let go = null,
    ride_ = null;
  try {
    go = sessionStorage.getItem('pk_go');
    sessionStorage.removeItem('pk_go');
  } catch {}
  if (go != null) ride_ = travelIn(go);
  if (test || window.__test || go != null) {
    $('load').style.opacity = 0;
    setTimeout(() => $('load').remove(), 900);
    if (go == null) hello();
  } else FILM.once('intro', { snd: 1 }).then(() => SC.boot()).then(hello); // первый запуск начинается с ролика
  window.ready = 1;
  if (ride_) {
    if (ride_.stage != null) tabTo('way');
    if (ride_.ok) {
      MENU.flow.busy = 1;
      UX_.launch(ride_);
    }
  }
}
const tick = () => new Promise(q => setTimeout(q, 0));

// ---------- дым, пыль, следы
// сами клубы живут и рисуются в слое эффектов (fxl.js), здесь остаётся последняя их сотня: некоторым после рождения задают свою скорость вверх
let pa = [],
  pi = 0;
const NP = 128;
function fxInit() {
  for (let i = 0; i < NP; i++) pa.push({ l: 0 });
}
// искры и обломки
const v3 = new T.Vector3();
let spA = [],
  spi = 0,
  deb,
  dbA = [],
  dbi = 0,
  loose = [];
const NK = 560,
  ND = 230,
  dm = new T.Object3D(),
  dc = new T.Color();
let frA = [],
  fri = 0,
  bl,
  sco = [],
  sci = 0,
  spot;
const NF = 132;
// настоящая лампа большого взрыва и пятна гари. Огонь, дым и свет вокруг рисует слой эффектов
function fireInit() {
  for (let i = 0; i < NF; i++) frA.push({ l: 0 });
  bl = new T.PointLight(0xff8a3a, 0, 60, 1.6);
  bl.layers.enableAll();
  scene.add(bl);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * 6.3,
      R = Math.pow(Math.random(), 0.7) * 40,
      X = 64 + Math.cos(a) * R,
      Y = 64 + Math.sin(a) * R,
      rr = 8 + Math.random() * 16,
      q = x.createRadialGradient(X, Y, 0, X, Y, rr);
    q.addColorStop(0, 'rgba(0,0,0,.20)');
    q.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = q;
    x.fillRect(0, 0, 128, 128);
  }
  const mt = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(c),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  for (let i = 0; i < 12; i++) {
    const o = new T.Mesh(new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), mt);
    o.visible = false;
    o.layers.set(2);
    scene.add(o);
    sco.push(o);
  }
}
// ty: 0 взрыв (кадры один раз), 1 пламя (кадры по кругу)
function fireS(ty, x, y, z, vx, vy, vz, s, l, o = {}) {
  frA[fri++ % NF] = FXL.add(ty ? 4 : Math.random() < 0.4 ? 2 : 3, x, y, z, ty ? s : s * 0.92, ty ? l : l * 0.85, {
    vx,
    vy,
    vz,
    dr: 0.8,
    gs: ty ? 0 : s * 0.35,
    r: ty ? (Math.random() - 0.5) * 0.24 : Math.random() * 6.283,
    h: o.h || 1,
    dl: o.dl || 0,
    sf: ty ? 0.3 : 1.2,
    nr: ty ? 2.2 : 5,
    a: o.k ?? 1,
  });
}
// взрыв машины: ядро, огненный шар, волна сжатого воздуха, пыль, искры, горящие куски, столб дыма
function boom(x, y, z, vx, vz, C = null) {
  VX.boom(x, y, z, vx, vz, 1.2, C, 1);
  bl.position.set(x, y + 2.4, z);
  bl.intensity = U.tod.value.x < 0.3 ? 300 : 140;
  scorch(x, y, z);
}
function scorch(x, y, z) {
  const o = sco[sci++ % sco.length];
  o.position.set(x, y + 0.035, z);
  o.rotation.y = Math.random() * 6;
  o.visible = true;
}
// в видеокарту уходит только занятая часть буфера
function up3(n, ...L) {
  for (const a of L) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, n);
    a.needsUpdate = true;
  }
}
function fire2(dt) {
  bl.intensity *= Math.exp(-dt * 2.6);
  const w = [P, ...riv].find(c => c.wr && vOf(c).burn.value > 0.5 && c.wrT > 0.5);
  if (w) {
    bl.position.set(w.wr.p[0], w.wr.p[1] + 1.3, w.wr.p[2]);
    bl.intensity = Math.max(bl.intensity, (U.tod.value.x < 0.3 ? 90 : 46) * (0.75 + 0.5 * Math.random()));
  }
  if (bl.intensity < 1) bl.intensity = 0;
}
const vOf = c => (c === P ? views[0] : views[c.vi + 1]);
// портреты машин заезда для ленты и окон «Ты сбил», «Тебя сбил»
const FCS = new Faces({
  r,
  scene,
  U,
  cam,
  exp: () => post.fin.uniforms.exp0.value,
  view: vOf,
  key: c => (c === P ? 'я' + OPT.car + JSON.stringify(OPT.sty?.[CARS[OPT.car].id] || 0) + myCol() : c.vi + '|' + (views[c.vi + 1]?.root.uuid || '') + RC[c.vi] + (c.net ? JSON.stringify(c.net.fp?.sty || 0) : '')),
});
// у улетевшей детали краска и надписи остаются на своих местах
const vOwner = g =>
  views.find(
    v =>
      v &&
      v.root &&
      (() => {
        let p = g;
        while (p) {
          if (p === v.root) return true;
          p = p.parent;
        }
      })(),
  );
function freeze(V, k, grp) {
  const M0 = V.body.matrixWorld.clone().invert().multiply(grp.matrixWorld),
    u = V.uB,
    tmp = new T.Matrix4(),
    old = new T.Matrix4();
  k.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m !== V.p1 && m !== V.p2) return;
    o.onBeforeRender = () => {
      old.copy(u.value);
      u.value.copy(tmp.copy(k.matrixWorld).invert().premultiply(M0));
      m.uniformsNeedUpdate = true;
    };
    o.onAfterRender = () => {
      u.value.copy(old);
      m.uniformsNeedUpdate = true;
    };
  });
}
// оторвать деталь: копия летит сама, на машине её больше нет
function tear(grp, c, r, up, spin, life = 5) {
  const W = vOwner(grp),
    pc = W?.skin && !W.stale && !W.fn ? W.skin.piece(grp) : null; // готовый кусок общей сетки: skin.js
  let q;
  if (pc) {
    grp.updateWorldMatrix(true, false);
    q = pc.c.clone().applyMatrix4(grp.matrixWorld);
  } else {
    const b = new T.Box3().setFromObject(grp);
    if (b.isEmpty()) return;
    q = b.getCenter(new T.Vector3());
    grp.updateWorldMatrix(true, true);
  }
  const o = new T.Group(),
    k = pc ? pc.k : grp.clone();
  k.matrix.copy(grp.matrixWorld);
  k.matrix.decompose(k.position, k.quaternion, k.scale);
  k.position.sub(q);
  o.position.copy(q);
  o.add(k);
  scene.add(o);
  if (W) freeze(W, k, grp);
  grp.visible = false;
  if (loose.length > 22) scene.remove(loose.shift().o);
  loose.push({
    o,
    vx: c.vx * (0.8 + Math.random() * 0.35) + (Math.random() - 0.5) * 6,
    vy: up,
    vz: c.vz * (0.8 + Math.random() * 0.35) + (Math.random() - 0.5) * 6,
    l: life,
    h: c.s,
    r,
    ax: new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
    sp: spin,
  });
}
function loseWheel(V, c, n = 1) {
  const L = V.wheels.filter(w => !w.gone);
  for (let i = 0; i < n && L.length > 1; i++) {
    const w = L.splice((Math.random() * L.length) | 0, 1)[0];
    w.gone = true;
    tear(w.g, c, V.g.R, 3.5 + Math.random() * 5, 12);
  }
}
function popHelmet(V, c, p = 1) {
  if (V.hOff) return;
  V.hOff = true;
  tear(V.hlm, c, 0.13, 4 + 4 * p, 9);
}
function dropBumper(V, c, front) {
  tearP(V, c, front ? 'b' : 'u');
}
// панель отрывается целиком: капот вверх, двери вбок, бампер под колёса
function tearP(V, c, k, pw = 1) {
  const e = V.pn[k];
  if (!e || e.st == 2) return;
  const sd = k == 'l' || k == 'm' ? 1 : k == 'r' || k == 'n' ? -1 : 0,
    cy = Math.cos(c.yaw || 0),
    sy = Math.sin(c.yaw || 0);
  tear(e.g, c, k == 'b' || k == 'u' ? 0.16 : 0.07, { h: 5.5, t: 4.8, w: 4.2, b: 2.2, u: 2.4 }[k] * pw || 2.8 * pw, k == 'h' ? 9 : 7, 5.5);
  const o = loose.at(-1);
  if (o) {
    o.vx += cy * sd * 4;
    o.vz -= sy * sd * 4;
    if (k == 'h' || k == 'w' || k == 't') {
      o.vx *= 0.62;
      o.vz *= 0.62;
    }
  }
  e.st = 2;
  snd.play('car', 0.5 / (1 + Math.hypot(c.x - P.x, c.z - P.z) * 0.03), { n: 4, r: 0.8 });
}
// удар снимает прочность с той панели, куда пришёлся; сначала она болтается, потом отлетает
function hitPan(V, c, x, z, f) {
  if (!CF('dmg')) return;
  f *= [0, 0.55, 1, 1.7][CF('dmg')];
  const g = V.g,
    a = (z - g.L[1]) / (g.L[0] - g.L[1]),
    L =
      a > 0.8
        ? [
            ['b', 1],
            ['h', 0.55],
          ]
        : a < 0.2
          ? [
              ['u', 1],
              ['t', 0.5],
              ['w', 0.5],
            ]
          : a > 0.62
            ? [
                ['h', 0.6],
                [x > 0 ? 'l' : 'r', 0.5],
                ['b', 0.4],
              ]
            : a < 0.36
              ? [
                  ['t', 0.6],
                  ['w', 0.5],
                  ['u', 0.4],
                ]
              : [
                  [x > 0 ? 'l' : 'r', 1],
                  [x > 0 ? 'm' : 'n', 1],
                ];
  for (const [k, w] of L) {
    const e = V.pn[k];
    if (!e || e.st == 2 || k == 'l' || k == 'r') continue;
    /* двери не открываются: слетают только при взрыве */ e.hp -= f * w * (0.7 + Math.random() * 0.6);
    if (e.hp <= 0) tearP(V, c, k);
    else if (e.hp < PHP_[k] * 0.62 && !e.st) e.st = 1;
  }
}
const PHP_ = { b: 0.62, u: 0.62, h: 0.8, t: 0.84, l: 0.9, r: 0.9, m: 0.26, n: 0.26, w: 0.66 };
function fx2Init() {
  fireInit();
  for (let i = 0; i < NK; i++) spA.push({ l: 0 });
  const b = new T.BoxGeometry(1, 1, 1, 1, 1, 1),
    p = b.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    p.setXYZ(i, x * (1 + 0.5 * z) + y * 0.4, y, z + 0.35 * x);
  }
  b.computeVertexNormals();
  deb = new T.InstancedMesh(b, fx(new T.MeshStandardMaterial({ roughness: 0.4, metalness: 0.35 }), { key: 'std' }), ND);
  deb.setColorAt(0, dc.set(0));
  deb.frustumCulled = false;
  deb.castShadow = true;
  deb.receiveShadow = true;
  deb.layers.set(1);
  scene.add(deb);
  for (let i = 0; i < ND; i++) {
    dbA.push({ l: 0 });
    dm.scale.setScalar(0);
    dm.updateMatrix();
    deb.setMatrixAt(i, dm.matrix);
  }
}
function sparks(x, y, z, vx, vz, n, pw = 5) {
  for (let i = 0; i < n; i++)
    Object.assign(spA[spi++ % NK], {
      x,
      y,
      z,
      vx: vx * (0.5 + Math.random() * 0.4) + (Math.random() - 0.5) * pw * 1.5,
      vy: Math.random() * pw,
      vz: vz * (0.5 + Math.random() * 0.4) + (Math.random() - 0.5) * pw * 1.5,
      l: 0.25 + Math.random() * 0.55,
      g: y - 0.6,
      b: 0,
    });
}
function debris(x, y, z, vx, vz, n, col, gy) {
  for (let i = 0; i < n; i++) {
    const k = Math.random();
    Object.assign(dbA[dbi], {
      x,
      y: y + Math.random() * 0.4,
      z,
      vx: vx * (0.4 + Math.random() * 0.6) + (Math.random() - 0.5) * 8,
      vy: 1.5 + Math.random() * 5.5,
      vz: vz * (0.4 + Math.random() * 0.6) + (Math.random() - 0.5) * 8,
      l: 2.6 + Math.random() * 2,
      g: gy,
      a: Math.random() * 6,
      b: Math.random() * 6,
      wa: (Math.random() - 0.5) * 26,
      wb: (Math.random() - 0.5) * 26,
      sx: 0.03 + Math.random() * 0.1,
      sy: 0.008 + Math.random() * 0.012,
      sz: 0.03 + Math.random() * 0.08,
    });
    if (k > 0.72) Object.assign(dbA[dbi], { sx: 0.03, sz: 0.035 });
    deb.setColorAt(dbi, k > 0.72 ? dc.setRGB(0.55, 0.68, 0.7) : k > 0.4 ? dc.setHex(col) : dc.setRGB(0.02, 0.02, 0.022));
    dbi = (dbi + 1) % ND;
  }
  deb.instanceColor.needsUpdate = true;
}
const SK0 = [2.2, 1.0, 0.34],
  SK1 = [0.3, 0.95, 2.3],
  SK2 = [1.3, 0.45, 2.3];
function fx2(dt) {
  // искры только рождаются здесь: полёт, отскок и остывание считает видеокарта
  for (let i = 0; i < NK; i++) {
    const s = spA[i];
    if (!(s.l > 0)) continue;
    const b = s.b;
    FXL.spark(s.x, s.y, s.z, s.vx, s.vy, s.vz, s.l * 1.15, s.g, b?.length ? b : b == 2 ? SK2 : b ? SK1 : SK0, 0.013 + Math.random() * 0.012);
    s.l = 0;
  }
  for (let i = 0; i < ND; i++) {
    const s = dbA[i];
    if (!(s.l > 0)) continue;
    s.l -= dt;
    s.vy -= 9.8 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.a += s.wa * dt;
    s.b += s.wb * dt;
    if (s.y < s.g + 0.02) {
      s.y = s.g + 0.02;
      s.vy *= -0.32;
      s.vx *= 0.62;
      s.vz *= 0.62;
      s.wa *= 0.5;
      s.wb *= 0.5;
      if (Math.abs(s.vy) < 0.5) {
        s.vy = 0;
        s.a *= 0.8;
      }
    }
    dm.position.set(s.x, s.y, s.z);
    dm.rotation.set(s.a, s.b, 0);
    // у самой камеры обломок уменьшается, чтобы не закрывать кадр
    dm.scale
      .set(s.sx, s.sy, s.sz)
      .multiplyScalar((s.l < 0.4 ? Math.max(0, s.l) / 0.4 : 1) * clamp((dm.position.distanceTo(cam.position) - 1.2) / 2.6, 0, 1));
    dm.updateMatrix();
    deb.setMatrixAt(i, dm.matrix);
    deb.instanceMatrix.needsUpdate = true;
  }
  for (let i = loose.length - 1; i >= 0; i--) {
    const w = loose[i],
      o = w.o;
    w.l -= dt;
    w.vy -= 9.8 * dt;
    o.position.x += w.vx * dt;
    o.position.y += w.vy * dt;
    o.position.z += w.vz * dt;
    const fr = trk.free,
      l = fr ? { s: 0, d: 0 } : locate(trk, o.position.x, o.position.z, w.h);
    w.h = l.s;
    const f = fr ? null : frame(trk, l.s, {}),
      y =
        (fr
          ? trk.gy(o.position.x, o.position.z) + trk.plat(o.position.x, o.position.z, o.position.y - trk.gy(o.position.x, o.position.z))
          : groundY(f, l.d)) + w.r;
    if (o.position.y < y) {
      o.position.y = y;
      if (w.vy < -3) sparks(o.position.x, y, o.position.z, w.vx * 0.5, w.vz * 0.5, 4, 2);
      w.vy = Math.abs(w.vy) > 1 ? Math.abs(w.vy) * 0.42 : 0;
      const k = w.r > 0.3 ? 0.95 : 0.8;
      w.vx *= k;
      w.vz *= k;
      w.sp *= 0.8;
    }
    if (fr) {
      const q = trk.push(o.position.x, o.position.z, 0.35, Math.max(0, o.position.y - trk.gy(o.position.x, o.position.z)));
      if (q) {
        o.position.x += q[0] * q[2];
        o.position.z += q[1] * q[2];
        const vn = w.vx * q[0] + w.vz * q[1];
        if (vn < 0) {
          w.vx -= 1.5 * vn * q[0];
          w.vz -= 1.5 * vn * q[1];
        }
      }
    }
    const W = fr ? 1e9 : l.d > 0 ? f.wl : f.wr;
    if (Math.abs(l.d) > W - 0.3) {
      const sg = Math.sign(l.d),
        nx = -f.tz * sg,
        nz = f.tx * sg,
        vn = w.vx * nx + w.vz * nz;
      if (vn < 0) {
        w.vx -= 1.5 * vn * nx;
        w.vz -= 1.5 * vn * nz;
      }
    }
    w.vx *= 1 - dt * 0.25;
    w.vz *= 1 - dt * 0.25;
    const v = Math.hypot(w.vx, w.vz);
    if (v > 0.2) {
      v3.set(w.vz / v, 0, -w.vx / v);
      o.rotateOnWorldAxis(v3, (v / Math.max(w.r, 0.25)) * dt);
    }
    o.rotateOnWorldAxis(w.ax, w.sp * dt);
    if (w.l < 0) {
      scene.remove(o);
      loose.splice(i, 1);
    }
  }
  fire2(dt);
}
// ---------- нитро: световые ленты, ударные кольца, свет на асфальте
// факел из труб рисует машина (car.js), жар воздуха, обручи и свет на дороге слой эффектов
let nl;
function nitroInit() {
  nl = new T.PointLight(0x3a8cff, 0, 15, 1.7);
  nl.layers.enableAll();
  scene.add(nl);
}
function nitroFx(dt) {
  for (const c of [P, ...riv]) {
    if (c.nosOn && !c.nw && !c.hid && !c.wr && camD(c.x, c.z) < 130) {
      VX.nitroOn(c, c.nosM);
      if (c === P) {
        shake = Math.min(1, shake + 0.35);
        cc.fk = c.nosM == 2 ? 5 : 2.6; // камера отстаёт одним мягким рывком
      }
    } else if (!c.nosOn && c.nw && !c.hid && !c.wr && camD(c.x, c.z) < 90) VX.nitroOff(c);
    c.nw = c.nosOn;
  }
  const T1 = P.nosOn && !P.wr ? (P.nosM == 2 ? 4.5 : 4) * (0.8 + 0.4 * Math.random()) * (U.tod.value.x < 0.35 ? 0.7 : 1) : 0;
  nl.intensity += (T1 - nl.intensity) * Math.min(1, dt * 12);
  nl.color.setHex(P.nosM == 2 ? 0x8f7bff : 0x5aa0ff);
  const L = pv.g.L[1] - 1.1;
  nl.position.set(P.x + Math.sin(P.yaw) * L, yOf(P) + 0.7, P.z + Math.cos(P.yaw) * L);
}
// баллон забран: кольцо вокруг машины, искры, баллон улетает в шкалу
function rgA(c, z, s, col, vk) {
  VX.car(c, z, s, col, vk);
}
function took(m) {
  const col = m == 2 ? [1.3, 0.7, 2.4] : [0.5, 1.1, 2.4];
  for (let i = 0; i < 3; i++) rgA(P, 1.2 - i * 1.3, 1.15 + i * 0.12, col, 1, 0.5);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283,
      r = 1.5,
      cy = Math.cos(P.yaw),
      sy = Math.sin(P.yaw),
      lx = Math.cos(a) * r;
    Object.assign(spA[spi++ % NK], {
      x: P.x + cy * lx,
      y: yOf(P) + 0.7 + Math.sin(a) * 0.8,
      z: P.z - sy * lx,
      vx: P.vx + cy * Math.cos(a) * 3,
      vy: Math.sin(a) * 3 + 1.5,
      vz: P.vz - sy * Math.cos(a) * 3,
      l: 0.25 + Math.random() * 0.3,
      g: yOf(P),
      b: m,
    });
  }
  HU?.gain();
}
function sparksN(c, n) {
  const L = vOf(c).g.L[1] - 0.1,
    x = c.x + Math.sin(c.yaw) * L,
    z = c.z + Math.cos(c.yaw) * L,
    y = yOf(c) + 0.5;
  for (let i = 0; i < n; i++)
    Object.assign(spA[spi++ % NK], {
      x,
      y,
      z,
      vx: c.vx * 0.55 + (Math.random() - 0.5) * 9,
      vy: Math.random() * 4,
      vz: c.vz * 0.55 + (Math.random() - 0.5) * 9,
      l: 0.2 + Math.random() * 0.4,
      g: y - 0.5,
      b: 0,
    });
}
function rainStep(dt) {
  if (RUN.w && (RUN.w.l -= dt) > 0) {
    for (let i = 0; i < 2; i++)
      if (Math.random() < 0.8) {
        puff(RUN.w.x, RUN.w.y + 0.3, RUN.w.z, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, 0.45, 0.55, [0.75, 0.8, 0.86], 1.1);
        pa[(pi - 1) % NP].vy = 7.5 + Math.random() * 2.5;
      }
  }
  RN?.update(dt, st == 'race' || st == 'grid' || st == 'finish');
  if (st != 'menu') GS?.update(dt);
}
function puff(x, y, z, vx, vz, sz, al, c, life) {
  pa[pi++ % NP] = VX.puff(x, y, z, vx, vz, sz, al, c, life);
}
const SMK = [0.62, 0.6, 0.58],
  SMP = [0.62, 0.6, 0.58],
  DST = [0.42, 0.33, 0.21],
  GDS = [0.52, 0.46, 0.37];
// своя машина целиком: собирается один раз и остаётся в гараже
function carOf(i) {
  if (!pvs[i]) {
    const k = CARS[i],
      v = (pvs[i] = new CarView(
        gl,
        A,
        0,
        PAINT[OPT.cols[k.id] || 0][1] ?? k.col,
        i,
        null,
        0x23282e, // тёмный комбинезон: в салоне видны рукава
        OPT.sty?.[k.id]?.num ?? null,
        (UI2 ? UI2.styleOf(k) : OPT.sty?.[k.id])?.rim || null,
      ));
    scene.add(v.root);
    paintUp(v, k);
  }
  return pvs[i];
}
// машину собрали заново: сетки и рисунки прежней, которых нет больше ни у кого, освобождают видеопамять
function scrap(v) {
  if (v.X) return v.dispose(); // новая машина: своё убирает сама, общий файл остаётся
  const G = new Set(),
    X = new Set(),
    each = (o, f) => {
      if (o.geometry) f(G, o.geometry);
      for (const m of [].concat(o.material || [])) for (const k in m) if (m[k]?.isTexture) f(X, m[k]);
    };
  v.root.traverse(o => each(o, (S, q) => S.add(q)));
  for (const r of [scene, gl.scene]) r.traverse(o => each(o, (S, q) => S.delete(q)));
  if (v.tD?.value) X.add(v.tD.value); // номер и надписи на бортах у каждой машины свои
  for (const q of [...G, ...X]) q.dispose();
}
function pickCar(i) {
  if (CARS[i].ext && !pvs[i] && !Cargo.get(CARS[i].id)) {
    // машины ещё нет в памяти: везём, а на витрине пока стоит прежняя
    GAR?.bring(i).then(ok => ok && pickCar(i));
    return false;
  }
  OPT.car = i;
  queueMicrotask(() => NET?.R?.presence({ car: OPT.car, col: myCol(), sty: mySty() }).catch(() => {}));
  snd.setCar(CARS[i].snd || CARS[i].id);
  pv = carOf(i);
  pvs.forEach((v, k) => (v.root.visible = k == i));
  pv.hop = 1.1;
  views[0] = pv;
  Object.assign(P, { tough: 1, turnK: 0.6, driftK: 1, driftA: 1, ram: 1 }, CARS[i].ph);
  const G = pv.g;
  P.hw = Math.max(...G.hubs.map(h => Math.abs(h[0]))) + 0.15 * Math.max(...G.W);
  P.fL = G.L[0];
  P.rL = G.L[1];
  P.hu_ = null;
  P.hl = Math.max(G.L[0], -G.L[1]);
  carTone(myCol());
}
function paintUp(v, k) {
  const x = PAINT[OPT.cols[k.id] || 0],
    m = v.p1,
    cc0 = m.clearcoat;
  m.color.setHex(x[1] ?? k.col);
  m.metalness = x[3] ?? 0.5;
  m.roughness = x[4] ?? 0.36;
  m.clearcoat = x[5] === 0 ? 0.001 : 1;
  if (UI2) wear(v, k, UI2.styleOf(k));
  if (v === pv) carTone(myCol());
}
let UX_ = null; // для проверок: те же действия, что у мастерской
let UI2 = null,
  SC = null; // сцены: scene.js
const mySty = () => (UI2 ? packSty(UI2.styleOf(CARS[OPT.car], 1)) : null);
function effects(dt) {
  const wheel = (c, i) => {
    const s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      [x, z] = vOf(c).g.hubs[i];
    return [c.x + s * z + k * x, c.z + k * z - s * x];
  };
  const sp = Math.abs(P.speed);
  for (let i = 0; i < 4; i++) {
    const f = i < 2,
      su = P.ws[i],
      ld = P.load[i] / 3300,
      sl = Math.max(Math.abs(P.sl[i]) * Math.min(1, sp / 7), Math.abs(P.kap[i]) * 0.8);
    const [x, z] = wheel(P, i),
      y = yOf(P) + 0.028 + (su == 1 ? P.wy[i] : 0);
    const on = su < 2 && P.air < 0.05 && (sp > 3 || Math.abs(P.kap[i]) > 0.3) && sl > 0.135 && ld > 0.15;
    if (on) {
      const a = clamp((sl - 0.12) * 3 * Math.min(1.5, ld), 0.06, 0.72);
      SF.wheel(P, i, x, y - 0.006, z, 0, a, f ? 0.135 : 0.16);
      if (Math.random() < dt * 95 * a) puff(x, y + 0.2, z, P.vx * 0.2, P.vz * 0.2, 0.3 + 0.32 * a, (0.3 + 0.34 * a) * (RN?.on ? 0.4 : 1), SMP, 1.5 + a); // на мокром шины почти не дымят
    } else if (P.air < 0.05 && !P.wr) SF.wheel(P, i, x, y - 0.006, z, su, su > 1 ? sl : SF.pt > 0 ? SF.press : 0, f ? 0.135 : 0.16);
    else SF.mk.cut(i);
    if (su > 1 && P.air < 0.05 && sp > 4) SF.clods(P, x, y, z, dt, f ? 0.6 : 1.3);
    if (su > 1 && P.air < 0.05 && sp > 5 && Math.random() < dt * (su == 3 ? 34 : 14) * Math.min(1, sp / 22))
      puff(x, y + 0.1, z, P.vx * 0.35, P.vz * 0.35, su == 3 ? 0.8 : 0.5, su == 3 ? 0.34 : 0.16, su == 3 ? GDS : DST, su == 3 ? 1.5 : 0.9);
  }
  rainStep(dt);
  fx2(dt);
  if (P.scr > 5 && !P.wr && !/hedge|wood/.test(SF.kind) && Math.random() < dt * (/conc|brick/.test(SF.kind) ? 34 : 60))
    VX.scrape(P.sx, yOf(P) + 0.3 + Math.random() * 0.35, P.sz, P.vx, P.vz, yOf(P));
  SF.update(dt);
  P.scr0 = P.scr;
  P.scr = 0;
  for (const c of [P, ...riv]) {
    const near = Math.hypot(c.x - cam.position.x, c.z - cam.position.z) < 140;
    if (!near) continue;
    if (
      U.wet.value > 0.3 &&
      !RN?.on &&
      !c.wr &&
      !c.hid &&
      !(c.alt > 0.2) &&
      Math.abs(c.speed) > 24 &&
      !inn_ &&
      Math.random() < dt * (c === P ? 16 : 11)
    ) {
      const s = Math.random() < 0.5 ? 0.8 : -0.8,
        X = Math.sin(c.yaw),
        Z = Math.cos(c.yaw);
      puff(c.x - X * 1.7 + Z * s, yOf(c) + 0.16, c.z - Z * 1.7 - X * s, c.vx * 0.42, c.vz * 0.42, 0.42, 0.085, [0.2, 0.21, 0.27], 0.55);
    }
    if (c.wr) {
      const p = c.wr.p,
        v = c.wr.v;
      if (c.wrT < 3.4 && Math.random() < dt * 34) {
        const bn = vOf(c).burn.value > 0.5;
        puff(p[0], p[1] + 0.3, p[2], v[0] * 0.3, v[2] * 0.3, bn ? 1.7 : 1.1, bn ? 0.7 : 0.5, [0.06, 0.058, 0.056], bn ? 3.4 : 2.4);
        if (bn && Math.random() < 0.72) {
          const s = 1.3 + Math.random() * 1.3;
          fireS(
            1,
            p[0] + (Math.random() - 0.5) * 1.5,
            p[1] - 0.25 + s * 0.8,
            p[2] + (Math.random() - 0.5) * 2.4,
            v[0] * 0.92,
            0.25,
            v[2] * 0.92,
            s,
            0.55 + Math.random() * 0.5,
            { g: c.wr.g - 0.4 },
          );
          if (Math.random() < 0.3) {
            const q = 0.5 + Math.random() * 0.6;
            fireS(1, p[0], c.wr.g + q * 0.9, p[2], 0, 0, 0, q, 1.6 + Math.random() * 1.8, { g: c.wr.g });
          }
        }
      }
      const e = c.wr.ev;
      for (const k of e) {
        sparks(k[0], k[1], k[2], v[0], v[2], Math.min(26, (k[3] * 3) | 0), 5);
        if (k[3] > 3.5) {
          debris(k[0], k[1], k[2], v[0] * 0.6, v[2] * 0.6, 3, c === P ? myCol() : RC[c.vi], c.wr.g);
          k[4] ? snd.wall(k[3], SF.what(k[0], k[2]).k) : snd.car(k[3] * 0.9, c === P ? null : c);
          if (k[4]) SO?.wreck(k[0], k[2], c.wr.v[0], c.wr.v[2], k[3]);
          const V = vOf(c),
            l = V.root.worldToLocal(v1.set(k[0], k[1], k[2]));
          const n = v2.set(-l.x, 0.5 - l.y, -l.z * 0.4).normalize();
          V.dent(l.x, l.y, l.z, n.x, n.y, n.z, Math.min(0.2, k[3] * 0.02), 0.9);
          if (c === P) shake = Math.min(1, shake + 0.4);
        } else for (let i = 0; i < 2; i++) puff(k[0], k[1] + 0.1, k[2], v[0] * 0.3, v[2] * 0.3, 0.8, 0.25, DST, 1.3);
      }
      e.length = 0;
    } else if (c.dmg > 0.5 && Math.random() < dt * 22 * c.dmg) {
      const s = Math.sin(c.yaw),
        k = Math.cos(c.yaw);
      puff(c.x + s * 1.5, yOf(c) + 0.75, c.z + k * 1.5, c.vx * 0.55, c.vz * 0.55, 0.5, 0.34 * c.dmg, [0.13, 0.13, 0.135], 1.8);
    }
  }
  for (const c of PL.cars)
    if (c.wr && Math.hypot(c.x - cam.position.x, c.z - cam.position.z) < 90) {
      // шины визжат и дымят, пока сбитую несёт на колёсах; из-под капота идёт пар
      const b = c.b,
        R = b.R,
        v = Math.hypot(b.v[0], b.v[2]);
      if (!b.z && v > 4 && b.on && R[4] > 0.6 && Math.random() < dt * 40) puff(c.x, c.y + 0.15, c.z, c.vx * 0.2, c.vz * 0.2, 0.7, 0.26, SMK, 1.6);
      if (c.wt < 25 && Math.random() < dt * 7) {
        const l = c.hl * 0.75;
        puff(b.p[0] + R[2] * l + R[1] * 0.4, b.p[1] + R[5] * l + R[4] * 0.4, b.p[2] + R[8] * l + R[7] * 0.4, 0, 0, 0.5, 0.24, [0.2, 0.2, 0.21], 2);
      }
    }
  for (const c of riv) {
    if (c.wr) continue;
    if (Math.hypot(c.x - cam.position.x, c.z - cam.position.z) > 90) continue;
    if (c.surf[0] > 1 && c.v > 6 && Math.random() < dt * 20) {
      const [x, z] = wheel(c, 2 + ((Math.random() * 2) | 0));
      puff(x, yOf(c) + 0.15, z, c.vx * 0.3, c.vz * 0.3, 0.7, 0.25, DST, 1.2);
    }
    if (Math.abs(c.ys) > 0.12 && Math.random() < dt * 44) {
      const [x, z] = wheel(c, 2 + ((Math.random() * 2) | 0));
      puff(x, yOf(c) + 0.2, z, c.vx * 0.2, c.vz * 0.2, 0.42, 0.34, SMK, 1.5);
    }
  }
}

// ---------- заезд
let st = 'menu',
  tRace = 0,
  cd = 0,
  lamps = 0,
  paused = false,
  lapT = 0,
  lapsT = [],
  bestS = store.get(KB, null),
  bestG = store.get(KG, null),
  bestR = null,
  curG = [],
  valid = true,
  camI = store.get('cam', 0),
  fin = null,
  order = [],
  overT = 0;
const yOf = c => groundY(c.f, c.d) + (c.alt || 0);
function grid() {
  if (!BG.done && BG.n) BG.now(); // в гонку можно попасть и мимо шторки
  M = CUR && !CUR.net ? ruleOf(CUR) : MODES[CF('mode')] || MODES[0];
  const lv = CF('lvl'),
    L = [0.86, 0.93, 0.985, 1.02][lv] * PACE[RN ? RN.pick(CF('wet')) : 0], // в дождь осторожнее и соперники
    n = M.id == 'hunt' ? (CITY ? CF('cops') || HUNT.n[lv] : M.n7) : CUR?.train ? 1 : M.n7;
  if (!CUR?.net)
    RV.forEach((v, i) => {
      if (RC[i] != v[1]) {
        RC[i] = v[1];
        RCs[i] = new T.Color(v[1]).getHexString();
        views[i + 1].p1.color.setHex(v[1]);
      }
    });
  NAMES = nicks(7, myName());
  riv = CUR?.net
    ? netGrid()
    : (M.id == 'hunt' ? (CITY ? [7, 8, 9, 10] : [3, 1, 2]) : M.id == 'duel' ? [CF('bk') ?? 0] : NAMES.map((_, i) => i))
        .slice(0, M.id == 'race' && !CUR ? Math.min(n, OPT.rv) : n)
        .map((vi, i) => {
          const du = M.id == 'duel',
            c = new Rival(
              trk,
              du ? L + 0.02 + (CF('edge') || 0) : M.id == 'smash' ? L * 0.84 : L * (1 - 0.005 * i),
              vi * 17 + 5,
            );
          c.vi = vi;
          c.name = M.id == 'hunt' ? (CITY ? 'Патруль ' + (i + 1) : ['Fang', 'Scar', 'Wolf'][i]) : CF('boss') || NAMES[vi];
          c.block = [0, 0.25, 0.6, 0.8][lv];
          c.fin = null;
          c.lap = 1;
          c.hunt = M.id == 'hunt';
          c.agg = c.hunt ? 0 : [0.12, 0.34, 0.5, 0.65][lv] + (CF('boss') ? 0.25 : 0);
          c.band = lv || du || M.id != 'race' ? 0 : 0.08; // только новичок чуть ждёт отставшего тебя
          c.pro = c.hunt ? 0 : [0.4, 0.8, 1.1, 1.4][lv]; // насколько резко перестраивается и как охотно бьёт разворотом
          rivalTune(c, lv, i);
          rivalLook(c, lv);
          c.arm = [];
          c.iq = [0.45, 0.8, 0.93, 1][lv];
          c.held = du && CF('boss') ? 4 : M.id == 'elim' && CUR && !CUR.net && lv > 0 && i > 3 ? 5 : lv > 0 && /race|elim|duel/.test(M.id) ? (lv < 2 ? 3 : i < 2 ? 2 : 1) : 0; // двое едут за победой, остальные охотятся на тебя; босс держит дуэль до последних километров
          c.near = CUR && !CUR.net ? 1 : 0;
          if (c.near && /elim|race/.test(M.id) && lv > 1) c.dmK = 0.65; // семеро стреляют в одного, а без звезды ступень не пускает дальше
          if (c.fair) c.held = c.band = 0;
          c.end = (LAPS() || 1e3) * trk.L;
          if (c.hunt) {
            c.place(-(46 + 9 * i), (i - 1) * 3);
            c.react = 1.2;
          } else c.place(-(8.2 + 9 * i + 2.55), i % 2 ? -2.5 : 2.5);
          return c;
        });
  P.me = 1;
  UI2?.smoke();
  FCS.ask([P, ...riv]);
  P.tc = !!OPT.tc;
  P.hlp = [0, 0.3, 1][OPT.tc] ?? 0.3;
  if (RN) {
    RN.set(RN.pick(CF('wet')));
    RN.reset();
    GS.reset();
  }
  todSet();
  tune();
  PL.O = CUR?.net ? { ...OPT, pk: CF('pk'), obs: CF('obs') } : OPT;
  if (SO) SO.OPT = PL.O;
  SO?.reset();
  CSH?.reset();
  if (trk.hzA) trk.hzS = CF('obs') ? trk.hzA : []; // заграждения выключены: соперникам тоже нечего объезжать
  SF?.reset();
  PL.reset(CUR?.net || CUR?.train ? 0 : M.id == 'smash' ? Math.max(9, ([0, 3, 6, 10][OPT.tr] * 1.6) | 0) : [0, 3, 6, 10][OPT.tr]);
  if (CUR?.net && CUR.tr) PL.flowOn(CUR.tr, () => NET.since()); // в комнате поток у всех один и тот же
  P.fin = null;
  P.name = 'Ты';
  // сразу за последним соперником: их может быть меньше семи (настройка «Соперники»)
  const slot = riv.length && !riv[0].hunt ? riv.length : 0;
  P.dnf = 0;
  P.place(-(8.2 + 9 * slot + 2.55), slot ? (slot % 2 ? -2.5 : 2.5) : n ? -2.5 : 0);
  if (CUR?.net) {
    P.place(...slotAt(NET.order()));
    P.nt = 0;
  }
  P.pitch = P.roll = P.heave = 0;
  tRace = 0;
  lapT = 0;
  lapsT = [];
  bestR = null;
  curG = [];
  valid = true;
  fin = null;
  P.lapN = 1;
  P.nos = 0.35;
  P.n2 = 0;
  P.land = 0;
  P.dmg = 0;
  P.ghost = 0;
  P.wr = null;
  slow = 0;
  RUN = {
    tram: 0,
    props: 0,
    onc: 0,
    on2: 0,
    cash: 0,
    sl: 0,
    kill: 0,
    wrecks: 0,
    score: 0,
    pend: 0,
    mult: 1,
    comboT: 0,
    drift: 0,
    dr: 0,
    near: 0,
    gate: 0,
    left: M.time || 0,
    out: 22,
    lives: M.lives || 0,
    crashLap: 0,
    jump: 0,
    barrel: 0,
    flip: 0,
    top: 0,
    air: 0,
  };
  RUN.gs = 0;
  gateAt();
  if (AR) {
    AR.reset(CUR?.train ? true : !!CF('arm') && !/stunt|gates/.test(M.id));
    AR.dn = CUR?.net && CUR.dn ? 2.6 : 1;
    P.arm = [];
  }
  PO?.reset(M.id == 'hunt');
  PKS?.reset();
  HU?.reset();
  P.emp = P.sh = P.shH = P.fan = P.icy = P.flat = 0;
  if (KC) kcEnd();
  if (!CUR?.net) {
    const sw = !calm;
    riv.forEach((c, i) => appear(c, 0.02 + i * (sw ? 0.17 : 0.2)));
    appear(P, sw ? 1.75 : 0.35);
  }
  LT.length = 0;
  AIR?.reset();
  VX?.reset();
  document.body.classList.remove('dead');
  U.gust.value.z = 0;
  views.forEach(v => v.repair());
  pvs.forEach(v => v.repair());
  for (const w of loose) scene.remove(w.o);
  loose = [];
  sco.forEach(o => (o.visible = false));
  if (bl) bl.intensity = 0;
  W.lights.forEach(m => m.color.setHex(0x160202));
  cc.init = 0;
  $('feed').replaceChildren();
}
const smk = () => RUN.kill * 3 + RUN.tram;
const LAPS = () => (M.id == 'race' ? CF('laps') : CUR?.laps && M.laps ? CUR.laps : M.laps || 0);
// прокачка и дождь меняют саму физику машины
const NETPH = { power: 1.24, aero: 1.35, drag: 0.88, gripK: 1.04, off: 0.9, turnK: 0.7, driftK: 1.08, driftA: 1.05, tough: 1, ram: 1 };
// в комнате у всех одна и та же основа под разными кузовами, а купленные улучшения действуют
// u: ступень улучшения, q: ползунок настройки. Теми же формулами мастерская показывает числа
// fx: прибавки деталей мастерской (fxOf)
function ride(u0, q, ph, id = CARS[OPT.car].id, fx) {
  const N = !!CUR?.net,
    b = ph || (N ? NETPH : CARS[OPT.car].ph),
    fav = PERK[id]?.u, // конёк машины: это улучшение у неё сильнее в полтора раза
    u = k => u0(k) * (k == fav ? FAVK : 1);
  const R = {
    sens: ([0.72, 1, 1.4][OPT.sens] ?? 1) * (1 + 0.05 * u('h')) * (1 + 0.15 * q('ts')),
    power: (b.power || 1) * (1 + 0.045 * u('e') + 0.018 * u('k') + 0.018 * u('m')) * (1 - 0.05 * q('tg')),
    gripK: (b.gripK || 1) * (1 + 0.024 * u('t') + 0.008 * u('m')) * (1 - 0.012 * q('td')) * (CITY ? 1.08 : 1.12),
    brkK: 1.45 * (1 + 0.07 * u('b')),
    shK: 1 - 0.09 * u('k'),
    turnK: Math.min(1.1, (b.turnK || 0.6) * (1 + 0.04 * u('t') + 0.03 * u('h') + 0.02 * u('m') + 0.03 * q('tk')) * (CITY ? 1 : 1.42)),
    driftK: (b.driftK || 1) * (1 + 0.045 * u('d') + 0.012 * u('h')) * (1 + 0.05 * q('td')),
    driftA: (b.driftA || 1) * (1 + 0.11 * q('td')),
    nosK: 1 - 0.07 * u('n'),
    nosP: 1 + 0.05 * u('n'),
    drag: (b.drag || 1) * (1 - 0.036 * u('w')) * (1 - 0.05 * q('tg')),
    aero: (b.aero || 1) * (1 + 0.05 * u('w')),
    off: (b.off || 1) * (1 - 0.07 * q('tk')),
    stf: 1 - 0.18 * q('tk'),
    tough: (b.tough || 1) * (1 - 0.05 * u('a')), // полная броня: урон меньше на 40%. Раньше было 80%, и машину почти нельзя было сбить
    ram: b.ram || 1,
    finK: b.finK || 1,
    accK: b.accK || 1,
  };
  return wearFx(R, fx, id);
}
const fxNow = (c, s) => fxOf(s || UI2.styleOf(c), KDF[c.id]);
function tune() {
  PKS?.clear(P);
  const s = UI2 ? UI2.styleOf(CARS[OPT.car]) : {};
  Object.assign(P, ride(upOf, k => s[k] || 0, undefined, undefined, UI2 ? fxNow(CARS[OPT.car], s) : null));
  P.wet = GRIP[RN?.wx || 0];
  if (pv && UI2) wear(pv, CARS[OPT.car], s);
}
// Шансы равные: у соперника та же машина и те же восемь ступеней улучшений, что можно купить тебе, та же формула ride и тот же урон.
// Новичок почти на заводской, гонщик вложился в две-три вещи, у профи и легенды всё на сто процентов
// Во сколько раз сильнее: новичок и гонщик наравне, профи на 6,5 %, легенда на 16,5 %. В карьере ступень надо суметь пройти, там скорость берёт половину прибавки, а стреляют и жмут нитро так же
// детали мастерской у соперников: у профи и легенды стоит весь обвес, у гонщика половина
const FULL = { aero: 16, drag: 0.8, kg: -4, power: 1.8, grip: 0.8, drift: 0, off: 0, tough: 0 },
  HALF = { aero: 7, drag: 0.4, kg: 0, power: 0.8, grip: 0.3, drift: 0, off: 0, tough: 0 };
const EDGE = [1, 1, 1.065, 1.165],
  edgeOf = lv => (CUR?.net ? 1 : CUR ? 1 + (EDGE[lv] - 1) / 2 : EDGE[lv]) || 1;
function rivalTune(c, lv, i) {
  const k = CARS[RV[c.vi]?.[0]],
    r = () => c.R(),
    love = [(r() * 10) | 0, (r() * 10) | 0, (r() * 10) | 0]; // во что вкладывался этот гонщик
  // «Честный темп» (OPT.fair): те же улучшения и детали, что у тебя, без прибавок скорости, догоняния и ожидания. Уровни отличаются только решениями
  c.fair = OPT.fair && !CUR && !c.hunt ? 1 : 0;
  c.up = {};
  UPS.filter(x => x[0] != 'g').forEach((x, j) => (c.up[x[0]] = c.fair ? upOf(x[0]) : lv > 1 || (c.hunt && lv) ? UPM : lv ? Math.min(UPM, 2 + ((r() * 3) | 0) + (love.includes(j) ? 3 : 0)) : Math.min(3, ((r() * 2) | 0) + (love[0] == j ? 2 : 0))));
  // у каждой машины свой характер, но класс у всех один: на три четверти соперник такой же быстрый, как машина игрока. Иначе на Civic против Veyron шансов бы не было
  const mine = CARS[OPT.car].ph,
    ph = CUR?.net || !k?.ph?.power ? NETPH : { ...k.ph };
  if (ph !== NETPH && mine?.power) for (const q of ['power', 'drag', 'finK', 'accK', 'gripK', 'turnK', 'aero']) ph[q] = (ph[q] || 1) + ((mine[q] || 1) - (ph[q] || 1)) * 0.75;
  const R = (c.rd = ride(q => c.up[q], () => 0, ph, k?.id || '', c.fair ? (UI2 ? fxNow(CARS[OPT.car], UI2.styleOf(CARS[OPT.car])) : null) : lv > 1 ? FULL : lv ? HALF : null));
  c.finK = R.finK;
  c.accK = R.accK;
  c.pw = R.power;
  c.dragK = R.drag;
  c.crn = Math.sqrt(R.gripK / 1.08);
  c.brkQ = R.brkK / 1.45;
  c.nosP = R.nosP;
  c.nosK = R.nosK;
  // профи и легенда сильнее полностью прокачанной машины игрока во всём: так велел владелец 26.12.2026
  c.edge = c.hunt ? HUNT.edge[lv] : c.fair ? 1 : edgeOf(lv);
  c.leg = c.hunt || c.fair || CUR?.net || lv < 3 ? 0 : CUR ? 0.5 : 1;
  c.cutP = [0.3, 0.42, 0.65, 1][lv] ?? 0.4;
  c.lv = lv;
  c.soul = CF('boss') ? soulOf(CF('boss')) : null; // характер босса: brain.js
  if (c.soul?.cut) c.cutP = 1;
  if (c.fair) c.skill *= WIT.bend[lv] / [0.86, 0.93, 0.985, 1.02][lv];
  c.tough = R.tough / c.edge;
  // настоящие размеры кузова: столкновения считаются по ним
  const g = views[c.vi + 1]?.g || k?.g;
  if (g?.L) {
    c.fL = g.L[0];
    c.rL = g.L[1];
    if (g.hubs) c.hw = Math.max(...g.hubs.map(h => Math.abs(h[0]))) + 0.15 * Math.max(...g.W);
  }
}
// вид под прокачку: у профи большое крыло и обвес, у гонщика небольшой спойлер, у новичка заводской кузов
function rivalLook(c, lv) {
  const v = views[c.vi + 1],
    k = CARS[RV[c.vi]?.[0]];
  if (!v?.real || !k || !SET_KIT) return;
  const L = (key, W) => [...(lv > 1 ? BEST[k.id]?.[key] || [] : []), ...W].find(n => fits(k.id, key, n) && (v.X ? v.X.kit.has(key + n) : v.constructor.kits.has(k.id + '_' + key + n))) || 0,
    s = lv > 1 ? { sp: L('sp', [[5, 7, 6, 11, 4, 3], [6, 5, 14, 7, 4, 3], [7, 11, 5, 4, 3]][c.vi % 3]), sl: L('sl', [3, 6, 5, 2, 1]), sk: L('sk', [5, 3, 2, 1]), df: L('df', [5, 3, 2, 1]) } : lv ? { sp: L('sp', [[3, 2, 4], [2, 3], [4, 3, 2]][c.vi % 3]) } : {},
    q = [s.sp, s.sl, s.sk, s.df].join();
  if ((v.kq || ',,,') === q || (!v.kq && !lv)) return;
  v.kq = q;
  v.unprep?.();
  dress(v, s, CarView.M);
  v.stale = 1;
}
const SET_KIT = !Q.lo; // на слабых компьютерах соперники без обвеса: меньше деталей в кадре
// ворота режима «Ворота»: одна арка переезжает на следующую точку
// ---------- гонка с друзьями
const myName = () => store.get('nick', '');
// настройки гонки в комнате: меняет хозяин, друзья видят сразу
const NDEF = { laps: 3, tod: 3, wet: 3, arm: 1, pk: 1, dmg: 2, dn: 0, tr: 1, obs: 1 },
  NCAN = { map: TRACKS.filter(t => t.net !== 0).map(t => t.id), laps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], tod: [0, 1, 2, 3], wet: [0, 1, 2, 3], arm: [0, 1], pk: [0, 1, 2], dmg: [0, 1, 2, 3], dn: [0, 1], tr: [0, 1, 2, 3], obs: [0, 1] };
let nBy = ''; // кто менял последним
const nset = () => ({ ...NDEF, ...store.get('nset', {}) }),
  // менять может любой в комнате: у гостя это просьба хозяину, он ставит и рассылает всем
  nsetTo = (k, v, by) => {
    if (!NCAN[k]?.includes(v)) return;
    if (NET.R && NET.code && !NET.host) {
      NET.edit(k, v);
      return netUI();
    }
    nBy = by || myName() || '';
    if (k == 'map') {
      // другая карта это перезагрузка: хозяин открывает комнату с тем же кодом, друзья приезжают следом сами
      if (v === OPT.map || nsetTo.go) return;
      nsetTo.go = 1;
      NET.R.presence({ set: { ...nset(), by: nBy, map: v } }).catch(() => {});
      hint('Меняем карту у всех. Комната останется');
      return void setTimeout(() => {
        OPT.map = v;
        save();
        again();
        location.reload();
      }, 1200);
    }
    store.set('nset', { ...nset(), [k]: v });
    if (k == 'tod' || k == 'wet') {
      OPT[k] = v;
      save();
      if (st == 'menu') wetSet();
    }
    NET.share();
    netUI();
  };
const NET = new Net({
  me: () => ({ nm: myName(), car: OPT.car, col: myCol(), sty: mySty(), pgs: PAY?.got() }),
  set: () => ({ map: OPT.map, ...nset(), by: nBy, wx: RN ? RN.pick(nset().wet) : 0 }), // wx: погода уже выпала, у всех в комнате она как у хозяина
  map: () => OPT.map,
  racing: () => st == 'race' || st == 'grid',
  ui: () => netUI(),
  // условия поменяли, когда ты уже нажал «Готов»
  changed: by => (snd.UIS.leave(), hint((by && by != myName() ? by + ' поменял условия' : 'Условия поменялись') + '. Нажми «Готов» ещё раз')),
  pay: (f, p) => PAY?.seen(f, p),
  joined(f) {
    snd.UIS.join();
  },
  left(f, w) {
    PAY?.left(f, w);
    snd.UIS.leave();
    const n = NV[f.slot];
    if (n) n.v.root.visible = false;
    f.lb?.remove();
  },
  remap(m) {
    // такой карты здесь нет: у друга игра новее. Перезапуск ничего не даст, вышло бы по кругу
    if (!NCAN.map.includes(m)) return void NET.quit().then(() => ((NET.err = 'У друга другая версия игры. Обновите обе'), netUI()));
    OPT.map = m;
    save();
    again();
    location.reload();
  },
  start(o) {
    const pick = (v, L, d) => (L.includes(v) ? v : d),
      n = NET.F.length + 1;
    CUR = {
      net: 1,
      n: n > 2 ? 'Гонка с друзьями' : 'Дуэль с другом',
      t: n > 2 ? 'На старте ' + n + ' машины' : NET.name(NET.F[0]) + ' рядом на старте',
      mode: MODES.findIndex(m => m.id == 'duel'),
      laps: clamp(o.laps | 0 || 2, 1, 10),
      tod: pick(o.tod, [0, 1, 2, 3], 3),
      wet: pick(o.wx, [0, 1, 2], 0),
      arm: pick(o.arm, [0, 1], 1),
      pk: pick(o.pk, [0, 1, 2], 1),
      dmg: pick(o.dmg, [0, 1, 2, 3], 2),
      dn: pick(o.dn, [0, 1], 0),
      tr: pick(o.tr, [0, 1, 2, 3], 0),
      obs: pick(o.obs, [0, 1], 1),
      lvl: 1,
    };
    paused = false;
    $('over').hidden = true;
    // хозяин начал гонку, а у тебя открыты настройки или справка: закрываем, иначе они останутся поверх гонки
    if (!$('sets').hidden) UI2.closeSets();
    if (!$('how').hidden) TUT.close();
    TUT.hide(); // карточка учебного заезда
    document.body.classList.remove('tr_');
    if (!$('book').hidden) BOOK.close();
    $('acc').hidden = true;
    if (!$('ask').hidden) MENU.askClose();
    FILM?.stop();
    if (UI2.ph.on) UI2.photo(0);
    // пока ждал друзей, начал свой заезд: тот отменяется, а кнопка старта снова свободна
    MENU.flow.done();
    MENU.reset();
    // примерка без покупки в гонку не едет: ни деталь, ни машина
    SHOP?.drop();
    WANT = null;
    if (!hasCar(OPT.car)) {
      pickCar([OPT.last, 0, ...CARS.keys()].find(i => CARS[i] && !CARS[i].off && hasCar(i) && GAR.here(i)) ?? 0);
      save();
    }
    document.activeElement?.blur?.();
    snd.start();
    SC?.reveal(CUR.n, CUR.t);
    grid();
    mode('grid');
  },
  armed(f, k, b, z, n) {
    const c = f.car;
    if (c && AR && st == 'race') AR.remote(c, k, b, z, n);
  },
  // весть о встрече: снаряд ka, преграда kb, сколько потеряли. Вторая такая же ничего не меняет
  met(f, e) {
    if (AR && st == 'race') AR.told(...e);
  },
  // снаряды из этой машины больше не видят цели (1) или съедены (2); 3: друг закрылся дымом на столько секунд
  lost(f, how, L) {
    if (!AR || st != 'race') return;
    if (how == 4) f.car && AR.sprung(L[0], f.car);
    else if (how > 2) f.car && (f.car.smk = Math.max(0, Math.min(6, +L[0] || 0)));
    else AR.lose(L, how);
  },
  said(f, i) {
    feed(NET.name(f) + ': ' + SAY[i], 't');
    snd.UIS.chat();
    f.sy = [SAY[i], U.time.value + 3];
  },
  broke: L => SO?.far(L),
  tossed: e => PL?.flowHit(e),
  edited(f, k, v) {
    nsetTo(k, v, NET.name(f));
  },
  kicked(vx, vz, big, f, kk, dm = 1, key = '') {
    if (st != 'race' || P.wr || P.ghost > 0 || (P.sh > 0 && big < 2 && !kk)) return; // удар кузовом щит не пускает, снаряд он отобьёт в armMe
    if (key && (AR?.spent(key) || (P.hopT > 0 && P.alt > 0.55))) return; // у нас этот снаряд уже погашен или прошёл под прыжком
    if (big > 1 || kk) {
      const l = Math.hypot(vx, vz) || 1,
        k = big == 2 ? 0 : big > 2 ? 2 : 1; // ядро, комета и дракон снимают столько же, сколько в обычной гонке
      // стрелок это машина друга: приборы показывают, с какой стороны прилетело
      return armMe(k, f.car || { name: NET.name(f) }, vx / l, vz / l, dm, kk || k);
    }
    P.dmg = 1;
    crashMe(vx, vz, big, NET.name(f));
  },
  gone(f) {
    const c = f.car;
    if (c && !c.out && st != 'menu') {
      c.hid = 1;
      views[c.vi + 1].root.visible = false;
      if (c.fin != null) return; // доехал и ушёл: в таблице остаётся на своём месте
      c.out = 1;
      msg(NET.name(f) + ' вышел', riv.some(q => !q.out) ? '' : 'Можешь доехать один', 3);
    }
  },
  back(f) {
    const c = f.car;
    if (!c || !c.out || st == 'menu') return;
    c.out = c.hid = 0;
    views[c.vi + 1].root.visible = true;
    msg(NET.name(f) + ' на трассе', '', 2);
  },
});
// машина друга своя в каждом месте комнаты: кузов и цвет как у него
const NV = [];
function netView(f) {
  let k = clamp(f.fp?.car | 0, 0, CARS.length - 1);
  if (CARS[k].off) k = 0;
  let n = NV[f.slot];
  if (!n) n = NV[f.slot] = { vi: RV.length + f.slot, k: -1 };
  // у друга новая машина, а её файл ещё едет: пока стоит прежняя
  if (CARS[k].ext && n.k != k && !Cargo.get(CARS[k].id, Q.lo ? 1 : 0)) {
    Cargo.need(CARS[k].id, Q.lo ? 1 : 0).catch(e => console.error(e));
    if (n.k >= 0) return n;
    k = 0;
  }
  const col = clamp(f.fp?.col ?? CARS[k].col, 0, 0xffffff);
  const sj = JSON.stringify(f.fp?.sty ?? 0),
    st_ = n.sj !== sj ? unpackSty(f.fp?.sty) : n.st_;
  if (n.k != k || st_?.rim !== n.st_?.rim) {
    const was = n.v;
    if (was) scene.remove(was.root);
    n.sj = null;
    n.v = new CarView(gl, A, Q.lo ? 1 : 0, col, k, CARS[k].liv, [0x1450b8, 0x2a8f4a, 0xc9a227][f.slot], null, st_?.rim || null);
    n.v.noMg = 1;
    n.k = k;
    n.col = null;
    scene.add(n.v.root);
    if (was) scrap(was);
    views[n.vi + 1] = n.v;
  }
  if (n.col !== col) {
    n.v.p1.color.setHex(col);
    n.col = col;
    RC[n.vi] = col;
    RCs[n.vi] = new T.Color(col).getHexString();
  }
  if (n.sj !== sj) {
    n.sj = sj;
    n.st_ = st_;
    if (st_) wear(n.v, CARS[k], { ...st_, col });
  }
  return n;
}
function netGrid() {
  return NET.F.map(f => {
    const n = netView(f),
      c = new NetCar(trk, f),
      o = NET.orderOf(f);
    c.vi = n.vi;
    c.name = NET.name(f);
    c.fin = null;
    c.lap = 1;
    const g = CARS[n.k].g;
    c.hl = Math.max(g.L[0], -g.L[1]);
    c.place(...slotAt(o));
    f.car = c;
    return c;
  });
}
const slotAt = o => [-10.75, [-2.7, 2.7, -7.6, 7.6][o] ?? 0]; // все в один ряд
// витрина: машины всей комнаты стоят рядом
function lobby(dt) {
  if (st != 'menu' && CUR?.net) return;
  const on = st == 'menu' && NET.R && NET.F.length;
  const box = $('names');
  if (!on) {
    if (box.firstChild) box.replaceChildren();
    for (const n of NV) if (n && st == 'menu') n.v.root.visible = false;
    cc.lob = 0;
    return;
  }
  cc.lob = NET.F.length;
  NET.F.forEach((f, i) => {
    const n = netView(f),
      c = f.lc || (f.lc = new NetCar(trk, f)),
      g = CARS[n.k].g,
      // на экране первый друг справа от тебя, остальные вторым рядом в просветах: никто не уходит под панели
      d = 0.6 + [3.3, -2.7, -6.3][i],
      s = SHOW + [-3.7, -6.9, -3.7][i];
    c.vi = n.vi;
    c.place(s, d);
    c.yaw = P.yaw;
    c.steer = 0.34;
    c.speed = 0;
    n.v.sync(c, yOf(c), c.f, 1, dt);
    n.v.root.visible = true;
    if (!f.lb) {
      f.lb = document.createElement('div');
      box.append(f.lb);
    } else if (f.lb.parentNode !== box) box.append(f.lb);
    tag(f.lb, c, g.H, NET.name(f), f.fp.r);
  });
  let me = cc.lb;
  if (!me) {
    me = cc.lb = document.createElement('div');
  }
  if (me.parentNode !== box) box.append(me);
  tag(me, P, pv.g.H, myName() || 'Ты', NET.rdy);
}
// имена друзей над машинами в гонке: сколько до них метров и что они сказали. Рисуют их приборы (Hud.tags), здесь только слова
function raceTags() {
  if (!CUR?.net || st == 'menu') return;
  if (cc.lb?.parentNode) cc.lb.remove();
  let lead = P.dist;
  for (const f of NET.F) {
    const c = f.car;
    if (!c) continue;
    if (f.lb?.parentNode) f.lb.remove();
    if (c.hid || c.out || st == 'finish') continue;
    lead = Math.max(lead, c.dist);
    const g = c.dist - P.dist,
      D = Math.hypot(c.x - P.x, c.z - P.z),
      say = f.sy && f.sy[1] > U.time.value ? f.sy[0] : null;
    c.nm = say ? NET.name(f) + ': ' + say : NET.name(f) + (D > 18 ? '  ' + (g > 0 ? '+' : '−') + Math.round(Math.abs(g)) + ' м' : '');
  }
  // отставшему немного помогает мотор, чтобы ехать рядом, а не в разных концах города
  {
    let bh = -1e9;
    for (const f of NET.F) {
      const c = f.car;
      if (c && !c.hid && !c.out) bh = Math.max(bh, c.dist);
    }
    const up = lead - P.dist;
    P.cu = up > 1 ? 4.6 * sstep(20, 220, up) : bh > -1e8 ? -2.4 * sstep(90, 340, P.dist - bh) : 0;
  }
}
// линия на дороге: синяя держи газ, жёлтая внимание, красная тормози или в занос
let gl_;
function vPlayer() {
  const k = [P.gripK, P.turnK, trk].join();
  if (vPlayer.k === k && vPlayer.t === trk) return vPlayer.v;
  vPlayer.k = k;
  vPlayer.t = trk;
  const N = trk.N,
    v = new Float32Array(N),
    tk = Math.min(0.98, (P.turnK || 0.6) * 0.55 + 0.5),
    m = 2.06 * P.gripK * (P.wet || 1) * tk,
    q = 2.1 / 1330;
  for (let i = 0; i < N; i++) {
    const c = Math.abs(trk.lk[i]) + 1e-5;
    v[i] = c > m * q * 1.05 ? Math.min(95, Math.sqrt((m * 9.81) / (c - m * q))) : 95;
  }
  for (let r = 0; r < 2; r++)
    for (let i = N - 1; i >= 0; i--) {
      const n = v[(i + 1) % N];
      v[i] = Math.min(v[i], Math.sqrt(n * n + 2 * 12 * trk.ds));
    }
  return (vPlayer.v = v);
}
const HF = CITY ? 12 : 7.5;
function guide(warm) {
  const on =
    OPT.line && (st == 'race' || st == 'grid') && !P.wr && M.id != 'free' && !P.br && P.alt < 1.2 && P.off != null
      ? 1
      : OPT.line && !CITY && (st == 'race' || st == 'grid') && !P.wr;
  const n = 54;
  if (!gl_) {
    if (!on && !warm) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('c', new T.BufferAttribute(new Float32Array(n * 8), 4).setUsage(T.DynamicDrawUsage));
    const I = [];
    for (let i = 0; i < n - 1; i++) {
      const o = i * 2;
      I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
    g.setIndex(I);
    gl_ = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: 2,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        polygonOffsetUnits: -6,
        uniforms: { t: U.time, uN: U.night },
        vertexShader:
          'attribute vec4 c;varying vec4 k;varying float e;void main(){k=c;e=mod(float(gl_VertexID),2.)*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'uniform float t,uN;varying vec4 k;varying float e;void main(){/* чёткие перья: край сглажен ровно на точку экрана, вдаль сливаются в ровную полосу; по ним вперёд бежит волна */float q=k.a/4.2+abs(e)*.36,w=max(fwidth(q),1e-4),s=fract(q);float a=smoothstep(0.,w*1.4,s)*smoothstep(.44+w*1.4,.44,s);a=mix(a,.44,smoothstep(.22,.55,w));float we=max(fwidth(e),1e-4),pu=exp(-fract(t*1.5-k.a/21.)*4.);vec3 c=k.rgb;float f=length(c);c=normalize(c+1e-4);gl_FragColor=vec4((c*(1.05+.9*pu)+vec3(.22)*pu)*mix(1.25,.95,uN),a*min(1.,f)*smoothstep(1.,1.-we*1.5,abs(e))*.86);}',
      }),
    );
    gl_.frustumCulled = false;
    gl_.renderOrder = 3;
    gl_.name = 'guide';
    gl_.layers.set(2);
    scene.add(gl_);
  }
  gl_.visible = !!on;
  if (!on) return;
  const V = vPlayer(),
    p = gl_.geometry.attributes.position,
    c = gl_.geometry.attributes.c,
    s0 = Math.ceil((P.s + 7) / 2.4) * 2.4,
    G_ = guide.f || (guide.f = {}),
    v = Math.max(P.speed, 24),
    c2 = lane(trk, P.s, P.d);
  for (let i = 0; i < n; i++) {
    const s = s0 + i * 2.4,
      f = frame(trk, s, G_),
      a = (s - P.s - 7) / (n * 2.4),
      F2 = c2 && forkAt(trk, s), // по второй дороге развилки
      m2 = F2 ? midAt(trk, F2, s) : 0,
      d = m2 + lerp(clamp(P.d - c2, -HF + 1, HF - 1), (F2 ? F2.line : trk.line)[f.i] * 0.62, sstep(0, 0.55, a)),
      w = 0.72,
      r = v / V[f.i],
      fa = Math.min(1, a * 9) * Math.min(1, (1 - a) * 3) * (r > 0.93 ? 1 : 0.72);
    for (const k of [0, 1]) {
      const q = d + (k ? w : -w);
      p.setXYZ(i * 2 + k, f.x + f.tz * q, groundY(f, q) + 0.045, f.z - f.tx * q);
      const C = r < 0.93 ? [0.12, 0.62, 1] : r < 1.03 ? [1, 0.72, 0.05] : [1, 0.1, 0.04];
      c.setXYZW(i * 2 + k, C[0] * fa, C[1] * fa, C[2] * fa, s % 4200);
    }
  }
  p.needsUpdate = c.needsUpdate = true;
}
// занос копит рывок: искры из-под колёс меняют цвет, на выходе машина выстреливает
let dfT = 0;
function driftFx(dt) {
  const t = P.tier || 0;
  if (t > dfT) {
    snd.UIS.tier(t);
    rumble(0.2 + t * 0.15, 0.4, 120);
  }
  dfT = t;
  if (P.mz && P.mt > 0) {
    const m = P.mz;
    P.mz = 0;
    feed(['', 'Рывок', 'Сильный рывок', 'Мощный рывок'][m], 'g');
    rumble(0.8, 0.5, 220);
    const L = pv.g.L[1] - 0.2;
    for (let i = 0; i < m; i++)
      rgA(P, L - i * 0.6, 0.5 + i * 0.22, m == 3 ? [1.1, 0.5, 2.2] : m == 2 ? [2.2, 1, 0.3] : [0.45, 0.95, 2.2], 0.86, 0.34);
    stat('boost', 1);
  }
  if (!P.ds || !t || P.wr || st != 'race') return;
  const sy = Math.sin(P.yaw),
    cy = Math.cos(P.yaw),
    y = yOf(P) + 0.12,
    z = pv.g.L[1] + 0.75;
  for (const e of [-1, 1])
    for (let k = 0; k < 1 + t; k++)
      if (Math.random() < dt * 70) {
        const x = P.x + sy * z + cy * e * 0.95,
          zz = P.z + cy * z - sy * e * 0.95;
        Object.assign(spA[spi++ % NK], {
          x,
          y,
          z: zz,
          vx: P.vx * 0.35 + (Math.random() - 0.5) * 5,
          vy: 1.5 + Math.random() * 3.5,
          vz: P.vz * 0.35 + (Math.random() - 0.5) * 5,
          l: 0.18 + Math.random() * 0.3,
          g: y - 0.1,
          b: t == 1 ? 1 : t == 2 ? 0 : 2,
        });
      }
}
function tag(e, c, h, t, r) {
  v3.set(c.x, yOf(c) + h + 0.42, c.z).project(cam);
  const ok = v3.z < 1 && Math.abs(v3.x) < 1.1;
  e.style.display = ok ? '' : 'none';
  if (!ok) return;
  e.style.transform = `translate(${((v3.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - v3.y * 0.5) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
  set(e, t + (r ? ' ✓' : ''));
  e.className = r ? 'r' : '';
}
let gate;
const GSTEP = CITY ? 430 : 560;
function gateAt() {
  if (!gate) {
    gate = new T.Group();
    const mt = new T.MeshBasicMaterial({ color: new T.Color(0.25, 1.6, 3.2) }),
      b = (w, h, x, y) => {
        const o = new T.Mesh(new T.BoxGeometry(w, h, 0.22), mt);
        o.position.set(x, y, 0);
        gate.add(o);
      };
    b(0.22, 5.4, 7.4, 2.7);
    b(0.22, 5.4, -7.4, 2.7);
    b(15, 0.22, 0, 5.4);
    const sh = new T.Mesh(
      new T.PlaneGeometry(14.6, 5.2),
      new T.MeshBasicMaterial({
        color: new T.Color(0.1, 0.6, 1.3),
        transparent: true,
        opacity: 0.13,
        side: 2,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    sh.position.y = 2.7;
    gate.add(sh);
    gate.traverse(o => o.layers.set(2));
    scene.add(gate);
  }
  gate.visible = M.id == 'gates' && st != 'menu';
  const f = frame(trk, (RUN.gate + 1) * GSTEP, {});
  gate.position.set(f.x, f.y, f.z);
  gate.rotation.y = Math.atan2(f.tx, f.tz);
}
// следующая обязательная точка: столб света, между точками едешь как хочешь
const nextCp = () => trk.cps[(P.cp || 0) % trk.cps.length];
let bcn;
function beacon() {
  return;
  if (!bcn) {
    bcn = new T.Group();
    const mt = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: 2,
      blending: T.AdditiveBlending,
      uniforms: { t: U.time },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 v;uniform float t;void main(){float a=pow(clamp(1.-v.y,0.,1.),2.2);float s=.55+.45*step(.5,fract(v.y*9.-t*1.3));gl_FragColor=vec4(vec3(1.,.66,.10)*a*s*.55,1.);}',
    });
    const c = new T.Mesh(new T.CylinderGeometry(11, 11, 26, 48, 1, true).translate(0, 13, 0), mt);
    c.layers.set(2);
    c.renderOrder = 7;
    c.frustumCulled = false;
    bcn.add(c);
    scene.add(bcn);
  }
  const on = st == 'race' && !/stunt|free|smash|hunt/.test(M.id);
  bcn.visible = on;
  if (!on) return;
  const q = nextCp();
  bcn.position.set(q.x, trk.gy(q.x, q.z), q.z);
  const d = Math.hypot(q.x - P.x, q.z - P.z);
  bcn.children[0].scale.set(1, Math.min(3, 0.5 + d / 140), 1);
}
// подсказка дороги: слишком быстро для поворота, короткий путь, прыжок, дорога к отметке, занос. Обычные повороты видно на карте.
// Показывает её hud.js, и только когда середина сверху свободна
let cueK = '';
function turnCue() {
  if (!HU) return;
  const on = st == 'race' && !P.wr && trk.free && !/stunt|free|smash/.test(M.id);
  let t = '',
    c = '';
  if (on) {
    let k = null,
      bd = 1e9;
    for (const q of trk.cor) {
      let g = q.s - P.s;
      if (g < -trk.L / 2) g += trk.L;
      if (g > 4 && g < bd) {
        bd = g;
        k = q;
      }
    }
    let D = null,
      dg = 1e9;
    for (const q of trk.dia) {
      let g = (q.s0 % trk.L) - P.s;
      if (g < -trk.L / 2) g += trk.L;
      if (g > -45 && g < dg) {
        dg = g;
        D = q;
      }
    }
    if (P.br) {
      if (P.br.b.roof && P.alt > 3 && P.br.b.r2 - P.br.u > 8) {
        t = 'Прыжок ' + Math.max(0, Math.round((P.br.b.r2 - P.br.u) / 10) * 10) + ' м';
        c = 'rf';
      }
    } else if (D && dg < 190 && P.off < 14) {
      t = (D.sg > 0 ? '↖ ' : '↗ ') + (D.roof ? 'По крыше' : 'Сквозь дом') + (dg > 10 ? ' ' + Math.round(dg / 10) * 10 + ' м' : '');
      c = 'rf';
    } else if (k && bd < 230 && k.k > 1 / 145 && P.off < 14 && P.alt < 2) {
      if (P.speed > Math.sqrt(27 / k.k) && bd < 120) {
        t = (k.sg > 0 ? '← ' : '') + 'Тормози' + (k.sg > 0 ? '' : ' →');
        c = 'hot';
      }
    }
  }
  if (on && !t && P.off >= 30 && P.alt < 1 && !P.dia) {
    const q = nextCp(),
      a = Math.atan2(q.x - P.x, q.z - P.z) - P.yaw,
      w = Math.atan2(Math.sin(a), Math.cos(a));
    t =
      (Math.abs(w) < 0.5 ? '↑' : Math.abs(w) > 2.5 ? '↓' : w > 0 ? '←' : '→') +
      ' ' +
      Math.round(Math.hypot(q.x - P.x, q.z - P.z) / 10) * 10 +
      ' м до отметки';
  }
  if (P.ds && on) {
    t = 'Занос ' + Math.round(RUN.dr || 0) + ' м' + ['', ', рывок', ', рывок ×2', ', рывок ×3'][P.tier || 0];
    c = 'dr d' + (P.tier || 0);
  }
  const key = t + c;
  if (key !== cueK) {
    cueK = key;
    HU.cue(t, c);
  }
}
// ---------- задания
const FMT = (k, v) => (k == 'air' ? v.toFixed(1).replace('.', ',') : Math.floor(v));
function stat(k, v, max) {
  const o = STAT[k] || 0;
  STAT[k] = max ? Math.max(o, v) : o + v;
  if (STAT[k] === o) return;
  let any = 0;
  TASKS.forEach((t, i) => {
    if (t[2] == k && !DONE.includes(i) && STAT[k] >= t[3] - 1e-6) {
      DONE.push(i);
      any = 1;
      const e = EXTRA.find(x => x[2] == DONE.length);
      // в заезде сообщение маленькое сверху, а на итогах и в меню задание показываем наградой
      (RUN.got ||= []).push({ k: 'task', t: t[0], s: t[1], ic: TASKIC[k] }, ...(e ? [{ k: 'col', t: e[0], s: 'Уже в мастерской, раздел «Краска»', c: e[1] }] : []));
      if (st == 'menu' && window.ready) SC?.gift(RUN.got.splice(0));
      else if (st == 'race') toast(t[0], e ? 'Задание выполнено. Открыта краска: ' + e[0] : 'Задание выполнено, ' + DONE.length + ' из ' + TASKS.length);
    }
  });
  const dq = DRV.hit(k);
  if (dq) {
    any = 1;
    (RUN.got ||= []).push({ k: 'day', t: dq.t, s: 'Награда ' + dq.pay + ' ₽ ждёт в окне «Испытания дня»' });
    if (st == 'race') toast(dq.t, 'Испытание дня выполнено');
  }
  if (any || U.time.value - (stat.t || 0) > 3) {
    stat.t = U.time.value;
    store.set('stat', STAT);
    if (any) {
      store.set('done', DONE);
      snd.UIS.task();
    }
  }
}
// задание выполнено посреди заезда: одна строка сверху, ждёт, пока там не будет ничего важнее
function toast(a, b) {
  HU?.say(a, b, 3, { p: 1, w: 30, c: 'gold' });
}
const TOLD = {}; // сколько раз уже рассказали про способность
// мелкая строка справа под временем. Сколько их и какая важнее, решает hud.js
function feed(t, c = '') {
  HU?.note(t, c);
}
function cash(n) {
  RUN.cash += n;
}
// очки серии: каждый новый трюк подряд дороже
function trick(name, pts) {
  if (M.id == 'stunt') {
    RUN.pend += pts;
    RUN.comboT = 4.2;
    feed(name + (RUN.mult > 1 ? '  ×' + RUN.mult : '') + '  +' + Math.round(pts * RUN.mult), 't');
    RUN.score += pts * RUN.mult;
    RUN.mult = Math.min(8, RUN.mult + 1);
  } else feed(name, 't');
}
function onLand(a, d) {
  // слабый прыжок почти ничего не даёт, сильный наливает треть бака: важны и скорость на взлёте, и время в воздухе
  const q = clamp(((P.jv || 0) - 16) / 50, 0, 1) * clamp((a - 0.3) / 1.2, 0, 1),
    big = q > 0.5,
    n = 0.01 + 0.24 * q + (d ? 0.09 * d.n : 0);
  P.nos = Math.min(1, P.nos + n);
  stat('air', a, 1);
  RUN.jump++;
  stat('jump', 1);
  cash(5 + 70 * q);
  const nm = d ? (d.k == 1 ? (d.n > 1 ? 'Двойная бочка' : 'Бочка') : 'Сальто') : (big ? 'Мощный прыжок ' : q < 0.12 ? 'Слабый прыжок ' : 'Прыжок ') + a.toFixed(1).replace('.', ',') + ' с';
  if (d) {
    cash(120 * d.n);
    if (d.k == 1) {
      stat('barrel', d.n);
      RUN.barrel += d.n;
    } else {
      stat('flip', 1);
      RUN.flip++;
    }
  }
  if (M.id == 'stunt') trick(nm, d ? (d.k == 1 ? 700 * d.n : 900) : 60 + 640 * q);
  else msg(nm, 'нитро +' + Math.round(n * 100) + '%', 1.6);
}
function modeStep(dt) {
  const sp = Math.abs(P.speed);
  RUN.top = Math.max(RUN.top, sp * 3.6);
  if (sp * 3.6 > (STAT.top || 0) + 2) stat('top', sp * 3.6, 1);
  // занос
  if (!P.wr && P.air < 0.05 && sp > 13 && (P.slipR > 0.16 || P.slide > 0.2) && P.surf[1] < 2 && !(P.adv < 0.35)) {
    // adv: доля хода вдоль трассы за последние полторы секунды, кружение на месте не занос
    RUN.dr += sp * dt;
    RUN.drift += sp * dt;
    RUN.drT = 0.35;
  } else if (RUN.dr > 0 && (RUN.drT -= dt) < 0) {
    if (RUN.dr > 18) {
      trick('Занос ' + Math.round(RUN.dr) + ' м', RUN.dr * 9);
      cash(Math.min(90, RUN.dr * 0.8));
      P.nos = Math.min(1, P.nos + Math.min(0.09, RUN.dr * 0.0011));
      stat('drift', RUN.drift, 1);
    }
    RUN.dr = 0;
  }
  if (RUN.comboT > 0 && (RUN.comboT -= dt) <= 0 && RUN.mult > 1) RUN.mult = 1;
  // впритирку
  for (const c of riv) {
    if (c.wr || c.out || c.ghost > 0 || P.wr) {
      c.pg = null;
      continue;
    }
    let g = c.s - P.s;
    if (g > trk.L / 2) g -= trk.L;
    if (g < -trk.L / 2) g += trk.L;
    if (c.touch > 0) c.touch -= dt;
    if (
      c.pg != null &&
      c.pg > 0 &&
      g <= 0 &&
      c.pg - g < 9 &&
      Math.abs(c.d - P.d) < 3.3 &&
      P.speed - c.speed > 3 &&
      !(c.touch > 0) &&
      P.air < 0.05
    ) {
      P.nos = Math.min(1, P.nos + 0.025);
      RUN.near++;
      stat('near', 1);
      trick('Впритирку', 200);
      cash(15);
      snd.play('near', 0.6);
    }
    c.pg = g;
  }
  // воздушный мешок: сядь на хвост, и машину потянет вперёд
  {
    let on = 0;
    if (!P.wr && P.air < 0.05 && sp > 28)
      for (const c of [...riv, ...PL.cars]) {
        if (c.wr || c.out || c.onc || c.still) continue;
        let g = c.s - P.s;
        if (g < -trk.L / 2) g += trk.L;
        if (g > 5 && g < 30 && Math.abs(c.d - P.d) < 1.7 && c.speed > 9) {
          on = 1;
          break;
        }
      }
    RUN.sl = on ? Math.min(1.5, RUN.sl + dt) : Math.max(0, RUN.sl - dt * 2);
    if (on) {
      const a = 2.6 * Math.min(1, RUN.sl) * dt;
      P.vx += Math.sin(P.yaw) * a;
      P.vz += Math.cos(P.yaw) * a;
      P.nos = Math.min(1, P.nos + dt * 0.01);
      if (RUN.sl > 0.7 && !RUN.slm) {
        RUN.slm = 1;
        feed('Воздушный мешок', 'g');
      }
    } else if (RUN.sl <= 0) RUN.slm = 0;
  }
  // встречная полоса
  if (!trk.free && CITY && PL.max && P.d > 1.5 && sp > 27 && P.fwd > 0.5 && !P.wr && P.air < 0.05) {
    RUN.on2 += sp * dt;
    P.nos = Math.min(1, P.nos + dt * 0.05);
    RUN.on3 = 0.5;
  } else if (RUN.on2 > 0 && (RUN.on3 -= dt) < 0) {
    if (RUN.on2 > 140) {
      trick('Встречка ' + Math.round(RUN.on2) + ' м', RUN.on2 * 2);
      cash(RUN.on2 * 0.25);
      stat('onc', RUN.on2);
    }
    RUN.on2 = 0;
  }
  if (M.id == 'hunt') PO?.step(dt);
  // стоять и пятиться в погоне нельзя: патруль рядом задерживает. Иначе три звезды давали за езду на месте.
  // Полным ходом счёт идёт, когда экипаж вплотную и ты стоишь; выбираешься от стены или патруль ещё далеко: втрое медленнее
  if (M.id == 'hunt' && !P.wr) {
    let c = null,
      near = 18;
    if (P.speed < 8 && tRace > 4)
      for (const q of riv) {
        const r = Math.hypot(q.x - P.x, q.z - P.z);
        if (!q.wr && r < near && !(Math.abs(q.y - P.y) > 3)) ((near = r), (c = q));
      }
    RUN.bust = c ? (RUN.bust || 0) + dt * (near < 8 ? 1 : 0.6) * (P.speed < 3 ? 1 : 0.55) : Math.max(0, (RUN.bust || 0) - dt * 2);
    if (RUN.bust > 0.8 && !(RUN.bw > U.time.value)) {
      RUN.bw = U.time.value + 2.4;
      msg('Тебя берут!', 'Жми газ', 1.4);
    }
    if (RUN.bust > HUNT.bust[CF('lvl') | 0]) {
      RUN.bust = 0;
      crashMe(0, 0, 1, c.name, undefined, ['Задержан', c.name, 'Стоял рядом с патрулём']);
    }
  }
  if (M.id == 'stunt' || M.id == 'smash') P.nos = Math.min(1, P.nos + dt * 0.035);
  if (M.time) {
    RUN.left -= dt;
    if (RUN.left <= 10 && Math.ceil(RUN.left) != RUN.lc && RUN.left > 0) {
      RUN.lc = Math.ceil(RUN.left);
      snd.UIS.last(RUN.lc);
    }
    if (RUN.left <= 0) {
      RUN.left = 0;
      return endMode();
    }
  }
  if (M.id == 'gates') {
    if (P.dist >= (RUN.gate + 1) * GSTEP) {
      RUN.gate++;
      // после двадцать второй времени дают всё меньше: и вне карьеры заезд когда-нибудь кончается
      const x = Math.max(0, RUN.gate - 22) * 0.12,
        add = (CITY ? Math.max(3, Math.max(6.1, 10.4 - RUN.gate * 0.32) - x) : Math.max(4, Math.max(7.4, 12.2 - RUN.gate * 0.24) - x)) * ((RUN.gate > 8 && M.tight) || 1); // tight: у ступени карьеры после восьмых ворот время возвращают скупее
      RUN.left += add;
      feed('Ворота ' + RUN.gate + ', +' + add.toFixed(1).replace('.', ',') + ' с', 'g');
      if (RUN.gate == 8 && M.tight) msg('Первая звезда', 'Дальше времени дают меньше', 2);
      snd.UIS.gate();
      gateAt();
    }
    gate.scale.y = 1 + 0.03 * Math.sin(U.time.value * 5);
  }
  // карьера: набрал на три звезды, дальше ехать незачем. Раньше ступень ждала, пока выйдет время, а ворота его всё добавляли
  if (CUR && !CUR.net && !CUR.train && M.need) {
    const x = { smash: smk(), stunt: RUN.score, gates: RUN.gate }[M.id];
    if (x >= M.need[2]) {
      msg('Три звезды!', 'Ступень пройдена', 2.4);
      return endMode();
    }
  }
  if (M.id == 'elim') {
    RUN.out -= dt;
    const L = [P, ...riv.filter(c => !c.out)];
    if (RUN.out <= 0) {
      RUN.out = 22;
      const w = L.sort((a, b) => a.dist - b.dist)[0];
      if (w === P) {
        RUN.place = L.length;
        crashMe(0, 0, 1, null, undefined, ['Ты выбыл', 'Последнее место', '']);
        return endMode();
      }
      w.out = 1;
      if (!w.wr) wreckCar(w, 4.5, [3, 1, 1], 1);
      w.wrT = 0;
      msg(w.name + ' вылетел', L.length - 1 > 1 ? 'Осталось ' + (L.length - 1) : '', 2);
      if (L.length == 2) {
        RUN.place = 1;
        return endMode();
      }
    }
  }
  // разбитые соперники возвращаются поближе к игроку
  if (M.id == 'smash' || M.id == 'hunt')
    for (const c of riv) {
      if (c.wr) continue;
      let g = c.s - P.s;
      if (g > trk.L / 2) g -= trk.L;
      if (g < -trk.L / 2) g += trk.L;
      const hu = c.hunt;
      // экипаж безнадёжно отстал, застрял или разбит: подмога приходит сзади, а каждый второй раз из-за поворота навстречу погоне
      const bw = hu && PO.bw; // ты едешь против хода трассы: и отставание считается в ту сторону
      if (bw) g = -g;
      if (hu && Math.max(c.v, c.rv || 0) < 5 && P.speed > 15) c.stk = (c.stk || 0) + dt;
      else c.stk = 0;
      // ушёл по другой дороге развилки и отстал: подмога выедет на твою
      c.oth = hu && trk.forks && g < -14 && split(trk, P, c) ? (c.oth || 0) + dt : 0;
      // сам не выбрался: Rival.step через 0,7 с ищет другую дорогу, через 1,4 с сдаёт назад
      if (c.rj || c.stk > (hu ? 2.3 : 1.6) || c.oth > 1.8 || g < -(hu ? 130 : 70) || g > (bw ? 200 : hu ? 480 : 330)) {
        c.rj = c.stk = c.oth = 0;
        const fw = hu && !bw && !P.wr && P.speed > 18 && !riv.some(q => q !== c && q.hunt && !q.wr && PO.rel(q) > 12),
          ah = fw ? PO.ahead() : 0, // впереди некуда поставить незаметно: приходит сзади
          at = ah || P.dist + (hu ? (bw ? 1 : -1) * (52 + (c.vi % 4) * 9) : 90 + Math.random() * 130 + c.vi * 14),
          i = ((Math.floor(at / trk.ds) % trk.N) + trk.N) % trk.N;
        put(c, at, beside(trk, P, at), trk.line[i]);
        c.v = hu ? (ah ? P.speed * 0.62 : Math.max(P.speed * 1.05, 22)) : trk.v[i] * 0.55;
        if (bw) {
          c.uT = 1;
          c.uS = 1;
          c.tn = PO.bv;
          c.rv = c.v;
          c.v = 0;
        }
        c.ghost = 1;
        if (hu) appear(c);
      }
    }
}
// Уехал от легенд далеко: они появляются в двухстах метрах позади и едут чуть быстрее тебя. Так велел владелец 26.12.2026
const LEG = { far: 340, back: 200, wait: 14 };
function legends(dt) {
  if (P.wr || P.speed < 15 || CUR?.net || !/^(race|elim|duel)$/.test(M.id) || (RUN.lgT = (RUN.lgT || 0) - dt) > 0) return;
  RUN.lgT = 0.4; // по одному, чтобы не вышли из воздуха кучей
  if (LAPS() && LAPS() * trk.L - P.dist < 260) return;
  let c = null;
  for (const q of riv)
    if (q.leg && !q.wr && !q.out && !q.rf && q.fin == null && P.dist - q.dist > LEG.far && !(q.tpT > tRace) && (!c || q.dist > c.dist)) c = q;
  if (!c) return;
  const busy = at => {
    if (riv.some(q => q !== c && !q.out && Math.abs(q.dist - at) < 12)) return 1;
    const s = ((at % trk.L) + trk.L) % trk.L,
      near = (q, m) => Math.abs(((q - s + trk.L * 1.5) % trk.L) - trk.L / 2) < m;
    return PL.cars.some(q => near(q.s, 20)) || trk.ramps.some(r => near(r.s + 5, 14)) || trk.dia?.some(D => near(D.s0, 14));
  };
  let at = P.dist - LEG.back,
    n = 0;
  while (n++ < 20 && busy(at)) at -= 13;
  if (at < 0 || busy(at) || at <= c.dist) return;
  const i = Math.floor((((at % trk.L) + trk.L) % trk.L) / trk.ds) % trk.N;
  // впереди съезд на короткий путь: сразу в его ряду, иначе не успеет перестроиться
  const D = trk.dia?.find(D => (D.s0 - (at % trk.L) + trk.L) % trk.L < 380);
  c.place(at, D ? D.d0 * 0.9 : trk.line[i]);
  c.v = c.speed = Math.max(P.speed * 1.05 + 1.5, trk.v[i] * 0.85);
  c.rush = 7;
  c.nosT = 2;
  c.tpT = tRace + LEG.wait;
  c.ghost = 0.6;
  appear(c);
  RUN.leg = (RUN.leg || 0) + 1;
}
// ---------- итог режима
function endMode() {
  if (st != 'race') return;
  const id = M.id;
  let s = 0,
    t = '',
    rows = [];
  const R1 = (a, b) => rows.push([a, b]);
  if (id == 'elim') {
    const p = RUN.place;
    s = p == 1 ? 3 : p <= 3 ? 2 : p <= 5 ? 1 : 0;
    t = p == 1 ? 'Победа' : p + '-е место';
    if (p == 1) stat('winelim', 1);
    R1('Соперников выбито', RUN.kill);
  }
  if (id == 'smash') {
    s = starsOf(M, smk());
    t = smk() + ' ' + many(smk(), 'очко', 'очка', 'очков');
    R1('Соперников разбито', RUN.kill);
    R1('Машин из потока', RUN.tram);
  }
  if (id == 'stunt') {
    s = starsOf(M, RUN.score);
    t = Math.round(RUN.score).toLocaleString('ru') + ' ' + many(RUN.score, 'очко', 'очка', 'очков');
    R1('Бочек', RUN.barrel);
    R1('Сальто', RUN.flip);
    R1('Прыжков', RUN.jump);
    R1('В заносе', Math.round(RUN.drift) + ' м');
  }
  if (id == 'gates') {
    s = starsOf(M, RUN.gate);
    t = 'Ворот: ' + RUN.gate;
  }
  if (id == 'hunt') {
    s = Math.max(0, RUN.lives - (P.wr ? 1 : 0)); // разбился, а время вышло раньше, чем машина вернулась: попытка всё равно потрачена
    t = s > 0 ? 'Ушёл' : 'Догнали';
    if (s) stat('winhunt', 1);
    R1('Охотников разбито', RUN.kill);
  }
  const v = { smash: smk(), stunt: Math.round(RUN.score), gates: RUN.gate }[id];
  if (v != null) {
    const k = 'rec_' + id,
      o = store.get(k, 0);
    if (v > o) store.set(k, v);
    R1('Рекорд', Math.max(v, o).toLocaleString('ru') + (v > o && o ? ', новый!' : ''));
  }
  R1('Максимальная скорость', Math.round(RUN.top) + ' км/ч');
  fin = { t, s, rows };
  finish();
}
function mode(m, again) {
  st = m;
  for (let i = 1; i < views.length; i++) views[i].root.visible = false;
  PL && (PL.cars.length = 0);
  if (m != 'menu') riv.forEach(c => (views[c.vi + 1].root.visible = true));
  $('menu').hidden = m != 'menu';
  $('hud').hidden = m == 'menu';
  $('touch').hidden = !(touch && (m == 'grid' || m == 'race'));
  $('over').hidden = true;
  document.body.classList.toggle('t', touch);
  gateAt();
  if (m == 'menu') {
    taskUI();
    tabTo(tab);
  }
  if (m == 'grid') {
    if (RN) RN.next = null; // выпавшая погода сыграна, на следующий заезд выпадет новая
    cd = M.id == 'race' || M.id == 'duel' ? 0.9 : 3.2; // огни с третьей секунды, старт на седьмой
    lamps = 0;
    const id = M.id;
    $('hud').dataset.m = id;
    const n = LAPS(),
      R = riv.filter(c => !c.hunt).length;
    if (
      !CUR?.net &&
      SC.race({
        name: CUR ? CUR.n : M.n,
        facts: [CUR ? CUR.t : M.sub, n ? (n == 1 ? 'Один круг' : 'Кругов: ' + n) : '', M.goal[0] ? 'Нужно: ' + M.goal[0].toLowerCase() : ''].filter(Boolean).slice(0, 3).join('. '),
        place: R > 1 ? 'Ты стартуешь ' + (R + 1) + '-м' : '',
        again,
      })
    )
      cd = 2.7;
    else msg(CUR ? CUR.n : M.n, CUR ? CUR.t + (M.goal[0] ? '. Нужно: ' + M.goal[0].toLowerCase() : '') : M.sub, 3.6);
    STAT.cs = STAT.cs || {};
    if (!STAT.cs[OPT.car]) {
      STAT.cs[OPT.car] = 1;
      stat('cars', rode(), 1);
    }
  }
}
// витрина: машина одна на солнечном участке
const SHOW = CITY ? 7187.8 : (LANDS[LAND].show ?? { les: 404, sea: 330, red: 330 }[KIN]);
function toMenu() {
  st = 'menu';
  TUT?.hide();
  document.body.classList.remove('tr_');
  NET.on = false;
  for (const f of NET.F) f.car = null;
  CUR = null;
  if (bcn) bcn.visible = false;
  OPT.tod;
  grid();
  P.place(SHOW, 0.6);
  P.steer = 0.34;
  mode('menu');
}
// главная строка сверху посередине. Порядок и важность: RANK в hud.js
function msg(a, b, t = 2.2) {
  HU?.say(a, b, t);
}
const key = {},
  I = { st: 0, th: 0, br: 0, hb: 0, hold: false };
// два быстрых нажатия нитро
let nTap = -1e9,
  nReq = 0;
const nosTap = () => {
  const n = performance.now();
  if (n - nTap < 340) {
    nReq = n + 260;
    nTap = -1e9;
    if (st == 'race' && !P.wr && !P.nx && P.nos <= 0.28) feed('Для двойного мало запаса');
  } else nTap = n;
};
let xT = 0,
  xOn = false;
const xDown = () => {
    if (st != 'race' || P.wr) return;
    xOn = true;
    xT = performance.now();
  },
  xUp = () => {
    if (!xOn) return;
    const long = performance.now() - xT > 170;
    if (!P.arm?.length) {
      xOn = false;
      if (!long) feed('Пусто. Собирай значки на дороге');
      return;
    }
    fireArm(1);
    xOn = false;
  },
  lookB = () => KY.held('look', key) || !!gpB.look || (xOn && performance.now() - xT > 170),
  halt = () => paused && !CUR?.net; // в комнате мир идёт и под окном паузы
let lkB = false;
// действие по клавише: какая что делает, решает игрок (keys.js, раздел «Клавиши» в настройках)
const ACT = {
  nos: () => nosTap(),
  cam: () => nextCam(),
  fire: () => fireArm(),
  back: () => xDown(),
  swap: () => swapArm(),
  drop: () => dropArm(),
  perk: () => perkGo(),
  photo: () => !CUR?.net && st == 'race' && !BOOK?.isOpen() && $('sets').hidden && UI2.photo(UI2.ph.on ? 0 : 1),
  pause: () => UI2?.setsOpen() || pause(), // под открытыми настройками пауза не снимается
  reset: () => st == 'race' && !P.wr && reset(),
  mute: () => snd.mute(snd.on),
};
for (let i = 0; i < 6; i++) ACT['s' + (i + 1)] = () => sayQ(i);
function press(c) {
  key[c] = 1;
  if (st == 'menu') return;
  const a = c == 'Escape' ? 'pause' : KY.act(c);
  if ((halt() || UI2?.ph.on) && !/^(pause|mute|photo)$/.test(a)) return; // мир стоит: не стрелять и не возвращать машину
  if (KC && KC.t > 0.35 && /^(Enter|Space)$/.test(c)) kcEnd();
  ACT[a]?.();
}
function release(c) {
  key[c] = 0;
  if (KY.act(c) == 'back') xUp();
}
addEventListener('keydown', e => {
  const c = KY.code(e),
    typing = e.target.matches?.('textarea,input:not([type=range],[type=color])');
  // на паузе, на итогах и в фото стрелки и пробел нужны кнопкам и ползункам
  if ((/^(Arrow|Space|Tab)/.test(c) || (KY.act(c) && !typing)) && st != 'menu' && $('over').hidden && !UI2?.ph.on && !UI2?.setsOpen()) e.preventDefault();
  // буквы, которые печатают в поле, игрой не управляют
  if (c != 'Escape' && typing) return;
  if (e.repeat || KY.wait) return;
  press(c);
});
addEventListener('keyup', e => release(KY.code(e)));
// мышь и колесо тоже бывают клавишами, если игрок их так назначил
const mFree = e => st != 'menu' && !KY.wait && !halt() && !UI2?.ph.on && !UI2?.setsOpen() && !e.target.closest?.('button,a,input,textarea,.x-modal,.x-pane');
addEventListener('pointerdown', e => {
  const c = 'Mouse' + e.button;
  if (e.pointerType == 'mouse' && KY.act(c) && mFree(e)) press(c);
});
addEventListener('pointerup', e => e.pointerType == 'mouse' && key['Mouse' + e.button] && release('Mouse' + e.button));
addEventListener('mousedown', e => e.button && KY.act('Mouse' + e.button) && mFree(e) && e.preventDefault());
addEventListener('contextmenu', e => st != 'menu' && e.preventDefault());
let whT = 0;
addEventListener(
  'wheel',
  e => {
    const c = e.deltaY < 0 ? 'WheelUp' : 'WheelDown',
      t = performance.now();
    if (!KY.act(c) || !mFree(e) || t - whT < 140) return;
    whT = t;
    press(c);
    release(c);
  },
  { passive: true },
);
addEventListener('blur', () => {
  for (const k in key) key[k] = 0;
  xOn = false; // «назад» отпустят уже в другом окне
  if (!paused && !CUR?.net && !window.__auto && !UI2?.ph.on) pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused && !CUR?.net && (st == 'race' || st == 'grid')) pause();
});
const SAY = ['Догоняй!', 'Красиво едешь', 'Ха, снёс!', 'Давай ещё раз', 'Подожди меня', 'Я первый!'];
function sayQ(i) {
  if (!CUR?.net || !NET.F.length || performance.now() - (sayQ.t || 0) < 700) return;
  sayQ.t = performance.now();
  NET.say(i);
  feed('Ты: ' + SAY[i], 't');
}
function nextCam() {
  camI = (camI + 1) % 4;
  store.set('cam', camI);
  cc.init = 0;
}
// упёрся и не едет: сначала мягко отжимаем к дороге, потом подсказываем R, потом возвращаем сами
let stuT = 0,
  stuH = 0;
function unstick(dt) {
  if (P.lost > 0.6 && st == 'race' && !P.wr && !KC && !window.__free) {
    // взрывом или с трамплина занесло за ограду: сразу обратно на дорогу
    P.lost = stuT = stuH = 0;
    return reset();
  }
  if (
    st != 'race' ||
    P.wr ||
    KC ||
    window.__auto ||
    P.emp > 0 ||
    !(I.th > 0.4 || I.br > 0.4) ||
    (Math.hypot(P.vx, P.vz) > 2.2 && P.off < 60) ||
    P.air > 0.05
  ) {
    stuT = Math.max(0, stuT - dt * 3);
    if (!stuT) stuH = 0;
    return;
  }
  stuT += dt;
  if (stuT > 0.9) {
    const f = P.f,
      a = f.x - P.x,
      b = f.z - P.z,
      l = Math.hypot(a, b);
    if (l > 2) {
      const k = Math.min(1, stuT - 0.9) * 2.6 * dt;
      P.x += (a / l) * k;
      P.z += (b / l) * k;
    }
  }
  if (stuT > 2.2 && !stuH) {
    stuH = 1;
    msg('Застрял?', 'Сейчас вернём на трассу', 1.6);
  }
  if (stuT > 4.2) {
    stuT = stuH = 0;
    reset();
  }
}
function reset() {
  const s = P.dist,
    f = frame(trk, s),
    o = clamp(P.d, -3, 3),
    v0 = Math.min(12, Math.hypot(P.vx, P.vz) * 0.7); // возврат не разгоняет: быстрее, чем ехал, не станешь
  put(P, s, P.d, o);
  P.gear = v0 > 9 ? 2 : 1;
  if (riv.some(c => !c.wr && !c.out && Math.hypot(c.x - P.x, c.z - P.z) < 5)) P.ghost = Math.max(P.ghost || 0, 0.8);
  P.vx = Math.sin(P.yaw) * v0;
  P.vz = Math.cos(P.yaw) * v0;
  P.om.fill(v0 / 0.362);
  msg('Возврат на трассу', '', 1);
  valid = false;
  cc.init = 0;
}
$('tE').addEventListener('pointerdown', q => {
  q.preventDefault();
  fireArm();
});
$('tX').addEventListener('pointerdown', q => {
  q.preventDefault();
  xDown();
});
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('tX').addEventListener(n, xUp);
$('kcT').addEventListener('pointerdown', kcEnd);
const tb = {};
for (const [i, k] of [
  ['tL', 'l'],
  ['tR', 'r'],
  ['tB', 'b'],
  ['tG', 'g'],
  ['tN', 'n'],
]) {
  const e = $(i),
    f = v => q => {
      q.preventDefault();
      if (k == 'n' && v) nosTap();
      tb[k] = v;
      e.classList.toggle('on', !!v);
    };
  e.addEventListener('pointerdown', f(1));
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(n, f(0));
}
$('tC').onclick = nextCam;
$('tP').onclick = () => pause();
let gpB = {},
  gpN = 0, // пауза снята: кнопка, которой её сняли, ещё зажата и второй раз не считается
  gpT = -1e9; // когда последний раз управляли геймпадом
function input() {
  const g = KY.gamepad();
  // геймпад пропал посреди заезда: зажатое отпущено, а если играли на нём, игра ждёт на паузе
  if (!g && gpB.on) {
    gpB = {};
    xOn = false;
    if (performance.now() - gpT < 8000 && !paused && !CUR?.net && !window.__auto) pause();
  }
  const k = a => (KY.held(a, key) ? 1 : 0);
  let s = (k('lf') || tb.l ? 1 : 0) - (k('rt') || tb.r ? 1 : 0),
    th = k('gas') || tb.g ? 1 : 0,
    br = k('brk') || tb.b ? 1 : 0,
    hb = k('hb'),
    ns = k('nos') || tb.n ? 1 : 0;
  I.fast = 0;
  if (g) {
    gpB.on = true;
    if (g.buttons.some(b => b.pressed) || Math.abs(g.axes[0] || 0) > 0.3) gpT = performance.now();
    const x = g.axes[0] || 0;
    if (Math.abs(x) > 0.08) {
      s = -Math.sign(x) * Math.pow((Math.abs(x) - 0.08) / 0.92, 1.5);
      I.fast = 1;
    }
    const v = a => KY.padv(a, g);
    if (v('lf') > 0.3 || v('rt') > 0.3) s = v('lf') - v('rt');
    th = Math.max(th, v('gas'));
    br = Math.max(br, v('brk'));
    hb = hb || v('hb') > 0.4;
    ns = ns || v('nos') > 0.4 ? 1 : 0;
    const ed = (a, f, up) => {
      const b = v(a) > 0.4;
      if (b && !gpB[a] && !gpN) f();
      else if (!b && gpB[a]) up?.();
      gpB[a] = b;
    };
    gpB.look = v('look') > 0.4;
    if (st == 'race' && !KY.wait) {
      for (const a of ['nos', 'cam', 'fire', 'swap', 'drop', 'perk', 'reset', 'photo', 'mute']) ed(a, ACT[a]);
      ed('back', xDown, xUp);
    }
    if ((st == 'race' || st == 'grid') && !KY.wait) ed('pause', () => pause());
    gpN = 0;
  }
  if (st == 'grid' && !CUR?.auto) {
    if (th > 0.4 && !(I.t0 > 0.4)) RUN.gs = cd;
    if (!(th > 0.4)) RUN.gs = null;
    I.t0 = th;
  }
  // тормоз вместе с рулём на скорости тоже срывает в занос: удобно на телефоне и для тех, кто привык так
  if ((br > 0.4 && Math.abs(s) > 0.4 && (tb.b || th > 0.4) && P.speed > 17 && !P.ds) || (P.ds && br > 0.4 && (tb.b || th > 0.4))) {
    hb = 1;
    br = 0;
  }
  // двойной тормоз: два быстрых нажатия тормоза (или пробела без руля) крутят машину на 360 градусов
  {
    const b = Math.max(br, k('brk'), tb.b ? 1 : 0) > 0.5 || (hb && Math.abs(s) < 0.3 && !P.ds),
      t = U.time.value * 1000; // время игры: на паузе не идёт
    if (b && !I.b0) {
      if (t - (I.bT || -1e9) < 360) spin360(P);
      I.bT = t;
    }
    I.b0 = b;
    // пока крутится, тормоз и ручник не давят: ход сохраняется
    if (P.spT > 0) {
      br = 0;
      hb = 0;
      th = Math.max(th, 0.7);
    }
  }
  // на малом ходу «назад» главнее газа: даже если газ ещё зажат, машина сдаёт назад
  if (br > 0.4 && !P.ds && (P.speed < 6 || (th > 0.4 && !ns && P.speed < 17))) {
    th = 0;
    ns = 0;
    if (P.speed < 6) hb = 0;
  }
  I.st = s;
  I.th = ns ? Math.max(th, br ? 0 : 1) : th;
  I.br = br;
  I.hb = hb;
  I.nos = performance.now() < nReq ? 2 : ns;
}
// ---------- разворот на 360°: машина едет прямо, кузов делает полный оборот, сбивает тех, кто рядом, и пополняет нитро
const SPT = 0.72; // сколько секунд длится оборот
function spin360(c, dir) {
  if (st != 'race' || c.wr || c.spT > 0 || c.spW > 0 || (c.air || 0) > 0.05 || c.emp > 0 || (c.speed || 0) < 13) return false;
  c.spT = SPT;
  c.spW = SPT + (c === P ? 1.1 : 7);
  let s = dir || 0;
  // крутится в сторону ближайшего соседа, чтобы ударить кормой
  if (!s) {
    let b = 7;
    for (const o of [P, ...riv]) {
      if (o === c || o.wr || o.out) continue;
      const D = Math.hypot(o.x - c.x, o.z - c.z);
      if (D < b) ((b = D), (s = (o.x - c.x) * Math.cos(c.yaw) - (o.z - c.z) * Math.sin(c.yaw) > 0 ? 1 : -1));
    }
  }
  c.spD = s || (I.st < 0 ? -1 : 1);
  c.spH = new Set();
  if (c === P) {
    P.ds = 0;
    P.dl = 0;
    snd.play('f_chirp0', 0.8);
    snd.UIS.whoosh?.(0.7);
    rumble(0.6, 0.4, 260);
  } else if (Math.hypot(c.x - P.x, c.z - P.z) < 60) snd.play('f_chirp0', 0.5, { x: c.x, z: c.z });
  return true;
}
function spinStep(dt) {
  for (const c of [P, ...riv]) {
    if (c.spW > 0) c.spW -= dt;
    // профи рядом с тобой сам бьёт разворотом
    if (c !== P && c.pro && !c.isNet && !c.wr && !(c.spW > 0) && !(P.ghost > 0) && !P.wr && Math.hypot(c.x - P.x, c.z - P.z) < 3.6 && Math.random() < dt * 0.45 * c.pro) spin360(c);
    if (!(c.spT > 0)) {
      c.sp360 = 0;
      continue;
    }
    c.spT -= dt;
    if (c.wr) {
      c.spT = c.sp360 = 0;
      continue;
    }
    const u = clamp(1 - c.spT / SPT, 0, 1),
      e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u); // разгон и мягкая остановка оборота
    c.sp360 = u >= 1 ? 0 : e * Math.PI * 2 * c.spD;
    if (c === P) {
      const q = 1 - dt * 0.1;
      P.vx *= q;
      P.vz *= q;
      P.r *= 1 - Math.min(1, dt * 6);
    } else c.v *= 1 - dt * 0.12;
    if (Math.hypot(c.x - cam.position.x, c.z - cam.position.z) < 70 && Math.random() < dt * 90) {
      const a = c.yaw + c.sp360 + (Math.random() < 0.5 ? 0.35 : -0.35) + Math.PI,
        x = c.x + Math.sin(a) * 1.7,
        z = c.z + Math.cos(a) * 1.7;
      puff(x, yOf(c) + 0.2, z, c.vx * 0.25, c.vz * 0.25, 0.6, 0.34, SMK, 1.3);
    }
    if (u > 0.08 && u < 0.92) {
      const hit = (o, nx, nz) => ARH.wave(o, c, nx, nz, o === P ? 0.55 : 1.25);
      for (const o of [P, ...riv]) {
        if (o === c || c.spH.has(o) || o.wr || o.out || o.hid || o.ghost > 0 || Math.abs(yOf(o) - yOf(c)) > 1.6) continue;
        const dx = o.x - c.x,
          dz = o.z - c.z,
          D = Math.hypot(dx, dz) || 1;
        if (D > 4.3) continue;
        c.spH.add(o);
        if (o.sh > 0) {
          AR.blockd?.(o, 6, o.x, yOf(o) + 0.7, o.z);
          continue;
        }
        if (o !== P && !o.isNet) o.dmg = (o.dmg || 0) + 0.33; // побитого разворот добивает
        hit(o, dx / D, dz / D);
        if (c === P) RUN.spn = (RUN.spn || 0) + 1;
      }
      if (c === P)
        for (const o of PL.cars) {
          const dx = o.x - c.x,
            dz = o.z - c.z,
            D = Math.hypot(dx, dz) || 1;
          if (D > 4 || c.spH.has(o)) continue;
          c.spH.add(o);
          PL.fling(o, dx / D, dz / D, 0.8, 1);
        }
    }
    if (!(c.spT > 0)) {
      c.spT = c.sp360 = 0;
      if (c === P) {
        P.nos = Math.min(1, P.nos + (c.spH.size ? 0.4 : 0.22));
        feed(c.spH.size ? 'Разворот 360°, удар!' : 'Разворот 360°', 'g');
      }
    }
  }
}
let slow = 0,
  slowK = 1,
  kills = 0,
  crashes = 0;
const loc3 = (V, x, y, z) => V.root.worldToLocal(new T.Vector3(x, y, z));
function dentAt(V, x, y, z, nx, nz, d) {
  const l = loc3(V, x, y, z);
  l.x = clamp(l.x, -1.05, 1.05);
  l.z = clamp(l.z, -2.2, 2.3);
  const n = new T.Vector3(nx, 0, nz).applyQuaternion(V.root.quaternion.clone().invert());
  V.dent(l.x, 0.52, l.z, n.x, n.y, n.z, d, 0.75 + d * 1.6);
  const c = V === pv ? P : riv.find(q => vOf(q) === V);
  if (c) hitPan(V, c, l.x, l.z, d * 1.5);
}
// ---------- гибель машины: шесть разных сценариев
const LT = [],
  later = (c, t, fn) => LT.push({ c, w: c.wr, t, fn });
function laterStep(dt) {
  for (let i = LT.length - 1; i >= 0; i--) {
    const e = LT[i];
    if (!e.c.wr || e.c.wr !== e.w) {
      LT.splice(i, 1);
      continue;
    }
    if ((e.t -= dt) <= 0) {
      LT.splice(i, 1);
      e.fn(e.c.wr, e.c);
    }
  }
}
const DK = {
  0: ['punch'],
  1: ['nose'],
  2: ['elec'],
  4: ['flip'],
  6: ['side'],
  7: ['slam'],
  8: ['twist'],
  11: ['punch', 'apart'],
  12: ['launch'],
  13: ['melt'],
  14: ['tangle'],
  15: ['snatch'],
};
// колёса или нос после удара вернулись на дорогу: искры, пыль, лёгкий толчок камеры
function thud(c, ax, d, v) {
  const V = vOf(c),
    y = yOf(c),
    s = Math.sin(c.yaw),
    k = Math.cos(c.yaw),
    G = V.g,
    f = ax == 'p' ? (d > 0 ? G.L[1] * 0.7 : G.L[0] * 0.7) : 0,
    l = ax == 'r' ? d * 0.85 : 0;
  if (camD(c.x, c.z) > 110) return;
  for (const e of ax == 'p' ? [-0.8, 0.8] : [-1.3, 1.3]) {
    const q = ax == 'p' ? l + e : l,
      z = ax == 'p' ? f : e,
      X = c.x + s * z + k * q,
      Z = c.z + k * z - s * q;
    VX.sp(X, y + 0.06, Z, (c.vx || 0) * 0.85, (c.vz || 0) * 0.85, 4 + v * 5, 3 + v * 1.6, SK0, y + 0.02, 0.8, 0.4);
    puff(X, y + 0.12, Z, (c.vx || 0) * 0.45, (c.vz || 0) * 0.45, 0.5, 0.32, SMK, 0.8);
  }
  if (c === P) {
    shake = Math.min(1, shake + 0.12 * v);
    rumble(0.35, 0.3, 110);
    if (v > 1.4) snd.land(v * 0.9, 0, 0.2);
  } else if (v > 1.6) snd.car(v * 2.2, c);
}
let dkL = '';
function dkPick(k, big) {
  const L = DK[k] || (big ? ['flip', 'roll', 'cart', 'apart'] : ['roll', 'spin', 'cart']),
    q = L.filter(x => x != dkL);
  return (dkL = (q.length ? q : L)[(Math.random() * (q.length || L.length)) | 0]);
}
const camD = (x, z) => Math.hypot(x - cam.position.x, z - cam.position.z);
function arcs(c, n = 12) {
  const p = c.wr ? c.wr.p : [c.x, yOf(c) + 0.5, c.z];
  VX.arcs(p[0], p[1], p[2], c.vx || 0, c.vz || 0, n);
}
// вторичный взрыв: бак (tk), соседняя машина
function boom2(x, y, z, vx, vz, k = 1, tk = 0, C = null) {
  if (tk) VX.tank(x, y, z, vx, vz, k, C);
  else VX.boom(x, y, z, vx, vz, 0.62 * k);
  const D = camD(x, z);
  if (D < 200) {
    bl.position.set(x, y + 2, z);
    bl.intensity = Math.max(bl.intensity, (U.tod.value.x < 0.3 ? 460 : 240) * k);
    snd.tank(0.9, { x, z });
    if (D < 45) shake = Math.min(1.3, shake + 0.7);
  }
  scorch(x, y, z);
}
// воздушная волна: валит машины города, конусы, столбы, стёкла, гонит пыль и листья
let sprT = 0;
function blast(x, y, z, R, k = 1, o = {}) {
  const D = camD(x, z),
    L = PL.blast(x, y, z, R, k);
  SO?.blast(x, y, z, R, k, o.me ? P : null);
  if (o.ch == null || o.ch < 1)
    for (const [c, q] of L)
      if (q > 0.5 && !c.bm && !c.fT && !(c.k == 'B' && q < 0.8) && Math.random() < 0.55) c.bm = 0.3 + Math.random() * 0.7;
  if (L.length && o.me && st == 'race') {
    RUN.tram += L.length;
    stat('tram', L.length);
    feed(L.length > 1 ? 'Отлетели машины: ' + L.length : 'Машина отлетела', 't');
  }
  for (const w of loose) {
    const dx = w.o.position.x - x,
      dz = w.o.position.z - z,
      d = Math.hypot(dx, dz) || 1;
    if (d < R && w.l < 7.6) {
      const f = k * 9 * (1 - d / R);
      w.vx += (dx / d) * f;
      w.vz += (dz / d) * f;
      w.vy += f * 0.7;
    }
  }
  if (D > 150) return L;
  const n = Math.round((D < 60 ? 14 : 8) * Math.min(1.2, k) * (Q.lo ? 0.6 : 1) * (o.sw ? 0.4 : 1)),
    gr = !CITY || /park|vill|forest/.test(AIR.hk.zone(P.s)),
    wt = gr ? DST : [0.5, 0.47, 0.43],
    a0 = Math.random() * 6;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 6.283,
      v = (11 + Math.random() * 7) * Math.sqrt(R / 14);
    puff(
      x + Math.cos(a) * 1.6,
      y + 0.28,
      z + Math.sin(a) * 1.6,
      Math.cos(a) * v,
      Math.sin(a) * v,
      1.0 + Math.random() * 0.6,
      0.3 * Math.min(1, k),
      wt,
      1.1 + Math.random() * 0.7,
    );
    pa[(pi - 1) % NP].vy = 0.25 + Math.random() * 0.5;
  }
  AIR.gust(x, y, z, R);
  SF.blast(x, y, z, R, k);
  U.gust.value.set(x, z, 0.9 * k, R * 2.6);
  if (D < 130 && !o.sw) FXL.shock(x, y + 1, z, R * 1.15, 0.75 * k);
  return L;
}
// защёлка капота слабеет от повреждений: на скорости его приподнимает, бьёт о стекло и срывает. Так же улетают крышка сзади и крыло. Двери не трогаем
function windPan(dt) {
  if (!CF('dmg')) return;
  for (const c of [P, ...riv]) {
    if (c.wr || c.hid || c.fan > 0) continue;
    const V = vOf(c);
    if (!V?.pn) continue;
    const v = Math.abs(c.speed || 0),
      D = c === P ? 0 : camD(c.x, c.z);
    if (D > 120) continue;
    const h = V.pn.h;
    if (h && !h.st && (c.dmg || 0) > 0.42 && v > 48 && Math.random() < dt * (0.05 + 0.22 * ((c.dmg || 0) - 0.42) * (c.nosOn ? 2.4 : 1))) {
      h.st = 1;
      h.wt = 0;
      if (c === P) {
        feed('Капот открылся', 'r');
        snd.play('car', 0.35, { n: 4, r: 1.5 });
      }
    }
    for (const k of ['h', 't', 'w']) {
      const e = V.pn[k];
      if (!e || e.st != 1) continue;
      e.wt = (e.wt || 0) + dt * Math.max(0, (v - 34) / 30) * (c.nosOn ? 1.6 : 1) * (k == 'h' ? 1 : 0.45);
      if (e.wt > 1.7) {
        const y = yOf(c) + 1;
        tearP(V, c, k, 1.25);
        sparks(c.x, y, c.z, c.vx, c.vz, 14, 4);
        if (c === P) {
          feed(k == 'h' ? 'Капот сорвало ветром' : k == 't' ? 'Крышку сорвало ветром' : 'Крыло сорвало ветром', 'r');
          shake = Math.min(1, shake + 0.3);
          if (k == 'h') {
            snd.play('glass', 0.35, { n: 2 });
            rumble(0.5, 0.4, 160);
          }
        }
      }
    }
  }
}
// под капотом: пар, дымок и искры проводки, когда крышку сорвало (bay.js)
const BAYH = {
  puff(x, y, z, vx, vz, sz, al, c, life, up) {
    puff(x, y, z, vx, vz, sz, al, c, life);
    pa[(pi - 1) % NP].vy = up;
  },
  spark(x, y, z, vx, vz) {
    VX.sp(x, y, z, vx * 0.9, vz * 0.9, 7, 3.2, SK0, y - 0.7, 0.9, 0.4, 0.011);
    FXL.lamp(x, y + 0.1, z, 2.2, [1.4, 2.2, 5], 0.09, { vx, vz });
  },
};
function airStep(dt) {
  for (const c of [P, ...riv]) if (!c.hid) vOf(c)?.guts?.step(c, dt, BAYH);
  laterStep(dt);
  windPan(dt);
  U.gust.value.z *= Math.exp(-dt * 2.2);
  for (const c of PL.cars) {
    if (c.bm > 0 && (c.bm -= dt) <= 0) {
      const p = c.b ? c.b.p : [c.x, (c.y || 0) + 0.5, c.z],
        y = Math.max(c.b ? c.b.g : c.y || 0, p[1] - 0.6);
      c.fT = 5;
      c.col = 0x1b1917;
      boom2(p[0], y, p[2], c.vx || 0, c.vz || 0, c.k == 'B' ? 1.35 : 1);
      debris(p[0], y + 0.6, p[2], (c.vx || 0) * 0.6, (c.vz || 0) * 0.6, 20, 0x2a2826, y);
      blast(p[0], y, p[2], 8, 0.7, { ch: 1, sw: 1 });
      if (c.b) {
        c.b.v[1] += 3.4;
        c.b.w[0] += (Math.random() - 0.5) * 7;
        c.b.w[2] += (Math.random() - 0.5) * 7;
      }
    }
    if (c.fT > 0) {
      c.fT -= dt;
      const p = c.b ? c.b.p : [c.x, (c.y || 0) + 0.5, c.z];
      if (camD(p[0], p[2]) < 120) {
        if (Math.random() < dt * 12) {
          const s = 0.9 + Math.random() * 1.1;
          fireS(
            1,
            p[0] + (Math.random() - 0.5) * 1.4,
            p[1] - 0.2 + s * 0.8,
            p[2] + (Math.random() - 0.5) * 2.6,
            (c.b?.v[0] || 0) * 0.9,
            0.3,
            (c.b?.v[2] || 0) * 0.9,
            s,
            0.6 + Math.random() * 0.5,
            { g: p[1] - 0.7 },
          );
        }
        if (Math.random() < dt * 12) {
          puff(p[0], p[1] + 0.9, p[2], 0, 0, 1.3, 0.5, [0.06, 0.057, 0.054], 2.6);
          pa[(pi - 1) % NP].vy = 2.6;
        }
      }
    }
  }
  // обломки горят на лету, разбитая машина чертит искрами по асфальту
  for (const w of loose)
    if (w.fi > 0) {
      w.fi -= dt;
      const q = w.o.position;
      if (Math.random() < dt * 15)
        fireS(1, q.x, q.y + 0.3, q.z, w.vx * 0.35, 0.6, w.vz * 0.35, 0.35 + Math.random() * 0.35, 0.4 + Math.random() * 0.25, {
          g: q.y - 0.3,
        });
      if (Math.random() < dt * 20) puff(q.x, q.y + 0.2, q.z, w.vx * 0.1, w.vz * 0.1, 0.38, 0.42, [0.09, 0.085, 0.08], 1.3);
    }
  for (const c of [P, ...riv]) {
    const w = c.wr;
    if (!w || camD(w.p[0], w.p[2]) > 110) continue;
    const v = Math.hypot(w.v[0], w.v[2]);
    if (v > 5 && w.p[1] - w.g < 0.95 && Math.random() < dt * 45) {
      sparks(w.p[0] + (Math.random() - 0.5) * 1.6, w.g + 0.08, w.p[2] + (Math.random() - 0.5) * 2.6, w.v[0] * 0.8, w.v[2] * 0.8, 5, 4);
      if (Math.random() < 0.4) puff(w.p[0], w.g + 0.15, w.p[2], w.v[0] * 0.25, w.v[2] * 0.25, 0.8, 0.28, SMK, 1.3);
    }
    if (vOf(c).burn.value > 0.5 && c.wrT > 0.7 && Math.random() < dt * 9) {
      puff(w.p[0], w.p[1] + 1.4, w.p[2], 0.6, 0.3, 2.2, 0.55, [0.05, 0.048, 0.046], 4.2);
      pa[(pi - 1) % NP].vy = 5 + Math.random() * 2;
    }
  }
  AIR.update(dt, cam, st == 'race' || st == 'grid' || st == 'finish');
}
// откуда ударили: в эту сторону летит машина и срывает панели
const hitDir = (c, nx, nz) => (c.hd_ = [nx, nz, U.time.value]);
// где какая панель: по этому решаем, какую сорвёт первой
const PPOS = { b: [0, 1], h: [0, 0.6], u: [0, -1], t: [0, -0.6], w: [0, -0.9], l: [1, 0.2], r: [-1, 0.2], m: [1, -0.2], n: [-1, -0.2] };
let hs = 0; // замирание удара: столько секунд картинка почти стоит
function wreckCar(c, vy, spin, big = 0, k) {
  if (c.wr) return;
  const i = c === P ? 0 : c.vi + 1,
    V = views[i],
    y = yOf(c),
    v = Math.hypot(c.vx, c.vz),
    col = c === P ? myCol() : RC[i - 1],
    me = c === P ? null : c,
    arm = k != null && ARMS[k] ? ARMS[k].c : null,
    kd = dkPick(k, big || !!arm),
    hd = c.hd_ && U.time.value - c.hd_[2] < 0.2 ? c.hd_ : null,
    dx = hd ? hd[0] : c.vx / (v || 1),
    dz = hd ? hd[1] : c.vz / (v || 1);
  if (arm) big = 1;
  c.crash(vy, spin);
  c.dk = kd;
  V.dlim = big ? 0.2 : 0.14;
  debris(c.x, y + 0.6, c.z, c.vx * 0.7 + dx * 5, c.vz * 0.7 + dz * 5, big ? 36 : 22, col, y);
  sparks(c.x, y + 0.4, c.z, c.vx, c.vz, 60, 8);
  const w = c.wr,
    F = [Math.sin(c.yaw), 0, Math.cos(c.yaw)],
    L = [F[2], 0, -F[0]],
    sg = Math.sign(spin[0]) || 1,
    rn = (a, b) => a + Math.random() * (b - a),
    turn = (r, p, q) => {
      w.w = [F[0] * r + L[0] * p, q, F[2] * r + L[2] * p];
    },
    // кувырок через борт в сторону удара
    over = (a, q = 0) => {
      w.w = [dz * a, q, -dx * a];
    };
  if (arm) tint3(c, arm, k);
  const n0 = loose.length,
    // колёса и панели слетают по одной: сперва те, что ближе к удару, и все летят в сторону удара
    peel = (t0, gap, q, pw = 1.3, wh = 2) => {
      const f = dx * F[0] + dz * F[2],
        l = dx * L[0] + dz * L[2],
        N = Object.keys(V.pn)
          .filter(j => V.pn[j]?.st != 2 && Math.random() < q)
          .sort((a, b) => (PPOS[a] ? PPOS[a][0] * l + PPOS[a][1] * f : 0) - (PPOS[b] ? PPOS[b][0] * l + PPOS[b][1] * f : 0));
      N.forEach((j, e) =>
        later(c, t0 + e * gap, (w, c) => {
          const o0 = loose.at(-1);
          tearP(V, c, j, pw);
          const o = loose.at(-1);
          if (o && o !== o0) {
            const a = rn(4, 10);
            o.vx += dx * a;
            o.vz += dz * a;
            o.vy += rn(0, 2.5);
            if (big && Math.random() < 0.6) o.fi = rn(0.9, 2.2);
            const g = o.o.position;
            VX.sp(g.x, g.y, g.z, c.vx * 0.8 + dx * 6, c.vz * 0.8 + dz * 6, 8, 7, SK0, w.g + 0.02, 0.9, 0.4);
          }
        }),
      );
      for (let e = 0; e < wh; e++) later(c, t0 + 0.1 + e * 0.16, () => loseWheel(V, c, 1));
    },
    strip = (q, wh, pw) => {
      loseWheel(V, c, wh);
      for (const j in V.pn) if (Math.random() < q) tearP(V, c, j, pw);
    },
    full = () => {
      const p = w.p,
        g = Math.max(w.g, p[1] - 0.6);
      V.burn.value = 1;
      popHelmet(V, c, 1.5);
      boom(p[0], g, p[2], w.v[0], w.v[2], arm);
      blast(p[0], g, p[2], 15, 1, { me: c.bym, sw: 1 });
      snd.boom(1, me);
      shake = Math.max(shake, camD(p[0], p[2]) < 60 ? 1.6 : 0.5);
    },
    // бак: столб огня подбрасывает остов ещё раз
    pop = (t, k2 = 1) =>
      later(c, t, (w, c) => {
        const p = w.p;
        V.burn.value = 1;
        boom2(p[0], Math.max(w.g, p[1] - 0.6), p[2], w.v[0], w.v[2], k2, 1, arm);
        w.v[1] = Math.max(w.v[1], 0) + rn(3, 4.6);
        w.w[0] += rn(-4, 4);
        w.w[2] += rn(-4, 4);
        blast(p[0], w.g, p[2], 9, 0.7, { ch: 1, sw: 1 });
        debris(p[0], p[1], p[2], w.v[0] * 0.6, w.v[2] * 0.6, 14, 0x25221f, w.g);
        if (Math.random() < 0.7) loseWheel(V, c, 1);
      }),
    smoke = () => {
      for (let q = 0; q < 7; q++) puff(c.x, y + 0.6, c.z, c.vx * 0.4, c.vz * 0.4, 1.3, 0.5, [0.09, 0.09, 0.095], 1.1 + Math.random() * 0.6);
    },
    zaps = (n, gap, kk) => {
      for (let t = 0; t < n; t++)
        later(c, t * gap, (w, c) => {
          arcs(c, 18);
          VX.web(c, 5, undefined, 0.16, 0.06);
          if (t % 3 == 0) AR.boomFx(w.p[0], w.p[1] + 0.3, w.p[2], kk, 0.6);
        });
    };
  // у каждого оружия своя гибель
  if (kd == 'nose') {
    // Таран: корму подбросило, машина летит через нос
    w.v[1] = rn(5, 5.8);
    turn(rn(-1, 1), rn(6.2, 7.4), rn(-1, 1));
    full();
    peel(0.03, 0.07, 0.85, 1.5);
    pop(rn(0.62, 0.74), 1);
  } else if (kd == 'flip') {
    // Мина: столб из-под днища ставит на корму и бросает назад
    w.v[1] = rn(7, 8.2);
    turn(rn(-1.6, 1.6), -rn(4.8, 6.4), rn(-1.2, 1.2));
    full();
    peel(0.04, 0.07, 0.8, 1.6, 3);
    pop(rn(0.7, 0.82), 0.95);
  } else if (kd == 'side') {
    // Волна: ударило в борт, бочка в сторону, взрыв на первом обороте
    w.v[1] = rn(3.8, 4.8);
    over(rn(6.8, 8.2), rn(-1.2, 1.2));
    peel(0.02, 0.06, 0.8, 1.4);
    snd.crash(0.9, me);
    later(c, 0.15, full);
    pop(rn(0.7, 0.8), 0.95);
  } else if (kd == 'elec') {
    // Разряд: замкнуло, мотор заклинило, юлой с дугами, потом взрыв
    w.v[1] = rn(1.6, 2.4);
    turn(sg * rn(2, 3.2), rn(0.5, 1.8), sg * rn(3.5, 5.5));
    snd.crash(0.7, me);
    snd.hitS(2, 0.8, me);
    shake = Math.max(shake, 0.8);
    zaps(7, 0.065, k ?? 2);
    peel(0.1, 0.08, 0.5, 1.2, 1);
    later(c, 0.46, () => {
      full();
      w.v[1] = Math.max(w.v[1], 0) + 3.6;
    });
    pop(rn(0.86, 0.98), 0.9);
  } else if (kd == 'slam') {
    // Гроза: столб молнии вбивает в дорогу, через миг остов подпрыгивает и рвётся
    w.v[1] = -2;
    w.v[0] *= 0.7;
    w.v[2] *= 0.7;
    turn(sg * 1.2, rn(1.6, 2.6), sg * 1.5);
    VX.sky(c.x, y, c.z, 1);
    snd.hitS(7, 0.9, me);
    shake = Math.max(shake, 1);
    zaps(5, 0.06, 7);
    later(c, 0.2, () => {
      w.v[1] = rn(5, 6.2);
      turn(sg * rn(3, 5), rn(3, 5), sg * rn(1, 3));
      full();
    });
    peel(0.22, 0.06, 0.8, 1.5);
    pop(rn(0.8, 0.92), 0.95);
  } else if (kd == 'twist') {
    // Воронка: закрутила, подняла и уронила
    w.v[1] = rn(6.4, 7.4);
    w.v[0] *= 0.45;
    w.v[2] *= 0.45;
    turn(rn(-2, 2), rn(1, 2.4), sg * rn(8.5, 10));
    peel(0.05, 0.06, 0.85, 1.4, 3);
    snd.crash(0.9, me);
    later(c, 0.24, full);
    pop(rn(0.85, 1), 1);
  } else if (kd == 'launch') {
    // Комета: снесло огненным ядром, летит далеко и горит вся
    w.v[0] += dx * 7;
    w.v[2] += dz * 7;
    w.v[1] = rn(5.6, 6.6);
    over(rn(5, 6.6), sg * rn(2, 4));
    full();
    peel(0.02, 0.05, 0.95, 1.7, 3);
    pop(rn(0.66, 0.8), 1.1);
  } else if (kd == 'melt') {
    // Луч: краска темнеет и течёт каплями, машину ведёт юзом, потом рвёт бак
    w.v[1] = rn(0.7, 1.2);
    turn(rn(-0.8, 0.8), rn(-0.4, 0.4), sg * rn(4, 6));
    snd.crash(0.7, me);
    for (let t = 0; t < 8; t++)
      later(c, t * 0.055, (w, c) => {
        V.burn.value = Math.max(V.burn.value, 0.08 + t * 0.055);
        VX.hit(c, 13, { x: w.p[0] + rn(-0.7, 0.7), y: w.p[1], z: w.p[2] + rn(-1.4, 1.4), h: Math.atan2(dx, dz) });
      });
    later(c, 0.46, () => {
      full();
      w.v[1] = Math.max(0, w.v[1]) + rn(4.2, 5.4);
      over(rn(3, 5), sg * 3);
    });
    peel(0.48, 0.05, 0.8, 1.6);
    pop(rn(0.92, 1.02), 0.9);
  } else if (kd == 'tangle') {
    // Сетка: спелёнатая машина клюёт носом, кувыркается вместе с сетью под током
    w.v[0] *= 0.55;
    w.v[2] *= 0.55;
    w.v[1] = rn(2.4, 3.2);
    turn(rn(-1.4, 1.4), rn(4.6, 5.8), sg * rn(1.5, 3));
    c.ntd = { t: 0.05, l: 1.5 };
    snd.hitS(2, 0.8, me);
    snd.crash(0.7, me);
    zaps(8, 0.06, 14);
    later(c, 0.48, () => {
      full();
      w.v[1] = Math.max(0, w.v[1]) + 3.4;
    });
    peel(0.5, 0.05, 0.75, 1.4);
    pop(rn(0.95, 1.05), 0.9);
  } else if (kd == 'snatch') {
    // Дракон: подхватил, закрутил в воздухе и швырнул дальше по дороге
    w.v[1] = rn(7.4, 8.4);
    w.v[0] += dx * 5;
    w.v[2] += dz * 5;
    turn(rn(2, 4) * sg, rn(-2, 2), sg * rn(6, 8));
    peel(0.04, 0.06, 0.9, 1.6, 3);
    snd.crash(0.9, me);
    for (let t = 0; t < 5; t++)
      later(c, t * 0.06, w => {
        for (let q = 0; q < 2; q++) VX.hoop(w.p[0], w.p[1] - 0.5 + q * 0.6, w.p[2], 0, 2.8, 1.2, [1.7, 0.12, 1.25], 0.34, 0.12, { fl: 1, vx: w.v[0], vy: w.v[1] + 1.5, vz: w.v[2] });
        VX.embers(w.p[0], w.p[1], w.p[2], 8, 6, [1.7, 0.2, 1.3], w.v[0] * 0.8, w.v[2] * 0.8);
      });
    later(c, 0.3, () => {
      full();
      over(rn(6, 7.5), sg * 3);
    });
    pop(rn(0.86, 0.98), 1.05);
  } else if (kd == 'punch') {
    // Очередь и Рой: три коротких удара подряд, каждый что-то срывает, потом взрыв и бочки
    w.v[1] = 1.8;
    over(2.5, rn(-1, 1));
    peel(0, 0.055, 0.8, 1.3);
    for (let t = 0; t < 3; t++)
      later(c, t * 0.065, (w, c) => {
        w.v[1] += 0.9;
        VX.hit(c, k ?? 0, { x: w.p[0] + rn(-0.6, 0.6), y: w.p[1], z: w.p[2] + rn(-0.9, 0.9), h: Math.atan2(dx, dz) });
        shake = Math.max(shake, camD(w.p[0], w.p[2]) < 50 ? 0.7 : 0.2);
      });
    snd.crash(0.8, me);
    later(c, 0.2, () => {
      full();
      w.v[1] = Math.max(0, w.v[1]) + rn(2.6, 3.4);
      over(rn(6.5, 8.5), rn(-1.5, 1.5));
    });
    pop(rn(0.78, 0.9), 0.95);
  } else if (kd == 'spin') {
    w.v[1] = rn(0.7, 1.3);
    turn(rn(-0.8, 0.8), rn(-0.6, 0.6), sg * rn(8, 10.5));
    V.burn.value = big ? 1 : 0;
    peel(0.02, 0.1, 0.3, 1.1, 1);
    snd.crash(0.95, me);
    shake = Math.max(shake, 1);
    if (big || Math.random() < 0.5) pop(rn(0.8, 1.2), 1.15);
    smoke();
  } else {
    // удар кузовом: бочки вдоль дороги, через капот, разрыв на части
    if (kd == 'roll') {
      w.v[1] = rn(2.8, 4);
      turn(sg * rn(8, 10.5), rn(-1, 1), rn(-1, 1));
    } else if (kd == 'cart') {
      w.v[1] = rn(4.2, 5.6);
      w.v[0] *= 0.92;
      w.v[2] *= 0.92;
      turn(rn(-2.4, 2.4), rn(6, 8.5), rn(-1.2, 1.2));
    } else {
      w.v[1] = rn(4.6, 6);
      turn(sg * rn(4, 7), rn(-5, 5), rn(-4, 4));
    }
    if (big) {
      full();
      if (kd == 'apart') {
        strip(0.4, 1, 2);
        peel(0.05, 0.05, 1, 2, 3);
        for (let j = n0; j < loose.length; j++) if (Math.random() < 0.55) loose[j].fi = 1 + Math.random() * 1.6;
        debris(c.x, y + 0.7, c.z, c.vx * 0.5, c.vz * 0.5, 40, 0x24211f, y);
        sparks(c.x, y + 1, c.z, c.vx * 0.4, c.vz * 0.4, 90, 24);
      } else peel(0.03, 0.07, 0.8, 1.5, 3);
      pop(rn(0.72, 1), kd == 'apart' ? 1.2 : 0.95);
    } else {
      smoke();
      peel(0.02, 0.08, v > 38 ? 0.6 : v > 24 ? 0.4 : 0.18, 1.1, v > 32 ? 2 : 1);
      if (v > 38) popHelmet(V, c);
      snd.crash(0.95, me);
      shake = 1;
      if (v > 26 && Math.random() < 0.45) pop(rn(1.1, 1.7), 0.9);
    }
  }
}
// кузов: каждый удар снимает прочность. Разбивает только удар на исходе: осталось 10% и любой, 30% и сильный
function hurt(h, k = 0.022, min = 4) {
  if (P.sh > 0) {
    P.shH = 1;
    k *= 0.25;
  }
  const tn_ = U.time.value,
    sm = tn_ - (RUN.hT_ ?? -9) > 0.7 ? (h - 2.2) * k * 0.3 : 0;
  if (h > 2.5) RUN.hT_ = tn_;
  const c = Math.max((h - min - 3) * k, sm, 0) * [0, 0.22, 0.42, 0.8][CF('dmg') ?? 2] * (P.tough || 1) * (P.nosOn ? 1.45 : 1);
  RUN.ht = 0;
  const was = P.dmg;
  if (!CF('dmg')) return false;
  P.dmg = Math.min(1, was + Math.min(0.24, c));
  if (was < 0.7 && P.dmg >= 0.7) feed('Кузов на исходе', 'r');
  return (was >= 0.97 && h > 9) || P.dmg >= 1;
}
// кто виноват, решает скорость сближения каждого: таранишь ты или тебя
const conc = () => CITY || (W.F && (P.s < 190 || P.s > trk.L - 150));
// соперники бьются между собой: искры, звук и вмятины, если это рядом
function clash({ a, b, rv, x, z }) {
  const D = Math.hypot(x - cam.position.x, z - cam.position.z);
  if (D > 90 || a.hid || b.hid || a.cz > U.time.value) return;
  a.cz = U.time.value + 0.25;
  const y = yOf(a);
  sparks(x, y + 0.5, z, a.vx, a.vz, Math.min(24, (rv * 3) | 0), 3 + rv * 0.2);
  snd.car(rv, a);
  if (rv > 4 && D < 45) {
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
      nx = (a.x - b.x) / l,
      nz = (a.z - b.z) / l,
      d = clamp(rv * 0.01, 0.02, 0.12);
    dentAt(vOf(a), x, y + 0.5, z, nx, nz, d);
    dentAt(vOf(b), x, y + 0.5, z, -nx, -nz, d);
  }
}
function impact(e) {
  if (e.c.out || P.fan > 0) return;
  const { c, rv, x, z, nx, nz } = e,
    y = yOf(P);
  if (rv < 1) return;
  bang(rv, e.c);
  sparks(x, y + 0.5, z, P.vx, P.vz, Math.min(40, (rv * 4) | 0), 4 + rv * 0.2);
  if (e.wreck) return;
  c.touch = 1;
  const V = vOf(c);
  if (rv > 2.5) {
    const d = clamp(rv * 0.012, 0.015, 0.17);
    dentAt(pv, x, y + 0.5, z, nx, nz, d * (P.tough || 1));
    dentAt(V, x, y + 0.5, z, -nx, -nz, d * 1.2);
    if (rv > 5) debris(x, y + 0.5, z, P.vx * 0.8, P.vz * 0.8, Math.min(9, rv | 0), RC[c.vi], y);
    if (rv > 16 && e.rear) dropBumper(V, c, 0);
    if (rv > 17 && e.ahead) dropBumper(pv, P, 0);
  }
  const me = e.mine > e.his + 1;
  if (!me && rv > 6) HU?.hit(c, null, clamp(rv / 26, 0.18, 0.85), c.name);
  const dead = hurt(rv, (me ? 0.009 : 0.018) / Math.sqrt(P.ram || 1));
  c.dmg = Math.min(1.2, c.dmg + Math.max(0, rv - 4) * 0.02 * (c.sh > 0 ? 0.2 : 1));
  let out = c.isNet
    ? (e.top || (me && ((P.nosOn && rv > 6) || (e.rear && rv > 11) || rv > 17))) && !(c.kt > U.time.value) && !(c.sh > 0) && !(c.ghost > 0)
    : e.top || (me && ((P.nosOn && rv > 4.2) || (e.rear && rv > 7 / (P.ram || 1)) || rv > 15 / (P.ram || 1)));
  if (out && !c.isNet && c.sh > 0) {
    // щит держит и удар кузовом, как у тебя: снаряд он тратит так же
    out = false;
    if (!(c.kt > U.time.value)) {
      c.kt = U.time.value + 0.5;
      AR.blockd(c, 1, x, y + 0.6, z);
    }
  }
  if (out) {
    const s = Math.sign(-nx * c.f.tz + nz * c.f.tx) || 1,
      big = e.top || (P.nosOn && rv > 8) || rv > 15;
    if (c.isNet) {
      c.kt = U.time.value + 4;
      c.mh = [U.time.value, null];
      NET.kick(c.net, -nx * (4 + rv * 0.35), -nz * (4 + rv * 0.35), big, 0);
      P.nos = Math.min(1, P.nos + 0.25);
      msg(e.top ? 'Приземлился на голову!' : 'Выбил!', c.name + ' разбит, нитро +25%', 2);
      return;
    }
    c.vx += -nx * (4 + rv * 0.35) + P.vx * 0.1;
    c.vz += -nz * (4 + rv * 0.35) + P.vz * 0.1;
    wreckCar(
      c,
      3.2 + Math.min(3.4, rv * 0.22) + (big ? 1.2 : 0),
      [-s * (3.5 + rv * 0.22), (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 4],
      big,
    );
    HU?.kill(P, c, null);
    if (st == 'finish') return; // после финиша ни денег, ни счёта, как в killOf
    RUN.kill++;
    stat('kill', 1);
    stat('rkill', RUN.kill, 1);
    if (e.top) stat('stomp', 1);
    hitMark(c, 1);
    c.rj = 1;
    P.nos = Math.min(1, P.nos + 0.3);
    if (big && killCam(c, e.top ? 'Прыжок на крышу' : 'Таран кузовом', 'нитро +30%')) return;
    slow = big ? 1 : 0.75;
    slowK = 0.36;
    if (e.top) msg('Приземлился на голову!', c.name + ' разбит', 1.8); // простой таран и так виден в строке справа
  } else if (c.hunt && !(me && e.rear) && !P.nosOn) {
    if (!(c.bite > U.time.value)) {
      c.bite = U.time.value + 0.9;
      const wk = P.dmg >= 0.9;
      P.dmg = Math.min(1, P.dmg + (HUNT.bite[CF('lvl')] + rv * 0.005) * (P.sh > 0 ? 0.2 : 1) * (P.tough || 1));
      shove(P, c, nx, nz, rv, 2 + rv * 0.2, 0.35);
      // удар в заднее крыло разворачивает: чем быстрее сошлись, тем сильнее
      const q = Math.min(1.5, rv * 0.17);
      if (c.ord?.ram) P.r += clamp(((z - P.z) * nx - (x - P.x) * nz) * 0.75, -q, q);
      shake = Math.min(1, shake + 0.35);
      if (P.dmg >= 1 || wk) crashMe(0, 0, 1, c.name);
    }
  } else if (!c.isNet && !me && e.his > 9 && rv > 9 && !e.rear) {
    shove(P, c, nx, nz, rv, e.his * 0.25);
    if (dead) crashMe(0, 0, rv > 24, c.name);
  } else if (dead) crashMe(0, 0, P.nosOn);
}
const tnC = new T.Color();
function sparks3(x, y, z, vx, vz, n, pw, C, up = 1) {
  for (let i = 0; i < n; i++)
    Object.assign(spA[spi++ % NK], {
      x,
      y,
      z,
      vx: vx * 0.7 + (Math.random() - 0.5) * pw * 2,
      vy: Math.random() * pw * up,
      vz: vz * 0.7 + (Math.random() - 0.5) * pw * 2,
      l: 0.25 + Math.random() * 0.5,
      g: y - 0.5,
      b: C,
    });
}
// подбор: значок рассыпается спиралью вокруг машины
function pickFx(c, k) {
  VX.pick(c, k);
}
function coinFx(e) {
  const x = P.x + Math.sin(P.yaw) * 1.6,
    z = P.z + Math.cos(P.yaw) * 1.6,
    y = yOf(P) + 0.9;
  sparks3(x, y, z, P.vx * 1.3, P.vz * 1.3, 9, 2.6, [2.2, 1.45, 0.35], 1.2);
}
// применение: своя картинка на каждую
function castFx(c, k, bk = 0) {
  VX.cast(c, k, bk);
  // отдача тарана
  if (k == 1 && c === P && !calm) {
    const g = bk ? -1 : 1;
    c.vx -= Math.sin(c.yaw) * g * 1.2;
    c.vz -= Math.cos(c.yaw) * g * 1.2;
  }
}
// вспышка в цвете оружия: искры, дым и кольца
function tint3(c, C, k) {
  const w = c.wr;
  if (w) VX.death(w.p[0], w.p[1], w.p[2], w.v[0], w.v[2], C, k);
}
// who кто сбил, k чем (нет: кузовом). how своя надпись [заголовок, имя, строка]: задержали, выбыл. Без них: сам врезался
function crashMe(vx = 0, vz = 0, big = 0, who, k, how) {
  if (P.wr || st != 'race') return;
  // подбили, и тут же стена: сбил тот, кто попал
  if (!who && !how && P.mh && U.time.value - P.mh[0] < 2) {
    who = P.mh[1]?.name || 'Соперник';
    k = P.mh[2];
  }
  P.mh = null;
  P.bigW = big;
  RUN.wrecks++;
  RUN.crashLap = 1;
  RUN.mult = 1;
  RUN.dr = 0;
  P.vx += vx;
  P.vz += vz;
  const s = Math.random() < 0.5 ? 1 : -1,
    v = Math.hypot(P.vx, P.vz);
  wreckCar(
    P,
    2.2 + Math.min(3.4, v * 0.07) + (big ? 1.8 : 0),
    [s * (2 + v * 0.075), (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4],
    big,
    k,
  );
  if (KC) kcEnd();
  if (!calm) hs = 0.06;
  slow = big ? 1.9 : 1.6;
  slowK = 0.3;
  cc.init = 0;
  cc.wa = cc.yaw + 2.4;
  cc.ox = cc.oy = 0;
  valid = false;
  HU?.hush();
  snd.die();
  VO?.dead(who || k != null);
  const cop = who && M.id == 'hunt';
  P.fxc = k != null && ARMS[k] ? ARMS[k].h : cop ? '#5b8cff' : who ? '#ff7a2e' : big ? '#ffa62e' : '#dff6ff';
  const D = $('dead');
  tnC.set(P.fxc);
  if (k == null) {
    const q = new T.Color(P.fxc);
    tint3(P, [q.r * 2.2, q.g * 2.2, q.b * 2.2], null);
  }
  const w = k != null && ARMS[k];
  // кто сбил: машина соперника или друга по имени; шипы и автобус машиной не считаются
  const foe = who ? riv.find(c => c.name === who) || null : null;
  P.kb = foe?.net ? [foe.net.p, w ? k : -1] : 0; // друзьям в комнате: кто и чем меня сбил
  if (foe && !how) HU?.kill(foe, P, w ? k : null);
  D.style.setProperty('--wc', P.fxc); // взрыв и края цвета оружия, надпись всегда красная
  HU?.card(
    D,
    who ? '#ff2b3d' : '#ff9a1f',
    how ? how[0] : foe ? 'Тебя сбил' : who ? 'Ты разбит' : big ? 'Взрыв' : 'Авария',
    how ? how[1] : who ? who[0].toUpperCase() + who.slice(1) : 'Сам врезался',
    w ? k : null,
    (how ? how[2] : w ? w.n : who ? (who == 'Шипы' ? 'Колёса пробиты' : 'Удар кузовом') : 'Возвращаем на дорогу') + (M.id == 'hunt' ? ', попыток осталось ' + Math.max(0, RUN.lives - 1) : ''),
    foe,
    P,
  );
}
function respawn() {
  if (M.id == 'hunt') {
    if (--RUN.lives <= 0) return endMode();
  }
  const i = ((Math.floor(P.dist / trk.ds) % trk.N) + trk.N) % trk.N; // место возврата, а не место, куда укатился кузов
  P.wr = null;
  P.dmg = 0;
  P.emp = 0;
  P.icy = P.fan = P.flat = 0;
  pv.repair();
  const nos = Math.max(P.nos, 0.2);
  put(P, P.dist, P.d, clamp(trk.line[i], -4, 4));
  P.nos = nos;
  const v0 = trk.v[i] * 0.5;
  P.gear = v0 > 28 ? 3 : 2;
  P.vx = Math.sin(P.yaw) * v0;
  P.vz = Math.cos(P.yaw) * v0;
  P.om.fill(v0 / 0.362);
  P.speed = v0;
  P.ghost = 2;
  cc.init = 0;
  SF?.lift(P);
  appear(P);
}
// машина собирается из света
function appear(c, d = 0) {
  const V = vOf(c);
  V.mz.value = c === P && !d ? -0.12 : -d;
  V.mzv = d ? 1.15 : 2.1;
  if (!d && AR && Math.hypot(c.x - P.x, c.z - P.z) < 160) {
    dc.set(c === P ? myCol() : RC[c.vi]);
    VX.born(c, [dc.r, dc.g, dc.b]);
    if (c === P) snd.back();
  }
}
// сколько секунд ему ещё ехать до черты: у самой черты по нынешней скорости, издалека по средней за заезд
function etaOf(c) {
  const left = Math.max(0, LAPS() * trk.L - c.dist),
    v = left < 700 && !c.wr ? c.v ?? c.speed : (c.dist + 10) / Math.max(tRace, 1);
  return left / clamp(v || 0, 30, 95) + (c.wr ? Math.max(0, 4 - c.wrT) : 0);
}
// друзья пришли тысячная в тысячную: выше тот, кто стоял на старте ближе к черте. Это у всех в комнате одно и то же, а пробег после финиша у каждого свой
const seat = c => (c.net ? NET.orderOf(c.net) : NET.order()),
  tie = (a, b) => (CUR?.net && a.fin != null && b.fin != null ? seat(a) - seat(b) : 0);
function ranking() {
  return [P, ...riv.filter(c => !c.out)].sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || tie(a, b) || b.dist - a.dist);
}
let acc = 0;
const H = 1 / 240,
  sp0 = () => Math.hypot(P.vx, P.vz);
let dOff = 0;
function dodge() {
  let w = trk.line[Math.floor(((P.s + P.speed * 0.8) % trk.L) / trk.ds) % trk.N],
    o = 0;
  for (const c of [...PL.cars, ...riv]) {
    if ((c.wr && !c.tr) || c.out || c.hunt) continue;
    let g = c.s - P.s;
    if (g < -trk.L / 2) g += trk.L;
    const hw = (c.wr && c.ew) || c.hw || 1;
    if (g > -2 && g < (c.onc ? 95 : 45) && Math.abs(c.d - (w + o)) < hw + 1.6) {
      const e = hw + 2.1;
      let t = c.d + (w + o >= c.d ? e : -e);
      if (Math.abs(t) > 7.4) t = c.d - (w + o >= c.d ? e : -e);
      o = t - w;
    }
  }
  dOff += (o - dOff) * 0.12;
  return dOff;
}
// ---------- оружие: попадания, предупреждения, прицел
const ARH = {
  pop: (x, y, z, k, n) => VX.pop(x, y, z, k, n),
  shatter: (x, y, z, k) => VX.shatter(x, y, z, k),
  gust(w) {
    // 70 мс вал прижат к кузову, потом бьёт. Машины города отбрасывает, когда до них дошёл фронт
    w.t = Math.min(w.t, -WAVE0);
    VX.later(0.07 - w.t, () => !w.c.wr && blast(w.c.x, yOf(w.c), w.c.z, 16, 0.95, { ch: 1, me: w.c === P, sw: 1 }));
  },
  civAt: (x, z, r, y) => PL.at(x, z, r, y),
  belts: () => PO?.belts, // цепи с шипами тоже попадают в предупреждение
  civZone(z) {
    for (const c of PL.cars) {
      if (z.did.has(c) || Math.hypot(c.x - z.x, c.z - z.z) > z.r) continue;
      z.did.add(c);
      arcs({ x: c.x, z: c.z, vx: c.vx, vz: c.vz, f: c.f, wr: c.b || { p: [c.x, (c.y || 0) + 0.6, c.z] } }, 26);
      const a = Math.random() * 6.283;
      PL.fling(c, Math.cos(a), Math.sin(a), 0.55, 0.8);
      if (!c.fT && Math.random() < 0.6) c.bm = 0.35 + Math.random() * 0.6;
    }
  },
  // ядро по пути сбивает вещи у дороги
  poke(p) {
    SO?.poke(p.x, p.y, p.z, 0.3, Math.sin(p.h), Math.cos(p.h), 14, p.c);
  },
  // снаряд попал в машину города c. Кого он задел, решает arms.js (fly1, meet)
  civ(p, c) {
    const nx = Math.sin(p.h),
      nz = Math.cos(p.h),
      y = (c.y || 0) + 0.6,
      d = camD(c.x, c.z);
    PL.fling(c, nx, nz, [0.35, 1, 0.5][p.k], [0.9, 1.15, 0.8][p.k]);
    debris(p.x, y, p.z, nx * 12, nz * 12, p.k == 1 ? 22 : 10, c.col, y - 0.6);
    sparks(p.x, y, p.z, nx * 10, nz * 10, p.k == 1 ? 70 : 26, 8);
    if (p.k == 2) arcs({ vx: c.vx, vz: c.vz, wr: { p: [c.x, y, c.z] } }, 30);
    AR.boomFx(p.x, p.y, p.z, p.k, 0.8);
    snd.car(p.k == 1 ? 16 : 9, c);
    if (p.k == 1) {
      blast(p.x, y - 0.6, p.z, 7, 0.6, { ch: 1 });
    }
    if (p.k || Math.random() < 0.35) c.bm = 0.25 + Math.random() * 0.6;
    if (p.c === P && d < 200) {
      RUN.tram++;
      stat('tram', 1);
      feed('Машина отлетела', 't');
    }
  },
  cars: () => [P, ...riv],
  y: c => yOf(c),
  back: () => (lookB() ? 1 : 0),
  show: () => !!KC || !!P.wr,
  gap: () => [4, 2.8, 2.2, 1.5][CF('lvl')] ?? 2.8, // не чаще раза в столько секунд все вместе целятся в тебя
  cool: () => [3.2, 2.3, 1.1, 0.6][CF('lvl')] ?? 2,
  lvl: () => CF('lvl'),
  shot(c, k, tg, bk) {
    const d = c === P ? 0 : Math.hypot(c.x - P.x, c.z - P.z);
    if (d < 170) snd.arm(k, c === P ? 0.85 : 0.8, c === P ? null : c, bk);
    castFx(c, k, bk);
    if (c === P) {
      const q = Math.max(0, k);
      shake = Math.min(1, shake + ([0.12, 0.4, 0.2, 0, 0.05, 0.1, 0.6, 0.3, 0.35, 0.05, 0.1, 0.1, 0.55, 0.35, 0.25, 0.9][q] || 0));
      rumble([0.3, 0.9, 0.5, 0, 0.2, 0.3, 1, 0.6, 0.7, 0.2, 0.2, 0.3, 0.9, 0.6, 0.4, 1][q] || 0, 0.4, 120);
      HU?.shot(k, bk);
    }
  },
  // воронка раскрылась, тянет, схлопнулась
  holeOn(z) {
    VX.holeOn(z);
  },
  holePull(c, z, dt, dx, dz, D) {
    const k = clamp(1 - D / z.R, 0, 1);
    if (c === P) {
      if (st != 'race') return;
      P.vx += dx * (7 + 20 * k) * dt;
      P.vz += dz * (7 + 20 * k) * dt;
      P.r += dt * 2.2 * k * (z.sw || 1);
      if (!(RUN.hw > U.time.value)) {
        RUN.hw = U.time.value + 3;
        msg('Воронка!', (z.c?.name || 'Соперник') + ' тянет тебя', 1.1);
      }
      return;
    }
    if (c.isNet) return;
    let g = z.s - c.s;
    if (g > trk.L / 2) g -= trk.L;
    if (g < -trk.L / 2) g += trk.L;
    c.v = Math.max(3, c.v + (g < 0 ? -(16 + 34 * k) : Math.abs(g) < 7 ? -30 * k : 4) * dt);
    c.bv += clamp(z.d - c.d, -5, 5) * (2 + 7 * k) * dt;
    c.by += dt * 5 * k;
  },
  holeHit(c, z) {
    const y = yOf(c) + 0.6,
      mine = z.c === P;
    snd.car(12, c === P ? null : c);
    const hx = c.x - z.x,
      hz = c.z - z.z,
      hl = Math.hypot(hx, hz) || 1;
    hitDir(c, hx / hl, hz / hl);
    VX.hit(c, 8, { x: c.x, y, z: c.z, h: Math.atan2(hx, hz) });
    JT.kick(c, 8, hx / hl, hz / hl);
    if (c === P) {
      if (st != 'race') return;
      P.mh = [U.time.value, z.c, 8];
      P.dmg = Math.min(1, P.dmg + DG[8] * (P.tough || 1));
      P.va = Math.max(P.va, 4);
      P.alt = Math.max(P.alt, 0.05);
      P.r += 2.4;
      shake = 1;
      camHit(hx / hl, hz / hl, 1);
      rumble(1, 0.8, 300);
      if (P.dmg >= 1) crashMe(0, 0, 1, z.c?.name || 'Соперник', 8);
      else HU?.hit(null, 8, 0.75, z.c?.name);
      return;
    }
    if (c.isNet) return;
    c.dmg = (c.dmg || 0) + DG[8] * (c.tough || 1);
    c.va = Math.max(c.va, 4.6);
    c.alt = Math.max(c.alt, 0.05);
    c.v *= 0.45;
    c.by += (Math.random() < 0.5 ? -1 : 1) * 5;
    if (mine) {
      RUN.hits = (RUN.hits || 0) + 1;
      stat('arm', 1);
    }
    if (c.dmg >= 1) {
      wreckCar(c, 5.4, [3, 2, 4], 1, 8);
      if (mine) killOf(c, 8);
      else if (z.c) HU?.kill(z.c, c, 8);
    } else if (mine) feed(c.name + ' в воронке', 't');
    if (mine) hitMark(c, c.dmg >= 1, 8);
  },
  holeCars(z, dt) {
    SO?.pull(z.x, z.y, z.z, z.R, dt);
    for (const c of PL.cars) {
      const dx = z.x - c.x,
        dz = z.z - c.z,
        D = Math.hypot(dx, dz) || 1;
      if (D > z.R) continue;
      if (!c.wr) {
        if (D < z.R * 0.8 && !c.hol) {
          c.hol = 1;
          PL.fling(c, dx / D, dz / D, 0.25, 0.8);
        }
        continue;
      }
      const b = c.b;
      b.wake();
      const k = 1 - D / z.R,
        sw = (6 + 16 * k) * dt;
      b.v[0] += (dx / D) * (20 + 34 * k) * dt + (dz / D) * sw;
      b.v[2] += (dz / D) * (20 + 34 * k) * dt - (dx / D) * sw;
      b.v[1] += (9.8 + (z.y + 2.6 - b.p[1]) * 4) * dt * Math.min(1, k * 1.8);
      const f = 1 - dt * 1.6;
      b.v[0] *= f;
      b.v[2] *= f;
      b.w[1] += dt * 4;
      c.wt = Math.min(c.wt, 2);
    }
    for (const w of loose) {
      const q = w.o.position,
        dx = z.x - q.x,
        dz = z.z - q.z,
        D = Math.hypot(dx, dz) || 1;
      if (D > z.R) continue;
      w.vx += ((dx / D) * 46 + (dz / D) * 20) * dt;
      w.vz += ((dz / D) * 46 - (dx / D) * 20) * dt;
      w.vy += (9.8 + (z.y + 2 - q.y) * 5) * dt;
    }
    if (camD(z.x, z.z) < 130)
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 6.283,
          r = 5 + Math.random() * (z.R * 0.6),
          x = z.x + Math.sin(a) * r,
          q = z.z + Math.cos(a) * r;
        Object.assign(spA[spi++ % NK], {
          x,
          y: z.y + 0.2 + Math.random() * 2.6,
          z: q,
          vx: -Math.sin(a) * r * 1.7 + Math.cos(a) * 13,
          vy: 0.8,
          vz: -Math.cos(a) * r * 1.7 - Math.sin(a) * 13,
          l: 0.5,
          g: z.y,
          b: Math.random() < 0.6 ? ARMS[8].c : [2.4, 1.1, 0.35],
        });
      }
  },
  holeEnd(z) {
    VX.holeEnd(z);
    scorch(z.x, z.y, z.z);
    snd.hitS(8, 1, z);
    if (camD(z.x, z.z) < 45) shake = Math.min(1.3, shake + 0.7);
    const me = z.c === P;
    blast(z.x, z.y, z.z, 17, 1.15, { me, sw: 1 });
    for (const c of [P, ...riv]) {
      if (c === z.c || c.wr || c.out || c.hid || c.ghost > 0 || c.sh > 0) continue;
      const dx = c.x - z.x,
        dz = c.z - z.z,
        D = Math.hypot(dx, dz) || 1;
      if (D < 12) ARH.wave(c, z.c, dx / D, dz / D, 0.7);
    }
  },
  ice(c, by, z) {
    snd.hitS(10, c === P ? 0.85 : 0.6, c === P ? null : c);
    for (let i = 0; i < 10; i++)
      puff(
        c.x,
        yOf(c) + 0.2,
        c.z,
        c.vx * 0.5 + (Math.random() - 0.5) * 6,
        c.vz * 0.5 + (Math.random() - 0.5) * 6,
        0.6,
        0.38,
        [0.05, 0.045, 0.05],
        1,
      );
    debris(c.x, yOf(c) + 0.15, c.z, c.vx * 0.6, c.vz * 0.6, 8, 0x08080a, yOf(c));
    if (c === P) {
      if (st != 'race') return;
      P.icy = 1;
      P.r += (Math.random() < 0.5 ? -1 : 1) * 0.9;
      msg('Масло!', by === P ? 'Своя же лужа' : 'Держи руль ровно', 1.1);
      return;
    }
    if (c.isNet) return;
    c.push(-c.v * 0.16, (Math.random() - 0.5) * 11, (Math.random() < 0.5 ? -1 : 1) * (2.6 + Math.random() * 1.6));
    c.dmg = Math.min(0.99, (c.dmg || 0) + 0.08);
    if (by === P) {
      RUN.hits = (RUN.hits || 0) + 1;
      stat('arm', 1);
      feed(c.name + ' на масле', 't');
    }
  },
  civIce(z) {
    for (const c of PL.cars) {
      if (c.wr || c.dead || z.did.has(c) || Math.hypot(c.x - z.x, c.z - z.z) > z.r) continue;
      z.did.add(c);
      PL.spin(c, (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2));
    }
  },
  sent(c, k, back, z) {
    if (c === P && TUT?.on) TG.shot = { k, b: back };
    if (c === P && CUR?.net) return NET.arm(k, back, z);
  },
  // комната: чья машина, номер гонщика (0 хозяин) и обратно, весть о встрече снарядов
  room: () => !!CUR?.net,
  sprung: k => CUR?.net && k && NET.lose(4, [k]), // въехал в мину или сетку: пусть она пропадёт у всех
  peer: c => (c === P ? NET.me()?.peer : c.net?.p) || '',
  who: c => (!CUR?.net || !c ? -1 : c === P ? NET.order() : c.net ? NET.orderOf(c.net) : -1),
  whom: i => (i < 0 ? null : NET.order() == i ? P : NET.F.find(f => NET.orderOf(f) == i)?.car || null),
  clash: e => NET.clash(e),
  // снаряд погашен сеткой, волной или другим снарядом: вспышка в точке встречи, звон, короткая строчка. Ни денег, ни сбитых за это нет
  stop(e) {
    const { a, b } = e,
      wall = b.tx != null,
      wave = b.R != null,
      d = Math.hypot(e.x - P.x, e.z - P.z);
    VX.stop(e, wall ? 14 : wave ? 6 : (b.vk ?? (b.kd == 1 ? 15 : b.kd == 2 ? 4 : b.k)));
    if (d < 170 && !e.land) snd.stop(wall ? 14 : wave ? 6 : 0, e);
    if (!e.k) return;
    const by = b.c === P ? (wall ? 'Сетка' : wave ? 'Волна' : '') : '';
    if (by && a.kd != null && !e.land) {
      if (wave) stat('blk', 1);
      const n = a.kd == 1 ? 'дракона' : a.kd == 2 ? 'мину' : a.k == 1 ? 'таран' : a.k == 2 ? 'разряд' : 'ракету';
      if (!(RUN.stT > U.time.value) || a.k == 1 || a.kd == 1) feed(by + (a.hp > 0 ? ' ослабила ' : ' погасила ') + n, 'g');
      RUN.stT = U.time.value + 0.6; // залп роя: одна строчка на всех
    } else if (!wall && !wave && !e.land && a.kd != null && (a.c === P || b.c === P)) {
      const q = a.c === P ? b : a; // чужой снаряд
      if (!(RUN.stT > U.time.value)) feed(q.hp > 0 ? 'Встречный выстрел ослабил снаряд' : 'Снаряд сбит встречным', 'g');
      RUN.stT = U.time.value + 0.6;
    }
  },
  block(c, k) {
    const d = Math.hypot(c.x - P.x, c.z - P.z);
    snd.block(k, c === P ? null : c);
    if (c === P) {
      shake = Math.min(1, shake + 0.25);
      msg('Щит выдержал', ARMS[k].n + (/^(Таран|Разряд|Рой|Луч|Дракон|Щит)$/.test(ARMS[k].n) ? ' не прошёл' : ' не прошла'), 1.1);
      stat('blk', 1);
    } else if (d < 90) feed(c.name + ' закрылся щитом');
  },
  mine(m) {
    const d = Math.hypot(m.x - P.x, m.z - P.z);
    VX.mine(m);
    blast(m.x, m.y - 0.3, m.z, 11, 0.95, { me: m.c === P, sw: 1 });
    if (d > 190) return;
    scorch(m.x, m.y - 0.3, m.z);
    snd.mine(m);
    if (d < 14) shake = Math.min(1.3, shake + 0.8);
    bl.position.set(m.x, m.y + 1.5, m.z);
    bl.intensity = Math.max(bl.intensity, 180);
  },
  strike(z) {
    const d = Math.hypot(z.x - P.x, z.z - P.z);
    VX.strike(z);
    blast(z.x, z.y, z.z, 8, 0.75, { ch: 1, sw: 1 });
    if (d > 220) return;
    snd.bolt(z);
    if (d < 60) shake = Math.min(1, shake + 0.35);
  },
  wave(c, by, nx, nz, q) {
    const mine = by === P,
      y = yOf(c);
    hitDir(c, nx, nz);
    VX.hit(c, 6, { x: c.x - nx * 1.2, y: y + 0.6, z: c.z - nz * 1.2, h: Math.atan2(nx, nz) });
    snd.car(9, c === P ? null : c);
    JT.kick(c, 6, nx, nz, 0.7 + 0.4 * q);
    if (c === P) {
      if (st != 'race') return;
      camHit(nx, nz, 1);
      P.vx += nx * (6 + 9 * q);
      P.vz += nz * (6 + 9 * q);
      P.r += (Math.random() < 0.5 ? 1 : -1) * (0.9 + q);
      P.va = Math.max(P.va, 1.6);
      P.alt = Math.max(P.alt, 0.04);
      P.mh = [U.time.value, by, 6];
      P.dmg = Math.min(1, P.dmg + (0.14 + 0.12 * q) * (P.tough || 1));
      shake = 1;
      rumble(1, 0.8, 260);
      if (P.dmg >= 1) crashMe(0, 0, 1, by?.name || 'Соперник', 6); // добивает и тебя: правило для всех одно
      else HU?.hit(by, 6, 0.6, by.name);
      return;
    }
    if (c.isNet) return;
    const f = c.f,
      nl = nx * f.tx + nz * f.tz,
      nd = nx * f.tz - nz * f.tx;
    c.push(nl * (5 + 8 * q), nd * (8 + 9 * q), (Math.random() - 0.5) * 2.4);
    c.va = Math.max(c.va, 2.2 * q + 0.8);
    c.alt = Math.max(c.alt, 0.04);
    c.dmg = (c.dmg || 0) + (0.14 + 0.12 * q) * (c.tough || 1);
    c.nosT = 0;
    dentAt(vOf(c), c.x - nx, y + 0.5, c.z - nz, nx, nz, 0.05);
    if (mine) {
      RUN.hits = (RUN.hits || 0) + 1;
      stat('arm', 1);
      P.nos = Math.min(1, P.nos + 0.03);
      feed(c.name + ' отброшен', 't');
    }
    if (c.dmg >= 1) {
      c.vx += nx * 13;
      c.vz += nz * 13;
      wreckCar(c, 4.4, [(Math.random() < 0.5 ? 1 : -1) * 6, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4], 1, 6);
      if (mine) killOf(c, 6);
      else if (by) HU?.kill(by, c, 6);
    }
    if (mine) hitMark(c, c.dmg >= 1, 6);
  },
  took(c, k, e) {
    if (c !== P) return;
    if (k == 3) {
      feed('Аптечка: здоровье ' + Math.round((1 - P.dmg) * 100), 'g');
      snd.got(3);
      pickFx(P, 3);
      stat('heal', 1);
    } else {
      // что делает способность, пишем первые два раза за вечер, и без названий клавиш; потом хватает имени
      const n = (TOLD[k] = (TOLD[k] || 0) + 1);
      feed(ARMS[k].n + (n < 3 ? ': ' + ARMS[k].t.split(', X')[0] : ''), 't');
      snd.got(k);
      pickFx(P, k);
    }
  },
  full(k) {
    if (k != 3 && !(RUN.af > U.time.value)) {
      RUN.af = U.time.value + 4;
      snd.UIS.full();
      feed('Запас полон, стреляй');
    }
  },
  civBeam(x, z, r, by) {
    SO?.poke(x, yOf(by) + 0.6, z, r * 0.6, Math.sin(by.yaw), Math.cos(by.yaw), 15, by);
    const c = PL.at(x, z, r, yOf(by));
    if (!c || c.wr || c.fT) return;
    PL.fling(c, Math.sin(by.yaw), Math.cos(by.yaw), 0.9, 1.1);
    if (by === P) {
      RUN.tram++;
      stat('tram', 1);
    }
    if (Math.random() < 0.5) c.bm = 0.3 + Math.random() * 0.5;
  },
  miss(p) {
    if (camD(p.x, p.z) < 120) {
      const C = ARMS[p.vk ?? p.k].c;
      if (p.k == 1) {
        VX.flash(p.x, p.y, p.z, 3.6, C, 0.16);
        VX.burst(p.x, p.y, p.z, 22, 14, C);
      }
    }
    if (p.k == 1) blast(p.x, p.y - 0.6, p.z, 8, 0.7);
    if (Math.hypot(p.x - P.x, p.z - P.z) < 90) {
      sparks(p.x, p.y, p.z, 0, 0, p.k == 1 ? 40 : 12, 6);
      snd.play('conc', p.k == 1 ? 0.7 : 0.3, { n: 3, d: Math.hypot(p.x - P.x, p.z - P.z) });
    }
  },
  hit(c, k, by, p) {
    const kk = p.vk ?? k;
    VX.hit(c, kk, p);
    if (camD(c.x, c.z) < 170 && k != 0) {
      bl.position.set(p.x, p.y + 1, p.z);
      bl.intensity = Math.max(bl.intensity, 60);
    }
    const nx = Math.sin(p.h),
      nz = Math.cos(p.h),
      y = yOf(c) + 0.55,
      mine = by === P,
      d = Math.hypot(c.x - P.x, c.z - P.z),
      q = k == 4 ? 3 : k == 7 ? 4 : k,
      elc = k == 2 || k == 7;
    if (k == 1) {
      snd.hitS(kk, 1, c === P ? null : c);
      if ((c.dmg || 0) < 1) blast(c.x, y - 0.55, c.z, 8, 0.7, { ch: 1, me: mine, sw: 1 });
    } else {
      snd.play('car', Math.min(1, 0.5 / (1 + d * 0.02)), { n: 4, r: 1.2 });
      snd.hitS(kk, 0.8, c === P ? null : c);
    }
    const V = vOf(c);
    dentAt(V, p.x, y, p.z, nx, nz, [0.05, 0.17, 0.03, 0.2, 0.02][q]);
    hitDir(c, nx, nz);
    if (c === P) return armMe(k, by, nx, nz, p.dm || 1, kk);
    JT.kick(c, kk, nx, nz);
    if (c.isNet) {
      if (k < 3) NET.kick(c.net, nx * 14, nz * 14, [2, 1, 3][k], kk, p.dm || 1, p.ct ? AR.key(p) : ''); // ключ снаряда: если у друга он уже погашен, удара нет
      if (mine) {
        c.mh = [U.time.value, kk];
        hitMark(c, (c.dmg || 0) + (DG[k] || 0) * (p.dm || 1) >= 1, kk);
      }
      return;
    }
    if (elc) {
      c.emp = (k == 7 ? 1.7 : 2.6) * (p.dm || 1);
      c.nosT = 0;
      c.v *= 0.62;
      c.dmg = (c.dmg || 0) + DG[k] * (c.tough || 1);
    } else {
      c.dmg = (c.dmg || 0) + DG[k] * (p.dm || 1) * (c.tough || 1);
      c.v *= [0.9, 0.7, 1, 0.55][q];
      c.hT = U.time.value + 4;
      if (kk == 13 && V.burn.value < 0.42) V.burn.value = Math.min(0.42, V.burn.value + 0.09); // луч подпалил краску
      if (k == 4) {
        c.va = Math.max(c.va, 4.2);
        c.alt = Math.max(c.alt, 0.05);
        c.push(0, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 3);
      }
    }
    if (mine) {
      RUN.hits = (RUN.hits || 0) + 1;
      stat('arm', 1);
      if (k == 4) stat('mine', 1);
      P.nos = Math.min(1, P.nos + 0.03);
    }
    if (mine) hitMark(c, c.dmg >= 1, kk);
    if (c.dmg >= 1) {
      c.vx += nx * 14;
      c.vz += nz * 14;
      wreckCar(
        c,
        k == 1 || k == 4 ? 5.8 : 4.2,
        [(Math.random() < 0.5 ? 1 : -1) * (4 + q * 1.4), (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 5],
        1,
        kk,
      );
      if (mine) killOf(c, kk);
      else if (by) HU?.kill(by, c, kk);
    } else if (mine && elc) feed(c.name + ' заглох', 't');
  },
};
// урон одного попадания, один для тебя и для соперников; дальше его уменьшает броня
var DG = { 0: 0.21, 1: 0.84, 2: 0.08, 4: 0.7, 7: 0.13, 8: 0.6 };
function killOf(c, k) {
  if (st != 'race') return void HU?.kill(P, c, k ?? null); // после финиша ни денег, ни счёта
  snd.play('kill', 0.6, { j: 0.04, t: 0.05, to: snd.uib });
  if (!calm && camD(c.x, c.z) < 120) hs = 0.05;
  HU?.kill(P, c, k ?? null);
  RUN.kill++;
  stat('kill', 1);
  stat('rkill', RUN.kill, 1);
  cash(80);
  c.rj = 1;
  P.nos = Math.min(1, P.nos + 0.2);
  if (!killCam(c, k == null ? 'Таран кузовом' : ARMS[k].n, '+80 ₽', k)) {
    slow = 0.6;
    slowK = 0.45;
  }
}
// замедленный показ: камера уходит к разбитой машине, твою в это время ведёт автопилот и её нельзя задеть
function killCam(c, by, pr, k) {
  if (
    !OPT.kc ||
    calm ||
    CUR?.train ||
    st != 'race' ||
    P.wr ||
    KC ||
    !c.wr ||
    P.alt > 7 ||
    (trk.free && P.off > 16 && !P.br) ||
    U.time.value - kcAt < 2.6
  )
    return false;
  const p = c.wr.p,
    D = Math.hypot(p[0] - P.x, p[2] - P.z);
  let g = c.s - P.s;
  if (g > trk.L / 2) g -= trk.L;
  if (g < -trk.L / 2) g += trk.L;
  // сбитый позади: камера заходит перед твоей машиной и смотрит назад; впереди: улетает за него и смотрит навстречу тебе
  const bk = g < 7 && D < 62,
    cut = D > 105;
  cam.getWorldDirection(v1);
  KC = {
    c,
    t: 0,
    L: CUR?.net ? 2 : 2.8,
    bk,
    cut,
    sd: (P.d || 0) > 0 ? -1 : 1,
    p0: cam.position.clone(),
    l0: cam.position.clone().addScaledVector(v1, 14),
    kp: null,
    l: new T.Vector3(),
    f0: cam.fov,
  };
  kcAt = U.time.value + 1;
  slow = 2.45;
  slowK = 0.36;
  cc.init = 3;
  cc.oc = 1;
  P.ghost = Math.max(P.ghost, 1.7);
  HU?.hush();
  HU?.card($('kcT'), '#2fe07f', 'Ты сбил', c.name, k, by + ', ' + pr, P, c);
  document.body.classList.add('kc');
  snd.sink(620, 1.2, 0.5, 0.8); // показ сбитого: мир глуше, взрыв и печать слышны
  snd.mz?.sink(0.55, 1.4);
  if (cut) post.first = true;
  c.wr.v[0] *= 0.62;
  c.wr.v[2] *= 0.62;
  debris(p[0], p[1] + 0.7, p[2], c.vx * 0.4, c.vz * 0.4, 30, RC[c.vi], c.wr.g);
  return true;
}
const kF = {};
function kcPose(dt) {
  const w = KC.c.wr,
    p = w.p,
    y = yOf(P),
    IN = KC.cut ? 0 : 0.46,
    OUT = 0.52,
    t = KC.t,
    tp = v1,
    tl = v2;
  let fov;
  if (KC.bk) {
    const f = frame(trk, P.s + 6.4, kF),
      on = Math.abs(P.d) < 12,
      d = clamp((P.d || 0) + KC.sd * 2.1, -9.5, 9.5);
    if (on) tp.set(f.x + f.tz * d, 0, f.z - f.tx * d);
    else
      tp.set(P.x + Math.sin(P.yaw) * 6.4 + Math.cos(P.yaw) * KC.sd * 2.1, 0, P.z + Math.cos(P.yaw) * 6.4 - Math.sin(P.yaw) * KC.sd * 2.1);
    tp.y = y + 1.25;
    const D = Math.hypot(p[0] - P.x, p[2] - P.z);
    tl.set(lerp(P.x, p[0], 0.72), lerp(y + 0.8, Math.max(w.g + 0.6, p[1]), 0.6), lerp(P.z, p[2], 0.72));
    fov = clamp(Math.min(58 - D * 0.62, 115 * Math.atan(4.6 / Math.max(D, 6))), 17, 52);
    cc.p.set(P.x, y + 0.9, P.z);
  } else {
    const s = KC.c.s,
      d0 = KC.c.d || 0,
      on = Math.abs(d0) < 11,
      v = Math.atan2(w.v[0], w.v[2]);
    if (on) {
      const f = frame(trk, s + 11.5, kF),
        d = clamp(d0 * 0.6 - Math.sign(d0 || 1) * 3.6, -8.5, 8.5);
      tp.set(f.x + f.tz * d, 0, f.z - f.tx * d);
    } else tp.set(p[0] + Math.sin(v) * 8.8, 0, p[2] + Math.cos(v) * 8.8);
    tp.y = w.g + 1.5;
    if (!KC.kp) KC.kp = tp.clone();
    KC.kp.lerp(tp, Math.min(1, dt * 7));
    {
      const dx = KC.kp.x - p[0],
        dz = KC.kp.z - p[2],
        q = Math.hypot(dx, dz) || 1;
      if (q < 10.5) {
        KC.kp.x = p[0] + (dx / q) * 10.5;
        KC.kp.z = p[2] + (dz / q) * 10.5;
      }
    }
    tp.copy(KC.kp);
    // машина целиком: смотрим почти в её середину, угол берём по расстоянию, чтобы влез и вставший дыбом кузов, и полосы сверху и снизу
    KC.ly = KC.ly == null ? p[1] : KC.ly + (p[1] - KC.ly) * Math.min(1, dt * 20);
    tl.set(p[0], Math.max(w.g + 0.8, lerp(w.g + 0.4, KC.ly, 0.86)), p[2]);
    fov = clamp(2 * Math.atan((3.5 + 0.35 * Math.max(0, p[1] - w.g - 1)) / Math.max(8, tp.distanceTo(tl)) / 0.8) * 57.3, 30, 60);
    cc.p.copy(tl);
  }
  const q = sstep(0, 1, t / Math.max(IN, 0.01)),
    ot = t - (KC.L - OUT);
  let ex = tp,
    lk = tl;
  if (IN && q < 1) {
    if (KC.bk) {
      const a0 = Math.atan2(KC.p0.x - P.x, KC.p0.z - P.z),
        a1 = Math.atan2(tp.x - P.x, tp.z - P.z);
      if (KC.r0 == null) {
        KC.r0 = Math.hypot(KC.p0.x - P.x, KC.p0.z - P.z);
        KC.a0 = a0 - P.yaw;
        KC.h0 = KC.p0.y - y;
      }
      let e = a1 - (P.yaw + KC.a0);
      e = Math.atan2(Math.sin(e), Math.cos(e));
      const a = P.yaw + KC.a0 + e * q,
        R = lerp(KC.r0, Math.hypot(tp.x - P.x, tp.z - P.z), q);
      tp.set(P.x + Math.sin(a) * R, y + lerp(KC.h0, 1.25, q), P.z + Math.cos(a) * R);
    } else {
      tp.lerpVectors(KC.p0, tp.clone(), q);
      tp.y += Math.sin(q * Math.PI) * 2.4;
    }
    tl.lerpVectors(KC.l0, tl.clone(), sstep(0, 0.75, q));
    fov = lerp(KC.f0, fov, q);
  }
  if (ot > 0 && camI == 0) {
    if (!KC.o) {
      KC.o = {
        a: Math.atan2(cam.position.x - P.x, cam.position.z - P.z),
        r: Math.hypot(cam.position.x - P.x, cam.position.z - P.z),
        h: cam.position.y - y,
        l: KC.l.clone().sub(v3.set(P.x, y, P.z)),
        f: cam.fov,
      };
    }
    const o = KC.o,
      e = sstep(0, 1, ot / OUT);
    let da = P.yaw + Math.PI - o.a;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    const a = o.a + da * e,
      R = lerp(o.r, 5.55 + (pv.g.L[0] - pv.g.L[1] - 4.5) * 0.55 + sp0() * 0.006, e);
    tp.set(P.x + Math.sin(a) * R, y + lerp(o.h, 1.72 + (pv.g.H - 1.1) * 0.62, e), P.z + Math.cos(a) * R);
    const e2 = sstep(0, 0.55, e);
    tl.set(
      P.x + lerp(o.l.x, Math.sin(P.yaw) * 9, e2),
      y + lerp(o.l.y, 0.86 + (pv.g.H - 1.1) * 0.5, e2),
      P.z + lerp(o.l.z, Math.cos(P.yaw) * 9, e2),
    );
    fov = lerp(o.f, 54 + (OPT.cf || 0) + sp0() * 0.13, e);
    cc.p.set(P.x, y + 0.9, P.z);
  }
  cam.position.copy(ex);
  cam.position.y = Math.max(cam.position.y, W.hAt(ex.x, ex.z) + 0.5);
  camIn(cam.position);
  KC.l.copy(lk);
  cam.lookAt(lk);
  return fov;
}
// фонтаны искр и бумажек на финишной черте
function confetti() {
  const y = yOf(P);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const f = frame(trk, P.s + 4 + i * 9, {}),
        d = s * 8.5,
        x = f.x + f.tz * d,
        z = f.z - f.tx * d;
      sparks(x, y + 0.3, z, 0, 0, 60, 15);
    }
  for (const c of [0xff3a24, 0xffd23a, 0x2a9bff, 0x3fe07a])
    debris(P.x + Math.sin(P.yaw) * 9, y + 5, P.z + Math.cos(P.yaw) * 9, P.vx * 0.5, P.vz * 0.5, 16, c, y);
}
function kcEnd(s) {
  if (!KC) return;
  KC = null;
  slow = Math.min(slow, 0.12);
  if (s && camI == 0) {
    cc.init = 1;
    cc.yaw = P.yaw;
    cc.ax = 0;
    cc.rz = 0;
    cc.fov = cam.fov;
    P.ghost = Math.min(P.ghost, Math.max(0.5, P.fan || 0));
  } else {
    cc.init = 0;
    post.first = true;
  }
  document.body.classList.remove('kc');
}
// удар по своей машине качает камеру в ту же сторону
function camHit(nx, nz, k) {
  if (calm || camI) return;
  const l = nx * Math.cos(P.yaw) - nz * Math.sin(P.yaw);
  cc.rz = clamp((cc.rz || 0) - (Math.abs(l) > 0.2 ? Math.sign(l) : Math.random() < 0.5 ? 1 : -1) * 0.075 * k, -0.11, 0.11);
}
function armMe(k, by, nx, nz, dm = 1, kk = k) {
  if (P.wr || P.ghost > 0 || st != 'race') return;
  if (P.sh > 0) return AR.blockd(P, k, P.x - nx * 2, yOf(P) + 0.7, P.z - nz * 2);
  P.mh = [U.time.value, by, kk];
  const nm = by?.name || 'Соперник',
    t = P.tough || 1,
    hv = k == 1 || k == 4; // таран и мина бьют тяжело, пуля и луч легко: по тряске сразу понятно, чем попали
  shake = Math.min(1.35, Math.max(shake, hv ? 1.3 : k == 2 || k == 7 ? 0.8 : 0.35) + (hv ? 0 : 0.12));
  if (hv && !calm) cc.fk = Math.max(cc.fk || 0, 4.5);
  JT.kick(P, kk, nx, nz);
  camHit(nx, nz, hv || kk == 14 ? 1 : 0.4);
  if (kk == 13 && pv.burn.value < 0.4) pv.burn.value = Math.min(0.4, pv.burn.value + 0.06); // луч подпалил краску
  rumble(hv ? 1 : 0.5, hv ? 0.9 : 0.45, hv ? 300 : 130);
  if (k == 2 || k == 7) {
    P.emp = (k == 7 ? 1.5 : 2.1) * dm;
    P.dmg = Math.min(1, P.dmg + DG[k] * t);
    P.nosOn = false;
    if (P.dmg >= 1) return crashMe(nx * 3, nz * 3, 1, nm, kk);
    HU?.hit(k == 7 ? null : by, kk, k == 7 ? 0.6 : 0.5, nm);
    msg('Мотор заглох', nm + ', ' + ARMS[kk].n.toLowerCase(), 1.6);
  } else {
    P.dmg = Math.min(1, P.dmg + DG[k] * dm * t);
    P.vx += nx * (k == 1 ? 9 : 2);
    P.vz += nz * (k == 1 ? 9 : 2);
    if (k == 4) {
      P.vx *= 0.72;
      P.vz *= 0.72;
    }
    if (k == 1 || k == 4) {
      P.r += (Math.random() < 0.5 ? 1 : -1) * 2.6;
      P.va = Math.max(P.va, 3.4);
      P.alt = Math.max(P.alt, 0.05);
    }
    if (P.dmg >= 1) return crashMe(nx * 5, nz * 5, k == 1 || k == 4, nm, kk);
    HU?.hit(k == 4 ? null : by, kk, k == 1 ? 1 : k == 4 ? 0.85 : kk == 13 ? 0.4 : 0.28, nm);
  }
}
let khN = store.get('kh', 0);
if (khN > 7) document.body.classList.add('nk');
function fireArm(alt = 0) {
  if (st != 'race' || P.wr || !AR?.on || KC || halt()) return;
  if (!P.arm?.length) {
    feed('Пусто. Собирай значки на дороге');
    snd.UIS.empty();
    return;
  }
  khN = Math.min(9, khN + 1);
  if (khN == 8) {
    store.set('kh', 9);
    document.body.classList.add('nk');
  }
  AR.fire(P, alt ? 1 : 0);
}
// E всегда стреляет вперёд, X (LB) всегда назад: зажал и смотришь назад с прицелом, отпустил и выстрелил. Так у всех способностей

// двойное нитро: хлопок и кольца, а с полным баком ещё и волна, которая раскидывает машины рядом
function doubleNos(f) {
  const y = yOf(P);
  snd.play('non2', 0.9, { j: 0.04 });
  rumble(1, 0.8, 300);
  shake = Math.min(1.2, shake + (f > 1 ? 0.9 : 0.5));
  VX.nova(P, f > 1);
  if (f < 2) {
    feed('Двойное нитро', 't');
    return;
  }
  msg('Ударная волна', 'полный бак, двойное нитро', 1.1);
  blast(P.x, y, P.z, 13, 0.85, { ch: 1, me: 1, sw: 1 });
  if (CUR?.net) return;
  for (const c of riv) {
    if (c.wr || c.out || c.hid || c.ghost > 0 || c.sh > 0) continue;
    const dx = c.x - P.x,
      dz = c.z - P.z,
      D = Math.hypot(dx, dz) || 1;
    if (D < 11) ARH.wave(c, P, dx / D, dz / D, 0.55);
  }
}
// ---------- изюминка машины: perk.js решает, что и когда, здесь только руки: оружие, звук и картинка
const perkGo = () => {
  if (st != 'race' || P.wr || !PKS || KC || halt()) return;
  if (!PKS.go(P)) snd.UIS.empty();
};
// погоня: что police.js берёт у игры
const POH = {
  get P() {
    return P;
  },
  get riv() {
    return riv;
  },
  get AR() {
    return AR;
  },
  get PL() {
    return PL;
  },
  get trk() {
    return trk;
  },
  city: CITY,
  lvl: () => CF('lvl'),
  soft: () => (CUR && !CUR.net ? (CF('lvl') > 2 ? 2 : 1) : 0), // ступень карьеры без звезды не пускает дальше: огонь и удары реже и слабее, на Легендах заметнее всего
  feed: (t, c) => feed(t, c),
  // наехал на цепь: колёса пробиты, машину тянет и носит
  pierce(b, dmg, t) {
    const y = yOf(P);
    sparks(P.x, y + 0.1, P.z, P.vx * 0.6, P.vz * 0.6, 60, 9);
    snd.car(14, null);
    shake = Math.min(1, shake + 0.6);
    rumble(0.9, 0.7, 260);
    if (P.sh > 0) {
      P.shH = 1;
      return feed('Щит спас колёса', 'g');
    }
    P.flat = t;
    P.vx *= 0.84;
    P.vz *= 0.84;
    P.r += (Math.random() < 0.5 ? -1 : 1) * 0.5;
    P.dmg = Math.min(1, P.dmg + dmg * (P.tough || 1));
    HU?.hit(null, null, 0.6, 'Шипы');
    msg('Шипы!', 'Колёса пробиты', 1.4);
    if (P.dmg >= 1) crashMe(0, 0, 1, 'Шипы');
  },
  missed(over) {
    P.nos = Math.min(1, P.nos + 0.12);
    feed(over ? 'Перелетел шипы, нитро +12%' : 'Объехал шипы, нитро +12%', 'g');
  },
};
const PKH = {
  cars: () => [P, ...riv],
  idOf: c => (c === P ? CARS[OPT.car].id : c.isNet ? null : CARS[RV[c.vi]?.[0]]?.id),
  lvl: () => CF('lvl') | 0,
  steer: () => I.st,
  spin: c => spin360(c),
  armed: () => !!AR?.on,
  gap: (a, b) => AR.gapTo(a, b),
  // щит и призрак короче обычных. Другу уходит то же самое с длительностью
  shield(c, t) {
    c.sh = Math.max(c.sh || 0, t);
    c.shT = c.shH = 0;
    if (c === P && CUR?.net) NET.arm(5, 1 + t, null);
  },
  ghost(c, t) {
    c.fan = Math.max(c.fan || 0, t);
    c.ghost = Math.max(c.ghost || 0, t);
    if (c === P && CUR?.net) NET.arm(9, 1 + t, null);
  },
  cast(c, k, b) {
    const me = c === P;
    let z = null;
    const ct = AR.cast(c, () => {
      if (k < 3) AR.volley(c, k, me ? AR.tgt(c, k, b) : AR.pick(c, k, b, 420, 0.6, CF('lvl') | 0), b);
      else if (k == 7) z = AR.storm(c, b);
      else AR.use(c, k, b, null);
    });
    if (Math.hypot(c.x - P.x, c.z - P.z) < 170) snd.arm(k, 0.8, me ? null : c, b);
    castFx(c, k, b);
    if (me) AR.say(ct, k, b, z);
  },
  // обманка (348 TB): всё, что летит в машину, теряет её из виду, но само остаётся в воздухе. Пожиратель (R32), eat: летящие снаряды съедены,
  // каждый один раз; те, что ещё в стволе, только теряют цель
  jam(c, eat) {
    let n = 0;
    const K = [];
    for (const p of [...AR.shots, ...AR.q]) {
      if (p.tg !== c || p.dead) continue;
      const fly = p.x != null;
      if (fly || !eat) n++;
      if (fly) {
        K.push(AR.key(p));
        VX.pop(p.x, p.y, p.z, p.vk ?? p.k, 1.1);
      }
      AR.drop1(p, eat && fly ? 2 : 1);
    }
    if (c === P && CUR?.net && K.some(k => k)) NET.lose(eat ? 2 : 1, K.filter(k => k));
    return n;
  },
  // дымовая завеса: друзья в комнате тоже теряют тебя из прицела
  veil(c, t) {
    if (c === P && CUR?.net) NET.lose(3, [t]);
  },
  threat: c => AR.shots.some(p => p.tg === c && Math.hypot(p.x - c.x, p.z - c.z) < 36),
  side: c => [P, ...riv].some(o => o !== c && !o.wr && !o.out && Math.hypot(o.x - c.x, o.z - c.z) < 4.6),
  near(c, k, b) {
    const ok = o => o !== c && !o.wr && !o.out && !o.hid && !(o.ghost > 0) && !(o.smk > 0),
      g = o => AR.gapTo(c, o) * (b ? -1 : 1);
    if (k == 6) return [P, ...riv].find(o => ok(o) && Math.hypot(o.x - c.x, o.z - c.z) < 14 && (!b || g(o) > 0));
    if (k == 7) return [P, ...riv].find(o => ok(o) && o.dist > c.dist + 25);
    if (k == 10 || k == 14) return [P, ...riv].find(o => ok(o) && g(o) > 8 && g(o) < 55 && Math.abs((o.d || 0) - (c.d || 0)) < 5);
    return AR.pick(c, k, b, { 2: 420, 13: 70, 15: 210 }[k] || 100, k == 13 ? 0.17 : 0.55, CF('lvl') | 0);
  },
  straight(c) {
    const i = Math.floor(c.s / trk.ds);
    if (!(c.v > 9)) return false;
    for (let q = 0; q < c.v * 1.6; q += 8) if (Math.abs(trk.lk[(i + Math.round(q / trk.ds)) % trk.N]) > 0.0035) return false;
    return true;
  },
  full(c) {
    HU?.perk('full');
    snd.UIS.slotin();
  },
  fx(c, p, C, kind) {
    const D = Math.hypot(c.x - P.x, c.z - P.z),
      me = c === P,
      y = yOf(c);
    if (D > 170) return;
    if (!p.arm) {
      VX.hoop(c.x, y + 0.7, c.z, c.yaw, 1.1, 2.6, C, 0.34, 0.05, { vx: c.vx, vz: c.vz });
      VX.ring(c.x, y, c.z, p.hop ? 9 : 6, C.map(v => v * 0.45), 0.4, { vx: c.vx * 0.5, vz: c.vz * 0.5 });
      VX.sp(c.x, y + 0.25, c.z, c.vx * 0.6, c.vz * 0.6, 18, 8, C, y + 0.02, 0.5, 0.4);
    }
    if (p.hop) VX.dust(c.x, y + 0.1, c.z, 9, 6, 0.8, 0.8);
    const at = me ? null : { x: c.x, z: c.z };
    if (p.dash && !p.dash[2]) snd.play('non2', me ? 0.8 : 0.4, at || {});
    if (p.hop) snd.play('non2', me ? 0.65 : 0.35, { r: 1.3, ...(at || {}) });
    if (p.sh && D < 90) snd.arm(5, 0.7, me ? null : c, 0);
    if (p.gh && D < 90) snd.arm(9, 0.7, me ? null : c, 0);
    if (p.side) snd.play('f_chirp0', 0.7, at || {});
    if (!me) return;
    snd.UIS.whoosh(0.7);
    rumble(0.6, 0.5, 200);
    feed(p.n, 't');
    HU?.perk('go');
    stat('perk', 1);
    if (TUT?.on) TG.perk = 1;
  },
  kick(c, a) {
    if (c === P && !calm) {
      shake = Math.min(1, shake + Math.min(0.5, a * 0.018));
      camUpdate.kick = 1;
    }
    if (c.pk?.dash?.[2]) snd.play('non2', c === P ? 0.95 : 0.4, c === P ? {} : { x: c.x, z: c.z });
  },
  flame(c, dt) {
    const v = VX.hk.vOf(c);
    if (v) v.fire = Math.max(v.fire || 0, 1.3);
  },
  hover(c, dt) {
    if (Math.hypot(c.x - P.x, c.z - P.z) > 90 || Math.random() > dt * 45) return;
    const y = yOf(c);
    VX.embers(c.x + (Math.random() - 0.5) * 1.6, y + 0.1, c.z + (Math.random() - 0.5) * 3, 2, 2.5, [0.6, 0.9, 2.6], c.vx * 0.8, c.vz * 0.8);
  },
  smoke(c, dt) {
    if (Math.hypot(c.x - P.x, c.z - P.z) > 150) return;
    c.smQ = (c.smQ || 0) + dt * 40;
    const sx = Math.sin(c.yaw),
      sz = Math.cos(c.yaw),
      y = yOf(c);
    for (; c.smQ > 1; c.smQ--) {
      const s = (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.9);
      puff(c.x - sx * 2.2 + sz * s, y + 0.35, c.z - sz * 2.2 - sx * s, c.vx * 0.25 + sz * s * 2, c.vz * 0.25 - sx * s * 2, 1.15, c === P ? 0.34 : 0.5, [0.55, 0.52, 0.6], 1.7);
    }
  },
};
function dropArm(j = 0) {
  if (st != 'race' || P.wr || !AR?.on) return;
  const k = AR.drop(P, j);
  if (k < 0) {
    feed('Выбрасывать нечего');
    return;
  }
  snd.UIS.drop();
  feed('Слот свободен');
  TG.drop = 1;
  const y = yOf(P) + 0.8,
    sy = Math.sin(P.yaw),
    cy = Math.cos(P.yaw);
  sparks3(P.x - sy * 2.4, y, P.z - cy * 2.4, P.vx * 0.5, P.vz * 0.5, 16, 4, ARMS[k].c);
  HU?.drop(j, k);
}
function swapArm() {
  if (P.arm?.length > 1) {
    P.arm.push(P.arm.shift());
  }
}
function step(dt) {
  if (CUR?.net && st == 'race') P.nt = (P.nt || 0) + dt;
  U.time.value += dt;
  if (st == 'menu') {
    SC?.menu(dt);
    if (SC?.on == 'go') {
      effects(dt);
      VX.update(dt, null);
    } else if (pv.fire > 0.01 || FXL.act.length) VX.update(dt, null);
    return;
  }
  if (st == 'grid') {
    if (!SC.hold()) cd += dt; // пока камера летит вдоль решётки, отсчёт ждёт
    if (CUR?.net) {
      cd = 7 + NET.since();
      if (cd < 0.9) cd = 0.9;
    }
    const n = clamp(Math.floor((cd - 3) / 0.75) + 1, 0, 5);
    if (n > lamps) {
      while (lamps < n) W.lights[lamps++].color.setRGB(9, 0.18, 0.08);
      SC.lamp(n);
      snd.UIS.lamp(n);
    }
    if (cd > 7.0) {
      W.lights.forEach(m => m.color.setHex(0x160202));
      st = 'race';
      snd.UIS.start();
      const q = RUN.gs;
      SC.go(q != null && q >= 5.95 && !P.auto);
      if (q != null && q >= 5.95 && !P.auto) {
        P.mt = 1.5;
        P.mk = 10;
        P.mz = 0;
        msg('Идеальный старт!', 'газ нажат вовремя', 1.4);
        stat('start', 1);
        rumble(0.6, 0.6, 260);
      } else msg('Поехали!', q != null ? 'Рано: жми газ, когда горят все лампы' : '', 1.4);
    }
  }
  const go = st != 'grid';
  if (CUR?.train && st == 'race' && TUT) {
    if (!TUT.on) {
      TUT.begin();
      document.body.classList.add('tr_');
    }
    TUT.step(dt);
  }
  if (go) tRace += dt;
  if (KC) {
    pilot(P, I, 1.05, dodge());
    I.br *= 0.4;
    I.nos = 0;
    if (P.br) {
      const q = P.br,
        b = q.b,
        g = b.pts[clamp(Math.round((q.u + 9 + P.speed * 0.42) / b.st), 0, b.n)];
      let e = Math.atan2(g[0] - P.x, g[1] - P.z) - P.yaw;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      I.st = clamp(e * 2.6 - P.r * 0.12, -1, 1);
      I.th = 0.8;
      I.br = 0;
    }
  } else if (st == 'finish' || window.__auto) {
    // после черты едем к середине своей половины и там встаём
    pilot(P, I, window.__auto || 0.8, SC?.on == 'fin' ? clamp(P.d, -3.4, 3.4) - trk.line[Math.floor(((P.s + P.speed * 0.8) % trk.L) / trk.ds) % trk.N] : dodge());
    I.nos = window.__nos || 0;
    if (st == 'finish') SC.drive(I);
  } else input();
  if (st == 'grid') SC.warm(dt, cd, I.th);
  I.hold = !go;
  if (go) unstick(dt);
  // остаток шага, показанный вперёд в прошлом кадре, снимаем
  if (P.ex_) {
    P.x -= P.ex_[0];
    P.z -= P.ex_[1];
    P.yaw -= P.ex_[2];
    P.alt = Math.max(0, P.alt - P.ex_[3]);
    P.ex_ = null;
  }
  acc += dt;
  let k = 0;
  if (P.wr) {
    P.stepWreck(dt);
    acc = 0;
    // докатился до черты кубарем: на итогах машина уже целая
    if (P.wrT > 3.1 && (st == 'race' || (st == 'finish' && P.fin != null))) respawn();
  } else {
    // шаг всегда 1/240 с: на 30 и на 144 кадрах машина едет одинаково (check: tools/phys/hz.mjs).
    // Остаток короче шага показываем вперёд по ходу, иначе мир мелко дрожит относительно машины
    const n = clamp(Math.floor(acc / H + 0.02), 0, 26);
    for (; k < n; k++) P.step(H, I);
    acc = clamp(acc - n * H, -H, H);
    P.ex_ = [P.vx * acc, P.vz * acc, P.r * acc, P.air > 0.03 ? P.va * acc : 0];
    P.x += P.ex_[0];
    P.z += P.ex_[1];
    P.yaw += P.ex_[2];
    P.alt = Math.max(0, P.alt + P.ex_[3]);
  }
  if (P.ghost > 0) P.ghost -= dt;
  for (const c of riv) {
    if (c.out) {
      if (c.wr && c.wrT < 3.8) c.stepWreck(dt);
      else {
        c.wr = null;
        c.ghost = 9;
        c.hid = 1;
        views[c.vi + 1].root.visible = false;
      }
      continue;
    }
    const was = c.dist;
    c.step(
      dt,
      go ? tRace : 0,
      [P, ...riv, ...PL.cars].filter(q => (!q.wr || q.tr) && !q.out), // сбитые машины города лежат на дороге: их объезжают
      tRace,
    );
    if (c.wreckNow) {
      const b = c.wreckNow == 2;
      c.wreckNow = 0;
      // кто сбил друга, говорит он сам (kb: чья машина и чем, 0 сам врезался)
      const kb = c.net?.kb,
        by = Array.isArray(kb) ? (kb[0] === NET?.me()?.peer ? P : riv.find(q => q.net?.p === kb[0])) : null,
        k = kb ? (kb[1] >= 0 ? kb[1] : null) : (c.mh?.[1] ?? null);
      wreckCar(c, 3 + Math.random(), [3 * (Math.random() < 0.5 ? 1 : -1), 1, 2], b, k ?? undefined);
      if (!c.fin && (kb === undefined ? c.mh && U.time.value - c.mh[0] < 4 : by === P)) killOf(c, k);
      else if (by && by !== P) HU?.kill(by, c, k);
      c.mh = null;
    }
    c.did = null;
    c.land = 0;
    if (c.fixed) {
      c.fixed = false;
      vOf(c).repair();
      appear(c);
    }
    if (!c.isNet && LAPS() && c.fin == null && c.dist >= LAPS() * trk.L) c.fin = tRace - dt * clamp((c.dist - LAPS() * trk.L) / Math.max(c.dist - was, 0.01), 0, 1);
  }
  // все соперники уже на финише: ждём игрока 40 секунд и подводим итог, вечно стоять на трассе нельзя
  if (st == 'race' && LAPS() && !CUR?.net && P.fin == null && !P.wr) {
    const L = riv.filter(c => !c.out && !c.hid);
    if (L.length && L.every(c => c.fin != null)) {
      const was = RUN.late ?? 40;
      RUN.late = was - dt;
      if (was == 40) msg('Все на финише', 'Осталось 40 секунд', 2.6);
      else if (Math.ceil(was) != Math.ceil(RUN.late) && RUN.late < 10 && RUN.late > 0) msg(String(Math.ceil(RUN.late)), 'до конца заезда', 0.9);
      if (RUN.late <= 0) {
        P.fin = tRace;
        P.dnf = 1; // не доехал: место последнее, а время в рекорды не идёт
        endRace();
        return;
      }
    }
  }
  const ev = [];
  collide(P, riv, ev);
  for (const e of ev) e.rr ? clash(e) : impact(e);
  if (P.hit > 1.5 && !P.wr) {
    const h = P.hit,
      y = yOf(P),
      t = P.tough || 1;
    const soft = SF.hit(P, h) == 'hedge';
    bang(h, null, SF.kind);
    if (h > (soft ? 9 : 3.5)) {
      dentAt(pv, P.hx, y + 0.5, P.hz, P.hnx, P.hnz, clamp((h - 2) * 0.013, 0.015, 0.2) * t);
      if (h > 6) debris(P.hx, y + 0.5, P.hz, P.vx, P.vz, Math.min(12, h | 0), myCol(), y);
    }
    if (h > 17) {
      const l = loc3(pv, P.hx, y + 0.5, P.hz);
      dropBumper(pv, P, l.z > 0);
    }
    if (st == 'race' && hurt(h, 0.022)) crashMe(P.hnx * 3, P.hnz * 3, h > 30);
  }
  P.hit = 0;
  for (const c of [P, ...riv]) {
    if (c.popq) {
      c.pop = Math.max(c.pop || 0, c.popq); // запоздалые хлопки после нитро
      c.popq = 0;
    }
    if (c.pop > 0) {
      const d = Math.hypot(c.x - cam.position.x, c.z - cam.position.z);
      if (d < 70 && (c === P || c.pop > 0.9)) snd.pop(c.pop * (c === P ? 0.8 : 0.6), c === P ? 0 : d);
      if (d < 60 && !c.wr && !c.hid) VX.bang(c, c.pop);
    }
  }
  if (P.land > 0) {
    const a = P.airT || 0;
    if (!P.wr) {
      snd.land(P.land, P.surf[1] > 1, a);
      shake = Math.min(1, shake + clamp(P.land * 0.085 + a * 0.05, 0.06, 0.95));
      if (P.land > 3) rumble(P.land * 0.09, P.land * 0.05, 90 + P.land * 14);
      SF.land(P, P.land, a);
      if (a > 0.45 && st == 'race') onLand(a, P.did);
    }
    P.did = null;
    P.land = 0;
  }
  if (P.shifted) {
    snd.shift(P.shifted);
    P.shifted = 0;
  }
  if (go && st == 'race' && !P.wr) {
    RUN.ht = (RUN.ht || 0) + dt; // само здоровье не растёт ни у кого: чинит только аптечка на дороге
  }
  if (go && st == 'race') modeStep(dt);
  if (go && st == 'race') legends(dt);
  if (go && st == 'race') {
    const on = P.dist >= (P.lapN - 1) * trk.L;
    if (on || P.lapN > 1) {
      lapT += dt;
    }
    const q = Math.floor((P.dist - (P.lapN - 1) * trk.L) / 20);
    if (q >= 0 && curG[q] == null) curG[q] = lapT;
    if (!trk.free && Math.abs(P.d) > 7.6 && !(trk.fk && onFork(trk, P.f.i, P.d))) valid = false;
    if (trk.free && !P.wr) {
      RUN.lo = P.off > 95 && P.alt < 1 ? (RUN.lo || 0) + dt : 0;
      if (RUN.lo > 3) {
        RUN.lo = 0;
        msg('Стрелка ведёт к отметке', '', 1.6);
      }
      if (P.cpn !== RUN.cpn && P.cpn != null) {
        if (RUN.cpn != null && !P.auto) {
          snd.UIS.gate();
          stat('cp', 1);
        }
        RUN.cpn = P.cpn;
      }
      const rf = P.alt > 4 && P.air < 0.05;
      if (rf) {
        RUN.rf = (RUN.rf || 0) + sp0() * dt;
      } else if (RUN.rf > 0 && P.alt < 1) {
        if (RUN.rf > 50) {
          trick('По крышам ' + Math.round(RUN.rf) + ' м', RUN.rf * 4);
          stat('roof', RUN.rf);
          stat('roofn', 1);
          cash(40);
        }
        RUN.rf = 0;
      }
    }
    if (P.dist >= P.lapN * trk.L) {
      const t = lapT - (P.dist - P.lapN * trk.L) / Math.max(P.speed, 5);
      lapsT.push(t);
      const pb = valid && (!bestS || t < bestS);
      if (!bestR || t < bestR) bestR = t;
      if (pb) {
        bestS = t;
        bestG = curG;
        if (!CUR?.net) DRV.rec('lap', t);
        store.set(KB, t);
        store.set(
          KG,
          curG.map(v => +(v || 0).toFixed(2)),
        );
      }
      if (!RUN.crashLap) stat('clean', 1);
      RUN.crashLap = 0;
      lapT -= t;
      curG = [];
      P.lapN++;
      if (LAPS() && P.lapN > LAPS()) {
        P.fin = (CUR?.net ? NET.since() : tRace) - Math.min(dt, (P.dist - LAPS() * trk.L) / Math.max(P.speed, 5)); // до доли кадра, как у соперников
        if (CUR?.net) P.fin = +P.fin.toFixed(3); // друзьям уходит это же число, иначе при финише миллиметр в миллиметр места у всех разные
        endRace();
      } else
        msg(P.lapN == LAPS() ? 'Последний круг' : pb ? 'Личный рекорд' : 'Круг ' + P.lapN, fmt(t) + (pb ? (P.lapN == LAPS() ? ', личный рекорд' : '') : valid ? '' : ', вне трассы, не в счёт'), 2.6);
      valid = true;
    }
    if (
      P.fwd < -0.35 &&
      P.speed > 4 &&
      !P.wr &&
      (!trk.free || (P.off < 11 && P.alt < 1 && !/stunt|free|smash|hunt/.test(M.id) && (RUN.bk = (RUN.bk || 0) + dt) > 1.6))
    )
      msg('Разворачивайся', '', 0.4);
    else if (!(P.fwd < -0.35)) RUN.bk = 0;
  }
  if (go || PL.max || PL.flow) {
    PL.update(dt, P, riv, cam, st == 'race' || st == 'finish');
    for (const e of PL.ev) street(e);
    if (PL.flow?.out.length) {
      if (CUR?.net) NET.toss(PL.flow.out);
      PL.flow.out.length = 0;
    }
  }
  if (SO) {
    SO.rivals(dt, riv);
    SO.junk(P.wr ? [P, ...riv, ...PL.cars] : riv.some(c => c.wr) || PL.cars.length ? [...riv, ...PL.cars] : []);
    for (let i = 0; i < SO.ev.length; i++) CSH.on(SO.ev[i]);
    SO.ev.length = 0;
    CSH.update(dt);
    SO.update(dt, P);
    if (CUR?.net && SO.out.length) NET.broke(SO.out);
    SO.out.length = 0;
  }
  AR.update(dt, P, st == 'race');
  turnCue();
  beacon();
  if (P.nxF) {
    const f = P.nxF;
    P.nxF = 0;
    nReq = 0;
    doubleNos(f);
  }
  nitroFx(dt);
  airStep(dt);
  spinStep(dt);
  PKS?.step(dt, st == 'race');
  PO?.draw(U.time.value);
  // обод скребёт по дороге
  if (P.flat > 0 && P.speed > 7 && P.air < 0.05 && !P.wr) {
    const s = Math.random() < 0.5 ? 1 : -1,
      l = Math.random() < 0.5 ? 1.3 : -1.35;
    sparks(P.x + Math.cos(P.yaw) * s * 0.85 + Math.sin(P.yaw) * l, yOf(P) + 0.06, P.z - Math.sin(P.yaw) * s * 0.85 + Math.cos(P.yaw) * l, P.vx * 0.35, P.vz * 0.35, 3, 3.5);
  }
  effects(dt);
  vfxStep(dt);
}
function hitMark(c, kill, k) {
  HU?.mark(c, kill, k);
  kill ? snd.UIS.killok() : snd.UIS.hitok();
}
const dm3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
// Предупреждение «в тебя летит»: корма наливается красным с той стороны, откуда беда. Сам снаряд не показываем.
// Чем он ближе, тем краснее и тем чаще моргает. Список угроз собирает hud.js (incoming)
let ftD = 0.016,
  thP = 0,
  thR = 0;
function threat(y) {
  if (st != 'race' || P.wr || KC) return;
  let b = null;
  for (const m of HU?.wt || []) if (m.w != null && m.o > 0 && (!b || (m.n || 0) > (b.n || 0))) b = m;
  if (!b) {
    thP = 0;
    return;
  }
  const n = b.n || 0;
  thP += ftD * (9 + 34 * n * n); // от полутора до семи раз в секунду
  const k = (calm ? 0.8 : 0.42 + 0.58 * (0.5 + 0.5 * Math.cos(thP))) * b.o * (0.3 + 1.5 * n * n + 0.5 * n),
    L = Math.abs(pv.g.L[1]) || 2.2,
    C = [3.4, 0.1 + 0.16 * (1 - n), 0.07],
    sy = Math.sin(P.yaw),
    cy = Math.cos(P.yaw),
    s = Math.cos(b.w - P.yaw) > 0.35 ? 1 : -1, // летит спереди: светится нос, иначе корма
    d = Math.sin(b.w - P.yaw) * 1.1,
    X = P.x + sy * s * (L - 0.1) + cy * d,
    Z = P.z + cy * s * (L - 0.1) - sy * d;
  FXL.wave(P.x, y + 0.06, P.z, 0.3, 4, 0.2 + 0.12 * n, dm3(C, k * 0.9), 0, b.w + Math.PI, -2.2);
  // дуги бегут по дороге к машине с той стороны, откуда летит
  thR = (thR + ftD * (0.9 + 2.2 * n)) % 1;
  if (!calm)
    for (let i = 0; i < 3; i++) {
      const q = (thR + i / 3) % 1;
      FXL.wave(P.x, y + 0.06, P.z, 0.7 + 6.5 * (1 - q), 9, 0.1 + 0.1 * q, dm3(C, b.o * (0.6 + 0.9 * n) * Math.sin(q * 3.1416) ** 0.7), 0, b.w + Math.PI, -1.5);
    }
  FXL.glow(X, y + 0.55, Z, 2.8 + 1.4 * n, dm3(C, k * 0.95));
}
// вспышки каждого кадра: свет под снарядами, полосы скорости, искры днища и заноса
function vfxStep(dt) {
  ftD = dt;
  const y = yOf(P),
    sp = sp0(),
    sy = Math.sin(P.yaw),
    cy = Math.cos(P.yaw),
    go = st == 'race' && !P.wr;
  VX.update(dt, AR);
  threat(y);
  // плитка у бампера красит собой асфальт под кормой
  if (AR?.on && go && !KC && camI == 0 && !lookB() && P.arm?.length) {
    const b = pv.g.L[1] - 0.9;
    FXL.glow(P.x + sy * b, y + 0.42, P.z + cy * b, 4.6, dm3(ARMS[P.arm[0]].c, 0.34 + 0.05 * Math.sin(U.time.value * 5)));
  }
  // стоп-сигналы красят дорогу за кормой: у себя и у двух ближних. Днём этого не видно, поэтому и не считаем
  const dk = Math.max(U.night.value, U.wet.value * 0.55, U.rn.value.y * 0.7);
  if (!LOW && dk > 0.08) {
    let n = 0;
    for (const c of [P, ...riv]) {
      if (n > 2) break;
      if (c.wr || c.hid || c.out || (c !== P && camD(c.x, c.z) > 34)) continue;
      n++;
      const v = vOf(c),
        s = Math.sin(c.yaw),
        k = Math.cos(c.yaw),
        b = v.g.L[1] - 0.55,
        e = (v.brk?.emissiveIntensity || 0) > 5 ? 1.5 : 0.42;
      FXL.glow(c.x + s * b, yOf(c) + 0.34, c.z + k * b, e > 1 ? 5 : 3.7, [1.9 * e * dk, 0.1 * e * dk, 0.06 * e * dk]);
    }
  }
  if (AR?.on && AR.lock && go && !KC && P.arm?.length) {
    const C = ARMS[P.arm[0]].c,
      b = lookB() ? 1 : 0,
      L = AR.path(P, b);
    if (L.length > 1) VX.aim(L.map(q => [q[0], (trk.gy ? trk.gy(q[0], q[1]) + (trk.plat ? trk.plat(q[0], q[1]) : 0) : y) + 0.14, q[1]]), C);
    FXL.wave(AR.lock.x, yOf(AR.lock), AR.lock.z, 3.1 + 0.25 * Math.sin(U.time.value * 9), 4, 0.1, dm3(C, 0.4));
  }
  for (const c of [P, ...riv]) {
    if (c.wr || c.hid || c.out || camD(c.x, c.z) > 90) continue;
    const V = vOf(c),
      Y = yOf(c),
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      b = V.g.L[1];
    // днище скребёт асфальт
    if (V.scrp > 0.012 && Math.abs(c.speed || 0) > 12) {
      const n = Math.min(4, (1 + V.scrp * 34 + Math.random()) | 0);
      for (let i = 0; i < n; i++) {
        const e = (Math.random() - 0.5) * 1.3;
        Object.assign(spA[spi++ % NK], {
          x: c.x + s * b * 0.8 + k * e,
          y: Y + 0.06,
          z: c.z + k * b * 0.8 - s * e,
          vx: c.vx * (0.35 + Math.random() * 0.3) + (Math.random() - 0.5) * 3,
          vy: 1 + Math.random() * 3.4,
          vz: c.vz * (0.35 + Math.random() * 0.3) + (Math.random() - 0.5) * 3,
          l: 0.25 + Math.random() * 0.4,
          g: Y - 0.02,
          b: 0,
        });
      }
    }
    const t = c === P ? (P.ds ? 1 + (P.tier || 0) : 0) : Math.abs(c.ys || 0) > 0.14 ? 1 : 0;
    if (t && Math.random() < dt * (10 + t * 8)) {
      const C = [, [1.8, 1.1, 0.4], [0.4, 0.9, 2.4], [2.4, 1.1, 0.25], [1.5, 0.5, 2.4]][t] || [1.8, 1.1, 0.4];
      for (const e of [-1, 1]) {
        const q = V.g.hubs[2],
          X = c.x + s * q[1] + k * q[0] * e,
          Z = c.z + k * q[1] - s * q[0] * e;
        sparks3(X, Y + 0.08, Z, c.vx * 0.62, c.vz * 0.62, t > 1 ? 2 : 1, 2.6, C, 1.1);
        if (t > 1) FXL.glow(X, Y + 0.35, Z, 2.1, dm3(C, 0.55));
      }
    }
  }
  if (go && !KC) SG?.glow(FXL, P, Math.max(U.night.value, U.wet.value * 0.6));
  // линии скорости: только по краям кадра, дорога впереди чистая
  const N1 = P.nosOn ? (P.nosM == 2 ? 2 : 1) : 0;
  FXL.rush(
    !go || calm || KC || camI ? 0 : clamp((sp - 48) / 42, 0, 1) * 0.55 + (N1 ? [0, 0.6, 1][N1] : RUN.sl > 0.35 ? 0.3 : 0),
    [[0.62, 0.66, 0.74], [0.3, 0.7, 1.7], [1.5, 0.16, 1.25]][N1],
    P.vx,
    P.vz,
    dt,
    [[0.74, 0.76, 0.8], [0.7, 1.1, 1.5], [0.55, 0.3, 1.8]][N1],
  );
}
// мелкий урон от предметов: чуть-чуть, на нитро больше
function nick(v, w) {
  if (!CF('dmg') || st != 'race' || P.ghost > 0 || P.wr) return;
  let c = Math.min(v, 55) * w * 0.0007 * [0, 0.6, 1, 1.7][CF('dmg')] * (P.tough || 1) * (P.nosOn ? 1.7 : 1);
  if (P.sh > 0) {
    P.shH = 1;
    c *= 0.2;
  }
  if (!(c >= 0.002)) return;
  RUN.ht = 0;
  P.dmg = Math.min(0.985, P.dmg + c);
}
// сопернику удар о предмет стоит столько же здоровья
const nickOf = (o, v, w) => {
  if (!CF('dmg') || st != 'race' || o.ghost > 0 || o.wr) return;
  o.dmg = Math.min(0.985, (o.dmg || 0) + Math.min(v, 55) * w * 0.0007 * [0, 0.6, 1, 1.7][CF('dmg')] * (o.nosOn ? 1.7 : 1) * (o.sh > 0 ? 0.2 : 1));
};
// события улицы: поток, предметы, бонусы
function street(e) {
  const [t, c] = e,
    mine = st == 'race';
  if (t == 'hit') {
    const [, , rv, nx, nz] = e,
      y = yOf(P);
    snd.car(rv, c);
    if (rv > 12) snd.play('horn' + (c.k == 'S' ? 0 : 1), 0.25, { t: 0.1, ...snd.near(c) });
    sparks((P.x + c.x) / 2, y + 0.5, (P.z + c.z) / 2, P.vx, P.vz, Math.min(50, (rv * 3) | 0), 5 + rv * 0.12);
    debris((P.x + c.x) / 2, y + 0.6, (P.z + c.z) / 2, P.vx * 0.8, P.vz * 0.8, Math.min(20, rv | 0), c.col, y);
    dentAt(pv, (P.x + c.x) / 2, y + 0.5, (P.z + c.z) / 2, nx, nz, clamp(rv * 0.006, 0.015, 0.12) * (P.tough || 1));
    shake = Math.min(1, shake + rv * 0.03);
    if (!mine) return;
    const again = e[5]; // уже сбитую бьём снова: урон настоящий, а трюки и награда только за первый раз
    if (!again) {
      RUN.tram++;
      stat('tram', 1);
    }
    const big = c.k == 'B';
    const dead = hurt(rv, (big ? 0.018 : 0.011) / Math.sqrt(P.ram || 1));
    if (again) {
      if (dead) crashMe(nx * 3, nz * 3, rv > 46 || big, big ? 'автобус' : null);
    } else if (P.nosOn && P.speed > 38) {
      P.nos = Math.min(1, P.nos + 0.03);
      trick('Снёс', 150);
      slow = 0.35;
      slowK = 0.45;
    } else if (dead) crashMe(nx * 3, nz * 3, rv > 46 || big, c.k == 'B' ? 'автобус' : null);
    else {
      P.nos = Math.min(1, P.nos + 0.09);
      if (P.speed > 8) trick(c.pol ? 'Прорвал заслон' : 'Таран', c.pol ? 300 : 120); // стоящего задели: трюка нет
      if (c.pol) cash(150);
    }
  } else if (t == 'stomp') {
    snd.car(9, c);
    RUN.tram++;
    stat('tram', 1);
    if (mine) {
      trick('По крышам', 400);
      P.nos = Math.min(1, P.nos + 0.15);
    }
  } else if (t == 'rub') {
    snd.car(e[2], c);
    sparks((P.x + c.x) / 2, yOf(P) + 0.5, (P.z + c.z) / 2, P.vx, P.vz, 5, 3);
  } else if (t == 'near') {
    snd.play('near', 0.55, snd.near(c));
    if (mine && P.speed > 10) {
      P.nos = Math.min(1, P.nos + (c.onc ? 0.1 : 0.05));
      trick(c.onc ? 'Впритирку по встречке' : 'Впритирку', c.onc ? 250 : 120);
      cash(c.onc ? 25 : 10);
      stat('near', 1);
    }
  } else if (t == 'horn') snd.play('horn' + (c.k == 'S' ? 0 : 1), 0.42, snd.near(c));
  else if (t == 'far') {
    snd.car(8, c);
    debris(c.x, (c.y || 0) + 0.5, c.z, c.vx, c.vz, 8, c.col, c.y || 0);
  } else if (t == 'tick') {
    const k = e[2];
    if (Math.hypot(c.x - P.x, c.z - P.z) < 60) {
      snd.car(Math.min(7, k[3] * 0.7), c);
      sparks(k[0], k[1], k[2], c.b.v[0], c.b.v[2], 6, 4);
    }
  } else if (t == 'civ') {
    // обычная машина ломается: стекло сыплется, фара гаснет, деталь отлетает
    const [, , k, , x, y, z, v] = e,
      g = c.b?.g ?? c.y ?? 0;
    if (Math.hypot(x - P.x, z - P.z) > 90) return;
    if (k == 'p') (snd.play('car', 0.5, { n: 4, r: 0.8, ...snd.near(c) }), debris(x, y, z, (c.vx || 0) * 0.6, (c.vz || 0) * 0.6, 4, c.col, g));
    else {
      snd.play('glass', k == 'g' ? 0.55 : 0.3, { n: 2, r: k == 'g' ? 1 : 1.35, ...snd.near(c) });
      GS.burst(x, y + (k == 'g' ? 0.35 : 0), z, (c.vx || 0) * 0.7, (c.vz || 0) * 0.7, g, { n: k == 'g' ? 26 : 9, w: k == 'g' ? 1.1 : 0.3 });
    }
  } else if (t == 'prop') {
    snd.prop(c.t, e[2], c);
    const y = c.y + 0.4;
    if (c.t == 6) RUN.w = { x: c.x0, y: c.y0, z: c.z0, l: 5 };
    debris(
      c.x,
      y,
      c.z,
      c.vx * 0.6,
      c.vz * 0.6,
      c.t == 2 || c.t == 5 ? 7 : 3,
      [0x2c5a3a, 0xd9480f, 0x7a5230, 0xb07c46, 0xe9e6dc, 0x1f5fa8, 0xb3261e, 0x1b1d20][c.t],
      c.y,
    );
    if (e[3]) {
      if (mine) {
        RUN.props++;
        stat('prop', 1);
        P.nos = Math.min(1, P.nos + 0.012);
        RUN.pr = (RUN.pr || 0) + 1;
        if (RUN.pr % 10 == 0) trick('Разгром ×' + RUN.pr, RUN.pr * 8);
      }
    }
  } else if (t == 'rpick') {
    const o = e[2];
    if (Math.hypot(o.x - P.x, o.z - P.z) < 120 && mine && U.time.value - (RUN.rp || -9) > 5) {
      RUN.rp = U.time.value;
      feed(o.name + ' забрал нитро');
    }
  } else if (t == 'glass') {
    const v = e[2],
      o = e[4],
      y = trk.gy(c.x, c.z);
    if (Math.hypot(c.x - P.x, c.z - P.z) < 90) {
      const f = o.vx * c.nx + o.vz * c.nz > 0 ? 1 : -1;
      GS.pane(c.x, y + 1.5, c.z, c.nx * f, c.nz * f, 1.9, o.vx * 1.5, o.vz * 1.5, y);
      GS.pane(c.x, y + 3.9, c.z, c.nx * f, c.nz * f, 1.7, o.vx * 0.8, o.vz * 0.8, y);
    }
    if (e[3]) {
      shake = Math.min(1, shake + 0.3);
      if (mine && U.time.value - (RUN.gl || -9) > 1.4) {
        RUN.gl = U.time.value;
        trick('Сквозь дом', 250);
        stat('pass', 1);
        cash(40);
        P.nos = Math.min(1, P.nos + 0.1);
      }
    }
  } else if (t == 'pick' && mine) {
    if (c.t == 0) {
      const k = e[2] ? 0.32 : 0.25;
      P.nos = Math.min(1, P.nos + k);
      feed(e[2] ? 'Нитро в прыжке' : 'Нитро', 'g');
      took(1);
      snd.play('npick', 0.7, { j: 0.06 });
      stat('dbl', 1);
    } else if (c.t == 1) {
      P.dmg = Math.max(0, P.dmg - 0.5);
      feed('Аптечка: здоровье ' + Math.round((1 - P.dmg) * 100), 'g');
      stat('heal', 1);
      snd.got(3);
      pickFx(P, 3);
    } else {
      RUN.cn = U.time.value - (RUN.ct || 0) < 2 ? (RUN.cn || 0) + 1 : 0;
      RUN.ct = U.time.value;
      cash(25);
      snd.UIS.coin(Math.min(6, RUN.cn) / 6);
      coinFx(c);
      if (M.id == 'stunt') {
        RUN.score += 60;
      }
    }
  }
}
// пятно света от фар ложится по дороге: на мосту и в ложбине плоское висело бы в воздухе и резало колёса
const layV = new T.Vector3();
function lay(v) {
  const p = v.pool,
    r = v.root,
    a = p.geometry.attributes.position;
  if (r.position.distanceToSquared(cam.position) > 19600) return;
  for (let i = 0; i < a.count; i += 2) {
    layV.set(0, 0, p.position.z + a.getZ(i)).applyQuaternion(r.quaternion).add(r.position);
    const y = clamp((trk.gy ? trk.gy(layV.x, layV.z) : W.hAt(layV.x, layV.z)) - layV.y, -3, 1); // в лесу высоту дороги знает только сам лес
    a.setY(i, y);
    a.setY(i + 1, y);
  }
  a.needsUpdate = true;
}
let shake = 0,
  bangT = 0,
  bangF = 0;
function rumble(a, b, ms) {
  if (!OPT.vib) return;
  try {
    const g = KY.gamepad();
    g?.vibrationActuator
      ?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(a, 0, 1), weakMagnitude: clamp(b, 0, 1) })
      ?.catch?.(() => {});
    if (touch && a > 0.5) navigator.vibrate?.(Math.min(60, ms / 4));
  } catch {}
}
function bang(f, c, w) {
  if (f > 2) rumble(f * 0.07, f * 0.04, 140);
  shake = Math.min(1, shake + f * 0.06);
  const n = performance.now();
  if (n - bangT > 150 || f > bangF * 1.8) {
    c ? snd.car(f, c === P ? null : c) : snd.wall(f, w || (conc() ? 'conc' : 'metal'), P.d > 0 ? -1 : 1, SF.broke);
    SF.broke = 0;
    bangT = n;
    bangF = f;
  }
}
function endRace() {
  const R = ranking(),
    p = R.indexOf(P) + 1;
  let s = 0;
  if (M.id == 'race') {
    s = p == 1 ? 3 : p == R.length ? 0 : p == 2 ? 2 : p == 3 ? 1 : 0; // последнему звёзд нет, даже если соперник один
    if (p == 1) stat('win', 1);
  } else if (CUR?.net) s = netStars(p, R.length);
  else {
    const c = riv[0],
      d = (c.fin ?? tRace + etaOf(c)) - P.fin;
    s = d > 3 ? 3 : d > 0 ? 2 : d > -3 ? 1 : 0;
  }
  fin = { t: p == 1 ? 'Победа' : p + '-е место', s, rows: null };
  finish();
}
function finish() {
  if (KC) kcEnd();
  st = 'finish';
  overT = CUR?.net ? 3 : calm ? 2 : 1.9;
  HU?.clear(); // выполненные задания покажут итоги
  if (!CUR?.net && !calm) {
    slow = 1.5;
    slowK = 0.32;
    snd.dip?.(0.4, 0.8);
  }
  const pl = /^(\d+)-е место$/.exec(fin.t),
    win = fin.t == 'Победа' || fin.t == 'Ушёл';
  fin.kind = win ? 'win' : fin.s > 0 ? 'ok' : 'bad';
  if (win || calm) confetti();
  cc.init = 0;
  $('touch').hidden = true;
  RUN.dr = 0;
  gate.visible = false;
  if (CF('tod') == 2) stat('night', 1);
  payout();
  if (!CUR?.net && (STARS[M.id] || 0) < fin.s) {
    STARS[M.id] = fin.s;
    store.set('stars', STARS);
  }
  store.set('stat', STAT);
  if (!CUR?.net && !CUR?.train) {
    // рекорды этой карты; время зависит от числа кругов, поэтому у каждого числа своё
    if (/race|duel/.test(M.id)) P.fin && !P.dnf && DRV.rec(M.id + LAPS(), P.fin);
    else DRV.rec(M.id, { elim: RUN.place, smash: smk(), stunt: Math.round(RUN.score || 0), gates: RUN.gate, hunt: fin.s }[M.id]);
  }
  const up = DRV.grew();
  fin.lv = up?.pay || 0; // за новый уровень платят отдельно, строкой в наградах
  RUN.got = [...(fin.up_ ? [fin.up_] : []), ...(up ? [{ k: 'lvl', t: up.name + ', уровень ' + up.l, s: 'Награда ' + up.pay.toLocaleString('ru') + ' ₽', n: up.l }] : []), ...(RUN.got || [])];
  HU?.clear();
  if (calm || window.__noin || window.__auto) msg(fin.t, '', 2.6);
  else SC.finish({ big: win ? '1' : pl ? pl[1] : fin.t, small: win ? fin.t : pl ? 'место' : fin.s ? 'Звёзд: ' + fin.s + ' из 3' : 'Без звёзд', kind: fin.kind });
}
// куда ведёт «Дальше» после ступени i: следующая в этой главе. Глава пройдена: первая непройденная за ней, потом пропущенная раньше, иначе просто следующая
function wayNext(i) {
  const n = CAREER[i + 1] ? i + 1 : -1;
  if (n > 0 && (CAREER[n].map | 0) == (CAREER[i].map | 0)) return n;
  const L = [...CAREER.keys()].filter(q => !CAR_[q]);
  return L.find(q => q > i) ?? L[0] ?? n;
}
// деньги за заезд и шаг карьеры
function payout() {
  const st_ = fin.s * [180, 260, 360, 480][CF('lvl')],
    hit = RUN.kill * 70 + RUN.tram * 18 + RUN.props * 3;
  let c = RUN.cash + hit + st_,
    way = 0;
  fin.up = '';
  if (CUR && !CUR.net) {
    const i = CAREER.indexOf(CUR),
      was = CAR_[i] || 0;
    if (fin.s > 0) {
      c += way = was ? CUR.pay * 0.15 : CUR.pay;
      if (fin.s > was) {
        CAR_[i] = fin.s;
        store.set('career', CAR_);
      }
      if (!was) {
        stat('car5', Object.keys(CAR_).length, 1);
        const j = wayNext(i),
          n = CAREER[j];
        fin.up_ =
          n && j == i + 1 && (n.map | 0) == (CUR.map | 0)
            ? { k: 'way', t: n.n, s: n.t, n: i + 2 }
            : !n || CAR_[j]
              ? { k: 'way', t: 'Карьера пройдена', s: 'Все ступени позади', n: CAREER.length }
              : { k: 'way', t: 'Глава пройдена', s: 'Дальше «' + n.n + '»', n: j + 1 };
      }
    } else fin.up = 'Нужна хотя бы одна звезда';
  }
  c = Math.round(c / 10) * 10;
  c = Math.max(c, CUR?.net ? 150 : 50);
  fin.c = c;
  // из чего сложилась сумма; округление уходит в первую строку
  const R = [
    [CUR?.net ? 'За заезд' : 'За звёзды', st_],
    ['Езда и трюки', RUN.cash],
    ['Сбитое по дороге', hit],
    ['Карьера', way],
  ].map(([n, v]) => [n, Math.round(v / 10) * 10]);
  fin.pay = R.filter(q => q[1] > 0);
  const rest = c - fin.pay.reduce((a, q) => a + q[1], 0);
  if (rest) fin.pay.length && fin.pay[0][1] + rest > 0 ? (fin.pay[0][1] += rest) : (fin.pay = [['За заезд', c]]);
  pay(-c);
}
// в комнате звёзды за место среди живых людей
const netStars = (p, n) => (p == 1 ? 3 : p == 2 && n > 2 ? 2 : 1),
  netTitle = () => {
    const R = ranking(),
      p = R.indexOf(P) + 1;
    return [p == 1 ? 'Победа' : R.length > 2 ? p + '-е место' : R[0].name + ' первый', netStars(p, R.length)];
  };
// строки таблицы заезда: место, имя, подпись, время
function boardRows() {
  const R = ranking(),
    t0 = R[0].fin ?? tRace;
  let tp = t0;
  return R.map((c, i) => {
    const t = (tp = Math.max(tp, c.fin ?? Math.max(tRace, t0) + Math.max(0.2, etaOf(c)))), // кто ещё едет: примерное время, порядок всегда сходится с местами
      f = c.net; // машина друга: пока не доехал, время не выдумываем
    return {
      L: [i + 1, c.name, c === P && bestR ? 'лучший круг ' + fmt(bestR) : f && f.fp?.r && NET.F.includes(f) ? 'готов' : '', f && c.fin == null ? 'ещё едет' : c.dnf ? 'не доехал' : i ? '+' + Math.max(0, t - t0).toFixed(3).replace('.', ',') : fmt(t)],
      me: c === P,
    };
  });
}
// первые трое (в дуэли и вдвоём в комнате двое) стоят на ступенях со своими машинами, остальные строками ниже
function podium(L) {
  const R = ranking(),
    pod = L.splice(0, 3).map((r, i) => ({ n: i + 1, name: r.L[1], t: r.L[3], ok: r.L[2] == 'готов', me: r.me, pic: FCS.pic(R[i]) }));
  if (bestR && pod.some(q => q.me)) L.push({ L: ['Твой лучший круг', fmt(bestR)] });
  // таблица короткая: рядом видно, как прошёл сам заезд
  if (L.length < 3) L.push({ L: ['Максимальная скорость', Math.round(RUN.top) + ' км/ч'] }, ...(RUN.kill ? [{ L: ['Соперников разбито', RUN.kill] }] : []));
  return [L, pod];
}
// итоги в комнате живые: кто доехал позже, получает своё настоящее время, и таблица у всех одна и та же
let nbK = '',
  nbT = 0;
function netBoard(dt) {
  if ((nbT -= dt) > 0 || $('over').hidden) return;
  nbT = 0.25;
  const L = boardRows(),
    [t] = netTitle(),
    a = $('again'),
    k = JSON.stringify([L, t, NET.F.length, NET.rdy]);
  if (k == nbK) return;
  nbK = k;
  fin.t = t;
  $('over').querySelector('.x-name').textContent = t;
  $('over').querySelector('.x-res')?.replaceChildren(...SC.rows(...podium(L)));
  if (!a) return;
  a.disabled = !NET.F.length;
  a.querySelector('.x-t').textContent = !NET.F.length ? 'Друзья вышли' : NET.rdy ? 'Ждём остальных' : 'Ещё раз';
}
function board() {
  if (CUR?.net) {
    const [t, n] = netTitle(),
      d = (n - fin.s) * 260; // пока шли последние секунды, место уточнилось: деньги тоже
    fin.t = t;
    if (d) {
      fin.s = n;
      fin.c += d;
      if (fin.pay[0]) fin.pay[0][1] += d;
      pay(-d);
    }
    nbK = '';
    nbT = 0;
  }
  const T_ = [],
    pod = [],
    to = CUR && !CUR.net && fin.s > 0 ? wayNext(CAREER.indexOf(CUR)) : -1,
    nx = CAREER[to] || null,
    ag = plank('Ещё раз', null, nx ? '' : 'main', 'again'),
    tm = plank('В меню', null, '', 'home');
  ag.id = 'again';
  tm.id = 'tomenu';
  if (fin.rows) fin.rows.forEach(q => T_.push({ L: q }));
  else {
    const [L, D] = podium(boardRows());
    T_.push(...L);
    pod.push(...D);
  }
  SC.board({
    title: fin.t,
    kind: fin.kind || 'ok',
    stars: fin.s,
    pay: fin.pay,
    sum: fin.c,
    notes: [...(fin.up ? [fin.up] : []), ...(!CUR?.net && fin.s < 3 && M.goal[fin.s] ? ['До ' + ['первой', 'второй', 'третьей'][fin.s] + ' звезды: ' + M.goal[fin.s].toLowerCase()] : [])],
    head: fin.rows ? 'Как прошло' : 'Таблица заезда',
    table: T_,
    pod,
    gifts: (RUN.got || []).splice(0),
    btn: [
      ...(nx
        ? [
            plank('Дальше', () => {
              const i = to;
              OPT.stage = i;
              save();
              if ((CAREER[i].map | 0) != OPT.map) return travel({ stage: i }, CAREER[i].map | 0); // следующая ступень на другой карте
              SC.cover(
                () => {
                  CUR = CAREER[i];
                  grid();
                  mode('grid');
                },
                CAREER[i].n,
                CAREER[i].t,
              );
            }, 'main', 'next'),
          ]
        : []),
      ag,
      tm,
    ],
  });
  $('hud').hidden = true;
  $('again').onclick = () => {
    if (CUR?.net) {
      if (NET.friend) NET.ready();
      return netBoard(9);
    }
    again_();
  };
  $('tomenu').onclick = () => SC.cover(toMenu, '', '', 260);
  $('over').querySelector('.main')?.focus();
}
const // тот же заезд ещё раз: коротко, без полного пролёта
  again_ = () =>
    SC.cover(
      () => {
        paused = false;
        grid();
        mode('grid', 1);
      },
      CUR ? CUR.n : M.n,
      'Ещё раз',
      320,
    );
let TUT = null;
const TG = {
  shot: null,
  drop: 0,
  touch,
  I,
  get P() {
    return P;
  },
  get riv() {
    return riv;
  },
  give(k) {
    if (P.arm[0] !== k) P.arm = [k, ...P.arm.filter(q => q !== k)].slice(0, 3);
  },
  clear() {
    P.arm = [];
    this.shot = null;
  },
  wreck: () => !!P.wr,
  snd() {
    snd.UIS.ok();
  },
  hint: t => hint(t),
  reward() {
    if (store.get('tutd', 0)) return false;
    store.set('tutd', 1);
    cash?.(0);
    pay(-500);
    return true;
  },
  exit() {
    if (st != 'menu') toMenu();
  },
  start() {
    snd.start();
    SC.cover(
      () => {
        CUR = { train: 1, n: 'Обучение', t: 'Делай то, что просит карточка', mode: MODES.findIndex(m => m.id == 'free'), tod: 3, wet: 0, lvl: 0 };
        grid();
        mode('grid');
      },
      'Обучение',
      'Делай то, что просит карточка',
    );
  },
};
function pause() {
  if (st != 'race' && st != 'grid') return;
  paused = !paused;
  const o = $('over');
  if (!paused) {
    o.hidden = true;
    last = performance.now();
    gpN = 1;
    return;
  }
  const b = node_('div', 'x-glass'),
    l = node_('div', 'x-wing l'),
    w = node_('div', 'x-wing r'),
    pn = node_('div', 'x-pane'),
    dl = node_('dl', 'x-facts');
  l.append(node_('h2', 'x-name', 'Пауза'));
  for (const [i, n, c, ic] of [
    ['res', 'Продолжить', 'main', 'play'],
    ['again', 'Заново', '', 'again'],
    ['snd', '', '', 'snd'],
    ['pbook', 'Арсенал', '', 'book'],
    ['pset', 'Настройки', '', 'set'],
    ['pph', 'Фото', '', 'pho'],
    ['tomenu', 'В меню', '', 'home'],
    ...(MENU.app ? [['toexit', 'Выйти из игры', 'x-apart', 'exit']] : []),
  ]) {
    const k = plank(n, null, c, ic);
    k.id = i;
    l.append(k);
  }
  {
    const R = ranking();
    for (const [n, v] of [
      ...(/race|elim|duel/.test(M.id) ? [['Место', R.indexOf(P) + 1 + ' из ' + R.length]] : []),
      ['Прошлый круг', lapsT.length ? fmt(lapsT.at(-1)) : 'нет'],
      ['Рекорд', bestS ? fmt(bestS) : 'нет'],
    ])
      dl.append(node_('dt', '', n), node_('dd', '', v));
    pn.append(node_('h3', '', CUR ? CUR.n : M.n), node_('p', 'x-text', CUR ? CUR.t : M.sub), dl);
    if (M.goal.length) {
      const g = node_('div', 'x-goals');
      M.goal.forEach((t, i) => {
        const r = node_('div');
        r.append(tier(i + 1), node_('span', '', t));
        g.append(r);
      });
      pn.append(g);
    }
    w.append(pn);
  }
  b.append(l, w);
  o.replaceChildren(b);
  o.className = 'x-modal pause';
  o.hidden = false;
  if (CUR?.net) $('again').hidden = true;
  const s = $('snd');
  const lab = () => {
    s.querySelector('.x-t').textContent = snd.on ? 'Звук включён' : 'Звук выключен';
    s.firstChild.replaceWith(icon(snd.on ? 'snd' : 'mute'));
  };
  lab();
  s.onclick = () => {
    snd.mute(snd.on);
    lab();
  };
  $('pset').onclick = () => UI2.openSets();
  $('pbook').onclick = () => BOOK.open(P.arm?.[0]);
  $('pph').hidden = !!CUR?.net;
  $('pph').onclick = () => {
    o.hidden = true;
    UI2.photo(1);
  };
  $('res').onclick = pause;
  $('again').onclick = again_;
  if (MENU.app) $('toexit').onclick = MENU.quit;
  $('tomenu').onclick = () =>
    SC.cover(
      () => {
        paused = false;
        toMenu();
      },
      '',
      '',
      260,
    );
  $('res').focus();
  if (!calm)
    for (const [w_, x] of [[l, -1], [w, 1]]) [...w_.children].forEach((e, i) => e.animate([{ opacity: 0, translate: x * 4 + 'rem 0' }, {}], { duration: 200, delay: i * 26, easing: 'cubic-bezier(.2,.9,.2,1)', fill: 'backwards' }));
}

// ---------- камеры
const cc = { init: 0, yaw: 0, p: new T.Vector3(), l: new T.Vector3(), fov: 56, a: 0.6, tv: null, tvT: 0, ax: 0, ay: 0 },
  v1 = new T.Vector3(),
  v2 = new T.Vector3();
// ракурс у каждого окна меню: угол, даль, высота, вдоль машины, куда смотрит, насколько машина выше середины кадра, покачивание
const MCAM = {
    home: [0.5, 9.4, 0.95, -0.35, 0.95, 0.03, 0.07, -0.015], // машина посередине в огненном кольце: слева имя и старт, справа плитки
    way: [0.3, 8.6, 0.75, 0, 0.6, 0.12, 0.07],
    mode: [-0.66, 8.9, 1.05, 0, 0.6, 0.12, 0.08],
    net: [0.42, 7.6, 1.15, 0, 0.6, 0.04, 0.12],
    car: [0.98, 8.5, 1.0, 0, 0.58, 0.12, 0.08],
    task: [2.5, 14.5, 2.0, 0, 0.6, 0.03, 0.06, -0.125],
  },
  SHOWT = 1.35,
  UPV = new T.Vector3(0, 1, 0);
function camUpdate(dt, snap) {
  let y = yOf(P) + (P.lift || 0) + (st == 'race' && !calm ? SF.dip : 0);
  const c = P,
    sp = Math.max(0, c.speed);
  let fov = 56,
    snapF = 0;
  const s = Math.sin(c.yaw),
    k = Math.cos(c.yaw);
  shake *= Math.exp(-dt * 5);
  const loc = (x, h, z, o) => o.copy(pv.root.localToWorld(v2.set(x, h, z)));
  // мышь: зажал и крутишь, отпустил и камера сама вернётся
  if (!cc.drag) {
    cc.hold = (cc.hold || 0) - dt;
    if (cc.hold < 0) {
      const e = Math.exp(-dt * 3.2);
      cc.ox = (cc.ox || 0) * e;
      cc.oy = (cc.oy || 0) * e;
    }
  }
  {
    const l = lookB();
    if (l !== lkB) {
      lkB = l;
      if (!KC && !c.wr) post.first = true;
      document.body.classList.toggle('lb', l);
    }
  }
  if (KC) {
    if (!KC.c.wr || P.wr || st != 'race' || KC.t > KC.L) kcEnd(KC.t > KC.L);
  }
  if (KC && (KC.f = (KC.f || 0) - dt) < 0) {
    KC.f = 0.035;
    // языки пламени держатся за машиной и под ней, а не между ней и камерой
    const w = KC.c.wr,
      p = w.p,
      v = w.v,
      ax = p[0] - cam.position.x,
      az = p[2] - cam.position.z,
      al = Math.hypot(ax, az) || 1;
    if (vOf(KC.c).burn.value > 0.5)
      fireS(
        1,
        p[0] + (ax / al) * (0.7 + Math.random() * 0.8) + (Math.random() - 0.5) * 2,
        p[1] + 0.1 + Math.random() * 0.4,
        p[2] + (az / al) * (0.7 + Math.random() * 0.8) + (Math.random() - 0.5) * 2,
        v[0] * 0.9,
        1.2,
        v[2] * 0.9,
        0.9 + Math.random() * 0.9,
        0.45,
        { g: w.g },
      );
    puff(p[0] + (ax / al) * 1.4, p[1] + 1.1, p[2] + (az / al) * 1.4, v[0] * 0.55, v[2] * 0.55, 1.2, 0.45, [0.05, 0.048, 0.046], 1);
    pa[(pi + NP - 1) % NP].vy = 3;
  }
  if (KC && !KC.c.wr) kcEnd(1);
  const sh = KC || c.wr ? null : SC?.shot(dt);
  if (sh) {
    // камеру ведёт сцена: отъезд из меню, пролёт по решётке, черта
    cam.position.copy(sh.p);
    if (st != 'menu') {
      cam.position.y = Math.max(cam.position.y, W.hAt(sh.p.x, sh.p.z) + 0.3);
      camIn(cam.position);
      cc.init = 4;
    } else {
      lift_ = sh.lift || 0;
      turn_ = sh.turn || 0;
    }
    if (sh.snap) post.first = true;
    cam.lookAt(sh.l);
    fov = sh.fov;
    snapF = 1;
  } else if (KC) {
    fov = kcPose(dt);
    snapF = 1;
  } else if (c.wr && st == 'race' && !(Math.abs(cc.ox || 0) > 0.06 || cc.drag)) {
    // своя гибель: камера лежит на дороге впереди и провожает машину
    const w = c.wr,
      p = w.p,
      v = Math.hypot(w.v[0], w.v[2]);
    if (cc.init != 5) {
      cc.init = 5;
      post.first = true;
      const hd = v > 3 ? Math.atan2(w.v[0], w.v[2]) : c.yaw,
        fw = Math.cos(hd - Math.atan2(c.f.tx, c.f.tz)) >= 0 ? 1 : -1,
        on = (!trk.free && !lane(trk, c.s, c.d)) || Math.abs(c.d) < 12;
      let bs = -9;
      for (const [k, sd] of [
        [1, 1],
        [1, -1],
        [0.6, 1],
        [0.6, -1],
        [0.3, 1],
        [0.3, -1],
        [-0.3, 1],
        [-0.3, -1],
      ]) {
        const g = (5 + Math.min(25, v * 0.62)) * k,
          o = k > 0 ? 4.3 : 5.5;
        let x, z;
        if (on) {
          const f = frame(trk, c.s + g * fw, kF),
            W_ = Math.min(9.6, (sd > 0 ? f.wl : f.wr) - 1),
            d = clamp((c.d || 0) * 0.75 + sd * o, -W_, W_);
          x = f.x + f.tz * d;
          z = f.z - f.tx * d;
          if (Math.abs(d - (c.d || 0) * 0.75) < 2.6) continue;
        } else {
          x = p[0] + Math.sin(hd) * g + Math.cos(hd) * sd * o;
          z = p[2] + Math.cos(hd) * g - Math.sin(hd) * sd * o;
        }
        const s =
          (trk.free ? Math.min(1, trk.gr.see(p[0], p[2], x, z, 0.5)) * (trk.push(x, z, 0.7, 0) ? 0.6 : 1) : 1) +
          k * 0.12 -
          (Math.abs(c.d) > 2 && sd * c.d > 0 ? 0.06 : 0);
        if (s > bs) {
          bs = s;
          DC = { x, z };
        }
      }
      if (!DC || bs < -8) DC = { x: p[0] + 5, z: p[2] + 5 };
      DC.y = (trk.gy ? trk.gy(DC.x, DC.z) : W.hAt(DC.x, DC.z)) + 0.42;
      DC.l = new T.Vector3(p[0], p[1] + 0.1, p[2]);
      DC.f = 0;
    }
    let dx = DC.x - p[0],
      dz = DC.z - p[2],
      D = Math.hypot(dx, dz) || 1;
    if (D < 6) {
      // ближе машина не помещается в кадр: видно только чёрное днище
      DC.x = p[0] + (dx / D) * 6;
      DC.z = p[2] + (dz / D) * 6;
    } else if (D > 13) {
      const m_ = Math.min(D - 13, dt * (12 + D * 1.7));
      DC.x -= (dx / D) * m_;
      DC.z -= (dz / D) * m_;
    }
    DC.y += ((trk.gy ? trk.gy(DC.x, DC.z) : W.hAt(DC.x, DC.z)) + 0.42 + 0.35 * sstep(1, 3, c.wrT) - DC.y) * Math.min(1, dt * 6);
    DC.l.lerp(v1.set(p[0], Math.max(w.g + 0.45, p[1]), p[2]), Math.min(1, dt * 14));
    cc.p.copy(DC.l);
    cc.oc = 1;
    cam.position.set(DC.x, DC.y, DC.z);
    camIn(cam.position);
    cam.lookAt(DC.l);
    D = cam.position.distanceTo(DC.l);
    const ft = clamp(2 * Math.atan(3.7 / D) * 57.3, 24, 68);
    DC.f = DC.f ? DC.f + (ft - DC.f) * Math.min(1, dt * 7) : ft;
    fov = DC.f;
    cam.rotateZ(0.07 * Math.sin(c.wrT * 1.3));
    snapF = 1;
  } else if (c.wr) {
    const p = c.wr.p;
    if (cc.init != 2) {
      cc.init = 2;
      cc.p.set(p[0], c.wr.g + 0.7, p[2]);
      post.first = true;
    }
    cc.wa = (cc.wa || 0) + dt * 0.45;
    cc.p.lerp(v1.set(p[0], c.wr.g + Math.max(0.6, (p[1] - c.wr.g) * 0.75), p[2]), Math.min(1, dt * 9));
    const a = cc.wa + (cc.ox || 0),
      R = 7.4 * (cc.zoom || 1);
    const sD = c.d > 0 ? c.f.wl : c.f.wr;
    cam.position.set(cc.p.x + Math.sin(a) * R, cc.p.y + 1.5 + (cc.oy || 0) * R, cc.p.z + Math.cos(a) * R);
    cam.position.y = Math.max(cam.position.y, W.hAt(cam.position.x, cam.position.z) + 0.6);
    camIn(cam.position);
    cam.lookAt(cc.p);
    fov = 50;
  } else if (st == 'menu') {
    // меню и мастерская: камера плавно подъезжает к своему ракурсу, мышь крутит и приближает, новую машину обходит кругом
    const nar = innerWidth < 861,
      lb = cc.lob || 0,
      m = tab == 'shop' ? cc.shop || MCAM.home : MCAM[tab] || MCAM.home,
      w = lb && tab != 'shop' ? [0.72, [0, 16.4, 16.4, 17.6][lb], 3.5, 0, 0.6, tab == 'net' ? 0.05 : 0.08, 0.05, [0, 0.09, 0.09, 0.08][lb]] : m,
      q = cc.sv || (cc.sv = w.slice()),
      vv = cc.svv || (cc.svv = [0, 0, 0, 0, 0, 0, 0, 0]),
      om = (tab == 'shop' ? 7.5 : 6.4) / (1 + 0.32 * Math.abs((w[0] ?? 0) - q[0])), // дальний облёт спокойнее
      e2 = 1 - Math.exp(-dt * 13);
    for (let i = 0; i < 8; i++) {
      // седьмое число сдвигает машину в свободную часть кадра: в настройках правая панель широкая
      const so = UI2?.setsOpen(),
        t = i == 7 && so ? 0.135 : i == 1 && so ? w[1] * 1.32 : (w[i] ?? (i == 5 ? 0.15 : 0)),
        x = (q[i] ?? 0) - t,
        k = Math.exp(-om * dt),
        a = (vv[i] + om * x) * dt;
      // пружина без качания: помнит скорость, поэтому новое окно на полпути не дёргает камеру
      vv[i] = (vv[i] - om * a) * k;
      q[i] = t + (x + a) * k;
    }
    for (const k of ['spin', 'tilt', 'zm']) {
      const z = k == 'zm' ? 1 : 0,
        v = cc[k + 'T'] ?? z;
      cc[k] = (cc[k] ?? z) + (v - (cc[k] ?? z)) * e2;
    }
    if (!calm) cc.a += dt * 0.22;
    cc.show = Math.max(0, (cc.show || 0) - dt);
    const u = cc.show / SHOWT,
      b = u * u * u, // облёт быстрый в начале и мягко останавливается
      G_ = pv.g,
      ex = Math.max(0, G_.L[0] - G_.L[1] - 4.8),
      hh = Math.max(0, G_.H - 1.4) * 0.5,
      a = c.yaw + q[0] + cc.spin + Math.sin(cc.a) * q[6] + b * 2.5,
      R = (q[1] + ex * 0.7 + hh * 1.6) * (nar ? 1.3 : 1) * cc.zm * (1 - b * 0.24),
      tz = q[3] > 0 ? q[3] * (G_.L[0] / 2.4) : q[3] * (G_.L[1] / -2.4),
      X = c.x + Math.sin(c.yaw) * tz,
      Z = c.z + Math.cos(c.yaw) * tz,
      Y = y + q[4] + hh,
      el_ = clamp(Math.atan2(q[2] - q[4], q[1]) + cc.tilt - b * 0.05, -0.08, 1.3);
    cam.position.set(X + Math.sin(a) * Math.cos(el_) * R, Math.max(Y + Math.sin(el_) * R, y + 0.22), Z + Math.cos(a) * Math.cos(el_) * R);
    cam.lookAt(X, Y, Z);
    lift_ = nar ? 0.2 : q[5];
    turn_ = nar ? 0 : q[7];
    cc.lf = (cc.lf || 0) + ((lb && tab != 'shop' ? 8 : 0) - (cc.lf || 0)) * (1 - Math.exp(-dt * 5)); // в комнате кадр шире: все машины между панелями
    fov = nar ? 46 : 36 + cc.lf;
  } else if (st == 'finish') {
    // после финиша камера держится рядом с машиной и меняет ракурс, в кусты и стены не попадает
    cc.tvT -= dt;
    const SH = [
        [2.55, 5.2, 0.55, 0.35, 46],
        [0.62, 5.6, 0.42, -0.1, 42],
        [1.9, 9.5, 3.4, 0.1, 44],
        [-0.5, 6.4, 1.1, 0.16, 40],
      ],
      an = (q, s, t) => c.yaw + s * (q[0] + q[3] * t * 0.55),
      ra = q => q[1] * (innerWidth > 860 ? 1.2 : 1) + (pv.g.L[0] - pv.g.L[1] - 4.8) * 0.6,
      // чужая машина между камерой и своей: такой ракурс не берём
      shut = (q, s, t) => {
        const dx = -Math.sin(an(q, s, t)),
          dz = -Math.cos(an(q, s, t)),
          l = ra(q);
        for (const o of [...(PL?.cars || []), ...(PL?.parked || []).filter(e => !e.off), ...riv]) {
          if (o === c || o.hid || o.out) continue;
          const x = o.x - c.x + dx * l,
            z = o.z - c.z + dz * l,
            f = x * dx + z * dz;
          if (f > (Math.abs(o.v) > 1 ? -12 : -3) && f < l - 1.6 && Math.abs(x * dz - z * dx) < 2.3) return true;
        }
        return false;
      };
    cc.shT = cc.init == 1 && shut(SH[cc.shot], cc.ss, cc.tw) ? (cc.shT || 0) + dt : 0;
    if (cc.init != 1 || cc.tvT < 0 || (cc.shT > 0.12 && cc.tw > 0.6)) {
      cc.shot = cc.init != 1 ? 0 : ((cc.shot || 0) + 1) % 4;
      cc.ss = Math.random() < 0.5 ? 1 : -1;
      for (let i = 0; i < 8 && shut(SH[cc.shot], cc.ss, 0); i++) {
        cc.ss = -cc.ss;
        if (i % 2) cc.shot = (cc.shot + 1) % 4;
      }
      cc.init = 1;
      cc.tvT = 4.6;
      cc.tw = cc.shT = 0;
      post.first = true;
    }
    cc.tw += dt;
    const L = 0, // крылья итогов стоят по обе стороны, машина остаётся посередине
      q = SH[cc.shot],
      a = an(q, cc.ss, cc.tw),
      R = ra(q);
    cam.position.set(c.x + Math.sin(a) * R, y + q[2] + (pv.g.H - 1.1) * 0.4, c.z + Math.cos(a) * R);
    cam.position.y = Math.max(cam.position.y, W.hAt(cam.position.x, cam.position.z) + 0.4);
    camIn(cam.position);
    const rx = Math.cos(a),
      rz = -Math.sin(a);
    cc.of = (cc.of || 0) + ((overT <= 0 ? L * 1.15 : 0) - (cc.of || 0)) * Math.min(1, dt * 2.5);
    const o = cc.of;
    cam.lookAt(c.x + rx * o, y + 0.55, c.z + rz * o);
    fov = q[4];
  } else if (camI == 0 || lookB()) {
    if (cc.init == 4) cc.init = 0;
    {
      const fl = (c.air || 0) > 0.12 ? 1 : 0;
      cc.fl = (cc.fl || 0) + (fl - (cc.fl || 0)) * Math.min(1, dt * (fl ? 2.6 : 4));
      if (cc.ly == null || !cc.init || snap || Math.abs(y - cc.ly) > 4) cc.ly = y;
      cc.ly += (y - cc.ly) * Math.min(1, dt * (fl ? 7 : 15));
      if (!calm && !lookB()) y = lerp(y, cc.ly, 0.62);
    }
    const vy = sp > 5 ? Math.atan2(c.vx, c.vz) : c.yaw;
    let e = vy - c.yaw;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    const ty = c.yaw + clamp(e, -0.7, 0.7) * 0.45 + clamp(c.steer * sp * 0.012, -0.16, 0.16);
    if (!cc.init || snap) {
      cc.yaw = ty;
      cc.init = 1;
      cc.ax = 0;
      post.first = true;
    }
    let q = ty - cc.yaw;
    q = Math.atan2(Math.sin(q), Math.cos(q));
    cc.yaw += q * Math.min(1, dt * (5.2 + Math.abs(q) * 3));
    cc.ax += (c.ax - cc.ax) * Math.min(1, dt * 4);
    const by = lookB() ? Math.PI : 0,
      yy = cc.yaw + by + (cc.ox || 0),
      a = Math.sin(yy),
      b = Math.cos(yy),
      GK = pv.g,
      R =
        (5.3 +
          (GK.L[0] - GK.L[1] - 4.5) * 0.55 +
          clamp(cc.ax * 0.05, -0.5, 0.55) +
          sp * 0.006 +
          (c.nosOn ? (c.nosM == 2 ? 0.45 : 0.2) : 0) +
          Math.min(1.4, (c.alt || 0) * 0.3) +
          (cc.fl || 0) * 0.75) *
        (cc.zoom || 1) *
        (OPT.cd || 1),
      far = Math.min(1, Math.abs(cc.ox || 0) * 1.4),
      el = clamp(cc.oy || 0, -0.2, 1.2),
      pt = -((c.f.ty || 0) + forkTy(c.f, c.d)) * (c.fwd || 1);
    cam.position.set(
      c.x - a * R * Math.cos(el),
      y + 1.72 - 0.2 * Math.min(1, sp / 62) + (GK.H - 1.1) * 0.62 + Math.sin(el) * R + pt * R * (by ? -1 : 1) * 0.8 * (1 - far),
      c.z - b * R * Math.cos(el),
    );
    cam.position.y = Math.max(cam.position.y, W.hAt(cam.position.x, cam.position.z) + 0.45);
    camIn(cam.position);
    {
      const L = 9 * (1 - far) * (1 - Math.min(1, Math.abs(el)));
      cam.lookAt(c.x + a * L, y + lerp(0.86 + (GK.H - 1.1) * 0.5, 0.62, far) - pt * 4 * (by ? -1 : 1) * (1 - far), c.z + b * L);
    }
    fov =
      55 +
      (OPT.cf || 0) +
      sp * 0.16 +
      Math.pow(sp / 80, 2) * 9 +
      (c.nosOn ? (c.nosM == 2 ? 11 : 6) : 0) +
      (c.mt > 0 && !c.ds ? 7 * Math.min(1, c.mt * 2) : 0);
    cc.rz = (cc.rz || 0) + (clamp(c.ay * 0.0011 + (c.ds ? c.ds * c.da * 0.05 : 0), -0.06, 0.06) - (cc.rz || 0)) * Math.min(1, dt * 3.5);
    if (!calm) cam.rotateZ(cc.rz);
  } else if (camI == 1) {
    loc(pv.g.eye[0], pv.g.eye[1] - (pv.g.lie ? 0 : 0.02), pv.g.eye[2] - (pv.g.lie ? 0 : 0.17), cam.position);
    cam.position.y += c.heave * 0.6;
    const h = v1.set(
      pv.g.eye[0] + clamp(-c.ay * -0.004, -0.05, 0.05) + c.steer * 0.9,
      pv.g.eye[1] - (pv.g.lie ? 0.05 : 0.55) - c.pitch * 1.2,
      6,
    );
    cam.up.copy(CU.setFromMatrixColumn(pv.root.matrixWorld, 1));
    cam.lookAt(pv.root.localToWorld(h));
    cam.up.set(0, 1, 0);
    fov = 60 + (OPT.cf || 0);
  } else {
    const F = camI == 2;
    loc(0, F ? pv.g.H + 0.05 : pv.g.R * 1.7, F ? 0.35 : pv.g.L[0] - 0.1, cam.position);
    cam.position.y += c.heave;
    cam.up.copy(CU.setFromMatrixColumn(pv.root.matrixWorld, 1));
    cam.lookAt(pv.root.localToWorld(v1.set(0, F ? 0.86 - c.pitch * 3 : 0.55 - c.pitch * 4, 12)));
    cam.up.set(0, 1, 0);
    fov = (F ? 60 : 58) + (OPT.cf || 0) + sp * 0.14;
  }
  if (camI && !lookB() && st != 'menu' && st != 'finish' && !c.wr && (cc.ox || cc.oy)) {
    cam.rotateOnWorldAxis(v1.set(0, 1, 0), cc.ox || 0);
    cam.rotateX(-(cc.oy || 0) * 0.8);
  }
  if (!calm && st == 'race') {
    const t = U.time.value * 13,
      m =
        (sp * sp * 0.0000025 + c.bump * 0.0045 + shake * 0.035 + (c.nosOn ? (c.nosM == 2 ? 0.0075 : 0.0032) : 0)) *
        (camI == 1 ? 0.7 : 1) *
        (OPT.shk ?? 1);
    cam.rotateX(noise(t, 1) * m);
    cam.rotateY(noise(t, 31) * m * 0.7);
    cam.rotateZ(noise(t, 71) * m * 0.8);
  }
  if (cc.fk > 0.02) {
    fov += cc.fk;
    cc.fk *= Math.exp(-dt * 3.4);
  }
  cc.fov += (fov - cc.fov) * (snap || snapF || st != 'race' ? 1 : Math.min(1, dt * 5));
  if (Math.abs(cam.fov - cc.fov) > 0.01) {
    cam.fov = cc.fov;
    cam.updateProjectionMatrix();
  }
  const inn = st != 'menu' && st != 'finish' && !lookB() && !c.wr && !KC && cc.init != 4;
  inn_ = inn && camI > 0;
  const hide = inn && (camI == 2 || camI == 3);
  pv.body.visible = !hide;
  pv.wheels.forEach(w => (w.g.visible = !hide && !w.gone));
  {
    const ck = inn && camI == 1;
    (pv.glassA || []).forEach(g => (g.visible = !ck));
    pv.drv.visible = !ck;
    pv.hlm.visible = !ck && !pv.hOff;
  }
  pv.flame.visible = pv.flame.visible && !hide;
  if (st == 'menu' && pv.mz.value < 0) {
    pv.mz.value = 0;
    pv.mzv = 2;
  }
  {
    const i4 = st == 'grid' && cc.init == 4;
    if (i4 !== intro_) {
      intro_ = i4;
      document.body.classList.toggle('intro', i4);
    }
  }
  cam.near = camI == 1 && inn ? 0.05 : 0.15;
  post.fin.uniforms.ck.value = camI == 1 && inn ? 1 : 0;
  CKP.value = camI == 1 && inn ? 1 : 0;
  {
    // на финише справа таблица: сдвигаем кадр, чтобы машина была посередине свободной части
    const k = st == 'finish' && !$('over').hidden && innerWidth > 860 ? 0.03 : 0;
    side_ += (k - side_) * (k ? Math.min(1, dt * 3) : 1);
    if (st != 'menu') lift_ = 0;
    else side_ = turn_;
    if (Math.abs(side_) > 0.002 || lift_ > 0.002) cam.setViewOffset(1000 * cam.aspect, 1000, 1000 * cam.aspect * side_, 1000 * lift_, 1000 * cam.aspect, 1000);
    else if (cam.view?.enabled) cam.clearViewOffset();
  }
  cam.updateMatrixWorld();
}
let side_ = 0,
  turn_ = 0,
  lift_ = 0;
const CU = new T.Vector3();
let dead_ = false,
  clH = 0,
  inn_ = false,
  intro_ = false;
function camIn(p) {
  if (trk.free) {
    const c = P.wr || KC ? cc.p : P,
      h = p.y - trk.gy(p.x, p.z),
      k = trk.gr.see(c.x, c.z, p.x, p.z, Math.max(0, h - 0.9)),
      t = Math.max(0.16, k < 1 ? k - 0.06 : 1);
    cc.oc = t < (cc.oc ?? 1) ? t : Math.min(1, (cc.oc ?? 1) + (t - (cc.oc ?? 1)) * 0.07);
    if (cc.oc < 0.995) {
      p.x = c.x + (p.x - c.x) * cc.oc;
      p.z = c.z + (p.z - c.z) * cc.oc;
      p.y += (1 - cc.oc) * 1.1;
    }
    p.y = Math.max(p.y, trk.gy(p.x, p.z) + trk.plat(p.x, p.z, (KC ? 0 : P.alt || 0) + 1) + 0.5);
    const cy = trk.gr.ceil(p.x, p.z);
    if (cy < 9) p.y = Math.min(p.y, trk.gy(p.x, p.z) + cy + 0.9);
    return;
  }
  const l = locate(trk, p.x, p.z, P.s),
    f = frame(trk, l.s, clF),
    w = (l.d > 0 ? f.wl : f.wr) - 0.75;
  if (Math.abs(l.d) > w && Math.abs(l.d) < w + 30) {
    const d = Math.sign(l.d) * w - l.d;
    p.x += f.tz * d;
    p.z -= f.tx * d;
    p.y = Math.max(p.y, groundY(f, l.d + d) + 0.8);
  }
}
const clF = {};
{
  let id = null,
    X = 0,
    Y = 0;
  cv.style.cursor = 'grab';
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    if (st == 'menu' || id != null) return;
    id = e.pointerId;
    X = e.clientX;
    Y = e.clientY;
    cc.drag = true;
    cv.style.cursor = 'grabbing';
    try {
      cv.setPointerCapture(id);
    } catch {}
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    cc.ox = (cc.ox || 0) - (e.clientX - X) * 0.0065;
    cc.oy = clamp((cc.oy || 0) + (e.clientY - Y) * 0.005, -0.2, 1.2);
    cc.ox = Math.atan2(Math.sin(cc.ox), Math.cos(cc.ox));
    X = e.clientX;
    Y = e.clientY;
  });
  const up = e => {
    if (e.pointerId !== id) return;
    id = null;
    cc.drag = false;
    cc.hold = 1.1;
    cv.style.cursor = 'grab';
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener(
    'wheel',
    e => {
      if (st == 'menu') return;
      e.preventDefault();
      cc.zoom = clamp((cc.zoom || 1) * Math.exp(e.deltaY * 0.001), 0.7, 2.2);
    },
    { passive: false },
  );
}
const FC = [
    [0.92, 1, 0.0],
    [-0.92, 1, 0.0],
    [0.92, 0, 0.0],
    [-0.92, 0, 0.0],
  ],
  fq = new T.Vector3();
function gndAt(c, x, z) {
  const f = c.f;
  if (trk.free) {
    const g = trk.gy(x, z),
      p = c.alt > 0.05 || c.br ? trk.plat(x, z, c.alt || 0) : 0;
    return g + Math.max(p, c.br || !(c.alt > 0.04) ? 0 : rampTo(f, x, z));
  }
  const e = (x - f.x) * f.tz - (z - f.z) * f.tx;
  return groundY(f, e) + (c.alt > 0.04 ? rampTo(f, x, z) : 0);
}
const rampTo = (f, x, z) => {
  const u = (x - f.x) * f.tx + (z - f.z) * f.tz,
    e = (x - f.x) * f.tz - (z - f.z) * f.tx;
  return ramp(trk, (((f.s + u) % trk.L) + trk.L) % trk.L, e);
};
function fit(c, V, dt) {
  if (c.wr || c.hid || !V || c.rf) {
    if (V) V.ft = 0;
    return;
  }
  const R = V.root,
    D = camD(R.position.x, R.position.z);
  if (D > 130) return;
  const L = V.g.L,
    h = V.g.hubs,
    air = (c.alt || 0) > 0.35 || c.rl || c.fp;
  let need = 0;
  R.updateMatrix();
  // колёса, нос, корма, а в кувырке ещё и крыша
  const pt = (x, y, z, m) => {
    fq.set(x, y, z).applyMatrix4(R.matrix);
    need = Math.max(need, gndAt(c, fq.x, fq.z) + m - fq.y);
  };
  for (const q of h) pt(q[0], 0, q[1], -0.02);
  for (const s of [-0.85, 0.85]) {
    pt(s, 0.1, L[0] - 0.15, 0.02);
    pt(s, 0.14, L[1] + 0.15, 0.02);
    if (c.rl || c.fp) {
      pt(s * 0.9, V.g.H - 0.1, 0.6, 0.03);
      pt(s * 0.9, V.g.H - 0.1, -1, 0.03);
      pt(s * 1.1, 0.6, 0, 0.03);
    }
  }
  need = Math.min(need, air ? 1.5 : 0.45);
  V.ft =
    need > (V.ft || 0)
      ? need - (V.ft || 0) > 0.22
        ? need
        : Math.min(need, (V.ft || 0) + dt * 2.4)
      : Math.max(need, (V.ft || 0) - dt * 1.4);
  if (V.ft > 0.001) R.position.y += V.ft;
}
function syncAll(first, dt = 0) {
  CarView.cp = cam.position;
  CarView.me = pv;
  CarView.work(views);
  for (const c of [P, ...riv]) {
    const v = c === P ? pv : views[c.vi + 1];
    if (!v || !BX) continue;
    if (c.fan > 0 && !c.wr) {
      if (!v.fn) {
        v.fn = 1;
        v.setFar(false);
        BX.holo(v, 1);
      }
    } else if (v.fn) {
      v.fn = 0;
      BX.holo(v, 0);
      v.mz.value = 0.1;
      v.mzv = 2.6;
    }
  }
  pv.sync(P, yOf(P), P.f, first, dt);
  if (st != 'menu') {
    fit(P, pv, dt);
    JT?.pose(P, pv, dt, camI == 1 || camI == 2 || camI == 3 ? 0.4 : 1);
  }
  if (st != 'menu' || first)
    riv.forEach(c => {
      const v = views[c.vi + 1];
      if (c.hid) {
        v.root.visible = false;
        return;
      }
      v.sync(c, yOf(c), c.f, first, dt);
      if (v.pool?.visible) lay(v);
      if (st != 'menu') {
        fit(c, v, dt);
        JT?.pose(c, v, dt);
      }
      if (st != 'menu')
        v.root.visible = v.mz.value > -0.02 && !(c.ghost > 0 && !(c.fan > 0) && v.mz.value > 1.2 && Math.sin(c.ghost * 26) > 0.8); // неуязвимость: короткое мерцание, а не пропажа на полсекунды
      BX && BX.trail(c, v, dt);
    });
  if (st != 'menu') {
    pv.root.visible = !(st == 'race' && P.ghost > 0 && !(P.fan > 0) && !KC && pv.mz.value > 1.2 && Math.sin(P.ghost * 26) > 0.8);
    BX && BX.trail(P, pv, dt);
  }
}
let face = 0,
  cfT = 0,
  shT = 0,
  shF = 0;
function cubeFace(i) {
  const n = U.nearR.value;
  U.nearR.value = 0;
  cube.position.set(P.x, yOf(P) + 0.75, P.z);
  cube.updateMatrixWorld(true);
  sky.position.copy(cube.position);
  sky.updateMatrixWorld();
  U.cam.value.copy(cube.position);
  r.setRenderTarget(cubeRT, i);
  r.clear();
  U.dynK.value = 0;
  PK.full(true);
  r.render(scene, cube.children[i]);
  PK.full(false);
  U.dynK.value = 1;
  U.nearR.value = n;
}
const d3 = new T.Vector3();
function draw() {
  SK.tick();
  FAST.sync();
  SF?.draw();
  AR?.draw(cam);
  if (BX) BX.draw(cam, st == 'menu' ? [] : [P, ...riv], vOf, P, inn_);
  RN.draw();
  GS.draw();
  SG?.show(st != 'menu');
  FXL.on = st != 'menu' || SC?.on == 'go' || RN.on || pv.fire > 0.01; // в меню слой нужен только ради огня из труб
  FXL.show = !!KC || !!P.wr;
  FXL.foc = (KC ? KC.c : P).wr?.p || null;
  FXL.nk = FXL.show || st == 'finish' ? 0.35 : 1;
  const FO = KC ? KC.c : P;
  const D = U.sun.value;
  if (st == 'menu' || SC?.hero()) {
    /* витринный свет на машину в меню и на показах старта и финиша */ const e = pv.root;
    spot.visible = true;
    const u = (cc.show || 0) / SHOWT, // новая машина: луч обходит кузов и гаснет
      s = v1.copy(cam.position).sub(e.position).setY(0).normalize();
    spot.intensity = (NIGHT ? 62 : T0d == 1 ? 44 : 1) + 190 * Math.sin(Math.PI * u) ** 2;
    if (u > 0) s.applyAxisAngle(UPV, -2.6 * u);
    spot.position.copy(e.position).addScaledVector(s, 6.5);
    spot.position.y += 5.2;
    spot.target.position.copy(e.position);
    spot.target.position.y += 0.4;
    spot.target.updateMatrixWorld();
    spot.updateMatrixWorld();
    mnL = 1;
  } else if (FXL.foc && st == 'race') {
    // показ сбитого и своей гибели: тот же свет идёт от камеры на разбитую машину, иначе ночью это чёрное пятно, а свои фары слепят в объектив
    const p = FXL.foc,
      s = v1.copy(cam.position).sub(spot.target.position.set(p[0], p[1] + 0.3, p[2])).setY(0);
    spot.visible = true;
    spot.intensity = [14, 30, 74, 62][T0d] ?? 60;
    spot.position.copy(spot.target.position).addScaledVector(s.normalize(), 6);
    spot.position.y += 2.6;
    spot.target.updateMatrixWorld();
    spot.updateMatrixWorld();
    mnL = 1;
  } else if (mnL) {
    mnL = 0;
    todSet();
  }
  if (spot.visible && !mnL) {
    const e = pv.root;
    // лампа выше настоящих фар: с высоты капота свет скользил вдоль дороги, и асфальт впереди оставался чёрным
    spot.position.copy(e.localToWorld(v1.set(0, 4.4, pv.g.L[0] - 0.4)));
    spot.target.position.copy(e.localToWorld(v1.set(0, 0.0, 21)));
    spot.target.updateMatrixWorld();
    spot.updateMatrixWorld();
  }
  cam.getWorldDirection(d3);
  // карта теней едет вместе с машиной, с привязкой к текселю
  const fw = KC ? 3 : st == 'race' ? 26 : 4,
    cx = FO.x + d3.x * fw,
    cz = FO.z + d3.z * fw,
    q = ((SHD.near.half * 2) / Q.sh) * 8;
  sA.target.position.set(Math.round(cx / q) * q, Math.round(yOf(FO) / q) * q, Math.round(cz / q) * q);
  sA.position.copy(sA.target.position).addScaledVector(D, 200);
  sA.target.updateMatrixWorld();
  sA.updateMatrixWorld();
  {
    const f = FO.f;
    if (f && f.tx != null) {
      U.rdP.value.set(f.x, trk.gy ? trk.gy(f.x, f.z) : f.y, f.z, f.s);
      U.rdT.value.set(f.tx, f.tz, CITY ? 0 : trk.land.lamp ? 1 : 2, 0);
    }
  }
  W.update(cam.position, d3.x, d3.z);
  SO?.draw(cam.position);
  for (const o of none) o._sk = o.count === 0;
  PK.view(cam, sA.target.position, LOW ? -1e9 : SHD.near.half * 1.42);
  // места всех предметов считаем один раз за кадр, а не заново для отражений, теней и самой картинки
  scene.matrixWorldAutoUpdate = scene.matrixAutoUpdate = scene.matrixWorldNeedsUpdate = false; // сцена сама не движется, иначе она заставляет пересчитать всё
  CarView.race = st != 'menu';
  for (const v of views) if (v.root.visible && !v.fn) v.detail(v.root.position.distanceTo(cam.position));
  scene.updateMatrixWorld();
  const lw = LOW ? LVL[Math.max(0, qi)] : null;
  if ((cfT = (cfT + 1) % (lw ? lw.cf : ci ? 6 : qi > 0 ? 4 : NIGHT ? 2 : 3)) == 0) if (LOW || !(NIGHT && ++cfN & 1)) cubeFace((face = (face + 1) % 6));
  sky.position.copy(cam.position);
  sky.updateMatrixWorld();
  U.cam.value.copy(cam.position);
  if (!CITY && Math.hypot(cam.position.x - sB.target.position.x, cam.position.z - sB.target.position.z) > 330) farSun(cam.position.x + cam.matrixWorld.elements[8] * -200, cam.position.z + cam.matrixWorld.elements[10] * -200);
  if (sB.shadow.needsUpdate) {
    const vis = views.map(v => v.root.visible);
    for (const v of views) v.root.visible = false;
    r.shadowMap.needsUpdate = true;
    r.setRenderTarget(post.rt);
    PK.wide(cam.position.x, cam.position.z, 1e9, () => r.render(scene, cam));
    views.forEach((v, i) => (v.root.visible = vis[i]));
    sB.shadow.needsUpdate = false;
  }
  CarView.mq = 0;
  shF ^= 1;
  lowS = LOW;
  r.shadowMap.needsUpdate = lw ? (shT = (shT + 1) % lw.sh) == 0 || cc.init != 1 : !ci || !!shF || cc.init != 1;
  const u = post.fin.uniforms;
  let n = 0;
  for (const v of views) {
    if (!v.root.visible || !u.mb.value) continue; // без смаза места машин не нужны
    const a = v.root.position;
    if (n >= post.NB || (v !== pv && a.distanceTo(cam.position) > 120)) continue;
    u.bi.value[n].copy(v.root.matrixWorld).invert();
    u.bp.value[n].copy(v.prev);
    n++;
  }
  u.nb.value = n;
  u.time.value = U.time.value;
  const nzT = P.nosOn && !calm ? (P.nosM == 2 ? 0.5 : 0.25) * Math.min(1, (OPT.mbl ?? 0.4) * 1.6) : 0;
  u.nz.value += (nzT - u.nz.value) * 0.12;
  if (u.nz.value < 0.01 && !nzT) u.nz.value = 0;
  const dd = !!P.wr && st == 'race';
  if (dd !== dead_) {
    dead_ = dd;
    document.body.classList.toggle('dead', dd);
  }
  {
    const f = dd && !calm ? 1 - sstep(2.86, 3.08, P.wrT) : 1;
    u.fade.value = f < u.fade.value ? f : Math.min(f, u.fade.value + 0.14); // возвращение видно с первых кадров: машина собирается из света
  }
  {
    const q = u.tint.value;
    if (dd) q.set(tnC.r, tnC.g, tnC.b, q.w + (0.09 - q.w) * 0.1); // лёгкий оттенок оружия, а не пелена на весь кадр
    else q.w = q.w > 0.01 ? q.w * 0.85 : 0;
  }
  const sT = dd ? 0.94 : CITY ? 1.03 : 1.04;
  u.sat.value += (sT - u.sat.value) * 0.08;
  post.render(scene, cam);
  if (st == 'grid' || st == 'race') FCS.step();
  lowS = 0;
  HU?.draw();
}

// ---------- приборы
let HU = null,
  hudT = 0;
const save = () => store.set('opt2', OPT);
// окна меню и мастерская рисуются в menu.js и shop.js, здесь только то, от чего зависит заезд
let tab = 'home',
  MENU = null,
  SHOP = null;
const carUI = () => MENU?.cars(),
  taskUI = () => MENU?.tasks(),
  netUI = () => MENU?.net(),
  upUI = () => {
    MENU?.cash();
    MENU?.hub();
  },
  hint = t => MENU?.note(t),
  // первая ступень каждой главы открыта сразу, дальше по порядку
  wayOpen = i => i == 0 || (CAREER[i].map | 0) != (CAREER[i - 1].map | 0) || !!CAR_[i - 1];
// заезд на другой карте или с другой графикой: игра перезапускается и сама выезжает на старт
function travel(it, map) {
  OPT.map = OPT.dmap = map;
  save();
  try {
    sessionStorage.setItem('pk_go', JSON.stringify({ v: 2, t: Date.now(), by: Acc.name || '', map, ...it }));
  } catch {}
  SC.cover(() => location.reload(), trackOf(map).n, OPT.q != Q0 ? 'Включаю новую графику' : 'Загружаю карту', 9e3);
}
function travelIn(s) {
  let q = null;
  try {
    q = JSON.parse(s);
  } catch {}
  if (typeof q == 'number') q = { stage: q }; // записка прежней версии
  if (!q || typeof q != 'object') return null;
  const i = q.stage,
    way = i != null;
  if (way && !(CAREER[i] && wayOpen(i))) return null;
  if (way) OPT.stage = i;
  q.ok = q.v == 2 && Date.now() - q.t < 6e5 && q.t <= Date.now() + 1e3 && q.by == (Acc.name || '') && q.map == OPT.map && (!way || (CAREER[i].map | 0) == OPT.map) && hasCar(OPT.car);
  if (q.ok && !way) MENU.flow.put({ ...q.set, map: OPT.map });
  return q;
}
function headUI() {
  if (st != 'menu' && CUR?.net) return; // гонка с друзьями уже идёт: меню её настройки не трогает
  CUR = tab == 'way' ? CAREER[OPT.stage] : null;
  M = MODES[CF('mode')];
  MENU?.head();
}
function tabTo(t) {
  if (t != tab && st == 'menu' && window.ready) snd.UIS.tab();
  tab = t;
  MENU.show(t);
}
// ---------- время суток
function setPost() {
  const f = post.fin.uniforms;
  f.exp0.value = (setPost.e || 1.32) * (OPT.bri ?? 1);
  f.mb.value = calm || LOW ? 0 : (OPT.mbl ?? 1);
  f.bk.value = (setPost.b || 0.16) * (OPT.blm ?? 1);
}
// дальняя карта теней: город накрыт одной, на открытой карте она переезжает за камерой
function farSun(x, z) {
  sB.target.position.set(x, 0, z);
  sB.position.copy(sB.target.position).addScaledVector(U.sun.value, 1700);
  sB.target.updateMatrixWorld();
  sB.updateMatrixWorld();
  sB.shadow.needsUpdate = true;
}
// 0 день, 1 закат, 2 ночь, 3 сумерки. Сумерки и ночь: мокрый блеск, огни улицы, зарево над крышами
function todSet() {
  const n = CF('tod'),
    w = RN?.wx || 0,
    D = [
      [0.94, 0.95, 0.96],
      [1.06, 0.6, 0.4],
      [0.022, 0.038, 0.078],
      [0.105, 0.14, 0.25],
    ][n];
  U.tod.value.set(...D);
  if (w) D.forEach((v, i) => (D[i] = v * [0.62, 0.6, 0.85, 0.85][n])); // под тучами свет слабее
  const Z = todOf(n, w);
  if (SK.set(n, 0, w)) {
    // солнце переехало: тени на всю трассу и свет неба считаем заново
    farSun(...(CITY ? W.c : [cam.position.x, cam.position.z]));
    scene.environment = SK.env.texture;
  }
  for (const l of [sA, sB]) {
    l.color.setRGB(...Z.lc);
    l.intensity = Z.li;
  }
  scene.environmentIntensity = Z.ei[CITY ? 0 : 1];
  U.amb.value.set(...(CITY ? [Z.amb, 22] : [0.5 + Z.amb * 0.5, 9]), 0, 0);
  U.ambG.value.set(...Z.ag);
  U.cl.value.z = Z.cl[CITY ? 0 : 1];
  U.smk.value.set(...Z.sm);
  post.ray = Z.ray;
  post.vl.set(...Z.lc).multiplyScalar(Z.li * Z.vl);
  U.fk.value.set(...Z.fk);
  setPost.e = Z.ex;
  setPost.b = Z.bl;
  setPost();
  // лампу не выключаем, а гасим: число ламп зашито в шейдеры, и смена пересобирала бы их все прямо в гонке
  spot.visible = true;
  spot.intensity = n < 2 ? 0 : (n == 3 ? 78 : 118) * (CITY ? 0.75 : n == 2 && !trk.land.lamp ? 2.2 : 1.6); // на открытых картах фонарей нет: дорогу, обочину и деревья показывают только фары
  U.night.value = (w ? [CITY ? 0.42 : 0.2, 0.58, 1, 0.9] : [0, 0.42, 1, 0.86])[n]; // в дождь и днём горят фонари, витрины и вывески
  U.wet.value = w ? 0.95 : [0, 0.2, 0.68, 0.72][n];
  if (w) RN.amb.set(...Z.rn);
  scene.fog.density = Z.fog[CITY ? 0 : 1];
  const f = post.fin.uniforms;
  f.grd.value.set(...Z.grd);
  f.grc.value.set(...Z.grc);
  f.grh.value.set(...Z.grh);
  // слабые цвета, сильные цвета, затемнение к краям и в углах
  f.vib.value.set(...Z.vib);
  f.csK.value = Z.cs;
  post.ex.uniforms.key.value = Z.key;
  post.ex.uniforms.lim.value = Z.lm ?? 0.3;
  W.night?.(U.night.value);
  for (const v of views) if (v.pool) v.pool.visible = n >= 2;
  NIGHT = n >= 2;
  if (T0d !== n || T0w !== w) {
    T0d = n;
    T0w = w;
    for (let i = 0; i < 6; i++) cubeFace(i);
  }
}
let T0d = 0,
  T0w = 0;
// погоду сменили в меню: показываем сразу, выпавшую случайно тоже
function wetSet() {
  if (RN && st == 'menu') RN.set(RN.pick(CF('wet')));
  todSet();
}
let mnL = 0,
  NIGHT = false,
  cfN = 0,
  qs0 = 0;
// снимки машин для карточек: делаются один раз в мастерской
async function thumbsMake(only = []) {
  const was = OPT.car,
    mb = post.fin.uniforms.mb.value;
  post.fin.uniforms.mb.value = 0;
  for (const [i, e] of [...$('xcars').children].entries()) {
    const n = CARS.indexOf(LIVE[i]);
    if ((only.length && !only.includes(CARS[n].id)) || !(await GAR.bring(n))) continue;
    GAR.tidy(n);
    pickCar(n);
    syncAll(1);
    const g = pv.g,
      y = yOf(P),
      a = P.yaw + 0.86,
      R = 8.2 + (g.L[0] - g.L[1] - 4.4) * 1.4 + (g.H - 1.1) * 1.6;
    cam.position.set(P.x + Math.sin(a) * R, y + 1.5, P.z + Math.cos(a) * R);
    cam.lookAt(P.x, y + g.H * 0.42 - 0.42, P.z);
    cam.fov = 21.5;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    for (let k = 0; k < 6; k++) cubeFace(k);
    draw();
    syncAll(1);
    draw();
    const c = e.querySelector('canvas'),
      x = c.getContext('2d'),
      W = cv.width,
      H = cv.height,
      w = Math.min(W, (H * c.width) / c.height),
      h = (w * c.height) / c.width;
    x.drawImage(cv, (W - w) / 2, (H - h) / 2, w, h, 0, 0, c.width, c.height);
  }
  post.fin.uniforms.mb.value = mb;
  pickCar(was);
  syncAll(1);
  post.first = true;
  camUpdate(0, 1);
  carUI();
}
// трасса на карточках карьеры и режимов: янтарные точки это трамплины
// схема всей трассы тем же светом, что карта в гонке: короткие пути жёлтым, трамплины и старт чертой. Точки линии остаются в c.pts (доли от размера): по ним летают искры
function trackMap(c) {
  const x = c.getContext('2d'),
    W = c.width,
    pad = W * 0.07,
    u = W / 19,
    [a, b] = [Math.min(...trk.x), Math.max(...trk.x)],
    [e, d] = [Math.min(...trk.z), Math.max(...trk.z)],
    k = (W - pad * 2) / Math.max(b - a, d - e),
    ox = (W - (b - a) * k) / 2,
    oy = (W - (d - e) * k) / 2,
    m = (X, Z) => [W - ox - (X - a) * k, W - oy - (Z - e) * k],
    bar = (s, h, col, w) => {
      const f = frame(trk, s, {});
      x.strokeStyle = col;
      x.lineWidth = w * u;
      x.beginPath();
      x.moveTo(...m(f.x + (f.tz * h) / k, f.z - (f.tx * h) / k));
      x.lineTo(...m(f.x - (f.tz * h) / k, f.z + (f.tx * h) / k));
      x.stroke();
    };
  if (trk.free && trk.gr?.BR)
    for (const q of trk.gr.BR)
      glowLine(x, x => {
        for (let i = 0; i <= q.n; i += 4) x[i ? 'lineTo' : 'moveTo'](...m(q.pts[i][0], q.pts[i][1]));
      }, u, 0.42, [255, 176, 0], '#ffe27a');
  glowLine(x, x => {
    for (let i = 0; i <= trk.N; i += 3) x[i ? 'lineTo' : 'moveTo'](...m(trk.x[i % trk.N], trk.z[i % trk.N]));
    x.closePath();
  }, u, 0.78);
  for (const r of trk.ramps) bar(r.s, 0.42 * u, '#ff7cf4', 0.2);
  bar(0, 0.95 * u, '#fff', 0.34);
  c.pts = Array.from({ length: 60 }, (_, i) => m(trk.x[((i * trk.N) / 60) | 0], trk.z[((i * trk.N) / 60) | 0]).map(v => v / W));
}
function ui() {
  // одно окно в игру для настроек, меню и мастерской
  const UX = {
    SMP,
    OPT,
    CARS,
    save,
    cc,
    r,
    cam,
    DEFS,
    get P() {
      return P;
    },
    hint,
    LIVE,
    MODES,
    CAREER,
    TASKS,
    EXTRA,
    PAINT,
    BASE,
    UPS,
    UPM,
    upCost,
    NET,
    snd,
    upOf,
    upsOf: id => k => (UPG[id] || {})[k] || 0,
    ride,
    fxNow,
    // числа машины как в паспорте вместе с тем, что уже куплено и стоит на ней
    real(i, st) {
      const c = CARS[i],
        Z = c.rl;
      if (!Z) return null;
      const no = () => 0,
        b = ride(no, no, c.ph, c.id),
        n = ride(this.upsOf(c.id), no, c.ph, c.id, fxNow(c, st)),
        p = n.power / b.power;
      return { hp: Z[0] * p * (n.kgT / Z[1]), kg: n.kgT, s: Z[2] / p ** 0.7, v: Z[3] * Math.cbrt((p * b.drag) / n.drag), dr: Z[4] };
    },
    nextCar,
    // куда идёт выбор: новая машина ещё едет к витрине, а имя и числа уже её
    want: () => WANT ?? OPT.car,
    near: () => window.__test || GAR?.near(MENU.around()), // открыли гараж: соседние машины едут заранее
    // машина куплена или была всегда: у прежних шести цены нет
    has: hasCar,
    buyCar(i) {
      const c = CARS[i];
      if (hasCar(i)) return true;
      if (CASH < c.pr) return false;
      pay(c.pr);
      (OPT.have ||= []).push(c.id);
      OPT.last = i;
      save();
      snd.start();
      return true;
    },
    // ушли из гаража, не купив: на витрину возвращается своя
    backCar() {
      if (!hasCar(WANT ?? OPT.car)) this.pick(CARS[OPT.last] && !CARS[OPT.last].off && hasCar(OPT.last) ? OPT.last : 0);
    },
    nset,
    nsetTo,
    nby: () => nBy,
    myName,
    wayOpen,
    tabTo,
    drv: DRV,
    time: fmt,
    // сразу в заезд нужного режима: из испытаний дня
    goMode(i) {
      OPT.mode = i;
      save();
      headUI();
      MENU.flow.go();
    },
    travel,
    gfx: () => OPT.q != Q0, // выбрана другая графика: её видно только после перезапуска
    head: headUI,
    fmt: FMT,
    map: trackMap,
    neonPrice: 300,
    get pv() {
      return pv;
    },
    get gl() {
      return gl;
    },
    scene,
    U,
    post,
    // мышь больше не держит машину: ракурс возвращается к своему по короткой дороге
    face() {
      cc.spin = Math.atan2(Math.sin(cc.spin || 0), Math.cos(cc.spin || 0));
      cc.spinT = cc.tiltT = 0;
      cc.zmT = 1;
    },
    inMenu: () => st == 'menu',
    cash: () => CASH,
    own: () => Acc.own,
    acc: () => Acc.name,
    account: () => ACC.open(),
    accClose: () => ACC.close(),
    book: k => BOOK.open(k),
    bookClose: () => BOOK.close(),
    done: () => DONE,
    stat: () => STAT,
    stars: () => STARS,
    career: () => CAR_,
    mainId: () => OPT.main || CARS[0].id,
    sty: real => UI2.styleOf(CARS[OPT.car], real),
    over: o => UI2.over(o),
    setName: v => store.set('nick', v),
    payDraw: () => PAY?.draw(),
    track: () => [
      ['Трасса', (trk.L / 1000).toFixed(1).replace('.', ',') + ' км'],
      ['Трамплины', trk.ramps.length],
      ['Лучший круг', bestS ? fmt(bestS) : 'нет'],
    ],
    // it: намерение от главной кнопки (flow.js), годится один раз. Без него заезда нет
    launch(it) {
      if (!it || it.used || st != 'menu') return;
      SHOP.drop();
      if (WANT != null) return void GAR.bring(WANT).then(() => (WANT == null ? this.launch(it) : MENU.flow.done())); // машина ещё въезжает
      it.used = 1;
      snd.start();
      {
        // свободный заезд: часть мест занимают новые машины. Файлы едут, пока идёт отъезд и опущена шторка
        const m = MODES[OPT.mode] || MODES[0];
        GAR.line(CUR || m.id == 'hunt' || (m.id == 'duel' && Math.random() < 0.5) ? [] : GAR.pick(OPT.car, m.id == 'duel' ? 1 : m.id == 'race' ? OPT.rv : 7));
      }
      const m = CUR ? MODES[CUR.mode] : MODES[OPT.mode] || MODES[0];
      const go = () => {
          GAR.apply();
          settle(pv);
          grid();
          mode('grid');
          MENU.flow.done();
        },
        nm = [CUR ? CUR.n : m.n, CUR ? CUR.t : m.sub];
      // первый запуск, а игрок уже жмёт «Гонка»: отъезда не показываем, шторка с честной полоской ждёт, пока досчитается остальное
      if (!BG.done) SC.cover(go, ...nm);
      else SC.launch(go, ...nm);
    },
    openSets: () => UI2.openSets(),
    closeSets: () => UI2.closeSets(),
    photo: (on = 1) => UI2.photo(on),
    how: () => TUT.open(0),
    howClose: () => TUT.close(),
    y: yOf,
    floor: (x, z) => W.hAt(x, z),
    upUI: () => upUI(),
    blur: v => {
      if (v) setPost();
      else post.fin.uniforms.mb.value = 0;
    },
    frame: () => {
      UI2.ph.cam();
      r.info.reset();
      draw();
    },
    pausedNow: () => paused,
    setPaused: v => {
      paused = v;
      last = performance.now();
    },
    refund: n => pay(-n), // деньги за деталь, которой в продаже больше нет
    spend(n) {
      pay(n);
      snd.start();
    },
    buyUp(k, n) {
      const id = CARS[OPT.car].id;
      this.spend(n);
      (UPG[id] || (UPG[id] = {}))[k] = upOf(k) + 1;
      store.set('ups', UPG);
      stat('ups', 1);
      tune();
      MENU.cars();
    },
    // сменить машину: примерка снимается, по экрану пробегает свет, новая машина приседает на подвеске, камера обходит её
    pick(i) {
      SHOP.drop();
      WANT = i;
      if (!GAR.here(i)) {
        // имя и числа меняются сразу, сама машина въедет, когда её файл прочитан и всё готово к показу
        carUI();
        return GAR.bring(i).then(ok => {
          if (WANT !== i) return;
          if (ok) return this.pick(i);
          WANT = null;
          carUI();
          hint('Не удалось открыть машину ' + CARS[i].name);
        });
      }
      WANT = null;
      GAR.seen.set(i, performance.now());
      if (hasCar(i)) OPT.last = i;
      MENU.sweep();
      SC.UIS.whoosh(0.35);
      SC.rev(0.3, 6400, 1.9);
      SC.flash(0.4);
      pickCar(i);
      save();
      syncAll(1);
      post.first = true;
      if (!calm) cc.show = SHOWT;
      carUI();
      headUI();
      GAR.tidy(i);
      if (!window.__test) GAR.near(MENU.around());
    },
    setMain() {
      OPT.main = CARS[OPT.car].id;
      save();
      SC.flash(0.25);
      setTimeout(() => SC.flash(0.25), 420);
      hint(CARS[OPT.car].name + ' теперь основная, с неё начинается игра');
    },
    // краска гаража: свой цвет и покрытие из мастерской снимаются
    paint(i) {
      const id = CARS[OPT.car].id;
      OPT.cols[id] = i;
      const q = OPT.sty?.[id];
      if (q) {
        q.col = null;
        q.fin = -1;
      }
      save();
      if (pv.p1.iridescence) {
        pv.p1.iridescence = 0;
        pv.p1.needsUpdate = true;
      }
      this.restyle();
      carUI();
      SHOP.paint();
    },
    // друзьям в комнате показываем то, что стоит на самом деле
    tell() {
      clearTimeout(ui.t);
      ui.t = setTimeout(() => NET.R?.presence({ col: myCol(), sty: mySty() }).catch(() => {}), 250);
    },
    neonOwned: id => !!(UPG[id || CARS[OPT.car].id] || {}).g,
    buyNeon() {
      if (CASH < 300) {
        hint('Не хватает ' + (300 - CASH) + ' ₽');
        return false;
      }
      const id = CARS[OPT.car].id;
      (UPG[id] || (UPG[id] = {})).g = 1;
      store.set('ups', UPG);
      pay(300);
      stat('ups', 1);
      snd.start();
      this.restyle();
      upUI();
      return true;
    },
    pop() {
      pv.fire = 2.2;
    },
    retune() {
      tune();
    },
    restyle() {
      paintUp(pv, CARS[OPT.car]);
      this.smoke?.();
      this.tell();
    },
    rebuild() {
      const o = pvs[OPT.car];
      scene.remove(o.root);
      pvs[OPT.car] = null;
      pickCar(OPT.car);
      tune();
      scrap(o);
      syncAll(1);
      post.first = true;
    },
    perf: perfInfo,
    apply(k) {
      if (/vol|mus|^v[esm]$/.test(k)) snd.levels(OPT.vol, OPT.ve, OPT.vs, OPT.mus ? OPT.vm : 0);
      if (k == 'vc' || k == 'vq') ((VO.vol = OPT.vq ? OPT.vc : 0), VO.reset(), VO.say('go'));
      if (/bri|mbl|blm/.test(k)) setPost();
      if (k == 'tod' || k == 'wet') wetSet();
      if (k == 'rv') raceSub(), st == 'menu' && headUI();
      if (k == 'tc') P.tc = !!OPT.tc;
      P.hlp = [0, 0.3, 1][OPT.tc] ?? 0.3;
      if (k == 'sens') tune();
      if (NET.R && NET.code && st == 'menu' && NCAN[k] && k != 'dn') nsetTo(k, OPT[k]);
    },
  };
  UX_ = UX;
  UI2 = initUI2(UX);
  bake.wait = () => st == 'menu' && !!window.ready;
  snd.levels(OPT.vol, OPT.ve, OPT.vs, OPT.mus ? OPT.vm : 0);
  VO.vol = OPT.vq ? (OPT.vc ?? 1) : 0;
  setPost();
  paintUp(pv, CARS[OPT.car]);
  UX.SC = SC = initScene(sceneHooks());
  UX.FILM = FILM = initFilm({ store, vol: () => OPT.vol, hush: b => snd.levels(OPT.vol, OPT.ve, OPT.vs, OPT.mus && !b ? OPT.vm : 0) });
  MENU = initMenu(UX);
  SC.bind(MENU);
  SHOP = initShop(UX, MENU);
  const back = sellOff(OPT, UPG, CARS);
  if (back) {
    store.set('ups', UPG);
    save();
    pay(-back);
  }
  MENU.bind(SHOP);
  TUT = initTut(TG);
  BOOK = initBook({ calm, UIS: () => SC.UIS });
  ACC = initAccount({ calm, hint, save, cover: f => SC.cover(f, '', '', 9e3), no: () => snd.UIS.err() });
  DRV.grew();
  DRV.roll();
  const seen = store.get('seen2', 0);
  store.set('seen2', 1);
  tabTo('home');
  {
    let c = null,
      h = null;
    try {
      c = sessionStorage.getItem('pk_join');
      h = sessionStorage.getItem('pk_host');
      // игра вылетела посреди комнаты и открылась заново: тоже возвращаемся. Второй раз за две минуты сами не идём, вдруг падает из-за неё
      const x = sessionStorage.getItem('pk_in'),
        t = +sessionStorage.getItem('pk_inT') || 0;
      if (!h && !c && /^[hj]\d{4}$/.test(x) && Date.now() - t > 12e4) {
        x[0] == 'h' ? (h = x.slice(1)) : (c = x.slice(1));
        sessionStorage.setItem('pk_inT', Date.now());
      }
      for (const k of ['pk_join', 'pk_host', 'pk_in']) sessionStorage.removeItem(k);
    } catch {}
    if (h || c) {
      tabTo('net');
      h ? NET.create(h) : NET.join(c, 120, 'Возвращаю в комнату ' + c);
    }
  }
  makeHud();
}
const set = (e, t) => {
  if (e._t !== t) {
    e._t = t;
    e.textContent = t;
  }
};
const LIME = '#ffc21a',
  RCs = RC.map(c => new T.Color(c).getHexString());
function hud(dt) {
  if (st == 'menu') return;
  HU.frame(dt);
  if (camI == 1 && (hudT -= dt) <= 0) {
    hudT = 0.09;
    CarView.dash(Math.round(Math.abs(P.speed) * 3.6), st == 'grid' ? 'N' : P.gear < 0 ? 'R' : P.gear, P.rpm);
  }
}
// что нужно знать сценам: заставке, отъезду, решётке и финишу
function sceneHooks() {
  const o = {
      cam,
      cc,
      scene,
      snd,
      SMP,
      calm,
      touch,
      y: c => yOf(c),
      vOf: c => vOf(c),
      frame: (s, f) => frame(trk, s, f),
      gnd: (x, z, f, d) => (trk.gy ? trk.gy(x, z) : groundY(f, d)),
      puff: (...a) => puff(...a),
      shake: v => (shake = Math.min(1, shake + v)),
      lift: () => lift_,
      late: BG,
      line: () => GAR?.wait, // решётка ещё собирается
      night: () => NIGHT,
      glow: () => CarView.gt,
      // где стоит камера погони у неподвижной машины: туда прилетает пролёт (те же числа в camUpdate)
      chase: () => {
        const G = pv.g;
        return {
          R: (5.3 + (G.L[0] - G.L[1] - 4.5) * 0.55) * (cc.zoom || 1) * (OPT.cd || 1),
          h: 1.72 + (G.H - 1.1) * 0.62,
          y: 0.86 + (G.H - 1.1) * 0.5,
          fov: 55 + (OPT.cf || 0),
        };
      },
    },
    live = { P: () => P, pv: () => pv, riv: () => riv, st: () => st, camI: () => camI };
  for (const k in live) Object.defineProperty(o, k, { get: live[k] });
  return o;
}
// приборы гонки целиком в hud.js, здесь только то, что им нужно знать
function makeHud() {
  const o = {
    $,
    gl: r,
    cam,
    snd,
    calm,
    touch,
    fmt,
    frame,
    city: CITY,
    gate: GSTEP,
    y: c => yOf(c),
    lookB: () => lookB(),
    car() {
      const c = myCol();
      return c === this.cK ? this.cV : ((this.cK = c), (this.cV = toneOf(new T.Color(c).getHex())[0]));
    },
    col: c => RCs[c.vi],
    ranking,
    laps: () => LAPS(),
    smk: () => smk(),
    boss: c => !!CF('boss') && c.name === CF('boss'),
    feed,
    slot(i) {
      for (let n = 0; n < i; n++) swapArm();
    },
    drop: i => dropArm(i),
  };
  const live = {
    P: () => P,
    pv: () => pv,
    riv: () => riv,
    AR: () => AR,
    PK: () => PKS,
    trk: () => trk,
    st: () => st,
    face: () => c => FCS.pic(c),
    KC: () => KC,
    M: () => M,
    RUN: () => RUN,
    camI: () => camI,
    ph: () => UI2?.ph.on,
    lapT: () => lapT,
    lapsT: () => lapsT,
    bestS: () => bestS,
    bestG: () => bestG,
    curG: () => curG,
  };
  for (const k in live) Object.defineProperty(o, k, { get: live[k] });
  HU = new Hud(o);
}
let last = 0,
  fa = 0,
  fn = 0;
function advance(dt) {
  NET.tick(P, st != 'menu');
  if (UI2?.ph.on) {
    UI2.ph.cam();
    return;
  }
  if (CUR?.net) slow = 0;
  if (!paused || CUR?.net) {
    const dt0 = dt;
    SC?.tick(dt);
    if (KC) KC.t += dt;
    if (slow > 0) {
      slow -= dt;
      dt *= calm ? 1 : slow > 0.25 ? slowK : lerp(1, slowK, slow / 0.25);
    }
    if (hs > 0) {
      // замирание удара: два-четыре кадра всё почти стоит (в комнате часы общие, там без него)
      hs -= dt0;
      if (!CUR?.net) dt = Math.min(dt, dt0 * 0.07);
    }
    step(dt);
    camUpdate.dt = dt;
    syncAll(0, dt);
    SC?.lights(dt);
    camUpdate(dt);
    MENU?.tick(dt);
    lobby(dt);
    hud(dt);
    raceTags();
    guide();
    driftFx(dt);
    if (st == 'finish' && overT > 0 && (overT -= dt) <= 0) board();
    else if (st == 'finish' && overT <= 0 && CUR?.net) netBoard(dt);
  }
  const rx = cam.matrixWorld.elements;
  {
    const cm = (snd.cam = { x: cam.position.x, z: cam.position.z, rx: rx[0], rz: rx[2] });
    let si = null,
      bd = 170;
    if (CITY && st != 'menu')
      for (const c of [...riv.filter(c => c.hunt && !c.wr), ...PL.cars.filter(c => c.pol && !c.wr)]) {
        const dx = c.x - cm.x,
          dz = c.z - cm.z,
          d = Math.hypot(dx, dz);
        if (d < bd) {
          bd = d;
          si = {
            d,
            p: ((dx * cm.rx + dz * cm.rz) / Math.max(d, 3)) * 0.8,
            r: 1 - clamp(((c.vx - P.vx) * dx + (c.vz - P.vz) * dz) / Math.max(d, 1) / 340, -0.12, 0.12),
          };
        }
      }
    snd.update(
      P,
      PL.cars.length ? [...riv, ...PL.cars.filter(c => !c.wr && !c.still && !c.dead)] : riv,
      cm,
      camI == 1,
      !paused && st != 'menu',
      {
        city: CITY,
        mat: SF.kind,
        surf: P.surf[1] > 1 || P.surf[0] > 1 ? 'grass' : trk.zAt ? { old: 'brick', bridge: 'deck', bridge2: 'deck', port: 'slab', works: 'slab', air: 'slab' }[AIR.hk.zone(P.s)] : '',
        wall: trk.free ? trk.gr.wl[P.f.i] - Math.abs(P.d) : 9,
        zone: AIR.hk.zone(P.s),
        scr: P.wr ? 0 : P.scr0 || 0,
        side: P.d > 0 ? -1 : 1,
        tun: trk.inTun && trk.inTun(P.s),
        siren: si,
        rain: RN.on ? RN.now : 0,
        // звуку снарядов, щитов и музыке: что летит, что идёт, насколько замедлено время
        AR,
        cars: ARH.cars(),
        sl: slow > 0 && !calm ? slowK : 1,
        st,
        tab,
        paused,
        laps: LAPS(),
        last: st == 'race' && P.lapN >= LAPS() && LAPS() > 1,
        kc: !!KC,
        fin: fin?.kind,
        map: CITY ? 'city' : 'wild',
        land: LAND,
        sea: trk.land?.coast ? clamp(1 - (trk.land.shore(P.x, P.z) - 20) / 230, 0, 1) : 0,
      },
    );
    SC?.sound();
    VO.tick(dt, { st, P, riv, run: RUN, L: trk.L, laps: LAPS(), mode: M?.id, boss: !!CUR?.boss, map: OPT.map | 0, wet: RN.on, fin, busy: paused || !!KC });
  }
}
const GPU = gpuName(r.getContext()),
  GK = gpuKind(GPU);
const PF = new Perf({
    kind: GK,
    low: LOW,
    apply(q, c) {
      qi = q;
      ci = c;
      const l = (LOW ? LVL : LV)[q];
      store.set('qs2', [OPT.q, q, c, GPU, LOW ? 1 : 0]);
      const f = post.fin.uniforms;
      f.aoK.value = l.ao && !Q.lo ? 1 : 0;
      f.srK.value = LOW ? l.sr : l.sr && !Q.lo && OPT.q > 0 && !(RN?.on && q > 4) ? 1 : 0; // в дождь отражения уходят на ступень раньше
      CarView.ld = LOW ? [0.55, 0.5, 0.45][c] : [1, 0.72, 0.55][c];
      const e = [1, 0.8, 0.6][c]; // слабому процессору ещё и меньше предметов
      W?.ease?.(LOW ? 9 : q, LOW ? l.far * e : 1);
      RN?.level(q);
      if (FXL) FXL.thin = LOW ? l.fx * e : 1;
      if ((LOW ? l.px : l.s) != scale || l.m != msNow) {
        scale = LOW ? l.px : l.s;
        msNow = l.m;
        size();
      }
    },
    tell(w, a) {
      if (w == 'limit')
        slowTip(
          'Windows сама держит ' +
            Math.round(1000 / a) +
            ' кадров в секунду, игра тут ни при чём. Обычно это режим экономии: подключи зарядку и выключи режим экономии в Windows',
        );
    },
  }),
  gclk = new GpuClock(r.getContext(), v => PF.gpu(v));
let ci = 0,
  tipOn = 0;
function slowTip(t) {
  if (tipOn || (window.__test && !window.__tip)) return;
  tipOn = 1;
  const b = document.createElement('div'),
    x = document.createElement('button');
  b.id = 'slow';
  b.setAttribute('role', 'status');
  const s = document.createElement('span');
  s.textContent = t;
  x.textContent = 'Понятно';
  x.onclick = () => b.remove();
  b.append(s, x);
  document.body.append(b);
}
const perfInfo = () => [
  GPU || 'не сообщает',
  GK,
  PF.a ? Math.round(1000 / PF.a) : 0,
  PF.gq,
  PF.cm,
  qi,
  ci,
  post.rt ? post.rt.width + '×' + post.rt.height : '',
  LOW,
];
function loop(t) {
  requestAnimationFrame(loop);
  if (!qs0) {
    qs0 = 1;
    const q = store.get('qs2', 0),
      ok = q && q[0] === OPT.q && q[3] === GPU && (q[4] || 0) == (LOW ? 1 : 0);
    // слабая видеокарта начинает сразу с лёгкой ступени, а не спускается к ней минуту
    PF.start(ok ? q[1] : GK == 'soft' ? 9 : LOW ? (GK == 'weak' ? gpuStart(GPU) : 0) : 0, ok ? q[2] : GK == 'soft' ? 2 : 0);
    if (GK == 'soft')
      slowTip('Игра идёт без видеокарты, поэтому тормозит и выглядит мутно. Обнови драйвер видеокарты и перезагрузи компьютер');
  }
  const raw = (t - last) / 1000;
  last = t;
  let dt = clamp(raw, 0.001, 0.05);
  // ровный шаг времени: рывки таймера не видны в движении
  if (raw > 0.07 || raw < 0.002) {
    dtS = clamp(raw, 0.004, 0.05);
    dtD = 0;
  } else if (raw > dtS * 1.8 + 0.002 && dtO < 3) dtO++; // одиночная заминка: догоняем сразу и средний шаг ею не портим, иначе игра потом десяток кадров бежит быстрее часов
  else {
    if (dtO > 2) dtS = raw; // не заминка, а новая частота
    dtO = 0;
    dtS += (raw - dtS) * 0.12;
    dtD += raw - dtS;
    const e = clamp(dtD * 0.12, -0.0025, 0.0025);
    dtD -= e;
    dt = dtS + e;
  }
  if (CUR?.net && st == 'race') {
    /* сколько секунд прошло от общего старта, столько каждый и проехал: слабый или запоздавший компьютер догоняет, никто не едет дольше */ let e =
      NET.since() - (P.nt || 0) - dt;
    if (e > 2.5) {
      // компьютер замер надолго: машина стояла, но часы заезда и круга шли, как у всех, иначе круг вышел бы короче настоящего и лёг в рекорды
      tRace += e - 2.5;
      if (lapT > 0) lapT += e - 2.5;
      P.nt += e - 2.5;
      e = 2.5;
    }
    for (let q = 0; q < 16 && e > 0.05; q++) {
      advance(0.05);
      e -= 0.05;
    }
    if (e < -0.03) dt *= 0.75;
  }
  const t0_ = performance.now();
  /* смаз считаем за одно и то же время, иначе при низкой частоте кадров картинка мылится */ post.fin.uniforms.mbk.value = Math.min(
    1,
    0.0167 / Math.max(raw, 0.004),
  );
  advance(dt);
  r.info.reset();
  gclk.begin();
  {
    // темнота заставки: та же картинка с меньшей выдержкой
    const e = post.fin.uniforms.exp0,
      v = e.value,
      k = SC ? SC.ex() : 1;
    if (k < 0.999) e.value = v * k;
    if (!FILM?.up) draw(); // под роликом мир не виден
    if (k < 0.999) e.value = v;
  }
  gclk.end();
  const cms = performance.now() - t0_;
  {
    const e = $('fps');
    if (e.hidden !== !OPT.fps) e.hidden = !OPT.fps;
    if (OPT.fps && raw < 1) {
      fpA += raw;
      fpM = Math.max(fpM, raw);
      if (++fpN >= 30) {
        e.textContent =
          Math.round(fpN / fpA) +
          ' к/с, худший ' +
          Math.round(1 / fpM) +
          (PF.gq != null ? ', карта ' + PF.gq.toFixed(0) + ' мс' : '') +
          (PF.cm ? ', процессор ' + PF.cm.toFixed(0) + ' мс' : '') +
          (qi > 0 || ci ? ', облегчено ' + Math.max(0, qi) + (ci ? '+' + ci : '') : '');
        fpA = fpN = fpM = 0;
      }
    }
  }
  if (!BG.done) BG.tick();
  TXR?.tick(st == 'race' || st == 'grid' ? 1 << 20 : 5 << 20); // чёткие ступени поверхностей досылаются по кусочку
  if (document.hidden || !BG.done) PF.reset();
  else PF.frame(raw, cms, t);
}
// ступени: сначала режем незаметное (отражения, затенение, сглаживание) и только в самом конце чуть чёткость
let dtS = 1 / 60,
  dtD = 0,
  dtO = 0,
  fpA = 0,
  fpN = 0,
  fpM = 0;
window.__w = (v, k) => wear(v, k, UI2.styleOf(k));
window.__g = {
  get VO() {
    return VO;
  },
  ride,
  get PO() {
    return PO;
  },
  get SG() {
    return SG;
  },
  get UX() {
    return UX_;
  },
  PF,
  BG,
  get TXR() {
    return TXR;
  },
  get PK() {
    return PK;
  },
  gclk,
  size,
  perfInfo,
  slowTip,
  blast,
  killOf,
  get KC() {
    return KC;
  },
  get DC() {
    return DC;
  },
  get AIR() {
    return AIR;
  },
  get VX() {
    return VX;
  },
  get FXL() {
    return FXL;
  },
  get AR() {
    return AR;
  },
  get PKS() {
    return PKS;
  },
  perkGo,
  KY,
  get TUT() {
    return TUT;
  },
  fireArm,
  get loose() {
    return loose;
  },
  tearP,
  get UI2() {
    return UI2;
  },
  get MENU() {
    return MENU;
  },
  get SHOP() {
    return SHOP;
  },
  NET,
  tabTo2: t => tabTo(t),
  snd,
  thumbsMake,
  boom,
  pickCar,
  CARS,
  wreckCar,
  crashMe,
  get HU() {
    return HU;
  },
  impact,
  dentAt,
  views: () => views,
  get pv() {
    return pv;
  },
  get P() {
    return P;
  },
  get riv() {
    return riv;
  },
  T,
  OPT,
  advance,
  draw,
  grid,
  mode,
  key,
  I,
  pilot,
  r,
  cam,
  get PL() {
    return PL;
  },
  get SO() {
    return SO;
  },
  get CSH() {
    return CSH;
  },
  get SF() {
    return SF;
  },
  get RN() {
    return RN;
  },
  get SK() {
    return SK;
  },
  get GS() {
    return GS;
  },
  wetSet,
  CAREER,
  setCur(i) {
    CUR = i == null ? null : CAREER[i];
  },
  get CASH() {
    return CASH;
  },
  set CASH(v) {
    CASH = v;
  },
  upUI,
  street,
  get M() {
    return M;
  },
  get RUN() {
    return RUN;
  },
  MODES,
  set DONE(v) {
    DONE = v;
  },
  stat,
  todSet,
  tabTo,
  headUI,
  taskUI,
  endMode,
  fireS,
  get spot() {
    return spot;
  },
  setCam: v => {
    camI = v;
    cc.init = 0;
  },
  get st() {
    return st;
  },
  get trk() {
    return trk;
  },
  cc,
  U,
  scene,
  post,
  get W() {
    return W;
  },
  size,
  get SC() {
    return SC;
  },
  get fin() {
    return fin;
  },
  nextCar,
  // для проверок: дождаться новой машины, прежде чем ставить её сразу
  need: i => GAR.bring(i),
  line: async L => (await GAR.line(L), GAR.apply()),
  get GAR() {
    return GAR;
  },
  Cargo,
  start: () => {
    grid();
    mode('grid');
  },
  auto(n, dt = 1 / 60) {
    for (let i = 0; i < n; i++) {
      step0(dt);
    }
  },
};
function step0(dt) {
  const o = input;
  P.auto = true;
  advance(dt);
}
const purse = {
  store,
  name: myName,
  cash: () => CASH,
  hint: t => {
    if (st == 'menu') hint(t);
    else feed(t, 'g');
  },
  add(n) {
    pay(-n);
    MENU?.cash();
  },
};
let PAY = null;
function gift() {
  PAY = initPay({ ...purse, NET });
  NET.R?.presence({ pgs: PAY.got() }).catch(() => {}); // после перезапуска вернулись в комнату раньше, чем открылся кошелёк
  initGift(purse).catch(() => {});
}
boot()
  .then(gift)
  .catch(e => {
    console.error(e);
    const l = $('lt');
    if (l) l.textContent = 'Не удалось загрузить игру: ' + e.message;
  });
