// Цена погоды в одной и той же гонке: отрезки сухо и ливень идут вперемежку, поэтому чужая нагрузка портит оба одинаково.
// args: "время суток;секунд на отрезок;повторов;погоды через +, напр. 0+2;что выключить в дождь через + (streaks splash spray lens wave ssr beads drips)". Запускать через check\fps.ps1 -Js rainperf.js
(async () => {
  const g = __g, [tods, sec, rep, wets, no] = (window.__args || '3;3;3;0+2').split(';'), w = t => new Promise(q => setTimeout(q, t)), PF = g.PF, out = [], R = g.RN;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.95;
  let D = null, G = null; const pg = PF.gpu.bind(PF); PF.frame = (raw, cpu) => D && D.push([raw * 1000, cpu]); PF.gpu = v => { G && G.push(v); pg(v); };
  for (const k of (no || '').split('+')) {
    const hide = m => Object.defineProperty(m, 'visible', { get: () => false, set() {} });
    if (k == 'streaks') hide(R.ms); if (k == 'splash') hide(R.mc); if (k == 'spray') hide(R.mp); if (k == 'beads') hide(R.mb); if (k == 'drips') hide(R.md);
    if (k == 'lens') R.over = () => {}; if (k == 'wave') R.stepWater = () => {}; if (k == 'ssr') Object.defineProperty(g.post.fin.uniforms.srK, 'value', { get: () => 0, set() {} });
  }
  const W = wets.split('+').map(Number), av = a => a.reduce((p, q) => p + q, 0) / (a.length || 1), pc = (a, k) => [...a].sort((p, q) => p - q)[Math.min(a.length - 1, Math.floor(a.length * k))];
  const p0 = g.r.info.programs.length, seen = new Set(g.r.info.programs); // новые шейдеры посреди гонки это рывок: их быть не должно
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 5; g.OPT.tod = +t; g.OPT.wet = W[0]; g.pickCar(0); g.start(); g.setCur(null); g.todSet();
    for (let i = 0; i < 300; i++) g.advance(1 / 60);
    PF.start(0, 0); await w(1500);
    const A = W.map(() => [[], []]); let n = 0;
    const fire = setInterval(() => { g.P.arm = [[0, 6, 11, 2, 1, 7, 12][n++ % 7]]; g.AR.fire(g.P, 0); }, 900);
    for (let i = 0; i < +rep * 2; i++) for (let q = 0; q < W.length; q++) {
      const k = i & 1 ? W.length - 1 - q : q;
      g.OPT.wet = W[k]; R.set(W[k]); g.todSet(); if (W[k]) { const s = g.SF, P = g.P; g.GS.burst(P.x + P.vx * 0.4, g.RN.gnd(P.x, P.z) + 1, P.z + P.vz * 0.4, P.vx, P.vz, g.RN.gnd(P.x, P.z)); } await w(2300);
      D = []; G = []; await w(+sec * 1000); A[k][0].push(...D); A[k][1].push(...G); D = G = null;
    }
    clearInterval(fire);
    A.forEach(([d, p], i) => { const x = d.map(e => e[0]); out.push(`время ${t} погода ${W[i]}: ${Math.round(1000 / av(x))} к/с, худший 1% ${Math.round(1000 / pc(x, 0.99))}, карта ${av(p).toFixed(2)} мс (95%: ${pc(p, 0.95)?.toFixed(1)}), код ${av(d.map(e => e[1])).toFixed(2)} мс, дольше 25 мс ${x.filter(e => e > 25).length} из ${x.length}`); });
  }
  { const L = g.r.info.programs.filter(p => !seen.has(p)); out.push('шейдеров было ' + p0 + ', собрано на ходу ' + L.length + (L.length ? ': ' + L.map(p => p.name + ' ' + p.cacheKey.slice(0, 60)).join(' | ') : '')); }
  return { ok: true, out };
})();
