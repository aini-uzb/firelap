// Фото для карточек мастерской: настоящая машина игрока с этой деталью, снятая тем же светом, но без города.
// За кадр делается не больше одного снимка, поэтому меню не дёргается. Готовые снимки запоминаются
import * as T from 'three';
import { dress } from './kit.js';
import { CarView } from './car.js';
const W = 320,
  H = 180,
  KEEP = 160;

// диски меняются на той же машине, без сборки её заново
export function setRim(v, gl, name) {
  if (v.X) {
    // новая машина: свои диски лежат в её файле, чужие встают вместе с общей шиной
    v.rims(name);
    v.rimN = name || null;
    return true;
  }
  const want = name || v.cfg?.sp,
    src = [];
  gl.scene.traverse(o => {
    const m = o.isMesh && /^L0_(sp[A-Z])_(\w+)$/.exec(o.name);
    if (m && m[1] == want) src.push([o, m[2]]);
  });
  if (!src.length || !v.wheels?.length) return false;
  for (const w of v.wheels) rimOn(v, w, src);
  v.rimN = name || null;
  return true;
}
const isSp = q => /^L0_sp[A-Z]_/.test(q.userData.k || '');
function rimOn(v, w, src) {
  const old = w.sp.children.filter(isSp),
    mat = c => old.find(q => q.userData.k.endsWith('_' + c))?.material || w.sp.children.find(q => (q.userData.k || '').endsWith('_' + c))?.material || (v.mats?.get(c) ?? v.rim),
    L = src.map(([o, c]) => {
      const q = new T.Mesh(o.geometry, mat(c));
      q.position.copy(o.position);
      q.quaternion.copy(o.quaternion);
      q.scale.copy(o.scale);
      q.userData.k = o.name;
      q.castShadow = !/rimlip|nut/.test(c);
      q.receiveShadow = true;
      q.layers.set(1);
      return q;
    });
  w.sp.remove(...old);
  w.sp.add(...L);
  const sk = w.sk;
  w.sk = L.filter(q => !/_nut$/.test(q.userData.k));
  // обратно, как было
  return () => {
    w.sp.remove(...L);
    w.sp.add(...old);
    w.sk = sk;
  };
}

export class Shots {
  constructor(g) {
    this.g = g;
    this.q = [];
    this.done = new Map();
    this.n = 0;
    this.cam = new T.PerspectiveCamera(30, W / H, 0.1, 60);
    this.cam.setViewOffset(W, H, 0, H * 0.09, W, H); // предмет выше середины: внизу карточки подпись
    this.a = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 });
    this.b = new T.WebGLRenderTarget(W, H, { depthBuffer: false });
    // сжатие яркости, как в игре, и сразу переворот кадра: холст считает строки сверху
    this.m = new T.ShaderMaterial({
      vertexShader: 'varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        'varying vec2 v;uniform sampler2D t;uniform float e;void main(){vec4 c=texture2D(t,v);float a=clamp(c.a,0.,1.);vec3 q=c.rgb/max(a,.02)*e;float m=max(q.r,max(q.g,q.b));q*=1./(1.+m*.62);q=pow(clamp(q*1.18,0.,1.),vec3(1./2.2));q=mix(q,q*q*(3.-2.*q),.35);gl_FragColor=vec4(q,a);}',
      uniforms: { t: { value: this.a.texture }, e: { value: 1 } },
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
    });
    this.s = new T.Scene();
    this.s.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.m));
    this.s.children[0].frustumCulled = false;
    this.o = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  clear() {
    this.q.length = 0;
  }
  // холст можно ставить на карточку сразу, картинка появится позже
  ask(key, view, on) {
    const h = this.done.get(key),
      c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    if (h) {
      this.show(c, h);
    } else this.q.push({ key, view, on, c });
    return c;
  }
  show(c, I) {
    const x = c.getContext('2d'),
      d = x.createLinearGradient(0, H * 0.42, 0, H);
    d.addColorStop(0, 'rgba(13,17,19,0)');
    d.addColorStop(1, 'rgba(13,17,19,.92)');
    x.putImageData(I, 0, 0);
    x.fillStyle = d; // под подписью темнее
    x.fillRect(0, 0, W, H);
    c.className = 'y';
  }
  step() {
    if (!this.q.length || ++this.n % 3) return;
    const j = this.q.shift();
    if (!j.c.isConnected && this.q.length) return this.step((this.n = 2));
    try {
      this.take(j);
    } catch (e) {
      console.warn('снимок детали: ' + e.message);
      this.q.length = 0;
    }
  }
  // ракурс: угол, даль, высота, вдоль машины, куда смотрим, вбок от середины
  take({ key, view: [an, R, h, tz, ty, tx = 0], on, c }) {
    const { r, scene, U, post } = this.g,
      v = this.g.pv,
      P = this.g.P,
      G = v.g,
      cam = this.cam,
      hid = [],
      back = on(v);
    for (const o of scene.children)
      if (o !== v.root && !o.isLight && o.visible) {
        o.visible = false;
        hid.push(o);
      }
    v.root.updateMatrixWorld(true);
    const p = v.root.position,
      z = tz > 0 ? tz * (G.L[0] / 2.4) : tz * (G.L[1] / -2.4),
      x = p.x + Math.sin(P.yaw) * z + Math.cos(P.yaw) * tx,
      q = p.z + Math.cos(P.yaw) * z - Math.sin(P.yaw) * tx,
      a = P.yaw + an,
      k = r.getClearAlpha(),
      cc = r.getClearColor(new T.Color());
    cam.position.set(x + Math.sin(a) * R, p.y + h, q + Math.cos(a) * R);
    cam.lookAt(x, p.y + ty, q);
    cam.layers.mask = this.g.cam.layers.mask;
    cam.updateMatrixWorld();
    U.cam.value.copy(cam.position);
    r.shadowMap.needsUpdate = false;
    r.setRenderTarget(this.a);
    r.setClearColor(0, 0);
    r.clear();
    r.render(scene, cam);
    r.setClearColor(cc, k);
    for (const o of hid) o.visible = true;
    back?.();
    v.root.updateMatrixWorld(true);
    this.m.uniforms.e.value = post.fin.uniforms.exp0.value * 1.05;
    r.setRenderTarget(this.b);
    r.render(this.s, this.o);
    r.setRenderTarget(null);
    const buf = new Uint8Array(W * H * 4);
    r.readRenderTargetPixelsAsync(this.b, 0, 0, W, H, buf)
      .then(() => {
        const I = new ImageData(new Uint8ClampedArray(buf.buffer), W, H);
        if (this.done.size > KEEP) this.done.delete(this.done.keys().next().value);
        this.done.set(key, I);
        this.show(c, I);
      })
      .catch(() => {});
  }
  // примерить на один снимок: каждая функция возвращает, как вернуть обратно
  part(s) {
    return v => {
      dress(v, s, CarView.M);
      return () => dress(v, v.worn || s, CarView.M);
    };
  }
  livery(k, c, s, own) {
    return v => {
      const a = v.lv.value.x,
        b = v.lc.value.getHex(),
        q = v.lvS,
        n = v.X?.tex && v.g.pat && !v.p1.map;
      v.livery(k, c, s);
      v.bare(own);
      return () => (v.livery(a, b, q), v.bare(n));
    };
  }
  rim(name) {
    if (this.g.pv.X)
      return v => {
        // то же для новой машины: колесо переодевается на один снимок
        const w = v.wheels[0],
          own = v.ownW,
          hid = [v.body, ...v.wheels.slice(1).map(q => q.g)].filter(o => o.visible),
          st = w.s.rotation.y,
          was = [[...w.sp.children], [...w.sp.parent.children].filter(o => o !== w.sp && o !== w.b), w.sk, w.b.position.x, w.b.scale.clone()];
        v.dressWheel(w, 0, name == 'own' ? null : name);
        for (const o of hid) o.visible = false;
        w.s.rotation.y = 0;
        return () => {
          w.sp.clear();
          for (const o of w.sp.parent.children.filter(o => o !== w.sp && o !== w.b)) w.sp.parent.remove(o);
          w.sp.add(...was[0]);
          if (was[1].length) w.sp.parent.add(...was[1]);
          w.sk = was[2];
          w.b.position.x = was[3];
          w.b.scale.copy(was[4]);
          v.ownW = own;
          w.s.rotation.y = st;
          for (const o of hid) o.visible = true;
        };
      };
    const src = [];
    this.g.gl.scene.traverse(o => {
      const m = o.isMesh && /^L0_(sp[A-Z])_(\w+)$/.exec(o.name);
      if (m && m[1] == name) src.push([o, m[2]]);
    });
    return v => {
      // одно колесо без машины
      const w = v.wheels[0],
        hid = [v.body, ...v.wheels.slice(1).map(q => q.g)].filter(o => o.visible),
        st = w.s.rotation.y,
        un = src.length ? rimOn(v, w, src) : null;
      for (const o of hid) o.visible = false;
      w.s.rotation.y = 0;
      return () => {
        un?.();
        w.s.rotation.y = st;
        for (const o of hid) o.visible = true;
      };
    };
  }
}
