// Игрок стоит на месте, соперники финишировали: заезд сам заканчивается последним местом, в таблице «не доехал», рекорда нет. args: номер режима (0 гонка, 5 дуэль)
(async () => {
  const { g, w, say, is, yes, get, end, args } = (await import('./check/qa_lib.js')).qa(), m = +(args[0] || 0); window.__noin = 1;
  g.setCur(null); g.OPT.mode = m; g.OPT.laps = 1; g.start(); g.setCur(null); for (let i = 0; i < 60 * 9; i++) g.advance(1 / 60);
  const r0 = JSON.stringify(get('rec', {})); for (const c of g.riv) c.dist = g.trk.L + 5; let t = 0; for (; t < 60 * 60 && g.st == 'race'; t++) g.advance(1 / 60);
  yes('ждали сорок секунд', t > 60 * 35 && t < 60 * 45, +(t / 60).toFixed(1)); is('заезд закончился сам, звёзд нет', [g.st, g.fin?.s], ['finish', 0]); is('место последнее', g.fin?.t, g.riv.length + 1 + '-е место');
  for (let i = 0; i < 60 * 4; i++) g.advance(1 / 60); await w(200); const R = [...document.querySelectorAll('#over .x-pod > div, #over .x-res > div:not(.x-pod):not(.kv)')], me = R.findIndex(d => d.classList.contains('me')); say('таблица: ' + R.map(d => d.textContent).join(' / '));
  is('ты последним, и сказано «не доехал»', [me, R[me]?.textContent.includes('не доехал')], [R.length - 1, true]); is('рекорд не записан', JSON.stringify(get('rec', {})), r0);
  return end();
})();
