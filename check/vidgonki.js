// Глазами: как едут соперники. Снимает обычный вид игрока и вид на ближайшую пачку сбоку-сверху. args: "уровень;секунд между снимками;сколько;режим 0 гонка, 6 погоня;темп"
(async () => {
  const { g, w, say, bad, end, args } = (await import('./check/qa_lib.js')).qa(), P = g.P, T = P.T; const lv = +(args[0] || 3), gap = +(args[1] || 6), cnt = +(args[2] || 7), mode = +(args[3] || 0), pace = +(args[4] || 1);
  g.OPT.kc = 0; g.OPT.wet = 0; g.OPT.tr = 1; g.OPT.lvl = lv; g.OPT.mode = mode; g.OPT.laps = 3; const raf = window.requestAnimationFrame, i0 = g.CARS.findIndex(c => c.id == 'C'); await g.need(i0); g.pickCar(i0);
  const cv = document.getElementById('gl'), S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 960; S.height = 540; const jpg = {}, wait = () => new Promise(q => setTimeout(q, 0));
  const take = async (k, at, see, f) => { for (let j = 0; j < 7; j++) { if (at) { g.cam.up.set(0, 1, 0); g.cam.position.set(...at); g.cam.lookAt(...see); g.cam.fov = f; g.cam.clearViewOffset(); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true); } g.post.first = true; g.draw(); if (j % 3 == 2) await wait(); } g.draw(); x.drawImage(cv, 0, 0, 960, 540); jpg[k] = S.toDataURL('image/jpeg', 0.86); };
  g.setCur(null); window.__auto = pace; g.start(); g.setCur(null); g.todSet(); window.requestAnimationFrame = () => 0;
  let t = 0, n = 0, nx = 2.2;
  for (let i = 0; i < 60 * (gap * cnt + 20) && n < cnt; i++) {
    g.advance(1 / 60); if (g.st != 'race') continue; t += 1 / 60; if (g.RUN) { if (g.RUN.lives <= 1) g.RUN.lives = 9; g.RUN.left = Math.max(g.RUN.left || 0, 30); }
    if (t < nx || P.wr) continue; nx = t + gap; n++;
    await take(`${n}_игрок_${t.toFixed(0)}с`);
    // пачка: соперник, вокруг которого больше всего соседей
    const A = g.riv.filter(c => !c.wr && !c.out && !c.hid), near = c => A.filter(o => Math.hypot(o.x - c.x, o.z - c.z) < 28).length, c = A.sort((a, b) => near(b) - near(a) || Math.abs(a.dist - P.dist) - Math.abs(b.dist - P.dist))[0]; if (!c) continue;
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), y = c.y ?? c.f.y; await take(`${n}_пачка_${t.toFixed(0)}с`, [c.x - s * 15 + k * 5, c.f.y + 7, c.z - k * 15 - s * 5], [c.x + s * 7, c.f.y + 0.4, c.z + k * 7], 62);
    say(`${n}: ${t.toFixed(0)} с, я ${(P.speed * 3.6) | 0} км/ч, в пачке ${near(c)}, соперники ${g.riv.map(c => (c.wr ? 'x' : (c.dist - P.dist) | 0)).join(' ')}`);
  }
  window.requestAnimationFrame = raf; const r = end(); r.jpg = jpg; return r;
})();
