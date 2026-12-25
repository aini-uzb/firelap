// Одинаковые кадры для сравнения картинки «до и после». args: "приставка;времена суток, напр. 0123;сцены 0..5, каждая во весь кадр (без них все на одном листе)"
(async () => {
  const g = __g, [p, tods, one] = (window.__args || 'g;0123').split(';'), out = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame, rnd = Math.random; let sd = 1;
  window.requestAnimationFrame = () => 0; // кадры считаем сами
  await new Promise(q => setTimeout(q, 120));
  const S = document.createElement('canvas'), x = S.getContext('2d'), cw = one ? 1280 : 960, ch = one ? 720 : 540; S.width = cw * 2; S.height = ch * 3;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111'; document.body.append(S);
  const run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); g.advance(1 / 60); g.draw(); } };
  const put = (s, d, v, L) => {
    const P = g.P; P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, d); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.arm = [];
    g.riv.forEach((c, i) => { const [a, b] = L[i] || [600 + i * 40, 0]; c.wr = null; c.dmg = 0; c.sh = 0; c.ghost = 0; c.place(s + a, b); c.v = v; c.arm = []; c.fcd = 99; });
    g.cc.init = 0; g.post.first = true;
  };
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.();
    for (let i = 0; i < 60 * 5; i++) g.advance(1 / 60);
    const L = g.trk.L;
    const V = [
      () => { put(L * 0.06, -2, 45, [[14, 2.4], [26, -3], [40, 1], [58, -2], [5, 3.6], [80, 2], [100, -1]]); run(50); },
      () => { put(L * 0.36, 1, 55, [[22, -2.6], [36, 2], [60, -1]]); run(50, () => { g.P.nos = 1; }); g.key && (g.key.ShiftLeft = 0); },
      () => { put(L * 0.62, 0, 42, [[24, 1.5], [34, -2.5], [70, 0]]); run(24); const c = g.riv[0]; g.P.arm = [1]; g.AR.fire(g.P, 0); run(16); g.boom(c.x, (g.trk.gy ? g.trk.gy(c.x, c.z) : c.y || 0), c.z, 20, 20); g.blast(c.x, (g.trk.gy ? g.trk.gy(c.x, c.z) : 0) + 0.6, c.z, 9, 1); run(9); },
      () => { put(L * 0.84, 2, 48, [[10, -2.2], [30, 2.4], [44, -1]]); run(30); g.P.arm = [6]; g.AR.fire(g.P, 0); run(10); },
      // значки способностей впереди и соперник, который тормозит
      () => { const e = g.AR.items.find(e => e.s > L * 0.3 && e.k < 0) || g.AR.items[4]; put(e.s - 52, 0, 40, [[30, -4], [44, 3.5]]); run(46, () => g.riv.forEach(c => (c.brk = 1))); },
      // двойное нитро
      () => { put(L * 0.5, 0, 62, [[18, 3], [28, -3], [50, 0]]); run(50, () => { g.P.nos = 1; g.P.nosOn = true; g.P.nosM = 2; }); },
    ];
    if (one) { S.width = cw; S.height = ch; }
    for (let k = 0; k < V.length; k++) {
      if (one && !one.includes(k)) continue;
      sd = 7 + k * 31; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
      try { V[k](); } catch (e) { out.push('кадр ' + k + ': ' + e.message); }
      const w = Math.min(cv.width, (cv.height * cw) / ch), h = (w * ch) / cw;
      x.drawImage(cv, (cv.width - w) / 2, (cv.height - h) / 2, w, h, one ? 0 : (k & 1) * cw, one ? 0 : (k >> 1) * ch, cw, ch);
      if (one) await snap(`check/shots/${p}_${t}_${k}.jpg`);
      Math.random = rnd;
    }
    if (!one) await snap(`check/shots/${p}_${t}.jpg`);
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: !out.length, out };
})();
