// Плитки способностей на коротких путях глазами игрока. args: "приставка;время суток;номера путей через запятую"
(async () => {
  const g = __g, [p, tod, ids] = (window.__args || 'wy;0;0,1,2,4').split(';'), cv = document.getElementById('gl'), T = g.trk;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1920; S.height = 1080; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 60 * 14 && (g.st != 'race' || i < 540); i++) g.advance(1 / 60);
  let n = 0; const out = [];
  for (const id of ids.split(',').map(Number)) {
    const D = T.dia[id], b = D.b, it = g.AR.items.filter(e => e.br === b)[0], P = g.P; let k = 0, m = 1e9; b.pts.forEach((q, i) => { const d = (q[0] - it.x) ** 2 + (q[1] - it.z) ** 2; if (d < m) (m = d), (k = i); });
    const s = b.pts[Math.max(0, k - 19)]; g.AR.items.forEach(e => { e.off = 0; e.on = 9; }); g.riv.forEach((c, i) => { c.wr = null; c.rf = null; c.place((D.s0 + 3000 + i * 40) % T.L, 0); c.fcd = 99; });
    P.wr = null; P.place(D.s0, 0); P.arm = []; P.x = s[0]; P.z = s[1]; P.yaw = Math.atan2(s.t[0], s.t[1]); P.vx = s.t[0] * 30; P.vz = s.t[1] * 30; P.alt = P.gh = b.h(s[2]); P.va = 0; P.air = 0; g.cc.init = 0; g.post.first = true;
    for (let i = 0; i < 24; i++) { g.advance(1 / 60); g.draw(); }
    x.drawImage(cv, (n % 2) * 960, Math.floor(n / 2) * 540, 960, 540); x.font = '600 16px sans-serif'; x.fillStyle = '#fff'; x.fillText(b.roof ? 'крыша' : 'сквозь дом', (n % 2) * 960 + 10, Math.floor(n / 2) * 540 + 22); n++;
  }
  await snap(`check/shots/${p}.jpg`); S.remove(); window.requestAnimationFrame = raf; return { ok: true, out };
})();
