// Крупный план. args: "номера машин;имя;время суток;угол,высота,даль,вбок,прицел по высоте|следующий вид..."
(async () => {
  const g = __g, [ids, name, tod, vs] = window.__args.split(';'), cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  g.OPT.tod = +tod; g.todSet();
  const V = vs.split('|').map(v => v.split(',').map(Number)), S = document.createElement('canvas'), x = S.getContext('2d'), L = ids.split(',').map(Number), out = [];
  const cols = Math.min(2, V.length * L.length), rows = Math.ceil((V.length * L.length) / cols); S.width = 1920; S.height = 1080;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  let n = 0;
  for (const i of L) {
    g.pickCar(i); await new Promise(q => setTimeout(q, 500));
    for (const [an, h, R, dz, ty] of V) {
      const v = g.pv, a = g.P.yaw + (an * Math.PI) / 180, p = v.root.position, fx = Math.sin(g.P.yaw) * dz, fz = Math.cos(g.P.yaw) * dz, f = g.cam.fov;
      g.cam.position.set(p.x + fx + Math.sin(a) * R, p.y + h, p.z + fz + Math.cos(a) * R); g.cam.lookAt(p.x + fx, p.y + ty, p.z + fz); g.cam.fov = 36; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
      g.post.first = true; g.draw(); g.post.first = true; g.draw();
      const w = 1920 / cols, hh = 1080 / rows, k = Math.min(cv.width / w, cv.height / hh);
      x.drawImage(cv, (cv.width - w * k) / 2, (cv.height - hh * k) / 2, w * k, hh * k, (n % cols) * w, Math.floor(n / cols) * hh, w, hh); n++;
      g.cam.fov = f; g.cam.updateProjectionMatrix();
    }
  }
  await snap(`check/shots/${name}.jpg`);
  return { ok: true, out };
})();
