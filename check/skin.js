// Общая сетка машины против настоящих деталей: один и тот же кадр двумя способами и разница. args: "времена суток;машины 0..5;ракурсы hbfsu и c из салона;помять 0..2 (2 ещё и капот оторвать);обвес 1 (крыло, губа, пороги, своя картинка, неон, надписи на шинах) или свой набор: sp5+sl3+lk-1+xm1"
(async () => {
  const g = __g, [tods, cars, cams, hurt, kit] = (window.__args || '03;0;hbfs;0').split(';'), out = [], cv = document.getElementById('gl'), CV = g.pv.constructor;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  const W = 1280, H = 720, S = document.createElement('canvas'); S.width = W; S.height = H * 2; const x = S.getContext('2d', { willReadFrequently: true }); S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111'; document.body.append(S);
  const LIVE = g.CARS.map((c, i) => (c.off ? -1 : i)).filter(i => i >= 0), V3 = g.T.Vector3;
  for (const t of tods) for (const n of cars) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.pickCar(LIVE[+n]); if (kit && kit != '0') { const UI = await import('game://play/ui2.js'), PT = await import('game://play/parts.js'), id = g.CARS[LIVE[+n]].id, y = { ...UI.DEF, ...UI.KDF[id], lk: 6, lc: 0xf2c21a, own: true, nc: 0x19ffb0, nd: 0xff3bd0, nm: 0, lt: 0, col: 0x1450b8 }; for (const p of PT.PARTS) { const L = p.items.filter(q => q.id > 0 && PT.fits(id, p.key, q.id)); if (L.length) y[p.key] = L[(+n + 1) % L.length].id; } for (const m of kit.matchAll(/([a-z]+)(-?\d+)/g)) y[m[1]] = +m[2]; (g.OPT.sty ||= {})[id] = y; UI.wear(g.pv, g.CARS[LIVE[+n]], y); out.push('обвес ' + id + ' ' + PT.PARTS.map(p => p.key + (y[p.key] || 0)).join(' ')); } g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
    const P = g.P, L = g.trk.L; P.wr = null; P.dmg = 0; P.place(L * 0.36, 0); P.vx = Math.sin(P.yaw) * 30; P.vz = Math.cos(P.yaw) * 30; g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(L * 0.36 + [9, -7, 16, 40, 60, 80, 100][i], [3.2, 3, -3, 0, 0, 0, 0][i]); c.v = 30; c.arm = []; c.fcd = 99; }); g.cc.init = 0;
    for (let i = 0; i < 20; i++) { g.advance(1 / 60); g.draw(); await new Promise(q => setTimeout(q, 0)); }
    if (+hurt) { const v = g.pv, y = v.root.position.y; g.dentAt(v, P.x + 1.2, y + 0.5, P.z + 1.4, -1, -1, 0.2); g.dentAt(v, P.x - 1, y + 0.5, P.z - 1.5, 1, 1, 0.2); g.dentAt(g.views()[g.riv[0].vi + 1], g.riv[0].x + 1, y + 0.5, g.riv[0].z - 1.5, -1, 1, 0.2); if (+hurt > 1) { g.tearP(v, P, 'h'); out.push('капот ' + v.pn.h?.st + ' ' + v.pn.h?.g.visible); } for (let i = 0; i < 120; i++) CV.work(g.views()); }
    for (const k of cams) {
      if (k == 'c') { g.setCam(1); for (let i = 0; i < 20; i++) { g.advance(1 / 60); g.draw(); } }
      const c = { b: [[-2.1, 1.05, -5.6], [0.2, 0.75, 6], 50], f: [[2.9, 1.0, 5.4], [0, 0.55, 0], 44], s: [[3.3, 0.55, -2.6], [0, 0.42, -0.6], 40], h: [[0, 1.75, -5.6], [0, 0.9, 8], 58], u: [[2.2, 2.6, 2.4], [0, 0.5, 0], 46] }[k], e = g.pv.root, Q = (a, b, d) => e.localToWorld(new V3(a, b, d));
      if (c) { e.updateMatrixWorld(true); g.cam.position.copy(Q(...c[0])); g.cam.lookAt(Q(...c[1])); g.cam.fov = c[2]; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true); }
      const shot = (raw, y) => { CV.raw = raw; for (let i = 0; i < 8; i++) { g.post.first = true; g.draw(); } x.drawImage(cv, 0, y, W, H); return x.getImageData(0, y, W, H).data; };
      for (let i = 0; i < 12; i++) g.draw();
      const A = shot(true, 0).slice(), B0 = shot(true, 0).slice(), B = shot(false, H).slice(); let s = 0, m = 0, big = 0, s0 = 0; const D = x.createImageData(W, H);
      for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])), d0 = Math.max(Math.abs(A[i] - B0[i]), Math.abs(A[i + 1] - B0[i + 1]), Math.abs(A[i + 2] - B0[i + 2])); s0 += d0; s += d; if (d > m) m = d; if (d > 24) big++; D.data[i] = Math.min(255, d * 6); D.data[i + 1] = Math.min(255, d * 3); D.data[i + 2] = d; D.data[i + 3] = 255; }
      out.push(`время ${t} машина ${n} ракурс ${k}: сеток в общей ${g.pv.skin.G.length}, деталей ${g.pv.skin.by.size}, из обвеса ${(g.pv.xt || []).filter(o => g.pv.skin.by.has(o)).length} из ${(g.pv.xt || []).length}; разница в среднем ${(s / (W * H)).toFixed(3)} (сам с собой ${(s0 / (W * H)).toFixed(3)}), наибольшая ${m}, точек сильнее 24: ${big}`);
      await snap(`check/shots/skin_${t}_${n}_${k}.jpg`); x.putImageData(D, 0, 0); await snap(`check/shots/skind_${t}_${n}_${k}.jpg`); if (k == 'c') g.setCam(0);
    }
  }
  CV.raw = false; window.requestAnimationFrame = raf; return { ok: true, out };
})();
