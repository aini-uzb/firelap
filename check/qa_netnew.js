// Комната на новой карте: хозяин меняет карту у всех (13), оба перезагружаются и снова вместе, гонка. Запуск: check\net.ps1 -Js qa_netnew.js
(async () => {
  const { g, $, w, say, bad, is, yes, till, vis, end, args } = (await import('./check/qa_lib.js')).qa(), [who, code, m_] = args, N = g.NET, M = +m_ || 13; window.__noin = 1; window.__auto = 0.9;
  const tell = o => N.R?.presence(o), see = async (v, s = 60) => { const r = await till(() => N.F[0]?.fp?.qa === v, s); if (!r) bad('друг не дошёл до шага ' + v + ': ' + N.err); return r; };
  const race = async t => { N.ready(); yes(t + ': гонка началась', await till(() => g.st == 'race', 40), g.st); const c = N.F[0]?.car; yes(t + ': друг едет', await till(() => c?.dist > 5 && c.v > 3, 25), [c?.dist, c?.v]); };
  if (who == 'host') {
    g.tabTo('net'); const R = Math.random; Math.random = () => (+code - 1000 + 0.5) / 9000; const p = N.create(); await w(80); await p; Math.random = R; is('комната', [N.code, N.err], [code, '']);
    if (!(await till(() => N.F.length, 110))) { bad('друга нет'); return end(); }
    await see(1); await w(500); window.__bye = 1; g.nsetTo ? g.nsetTo('map', M) : g.UX.nsetTo('map', M); return { ...end(), next: 'host2;' + code + ';' + M };
  }
  if (who == 'guest') {
    let go; const q = new Promise(k => (go = k)), o = N.cb.remap; N.cb.remap = (m, c) => { go(m); window.__bye = 1; setTimeout(() => o(m, c), 300); };
    g.tabTo('net'); await w(500); for (let i = 0; i < 40 && !N.F.length; i++) { await N.join(code); await w(1000); }
    if (!N.F.length) { bad('друга нет: ' + N.err); return end(); }
    tell({ qa: 1 }); is('гостя зовут на карту', await Promise.race([q, w(60000)]), M); return { ...end(), next: 'guest2;' + code + ';' + M };
  }
  is('карта новая', g.OPT.map, M); yes('снова в комнате вдвоём', await till(() => N.code == code && N.F.length && !N.job, 100), [N.code, N.err]);
  tell({ qa: 2 }); await see(2, 90); await w(500); await race('новая карта'); await w(3500); await snap(`check/shots/qnn_${who}.png`);
  return end();
})();
