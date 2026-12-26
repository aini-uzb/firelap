// Строка авторов обычных машин в настройках, раздел картинки. Снимок окна
(async () => {
  localStorage.setItem('pk_tut1', '1'); window.__noin = 1; const w = t => new Promise(q => setTimeout(q, t)); await w(1500);
  (document.querySelector('#pset') || [...document.querySelectorAll('button')].find(b => /Настройки/.test(b.textContent)))?.click(); await w(500);
  const k = [...document.querySelectorAll('#sets .x-wing.l button')]; k[3]?.click(); await w(500); const p = document.querySelector('#sets .x-by'); p?.scrollIntoView(); await w(300);
  return { ok: !!p, out: [k[3]?.textContent, p?.textContent, [...(p?.querySelectorAll('a') || [])].map(a => a.href).join(' ')] };
})();
