// Начинка машин: моторы, багажники и днища. args: "машины 0..5;время суток;виды;что с машиной;имя;часть круга"
// Виды: f капот сверху спереди, r мотор сверху сзади, b днище (машина вверх дном), d днище спереди, k из погони, s сбоку сзади, i изнанка крышек (летят рядом), c целая из погони. Что: o крышки сорваны, x ещё и бамперы, w без колеса, g сгорела, n целая, h побита (раскалён выпуск), m меню
(async () => {
  const g = __g, [cars, tod, views, what, name, u] = (window.__args || '012345;0;frbd;o;bay').split(';'), out = [], cv = document.getElementById('gl'), V3 = g.T.Vector3;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  const S = document.createElement('canvas'), x = S.getContext('2d'), n = views.length, cols = n > 1 ? 2 : 1, rows = Math.ceil(n / cols); S.width = 1920; S.height = n > 1 ? Math.round((960 * 9) / 16) * rows : 1080;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111'; document.body.append(S);
  document.body.classList.add('intro'); // без приборов
  const LIVE = g.CARS.map((c, i) => (c.off ? -1 : i)).filter(i => i >= 0), W = S.width / cols, H = S.height / rows;
  g.PF.start(0, 0);
  for (const m of cars) {
    const id = g.CARS[LIVE[+m]].id;
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.pickCar(LIVE[+m]);
    if (!what.includes('m')) { g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 260; i++) g.advance(1 / 60); } else g.todSet();
    const P = g.P, v = g.pv, L = g.trk.L; P.wr = null; P.dmg = 0; P.ghost = 0;
    if (!what.includes('m')) { P.place(L * +(u || 0.36), 0); P.vx = Math.sin(P.yaw) * 5; P.vz = Math.cos(P.yaw) * 5; g.riv.forEach((c, i) => { c.wr = null; c.place(L * +(u || 0.36) + 260 + i * 12, 0); c.arm = []; c.fcd = 99; }); }
    g.cc.init = 0; for (let i = 0; i < 12; i++) { if (!what.includes('m')) g.advance(1 / 60); g.draw(); await new Promise(q => setTimeout(q, 0)); }
    const own = 'ht';
    for (const k of what.includes('x') ? 'htbu' : /[ogh]/.test(what) ? 'ht' : '') { if (!v.pn[k]) { out.push(id + ': нет панели ' + k); continue; } g.tearP(v, P, k); }
    if (what.includes('w')) { v.wheels[0].gone = true; v.wheels[0].g.visible = false; }
    if (what.includes('h')) { P.dmg = 0.95; for (let i = 0; i < 90; i++) { P.dmg = 0.95; g.advance(1 / 60); g.draw(); } }
    if (what.includes('g')) v.burn.value = 1;
    g.loose.forEach(o => (o.l = 0)); for (let i = 0; i < 3; i++) { if (!what.includes('m')) g.advance(1 / 60); }
    if (what.includes('g')) v.burn.value = 1;
    let j = 0; const e = v.root, p0 = e.position.clone(), q0 = e.quaternion.clone();
    for (const k of views) {
      e.position.copy(p0); e.quaternion.copy(q0); if (/[bd]/.test(k)) { e.position.y += 1.75; e.rotateZ(Math.PI); }
      e.updateMatrixWorld(true); v.body.updateWorldMatrix(true, false);
      const Q = (a, b, c) => e.localToWorld(new V3(a, b, c)), c = { f: [[0.75, 2.15, 3.35], [0, 0.42, 1.35], 40], F: [[0.2, 1.75, 2.75], [0, 0.45, 1.45], 38], r: [[-0.75, 2.25, -3.7], [0, 0.55, -1.25], 38], R: [[0.55, 1.75, -2.6], [0, 0.6, -1.3], 40], b: [[-2.0, -2.6, -3.0], [0, 0.2, -0.35], 50], d: [[1.7, -2.6, 3.3], [0, 0.2, 0.45], 50], k: [[0, 1.75, -5.6], [0, 0.9, 8], 58], c: [[-2.2, 1.35, -5.0], [0.1, 0.6, 0], 42], s: [[-2.6, 1.5, -3.6], [0, 0.55, -0.9], 40], t: [[0.01, 5.6, 0], [0, 0, 0], 50], i: [[1.9, 0.5, 4.3], [0, 1.75, 0.5], 52], a: [[2.4, 0.5, 2.4], [0.7, 0.35, 1.2], 40] }[k];
      if (k == 'i') { v.repair(); for (const q of own) { const w = v.pn[q]; if (!w) continue; w.st = 1; w.g.position.y = w.o.y + 1.5; w.g.rotation.x = q == 'h' ? -0.5 : 0.5; } e.updateMatrixWorld(true); }
      g.cam.position.copy(Q(...c[0])); g.cam.lookAt(Q(...c[1])); g.cam.fov = c[2]; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true);
      for (let i = 0; i < 6; i++) { g.post.first = true; g.draw(); }
      const kk = Math.min(cv.width / W, cv.height / H); x.drawImage(cv, (cv.width - W * kk) / 2, (cv.height - H * kk) / 2, W * kk, H * kk, (j % cols) * W, Math.floor(j / cols) * H, W, H); j++;
      out.push(`${id}${k}: начинка ${v.guts?.on ? 'видна' : 'спрятана'}, закладок ${v.fil?.length ?? 0}, в общей сетке ${v.skin?.on ? 'да' : 'нет'}`);
    }
    e.position.copy(p0); e.quaternion.copy(q0); v.burn.value = 0; v.repair();
    await snap(`check/shots/${name || 'bay'}_${id}.jpg`);
  }
  S.remove(); document.body.classList.remove('intro'); window.requestAnimationFrame = raf; return { ok: true, out };
})();
