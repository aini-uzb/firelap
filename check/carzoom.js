// Новая машина крупно с любой точки, листом check/shots/cz_<код>.jpg. args: "код код;точка|точка;время суток;без краски"
// Точка: угол, расстояние, высота камеры, z, высота цели, обзор, вбок. Угол 0 спереди, 1.57 слева, 3.14 сзади. Пример: "m6;0.2,1.6,0.6,2.2,0.45|1.57,2,0.5,0,0.3"
(async () => {
  const g = __g, [ids, pts, tod = '0'] = (window.__args || 'e30;0.5,3,1,1.6,0.5').split(';'), out = [], cv = document.getElementById('gl');
  window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const wait = ms => new Promise(q => setTimeout(q, ms));
  g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id); g.OPT.tod = +tod; g.OPT.wet = 0; g.todSet();
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1920;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111';
  const cam = (a, R, h, z, ty, fov = 30, side = 0) => {
    const P = g.P, p = g.pv.root.position, q = P.yaw + a, X = p.x + Math.sin(P.yaw) * z + Math.cos(P.yaw) * side, Z = p.z + Math.cos(P.yaw) * z - Math.sin(P.yaw) * side;
    g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R);
    g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + ty, Z); g.cam.fov = fov; g.cam.near = 0.05; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
  };
  const sheet = async (name, V) => {
    const n = V.length, cols = n > 1 ? 2 : 1, rows = Math.ceil(n / cols), W = 1920 / cols, H = (W * 9) / 16; S.height = H * rows; document.body.append(S);
    for (let i = 0; i < n; i++) {
      V[i](); g.post.first = true; g.draw(); V[i](); g.post.first = true; g.draw();
      const k = Math.min(cv.width / W, cv.height / H);
      x.drawImage(cv, (cv.width - W * k) / 2, (cv.height - H * k) / 2, W * k, H * k, (i % cols) * W, Math.floor(i / cols) * H, W, H);
      await wait(0);
    }
    await snap(`check/shots/${name}.jpg`); S.remove();
  };
  const V = pts.split('|').map(p => p.split(',').map(Number)), raf = window.requestAnimationFrame;
  for (const id of ids.split(' ')) {
    const i = g.CARS.findIndex(c => c.id == id);
    if (i < 0 || !(await g.need(i))) { out.push('ПЛОХО: нет машины ' + id); continue; }
    g.pickCar(i); window.requestAnimationFrame = () => 0; await wait(60); g.pv.mz.value = 9;
    for (let k = 0; k < 30; k++) { g.advance(1 / 60); g.draw(); }
    await sheet('cz_' + id, V.map(v => () => cam(...v)));
    window.requestAnimationFrame = raf; out.push(id);
  }
  return { ok: !out.some(s => /ПЛОХО/.test(s)), out };
})();
