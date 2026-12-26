// Съёмка вступления: короткие кадры на четырёх картах, замедления прямо в игре, камера кругом, в упор и пролётом. args: "город;только эти кадры через запятую (пусто все);снимок каждые N кадров вместо видео"
// Пишет check/film/t_<имя кадра>.ivf (VP9, 60 в секунду), дальше tools/film/trail.py режет под музыку, ставит слова, звук и кладёт game/assets/film/intro.webm. Карта ставится параметром all.ps1 («имя@1|trail.js|les»)
(async () => {
  const g = __g, [name, only, still] = (window.__args || 'city').split(';'), fps = 60, cv = document.getElementById('gl'), T = g.trk, L = T.L, out = [], bad = [], P = g.P;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.93;
  g.OPT.line = 0; g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id);
  const raf = window.requestAnimationFrame, rnd = Math.random; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150)); g.PF.start(0, 0); if (g.HU?.gl) g.HU.gl.draw = () => {};
  const S = document.createElement('div'); S.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000'; document.body.append(S); const ST = document.createElement('style'); ST.textContent = still ? 'body > *:not(canvas) { visibility: hidden !important }' : ''; document.head.append(ST);
  const V3 = g.T.Vector3, G = T.gr, city = !!T.free, Z = q => { if (typeof q == 'number') return q; if (/^r\d/.test(q)) return T.ramps[+q.slice(1) % T.ramps.length].s; const [k, u] = q.split(':'); let a = G.zs0(k), b = G.zs1(k); if (b < a) b += L; return (a + (b - a) * u) % L; };
  const at = (m, d = 0, h = 0) => { m = ((m % L) + L) % L; const a = m / T.ds, i = Math.floor(a) % T.N, j = (i + 1) % T.N, u = a - Math.floor(a), k = A => A[i] + (A[j] - A[i]) * u, tx = k(T.tx), tz = k(T.tz); const p = new V3(k(T.x) + tz * d, k(T.y) + h, k(T.z) - tx * d); if (g.W.hAt && !city) p.y = Math.max(p.y, g.W.hAt(p.x, p.z) + 0.35); return p; };
  const loc = (o, a) => o.localToWorld(new V3(...a)), mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u), ez = u => u * u * (3 - 2 * u), lp = (q, u) => (typeof q == 'number' ? q : q[0] + (q[1] - q[0]) * u);
  // скорость времени по ходу кадра: [[доля, скорость], …], между точками плавно
  const pace = (W, u) => { if (!W) return 1; let i = 0; while (i < W.length - 1 && u > W[i + 1][0]) i++; const a = W[i], b = W[Math.min(i + 1, W.length - 1)]; return b === a ? a[1] : a[1] + (b[1] - a[1]) * ez((u - a[0]) / (b[0] - a[0])); };
  const pack = [[9, -3.2], [17, 3.1], [-9, 2.8], [-16, -2.6], [30, 0.5], [44, -3], [-26, 1]], tail = [[-10, 3], [-17, -2.8], [-25, 2], [-33, -2], [-41, 3], [-50, 0], [-60, -3]], solo = [[-90, 0], [-100, 2], [-110, -2], [-120, 0], [-130, 2], [-140, -2], [-150, 0]], duel = [[1.5, 3.4], [-16, -2.6], [22, -3], [-28, 2], [34, 2], [-40, 0], [52, 0]], ahead = [[24, -1.2], [36, 2.6], [47, -3], [-12, 3], [60, 1], [-22, -3], [74, 0]];
  const riv = i => g.riv[i], boom = (i, vy = 7) => { const c = riv(i); if (!c || c.wr) return; const p = g.views()[c.vi + 1].root.position; g.wreckCar(c, vy, 5, 1); g.blast(p.x, p.y + 0.4, p.z, 12, 1.2); }, use = (c, k, back, tg) => { c.arm = [k]; c.mag = 0; g.AR.fire(c, back ? 1 : 0, tg, 0); };
  // кадр: s метр (или «зона:доля», «r3» трамплин), t секунд записи, v скорость, c машина, r расстановка, tod время суток, w скорость времени, f объектив, roll наклон, sh дрожь
  // камера: car [[откуда],[куда]] и look от машины; road от дороги; fol от дороги возле машины; orb вокруг машины [угол, угол], R, h, ly; fix стоит у дороги [метр, вбок, вверх] и провожает машину; n: вокруг соперника номер n; ev(номер кадра)
  const lamp = (a, R, c) => { const p = loc(g.pv.root, a); g.FXL.glow(p.x, p.y, p.z, R, c); }, nos = { all: () => (P.nx = 1, P.nos = 1) };
  const FILM = {
    city: { tod: 3, car: 'C', shots: {
      wheel: { s: 'neon:.2', grid: 1, t: 1.6, r: solo, car: [[[2.3, 0.42, 2.3], [2.0, 0.4, 1.75]], [[0.6, 0.36, 1.2], [0.6, 0.36, 1.25]]], f: [34, 26], all: () => (g.pv.fire = 1.2), lit: () => { lamp([2.7, 1.3, 2.6], 4.4, [5.5, 4.8, 5.4]); lamp([1.9, 0.2, 0.1], 2.4, [6, 1.2, 5]); } },
      pipe: { s: 'neon:.2', grid: 1, t: 1.6, r: solo, car: [[[-1.3, 0.5, -4.1], [-0.4, 0.46, -3.5]], [[0.1, 0.5, -1.5], [0.1, 0.5, -1.5]]], f: [38, 32], all: i => { if (i % 9 < 5) g.pv.fire = 2.4; } },
      eyes: { s: 'neon:.2', grid: 1, t: 1.8, r: solo, car: [[[1.9, 0.55, 5.2], [0.9, 0.5, 3.6]], [[0.1, 0.6, 1.4], [0, 0.6, 1.4]]], f: [38, 30] },
      go: { s: 'neon:.25', t: 1.6, v: 4, r: pack, c: 'C', car: [[[-2.9, 0.4, -3.4], [-3.4, 0.6, -5.2]], [[0, 0.5, 0.4], [0, 0.6, 1]]], f: [58, 66], sh: 0.02, all: nos.all, off: 0 },
      word: { s: 'down:.3', t: 1.6, v: 56, r: pack, road: [[[-26, 5, 42], [96, 0, 6]], [[120, 0, 2], [230, 0, 7]]], f: [66, 54], roll: [-0.18, 0.02] },
      nitro: { s: 'neon:.6', t: 1.5, v: 62, r: ahead, car: [[[0.9, 0.8, -4.6], [-0.7, 1.2, -6.4]], [[0, 0.9, 6], [0, 0.8, 8]]], f: [58, 84], sh: 0.035, all: nos.all },
      hit: { s: 'neon:.64', t: 2.2, v: 52, r: ahead, w: [[0, 1], [0.22, 1], [0.34, 0.16], [0.8, 0.2], [1, 1]], n: 0, orb: [0.5, 1.5], R: [9, 7.5], h: [1.3, 2.2], ly: 1.2, f: [52, 46], ev: { 18: () => boom(0, 8.5) } },
      pass: { s: 'bridge:.2', tod: 1, t: 1.4, v: 64, r: pack, fix: [66, 5.4, 0.7], f: [62, 40], sh: 0.03, all: nos.all },
      jump: { lk: [5, 3.4, 3], s: 'r16', o: -50, t: 2.2, v: 62, r: solo, w: [[0, 1], [0.2, 1], [0.32, 0.2], [0.82, 0.2], [1, 1]], orb: [2.5, 0.6], R: [7.4, 6.2], h: [1.0, 0.7], ly: 0.7, f: [56, 48], ramp: 1 },
      jump2: { s: 'r27', o: -50, t: 2.2, v: 62, r: solo, w: [[0, 1], [0.2, 1], [0.32, 0.2], [0.82, 0.2], [1, 1]], orb: [2.5, 0.6], R: [7.4, 6.2], h: [1.0, 0.7], ly: 0.7, f: [56, 48], ramp: 1 },
      jump3: { s: 'r5', o: -50, t: 2.2, v: 62, r: solo, w: [[0, 1], [0.2, 1], [0.32, 0.2], [0.82, 0.2], [1, 1]], orb: [-2.5, -0.6], R: [7.4, 6.2], h: [1.0, 0.7], ly: 0.7, f: [56, 48], ramp: 1 },
      gt3: { s: 'down:.55', tod: 1, c: 'gt3', t: 1, v: 50, r: solo, orb: [0.9, 0.35], R: [6.4, 5.2], h: [0.9, 0.7], ly: 0.55, f: [40, 36] },
      r34: { s: 'neon:.4', c: 'r34', t: 1, v: 50, r: solo, orb: [2.5, 3.5], R: [6.6, 5.6], h: [1.1, 0.8], ly: 0.6, f: [42, 38], all: nos.all },
      W: { s: 'down:.4', c: 'W', t: 1, v: 54, r: solo, car: [[[0.5, 0.4, 5.6], [-0.6, 0.5, 4.2]], [[0, 0.6, 0], [0, 0.6, 0]]], f: [40, 36] },
      back: { s: 'neon:.44', t: 1.8, v: 54, r: tail, car: [[[1.5, 1.2, 6.6], [-1.3, 1.0, 5.6]], [[0, 0.9, -4], [0, 0.9, -5]]], f: [60, 54], sh: 0.02, ev: { 8: () => use(riv(0), 0, 0, P), 20: () => use(riv(1), 11, 0, P), 52: () => boom(0) } },
      hero: { s: 'neon:.3', t: 3, v: 50, r: tail, w: [[0, 1], [0.3, 0.4], [1, 0.25]], car: [[[2.6, 0.5, 8.4], [0.5, 0.42, 4.7]], [[0, 0.65, 0], [0, 0.62, 0.4]]], f: [44, 36], ev: { 30: () => boom(0, 9), 46: () => boom(1, 8), 70: () => boom(2, 9) } } } },
    les: { tod: 0, car: 'r34', shots: {
      word: { s: 4560, t: 1.6, v: 58, r: pack, road: [[[10, 30, 46], [120, 9, 24]], [[150, -4, 3], [270, 0, 2]]], f: [66, 54], roll: [0.2, -0.02] },
      pass: { s: 6050, t: 1.4, v: 62, r: pack, fix: [64, -5.8, 0.5], f: [60, 38], sh: 0.03 },
      swarm: { s: 9100, t: 1.8, v: 54, r: ahead, car: [[[1.5, 1.6, -6.4], [-0.9, 1.3, -5.4]], [[0, 1, 12], [0, 1, 14]]], f: [60, 68], sh: 0.02, ev: { 10: () => use(P, 11, 0), 60: () => boom(0), 74: () => boom(1) } },
      f40: { s: 13060, c: 'f40', t: 1, v: 52, r: solo, orb: [-0.8, -0.2], R: [6.2, 5], h: [0.8, 0.6], ly: 0.55, f: [42, 38] },
      hoon: { s: 19300, c: 'hoon', t: 1, v: 48, r: solo, car: [[[-2.6, 0.5, 3.4], [-2.3, 0.6, 2.2]], [[0, 0.6, 0.6], [0, 0.6, 0.4]]], f: [50, 46] },
      gall: { s: 4700, c: 'gall', t: 1, v: 52, r: solo, orb: [3.6, 2.7], R: [6.4, 5.4], h: [1.2, 0.8], ly: 0.6, f: [44, 38] },
      fly: { s: 'r4', o: -36, t: 2.2, v: 58, r: solo, w: [[0, 1], [0.2, 1], [0.32, 0.18], [0.82, 0.2], [1, 1]], orb: [-2.4, -0.7], R: [7.2, 6], h: [0.8, 0.5], ly: 0.7, f: [58, 50], ramp: 1 } } },
    sea: { tod: 0, car: 'L', shots: {
      word: { s: 420, t: 1.6, v: 58, r: pack, road: [[[-20, 66, 34], [110, 22, 7]], [[130, 0, 2], [250, -4, 3]]], f: [66, 54], roll: [-0.22, 0.02] },
      duel: { s: 15100, t: 1.6, v: 54, r: duel, car: [[[-3.4, 0.6, 4.4], [-3, 0.7, 2.6]], [[1.4, 0.6, -0.4], [1.4, 0.6, 0]]], f: [52, 46], sh: 0.015 },
      ram: { s: 9990, t: 2, v: 56, r: ahead, w: [[0, 1], [0.35, 1], [0.45, 0.2], [0.85, 0.22], [1, 1]], n: 0, orb: [-0.4, -1.4], R: [8.6, 7.6], h: [1.1, 2.4], ly: 1.2, f: [54, 46], ev: { 30: () => boom(0, 9.5) } },
      comet: { s: 7480, t: 1.7, v: 60, r: ahead, car: [[[-1.2, 1, 6.8], [1.6, 1.4, 5.4]], [[0, 0.7, -2], [0, 0.7, -2]]], f: [62, 56], sh: 0.03, ev: { 6: () => use(P, 12, 0) } },
      agera: { s: 2220, tod: 1, c: 'agera', t: 1, v: 54, r: solo, orb: [0.7, 0.1], R: [6.4, 5], h: [0.7, 0.6], ly: 0.5, f: [42, 38] },
      nsx: { s: 9330, c: 'nsx', t: 1, v: 52, r: solo, orb: [-2.2, -3.1], R: [6.4, 5.6], h: [1, 0.8], ly: 0.6, f: [44, 40], all: nos.all } } },
    red: { tod: 1, car: 'G', shots: {
      word: { s: 2900, t: 1.6, v: 58, r: pack, road: [[[-20, 26, 36], [116, 8, 6]], [[140, 0, 3], [260, 0, 9]]], f: [66, 54], roll: [0.2, -0.02] },
      drg: { s: 14540, t: 2, v: 54, r: ahead, car: [[[-1.8, 1.9, -7.4], [1.2, 1.5, -6]], [[0, 1.2, 14], [0, 1.4, 18]]], f: [62, 70], sh: 0.03, ev: { 8: () => use(P, 15, 0) } },
      pass: { s: 900, t: 1.4, v: 64, r: pack, fix: [68, 5.6, 0.45], f: [60, 36], sh: 0.03 },
      p1gtr: { s: 18100, c: 'p1gtr', t: 1, v: 54, r: solo, car: [[[2.8, 0.6, 3.6], [2.4, 0.5, 2.4]], [[0, 0.6, 0.4], [0, 0.6, 0.2]]], f: [48, 44] },
      cent: { s: 16820, c: 'cent', t: 1, v: 54, r: solo, orb: [0.2, -0.6], R: [6.6, 5.2], h: [0.7, 0.9], ly: 0.55, f: [42, 38] },
      net: { s: 3400, t: 1.9, v: 54, r: ahead, w: [[0, 1], [0.3, 1], [0.42, 0.2], [0.85, 0.24], [1, 1]], n: 0, orb: [2.6, 1.7], R: [9, 8], h: [0.7, 1.6], ly: 1.3, f: [54, 46], ev: { 24: () => boom(0, 10) } } } },
  }[name];
  let q0 = 0; const idx = c => g.CARS.findIndex(q => q.id == c);
  for (const q in FILM.shots) {
    q0++; if (only && !only.split(',').includes(q)) continue;
    const s = FILM.shots[q], m0 = Z(s.s), tod = s.tod ?? FILM.tod, R = s.r || solo; let sd = 77 + q0 * 31; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
    const ci = idx(s.c || FILM.car); if (ci < 0 || !(await g.need(ci))) { bad.push('нет машины ' + s.c); continue; }
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.wet = 0; g.OPT.tod = tod; g.OPT.lvl = 1; g.pickCar(ci); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.(); for (let i = 0; i < 40 && g.garBusy?.(); i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 900));
    const V = s.v || 45, d0 = s.ramp ? T.ramps[+s.s.slice(1) % T.ramps.length].d : 0, c0 = (((m0 + (s.o ?? (s.road ? 56 : 0))) % L) + L) % L;
    const set = () => { P.wr = null; P.dmg = 0; P.ghost = 0; P.arm = []; P.place(c0, d0); g.riv.forEach((c, i) => { const [a, d] = R[i % 7]; c.wr = null; c.dmg = 0; c.sh = 0; c.ghost = 0; c.place(c0 + a, d); c.arm = []; c.fcd = 99; }); };
    for (let i = 0; i < 60; i++) g.advance(1 / 60); set();
    if (!s.grid) {
      for (let i = 0; i < 1500 && g.st != 'race'; i++) g.advance(1 / 60);
      g.riv.forEach((c, i) => { const [a, d] = R[i % 7]; c.place(c0 + a, d); c.v = V; c.fcd = 99; }); P.vx = Math.sin(P.yaw) * V; P.vz = Math.cos(P.yaw) * V;
    }
    g.cc.init = 0; g.post.first = true; g.advance(1 / 60); if (Math.abs(P.s - c0) > 200 && Math.abs(P.s - c0) < L - 200) bad.push(`кадр ${q}: машину вернули на ${Math.round(P.s)} м вместо ${Math.round(c0)}`);
    const F = Math.round(s.t * fps), chunks = []; let bytes = 0, enc = null, lk = null;
    if (!still) { enc = new VideoEncoder({ output: c => { const b = new Uint8Array(c.byteLength); c.copyTo(b); chunks.push([c.timestamp, b]); bytes += b.length; }, error: e => bad.push('кодер: ' + e.message) }); enc.configure({ codec: 'vp09.00.51.08', width: cv.width & ~1, height: cv.height & ~1, bitrate: 90e6, framerate: fps, latencyMode: 'quality' }); }
    const pre = s.pre ?? 16; for (let i = 0; i < pre; i++) { s.all?.(i); g.advance(1 / 60); if (i > pre - 8) { g.post.first = i == pre - 7; g.draw(); } }
    const cam = g.cam; let tm = 0, X = null;
    for (let i = 0; i < F; i++) {
      const u = i / (F - 1), e = ez(u), f = s.f ? lp(s.f, e) : 50, w = pace(s.w, u); s.ev?.[i]?.(); s.all?.(i); g.advance(w / fps); tm += w / fps; g.riv.forEach(c => (c.fcd = 99));
      const c = s.n != null ? riv(s.n) : P, o = s.n != null ? g.views()[c.vi + 1].root : g.pv.root; o.updateMatrixWorld(true); let p, l;
      if (s.road) { p = at(m0 + lp([s.road[0][0][0], s.road[0][1][0]], u), lp([s.road[0][0][1], s.road[0][1][1]], u), lp([s.road[0][0][2], s.road[0][1][2]], e)); const b = mix(...s.road[1], u); l = at(m0 + b[0], b[1], b[2]); }
      else if (s.fix) { p = X ||= at(c0 + s.fix[0], s.fix[1], s.fix[2]); l = o.position.clone(); l.y += 0.6; }
      else if (s.orb) { const y = Math.atan2(c.vx || Math.sin(c.yaw || 0), c.vz || Math.cos(c.yaw || 0)); X ??= y; const a = X + lp(s.orb, e), r = lp(s.R, e); l = o.position.clone(); l.y += s.ly ?? 0.6; p = o.position.clone(); p.x += Math.sin(a) * r; p.z += Math.cos(a) * r; p.y += lp(s.h, e); const h = at(c.s ?? P.s, 0, 0.35).y; if (!city) p.y = Math.max(p.y, g.W.hAt ? g.W.hAt(p.x, p.z) + 0.35 : h); }
      else { p = loc(o, mix(...s.car[0], e)); l = loc(o, mix(...s.car[1], e)); }
      const a = (s.sh ?? 0.008) * 1; s.lit?.(i); if (tod == 3 && !s.lit && !s.road && s.n == null) { const y = P.yaw, X = o.position; const q = p.clone().sub(X).setY(0).normalize(); g.FXL.glow(X.x + q.x * 3.6, X.y + 1.9, X.z + q.z * 3.6, s.lk ? 7 : 5.2, (s.lk || [1.5, 1.25, 1.5])); } p.x += Math.sin(tm * 47) * a * 0.6; p.y += Math.sin(tm * 61) * a + Math.sin(tm * 23) * a * 0.7; l.y += Math.sin(tm * 53 + 1) * a * 0.8; l.x += Math.sin(tm * 41 + 2) * a * 0.8;
      cam.up.set(0, 1, 0); cam.position.copy(p); cam.lookAt(l); if (s.roll) cam.rotateZ(lp(s.roll, e)); cam.fov = f; cam.near = 0.08; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      { const E = cam.matrixWorld.elements; g.W.update?.(cam.position, -E[8], -E[10]); }
      if (i == 0) g.post.first = true; g.draw(); if (i == 0) for (let k = 0; k < 5; k++) { g.post.first = k == 0; g.draw(); }
      if (still) { if (i % +still == 0) { S.style.display = 'none'; await snap(`check/shots/t_${name}_${q}_${String(i).padStart(3, '0')}.jpg`); S.style.display = ''; } }
      else { const vf = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / fps) }); enc.encode(vf, { keyFrame: i % 60 == 0 }); vf.close(); while (enc.encodeQueueSize > 3) await new Promise(r => setTimeout(r, 1)); }
      if (i % 6 == 0) await new Promise(r => setTimeout(r, 0));
    }
    if (!still) {
      await enc.flush(); enc.close(); window.__raw = ''; const nm = `film/t_${name}_${q}.ivf`;
      const H = new Uint8Array(32), D = new DataView(H.buffer), w = (o, t) => [...t].forEach((c, i) => (H[o + i] = c.charCodeAt(0))); w(0, 'DKIF'); D.setUint16(6, 32, true); w(8, 'VP90'); D.setUint16(12, cv.width & ~1, true); D.setUint16(14, cv.height & ~1, true); D.setUint32(16, fps, true); D.setUint32(20, 1, true); D.setUint32(24, chunks.length, true);
      const parts = [H]; chunks.forEach(([, b], i) => { const h = new Uint8Array(12), d = new DataView(h.buffer); d.setUint32(0, b.length, true); d.setUint32(4, i, true); parts.push(h, b); });
      const all = new Uint8Array(await new Blob(parts).arrayBuffer()), N = 6e6;
      for (let o = 0; o < all.length; o += N) { let t = ''; const b = all.subarray(o, o + N); for (let k = 0; k < b.length; k += 32768) t += String.fromCharCode(...b.subarray(k, k + 32768)); window.__raw = btoa(t); await snap('file:' + nm); }
      out.push(`${q}: ${chunks.length} кадров, ${(bytes / 1e6).toFixed(1)} МБ`);
    } else out.push(q);
    Math.random = rnd;
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: !bad.length, out, плохо: bad, кадр: cv.width + 'x' + cv.height };
})();
