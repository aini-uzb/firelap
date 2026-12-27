// Соперники: едут ли разумно. args: уровни через запятую;секунды;номер режима. Лес: сначала setmap.js с тем же именем части и args=1
(async () => {
  const { g, $, w, say, bad, is, yes, run, end, args, get, put } = (await import('./check/qa_lib.js')).qa();
  // пятое число: прокачка своей машины 0..8. Шестое: жать нитро, пока есть. «2;80;0;1.12;8;1» это быстрый живой гонщик на полностью прокачанной машине
  window.__noin = 1; window.__auto = +args[3] || 0.98; g.OPT.kc = 0; g.OPT.laps = 5; g.OPT.rv = 7; if (args[4]) { const U = {}; for (const [k] of g.UPS || (await import('./modes.js')).UPS) U[k] = +args[4]; const E = get('ups', {}); E[g.CARS[g.OPT.car].id] = U; put('ups', E); g.UX?.tune?.(); } if (+args[5]) window.__nos = 1; const T = g.trk, S = +args[1] || 120, city = !!T.free;
  say((city ? 'город' : 'лес') + ', трасса ' + Math.round(T.L) + ' м'); const sum = [];
  for (const lvl of (args[0] || '0,1,2,3').split(',').map(Number)) {
    g.OPT.lvl = lvl; g.OPT.mode = +args[2] || 0; g.setCur(null); g.start(); run(14, () => g.st == 'race');
    let shots = 0, hitMe = 0, over = 0, lead = 0, n = 0, wall = 0, near = 0, inside = 0, lost = 0; const stuck = new Map(), long = [], vv = g.riv.map(() => 0), vm = g.riv.map(() => 0), act = g.AR.hk.shot, sh0 = g.AR.hk.shot; g.AR.hk.shot = function (c, ...a) { if (c !== g.P) shots++; return sh0.call(this, c, ...a); };
    const cm = g.AR.hk.hit; g.AR.hk.hit = function (c, k, by, p) { if (c === g.P && by !== g.P) hitMe++; return cm.call(this, c, k, by, p); };
    let me0 = 0, gapS = 0, front = 0, V0 = 0; let ord = null; const t = run(S, () => {
      n++; if (n % 6) return g.st == 'finish'; const R = g.riv.filter(c => !c.wr && !c.out);
      for (const c of R) { const i = g.riv.indexOf(c); vv[i] += c.v; vm[i]++; if (c.v < 3) { const q = (stuck.get(c) || 0) + 0.1; stuck.set(c, q); if (Math.abs(q - 4) < 0.05) long.push(`${c.name} стоит на ${Math.round(c.s)}, вбок ${c.d.toFixed(1)}`); } else stuck.set(c, 0); if (Math.abs(c.d) > 13) wall++; if (city && T.push && !c.rf && !(c.alt > 1)) { const p = T.push(c.x, c.z, 0.5, c.alt || 0); if (p && Math.hypot(p[2] || 0) > 0.45) inside++; } if (!Number.isFinite(c.x + c.z + c.v)) bad('NaN у ' + c.name); }
      for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) { const D = Math.hypot(R[a].x - R[b].x, R[a].z - R[b].z); if (D < 1.3 && !(R[a].ghost > 0) && !(R[b].ghost > 0)) { near++; } }
      { const b = Math.max(...g.riv.map(c => c.dist)); me0++; V0 += g.P.speed; if (g.P.dist > b) front++; gapS += g.P.dist - b; } const o = [g.P, ...g.riv].sort((a, b) => b.dist - a.dist).map(c => c.name).join(); if (ord && ord != o) over++; ord = o; if (o.startsWith('Ты')) lead++; return g.st == 'finish';
    });
    g.AR.hk.shot = sh0; g.AR.hk.hit = cm; const D = g.riv.map(c => c.dist), sp = vv.map((v, i) => Math.round((v / Math.max(1, vm[i])) * 3.6)), me = [g.P, ...g.riv].sort((a, b) => b.dist - a.dist).indexOf(g.P) + 1;
    say(`уровень ${lvl}: за ${t.toFixed(0)} с я проехал ${Math.round(g.P.dist)} м (место ${me}, впереди всех ${Math.round(lead / (n / 6) * 100)}% времени, аварий ${g.RUN.wrecks}); первый ${Math.round(Math.max(...D))}, последний ${Math.round(Math.min(...D))}, средняя ${sp.join('/')} км/ч; выстрелов ${shots}, в меня попали ${hitMe}, обгонов ${over}, сбито мной ${g.RUN.kill}; моя средняя ${Math.round(V0 / me0 * 3.6)} км/ч, отрыв от лучшего соперника в среднем ${Math.round(gapS / me0)} м, в конце ${Math.round(g.P.dist - Math.max(...D))} м`);
    sum.push([Math.max(...D), shots]); if (long.length) bad('стоят: ' + long.join('; ')); if (inside) say(`внутри твёрдого ${inside} раз по 0,1 с`); if (near > 3) say(`машина в машине ${near} раз по 0,1 с`); if (!shots && lvl) bad('соперники не стреляют');
    if (Math.max(...D) - Math.min(...D) > 1800) say('растянулись на ' + Math.round(Math.max(...D) - Math.min(...D)) + ' м');
  }
  if (sum.length > 2) { yes('чем выше уровень, тем дальше уезжает лидер', sum.at(-1)[0] > sum[0][0], sum); yes('стреляют на всех уровнях', Math.min(...sum.map(q => q[1])) > S / 6, sum); /* легенды стреляют реже, но точнее и чаще в тебя: меткость и выстрелы в тебя по уровням меряют tools/phys/metko.mjs и race.mjs */ }
  return end();
})();
