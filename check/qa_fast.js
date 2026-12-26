// Быстрые руки: вышел в меню и в тот же миг жмёт «Гонка», пока шторка ещё на экране. Старт не теряется, кнопка живая. Сцены включены
(async () => {
  const { g, $, w, say, bad, is, yes, run, till, vis, end } = (await import('./check/qa_lib.js')).qa(); window.__auto = 0; g.OPT.kc = 0; g.OPT.mode = 7; let hit = 0;
  const esc = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
  for (const ms of [0, 60, 140]) {
    g.setCur(null); g.start(); if (!(await till(() => g.st == 'race' || g.st == 'grid', 30))) { bad('не выехал: ' + g.st); break; } await w(600);
    if (!vis('over')) esc(); await w(300); $('tomenu')?.click(); await till(() => g.st == 'menu', 15); await w(ms);
    const cut = !$('cut').hidden && g.SC?.on == 'cut'; if (cut) hit++; g.MENU.flow.go();
    yes(`через ${ms} мс после выхода в меню: старт сработал`, await till(() => g.st == 'grid' || g.st == 'race', 25), [g.st, g.MENU.flow.busy]); is('кнопка снова живая', g.MENU.flow.busy, 0); await w(500);
    if (!vis('over')) esc(); await w(300); $('tomenu')?.click(); await till(() => g.st == 'menu', 15); await w(1500);
  }
  say('шторка была на экране раз: ' + hit); return end();
})();
