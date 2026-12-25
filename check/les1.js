// открытая карта целиком сверху и глазами водителя. args: "приставка;время суток;метры дороги через запятую;высота"
(async () => {
  const g = __g, [p, tod, list, wet] = (window.__args || 'l1;0;0').split(';'), out = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 120));
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width; S.height = cv.height;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const T = g.trk;
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 1; g.OPT.tod = +tod; g.OPT.wet = +(wet || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.();
  for (let i = 0; i < 300; i++) g.advance(1 / 60);
  for (const q of list.split(',')) {
    // метр:вид[:вбок:вверх:куда смотреть вперёд]; h погоня, c высота от дороги, g от земли под камерой
    const [s_, k, d, h, u] = q.split(':'), s = s_.startsWith('v') ? T.vs[+s_.slice(1)] : +s_, P = g.P;
    P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, 0); const v = k == 'h' ? 46 : 1; P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v;
    g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + (k == 'h' ? [14, 25, 40, 60, 85, 110, 150][i % 7] : 700 + i * 30), [3, -3, 1.5, -2, 4, 2, -1][i % 7]); if (c.v != null) c.v = 44; });
    g.cc.init = 0; g.post.first = true;
    for (let i = 0; i < 40; i++) { g.advance(1 / 60); if (k == 'h' || i > 34) g.draw(); if (i % 8 == 7) await new Promise(q => setTimeout(q, 0)); }
    if (k != 'h') {
      g.pv.root.visible = false;
      const f = i => { const j = ((Math.round(i / T.ds) % T.N) + T.N) % T.N; return [T.x[j], T.y[j], T.z[j], T.tx[j], T.tz[j]]; };
      const a = f(s), b = f(s + +(u || 60)), D = +(d || 0), Hh = +(h || 1.7);
      for (let i = 0; i < 26; i++) {
        g.cam.up.set(0, 1, 0); g.cam.position.set(a[0] + a[4] * D, (k == 'g' ? Math.max(a[1], g.W.hAt(a[0] + a[4] * D, a[2] - a[3] * D)) : a[1]) + Hh, a[2] - a[3] * D); g.cam.lookAt(b[0], b[1] + 2, b[2]); g.cam.fov = 60; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true);
        { const e = g.cam.matrixWorld.elements; g.W.update(g.cam.position, -e[8], -e[10]); } g.post.first = true; g.draw(); if (i % 8 == 7) await new Promise(q => setTimeout(q, 0));
      }
    }
    g.r.info.reset(); g.draw(); x.drawImage(cv, 0, 0); await snap(`check/shots/${p}_${tod}_${q.replace(/:/g, '_')}.jpg`);
    const sc = g.W.land?.sc; if (sc) { const N = {}; for (const k in sc.V) { const n = sc.V[k].o.map(o => (o.visible ? o.count : 0)); if (n.some(v => v)) N[k] = n.join('/'); } (window.__sc ||= []).push(q + ' ' + JSON.stringify(N).replace(/"/g, '')); }
    out.push(`${q}: ${g.r.info.render.calls} вызовов, ${Math.round(g.r.info.render.triangles / 1000)}т`);
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: true, out, камни: window.__sc, сборка: Math.round(window.__tw), деревьев: g.W?.trees?.length };
})();
