// Машины со всех сторон, по листу на каждую: check/shots/ar_<код>.jpg (спереди, 3/4, 3/4 с другой стороны, сбоку, 3/4 сзади, сзади).
// args: "коды через пробел или all;время суток;краска #rrggbb или пусто;вид: a вокруг, n нос крупно, s корма крупно;приставка"
(async () => {
  const g = __g, [ids = 'all', tod = '0', col = '', what = 'a', pre = 'ar'] = (window.__args || '').split(';'), out = [], cv = document.getElementById('gl');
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
  const raf = window.requestAnimationFrame, all = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off);
  for (const [c, i] of all) {
    const id = c.id; if (ids != 'all' && !ids.split(' ').includes(id)) continue;
    if (!(await g.need(i))) { out.push('ПЛОХО: не загрузилась ' + id); continue; }
    if (col) g.OPT.cols[id] = parseInt(col.slice(1), 16); else delete g.OPT.cols[id];
    g.pickCar(i); window.requestAnimationFrame = () => 0; await wait(60); g.pv.mz.value = 9;
    for (let k = 0; k < 24; k++) { g.advance(1 / 60); g.draw(); }
    const G = g.pv.g, L = G.L, H = G.H, zf = G.hubs[0][1];
    const V = what == 'n' ? [[0, 3.1, 0.75, L[0] - 0.4, 0.5], [0.5, 2.9, 0.85, L[0] - 0.55, 0.5], [-0.5, 2.9, 0.85, L[0] - 0.55, 0.5], [0.12, 2.7, 1.5, L[0] - 0.6, 0.5]]
      : what == 's' ? [[Math.PI, 3.1, 0.9, L[1] + 0.4, 0.55], [2.6, 2.9, 1.0, L[1] + 0.55, 0.55], [-2.6, 2.9, 1.0, L[1] + 0.55, 0.55], [3.0, 2.7, 1.7, L[1] + 0.6, 0.6]]
        : [[0, 6.2, 0.9, 0.2, 0.55], [0.6, 7.2, 1.2, 0, 0.5], [-0.75, 7.0, 0.75, 0, 0.5], [1.5708, 8.6, 0.85, 0, 0.55], [2.5, 7.2, 1.35, 0, 0.55], [Math.PI, 6.2, 1.1, -0.2, 0.6]];
    const n = V.length, W = 960, h = 540; S.height = (h * n) / 2; document.body.append(S);
    for (let j = 0; j < n; j++) {
      const v = [...V[j]]; if (H > 1.6 && what == 'a') { v[1] *= 1.18; v[4] = H * 0.42; }
      cam(...v); g.post.first = true; g.draw(); cam(...v); g.post.first = true; g.draw();
      x.drawImage(cv, (j % 2) * W, (j >> 1) * h, W, h); await wait(0);
    }
    x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.fillText(id + '  ' + c.name, 14, 34);
    await snap(`check/shots/${pre}_${id}.jpg`); S.remove(); window.requestAnimationFrame = raf; out.push(id);
  }
  return { ok: !out.some(s => /ПЛОХО/.test(s)), out };
})();
