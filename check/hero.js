// Большой снимок машины без надписей для экрана загрузки. args: "номер;время суток;угол,высота,даль,вбок,прицел,угол обзора,сдвиг вправо 0..0.4;имя"
(async () => {
  const g = __g, [i, tod, v, name] = window.__args.split(';'), [an, h, R, dz, ty, fov, sh = 0] = v.split(',').map(Number), cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  g.OPT.tod = +tod; g.todSet(); g.pickCar(+i); await new Promise(q => setTimeout(q, 1200));
  const S = document.createElement('canvas'); S.width = 1920; S.height = 1080; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh'; document.body.append(S);
  const p = g.pv.root.position, a = g.P.yaw + (an * Math.PI) / 180, fx = Math.sin(g.P.yaw) * dz, fz = Math.cos(g.P.yaw) * dz;
  for (let k = 0; k < 8; k++) { g.cam.position.set(p.x + fx + Math.sin(a) * R, p.y + h, p.z + fz + Math.cos(a) * R); g.cam.lookAt(p.x + fx, p.y + ty, p.z + fz); g.cam.fov = fov; g.cam.setViewOffset(cv.width, cv.height, -sh * cv.width, 0, cv.width, cv.height); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); g.post.first = true; g.draw(); }
  const w = Math.min(cv.width, (cv.height * 16) / 9), hh = (w * 9) / 16; S.getContext('2d').drawImage(cv, (cv.width - w) / 2, (cv.height - hh) / 2, w, hh, 0, 0, 1920, 1080);
  await snap(`check/shots/${name}.png`);
  return { ok: true };
})();
