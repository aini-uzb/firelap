// Кадр экрана загрузки: ночная улица, своя машина и соперники. Снимает пробные ракурсы или готовые слои одного ракурса.
// args: "папка;проба;номера ракурсов" или "папка;слои;номер ракурса". Размер окна 2560x1440. Слои собирает python tools/logo/load.py папка
// "папка;значок" машина спереди в свете витрин и её силуэт для значка игры (installer/icon.py)
// Слои: full всё, nome без своей машины, nocar без машин, m_me и m_riv белые силуэты, m_road дорога, m_sky небо
(async () => {
  const g = __g, [dir, how, only] = (window.__args || 'check/shots;проба').split(';'), cv = document.getElementById('gl'), T = g.T, out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  if (how == 'слои') { await snap('size:2560x1440'); await new Promise(q => setTimeout(q, 600)); g.r.setPixelRatio(1); g.r.setSize(2560, 1440, false); g.post.size(2560, 1440, 4); window.dispatchEvent = () => 0; }
  const raf = window.requestAnimationFrame, rnd = Math.random; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 120)); g.PF.start(0, 0);
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width; S.height = cv.height; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#000'; document.body.append(S);
  const idx = c => g.CARS.findIndex(q => q.id == c), G = g.trk.gr, L = g.trk.L, zone = (k, u) => { let a = G.zs0(k), b = G.zs1(k); if (b < a) b += L; return (a + (b - a) * u) % L; };
  // z район:доля, t время суток, c машина, col краска, d вбок, y поворот кузова к дороге, st руль, R соперники [вперёд, вбок, поворот], a откуда смотрим (0 спереди), r даль, h высота, look куда [вбок, вверх, вперёд] в осях машины, f объектив
  const Z = { z: 'neon', u: 0.8, t: 3, d: 0.4, st: 0.22, R: [[9, -3.7, 0.05], [15, 3.9, -0.03], [27, -2.2, 0], [40, 2.4, 0]], h: 0.8, f: 52 };
  const V = [
    { ...Z, c: 'A', col: 0x7bd800, y: 0.21, st: 0.28, a: 2.86, r: 6.7, h: 0.78, R: [[8.5, -4.3, 0.06], [12, 7.4, -0.05], [27, -1.8, 0], [40, 2.8, 0]], look: [-0.15, 2.0, 0], f: 52 },
  ];
  const wait = () => new Promise(q => setTimeout(q, 0)), v3 = new T.Vector3(), under = (o, L) => { for (let p = o; p; p = p.parent) if (L.includes(p)) return true; return false; };
  const shoot = async n => { g.post.first = true; for (let i = 0; i < 14; i++) { g.draw(); if (i % 5 == 4) await wait(); } x.drawImage(cv, 0, 0); if (n) await snap(`${dir}/${n}.png`); };
  // силуэт: группа белым, остальное чёрным, что ближе, то и закрывает
  const matte = async (n, white, hide = []) => {
    const W1 = new T.MeshBasicMaterial({ color: 0xffffff, fog: false, side: 2 }), B1 = new T.MeshBasicMaterial({ color: 0, fog: false, side: 2 }), sw = [], hid = [], bg = g.scene.background, ma = g.r.shadowMap.autoUpdate;
    g.scene.traverse(o => { if (o.isLight) return; if ((o.isSprite || o.isPoints || o.isLine) && o.visible) { hid.push(o); o.visible = false; } if (o.isMesh) { const w = white(o), m = [].concat(o.material)[0]; if ((m.transparent && !m.userData?.keep && !w) || m.depthWrite === false) { if (o.visible) { hid.push(o); o.visible = false; } return; } sw.push([o, o.material]); o.material = w ? W1 : B1; } });
    for (const o of hide) if (o.visible) { hid.push(o); o.visible = false; }
    g.scene.background = null; const old = g.r.getClearColor(new T.Color()), oa = g.r.getClearAlpha(), tm = g.r.toneMapping; g.r.toneMapping = 0; g.r.setClearColor(0, 1); g.r.setRenderTarget(null); g.r.clear(); g.r.render(g.scene, g.cam); x.drawImage(cv, 0, 0);
    g.r.setClearColor(old, oa); g.r.toneMapping = tm; g.scene.background = bg; for (const [o, m] of sw) o.material = m; for (const o of hid) o.visible = true; await snap(`${dir}/${n}.png`);
  };
  if (how == 'значок') {
    g.OPT.sty.A = { ...(g.OPT.sty.A || {}), col: 0x86e000 }; g.OPT.tod = 2; g.pickCar(idx('A')); g.UX.restyle?.(); g.todSet(); await new Promise(q => setTimeout(q, 1500));
    for (let j = 0; j < 260; j++) { g.advance(1 / 60); if (j % 40 == 39) { g.draw(); await wait(); } } // голограмма новой машины уходит
    const e = g.pv.root, a = g.P.yaw + 0.62; g.P.steer = 0.34; g.advance(1e-5); g.P.steer = 0.34; e.updateMatrixWorld(true); g.pv.head.emissiveIntensity *= 1.6;
    g.cam.up.set(0, 1, 0); g.cam.position.set(e.position.x + Math.sin(a) * 6.2, e.position.y + 1.0, e.position.z + Math.cos(a) * 6.2); g.cam.lookAt(e.position.x, e.position.y + 0.55, e.position.z); g.cam.fov = 38; g.cam.clearViewOffset(); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true);
    await shoot('icon'); await matte('icon_m', o => under(o, [e]));
  }
  else for (const [i, q] of V.entries()) {
    if (only && !only.split(',').includes('' + i)) continue;
    let sd = 7; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
    const k = idx(q.c); if (q.col != null) { g.OPT.sty[q.c] = { ...(g.OPT.sty[q.c] || {}), col: q.col }; }
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = q.t; g.pickCar(k); g.UX.restyle?.(); g.start(); g.setCur(null); g.todSet();
    for (let j = 0; j < 300; j++) g.advance(1 / 60);
    const P = g.P, s = zone(q.z, q.u), A = [P, ...g.riv];
    const put = () => A.forEach((c, j) => { const r = j ? q.R[j - 1] || [600 + j * 30, 2, 0] : [0, q.d, q.y]; c.wr = null; c.dmg = 0; c.sh = 0; c.ghost = 0; c.arm = []; c.fcd = 99; c.place(s + (Math.abs(q.y) > 1.6 && j && j <= q.R.length ? -r[0] : r[0]), r[1]); c.yaw += r[2]; c.v = 0; c.vx = c.vz = 0; });
    put(); g.cc.init = 0; for (let j = 0; j < 40; j++) { g.advance(1 / 2400); if (j == 38) put(); if (j % 10 == 9) await wait(); }
    P.steer = q.st; for (const c of g.riv) c.steer = 0; g.advance(1e-5); P.steer = q.st;
    const e = g.pv.root, cam = () => { e.updateMatrixWorld(true); const w = P.yaw + q.a, l = q.look; g.cam.up.set(0, 1, 0); const rx = Math.cos(w), rz = -Math.sin(w); g.cam.position.set(e.position.x + Math.sin(w) * q.r, e.position.y + q.h, e.position.z + Math.cos(w) * q.r); v3.set(e.position.x + rx * l[0], e.position.y + l[1], e.position.z + rz * l[0]); g.cam.lookAt(v3); g.cam.fov = q.f; g.cam.clearViewOffset(); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true); };
    cam(); if (how != 'слои') { await shoot('t' + i); continue; }
    await shoot('full');
    const rv = g.riv.map(c => g.views()[c.vi + 1].root);
    out.push(...rv.map(r => r.visible + ' ' + Math.round(r.position.distanceTo(g.cam.position))));
    await matte('m_me', o => under(o, [e])); await matte('m_riv', o => under(o, rv), [e]);
    const vis = rv.map(r => r.visible); e.visible = false; await shoot('nome'); rv.forEach(r => (r.visible = false)); await shoot('nocar'); const near = []; g.scene.traverse(o => o.isMesh && o.position.distanceTo(g.cam.position) < 0.01 && o.geometry?.boundingSphere?.radius !== 0 && near.push(o)); out.push('небо: ' + near.map(o => o.name + '/' + o.material.type + '/' + o.renderOrder)); await matte('m_city', o => !near.includes(o)); const hid = g.scene.children.filter(o => !o.isLight && o.visible && !near.some(n => under(n, [o]))); hid.forEach(o => (o.visible = false)); await shoot('sky'); hid.forEach(o => (o.visible = true)); rv.forEach((r, j) => (r.visible = vis[j])); e.visible = true;
  }
  Math.random = rnd; S.remove(); window.requestAnimationFrame = raf;
  return { ok: true, out };
})();
