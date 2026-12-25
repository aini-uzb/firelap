// Переснимает портреты машин для карточек: прежние одной лентой (assets/cards.jpg), новые по файлу (assets/cars/<код>.jpg).
// args: "время суток;ширина;коды через пробел" (без кодов все). Дальше: python tools/cards.py
(async () => {
  const g = __g, A = (window.__args || '1;640').split(';'), [tod, w] = A.map(Number), only = (A[2] || '').split(' ').filter(Boolean), L = [...document.getElementById('xcars').children].map(e => e.querySelector('canvas'));
  g.OPT.tod = tod; g.todSet();
  for (const c of L) { c.width = w; c.height = (w * 9) / 16; }
  await new Promise(r => setTimeout(r, 1500));
  window.__test = 1; document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  for (const c of L) c.closest('button').face = 1; // свои картинки карточки больше не ждут
  await g.thumbsMake(only);
  const ext = {};
  for (const c of [...L]) { const id = c.closest('button').dataset.id; if (g.CARS.find(q => q.id == id).ext) { L.splice(L.indexOf(c), 1); if (!only.length || only.includes(id)) ext[id] = c.toDataURL('image/jpeg', 0.88); } }
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = w; S.height = L[0].height * L.length;
  L.forEach((c, i) => x.drawImage(c, 0, i * c.height));
  return { ok: true, n: L.length, ...(only.length ? {} : { jpg: S.toDataURL('image/jpeg', 0.9) }), ext };
})();
