// Цифры скорости без нулей впереди: 7, 48, 90, 100, 248. Лист check/shots/speed.jpg
(async () => {
  const { g, $, w, yes, is, run, end } = (await import('./check/qa_lib.js')).qa(), P = g.P; window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0; g.OPT.tod = 3; g.pickCar(0); g.OPT.mode = 7; g.setCur(null); g.start(); run(14, () => g.st == 'race'); run(2);
  const b = document.querySelector('.vz-gas b');
  for (const v of [7, 48, 90, 100, 248]) { P.ds = 0; P.vx = Math.sin(P.yaw) * (v / 3.6); P.vz = Math.cos(P.yaw) * (v / 3.6); P.speed = v / 3.6; g.HU.gauge(); await w(320); yes(`скорость около ${v}: без нулей впереди`, /^(0|[1-9]\d*)$/.test(b.textContent) && b.children.length == 1, b.textContent); await snap(`check/shots/speed_${v}.png`); }
  return end();
})();
