// Снимки всех окон меню. args: приставка имени;список окон (без него все)
(async () => {
  const g = __g, [p, l] = (window.__args || 'menu').split(';'), L = (l || 'home,way,mode,net,car,shop,task,sets,how').split(','), w = t => new Promise(q => setTimeout(q, t));
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  g.CASH = 12500; g.upUI(); g.tabTo('home'); await w(2500);
  for (const t of L.filter(t => !/sets|how/.test(t))) { g.tabTo(t); await w(1900); await snap(`check/shots/${p}_${t}.png`); }
  g.tabTo('home');
  if (L.includes('sets')) { document.getElementById('xset').click(); await w(600); await snap(`check/shots/${p}_sets.png`); g.UI2.closeSets(); await w(200); }
  if (L.includes('how')) { document.getElementById('xhow').click(); await w(600); await snap(`check/shots/${p}_how.png`); }
  return { ok: true, L };
})();
