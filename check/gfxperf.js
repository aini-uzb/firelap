// Время видеокарты на кадр в одинаковых местах трассы, 1920x1080. args: "времена суток;путь к прежней обработке кадра".
// Если путь дан (модуль с классом Post внутри game/), старая и новая обработка чередуются в одном запуске, иначе меряется кадр как есть.
(async () => {
  const g = __g, [tods, old] = (window.__args || '03;').split(';'), gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext) return { ok: false, out: ['видеокарта не сообщает своё время'] };
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  window.__noin = 1; window.__auto = 0.9;
  const rnd = Math.random, wait = t => new Promise(q => setTimeout(q, t)), mc = new MessageChannel(); let sd = 1, go = null;
  mc.port1.onmessage = () => go?.();
  const next = () => new Promise(q => { go = q; mc.port2.postMessage(0); }); // без задержки в 4 мс
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  await wait(150);
  const post = g.post, New = post.constructor.prototype.render; let O = null, use = 0;
  const size = p => p.size(1920, 1080, 4);
  g.PF.start(0, 0); size(post);
  if (old) {
    O = new (await import(old)).Post(g.r); size(O);
    const own = /^(t|b|dep|aoT|srT|shT|spx|apx|pVP|iVP|sp|asp|nf)$/;
    post.render = function (s, c) {
      if (!use) return New.call(post, s, c);
      const a = post.fin.uniforms, b = O.fin.uniforms;
      for (const k in b) if (!own.test(k) && a[k]) b[k].value = a[k].value;
      O.render(s, c);
    };
  }
  const L = g.trk.L, res = [], cpu = [], gpu = async (n) => {
    const A = [[], []];
    // первые 48 кадров не считаем: после паузы видеокарта работает на низкой частоте
    // результат таймера браузер отдаёт с задержкой, поэтому кадры идут пачками
    for (let i = 0; i < n; i += 12) {
      const Q = [];
      for (let k = 0; k < 12; k++) {
        use = O ? ((i + k) & 3) % 3 ? 1 : 0 : 0; // порядок 0 1 1 0
        const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); g.draw(); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); Q.push([q, use]);
      }
      for (const e = performance.now() + 1500; performance.now() < e && !gl.getQueryParameter(Q[11][0], gl.QUERY_RESULT_AVAILABLE); ) await wait(4);
      const bad = gl.getParameter(ext.GPU_DISJOINT_EXT);
      Q.forEach(([q, u], k) => { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!bad && v > 0.05 && i > 47) A[u].push(v); });
    }
    use = 0;
    return A.map(a => a.sort((x, y) => x - y)).map(a => a.length ? +a[(a.length * 0.25) | 0].toFixed(2) : null);
  };
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.pickCar(0); g.start(); g.setCur(null); g.todSet();
    for (let i = 0; i < 300; i++) g.advance(1 / 60);
    for (const [u, fx] of [[0.06, 0], [0.36, 0], [0.62, 1], [0.84, 0]]) {
      sd = 7 + u * 100 | 0; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
      const P = g.P, s = L * u; P.wr = null; P.dmg = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.arm = [];
      g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + 12 + i * 13, (i % 3 - 1) * 3); c.v = 45; c.arm = []; c.fcd = 99; });
      g.cc.init = 0; post.first = true;
      const J = [];
      for (let i = 0; i < 70; i++) {
        if (fx && i == 58) { const c = g.riv[0]; g.boom(c.x, g.trk.gy ? g.trk.gy(c.x, c.z) : c.f.y || 0, c.z, 20, 20); }
        const a = performance.now(); g.advance(1 / 60); g.draw(); J.push(performance.now() - a);
        if (i % 10 == 9) await next();
      }
      J.sort((x, y) => x - y); cpu.push(J[35]);
      Math.random = rnd;
      const [n, o] = await gpu(O ? 144 : 120);
      res.push({ t, u, n, o });
    }
  }
  window.requestAnimationFrame = raf; delete post.render;
  const sum = k => res.reduce((a, r) => a + r[k], 0);
  return { ok: true, out: [...res.map(r => `время ${r.t}, место ${r.u}: ${r.o ? `было ${r.o}, стало ${r.n} мс` : r.n + ' мс'}`), O ? `стало/было: ${(sum('n') / sum('o')).toFixed(3)}` : `сумма ${sum('n').toFixed(2)} мс`, `код кадра (процессор): ${(cpu.reduce((a, b) => a + b) / cpu.length).toFixed(2)} мс`] };
})();
