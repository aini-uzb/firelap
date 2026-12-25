// Окружение крупно: улицы, фасады, крыши, лес. Одинаковые кадры, чтобы сравнивать «до» и «после».
// args: "приставка;времена суток, напр. 03;кадры через запятую (без них все);папка;погода 0..2"
// Кадр: район:доля района:камера, в лесу t:доля круга:камера. Камеры: h погоня с машинами, l вдоль улицы, e+ и e- фасад сбоку на уровне глаз,
// n+ и n- вплотную к витрине, u+ и u- с высоты над крышами, f далеко вперёд с высоты, g+ и g- ограда рядом (ближайшая к месту)
(async () => {
  const g = __g, [p, tods, list, dir, wet] = (window.__args || 'env;0').split(';'), out = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame, rnd = Math.random; let sd = 1;
  window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 120));
  g.PF.start(0, 0);
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width; S.height = cv.height;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const T = g.trk, G = T.gr, city = !!T.free, L = T.L, W = i => ((i % T.N) + T.N) % T.N;
  const ALL = city
    ? 'down:.4:h,down:.55:e+,shop:.2:e-,stad:.3:e+,sleep:.3:e-,uni:.3:e+,mid:.25:e+,park:.4:l,old:.3:e+,old:.35:h,neon:.35:e-,neon:.3:h,mid2:.4:e+,sea:.4:e-,sea:.55:h,bridge:.4:h,port:.4:e+,vill:.4:l,works:.4:e-,hwy:.4:h,air:.5:l,tech:.25:e+,biz:.4:h,down:.5:u+,old:.4:u-,sea:.6:f'
    : 't:.005:h,t:.12:l,t:.24:h,t:.36:l,t:.5:h,t:.522:l,t:.62:l,t:.67:h,t:.74:h,t:.88:l,t:.3:u+,t:.7:f';
  const pos = (k, u) => { if (k == 't' || !city) return L * u; let a = G.zs0(k), b = G.zs1(k); if (b < a) b += L; return (a + (b - a) * u) % L; };
  const fr = s => { const i = W(Math.round(s / T.ds)); return { x: T.x[i], z: T.z[i], y: T.y[i], tx: T.tx[i], tz: T.tz[i] }; };
  const pt = (s, d, h) => { const f = fr(s); return [f.x + f.tz * d, f.y + h, f.z - f.tx * d]; };
  // ближайшее к месту начало ограды: целых пять секций подряд
  const fen = (s, e) => { const L = g.SO.E.S[e > 0 ? 0 : 1], n = L.length, i = W(Math.round(s / T.ds)) >> 1; for (let q = 0; q < n; q++) for (const w of [1, -1]) { const j = (i + q * w + n * 9) % n; if ([0, 1, 2, 3, 4].every(z => L[(j + z) % n])) return j * 2 * T.ds; } return s; };
  const cam = (s, k) => {
    const c = k[0], e = k[1] == '-' ? -1 : 1, V = { l: [pt(s, 1.5, 1.6), pt(s + 60, 0, 5), 62], e: [pt(s, e * 2, 1.7), pt(s + 13, e * 20, 5.6), 62], n: [pt(s, e * 11.4, 1.65), pt(s + 5, e * 18, 1.9), 60], u: [pt(s, -e * 6, 30), pt(s + 60, e * 26, 12), 60], f: [pt(s, 0, 46), pt(s + 300, 0, 24), 50], b: [pt(s, e * 9, 1.4), pt(s - 40, e * 13, 5), 60], g: [pt(s, e * (G.wl[W(Math.round(s / T.ds))] - 4.2), 1.65), pt(s + 7, e * (G.wl[W(Math.round((s + 7) / T.ds))] + 0.2), 1.15), 58] }[c];
    g.cam.up.set(0, 1, 0); g.cam.position.set(...V[0]); g.cam.lookAt(...V[1]); g.cam.fov = V[2]; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true);
  };
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.OPT.wet = +(wet || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.();
    for (let i = 0; i < 300; i++) g.advance(1 / 60);
    for (const q of (list || ALL).split(',')) {
      const [z, u, k] = q.split(':'), P = g.P, s = k[0] == 'g' ? fen(pos(z, +u), k[1] == '-' ? -1 : 1) : pos(z, +u);
      sd = 7 + ((s * 10) | 0) * 31; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
      const h = k == 'h', v = h ? 44 : 2;
      P.wr = null; P.dmg = 0; P.ghost = 0; P.place(h ? s : s + 2, h ? 0 : k[0] == 'l' || k[0] == 'b' ? 0 : -3 * (k[1] == '-' ? -1 : 1)); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.arm = [];
      g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.sh = 0; c.ghost = 0; c.place(s + (h ? [13, 24, 38, 55, -16, 80, 105][i % 7] + (i > 6 ? 300 : 0) : 900 + i * 40), [3, -2.8, 1.5, -2, 3, 2, -1][i % 7]); c.v = h ? 44 : 0; c.arm = []; c.fcd = 99; });
      g.cc.init = 0; g.post.first = true;
      for (let i = 0; i < 40; i++) { g.advance(1 / 60); if (h || i > 34) g.draw(); if (i % 8 == 7) await new Promise(q => setTimeout(q, 0)); }
      if (!h) { g.pv.root.visible = false; for (let i = 0; i < 24; i++) { cam(s, k); g.post.first = true; g.draw(); if (i % 8 == 7) await new Promise(q => setTimeout(q, 0)); } }
      if (!h) cam(s, k); g.r.info.reset(); g.draw(); x.drawImage(cv, 0, 0); await snap(`${dir || 'check/shots'}/${p}_${t}${+wet ? 'w' + wet : ''}_${q.replace(/:/g, '_')}.jpg`);
      out.push(`${q}: ${g.r.info.render.calls} вызовов, ${Math.round(g.r.info.render.triangles / 1000)}т`);
      Math.random = rnd;
    }
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: true, out, сборка: Math.round(window.__tw), экран: cv.width + 'x' + cv.height };
})();
