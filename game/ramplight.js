// Свечение трамплинов: горящие кромки, стрелки бегут вверх по настилу, свет стоит над бортами и лежит на дороге вокруг.
// Цвет говорит, что будет: оранжевый прыжок, синий бочка, фиолетовый сальто. Весь свет карты это две сетки
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { frame, groundY, rampH } from './sim.js';
import { U } from './gfx.js';

const COL = [
    [1, 0.4, 0.03],
    [0.05, 0.42, 1],
    [0.6, 0.1, 1],
  ],
  K = 10, // отрезков вдоль трамплина
  OUT = 2.2, // на сколько метров свет ложится на дорогу вокруг
  UP = 1.7; // высота света над бортом

export class RampLight {
  constructor(scene, trk) {
    if (!trk.ramps?.length) return;
    const bars = [],
      P = [],
      C = [],
      Q = [],
      I = [],
      f = {};
    for (const r of trk.ramps) {
      const c = COL[r.t] || COL[0],
        pt = (u, d, dy, deck) => {
          frame(trk, r.s + u * r.L, f);
          return new T.Vector3(f.x + f.tz * d, groundY(f, d) + (deck ? rampH(r, Math.min(1, Math.max(0, u)), d) : 0) + dy, f.z - f.tx * d);
        },
        bar = (a, b, w) => {
          const g = new T.BoxGeometry(w, w * 0.7, a.distanceTo(b) + w * 0.5).toNonIndexed();
          g.deleteAttribute('uv');
          g.deleteAttribute('normal');
          g.lookAt(b.clone().sub(a).normalize());
          g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
          const n = g.attributes.position.count,
            q = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) q.set(c, i * 3);
          g.setAttribute('color', new T.BufferAttribute(q, 3));
          bars.push(g);
        },
        // лист из точек: fn(i, j) даёт место и три числа шейдеру (вбок, вдоль, вид)
        sheet = (nx, ny, fn) => {
          const o = P.length / 3;
          for (let j = 0; j <= ny; j++)
            for (let i = 0; i <= nx; i++) {
              const [p, x, y, k] = fn(i / nx, j / ny);
              P.push(p.x, p.y, p.z);
              C.push(...c);
              Q.push(x, y, k);
            }
          for (let j = 0; j < ny; j++)
            for (let i = 0; i < nx; i++) {
              const a = o + j * (nx + 1) + i;
              I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
            }
        };
      for (const k of [-1, 1]) for (let q = 0; q < K; q++) bar(pt(q / K, r.d + k * (r.w + 0.04), 0.06, 1), pt((q + 1) / K, r.d + k * (r.w + 0.04), 0.06, 1), 0.1);
      bar(pt(1, r.d - r.w, 0.05, 1), pt(1, r.d + r.w, 0.05, 1), 0.13);
      // настил
      sheet(4, K, (x, y) => [pt(y, r.d + (x * 2 - 1) * r.w, 0.07, 1), (x * 2 - 1) * r.w, y * r.L, 0]);
      // дорога вокруг: x и y это метры за край трамплина
      const W = r.w + OUT,
        A = OUT / r.L;
      sheet(8, K + 4, (x, y) => {
        const d = (x * 2 - 1) * W,
          u = -A + y * (1 + 2 * A);
        return [pt(u, r.d + d, 0.045, 0), Math.max(0, Math.abs(d) - r.w) / OUT, Math.max(0, -u, u - 1) / A, 1];
      });
      // свет над бортами и над краем, с которого взлетаешь
      for (const k of [-1, 1]) sheet(1, K, (x, y) => [pt(y, r.d + k * (r.w + 0.04), 0.06 + x * UP * (0.35 + 0.65 * y), 1), x, y, 2]);
      sheet(4, 1, (x, y) => [pt(1, r.d + (x * 2 - 1) * r.w, 0.06 + y * UP * 0.5, 1), y, 1, 2]);
    }
    const b = new T.Mesh(mergeGeometries(bars), new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color().setRGB(5.2, 5.2, 5.2) })),
      g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('aC', new T.Float32BufferAttribute(C, 3));
    g.setAttribute('aQ', new T.Float32BufferAttribute(Q, 3));
    g.setIndex(I);
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: 2,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        uniforms: { t: U.time, uN: U.night },
        vertexShader: `attribute vec3 aC,aQ;varying vec3 c,q;varying float D;
void main(){c=aC;q=aQ;vec4 p=modelViewMatrix*vec4(position,1.);D=length(p.xyz);gl_Position=projectionMatrix*p;}`,
        fragmentShader: `uniform float t,uN;varying vec3 c,q;varying float D;
void main(){float a=0.,w=0.;
 if(q.z<.5){float f=q.y-abs(q.x)*.75,s=fract(f/2.2-t*1.5),e=max(fwidth(f/2.2),.002);a=smoothstep(.0,.04+e,s)*(1.-smoothstep(.36,.42+e,s))*(.35+.65*q.y/9.5);w=a*.35;a=.10+a*1.5;}
 else if(q.z<1.5){float r=clamp(1.-length(q.xy),0.,1.);a=r*r*.55;}
 else {float r=1.-q.x;a=r*r*.55*(.45+.55*q.y)*(.86+.14*sin(t*5.-q.y*6.));}
 a*=mix(1.7,1.,uN)*exp(-D*.0035);gl_FragColor=vec4((c+w)*a,1.);}`,
      }),
    );
    for (const o of [b, m]) {
      o.layers.set(2);
      o.matrixAutoUpdate = false;
      o.castShadow = o.receiveShadow = false;
      scene.add(o);
    }
    m.renderOrder = 5;
    this.b = b;
    this.m = m;
  }
}
