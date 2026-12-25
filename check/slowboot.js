// Загрузка и первые секунды на слабом ноутбуке. Запускать с ключами --lazy --slow=3 (fps.ps1 -More), имя видеокарты заранее ставит setmap.js.
// Сколько ждать меню, самые долгие остановки, с какой ступени началась гонка и что было с кадрами в первые секунды
(async () => {
  const g = __g, N = () => performance.now(), R = { меню_мс: Math.round(N()), этапы: Object.entries(window.__boot || {}).map(([k, v]) => k + ' ' + v[0]).join(', '), остановки_загрузки: (window.__long || []).filter(e => e[1] > 250).map(e => e.join('+')).join(' '), остановок_всего_мс: (window.__long || []).reduce((a, e) => a + e[1], 0), программ: g.r.info.programs.length };
  const w = t => new Promise(q => setTimeout(q, t)); let n0 = (window.__long || []).length; const t0 = N(); while (!g.BG.done && N() - t0 < 60000) await w(100); R.меню_досчитано_ещё_мс = Math.round(N() - t0); R.остановки_в_меню = (window.__long || []).slice(n0).filter(e => e[1] > 120).map(e => e.join('+')).join(' ');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.95; g.setCur(null); g.OPT.mode = 0; g.start(); g.setCur(null);
  const S = []; for (let i = 0; i < 12; i++) { const D = []; let l = 0, on = 1; const f = t => { if (l) D.push(t - l); l = t; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); await w(1000); on = 0; const [, , , gq, cm, qi, ci, px] = g.perfInfo(); S.push(`${Math.round(1000 / (D.reduce((a, b) => a + b, 0) / D.length))} к/с хуже ${Math.round(Math.max(...D))} мс, ступень ${qi}+${ci}, ${px}`); }
  R.по_секундам = S; return { ok: true, ...R };
})();
