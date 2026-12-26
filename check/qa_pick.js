// Гараж: нажатие и второе нажатие на карточку только выбирают машину; некупленная вторым нажатием не покупается
(async () => {
  const { g, $, w, say, bad, yes, end } = (await import('./check/qa_lib.js')).qa(); g.toMenu?.(); g.MENU.open('car'); await w(1500);
  const K = () => [...document.querySelectorAll('#xcars > .x-card')], C = id => K().find(b => b.dataset.id == id), hit = async id => { C(id).click(); await w(3500); };
  const c0 = g.OPT.cash;
  await hit('demon'); yes('выбрана нажатием', g.CARS[g.OPT.car].id == 'demon', g.CARS[g.OPT.car].id); yes('осталась в гараже', g.st == 'menu', g.st);
  C('demon').click(); await w(1200); yes('второе нажатие: гонка не началась', g.st == 'menu', g.st); yes('машина та же', g.CARS[g.OPT.car].id == 'demon'); await snap('check/shots/pick.png');
  const s = K().find(b => b.classList.contains('sale')); if (s) { const id = s.dataset.id, i = g.CARS.findIndex(c => c.id == id); g.OPT.cash = 9e6; await hit(id); C(id).click(); await w(800); yes('некупленная не куплена вторым нажатием', !g.OPT.own?.includes?.(id) && C(id).classList.contains('sale'), id); yes('деньги целы', g.OPT.cash == 9e6, g.OPT.cash); g.OPT.cash = c0; } else say('все машины уже свои');
  $('xgo') && say('кнопка: ' + $('xgo').textContent); return end();
})();
