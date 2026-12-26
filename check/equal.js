// Равные шансы: игрок (автопилот по той же идеальной линии) и соперники одного уровня прокачки. Скорость на прямой, разгон, урон, стрельба, прокачка.
// args: "уровни;секунд;прокачка игрока 0..8"
(async () => {
  const { g, w, run, say, end, args, put } = (await import('./check/qa_lib.js')).qa(), T = g.trk; window.__noin = 1; g.OPT.kc = 0; g.OPT.rv = 7; g.OPT.laps = 5; g.OPT.wet = 0;
  const S = +args[1] || 90, u = +(args[2] ?? 8);
  for (const lv of (args[0] || '1,2').split(',').map(Number)) {
    window.__auto = 0.98; g.OPT.lvl = lv; g.OPT.mode = 0; g.setCur(null); g.start(); run(14, () => g.st == 'race'); const P = g.P;
    const mine = g.ride ? g.ride(() => u, () => 0) : null; if (mine) Object.assign(P, mine); const H = {}, R = { shot: 0, me: 0, hitMe: 0, hitR: 0, deadMe: 0, deadR: 0, near: 0 }, hk = g.AR.hk, h0 = hk.hit, s0 = hk.shot;
    hk.hit = function (c, k, by, p) { if (c === P) R.hitMe++; else R.hitR++; H[p?.vk ?? k] = (H[p?.vk ?? k] || 0) + 1; return h0.call(this, c, k, by, p); }; hk.shot = function (c, ...a) { c === P ? R.me++ : R.shot++; return s0.call(this, c, ...a); };
    // точность: каждый снаряд, пущенный в меня, попал, промахнулся или опоздал (я уже разбит)
    const A = { n: 0, hit: 0, late: 0, back: 0, bh: 0 }, fly = new Set(), l0 = g.AR.launch; g.AR.launch = function (c, k, tg, back, ...z) { const p = l0.call(this, c, k, tg, back, ...z); if (tg === P && !c.me) (fly.add(p), (p.bk_ = back)); return p; };
    const h1 = hk.hit; hk.hit = function (c, k, by, p) { if (c === P && p) p.ok_ = 1; return h1.call(this, c, k, by, p); }; const b1 = hk.block; hk.block = function (c, k) { if (c === P) for (const p of fly) if (Math.hypot(p.x - P.x, p.z - P.z) < 9) p.ok_ = 1; return b1.call(this, c, k); };
    const count = () => { for (const p of fly) if (!g.AR.shots.includes(p)) { fly.delete(p); if (p.ok_) (A.n++, A.hit++, p.bk_ && (A.back++, A.bh++)); else if (P.wr || P.ghost > 0) A.late++; else (A.n++, p.bk_ && A.back++, (A.miss ||= []).push(`${p.k}${p.bk_ ? 'н' : 'в'} точный:${p.win} вёл:${p.fr} жить:${(p.l ?? 0).toFixed(1)} до меня:${Math.round(Math.hypot(p.x - P.x, p.z - P.z))} цель:${p.tg === P}`)); } };
    const top = [0, 0], wr = new Set(), G = []; let w0 = 0, sim = 0, burst = 0, last = -9;
    for (let i = 0; i < S * 60; i++) { g.advance(1 / 60); count(); top[0] = Math.max(top[0], P.speed); for (const c of g.riv) { top[1] = Math.max(top[1], c.speed); if (c.wr && !wr.has(c)) { wr.add(c); R.deadR++; } else if (!c.wr) wr.delete(c); } if (P.wr && !w0) R.deadMe++; w0 = P.wr ? 1 : 0;
      if (i % 60 == 0) { const q = g.riv.map(c => c.dist - P.dist).sort((a, b) => b - a); G.push(Math.round(q[0])); if (Math.abs(q.reduce((a, v) => (Math.abs(v) < Math.abs(a) ? v : a), 1e9)) < 60) R.near++; } if (i % 200 == 0) await w(0); }
    hk.hit = h0; hk.shot = s0; hk.block = b1; g.AR.launch = l0; say(`точность по мне: ${A.hit} из ${A.n} (${Math.round((A.hit / Math.max(1, A.n)) * 100)}%), назад ${A.bh} из ${A.back}, опоздало ${A.late}; мимо: ${(A.miss || []).join(' | ')}`); const c = g.riv[0];
    say(`уровень ${lv}, моя прокачка ${u}: я ${Math.round(P.dist / S * 3.6)} км/ч, они ${g.riv.map(c => Math.round((c.dist) / S * 3.6)).join('/')}; макс ${top.map(v => Math.round(v * 3.6)).join(' и ')}; лучший впереди меня каждые 10 с: ${G.filter((_, i) => i % 10 == 9).join(',')}; рядом кто-то ${Math.round(R.near / S * 100)}% времени; в минуту: выстрелов у них ${(R.shot / S * 60).toFixed(0)}, у меня ${(R.me / S * 60).toFixed(0)}, попали в меня ${(R.hitMe / S * 60).toFixed(1)}, в них ${(R.hitR / S * 60).toFixed(1)}, сбили меня ${(R.deadMe / S * 60).toFixed(1)}, их ${(R.deadR / S * 60).toFixed(1)}; чем ${JSON.stringify(H)}`);
    say('прокачка: ' + g.riv.map(c => Object.values(c.up || {}).join('')).join(' ')); say(`мотор я ${P.power?.toFixed(2)} он ${c.pw?.toFixed(2)}, воздух ${P.drag?.toFixed(2)} и ${c.dragK?.toFixed(2)}, броня ${P.tough?.toFixed(2)} и ${c.tough?.toFixed(2)}`);
    g.draw(); await w(200); await snap(`check/shots/eq_${lv}.png`);
  }
  return end();
})();
