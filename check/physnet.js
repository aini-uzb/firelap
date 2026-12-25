// Комната двумя окнами: хозяин ломает фонарь, дерево и секцию ограды, у гостя они тоже падают; скорость машин никто друг другу не меняет.
// Запуск: powershell -ExecutionPolicy Bypass -File check\net.ps1 -Js physnet.js
(async () => {
  const { g, w, say, bad, yes, till, end, args } = (await import('./check/qa_lib.js')).qa(), [who, code] = args, H = who == 'host', N = g.NET, P = g.P, SO = g.SO; window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0;
  const F = () => N.F[0], tell = o => N.R?.presence(o), see = (k, v, s = 60) => till(() => JSON.stringify(F()?.fp?.[k]) === JSON.stringify(v), s);
  g.UX.setName(H ? 'Хозяин' : 'Гость'); g.tabTo('net'); await w(500);
  if (H) { const R = Math.random; Math.random = () => (+code - 1000 + 0.5) / 9000; const p = N.create(); await w(80); await p; Math.random = R; } else for (let i = 0; i < 12 && !N.code; i++) { await N.join(code); if (!N.code) await w(1500); }
  if (!(await till(() => N.F.length, 110))) { bad('друг не пришёл: ' + N.err); return end(); }
  await w(1500); tell({ qa: 1 }); await see('qa', 1); if (H) await w(500); N.ready(); if (!(await till(() => N.on && g.st == 'race', 45))) { bad('гонка не началась: ' + g.st); return end(); } await w(2500);
  const all = new Set(); for (const L of SO.H.values()) for (const q of L) all.add(q); const L = [...all], pick = f => L.filter(q => !q.st && !q.sw && f(q) && Math.hypot(q.x - P.x, q.z - P.z) > 900).sort((a, b) => a.x - b.x || a.z - b.z);
  const K = SO.KIND, Q = [pick(q => q.k === (K.lamp && L.some(p => p.k === K.lamp) ? K.lamp : K.hut))[3], pick(q => q.t && q.D)[5]], S = SO.E.S[0].filter(s => s.ok && Math.hypot(s.x - P.x, s.z - P.z) > 900)[10]; const T = [...Q, S].filter(Boolean);
  if (H) { const v = P.speed, put = T.map(q => [+q.x.toFixed(1), +q.z.toFixed(1)]); for (const q of T) SO.brk(q, { me: 1, vx: 12, vz: 20 }, 23, 9, { nx: 0.5, nz: 0.86, over: 0 }); await w(300); yes('хозяин сломал три вещи', T.every(q => q.st)); tell({ ph: put }); yes('гость увидел', await see('ph2', 'да', 30), F()?.fp?.ph2); say('скорость хозяина до и после: ' + v.toFixed(1) + ' и ' + P.speed.toFixed(1)); }
  else { const r = await till(() => Array.isArray(F()?.fp?.ph), 40); yes('хозяин прислал список', r); const at = p => T.concat(L, ...SO.E.S.map(s => s.filter(Boolean))).find(q => Math.hypot(q.x - p[0], q.z - p[1]) < 0.6 && (q.st || q.t || q.ref || q.i != null)); const got = await till(() => (F().fp.ph || []).every(p => at(p)?.st), 15); yes('у гостя упало то же самое', got, (F().fp.ph || []).map(p => at(p)?.st)); say(`едет ${P.speed.toFixed(1)} м/с, сломано у себя ${SO.n}`); tell({ ph2: got ? 'да' : 'нет' }); }
  await w(1500); return end();
})();
