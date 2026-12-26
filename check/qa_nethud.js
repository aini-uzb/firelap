// Приборы в комнате: плитки способностей и нитро не пропадают ни в каком месте гонки с другом. Запуск: & .\check\net.ps1 -Js qa_nethud.js
// Четыре заезда подряд: обычный, начало с открытыми настройками, начало с открытым арсеналом, пауза и сворачивание по ходу. Следим за каждым кадром
(async () => {
  const { g, $, w, say, bad, is, yes, till, end, args } = (await import('./check/qa_lib.js')).qa(), [who, code] = args, H = who == 'host', N = g.NET, P = g.P; window.__noin = 1; window.__auto = 0.92; g.OPT.kc = 1;
  const F = () => N.F[0], tell = q => N.R?.presence({ qa: q }), see = async (q, s = 60) => { if (!(await till(() => (F()?.fp?.qa || 0) >= q, s))) bad('друг не дошёл до шага ' + q); };
  const HU = g.HU, G = HU.gl, B = document.body.classList; let drawn = 0, tube = 0, tile = 0, empty = 0, nan = 0; const d0 = G.draw.bind(G);
  G.draw = () => { drawn++; const A = G.buf.array; tube = tile = empty = nan = 0; for (let i = 0; i < G.n; i++) { const o = i * 20, k = A[o + 8]; for (let j = 0; j < 20; j++) if (!isFinite(A[o + j])) nan++; if (A[o + 7] > 0.5) { if (k == 3) tube++; if (k == 0) tile++; if (k == 2) empty++; } } d0(); };
  let miss = 0, from = 0, last = 0, worst = 0, seenBad = new Set(), n = 0; const T0 = performance.now();
  const iv = setInterval(() => {
    const now = performance.now(), d = drawn - last; last = drawn; if (g.st != 'race' || P.wr || HU.g.KC || HU.g.ph) { miss = 0; return; } n++;
    const open = ['over', 'how', 'sets', 'book', 'acc', 'photo'].filter(k => $(k) && !$(k).hidden), ok = d && tube == 2 && tile + empty >= 3 && !nan;
    if (nan) seenBad.add('НЕ ЧИСЛО в приборах: ' + nan);
    if (ok || open.length) { miss = 0; return; } if (!miss) from = now; miss++; worst = Math.max(worst, now - from);
    if (d && now - from > 900) seenBad.add(`приборов нет ${((now - from) / 1000).toFixed(0)} с: рисовалось ${d}, полос ${tube}, плиток ${tile}+${empty}, видно ${HU.al.toFixed(2)}, классы «${document.body.className}», нитро ${P.nos}, урон ${P.dmg}, место ${HU.cx}, ${HU.W}x${HU.H}, способности ${g.AR.on}, гонка ${tm}`.replace(/нет \d+ с/, 'нет'));
  }, 200); let tm = 0;
  if (args[2] != 'old') localStorage.removeItem('pk_tut1');
  g.UX.setName(H ? 'Хозяин' : 'Гость'); g.pickCar(H ? 0 : 6); g.tabTo('net'); await w(400);
  if (H) { const R = Math.random; Math.random = () => (+code - 1000 + 0.5) / 9000; const p = N.create(); await w(80); await p; Math.random = R; is('комната', [N.code, N.err], [code, '']); g.UX.nsetTo('laps', 1); } else for (let i = 0; i < 12 && !N.code; i++) { await N.join(code); if (!N.code) await w(3000); }
  if (!(await till(() => N.F.length, 110))) { bad('друг не пришёл ' + N.err); clearInterval(iv); return end(); } await w(1500);
  const esc = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })), fly = m => { P.wr = null; P.place(g.trk.L - m, H ? 2 : -2); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.lapN = 1; };
  const fight = async s => { const e = performance.now() + s * 1000; while (performance.now() < e && g.st == 'race') { const c = g.riv[0]; if (!P.wr && c && Math.random() < 0.5) { P.arm = [[0, 1, 2, 11, 12, 13, 15, 4, 6, 7, 8, 14, 9, 10, 5][(Math.random() * 15) | 0], (Math.random() * 16) | 0]; P.mag = 0; if (Math.random() < 0.3 && !c.wr) { P.place(c.dist - 30, c.d || 0); P.vx = Math.sin(P.yaw) * 40; P.vz = Math.cos(P.yaw) * 40; } await w(250); g.AR.fire(P, Math.random() < 0.3 ? 1 : 0); } await w(500); } };
  for (tm = 1; tm <= 4; tm++) {
    if (tm == 2) { g.UX.openSets?.() ?? $('xset')?.click(); await w(500); say('перед стартом открыты: ' + ['sets', 'book', 'how', 'acc'].filter(k => $(k) && !$(k).hidden)); }
    if (tm == 3) { $('xhow')?.click(); await w(500); say('перед стартом открыты: ' + ['sets', 'book', 'how', 'acc'].filter(k => $(k) && !$(k).hidden)); }
    tell(tm * 10); await see(tm * 10); if (g.st == 'finish') { if (H) $('again').click(); } else N.ready(); if (g.st == 'finish' && !H) $('again')?.click();
    if (!(await till(() => g.st == 'race' && P.dist < 400, 45))) { bad('заезд ' + tm + ' не начался, ' + g.st); break; }
    const left = ['sets', 'book', 'how', 'acc', 'over'].filter(k => $(k) && !$(k).hidden); say(`заезд ${tm}: открыто ${left.join() || 'ничего'}`); if (left.length) bad('гонка началась под окном: ' + left); await w(1500); await snap(`check/shots/nh_${who}_${tm}a.jpg`);
    if (tm == 4) { esc(); await w(1500); esc(); await w(600); say('после паузы открыто: ' + ['over', 'sets'].filter(k => !$(k).hidden)); }
    await fight(tm == 1 ? 45 : 18); await till(() => !P.wr && !HU.g.KC, 8); await w(1300); await snap(`check/shots/nh_${who}_${tm}b.jpg`);
    fly(H ? 260 : 330); if (!(await till(() => g.st == 'finish', 40))) bad('не доехал'); await w(3500); await snap(`check/shots/nh_${who}_${tm}f.jpg`); tell(tm * 10 + 5); await see(tm * 10 + 5);
  }
  clearInterval(iv); say(`следил ${n} раз, дольше всего без приборов ${(worst / 1000).toFixed(1)} с`); for (const t of seenBad) bad(t); await N.quit(); return end();
})();
