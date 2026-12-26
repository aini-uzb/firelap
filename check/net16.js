// Комната двумя окнами (net.ps1 -Js net16.js): настройки меняет каждый, все разделы открываются, поток машин у обоих один и тот же, сбитая отлетает у обоих
(async () => {
  const { g, $, w, say, bad, is, yes, till, vis, cut, still, end, args } = (await import('./check/qa_lib.js')).qa();
  const [who, code] = args, H = who == 'host', N = g.NET, P = g.P; window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0;
  const tell = o => N.R?.presence(o), F = () => N.F[0], see = async (v, s = 60) => { const r = await till(() => (F()?.fp?.qa | 0) >= v, s); if (!r) bad('друг не дошёл до шага ' + v); return r; }, sync = async v => { tell({ qa: v }); await see(v); };
  const row = n => [...document.querySelectorAll('.x-rules .x-row')].find(d => d.firstChild.textContent == n), press = (n, t) => [...row(n).querySelectorAll('button')].find(b => b.textContent == t).click(), val = n => { const r = row(n); return r.querySelector('[aria-pressed=true]')?.textContent ?? r.querySelector('.step b')?.textContent; };
  g.UX.setName(H ? 'Хозяин' : 'Гость'); g.tabTo('net'); await w(500);
  if (H) { const R = Math.random; Math.random = () => (+code - 1000 + 0.5) / 9000; const p = N.create(); await w(80); await p; Math.random = R; is('комната создана', N.code, code); for (const [k, v] of Object.entries({ laps: 1, tod: 1, wet: 0, tr: 3, obs: 1, arm: 1 })) g.UX.nsetTo(k, v); await w(300); tell({ rm: 1 }); }
  else { for (let i = 0; i < 90 && !N.R; i++) { await N.join(code); if (!N.R) await w(1000); } is('вошёл', N.code, code); }
  if (!(await till(() => N.F.length, 110))) { bad('друг не пришёл: ' + N.err); return end(); }
  await w(1500); cut('комната', $('menu')); await snap(`check/shots/n16_room_${who}.png`); yes('строки', ['Карта', 'Машины города', 'Заграждения', 'Оружие', 'Круги'].every(row), [...document.querySelectorAll('.x-rules .x-row')].map(d => d.firstChild.textContent)); is('машины города', val('Машины города'), 'Много');
  await sync(1);
  if (!H) { press('Машины города', 'Средне'); await w(60); is('у гостя видно сразу', val('Машины города'), 'Средне'); press('Заграждения', 'Нет'); press('Время', 'День'); await w(1500); is('хозяин поставил', [F().fp.set.tr, F().fp.set.obs, F().fp.set.tod, F().fp.set.by], [2, 0, 0, 'Гость']); }
  else { yes('просьба гостя дошла', await till(() => g.nset?.().tr == 2 || g.UX.nset().tr == 2, 10), g.UX.nset()); await w(1200); is('настройки у хозяина', [g.UX.nset().tr, g.UX.nset().obs, g.UX.nset().tod], [2, 0, 0]); is('на экране', [val('Машины города'), val('Заграждения'), val('Время')], ['Средне', 'Нет', 'День']); }
  await sync(2); if (H) { press('Машины города', 'Много'); press('Заграждения', 'Есть'); await w(300); } await sync(3); is('хозяин вернул', val('Машины города'), 'Много');
  // все разделы открываются и закрываются, комната жива
  for (const t of ['way', 'car', 'shop', 'arms', 'home', 'map', 'task', 'rec']) { g.tabTo(t); await w(500); await still(); const p = document.querySelector(`.x-page[data-p="${t}"]`); yes('раздел ' + t, p && vis(p) && p.classList.contains('on') && p.textContent.length > 10, p?.className); cut('раздел ' + t, $('menu')); await snap(`check/shots/n16_${t}_${who}.png`); }
  g.UI2.openSets(); await w(300); yes('настройки открываются', vis('sets')); g.UI2.closeSets(); g.TUT.open(); await w(300); yes('как играть', vis('how')); g.TUT.close(); g.tabTo('net'); await w(500); is('комната жива', [N.code, N.F.length], [code, 1]);
  await sync(4); N.ready(1); await w(700); g.tabTo('arms'); await w(400); await snap(`check/shots/n16_ready_${who}.png`); if (H) await w(300); if (!(await till(() => g.st == 'race', 40))) { bad('гонка не началась'); return end(); }
  const PL = g.PL; yes('поток включён', !!PL.flow && PL.cars.length > 3, PL.cars.length);
  // снимок потока в одну и ту же секунду общих часов
  const shotAt = async t => { while (N.since() < t) await w(4); const s = PL.flow.now(), o = {}; for (let i = 0; i < 40; i++) for (const q of PL.flow.ways) { const r = PL.flowAt(q, i, t, []); o[i + '_' + q] = [+r[0].toFixed(2), +r[1].toFixed(2)]; } return [o, s]; };
  const [o] = await shotAt(9); tell({ tf: o }); await till(() => F()?.fp?.tf, 10); const u = F().fp.tf; let mx = 0; for (const k in o) mx = Math.max(mx, Math.abs(o[k][0] - u[k][0]), Math.abs(o[k][1] - u[k][1])); yes('поток у обоих в одних местах', mx < 0.05, mx); say('часы расходятся на ' + Math.round(N.skew(F())) + ' мс (это задержка сети вместе с разницей часов)');
  g.draw(); await snap(`check/shots/n16_race_${who}.png`);
  // хозяин сбивает машину, у гостя она тоже отлетает
  P.dmg = 0; const c = F().car; await sync(5);
  if (H) { let id = null; for (let k = 0; k < 40 && id == null; k++) { const q = PL.cars.find(q => q.ni != null && !q.wr && Math.hypot(q.x - P.x, q.z - P.z) < 120); if (q) { id = q.ni; PL.fling(q, 1, 0, 0.8, 1); } else await w(100); } yes('нашёл машину', id != null); await till(() => PL.flow.gone.has(id), 6); tell({ kc: id }); say('моя очередь: ' + JSON.stringify(N.cq)); yes('пометил сбитой', PL.flow.gone.has(id)); }
  else { await till(() => F()?.fp?.kc != null, 20); { const i = F().fp.kc; await till(() => PL.flow.gone.has(i), 6); } const id = F().fp.kc, q = PL.cars.find(q => q.ni == id); if (!PL.flow.gone.has(id)) say('у друга в очереди: ' + JSON.stringify(F().fp.cv) + ', принято до ' + F().cs + ', гонка ' + N.on + ', сбитые ' + JSON.stringify([...PL.flow.gone])); yes('у гостя тоже сбита', PL.flow.gone.has(id), id); say(q ? 'и лежит в ' + Math.round(Math.hypot(q.x - P.x, q.z - P.z)) + ' м от меня, сбита: ' + !!q.wr : 'сама машина от меня далеко'); }
  // десять секунд езды: поток не дёргается и не ставит машину на машину
  let jump = 0, over = 0, t0 = N.since(); const was = new Map(); for (let k = 0; k < 100; k++) { await w(100); const t1 = N.since(), gone = t1 - t0; t0 = t1; const A = PL.cars.filter(q => q.ni != null && !q.wr); for (const q of A) { const p = was.get(q); if (p && Math.hypot(q.x - p[0], q.z - p[1]) > 4 + 45 * gone) jump++; was.set(q, [q.x, q.z]); } for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) if (Math.hypot(A[i].x - A[j].x, A[i].z - A[j].z) < 3) over++; }
  is('рывков в потоке', jump, 0); is('машин друг в друге', over, 0); say(`машин рядом ${PL.cars.length}, я ${Math.round(P.dist)} м, друг ${Math.round(c.dist)} м`); g.draw(); await snap(`check/shots/n16_race2_${who}.png`);
  await sync(6); await w(500); return end();
})();
