// Обустройство гоночной трассы открытой карты: реклама, щиты торможения, стартовая арка, трибуна, боксы, баннеры над дорогой, трамплины, воздушные шары
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, fx } from './gfx.js';
import { HALF, frame, groundY, rampH } from './sim.js';
// at(номер точки дороги, вбок, вверх, поворот) даёт матрицу места; SEC ограда по секциям; BR метры дороги, где висят баннеры
export function stage({ S, add, inst, trk, F, at, SEC, solid, straight, conc, R, BR }) {
  const o_ = HALF - 6,
    M4 = new T.Matrix4();
  // ---------- реклама (выдуманные марки)
  const ads = document.createElement('canvas');
  ads.width = 2048;
  ads.height = 1024;
  {
    const x = ads.getContext('2d');
    const B = [
      ['#f2f0ea', '#c3121c', 'NORDAL', '800 italic 176px'],
      ['#0f3d2c', '#f0ead8', 'Вольтега', '700 170px'],
      ['#c3121c', '#ffffff', 'ТРАКТ 95', '800 176px'],
      ['#151617', '#f4f4f2', 'mirvent', '500 190px'],
      ['#e9b10d', '#151515', 'ГРАВИЙ и К°', '800 140px'],
      ['#f2f0ea', '#143a78', 'Астерия', '700 176px'],
      ['#143a78', '#ffffff', 'SEVERNA', '800 italic 170px'],
      ['#efeee9', '#151515', 'АПЕКС шины', '800 142px'],
    ];
    B.forEach(([bg, fg, t, f], i) => {
      const X = (i % 2) * 1024,
        Y = (i >> 1) * 256;
      x.fillStyle = bg;
      x.fillRect(X, Y, 1024, 256);
      x.fillStyle = fg;
      x.font = f + ' "Sofia Sans Extra Condensed",sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(t, X + 512, Y + 136, 900);
      if (i == 0 || i == 6) {
        x.fillRect(X + 40, Y + 60, 14, 140);
        x.fillRect(X + 66, Y + 60, 6, 140);
      }
      if (i == 3) {
        x.fillStyle = '#c3121c';
        x.beginPath();
        x.arc(X + 160, Y + 128, 44, 0, 7);
        x.fill();
      }
    });
  }
  const adT = new T.CanvasTexture(ads);
  adT.colorSpace = T.SRGBColorSpace;
  adT.anisotropy = 8;
  const adM = fx(new T.MeshStandardMaterial({ map: adT, roughness: 0.62, side: 2 }));
  const adQ = (w, h, k) => {
    const g = new T.PlaneGeometry(w, h);
    const u = g.attributes.uv,
      c = k % 2,
      r = (k >> 1) % 4;
    for (let i = 0; i < u.count; i++) u.setXY(i, (c + u.getX(i) * 0.998 + 0.001) / 2, 1 - (r + 1 - u.getY(i) * 0.996 - 0.002) / 4);
    return g;
  };
  {
    const L = [];
    const put = (i, sd, k, off, y, w = 3.9, h = 0.95) => {
      const W = sd > 0 ? F[(i + trk.N) % trk.N].wl : F[(i + trk.N) % trk.N].wr;
      L.push(adQ(w, h, k).applyMatrix4(at(i, (W - off) * sd, y, sd > 0 ? -Math.PI / 2 : Math.PI / 2)));
    };
    for (let i = -70; i < 160; i += 2)
      for (const sd of [1, -1]) put(i, sd, Math.floor((i + 70) / 10) + (sd > 0 ? 0 : 3), 0.02, 0.56, 4.05, 0.84);
    for (let i = 0; i < trk.N; i++)
      for (const sd of [1, -1]) {
        const W = sd > 0 ? F[i].wl : F[i].wr;
        if (!straight(i) && W > HALF + 17 && i % 2 == 0 && trk.solidAt(i * trk.ds)) {
          // щит за отбойником отдельной сеткой: вылетает вместе со своей секцией
          put(i, sd, ((i / 12) | 0) + (sd > 0 ? 1 : 4), -0.45, 1.35, 4.02 * (1 + Math.abs(F[i].k) * W), 1.0);
          const o = add(new T.Mesh(L.pop(), adM), 1, 1),
            q = { k: 'adb', m: at(i, (W + 0.45) * sd), ref: [o] };
          solid.push(q);
          SEC[sd > 0 ? 0 : 1][i >> 1]?.lk.push(q);
        }
      }
    add(new T.Mesh(mergeGeometries(L), adM), 1, 1);
  }
  // щиты торможения
  {
    const G = [];
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 128;
    const x = c.getContext('2d');
    ['150', '100', '50'].forEach((t, i) => {
      x.fillStyle = '#f1efe9';
      x.fillRect(i * 128, 0, 128, 128);
      x.fillStyle = '#141414';
      x.font = '800 84px "Sofia Sans Extra Condensed",sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(t, i * 128 + 64, 70);
    });
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    for (let i = 0; i < trk.N; i++) {
      if (
        trk.v[i] > 45 &&
        trk.v[(i + 30) % trk.N] < trk.v[i] - 12 &&
        trk.v[(i - 1 + trk.N) % trk.N] <= trk.v[i] &&
        trk.v[(i + 1) % trk.N] < trk.v[i]
      ) {
        let e = i;
        while (trk.v[(e + 1) % trk.N] < trk.v[e % trk.N] - 0.02) e++;
        [150, 100, 50].forEach((m, k) => {
          const j = e - Math.round((m * 0.62 + 10) / trk.ds);
          for (const sd of [1, -1]) {
            const W = Math.min(sd > 0 ? F[(j + trk.N) % trk.N].wl : F[(j + trk.N) % trk.N].wr, HALF + 6);
            const g = new T.PlaneGeometry(1, 1.1);
            const u = g.attributes.uv;
            for (let q = 0; q < 4; q++) u.setX(q, (u.getX(q) + k) / 3);
            G.push([g.applyMatrix4(at(j, (W - 1.3) * sd, 1.35, Math.PI)), at(j, (W - 1.3) * sd)]);
          }
        });
      }
    }
    const bm = fx(new T.MeshStandardMaterial({ map: t, side: 2, roughness: 0.7 }));
    for (const [g, m] of G) solid.push({ k: 'tab', m, ref: [add(new T.Mesh(g, bm), 1, 1)] });
  }
  // ---------- стартовая арка, трибуна, боксы
  const dark = fx(new T.MeshStandardMaterial({ color: 0x17191b, roughness: 0.55, metalness: 0.4 })),
    white = fx(new T.MeshStandardMaterial({ color: 0xb9b7b1, roughness: 0.6 })),
    glass = fx(new T.MeshStandardMaterial({ color: 0x0b1114, roughness: 0.06, metalness: 0.85 })),
    red = fx(new T.MeshStandardMaterial({ color: 0x8f0f12, roughness: 0.5 }));
  const box = (w, h, d, m4) => new T.BoxGeometry(w, h, d).applyMatrix4(m4);
  const lights = [];
  {
    const g = [];
    for (const sd of [1, -1]) {
      g.push(box(0.5, 8.2, 0.5, at(3, (11.6 + o_) * sd, 4)));
      g.push(box(0.5, 8.2, 0.5, at(4, (11.6 + o_) * sd, 4)));
    }
    for (const y of [6.3, 8]) for (const k of [3, 4]) g.push(box(23.6 + o_ * 2, 0.16, 0.16, at(k, 0, y)));
    for (let j = -11 - o_; j <= 11 + o_; j++) g.push(box(0.09, 1.75, 0.09, at(3, j, 7.15)));
    add(new T.Mesh(mergeGeometries(g), dark), 1, 1);
    const b = [
      adQ(9, 1.5, 0).applyMatrix4(at(3, 4.9, 7.15, Math.PI).multiply(M4.makeTranslation(0, 0, 0.14))),
      adQ(9, 1.5, 7).applyMatrix4(at(3, -4.9, 7.15, Math.PI).multiply(M4.makeTranslation(0, 0, 0.14))),
    ];
    add(new T.Mesh(mergeGeometries(b), adM), 0, 1);
    add(new T.Mesh(box(4.4, 0.95, 0.3, at(2, 0, 5.6)), dark), 1, 0);
    for (let k = 0; k < 5; k++) {
      const m = new T.MeshBasicMaterial({ color: 0x160202 });
      const o = new T.Mesh(
        new T.CircleGeometry(0.3, 20).applyMatrix4(at(2, (2 - k) * 0.82, 5.6, Math.PI).multiply(M4.makeTranslation(0, 0, 0.17))),
        m,
      );
      S.add(o);
      lights.push(m);
    }
  }
  {
    const st = [],
      rf = [],
      ppl = [],
      cols = [],
      seat = [];
    const pal = [0x9d9a94, 0x23262b, 0x7a1a1a, 0x1e3355, 0xc9c4b8, 0x3d4a3a, 0xb08d57, 0x54565a, 0x8d2f1f, 0xe4e0d8];
    for (let i = -34; i < 62; i += 3) {
      for (let r = 0; r < 9; r++) {
        st.push(box(0.82, 0.42 + r * 0.42, 6.06, at(i, 15.2 + o_ + r * 0.82, (0.42 + r * 0.42) / 2)));
        for (let k = 0; k < 9; k++)
          if (R() < 0.74) {
            ppl.push(
              at(i, 15.35 + o_ + r * 0.82 + R() * 0.12, 0.42 + r * 0.42 + (R() < 0.25 ? 0.32 : 0), -Math.PI / 2 + (R() - 0.5) * 0.7).multiply(
                M4.makeTranslation((k - 4) * 0.64 + R() * 0.12, 0, 0),
              ),
            );
            cols.push(pal[(R() * pal.length) | 0]);
          }
      }
      rf.push(box(9.4, 0.16, 6.1, at(i, 18.8 + o_, 6.9)));
      if ((i + 34) % 6 == 0) {
        st.push(box(0.26, 6.9, 0.26, at(i, 22.7 + o_, 3.4)));
        rf.push(box(9.2, 0.35, 0.2, at(i, 18.8 + o_, 6.65)));
      }
      st.push(box(0.2, 5.2, 6.06, at(i, 22.95 + o_, 2.6)));
    }
    add(new T.Mesh(mergeGeometries(st), conc), 1, 1);
    add(new T.Mesh(mergeGeometries(rf), white), 1, 1);
    const p = mergeGeometries([
      new T.CapsuleGeometry(0.17, 0.34, 2, 6).scale(1.15, 1, 0.75).translate(0, 0.42, 0),
      new T.BoxGeometry(0.32, 0.14, 0.42).translate(0, 0.16, 0.18),
    ]);
    const hd = new T.SphereGeometry(0.115, 7, 6).translate(0, 0.95, 0);
    const cl = fx(new T.MeshStandardMaterial({ roughness: 0.9 }));
    const o = inst(p, cl, ppl, 1, 1);
    ppl.forEach((_, i) => o.setColorAt(i, new T.Color(cols[i])));
    const o2 = inst(hd, fx(new T.MeshStandardMaterial({ roughness: 0.8 })), ppl, 0, 1);
    ppl.forEach((_, i) => o2.setColorAt(i, new T.Color([0x8a5f48, 0x9b7159, 0x3a271d, 0xa67c62, 0x24201e][i % 5])));
  }
  {
    const w = [],
      gl = [],
      dk = [],
      rd = [];
    for (let i = -42; i < 66; i += 3) {
      w.push(
        box(9, 0.5, 6.1, at(i, -25 - o_, 3.7)),
        box(8.4, 0.35, 6.1, at(i, -25 - o_, 7.1)),
        box(0.4, 3.6, 0.45, at(i, -20.7 - o_, 1.75).multiply(M4.makeTranslation(0, 0, 2.9))),
        box(0.3, 7, 6.1, at(i, -29.4 - o_, 3.4)),
      );
      gl.push(box(0.1, 2.95, 5.7, at(i, -21.5 - o_, 5.4)));
      dk.push(box(0.2, 3.3, 5.4, at(i, -21.6 - o_, 1.65)), box(0.14, 3, 0.12, at(i, -21.45 - o_, 5.4).multiply(M4.makeTranslation(0, 0, 3))));
      rd.push(box(0.12, 0.3, 6.1, at(i, -20.45 - o_, 3.72)));
    }
    add(new T.Mesh(mergeGeometries(w), white), 1, 1);
    add(new T.Mesh(mergeGeometries(gl), glass), 0, 1);
    add(new T.Mesh(mergeGeometries(dk), dark), 0, 1);
    add(new T.Mesh(mergeGeometries(rd), red), 0, 1);
    const ap = [];
    for (let i = -50; i < 72; i += 3) ap.push(box(9.5, 0.08, 6.1, at(i, -15.9 - o_, 0.0)));
    add(new T.Mesh(mergeGeometries(ap), fx(new T.MeshStandardMaterial({ color: 0x3b3b3c, roughness: 0.92 }))), 0, 1);
  }
  // мосты с баннерами через дорогу
  
  for (const s of BR) {
    const i = Math.round(s / trk.ds) % trk.N,
      g = [],
      b = [];
    const l = F[i].wl + 2.5,
      r = F[i].wr + 2.5,
      w = l + r,
      c = (l - r) / 2;
    g.push(box(w, 0.9, 3, at(i, c, 6.6)));
    for (const d of [l - 0.6, -r + 0.6]) (g.push(box(1, 6.8, 2.6, at(i, d, 3.1))), solid.push({ k: 'col', m: at(i, d), a: 0.5, b: 1.3, h: 6.6 }));
    add(new T.Mesh(mergeGeometries(g), conc), 1, 1);
    const n = Math.floor(w / 8);
    for (let k = 0; k < n; k++)
      for (const q of [0, 1])
        b.push(
          adQ(w / n - 0.05, 1.7, (s > trk.L / 3 ? 2 : 6) + (k % 2) * 3).applyMatrix4(
            at(i, c + ((k - (n - 1) / 2) * w) / n, 7.2, q * Math.PI).multiply(M4.makeTranslation(0, 0, 1.62)),
          ),
        );
    add(new T.Mesh(mergeGeometries(b), adM), 1, 1);
  }

  // ---------- трамплины
  {
    const g = [],
      sd = [],
      K = 16;
    for (const r of trk.ramps) {
      const P = [],
        UV = [],
        I = [],
        SP = [],
        CT = [];
      for (let q = 0; q <= K; q++) {
        const u = q / K,
          f = frame(trk, r.s + u * r.L, {});
        for (const k of [-1, 1]) {
          const d = r.d + k * r.w,
            h = rampH(r, u, d);
          P.push(f.x + f.tz * d, groundY(f, d) + h + 0.03, f.z - f.tx * d);
          UV.push(((k + 1) / 2) * 5, u * 9.5);
          CT.push(r.t);
        }
        if (q) {
          const a = (q - 1) * 2;
          I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const G = new T.BufferGeometry();
      G.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      G.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
      G.setAttribute('aT', new T.Float32BufferAttribute(CT, 1));
      G.setIndex(I);
      G.computeVertexNormals();
      g.push(G.toNonIndexed());
      const S2 = [];
      const tri = (a, b, c) => S2.push(...a, ...b, ...c),
        pt = (q, k, top) => {
          const o = (q * 2 + (k > 0 ? 1 : 0)) * 3,
            f = frame(trk, r.s + (q / K) * r.L, {});
          return [P[o], top ? P[o + 1] - 0.005 : groundY(f, r.d + k * r.w) - 0.05, P[o + 2]];
        };
      for (let q = 0; q < K; q++)
        for (const k of [-1, 1]) {
          tri(pt(q, k, 1), pt(q + 1, k, 1), pt(q, k, 0));
          tri(pt(q + 1, k, 1), pt(q + 1, k, 0), pt(q, k, 0));
        }
      tri(pt(K, -1, 1), pt(K, 1, 1), pt(K, -1, 0));
      tri(pt(K, 1, 1), pt(K, 1, 0), pt(K, -1, 0));
      const G2 = new T.BufferGeometry();
      G2.setAttribute('position', new T.Float32BufferAttribute(S2, 3));
      G2.computeVertexNormals();
      sd.push(G2);
    }
    const rm = fx(new T.MeshStandardMaterial({ roughness: 0.7, side: 2 }), {
      key: 'ramp',
      u: { tN: U.noiseT },
      fp: 'uniform sampler2D tN;varying vec2 vQ;varying float vK;',
      vp: 'varying vec2 vQ;attribute float aT;varying float vK;',
      v: [['#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;vK=aT;']],
      f: [
        [
          '#include <color_fragment>',
          `{float W=5.,x=vQ.x-W*.5,y=vQ.y;float ch=fract((y+abs(x)*.9)/2.4);vec3 n=texture2D(tN,vQ*.11).rgb,m=texture2D(tN,vQ*vec2(.9,.05)).rgb;vec3 bs=vK<.5?vec3(.62,.36,.02):vK<1.5?vec3(.04,.30,.62):vec3(.42,.06,.60);vec3 c=mix(bs,vec3(.025),smoothstep(.48,.5,ch)*(1.-smoothstep(.98,1.,ch)));float e=step(W*.5-.16,abs(x));c=mix(c,vec3(.6,.03,.02),e);c*=.6+.7*n.r;c=mix(c,vec3(.03),smoothstep(.5,.7,m.g)*.55*smoothstep(1.5,.5,abs(abs(x)-.85)));c=mix(c,vec3(.75),step(9.5-.22,y));diffuseColor.rgb=c;}`,
        ],
      ],
    });
    if (g.length) {
      add(new T.Mesh(mergeGeometries(g), rm), 1, 1);
      add(
        new T.Mesh(mergeGeometries(sd), fx(new T.MeshStandardMaterial({ color: 0x202225, roughness: 0.6, metalness: 0.5, side: 2 }))),
        1,
        1,
      );
      const fl = [];
      for (const r of trk.ramps)
        for (const k of [-1, 1])
          for (const u of [0.1, 0.95]) {
            const i = Math.round((r.s + u * r.L) / trk.ds) % trk.N;
            fl.push(at(i, r.d + k * (r.w + 0.35)));
          }
      const p = mergeGeometries([
        new T.CylinderGeometry(0.03, 0.03, 2.6, 6).translate(0, 1.3, 0),
        new T.PlaneGeometry(0.9, 0.55).translate(0.48, 2.25, 0),
      ]);
      const o = inst(p, fx(new T.MeshStandardMaterial({ side: 2, roughness: 0.7 })), fl);
      fl.forEach((m, i) => (o.setColorAt(i, new T.Color([0xd8201c, 0x1f7bff, 0xa03cff][trk.ramps[(i / 4) | 0].t])), solid.push({ k: 'flag', m, ref: [o, i] })));
    }
  }
  // ---------- воздушные шары
  {
    const pr = [];
    for (let i = 0; i <= 22; i++) {
      const u = i / 22,
        a = u * Math.PI * 0.9;
      pr.push(new T.Vector2(Math.max(0.02, Math.sin(a) * (1 - 0.1 * u) * (u > 0.72 ? 1 - (u - 0.72) * 0.55 : 1)), Math.cos(a) * 1.12));
    }
    const g = new T.LatheGeometry(pr, 32);
    const col = [
      [0xc3121c, 0xf2ead8],
      [0x143a78, 0xf0b51a],
      [0x0a5a44, 0xf2ead8],
      [0xd8640c, 0x2a1744],
    ];
    [
      [260, 105, 260, 11],
      [-300, 160, 420, 12],
      [1150, 150, 980, 12],
      [-1350, 130, 60, 11],
      [-1900, 170, -300, 13],
    ].forEach(([x, y, z, r], q) => {
      const k = q % 4;
      const gg = g.clone(),
        p = gg.attributes.position,
        c = new Float32Array(p.count * 3),
        A2 = new T.Color(col[k][0]),
        B2 = new T.Color(col[k][1]);
      for (let i = 0; i < p.count; i++) {
        const s = Math.floor((Math.atan2(p.getZ(i), p.getX(i)) / 6.2832 + 1) * 16 + 0.01) % 2;
        (s ? A2 : B2).toArray(c, i * 3);
      }
      gg.setAttribute('color', new T.BufferAttribute(c, 3));
      gg.scale(r, r, r).translate(x, y, z);
      add(new T.Mesh(gg, fx(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: 2 }))), 0, 0);
      add(
        new T.Mesh(
          new T.BoxGeometry(2, 1.6, 2).translate(x, y - r * 1.55, z),
          fx(new T.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.9 })),
        ),
        0,
        0,
      );
    });
  }

  return { lights, adQ, adM };
}
