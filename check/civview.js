// Обычные машины крупно. args: "приставка;метр;виды;время суток;состояние": состояние 0 целая, 1 побитая спереди, сзади и сбоку, 2 такси, 3 средняя и дальняя ступени рядом
// Лист check/shots/приставка.jpg: строка на вид: спереди, сзади, в окно водителя, капот или номер
(async () => {
  const g = __g, [p, s0, ks, tod, md] = (window.__args || 'cv;1000;S,R,T;0;0').split(';'), T = g.trk, PL = g.PL, P = g.P, cv = document.getElementById('gl'), K = ks.split(','), out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod || 0; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.(); for (let i = 0; i < 60 * 14 && (g.st != 'race' || i < 540); i++) g.advance(1 / 60);
  const S = document.createElement('canvas'), x = S.getContext('2d'), w = 800, h = 450, N = K.length; S.width = w * 4; S.height = h * N; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const cols = [0xaab2b8, 0x8f1219, 0x17386f, 0xe9e8e4, 0x121417, 0x1c4a38, 0x39424d, 0x9a4a1c], W = i => ((i % T.N) + T.N) % T.N;
  PL.nt = 1e9; PL.max = 0;
  for (const [n, k] of K.entries()) {
    PL.cars.length = 0; PL.CV.clear(); g.riv.forEach((c, i) => { c.wr = null; c.place((+s0 + 1500 + i * 60) % T.L, 0); c.v = 0; c.fcd = 99; });
    P.wr = null; P.place(+s0, 6); P.vx = P.vz = 0; const c = PL.civ1(k, +s0 + 12, 0, cols[n % 8]); c.still = md == 1 ? 1 : 0; c.v = c.tv = 0; if (md == 2) ((c.tax = true), (c.col = 0xf2b20c)); c.yaw += 0.02;
    const freeze = [c.x, c.z, c.yaw];
    if (md == 1) { const f = [Math.sin(c.yaw), Math.cos(c.yaw)], q = [f[1], -f[0]]; PL.wreck(c); c.b.v.fill(0); c.b.w.fill(0); const hit = (a, b, y, v) => { c.wnt = 0; PL.hurt(c, c.x + f[0] * a * c.hl + q[0] * b * c.hw, y, c.z + f[1] * a * c.hl + q[1] * b * c.hw, v, -f[0] * a, -f[1] * a); }; hit(1, 0.4, 0.6, 17); hit(0.1, 1, 0.8, 11); hit(-1, -0.5, 0.6, 12); }
    for (let i = 0; i < (md == 1 ? 90 : 4); i++) g.advance(1 / 60); if (md != 1) { c.x = freeze[0]; c.z = freeze[1]; c.yaw = freeze[2]; }
    g.pv.root.visible = false; const a = c.wr ? c.b.p : [c.x, 0, c.z], y = T.gy ? T.gy(a[0], a[2]) : 0, Y = c.wr ? c.b.yaw : c.yaw, L = c.hl;
    const see = (m, an, D, hh, tx, ty, fov) => { const cm = g.cam; for (let q = 0; q < 10; q++) { cm.up.set(0, 1, 0); const s = Math.sin(Y), o = Math.cos(Y), ax = a[0] + s * tx[1] + o * tx[0], az = a[2] + o * tx[1] - s * tx[0]; cm.position.set(ax + Math.sin(Y + an) * D, y + hh, az + Math.cos(Y + an) * D); cm.lookAt(ax, y + ty, az); cm.fov = fov; cm.updateProjectionMatrix(); cm.updateMatrixWorld(true); PL.draw(cm); g.post.first = true; g.draw(); } x.drawImage(cv, m * w, n * h, w, h); };
    see(0, 0.62, L * 1.55 + 1.3, 1.45, [0, 0], 0.62, 42); await new Promise(q => setTimeout(q, 20)); see(1, 0.62 + Math.PI, L * 1.55 + 1.3, 1.7, [0, 0], 0.65, 42);
    see(2, 1.25, 2.3, c.h * 0.9, [0.3, L * 0.12], c.h * 0.62, 46); see(3, 0.25, 2.6, 0.95, [0.35, L * 0.75], 0.6, 46); g.pv.root.visible = true;
    x.font = '600 20px sans-serif'; x.fillStyle = '#fff'; x.fillText(k, 8, n * h + 26); out.push(k + ' граней вблизи ' + (PL.CV.K[k][0]?.ix.count / 3 | 0) + ', средняя ' + (PL.CV.K[k][1].ix.count / 3) + ', дальняя ' + (PL.CV.K[k][2].ix.count / 3) + (c.dm ? ' сломано ' + [...Array(24).keys()].filter(i => Math.floor(c.dm.b / 2 ** i) % 2).join(',') + ', деталей лежит ' + PL.CV.pieces.length : ''));
  }
  await snap(`check/shots/${p}.jpg`); S.remove(); window.requestAnimationFrame = raf; return { ok: true, out };
})();
