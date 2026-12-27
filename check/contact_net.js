// Встречи снарядов в комнате двумя окнами: net.ps1 -Js contact_net.js. Гость бьёт хозяина Роем, ракетой и ядром, хозяин ставит Сетку и Щит.
// Оба окна обязаны насчитать одно и то же: те же снаряды погашены, та же прочность сетки, повтор события ничего не снимает
(async () => {
  const { g, w, say, bad, is, yes, till, end, args } = (await import('./check/qa_lib.js')).qa(), { flatAt } = await import('./check/contact_lib.js');
  const [who, code] = args, H = who == 'host', N = g.NET, P = g.P; window.__noin = 1; window.__auto = 0.95; g.OPT.kc = 0;
  const tell = o => N.R?.presence(o), F = () => N.F[0], see = async (v, s = 60) => { const r = await till(() => (F()?.fp?.qa | 0) >= v, s); if (!r) bad('друг не дошёл до шага ' + v); return r; }, sync = async v => { tell({ qa: v }); await see(v); };
  g.UX.setName(H ? 'Хозяин' : 'Гость'); g.tabTo('net'); await w(500);
  if (H) { const R = Math.random; Math.random = () => (+code - 1000 + 0.5) / 9000; const p = N.create(); await w(80); await p; Math.random = R; is('комната создана', N.code, code); for (const [k, v] of Object.entries({ laps: 2, tod: 0, wet: 0, tr: 0, obs: 0, arm: 1 })) g.UX.nsetTo(k, v); await w(300); }
  else { for (let i = 0; i < 90 && !N.R; i++) { await N.join(code); if (!N.R) await w(1000); } is('вошёл', N.code, code); }
  if (!(await till(() => N.F.length, 110))) { bad('друг не пришёл: ' + N.err); return end(); }
  await w(1500); await sync(1); N.ready(1); if (!(await till(() => g.st == 'race', 40))) { bad('гонка не началась'); return end(); }
  const A = g.AR, hk = A.hk, c = F().car, S = flatAt(g.trk), hits = [], blk = [], hit0 = hk.hit; let seen = new Set();
  hk.block = (o => function (q, k) { blk.push([q, k]); return o.apply(this, arguments); })(hk.block); const kc = N.cb.kicked; N.cb.kicked = function (...a) { const d = P.dmg, sp = P.vx; const r = kc.apply(this, a); hits.push([a[4], +(P.dmg - d).toFixed(2), a[6]]); return r; };
  const land = []; if (!H) hk.hit = function (q, k, by, p) { if (q === c && by === P) land.push(p?.vk ?? k); return hit0.apply(this, arguments); }; // что у стрелка долетело до друга
  const money = () => [g.CASH + (g.RUN?.cash || 0), g.UX.stat().kill || 0], drive = d => { P.wr = null; P.dmg = 0; P.sh = P.ghost = P.emp = 0; P.place(S + d, 1); const v = 38; P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.speed = v; P.om.fill(v / 0.362); P.gear = 4; P.arm = []; for (const e of A.items) e.off = 9; };
  let n = 1; const list = () => [...A.done.keys()].filter(k => !seen.has(k) && !k.includes('#')).sort(), took = () => A.evs.filter(e => !seen.has(e) && e.k && e.b.tx != null).map(e => e.k).sort(); // пары «снаряд и преграда», о которых окно знает: своим счётом или по вести друга
  const scene = async (name, host, guest, want) => {
    await sync(++n); drive(H ? 0 : -75); hits.length = blk.length = 0; const m0 = money(); await sync(++n); drive(H ? 0 : -75); hits.length = blk.length = 0; land.length = 0; seen = new Set([...A.evs, ...A.walls, ...A.done.keys()]); for (const e of g.PL.pk) if (e.t == 1) e.off = 99; // аптечка между ударами спутала бы счёт урона
    await w(300); await sync(++n); // хозяин ставит Сетку, только когда гость запомнил прежние: иначе новая считалась старой, и гость стрелял мимо неё через восемь секунд
    if (H) host(); else { const net = /Сетку/.test(name); await till(() => net && A.walls.some(q => q.c === c && q.hp > 0 && !seen.has(q) && q.t > 0.3), net ? 8 : 0.5); await guest(); }
    const z = 'z' + n, tw = performance.now(), t1 = A.t; if (H) await till(() => F().fp[z], 60); else { await till(() => A.t - t1 > 3.4, 30); tell({ [z]: 1 }); } await w(700); if (n < 6) say(`игра шла со скоростью ${(((A.t - t1) * 1000) / (performance.now() - tw)).toFixed(2)} от настоящей`); const mine = list(), // хозяин ждёт, пока долетит всё, что выпустил гость
      nets = A.walls.filter(q => H ? q.c === P : q.c === c).map(q => q.hp).filter(q => q > 0), out = { l: mine, nets, h: H ? hits.length : land.length }; tell({ ['r' + n]: out }); await sync(++n); await till(() => F().fp['r' + (n - 1)], 10); const his = F().fp['r' + (n - 1)];
    is(`${name}: погашенное одинаково у обоих`, mine, his?.l); is(`${name}: сетка у обоих одна`, nets, his?.nets); say(`${name}: ${mine.length} встреч с сеткой, у хозяина попаданий ${H ? hits.filter(q => q[1] > 0).length : '?'}, урон ${H ? P.dmg.toFixed(2) : '?'}, щит принял ${blk.length}${H ? ', удары ' + JSON.stringify(hits.map(q => q.slice(0, 2))) : ''}`); is(`${name}: побед нет`, money()[1], m0[1]); is(`${name}: сколько долетело у стрелка, столько ударов у цели`, out.h, his?.h); want?.(mine);
  };
  const fire = k => { P.arm = [k]; P.sct = 0; P.mag = k ? 0 : 1; A.fire(P, 0, c); };
  await scene('Рой в Сетку', () => { P.arm = [14]; A.fire(P, 1); }, () => fire(11), m => { is('Рой в Сетку: погашено три', m.length, 3); yes('Рой в Сетку: из трёх уцелевших дошли хотя бы две', (H ? hits : land).length >= 2 && (H ? hits : land).length <= 3, H ? hits : land); });
  await scene('ракета и ядро в Сетку', () => { P.arm = [14]; A.fire(P, 1); }, async () => { fire(0); const p = [A.shots.at(-1), A.q.at(-1)], q = p[0] || p[1], L = []; for (let i = 0; i < 9; i++) { await w(80); L.push(q ? [+(q.t0 || 0).toFixed(2), Math.round(Math.hypot(q.x - c.x, q.z - c.z)), q.hp, q.dead | 0, q.win | 0, A.walls.filter(e => e.c === c).map(e => +Math.hypot(e.x - q.x, e.z - q.z).toFixed()).join()] : 0); } say('ракета: ' + JSON.stringify(L)); fire(1); }, m => { is('ракета и ядро: две встречи', m.length, 2); if (took().length == 2) is('ракета сняла одну нить, ядро две', took(), [1, 2]); if (H) yes('ослабленное ядро дошло', hits.some(q => q[0] == 1 && q[1] > 0.3), hits); });
  await scene('Рой в Щит', () => { P.arm = [5]; A.fire(P, 0); }, () => fire(11), () => H && is('Рой в Щит: урона нет', P.dmg, 0));
  // повтор той же вести ничего не меняет
  { P.arm = [14]; A.fire(P, 1); await w(500); const L = A.walls.filter(q => q.c === P && q.hp > 0).at(-1), k = L && A.key(L); if (L) { const e = [`${N.F[0].p}.999.0`, k, 1, L.x, L.y, L.z]; N.cb.met(F(), e); const a = L.hp; N.cb.met(F(), e); is('повтор события не снимает нить второй раз', [a, L.hp], [2, 2]); } else bad('сетка для повтора не встала'); }
  // кто кого сбил: у обоих одно и то же. Сначала добил ракетой Тарана, потом друг сам врезался
  const duel = async (name, dmg, guest, host, want) => {
    await sync(++n); drive(H ? 0 : -75); hits.length = 0; if (H) P.dmg = dmg; const m0 = money(); await sync(++n); drive(H ? 0 : -75); hits.length = 0; if (H) P.dmg = dmg; await w(300); let card = ''; const t0 = A.t; // часы самой игры: под нагрузкой кадров мало, и она идёт медленнее настоящих
    if (H) host?.(); else { await till(() => 0, 0.4); guest?.(); }
    let wr = 0; await till(() => { if (H ? P.wr : c.wr) wr = 1; if (H && P.wr && !card) card = ['em', 'b', 'small'].map(q => document.querySelector('#dead')?.querySelector(':scope > ' + q)?.textContent).join(' | '); return A.t - t0 > 3.4; }, 30);
    const m = money(), r = { wr, dk: m[1] - m0[1], dc: Math.round(m[0] - m0[0]), card, feed: [...document.querySelectorAll('.kl')].slice(-1).map(e => e.className + ' ' + e.textContent).join() }; tell({ ['r' + n]: r }); await sync(++n); await till(() => F().fp['r' + (n - 1)], 10); say(`${name}: ${H ? 'хозяин' : 'гость'} ${JSON.stringify(r)}`); want(r, F().fp['r' + (n - 1)]);
  };
  await duel('ядром в целого', 0, () => fire(1), null, r => { is('ядро не сбивает целую машину с одного раза', r.wr, 0); if (H) yes('урон ядра 0,84 на броню', Math.abs(P.dmg - 0.84 * (P.tough || 1)) < 0.06 || hits.some(q => Math.abs(q[1] - 0.84 * (P.tough || 1)) < 0.03), [P.dmg, P.tough, hits]); });
  await duel('ядром добил', 0.7, () => fire(1), null, r => { is('друг разбит', r.wr, 1); if (H) yes('у сбитого имя и способность', /Тебя сбил/.test(r.card) && /Гость/.test(r.card) && /Таран/.test(r.card), r.card); else is('у стрелка одна победа и 80 ₽', [r.dk, r.dc], [1, 80]); });
  await w(3500);
  await duel('сам в стену', 0.99, null, () => { P.mh = null; const s = g.T?.Vector3 ? 0 : 0; P.dmg = 0.99; let k = 0; const f = () => { if (P.wr || ++k > 200) return; P.hit = 40; P.hx = P.x; P.hz = P.z; P.hnx = Math.cos(P.yaw); P.hnz = -Math.sin(P.yaw); requestAnimationFrame(f); }; f(); }, r => { is('машина разбита', r.wr, 1); if (H) yes('сам врезался', /Сам врезался/.test(r.card), r.card); else is('чужая авария победы не даёт', [r.dk, r.dc], [0, 0]); });
  await snap(`check/shots/cnet_${who}.png`); await sync(++n); await w(500); hk.hit = hit0; return end();
})();
