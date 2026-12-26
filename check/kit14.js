// Обход машины со всеми деталями мастерской: каждый вариант каждой детали хотя бы раз, разные диски и посадка (заводская, средняя, самая низкая), по четыре ракурса на набор
// args: "коды через пробел;приставка;краска hex;сколько строк на лист". Листы check/shots/<приставка>_<код>_<номер>.jpg достаёт python tools/pics.py
// В отчёте списком: что мастерская предлагает для этой машины в каждом разделе (по настоящему списку игры)
(async () => {
  const g = __g, [ids = 'chal', pre = 'k14', col = '', per = '6'] = (window.__args || '').split(';'), cv = document.getElementById('gl'), w = t => new Promise(q => setTimeout(q, t)), out = [], ext = {}; let ok = true;
  const PT = await import('game://play/parts.js'), UI = await import('game://play/ui2.js');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; g.OPT.wet = 0; g.OPT.tod = 0; g.todSet(); document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  const W = 480, H = 300, C = 4, PI = Math.PI, N = +per;
  for (const id of ids.split(' ')) {
    const i = g.CARS.findIndex(c => c.id == id); if (i < 0 || !(await g.need(i))) { ok = false; out.push('ПЛОХО: не загрузилась ' + id); continue; }
    g.pickCar(i); for (let k = 0; k < 12; k++) { g.draw(); await w(80); }
    const L = Object.fromEntries(PT.PARTS.map(p => [p.key, PT.listOf(id, p.key).filter(q => q.id)])), n = Math.max(...Object.values(L).map(q => q.length)), base = { ...UI.DEF, ...UI.KDF[id], ...(col ? { col: parseInt(col, 16) } : {}) }, G = g.pv.g, m = (G.L[0] + G.L[1]) / 2;
    out.push(id + ': ' + PT.PARTS.map(p => p.name + ' ' + (L[p.key].map(q => q.name).join(', ') || 'НЕТ')).join('; ')); if (Object.values(L).some(q => !q.length)) { ok = false; out.push('ПЛОХО: у ' + id + ' пустой раздел'); }
    const V = [[0.62, 6.4, 1.3, m, 0.6, 28], [PI - 0.62, 6.4, 1.5, m, 0.65, 28], [-PI / 2 + 0.25, 6.6, 0.55, m, 0.5, 26], [PI + 0.35, 5.6, 0.45, m - 0.4, 0.5, 28]], rims = UI.RIMS.length;
    for (let a = 0; a < n; a += N) {
      const Q = Array.from({ length: Math.min(N, n - a) }, (_, k) => a + k), S = document.createElement('canvas'), x = S.getContext('2d'); S.width = W * C; S.height = H * Q.length;
      for (const [r, q] of Q.entries()) {
        const s = { ...base, low: [0, 0.5, 1][q % 3], rim: q ? (q * 5 + i) % rims : base.rim }; for (const p of PT.PARTS) if (L[p.key].length) s[p.key] = L[p.key][q % L[p.key].length].id;
        UI.wear(g.pv, g.CARS[i], s); for (let j = 0; j < 3; j++) { g.draw(); await w(40); }
        for (const [c, [t, R, h, z, y, f]] of V.entries()) {
          for (let j = 0; j < 2; j++) { const v = g.pv; v.mz && (v.mz.value = 9); const yaw = g.P.yaw, p = v.root.position, X = p.x + Math.sin(yaw) * z, Z = p.z + Math.cos(yaw) * z, b = yaw + t; g.cam.position.set(X + Math.sin(b) * R, p.y + h, Z + Math.cos(b) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + y, Z); g.cam.fov = f; g.cam.near = 0.05; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); g.post.first = true; g.draw(); }
          const M = Math.min(cv.width / W, cv.height / H); x.drawImage(cv, (cv.width - W * M) / 2, (cv.height - H * M) / 2, W * M, H * M, c * W, r * H, W, H);
        }
        x.font = '600 12px sans-serif'; x.fillStyle = '#ffd23a'; x.fillText(id + ' ' + PT.PARTS.map(p => p.key + (s[p.key] || 0)).join(' ') + ' диск ' + s.rim + ' посадка ' + s.low, 6, r * H + 14);
      }
      ext[`${pre}_${id}_${a / N}`] = S.toDataURL('image/jpeg', 0.86);
    }
  }
  return { ok, out, ext };
})();
