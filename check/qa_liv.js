// Рисунок в мастерской: выбор, регуляторы, «Заводская / Своя окраска», запись в сохранение, 100 переключений без роста памяти. args: "номер машины;сколько переключений"
(async () => {
  const { g, $, w, say, bad, is, yes, get, vis, cut, still, end, args } = (await import('./check/qa_lib.js')).qa(), L = await import('./livery.js');
  const H = g.SHOP, ci = +args[0] || 0, id = g.CARS[ci].id, sty = () => g.OPT.sty[id] || {}, sav = () => get('opt2', {}).sty?.[id] || {}, side = () => [...document.querySelectorAll('#xside .x-grp')], cap = d => d.querySelector('.x-cap').textContent;
  if (g.CARS[ci].ext) { g.OPT.have = [id]; await g.need(ci); }
  delete g.OPT.sty[id]; g.pickCar(ci); g.tabTo('shop'); await w(700); await still(); say(g.CARS[ci].name + (g.pv.g.pat ? ', раскрашена с завода' : ''));
  const l = H.lines.find(q => q.k == 'liv'); yes('раздел «Рисунок» виден', !l.b.hidden); H.pick('liv'); await w(400); is('карточек', H.items.length, 17); const V = () => g.pv.lvU, GO = () => $('xgo').click();
  // регуляторы у каждого рисунка свои, лишних нет, про отсутствующий сказано почему
  for (let i = 0; i < H.items.length; i++) {
    H.deck.go(i, 1); H.flush(); await w(20); const k = H.items[i].id, G = side(), R = Object.fromEntries(G.map(d => [cap(d), d.querySelector('input[type=range]')]));
    if (!(k > 0)) { if (G.some(d => d.querySelector('input[type=range]')) && !g.CARS[ci].liv) bad(H.items[i].name + ': лишние регуляторы'); continue; }
    if (g.pv.lv.value.x !== k) bad(`${H.items[i].name}: на машине рисунок ${g.pv.lv.value.x}`);
    for (const [f, n] of L.KNOB) { if (!(n in R)) { bad(`${H.items[i].name}: нет строки «${n}»`); continue; } if (!!R[n] !== L.can(k, f)) bad(`${H.items[i].name}: «${n}» ${R[n] ? 'есть, а не должен' : 'нет'}`); if (!R[n] && !G.find(d => cap(d) == n).textContent.includes(L.WHY[f])) bad(`${n}: не сказано почему`); }
    if (g.pv.g.pat && g.pv.p1.map) bad(H.items[i].name + ': рисунок лёг поверх заводской раскраски');
  }
  // крутим «Молнию» (все регуляторы): сразу видно на машине и записано
  const io = H.items.findIndex(q => L.can(q.id, 'ls') && L.can(q.id, 'lz') && L.can(q.id, 'ly') && L.can(q.id, 'la') && L.can(q.id, 'lm')); H.deck.go(io, 1); H.flush(); if (H.state()[0] != 'on') GO(); say('рисунок: ' + H.items[io].name);
  const want = { ls: 1.5, lz: 0.3, ly: -0.05, la: 15 };
  for (const [f, n] of L.KNOB) { const r = side().find(d => cap(d) == n).querySelector('input'); r.value = want[f]; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); await w(10); if (Math.abs(sav()[f] - want[f]) > 1e-6) bad(`${n}: записано ${sav()[f]}`); if (/undefined|NaN/.test($('xside').textContent)) bad(n + ': ' + $('xside').textContent); }
  const p = V().lvP.value; is('машина их видит', [p.x, p.y, p.z, +(p.w * 180 / Math.PI).toFixed(1)], [1.5, 0.3, -0.05, 15]);
  side().find(d => cap(d) == 'Борта').querySelectorAll('button')[1].click(); is('борта разные', [V().lvQ.value.x, sav().lm], [0, 0]); await w(300); cut('рисунок с регуляторами', $('menu')); await still(); g.draw();
  g.UX.rebuild(); await w(60); is('после пересборки машины то же', [g.pv.lv.value.x, V().lvP.value.x, V().lvQ.value.x], [H.items[io].id, 1.5, 0]);
  const rs = [...document.querySelectorAll('#xside button')].find(b => b.textContent.includes('Сбросить')); yes('есть «Сбросить рисунок»', rs); rs?.click(); is('сброшено', [V().lvP.value.x, V().lvP.value.y, V().lvP.value.z, V().lvP.value.w, V().lvQ.value.x], [1, 0, 0, 0, 1]); is('рисунок остался', sav().lk, H.items[io].id);
  if (g.pv.g.pat) {
    const B = () => [...side().find(d => cap(d) == 'Раскраска').querySelectorAll('button')]; is('отмечена своя окраска', B().map(b => b.getAttribute('aria-pressed')), ['false', 'true']);
    B()[0].click(); await w(60); H.flush(); yes('заводская вернулась', !!g.pv.p1.map); is('рисунок снят', sty().lk, -1); B()[1].click(); await w(60); H.flush(); yes('своя окраска без рисунка', !g.pv.p1.map); H.pick('col'); await w(60);
    yes('выбор есть и в разделе «Краска»', [...document.querySelectorAll('#xcon .x-cap')].some(q => q.textContent == 'Раскраска')); g.OPT.sty[id].col = 0x1450b8; g.restyle?.(); g.UX.rebuild(); await w(60); is('после пересборки своя окраска', [!g.pv.p1.map, g.pv.p1.color.getHex()], [true, 0x1450b8]); H.pick('liv');
  }
  // 100 переключений рисунка и регуляторов: память видеокарты и процессора стоит на месте
  const N = +args[1] || 100, I = g.r.info, mem = () => ({ t: I?.memory.textures, g: I?.memory.geometries, p: I?.programs?.length, js: Math.round(performance.memory.usedJSHeapSize / 1e6) }), gc = async () => { window.gc?.(); await w(200); };
  const turn = async n => { for (let i = 0; i < n; i++) { H.deck.go(i % 16, 1); H.flush(); g.OPT.sty[id].ls = 0.5 + (i % 7) * 0.2; g.pv.setNum(String(i % 1000)); g.draw(); if (i % 10 == 9) await w(20); } g.pv.setNum(null); };
  await turn(32); await gc(); const a = mem(); await turn(N); await gc(); const b = mem(); say(`память до ${JSON.stringify(a)}, после ${N} переключений ${JSON.stringify(b)}`); yes('текстуры не копятся', b.t - a.t <= 2, b.t - a.t); yes('сетки не копятся', b.g - a.g <= 2, b.g - a.g); yes('программы не копятся', b.p - a.p <= 1, b.p - a.p); yes('память окна не растёт', b.js - a.js < 40, b.js - a.js);
  return end();
})();
