// Снимки машин одним листом. args: "0-4;имя" или "0,3,5;имя;ночь(0..3)"
(async () => {
  const g = __g, [ids, name, tod] = (window.__args || '0-3;cars').split(';'), T = g.T;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  const L = ids.includes('-') ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(ids.split('-').map(Number)) : ids.split(',').map(Number);
  if (tod) { g.OPT.tod = +tod; g.todSet(); }
  const V = [[0.72, 1.05, 7.0], [Math.PI - 0.68, 1.35, 7.0], [Math.PI / 2, 0.9, 7.4], [0.0, 0.95, 6.4]];
  const S = document.createElement('canvas'), x = S.getContext('2d'), cv = document.getElementById('gl'), out = [], cw = 960, ch = 540;
  S.width = cw * 2; S.height = ch * 2;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111';
  document.body.append(S);
  for (let r = 0; r < L.length; r++) {
    g.pickCar(L[r]); await new Promise(q => setTimeout(q, 500));
    const v = g.pv, P = g.P; let tri = 0;
    v.root.traverse(o => { if (o.isMesh && o.visible) tri += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    out.push(`${g.CARS[L[r]].id} ${g.CARS[L[r]].name}: ${Math.round(tri)} треугольников`);
    for (let k = 0; k < V.length; k++) {
      const [a0, h, R0] = V[k], G = v.g, a = P.yaw + a0, R = R0 * 0.86 + (G.L[0] - G.L[1] - 4.4) * 1.1 + (G.H - 1.1) * 1.4, y = v.root.position.y;
      const was = g.cam.fov;
      g.cam.position.set(v.root.position.x + Math.sin(a) * R, y + h, v.root.position.z + Math.cos(a) * R);
      g.cam.lookAt(v.root.position.x, y + G.H * 0.42, v.root.position.z);
      g.cam.fov = 36; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
      g.post.first = true; g.draw(); g.post.first = true; g.draw();
      const w = Math.min(cv.width, (cv.height * cw) / ch), hh = (w * ch) / cw;
      x.drawImage(cv, (cv.width - w) / 2, (cv.height - hh) / 2, w, hh, (k % 2) * cw, (k >> 1) * ch, cw, ch);
      g.cam.fov = was; g.cam.updateProjectionMatrix();
    }
    x.fillStyle = '#fff'; x.font = '700 26px sans-serif'; x.fillText(out.at(-1), 14, 32);
    await snap(`check/shots/${name}_${g.CARS[L[r]].id}.jpg`);
  }
  return { ok: true, out };
})();
