// Фары и фонари: лист на машину, ночь и день, целиком и крупно, габарит, тормоз, задний ход, соперник вблизи и вдали.
// args: "коды через пробел или all;приставка файла;краска hex;мокро 0/1". Листы check/shots/<приставка>_<код>.jpg (забрать: python tools/pics.py имя)
// Строка 1 ночь: спереди 3/4, спереди, фара | сзади 3/4, сзади, фонарь (габарит). Строка 2 ночь: сзади тормоз, фонарь тормоз, фонарь задний ход; день: спереди 3/4, сзади 3/4, фонарь
// Строка 3 день: фара, сбоку; ночь, соперник в том же размере кадра: сзади 8 м, сзади 25 м, сзади 60 м, спереди 25 м
(async () => {
  const g = __g, T = g.T, cv = document.getElementById('gl'), w = t => new Promise(q => setTimeout(q, t)), [ids = 'all', pre = 'lm', col = '', wet = '0'] = (window.__args || '').split(';'), out = [], ext = {}, W = 400, H = 250; let ok = true;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0; g.setCur(null); g.OPT.mode = 7; g.OPT.wet = +wet; const raf = window.requestAnimationFrame;
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const L = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off && (ids == 'all' || ids.split(' ').includes(c.id)));
  for (const [c, i] of L) {
    if (!(await g.need(i))) { ok = false; out.push('ПЛОХО: не загрузилась ' + c.id); continue; }
    (g.OPT.have ||= []).push(c.id); delete g.OPT.cols[c.id]; g.OPT.sty[c.id] = { col: col ? parseInt(col, 16) : c.col }; g.pickCar(i); // заводская машина без обвеса и чужих настроек
    const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = W * 6; S.height = H * 3; let n = 0;
    const cap = t => { const m = Math.min(cv.width / W, cv.height / H), X = (n % 6) * W, Y = Math.floor(n / 6) * H; x.drawImage(cv, (cv.width - W * m) / 2, (cv.height - H * m) / 2, W * m, H * m, X, Y, W, H); x.font = '600 13px sans-serif'; x.fillStyle = '#ffd23a'; x.fillText((n ? '' : c.id + '  ' + c.name + '  ') + t, X + 6, Y + 16); n++; };
    const look = (v, yaw, [a, R, h, z, y, f, sx = 0]) => { for (let j = 0; j < 2; j++) { const p = v.root.position, s = Math.sin(yaw), k = Math.cos(yaw), X = p.x + s * z + k * sx, Z = p.z + k * z - s * sx, q = yaw + a; g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + y, Z); g.cam.fov = f; g.cam.near = 0.1; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); g.post.first = true; g.draw(); } };
    for (const tod of [2, 0]) {
      g.OPT.tod = tod; g.start(); g.setCur(null); g.todSet(); g.pv.mz.value = 9; window.requestAnimationFrame = () => 0; for (let k = 0; k < 40; k++) g.advance(1 / 60); g.pv.mz.value = 9;
      const V = g.pv, G = V.g, m = V.lpU.lpM.value, yaw = g.P.yaw, mz = (G.L[0] + G.L[1]) / 2, f = V.lampBox(0), r = V.lampBox(1), PI = Math.PI, day = !tod;
      if (tod) out.push(`${c.id}: фонарь ${V.lampGlow(1).map(b => b.slice(0, 5).map(v => v.toFixed(2)).join(' ')).join(' | ')} фара ${V.lampGlow(0).map(b => b.slice(0, 5).map(v => v.toFixed(2)).join(' ')).join(' | ')}`);
      if (tod && V.lampGlow(1)[0][3] > 0.6) V.body.traverse(o => o.isMesh && o.material === V.brk && out.push('  brake: ' + o.name + ' ' + (o.userData.k || '') + ' ' + o.visible + ' ' + o.parent.name + ' ' + (o.geometry.computeBoundingBox(), JSON.stringify(o.geometry.boundingBox))));
      const st = (a, b, z) => { m.set(a, b, z, 1); };
      const F34 = [0.62, 6.2, 1.15, mz, 0.55, 30], FR = [0, 6.4, 0.75, mz, 0.6, 27], R34 = [PI - 0.6, 6.4, 1.25, mz, 0.6, 30], RR = [PI, 6.4, 0.95, mz, 0.62, 27], hx = f[0] || f[3] * 0.6, tx = r[0] || r[3] * 0.62, hc = [0.35, 2.3, f[1] + 0.12, f[2] - 0.12, f[1], 20, hx], tc = [PI - 0.25, 2.3, r[1] + 0.12, r[2] + 0.1, r[1], 20, tx];
      if (!day) {
        st(1.3, 0, 0); look(V, yaw, F34); cap('ночь'); look(V, yaw, FR); cap(''); look(V, yaw, hc); cap('фара'); look(V, yaw, R34); cap('габарит'); look(V, yaw, RR); cap('габарит'); look(V, yaw, tc); cap('габарит');
        st(1.3, 1, 0); look(V, yaw, RR); cap('тормоз'); look(V, yaw, tc); cap('тормоз'); st(1.3, 0, 1); look(V, yaw, tc); cap('задний ход');
      } else { st(0.1, 0, 0); look(V, yaw, F34); cap('день'); look(V, yaw, R34); cap('день'); look(V, yaw, tc); cap('день, фонарь'); look(V, yaw, hc); cap('день, фара'); look(V, yaw, [PI / 2, 7.4, 0.8, mz, 0.6, 26]); cap('сбоку'); }
      if (day) { // соперник: ближняя, дальняя и самая дальняя ступени, ночью
        g.OPT.tod = 2; g.todSet(); for (let k = 0; k < 4; k++) g.advance(1 / 60);
        const v = g.GAR.g.rival(i, col ? parseInt(col, 16) : c.col ?? 0xc81018), VS = g.views(), p = g.pv.root.position, was = g.pv.root.visible; VS.push(v); v.root.visible = true; v.mz.value = 9; v.root.position.copy(p); v.root.quaternion.copy(g.pv.root.quaternion); g.pv.root.visible = false;
        const hid = g.pv.root.children.map(o => [o, o.visible]); for (const [o] of hid) o.visible = false;
        for (let j = 0; j < 14; j++) { g.draw(); await w(30); }
        v.root.updateMatrixWorld(true); v.uB.value.copy(v.body.matrixWorld).invert(); // машину поставили руками: рисунок ламп считается от её места
        for (const [a, d] of [[PI, 8], [PI, 25], [PI, 60], [0, 25]]) { v.lpU.lpM.value.set(1.3, 0, 0, 1); look(v, yaw, [a, d, 0.95 + d * 0.02, mz, 0.62, (Math.atan(1.5 / d) * 360) / PI]); cap(`соперник ${d} м${v.fOn ? ', дальняя сетка' : ''}`); }
        for (const [o, q] of hid) o.visible = q; g.pv.root.visible = was; VS.splice(VS.indexOf(v), 1); v.root.removeFromParent(); v.dispose?.();
      }
      window.requestAnimationFrame = raf; await w(20);
    }
    ext[pre + '_' + c.id] = S.toDataURL('image/jpeg', 0.88); document.getElementById('tomenu')?.click(); await w(200);
  }
  return { ok, out, ext };
})();
