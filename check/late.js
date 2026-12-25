// Игрок стоит на месте, соперники финишировали: заезд сам заканчивается последним местом. args: номер режима (0 гонка, 5 дуэль)
(async () => {
  const g = __g, m = +(window.__args || 0); localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1;
  g.setCur(null); g.OPT.mode = m; g.OPT.laps = 1; g.start(); g.setCur(null); for (let i = 0; i < 60 * 9; i++) g.advance(1 / 60);
  for (const c of g.riv) c.dist = g.trk.L + 5; let t = 0; for (; t < 60 * 60 && g.st == 'race'; t++) g.advance(1 / 60);
  const ok = g.st == 'finish' && t > 60 * 35 && t < 60 * 45; return { ok, секунд: +(t / 60).toFixed(1), состояние: g.st, итог: g.fin?.t ?? null, звёзд: g.fin?.s ?? null };
})();
