// Новые машины крупно, листом: check/shots/nc_<код>_<что>.jpg. args: "код код;что;время суток;погода"
// Что: g целиком с четырёх сторон, f фары, колесо, корма, салон, b сорваны все панели, k с обвесом мастерской, r в гонке: погоня, сбоку, спереди, из салона, l окно «Машины»
(async () => {
  const g = __g, [ids, what = 'gf', tod = '3', wet = '0'] = (window.__args || 'e30;gf').split(';'), out = [], cv = document.getElementById('gl');
  window.__noin = 1; window.__auto = 0.9;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const wait = ms => new Promise(q => setTimeout(q, ms)), raf = window.requestAnimationFrame;
  g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id); // куплены все: иначе гараж вернёт свою
  g.OPT.tod = +tod; g.OPT.wet = +wet; g.todSet();
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1920;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111';
  const cam = (a, R, h, z, ty, fov = 30, side = 0) => {
    const P = g.P, p = g.pv.root.position, q = P.yaw + a, X = p.x + Math.sin(P.yaw) * z + Math.cos(P.yaw) * side, Z = p.z + Math.cos(P.yaw) * z - Math.sin(P.yaw) * side;
    g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R);
    g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + ty, Z); g.cam.fov = fov; g.cam.near = 0.05; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
  };
  const sheet = async (name, V) => {
    const n = V.length, cols = n > 1 ? 2 : 1, rows = Math.ceil(n / cols), W = 1920 / cols, H = (W * 9) / 16; S.height = H * rows; document.body.append(S);
    for (let i = 0; i < n; i++) {
      V[i](); g.post.first = true; g.draw(); V[i](); g.post.first = true; g.draw();
      const k = Math.min(cv.width / W, cv.height / H);
      x.drawImage(cv, (cv.width - W * k) / 2, (cv.height - H * k) / 2, W * k, H * k, (i % cols) * W, Math.floor(i / cols) * H, W, H);
      await wait(0);
    }
    await snap(`check/shots/${name}.jpg`); S.remove();
  };
  for (const id of ids.split(' ')) {
    const i = g.CARS.findIndex(c => c.id == id);
    if (i < 0) { out.push('ПЛОХО: нет машины ' + id); continue; }
    // самая долгая остановка, пока машину везут: это и есть рывок в гараже
    let gap = 0, tl = performance.now(), mk = 0; const M0 = g.GAR.g.make, tm = setInterval(() => { const n = performance.now(); gap = Math.max(gap, n - tl); tl = n; }, 1);
    g.GAR.g.make = k => { const a = performance.now(), v = M0(k); mk = performance.now() - a; return v; };
    const t0 = performance.now(), ok = await g.need(i), t1 = performance.now(); clearInterval(tm); g.GAR.g.make = M0;
    if (!ok) { out.push('ПЛОХО: не загрузилась ' + id); continue; }
    g.pickCar(i); window.requestAnimationFrame = () => 0; await wait(60); g.pv.mz.value = 9;
    for (let k = 0; k < 30; k++) { g.advance(1 / 60); g.draw(); }
    const v = g.pv, G = v.g, L = G.L; let tr = 0, n = 0;
    v.root.traverse(o => { if (o.isMesh && o.visible && o.geometry.index) { n++; tr += o.geometry.index.count / 3; } });
    out.push(`${id}: привезли за ${Math.round(t1 - t0)} мс, сборка ${mk.toFixed(0)} мс, дольше всего кадр стоял ${gap.toFixed(0)} мс, деталей ${n}, граней ${Math.round(tr)}, свой салон ${G.own ? 'да' : 'нет'}, панели ${Object.keys(v.pn).join('')}`);
    const C = (...a) => () => cam(...a), sx = Math.sign(G.eye[0]);
    if (what.includes('g')) await sheet(`nc_${id}_g`, [C(0.62, 7.6, 1.25, 0, 0.55), C(2.55, 7.6, 1.4, 0, 0.58), C(1.5708, 8.4, 0.95, 0, 0.58), C(3.05, 7.2, 2.2, 0, 0.5)]);
    if (what.includes('f')) await sheet(`nc_${id}_f`, [C(0.42, 2.7, 0.95, L[0] - 0.4, 0.55), C(1.4, 2.4, 0.5, G.hubs[0][1], 0.34), C(2.8, 3.1, 0.95, L[1] + 0.3, 0.55), C(1.2, 2.2, 1.5, 0.15, 0.95, 34), C(0.05, 0.01, G.eye[1] - 0.02, G.eye[2] - 0.12, G.eye[1] - 0.05, 66, G.eye[0]), C(2.3, 4.6, 0.12, 0, 0.35)]);
    if (what.includes('b')) {
      for (const k in v.pn) { v.pn[k].g.visible = false; v.pn[k].st = 2; }
      g.draw();
      await sheet(`nc_${id}_b`, [C(0.5, 5.4, 2.3, 0.5, 0.5), C(2.6, 5.4, 2.1, -0.5, 0.5), C(0.12, 3.4, 1.9, 1.3, 0.6), C(3.0, 3.4, 1.6, -1.3, 0.6)]);
      v.repair(); g.draw();
    }
    if (what.includes('k')) { // обвес мастерской, если он есть у машины
      const K = G.kit || {}, s = { ...(g.OPT.sty[id] || {}) }; for (const k in K) s[k] = K[k][0];
      g.OPT.sty[id] = s; g.UX.restyle(); g.advance(1 / 60); g.draw(); out.push('обвес: ' + (v.xt || []).length + ' деталей ' + JSON.stringify(K));
      await sheet(`nc_${id}_k`, [C(0.62, 6.2, 1.1, 0.3, 0.5), C(2.55, 6.2, 1.0, -0.3, 0.45), C(0.3, 3.0, 1.35, L[0] - 0.9, 0.6), C(1.25, 3.4, 0.7, 0.1, 0.25)]);
      g.OPT.sty[id] = {}; g.UX.restyle();
    }
    if (what.includes('r')) {
      g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; if (g.CARS.some(c => c.ext)) await g.line(g.CARS.map((c, k) => (c.ext ? k : -1)).filter(k => k >= 0).slice(0, 4).map((k, s) => [s, k, g.CARS[k].cols?.[s % 3] ?? g.CARS[k].col]));
      g.start(); g.setCur(null); g.todSet(); for (let k = 0; k < 600; k++) g.advance(1 / 60);
      const c = g.riv.slice(0, 4).map(q => [g.views()[q.vi + 1].cfg.id, Math.round(q.dist - g.P.dist)]); out.push('рядом: ' + c.map(q => q.join(' ')).join(', '));
      document.body.classList.add('intro');
      g.riv.forEach((q, k) => k < 4 && (q.place(g.P.dist + [7, 13, -7, 20][k], [3, -1, 3, 2][k]), (q.v = 30)));
      for (let k = 0; k < 4; k++) g.advance(1 / 60);
      const cg = [0, 1, 2].map(k => () => 0);
      await sheet(`nc_${id}_r`, [() => {}, C(1.75, 7.4, 1.2, 0, 0.6, 40), C(0.45, 7.4, 1.15, 0.5, 0.6, 40), () => { g.setCam(1); g.advance(1 / 60); }]); g.setCam(0);
      g.mode('menu');
    }
    window.requestAnimationFrame = raf;
    if (what.includes('l')) { g.toMenu?.(); g.tabTo('car'); raf(() => 0); for (let k = 0; k < 40; k++) { g.advance(1 / 60); g.MENU.tick(1 / 60); g.draw(); await wait(16); } await snap(`check/shots/nc_${id}_l.png`); g.tabTo('home'); }
  }
  return { ok: !out.some(s => /ПЛОХО/.test(s)), out };
})();
