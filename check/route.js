// Вся трасса листами: через каждые step метров кадр вперёд и назад с высоты глаз. Смотреть глазами: щели, парящее, деревья в стенах, перевёрнутые картинки.
// args: "приставка;время суток;от, м;до, м;шаг;погода;высота". Кадры check/shots/приставка_метр_f|b.jpg, листы собирает python -P tools/route_sheet.py приставка
(async () => {
  const g = __g, [p, tod, a, b, st, wet, hh] = (window.__args || 'rt;0;0;18000;250').split(';'), out = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 120)); g.PF.start(0, 0);
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width; S.height = cv.height; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.OPT.wet = +(wet || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
  const T = g.trk, L = T.L, W = i => ((i % T.N) + T.N) % T.N, pt = (s, d, h) => { const i = W(Math.round(s / T.ds)); return [T.x[i] + T.tz[i] * d, T.y[i] + h, T.z[i] - T.tx[i] * d]; };
  for (let s = +a; s < Math.min(+b, L - 20); s += +st) for (const q of [1, -1]) {
    g.P.wr = null; g.P.place((s + q * 6 + L) % L, 0); g.P.vx = g.P.vz = 0; g.riv.forEach((c, i) => { c.wr = null; c.place((s + 900 + i * 40) % L, 0); c.v = 0; c.arm = []; c.fcd = 99; });
    g.cc.init = 0; for (let i = 0; i < 12; i++) g.advance(1 / 60); g.pv.root.visible = false;
    const c = g.cam; for (let i = 0; i < 14; i++) { c.up.set(0, 1, 0); c.position.set(...pt(s, 1.5 * q, +(hh || 1.7))); c.lookAt(...pt(s + q * 40, 0, 4.5)); c.fov = 68; c.updateProjectionMatrix(); c.updateMatrixWorld(true); g.post.first = true; g.draw(); if (i % 7 == 6) await new Promise(q => setTimeout(q, 0)); }
    g.draw(); /* холст копируем сразу после отрисовки: после паузы он уже пустой */ x.drawImage(cv, 0, 0); await snap(`check/shots/${p}_${String(Math.round(s)).padStart(5, '0')}_${q > 0 ? 'f' : 'b'}.jpg`);
  }
  S.remove(); window.requestAnimationFrame = raf; return { ok: true, out: ['длина ' + Math.round(L), ...out] };
})();
