// Комната: у гостя посреди круга компьютер замер на семь секунд. Круг, время заезда и таблица у обоих должны сойтись.
// Запуск: check\net.ps1 -Js qa_netlag.js
(async () => {
  const { g, $, w, say, bad, is, yes, till, vis, end, args } = (await import('./check/qa_lib.js')).qa(), [who, code] = args, H = who == 'host', N = g.NET, P = g.P, F = () => N.F[0];
  window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0; g.tabTo('net'); await w(500);
  const tell = o => N.R?.presence(o), see = async (k, v, s = 60) => { const r = await till(() => F()?.fp?.[k] === v, s); if (!r) bad(`друг не дошёл до шага ${k}=${v}`); return r; };
  if (H) { const R = Math.random; Math.random = () => (+code - 1000 + 0.5) / 9000; const p = N.create(); await w(80); await p; Math.random = R; is('комната', [N.code, N.err], [code, '']); }
  else for (let i = 0; i < 40 && !N.F.length; i++) { await N.join(code); await w(1000); }
  if (!(await till(() => N.F.length, 110))) { bad('друга нет: ' + N.err); return end(); }
  await w(1500); tell({ qa: 1 }); await see('qa', 1); if (H) N.cb.edited(F(), 'laps', 1); await w(1200); N.ready();
  yes('гонка началась', await till(() => g.st == 'race', 40), g.st); if (g.st != 'race') return end();
  const c = F().car; await till(() => P.dist > 60, 30); await w(1000);
  if (!H) { const e = performance.now() + 7000; while (performance.now() < e); say('замер на 7 с, проехал ' + Math.round(P.dist) + ' м'); }
  else { await w(9000); is('замерший друг из гонки не выброшен', [N.F.length, !!c.out], [1, false]); }
  tell({ qa: 2 }); await see('qa', 2, 40);
  await till(() => !P.wr, 8); P.place(g.trk.L - (H ? 260 : 420), H ? 2 : -2); P.vx = Math.sin(P.yaw) * 40; P.vz = Math.cos(P.yaw) * 40; P.lapN = 1;
  yes('финиш', await till(() => g.st == 'finish' && vis('over'), 60), [g.st, P.dist]); await till(() => c.fin != null, 30); await w(1200);
  const best = [...document.querySelectorAll('#over .x-res > div')].map(d => d.textContent).find(t => /лучший круг/.test(t)) || '', m = /круг (\d+):([\d,]+)/.exec(best), lap = m ? +m[1] * 60 + +m[2].replace(',', '.') : null;
  say(`заезд ${P.fin?.toFixed(2)} с, круг ${lap} с, друг ${c.fin?.toFixed(2)} с`);
  yes('круг и заезд идут по одним часам: разница только на разгон до черты', lap != null && P.fin - lap < 5 && P.fin >= lap, [P.fin, lap]);
  tell({ qf: P.fin, qa: 3 }); await see('qa', 3, 40); is('время друга то же, что у него самого', c.fin, F()?.fp?.qf);
  return end();
})();
