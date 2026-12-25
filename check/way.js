// Дорога карьеры с пройденными ступенями. Два запуска с одним --out: args "set;сколько пройдено;какую показать", потом "приставка"
(async () => {
  const g = __g, [p, n, at] = (window.__args || 'way').split(';'), w = t => new Promise(q => setTimeout(q, t));
  if (p == 'set') {
    const c = {}, o = JSON.parse(localStorage.getItem('pk_opt2') || '{}');
    for (let i = 0; i < +n; i++) c[i] = 1 + ((i * 2) % 3);
    localStorage.setItem('pk_career', JSON.stringify(c)); o.stage = +(at || n); localStorage.setItem('pk_opt2', JSON.stringify(o));
    return { ok: true, c };
  }
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1;
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  g.tabTo('home'); await w(500); g.tabTo('way'); await w(1500);
  for (let i = 0; i < 3; i++) { await snap(`check/shots/${p}_${i}.png`); await w(700); }
  return { ok: true };
})()
