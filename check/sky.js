// Одно небо без города: развёртка на весь круг и виды в четыре стороны. Ищет обрывки облаков и показывает, как небо плывёт.
// args: "приставка;времена суток, напр. 0123;погода 012;что снимать: p развёртка, n s o 4 стороны (к солнцу, от него, вбок), t движение за минуту;высота взгляда, градусы"
(async () => {
  const g = __g, [p, tods, wets, what, up] = (window.__args || 'sk;0123;0;pnso').split(';'), cv = document.getElementById('gl'), out = [], T = g.T;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 150));
  g.PF.start(0, 0);
  const S = document.createElement('canvas'), x = S.getContext('2d'), W = cv.width, H = cv.height;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111'; document.body.append(S);
  const U = g.U, post = g.post, sc = new T.Scene(), cam = new T.PerspectiveCamera(56, W / H, 0.12, 3200);
  const shot = (yaw, el, fov = 56) => {
    cam.fov = fov; cam.aspect = W / H; cam.updateProjectionMatrix();
    cam.position.set(0, 0, 0); cam.lookAt(Math.cos(yaw) * Math.cos(el), Math.sin(el), Math.sin(yaw) * Math.cos(el)); cam.updateMatrixWorld(true);
    const m = g.SK.mesh, par = m.parent, ao = post.fin.uniforms.aoK.value; m.position.set(0, 0, 0); m.updateMatrixWorld(true); sc.add(m);
    post.fin.uniforms.aoK.value = 0; for (let i = 0; i < 3; i++) { post.first = true; post.render(sc, cam); } post.fin.uniforms.aoK.value = ao; par.add(m);
  };
  for (const t of tods) for (const w of wets || '0') {
    g.setCur(null); g.OPT.mode = 0; g.OPT.tod = +t; g.OPT.wet = +w; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK.flush?.();
    for (let i = 0; i < 90; i++) g.SK.tick();
    const s0 = U.sky, yaw = Math.atan2(s0.z, s0.x), e0 = ((+(up || 15)) * Math.PI) / 180, id = `${p}_${t}${+w ? 'w' + w : ''}`;
    if (g.SK.A.rt && g.SK.pan) { // обрывки: сколько отдельных кусочков облаков меньше пяти квадратных градусов выше восьми градусов над горизонтом
      const rt = g.SK.A.rt, w0 = rt.width, h0 = rt.height, D = new Uint16Array(w0 * h0 * 4), q = w0 / 1024, a = 1024, b = h0 / q, half = T.DataUtils.fromHalfFloat;
      { const gl = g.r.getContext(), was = g.r.getRenderTarget(); g.r.setRenderTarget(rt); gl.readPixels(0, 0, w0, h0, gl.RGBA, gl.HALF_FLOAT, D); g.r.setRenderTarget(was); }
      const M = new Uint8Array(a * b), el = y => ((y + 0.5) / b) ** 2 * 90; for (let y = 0; y < b; y++) for (let i = 0; i < a; i++) M[y * a + i] = half(D[(y * q * w0 + i * q) * 4 + 2]) < 0.6 ? 1 : 0;
      let bits = 0, big = 0, cover = 0, all = 0; const st = [];
      for (let y = 0; y < b; y++) for (let i = 0; i < a; i++) { const c = Math.cos((el(y) * Math.PI) / 180) * (el(y + 0.5) - el(y - 0.5)); all += c; if (M[y * a + i]) cover += c; }
      for (let k = 0; k < a * b; k++) if (M[k] == 1) {
        let ar = 0, mx = 0; st.push(k); M[k] = 2;
        while (st.length) { const j = st.pop(), y = (j / a) | 0, i = j % a, e = el(y); mx = Math.max(mx, e); ar += Math.cos((e * Math.PI) / 180) * (360 / a) * (el(y + 0.5) - el(y - 0.5)); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const Y = y + v, I = (i + u + a) % a, K = Y * a + I; if (Y >= 0 && Y < b && M[K] == 1) { M[K] = 2; st.push(K); } } }
        if (mx > 8) ar < 5 ? bits++ : big++;
      }
      out.push(`время ${t} погода ${w}: обрывков ${bits}, цельных облаков ${big}, неба закрыто ${Math.round((cover / all) * 100)}%`);
    }
    if (what.includes('p')) { // девять видов по 40 градусов: весь круг, начиная левее солнца
      S.width = 1920; S.height = Math.round((1920 * H) / W); const cw = 640, ch = Math.round((cw * H) / W);
      for (let i = 0; i < 9; i++) { shot(yaw + (i - 1) * 0.698, 0.4, 44); x.drawImage(cv, 0, 0, W, H, (i % 3) * cw, ((i / 3) | 0) * ch, cw, ch); }
      await snap(`check/shots/${id}_p.jpg`);
    }
    S.width = W; S.height = H;
    for (const [k, a] of [['n', 0.35], ['s', Math.PI], ['o', Math.PI / 2]]) if (what.includes(k)) { shot(yaw + a, e0); x.drawImage(cv, 0, 0); await snap(`check/shots/${id}_${k}.jpg`); }
    if (what.includes('t')) {
      S.width = W; S.height = (W * 9) / 16; const cw = W / 2, ch = (cw * 9) / 16;
      for (let i = 0; i < 4; i++) { shot(yaw + 1.9, e0); x.drawImage(cv, 0, 0, W, H, (i & 1) * cw, (i >> 1) * ch, cw, ch); for (let k = 0; k < 1200; k++) { U.time.value += 1 / 60; g.SK.tick(); if (k % 60 == 59) await new Promise(q => setTimeout(q, 0)); } }
      await snap(`check/shots/${id}_t.jpg`);
    }
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: true, out };
})();
