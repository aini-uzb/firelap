// «Легенды» и трамплины: всегда ли сворачивают на короткие пути, появляются ли в 200 м сзади, если я далеко, не едут ли друг сквозь друга; снимки свечения трамплинов.
// args: "уровень;секунд;снимки 1/0"
(async () => {
  const { g, w, run, say, end, args } = (await import('./check/qa_lib.js')).qa(), T = g.trk; window.__noin = 1; g.OPT.kc = 0; g.OPT.rv = 7; g.OPT.laps = 5; g.OPT.wet = 0;
  const lv = +(args[0] ?? 3), S = +args[1] || 100, F = {};
  window.__auto = 0.9; g.OPT.lvl = lv; g.OPT.mode = 0; g.setCur(null); g.start(); run(14, () => g.st == 'race'); const P = g.P;
  const st = new Map(g.riv.map(c => [c, { s: c.s, rf: 0, dist: c.dist }])), by = (T.dia || []).map(() => [0, 0]), MI = [], lvName = c => c.name; let thru = 0, worst = 9; const TP = [], KD = {};
  const fast = i => { P.vx *= 1.0; }; void fast;
  for (let i = 0; i < S * 60; i++) {
    // первые две трети круга даю себе фору: раз в 25 секунд перескакиваю вперёд на 300 м
    if (i % 1500 == 900) { const v = P.speed, q = P.dist + 750; P.place(q, T.line[Math.floor((q % T.L) / T.ds) % T.N]); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.om?.fill(v / 0.362); P.gear = 4; P.speed = v; say(`${(i / 60).toFixed(0)} с: я прыгнул вперёд, до них ${g.riv.map(c => Math.round(P.dist - c.dist)).join(' ')}`); }
    g.advance(1 / 60);
    for (const c of g.riv) {
      const q = st.get(c), jump = c.dist - q.dist > 60 && !c.rf;
      if (jump) TP.push([(i / 60).toFixed(1), Math.round(P.dist - c.dist), Math.round(P.speed * 3.6), Math.round(c.v * 3.6)]);
      if (T.dia && !jump && !c.wr) {
        if (c.rf && !q.rf) by[T.dia.indexOf(c.rf.D)][0]++;
        else if (!c.rf && !q.rf) T.dia.forEach((D, k) => { const a = (D.s0 + 18) % T.L; if (q.s < a && c.s >= a && c.s - q.s < 40) { by[k][1]++; MI.push(`${lvName(c)} v${Math.round(c.v * 3.6)} d${c.d.toFixed(1)} надо ${D.d0} высота ${(c.air || 0).toFixed(2)} решил ${c.cut?.on}`); } });
      }
      q.s = c.s; q.rf = c.rf ? 1 : 0; q.dist = c.dist;
    }
    const L = g.riv.filter(c => !c.wr && !c.out && !(c.ghost > 0));
    for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) if (Math.abs(L[a].alt - L[b].alt) < 1.2) { const dx = L[a].x - L[b].x, dz = L[a].z - L[b].z, f = Math.abs(dx * Math.sin(L[a].yaw) + dz * Math.cos(L[a].yaw)), l = Math.abs(dx * Math.cos(L[a].yaw) - dz * Math.sin(L[a].yaw)); if (f < 3.6 && l < 1.5) { thru++; worst = Math.min(worst, l); const k = `${L[a].rf ? 'к' : 'д'}${L[b].rf ? 'к' : 'д'}`; (KD[k] ||= []).push(`${(i / 60).toFixed(1)}:${f.toFixed(1)}/${l.toFixed(1)} v${Math.round(L[a].v)}/${Math.round(L[b].v)}`); } }
    if (i % 600 == 599) say(`${(i + 1) / 60} с: до меня ${g.riv.map(c => (c.wr ? 'разбит' : Math.round(P.dist - c.dist) + (c.rf ? 'к' : ''))).join(' ')}, моя ${Math.round(P.speed * 3.6)} км/ч, место ${g.riv.filter(c => c.dist > P.dist).length + 1}`);
    if (i % 200 == 0) await w(0);
  }
  for (const k in KD) say(`${k}: ${KD[k].length} кадров; ${KD[k].filter((_, i) => i % 8 == 0).slice(0, 14).join('  ')}`); if (MI.length) say('мимо: ' + MI.slice(0, 12).join('; '));
  if (T.dia) say('короткие пути: ' + T.dia.map((D, k) => `${Math.round(D.s0)} м (${D.roof ? 'крыша' : 'проезд'}): свернули ${by[k][0]}, мимо ${by[k][1]}`).join('; '));
  say(`появились сзади (секунда, метров до меня, моя км/ч, его км/ч): ${TP.map(q => q.join('/')).join('  ')}`); say(`кадров, где машины соперников одна в другой: ${thru} (ближе всего ${worst.toFixed(1)} м вбок)`);
  if (+(args[2] ?? 1)) {
    window.__auto = 0; const kinds = [0, 1, 2].map(t => T.ramps.find(r => r.t == t)).filter(Boolean);
    for (const nt of [0, 1]) for (const r of kinds) for (const far of [17, 75]) {
      g.OPT.tod = nt ? 2 : 0; g.start(); run(14, () => g.st == 'race'); for (const c of g.riv) c.place(r.s + 900, 0); const q = r.s - far; P.place(q, r.d * (far > 40 ? 0.3 : 0.8)); g.cc && (g.cc.init = 0); g.advance(1 / 60); for (let k = 0; k < 20; k++) g.advance(1 / 60); g.draw(); await w(150); await snap(`check/shots/leg_${g.OPT.map}${r.t}_${nt}${far > 40 ? 'f' : ''}.png`);
    }
  }
  return end();
})();
