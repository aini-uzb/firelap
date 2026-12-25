// Утечки в мастерской: много раз меняем обвес, диски, рисунок, номер, машину. Счётчики видеокарты не должны расти
(async () => {
  const { g, $, w, say, bad, yes, end } = (await import('./check/qa_lib.js')).qa(), H = g.SHOP, I = g.r.info.memory, M = () => [I.geometries, I.textures], step = async () => { H.flush?.(); g.advance(1 / 60); g.draw(); await w(12); };
  g.GAR.near = () => {}; // соседние машины заранее не везём: они прибавили бы сеток посреди счёта
  g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id); // новые машины куплены: смена обходит и их, лишние гараж выгружает сам
  g.CASH = 5e6; g.UX.spend(0); g.tabTo('shop'); await w(900); for (let i = 0; i < 6; i++) { g.UX.pick(g.CARS.indexOf(g.UX.LIVE[i])); await w(150); await step(); } g.UX.pick(0); await w(500);
  let top = 0; // сколько рисунков было на видеокарте раньше: освобождённые общие рисунки возвращаются сами, это не утечка
  const test = async (n, f, lim = 25, k = 26, k2 = 30) => { for (let i = 0; i < k; i++) { await f(i); await step(); } const a = M(); // первый круг наполняет общие запасы
     for (let i = 0; i < k2; i++) { await f(i); await step(); } const b = M(); yes(`${n}: ${k2} смен`, b[0] - a[0] <= lim && b[1] - Math.max(a[1], top) <= 6, [a, b]); top = Math.max(top, b[1]); say(`${n}: сеток ${a[0]} > ${b[0]}, рисунков ${a[1]} > ${b[1]}`); };
  for (const k of window.__args == 'car' ? [] : ['sp', 'sl', 'ar', 'hd', 'rim', 'liv']) { H.pick(k); await w(1500); await test(k, i => H.deck.go(i % H.items.length, 1)); }
  H.pick(null); await test('номер на бортах', i => { g.OPT.sty.C = { ...(g.OPT.sty.C || {}), num: String(i + 1) }; g.UX.rebuild(); }); await test('надпись на номере', i => { g.OPT.sty.C = { ...(g.OPT.sty.C || {}), plate: 'A' + i }; g.UX.restyle(); }); { const N = g.UX.LIVE.length; /* сеток у машин разное число: сравниваем на одной и той же машине, круг за кругом */ const go = async () => { const j = g.nextCar(g.OPT.car, 1); g.UX.pick(j); for (let t = 0; t < 200 && g.OPT.car != j; t++) await w(30); await w(120); }; await test('смена машины', go, 25, N, N); }
  return end();
})();
