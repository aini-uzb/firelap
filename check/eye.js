// Руль из салона: пробные места глаз и руля. args: "номер машины:глаз y,глаз z,руль y,руль z/ещё вариант|другая машина:…" (сдвиги в метрах; 0,0,0,0 как есть)
(async () => {
  const g = __g, cv = document.getElementById('gl'), J = window.__args.split('|').map(a => a.split(':')), W = 640, H = 360, S = document.createElement('canvas'), x = S.getContext('2d');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.95;
  S.width = W * Math.max(...J.map(j => j[1].split('/').length)); S.height = H * J.length;
  for (let r = 0; r < J.length; r++) {
    const i = +J[r][0], V = J[r][1].split('/');
    await g.need(i); (g.OPT.have ||= []).push(g.CARS[i].id); g.setCur(null); g.OPT.mode = 0; g.OPT.tod = 1; g.pickCar(i); g.start(); g.setCur(null); g.todSet();
    for (let q = 0; q < 540; q++) g.advance(1 / 60);
    g.setCam(1);
    const v = g.P.view || g.pv, E = [...v.g.eye], P = v.steer.position.clone();
    for (let c = 0; c < V.length; c++) {
      const [a, b, e, f] = V[c].split(',').map(Number);
      v.g.eye[1] = E[1] + a; v.g.eye[2] = E[2] + b; v.steer.position.set(P.x, P.y + e, P.z + f);
      for (let q = 0; q < 20; q++) g.advance(1 / 60); g.post.first = true; g.draw(); g.draw();
      const q = Math.min(cv.width, (cv.height * W) / H), h = (q * H) / W;
      x.drawImage(cv, (cv.width - q) / 2, (cv.height - h) / 2, q, h, c * W, r * H, W, H);
    }
    v.g.eye[1] = E[1]; v.g.eye[2] = E[2]; v.steer.position.copy(P); g.setCam(0);
  }
  return { ok: true, jpg: S.toDataURL('image/jpeg', 0.86) };
})();
