// Свет фар и фонарей. Горит сама поверхность лампы: сетки с материалом brake (сзади) и head (спереди), а рисунок внутри них
// задаётся данными каждой машины. Как назначать: docs/cars-howto.md, раздел «Лампы». Снимки: check/lamps.js
import * as T from 'three';
import { L1 } from './lamps1.js';
import { L2 } from './lamps2.js';
import { L3 } from './lamps3.js';
import { L4 } from './lamps4.js';
export const LAMP = { ...L1, ...L2, ...L3, ...L4 };
const N = 32; // фигур на машину, спереди и сзади вместе
// вид огня: что загорается и когда
const FN = { t: 1, s: 2, r: 3, a: 4, l: 5, d: 6, c: 7 };
// фигура из данных → два вектора шейдера: [x1 y1 x2 y2] и [полуширина, радиус кольца или -1 у прямоугольника, вид огня, яркость]
function pack(q) {
  const [k, ...v] = q,
    f = FN[k[1]] || 1,
    g = n => v[n] ?? 1;
  if (k[0] == 'o') return [[v[0], v[1], v[0], v[1], v[2], 0, f, g(3)]];
  if (k[0] == 'r') return [[v[0], v[1], v[0], v[1], v[3], v[2], f, g(4)]];
  if (k[0] == 'b') return [[v[0], v[1], v[2], v[3], v[4] ?? 0.006, -1, f, g(5)]];
  if (k[0] == 'l') return [[v[0], v[1], v[2], v[3], v[4], 0, f, g(5)]];
  const o = []; // p: ломаная, сначала полуширина, дальше точки
  for (let i = 1; i + 3 < v.length; i += 2) o.push([v[i], v[i + 1], v[i + 2], v[i + 3], v[0], 0, f, 1]);
  return o;
}
const cache = new Map();
function lampOf(id) {
  let e = cache.get(id);
  if (e) return e;
  const d = LAMP[id] || {},
    A = Array.from({ length: N * 2 }, () => new T.Vector4()),
    R = (d.r || []).flatMap(pack),
    F = (d.f || []).flatMap(pack);
  if (R.length + F.length > N) console.warn('лампы ' + id + ': фигур больше ' + N);
  [...R, ...F].slice(0, N).forEach((s, i) => {
    A[i * 2].set(s[0], s[1], s[2], s[3]);
    A[i * 2 + 1].set(s[4], s[5], s[6], s[7]);
  });
  e = { d, A, R, F, n: new T.Vector4(R.length, Math.min(N, R.length + F.length), 0, 0) };
  cache.set(id, e);
  return e;
}
// числа одной машины: фонари, фары и дальняя сетка смотрят в один набор
// W цвет света фар: его меняет мастерская («Свет фар»)
export function lampU(id, G, W) {
  const e = lampOf(id),
    warm = e.d.warm ? 1 : 0; // лампа накаливания у старых машин, иначе холодный диод
  return {
    lpA: { value: e.A },
    lpN: { value: e.n },
    lpM: { value: new T.Vector4(1, 0, 0, 1) }, // габарит, тормоз, задний ход, фары
    lpK: { value: new T.Vector4(warm, (G.H || 1.2) * 0.76, 0, 0) },
    lpW: { value: W },
  };
}
export const lampData = lampOf;
// пятна света для ореола. t — треугольники лампы в местах кузова (x y z подряд). Кладём лампу на сетку 2,5 см, делим на куски и подгоняем
// прямоугольники под очертания: так ореол повторяет фонарь, а не висит шаром
export function lampGlow(id, r, t, G) {
  const e = lampOf(id),
    S = 0.025,
    M = new Map(),
    put = (x, y, z, w) => {
      const k = Math.floor(x / S) + ',' + Math.floor(y / S),
        c = M.get(k);
      if (!c) M.set(k, [w, z]);
      else (c[0] += w), (c[1] = r ? Math.min(c[1], z) : Math.max(c[1], z));
    };
  let zz = r ? 9 : -9;
  for (let i = 0; i + 8 < t.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.slice(i, i + 9),
      s = Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2, // площадь, видимая сзади или спереди: боковые огни почти не дают
      my = (ay + by + cy) / 3,
      mz = (az + bz + cz) / 3;
    if ((r ? mz > 0 : mz < 0) || Math.max(ax, bx, cx) < 0 || s < 1e-7 || my < G.H * 0.33) continue; // низ бампера: отражатели и противотуманки ореола не дают
    if (r && my > G.H * 0.76 && Math.abs(ax) < 0.4) continue; // верхний стоп
    zz = r ? Math.min(zz, mz) : Math.max(zz, mz);
    const n = Math.min(12, 1 + Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(cx - ax), Math.abs(cx - bx), Math.abs(by - ay), Math.abs(cy - ay)) / S));
    for (let u = 0; u < n; u++)
      for (let v = 0; v < n - u; v++) {
        const U = (u + 0.33) / n,
          V = (v + 0.33) / n,
          x = ax + (bx - ax) * U + (cx - ax) * V;
        if (x >= 0) put(x, ay + (by - ay) * U + (cy - ay) * V, az + (bz - az) * U + (cz - az) * V, (2 * s) / n / n);
      }
  }
  const L = (r ? e.R : e.F).filter(s => (r ? s[6] == 1 : s[6] == 5 || s[6] == 6));
  if (L.length) {
    // рисунок задан: светится он, а не всё стекло
    const old = [...M.values()].map(c => c[1]).sort((x, y) => x - y);
    M.clear();
    const z = old.length ? old[Math.floor(old.length * (r ? 0.3 : 0.7))] : r ? G.L[1] + 0.05 : G.L[0] - 0.05;
    for (const s of L) {
      const h = s[5] < 0,
        w = h ? s[2] : s[4] + s[5],
        x0 = h ? s[0] - w : Math.min(s[0], s[2]) - w,
        x1 = h ? s[0] + w : Math.max(s[0], s[2]) + w,
        w2 = h ? s[3] : w,
        y0 = h ? s[1] - w2 : Math.min(s[1], s[3]) - w2,
        y1 = h ? s[1] + w2 : Math.max(s[1], s[3]) + w2;
      for (let x = x0 + 0.005; x < x1; x += 0.01)
        for (let y = y0 + 0.005; y < y1; y += 0.01) {
          let d;
          if (h) d = -1;
          else {
            const ex = s[2] - s[0],
              ey = s[3] - s[1],
              q = Math.max(0, Math.min(1, ((x - s[0]) * ex + (y - s[1]) * ey) / Math.max(ex * ex + ey * ey, 1e-8))),
              l = Math.hypot(x - s[0] - ex * q, y - s[1] - ey * q);
            d = (s[5] > 0 ? Math.abs(l - s[5]) : l) - s[4];
          }
          if (d < 0 && x >= 0) put(x, y, z, 1e-4);
        }
    }
  }
  // куски: соседние клетки вместе
  const P = [...M].map(([k, c]) => [...k.split(',').map(Number), ...c]).filter(c => c[2] > S * S * 0.12),
    at = new Map(P.map((c, i) => [c[0] + ',' + c[1], i])),
    seen = new Set(),
    out = [],
    fit = (Q, n) => {
      const x0 = Math.min(...Q.map(c => c[0])),
        x1 = Math.max(...Q.map(c => c[0])) + 1,
        y0 = Math.min(...Q.map(c => c[1])),
        y1 = Math.max(...Q.map(c => c[1])) + 1;
      if (n > 0 && Q.length > 7 && Math.max(x1 - x0, y1 - y0) * S > 0.21 && Q.length < (x1 - x0) * (y1 - y0) * 0.62) {
        const h = x1 - x0 > (y1 - y0) * 0.8 ? 0 : 1, // прямоугольник полупустой: режем поперёк длинной стороны
          m = h ? (y0 + y1) / 2 : (x0 + x1) / 2,
          A = Q.filter(c => c[h] + 0.5 < m),
          B = Q.filter(c => c[h] + 0.5 >= m);
        if (A.length && B.length) return fit(A, n - 1), void fit(B, n - 1);
      }
      const z = Q.map(c => c[3]).sort((x, y) => x - y)[Math.floor(Q.length * (r ? 0.25 : 0.75))],
        c = x0 < 3; // от самой середины: одна полоса на обе стороны
      out.push([c ? 0 : ((x0 + x1) / 2) * S, ((y0 + y1) / 2) * S, z, (c ? x1 : (x1 - x0) / 2) * S, ((y1 - y0) / 2) * S, Q.length]);
    };
  for (let i = 0; i < P.length; i++) {
    if (seen.has(i)) continue;
    const Q = [i];
    seen.add(i);
    for (let j = 0; j < Q.length; j++)
      for (let u = -1; u < 2; u++)
        for (let v = -1; v < 2; v++) {
          const q = at.get(P[Q[j]][0] + u + ',' + (P[Q[j]][1] + v));
          if (q !== undefined && !seen.has(q)) seen.add(q), Q.push(q);
        }
    fit(Q.map(j => P[j]), 2);
  }
  out.sort((x, y) => y[5] - x[5]);
  const g = (r ? G.tl : G.hl) || [0.64, G.H * 0.55, r ? G.L[1] : G.L[0]];
  return out.length ? out.filter(q => q[5] > out[0][5] * 0.12).slice(0, 5) : [[g[0], g[1], g[2], 0.1, 0.04, 1]];
}
export const LAMPFN = `uniform vec4 lpA[${N * 2}];uniform vec4 lpN,lpM,lpK;uniform vec3 lpW;
float lpD(vec2 p,vec4 a,vec4 b){if(b.y<0.){vec2 q=abs(p-a.xy)-a.zw+b.x;return length(max(q,0.))+min(max(q.x,q.y),0.)-b.x;}
vec2 e=a.zw-a.xy,w=p-a.xy;float l=length(w-e*clamp(dot(w,e)/max(dot(e,e),1e-8),0.,1.));return (b.y>0.?abs(l-b.y):l)-b.x;}
// P место на кузове, nv насколько поверхность смотрит на нас, fr 1 спереди, 0 сзади, 2 света нет, px размер точки экрана в метрах, al непрозрачность поверхности, own 1 сама лампа, 0 колпак или соседняя секция; dc цвет самой лампы
vec3 lampE(vec3 P,float nv,float fr,float px,float al,float own,inout vec3 dc){
if(fr>1.5)return vec3(0.);
vec2 p=vec2(abs(P.x),P.y);float near=9.,bk=0.;vec3 s=vec3(0.),RED=vec3(1.,.028,.014),HOT=vec3(1.,.42,.30),W=lpW*mix(vec3(1.),vec3(1.12,.86,.60),lpK.x);
int a0=fr>.5?int(lpN.x+.5):0,a1=fr>.5?int(lpN.y+.5):int(lpN.x+.5);float e=clamp(px,.0006,.03),tl=lpM.x+lpM.y*7.,face=(.45+.55*nv)*(1.+clamp(px*26.-.25,0.,1.3));
for(int i=a0;i<a1;i++){vec4 a=lpA[2*i],b=lpA[2*i+1];float d=lpD(p,a,b),w=max(b.x,.004),on=smoothstep(e,-e,d),c=clamp(-d/w,0.,1.),g=exp(-max(d,0.)*46.)*.09;near=min(near,d);
float k=b.z;vec3 q;float lv;
if(k<1.5){lv=tl;q=mix(RED,HOT,c*c*(.55+.3*lpM.y));}
else if(k<2.5){lv=.05*lpM.x+lpM.y*8.;q=mix(RED,HOT,c*c*.8);}
else if(k<3.5){bk=max(bk,on);lv=lpM.z*5.;q=vec3(1.,.98,.95);dc=mix(dc,vec3(.62),on);}
else if(k<4.5){lv=.10*lpM.x;q=vec3(1.,.30,.02);dc=mix(dc,vec3(.55,.18,.01),on);}
else if(k<5.5){lv=lpM.w*mix(1.6,5.,lpK.z);q=W*(.35+.65*c);}
else if(k<6.5){lv=lpM.w*3.2;q=W;}
else {lv=.25*lpM.w;q=vec3(1.,.42,.05);dc=mix(dc,vec3(.6,.25,.03),on);}
s=max(s,q*lv*b.w*(on*(.55+.45*c)+g*(1.-on)));}
if(own<.5)return s*face/max(al,.1); // светится только рисунок
if(a1==a0||near>.13){ // рисунка здесь нет: горит вся поверхность, ярче там, где она смотрит на нас
if(fr>.5)s=W*lpM.w*mix(2.2,4.,lpK.z)*(.12+.88*nv*nv*nv);
else if(P.y>lpK.y&&p.x<.4)s=mix(RED,HOT,.5)*lpM.y*7.; // верхний стоп-сигнал: только при торможении
else s=mix(RED,HOT,.45*pow(nv,5.))*tl*(.22+.78*nv*nv);}
else if(fr<.5)s+=RED*tl*.035*(1.-bk);
return s*face;}
`;
