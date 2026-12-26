// Обычная машина после первого, второго и третьего удара: остаётся твёрдой, мнётся, не пропадает на глазах. args: "приставка;метр;виды через запятую;скорость, м/с;время суток"
// Лист check/shots/приставка.jpg: строка на вид, кадры: до удара, после первого, после второго, после третьего
(async () => {
  const g = __g, [p, s0, ks, v0, tod] = (window.__args || 'ch;1000;S,R,T;30;0').split(';'), T = g.trk, PL = g.PL, P = g.P, cv = document.getElementById('gl'), out = [], K = ks.split(',');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod || 0; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 60 * 14 && (g.st != 'race' || i < 540); i++) g.advance(1 / 60);
  const S = document.createElement('canvas'), x = S.getContext('2d'), w = 640, h = 360; S.width = w * 4; S.height = h * K.length; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const W = i => ((i % T.N) + T.N) % T.N, away = () => g.riv.forEach((c, i) => { c.wr = null; c.place((+s0 + 1500 + i * 60) % T.L, 0); c.v = 0; c.fcd = 99; });
  let bad = 0;
  for (const [n, k] of K.entries()) {
    PL.cars.length = 0; away(); P.wr = null; P.dmg = 0; P.place(+s0, 0); P.vx = P.vz = 0;
    PL.traffic ? (PL.nt = 1e9) : 0; const i = W(Math.round((+s0 + 40) / T.ds)), c = PL.civ1(k, +s0 + 40, 0); let line = k;
    const shot = m => { const c_ = g.cam, a = c.wr ? c.b.p : [c.x, (c.y || 0) + 0.6, c.z], H = Math.atan2(T.tx[i], T.tz[i]) + 2.5; for (let q = 0; q < 8; q++) { c_.up.set(0, 1, 0); c_.position.set(a[0] + Math.sin(H) * 5.4, a[1] + 1.5, a[2] + Math.cos(H) * 5.4); c_.lookAt(a[0], a[1], a[2]); c_.fov = 52; c_.updateProjectionMatrix(); c_.updateMatrixWorld(true); g.post.first = true; g.draw(); } x.drawImage(cv, m * w, n * h, w, h); x.font = '600 18px sans-serif'; x.fillStyle = '#fff'; x.fillText(k + ' ' + ['до', 'первый удар', 'второй', 'третий'][m], m * w + 8, n * h + 22); };
    for (let q = 0; q < 6; q++) g.advance(1 / 60); shot(0);
    for (let m = 1; m < 4; m++) {
      // игрок в 14 м позади (или сбоку) и едет точно в середину машины
      const a = c.wr ? [c.b.p[0], c.b.p[2]] : [c.x, c.z], j = W(T.near ? T.near(a[0], a[1]) : T.gr.loc(a[0], a[1]).i), H = Math.atan2(T.tx[j], T.tz[j]) + (m == 2 ? 0.25 : 0), X0 = [...a], D = 14;
      P.wr = null; P.dmg = 0; P.place(j * T.ds, 0); P.x = a[0] - Math.sin(H) * D; P.z = a[1] - Math.cos(H) * D; P.yaw = H; P.vx = Math.sin(H) * +v0; P.vz = Math.cos(H) * +v0; P.speed = +v0; P.r = 0; P.relocate?.(); g.cc.init = 0; let mv = 0, vmin = 99, thru = 0;
      for (let t = 0; t < 50; t++) { g.advance(1 / 60); const v = Math.hypot(P.vx, P.vz); vmin = Math.min(vmin, v); if (t % 10 == 9) await new Promise(q => setTimeout(q, 0)); }
      const b = c.b?.p || [c.x, 0, c.z]; mv = Math.hypot(b[0] - X0[0], b[2] - X0[1]); if (mv < 0.5 && vmin > +v0 * 0.97) { thru = 1; bad++; }
      line += ` | удар ${m}: скорость ${v0}→${vmin.toFixed(0)}, сдвинулась на ${mv.toFixed(1)} м${thru ? ' НАСКВОЗЬ' : ''}`; if (!PL.cars.includes(c)) { line += ' ПРОПАЛА'; bad++; }
      P.vx = P.vz = 0; for (let t = 0; t < 150; t++) { P.x += 0; g.advance(1 / 60); } g.pv.root.visible = false; shot(m); g.pv.root.visible = true;
    }
    out.push(line);
  }
  await snap(`check/shots/${p}.jpg`); S.remove(); window.requestAnimationFrame = raf; return { ok: !bad, out };
})();
