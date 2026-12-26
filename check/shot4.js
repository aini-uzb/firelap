// Машина со всех сторон одним листом: ночь и день, фара и фонарь крупно, тормоз, задний ход, арки с повёрнутым колесом, низ. Работает и со старым, и с новым светом
// args: "коды через пробел;приставка;части (a лампы ночью и днём, x детали днём);краска hex". Листы check/shots/<приставка>_<код>_a.jpg, _x.jpg (забирать python tools/pics.py имя не нужно: пишет сам)
(async () => {
  const g = __g, cv = document.getElementById('gl'), w = t => new Promise(q => setTimeout(q, t)), [ids = 'chal', pre = 's4', what = 'ax', col = ''] = (window.__args || '').split(';'), out = []; let ok = true;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0; g.setCur(null); g.OPT.mode = 7; g.OPT.wet = 0; const raf = window.requestAnimationFrame, PI = Math.PI;
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const W = 480, H = 300, C = 4, S = document.createElement('canvas'), x = S.getContext('2d'); S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111';
  for (const id of ids.split(' ')) {
    const i = g.CARS.findIndex(c => c.id == id);
    if (i < 0 || !(await g.need(i))) { ok = false; out.push('ПЛОХО: не загрузилась ' + id); continue; }
    (g.OPT.have ||= []).push(id); if (col) g.OPT.sty[id] = { ...(g.OPT.sty[id] || {}), col: parseInt(col, 16) }; g.pickCar(i);
    let n = 0;
    const cap = t => { const m = Math.min(cv.width / W, cv.height / H), X = (n % C) * W, Y = Math.floor(n / C) * H; x.drawImage(cv, (cv.width - W * m) / 2, (cv.height - H * m) / 2, W * m, H * m, X, Y, W, H); x.font = '600 13px sans-serif'; x.fillStyle = '#ffd23a'; x.fillText((n ? '' : id + ' ') + t, X + 6, Y + 16); n++; };
    const look = ([a, R, h, z, y, f = 30, sx = 0]) => { for (let j = 0; j < 2; j++) { const v = g.pv, yaw = g.P.yaw, p = v.root.position, s = Math.sin(yaw), k = Math.cos(yaw), X = p.x + s * z + k * sx, Z = p.z + k * z - s * sx, q = yaw + a; g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + y, Z); g.cam.fov = f; g.cam.near = 0.05; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); g.post.first = true; g.draw(); } };
    const go = tod => { g.OPT.tod = tod; g.start(); g.setCur(null); g.todSet(); window.requestAnimationFrame = () => 0; for (let k = 0; k < 40; k++) g.advance(1 / 60); };
    const st = (b, r) => { const v = g.pv; if (v.lpU) v.lpU.lpM.value.set(g.OPT.tod == 2 ? 1.3 : 0.55, b, r, 1); else v.brk.emissiveIntensity = b || r ? 15 : 1.7; g.P.brk = b; };
    const V0 = () => { const G = g.pv.g, hl = G.hl || [0.64, G.H * 0.53, G.L[0] - 0.12], tl = G.tl || [0.64, G.H * 0.6, G.L[1]], m = (G.L[0] + G.L[1]) / 2; return { G, m, hl, tl, F34: [0.62, 6.2, 1.15, m, 0.55, 30], FR: [0, 6.4, 0.75, m, 0.6, 24], R34: [PI - 0.6, 6.4, 1.25, m, 0.6, 30], RR: [PI, 6.4, 0.95, m, 0.62, 24], hc: [0.3, 2.3, hl[1] + 0.12, hl[2] - 0.12, hl[1], 22, hl[0]], tc: [PI - 0.22, 2.3, tl[1] + 0.12, tl[2] + 0.1, tl[1], 22, tl[0]], SD: [PI / 2, 7.4, 0.8, m, 0.6, 26] }; };
    if (what.includes('a')) {
      S.width = W * C; S.height = H * 4; n = 0; go(2); let q = V0(); st(0, 0);
      look(q.F34); cap('ночь'); look(q.FR); cap('ночь'); look(q.hc); cap('фара'); look(q.R34); cap('габарит'); look(q.RR); cap('габарит'); look(q.tc); cap('фонарь'); st(1, 0); look(q.RR); cap('тормоз'); look(q.tc); cap('тормоз'); st(0, 1); look(q.tc); cap('задний ход');
      window.requestAnimationFrame = raf; await w(20); go(0); q = V0(); st(0, 0);
      look(q.F34); cap('день'); look(q.FR); cap('день'); look(q.hc); cap('фара'); look(q.R34); cap('день'); look(q.RR); cap('день'); look(q.tc); cap('фонарь'); look(q.SD); cap('сбоку');
      document.body.append(S); await w(0); await snap(`check/shots/${pre}_${id}_a.jpg`); S.remove(); window.requestAnimationFrame = raf; await w(20);
    }
    if (what.includes('x')) {
      S.width = W * C; S.height = H * 3; n = 0; go(0); const q = V0(), G = q.G, hb = G.hubs, P = g.P; st(0, 0);
      look([1.25, 2.6, 0.6, hb[0][1], 0.42, 34]); cap('переднее колесо'); look([PI - 1.25, 2.6, 0.6, hb[2][1], 0.42, 34]); cap('заднее колесо');
      const s0 = P.steer; P.steer = 1; g.pv.update?.(P, 0.001); look([0.7, 2.8, 0.55, hb[0][1], 0.42, 34, Math.abs(hb[0][0])]); cap('руль влево'); P.steer = -1; g.pv.update?.(P, 0.001); look([0.7, 2.8, 0.55, hb[0][1], 0.42, 34, Math.abs(hb[0][0])]); cap('руль вправо'); P.steer = s0;
      look([0.35, 3.4, 0.35, G.L[0] - 0.3, 0.35, 34]); cap('бампер'); look([PI - 0.35, 3.4, 0.35, G.L[1] + 0.3, 0.38, 34]); cap('выхлоп'); look([0.9, 2.6, 1.3, 0.5, 0.95, 34, 0.8]); cap('зеркало'); look([PI / 2, 2.8, 1.0, -0.1, 0.7, 40, 0.8]); cap('дверь');
      look([0.15, 4.2, 2.6, 0.9, 0.7, 34]); cap('капот'); look([PI - 0.15, 4.2, 2.6, -1.1, 0.8, 34]); cap('крышка'); look([0.05, 5.5, 5.5, 0, 0.6, 34]); cap('сверху'); look([2.3, 4.2, 0.1, 0, 0.35, 40]); cap('низ');
      document.body.append(S); await w(0); await snap(`check/shots/${pre}_${id}_x.jpg`); S.remove(); window.requestAnimationFrame = raf; await w(20);
    }
    out.push(id); document.getElementById('tomenu')?.click(); await w(200);
  }
  return { ok, out };
})();
