// Оболочки боя: щит, волна, гроза, заслон, воронка, огненный клин кометы, мины, световые хвосты, машина-голограмма.
// Оболочки рисует слой эффектов (fxl.js): они видят глубину кадра, светятся там, где касаются дороги и кузова, и преломляют то, что за ними
import * as T from 'three';
const N3 = `float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float hex(vec2 p){p*=vec2(1.,1.1547);p.y+=mod(floor(p.x),2.)*.5;p=abs(fract(p)-.5);return abs(max(p.x*1.5+p.y,p.y*2.)-1.);}`;
// цвет огней: тормоз, габарит, фары, хвост, нитро и двойное нитро
const CB = [3.0, 0.17, 0.08],
  CR = [1.55, 0.08, 0.05],
  CF = [1.5, 1.65, 1.95],
  CT = [2.6, 0.14, 0.05],
  CN1 = [0.35, 1.0, 2.9],
  CN2 = [1.5, 0.32, 2.7];
// соты: x расстояние до края соты, zw номер соты
const HX = `vec4 hx(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5,g=vec4(p-c.xy*s,p-(c.zw+.5)*s),r=dot(g.xy,g.xy)<dot(g.zw,g.zw)?vec4(g.xy,c.xy):vec4(g.zw,c.zw+.5);vec2 a=abs(r.xy);return vec4(.5-max(dot(a,s*.5),a.x),0.,r.zw);}
float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}`;
const sm3 = v => ((v = v < 0 ? 0 : v > 1 ? 1 : v), v * v * (3 - 2 * v));
// где сейчас фронт волны w: o метров от бортов (car) или от точки x z, hh высота вала, k яркость. До удара (t < 0) контур прижимается к кузову
export function waveSee(w) {
  const c = w.c,
    big = w.R > 10,
    H = big ? 2.5 : 1.25;
  if (w.t < 0) {
    const u = Math.min(1, -w.t / WAVE0);
    return { car: 1, x: c.x, z: c.z, o: 0.12 + 1.5 * u * u, hh: H * (0.2 + 0.18 * u), k: 1.1 - 0.75 * u };
  }
  const T0 = 0.42,
    e = Math.max(0, w.t - T0),
    r = w.r + e * 7,
    q = sm3(r / 8),
    k = (w.t < T0 ? 1 - 0.22 * (w.t / T0) : 0.78 * (1 - e / (w.L - T0))) * Math.min(1, w.t * 30 + 0.5);
  return w.bk ? { car: 0, x: w.x, z: w.z, o: r, hh: H * (0.4 + 0.75 * q), k } : { car: 1, x: w.x, z: w.z, o: Math.max(0.15, r - 0.9), hh: H * (0.4 + 0.6 * q) * (1 - 0.3 * sm3(e / 0.2)), k };
}
// ---------- дракон (способность 15): одна сетка, которую видеокарта надевает на кривую из DP точек.
// Точка сетки: x вбок, y вверх, z вперёд от своего места на теле; af = место на теле (0 шея, 1 кончик хвоста), вид, яркость, случай.
// Виды: 0 тело, 1 гребень и грива, 2 голова, 3 глаз, 4 нижняя челюсть, 5 рог, коготь, зуб, 6 лапа
export const DP = 20, // точек кривой
  DLEN = 17; // метров от шеи до кончика хвоста
function dragonGeo() {
  const P = [],
    A = [],
    V3 = (x, y, z) => new T.Vector3(x, y, z),
    tri = (a, b, c, k, g = 0) => {
      // a: [x, y, z, u]
      for (const q of [a, b, c]) {
        P.push(q[0], q[1], q[2]);
        A.push(q[3], k, q[4] ?? g, 0);
      }
    },
    quad = (a, b, c, d, k, g) => {
      tri(a, b, c, k, g);
      tri(a, c, d, k, g);
    },
    // обтянуть сечения: каждое это список точек по кругу
    skin = (R, k, g, cap = 1) => {
      const n = R[0].length;
      for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) quad(R[i][j], R[i][(j + 1) % n], R[i + 1][(j + 1) % n], R[i + 1][j], k, g);
      if (cap) for (const e of [0, R.length - 1]) for (let j = 1; j < n - 1; j++) e ? tri(R[e][0], R[e][j], R[e][j + 1], k, g) : tri(R[e][0], R[e][j + 1], R[e][j], k, g);
    },
    // рог или коготь: труба вдоль кривой, сходящаяся в остриё
    horn = (pts, r, u, k, n = 6) => {
      const C = new T.CatmullRomCurve3(pts.map(q => V3(...q))),
        R = [];
      for (let i = 0; i <= 7; i++) {
        const t = i / 7,
          c = C.getPoint(t),
          d = C.getTangent(t),
          a = V3(0, 1, 0).cross(d);
        if (a.lengthSq() < 1e-3) a.set(1, 0, 0);
        a.normalize();
        const b = d.clone().cross(a),
          w = r * (1 - t) ** 0.8 + 0.004;
        R.push(Array.from({ length: n }, (_, j) => ((q = (j / n) * 6.2832) => [c.x + (a.x * Math.cos(q) + b.x * Math.sin(q)) * w, c.y + (a.y * Math.cos(q) + b.y * Math.sin(q)) * w, c.z + (a.z * Math.cos(q) + b.z * Math.sin(q)) * w, u, t])()));
      }
      skin(R, k, 0);
    };
  // тело: толщина по длине, брюхо чуть площе
  const rad = u => (0.34 + 0.27 * Math.sin(Math.min(1, u / 0.42) * 1.57)) * (u < 0.42 ? 1 : Math.max(0, 1 - (u - 0.42) / 0.58) ** 0.85) + 0.012,
    NU = 84,
    NA = 14,
    R = [];
  for (let i = 0; i <= NU; i++) {
    const u = i / NU,
      r = rad(u);
    R.push(Array.from({ length: NA }, (_, j) => {
      const a = (j / NA) * 6.2832;
      return [Math.sin(a) * r, Math.cos(a) * r * (Math.cos(a) < 0 ? 0.86 : 1.06), 0, u];
    }));
  }
  for (const q of R) q.reverse(); // наружной стороной наружу
  skin(R, 0, 0, 0);
  // спинной гребень: языки пламени, отогнутые к хвосту
  for (let i = 0; i < 46; i++) {
    const u = 0.012 + (i / 46) * 0.95,
      r = rad(u),
      h = (0.32 + 0.46 * Math.sin(Math.min(1, u * 3.2) * 1.57) * (1 - u * 0.72)) * (i % 2 ? 0.8 : 1),
      l = 0.34 + 0.2 * (1 - u);
    for (const s of [-1, 1]) {
      const a = [0.05 * s, r * 0.86, l * 0.5, u, 0],
        b = [0.02 * s, r * 0.86, -l * 0.62, u, 0],
        c = [0, r + h, -l * 1.25, u, 1],
        d = [0, r + h * 0.52, -l * 0.15, u, 0.55];
      s > 0 ? (tri(a, d, b, 1), tri(d, c, b, 1)) : (tri(a, b, d, 1), tri(d, b, c, 1));
    }
  }
  // плавник на хвосте
  for (const s of [-1, 1])
    for (const e of [-1, 1]) {
      const a = [0, 0, 0.5, 0.97, 0],
        b = [0.42 * e, 0.12, -0.5, 0.97, 0.7],
        c = [0.06 * e, 0.04, -1.25, 0.97, 1];
      s * e > 0 ? tri(a, b, c, 1) : tri(a, c, b, 1);
    }
  // голова: череп по сечениям [z, полуширина, верх, низ]
  const N2 = 12,
    loft = (S, k, flat) =>
      skin(
        S.map(([z, w, t, b]) =>
          Array.from({ length: N2 }, (_, j) => {
            const a = -(j / N2) * 6.2832,
              X = Math.sin(a),
              Y = Math.cos(a),
              e = 0.72;
            return [Math.sign(X) * Math.abs(X) ** e * w, Y > 0 ? b + (t - b) * (0.5 + 0.5 * Math.abs(Y) ** e) : b + (t - b) * (0.5 - 0.5 * Math.abs(Y) ** (flat ? 0.35 : e)), z, 0];
          }),
        ).reverse(),
        k,
        0,
      );
  loft(
    [
      [-0.35, 0.36, 0.4, -0.34],
      [0.05, 0.46, 0.56, -0.2],
      [0.42, 0.5, 0.6, -0.08],
      [0.72, 0.42, 0.5, -0.05],
      [0.98, 0.31, 0.36, -0.04],
      [1.35, 0.27, 0.29, -0.05],
      [1.66, 0.29, 0.3, -0.08],
      [1.86, 0.2, 0.2, -0.06],
    ],
    2,
    1,
  );
  loft(
    [
      [-0.05, 0.36, -0.12, -0.4],
      [0.4, 0.38, -0.12, -0.42],
      [0.85, 0.27, -0.1, -0.32],
      [1.3, 0.22, -0.1, -0.28],
      [1.62, 0.17, -0.09, -0.24],
    ],
    4,
    0,
  );
  for (const s of [-1, 1]) {
    // надбровья, глаза, рога, шипы на скулах, клыки, ноздри
    horn([[0.3 * s, 0.5, 0.95], [0.43 * s, 0.62, 0.55], [0.5 * s, 0.72, 0.1]], 0.12, 0, 2, 6);
    const E = new T.SphereGeometry(0.115, 10, 8).toNonIndexed().attributes.position;
    for (let i = 0; i < E.count; i++) {
      P.push(E.getX(i) + 0.415 * s, E.getY(i) * 0.75 + 0.36, E.getZ(i) * 1.5 + 0.72);
      A.push(0, 3, 0, 0);
    }
    horn([[0.28 * s, 0.5, 0.2], [0.42 * s, 0.98, -0.35], [0.66 * s, 1.18, -1.05], [0.6 * s, 1.52, -1.75]], 0.135, 0, 5, 8);
    horn([[0.4 * s, 0.4, 0], [0.66 * s, 0.62, -0.42], [0.92 * s, 0.66, -0.95]], 0.09, 0, 5);
    horn([[0.42 * s, 0.1, 0.1], [0.7 * s, 0.1, -0.3], [0.86 * s, 0.18, -0.78]], 0.08, 0, 5);
    horn([[0.36 * s, -0.22, 0.05], [0.58 * s, -0.34, -0.25], [0.66 * s, -0.36, -0.62]], 0.065, 0, 5);
    horn([[0.17 * s, 0.26, 1.72], [0.23 * s, 0.42, 1.66], [0.26 * s, 0.5, 1.45]], 0.06, 0, 5);
    horn([[0.225 * s, -0.03, 1.62], [0.235 * s, -0.24, 1.66], [0.21 * s, -0.4, 1.6]], 0.055, 0, 5);
    for (const [z, h, w] of [[1.38, 0.17, 0.235], [1.2, 0.13, 0.245], [1.02, 0.13, 0.27], [0.86, 0.1, 0.3]]) horn([[w * s, -0.02, z], [w * s, -0.02 - h * 0.6, z + 0.015], [w * 0.97 * s, -0.02 - h, z - 0.01]], 0.034, 0, 5, 4);
    for (const [z, h, w] of [[1.5, 0.2, 0.14], [1.28, 0.12, 0.185], [1.08, 0.12, 0.2], [0.9, 0.1, 0.225]]) horn([[w * s, -0.12, z], [w * s, -0.12 + h * 0.6, z + 0.01], [w * 0.97 * s, -0.12 + h, z - 0.01]], 0.032, 0, 4.4, 4);
    // грива за головой: широкие языки в стороны и назад
    for (let i = 0; i < 9; i++) {
      const a = -0.35 + i * 0.27,
        x = Math.cos(a) * s,
        y = Math.sin(a),
        l = 0.85 + 0.55 * Math.sin((i / 8) * 3.14),
        z = -0.1 - 0.12 * (i % 3);
      const q = [0.38 * x - 0.1 * y * s, 0.42 * y + 0.1 + 0.1 * Math.abs(x), z, 0, 0],
        b = [0.38 * x + 0.1 * y * s, 0.42 * y + 0.1 - 0.1 * Math.abs(x), z, 0, 0],
        m = [(0.55 + l * 0.35) * x, (0.5 + l * 0.32) * y + 0.12, z - l * 0.55, 0, 0.55],
        c = [(0.5 + l * 0.5) * x, (0.5 + l * 0.5) * y + 0.15, z - l * 1.25, 0, 1];
      for (const e of [1, -1]) e > 0 ? (tri(q, b, m, 1), tri(m, b, c, 1), tri(q, m, c, 1)) : (tri(q, m, b, 1), tri(m, c, b, 1), tri(q, c, m, 1));
    }
    // лапы: бедро, голень, три когтя. Прижаты в полёте
    for (const u of [0.17, 0.5]) {
      const r = rad(u) * 0.75;
      horn([[r * s, -0.1, 0.1], [(r + 0.42) * s, -0.42, 0.28], [(r + 0.5) * s, -0.8, -0.1]], 0.2, u, 6, 7);
      horn([[(r + 0.46) * s, -0.62, 0.1], [(r + 0.5) * s, -0.82, -0.12], [(r + 0.44) * s, -0.92, -0.5], [(r + 0.42) * s, -0.9, -0.75]], 0.13, u, 6, 6);
      for (const e of [-1, 0, 1]) horn([[(r + 0.43 + e * 0.09) * s, -0.9, -0.62], [(r + 0.44 + e * 0.19) * s, -0.98, -0.4 - Math.abs(e) * 0.06], [(r + 0.44 + e * 0.24) * s, -1.16, -0.32 - Math.abs(e) * 0.06]], 0.05, u, 5, 5);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('af', new T.Float32BufferAttribute(A, 4));
  g.computeVertexNormals();
  // круглое глаже: у тела нормаль прямо от оси, у головы и лап грани остаются гранёными
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++)
    if (A[i * 4 + 1] === 0) {
      const l = Math.hypot(P[i * 3], P[i * 3 + 1]) || 1;
      n.setXYZ(i, P[i * 3] / l, P[i * 3 + 1] / l, 0);
    }
  return g;
}
export const WAVE0 = 0.07; // сколько секунд волна прижата к кузову перед ударом
// сетка w: место середины, раскрытие u, парус bl, ширина и высота, кол: где стоит pw, наклон pa
export function netSee(w) {
  const dr = w.bk ? -1 : 1;
  if (w.t < 0) {
    const f = 1 + w.t / w.t0,
      o = sm3((f - 0.12) / 0.8),
      up = (w.bk ? 0.5 : 1.5) * 4 * f * (1 - f);
    return {
      f,
      x: w.x0 + (w.x - w.x0) * f,
      y: w.y0 - 0.5 + (w.y - w.y0 + 0.5) * f + up,
      z: w.z0 + (w.z - w.z0) * f,
      u: 0.05 + 0.95 * o,
      w: 0.1 + 0.9 * o,
      h: 0.35 + 0.65 * o,
      bl: -dr * 2.6 * o * (1 - 0.45 * f),
      k: Math.min(1, f * 9),
      pw: 0.06 + 0.94 * o,
      py: 0.25 * (1 - f),
      pa: (1 - f) * (1 - f) * 4.2,
      ps: 0.55 + 0.45 * o,
    };
  }
  const q = Math.min(1, w.t * 22),
    e = Math.max(0, w.L - w.t),
    z = sm3(e / 0.45); // в конце сеть обмякает и падает
  return { f: 1, x: w.x, y: w.y, z: w.z, u: 1, w: 1, h: 0.06 + 0.94 * z, bl: -dr * 1.43 * Math.cos(w.t * 11) * Math.exp(-w.t * 3.2), k: Math.min(1, e * 3.2), pw: 1, py: 0.22 * (1 - q) - 2.2 * (1 - z), pa: 0.16 * Math.exp(-w.t * 7) * Math.sin(w.t * 34), ps: 1 };
}
export class BFX {
  constructor(scene, U, hk, L) {
    this.hk = hk;
    this.U = U;
    this.L = L;
    const add = o => {
      o.layers.set(2);
      o.frustumCulled = false;
      o.visible = false;
      scene.add(o);
      return o;
    };
    const mk = (vs, fs, o = {}) =>
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { t: U.time, k: { value: 1 }, h: { value: 0 }, p: { value: 0 } },
        vertexShader: vs,
        fragmentShader: 'uniform float t,k,h,p;varying vec3 vN,vP,vL;' + N3 + fs,
        ...o,
      });
    const VS =
      'varying vec3 vN,vP,vL;void main(){vL=position;vec4 q=modelViewMatrix*vec4(position,1.);vP=q.xyz;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*q;}';
    // оболочка слоя: k сила, h удар, p ход, D зазор до того, что за ней
    const sh = (fs, side = T.FrontSide, u = {}) =>
      L.mat(VS, 'uniform float k,h,p;varying vec3 vN,vP,vL;' + HX + 'void main(){float D=ez(gl_FragCoord.xy*rs)+vP.z;if(D<0.)discard;vec3 n=normalize(vN),v=normalize(-vP);' + fs + '}', { side }, { k: { value: 1 }, h: { value: 0 }, p: { value: 0 }, ...u });
    const own = (g, m, o) => L.put(new T.Mesh(g, m), o);
    const cln = (m, u) => {
      // свои числа у каждой копии, общие (глубина, картинка кадра, солнце) остаются общими
      const c = m.clone();
      c.uniforms = { ...m.uniforms, k: { value: 1 }, h: { value: 0 }, p: { value: 0 } };
      for (const i in u || {}) c.uniforms[i] = { value: u[i] };
      return c;
    };
    // щит: стеклянные соты, край ловит свет, от удара бежит круг, у дороги светится полоса касания
    const sg = new T.SphereGeometry(1, 48, 28);
    this.sh = [];
    const sm = sh(
      `float nv=abs(dot(n,v)),f=pow(1.-nv,2.8);vec2 q=vec2(atan(vL.x,vL.z)*4.6,vL.y*6.);vec4 c=hx(q);float e=smoothstep(.075,.015,c.x),id=h2(c.zw);
      float a=acos(clamp(dot(normalize(vL),hp),-1.,1.)),w=(1.-h)*2.8,rp=h>0.?exp(-pow((a-w)/.30,2.))*h:0.,in_=h>0.?exp(-a*a*1.6)*h*h:0.;
      float bl=pow(.5+.5*sin(t*2.1+id*40.),8.);float edge=vL.z*.5+.5-p+(id-.5)*.20;float on=smoothstep(.0,-.02,edge),sw=exp(-pow(edge/.055,2.))*step(p,1.35);if(on+sw<.01)discard;
      float is=exp(-D*9.)*.9;vec2 o=n.xy*(f*.030+rp*.030);vec2 u=gl_FragCoord.xy*rs-o;vec3 s=textureLod(scn,clamp(u,.001,.999),0.).rgb;
      vec3 C=vec3(.52,.86,1.25);float g=f*.95+e*(.07+.55*f+1.7*rp+1.2*in_)+bl*.10*f+(rp*.55+in_*.8)+is*.8;g=g*on*k+sw*(e*1.6+.35)*k;
      vec3 col=C*g+vec3(1.1)*(pow(f,3.)*.8*on*k+rp*rp*.5+sw*e*.5*k);float A=on*smoothstep(.0,.25,f+rp)*min(1.,k*2.);gl_FragColor=vec4(s*A*(1.-.10*f)+col*ek,A);`,
      T.FrontSide,
      { hp: { value: new T.Vector3(0, 0, -1) } },
    );
    sm.fragmentShader = sm.fragmentShader.replace('uniform float k,h,p;', 'uniform float k,h,p;uniform vec3 hp;');
    for (let i = 0; i < 8; i++) this.sh.push(own(sg, cln(sm, { hp: new T.Vector3(0, 0, -1) }), 14));
    // волна: вал сжатого воздуха во весь контур машины. Подошва бежит по дороге, гребень загибается вперёд, сзади от гребня тянется прозрачный купол.
    // Контур это прямоугольник кузова, раздвинутый на o метров: перед, бока и зад уходят от бортов на одно и то же расстояние
    this.wv = [];
    {
      const N = 96,
        M = [0, 0.1, 0.22, 0.36, 0.5, 0.64, 0.77, 0.88, 0.95, 1, 1.12, 1.3, 1.55, 1.8, 2],
        P_ = [],
        I_ = [];
      for (const m of M)
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * Math.PI * 2;
          P_.push(Math.sin(a), m, Math.cos(a));
        }
      for (let j = 0; j < M.length - 1; j++)
        for (let i = 0; i < N; i++) {
          const a = j * (N + 1) + i,
            b = a + N + 1;
          I_.push(a, a + 1, b, a + 1, b + 1, b);
        }
      const wg_ = new T.BufferGeometry();
      wg_.setAttribute('position', new T.Float32BufferAttribute(P_, 3));
      wg_.setIndex(I_);
      const wm_ = L.mat(
        `uniform float o,hh,h;uniform vec4 bx;uniform vec2 gr;varying vec3 vP,vN;varying vec4 vq;
void main(){vec2 n=position.xz;float w=min(position.y,1.),d=max(position.y-1.,0.)*1.5708;vec2 c=clamp(n*3.,-1.,1.)*bx.xy;
 float of=o+hh*(.34*pow(1.-w,3.)+.40*w*w*sqrt(w)-.10);vec2 q=(c+n*of)*cos(d);float y=hh*w*(1.-.06*w)+(hh*.9+of*.10)*sin(d)*step(1.,position.y);
 mat2 R=mat2(bx.z,-bx.w,bx.w,bx.z);vec2 g=R*q,N=R*n;y+=dot(g,gr);vec4 v=modelViewMatrix*vec4(g.x,y,g.y,1.);vP=v.xyz;vN=normalize((viewMatrix*vec4(N.x*cos(d),mix(-.35+w*.5,1.,sin(d)),N.y*cos(d),0.)).xyz);
 vq=vec4(atan(n.x,n.y),position.y,n.y,of);gl_Position=projectionMatrix*v;}`,
        `uniform float k,h,hh,bk;varying vec3 vP,vN;varying vec4 vq;void main(){vec2 sp=gl_FragCoord.xy*rs;float D=ez(sp)+vP.z;if(D<0.)discard;float a=vq.x,w=vq.y,z=-vP.z,nr=smoothstep(1.6,6.5,z),ms=mix(1.,smoothstep(-.35,.45,-vq.z),bk);
 float n1=textureLod(nse,vec2(a*.6366,w*.30-t*1.1),0.).r,n2=textureLod(nse,vec2(a*1.9099+.31,w*.55-t*2.3),0.).g,n3=textureLod(nse,vec2(a*.9549,.5+t*.6),0.).r;
 float fr=pow(1.-abs(dot(normalize(vN),normalize(-vP))),2.);vec3 C=mix(vec3(1.75,1.30,.07),vec3(.50,.86,1.35),h);float g=0.,hot=0.,A=0.;
 if(w<=1.){float cr=.90+.10*(n3-.5)*2.;float foot=exp(-w*w*150.),fs=exp(-w*6.),ct=exp(-pow((w-cr)/.045,2.)),cw=exp(-pow((w-cr)/.16,2.)),rib=pow(1.-abs(n2*2.-1.),7.);
  g=foot*2.6+fs*(.40+.55*n1)+ct*2.3+cw*(.16+.45*n1)+(.035+.16*n1*n1+.42*rib*(1.-w*.75));g*=smoothstep(cr+.12,cr,w);hot=foot*1.1+ct*ct*1.3+rib*fs*.5;A=.34*smoothstep(cr+.1,cr-.05,w);}
 else{float u=(w-1.);g=(fr*.30+.10*n1*fr)*smoothstep(1.,.0,u);A=.16*fr;}
 float is=exp(-D*3.)*step(w,1.2);g+=is*.8;hot+=is*is*.35;float K=k*ms*nr;vec2 of=normalize(vN).xy*(.020+.030*fr)*min(1.,K);vec3 s=textureLod(scn,clamp(sp-of,.001,.999),0.).rgb;A*=min(1.,K*1.4);
 gl_FragColor=vec4(s*A*.92+(C*g+vec3(max(C.r,C.g))*hot)*K*ek,A);}`,
        { side: T.DoubleSide },
        { k: { value: 1 }, h: { value: 0 }, o: { value: 1 }, hh: { value: 1 }, bk: { value: 0 }, bx: { value: new T.Vector4() }, gr: { value: new T.Vector2() } },
      );
      for (let i = 0; i < 4; i++) this.wv.push(own(wg_, cln(wm_, { o: 1, hh: 1, bk: 0, bx: new T.Vector4(), gr: new T.Vector2() }), 15));
    }
    // гроза: круг на дороге (место берём из глубины, поэтому он лежит и на машинах) и еле видный столб
    const cg = new T.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0),
      bx = new T.BoxGeometry(2, 1, 2);
    this.zn = [];
    const cm = sh(
      `float a=atan(vL.x,vL.z),y=vL.y;float f=pow(1.-abs(dot(n,v)),1.6);float n1=textureLod(nse,vec2(a*.6366,y*.35-t*.35),0.).r,n2=textureLod(nse,vec2(a*1.2732+.4,y*1.1-t*1.3),0.).g;float st=pow(1.-abs(n2*2.-1.),9.)*smoothstep(.45,.75,n1);
      float is=exp(-D*5.);float g=smoothstep(.16,.0,y)*(.25+n1*.7);float o=(st*.85+g*.55+f*(.05+.22*n1)+is*.9)*smoothstep(1.,.25,y)*k;gl_FragColor=vec4((vec3(.40,.38,1.7)*o+vec3(1.)*st*k*.45*smoothstep(.8,.1,y))*ek,0.);`,
      T.DoubleSide,
    );
    const wm = L.mat(
      'varying vec3 c0;uniform float r0;void main(){c0=modelMatrix[3].xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      `uniform float k,p,r0;varying vec3 c0;void main(){float Z=ez(gl_FragCoord.xy*rs);if(Z>240.)discard;vec3 w=wp(gl_FragCoord.xy*rs,Z)-c0;float r=length(w.xz)/r0;if(r>1.06||abs(w.y)>2.)discard;float a=atan(w.x,w.z),R=r*r0;
      float px=fwidth(R)+.015;float ln=smoothstep(.10+px,.05,abs(R-r0*.97))*1.7;float live=step(p,1.),in_=smoothstep(.09+px,.03,abs(R-r0*(p-1.)));float tk=step(.55,fract(a*7.6394+t*.7))*smoothstep(.16+px,.10,abs(R-r0*.88))*.9;
      float n=textureLod(nse,w.xz*.13+vec2(t*.21,-t*.17),0.).r,n2=textureLod(nse,w.xz*.31-vec2(t*.4,t*.23)+n*.3,0.).g;float vn=pow(1.-abs(n2*2.-1.),10.);float fl=smoothstep(1.,.2,r)*.05+vn*(.35+.8*live)*smoothstep(1.,.7,r);
      float o=(ln+tk+in_*1.4*(1.-live)+fl)*exp(-abs(w.y)*.9)*k;gl_FragColor=vec4((vec3(.46,.42,1.8)*o+vec3(1.)*(ln*.25+vn*.35*live)*k*smoothstep(1.02,.9,r))*ek,0.);}`,
      { side: T.BackSide },
      { k: { value: 1 }, p: { value: 1 }, r0: { value: 1 } },
    );
    for (let i = 0; i < 9; i++) this.zn.push([own(cg, cln(cm), 15), own(bx, cln(wm, { r0: 1 }), 11)]);
    // сетка: верёвочные ячейки под током. Из машины вылетает комком, края с кольями расходятся первыми, середина надувается парусом, потом сеть натянута между кольями
    this.wl = [];
    const NET = `const float S=.62;vec4 net(vec2 m,float el,float fk){vec2 q=vec2(m.x+m.y,m.x-m.y)/S,f=abs(fract(q)-.5)*S*.7071,w=fwidth(q)*S*.7071+.0015;vec2 id=floor(q);const float R=.020;
 vec2 l=smoothstep(R+w,vec2(R)-w*.5,f)*min(vec2(1.),R*2.6/w),gl=exp(-f*11.)*.55;float far=smoothstep(.10,.30,max(w.x,w.y));l=mix(l,vec2(.16),far);gl=mix(gl,vec2(.17),far);
 vec2 ph=vec2(h1(id.x+3.),h1(id.y+41.)),p=pow(max(vec2(0.),sin(vec2(q.y,q.x)*1.1-t*(5.+5.*ph)*sign(ph-.5)+ph*6.28)),vec2(22.));vec2 on=step(vec2(.80),vec2(h1(id.x+floor(q.y*.5)*17.+floor(t*13.)),h1(id.y+floor(q.x*.5)*13.+floor(t*11.)+7.)));
 float kn=exp(-dot(f,f)*420.)*(1.-far);float rope=max(l.x,l.y),hot=dot(l,p)*1.3+dot(l+gl*.6,on)*.85*el+kn*.5,g=rope*.75+max(gl.x,gl.y)*.55+hot*.8;return vec4(rope,g*fk,hot*fk,kn);}`;
    const wg = new T.PlaneGeometry(2, 1, 36, 10).translate(0, 0.5, 0);
    const lm = L.mat(
      `uniform float u,bl,hx,ha;uniform vec2 sz,gy;varying vec3 vN,vP;varying vec2 g;
void main(){g=position.xy;float ed=max(abs(g.x),abs(g.y*2.-1.)*.75),e=clamp(u*1.75-(1.-ed)*.75,0.,1.);e=e*e*(3.-2.*e);
 vec3 fl=vec3(g.x*sz.x,g.y*sz.y,0.),ba=vec3(sin(g.x*7.+g.y*5.+t*13.)*.42,sz.y*.5+cos(g.x*5.-g.y*9.+t*11.)*.38,sin(g.x*11.+g.y*3.+t*9.)*.42),p=mix(ba,fl,e);
 float sx=1.-g.x*g.x,sy=1.-pow(g.y*2.-1.,2.);p.z+=bl*sx*(.35+.65*sy)*e+.07*sin(g.x*8.+t*3.1)*sin(g.y*5.+t*2.3)*sx*e;p.y-=.26*sx*smoothstep(.3,1.,g.y)*e;p.z+=ha*exp(-pow((g.x-hx)*sz.x/1.5,2.))*(.4+.6*sy);p.y+=mix(gy.x,gy.y,g.x*.5+.5);
 vec4 q=modelViewMatrix*vec4(p,1.);vP=q.xyz;vN=normalMatrix*vec3(-bl*g.x*.4,0.,1.);gl_Position=projectionMatrix*q;}`,
      NET +
        `uniform float k,u,ha,hx;uniform vec3 th;varying vec3 vN,vP;varying vec2 g;void main(){vec2 sp=gl_FragCoord.xy*rs;float D=ez(sp)+vP.z;if(D<0.)discard;vec2 m=vec2(g.x*6.8,g.y*2.55);vec4 n=net(m,1.,1.);
 /* три силовые нити: сколько горит, столько сетка ещё удержит. Погасшая темнеет вместе со своей полосой */ vec3 yd=abs(vec3(m.y)-vec3(.44,1.28,2.12)),bw=smoothstep(vec3(.62),vec3(.22),yd);float lv=dot(bw,min(th,vec3(1.)))/max(dot(bw,vec3(1.)),.001);
 float yw=fwidth(m.y)+.002;vec3 cr=smoothstep(vec3(.050+yw),vec3(.050-yw*.5),yd)*min(1.,.10/yw);vec3 run=.75+.55*pow(max(vec3(0.),sin(vec3(m.x*1.1)-t*vec3(8.,-10.,9.)+vec3(0.,2.,4.))),vec3(8.));float ca=dot(cr,th*run),cg=dot(exp(-yd*7.),th);n.yz*=mix(.16,1.,lv);
 float e=min(min(m.y,2.55-m.y),6.8-abs(m.x)),w=fwidth(e)+.002;float fm=smoothstep(.055+w,.055-w*.5,e)*min(1.,.12/w),fg=exp(-e*7.);float n1=textureLod(nse,vec2(m.x*.10+t*.05,m.y*.2-t*.22),0.).r;
 float ps=pow(max(0.,sin(m.x*.9-t*9.)),16.)+pow(max(0.,sin(m.x*.7+t*7.+2.)),16.),im=ha*ha*exp(-pow((g.x-hx)*6.8/1.7,2.))*2.;float is=exp(-D*7.)*step(.05,m.y);
 float gl=n.y*(1.+im)+fm*(1.5+ps*1.6)+fg*.55+n1*n1*.16+is*.9,hot=n.z*(1.+im)+fm*(.55+ps*1.3)+im*n.x;gl+=ca*1.5+cg*.50;hot+=ca*.75;vec3 C=vec3(.13,.46,1.95);float A=clamp(max(max(n.x*mix(.28,1.,lv),fm),dot(cr,vec3(.45)))*.72+max(n.y*.22,fg*.30)+.05,0.,.85)*k;
 gl_FragColor=vec4(vec3(.012,.022,.060)*A+(C*gl*1.15+vec3(1.45,1.6,1.9)*hot*.62)*k*ek,A);}`,
      { side: T.DoubleSide },
      { k: { value: 1 }, u: { value: 1 }, bl: { value: 0 }, hx: { value: 0 }, ha: { value: 0 }, sz: { value: new T.Vector2(6.8, 2.55) }, gy: { value: new T.Vector2() }, th: { value: new T.Vector3(1, 1, 1) } },
    );
    for (let i = 0; i < 8; i++) this.wl.push(own(wg, cln(lm, { u: 1, bl: 0, hx: 0, ha: 0, sz: new T.Vector2(6.8, 2.55), gy: new T.Vector2(), th: new T.Vector3(1, 1, 1) }), 16));
    // пойманная машина: та же сеть обмотана вокруг кузова
    this.nw = [];
    const nm_ = L.mat(
      'uniform float u;varying vec3 vP,vL;void main(){vec3 q=sign(position)*pow(abs(position),vec3(.55));vL=position;q*=1.+(1.-u)*(.55+.25*sin(position.y*9.+position.x*7.+t*20.));vec4 v=modelViewMatrix*vec4(q,1.);vP=v.xyz;gl_Position=projectionMatrix*v;}',
      NET +
        `uniform float k,u;varying vec3 vP,vL;void main(){vec2 sp=gl_FragCoord.xy*rs;float D=ez(sp)+vP.z;if(D<-.02)discard;vec2 m=vec2(atan(vL.x,vL.z)*S*14./6.28318,asin(clamp(vL.y,-1.,1.))*1.35);vec4 n=net(m,1.4,1.);float is=exp(-max(D,0.)*9.);
 vec3 C=vec3(.13,.46,1.95);float A=clamp(n.x*.55+n.y*.12,0.,.7)*k;gl_FragColor=vec4(vec3(.012,.022,.060)*A+(C*(n.y*.85+is*n.y*.5)+vec3(1.45,1.6,1.9)*n.z*.5)*k*ek,A);}`,
      {},
      { k: { value: 1 }, u: { value: 1 } },
    );
    for (let i = 0; i < 4; i++) this.nw.push(own(sg, cln(nm_, { u: 1 }), 14));
    // комета: воздух горит на носу и стекает назад по кузову
    this.cm = [];
    const fg = new T.SphereGeometry(1, 44, 30);
    const fm = sh(
      `float nv=abs(dot(n,v)),f=pow(1.-nv,2.2),u=(1.-vL.z)*.5,a=atan(vL.y,vL.x);float n1=textureLod(nse,vec2(a*.4775,u*.75-t*1.9),0.).r,n2=textureLod(nse,vec2(a*.955+.3,u*1.9-t*3.4),0.).g;
      float b=smoothstep(.98,.18,u+(n1-.5)*.55)*(.25+1.05*n1)*(.45+n2);float hd=exp(-u*u*30.);float h_=clamp((f*1.5+.05)*b+hd*f*1.6,0.,1.4);h_*=smoothstep(0.,.35,D);
      vec3 c=mix(vec3(1.,.10,.008),vec3(1.,.38,.05),smoothstep(.04,.34,h_));c=mix(c,vec3(1.,.72,.30),smoothstep(.34,.75,h_));gl_FragColor=vec4(c*pow(h_,1.25)*3.6*k*ek,0.);`,
      T.DoubleSide,
    );
    for (let i = 0; i < 4; i++) this.cm.push(own(fg, cln(fm), 17));
    const rg = new T.RingGeometry(0.0005, 1.04, 72, 1).rotateX(-Math.PI / 2);
    // масло: чёрная глянцевая лужа с радужной плёнкой, растекается от центра
    const im = mk(
      VS,
      `void main(){float a=atan(vL.x,vL.z),r=length(vL.xz);vec2 q=vL.xz*2.1+h*17.;float n=ns(q)*.6+ns(q*2.3)*.4;float R=.60+.30*ns(vec2(cos(a),sin(a))*1.7+h*9.)+.08*ns(vec2(cos(a),sin(a))*5.+h*3.);float d=R*min(p,1.)-r;float al=smoothstep(.0,.035,d);if(al<.01)discard;float e=smoothstep(.10,.0,d);vec3 v=normalize(-vP);float f=pow(1.-clamp(abs(dot(normalize(vN),v)),0.,1.),2.5);float g=n*2.6+r*2.2+f*1.6+t*.05;vec3 film=.5+.5*cos(6.2832*(g+vec3(0.,.33,.67)));vec3 c=vec3(.006,.006,.009)+film*(.010+.075*f)*smoothstep(.05,.45,d)*(.4+.9*n)+vec3(.42,.52,.66)*f*(.16+.45*smoothstep(.55,.75,n))+vec3(.03,.034,.04)*e+vec3(1.,.50,.10)*(e*e*(.50+.16*sin(t*5.+h*9.+a*3.))+pow(e,8.)*.9);gl_FragColor=vec4(c*k,al*.93*min(1.,k*1.6));}`,
      { side: T.DoubleSide, blending: T.NormalBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 },
    );
    this.ic = [];
    for (let i = 0; i < 20; i++) {
      const o = add(new T.Mesh(rg, im.clone()));
      o.material.uniforms.t = U.time;
      o.renderOrder = 5;
      this.ic.push(o);
    }
    // воронка: раскалённый диск и кольцо света у края. Тёмную середину и закрутку картинки делает преломление слоя
    this.hd = own(
      new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      cln(
        sh(
          `float r=length(vL.xz);if(r>1.)discard;float a=atan(vL.x,vL.z);float sp=a+6./(r+.2)+t*4.6;float n1=textureLod(nse,vec2(cos(sp),sin(sp))*.16+vec2(r*.9-t*.12,r*.3),0.).r,n2=textureLod(nse,vec2(sp*.1592,r*1.7-t*.5),0.).g;
          float g=smoothstep(.15,.22,r)*pow(1.-r,1.35);float st=pow(1.-abs(n1*2.-1.),3.);float o=g*(.25+1.6*st*n2+.5*n2*n2)+exp(-pow((r-.205)/.022,2.))*1.7;vec3 c=mix(vec3(1.9,.62,.26),vec3(1.7,.16,.72),smoothstep(.2,.62,r));c=mix(vec3(2.3,1.7,1.25),c,smoothstep(.17,.32,r));gl_FragColor=vec4(c*o*1.15*k*smoothstep(0.,.5,D+.2)*smoothstep(1.5,8.,-vP.z)*ek,min(.55,g*n1*.9)*k*smoothstep(1.5,8.,-vP.z));`,
          T.DoubleSide,
        ),
      ),
      13,
    );
    this.hg = own(
      new T.PlaneGeometry(2, 2),
      L.mat(
        'varying vec3 vL;varying float vz;void main(){vL=position;vec4 q=modelViewMatrix*vec4(0.,0.,0.,1.);q.xy+=position.xy*length(modelMatrix[0].xyz);vz=-q.z;gl_Position=projectionMatrix*q;}',
        `uniform float k;varying vec3 vL;varying float vz;void main(){float r=length(vL.xy);if(r>1.||ez(gl_FragCoord.xy*rs)<vz-1.4)discard;float a=atan(vL.y,vL.x),n=textureLod(nse,vec2(a*.4775+t*.4,.3),0.).r;float d=(r-.335)/.020;float ph=exp(-d*d)*(1.1+.8*sin(a*1.+t*3.)+n*.6);float g=exp(-max(r-.335,0.)*9.)*step(.335,r)*.35;gl_FragColor=vec4((vec3(2.2,1.0,.9)*ph+vec3(1.5,.22,.72)*g)*k*ek,0.);}`,
        {},
        { k: { value: 1 } },
      ),
      18,
    );
    // мины: тёмный корпус и горящий обод
    const NM = 24,
      ML = [],
      q = (r1, r2, h, y, n = 20) => ML.push(new T.CylinderGeometry(r1, r2, h, n).translate(0, y, 0));
    q(0.3, 0.58, 0.16, 0.1);
    q(0.58, 0.5, 0.09, -0.02);
    q(0.16, 0.24, 0.1, 0.22, 12);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.0472;
      ML.push(new T.BoxGeometry(0.13, 0.16, 0.34).translate(0, 0.02, 0.5).rotateY(a));
      ML.push(new T.CylinderGeometry(0.035, 0.05, 0.16, 8).translate(Math.sin(a + 0.52) * 0.36, 0.22, Math.cos(a + 0.52) * 0.36));
    }
    const pos = [],
      nor = [];
    for (const g of ML) {
      const e = g.toNonIndexed();
      pos.push(...e.attributes.position.array);
      nor.push(...e.attributes.normal.array);
    }
    const mg = new T.BufferGeometry();
    mg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    mg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    this.mb = new T.InstancedMesh(
      mg,
      new T.MeshStandardMaterial({ color: 0x17191d, roughness: 0.38, metalness: 0.85, envMapIntensity: 1.1 }),
      NM,
    );
    this.mr = new T.InstancedMesh(
      new T.TorusGeometry(0.42, 0.035, 8, 28).rotateX(Math.PI / 2).translate(0, 0.155, 0),
      new T.MeshBasicMaterial({ color: new T.Color(9, 0.7, 0.15) }),
      NM,
    );
    // колья сетки: стальное жало, стержень с обмоткой, головка
    {
      const L_ = [new T.CylinderGeometry(0.07, 0.012, 0.42, 8).translate(0, -0.1, 0), new T.CylinderGeometry(0.05, 0.07, 2.55, 8).translate(0, 1.38, 0), new T.CylinderGeometry(0.1, 0.075, 0.16, 8).translate(0, 2.68, 0), new T.CylinderGeometry(0.16, 0.12, 0.06, 8).translate(0, 0.13, 0)];
      for (const y of [0.55, 0.62, 0.69, 1.9, 1.97, 2.04]) L_.push(new T.CylinderGeometry(0.085, 0.085, 0.04, 8).translate(0, y, 0));
      const p_ = [],
        n_ = [];
      for (const g of L_) {
        const e = g.toNonIndexed();
        p_.push(...e.attributes.position.array);
        n_.push(...e.attributes.normal.array);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p_, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(n_, 3));
      this.np = new T.InstancedMesh(g, this.mb.material, 16);
    }
    for (const m of [this.mb, this.mr, this.np]) {
      m.layers.set(1);
      m.frustumCulled = false;
      m.castShadow = m !== this.mr;
      m.count = 0;
      scene.add(m);
    }
    // дракон рисуется в самом мире, с глубиной: чёткая чешуя, рога и клыки, а свет, искры и ленты вокруг добавляет слой (vfx.js)
    this.dg = [];
    {
      const g = dragonGeo(),
        m = new T.ShaderMaterial({
          side: T.DoubleSide,
          uniforms: { t: U.time, nse: L.S.nse, pt: { value: Array.from({ length: DP }, () => new T.Vector3()) }, len: { value: 1 }, cut: { value: 0 }, jaw: { value: 0.35 }, vis: { value: 1 }, k: { value: 1 } },
          vertexShader: `uniform vec3 pt[${DP}];uniform float t,len,jaw;attribute vec4 af;varying vec3 vN,vP,vL;varying vec4 q;
vec3 cr(float f,out vec3 d){f=clamp(f,0.,${DP - 1}.);int i=int(min(floor(f),${DP - 2}.));float w=f-float(i);vec3 a=pt[max(i-1,0)],b=pt[i],c=pt[i+1],e=pt[min(i+2,${DP - 1})];if(i==0)a=b*2.-c;if(i==${DP - 2})e=c*2.-b;
 d=.5*((c-a)+2.*w*(2.*a-5.*b+4.*c-e)+3.*w*w*(3.*b-a-3.*c+e));return .5*(2.*b+(c-a)*w+(2.*a-5.*b+4.*c-e)*w*w+(3.*b-a-3.*c+e)*w*w*w);}
void main(){vec3 p=position,n=normal,d;float u=af.x,ty=af.y;if(ty>3.5&&ty<4.6){float a=jaw,c=cos(a),s=sin(a);vec2 z=p.yz-vec2(-.12,-.05);p.yz=vec2(c*z.x-s*z.y,s*z.x+c*z.y)+vec2(-.12,-.05);n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);}
 if(ty>.5&&ty<1.5){float w=af.z;p.x+=w*w*.16*sin(t*13.+u*40.+p.y*3.);p.y+=w*w*.10*sin(t*17.+u*31.);}
 vec3 c=cr(u*${DP - 1}.,d);vec3 T=normalize(-d+vec3(0.,1e-4,1e-4)),S=normalize(cross(vec3(0.,1.,0.),T)),V=cross(T,S);vec3 w=c+S*p.x+V*p.y+T*p.z;vN=normalize(S*n.x+V*n.y+T*n.z);vL=p;q=vec4(af.xyz,u*len);vec4 v=viewMatrix*vec4(w,1.);vP=w;gl_Position=projectionMatrix*v;}`,
          fragmentShader: `uniform sampler2D nse;uniform float t,cut,vis,k;varying vec3 vN,vP,vL;varying vec4 q;
void main(){float u=q.x,ty=q.y,w=q.z,L=q.w-vL.z*step(.5,ty);vec3 V=normalize(cameraPosition-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float a=atan(vL.x,vL.y),nn=texture2D(nse,vec2(a*.32+L*.05,L*.13+t*.35)).r;
 float dz=u+(nn-.5)*.22-cut;float dv=vis-u+(nn-.5)*.06;if(dz<0.||dv<0.)discard;float ed=exp(-dz*26.)*step(.001,cut)+exp(-dv*30.)*step(vis,.99);
 float f=pow(1.-abs(dot(N,V)),3.4),li=.5+.5*N.y;float n2=texture2D(nse,vec2(L*.11+t*1.1,a*.3183)).g,fl=pow(1.-abs(n2*2.-1.),5.);vec3 deep=vec3(.016,.001,.060),mid=vec3(.17,.004,.14),hot=vec3(1.9,.20,1.25),wh=vec3(2.1,1.35,1.95);float vi=smoothstep(.10,.85,u);mid=mix(mid,vec3(.045,.004,.21),vi);hot=mix(hot,vec3(.85,.22,2.3),vi);wh=mix(wh,vec3(1.5,1.3,2.5),vi);vec3 rm=mix(vec3(1.9,.16,1.55),vec3(.85,.16,2.3),vi);vec3 c;
 if(ty<.5||ty>5.5){// чешуя: ряды дуг внахлёст, кромка каждой светится, брюхо из широких щитков
  vec2 s=vec2(a*2.2282,L*3.4);float bl=smoothstep(-.55,-.75,cos(a));vec2 z=s;float row=floor(z.y);z.x+=mod(row,2.)*.5;vec2 g=vec2(fract(z.x)-.5,fract(z.y));float r=length(vec2(g.x*1.05,(g.y-.05)*.92));float e=smoothstep(.40,.50,r)*smoothstep(.66,.52,r);float in_=smoothstep(.52,.0,r);
  float sh=.35+.65*g.y;float by=smoothstep(.10,.0,abs(fract(L*2.1)-.5)-.38);e=mix(e,by*1.2,bl);float id=fract(sin(dot(vec2(floor(z.x),row),vec2(12.99,78.2)))*43758.5);
  vec3 b=mix(deep,mid,clamp(li*.75*sh+.22*id+bl*.6,0.,1.));c=b*(.35+1.1*li*li)+mix(mid*1.8,hot,e)*e*(.42+fl*1.5)*(.45+.75*li)+hot*fl*.20*(.4+in_);c+=rm*f*1.1;}
 else if(ty<1.5){c=mix(deep*1.6,hot*.62,w*w)+wh*pow(w,5.)*.35+hot*fl*.22;c*=.6+.7*nn;}
 else if(ty<2.5||(ty>3.5&&ty<4.2)){float ms=smoothstep(.62,.78,texture2D(nse,vL.xz*.55+vec2(vL.y*.4,0.)).g);c=mix(deep*1.2,mid*1.3,li*li)*(.5+.9*li)+hot*ms*(.12+.5*fl)*(.3+.7*li)+rm*f*.95;if(ty>3.5||vL.y<.0)c+=vec3(2.2,.35,.9)*smoothstep(.02,-.10,vL.y)*step(.1,vL.z)*(ty>3.5?.35:.6);}
 else if(ty<3.5){float e=length(vL.yz-vec2(.36,.74));c=mix(vec3(9.,6.2,1.6),vec3(.2,.02,.05),smoothstep(.030,.012,abs(vL.z-.76))*step(e,.2));}
 else c=mix(vec3(.30,.10,.34),vec3(1.7,1.25,1.65),pow(w,1.2))*(.25+.95*li)+vec3(1.6,.3,1.35)*f*.6;
 c+=wh*ed*2.4;gl_FragColor=vec4(c*k,1.);}`,
        });
      for (let i = 0; i < 4; i++) {
        const c = m.clone();
        c.uniforms = { ...m.uniforms, pt: { value: Array.from({ length: DP }, () => new T.Vector3()) }, len: { value: 1 }, cut: { value: 0 }, jaw: { value: 0.35 }, vis: { value: 1 }, k: { value: 1 } };
        const o = add(new T.Mesh(g, c));
        o.renderOrder = 4;
        this.dg.push(o);
      }
    }
    // световые хвосты от задних фонарей
    this.K = 20;
    this.NT = 8;
    this.pA = [0, 0, 0];
    this.pB = [0, 0, 0];
    const V = this.NT * 2 * this.K * 2,
      ix = [];
    this.tp = new Float32Array(V * 3);
    this.tc = new Float32Array(V * 3);
    for (let r = 0; r < this.NT * 2; r++)
      for (let i = 0; i < this.K - 1; i++) {
        const a = (r * this.K + i) * 2;
        ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(this.tp, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('color', new T.BufferAttribute(this.tc, 3).setUsage(T.DynamicDrawUsage));
    g.setIndex(ix);
    this.tr = add(
      new T.Mesh(
        g,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          side: 2,
          vertexShader:
            'attribute vec3 color;varying vec3 c;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}',
        }),
      ),
    );
    this.tr.renderOrder = 6;
    {
      const p = new T.PlaneGeometry(1, 1),
        q = new T.InstancedBufferGeometry();
      q.index = p.index;
      q.attributes.position = p.attributes.position;
      this.fp = new Float32Array(96 * 4);
      this.fc = new Float32Array(96 * 3);
      this.fr = new Float32Array(96 * 4);
      this.fu = new Float32Array(96 * 4);
      q.setAttribute('ir', new T.InstancedBufferAttribute(this.fr, 4).setUsage(T.DynamicDrawUsage));
      q.setAttribute('iu', new T.InstancedBufferAttribute(this.fu, 4).setUsage(T.DynamicDrawUsage));
      q.setAttribute('ip', new T.InstancedBufferAttribute(this.fp, 4).setUsage(T.DynamicDrawUsage));
      q.setAttribute('ic', new T.InstancedBufferAttribute(this.fc, 3).setUsage(T.DynamicDrawUsage));
      q.instanceCount = 0;
      this.fl = add(
        new T.Mesh(
          q,
          new T.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
            side: 2,
            // ореол лежит в плоскости лампы и повторяет её очертания: ip место и поле вокруг, ir вправо и полуширина, iu вверх и полувысота
            vertexShader:
              'attribute vec4 ip,ir,iu;attribute vec3 ic;varying vec2 q,h;varying float m;varying vec3 c;void main(){h=vec2(ir.w,iu.w);m=ip.w;q=position.xy*2.*(h+m);c=ic;vec4 p=viewMatrix*vec4(ip.xyz+ir.xyz*q.x+iu.xyz*q.y,1.);p.xyz-=normalize(p.xyz)*.3;gl_Position=projectionMatrix*p;}',
            fragmentShader:
              'varying vec2 q,h;varying float m;varying vec3 c;void main(){float r=min(h.x,h.y)*.7;vec2 e=abs(q)-h+r;float d=max(length(max(e,0.))+min(max(e.x,e.y),0.)-r,0.)/m;gl_FragColor=vec4(c*pow(max(1.-d,0.),3.2),1.);}',
          }),
        ),
      );
      this.fl.frustumCulled = false;
      this.fl.renderOrder = 7;
    }
    this.holo({ root: { traverse() {} } }, 1); // материал голограммы нужен уже на загрузке
    this.main = [this.tr, this.fl, this.mb, this.mr, this.np, this.dg[0], this.ic[0], add(new T.Mesh(new T.PlaneGeometry(0.01, 0.01), this.hm))]; // эти живут в самом мире, прогрев на загрузке
    this.d = new T.Object3D();
    this.q = new T.Quaternion();
    this.e = new T.Vector3();
  }
  // фантом: вся машина становится голограммой
  holo(V, on) {
    if (!this.hm) {
      this.hm = new T.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        blending: T.NormalBlending,
        uniforms: { t: this.U.time },
        vertexShader:
          'varying vec3 vN,vP,vW;void main(){vec4 q=modelViewMatrix*vec4(position,1.);vP=q.xyz;vN=normalize(normalMatrix*normal);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*q;}',
        fragmentShader:
          'uniform float t;varying vec3 vN,vP,vW;' +
          N3 +
          `void main(){vec3 n=normalize(vN),v=normalize(-vP);float f=pow(1.-abs(dot(n,v)),1.7);float y=vW.y;float s=.5+.5*sin(y*95.-t*9.);float b=smoothstep(.06,.0,abs(fract(y*.55-t*.9)-.5));float g=step(.965,h1(vec2(floor(y*26.),floor(t*16.))));float a=.20+f*.75+s*.13+b*.5+g*.45;vec3 c=mix(vec3(.03,.42,.36),vec3(.55,2.3,1.9),clamp(f+b*.6+g*.6,0.,1.));gl_FragColor=vec4(c,clamp(a*.62,0.,.8));}`,
      });
    }
    if (on) {
      if (V.hl) return;
      V.unskin?.(); // голограмму рисуют сами детали
      V.hl = [];
      V.root.traverse(o => {
        if (o.isMesh && !o.isInstancedMesh && o.material && o.material.isMeshStandardMaterial) {
          V.hl.push([o, o.material]);
          o.material = this.hm;
        }
      });
    } else if (V.hl) {
      for (const [o, m] of V.hl) if (o.material === this.hm) o.material = m;
      V.hl = null;
    }
  }
  // хвост: точки через равное расстояние, чтобы длина не зависела от частоты кадров
  trail(c, V, dt) {
    const H = c._tl || (c._tl = []);
    const r = V.root.matrixWorld,
      L = V.g.L[1] + 0.02,
      q = this.lp(V),
      pt = (s, o) => this.e.set(s * q[0], q[1], L).applyMatrix4(r).toArray(o);
    const on = !c.wr && !c.hid && !c.out && !(c.ghost > 0) && Math.abs(c.speed) > 14;
    if (!on) {
      H.length = 0;
      return;
    }
    const a = pt(1, this.pA),
      b = pt(-1, this.pB);
    if (!H.length || Math.hypot(a[0] - H[0][0][0], a[2] - H[0][0][2]) > 30) H.length = 0;
    if (!H.length || H.length < 2 || Math.hypot(a[0] - H[1][0][0], a[2] - H[1][0][2]) > 1.15)
      H.unshift(H.length >= this.K ? H.pop() : [[], []]);
    for (let i = 0; i < 3; i++) {
      H[0][0][i] = a[i];
      H[0][1][i] = b[i];
    }
  }
  // где у этой машины задние фонари: середина правого стекла по самой модели, считается один раз
  lp(V) {
    if (V._lp) return V._lp;
    if (V.g.tl) return (V._lp = V.g.tl); // у настоящих машин место фонаря снято с модели
    V.root.updateMatrixWorld(true);
    const e = this.e,
      inv = new T.Matrix4().copy(V.root.matrixWorld).invert(),
      m = new T.Matrix4();
    let n = 0,
      x = 0,
      y = 0;
    V.root.traverse(o => {
      if (!o.isMesh || o.material !== V.brk) return;
      const p = o.geometry.attributes.position;
      m.multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < p.count; i += 3) {
        e.fromBufferAttribute(p, i).applyMatrix4(m);
        if (e.x < 0.3 || e.z > 0) continue;
        x += e.x;
        y += e.y;
        n++;
      }
    });
    return (V._lp = n ? [x / n, y / n] : [0.64, V.g.H * 0.56]);
  }
  draw(cam, cars, vOf, P, inn) {
    const A = this.hk.AR();
    let need = 0; // оболочкам со стеклом нужна копия картинки кадра
    const S = A?.on ? cars.filter(c => c.sh > 0 && !c.hid && !c.wr) : [];
    this.sh.forEach((o, i) => {
      const c = S[i];
      o.visible = !!c && !(c === P && inn);
      if (!o.visible) return;
      need = 1;
      const V = vOf(c),
        u = o.material.uniforms;
      o.position.copy(V.root.position);
      o.quaternion.copy(V.root.quaternion);
      o.translateY(0.55);
      o.translateZ((V.g.L[0] + V.g.L[1]) / 2);
      o.scale.set(1.62, 1.12 + (V.g.H - 1.2) * 0.6, (V.g.L[0] - V.g.L[1]) * 0.5 + 0.55);
      u.h.value = c.shH || 0;
      if (c.shP) u.hp.value.set(c.shP[0], c.shP[1], c.shP[2]).sub(o.position).applyQuaternion(this.q.copy(o.quaternion).invert()).divide(o.scale).normalize();
      u.p.value = Math.min(1.5, (c.shT || 0) * 3.2);
      u.k.value = (c === P ? 0.62 : 1) * (c.sh < 1.2 ? 0.4 + 0.6 * Math.abs(Math.sin(c.sh * 16)) : 1);
    });
    const W = A?.on ? A.waves : [];
    this.wv.forEach((d, i) => {
      const w = W[i];
      d.visible = !!w && (w.t < 0 || w.r > 0.4);
      if (!d.visible) return;
      need = 1;
      const c = w.c,
        u = d.material.uniforms,
        s = waveSee(w),
        f = c.f;
      d.position.set(s.x, w.y + 0.04, s.z);
      u.o.value = s.o;
      u.hh.value = s.hh;
      u.h.value = w.R < 10 ? 1 : 0; // толчок щита своего цвета
      u.bk.value = w.bk ? 1 : 0;
      if (s.car) u.bx.value.set(0.5, 1.8, Math.cos(c.yaw), Math.sin(c.yaw));
      else u.bx.value.set(0, 0, Math.cos(c.yaw), Math.sin(c.yaw));
      f && !(c.alt > 0.5) ? u.gr.value.set(f.tx * f.ty + f.tz * (f.bank || 0), f.tz * f.ty - f.tx * (f.bank || 0)) : u.gr.value.set(0, 0);
      u.k.value = s.k;
    });
    const Z = A?.on ? A.zones : [];
    this.zn.forEach(([a, b], i) => {
      const z = Z[i];
      a.visible = b.visible = !!z;
      if (!z) return;
      const live = z.t >= 0,
        f = Math.min(1, (z.L - z.t) / 0.6);
      a.visible = live;
      a.position.set(z.x, z.y, z.z);
      a.scale.set(z.r, 6.5, z.r);
      a.material.uniforms.k.value = f * (0.8 + 1.4 * Math.max(0, 1 - z.t * 3));
      b.position.set(z.x, z.y, z.z);
      b.scale.set(z.r * 1.08, 4.2, z.r * 1.08);
      const u = b.material.uniforms;
      u.r0.value = z.r;
      // до удара второй круг сжимается к середине: видно, сколько осталось
      u.p.value = live ? 0 : 1.002 + Math.min(1, -z.t / 0.6);
      u.k.value = live ? f : 0.9 + 0.35 * Math.sin(z.t * 38);
    });
    const WL = A?.on ? A.near8(cam.position) : [];
    let np = 0;
    this.wl.forEach((o, i) => {
      const w = WL[i];
      o.visible = !!w;
      if (!w) return;
      const e = netSee(w),
        u = o.material.uniforms;
      o.position.set(e.x, e.y - 0.02, e.z);
      o.rotation.y = Math.atan2(w.tx, w.tz);
      u.sz.value.set(w.w * e.w, 2.55 * e.h);
      u.u.value = e.u;
      const gy = w.t < 0 ? null : w.gy;
      u.gy.value.set(gy?.[0] || 0, gy?.[1] || 0);
      u.bl.value = e.bl;
      u.k.value = e.k;
      if (w.th) u.th.value.fromArray(w.th);
      else u.th.value.set(1, 1, 1);
      u.hx.value = w.hx || 0;
      u.ha.value = w.ht > 0 ? Math.sin((0.55 - w.ht) * 19) * w.ht * 3 : 0;
      for (const s of [-1, 1]) {
        if (np >= 16) break;
        this.d.position.set(e.x + w.tz * w.w * e.pw * s, e.y + e.py + ((s < 0 ? gy?.[0] : gy?.[1]) || 0), e.z - w.tx * w.w * e.pw * s);
        this.d.rotation.set(0, Math.atan2(w.tx, w.tz), e.pa * s);
        this.d.scale.setScalar(e.ps);
        this.d.updateMatrix();
        this.np.setMatrixAt(np++, this.d.matrix);
      }
    });
    this.np.count = np;
    this.np.visible = np > 0;
    if (np) this.np.instanceMatrix.needsUpdate = true;
    // дракон: кривая тела уже посчитана в vfx.js (dragons)
    const DR = (A?.on && A.dsee) || [];
    this.dg.forEach((o, i) => {
      const e = DR[i];
      o.visible = !!e && e.vis > 0.05 && e.cut < 1.1;
      if (!o.visible) return;
      const u = o.material.uniforms;
      e.p.forEach((q, j) => u.pt.value[j].set(q[0], q[1], q[2]));
      u.len.value = e.len;
      u.cut.value = e.cut;
      u.jaw.value = e.jaw;
      u.vis.value = e.vis;
      u.k.value = 1 - 0.25 * this.U.night.value;
    });
    // машина в сетке: сеть обхватывает кузов, дрожит и гаснет, когда мотор снова заводится
    const NC = cars.filter(c => c.ntd && !c.hid && !(c.fan > 0));
    this.nw.forEach((o, i) => {
      const c = NC[i];
      o.visible = !!c && !(c === P && inn);
      if (!o.visible) return;
      const V = vOf(c),
        q = c.ntd,
        a = Math.min(1, q.t / 0.16);
      o.position.copy(V.root.position);
      o.quaternion.copy(V.root.quaternion);
      o.translateY(V.g.H * 0.5 + 0.02);
      o.translateZ((V.g.L[0] + V.g.L[1]) / 2);
      o.scale.set(1.04, V.g.H * 0.54, (V.g.L[0] - V.g.L[1]) * 0.5 + 0.03);
      o.material.uniforms.u.value = 1 - (1 - a) ** 2 + 0.12 * Math.sin(a * Math.PI);
      o.material.uniforms.k.value = Math.min(1, q.l * 3) * (c === P ? 0.8 : 1);
    });
    const CO = A?.on ? cars.filter(c => c.com > 0 && !c.hid && !c.wr) : [];
    this.cm.forEach((o, i) => {
      const c = CO[i];
      o.visible = !!c && !(c === P && inn);
      if (!o.visible) return;
      const V = vOf(c),
        L = V.g.L;
      o.position.copy(V.root.position);
      o.quaternion.copy(V.root.quaternion);
      o.translateY(0.55);
      o.translateZ(L[0] - 1.9);
      o.scale.set(1.62, 1.05, 3.1);
      o.material.uniforms.k.value = Math.min(1, c.com * 2.2) * Math.min(1, 0.3 + (c.comA = (c.comA || 0) + 0.06)) * (c === P ? 0.75 : 1.1);
    });
    for (const c of cars) if (!(c.com > 0)) c.comA = 0;
    this.L.need = need;
    const IC = A?.on ? A.ice : [];
    this.ic.forEach((o, i) => {
      const z = IC[i];
      o.visible = !!z;
      if (!z) return;
      o.position.set(z.x, z.y + 0.045 + i * 0.0015, z.z);
      o.rotation.y = z.a;
      o.scale.setScalar(z.r * 1.12);
      const u = o.material.uniforms;
      u.p.value = Math.min(1.3, Math.max(0, z.t - (z.fly || 0)) * 4.5); // брошенная лужа растекается, когда ком долетел
      u.h.value = z.a;
      u.k.value = Math.min(1, (z.L - z.t) / 1.2) * (0.45 + 0.75 * Math.min(1, this.U.tod.value.x + 0.25));
    });
    {
      const z = A?.on ? A.holes.find(z => z.on) : null,
        on = !!z;
      this.hd.visible = this.hg.visible = on;
      if (on) {
        const g = z.g,
          y = z.y + 1.7;
        this.hd.position.set(z.x, y - 0.1, z.z);
        this.hd.rotation.set(0.16, 0, 0.1);
        this.hd.scale.setScalar(Math.max(0.01, 6.6 * g));
        this.hd.material.uniforms.k.value = g;
        this.hg.position.set(z.x, y, z.z);
        this.hg.scale.setScalar(Math.max(0.01, 3.55 * g * (1 + 0.04 * Math.sin(z.t * 31))));
        this.hg.material.uniforms.k.value = g;
      }
    }
    const M = A?.on ? (A.mines.length > 24 ? A.mines.filter(m => Math.abs(m.x - cam.position.x) + Math.abs(m.z - cam.position.z) < 340) : A.mines) : []; // лежат по всей трассе, рисуем ближние
    let n = 0;
    for (const m of M) {
      if (n >= 24) break;
      this.d.position.set(m.x, m.y, m.z);
      this.d.rotation.set(m.fl ? m.r * 3 : 0, m.r, 0);
      this.d.scale.setScalar(1);
      this.d.updateMatrix();
      this.mb.setMatrixAt(n, this.d.matrix);
      this.mr.setMatrixAt(n, this.d.matrix);
      n++;
    }
    for (const m of [this.mb, this.mr]) {
      m.count = n;
      m.visible = n > 0;
      if (n) m.instanceMatrix.needsUpdate = true;
    }
    // блики фар и стоп-сигналов
    {
      const nt = Math.max(0.3, this.U.night.value);
      let k = 0;
      if (nt > 0)
        for (const c of cars) {
          if (!c || c.wr || c.hid || c.out || c.fan > 0 || k > 85) continue;
          const V = vOf(c);
          if (!V || !V.root.visible) continue; // машина мигнула, и огни вместе с ней
          const dx = c.x - cam.position.x,
            dz = c.z - cam.position.z,
            D = Math.hypot(dx, dz) || 1;
          if (D > 260) continue;
          const back = (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / D,
            rear = back > 0,
            w =
              Math.min(1, Math.abs(back) * 1.6) *
              (c === P ? (inn ? 0 : Math.max(0, this.U.night.value - 0.45)) : nt) *
              (rear ? 1 : Math.min(1, 0.3 + D * 0.028)); // вблизи фары не слепят и не закрывают кузов
          if (w < 0.05) continue;
          const Bx = !rear && V.podK > 0.5 ? [[V.g.pod[3], V.g.pod[4], V.g.pod[5], 0.09, 0.035]] : V.lampGlow ? V.lampGlow(rear) : [[0.64, V.g.H * 0.55, rear ? V.g.L[1] : V.g.L[0], 0.1, 0.04]], // открыты подъёмные фары: светят они
            br = V.lpU ? V.lpU.lpM.value.y : c.brk > 0.1 ? 1 : 0,
            E = V.root.matrixWorld.elements,
            C = rear ? (br > 0.5 ? CB : CR) : CF,
            // вблизи ореол еле виден, форму показывает сама лампа; вдали он растёт, чтобы машину было видно
            I = w * (rear ? 0.07 + 0.07 * br : 0.09) * (1 + Math.min(3, D * 0.045)),
            mg = (rear ? 0.05 + 0.04 * br : 0.08) + D * 0.0065;
          for (const b of D > 45 ? Bx.slice(0, 2) : Bx)
            for (let s = 1; s > (b[0] ? -2 : 0) && k < 96; s -= 2) {
              this.e
                .set(s * b[0], b[1], b[2] + (rear ? -0.03 : 0.03))
                .applyMatrix4(V.root.matrixWorld)
                .toArray(this.fp, k * 4);
              this.fp[k * 4 + 3] = mg;
              for (let j = 0; j < 3; j++) {
                this.fr[k * 4 + j] = E[j];
                this.fu[k * 4 + j] = E[4 + j];
                this.fc[k * 3 + j] = C[j] * I;
              }
              this.fr[k * 4 + 3] = b[3];
              this.fu[k * 4 + 3] = b[4];
              k++;
            }
        }
      const g = this.fl.geometry;
      g.instanceCount = k;
      this.fl.visible = k > 0;
      if (k) {
        for (const n of ['ip', 'ic', 'ir', 'iu']) g.attributes[n].needsUpdate = true;
      }
    }
    // хвосты
    const cx = cam.position.x,
      cy = cam.position.y,
      cz = cam.position.z;
    let any = 0;
    // днём хвост от фонаря чуть виден, иначе он похож на красный лазер, воткнутый в дорогу
    const dk = 0.42 + 0.58 * Math.min(1, this.U.night.value * 1.3);
    for (let r = 0; r < this.NT; r++) {
      const c = cars[r],
        H = c?._tl,
        me = c === P,
        nn = H ? (me ? Math.min(H.length, 9) : H.length) : 0;
      if (nn < 3 || (me && inn) || Math.hypot(c.x - cx, c.z - cz) > 240) continue;
      const nm = c.nosOn ? (c.nosM == 2 ? 2 : 1) : 0,
        C = nm == 2 ? CN2 : nm ? CN1 : CT;
      for (let s = 0; s < 2; s++, any++)
        for (let i = 0; i < this.K; i++) {
          const o = (any * this.K + i) * 6;
          if (i >= nn) {
            const e = H[nn - 1][s];
            for (let j = 0; j < 6; j++) {
              this.tp[o + j] = e[j % 3];
              this.tc[o + j] = 0;
            }
            continue;
          }
          const p = H[i][s],
            q = H[Math.min(nn - 1, i + 1)][s],
            z = H[Math.max(0, i - 1)][s];
          let dx = z[0] - q[0],
            dz = z[2] - q[2];
          const vx = p[0] - cx,
            vy = p[1] - cy,
            vz = p[2] - cz,
            D = Math.hypot(vx, vy, vz) || 1;
          let ax = -dz * vy,
            ay = dz * vx - dx * vz,
            az = dx * vy;
          const l = Math.hypot(ax, ay, az) || 1;
          const w = ((me ? 0.016 : 0.03) + 0.018 * (nm > 0) + D * 0.0009) / l,
            u = i / (nn - 1),
            fd =
              (1 - u) *
              (1 - u) *
              Math.min(1, Math.max(0, me ? (D - 2.2) / 3 : (D - 5) / 10)) *
              Math.min(1, (Math.abs(c.speed) - 14) / 22) *
              (me ? (nm ? 0.36 : 0.2 * dk) * Math.min(1, u * 2.6) : 1.05 * (nm ? 1 : dk)) * // свой хвост у бампера гаснет: иначе красные полосы ложатся прямо на кузов
              (nm ? 1.7 : c.brk > 0.1 ? 1.5 : 1);
          ax *= w;
          ay *= w;
          az *= w;
          this.tp[o] = p[0] + ax;
          this.tp[o + 1] = p[1] + ay;
          this.tp[o + 2] = p[2] + az;
          this.tp[o + 3] = p[0] - ax;
          this.tp[o + 4] = p[1] - ay;
          this.tp[o + 5] = p[2] - az;
          for (let j = 0; j < 6; j++) this.tc[o + j] = C[j % 3] * fd;
        }
    }
    this.tr.visible = !!any;
    if (any) {
      const g = this.tr.geometry;
      g.setDrawRange(0, any * (this.K - 1) * 6);
      for (const a of [g.attributes.position, g.attributes.color]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, any * this.K * 6);
        a.needsUpdate = true;
      }
    }
  }
}
