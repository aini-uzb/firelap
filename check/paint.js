// Мастерская крупно: полосы, краска, тонировка на любой машине. args: "приставка;код код;ключ=значение,ключ=значение|…;точка (как в carzoom)"
// Пример: "pt;r8 rs5;lk=1,lc=16777215|lk=2|tint=3|fin=5;0.7,6,1.6,0,0.55,34". Лист check/shots/<приставка>_<код>.jpg
(async () => {
  const g = __g, [p, ids, sets, pt = '0.7,6.4,1.7,0,0.55,34', tod = '0'] = (window.__args || 'pt;e30;lk=1').split(';'), out = [], cv = document.getElementById('gl');
  window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const wait = ms => new Promise(q => setTimeout(q, ms));
  g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id); g.OPT.tod = +tod; g.OPT.wet = 0; g.todSet();
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1920; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111';
  const V = pt.split('|').map(s => s.split(',').map(Number)), cam = (a, R, h, z, ty, fov = 34) => {
    const P = g.P, r = g.pv.root.position, q = P.yaw + a, X = r.x + Math.sin(P.yaw) * z, Z = r.z + Math.cos(P.yaw) * z;
    g.cam.position.set(X + Math.sin(q) * R, r.y + h, Z + Math.cos(q) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(X, r.y + ty, Z); g.cam.fov = fov; g.cam.near = 0.05; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
  };
  const L = sets.split('|').map(s => Object.fromEntries(s.split(',').filter(Boolean).map(q => q.split('=')).map(([k, v]) => [k, /^-?[\d.]+$/.test(v) ? +v : v]))), raf = window.requestAnimationFrame;
  for (const id of ids.split(' ')) {
    const i = g.CARS.findIndex(c => c.id == id); if (i < 0 || !(await g.need(i))) { out.push('ПЛОХО: нет машины ' + id); continue; }
    g.OPT.sty[id] = {}; g.pickCar(i); window.requestAnimationFrame = () => 0; await wait(60); g.pv.mz.value = 9; for (let k = 0; k < 30; k++) { g.advance(1 / 60); g.draw(); }
    const n = L.length * V.length, C = Math.min(n, n > 12 ? 5 : n > 6 ? 4 : 3), W = 1920 / C, H = (W * 9) / 16; S.height = H * Math.ceil(n / C); document.body.append(S); let j = 0;
    for (const s of L) for (const v of V) {
      g.OPT.sty[id] = s; __w(g.pv, g.CARS[i]); for (let k = 0; k < 2; k++) { cam(...v); g.post.first = true; g.draw(); }
      const k = Math.min(cv.width / W, cv.height / H); x.drawImage(cv, (cv.width - W * k) / 2, (cv.height - H * k) / 2, W * k, H * k, (j % C) * W, Math.floor(j / C) * H, W, H); j++; await wait(0);
    }
    await snap(`check/shots/${p}_${id}.jpg`); S.remove(); g.OPT.sty[id] = {}; __w(g.pv, g.CARS[i]); window.requestAnimationFrame = raf; out.push(id);
  }
  return { ok: !out.some(s => /ПЛОХО/.test(s)), out };
})();
