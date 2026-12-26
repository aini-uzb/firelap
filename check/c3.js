// Лампы и посадка деталей: лист на машину, ночь и день, с тормозом и без. args: "коды;приставка;что;обвес"
// что: n ночь, d день, z крупно лампы (ночь габарит, тормоз, задний ход, день). Снимки достаёт python tools/pics.py <имя>
(async () => {
  const g = __g, [ids = 'r34', pre = 'c3', what = 'ndz', kit = ''] = (window.__args || '').split(';'), out = [], ext = {}, cv = document.getElementById('gl');
  window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const wait = ms => new Promise(q => setTimeout(q, ms)), raf = window.requestAnimationFrame;
  g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id); g.OPT.wet = 0;
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111';
  const cam = (a, R, h, z, ty, fov = 30, side = 0) => {
    const P = g.P, p = g.pv.root.position, q = P.yaw + a, X = p.x + Math.sin(P.yaw) * z + Math.cos(P.yaw) * side, Z = p.z + Math.cos(P.yaw) * z - Math.sin(P.yaw) * side;
    g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R);
    g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + ty, Z); g.cam.fov = fov; g.cam.near = 0.05; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
  };
  const st = (brk, gear) => { const P = g.P; P.brk = brk; P.gear = gear; P.thr = gear < 0 ? 1 : 0; for (let k = 0; k < 6; k++) { g.pv.sync(P, g.pv.root.position.y, P.f, true, 1 / 60); } };
  const sheet = async (name, V, cols) => {
    const W = 1920 / cols, H = (W * 9) / 16, rows = Math.ceil(V.length / cols); S.width = 1920; S.height = H * rows;
    for (let i = 0; i < V.length; i++) {
      const [v, brk = 0, gear = 1] = V[i], y0 = g.pv.root.position.clone();
      for (let k = 0; k < 2; k++) { const P = g.P; P.brk = brk; P.gear = gear; P.thr = gear < 0 ? 1 : 0; g.advance(1 / 60); P.brk = brk; P.gear = gear; P.thr = gear < 0 ? 1 : 0; try { g.pv.sync(P, y0.y, P.f, true, 1 / 60); } catch (e) {} g.pv.root.position.copy(y0); g.pv.root.updateMatrixWorld(true); cam(...v); g.post.first = true; g.draw(); }
      const k = Math.min(cv.width / W, cv.height / H);
      x.drawImage(cv, (cv.width - W * k) / 2, (cv.height - H * k) / 2, W * k, H * k, (i % cols) * W, Math.floor(i / cols) * H, W, H);
      await wait(0);
    }
    ext[name] = S.toDataURL('image/jpeg', 0.86); S.remove();
  };
  for (const id of ids.split(' ')) {
    const i = g.CARS.findIndex(c => c.id == id);
    if (i < 0 || !(await g.need(i))) { out.push('ПЛОХО: нет машины ' + id); continue; }
    window.requestAnimationFrame = raf;
    if (kit) { g.OPT.sty[id] = Object.fromEntries(kit.split(',').map(q => [q.slice(0, 2), +q.slice(2)])); }
    g.pickCar(i); window.requestAnimationFrame = () => 0; await wait(60); g.pv.mz.value = 9;
    const G = g.pv.g, [z0, z1] = G.L, tl = G.tl || [0.6, 0.8, z1], hl = G.hl || [0.6, 0.65, z0];
    const go = async tod => { g.OPT.tod = tod; g.todSet(); g.SK?.flush?.(); for (let k = 0; k < 20; k++) { g.advance(1 / 60); g.draw(); } await wait(0); };
    const A = [0.62, 7.2, 1.25, 0, 0.55, 28], F = [0, 6.6, 0.9, 0.2, 0.6, 24], B = [2.55, 7.2, 1.4, 0, 0.58, 28], R = [3.1416, 6.6, 1.1, -0.2, 0.6, 24], Q = [1.5708, 8.6, 0.9, 0, 0.58, 28];
    const ZF = [0.35, 2.3, hl[1] + 0.25, z0 - 0.3, hl[1], 26, 0.45], ZR = [2.85, 2.3, tl[1] + 0.2, z1 + 0.25, tl[1], 26, 0.42], ZT = [3.1416, 3.2, tl[1] + 0.1, z1, tl[1] - 0.05, 32, 0];
    if (what.includes('n')) { await go(2); await sheet(`${pre}_${id}_n`, [[A], [F], [B], [R], [B, 1], [R, 1]], 2); }
    if (what.includes('z')) { await go(2); await sheet(`${pre}_${id}_z`, [[ZF], [ZR], [ZR, 1], [ZT, 0, -1]], 2); }
    if (what.includes('d')) { await go(0); await sheet(`${pre}_${id}_d`, [[A], [F], [B], [R], [ZF], [ZR]], 2); await sheet(`${pre}_${id}_s`, [[Q], [[1.4, 2.4, 0.5, G.hubs[0][1], 0.34]], [[1.75, 2.4, 0.5, G.hubs[2][1], 0.34]], [[3.1416, 3.4, 0.7, z1, 0.45, 34]]], 2); }
    window.requestAnimationFrame = raf; out.push(id);
  }
  return { ok: !out.some(s => /ПЛОХО/.test(s)), out, ext };
})();
