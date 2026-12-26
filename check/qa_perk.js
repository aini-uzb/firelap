// Изюминки машин (game/perk.js): у каждой машины умение срабатывает, перезаряжается и ничего не ломает; высота прыжка, прибавка рывка, шаг вбок числами.
// Соперники тоже ими пользуются. args: какие части через запятую: all, riv, bars; коды машин через пробел (пусто: все)
(async () => {
  const { g, w, say, bad, yes, run, end, args } = (await import('./check/qa_lib.js')).qa(), { PERK, kindOf } = await import('./perk.js');
  const raf = window.requestAnimationFrame, part = (args[0] || 'all,riv,bars').split(','), P = g.P;
  window.__noin = 1; window.__auto = 0.9; g.OPT.kc = 0; g.OPT.mode = 0; g.OPT.lvl = 3; g.OPT.rv = 7; g.OPT.arm = 1; g.OPT.laps = 3; g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id);
  const L = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off && (!args[1] || args[1].split(' ').includes(c.id)));
  yes('изюминка есть у каждой машины, имена разные', L.every(([c]) => PERK[c.id]) && new Set(L.map(([c]) => PERK[c.id]?.n)).size == L.length, L.filter(([c]) => !PERK[c.id]).map(([c]) => c.id));
  if (part.includes('bars')) {
    // на полной прокачке характеристики машин остаются разными
    const U = g.upOf, B = L.map(([c]) => (g.pickCar(g.CARS.indexOf(c)), g.MENU.stBars(c, () => 8))), eq = new Set(B.map(b => b.map(Math.round).join())).size;
    yes('на полной прокачке числа у всех разные', eq == L.length, eq + ' из ' + L.length); say('например: ' + L.slice(0, 6).map(([c], i) => c.name + ' ' + B[i].map(Math.round).join('/')).join('; '));
  }
  if (part.includes('all')) {
    const B = [], rows = []; g.OPT.rv = 1;
    for (const [c, i] of L) {
      if (!(await g.need(i))) { B.push(c.id + ' не загрузилась'); continue; }
      window.requestAnimationFrame = () => 0; g.pickCar(i); g.setCur(null); g.start(); g.setCur(null); run(14, () => g.st == 'race');
      const p = P.pk; if (!p) { B.push(c.id + ' без изюминки'); continue; }
      const b0 = [P.gripK, P.ram]; run(5); P.wr = null; P.arm = []; P.dmg = 0.5; P.nos = 0.2; P.pkC = 0; P.emp = 0;
      const n0 = P.nos, v0 = Math.hypot(P.vx, P.vz), r = g.PKS.go(P), nn = P.nos - n0, hl = 0.5 - P.dmg; if (!r) { B.push(c.id + ' не сработала'); continue; }
      let h = 0, v = 0; run((p.dash ? p.dash[1] + (p.dash[2] || 0) : 0.4) + 0.8, () => { h = Math.max(h, P.air > 0.05 ? P.alt : 0); v = Math.max(v, Math.hypot(P.vx, P.vz) - v0); return false; });
      if (p.hop && !(h > 0.8 && h < 4.5)) B.push(c.id + ' прыжок ' + h.toFixed(2)); if (p.dash && !p.hop && !(v > 2)) B.push(c.id + ' рывок ' + v.toFixed(1));
      if (![P.x, P.z, P.vx, P.vz, P.gripK, P.ram, P.tough, P.nos, P.alt].every(isFinite)) B.push(c.id + ' не число');
      run(10); if (Math.abs(P.gripK / b0[0] - 1) > 1e-3 || Math.abs(P.ram / b0[1] - 1) > 1e-3) B.push(`${c.id} не вернулось: держак ${b0[0].toFixed(3)} ${P.gripK.toFixed(3)}, таран ${b0[1]} ${P.ram}`);
      rows.push(`${c.id} ${p.n}: ${kindOf(p)}${p.hop ? ', высота ' + h.toFixed(1) + ' м' : ''}${p.dash ? ', скорость ' + Math.round(v0 * 3.6) + ' и ещё +' + Math.round(v * 3.6) + ' км/ч' : ''}${p.nos ? ', нитро +' + Math.round(nn * 100) + ' %' : ''}${p.heal ? ', здоровье +' + Math.round(hl * 100) + ' %' : ''}`);
      window.requestAnimationFrame = raf; await w(0);
    }
    yes('умения срабатывают и проходят', !B.length, B.join('; ')); rows.forEach(r => say(r)); g.OPT.rv = 7;
  }
  if (part.includes('riv')) {
    window.requestAnimationFrame = () => 0; const n = {}, go = g.PKS.go; g.PKS.go = function (c) { const r = go.call(this, c); if (r && c !== P) n[c.pk.n] = (n[c.pk.n] || 0) + 1; return r; };
    g.setCur(null); g.start(); g.setCur(null); run(14, () => g.st == 'race'); run(70); g.PKS.go = go;
    const s = Object.values(n).reduce((a, b) => a + b, 0); yes('легенды жмут свои умения', s > 5, s); say(s + ' раз за 70 с: ' + Object.entries(n).map(q => q.join(' ')).join(', ') + '. Машины: ' + g.riv.map(c => c.pk?.n || 'нет').join(', '));
    if (!g.riv.every(c => [c.x, c.z, c.v, c.alt, c.dist].every(isFinite))) bad('у соперника не число');
    window.requestAnimationFrame = raf;
  }
  if (part.includes('fit')) {
    // гараж: у каждой машины левая плашка кончается выше строки поиска
    window.requestAnimationFrame = raf; g.toMenu?.(); g.MENU.open('car'); await w(1500); const B = []; let mx = 0, top = 0;
    for (const c of g.CARS.filter(c => !c.off)) { g.OPT.car = g.CARS.indexOf(c); g.setCur(null); g.MENU.cars(); await w(30); const p = document.querySelector('.x-page[data-p="car"] .g-id').getBoundingClientRect(); top = document.querySelector('.g-band .x-stats').getBoundingClientRect().top; mx = Math.max(mx, p.bottom); if (p.bottom > top - 2) B.push(c.id + ' ' + Math.round(p.bottom - top)); }
    yes('имя и изюминка не заходят на полоски', !B.length, B.join(', ')); say(`самый низ ${Math.round(mx)} из ${Math.round(top)}`);
  }
  if (part.includes('look')) {
    // снимки: гараж, прыжок, дым, щит и готовый значок в гонке (check/shots/pk_*.png)
    const car = async id => { const i = g.CARS.findIndex(c => c.id == id); await g.need(i); g.pickCar(i); };
    window.requestAnimationFrame = raf; for (const id of ['delor', 'agera', 'z240', 'C']) { await car(id); g.toMenu?.(); g.MENU.open('car'); await w(2500); await snap(`check/shots/pk_garage_${id}.png`); }
    g.OPT.tod = 0; g.OPT.rv = 3;
    for (const [id, t] of [['afsona', 0.75], ['demon', 0.5], ['gt3', 0.5]]) {
      window.requestAnimationFrame = raf; await car(id); window.requestAnimationFrame = () => 0; g.setCur(null); g.start(); run(14, () => g.st == 'race'); run(7); P.wr = null; P.dmg = 0; P.arm = [0, 5, 2]; P.pkC = 0; g.advance(1 / 60);
      if (id == 'gt3') { await w(500); g.draw(); await snap('check/shots/pk_ready.png'); } yes(id + ' сработала', g.PKS.go(P)); run(t); await w(120); g.draw(); await snap(`check/shots/pk_${id}.png`);
    }
    window.requestAnimationFrame = raf;
  }
  return end();
})();
