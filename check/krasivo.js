// Один красивый снимок: обычные машины вблизи на улице бутиков. args: "имя;метр;время суток;высота камеры;угол"
(async () => {
  const g = __g, [p, s0, tod, hh, fov] = (window.__args || 'civ_vblizi;560;1;1.15;34').split(';'), T = g.trk, PL = g.PL, P = g.P, cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod || 0; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.(); for (let i = 0; i < 60 * 14 && (g.st != 'race' || i < 540); i++) g.advance(1 / 60);
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width; S.height = cv.height; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  { const { HudGL } = await import('game://play/hudgl.js'); HudGL.prototype.draw = () => {}; } // без плиток приборов
  PL.nt = 1e9; PL.max = 0; PL.cars.length = 0; PL.CV.clear(); g.riv.forEach((c, i) => { c.wr = null; c.place((+s0 + 2500 + i * 60) % T.L, 0); c.v = 0; c.fcd = 99; });
  P.wr = null; P.place((+s0 - 60 + T.L) % T.L, -9); P.vx = P.vz = 0;
  // вид, вперёд по дороге, вбок, цвет, такси, поворот
  const L = [['S', 0, 2.2, 0xf2b20c, 1, 2.55], ['K', 1.6, -1.6, 0x121417, 0, 2.75], ['T', 4.6, 6.6, 0xe9e8e4, 0, 2.5], ['R', 8.6, 1.4, 0x8f1219, 0, 2.8], ['P', 11, -4.4, 0x17386f, 0, 2.9], ['V', 14.5, 5.6, 0xaab2b8, 0, 2.7], ['M', 17, -0.6, 0x1c4a38, 0, 2.9]], C = [];
  for (const [k, a, d, col, tx, yw] of L) { const s = +s0 + 10 + a, c = PL.civ1(k, s, d, col), i = Math.round(s / T.ds) % T.N; c.tax = !!tx; c.v = c.tv = 0; c.still = 1; C.push([c, c.x, c.z, Math.atan2(T.tx[i], T.tz[i]) + yw]); }
  for (let i = 0; i < 4; i++) g.advance(1 / 60); for (const [c, X, Z, Y] of C) { c.x = X; c.z = Z; c.yaw = Y; c.y = T.gy ? T.gy(X, Z) : c.y; } g.pv.root.visible = false;
  const i = Math.round(+s0 / T.ds) % T.N, H = Math.atan2(T.tx[i], T.tz[i]), at = (f, d, h) => [T.x[i] + T.tx[i] * f + T.tz[i] * d, T.gy(T.x[i], T.z[i]) + h, T.z[i] + T.tz[i] * f - T.tx[i] * d], a = at(1.2, -0.4, +hh), b = at(16, 1.6, 1.0), cm = g.cam;
  for (let q = 0; q < 24; q++) { cm.up.set(0, 1, 0); cm.position.set(...a); cm.lookAt(...b); cm.fov = +fov; cm.updateProjectionMatrix(); cm.updateMatrixWorld(true); PL.draw(cm); g.post.first = true; g.draw(); if (q % 6 == 5) await new Promise(q => setTimeout(q, 60)); }
  g.draw(); x.drawImage(cv, 0, 0); await snap(`check/shots/${p}.jpg`); g.pv.root.visible = true; S.remove(); window.requestAnimationFrame = raf; return { ok: true };
})();
