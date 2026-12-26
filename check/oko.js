// Обход карты глазами: через равные метры три взгляда без приборов (вперёд, налево, направо), всё на листы 4 на 6. args: "сколько мест;время суток;погода;метры через запятую вместо равных шагов"
// Ищем висящие предметы, дыры, пустые куски, ограду поперёк дороги. Листы достаёт python tools/oko.py имя_карта
(async () => {
  const g = __g, [n, tod, wet, list] = (window.__args || '12;0;0').split(';'), T = g.trk, L = T.L, cv = document.getElementById('gl'), out = [], jpg = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.9; g.OPT.line = 0;
  const raf = window.requestAnimationFrame, wait = () => new Promise(q => setTimeout(q, 0)), HU = g.HU?.gl?.draw; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 120)); g.PF?.start(0, 0); if (HU) g.HU.gl.draw = () => {};
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.OPT.wet = +(wet || 0); g.OPT.tr = 0; g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.(); await g.TXR?.full?.(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
  const W = 480, H = 270, S = document.createElement('canvas'), x = S.getContext('2d'); S.width = W * 4; S.height = H * 6; let k = 0;
  const flush = () => { if (!k) return; jpg.push(`oko${tod}${wet || 0}_${jpg.length} ` + S.toDataURL('image/jpeg', 0.86)); x.fillStyle = '#000'; x.fillRect(0, 0, S.width, S.height); k = 0; };
  const M = list ? list.split(',').map(Number) : Array.from({ length: +n }, (_, i) => (L * (i + 0.5)) / +n), at = m => ((Math.round(m / T.ds) % T.N) + T.N) % T.N, P = g.P;
  g.riv.forEach((c, i) => c.place(20 + i * 8, 0)); P.place(8, 0);
  for (const s of M) {
    const F = (T.forks || []).find(F => (s - F.s0 + L) % L < F.len);
    for (const [nm, d, h, u, D, up] of [['вперёд', 0, 5, 80, 0, 1], ['налево', -4, 8, 30, 80, 4], ['направо', 4, 8, 30, -80, 4], ...(F ? [['вторая', 'F', 5, 80, 'F', 1]] : [])]) {
      const i = at(s), j = at(s + u), q = (i, d) => [T.x[i] + T.tz[i] * d, T.z[i] - T.tx[i] * d], a = d === 'F' ? F.C[i] : d, b = D === 'F' ? F.C[j] : D, fh = d === 'F' && F.h ? F.H[i] : 0, A = q(i, a), B = q(j, b);
      const cam = () => { g.cam.up.set(0, 1, 0); g.cam.position.set(A[0], T.y[i] + fh + h, A[1]); g.cam.lookAt(B[0], T.y[j] + fh + up, B[1]); g.cam.fov = 60; g.cam.clearViewOffset(); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true); const m = g.cam.matrixWorld.elements; g.W.update(g.cam.position, -m[8], -m[10]); g.SK?.flush?.(); };
      cam(); g.post.first = true; for (let r = 0; r < 9; r++) { cam(); g.draw(); if (r % 3 == 2) await wait(); } cam(); g.draw(); // последний кадр и копия в одном куске: после ожидания холст уже пуст
      const X = (k % 4) * W, Y = ((k / 4) | 0) * H; x.drawImage(cv, X, Y, W, H); x.fillStyle = '#000a'; x.fillRect(X, Y, 128, 18); x.fillStyle = '#ff0'; x.font = '13px sans-serif'; x.fillText(`${Math.round(s)} ${nm}`, X + 4, Y + 13); if (++k == 24) flush();
    }
  }
  flush(); if (HU) g.HU.gl.draw = HU; window.requestAnimationFrame = raf; g.OPT.line = 1; return { ok: true, out, jpg };
})();
