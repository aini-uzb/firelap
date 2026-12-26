// Дома города: у каждого района свои виды стен, окон и крыш, первый этаж поделён на лавки со своей вывеской, входом и маркизой.
// Стены рисует facade.js, накладные детали складываются в сетку квартала block.js. Случайность своя у каждого дома, по его месту: дом одинаков у всех игроков.
import * as T from 'three';
import { U, fx, LITE, RICH } from './gfx.js';
import { WALL, LW, wallU } from './tex.js';
import { rng } from './sim.js';
import { BUMP } from './surf.js';
import { facadeMat, CLADR } from './facade.js';
import { Block, blockMat, K, part } from './block.js';
import { SK } from './street_map.js';
import { plan, dress as dressR, yard, flank, mansard, turret, roofKit, crown } from './decor.js';
const { MAT, MET, PNT, GLS, LMP, PIC, TIL, CLO } = K;
// вид дома: стекло ли это (0) или стена с окнами (1 классика, 2 жильё, 3 камень и бетон, 4 завод), ширина секции, высота этажа, окно [слева, снизу, справа, сверху],
// углубление, стена (facade.js), переплёт, арка 0..1, наличник 0 нет, 1 есть, 2 со ставнями, белые рамы, низ как у лавки
const ARCH = {
  curtain: { st: 0, bw: 1.62, fh: 3.7, w: [0.035, 0.24, 0.965, 0.985], r: 0.06 },
  ribbon: { st: 0, bw: 3.3, fh: 3.7, w: [0.008, 0.32, 0.992, 0.95], r: 0.1, tr: 1 },
  fins: { st: 0, bw: 1.25, fh: 3.8, w: [0.1, 0.13, 0.9, 0.99], r: 0.3, wh: 1 },
  grid: { st: 0, bw: 2.5, fh: 3.8, w: [0.045, 0.05, 0.955, 0.95], r: 0.22, wh: 1, tr: 1 },
  classic: { st: 1, bw: 3.1, fh: 3.5, w: [0.29, 0.2, 0.71, 0.79], r: 0.3, wall: 0, mul: 2, tr: 1, wh: 1 },
  stone: { st: 1, bw: 3.3, fh: 3.8, w: [0.27, 0.17, 0.73, 0.84], r: 0.38, wall: 2, mul: 2, arc: 0.95, tr: 1 },
  brick: { st: 1, bw: 3.0, fh: 3.5, w: [0.28, 0.2, 0.72, 0.8], r: 0.28, wall: 1, mul: 1, arc: 0.28, tr: 1, wh: 1 },
  shutter: { st: 1, bw: 3.2, fh: 3.4, w: [0.33, 0.14, 0.67, 0.8], r: 0.28, wall: 0, mul: 1, tr: 2, wh: 1 },
  flats: { st: 2, bw: 3.6, fh: 3.0, w: [0.09, 0.08, 0.91, 0.86], r: 0.22, wall: 0, mul: 4, pn: 1 },
  tiles: { st: 2, bw: 2.9, fh: 3.1, w: [0.22, 0.07, 0.78, 0.86], r: 0.3, wall: 5, mul: 1 },
  panel: { st: 2, bw: 3.3, fh: 2.9, w: [0.2, 0.28, 0.8, 0.82], r: 0.2, wall: 3, mul: 4, wh: 1 },
  slab: { st: 3, bw: 2.3, fh: 3.4, w: [0.2, 0.16, 0.8, 0.94], r: 0.42, wall: 2 },
  deco: { st: 3, bw: 2.2, fh: 3.5, w: [0.24, 0.1, 0.76, 0.93], r: 0.5, wall: 0 },
  slats: { st: 3, bw: 2.8, fh: 3.5, w: [0.14, 0.1, 0.86, 0.9], r: 0.34, wall: 6, mul: 1 },
  metal: { st: 3, bw: 3.6, fh: 3.8, w: [0.06, 0.3, 0.94, 0.84], r: 0.24, wall: 4, mul: 4 },
  loft: { st: 4, bw: 4.6, fh: 4.4, w: [0.14, 0.16, 0.86, 0.84], r: 0.26, wall: 1, mul: 3, arc: 0.18 },
  paint: { st: 4, bw: 3.4, fh: 3.8, w: [0.2, 0.18, 0.8, 0.82], r: 0.26, wall: 1, mul: 3 },
  shed: { st: 4, bw: 5.2, fh: 5, w: [0.1, 0.58, 0.9, 0.86], r: 0.14, wall: 7, mul: 3 },
};
const C1 = [0xcdb593, 0xd9cbad, 0xbf9079, 0xcfaea6, 0xb6bfae, 0xc3ccce, 0xe0d6c4, 0xb07a64, 0xccb488], // старый город: охра, розовый, шалфей, голубой
  C2 = [0x7c463a, 0x8a5646, 0x6a3c33, 0x966654, 0x614039],
  C3 = [0xcfc6b4, 0xb9b3a6, 0xd9d2c2, 0xa7a39a, 0xc4b79e],
  C4 = [0xf0ece2, 0xe6ddc9, 0xdfe6e6, 0xf2e3cc, 0xd3e2e0],
  CG = [0x6d8f9c, 0x54747c, 0x7c8aa0, 0x486a80, 0x5f8a88, 0x86806c],
  CD = [0x35424a, 0x2c3338, 0x4a3b33, 0x2d4a48, 0x5a5248];
// район: из каких домов сложен и какими цветами: [вид, цвета, вес]
const ZONE = {
  down: [['curtain', CG, 3], ['ribbon', CG, 2], ['fins', CG, 2], ['grid', CG, 2], ['deco', C3, 3], ['stone', C3, 1.5]],
  biz: [['curtain', CG, 2], ['ribbon', [0x8fa0a8, 0x5c7884, 0xa8a89c], 2], ['fins', CG, 2], ['grid', CD, 2], ['slab', C3, 2], ['slats', [0xa8704a, 0x8a5a3c], 1]],
  shop: [['grid', [0x7d98a0, 0x8a8f94], 2], ['ribbon', [0xb8b4a8, 0x7f9aa2], 2], ['slab', C4, 2], ['metal', [0xc9cdd0, 0x8f979c], 1.5], ['slats', [0xb07a4e], 1]],
  stad: [['ribbon', CG, 2], ['metal', [0xc4c9cc, 0x7f8a90, 0xb3482e], 2], ['panel', C4, 1.5], ['slats', [0x9c6a44], 1]],
  sleep: [['panel', [0xd8d4c8, 0xc9cfd0, 0xd9c9ae, 0xc2cdbd], 4], ['flats', [0xe2dccf, 0xc9b79a, 0xbccad0], 2], ['tiles', [0xc86a4a, 0x9fb0b4, 0xd9b24a], 1.5]],
  uni: [['brick', C2, 4], ['stone', C3, 2.5], ['loft', C2, 1]],
  mid: [['classic', C1, 2.5], ['flats', [0xe2dccf, 0xd8c4a8, 0xbfcabf, 0xd4b5a2], 2], ['brick', C2, 2], ['tiles', [0xb9654a, 0x7f98a0, 0xe0d6c2], 1.5], ['ribbon', CG, 0.7]],
  mid2: [['flats', [0xe2dccf, 0xc9d3d6, 0xe0b98a, 0xcf9a80], 3], ['tiles', [0xc97a3e, 0x4f7f86, 0xe6ddc9, 0xa84a3a], 2.5], ['slats', [0x8f6242], 1], ['classic', C1, 1]],
  old: [['classic', C1, 4], ['shutter', C1, 4], ['stone', C3, 1.5], ['brick', C2, 1.2]],
  neon: [['loft', [0x5a2f28, 0x6b3a30, 0x3d3234], 3], ['paint', [0x3f6f72, 0x54606a, 0x7a3a34, 0x4a4a52], 3], ['deco', [0x6b6a68, 0x4f5358], 1.5], ['curtain', CD, 1.5], ['tiles', [0x35595c, 0x702f36], 1.2]],
  sea: [['flats', C4, 4], ['shutter', C4, 2], ['classic', C4, 2], ['tiles', [0xa3bcbe, 0xf0ece2], 1.5]],
  vill: [['shutter', C1, 3], ['paint', [0xe6ddc9, 0x9fb0a0, 0xb98a6a], 2], ['brick', C2, 2]],
  works: [['loft', C2, 4], ['shed', [0x7f8a8c, 0x5b6e78, 0x8c5a44], 3], ['paint', [0x9a8f7c, 0x6d7a78], 1]],
  port: [['shed', [0x4f7f9a, 0x9aa2a4, 0xa8523a, 0x5f7a5c], 4], ['loft', C2, 1]],
  air: [['shed', [0xb8bec2, 0x7f98a8], 2], ['ribbon', CG, 2], ['metal', [0xc9cdd0, 0x9aa3a8], 2]],
  tech: [['metal', [0xd0d4d6, 0x5d666c, 0xa9b4ba], 3], ['ribbon', [0x9fb0b8, 0x6f8c98], 2], ['fins', CG, 1.5], ['grid', CD, 1.5], ['slats', [0xb8895a], 1]],
};
// настоящая поверхность стены (tex.js) и насколько дом запущен: 0 как вчера построен, 1 штукатурка сыплется
const SKIN = {
  classic: ['plas', 0.35], stone: ['ashl'], brick: ['brkd', 0, 'brko'], shutter: ['plas', 0.5], flats: ['stuc', 0.12], tiles: ['tile'], panel: ['cpan'], slab: ['ashl', 0, 'clay'],
  deco: ['clay'], slats: ['wood'], metal: ['rust'], loft: ['brkd', 0, 'brko'], paint: ['brkp'], shed: ['prof'],
};
// настоящий кирпич и железо сами цветные: краска поверх них спокойнее, иначе цех выходит огненным
const CALM = { shed: 0.42, loft: 0.62, brick: 0.66, paint: 0.7, classic: 0.8, shutter: 0.8, flats: 0.85, tiles: 0.58, slats: 0.72 },
  HS_ = {},
  calm = (c, name) => {
    const k = RICH ? CALM[name] : 0;
    if (!k) return c;
    c.getHSL(HS_);
    return c.setHSL(HS_.h, HS_.s * k, HS_.l);
  };
const skinOf = (name, seed, zn) => {
  const q = SKIN[name] || ['rust'],
    k = q[2] && (seed * 13.7) % 1 > 0.5 ? q[2] : q[0],
    w = q[1] ? Math.min(0.9, q[1] * (zn == 'old' || zn == 'neon' || zn == 'works' ? 1.3 : zn == 'sea' || zn == 'vill' ? 0.55 : 0.8) * (0.3 + 1.3 * ((seed * 5.3) % 1))) : 0;
  return LW[k] + w;
};
const FAR = [['curtain', CG, 3], ['fins', CG, 1], ['panel', C4, 2], ['flats', C4, 2], ['slab', C3, 2], ['classic', C1, 1.5], ['brick', C2, 1.5]];
// что за вывески в районе: виды лавок, пусто — любые
const TRADE = { old: [0, 0, 1, 2, 3, 5, 8, 6, 7], neon: [7, 7, 0, 0, 4, 2, 6, 5], down: [0, 3, 4, 10, 1, 3], biz: [0, 4, 10, 3, 1], shop: [3, 3, 4, 5, 9, 0, 2], sea: [0, 0, 1, 7, 9, 8, 10, 3], uni: [2, 2, 0, 1, 9, 4], stad: [9, 0, 5, 3], tech: [4, 4, 0, 10], sleep: [5, 5, 6, 1, 0, 8] };
// средний цвет комнаты за стеклом (снимки rooms.webp): таким светом витрина ложится на тротуар
const GLOW = [[0.18, 0.137, 0.081], [0.26, 0.2, 0.117], [0.71, 0.55, 0.35], [0.65, 0.48, 0.28], [0.16, 0.11, 0.064], [0.83, 0.62, 0.39], [0.62, 0.52, 0.33], [0.16, 0.097, 0.054]];
const ROOM = [0, 1, 2, 3, 4, 5, 6, 7, 5, 4, 13],
  FRONT = [0, 1, 2, 3, 4, 5, -1, 0, 6, 7, -1],
  FRAME = [0x17191b, 0x1d3a30, 0x1f2f4a, 0x4a1c22, 0xd8d0bf, 0x4a3020, 0x1f4a4c, 0xe6e4de, 0x5a5f63, 0x7a2a1c],
  AWN = [0xa8261f, 0x1d4f7a, 0x2c6b46, 0xc9882a, 0x3a3d42, 0xd8622a, 0x7a2f5a, 0x23766f];
// железная штора без надписи: полоса с картинки ворот
const SHUT = part(388, 1772, 376, 84);
const C0 = new T.Color(),
  mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t).getHex();

// плоская крыша: рулонный ковёр с наплывами, у края отлив; бока накладок из той же штукатурки, что стена
const TRIMR = `#include <color_fragment>
 vec3 zA=vec3(-vTx.z,0.,vTx.x),tT=vTx,tB=zA;{float ds=length(vViewPosition);
 if(vTn.y>.5&&min(vTs.x,vTs.z)>3.){vec2 q=vT.xz+vTs.zx,x=dFdx(q),y=dFdy(q);vec3 n=texture2D(tN,vTw.xz*.045).rgb,m=texture2D(tN,vTw.xz*.013).rgb;vec4 t=waC(${LW.btmn},q,x,y);vec2 b=vTs.xz*.5-abs(vT.xz);float ed=min(b.x,b.y);vec3 c=t.rgb*WM[${LW.btmn}]*mix(vec3(.105,.105,.110),vec3(.225,.215,.200),smoothstep(.3,.7,m.g))*(.72+.5*n.g);
  if(ds<90.)wNm=waN(${LW.btmn},q,x,y);c*=1.-.45*exp(-max(ed-.5,0.)*1.6);c=mix(c,vec3(.040,.042,.046),smoothstep(.64,.70,n.b*.6+m.r*.45)*.55);diffuseColor.rgb=mix(c,diffuseColor.rgb,1.-step(.45,ed));}
 else{vec2 q=abs(vTn.y)>.5?vT.xz:vec2(abs(vTn.x)>.5?vT.z:vT.x,vT.y);q+=vTs.xz;vec2 x=dFdx(q),y=dFdy(q);if(abs(vTn.y)<.5){tT=abs(vTn.x)>.5?zA:vTx;tB=vec3(0.,1.,0.);}vec3 n=texture2D(tN,q*vec2(.31,.045)+vTs.xz).rgb,m=texture2D(tN,q*.07+vTs.zx).rgb;vec4 t=waC(${LW.stuc},q,x,y);diffuseColor.rgb*=lu(t.rgb)*WI[${LW.stuc}]*(.80+.24*m.g+.12*n.r)*(1.-.20*smoothstep(.5,.8,n.r));}}`;
export function houses({ A, Q, S, add, cells, hAt, lump, red, boards, off, lone, onRoad, uDl }) {
  const small = !Q.lo && !LITE,
    B = new Block(130, RICH ? onRoad : null),
    fac = [],
    trim = [],
    Yv = new T.Vector3(0, 1, 0),
    mt = (x, y, z, ry, w, h, d) =>
      new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(Yv, ry), new T.Vector3(w, h, d)),
    TR = (x, y, z, ry, w, h, d, c, top = 0) => trim.push([mt(x, y, z, ry, w, h, d), c, top]);
  let last = [];
  const pick = (L, r) => {
    let s = 0;
    for (const q of L) s += q[2];
    r *= s;
    for (const q of L) if ((r -= q[2]) <= 0) return q;
    return L.at(-1);
  };
  // стена с окнами: одна коробка
  const wall = (x, y, z, ry, w, h, d, a, seed, lit, col, sk = 0) => {
    const nf = Math.max(1, Math.round(h / a.fh)),
      bw = w / Math.max(1, Math.round(w / a.bw));
    fac.push({ m: mt(x, y, z, ry, w, h, d), a: [a.st, seed, lit, sk], b: [bw, h / nf, (a.wall || 0) + (a.quo ? 0.3 : 0), a.r], c: a.w, d: [a.mul || 0, a.arc || 0, a.tr || 0, a.wh || a.pn || 0], col });
    return { nf, fh: h / nf, nb: Math.max(1, Math.round(w / a.bw)), bw };
  };
  // ---------- первый этаж: лавки
  const glow = []; // откуда светят витрины: левый край, правый край, цвет. Город складывает их в картинку света у дороги (shoplight.js)
  function shops(l, R, gh, a, col) {
    const { x, z, ry, w, d, y0, zn } = l,
      W = w + 0.3,
      F = d / 2 + 0.15,
      r2 = rng(((l.seed * 9973) | 0) + 5), // мелочь, которой нет на слабых картах: вывески от неё не меняются
      s = Math.sin(ry),
      k = Math.cos(ry),
      seg = [];
    // нарезка по ширине: лавки 4,8–7,6 м, в широком доме ещё подъезд
    let left = W;
    const lob = W > 15 && !l.low && R() < 0.85,
      lw = 3.3;
    if (lob) left -= lw;
    const n = Math.max(1, Math.round(left / 6.2)),
      ws = [];
    let sum = 0;
    for (let i = 0; i < n; i++) sum += ws[i] = 1 + (R() - 0.5) * 0.5;
    ws.forEach(q => seg.push({ w: (q / sum) * left }));
    if (lob) seg.splice(1 + ((R() * (n - 1)) | 0), 0, { w: lw, lob: 1 });
    const T_ = TRADE[zn];
    let u = -W / 2;
    l.seg = [];
    l.bl = []; // где висят вертикальные вывески
    seg.forEach((q, i) => {
      const m = u + q.w / 2,
        px = x + k * m + s * (F - 0.25),
        pz = z - s * m + k * (F - 0.25);
      let g = -1,
        kind = 15;
      if (!q.lob) {
        for (let t = 0; t < 30; t++) {
          g = (R() * SK.length) | 0;
          if (!last.includes(g) && (t > 14 || !T_ || T_.includes(SK[g]))) break;
        }
        last.push(g);
        if (last.length > 9) last.shift();
        kind = SK[g];
      }
      const fr = q.lob ? mix(col, 0x202224, 0.6) : FRAME[(R() * FRAME.length) | 0],
        shut = !q.lob && !l.low && kind != 10 && kind != 7 && R() < (zn == 'neon' || zn == 'works' ? 0.12 : 0.05),
        dc = q.lob ? 0.5 : R() < 0.5 ? (R() < 0.5 ? 0.2 : 0.8) : 0.5,
        gb = q.lob ? 0.12 : R() < 0.55 ? 0.42 + R() * 0.25 : 0.12,
        gt = Math.min(gh - 1.25, 2.95 + R() * 0.35),
        seed = R() * 97;
      fac.push({
        m: mt(px, y0 - 0.15, pz, ry, q.w, gh + 0.15, 0.5), // тонкий: стенки между лавками не рисуются зря
        a: [5, seed, 1, q.lob ? 15 : ROOM[kind]],
        b: [C0.set(col).r, gh, a.wall || 0, C0.g],
        c: [dc, gb + 0.15, gt + 0.15, q.lob ? -1 : FRONT[kind]],
        d: [R(), gt > 2.9 && R() < 0.6 ? 1 : 0, R() < 0.35 ? 1 : 0, C0.b],
        col: fr,
      });
      l.seg.push([u, u + q.w, shut ? 1 : 0]);
      if (RICH && !shut) {
        const e = q.w / 2 - 0.25;
        glow.push([x + k * (m - e) + s * F, z - s * (m - e) + k * F, x + k * (m + e) + s * F, z - s * (m + e) + k * F, q.lob ? [0.5, 0.38, 0.22] : GLOW[ROOM[kind]] || [0.35, 0.3, 0.22]]);
      }
      // накладное: пилястра на стыке, вывеска, маркиза, дверь
      B.lod(0);
      if (i) B.box(u - 0.17, u + 0.17, 0, gh - 0.1, F, F + 0.13, mix(fr, 0xb8b2a4, 0.5), MAT, 19);
      if (q.lob) {
        // подъезд: козырёк с подсветкой, номер, ступень
        B.box(m - 1.5, m + 1.5, 2.95, 3.1, F, F + 1.15, 0x24282b, PNT, 31);
        B.box(m - 1.3, m + 1.3, 2.93, 2.95, F + 0.15, F + 1.0, 0xffdca8, LMP, 8);
        const ok = e => off(...at(m + e, 0, F + 0.37).filter((_, i) => i != 1));
        if (ok(-1) && ok(1)) B.box(m - 1.0, m + 1.0, 0, 0.13, F, F + 0.36, 0x9a968c, MAT, 23);
        for (const e of [-1, 1]) if (ok(e * 1.35)) B.box(m + e * 1.35 - 0.16, m + e * 1.35 + 0.16, 0, 0.5, F + 0.02, F + 0.3, 0x4a4540, MAT, 23).leaf(m + e * 1.35, 0.5, F + 0.16, 0.16, 0.75, 0x3a6a30, 3, i);
      } else {
        const sw = Math.min(q.w - 0.5, 5.6),
          sh = sw / 4.92,
          sy = Math.min(gh - 0.14, gt + 0.3 + sh + (gh - gt - 0.3 - sh) * 0.4);
        B.box(m - sw / 2, m + sw / 2, sy - sh, sy, F, F + 0.17, 0x1b1d20, PNT, 15);
        B.quad(m - sw / 2, sy - sh, F + 0.172, m + sw / 2, sy - sh, F + 0.172, m + sw / 2, sy, F + 0.172, m - sw / 2, sy, F + 0.172, 0xffffff, PIC, 's' + g);
        if (shut) {
          const h0 = Math.max(gt, 2.9);
          B.quad(m - q.w / 2 + 0.2, 0.02, F + 0.03, m + q.w / 2 - 0.2, 0.02, F + 0.03, m + q.w / 2 - 0.2, h0, F + 0.03, m - q.w / 2 + 0.2, h0, F + 0.03, 0xffffff, PIC, R() < 0.5 ? 'r0' : SHUT);
        } else {
          const D = u + dc * q.w; // ручка и коврик у двери
          if (small) {
            B.lod(1);
            for (const e of [-1, 1]) B.box(D + e * 0.09 - 0.02, D + e * 0.09 + 0.02, 0.85, 1.55, F - 0.02, F + 0.05, 0xc9ced2, MET, 31);
            if (off(...at(D - 0.6, 0, F + 0.37).filter((_, i) => i != 1)) && off(...at(D + 0.6, 0, F + 0.37).filter((_, i) => i != 1))) B.box(D - 0.62, D + 0.62, -0.1, 0.09, F, F + 0.36, 0x7d7a72, MAT, 23);
            if ((kind < 2 || kind == 7) && r2() < 0.7) B.quad(u + 0.42, 0.75, F + 0.02, u + 0.92, 0.75, F + 0.02, u + 0.92, 1.5, F + 0.02, u + 0.42, 1.5, F + 0.02, 0xffffff, PIC, 'm0');
            B.lod(0);
          }
          if (R() < (zn == 'old' || zn == 'sea' ? 0.62 : zn == 'neon' ? 0.4 : 0.34)) awning(m, q.w - 0.7, sy - sh - 0.08, F, AWN[(R() * AWN.length) | 0], R);
          else if (RICH && l.R2() < 0.55) {
            // короб рольставни над стеклом и направляющие по бокам; у части лавок ставню ещё не подняли до конца
            const x0 = m - q.w / 2 + 0.2,
              x1 = m + q.w / 2 - 0.2,
              h = l.R2() < 0.3 ? 0.35 + l.R2() * 0.4 : 0;
            B.box(x0, x1, gt + 0.02, gt + 0.27, F, F + 0.17, 0x6b7074, PNT, 31);
            for (const X of [x0, x1 - 0.07]) B.box(X, X + 0.07, 0, gt + 0.02, F, F + 0.05, 0x565b5f, PNT, 19);
            if (h) B.quad(x0 + 0.07, gt - h, F + 0.03, x1 - 0.07, gt - h, F + 0.03, x1 - 0.07, gt + 0.02, F + 0.03, x0 + 0.07, gt + 0.02, F + 0.03, 0x8d9296, PNT);
          } else if (small && r2() < 0.6) {
            // фонарики над вывеской
            B.lod(1);
            for (let c = -1; c <= 1; c++) {
              const X = m + (c * sw) / 3;
              B.bar(X, sy + 0.12, F, X, sy + 0.24, F + 0.5, 0.03, 0x22262a, PNT);
              B.cyl(X, F + 0.5, sy + 0.08, sy + 0.24, 0.13, 0.04, 8, 0x22262a, PNT, 0);
              B.box(X - 0.07, X + 0.07, sy + 0.07, sy + 0.085, F + 0.43, F + 0.57, 0xffd9a0, LMP, 8);
            }
            B.lod(0);
          }
        }
        // вертикальная вывеска
        if (!l.low && l.h > 10 && R() < ({ neon: 0.8, old: 0.3, down: 0.3, mid: 0.35, mid2: 0.35, sea: 0.35 }[zn] ?? 0.16)) {
          let bx = u + 0.35 + R() * 0.3;
          if (a.st == 2) {
            // у жилых домов балконы: вывеска висит ровно между ними
            const bw = w / Math.max(1, Math.round(w / a.bw));
            bx = -w / 2 + Math.max(1, Math.round((bx + w / 2) / bw)) * bw;
          }
          if (l.bl.every(q => Math.abs(q - bx) > 1.2) && bx < w / 2) {
            l.bl.push(bx);
            blade(bx, gh + 0.5 + R() * (l.h > 22 ? 3.5 : 0.8), F + (l.out?.(bx, 0.5) || 0), (R() * 16) | 0, zn == 'neon' ? 1.25 + R() * 0.35 : 0.95);
          }
        }
      }
      u += q.w;
    });
    // вывеска поперёк тротуара на кованом кронштейне
    if (RICH && l.R2 && !l.low && /old|uni|vill|sea|mid/.test(zn))
      for (const q of l.seg) {
        const X = q[0] + 0.55 + l.R2() * 0.6;
        if (l.R2() > (zn == 'old' ? 0.5 : 0.22) || l.bl.some(e => Math.abs(e - X) < 1.6) || X > w / 2 - 0.6) continue;
        l.bl.push(X);
        const z0 = F + 0.32,
          L = 1.55,
          y = gh + 0.42,
          h = L / 4.92,
          g = 's' + ((l.R2() * SK.length) | 0);
        B.lod(0);
        B.box(X - 0.03, X + 0.03, y, y + h, z0, z0 + L, 0x1b1d20, PNT, 60);
        B.quad(X + 0.033, y, z0 + L, X + 0.033, y, z0, X + 0.033, y + h, z0, X + 0.033, y + h, z0 + L, 0xffffff, PIC, g);
        B.quad(X - 0.033, y, z0, X - 0.033, y, z0 + L, X - 0.033, y + h, z0 + L, X - 0.033, y + h, z0, 0xffffff, PIC, g);
        B.bar(X, y + h + 0.16, F - 0.1, X, y + h + 0.16, z0 + L + 0.06, 0.045, 0x1b1d20, PNT);
        B.lod(1);
        for (const e of [0.18, L - 0.18]) B.bar(X, y + h, z0 + e, X, y + h + 0.16, z0 + e, 0.02, 0x1b1d20, PNT);
        B.bar(X, y + h + 0.78, F - 0.1, X, y + h + 0.18, z0 + 0.62, 0.035, 0x1b1d20, PNT);
        for (let i = 0; i < 8; i++) {
          const u = 0.6 + i * 0.7,
            v = u + 0.7,
            r = 0.15 * (1 - i * 0.07),
            s = 0.15 * (1 - (i + 1) * 0.07);
          B.bar(X, y + h + 0.34 + Math.sin(u) * r, z0 + 0.12 + Math.cos(u) * r, X, y + h + 0.34 + Math.sin(v) * s, z0 + 0.12 + Math.cos(v) * s, 0.02, 0x1b1d20, PNT);
        }
        B.lod(0);
      }
    // за витринами одна коробка на весь дом: видны её бока и зад
    fac.push({
      m: mt(x, y0 - 0.15, z, ry, W - 0.04, gh + 0.13, d + 0.2),
      a: [5, l.seed, 1, 15],
      b: [C0.set(RICH && a.st == 0 ? mix(col, 0x5d5a55, 0.8) : col).r, gh, a.wall || 0, C0.g],
      c: [0.5, 0.2, 3, -1],
      d: [RICH && a.st == 0 ? LW.ashl : Math.floor(l.sk), 0, 0, C0.b],
      col,
    });
    // пояс над лавками
    const cc = a.st == 0 ? 0x2a2f34 : mix(col, 0xe6e0d2, 0.55);
    B.lod(0);
    B.box(-W / 2 - 0.1, W / 2 + 0.1, gh - 0.12, gh + 0.1, F - 0.2, F + 0.22, cc, MAT, 31);
    B.box(-W / 2 - 0.22, W / 2 + 0.22, gh + 0.1, gh + 0.24, F - 0.2, F + 0.36, cc, MAT, 31);
    for (const e of [-1, 1]) B.box(...(e < 0 ? [-W / 2 - 0.2, -W / 2] : [W / 2, W / 2 + 0.2]), gh - 0.12, gh + 0.24, -d / 2 - 0.2, F, cc, MAT, 47);
    // боковая стена первого этажа: афиши, рисунок, служебная дверь. У низких пристроек проездов стена короткая, там им места нет
    if (RICH && l.R2 && !l.low) {
      for (const e of [-1, 1]) if (!lone || lone(...at(e * (W / 2 + 1.2), 0, 0).filter((_, i) => i != 1), l)) flank(B, l, rng(((l.seed * 7919) | 0) + 9 + e), e, W, d, gh, col, small);
    } else if (small && !l.low)
      for (const e of [-1, 1]) {
        if (r2() < 0.45) continue;
        const X = e * (W / 2 + 0.02),
          side = (z0, y, ww, hh, p) => B.quad(X, y, z0 + (e > 0 ? ww : 0), X, y, z0 + (e > 0 ? 0 : ww), X, y + hh, z0 + (e > 0 ? 0 : ww), X, y + hh, z0 + (e > 0 ? ww : 0), 0xe8e4dc, PIC, p);
        B.lod(1);
        if (r2() < 0.35) side(F - 6.4, 0.5, 3.4, 3.4, 'r2');
        else for (let c = 0; c < 3; c++) side(F - 2.2 - c * 1.35, 0.9, 1.2, 1.9, 'p' + ((r2() * 8) | 0));
        side(F - 9.2, 0, 1.3, 2.6, 'd2');
        B.lod(0);
      }
  }
  function awning(m, w, y, F, c, R) {
    const n = Math.max(3, Math.round(w / 0.55)),
      p = 1.15 + R() * 0.35,
      dy = Math.max(0.12, Math.min(0.5 + R() * 0.2, y - 2.4)), // край не ниже 2,1 м: машина проходит под маркизой
      st = R() < 0.6 ? 0xeae4d6 : mix(c, 0x000000, 0.25);
    for (let i = 0; i < n; i++) {
      const a = m - w / 2 + (i / n) * w,
        b = a + w / n,
        q = i % 2 ? st : c;
      B.quad(a, y - dy, F + p, b, y - dy, F + p, b, y, F, a, y, F, q, CLO);
      B.quad(a, y - dy - 0.26, F + p, b, y - dy - 0.26, F + p, b, y - dy, F + p, a, y - dy, F + p, q, CLO);
    }
    B.quad(m - w / 2, y - 0.03, F, m + w / 2, y - 0.03, F, m + w / 2, y - dy - 0.03, F + p, m - w / 2, y - dy - 0.03, F + p, mix(c, 0x000000, 0.45), CLO);
    for (const e of [-1, 1]) B.bar(m + (e * w) / 2, y - dy, F, m + (e * w) / 2, y - dy, F + p, 0.03, 0x2a2d30, PNT);
  }
  function blade(x, y, F, i, k) {
    const w = 0.86 * k,
      h = w * 3.5,
      z0 = F + 0.28;
    B.box(x - 0.09, x + 0.09, y, y + h, z0, z0 + w, 0x1b1d20, PNT, 60);
    B.quad(x + 0.092, y, z0 + w, x + 0.092, y, z0, x + 0.092, y + h, z0, x + 0.092, y + h, z0 + w, 0xffffff, PIC, 'v' + i);
    B.quad(x - 0.092, y, z0, x - 0.092, y, z0 + w, x - 0.092, y + h, z0 + w, x - 0.092, y + h, z0, 0xffffff, PIC, 'v' + i);
    for (const q of [0.12, 0.88]) B.box(x - 0.04, x + 0.04, y + h * q - 0.04, y + h * q + 0.04, F, z0, 0x2a2d30, PNT, 15);
  }
  // ---------- накладное на этажах
  function dress(l, R, a, g, y1, col) {
    // y1: низ этажей над землёй, g: сетка окон
    const { w, d, zn } = l,
      F = d / 2,
      ww = a.w,
      hx = ((ww[2] - ww[0]) * g.bw) / 2,
      top = y1 + g.nf * g.fh,
      lt = mix(col, 0xf2ecdf, 0.6),
      cx = q => -w / 2 + (q + (ww[0] + ww[2]) / 2) * g.bw,
      hash = (q, f) => {
        const v = Math.sin(q * 127.1 + f * 311.7 + l.seed * 17.3) * 43758.5453;
        return v - Math.floor(v);
      };
    B.lod(0);
    if (a.st == 1 || a.st == 4) {
      // пилястры по углам и ступенчатый карниз
      for (const e of [-1, 1]) B.box(e * (w / 2) - 0.32, e * (w / 2) + 0.32, y1, top, F - 0.3, F + 0.13, mix(col, lt, 0.6), MAT, 19);
      [
        [0.14, -0.85, -0.55],
        [0.3, -0.55, -0.25],
        [0.52, -0.25, 0.08],
      ].forEach(([p, b, t]) => {
        B.box(-w / 2 - p, w / 2 + p, top + b, top + t, F - 0.2, F + p, lt, MAT, 31);
        for (const e of [-1, 1]) B.box(...(e < 0 ? [-w / 2 - p, -w / 2] : [w / 2, w / 2 + p]), top + b, top + t, -F - p, F - 0.2, lt, MAT, 47);
      });
      if (g.nf > 2) B.box(-w / 2 - 0.12, w / 2 + 0.12, y1 + g.fh * (g.nf - 1) - 0.12, y1 + g.fh * (g.nf - 1) + 0.1, F - 0.1, F + 0.16, lt, MAT, 31);
      if (small) {
        B.lod(1);
        for (let q = -w / 2 + 0.2; q < w / 2 - 0.1; q += 0.62) B.box(q, q + 0.24, top - 0.52, top - 0.26, F + 0.14, F + 0.42, lt, MAT, 27);
        // подоконники и сандрики на нижних этажах, где их видно
        for (let f = 0; f < Math.min(3, g.nf); f++)
          for (let q = 0; q < g.nb; q++) {
            const X = cx(q),
              yb = y1 + (f + ww[1]) * g.fh,
              yt = y1 + (f + ww[3]) * g.fh;
            B.box(X - hx - 0.16, X + hx + 0.16, yb - 0.15, yb, F, F + 0.19, lt, MAT, 31);
            if (!a.arc) B.box(X - hx - 0.16, X + hx + 0.16, yt + 0.1, yt + 0.24, F, F + 0.17, lt, MAT, 31);
            if (a.tr == 2 && hash(q, f) < 0.5) {
              B.box(X - hx, X + hx, yb, yb + 0.2, F + 0.03, F + 0.24, 0x7a4a30, MAT, 31);
              B.leaf(X, yb + 0.14, F + 0.14, hx * 0.95, 0.42, [0x4f7f36, 0x3f6b2c, 0x9a3a4a][(hash(f, q) * 3) | 0], 2, 0.1);
            }
          }
      }
    } else if (a.st == 2) {
      const cl = [0x8fb0b8, lt, 0x2f3a40, mix(col, 0x5a3020, 0.5)][(l.seed * 7) & 3],
        gl = (l.seed * 7) & 3 ? MAT : GLS,
        P = zn == 'sea' ? 2 : 3,
        mx = Math.min(g.nf, 14);
      for (let q = 0; q < g.nb; q++) {
        if ((q + (l.seed | 0)) % P >= 1.5) continue;
        for (let f = 0; f < mx; f++) {
          const X = cx(q),
            y = y1 + f * g.fh + 0.02,
            b = hx + 0.1,
            e = F + 1.18;
          B.box(X - b, X + b, y - 0.14, y, F, e, 0xc9c5bb, MAT, 31);
          B.box(X - b, X + b, y + 0.02, y + 0.92, e - 0.05, e - 0.01, cl, gl, 48);
          for (const s of [-1, 1]) B.box(X + s * b - 0.02, X + s * b + 0.02, y, y + 0.92, F, e - 0.02, cl, gl, 3);
          B.box(X - b - 0.03, X + b + 0.03, y + 0.92, y + 0.98, e - 0.08, e + 0.02, 0x2a2d30, PNT, 63);
          if (small && f < 6) {
            // жизнь на балконах: цветы, кресло, наружный блок
            const h = hash(q, f);
            B.lod(1);
            if (h < 0.3) B.leaf(X + (h - 0.15) * 4, y + 0.6, e - 0.25, 0.5, 0.75, 0x44702f, 2, h * 9);
            else if (h < 0.45) B.box(X - b + 0.1, X - b + 0.9, y, y + 0.65, F + 0.05, F + 0.4, 0xd8dad6, PNT, 23).quad(X - b + 0.1, y, F + 0.41, X - b + 0.9, y, F + 0.41, X - b + 0.9, y + 0.65, F + 0.41, X - b + 0.1, y + 0.65, F + 0.41, 0xffffff, PIC, 'g0');
            B.lod(0);
          }
        }
      }
      B.box(-w / 2 - 0.12, w / 2 + 0.12, top - 0.3, top + 0.06, F - 0.2, F + 0.14, lt, MAT, 31);
    } else if (a.st == 3) {
      if (a === ARCH.deco) for (let q = 0; q <= g.nb; q++) B.box(-w / 2 + q * g.bw - 0.17, -w / 2 + q * g.bw + 0.17, y1, top + 0.5, F - 0.05, F + 0.24, mix(col, lt, 0.35), MAT, 23);
      B.box(-w / 2 - 0.16, w / 2 + 0.16, top - 0.35, top + 0.08, F - 0.2, F + 0.18, lt, MAT, 31);
    } else if (a === ARCH.fins) for (let q = 0; q <= g.nb; q++) B.box(-w / 2 + q * g.bw - 0.05, -w / 2 + q * g.bw + 0.05, y1, top + 0.4, F, F + 0.32, 0xc4c8ca, PNT, 23);
    // пожарная лестница
    if ((a.st == 4 || a === ARCH.brick) && g.nf > 1 && R() < (zn == 'neon' ? 0.75 : zn == 'old' || zn == 'works' ? 0.3 : 0.2)) {
      // лестница встаёт там, где нет вертикальных вывесок
      for (let t = 0; t < 8; t++) {
        const X = (R() - 0.5) * (w - 6);
        if ((l.bl || []).some(q => Math.abs(q - X) < 2.3)) continue;
        escape(X, F, y1, g, small);
        l.esc = X;
        break;
      }
    }
    if (!small) return;
    // водосточные трубы, кондиционеры под окнами
    B.lod(1);
    if (a.st && a.st != 3)
      for (const e of [-1, 1]) {
        const X = e * (w / 2 - 0.55);
        B.cyl(X, F + 0.12, l.gh + 0.25, top - 0.5, 0.065, 0.065, 6, 0x5a5f62, PNT, 0);
        for (let q = l.gh + 1.4; q < top - 1; q += 3) B.box(X - 0.1, X + 0.1, q, q + 0.06, F, F + 0.2, 0x4a4f52, PNT, 31);
      }
    const ac = zn == 'neon' ? 0.34 : zn == 'sleep' || zn == 'mid' || zn == 'mid2' ? 0.16 : zn == 'old' ? 0.07 : 0;
    if (a.st && ac && a.w[1] > 0.1)
      for (let f = 0; f < Math.min(5, g.nf); f++)
        for (let q = 0; q < g.nb; q++) {
          if (hash(q + 9, f) > ac) continue;
          const X = cx(q) + 0.15,
            y = y1 + (f + ww[1]) * g.fh - 0.85;
          if (y < 2.4 || Math.abs(X - (l.esc ?? 99)) < 2.5 || l.bl?.some(e => Math.abs(e - X) < 0.6)) continue;
          B.box(X - 0.42, X + 0.42, y, y + 0.62, F + 0.06, F + 0.4, 0xd3d6d2, PNT, 15);
          B.quad(X - 0.42, y, F + 0.4, X + 0.42, y, F + 0.4, X + 0.42, y + 0.62, F + 0.4, X - 0.42, y + 0.62, F + 0.4, 0xffffff, PIC, 'g0');
        }
    B.lod(0);
  }
  function escape(X, F, y1, g, near) {
    const c = 0x2a2422,
      w = 1.9,
      e = F + 1.25,
      n = Math.min(g.nf, 7);
    // если лавок внизу нет, первый пролёт висит над головой: у земли в него въехала бы машина
    for (let f = y1 > 2 ? 0 : Math.ceil((3.4 - y1) / g.fh); f < n; f++) {
      const y = y1 + f * g.fh + 0.1;
      B.lod(0);
      B.box(X - w, X + w, y - 0.06, y, F, e, c, MET, 31);
      for (const h of [0.5, 1]) B.box(X - w, X + w, y + h - 0.025, y + h + 0.025, e - 0.05, e, c, MET, 55);
      if (near) {
        B.lod(1);
        for (const s of [-1, 1]) {
          for (const h of [0.5, 1]) B.box(X + s * w - 0.025, X + s * w + 0.025, y + h - 0.025, y + h + 0.025, F, e, c, MET, 7);
          B.box(X + s * w - 0.03, X + s * w + 0.03, y, y + 1, e - 0.05, e, c, MET, 51);
        }
        for (let q = -3; q <= 3; q++) B.box(X + q * 0.5 - 0.012, X + q * 0.5 + 0.012, y, y + 1, e - 0.035, e - 0.012, c, MET, 19);
      }
      if (f < n - 1) {
        const s = f % 2 ? 1 : -1;
        B.lod(0);
        for (const zz of [0.35, 0.95]) B.bar(X - s * 1.5, y, F + zz, X + s * 1.2, y + g.fh, F + zz, 0.05, c, MET, 0.16);
        if (near) {
          B.lod(1);
          for (let q = 1; q < 11; q++) {
            const t = q / 11;
            B.box(X - s * 1.5 + s * 2.7 * t - 0.12, X - s * 1.5 + s * 2.7 * t + 0.12, y + g.fh * t - 0.02, y + g.fh * t + 0.02, F + 0.35, F + 0.95, c, MET, 28);
          }
        }
      }
    }
    B.lod(0);
  }
  // ---------- крыши
  function pitched(l, R, y, w, d, col) {
    // вальмовая черепичная крыша со слуховыми окнами и трубами
    const o = 0.55,
      a = w / 2 + o,
      b = d / 2 + o,
      h = Math.min(a, b) * (0.5 + R() * 0.2),
      rx = Math.max(0, a - b * 0.95),
      rz = Math.max(0, b - a * 0.95),
      c = [0x664840, 0x705048, 0x583f3a, 0x4a4e54, 0x62544c][(R() * 5) | 0];
    B.quad(-a, y, b, a, y, b, rx, y + h, rz, -rx, y + h, rz, c, TIL);
    B.quad(a, y, -b, -a, y, -b, -rx, y + h, -rz, rx, y + h, -rz, c, TIL);
    B.quad(a, y, b, a, y, -b, rx, y + h, -rz, rx, y + h, rz, c, TIL);
    B.quad(-a, y, -b, -a, y, b, -rx, y + h, rz, -rx, y + h, -rz, c, TIL);
    B.box(-a, a, y - 0.16, y, -b, b, 0x5a4a3c, MAT, 59);
    const n = Math.max(1, Math.round(w / 6)),
      t = 0.34,
      Z = b - (b - rz) * t;
    for (let i = 0; i < n; i++) {
      const X = ((i + 0.5) / n - 0.5) * Math.max(3, w * 0.75),
        Y0 = y + h * t * 0.55,
        Y1 = Y0 + 1.5,
        zf = b - (b - rz) * t * 0.55,
        zb = zf - ((b - rz) * 1.5) / h;
      B.box(X - 0.7, X + 0.7, Y0, Y1, zb, zf, mix(col, 0xf0eadc, 0.5), MAT, 19);
      B.quad(X - 0.5, Y0 + 0.15, zf + 0.02, X + 0.5, Y0 + 0.15, zf + 0.02, X + 0.5, Y1 - 0.12, zf + 0.02, X - 0.5, Y1 - 0.12, zf + 0.02, 0x2a3a44, GLS);
      B.quad(X - 0.85, Y1 - 0.05, zf + 0.15, X, Y1 + 0.6, zf + 0.15, X, Y1 + 0.6, zb - 0.6, X - 0.85, Y1 - 0.05, zb, c, TIL);
      B.quad(X, Y1 + 0.6, zf + 0.15, X + 0.85, Y1 - 0.05, zf + 0.15, X + 0.85, Y1 - 0.05, zb, X, Y1 + 0.6, zb - 0.6, c, TIL);
      B.quad(X - 0.7, Y1 - 0.05, zf + 0.01, X + 0.7, Y1 - 0.05, zf + 0.01, X + 0.01, Y1 + 0.5, zf + 0.01, X - 0.01, Y1 + 0.5, zf + 0.01, mix(col, 0xf0eadc, 0.5), MAT);
    }
    for (let i = 0; i < 1 + R() * 2; i++) {
      const X = (R() - 0.5) * w * 0.7,
        zz = (R() - 0.5) * d * 0.3;
      B.box(X - 0.45, X + 0.45, y + h * 0.4, y + h + 1.1, zz - 0.35, zz + 0.35, 0x8a5a48, MAT, 55);
      B.box(X - 0.55, X + 0.55, y + h + 1.1, y + h + 1.25, zz - 0.45, zz + 0.45, 0xa8a296, MAT, 63);
      for (const q of [-0.2, 0.2]) B.cyl(X + q, zz, y + h + 1.25, y + h + 1.65, 0.12, 0.1, 7, 0x9a5a3c);
    }
    return h;
  }
  function flat(l, R, y, w, d, col, a) {
    // плоская крыша: парапет, вход, вентиляция, баки, антенны
    const a_ = w / 2 - 0.1,
      b_ = d / 2 - 0.1,
      pc = a.st == 0 ? 0x34393e : mix(col, 0xe0d9ca, 0.45),
      ph = 0.75;
    B.lod(0);
    for (const e of [-1, 1]) {
      B.box(-a_, a_, y, y + ph, e * b_ - 0.14, e * b_ + 0.14, pc, MAT, 52);
      B.box(e * a_ - 0.14, e * a_ + 0.14, y, y + ph, -b_, b_, pc, MAT, 7);
    }
    const free = [],
      put = (sx, sz) => {
        for (let t = 0; t < 12; t++) {
          const X = (R() - 0.5) * (w - sx - 2),
            Z = (R() - 0.5) * (d - sz - 2);
          if (free.every(q => Math.abs(q[0] - X) > (q[2] + sx) / 2 + 0.4 || Math.abs(q[1] - Z) > (q[3] + sz) / 2 + 0.4)) {
            free.push([X, Z, sx, sz]);
            return [X, Z];
          }
        }
        return null;
      };
    let p = put(3.4, 4.2);
    if (p) {
      // будка лифта с дверью и антенной
      const [X, Z] = p;
      B.box(X - 1.7, X + 1.7, y, y + 2.7, Z - 2.1, Z + 2.1, mix(pc, 0x8d8980, 0.5), MAT, 55);
      B.box(X - 1.85, X + 1.85, y + 2.7, y + 2.85, Z - 2.25, Z + 2.25, 0x4a4f54, MAT, 63);
      if (small) {
        B.lod(1);
        B.quad(X - 0.5, y, Z + 2.12, X + 0.5, y, Z + 2.12, X + 0.5, y + 2.1, Z + 2.12, X - 0.5, y + 2.1, Z + 2.12, 0xffffff, PIC, 'd2');
        B.lod(0);
      }
      if (R() < 0.7) {
        const hh = 3 + R() * 4;
        B.bar(X + 1, y + 2.8, Z, X + 1, y + 2.8 + hh, Z, 0.07, 0x8a8e92, MET);
        for (let q = 0; q < 3; q++) B.bar(X + 0.3, y + 2.8 + hh * (0.6 + q * 0.16), Z, X + 1.7, y + 2.8 + hh * (0.6 + q * 0.16), Z, 0.035, 0x8a8e92, MET);
      }
    }
    const big = w * d > 300,
      na = 1 + ((R() * (big ? 5 : 3)) | 0);
    for (let i = 0; i < na; i++) {
      if (!(p = put(1.7, 1.3))) break;
      const [X, Z] = p,
        h = 1 + R() * 0.5;
      B.box(X - 0.8, X + 0.8, y + 0.25, y + 0.25 + h, Z - 0.55, Z + 0.55, 0xb9bdbc, PNT, 55);
      if (small) {
        B.lod(1);
        B.quad(X - 0.8, y + 0.25, Z + 0.56, X + 0.8, y + 0.25, Z + 0.56, X + 0.8, y + 0.25 + h, Z + 0.56, X - 0.8, y + 0.25 + h, Z + 0.56, 0xffffff, PIC, i % 2 ? 'g0' : 'g1');
        B.lod(0);
      }
    }
    if (big && (p = put(6, 1.1))) {
      // короб вентиляции с коленом
      const [X, Z] = p;
      B.box(X - 3, X + 3, y + 0.5, y + 1.3, Z - 0.45, Z + 0.45, 0xa9adb0, MET, 63);
      B.box(X + 2.2, X + 3, y + 1.3, y + 2.2, Z - 0.45, Z + 0.45, 0xa9adb0, MET, 55);
      for (const q of [-2.4, 0, 2.4]) B.box(X + q - 0.05, X + q + 0.05, y, y + 0.5, Z - 0.35, Z + 0.35, 0x4a4f54, MET, 51);
    }
    for (let i = 0; i < 2 + R() * 3; i++)
      if ((p = put(0.6, 0.6))) {
        B.cyl(p[0], p[1], y, y + 0.9, 0.16, 0.16, 7, 0x8f9497, MET, 0);
        B.cyl(p[0], p[1], y + 0.9, y + 1.15, 0.3, 0.12, 7, 0x8f9497, MET);
      }
    const zn = l.zn;
    if ((a.st == 1 || a.st == 4) && R() < (zn == 'neon' || zn == 'works' ? 0.7 : 0.3) && (p = put(4, 4))) {
      // деревянный бак на ногах
      const [X, Z] = p;
      for (const i of [-1, 1]) for (const j of [-1, 1]) B.bar(X + i * 1.25, y, Z + j * 1.25, X + i * 1.05, y + 2.2, Z + j * 1.05, 0.14, 0x34383c, MET);
      B.box(X - 1.5, X + 1.5, y + 2.15, y + 2.3, Z - 1.5, Z + 1.5, 0x34383c, MET, 63);
      B.cyl(X, Z, y + 2.3, y + 5, 1.62, 1.62, 14, 0x6a4a34, MAT, 0);
      for (const q of [2.8, 3.7, 4.5]) B.cyl(X, Z, y + q, y + q + 0.07, 1.65, 1.65, 14, 0x2e3134, MET, 0);
      B.cyl(X, Z, y + 5, y + 6.1, 1.85, 0.05, 14, 0x3b3f43, MAT, 0);
    }
    if ((zn == 'tech' || zn == 'stad' || zn == 'air') && w > 16)
      for (let i = 0; i < 6; i++)
        if ((p = put(3.4, 1.9))) {
          const [X, Z] = p;
          B.quad(X - 1.6, y + 0.25, Z + 0.8, X + 1.6, y + 0.25, Z + 0.8, X + 1.6, y + 1.15, Z - 0.7, X - 1.6, y + 1.15, Z - 0.7, 0x14233c, GLS);
          B.quad(X + 1.6, y + 0.22, Z + 0.8, X - 1.6, y + 0.22, Z + 0.8, X - 1.6, y + 1.12, Z - 0.7, X + 1.6, y + 1.12, Z - 0.7, 0x5a5f63, PNT);
          B.box(X - 1.5, X + 1.5, y, y + 1.1, Z - 0.72, Z - 0.66, 0x6d7378, MET, 48);
        }
    if ((zn == 'sea' || zn == 'mid2' || zn == 'biz' || zn == 'neon') && l.h < 45 && R() < 0.45 && (p = put(6, 5))) {
      // терраса на крыше: навес, гирлянда, кадки
      const [X, Z] = p;
      for (const i of [-1, 1]) for (const j of [-1, 1]) B.box(X + i * 2.7 - 0.07, X + i * 2.7 + 0.07, y, y + 2.6, Z + j * 2.1 - 0.07, Z + j * 2.1 + 0.07, 0x6a4a30, MAT, 51);
      for (let q = -5; q <= 5; q++) B.box(X + q * 0.55 - 0.05, X + q * 0.55 + 0.05, y + 2.6, y + 2.75, Z - 2.4, Z + 2.4, 0x7a5638, MAT, 63);
      for (let q = -2; q <= 2; q++) for (const j of [-1, 1]) B.box(X + q * 1.2 - 0.06, X + q * 1.2 + 0.06, y + 2.42, y + 2.56, Z + j * 2.1 - 0.06, Z + j * 2.1 + 0.06, 0xffcf87, LMP, 59);
      for (const i of [-1, 1]) B.box(X + i * 2.7 - 0.4, X + i * 2.7 + 0.4, y, y + 0.55, Z - 3.1, Z - 2.4, 0x5a5048, MAT, 55).leaf(X + i * 2.7, y + 0.5, Z - 2.75, 0.75, 1.3, 0x3f6b2c, 3, i);
    }
    if (RICH) roofKit(B, l, l.R2, a, y, w, d, put);
    if (l.h > 62) {
      B.bar(0, y, 0, 0, y + 9 + R() * 8, 0, 0.24, 0x8a8e92, MET);
      red.push(mt(...at(0, y + 17, 0), 0, 1, 1, 1));
    }
    if (l.shop && l.h < 40 && l.h > 9 && R() < 0.34) {
      // щит на фермах
      const bw = Math.min(12, w * 0.62),
        yb = y + 4.4;
      boards.push([...at(0, yb, d / 2 - 1.2), l.ry, bw, 5.4, (R() * 8) | 0]);
      for (let q = 0; q < 4; q++) {
        const X = (q / 3 - 0.5) * (bw - 1);
        B.bar(X, y, d / 2 - 1.35, X, yb + 2.6, d / 2 - 1.35, 0.14, 0x34393d, MET);
        B.bar(X, y, d / 2 - 3.6, X, yb + 1.6, d / 2 - 1.45, 0.11, 0x34393d, MET);
      }
      B.box(-bw / 2, bw / 2, yb - 2.95, yb - 2.85, d / 2 - 1.3, d / 2 - 0.5, 0x34393d, MET, 63);
    } else if (l.shop && l.h >= 26 && R() < 0.3 && a.st != 2 && l.esc == null) boards.push([...at((R() - 0.5) * w * 0.2, 15 + R() * 6, l.d / 2 + 0.35 + (l.sp || []).reduce((m, q) => Math.max(m, q.p), 0)), l.ry, 7, 9.5, (R() * 8) | 0]);
  }
  const at = (X, y, Z) => [B.x + B.c * X + B.s * Z, B.y + y, B.z - B.s * X + B.c * Z];
  // ---------- дом целиком
  function building(x, z, ry, w, d, h, st, o = {}) {
    const yl = Math.min(hAt(x, z), lump(x, z)) - (o.base ?? 0),
      // лавки стоят вровень с тротуаром, а не в яме: уровень берём у входа, ниже него цоколь
      y0 = o.shop && !o.base ? Math.max(yl, o.low ? hAt(x, z) : hAt(x + Math.sin(ry) * (d / 2), z + Math.cos(ry) * (d / 2))) : yl,
      R = rng(((x * 73 + z * 179 + w * 911) | 0) >>> 0 || 7),
      zn = o.zn;
    for (let i = 0; i < 4; i++) R();
    // вид из набора района, но того же рода, что задан участком: от него зависит звук удара о стену
    const L = ZONE[zn] || FAR,
      same = o.wall ? L.filter(q => ARCH[q[0]].st == st) : L,
      [name, cs] = pick(same.length ? same : L, R()),
      a = ARCH[name],
      seed = R() * 97,
      col = calm(new T.Color(cs[(R() * cs.length) | 0]).offsetHSL((R() - 0.5) * 0.02, (R() - 0.5) * 0.06, (R() - 0.5) * 0.06), name).getHex(),
      lit = 0.25 + R() * 0.4,
      sk = skinOf(name, seed, zn),
      l = { x, z, ry, w, d, h, y0, zn, seed, sk, shop: o.shop, low: o.low };
    B.set(x, y0, z, ry);
    let y = y0 - 1.2,
      bh = h + 1.2,
      gh = 0;
    const rich = RICH && !o.far && !o.low,
      R2 = (l.R2 = rng(((x * 131 + z * 57 + d * 313) | 0) >>> 0 || 3)); // отделка полного режима: свой счёт, чтобы сами дома у всех были одинаковы
    for (let i = 0; i < 4; i++) R2();
    if (o.shop) {
      if (y0 - yl > 0.04) TR(x, yl - 1.2, z, ry, w + 0.26, y0 - yl + 1.25, d + 0.26, 0x77726a);
      gh = l.gh = o.low ? 4.6 : zn == 'old' || zn == 'sea' ? 4.3 : zn == 'down' || zn == 'biz' || zn == 'shop' ? 5 + R() * 0.7 : 4.6;
      if (rich && !(h > 46 && a.st != 2)) {
        const nb = Math.max(1, Math.round(w / a.bw)),
          bw = w / nb,
          sp = (l.sp = plan(a, name, nb, Math.max(1, Math.round((h - gh) / a.fh)), R2, zn, h));
        // насколько стена выступает у точки X, с запасом e в стороны
        l.out = (X, e = 0) => sp.reduce((m, q) => (X + e > q.a * bw - w / 2 && X - e < q.b * bw - w / 2 ? Math.max(m, q.p) : m), 0);
      }
      shops(l, R, gh, a, col);
      if (o.low) {
        TR(x, y0 + 4.4, z, ry, w + 0.1, h - 4.3, d + 0.1, 0x3a4046);
        return l;
      }
      y = y0 + gh;
      bh = h - gh;
    } else {
      l.gh = 0;
      if (rich && !(o.base < 0)) {
        // дом без лавок стоит на цоколе, а не утоплен окнами в землю
        TR(x, y0 - 2.4, z, ry, w + 0.16, 3.0, d + 0.16, mix(col, 0x6d675e, 0.65));
        y = y0 + 0.55;
        bh = h - 0.55;
        yard(B, l, R2, a, w, d, col, !o.inner);
      }
    }
    // высокие дома уступами
    const slim = !(a.st == 2 && o.shop) && h > 46 && R() < 0.72,
      tiers = slim ? (h > 85 ? 3 : 2) : 1,
      cor = a.st == 1 || a.st == 4 ? 0.12 : 0.1;
    let ww = w,
      dd = d,
      rem = bh,
      g0 = null;
    for (let t = 0; t < tiers; t++) {
      const th = t == tiers - 1 ? rem : rem * (0.52 + R() * 0.12),
        g = wall(x, y, z, ry, ww, th, dd, rich && a.st == 1 && seed % 1 < 0.62 ? { ...a, quo: 1 } : a, seed + t, lit, col, sk);
      if (!t) g0 = g;
      if (rich) {
        const sp = (!t && l.sp) || [],
          Y1 = y - y0;
        // выступы и эркеры: ещё одна коробка той же стены, окна в ней продолжают сетку дома
        for (const q of sp) {
          const n = q.b - q.a,
            c = at(-ww / 2 + ((q.a + q.b) / 2) * g.bw, Y1 + q.f0 * g.fh, dd / 2 + q.p / 2 - 0.2);
          wall(c[0], c[1], c[2], ry, n * g.bw, (q.f1 - q.f0) * g.fh, q.p + 0.4, a, seed + t, lit, col, sk);
        }
        if ((a.st == 4 || a === ARCH.brick) && !t && !o.inner && g.nf > 1 && R2() < (zn == 'neon' ? 0.75 : zn == 'old' || zn == 'works' ? 0.3 : 0.2))
          for (let i = 0; i < 10; i++) {
            const X = (R2() - 0.5) * (ww - 6);
            if ((l.bl || []).some(e => Math.abs(e - X) < 2.3) || l.out?.(X, 2.3)) continue;
            escape(X, dd / 2, Y1, g, small);
            l.esc = X;
            break;
          }
        const gs = { ...g, nb: Math.max(1, Math.round(dd / g.bw)) };
        gs.bw = dd / gs.nb;
        for (let k = 0; k < 4; k++) {
          B.set(x, y0, z, ry + (k * Math.PI) / 2);
          dressR(B, l, R2, a, name, { side: t ? k || 2 : k, w: k % 2 ? dd : ww, d: k % 2 ? ww : dd, y1: Y1, g: k % 2 ? gs : g, sp: k ? [] : sp }, col);
        }
        B.set(x, y0, z, ry);
      } else if (!t && !o.far && !o.inner) dress(l, R, a, g, y - y0, col);
      y += th;
      rem -= th;
      TR(x, y - 0.3, z, ry, ww + cor * 2, 0.34, dd + cor * 2, a.st == 0 ? 0x2a2f35 : mix(col, 0xd6cdb9, 0.5), 1);
      if (t < tiers - 1) {
        if (!o.far) {
          B.lod(0);
          for (const e of [-1, 1]) {
            B.box(-ww / 2, ww / 2, y - y0, y - y0 + 0.9, e * (dd / 2 - 0.15) - 0.1, e * (dd / 2 - 0.15) + 0.1, a.st ? mix(col, 0xe0d9ca, 0.4) : 0x3a4046, MAT, 52);
            B.box(e * (ww / 2 - 0.15) - 0.1, e * (ww / 2 - 0.15) + 0.1, y - y0, y - y0 + 0.9, -dd / 2, dd / 2, a.st ? mix(col, 0xe0d9ca, 0.4) : 0x3a4046, MAT, 7);
          }
        }
        ww *= 0.8;
        dd *= 0.8;
      }
    }
    if (o.far) {
      // дальний дом: надстройка и мачта из тех же коробок
      TR(x, y, z, ry, ww * 0.35, 3 + R() * 3, dd * 0.4, 0x6a6e72);
      if (h > 50) TR(x, y, z, ry, 0.5, 14 + R() * 12, 0.5, 0x8a8e92);
      return l;
    }
    const steep = (zn == 'old' && a.st == 1 && R() < 0.72) || (zn == 'vill' && R() < 0.85) || (zn == 'uni' && !o.inner && R() < 0.4) || (zn == 'mid' && a === ARCH.classic && R() < 0.5);
    l.top = y - y0;
    if (rich) {
      const Y = y - y0 + 0.04;
      // угловая башенка только там, где рядом нет другого дома
      if (a.st == 1 && h < 34 && l.shop && /old|uni|mid|neon/.test(zn) && R2() < 0.3 && !(l.sp || []).some(q => !q.a || q.b >= g0.nb) && lone) {
        const e = R2() < 0.5 ? -1 : 1;
        if (lone(...at(e * (w / 2 + 0.6), 0, d / 2).filter((_, i) => i != 1), l) && !(l.bl || []).some(q => Math.abs(q - (e * w) / 2) < 2.4)) turret(B, l, e, w, d, l.gh + 0.02, g0, Y, col, R2);
      }
      if ((steep || (a.st == 1 && zn != 'sea')) && h < 34 && (R2() < 0.5 || !steep)) return mansard(B, l, R2, Y, ww, dd, col, g0), l;
      if (h > 46 && a.st != 2 && R2() < 0.75) return crown(B, l, R2, a, Y, ww, dd, col), l;
    }
    if (steep && h < 34) pitched(l, R, y - y0 + 0.04, ww, dd, col);
    else flat(l, R, y - y0 + 0.04, ww, dd, col, a);
    return l;
  }
  // ---------- сборка
  // полный режим: стены лежат участками по 900 метров, рисуются только те, что попали в кадр или в карту теней, ближние первыми
  const parts = (L, m) => {
    if (!RICH) return [L];
    const Q = new Map();
    for (const e of L) {
      const q = m(e).elements,
        k = Math.floor((q[12] + 2250) / 900) * 64 + Math.floor((q[14] + 2250) / 900);
      (Q.get(k) || Q.set(k, []).get(k)).push(e);
    }
    return [...Q.values()];
  };
  function finish() {
    const C = new T.Color(),
      fm = facadeMat(A, uDl);
    if (RICH) {
      // где на дороге стоит лицо дома: по этим числам фонари освещают стены (facade.js, LAMPW)
      const p = new T.Vector3();
      for (const e of fac) {
        const at = (x, z) => onRoad(p.set(x, 0, z).applyMatrix4(e.m).x, p.z),
          a = at(-0.5, 0.5),
          b = a && at(0.5, 0.5),
          c = b && at(0, -0.5),
          M = e.m.elements,
          w = Math.hypot(M[0], M[2]);
        e.e = c && a.d * b.d > 0 && Math.abs(a.d) < 60 && Math.abs(c.d) > Math.abs(a.d + b.d) / 2 && Math.abs(b.s - a.s) > w * 0.6 && Math.abs(b.s - a.s) < w * 1.7 ? [a.s, b.s, (a.d + b.d) / 2, 1] : [0, 0, 99, 0];
      }
    }
    for (const L of parts(fac, e => e.m)) {
      const n = L.length,
        g = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
        o = new T.InstancedMesh(g, fm, n);
      for (const [k, f] of [
        ['iA', 'a'],
        ['iB', 'b'],
        ['iC', 'c'],
        ['iD', 'd'],
        ...(RICH ? [['iE', 'e']] : []),
      ]) {
        const q = new Float32Array(n * 4);
        L.forEach((e, i) => q.set(e[f], i * 4));
        g.setAttribute(k, new T.InstancedBufferAttribute(q, 4));
      }
      L.forEach((e, i) => {
        o.setMatrixAt(i, e.m);
        o.setColorAt(i, C.set(e.col));
      });
      o.computeBoundingSphere();
      o.frustumCulled = RICH;
      add(o, 1, 1);
    }
    const plain = fx(new T.MeshStandardMaterial({ roughness: 0.85 }), {
        key: RICH ? 'trimR' : 'trim3',
        u: { ...(RICH ? wallU({}) : {}), tN: U.noiseT },
        vp: 'varying vec3 vT,vTn,vTw;flat varying vec3 vTs;' + (RICH ? 'flat varying vec3 vTx;' : ''),
        v: [
          [
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvTs=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vT=position*vTs;vTn=normal;vTw=(instanceMatrix*vec4(position,1.)).xyz;' + (RICH ? 'vTx=normalize(instanceMatrix[0].xyz);' : ''),
          ],
        ],
        fp: (RICH ? CLADR + 'flat varying vec3 vTx;' : '') + 'uniform sampler2D tN;varying vec3 vT,vTn,vTw;flat varying vec3 vTs;',
        f: [
          [
            '#include <color_fragment>',
            RICH ? TRIMR : `#include <color_fragment>
          if(vTn.y>.5&&min(vTs.x,vTs.z)>3.){vec3 n=texture2D(tN,vTw.xz*.045).rgb,m=texture2D(tN,vTw.xz*.013).rgb;vec2 b=vTs.xz*.5-abs(vT.xz);float ed=min(b.x,b.y);vec2 q=abs(fract(vT.xz/vec2(1.1,8.))-.5);vec3 c=mix(vec3(.10,.10,.105),vec3(.26,.25,.23),smoothstep(.3,.7,m.g))*(.72+.5*n.g);c*=1.-.3*step(.48,q.x)*(1.-smoothstep(.1,.5,fwidth(vT.x)));c=mix(c,vec3(.045),smoothstep(.62,.72,n.b*.6+m.r*.45)*.5);diffuseColor.rgb=mix(c,diffuseColor.rgb,1.-step(.45,ed));}
          else{vec2 q=vec2(abs(vTn.x)>.5?vT.z:vT.x,vT.y);vec3 n=texture2D(tN,q*vec2(.31,.045)+vTs.xz).rgb,m=texture2D(tN,q*.07+vTs.zx).rgb;diffuseColor.rgb*=.80+.24*m.g+.12*n.r;}`,
          ],
          ...(RICH ? [['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(dot(wNm,wNm)>1e-6)normal=normalize(normal+(viewMatrix*vec4(tT*wNm.x+tB*wNm.y,0.)).xyz);']] : []),
        ],
      }),
      tg = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    for (const L of parts(trim, f => f[0])) {
      const t = new T.InstancedMesh(tg, plain, L.length);
      L.forEach((f, i) => {
        t.setMatrixAt(i, f[0]);
        t.setColorAt(i, C.set(f[1]));
      });
      if (RICH) t.computeBoundingSphere();
      t.frustumCulled = RICH;
      add(t, 1, 1);
    }
    B.finish(add, cells, blockMat(A, 1, RICH, RICH ? uDl : null));
    S.userData.block = { tris: B.tris, meshes: B.meshes };
  }
  return { building, finish, glow, B, wall, TR, ARCH, skinOf, counts: () => ({ fac: fac.length, trim: trim.length }) };
}
