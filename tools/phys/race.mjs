// Сухая гонка: настоящие трасса, соперники, оружие, баллоны, поток машин и полиция, но без картинки и видеокарты. Нужен Node.js.
// Ходом гонки правит код самой игры: нужные функции берутся из main.js дословно, картинка и звук заменены пустышкой.
//   node --import ./tools/phys/reg.mjs tools/phys/race.mjs '{"map":0,"lv":[0,1,2,3],"seeds":[1,2,3],"sec":90}'
// Ключи: mode race|hunt|duel, arm 0|1 оружие, tr 0..3 поток машин, fair 0|1, pace скорость автопилота, up прокачка своей машины, solo 1 (только соперники, меня нет на дороге), rv сколько соперников, log 1
import fs from 'node:fs';
const G = new URL('../../game/', import.meta.url).href,
  src = f => fs.readFileSync(new URL(f, G), 'utf8');
globalThis.document ||= { createElement: () => ({ getContext: () => null, style: {} }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
globalThis.window ||= globalThis;
globalThis.localStorage ||= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
const T3 = await import('three'),
  sim = await import(G + 'sim.js'),
  { Arms, ARMS } = await import(G + 'arms.js'),
  { Play } = await import(G + 'play.js'),
  { Police, HUNT } = await import(G + 'police.js'),
  forks = await import(G + 'forks.js').catch(() => ({})),
  modes = await import(G + 'modes.js'),
  carMod = await import(G + 'car.js').catch(e => (console.error('car.js', e.message), {})),
  brain = await import(G + 'brain.js').catch(() => ({})),
  perk = await import(G + 'perk.js').catch(() => ({})),
  partfx = await import(G + 'partfx.js').catch(() => ({})),
  rain = await import(G + 'rain.js').catch(() => ({}));
// пустышка: вызывается, читается, превращается в ноль
const nop = new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? [][Symbol.iterator] : k === 'length' ? 0 : k === 'then' ? undefined : nop), apply: () => nop, set: () => true, construct: () => nop, has: () => false });
const main = src('main.js');
// кусок main.js от заголовка до закрывающей скобки в начале строки
const cut = (head, end = '\n}') => {
  const a = main.indexOf('\n' + head);
  if (a < 0) throw Error('в main.js нет: ' + head);
  const b = main.indexOf(end, a);
  return main.slice(a + 1, b + end.length);
};
const FN = ['ride', 'rivalTune', 'wreckCar', 'hurt', 'clash', 'impact', 'crashMe', 'respawn', 'killOf', 'armMe', 'modeStep', 'legends', 'dodge', 'grid', 'step', 'endMode', 'trick', 'blast', 'unstick', 'reset', 'ranking', 'endRace', 'finish', 'payout'].filter(n => main.includes('\nfunction ' + n + '('));
const HEAVY = ['endMode', 'endRace', 'finish', 'wayNext', 'payout'], // настоящий итог заезда: только для проверки правил (pravila.mjs)
  mkBody = rules => [
  cut('const NETPH', '};'),
  cut('const FULL = ', ';'),
  cut('const EDGE = ', ';'),
  cut('const LEG = ', '};'),
  cut('const ARH = {', '\n};'),
  cut('const POH = {', '\n};'),
  cut('var DG = ', '};'),
  cut('const yOf = ', ';'),
  cut('const LAPS = ', ';'),
  cut('const smk = ', ';'),
  ...['GSTEP', 'conc'].map(k => cut('const ' + k + ' = ', ';')),
  ...FN.filter(n => !['killOf', 'trick', 'blast'].includes(n) && (rules || !HEAVY.includes(n))).map(n => cut('function ' + n + '(')),
].join('\n');
const mkOwn = body => new Set([...body.matchAll(/^(?:function|const|var|let) ([\w$]+)/gm)].map(m => m[1]).concat(['FULL', 'HALF', 'EDGE', 'edgeOf']));
const JS = new Set(['Math', 'Object', 'Set', 'Map', 'Array', 'Number', 'String', 'JSON', 'Infinity', 'NaN', 'undefined', 'isFinite', 'isNaN', 'Symbol', 'Float32Array', 'Date', 'Error', 'console', 'parseInt', 'parseFloat']);
export const MAPS = [1, 'les', 'sea', 'red', 'marina', 'arch', 'ozero', 'pereval', 'serpan', 'motel', 'tash', 'fan', 'dry', 'salt'],
  MN = ['город', 'лес', 'побережье', 'каньон', 'марина', 'арка', 'у озера', 'перевал', 'серпантин', 'мотель', 'ташкент', 'фаны', 'сухой порт', 'горизонт'];
const rng = s => () => ((s = (s + 0x6d2b79f5) | 0), (s = Math.imul(s ^ (s >>> 15), 1 | s) ), (((s ^ (s + Math.imul(s ^ (s >>> 7), 61 | s))) ^ (s >>> 14)) >>> 0) / 4294967296);
const R_TIGHT = +(process.env.TIGHT || 0); // проба запаса времени в «Воротах»
let RS = 1;
const mr = () => { RS = (RS + 0x6d2b79f5) | 0; let t = Math.imul(RS ^ (RS >>> 15), 1 | RS); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
Math.random = mr;
export const seed = n => { RS = n * 7919 + 13; };
export function load(map, opt = {}) {
  const body = mkBody(opt.rules), own = mkOwn(body);
  const trk = sim.buildTrack(MAPS[map] ?? map),
    scene = new T3.Scene(),
    CITY = map == 0;
  const CARS = carMod.CARS || [{ id: 'C', ph: {} }];
  const OPT = { mode: 0, lvl: 2, laps: 5, rv: 7, tr: 1, obs: 1, pk: 1, arm: 1, dmg: 2, wet: 0, sens: 1, tc: 1, kc: 0, fair: 0, ...opt, car: Math.max(0, CARS.findIndex(c => c.id == (opt.car || 'C'))) };
  const P = new sim.Car(trk);
  const PL = Object.create(Play.prototype);
  Object.assign(PL, { T: trk, W: { panes: [], parked: [] }, cars: [], R: rng(77), on: true, O: { ...OPT, ped: 0 }, max: 0, t: 0, blocks: [], fly: [], moved: [], parked: [], ped: [], bk: new Map(), ev: [], PL: [], next: 0, CV: nop, bar: nop });
  // баллоны, аптечки: те же места, что ставит initPick
  {
    const L = [], q = src('play.js'), a = q.indexOf('  initPick(scene) {'), b = q.indexOf('// баллон как настоящий', a), c = q.indexOf('      let n = 0;\n      for (let i = L.length - 1', a), d = q.indexOf('    for (const e of L) if (e.t == 3)', c), e = q.indexOf('    this.pk = L;', d);
    const code = 'return function(L){const T_=this.T;let n=0;' + q.slice(q.indexOf('if (T_.free) this.freePick(L);', a), b) + '{' + q.slice(c, d) + q.slice(d, e) + '}';
    const F = {};
    new Function('clamp', 'HALF', 'frame', 'groundY', 'F', code)(sim.clamp, sim.HALF, sim.frame, sim.groundY, F).call(PL, L);
    PL.pk = L;
    trk.pk = L.filter(e => e.t == 0 && e.s != null && !e.jp);
    for (const e of L) ((e.hx = e.x), (e.hy = e.Y), (e.hz = e.z));
  }
  PL.draw = PL.walkers = PL.props = PL.flowStep = () => {};
  PL.unpark = PL.hurt = PL.far = () => {};
  PL.seen = () => false;
  PL.blast = () => [];
  const down = c => { c.wr = 1; c.wt = 0; c.v = c.speed = 0; c.b = { p: [c.x, (c.y || 0) + 0.6, c.z], v: [0, 0, 0], w: [0, 0, 0], wake() {}, imp() {}, g: 0 }; };
  PL.fling = PL.spin = PL.wreck = down;
  const hitT = new WeakMap();
  PL.crash = function (dt, P, riv) {
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      if (c.wr && (c.wt += dt) > 2.5) { this.cars.splice(i, 1); continue; }
      if (c.wr) continue;
      for (const o of [P, ...riv]) {
        if (o.wr || o.out || o.hid || o.ghost > 0 || Math.abs((o.alt || 0) - 0) > 1.4) continue;
        const dx = c.x - o.x, dz = c.z - o.z, s = Math.sin(o.yaw), k = Math.cos(o.yaw), f = dx * s + dz * k, l = dx * k - dz * s;
        if (Math.abs(f) > c.hl + 2.3 || Math.abs(l) > c.hw + 0.95) continue;
        const rv = Math.max(0, (o.speed || 0) - (c.v || 0));
        down(c);
        
        if (o === P) ((P.vx *= 0.8), (P.vz *= 0.8));
        else o.push(-0.27 * rv, Math.sign(l || 1) * -1, 0.3);
        SIM.civ.set(o, (SIM.civ.get(o) || 0) + 1);
      }
    }
  };
  PL.pick = function (dt, P, ev, go, riv) {
    for (const e of this.pk) {
      if (e.off > 0) { e.off -= dt; continue; }
      if (go && (e.t == 0 || e.t == 3 || e.t == 1) && this.rtake(e, riv, ev)) continue;
      if (go && !P.wr && Math.abs(e.x - P.x) < 3 && Math.abs(e.z - P.z) < 3 && (e.t != 1 || P.dmg > 0.02)) {
        e.off = 14;
        if (e.t == 0 || e.t == 3) P.nos = Math.min(1, P.nos + 0.25 * (e.t == 3 ? 2 : 1));
        if (e.t == 1) P.dmg = Math.max(0, P.dmg - 0.5);
      }
    }
  };
  if (!trk.free) { const u = PL.update; PL.update = function (dt, P, riv, cam, go) { const pk = this.pick; this.pick = (a, b, c, d) => pk.call(this, a, b, c, d, riv); u.call(this, dt, P, riv, cam, go); this.pick = pk; }; }
  trk.hzS = [];
  const cam = { position: new T3.Vector3(), matrixWorld: new T3.Matrix4(), fov: 60, getWorldDirection: () => new T3.Vector3(0, 0, 1) };
  const real = {
    ...forks, starsOf: modes.starsOf, ruleOf: s => (R_TIGHT && modes.MODES[s.mode].id == 'gates' ? { ...modes.ruleOf(s), tight: R_TIGHT } : modes.ruleOf(s)), CAREER: modes.CAREER,
    trk, P, riv: [], AR: null, PL, PO: null, PKS: null, OPT, CARS, CITY, CUR: null, M: modes.MODES[0], MODES: modes.MODES, st: 'race', tRace: 0, RUN: {}, ARMS, HUNT,
    UPS: modes.UPS, UPM: modes.UPM, FAVK: perk.FAVK ?? 1.5, PERK: perk.PERK || {}, wearFx: partfx.wearFx || (R => R), fxOf: partfx.fxOf,
    WIT: brain.WIT, soulOf: brain.soulOf, fxNow: () => null, shove: sim.shove, Rival: sim.Rival, Car: sim.Car, frame: sim.frame, groundY: sim.groundY, locate: sim.locate, clamp: sim.clamp, lerp: sim.lerp, sstep: sim.sstep, collide: sim.collide, pilot: sim.pilot,
    T: T3, cam, H: 1 / 240, acc: 0, I: { th: 0, br: 0, st: 0, hb: 0, nos: 0 }, dOff: 0, U: { time: { value: 0 }, gust: { value: { z: 0 } } }, window: globalThis, performance: { now: () => SIM.t * 1000 },
    KC: null, TUT: null, HU: null, SO: null, SF: { hit: () => 0, land() {}, kind: 0, lift() {}, reset() {} }, RN: null, VO: null, TOLD: {}, STAT: {}, STARS: {}, DONE: {}, spi: 0, spA: [], NK: 1, slow: 0, slowK: 1, hs: 0, calm: 1, shake: 0, cd: 9, lamps: 5, lapT: 0, lapsT: [], bestS: null, bestR: null, bestG: null, curG: [], valid: true, fin: null, overT: 0, touch: 0, msgT: 0, kcAt: 0,
    CF: k => (S.CUR && S.CUR[k] != null ? S.CUR[k] : OPT[k]), store: { get: (k, d) => d, set() {} }, upOf: () => OPT.up ?? 8,
    UI2: null, GRIP: rain.GRIP || [1, 0.93, 0.86], PACE: rain.PACE || [1, 0.95, 0.9],
    myName: () => 'Ты', nicks: n => Array.from({ length: n }, (_, i) => 'с' + (i + 1)), NAMES: [], RC: [], RCs: [], views: Array.from({ length: 14 }, () => new Proxy({}, { get: (o, k) => (k === 'g' || k === 'real' ? undefined : nop), set: () => true })), vOf: () => nop, pv: nop, loose: [], sco: [], LT: [], W: { lights: [], F: null }, BG: { done: 1 }, cc: {},
    blast: () => {}, killOf: () => {}, trick: () => {}, endMode: () => { SIM.end = 1; }, endRace: () => { SIM.end = 1; }, dkPick: () => 0,
    rivalLook: () => {}, netGrid: () => [], gateAt: () => {}, tune: () => S.tuneMe(), curCar: null,
    camD: () => 999, hitDir: () => {}, lookB: () => false, halt: () => false, document: globalThis.document,
  };
  // имя из правил, которого здесь нет, молча стало бы пустышкой, и проверка врала бы: лучше упасть
  for (const [, L, f] of main.matchAll(/^import \{([^}]*)\} from '\.\/(sim|forks|brain|modes|police|arms|perk|rain)\.js'/gm)) for (const n of L.split(',').map(s => s.trim().split(' as ').pop()).filter(Boolean)) if (!(n in real) && new RegExp('\\b' + n + '\\b').test(body)) throw Error('race.mjs: нет ' + n + ' из ' + f + '.js');
  const RVq = main.slice(main.indexOf('\nconst RV = [') + 12, main.indexOf('],\n  RC = RV', main.indexOf('\nconst RV = [')) + 1);
  real.RV = new Function('CARS', 'CITY', 'return ' + RVq)(CARS, CITY);
  real.RC = real.RV.map(v => v[1]);
  const S = new Proxy(real, { get: (o, k) => (k in o ? o[k] : nop) });
  const scope = new Proxy(real, { has: (o, k) => typeof k == 'string' && !JS.has(k) && !own.has(k), get: (o, k) => (k === Symbol.unscopables ? undefined : k in o ? o[k] : nop), set: (o, k, v) => ((o[k] = v), true) });
  const X = new Function('scope', 'with(scope){' + body + '\nreturn {ride,rivalTune,ARH,POH,step,grid,edgeOf,impact,legends,reset,ranking,crashMe,respawn' + (opt.rules ? ',endRace,endMode' : '') + '}}')(scope);
  real.tuneMe = () => { Object.assign(P, X.ride(real.upOf, () => 0, undefined, undefined, null)); P.wet = real.GRIP[0]; };
  const ph = CARS[OPT.car].g || {};
  if (ph.L) ((P.fL = ph.L[0]), (P.rL = ph.L[1]), (P.hl = Math.max(ph.L[0], -ph.L[1])));
  if (ph.hubs) P.hw = Math.max(...ph.hubs.map(h => Math.abs(h[0]))) + 0.15 * Math.max(...ph.W);
  X.ARH.fx = { mat: () => new T3.MeshBasicMaterial(), scene };
  real.AR = new Arms(scene, trk, real.U, X.ARH);
  real.PO = new Police(scene, X.POH);
  P.me = 1;
  const SIM = { frame: sim.frame, get HALF() { return sim.HALF; }, trk, P, S: real, X, OPT, PL, AR: real.AR, PO: real.PO, t: 0, end: 0, civ: new Map(), CARS, scene, map };
  // настоящая решётка и настоящий старт
  SIM.start = (o = {}) => {
    { const { car, map, ...q } = o; Object.assign(OPT, q); }
    OPT.mode = modes.MODES.findIndex(m => m.id == (o.mode || 'race'));
    seed(o.seed || 1);
    PL.R = mr; real.AR.R = mr; real.PO.R = mr;
    SIM.t = 0; SIM.end = 0; SIM.civ = new Map(); real.U.time.value = 0; real.st = 'grid'; real.cd = 9;
    globalThis.__auto = o.pace || 0.98;
    globalThis.__nos = o.nos || 0;
    // решётка: повторяемое зерно соперника берётся из номера заезда
    X.grid();
    for (const c of real.riv) { const s0 = (c.vi * 17 + 5 + (o.seed || 1) * 101) | 0; c.R = sim.rng(s0); if (o.reseed !== 0) c.ph = (c.ph + (o.seed || 1) * 3.7) % 10; }
    real.st = 'race'; real.tRace = 0;
    PL.reset(real.M.id == 'smash' ? 9 : [0, 3, 6, 10][OPT.tr]);
    return real.riv;
  };
  SIM.step = (dt = 1 / 60) => { X.step(dt); SIM.t += dt; };
  return SIM;
}
// один заезд с замерами
export function race(R, o) {
  const riv = R.start(o), { P, trk: T, AR, PL } = R, S = R.S, L = T.L, dt = 1 / 60, n = Math.round((o.sec || 90) / dt), all = o.solo ? riv : [P, ...riv];
  const M = new Map(riv.map(c => [c, { v: 0, n: 0, wr: 0, w0: 0, st: 0, stM: 0, stN: 0, nit: 0, can: 0, lap: null, cut: 0, r0: 0, air: 0, vm: 0, ns: 0, wall: 0, hit: 0, cg: 0 }])), hk = AR.hk;
  let shots = 0, atMe = 0, hits = 0, hitMe = 0, blk = 0, def = 0, nan = 0, over = 0, cont = 0, ai = 0, aiN = 0, aiM = 0, thru = 0, heals = 0;
  const h0 = hk.hit, s0 = hk.shot, b0 = hk.block, sv = hk.save, rt = PL.rtake, W0 = T.rimR, kinds = {};
  hk.hit = function (c, k, by, p) { if (c === P) hitMe++; else { hits++; const q = M.get(c); if (q) q.hit++; } return h0.call(this, c, k, by, p); };
  hk.shot = function (c, k, tg, bk) { if (c !== P) (shots++, (kinds[k] = (kinds[k] || 0) + 1), tg === P && atMe++); return s0.call(this, c, k, tg, bk); };
  hk.block = function (c, k) { if (c !== P) def++; return b0.call(this, c, k); };
  PL.rtake = function (e, r, ev) { const a = ev.length, h = r.map(c => c.dmg), z = rt.call(this, e, r, ev); if (z) { const q = ev[a]; if (q?.[0] == 'rpick') M.get(q[2]).nit++; else heals++; } return z; };
  T.rimR = (c, v) => { const q = M.get(c); if (q) q.wall++; };
  const cl = new Map();
  // обгон считается, когда место удержано две секунды
  let ord = null, pend = new Map(), pk = T.pk || [], seenB = new Map(), clT = new Map();
  if (o.solo) { P.ghost = 1e9; for (const c of riv) c.held = c.band = c.leg = 0; }
  const cc0 = S.collide;
  let ev0 = null;
  S.collide = (p, r, ev) => { const a = cc0(p, r, ev); for (const e of ev) { const k = e.rr ? e.a.vi * 20 + e.b.vi : 400 + e.c.vi; if ((clT.get(k) ?? -9) < R.t - 0.5) cont++; clT.set(k, R.t); } return a; };
  for (const c of riv) { const st = c.step; if (!Object.hasOwn(c, 'step')) c.step = function (...a) { const t0 = performance.now(); const z = st.apply(this, a); const t1 = performance.now() - t0; ai += t1; aiN++; if (t1 > aiM && R.t > 3) aiM = t1; return z; }; }
  let i = 0;
  for (; i < n && !R.end; i++) {
    if (o.solo) { const b = o.solo == 2 ? riv.reduce((a, c) => (c.dist > a.dist ? c : a)) : null; P.ghost = 1e9; P.wr = null; if (o.solo == 1) { P.place(L * 0.5, 0); P.dist = -1e6; } }
    if (o.nodmg) for (const c of all) c.dmg = 0;
    R.step(dt);
    if (S.st != 'race') break;
    for (const c of riv) {
      const q = M.get(c);
      if (c.out) continue;
      if (!Number.isFinite(c.x + c.z + c.v + c.d + c.dist)) nan++;
      if (c.wr) { if (!q.w0) q.wr++; q.w0 = 1; q.st = 0; continue; }
      q.w0 = 0; q.v += c.v; q.n++; q.vm = Math.max(q.vm, c.v); if (c.nosOn) q.ns++;
      if (c.v < 3 && R.t > 4) { q.st += dt; q.stM = Math.max(q.stM, q.st); if (Math.abs(q.st - 2.5) < dt * 0.6) q.stN++; } else q.st = 0;
      if (c.rf && !q.r0) q.cut++; q.r0 = c.rf ? 1 : 0;
      if (q.lap == null && c.dist >= L) q.lap = R.t - (c.dist - L) / Math.max(5, c.v);
    }
    // проехал баллон: мог взять, если баллон лежал, место в баке было, и ехал по дороге
    if (T.pk) for (const c of riv) { if (c.wr || c.rf || c.air > 0.05) continue; const q = M.get(c); for (const e of pk) { let g = e.s - c.s; if (g > L / 2) g -= L; if (g < -L / 2) g += L; if (g < 0 && g > -c.v * dt * 1.6 && e.off <= 0 && (c.fair ? (c.nf || 0) < 0.76 : (c.cg ?? 1) < 2) && (!T.forks || !!forks.lane(T, c.s, c.d) == !!forks.lane(T, e.s, e.d))) q.can++; } }
    if (i % 6 == 0) { const od = riv.filter(c => !c.wr).concat(o.solo || P.wr ? [] : [P]).sort((a, b) => b.dist - a.dist); if (ord) for (let a = 0; a < od.length; a++) for (let b = a + 1; b < od.length; b++) { const x = ord.indexOf(od[a]), y = ord.indexOf(od[b]); if (x > y && y >= 0 && od[a] !== P) pend.set(od[a].vi * 50 + (od[b].vi ?? 49), [R.t, od[a], od[b]]); } ord = od; for (const [k, [t, a, b]] of pend) if (a.dist < b.dist || a.wr || b.wr) pend.delete(k); else if (R.t - t > 2) (over++, pend.delete(k)); }
    if (i % 3 == 0) for (let a = 0; a < riv.length; a++) for (let b = a + 1; b < riv.length; b++) { const A = riv[a], B = riv[b]; if (A.wr || B.wr || A.ghost > 0 || B.ghost > 0 || Math.abs(A.alt - B.alt) > 1.2) continue; const dx = A.x - B.x, dz = A.z - B.z; if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue; const f = Math.abs(dx * Math.sin(A.yaw) + dz * Math.cos(A.yaw)), l = Math.abs(dx * Math.cos(A.yaw) - dz * Math.sin(A.yaw)); if (f < 3.6 && l < 1.5) thru++; }
    o.tick?.(R, i);
  }
  hk.hit = h0; hk.shot = s0; hk.block = b0; PL.rtake = rt; T.rimR = W0; S.collide = cc0;
  const Q = [...M.values()], km = riv.reduce((a, c) => a + Math.max(0, c.dist), 0) / 1000, sum = k => Q.reduce((a, q) => a + q[k], 0);
  const D = riv.map(c => c.dist + 10).sort((a, b) => b - a), t = R.t;
  return { map: R.map, lv: S.CF('lvl'), seed: o.seed, t: +t.toFixed(1), best: +(D[0] / t * 3.6).toFixed(1), mean: +(D.reduce((a, b) => a + b, 0) / D.length / t * 3.6).toFixed(1), worst: +(D.at(-1) / t * 3.6).toFixed(1), me: +(P.dist / t * 3.6).toFixed(1), lap: Q.map(q => q.lap).filter(Boolean).sort((a, b) => a - b)[0] ?? null, vmax: Math.round(Math.max(...Q.map(q => q.vm)) * 3.6), wrecks: sum('wr'), stuck: +Math.max(...Q.map(q => q.stM)).toFixed(1), stuckN: sum('stN'), over, cont10: +(cont / km * 10).toFixed(2), wall: sum('wall'), nit: sum('nit'), can: sum('can'), nosPct: +(sum('ns') / Math.max(1, sum('n')) * 100).toFixed(1), cut: sum('cut'), shots, atMe, hits, hitMe, def, heals, civ: [...R.civ].filter(([c]) => c !== P).reduce((a, [, v]) => a + v, 0), thru, nan, aiMs: +(ai / Math.max(1, i)).toFixed(3), aiMax: +aiM.toFixed(2), kinds };
}
export const med = a => { a = a.filter(x => x != null && Number.isFinite(x)).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/phys/race.mjs')) {
  const A = JSON.parse(process.argv[2] || '{}'), out = [];
  for (const map of [].concat(A.map ?? 0)) {
    const R = load(map, { car: A.car, up: A.up ?? 8 });
    for (const lv of [].concat(A.lv ?? [0, 1, 2, 3])) {
      const B = [];
      for (const s of [].concat(A.seeds ?? [1])) { const r = race(R, { sec: 90, arm: 1, tr: 1, ...A, map: undefined, lv: undefined, lvl: lv, seed: s }); B.push(r); if (A.log) console.log(JSON.stringify(r)); }
      const m = k => med(B.map(b => b[k])), w = (k, f = Math.max) => f(...B.map(b => b[k] ?? 0));
      const row = { map, lv, best: m('best'), mean: m('mean'), worst: m('worst'), me: m('me'), lap: m('lap'), wrecks: m('wrecks'), stuck: w('stuck'), over: m('over'), cont10: m('cont10'), wall: m('wall'), nit: m('nit') + '/' + m('can'), nos: m('nosPct'), cut: m('cut'), shots: m('shots'), atMe: m('atMe'), hits: m('hits'), hitMe: m('hitMe'), def: m('def'), civ: m('civ'), thru: m('thru'), nan: w('nan'), aiMs: m('aiMs'), aiMax: w('aiMax') };
      out.push(row);
      console.log(`${MN[map]} ур.${lv}: лучший ${row.best} средний ${row.mean} последний ${row.worst} я ${row.me} км/ч, круг ${row.lap ? row.lap.toFixed(1) : '-'}; аварий ${row.wrecks}, стоял ${row.stuck} с, обгонов ${row.over}, касаний/10км ${row.cont10}, стена ${row.wall}, нитро ${row.nit} (${row.nos}%), срезок ${row.cut}, выстрелов ${row.shots} (в меня ${row.atMe}), попаданий ${row.hits}+${row.hitMe}, защит ${row.def}, поток ${row.civ}, друг в друге ${row.thru}, NaN ${row.nan}, ИИ ${row.aiMs} мс/кадр`);
    }
  }
  if (A.out) fs.writeFileSync(A.out, JSON.stringify(out, null, 1));
}
