// Указатели и бордюр: на сколько каждый знак заходит за край дороги. Плюс плитки на коротких путях. args: сколько показать худших
(async () => {
  const g = __g, T = g.trk, G = g.SG, out = [], HALF = (await import('game://play/sim.js')).HALF, { frame } = await import('game://play/sim.js'), W = [];
  // настоящее расстояние точки от оси: ближайшая точка дороги рядом с ожидаемой
  const lat = (x, z) => { let b = 1e9; for (let i = 0; i < T.N; i++) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); };
  for (const e of G.L) { const half = e.X[1] ? e.h * 0.5 : e.h * ((e.n - 1) * 0.6 + 0.32 + 0.39) * 0.5, X = e.X[1] ? [e.F[2], 0, -e.F[0]] : e.X; let m = 1e9; for (const q of [-1, -0.5, 0, 0.5, 1]) m = Math.min(m, lat(e.x + X[0] * half * q, e.z + X[2] * half * q)); W.push({ m: +(m - HALF).toFixed(2), h: +e.h.toFixed(2), n: e.n, up: e.X[1] ? 1 : 0 }); }
  const bad = W.filter(e => e.m < 0.3);
  const f = {}, wl = []; for (let s = 0; s < T.L; s += 40) { frame(T, s, f); wl.push(+f.wl.toFixed(1), +f.wr.toFixed(1)); } wl.sort((a, b) => a - b);
  // плитки коротких путей: лежат ли на полу, не в стене и берутся ли на ходу
  const it = g.AR.items.filter(e => e.br); let wall = 0, got = 0, tried = 0; for (const e of it) if (T.gr?.push(e.x, e.z, 0.6, e.h) && !e.h) wall++;
  // едем по-настоящему: ставим машину за 22 м до ряда на короткий путь и проезжаем сквозь плитку
  const say = [];
  if (it.length) {
    g.setCur(null); g.OPT.mode = 0; g.pickCar(0); g.start(); g.setCur(null); window.__noin = 1; for (let i = 0; i < 60 * 14 && (g.st != 'race' || i < 60 * 9); i++) g.advance(1 / 60);
    for (const e of it.filter((_, i) => i % 4 == 0)) {
      const P = g.P, b = e.br, D = T.dia.find(q => q.b === b); let k = 0, m = 1e9; b.pts.forEach((p, i) => { const d = (p[0] - e.x) ** 2 + (p[1] - e.z) ** 2; if (d < m) (m = d), (k = i); });
      const s = b.pts[Math.max(0, k - 11)], ox = e.x - b.pts[k][0], oz = e.z - b.pts[k][1]; tried++;
      g.riv.forEach((c, i) => { c.wr = null; c.rf = null; c.place((D.s0 + 3000 + i * 40) % T.L, 0); c.fcd = 99; c.arm = []; });
      e.off = 0; P.wr = null; P.place(D.s0, 0); P.arm = []; P.rw = -1; P.x = s[0] + ox; P.z = s[1] + oz; P.yaw = Math.atan2(s.t[0], s.t[1]); P.vx = s.t[0] * 28; P.vz = s.t[1] * 28; P.alt = P.gh = b.h(s[2]); P.va = 0; P.air = 0;
      let near = 1e9, al = 0; for (let q = 0; q < 75 && !P.arm.length; q++) { g.advance(1 / 60); const d = Math.hypot(P.x - e.x, P.z - e.z); if (d < near) (near = d), (al = P.alt); }
      if (P.arm.length) got++; else say.push(`${Math.round(D.s0)} ${b.roof ? 'крыша' : 'дом'}: ближе всего ${near.toFixed(1)} м, высота ${al.toFixed(1)} против ${e.h.toFixed(1)}, ${g.st}`);
    }
  }
  const q = p => wl[Math.floor(p * (wl.length - 1))];
  return { ok: !bad.length && !wall && got == tried, out: ['плиток на коротких путях ' + it.length + ', в стене ' + wall + ', взялось ' + got + ' из ' + tried + ' ' + say.join(' | '), 'знаков ' + W.length + ', заходят на дорогу ' + bad.length, 'половина дороги ' + HALF + ', до стены ' + [0, 0.1, 0.25, 0.5, 0.75, 1].map(q), 'худшие ' + JSON.stringify(W.sort((a, b) => a.m - b.m).slice(0, 6)), 'высота ' + JSON.stringify([...new Set(W.map(e => e.h))].sort().slice(0, 8)), 'короткие пути ' + JSON.stringify((T.dia || []).map(D => ({ s: Math.round(D.s0), L: Math.round(D.L), roof: +!!D.roof, ua: Math.round(D.b.ua), ub: Math.round(D.b.ub), r1: Math.round(D.b.r1), r2: Math.round(D.b.r2), it: g.AR.items.filter(e => e.br === D.b).length }))) ] };
})();
