// Любая проверка в лёгком режиме («Низкая»): args "скрипт.js;его аргументы". Сначала ставит качество и перезапускает игру, потом выполняет скрипт
(async () => {
  const a = window.__args || '', [f, ...r] = a.split(';'), G = await import('./gfx.js');
  if (!G.LOW) { __g.OPT.q = 0; __g.UX.save(); setTimeout(() => location.reload(), 80); return { ok: true, next: a }; }
  window.__args = r.join(';'); return await (0, eval)(await (await fetch('./check/' + f)).text());
})();
