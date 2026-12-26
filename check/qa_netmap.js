// Комната на разных картах: хозяин в лесу, гость в городе. Гость сам переезжает в лес и возвращается в ту же комнату. Запуск: check\net.ps1 -Js qa_netmap.js
(async () => {
  const { g, $, w, say, bad, is, yes, run, till, vis, end, args } = (await import('./check/qa_lib.js')).qa(), [who, code] = args, N = g.NET; window.__noin = 1; window.__auto = 0.9;
  if (who == 'host' && !g.OPT.map) { g.OPT.map = 1; localStorage.setItem('pk_opt2', JSON.stringify(g.OPT)); window.__bye = 1; setTimeout(() => location.reload(), 300); return { ...end(), next: 'host;' + code }; }
  if (who == 'guest') { is('гость в городе', !!g.trk.free, true); let go; const p = new Promise(q => (go = q)), o = N.cb.remap; N.cb.remap = (m, c) => { go(1); window.__bye = 1; setTimeout(() => o(m, c), 400); }; g.tabTo('net'); await w(25000); for (let i = 0; i < 40; i++) { N.join(code); if (await Promise.race([p, w(12000)])) return { ...end(), next: 'guest2;' + code }; } bad('комната не нашлась: ' + N.err); return end(); }
  if (who == 'host') { is('хозяин в лесу', !!g.trk.free, false); g.tabTo('net'); const R = Math.random; Math.random = () => (+code - 1000 + 0.5) / 9000; const p = N.create(); await w(80); await p; Math.random = R; is('комната', [N.code, N.err], [code, '']); await till(() => N.F.length, 120); await w(2000); await till(() => !N.F.length || g.NET.F[0]?.fp?.qa == 1, 90); yes('гость вернулся', await till(() => N.F[0]?.fp?.qa == 1, 90)); }
  else { is('гость переехал в лес', [!!g.trk.free, $('menu').dataset.w], [false, 'net']); yes('и сам вернулся в комнату', await till(() => N.code == code && N.F.length, 40), N.err); N.R?.presence({ qa: 1 }); }
  await w(1500); N.ready(); yes('гонка началась', await till(() => g.st == 'race', 40), g.st); await w(5000); const c = N.F[0]?.car; yes('друг едет рядом', await till(() => c?.dist > 5 && c.v > 3, 20), [c?.dist, c?.v]); await snap(`check/shots/qnm_${who.slice(0, 5)}.png`); await w(2500);
  return end();
})();
