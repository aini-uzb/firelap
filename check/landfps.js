// Скорость на открытой карте по участкам: гонка переносится на каждый метр из списка и едет несколько секунд. Через fps.ps1 -Js landfps.js
// args: "время суток;секунд на место;метры через запятую;погода;части мира, которые спрятать через запятую: sc, grass, tsh (тени деревьев), shad (тени не обновлять) или начало ключа материала: imp, leaf, bark2, ground, road3"
(async () => {
  const g = __g, [tod, sec, list, wet, off] = (window.__args || '0;5;300,1400,3600,5100,6600,9200,11800,13000,14500,16450,17800,20000,21300;0').split(';'), w = t => new Promise(q => setTimeout(q, t)), R = {}, PF = g.PF;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.95;
  const G = PF.gpu.bind(PF), S = { on: 0, d: [], c: [], g: [] };
  PF.frame = (raw, cpu) => { if (S.on) { S.d.push(raw * 1000); S.c.push(cpu); } };
  PF.gpu = ms => { if (S.on) S.g.push(ms); G(ms); };
  const av = a => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0), pc = (a, k) => (a.length ? [...a].sort((p, q) => p - q)[Math.min(a.length - 1, Math.floor(a.length * k))] : 0), f1 = v => +v.toFixed(1);
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.OPT.wet = +(wet || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet();
  for (let i = 0; i < 300; i++) g.advance(1 / 60);
  PF.start(0, 0);
  if (off) for (const k of off.split(',')) { const L = g.W.land, key = o => [].concat(o.material)[0]?.customProgramCacheKey?.() || '', M = k == 'sc' ? L.sc?.meshes : k == 'grass' ? L.grass : k == 'tsh' ? g.W.group.children.filter(o => o.customDepthMaterial && o.material.isShaderMaterial) : k == 'shad' ? (g.r.shadowMap.autoUpdate = false, []) : g.W.group.children.filter(o => o.isMesh && key(o).startsWith(k)); for (const o of M || []) o.layers.disableAll(); }
  let all = [];
  for (const m of list.split(',')) {
    const P = g.P, s = +m;
    P.wr = null; P.dmg = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45;
    g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + [14, 25, 40, 60, 85, 110, 150][i % 7], [3, -3, 1.5, -2, 4, 2, -1][i % 7]); if (c.v != null) c.v = 44; });
    g.cc.init = 0;
    await w(900);
    S.d = []; S.c = []; S.g = []; S.on = 1; let calls = 0, tris = 0, n = 0;
    const e = performance.now() + sec * 1000;
    while (performance.now() < e) { await w(250); calls += g.r.info.render.calls; tris += g.r.info.render.triangles; n++; }
    S.on = 0; all = all.concat(S.d);
    R[m + ' ' + g.trk.zone(s).id] = `${Math.round(1000 / av(S.d))} кадров, хуже1 ${Math.round(1000 / pc(S.d, 0.99))}, карта ${f1(av(S.g))} мс, процессор ${f1(av(S.c))} мс (95%: ${f1(pc(S.c, 0.95))}), вызовов ${Math.round(calls / n)}, ${f1(tris / n / 1e6)} млн`;
  }
  return { ok: true, всего: Math.round(1000 / av(all)), ...R };
})();
