// Встречи снарядов: все случаи из contact-cases.json и свои при 30, 60 и 144 кадрах, в прямом и обратном порядке списков (contact_lib.js),
// потом то же оружие в настоящей гонке. Без окна то же самое: node --import ./tools/phys/reg.mjs tools/phys/contact.mjs
// args: части через запятую; приставка снимков. rule правила на пустой дороге, all16 шестнадцать умений вперёд и назад против сетки, волны, щита и фантома,
// perks личные умения машин, room комната из двух миров с задержкой вестей, warn предупреждение о снарядах на размеченных эпизодах, live настоящая гонка (Рой в Сетку, в Щит, ядро против ракеты, крыша и улица), pic кадры к ним. Пусто: rule,warn,perks,room,live
(async () => {
  const { g, w, run, say, bad, yes, is, end, args } = (await import('./check/qa_lib.js')).qa(), part = (args[0] || 'rule,warn,perks,room,live').split(','), px = args[1] || 'ct';
  window.__noin = 1; window.__auto = 0.95; g.OPT.kc = 0; g.OPT.arm = 1; g.OPT.laps = 5; g.OPT.mode = 0; g.OPT.rv = 3; g.OPT.lvl = 3; g.OPT.wet = 0; g.OPT.tr = 0;
  const L = await import('./check/contact_lib.js'), sim = await import('./sim.js'), Arms = g.AR.constructor, env = { sim, Arms, fx: { mat: () => g.AR.im.material, scene: { add() {} } } };
  if (part.includes('rule')) for (const sl of [0, 0.08, -0.08]) {
    const R = L.cases(env, sl), ok = R.filter(r => r.ok);
    for (const r of R) if (!sl || !r.ok) (r.ok ? say : bad)(`${r.ok ? 'верно: ' : ''}${r.id} ${r.name} | ${r.good} из ${r.n}${r.same ? '' : ', исходы РАЗНЫЕ'} | ${r.sig}`);
    say(`уклон ${sl * 100} %: верно ${ok.length} из ${R.length} случаев, прогонов ${R.reduce((a, r) => a + r.good, 0)} из ${R.reduce((a, r) => a + r.n, 0)}`); await w(0);
  }
  if (part.includes('all16')) {
    const J = JSON.stringify, A = L.table(env, 60, 0), B = L.table(env, 30, 0), C = L.table(env, 144, 1); for (const r of A) say(Object.values(r).join(' | '));
    yes('таблица шестнадцати умений одинакова при 30, 60 и 144 кадрах', J(A) == J(B) && J(A) == J(C));
  }
  if (part.includes('perks')) {
    const PK = await import("./perk.js"), R = L.perks({ ...env, ...PK }).filter(r => g.CARS.some(c => c.id == r.id && !c.off)), z = v => /^0/.test(v), B = [];
    for (const r of R) { const p = PK.PERK[r.id]; if ((p.sh || p.gh || p.hop || p.flare != null) && !(z(r.rocket) && z(r.core) && z(r.bolt))) B.push(r.id + ' пропустил снаряд'); if (p.arm && z(r.open)) B.push(r.id + ' не попал'); if (p.arm && !z(r.vsShield)) B.push(r.id + ' пробил щит'); if ([2, 15].includes(p.arm?.[0]) && !z(r.vsNet)) B.push(r.id + ' прошёл сетку'); }
    yes(`личные умения живут по тем же правилам: ${R.length} машин`, !B.length, B.join('; '));
  }
  if (part.includes('room')) { const R = L.room(env), B = R.filter(r => !r.same || !r.good); yes(`комната из двух миров с задержкой 40, 120 и 250 мс и повтором вестей: ${R.length - B.length} из ${R.length} одинаково у обоих`, !B.length, B.map(r => r.name + ' ' + r.lag).join('; ')); }
  if (part.includes('room')) { const R = L.answers(env).filter(r => r.said && !r.left), B = R.filter(r => r.hit); yes(`AR.canStop обещал погасить ${R.length} раз и ни разу не ошибся`, R.length > 100 && !B.length, B); }
  if (part.includes('warn')) for (const fps of [60, 30, 144]) { const { ok, lines } = L.warnSum(L.episodes(env, fps)); lines.forEach((q, i) => (fps == 60 || i < 2) && say(q)); yes(`датчик снарядов при ${fps} кадрах: ни пропусков, ни ложных`, ok); await w(0); }
  if (part.includes('live') || part.includes('pic')) {
    const film = part.includes('pic'), raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await w(120);
    g.setCur(null); g.start(); g.setCur(null); run(14, () => g.st == 'race');
    const P = g.P, A = g.AR, H = A.hk, T = g.trk, R = g.riv, hits = [], blk = [], st = k => g.UX.stat()[k] || 0;
    const hit0 = H.hit, blk0 = H.block; H.hit = function (c, k, by, p) { const d = c.dmg || 0, r = hit0.apply(this, arguments); hits.push([c, p?.vk ?? k, by, (c.dmg || 0) - d]); return r; }; H.block = function (c, k) { blk.push([c, k]); return blk0.apply(this, arguments); };
    const flat = L.flatAt(T);
    const all = ['shots', 'q', 'mines', 'waves', 'zones', 'ice', 'holes', 'beams', 'walls', 'drg'];
    const put = (list, v = 45) => {
      for (const k of all) if (A[k]) A[k].length = 0; A.evs.length = 0; hits.length = blk.length = 0; P.wr = null; P.dmg = P.sh = P.ghost = P.emp = P.fan = P.com = 0; P.place(flat, 1); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.speed = v; P.om.fill(v / 0.362); P.gear = 4; P.arm = []; P.sct = P.mag = 0;
      R.forEach((c, i) => { const [s, d] = list[i] || [-420 - i * 60, -2]; c.wr = null; c.out = c.hid = 0; c.dmg = c.sh = c.ghost = c.emp = c.fan = c.com = 0; c.place(flat + s, d); c.v = v; c.arm = []; c.fcd = 99; });
      g.cc.init = 0; run(0.25);
    };
    A.err = () => 0; // промах соперника по жребию (SURE) встречам снарядов мешает
    const hush = () => { for (const e of A.items) e.off = 9; R.forEach(c => { c.fcd = 99; c.pkC = 99; if (!c.keep) c.arm = []; }); g.PL.cars.length = 0; for (const p of A.shots) if (p.win == null) p.win = true; /* каждый двенадцатый выстрел легенды нарочно мимо: здесь случай не нужен */ };
    const go = async (s, f, shots = []) => { for (let i = 0; i < Math.round(s * 60); i++) { hush(); g.advance(1 / 60); if (film) g.draw(); const n = shots.findIndex(q => !q.ok && (typeof q.at == 'function' ? q.at() : i >= q.at * 60)); if (film && n >= 0) { shots[n].ok = 1; await snap(`check/shots/${px}_${shots[n].n}.jpg`); } if (f?.(i)) break; } };
    const key = (c, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true }));
    const money = () => [g.CASH, g.RUN?.cash || 0, st('kill'), st('arm'), st('earn')], nets = () => A.walls.filter(q => q.c === P), ne = () => A.evs.filter(e => e.k && e.b.tx != null);
    // 1. Сетка против Роя. Игрок второй, первый слот Сетка, второй Очередь, Рой летит сзади, игрок отпускает X
    {
      put([[640, 1], [-85, 1]]); P.arm = [14, 0]; const m0 = money();
      if (film) key('KeyX', 1); await go(0.3, null, film ? [{ at: 0.2, n: '1a_before' }] : []); if (film) key('KeyX', 0); else { key('KeyX', 1); key('KeyX', 0); }
      await go(0.45); if (film) g.key.KeyB = 1; const w0 = nets()[0]; yes('X поставил Сетку за машиной, Очередь осталась в кармане', !!w0 && P.arm.length == 1 && P.arm[0] === 0, [A.walls.length, P.arm]);
      R[1].arm = [11]; R[1].keep = 1; A.fire(R[1], 0, P); R[1].keep = 0; let n6 = 0; const cnt = () => ne().length;
      await go(3.2, () => { n6 = Math.max(n6, A.shots.length); return n6 && !A.shots.length && !A.q.length; }, film ? [{ at: () => A.shots.length > 3, n: '1b_fly' }, { at: () => cnt() == 1, n: '1c_one' }, { at: () => cnt() == 2, n: '1d_two' }, { at: () => cnt() == 3, n: '1e_three' }, { at: () => cnt() == 3 && hits.length, n: '1f_rest' }] : []);
      const E = ne(), h = hits.filter(q => q[2] === R[1] && q[0] === P).length; is('Рой в Сетку: погашено три, прошло три, событий по одному на ракету', [E.length, new Set(E.map(e => e.a.id)).size, h], [3, 3, 3]); yes('Сетка потеряла все три нити', w0?.hp === 0, w0?.hp);
      is('за перехват ни денег, ни побед', money(), m0); say(`урон от трёх прошедших ${hits.reduce((a, q) => a + (q[0] === P ? q[3] : 0), 0).toFixed(2)}, разом в воздухе было до ${n6}`); if (film) g.key.KeyB = 0;
    }
    // 2. То же со Щитом
    {
      put([[640, 1], [-85, 1]]); P.arm = [5, 0]; const m0 = money(); if (film) g.key.KeyB = 1; A.fire(P, 0); await go(0.2); R[1].arm = [11]; R[1].keep = 1; A.fire(R[1], 0, P); R[1].keep = 0;
      await go(3.2, i => i > 30 && !A.shots.length && !A.q.length, film ? [{ at: () => blk.length == 2, n: '2_shield' }] : []); is('Рой в Щит: шесть ударов принял, урона нет', [blk.filter(q => q[0] === P).length, hits.filter(q => q[0] === P).length], [6, 0]); is('за щит ни денег, ни побед', money(), m0); if (film) g.key.KeyB = 0;
    }
    // 3. Легенда встречает ядро ракетой: ядро теряет одну из трёх, на двух оставшихся нитях гаснет
    {
      put([[130, 1], [640, 1]]); const c = R[0]; P.arm = [1]; A.cast(c, () => A.use(c, 14, 1)); await go(0.5); const w1 = A.walls.find(q => q.c === c); if (w1) w1.hp = 2; const h = A.fire(P, 0, c), p = A.shots.find(q => q.c === P);
      await go(0.08); const cs = p ? A.canStop(Object.assign(c, { arm: [0, 14] }), p) : []; c.arm = []; A.cast(c, () => A.launch(c, 0, P, 1));
      await go(3, i => i > 10 && !A.shots.length, film ? [{ at: () => p?.hp == 2, n: '3a_two' }, { at: () => p?.hp <= 0, n: '3b_zero' }] : []);
      yes('ядро вылетело', !!h && !!p); is('ракета сняла одну, сетка две, соперник цел', [A.evs.filter(e => e.k).map(e => e.k), p?.hp, w1?.hp, hits.filter(q => q[0] === c).length], [[1, 2], 0, 0, 0]); say('чем соперник может ответить (canStop): ' + JSON.stringify(cs) + ', до удара ' + cs.t?.toFixed(2) + ' с');
    }
    // 4. Свои снаряды проходят свою Сетку
    {
      put([[-200, 1], [640, 1]]); P.arm = [14, 0]; A.fire(P, 1); await go(0.4); P.sct = 0; P.mag = 1; A.fire(P, 1, R[0]); await go(1.6, i => i > 20 && !A.shots.length); is('свои ракеты сквозь свою Сетку: нити целы, событий нет', [nets()[0]?.hp, ne().length], [3, 0]); say('ими попал ' + hits.filter(q => q[2] === P).length);
    }
    // 5. Крыша и улица разом: Сетка на крыше не ловит ракету внизу и ловит ракету наверху
    const D = (T.dia || []).find(q => q.b?.roof || q.roof), b = D && (D.b || D);
    if (b) {
      put([[640, 1], [700, 1]]); const c = R[1], at = u => { const p = b.pts[Math.max(1, Math.min(b.pts.length - 2, Math.round(u / b.st)))]; return [p[0], p[1], Math.atan2(p.t[0], p.t[1]), b.h(p[2])]; }, u1 = (b.r1 + b.r2) / 2, [x1, z1, y1, h1] = at(u1), [x0, z0, y0, h0] = at(Math.max(b.r0 ?? b.r1, b.r1) + 6);
      const from = { nm: 'сверху', me: 0, x: x0, z: z0, yaw: y0, vx: 0, vz: 0, speed: 0, s: D.s0, cid: 90, arm: [], f: c.f, d: 0 }, own = { nm: 'хозяин', me: 0, x: x1, z: z1, yaw: y1, vx: 0, vz: 0, speed: 0, s: D.s0, cid: 91, arm: [], f: c.f, d: 0 }, y00 = H.y, ph = { from: h0, own: h1 }; H.y = q => (q === from ? T.gy(from.x, from.z) + ph.from : q === own ? T.gy(own.x, own.z) + ph.own : q.low != null ? T.gy(q.x, q.z) + (q.low ? 0 : h1) : y00(q));
      const [x2, z2] = at(Math.min(b.r2 - 4, u1 + 26)), aim = low => { const o = { ...own, x: x2, z: z2, low }; return o; }, shot = low => { ph.from = low ? 0 : h0; const k = A.shots.length; A.cast(from, () => A.launch(from, 1, aim(low), 0)); return Object.assign(A.shots[k], { h: Math.atan2(x1 - x0, z1 - z0), win: true }); };
      A.cast(own, () => A.use(own, 14, 1)); const w2 = A.walls.find(q => q.c === own);
      say(`крыша: высота настила ${h1.toFixed(1)} м, сетка на ${(w2?.y - T.gy(w2.x, w2.z)).toFixed(1)} м`); await go(0.5); const lo = shot(1), hi = shot(0); say(`ракеты вылетели на высоте ${(lo.y - T.gy(lo.x, lo.z)).toFixed(1)} и ${(hi.y - T.gy(hi.x, hi.z)).toFixed(1)} м`); const tr = [[], []]; await go(3, i => { /* нижнее держим у самой земли: под настилом езды нет, проверяем только высоту */ if (!lo.dead) { lo.y = T.gy(lo.x, lo.z) + 0.7; lo.g0 = null; } [lo, hi].forEach((p, j) => i % 3 || p.dead || tr[j].push([Math.round(Math.hypot(p.x - x1, p.z - z1)), +(p.y - T.gy(p.x, p.z)).toFixed(1)].join('/'))); return !A.shots.length; }); say(`путь (метров до сетки/высота): нижняя ${tr[0].join(' ')}; верхняя ${tr[1].join(' ')}`);
      const e = A.evs.filter(q => q.k); say('события: ' + e.map(q => `${q.a === lo ? 'нижняя' : q.a === hi ? 'верхняя' : '?'} −${q.k} на высоте ${(q.y - T.gy(q.x, q.z)).toFixed(1)}`).join(', ')); yes('Сетка на крыше погасила верхнее ядро', e.some(q => q.a === hi)); yes('нижнее её не задело', !e.some(q => q.a === lo)); H.y = y00;
    } else say('на этой карте крыш нет');
    H.hit = hit0; H.block = blk0; window.requestAnimationFrame = raf;
  }
  return end();
})();
