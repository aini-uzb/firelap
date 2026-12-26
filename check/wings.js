// Общие листы обвеса: на каждой машине её фирменная деталь (или та, что ей идёт больше всего), по кадру на машину.
// args: "коды или all;набор: sp или sl+sk+df+hd+rf+sp, либо sp5;вид: r сзади под углом, f спереди под углом, s сбоку, t сверху;имя листа;колонок;кадров на лист;цвет #rrggbb"
// Листы: check/shots/<имя>_<n>.jpg
(async () => {
  const g = __g, [ids = 'all', set = 'sp', view = 'r', name = 'spoilers', nc = '6', per = '30', col = ''] = (window.__args || '').split(';'), out = [], cv = document.getElementById('gl');
  window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const wait = ms => new Promise(q => setTimeout(q, ms)), raf = window.requestAnimationFrame, PT = await import('game://play/parts.js'), UI = await import('game://play/ui2.js');
  g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id); g.OPT.tod = 0; g.OPT.wet = 0; g.todSet();
  const V = { r: [2.55, 6.3, 1.75, -0.5, 0.72, 29], f: [0.6, 6.4, 1.35, 0.3, 0.55, 29], s: [1.5708, 7.6, 0.9, 0, 0.6, 30], t: [0.5, 5.2, 3.0, 0.9, 0.7, 30], l: [2.5, 4.6, 0.7, -1.3, 0.4, 30] }[view];
  const cam = (a, R, h, z, ty, fov) => {
    const p = g.pv.root.position, y = g.P.yaw, q = y + a, X = p.x + Math.sin(y) * z, Z = p.z + Math.cos(y) * z;
    g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + ty, Z); g.cam.fov = fov; g.cam.near = 0.05; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
  };
  const W = 480, H = 270, C = +nc, N = +per, S = document.createElement('canvas'), x = S.getContext('2d'); let n = 0, sheet = 0;
  const all = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off && (ids == 'all' || ids.split(' ').includes(c.id)));
  for (const [c, i] of all) {
    if (n % N == 0) { S.width = W * C; S.height = H * Math.ceil(Math.min(N, all.length - n) / C); }
    if (!(await g.need(i))) { out.push('ПЛОХО: не загрузилась ' + c.id); continue; }
    g.pickCar(i); window.requestAnimationFrame = () => 0; await wait(60); g.pv.mz.value = 9;
    const s = { ...UI.DEF, ...UI.KDF[c.id], own: 1 }; if (col) s.col = parseInt(col.slice(1), 16); const nm = [];
    for (const q of set.split('+')) {
      const k = q.slice(0, 2), L = PT.listOf(c.id, k), want = q.slice(2), it = want ? L.find(v => v.id == +want) : [...L].reverse().find(v => v.id && PT.best(c.id, k, v.id)) || L[L.length - 1];
      if (it?.id) { s[k] = it.id; nm.push(it.name); }
    }
    UI.wear(g.pv, c, s); for (let k = 0; k < 40; k++) g.advance(1 / 60); g.draw(); await wait(20);
    const v = [...V]; if (g.pv.g.H > 1.6) { v[1] *= 1.2; v[4] = g.pv.g.H * 0.5; v[2] += 0.35; }
    cam(...v); g.post.first = true; g.draw(); cam(...v); g.post.first = true; g.draw(); const sx = n % N % C * W, sy = Math.floor(n % N / C) * H;
    const cw = Math.min(cv.width, cv.height * W / H), ch = cw * H / W; x.drawImage(cv, (cv.width - cw) / 2, (cv.height - ch) / 2, cw, ch, sx, sy, W, H);
    x.fillStyle = '#000a'; x.fillRect(sx, sy + H - 26, W, 26); x.fillStyle = '#fff'; x.font = '600 15px sans-serif'; x.fillText(`${c.name}: ${nm.join(', ') || 'нет'}`, sx + 8, sy + H - 8, W - 16);
    UI.wear(g.pv, c, { ...UI.DEF, ...UI.KDF[c.id] }); window.requestAnimationFrame = raf; out.push(`${c.id}: ${nm.join(', ')}`); n++;
    if (n % N == 0 || n == all.length) { S.style.cssText = `position:fixed;left:0;top:0;z-index:99999;width:100vw;height:auto`; document.body.append(S); const b = S.toDataURL('image/jpeg', 0.88); S.remove(); (out.jpg ||= []).push(b); }
  }
  return { ok: !out.some(s => /ПЛОХО/.test(s)), out, name, jpg: out.jpg };
})();
