// Показ сбитого: разбитая машина всё время в кадре, пока камера стоит у неё. args: "сколько сбить;приставка снимков"
(async () => {
  const { g, w, say, yes, end, args } = (await import('./check/qa_lib.js')).qa(), T = await import('three'); const N = +(args[0] || 24), pre = args[1];
  window.__noin = 1; window.__auto = 0.95; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  g.OPT.mode = 0; g.OPT.laps = 5; g.OPT.tod = 0; g.OPT.kc = 1; g.start(); for (let i = 0; i < 400; i++) g.advance(1 / 60); g.draw();
  const L = g.trk.L || 20000, v = new T.Vector3(), F = [1, 12, 0, 6, 2, 8, 15, 13]; let bad = 0, all = 0, shows = 0;
  for (let n = 0; n < N; n++) {
    const P = g.P, s = (300 + (n * (L - 900)) / N) | 0; P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 50; P.vz = Math.cos(P.yaw) * 50;
    g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.ghost = 0; c.place(s + 14 + i * 13, [2, -2, 4, -4, 0, 5, -5][i % 7]); if (c.v != null) c.v = 48; });
    for (let i = 0; i < 190; i++) g.advance(1 / 60);
    const c = g.riv[n % 3], k = F[n % F.length]; c.vx += Math.sin(P.yaw) * 14; c.vz += Math.cos(P.yaw) * 14; g.wreckCar(c, k == 1 ? 5.8 : 4.4, [(n % 2 ? 1 : -1) * 5, 1.2, (n % 5) - 2], 1, k); g.killOf(c, k);
    g.advance(1 / 60); if (!g.KC) continue; shows++; let out = 0, tot = 0, first = 0;
    for (let i = 0; i < 700 && g.KC; i++) { g.advance(1 / 60); const K = g.KC; if (!K) break; if (K.t < (K.cut ? 0.1 : 0.62) || K.t > K.L - 0.55 || !K.c.wr) continue; const p = K.c.wr.p; g.cam.updateMatrixWorld(); v.set(p[0], p[1] + 0.5, p[2]).project(g.cam); tot++; if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.9 || v.z > 1) { out++; if (!first) { first = 1; if (pre) { g.draw(); await snap(`check/shots/${pre}_${n}.jpg`); } } } }
    all += tot; bad += out; if (out) say(`${s} м, оружие ${k}: вне кадра ${out} из ${tot}`); await w(2);
  }
  say(`показов ${shows}, кадров ${all}, вне кадра ${bad}`); yes('показы были', shows > N / 3); yes('машина в кадре', bad < all * 0.03, bad);
  return end();
})();
