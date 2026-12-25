// Цена начинки машин (bay.js) в одной и той же гонке: по очереди целая машина, сорванные крышки и машина вверх дном у всех вокруг. args: "время суток;секунд на отрезок;повторов;машина". Запускать через check\fps.ps1 -Js bayperf.js
(async () => {
  const g = __g, [tod, sec, rep, car] = (window.__args || '0;1.2;4;3').split(';'), w = t => new Promise(q => setTimeout(q, t)), PF = g.PF, out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.95;
  const G = PF.gpu.bind(PF); let D = null; PF.frame = (raw, cpu) => D && (D.d.push(raw * 1000), D.c.push(cpu)); PF.gpu = ms => { D && D.g.push(ms); G(ms); };
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.pickCar(g.CARS.map((c, i) => (c.off ? -1 : i)).filter(i => i >= 0)[+(car || 3)]); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60); PF.start(0, 0); await w(1500);
  const V = () => g.views().filter(v => v?.guts), S = {
    целые: [() => {}, () => {}],
    'своя без крышек': [() => { for (const k of 'ht') { const e = g.pv.pn[k]; if (e) { e.st = 2; e.g.visible = false; } } }, () => { for (const k of 'ht') { const e = g.pv.pn[k]; if (e) { e.st = 0; e.g.visible = true; } } }],
    'все без крышек': [() => { for (const v of V()) for (const k of 'ht') { const e = v.pn[k]; if (e) { e.st = 2; e.g.visible = false; } } }, () => { for (const v of V()) for (const k of 'ht') { const e = v.pn[k]; if (e) { e.st = 0; e.g.visible = true; } } }],
  }, A = {}, K = Object.keys(S);
  for (let r = 0; r < +rep; r++) for (const k of r % 2 ? [...K].reverse() : K) { const a = (A[k] ||= { d: [], c: [], g: [] }); S[k][0](); await w(250); D = a; await w(+sec * 1000); D = null; S[k][1](); }
  const av = v => (v.length ? v.reduce((p, q) => p + q, 0) / v.length : 0), p99 = v => [...v].sort((p, q) => p - q)[Math.floor(v.length * 0.99)] || 0;
  for (const k of K) out.push(`${k}: шаг ${av(A[k].d).toFixed(2)} мс, худший 1% ${p99(A[k].d).toFixed(1)} мс, код ${av(A[k].c).toFixed(2)} мс, карта ${av(A[k].g).toFixed(2)} мс`);
  // миг отрыва: сам кадр с первым показом начинки
  const T = []; for (let i = 0; i < 6; i++) { const c = g.riv[i % g.riv.length], v = g.views()[c.vi + 1]; v.repair(); await w(120); const t = performance.now(); if (v.pn.h) g.tearP(v, c, 'h'); g.tearP(v, c, 't'); const a = performance.now(); g.advance(1 / 60); const b = performance.now(); g.draw(); T.push(`${(a - t).toFixed(1)}/${(b - a).toFixed(1)}/${(performance.now() - b).toFixed(1)}`); }
  out.push('отрыв крышек у соперников, мс (отрыв/шаг/кадр): ' + T.join(' '));
  return { ok: true, out };
})();
