// Вид из машины, с капота и сзади. args: "номера машин;виды (0 сзади, 1 салон, 2 капот, 3 бампер);время суток;имя"
(async () => {
  const g = __g, [ids, cams, tod, name] = window.__args.split(';'), w = t => new Promise(q => setTimeout(q, t)), cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.95;
  const I = ids.split(','), C = cams.split(','), S = document.createElement('canvas'), x = S.getContext('2d'), W = 960, H = 540; S.width = W * C.length; S.height = H * I.length;
  for (let r = 0; r < I.length; r++) {
    await g.need(+I[r]); (g.OPT.have ||= []).push(g.CARS[+I[r]].id); g.setCur(null); g.OPT.mode = 0; g.OPT.tod = +tod; g.pickCar(+I[r]); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 60 * 9; i++) g.advance(1 / 60);
    for (let c = 0; c < C.length; c++) { g.setCam(+C[c]); for (let i = 0; i < 40; i++) g.advance(1 / 60); g.post.first = true; g.draw(); g.draw(); const q = Math.min(cv.width, (cv.height * W) / H), h = (q * H) / W; x.drawImage(cv, (cv.width - q) / 2, (cv.height - h) / 2, q, h, c * W, r * H, W, H); }
    g.setCam(0);
  }
  await w(100);
  return { ok: true, jpg: S.toDataURL('image/jpeg', 0.86) };
})();
