// Несколько сценариев за одну загрузку игры. args: "qa_input.js;focus + qa_input.js;pad + qa_text.js"
(async () => {
  const g = __g, out = [], $ = i => document.getElementById(i), w = t => new Promise(q => setTimeout(q, t)); let ok = true; const ext = {}, L = (window.__args || '').split(' + ');
  for (const s of L) {
    if (g.st != 'menu') { window.__noin = 1; if (!$('tomenu') || $('over').hidden) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(100); $('tomenu')?.click(); await w(300); }
    for (const e of ['sets', 'how', 'ask']) if ($(e)) $(e).hidden = true; if (g.UI2.ph.on) g.UI2.photo(0); g.setCur(null); g.tabTo('home'); window.__auto = 0; delete window.__noin; for (const k in g.key) g.key[k] = 0;
    const [f, ...a] = s.trim().split(';'); window.__args = a.join(';'); out.push(`===== ${s} (${Math.round(performance.now() / 1000)} с)`);
    try { const r = await (0, eval)(await (await fetch('check/' + f)).text()); ok = ok && r.ok !== false; out.push(...(r.out || [])); if (Array.isArray(r.jpg)) out.push(...r.jpg); Object.assign(ext, r.ext, r.jpg && !Array.isArray(r.jpg) && { ['p' + Object.keys(ext).length + '_' + f.replace('.js', '')]: r.jpg }); if (r.res) (ext.res ||= {})[f] = r.res; } catch (e) { ok = false; out.push('ПЛОХО: сценарий сломался: ' + (e.stack || e)); }
  }
  return { ok, out, ext };
})();
