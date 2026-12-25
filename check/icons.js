// Лист знаков способностей: крупно и в размер слота. args: имя снимка
(async () => {
  const { ARMS, icons, iconURL } = await import('./arms.js'), w = t => new Promise(q => setTimeout(q, t));
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:999;background:#3a4145;display:grid;grid-template-columns:repeat(5,1fr);gap:6px;padding:10px;font:600 14px Sofia;color:#eef2f0';
  ARMS.forEach((a, k) => {
    const e = document.createElement('div'); e.style.cssText = 'background:#14191b;display:flex;align-items:center;gap:14px;padding:8px';
    const c = document.createElement('canvas'); c.width = c.height = 256; c.style.cssText = 'width:150px;height:150px'; c.getContext('2d').drawImage(icons(), k * 256, 0, 256, 256, 0, 0, 256, 256);
    const m = z => { const i = new Image(); i.src = iconURL(k); i.width = i.height = z; return i; };
    e.append(c, m(64), m(30), a.n); d.append(e);
  });
  document.body.append(d); await w(500); await snap(`check/shots/${window.__args || 'icons'}.png`);
  return { ok: true };
})();
