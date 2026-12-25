// Полиция вблизи в режиме «Погоня». args: "время суток;имя"
(async () => {
  const g = __g, [tod, name] = window.__args.split(';'), w = t => new Promise(q => setTimeout(q, t)); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.7;
  g.setCur(null); g.OPT.mode = 6; g.OPT.tod = +tod; g.pickCar(10); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 60 * 16; i++) g.advance(1 / 60);
  const c = g.riv.filter(q => !q.out && !q.hid).sort((a, b) => Math.hypot(a.x - g.P.x, a.z - g.P.z) - Math.hypot(b.x - g.P.x, b.z - g.P.z))[0]; await w(300); await snap(`check/shots/${name}_0.png`);
  if (c) for (const [n, an, R, h] of [[1, 36, 5.4, 1.2], [2, 150, 5.4, 1.3]]) { const a = c.yaw + (an * Math.PI) / 180, y = c.y ?? g.P.y ?? 0; const V = (typeof g.views == 'function' ? g.views() : g.views)[c.vi + 1] || g.vOf?.(c), p = V.root.position; const f = g.cam.position.clone(), q = g.cam.quaternion.clone(); g.cam.position.set(p.x + Math.sin(a) * R, p.y + h, p.z + Math.cos(a) * R); g.cam.lookAt(p.x, p.y + 0.55, p.z); g.cam.updateMatrixWorld(); g.post.first = true; g.draw(); g.post.first = true; g.draw(); const S = document.getElementById('gl').toDataURL('image/jpeg', 0.9); (window.__im = window.__im || []).push(S); }
  const C = document.createElement('canvas'), x = C.getContext('2d'); C.width = 1920; C.height = 540; let k = 0; for (const s of window.__im || []) { const i = new Image(); i.src = s; await i.decode(); x.drawImage(i, k++ * 960, 0, 960, 540); }
  return { ok: true, есть: !!c, jpg: C.toDataURL('image/jpeg', 0.88) };
})();
