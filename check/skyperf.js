// Цена неба по частям на видеокарте, мс: кусочек облаков за кадр, быстрый пересчёт при смене времени суток, само небо на весь экран, лучи света. Плюс сколько длится подготовка на загрузке
// args: "времена суток". Через fps.ps1 -Js skyperf.js
(async () => {
  const g = __g, tods = window.__args || '01', gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), out = [], SK = g.SK, wait = t => new Promise(q => setTimeout(q, t));
  window.__noin = 1; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await wait(150);
  const time = async (n, f) => {
    const A = [];
    for (let i = 0; i < n; i += 10) {
      const Q = []; for (let k = 0; k < 10; k++) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); f(i + k); gl.endQuery(ext.TIME_ELAPSED_EXT); Q.push(q); } gl.flush();
      for (const e = performance.now() + 3000; performance.now() < e && !gl.getQueryParameter(Q[9], gl.QUERY_RESULT_AVAILABLE); ) await wait(3);
      for (const q of Q) { A.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); }
    }
    const s = A.reduce((a, b) => a + b, 0) / A.length; A.sort((a, b) => a - b); return `в среднем ${s.toFixed(3)}, худший ${A[A.length - 1].toFixed(3)} мс`;
  };
  const px = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (const t of tods) {
    g.OPT.tod = +t; const a = performance.now(); SK.n = -1; g.todSet(); g.r.setRenderTarget(null); done(); out.push(`время ${t}: смена неба ${(performance.now() - a).toFixed(0)} мс`);
    out.push('  быстрый пересчёт за кадр: ' + (await time(40, () => SK.tick()))); SK.flush();
    out.push('  кусочек облаков за кадр: ' + (await time(600, () => SK.tick())));
  }
  { const n = SK.u.n3; const a = performance.now(); SK.mn = Object.assign(SK.mn.clone(), {}); SK.noise(); g.r.setRenderTarget(null); done(); out.push(`шум и высокие облака на загрузке: ${(performance.now() - a).toFixed(0)} мс`); }
  window.requestAnimationFrame = raf;
  return { ok: true, out, размер: SK.w + 'x' + SK.h };
})();
