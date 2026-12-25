// Съёмка движения по кадрам. Время в игре идёт по нашей команде, поэтому лист кадров точный, даже если компьютер занят.
// args: "папка/приставка;части;шаг мс;длина мс". Папка без пути: check/shots. Собрать лист: python check/sheet.py папка/приставка_часть
//   boot заставка, home главное окно, tabs переходы между окнами, pick смена машины, go уезжает на старт, grid решётка и отсчёт,
//   real настоящий запуск внутри страницы (без звука): полоса загрузки, заставка, смена машин, отъезд; ищет длинные кадры
//   calm «меньше движения»: сцен нет, всё сразу на месте
//   snd громкость звуков окон без колонок: пик и средняя в децибелах
//   fin победа, lose поражение, end конец режима с очками, solo старт без соперников, again старт ещё раз, gift награды, room комната, netgo общий старт в комнате, icons все значки, hitch длинные кадры при смене машин (настоящее время)
(async () => {
  const g = __g, [p, l, st0, len0] = (window.__args || 'an;home').split(';'), L = (l || 'home').split(','), out = [], $ = i => document.getElementById(i);
  const dir = /[\\/]/.test(p) ? p : 'check/shots/' + p, STEP = +st0 || 0, LEN = +len0 || 0;
  const RT = setTimeout.bind(window), RC = clearTimeout.bind(window), RAF = requestAnimationFrame.bind(window), PN = performance.now.bind(performance), w = t => new Promise(q => RT(q, t));
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  let ok = true, V = PN(), Q = [], TM = new Map(), id = 1e6, on = 0;
  // своё время: кадр, таймеры и анимации страницы шагают вместе
  const take = () => {
    on = 1; V = PN(); performance.now = () => V;
    window.requestAnimationFrame = f => (Q.push(f), ++id);
    window.setTimeout = (f, ms = 0, ...a) => (TM.set(++id, { at: V + (+ms || 0), f, a }), id);
    window.clearTimeout = i => (TM.delete(i), RC(i));
  };
  const free = () => {
    if (!on) return;
    on = 0; delete performance.now; window.requestAnimationFrame = RAF; window.setTimeout = RT; window.clearTimeout = RC;
    for (const a of document.getAnimations()) if (a.__v) a.play();
    for (const f of Q) RAF(f);
    for (const t of TM.values()) RT(() => t.f(...t.a), Math.max(0, t.at - V));
    Q = []; TM.clear();
  };
  const tick = (ms = 1000 / 60) => {
    V += ms;
    for (const [i, t] of [...TM]) if (t.at <= V) { TM.delete(i); t.f(...t.a); }
    for (const a of document.getAnimations()) {
      if (!a.__v) { a.__v = 1; a.pause(); }
      if (a.playState != 'paused') continue;
      const e = a.effect?.getComputedTiming().endTime ?? 0, c = (+a.currentTime || 0) + ms;
      if (c >= e) a.finish(); else a.currentTime = c;
    }
    const q = Q; Q = []; for (const f of q) f(V);
  };
  const run = ms => { for (let t = 0; t < ms - 1; t += 1000 / 60) tick(); };
  // снимок занимает треть секунды: всё, что успело начаться, перед ним останавливаем
  const stay = () => { if (on) for (const a of document.getAnimations()) if (!a.__v) { a.__v = 1; a.pause(); a.currentTime = 0; } };
  const cap = async n => { stay(); await snap(`${dir}_${n}.png`); };
  // лист: кадр каждые step мс, всего len мс
  const film = async (n, step, len, from = 0) => {
    step = STEP || step; len = LEN || len;
    if (from) run(from);
    for (let t = from; t <= from + len; t += step) { await cap(`${n}_${String(Math.round(t)).padStart(5, '0')}`); run(step); }
    out.push(`${n}: ${Math.floor(len / step) + 1} кадров, шаг ${step} мс`);
  };
  const clean = () => { window.__noin = window.__auto = 0; };
  g.CASH = 12500; g.upUI(); clean();
  await w(1200);
  try {
    if (L.includes('real')) {
      window.requestAnimationFrame = () => 0; // эта игра ждёт, пока вторая работает
      const o = JSON.parse(localStorage.getItem('pk_opt2') || '{}'); o.vol = 0; localStorage.setItem('pk_opt2', JSON.stringify(o));
      const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:99999'; f.src = 'index.html?real'; document.body.append(f);
      const t0 = PN(), B = [], T = () => Math.round(PN() - t0); let W, n = 0;
      while (!(W = f.contentWindow)?.ready) { await w(40); const b = W?.document?.querySelector?.('#load .bar i'); if (b) { const m = new DOMMatrix(W.getComputedStyle(b).transform); B.push([T(), +(1 + m.m41 / (b.offsetWidth || 1)).toFixed(3)]); } if (T() > n * 2500 && b) await snap(`${dir}_load${n++}.png`); if (T() > 150000) throw Error('вторая игра не загрузилась'); }
      out.push('загрузка ' + T() + ' мс, этапы ' + JSON.stringify(W.__ldT) + ' ' + JSON.stringify(W.__boot));
      const back = B.filter((q, i) => i && q[1] < B[i - 1][1] - 0.004).length, leap = Math.max(...B.map((q, i) => (i ? q[1] - B[i - 1][1] : 0))); out.push(`полоса: назад ${back}, самый большой шаг ${(leap * 100).toFixed(1)}%, последняя ${B.at(-1)}`); if (back) ok = false;
      const F = []; let a = PN(), go = 1, tag = 'заставка'; const fr = () => { const b = PN(); F.push([b - a, tag, T()]); a = b; go && W.requestAnimationFrame(fr); }; W.requestAnimationFrame(fr);
      const phase = async (n, ms) => { tag = n; await w(ms); };
      await phase('заставка', 5200); const G = W.__g; if (W.document.querySelector('#how:not([hidden])')) { out.push('открылось «Как играть»'); W.document.querySelector('#how .x-low button:last-child').click(); }
      for (const c of G.UX.LIVE) { G.UX.pick(G.CARS.indexOf(c)); await phase('машина ' + c.id, 1100); }
      for (const t of ['way', 'shop', 'task', 'car', 'home']) { G.tabTo(t); await phase('окно ' + t, 800); }
      W.document.getElementById('xgo').click(); await phase('отъезд', 1700); await phase('шторка и решётка', 5000); await phase('старт', 5000); go = 0;
      const by = {}; for (const [d, t, at] of F) (by[t] ||= []).push([d, at]);
      for (const t in by) { const D = by[t].map(q => q[0]), m = by[t].reduce((x, y) => (y[0] > x[0] ? y : x)); out.push(`${t}: худший ${m[0].toFixed(0)} мс на ${m[1]}, дольше 34 мс: ${D.filter(x => x > 34).length} из ${D.length}`); }
      out.push('звук готов: ' + G.snd.ready + ', голосов ' + Object.keys(G.snd.eb).length + ', состояние ' + G.st); await snap(`${dir}_real.png`); f.remove(); window.requestAnimationFrame = RAF;
    }
    if (L.includes('calm')) {
      window.requestAnimationFrame = () => 0; const o = JSON.parse(localStorage.getItem('pk_opt2') || '{}'); o.vol = 0; o.laps = 1; o.mode = 0; localStorage.setItem('pk_opt2', JSON.stringify(o));
      const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:99999';
      f.srcdoc = (await (await fetch('index.html')).text()).replace('<head>', '<head><base href="game://play/"><script>{const m=window.matchMedia.bind(window);window.matchMedia=q=>/reduced-motion/.test(q)?{matches:true,addEventListener(){},addListener(){}}:m(q);window.onerror=e=>(window.__er=(window.__er||"")+e)}</script>'); document.body.append(f);
      const t0 = PN(); while (!f.contentWindow?.ready) { await w(200); if (PN() - t0 > 120000) throw Error('вторая игра не загрузилась'); }
      const W = f.contentWindow, G = W.__g, D = W.document; await w(1200); const is = (n, v) => { out.push((v ? 'верно: ' : 'ПЛОХО: ') + n); if (!v) ok = false; };
      is('заставки нет, меню на месте', !G.SC.on && !D.querySelector('#load') && !D.querySelector('#menu').classList.contains('veil')); for (const t of ['way', 'shop', 'home']) { G.tabTo(t); await w(60); } is('окно открылось сразу', getComputedStyle(D.querySelector('.x-page[data-p=home] .x-key')).opacity == 1); await snap(`${dir}_calm1.png`);
      D.getElementById('xgo').click(); await w(400); is('старт без отъезда', G.st == 'grid' && !G.SC.on); await w(7000); is('гонка пошла', G.st == 'race');
      G.riv.forEach((c, i) => c.place(100 + i * 10, 3)); G.P.place(G.trk.L - 30, 0); G.P.lapN = 1; G.P.vx = Math.sin(G.P.yaw) * 40; G.P.vz = Math.cos(G.P.yaw) * 40; await w(6000); is('итоги показаны целиком', G.st == 'finish' && !D.querySelector('#over').hidden && !D.querySelector('.x-paid div[style*=hidden]')); await snap(`${dir}_calm2.png`);
      is('ошибок нет ' + (W.__er || ''), !W.__er); f.remove(); window.requestAnimationFrame = RAF;
    }
    if (L.includes('snd')) {
      const S = g.snd; g.OPT.vol = 0; S.levels(0, 1, 1); S.start(); await w(4000); const c = S.ctx, A = c.createAnalyser(), B = new Float32Array((A.fftSize = 2048)); S.bus.connect(A); S.eg.gain.value = 0;
      const one = async (n, f, ms = 700) => { let pk = 0, m = 0, k = 0; f(); const t = PN(); while (PN() - t < ms) { A.getFloatTimeDomainData(B); for (const v of B) { pk = Math.max(pk, Math.abs(v)); m = Math.max(m, 0); } let q = 0; for (const v of B) q += v * v; m = Math.max(m, q / B.length); k++; await w(12); } out.push(`${n}: пик ${pk.toFixed(2)}, самое громкое ${(10 * Math.log10(m + 1e-9)).toFixed(0)} дБ`); await w(250); };
      await one('тишина', () => {}); await one('прежний щелчок', () => S.beep(620, 0.025)); await one('светофор', () => S.beep(440)); await one('удар оружия для сравнения', () => S.arm(1));
      for (const k in g.SC.UIS) await one(k, () => g.SC.UIS[k](k == 'whoosh' ? 0.7 : k == 'star' ? 1 : 0.5), 1100);
      S.eg.gain.value = 1; await one('мотор завёлся и рыкнул', () => g.SC.rev(0.3, 6400, 1.9), 2000);
    }
    if (L.includes('hitch')) {
      const N = () => PN();
      for (const [c, i] of g.CARS.map((c, i) => [c, i]).filter(x => !x[0].off)) {
        const F = []; let run_ = 1, a = N(); const f = () => { const b = N(); F.push(b - a); a = b; if (run_) RAF(f); }; RAF(f);
        await w(400); F.length = 0; g.UX.pick(i); await w(1500); run_ = 0; await w(60);
        out.push(`${c.id}: самый длинный кадр ${Math.max(...F).toFixed(0)} мс, больше 25 мс: ${F.filter(x => x > 25).length} из ${F.length}`);
        if (Math.max(...F) > 90) { ok = false; out.push('ПЛОХО: заминка'); }
      }
    }
    if (L.includes('boot') && g.SC?.boot) { take(); g.SC.boot(1); await film('boot', 250, 4750); g.SC.skip?.(); run(900); free(); }
    if (L.includes('home')) { g.tabTo('home'); take(); run(1500); await film('home', 400, 2000); free(); }
    if (L.includes('tabs')) {
      g.tabTo('home'); take(); run(2200);
      for (const t of ['way', 'mode', 'car', 'shop', 'task', 'net', 'home']) { g.tabTo(t); await film('t' + t, 80, 480); run(500); }
      free();
    }
    if (L.includes('cancel')) {
      // отмена на полпути: пять окон за полсекунды, потом всё должно стоять на месте
      g.tabTo('home'); take(); run(1500);
      for (const t of ['way', 'car', 'home', 'task', 'shop', 'home', 'mode']) { g.tabTo(t); run(70); }
      await cap('cancel_a'); run(900); await cap('cancel_b');
      const on_ = [...document.querySelectorAll('.x-page')].filter(e => getComputedStyle(e).display != 'none').map(e => e.dataset.p); out.push('видно окон: ' + on_); if (on_.join() != 'mode') ok = false;
      const mv = [...document.querySelectorAll('.x-page.on .x-wing, .x-page.on .x-wing > *')].filter(e => { const s = getComputedStyle(e); return +s.opacity < 0.7 || (s.translate != 'none' && !/^0px/.test(s.translate)); }); out.push('не доехало: ' + mv.length); if (mv.length) ok = false;
      free();
    }
    if (L.includes('pick')) { g.tabTo('car'); take(); run(1500); g.UX.pick(g.nextCar?.(g.OPT.car, 1) ?? 6); await film('pick', 120, 1560); free(); }
    if (L.includes('go')) { g.tabTo('home'); take(); run(1800); g.setCur(null); $('xgo').click(); await film('go', 150, 2550); free(); }
    if (L.includes('grid')) { g.setCur(null); g.OPT.mode = 0; g.OPT.tod = 3; take(); g.start(); g.setCur(null); await film('grid', 400, 9600); free(); }
    for (const [n, win] of [['fin', 1], ['lose', 0]]) if (L.includes(n)) {
      g.setCur(win ? 0 : null); g.OPT.mode = 0; g.OPT.laps = 1; g.OPT.tod = 3; window.__noin = 1; window.__auto = 0.9; g.start(); if (win) g.setCur(0); else g.setCur(null); g.todSet();
      for (let i = 0; i < 60 * 9; i++) g.advance(1 / 60);
      // до черты сто метров: победитель впереди, проигравший за всеми
      const T = g.trk, D = T.L - 100; g.P.place(D, 1); g.P.vx = Math.sin(g.P.yaw) * 55; g.P.vz = Math.cos(g.P.yaw) * 55; g.P.lapN = 1; g.RUN.kill = 4; g.RUN.cash = 640;
      g.riv.forEach((c, i) => { c.place(win ? D - 40 - i * 16 : D + 90 - i * 10, i % 2 ? 3 : -3); c.v = 50; c.wr = null; c.arm = []; c.fcd = 99; });
      take(); clean(); window.__auto = 0.9; for (let i = 0; i < 600 && g.st != 'finish'; i++) tick(); window.__auto = 0;
      out.push(n + ': ' + g.st + ' ' + (g.fin?.t || '')); await film(n, 400, 11600); free();
      window.__noin = 1; $('tomenu')?.click(); await w(1500); clean();
    }
    if (L.includes('end')) {
      g.setCur(null); g.OPT.mode = 3; g.OPT.tod = 1; window.__noin = 1; window.__auto = 0.9; g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 60 * 12; i++) g.advance(1 / 60);
      g.RUN.score = 9400; g.RUN.barrel = 2; g.RUN.jump = 7; take(); clean(); window.__auto = 0; g.endMode(); await film('end', 400, 7600); free(); window.__noin = 1; $('tomenu')?.click(); await w(1200); clean();
    }
    for (const [n, m, a] of [['solo', 4, 0], ['again', 0, 1]]) if (L.includes(n)) { g.setCur(null); g.OPT.mode = m; g.OPT.tod = 2; take(); g.grid(); g.mode('grid', a); await film(n, 300, 4800); free(); }
    if (L.includes('gift') && g.SC?.gift) {
      g.tabTo('home'); take(); run(600);
      g.SC.gift([{ k: 'way', t: 'Дворы', s: 'Открыта ступень 2', n: 2 }, { k: 'task', t: 'Первая кровь', s: 'Выбей соперника' }, { k: 'col', t: 'Матовый чёрный', s: 'Новая краска', c: 0x0a0a0b }]);
      await film('gift', 200, 5600); free();
    }
    if (L.includes('room')) {
      const N = g.NET, was = [N.R, N.code, N.F, N.host], F = [{ p: 1, slot: 0, fp: { car: 6, r: 1, nm: 'Константин', col: 0xd9480f } }, { p: 2, slot: 1, fp: { car: 11, r: 0, nm: 'Бобур', col: 0x0b2f86 } }, { p: 3, slot: 2, fp: { car: 12, r: 1, nm: 'Анна', col: 0xd9d8d2 } }];
      for (let k = 1; k <= 3; k++) { Object.assign(N, { R: { presence: async () => {} }, code: '4821', host: 1, F: F.slice(0, k) }); g.tabTo('home'); g.tabTo('net'); await w(2200); await cap('room' + k); }
      [N.R, N.code, N.F, N.host] = was; g.tabTo('home');
    }
    if (L.includes('netgo')) {
      const N = g.NET, was = [N.R, N.code, N.F, N.host]; Object.assign(N, { R: { presence: async () => {}, peers: () => [], emit: async () => {} }, code: '4821', host: 1, rdy: 1, F: [{ p: 1, slot: 0, fp: { car: 6, r: 1, nm: 'Константин', col: 0xd9480f } }, { p: 2, slot: 1, fp: { car: 11, r: 1, nm: 'Бобур', col: 0x0b2f86 } }] });
      g.tabTo('net'); await w(1500); N.launch(1, PN() + 900); const S = []; for (let i = 0; i < 34; i++) { S.push(g.SC.on || g.st); if (i % 4 == 0) await cap('netgo_' + String(i * 250).padStart(5, '0')); await w(250); }
      out.push('общий старт: ' + S.filter((q, i) => q != S[i - 1]).join(' > ') + ', камера ' + g.st); if (g.st != 'race') { ok = false; out.push('ПЛОХО: гонка не началась'); }
      [N.R, N.code, N.F, N.host] = was;
    }
    if (L.includes('icons')) {
      const I = await import('./icons.js'), d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:999;background:#3a4145;display:grid;grid-template-columns:repeat(9,1fr);gap:6px;padding:10px;font:600 13px Sofia;color:#eef2f0;align-content:start';
      for (const k in I.IC) { const e = document.createElement('div'); e.style.cssText = 'background:#14191b;display:flex;align-items:center;gap:10px;padding:8px'; for (const z of [64, 26, 18]) { const s = I.icon(k); s.firstChild.style.cssText = `width:${z}px;height:${z}px`; e.append(s); } e.append(k); d.append(e); }
      document.body.append(d); await w(500); await cap('icons'); d.remove(); out.push('значков: ' + Object.keys(I.IC).length);
    }
  } catch (e) { ok = false; out.push('ПЛОХО: ' + e.stack); }
  free();
  return { ok, out };
})();
