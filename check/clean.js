// Меню без единой кнопки: сцена для примерки нового вида. args: приставка;x,y;zoom
(async () => {
  const g = __g, [p, sh, zm] = (window.__args || 'clean').split(';'), w = t => new Promise(q => setTimeout(q, t));
  window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  g.tabTo('home'); await w(1500); await snap(`check/shots/${p}_ui.png`);
  document.getElementById('menu').style.opacity = 0; await w(400); await snap(`check/shots/${p}_0.png`);
  return 'cc ' + JSON.stringify(g.cc) + ' cam ' + JSON.stringify(g.cam?.position || 0);
})();
