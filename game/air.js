// Воздух: срыв потока с крыла, листья и бумажки за машиной, голуби, пар из люков. Линии скорости рисует слой эффектов (fxl.js, rush)
import * as T from 'three';
const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  wr = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Air {
  constructor(scene, U, hk) {
    this.hk = hk;
    this.rn = U.rn.value; // дождь: пара из люков больше
    // листья и бумажки
    this.NL = 170;
    const lg = new T.PlaneGeometry(0.13, 0.085, 2, 1);
    {
      const q = lg.attributes.position;
      for (let i = 0; i < q.count; i++) q.setZ(i, Math.abs(q.getX(i)) * 0.45);
    }
    lg.computeVertexNormals();
    this.lf = new T.InstancedMesh(lg, new T.MeshStandardMaterial({ roughness: 0.8, side: 2 }), this.NL);
    this.lf.setColorAt(0, new T.Color(1, 1, 1));
    this.lf.frustumCulled = false;
    this.lf.layers.set(2);
    scene.add(this.lf);
    this.L = Array.from({ length: this.NL }, () => ({ l: 0 }));
    this.li = 0;
    this.m = new T.Object3D();
    this.c = new T.Color();
    // голуби
    const V = [],
      N = [],
      W = [],
      tri = (a, b, c, w) => {
        for (const q of [a, b, c]) {
          V.push(...q);
          W.push(w);
        }
        const u = new T.Vector3(...b)
          .sub(new T.Vector3(...a))
          .cross(new T.Vector3(...c).sub(new T.Vector3(...a)))
          .normalize();
        for (let i = 0; i < 3; i++) N.push(u.x, Math.abs(u.y) + 0.2, u.z);
      };
    const bd = [
      [0, 0.0, 0.17],
      [0.05, 0.02, 0.02],
      [0, 0.07, 0.03],
      [-0.05, 0.02, 0.02],
      [0, -0.04, 0.02],
      [0, 0.01, -0.13],
    ];
    for (const [a, b] of [
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 1],
    ]) {
      tri(bd[0], bd[a], bd[b], 0);
      tri(bd[5], bd[b], bd[a], 0);
    }
    tri([-0.05, 0.01, -0.12], [0.05, 0.01, -0.12], [0, 0.015, -0.24], 0);
    for (const s of [1, -1]) {
      tri([s * 0.04, 0.03, 0.07], [s * 0.2, 0.03, 0.03], [s * 0.04, 0.03, -0.07], 1);
      tri([s * 0.2, 0.03, 0.03], [s * 0.34, 0.03, -0.07], [s * 0.04, 0.03, -0.07], 1);
    }
    const bg = new T.InstancedBufferGeometry();
    bg.setAttribute('position', new T.Float32BufferAttribute(V, 3));
    bg.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    bg.setAttribute('w', new T.Float32BufferAttribute(W, 1));
    this.NB = 54;
    this.bA = new T.InstancedBufferAttribute(new Float32Array(this.NB * 4), 4).setUsage(T.DynamicDrawUsage);
    this.bB = new T.InstancedBufferAttribute(new Float32Array(this.NB * 4), 4).setUsage(T.DynamicDrawUsage);
    bg.setAttribute('A', this.bA);
    bg.setAttribute('B', this.bB);
    bg.instanceCount = 0;
    this.bm = new T.Mesh(
      bg,
      new T.ShaderMaterial({
        side: 2,
        uniforms: { tod: U.tod, t: U.time },
        vertexShader:
          'attribute vec4 A,B;attribute float w;uniform float t;varying float s;varying float d;void main(){vec3 p=position;float f=sin(t*24.+B.z)*B.y;if(w>.5){float x=abs(p.x);p.x*=mix(.30,1.,B.y);p.y+=x*f*1.1;p.z-=x*(1.-B.y)*.35;}float c=cos(A.w),q=sin(A.w);p=vec3(p.x*c+p.z*q,p.y,p.z*c-p.x*q)*1.15;s=B.w*(.55+.45*normal.y);vec4 v=viewMatrix*vec4(p+A.xyz,1.);d=-v.z;gl_Position=projectionMatrix*v;}',
        fragmentShader: 'uniform vec3 tod;varying float s,d;void main(){gl_FragColor=vec4(vec3(.30,.32,.37)*s*(.06+.62*tod),1.);}',
      }),
    );
    this.bm.frustumCulled = false;
    this.bm.layers.set(2);
    scene.add(this.bm);
    this.F = Array.from({ length: 6 }, () => ({ b: Array.from({ length: 9 }, () => ({})), on: 0, t: Math.random() * 3 }));
    // струйки с концов крыла
    this.K = 26;
    const Vn = this.K * 4,
      I = [];
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < this.K - 1; i++) {
        const a = (r * this.K + i) * 2;
        I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    this.vp = new Float32Array(Vn * 3);
    this.va = new Float32Array(Vn);
    const vg = new T.BufferGeometry();
    vg.setAttribute('position', new T.BufferAttribute(this.vp, 3).setUsage(T.DynamicDrawUsage));
    vg.setAttribute('o', new T.BufferAttribute(this.va, 1).setUsage(T.DynamicDrawUsage));
    vg.setIndex(I);
    this.vx = new T.Mesh(
      vg,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: 2,
        uniforms: { tod: U.tod },
        vertexShader: 'attribute float o;varying float k;void main(){k=o;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform vec3 tod;varying float k;void main(){gl_FragColor=vec4(vec3(.85,.90,.97)*(.25+.8*tod),k);}',
      }),
    );
    this.vx.frustumCulled = false;
    this.vx.visible = false;
    this.vx.layers.set(2);
    this.vx.renderOrder = 8;
    scene.add(this.vx);
    this.H = [];
    this.v3 = new T.Vector3();
  }
  reset() {
    this.H.length = 0;
    for (const e of this.L) e.l = 0;
    for (const f of this.F) {
      f.on = 0;
      f.t = Math.random() * 3;
    }
  }
  leaf(x, y, z, vx, vy, vz, col) {
    const e = this.L[this.li++ % this.NL];
    Object.assign(e, {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      l: 2.4 + Math.random() * 2.2,
      a: Math.random() * 6,
      b: Math.random() * 6,
      wa: (Math.random() - 0.5) * 14,
      wb: (Math.random() - 0.5) * 14,
      ph: Math.random() * 6,
      s: 0.55 + Math.random() * 0.6,
    });
    this.lf.setColorAt((this.li - 1) % this.NL, this.c.setHex(col));
    this.lf.instanceColor.needsUpdate = true;
  }
  // порыв от взрыва: поднимает листья и спугивает птиц
  gust(x, y, z, R) {
    const n = this.hk.zone(this.hk.P.s);
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.283,
        r = 1 + Math.random() * R * 0.6;
      this.leaf(
        x + Math.cos(a) * r,
        y + 0.2,
        z + Math.sin(a) * r,
        Math.cos(a) * (5 + Math.random() * 7),
        3 + Math.random() * 5,
        Math.sin(a) * (5 + Math.random() * 7),
        this.col(n),
      );
    }
    for (const f of this.F) if (f.on == 1 && Math.hypot(f.x - x, f.z - z) < R + 45) this.off(f, x, z);
  }
  col(z) {
    // в каньоне летит сухая трава и песок, зелени там нет
    if (this.hk.trk.land?.kin == 'red') return [0xb98a55, 0x9a6a3c, 0xc9a06a, 0x8a4f2c, 0xd0b07c][(Math.random() * 5) | 0];
    return /park|forest|vill|uni|tunnel/.test(z)
      ? [0x8a5a1f, 0xa5752a, 0x6d7a2c, 0x5a6b28, 0xb08a34][(Math.random() * 5) | 0]
      : Math.random() < 0.45
        ? [0xcfcabd, 0xe6e2d6, 0xb9b4a6][(Math.random() * 3) | 0]
        : [0x8a6a30, 0x6d6a3a, 0x7a5a2a][(Math.random() * 3) | 0];
  }
  off(f, x, z) {
    f.on = 2;
    f.t = 0;
    const T_ = this.hk.trk;
    for (const b of f.b) {
      const a = Math.atan2(b.x - x, b.z - z) + (Math.random() - 0.5) * 1.3,
        v = 5 + Math.random() * 4;
      b.vx = Math.sin(a) * v;
      b.vz = Math.cos(a) * v;
      b.vy = 3.6 + Math.random() * 2.6;
      b.dl = Math.random() * 0.28;
    }
    this.hk.flap?.(f);
  }
  update(dt, cam, on) {
    const hk = this.hk,
      P = hk.P,
      sp = Math.hypot(P.vx, P.vz),
      T_ = hk.trk,
      go = on && !P.wr,
      D = T_.gy;
    // листья за машинами
    if (on)
      for (const c of [P, ...hk.riv]) {
        if (c.wr || c.hid || c.out || (c.alt || 0) > 0.4) continue;
        const v = Math.hypot(c.vx || 0, c.vz || 0);
        if (v < 16 || Math.hypot(c.x - cam.position.x, c.z - cam.position.z) > 65) continue;
        const z = hk.zone(c.s),
          gr = /park|forest|vill|uni|tunnel/.test(z),
          edge = Math.min(1, Math.abs(c.d) / 9);
        if (Math.random() < dt * (gr ? 13 : 2.5 + 5 * edge) * Math.min(1.4, v / 40)) {
          const s = Math.random() < 0.5 ? 1 : -1,
            sy = Math.sin(c.yaw),
            cy = Math.cos(c.yaw),
            o = 0.7 + Math.random() * 0.9,
            b = -1.5 - Math.random() * 1.5;
          this.leaf(
            c.x + sy * b + cy * s * o,
            hk.y(c) + 0.15,
            c.z + cy * b - sy * s * o,
            c.vx * (0.45 + Math.random() * 0.25) + cy * s * (1 + Math.random() * 3),
            1.6 + Math.random() * 3.2,
            c.vz * (0.45 + Math.random() * 0.25) - sy * s * (1 + Math.random() * 3),
            this.col(z),
          );
        }
      }
    let n = 0;
    const m = this.m;
    let live = this.lf.visible;
    for (let i = 0; !live && i < this.NL; i++) live = this.L[i].l > 0;
    for (let i = 0; live && i < this.NL; i++) {
      const e = this.L[i];
      if (e.l > 0) {
        e.l -= dt;
        const k = Math.exp(-dt * 1.5);
        e.vx = e.vx * k + Math.sin(e.ph + e.l * 5) * dt * 7;
        e.vz = e.vz * k + Math.cos(e.ph + e.l * 4) * dt * 7;
        e.vy = e.vy * Math.exp(-dt * 1.9) - 3.1 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
        const g = D ? D(e.x, e.z) + 0.03 : -99;
        if (e.y < g) {
          e.y = g;
          e.vy = 0;
          e.vx *= 0.86;
          e.vz *= 0.86;
          e.wa *= 0.8;
          e.wb *= 0.8;
        }
        e.a += e.wa * dt;
        e.b += e.wb * dt;
        m.position.set(e.x, e.y, e.z);
        m.rotation.set(e.a, e.b, 0);
        m.scale.setScalar(e.s * Math.min(1, e.l * 3));
        n = 1;
      } else m.scale.setScalar(0);
      m.updateMatrix();
      this.lf.setMatrixAt(i, m.matrix);
    }
    this.lf.visible = !!n;
    if (live) this.lf.instanceMatrix.needsUpdate = true;
    // голуби
    let q = 0;
    if (D && on)
      for (const f of this.F) {
        if (!f.on) {
          if ((f.t -= dt) < 0 && !hk.night()) {
            const s = (((P.s + 95 + Math.random() * 120) % T_.L) + T_.L) % T_.L,
              z = hk.zone(s);
            if (/^(down|biz|mid|mid2|old|shop|stad|sleep|uni|sea|park|vill)$/.test(z)) {
              const i = Math.floor(s / T_.ds) % T_.N,
                G = T_.gr,
                d = (Math.random() < 0.5 ? 1 : -1) * (5 + Math.random() * 7.5);
              f.x = G.x[i] + G.tz[i] * d;
              f.z = G.z[i] - G.tx[i] * d;
              if (!G.push(f.x, f.z, 1.6, 0) && !(G.ceil(f.x, f.z) < 9)) {
                f.on = 1;
                f.t = 26;
                for (const b of f.b) {
                  b.x = f.x + (Math.random() - 0.5) * 4.4;
                  b.z = f.z + (Math.random() - 0.5) * 4.4;
                  b.y = D(b.x, b.z) + 0.07;
                  b.r = Math.random() * 6.28;
                  b.f = 0;
                  b.p = Math.random() * 6;
                  b.c = 0.7 + Math.random() * 0.6;
                }
              } else f.t = 0.4;
            } else f.t = 0.6;
          }
          continue;
        }
        f.t += f.on == 2 ? dt : -dt;
        if (f.on == 1) {
          if (f.t < 0 || Math.hypot(f.x - P.x, f.z - P.z) > 260) {
            f.on = 0;
            f.t = 1;
            continue;
          }
          for (const c of [P, ...hk.riv, ...hk.cars()]) {
            const v = Math.hypot(c.vx || 0, c.vz || 0),
              d = Math.hypot(c.x - f.x, c.z - f.z);
            if (!c.hid && v > 3 && d < 9 + v * 0.42) {
              this.off(f, c.x, c.z);
              break;
            }
          }
        } else if (f.t > 5.5) {
          f.on = 0;
          f.t = 1 + Math.random() * 3;
          continue;
        }
        for (const b of f.b) {
          if (q >= this.NB) break;
          if (f.on == 2) {
            if ((b.dl -= dt) < 0) {
              b.f = Math.min(1, b.f + dt * 7);
              b.vy += (3.2 - b.vy) * dt * 0.8;
              b.vx *= 1 + dt * 0.25;
              b.vz *= 1 + dt * 0.25;
              b.x += b.vx * dt;
              b.z += b.vz * dt;
              b.y += b.vy * dt;
              b.r += wr(Math.atan2(b.vx, b.vz) - b.r) * Math.min(1, dt * 8);
            }
          } else if (Math.random() < dt * 0.5) b.r += (Math.random() - 0.5) * 1.4;
          this.bA.array.set([b.x, b.y + (f.on == 1 ? Math.max(0, Math.sin(f.t * 5 + b.p * 3)) * 0.012 : 0), b.z, b.r], q * 4);
          this.bB.array.set([0, b.f, b.p, b.c], q * 4);
          q++;
        }
      }
    this.bm.geometry.instanceCount = q;
    this.bm.visible = q > 0;
    if (q) this.bA.needsUpdate = this.bB.needsUpdate = true;
    // пар из люков
    if (D && on && T_.gr) {
      const n0 = Math.floor(P.s / 230);
      for (let j = 0; j < 2; j++) {
        const s = (n0 + j) * 230 + 115;
        if (s > T_.L - 40 || !/^(down|biz|mid|mid2|old|neon|shop|sleep|works|tech)$/.test(hk.zone(s)) || Math.random() > dt * (this.rn.y > 0 ? 30 : 13)) continue;
        const i = Math.floor(s / T_.ds) % T_.N,
          G = T_.gr,
          d = [-8.5, 6.2, -3.1, 8.8, 3.4][(n0 + j) % 5];
        const x = G.x[i] + G.tz[i] * d,
          z = G.z[i] - G.tx[i] * d;
        if (G.ceil(x, z) < 9) continue;
        hk.steam(x, D(x, z) + 0.15, z);
      }
    }
    // срыв потока с крыла
    const V = hk.pv(),
      H = this.H,
      want = go && sp > 36 && (Math.abs(P.ay || 0) > 6.5 || P.nosOn || (P.brk > 0.5 && sp > 44));
    this.vk = (this.vk || 0) + ((want ? 1 : 0) - (this.vk || 0)) * Math.min(1, dt * (want ? 5 : 2.5));
    if (go && this.vk > 0.02 && V.root.visible) {
      const g = V.g,
        pt = x =>
          this.v3
            .set(x, g.H * 0.86, g.L[1] + 0.25)
            .applyMatrix4(V.root.matrixWorld)
            .toArray(),
        a = pt(0.86),
        b = pt(-0.86);
      if (H.length && Math.hypot(a[0] - H[0][0][0], a[2] - H[0][0][2]) > 25) H.length = 0;
      if (H.length < 2 || Math.hypot(a[0] - H[1][0][0], a[2] - H[1][0][2]) > 0.9) H.unshift([a, b, this.vk]);
      else H[0] = [a, b, this.vk];
      if (H.length > this.K) H.length = this.K;
    } else if (H.length) H.pop();
    this.vx.visible = H.length > 2 && !hk.inn();
    if (this.vx.visible) {
      const cp = cam.position;
      for (let r = 0; r < 2; r++)
        for (let i = 0; i < this.K; i++) {
          const o = (r * this.K + i) * 2,
            h = H[Math.min(i, H.length - 1)],
            p = h[r],
            u = i / (H.length - 1),
            w = 0.01 + 0.045 * u,
            wb = Math.sin(i * 1.1 + r * 2) * 0.05 * u;
          const al =
            i < H.length
              ? h[2] * 0.16 * (1 - u) * Math.min(1, u * 5) * cl((Math.hypot(p[0] - cp.x, p[1] - cp.y, p[2] - cp.z) - 1.5) / 2.5, 0, 1)
              : 0;
          this.vp.set([p[0], p[1] + wb + w, p[2], p[0], p[1] + wb - w, p[2]], o * 3);
          this.va[o] = this.va[o + 1] = al;
        }
      this.vx.geometry.attributes.position.needsUpdate = this.vx.geometry.attributes.o.needsUpdate = true;
    }
  }
}
