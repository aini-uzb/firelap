// Дождь одинаковыми кадрами. args: "приставка;времена суток;погода 012;сцены (номера: 0-2 гонка, 3 тоннель, 4 набережная, 5 стоим, 6 под фонарём, 7 молния, 8 и 9 капли на объективе: быстро и медленно);метр трассы, если нужен свой"
(async () => {
  const g = __g, [p, tods, wets, one, at] = (window.__args || 'rn;3;1').split(';'), out = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame, rnd = Math.random; let sd = 1;
  window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 120));
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width; S.height = cv.height;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111'; document.body.append(S);
  const run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); g.advance(1 / 60); g.draw(); } }, L = g.trk.L, city = !!g.trk.free;
  const put = (s, d, v, R) => {
    const P = g.P; P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, d); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.arm = [];
    g.riv.forEach((c, i) => { const [a, b] = R[i] || [600 + i * 40, 0]; c.wr = null; c.dmg = 0; c.sh = 0; c.ghost = 0; c.place(s + a, b); c.v = v; c.arm = []; c.fcd = 99; });
    g.cc.init = 0; g.post.first = true;
  };
  const Z = k => (city ? g.trk.gr.zs0(k) : 0);
  const V = [
    () => { put(+at || L * 0.06, -2, 42, [[12, 2.4], [24, -3], [40, 1], [58, -2], [5, 3.6]]); run(70); },
    () => { put(+at || L * 0.36, 1, 52, [[18, -2.6], [30, 2], [55, -1]]); run(70); },
    () => { put(+at || L * 0.62, 0, 30, [[9, 1.8], [20, -2.5], [60, 0]]); run(60); },
    () => { put(+at || (city ? g.trk.gr.TA - 60 : L * 0.2), 0, 38, [[14, 2], [30, -2]]); run(60); }, // к тоннелю
    () => { put(+at || (city ? (Z('sea') || L * 0.7) + 120 : L * 0.7), 2, 45, [[16, -2], [30, 2]]); run(60); },
    () => { put(+at || L * 0.1, -1, 0, [[7, 2.5], [600, 0]]); g.P.v = 0; run(40); }, // стоим: видны круги и всплески
    () => { put(+at || 1206, 2, 12, [[9, 1.2], [17, -3]]); run(12); const P = g.P, c = g.cam, a = P.yaw + 2.2; g.post.first = true; for (let i = 0; i < 12; i++) { c.position.set(P.x + Math.sin(a) * 9, g.trk.gy(P.x, P.z) + 6, P.z + Math.cos(a) * 9); c.lookAt(P.x + Math.sin(P.yaw) * 3, g.trk.gy(P.x, P.z), P.z + Math.cos(P.yaw) * 3); c.updateMatrixWorld(); g.draw(); } }, // под фонарём сверху: тени от фонаря и от своих фар
    () => { put(+at || L * 0.45, 0, 40, [[10, 2], [22, -2]]); run(20); g.RN.bolt(1); g.RN.fA = 0; run(3); },
    () => { put(+at || L * 0.3, 0, 38, [[12, 2], [26, -2]]); run(300, () => { g.riv.forEach((c, i) => i < 2 && (c.arm = [])); g.P.arm = []; }); }, // пять секунд езды: капли на объективе
    () => { put(+at || L * 0.3, 0, 4, [[8, 2]]); window.__auto = 0.12; run(260); window.__auto = 0.9; }, // то же медленно
  ];
  for (const t of tods) for (const w of wets) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.OPT.wet = +w; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.();
    for (let i = 0; i < 60 * 5; i++) g.advance(1 / 60);
    for (let k = 0; k < V.length; k++) {
      if (one && !one.includes(k)) continue;
      sd = 7 + k * 31; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
      try { V[k](); } catch (e) { out.push('кадр ' + k + ': ' + e.stack); }
      x.drawImage(cv, 0, 0);
      await snap(`check/shots/${p}_${t}${w}_${k}.jpg`);
      Math.random = rnd;
    }
    out.push('погода ' + g.RN.wx + ', сцепление ' + g.P.wet + ', вызовов ' + g.r.info.render.calls);
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: !out.some(o => /кадр/.test(o)), out };
})();
