// Первый запуск глазами игрока: когда открылось меню, ровно ли идёт заставка, пока досчитывается остальное, и сколько ждать, если сразу нажать «Гонка».
// Запускать с ключом --lazy (fps.ps1 -More "--lazy"). args: "wait" смотреть заставку и меню, "rush" сразу в гонку
(async () => {
  let R_T; const g = __g, how = window.__args || 'wait', D = [], J = [], N = () => performance.now(), t0 = N(); let last = 0, run = true;
  const f = t => { if (last) D.push([Math.round(t - t0), +(t - last).toFixed(1)]); last = t; if (run) requestAnimationFrame(f); }; requestAnimationFrame(f);
  const BG = g.BG, Q = BG.Q.length, tk = BG.tick; BG.tick = function (ms) { const a = N(), n = this.Q.length, was = this.done, p = g.r.info.programs, pn = p.length; tk.call(this, ms); if (!was) J.push([Math.round(a - t0), +(N() - a).toFixed(1), n - this.Q.length]); for (let i = pn; i < p.length; i++) X.push(Math.round(a - t0) + ': ' + p[i].type + ' ' + p[i].cacheKey.replace(/\s+/g, ' ').slice(-330)); }, X = [];
  const T = []; BG.log = (ms, q) => ms > 9 && T.push(Math.round(N() - t0) + ': ' + ms.toFixed(0) + ' мс ' + (q ? q.map(o => (o.userData.k || o.name || '') + '/' + (o.material.customProgramCacheKey?.() || '').slice(0, 14) + '/' + Object.entries(o.material).filter(([, v]) => v?.isTexture).map(([k, v]) => k + ' ' + v.image?.width + 'x' + v.image?.height + (v.isCanvasTexture ? 'c' : '')).join('+') + '/' + Math.round((o.geometry.attributes.position?.count || 0) / 1000) + 'т').slice(0, 5).join(' , ') : '')); R_T = T;
  const R = { этапы: window.__boot, заданий: Q, меню_открылось_мс: Math.round(t0) };
  if (how == 'rush') { document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); const a = N(); await new Promise(q => setTimeout(q, 60)); await snap('key:Escape'); await new Promise(q => setTimeout(q, 900)); g.UX.launch(); let sh = 0; while (g.st != 'grid' && N() - a < 60000) { await new Promise(q => setTimeout(q, 50)); if (!sh && N() - a > 1600) { sh = 1; await snap('check/shots/lazy_rush.jpg'); } } R.до_решётки_мс = Math.round(N() - a); await new Promise(q => setTimeout(q, 3000)); }
  else { while (!BG.done && N() - t0 < 60000) await new Promise(q => setTimeout(q, 50)); R.остальное_готово_через_мс = Math.round(N() - t0); await new Promise(q => setTimeout(q, 3000)); await snap('check/shots/lazy_menu.jpg'); }
  run = false; const s = D.map(d => d[1]).sort((a, b) => a - b);
  R.кадров = D.length; R.длиннее25 = D.filter(d => d[1] > 25).map(d => d.join(':')).slice(0, 40).join(' '); R.худший = s.at(-1); R.средний = +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(1); R.программы_на_ходу = X; R.долгие = R_T; R.тяжёлые_задания = J.filter(j => j[1] > 7).map(j => j.join('/')).join(' ');
  return { ok: true, ...R };
})();
