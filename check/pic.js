// Большие чистые кадры без приборов, одинаковые от запуска к запуску: ими сравнивают картинку «до» и «после».
// args: "приставка;времена суток, напр. 03;кадры через запятую;машина 0..5;папка (по умолчанию check/shots)"
// Кадр: доля круга и камера: h из погони, b низко сзади сбоку, f спереди сбоку, s сбоку у колеса, u высоко, l вдоль улицы без машины. Напр. "0.06h,0.36f". window.__pic может поправить игру перед съёмкой.
(async () => {
  const g = __g, [p, tods, list, car, dir] = (window.__args || 'pic;03;0.06h,0.36h').split(';'), out = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame, rnd = Math.random; let sd = 1;
  window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 120));
  g.PF.start(0, 0);
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width; S.height = cv.height;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const V3 = g.T.Vector3, place = (P, k) => {
    if (k == 'h') return;
    const e = g.pv.root, L = (a, b, c) => e.localToWorld(new V3(a, b, c)), [c, t, fov] = { b: [[-2.1, 1.05, -5.6], [0.2, 0.75, 6], 50], f: [[2.9, 1.0, 5.4], [0, 0.55, 0], 44], s: [[3.3, 0.55, -2.6], [0, 0.42, -0.6], 40], u: [[6, 15, -20], [0, 0, 24], 56], l: [[1.5, 1.5, 7], [0.5, 2.6, 60], 56], r: [[0.3, 1.5, 4.5], [0, 1.1, -40], 56] }[k];
    e.updateMatrixWorld(true); g.cam.position.copy(L(...c)); g.cam.lookAt(L(...t)); g.cam.fov = fov; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true);
  };
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.pickCar(+(car || 0)); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.();
    for (let i = 0; i < 300; i++) g.advance(1 / 60);
    for (const q of list.split(',')) {
      const u = parseFloat(q), k = q.slice(-1), P = g.P, s = g.trk.L * u;
      sd = 7 + ((u * 1000) | 0) * 31; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
      P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 44; P.vz = Math.cos(P.yaw) * 44; P.arm = [];
      g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.sh = 0; c.ghost = 0; c.place(s + [13, 24, 38, 55, -16, 80, 105][i % 7] + (i > 6 ? 300 : 0), [3, -2.8, 1.5, -2, 3, 2, -1][i % 7]); c.v = 44; c.arm = []; c.fcd = 99; });
      g.cc.init = 0; g.post.first = true; window.__pic?.(g, +t, u, k);
      for (let i = 0; i < 40; i++) { g.advance(1 / 60); g.draw(); if (i % 8 == 7) await new Promise(q => setTimeout(q, 0)); }
      place(P, k); g.post.first = true; g.draw(); if (k != 'h') { g.post.first = true; for (let i = 0; i < 6; i++) g.draw(); }
      x.drawImage(cv, 0, 0); await snap(`${dir || 'check/shots'}/${p}_${t}_${q}.jpg`);
      Math.random = rnd;
    }
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: !out.length, out, экран: cv.width + 'x' + cv.height };
})();
