// Жизнь на открытой карте: поток машин и прохожие. args: "приставка;время суток;метры через запятую". Снимок и счёт: сколько машин и людей рядом, не идёт ли кто по дороге или под землёй
(async () => {
  const g = __g, [p, tod, list] = (window.__args || 'lf;0;1000').split(';'), out = [], bad = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 120));
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width; S.height = cv.height;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const T = g.trk, PL = g.PL;
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 1; g.OPT.tod = +tod; g.OPT.wet = 0; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.();
  for (let i = 0; i < 300; i++) g.advance(1 / 60);
  let seen = 0, walk = 0;
  for (const q of list.split(',')) {
    const P = g.P, s = +q; P.wr = null; P.dmg = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 20; P.vz = Math.cos(P.yaw) * 20; P.ghost = 9;
    g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + 900 + i * 30, 0); }); PL.cars.length = 0; for (const w of PL.ped || []) w.on = 0;
    g.cc.init = 0; g.post.first = true; let mc = 0, mw = 0;
    for (let i = 0; i < 420; i++) {
      g.advance(1 / 60); if (i % 30 == 29) { g.draw(); await new Promise(q => setTimeout(q, 0)); }
      mc = Math.max(mc, PL.cars.filter(c => !c.hid).length); const W = (PL.ped || []).filter(w => w.on && !w.hid); mw = Math.max(mw, W.length);
      if (i % 60 == 59) for (const w of W) { const e = T.near ? null : null, h = g.W.hAt(w.x, w.z); if (w.o < T.half) bad.push(`${q}: человек на дороге ${w.o.toFixed(1)}`); if (w.y != null && Math.abs(w.y - h) > 0.6) bad.push(`${q}: человек не на земле ${(w.y - h).toFixed(2)}`); }
    }
    seen += mc; walk += mw;
    g.draw(); x.drawImage(cv, 0, 0); await snap(`check/shots/${p}_${tod}_${q}.jpg`);
    // ближе к людям: камера сбоку от дороги у самого близкого прохожего
    const w = (PL.ped || []).filter(w => w.on && !w.hid).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
    if (w) {
      for (let i = 0; i < 12; i++) { const h = w.y ?? g.W.hAt(w.x, w.z); g.cam.up.set(0, 1, 0); g.cam.position.set(w.x + Math.sin(w.y0) * 7 - (w.nx || 0) * 3, h + 2, w.z + Math.cos(w.y0) * 7 - (w.nz || 0) * 3); g.cam.lookAt(w.x, h + 1, w.z); g.cam.fov = 50; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true); { const e = g.cam.matrixWorld.elements; g.W.update(g.cam.position, -e[8], -e[10]); } g.post.first = true; g.draw(); }
      x.drawImage(cv, 0, 0); await snap(`check/shots/${p}_${tod}_${q}_w.jpg`);
    }
    out.push(`${q} ${T.zone?.(s)?.id || ''}: машин ${mc} (${[...new Set(PL.cars.map(c => c.k))].join('')}), людей ${mw}`);
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: !bad.length && seen > 0, out, плохо: [...new Set(bad)].slice(0, 20), людейВсего: walk };
})();
