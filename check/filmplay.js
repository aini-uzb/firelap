// Ролики в игре: вступление со звуком, ролик главы, живая карточка карты, пропуск клавишей. args не нужны
(async () => {
  const { g, $, w, say, bad, yes, end } = (await import('./check/qa_lib.js')).qa(), F = g.UX.FILM;
  g.tabTo('home'); await w(500);
  const see = async (n, p, t) => { const z = performance.now(); while (!document.querySelector('#film') && F.on) await w(20); say(`${n}: появился через ${Math.round(performance.now() - z)} мс`); await w(500); const v = document.querySelector('#film video'); yes(n + ': на экране', !!v); if (!v) return; const a = v.currentTime; await w(t); const q = v.getVideoPlaybackQuality?.(); say(`${n}: ${v.videoWidth}x${v.videoHeight}, ${v.duration.toFixed(1)} с, прошло ${(v.currentTime - a).toFixed(2)} за ${t / 1000}, кадров ${q?.totalVideoFrames}, потеряно ${q?.droppedVideoFrames}, звук ${!v.muted}`); yes(n + ': идёт', v.currentTime - a > t / 1000 * 0.6); await snap(`check/shots/fp_${p}.png`); await snap('key:Escape'); await w(700); yes(n + ': пропускается', !document.querySelector('#film') && !F.on); };
  F.play('intro', { snd: 1 }); await see('вступление', 'intro', 5000);
  for (let k = 0; k < 4; k++) { const m = (await import('./pages.js')).MAPS[k]; F.chapter(k, m); await see('глава ' + (k + 1), 'map' + k, 1600); }
  g.tabTo('mode'); await w(900); [...document.querySelectorAll('.x-map, .x-key, button')].find(e => /Трасса/.test(e.textContent))?.click(); await w(1800);
  const L = document.querySelector('.x-live'); say('живая карточка: ' + (L ? `${L.currentTime.toFixed(1)} с, ${L.videoWidth}` : 'нет')); await snap('check/shots/fp_maps.png');
  return end();
})();
