// Цена сломанного. Процессор: сколько мс кадра уходит в физику предметов (касания, соперники, движение тел, расстановка, звук и щепки). Видеокарта: в одной и той же сцене упавшее по очереди видно и спрятано.
// args: "времена суток;секунд;что (0 густой бой, 1 обвал: вокруг машины всё время валится до сорока вещей)". Запускать через check\fps.ps1 -Js physperf.js
(async () => {
  const g = __g, [tods, sec, hard] = (window.__args || '03;10;0').split(';'), gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), wait = t => new Promise(q => setTimeout(q, t)), out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0;
  const raf = window.requestAnimationFrame, rnd = Math.random; window.requestAnimationFrame = () => 0; await wait(200); g.PF.start(0, 0); g.post.size(1920, 1080, 4);
  const pc = (a, k) => { a = [...a].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * k))] : 0; }, av = a => a.reduce((p, q) => p + q, 0) / (a.length || 1), SO = g.SO, L = g.trk.L;
  // секундомер на каждую часть
  const M = {}, tick = (o, k, n) => { const f = o[k]; M[n] ??= 0; o[k] = function (...a) { const t = performance.now(), r = f.apply(this, a); M[n] += performance.now() - t; return r; }; };
  tick(SO, 'update', 'движение'); tick(SO, 'rivals', 'соперники'); tick(SO, 'junk', 'соперники'); tick(SO, 'draw', 'расстановка'); tick(SO, 'blast', 'взрывы'); { const f = g.trk.box; M.касания = 0; g.trk.box = c => { const t = performance.now(); f(c); M.касания += performance.now() - t; }; } if (g.CSH) tick(g.CSH, 'on', 'искры и звук');
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 540; i++) g.advance(1 / 60);
    let sd = 5, shots = 0, Q = [], G = [[], []], C = [], B = [], D = []; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646; const S = {};
    for (let i = 0; i < (+sec || 10) * 60; i++) {
      const P = g.P; for (const k in M) M[k] = 0;
      if (i % 240 == 0) { const s = L * (0.06 + ((i / 240) % 5) * 0.19); P.wr = null; P.place(s, 0); P.vx = Math.sin(P.yaw) * 42; P.vz = Math.cos(P.yaw) * 42; g.riv.forEach((c, j) => { c.wr = null; c.dmg = 0; c.place(s + 10 + j * 9, ((j % 3) - 1) * 3.4); c.v = 42; }); g.cc.init = 0; g.post.first = true; }
      P.dmg = 0.2;
      if (+hard) { if (i % 14 == 3) for (const e of [1, -1]) { const x = P.x + Math.sin(P.yaw) * 16 + Math.cos(P.yaw) * e * 13, z = P.z + Math.cos(P.yaw) * 16 - Math.sin(P.yaw) * e * 13; SO.blast(x, SO.gnd(x, z), z, 13, 0.9, null); } }
      else { if (i % 18 == 5) { const L_ = [P, ...g.riv].filter(c => !c.wr && !c.out && !c.hid), c = L_[shots % L_.length], k = [1, 11, 7, 12, 2, 0, 6, 13, 8, 4, 14, 5, 10, 9][shots++ % 14]; if (c) { c.arm = [k]; g.AR.fire(c, shots & 1 && c === P ? 0 : k == 4 ? 0 : shots % 3 == 0 ? 1 : 0); } } if (i % 90 == 60) { const c = g.riv[(i / 90 | 0) % g.riv.length]; if (!c.wr) g.wreckCar(c, 5, [3, 2, 1], 1, [1, 12, 2, 8][(i / 90 | 0) % 4]); } }
      g.advance(1 / 60); const u = (i & 3) % 3 ? 1 : 0, vis = SO.B.root; vis.visible = !u; const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); g.draw(); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); vis.visible = true;
      let s = 0; for (const k in M) (s += M[k]), (S[k] ||= []).push(M[k]); C.push(s); B.push(SO.B.n); D.push([...SO.B.sp.M.values()].filter(p => p.m.visible).length); Q.push([q, u, i > 30]);
      if (Q.length == 12) { for (const e = performance.now() + 1500; performance.now() < e && !gl.getQueryParameter(Q[11][0], gl.QUERY_RESULT_AVAILABLE); ) await wait(3); const bad = gl.getParameter(ext.GPU_DISJOINT_EXT); for (const [q, u, k] of Q) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!bad && k && v > 0.05) G[u].push(v); } Q = []; }
    }
    Math.random = rnd; const f = v => v.toFixed(2);
    out.push(`время ${t}, ${+hard ? 'обвал' : 'бой'}: процессор ${f(av(C))} мс в среднем, худшие 5% ${f(pc(C, 0.95))}, самый долгий ${f(Math.max(...C))} (${Object.entries(S).map(([k, a]) => k + ' ' + f(av(a))).join(', ')}); видеокарта середина ${f(pc(G[0], 0.5))} против ${f(pc(G[1], 0.5))} без упавшего (${f(pc(G[0], 0.5) - pc(G[1], 0.5))}), четверть ${f(pc(G[0], 0.25) - pc(G[1], 0.25))}; тел в среднем ${av(B).toFixed(0)}, больше всего ${Math.max(...B)}, вызовов на них ${av(D).toFixed(1)}`);
  }
  window.requestAnimationFrame = raf; g.OPT.kc = 1; return { ok: true, out };
})();
