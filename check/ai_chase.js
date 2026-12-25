// Быстрый живой гонщик против соперников: своя машина идёт по идеальной линии почти без ошибок, попадания её тормозят. Сколько раз попали и насколько уехал.
// args: "уровни через запятую;секунд;во сколько раз быстрее линии, 1.12 очень быстрый"
(async () => {
  const { g, $, w, say, bad, run, end, args, put } = (await import('./check/qa_lib.js')).qa(), T = g.trk, L = T.L;
  window.__noin = 1; window.__auto = 0.98; g.OPT.kc = 0; g.OPT.laps = 5; g.OPT.rv = 7; const S = +args[1] || 60, K = +args[2] || 1.1, U = {}; for (const [k] of (await import('./modes.js')).UPS) U[k] = 8; put('ups', { [g.CARS[g.OPT.car].id]: U });
  for (const lv of (args[0] || '2').split(',').map(Number)) {
    g.OPT.lvl = lv; g.OPT.mode = 0; g.setCur(null); g.start(); run(14, () => g.st == 'race');
    const P = g.P, H = {}, hk = g.AR.hk, h0 = hk.hit, s0 = hk.shot; let dm = 0, dead = 0, hits = 0, shots = 0, slow = 0, v = 20, n = 0, gs = 0, w8 = 0; const near = [];
    hk.hit = function (c, k, by, p) { if (c === P && by !== P) { hits++; const q = p?.vk ?? k; H[q] = (H[q] || 0) + 1; slow = Math.max(slow, q == 13 || q == 7 ? 0.35 : 1.1); } return h0.call(this, c, k, by, p); }; hk.shot = function (c, ...a) { if (c !== P) shots++; return s0.call(this, c, ...a); };
    let s = P.s, d0 = P.dist, dm0 = 0;
    for (let i = 0; i < S * 60; i++) {
      const j = Math.floor(s / T.ds) % T.N, cap = Math.min((T.vb || T.v)[j] * K, 94); slow = Math.max(0, slow - 1 / 60); v += Math.max(-22 / 60, Math.min(11 / 60, cap * (slow ? 0.55 : 1) - v)); s = (s + v / 60) % L; d0 += v / 60;
      const q = P.dmg, a = P.arm; if (q > dm0) dm += q - dm0; if (P.wr || q >= 1) { dead++; dm0 = 0; } P.place(s, T.line[j]); P.dist = d0; P.dmg = P.wr || q >= 1 ? 0 : q; dm0 = P.dmg; P.arm = []; P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.wr = null; P.ghost = 0; g.advance(1 / 60); P.dist = d0;
      if (i % 30 == 0) { const b = Math.max(...g.riv.map(c => c.dist)); n++; gs += d0 - b; if (d0 > b) w8++; if (i % 600 == 0) near.push(Math.round(d0 - b)); }
      if (i % 240 == 0) await w(0);
    }
    hk.hit = h0; hk.shot = s0; const b = Math.max(...g.riv.map(c => c.dist)), sp = g.riv.map(c => Math.round(c.dist / S * 3.6));
    say(`уровень ${lv}: за ${S} с попали в меня ${hits} раз (${(hits / S * 60).toFixed(1)} в минуту) из ${shots} выстрелов, сбили совсем ${dead} раз (${(dead / S * 60).toFixed(1)} в минуту), урона ${(dm / S * 60).toFixed(1)} в минуту, чем: ${JSON.stringify(H)}; я ехал ${Math.round(d0 / S * 3.6)} км/ч, они ${sp.join('/')}; отрыв от лучшего каждые 10 с: ${near.join(', ')}, в конце ${Math.round(d0 - b)} м; впереди был ${Math.round(w8 / n * 100)}%; мин лежит ${g.AR.mines.length}, сеток ${g.AR.walls.length}`);
  }
  return end();
})();
