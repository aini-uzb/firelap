// Равные шансы: игрок (автопилот по той же идеальной линии) и соперники одного уровня прокачки. Скорость на прямой, разгон, урон, стрельба, прокачка.
// args: "уровни;секунд;прокачка игрока 0..8"
(async () => {
  const { g, w, run, say, end, args, put } = (await import('./check/qa_lib.js')).qa(), T = g.trk; window.__noin = 1; g.OPT.kc = 0; g.OPT.rv = 7; g.OPT.laps = 5; g.OPT.wet = 0;
  const S = +args[1] || 90, u = +(args[2] ?? 8);
  for (const lv of (args[0] || '1,2').split(',').map(Number)) {
    window.__auto = 0.98; g.OPT.lvl = lv; g.OPT.mode = 0; g.setCur(null); g.start(); run(14, () => g.st == 'race'); const P = g.P;
    const mine = g.ride ? g.ride(() => u, () => 0) : null; if (mine) Object.assign(P, mine); const H = {}, R = { shot: 0, me: 0, hitMe: 0, hitR: 0, deadMe: 0, deadR: 0, near: 0 }, hk = g.AR.hk, h0 = hk.hit, s0 = hk.shot;
    hk.hit = function (c, k, by, p) { if (c === P) R.hitMe++; else R.hitR++; H[p?.vk ?? k] = (H[p?.vk ?? k] || 0) + 1; return h0.call(this, c, k, by, p); }; hk.shot = function (c, ...a) { c === P ? R.me++ : R.shot++; return s0.call(this, c, ...a); };
    const top = [0, 0], wr = new Set(), G = []; let w0 = 0, sim = 0, burst = 0, last = -9;
    for (let i = 0; i < S * 60; i++) { g.advance(1 / 60); top[0] = Math.max(top[0], P.speed); for (const c of g.riv) { top[1] = Math.max(top[1], c.speed); if (c.wr && !wr.has(c)) { wr.add(c); R.deadR++; } else if (!c.wr) wr.delete(c); } if (P.wr && !w0) R.deadMe++; w0 = P.wr ? 1 : 0;
      if (i % 60 == 0) { const q = g.riv.map(c => c.dist - P.dist).sort((a, b) => b - a); G.push(Math.round(q[0])); if (Math.abs(q.reduce((a, v) => (Math.abs(v) < Math.abs(a) ? v : a), 1e9)) < 60) R.near++; } if (i % 200 == 0) await w(0); }
    hk.hit = h0; hk.shot = s0; const c = g.riv[0];
    say(`уровень ${lv}, моя прокачка ${u}: я ${Math.round(P.dist / S * 3.6)} км/ч, они ${g.riv.map(c => Math.round((c.dist) / S * 3.6)).join('/')}; макс ${top.map(v => Math.round(v * 3.6)).join(' и ')}; лучший впереди меня каждые 10 с: ${G.filter((_, i) => i % 10 == 9).join(',')}; рядом кто-то ${Math.round(R.near / S * 100)}% времени; в минуту: выстрелов у них ${(R.shot / S * 60).toFixed(0)}, у меня ${(R.me / S * 60).toFixed(0)}, попали в меня ${(R.hitMe / S * 60).toFixed(1)}, в них ${(R.hitR / S * 60).toFixed(1)}, сбили меня ${(R.deadMe / S * 60).toFixed(1)}, их ${(R.deadR / S * 60).toFixed(1)}; чем ${JSON.stringify(H)}`);
    say('прокачка: ' + g.riv.map(c => Object.values(c.up || {}).join('')).join(' ')); say(`мотор я ${P.power?.toFixed(2)} он ${c.pw?.toFixed(2)}, воздух ${P.drag?.toFixed(2)} и ${c.dragK?.toFixed(2)}, броня ${P.tough?.toFixed(2)} и ${c.tough?.toFixed(2)}`);
    g.draw(); await w(200); await snap(`check/shots/eq_${lv}.png`);
  }
  return end();
})();
