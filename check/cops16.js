// Погоня: экипажи и правда гонят, стреляют, зажимают, ставят шипы и не застревают. args: "уровни;секунд;машина;снимки 1/0;умение автопилота"
(async () => {
  const { g, w, say, bad, yes, end, args } = (await import('./check/qa_lib.js')).qa(), P = g.P, T = P.T; window.__noin = 1; const [lvs = '0 1 2 3', sec = 110, car = 'C', pic = 0, au = 0.93] = args; g.OPT.kc = 0; g.OPT.wet = 0; g.OPT.tr = 1;
  const raf = window.requestAnimationFrame, wr = g => (g > T.L / 2 ? g - T.L : g < -T.L / 2 ? g + T.L : g), i = g.CARS.findIndex(c => c.id == car); await g.need(i); g.pickCar(i);
  for (const lv of lvs.split(' ').map(Number)) {
    g.setCur(null); g.OPT.mode = 6; g.OPT.lvl = lv; g.OPT.tod = pic ? 2 : 0; g.start(); g.setCur(null); if (pic) g.todSet(); window.__auto = +au; window.requestAnimationFrame = () => 0;
    const PO = g.PO, S = { near: 0, front: 0, t: 0, stuck: 0, loss: [], who: [], v: 0, cv: 0, bh: 0, box: 0, hitB: 0, roles: {} }; let lives = g.RUN.lives, cam = 0, dead = false, sh = new Set();
    if (lv == +lvs.split(' ')[0]) { yes('погоня началась', g.riv.every(c => c.hunt) && PO.on); say('экипажей ' + g.riv.length + ', снимать ' + pic); }
    for (let n = 0; n < sec * 60 && !dead; n++) {
      if (g.RUN.lives <= 1) g.RUN.lives = 9; const l0 = g.RUN.lives, d0 = P.dmg; g.advance(1 / 60); if (g.st != 'race' && g.st != 'count') { if (S.t > 20) dead = true; continue; } if (!(g.RUN.left < 119.9)) continue;
      g.RUN.left = Math.max(g.RUN.left, 30); S.t += 1 / 60; S.v += P.speed / 60; const A = g.riv.filter(c => !c.wr); if (P.wr && !S.w) { S.w = 1; S.loss.push(Math.round(S.t)); S.who.push((document.querySelector('#dead')?.textContent || '').replace(/\s+/g, ' ').slice(0, 60)); } if (!P.wr) S.w = 0;
      if (A.some(c => Math.hypot(c.x - P.x, c.z - P.z) < 16)) S.near += 1 / 60; if (A.some(c => wr(c.s - P.s) > 4 && wr(c.s - P.s) < 60)) S.front += 1 / 60; if (PO.box > 0) S.box += 1 / 60;
      for (const c of A) { S.roles[c.role] = (S.roles[c.role] || 0) + 1 / 60; if (c.v < 4 && P.speed > 15) S.stuck += 1 / 60; if (!isFinite(c.x + c.d + c.v)) { bad('не число у ' + c.name); dead = true; } }
      if (pic) for (const [k, ok] of [['cep', PO.belts.some(b => b.crew && wr(b.s - P.s) > 14 && wr(b.s - P.s) < 30)], ['box', PO.box > 0.6 && A.filter(c => Math.hypot(c.x - P.x, c.z - P.z) < 12).length > 1], ['bok', A.filter(c => Math.hypot(c.x - P.x, c.z - P.z) < 9).length > 1], ['probito', P.flat > 2]]) if (ok && !sh.has(k)) { sh.add(k); window.requestAnimationFrame = raf; g.draw?.(); await w(60); await snap(`check/shots/cop_${lv}_${k}.png`); window.requestAnimationFrame = () => 0; }
    }
    say(`уровень ${lv}: ${Math.round(S.t)} с, я ${Math.round((S.v / S.t) * 3.6)} км/ч, разбит ${S.loss.length} раз (${S.loss.join(', ')} с), рядом ${Math.round((S.near / S.t) * 100)}%, впереди меня ${Math.round((S.front / S.t) * 100)}%, застревали ${S.stuck.toFixed(1)} с, коробок ${PO.boxes} (${S.box.toFixed(0)} с), выстрелов ${PO.shots}, сброшено ${PO.drops}, шипы: наехал ${PO.hits}, объехал ${PO.past}`); if (S.who.length) say('  кто: ' + S.who.join(' | '));
    if (S.stuck > S.t * 0.04) bad('экипажи застревают'); if (S.near < S.t * 0.25) bad('экипажи далеко'); window.requestAnimationFrame = raf;
  }
  return end();
})();
