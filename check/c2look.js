// Свои машины одним запуском, лист на машину: ночь и день, целиком и крупно фара и фонарь, габарит, тормоз, задний ход.
// args: "коды;приставка". Листы уходят в ext (достать: python tools/pics.py приставка_код). Работает и до, и после общего света ламп (game/lamps.js)
(async () => {
  const g = __g, cv = document.getElementById('gl'), w = t => new Promise(q => setTimeout(q, t)), [ids, pre = 'c2'] = (window.__args || 'e30').split(';'), out = [], ext = {}, W = 640, H = 360, C = 4; let ok = true;
  // середина фары и фонаря: x, y, z
  const B = { e30: [.49, .642, 2.06, .5, .7, -2.17], b1m: [.6, .735, 2.05, .62, .92, -2.05], m4: [.67, .665, 2.25, .6, .85, -2.3], m6: [.7, .65, 2.2, .68, .84, -2.25], m8: [.72, .72, 2.2, .62, .9, -2.35], rs5: [.67, .72, 2.18, .6, .88, -2.25], r8: [.68, .63, 1.95, .63, .85, -2.2], etron: [.72, .72, 2.25, .6, .83, -2.4], a45: [.68, .69, 2.05, .66, .92, -2.03], amggt: [.76, .63, 2.02, .63, .78, -2.2], sl65: [.71, .58, 2.08, .64, .68, -2.2], ghost: [.7, .84, 2.55, .72, .94, -2.63], delta: [.47, .715, 2.02, .66, .75, -1.98] };
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0; g.setCur(null); g.OPT.mode = 7; g.OPT.wet = 0; const raf = window.requestAnimationFrame, PI = Math.PI;
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  for (const id of ids.split(' ')) {
    const i = g.CARS.findIndex(c => c.id == id);
    if (i < 0 || !(await g.need(i))) { ok = false; out.push('ПЛОХО: не загрузилась ' + id); continue; }
    (g.OPT.have ||= []).push(id); delete g.OPT.cols[id]; g.OPT.sty[id] = { col: g.CARS[i].col }; g.pickCar(i); // заводская машина
    const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = W * C; S.height = H * 4; let n = 0;
    const cap = t => { const m = Math.min(cv.width / W, cv.height / H), X = (n % C) * W, Y = Math.floor(n / C) * H; x.drawImage(cv, (cv.width - W * m) / 2, (cv.height - H * m) / 2, W * m, H * m, X, Y, W, H); x.font = '600 15px sans-serif'; x.fillStyle = '#ffd23a'; x.fillText((n ? '' : id + '  ') + t, X + 6, Y + 18); n++; };
    const look = ([a, R, h, z, y, f, sx = 0]) => { for (let j = 0; j < 2; j++) { const p = g.pv.root.position, yaw = g.P.yaw, s = Math.sin(yaw), k = Math.cos(yaw), X = p.x + s * z + k * sx, Z = p.z + k * z - s * sx, q = yaw + a; g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + y, Z); g.cam.fov = f; g.cam.near = 0.1; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); g.post.first = true; g.draw(); } };
    const [fx, fy, fz, rx, ry, rz] = B[id], F34 = [.62, 6.4, 1.15, 0, .55, 30], FR = [0, 6.4, .8, .3, .6, 26], R34 = [PI - .6, 6.6, 1.25, 0, .6, 30], RR = [PI, 6.4, 1, -.3, .62, 26], fc = [.4, 2.1, fy + .15, fz - .15, fy, 24, fx], rc = [PI - .3, 2.1, ry + .15, rz + .12, ry, 24, rx];
    for (const tod of [2, 0]) {
      g.OPT.tod = tod; g.start(); g.setCur(null); g.todSet(); window.requestAnimationFrame = () => 0; for (let k = 0; k < 40; k++) g.advance(1 / 60); g.pv.mz.value = 9; // краска проявлена целиком
      const V = g.pv, st = (a, b, z) => { if (V.lpU) V.lpU.lpM.value.set(a, b, z, 1); else V.brk.emissiveIntensity = b || z ? 15 : 1.7; };
      if (tod) { st(1.3, 0, 0); for (const [v, t] of [[F34, 'ночь'], [FR, ''], [fc, 'фара'], [R34, 'габарит'], [RR, 'габарит'], [rc, 'габарит']]) { look(v); cap(t); } st(1.3, 1, 0); look(rc); cap('тормоз'); st(1.3, 0, 1); look(rc); cap('задний ход'); }
      else { st(.55, 0, 0); for (const [v, t] of [[F34, 'день'], [FR, ''], [R34, ''], [RR, ''], [fc, 'фара'], [rc, 'фонарь'], [[PI / 2, 7.6, .85, 0, .6, 28], 'сбоку'], [[.25, 5.2, 2.6, .6, .6, 30], 'сверху']]) { look(v); cap(t); } }
      window.requestAnimationFrame = raf; await w(20);
    }
    ext[pre + '_' + id] = S.toDataURL('image/jpeg', .9); document.getElementById('tomenu')?.click(); await w(200); out.push(id);
  }
  return { ok, out, ext };
})();
