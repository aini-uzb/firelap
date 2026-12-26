// Обход нескольких карт глазами в одном окне: на каждой листы oko.js днём и ночью и, если просили, карточки shots.js. Листы сразу ложатся в check/oko, обрыв их не теряет
// args: "карта:дневных мест:ночных мест[:c],…|какая по счёту". Запускать с картой первой в списке: имя@12
(async () => {
  const g = __g, [list, at = '0'] = (window.__args || '').split('|'), Q = list.split(',').map(q => q.split(':')), i = +at, out = [], t0 = performance.now(), map = +Q[i][0], me = +(/map=(\d+)/.exec(location.search)?.[1] || 0);
  const run = async (f, a) => { window.__args = a; try { return await (0, eval)(await (await fetch('check/' + f)).text()); } catch (e) { return { ok: false, out: ['ПЛОХО: ' + f + ': ' + (e.stack || e)] }; } };
  const save = async (n, u) => { window.__raw = u.split('base64,')[1]; await snap('file:oko/' + n + '.jpg'); };
  let ok = me === map && g.trk.land?.id != null; out.push(`===== карта ${map} ${g.trk.land?.id} (${ok ? 'верно' : 'ПЛОХО: открыта ' + me})`);
  const r = await run('qa.js', [`oko.js;${Q[i][1]};0;0`, `oko.js;${Q[i][2]};2;0`].filter(q => !/^oko.js;0;/.test(q)).concat(Q[i][3] ? 'shots.js' : []).join(' + ')); ok = ok && r.ok !== false; let k = 0;
  for (const q of r.out || []) { if (!/^\w+ data:image/.test(q)) { out.push(q); continue; } const [n, u] = q.split(' '), card = !/^oko/.test(n); await save(`m${map}_${card ? 'card' + k++ : n}`, u); if (card) out.push(q); }
  const er = g.r.info.programs.filter(p => p.diagnostics && !p.diagnostics.runnable).map(p => p.name); if (er.length) { ok = false; out.push('ПЛОХО: шейдеры ' + er); }
  out.push(`карта ${map}: ${Math.round((performance.now() - t0) / 1000)} с`);
  if (i + 1 >= Q.length) return { ok, out };
  setTimeout(() => (location.href = location.href.replace(/map=\d+/, 'map=' + Q[i + 1][0])), 80); return { ok, out, next: list + '|' + (i + 1) };
})();
