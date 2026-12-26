// Портреты машин заезда: настоящая машина в своей краске, снятая сбоку на прозрачном фоне. Нужны ленте и окнам «Ты сбил» и
// «Тебя сбил»: слева целая машина того, кто сбил, справа перевёрнутая машина того, кого сбили.
// Снимаются на решётке, пока идёт отсчёт, по одной за несколько кадров
import * as T from 'three';
const W = 288,
  H = 126;

export class Faces {
  // g: r, scene, U, cam, exp(), view(c), key(c)
  constructor(g) {
    this.g = g;
    this.q = [];
    this.done = new Map();
    this.n = 0;
    this.cam = new T.PerspectiveCamera(12, W / H, 0.5, 40);
  }
  build() {
    this.a = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 });
    this.b = new T.WebGLRenderTarget(W, H, { depthBuffer: false });
    // сжатие яркости как в игре и переворот: холст считает строки сверху
    this.m = new T.ShaderMaterial({
      vertexShader: 'varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        'varying vec2 v;uniform sampler2D t;uniform float e;void main(){vec4 c=texture2D(t,v);float a=clamp(c.a,0.,1.);vec3 q=c.rgb/max(a,.02)*e;float m=max(q.r,max(q.g,q.b));q*=1./(1.+m*.55);q=pow(clamp(q*1.35,0.,1.),vec3(1./2.2));gl_FragColor=vec4(q,a);}',
      uniforms: { t: { value: this.a.texture }, e: { value: 1 } },
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
    });
    this.s = new T.Scene();
    const p = new T.Mesh(new T.PlaneGeometry(2, 2), this.m);
    p.frustumCulled = false;
    this.s.add(p);
    this.o = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  // собрать программу снимка заранее (под экраном загрузки)
  warm(BR) {
    if (!this.a) this.build();
    BR.add(this.s, this.o, null, this.b);
  }
  ask(L) {
    this.q = L.filter(c => !this.done.has(this.g.key(c)));
  }
  // картинка машины c на новом холсте, или null, если ещё не снята
  pic(c) {
    const I = this.done.get(this.g.key(c));
    if (!I) return null;
    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    e.getContext('2d').drawImage(I, 0, 0);
    return e;
  }
  step() {
    if (!this.q.length || ++this.n % 4) return;
    const c = this.q.shift(),
      v = !c.wr && !c.out && this.g.view(c);
    if (!v) return;
    try {
      this.take(c, v);
    } catch (e) {
      console.warn('портрет машины: ' + e.message);
      this.q.length = 0;
    }
  }
  take(c, v) {
    if (!this.a) this.build();
    const { r, scene, U, cam: main, exp } = this.g,
      cam = this.cam,
      key = this.g.key(c),
      hid = [],
      was = v.root.visible,
      an = c.yaw - 1.2, // справа и чуть спереди: на снимке машина смотрит вправо
      R = 11,
      [f, b] = v.g.L,
      w = (f - b) * 0.94 + 0.95,
      m = (f + b) / 2,
      p = v.root.position,
      x = p.x + Math.sin(c.yaw) * m,
      z = p.z + Math.cos(c.yaw) * m;
    for (const o of scene.children)
      if (o !== v.root && !o.isLight && o.visible) {
        o.visible = false;
        hid.push(o);
      }
    v.root.visible = true;
    v.root.updateMatrixWorld(true);
    cam.fov = (2 * Math.atan(w / (W / H) / 2 / R) * 180) / Math.PI;
    cam.updateProjectionMatrix();
    cam.position.set(x + Math.sin(an) * R, p.y + 1.7, z + Math.cos(an) * R);
    cam.lookAt(x, p.y + 0.66, z);
    cam.layers.mask = main.layers.mask;
    cam.updateMatrixWorld();
    const k = r.getClearAlpha(),
      cc = r.getClearColor(new T.Color()),
      eye = U.cam.value.clone();
    U.cam.value.copy(cam.position);
    r.shadowMap.needsUpdate = false;
    r.setRenderTarget(this.a);
    r.setClearColor(0, 0);
    r.clear();
    r.render(scene, cam);
    r.setClearColor(cc, k);
    for (const o of hid) o.visible = true;
    v.root.visible = was;
    U.cam.value.copy(eye);
    this.m.uniforms.e.value = exp();
    r.setRenderTarget(this.b);
    r.render(this.s, this.o);
    r.setRenderTarget(null);
    const buf = new Uint8Array(W * H * 4);
    r.readRenderTargetPixelsAsync(this.b, 0, 0, W, H, buf)
      .then(() => {
        const e = document.createElement('canvas');
        e.width = W;
        e.height = H;
        e.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), W, H), 0, 0);
        if (this.done.size > 24) this.done.delete(this.done.keys().next().value);
        this.done.set(key, e);
      })
      .catch(() => {});
  }
}
