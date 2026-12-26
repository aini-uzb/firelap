// Держит ли ограда: каждый метр трассы и коротких путей, с двух сторон, под углами 10..60 градусов, 30..90 м/с, на колёсах и в подскоке; полёты с трамплинов и с крыш.
// args: "части через запятую (road,cut,ramp,exit);шаг, м;от, м;до, м". Пробой: борт зашёл за саму ограду (она от удара сдвигается) больше чем на 0,35 м (на 90 м/с машина за один шаг счёта проходит 0,37 м) или середина машины вышла к самому краю
(async () => {
  const g = __g, [pa, st, a, b] = (window.__args || 'road,cut,ramp,exit;2').split(';'), T = g.trk, G = T.gr, SO = g.SO, L = T.L, N = T.N, W = i => ((i % N) + N) % N, out = [], part = pa.split(',');
  window.__noin = 1; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  g.setCur(null); g.OPT.mode = 0; g.pickCar(0); g.start(); g.setCur(null); for (let i = 0; i < 40; i++) g.advance(1 / 60);
  const Car = g.P.constructor, c = new Car(T), I = { th: 0, br: 0, st: 0, hb: 0 }; c.me = 1; c.fL = g.P.fL; c.rL = g.P.rL; c.hw = g.P.hw; c.nW = g.P.nW;
  const loc = (x, z, h) => { let bi = 0, bd = 1e9; for (let q = -14; q <= 14; q++) { const i = W(h + q), d = (x - T.x[i]) ** 2 + (z - T.z[i]) ** 2; if (d < bd) (bd = d), (bi = i); } return bi; };
  let hi = 0; // подсказка: где машина на открытой карте
  const over = (x, z) => { if (G) { const e = G.loc(x, z); let m = e.a - G.wl[e.i]; if (e.a < 1e7 && SO.sx) { /* у домов край это сама стена, в просвете между ними решётка */ const o = SO.edge(x, z), s = SO.sx(o); m = s ? (s.g0 != null ? (x - s.x) * s.ox + (z - s.z) * s.oz - s.fx - s.of : m) : (SO.home(o, x, z) ?? m); } const q = G.locB(x, z); return Math.min(m, q.b && q.a < 1e7 ? q.a - q.b.w : 1e9); } const i = (hi = loc(x, z, hi)), d = (x - T.x[i]) * T.tz[i] - (z - T.z[i]) * T.tx[i]; return Math.abs(d) - (d > 0 ? T.wl : T.wr)[i]; };
  const put = (x, z, yaw, v, i, alt = 0, va = 0) => { c.wr = null; c.dmg = 0; c.ghost = 0; c.place(i * T.ds, 0); c.x = x; c.z = z; c.yaw = yaw; c.vx = Math.sin(yaw) * v; c.vz = Math.cos(yaw) * v; c.speed = v; c.r = 0; c.om.fill(v / 0.362); c.oS = 0; c.brT = 0; c.br = null; c.lk = 0; c.alt = alt; c.va = va; c.gh = 0; c.air = va || alt ? 0.2 : 0; hi = i; if (T.free) c.cp = Math.max(0, T.cps.findIndex(q => q.s > i * T.ds)); c.relocate(); if (T.free) c.gh = c.under(0); };
  // толкнуть и смотреть t секунд: насколько борт зашёл за край и где середина
  const run = (t, steer = 0, nos = 0) => { let m = -9, cm = -9, al = 0, md = -9; I.st = steer; I.th = 1; I.nos = nos; for (let n = 0; n < t * 240; n++) { c.step(1 / 240, I); c.hit = 0; if (n % 2) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw); cm = Math.max(cm, over(c.x, c.z)); if (cm > -3.2) for (const [p, o, r] of c.hull()) { const X = c.x + s * o + k * p, Z = c.z + k * o - s * p, q = over(X, Z) + r; if (q > m) (m = q), (al = c.alt); let sh = 0; for (const w of SO.moved) if (w.of > sh) sh = w.of; if (q - sh > md) { const b = q - sh > 0.2 && SO.bord(X, Z, r, c.alt); /* в повороте секция прямая: меряем от неё самой */ const d_ = b === null ? 0 : b && b[3] ? Math.min(q - sh, b[2]) : q - sh; if (d_ > md) (md = d_), (I.w = d_ > 0.35 && G ? `в точке ${(G.loc(X, Z).i * T.ds).toFixed(0)} м, сторона ${SO.edge(X, Z).sd}, v ${SO.edge(X, Z).v?.toFixed(2)}, ${SO.sx(SO.edge(X, Z))?.id || 'дом'}, срез ${G.locB(X, Z).a?.toFixed(1)}` : ''); } } if (c.x !== c.x) return { m: 99, cm: 99, al }; } if (SO.moved.length || SO.B.L.length) SO.reset(); SO.ev.length = 0; return { m, cm, al, md }; };
  const bad = r => r.md > 0.35 || r.cm > -0.45, A = [10, 20, 30, 45, 60], V = [30, 50, 70, 90], J = (window.__args || '').split(';')[4] == 'hop' ? [[0.06, 5.6], [0.06, 7.4], [0.06, 5.6], [0.06, 7.4]] : [[0, 0], [0, 0], [0.5, 3], [1.4, 4]]; // hop: прыжки изюминок
  const stat = () => ({ n: 0, bad: 0, air: 0, m: 0, ex: [], z: {} }), note = (S, r, w, al, zn) => { S.n++; if (r.m > S.m && r.m < 98) S.m = r.m; if (bad(r)) { S.bad++; if (al) S.air++; S.z[zn] = (S.z[zn] || 0) + 1; if (S.ex.length < 400) S.ex.push([w, +r.m.toFixed(2), +r.cm.toFixed(2), I.w || '']); } };
  const say = (n, S) => { const e = []; let last = -1e9; for (const q of S.ex) { const p = parseFloat(q[0]); if (Math.abs(p - last) > 60 && e.length < 26) e.push(q.join(' ')), (last = p); } out.push(`${n}: ударов ${S.n}, пробоев ${S.bad} (в подскоке ${S.air}), самый глубокий заход ${S.m.toFixed(2)} м ${JSON.stringify(S.z)}`, ...e.map(q => '   ' + q)); };
  const t0 = performance.now();
  if (part.includes('road')) {
    const S = stat(); let k = 0;
    for (let s = +(a || 40); s < Math.min(+(b || 1e9), L - 40); s += +(st || 2)) for (const sd of [1, -1]) {
      const an = A[k % 5], v = V[(k >> 1) % 4], [al, va] = J[(k * 7 + (k >> 3)) % 4]; k++;
      const i = W(Math.round(s / T.ds)), w = (sd > 0 ? T.wl : T.wr)[i], d = (w - 2.9) * sd, x = T.x[i] + T.tz[i] * d, z = T.z[i] - T.tx[i] * d, h = Math.atan2(T.tx[i], T.tz[i]) + (sd * an) / 57.3;
      if (over(x, z) > -2.3) continue; // тут съезд
      put(x, z, h, v, i, al, va); note(S, run(0.7), `${Math.round(s)} м ${sd > 0 ? 'лево' : 'право'} угол ${an} скорость ${v} высота ${al}`, al, G ? G.zAt(i) : T.zone(s).id);
      if (k % 600 == 0) await new Promise(q => setTimeout(q, 0));
    }
    say('ТРАССА', S);
  }
  if (part.includes('cut') && G) {
    for (const [bi, B] of G.BR.entries()) {
      const S = stat(); let k = 0;
      for (let u = 4; u < B.L - 4; u += 1) for (const e of [1, -1]) {
        const an = A[k % 5], v = V[(k >> 1) % 4], [al, va] = J[(k * 7 + (k >> 3)) % 4]; k++;
        const p = B.pts[Math.min(B.n, Math.round(u / B.st))], d = (B.w - 2.9) * e, x = p[0] + p.t[1] * d, z = p[1] - p.t[0] * d, m = G.loc(x, z);
        if (m.a < G.wl[m.i] + 0.5) continue; const mi = G.loc(p[0], p[1]).i || W(Math.round(B.s0 / T.ds)), hh = B.h(p[2]);
        put(x, z, Math.atan2(p.t[0], p.t[1]) + (e * an) / 57.3, v, mi, hh + al, va); note(S, run(0.7), `${Math.round(u)} м ${e > 0 ? 'лево' : 'право'} угол ${an} скорость ${v} высота ${al}`, al, u < B.ua ? 'въезд' : u > B.ub ? 'выезд' : B.roof ? (u < B.r1 ? 'подъём' : u < B.r2 ? 'крыша' : 'внизу') : u > B.r1 && u < B.r2 ? 'дом' : 'двор');
      }
      say(`КОРОТКИЙ ПУТЬ ${bi} (${B.roof ? 'крыша' : 'сквозь дом'}, с ${Math.round(B.s0)} м, длина ${Math.round(B.L)}, крыша/дом ${Math.round(B.roof ? B.r0 : B.r1)}..${Math.round(B.r2)})`, S);
      await new Promise(q => setTimeout(q, 0));
    }
  }
  if (part.includes('ramp')) {
    const S = stat();
    for (const r of T.ramps) for (const v of [40, 60, 75, 90]) for (const stg of [-0.7, -0.3, 0, 0.3, 0.7]) for (const n of [0, 1]) {
      const i = W(r.i - 6), d = r.d, x = T.x[i] + T.tz[i] * d, z = T.z[i] - T.tx[i] * d; put(x, z, Math.atan2(T.tx[i], T.tz[i]), v, i);
      let q = run(0.25); c.step(1 / 240, I); q = run(3.2, stg, n); note(S, q, `${Math.round(r.s)} м вид ${r.t} скорость ${v} руль ${stg} нитро ${n}, высота у края ${q.al.toFixed(1)}`, 1, G ? G.zAt(r.i) : T.zone(r.s).id);
    }
    await new Promise(q => setTimeout(q, 0)); say('ТРАМПЛИНЫ', S);
  }
  if (part.includes('exit') && G) {
    const S = stat();
    for (const [bi, B] of G.BR.entries()) for (const v of [30, 45, 60, 75, 90]) for (const stg of [-0.8, -0.4, 0, 0.4, 0.8]) for (const n of [0, 1]) {
      const u = (B.roof ? B.r2 : B.ub) - 25, p = B.pts[Math.round(u / B.st)]; put(p[0], p[1], Math.atan2(p.t[0], p.t[1]), v, G.loc(p[0], p[1]).i || W(Math.round(B.s1 / T.ds)), B.h(p[2]));
      let q = run(20 / v); q = run(3.4, stg, n); note(S, q, `${bi * 100} путь ${bi} скорость ${v} руль ${stg} нитро ${n}, высота у края ${q.al.toFixed(1)}`, 1, 'путь ' + bi);
    }
    say('СЪЕЗДЫ С КОРОТКИХ ПУТЕЙ', S);
  }
  window.requestAnimationFrame = raf; // без кадров проверка никогда бы не закрылась
  return { ok: true, out: [`карта ${T.land?.id || 'город'}, длина ${Math.round(L)} м, ${Math.round((performance.now() - t0) / 1000)} с`, ...out] };
})();
