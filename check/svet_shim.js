// Где картинка дрожит на ходу: камера ползёт вперёд по 3 см за кадр: само движение почти ничего не меняет, поэтому видно только рябь и мерцание. Для каждой точки считается вторая разница трёх соседних кадров.
// Ровное движение её почти не даёт, рябь и мерцание дают. Снимок: слева кадр, справа карта дрожи; в отчёте средняя дрожь кадра и худшие клетки.
// args: "приставка;кадры через запятую (имя!время!погода!место);качество 0..3;шаг в метрах"
(async () => {
  const g = __g, [p, list, qu, st = 0.03] = (window.__args || 'sh').split(';'), out = [], cv = document.getElementById('gl');
  if (qu && g.OPT.q != +qu) { localStorage.setItem('pk_opt2', JSON.stringify({ ...JSON.parse(localStorage.getItem('pk_opt2') || '{}'), q: +qu })); setTimeout(() => location.reload(), 80); return { next: window.__args }; }
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 120));
  g.PF.start(0, 0); g.PF.step = () => {}; if (g.HU?.gl) g.HU.gl.draw = () => {};
  const S = document.createElement('canvas'), x = S.getContext('2d', { willReadFrequently: true }), w = (S.width = cv.width), h = (S.height = cv.height);
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const T = g.trk, G = T.gr, city = !!T.free, L = T.L, W = i => ((i % T.N) + T.N) % T.N;
  const pos = q => { if (!isNaN(q)) return +q; const [k, u] = q.split(':'); let a = G.zs0(k), b = G.zs1(k); if (b < a) b += L; return (a + (b - a) * +u) % L; };
  const at = s => { const f = s / T.ds, i = Math.floor(f), t = f - i, a = W(i), b = W(i + 1), m = k => T[k][a] + (T[k][b] - T[k][a]) * t; return [m('x'), m('y'), m('z')]; };
  const cam = s => { const a = at(s), b = at(s + 30); g.cam.up.set(0, 1, 0); g.cam.position.set(a[0], a[1] + 2.1, a[2]); g.cam.lookAt(b[0], b[1] + 1.2, b[2]); g.cam.fov = 62; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true); if (!city) { const m = g.cam.matrixWorld.elements; g.W.update(g.cam.position, -m[8], -m[10]); } };
  let was = '';
  for (const q of (list || (city ? 'A!0!0!down:.4,B!0!0!hwy:.4,C!0!0!old:.3,D!2!1!neon:.3,E!3!0!sea:.4' : 'A!0!0!900,B!0!0!3400,C!2!0!900')).split(',')) {
    const [n, tod, wet, a] = q.split('!'), s0 = pos(a);
    if (tod + wet != was) { was = tod + wet; g.setCur(null); g.OPT.mode = 0; g.OPT.tod = +tod; g.OPT.wet = +wet; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.(); for (let i = 0; i < 60; i++) g.advance(1 / 60); }
    g.P.place(s0 - 60, 0); g.riv.forEach((c, i) => c.place(s0 + 1500 + i * 40, 0)); g.pv.root.visible = false;
    g.post.first = true; for (let i = 0; i < 40; i++) { cam(s0 - (40 - i) * 0.05); g.draw(); if (i % 8 == 7) await new Promise(q => setTimeout(q, 0)); }
    const N = 14, sum = new Float32Array(w * h); let A = null, B = null;
    for (let i = 0; i < N; i++) {
      cam(s0 + i * +st); g.draw(); x.drawImage(cv, 0, 0); const D = x.getImageData(0, 0, w, h).data, C = new Float32Array(w * h);
      for (let k = 0, j = 0; k < C.length; k++, j += 4) C[k] = D[j] * 0.3 + D[j + 1] * 0.59 + D[j + 2] * 0.11;
      if (A) for (let k = 0; k < C.length; k++) { const v = Math.abs(A[k] - 2 * B[k] + C[k]); if (v > 5) sum[k] += v; }
      A = B; B = C; await new Promise(q => setTimeout(q, 0));
    }
    // клетки 40 на 40: где дрожит сильнее всего
    const cx = Math.floor(w / 40), cy = Math.floor(h / 40), R = []; let all = 0;
    for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) { let v = 0; for (let b = 0; b < 40; b++) for (let c = 0; c < 40; c++) v += sum[(j * 40 + b) * w + i * 40 + c]; v /= 1600 * (N - 2); all += v; R.push([v, i * 40 + 20, j * 40 + 20]); }
    R.sort((a, b) => b[0] - a[0]);
    out.push(`${n} ${a}: дрожь ${(all / R.length).toFixed(2)}, худшие клетки ${R.slice(0, 6).map(r => `${r[1]},${r[2]}: ${r[0].toFixed(0)}`).join('; ')}`);
    await snap(`check/shots/${p}_${n}.jpg`);
    const M = x.createImageData(w, h); for (let k = 0, j = 0; k < sum.length; k++, j += 4) { const v = Math.min(255, sum[k] / (N - 2) * 8); M.data[j] = v; M.data[j + 1] = v > 128 ? (v - 128) * 2 : 0; M.data[j + 2] = 0; M.data[j + 3] = 255; }
    x.putImageData(M, 0, 0); await snap(`check/shots/${p}_${n}_map.jpg`);
  }
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: true, out };
})();
