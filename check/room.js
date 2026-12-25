// Проверка комнаты двумя окнами на одном компьютере (нужен интернет или свой сервер связи).
// 1) windows\PolnyyKrug.exe --js=check/room.js --shot=check/room1.png
// 2) через 15 секунд: windows\PolnyyKrug.exe --js=check/room.js --second --shot=check/room2.png
// Первый создаёт комнату 5500, второй входит, оба жмут «Готов», едут и видят друг друга.
(async () => {
  const g = __g, N = g.NET, out = [];
  const wait = ms => new Promise(q => setTimeout(q, ms));
  const till = async (f, s) => { for (let i = 0; i < s * 10; i++) { if (f()) return true; await wait(100); } return false; };
  window.__noin = 1;
  window.__auto = 0.9;
  g.tabTo('net');
  await N.join('5500');
  if (!N.code) {
    const R = Math.random;
    Math.random = () => 0.5; // код комнаты всегда 5500
    const p = N.create();
    await wait(50);
    await p;
    Math.random = R;
  }
  out.push('я ' + (N.host ? 'хозяин' : 'гость') + ', код ' + N.code + (N.err ? ', ошибка: ' + N.err : ''));
  if (!(await till(() => N.F.length, 90))) return { ok: false, out: [...out, 'друг не пришёл'] };
  await wait(2500);
  N.ready();
  if (!(await till(() => N.on, 30))) return { ok: false, out: [...out, 'гонка не началась'] };
  await wait(16000);
  const f = N.F[0], c = f?.car;
  out.push(`гонка: ${g.st}, я на ${Math.round(g.P.dist)} м, друг на ${Math.round(c?.dist ?? NaN)} м, задержка часов ${f ? Math.round(N.skew(f)) : '-'} мс`);
  const ok = N.on && c && Number.isFinite(c.dist);
  if (N.host) await wait(3000);
  return { ok: !!ok, out };
})();
