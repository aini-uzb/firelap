// Стекло по времени: витрина, волна от взрыва, гибель, трещины на окнах машины. args: "приставка;время суток;погода;сцены 0..3"
(async () => {
  const g = __g, [p, tod, wet, one] = (window.__args || 'gs;3;0').split(';'), out = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  { const B = g.T.BufferGeometry.prototype, f = B.computeBoundingSphere; B.computeBoundingSphere = function () { f.call(this); if (isNaN(this.boundingSphere.radius)) out.push('не число в сетке: ' + Object.keys(this.attributes) + ' точек ' + this.attributes.position.count + ' ' + new Error().stack.split('\n').slice(2, 7).join(' | ')); }; }
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 120));
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width * 2; S.height = cv.height * 2;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111'; document.body.append(S);
  const run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); g.advance(1 / 60); g.draw(); } }, L = g.trk.L, G = g.trk.gr;
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +(tod || 3); g.OPT.wet = +(wet || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet();
  for (let i = 0; i < 60 * 5; i++) g.advance(1 / 60);
  const put = (s, d, v) => { const P = g.P; P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, d); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + 500 + i * 30, 0); c.fcd = 99; }); g.cc.init = 0; g.post.first = true; };
  const sheet = async (k, at, step) => { let t = 0; for (let i = 0; i < 4; i++) { for (; t < at[i]; t++) step(t); x.drawImage(cv, (i & 1) * cv.width, (i >> 1) * cv.height); } await snap(`check/shots/${p}_${k}.jpg`); };
  // лавка у дороги
  const shop = from => { for (let i = from; i < g.trk.N; i += 2) for (const sd of [1, -1]) { const d = (G.wl[i] + 0.4) * sd, X = G.x[i] + G.tz[i] * d, Z = G.z[i] - G.tx[i] * d, w = g.SF.what(X, Z); if (w.k == 'glass' && w.face) return { i, sd, X, Z, w, d }; } };
  const s0 = shop(200), adv = () => { g.advance(1 / 60); g.draw(); }, look = (q, back, h, side) => { const c = g.cam, i = q.i; c.position.set(G.x[i] + G.tx[i] * -back + G.tz[i] * (q.d - side * q.sd), G.gy(q.X, q.Z) + h, G.z[i] + G.tz[i] * -back - G.tx[i] * (q.d - side * q.sd)); c.lookAt(q.X, G.gy(q.X, q.Z) + 1.1, q.Z); c.updateMatrixWorld(); };
  const V = [
    async () => { put(s0.i * g.trk.ds - 14, s0.sd * 6, 0); run(30); g.SF.smash(s0.w, s0.X, s0.Z, G.gy(s0.X, s0.Z), 18, { vx: 8 * -s0.sd * 0, vz: 0 }); let T = 0; const dr = g.draw; await sheet(0, [5, 14, 32, 90], () => { g.advance(1 / 60); look(s0, 3.2, 1.5, 4.2); g.cam.fov = 60; g.cam.updateProjectionMatrix(); g.draw(); }); },
    async () => { put(s0.i * g.trk.ds - 16, s0.sd * 5, 10); run(20); const P = g.P; g.blast(s0.X - G.tz[s0.i] * s0.sd * 3, G.gy(s0.X, s0.Z) + 0.6, s0.Z + G.tx[s0.i] * s0.sd * 3, 9, 1); g.boom?.(s0.X, G.gy(s0.X, s0.Z), s0.Z, 10, 10); await sheet(1, [8, 18, 34, 70], adv); },
    async () => { put(L * 0.45, 0, 50); run(30); g.crashMe(4, 3, true, 'тест', 1); await sheet(2, [3, 14, 34, 70], adv); },
    async () => { put(L * 0.3, 0, 30); g.P.dmg = 0.8; g.riv[0].place(L * 0.3 + 9, 2.5); g.riv[0].v = 30; g.riv[0].dmg = 0.9; run(20); const u = g.pv.cr; out.push('трещины своей: ' + (u ? u.toArray().map(v => v.toFixed(2)) : 'нет') + ', урон ' + g.P.dmg.toFixed(2)); await sheet(4, [2, 4, 6, 8], i => { g.advance(1 / 60); const P = g.P, c = g.cam, a = P.yaw + [2.5, 0.5, 2.0, 3.0][i >> 1]; c.position.set(P.x + Math.sin(a) * 4.2, G.gy(P.x, P.z) + 1.9, P.z + Math.cos(a) * 4.2); c.lookAt(P.x, G.gy(P.x, P.z) + 0.8, P.z); c.updateMatrixWorld(); g.draw(); }); },
  ];
  for (let k = 0; k < V.length; k++) { if (one && !one.includes(k)) continue; try { await V[k](); } catch (e) { out.push('сцена ' + k + ': ' + e.stack); } }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: !out.some(o => /сцена|не число/.test(o)), out };
})();
