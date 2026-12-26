// Замер звука без колонок: каждая сцена считается в памяти, выходит громкость, пик и «высота» (центр спектра).
// Ловит тишину, перегруз и перекос громкостей. args: "wav" сохраняет картинку спектров в check/shots/sound.png
(async () => {
  const { Sound } = await import('game://play/sound.js'), sfx = await (await fetch('game://play/assets/sfx.json')).json(), out = {}, bad = [], sr = 48000;
  const pics = [], F = [], EB = {}; let B = null; // звуки готовим один раз и раздаём всем сценам
  const P0 = { speed: 0, rpm: 1100, thr: 0, gear: 3, brk: 0, shiftT: 0, air: 0, nosOn: false, nosM: 0, surf: [0, 0], slipR: 0, slipF: 0, lock: 0, spin: 0, s: 0, vx: 0, vz: 0 }, X0 = { city: true, mat: 'conc', surf: '', wall: 6, zone: 'hwy', scr: 0, side: 1, tun: false };
  const A_ = (window.__args || '').split(/[ ,;]+/).filter(Boolean), part = k => !A_.some(a => !/^(wav|\d+-\d+)$/.test(a)) || A_.includes(k), CAM = { x: 0, z: 0, rx: 1, rz: 0 };
  // одна сцена: машина, обстановка, событие в середине, что глушим. o.ms громкость считать по самому громкому окну 400 мс (для коротких звуков)
  async function run(name, p, x, ev, o = {}) {
    const T = o.T || 2.4, c = new OfflineAudioContext(2, T * sr, sr), S = new Sound(); S.kind = o.car || 'C'; S.eb = EB; S.cam = CAM;
    if (B) { S.b = { ...B.b }; S.vn = B.vn; S.ln = B.ln; S.foley = () => F.forEach(f => S.addF(...f)); } else { S.pack = { ...sfx[0] }; const w = S.addF.bind(S); S.addF = (...f) => { F.push(f); w(...f); }; }
    S.start(c); if (B) for (const k in S.lp) S.lp[k]();
    if (!B) { const n = Object.keys(sfx[0]).length - 1 + F.filter(f => !/^L_/.test(f[0])).length; for (let i = 0; i < 800 && Object.keys(S.b).length < n; i++) await new Promise(q => setTimeout(q, 25)); if (Object.keys(S.b).length < n) bad.push(`записи не прочитаны: ${Object.keys(S.b).length} из ${n}`); B = { b: { ...S.b }, vn: S.vn, ln: S.ln }; }
    if (o.solo) S.eg.disconnect(); // без мотора: и слышно только нужное, и считается впятеро быстрее
    if (o.init) o.init(S);
    const P = { ...P0, ...p }, st = o.step ? 1 / 60 : 1 / 30, X = { ...X0, ...x };
    for (let k = 1; k * st < T - 0.02; k++) c.suspend(k * st).then(() => { P.s += P.speed * st; o.step?.(S, X, k * st, st, P); S.update(P, [], CAM, false, o.live ?? true, X); if (ev && k == Math.round(0.9 / st)) ev(S, X, P); c.resume(); });
    const b = await c.startRendering(), a = b.getChannelData(0), d = b.getChannelData(1), i0 = (0.8 * sr) | 0; let pk = 0, nan = 0, z = 0;
    for (let i = i0; i < a.length; i++) { if (!isFinite(a[i] + d[i])) nan++; pk = Math.max(pk, Math.abs(a[i]), Math.abs(d[i])); if (i > i0 && a[i] > 0 != a[i - 1] > 0) z++; } // z: сколько раз в секунду сигнал меняет знак
    const cut = new AudioBuffer({ length: a.length - i0, numberOfChannels: 2, sampleRate: sr }); cut.copyToChannel(a.subarray(i0), 0); cut.copyToChannel(d.subarray(i0), 1);
    const q = await lufs(cut), db = o.ms ? q.m : q.i;
    out[name] = `${db} LUFS${o.ms ? ' в пике' : ''}, пик ${pk.toFixed(2)}, ${Math.round((z * sr) / (a.length - i0) / 2)} Гц`;
    if (nan) bad.push(name + ': испорченный сигнал'); if (pk > 1.0) bad.push(name + ': перегруз ' + pk.toFixed(2)); if (db < (o.min ?? -45)) bad.push(name + ': почти тишина ' + db); if (o.max != null && db > o.max) bad.push(name + ': слишком громко ' + db);
    pics.push([name, a]); return db;
  }
  // громкость по стандарту вещания (LUFS): фильтр K, окна 400 мс, тихие не считаются
  const lufs = async b => {
    const c = new OfflineAudioContext(2, b.length, sr), q = c.createBufferSource(), h = c.createBiquadFilter(), l = c.createBiquadFilter(); q.buffer = b; h.type = 'highshelf'; h.frequency.value = 1500; h.gain.value = 4; l.type = 'highpass'; l.frequency.value = 38; l.Q.value = -6; q.connect(h); h.connect(l); l.connect(c.destination); q.start();
    const r = await c.startRendering(), A = r.getChannelData(0), D = r.getChannelData(1), n = (0.4 * sr) | 0, L = []; let mx = -99;
    for (let i = 0; i + n < A.length; i += n >> 2) { let m = 0; for (let k = i; k < i + n; k++) m += A[k] * A[k] + D[k] * D[k]; m = -0.691 + 10 * Math.log10(m / n + 1e-12); mx = Math.max(mx, m); if (m > -70) L.push(m); }
    const av = X => 10 * Math.log10(X.reduce((a, v) => a + Math.pow(10, v / 10), 0) / X.length), g = L.length ? av(L) - 10 : -99, K = L.filter(v => v > g); return { i: +(K.length ? av(K) : -99).toFixed(1), m: +mx.toFixed(1), L };
  };
  // в самой игре звуки поверхностей готовит отдельный поток: дождались ли всех
  { const S = __g.snd, t = performance.now(); S.start(); while (performance.now() - t < 25000 && !(S.b.f_chirp1 && S.L.L_grav)) await new Promise(q => setTimeout(q, 50)); const n = Object.keys(S.b).filter(k => k.startsWith('f_')).length + Object.keys(S.L).filter(k => k.startsWith('L_')).length; out['поток'] = n + ' звуков за ' + Math.round(performance.now() - t) + ' мс'; if (n < 30) bad.push('поток звуков не досчитал: ' + n); }
  const v = 45, go = { speed: v, rpm: 6200, thr: 1 };
  if (part('base')) {
  for (const [k, n] of [['C', 'V8 атмосферный'], ['G', 'V8 турбо'], ['L', 'V12 высокий'], ['A', 'V12 резкий'], ['W', 'W16'], ['X', 'V8 и электро']]) await run('мотор ' + n, { ...go, speed: 30 }, {}, null, { car: k, min: -34, max: -8 });
  await run('асфальт', go, {}, null, { solo: 1, max: -14 }); await run('брусчатка', { ...go, speed: 28 }, { surf: 'brick', zone: 'old' }, null, { solo: 1, max: -12 });
  await run('трава', { ...go, speed: 28, surf: [2, 2] }, { surf: 'grass' }, null, { solo: 1, max: -12 }); await run('гравий', { ...go, speed: 28, surf: [3, 3] }, {}, null, { solo: 1, max: -12 });
  await run('мост со стыками', go, { surf: 'deck' }, null, { solo: 1, max: -12 }); await run('визг', { ...go, slipR: 0.26 }, {}, null, { solo: 1, max: -10 }); await run('снос без визга', { ...go, slipR: 0.1 }, {}, null, { solo: 1, max: -14 });
  await run('полёт', { ...go, air: 0.6 }, {}, null, { solo: 1, max: -14 });
  for (const m of ['metal', 'sheet', 'conc', 'wood', 'hedge']) await run('скрежет ' + m, go, { scr: 40, mat: m, wall: 0.8 }, null, { solo: 1, max: -9 });
  for (const m of ['metal', 'sheet', 'conc', 'wood', 'hedge', 'glass']) await run('удар ' + m, { speed: 12 }, { mat: m }, S => S.wall(8, m, 1, m == 'glass'), { solo: 1, max: -9 });
  await run('удар сильный', { speed: 12 }, {}, S => S.wall(22, 'metal', 1), { solo: 1, max: -8 }); await run('касание', { speed: 12 }, {}, S => S.wall(2, 'metal', 1), { solo: 1, max: -16 });
  await run('посадка мягкая', { speed: 30 }, {}, S => S.land(2.5, 0, 0.4), { solo: 1, max: -10 }); await run('посадка тяжёлая', { speed: 30 }, {}, S => S.land(10, 0, 1.4), { solo: 1, max: -8 }); await run('посадка в траву', { speed: 30, surf: [2, 2] }, { surf: 'grass' }, S => S.land(7, 1, 1), { solo: 1, max: -8 });
  await run('тоннель', go, { tun: true, zone: 'tunnel', wall: 2 }, null, { max: -7 }); await run('улица', go, { zone: 'down', wall: 3 }, null, { max: -7 }); await run('всё сразу', { ...go, slipR: 0.3, nosOn: true, nosM: 2 }, { zone: 'down', wall: 0.8, scr: 40, mat: 'metal' }, S => { S.wall(20, 'metal', 1); S.boom(1); }, { max: -5 });
  }
  // способности: выстрел свой и чужой, попадание, подбор, заряд в слоте, щит. Без мотора, чтобы сравнить между собой
  const SO = { solo: 1, ms: 1, T: 2.6 }, NK = 16, [K0, K1] = (A_.find(a => /^\d+-\d+$/.test(a)) || '0-15').split('-').map(Number), at = (x, z) => ({ x, z });
  if (part('arms')) for (let k = K0; k <= K1; k++) {
    await run(`${k} выстрел`, {}, {}, S => S.arm(k, 0.85), { ...SO, min: -26, max: -7 });
    if (k != 3) await run(`${k} чужой в 30 м`, {}, {}, S => S.arm(k, 0.8, at(18, -24)), { ...SO, min: -36, max: -12 });
    await run(`${k} попал в тебя`, {}, {}, S => S.hitS(k, 0.85), { ...SO, min: -28, max: -7 });
    await run(`${k} подбор`, {}, {}, S => S.got(k), { ...SO, min: -28, max: -12 });
    if (k != 3) await run(`${k} заряд`, {}, {}, S => S.arm0(k), { ...SO, min: -36, max: -18 });
    await run(`${k} щит принял`, {}, {}, S => S.block(k), { ...SO, min: -26, max: -9 });
  }
  // полёт мимо: чужой снаряд обгоняет камеру слева на 6 м; тон должен упасть, сторона остаться левой
  const AR0 = o => ({ on: true, shots: [], beams: [], holes: [], walls: [], zones: [], drg: [], near8() { return this.walls; }, ...o });
  if (part('fly')) for (const [k, v0] of [[0, 142], [1, 84], [2, 104], [11, 142], [15, 60]]) {
    const p = { k: k > 2 ? 0 : k, vk: k, x: -6, z: 0, h: Math.PI, v: v0 };
    await run(`${k} мимо`, { ...go, vz: -v, vx: 0 }, { AR: AR0({ shots: [p] }) }, null, { ...SO, T: 2.8, min: -30, max: -9, step: (S, X, t) => (p.z = -(v0 - v) * (t - 1.6)) });
  }
  if (part('fly')) {
    const c = { com: 9, x: 0, z: 0, speed: 60 }, g = { sh: 9, x: 0, z: 0 }, f = { fan: 9, x: 0, z: 0 };
    await run('луч', {}, { AR: AR0({ beams: [{ c: at(0, 0), t: 0.3 }] }) }, null, { ...SO, min: -24, max: -9 });
    for (const [n, o] of [['комета летит', c], ['щит держит', g], ['фантом', f]]) await run(n, {}, { AR: AR0() }, null, { ...SO, min: -40, max: -9, step: (S, X, t, dt, P) => { Object.assign(P, o); X.cars = [P]; } });
    await run('воронка', {}, { AR: AR0({ holes: [{ x: 8, z: -16, on: 1, t: 0, L: 2.7 }] }) }, null, { ...SO, T: 3.4, min: -26, max: -8, step: (S, X, t, dt) => (X.AR.holes[0].t += dt) });
    await run('сеть стоит', {}, { AR: AR0({ walls: [{ x: 4, z: -8, t: 1, L: 9 }] }) }, null, { ...SO, min: -38, max: -12 });
    await run('в тебя летит', go, {}, null, { T: 3.4, max: -6, step: (S, X, t) => t > 0.9 && t < 3 && S.warn((t - 0.9) / 2.1, -0.8) });
  }
  if (part('boom')) {
    await run('взрыв рядом', {}, {}, S => S.boom(1), { ...SO, T: 5, min: -16, max: -5 });
    await run('взрыв в 60 м', {}, {}, S => S.boom(1, at(20, -58)), { ...SO, T: 5, min: -26, max: -9 });
    await run('взрыв в 150 м', {}, {}, S => S.boom(1, at(60, -140)), { ...SO, T: 5, min: -36, max: -14 });
    await run('бак', {}, {}, S => S.tank(0.9), { ...SO, T: 4.5, min: -18, max: -6 });
    await run('гроза рядом', {}, {}, S => S.bolt(at(10, -15)), { ...SO, T: 4, min: -20, max: -6 });
    await run('мина', {}, {}, S => S.mine(at(3, 5)), { ...SO, T: 4, min: -20, max: -6 });
    await run('тебя сбили на ходу', go, { zone: 'down' }, (S, X, P) => { S.boom(1); S.die(); P.thr = 0; P.rpm = 1200; P.speed = 8; }, { T: 5, max: -7, ms: 1 });
    await run('вернулся', {}, {}, S => S.back(), { ...SO, T: 4, min: -24, max: -9 });
    await run('сбил соперника', {}, {}, S => { S.UIS.killok(); S.play('kill', 0.6, { to: S.uib }); }, { ...SO, T: 4, min: -22, max: -8 });
    await run('свалка', { ...go, slipR: 0.3, nosOn: true, nosM: 2 }, { zone: 'down', wall: 0.8, scr: 40, mat: 'metal', AR: AR0({ beams: [{ c: at(0, 0), t: 0 }], holes: [{ x: 5, z: -9, on: 1, t: 2, L: 2.7 }] }) }, S => { for (let k = 0; k < NK; k++) S.arm(k, 0.8, at(k * 3 - 20, -15)), S.hitS(k, 0.8, at(20 - k * 3, -9)); S.boom(1); S.boom(1, at(9, 9)); S.tank(1); S.die(); S.wall(22, 'metal', 1); }, { T: 4, max: -4 });
  }
  if (part('sky')) {
    for (const [n, x, p] of [['дождь стоя', { rain: 1 }], ['морось', { rain: 0.35 }], ['дождь под мостом', { rain: 0.12 }], ['дождь в тоннеле', { rain: 0.12, tun: true, zone: 'tunnel' }], ['дождь на ходу', { rain: 1 }, go]]) await run(n, p || {}, x, null, { solo: 1, T: 5, min: -48, max: -13 });
    for (const [k, g] of [['splash', 0.7], ['crack', 0.8], ['glass1', 0.9], ['glass2', 0.9], ['shard', 0.7], ['thunder', 0.8]]) await run(k, {}, {}, S => S.play(k, g), { ...SO, T: k == 'thunder' || k == 'glass2' ? 6 : 3, min: -30, max: -9 });
  }
  if (part('ui')) {
    const U = new Sound().UIS, arg = { pick: ['metal', 'carbon', 'paint', 'tyre', 'light', 'engine'], put: ['metal', 'carbon', 'paint', 'tyre', 'light', 'engine'], star: [0, 1, 2], tier: [1, 2, 3], buy: ['hd'], slide: [0.5], last: [9, 2], swap: [1], slotin: [2] };
    for (const k in U) for (const a of arg[k] || [undefined]) await run('окно ' + k + (a != null ? ' ' + a : ''), {}, { city: false }, S => S.UIS[k](a), { ...SO, live: false, min: -42, max: -11 });
  }
  // музыка: каждый кусок раскрывается, начинается ровно с такта, громкость дорожек одна; потом настоящий проигрыватель проходит меню, мастерскую, гонку с боем и итоги
  if (part('music')) {
    const M = { menu: ['ABCD', 'a', 92, 8], shop: ['ABCD', 'a', 108, 8], end: ['AB', 'a', 100, 8], city: ['ABCD', 'ab', 140, 16], wild: ['ABCD', 'ab', 172, 16] }, C = new OfflineAudioContext(2, 48, 48000);
    for (const k in M) { const [S, L, bpm, bars] = M[k], lv = {}; for (const s of S) for (const l of L) { const n = `${k}_${s}${l}`, r = await fetch(`game://play/assets/music/${n}.ogg`); if (!r.ok) { bad.push('нет куска ' + n); continue; }
      const b = await C.decodeAudioData(await r.arrayBuffer()), d = b.getChannelData(0), T = (240 / bpm) * bars; let i = 0, e = 0, w = 0; while (i < d.length && Math.abs(d[i]) < 0.06) i++; for (let j = d.length - 4800; j < d.length; j++) e = Math.max(e, Math.abs(d[j])); for (let j = Math.floor(T * 48000) - 2400; j < T * 48000; j++) w = Math.max(w, Math.abs(d[j]));
      const q = await lufs(b); (lv[l] ||= []).push(q.i); if (b.duration < T + 0.5) bad.push(`${n}: короче своих тактов ${b.duration.toFixed(2)} из ${T.toFixed(2)}`); if (e > 0.02) bad.push(`${n}: хвост обрывается ${e.toFixed(3)}`); if (l == 'b' && i > 480) bad.push(`${n}: опаздывает к такту на ${(i / 48).toFixed(1)} мс`); if (i / 48 > 60) bad.push(`${n}: пустое начало ${(i / 48).toFixed(0)} мс`); }
      for (const l in lv) { out[`музыка ${k} слой ${l}`] = lv[l].join(', ') + ' LUFS'; if (Math.max(...lv[l]) - Math.min(...lv[l]) > 1.2) bad.push(`${k} ${l}: куски разной громкости`); } }
    const S = __g.snd, w = t => new Promise(q => setTimeout(q, t)), c = S.ctx, log = []; __g.UX.apply('vol'); S.tune(); for (let i = 0; i < 60 && !S.mz; i++) await w(100);
    const Z = S.mz; if (!Z) bad.push('музыка не загрузилась'); else {
      const an = c.createAnalyser(); an.fftSize = 32768; S.mus.connect(an); const D = new Float32Array(32768), db = () => { an.getFloatTimeDomainData(D); let m = 0; for (const v of D) m += v * v; return +(10 * Math.log10(m / D.length + 1e-12)).toFixed(1); };
      const P = { ...P0, lapN: 1, x: 0, z: 0, dmg: 0 }, X = { st: 'menu', tab: 'home', map: 'city', laps: 3, cars: [P] }; let on = true; const iv = setInterval(() => on && Z.tick(P, X, true), 30); __g.advance = () => {};
      const go = async (n, f, t, k, hot) => { f(); await w(t); const q = db(); log.push(`${n}: ${Z.now?.k || 'тихо'}${Z.now?.hot ? ' плотно' : ''} ${q} дБ`); if (k && Z.now?.k != k) bad.push(`${n}: играет ${Z.now?.k}, а нужно ${k}`); if (hot != null && !!Z.now?.hot != hot) bad.push(`${n}: слой ${Z.now?.hot}`); if (k && q < -48) bad.push(`${n}: тишина ${q}`); };
      const real = Sound.prototype.update; __g.snd.update = () => {}; // игру не слушаем: состояние задаёт сценарий
      await go('меню', () => {}, 4000, 'menu'); await go('мастерская', () => (X.tab = 'shop'), 4500, 'shop'); await go('решётка', () => (X.st = 'grid'), 3500, 'city', false); await go('гонка спокойно', () => (X.st = 'race'), 3000, 'city', false);
      await go('бой', () => (X.cars = [P, ...[5, 9, 14].map(x => ({ x, z: 4 }))], X.AR = { on: true, shots: [{ tg: P }] }), 5000, 'city', true); await go('пауза', () => (X.paused = true), 1200, 'city'); await go('дальше', () => (X.paused = false), 1200, 'city'); await go('гибель', () => Z.sink(0.5, 1.1), 400, 'city'); await go('взрыв', () => S.dip(0.25, 0.7), 1500, 'city');
      await go('последний круг', () => (X.cars = [P], X.AR = null, X.last = true, P.lapN = 3), 5000, 'city', true); await go('итоги', () => (X.st = 'finish', X.fin = 'win'), 5500, 'end'); await go('снова меню', () => (X.st = 'menu', X.tab = 'home', X.last = false), 5000, 'menu'); await go('лес', () => (X.st = 'race', X.map = 'wild', P.lapN = 1), 4500, 'wild', false);
      await go('выключили', () => S.levels(1, 1, 1, 0), 1500, null); if (Z.now) bad.push('выключенная музыка играет'); await go('включили', () => S.levels(1, 1, 1, 0.8), 3500, 'wild');
      const t0 = Z.now.next - c.currentTime; log.push('кусков в памяти ' + Z.B.size + ', до следующего ' + t0.toFixed(1) + ' с'); if (Z.B.size > 5) bad.push('в памяти лишняя музыка ' + Z.B.size); clearInterval(iv); delete __g.snd.update; }
    out['проигрыватель'] = log;
  }
  // настоящая гонка в настоящем времени: что в итоге уходит в колонки, со всей стрельбой, гибелью и музыкой
  if (part('race')) {
    const g = __g, S = g.snd, c = S.ctx, sp = c.createScriptProcessor(4096, 2, 2), R = [[], []]; let on = 0, err = null; sp.onaudioprocess = e => { if (on) for (const k of [0, 1]) R[k].push(e.inputBuffer.getChannelData(k).slice()); }; S.out.connect(sp); sp.connect(c.destination);
    const N_ = { моторы: 'eg', удары: 'fx', 'моторы и дорога': 'duck', мир: 'mg', окна: 'uib', музыка: 'mus' }, Q_ = {}; for (const k in N_) { const s = c.createScriptProcessor(4096, 2, 2), r = (Q_[k] = [[], []]); s.onaudioprocess = e => { if (on) for (const j of [0, 1]) r[j].push(e.inputBuffer.getChannelData(j).slice()); }; S[N_[k]].connect(s); s.connect(c.destination); }
    window.__noin = 1; window.__auto = 0.9; localStorage.setItem('pk_tutd', '1'); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.wet = 2; g.OPT.vm = 0.8; g.OPT.mus = 1; g.UX.apply('vol'); g.setCur(null); S.tune(); g.start();
    const av_ = X => 10 * Math.log10(X.reduce((a, v) => a + Math.pow(10, v / 10), 0) / X.length), ev = []; const seen = new Set(), play = S.play; S.play = function (k, ...a) { seen.add(k); return play.call(this, k, ...a); }; const hum = new Set(), h0 = S.hum; S.hum = function (id, k, ...a) { hum.add(k); return h0.call(this, id, k, ...a); };
    let last = performance.now(), arm = 0, hot = 0, n = 0; const T = 48000, t0 = last; on = 1;
    await new Promise(q => { const f = () => { const t = performance.now(); try { for (let i = 0; i < 4 && last < t; i++) { g.advance(1 / 60); last += 1000 / 60; } if (t - last > 200) last = t; if (g.st == 'race' && t - arm > 2600) { arm = t; g.P.arm = [n % 16 == 3 ? 5 : n % 16, 1]; n++; ev.push(((t - t0) / 1000).toFixed(0) + ':' + g.P.arm[0]); g.AR.fire(g.P, n % 3 == 0 ? 1 : 0); } if (S.mz?.now?.hot) hot++; } catch (e) { err ||= e.stack; } t - t0 < T ? setTimeout(f, 8) : q(); }; f(); });
    on = 0; S.play = play; S.hum = h0; sp.disconnect();
    const len = R[0].length * 4096, b = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: c.sampleRate }); let pk = 0, over = 0; for (const k of [0, 1]) R[k].forEach((a, i) => { b.copyToChannel(a, k, i * 4096); for (const v of a) { pk = Math.max(pk, Math.abs(v)); if (Math.abs(v) > 0.985) over++; } });
    for (const k in Q_) { const l = Q_[k][0].length * 4096, u = new AudioBuffer({ length: l, numberOfChannels: 2, sampleRate: c.sampleRate }); for (const j of [0, 1]) Q_[k][j].forEach((a, i) => u.copyToChannel(a, j, i * 4096)); const z = await lufs(u); (out['слагаемые'] ||= []).push(`${k} ${z.i} (до ${z.m})`); }
    const q = await lufs(b), sec = []; for (let i = 0; i < q.L.length; i += 10) sec.push(Math.round(av_(q.L.slice(i, i + 10)))); out['по секундам'] = sec.join(' ') + ' | ' + ev.join(' '); out['гонка'] = `${q.i} LUFS, самое громкое ${q.m}, пик ${pk.toFixed(2)}, отсчётов у потолка ${((over / len / 2) * 100).toFixed(3)}%, плотный слой ${hot ? 'входил' : 'не входил'}, музыка ${S.mz?.now?.k}, аварий ${g.RUN.wrecks}, голосов сейчас ${S.now}, длится ${S.V.size}`; out['прозвучало'] = [...seen].sort().join(' '); out['длилось'] = [...hum].sort().join(' ');
    if (err) bad.push('гонка со звуком упала: ' + err); if (pk > 1) bad.push('гонка: перегруз ' + pk); if (q.i > -9 || q.i < -24) bad.push('гонка: громкость ' + q.i); if (S.mz?.now?.k != 'city') bad.push('гонка без музыки'); if (S.now > 60) bad.push('голоса не кончаются ' + S.now); pics.push(['гонка', b.getChannelData(0)]); out['гонка'] ||= '';
  }
  if (A_.includes('wav')) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), W = 300, H = 110, n = 6; c.width = W * n; c.height = H * Math.ceil(pics.length / n); c.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#000'; document.body.append(c); x.fillRect(0, 0, c.width, c.height);
    const N = 1024, cs = [], sn = []; const F = Array.from({ length: 48 }, (_, i) => 45 * Math.pow(300, i / 47));
    pics.forEach(([nm, a], q) => { const X = (q % n) * W, Y = Math.floor(q / n) * H; for (let t = 0; t < 140; t++) { const o = Math.floor(0.5 * sr + (t / 140) * (a.length - 0.5 * sr - N)); for (let f = 0; f < 48; f++) { let re = 0, im = 0; const w = (6.2832 * F[f]) / sr, L = Math.min(N, Math.max(200, Math.round((sr / F[f]) * 9))); for (let i = 0; i < L; i += 2) { const h = a[o + i] * (0.5 - 0.5 * Math.cos((6.2832 * i) / L)); re += h * Math.cos(w * i); im += h * Math.sin(w * i); } const d = Math.max(0, Math.min(1, (20 * Math.log10((Math.hypot(re, im) / L) * 4 + 1e-6) + 78) / 66)); x.fillStyle = `hsl(${260 - d * 220} 90% ${d * 60}%)`; x.fillRect(X + t * 2.1, Y + 14 + (47 - f) * 2, 2.1, 2); } } x.fillStyle = '#fff'; x.font = '11px sans-serif'; x.fillText(nm + ' ' + out[nm], X + 2, Y + 11); });
    await snap('check/shots/sound.png'); c.remove();
  }
  return { ok: !bad.length, bad, ...out };
})();
