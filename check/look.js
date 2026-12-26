// Листы снимков из любых мест карты глазами водителя. args: "приставка;время суток;плиток в ряду;места через пробел[;погода]"
// Место: r1200 дорога на 1200 м вперёд, r1200b назад, r1200l и r1200r на левую и правую сторону улицы, c3:40 короткий путь 3 на 40-м метре (так же b, l, r),
// a1200:20 сверху с высоты 20 м, x100:5:200:0:1.5 из точки x:y:z курс и наклон. По шесть мест на лист check/shots/приставка_N.jpg
(async () => {
  const g = __g, [p, tod, cols, list, wet] = (window.__args || 'lk;0;2;r100 r200').split(';'), T = g.trk, G = T.gr, cv = document.getElementById('gl'), out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.OPT.wet = +(wet || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
  const C = +cols, A = list.trim().split(/\s+/), W = i => ((i % T.N) + T.N) % T.N, S = document.createElement('canvas'), x = S.getContext('2d'), tw = C > 2 ? 720 : 960, th = Math.round((tw * 9) / 16), per = C * 3;
  S.width = tw * C; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  for (let n = 0; n < A.length; n += per) {
    const L = A.slice(n, n + per); S.height = th * Math.ceil(L.length / C); x.fillStyle = '#111'; x.fillRect(0, 0, S.width, S.height);
    for (const [k, q] of L.entries()) {
      const [, t, num, lk] = q.match(/^([a-z])([-\d.:]+)([a-z]*)$/), v = num.split(':').map(Number); let P, H, Q = 0, s0;
      if (t == 'r' || t == 'a') { const i = W(Math.round(v[0] / T.ds)); s0 = v[0]; H = Math.atan2(T.tx[i], T.tz[i]); P = [T.x[i], T.y[i] + (t == 'a' ? v[1] || 20 : 1.7), T.z[i]]; if (t == 'a') Q = -0.9; }
      else if (t == 'c') { const B = G.BR[v[0]], z = B.pts[Math.max(0, Math.min(B.n, Math.round(v[1] / B.st)))], m = G.loc(z[0], z[1]); s0 = (m.i || Math.round(B.s0 / T.ds)) * T.ds; H = Math.atan2(z.t[0], z.t[1]); P = [z[0], T.gy(z[0], z[1]) + B.h(z[2]) + (v[2] || 1.7), z[1]]; }
      else { P = [v[0], v[1], v[2]]; H = v[3] || 0; Q = v[4] || 0; s0 = (T.near ? T.near(v[0], v[2]) : G.loc(v[0], v[2]).i) * T.ds; }
      H += lk == 'b' ? Math.PI : lk == 'l' ? 1.05 : lk == 'r' ? -1.05 : 0;
      g.P.wr = null; g.P.place((s0 + 20 + T.L) % T.L, 0); g.P.vx = g.P.vz = 0; g.riv.forEach((c, i) => { c.wr = null; c.place((s0 + 900 + i * 40) % T.L, 0); c.v = 0; c.arm = []; c.fcd = 99; });
      g.cc.init = 0; for (let i = 0; i < 10; i++) g.advance(1 / 60); g.pv.root.visible = false;
      const c = g.cam; for (let i = 0; i < 12; i++) { c.up.set(0, 1, 0); c.position.set(...P); c.lookAt(P[0] + Math.sin(H) * Math.cos(Q) * 20, P[1] + Math.sin(Q) * 20 + (lk == 'l' || lk == 'r' ? 2.4 : 0.6), P[2] + Math.cos(H) * Math.cos(Q) * 20); c.fov = 68; c.updateProjectionMatrix(); c.updateMatrixWorld(true); g.post.first = true; g.draw(); if (i % 5 == 4) await new Promise(q => setTimeout(q, 40)); }
      g.draw(); x.drawImage(cv, (k % C) * tw, Math.floor(k / C) * th, tw, th); x.font = '600 18px sans-serif'; x.fillStyle = '#000'; x.fillText(q, (k % C) * tw + 9, Math.floor(k / C) * th + 25); x.fillStyle = '#fff'; x.fillText(q, (k % C) * tw + 8, Math.floor(k / C) * th + 24);
    }
    await snap(`check/shots/${p}_${n / per}.jpg`);
  }
  g.pv.root.visible = true; S.remove(); window.requestAnimationFrame = raf; return { ok: true, out };
})();
