// Колёса на пределе: руль до упора влево и вправо, подвеска сжата, кузов в крене, камера у арки. args: "номера машин;время суток;имя"
(async () => {
  const g = __g, [ids, tod] = window.__args.split(';'), cv = document.getElementById('gl'), W = 640, H = 360, S = document.createElement('canvas'), x = S.getContext('2d'), L = ids.split(',').map(Number);
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); g.OPT.tod = +tod; g.todSet();
  // угол, высота, даль, вдоль машины, прицел; руль, крен, клевок, сжатие, сторона (1 перед, -1 зад)
  const V = [[70, .42, 1.9, 1, .42, .6, 0, 0, 0], [70, .42, 1.9, 1, .42, -.6, 0, 0, 0], [34, .32, 2.1, 1, .36, .6, .03, .03, -.03], [112, .9, 1.9, 1, .4, -.6, -.03, .03, -.03], [100, .4, 1.9, -1, .42, 0, .03, -.03, -.03]];
  S.width = W * V.length; S.height = H * L.length;
  for (let r = 0; r < L.length; r++) {
    g.pickCar(L[r]); await new Promise(q => setTimeout(q, 400)); const P = g.P, G = g.pv.g;
    for (let c = 0; c < V.length; c++) {
      const [an, h, R, sd, ty, st, ro, pi, he] = V[c], z = G.hubs[sd > 0 ? 0 : 2][1]; P.steer = st; P.roll = ro; P.pitch = pi; P.heave = he;
      g.pv.sync(P, g.pv.root.position.y, P.f || { tx: 0, ty: 0, tz: 0, bank: 0 }, true, 1 / 60); g.pv.root.updateMatrixWorld(true);
      const p = g.pv.root.position, a = P.yaw + (an * Math.PI) / 180, fx = Math.sin(P.yaw) * z + Math.cos(P.yaw) * .8, fz = Math.cos(P.yaw) * z - Math.sin(P.yaw) * .8;
      g.cam.position.set(p.x + fx + Math.sin(a) * R, p.y + h, p.z + fz + Math.cos(a) * R); g.cam.lookAt(p.x + fx, p.y + ty, p.z + fz); g.cam.fov = 38; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
      g.post.first = true; g.draw(); g.post.first = true; g.draw(); const w = Math.min(cv.width, (cv.height * W) / H), hh = (w * H) / W; x.drawImage(cv, (cv.width - w) / 2, (cv.height - hh) / 2, w, hh, c * W, r * H, W, H);
      x.font = '700 22px sans-serif'; x.fillStyle = '#ffd23a'; if (!c) x.fillText(g.CARS[L[r]].name, 10, r * H + 26);
    }
    P.steer = P.roll = P.pitch = P.heave = 0;
  }
  return { ok: true, jpg: S.toDataURL('image/jpeg', 0.88) };
})();
