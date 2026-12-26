// Вид из салона всех машин на ходу: виден ли руль, дорога, приборы. args: "коды через пробел или all;время суток". Листы по 20 машин: check/shots/salon_1.jpg …
(async () => {
  const g = __g, cv = document.getElementById('gl'), [ids = 'all', tod = '0'] = (window.__args || '').split(';'), W = 480, H = 270, N = 20, ext = {}, out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.95;
  const L = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off && (ids == 'all' || ids.split(' ').includes(c.id)));
  for (let a = 0; a < L.length; a += N) {
    const Q = L.slice(a, a + N), S = document.createElement('canvas'), x = S.getContext('2d'); S.width = W * 4; S.height = H * Math.ceil(Q.length / 4);
    for (const [n, [c, i]] of Q.entries()) {
      if (!(await g.need(i))) { out.push('ПЛОХО: не загрузилась ' + c.id); continue; }
      (g.OPT.have ||= []).push(c.id); g.setCur(null); g.OPT.mode = 0; g.OPT.tod = +tod; g.pickCar(i); g.start(); g.setCur(null); g.todSet(); for (let q = 0; q < 330; q++) g.advance(1 / 60);
      g.setCam(1); for (let q = 0; q < 20; q++) g.advance(1 / 60); g.post.first = true; g.draw(); g.draw();
      const q = Math.min(cv.width, (cv.height * W) / H), h = (q * H) / W, X = (n % 4) * W, Y = Math.floor(n / 4) * H; x.drawImage(cv, (cv.width - q) / 2, (cv.height - h) / 2, q, h, X, Y, W, H);
      x.font = '700 16px sans-serif'; x.fillStyle = '#ffd23a'; x.fillText(c.id, X + 6, Y + 18); g.setCam(0);
      // видна ли верхняя дуга руля: место в кадре, доля высоты сверху
      const v = g.pv, p = v.steer.getWorldPosition(new g.T.Vector3()), e = v.body.localToWorld(new g.T.Vector3(...v.g.eye)), d = e.distanceTo(p), y = e.y - p.y; out.push(`${c.id}: руль ниже глаз на ${(Math.atan2(y - 0.15, Math.sqrt(Math.max(0, d * d - y * y))) * 57.3).toFixed(0)}° (верх), край кадра 30°`);
    }
    ext['salon_' + (a / N + 1)] = S.toDataURL('image/jpeg', 0.84);
  }
  return { ok: !out.some(s => /ПЛОХО/.test(s)), out, ext };
})();
