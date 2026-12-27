// Съёмка роликов: настоящая гонка по кадрам, камера по сценарию, без приборов. args: "имя ролика;кадров в секунду;только эти планы через запятую (пусто все);снимок каждые N кадров вместо видео"
// Пишет check/film/<имя>_<план>.ivf (VP9), дальше tools/film/make.py сжимает, клеит и кладёт в game/assets/film. Нужная карта ставится setmap.js. Размер окна это размер кадра
(async () => {
  const g = __g, [name, fps_, only, still] = (window.__args || 'red;60').split(';'), fps = +(fps_ || 60), cv = document.getElementById('gl'), T = g.trk, L = T.L, out = [], bad = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.93;
  const raf = window.requestAnimationFrame, rnd = Math.random; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150)); g.PF.start(0, 0); if (g.HU?.gl) g.HU.gl.draw = () => {};
  const S = document.createElement('div'); S.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000'; document.body.append(S); const ST = document.createElement('style'); ST.textContent = still ? 'body > *:not(canvas) { visibility: hidden !important }' : ''; document.head.append(ST);
  const V3 = g.T.Vector3, G = T.gr, city = !!T.free, idx = c => g.CARS.findIndex(q => q.id == c);
  const Z = q => { if (typeof q == 'number') return q; const [k, u] = q.split(':'); let a, b; if (city) { a = G.zs0(k); b = G.zs1(k); if (b < a) b += L; } return (a + (b - a) * u) % L; };
  // точка у дороги: метр, вбок (плюс влево), вверх от дороги
  const at = (m, d = 0, h = 0) => { m = ((m % L) + L) % L; const a = m / T.ds, i = Math.floor(a) % T.N, j = (i + 1) % T.N, u = a - Math.floor(a), k = A => A[i] + (A[j] - A[i]) * u, tx = k(T.tx), tz = k(T.tz); const p = new V3(k(T.x) + tz * d, k(T.y) + h, k(T.z) - tx * d); if (g.W.hAt && !city) p.y = Math.max(p.y, g.W.hAt(p.x, p.z) + 0.9); return p; };
  const car = (o, a) => o.localToWorld(new V3(...a)), mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u), ez = u => u * u * (3 - 2 * u);
  // план: s метр старта, t секунд, v скорость, r расстановка соперников [вперёд, вбок], pre секунд разгона до съёмки,
  // road: [[откуда: вперёд, вбок, вверх],[куда]] с точкой взгляда look [[...],[...]] от метра старта (дрон, стойка); car: то же, но от машины игрока; riv: от соперника номер n; f объектив [начало, конец]; ev(номер кадра)
  const pack = [[9, -3.2], [17, 3.1], [-9, 2.8], [-16, -2.6], [30, 0.5], [44, -3], [-26, 1]], side = [[16, -3.2], [25, 3.1], [36, -1], [-30, 2.8], [-36, -2.6], [-44, 1], [-52, -3]], tail = [[-10, 3], [-17, -2.8], [-25, 2], [-33, -2], [-41, 3], [-50, 0], [-60, -3]], boom = i => { const c = g.riv[i]; if (!c || c.wr) return; const p = g.views()[c.vi + 1].root.position; g.wreckCar(c, 7, 5, 1); g.blast(p.x, p.y + 0.4, p.z, 12, 1.2); };
  const FILM = {
    les: { car: 'C', tod: 0, shots: [
      { s: 4560, t: 3.4, v: 44, r: pack, road: [[[20, 34, 30], [150, 18, 13]], [[170, -4, 3], [330, 0, 4]]], f: [52, 46] },
      { s: 6050, t: 2.6, v: 46, r: pack, car: [[[3.2, 0.62, 3.4], [2.9, 0.75, 2.1]], [[0, 0.55, -0.4], [0, 0.6, 0.2]]], f: [48, 44] },
      { s: 13060, t: 3, v: 46, r: pack, road: [[[-30, 40, 46], [100, 30, 30]], [[140, 0, 0], [270, 0, 0]]], f: [52, 48] },
      { s: 9100, t: 2.6, v: 45, r: tail, car: [[[-1.6, 1.0, 7.4], [1.8, 0.75, 6.2]], [[0, 0.7, -3], [0, 0.7, -3]]], f: [52, 48], ev: { 50: () => boom(1) } },
      { s: 19300, t: 3, v: 46, r: pack, road: [[[60, -26, 18], [170, -14, 9]], [[210, 4, 1], [360, 2, 1]]], f: [50, 44] } ] },
    sea: { car: 'L', tod: 0, shots: [
      { s: 420, t: 3.2, v: 44, r: pack, road: [[[-10, 62, 24], [130, 34, 11]], [[170, 0, 3], [330, -4, 3]]], f: [54, 48] },
      { s: 9990, t: 3, v: 46, r: pack, road: [[[20, 62, 22], [170, 44, 12]], [[190, 0, 0], [330, 0, 1]]], f: [54, 48] },
      { s: 9330, t: 2.6, v: 48, r: tail, car: [[[0.8, 1.15, 7.6], [-1.6, 0.8, 5.6]], [[0, 0.7, -3], [0, 0.7, -2]]], f: [54, 48] },
      { s: 15100, t: 2.6, v: 46, r: side, car: [[[-3.1, 0.62, 3.6], [-2.9, 0.75, 2]], [[0, 0.6, -0.4], [0, 0.6, 0.2]]], f: [48, 44], ev: { 70: () => boom(3) } },
      { s: 2220, t: 3.2, v: 46, r: pack, tod: 1, road: [[[20, 74, 12], [160, 52, 22]], [[170, 0, 0], [320, 0, 2]]], f: [54, 48] },
      { s: 7480, t: 3.2, v: 46, r: pack, road: [[[-30, 34, 44], [110, 18, 26]], [[150, 14, 0], [300, 10, 0]]], f: [54, 48] } ] },
    red: { car: 'G', tod: 1, shots: [
      { s: 2900, t: 3.4, v: 46, r: pack, road: [[[-20, 30, 34], [150, 12, 12]], [[190, 0, 4], [330, 0, 8]]], f: [54, 48] },
      { s: 900, t: 2.6, v: 48, r: pack, car: [[[3.2, 0.6, 3.6], [2.9, 0.75, 2]], [[0, 0.55, -0.4], [0, 0.6, 0.2]]], f: [48, 44] },
      { s: 14540, t: 3, v: 46, r: pack, road: [[[30, 44, 14], [170, 30, 22]], [[160, 0, 0], [300, 0, 0]]], f: [52, 46] },
      { s: 16820, t: 2.6, v: 44, r: tail, car: [[[-1.4, 1.1, 7.6], [1.7, 0.8, 6]], [[0, 0.7, -3], [0, 0.7, -3]]], f: [54, 48], ev: { 60: () => boom(1) } },
      { s: 18100, t: 3.2, v: 46, r: pack, road: [[[40, -28, 12], [170, -12, 7]], [[230, 0, 8], [380, 0, 10]]], f: [52, 44] } ] },
    city: { car: 'C', tod: 3, shots: [
      { s: 'down:.3', t: 3.2, v: 44, r: pack, road: [[[-10, 3, 30], [130, 0, 9]], [[170, 0, 6], [330, 0, 10]]], f: [56, 50] },
      { s: 'neon:.3', t: 2.8, v: 46, r: side, car: [[[3.1, 0.6, 3.6], [2.9, 0.75, 2]], [[0, 0.55, -0.4], [0, 0.6, 0.2]]], f: [48, 44] },
      { s: 'bridge:.1', t: 3, v: 46, r: pack, tod: 1, road: [[[-30, 40, 16], [120, 26, 9]], [[130, 0, 2], [260, 0, 4]]], f: [54, 48] },
      { s: 'neon:.65', t: 2.6, v: 46, r: pack, car: [[[-1.5, 1.05, 7.4], [1.7, 0.8, 6]], [[0, 0.7, -3], [0, 0.7, -3]]], f: [54, 48], ev: { 55: () => boom(2) } },
      { s: 'sea:.35', t: 3, v: 46, r: pack, tod: 1, road: [[[10, 9, 8], [140, 5, 4]], [[190, 0, 3], [330, 0, 5]]], f: [54, 46] } ] },
    tash: { car: 'C', tod: 1, shots: [
      { s: 1240, t: 3.2, v: 44, r: pack, road: [[[-20, 8, 30], [130, 3, 10]], [[170, 0, 4], [330, 0, 8]]], f: [54, 48] },
      { s: 2700, t: 2.8, v: 46, r: side, car: [[[3.1, 0.6, 3.6], [2.9, 0.75, 2]], [[0, 0.55, -0.4], [0, 0.6, 0.2]]], f: [48, 44] },
      { s: 4900, t: 3, v: 46, r: pack, tod: 3, road: [[[-30, 22, 40], [120, 10, 16]], [[150, 0, 4], [310, 0, 12]]], f: [54, 48] },
      { s: 5900, t: 2.6, v: 46, r: pack, tod: 3, car: [[[-1.5, 1.05, 7.4], [1.7, 0.8, 6]], [[0, 0.7, -3], [0, 0.7, -3]]], f: [54, 48], ev: { 55: () => boom(2) } },
      { s: 7000, t: 3.2, v: 46, r: pack, tod: 2, road: [[[-40, 30, 46], [120, 14, 24]], [[160, 0, 0], [320, 0, 8]]], f: [54, 48] } ] },
    fan: { car: 'r34', tod: 0, shots: [
      { s: 9500, t: 3.2, v: 44, r: pack, road: [[[-20, -40, 58], [140, -12, 30]], [[170, 0, 2], [330, 0, 6]]], f: [54, 48] },
      { s: 3500, t: 2.6, v: 40, r: pack, car: [[[3.2, 0.6, 3.6], [2.9, 0.75, 2]], [[0, 0.55, -0.4], [0, 0.6, 0.2]]], f: [48, 44] },
      { s: 2700, t: 3.2, v: 42, r: pack, road: [[[-20, 4, 24], [130, 0, 9]], [[150, 0, 4], [300, 0, 9]]], f: [54, 48] }, // камера упирается в скалу: в ролик не идёт (make.py)
      { s: 6600, t: 2.6, v: 44, r: tail, car: [[[-1.4, 1.1, 7.6], [1.7, 0.8, 6]], [[0, 0.7, -3], [0, 0.7, -3]]], f: [54, 48], ev: { 60: () => boom(1) } },
      { s: 5040, t: 3.4, v: 44, r: pack, road: [[[20, 70, 18], [150, 48, 26]], [[170, 0, -2], [280, 0, 0]]], f: [54, 48] } ] },
    dry: { car: 'gtr', tod: 1, shots: [
      { s: 900, t: 3.2, v: 44, r: pack, road: [[[-20, 26, 30], [140, 10, 14]], [[170, 0, 3], [330, 0, 6]]], f: [54, 48] },
      { s: 3300, t: 2.6, v: 46, r: side, car: [[[-3.1, 0.62, 3.6], [-2.9, 0.75, 2]], [[0, 0.6, -0.4], [0, 0.6, 0.2]]], f: [48, 44] },
      { s: 2100, t: 3.2, v: 46, r: pack, tod: 2, road: [[[-20, 34, 44], [140, 18, 24]], [[180, 0, 0], [340, 0, 6]]], f: [54, 48] },
      { s: 4700, t: 2.6, v: 46, r: pack, tod: 3, car: [[[-1.5, 1.05, 7.4], [1.7, 0.8, 6]], [[0, 0.7, -3], [0, 0.7, -3]]], f: [54, 48], ev: { 55: () => boom(2) } },
      { s: 5700, t: 3.2, v: 46, r: pack, road: [[[-10, -28, 34], [150, -14, 14]], [[180, 0, 2], [340, 0, 8]]], f: [54, 48] } ] },
    salt: { car: 'agera', tod: 0, shots: [
      { s: 1400, t: 3.2, v: 46, r: pack, road: [[[-20, 40, 34], [150, 16, 12]], [[190, 0, 3], [350, 0, 8]]], f: [54, 48] },
      { s: 2900, t: 2.6, v: 48, r: pack, car: [[[3.2, 0.6, 3.6], [2.9, 0.75, 2]], [[0, 0.55, -0.4], [0, 0.6, 0.2]]], f: [48, 44] },
      { s: 4520, t: 3.2, v: 46, r: pack, tod: 1, road: [[[0, 60, 20], [150, 40, 14]], [[190, 0, 0], [340, 0, 3]]], f: [54, 48] },
      { s: 5900, t: 2.6, v: 46, r: tail, car: [[[0.8, 1.15, 7.6], [-1.6, 0.8, 5.6]], [[0, 0.7, -3], [0, 0.7, -2]]], f: [54, 48], ev: { 70: () => boom(3) } },
      { s: 7800, t: 3.2, v: 46, r: pack, tod: 1, road: [[[-30, -34, 40], [130, -18, 18]], [[170, 0, 2], [330, 0, 8]]], f: [54, 48] } ] },
  }[name];
  let sd = 1;
  for (let q = 0; q < FILM.shots.length; q++) {
    if (only && !only.split(',').includes('' + q)) continue;
    const s = FILM.shots[q], m0 = Z(s.s), tod = s.tod ?? FILM.tod; sd = 77 + q * 31; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.wet = 0; g.OPT.tod = tod; g.pickCar(idx(s.c || FILM.car)); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.();
    const P = g.P, V = s.v || 45, c0 = m0 + (s.o ?? (s.road ? 70 : 0)); // машины у дрона едут чуть впереди него
    // ставим ещё на решётке: в начатой гонке игрока, перенесённого далеко, игра считает срезавшим
    const set = () => { P.wr = null; P.dmg = 0; P.ghost = 0; P.arm = []; P.place(c0, 0); g.riv.forEach((c, i) => { const [a, d] = s.r[i % 7]; c.wr = null; c.dmg = 0; c.sh = 0; c.ghost = 0; c.place(c0 + a, d); c.arm = []; c.fcd = 99; }); };
    for (let i = 0; i < 60; i++) g.advance(1 / 60); set();
    for (let i = 0; i < 1500 && g.st != 'race'; i++) g.advance(1 / 60);
    g.riv.forEach((c, i) => { const [a, d] = s.r[i % 7]; c.place(c0 + a, d); c.v = V; c.fcd = 99; }); P.vx = Math.sin(P.yaw) * V; P.vz = Math.cos(P.yaw) * V;
    g.cc.init = 0; g.post.first = true;
    g.advance(1 / 60); if (Math.abs(P.s - c0) > 200) bad.push(`план ${q}: машину вернули на ${Math.round(P.s)} м вместо ${Math.round(c0)}`);
    const root = () => g.views()[0]?.root && g.pv.root, F = Math.round(s.t * fps), chunks = []; let bytes = 0, enc = null;
    if (!still) { enc = new VideoEncoder({ output: c => { const b = new Uint8Array(c.byteLength); c.copyTo(b); chunks.push([c.timestamp, b]); bytes += b.length; }, error: e => bad.push('кодер: ' + e.message) }); enc.configure({ codec: 'vp09.00.51.08', width: cv.width & ~1, height: cv.height & ~1, bitrate: 90e6, framerate: fps, latencyMode: 'quality' }); }
    for (let i = 0; i < 24; i++) { g.advance(1 / 60); if (i > 12) { g.post.first = i == 13; g.draw(); } }
    const cam = g.cam;
    for (let i = 0; i < F; i++) {
      s.ev?.[i]?.(); g.advance(1 / fps);
      const u = i / (F - 1), e = ez(u), f = s.f ? s.f[0] + (s.f[1] - s.f[0]) * e : 50; let p, l;
      if (s.road) { const a = mix(...s.road[0], u), b = mix(...s.road[1], u); p = at(m0 + a[0], a[1], a[2]); l = at(m0 + b[0], b[1], b[2]); }
      else { const o = root(); o.updateMatrixWorld(true); p = car(o, mix(...s.car[0], e)); l = car(o, mix(...s.car[1], e)); const t = i / fps; p.y += Math.sin(t * 31) * 0.006 + Math.sin(t * 17.3) * 0.008; }
      cam.up.set(0, 1, 0); cam.position.copy(p); cam.lookAt(l); cam.fov = f; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      { const E = cam.matrixWorld.elements; g.W.update?.(cam.position, -E[8], -E[10]); }
      if (i == 0) g.post.first = true; g.draw(); if (i == 0) for (let k = 0; k < 5; k++) { g.post.first = k == 0; g.draw(); }
      if (still) { if (i % +still == 0) { S.style.display = 'none'; await snap(`check/shots/film_${name}_${q}_${String(i).padStart(3, '0')}.jpg`); S.style.display = ''; } }
      else { const vf = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / fps) }); enc.encode(vf, { keyFrame: i % 60 == 0 }); vf.close(); while (enc.encodeQueueSize > 3) await new Promise(q => setTimeout(q, 1)); }
      if (i % 6 == 0) await new Promise(q => setTimeout(q, 0));
    }
    if (!still) {
      await enc.flush(); enc.close();
      const H = new Uint8Array(32), D = new DataView(H.buffer), w = (o, t) => [...t].forEach((c, i) => (H[o + i] = c.charCodeAt(0))); w(0, 'DKIF'); D.setUint16(6, 32, true); w(8, 'VP90'); D.setUint16(12, cv.width & ~1, true); D.setUint16(14, cv.height & ~1, true); D.setUint32(16, fps, true); D.setUint32(20, 1, true); D.setUint32(24, chunks.length, true);
      const parts = [H]; chunks.forEach(([, b], i) => { const h = new Uint8Array(12), d = new DataView(h.buffer); d.setUint32(0, b.length, true); d.setUint32(4, i, true); parts.push(h, b); });
      const all = new Uint8Array(await new Blob(parts).arrayBuffer()), N = 6e6; // кратно трём: куски base64 складываются
      for (let o = 0; o < all.length; o += N) { let t = ''; const b = all.subarray(o, o + N); for (let k = 0; k < b.length; k += 32768) t += String.fromCharCode(...b.subarray(k, k + 32768)); window.__raw = btoa(t); await snap(`file:film/${name}_${q}.ivf`); }
      out.push(`план ${q}: ${chunks.length} кадров, ${(bytes / 1e6).toFixed(1)} МБ`);
    }
    Math.random = rnd;
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: !bad.length, out, плохо: bad, кадр: cv.width + 'x' + cv.height };
})();
