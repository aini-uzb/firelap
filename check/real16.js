// Характеристики на деле: разгон с места и максимум каждой машины на прямой, заводская и полностью прокачанная. args: "машины или all"
(async () => {
  const { g, say, bad, end, args } = (await import('./check/qa_lib.js')).qa(), P = g.P, T = P.T; window.__noin = 1; const L = g.CARS.filter(c => !c.off && (!args[0] || args[0] == 'all' || args[0].split(' ').includes(c.id)));
  let n0 = 0, at = 0; for (let i = 0; i < T.N; i += 8) { let n = 0; while (n < T.N && Math.abs(T.lk[(i + n) % T.N]) < 0.0007) n++; if (n > n0) (n0 = n), (at = i); }
  const s0 = at * T.ds + 6, len = n0 * T.ds - 30; say(`прямая ${Math.round(len)} м`); if (len < 80) return bad('прямой нет'), end();
  const out = [];
  for (const c of L) for (const up of [0, 1]) {
    const S = new P.constructor(T); S.me = 1; Object.assign(S, g.ride(() => (up ? 8 : 0), () => 0, c.ph, c.id, up ? g.fxNow?.(c, null) ?? null : null)); S.place(s0, 0);
    let t = 0, h = 0, h2 = 0, m = 0, base = 0; const I = { th: 1, br: 0, st: 0, hb: 0 };
    for (; t < 22; t += 1 / 120) { S.step(1 / 120, I); const f = S.f; I.st = Math.max(-0.4, Math.min(0.4, -S.d * 0.02)); if (!h && S.speed > 27.78) h = t; if (!h2 && S.speed > 55.56) h2 = t; m = Math.max(m, S.speed); if (S.dist - s0 > len) { const u = S.speed, k = { gear: S.gear, rpm: S.rpm, thr: S.thr, om: [...S.om] }; S.place(s0, 0); S.vx = Math.sin(S.yaw) * u; S.vz = Math.cos(S.yaw) * u; S.speed = u; Object.assign(S, { gear: k.gear, rpm: k.rpm, thr: k.thr }); k.om.forEach((q, i) => (S.om[i] = q)); } }
    out.push([c.id, up, h, h2, m * 3.6]);
  }
  for (const [id, up, h, h2, m] of out) { const R = g.CARS.find(c => c.id == id).rl; say(`${id.padEnd(8)} ${up ? 'полная' : 'завод '}  до сотни ${h.toFixed(2)}  до 200 ${h2 ? h2.toFixed(1) : '—'}  максимум ${Math.round(m)}   в жизни ${R[2]} / ${R[3]}`); if (!h || !isFinite(m)) bad(id + ' не набрала сотню'); }
  return end();
})();
