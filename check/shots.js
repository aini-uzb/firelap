// Снимки для карточек режимов, карьеры и карт: настоящие кадры игры в постановке. Кадры ложатся в check/имя.txt, картинку для игры собирает python tools/shots.py имя
// args: "ключи через запятую" (без них все). Размер окна 1000x1000: карточки почти квадратные
// Кадр: m режим, t время суток, w погода, z район:доля, c своя машина, col краска, d вбок, y поворот к дороге, st руль, v скорость, R соперники [вперёд, вбок, поворот],
// a откуда смотрим (0 спереди), r даль, h высота, look куда [вбок, вверх], f объектив, roll наклон, up прыжок [высота, крен, тангаж], ev что случилось, n сколько кадров прошло после
(async () => {
  const g = __g, only = window.__args || '', cv = document.getElementById('gl'), T = g.T, out = [], jpg = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.9; g.OPT.line = 0;
  // внутри qa.js окно меньше карточки: мир рисуется квадратом 1400 на 1400, потом размер возвращается
  const DW = ['innerWidth', 'innerHeight'].map(k => [k, Object.getOwnPropertyDescriptor(window, k)]), big = innerHeight < 1000; if (big) { for (const [k] of DW) Object.defineProperty(window, k, { get: () => 1400, configurable: true }); dispatchEvent(new Event('resize')); await new Promise(q => setTimeout(q, 200)); }
  const raf = window.requestAnimationFrame, rnd = Math.random; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 120)); g.PF.start(0, 0); if (g.HU?.gl) g.HU.gl.draw = () => {}; // без приборов
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width; S.height = cv.height; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#000'; document.body.append(S);
  const idx = c => g.CARS.findIndex(q => q.id == c), city = !!g.trk.free, G = g.trk.gr, L = g.trk.L, zone = q => { const [k, u] = q.split(':'); if (!city || k == 't') return L * u; let a = G.zs0(k), b = G.zs1(k); if (b < a) b += L; return (a + (b - a) * u) % L; };
  const near2 = [[9, -3.4], [15, 3.6], [24, -1], [34, 2.6]], pack = [[-6.5, 3.1], [-11, -2.6], [-17, 1.6], [-23, -3.4], [-29, 2.8]];
  const boomAt = i => () => { const c = g.riv[i], p = g.views()[c.vi + 1].root.position; g.wreckCar(c, 7, 5, 1); g.blast(p.x, p.y + 0.4, p.z, 12, 1.2); };
  const K = city ? {
    // режимы
    race: { m: 0, t: 3, z: 'neon:.2', c: 'G', d: 0.6, y: 0.06, v: 46, R: [[-4.6, -3.1], [-6.2, 4], [-10.5, 0.2], [-15, -3], [-17, 3]], a: 0.1, r: 6.2, h: 0.62, look: [0, 1.35], f: 58 },
    elim: { m: 0, t: 1, z: 'down:.36', c: 'L', col: 0xffc400, d: 1.2, y: 0.03, v: 48, R: [[-9, -1.8], [-24, 3], [-34, -3]], a: 0.36, r: 5.6, h: 0.5, look: [-0.6, 1.25], f: 56, ev: boomAt(0), n: 9 },
    smash: { m: 2, t: 3, z: 'shop:.25', c: 'A', col: 0x7bd800, d: 0, y: 0.12, v: 40, R: [[7.5, -2.2, 0.5], [22, 3]], a: 2.5, r: 6.4, h: 1.0, look: [-0.8, 1.2], f: 56, ev: boomAt(0), n: 8 },
    stunt: { m: 3, t: 1, z: 'sea:.4', c: 'W', col: 0x1a5cff, d: 0, y: 0.2, v: 44, a: 0.62, r: 6.4, h: 0.5, look: [0, 2.7], f: 58, up: [2.5, -0.55, 0.2] },
    gates: { m: 4, t: 1, z: 'biz:.5', c: 'X', d: 0, y: 0.02, v: 44, gate: -13, a: 2.92, r: 6.6, h: 1.2, look: [0, 1.9], f: 62 },
    duel: { m: 0, t: 3, z: 'neon:.8', c: 'C', d: -1.7, y: -0.03, v: 46, R: [[0.5, 1.25, 0.06]], a: 0.02, r: 7.4, h: 0.55, look: [-1.45, 1.35], f: 50, roll: 5 },
    hunt: { m: 6, t: 2, z: 'mid:.4', c: 'A', col: 0xff5a00, d: 0, y: 0.04, v: 46, cops: [[-5.2, -3.4], [-6, 3.5], [-12, 0.3]], a: 0.06, r: 6.4, h: 0.65, look: [0, 1.3], f: 60 },
    free: { m: 7, t: 1, z: 'bridge:.45', c: 'L', col: 0xd00012, d: -1.4, y: 0, v: 30, a: 2.45, r: 6.6, h: 1.1, look: [0.8, 1.6], f: 58 },
    // карьера
    w1: { m: 0, t: 3, z: 'down:.7', c: 'C', d: 1, y: 0.1, v: 40, R: near2, a: 2.75, r: 6.2, h: 0.9, look: [-0.5, 1.4], f: 60 },
    w2: { m: 4, t: 1, z: 'sleep:.35', c: 'G', d: 0, y: 0, v: 44, a: 0.5, r: 5.4, h: 0.5, look: [0, 1.3], f: 60 },
    w3: { m: 0, t: 3, z: 'mid2:.4', c: 'X', col: 0xff2a50, d: -0.4, y: 0.2, v: 40, R: [[8, 2.6], [13, -2.4], [21, 0.6]], tr: 1, a: 2.62, r: 6, h: 1.4, look: [0.5, 1.2], f: 62 },
    w4: { m: 0, t: 2, z: 'old:.35', c: 'W', col: 0x0b2f86, d: 1.2, y: 0.25, st: -0.3, v: 38, a: 0.75, r: 5.6, h: 0.6, look: [-0.4, 1.3], f: 56 },
    w5: { m: 3, t: 1, z: 'uni:.4', c: 'A', col: 0xffa000, d: 0, y: 0.3, v: 44, a: 0.95, r: 6.4, h: 0.45, look: [0, 2.8], f: 60, up: [2.6, -0.8, 0.12] },
    w6: { m: 0, t: 2, z: 'port:.4', c: 'A', col: 0x101014, d: 0, y: 0, v: 0, a: 0.12, r: 4.6, h: 0.42, look: [0, 0.9], f: 54, roll: -4 },
    w7: { m: 6, t: 2, z: 'down:.3', c: 'G', d: 0.4, y: 0.1, v: 46, cops: [[8, -3.2, 3.14], [13, 2.8, 3.14], [-8, 3]], a: 2.8, r: 6.4, h: 1.0, look: [0, 1.4], f: 62 },
    w8: { m: 0, t: 3, z: 'bridge:.3', c: 'X', d: 1.4, y: 0, v: 48, R: near2, a: 2.86, r: 7.2, h: 1.5, look: [0, 2.2], f: 62, nos: 1 },
    w9: { m: 0, t: 1, z: 'sea:.55', c: 'C', col: 0xe8e8ee, d: 1.6, y: 0, v: 46, R: [[-8, -2.2], [-22, 2.8]], a: 0.5, r: 5.6, h: 0.55, look: [-0.9, 1.3], f: 58, ev: boomAt(0), n: 12 },
    w10: { m: 0, t: 2, z: 'neon:.35', c: 'X', col: 0xb00020, d: 0, y: 0, v: 0, a: -0.35, r: 4.8, h: 0.4, look: [0, 0.95], f: 54, roll: 4 },
    w11: { m: 6, t: 1, z: 'hwy:.4', c: 'L', col: 0x1a5cff, d: 0, y: 0.05, v: 50, cops: [[-7, -3.3], [-9, 3.2], [-15, 0]], a: 0.2, r: 6.2, h: 0.8, look: [0, 1.2], f: 62 },
    w12: { m: 0, t: 2, z: 'biz:.4', c: 'W', col: 0xff7a00, d: 0, y: 0, v: 46, R: near2, a: 2.9, r: 9, h: 4.2, look: [0, 2.4], f: 66, nos: 1 },
    w13: { m: 0, t: 1, z: 'down:.55', c: 'L', col: 0xffc400, d: 0, y: 0, v: 40, R: [[-3.4, -3.4], [-3.8, 3.5], [-9, -1.6], [-10, 2]], a: 0.0, r: 6.4, h: 0.55, look: [0, 1.15], f: 62 },
    w14: { m: 0, t: 3, w: 2, z: 'neon:.62', c: 'W', col: 0x0c0c10, d: 0, y: 0, v: 20, a: 0.25, r: 4.8, h: 0.42, look: [0, 1], f: 54, roll: -5 },
    city: { m: 0, t: 3, z: 'neon:.72', c: 'A', d: 0, y: 0, v: 0, hide: 1, a: 3.14, r: 6, h: 9, look: [0, 11], f: 60 },
    home: { m: 0, t: 3, z: 'neon:.6', c: 'L', col: 0xff3a10, d: 1.2, y: 0.05, v: 48, R: near2, a: 2.82, r: 6.4, h: 0.8, look: [-0.3, 1.5], f: 60, nos: 1 },
  } : { // открытые карты: at метр дороги, vw камера у дороги [метр, вбок, вверх, куда смотреть вперёд, вверх]
    les: {
      wood: { m: 0, t: 0, at: 900, c: 'G', d: 0, y: 0, v: 40, hide: 1, vw: [4900, -40, 26, 200, 0], f: 58 },
      w15: { m: 0, t: 0, at: 2300, c: 'C', d: 1, y: 0.06, v: 46, R: near2, a: 2.8, r: 6.4, h: 1.1, look: [-0.4, 1.6], f: 60 },
      w16: { m: 0, t: 1, at: 3650, c: 'G', d: 0, y: 0, v: 0, a: 0.55, r: 5.2, h: 0.55, look: [-0.3, 1.2], f: 60 },
      w17: { m: 3, t: 0, at: 12300, c: 'A', col: 0xffa000, d: 0, y: 0.25, v: 44, a: 0.8, r: 6.4, h: 0.5, look: [0, 2.7], f: 60, up: [2.5, -0.6, 0.15] },
      w18: { m: 0, t: 3, at: 6200, c: 'L', d: 1.2, y: 0.03, v: 48, R: [[-9, -1.8], [-24, 3], [-34, -3]], a: 0.36, r: 5.6, h: 0.5, look: [-0.6, 1.25], f: 56, ev: boomAt(0), n: 9 },
      w19: { m: 0, t: 2, at: 9000, c: 'X', col: 0x1a5cff, d: 0, y: 0, v: 0, a: 0.2, r: 4.7, h: 0.42, look: [0, 0.95], f: 54, roll: -4 },
    },
    sea: {
      sea: { m: 0, t: 0, at: 900, c: 'G', d: 0, y: 0, v: 40, hide: 1, vw: [420, 74, 18, 260, -6], f: 58 },
      w20: { m: 0, t: 0, at: 520, c: 'L', col: 0xffc400, d: 1, y: 0.05, v: 46, R: near2, a: 2.75, r: 6.6, h: 1.3, look: [-0.4, 1.8], f: 62 },
      w21: { m: 2, t: 0, at: 760, c: 'A', col: 0x7bd800, d: 0, y: 0.12, v: 40, R: [[7.5, -2.2, 0.5], [22, 3]], a: 2.5, r: 6.4, h: 1.1, look: [-0.8, 1.3], f: 58, ev: boomAt(0), n: 8 },
      w22: { m: 0, t: 1, at: 5650, c: 'X', col: 0xff2a50, d: 0, y: 0, v: 0, a: -0.6, r: 5.2, h: 0.6, look: [0.3, 1.3], f: 60 },
      w23: { m: 0, t: 3, at: 1960, c: 'G', d: 0.4, y: 0.05, v: 46, R: [[-7, -3.2], [-9, 3.2], [-15, 0]], a: 0.15, r: 6.2, h: 0.7, look: [0, 1.3], f: 62 },
      w24: { m: 0, t: 1, at: 1050, c: 'W', col: 0x0b2f86, d: 0, y: 0, v: 0, a: -0.4, r: 4.9, h: 0.45, look: [0, 0.98], f: 54, roll: 4 },
    },
    red: {
      canyon: { m: 0, t: 0, at: 900, c: 'G', d: 0, y: 0, v: 40, hide: 1, vw: [14790, -84, 24, 150, -4], f: 58 },
      w25: { m: 0, t: 0, at: 3300, c: 'W', col: 0xff7a00, d: 1, y: 0.06, v: 46, R: near2, a: 2.8, r: 7, h: 1.5, look: [0, 2.2], f: 62 },
      w26: { m: 3, t: 1, at: 9900, c: 'C', d: 0, y: 0.2, v: 44, a: 0.7, r: 6.4, h: 0.5, look: [0, 2.7], f: 60, up: [2.5, -0.55, 0.18] },
      w27: { m: 0, t: 3, at: 17200, c: 'A', col: 0xffa000, d: 1.2, y: 0.03, v: 48, R: [[-9, -1.8], [-24, 3], [-34, -3]], a: 0.36, r: 5.6, h: 0.5, look: [-0.6, 1.25], f: 56, ev: boomAt(0), n: 9 },
      w28: { m: 0, t: 2, at: 11200, c: 'L', d: 0, y: 0.04, v: 46, R: [[-5.2, -3.4], [-6, 3.5], [-12, 0.3]], a: 0.06, r: 6.4, h: 0.65, look: [0, 1.3], f: 60 },
      w29: { m: 0, t: 1, at: 2700, c: 'X', col: 0xb00020, d: 0, y: 0, v: 0, a: 0.3, r: 4.9, h: 0.42, look: [0, 1], f: 54, roll: -4 },
    },
    // новые трассы: пустой кадр места, по три точки на выбор (вторая и третья с цифрой в конце имени)
    ...Object.fromEntries(Object.entries({
      marina: [1, [1000, 40, 20, 260, -4], [300, 55, 15, 200, 6], [1950, 0, 6, 200, 8]],
      arch: [0, [1330, 0, 6, 140, 12], [1300, -14, 4, 150, 9], [3300, 16, 12, 220, 10]],
      ozero: [0, [784, 6, 8, 200, 3], [1900, 40, 20, 260, -4], [2874, 24, 14, 200, 0]],
      pereval: [1, [1601, -2, 10, 180, 0], [2300, 40, 24, 260, -4], [4803, 6, 8, 250, 5]],
      serpan: [0, [3700, 4, 15, 260, -4], [2400, 50, 30, 260, -8], [1250, 3, 7, 160, 8]],
      motel: [3, [1400, 26, 7, 70, 4], [1530, 12, 6, -70, 5], [1095, -4, 7, 80, 4]],
      tash: [3, [140, -12, 17, 360, 24], [2500, -34, 20, 320, 4], [4950, 0, 20, 320, 26], [7300, 26, 24, 300, 10]],
      fan: [0, [1690, -3, 4, 120, 4], [5150, 24, 14, 260, -6], [9300, 0, 7, 240, 6], [60, 0, 9, 400, 20]],
      dry: [3, [1300, -3, 5, 150, 3], [780, 0, 5, 130, 4], [5180, 2, 6, 160, 6], [7000, -2, 7, 180, 6]],
      salt: [3, [1205, 0, 6, 120, 9], [1300, -4, 8, 220, 8], [8160, 0, 9, 220, 8]],
    }).map(([id, [t, ...V]]) => [id, Object.fromEntries(V.map((vw, i) => [id + (i ? i + 1 : ''), { m: 0, t, at: 200, c: 'G', d: 0, y: 0, v: 40, hide: 1, vw, f: 58 }]))])),
  }[g.trk.land.id];
  const wait = () => new Promise(q => setTimeout(q, 0)), v3 = new T.Vector3();
  for (const [k, q] of Object.entries(K)) {
    if (only && !only.split(',').includes(k)) continue;
    try {
      let sd = 11; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
      if (q.col != null) g.OPT.sty[q.c] = { ...(g.OPT.sty[q.c] || {}), col: q.col };
      g.setCur(null); g.OPT.mode = q.m; g.OPT.laps = 3; g.OPT.tod = q.t; g.OPT.wet = q.w || 0; g.OPT.tr = q.tr ? 3 : 0; g.pickCar(idx(q.c)); g.UX.restyle?.(); g.start(); g.setCur(null); g.todSet(); for (let j = 0; j < 300; j++) g.advance(1 / 60);
      const P = g.P, s = q.gate ? (city ? 430 : 560) * ((g.RUN.gate || 0) + 1) + q.gate : q.at ?? zone(q.z), RR = q.cops || q.R || [];
      const put = () => { P.wr = null; P.dmg = 0; P.ghost = P.sh = 0; P.place(s, q.d); P.yaw += q.y; P.vx = Math.sin(P.yaw) * q.v; P.vz = Math.cos(P.yaw) * q.v; P.arm = []; P.steer = q.st || 0; g.riv.forEach((c, i) => { const r = RR[i] || [600 + i * 40, 2, 0]; c.wr = null; c.out = 0; if (q.cops) c.hid = i < RR.length ? 0 : 1; c.dmg = 0; c.sh = c.ghost = 0; c.arm = []; c.fcd = 99; c.rgT = 99; c.place((s + r[0] + L) % L, r[1]); c.yaw += r[2] || 0; c.v = q.v; }); };
      for (const e of g.AR.items || []) e.off = 9; put(); g.cc.init = 0; window.__nos = q.nos ? 1 : 0; if (q.nos) P.nos = 1; for (let j = 0; j < 26; j++) { g.advance(1 / 60); if (j < 20) put(); if (j % 6 == 5) { g.draw(); await wait(); } }
      if (q.nos) { P.nosOn = 1; P.nosM = 1; } q.ev?.(); for (let j = 0; j < (q.n || 0); j++) { g.advance(1 / 60); g.draw(); }
      const e = g.pv.root; g.advance(1e-5); if (q.nos) P.nosOn = 1;
      if (q.up) { e.position.y += q.up[0]; e.rotateZ(q.up[1]); e.rotateX(q.up[2]); } if (q.hide) e.visible = false; e.updateMatrixWorld(true);
      const w = P.yaw - q.y + q.a, base = e.position.y - (q.up?.[0] || 0), rx = Math.cos(w), rz = -Math.sin(w), l = q.look, cam = q.vw ? () => { const X = g.trk, at = m => ((Math.round(m / X.ds) % X.N) + X.N) % X.N, [s, d, h, u, up] = q.vw, i = at(s), j = at(s + u); g.cam.up.set(0, 1, 0); g.cam.position.set(X.x[i] + X.tz[i] * d, X.y[i] + h, X.z[i] - X.tx[i] * d); g.cam.lookAt(X.x[j], X.y[j] + up, X.z[j]); g.cam.fov = q.f; g.cam.clearViewOffset(); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true); const m = g.cam.matrixWorld.elements; g.W.update(g.cam.position, -m[8], -m[10]); g.SK?.flush?.(); } : () => { g.cam.up.set(0, 1, 0); g.cam.position.set(e.position.x + Math.sin(w) * q.r, base + q.h, e.position.z + Math.cos(w) * q.r); v3.set(e.position.x + rx * l[0], base + l[1], e.position.z + rz * l[0]); if (q.hide) v3.set(e.position.x - Math.sin(w) * 60, base + l[1], e.position.z - Math.cos(w) * 60); g.cam.lookAt(v3); g.cam.rotateZ(((q.roll || 0) * Math.PI) / 180); g.cam.fov = q.f; g.cam.clearViewOffset(); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true); };
      cam(); g.post.first = true; for (let j = 0; j < (q.vw ? 26 : 12); j++) { if (q.vw) cam(); g.draw(); if (j % 4 == 3) await wait(); } g.draw(); x.drawImage(cv, 0, 0); jpg.push(k + ' ' + S.toDataURL('image/jpeg', 0.93)); e.visible = true;
    } catch (er) { out.push(k + ': ' + er.stack.slice(0, 300)); }
  }
  if (big) { for (const [k, d] of DW) Object.defineProperty(window, k, d); dispatchEvent(new Event('resize')); }
  Math.random = rnd; S.remove(); window.requestAnimationFrame = raf; g.OPT.line = 1; return { ok: !out.length, out, есть: Object.keys(K).length, jpg };
})();
