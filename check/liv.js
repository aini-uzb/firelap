// Рисунки и гоночный номер на всех машинах. args: "номера машин;номера рисунков;время суток;имя"
(async () => {
  const g = __g, [ids, ls, tod] = window.__args.split(';'), cv = document.getElementById('gl'), W = 480, H = 270, UI = await import('game://play/ui2.js'); localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  g.OPT.tod = +tod; g.todSet(); const I = ids.split(',').map(Number), L = ls.split(',').map(Number), S = document.createElement('canvas'), x = S.getContext('2d'); S.width = W * L.length; S.height = H * I.length;
  for (let r = 0; r < I.length; r++) {
    const c = g.CARS[I[r]]; (g.OPT.sty ||= {})[c.id] = { ...(g.OPT.sty[c.id] || {}), num: '63' }; g.pickCar(I[r]); g.UX.rebuild(); g.pv.mz.value = 9; await new Promise(q => setTimeout(q, 400));
    for (let k = 0; k < L.length; k++) {
      UI.wear(g.pv, c, { ...UI.DEF, ...UI.KDF[c.id], num: '63', lk: L[k], lc: 0xf2efe6 }); const p = g.pv.root.position, a = g.P.yaw + ((k % 2 ? 118 : 58) * Math.PI) / 180;
      g.cam.position.set(p.x + Math.sin(a) * 5.4, p.y + (k % 3 == 2 ? 3.2 : 1.5), p.z + Math.cos(a) * 5.4); g.cam.lookAt(p.x, p.y + 0.55, p.z); g.cam.fov = 40; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); g.post.first = true; g.draw(); g.post.first = true; g.draw();
      const w = Math.min(cv.width, (cv.height * W) / H), hh = (w * H) / W; x.drawImage(cv, (cv.width - w) / 2, (cv.height - hh) / 2, w, hh, k * W, r * H, W, H); x.font = '700 18px sans-serif'; x.fillStyle = '#ffd23a'; x.fillText(c.name.split(' ').pop() + ' ' + L[k], k * W + 8, r * H + 22);
    }
  }
  return { ok: true, jpg: S.toDataURL('image/jpeg', 0.87) };
})();
