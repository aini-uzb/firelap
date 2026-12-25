// Гибель соперника по кадрам: видно ли днище, мотор и изнанку капота. args: "время суток;номер соперника;чем сбит;имя;через сколько кадров снимать;0 без начинки, для сравнения"
(async () => {
  const g = __g, [tod, who, kk, name, st, on] = (window.__args || '0;0;1;kill;9').split(';'), cv = document.getElementById('gl'), V3 = g.T.Vector3, out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1920; S.height = 1080; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S); document.body.classList.add('intro');
  g.PF.start(0, 0); g.setCur(null); g.OPT.mode = 0; g.OPT.tod = +tod; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 500; i++) g.advance(1 / 60);
  const P = g.P, c = g.riv[+who], v = g.views()[c.vi + 1]; P.dmg = 0; g.riv.forEach((q, i) => { if (q !== c) q.place(P.s + 200 + i * 15, 0); }); P.place(g.trk.L * 0.36, 0); c.wr = null; c.dmg = 0; c.place(P.s + 16, 1.5); c.v = 40; for (let i = 0; i < 10; i++) { g.advance(1 / 60); g.draw(); }
  if (on === '0') g.views().forEach(q => q?.guts && (q.guts.show(false), (q.guts = null)));
  const N0 = g.r.info.programs.length, NP = []; g.wreckCar(c, 5, [2, 1, 1], 1, +kk); let n = 0; const T = [];
  for (let i = 0; i < 9 * +(st || 9); i++) {
    const t = performance.now(); g.advance(1 / 60); const w = c.wr; if (!w) break;
    const p = v.root.position, a = Math.atan2(w.v[0], w.v[2]) + 0.9; g.cam.position.set(p.x + Math.sin(a) * 6.4, Math.max(w.g + 0.5, p.y - 0.4), p.z + Math.cos(a) * 6.4); g.cam.lookAt(p.x, p.y + 0.3, p.z); g.cam.fov = 48; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true); g.post.first = true; g.draw(); T.push(performance.now() - t); NP.push(g.r.info.programs.length - N0);
    if (i % +(st || 9) == 0) { x.drawImage(cv, (n % 3) * 640, Math.floor(n / 3) * 360, 640, 360); n++; }
  }
  await snap(`check/shots/${name || 'kill'}_${v.mid}.jpg`); S.remove(); document.body.classList.remove('intro'); window.requestAnimationFrame = raf;
  return { ok: true, машина: v.mid, панели: Object.keys(v.pn).map(k => k + v.pn[k].st).join(' '), самый_долгий_кадр: Math.max(...T).toFixed(1), новых_шейдеров: NP.at(-1), кадры_дольше_60: T.map((t, i) => (t > 60 ? i + ': ' + t.toFixed(0) + ' мс, шейдеров ' + NP[i] : '')).filter(Boolean).join('; '), первые: T.slice(0, 5).map(t => t.toFixed(1)).join(' ') };
})();
