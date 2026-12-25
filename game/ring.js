// Огненное кольцо в главном окне: машина стоит, вылетев сквозь него, как на обложке. Сцены его ведёт scene.js.
// Огонь считается формулой, картинок нет: плоское кольцо и пояс поперёк него, чтобы с любого боку был объём.
// Отражение на мокром асфальте тоже считается: из точки дороги луч отражается вверх и попадает в плоскость кольца.
import * as T from 'three';

const R0 = 2.35, // радиус
  CY = 1.12, // высота середины над дорогой
  SEG = 160;
const FIRE = /* glsl */ `
uniform float t, k, fl;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.), f.x), f.y); }
float fbm(vec2 p) { return vn(p) * .55 + vn(p * 2.1 + 7.) * .29 + vn(p * 4.3 + 19.) * .16; }
// a: длина вдоль кольца в метрах, q: сколько метров наружу от жилы, up: 1 на верхушке, 0 внизу
float flame(float a, float q, float up) {
  float s = a * .8 - t * 1.25,
    w = fbm(vec2(s, q * .8 - t * 1.5)) - .5,
    n = fbm(vec2(a * 1.55 - t * .9 + w * 1.1, q * 1.15 - t * 2.6)),
    L = mix(.5, 1.45, up) * (.16 + 1.9 * n * n) * (1. + fl * .7),
    x = q + w * .34,
    b = x > 0. ? x / L : -x / (.07 + .15 * n);
  return exp(-b * b * 2.) * (.36 + 1.15 * n) + .5 * exp(-x * x * 300.);
}
// жар от 0 до 1 и выше: малиновый край, красный, оранжевый, жёлтый, белая жила
vec3 heat(float h) {
  vec3 c = mix(vec3(.55, .02, .22), vec3(1., .10, .035), smoothstep(.05, .34, h));
  c = mix(c, vec3(1., .36, .05), smoothstep(.3, .62, h));
  c = mix(c, vec3(1., .72, .26), smoothstep(.6, .98, h));
  c = mix(c, vec3(1., .95, .8), smoothstep(.98, 1.45, h));
  return c * h * h;
}`;

export class Ring {
  constructor(scene) {
    this.u = { t: { value: 0 }, k: { value: 0 }, fl: { value: 0 }, cam: { value: new T.Vector3() } };
    this.root = new T.Group();
    this.on = false;
    this.fl = 0;
    const mat = (vs, fs, o = {}) =>
      new T.ShaderMaterial({ uniforms: this.u, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, toneMapped: false, ...o });
    // плоскость кольца
    const VS = `attribute vec3 w; varying vec3 vw; void main() { vw = w; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      strip = (J, put) => {
        const p = [],
          w = [],
          ix = [];
        for (let i = 0; i <= SEG; i++)
          for (let j = 0; j < J; j++) {
            const a = (i / SEG - 0.25) * Math.PI * 2; // стык внизу, под дорогой: шум там не сходится
            put(a, j / (J - 1), p, w);
            if (i < SEG && j < J - 1) {
              const n = i * J + j;
              ix.push(n, n + 1, n + J, n + 1, n + J + 1, n + J);
            }
          }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
        g.setAttribute('w', new T.Float32BufferAttribute(w, 3));
        g.setIndex(ix);
        return g;
      },
      flat = strip(4, (a, v, p, w) => {
        const q = -0.75 + v * 3.6,
          r = R0 + q;
        p.push(Math.cos(a) * r, CY + Math.sin(a) * r, 0);
        w.push(a * R0, q, 0.5 + 0.5 * Math.sin(a));
      }),
      band = strip(3, (a, v, p, w) => {
        const z = (v - 0.5) * 1.3;
        p.push(Math.cos(a) * R0, CY + Math.sin(a) * R0, z);
        w.push(a * R0, z, 0.5 + 0.5 * Math.sin(a));
      });
    this.a = new T.Mesh(flat, mat(VS, `varying vec3 vw; ${FIRE}
      void main() {
        // кольцо загорается от земли вверх с двух сторон
        float g = smoothstep(vw.z - .12, vw.z + .02, k * 1.15),
          h = flame(vw.x, vw.y, vw.z) * g;
        h *= smoothstep(-.75, -.45, vw.y) * smoothstep(2.85, 1.9, vw.y);
        gl_FragColor = vec4(heat(h) * (.85 + fl * .6), 1.);
      }`));
    this.b = new T.Mesh(band, mat(VS, `varying vec3 vw; ${FIRE}
      void main() {
        float g = smoothstep(vw.z - .12, vw.z + .02, k * 1.15),
          h = flame(vw.x + 3., abs(vw.y) * 1.5, .3) * g * smoothstep(.65, .3, abs(vw.y));
        gl_FragColor = vec4(heat(h * .7) * (.4 + fl * .3), 1.);
      }`));
    // отсвет и отражение на дороге
    const fg = new T.PlaneGeometry(26, 26).rotateX(-Math.PI / 2);
    this.c = new T.Mesh(
      fg,
      mat(
        `uniform vec3 cam; varying vec3 vp, vc; void main() { vp = position; vc = cam; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        `varying vec3 vp, vc; ${FIRE}
      void main() {
        vec3 d = normalize(vp - vc); d.y = -d.y;
        float fz = -vp.z / (abs(d.z) < 1e-4 ? 1e-4 : d.z), e = 0.;
        if (fz > 0.) {
          vec3 h = vp + d * fz;
          vec2 o = vec2(h.x, h.y - ${CY.toFixed(2)});
          float r = length(o), q = r - ${R0.toFixed(2)}, up = .5 + .5 * o.y / max(r, .01);
          // чем дальше отражённое, тем оно размытее и длиннее; брусчатка дробит его
          float bl = .32 + fz * .05, rough = .75 + .5 * vn(vp.xz * 5.5);
          e = exp(-q * q / (bl * bl * (q > 0. ? 3.2 : 1.))) * (.6 + .5 * vn(vec2(atan(o.x, o.y) * 5. - t * 1.4, t * 2.)));
          e *= rough * smoothstep(up - .12, up + .02, k * 1.15) * step(0., h.y) * exp(-fz * .045);
        }
        float s = length(vp.xz * vec2(.62, 1.)), fr = pow(1. - clamp(d.y, 0., 1.), 2.),
          pool = exp(-s * s * .085) * (.8 + .2 * vn(vec2(t * 5., 3.)));
        vec3 c = vec3(1., .27, .05) * e * (.12 + .5 * fr) + vec3(1., .2, .04) * pool * .075;
        c *= k * (1. + fl) * smoothstep(13., 8., length(vp.xz));
        gl_FragColor = vec4(c, 1.);
      }`,
        { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: T.FrontSide },
      ),
    );
    this.c.position.y = 0.03;
    // искры: летят от кольца наружу и вверх
    const N = 170,
      pp = new Float32Array(N * 3),
      q = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) q.set([Math.random() * 6.283, Math.random(), 0.5 + Math.random(), Math.random()], i * 4);
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.BufferAttribute(pp, 3));
    sg.setAttribute('q', new T.BufferAttribute(q, 4));
    this.d = new T.Points(
      sg,
      mat(
        `uniform float t, k, fl; attribute vec4 q; varying float l;
        void main() {
          float u = fract(t * .42 * q.z + q.y), a = q.x + t * .1, r = ${R0.toFixed(2)} + u * (1.1 + q.w * 1.6) * (1. + fl);
          vec3 p = vec3(cos(a) * r, ${CY.toFixed(2)} + sin(a) * r + u * u * 1.5, (q.w - .5) * 1.4 * u);
          p.xz += .22 * vec2(sin(t * 3. + q.x * 9.), cos(t * 2.6 + q.w * 20.)) * u;
          l = (1. - u) * smoothstep(0., .06, u) * step(q.w, .35 + k) * k;
          vec4 v = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * v;
          gl_PointSize = clamp((14. + 20. * q.y) * (1. - u * .6) / -v.z * 2.2, 1.5, 9.);
        }`,
        `varying float l; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(vec3(1., .26, .04), vec3(1., .82, .45), l) * l * 3.4 * smoothstep(1., .25, d), 1.); }`,
      ),
    );
    [this.c, this.b, this.a, this.d].forEach((m, i) => {
      m.frustumCulled = false;
      m.renderOrder = 9 + i;
      this.root.add(m);
    });
    // дорога и искры только в кадре, само пламя видит и отражение на кузове
    this.c.layers.set(2);
    this.d.layers.set(2);
    scene.add(this.root);
  }
  // вспышка: сменили машину, навели на «На старт»
  flare(v = 0.7) {
    this.fl = Math.max(this.fl, v);
  }
  // show: гореть ли; P машина; hold: машина уезжает, кольцо остаётся на месте
  tick(dt, show, P, y, cam, hold, len = 4.4) {
    const u = this.u;
    u.t.value = (u.t.value + dt) % 600;
    u.k.value += ((show ? 1 : 0) - u.k.value) * (1 - Math.exp(-dt * (show ? 2.6 : 9)));
    if (!show && u.k.value < 0.01) u.k.value = 0;
    this.fl *= Math.exp(-dt * 2.4);
    u.fl.value = this.fl;
    const v = u.k.value > 0.003;
    if (v !== this.root.visible) this.root.visible = v;
    if (!v) return;
    if (!hold) {
      const b = 0.75 + (len - 4.4) * 0.3;
      this.root.position.set(P.x - Math.sin(P.yaw) * b, y, P.z - Math.cos(P.yaw) * b);
      this.root.rotation.y = P.yaw;
    }
    this.root.updateMatrixWorld();
    this.root.worldToLocal(u.cam.value.copy(cam.position));
  }
}
