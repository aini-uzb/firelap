// Какие сетки остаются на видеокарте после смены машин и кто их сделал. args: сколько машин обойти
(async () => {
  const { g, w, say, end } = (await import('./check/qa_lib.js')).qa(), T = await import('three');
  g.GAR.near = () => {}; g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id); g.tabTo('car'); await w(800);
  const st = () => { g.advance(1 / 60); g.draw(); }, up = o => !!o._listeners?.dispose?.length, P = T.BufferGeometry.prototype, S0 = P.setAttribute, by = new Map(), Q = T.EventDispatcher.prototype.addEventListener;
  const go = async i => { g.UX.pick(i); for (let t = 0; t < 200 && g.OPT.car != i; t++) await w(30); for (let q = 0; q < 8; q++) { st(); await w(30); } };
  const O = g.UX.LIVE.filter(c => c.ext).map(c => g.CARS.indexOf(c)).slice(0, +(window.__args || 14));
  for (const j of O.slice(0, 6)) await go(j);
  const why = () => new Error().stack.split('\n').slice(3, 9).map(s => s.trim().replace(/^at /, '').replace(/game:\/\/play\//g, '').replace(/\(|\)/g, '').replace(/three\/[^ ]*/, 'three')).filter(s => !/setAttribute|three/.test(s)).slice(0, 3).join(' < ');
  P.setAttribute = function (...a) { if (!by.has(this)) by.set(this, why()); return S0.apply(this, a); };
  P.addEventListener = function (t, f) { if (t == 'dispose' && !by.has(this)) by.set(this, 'раньше ' + why()); return Q.call(this, t, f); };
  const a = g.r.info.memory.geometries; for (const j of O) await go(j); for (const j of O.slice(0, 6)) await go(j);
  const b = g.r.info.memory.geometries; delete P.addEventListener; P.setAttribute = S0;
  const live = new Set(); for (const q of Object.values(g.GAR.g.pvs)) q?.root?.traverse(o => o.geometry && live.add(o.geometry));
  const N = {}; for (const [o, k] of by) if (up(o) && !live.has(o)) { const z = k + ' | точек ' + (o.attributes.position?.count || 0) + ' ' + Object.keys(o.attributes).join(','); N[z] = (N[z] || 0) + 1; }
  say(`сеток ${a} > ${b}`); for (const [k, n] of Object.entries(N).sort((x, y) => y[1] - x[1]).slice(0, 60)) say(n + ' × ' + k);
  return end();
})();
