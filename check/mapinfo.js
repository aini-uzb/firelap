// Короткие кольца и новые карты: снимки по кругу глазами водителя и сверху. args: "приставка;время суток;погода;сколько мест;метры через запятую вместо равных шагов, 1200f на второй дороге развилки"
(async () => {
  const g = __g, [p, tod, wet, n, list] = (window.__args || 'n;0;0;8').split(';'), T = g.trk, out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 120));
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 1; g.OPT.tod = +tod; g.OPT.wet = +(wet || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.();
  await g.TXR?.full?.();
  for (let i = 0; i < 300; i++) g.advance(1 / 60);
  const M = list ? list.split(',') : Array.from({ length: +n }, (_, i) => Math.round((T.L * (i + 0.5)) / +n));
  for (const m of M) {
    // «1200f»: на второй дороге развилки
    const s = parseInt(m), F = /f/.test(m) && (T.forks || []).find(F => (s - F.s0 + T.L) % T.L < F.len);
    const P = g.P, i = Math.round(s / T.ds) % T.N; P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, F ? F.C[i] : T.line[i]); P.fkP = F ? 1 : 0; if (F) P.yaw += Math.atan((F.C[(i + 3) % T.N] - F.C[(i - 3 + T.N) % T.N]) / 6 / T.ds); const v = Math.min(46, T.v[i]); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v;
    g.riv.forEach((c, k) => { c.wr = null; c.dmg = 0; c.place(s + [14, 25, 40, 60, 85, 110, 150][k % 7], [3, -3, 1.5, -2, 4, 2, -1][k % 7]); if (c.v != null) c.v = 44; });
    g.cc.init = 0; g.post.first = true;
    for (let k = 0; k < 40; k++) { g.advance(1 / 60); g.draw(); if (k % 8 == 7) await new Promise(q => setTimeout(q, 0)); }
    await snap(`check/shots/${p}_${tod}${wet || 0}_${String(m).padStart(5, '0')}.jpg`); out.push(`${s} ${T.zone(s).id} ${g.r.info.render.calls}`);
  }
  window.requestAnimationFrame = raf; return { ok: true, L: Math.round(T.L), карта: g.OPT.map, трамплинов: T.ramps.length, сборка: Math.round(window.__tw), out };
})();
