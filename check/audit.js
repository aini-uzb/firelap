// Осмотр машины днём, лист на машину: 20 кадров, целиком и крупно, колёса при крайних посадках, кузов без краски отвлечься не даёт (цвет можно задать).
// args: "коды или all;приставка;краска hex;обвес json (стиль поверх заводского);время суток". Листы check/shots/<приставка>_<код>.jpg (забрать: python tools/pics.py имя)
(async () => {
  const g = __g, cv = document.getElementById('gl'), w = t => new Promise(q => setTimeout(q, t)), ag = (window.__args || '').split(';'), [ids, pre, col, sty, tod] = ['all', 'au', '', '', '0'].map((d, i) => ag[i] || d), out = [], ext = {}, W = 500, H = 281, UI = await import('game://play/ui2.js'), ST = sty ? JSON.parse(sty) : {}; let ok = true;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0; g.setCur(null); g.OPT.mode = 7; g.OPT.wet = 0; g.OPT.tod = +tod; const raf = window.requestAnimationFrame;
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const L = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off && (ids == 'all' || ids.split(' ').includes(c.id)));
  for (const [c, i] of L) {
    if (!(await g.need(i))) { ok = false; out.push('ПЛОХО: не загрузилась ' + c.id); continue; }
    (g.OPT.have ||= []).push(c.id); delete g.OPT.cols[c.id]; const base = { col: col ? parseInt(col, 16) : c.col, ...ST }; g.OPT.sty[c.id] = { ...base }; g.pickCar(i); g.start(); g.setCur(null); g.todSet(); g.pv.mz.value = 9;
    window.requestAnimationFrame = () => 0; for (let k = 0; k < 40; k++) g.advance(1 / 60);
    const V = g.pv, G = V.g, mz = (G.L[0] + G.L[1]) / 2, yaw = g.P.yaw, PI = Math.PI, S = document.createElement('canvas'), x = S.getContext('2d'); S.width = W * 4; S.height = H * 5; let n = 0;
    const cap = (t, a, R, h, z, y, f, sx = 0) => {
      const p = V.root.position, s = Math.sin(yaw), k = Math.cos(yaw), X = p.x + s * z + k * sx, Z = p.z + k * z - s * sx, q = yaw + a;
      for (let j = 0; j < 2; j++) { g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + y, Z); g.cam.fov = f; g.cam.near = 0.05; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); g.post.first = true; g.draw(); }
      const m = Math.min(cv.width / W, cv.height / H), Xx = (n % 4) * W, Yy = Math.floor(n / 4) * H; x.drawImage(cv, (cv.width - W * m) / 2, (cv.height - H * m) / 2, W * m, H * m, Xx, Yy, W, H); x.font = '600 14px sans-serif'; x.fillStyle = '#ffd23a'; x.fillText((n ? '' : c.id + ' ') + t, Xx + 6, Yy + 17); n++;
    };
    const f = V.lampBox(0), r = V.lampBox(1), hx = f[0] || f[3] * 0.6, tx = r[0] || r[3] * 0.62, wf = V.wheels[0], wr = V.wheels[2], wz = [Math.max(...V.wheels.map(q => q.z ?? q.g.position.z)), Math.min(...V.wheels.map(q => q.z ?? q.g.position.z))], HH = G.H;
    cap('спереди слева', 0.62, 6.4, 1.2, mz, 0.55, 28); cap('сзади справа', PI + 0.6, 6.4, 1.35, mz, 0.6, 28); cap('сбоку', PI / 2, 7.4, 0.75, mz, 0.58, 26); cap('сверху', 0.9, 5.2, 4.6, mz, 0.5, 32);
    cap('нос', 0, 3.6, 0.8, G.L[0], 0.55, 32); cap('корма', PI, 3.6, 0.95, G.L[1], 0.62, 32); cap('фара', 0.4, 1.8, f[1] + 0.15, f[2], f[1], 22, hx); cap('фонарь', PI - 0.3, 1.8, r[1] + 0.15, r[2], r[1], 22, tx);
    cap('низ носа', 0.35, 2.0, 0.35, G.L[0], 0.28, 34, 0.35); cap('низ кормы', PI - 0.3, 2.0, 0.4, G.L[1], 0.34, 34, 0.3); cap('капот и стекло', 0.45, 2.8, 1.75, 0.9, 0.85, 30); cap('крыша и корма', PI - 0.6, 3.0, 1.9, -1.1, 0.95, 30);
    cap('дверь, зеркало', PI / 2 - 0.35, 2.6, 1.0, 0.3, 0.75, 30, 0.8); cap('переднее колесо', PI / 2, 2.4, 0.45, wz[0], 0.38, 26, 0.8); cap('заднее колесо', PI / 2, 2.4, 0.45, wz[1], 0.38, 26, 0.8); cap('арка спереди', PI / 2 - 0.9, 2.2, 0.5, wz[0], 0.38, 26, 0.8);
    for (const low of [0, 1]) { UI.wear(V, c, { ...UI.DEF, ...(UI.KDF[c.id] || {}), ...base, low }); for (let k = 0; k < 40; k++) g.advance(1 / 60); V.mz.value = 9; cap(low ? 'самая низкая посадка' : 'самая высокая посадка', PI / 2, 7.4, 0.6, mz, 0.5, 26); cap(low ? 'низкая, арка' : 'высокая, арка', PI / 2 - 0.4, 2.4, 0.5, wz[0], 0.4, 26, 0.8); }
    window.requestAnimationFrame = raf; ext[pre + '_' + c.id] = S.toDataURL('image/jpeg', 0.88); out.push(c.id); document.getElementById('tomenu')?.click(); await w(200);
  }
  return { ok, out, ext };
})();
