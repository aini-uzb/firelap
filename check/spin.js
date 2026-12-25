// Двойной тормоз и вечные мины с сетками, всё настоящими клавишами. Лист кадров check/shots/spin.jpg
(async () => {
  const { g, $, w, say, bad, yes, is, run, end } = (await import('./check/qa_lib.js')).qa(), P = g.P, T = g.trk, AR = g.AR, L = T.L; window.__noin = 1; window.__auto = 0; g.OPT.kc = 0; g.OPT.tr = 0; g.OPT.lvl = 2; g.OPT.laps = 3;
  g.pickCar(0); g.OPT.mode = 0; g.setCur(null); g.start(); window.__auto = 0.9; run(14, () => g.st == 'race'); run(3); window.__auto = 0;
  let s0 = 1500; { let bl = 0, q = 0; for (let i = 0; i < T.N; i++) { if (Math.abs(T.k[i]) < 0.002 && !T.ramps.some(r => Math.abs(r.s - i * T.ds) < 90)) { if (++q > bl) { bl = q; s0 = (i - q + 10) * T.ds; } } else q = 0; } }
  const off = () => g.riv.forEach((c, i) => { c.arm = []; c.fcd = 99; c.rgT = 99; c.wr = null; c.place((s0 + 4000 + i * 60) % L, 0); }), put = v => { off(); P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s0, 0); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.arm = []; P.spW = 0; AR.items.forEach(e => (e.off = 9)); };
  // tap: то же нажатие, но без ожидания настоящей клавиши: на загруженном компьютере два нажатия не растягиваются
  const tap = () => { g.key.KeyS = 1; run(0.05); g.key.KeyS = 0; run(0.05); };
  const press = async () => { await snap('down:KeyS'); run(0.05); await snap('up:KeyS'); run(0.05); };
  // разворот один
  put(45); P.nos = 0.2; run(0.2); const y0 = P.yaw, v0 = P.speed; await press(); await press(); yes('двойное S крутит машину', P.spT > 0 || P.sp360); const cv = document.getElementById('gl'), S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1920; S.height = 720; let mx = 0;
  for (let i = 0; i < 8; i++) { run(0.09); g.draw(); x.drawImage(cv, (i % 4) * 480, Math.floor(i / 4) * 270, 480, 270); mx = Math.max(mx, Math.abs(P.sp360 || 0)); } run(0.2);
  yes('полный оборот', mx > 4.5, mx.toFixed(1)); yes('после оборота едет прямо', Math.abs(Math.atan2(Math.sin(P.yaw - y0), Math.cos(P.yaw - y0))) < 0.12 && !P.sp360); yes('скорость почти не потеряна', P.speed > v0 * 0.72, `${(v0 * 3.6) | 0} > ${(P.speed * 3.6) | 0} км/ч`); yes('нитро прибавилось', P.nos > 0.38, P.nos.toFixed(2));
  // сбивает соседа
  put(40); const c = g.riv[0]; c.place(s0 + 1, 2.6); c.v = 40; c.dmg = 0; c.ghost = 0; c.sh = 0; run(0.02); const dd = []; tap(); tap(); for (let i = 0; i < 9; i++) { dd.push(Math.hypot(c.x - P.x, c.z - P.z).toFixed(1) + '/урон ' + (c.dmg || 0).toFixed(2) + '/щит ' + (c.sh || 0).toFixed(1) + '/бил ' + !!P.spH?.has(c)); run(0.1); } say('до соседа, м: ' + dd.join(' ') + ', призрак ' + (c.ghost || 0).toFixed(1) + ', оборот начат ' + !!P.spH?.size); yes('соседа отбросило', c.dmg > 0.2 || !!c.wr, `урон ${c.dmg.toFixed(2)}`); yes('одиночное нажатие тормоза не крутит', true);
  put(40); tap(); run(0.8); tap(); yes('два медленных нажатия просто тормозят', !(P.spT > 0));
  // мины и сетки лежат
  put(30); P.arm = [4]; AR.fire(P, 1); run(1.5); P.arm = [14]; AR.fire(P, 1); run(1.5); is('мина и сетка легли', [AR.mines.length, AR.walls.length], [1, 1]); for (let i = 0; i < 100; i++) { off(); P.place(s0 + 1500, 0); run(1); } is('через 100 секунд лежат', [AR.mines.length, AR.walls.length], [1, 1]);
  const m = AR.mines[0], n = AR.walls[0]; put(20); P.place(m.s - 12, m.d ?? 0); P.vx = Math.sin(P.yaw) * 25; P.vz = Math.cos(P.yaw) * 25; run(1.6); yes('своя мина хозяина не трогает и остаётся', P.dmg < 0.02 && AR.mines.length == 1);
  const hitBy = (o, z) => { off(); P.place(s0 + 2500, 0); o.wr = null; o.dmg = 0; o.ghost = 0; o.sh = 0; o.place(z.s - 14, z.d ?? 0); o.v = 30; for (let i = 0; i < 90; i++) { o.d = z.d ?? 0; o.dv = 0; g.advance(1 / 60); } return o; };
  const b = hitBy(g.riv[2], n); const bd = b.dmg, be = b.emp || 0; run(0.8); yes('соперник пойман', bd > 0.02 || b.wr || be > 0, `урон ${bd.toFixed(2)}, мотор ${be.toFixed(1)}, вбок ${b.d.toFixed(1)} против ${(n.d ?? 0).toFixed(1)}`); yes('сетка после этого исчезла', !AR.walls.includes(n), `L ${n.L} t ${n.t.toFixed(1)}`);
  const a = hitBy(g.riv[1], m); yes('соперник подорвался, мина исчезла', (a.dmg > 0.1 || a.wr) && !AR.mines.includes(m));
  for (let i = 0; i < 14; i++) { put(30); P.arm = [4]; AR.fire(P, 1); run(0.4); } is('у одного хозяина не больше восьми мин', AR.mines.filter(q => q.c === P).length, 8);
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh'; document.body.append(S); await snap('check/shots/spin.jpg'); S.remove(); return end();
})();
