// Окна поверх гонки при разном числе наград и размере окна. args: размеры через запятую
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, put, vis, till, cut, end, args } = (await import('./check/qa_lib.js')).qa();
  window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0;
  const T = (await import('./modes.js')).TASKS, IC = (await import('./icons.js')).TASKIC;
  // окно считаем, когда оно уже долетело до места, а не посреди движения
  const still = async () => { for (let i = 0; i < 40; i++) { if (!document.getAnimations().some(a => a.playState == 'running' && isFinite(a.effect?.getComputedTiming().endTime))) return; await w(100); } };
  for (const z of (args[0] || '1280x720,1920x1080,2560x1440,3440x1440').split(',')) {
    await snap('size:' + z); const [W, H] = z.split('x').map(Number); say(`окно ${innerWidth}x${innerHeight}`); if (Math.abs(innerWidth - W) > 2) bad('окно не приняло размер ' + z);
    for (const [st, n] of [[0, 0], [1, 3], [3, 9]]) {
      g.OPT.mode = 6; g.setCur(st ? 6 : null); g.OPT.stage = 6; g.start(); run(14, () => g.st == 'race'); run(1); const R = g.RUN; R.cash = 900; R.kill = 3; R.tram = 5; R.lives = st; g.P.ghost = 9;
      (R.got = R.got || []).length = 0; for (let i = 0; i < n; i++) R.got.push({ k: i % 3 == 2 ? 'col' : 'task', t: T[i][0], s: T[i][1], ic: IC[T[i][2]], c: 0x8ad000 });
      if (st) R.left = 0.02; else { R.lives = 1; g.P.ghost = 0; g.crashMe(0, 0, 1); } run(8, () => g.st == 'finish'); run(4); await w(400); yes('итоги на экране', vis('over')); cut(`итоги ${z}, наград ${n}`, $('over')); await snap(`check/shots/qb_${W}_${n}.png`);
    }
    g.start(); run(6); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(300); await still(); cut('пауза ' + z, $('over')); $('tomenu').click(); await w(200);
    for (const t of ['home', 'way', 'mode', 'map', 'day', 'rec', 'net', 'car', 'shop', 'arms', 'me', 'task']) { g.tabTo(t); await w(500); await still(); cut(`${t} ${z}`, $('menu')); await snap(`check/shots/qp_${W}_${t}.png`); }
    for (let i = 0; i < 6; i++) { g.UI2.openSets(); document.querySelectorAll('#sets .x-wing.l .x-key[aria-pressed]')[i].click(); await w(250); cut(`настройки ${i} ${z}`, $('sets')); } g.UI2.closeSets(); g.UX.how(); await w(400); cut('как играть ' + z, $('how')); g.UX.howClose(); g.tabTo('home');
  }
  return end();
})();
