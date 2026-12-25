// Дракон назад: кто где по времени
(async () => { const g = __g, A = g.AR, P = g.P, out = []; window.__noin = 1; localStorage.setItem('pk_tut1', '1'); g.OPT.mode = 0; g.start(); for (let i = 0; i < 60 * 9 && g.st != 'race'; i++) g.advance(1 / 60);
  for (const c of g.riv) { c.arm = []; c.fcd = 999; }
  P.place(1500, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.ghost = 0;
  g.riv.forEach((q, j) => { q.ghost = 0; q.dmg = 0; q.wr = 0; if (j < 4) { q.place(1500 - (26 + j * 24), [-3, 3, 0, 4][j]); q.v = 45; } else q.place(1500 + 900 + j * 40, 0); }); g.advance(1 / 60); P.arm = [15]; A.fire(P, 1);
  for (let i = 0; i < 60 * 4 && A.drg.length; i++) { g.riv.forEach(q => (q.arm = [])); g.advance(1 / 60); const d = A.drg[0]; if (d && i % 6 == 0) out.push(`${(i / 60).toFixed(1)} h ${d.h.toFixed(2)} v ${d.v.toFixed(0)} did ${d.did.size} ov ${d.ov} ${d.bq ? 'bq' : ''} цель ${g.riv.indexOf(d.tg)} | ` + g.riv.slice(0, 4).map(o => { const dx = o.x - d.x, dz = o.z - d.z; return Math.round(Math.hypot(dx, dz)) + (o.wr ? 'x' : '') + ' dy' + (((o.y||0)+0.9-d.y)).toFixed(1); }).join(' , ')); }
  return out; })();
