// Подъёмные фары NSX и 348: днём закрыты, ночью открываются, у разбитой остаются, без капота прячутся; вид спереди, сбоку, сверху. args: "номера машин"
(async () => {
  const g = __g, I = (window.__args || '28,25').split(',').map(Number), w = t => new Promise(q => setTimeout(q, t)), cv = document.getElementById('gl'), out = [], ext = {}; let ok = true; const yes = (n, a) => { if (!a) ok = false; out.push((a ? 'верно: ' : 'ПЛОХО: ') + n); };
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.9; g.setCur(null); g.OPT.mode = 7; g.OPT.wet = 0; const raf = window.requestAnimationFrame;
  for (const i of I) {
    const c = g.CARS[i]; await g.need(i); (g.OPT.have ||= []).push(c.id); g.pickCar(i); const S = document.createElement('canvas'), x = S.getContext('2d'), W = 480, H = 270; S.width = W * 4; S.height = H * 2;
    for (const [r, tod] of [[0, 0], [1, 2]]) {
      g.OPT.tod = tod; g.start(); g.setCur(null); g.todSet(); window.requestAnimationFrame = () => 0; for (let k = 0; k < 60 * 9; k++) g.advance(1 / 60);
      const V = g.pv; yes(`${c.id}: ${tod ? 'ночью открыты' : 'днём закрыты'}`, tod ? V.podK > 0.99 && V.podR.visible : V.podK < 0.01 && !V.podR.visible); const G = V.g;
      for (const [k, [a, R, h, z, y, f]] of [[0, 5.2, 0.95, 0.6, 0.55, 30], [0.75, 4.6, 1.2, 0.9, 0.55, 30], [1.57, 4.2, 0.95, 1.4, 0.6, 28], [0.35, 3.4, 1.9, 1.5, 0.6, 30]].entries()) {
        for (let j = 0; j < 2; j++) { const p = V.root.position, q = g.P.yaw + a, X = p.x + Math.sin(g.P.yaw) * z, Z = p.z + Math.cos(g.P.yaw) * z; g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + y, Z); g.cam.fov = f; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); g.post.first = true; g.draw(); }
        const m = Math.min(cv.width / W, cv.height / H); x.drawImage(cv, (cv.width - W * m) / 2, (cv.height - H * m) / 2, W * m, H * m, k * W, r * H, W, H);
      }
      if (tod) { g.tearP(V, g.P, 'h'); for (let k = 0; k < 5; k++) g.advance(1 / 60); yes(c.id + ': без капота спрятаны', !V.podR.visible); V.repair(); for (let k = 0; k < 5; k++) g.advance(1 / 60); yes(c.id + ': после починки снова видны', V.podR.visible); g.OPT.tod = 0; g.todSet(); for (let k = 0; k < 90; k++) g.advance(1 / 60); yes(c.id + ': рассвело, закрылись', !V.podR.visible); }
      window.requestAnimationFrame = raf; await w(30);
    }
    ext['pod_' + c.id] = S.toDataURL('image/jpeg', 0.88); g.mode?.('menu'); document.getElementById('tomenu')?.click(); await w(300);
  }
  return { ok, out, ext };
})();
