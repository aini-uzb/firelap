// Сколько стоит кадр на лёгких ступенях картинки: по нему прикидываем слабые ноутбуки. args: "время суток;ступени через запятую;секунд". Качество 0 или 1 заранее ставит setmap.js
(async () => {
  const g = __g, [tod, lv, sec] = (window.__args || '0;2,4,6,7;5').split(';'), w = t => new Promise(q => setTimeout(q, t)), PF = g.PF, R = {}, F = PF.gpu.bind(PF), S = { on: 0, d: [], c: [], g: [] };
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.95;
  PF.frame = (raw, cpu) => { if (S.on) { S.d.push(raw * 1000); S.c.push(cpu); } }; PF.gpu = ms => { if (S.on) S.g.push(ms); F(ms); };
  const av = a => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0), f1 = v => +v.toFixed(2);
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
  for (const l of lv.split(',')) { PF.start(+l, 1); await w(900); S.d = []; S.c = []; S.g = []; S.on = 1; const e = performance.now() + sec * 1000; let n = 0; while (performance.now() < e) { await w(900); g.P.arm = [[0, 6, 11, 2, 1][n++ % 5]]; g.AR.fire(g.P, 0); } S.on = 0; const rt = g.post.rt; await snap(`check/shots/weak_${g.OPT.q}_${l}.jpg`); R['ступень ' + l] = `карта ${f1(av(S.g))} мс, процессор ${f1(av(S.c))} мс, рисуем ${rt?.width}x${rt?.height}`; }
  return { ok: true, качество: g.OPT.q, ...R };
})();
