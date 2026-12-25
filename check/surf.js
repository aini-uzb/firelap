// Поверхности крупно: асфальт, трава, борта, тени, стекло, прыжок. Одинаковые кадры, чтобы сравнивать «до» и «после».
// args: "приставка;время суток 0..3 (можно несколько);сцены через запятую (без них все)"
// Сцены: road, far, tile, brick, turn, lawn, rut, tuft, rail, fence, par, shadow, sun, glass, tower, jump, view
(async () => {
  const g = __g, [p, tods, list] = (window.__args || 's;0;').split(';'), out = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; // кадры считаем сами, в конце возвращаем: оболочка ждёт кадр перед выходом
  await new Promise(q => setTimeout(q, 120));
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1920; S.height = 1080;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const T = g.trk, G = T.gr, city = !!T.free, L = T.L, P = () => g.P;
  const zone = k => { for (let i = 0; i < T.N; i++) if (G.zAt(i) == k) return i * T.ds; return 0; }, zend = k => { let e = 0; for (let i = 0; i < T.N; i++) if (G.zAt(i) == k) e = i * T.ds; return e; };
  const mid = (k, u = 0.5) => { const a = zone(k), b = zend(k); return a + (b - a) * u; };
  const fr = s => { const i = Math.round((((s % L) + L) % L) / T.ds) % T.N; return { x: T.x[i], z: T.z[i], y: T.y[i], tx: T.tx[i], tz: T.tz[i], i }; };
  const pt = (s, d, h) => { const f = fr(s), X = f.x + f.tz * d, Z = f.z - f.tx * d; return [X, (T.gy ? T.gy(X, Z) : f.y) + h, Z]; };
  const put = (s, d, v, a = 0) => {
    const q = P(); q.wr = null; q.dmg = 0; q.ghost = 0; q.place(s, d); q.yaw += a; q.vx = Math.sin(q.yaw) * v; q.vz = Math.cos(q.yaw) * v; q.arm = []; q.om.fill(v / 0.36);
    g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + 500 + i * 40, 0); c.arm = []; c.fcd = 99; }); g.cc.init = 0; g.post.first = true;
  };
  const run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); g.advance(1 / 60); } };
  // кадр с камерой, поставленной вручную: откуда и куда смотрим
  const shot = async (name, a, b, fov = 40) => {
    const c = g.cam, f0 = c.fov;
    if (a) { c.position.set(...a); c.up.set(0, 1, 0); c.lookAt(...b); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); }
    for (let i = 0; i < 11; i++) { g.post.first = true; g.draw(); }
    const k = Math.min(cv.width / 1920, cv.height / 1080);
    x.drawImage(cv, (cv.width - 1920 * k) / 2, (cv.height - 1080 * k) / 2, 1920 * k, 1080 * k, 0, 0, 1920, 1080);
    await snap(`check/shots/${p}_${tod}_${name}.jpg`); c.fov = f0; c.updateProjectionMatrix();
  };
  // камера возле машины: o вдоль, s вбок, h высота
  const by = (o, s, h) => { const q = P(), X = Math.sin(q.yaw), Z = Math.cos(q.yaw), r = g.pv.root.position; return [r.x + X * o + Z * s, r.y + h, r.z + Z * o - X * s]; };
  // удар в ограждение у точки s под углом
  const ram = (s, sd, v, a) => { put(s, sd * 8, v, sd * a); g.P.dmg = 0; window.__auto = 0; let hit = 0; const w = g.P.hitWall.bind(g.P); g.P.hitWall = (...q) => { hit = 1; w(...q); }; const y0 = g.P.yaw; for (let i = 0; i < 160 && !hit; i++) { const q = g.P; q.yaw = y0; q.r = 0; q.vx = Math.sin(y0) * v; q.vz = Math.cos(y0) * v; g.advance(1 / 60); } delete g.P.hitWall; window.__auto = 0.9; return hit; };
  const C = {
    // лесная трасса: асфальт, обочина с колеёй, отбойник до и после удара
    async les() { let s = 700; while (Math.abs(T.k[Math.round(s / T.ds)]) > 1e-3) s += 10; put(s, 2, 14); run(30); await shot('les_road', by(-3.4, 2.6, 0.55), by(3, 0.4, 0.05), 46);
      window.__auto = 0; put(s, 7.6, 22); run(60, () => { const q = P(), f = fr(q.s); q.yaw = Math.atan2(f.tx, f.tz) + Math.max(-0.1, Math.min(0.1, (7.8 - q.d) * 0.12)); q.r = 0; q.vx = Math.sin(q.yaw) * 22; q.vz = Math.cos(q.yaw) * 22; }); await shot('les_rut', by(-9, 1.6, 1.7), by(-1, -0.2, 0.1), 50);
      put(s, 3, 34, 0.5); let n = 0; const d0 = g.SF.di; for (let i = 0; i < 200; i++) { g.advance(1 / 60); if (g.SF.di > d0 && ++n > 2) break; } const s1 = P().s; out.push('лес: удар в отбойник на ' + Math.round(s1) + ', вмятин ' + g.SF.di + ', ' + g.SF.kind); await shot('les_hit'); run(50); g.P.place(s1 + 40, 0); run(1); await shot('les_rail', pt(s1 - 6, 7.4, 1.3), pt(s1 + 3, 10.5, 0.4), 50); window.__auto = 0.9; },
    async road() { put(mid('mid', 0.3), 2.6, 12); run(30); const q = P(); await shot('road', by(-3.4, 2.6, 0.55), by(3, 0.4, 0.05), 46); },
    async far() { put(mid('hwy', 0.2), 0, 60); run(50); await shot('far', by(-7, 0, 1.4), by(30, 0, 0.4), 60); },
    async tile() { put(mid('down', 0.5), 9.5, 8); run(20); await shot('tile', by(-4.5, 0.4, 0.9), by(4, 3.6, 0), 50); },
    async brick() { put(mid('old', 0.4), 2, 10); run(20); await shot('brick', by(-3.6, 2.4, 0.6), by(3, 0.2, 0), 46); },
    async turn() { let b = 0, k = 0; for (let i = 0; i < T.N; i++) { const s = i * T.ds, z = G?.zAt(i); if (Math.abs(T.k[i]) > k && s > 400 && !/old|bridge|tunnel/.test(z || '')) { k = Math.abs(T.k[i]); b = s; } } put(b - 45, 0, 26); run(40); await shot('turn', by(-7, 0, 2.6), by(26, 0, -0.4), 58); },
    async lawn() { put(mid('park', 0.35), 11.6, 14); run(24, () => { P().arm = []; }); await shot('lawn', by(-4.6, -1.2, 0.8), by(5, 2.2, 0.2), 48); },
    async rut() { const s = mid('park', 0.4); window.__auto = 0; put(s, 13.1, 26, 0); run(70, () => { const q = P(), f = fr(q.s); const h = Math.atan2(f.tx, f.tz), d = 13.0 - q.d; q.yaw = h + Math.max(-0.1, Math.min(0.1, d * 0.12)); q.r = 0; q.vx = Math.sin(q.yaw) * 26; q.vz = Math.cos(q.yaw) * 26; }); await shot('rut', by(-9, 1.6, 1.7), by(-1, -0.2, 0.1), 50); window.__auto = 0.9; },
    async tuft() { put(mid('park', 0.35), 9, 6); run(12); await shot('tuft', by(-1, 1.2, 0.5), by(3, 5.5, 0.2), 44); },
    async rail() { const s = mid('forest', 0.55); put(s, 8, 5); run(5); const e = pt(s, 11.5, 1.1), t = pt(s + 9, 14.4, 0.5); await shot('rail0', e, t, 50); const h = ram(s - 4, 1, 34, 0.5); run(3); out.push('отбойник: удар ' + h); await shot('rail1'); run(40); const q = pt(s - 2, 11, 1.1); g.P.place(s + 40, 0); g.syncA?.(); await shot('rail2', pt(g.__rs ?? s - 1, 11.2, 1.2), pt((g.__rs ?? s - 1) + 9, 14.4, 0.5), 50); },
    async fence() { for (const [k, u] of [['bridge', 0.4], ['mid', 0.5], ['vill', 0.4], ['port', 0.5], ['tech', 0.5], ['hwy', 0.4]]) { const s = mid(k, u); const h = ram(s, 1, 32, 0.45); const q = P(), s1 = q.s; run(50); g.P.place(s1 + 30, 0); run(1); await shot('fence_' + k, pt(s1 - 5, 9.5, 1.5), pt(s1 + 3, 15, 0.5), 52); } },
    async par() { const s = mid('sea', 0.5); ram(s, 1, 26, 0.4); await shot('par'); },
    async shadow() { put(mid('hwy', 0.35), 1, 20); run(40); await shot('shadow', by(-1.2, -4.2, 0.42), by(-0.3, 0, 0.25), 44); await shot('shadow2', by(3.6, -3.2, 1.6), by(0, 0, 0.2), 44); await shot('wheel', by(-2.9, -2.2, 0.35), by(-1.4, -0.8, 0.12), 34); const u = g.U.sun.value, r = g.pv.root.position; await shot('shadow3', [r.x - u.x * 7, r.y + 3.4, r.z - u.z * 7], [r.x - u.x * 0.6, r.y, r.z - u.z * 0.6], 44); },
    async sun() { put(mid('mid', 0.7), 0, 30); run(40); await shot('sun', by(-9, 3, 5), by(14, -2, 0), 60); },
    async glass() { for (const [k, u] of [['down', 0.35], ['old', 0.5], ['shop', 0.5]]) { let s = mid(k, u), n = 0; const l = G.lots.filter(q => !q.inner && q.zn == k && q.shop !== 0).map(q => q.s + q.w / 2).sort((a, b) => Math.abs(a - s) - Math.abs(b - s))[0]; s = l ?? s; const lt = G.lots.find(q => q.s + q.w / 2 == l), sd = lt?.sd ?? 1; ram(s - 12, sd, 30, 0.5); run(2); await shot('glass_' + k + '0'); const s1 = P().s; run(60); g.P.place(s1 + 26, 0); run(1); await shot('glass_' + k, pt(s1 - 5, sd * 9, 1.7), pt(s1 + 2, sd * 18, 1.5), 55); } },
    async tower() { put(mid('down', 0.5), 0, 30); run(40); await shot('tower', by(-8, 2, 1.6), by(30, -12, 14), 66); },
    async jump() { const r = T.ramps.find(r => r.t == 0) || T.ramps[0]; put(r.s - 60, r.d, 44); let up = 0, n = 0; window.__auto = 0; run(320, i => { const q = P(); if (n) return; const f = fr(q.s); if (!up) { q.yaw = Math.atan2(f.tx, f.tz) + (r.d - q.d) * 0.02; const v = 44; q.vx = Math.sin(q.yaw) * v; q.vz = Math.cos(q.yaw) * v; } if (q.air > 0.3) up = 1; if (up && q.air == 0) n = i; }); window.__auto = 0.9; out.push('прыжок: сел на кадре ' + n); await shot('land'); },
    async land() { for (const w of [0, 4, 10, 18]) { const r = T.ramps.find(r => r.t == 0) || T.ramps[0]; put(r.s - 60, r.d, 44); let up = 0, n = 0; window.__auto = 0; for (let i = 0; i < 400; i++) { const q = P(); if (!up) { const f = fr(q.s); q.yaw = Math.atan2(f.tx, f.tz) + (r.d - q.d) * 0.02; q.vx = Math.sin(q.yaw) * 44; q.vz = Math.cos(q.yaw) * 44; } if (q.air > 0.3) up = 1; g.advance(1 / 60); if (up && q.air == 0 && n++ >= w) break; } window.__auto = 0.9; await shot('land' + w, by(-1.5, -6, 0.9), by(0, 0, 0.4), 44); } },
    async start() { put(4, 3, 10); run(12); await shot('start', by(-9, -3, 3.2), by(3, 0, 0), 60); await shot('start2', by(-3, 7, 1.6), by(-2, 0, 0.2), 60); },
    async view() { for (const [n, k, u] of [['mid', 'mid', 0.3], ['park', 'park', 0.4], ['hwy', 'hwy', 0.5], ['sea', 'sea', 0.4], ['forest', 'forest', 0.4], ['neon', 'neon', 0.5]]) { put(mid(k, u), 0, 48); run(50); await shot('v_' + n); } },
  };
  let tod = 0;
  for (tod of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.pickCar(0); g.start(); g.setCur(null); g.todSet();
    for (let i = 0; i < 60 * 5; i++) g.advance(1 / 60);
    for (const k of list ? list.split(',') : Object.keys(C)) {
      if (city ? k == 'les' : /tile|brick|fence|par|glass|tower|shadow|sun|lawn|rut|tuft|rail|view|road|far/.test(k)) continue;
      let sd = 77; const rnd = Math.random; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
      try { await C[k](); } catch (e) { out.push(k + ': ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
      Math.random = rnd;
    }
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: !out.some(o => /Error|undefined/.test(o)), out };
})();
