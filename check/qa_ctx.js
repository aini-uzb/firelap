// Видеокарта перезапустилась посреди заезда (как после сна компьютера): игра сама открывается заново, прогресс на месте. args не нужны
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, vis, end, args } = (await import('./check/qa_lib.js')).qa(), step = +args[0] || 0; window.__noin = 1; window.__auto = 0.9;
  const L = () => { g.draw(); const gl = g.r.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, b = new Uint8Array(4 * 64 * 64); let s = 0; for (const [x, y] of [[0.3, 0.3], [0.6, 0.35], [0.5, 0.6]]) { gl.readPixels(W * x | 0, H * y | 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, b); for (let i = 0; i < b.length; i += 4) s += b[i] + b[i + 1] + b[i + 2]; } return Math.round(s / (3 * 64 * 64 * 3)); };
  const race = () => { g.OPT.mode = 0; g.setCur(null); g.start(); run(14, () => g.st == 'race'); run(6); };
  if (step == 0) {
    race(); g.CASH = 4000; g.UX.spend(1); const a = L(); say('яркость до: ' + a); window.__noctx = 1; const X = g.r.getContext().getExtension('WEBGL_lose_context'); X.loseContext(); await w(800); X.restoreContext(); await w(2500); g.advance(1 / 60); say('без перезапуска яркость после: ' + L()); await snap('check/shots/qx_dead.png');
    window.__noctx = 0; const r = end(); setTimeout(() => { window.__bye = 1; X.loseContext(); }, 300); return { ...r, next: '1' };
  }
  is('игра открылась заново сама', [g.st, vis('menu')], ['menu', true]); is('деньги на месте', g.CASH >= 3999, true); race(); yes('картинка есть, едем', L() > 8 && g.P.dist > 20, [L(), g.P.dist]); await snap('check/shots/qx_ok.png'); return end();
})();
