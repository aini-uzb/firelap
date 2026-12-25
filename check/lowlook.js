// Лёгкий режим крупным планом: машина соперника на разных расстояниях и своя сзади, в одном месте. args: "ступень;имя;место;время суток;погода"
(async () => {
  const g = __g, [lv, nm, u, tod, wet] = (window.__args || '0;look;0.44;0;0').split(';'), out = [];
  window.__noin = 1; window.__auto = 0.9; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  const raf = window.requestAnimationFrame; g.setCur(null); g.OPT.mode = 0; g.OPT.tod = +(tod || 0); g.OPT.wet = +(wet || 0); g.wetSet(); g.pickCar(0); g.start(); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
  window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 200)); g.PF.start(+lv, 0);
  const s = g.trk.L * +(u || 0.44), put = d => { const P = g.P; P.place(s, -2); P.vx = Math.sin(P.yaw) * 20; P.vz = Math.cos(P.yaw) * 20; g.riv.forEach((c, i) => { c.place(s + d + i * (d + 4), i % 2 ? 3.4 : 1.2); c.v = 20; c.arm = []; c.fcd = 99; }); g.cc.init = 0; };
  for (const d of [6, 9, 14]) { put(d); for (let i = 0; i < 14; i++) { g.advance(1 / 60); g.draw(); } await snap(`check/shots/${nm}_${d}.jpg`); }
  window.requestAnimationFrame = raf; return { ok: true, out };
})();
