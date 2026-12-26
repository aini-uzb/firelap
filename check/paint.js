// Краска мастерской меняет весь кузов? Каждая машина снимается дважды: красной и синей. Что не изменилось и при этом цветное или светлое, помечается.
// args: "коды через пробел или all;приставка". Листы check/shots/<приставка>_<n>.jpg: слева красная, справа синяя, ниже карта (зелёное красится, малиновое цветное и не меняется)
(async () => {
  const g = __g, [ids = 'all', pre = 'pt'] = (window.__args || '').split(';'), out = [], cv = document.getElementById('gl');
  window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const wait = ms => new Promise(q => setTimeout(q, ms)), raf = window.requestAnimationFrame;
  g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id); g.OPT.tod = 0; g.OPT.wet = 0; g.todSet();
  const W = 480, H = 270, NC = 4, NR = 4, S = document.createElement('canvas'), x = S.getContext('2d', { willReadFrequently: true });
  S.width = W * NC; S.height = H * NR; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111';
  const t = document.createElement('canvas'), tx = t.getContext('2d', { willReadFrequently: true }); t.width = W; t.height = H;
  const V = [[0.7, 7.2, 1.5, 0, 0.5], [2.5, 7.2, 1.7, 0, 0.55]];
  const cam = (a, R, h, z, ty, fov = 30) => {
    const P = g.P, p = g.pv.root.position, q = P.yaw + a, X = p.x + Math.sin(P.yaw) * z, Z = p.z + Math.cos(P.yaw) * z;
    g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + ty, Z); g.cam.fov = fov; g.cam.near = 0.05; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
  };
  const shot = v => { cam(...v); g.post.first = true; g.draw(); cam(...v); g.post.first = true; g.draw(); tx.drawImage(cv, 0, 0, W, H); return tx.getImageData(0, 0, W, H); };
  let n = 0, sheet = 0;
  const all = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off && (ids == 'all' || ids.split(' ').includes(c.id)));
  for (const [c, i] of all) {
    if (!(await g.need(i))) { out.push('ПЛОХО: не загрузилась ' + c.id); continue; }
    const im = [];
    g.pickCar(i); window.requestAnimationFrame = () => 0; await wait(60); g.pv.mz.value = 9;
    for (let k = 0; k < 60; k++) g.advance(1 / 60);
    for (const col of [0xc00808, 0x0830c0]) {
      g.pv.p1.color.setHex(col); // так же красит мастерская: wear() в ui2.js
      for (let k = 0; k < 3; k++) g.draw();
      im.push(V.map(shot));
      if (im.length == 2) { g.pv.root.visible = false; im.push(V.map(shot)); g.pv.root.visible = true; }
    }
    window.requestAnimationFrame = raf;
    const row = [];
    V.forEach((_, j) => {
      const [A, B, E] = im.map(q => q[j]), M = tx.createImageData(W, H); let car = 0, pt = 0, bad = 0;
      for (let p = 0; p < W * H * 4; p += 4) {
        const d = (P, Q) => Math.abs(P.data[p] - Q.data[p]) + Math.abs(P.data[p + 1] - Q.data[p + 1]) + Math.abs(P.data[p + 2] - Q.data[p + 2]);
        const on = d(A, E) > 24 || d(B, E) > 24, l = (A.data[p] + A.data[p + 1] + A.data[p + 2]) / 3, mx = Math.max(A.data[p], A.data[p + 1], A.data[p + 2]), mn = Math.min(A.data[p], A.data[p + 1], A.data[p + 2]);
        let c3 = [l * 0.25, l * 0.25, l * 0.25];
        if (on) { car++; if (d(A, B) > 36) { pt++; c3 = [l * 0.3, 60 + l * 0.6, l * 0.3]; } else if (mx > 60 && (mx - mn) / mx > 0.38) { bad++; c3 = [255, 0, 255]; } else c3 = [l, l, l]; }
        M.data.set([...c3, 255], p);
      }
      row.push([Math.round((pt / car) * 100), Math.round((bad / car) * 1000) / 10]);
      const cx = (n % 2) * 2, cy = ((n >> 1) % 2) * 2; // место на листе: по две машины в ряду
      const put = (I, u, v) => { tx.putImageData(I, 0, 0); x.drawImage(t, u * W, v * H); };
      if (j == 0) { put(A, cx, cy); put(M, cx, cy + 1); } else { put(B, cx + 1, cy); put(M, cx + 1, cy + 1); }
      if (!j) { x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText(c.id, cx * W + 8, cy * H + 24); }
    });
    out.push(`${c.id}: красится ${row.map(r => r[0]).join('/')} % кузова, цветное без краски ${row.map(r => r[1]).join('/')} %`);
    n++;
    if (n % 4 == 0 || n == all.length) { document.body.append(S); await wait(30); await snap(`check/shots/${pre}_${++sheet}.jpg`); S.remove(); x.clearRect(0, 0, S.width, S.height); }
  }
  return { ok: !out.some(s => /ПЛОХО/.test(s)), out };
})();
