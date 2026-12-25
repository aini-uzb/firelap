// Честный замер скорости в настоящей гонке. args: "времена суток, напр. 0123;секунд на каждое;уровень картинки (0 = полный, a = автомат);номер машины;имя профиля процессора, если нужен;погода 0..2"
// Запускать одну, с ключами --front --size=1920x1080 и при свободной видеокарте
(async () => {
  const g = __g, [tods, sec, lv, car, pr, wet] = (window.__args || '0123;8;0;0').split(';'), w = t => new Promise(q => setTimeout(q, t)), R = {}, PF = g.PF;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.95;
  const F = PF.frame.bind(PF), G = PF.gpu.bind(PF), S = { on: 0, d: [], c: [], g: [] };
  PF.frame = (raw, cpu, t) => { if (S.on) { S.d.push(raw * 1000); S.c.push(cpu); } if (lv == 'a') F(raw, cpu, t); };
  PF.gpu = ms => { if (S.on) S.g.push(ms); G(ms); };
  const av = a => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0), pc = (a, k) => (a.length ? [...a].sort((p, q) => p - q)[Math.min(a.length - 1, Math.floor(a.length * k))] : 0), f1 = v => +v.toFixed(1);
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.OPT.wet = +(wet || 0); g.pickCar(+(car || 0)); g.start(); g.setCur(null); g.todSet();
    for (let i = 0; i < 60 * 5; i++) g.advance(1 / 60);
    if (lv != 'a') PF.start(+lv, 0);
    await w(1200);
    if (pr) await snap('prof:start');
    S.d = []; S.c = []; S.g = []; S.on = 1;
    const e = performance.now() + sec * 1000; let n = 0;
    while (performance.now() < e) { await w(900); g.P.arm = [[0, 6, 11, 2, 1, 7, 12][n++ % 7]]; g.AR.fire(g.P, 0); }
    S.on = 0;
    if (pr) await snap('prof:' + pr + t);
    R['время ' + t + (+wet ? ' погода ' + wet : '')] = { кадров: Math.round(1000 / av(S.d)), хуже1: Math.round(1000 / pc(S.d, 0.99)), карта: f1(av(S.g)), карта95: f1(pc(S.g, 0.95)), процессор: f1(av(S.c)), процессор95: f1(pc(S.c, 0.95)), уровень: PF.q + '/' + PF.c, вызовов: g.r.info.render.calls, треуг: Math.round(g.r.info.render.triangles / 1000) + 'т', экран: g.r.domElement.width + 'x' + g.r.domElement.height };
  }
  return { ok: true, ...R };
})();
