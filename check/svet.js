// Картинка мира одинаковыми кадрами: «до» и «после» из одной точки, город и открытые карты за одну загрузку.
// args: "приставка;кадры через запятую (без них весь набор карты);h приборы видны;код перед съёмкой". Кадр: имя!время суток!погода!место!камера[!вбок!вверх!вперёд]
// Пятое слово аргумента: имена проб из VARS через +, каждая снимается с того же места после обычного кадра (имя_проба)
// Место: район:доля, метр дороги, T0 и T1 въезд и выезд тоннеля со сдвигом (T1-40). Камеры: h погоня с машинами, остальные как в env.js (l e+ e- n+ n- u+ u- f)
// Седьмое слово: несколько карт за один запуск, «карта@качество=кадры» через * (качество можно не писать): 10@3=A!2!1!1500!h,B!2!0!3500!h*11=... Восьмое пишет сам: когда начали. После 220 секунд новую карту не открывает
// Место F0:0.5 это середина второй дороги развилки 0
(async () => {
  const g = __g, [p, list0, hud, pre, vars, qu, plan, t0 = Math.round(performance.timeOrigin)] = (window.__args || 'sv').split(';'), out = [], PL_ = plan ? plan.split('*') : [], left = () => 295e3 - (Date.now() - t0);
  let list = list0;
  if (plan) {
    const [mq, l] = PL_[0].split('='), [m, ql = ''] = mq.split('@'); list = l;
    if ((g.OPT.map | 0) != +m || (ql && g.OPT.q != +ql)) {
      if (ql) localStorage.setItem('pk_opt2', JSON.stringify({ ...JSON.parse(localStorage.getItem('pk_opt2') || '{}'), q: +ql }));
      setTimeout(() => (location.search = '?check&map=' + m), 80);
      return { next: [p, '', hud, pre, vars, qu, plan, t0].join(';') };
    }
    out.push(...JSON.parse(localStorage.getItem('svet_out') || '[]'), 'карта ' + m);
  }
  const cv = document.getElementById('gl');
  // шестое слово: качество 0..3, игра перезагружается с ним и продолжает
  if (qu && g.OPT.q != +qu) { localStorage.setItem('pk_opt2', JSON.stringify({ ...JSON.parse(localStorage.getItem('pk_opt2') || '{}'), q: +qu })); setTimeout(() => location.reload(), 80); return { next: window.__args }; }
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9;
  const raf = window.requestAnimationFrame, rnd = Math.random; let sd = 1;
  window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 120));
  g.PF.start(0, 0); g.PF.step = () => {}; if (!hud && g.HU?.gl) g.HU.gl.draw = () => {};
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = cv.width; S.height = cv.height;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const T = g.trk, G = T.gr, city = !!T.free, L = T.L, W = i => ((i % T.N) + T.N) % T.N, map = g.OPT.map | 0;
  const SETS = {
    0: 'A1!0!0!down:.4!h,A2!0!0!old:.3!e+,A3!0!0!sea:.6!f,A4!0!0!tech:.25!e+,A5!0!0!hwy:.4!h,A6!0!0!neon:.62!n-,E1!0!0!T1-60!h,B1!3!0!down:.4!h,B2!3!0!neon:.3!h,C1!2!1!neon:.3!h,C2!2!1!down:.55!e+,C3!2!1!down:.55!h,E2!2!1!T1-50!h,D1!0!2!down:.4!h,D2!0!2!hwy:.4!h,D3!0!1!old:.35!h',
    1: 'A1!0!0!300!h,A2!0!0!4560!h,A3!0!0!9100!h,A4!0!0!13060!u+,B1!1!0!6050!h,C1!2!1!4560!h,D1!0!2!4560!h',
    2: 'A1!0!0!420!h,A2!0!0!9330!h,A3!0!0!15100!h,A4!0!0!420!u+,B1!1!0!2220!h,C1!2!1!15100!h,D1!0!2!9330!h',
    3: 'A1!0!0!900!h,A2!0!0!3400!h,A3!0!0!14540!h,A4!0!0!3400!u+,B1!1!0!18100!h,C1!2!1!900!h',
  };
  const tun = city ? [G.TA, G.TB] : T.tunnels?.[0] ? [T.tunnels[0].a, T.tunnels[0].b] : [0, 300];
  let dq = 0;
  const pos = q => { dq = 0; if (/^F\d/.test(q)) { const [k, u] = q.slice(1).split(':'), F = T.forks[+k], s = (F.s0 + F.len * +u) % L; dq = F.C[W(Math.round(s / T.ds))]; return s; } const m = /^T([01])([+-]\d+)?$/.exec(q); if (m) return tun[+m[1]] + +(m[2] || 0); if (!isNaN(q)) return +q; const [k, u] = q.split(':'); let a = G.zs0(k), b = G.zs1(k); if (b < a) b += L; return (a + (b - a) * +u) % L; };
  const fr = s => { const i = W(Math.round(s / T.ds)); return { x: T.x[i], z: T.z[i], y: T.y[i], tx: T.tx[i], tz: T.tz[i] }; };
  const pt = (s, d, h) => { const f = fr(s); return [f.x + f.tz * d, f.y + h, f.z - f.tx * d]; };
  const cam = (s, k) => {
    const c = k[0], e = k[1] == '-' ? -1 : 1, V = { l: [pt(s, 1.5, 1.6), pt(s + 60, 0, 5), 62], e: [pt(s, e * 2, 1.7), pt(s + 13, e * 20, 5.6), 62], n: [pt(s, e * 11.4, 1.65), pt(s + 5, e * 18, 1.9), 60], u: [pt(s, -e * 6, 30), pt(s + 60, e * 26, 12), 60], f: [pt(s, 0, 46), pt(s + 300, 0, 24), 50] }[c];
    g.cam.up.set(0, 1, 0); g.cam.position.set(...V[0]); g.cam.lookAt(...V[1]); g.cam.fov = V[2]; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true);
    if (!city) { const m = g.cam.matrixWorld.elements; g.W.update(g.cam.position, -m[8], -m[10]); }
  };
  if (pre) { try { (0, eval)(pre); } catch (e) { out.push('код: ' + e.message); } }
  // пробы: правят таблицы и числа готового кадра на месте, потом возвращают как было
  const SKJ = await import('./sky.js'), TODM = SKJ.TOD, sky = t => { g.SK.set(t, 1, 0); g.SK.flush(); g.scene.environment = g.SK.env.texture; };
  const tab = (t, o) => (T0, w) => { if (T0 != t || w) return null; const b = {}; for (const k in o) { b[k] = TODM[t][k]; TODM[t][k] = o[k]; } const go = () => { g.todSet(); sky(t); for (let i = 0; i < 6; i++) g.draw(); }; go(); return () => { Object.assign(TODM[t], b); go(); }; };
  // то же для дождя: числа берутся множителями от готовых
  const wet = (t, w, k, o) => (T0, W0) => { if (T0 != t || W0 != w) return null; const D = SKJ.todOf(t, w), b = { ...D }; for (const q in k) D[q] = D[q].map(v => v * k[q]); Object.assign(D, o); const go = () => { g.todSet(); g.SK.set(t, 1, w); g.SK.flush(); g.scene.environment = g.SK.env.texture; for (let i = 0; i < 6; i++) g.draw(); }; go(); return () => { Object.assign(D, b); go(); }; };
  const VARS = {
    r1: wet(0, 2, { z: 1.2, m: 1.2, h: 1.28, s: 1.28, sun: 1.4, am: 1.3, bm: 1.3 }, { key: -2.85, ei: [2.2, 1.8] }),
    n1: tab(0, { vib: [1.1, 1.14, 0.3, 0.34], z: [0.07, 0.185, 0.46], m: [0.19, 0.38, 0.71], h: [0.5, 0.66, 0.85], et: [1.02, 1, 0.98], grc: [0.97, 1.0, 1.05], grh: [1.05, 1.0, 0.93] }),
    n2: tab(0, { vib: [1.0, 1.1, 0.3, 0.34], z: [0.075, 0.19, 0.45], m: [0.21, 0.39, 0.69], h: [0.55, 0.68, 0.84], et: [0.96, 1, 1.05], grc: [0.92, 0.99, 1.1], grh: [1.07, 1.01, 0.91], li: 8.4, ei: [1.45, 1.0], fog: [0.00075, 0.0006], vl: 0.8 }),
  };
  // карта крыш (rain.js): сколько клеток чем-то закрыто и что она знает о тоннеле
  const roofs = t => { const R = g.RN; if (!R?.H) return; let n = 0, m = -1e9; for (const v of R.H) { if (v > -100) n++; if (v > m) m = v; } const q = [.1, .3, .5, .7, .9].map(u => fr(tun[0] + (tun[1] - tun[0]) * u)).map(f => R.hi(f.x, f.z).toFixed(1)); out.push(`карта крыш ${t}: закрыто ${((100 * n) / R.H.length).toFixed(1)}%, выше всего ${m.toFixed(0)}, тоннель ${q}, область ${R.area.map(v => v.toFixed(0))}`); };
  let was = '', rf = 0;
  for (const q of (list || SETS[map]).split(',')) {
    const [n, tod, wet, at, k] = q.split('!'), P = g.P, s = pos(at), key = tod + wet;
    if (key != was) {
      was = key;
      g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.OPT.wet = +wet; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); g.SK?.flush?.();
      for (let i = 0; i < 300; i++) g.advance(1 / 60);
    }
    sd = 7 + ((s * 10) | 0) * 31; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
    if (plan && left() < 25e3) { out.push(n + ' не успел'); break; }
    const h = k == 'h', v = h ? 44 : 2;
    P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, h ? dq : -3 * (k[1] == '-' ? -1 : 1)); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.arm = [];
    g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.sh = 0; c.ghost = 0; c.place(s + (h ? [13, 24, 38, 55, -16, 80, 105][i % 7] + (i > 6 ? 300 : 0) : 900 + i * 40), dq * (i % 7 != 1) + [3, -2.8, 1.5, -2, 3, 2, -1][i % 7]); c.v = h ? 44 : 0; c.arm = []; c.fcd = 99; });
    g.cc.init = 0; g.post.first = true;
    for (let i = 0; i < 44; i++) { g.advance(1 / 60); if (h || i > 38) g.draw(); if (i % 8 == 7) await new Promise(q => setTimeout(q, 0)); }
    if (!h) { g.pv.root.visible = false; for (let i = 0; i < 24; i++) { cam(s, k); g.post.first = true; g.draw(); if (i % 8 == 7) await new Promise(q => setTimeout(q, 0)); } cam(s, k); }
    g.r.info.reset(); g.draw(); x.drawImage(cv, 0, 0); await snap(`check/shots/${p}_${map}_${n}.jpg`);
    if (city && !rf++) roofs('с загрузки'); if (/^E/.test(n) && g.RN?.H && rf < 100) { rf = 100; g.RN.due = true; g.RN.H = null; g.draw(); g.RN.heights(); roofs('снята у тоннеля'); }
    out.push(`${n} ${at} ${k}: ${g.r.info.render.calls} вызовов, ${Math.round(g.r.info.render.triangles / 1000)}т`);
    for (const v of vars ? vars.split('+') : []) {
      const back = VARS[v]?.(+tod, +wet); if (!back) continue;
      for (let i = 0; i < 40; i++) { if (!h) { cam(s, k); } g.draw(); if (i % 8 == 7) await new Promise(q => setTimeout(q, 0)); }
      x.drawImage(cv, 0, 0); await snap(`check/shots/${p}_${map}_${n}_${v}.jpg`); back();
    }
    Math.random = rnd;
  }
  S.remove(); window.requestAnimationFrame = raf;
  if (plan) {
    out.push('осталось ' + Math.round(left() / 1e3) + ' с');
    if (PL_.length > 1 && left() > 75e3) { localStorage.setItem('svet_out', JSON.stringify(out)); const [m, ql = ''] = PL_[1].split('=')[0].split('@'); if (ql) localStorage.setItem('pk_opt2', JSON.stringify({ ...JSON.parse(localStorage.getItem('pk_opt2') || '{}'), q: +ql })); setTimeout(() => (location.search = '?check&map=' + m), 80); return { next: [p, '', hud, pre, vars, qu, PL_.slice(1).join('*'), t0].join(';') }; }
    localStorage.removeItem('svet_out');
  }
  return { ok: true, out, сборка: Math.round(window.__tw), экран: cv.width + 'x' + cv.height, тоннель: tun };
})();
