// Город за домами трассы (полный режим): кварталы между улицами, дворы с деревьями и силуэты вдали.
// Улицы сеткой W на H метров, повёрнутой на A; ту же сетку рисует на земле QUARF, поэтому дома, тротуары и дорожки сходятся сами.
// Стены лежат в общем списке домов (houses.js), скаты и шпили в слое 3 сетки кварталов (block.js): новых вызовов отрисовки почти нет.
// Лёгкий режим сюда не заходит: у него прежние дальние дома
import * as T from 'three';
import { rng } from './sim.js';
import { K } from './block.js';
import { LG } from './tex.js';
const { MAT, PNT, GLS, LMP, TIL, STN, BRK, SLT, MET } = K;
export const QG = { W: 104, H: 84, S: 13, A: 0.19 };
const CA = Math.cos(QG.A),
  SA = Math.sin(QG.A),
  mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t).getHex(),
  ss = (a, b, x) => ((x = Math.max(0, Math.min(1, (x - a) / (b - a)))), x * x * (3 - 2 * x));
// чем застроен квартал: peri дома по краю и двор внутри, tow башни, slab корпуса спального района, ind цеха, cot домики
const KIND = { old: 'peri', neon: 'peri', uni: 'peri', mid: 'peri', down: 'tow', biz: 'tow', tech: 'tow', shop: 'tow', sleep: 'slab', mid2: 'slab', sea: 'slab', stad: 'slab', works: 'ind', port: 'ind', vill: 'cot' };
export const kindAt = (k, d) => (d > 660 ? '' : KIND[k] || (k == 'park' && d > 150 ? 'peri' : /hwy|air/.test(k) && d > 250 ? 'slab' : ''));
// маска земли: [есть ли улицы, сколько зелени внутри квартала]
export const landMask = (k, d, wet) => {
  const t = kindAt(k, d);
  return [t && t != 'cot' ? ss(40, 56, d) * (1 - ss(600, 660, d)) * ss(-14, -30, wet) : 0, t == 'slab' ? 1 : t == 'peri' ? 0.6 : 0.15];
};
// земля: проезжая часть с разметкой, бордюр, плитка, двор с дорожкой, газон или стоянка. m.z маска, m.y зелень
export const QUARF = `{float ur=smoothstep(.30,.62,vK.z)*step(.9,vNn.y+.02);if(ur>.01){vec2 q=vec2(${CA.toFixed(5)}*p.x+${SA.toFixed(5)}*p.y,-${SA.toFixed(5)}*p.x+${CA.toFixed(5)}*p.y),Bq=vec2(${QG.W}.,${QG.H}.),id=floor(q/Bq),l=q-(id+.5)*Bq,e=Bq*.5-abs(l);float w=min(e.x,e.y),wx=max(e.x,e.y),al=e.x<e.y?l.y:l.x,pa=max(length(vec2(length(x),length(y)))*.7,.01),sd=e.x<e.y?sign(l.x):sign(l.y);
  float hs=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);vec4 q4=grC(${LG.asp2},p,x,y);float lq_=lu(q4.rgb)*GI[${LG.asp2}];vec3 as=vec3(.066,.067,.071)*lq_*(.72+.6*n.g),cn=vec3(.235,.228,.215)*(.55+.45*lq_)*(.78+.4*n.g);{vec2 tj=abs(fract(q/1.2)-.5);cn*=1.-.35*smoothstep(.47,.5,max(tj.x,tj.y))*(1.-smoothstep(.1,.5,pa));}
  vec3 in_=g*(.86+.2*n5.g);float de=w-${(QG.S / 2).toFixed(1)};
  // двор: у домов отмостка, дальше дорожка кругом, газон или стоянка
  float ap=1.-smoothstep(15.2-pa,15.2+pa,de),pth=(1.-smoothstep(1.-pa,1.+pa,abs(de-19.5)));{vec2 dg=l;pth=max(pth,step(19.,de)*(1.-smoothstep(.9-pa,.9+pa,abs(dg.x*.62+dg.y*(hs>.5?.78:-.78)))));}
  vec3 yard=mix(in_,vec3(.27,.235,.18)*(.6+.5*lq_)*(.8+.4*n5.r),pth);yard=mix(yard,mix(cn*.8,in_,step(.5,vK.y)*.75),ap);
  float pk=step(vK.y,mix(.95,.35,step(.42,hs)))*step(20.5,de);if(pk>.5){float cy=fract(l.x/2.6);yard=mix(yard,as*1.15,1.);yard=mix(yard,vec3(.42),(1.-smoothstep(.02,.02+pa*.4,abs(cy-.5)))*step(abs(abs(l.y)-6.),2.4)*.8);}
  if(vK.y<.3)yard=mix(yard,cn*.92,step(de,20.5));
  c=mix(c,yard,ur);
  float rd=1.-smoothstep(4.15-pa,4.15+pa,w),cb=(1.-smoothstep(.13,.13+pa,abs(w-4.3))),sw=1.-smoothstep(6.5-pa,6.5+pa,w);
  vec3 st=as;float cr=step(8.2,wx);st=mix(st,vec3(.50,.49,.46),(1.-smoothstep(.07,.07+pa,w))*step(fract(al/7.),.45)*cr*.8);float zb=step(4.8,wx)*step(wx,7.6)*(1.-smoothstep(.24,.24+pa*.6,abs(fract(w/1.1)-.5)));st=mix(st,vec3(.50,.49,.46),zb*.75);st*=1.-.22*smoothstep(.5,0.,abs(w-2.1))*n.r;
  vec3 s2=mix(cn,st,rd);s2=mix(s2,vec3(.31,.305,.29),cb*.8);c=mix(c,s2,sw*ur);m*=1.-sw*ur*.5;
  // фонари вдоль улиц: ночью на асфальте круги света
  float lp=exp(-pow(length(vec2(fract(al/26.+.5*step(0.,sd))*26.-13.,(w-4.8)*1.25))*.115,2.));qE=c*vec3(1.,.70,.38)*lp*ur*step(w,14.)*2.6;}}`;
export function quarters({ HS, G, trees, marks, zn, ds, N, red }) {
  const t0 = performance.now(),
    R = rng(90210),
    { wall, TR, B, ARCH, skinOf } = HS,
    sm = [],
    LIME = [0xcfc3ac, 0xbfb49d, 0xd3c9b4, 0xb5a58c, 0xc7bba2, 0xaaa294],
    BRICK = [0x7f5a4b, 0x72503f, 0x8a6452, 0x6a4c40],
    PAINT = [0xc4ab84, 0xa9b0a4, 0xb79a82, 0xc9bfa9, 0xa3a9ab],
    CONC = [0xbebdb4, 0xadb2b2, 0xc2bca8, 0xa3adac, 0xb3b0a4],
    GLASS = [0x5d7683, 0x4a636c, 0x66738a, 0x3f5a6b, 0x54706e, 0x3a464e, 0x6f6d66],
    any = L => L[(R() * L.length) | 0];
  for (let i = 0; i < N; i += 10) sm.push(i);
  const near = (x, z) => {
    let d = 1e12,
      b = 0;
    for (const i of sm) {
      const e = (x - G.x[i]) ** 2 + (z - G.z[i]) ** 2;
      if (e < d) ((d = e), (b = i));
    }
    return [Math.sqrt(d), b];
  };
  const W2 = (qx, qz) => [CA * qx - SA * qz, SA * qx + CA * qz],
    RY = -QG.A;
  // занятое место: чтобы потом убрать деревья, попавшие в новые дома
  const hash = new Map(),
    HC = 40,
    own = [];
  const free = (x, z, w, d, ry, pad = 25) => {
    if (marks.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < (q[2] + Math.max(w, d) * 0.6) ** 2)) return 0;
    if (G.water(x, z) > -18 || G.terr(x, z) < 0) return 0;
    const P = G.cor(x, z, w, d, ry);
    if (P.some(p => G.water(p[0], p[1]) > -8) || !G.free_(P, pad)) return 0;
    return P;
  };
  const spots = []; // где посадить деревья
  let n = 0,
    count = 0;
  // коробка на цоколе: возвращает уровень пола
  const floor = (x, z, w, d, ry, c) => {
    const P = G.cor(x, z, w, d, ry).map(p => G.terr(p[0], p[1])),
      a = Math.min(...P),
      b = Math.max(...P),
      y = Math.min((a + b) / 2, a + 2.5) + 0.5;
    TR(x, a - 2.5, z, ry, w + 0.3, y - a + 2.5, d + 0.3, mix(c, 0x6d675e, 0.6));
    return y;
  };
  const box = (x, y, z, ry, w, h, d, name, c, lit = 0.25 + R() * 0.35) => {
    const s = R() * 97;
    wall(x, y, z, ry, w, h, d, ARCH[name], s, lit, c, skinOf(name, s, 'uni'));
    count++;
    return s;
  };
  // ---------- крыши
  const hip = (x, y, z, ry, w, d, h, o, c, m) => {
    if (d > w) return hip(x, y, z, ry + Math.PI / 2, d, w, h, o, c, m);
    B.set(x, y, z, ry).lod(3);
    const a = w / 2 + o,
      b = d / 2 + o,
      r = Math.max(0.4, a - b * 0.95);
    B.quad(-a, 0, b, a, 0, b, r, h, 0, -r, h, 0, c, m).quad(a, 0, -b, -a, 0, -b, -r, h, 0, r, h, 0, c, m);
    B.quad(a, 0, b, a, 0, -b, r, h, 0, r, h, 0, c, m).quad(-a, 0, -b, -a, 0, b, -r, h, 0, -r, h, 0, c, m);
  };
  // двухскатная с фронтонами
  const gable = (x, y, z, ry, w, d, h, o, c, m, cw) => {
    B.set(x, y, z, ry).lod(3);
    const a = w / 2 + 0.15,
      b = d / 2 + o;
    B.quad(-a, 0, b, a, 0, b, a, h, 0, -a, h, 0, c, m).quad(a, 0, -b, -a, 0, -b, -a, h, 0, a, h, 0, c, m);
    B.quad(a - 0.2, 0, d / 2, a - 0.2, 0, -d / 2, a - 0.2, h - 0.25, 0, a - 0.2, h - 0.25, 0, cw, MAT).quad(-a + 0.2, 0, -d / 2, -a + 0.2, 0, d / 2, -a + 0.2, h - 0.25, 0, -a + 0.2, h - 0.25, 0, cw, MAT);
  };
  const mans = (x, y, z, ry, w, d, c, m, det) => {
    B.set(x, y, z, ry).lod(3);
    const h1 = 2.6,
      i = 1.0,
      a = w / 2 + 0.2,
      b = d / 2 + 0.2,
      ring = (a0, b0, y0, a1, b1, y1) => {
        B.quad(-a0, y0, b0, a0, y0, b0, a1, y1, b1, -a1, y1, b1, c, m).quad(a0, y0, -b0, -a0, y0, -b0, -a1, y1, -b1, a1, y1, -b1, c, m);
        B.quad(a0, y0, b0, a0, y0, -b0, a1, y1, -b1, a1, y1, b1, c, m).quad(-a0, y0, -b0, -a0, y0, b0, -a1, y1, b1, -a1, y1, -b1, c, m);
      };
    ring(a, b, 0, a - i, b - i, h1);
    const r = Math.max(0.3, a - i - (b - i) * 0.9),
      q = Math.max(0.3, b - i - (a - i) * 0.9);
    ring(a - i, b - i, h1, r, q, h1 + 1.3);
    if (det) {
      B.lod(0);
      for (let X = -a + 2.6; X < a - 2; X += 3.1)
        for (const e of [-1, 1]) {
          B.box(X - 0.55, X + 0.55, 0.5, 2.0, e > 0 ? b - i - 0.2 : -b + 0.3, e > 0 ? b - 0.3 : -b + i + 0.2, 0xd9d2c2, MAT, e > 0 ? 23 : 39);
          B.quad(X - e * 0.4, 0.65, e * (b - 0.28), X + e * 0.4, 0.65, e * (b - 0.28), X + e * 0.4, 1.85, e * (b - 0.28), X - e * 0.4, 1.85, e * (b - 0.28), 0x2f3d45, GLS);
        }
    }
  };
  const chim = (x, y, z, ry, w, d, k) => {
    B.set(x, y, z, ry).lod(3);
    for (let i = 0; i < k; i++) {
      const X = (R() - 0.5) * w * 0.8,
        Z = (R() - 0.5) * d * 0.4,
        L = 0.5 + R() * 0.5;
      B.box(X - L, X + L, 0, 3.4 + R(), Z - 0.4, Z + 0.4, 0x7d5344, BRK, 55);
    }
  };
  // плоская крыша: лифтовая будка, вентиляция, бак
  const deck = (x, y, z, ry, w, d, c) => {
    const at = (X, Z) => [x + Math.cos(ry) * X + Math.sin(ry) * Z, z - Math.sin(ry) * X + Math.cos(ry) * Z],
      k = 1 + ((w * d) / 170) * R();
    for (let i = 0; i < k; i++) {
      const p = at((R() - 0.5) * (w - 7), (R() - 0.5) * (d - 5)),
        big = !i;
      TR(p[0], y, p[1], ry, big ? 4 + R() * 3 : 1.5 + R() * 2, big ? 2.6 + R() : 1 + R(), big ? 3 + R() * 2 : 1.4 + R() * 1.4, big ? mix(c, 0x8a857b, 0.5) : 0xa3a8a8);
    }
    if (R() < 0.12) {
      const p = at((R() - 0.5) * (w - 6), (R() - 0.5) * (d - 6));
      B.set(p[0], y, p[1], ry).lod(3).cyl(0, 0, 2.2, 5.4, 1.5, 1.5, 10, 0x6d4a34, K.WOOD, 0).cyl(0, 0, 5.4, 6.7, 1.7, 0.1, 10, 0x4a4f54, PNT, 0);
      for (const a of [-1, 1]) for (const b of [-1, 1]) B.box(a - 0.09, a + 0.09, 0, 2.2, b - 0.09, b + 0.09, 0x3a3f43, MET, 51);
    }
  };
  // ---------- дом в пять-семь этажей
  const low = (x, z, ry, w, d, fl, st, det) => {
    const k = R(),
      name = st == 'peri' ? (k < 0.42 ? 'classic' : k < 0.64 ? 'stone' : k < 0.9 ? 'brick' : 'deco') : k < 0.5 ? 'flats' : k < 0.8 ? 'tiles' : 'slab',
      c = name == 'brick' ? any(BRICK) : name == 'classic' ? any(R() < 0.55 ? PAINT : LIME) : name == 'flats' || name == 'tiles' ? any(CONC) : any(LIME),
      col = new T.Color(c).offsetHSL((R() - 0.5) * 0.012, (R() - 0.5) * 0.04, (R() - 0.5) * 0.07).getHex(),
      y = floor(x, z, w, d, ry, col),
      h = fl * ARCH[name].fh;
    box(x, y, z, ry, w, h, d, name, col);
    const lt = mix(col, 0xe2dac8, 0.5);
    TR(x, y + h - 0.35, z, ry, w + 0.8, 0.45, d + 0.8, lt, 1);
    if (st == 'peri') TR(x, y + ARCH[name].fh - 0.1, z, ry, w + 0.2, 0.22, d + 0.2, lt);
    const r = R(),
      Y = y + h + 0.1,
      slate = R() < 0.55,
      rc = slate ? any([0x4f555b, 0x5a5f62, 0x474e56]) : any([0x74503f, 0x674536, 0x7d5847]);
    if (st == 'peri' && r < 0.36) (hip(x, Y, z, ry, w, d, d * 0.27, 0.5, rc, slate ? SLT : TIL), chim(x, Y + 0.5, z, ry, w, d, 1 + R() * 2));
    else if (st == 'peri' && r < 0.52) (gable(x, Y, z, ry, w, d, d * 0.3, 0.45, rc, slate ? SLT : TIL, col), chim(x, Y + 0.5, z, ry, w, d, 1 + R() * 2));
    else if (st == 'peri' && r < 0.82) (mans(x, Y, z, ry, w, d, rc, slate ? SLT : TIL, det), chim(x, Y + 1.6, z, ry, w, d, 1 + R() * 2));
    else deck(x, Y, z, ry, w, d, col);
    return h;
  };
  // ---------- корпус спального района: стена и столбы балконов
  const slab = (x, z, ry, w, d, fl) => {
    const name = R() < 0.6 ? 'panel' : 'flats',
      col = new T.Color(any(CONC)).offsetHSL((R() - 0.5) * 0.02, (R() - 0.5) * 0.05, (R() - 0.5) * 0.06).getHex(),
      y = floor(x, z, w, d, ry, col),
      a = ARCH[name],
      h = fl * a.fh,
      nb = Math.round(w / a.bw),
      bw = w / nb,
      lt = mix(col, any([0x8fa7ab, 0xa89272, 0xd8d6cb, 0x8d9c86, 0x7f8f94]), 0.55),
      c = Math.cos(ry),
      s = Math.sin(ry),
      seed = R() * 97,
      lit = 0.3 + R() * 0.35,
      sk = skinOf(name, seed, 'uni');
    wall(x, y, z, ry, w, h, d, a, seed, lit, col, sk);
    count++;
    // столбы балконов через две-три секции, спереди и сзади
    const step = 2 + ((R() * 2) | 0);
    for (let q = 1; q < nb - 0.5; q += step)
      for (const e of R() < 0.7 ? [1, -1] : [1]) {
        const X = (q + 0.5) * bw - w / 2,
          Z = e * (d / 2 + 0.35);
        wall(x + c * X + s * Z, y + a.fh, z - s * X + c * Z, ry, bw * 0.92, h - a.fh, 1.5, ARCH.flats, seed + q, lit, lt, sk);
      }
    TR(x, y + h - 0.3, z, ry, w + 0.5, 0.9, d + 0.5, mix(col, 0xddd6c6, 0.35), 1);
    for (let q = 0; q < w / 26; q++) {
      const X = ((q + 0.5) / Math.ceil(w / 26) - 0.5) * w;
      TR(x + c * X, y + h, z - s * X, ry, 5, 3.2, 4.4, mix(col, 0x8a857b, 0.3), 1);
      const p = [x + c * (X + 3.4), z - s * (X + 3.4)];
      B.set(p[0], y + h, p[1], ry).lod(3).bar(0, 0, 0, 0, 4.5, 0, 0.09, 0x565c60, MET);
      for (const v of [2.6, 3.4, 4.2]) B.bar(-0.7, v, 0, 0.7, v, 0, 0.05, 0x565c60, MET);
    }
    return h;
  };
  // ---------- башня: у каждой свой верх
  const spire = (x, y, z, ry, h, r = 0.55) => (B.set(x, y, z, ry).lod(3).cyl(0, 0, 0, h, r, 0.06, 8, 0xa8adb0, MET, 0), red.push([x, y + h, z]));
  const crownLight = (x, y, z, ry, w, d, c) => {
    B.set(x, y, z, ry).lod(3);
    for (const e of [-1, 1]) {
      B.box(-w / 2, w / 2, 0, 0.32, e * (d / 2 + 0.06) - 0.06, e * (d / 2 + 0.06) + 0.06, c, LMP, e > 0 ? 16 : 32);
      B.box(e * (w / 2 + 0.06) - 0.06, e * (w / 2 + 0.06) + 0.06, 0, 0.32, -d / 2, d / 2, c, LMP, e > 0 ? 1 : 2);
    }
  };
  const tower = (x, z, ry, w, d, h) => {
    const k = R(),
      gl = any(GLASS),
      gn = any(['curtain', 'ribbon', 'fins', 'grid', 'curtain']),
      li = any(LIME),
      warm = any([0xffd9a0, 0xffe6c4, 0xbfe0ff]);
    if (k < 0.24) {
      // каменная, уступами, со шпилем
      const nm = any(['deco', 'slab', 'deco', 'stone']),
        y0 = floor(x, z, w, d, ry, li);
      let y = y0,
        a = w,
        b = d;
      const T_ = h > 70 ? [0.46, 0.27, 0.17, 0.1] : [0.6, 0.27, 0.13];
      T_.forEach((t, i) => {
        const e = h * t;
        box(x, y, z, ry, a, e, b, nm, li, 0.4);
        y += e;
        TR(x, y - 0.4, z, ry, a + 0.7, 0.7, b + 0.7, mix(li, 0xe6dfcf, 0.5), 1);
        if (i == 1) crownLight(x, y + 0.3, z, ry, a, b, warm);
        const s = i ? 0.74 : 0.8;
        a *= s;
        b *= s;
      });
      B.set(x, y, z, ry).lod(3);
      B.box(-a / 2, a / 2, 0, 2.6, -b / 2, b / 2, mix(li, 0xe6dfcf, 0.3), STN, 55).box(-a * 0.36, a * 0.36, 2.6, 4.8, -b * 0.36, b * 0.36, mix(li, 0xe6dfcf, 0.3), STN, 55);
      if (R() < 0.6) hip(x, y + 4.8, z, ry, a * 0.72, b * 0.72, a * 0.7, 0.1, any([0x5b7f74, 0x4c5358, 0x6e4a3e]), PNT);
      spire(x, y + 4.8 + a * 0.5, z, ry, 7 + R() * 14);
    } else if (k < 0.42) {
      // стекло со скошенным верхом
      const y = floor(x, z, w, d, ry, gl),
        e = 7 + R() * 9;
      box(x, y, z, ry, w, h, d, gn, gl);
      B.set(x, y + h, z, ry).lod(3);
      const a = w / 2,
        b = d / 2,
        c = mix(gl, 0x20282e, 0.35);
      B.quad(-a, 0, b, a, 0, b, a, e, b, -a, 0.6, b, c, GLS).quad(a, 0, -b, -a, 0, -b, -a, 0.6, -b, a, e, -b, c, GLS);
      B.quad(a, 0, b, a, 0, -b, a, e, -b, a, e, b, c, GLS).quad(-a, 0.6, b, a, e, b, a, e, -b, -a, 0.6, -b, mix(gl, 0x8a9094, 0.3), GLS);
      if (R() < 0.5) crownLight(x, y + h, z, ry, w, d, warm);
      red.push([x, y + h + e, z]);
    } else if (k < 0.58) {
      // две сдвинутые пластины разной высоты
      const y = floor(x, z, w, d, ry, gl),
        c = Math.cos(ry),
        s = Math.sin(ry),
        q = w * 0.24,
        o = d * 0.14,
        g2 = R() < 0.5 ? li : any(GLASS);
      box(x - c * q - s * o, y, z + s * q - c * o, ry, w * 0.5, h, d * 0.74, gn, gl);
      box(x + c * q + s * o, y, z - s * q + c * o, ry, w * 0.52, h * 0.82, d * 0.74, g2 == li ? 'slab' : 'ribbon', g2);
      TR(x - c * q - s * o, y + h, z + s * q - c * o, ry, w * 0.5, 1.4, d * 0.74, 0x3b4247, 1);
      TR(x + c * q + s * o, y + h * 0.82, z - s * q + c * o, ry, w * 0.52, 1.4, d * 0.74, 0x3b4247, 1);
      TR(x - c * q, y + h + 1, z + s * q, ry, w * 0.3, 4, d * 0.4, 0x565c60, 1);
      if (R() < 0.6) spire(x - c * q, y + h + 5, z + s * q, ry, 8 + R() * 10, 0.3);
    } else if (k < 0.7) {
      // звезда: два квадрата под углом
      const a = Math.min(w, d) * 0.8,
        y = floor(x, z, a * 1.25, a * 1.25, ry, gl);
      box(x, y, z, ry, a, h, a, gn, gl);
      box(x, y, z, ry + Math.PI / 4, a, h * 0.94, a, gn, mix(gl, 0x9aa4a8, 0.2));
      TR(x, y + h, z, ry, a * 0.9, 1.6, a * 0.9, 0x3b4247, 1);
      hip(x, y + h + 1.6, z, ry, a * 0.62, a * 0.62, a * 0.8, 0, mix(gl, 0x20282e, 0.3), GLS);
      crownLight(x, y + h * 0.94, z, ry + Math.PI / 4, a, a, warm);
      spire(x, y + h + 1 + a * 0.8, z, ry, 9 + R() * 8, 0.3);
    } else if (k < 0.86) {
      // широкий низ и пластина сверху, экран техники
      const y = floor(x, z, w * 1.25, d * 1.2, ry, li),
        p = 11 + R() * 6;
      box(x, y, z, ry, w * 1.25, p, d * 1.2, 'slab', li);
      TR(x, y + p - 0.2, z, ry, w * 1.25 + 0.5, 0.9, d * 1.2 + 0.5, mix(li, 0xe6dfcf, 0.4), 1);
      box(x, y + p, z, ry, w * 0.86, h - p, d * 0.8, gn, gl);
      TR(x, y + h, z, ry, w * 0.86, 3.4, d * 0.8, mix(gl, 0x2a3036, 0.6), 1);
      TR(x, y + h + 3, z, ry, w * 0.4, 3, d * 0.4, 0x6a6e72, 1);
      if (R() < 0.5) crownLight(x, y + h + 2.8, z, ry, w * 0.86, d * 0.8, warm);
    } else {
      // сужается кверху
      const y0 = floor(x, z, w, d, ry, gl);
      let y = y0,
        a = w,
        b = d;
      for (let i = 0; i < 5; i++) {
        const e = h * [0.36, 0.24, 0.18, 0.13, 0.09][i];
        box(x, y, z, ry, a, e, b, 'grid', gl);
        y += e;
        TR(x, y - 0.3, z, ry, a + 0.2, 0.8, b + 0.2, 0x2f353a, 1);
        a *= 0.87;
        b *= 0.87;
      }
      crownLight(x, y + 0.4, z, ry, a / 0.87, b / 0.87, warm);
      spire(x, y, z, ry, 12 + R() * 12, 0.7);
    }
  };
  // ---------- кварталы
  const hold = P => G.hold(P);
  const put = (qx, qz, w, d, pad, turn = 0) => {
    const p = W2(qx, qz),
      ry = RY + turn,
      P = free(p[0], p[1], w, d, ry, pad);
    if (!P) return null;
    hold(P);
    own.push([p[0], p[1], ry, w / 2 + 2.2, d / 2 + 2.2]);
    return [p[0], p[1], ry];
  };
  const M = 2600,
    HX = (QG.W - QG.S) / 2 - 0.4,
    HZ = (QG.H - QG.S) / 2 - 0.4;
  for (let i = Math.floor(-M / QG.W); i <= M / QG.W; i++)
    for (let j = Math.floor(-M / QG.H); j <= M / QG.H; j++) {
      const X = (i + 0.5) * QG.W,
        Z = (j + 0.5) * QG.H,
        [x, z] = W2(X, Z);
      if (x < -2150 || x > 1850 || z < -2100 || z > 1850) continue;
      const [D, bi] = near(x, z),
        k = zn(bi),
        t = kindAt(k, D);
      for (let q = 0; q < 3; q++) R();
      if (!t || G.water(x, z) > -6) {
        // за городом: рощи вместо голого поля
        if (D > 90 && D < 700 && G.water(x, z) < -30 && /hwy|air|vill|park|forest|tunnel/.test(k)) for (let q = 0; q < 5; q++) spots.push([...W2(X + (R() - 0.5) * 90, Z + (R() - 0.5) * 70), 0.8 + R() * 0.6]);
        continue;
      }
      n++;
      const far = D > 360, // дальше видно только верхушки: домов меньше, они крупнее
        det = D < 170;
      if (t == 'peri') {
        const dp = 12.5 + R() * 2.5,
          fl = 4 + ((R() * 2.4) | 0);
        if (D > 260 && R() < 0.1) {
          const p = put(X, Z, 26, 26, 25);
          if (p) tower(...p, 26, 26, 38 + R() * 40);
          continue;
        }
        for (const e of [-1, 1]) {
          const cnt = far ? 2 : 3 + ((R() * 2) | 0);
          let u = -HX;
          for (let q = 0; q < cnt; q++) {
            const w = (2 * HX) / cnt;
            if (R() < 0.94) {
              const p = put(X + u + w / 2, Z + e * (HZ - dp / 2), w - 0.1, dp, 25);
              if (p) low(p[0], p[1], p[2], w - 0.1, dp, fl + ((R() * 2.2) | 0) - (R() < 0.3 ? 1 : 0), 'peri', det);
            }
            u += w;
          }
          if (far) continue;
          const ln = 2 * (HZ - dp) - 1;
          for (const v of [-1, 1]) {
            if (R() < 0.1) continue;
            const p = put(X + e * (HX - dp / 2), Z + (v * ln) / 4, dp, ln / 2 - 0.1, 25);
            if (p) low(p[0], p[1], p[2], dp, ln / 2 - 0.1, fl + ((R() * 2.2) | 0), 'peri', det);
          }
        }
        for (let q = 0; q < (far ? 2 : 7); q++) spots.push([...W2(X + (R() - 0.5) * 50, Z + (R() - 0.5) * 30), 0.6 + R() * 0.45]);
      } else if (t == 'slab') {
        const r = R();
        if (r < 0.62)
          for (const e of R() < 0.4 ? [-1, 0, 1] : [-1, 1]) {
            const w = 58 + R() * 28,
              p = put(X + (R() - 0.5) * (2 * HX - w), Z + e * (HZ - 8), w, 12.6, 25);
            if (p) slab(...p, w, 12.6, [5, 9, 9, 12, 14, 16][(R() * (D > 200 ? 6 : 4)) | 0]);
          }
        else
          for (const e of [-1, 1])
            for (const v of [-1, 1]) {
              if (R() < 0.2) continue;
              const p = put(X + e * 26, Z + v * 19, 22, 18, 25);
              if (p) R() < 0.5 ? slab(...p, 22, 18, 14 + ((R() * 9) | 0)) : low(p[0], p[1], p[2], 22, 18, 5 + ((R() * 4) | 0), 'slab', 0);
            }
        for (let q = 0; q < (far ? 3 : 9); q++) spots.push([...W2(X + (R() - 0.5) * 84, Z + (R() - 0.5) * 62), 0.6 + R() * 0.5]);
      } else if (t == 'tow') {
        const hi = k == 'down' ? 1 : k == 'biz' ? 0.72 : 0.5,
          r = R();
        if (r < 0.45)
          for (const e of [-1, 1]) {
            const w = 27 + R() * 11,
              d = 26 + R() * 12,
              p = put(X + e * 22, Z + (R() - 0.5) * 16, w * 1.25, d * 1.2, 25);
            if (p) tower(...p, w, d, (34 + Math.pow(R(), 1.8) * 120) * hi + 12);
          }
        else if (r < 0.7) {
          const w = 34 + R() * 14,
            p = put(X, Z, w * 1.25, w * 1.1, 25);
          if (p) tower(...p, w, w * 0.9, (60 + R() * 110) * hi + 10);
        } else
          for (const e of [-1, 1])
            for (const v of [-1, 1]) {
              const w = 28 + R() * 12,
                d = 22 + R() * 8,
                p = put(X + e * 23, Z + v * 18.5, w, d, 25);
              if (!p) continue;
              if (R() < 0.35) tower(p[0], p[1], p[2], w * 0.8, d * 0.82, (30 + R() * 70) * hi + 10);
              else low(p[0], p[1], p[2], w, d, 5 + ((R() * 6) | 0), R() < 0.6 ? 'peri' : 'slab', 0);
            }
        for (let q = 0; q < 4; q++) spots.push([...W2(X + (R() - 0.5) * 88, Z + (R() < 0.5 ? -1 : 1) * (HZ - 2)), 0.5 + R() * 0.25]);
      } else if (t == 'ind') {
        for (const e of [-1, 1]) {
          const w = 34 + R() * 12,
            d = 40 + R() * 20,
            p = put(X + e * 23, Z, w, d, 25);
          if (!p) continue;
          const c = any([0x7d878a, 0x5f6d74, 0x8d6a56, 0x9b978c]),
            y = floor(p[0], p[1], w, d, p[2], c),
            h = 9 + R() * 7;
          box(p[0], y, p[1], p[2], w, h, d, R() < 0.6 ? 'shed' : 'loft', c);
          for (let q = 0; q < 3; q++) {
            const o = W2(X + e * 23, Z + ((q + 0.5) / 3 - 0.5) * d);
            gable(o[0], y + h, o[1], p[2], w, d / 3, 3.2, 0, 0x5d666b, PNT, c);
          }
        }
      } else if (t == 'cot') {
        for (let q = 0; q < 4; q++) {
          if (R() < 0.35) continue;
          const w = 10 + R() * 4,
            p = put(X + (q % 2 ? 24 : -24) + (R() - 0.5) * 12, Z + (q > 1 ? 18 : -18) + (R() - 0.5) * 8, w, 9, 25, (R() - 0.5) * 0.6);
          if (p) {
            const c = any([...LIME, ...BRICK]),
              y = floor(p[0], p[1], w, 9, p[2], c),
              h = 6.2;
            box(p[0], y, p[1], p[2], w, h, 9, c == BRICK[0] ? 'brick' : 'shutter', c);
            gable(p[0], y + h, p[1], p[2], w, 9, 3.6, 0.5, any([0x8a5540, 0x5a5f62]), TIL, c);
            chim(p[0], y + h + 1.5, p[1], p[2], w * 0.5, 4, 1);
          }
        }
        for (let q = 0; q < 6; q++) spots.push([...W2(X + (R() - 0.5) * 90, Z + (R() - 0.5) * 70), 0.6 + R() * 0.6]);
      }
    }
  // ---------- деревья: прежние, попавшие внутрь новых домов, убрать; во дворы посадить новые
  for (const q of own) {
    const r = Math.hypot(q[3], q[4]);
    for (let a = Math.floor((q[0] - r) / HC); a <= Math.floor((q[0] + r) / HC); a++)
      for (let b = Math.floor((q[1] - r) / HC); b <= Math.floor((q[1] + r) / HC); b++) {
        const k = a * 4096 + b;
        (hash.get(k) || hash.set(k, []).get(k)).push(q);
      }
  }
  const inside = (x, z) =>
    (hash.get(Math.floor(x / HC) * 4096 + Math.floor(z / HC)) || []).some(q => {
      const X = x - q[0],
        Z = z - q[1],
        s = Math.sin(q[2]),
        c = Math.cos(q[2]);
      return Math.abs(X * c - Z * s) < q[3] && Math.abs(X * s + Z * c) < q[4];
    });
  for (let i = trees.length - 1; i >= 0; i--) if (inside(trees[i].x, trees[i].z)) trees.splice(i, 1);
  let nt = 0;
  for (const [x, z, s] of spots) {
    if (inside(x, z) || G.water(x, z) > -10) continue;
    if (!G.free_(G.cor(x, z, 3.4, 3.4, 0), 12)) continue;
    if (marks.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < q[2] ** 2)) continue;
    const y = G.terr(x, z);
    if (y < 0) continue;
    trees.push({ x, z, k: (R() * 4) | 0, s, r: R() * 6.28, t: R() * 0.6, y: y - 0.3 });
    nt++;
  }
  return { blocks: n, houses: count, trees: nt, ms: Math.round(performance.now() - t0) };
}
