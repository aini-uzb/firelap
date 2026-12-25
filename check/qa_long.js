// Долгая игра: четверть часа заездов подряд, память и число предметов на видеокарте не растут. Память считаем после уборки мусора: без неё число скачет само. args: минут мира
(async () => {
  const { g, $, w, say, bad, is, yes, run, end, args } = (await import('./check/qa_lib.js')).qa();
  window.__noin = 1; window.__auto = 0.95; g.OPT.laps = 1; const M = (+args[0] || 15) * 60, L = [], count = () => { let n = 0; g.scene.traverse(() => n++); return n; };
  let t = 0, i = 0; while (t < M) { g.OPT.mode = i % 8; g.OPT.tod = i % 4; g.UX.pick(g.CARS.indexOf(g.UX.LIVE[i % 6])); g.start(); t += run(75, () => g.st == 'finish'); run(3); g.draw(); if (i % 2) { dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); $('tomenu')?.click(); await w(200); g.tabTo(['car', 'shop', 'task', 'way'][(i >> 1) % 4]); await w(400); g.draw(); } await w(300); i++; const I = g.r.info; if (i % 2 == 0) { const m = await snap('gc'); L.push([Math.round(t), m[0] + m[1], I.memory.geometries, I.memory.textures, I.programs.length, count(), document.querySelectorAll('*').length, `из них скрипты ${m[0]}, файлы и сетки ${m[1]}`]); } }
  say('с мира, живая память после уборки, МБ, геометрий, текстур, шейдеров, предметов сцены, элементов страницы'); L.forEach(q => say(q.join('  ')));
  const h = Math.floor(L.length / 2), a = L[h], b = L.at(-1); for (const [k, n, d] of [[2, 'геометрий', 40], [3, 'текстур', 25], [4, 'шейдеров', 12], [5, 'предметов сцены', 60], [6, 'элементов страницы', 60]]) yes(`${n}: во второй половине не растёт`, b[k] - a[k] <= d, [a[k], b[k]]); yes('память не растёт больше чем на 120 МБ', b[1] - a[1] < 120, [a[1], b[1]]);
  // десять раз меняем номер на бортах: старая машина пересобирается, её сетки должны уйти с видеокарты
  g.tabTo('shop'); await w(600); g.draw(); const g0 = g.r.info.memory.geometries, t0 = g.r.info.memory.textures; for (let k = 0; k < 10; k++) { g.UX.rebuild(); g.advance(1 / 60); g.draw(); await w(30); } yes('пересборка машины не копит сетки', g.r.info.memory.geometries - g0 <= 60, [g0, g.r.info.memory.geometries, t0, g.r.info.memory.textures]);
  return end();
})();
