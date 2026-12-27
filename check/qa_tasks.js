// Задания: выполнимо ли каждое настоящей ездой. args: jump | road | war | shop | once
//   jump трамплины, занос, крыши, дома, скорость; war оружие; road гонка, круг, ночь, поток; shop машины и улучшения; once награда один раз, старое сохранение
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, put, vis, till, cut, end, args } = (await import('./check/qa_lib.js')).qa();
  const M_ = await import('./modes.js'), T_ = M_.TASKS, st = k => g.UX.stat()[k] || 0, num = n => T_.findIndex(t => t[0] == n), done = n => g.UX.done().includes(num(n));
  window.__noin = 1; g.OPT.kc = 0; g.OPT.laps = 1;
  const P = g.P, key = g.key, off = () => { for (const k in key) key[k] = 0; };
  const go = (m, t = 0) => { off(); g.OPT.mode = m; g.OPT.tod = t; g.setCur(null); g.start(); run(14, () => g.st == 'race'); };
  const at = (s, d, v) => { P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, d); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.speed = v; P.om.fill(v / 0.362); P.gear = Math.max(2, Math.min(7, Math.ceil(v / 13))); };
  const clear = () => { g.PL.cars.length = 0; };
  const T = g.trk;
  if (args[0] == 'jump') {
    window.__auto = 0; go(7);
    const R = T.ramps; say('трамплины: ' + R.map(r => ['прямой', 'бочка', 'сальто'][r.t] + ' ' + Math.round(r.s)).join(', '));
    yes('есть все три вида трамплинов', [0, 1, 2].every(t => R.some(r => r.t == t)));
    let mx = 0; const res = [];
    for (const r of R) for (const v of [45, 70]) for (const m of [26, 7]) { // с разгона, а если дорога увела в сторону, то в упор
      const j = st('jump'), b = st('barrel'), f = st('flip'); if (m == 7 && !/прыжок \+0/.test(res.at(-1))) continue; if (m == 7) res.pop(); at(r.s - m, r.d, v); clear(); off(); key.KeyW = 1; let a = 0; run(6, () => { clear(); a = Math.max(a, P.air); return P.air == 0 && a > 0.3; }); run(0.3); mx = Math.max(mx, a);
      res.push(`${['прямой', 'бочка', 'сальто'][r.t]} ${v * 3.6 | 0} км/ч: ${a.toFixed(1)} с, прыжок +${st('jump') - j}, бочка +${st('barrel') - b}, сальто +${st('flip') - f}${P.wr ? ', разбился' : ''}`);
    }
    say(res.filter(q => /прыжок \+0/.test(q)).join(' | ') || 'все трамплины подбрасывают');
    for (const r of R) { const B = []; for (let s_ = r.s - 40; s_ < r.s + r.L + 60; s_ += 2) for (const o of [-1, 0, 1]) { const i = ((Math.floor(s_ / T.ds) % T.N) + T.N) % T.N, x = T.x[i] + T.tz[i] * (r.d + o), z = T.z[i] - T.tx[i] * (r.d + o); if (T.push?.(x, z, 0.6, s_ > r.s && s_ < r.s + r.L ? 1.5 : 0)) B.push(Math.round(s_ - r.s) + '/' + o); } if (B.length) say(`у трамплина ${Math.round(r.s)} (${['прямой', 'бочка', 'сальто'][r.t]}, вбок ${r.d.toFixed(1)}) твёрдое на: ${B.slice(0, 12).join(' ')}`); } say('самый долгий полёт ' + mx.toFixed(2) + ' с');
    for (const n of ['Попрыгун', 'Бочка', 'Сальто']) yes(n + ': выполняется', done(n), st(T_[num(n)][2])); yes('Парение: 1,8 с достижимо', done('Парение') || mx >= 1.8, mx); yes('Винт: бочки считаются', st('barrel') >= 2, st('barrel'));
    // занос пробелом
    go(7); let dr = 0; for (let i = 0; i < 8 && st('drift') < 300; i++) { const k = T.cor?.[i * 3 % (T.cor.length || 1)]; at((k?.s ?? 1500 + i * 400) - 40, 0, 34); off(); key.KeyW = 1; run(0.4); key.Space = 1; key[(k?.sg ?? 1) > 0 ? 'KeyA' : 'KeyD'] = 1; run(3); off(); key.KeyW = 1; run(1.2); dr = Math.round(g.RUN.drift); }
    say('занос за заезд ' + dr + ' м, в счёте ' + Math.round(st('drift'))); yes('Боком: занос считается', st('drift') > 60, st('drift'));
    // сквозь дом и по крышам
    say('срезки: ' + (T.dia || []).map(D => (D.roof ? 'крыша ' : 'дом ') + Math.round(D.s0) + ' (' + Math.round(D.L) + ' м)').join(', '));
    go(7); window.__auto = 0;
    // водитель, который ведёт машину по точкам срезки, как живой игрок по голубым и жёлтым рамам
    for (const D of T.dia || []) {
      const Q = D.pts, y = Math.atan2(Q[4][0] - Q[0][0], Q[4][1] - Q[0][1]); at(D.s0 - 6, D.d0 * 0.6, 42); const p0 = st('pass'), r0 = st('roofn'); let top = 0, sec = 0, near = 1e9;
      run(26, () => { clear(); P.dmg = 0; top = Math.max(top, P.alt); let b = 0, bd = 1e9; for (let i = 0; i < Q.length; i++) { const d = Math.hypot(Q[i][0] - P.x, Q[i][1] - P.z); if (d < bd) { bd = d; b = i; } } near = Math.min(near, bd); let j = b; while (j < Q.length - 1 && Math.hypot(Q[j][0] - P.x, Q[j][1] - P.z) < 9 + P.speed * 0.4) j++; let e = Math.atan2(Q[j][0] - P.x, Q[j][1] - P.z) - P.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); off(); key.KeyW = P.speed < 46 ? 1 : 0; if (e > 0.03) key.KeyA = 1; if (e < -0.03) key.KeyD = 1; return b >= Q.length - 2; }); off(); key.KeyW = 1; run(2.5, () => clear());
      say(`${D.roof ? 'крыша' : 'дом'} ${Math.round(D.s0)}: высота ${top.toFixed(1)}, сквозь дом +${st('pass') - p0}, крыша +${st('roofn') - r0}${P.wr ? ', разбился' : ''}, от дороги ${Math.round(P.off)} м, проехал ${Math.round(P.dist - D.s0)} м`);
    }
    if (T.dia?.length) yes('Сквозь стену: считается', st('pass') >= 1, st('pass')); if (T.dia?.length) yes('Лётчик: считается', st('roofn') >= 1, st('roofn'));
    // скорость
    let bs = 0, bl = 0; { let i0 = 0; for (let i = 0, q = 0; i < T.N * 2; i++) { if (Math.abs(T.k[i % T.N]) < 0.002) { if (++q > bl) { bl = q; i0 = i - q; } } else q = 0; } bs = (i0 % T.N) * T.ds; }
    for (const c of [0, 6, 8, 10, 11, 12]) { g.pickCar(c); g.UX.retune(); go(7); at(bs, 0, 60); off(); key.KeyW = 1; key.ShiftLeft = 1; P.nos = 1; let v = 0; run(16, () => { clear(); v = Math.max(v, P.speed * 3.6); return !!P.wr; }); say(`${g.CARS[c].name}: ${Math.round(v)} км/ч без улучшений`); }
    for (const c of [12, 11]) for (const l of [2, 4, 8]) { g.pickCar(c); const U = {}; for (const q of ['e', 'w', 'n', 'k', 'm']) U[q] = l; const R0 = g.UX.ride(k => U[k] || 0, () => 0); go(7); Object.assign(P, R0); at(bs, 0, 70); off(); P.nos = 1; let v = 0, two = 0; run(14, () => { clear(); key.KeyW = 1; key.ShiftLeft = 1; if (!two) { two = 1; P.nx = 1; } v = Math.max(v, P.speed * 3.6); return !!P.wr; }); say(`${g.CARS[c].name}, пять улучшений по ${l}: ${Math.round(v)} км/ч на двойном нитро`); }
    say('прямая ' + Math.round(bl * T.ds) + ' м, лучший счёт скорости ' + Math.round(st('top'))); yes('За триста: 380 км/ч достижимо', done('За триста'), st('top'));
  }
  if (args[0] == 'war') {
    window.__auto = 0.9; g.OPT.arm = 1;
    const one = (k, back, gap) => { const c = g.riv[0]; at(1500, 1, 40); g.riv.forEach((q, i) => { q.wr = null; q.hid = 0; q.out = 0; q.rj = 0; q.fin = null; q.place(1500 + (i ? 700 + i * 40 : gap), i ? 3 : 1); q.v = 40; q.sh = 0; q.ghost = 0; q.arm = []; q.fcd = 99; q.dmg = 0.95; }); clear(); g.AR.shots.length = g.AR.mines.length = g.AR.holes.length = 0; g.advance(1 / 60); P.arm = [k]; P.sct = P.mag = 0; g.AR.fire(P, back); run(k == 4 || k == 10 ? 3 : 5, () => { g.riv.forEach(q => (q.arm = [])); P.dmg = 0; clear(); return !!c.wr; }); return !!c.wr; };
    go(0); const hit = []; for (const [k, b, d, n] of [[0, 0, 40, 'Очередь'], [0, 1, -30, 'Очередь назад'], [1, 0, 45, 'Таран'], [1, 1, -30, 'Таран назад'], [2, 0, 40, 'Разряд'], [2, 1, -30, 'Разряд назад'], [4, 0, 18, 'Мина'], [4, 1, -25, 'Мина назад'], [6, 0, 7, 'Волна'], [6, 1, -12, 'Волна назад'], [7, 0, 40, 'Гроза'], [8, 0, 40, 'Воронка'], [8, 1, -26, 'Воронка назад'], [10, 0, 18, 'Масло'], [10, 1, -20, 'Масло назад'], [11, 0, 45, 'Рой'], [11, 1, -40, 'Рой назад'], [12, 0, 18, 'Комета'], [13, 0, 30, 'Луч'], [13, 1, -25, 'Луч назад'], [14, 0, 30, 'Сетка'], [14, 1, -30, 'Сетка назад']]) { const a = st('arm'), q = st('kill'); let r = 0; for (let i = 0; i < 5; i++) r += one(k, b, d); hit.push(`${n}: сбил ${r} из 5, попаданий ${st('arm') - a}`); if (!(st('arm') - a) && !r) bad(n + ': пять выстрелов в упор и ни одного попадания'); }
    say(hit.join(' | '));
    for (const n of ['Первая кровь']) yes(n, done(n)); yes('Без пощады: за один заезд', st('rkill') >= 5, st('rkill')); yes('Стрелок: растёт', st('arm') >= 6, st('arm')); yes('Сапёр: растёт', st('mine') >= 1, st('mine'));
    // щит и волна отбивают
    go(2); for (let i = 0; i < 4; i++) { const c = g.riv[0]; at(1500, 1, 40); g.riv.forEach((q, j) => { q.wr = null; q.place(j ? 2200 + j * 40 : 1460, 1); q.v = 42; q.arm = []; q.fcd = 99; q.dmg = 0; q.ghost = 0; }); clear(); P.arm = [5]; g.advance(1 / 60); g.AR.fire(P, 0); run(0.3); c.arm = [1]; g.AR.fire(c, 0); run(2.5); }
    yes('Броня: щит засчитан', st('blk') >= 1, st('blk'));
    // приземлиться на голову
    const s0 = st('stomp'); for (let i = 0; i < 4 && st('stomp') == s0; i++) { go(0); const c = g.riv[0]; at(1500, 0, 45); g.riv.forEach((q, j) => { q.wr = null; q.ghost = 0; q.place(j ? 2200 + j * 40 : 1503 + i, 0); q.v = 45; q.arm = []; q.fcd = 99; }); P.alt = 3.2; P.va = -1; P.air = 0.3; P.ghost = 0; run(2, () => { P.ghost = 0; return !!c.wr; }); } yes('С небес на землю: приземление считается', st('stomp') > s0);
  }
  if (args[0] == 'road') {
    window.__auto = 0.98; g.OPT.tod = 2; g.OPT.tr = 3; go(0, 2); g.riv.forEach(c => (c.arm = [])); run(520, () => { g.riv.forEach(c => { c.arm = []; }); P.dmg = 0; return g.st == 'finish'; }); run(3);
    say(`итог «${g.fin?.t}», аварий ${g.RUN.wrecks}`); yes('Ночной гонщик', done('Ночной гонщик')); if (!g.RUN.wrecks && g.P.dist >= T.L * 0.98) yes('Чистый круг', done('Чистый круг')); if (g.fin?.t == 'Победа') yes('Первый', done('Первый'));
    say('за одну гонку: ' + ['near', 'tram', 'prop', 'dbl', 'jump', 'drift', 'top', 'heal'].map(k => k + ' ' + Math.round(st(k))).join(', ')); for (const [n, k] of [['Впритирку', 'near'], ['Уборщик', 'prop'], ['Полный бак', 'dbl']]) yes(n + ': растёт за гонку', st(k) >= 1, st(k));
    go(2); run(122, () => { P.dmg = 0; return g.st == 'finish'; }); yes('Каскадёр: машины из потока считаются', st('tram') >= 1, st('tram'));
  }
  if (args[0] == 'shop') {
    window.__auto = 0.9; for (const c of g.UX.LIVE) { const i = g.CARS.indexOf(c), b = st('cars'); g.UX.pick(i); await w(60); go(7); run(1); say(`${c.name}: счёт машин ${st('cars')}`); } is('Коллекционер: шесть машин', [st('cars'), done('Коллекционер')], [6, true]);
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); $('tomenu').click(); await w(60); g.CASH = 3000; const u0 = st('ups'); g.tabTo('shop'); g.SHOP.pick('up'); await w(60); for (let i = 0; i < 6; i++) { g.SHOP.deck.go(i, 1); $('xgo').click(); await w(20); document.querySelector('#ask .x-key.main')?.click(); await w(20); } is('Тюнер: шесть улучшений', [st('ups') - u0, done('Тюнер')], [6, true]); say('осталось денег ' + g.CASH);
  }
  if (args[0] == 'once') {
    // счётчик и награда: задание выполняется ровно раз, краски открываются по порядку
    const D0 = g.UX.done().length; go(0); T_.forEach((t, i) => { g.stat(t[2], t[3], ['air', 'rkill', 'drift', 'top', 'cars', 'car5'].includes(t[2]) ? 1 : 0); }); const D = g.UX.done(); is('все 29 выполнены', D.length, 29); is('каждое один раз', new Set(D).size, D.length); T_.forEach(t => g.stat(t[2], 5)); is('второй раз не засчитываются', g.UX.done().length, 29); is('записано', get('done', []).length, 29);
    const got = g.RUN.got; is('наград: 29 заданий и 8 красок', [got.filter(x => x.k == 'task').length, got.filter(x => x.k == 'col').length], [29 - D0, 8]);
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); $('tomenu').click(); await w(60); g.tabTo('task'); for (let i = 0; i < 40; i++) { await w(100); if (i > 4 && !document.getAnimations().some(a => a.playState == 'running' && isFinite(a.effect?.getComputedTiming().endTime))) break; } cut('задания', $('menu')); is('строк в списке', document.querySelectorAll('.x-task').length, 29); is('все с пометкой «Готово»', document.querySelectorAll('.x-task.ok').length, 29); await snap('check/shots/qa_task.png');
  }
  if (args[0] == 'old1') { // старое сохранение: ездил на снятых машинах, число машин уже было больше шести, а задание не выполнено
    localStorage.clear(); put('tut1', 1); put('tutd', 1); put('v9', 1); put('v10', 1); put('v11', 1); put('v12', 1); put('stat', { cs: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 7: 1, 0: 1 }, cars: 7, kill: 3, drift: 210.5, top: 301.2 }); put('done', [0, 3]); put('cash', 4321); put('opt2', { map: 0, mode: 0, tod: 3, car: 5, main: 'K', q: 2, cols: { K: 3, C: 2 }, sty: { K: { sp: 9, rim: 'spW' }, C: { sp: 6, sl: 4 }, P: { hd: 4 }, T: { rf: 2 } } }); put('ups', { K: { e: 3 }, C: { e: 2, g: 1 }, P: { a: 4 } }); return end(); }
  const still = async () => { for (let i = 0; i < 60; i++) { if (!document.getAnimations().some(a => a.playState == 'running' && isFinite(a.effect?.getComputedTiming().endTime))) return; await w(100); } }; // окно считаем, когда оно уже долетело до места
  if (args[0] == 'old2') {
    is('снятая машина не выбрана', [g.CARS[g.OPT.car].off, g.OPT.main], [false, null]); is('деньги на месте', g.CASH, 4321); is('задания на месте', g.UX.done(), [0, 3]);
    is('деталь и улучшение Corvette на месте', [g.UX.sty(1).sp, g.UX.sty(1).sl, g.UX.upOf('e'), g.UX.neonOwned('C')], [6, 4, 2, true]); is('краска Corvette на месте', g.OPT.cols.C, 2);
    for (const t of ['home', 'car', 'shop', 'way', 'mode', 'task', 'net']) { g.tabTo(t); await w(500); await still(); cut('старое сохранение, ' + t, $('menu')); }
    const mem = [...document.querySelectorAll('.x-task')].find(d => d.textContent.includes('Коллекционер'))?.textContent; say('Коллекционер в списке: ' + mem);
    window.__auto = 0.9; for (const c of g.UX.LIVE) { g.UX.pick(g.CARS.indexOf(c)); go(7); run(0.5); } yes('Коллекционер выполняется и на старом сохранении', done('Коллекционер'), st('cars'));
    // снятые машины не помогают: на свежем счёте шесть старых ключей не должны закрыть задание
  }
  return end();
})();
