// Снимки главных окон перед заездом. args: имя снимков
(async () => {
  const { g, $, w, say, cut, still, end, args } = (await import('./check/qa_lib.js')).qa(), n = args[0] || 'fl', S = async k => { await w(900); await still(); await w(200); await snap(`check/shots/${n}_${k}.png`); cut(k, $('menu')); };
  g.tabTo('home'); await S('1home'); g.MENU.open('mode'); await S('2mode'); g.MENU.open('map'); await S('3map');
  document.querySelectorAll('.x-mapc')[(g.OPT.map + 2) % 4].click(); g.OPT.tr = 0; await S('4other'); g.OPT.dmap = g.OPT.map; g.OPT.q = 0; g.tabTo('home'); await S('5gfx'); g.OPT.q = 2; g.OPT.stage = 1; g.tabTo('way'); await S('6road'); g.tabTo('car'); await S('7car'); return end();
})();
