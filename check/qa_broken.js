// Испорченное сохранение: во всех записях чепуха, игра всё равно открывается, едет, окна работают, а целое остаётся. Сам перезапускает страницу. args не нужны
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, put, vis, cut, end, args } = (await import('./check/qa_lib.js')).qa(), step = +args[0] || 0; window.__noin = 1; window.__auto = 0.9;
  const next = (n, f) => { const r = end(); setTimeout(f, 250); return { ...r, next: '' + n }; };
  const race = () => { g.OPT.mode = 0; g.setCur(null); g.start(); run(14, () => g.st == 'race'); run(5); yes('едет', g.st == 'race' && g.P.dist > 20, g.P.dist); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); $('tomenu').click(); };
  const tabs = async () => { for (const t of ['way', 'car', 'shop', 'arms', 'net', 'home']) { try { g.UX.tabTo(t); } catch (e) { bad('раздел ' + t + ': ' + e.message); } await w(250); } g.UI2.openSets(); await w(200); yes('настройки открылись', vis('sets')); };
  if (step == 0) {
    return next(1, () => { window.__frozen = 1; const L = localStorage, B = { cash: '"много"', ups: '[]', career: '5', stars: 'null', stat: '"x"', done: '{}', opt2: '{"mode":99,"car":"x","have":{},"own":[],"sty":5,"laps":-3,"tod":9,"q":"z","map":77,"vol":0.25,"cols":3}', opt: '7', rec: '[1]', day: '{"d":"x"}', nset: '3', keys: '[1,2]', nick: '{}', gifts: '7', films: '{', cam: '9', ghostG: '5', bestG: '"q"', lvl: '-1', tutd: '{', kh: '{' }; for (const k in B) L.setItem('pk_' + k, B[k]); window.__bye = 1; location.reload(); });
  }
  if (step == 1) {
    is('всё испорчено: меню открылось', [g.st, vis('menu')], ['menu', true]); is('деньги с нуля, громкость уцелела', [g.CASH, g.OPT.vol], [0, 0.25]); is('настройки заезда годные', [g.OPT.mode, g.OPT.laps, g.OPT.car, Array.isArray(g.OPT.have || [])], [0, 1, 0, true]); yes('испорченное отложено, а не выброшено', get('bad', {}).data?.pk_cash == '"много"');
    await tabs(); g.UI2.closeSets?.(); race(); await w(200); g.CASH = 500; g.UX.spend(1);
    return next(2, () => { window.__frozen = 1; const L = localStorage; L.setItem('pk_opt2', '{"car":3,"vol":0.2'); L.setItem('pk_career', '{"0":3,"1":2,"500":3,"x":1}'); window.__bye = 1; location.reload(); });
  }
  is('оборваны одни настройки: деньги и карьера на месте', [g.st, g.CASH >= 499, get('career', 0)], ['menu', true, { 0: 3, 1: 2 }]); race(); return end();
})();
